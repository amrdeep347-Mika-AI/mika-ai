# Mika AI Wave 2 — Independent Principal Engineer Review

**Review date:** 2026-12-20  
**Scope:** Full working-tree diff from the repository baseline, including new untracked Wave 2 modules, UI, and tests. No files were changed except this review report. No production systems or databases were accessed.

## Findings

### 1. Review history and mistakes are keyed too broadly

- **Severity:** High
- **File and line:** [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:219), [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:224)
- **Problem:** `reviewLogs` are read using only `topicSlug`, and mistake association uses only class number plus topic slug. Slugs are not guaranteed unique across subjects, chapters, or classes. A review or unresolved mistake in one concept can therefore alter another concept’s memory strength, mastery state, and recommendations.
- **Potential impact:** Students can be shown false mastery or false support needs for unrelated topics, and can receive recommendations tied to the wrong concept. This undermines the profile’s evidence claims even though storage is per-user.
- **Recommended correction:** Use the existing full checkpoint key shape (class, subject, chapter, topic) for review logs and mistake matching. Migrate legacy slug-only keys conservatively, and add collision tests using identical topic slugs in different subjects/chapters.

### 2. A single confident wrong answer is promoted to a conceptual misconception

- **Severity:** High
- **File and line:** [adaptiveEngine.ts](/D:/mika-ai/src/lib/intelligence/adaptiveEngine.ts:163), [adaptiveEngine.ts](/D:/mika-ai/src/lib/intelligence/adaptiveEngine.ts:156)
- **Problem:** Any `confidence === "confident"` enters `likely_conceptual_misconception`, even when it is a first isolated miss with no reasoning. Separately, common-mistake matching accepts two shared tokens from an answer and mistake description without question context or semantic validation. These are weak signals for a causal claim about the student’s thinking.
- **Potential impact:** A careless selection or lexical coincidence can be labeled a misconception and lead Mika to explain a nonexistent conceptual gap. This conflicts with the stated uncertainty-preserving behavior.
- **Recommended correction:** Keep a lone confident miss as uncertain (or a clearly labeled possible trap) until repeated evidence, student reasoning, or a question-specific diagnostic supports a misconception. Require a more discriminative match and include question context; test unrelated answers sharing generic words.

### 3. High-confidence misses can be lost from mastery evidence

- **Severity:** High
- **File and line:** [learningTracker.ts](/D:/mika-ai/src/lib/dashboard/learningTracker.ts:214), [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:224)
- **Problem:** `recordTopicSpacedReview` replaces the topic’s `hadHighConfidenceMiss` value with the latest review’s boolean. A later review with no confident miss clears the earlier high-confidence evidence, while `classifyConceptMastery` relies on this single flag. The mistake bank does not contribute a high-confidence flag to that call.
- **Potential impact:** An unresolved high-confidence trap can stop blocking mastery merely because a later review did not contain a high-confidence error, despite the trap still being unresolved. The resulting `mastered` state can contradict the plan’s zero pending mistakes/no high-confidence miss criteria.
- **Recommended correction:** Derive the high-confidence blocker from unresolved mistake records, or maintain explicit resolved status/history and clear it only when the corresponding misconception is resolved. Add a regression case for a confident miss followed by a clean but unrelated review.

### 4. Dashboard accuracy is an unweighted mean of assessment percentages

- **Severity:** Medium
- **File and line:** [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:324)
- **Problem:** `overallAssessmentAccuracy` averages each progress row’s percentage equally. A one-question assessment has the same weight as a ten-question assessment, so the displayed aggregate can materially differ from total correct answers divided by total questions.
- **Potential impact:** Confidence summaries and student-facing performance claims may overstate or understate evidence. Since these values support adaptive decisions, the distortion may also affect difficulty recommendations.
- **Recommended correction:** Calculate the weighted aggregate as `sum(score) / sum(total_questions)`, and define how repeated progress rows for a topic are treated (latest attempt, best attempt, or all attempts) to avoid duplicate weighting.

### 5. Prerequisite evidence can misclassify when progress metadata is incomplete

