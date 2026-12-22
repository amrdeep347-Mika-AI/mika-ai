# Mika AI — Wave 4 & Milestone 0 Remediation Production Release Report

**Release Date:** 2026-12-21  
**Canonical Production URL:** https://mikaai.in (with `https://www.mikaai.in` -> `308` redirect)  
**Vercel Project:** `mika-ai-boy3` (`prj_OcA9OUPbYt49UO91qAdfuEaAPpJQ`, Team `team_417TM0AQhET8IjvE6KkqKtfP`, Region `iad1`)  
**Supabase Project:** `ppytyvmaswvvhsxtpwqd` (`ap-south-1`, PostgreSQL 17)  
**Git Repository / Branch:** `amrdeep347-Mika-AI/mika-ai` (`main`)  
**Overall Release Verdict:** **PASS — LIVE IN PRODUCTION**

---

## 1. Release Artifacts & Identifiers

| Component | Identifier / Status | Notes |
| --- | --- | --- |
| Primary Wave 4 + Milestone 0 Commit | `e459b6b2704481ec7c75214e2166e56000f23a9b` (`e459b6b`) | 53 files changed (`+11,267 / -543`), zero secrets, `BILLING_ENABLED=false` |
| Post-Deploy Hotfix Commit | `b47316f0abf9f92cf7d3dca48a6d7c00d53344e2` (`b47316f`) | Replaced PostgREST `.upsert()` on partial unique index in `/api/learning/events` with idempotent `SELECT` + `INSERT` + concurrent `23505` recovery |
| Active Production Deployment | `dpl_Gkaj2k5NDo3VxQQsyUfRQ5djzPn9` (`READY`) | Built in 48s; aliases `mikaai.in`, `www.mikaai.in`, `mika-ai-boy3.vercel.app` (`aliasError: null`) |
| Previous Stable Rollback Deployment | `dpl_23y7VBjhuDpjmXTFKRXiPWeyiqCv` (commit `bcfa0e9`) | Marked `isRollbackCandidate: true` |
| Supabase Production Migration | `20261221140038` (`wave4_learning_journey`) | Applied cleanly via Supabase MCP `apply_migration`; strictly additive & idempotent |
| Billing Posture | `BILLING_ENABLED = false` (`src/lib/billing/plans.ts`) | Verified unchanged before and after release |

---

## 2. Production Database Migration Verification (`ppytyvmaswvvhsxtpwqd`)

Applied SQL matches `supabase/migrations/20261222_wave4_learning_journey.sql`:

- **Additive `public.student_profiles` Columns:**
  - `timezone text NOT NULL DEFAULT 'Asia/Kolkata'`
  - `daily_revision_cap smallint NOT NULL DEFAULT 4` with `CHECK (daily_revision_cap BETWEEN 2 AND 8)`
  - All 4 existing profiles defaulted cleanly (`profiles_with_default_tz = 4`).
- **New Tables & Indexes:**
  - `public.student_learning_events` with `student_learning_events_pkey`, `idx_student_learning_events_student_client_id` (partial unique index `WHERE client_event_id IS NOT NULL`), `idx_student_learning_events_student_occurred`, `idx_student_learning_events_student_concept`.
  - `public.student_learning_goals` with `student_learning_goals_pkey`, `idx_student_learning_goals_student_status`.
- **RLS & Phase 2B Least-Privilege Verification:**
  - `rowsecurity = true` on both `student_learning_events` and `student_learning_goals`.
  - All 7 policies active using `(( SELECT auth.uid() AS uid) = student_id)` for role `authenticated` only (zero `auth_rls_initplan` warnings).
  - `anon` privileges: `SELECT = false` on both tables (verified live `401` via direct PostgREST).
  - `authenticated` privileges: `SELECT, INSERT, DELETE` (`UPDATE = false`, `TRUNCATE = false`) on `student_learning_events`; `SELECT, INSERT, UPDATE, DELETE` (`TRUNCATE = false`) on `student_learning_goals`.
- **Supabase Security Advisors:** Zero new security errors or warnings introduced by Wave 4 (only pre-existing `auth_leaked_password_protection` warning and internal `_phase2*` / `_curriculum_seed*` backup table `INFO` notices).
- **Real Student Data Preservation:**
  - `unchanged_real_profiles = 2` (total profiles = `4`, including 2 owner-approved synthetic QA accounts)
  - `unchanged_real_progress_rows = 4` (total progress rows = `5`, including 1 synthetic QA row)
  - `real_learning_events = 0` (`total_learning_events = 1`, synthetic QA1 only)
  - `real_learning_goals = 0` (`total_learning_goals = 1`, synthetic QA1 only)

---

## 3. Defect Caught & Fixed During Live Production Acceptance

During the initial post-deploy verification against `dpl_ALEvGwBC7rkMjaYmZ95JGFAEAVqc` (`e459b6b`), live execution of `POST /api/learning/events` returned `500`:

- **Root Cause (confirmed via Vercel Runtime Errors):** PostgreSQL rejected PostgREST's generated `ON CONFLICT (student_id, client_event_id)` clause (`42P10: there is no unique or exclusion constraint matching the ON CONFLICT specification`) because `idx_student_learning_events_student_client_id` is a **partial** unique index (`WHERE client_event_id IS NOT NULL`) and PostgREST cannot emit the index predicate.
- **Fix (`b47316f`):** Updated `app/api/learning/events/route.ts` to deduplicate within the batch, query existing `client_event_id`s for `user.id`, insert only new rows, and gracefully recover row-by-row from concurrent `23505` unique-violation races without requiring any extra database migration. Updated `tests/wave4-learning-apis-security.test.ts` so `.upsert()` simulates PostgreSQL `42P10` and added explicit regression coverage for in-batch deduplication and concurrent `23505` recovery.
- **Verification:** Re-deployed as `dpl_Gkaj2k5NDo3VxQQsyUfRQ5djzPn9` (`READY`); live `POST /api/learning/events` returned `201` on initial write and `201` on idempotent replay with `eventsIdempotentCount = 1`, `mode = "synced"`, and **0** Vercel runtime errors.

---

## 4. Live Production Acceptance Matrix (`https://mikaai.in`)

Executed against `dpl_Gkaj2k5NDo3VxQQsyUfRQ5djzPn9` using only owner-approved synthetic QA accounts (`qa-student-1@mikaai.in` and `qa-student-2@mikaai.in`) with ephemeral in-memory passwords:

| Verification Check | Result | Evidence |
| --- | --- | --- |
| Public Homepage & Canonical Redirect | **PASS** | `https://mikaai.in/` -> `200`; `https://www.mikaai.in/` -> `308` to `https://mikaai.in/` |
| Health Endpoint (`/api/health`) | **PASS** | `200`, `supabasePublic: true`, `supabaseAdmin: true`, `geminiServer: true`, `databaseRead: true` |
| Unauthenticated Gates | **PASS** | `/dashboard` -> `307`; `/api/learning/events`, `/api/learning/goals`, `/api/coach`, `/api/progress`, `/api/dashboard/curriculum` -> all `401`; direct PostgREST `anon` on new tables -> `401` |
| React `#418` Hydration Check (Live UTC SSR -> Chrome) | **PASS** | `hydration418Count = 0`, `consoleErrorCount = 0`, `pageExceptionCount = 0`, `failedRequestCount = 0` after cold hard reload on `/dashboard` |
| Dashboard 2.0 Desktop (`1280×900`) & Mobile (`375×812`) | **PASS** | `0px` horizontal overflow on desktop & mobile; all 5 hubs rendered (`Today`, `Path & Syllabus`, `Revision Planner`, `Goals & Progress`, `Profile & Settings`); green `Cloud Synced` & `Asia/Kolkata` badges live; visually verified via screenshots |
| `/api/learning/events` Write & Idempotent Replay | **PASS** | `POST` -> `201` (`mode: "synced"`), replay -> `201`, persisted row count = `1` |
| `/api/learning/goals` Create, Read, Update & UI Display | **PASS** | `POST` -> `201`, `PATCH` -> `200` (`target_value: 6`), `mode: "synced"`; visible live in `Goals & Progress` hub |
| `/api/coach` (Briefing + Live Gemini Hinglish Q&A) | **PASS** | Briefing -> `200` (`deterministic_fallback` resilience verified); Hinglish Q&A -> `200` (`source: "gemini"`) |
| Profile Cloud Preferences (`timezone`, `daily_revision_cap`) | **PASS** | Authenticated QA1 round-trip `4 -> 5 -> 4` succeeded (`200`) |
| Two-Student Cross-Account RLS (`qa-student-2` -> `qa-student-1`) | **PASS** | API visible events/goals = `0`/`0`; `student_learning_events` cross `SELECT=0`, `UPDATE=403`, `DELETE=0`, `INSERT spoof=403`; `student_learning_goals` cross `SELECT=0`, `PATCH=0`, `DELETE=0`, `INSERT spoof=403`; QA1 goal intact |
| Vercel Production Runtime Errors (`dpl_Gkaj2k5NDo3VxQQsyUfRQ5djzPn9`) | **PASS** | `0` `error` / `fatal` logs |

### Visual Evidence Artifacts (Local Conversation Artifacts)

- Desktop Today Hub (`1280×900`): `prod-wave4-dashboard-1280.png`
- Desktop Goals & Progress Hub (`1280×900`): `prod-wave4-goals-1280.png`
- Mobile Today Hub (`375×812`): `prod-wave4-dashboard-375.png`

---

## 5. Rollback Procedures (If Ever Needed)

1. **Application Rollback (Instant, Zero DB Loss):**
   ```powershell
   vercel rollback dpl_23y7VBjhuDpjmXTFKRXiPWeyiqCv --scope mika-ai
   ```
   Wave 4's database migration is strictly additive, so the previous Wave 2/3 deployment (`bcfa0e9`) remains 100% compatible with the migrated database schema.
2. **Database Schema Rollback (Owner-Approved Only):**
   - Execute `supabase/migrations/20261222_wave4_learning_journey.rollback.sql` against `ppytyvmaswvvhsxtpwqd` ONLY if dropping `student_learning_events`, `student_learning_goals`, `student_profiles.timezone`, and `student_profiles.daily_revision_cap` is explicitly desired (note: drops data in the two new Wave 4 tables while preserving all `student_profiles`, `student_progress`, and curriculum rows).

---

## 6. Post-Release Notes

- Synthetic QA accounts (`qa-student-1@mikaai.in`, `qa-student-2@mikaai.in`) and their clearly labeled synthetic rows (`[M0 SYNTHETIC QA]`, `[W4 PROD QA]`, `w4-prod-qa-event-v1`) were preserved untouched per owner instructions; notify if you want them cleaned up.
- Pre-existing Supabase security advisor notice `auth_leaked_password_protection` (HaveIBeenPwned check in Supabase Auth settings) remains an optional owner dashboard toggle.
