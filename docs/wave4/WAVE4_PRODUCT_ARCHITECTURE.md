# Mika AI — Wave 4 Product & Technical Architecture

**Document Status:** Target Architecture Specification (Planning Only — Zero Code/DB Changes Applied)  
**Product:** Mika AI — Your Personal AI Teacher (`https://mikaai.in`)  
**Scope:** Wave 4 — Student Success & Personalised Learning Journey  
**Core Architectural Principle:** **Extend, never duplicate.** Wave 4 builds directly on Waves 1–3 (`classifyConceptMastery`, `computeWeightedAssessmentAccuracy`, `resolveReviewLogForTopic`, `generateStructuredGeminiJson`, `student_profiles`, `student_progress`) with **one authoritative mastery contract**, **one unified recommendation engine**, **deterministic-first AI coaching**, and **strict zero-trust RLS**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Student Browser (Desktop 1280-1440px / Tablet 768px / Mobile 375px)"]
        Dash["Student Dashboard 2.0\n(5-Hub Command Center)"]
        Classroom["Interactive Classroom\n(Waves 1-3 Labs & Quizzes)"]
        LocalStore["Local Resilient Cache\n(learningTracker.ts + Offline Sync Queue)"]
        Dash --> LocalStore
        Classroom --> LocalStore
    end

    subgraph NextServer["Next.js 16.3.1 App Router & Server Intelligence"]
        SSR["/dashboard SSR Loader\n(serverData.ts + Cached Public Catalog)"]
        ProfileEngine["Unified Student Learning Profile\n(src/lib/intelligence/unifiedProfile.ts)"]
        PathEngine["Personalised Learning Path Engine\n(src/lib/intelligence/learningPath.ts)"]
        RevEngine["Smart Revision Planner\n(src/lib/intelligence/revisionPlanner.ts)"]
        GoalEngine["Learning Goals & Milestones Engine\n(src/lib/intelligence/goalsEngine.ts)"]
        ProgressEngine["Progress Intelligence Engine\n(src/lib/intelligence/progressIntelligence.ts)"]
        CoachEngine["AI Study Coach Engine\n(Deterministic Core + Cached Gemini Synthesis)"]
    end

    subgraph APIs["Authenticated Next.js API Routes (Zod + Rate Limit + Auth)"]
        ApiProgress["GET/POST /api/progress\n(Existing Summary + Event Emit)"]
        ApiEvents["GET/POST /api/learning/events\n(Append-Only History & Sync)"]
        ApiGoals["GET/POST/PATCH/DELETE /api/learning/goals\n(Structured Goals CRUD)"]
        ApiCoach["POST /api/coach\n(Proactive Briefing & Q&A)"]
        ApiCurr["GET /api/dashboard/curriculum\n(Rate-Limited Cached Catalog)"]
    end

    subgraph Data["Supabase PostgreSQL (RLS + Phase 2B Least Privilege)"]
        Catalog["Public Read-Only Catalog\n(boards, classes, subjects, chapters,\ntopics, learning_objectives, lessons)"]
        ExistingStudent["Existing Private Tables\n(student_profiles, student_progress)"]
        NewStudent["Minimal Additive Wave 4 Tables\n(student_learning_events,\nstudent_learning_goals)"]
    end

    subgraph AI["Google Gemini (src/lib/ai/provider.ts)"]
        Gemini["generateStructuredGeminiJson\n(gemini-2.5-flash -> 3.5-flash-lite)"]
    end

    Dash --> SSR
    Dash --> ApiEvents
    Dash --> ApiGoals
    Dash --> ApiCoach
    Dash --> ApiCurr
    Classroom --> ApiProgress
    Classroom --> ApiEvents

    SSR --> Catalog
    SSR --> ExistingStudent
    SSR --> NewStudent

    ApiProgress --> ExistingStudent
    ApiEvents --> NewStudent
    ApiGoals --> NewStudent
    ApiCurr --> Catalog

    ProfileEngine --> ProgressEngine
    ProfileEngine --> RevEngine
    ProfileEngine --> PathEngine
    ProfileEngine --> GoalEngine
    CoachEngine --> ProfileEngine
    ApiCoach --> CoachEngine
    CoachEngine -. "Only on fingerprint change\nor explicit student question" .-> Gemini
