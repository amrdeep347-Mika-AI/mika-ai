# Mika AI — Milestone 0 Remediation Report

**Date:** 2026-12-21  
**Scope:** Local remediation of the live production findings discovered during Milestone 0 verification on `https://mikaai.in`  
**Strict Compliance:** Zero production SQL • Zero database migrations • Zero production writes • Zero commits/pushes • Zero deployments • Synthetic QA accounts & test progress untouched • `BILLING_ENABLED=false` preserved.

---

## 1. Remediated Findings & Exact Files Changed

### Finding 1 — React Hydration Error `#418` (SSR Text Mismatch Under UTC vs `Asia/Kolkata`)
- **Root Cause Identified:** Four Dashboard components invoked `.toLocaleDateString("en-IN", ...)` without an explicit `timeZone` (and `WelcomeCommandHero` instantiated a fresh `new Date()` independently during server render and browser hydration). On Vercel (`iad1`, `UTC`), SSR formatted timestamps in UTC while Indian browsers hydrated in `Asia/Kolkata` (`UTC+5:30`), causing React error `#418` on every authenticated `/dashboard` load.
- **Solution Implemented (Zero `suppressHydrationWarning` Workarounds):**
  - Added deterministic `Intl.DateTimeFormat.formatToParts` formatters in `src/lib/time/studentCalendar.ts` (`formatStudentFullDate`, `formatStudentDateTime`, `formatStudentShortDayMonth`, `formatStudentDayMonthYear`), explicitly defaulting to `Asia/Kolkata` and normalizing spacing/dayPeriod so Node.js ICU and Chromium ICU emit identical text byte-for-byte.
  - Added `serverRenderedAtIso` in `src/lib/dashboard/serverData.ts` so server SSR and initial browser hydration share one anchored reference instant (avoiding midnight crossover drift) and deferred reading `localStorage` timezone/cap overrides until post-hydration mount (`hasHydratedDeviceState`).
  - Updated all 4 Dashboard date-rendering surfaces:
    - `src/components/dashboard/WelcomeCommandHero.tsx`
    - `src/components/dashboard/ContinueAndRecommendations.tsx`
    - `src/components/dashboard/RecentActivityFeed.tsx`
    - `src/components/dashboard/PracticeAndTestsSection.tsx`
    - `src/components/dashboard/TodayCommandHub.tsx` (threads `timeZone={profile.timeZone}` to `RecentActivityFeed`)

### Finding 2 — Cloud Sync Initialization Gating (`local_only` Mode)
- **Root Cause Identified:** `DashboardCommandCenter.tsx` unconditionally invoked `flushPendingLearningEvents(initialData.user.id)` on mount even when `initialData.cloudSyncStatus === "local_only"`, sending an unnecessary `202` POST to `/api/learning/events` before the Wave 4 migration is applied.
- **Solution Implemented:**
  - Updated `src/components/dashboard/DashboardCommandCenter.tsx` to gate `flushPendingLearningEvents(initialData.user.id)` strictly behind `if (initialData.cloudSyncStatus === "synced")`.
  - Updated `handleResolveMistake` in `DashboardCommandCenter.tsx` to queue events locally via `enqueuePendingSyncEvent` when in `local_only` mode (no premature POST) and sync directly to `/api/learning/events` when `synced`.
  - Preserved pending local events across reloads in `local_only` mode and confirmed idempotent flush + queue clearing once `synced` returns `201`.

### Finding 3 — Student Profile Preference Sync (`timezone` & `daily_revision_cap`)
- **Solution Implemented:**
  - Updated `src/lib/db/students.ts` (`StudentProfile`, `StudentProfileUpdate`, `getMyStudentProfile`, `saveMyStudentProfile`, `saveStudentLearningPreferences`):
    - Post-migration: persists `timezone` and `daily_revision_cap` directly to `public.student_profiles` (`preferencesSynced: true`).
    - Pre-migration: automatically catches Postgres `42703` / PostgREST `PGRST204` missing-column errors and retries core profile columns cleanly (`ok: true, preferencesSynced: false`), preserving `localStorage` fallback without breaking profile saves.
  - Updated `src/lib/dashboard/serverData.ts`, `src/components/dashboard/ProfileSettingsPanel.tsx`, and `src/components/dashboard/DashboardCommandCenter.tsx` (`handleUpdateTimeZone`, `handleUpdateRevisionCap`) to persist preferences locally immediately and sync to Supabase when `cloudSyncStatus === "synced"`.

---

## 2. Complete Exact List of Files Changed / Added in This Remediation

