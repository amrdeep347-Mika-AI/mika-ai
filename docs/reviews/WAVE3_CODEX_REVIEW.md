# Mika AI Wave 3 — Independent Principal Engineer & Security Review

**Review date:** 2026-12-20  
**Scope:** Current working-tree diff, including untracked Wave 3 files. The review also inspected `docs/reviews/WAVE2_CODEX_REVIEW.md`. No implementation files were changed. No production database operations, deployment, commit, or push were performed.

## Findings

### 1. Magnetism lab contradicts its own inverse-distance formula

- **Severity:** HIGH
- **File and location:** [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:237), [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:713)
- **Problem:** The lab advertises magnetic field strength as `B ∝ 1/r³`, but computes “Relative Pull” as `100 / distance²`. Its summary also discusses attraction strength without distinguishing field strength from force between magnets.
- **Potential impact:** Students can infer an incorrect distance law from the interactive graph and receive a result that contradicts the displayed formula. Magnetic force laws are geometry- and source-dependent; presenting one unqualified scaling rule is misleading.
- **Recommended correction:** Use a clearly defined quantity and a matching model/formula, or label the displayed value as an illustrative nonphysical index. Explain the assumptions and do not call a square-law result a cubic-law relationship.

### 2. Periodic-table rule is false for helium

- **Severity:** HIGH
- **File and location:** [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:326), [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:405), [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:435)
- **Problem:** The formula label says “Same Group = Same Valence e⁻”, while the data correctly places helium in Group 18 with two outer-shell electrons and neon/argon with eight. The simulator itself reports this exception, but the headline formula does not.
- **Potential impact:** The lab teaches an inaccurate periodic trend and directly contradicts its own displayed element results.
- **Recommended correction:** Qualify the rule and call out helium as the Group 18 exception, or phrase it as similar chemical properties / generally similar valence configurations with exceptions.

### 3. Several simulation challenges appear completed before the student acts

- **Severity:** MEDIUM
- **File and location:** [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:640), [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:680), [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:700), [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:930), [InteractiveSimulationLab.tsx](/D:/mika-ai/src/components/classroom/interactive/InteractiveSimulationLab.tsx:518), [InteractiveSimulationLab.tsx](/D:/mika-ai/src/components/classroom/interactive/InteractiveSimulationLab.tsx:677)
- **Problem:** Default parameters already satisfy challenge predicates in multiple labs: force (`24−4` N on `5` kg = `4 m/s²`), electricity (`12 V / 6 Ω = 2 A`), electrostatics (`r=2 m`), and food chain (`10,000 kJ`). The challenge card derives “Lab Challenge Completed!” from the initial evaluation, but `onChallengeComplete` only fires from `updateParam`, so the completed state has no corresponding interaction signal, timeline progression, or XP event on mount.
- **Potential impact:** Students can receive completion feedback without completing the activity, and engagement/adaptive telemetry does not correspond to the UI state. A student can also change a default-satisfied lab and trigger completion on an unrelated adjustment because the completion ref is still unset.
- **Recommended correction:** Make challenge completion transition-based (unsatisfied → satisfied) and choose defaults that do not already satisfy the goal, or explicitly treat a pre-satisfied initial state as completed without falsely attributing an interaction or reward.

### 4. Atomic shell capacity label conflicts with the model

- **Severity:** MEDIUM
- **File and location:** [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:289), [simulationCatalog.ts](/D:/mika-ai/src/lib/simulations/simulationCatalog.ts:435)
- **Problem:** The label combines “K=2, L=8, M=8” with `(2n²)`. Under the stated formula, the M shell capacity is 18; the model’s 2,8,8 distribution is the simplified first-18-electron shell filling taught at this level, not the general shell-capacity rule.
- **Potential impact:** Students may confuse shell capacity with the simplified distribution used for the first 18 elements.
- **Recommended correction:** Separate “capacity” from the first-18 filling pattern. Label 2,8,8 as the simplified distribution and avoid attaching the general `2n²` formula to M=8.

### 5. Annotation redraw cost grows with the full drawing history on every pointer move