```

### Non-Negotiable Architectural Invariants
1. **Single Authoritative Mastery Contract:** Every badge, KPI, learning path filter, revision priority, goal check, and AI coach claim MUST derive from `classifyConceptMastery()` (`src/lib/intelligence/knowledgeProfile.ts:141–221`) and `resolveExplorerTopicMasteryBadge()` (`src/components/dashboard/CurriculumExplorerSection.tsx:32–125`). Completing a lesson without graded evidence NEVER grants `demonstrated_understanding` or `mastered`. A single `90–100%` quiz with `reviewCount === 0` NEVER awards `mastered`.
2. **Single Authoritative Accuracy Formula:** All overall, subject, and chapter accuracies MUST use question-weighted latest-attempt math (`computeWeightedAssessmentAccuracy()`), eliminating unweighted averages everywhere.
3. **Canonical Concept Identity Everywhere:** Every lookup, deduplication key, event record, review log, mistake item, and recommendation ID MUST use canonical `conceptKey = "${classNumber}:${subjectSlug}:${chapterSlug}:${topicSlug}"` (`buildCanonicalConceptKey`). Legacy un-namespaced slugs are allowed only as a read-only migration fallback.
4. **Student-Timezone Calendar Correctness:** All streaks, daily goals, weekly/monthly buckets, revision due dates, and 28-day heatmaps MUST use a shared timezone-aware date utility (`src/lib/time/studentCalendar.ts`) defaulting to `Asia/Kolkata` (IST) and configurable per student in `student_profiles.timezone`.
5. **Honest Metrics Only:** If a metric has zero recorded data (e.g., 0 study minutes, 0 revision retakes, 0 calibrated quizzes), the UI and AI Coach MUST display an honest empty state (`"Not enough evidence yet"`) — never zero-filled synthetic improvement, fabricated streaks, or hollow encouragement.

---

## 2. Pillar-by-Pillar Functional & Technical Specification

### 2.1 Pillar 1 — Unified Student Learning Profile (`src/lib/intelligence/unifiedProfile.ts`)

Extends (never replaces) `StudentKnowledgeProfile` from `knowledgeProfile.ts` into a single `UnifiedLearningProfile` computed deterministically in `O(T + P + E)` time from `(profile, subjects, progress, learningEvents, learningGoals, deviceState, timeZone)`:

```ts
export interface UnifiedLearningProfile {
  // Identity & Enrollment
  studentId: string;
  boardSlug: string;
  classNumber: number;
  academicSession: string;
  teachingLanguage: "English" | "Hindi" | "Hinglish";
  timeZone: string; // default "Asia/Kolkata"

  // Reused Wave 2 Authoritative Knowledge Core (zero divergence!)
  knowledge: StudentKnowledgeProfile;

  // Chapter & Subject Mastery Rollups (distinguishing Completion % vs Mastery %)
  subjectMastery: SubjectMasteryRollup[];
  chapterMastery: ChapterMasteryRollup[];

  // Evidence-Backed Strengths & Weaknesses
  strengths: StrengthWeaknessSignal[];   // e.g. >= 85% weighted accuracy + >= 2 graded topics
  weaknesses: StrengthWeaknessSignal[];  // e.g. < 70% accuracy, unresolved traps, or overdue decay

  // Rich Longitudinal Histories (derived from student_learning_events + local fallback)
  assessmentHistory: AssessmentHistoryPoint[];
  misconceptionHistory: {
    active: SavedMistakeItem[];
    resolvedCount: number;
    highConfidenceTrapCount: number;
    topRecurringConcepts: Array<{ conceptKey: string; topicName: string; misses: number }>;
  };
  revisionHistory: {
    totalCompletedRevisions: number;
    completedLast7Days: number;
    averagePreRevisionAccuracy: number | null;
    averagePostRevisionAccuracy: number | null;
    revisionEffectivenessDeltaPct: number | null; // post - pre
  };

  // Consistency & Confidence Trends
  consistency: {
    currentStreakDays: number;
    bestStreakDays: number;
    activeDaysLast7: number;
    activeDaysLast28: number;
    consistencyScorePct: number; // activeDaysLast14 / targetActiveDaysPer14Days (clamped 0-100)
  };
  confidenceTrend: {
    totalCalibratedChecks: number;
    calibrationAccuracyPct: number | null; // % where confidence aligned with outcome
    overconfidenceRatePct: number | null;  // confidentWrong / (confidentCorrect + confidentWrong)
    recentDeltaPct: number | null;         // last 7d vs prior 7d overconfidence reduction
  };