- **Severity:** Medium
- **File and line:** [prerequisiteGraph.ts](/D:/mika-ai/src/lib/intelligence/prerequisiteGraph.ts:543), [prerequisiteGraph.ts](/D:/mika-ai/src/lib/intelligence/prerequisiteGraph.ts:571)
- **Problem:** Missing class/subject metadata is treated as a match (`!rowClass`, `!rowSubj`), and chapter matching uses substring containment. Once matched, row percentages are averaged equally even if attempts contain different question counts. This can pull unrelated or weakly identified rows into a prerequisite’s evidence.
- **Potential impact:** A prerequisite can be shown as demonstrated or weak based on unrelated progress, suppressing or creating a refresher recommendation. The explanation then cites inaccurate student evidence.
- **Recommended correction:** Require enough identity fields to establish a match; prefer canonical curriculum identifiers and exact normalized names/slugs. Aggregate by total questions or a documented attempt-selection rule. Add tests for missing metadata, substring collisions, and unequal assessment sizes.

### 6. Planned student reasoning capture is absent from the classroom flow

- **Severity:** Medium
- **File and line:** [page.tsx](/D:/mika-ai/app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx:4338)
- **Problem:** The API schema accepts optional `studentReasoning`, but the classroom misconception handlers send only question, selected answer, and correct answer. No optional reasoning control is rendered, despite the implementation plan specifying a “Share your thinking (optional)” input. The submitted `MIKA_IMPLEMENTATION_LOG.md` also describes optional reasoning capture as part of the analyzer flow.
- **Potential impact:** The strongest evidence path for distinguishing a conceptual error from a slip is unavailable in normal use. Analysis will often operate on just one wrong choice; the current analyzer then risks the false conclusion described in Finding 2.
- **Recommended correction:** Add an optional, bounded reasoning field to misconception review and pass it through both Quick Check and quiz handlers. Keep the no-reasoning classification explicitly uncertain and test both UI paths.

### 7. Mastery thresholds and product copy do not agree with the plan

- **Severity:** Medium
- **File and line:** [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:117), [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:147), [KnowledgeIntelligenceCard.tsx](/D:/mika-ai/src/components/dashboard/KnowledgeIntelligenceCard.tsx:38)
- **Problem:** The plan defines demonstrated understanding at 70% and a clean single 90% check as demonstrated pending spaced confirmation; the implementation makes a clean 100% assessment with at least four questions `mastered` immediately, without spaced confirmation. Separately, `unresolvedMistakesCount >= 2` blocks understanding, but one unresolved mistake does not; the card copy only mentions unresolved traps. These are materially different rules and not surfaced consistently.
- **Potential impact:** The mastery label is less conservative than the written contract in one path and ambiguous in another. Students and reviewers cannot tell which evidence threshold the UI actually applies.
- **Recommended correction:** Align implementation, plan, tests, and labels around one explicit rule. If perfect single-assessment mastery is intentional, document that exception and confirm its independence/retention rationale; otherwise require spaced evidence. Clarify whether any unresolved mistake or only repeated mistakes blocks mastery.

### 8. Adaptive pacing can overreact to repeated requests and weakly defined evidence

- **Severity:** Medium
- **File and line:** [page.tsx](/D:/mika-ai/app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx:856), [adaptiveEngine.ts](/D:/mika-ai/src/lib/intelligence/adaptiveEngine.ts:43)
- **Problem:** `confusionRequestsInStep` is populated with `triedStrategies.length`, which counts strategy IDs rather than explicit confusion requests. Also, two consecutive correct checks trigger Challenge, although the implementation log describes three consecutive checks. These thresholds can push students into scaffold/challenge modes for reasons that do not match the named evidence or published behavior.
- **Potential impact:** Repeated strategy use can be mistaken for repeated confusion, while a small number of correct checks may prematurely increase difficulty. Adaptive UI explanations become misleading because they report evidence under the wrong label or threshold.
- **Recommended correction:** Track explicit confusion-request events per active step, reset them on step changes, and align the challenge threshold and copy with a documented, tested rule. Ensure the evidence reason names the exact signal that caused the transition.

### 9. The new test suite omits key failure cases and did not run independently here

