# Mika AI — Wave 4 Implementation Roadmap, Testing Strategy & Risk Register

**Document Status:** Phased Execution Blueprint (Planning Only — Awaiting Review & Go-Ahead)  
**Baseline:** Commit `bcfa0e9` (`main`) • Live at `https://mikaai.in`  
**Delivery Philosophy:** Small, independently verifiable milestones (`M0` → `M7`). Zero breaking changes to Waves 1–3. Strict separation between safe local engineering and owner-approved production database / deployment actions.

---

## 1. Phased Implementation Plan (Milestones M0–M7)

### Milestone 0 — Foundation Gate: Close Wave 2/3 Unverified Live Production Flows *(Mandatory Pre-Requisite)*
- **Objective:** Eliminate the 3 `NOT VERIFIED LIVE` items documented in `docs/releases/WAVE2_WAVE3_PRODUCTION_RELEASE.md` so Wave 4 is built on a 100% verified authenticated production baseline.
- **Scope:**
  1. Owner provisions (or provides secure one-time access to) a **dedicated synthetic QA student account** (never a real student account).
  2. Verify live sign-in at `https://mikaai.in/login` and session redirect to `/dashboard`.
  3. Verify live authenticated `/dashboard` rendering (Knowledge Profile, weighted Average Quiz Score, `CurriculumExplorerSection` mastery badges, class switcher) on desktop (`1280×900`) and mobile (`375×812`) with zero console errors or `5xx` responses.
  4. Verify live `POST /api/progress` write (`201`), duplicate idempotency (`200 duplicatePrevented: true`), reload persistence, and RLS ownership enforcement (confirm client-supplied foreign `student_id` is stripped/blocked), then clean up **only** the synthetic QA account's single test row.
- **Files Modified:** None (produces `docs/releases/WAVE2_WAVE3_AUTH_PRODUCTION_VERIFICATION.md`).
- **Owner Approval Needed:** Yes — QA test account creation / authorization for single synthetic test write.
- **Exit Gate:** All 3 previously unverified live production checks marked `VERIFIED PASS`.

---

### Milestone 1 — Student Calendar Hygiene, Unified Learning Profile & Progress Intelligence *(Pure Logic, Zero DB Changes)*
- **Objective:** Fix canonical-key and UTC date-boundary bugs, unify mastery/progress indexing in `O(T + P + E)`, and implement the `UnifiedLearningProfile` + `ProgressIntelligence` calculation engines.
- **Exact Files to Create / Modify:**
  - *Create* `src/lib/time/studentCalendar.ts` — timezone-aware date keys (`Asia/Kolkata` default), rolling 7/14/28-day windows, local midnight boundaries.
  - *Create* `src/lib/intelligence/unifiedProfile.ts` — `buildUnifiedLearningProfile()` wrapping `buildStudentKnowledgeProfile()`, computing chapter/subject mastery vs completion, strengths/weaknesses, misconception history, revision history, consistency score, confidence calibration trends, and deterministic `profileFingerprint`.
  - *Create* `src/lib/intelligence/progressIntelligence.ts` — score improvement trajectory (first vs latest attempt + rolling 14-day delta), revision effectiveness delta, active study-time aggregation by day/subject.
  - *Modify* `src/lib/db/progress.ts` — add optional `timeZone` parameter to `computeLearningStreak` and `computeBestLearningStreak` (defaulting backward-compatibly for existing tests, using `Asia/Kolkata` for dashboard callers).
  - *Modify* `src/lib/dashboard/analytics.ts` — fix `resolveContinueLearningTarget` (`line 529`) to require canonical `(class, subject, chapter, topic)` matching; add timezone support to `buildWeeklyActivity`/`buildMonthlyActivity`; pre-index `progress` in `buildSubjectAnalytics` for `O(T + P)` performance.
  - *Modify* `src/lib/dashboard/learningTracker.ts` — add daily/subject-bucketed `studySecondsByDay` and `studySecondsBySubject` with idle-pause tracking, plus backward-compatible migration from `v1` state.