  // Deterministic Fingerprint (used to cache AI Study Coach responses safely)
  profileFingerprint: string;
}
```

### 2.2 Pillar 2 — Personalised Learning Path Engine (`src/lib/intelligence/learningPath.ts`)

Replaces the dual Wave 1 (`buildMikaRecommendations`) + Wave 2 (`buildNextBestLearningActivities`) setup with **one unified, deterministic Personalised Learning Path engine** that produces an ordered **Today's Study Queue** + **Upcoming Path**:

- **Canonical Priority Ordering (Strictly Evidence-Driven):**
  1. **Repair Unresolved High-Confidence Misconception** (`kind: "repair_misconception"`): Targets concepts with active high-confidence wrong answers or repeated misses (`timesMissed >= 2`).
  2. **Close Blocking Foundation Prerequisite** (`kind: "foundation_revision"`): When a student struggles (`< 70%` or active traps) in a target chapter, surfaces missing or weak prerequisites from the **expanded prerequisite graph** (combining curated NCERT cross-class rules for Classes 1–12 across Math, Science, Physics, Chemistry, Biology, Social Science, English, Hindi, and CS + dynamic edges parsed from Supabase `learning_objectives.prerequisites`).
  3. **Forgotten-Concept Rescue & Due Spaced Revision** (`kind: "spaced_revision"`): Draws directly from the Smart Revision Planner's top urgent daily queue item.
  4. **Targeted Weak-Topic Reinforcement** (`kind: "practice_weak_area"`): Topics in `completed_unverified` (`< 70%`) routed to guided practice with adaptive scaffolding.
  5. **Confirm Lasting Mastery** (`kind: "confirm_mastery"`): `demonstrated_understanding` topics ready for their spaced retrieval confirmation check (`reviewCount === 0` and interval elapsed or accuracy ≥ 85%).
  6. **Resume In-Progress Lesson** (`kind: "resume_lesson"`): Uncompleted checkpoint resolved using **full canonical `conceptKey`** (fixing the existing `analytics.ts:529` slug-collision bug).
  7. **Advance to Next Unmastered Syllabus Topic / Challenge** (`kind: "next_concept"` | `"challenge_extension"`): Selects the next NCERT topic in the student's active goal chapter or primary enrolled subject.
- **Mastered-Topic Suppression Rule:**
  - Any topic where `mastery.state === "mastered"` AND `reviewState.status !== "due"` is **hard-excluded** from new-learning, practice, and continue recommendations so Mika never wastes student time re-teaching already-mastered material.
  - Mastered topics re-enter the path **only** through the Smart Revision Planner when their expanding spaced interval becomes due (`30d` / `60d`).
- **Explainability Contract:** Every path item carries:
  - `whyRecommended`: 1-sentence student-friendly explanation referencing real numbers (e.g., *"You scored 60% in Ohm's Law and missed 1 confident question — a 5-minute guided practice clears this before moving to Series & Parallel Circuits."*).
  - `evidenceChips`: 2–3 compact factual badges (e.g., `["60% last score", "1 high-conf trap", "Class 10 Science"]`).
  - `estimatedMinutes`: Realistic duration (`3–5 min` revision, `8–12 min` guided lesson, `5 min` quiz).

### 2.3 Pillar 3 — Smart Revision Planner (`src/lib/intelligence/revisionPlanner.ts`)

Extends `src/lib/dashboard/spacedRepetition.ts` without breaking its existing exports or tests:

- **Fixes to Baseline Spaced Repetition (`spacedRepetition.ts`):**
  1. Ungraded rows (`total_questions === 0` and no review log) return `memoryStrengthPct: null` (`"Unverified"`) instead of simulating decay from a synthetic `80%` fallback (`spacedRepetition.ts:151`).
  2. Date boundaries use student local timezone (`Asia/Kolkata` default) via `toStudentDateKey(date, timeZone)`.
- **Adaptive Revision Intervals (SM-2-Inspired, Bounded & Transparent):**
  - Base intervals remain `[1, 3, 7, 14, 30, 60]` days.
  - **Adaptive Ease Factor (`easeMultiplier`, bounded `[0.75, 1.35]`, default `1.0`):**
    - Clean review (`>= 90%`, 0 high-confidence misses, confident-correct calibration): `easeMultiplier = min(1.35, prev + 0.10)`.
    - Moderate review (`70–89%`, 0 traps): `easeMultiplier = prev` (steady progression).
    - Struggling review (`< 70%` or high-confidence miss): reset bucket to `0` (`1 day`), `easeMultiplier = max(0.75, prev - 0.15)`.
    - Effective interval = `Math.max(1, Math.round(SPACED_INTERVAL_DAYS[bucket] * easeMultiplier))`.
- **Forgotten-Concept Detection:**
  - Explicitly classifies any previously studied graded topic as **`forgotten_risk`** when:
    - `memoryStrengthPct !== null && memoryStrengthPct < 45`, OR
    - `daysOverdue >= 3` on a non-mastered topic, OR
    - `unresolvedHighConfidenceMiss === true`.
  - Surfaces these in a dedicated **"At Risk of Forgetting"** alert band at the top of the Daily Revision Queue.
- **Composite Urgency Prioritisation Score (`0–100`):**
  - Weighted sum of: unresolved high-confidence trap (`+35`), weak latest accuracy `< 70%` (`+25`), forgotten-risk memory decay `(100 - memoryStrengthPct) * 0.30`, overdue days `min(20, daysOverdue * 4)`, and active chapter/subject goal boost (`+10`).
- **Daily Revision Queue & Upcoming Schedule:**
  - **Today's Daily Queue:** Top `dailyRevisionCap` items (default `4`, configurable `2–8`) with `status === "due"` or `forgotten_risk`, ordered by composite urgency score, with estimated total minutes (e.g., *"4 quick reviews • ~10 mins"*).
  - **Upcoming 7-Day & 14-Day Schedule:** Buckets all `soon` and `strong` tracked topics by student-local calendar date (`Tomorrow`, `In 2 days`, ..., `Next Week`), showing daily load bars so students never face an unexpected backlog before exams.
- **Revision Completion & Effectiveness Tracking:**
  - When a student launches a topic from the Revision Planner (`?tab=quiz&source=revision`) and finishes the quiz, Mika records a `spaced_review` event capturing `preRevisionAccuracyPct`, `postRevisionAccuracyPct`, and `resolvedTrapsCount`, updating today's revision completion meter (`2 / 4 revised today`) and feeding the **Revision Effectiveness** KPI.

### 2.4 Pillar 4 — Learning Goals System (`src/lib/intelligence/goalsEngine.ts`)

Replaces XP-chasing with meaningful, self-directed educational goals grounded in verified syllabus progress:

| Goal Type (`goal_type`) | Target Unit | Automatic Progress Computation Source | Example |
|---|---|---|---|
| `daily_topics` | Topics studied/revised per day (`1–5`) | Count of distinct topics completed OR spaced-reviewed today (student timezone) | *"Complete or revise 2 topics today"* |
| `weekly_days` | Active study days per week (`3–7`) | Distinct active student-local dates in current Mon–Sun week | *"Study 5 days this week"* |
| `weekly_topics` | Topics mastered/completed per week (`3–20`) | Distinct topics reaching `demonstrated_understanding` or `mastered` this week | *"Reach understanding in 6 topics this week"* |
| `chapter_mastery` | Target chapter (`subject_slug`, `chapter_slug`, target `%` default `80%`) | Verified chapter topics reaching `demonstrated_understanding`/`mastered` ÷ chapter total topics | *"Master Class 10 Electricity by 15 Jan"* |
| `subject_target` | Target subject (`subject_slug`, target `%` or topic count) | Subject verified mastery progress in `subjectMastery` | *"Complete 50% of Class 10 Mathematics"* |
| `personal_milestone` | Evidence-backed milestone rule | Evaluated purely against real assessment/revision events (zero XP-only milestones) | *"Clear all active high-confidence mistakes"*, *"Complete 10 spaced revisions with ≥85% retention"* |

- **Anti-Gamification Guardrail:**
  - Progress toward goals NEVER increases from opening/closing pages, clicking buttons, or skipping quizzes (`total_questions === 0` does NOT satisfy mastery goals).
  - Legacy `xp` and `coins` columns remain intact in `student_progress` for backward API compatibility, but Dashboard 2.0 **demotes XP/coins out of primary hero metrics** in favor of Mastery %, Goal Completion, Consistency Streak, and Revision Readiness.

### 2.5 Pillar 5 — Progress Intelligence Engine (`src/lib/intelligence/progressIntelligence.ts`)

Provides consistent, cross-checked analytics backed by real Supabase + synced event data:

1. **Topic Mastery Breakdown:** Exact 4-state counts (`Mastered`, `Demonstrated`, `Needs Support`, `Attempted`) + `Not Started`, scoped by canonical `conceptKey` (fixing the `DashboardCommandCenter.tsx:326` un-namespaced `uniqueTopicsStudied` bug).
2. **Chapter Completion vs Chapter Mastery:** Separates *"Topics Completed"* (finished lesson) from *"Topics Mastered"* (verified ≥90% + spaced review) so students see honest exam readiness.
3. **Subject Progress Matrix:** Weighted accuracy, mastery %, weak topic count, due revisions, and trend arrow (`↑ improving`, `→ steady`, `↓ needs attention`) per enrolled subject.
4. **Weighted Assessment Accuracy:** Single canonical `computeWeightedAssessmentAccuracy` everywhere.
5. **Learning Improvement Trajectory:**
   - **Per-Topic Gain:** Compares first graded attempt vs latest graded attempt across retaken topics (`student_learning_events` `quiz_attempt` + `spaced_review`, falling back to `reviewLogs.attemptHistory` on local-only Phase 1).
   - **Rolling 14-Day Improvement:** Weighted accuracy of last 14 days minus prior 14 days (shown ONLY when ≥ 2 graded events exist in both windows; otherwise `"Building baseline..."`).
6. **Time Spent Learning (Honest Active Timer):**
   - Classroom active timer (`learningTracker.ts`) pauses automatically on `document.visibilitychange` (`hidden`) or 90 seconds of pointer/keyboard inactivity, buckets time by `(studentDateKey, subjectSlug, conceptKey)`, and flushes periodic `study_session` heartbeats (minimum 30s, max 30 min/chunk) to avoid inflated background-tab numbers.
7. **Revision Effectiveness:**
   - Measures average accuracy gain `(postRevisionAccuracy - preRevisionAccuracy)` across completed `spaced_review` events and percentage of high-confidence traps successfully cleared on re-test.

### 2.6 Pillar 6 — Proactive AI Study Coach (`src/lib/coach/` + `POST /api/coach`)

Architected as a **two-layer Deterministic-First Coaching System** so it is instant, factual, affordable, and zero-hallucination:

- **Layer 1 — Deterministic Study Coach Planner (`src/lib/coach/deterministicCoach.ts`, runs locally & on server at `$0` cost):**
  - Inspects `UnifiedLearningProfile`, `PersonalisedLearningPath`, `SmartRevisionPlanner`, and active `LearningGoals`.
  - Computes a structured **Today + 7-Day Study Plan**:
    - Daily micro-blocks (e.g., *Block 1: 4 min Revision of Ohm's Law*, *Block 2: 10 min Continue Resistors in Series*, *Block 3: 5 min Quick Check*).
    - Automatically rebalances when the student misses a day (never piles up 20 overdue items guilt-tripping the student — caps daily catch-up smoothly) or when scores spike (`>= 90%` accelerates to challenge/next chapter).
  - Generates **Factual Diagnosis Bullets** (every number sourced directly from verified profile fields) in English, Hindi, or Hinglish templates.
- **Layer 2 — Cached Gemini Coaching Synthesis (`POST /api/coach`, optional narrative & interactive Q&A):**
  - Reuses `generateStructuredGeminiJson()` (`src/lib/ai/provider.ts`) with `model: "gemini-2.5-flash"` (automatic fallback to `gemini-3.5-flash-lite`), `temperature: 0.35`, `timeoutMs: 10_000`, `totalBudgetMs: 18_000`.
  - **Strict Grounding Prompt:** Receives ONLY the pre-computed `CoachFactSheet` (redacted of PII — no email, phone, or last name sent to Gemini; uses first name + class + aggregated verified stats + top 5 path items). Prompt enforces: *"Cite ONLY numbers present in factSheet. Never invent scores, topics, or fake praise. Acknowledge struggles honestly with one concrete next step."*
  - **Output Schema (strict Zod):**
    - `greeting` (personalized, concise, warm, non-cringe)
    - `todayFocusSummary` (2 sentences explaining *why* today's plan matters)
    - `strengthSpotlight` (honest verified strength — or honest beginner onboarding encouragement if `totalStudiedTopics === 0`)
    - `growthAreaCoaching` (1 clear area needing work + simple strategy tip)
    - `planAdjustmentNote` (explains how the plan adapted to recent performance/consistency)
    - `coachAnswer` (when invoked in interactive Q&A mode: e.g., *"How should I prepare for my Physics test next Monday?"*)
  - **Zero-Waste Caching & Guardrails:**
    - Daily briefing mode (`mode: "briefing"`) is keyed by `(studentId, studentDateKey, language, profileFingerprint)`. If the fingerprint hasn't changed, the cached briefing is served with **0 Gemini calls**.
    - Interactive Q&A mode (`mode: "question"`) is rate-limited (`10 requests / hour` per user, max `600` chars) and always returns Layer 1 deterministic fallback cleanly if Gemini times out or hits quota.
  - **Multilingual Parity:** Native support for `English`, `Hindi` (Devanagari with natural pedagogical tone), and `Hinglish` (natural Indian student Romanized Hindi-English), defaulting to `student_profiles.teaching_language` with 1-click toggle.

### 2.7 Pillar 7 — Student Dashboard 2.0 UX Architecture

Consolidates the current 8 fragmented tabs (`DashboardCommandCenter.tsx:52–68`) into **5 focused, calm, high-clarity workspaces** in Mika AI's signature dark futuristic palette (`#050b18` canvas, `#0b162c` elevated glass cards, `#22d3ee` cyan focus accents, `#10b981` emerald mastery, `#f59e0b` amber revision, `#fb7185` rose misconceptions):

