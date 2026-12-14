# Mika AI — Phase 2B Least-Privilege Hardening Migration Approval Report

**Migration File:** [20261214_phase2_least_privilege_hardening.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.sql)  
**Rollback File:** [20261214_phase2_least_privilege_hardening.rollback.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.rollback.sql)  
**Production Status:** NOT EXECUTED — Audited against live Supabase `ppytyvmaswvvhsxtpwqd` privilege snapshot (`execute_sql` read-only) and verified in isolated PGlite (`PostgreSQL 19.0`).

---

## 1. Exact Before vs. After Privilege Matrix

### A. Table Privileges (`pg_class.relacl`)

| Object(s) | Current Production ACL (Observed Read-Only) | Post-Migration Intended ACL (`20261214`) | Rollback Outcome (`20261214.rollback.sql`) |
| --- | --- | --- | --- |
| `boards`, `classes`, `subjects`, `chapters`, `topics`, `lessons` | `anon`, `authenticated`, `postgres`, `service_role`: `DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` | `PUBLIC`, `anon`, `authenticated`: **revoked all, then `GRANT SELECT` to `anon, authenticated` only** (`TRUNCATE`/DML/DDL hooks removed); `service_role`: `ALL`; `postgres`: unchanged owner grants | Revokes `PUBLIC/anon/authenticated/service_role` and restores exact `relacl` rows (including `WITH GRANT OPTION`) from `_phase2b_acl_backup` |
| `student_progress` | `anon`, `authenticated`, `postgres`, `service_role`: `DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` | `PUBLIC`, `anon`: **NONE**; `authenticated`: `SELECT, INSERT, UPDATE, DELETE` (`TRUNCATE/TRIGGER/MAINTAIN/REFERENCES` removed); `service_role`: `ALL`; `postgres`: unchanged | Restores exact pre-hardening `relacl` (including `anon` and full privileges) from `_phase2b_acl_backup` |
| `student_profiles` | `anon`: **NONE**; `authenticated`: `INSERT, SELECT, UPDATE`; `postgres`, `service_role`: `ALL` (`DELETE..UPDATE`) | `PUBLIC`, `anon`: **NONE**; `authenticated`: `SELECT, INSERT, UPDATE`; `service_role`: `ALL`; `postgres`: unchanged | Restores exact pre-hardening `relacl` from `_phase2b_acl_backup` |
| `_phase2_rls_backup`, `_phase2_policy_backup`, `_phase2_object_backup`, `_phase2_acl_backup`, `_phase2_lesson_compat_backup` | `postgres`, `service_role`: `ALL` (no `anon`/`authenticated`) | Explicitly executes `REVOKE ALL ... FROM PUBLIC, anon, authenticated`; `service_role`/`postgres` retained | Preserved (backup tables belong to applied `20261212`/`20261213` migrations; `relacl` restored) |
| `_phase2b_meta`, `_phase2b_acl_backup`, `_phase2b_defacl_backup`, `_phase2b_func_acl_backup`, `_phase2b_policy_backup` | *(Created by migration)* | RLS enabled (0 public policies) + `REVOKE ALL ... FROM PUBLIC, anon, authenticated` | Dropped cleanly in Section 6 of rollback so migration/rollback pair is symmetric & re-runnable |

### B. Function `EXECUTE` Privileges (`pg_proc.proacl`)

| Function | Owner & Security Mode | Current Production ACL (Observed Read-Only) | Post-Migration Intended ACL (`20261214`) | Rollback Outcome |
| --- | --- | --- | --- | --- |
| `public.handle_new_student_user()` | `postgres`, `SECURITY DEFINER` (`prosecdef = true`) | `PUBLIC`, `anon`, `authenticated`, `postgres`, `service_role`: `EXECUTE` | `PUBLIC`, `anon`, `authenticated` **revoked**; owner/`postgres`/`service_role` unaffected | `REVOKE ALL ON FUNCTION` from `PUBLIC/anon/authenticated/service_role`, then exact restore from `_phase2b_func_acl_backup` |
| `public.rls_auto_enable()` | `postgres`, `SECURITY DEFINER` (`prosecdef = true`) | `PUBLIC`, `anon`, `authenticated`, `postgres`, `service_role`: `EXECUTE` | `PUBLIC`, `anon`, `authenticated` **revoked**; owner/`postgres`/`service_role` unaffected | `REVOKE ALL ON FUNCTION` from `PUBLIC/anon/authenticated/service_role`, then exact restore from `_phase2b_func_acl_backup` |

### C. Default Table Privileges (`pg_default_acl` in schema `public`, `defaclobjtype = 'r'`)

