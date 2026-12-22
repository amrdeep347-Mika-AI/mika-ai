# Mika AI — Wave 5.3–5.7 Master Development Plan & Pre-Development Audit

**Document Version:** 1.0  
**Date:** 2026-12-22  
**Repository:** `D:\mika-ai` (`main` at `b47316f`, uncommitted Waves 5.1 + 5.2 local tree)  
**Program Scope:** Coordinated architecture, security, verification, and phase-gated delivery plan for:
- **Wave 5.3 — Misconception Intelligence**
- **Wave 5.4 — Interactive Teaching Engine**
- **Wave 5.5 — Understanding Verification**
- **Wave 5.6 — Teacher Memory**
- **Wave 5.7 — End-to-End Teaching Quality**

**Operational Status:** **PRE-DEVELOPMENT AUDIT, MASTER PLAN, & STAGE 0 SECURITY HARDENING COMPLETE — DEPENDENT WAVE 5.3+ IMPLEMENTATION HELD PENDING INDEPENDENT CODEX PASS ON GATES 1 & 2.** All 4 replay/binding blockers in `tests/wave5-w506-signature-replay-regression.test.ts` are now fixed locally (`30/30` automated suites + lint + typecheck + production build green). Zero Wave 5.3–5.7 production code written; zero production DB/Vercel/DNS/billing/Git operations executed; `BILLING_ENABLED` remains `false` (`src/lib/billing/plans.ts:16`).

---

## 1. Mandatory Pre-Development Audit & Acceptance-Gate Status

### 1.1 Independent Acceptance-Gate Ledger (Current Status)

Per Part 1 and Part 8, Wave 5.3 production integration **cannot begin** until both Wave 5.1 and Wave 5.2 obtain independent Codex `PASS` reports.

| Gate | Required Status | Actual Status (2026-12-22) | Authoritative Evidence & Remaining Step |
|---|---|---|---|
| **Gate 1 — Wave 5.1 Acceptance** | Independent Codex **PASS** (W5-01 through W5-06) | **READY FOR INDEPENDENT RE-VERIFICATION (PENDING CODEX PASS)** | 1. All 4 replay/binding defects surfaced by [`tests/wave5-w506-signature-replay-regression.test.ts`](../../tests/wave5-w506-signature-replay-regression.test.ts) are now **FIXED & PASSING (`exit 0`, suite untouched)**.<br>2. [`tests/wave5-w506-trust-boundary.test.ts`](../../tests/wave5-w506-trust-boundary.test.ts) (Scenarios A–I + Bonus Check) and [`tests/wave5-w506-rls-migration.test.ts`](../../tests/wave5-w506-rls-migration.test.ts) (live isolated PostgreSQL 17.12) both **PASS (`exit 0`)**.<br>3. Updated evidence documented in [`WAVE5_1_W5_06_TRUST_BOUNDARY_REMEDIATION.md`](./WAVE5_1_W5_06_TRUST_BOUNDARY_REMEDIATION.md). **Remaining gate action:** independent Codex re-verification returning `PASS`. |
| **Gate 2 — Wave 5.2 Acceptance** | Independent Codex **PASS** | **READY FOR INDEPENDENT RE-VERIFICATION (PENDING CODEX PASS)** | [`CODEX_WAVE5_2_INDEPENDENT_REVIEW.md`](./CODEX_WAVE5_2_INDEPENDENT_REVIEW.md) returned **FAIL** solely because Wave 5.1's acceptance gate remained open (no standalone high-severity Wave 5.2 defect was reproduced). Wave 5.2 strategy rows now also bind `client_event_id` + all curriculum/timestamp columns inside HMAC-SHA256. **Remaining gate action:** independent Codex `PASS` once Gate 1 closes. |

### 1.2 Gate-1 Security Blockers Resolved in Stage 0 (`tests/wave5-w506-signature-replay-regression.test.ts` — NOW PASS)

All four replay/binding gaps identified in `src/lib/teaching/serverEvidenceAttestation.ts` during the Pre-Development Audit have been resolved and verified:

1. **Assessment Token Replay (`verifyServerAssessmentToken`) — FIXED:** `issueServerAssessmentToken()` embeds a unique CSPRNG `tokenId`; `verifyServerAssessmentToken()` consumes `tokenId` on first valid verification and rejects any second submission (`null`), while never consuming tokens on invalid/wrong-student probes.
2. **Client-Controlled `attemptId` Minting Distinct Event IDs (`buildSignedServerAssessmentRow`) — FIXED:** `client_event_id` is derived deterministically from `(studentId, tokenId)` (or server item/outcome fields when tokenless), completely ignoring client `attemptId`, `studentAnswer`, and `studentReasoning`. Cross-instance serverless replays (empty RAM) are also blocked via DB lookup of `[assessEventId, stratEventId]` + PostgreSQL unique index.
3. **Unbound `client_event_id` in Assessment Row HMAC (`verifyServerAssessmentRow`) — FIXED:** `clientEventId` (and optional `tokenId`) are signed inside `serverEvidence`, and `verifyServerAssessmentRow()` strictly rejects `NULL`, missing, or mutated `client_event_id` and every other persisted column.
4. **Incomplete Curriculum Column Cross-Check in Strategy Row HMAC (`verifyServerStrategyOutcomeRow`) — FIXED:** `strategyEnvelope` signs `clientEventId`, optional `tokenId`, `studentId`, `conceptKey`, `classNumber`, `subjectSlug`, `chapterSlug`, `topicSlug`, `eventType`, `hadHighConfidenceMiss`, `occurredAt`, and `outcome`, and `verifyServerStrategyEnvelope()` / `verifyServerStrategyOutcomeRow()` strictly validate every column.