| Nav Hub | Replaces (Old Tabs) | Primary Student Purpose |
|---|---|---|
| **1. Today (Default)** | `Overview` + `My Learning` | Immediately answers all 7 core questions in a calm, scannable layout without redundant card duplication. |
| **2. Learning Path & Syllabus** | `My Curriculum` + `Subjects` | Personalised ordered Learning Path + full CBSE Classes 1–12 Subject → Chapter → Topic explorer with Mastery vs Completion bars and "Pin Chapter Goal" button. |
| **3. Revision Planner** | `Practice & Tests` | Today's Daily Revision Queue (capped), Forgotten-Concept Alerts, 7/14-Day Revision Calendar, Interactive Mistakes Bank, and Revision Effectiveness card. |
| **4. Goals & Progress** | `Learning Analytics` + `Achievements` | Daily/Weekly/Chapter/Subject Goals manager, Personal Mastery Milestones, Score Improvement Trajectory, Time Spent Learning, Confidence Calibration Trend, and 28-Day IST Consistency Heatmap. |
| **5. Profile & Settings** | `Profile & Settings` | Board/Class/Language, Timezone (`Asia/Kolkata` default), Daily Revision Cap, Coach Language preference, and sync status indicator. |

#### How the Default `Today` Workspace Answers All 7 Student Questions at a Glance

