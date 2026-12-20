# Mika AI — Wave 2 Implementation Plan: Advanced Personalised Learning Intelligence

**Date:** 2026-12-20  
**Repository:** `D:\mika-ai`  
**Production Target:** `https://mikaai.in` (existing Vercel project `mika-ai-boy3`; no deployment without explicit approval)  
**Baseline:** Commit `28f55a0` (Wave 1 deployed and verified across 13 automated test suites)

---

## 1. Existing Architecture & Reusable Wave 1 Assets

Wave 2 extends Mika AI's existing architecture without rebuilding working flows:

| Existing Module | Current Capability | Wave 2 Reuse Strategy |
|---|---|---|
| `src/lib/db/progress.ts` & `app/api/progress/route.ts` | RLS-enforced `student_progress` read/write (`score`, `total_questions`, `xp`, `coins`, `completed_at`), streak & achievement computation | Primary server-side evidence source for Student Knowledge Profile, Mastery Classification, and Prerequisite Gap checks. |
| `src/lib/db/students.ts` & `src/lib/dashboard/serverData.ts` | SSR RLS-scoped loader (`student_profiles`, `student_progress`, `boards → classes → subjects → chapters → topics`) | Reuse verbatim for SSR dashboard hydration; zero duplicate DB queries. |
| `src/lib/dashboard/spacedRepetition.ts` | Expanding intervals (`1d → 3d → 7d → 14d → 30d`), Memory Strength (`0–100%`), `buildSpacedRevisionQueue()` | Reuse directly inside Knowledge Profile and Next Best Learning Activity ranker. |
| `src/lib/dashboard/learningTracker.ts` | Per-user `localStorage` state (`lastSession`, `inProgressByTopic`, `mistakeBank`, `reviewLogs`, `totalStudySeconds`) | Extend with `strategyStats` (helpful/unhelpful strategy feedback) and `confidenceCalibration` counters while keeping 100% backward compatibility with stored JSON. |
| `src/lib/ai/adaptiveTutor.ts` & `app/api/chat/route.ts` | 5-strategy adaptive tutor, step/board/history injection, misconception context, HMAC signed demo auth, deterministic fallback | Expand cleanly to all 9 teaching strategies, integrate student `preferredStrategies`, optional `studentReasoning`, prerequisite hints, and structured `misconceptionAnalysis`. |
| `src/lib/curriculum/ncertCatalog.ts` & `curriculumLookup.ts` | Verified CBSE/NCERT Classes 1–12 subject/chapter/topic metadata | Anchor every prerequisite link to real verified NCERT chapter slugs and curriculum progression. |
| `src/components/classroom/futuristic/FuturisticAskMika.tsx`, `FuturisticQuizPanel.tsx`, `WorkedExamplesAndPractice.tsx` | Adaptive Ask Mika panel, confidence-calibrated quiz review, guided practice lab (`easy`/`medium`/`hard`) | Enhance with strategy helpfulness feedback, optional reasoning capture, adaptive difficulty indicator, and clickable prerequisite refresher links. |
| `src/components/dashboard/DashboardCommandCenter.tsx`, `ContinueAndRecommendations.tsx`, `PracticeAndTestsSection.tsx` | 8-section student dashboard with Spaced Repetition Queue & Active Recall Mistakes Bank | Surface the 4-state Student Knowledge Profile, Prerequisite Gap alerts, learned Strategy Insights, and explainable Next Best Learning Activities. |

---

## 2. Required Changes & New Modules

### 2.1 New Intelligence Layer (`src/lib/intelligence/`)
1. **`src/lib/intelligence/prerequisiteGraph.ts`**
   - Curated, educationally grounded NCERT prerequisite map across Classes 1–12 (Mathematics, Science, Physics, Chemistry), linking exact verified chapter slugs (e.g., Class 8 Algebra ← Class 7 Variables, Integers/Negative Numbers, Fractions, Finding the Unknown; Class 10 Quadratic Equations ← Class 9 Polynomials, Class 10 Linear Equations; Class 12 Current Electricity ← Class 10 Electricity, Class 12 Electrostatic Potential; Class 12 Integrals ← Continuity & Differentiability, Class 11 Limits & Derivatives).
   - `resolvePrerequisitesForChapter()` and `detectPrerequisiteGaps()` identify unverified or weak foundational skills without fabricating relationships.