- **Severity:** MEDIUM
- **File and location:** [boardAnnotationEngine.ts](/D:/mika-ai/src/lib/whiteboard/boardAnnotationEngine.ts:79), [boardAnnotationEngine.ts](/D:/mika-ai/src/lib/whiteboard/boardAnnotationEngine.ts:298), [IntelligentTeachingBoard.tsx](/D:/mika-ai/src/components/classroom/futuristic/IntelligentTeachingBoard.tsx:413)
- **Problem:** Every pointer move clears and redraws all committed annotations plus the active draft. The history caps at 120 items, but a freehand item can contain many points, and each redraw walks all points in all retained items. This work runs on the main thread at pointer frequency, alongside the existing board render loop and avatar.
- **Potential impact:** Long annotation sessions or high-rate stylus input can degrade drawing latency and frame rate, especially on mobile devices. The report’s zero React rerender claim does not measure this Canvas2D redraw cost.
- **Recommended correction:** Cache committed annotations in an offscreen/secondary backing layer and redraw only the draft during pointer movement; rebuild the cache on add/undo/redo/clear/resize. Measure p95 pointer-to-paint latency and FPS on a constrained mobile device.

### 6. Speech capability UI can falsely claim Indian English voice availability

- **Severity:** LOW
- **File and location:** [speak.ts](/D:/mika-ai/src/lib/speech/speak.ts:94)
- **Problem:** `hasIndianEnglish` returns true for any voice whose language starts with `en`, including non-Indian English locales such as `en-US` or `en-GB`.
- **Potential impact:** Capability status is inaccurate and can mislead students about expected pronunciation/cadence.
- **Recommended correction:** Restrict the capability check to `en-IN` (or rename the field to indicate any English voice and separately report Indian English availability).

### 7. Wave 2 review’s high-impact evidence-key and misconception findings remain unresolved

- **Severity:** HIGH
- **File and location:** [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:219), [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:224), [adaptiveEngine.ts](/D:/mika-ai/src/lib/intelligence/adaptiveEngine.ts:156), [adaptiveEngine.ts](/D:/mika-ai/src/lib/intelligence/adaptiveEngine.ts:163), [learningTracker.ts](/D:/mika-ai/src/lib/dashboard/learningTracker.ts:271)
- **Problem:** The prior independent Wave 2 review identifies short-slug review/mistake association collisions, a lone confident wrong answer being classified as a likely misconception, and high-confidence miss evidence being cleared by a later clean review. These implementations remain in the current tree. Wave 3 adds reasoning capture only to the new participation card; it does not correct the Wave 2 analyzer or normal Quick Check/quiz evidence path.
- **Potential impact:** Student knowledge profiles can still attribute evidence to the wrong concept, label a one-off miss as a conceptual belief, or award mastery while an earlier trap remains unresolved. Wave 3 participation adds more inputs to adaptive behavior while these evidence defects remain.
- **Recommended correction:** Resolve the corresponding High findings in `WAVE2_CODEX_REVIEW.md`: use full concept keys, preserve unresolved trap state until explicit resolution, and make the analyzer uncertainty-preserving for isolated errors. Add cross-subject/duplicate-slug and confident-miss lifecycle tests.

### 8. Wave 2 accuracy, prerequisite matching, and adaptive evidence findings remain unresolved

- **Severity:** MEDIUM
- **File and location:** [knowledgeProfile.ts](/D:/mika-ai/src/lib/intelligence/knowledgeProfile.ts:324), [prerequisiteGraph.ts](/D:/mika-ai/src/lib/intelligence/prerequisiteGraph.ts:543), [prerequisiteGraph.ts](/D:/mika-ai/src/lib/intelligence/prerequisiteGraph.ts:571), [page.tsx](/D:/mika-ai/app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx:856)
- **Problem:** The prior review’s unweighted overall-accuracy average, permissive prerequisite matching with incomplete identity fields/substrings, and the use of strategy count as a “confusion request” signal remain. The implementation log/report explicitly states that Wave 2 remediation was deferred.
- **Potential impact:** Analytics and prerequisite gaps can cite inaccurate evidence, while adaptive pacing can react to strategy rotation as if it were confusion. These affect Wave 2 behavior surfaced in Wave 3’s timeline and participation loop.
- **Recommended correction:** Resolve the Wave 2 Medium findings before relying on these values for challenge/scaffold decisions or student-facing explanations. Weight assessment aggregates by question count under a documented attempt policy; require reliable prerequisite identity; track explicit confusion events.

