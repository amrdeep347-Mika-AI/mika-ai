-- ============================================================================
-- MIKA AI — PHASE 2 ROLLBACK & POST-MIGRATION VERIFICATION QUERIES (FINAL)
-- Do NOT run automatically. Use only if reverting Phase 2 migration.
-- Conditional Data-Preserving Rollback:
--   - Restores original NULL-class values & drops added Phase 2 lesson columns.
--   - Restores pre-migration RLS flags, policies, table ACLs (with grant options),
--     functions, triggers (including pg_trigger.tgenabled state), and non-colliding
--     original indexes/constraints.
--   - NOTE on original unique index compatibility: after dropping is_active, all
--     archived duplicate lesson rows become visible again alongside any rows
--     created during Phase 2. If lessons_unique_curriculum_idx was unique and
--     post-migration rows collide with archived rows, Step 4 aborts atomically
--     with a clear diagnostic error rather than silently dropping the index.
--   - Performs a data-preserving partial rollback on student_profiles if it
--     contains user rows (dropping any extra permissive policies and retaining
--     strict per-user RLS on retained data).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PART A: POST-MIGRATION VERIFICATION QUERIES (READ-ONLY)
-- ----------------------------------------------------------------------------
-- 1. Verify all 42 original rows exist (zero deletions):
-- SELECT COUNT(*) AS total_rows,
--        COUNT(*) FILTER (WHERE is_active) AS active_rows,
--        COUNT(*) FILTER (WHERE NOT is_active) AS archived_rows,
--        COUNT(*) FILTER (WHERE is_active AND class IS NULL) AS active_null_class_rows
-- FROM public.lessons;
--
-- 2. Verify Class 1 Shapes and Space has 1 active canonical lesson for each of all 4 topics:
-- SELECT id, class, subject, chapter, topic, is_active, was_null_class, archived_reason,
--        lesson_json->>'title' AS title
-- FROM public.lessons
-- WHERE lower(subject) = 'mathematics'
--   AND lower(chapter) IN ('shapes-and-space', 'shapes and space')
-- ORDER BY topic, is_active DESC, created_at DESC;
--
-- 3. Verify zero duplicate active rows remain:
-- SELECT class, subject, chapter, topic, COUNT(*) AS active_count
-- FROM public.lessons
-- WHERE is_active = true
-- GROUP BY class, subject, chapter, topic
-- HAVING COUNT(*) > 1;
--
-- 4. Verify RLS enabled & policies on all tables:
-- SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled
-- FROM pg_class c
-- JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'public' AND c.relkind = 'r'
-- ORDER BY c.relname;
--
-- SELECT tablename, policyname, cmd, roles, qual
-- FROM pg_policies
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;

-- ----------------------------------------------------------------------------
-- PART B: ATOMIC ROLLBACK (RUN ONLY IF REVERTING PHASE 2 MIGRATION)
-- ----------------------------------------------------------------------------
BEGIN;

-- 0. Guard rollback execution order: 20261213 normalization must be rolled back first if applied
DO $$
BEGIN
  IF to_regclass('public._phase2_lesson_compat_backup') IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot rollback 20261212 while 20261213 compatibility normalization is active. Run 20261213_phase2_lesson_compatibility_normalization.rollback.sql first.';
  END IF;
END $$;

-- 1. Drop partial unique index and progress index added in Phase 2
DROP INDEX IF EXISTS public.lessons_active_unique_curriculum_idx;
DROP INDEX IF EXISTS public.idx_student_progress_student_completed;

-- 2. Drop Phase 2 policies on core tables BEFORE dropping columns (lessons_select_public uses is_active)
DO $$
DECLARE
  tbl text;
  pol record;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['student_progress', 'lessons', 'boards', 'classes', 'subjects', 'chapters', 'topics']
  LOOP
    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
    END LOOP;
  END LOOP;
END $$;

-- 3. Restore original NULL class on promoted Class 1 rows using was_null_class flag,
--    then drop the 4 Phase 2 tracking columns from public.lessons.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'lessons' AND column_name = 'was_null_class'
  ) THEN
    UPDATE public.lessons
    SET class = NULL
    WHERE was_null_class = true
      AND class = 1;
  END IF;