2. **`src/lib/intelligence/knowledgeProfile.ts`**
   - Builds an evidence-backed `StudentKnowledgeProfile` cleanly separating four states:
     - `attempted` (in-progress or ungraded interaction)
     - `completed_unverified` (completed with `< 70%` or unresolved high-confidence miss)
     - `demonstrated_understanding` (`>= 70%` verified check, or single `>= 90%` without spaced confirmation yet)
     - `mastered` (`>= 90%` verified accuracy + zero pending mistakes + no high-confidence misses + fresh memory `>= 70%` or confirmed spaced review `reviewCount >= 1`)
   - Aggregates concepts understood, concepts needing work, repeated mistakes, revision requirements, confidence calibration, learned helpful teaching strategies, and prerequisite gaps. Never fabricates data when evidence is absent.
3. **`src/lib/intelligence/adaptiveEngine.ts`**
   - **`evaluateAdaptiveAdjustment()`**: Transparent, deterministic rules adjusting classroom pacing (`scaffold` / `standard` / `challenge`), target practice difficulty (`easy` / `medium` / `hard`), repetition reduction, prerequisite check triggers, and preferred teaching strategy based on live step/quiz/mistake evidence.
   - **`analyzeStudentMistake()`**: Evidence-aware misconception analyzer distinguishing `likely_conceptual_misconception` vs `possible_careless_slip` vs `insufficient_evidence` (explicitly maintaining uncertainty and asking a diagnostic question when reasoning is absent — never inventing student reasoning!).
4. **`src/lib/intelligence/nextBestActivity.ts`**
   - Explainable recommendation engine ranking all 7 high-value actions:
     - `review_misconception`
     - `complete_prerequisite`
     - `revise_earlier_concept`
     - `practice_weak_area`
     - `take_mastery_assessment`
     - `attempt_harder_exercise`
     - `continue_next_concept`
   - Every recommendation includes a clear plain-language reason citing exact observed student evidence.

### 2.2 Extensions to Existing Modules
- **`src/lib/ai/adaptiveTutor.ts`**: Expand from 5 to 9 pedagogical strategies (`simple_explanation`, `step_by_step`, `real_life_story`, `visual_analogy`, `diagram_model`, `socratic_questioning`, `guided_practice`, `worked_example`, `conceptual_comparison`) while keeping 100% compatibility with Wave 1 aliases (`simpler_breakdown` → `step_by_step` / supported directly, `guided_check` → `socratic_questioning` / supported directly!). Prefer strategies proven helpful for the student unless already tried on the active step.
- **`app/api/chat/route.ts`**: Accept optional `studentReasoning`, `preferredStrategies`, and `prerequisiteHints`; run `analyzeStudentMistake()` server-side when `misconceptionContext` is provided; inject uncertainty-safe misconception analysis into the Gemini prompt and return structured `misconceptionAnalysis` alongside `strategyUsed`, `strategyLabel`, and `microCheck`.
- **`src/lib/dashboard/learningTracker.ts`**: Add `recordStrategyOutcome(userId, strategy, helpful)` and `recordConfidenceOutcome(userId, outcome)` safely inside the per-user device state.
- **Classroom UI (`chapters/[chapterSlug]/page.tsx`, `FuturisticAskMika.tsx`, `WorkedExamplesAndPractice.tsx`)**:
  - Add `"Helped ✓"` / `"Still unclear"` strategy feedback buttons on Mika replies.
  - Add optional reasoning input (`"Share your thinking (optional)"`) during misconception checks.
  - Surface live **Adaptive Mode** badge (`Scaffold` / `Standard` / `Challenge`) in `PracticeLab` (automatically prioritizing matching difficulty exercises and offering harder challenges when excelling or prerequisite refreshers when struggling).
  - Show clickable **Prerequisite Refresher** links when struggling (`>= 2` wrong attempts or `< 70%` quiz score).
