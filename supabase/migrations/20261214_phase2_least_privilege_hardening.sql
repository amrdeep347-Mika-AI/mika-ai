-- ============================================================================
-- MIKA AI — PHASE 2B LEAST-PRIVILEGE & ADVISOR HARDENING MIGRATION
-- Prepared for review and isolated PGlite validation before production approval.
--
-- SAFE & NON-DESTRUCTIVE:
--   - Does NOT modify lessons, curriculum rows, or student_progress data.
--   - Does NOT touch already-applied 20261212 or 20261213 migration files.
--   - Wrapped in BEGIN; ... COMMIT; for atomic execution.
--   - Snapshots pre-hardening table ACLs, pg_default_acl, function EXECUTE ACLs,
--     and RLS policies ONCE into RLS-locked _phase2b_* backup tables.
--   - Idempotent (safe to re-run without corrupting backups).
--
-- ADDRESSES:
--   1. Revokes TRUNCATE, INSERT, UPDATE, DELETE, TRIGGER, MAINTAIN, REFERENCES
--      from anon/authenticated/PUBLIC on public curriculum & lessons tables.
--   2. Revokes all privileges from anon/PUBLIC and TRUNCATE/TRIGGER/MAINTAIN/
--      REFERENCES from authenticated on student_progress & student_profiles.
--   3. Tightens pg_default_acl in public schema (for owner roles held by executor)
--      so future tables do not auto-grant TRUNCATE/DML to anon/authenticated.
--   4. Revokes public EXECUTE on SECURITY DEFINER trigger/event functions
--      (public.handle_new_student_user() and public.rls_auto_enable()).
--   5. Optimizes RLS policies on student_progress & student_profiles using
--      (select auth.uid()) to eliminate auth_rls_initplan per-row re-evaluation.
--   6. Adds covering indexes on classes(board_id) & lessons(canonical_lesson_id).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. PRECONDITION CHECK: ENSURE PHASE 2 SCHEMA IS PRESENT
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  missing_tbl text;
BEGIN
  FOREACH missing_tbl IN ARRAY ARRAY[
    'boards',
    'classes',
    'subjects',
    'chapters',
    'topics',
    'lessons',
    'student_progress',
    'student_profiles'
  ]
  LOOP
    IF to_regclass(format('public.%I', missing_tbl)) IS NULL THEN
      RAISE EXCEPTION 'Required table public.% does not exist. Apply Phase 2 migration first.', missing_tbl;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 1. BACKUP TABLES (RLS-LOCKED, SERVICE_ROLE / OWNER ONLY)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public._phase2b_meta (
  key text PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public._phase2b_acl_backup (
  table_name text NOT NULL,
  grantee text NOT NULL,
  privilege_type text NOT NULL,
  is_grantable boolean NOT NULL DEFAULT false,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (table_name, grantee, privilege_type)
);

CREATE TABLE IF NOT EXISTS public._phase2b_defacl_backup (
  owner_role text NOT NULL,
  schema_name text NOT NULL,
  grantee text NOT NULL,
  privilege_type text NOT NULL,
  is_grantable boolean NOT NULL DEFAULT false,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_role, schema_name, grantee, privilege_type)
);

CREATE TABLE IF NOT EXISTS public._phase2b_func_acl_backup (
  function_sig text NOT NULL,
  grantee text NOT NULL,
  privilege_type text NOT NULL,
  is_grantable boolean NOT NULL DEFAULT false,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (function_sig, grantee, privilege_type)
);

CREATE TABLE IF NOT EXISTS public._phase2b_policy_backup (
  table_name text NOT NULL,
  policyname text NOT NULL,
  permissive text NOT NULL,
  roles text[] NOT NULL,
  cmd text NOT NULL,
  qual text,
  with_check text,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (table_name, policyname)
);

ALTER TABLE public._phase2b_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._phase2b_acl_backup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._phase2b_defacl_backup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._phase2b_func_acl_backup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._phase2b_policy_backup ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public._phase2b_meta,
  public._phase2b_acl_backup,
  public._phase2b_defacl_backup,
  public._phase2b_func_acl_backup,
  public._phase2b_policy_backup
FROM PUBLIC, anon, authenticated;

