# Mika AI — Milestone 0: Production Authenticated Student Verification Report

**Test Date:** 2026-12-21 (`13:23–13:39 UTC` / `18:53–19:09 IST`)  
**Production URL:** `https://mikaai.in` (canonical apex; `https://www.mikaai.in/` → `308` → `https://mikaai.in/`)  
**Vercel Production Project:** `mika-ai-boy3` (`prj_OcA9OUPbYt49UO91qAdfuEaAPpJQ`)  
**Active Production Deployment ID:** `dpl_23y7VBjhuDpjmXTFKRXiPWeyiqCv` (`READY`, Git commit `bcfa0e9c05c9e118e6e57b5007b329f0ccce0802` — Wave 2 & Wave 3 release)  
**Supabase Production Project:** `ppytyvmaswvvhsxtpwqd` (`ap-south-1`, `ACTIVE_HEALTHY`, PostgreSQL `17.6.1.141`)  
**Owner-Approved Synthetic QA Accounts Used:** `qa-student-1@mikaai.in` and `qa-student-2@mikaai.in` (isolated synthetic accounts; zero real student or owner accounts touched)  
**Strict Safety Compliance:** Zero migrations applied • Zero schema changes • Zero commits/pushes/deploys • Zero real student accounts or data modified (`unchanged_real_profiles = 2`, `unchanged_real_progress_rows = 4`) • Zero secrets exposed • `BILLING_ENABLED=false` untouched.

---

## 1. Executive Summary & Status Table

