# Mika AI — QA & Verification Test Report

**Verified Date:** 2026-12-14  
**Live Production Baseline Confirmed:** `boards=1`, `classes=12`, `subjects=15`, `chapters=12`, `topics=74`, `42` `lessons` (`14` active, `28` archived), `1` legacy `student_progress` row, `0` `student_profiles` rows.

---

## Automated, Headless Chrome & Live Test Results (Executed After Final Code Edits)

| Check | Scope | Result | Notes |
| --- | --- | --- | --- |
| `npm run lint` | ESLint across full repository | **PASS** (0 errors, 0 warnings) | Zero errors, zero warnings after cleanup |
| `npx tsc --noEmit` | Strict TypeScript typechecking | **PASS** | Zero errors |
| `npm run build` | `next build --webpack` production build | **PASS** | Compiled in 11.1s; TS in 11.2s; generated 31/31 routes + Proxy |
| `npx tsx tests/security.test.ts` | Auth guards, cross-tenant RLS, anti-spoofing, Zod, rate limit, repo active filter, secrets | **PASS** | `ALL PHASE 2 SECURITY CHECKS PASSED` |
| `npx tsx tests/progress-auth.test.ts` | `/api/progress` SSR cookie + Bearer JWT PostgREST isolation + duplicate-XP guard | **PASS** | Verified repeat submission returns `200`, `duplicatePrevented: true`, `xpAwarded: 0` |
| `npx tsx tests/lesson-cache.test.ts` | Case/whitespace/slug normalization, Hindi/Hinglish isolation, natural sorting | **PASS** | `ALL LESSON CACHE NORMALIZATION & CURRICULUM REGRESSION TESTS PASSED` |
| `npx tsx tests/startup-qa.test.ts` | Streaks, subject stats, badges, `findExistingTopicCompletion`, billing entitlements, webhook HMAC | **PASS** | `ALL STARTUP QA UNIT CHECKS PASSED` |
| `test_ncert_seed.mjs` (PGlite 19.0) | Minimal baseline + `20261216` seed + rerun + rollback | **PASS** | `{"classes":12,"subjects":59,"chapters":679,"topics":700}` |
| `test_ncert_prod_snapshot.mjs` (PGlite 19.0) | Full `15/12/74/42/1` prod clone: import → rerun → rollback → re-import | **PASS** | `15→63` subjects, `12→689` chapters, `74→772` topics; byte-for-byte pre-existing preservation |
| `test_hardening.mjs` (PGlite 19.0) | `20261214_phase2_least_privilege_hardening.sql` + rollback | **PASS** | `TRUNCATE`/DML denial, CRUD, trigger preservation, `(select auth.uid())`, lossless rollback |
| `test_phase3_billing.mjs` (PGlite 19.0) | `20261215_phase3_subscriptions_readiness.sql` + rollback | **PASS** | Verified RLS read isolation & populated-table rollback safety |
| `chrome_viewport_test.mjs` (Real Headless Chrome) | `1440x900`, `768x1024`, `375x812` across 7 routes (`21` checks) + interactive journeys | **PASS** | **0px horizontal overflow** across all `21` viewport checks; `0` JS exceptions; `/login` Sign Up tab toggle, `/pricing` billing disabled, `/try-mika` Class 1 & Class 6 -> `Start Learning` -> cached lesson & `[EN / हिंदी / Hinglish]` UI verified |
| `npx tsx tests/live-security.test.ts` | Live `next start` (`127.0.0.1:3099`) headers, redirects, 401/413/403 demo caps | **PASS** | `ALL LIVE HTTP SECURITY CHECKS PASSED` |
| `live_e2e_smoke.ts` | Live `next start` (`127.0.0.1:3098`) against Supabase production & Gemini API | **PASS** | Verified `22` HTML routes (`200` + `width=device-width`), `/sitemap.xml`, `/robots.txt`, `/api/health`, `/dashboard` & `/onboarding` redirects (`307`), profile trigger, `student_profiles` round-trip & RLS isolation, `/api/progress` cookie/Bearer/duplicate-XP/RLS, **live bilingual `/api/chat` (`English` & `Hindi` -> `200`, invalid `400`)**, Class 1 & Class 6 normalized lesson cache hits (`42` lessons unchanged), Hindi `/api/speech`, signed demo flow, billing disabled (`401`/`200`/`503`), and full cleanup |

---

## Unresolved Blockers / Owner-Gated Items
1. **Real Backup & Restore Test Not Yet Executed (`BACKUP READINESS: FAIL`):** Org `MIKA-AI` is on Supabase `tier_free`, `pg_dump`/`pg_restore`/`psql`/`createdb` are missing on this workstation, and `.env.local` has no Postgres DB password.
2. **Production SQL Not Applied:** Neither `20261214` (security) nor `20261216` (Classes 1–12 curriculum) has been executed in production; live Supabase currently holds `12` chapters / `74` topics across Classes 1 & 6 only.
3. **External Dashboard Round-Trips:** Google OAuth browser click-through and Custom SMTP `/reset-password` email delivery await Supabase Dashboard setup.