- **Severity:** Medium
- **File and line:** [wave2-learning-intelligence.test.ts](/D:/mika-ai/tests/wave2-learning-intelligence.test.ts:1)
- **Problem:** The suite covers happy-path thresholds but not slug collisions, confidence-miss clearing, weighting, ambiguous prerequisite matching, actual classroom reasoning capture, or whether Adaptive pace signals correspond to their labels. My independent `npx tsx tests/wave2-learning-intelligence.test.ts` attempt failed before test startup with Node `uv_os_get_passwd returned ENOMEM`; the QA report’s pass is therefore not independent verification.
- **Potential impact:** Several defects above pass the current asserted cases, and the key Wave 2 suite could not be reproduced in this review environment.
- **Recommended correction:** Add the listed adversarial cases and rerun the Wave 2 suite in a healthy local environment. Record exact commands and outcomes alongside the report rather than relying on a summarized test claim.

## Areas reviewed

- **Student data isolation and Supabase/RLS:** The Wave 2 change keeps new telemetry in per-user browser storage and does not introduce a schema or RLS change. The existing progress query is scoped by `student_id` through the authenticated Supabase client. I found no new direct cross-student server query in this diff. Per-user storage does not protect integrity from client-side edits, so browser telemetry remains advisory evidence.
- **API authentication/security:** The chat route retains its authenticated-user or signed-demo gate, validates optional fields with Zod, and caps the request body. New fields are bounded. No new trust in a client-supplied user identifier was introduced.
- **AI educational grounding:** The prompt preserves a class/subject/chapter/topic frame and warns against inventing reasoning. The weaknesses are evidence classification and the lack of UI reasoning capture, not an observed new prompt-injection bypass.
- **NCERT links:** The graph is curated and emits local CBSE route paths. Tests check selected mappings, not every mapped slug against live curriculum data; full coverage remains unverified. Some prerequisite concepts are intentionally curated bridges rather than demonstrated causal dependencies, so recommendation wording should remain tentative when the student has no recorded progress.
- **Wave 1 regression:** Existing strategy identifiers remain accepted and the route’s auth path remains present. The expanded UI and prompt changes have broad regression surface; no additional Wave 1 break was confirmed from static inspection.
- **Maintainability/performance:** The graph is bounded and profile work is local to loaded curriculum/progress data. The profile performs repeated per-topic scans over progress and mistakes, yielding avoidable nested-array work as data grows. Indexing progress, mistakes, and review keys once would improve clarity and reduce scaling cost.

## Independent checks

- `git diff --check`: passed.
- `npx tsc --noEmit`: completed without reported diagnostics.
- `npm run lint`: completed without reported diagnostics.
- `npx tsx tests/wave2-learning-intelligence.test.ts`: could not start; Node failed with `uv_os_get_passwd returned ENOMEM` before executing the suite.
- I did not run a production build or the full existing suite. No production database operation, deployment, commit, or push was performed.

## Final verdict

**FAIL**

The implementation has substantial useful structure, but false mastery/misconception conclusions and evidence-key collisions affect the central student-facing claims. These require correction and adversarial verification before Wave 2 should be accepted.

---

## Remediation Status (2026-12-20)

