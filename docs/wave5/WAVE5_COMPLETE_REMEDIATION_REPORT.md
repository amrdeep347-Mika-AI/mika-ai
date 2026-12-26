# MIKA AI — WAVE 5 COMPLETE REMEDIATION & PRODUCTION HARDENING REPORT

**Date:** 2026-12-26  
**Repository:** `D:\mika-ai`  
**Git Baseline:** `fe30d55dd4a90788a1b93d88b46689bd41bcef17` (`main`, uncommitted local working tree — NOT committed or pushed)  
**Previous Baseline:** `b47316f`  
**Audit Source:** `docs/wave5/CODEX_WAVE5_FULL_RELEASE_AUDIT.md` (`AUDIT-01` through `AUDIT-12`: 6 HIGH, 5 MEDIUM, 1 LOW)  
**Production Target (UNMODIFIED):** `https://mikaai.in` | Vercel project `mika-ai-boy3` | Supabase project `ppytyvmaswvvhsxtpwqd`  
**Status:** **READY FOR INDEPENDENT CODEX RE-VERIFICATION — NOT DECLARED ACCEPTED, NOT COMMITTED, NOT DEPLOYED**

---

## 1. Strict Operating Safety Attestation

Every production safety rule was enforced without exception:

- **Zero production deployments** executed.
- **Zero production Supabase migrations, RLS changes, or data writes** executed.
- **Zero Vercel environment variables or secrets** read/exposed/modified.
- **Zero commits, pushes, merges, or DNS/domain changes** executed.
- **Billing remains disabled:** `BILLING_ENABLED = false` verified in `src/lib/billing/plans.ts:16`.
- **No existing Wave 1–4 features removed** and no existing security assertions weakened (`tests/wave2-learning-intelligence.test.ts` and `tests/wave5-w506-signature-replay-regression.test.ts` remain unmodified and passing).
- **Wave 5 is NOT declared accepted** in this report; independent Codex verification and separate owner approval are required prior to any production rollout.

---

## 2. Complete Remediation Matrix (`AUDIT-01` – `AUDIT-12`)

