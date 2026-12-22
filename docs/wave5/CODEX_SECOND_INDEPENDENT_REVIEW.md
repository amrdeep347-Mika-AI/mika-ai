# Mika AI Wave 5.1 — Second Independent Codex Review

**Review date:** 2026-12-21  
**Baseline:** `main` at `b47316f`  
**Scope:** Current uncommitted Wave 5.1 working tree, including modified and untracked files, against `CODEX_INDEPENDENT_REVIEW.md` and `WAVE5_1_REMEDIATION_REPORT.md`. No implementation files were modified. No production deployment, database operation, commit, push, or account/settings change was performed.

## Overall verdict: FAIL

The four original issues were substantially remediated. The cache now uses SHA-256 over a canonical payload, verifies payload equality, includes full history, and bypasses active diagnostic and failed-strategy turns. The two Wave 5 suites ran and passed independently using a Node preload workaround.

Two new correctness/integrity defects remain. A generic explanation can still be treated as concept-linked understanding because the concept matcher accepts broad vocabulary overlap. Also, the API trusts client-provided `timesMissed` and `isCorrect: false`; a caller can inflate a single miss to 20 and make the diagnostic classify it as a likely misconception. These fail the requested false-mastery and authoritative-evaluation acceptance criteria.

## Original finding verdicts

| Finding | Verdict | Evidence |
|---|---|---|
| **W5-01 — Cache correctness** | **Fixed** | `buildTeachingCacheIdentity` canonicalizes all request evidence and the final decision; the route bypasses answer-evaluation and failed-strategy turns. Mastery, preference, prerequisite, active simulation, answer correctness/count and full history are represented. Route tests exercise changes and bypass behavior. |
| **W5-02 — Weak reasoning promoted to diagnosis/understanding** | **Partially fixed** | Vague, guess, rote and formula-only text are filtered, and substantive evidence gates are stronger. However, a correct answer with a generic but concept-word-heavy explanation can still become `demonstrated_understanding` (W5-05). |
| **W5-03 — English-centric diagnostics** | **Fixed for tested coverage; broader parity remains heuristic** | Unicode NFC and Devanagari digit normalization plus English, Devanagari Hindi and Romanized Hinglish patterns are present. The Wave 5 tests exercise representative equivalent examples. Regex coverage is not a general semantic language parser; unsupported formulations should remain uncertain. |
| **W5-04 — Truncated history and weak hash** | **Fixed** | Full history is serialized, SHA-256 is used, and a stored canonical payload is compared on hits. Tests cover long shared-prefix histories and forced digest-key collisions. |

## New findings

### W5-05 — Broad concept overlap can award demonstrated understanding without a valid explanation

- **Severity:** High
- **Exact location:** `src/lib/teaching/diagnosticReasoning.ts:358-430` (especially the `sharedConceptGroups >= 1` acceptance at approximately line 420); `src/lib/teaching/diagnosticReasoning.ts:806-870`.
- **Reproduction:** For “Using Ohm’s law, find current when V=12 V and R=4 Ω,” submit the correct answer `3 A` and reasoning: “Because current, resistance, and voltage are in the circuit.” This review directly called `evaluateDiagnosticReasoning()` with those values. It returned `demonstrated_understanding`, `requiresDiagnosticQuestion: false`.
- **Technical explanation:** The explanation contains a connector (“because”) and terms from the broad electricity synonym group. `hasConceptLinkedReasoning()` therefore treats one shared concept group as sufficient relevance even though the response does not explain the relationship `I = V / R`, apply values, or establish why the answer is 3 A. The code has no contradiction, so the correct-answer branch awards high-confidence understanding. This is the same false-mastery class W5-02 intended to remove, via a path not covered by the remediation examples.
- **Student impact:** A student can be advanced to challenge work without demonstrating the relevant rule. The UI and adaptive engine can interpret this state as understanding and increase complexity.
- **Recommended correction:** Require a rule-specific relationship, valid working matching the answer, or a genuinely discriminative explanation tied to the question. Broad topic vocabulary plus an explanatory connector must not suffice. Unknown reasoning should prompt a short verification question.
- **Required regression test:** Add the reproduction above plus generic concept-word explanations across each synonym group. Assert `insufficient_evidence` and a diagnostic check. Retain positive tests for valid Ohm’s law, fraction, and area explanations.

### W5-06 — Client-controlled attempt evidence can force a likely-misconception classification