END $$;

ALTER TABLE public.lessons
  DROP COLUMN IF EXISTS was_null_class,
  DROP COLUMN IF EXISTS canonical_lesson_id,
  DROP COLUMN IF EXISTS archived_reason,
  DROP COLUMN IF EXISTS is_active;

-- 4. Restore pre-existing lessons_unique_curriculum_idx (or its backing constraint) if it existed.
--    Note: Dropping is_active in Step 3 makes previously archived duplicates visible again.
--    If lessons_unique_curriculum_idx was UNIQUE and post-migration rows collide with archived
--    rows, PostgreSQL raises unique_violation and this block aborts the entire rollback
--    atomically with a clear diagnostic rather than silently omitting the index.
DO $$
DECLARE
  idx_rec record;
BEGIN
  IF to_regclass('public._phase2_object_backup') IS NOT NULL THEN
    SELECT * INTO idx_rec
    FROM public._phase2_object_backup
    WHERE object_kind = 'index'
      AND object_key = 'public.lessons_unique_curriculum_idx';

    IF FOUND AND idx_rec.existed THEN
      BEGIN
        IF idx_rec.constraint_name IS NOT NULL
           AND idx_rec.constraint_name <> 'lessons_unique_curriculum_idx'
           AND idx_rec.constraint_type IN ('u', 'p')
           AND idx_rec.ddl_statement IS NOT NULL THEN
          EXECUTE idx_rec.ddl_statement;
          EXECUTE format(
            'ALTER TABLE public.lessons ADD CONSTRAINT %I %s USING INDEX lessons_unique_curriculum_idx',
            idx_rec.constraint_name,
            CASE WHEN idx_rec.constraint_type = 'p' THEN 'PRIMARY KEY' ELSE 'UNIQUE' END
          );
        ELSIF idx_rec.constraint_name IS NOT NULL AND idx_rec.constraint_def IS NOT NULL THEN
          EXECUTE format(
            'ALTER TABLE public.lessons ADD CONSTRAINT %I %s',
            idx_rec.constraint_name,
            idx_rec.constraint_def
          );
        ELSIF idx_rec.ddl_statement IS NOT NULL THEN
          EXECUTE idx_rec.ddl_statement;
        ELSE
          RAISE EXCEPTION 'Missing DDL/constraint metadata in _phase2_object_backup for public.lessons_unique_curriculum_idx.';
        END IF;
      EXCEPTION
        WHEN unique_violation THEN
          RAISE EXCEPTION 'Rollback aborted: cannot recreate original unique index/constraint public.lessons_unique_curriculum_idx because visible rows (after removing is_active) violate uniqueness. Resolve colliding rows before retrying rollback. Original error: %', SQLERRM;
      END;
    END IF;
  END IF;
END $$;

-- 5. Restore exact pre-migration RLS enabled/disabled flags & policies on core tables
DO $$
DECLARE
  rls_rec record;
  pol_rec record;
  roles_sql text;
BEGIN
  IF to_regclass('public._phase2_rls_backup') IS NOT NULL THEN
    FOR rls_rec IN
      SELECT table_name, rls_was_enabled
      FROM public._phase2_rls_backup
      WHERE table_name <> 'student_profiles'
    LOOP
      IF rls_rec.rls_was_enabled THEN
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', rls_rec.table_name);
      ELSE
        EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', rls_rec.table_name);
      END IF;
    END LOOP;
  END IF;

  IF to_regclass('public._phase2_policy_backup') IS NOT NULL THEN
    FOR pol_rec IN
      SELECT *
      FROM public._phase2_policy_backup
      WHERE table_name <> 'student_profiles'
    LOOP
      SELECT string_agg(
        CASE WHEN r = 'public' THEN 'PUBLIC' ELSE quote_ident(r) END,
        ', '
      )
      INTO roles_sql
      FROM unnest(pol_rec.roles) AS r;

      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS %s FOR %s TO %s%s%s',
        pol_rec.policyname,
        pol_rec.table_name,
        pol_rec.permissive,
        pol_rec.cmd,
        COALESCE(roles_sql, 'PUBLIC'),
        CASE WHEN pol_rec.qual IS NOT NULL THEN format(' USING (%s)', pol_rec.qual) ELSE '' END,
        CASE WHEN pol_rec.with_check IS NOT NULL THEN format(' WITH CHECK (%s)', pol_rec.with_check) ELSE '' END
      );
    END LOOP;
  END IF;