**Remaining Gate Closure Step Before Wave 5.3:**
- Obtain independent Codex **PASS** closing **Wave 5.1** (Gate 1) and **Wave 5.2** (Gate 2). Only then begin integrated **Wave 5.3** implementation.

---

### 1.3 Verified Current Baseline (2026-12-22 — Post-Stage 0)

- **Git Working Tree (`main` at `b47316f`):** 12 modified tracked files + untracked Wave 5.1/5.2/W5-06/release files. Zero `.env*` files, zero production DB changes, `git diff --check` clean (`exit 0`).
- **Static Checks & Production Build (verified after final Stage 0 edit):**
  - `npm run lint`: **PASS** (`0` errors, `0` warnings)
  - `npx tsc --noEmit`: **PASS** (`0` errors)
  - `npm run build`: **PASS** (`37/37` routes generated, Next.js 16.3.1 webpack)
- **Automated Suites Baseline:**
  - **30 / 30 automated test suites PASS (`exit 0`)** — all `28` `.test.ts` files and both `.test.tsx` files in `tests/`, including `tests/wave5-w506-signature-replay-regression.test.ts` (untouched + verified under Codex preload), `tests/wave5-w506-trust-boundary.test.ts` (Scenarios A–I), `tests/wave5-w506-rls-migration.test.ts` (isolated PostgreSQL 17.12), `tests/wave4-migration-rls.test.ts` (isolated PostgreSQL 17.12), and `tests/adaptive-tutor-and-spaced-rep.test.ts`.
- **Billing Guard:** `BILLING_ENABLED = false` (`src/lib/billing/plans.ts:16`).

---

### 1.4 Complete Reusable Component Audit (Zero Duplication Guarantee)

Every Wave 5.3–5.7 module MUST reuse and extend existing Waves 1–5.2 assets rather than creating parallel systems:

| Existing Module | File Path | Existing Capabilities | Direct Reuse in Waves 5.3–5.7 |
|---|---|---|---|
| **Teaching Intelligence & Schemas** | `src/lib/teaching/teachingIntelligenceEngine.ts`, `schemas.ts` | 5-state `MisconceptionState`, `DifficultyType`, `TeachingDecision`, prerequisite escalation, class cognitive bands. | **5.3, 5.5, 5.6:** Preserve all existing 5-state & `TeachingDecision` fields; attach additive `misconceptionRootCause`, `verificationReport`, and `memoryContext`. |
| **Diagnostic Reasoning** | `src/lib/teaching/diagnosticReasoning.ts` | Authoritative answer/unit parser, W5-05 `verifySubstantiveUnderstanding()`, Devanagari/Romanized/Hinglish normalization, arithmetic slip detector. | **5.3, 5.5:** Reuse `resolveAuthoritativeCorrectness`, `normalizeReasoningForAnalysis`, `parseArithmeticClaims`, and `verifySubstantiveUnderstanding` as foundational validators inside 10-category root-cause diagnosis & multi-level verification. |
| **Adaptive Explanation Engine** | `src/lib/teaching/adaptiveExplanationEngine.ts`, `strategySelector.ts`, `explanationPersonalizer.ts`, `guidedTeachingDialogue.ts` | 8 Wave 5.2 strategies, 9-dial adaptation profile, NCERT accuracy invariants, 8-stage guided dialogue, anti-generic-check guard, Module G fallback. | **5.3, 5.4, 5.6:** Consume Wave 5.3 corrective strategy hints, Wave 5.4 synchronized visual plans, and Wave 5.6 teacher memory preferences inside `selectAdaptiveStrategy()` and `buildAdaptiveDeterministicFallback()`. |
| **Server Evidence Attestation & Loader** | `src/lib/teaching/serverEvidenceAttestation.ts`, `trustedStudentEvidence.ts`, `explanationEffectiveness.ts` | HMAC-SHA256 attestation, server-issued `assessmentToken`, client telemetry sanitization, RLS-scoped loaders/recorders. | **5.3, 5.5, 5.6:** After fixing the 4 replay/binding blockers, serves as the single authoritative persistence & verification layer for misconception recurrence, verification outcomes, and teacher memory facts. |
| **SHA-256 Teaching Cache** | `src/lib/teaching/teachingCache.ts` | Canonical sorted JSON + SHA-256 + exact payload equality + account scoping + diagnostic/stall bypass. | **5.3–5.6:** Include misconception root-cause ID, verification level, and memory fingerprint in canonical identity; bypass cache on active verification & misconception repair turns. |
| **Visual Teaching & 22 NCERT Labs** | `src/lib/whiteboard/visualTeachingIntelligence.ts`, `src/lib/simulations/simulationCatalog.ts` | Topic-aware modality planner, decorative animation suppression on pure definitions, 22 verified interactive simulations (`math-*`, `physics-*`, `chemistry-*`, `biology-*`). | **5.4, 5.7:** Single source of truth for simulation IDs (`INTERACTIVE_SIMULATION_CATALOG`) and decorative suppression; extend with board synchronization cues and reduced-motion/low-power degradation. |
| **Whiteboard Primitives & Timeline** | `src/lib/whiteboard/sceneTypes.ts`, `boardAnnotationEngine.ts`, `timelineController.ts`, `src/lib/classroom/participationEngine.ts` | `BoardStrokePrimitive` (line, polyline, circle, arc, rightAngle, arrow), `LessonTimelineController` (ring-buffered FPS/p95 telemetry, pause/visibility freeze), 5 participation activities (`predict_result`, `complete_equation`, `identify_mistake`, `tap_match`, `choose_diagram`). | **5.4, 5.5:** Reuse `LessonTimelineController` telemetry for automatic low-end degradation and reuse `participationEngine.ts` + `BoardStrokePrimitive` for synchronized interactive demonstrations and verification prompts. |
| **Wave 2/4 Mastery, Profile & Revision** | `src/lib/intelligence/knowledgeProfile.ts`, `unifiedProfile.ts`, `revisionPlanner.ts`, `prerequisiteGraph.ts`, `spacedRepetition.ts` | 4-state `ConceptMasteryState` (`attempted`, `completed_unverified`, `demonstrated_understanding`, `mastered`), question-weighted accuracy, `UnifiedLearningProfile`, `SmartRevisionPlan`, prerequisite graph. | **5.3, 5.5, 5.6:** Reuse `ConceptMasteryState` verbatim (zero second mastery system!); feed verified recurrence into `revisionPlanner.ts` and `prerequisiteGraph.ts`; anchor Wave 5.6 Teacher Memory onto `UnifiedLearningProfile` + `student_learning_events`. |
| **CBSE/NCERT Curriculum Catalog** | `src/lib/curriculum/ncertCatalog.ts`, `cbseExtendedCatalog.ts`, `verifiedTopicCatalog.ts`, `showcaseSampleLessons.ts` | Classes 1–12 verified subject/chapter/subtopic definitions and official source citations. | **5.3, 5.7:** Ground misconception library concepts and Wave 5.7's 9 representative curriculum test scenarios + honest coverage matrix. |