-- Snapshot pre-hardening state ONCE
DO $$
DECLARE
  fn_oid oid;
  fn_sig text;
  fn_name text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public._phase2b_meta WHERE key = 'hardening_initialized'
  ) THEN
    -- 1A. Snapshot table ACLs
    INSERT INTO public._phase2b_acl_backup (table_name, grantee, privilege_type, is_grantable)
    SELECT
      c.relname,
      CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee,
      a.privilege_type,
      a.is_grantable
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r'::"char", c.relowner))) AS a
    LEFT JOIN pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relname = ANY (ARRAY[
        'boards',
        'classes',
        'subjects',
        'chapters',
        'topics',
        'lessons',
        'student_progress',
        'student_profiles',
        '_phase2_rls_backup',
        '_phase2_policy_backup',
        '_phase2_object_backup',
        '_phase2_acl_backup',
        '_phase2_lesson_compat_backup'
      ])
      AND (a.grantee = 0 OR r.rolname = ANY (ARRAY['anon', 'authenticated', 'service_role']))
    ON CONFLICT (table_name, grantee, privilege_type) DO NOTHING;

    -- 1B. Snapshot pg_default_acl on public tables for target roles
    INSERT INTO public._phase2b_defacl_backup (owner_role, schema_name, grantee, privilege_type, is_grantable)
    SELECT
      pg_get_userbyid(d.defaclrole) AS owner_role,
      n.nspname AS schema_name,
      CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee,
      a.privilege_type,
      a.is_grantable
    FROM pg_default_acl d
    JOIN pg_namespace n ON n.oid = d.defaclnamespace
    CROSS JOIN LATERAL aclexplode(d.defaclacl) AS a
    LEFT JOIN pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public'
      AND d.defaclobjtype = 'r'
      AND (a.grantee = 0 OR r.rolname = ANY (ARRAY['anon', 'authenticated', 'service_role']))
    ON CONFLICT (owner_role, schema_name, grantee, privilege_type) DO NOTHING;

    -- 1C. Snapshot function EXECUTE ACLs for SECURITY DEFINER trigger/event functions
    FOREACH fn_name IN ARRAY ARRAY['handle_new_student_user', 'rls_auto_enable']
    LOOP
      SELECT p.oid, format('public.%I(%s)', p.proname, pg_get_function_identity_arguments(p.oid))
      INTO fn_oid, fn_sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = fn_name AND p.pronargs = 0
      LIMIT 1;

      IF fn_oid IS NOT NULL THEN
        INSERT INTO public._phase2b_func_acl_backup (function_sig, grantee, privilege_type, is_grantable)
        SELECT
          fn_sig,
          CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee,
          a.privilege_type,
          a.is_grantable
        FROM pg_proc p
        CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f'::"char", p.proowner))) AS a
        LEFT JOIN pg_roles r ON r.oid = a.grantee
        WHERE p.oid = fn_oid
          AND (a.grantee = 0 OR r.rolname = ANY (ARRAY['anon', 'authenticated', 'service_role']))
        ON CONFLICT (function_sig, grantee, privilege_type) DO NOTHING;
      END IF;
    END LOOP;

    -- 1D. Snapshot policies on student_progress and student_profiles
    INSERT INTO public._phase2b_policy_backup (table_name, policyname, permissive, roles, cmd, qual, with_check)
    SELECT p.tablename, p.policyname, p.permissive, p.roles::text[], p.cmd, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = ANY (ARRAY['student_progress', 'student_profiles'])
    ON CONFLICT (table_name, policyname) DO NOTHING;

    INSERT INTO public._phase2b_meta (key) VALUES ('hardening_initialized')
    ON CONFLICT (key) DO NOTHING;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. LEAST-PRIVILEGE TABLE GRANTS (REMOVE TRUNCATE & UNNEEDED PRIVILEGES)
-- ----------------------------------------------------------------------------
-- Public curriculum and active lesson catalog: read-only (SELECT) for anon/authenticated.
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['boards', 'classes', 'subjects', 'chapters', 'topics', 'lessons']
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', tbl);
    EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', tbl);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
      EXECUTE format('GRANT ALL ON public.%I TO service_role', tbl);
    END IF;
  END LOOP;
END $$;

-- Private student progress: zero access for anon/PUBLIC; CRUD only (no TRUNCATE/TRIGGER/MAINTAIN) for authenticated.
REVOKE ALL ON public.student_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_progress TO authenticated;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON public.student_progress TO service_role;
  END IF;
END $$;

-- Private student profiles: zero access for anon/PUBLIC; SELECT/INSERT/UPDATE only for authenticated.
REVOKE ALL ON public.student_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.student_profiles TO authenticated;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON public.student_profiles TO service_role;
  END IF;
END $$;

-- Lock Phase 2 backup tables explicitly if present
DO $$
DECLARE
  btbl text;
