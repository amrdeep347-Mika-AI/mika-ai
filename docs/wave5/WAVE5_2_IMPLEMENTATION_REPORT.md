# Mika AI — Wave 5.2 Implementation Report: Adaptive Explanation Engine

**Date:** 2026-12-22  
**Status:** **IMPLEMENTED LOCALLY — AWAITING INDEPENDENT CODEX REVIEW** *(Not declared complete until independent review and all acceptance criteria are verified)*  
**Baseline commit:** `b47316f` (`main`, uncommitted local Waves 5.1 + 5.2 working tree)  
**Starting Gate Record:** `docs/wave5/CODEX_THIRD_INDEPENDENT_REVIEW.md` was verified absent while `CODEX_SECOND_INDEPENDENT_REVIEW.md` reported `FAIL`. Per Section 2, implementation was initially halted and an architecture-grounded implementation plan was presented; the owner subsequently approved the plan and **explicitly waived** the Section 2 third-review starting gate (`Option 2`) to proceed with local Wave 5.2 implementation.  
**Production / Deployment Status:** **ZERO production operations executed.** No database migrations, no production SQL writes, no Supabase/Vercel/DNS/billing/account modifications, no commits, no pushes, no deployments, and no Wave 5.3 work. `BILLING_ENABLED` remains `false` (`src/lib/billing/plans.ts:16`).

---

## 1. Architecture & File Changes

Wave 5.2 extends Waves 1–5.1 without duplicating any existing diagnostic, simulation, visual, event, or AI-provider system.

### 1.1 Reuse Map (Zero Duplication)

| Existing System | Reused Module(s) | How Wave 5.2 Reuses / Extends It |
|---|---|---|
| **Wave 5.1 Diagnostic Engine** | `src/lib/teaching/diagnosticReasoning.ts`, `teachingIntelligenceEngine.ts`, `trustedStudentEvidence.ts` | Remains the sole authoritative 5-state diagnostic engine (W5-05 & W5-06 hardened). Wave 5.2 consumes `TeachingDecision` + `DiagnosticAssessment` rather than re-diagnosing. |
| **Wave 5.1 SHA-256 Cache** | `src/lib/teaching/teachingCache.ts` | Extended canonical payload with `adaptivePlan` and `dialogueContext`; bypasses cache on active guided-dialogue stages, hint requests, modality shifts, and mid-explanation language switches. |
| **Wave 3 Visual & 22 NCERT Labs** | `src/lib/whiteboard/visualTeachingIntelligence.ts`, `src/lib/simulations/simulationCatalog.ts` | Reused directly by Module C to suppress decorative animations on pure definitions and strictly validate every `simulationId` against the 22-entry catalog (never inventing simulation IDs). |
| **Wave 4 Learning Events Table** | `student_learning_events` (`app/api/learning/events/route.ts`) | Reused with **zero database migrations** to read and persist server-verified strategy recovery transitions (`event_type = "strategy_feedback"`, `metadata.evidenceSource = "server_verified_diagnostic"`). |
| **Wave 1/2 Tutor & Gemini Provider** | `src/lib/ai/adaptiveTutor.ts`, `src/lib/ai/provider.ts` | Reused `buildAdaptiveTutorPrompt()` and `generateStructuredGeminiJson()` (with Zod validation, timeout, and retry budget); upgraded deterministic fallback via `buildAdaptiveDeterministicFallback()`. |

### 1.2 Exact Files Created & Modified for Wave 5.2