- **Tests Required:** New `tests/wave4-unified-profile.test.ts` covering:
  - IST boundary edge case (12:30 AM IST vs 11:30 PM IST streak continuity).
  - Cross-subject/cross-chapter identical topic slug (`"introduction"`) collision prevention in `resolveContinueLearningTarget` and `uniqueTopicsStudied`.
  - Honest empty states (zero improvement fabricated when `< 2` attempts exist; zero synthetic accuracy).
  - Exact agreement between `UnifiedLearningProfile`, `classifyConceptMastery`, and `computeWeightedAssessmentAccuracy`.
- **Exit Gate:** All existing 15 suites + `wave4-unified-profile.test.ts` pass; `npm run lint` and `npx tsc --noEmit` pass cleanly.

---

### Milestone 2 — Smart Revision Planner & Unified Personalised Learning Path *(Pure Logic, Zero DB Changes)*
- **Objective:** Upgrade Wave 2 spaced repetition into a full Smart Revision Planner, expand NCERT prerequisite coverage, retire duplicate Wave 1 recommendations, and enforce mastered-topic suppression.
- **Exact Files to Create / Modify:**
  - *Modify* `src/lib/dashboard/spacedRepetition.ts` — fix ungraded row `memoryStrengthPct` (`null` instead of synthetic `80%`), add optional `timeZone` and `easeMultiplier` (`[0.75, 1.35]`), add `60`-day mastery maintenance bucket while keeping existing exported types and default behavior backward-compatible.
  - *Create* `src/lib/intelligence/revisionPlanner.ts` — `buildSmartRevisionPlan()` returning: `dailyQueue` (urgency-sorted & capped at `dailyRevisionCap`), `forgottenRiskItems` (`memoryStrengthPct < 45` or `daysOverdue >= 3`), `upcomingSchedule` (7-day & 14-day grouped calendar buckets), `completedTodayCount`, and `revisionEffectiveness`.
  - *Modify* `src/lib/intelligence/prerequisiteGraph.ts` — expand curated NCERT rules across Classes 1–12 (Primary Foundations, Biology, Social Science, English/Hindi core grammar, Computer Science) AND add a helper to ingest verified `learning_objectives.prerequisites` metadata when present.
  - *Create* `src/lib/intelligence/learningPath.ts` — unified `buildPersonalisedLearningPath()` superseding dual `buildMikaRecommendations` + `buildNextBestLearningActivities` with full canonical `conceptKey` deduplication, hard **mastered-topic suppression** (except due spaced reviews), explainable `whyRecommended` + `evidenceChips`, and realistic time estimates.
- **Tests Required:** New `tests/wave4-revision-and-path.test.ts` covering:
  - Adaptive ease multiplier expansion on clean `>= 90%` passes vs contraction/reset on `< 70%` or high-confidence trap.
  - Forgotten-concept detection thresholds (`memoryStrengthPct < 45` and `daysOverdue >= 3`).
  - Daily revision queue cap enforcement and composite urgency ordering.
  - Mastered-topic suppression (mastered non-due topic NEVER appears in next-concept or continue recommendations).
  - Cross-class/cross-subject canonical deduplication and prerequisite gap triggers.
- **Exit Gate:** All 17 automated test suites pass with zero regressions.

---

### Milestone 3 — Learning Goals Engine & Optional Additive Supabase Migration Prep *(Isolated DB Verification Only)*
- **Objective:** Build the structured Learning Goals & Milestones engine, author the minimal additive Wave 4 Supabase migration + rollback scripts, and validate them thoroughly in isolated PostgreSQL / PGlite (**zero production SQL execution**).
- **Exact Files to Create:**
  - *Create* `src/lib/intelligence/goalsEngine.ts` — evaluates `daily_topics`, `weekly_days`, `weekly_topics`, `chapter_mastery`, `subject_target`, and `personal_milestone` strictly against verified mastery/progress/event records (zero artificial XP-grinding).
  - *Create* `supabase/migrations/20261222_wave4_learning_journey.sql` — additive schema (`student_profiles.timezone`, `student_profiles.daily_revision_cap`, `student_learning_events`, `student_learning_goals`), composite indexes, `(select auth.uid())` RLS policies, Phase 2B least-privilege grants.
  - *Create* `supabase/migrations/20261222_wave4_learning_journey.rollback.sql` — non-destructive clean rollback.