```text
+---------------------------------------------------------------------------------+
| COMPACT COMMAND HEADER: Good evening, Aarav • Class 10 CBSE (2025-26) • IST     |
| [Active Goal Pill: 1/2 topics today] [Consistency: 4d streak] [Sync: Cloud OK]  |
+---------------------------------------------------------------------------------+
| [1. WHAT SHOULD I STUDY TODAY? + 7. MIKA COACH BRIEFING]   | [2. REVISE TODAY]  |
|  Mika AI Study Coach Card (EN | हिं | Hinglish)             |  Daily Queue (2/4) |
|  • Honest 2-line daily briefing + "Ask Coach" drawer       |  ! Ohm's Law (38%) |
|  • Primary Action Card (Resume or #1 Path Recommendation)  |  • Refraction (due)|
|    with "Why Mika chose this" evidence chips + [Start ->]  |  [Start 8m Review] |
+------------------------------------------------------------+--------------------+
| [3. DOING WELL IN]           | [4. WHERE I'M STRUGGLING]   | [5. GOAL PROGRESS] |
|  Strengths (evidence-cited)  |  Active Traps / Weak Areas  |  Daily + Weekly +  |
|  • Quadratic Eq (94%, 2 rev) |  • Circuit Diagrams (60%)   |  Chapter Goal Bars |
|  • Acids & Bases (88%)       |  • 1 Prereq Gap (Class 8)   |  [Manage Goals ->] |
+------------------------------+-----------------------------+--------------------+
| [6. RECENT LEARNING TIMELINE + QUICK PATH PREVIEW]                              |
|  Last 4 verified completions / revisions / milestone unlocks + Next 2 Path steps|
+---------------------------------------------------------------------------------+
```

