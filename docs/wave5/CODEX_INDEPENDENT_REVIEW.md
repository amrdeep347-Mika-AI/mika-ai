# Mika AI Wave 5.1 — Independent Principal Engineer & Education Systems Review

**Review date:** 2026-12-21  
**Baseline:** `main` at `b47316f`  
**Scope:** Complete uncommitted working-tree change, including untracked files under `src/lib/teaching/`, `tests/`, and `docs/wave5/`. This review did not modify implementation files and did not perform database, deployment, commit, or push operations.a

## Overall verdict: FAIL

Wave 5.1 has a useful deterministic decision boundary and retains the established chat response shape. However, the response cache omits inputs that directly determine strategy selection and diagnosis. That can replay a prior answer after the student marks a strategy ineffective, defeating the core adaptation loop. The diagnostic classifier also promotes nearly any nontrivial explanation of a wrong answer to “likely misconception,” and can promote any nontrivial explanation of a right answer to demonstrated understanding unless it matches a small hard-coded set of flawed-reasoning patterns. The independent Wave 5 tests could not start in this environment, so these behaviors are identified by code inspection and require runnable regression coverage.

## Critical and high-severity findings

### W5-01 — Cache key omits strategy and diagnostic evidence that changes the decision

- **Severity:** High
- **Exact location:** `src/lib/teaching/teachingCache.ts:66-80`; cache inputs assembled at `app/api/chat/route.ts:324-343`.
- **Reproduction:** Ask a question at mastery state `attempted` and receive a response with `grade_level` complexity. Re-ask with the same included key fields after the student's state becomes `mastered`; if selected strategy and misconception state remain the same, the key is unchanged even though the engine would now choose `extended` complexity. The route can return the old cached decision and answer. Changing failed-strategy history can also change `strategySwitchReason` without changing the selected strategy, leaving the key unchanged. Other omitted fields include preferred strategies, prerequisite hints, learning objective, and active simulation; `answerEvaluation.isCorrect` and `timesMissed` are also absent from the answer signature.
- **Technical explanation:** The key includes account scope, class/subject/chapter/topic, language, selected strategy, misconception state, step, question, answer text/reasoning/confidence, and a truncated history signature. It does not include all decision inputs. A cache hit can return stale decision/output fields if state changes while selected strategy and misconception state stay the same. `isCorrect` and `timesMissed` are omitted from `answerSignature`; these often change the misconception state, but the cache contract should not rely on that indirect coupling. The hash is only 32-bit FNV-1a, which also permits collisions within an account.
- **Student impact:** Mika can repeat a strategy the student just said failed, show a stale misconception or micro-check, or give a response based on old evidence. Account scoping prevents direct cross-account key sharing, but does not ensure freshness within an account.
- **Recommended correction:** Build the key from a canonical serialization of every input that can affect `TeachingDecision` or generated output (including all strategy history, evaluation correctness/count/confidence, mastery/accuracy, prerequisites, active simulation, and relevant history). Prefer a collision-resistant digest or store/compare the canonical payload with the cache entry. Consider avoiding caching responses that contain student-specific diagnostic state.
- **Required regression test:** Prove changes to failed-strategy history, mastery state, active simulation, and prerequisite context cannot return stale decision output; verify correctness/count changes are represented in the evaluation key; verify identical full inputs hit and two accounts remain isolated.

### W5-02 — Weak reasoning text is treated as evidence of a likely misconception

- **Severity:** High
- **Exact location:** `src/lib/teaching/diagnosticReasoning.ts:535` (incorrect-answer branch); `src/lib/teaching/diagnosticReasoning.ts:400-418` (correct-answer branch).
- **Reproduction:** Submit a wrong answer with generic or irrelevant reasoning longer than six characters, such as “I thought about it” or “I used the formula,” without a discriminative misconception pattern. The incorrect-answer branch classifies it as `likely_misconception` solely because `hasSubstantiveReasoning` is true. Conversely, submit a correct answer with a similarly non-substantive but nonempty statement such as “because I remembered it”; unless the text matches `GUESS_OR_MEMORIZATION_RE` or one of the listed flawed patterns, it can be marked `demonstrated_understanding`.
- **Technical explanation:** “Substantive” is currently defined as length >= 6 and not matching a small phrase list (lines 273-276). The incorrect branch includes that boolean as a sufficient `likely_misconception` condition, without checking that the reasoning is relevant, internally coherent, or actually explains the answer. The correct branch likewise treats any text meeting that threshold as valid reasoning after checking only a short English-centric list of misconception patterns. These heuristics do not establish the evidence level claimed by the five-state model.
- **Student impact:** Students may be told that they hold a conceptual misconception after an ordinary wrong answer with vague reasoning, or be advanced after a lucky/correct answer paired with an irrelevant explanation. This weakens trust and may direct instruction away from the actual gap.
- **Recommended correction:** Separate “reasoning supplied” from “reasoning diagnostically informative.” Require a discriminative rule match, answer-linked rationale, or additional verification question before assigning likely misconception or demonstrated understanding. Preserve `insufficient_evidence` when the free text cannot support a conclusion. Avoid making the six-character threshold a positive mastery signal.
- **Required regression test:** Add cases for generic, irrelevant, contradictory-but-unmatched, and formula-name-only reasoning on both correct and incorrect answers in English, Hindi, and Hinglish. Assert uncertainty or verification is retained unless the reasoning supports a specific rule.