- **Tests Required:**
  - New `tests/wave4-goals-engine.test.ts` (verifying ungraded completions cannot satisfy mastery goals, weekly/daily timezone rollups, milestone unlocking/locking accuracy).
  - Isolated PostgreSQL 17 / PGlite migration test verifying: apply → idempotent re-apply → RLS cross-student isolation (`student A` cannot read/write `student B` events or goals) → `anon` zero access → `authenticated` `TRUNCATE` rejected → clean rollback → zero damage to existing `student_profiles`/`student_progress` rows.
- **Owner Approval Gate:** Migration SQL stays local/staged until the owner explicitly approves production execution (just like Phase 2B and CBSE migrations).

---

### Milestone 4 — Cloud Sync APIs, Query Optimization & SSR Catalog Caching
- **Objective:** Deliver multi-device persistence APIs with graceful localStorage fallback, rate-limit `/api/dashboard/curriculum`, optimize `POST /api/progress`, and cache the public NCERT catalog on the server.
- **Exact Files to Create / Modify:**
  - *Create* `app/api/learning/events/route.ts` (`GET`, `POST` batch/single with `client_event_id` idempotency, strict Zod, rate limiting, graceful fallback if table not yet migrated).
  - *Create* `app/api/learning/goals/route.ts` (`GET`, `POST`, `PATCH`, `DELETE`, max 12 active goals, strict ownership).
  - *Create* `src/lib/dashboard/catalogCache.ts` — Next.js 16-safe server TTL cache (`60 min`) for public read-only `boards → classes → subjects → chapters → topics` using an anon/public query (zero cookies inside cached scope).
  - *Modify* `src/lib/dashboard/serverData.ts` — wire `catalogCache`, load recent `student_learning_events` (180d, limit 500) and `student_learning_goals` in parallel inside `Promise.all()` with graceful fallback if tables are absent.
  - *Modify* `app/api/dashboard/curriculum/route.ts` — add `checkRateLimit` (`60/min`) and use `catalogCache`.
  - *Modify* `app/api/progress/route.ts` — narrow duplicate-check query to `(student_id, class_id)` instead of fetching all rows for the student.
  - *Modify* classroom quiz/revision completion handlers (`src/components/classroom/*` or `learningTracker.ts` sync helper) — emit `quiz_attempt`, `spaced_review`, `mistake_recorded`, `mistake_resolved`, and `study_session` events cleanly to `/api/learning/events` with offline queue fallback.
- **Tests Required:** New `tests/wave4-learning-apis-security.test.ts` verifying:
  - `401` on all unauthenticated calls to `/api/learning/events`, `/api/learning/goals`, `/api/dashboard/curriculum`.
  - Rejection/stripping of spoofed `student_id`, oversized bodies (`413`), malformed payloads (`400`), and rate limit (`429`).
  - Idempotent batch sync deduplication via `client_event_id`.
  - Graceful local-mode fallback when migration tables are absent.
- **Exit Gate:** All API, security, and regression tests pass; dashboard SSR query latency verified `< 400 ms` locally.

---

### Milestone 5 — Proactive AI Study Coach Engine & API
- **Objective:** Build Mika's proactive AI Study Coach combining an instant `$0` deterministic planner with cached, grounded Gemini synthesis in English, Hindi, and Hinglish.
- **Exact Files to Create:**
  - *Create* `src/lib/coach/deterministicCoach.ts` — Today + 7-Day Study Plan builder, automatic missed-day rebalance, factual strength/weakness diagnosis, and EN/HI/Hinglish deterministic templates.
  - *Create* `src/lib/coach/coachPrompt.ts` — PII-free `CoachFactSheet` serializer, strict grounding prompt enforcing zero fabricated numbers and honest encouragement, Zod output schema.
  - *Create* `app/api/coach/route.ts` — authenticated `POST /api/coach` (`briefing` and `question` modes), per-user rate limits (`12/hr` briefing, `10/hr` Q&A), `(userId, istDate, language, profileFingerprint)` response cache, `generateStructuredGeminiJson` call with `10s` timeout and guaranteed Layer 1 deterministic fallback.
