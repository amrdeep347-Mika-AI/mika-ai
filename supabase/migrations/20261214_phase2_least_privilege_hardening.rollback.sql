-- ============================================================================
-- MIKA AI — PHASE 2B LEAST-PRIVILEGE HARDENING ROLLBACK
-- Use ONLY if reverting 20261214_phase2_least_privilege_hardening.sql.
-- ============================================================================

BEGIN;

-- 1. Drop FK indexes added by 20261214
DROP INDEX IF EXISTS public.idx_classes_board_id;
DROP INDEX IF EXISTS public.idx_lessons_canonical_lesson_id;

-- 2. Restore original RLS policies on student_progress & student_profiles
DO $$
DECLARE
  pol record;
  tbl text;
  roles_sql text;
  stmt text;
BEGIN
  IF to_regclass('public._phase2b_policy_backup') IS NOT NULL THEN
    FOREACH tbl IN ARRAY ARRAY['student_progress', 'student_profiles']
    LOOP
      FOR pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
      END LOOP;
    END LOOP;

    FOR pol IN
      SELECT *
      FROM public._phase2b_policy_backup
      ORDER BY table_name, policyname
    LOOP
      SELECT string_agg(
        CASE WHEN r = 'public' THEN 'PUBLIC' ELSE quote_ident(r) END,
        ', '
      )
      INTO roles_sql
      FROM unnest(pol.roles) AS r;

      stmt := format(
        'CREATE POLICY %I ON public.%I AS %s FOR %s TO %s',
        pol.policyname,
        pol.table_name,
        pol.permissive,
        pol.cmd,
        COALESCE(roles_sql, 'PUBLIC')
      );

      IF pol.qual IS NOT NULL THEN
        stmt := stmt || format(' USING (%s)', pol.qual);
      END IF;
      IF pol.with_check IS NOT NULL THEN
        stmt := stmt || format(' WITH CHECK (%s)', pol.with_check);
      END IF;

      EXECUTE stmt;
    END LOOP;
  END IF;
END $$;

-- 3. Restore original table ACLs (including WITH GRANT OPTION)
DO $$
DECLARE
  tbl text;
  rec record;
  grantee_sql text;
BEGIN
  IF to_regclass('public._phase2b_acl_backup') IS NOT NULL THEN
    FOR tbl IN
      SELECT DISTINCT table_name FROM public._phase2b_acl_backup ORDER BY table_name
    LOOP
      IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
        EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', tbl);
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
          EXECUTE format('REVOKE ALL ON public.%I FROM anon', tbl);
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          EXECUTE format('REVOKE ALL ON public.%I FROM authenticated', tbl);
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
          EXECUTE format('REVOKE ALL ON public.%I FROM service_role', tbl);
        END IF;
      END IF;
    END LOOP;

    FOR rec IN
      SELECT *
      FROM public._phase2b_acl_backup
      ORDER BY table_name, grantee, privilege_type
    LOOP
      IF to_regclass(format('public.%I', rec.table_name)) IS NOT NULL THEN
        grantee_sql := CASE WHEN rec.grantee = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(rec.grantee) END;
        IF rec.grantee = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = rec.grantee) THEN
          EXECUTE format(
            'GRANT %s ON public.%I TO %s%s',
            rec.privilege_type,
            rec.table_name,
            grantee_sql,
            CASE WHEN rec.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END
          );
        END IF;
      END IF;
    END LOOP;
  END IF;
END $$;

-- 4. Restore pg_default_acl grants for roles executable by current_user
DO $$
DECLARE
  rec record;
  grantee_sql text;
BEGIN
  IF to_regclass('public._phase2b_defacl_backup') IS NOT NULL THEN
    FOR rec IN
      SELECT *
      FROM public._phase2b_defacl_backup
      ORDER BY owner_role, grantee, privilege_type
    LOOP
      IF EXISTS (
        SELECT 1 FROM pg_roles r
        WHERE r.rolname = rec.owner_role
          AND pg_has_role(current_user, r.oid, 'MEMBER')
      ) THEN
        grantee_sql := CASE WHEN rec.grantee = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(rec.grantee) END;
        IF rec.grantee = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = rec.grantee) THEN
          EXECUTE format(
            'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT %s ON TABLES TO %s%s',
            rec.owner_role,
            rec.schema_name,
            rec.privilege_type,
            grantee_sql,
            CASE WHEN rec.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END
          );
        END IF;
      END IF;
    END LOOP;
  END IF;
END $$;

-- 5. Restore original function EXECUTE ACLs
DO $$
DECLARE
  fn_sig text;
  rec record;
  grantee_sql text;
BEGIN
  IF to_regclass('public._phase2b_func_acl_backup') IS NOT NULL THEN
    FOR fn_sig IN
      SELECT DISTINCT function_sig FROM public._phase2b_func_acl_backup ORDER BY function_sig
    LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn_sig);
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn_sig);
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', fn_sig);
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM service_role', fn_sig);
      END IF;
    END LOOP;

    FOR rec IN
      SELECT *
      FROM public._phase2b_func_acl_backup
      ORDER BY function_sig, grantee, privilege_type
    LOOP
      grantee_sql := CASE WHEN rec.grantee = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(rec.grantee) END;
      IF rec.grantee = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = rec.grantee) THEN
        EXECUTE format(
          'GRANT %s ON FUNCTION %s TO %s%s',
          rec.privilege_type,
          rec.function_sig,
          grantee_sql,
          CASE WHEN rec.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END
        );
      END IF;
    END LOOP;
  END IF;
END $$;

-- 6. Clean up Phase 2B backup tables so migration/rollback pair stays symmetric & re-runnable
DROP TABLE IF EXISTS public._phase2b_policy_backup;
DROP TABLE IF EXISTS public._phase2b_func_acl_backup;
DROP TABLE IF EXISTS public._phase2b_defacl_backup;
DROP TABLE IF EXISTS public._phase2b_acl_backup;
DROP TABLE IF EXISTS public._phase2b_meta;

COMMIT;