| ID | Severity | Root Cause (from Audit) | Changed / Created Files | Implemented Fix | Reproducible Verification & Result | Remaining Honest Limitations | Production Actions Needed (Owner Approval Required) |
|---|---|---|---|---|---|---|---|
| **`AUDIT-01`** | **HIGH** | `serverEvidenceAttestation.ts` and `demoSession.ts` fell back to `SUPABASE_SERVICE_ROLE_KEY` in production and lacked key versioning (`kid`) or rotation support. | `src/lib/teaching/serverEvidenceAttestation.ts`, `src/lib/security/demoSession.ts`, `tests/wave5-remediation-gate-a-hmac-rls.test.ts`, `tests/live-security.test.ts` | Dedicated `DIAGNOSTIC_EVIDENCE_SECRET` and `DEMO_SESSION_SECRET` with zero fallback to `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY`; fail-closed in `NODE_ENV=production` if absent or `<16` chars; `<kid>:<base64url>` versioned keyring (`DIAGNOSTIC_EVIDENCE_KEY_VERSION`, `DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS`, `DEMO_SESSION_KEY_VERSION`, `DEMO_SESSION_PREVIOUS_SECRETS`) binding `kid` into the HMAC input with constant-time verify and legacy demo-cookie transition decode. | `tests/wave5-remediation-gate-a-hmac-rls.test.ts` (PASS): verifies production fail-closed without fallback, multi-key rotation without invalidating prior rows, retirement rejection after key removal, and tampered-`kid` rejection. Also empirically proven during `live-security.test.ts` when `next start` failed closed without `DEMO_SESSION_SECRET`. | Production Vercel project does not yet have `DIAGNOSTIC_EVIDENCE_SECRET` or `DEMO_SESSION_SECRET` configured. **Must provision both secrets in Vercel BEFORE deploying.** | **Vercel Env Config + Code Deploy + Owner Approval** |
| **`AUDIT-02`** | **HIGH** | Trusted loaders (`trustedStudentEvidence.ts`, `explanationEffectiveness.ts`, `teacherMemoryEngine.ts`) queried `student_learning_events` with `LIMIT 120` over mixed rows, letting 120 `client_telemetry` rows (or future-dated timestamps) evict all `server_verified` evidence. | `src/lib/teaching/serverEvidenceClient.ts` *(new)*, `src/lib/teaching/trustedStudentEvidence.ts`, `src/lib/teaching/explanationEffectiveness.ts`, `src/lib/teaching/teacherMemoryEngine.ts`, `app/api/learning/events/route.ts`, `tests/wave5-remediation-gate-a-hmac-rls.test.ts` | Added `queryServerVerifiedLearningEvents()` filtering strictly server-side on `metadata->>evidenceOrigin = 'server_verified'`, `client_event_id LIKE 'srv-%'`, and `occurred_at <= now + 5m` before ordering/paginating (up to 600 rows); migrated all 3 loaders to it; rejected future `occurred_at` (`> now + 5m`), pre-2020 dates, and `srv-` prefixes in `POST /api/learning/events`; added future-timestamp verification rejection inside HMAC verifiers. | `tests/wave5-remediation-gate-a-hmac-rls.test.ts` (PASS): 500-row client telemetry flood (including forged `2099` timestamps) causes **zero** eviction across all 3 loaders (`trustedPriorMissCount`, `effectivenessProfile`, `teacherMemorySnapshot`). | Requires `20261226_wave5_evidence_trust_and_rls_hardening.sql` (and its partial index `idx_student_learning_events_server_verified`) in production for full DB-level enforcement and O(log n) query speed. | **SQL Migration + Code Deploy + Owner Approval** |
| **`AUDIT-03`** | **HIGH** | Classroom frontend never stored, passed, or submitted `assessmentToken`, leaving `server_verified` rows permanently at `0` for real browser students. | `src/lib/ai/types.ts`, `src/lib/ai/adaptiveTutor.ts`, `app/api/lesson/route.ts`, `app/api/lesson/translate/route.ts`, `app/api/quiz/route.ts`, `src/components/classroom/futuristic/FuturisticQuizPanel.tsx`, `app/boards/.../chapters/[chapterSlug]/page.tsx`, `tests/wave5-remediation-gate-b-tokens-mastery.test.ts` | Issued `assessmentToken` on `/api/lesson` (`quiz`, `teachingSteps`, `understandingCheck`) and `POST /api/quiz` for authenticated users only (never demo); safely re-issued translated tokens on `/api/lesson/translate` ONLY when incoming `sourceLesson` carries a valid server token for that student/topic; implemented `PUT /api/quiz` authoritative grading & HMAC-signed DB persistence returning fresh single-use `followUpToken`s (idempotent retry deduplication, expired/wrong-student handling); threaded tokens strictly in React memory (`quizFollowUpTokensRef`, never `localStorage`/`sessionStorage`) into `PUT /api/quiz` and `POST /api/chat` for both quiz & step quick checks. | `tests/wave5-remediation-gate-b-tokens-mastery.test.ts` (PASS): proves full lifecycle `/api/lesson` -> `/api/lesson/translate` -> `PUT /api/quiz` -> `followUpToken` -> `POST /api/chat` writes verified assessment + strategy rows; rejects demo minting, forged translation oracle, expired tokens, wrong-student tokens, and duplicate-retry follow-up minting. | Live browser E2E against production `https://mikaai.in` remains pending deployment + owner-approved synthetic QA (`AUDIT-12`). | **Code Deploy + Owner-Approved Post-Deploy QA** |
| **`AUDIT-04`** | **HIGH** | `/api/chat` ran `buildAdaptiveExplanationPlan()` before verifying `assessmentToken`, allowing tokenless fabricated `answerEvaluation` turns to return `verifiedMasteryState = "mastered"` and clear unresolved high-confidence misses. | `src/lib/teaching/trustedStudentEvidence.ts`, `src/lib/teaching/understandingVerificationEngine.ts`, `src/lib/teaching/adaptiveExplanationEngine.ts`, `app/api/chat/route.ts`, `tests/wave5-remediation-gate-b-tokens-mastery.test.ts`, `tests/wave5-chat-reliability-and-security.test.ts` | Added non-consuming `preVerifyServerAssessmentToken()` (verifies signature + process memory + cross-instance DB `[assessEventId, stratEventId]`) executed **before** `buildAdaptiveExplanationPlan()`; threaded `assessmentTokenVerified` into `buildStudentUnderstandingReport()` and `adaptiveExplanationEngine.ts`; when `false`, blocks same-turn mastery promotion, preserves `unresolvedVerifiedMistakesCount` & `hasUnresolvedHighConfidenceMiss`, blocks `advance_with_challenge`, and appends `unattested_turn_mastery_blocked` to `evidenceAuditTrail`. | `tests/wave5-remediation-gate-b-tokens-mastery.test.ts` (PASS): reproduces exact Codex attack (2 prior verified successes + 2 unresolved high-confidence misses + tokenless `12 / 4 = 3`) and proves `verifiedMasteryState` stays non-promoted, unresolved misses stay `2`, high-confidence flag stays `true`, `advance_with_challenge` is blocked, and zero rows are written. | None locally; post-deploy synthetic QA recommended. | **Code Deploy** |
| **`AUDIT-05`** | **HIGH** | Wave 5.3–5.6 outputs (`misconceptionDiagnosis`, `verificationReport`, `teacherMemorySnapshot`, `verifiedRecurringConcepts`, `resolvePerformanceBudget`, `synchronizedSteps`/`simulationControlPatch`) were disconnected from Classroom UI, Dashboard/Revision Planner, Study Coach, and live board/lab renderer; students had no memory inspect/correct/reset path. | `app/api/learning/memory/route.ts` *(new)*, `src/components/classroom/futuristic/FuturisticAskMika.tsx`, `src/components/classroom/futuristic/IntelligentTeachingBoard.tsx`, `src/components/classroom/futuristic/InteractiveLearningCanvas.tsx`, `app/boards/.../chapters/[chapterSlug]/page.tsx`, `src/lib/dashboard/serverData.ts`, `src/components/dashboard/DashboardCommandCenter.tsx`, `src/components/dashboard/ProfileSettingsPanel.tsx`, `app/api/coach/route.ts`, `src/lib/coach/coachPrompt.ts`, `src/lib/coach/deterministicCoach.ts`, `tests/wave5-remediation-gate-c-integration.test.ts` | (1) Rendered student-friendly non-JSON cards in `FuturisticAskMika.tsx` for `misconceptionDiagnosis` (preserving uncertainty), `verificationReport` (verified vs practice-only), `teacherMemorySnapshot` (deep-link to `/dashboard?section=profile`), and clickable `synchronizedSteps` buttons. (2) Wired `resolvePerformanceBudget()` + `readBrowserHardwareProfile()` into `IntelligentTeachingBoard.tsx` RAF loop (`balanced_30fps` throttling, `reduced_motion_static` mode, `data-performance-tier`). (3) Wired `applyGuidedDemoStep()` applying `simulationControlPatch` to `simulationParamsBySim` + board cues + structured non-STEM fallback in `InteractiveLearningCanvas.tsx` and `page.tsx`. (4) Added authenticated `GET`/`PATCH`/`DELETE /api/learning/memory` using server-signed memory control records (no new DB table, preserves anti-DELETE RLS) + Dashboard Profile UI clearly separating Observed Verified Facts vs Tentative Inferred Preferences with Dismiss/Restore/Reset. (5) Wired `loadTeacherMemorySnapshot()` in `serverData.ts` (zero service-role key), passed `verifiedRecurringConcepts` to `buildSmartRevisionPlan()` in `DashboardCommandCenter.tsx`, and injected `<server_verified_memory>` separated from `<fact_sheet>` in `/api/coach`. | `tests/wave5-remediation-gate-c-integration.test.ts` (PASS): verifies Classroom Ask Mika SSR cards, `resolvePerformanceBudget()` wiring, STEM lab patch + non-STEM board fallback, Revision Planner `Critical Trap` elevation, Profile Memory card SSR, `/api/learning/memory` GET/PATCH/DELETE + cross-student isolation, and `/api/coach` server-verified memory separation + fallback. | Live browser visual & interaction check on production remains subject to post-deploy QA (`AUDIT-12`). Note: Dashboard overall completion tiles still aggregate Wave 1–4 `student_progress` for backward compatibility while Verified Memory, Revision Planner `Critical Trap` urgency, and Study Coach now explicitly prioritize server-verified evidence. | **SQL Migration (`20261226_wave5_evidence_trust_and_rls_hardening.sql`) + Code Deploy** |
| **`AUDIT-06`** | **HIGH** | `475 / 1,114` chapters (`42.6%`) used duplicated generic 3-item templates; PDF-extraction glitches existed in student-facing topic titles; >99% of lessons rely on dynamic runtime Gemini generation. | `src/lib/curriculum/verifiedTopicCatalog.ts`, `src/lib/curriculum/curriculumQualityInventory.ts` *(new)*, `src/lib/curriculum/ncertCatalog.ts`, `tests/wave5-remediation-gate-d-misconception-curriculum.test.ts` | Cleaned all 31 affected chapter entries across Classes 1–12 containing PDF-extraction glitches (`10and1is 11Eleven`, `belowkolam`, `calledshrubs`, `be:Want`, `Thec4pathway`, `Weknow`, `Earlyexperiments`, `A NSWER IN BRIEF`, `T I M E L I N E`, `Group Byf`, `andMySQL`, `CommunityIdentity`, `early20th`, broken Geography sentence fragments, truncated headings); built `buildCurriculumQualityInventory()` programmatically counting `639` verified NCERT TOC chapters vs `475` generic template chapters (`42.6%`) and `0` PDF artifacts; tagged every chapter in `VERIFIED_NCERT_CATALOG` with explicit `subtopicSource: "verified_ncert_toc" \| "generic_template" \| "chapter_level_only"`. | `tests/wave5-remediation-gate-d-misconception-curriculum.test.ts` (PASS): confirms `pdfArtifactTopicsCount === 0` across all `1,114` chapters, honest reporting of `475` generic templates (`42.6%`), explicit `subtopicSource` tagging, and risk-based multi-band validation across C1–2, C3–5, C6–8, C9–10, and C11–12 across 5 subject domains. `tests/curriculum-integrity.test.ts` (PASS). | **Honest Scope Disclosure:** `475` primary/language chapters remain explicitly tagged `generic_template` (replacement requires verified NCERT PDF ingestion per chapter, not fabrication); `public.lessons` remains ~0.94% pre-cached (most lessons generated dynamically at runtime); simulations remain 22 STEM labs; curated misconceptions remain 25 NCERT patterns. Cleaned topic titles also require a separate owner-approved curriculum DB sync if updating live `public.topics` rows. | **Code Deploy + Optional Future Curriculum DB Sync (Owner Approval)** |
| **`AUDIT-07`** | **MEDIUM** | `/api/chat` trusted client-supplied `data.masteryState: "mastered"`, escalating `explanationComplexity` to `"extended"` without verified evidence. | `app/api/chat/route.ts`, `tests/wave5-remediation-gate-b-tokens-mastery.test.ts`, `tests/wave5-chat-reliability-and-security.test.ts` | Removed trust in client `data.masteryState`; `/api/chat` now computes `authoritativeMasteryState` strictly server-side from `trustedEvidence` via `computeMasteryAuditFromVerifiedStats()`. | `tests/wave5-remediation-gate-b-tokens-mastery.test.ts` & `tests/wave5-chat-reliability-and-security.test.ts` (PASS): proves spoofed `masteryState: "mastered"` with zero verified DB rows stays `"grade_level"`, while genuine server-verified mastered rows (`>=2` distinct hashes across `>=2` days, `>=90%` accuracy, `0` unresolved misses) legitimately unlock `"extended"`. | None. | **Code Deploy** |
| **`AUDIT-08`** | **MEDIUM** | `matchMisconceptionByReasoning()` lacked a hard `subjectMatches()` filter, causing English prose mentioning `"heavier objects fall faster"` to diagnose `physics-gravity-heavier-falls-faster`. | `src/lib/teaching/misconceptionCatalog.ts`, `tests/wave5-remediation-gate-d-misconception-curriculum.test.ts` | Enforced hard `subjectMatches(entry.subjectSlug, params.subject)` filter whenever `params.subject` is provided, plus grade-band proximity and topic-context guards; also expanded natural Hindi/Hinglish phrasing (`पहले`/`pehle`) for genuine in-subject Physics gravity detection. | `tests/wave5-remediation-gate-d-misconception-curriculum.test.ts` (PASS): proves English, Hindi, Hinglish, Social Science, Math, and everyday words (`force`, `current`, `table`, `power`) never cross-contaminate into unrelated misconceptions, while in-subject Physics (English & Hindi) continues matching accurately. `tests/wave5-3-misconception-intelligence.test.ts` (PASS). | Curated misconception catalog remains 25 high-impact NCERT traps; other topics rely on conservative generic diagnostic reasoning. | **Code Deploy** |
| **`AUDIT-09`** | **MEDIUM** | `parseJson.ts:53` logged raw `console.error(text)`, dumping full Gemini JSON/quiz answers/student-derived content into Vercel runtime logs; plaintext `answer` fields shipped on `/api/lesson` & `/api/quiz`. | `src/lib/security/logSanitizer.ts` *(new)*, `src/lib/ai/utils/parseJson.ts`, `src/lib/ai/provider.ts`, `app/api/chat/route.ts`, `app/api/quiz/route.ts`, `app/api/lesson/route.ts`, `app/api/lesson/translate/route.ts`, `app/api/coach/route.ts`, `app/api/demo/session/route.ts`, `app/api/learning/events/route.ts`, `app/api/learning/memory/route.ts`, `tests/wave5-remediation-gate-e-logging-ratelimit.test.ts` | Removed `console.error(text)` from `parseJson.ts`, emitting only sanitized structured metadata (`code`, `charLength`, `errorName`, `syntaxPosition`); created `sanitizeErrorMessageForLog()` redacting API keys, JWTs, Bearer tokens, HMAC signatures, emails, phone numbers, and JSON payloads across AI provider & all sensitive API routes; authoritative mastery grading moved server-side (`PUT /api/quiz` + `POST /api/chat` with W5-05 reasoning verification). | `tests/wave5-remediation-gate-e-logging-ratelimit.test.ts` (PASS): captures `console.error`/`console.warn` under toxic payloads containing quiz answers, emails, phone numbers, JWTs, HMACs, and API keys and proves **zero** sensitive leakage. | **Honest Limitation:** Client-side practice quiz UX (`FuturisticQuizPanel`) still displays immediate option feedback in demo/offline mode using `lesson.quiz[i].answer`, whereas authoritative verified understanding & mastery require server-verified grading (`PUT /api/quiz` + `POST /api/chat`) AND valid W5-05 mathematical/conceptual reasoning (copying an answer string alone yields `insufficient_evidence`, never mastery). A future strict exam mode can omit client `answer` entirely if desired. | **Code Deploy** |
| **`AUDIT-10`** | **MEDIUM** | Rate limits relied exclusively on process-local `globalThis` `Map`s that reset across Vercel Serverless cold starts and concurrent instances. | `supabase/migrations/20261226_wave5_distributed_rate_limiting.sql` *(new)*, `supabase/migrations/20261226_wave5_distributed_rate_limiting.rollback.sql` *(new)*, `src/lib/security/rateLimit.ts`, all 8 sensitive API routes (`chat`, `quiz`, `lesson`, `lesson/translate`, `coach`, `demo/session`, `learning/events`, `learning/memory`), `tests/wave5-remediation-gate-e-logging-ratelimit.test.ts` | Built zero-cost (`$0/month`) Supabase Postgres atomic RPC `public.check_distributed_rate_limit` (`SECURITY DEFINER`, `SET search_path = public, pg_temp`, RLS-locked `public.api_rate_limits` executable ONLY by `service_role`) + `checkDistributedRateLimit()` & shared `checkGeminiProviderBudget()` in `rateLimit.ts` with graceful fallback to in-memory limiting when pre-migration or unreachable. | `tests/wave5-remediation-gate-e-logging-ratelimit.test.ts` (PASS): verifies cross-instance cold-RAM enforcement, demo IP & user Gemini provider budgets, graceful fallback under simulated DB outage, AND live isolated PostgreSQL 17 execution of migration (twice for idempotency), `anon`/`authenticated` denial, atomic `service_role` windowing, and clean rollback. | Distributed enforcement activates in production only after applying `20261226_wave5_distributed_rate_limiting.sql`; prior to migration it safely degrades to in-memory fallback (`backend: "memory_fallback"`). Teaching response cache (`teachingCache.ts`) remains best-effort per-instance RAM cache by design (non-security optimization). | **SQL Migration + Code Deploy + Owner Approval** |
| **`AUDIT-11`** | **MEDIUM** | `student_learning_events_insert_own` RLS policy allowed authenticated users to directly `INSERT` forged `evidenceOrigin = 'server_verified'` rows, reserved `srv-` IDs, or future timestamps (`2099`) via PostgREST. | `supabase/migrations/20261226_wave5_evidence_trust_and_rls_hardening.sql` *(new)*, `supabase/migrations/20261226_wave5_evidence_trust_and_rls_hardening.rollback.sql` *(new)*, `src/lib/teaching/serverEvidenceClient.ts` *(new)*, `tests/wave5-remediation-gate-a-hmac-rls.test.ts` | Hardened `student_learning_events_insert_own` `WITH CHECK` rejecting `evidenceOrigin = 'server_verified'`, `srv-` prefixes, reserved server metadata keys, and `occurred_at > now() + 5 minutes`; tightened `student_learning_events_delete_own`; added partial index `idx_student_learning_events_server_verified`; routed genuine server-verified inserts through server-only `resolveServerEvidenceWriteClient()` (`service_role` in real Supabase runtime, never bundled to client). | `tests/wave5-remediation-gate-a-hmac-rls.test.ts` (PASS): live isolated PostgreSQL 17 execution confirms idempotent migration, RLS denial of all 4 PostgREST forgery vectors under `authenticated`, intact cross-student isolation, valid `service_role` server-verified writes, and clean rollback. `tests/security.test.ts` & `tests/dashboard-command-center.test.ts` (PASS): zero `SUPABASE_SERVICE_ROLE_KEY` leakage in `.next/static/` or `serverData.ts`. | Pre-existing Supabase Auth Advisor notice `auth_leaked_password_protection` is an optional dashboard toggle outside SQL migrations. | **SQL Migration + Code Deploy + Owner Approval** |
| **`AUDIT-12`** | **LOW** | Live authenticated production persistence, real-GPU 60 FPS hardware telemetry, and broad live Gemini prose accuracy could not be verified during the read-only audit. | Documented in this report (no fake claims made). | Prepared all code, migrations, and synthetic QA test scripts locally so post-deploy verification can run cleanly once approved. | **NOT VERIFIED AGAINST PRODUCTION** (prohibited during local-only remediation). | Requires separate owner-approved post-deploy authenticated synthetic QA pass, real-GPU desktop/mobile Lighthouse/FPS check, and periodic CBSE educator review of live Gemini output. | **Separate Owner Approval Post-Deploy** |