| Owner Role | Current Production `pg_default_acl` (Observed Read-Only) | Post-Migration Result When Executed as `postgres` | Rollback Outcome |
| --- | --- | --- | --- |
| `postgres` | `anon`, `authenticated`, `postgres`, `service_role`: `DELETE..UPDATE` (`ALL`) | `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated` (`pg_has_role` = `true`) | Restores exact `postgres` default privileges (including `WITH GRANT OPTION`) from `_phase2b_defacl_backup` |
| `supabase_admin` | `anon`, `authenticated`, `postgres`, `service_role`: `DELETE..UPDATE` (`ALL`) | **Skipped cleanly with `RAISE NOTICE`** (`postgres` is not a superuser or member of `supabase_admin`, so transaction does not fail) | Skipped cleanly with `pg_has_role` guard (was never altered) |

### D. RLS Policies & Foreign-Key Indexes

- **RLS Policies (`student_progress` 4 policies, `student_profiles` 3 policies):** Rewritten to use `(select auth.uid())` while preserving identical ownership predicates (`student_id::text = (select auth.uid())::text` with `(select auth.uid()) IS NOT NULL` on `student_progress`; `(select auth.uid()) = id` on `student_profiles`). Snapshot into `_phase2b_policy_backup` and fully recreated verbatim on rollback.
- **Foreign-Key Indexes:** Adds `idx_classes_board_id` (`public.classes(board_id)`) and `idx_lessons_canonical_lesson_id` (`public.lessons(canonical_lesson_id)`). Both are dropped by rollback Section 1.

---

## 2. Supabase Managed-Role & Event-Trigger Compatibility

Observed live `pg_roles` topology on `ppytyvmaswvvhsxtpwqd`:
- `anon` (`rolsuper=false`, `rolbypassrls=false`, `member_of={}`)
- `authenticated` (`rolsuper=false`, `rolbypassrls=false`, `member_of={}`)
- `authenticator` (`rolsuper=false`, `rolbypassrls=false`, `member_of={anon, authenticated, service_role}`) — PostgREST entry role drops privileges to `anon`/`authenticated`/`service_role` per request JWT; none of those paths rely on `TRUNCATE`, `TRIGGER`, `MAINTAIN`, `REFERENCES`, or `PUBLIC`/`anon`/`authenticated` `EXECUTE` on trigger functions.
- `service_role` (`rolsuper=false`, `rolbypassrls=true`, `member_of={}`) — retains `GRANT ALL` on every public table and is unaffected by the `PUBLIC/anon/authenticated` revocations.
- `postgres` (`rolsuper=false`, `rolbypassrls=true`, `member_of={anon, authenticated, authenticator, pg_create_subscription, pg_monitor, pg_read_all_data, pg_signal_backend, service_role, supabase_privileged_role}`) — retains owner privileges across SQL Editor, `handle_new_student_user()` (via `auth.users` signup trigger), and `rls_auto_enable()` (via `ensure_rls` `ddl_command_end` event trigger). Both trigger invocation paths execute through PostgreSQL trigger dispatch rather than PostgREST RPC `EXECUTE` grants, so revoking `EXECUTE` from `PUBLIC/anon/authenticated` breaks neither user signup profiles nor `ensure_rls`.
- `supabase_admin` (`rolsuper=true`, `rolbypassrls=true`, `member_of={}`) — unaffected; `20261214` guards `ALTER DEFAULT PRIVILEGES` and `REVOKE ALL ON FUNCTION` with `pg_has_role(current_user, ..., 'MEMBER')` so running as Supabase Dashboard `postgres` will not abort with permission denied.

---

## 3. Isolated PostgreSQL Verification Result

Executed via `node .../scratch/pg-test/test_hardening.mjs` (`PostgreSQL 19.0 (PGlite 0.6.3)`): **Exit 0 — `ALL PHASE 2B LEAST-PRIVILEGE HARDENING & ROLLBACK PGLITE TESTS PASSED`**, covering:
- Atomic `BEGIN; ... COMMIT;` application and idempotent rerun protection (backup snapshots frozen once under `_phase2b_meta` `hardening_initialized`)
- Denial of `TRUNCATE` and unauthorized DML across `anon` and `authenticated`
- Authenticated `SELECT` on curriculum/`lessons` and own `student_progress`/`student_profiles` CRUD with cross-user isolation under `(select auth.uid())`
- `service_role` `lessons` cache write compatibility
- `auth.users` insert triggering `handle_new_student_user()` after revoking `PUBLIC`/`anon`/`authenticated` `EXECUTE`
- Exact rollback restoration of policies, table ACLs (`WITH GRANT OPTION`), executable `pg_default_acl` entries, function ACLs, index removal, and `_phase2b_*` backup cleanup.

---

## 4. Approval Verdict
**RECOMMENDED FOR OWNER APPROVAL:** Atomic, idempotent, zero data mutations, verified against live production `relacl`/`proacl`/`pg_default_acl`/`pg_roles` state and PGlite tests. Do not execute without explicit owner approval.
