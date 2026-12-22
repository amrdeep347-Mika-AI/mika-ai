# Mika AI — Wave 5.2 Independent Engineering Review

**Review date:** 2026-12-22  
**Scope:** Actual working tree, Waves 1–5.2. No implementation files modified. No production database operations, commit, push, deployment, or settings changes performed.

## Executive verdict: FAIL — acceptance gate remains open

Wave 5.2 has no independently reproduced high-severity defect in the inspected code and passing application suites, but this review cannot PASS under the stated acceptance criteria. Wave 5.1 remains **not independently accepted**: `CODEX_THIRD_INDEPENDENT_REVIEW.md` is missing, and the prior independent review recorded W5-05 (High) and W5-06 (Medium) as unresolved. The final remediation report claims fixes, but does not substitute for the required independent PASS. In addition, live PostgreSQL RLS verification could not start in this environment, and desktop/mobile QA in the implementation report was not independently reproduced.

No significant Wave 1–4 regression was observed in the runnable automated suites. The original Wave 2 `guided_check`/`worked_example` compatibility assertion passes unchanged. This does not close the Wave 5.1 acceptance gate.

## Wave 5.1 acceptance status

**Status: NOT ACCEPTED; outstanding independent-review gate.** The requested third review is absent from `docs/wave5/`. `CODEX_SECOND_INDEPENDENT_REVIEW.md` has a FAIL verdict and identifies W5-05 and W5-06. `WAVE5_1_FINAL_REMEDIATION_REPORT.md` documents claimed fixes, including adversarial cases and route checks, but those claims have not yet received the independent PASS required by the user’s criterion. Accordingly, W5-05/W5-06 are **reported fixed, not independently verified as accepted**.

## Wave 5.2 findings

### Verified in source and automated assertions

- **Strategy selection and failure handling:** `src/lib/teaching/strategySelector.ts` selects from diagnostic/class-band candidates, excludes tried/failed choices, and seeks a modality change after failure (around lines 236–405). Tests assert strategy changes and `modalityChanged` (`tests/wave5-2-adaptive-explanation.test.ts`, around lines 159–230; API test around lines 350–380). Explicit user requests are honored when not failed; this is a deliberate priority before automatic candidate selection.
- **Visual assets and simulations:** `explanationPersonalizer.ts` and `adaptiveExplanationSchemas.ts` use the verified simulation catalog and schema validation. Unsupported simulation IDs become `null` with board-diagram fallback; tests cover invalid and valid catalog IDs (`tests/wave5-2-adaptive-explanation.test.ts`, around lines 309–365; API test around lines 400–420).
- **CBSE personalisation and accuracy:** adaptation profiles cover class bands through Classes 1–12 (`src/lib/teaching/explanationPersonalizer.ts`); tests compare Class 2 and Class 12 settings and assert accuracy invariants (`tests/wave5-2-adaptive-explanation.test.ts`, around lines 230–280). This review did not exhaustively prove all NCERT claims across subjects.
- **Guided dialogue and answer withholding:** `guidedTeachingDialogue.ts` generates concept-anchored checks and targeted hints; deterministic fallback tests check that a careless arithmetic answer is not revealed while `revealAnswerNow` is false (`tests/wave5-2-adaptive-explanation.test.ts`, around lines 372–400 and 580–605; API fallback test around lines 350–390).
- **Language continuity:** route tests exercise English → Hindi → Hinglish and assert continuity metadata and cache bypass (`tests/wave5-2-api-continuity-and-fallback.test.ts`, around lines 210–330). The classroom page stores context using a language-independent step key. Automated assertions establish representative continuity, not every dialogue state/language combination.
- **Effectiveness integrity and account isolation:** `explanationEffectiveness.ts` accepts server-verified diagnostic metadata; tests reject client-click metadata and verify trusted recoveries (`tests/wave5-2-adaptive-explanation.test.ts`, around lines 420–480). The route loads evidence with the authenticated Supabase client, scopes to the user, and demo sessions do not persist outcomes (`app/api/chat/route.ts:315–355, 408–430`; API tests around lines 430–570). RLS policy definitions were inspected, but live PostgreSQL execution was unavailable (see verification limits).
- **Cache identity:** `teachingCache.ts` canonicalizes and hashes decision-affecting request fields and decision/plan payloads; account scope is part of the identity and exact payload equality is checked. The route bypasses active diagnostic, failure, hint, modality-change and language-switch states. Unit/route tests cover identity differences, cache hits/bypass, and account isolation (`tests/wave5-chat-reliability-and-security.test.ts:80–115, 750–810`; `tests/wave5-2-api-continuity-and-fallback.test.ts:460–555`).
- **Gemini fallback:** the route catches provider timeout/error/schema failures and returns `buildAdaptiveDeterministicFallback` after deterministic planning (`app/api/chat/route.ts:590–638`). Route tests cover 503, schema failure and timeout fallback (`tests/wave5-2-api-continuity-and-fallback.test.ts:330–400`).