---

## 3. Automated Verification Results (All Executed Locally on Working Tree)

### 3.1 Build, Static Analysis, and Git Hygiene

| Check | Exact Command | Result | Details |
|---|---|---|---|
| **Production Build** | `npm run build` (`next build --webpack`) | **PASS** (`exit 0`, `1m8s`) | `38/38` routes compiled cleanly (including new `/api/learning/memory`), zero webpack/TS errors. |
| **TypeScript** | `npx tsc --noEmit` | **PASS** (`exit 0`) | Zero type errors across `app/`, `src/`, and `tests/`. |
| **ESLint** | `npm run lint` | **PASS** (`exit 0`) | Zero errors and zero warnings. |
| **Diff Whitespace Hygiene** | `git diff --check` | **PASS** (`exit 0`) | Zero conflict markers or trailing whitespace errors. |
| **Billing Guard** | `Select-String src/lib/billing/plans.ts BILLING_ENABLED` | **PASS** | `export const BILLING_ENABLED = false;` unchanged. |

### 3.2 Complete 40-Suite Automated Test Sweep (**40 / 40 PASS**)

All 35 original Wave 1–5 suites plus 5 new Gate A–E remediation suites passed cleanly (39/40 passed on the initial loop; `live-security.test.ts` initially returned `500` because `next start` enforced `AUDIT-01` fail-closed without `DEMO_SESSION_SECRET` in `.env.local`, confirming fail-closed enforcement live; supplying ephemeral test-only secrets to the spawned test child process in `tests/live-security.test.ts` brought the complete suite to **40 / 40 PASS**):