- **Mobile (`375px`) Layout Rules:** Single-column priority stack: (1) Compact Greeting + Primary CTA, (2) Mika Coach Briefing + Today's Top Action, (3) Today's Revision Queue pill card, (4) Goal Progress compact ring bar, (5) Strengths vs Struggling 2-tab mini-switcher, (6) Recent Activity. Bottom-friendly horizontal 5-item nav bar (`overflow-x-auto`, zero page horizontal overflow, minimum `44px` tap targets).

---

## 3. Database Architecture & Minimal Additive Migration Proposal

### 3.1 Zero-Duplication Evaluation
- **Keep existing `boards`, `classes`, `subjects`, `chapters`, `topics`, `academic_sessions`, `textbooks`, `learning_objectives`, `lessons` 100% untouched.**
- **Keep existing `student_profiles` and `student_progress` 100% backward-compatible.** Existing classroom writes to `POST /api/progress` continue working without disruption.
- **Zero competing mastery tables:** Mastery tier is **never** stored as an independent mutable column that can drift out of sync with assessment scores and mistakes; it is always derived deterministically from `student_progress` + `student_learning_events` using `classifyConceptMastery()`.

### 3.2 Two-Phase Persistence Strategy
- **Phase A (Milestones 1–2 — Zero Database Changes):** All Wave 4 intelligence engines (`unifiedProfile`, `learningPath`, `revisionPlanner`, `goalsEngine`, `progressIntelligence`, deterministic `coach`) operate cleanly on existing `student_profiles` + `student_progress` + versioned `localStorage` (`mika_learning_tracker_v2_<userId>`). Enables full local/preview UX and algorithm testing before touching production SQL.
- **Phase B (Milestone 3–4 — Owner-Approved Minimal Additive Migration):** Adds **only 2 clean private student tables** + **1 nullable/defaulted preference column** on `student_profiles`, unlocking multi-device sync, longitudinal improvement trajectory, revision effectiveness, and cloud-persisted goals.

### 3.3 Proposed Additive Migration (`supabase/migrations/20261222_wave4_learning_journey.sql` — DRAFT FOR REVIEW, NOT CREATED OR APPLIED YET)

Following all Supabase Postgres best practices (`supabase-postgres-best-practices`):
- Explicit `uuid` PKs (`gen_random_uuid()`), `timestamptz`, `text` with `CHECK` constraints (avoiding rigid Postgres enums that are hard to migrate), FK `ON DELETE CASCADE` to `auth.users(id)`.
- Explicit composite B-tree indexes covering every RLS filter (`student_id`) and query sort key (`created_at DESC`, `concept_key`).
- `ENABLE ROW LEVEL SECURITY` immediately, `(select auth.uid()) = student_id` policies (zero `auth_rls_initplan` per-row re-evaluation), `TO authenticated`, `REVOKE ALL` from `PUBLIC, anon`, and NO `TRUNCATE`/`TRIGGER`/`REFERENCES` grants to `authenticated` (preserving Phase 2B least-privilege posture).