### Remaining material limitations

- **W5.1 acceptance is unresolved** as described above. Until the independent third review passes, Wave 5.2 acceptance cannot pass the user’s explicit gate.
- **Live RLS is unverified here.** The test’s static SQL assertions ran before its local server startup attempt, but `pg_ctl start failed (1)` in this environment. No claim of live database isolation is made.
- **Browser QA is report-only.** Desktop/mobile evidence in `WAVE5_2_IMPLEMENTATION_REPORT.md` was not independently reproduced during this review.
- **Live Gemini behavior is unverified.** Automated route tests mock provider outputs; deterministic fallback is verified, but provider-produced educational correctness is not.

No separate Wave 5.2 high-severity code issue was reproduced. Severity of outstanding issue: **High acceptance blocker** (missing independent W5.1 PASS), rather than a newly demonstrated code vulnerability.

## Wave 2 compatibility and Waves 1–4 regression review

The original Wave 2 test `tests/wave2-learning-intelligence.test.ts` still posts the existing `preferredStrategies: ["worked_example"]` scenario and asserts `json.strategyUsed === "worked_example"` and the diagnostic result. It passed without weakening or changing that assertion. `guided_check` remains a canonical strategy alias in `adaptiveExplanationSchemas.ts` and is retained for first diagnostic probe selection in `strategySelector.ts` and `teachingIntelligenceEngine.ts`.

All runnable Wave 1–4 suites passed, including security, curriculum, cache, classroom, Wave 2, Wave 3, and Wave 4 suites. The Wave 4 RLS integration suite could not start PostgreSQL; this is an unverified integration area, not evidence of an application regression. No significant Wave 1–4 regression was found in the tested surface.

## Security assessment

- `/api/chat` authenticates the user or validates the signed demo session before constructing account-scoped cache identities (`app/api/chat/route.ts:195–255`).
- Trusted student evidence and effectiveness reads are scoped to `user.id`; server outcome inserts are made only for authenticated users (`app/api/chat/route.ts:315–355, 408–430`). Demo writes are omitted. Existing policies use `auth.uid() = student_id` in `supabase/migrations/20261222_wave4_learning_journey.sql:143–163`.
- Client-provided attempt claims are not used as trusted historical evidence; however, this review defers W5-06 acceptance to the missing independent third review rather than re-certifying it from the remediation report alone.
- Cache identity includes account scope and the full plan/decision; no cross-account cache issue was reproduced.
- No new migration or production database operation was performed as part of this review.

## Verification performed

### Automated suites

Ran all 27 listed suites with `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/<suite>` (PowerShell loop). The temporary preload handles this Windows Node runtime’s `tsx` `os.userInfo()` failure.

- **25 suites passed directly** in the sweep.
- `tests/wave4-milestone0-remediation.test.tsx` first failed because the child Node processes did not inherit the inline preload; reran with a temporary `NODE_OPTIONS=--require=<temp preload>` and it **passed, exit 0**. Temporary file removed.
- `tests/wave4-migration-rls.test.ts` **failed, exit 1** because isolated `pg_ctl start` failed. This test was not retried with escalation and no production database was touched.
- Aggregate: **26/27 passed; 1 unavailable/failed environment-dependent RLS suite**.

### Static checks and build

- `npm run lint` — **exit 0**.
- `npx tsc --noEmit` — **exit 0**.
- `npm run build` — **exit 0**, Next.js 16.3.1; 37 static pages generated and routes finalized.

### Assertions inspected

Inspected the Wave 2 exact strategy assertion, Wave 5.2 strategy-switch assertions, unsupported-simulation fallback assertions, Class 2/Class 12 profile checks, answer-withholding fallback checks, multilingual continuity checks, trusted-effectiveness filtering, cache identity/bypass/account-isolation tests, and RLS migration policy assertions. Green exits were not treated as a substitute for these assertions.

## Reproduction steps for the acceptance blocker

1. Inspect `docs/wave5/` and verify that `CODEX_THIRD_INDEPENDENT_REVIEW.md` is absent.
2. Read `CODEX_SECOND_INDEPENDENT_REVIEW.md` for its FAIL verdict and W5-05/W5-06 evidence.
3. Run the Wave 5.1 remediation tests (both passed here) and note that they cannot establish independent acceptance by themselves.
4. Run `tests/wave4-migration-rls.test.ts`; in this environment it terminates at local `pg_ctl start failed (1)` before live RLS assertions complete.

## Unverified areas and remaining risks

- Required independent third review and explicit W5-05/W5-06 PASS.
- Live PostgreSQL RLS behavior in an environment able to start the isolated test server.
- Independent desktop/mobile classroom QA reproduction.
- Live Gemini output quality/accuracy and long-running account-bound outcome persistence.
- Exhaustive NCERT factual accuracy and every supported language/dialogue path.

**Final disposition:** Do not mark Wave 5.2 accepted. The implementation and most local checks are strong, but the required Wave 5.1 independent acceptance gate is still open.
