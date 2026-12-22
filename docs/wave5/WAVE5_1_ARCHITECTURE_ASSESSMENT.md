# Mika AI — Wave 5.1 Architecture Assessment

**Scope:** Wave 5.1 — World-Class AI Teaching Intelligence Engine  
**Repository:** `D:\mika-ai`  
**Audit Date:** 2026-12-21  
**Baseline Commit:** `b47316f` (Wave 4 + Milestone 0 remediation live on `https://mikaai.in`)

---

## 1. What Already Exists and Works Correctly

Mika AI already has strong foundational systems across Waves 1–4 that must be preserved and enhanced rather than rebuilt:

| Existing Module | Location | Current Working Capability |
| --- | --- | --- |
| Gemini Server Provider | `src/lib/ai/provider.ts` | Server-only guard, Zod structured output (`generateStructuredGeminiJson`), 4-model fallback chain (`gemini-2.5-flash` -> `3.5-flash` -> `3.5-flash-lite` -> `3-flash-preview`), timeout + total budget cap, retries, token/cache telemetry, injectable mock `client` |
| Adaptive Tutor & Prompt Builder | `src/lib/ai/adaptiveTutor.ts` | 9 teaching strategies (`visual_analogy`, `diagram_model`, `real_life_story`, `simpler_breakdown`, `guided_check`, `step_by_step`, `worked_example`, `guided_practice`, `conceptual_comparison`), `pickNextTeachingStrategy()`, `buildAdaptiveTutorPrompt()`, `buildDeterministicTutorFallback()` |
| Ask Mika API | `app/api/chat/route.ts` | Auth + signed demo-session validation, per-user (`20/min`) and demo IP (`8/15min`) rate limits, payload size cap (`28 KB`), prompt sanitization, deterministic fallback on AI failure |
| Adaptive Pacing & Mistake Analyzer | `src/lib/intelligence/adaptiveEngine.ts` | Evidence-based `evaluateAdaptiveAdjustment()` (`scaffold` / `standard` / `challenge`) and conservative 3-way `analyzeStudentMistake()` (`likely_conceptual_misconception` / `possible_careless_slip` / `insufficient_evidence`) |
| Knowledge & Unified Profile | `src/lib/intelligence/knowledgeProfile.ts`, `unifiedProfile.ts`, `progressIntelligence.ts` | Conservative 4-state mastery (`attempted`, `completed_unverified`, `demonstrated_understanding`, `mastered`), question-weighted accuracy, longitudinal improvement & confidence trends |
| Prerequisite Graph | `src/lib/intelligence/prerequisiteGraph.ts` | Curated NCERT prerequisite map across Classes 1–12 with real chapter links and strict gap detection (`unverified`, `weak`, `demonstrated`) |
| Learning Path & Revision Planner | `src/lib/intelligence/learningPath.ts`, `revisionPlanner.ts`, `src/lib/dashboard/spacedRepetition.ts` | Canonical concept keys (`class:subject:chapter:topic`), mastered-topic suppression, adaptive spaced intervals, forgotten-concept detection |
| Learning Tracker & Cloud Sync | `src/lib/dashboard/learningTracker.ts`, `cloudSyncClient.ts`, `app/api/learning/events/route.ts` | Per-user `localStorage` isolation (`strategyStats`, `mistakeBank`, `reviewLogs`, `confidenceCalibration`) plus Supabase `student_learning_events` (which **already includes `event_type: 'strategy_feedback'`**!) |
| AI Study Coach | `src/lib/coach/deterministicCoach.ts`, `coachPrompt.ts`, `coachCache.ts`, `app/api/coach/route.ts` | PII-minimized `CoachFactSheet`, `stripAccidentalPii()`, deterministic English/Hindi/Hinglish briefings, fingerprint cache, live Gemini synthesis |
| Wave 3 Interactive Classroom | `app/boards/.../chapters/[chapterSlug]/page.tsx`, `InteractiveLearningCanvas.tsx`, `FuturisticAskMika.tsx`, `FuturisticQuizPanel.tsx`, `StudentParticipationCard.tsx`, `src/lib/simulations/simulationCatalog.ts` | Intelligent Teaching Board, 3D Mika Teacher, 22 verified interactive simulations (`resolveInteractiveSimulationId`), participation cards, lesson continuity snapshots, Hindi/English/Hinglish switching |

---

## 2. Reusable Systems (Zero Duplication Plan)

- **Reuse `generateStructuredGeminiJson` (`src/lib/ai/provider.ts`)** directly for all AI synthesis in `/api/chat` — no parallel LLM client.
- **Reuse `stripAccidentalPii` (`src/lib/coach/coachPrompt.ts`)** and `sanitizePromptInput` (`src/lib/security/request.ts`) to keep student PII out of prompts.
- **Extend `TEACHING_STRATEGIES` in `src/lib/ai/adaptiveTutor.ts`** with `guided_discovery` and `prerequisite_revision` instead of creating a competing strategy enum — preserves all 9 existing strategy IDs and stored `strategyStats`.
- **Reuse `analyzeStudentMistake` / NCERT trap matching in `src/lib/intelligence/adaptiveEngine.ts`** inside the upgraded 5-state diagnostic reasoning module.
- **Reuse `resolvePrerequisitesForChapter` (`src/lib/intelligence/prerequisiteGraph.ts`)** to identify prerequisite targets and surface clickable NCERT foundation links.
- **Reuse `INTERACTIVE_SIMULATION_CATALOG` & `resolveInteractiveSimulationId` (`src/lib/simulations/simulationCatalog.ts`)** to recommend and launch existing labs directly inside `InteractiveLearningCanvas`.
- **Reuse `student_learning_events` (`event_type: "strategy_feedback"`)** — **no database migration is needed for Wave 5.1**.