END $$;

-- 6. Restore or remove auth.users trigger & handle_new_student_user() function
DO $$
DECLARE
  trig_rec record;
  func_rec record;
BEGIN
  DROP TRIGGER IF EXISTS on_auth_user_created_student_profile ON auth.users;

  IF to_regclass('public._phase2_object_backup') IS NOT NULL THEN
    SELECT * INTO func_rec
    FROM public._phase2_object_backup
    WHERE object_kind = 'function'
      AND object_key = 'public.handle_new_student_user';

    IF FOUND AND func_rec.existed AND func_rec.ddl_statement IS NOT NULL THEN
      EXECUTE func_rec.ddl_statement;
    ELSE
      DROP FUNCTION IF EXISTS public.handle_new_student_user();
    END IF;

    SELECT * INTO trig_rec
    FROM public._phase2_object_backup
    WHERE object_kind = 'trigger'
      AND object_key = 'auth.users.on_auth_user_created_student_profile';

    IF FOUND AND trig_rec.existed AND trig_rec.ddl_statement IS NOT NULL THEN
      EXECUTE trig_rec.ddl_statement;
      CASE COALESCE(trig_rec.trigger_enabled, 'O')
        WHEN 'O' THEN
          ALTER TABLE auth.users ENABLE TRIGGER on_auth_user_created_student_profile;
        WHEN 'D' THEN
          ALTER TABLE auth.users DISABLE TRIGGER on_auth_user_created_student_profile;
        WHEN 'A' THEN
          ALTER TABLE auth.users ENABLE ALWAYS TRIGGER on_auth_user_created_student_profile;
        WHEN 'R' THEN
          ALTER TABLE auth.users ENABLE REPLICA TRIGGER on_auth_user_created_student_profile;
        ELSE
          RAISE EXCEPTION 'Unsupported pg_trigger.tgenabled state captured for on_auth_user_created_student_profile: %', trig_rec.trigger_enabled;
      END CASE;
    END IF;
  ELSE
    DROP FUNCTION IF EXISTS public.handle_new_student_user();
  END IF;
END $$;

-- 7. Handle public.student_profiles safely:
--    - If it pre-existed, restore its pre-migration RLS, policies, and exact table ACLs
--      (anon, authenticated, service_role, PUBLIC, including WITH GRANT OPTION).
--    - If it was created by Phase 2 and is empty (0 rows), drop it cleanly.
--    - If it was created by Phase 2 and contains rows, perform a DATA-PRESERVING
--      PARTIAL ROLLBACK: retain the table AND retain ENABLE ROW LEVEL SECURITY +
--      strict per-user policies + strict ACLs so user data is NEVER left unprotected.
DO $$
DECLARE
  tbl_rec record;
  rls_rec record;
  pol_rec record;
  acl_rec record;
  roles_sql text;
  profile_count bigint := 0;
  pre_existed boolean := false;