---

## 2. Coordinated Wave 5 Architecture

```mermaid
flowchart TB
  subgraph Client["Classroom & Student Surfaces (EN / HI / Hinglish)"]
    UI["Classroom UI + Interactive Board\n(FuturisticAskMika, InteractiveLearningCanvas, Simulation Lab)"]
  end

  subgraph Security["Authoritative Trust Boundary (Server-Only)"]
    AUTH["Supabase Auth + RLS\n(or Stateless HMAC Demo Session)"]
    ATT["serverEvidenceAttestation.ts\nSingle-use assessmentToken + Full-Row HMAC-SHA256"]
    CACHE["teachingCache.ts\nAccount-Scoped SHA-256 + Exact Payload Verify"]
  end

  subgraph Wave5Core["Coordinated Wave 5 Teaching Stack"]
    W51["Wave 5.1 — Diagnostic Reasoning\n5-State Classifier + Authoritative Grading"]
    W53["Wave 5.3 — Misconception Intelligence\n10-Class Root Cause + NCERT Library + Recurrence"]
    W55["Wave 5.5 — Understanding Verification\n6-Level Bloom/NCERT Probes + Mastery Evidence"]
    W56["Wave 5.6 — Teacher Memory\nVerified Facts vs Inferred Preferences + Decay"]
    W52["Wave 5.2 — Adaptive Explanation Engine\n8 Strategies + 9-Dial Personalizer + 8-Stage Dialogue"]
    W54["Wave 5.4 — Interactive Teaching Engine\nSynchronized Board/Lab Demos + Perf/A11y Degradation"]
  end

  subgraph Persistence["Existing Supabase & Wave 4 Infrastructure"]
    DB_EV[("student_learning_events\n(client_telemetry vs server_verified)")]
    DB_PR[("student_profiles & student_progress\n(Wave 2/4 Unified Profile & Revision)")]
    AI["Gemini Structured Provider\n+ Deterministic Fallback (Module G)"]
  end

  UI --> AUTH --> W51
  DB_EV --> ATT --> W51
  ATT --> W56
  DB_PR --> W56
  W51 --> W53 --> W52
  W55 --> W51
  W56 --> W52
  W52 --> W54
  W54 --> CACHE --> AI --> UI
  W53 --> ATT --> DB_EV
  W55 --> ATT --> DB_EV
```

---

## 3. Phase-by-Phase Engineering Blueprints

---

### Phase A — Wave 5.3: Misconception Intelligence

**Prerequisite Gate:** Wave 5.1 (including all 4 replay fixes) + Wave 5.2 independent Codex `PASS`.

#### 3.1 Architecture & Modules
- `src/lib/teaching/misconceptionSchemas.ts` — Strict Zod schemas for the 10-category `RootCauseCategory`, `MisconceptionKnowledgeEntry`, `RootCauseDiagnosis`, `CorrectionSequencePlan`, and `RecurrenceReport`.
- `src/lib/teaching/misconceptionCatalog.ts` — Curated, NCERT-accurate misconception knowledge library spanning Classes 1–12 across Mathematics, Physics, Chemistry, Biology, English, Hindi, and Social Science. Each entry contains: `id`, `classRange`, `subjectSlug`, `chapterSlugs`, `topicKeywords`, `concept`, `prerequisiteConcept`, `commonMisconception`, `incorrectReasoningPatterns` (EN / Devanagari HI / Romanized Hinglish), `correctConceptualModel`, `counterexample` (EN/HI/Hinglish), `diagnosticQuestion` (EN/HI/Hinglish), `correctiveStrategy`, and optional verified `recommendedSimulationId`.
- `src/lib/teaching/misconceptionIntelligence.ts` — Deterministic root-cause classifier, earliest-incorrect-step pinpointer, counterexample/demonstration/retry sequence builder, and recurrence/prerequisite analyzer reading ONLY server-verified assessment evidence.