- **New Remediation Gate Suites (5 / 5 PASS):**
  1. `tests/wave5-remediation-gate-a-hmac-rls.test.ts` (`43.9s`) — HMAC keyring, rotation, retirement, fail-closed, 500-row telemetry flood zero-eviction, `/api/learning/events` guards, **live isolated PostgreSQL 17** `20261226_wave5_evidence_trust_and_rls_hardening.sql` + rollback.
  2. `tests/wave5-remediation-gate-b-tokens-mastery.test.ts` (`4.2s`) — `/api/lesson`, `/api/lesson/translate` oracle guard, `PUT /api/quiz`, `followUpToken` -> `/api/chat`, `AUDIT-04` tokenless mastery block, `AUDIT-07` server-derived mastery, UI in-memory hygiene.
  3. `tests/wave5-remediation-gate-c-integration.test.ts` (`4.0s`) — Ask Mika Wave 5.3–5.6 cards, `resolvePerformanceBudget()` wiring, guided demo lab patch + non-STEM fallback, Revision Planner `Critical Trap`, Profile Memory UI, `/api/learning/memory` GET/PATCH/DELETE + cross-student isolation, `/api/coach` server-verified memory.
  4. `tests/wave5-remediation-gate-d-misconception-curriculum.test.ts` (`3.1s`) — Cross-subject EN/HI/Hinglish misconception isolation, zero PDF extraction artifacts across all `1,114` catalog chapters, honest `475` (`42.6%`) generic template inventory, C1–12 5-band educational checks.
  5. `tests/wave5-remediation-gate-e-logging-ratelimit.test.ts` (`43.2s`) — Captured `console.error`/`console.warn` zero-leakage verification, multi-instance cold-RAM distributed rate limiting, Gemini provider budget, graceful fallback, **live isolated PostgreSQL 17** `20261226_wave5_distributed_rate_limiting.sql` + rollback.