- **Tests Required:** New `tests/wave4-ai-study-coach.test.ts` covering:
  - Zero-PII verification (email/phone/last name never appear in generated Gemini prompt).
  - Honest zero-data beginner briefing (no fake mastery praise or invented accuracy).
  - Adaptive plan rebalance after missed days vs high-score acceleration.
  - Cache hit avoids duplicate Gemini calls on identical fingerprint.
  - Deterministic fallback triggers cleanly on simulated Gemini timeout / 503 / malformed JSON.
  - English, Hindi (Devanagari), and Hinglish response validation.
- **Exit Gate:** All coach unit + API security tests pass with `$0` uncached leakage.

---

### Milestone 6 — Student Dashboard 2.0 UI Integration
- **Objective:** Upgrade `src/components/dashboard/` into the calm, futuristic 5-Hub Student Dashboard 2.0 answering all 7 core student questions cleanly on desktop, tablet, and mobile.
- **Exact Files to Create / Modify:**
  - *Modify* `src/components/dashboard/DashboardCommandCenter.tsx` — consolidate 8 tabs into 5 clean hubs (`Today`, `Path & Syllabus`, `Revision Planner`, `Goals & Progress`, `Profile & Settings`), wire `UnifiedLearningProfile`, `SmartRevisionPlan`, `PersonalisedLearningPath`, `GoalsEngine`, and `Coach`, fix canonical `uniqueTopicsStudied` and IST `todayKey`.
  - *Create* `src/components/dashboard/TodayCommandHub.tsx` — unified above-the-fold view answering all 7 questions (Coach Briefing + Primary Action, Daily Revision Queue, Strengths vs Struggling, Active Goals, Recent Activity).
  - *Create* `src/components/dashboard/StudyCoachCard.tsx` — proactive daily briefing card, EN/HI/Hinglish switcher, collapsible 7-day study plan preview, and interactive "Ask Coach" planning drawer.
  - *Create* `src/components/dashboard/SmartRevisionPlannerSection.tsx` — Today's Daily Revision Queue, Forgotten-Concept Alerts, 7/14-Day Revision Calendar, Revision Effectiveness readout, and integrated Mistakes Bank.
  - *Create* `src/components/dashboard/GoalsAndProgressSection.tsx` — Daily/Weekly/Chapter/Subject Goal creator & tracker, Personal Mastery Milestones, Score Improvement Trajectory chart, Active Study Time chart, Confidence Calibration Trend, and IST 28-Day Consistency Heatmap.
  - *Modify* `src/components/dashboard/WelcomeCommandHero.tsx` — streamline into compact command header emphasizing Goal attainment, Consistency, and Cloud Sync status (demoting raw XP/coins).
  - *Modify* `src/components/dashboard/CurriculumExplorerSection.tsx` — add Chapter Mastery % bar alongside Completion % and 1-click "Set Chapter Goal" button.
  - *Modify* `src/components/dashboard/ProfileSettingsPanel.tsx` — add Timezone selector (`Asia/Kolkata` default), Daily Revision Cap (`2–8`), and Cloud Sync status readout.
- **Browser QA Required:** Headless Chrome CDP verification across `1440×900`, `1280×900`, `768×1024`, and `375×812` verifying zero horizontal overflow, clean accessibility contrast, all 5 hubs, empty-state honesty, active-student scenarios, EN/HI/Hinglish switching, and zero console/network errors.

---