BEGIN
  FOREACH btbl IN ARRAY ARRAY[
    '_phase2_rls_backup',
    '_phase2_policy_backup',
    '_phase2_object_backup',
    '_phase2_acl_backup',
    '_phase2_lesson_compat_backup'
  ]
  LOOP
    IF to_regclass(format('public.%I', btbl)) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', btbl);
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. TIGHTEN DEFAULT TABLE ACLs IN SCHEMA PUBLIC (FOR EXECUTABLE OWNER ROLES)
-- ----------------------------------------------------------------------------
-- Revokes permissive default table privileges in schema public for owner roles
-- the executing role has membership in (e.g. postgres). Roles outside executor
-- membership (e.g. supabase_admin if non-superuser) emit a clear NOTICE instead
-- of failing the transaction.
DO $$
DECLARE
  rec record;
  target_role text;
  rev_list text[] := ARRAY['PUBLIC'];
BEGIN
  FOREACH target_role IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = target_role) THEN
      rev_list := array_append(rev_list, quote_ident(target_role));
    END IF;
  END LOOP;

  FOR rec IN
    SELECT DISTINCT d.defaclrole, pg_get_userbyid(d.defaclrole) AS owner_role
    FROM pg_default_acl d
    JOIN pg_namespace n ON n.oid = d.defaclnamespace
    WHERE n.nspname = 'public'
      AND d.defaclobjtype = 'r'
  LOOP
    IF pg_has_role(current_user, rec.defaclrole, 'MEMBER') THEN
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON TABLES FROM %s',
        rec.owner_role,
        array_to_string(rev_list, ', ')
      );
    ELSE
      RAISE NOTICE 'Skipping pg_default_acl for role % (executor % lacks membership)', rec.owner_role, current_user;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 4. REVOKE PUBLIC EXECUTE ON SECURITY DEFINER TRIGGER/EVENT FUNCTIONS
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  fn_name text;
  fn_rec record;
  target_role text;
  rev_list text[] := ARRAY['PUBLIC'];
BEGIN
  FOREACH target_role IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = target_role) THEN
      rev_list := array_append(rev_list, quote_ident(target_role));
    END IF;
  END LOOP;

  FOREACH fn_name IN ARRAY ARRAY['handle_new_student_user', 'rls_auto_enable']
  LOOP
    SELECT p.oid, p.proowner, format('public.%I(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) AS fn_sig
    INTO fn_rec
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = fn_name AND p.pronargs = 0
    LIMIT 1;

    IF fn_rec.oid IS NOT NULL THEN
      IF pg_has_role(current_user, fn_rec.proowner, 'MEMBER') THEN
        EXECUTE format(
          'REVOKE ALL ON FUNCTION %s FROM %s',
          fn_rec.fn_sig,
          array_to_string(rev_list, ', ')
        );
      ELSE
        RAISE NOTICE 'Skipping function ACL revoke on % (executor lacks owner membership)', fn_rec.fn_sig;
      END IF;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 5. OPTIMIZE RLS POLICIES WITH (select auth.uid()) (FIX auth_rls_initplan)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "student_progress_select_own" ON public.student_progress;
DROP POLICY IF EXISTS "student_progress_insert_own" ON public.student_progress;
DROP POLICY IF EXISTS "student_progress_update_own" ON public.student_progress;
DROP POLICY IF EXISTS "student_progress_delete_own" ON public.student_progress;

CREATE POLICY "student_progress_select_own"
  ON public.student_progress
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND student_id::text = (select auth.uid())::text);

CREATE POLICY "student_progress_insert_own"
  ON public.student_progress
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL AND student_id::text = (select auth.uid())::text);

CREATE POLICY "student_progress_update_own"
  ON public.student_progress
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND student_id::text = (select auth.uid())::text)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND student_id::text = (select auth.uid())::text);

CREATE POLICY "student_progress_delete_own"
  ON public.student_progress
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND student_id::text = (select auth.uid())::text);

DROP POLICY IF EXISTS "student_profiles_select_own" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_insert_own" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_update_own" ON public.student_profiles;

CREATE POLICY "student_profiles_select_own"
  ON public.student_profiles
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "student_profiles_insert_own"
  ON public.student_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "student_profiles_update_own"
  ON public.student_profiles
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- ----------------------------------------------------------------------------
-- 6. ADD MISSING FOREIGN-KEY INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_classes_board_id
  ON public.classes (board_id);

CREATE INDEX IF NOT EXISTS idx_lessons_canonical_lesson_id
  ON public.lessons (canonical_lesson_id);

COMMIT;