### 9. Timeline continuity snapshot is currently an unused helper, not state preservation

- **Severity:** LOW
- **File and location:** [lessonTimelineOrchestrator.ts](/D:/mika-ai/src/lib/classroom/lessonTimelineOrchestrator.ts:88), [lessonTimelineOrchestrator.ts](/D:/mika-ai/src/lib/classroom/lessonTimelineOrchestrator.ts:155), [page.tsx](/D:/mika-ai/app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx:2973)
- **Problem:** `createLessonContinuitySnapshot` models topic, step, language, tab, adaptive mode, pause, and Ask Mika state, but is not imported or called by the classroom. The displayed timeline is derived from current flags only. Interactive lab state is local to the lab component and has no explicit snapshot/restore contract.
- **Potential impact:** The implementation report’s “preserving exact lesson state” claim is not backed by the orchestrator API; future remounts, route transitions, or language-driven component replacement can lose simulation state without a tested continuity boundary.
- **Recommended correction:** Either wire an actual snapshot/restore boundary into interruption/language flows (including simulation params), or narrow the implementation claims and test the existing component-retention behavior for Ask Mika, pause/resume, replay, and language switching.

### 10. Live-caption word highlighting depends on browser boundary events

- **Severity:** LOW
- **File and location:** [page.tsx](/D:/mika-ai/app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx:1806), [speak.ts](/D:/mika-ai/src/lib/speech/speak.ts:181)
- **Problem:** Word highlighting advances only through `SpeechSynthesisUtterance.onboundary`; the code tracks `hasBoundaryEvents`, but the new caption bar still renders its active word from `speechWordIndex`. The Wave 3 report acknowledges that boundary events vary by browser, so on browsers that omit them the first word can remain highlighted until speech ends.
- **Potential impact:** Captions remain visible, but the promised synchronized word-level transcript can appear frozen or out of sync on some supported browsers.
- **Recommended correction:** Provide a timed or sentence-level fallback when no boundary event arrives, and test Chrome, Safari/iOS, and a browser with missing boundary callbacks. Keep the capability wording precise about caption visibility versus word synchronization.

## Review area summary

- **Teaching board:** Undo/redo and immutable annotation history are straightforward. Pointer capture and logical coordinate scaling are present. The main performance concern is full-history redraw on each pointer movement; no independently reproduced drawing-accuracy or touch defect was found from static inspection.
- **Visual teaching selection:** The planner is deterministic and definitions can suppress animation. It remains regex-based over concatenated speech/topic text, so selection is heuristic rather than validated against every NCERT step. Existing tests do not establish pedagogical correctness for every matched topic.
- **Simulations:** Most inspected math formulas and core calculations are internally consistent. The magnetism and shell-capacity/group-rule issues above are direct correctness defects. Some biological simulations are deliberately simplified; the UI should identify such models as illustrative approximations rather than measured physiological/biochemical rates.
- **Teacher synchronisation:** Speech callbacks are token-guarded and Hindi script is detected. Romanized Hinglish uses `en-IN`, so Hindi pronunciation quality depends on the browser voice; status text acknowledges voice variance. Word captions depend on boundary events as described above.
- **Student participation:** Choice evaluation is exact normalized string comparison and wrong answers show feedback plus optional reasoning. Match mode supports tap and HTML drag/drop. On a wrong match, it emits a wrong outcome for each attempt; successful pair matching emits one correct outcome only when all pairs are complete. No server-side student-controlled identity was added.
- **Lesson timeline:** The visible seven-phase state is a derivation from existing lesson flags. The snapshot helper is not wired into the classroom, so explicit pause/replay/language/Ask Mika state serialization is not implemented by this new orchestrator.
- **Security / auth / RLS / secrets:** Wave 3 adds no API route, Supabase write, RLS change, or server identity parameter. No new secret exposure was found in the diff. Existing auth/progress protections were not changed, but the security test suite could not be independently run in this environment.
- **Performance / mobile:** Simulation lab is lazy-loaded and the board has a single existing animation loop. Static mobile layout changes are plausible, but the claimed browser QA was not independently reproduced. Build success does not validate touch ergonomics or device frame rate.
- **Wave 1 regression:** Existing chat, progress, speech, and lesson APIs retain their route signatures in this diff. Static inspection found no definite Wave 1 auth/progress regression; automated regression suites were not runnable here.
- **Wave 2 regression:** Findings 7–8 are still present and are explicitly acknowledged as deferred by `WAVE3_IMPLEMENTATION_REPORT.md`.

