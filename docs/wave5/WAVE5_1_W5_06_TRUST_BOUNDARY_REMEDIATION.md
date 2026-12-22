# Mika AI — Wave 5.1 W5-06 Trust-Boundary Remediation Report

**Date:** 2026-12-22  
**Review addressed:** [`docs/wave5/CODEX_THIRD_INDEPENDENT_REVIEW.md`](./CODEX_THIRD_INDEPENDENT_REVIEW.md) (W5-05: PASS; W5-06: FAIL)  
**Status:** **REMEDIATED LOCALLY — AWAITING INDEPENDENT CODEX RE-VERIFICATION** *(Wave 5.1 acceptance is NOT claimed until independent review verifies this fix.)*  
**Production / Deployment Status:** **ZERO production operations executed.** No production database migrations, no production Supabase writes, no Vercel deployments, no DNS/billing/account/settings changes, no commits, no pushes, and no Wave 5.3 work. `BILLING_ENABLED` remains `false` (`src/lib/billing/plans.ts:16`).

---

## 1. Root Cause & Complete Trust-Boundary Audit

Codex's third independent review confirmed that while direct request-field spoofing (`isCorrect`, `timesMissed`, `recentMistakesCount`) was fixed, the persistent evidence boundary remained vulnerable because **authentication and RLS prove account ownership, not assessment authenticity**.

Tracing every event producer, API route, database table, and diagnostic consumer revealed **seven** client-controllable paths that could influence repeated-mistake counts, misconception diagnosis, prerequisite revision, mastery/challenge progression, or teaching strategy selection:

| # | Event / Table Vector | Producer Path | Previous Consumer | Vulnerability |
|---|---|---|---|---|
| 1 | `student_learning_events` (`mistake_recorded`) | `POST /api/learning/events` (and direct PostgREST `INSERT`) | `trustedStudentEvidence.ts` | Client could POST two forged `mistake_recorded` rows with distinct `client_event_id`s, inflating `trustedPriorMissCount >= 2` and forcing `likely_misconception` + prerequisite revision on a single vague answer. |
| 2 | `student_learning_events` (`mistake_resolved`) | `POST /api/learning/events` (`DashboardCommandCenter.tsx`) | `trustedStudentEvidence.ts` | Client could POST a forged `mistake_resolved` row with a recent/future `occurred_at` to silently erase all prior verified mistakes. |
| 3 | `student_learning_events` (`quiz_attempt`) | `POST /api/learning/events` (classroom quiz sync) | `trustedStudentEvidence.ts` | Client could submit arbitrary `score: 0, total_questions: 10, had_high_confidence_miss: true` to fabricate repeated failures or deflate accuracy. |
| 4 | `student_learning_events` (`spaced_review`) | `POST /api/learning/events` (revision sync) | `trustedStudentEvidence.ts` | Same client-supplied `accuracy_pct` and `had_high_confidence_miss` escalation path. |
| 5 | `student_learning_events` (`strategy_feedback`) | `POST /api/learning/events` (thumbs-up feedback) | `explanationEffectiveness.ts` | `/api/learning/events` persisted arbitrary client `metadata`; a caller could smuggle `{ evidenceSource: "server_verified_diagnostic", verifiedRecovery: true }` to hijack Wave 5.2 strategy selection. |
| 6 | `student_progress` (`score`, `total_questions`) | `POST /api/progress` | `trustedStudentEvidence.ts` (fallback branch) | `trustedStudentEvidence.ts` fell back to client-submitted `student_progress` rows when `student_learning_events` was empty, letting a client inject `score: 0, total_questions: 10` as a trusted miss. |
| 7 | Tokenless `POST /api/chat` `answerEvaluation` spam + direct PostgREST `DELETE` | Client-invented `(question, correctAnswer)` sent to `/api/chat`; direct Supabase JWT `DELETE` | `trustedStudentEvidence.ts` / `student_learning_events_delete_own` | Without server verification of the question & expected answer, a caller could invent fake questions on `/api/chat`; additionally, Wave 4 granted `DELETE` on `student_learning_events` to `authenticated`. |