#### 3.2 Ten-Category Classification (Preserving Wave 5.1 5-State Contract)
Wave 5.1's `misconceptionState` (`confirmed_misconception`, `likely_misconception`, `possible_careless_error`, `insufficient_evidence`, `demonstrated_understanding`) remains **100% unchanged** for backward compatibility. Wave 5.3 adds an orthogonal `rootCauseCategory`:

| `rootCauseCategory` | Trigger Evidence (Strict Conservative Rules) | Never Triggered By |
|---|---|---|
| `conceptual_misunderstanding` | Explicit flawed conceptual reasoning matching NCERT trap OR ≥2 server-verified misses + conceptual flaw. | A single unreasoned wrong answer. |
| `incorrect_prerequisite` | Verified prerequisite gap (`prerequisiteGraph.ts`) + verified struggle/recurrence or foundational step breakdown. | Client-supplied `recentMistakesCount`. |
| `misapplied_formula` | Wrong formula selected or inverted operation (`I = V × R` instead of `V / R`, `L × W` for perimeter) with explicit reasoning. | Mere mention of a formula name. |
| `procedural_error` | Right formula chosen, wrong multi-step transformation order (e.g., dividing before subtracting in `2x + 4 = 14`). | Guessing or missing working. |
| `calculation_error` | Sound method + explicit arithmetic slip (`parseArithmeticClaims` detects `6 × 4 = 22`). | Conceptual contradiction. |
| `reading_interpretation_error` | Answered a different quantity than asked (e.g., computed perimeter when area was requested, or wrong unit family `3 V` vs `3 A` with valid numeric ratio). | Arbitrary wrong number with no reasoning. |
| `language_comprehension_difficulty` | Explicit language/vocabulary confusion cues (`"what does perimeter/प्रतिरोध mean"`, bilingual mismatch) without conceptual rejection. | General silence. |
| `careless_mistake` | Isolated slip with explicit self-correction cue or high trusted accuracy (`>= 80%`) and zero prior verified misses on topic. | Repeated verified misses. |
| `guessing` | Explicit guess marker (`GUESS_RE`: `"guessed"`, `"tukka"`, `"तुक्का"`, `"idk"`). | Genuine attempted working. |
| `insufficient_evidence` | Default conservative state whenever reasoning is missing, vague, or single unreasoned wrong answer. | *(Safe default)* |

#### 3.3 Correction & Verification Protocol
1. Pinpoint the **earliest broken reasoning step** (never overwhelm with a full lecture).
2. Explain **why** that step fails using a crisp **counterexample** (e.g., for `"bigger denominator = bigger fraction"`: sharing 1 roti among 4 friends vs. 2 friends).
3. Pair with a contextual demonstration (Wave 5.4 verified lab or board sketch).
4. Require an **independent retry** on an isomorphic or transfer item — claiming `"Yes, I understand"` NEVER marks a misconception resolved; only a server-verified `demonstrated_understanding` outcome resolves it.
5. **Recurrence Detection:** Queries cryptographically verified `server_verified` assessment records for the same `conceptKey` / `misconceptionId` across sessions; flags `recurrenceCount >= 2` to trigger targeted prerequisite revision and push high-urgency revision entries into Wave 4's `revisionPlanner.ts`.

---

### Phase B — Wave 5.4: Interactive Teaching Engine

**Prerequisite Gate:** Wave 5.3 independent Codex `PASS`.

#### 4.1 Architecture & Modules (Reusing Wave 3 Whiteboard + 22 Labs)
- `src/lib/teaching/interactiveTeachingSchemas.ts` — Zod schemas for `InteractiveDemoPlan`, `SynchronizedBoardStep`, `StudentInteractionSpec`, `DevicePerformanceTier`, and `VisualFallbackSpec`.
- `src/lib/teaching/interactiveTeachingEngine.ts` — Unifies Wave 3 `planVisualTeachingStrategy()`, `INTERACTIVE_SIMULATION_CATALOG` (22 labs, strictly schema-validated so invented IDs are impossible), `BoardStrokePrimitive` step plans (`src/lib/whiteboard/sceneTypes.ts`), and `buildStepParticipationActivity()` (`src/lib/classroom/participationEngine.ts`).
- `src/lib/whiteboard/performanceBudget.ts` — Reuses `LessonTimelineController.getPerfSummary()` (`avgFps`, `p95FrameMs`, `droppedFrames`) + `prefers-reduced-motion` media query to adapt smoothly across 3 tiers:
  - `full_60fps`: progressive stroke animations + live simulation physics + smooth transitions.
  - `balanced_30fps`: stepped keyframe drawing + throttled redraws for weaker laptops/mobile devices.
  - `reduced_motion_static`: respects `prefers-reduced-motion: reduce` and low-memory fallbacks — crisp static progressive panels with full interactive controls, zero motion sickness, zero CPU spikes.