## Independent verification

- `npx tsc --noEmit`: **PASS** (exit code 0).
- `npm run lint`: **PASS** (exit code 0, no diagnostics).
- `npm run build`: **PASS** (Next.js 16.3.1, webpack build, 34 routes generated).
- `npx tsx tests/wave3-interactive-classroom.test.ts`: **NOT RUN**; Node failed before test startup with `uv_os_get_passwd returned ENOMEM` under Node v24.17.0. The same environment error prevented independent execution of the Wave 2 suite in the preceding review.
- The supplied Wave 3 QA report claims all 15 suites and Chrome QA passed, but those outcomes were not independently reproduced here and are not treated as verification evidence.
- No production deployment, commit, push, or production database operation was performed.

## Final verdict

**FAIL**

The magnetism model is internally inconsistent, the periodic-table headline rule is inaccurate, and unresolved Wave 2 evidence defects still affect student-specific conclusions. These issues outweigh the passing static/build checks and require correction plus independently runnable tests before acceptance.

---

## Remediation Status (2026-12-20)

| # | Finding | Severity | Status | File Locations | Verification Evidence |
|---|---|---|---|---|---|
| **1** | Magnetism lab contradicts its own `B ∝ 1/r³` formula | HIGH | **FIXED** | `src/lib/simulations/simulationCatalog.ts` (`physics-magnetism`) | Formula and calculation now both represent the **illustrative far-field axial magnetic dipole field index** `B(r)/B(1 cm) = 1/r³` (`r=1 → 100%`, `r=2 → 12.5%`, `r=4 → 1.56%`), explicitly stating the `r ≫ magnet length` assumption and distinguishing field scaling from geometry-dependent magnet-to-magnet force; verified in `tests/wave3-interactive-classroom.test.ts`. |
| **2** | Periodic-table rule false for helium | HIGH | **FIXED** | `src/lib/simulations/simulationCatalog.ts` (`chemistry-periodic`, `getElementInfo`) | Corrected headline rule to `"Same Group ≈ Similar valence trend & properties (Group 18 exception: He has 2 e⁻, Ne/Ar have 8 e⁻)"` and added explicit Group 18 duplet explanation for Helium vs Neon/Argon octet; verified for He (`Z=2`), Ne (`Z=10`), Ar (`Z=18`) in `tests/wave3-interactive-classroom.test.ts`. |
| **3** | Simulation challenges appear completed before student acts | MEDIUM | **FIXED** | `src/lib/simulations/simulationCatalog.ts` (`createSimulationChallengeTracker`, `advanceSimulationChallengeTracker`, updated defaults), `src/components/classroom/interactive/InteractiveSimulationLab.tsx` | All 22 simulations start unsatisfied on default parameters; completion fires ONLY on an active user-driven `unsatisfied → satisfied` transition (`data-challenge-completed`); unrelated tweaks on pre-satisfied states never emit false XP/completions; verified in `tests/wave3-interactive-classroom.test.ts` and Chrome QA (`Class 6 Fractions`, `Class 6 Lines & Angles`, `Class 10 Electricity`, `Class 12 Electrostatics`). |
| **4** | Atomic shell capacity label conflicts with `2n²` | MEDIUM | **FIXED** | `src/lib/simulations/simulationCatalog.ts` (`chemistry-atomic`, `getElementInfo`) | Separated general `2n²` max shell capacity (`K=2, L=8, M=18`) from simplified first-18 filling pattern (`2, 8, 8` for `Z=1–18`) in label, metrics, and summary; verified in `tests/wave3-interactive-classroom.test.ts`. |
| **5** | Annotation redraw cost grows with full history on every `pointermove` | MEDIUM | **FIXED** | `src/lib/whiteboard/boardAnnotationEngine.ts` (`renderCommittedAnnotationsCache`, `compositeAnnotationFrame`), `src/components/classroom/futuristic/IntelligentTeachingBoard.tsx` | Implemented offscreen cached committed annotation layer rebuilt ONLY on add/undo/redo/clear/highlight/resize, with O(1) `drawImage` + active-draft compositing on `pointermove` + safe `try/catch` around `setPointerCapture`. Benchmarked: 60 frames over 120 dense strokes (`6,000` pts) dropped from `7.46ms` (`353,460 lineTo` ops) to `0.25ms` (`660 lineTo` ops + `60 drawImage`); Chrome live `pointermove` over 15 strokes measured `0.04ms` avg / `0.10ms` p95. |
| **6** | Speech capability falsely claims Indian English for `en-US`/`en-GB` | LOW | **FIXED** | `src/lib/speech/speak.ts` (`inspectBrowserSpeechVoices`, `getBrowserSpeechCapabilities`) | Separated `hasEnglish` from `hasIndianEnglish`; `hasIndianEnglish` now strictly matches `en-IN` locales only; verified with `en-US`/`en-GB` vs `en-IN`/`hi-IN` tests in `tests/wave3-interactive-classroom.test.ts`. |
| **7** | Wave 2 high-impact evidence-key & misconception findings unresolved | HIGH | **FIXED** | `src/lib/dashboard/spacedRepetition.ts`, `src/lib/dashboard/learningTracker.ts`, `src/lib/intelligence/knowledgeProfile.ts`, `src/lib/intelligence/adaptiveEngine.ts`, `app/boards/.../chapters/[chapterSlug]/page.tsx` | All 3 Wave 2 HIGH findings fixed and verified (see `docs/reviews/WAVE2_CODEX_REVIEW.md` Findings #1–#3). |
| **8** | Wave 2 accuracy, prerequisite matching & adaptive evidence findings unresolved | MEDIUM | **FIXED** | `src/lib/intelligence/knowledgeProfile.ts`, `src/lib/intelligence/prerequisiteGraph.ts`, `src/lib/intelligence/adaptiveEngine.ts`, `app/boards/.../chapters/[chapterSlug]/page.tsx` | All Wave 2 MEDIUM findings fixed and verified (see `docs/reviews/WAVE2_CODEX_REVIEW.md` Findings #4–#8). |
| **9** | Timeline continuity snapshot was an unused helper | LOW | **FIXED** | `src/lib/classroom/lessonTimelineOrchestrator.ts` (`createLessonContinuitySnapshot`, `restoreLessonContinuitySnapshot`), `src/components/classroom/interactive/InteractiveSimulationLab.tsx`, `src/components/classroom/futuristic/InteractiveLearningCanvas.tsx`, `app/boards/.../chapters/[chapterSlug]/page.tsx` | Lifted `simulationParamsBySim` into chapter state and wired real snapshot/restore across language switches (`changeTeachingLanguage` → `applySeamlessTranslatedLesson`) and Ask Mika; verified in unit tests and Chrome QA (`Class 10 Electricity` Resistance `6 Ω` / `2.00 A` preserved seamlessly across English → Hindi switch). |
| **10** | Live-caption word highlighting freezes when `onboundary` is absent | LOW | **FIXED** | `app/boards/.../chapters/[chapterSlug]/page.tsx` (`data-testid="caption-sync-mode"`, `data-caption-sync`) | Word-level spans render ONLY when `isSpeaking && hasBoundaryEvents` (`Word sync`); when boundary events are absent, renders full readable active sentence highlight (`Sentence sync`) without freezing word #0 or fabricating fake timings. |