BEGIN
  IF to_regclass('public.student_profiles') IS NULL THEN
    RETURN;
  END IF;

  IF to_regclass('public._phase2_object_backup') IS NOT NULL THEN
    SELECT * INTO tbl_rec
    FROM public._phase2_object_backup
    WHERE object_kind = 'table'
      AND object_key = 'public.student_profiles';
    pre_existed := COALESCE(tbl_rec.existed, false);
  END IF;

  IF pre_existed THEN
    FOR pol_rec IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'student_profiles'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.student_profiles', pol_rec.policyname);
    END LOOP;

    SELECT * INTO rls_rec
    FROM public._phase2_rls_backup
    WHERE table_name = 'student_profiles';

    IF FOUND THEN
      IF rls_rec.rls_was_enabled THEN
        ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
      ELSE
        ALTER TABLE public.student_profiles DISABLE ROW LEVEL SECURITY;
      END IF;
    END IF;

    FOR pol_rec IN
      SELECT *
      FROM public._phase2_policy_backup
      WHERE table_name = 'student_profiles'
    LOOP
      SELECT string_agg(
        CASE WHEN r = 'public' THEN 'PUBLIC' ELSE quote_ident(r) END,
        ', '
      )
      INTO roles_sql
      FROM unnest(pol_rec.roles) AS r;

      EXECUTE format(
        'CREATE POLICY %I ON public.student_profiles AS %s FOR %s TO %s%s%s',
        pol_rec.policyname,
        pol_rec.permissive,
        pol_rec.cmd,
        COALESCE(roles_sql, 'PUBLIC'),
        CASE WHEN pol_rec.qual IS NOT NULL THEN format(' USING (%s)', pol_rec.qual) ELSE '' END,
        CASE WHEN pol_rec.with_check IS NOT NULL THEN format(' WITH CHECK (%s)', pol_rec.with_check) ELSE '' END
      );
    END LOOP;

    -- Restore exact pre-migration ACLs if _phase2_acl_backup was captured
    IF to_regclass('public._phase2_acl_backup') IS NOT NULL THEN
      REVOKE ALL ON public.student_profiles FROM PUBLIC, anon, authenticated, service_role;

      FOR acl_rec IN
        SELECT grantee, privilege_type, is_grantable
        FROM public._phase2_acl_backup
        WHERE table_name = 'student_profiles'
        ORDER BY grantee, privilege_type
      LOOP
        EXECUTE format(
          'GRANT %s ON public.student_profiles TO %s%s',
          acl_rec.privilege_type,
          CASE WHEN acl_rec.grantee = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(acl_rec.grantee) END,
          CASE WHEN acl_rec.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END
        );
      END LOOP;
    END IF;
  ELSE
    EXECUTE 'SELECT COUNT(*) FROM public.student_profiles' INTO profile_count;
    IF profile_count = 0 THEN
      FOR pol_rec IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'student_profiles'
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.student_profiles', pol_rec.policyname);
      END LOOP;
      DROP TABLE public.student_profiles;
    ELSE
      -- Data-preserving partial rollback: strip ALL policies and restore ONLY strict per-user RLS policies & ACLs
      FOR pol_rec IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'student_profiles'
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.student_profiles', pol_rec.policyname);
      END LOOP;

      ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

      REVOKE ALL ON public.student_profiles FROM PUBLIC, anon, authenticated;
      GRANT SELECT, INSERT, UPDATE ON public.student_profiles TO authenticated;
      GRANT ALL ON public.student_profiles TO service_role;

      CREATE POLICY "student_profiles_select_own"
        ON public.student_profiles
        FOR SELECT
        TO authenticated
        USING (auth.uid() = id);

      CREATE POLICY "student_profiles_insert_own"
        ON public.student_profiles
        FOR INSERT
        TO authenticated
        WITH CHECK (auth.uid() = id);

      CREATE POLICY "student_profiles_update_own"
        ON public.student_profiles
        FOR UPDATE
        TO authenticated
        USING (auth.uid() = id)
        WITH CHECK (auth.uid() = id);

      RAISE NOTICE 'DATA-PRESERVING PARTIAL ROLLBACK: Retained public.student_profiles (% row(s)) with strict per-user RLS policies active.', profile_count;
    END IF;
  END IF;
END $$;

-- 8. Clean up backup metadata tables after restoration
DROP TABLE IF EXISTS public._phase2_acl_backup;
DROP TABLE IF EXISTS public._phase2_object_backup;
DROP TABLE IF EXISTS public._phase2_policy_backup;
DROP TABLE IF EXISTS public._phase2_rls_backup;

COMMIT;