### Milestone 7 — Independent Acceptance Audit, Security Sign-Off & Owner-Gated Release
- **Objective:** Full end-to-end verification before any production DB migration or Vercel deployment.
- **Required Gates:**
  1. `npm run lint` (`0` errors, `0` warnings)
  2. `npx tsc --noEmit` (`0` errors)
  3. Complete automated test suite (all existing 15 suites + 5 new Wave 4 suites = `20/20` PASS)
  4. `npm run build` (`0` errors)
  5. Desktop (`1280px`, `1440px`), Tablet (`768px`), and Mobile (`375px`) Chrome QA with screenshot review
  6. Independent Security & RLS Review (`docs/reviews/WAVE4_ACCEPTANCE_REVIEW.md`) confirming zero privilege regressions, zero billing activation (`BILLING_ENABLED=false`), and verified rollback scripts
  7. **Owner Explicit Approval** before: (a) applying `20261222_wave4_learning_journey.sql` to production Supabase (after fresh backup check), (b) committing & pushing to `main`, and (c) verifying live authenticated production on `https://mikaai.in`.

---

## 2. Comprehensive Testing Strategy

| Test Layer | Scope & Key Assertions | Execution Frequency |
|---|---|---|
| **1. Unit & Domain Invariant Tests** (`tests/wave4-*.test.ts`) | Mastery contract consistency (`classifyConceptMastery`), weighted accuracy, IST calendar boundaries, adaptive spaced intervals, forgotten-concept thresholds, mastered-topic suppression, canonical concept identity, goal attainment rules, deterministic coach rebalancing. | Every milestone (M1–M7) |
| **2. Adversarial Edge-Case Tests** | Cross-subject duplicate topic slugs (`"introduction"`), ungraded `0`-question completions trying to unlock mastery/goals, single `100%` quiz with `reviewCount=0` trying to claim `mastered`, student missing 10 straight days (no 50-item guilt pileup), negative/overflow scores, empty new student (`0` rows), IST midnight crossover (`23:55 IST` → `00:05 IST`). | M1, M2, M3, M5, M7 |
| **3. API Security & Contract Tests** | Unauthenticated `401` on every private endpoint; strict Zod rejection (`400`) on extra/invalid fields; body-size cap (`413`); rate-limit (`429`); client `student_id` spoofing stripped/blocked; PII redaction before Gemini prompts; graceful fallback when Gemini fails or new tables are absent. | M4, M5, M7 |
| **4. Isolated Postgres / RLS Tests** | Apply `20261222_wave4_learning_journey.sql` on local PG17 / PGlite; verify idempotent re-run; prove `anon` has 0 access, `authenticated` cannot `TRUNCATE`, User A cannot `SELECT`/`INSERT`/`UPDATE`/`DELETE` User B rows; prove clean rollback leaves existing `student_profiles` and `student_progress` intact. | M3, M7 |
| **5. Visual & Responsive Browser QA** | Chrome CDP across `1440×900`, `1280×900`, `768×1024`, `375×812` testing all 5 Dashboard 2.0 hubs, Coach EN/HI/Hinglish toggle, Revision Planner queue + Mistakes Bank, Goal creation, and Classroom → Progress → Dashboard round-trip with `0` console/page errors and `0px` horizontal overflow. | M0 (live prod), M6, M7 |
| **6. Live Post-Deploy Acceptance** | Verify `https://mikaai.in` homepage, authenticated QA login, Dashboard 2.0 SSR latency, cloud event/goal sync, Coach briefing, classroom regression check, and Vercel runtime error log scan (`0` errors). | Post-M7 (owner-approved) |

---

## 3. Dependencies, Risks & Mitigations