| # | Finding | Severity | Status | File Locations | Verification Evidence |
|---|---|---|---|---|---|
| **1** | Review history and mistakes keyed too broadly | High | **FIXED** | `src/lib/dashboard/spacedRepetition.ts` (`buildCanonicalConceptKey`, `resolveReviewLogForTopic`), `src/lib/dashboard/learningTracker.ts` (`recordSavedMistakes`, `recordTopicSpacedReview`), `src/lib/intelligence/knowledgeProfile.ts`, `app/boards/.../chapters/[chapterSlug]/page.tsx` | Full canonical key `class:subject:chapter:topic` used everywhere (conservative un-namespaced legacy fallback only); pre-indexed O(N) maps in `knowledgeProfile.ts`; verified by identical-slug cross-subject collision test (`Mathematics` vs `Science` `"introduction"`) in `tests/wave2-learning-intelligence.test.ts`. |
| **2** | Single confident wrong answer promoted to conceptual misconception + weak 2-token overlap | High | **FIXED** | `src/lib/intelligence/adaptiveEngine.ts` (`findDiscriminativeNcertMistake`, `analyzeStudentMistake`) | Lone isolated `confidence === "confident"` miss now stays `insufficient_evidence` with `shouldAskDiagnosticQuestion: true`; generic stopwords stripped and discriminative symbolic/reasoning/context matching enforced; verified by adversarial tests in `tests/wave2-learning-intelligence.test.ts`. |
| **3** | High-confidence misses lost on later clean review | High | **FIXED** | `src/lib/dashboard/spacedRepetition.ts` (`unresolvedHighConfidenceMiss`, `attemptHistory`), `src/lib/dashboard/learningTracker.ts` (`recordTopicSpacedReview`, `resolveSavedMistake`), `src/lib/intelligence/knowledgeProfile.ts` | Unresolved high-confidence trap persists across subsequent clean reviews and blocks mastery until explicitly cleared via `resolveSavedMistake` / `resolvedHighConfidenceTraps: true`; historical attempts preserved in `attemptHistory`; verified in `tests/wave2-learning-intelligence.test.ts` and `tests/adaptive-tutor-and-spaced-rep.test.ts`. |
| **4** | Unweighted dashboard accuracy mean | Medium | **FIXED** | `src/lib/intelligence/knowledgeProfile.ts` (`computeWeightedAssessmentAccuracy`, `overallAccuracyPolicy: "latest_attempt_question_weighted"`) | Deduplicates repeated topic rows to latest graded attempt by `completed_at`, then computes `round(sum(score)/sum(total_questions)*100)`; verified (`1/1` + `5/10` → `55%`, not `75%`) in `tests/wave2-learning-intelligence.test.ts`. |
| **5** | Permissive prerequisite evidence matching | Medium | **FIXED** | `src/lib/intelligence/prerequisiteGraph.ts` (`detectPrerequisiteGaps`) | Removed missing-field wildcards and substring chapter matching; requires exact normalized class, subject, and chapter identity + question-weighted accuracy; verified against missing metadata, substring collision, and unequal quiz sizes in `tests/wave2-learning-intelligence.test.ts`. |
| **6** | Missing student reasoning capture in classroom flow | Medium | **FIXED** | `src/components/classroom/futuristic/FuturisticQuizPanel.tsx` (`quiz-reasoning-input`), `app/boards/.../chapters/[chapterSlug]/page.tsx` (`step-check-reasoning-input`), `src/components/classroom/interactive/StudentParticipationCard.tsx` (`participation-reasoning-input`) | Optional bounded `"Share your thinking (optional)"` input (`maxLength=200`) now wired across Quick Check, Quiz Check, and Participation Card and forwarded to `/api/chat`; verified in headless Chrome QA (`hasQuickCheckReasoning: true`, `hasQuizReasoning: true`). |
| **7** | Mastery thresholds and UI copy misaligned with plan | Medium | **FIXED** | `src/lib/intelligence/knowledgeProfile.ts` (`classifyConceptMastery`), `src/components/dashboard/KnowledgeIntelligenceCard.tsx` | Removed single-sitting 100% immediate mastery bypass — `mastered` now strictly requires `>= 90%`, `reviewCount >= 1` spaced confirmation, `0` unresolved mistakes, and `0` unresolved high-confidence traps; UI card copy matches exact thresholds; verified in `tests/wave2-learning-intelligence.test.ts`. |
| **8** | Strategy rotation counted as confusion + 2 vs 3 challenge threshold mismatch | Medium | **FIXED** | `src/lib/intelligence/adaptiveEngine.ts` (`ADAPTIVE_CHALLENGE_STREAK_THRESHOLD = 3`), `app/boards/.../chapters/[chapterSlug]/page.tsx` (`confusionRequestsByStep`) | Explicit confusion events tracked separately from `triedStrategies` (never double-counted); challenge threshold aligned to `>= 3` consecutive correct checks; verified in `tests/wave2-learning-intelligence.test.ts`. |
| **9** | Missing adversarial failure cases & test reproducibility | Medium | **FIXED** | `tests/wave2-learning-intelligence.test.ts` (Section 7), `tests/adaptive-tutor-and-spaced-rep.test.ts` | Added all adversarial cases (slug collisions, lone confident miss, generic overlap, trap lifecycle, weighted accuracy, strict prereq matching, single-100% non-mastery, 2-check non-challenge); all `15/15` suites passed locally (`exit code 0`). |