```sql
-- 1. Minimal timezone & coach preference extension on student_profiles (safe defaults)
ALTER TABLE public.student_profiles
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS daily_revision_cap smallint NOT NULL DEFAULT 4
    CHECK (daily_revision_cap BETWEEN 2 AND 8);

-- 2. Append-only student learning events (quiz attempts, spaced reviews, mistakes, study sessions)
CREATE TABLE IF NOT EXISTS public.student_learning_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_event_id text, -- optional idempotency key for offline/localStorage -> cloud sync
  concept_key text NOT NULL, -- canonical "class:subject_slug:chapter_slug:topic_slug"
  class_number smallint NOT NULL CHECK (class_number BETWEEN 1 AND 12),
  subject_slug text NOT NULL,
  chapter_slug text NOT NULL,
  topic_slug text NOT NULL,
  event_type text NOT NULL CHECK (
    event_type IN (
      'quiz_attempt',
      'spaced_review',
      'mistake_recorded',
      'mistake_resolved',
      'study_session',
      'strategy_feedback'
    )
  ),
  score integer CHECK (score IS NULL OR score >= 0),
  total_questions integer CHECK (total_questions IS NULL OR total_questions >= 0),
  accuracy_pct smallint CHECK (accuracy_pct IS NULL OR accuracy_pct BETWEEN 0 AND 100),
  had_high_confidence_miss boolean NOT NULL DEFAULT false,
  duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 1 AND 7200),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_learning_events_score_le_total
    CHECK (score IS NULL OR total_questions IS NULL OR score <= total_questions)
);

-- Deduplication index for safe idempotent localStorage -> cloud sync
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_learning_events_student_client_id
  ON public.student_learning_events (student_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_learning_events_student_occurred
  ON public.student_learning_events (student_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_learning_events_student_concept
  ON public.student_learning_events (student_id, concept_key, occurred_at DESC);

-- 3. Structured student learning goals
CREATE TABLE IF NOT EXISTS public.student_learning_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_type text NOT NULL CHECK (
    goal_type IN (
      'daily_topics',
      'weekly_days',
      'weekly_topics',
      'chapter_mastery',
      'subject_target',
      'personal_milestone'
    )
  ),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 160),
  target_value integer NOT NULL CHECK (target_value BETWEEN 1 AND 1000),
  class_number smallint CHECK (class_number IS NULL OR class_number BETWEEN 1 AND 12),
  subject_slug text,
  chapter_slug text,
  milestone_rule_key text,
  target_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_student_learning_goals_student_status
  ON public.student_learning_goals (student_id, status, updated_at DESC);
```

- **RLS & Least-Privilege Grants (Both New Tables):**
  - `REVOKE ALL ON public.student_learning_events, public.student_learning_goals FROM PUBLIC, anon, authenticated;`
  - `GRANT SELECT, INSERT, DELETE ON public.student_learning_events TO authenticated;` *(append-only: no `UPDATE` needed except optional delete on account cleanup; zero `TRUNCATE`)*
  - `GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_learning_goals TO authenticated;` *(zero `TRUNCATE`)*
  - `GRANT ALL ON public.student_learning_events, public.student_learning_goals TO service_role;`
  - Policies using `(select auth.uid()) = student_id` for `TO authenticated` on every permitted command.
- **Complete Rollback Script (`20261222_wave4_learning_journey.rollback.sql`):** Drops the two new additive tables/indexes/policies cleanly and optionally drops `timezone`/`daily_revision_cap` ONLY if safe, never touching `student_profiles` core columns, `student_progress`, or curriculum tables.

---

## 4. API Contracts & Compatibility Plan

| Endpoint | Method(s) | Auth & Rate Limit | Request / Response Contract | Notes |
|---|---|---|---|---|
| `/api/progress` *(existing)* | `GET`, `POST` | Auth required; `60 GET / 30 POST` per min | **100% backward-compatible.** Optimize `POST` duplicate query to filter by `class_id` + `topic_id`/`lesson_title` instead of loading full user history. | Keep best-score semantics intact so no existing classroom client breaks. |
| `/api/dashboard/curriculum` *(existing)* | `GET` | Auth required; **add `60/min` rate limit** | `?classNumber=1..12` → `{ classNumber, subjects }` | Backed by cached public catalog loader (zero per-request nested join overhead on cache hit). |
| `/api/learning/events` *(new, M4)* | `GET`, `POST` | Auth required; `60 GET / 40 POST` per min; `24 KB` max body | `GET ?days=90&limit=500` returns student's recent events. `POST` accepts single event or batch (`max 25` for localStorage sync) validated with strict Zod; server ALWAYS sets `student_id = user.id`; deduplicates on `(student_id, client_event_id)`. | Returns graceful `503` feature-flag fallback if Milestone 3 migration is not yet applied, so client stays seamlessly operational on localStorage! |
| `/api/learning/goals` *(new, M4)* | `GET`, `POST`, `PATCH`, `DELETE` | Auth required; `60 GET / 20 write` per min; `8 KB` max body | Strict Zod schemas per `goal_type`; max `12` active goals per student enforced server-side to prevent abuse/UI clutter; server enforces `student_id = user.id`. | Supports one-click creation from Curriculum Explorer ("Set Chapter Goal") and Dashboard Goals Hub. |
| `/api/coach` *(new, M5)* | `POST` | Auth required; `briefing: 12/hr`, `question: 10/hr`; `16 KB` max body | Body: `{ mode: "briefing" \| "question", language: "English" \| "Hindi" \| "Hinglish", question?: string, profileFingerprint: string, factSheet: CoachFactSheet }` (server recomputes/validates canonical stats from Supabase where available so clients cannot spoof scores!). Response: `{ source: "gemini" \| "cache" \| "deterministic_fallback", briefing: CoachBriefingPayload }`. | Never sends email, phone, or last name to Gemini. Caches by `(user.id, studentDateKey, language, profileFingerprint)`. Always falls back to deterministic coach on error/timeout. |