- **All 35 Existing Regression & Security Suites (35 / 35 PASS):**
  - `adaptive-tutor-and-spaced-rep`, `animation-and-simulation`, `avatar-teacher`, `curriculum-integrity`, `dashboard-command-center`, `futuristic-classroom`, `intelligent-board`, `lesson-cache`, `lesson-quality-and-switch`, `live-security`, `progress-auth`, `security` *(verified freshly built `.next/static/` for zero secret leakage)*, `startup-qa`, `wave2-learning-intelligence` *(unmodified)*, `wave3-interactive-classroom`, `wave4-ai-study-coach`, `wave4-dashboard-ui`, `wave4-goals-engine`, `wave4-learning-apis-security`, `wave4-migration-rls` *(live PG17)*, `wave4-milestone0-remediation`, `wave4-revision-and-path`, `wave4-unified-profile`, `wave5-2-adaptive-explanation`, `wave5-2-api-continuity-and-fallback`, `wave5-3-misconception-intelligence`, `wave5-4-interactive-teaching`, `wave5-5-understanding-verification`, `wave5-6-teacher-memory`, `wave5-7-end-to-end-teaching-quality`, `wave5-chat-reliability-and-security`, `wave5-teaching-intelligence`, `wave5-w506-rls-migration` *(live PG17)*, `wave5-w506-signature-replay-regression` *(unmodified)*, `wave5-w506-trust-boundary`.