- **Dashboard UI (`src/components/dashboard/KnowledgeIntelligenceCard.tsx`, `ContinueAndRecommendations.tsx`, `DashboardCommandCenter.tsx`)**:
  - Display the 4-state **Student Knowledge Profile** (`Mastered`, `Demonstrated`, `Needs Support`, `In Progress`), confidence calibration summary (honest empty state if 0 calibrated quizzes), top helpful teaching strategies (only shown when real student feedback exists), Prerequisite Gap cards with direct NCERT chapter links, and explainable **Next Best Learning Activities**.

---

## 3. Database Implications & Safety

- **Zero Production Schema Changes in Wave 2 Local Build:** Production `student_profiles` and `student_progress` tables and all Supabase RLS policies remain completely untouched.
- **Data Storage Split:**
  - Server-authoritative assessment history (`student_progress`) and enrollment (`student_profiles`) continue flowing through Supabase SSR + RLS.
  - Granular Wave 2 telemetry (`strategyStats`, `confidenceCalibration`, `mistakeBank`, `reviewLogs`) persists per-user in isolated device storage (`mika_learning_tracker_v1_<userId>`) with zero cross-student leakage.
  - A future owner-approved Supabase migration (`student_learning_intelligence` table with strict `auth.uid() = student_id` RLS) can promote device telemetry to multi-device cloud sync without changing any Wave 2 domain interfaces.

---

## 4. Testing Strategy & Risks

### Testing Strategy
- Create `tests/wave2-learning-intelligence.test.ts` testing:
  1. 4-state mastery classification (confirming lesson completion with `< 70%` or unverified state NEVER classifies as `mastered`).
  2. Adaptive engine rules (`challenge` on consecutive mastery, `scaffold` + prerequisite check on struggle, repeated mistake escalation).
  3. Misconception analyzer uncertainty rules (`insufficient_evidence` triggers diagnostic question instead of inventing reasoning; high-confidence/repeated trap classifies as `likely_conceptual_misconception`; isolated slip on strong learner classifies cautiously as `possible_careless_slip`).
  4. Prerequisite intelligence mapping (Class 8 Algebra → Class 7 Variables/Integers/Fractions/Equality; Class 10 Quadratics → Class 9 Polynomials; Class 12 Current Electricity → Class 10 Electricity; verified URL paths).
  5. Next Best Learning Activity explainability across all 7 action classes.
  6. 9-strategy adaptive tutor + `/api/chat` backward compatibility, preferred strategy ranking, and strict auth/demo security.
- Re-run all 13 existing test suites (`14/14` total), `npm run lint`, `npx tsc --noEmit`, `npm run build`, and local headless Chrome interactive QA (`desktop 1280×900` & `mobile 375×812`).

### Key Risks & Mitigations
| Risk | Mitigation |
|---|---|
| Breaking existing `/api/chat` callers or `tests/security.test.ts` | Keep all new `/api/chat` fields optional and retain Wave 1 strategy enum values cleanly. |
| Inventing student reasoning or false mastery | Enforce explicit `insufficient_evidence` state and strict `mastered` criteria; render honest empty states on 0-progress profiles. |
| Broken prerequisite URLs | Every mapped prerequisite references verified CBSE/NCERT chapter slugs and resolves cleanly through `/boards/cbse/classes/[n]/subjects/[slug]/chapters/[chapter]`. |

---

## 5. Implementation Milestones
- **M1:** Author `docs/WAVE2_IMPLEMENTATION_PLAN.md` (this document).
- **M2:** Implement `prerequisiteGraph.ts`, `knowledgeProfile.ts`, `adaptiveEngine.ts`, and `nextBestActivity.ts`.
- **M3:** Expand `adaptiveTutor.ts` (9 strategies + preferred strategy memory), `learningTracker.ts` (strategy & calibration tracking), and `app/api/chat/route.ts`.
- **M4:** Integrate Wave 2 intelligence into Classroom (`FuturisticAskMika`, `WorkedExamplesAndPractice`, chapter page) and Dashboard (`KnowledgeIntelligenceCard`, `ContinueAndRecommendations`, `DashboardCommandCenter`).
- **M5:** Write `tests/wave2-learning-intelligence.test.ts`, pass `lint`, `tsc`, `build`, all 14 test suites, and local Chrome visual QA. Update living docs (`MIKA_IMPLEMENTATION_LOG.md`, `MIKA_QA_REPORT.md`). Stop and await founder deployment approval.