- **Severity:** Medium
- **Exact location:** `app/api/chat/route.ts:70-75, 102-115, 288-305`; `src/lib/teaching/diagnosticReasoning.ts:240-268, 886-960`.
- **Reproduction:** POST an answer evaluation with a wrong answer, vague reasoning (“I thought about it.”), `isCorrect: false`, and `timesMissed: 20`. A direct call to `evaluateDiagnosticReasoning()` with the equivalent input returns `likely_misconception`. The endpoint schema accepts `timesMissed` from the client, and the classifier treats `effectiveMissCount >= 2` as sufficient evidence in the likely branch. In addition, `resolveAuthoritativeCorrectness()` lets client `isCorrect: false` override an answer that exactly matches `correctAnswer`.
- **Technical explanation:** `isCorrect` and `timesMissed` arrive in the public request and are not checked against trusted assessment history. The correction prevents a spoofed `true` when answer strings disagree, but correctness is not fully authoritative: a false claim can override matching answers. The repeated-attempt count is also client-controlled and can make a lone vague miss look repeated. Rate limits bound request volume but do not authenticate these facts.
- **Student impact:** A forged or stale client payload can generate an unwarranted misconception diagnosis and change the teaching action or prerequisite route. A correct answer can also be presented to the classifier as wrong by setting `isCorrect: false`.
- **Recommended correction:** Derive correctness from normalized answer comparison or a trusted server-side assessment record. Do not use client-supplied repetition counts as strong evidence; retrieve them from trusted progress state or cap the current request to one observed attempt. If historical state is unavailable, preserve `insufficient_evidence`.
- **Required regression test:** Exercise `/api/chat` with matching answer plus `isCorrect: false`, and a one-off vague wrong answer plus `timesMissed: 20`/`recentMistakesCount: 100`. Assert client claims cannot create authoritative repeated-miss evidence or a confirmed/likely misconception.

## Cache correctness assessment

The current cache implementation addresses W5-01 and W5-04 materially:

- Canonical, sorted serialization includes account scope, curriculum identifiers, objective/language/question, strategy histories, mastery and accuracy fields, prerequisite hints, active simulation, answer evaluation, lesson context, full conversation history, and the `TeachingDecision`.
- `crypto.createHash("sha256")` hashes the canonical UTF-8 payload. On lookup, exact payload equality is checked before reuse.
- Authenticated users and demo sessions use distinct account scopes. Diagnostic answer turns and non-empty failed-strategy turns bypass cache reads and writes.
- LRU capacity is capped at 200. Expiration is checked on lookup; expired entries not revisited can remain until evicted, but memory remains bounded.
- Wave 5 cache tests passed. They cover changed decision fields, full history, collision rejection, TTL, isolation, and bypass.

No stale response path was demonstrated for the covered cases. Cache remains process-local, so cold instances do not share hits; this is a performance limitation, not an isolation defect.

## Diagnostic reasoning accuracy

The five states remain distinct in the implementation. Generic/vague, guessed, rote-memory-only, formula-name-only, irrelevant, and self-contradictory reasoning have dedicated conservative handling. A single vague wrong response generally stays `insufficient_evidence`; confirmed misconception requires a stronger converging signal. Explicit arithmetic slips can preserve the correct method.

W5-05 demonstrates that the new relevance test is still a heuristic and can over-credit a statement that uses several topic terms without explaining the rule. This is a reproduced false mastery outcome, so the diagnostic remediation is incomplete. The confidence score and state are deterministic; the concern is the classifier evidence threshold, not Gemini schema bypass.

## Multilingual assessment

The code normalizes Unicode NFC and converts Devanagari numerals before equation parsing. It includes Hindi and Romanized forms for selected fractions, perimeter/area, electricity, gravity, triangle, sign and guess patterns. The Wave 5 suite independently passed, including representative parity cases for all three scripts/languages and numerical/formula preservation.

Coverage remains manually enumerated. The concept-group matcher can accept broad word overlap, as W5-05 shows in English; equivalent false-acceptance risk exists in Hindi and Hinglish. No exhaustive semantic parity claim is warranted beyond the tested patterns.

## Security assessment

- `/api/chat` authenticates or validates demo session scope before request handling; authenticated and demo cache scopes are distinct.
- User rate limits and request body/schema bounds remain present.
- Prompt input is sanitized; email and phone-shaped strings are redacted before prompt construction. This scrubber does not attempt to redact every PII class such as names or addresses.
- Gemini output continues through `generateStructuredGeminiJson` with the response schema. Deterministic fallback remains in place for provider errors.
- No new secret exposure, production migration, RLS modification, billing change, or server-controlled identity parameter was found in the current diff. `BILLING_ENABLED` remains `false`.
- W5-06 is an evidence-integrity issue at the API boundary: client-supplied correctness and repeated-miss claims are not fully authoritative.

## Educational behaviour and Wave 1–4 compatibility

The classroom stores tried/failed strategies by language-independent topic/step key, reports strategy feedback through existing mechanisms, and offers existing simulations and prerequisite links. The Study Coach change adds a preferred strategy label without altering its established profile input contract. The existing chat response fields remain present with additive metadata. TypeScript, lint and production build all pass.

All runnable Wave 1–4 suites listed below passed except the local PostgreSQL RLS integration portion, which could not start `pg_ctl` in this environment. This means no Wave 1–4 code regression was observed in the runnable suites, but the local live RLS test is not verified here.

The complete 10-step learning loop was not independently exercised end to end in a live classroom with Gemini. Wave 5 route tests mock the provider, and browser QA claims in the implementation report were not independently reproduced as part of this second review.

## Executed test results

### Node runner workaround