---

## 4. Local Migrations & Rollback Inventory (NOT APPLIED TO PRODUCTION)

| Order | Forward Migration SQL | Matching Rollback SQL | Local Live PG17 Verified? |
|---|---|---|---|
| **1** | `supabase/migrations/20261226_wave5_evidence_trust_and_rls_hardening.sql` | `supabase/migrations/20261226_wave5_evidence_trust_and_rls_hardening.rollback.sql` | **YES** (idempotent x2 + RLS forgery tests + rollback verified in Gate A) |
| **2** | `supabase/migrations/20261226_wave5_distributed_rate_limiting.sql` | `supabase/migrations/20261226_wave5_distributed_rate_limiting.rollback.sql` | **YES** (idempotent x2 + `anon`/`authenticated` denial + atomic `service_role` RPC + rollback verified in Gate E) |

**Rollback Order (if ever required):** Apply rollback #2 first (`20261226_wave5_distributed_rate_limiting.rollback.sql`), then rollback #1 (`20261226_wave5_evidence_trust_and_rls_hardening.rollback.sql`). Neither rollback deletes any existing student rows or affects Wave 1–4 tables.

---

## 5. Production Configuration & Key Rotation Runbook (For Owner Approval Only)

> **CRITICAL DEPLOYMENT ORDER WARNING:** Because `AUDIT-01` enforces fail-closed signing in `NODE_ENV=production` (no fallback to `SUPABASE_SERVICE_ROLE_KEY`), **Step 2 (Vercel Environment Variables) MUST be completed BEFORE Step 4 (Application Deployment)**, or demo sessions and server-verified evidence signing will intentionally fail closed.

