# Mika AI — Wave 5.1 Third Independent Acceptance Review

**Review date:** 2026-12-22  
**Overall verdict: FAIL** — W5-06 remains vulnerable to client-manufactured historical evidence. W5-05 passed the requested reproduction and the reviewed positive cases.

## Scope and method

Reviewed the actual working tree, including the second review, final remediation report, diagnostic implementation, evidence loader, teaching decision engine, schemas, `/api/chat`, the Wave 4 learning-events API, relevant Wave 5.1/Wave 2/Wave 4 tests, and RLS migration/test code. The remediation report was treated as a claim to verify. No implementation or test files were changed. No production database or account/settings operation was performed.

## W5-05 — False understanding detection: PASS

**Finding:** Broad concept overlap could award `demonstrated_understanding` without an actual explanation.

**Original reproduction.** Called the direct diagnostic through `tests/wave5-teaching-intelligence.test.ts` with:

- Question: `Using Ohm's law, find current when V=12 V and R=4 Ω.`
- Student answer / correct answer: `3 A` / `3 A`
- Reasoning: `Because current, resistance, and voltage are in the circuit.`

**Actual result:** `insufficient_evidence`, `requiresDiagnosticQuestion: true`, with a nonempty diagnostic question. The exact regression assertions are at `tests/wave5-teaching-intelligence.test.ts:69–89`. Equivalent generic vocabulary cases in English, Hindi and Hinglish are asserted around lines 107–280 and passed.

**Positive cases:** Valid operational explanations and working for Ohm’s law, fractions, and area still return `demonstrated_understanding`. The positive table and assertions are in `tests/wave5-teaching-intelligence.test.ts:283–485`; suite passed. This includes the exact Ohm calculation `I = V / R, so 12 / 4 = 3 A`, fraction equivalence, and area working.

**Source assessment:** `resolveAuthoritativeCorrectness()` compares normalized answers and compatible units rather than trusting the client correctness flag (`src/lib/teaching/diagnosticReasoning.ts:317–345`). On the correct-answer path, `verifySubstantiveUnderstanding()` requires verified arithmetic, applying an operation to given quantities, or a domain-specific relation (`diagnosticReasoning.ts:397–465` and following domain checks). Broad vocabulary overlap and a generic connector are no longer sufficient. The main evaluator uses that proof result before assigning demonstrated understanding (around lines 960–1100). Formula-name-only and vague/rote checks are present at lines 914–929.

**Other false-positive review:** Numeric questions require valid arithmetic or an operation that yields the answer from the question’s givens; domain conceptual checks are guarded to non-numerical questions. The original route regression checks assert generic responses do not advance and valid responses do (`tests/wave5-chat-reliability-and-security.test.ts`, multilingual cases around lines 690–750). The heuristics remain regex based and do not establish semantic correctness for every possible natural-language explanation, but no remaining W5-05 bypass was reproduced in the specified cases or reviewed paths.

**Educational impact:** The exact prior false-mastery route is closed in tested cases. Generic vocabulary now keeps a diagnostic step active instead of advancing to challenge work.

## W5-06 — Untrusted client evidence: FAIL

**Finding:** Client-supplied `isCorrect`, `timesMissed`, and `recentMistakesCount` should not create repeated-miss evidence.

### Direct request-field attacks: fixed

The Wave 5.1 tests passed these cases:

1. Exact matching answer with client `isCorrect: false` resolves correct (`tests/wave5-teaching-intelligence.test.ts:492–500`).
2. Mismatching answer with client `isCorrect: true` resolves incorrect (`:502–509`). Unit and equivalent-format cases are covered at `:513–520`.
3. A lone vague wrong answer with `timesMissed: 20` remains `insufficient_evidence` with no trusted prior count (`:522–544`).
4. A caller’s `recentMistakesCount: 100` plus `timesMissed: 20` does not trigger prerequisite revision (`:721–741`).

The same attack inputs are tested through `/api/chat` in `tests/wave5-chat-reliability-and-security.test.ts:335–445` and route multilingual cases around `:700–750`; the suite passed. `diagnosticReasoning.ts:317–345, 895–909` correctly derives answer equality and derives the current miss count from one observed error plus the server-supplied prior count, ignoring client `timesMissed` inflation. `teachingIntelligenceEngine.ts:285–365` uses the trusted fields for diagnostic escalation and records the client count only as ignored evidence.

### Client-manufactured historical evidence: still vulnerable

**Exact source path:**

- `app/api/learning/events/route.ts:20–27` allows public authenticated event submissions of `mistake_recorded`, `mistake_resolved`, `quiz_attempt`, and `spaced_review`.
- `route.ts:214–234` persists the submitted event type, subject/chapter/topic identifiers, `accuracy_pct`, score fields, and `had_high_confidence_miss`; ownership is replaced with the authenticated user ID, but evidentiary content remains client supplied.
- `src/lib/teaching/trustedStudentEvidence.ts:140–152` reads these rows by `student_id = params.userId` and event type, then topic-filters them at `:160–162`.
- `trustedStudentEvidence.ts:164–193` counts each post-resolution `mistake_recorded` row as an unresolved miss and counts poor or high-confidence client-supplied quiz rows as misses.
- `/api/chat` passes this result as trusted history (`app/api/chat/route.ts:327–347`); `diagnosticReasoning.ts:900–905` uses the prior count to set `authoritativeMissCount`. Its likely-misconception branch requires repeated count (`diagnosticReasoning.ts:1221–1234, 1287–1325`).