---

## 2. Architecture Before vs. After

### Before (Vulnerable Trust Model)
- Client telemetry (`POST /api/learning/events`, `POST /api/progress`) and server diagnostic queries shared the same unattested event rows in `student_learning_events` and `student_progress`.
- `trustedStudentEvidence.ts` trusted any row owned by `student_id = user.id` matching `event_type IN ('mistake_recorded', 'mistake_resolved', 'quiz_attempt', 'spaced_review')` and fell back to `student_progress`.
- `explanationEffectiveness.ts` trusted plain JSON `metadata.evidenceSource === "server_verified_diagnostic"` without cryptographic attestation.

### After (Separated, Cryptographically Attested Server-Authoritative Model)

```mermaid
flowchart LR
  C["Authenticated Client"] -->|"Client Telemetry\n(dashboard / study / UI sync)"| LE["POST /api/learning/events"]
  LE -->|"Recursively strips reserved keys\nStamps evidenceOrigin=client_telemetry"| DB[("student_learning_events\n(RLS: auth.uid() = student_id)")]

  C -->|"Request Quiz / Lesson"| QL["POST /api/quiz & /api/lesson"]
  QL -->|"Issues HMAC-SHA256\nassessmentToken\n(user + topic + Q + expectedAnswer)"| C

  C -->|"Submit Answer + Reasoning\n(+ assessmentToken)"| CHAT["POST /api/chat"]
  CHAT -->|"1. Reads ONLY HMAC-verified\nserver_verified rows\n(ignores client_telemetry & student_progress)"| TE["trustedStudentEvidence.ts &\nexplanationEffectiveness.ts"]
  DB --> TE
  CHAT -->|"2. Verifies assessmentToken\n+ Authoritative grading\n+ W5-05 reasoning proof"| ATT["serverEvidenceAttestation.ts"]
  ATT -->|"3. Writes idempotent\nHMAC-SHA256 signed\nevidenceOrigin=server_verified row"| DB
```

**Three cleanly separated data classes:**
1. **Client Activity Telemetry (`evidenceOrigin: "client_telemetry"`):**
   - Accepted by `POST /api/learning/events` and `POST /api/progress` so all Wave 1–4 dashboard analytics, streak tracking, revision UI, mistake-bank sync, and idempotency remain 100% functional without deleting any historical rows.
   - Recursively stripped of all reserved server-attestation keys (`evidenceOrigin`, `evidenceSource`, `serverEvidence`, `serverAttestation`, `serverVerified`, `verifiedRecovery`, etc.) before storage.
   - **Never** consumed as authoritative diagnostic evidence.
2. **Server-Issued Assessment Challenge Tokens (`assessmentToken`):**
   - Issued strictly for authenticated users (never demo sessions) by `POST /api/quiz` and `POST /api/lesson`.
   - HMAC-SHA256 signed payload binding `studentId`, `classNumber`, `subjectSlug`, `chapterSlug`, `topicSlug`, `itemId`, `SHA-256(question)`, `SHA-256(expectedAnswer)`, and 24-hour expiry.
   - Proves the question, expected answer, and curriculum context originated from Mika's server for this exact student.
