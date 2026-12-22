# Mika AI — Wave 5.1 Teaching Intelligence Engine Technical Documentation

**Module Root:** `src/lib/teaching/`  
**API Endpoint:** `POST /api/chat` (`app/api/chat/route.ts`)  
**Database Migration Required:** None (reuses existing Wave 4 `student_learning_events` schema including `event_type = 'strategy_feedback'`).

---

## 1. Architecture Overview

Wave 5.1 adds a deterministic, Zod-validated pedagogical reasoning layer in front of Mika's existing Gemini server provider (`src/lib/ai/provider.ts`). Unstructured model output **never** mutates student mastery, progress, or review intervals.

```mermaid
flowchart LR
  UI["Ask Mika / Quiz / Classroom UI"] --> API["POST /api/chat (Auth + Rate Limit + PII Scrub)"]
  API --> Engine["decideTeachingMove()"]
  Engine --> Diag["evaluateDiagnosticReasoning() (5-State Conservative)"]
  Engine --> Prereq["prerequisiteGraph.ts (NCERT Classes 1-12)"]
  Engine --> Sim["simulationCatalog.ts (Existing 22 Labs)"]
  Engine --> Strat["Adaptive Strategy Selector (11 Strategies + Switch)"]
  Engine --> Decision["Validated TeachingDecision (Zod)"]
  Decision --> Cache{"Account-Scoped teachingCache"}
  Cache -- Hit --> Out["JSON Response (responseSource: cache)"]
  Cache -- Miss --> Prompt["buildAdaptiveTutorPrompt()"]
  Prompt --> Gemini["generateStructuredGeminiJson()"]
  Gemini -- Valid --> Out2["JSON Response (responseSource: gemini)"]
  Gemini -- Malformed / Timeout / 503 --> Fallback["buildDeterministicTutorFallback() (EN/HI/Hinglish)"]
```

---

## 2. Core Modules (`src/lib/teaching/`)

| File | Responsibility |
| --- | --- |
| `src/lib/teaching/schemas.ts` | Zod + TypeScript contracts for `TeachingEvidenceInput`, `AnswerEvaluationInput`, `DiagnosticAssessment`, and `TeachingDecision`. |
| `src/lib/teaching/diagnosticReasoning.ts` | Conservative 5-state misconception & reasoning classifier, partial-credit extractor (`preservedCorrectParts`), arithmetic slip detector (`detectExplicitArithmeticSlip`), formula/number extractor (`extractPreservedFormulasAndNumbers`), single focused diagnostic question generator (EN/HI/Hinglish), and legacy Wave 2 projection (`toLegacyMisconceptionHint`). |
| `src/lib/teaching/teachingIntelligenceEngine.ts` | `decideTeachingMove()` orchestrator: class cognitive band (`1–3`, `4–5`, `6–8`, `9–10`, `11–12`), failure-aware strategy switching across all 11 strategies, complexity calibration (`foundational`, `bridging`, `grade_level`, `extended`), NCERT prerequisite trigger, and existing 22-simulation selector. |
| `src/lib/teaching/teachingCache.ts` | Strictly account-scoped LRU + TTL cache (`user:<uid>` or `demo:<ip>:<iat>:<topicKey>`, 10 min TTL, max 200 entries) preventing redundant Gemini spend with zero cross-account leakage. |

---

## 3. Conservative 5-State Misconception Taxonomy

| `misconceptionState` | Qualification Criteria | Never Triggered By |
| --- | --- | --- |
| `confirmed_misconception` | Converging multi-signal proof: (`timesMissed >= 2` + NCERT trap match or flawed reasoning), OR (discriminative NCERT trap match + student-stated flawed reasoning + `confident`). | A single unreasoned wrong answer (even if `confident`). |
| `likely_misconception` | Single strong conceptual signal: discriminative NCERT trap match, repeated misses (`>= 2`), explicit flawed reasoning on a wrong answer, OR **correct answer backed by flawed/contradictory reasoning**. | Correct answer with coherent conceptual reasoning. |
| `possible_careless_error` | Sound conceptual formula/method with an explicit arithmetic/sign slip (`timesMissed === 1`), OR isolated non-confident 1st miss with recent accuracy `>= 85%`. | Repeated topic misses or matching NCERT conceptual traps. |
| `insufficient_evidence` | Lone unreasoned wrong answer (including lone `confident` wrong answer), OR correct answer with missing reasoning / explicit guess / `unsure` confidence ("lucky guess"). | Correct answer with substantive, non-contradictory reasoning. |
| `demonstrated_understanding` | Correct answer backed by coherent, substantive, non-guess, non-contradictory reasoning. | Ungraded completion, lucky guess, or correct choice with flawed logic. |