#### 4.2 Synchronized Visual-Speech & Meaningful Interaction Contract
- **No decorative animations:** Pure definitions remain `visualNeeded: false, decorativeSuppressed: true` (reusing `visualTeachingIntelligence.ts`).
- **Synchronized cues:** Every `SynchronizedBoardStep` binds `{ speechSegmentIndex, highlightTarget, boardPrimitives | simulationAction, studentPrompt }` so teacher narration, avatar gaze/gesture, and board drawing advance together via `LessonTimelineController`.
- **Six meaningful student interactions** (extending `participationEngine.ts`):
  1. `predict_next` — predict outcome before animation plays (e.g., doubling resistance in Ohm's law lab).
  2. `manipulate_variable` — adjust real verified simulation control sliders (`numerator/denominator`, `V/R`, `angle`, `m/c`) to hit a concept-anchored target.
  3. `complete_missing_step` — fill the missing algebraic/arithmetic transition step.
  4. `spot_mistake` — identify the exact broken line in a flawed worked solution.
  5. `explain_observation` — 1-sentence cause-and-effect explanation after manipulating a visual (verified by Wave 5.5).
  6. `construct_or_classify` — tap/select geometric/diagram properties.
- **Non-interactive fallback:** When no verified simulation exists for a concept (e.g., History, Literature, or unsupported lab), emits a meaningful structured board diagram, timeline, flowchart, or comparison table with explicit `fallbackRationale` and `simulationId: null`.

---

### Phase C — Wave 5.5: Understanding Verification

**Prerequisite Gate:** Wave 5.4 independent Codex `PASS`.

#### 5.1 Architecture & Modules
- `src/lib/teaching/verificationSchemas.ts` — Zod schemas for `VerificationLevel` (`recall`, `basic_understanding`, `application`, `analysis`, `transfer`, `independent_problem_solving`), `VerificationPromptType` (all 7 conceptual modalities), `VerificationProbe`, `VerificationEvaluation`, and `StudentUnderstandingReport`.
- `src/lib/teaching/understandingVerificationEngine.ts` — Adaptive multi-level verifier reusing `diagnosticReasoning.ts` (`resolveAuthoritativeCorrectness`, `verifySubstantiveUnderstanding`, `parseArithmeticClaims`) + Wave 2 `ConceptMasteryState` (`knowledgeProfile.ts`).

#### 5.2 Anti-Gaming & Mastery Evidence Invariants
1. **Six progressive levels:**
   - Level 1 `recall` (cannot alone earn `demonstrated_understanding` or `mastered`)
   - Level 2 `basic_understanding` (own-words explanation / why answer holds)
   - Level 3 `application` (solve new numerical/contextual problem with fresh givens)
   - Level 4 `analysis` (spot incorrect solution / complete missing reasoning step / predict effect of changing a variable)
   - Level 5 `transfer` (apply concept in a different context)
   - Level 6 `independent_problem_solving` (unscaffolded multi-step solution)
2. **Anti-duplicate-question mastery guard:** Server tracks hashed `questionHash` values from verified assessment rows (`serverEvidenceAttestation.ts`). Answering the **same identical question** repeatedly NEVER satisfies spaced/transfer mastery requirements; advancing from `demonstrated_understanding` → `mastered` requires verified performance on a **distinct question hash** (new numbers/context) plus Wave 2's spaced retrieval rule (`reviewCount >= 1`, accuracy `>= 90%`, zero unresolved verified mistakes or high-confidence traps).
3. **Zero XP/click/length inflation:** Completion clicks, XP, coins, study seconds, and long unsubstantiated prose are strictly excluded from mastery promotion.
4. **Auditable `StudentUnderstandingReport`:** Outputs explicit, evidence-backed fields: `understoodConcepts`, `uncertainAreas`, `activeMisconceptions`, `prerequisiteAttentionNeeded`, `recommendedNextPractice`, and `evidenceAuditTrail`.

---

### Phase D — Wave 5.6: Teacher Memory

**Prerequisite Gate:** Wave 5.5 independent Codex `PASS`.

#### 6.1 Architecture & Modules (Zero Competing Mastery System)
- `src/lib/teaching/teacherMemorySchemas.ts` — Strict Zod schemas separating:
  - `ObservedLearningFact` (strictly derived from server-verified assessment rows & Wave 4 `UnifiedLearningProfile` — strengths, verified weaknesses, current `ConceptMasteryState`, verified prerequisite gaps, recurring misconceptions, revision urgency).
  - `InferredTeachingPreference` (inferred ONLY from server-verified confusion-to-understanding recoveries — e.g., `examples_first`, `visual_first`, `step_by_step`, `practice_first`, `simpler_language`, `extra_demonstrations`, each carrying `confidence`, `evidenceCount`, `evidenceSource`, `createdAt`, `updatedAt`, `expiresAt`, and `contradictionCount`).
  - `TeacherMemorySnapshot` (bounded, privacy-clean summary injected into `strategySelector.ts`, `explanationPersonalizer.ts`, and `revisionPlanner.ts`).
- `src/lib/teaching/teacherMemoryEngine.ts` — Pure deterministic memory synthesizer & decay/contradiction reconciler:
  - **Time decay:** Preferences and recency weights decay smoothly over configurable half-lives (e.g., 30–60 days) so stale patterns from earlier chapters don't fossilize Mika's teaching style.
  - **Contradiction correction:** If a previously preferred strategy fails 2 verified times in a row, its confidence is immediately downgraded/superseded by newly verified effective strategies.
  - **Strict separation of facts vs. inferences:** Prompts and UI explicitly separate verified facts from low/moderate-confidence inferred teaching preferences; Mika never makes unsupported assumptions or psychological labels about students.

#### 6.2 Storage & Database Migration Analysis (Required Justification Gate)
- **Can existing tables support Wave 5.6 without a new table?**
  - **Observed facts (Mastery, Revision, Prerequisites, Verified Misses, Verified Strategy Recoveries):** **YES — 100% supported today** by existing `student_learning_events` (cryptographically attested `server_verified` rows) + `student_progress` + `student_profiles` + `UnifiedLearningProfile` + `SmartRevisionPlan`.
  - **Inferred preference cache & lifecycle metadata (`expiresAt`, `contradictionCount`):** Can be **derived deterministically on read** from the last 120 `server_verified` rows in `student_learning_events` (zero extra table, zero sync drift, automatic RLS isolation!).
  - **When would a new migration (`student_teacher_memory`) be genuinely justified?** ONLY if longitudinal read benchmarks show scanning `student_learning_events` beyond 120 rows loses multi-month strategy effectiveness history or exceeds acceptable server latency (>100ms). Unless that measured limitation occurs during Wave 5.6 implementation, **ZERO new database tables will be added**, preventing a second competing state store. If a migration ever becomes strictly necessary, it will include strict `(select auth.uid()) = student_id` RLS, server-only write enforcement, and a paired `.rollback.sql` verified on isolated PostgreSQL 17.12 — never applied to production without owner authorization.

#### 6.3 Privacy & Security Rules
- **No raw conversation retention:** Never persist raw student chat transcripts into teacher memory; retain only structured, non-PII pedagogical signals (`conceptKey`, `misconceptionId`, `strategyUsed`, `verificationLevel`, `outcome`, timestamps).
- **No sensitive personal profiling:** Strictly prohibited from inferring or storing emotional, socioeconomic, medical, disability, demographic, or personality attributes.
- **No client-generated memory facts:** All memory facts originate exclusively from server-verified assessment outcomes verified via `serverEvidenceAttestation.ts` (post-Gate-1 replay fix).

---

### Phase E — Wave 5.7: End-to-End Teaching Quality

**Prerequisite Gate:** Wave 5.6 independent Codex `PASS`.

#### 7.1 Honest Curriculum Catalog Reality Check (From Pre-Development Audit)
Inspecting `src/lib/curriculum/verifiedTopicCatalog.ts` and `src/lib/curriculum/ncertCatalog.ts` revealed an important quality fact that Wave 5.7 MUST report honestly:
- While the catalog covers CBSE Classes 1–12 across verified subjects, several chapters in `verifiedTopicCatalog.ts` contain **templated subtopic headings** (e.g., `"X.1 Introduction to ... / X.2 Key Concepts, Exploration & Activities / X.3 Practice Questions & Summary Review"` or minor PDF-extraction spacing artifacts like `"10and1is 11Eleven"` and `"calledshrubs."`), rather than uniformly audited hand-curated lessons.
- Furthermore, live lessons are generated dynamically by Gemini (with deterministic curriculum fallback when Gemini is offline). Therefore, **having a topic row in the catalog does NOT prove a verified, error-free lesson exists**, and Wave 5.7 will explicitly report tested vs. untested vs. templated/incomplete curriculum areas without ever claiming 100% curriculum quality.

#### 7.2 Nine Mandatory End-to-End 10-Step Teaching Scenarios

| # | Class & Subject | Representative NCERT Concept | Visual / Simulation Asset | 10-Step Integrated Verification Flow |
|---|---|---|---|---|
| 1 | **Class 1 Mathematics** | Counting & Grouping / Shapes (Joyful Mathematics) | `math-geometry` / Board counting sketch | Initial age-appropriate explanation (≤12 words/sentence) → incorrect counting reasoning → gentle diagnostic Q → `conceptual_misunderstanding`/`counting` classification → visual analogy adaptation → board demo → independent retry → Level 2–3 verification → mastery state (no premature `mastered`) → memory update. |
| 2 | **Class 3 Arithmetic** | Grouping, Multiplication & Addition/Subtraction | `math-area-perimeter` array / worked board | 10-step flow verifying `calculation_error` vs `procedural_error`, non-answer-dumping hint, EN/HI/Hinglish continuity. |
| 3 | **Class 5 Fractions** | Equal Shares & Comparing Unit Fractions (`1/2` vs `1/4`) | `math-fractions` (`Interactive Fraction Builder`) | 10-step flow testing `"bigger denominator = bigger fraction"` misconception, roti counterexample, interactive fraction lab manipulation, independent retry on `1/3` vs `1/6`, transfer verification. |
| 4 | **Class 6 Geometry** | Lines, Angles & Perimeter vs. Area | `math-angles` / `math-area-perimeter` | 10-step flow testing Area/Perimeter formula swap (`misapplied_formula`), interactive grid/protractor demo, Hindi/Hinglish continuity. |
| 5 | **Class 8 Algebra** | Linear Equations in One Variable (`2x + 4 = 14`) | `math-algebra` (`Algebra Equation Balance`) | 10-step flow testing sign/transposition `procedural_error`, balance-pan demo, fresh-equation transfer (`3x - 5 = 16`). |
| 6 | **Class 9 Science** | Gravitation (Free Fall in Vacuum) / Atomic Structure (`2n²` & Helium duplet) | `physics-force` / `chemistry-atomic` | 10-step flow testing `"heavier falls faster"` or `"M-shell max 8"` misconception, verified lab demo, NCERT accuracy invariant check. |
| 7 | **Class 10 Electricity** | Ohm's Law (`V = I × R`, `I = V / R`) | `physics-electricity` | 10-step flow testing W5-05 generic vocab rejection, `I = V × R` trap, arbitrary numbers (`V=20 V, R=5 Ω`), live server-verified recurrence & resolution. |
| 8 | **Class 11 Math / Physics** | Straight Lines (`y = mx + c`) or Motion & Kinematics | `math-graphs` / `physics-motion` | 10-step flow verifying `senior_secondary` (`exam_rigorous`, `formal_equations_and_units`), graph slope/kinematics manipulation, Level 5 transfer check. |
| 9 | **Class 12 Math / Physics** | Electrostatics / Electric Charges & Current Electricity | `physics-electrostatics` / `physics-electricity` | 10-step flow verifying CBSE board-exam rigor, formal notation & SI units, multi-step analysis verification, teacher memory persistence. |

#### 7.3 Sixteen Quality Dimensions & Curriculum Coverage Matrix
Wave 5.7 will deliver `docs/wave5/WAVE5_7_END_TO_END_QUALITY_REPORT.md` containing an explicit coverage matrix across all 16 required dimensions (curriculum accuracy, age-appropriateness, conceptual correctness, diagnostics, misconception ID, adaptive teaching, visual accuracy, simulation correctness, understanding verification, teacher memory, EN/HI/Hinglish continuity, progress persistence, auth/RLS isolation, desktop `1280×900` & mobile `375×812` UX, FPS/reduced-motion accessibility, and Gemini outage fallback), marking every untested or templated area honestly as `PARTIAL` or `NOT VERIFIED`.

---

## 4. API & Data Contracts (Additive & Backward-Compatible)

All Wave 5.3–5.7 additions extend existing routes without breaking Wave 1–5.2 callers:

| Endpoint | Current Role | Planned Additive Wave 5.3–5.6 Extensions | Backward Compatibility |
|---|---|---|---|
| `POST /api/quiz` & `POST /api/lesson` | Generate quiz/lesson + attach `assessmentToken` (auth only) | Include unique server `tokenId` (`jti`) inside `assessmentToken` for single-use replay prevention (Gate 1 fix) and optional `verificationLevel` metadata. | 100% additive optional fields. |
| `POST /api/chat` | Auth/demo tutoring, W5.1 diagnostics, W5.2 adaptive explanation | Add optional `misconceptionDiagnosis` (5.3), `interactiveDemoPlan` (5.4), `verificationReport` (5.5), and `memorySignalsUsed` (5.6) to response JSON; consume single-use `assessmentToken` before recording server-verified evidence. | All Wave 1–5.2 request/response fields preserved unchanged. |
| `POST /api/learning/events` | Client telemetry ingestion (Wave 4 dashboard) | Remains strictly `evidenceOrigin: "client_telemetry"` with recursive reserved-key stripping; never writes `server_verified` records. | 100% unchanged for Wave 4 dashboard & tests. |
| `GET /api/dashboard/*` / Server Data | Load `UnifiedLearningProfile` & `SmartRevisionPlan` | Surface verified misconception recurrence and Wave 5.6 educational memory summaries strictly from verified server evidence without altering `student_progress` semantics. | Zero breaking changes to existing dashboard workspaces. |

---

## 5. Security Threat Model (Waves 5.1–5.7)

| Threat | Attack Surface | Mitigation (Gate 1 + Waves 5.3–5.6) |
|---|---|---|
| **T1 — Forged learning events** | `POST /api/learning/events` (`mistake_recorded`, `mistake_resolved`, `quiz_attempt`, `spaced_review`, `strategy_feedback`) | Recursive reserved-key stripping + unconditional `evidenceOrigin: "client_telemetry"` tag; excluded from all trusted diagnostic/memory/effectiveness loaders. |
| **T2 — Direct PostgREST forged `INSERT`** | Authenticated Supabase JWT calling `/rest/v1/student_learning_events` | Server-only HMAC-SHA256 `serverAttestation` verified via `crypto.timingSafeEqual`; production fails closed if server signing secret is missing. |
| **T3 — Assessment token replay & `attemptId` gaming** *(ACTIVE GATE-1 BLOCKER)* | Reusing one `/api/quiz` `assessmentToken` twice or mutating client `attemptId` | **Gate-1 Fix Required:** Add unique `jti` inside `assessmentToken`, enforce server-side single-use consumption (`consumedTokenStore` + DB `client_event_id` bound strictly to `jti`, NEVER client-controlled `attemptId`). |
| **T4 — Valid HMAC row copy / column mutation** *(ACTIVE GATE-1 BLOCKER)* | Copying valid `metadata` from `GET /api/learning/events` to a new `client_event_id` or altered curriculum columns | **Gate-1 Fix Required:** Sign `client_event_id` inside `serverEvidence` AND bind/cross-check `class_number`, `chapter_slug`, `topic_slug`, `concept_key`, and `client_event_id` inside both `verifyServerAssessmentRow()` and `verifyServerStrategyOutcomeRow()`. |
| **T5 — Direct PostgREST `DELETE` erasure** | Authenticated JWT deleting own `server_verified` rows | Local defense-in-depth migration `20261223_wave5_server_verified_evidence_rls.sql` (verified on PostgreSQL 17.12; pending owner production approval). |
| **T6 — Artificial mastery via repeated identical questions** | Answering the same easy question repeatedly in Wave 5.5 | Server checks distinct `questionHash` values + Wave 2 spaced retrieval (`reviewCount >= 1`) + zero unresolved verified mistakes; XP/clicks/length ignored. |
| **T7 — Teacher memory poisoning / PII leakage** | Injecting PII or fake preferences into Wave 5.6 memory | Memory reads ONLY cryptographically verified rows; zero raw chat transcripts persisted; `stripAccidentalPii()` enforced on all dialogue fields; strict student-only RLS isolation; no psychological/sensitive profiling. |
| **T8 — Unverified demo / cross-tenant leakage** | Demo cookies or Student B querying Student A | Distinct `accountScope` in `teachingCache.ts`, `studentId` signed inside every HMAC, demo sessions never receive `assessmentToken` and never write DB rows. |
| **T9 — Accidental billing / production drift** | Billing flags, migrations, deployments | `BILLING_ENABLED = false` enforced across tests; zero production operations without explicit authorization. |

---

## 6. Master Phase Execution & Independent Quality-Gate Roadmap

Per Part 8, phases MUST execute in strict sequential gate order — no phase advances until the prior phase has an independent Codex **PASS**:

| Stage | Scope | Mandatory Automated & Manual Checks | Exit Gate |
|---|---|---|---|
| **Stage 0 (Immediate Blocker)** | Close Gate 1 (fix 4 replay/binding defects in `serverEvidenceAttestation.ts` + `trustedStudentEvidence.ts` + `explanationEffectiveness.ts`) & Gate 2 (Wave 5.2 re-verification) | `wave5-w506-signature-replay-regression.test.ts` PASS + all 30 suites + PostgreSQL 17 RLS + lint/tsc/build | **Codex PASS on Wave 5.1 & Wave 5.2** |
| **Stage 1 — Wave 5.3** | Misconception Intelligence (10-class root cause, NCERT misconception library, counterexample/retry flow, recurrence detection, EN/HI/Hinglish) | New Wave 5.3 unit + adversarial + multilingual suites + Wave 1–5.2 regressions + lint/tsc/build + Desktop/Mobile QA + `WAVE5_3_IMPLEMENTATION_REPORT.md` | **Codex PASS on Wave 5.3** |
| **Stage 2 — Wave 5.4** | Interactive Teaching Engine (visual selection, synchronized board/lab demos, 6 interaction modes, reduced-motion & FPS degradation) | New Wave 5.4 visual/sync/perf/a11y suites + Wave 1–5.3 regressions + lint/tsc/build + Desktop/Mobile QA + `WAVE5_4_IMPLEMENTATION_REPORT.md` | **Codex PASS on Wave 5.4** |
| **Stage 3 — Wave 5.5** | Understanding Verification (6-level probes, 7 conceptual modalities, anti-duplicate-question mastery evidence, auditable reporting) | New Wave 5.5 anti-gaming/mastery suites + Wave 1–5.4 regressions + lint/tsc/build + Desktop/Mobile QA + `WAVE5_5_IMPLEMENTATION_REPORT.md` | **Codex PASS on Wave 5.5** |
| **Stage 4 — Wave 5.6** | Teacher Memory (verified facts vs. inferred preferences, decay/contradiction lifecycle, privacy & RLS audit, zero competing mastery store) | New Wave 5.6 memory/privacy/RLS suites + Wave 1–5.5 regressions + lint/tsc/build + Desktop/Mobile QA + `WAVE5_6_IMPLEMENTATION_REPORT.md` | **Codex PASS on Wave 5.6** |
| **Stage 5 — Wave 5.7** | End-to-End Teaching Quality (all 9 CBSE Class 1–12 scenarios × 10 steps, 16 quality dimensions, honest curriculum coverage matrix, final integrated Wave 5 release report) | Full integrated suite + Desktop (`1280×900`) & Mobile (`375×812`) QA + PostgreSQL 17 RLS + `WAVE5_7_END_TO_END_QUALITY_REPORT.md` + `WAVE5_FINAL_RELEASE_REPORT.md` | **Codex Integrated PASS + Owner Release Authorization** |

---

## 7. Operational & Non-Production Confirmation

- **No Wave 5.3–5.7 production code was implemented** during this pre-development audit while Gates 1 & 2 remain open.
- **Zero production operations executed:** no production migrations, no Supabase writes, no Vercel deployments, no commits/pushes, no DNS/billing/account/secret changes.
- `BILLING_ENABLED` remains `false` (`src/lib/billing/plans.ts:16`).
- **Recommended Immediate Next Step:** Authorize closing **Stage 0** (fixing the 4 reproduced replay/binding defects in `tests/wave5-w506-signature-replay-regression.test.ts`), followed by independent Codex re-verification of Wave 5.1 & Wave 5.2 before beginning Wave 5.3 implementation.