The direct Wave 5 commands initially hit Node 24.17.0’s `uv_os_get_passwd returned ENOMEM` during `tsx` temporary-directory setup. Inspection confirmed `tsx` calls `process.geteuid()` when available and otherwise calls `os.userInfo()`. This Windows runtime has no `process.geteuid`. The documented command-line `--import "data:text/javascript,process.geteuid ??= () => 0;"` works for a single process, and both Wave 5 suites passed with it.

For tests that spawn child Node processes, command-line `--import` was not inherited. A temporary `NODE_OPTIONS=--require=<temp preload>` file that defines `process.geteuid` was used and deleted afterward; this allowed `wave4-milestone0-remediation.test.tsx` and its timezone child processes to pass. No repository file was added for the workaround.

### Commands and outcomes

- `node --import "data:text/javascript,process.geteuid ??= () => 0;" --import tsx tests/wave5-teaching-intelligence.test.ts` — **PASS**, exit 0.
- `node --import "data:text/javascript,process.geteuid ??= () => 0;" --import tsx tests/wave5-chat-reliability-and-security.test.ts` — **PASS**, exit 0. Expected mocked malformed-response/timeout/provider-error logs appeared; suite completed successfully.
- Wave 1–4 loop: `node --import "data:text/javascript,process.geteuid ??= () => 0;" --import tsx tests/<suite>.test.ts` for the 23 `.ts` suites — **20 passed, 3 command-level failures**. Two failures were because the loop used `.test.ts` for the actual `.test.tsx` files; both were rerun using their correct extensions and passed. `wave4-migration-rls.test.ts` passed static SQL assertions but failed to start local PostgreSQL (`pg_ctl start failed (1)`, no log output).
- `node --import "data:text/javascript,process.geteuid ??= () => 0;" --import tsx tests/wave4-dashboard-ui.test.tsx` — **PASS**, exit 0.
- `node --import tsx tests/wave4-milestone0-remediation.test.tsx` with temporary `NODE_OPTIONS` preload inherited by children — **PASS**, exit 0.
- `npm run lint` — **PASS**, exit 0.
- `npx tsc --noEmit` — **PASS**, exit 0.
- `npm run build` — **PASS**, exit 0.

**Suite count:** 24 of 25 test suites passed. The only unavailable suite is the live PostgreSQL RLS test. The 25th-suite total consists of 2 Wave 5 suites plus 23 Wave 1–4 suites.

## Change and scope audit

The working tree contains nine modified implementation files, four untracked teaching-engine source files, two untracked Wave 5 test files, Wave 5 documentation, and an untracked Wave 4 release note. No migration file is modified or newly added in this working tree. No environment/secret file change was present. No commit or deployment was performed.

### Exact modified files inspected

- `app/api/chat/route.ts`
- `app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx`
- `src/components/classroom/futuristic/FuturisticAskMika.tsx`
- `src/components/classroom/futuristic/FuturisticQuizPanel.tsx`
- `src/components/classroom/futuristic/InteractiveLearningCanvas.tsx`
- `src/lib/ai/adaptiveTutor.ts`
- `src/lib/coach/coachPrompt.ts`
- `src/lib/coach/deterministicCoach.ts`
- `src/lib/intelligence/adaptiveEngine.ts`

### Exact untracked files inspected

- `docs/releases/WAVE4_PRODUCTION_RELEASE.md`
- `docs/wave5/CODEX_INDEPENDENT_REVIEW.md`
- `docs/wave5/WAVE5_1_ARCHITECTURE_ASSESSMENT.md`
- `docs/wave5/WAVE5_1_IMPLEMENTATION_REPORT.md`
- `docs/wave5/WAVE5_1_REMEDIATION_REPORT.md`
- `docs/wave5/WAVE5_1_TECHNICAL_DOCUMENTATION.md`
- `src/lib/teaching/diagnosticReasoning.ts`
- `src/lib/teaching/schemas.ts`
- `src/lib/teaching/teachingCache.ts`
- `src/lib/teaching/teachingIntelligenceEngine.ts`
- `tests/wave5-chat-reliability-and-security.test.ts`
- `tests/wave5-teaching-intelligence.test.ts`

## Remaining limitations

1. W5-05 remains a reproduced high-severity false-understanding path.
2. W5-06 leaves repetition and negative correctness claims client-controlled.
3. The local PostgreSQL RLS test could not start its isolated server; only static checks before startup ran.
4. Provider integration was tested with mocked responses, not a live Gemini call.
5. Reported Chrome/mobile QA was not independently rerun in this review.

## Recommended remediation order

1. Tighten concept-linked reasoning so topic vocabulary cannot establish understanding without a correct explanation; add W5-05 counterexamples.
2. Remove trust in client-supplied repetition counts and derive correctness from normalized answers or trusted assessment data; add W5-06 route tests.
3. Re-run both Wave 5 suites and relevant Wave 1–4 suites after remediation, including live RLS integration in an environment where local PostgreSQL can start.
4. Independently rerun classroom browser QA for strategy switching, language switching, simulation launch and the complete diagnostic-to-correction loop.
