# Mika AI — Security Report

## 1. Authentication & Session Enforcement
- `@supabase/ssr` cookie-based server authentication via `createSupabaseServerClient()`.
- Dual authentication support in `getAuthenticatedUser(request)` (`src/lib/supabase/server.ts`):
  - SSR session cookies (default Next.js pages & browser API calls)
  - Bearer JWT (`Authorization: Bearer <token>`) attached directly to PostgREST client (`createSupabaseBearerClient`) so Supabase PostgreSQL RLS evaluates `auth.uid()` accurately without bypassing RLS.
- Protected app routes (`/dashboard`, `/onboarding`) enforced server-side in `proxy.ts` with HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
- `/auth/callback` guards against open redirects (`getSafeRedirectPath`).

## 2. API Hardening & Abuse Prevention
- All AI & pedagogical endpoints (`/api/lesson`, `/api/chat`, `/api/classroom-chat`, `/api/quiz`, `/api/homework`, `/api/speech`) and `/api/progress` enforce:
  - Server-side user verification (`401` on missing/invalid session, except `/api/lesson` Class 6 HMAC-signed 3-topic demo cookie).
  - Strict Zod `.strict()` schema validation and prompt input sanitization (`sanitizePromptInput`) with `<student_question>` isolation delimiters.
  - Per-user / per-IP sliding-window rate limits (`429` with `Retry-After`).
  - Explicit request JSON size caps (`8 KB – 32 KB`, `413 Payload Too Large`).
- `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` carry runtime browser-execution throws and zero `NEXT_PUBLIC_` exposure.

## 3. Supabase Database Security Status
- **Applied Migrations (`20261213170031`, `20261213170300`):**
  - RLS enabled on all 13 `public` tables.
  - Strict per-user ownership policies (`auth.uid()`) on `student_progress` and `student_profiles`.
  - Read-only public policies (`SELECT`) on curriculum tables and active canonical `lessons`.
  - `_phase2_*_backup` tables locked (`RLS enabled`, zero public policies).
- **Prepared & PGlite-Tested Pending Hardening Migration (`20261214_phase2_least_privilege_hardening.sql` + `.rollback.sql`):**
  - Revokes `TRUNCATE`, `INSERT`, `UPDATE`, `DELETE`, `TRIGGER`, `MAINTAIN`, `REFERENCES` from `anon`/`authenticated` on curriculum & `lessons` tables (`TRUNCATE` otherwise bypasses RLS).
  - Removes all privileges from `anon` on `student_progress` & `student_profiles`, leaving authenticated CRUD minus `TRUNCATE`.
  - Tightens `pg_default_acl` (for `postgres`) and revokes public `EXECUTE` on `SECURITY DEFINER` trigger/event functions (`handle_new_student_user`, `rls_auto_enable`).
  - Rewrites RLS ownership expressions to `(select auth.uid())` (`auth_rls_initplan` fix) and indexes `classes(board_id)` & `lessons(canonical_lesson_id)`.
  - **Status:** Verified in isolated PGlite PostgreSQL (including forward apply, trigger preservation, negative `TRUNCATE`/RPC exploit checks, idempotent rerun, and lossless ACL rollback). **Awaiting owner approval before production execution.**

## 4. Remaining Security Actions
1. Approve & apply `supabase/migrations/20261214_phase2_least_privilege_hardening.sql` in production.
2. Enable **Leaked Password Protection** in Supabase Dashboard Auth settings (`get_advisors` warning).
3. Review external `supabase_admin`-owned `pg_default_acl` grants in Supabase Studio if creating future tables as non-`postgres`.
4. Ensure production environment sets strong `DEMO_SESSION_SECRET` (minimum 32 random bytes) instead of falling back in local dev.
