# Mika AI — Supabase MCP Production Activity Audit Log

**Project:** `ppytyvmaswvvhsxtpwqd` (`ap-south-1`, PostgreSQL `17.6.1.141`)  
**Audit Source:** Complete scan of conversation transcript (`step_index 0..1600`) and live verification via `list_migrations` + read-only `execute_sql`.

---

## 1. Summary of Supabase MCP SQL Operations

- **Total `supabase_mcp` SQL operations executed:** **32** (`2` owner-approved `apply_migration` calls, `1` targeted smoke-test cleanup `DELETE`, `29` read-only `SELECT` inspections). Additionally, `10` read-only metadata tool calls ran (`list_projects` x1, `list_migrations` x5, `get_advisors` x4).
- **Zero unapproved migrations executed:** Neither `20261214_phase2_least_privilege_hardening.sql`, nor `20261215_phase3_subscriptions_readiness.sql`, nor `20261216_ncert_classes_1_to_12_curriculum.sql` has been applied to production (`list_migrations` returns only `20261213170031` and `20261213170300`).
- **One targeted test cleanup `DELETE` (Step 1034, `2026-12-13T17:16:35Z`):** During early app smoke testing before fixing Title Case vs. lowercase lesson lookup in [lessons.ts](file:///d:/mika-ai/src/lib/db/lessons.ts), `POST /api/lesson` missed the canonical Class 6 Fractions cache and inserted one new row (`id = 0226e78e-3f8d-455f-a7a9-5c6fddfcd77f`, `2026-12-13T17:15:12Z`). Step 1034 deleted strictly that single newly created row (`AND created_at > '2026-12-13 17:10:00+00' RETURNING id`), leaving all `42` pre-existing production lesson rows untouched.

---

## 2. Live Production Baseline Confirmation (`2026-12-13T18:15:55Z`)

Verified directly via `list_migrations` and `execute_sql` read-only query (`step=1584`):

| Entity / Check | Live Production Value | Matches Post-Stage-3 Baseline? |
| --- | ---: | --- |
| Applied Migrations (`list_migrations`) | `20261213170031` (`phase2_security_and_integrity`), `20261213170300` (`phase2_lesson_compatibility_normalization`) | Yes (exact match) |
| `public.boards` | 1 | Yes |
| `public.classes` | 12 | Yes |
| `public.subjects` | 15 | Yes |
| `public.chapters` | 12 | Yes |
| `public.topics` | 74 | Yes |
| `public.lessons` (total / active / archived) | 42 / 14 / 28 | Yes (zero unexpected lessons retained) |
| `public.student_progress` | 1 | Yes |
| `public.student_profiles` | 0 | Yes (all E2E test users & profiles cleaned up) |

---

## 3. Complete Chronological Ledger (`apply_migration` & `execute_sql`)

| # | Step | Timestamp (UTC) | MCP Tool | Type / Purpose | Production Schema / Data Impact | Exact SQL Statement / Migration |
| ---: | ---: | --- | --- | --- | --- | --- |
| 1 | 887 | `2026-12-13T16:59:16Z` | `apply_migration` | Owner-approved Stage 1 Phase 2 migration (`phase2_security_and_integrity` → `20261213170031`) | Schema + metadata normalization (RLS, policies, canonical indexes, `student_profiles`, `_phase2_*` backups) | [20261212_phase2_security_and_integrity.sql](file:///d:/mika-ai/supabase/migrations/20261212_phase2_security_and_integrity.sql) |
| 2 | 891 | `2026-12-13T17:00:34Z` | `execute_sql` | Post-Stage-1 read-only lesson counts verification | None (`SELECT`) | `SELECT COUNT(*) AS total_rows, COUNT(*) FILTER (WHERE is_active) AS active_rows, ... FROM public.lessons;` |
| 3 | 891 | `2026-12-13T17:00:34Z` | `execute_sql` | Post-Stage-1 read-only Shapes & Space canonical row inspection | None (`SELECT`) | `SELECT id, class, subject, chapter, topic, is_active, was_null_class, archived_reason FROM public.lessons WHERE lower(subject) = 'mathematics' AND lower(chapter) = 'shapes-and-space' ...;` |
| 4 | 891 | `2026-12-13T17:00:34Z` | `execute_sql` | Post-Stage-1 read-only duplicate/progress/snapshot check | None (`SELECT`) | `SELECT (SELECT COUNT(*) FROM ... HAVING COUNT(*) > 1) AS duplicate_active_groups, (SELECT COUNT(*) FROM public.student_progress) AS student_progress_rows, ...;` |
| 5 | 891 | `2026-12-13T17:00:34Z` | `execute_sql` | Post-Stage-1 read-only RLS verification | None (`SELECT`) | `SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled FROM pg_class c ... WHERE n.nspname = 'public' ...;` |
| 6 | 906 | `2026-12-13T17:02:18Z` | `apply_migration` | Owner-approved Stage 3 compatibility normalization (`phase2_lesson_compatibility_normalization` → `20261213170300`) | Display-name normalization on 5 active canonical lessons + `_phase2_lesson_compat_backup` | [20261213_phase2_lesson_compatibility_normalization.sql](file:///d:/mika-ai/supabase/migrations/20261213_phase2_lesson_compatibility_normalization.sql) |
| 7 | 910 | `2026-12-13T17:03:02Z` | `execute_sql` | Post-Stage-3 read-only backup & counts verification | None (`SELECT`) | `SELECT (SELECT COUNT(*) FROM public._phase2_lesson_compat_backup) AS compat_backup_rows, ... FROM public.lessons ...;` |
| 8 | 910 | `2026-12-13T17:03:02Z` | `execute_sql` | Post-Stage-3 read-only Class 1 Shapes & Space JSON inspection | None (`SELECT`) | `SELECT id, class, subject, chapter, topic, lesson_json->>'subject' ... FROM public.lessons WHERE is_active = true AND class = 1 AND subject = 'Mathematics' AND chapter = 'Shapes and Space' ORDER BY topic;` |
| 9 | 910 | `2026-12-13T17:03:02Z` | `execute_sql` | Post-Stage-3 read-only Class 6 Fractions JSON inspection | None (`SELECT`) | `SELECT id, class, subject, chapter, topic, lesson_json->>'subject' ... FROM public.lessons WHERE is_active = true AND class = 6 AND lower(subject) = 'mathematics' AND lower(chapter) = 'fractions' AND lower(topic) = 'introduction';` |
| 10 | 1013 | `2026-12-13T17:15:15Z` | `execute_sql` | Smoke-test cache diagnostic (`lessons` recent rows) | None (`SELECT`) | `SELECT id, class, subject, chapter, topic, is_active, created_at FROM public.lessons ORDER BY created_at DESC LIMIT 10;` |
| 11 | 1016 | `2026-12-13T17:15:33Z` | `execute_sql` | Smoke-test diagnostic on Class 6 Fractions casing | None (`SELECT`) | `SELECT id, class, subject, chapter, topic, is_active, created_at FROM public.lessons WHERE class = 6 AND lower(chapter) = 'fractions' ORDER BY is_active DESC, created_at DESC;` |
| 12 | 1019 | `2026-12-13T17:15:40Z` | `execute_sql` | Inspect all 14 active lesson keys prior to normalization fix | None (`SELECT`) | `SELECT id, class, subject, chapter, topic, created_at FROM public.lessons WHERE is_active = true ORDER BY class NULLS FIRST, subject, chapter, topic;` |
| 13 | 1030 | `2026-12-13T17:16:22Z` | `execute_sql` | Inspect Class 6 Mathematics curriculum topic names/slugs | None (`SELECT`) | `SELECT c.class_number, s.name AS subject_name, s.slug AS subject_slug, ... FROM public.classes c JOIN public.subjects s ... WHERE c.class_number = 6 AND lower(s.slug) = 'mathematics' ...;` |
| 14 | 1034 | `2026-12-13T17:16:35Z` | `execute_sql` | **Cleanup of smoke-test duplicate lesson row** | **Deleted 1 newly generated row (`0226e78e-3f8d-455f-a7a9-5c6fddfcd77f`)** | `DELETE FROM public.lessons WHERE id = '0226e78e-3f8d-455f-a7a9-5c6fddfcd77f' AND class = 6 AND subject = 'Mathematics' AND chapter = 'Fractions' AND topic = 'Introduction' AND created_at > '2026-12-13 17:10:00+00' RETURNING id;` |
| 15 | 1048 | `2026-12-13T17:23:00Z` | `execute_sql` | Phase A audit: inspect RLS across all `public` tables | None (`SELECT`) | `SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced FROM pg_class c ... WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY c.relname;` |
| 16 | 1048 | `2026-12-13T17:23:00Z` | `execute_sql` | Phase A audit: class-wise curriculum coverage counts | None (`SELECT`) | `SELECT b.name AS board_name, c.class_number, COUNT(DISTINCT s.id) ... GROUP BY b.name, c.class_number ORDER BY c.class_number;` |
| 17 | 1048 | `2026-12-13T17:23:00Z` | `execute_sql` | Phase A audit: inspect `relacl` grants (`anon`, `authenticated`, `service_role`, `PUBLIC`) | None (`SELECT`) | `SELECT c.relname AS table_name, ... FROM pg_class c CROSS JOIN LATERAL aclexplode(...) WHERE n.nspname = 'public' ...;` |
| 18 | 1055 | `2026-12-13T17:23:24Z` | `execute_sql` | Phase A audit: verify `relacl` grouping cleanly | None (`SELECT`) | `SELECT c.relname AS table_name, ... FROM pg_class c CROSS JOIN LATERAL aclexplode(...) GROUP BY 1, 2 ORDER BY 1, 2;` |
| 19 | 1055 | `2026-12-13T17:23:24Z` | `execute_sql` | Phase A audit: inspect `pg_default_acl` in `public` | None (`SELECT`) | `SELECT pg_get_userbyid(d.defaclrole) AS owner_role, ... FROM pg_default_acl d ...;` |
| 20 | 1055 | `2026-12-13T17:23:24Z` | `execute_sql` | Phase A audit: inspect `pg_policies` in `public` | None (`SELECT`) | `SELECT schemaname, tablename, policyname, permissive, roles, cmd FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname;` |
| 21 | 1055 | `2026-12-13T17:23:24Z` | `execute_sql` | Phase A audit: inspect indexes on `lessons`, `student_progress`, `student_profiles` | None (`SELECT`) | `SELECT i.indexname, ind.indisunique, i.indexdef FROM pg_indexes i ... WHERE i.tablename IN ('lessons', 'student_progress', 'student_profiles') ...;` |
| 22 | 1131 | `2026-12-13T17:25:23Z` | `execute_sql` | Inspect existing Class 1 & Class 2 chapters/topics | None (`SELECT`) | `SELECT c.class_number, s.name AS subject_name, ... WHERE c.class_number IN (1, 2) ORDER BY c.class_number, ...;` |
| 23 | 1150 | `2026-12-13T17:26:17Z` | `execute_sql` | Inspect owners & `SECURITY DEFINER` on `handle_new_student_user`, `rls_auto_enable` | None (`SELECT`) | `SELECT n.nspname, p.proname, pg_get_userbyid(p.proowner) AS owner, p.prosecdef ... FROM pg_proc p WHERE n.nspname = 'public' AND p.proname IN ('handle_new_student_user', 'rls_auto_enable') ...;` |
| 24 | 1363 | `2026-12-13T17:50:30Z` | `execute_sql` | Inspect exact curriculum column types/defaults before writing NCERT seed | None (`SELECT`) | `SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('boards','classes','subjects','chapters','topics') ...;` |
| 25 | 1363 | `2026-12-13T17:50:30Z` | `execute_sql` | Inspect all 15 existing production subject rows across Classes 1–12 | None (`SELECT`) | `SELECT c.class_number, c.id AS class_id, s.id AS subject_id, ... FROM public.classes c LEFT JOIN public.subjects s ON s.class_id = c.id ...;` |
| 26 | 1371 | `2026-12-13T17:50:56Z` | `execute_sql` | Inspect unique/constraint indexes on `boards`..`topics` for `ON CONFLICT` | None (`SELECT`) | `SELECT t.relname AS table_name, i.relname AS index_name, idx.indisunique, pg_get_indexdef(idx.indexrelid) ... FROM pg_index idx ...;` |
| 27 | 1371 | `2026-12-13T17:50:56Z` | `execute_sql` | Inspect existing Class 6 subject coverage (`Ganita Prakash`, etc.) | None (`SELECT`) | `SELECT s.name AS subject_name, s.book_name, COUNT(DISTINCT ch.id) AS chapters, COUNT(DISTINCT t.id) AS topics FROM public.classes c JOIN public.subjects s ... WHERE c.class_number = 6 ...;` |
| 28 | 1417 | `2026-12-13T17:56:21Z` | `execute_sql` | Inspect `pg_event_trigger` (`ensure_rls`) compatibility | None (`SELECT`) | `SELECT evtname, evtevent, pg_get_userbyid(evtowner) AS owner, evtenabled, evtfoid::regproc AS fn_name FROM pg_event_trigger ORDER BY evtname;` |
| 29 | 1417 | `2026-12-13T17:56:21Z` | `execute_sql` | Inspect `proacl` grants on `handle_new_student_user` & `rls_auto_enable` | None (`SELECT`) | `SELECT p.proname, CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee, a.privilege_type, a.is_grantable FROM pg_proc p ...;` |
| 30 | 1571 | `2026-12-13T18:15:03Z` | `execute_sql` | Phase 2B audit: unified live `relacl`, `proacl`, and `pg_default_acl` snapshot | None (`SELECT`) | `SELECT 'table_acl' AS kind, ... UNION ALL SELECT 'func_acl' ... UNION ALL SELECT 'defacl' ... ORDER BY kind, object_name;` |
| 31 | 1575 | `2026-12-13T18:15:25Z` | `execute_sql` | Phase 2B audit: inspect Supabase role memberships (`postgres`, `supabase_admin`, `authenticator`, etc.) | None (`SELECT`) | `SELECT r.rolname, r.rolsuper, r.rolbypassrls, ... FROM pg_roles r LEFT JOIN pg_auth_members am ...;` |
| 32 | 1584 | `2026-12-13T18:15:55Z` | `execute_sql` | Final live baseline count proof (confirm zero unintended mutations) | None (`SELECT`) | `SELECT (SELECT COUNT(*)::int FROM public.boards) AS boards, ... AS student_profiles;` |