| Risk / Dependency | Severity | Likelihood | Mitigation Strategy |
|---|---|---|---|
| **R1. Unverified Live Authenticated Baseline (Milestone 0 Blocker)** | **High** | Known Gap | Gate Wave 4 production rollout behind M0 live verification using a dedicated synthetic QA student account; never write to real student rows. |
| **R2. Mastery Calculation Drift Across Dashboard 2.0 & Coach** | **High** | Medium | Enforce single-source imports (`classifyConceptMastery`, `computeWeightedAssessmentAccuracy`, `resolveReviewLogForTopic`) and write cross-component parity tests asserting identical badges/numbers across `Today`, `Curriculum Explorer`, `Revision Planner`, and `Coach`. |
| **R3. Gemini Cost / Quota Spikes on Dashboard Loads** | **High** | Medium | Deterministic-first coaching renders `Today` with **0 LLM calls**. Gemini Layer 2 runs ONLY when `(userId, istDate, language, profileFingerprint)` changes or student submits an explicit question, bounded by strict per-user rate limits (`12/hr` briefing, `10/hr` Q&A) and `~1,400` total tokens/call. |
| **R4. Production Migration Timing Dependency** | **Medium** | High | Decouple M1–M2 & UI from DB migration via clean graceful fallback (`localStorage` v2 works seamlessly until M3 SQL is owner-approved and applied; idempotent `client_event_id` sync automatically backfills browser history to Supabase once enabled). |
| **R5. In-Memory Rate Limit Reset on Vercel Cold Starts** | **Medium** | Medium | Pair `checkRateLimit` with DB/fingerprint deduplication (for `POST /api/coach` briefings) and max-row caps (max `12` active goals per student, max `25` events per sync batch) so cold starts cannot cause unbounded DB or Gemini abuse. |
| **R6. Next.js 16.3.1 Caching / `reactCompiler` Regression** | **Medium** | Low | Do NOT toggle experimental `cacheComponents: true` globally during Wave 4 without a dedicated spike; keep public catalog caching strictly isolated to cookie-free server reads (`catalogCache.ts`), and verify `npm run build` (`--webpack`) cleanly at every milestone. |
| **R7. Student Privacy / PII Leakage to External AI** | **High** | Low | Enforce explicit allowlist serialization in `coachPrompt.ts` (first name max 40 chars + class + topic/score stats ONLY) and cover with automated unit test asserting email/phone/UUID never appear in prompt output. |
| **R8. Overwhelming Students with Overdue Revisions** | **Medium** | Medium | Cap Daily Revision Queue (`default 4`) and automatically rebalance missed days in the 7-day planner so returning students see an achievable 10-minute restart rather than an intimidating wall of red badges. |

---

## 4. Cost & Infrastructure Summary

| Resource | Current Baseline | Wave 4 Expected Delta | Notes |
|---|---|---|---|
| **Vercel Hosting (`mika-ai-boy3`)** | Hobby (`$0/mo`) | **`$0/mo` delta** | Slight reduction in serverless compute per `/dashboard` load due to cached public catalog queries; 3 lightweight new API routes stay comfortably within function limits. |
| **Supabase Database (`ppytyvmaswvvhsxtpwqd`)** | Free (`$0/mo`, `500 MB` limit) | **`$0/mo` delta** | Two compact additive tables (`student_learning_events`, `student_learning_goals`); ~1–2 KB/student/week supports thousands of active learners on Free tier. Add optional 365-day archival policy when scaling beyond Free tier. |
| **Google Gemini API** | Existing API key (`gemini-2.5-flash` + `3.5-flash-lite`) | **Near-`$0` marginal** | Deterministic-first planner eliminates ~90% of unnecessary LLM calls. Daily fingerprint-cached briefing + rate-limited Q&A keeps usage under ~1–2 small Flash calls per active student/day. |
| **External Paid SaaS (Redis, APM, Billing)** | None (`$0/mo`, `BILLING_ENABLED=false`) | **`$0/mo` delta** | Zero paid third-party subscriptions required for Wave 4 launch. |

---

## 5. Recommended Next Decisions for Owner Approval

Before starting implementation, please confirm:
1. **Milestone 0 QA Account:** Should we proceed with Milestone 0 first using a dedicated synthetic QA student account (created/provided by you in Supabase Auth) so we verify live login, `/dashboard`, and `/api/progress` on `https://mikaai.in` before writing Wave 4 code?
2. **Persistence Track Confirmation:** Do you approve the two-phase database strategy — building Milestones 1–2 with zero DB changes first, and preparing the minimal 2-table additive migration (`student_learning_events` + `student_learning_goals` + `student_profiles.timezone`) in Milestone 3 for your separate approval before any production SQL is run?
3. **Scope Confirmation:** Proceed sequentially starting with **Milestone 0 → Milestone 1 → Milestone 2** upon your go-ahead?