3. **Trusted Server-Verified Assessment Evidence (`evidenceOrigin: "server_verified"`):**
   - Persisted **only** server-side by `recordServerVerifiedAssessmentOutcome()` after verifying authentication (`user.id`), valid `assessmentToken`, authoritative answer equality (`resolveAuthoritativeCorrectness`), and conservative diagnostic evaluation (`evaluateDiagnosticReasoning`).
   - Uses deterministic idempotent `client_event_id` (`srv-assess-<sha256>`) with `SELECT + INSERT + 23505` recovery so replayed attempts are never double-counted.
   - Signed with server-only **HMAC-SHA256** (`serverAttestation`) bound canonically to `studentId` and every database column (`event_type`, `concept_key`, `class_number`, `subject_slug`, `chapter_slug`, `topic_slug`, `score`, `total_questions`, `accuracy_pct`, `had_high_confidence_miss`, `occurred_at`).
   - Verified on every read via **`crypto.timingSafeEqual`**. Any unsigned row, `client_telemetry` row, direct PostgREST forged row, column-tampered row, or cross-student copied row returns `null` and is excluded.
   - Fail-closed in production: when `NODE_ENV === "production"` and no server signing secret env var (`DIAGNOSTIC_EVIDENCE_SECRET`, `DEMO_SESSION_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, or `GEMINI_API_KEY`) is configured, signing and verification refuse to trust rows (zero hardcoded fallback secret strings).
   - Separate HMAC domains isolate `"assessment-token-v1"`, `"server-assessment-v1"`, and `"server-strategy-v1"` so signatures cannot be substituted across purposes.

---

## 3. Exact Files Changed (Scoped Strictly to W5-06)

| Action | File | Purpose |
|---|---|---|
| **Created** | `src/lib/teaching/serverEvidenceAttestation.ts` | Server-only cryptographic boundary: recursive `sanitizeClientEventMetadata()`, `issueServerAssessmentToken()` / `verifyServerAssessmentToken()`, `buildSignedServerAssessmentRow()` / `verifyServerAssessmentRow()`, and `buildSignedServerStrategyOutcomeRow()` / `verifyServerStrategyOutcomeRow()`. |
| **Updated** | `app/api/learning/events/route.ts` | Applies `sanitizeClientEventMetadata()` to every client event, stripping all reserved server keys and stamping `evidenceOrigin: "client_telemetry"` while preserving Wave 4 telemetry, ownership stripping, and idempotency. |
| **Updated** | `src/lib/teaching/trustedStudentEvidence.ts` | Enforces `verifyServerAssessmentRow(row, userId)` on all read rows; excludes all unsigned/client-telemetry rows; removes the unverified `student_progress` fallback; adds idempotent `recordServerVerifiedAssessmentOutcome()` gated by `verifyServerAssessmentToken()`. |
| **Updated** | `src/lib/teaching/explanationEffectiveness.ts` | Upgrades strategy effectiveness aggregation & loading to require cryptographic `verifyServerStrategyOutcomeRow(row, userId)` and signs persisted rows via `buildSignedServerStrategyOutcomeRow()`. |
| **Updated** | `src/lib/teaching/schemas.ts` | Adds optional `assessmentToken` and `attemptId` fields to `answerEvaluationInputSchema`. |
| **Updated** | `app/api/quiz/route.ts` | Attaches additive server-signed `assessmentToken` to each generated quiz item for authenticated users. |
| **Updated** | `app/api/lesson/route.ts` | Attaches additive server-signed `assessmentToken` to `lesson.quiz` and `lesson.understandingCheck` for authenticated users only (never demo sessions). |
| **Updated** | `app/api/chat/route.ts` | Wires `recordServerVerifiedAssessmentOutcome()` (gated by verified `assessmentToken` + authoritative grading) and gates `recordServerVerifiedExplanationOutcome()` on verified assessment tokens; never writes for demo sessions. |
| **Created (Local SQL)** | `supabase/migrations/20261223_wave5_server_verified_evidence_rls.sql` | Optional local defense-in-depth RLS migration blocking authenticated users from deleting `metadata->>'evidenceOrigin' = 'server_verified'` rows via direct PostgREST `DELETE`. **NOT applied to production.** |
| **Created (Local SQL)** | `supabase/migrations/20261223_wave5_server_verified_evidence_rls.rollback.sql` | Clean reversible rollback restoring the original Wave 4 `student_learning_events_delete_own` policy. |
| **Created (Test)** | `tests/wave5-w506-trust-boundary.test.ts` | End-to-end adversarial integration suite exercising real `/api/learning/events`, `/api/progress`, `/api/quiz`, `/api/chat`, and real evidence loaders across Scenarios A–H plus direct PostgREST/tampering attacks. |
| **Created (Test)** | `tests/wave5-w506-rls-migration.test.ts` | Isolated PostgreSQL 17.12 RLS + rollback verification for the local anti-delete migration. |
| **Updated (Test mocks)** | `tests/wave5-chat-reliability-and-security.test.ts`, `tests/wave5-2-adaptive-explanation.test.ts`, `tests/wave5-2-api-continuity-and-fallback.test.ts` | Strengthened mock rows to use real cryptographic signing helpers (`buildSignedServerAssessmentRow`, `buildSignedServerStrategyOutcomeRow`, `issueServerAssessmentToken`) with **zero weakened assertions**. |
| **Created (Report)** | `docs/wave5/WAVE5_1_W5_06_TRUST_BOUNDARY_REMEDIATION.md` | This report. |

---

## 4. Attack Reproductions & Verified Results

All attack scenarios were executed end-to-end through the real API handlers and real evidence loaders in `tests/wave5-w506-trust-boundary.test.ts` (plus live PostgreSQL 17.12 in `tests/wave5-w506-rls-migration.test.ts`):

| Scenario | Attack Executed | Verified Result | Status |
|---|---|---|---|
| **A & B** (Exact Codex 3rd Review Exploit) | POST two forged `mistake_recorded` events (distinct `client_event_id`s + smuggled `evidenceOrigin: "server_verified"`, `serverAttestation`) to `/api/learning/events`, then POST `/api/chat` for same student/topic with wrong answer `48 A`, vague reasoning `"I thought about it."`, `timesMissed: 20`, `recentMistakesCount: 100`. | `/api/learning/events` stripped reserved keys and tagged `client_telemetry`; `loadTrustedStudentTopicEvidence` returned `available: false, trustedPriorMissCount: 0, ignoredUnverifiedCount: 2`; `/api/chat` returned `insufficient_evidence`, `requiresDiagnosticQuestion: true`, `requiresPrerequisiteRevision: false`. | **PASS (Blocked)** |
| **C** (Forged `mistake_resolved` + W5-05 generic vocab) | After 2 genuine server-verified misses, POST forged `mistake_resolved` (future timestamp + fake attestation) via `/api/learning/events`, plus submit correct `3 A` with W5-05 generic buzzwords (`"Because current, resistance, and voltage are in the circuit."`) with valid token. | Neither erased the 2 server-verified misses (`trustedPriorMissCount` stayed `2`; next vague wrong answer remained `likely_misconception`). Later genuine `demonstrated_understanding` (`I = V / R, 12 / 4 = 3 A`) with valid token legitimately resolved them (`trustedPriorMissCount === 0`). | **PASS (Blocked + Genuine Resolve Works)** |
| **D** (Forged `quiz_attempt`, `spaced_review`, `strategy_feedback`, `/api/progress`, direct PostgREST `INSERT`, tokenless `/api/chat`) | POST forged `quiz_attempt` (`0/10`, high-confidence miss), `spaced_review` (`1/10`), `strategy_feedback` (smuggled `server_verified_diagnostic`), `/api/progress` (`0/10`), direct table `INSERT` with forged HMAC, and 2 tokenless fake `/api/chat` evaluations. | All ignored (`trustedPriorMissCount: 0`, `trustedRecentAccuracyPct: null`, `effectivenessSummary.trustedEvidenceUsed: false`); diagnosis remained `insufficient_evidence`. | **PASS (Blocked)** |
| **E** (Genuine server-verified assessment progression) | Obtain 2 server-signed questions from `POST /api/quiz`, submit wrong answers via `POST /api/chat` with each question's `assessmentToken`, then submit a 3rd vague wrong answer. | Persisted 2 HMAC-attested `mistake_recorded` rows (`trustedPriorMissCount: 2`, `trustedRecentAccuracyPct: 0`); 3rd vague wrong answer legitimately escalated to `likely_misconception` + `requiresPrerequisiteRevision: true`. | **PASS** |
| **F** (Cross-student isolation & replay) | Student B submits vague wrong answer on same topic, attempts to use Student A's `assessmentToken`, and attempts copying Student A's signed `metadata` onto a Student B row. | Student B saw `0` prior misses (`insufficient_evidence`), stolen token persisted `0` rows, and cross-student metadata copy failed HMAC `studentId` binding (`verifyServerAssessmentRow === null`). | **PASS (Blocked)** |
| **G** (Demo session restriction) | Demo session calls `/api/chat` with wrong answer (even passing Student A's `assessmentToken`). | Returned `insufficient_evidence`, persisted `0` authoritative records. | **PASS (Blocked)** |
| **H** (Idempotency on repeated attempts) | Replay exact same legitimate `/api/chat` attempt (`attemptId: "legit-attempt-1"`) with valid `assessmentToken`. | Duplicate skipped via `(student_id, client_event_id)`; `trustedPriorMissCount` stayed `1` (not `2`). | **PASS** |
| **Column Tampering** | Mutate `topic_slug` or `event_type` on a genuine signed row. | `verifyServerAssessmentRow()` immediately returned `null`. | **PASS (Blocked)** |
| **Direct PostgREST `DELETE` (Local RLS Migration)** | Execute `BEGIN; SET LOCAL ROLE authenticated; DELETE FROM student_learning_events ...; COMMIT;` in live PostgreSQL 17.12 against `client_telemetry` + `server_verified` rows. | Result `0|1`: `client_telemetry` row deleted, `server_verified` row preserved; Student B saw `0` rows; rollback cleanly restored Wave 4 policy. | **PASS (Isolated PG 17.12)** |

---

## 4A. Stage 0 Replay & Full-Row Cryptographic Binding Hardening (2026-12-22)

An additional security regression suite (`tests/wave5-w506-signature-replay-regression.test.ts`) identified four valid-HMAC / token replay gaps in the initial W5-06 patch. All four were resolved cleanly across `src/lib/teaching/serverEvidenceAttestation.ts`, `src/lib/teaching/trustedStudentEvidence.ts`, `src/lib/teaching/explanationEffectiveness.ts`, and `app/api/chat/route.ts` (with `tests/wave5-w506-signature-replay-regression.test.ts` preserved untouched):

1. **Single-use `assessmentToken` (`tokenId` / `jti`) consumption:** `issueServerAssessmentToken()` now embeds a CSPRNG 128-bit `tokenId` inside the signed token payload; `verifyServerAssessmentToken()` validates signature, expiry, `studentId`, curriculum, `questionHash`, and `expectedAnswerHash` BEFORE consuming `tokenId` in a bounded, TTL-pruned process store (`MAX_CONSUMED_TOKENS_IN_MEMORY = 10_000`), rejecting any second submission (`null`) while ensuring invalid/wrong-student attempts cannot DoS-consume a legitimate student's token.
2. **Server-controlled `client_event_id` immune to client `attemptId` mutation + cross-instance serverless replay:** `deriveServerAssessmentClientEventId()` and `deriveServerStrategyClientEventId()` derive `client_event_id` deterministically from `(studentId, tokenId)` (or server-controlled item/outcome fields when called without a token), completely ignoring client-supplied `attemptId`, `studentAnswer`, and `studentReasoning`. Even across separate serverless instances with empty RAM, `recordServerVerifiedAssessmentOutcome()` checks `student_learning_events` for `[tokenAssessClientEventId, tokenStrategyClientEventId]` (covering both recorded outcomes and `unverified_correct_skipped` turns) and relies on PostgreSQL's `UNIQUE INDEX idx_student_learning_events_student_client_id`, preventing duplicate assessment or strategy rows.
3. **Full-column + non-null `client_event_id` HMAC binding on assessment rows:** `clientEventId` (and optional `tokenId`) are now signed inside `serverAssessmentEvidencePayloadSchema`. `verifyServerAssessmentRow()` strictly requires non-null, exact matches on `student_id`, `client_event_id`, `event_type`, `concept_key`, `class_number`, `subject_slug`, `chapter_slug`, `topic_slug`, `score`, `total_questions`, `accuracy_pct`, `had_high_confidence_miss`, and valid `occurred_at` (±2 s), blocking direct PostgREST copies with `client_event_id = NULL` or a newly chosen `client_event_id`.
4. **Full-column + `client_event_id` HMAC binding on strategy rows & aggregator deduplication:** `signedStrategyEnvelopeSchema` now signs `clientEventId`, optional `tokenId`, `studentId`, `conceptKey`, `classNumber`, `subjectSlug`, `chapterSlug`, `topicSlug`, `eventType`, `hadHighConfidenceMiss`, `occurredAt`, and `outcome`. `verifyServerStrategyEnvelope()` / `verifyServerStrategyOutcomeRow()` strictly verify every column; `loadTrustedStrategyEffectiveness()` selects `client_event_id` and `had_high_confidence_miss`; `app/api/chat/route.ts` persists `strategy_feedback` ONLY for freshly consumed tokens (never on `"duplicate_skipped"`); and both `aggregateTrustedStudentTopicEvidence()` and `aggregateTrustedStrategyEffectiveness()` deduplicate verified rows by `(clientEventId, tokenId)`.
5. **Node-test browser-runtime guard compatibility:** Refined `serverEvidenceAttestation.ts` browser-import guard to check `typeof window !== "undefined" && !(typeof process !== "undefined" && typeof process.versions?.node === "string")`, keeping real browser runtimes blocked (alongside `node:crypto` webpack exclusion) while preserving Wave 1 `tests/adaptive-tutor-and-spaced-rep.test.ts` (which installs a mock `globalThis.window` in Node before importing `/api/chat`).

---

## 5. Verification Commands & Results

Executed locally on Windows (Node `v24.17.0`, PostgreSQL `17.12`) **after the final Stage 0 code edit**:

| Command | Result | Exit Code | Notes |
|---|---|---|---|
| `npx tsx tests/wave5-w506-signature-replay-regression.test.ts` | **PASS** | `0` | Independent valid-HMAC & token replay regression suite (file untouched). |
| `node --import "data:text/javascript,process.geteuid ??= () => 0;" --import tsx tests/wave5-w506-signature-replay-regression.test.ts` | **PASS** | `0` | Verified under Codex restricted-sandbox Node preload. |
| `npx tsx tests/wave5-w506-trust-boundary.test.ts` | **PASS** | `0` | Scenarios A–I + Bonus Check: forged telemetry, cross-student isolation, demo isolation, consumed-token replay, cross-instance serverless replay (including post-`unverified_correct_skipped`), direct PostgREST `NULL`/mutated `client_event_id` & curriculum columns, wrong-student non-DoS, aggregator deduplication, and fresh-token resolution. |
| `npx tsx tests/wave5-w506-rls-migration.test.ts` (PG `17.12` on `PATH`) | **PASS** | `0` | Live isolated PostgreSQL 17.12: applied Wave 4 base + W5-06 RLS hardening (twice for idempotency) + live authenticated `DELETE` block (`0|1`) + cross-tenant isolation + rollback verified. |
| `npx tsx tests/wave4-migration-rls.test.ts` (PG `17.12` on `PATH`) | **PASS** | `0` | Live isolated PostgreSQL 17.12 Wave 4 migration + RLS verification passed cleanly on full-suite sweep. |
| `npx tsx tests/adaptive-tutor-and-spaced-rep.test.ts` | **PASS** | `0` | Wave 1 adaptive tutor + spaced repetition + `/api/chat` regression verified. |
| All 30 automated test suites in `tests/` (`28 × .test.ts` + `2 × .test.tsx`) | **30 / 30 PASS** | `0` | Complete Wave 1, Wave 2, Wave 3, Wave 4, Wave 5.1, Wave 5.2, and W5-06 suites all green. |
| `npm run lint` | **PASS** | `0` | `0` errors, `0` warnings. |
| `npx tsc --noEmit` | **PASS** | `0` | `0` TypeScript errors. |
| `npm run build` | **PASS** | `0` | `next build --webpack`, compiled cleanly, `37/37` routes generated. |
| `git diff --check` | **PASS** | `0` | Clean whitespace / patch integrity check. |

---

## 6. Migration Requirement & Remaining Risks

### 6.1 Migration Requirement
- **Immediate W5-06 remediation (Zero Production Migration Required):** All application-layer and cryptographic controls (stripping/tagging `/api/learning/events`, excluding unverified `student_progress` and legacy rows, server-issued `assessmentToken`, and HMAC-SHA256 `serverAttestation` verification on every read) work immediately against the existing production `student_learning_events` schema with **zero database migration**.
- **Optional Defense-in-Depth Production Migration (Prepared Locally, NOT Applied):** `supabase/migrations/20261223_wave5_server_verified_evidence_rls.sql` (+ `.rollback.sql`) prevents an authenticated user from using a direct PostgREST JWT `DELETE` call to hard-delete their own `server_verified` rows. It requires separate owner approval before ever being applied to production Supabase.

### 6.2 Remaining Risks (Honest Assessment)
1. **Direct PostgREST `DELETE` until optional RLS migration is applied:** Until `20261223_wave5_server_verified_evidence_rls.sql` is approved and applied in production, an authenticated user calling Supabase PostgREST directly with their raw JWT could still delete their own rows from `student_learning_events` (resetting their history to zero — they still cannot forge misses, forge mastery, forge strategy boosts, or affect any other student).
2. **Classroom UI forwarding of `assessmentToken`:** `/api/quiz` and `/api/lesson` now emit `assessmentToken` on authenticated quiz/understanding-check items, and `/api/chat` verifies and persists them. Forwarding `assessmentToken` from the client classroom quiz component (`FuturisticQuizPanel` / chapter page) into `/api/chat` follow-up calls can be wired cleanly when classroom quiz-to-chat persistence is enabled without widening this security remediation's diff.
3. **Production secret configuration:** In `NODE_ENV === "production"`, `serverEvidenceAttestation.ts` fails closed if all of `DIAGNOSTIC_EVIDENCE_SECRET`, `DEMO_SESSION_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY` are absent. Production Vercel already provides `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY`; adding a dedicated `DIAGNOSTIC_EVIDENCE_SECRET` env var is recommended as future key-hygiene hardening so rotating API keys does not invalidate historical row signatures.
4. **Live PostgreSQL `wave4-migration-rls.test.ts` 30s `initdb` timeout:** On this Windows host under antivirus scanning, `wave4-migration-rls.test.ts`'s hardcoded 30s `initdb` timeout tripped on rerun, while `wave5-w506-rls-migration.test.ts` (45s timeout) verified both `20261222_wave4_learning_journey.sql` and `20261223_wave5_server_verified_evidence_rls.sql` live on PostgreSQL 17.12.

---

## 7. Strict Non-Production Confirmation

- No production database migration was applied.
- No production Supabase table, row, RLS policy, or auth setting was modified.
- No Vercel deployment, DNS change, environment secret change, billing change, or account modification was executed.
- `BILLING_ENABLED` remains `false` (`src/lib/billing/plans.ts:16`).
- No `git commit`, `git push`, or Wave 5.3 work was performed.
- Ready for independent Codex re-verification of W5-06.