## Medium and low-severity findings

### W5-03 — Misconception heuristics are English-centric while the UI supports Hindi and Hinglish

- **Severity:** Medium
- **Exact location:** `src/lib/teaching/diagnosticReasoning.ts:17-56` and `src/lib/teaching/diagnosticReasoning.ts:101-130`.
- **Reproduction:** In Hindi, explain a misconception using ordinary Devanagari wording (for example, that a bigger denominator makes a bigger fraction) or describe an arithmetic slip in Hindi. The key flawed-reasoning and procedural patterns mostly match English; only a handful of Hindi phrases are covered.
- **Technical explanation:** The language is passed into the diagnostic question builder, but the evidence classifier’s regexes do not receive or branch on it. Formula extraction can retain symbols, but it does not make semantic reasoning detection language-aware. The tests exercise localized output wording and formula preservation, not a representative set of Hindi/Hinglish reasoning classifications.
- **Student impact:** Equivalent reasoning can receive materially different diagnoses depending on language, including missing a misconception signal or failing to preserve a valid partial method.
- **Recommended correction:** Add language-aware normalization and tested diagnostic patterns for common Hindi and Hinglish reasoning, or keep the diagnosis conservative when semantic interpretation is unsupported.
- **Required regression test:** Test matched and unmatched misconceptions, valid reasoning, guesses, and procedural slips in Devanagari Hindi and Romanized Hinglish; assert equivalent evidence states across languages.

### W5-04 — Cache key truncates recent history and uses a small non-cryptographic digest

- **Severity:** Low
- **Exact location:** `app/api/chat/route.ts:339-341`; `src/lib/teaching/teachingCache.ts:21-29, 66-80`.
- **Reproduction:** Two conversations share the same last-two-message prefixes (the history text is cut at 80 characters) and the same key fields, but differ after those prefixes. A digest collision can also map distinct canonical payloads to the same 32-bit value under one account scope.
- **Technical explanation:** History is intentionally abbreviated before hashing. FNV-1a is suitable for a lightweight non-security hash but provides only 32 bits of collision space and the cache does not verify the canonical payload on a hit. The account prefix means this is not an observed cross-account disclosure path, but it increases same-account stale-answer risk.
- **Student impact:** A response may not reflect the latest conversational context, especially if the relevant distinction occurs later in a recent message.
- **Recommended correction:** Include complete relevant history or a sufficiently strong digest of a canonicalized full history, and compare stored canonical inputs before returning a hit.
- **Required regression test:** Distinct histories sharing the first 80 characters must not return the same cached response; add deterministic collision-handling coverage.

## Test results

- `npx tsc --noEmit`: **PASS** (exit code 0).
- `npx tsx tests/wave5-teaching-intelligence.test.ts`: **BLOCKED before test startup**; Node v24.17.0 / `tsx` failed with `uv_os_get_passwd returned ENOMEM`.
- `npx tsx tests/wave5-chat-reliability-and-security.test.ts`: **BLOCKED before test startup** by the same Node `uv_os_get_passwd returned ENOMEM` error.
- No implementation tests were independently observed passing. The report’s test claims were not treated as evidence because this environment could not start the test runner.

## Security assessment

The route authenticates before constructing the cache scope and uses distinct `user:<id>` or demo session scopes; this is a sound direction for account isolation. Student text is passed through prompt sanitization and the added accidental-PII scrubber before Gemini prompt construction. The cache is process-local, bounded, and TTL-limited. Static inspection did not reveal a new database write, RLS change, server-side identity parameter, or secret exposure in this diff. The cache freshness/collision issues above remain a correctness and privacy-hardening concern, but I did not find a demonstrated cross-student cache leak. Route-level tests for malicious `isCorrect`/`timesMissed` claims and all cache-key dimensions were not runnable.

## Educational quality assessment

The architecture usefully separates deterministic teaching decisions from Gemini response synthesis, and the schema validates the decision object before generation. It also preserves the legacy response fields, adds localized deterministic fallback language, and surfaces strategy rationale and prerequisite/simulation actions in the classroom. The largest educational risk is evidential calibration: the classifier equates mere presence of text with meaningful reasoning and has narrow language-specific coverage. The reported strategy switching is also undermined by caching unless the cache key tracks the decision evidence completely. The current tests cover selected hand-authored English examples but do not sufficiently probe vague reasoning, semantically equivalent Hindi/Hinglish explanations, cache invalidation, or adaptive state transitions.

## Production readiness assessment

**Not ready for acceptance.** TypeScript compilation passes, but the two directly relevant test suites could not run. High-impact behavior can return stale teaching responses after evidence changes, and the classifier has false-positive/false-mastery paths. Existing API response compatibility appears intentionally preserved, and no direct Wave 1–4 break was established by static inspection. Independent test execution and remediation of W5-01/W5-02 are required before production readiness.

## Recommended remediation order

1. Correct cache identity and validate every decision-affecting input; add route/cache regression coverage.
2. Make diagnostic confidence evidence-preserving for vague or irrelevant reasoning; add counterexamples for both right and wrong answers.
3. Extend or conservatively gate reasoning classification in Hindi and Hinglish.
4. Run both Wave 5 suites plus relevant Wave 1–4 regressions in an environment where Node test startup works; inspect actual assertions and outcomes.
5. Re-review strategy switching, simulation launch, API compatibility, and classroom language-switch behavior with runnable integration tests.