---

## 3. Genuine Gaps Being Solved in Wave 5.1

1. **No Unified, Validated `TeachingDecision` Orchestrator:** Strategy choice, mistake diagnosis, prerequisite checks, class-level complexity calibration, and visual/simulation selection are currently separate heuristics. Wave 5.1 introduces a modular `src/lib/teaching/` engine returning a Zod-validated `TeachingDecision` before any AI call executes.
2. **Incomplete 5-State Misconception & Reasoning Taxonomy:** Existing `analyzeStudentMistake()` only has 3 states and only handles *wrong* answers. It cannot:
   - Separate **`confirmed_misconception`** (converging multi-signal proof) from **`likely_misconception`**;
   - Classify a **correct answer with flawed reasoning** (must NOT count as `demonstrated_understanding`);
   - Classify **correct answer + valid reasoning** as **`demonstrated_understanding`** while treating **correct answer + unsure/missing reasoning** conservatively as **`insufficient_evidence`**;
   - Extract and affirm **`preservedCorrectParts`** from partially correct reasoning.
3. **Missing Explicit `guided_discovery` & `prerequisite_revision` Strategies + Failure-Aware Switching:** Current strategy selection does not explicitly model `failedStrategies`, distinguish `conceptual` vs `procedural` vs `prerequisite_gap` difficulties, or automatically escalate to prerequisite revision / interactive simulation demos when prior strategies failed.
4. **Missing Hinglish Deterministic Fallback & Student-Isolated Response Caching on `/api/chat`:** `buildDeterministicTutorFallback()` currently falls back to English for Hinglish, and `/api/chat` has no per-student response cache for repeated/retried questions or PII scrubbing before Gemini calls.
5. **Disconnected Classroom Simulation Launch & Lucky-Guess Verification:** When Ask Mika diagnoses a struggle covered by one of the 22 existing simulations, students cannot launch/focus that lab directly from Ask Mika, and `FuturisticQuizPanel` only collects student reasoning on wrong answers — not on unsure ("lucky guess") correct answers.

---

## 4. What Will Be Created vs. Enhanced

### New Modular Engine (`src/lib/teaching/`)
- `src/lib/teaching/schemas.ts` — Zod + TypeScript contracts for `TeachingEvidenceInput`, `DiagnosticAssessment`, and `TeachingDecision`.
- `src/lib/teaching/diagnosticReasoning.ts` — Conservative 5-state diagnostic classifier, partial-credit extractor, and single focused diagnostic question generator (EN/Hindi/Hinglish).
- `src/lib/teaching/teachingIntelligenceEngine.ts` — Evidence-based strategy selector, failure-aware strategy switcher, class-band complexity calibrator, prerequisite trigger, and existing-simulation recommender.
- `src/lib/teaching/teachingCache.ts` — Strictly account-scoped server TTL cache (`user:${userId}` or `demo:${scope}`) to avoid redundant Gemini calls with zero cross-account leakage.

### Existing Modules Enhanced (Backward Compatible)
- `src/lib/ai/adaptiveTutor.ts` — Add `guided_discovery` & `prerequisite_revision`; wire `TeachingDecision` into prompt & deterministic EN/Hindi/Hinglish fallback.
- `src/lib/intelligence/adaptiveEngine.ts` — Export discriminative NCERT trap matcher for reuse without duplication.
- `app/api/chat/route.ts` — Integrate `decideTeachingMove()`, PII scrubbing, student-scoped cache, optional Wave 5.1 evidence payload fields, and validated `teachingDecision` response while preserving every existing response field.
- `src/components/classroom/futuristic/FuturisticAskMika.tsx` — Render conservative diagnosis cue, preserved correct parts, single focused diagnostic prompt, prerequisite link, and one-click "Open Recommended Lab" CTA.
- `src/components/classroom/futuristic/InteractiveLearningCanvas.tsx` — Support optional `recommendedSimulationOverride` to activate an existing simulation when Mika recommends it.
- `src/components/classroom/futuristic/FuturisticQuizPanel.tsx` — Allow optional reasoning capture on unsure correct ("lucky guess") answers in addition to incorrect answers.
- `app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx` — Pass richer student evidence + failed strategies to `/api/chat`, wire Mika's simulation launch, and sync `strategy_feedback` events cleanly.
- `src/lib/coach/deterministicCoach.ts` — Optionally reflect proven preferred teaching strategies in the Study Coach plan note.

---

## 5. Regression Risks & Mitigation

| Risk | Mitigation |
| --- | --- |
| Breaking Wave 1–4 `/api/chat` contract or `adaptive-tutor-and-spaced-rep.test.ts` | Keep all existing `TeachingStrategy` IDs, request fields, and response keys (`answer`, `drawing`, `boardInstruction`, `animation`, `continueLesson`, `microCheck`, `strategyUsed`, `strategyLabel`, `misconceptionAnalysis`) 100% backward compatible. |
| Cross-student cache leakage in `/api/chat` | Scope cache keys strictly to authenticated `user.id` (or demo session hash); add explicit multi-student isolation test. |
| Over-diagnosing misconceptions from a single wrong answer | Enforce hard conservative rules in `diagnosticReasoning.ts` and test lone confident wrong answer, careless slip, missing reasoning, and correct-with-wrong-reasoning explicitly. |
| Classroom animation/re-render regressions | Keep all Teaching Intelligence decisions event-driven (on student submit/click), never inside `requestAnimationFrame` or speech-boundary hot loops. |
| Unintended mastery or production DB mutations | Zero production migrations; unstructured AI output NEVER updates mastery, progress, or review state. |