| Area | Status | Evidence |
|---|---|---|
| **Production health** | **PASS** | Deployment `dpl_23y7VBjhuDpjmXTFKRXiPWeyiqCv` is `READY` with `0` Vercel runtime errors over the last 24h (and `0` after full E2E QA). `GET https://mikaai.in/api/health` returned `200 OK` (`supabasePublic: true`, `supabaseAdmin: true`, `geminiServer: true`, `databaseRead: true`). Supabase `ppytyvmaswvvhsxtpwqd` is `ACTIVE_HEALTHY` (PG `17.6.1.141`). `www.mikaai.in` redirects `308` → `https://mikaai.in/`. |
| **Student login** | **PASS** | Verified live in headless Chrome on `https://mikaai.in/login` with owner-approved synthetic account `qa-student-1@mikaai.in`: unauthenticated `/dashboard` redirected `307 → /login?redirect=%2Fdashboard`; email/password login succeeded; `on_auth_user_created_student_profile` trigger auto-provisioned `student_profiles`; browser Sign Out redirected to `/login`, blocked subsequent `/dashboard`, and revoked the pre-logout JWT server-side (`401`); re-login succeeded cleanly. |
| **Session persistence** | **PASS** | Hard reload (`Page.reload({ ignoreCache: true })`) on `https://mikaai.in/dashboard` kept `qa-student-1@mikaai.in` authenticated with `Profile & Settings` and live dashboard data rendered cleanly (`persistedAfterReload: true`). |
| **Dashboard** | **PASS (with Hydration Defect #418 Noted)** | Authenticated `/dashboard` rendered all core sections cleanly (`Welcome back, QA StudentOne`, Daily Goal ring, Continue Learning, Next Best Learning Activities, Student Knowledge Profile, Weighted Analytics; `0px` overflow, `0` failed requests, `0` `console.error`). **Defect identified:** Every authenticated `/dashboard` hydration emitted `Minified React error #418` (`text` mismatch) caused by `toLocaleDateString("en-IN", ...)` without an explicit `timeZone` in `WelcomeCommandHero.tsx` & `ContinueAndRecommendations.tsx` (UTC on Vercel `iad1` SSR vs IST in browser). |
| **Curriculum Explorer** | **PASS** | Authenticated `My Curriculum` tab rendered `Class 6: 9 subjects • 70 chapters • 336 topics` cleanly (`0px` overflow, visually verified in `m0-auth-curriculum-1280.png`); live `GET /api/dashboard/curriculum?classNumber=10` returned `200 OK` (`10` subjects); navigating to live Class 10 English chapter (`/boards/cbse/classes/10/subjects/english/chapters/a-letter-to-god-first-flight-1`) loaded Mika Classroom & Topics (`0px` overflow). |
| **Progress retrieval** | **PASS** | Authenticated `GET https://mikaai.in/api/progress` returned `200 OK` both before and after synthetic write, scoped strictly to `qa-student-1`'s records. |
| **Progress persistence** | **PASS** | Authenticated `POST https://mikaai.in/api/progress` wrote `[M0 SYNTHETIC QA] Ohm's Law Persistence Check` (`score: 4/5` → improved repeat `5/5`, returning `200 duplicatePrevented: true, xpAwarded: 0`); after hard reload, `GET /api/progress` persisted `id: e0d9e711-017e-403e-aec2-6f3856c5269f` (`5/5`), and Dashboard UI updated to `1/1 today — Goal achieved today!`, `1 day streak`, and `100%` (visually verified in `m0-auth-dashboard-after-progress-1280.png`). Pre-existing `4` real progress rows and `2` real profiles verified 100% unchanged. |
| **RLS isolation** | **PASS** | Verified live across **both** anonymous/unauthenticated gates AND **two live authenticated synthetic QA students** (`qa-student-1` vs `qa-student-2`): (a) Unauthenticated private APIs all return `401`; (b) Direct PostgREST `anon` requests to `student_profiles` & `student_progress` return `401`; (c) `GET /api/progress` with `qa-student-1` returns `1` row, while `qa-student-2` returns `0` rows (sees neither QA1 nor real students); (d) Direct PostgREST attacks by `qa-student-2` targeting `qa-student-1`'s row (`e0d9e711-017e-403e-aec2-6f3856c5269f`) yielded `SELECT = 0`, `PATCH = 0`, `DELETE = 0`, `INSERT spoof = 403`; (e) `qa-student-2` saw only its own `1` `student_profiles` row; (f) `qa-student-1`'s row remained intact (`score: 5`). |
| **Mobile QA** | **PASS** | Live headless Chrome CDP at `375×812` verified `0px` horizontal overflow across `https://mikaai.in/`, `https://mikaai.in/login`, and **authenticated `https://mikaai.in/dashboard`** (visually verified in `m0-auth-dashboard-375.png`: greeting, streak, goal ring `1/1 today`, Continue Learning CTA, and nav pills render cleanly). |
| **Wave 4 compatibility** | **PASS** | Audited local Wave 4 code against actual live schema (`student_profiles`: 9 columns; `student_progress`: 12 columns; `student_learning_events` & `student_learning_goals` absent). All Wave 4 APIs and `serverData.ts` degrade gracefully to `local_only` without runtime errors; `/api/coach` needs zero DB changes; staged `20261222` migration aligns cleanly with `auth.users(id)` `uuid` and Phase 2B least-privilege grants. Three small pre-deploy polish items documented in Section 6. |

---

## 2. Phase 1 — Production Environment, Schema & Migration Inspection

### 2.1 Live HTTP & Auth Gate Matrix (`https://mikaai.in`)

| Method | Endpoint | Auth Context | HTTP Status | Observed Result |
|---|---|---|---|---|
| `GET` | `https://www.mikaai.in/` | Public | `308` | `Location: https://mikaai.in/` |
| `GET` | `https://mikaai.in/` | Public | `200` | Homepage OK (`0px` overflow desktop/mobile) |
| `GET` | `https://mikaai.in/api/health` | Public | `200` | `status: "ok"`, all 4 checks `true` |
| `GET` | `https://mikaai.in/login` | Public | `200` | Email/password & Google OAuth card OK |
| `GET` | `https://mikaai.in/dashboard` | Unauthenticated | `307` | `Location: /login?redirect=%2Fdashboard` |
| `GET` | `https://mikaai.in/api/progress` | Unauthenticated | `401` | Blocked server-side |
| `POST` | `https://mikaai.in/api/progress` | Unauthenticated | `401` | Blocked server-side |
| `GET` | `https://mikaai.in/api/dashboard/curriculum?classNumber=10` | Unauthenticated | `401` | Blocked server-side |
| `GET` | `https://mikaai.in/api/billing/subscription` | Unauthenticated | `401` | Blocked server-side (`BILLING_ENABLED=false`) |
| `POST` | `https://mikaai.in/api/chat` | Unauthenticated | `401` | Blocked server-side |
| `GET` | `https://mikaai.in/api/progress` | Pre-logout revoked QA1 JWT | `401` | Server-side global sign-out revocation verified |
| `GET` | `https://mikaai.in/api/progress` | Active QA1 session / JWT | `200` | Returns only QA1's `1` synthetic row |
| `POST` | `https://mikaai.in/api/progress` | Active QA1 session | `201` / `200` | Created synthetic row, then idempotent best-score update (`duplicatePrevented: true`, `xpAwarded: 0`) |
| `GET` | `https://mikaai.in/api/dashboard/curriculum?classNumber=10` | Active QA1 session | `200` | Returns `10` verified Class 10 CBSE subjects |
| `GET` | `https://mikaai.in/api/progress` | Active QA2 JWT | `200` | Returns `0` rows (strict cross-account isolation) |

### 2.2 Supabase Production Migration History & Advisors (`ppytyvmaswvvhsxtpwqd`)
- **Applied Migrations (`list_migrations`):**
  1. `20261213170031` — `phase2_security_and_integrity`
  2. `20261213170300` — `phase2_lesson_compatibility_normalization`
  3. `20261215171245` — `phase2_least_privilege_hardening`
  4. `20261215171407` — `cbse_curriculum_hierarchy_and_objectives`
- **Signup Trigger:** `on_auth_user_created_student_profile` on `auth.users` → `handle_new_student_user()` (`SECURITY DEFINER`, `search_path=public`) — verified working live (auto-created `student_profiles` rows for both QA accounts).
- **Security Advisor:** `0` CRITICAL/ERROR; `1` WARN (`auth_leaked_password_protection` disabled in Supabase Auth settings — owner dashboard setting); `14` expected INFO notices on internal RLS-locked backup/log tables.
- **Performance Advisor:** `0` ERROR/WARN (`7` INFO unused indexes due to low initial row count).
- **Vercel Runtime Errors (1h & 24h windows):** `0`.

---

## 3. Phases 2, 3 & 4 — Live Authenticated Student E2E Evidence

### 3.1 Authentication & Session Lifecycle (Phase 2)
- Unauthenticated `https://mikaai.in/dashboard` redirected to `https://mikaai.in/login?redirect=%2Fdashboard`.
- Browser email/password sign-in as `qa-student-1@mikaai.in` succeeded cleanly (initial routing sent new browser without `localStorage.mika_learning_preferences` to `/onboarding`; navigating to `/dashboard` loaded directly).
- Hard page reload (`ignoreCache: true`) persisted the authenticated session on `/dashboard`.
- Clicking `Profile & Settings` → `Sign Out` redirected to `https://mikaai.in/login`, caused subsequent `/dashboard` requests to redirect to `/login`, and invalidated the pre-logout JWT server-side (`401`).
- Re-login restored the authenticated session cleanly.

### 3.2 Authenticated Dashboard, Curriculum Explorer & Mobile QA (Phase 3)
- **Desktop (`1280×900`):** `overflowPx: 0`, `consoleErrors: []`, `failedRequests: []`. Visually inspected `m0-auth-dashboard-1280.png`, `m0-auth-curriculum-1280.png`, and `m0-auth-dashboard-after-progress-1280.png`.
- **Curriculum Explorer:** Displayed `Class 6: 9 subjects • 70 chapters • 336 topics`, Class 1–12 selector pills, search box, and expandable subjects; authenticated `GET /api/dashboard/curriculum?classNumber=10` returned `200 OK` (`10` subjects); navigating to live Class 10 English chapter (`a-letter-to-god-first-flight-1`) rendered Mika Classroom & Topics (`overflowPx: 0`).
- **Mobile (`375×812`):** Authenticated `/dashboard` visually inspected in `m0-auth-dashboard-375.png` (`overflowPx: 0`, readable layout, Daily Goal ring `1/1 today`, Continue Learning CTA).

### 3.3 Live Progress Persistence & Production Data Integrity (Phase 4)
- Isolated synthetic topic: `topic_id = "m0-synthetic-qa-check"`, `lesson_title = "[M0 SYNTHETIC QA] Ohm's Law Persistence Check"`.
- First submission persisted row `e0d9e711-017e-403e-aec2-6f3856c5269f`; repeat submission improved score `4/5 → 5/5` with `duplicatePrevented: true`, `xpAwarded: 0`, `coinsAwarded: 0`.
- After hard reload, `GET /api/progress` returned the persisted `5/5` row and Dashboard UI reflected `1/1 today`, `1 day streak`, `100%`, and the synthetic topic title.
- **Post-Test Database Integrity Audit (Read-Only Aggregate Query):**
  - `total_auth_users = 4` (`2` pre-existing real users + `2` approved QA users)
  - `unchanged_real_profiles = 2` (exact baseline)
  - `unchanged_real_progress_rows = 4` (exact baseline)
  - `synthetic_qa_progress_rows = 1` (retained on `qa-student-1@mikaai.in` per safety rule; not deleted without explicit cleanup approval)

---

## 4. Phase 5 — Live Two-Student RLS & Cross-Account Isolation Results

| Attack / Isolation Test | Actor | Target | Live Observed Result | Verdict |
|---|---|---|---|---|
| Direct PostgREST `SELECT student_profiles` | `anon` JWT | All rows | HTTP `401` (`0` rows) | **PASS** |
| Direct PostgREST `SELECT student_progress` | `anon` JWT | All rows | HTTP `401` (`0` rows) | **PASS** |
| Direct PostgREST `SELECT boards`, `classes` | `anon` JWT | Public catalog | HTTP `200` (read-only) | **PASS** |
| `GET /api/progress` | `qa-student-1` JWT | Own records | HTTP `200`, `1` row (own only) | **PASS** |
| `GET /api/progress` | `qa-student-2` JWT | Own records | HTTP `200`, `0` rows (neither QA1 nor real rows visible) | **PASS** |
| Direct PostgREST `SELECT student_progress?id=eq.<qa1RowId>` | `qa-student-2` JWT | QA1's row | `0` rows returned | **PASS** |
| Direct PostgREST `PATCH student_progress?id=eq.<qa1RowId>` (`score=0`) | `qa-student-2` JWT | QA1's row | `0` rows updated; QA1 score stayed `5` | **PASS** |
| Direct PostgREST `DELETE student_progress?id=eq.<qa1RowId>` | `qa-student-2` JWT | QA1's row | `0` rows deleted; QA1 row stayed intact | **PASS** |
| Direct PostgREST `POST student_progress` (`student_id = qa1.id`) | `qa-student-2` JWT | Spoof QA1 | HTTP `403` (RLS `WITH CHECK` blocked) | **PASS** |
| Direct PostgREST `SELECT student_profiles` | `qa-student-2` JWT | All profiles | `1` row (`id === qa2.id` only) | **PASS** |
| Live `BEGIN READ ONLY` Postgres RLS check | Non-owner UUID | All rows | `0` of `4` profiles, `0` of `5` progress visible | **PASS** |

---

## 5. Issues & Behavioral Findings Uncovered

1. **Defect #1 — React Error `#418` SSR Text Hydration Mismatch on `/dashboard` (Medium, Non-Fatal, Easy Fix):**
   - **Evidence:** Live Chrome CDP captured `Minified React error #418 (args[]=text)` on each authenticated `/dashboard` SSR load (`0` visual breakage and `0` failed requests, as React recovers by client re-rendering the mismatched text node).
   - **Root Cause:** `WelcomeCommandHero.tsx` (`new Date().toLocaleDateString("en-IN", ...)`) and `ContinueAndRecommendations.tsx` (`new Date(lastActivityAt).toLocaleDateString("en-IN", { hour: "2-digit", minute: "2-digit" })`) omit an explicit `timeZone` option. Vercel (`iad1`) renders SSR in `UTC`, while Indian browsers render in `Asia/Kolkata` (`UTC+5:30`), producing different timestamp strings during hydration.
   - **Required Fix Before Wave 4 Release:** Pass explicit `timeZone` (default `"Asia/Kolkata"`) to all `toLocaleDateString` calls in Dashboard components (Wave 4 already passes `timeZone` into `WelcomeCommandHero.tsx`).
2. **Observation #2 — Returning User on New Device Routed to `/onboarding`:**
   - `LoginCard.tsx` checks `localStorage.getItem("mika_learning_preferences")` to decide between `/dashboard` and `/onboarding`; users signing in on a fresh device (even with an existing `student_profiles` row) land on `/onboarding` first rather than directly on `/dashboard`. Non-blocking, but worth refining in a future auth polish pass.
3. **Observation #3 — Supabase Security Advisor `WARN`:**
   - `auth_leaked_password_protection` is disabled in Supabase Auth settings (owner dashboard configuration).

---

## 6. Phase 6 — Wave 4 Compatibility Summary (Live Schema Verified)

| Wave 4 Capability | Operates Without `20261222` Migration? | Requires `20261222` Migration? | Notes |
|---|---|---|---|
| Dashboard 2.0 UI, Unified Profile, Smart Revision Planner, Learning Path, Goals Engine | **Yes** (`local_only` mode) | Cross-device persistence only | `serverData.ts` isolates optional `timezone`/`daily_revision_cap` query and handles missing `student_learning_events` / `student_learning_goals` cleanly. |
| `POST /api/coach` (Proactive AI Study Coach) | **Yes (100%)** | **No** | Zero dependency on new tables or columns. |
| `/api/learning/events` & `/api/learning/goals` | **Safe fallback (`200`/`202` `local_only`)** | **Yes** for Supabase persistence | Handles Postgres `42P01` & PostgREST `PGRST205` without `500` errors. |
| `20261222_wave4_learning_journey.sql` | N/A | Additive migration | Matches live `student_profiles.id` (`uuid`), preserves `student_progress` (`text` `student_id`) & `handle_new_student_user()` trigger, preserves Phase 2B grants. |

**Two Small Wave 4 Pre-Deploy Polish Items (Alongside Fixing `#418`):**
1. Fix explicit `timeZone` on `toLocaleDateString` in `WelcomeCommandHero.tsx` (and `ContinueAndRecommendations.tsx`) so authenticated `/dashboard` produces **`0` React `#418` hydration exceptions**.
2. Gate `flushPendingLearningEvents()` in `DashboardCommandCenter.tsx:148` with `if (initialData.cloudSyncStatus === "synced")` so pre-migration `local_only` loads skip an unnecessary `202` POST.

---

## 7. FINAL DECISION

**`CONDITIONAL PASS — Specific issues must be resolved first.`**

**Summary:** Every Milestone 0 production security, authentication, session persistence, logout/revocation, Curriculum Explorer, live progress persistence, live two-student cross-account RLS isolation, mobile `375px` layout, and Wave 4 schema compatibility check **PASSED** on `https://mikaai.in` with zero real student data affected and `0` Vercel runtime errors. The **sole condition** before releasing Wave 4 is resolving the non-fatal **React `#418` SSR timezone hydration mismatch** discovered on live authenticated `/dashboard` loads (a clean 2-file fix adding explicit `timeZone` to `toLocaleDateString`), plus optionally gating the pre-migration `flushPendingLearningEvents` call. **The production Supabase database and Vercel environment are verified healthy and ready for Wave 4 migration review.**