### Step 1 — Independent Codex Review
Run the verification suite in Section 6 and obtain an independent Codex **PASS** verdict.

### Step 2 — Provision Dedicated Production Secrets in Vercel (`mika-ai-boy3`, Production & Preview)
Generate two independent, high-entropy 256-bit secrets locally (never reuse `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY`, and never commit secrets):

```bash
node -e "console.log('DIAGNOSTIC_EVIDENCE_SECRET=' + require('crypto').randomBytes(32).toString('base64url'))"
node -e "console.log('DEMO_SESSION_SECRET=' + require('crypto').randomBytes(32).toString('base64url'))"
```

Configure in Vercel Project Settings -> Environment Variables (Production + Preview, sensitive/encrypted):
- `DIAGNOSTIC_EVIDENCE_SECRET` = `<generated 43-char base64url secret>`
- `DIAGNOSTIC_EVIDENCE_KEY_VERSION` = `v1`
- `DEMO_SESSION_SECRET` = `<separate generated 43-char base64url secret>`
- `DEMO_SESSION_KEY_VERSION` = `v1`
- Confirm `BILLING_ENABLED` remains unset/`false` (`src/lib/billing/plans.ts:16`).

### Step 3 — Apply Production Supabase Migrations (`ppytyvmaswvvhsxtpwqd`)
Apply in strict order (only after explicit owner approval):
1. `supabase/migrations/20261226_wave5_evidence_trust_and_rls_hardening.sql`
2. `supabase/migrations/20261226_wave5_distributed_rate_limiting.sql`