---

## 5. Security, Privacy & Reliability Requirements

1. **Zero-Trust Ownership & Anti-Spoofing:** Every new API route MUST call `getAuthenticatedUser(request)`, strip/reject client-supplied `student_id`/`user_id`, bind queries explicitly to `user.id`, AND rely on database RLS `(select auth.uid()) = student_id` as defense-in-depth.
2. **Least-Privilege Database Posture:** Preserve every Phase 2B guarantee (`20261214`): zero `anon`/`PUBLIC` privileges on student tables, zero `TRUNCATE`/`TRIGGER`/`REFERENCES` grants for `authenticated`, zero `SECURITY DEFINER` public execution exposure.
3. **Strict Input Validation & Size Caps:** Every `POST`/`PATCH` route uses `readJsonBodyWithLimit` + `.strict()` Zod schemas + `sanitizePromptInput` before any LLM prompt assembly.
4. **Student PII Minimization for AI:** `POST /api/coach` strips email, phone, user UUID, and last name before building the Gemini prompt — transmitting only first name (sanitized, max 40 chars), class number, teaching language, and numerical/topic learning facts.
5. **No Billing Exposure:** `BILLING_ENABLED` remains `false` (`src/lib/billing/plans.ts:16`). No billing tables, payment gateways, or paywall gates are activated.
6. **Graceful Degradation (Offline & Schema-Decoupled):** If the user is offline or if the optional Milestone 3 migration hasn't been executed in an environment yet, the dashboard transparently falls back to versioned `localStorage` with a subtle *"Local device mode"* indicator rather than crashing or throwing `500` errors.

---

## 6. Performance Budgets & Optimization Design

| Dimension | Target Budget | Architectural Mechanism |
|---|---|---|
| **`/dashboard` SSR TTFB (Warm)** | `< 400 ms` (p95 `< 700 ms`) | Cache public read-only class curriculum (`boards → classes → subjects → chapters → topics`) in a bounded server-side TTL cache (`60 min` TTL, 12 class entries max, ~150 KB total RAM) using an anonymous read-only Supabase client (never reading cookies/session inside cached scope, compliant with Next.js 16 caching rules). Run `student_profiles`, `student_progress`, `student_learning_events` (last 180 days, capped 500 rows), and `student_learning_goals` in a single `Promise.all()`. |
| **Client Profile & Path Computation** | `< 5 ms` on mid-range mobile (`< 2 ms` desktop) | Pre-index `progress` and `events` into `Map<conceptKey, ...>` once (`O(T + P + E)`) instead of nested `O(T × P)` scans. Memoize `UnifiedLearningProfile`, `SmartRevisionPlan`, and `PersonalisedLearningPath` with clean dependencies. |
| **First Meaningful Paint (`Today` Hub)** | `< 1.2 s` on 4G mobile | Render `Today` hub immediately from SSR + deterministic Layer 1 Coach (`0 ms` AI wait); hydrate optional Layer 2 Gemini coaching narrative asynchronously in the background without layout shift (fixed skeleton height). |
| **AI Coach Latency & Cost** | `0 ms` on cache hit / deterministic; `< 4 s` on fresh Gemini synthesis | Daily `(userId, istDate, language, profileFingerprint)` cache; compact structured JSON prompt (`~1,000` prompt tokens, `~400` output tokens); `gemini-2.5-flash` primary with `gemini-3.5-flash-lite` fallback; hard `10s` per-attempt timeout with seamless deterministic fallback. |
| **Client Bundle Growth** | `< +25 KB` gzipped JS on `/dashboard` | Zero heavy charting libraries (reuse lightweight accessible SVG/CSS visualizers already proven in Mika AI); lazy-load secondary hubs (`Revision Planner`, `Goals & Progress`, `Curriculum Explorer`) cleanly via tab mounting. |