| File | Action | Purpose |
|---|---|---|
| `src/lib/time/studentCalendar.ts` | Modified | Added deterministic `formatToParts` formatters defaulting to `Asia/Kolkata` (`formatStudentFullDate`, `formatStudentDateTime`, `formatStudentShortDayMonth`, `formatStudentDayMonthYear`). |
| `src/components/dashboard/WelcomeCommandHero.tsx` | Modified | Replaced un-timezoned `toLocaleDateString` with `formatStudentFullDate(referenceDateIso ?? new Date(), timeZone)`. |
| `src/components/dashboard/ContinueAndRecommendations.tsx` | Modified | Replaced un-timezoned `toLocaleDateString` with `formatStudentDateTime(continueTarget.lastActivityAt, timeZone)`. |
| `src/components/dashboard/RecentActivityFeed.tsx` | Modified | Replaced un-timezoned `toLocaleDateString` with `formatStudentShortDayMonth(item.timestamp, timeZone)`. |
| `src/components/dashboard/PracticeAndTestsSection.tsx` | Modified | Replaced un-timezoned `toLocaleDateString` with `formatStudentDayMonthYear(row.completed_at, timeZone)`. |
| `src/components/dashboard/TodayCommandHub.tsx` | Modified | Passed explicit `timeZone={profile.timeZone}` to `RecentActivityFeed`. |
| `src/components/dashboard/DashboardCommandCenter.tsx` | Modified | Anchored SSR `referenceDate` (`serverRenderedAtIso`), gated `flushPendingLearningEvents` behind `initialData.cloudSyncStatus === "synced"`, preserved pending queue in `local_only` mode, wired preference sync. |
| `src/components/dashboard/ProfileSettingsPanel.tsx` | Modified | Included `timezone` & `daily_revision_cap` in `saveMyStudentProfile` while keeping `localStorage` fallback. |
| `src/lib/dashboard/serverData.ts` | Modified | Added `serverRenderedAtIso` and populated optional `timezone`/`daily_revision_cap` onto returned `StudentProfile`. |
| `src/lib/db/students.ts` | Modified | Added `timezone`/`daily_revision_cap` sync with automatic `42703`/`PGRST204` pre-migration fallback and `saveStudentLearningPreferences`. |
| `tests/wave4-milestone0-remediation.test.tsx` | Created | Adversarial cross-timezone (`TZ=UTC`, `Asia/Kolkata`, `America/New_York`) SSR equality, zero `suppressHydrationWarning`, cloud-sync gating, and `saveMyStudentProfile` fallback tests. |
| `docs/wave4/WAVE4_IMPLEMENTATION_AND_QA_REPORT.md` | Updated | Recorded remediation results and updated `23/23` test count. |
| `docs/wave4/MILESTONE_0_REMEDIATION_REPORT.md` | Created | This remediation verification report. |

---

## 3. Verification Matrix & Results

| Verification Check | Command / Scope | Result |
|---|---|---|
| **ESLint** | `npm run lint` | **PASS** (`0` errors, `0` warnings) |
| **TypeScript** | `npx tsc --noEmit` | **PASS** (`0` errors) |
| **Production Build** | `npm run build` (`next build --webpack`) | **PASS** (`37/37` routes compiled & traced cleanly) |
| **All Automated Test Suites** | All `23` suites in `tests/*.test.ts(x)` (15 Waves 1–3 + 8 Wave 4 suites, including `wave2-learning-intelligence`, `wave3-interactive-classroom`, `wave4-learning-apis-security`, `wave4-migration-rls` on PG17, `wave4-milestone0-remediation`, and `live-security`) | **PASS (`23 / 23`)** *(Note: `live-security.test.ts` initially raced with concurrent `.next` rebuild and passed immediately on clean post-build run: `ALL LIVE HTTP SECURITY CHECKS PASSED`.)* |
| **Cross-TZ SSR Byte-for-Byte Equality** | `tests/wave4-milestone0-remediation.test.tsx` rendering all 5 dashboard components at `2026-12-20T19:00:00Z` (`Dec 20 19:00 UTC` = `Dec 21 00:30 AM IST`) in separate child processes with `TZ=UTC`, `TZ=Asia/Kolkata`, and `TZ=America/New_York` | **PASS** — `htmlUtc === htmlIst === htmlNy` byte-for-byte; `0` `suppressHydrationWarning` usages across dashboard components. |
| **Real Chrome `hydrateRoot` Hydration QA (UTC & IST)** | Headless Chrome CDP hydrating `TZ=UTC` SSR HTML with real React 19 `hydrateRoot` + `onRecoverableError` under `Emulation.setTimezoneOverride("Asia/Kolkata")` (`1280×900`, `375×812`) and `Emulation.setTimezoneOverride("UTC")` (`1280×900`) | **PASS** — **`0` React `#418` hydration errors**, **`0` premature `/api/learning/events` POSTs** in `local_only` mode, pending local event preserved (`1`), `0px` horizontal overflow, `0` console errors, `0` page exceptions. Visually inspected `qa-remed-hydrate-ist-1280.png` and `qa-remed-hydrate-ist-375.png`. |
| **Local Production Build Browser QA (`next start` `TZ=UTC` → Chrome IST)** | `/`, `/login`, and Class 10 Electricity Classroom on `1280×900` & `375×812` | **PASS** — `0px` horizontal overflow, `0` console errors, `0` page exceptions. |
| **Billing & Production Safety** | Confirmed `BILLING_ENABLED = false`; zero production SQL/writes/commits/deploys; QA accounts untouched | **PASS** |

---

## 4. Remaining Blockers & Owner Decisions Before Release

- **Technical / Local Code Blockers:** **NONE.** All Milestone 0 remediation items and Wave 4 engineering gates are `PASS`.
- **Owner-Gated Actions Awaiting Explicit Approval:**
  1. **Wave 4 Database Migration Approval (Optional Before or With Deploy):** Authorize applying `supabase/migrations/20261222_wave4_learning_journey.sql` to production Supabase (`ppytyvmaswvvhsxtpwqd`), or deploy Wave 4 in verified `local_only` fallback mode first.
  2. **Git Commit, Push & Production Deployment Approval:** Authorize committing Wave 4 + Milestone 0 remediation to `main` and deploying to `https://mikaai.in`.
  3. **Optional Post-Release Cleanup / Hardening:** Decide whether to keep or remove the synthetic QA test accounts/row after post-deploy live verification, and optionally enable Supabase Auth `auth_leaked_password_protection` in the Supabase Dashboard.