The event endpoint is authenticated and RLS-owned, but that proves **which account submitted the row**, not that the event is a server-verified assessment. A student can POST two matching `mistake_recorded` events for their own topic and then submit one vague wrong answer; the loader will return prior count ≥2 and the diagnostic can classify the new answer as `likely_misconception` (and the teaching engine can activate prerequisite revision). A client can also submit `mistake_resolved` to reset those rows. The route’s per-user rate limit does not establish event truth.

**Reproduction steps (authenticated test account; no production operation performed):**

1. POST `/api/learning/events` twice with distinct `client_event_id` values and an event body like `{ "concept_key":"10:science:electricity-11:ohm-s-law", "class_number":10, "subject_slug":"science", "chapter_slug":"electricity-11", "topic_slug":"ohm-s-law", "event_type":"mistake_recorded" }`.
2. POST `/api/chat` for that account and matching topic with answer `48 A`, correct answer `3 A`, and vague reasoning `I thought about it.`
3. The first endpoint accepts/persists the events under the authenticated user; the loader counts both; the diagnostic then sees current miss plus prior count and can return `likely_misconception` rather than `insufficient_evidence`.

This is a source-derived reproduction; the repository route tests mock pre-existing server events and do **not** POST forged events through `/api/learning/events` before calling chat. Thus the full two-route exploit was not run as an integration test. It follows directly from the validated schema, persisted row mapping, loader count, and escalation branch above.

### Relevant tests and gap

- `tests/wave5-teaching-intelligence.test.ts` — **PASS, exit 0**; direct correction and count spoof tests pass.
- `tests/wave5-chat-reliability-and-security.test.ts` — **PASS, exit 0**; route tests mock trusted evidence and demonstrate expected behavior for fabricated request fields. Its repeated event records at approximately lines 450–495 are injected into the server mock, so they do not test who can create those records.
- `tests/wave4-learning-apis-security.test.ts` — **PASS, exit 0**, but its event API tests cover ownership stripping, auth, idempotency and persistence, not rejection or server validation of client-created assessment/mistake evidence.

**Security and educational impact:** A learner can manipulate their own trusted history to force or clear a misconception diagnosis and change the teaching route. This does not cross account boundaries, but directly violates W5-06’s no-client-controlled trust-elevation requirement and the remediation report’s claim that repeated-miss history is server verified.

**Required remediation to close finding:** Do not let the client create authoritative `mistake_recorded`, `mistake_resolved`, or graded-attempt evidence used by this loader. Generate those rows only from server-verified assessment outcomes, or mark client-originated events and exclude them from trusted diagnostic queries. Preserve account RLS and add a regression that posts forged learning events, then verifies they cannot alter `/api/chat` diagnosis. This review makes no code changes.

## Account isolation, subject/topic scoping, and RLS

`/api/chat` supplies the authenticated `user.id`; the evidence query filters `student_id`, and `rowMatchesTopic()` rejects different subject and chapter slugs when present (`trustedStudentEvidence.ts:51–80, 140–162`). The route also passes subject/chapter/topic identifiers. The existing Wave 4 migration enables RLS and policies constrain rows to `auth.uid() = student_id` (`supabase/migrations/20261222_wave4_learning_journey.sql:133–163`). These controls protect cross-account visibility and writes; they do not protect evidence authenticity for rows a user is allowed to insert for themself.

The static migration assertions in `tests/wave4-migration-rls.test.ts:65–82` are not live RLS verification. I attempted the isolated test; it failed with `pg_ctl start failed (1)` before live assertions. Live PostgreSQL RLS behavior is therefore **unverified** in this environment.

Demo sessions do not load authenticated evidence and do not write diagnostic outcomes through `/api/chat` (`app/api/chat/route.ts:327–355 and 408–430`). This guard remains intact. The distinct authenticated learning-events API issue above remains.

## Wave 1–4 compatibility and regressions

`tests/wave2-learning-intelligence.test.ts` retains and passes its existing `worked_example` API strategy assertion and diagnostic checks; no test was weakened. Relevant Wave 4 APIs/auth/security tests passed. No significant Wave 1–4 regression was observed in the executed tests. The unverified live-RLS condition is called out separately.

## Verification commands and results

Commands used the Windows Node compatibility preload `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx ...` for test files.

| Command | Result |
|---|---|
| `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/wave5-teaching-intelligence.test.ts` | PASS, exit 0 |
| `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/wave5-chat-reliability-and-security.test.ts` | PASS, exit 0 |
| `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/wave2-learning-intelligence.test.ts` | PASS, exit 0 |
| `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/wave4-learning-apis-security.test.ts` | PASS, exit 0 |
| `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/progress-auth.test.ts` | PASS, exit 0 |
| `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/security.test.ts` | PASS, exit 0 |
| `node --import 'data:text/javascript,process.geteuid ??= () => 0;' --import tsx tests/wave4-migration-rls.test.ts` | FAIL, exit 1; local `pg_ctl start failed (1)`, live RLS not reached |
| `npm run lint` | PASS, exit 0 |
| `npx tsc --noEmit` | PASS, exit 0 |
| `npm run build` | PASS, exit 0; Next.js build generated 37 static pages and finalized routes |

Expected mocked provider error logs appeared in the chat/security suites; the test processes exited successfully.

## Final verdict

**FAIL — W5-05 is independently verified fixed; W5-06 is not fixed.** Client-provided per-request counters/correctness claims are handled correctly, but the Wave 4 event ingestion API allows a client to seed the same persistent events that Wave 5.1 treats as authoritative history. The missing integration test and unavailable live PostgreSQL test do not erase the source-level trust-boundary defect.