Verify post-migration via read-only SQL:
- `pg_policies` on `public.student_learning_events` shows hardened `student_learning_events_insert_own` and `student_learning_events_delete_own`.
- `idx_student_learning_events_server_verified` exists.
- `public.api_rate_limits` has `rowsecurity = true` with zero `anon`/`authenticated` grants.
- `public.check_distributed_rate_limit(text, integer, integer)` has `EXECUTE` granted strictly to `service_role`.

### Step 4 — Commit, Push, and Deploy
Commit verified changes to `main`, push to GitHub, and deploy to `mika-ai-boy3` (`https://mikaai.in`).

### Step 5 — Zero-Downtime Secret Rotation & Retirement Policy
To rotate `DIAGNOSTIC_EVIDENCE_SECRET` (recommended every 180 days or immediately on suspected exposure):
1. Generate a new 256-bit secret (`<new_v2_secret>`).
2. Move the retiring secret into verify-only storage:
   - `DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS` = `v1:<old_v1_secret>` *(comma-separated `<kid>:<secret>` list supported for multiple retiring keys)*.
3. Set active signing key:
   - `DIAGNOSTIC_EVIDENCE_SECRET` = `<new_v2_secret>`
   - `DIAGNOSTIC_EVIDENCE_KEY_VERSION` = `v2`
4. Redeploy. All new signatures carry `v2:<mac>` while historical `v1:<mac>` rows continue verifying seamlessly.
5. **Retirement:** After the 90-day Teacher Memory expiry window (or after optional server-side re-signing of long-lived rows), remove `v1:...` from `DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS` and redeploy.
6. Follow the identical procedure for `DEMO_SESSION_SECRET` / `DEMO_SESSION_KEY_VERSION` / `DEMO_SESSION_PREVIOUS_SECRETS` (retire old demo key after 48 hours, since demo cookies expire in 24 hours).

### Step 6 — Owner-Approved Post-Deploy Production Verification (`AUDIT-12`)
Using an approved synthetic QA student account on `https://mikaai.in`:
1. Complete an authenticated classroom quiz -> verify `PUT /api/quiz` persists `server_verified` rows and returns `followUpToken`.
2. Submit a follow-up reasoning turn in Ask Mika -> verify `verificationReport`, `misconceptionDiagnosis`, and `teacherMemorySnapshot` render cleanly.
3. Visit `/dashboard?section=profile` -> inspect Observed Verified Facts vs Tentative Inferred Preferences, test preference dismiss/restore and safe reset.
4. Verify `POST /api/coach` reflects verified recurring difficulties cleanly.
5. Run real-GPU desktop & mobile FPS/Lighthouse benchmarks and spot-check live Gemini CBSE lesson prose across Classes 1–12.

---

## 6. Independent Codex Re-Verification Guide

Codex can independently verify every remediated finding locally with zero production access:

```powershell
# 1. Confirm baseline and zero production commits/pushes
git rev-parse HEAD
git status -uall --short
git diff --check

# 2. Verify all 5 dedicated remediation gate suites (includes 2 live local PostgreSQL 17 clusters)
npx tsx tests/wave5-remediation-gate-a-hmac-rls.test.ts
npx tsx tests/wave5-remediation-gate-b-tokens-mastery.test.ts
npx tsx tests/wave5-remediation-gate-c-integration.test.ts
npx tsx tests/wave5-remediation-gate-d-misconception-curriculum.test.ts
npx tsx tests/wave5-remediation-gate-e-logging-ratelimit.test.ts

# 3. Verify untouched Wave 2 & W5-06 replay regressions + full security & live HTTP checks
npx tsx tests/wave2-learning-intelligence.test.ts
npx tsx tests/wave5-w506-signature-replay-regression.test.ts
npx tsx tests/wave5-w506-rls-migration.test.ts
npx tsx tests/security.test.ts
npx tsx tests/live-security.test.ts

# 4. Full static analysis and production build
npx tsc --noEmit
npm run lint
npm run build
```

All 12 audit findings (`AUDIT-01`–`AUDIT-12`) are documented with full source references, reproducible tests, local migrations/rollbacks, and honest remaining limitations. Awaiting independent Codex review and separate owner approval.