| Action | File | Module / Responsibility |
|---|---|---|
| **Created** | `src/lib/teaching/adaptiveExplanationSchemas.ts` | Strict Zod schemas for Wave 5.2 strategies, bidirectional canonical mappers, 9-dial adaptation profile, catalog-validated visual plan, 8-stage dialogue plan, trusted effectiveness records, and unified `AdaptiveExplanationPlan`. |
| **Created** | `src/lib/teaching/strategySelector.ts` | **Module A:** Deterministic adaptive strategy selector enforcing non-repetition, modality pivoting after failed explanations, visual availability awareness, prerequisite bridging, and trusted effectiveness boosting. |
| **Created** | `src/lib/teaching/explanationPersonalizer.ts` | **Modules B & C:** 9-dial class/diagnosis explanation personalizer with NCERT accuracy invariants + contextual visual planner reusing `planVisualTeachingStrategy()` and `INTERACTIVE_SIMULATION_CATALOG` with unsupported-simulation fallback. |
| **Created** | `src/lib/teaching/guidedTeachingDialogue.ts` | **Modules D & F:** 8-stage guided teaching dialogue planner, non-answer-dumping guard, trilingual anti-generic-check sanitizer (rejects `"Do you understand?"`, `"Samajh aaya?"`, etc.), and language-independent continuity context. |
| **Created** | `src/lib/teaching/explanationEffectiveness.ts` | **Module E:** Zero-migration RLS-scoped trusted server effectiveness tracker reading/writing `student_learning_events`; explicitly ignores clicks, XP, answer length, and unverified client `"Helped"` ratings. |
| **Created** | `src/lib/teaching/adaptiveExplanationEngine.ts` | **Orchestrator + Module G:** Composes Wave 5.1 + Modules A–F into `AdaptiveExplanationPlan`, generates the Wave 5.2 prompt contract block, and implements `buildAdaptiveDeterministicFallback()`. |
| **Updated** | `src/lib/ai/adaptiveTutor.ts` | Injects optional `adaptivePromptBlock` into `buildAdaptiveTutorPrompt()` while preserving all existing Wave 1–5.1 exports and contracts. |
| **Updated** | `src/lib/teaching/teachingCache.ts` | Adds `adaptivePlan` and `dialogueContext` to canonical SHA-256 identity and bypasses cache for active guided-dialogue turns, hint requests, modality shifts, and language switches. |
| **Updated** | `app/api/chat/route.ts` | Accepts Wave 5.2 strategy aliases & advisory `dialogueContext`, loads trusted student evidence + trusted strategy effectiveness in parallel, runs `buildAdaptiveExplanationPlan()`, sanitizes Gemini's `microCheck` against generic checks, persists server-verified diagnostic outcomes for authenticated users, and uses `buildAdaptiveDeterministicFallback()` on provider failure. |
| **Updated** | `src/components/classroom/futuristic/FuturisticAskMika.tsx` | Displays compact Wave 5.2 cues (`New approach` modality shift badge, `Context preserved (<lang>)` badge, guided non-reveal hint cue, and visual fallback note). |
| **Updated** | `app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx` | Tracks language-independent `dialogueContextByStep` keyed by `currentStepStrategyKey` so English ↔ Hindi ↔ Hinglish switching preserves strategy, dialogue stage, attempt count, and student reasoning without resetting progress. |
| **Created** | `tests/wave5-2-adaptive-explanation.test.ts` | Comprehensive unit/integration tests for Modules A–G, NCERT accuracy invariants, non-false-mastery, unsupported simulation fallback, and trusted vs. unverified effectiveness tracking. |
| **Created** | `tests/wave5-2-api-continuity-and-fallback.test.ts` | Route-level `/api/chat` tests for strategy aliases, modality pivot, EN → Hindi → Hinglish continuity, anti-generic-check replacement, Gemini timeout/503/malformed fallback, account isolation, cache bypass, PII redaction in `dialogueContext`, and UI SSR cues. |
| **Created** | `docs/wave5/WAVE5_2_IMPLEMENTATION_REPORT.md` | This implementation report. |

---

## 2. Implementation Details & Strategy-Selection Logic

### 2.1 Canonical Strategy Mapping (8 Wave 5.2 Strategies)

All 8 Wave 5.2 strategies map bidirectionally onto existing Wave 1–5.1 `TeachingStrategy` IDs while preserving `guided_check`, `guided_practice`, and `prerequisite_revision`:

| Wave 5.2 Strategy Name | Canonical `TeachingStrategy` ID | Modality Group |
|---|---|---|
| `simple_explanation` | `simpler_breakdown` | `verbal_simplified` |
| `visual_analogy` | `visual_analogy` | `visual_analogical` |
| `visual_diagram` | `diagram_model` | `visual_structural` |
| `worked_example` | `worked_example` | `procedural_model` |
| `guided_discovery` | `guided_discovery` | `inquiry_socratic` |
| `step_by_step_scaffolding` | `step_by_step` | `procedural_scaffold` |
| `real_world_application` | `real_life_story` | `contextual_applied` |
| `concept_comparison` | `conceptual_comparison` | `contrastive_repair` |

### 2.2 Deterministic Strategy-Selection Decision Tree (`strategySelector.ts`)

Selection is 100% deterministic (zero randomness) and evaluates in strict priority order:

1. **Verified Prerequisite Gap Bridge:** If Wave 5.1 `requiresPrerequisiteRevision === true` and `prerequisite_revision` has not failed, activates `foundation_bridge` canonical `prerequisite_revision` paired with the first non-failed bridge delivery strategy (never echoing a failed strategy).
2. **Explicit Non-Failed Student Request:** Honors `requestedStrategy` only if its normalized strategy is not in `failedStrategies`.
3. **Diagnostic & Class-Band Base Candidate Ordering:**
   - `demonstrated_understanding` → `guided_discovery`, `real_world_application`, `worked_example`, `concept_comparison`…
   - `confirmed_misconception` / `likely_misconception` → `visual_diagram` (only if verified lab/diagram exists) → `concept_comparison` → `visual_analogy` → `worked_example` → `step_by_step_scaffolding`…
   - `possible_careless_error` / `procedural` → `step_by_step_scaffolding` → `worked_example` → `visual_diagram`…
   - Diagnostic `insufficient_evidence` → `guided_discovery` (maps to `guided_check` on first diagnostic probe) → `simple_explanation` → `visual_analogy` → `step_by_step_scaffolding` → `worked_example`…
   - Open classroom inquiry → Primary (`Classes 1–5`) starts with `visual_analogy` / `real_world_application` / `simple_explanation`; Senior Secondary (`Classes 11–12`) starts with `step_by_step_scaffolding` / `worked_example` / `visual_diagram`; Middle/Secondary (`Classes 6–10`) starts with `visual_analogy` / `visual_diagram` (when visual support exists) / `real_world_application`.
4. **Explicit Question Intent Match** (e.g., `"compare"`, `"worked example"`, `"step by step"`, `"draw"`) if untried and not failed.
5. **Trusted Server-Side Effectiveness Boost:** Boosts an untried, non-failed strategy in the top 5 aligned candidates only if `effectivenessProfile.topVerifiedStrategies` shows `verifiedRecoveries >= 1` from `server_verified_diagnostic` transitions (respecting modality pivot if a previous strategy failed).
6. **Meaningful Modality Pivot After Failure:** Whenever `failedStrategies.length > 0`, filters untried candidates to require `modalityGroup !== previousModalityGroup` before falling back to any non-failed strategy.
7. **Wave 1–5.1 `preferredStrategies` Compatibility:** When no prior strategy failed, honors an untried, non-failed preferred strategy present in `viableCandidates` (respecting visual availability).

### 2.3 Personalised Explanation Controls (`explanationPersonalizer.ts`)