---

## 4. Adaptive Strategy Matrix (All 8 Wave 5.1 Strategies + Wave 1–2 Preservation)

`TEACHING_STRATEGIES` preserves its exact 9 Wave 1–2 entries for backward compatibility; `ALL_TEACHING_STRATEGIES` (11 total) adds `guided_discovery` and `prerequisite_revision`:

| Wave 5.1 Requirement | Strategy ID | Modality |
| --- | --- | --- |
| 1. Simple everyday analogy | `visual_analogy` / `simpler_breakdown` | `analogy_sketch` |
| 2. Step-by-step explanation | `step_by_step` | `worked_board` |
| 3. Visual explanation | `diagram_model` | `interactive_simulation` / `step_diagram` |
| 4. Real-world application | `real_life_story` | `analogy_sketch` |
| 5. Guided discovery | `guided_discovery` | `interactive_simulation` / `step_diagram` |
| 6. Worked example | `worked_example` | `worked_board` |
| 7. Socratic questioning | `guided_check` | `none` (diagnostic check) |
| 8. Prerequisite concept revision | `prerequisite_revision` | `interactive_simulation` / `step_diagram` |
| Preserved Wave 2 strategies | `conceptual_comparison`, `guided_practice` | `comparison_table` / `worked_board` |

**Failure-Aware Strategy Switching:**
- `triedStrategies` and `failedStrategies` are tracked per language-independent topic+step key (`${selectedTopicId ?? chapterSlug}:${currentStep}`) so switching between English, Hindi, and Hinglish mid-lesson preserves strategy history and active lab recommendations.
- When a student marks a response **"Still unclear"** or clicks **"Still confused? Try another way"**, the strategy is added to `failedStrategies` and logged to `learningTracker.ts` (and asynchronously synced via existing `/api/learning/events` with `event_type: "strategy_feedback"` for authenticated students).
- Mika strictly switches away from failed strategies and selects a modality matching the detected difficulty (`conceptual` vs `procedural` vs `prerequisite_gap`).

---

## 5. `POST /api/chat` Contract (Backward Compatible)

### Optional Wave 5.1 Request Extensions
- `classNumber`, `boardSlug`, `subjectSlug`, `chapterSlug`, `learningObjective`
- `masteryState`, `previousAttemptsCount`, `recentMistakesCount`
- `failedStrategies`, `activeSimulationId`
- `answerEvaluation` (`{ question, studentAnswer, correctAnswer, isCorrect?, studentReasoning?, confidence?, timesMissed? }`)

### Additive Response Fields (All Existing Fields Preserved)
- `teachingDecision: TeachingDecision` (Zod-validated)
- `responseSource: "gemini" | "cache" | "deterministic_fallback"`
- Preserved: `answer`, `drawing`, `boardInstruction`, `animation`, `continueLesson`, `microCheck`, `strategyUsed`, `strategyLabel`, `misconceptionAnalysis`.

---

## 6. Future Opportunities Identified (Out of Scope for Wave 5.1)

- **Simulation Catalog Expansion (Wave 5.2+):** Existing 22 labs cover core NCERT Mathematics, Physics, Chemistry, and Biology topics. Future waves can add dedicated interactive visualizers for Class 11–12 Calculus/Trigonometric unit circle, Geography map/climate layers, and History timeline causality explorers.
- **Persistent Multi-Session Strategy Memory Hydration:** Classroom currently reads `strategyStats` from `localStorage` and writes `strategy_feedback` events to Supabase; Wave 5.2 can hydrate historical `strategy_feedback` cloud events back into classroom sessions on new devices.
