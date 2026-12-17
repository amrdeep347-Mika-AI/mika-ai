# Mika AI — Product Evolution Implementation Log

**Date:** 2026-12-17  
**Baseline Commit:** `904b5a7` (`main`)  
**Scope:** Wave 1 High-Impact Improvements (`IMP-01` through `IMP-04`) — Local verified build; awaiting founder approval before production deployment.

---

## IMP-01 — 5-Strategy Adaptive Re-Explanation Engine & Lesson-Aware Ask Mika (P0)

### Problem & Evidence
- `app/api/chat/route.ts` previously ignored the active lesson step, whiteboard content, conversation history, and previously tried explanations, returning generic `"Let's continue our lesson!"` on fallback and `401` during valid 3-topic `/try-mika` free previews.
- Confused students clicking `"Explain Simpler"` received similar short responses instead of switching mental models.

### Solution Implemented
- Created `src/lib/ai/adaptiveTutor.ts`:
  - Implemented 5 distinct pedagogical strategies (`visual_analogy`, `diagram_model`, `real_life_story`, `simpler_breakdown`, `guided_check`), English & Hindi confusion detection (`detectConfusionSignal`), non-repeating strategy escalation (`pickNextTeachingStrategy`), lesson/misconception-grounded prompt builder (`buildAdaptiveTutorPrompt`), and curriculum-aware offline fallback (`buildDeterministicTutorFallback`).
- Upgraded `app/api/chat/route.ts`:
  - Preserved 100% backward compatibility with existing request schemas while adding optional Zod-validated `lessonContext`, `history`, `strategy`, `triedStrategies`, `misconceptionContext`, `demo`, and `topicKey`.
  - Enabled signed HMAC demo sessions (`readDemoSessionFromCookies()`, `MAX_DEMO_TOPICS`, strict per-IP rate limit `8/15m`) while keeping unauthenticated requests blocked (`401`).
  - Returns `strategyUsed`, `strategyLabel`, and optional `microCheck` (`question` + `hint`).
- Upgraded `src/components/classroom/futuristic/FuturisticAskMika.tsx` and `app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx`:
  - Added `"Still confused? Try another way"` automatic strategy escalation button (`(n/5)`), strategy labels on Mika replies, interactive Quick Check + toggleable hint inside Mika replies, and per-step strategy tracking (`triedStrategiesByStep`).

### Before vs After
- **Before:** Stateless 2–4 sentence replies; blocked in free demo; repeated wording when confused.
- **After:** Step-aware, dialogue-aware 5-strategy adaptive tutor with interactive micro-checks, working in both authenticated sessions and signed free demo lessons.

---

## IMP-02 — Diagnostic Quiz Review, Confidence Calibration & NCERT Common Mistakes Surface (P0)

### Problem & Evidence
- `src/components/classroom/futuristic/FuturisticQuizPanel.tsx` previously showed only `"The right answer is X"` on wrong answers, discarded missed questions, and did not surface `lesson.commonMistakes` during quiz review.
- Wrong in-step Quick Check attempts offered no direct misconception repair button.

### Solution Implemented
- Upgraded `src/components/classroom/futuristic/FuturisticQuizPanel.tsx`:
  - Added optional 3-tap metacognitive confidence selector (`Not sure` / `Somewhat sure` / `Confident`) on each answered quiz question before checking.
  - Added post-check misconception diagnostics: flags high-confidence misses (`HIGH-CONFIDENCE TRAP DETECTED — SCHEDULED FOR URGENT REVIEW`), spots unsure lucky guesses, provides one-tap **"Explain why I missed this with Mika"** (passing exact `{ question, studentAnswer, correctAnswer, confidence }`), and automatically surfaces `lesson.commonMistakes` (`Watch Out — Common NCERT Mistakes`) whenever score `< 100%`.
- Upgraded `app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx`:
  - Added one-tap **"Why did I miss this?"** misconception button directly below incorrect in-step Quick Check answers.
  - Wired quiz completion to persist missed items into the student's **Mistakes Review Bank** and update **Spaced Repetition** intervals automatically.

### Before vs After
- **Before:** Binary right/wrong screen with zero diagnostic explanation or misconception repair.
- **After:** Confidence-calibrated diagnostic feedback, instant Mika misconception repair, automatic NCERT common-mistakes reinforcement, and persistent mistake capture.

---

## IMP-03 — Spaced Repetition Schedule, Memory Strength, Mastery Tiers & Mistakes Review Bank (P1)

### Problem & Evidence
- `src/lib/dashboard/analytics.ts` previously only checked a single flat `> 7 days` bucket for revision; completed topics showed flat `"Completed"` badges even at 33% score; missed questions vanished after leaving the classroom.

### Solution Implemented
- Created `src/lib/dashboard/spacedRepetition.ts`:
  - Implemented deterministic expanding-interval spaced repetition (`1d → 3d → 7d → 14d → 30d`), honest forgetting-curve Memory Strength (`0–100%` for studied topics only), urgent `1d` priority for `<70%` or high-confidence misses, and prioritized revision queue (`buildSpacedRevisionQueue`).
- Extended `src/lib/dashboard/learningTracker.ts`:
  - Added per-user isolated `mistakeBank` (`recordSavedMistakes`, `resolveSavedMistake`) and `reviewLogs` (`recordTopicSpacedReview`) with deduplication and zero cross-student leakage.
- Upgraded Dashboard UI:
  - `src/components/dashboard/PracticeAndTestsSection.tsx`: Added **Memory Strength & Due Revisions** cards and interactive **Active Recall Mistakes Bank** (re-answer missed questions directly on the dashboard -> `"Mark Cleared"` when right, or jump back into Mika Classroom if still missed).
  - `src/components/dashboard/CurriculumExplorerSection.tsx`: Upgraded flat `"Completed"` tags to Khan-style mastery tiers (`Mastered`, `Familiar`, `Needs Review`, `Due Review`).
  - `src/components/dashboard/DashboardCommandCenter.tsx`: Added Smart Revision banner on Overview when spaced reviews or saved mistakes are due.

### Before vs After
- **Before:** Flat completion checks, crude 7-day reminder, no persistent mistakes review.
- **After:** Expanding-interval spaced repetition queue, memory strength bars, honest mastery tiers, and interactive mistake clearing right inside the student dashboard.

---

## IMP-04 — Accessibility Semantics & Classroom Keyboard Ergonomics (P1)

### Problem & Evidence
- `src/components/home/Navbar.tsx` rendered `<h1>Mika AI</h1>` inside the site navigation bar, creating duplicate `<h1>` tags alongside page hero headings.
- Classroom lacked safe keyboard shortcuts for desktop learners.

### Solution Implemented
- Updated `src/components/home/Navbar.tsx`: Converted navbar logo heading from `<h1>` to `<span>`, restoring a single semantic `<h1>` (`Meet Professor Mika`) on the homepage.
- Updated `app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx`: Added safe non-input keyboard shortcuts (`Alt+←` previous step, `Alt+→` next step, `Alt+P` pause/resume) that strictly ignore focus inside inputs/textareas/selects.