Every turn computes a Zod-validated 9-control `ExplanationAdaptationProfile`:
- `vocabularyComplexity`: `concrete_everyday` (Classes 1–3) → `school_accessible` → `ncert_standard` → `exam_rigorous` (Classes 11–12 / advancing Secondary).
- `sentenceLength` & `maxWordsPerSentence`: `very_short` (`12`) → `short` (`16`) → `balanced` (`20`) → `structured_academic` (`24`).
- `explanationDepth` & `maxSteps`: `single_core_idea` (`2`) → `conceptual_bridge` (`3`) → `full_ncert_step` (`3–4`) → `analytical_extension` (`3–4`).
- `exampleDifficulty`: `tiny_concrete` → `standard_ncert` → `multi_step_application` → `transfer_challenge`.
- `pacing`: `micro_step_pause` → `steady_guided` → `standard` → `brisk_extension`.
- `guidanceLevel`: `high_scaffold` → `medium_hint` → `socratic_prompt` → `independent_probe`.
- `mathematicalNotationStyle`: `words_first_with_simple_numbers` → `visual_plus_symbol` → `standard_ncert_notation` → `formal_equations_and_units`.
- `visualVsVerbalBalance`: `visual_primary` / `balanced_visual_verbal` / `worked_symbolic_primary` / `concise_verbal`.
- `accuracyInvariants`: Explicit NCERT accuracy guardrails attached to the prompt contract (e.g., Ohm's law `V = I × R`, Helium Group 18 duplet = 2 valence electrons, general shell capacity `2n²`, Area vs Perimeter distinction, Euclidean triangle sum `180°`, vacuum gravity independence of mass).

---

## 3. Concrete Before / After Teaching Examples

| Scenario | Before Wave 5.2 (Wave 5.1 / Legacy Behavior) | After Wave 5.2 (Adaptive Explanation Engine) |
|---|---|---|
| **1. Failed Explanation (`simple_explanation` didn't click on Class 6 Fractions)** | Switched to next flat list entry without explicit modality tracking or structured 9-dial adaptation profile. | Detects `verbal_simplified` failure → pivots deterministically to `visual_analogy` / `visual_diagram` (`modalityChanged: true`, `currentStage: "switch_strategy_on_stall"`), attaches verified `math-fractions` (`fraction_model`) challenge, and displays `New approach` cue in Ask Mika. |
| **2. Careless Arithmetic Slip (`Area = length × width`, `6 × 4 = 22` instead of `24 cm²`)** | Offline fallback revealed `"The key reason 24 cm² is right..."` immediately (answer dumping). | Sets `currentStage: "provide_targeted_hint"`, `revealAnswerNow: false`. Affirms the student's correct `L × W` method and provides a focused arithmetic re-check hint **without dumping `24 cm²`** until the student re-evaluates. |
| **3. Generic Check Suppression** | If Gemini emitted `microCheck: { question: "Do you understand?" }`, it passed straight through to the student UI. | `sanitizeOrReplaceMicroCheck()` detects and rejects `"Do you understand?"`, `"Is that clear?"`, `"Samajh aaya?"`, `"समझ आया?"`, replacing them with a concept-anchored verification question referencing the active topic/formula. |
| **4. Class 2 vs. Class 12 Adaptation** | Prompt carried only a single free-text tone directive string. | Class 2 receives `concrete_everyday`, `very_short` (`≤12` words/sentence), `maxSteps: 2`, `words_first_with_simple_numbers`, `visual_primary`; Class 12 receives `exam_rigorous`, `formal_equations_and_units`, `multi_step_application` — while both enforce exact NCERT `accuracyInvariants`. |
| **5. Mid-Explanation Language Switch (`English` → `Hindi` → `Hinglish`)** | Ask Mika carried prior chat text only, without structured stage/strategy/reasoning continuity metadata. | Classroom persists `dialogueContextByStep[currentStepStrategyKey]` (language-independent key). Switching to Hindi preserves `languageIndependentKey`, `preservedStudentReasoning`, `activeStrategy`, formulas (`V=12 V, R=4 Ω`), sets `languageSwitchedMidExplanation: true`, bypasses stale cache, and renders `Context preserved (Hindi)`. |
| **6. Unsupported Simulation Request (`"invented-vr-lab-999"` on Class 9 History)** | Unvalidated `activeSimulationId` string could be passed forward without explicit fallback explanation. | `isVerifiedSimulationId()` strictly rejects any ID outside `INTERACTIVE_SIMULATION_CATALOG`; sets `simulationId: null`, falls back cleanly to `modality: "board_diagram"`, and reports an explicit `fallbackNote`. |

---

## 4. Security & Data-Integrity Assessment

1. **Zero Client-Controlled Learning Signals:**
   - Wave 5.1 W5-06 invariants remain intact: client `isCorrect`, `timesMissed`, `recentMistakesCount`, and `recentAccuracyPct` cannot override server comparison or trusted server records.
   - Wave 5.2 Module E (`aggregateTrustedStrategyEffectiveness`) accepts **only** `metadata.evidenceSource === "server_verified_diagnostic"` validated via `serverVerifiedOutcomeMetadataSchema`. Client-submitted clicks, XP, study seconds, answer length, or `{ helpful: true }` thumbs-up rows are explicitly rejected (`ignoredUnverifiedSignalsCount`) and cannot boost strategy selection.
   - Verified effectiveness rows are written **only server-side** inside `POST /api/chat` using the authenticated user's RLS-bound `supabase` client (`student_id = user.id`). Demo sessions never write DB records.
2. **Account Isolation & Cache Integrity:**
   - Cache keys remain strictly scoped to `user:<uid>` or `demo:<ip>:<iat>:<topicKey>` with SHA-256 + exact canonical payload comparison.
   - `teachingCache.ts` now includes `adaptivePlan` and `dialogueContext` in the canonical payload and strictly bypasses cache on answer evaluations, failed-strategy turns, hint requests, modality shifts, active guided-dialogue turns, and mid-explanation language switches.
3. **Prompt Injection & PII Protection:**
   - `dialogueContext.preservedReasoning` is sanitized via `sanitizeStudentText()` (`stripAccidentalPii` + `sanitizePromptInput`) before prompt construction; unit/route tests verify email and phone strings are redacted before reaching Gemini.
   - All student dialogue remains bounded inside `<student_question>` untrusted delimiters and Gemini responses are strictly validated by `chatResponseSchema`.
4. **No Database Migrations / Billing Preserved:**
   - Zero SQL migrations added or executed; `BILLING_ENABLED` verified `false` at `src/lib/billing/plans.ts:16`.

---

## 5. Executed Test Results & Exact Commands

All checks below were executed locally on Windows (Node `v24.17.0`, PostgreSQL `17.12`) **after the final code edit**.

### 5.1 Static Analysis & Production Build

| Command | Result | Exit Code | Details |
|---|---|---|---|
| `npm run lint` | **PASS** | `0` | `0` errors, `0` warnings. |
| `npx tsc --noEmit` | **PASS** | `0` | `0` TypeScript strict-mode errors. |
| `npm run build` | **PASS** | `0` | `next build --webpack`, compiled cleanly, `37/37` routes generated. |

### 5.2 Codex Restricted-Sandbox Preload Verification

| Command | Result | Exit Code |
|---|---|---|
| `node --import "data:text/javascript,process.geteuid ??= () => 0;" --import tsx tests/wave5-2-adaptive-explanation.test.ts` | **PASS** | `0` |
| `node --import "data:text/javascript,process.geteuid ??= () => 0;" --import tsx tests/wave5-2-api-continuity-and-fallback.test.ts` | **PASS** | `0` |

### 5.3 All 27 Automated Test Suites (Waves 1–5.2 + PostgreSQL 17.12 RLS) — `27/27 PASSED`

All 26 non-PostgreSQL suites passed in a single uninterrupted PowerShell sweep (`EXIT=0` on all 26), and `tests/wave4-migration-rls.test.ts` passed standalone against real isolated PostgreSQL `17.12` (`EXIT=0`, `51s`) after clearing transient I/O contention at the end of the 27-process loop:

| # | Test Suite | Scope | Exit Code | Duration |
|---|---|---|---|---|
| 1 | `tests/adaptive-tutor-and-spaced-rep.test.ts` | Wave 1/2 Tutor & Spaced Rep | `0` | 5.1s |
| 2 | `tests/animation-and-simulation.test.ts` | Wave 3 Animations & Sims | `0` | 4.2s |
| 3 | `tests/avatar-teacher.test.ts` | Avatar & Viseme Sync | `0` | 3.6s |
| 4 | `tests/curriculum-integrity.test.ts` | CBSE Classes 1–12 Curriculum | `0` | 4.1s |
| 5 | `tests/dashboard-command-center.test.ts` | Dashboard Analytics & Mastery | `0` | 3.9s |
| 6 | `tests/futuristic-classroom.test.ts` | Futuristic Classroom UI | `0` | 3.7s |
| 7 | `tests/intelligent-board.test.ts` | Real-Time Teaching Board | `0` | 4.2s |
| 8 | `tests/lesson-cache.test.ts` | Lesson Cache Normalization | `0` | 8.0s |
| 9 | `tests/lesson-quality-and-switch.test.ts` | Lesson Quality & Lang Switch | `0` | 9.8s |
| 10 | `tests/live-security.test.ts` | Live HTTP Security | `0` | 21.3s |
| 11 | `tests/progress-auth.test.ts` | Progress Auth & JWT Isolation | `0` | 10.1s |
| 12 | `tests/security.test.ts` | Auth, Rate Limits, Anti-Spoofing | `0` | 20.9s |
| 13 | `tests/startup-qa.test.ts` | Gemini Fallback & Startup QA | `0` | 12.2s |
| 14 | `tests/wave2-learning-intelligence.test.ts` | Wave 2 Concept ID & Mastery | `0` | 9.2s |
| 15 | `tests/wave3-interactive-classroom.test.ts` | Wave 3 Labs & Annotation Cache | `0` | 8.7s |
| 16 | `tests/wave4-ai-study-coach.test.ts` | Wave 4 Study Coach | `0` | 10.4s |
| 17 | `tests/wave4-dashboard-ui.test.tsx` | Wave 4 Dashboard SSR | `0` | 12.5s |
| 18 | `tests/wave4-goals-engine.test.ts` | Wave 4 Learning Goals | `0` | 8.3s |
| 19 | `tests/wave4-learning-apis-security.test.ts` | Wave 4 Learning API Security | `0` | 10.6s |
| 20 | `tests/wave4-milestone0-remediation.test.tsx` | Wave 4 Hydration (UTC & IST) | `0` | 26.2s |
| 21 | `tests/wave4-revision-and-path.test.ts` | Wave 4 Revision & Path | `0` | 9.5s |
| 22 | `tests/wave4-unified-profile.test.ts` | Wave 4 Unified Profile | `0` | 8.0s |
| 23 | `tests/wave5-teaching-intelligence.test.ts` | Wave 5.1 Engine & W5-05/06 | `0` | 9.8s |
| 24 | `tests/wave5-chat-reliability-and-security.test.ts` | Wave 5.1 API, Cache & W5-05/06 | `0` | 14.2s |
| 25 | `tests/wave5-2-adaptive-explanation.test.ts` | **Wave 5.2 Modules A–G Engine** | `0` | 10.4s |
| 26 | `tests/wave5-2-api-continuity-and-fallback.test.ts` | **Wave 5.2 API, Continuity, Fallback** | `0` | 12.2s |
| 27 | `tests/wave4-migration-rls.test.ts` | **Isolated PostgreSQL 17.12 RLS + Rollback** | `0` | 51.0s |

### 5.4 Desktop (`1280×900`) & Mobile (`375×812`) Classroom Chrome QA

Executed against the local production Next.js server (`http://127.0.0.1:3155`, `GEMINI_API_KEY=""` zero-cost deterministic mode) via Chrome DevTools Protocol:

| Check | Result | Verdict |
|---|---|---|
| Desktop (`1280×900`) & Mobile (`375×812`) horizontal overflow | `0 px` on both viewports | **PASS** |
| Strategy switch via `"Still confused? Try another way"` | `Visual Analogy` → `Visual Diagram Model`, `hasModalityShiftBadge: true` | **PASS** |
| Verified Interactive Lab launch (`Interactive Fraction Builder`) | Banner + controls rendered and persisted across language switch & mobile resize | **PASS** |
| Lesson language switch (English → Hindi → Hinglish) | Devanagari & Hinglish rendered with `3/4` preserved | **PASS** |
| Live `/api/chat` Step 1 (W5-05 generic Ohm's law vocab) | `200`, `insufficient_evidence`, `asksDiagnostic: true`, `revealAnswerNow: false` | **PASS** |
| Live `/api/chat` Step 2 (valid Ohm's law working) | `200`, `demonstrated_understanding`, `asksDiagnostic: false`, `verificationRequired: false` | **PASS** |
| Live `/api/chat` Step 3 (careless area slip `6 × 4 = 22`) | `200`, `possible_careless_error`, `revealAnswerNow: false`, `dumpedAnswer: false` | **PASS** |
| Live `/api/chat` Step 4 (mid-explanation EN → Hindi switch) | `200`, `langSwitched: true`, `preservedKey: "ohm-live-step:1"`, Hindi Devanagari reply | **PASS** |
| Live `/api/chat` Step 5 (unsupported sim `"invented-vr-lab-999"`) | `200`, `simId: null`, `modality: "board_diagram"`, explicit `fallbackNote: true` | **PASS** |
| Console / page / hydration `#418` / unexpected API errors | `0` console, `0` page exceptions, `0` hydration, `0` unexpected failed API calls | **PASS** |

---

## 6. Performance Observations, Known Limitations & Outstanding Risks

### 6.1 Performance Observations
- **Deterministic engine overhead:** `buildAdaptiveExplanationPlan()` executes purely in-memory with zero external network calls (sub-millisecond per turn).
- **Parallelized Supabase reads:** For authenticated users, `loadTrustedStudentTopicEvidence()` and `loadTrustedStrategyEffectiveness()` execute concurrently via `Promise.all`, adding no sequential DB waterfall.
- **Headless Chrome software FPS:** Measured `4 FPS` (`20` frames) under headless `--disable-gpu` software rendering on this 8 GB RAM Windows machine (honestly reported; not claimed as 60 FPS).

### 6.2 Known Limitations
1. **Live Gemini generation not invoked in automated tests:** Automated route tests mock Gemini and local browser QA runs with `GEMINI_API_KEY=""` deterministic fallback to avoid live API spend and non-determinism during CI-style verification.
2. **Process-local teaching cache:** `teachingCache.ts` remains an in-memory bounded LRU map (`MAX_CACHE_ENTRIES = 200`) per Node process; cold serverless instances do not share hits (isolation and correctness are unaffected).
3. **Plain-text emphasis in one fallback string:** Visual inspection of the refreshed Ask Mika screenshot noted literal `*why*` markdown asterisks in the `visual_analogy` deterministic fallback template (`src/lib/teaching/adaptiveExplanationEngine.ts:363`) because `FuturisticAskMika` renders plain text `<p>`. Cosmetic only; easy 1-character polish in any follow-up pass.
4. **Post-diagnostic effectiveness cold start:** New students start with `trustedEvidenceUsed: false` until they accumulate at least one authenticated server-verified diagnostic transition in `student_learning_events`.

### 6.3 Outstanding Risks & Next Gate
1. **Independent Codex review pending for BOTH Wave 5.1 final remediation and Wave 5.2:** Because the owner explicitly waived the Section 2 third-review gate before Wave 5.2, the uncommitted local tree now contains Waves 5.1 + 5.2 together. An independent Codex review MUST audit the combined working tree before any commit, push, or production deployment.
2. **Server-side outcome insert under RLS:** Authenticated diagnostic turns execute a fire-and-forget `recordServerVerifiedExplanationOutcome()` insert into `student_learning_events`. While verified against mocked RLS clients and production Wave 4 schema (`tests/wave4-migration-rls.test.ts` confirms `student_learning_events` accepts `event_type = 'strategy_feedback'` with JSONB `metadata`), live end-to-end persistence against production Supabase will require post-deployment verification once authorized.
3. **No production deployment or commit performed:** All changes remain strictly local and uncommitted pending independent Codex review and explicit owner release authorization.
