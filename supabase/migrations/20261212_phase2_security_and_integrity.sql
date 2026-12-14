-- ============================================================================
-- MIKA AI — PHASE 2 SECURITY HARDENING & DATABASE INTEGRITY MIGRATION (FINAL)
-- Prepared after live read-only schema & duplicate inspection.
-- Review carefully and run in Supabase SQL Editor ONLY after explicit approval.
-- SAFE & NON-DESTRUCTIVE:
--   - Wrapped in BEGIN; ... COMMIT; for atomic execution.
--   - Zero DELETE statements.
--   - Zero overwrites of existing lesson_json or student_progress data.
--   - Snapshots pre-migration RLS flags, policies, table ACLs (including grant
--     options), indexes/constraints, functions, triggers, and table existence
--     for rollback.
--   - Preserves at least one active Class 1 canonical lesson per existing topic.
--   - Records was_null_class = true on normalized rows to support conditional rollback.
--   - Idempotent (safe to re-run).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. PRE-FLIGHT READ-ONLY INSPECTION (Run first in SQL Editor to review)
-- ----------------------------------------------------------------------------
-- -- A. Confirm PostgreSQL >= 15 (required for NULLS NOT DISTINCT):
-- SELECT version();
--
-- -- B. Inspect RLS enabled status across public tables:
-- SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
-- FROM pg_class c
-- JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'public' AND c.relkind = 'r'
-- ORDER BY c.relname;
--
-- -- C. Inspect all existing RLS policies:
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;
--
-- -- D. Inspect indexes and constraints on public.lessons (including lessons_unique_curriculum_idx):
-- SELECT i.indexname, ind.indisunique, i.indexdef, c.conname, c.contype, pg_get_constraintdef(c.oid) AS constraint_def
-- FROM pg_indexes i
-- LEFT JOIN pg_class cl ON cl.relname = i.indexname AND cl.relnamespace = 'public'::regnamespace
-- LEFT JOIN pg_index ind ON ind.indexrelid = cl.oid
-- LEFT JOIN pg_constraint c ON c.conindid = cl.oid
-- WHERE i.schemaname = 'public' AND i.tablename = 'lessons'
-- ORDER BY i.indexname;
--
-- -- E. Inspect whether student_profiles, handle_new_student_user(), or trigger pre-exist:
-- SELECT to_regclass('public.student_profiles') AS existing_student_profiles;
-- SELECT n.nspname, p.proname, pg_get_functiondef(p.oid) AS function_def
-- FROM pg_proc p
-- JOIN pg_namespace n ON n.oid = p.pronamespace
-- WHERE n.nspname = 'public' AND p.proname = 'handle_new_student_user' AND p.pronargs = 0;
-- SELECT t.tgname, t.tgenabled, pg_get_triggerdef(t.oid) AS trigger_def
-- FROM pg_trigger t
-- JOIN pg_class c ON c.oid = t.tgrelid
-- JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created_student_profile' AND NOT t.tgisinternal;
--
-- -- F. Inspect table privileges (ACL) for anon, authenticated, service_role, PUBLIC:
-- SELECT c.relname AS table_name,
--        CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee,
--        a.privilege_type,
--        a.is_grantable
-- FROM pg_class c
-- JOIN pg_namespace n ON n.oid = c.relnamespace
-- CROSS JOIN LATERAL aclexplode(c.relacl) AS a
-- LEFT JOIN pg_roles r ON r.oid = a.grantee
-- WHERE n.nspname = 'public'
--   AND c.relname IN ('boards','classes','subjects','chapters','topics','lessons','student_progress','student_profiles')
--   AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated', 'service_role'))
-- ORDER BY c.relname, grantee, a.privilege_type;
--
-- -- G. Inspect duplicate and NULL-class lesson groups:
-- SELECT class, subject, chapter, topic, COUNT(*) AS row_count
-- FROM public.lessons
-- GROUP BY class, subject, chapter, topic
-- HAVING COUNT(*) > 1 OR class IS NULL
-- ORDER BY row_count DESC, class NULLS FIRST, subject, chapter, topic;

BEGIN;

-- ----------------------------------------------------------------------------
-- 0B. SNAPSHOT PRE-MIGRATION RLS, POLICIES & OBJECT DEFINITIONS (IDEMPOTENT)
-- ----------------------------------------------------------------------------
-- All backup tables are RLS-locked with zero public policies (postgres/service_role only).
-- ON CONFLICT DO NOTHING ensures reruns never overwrite the initial pre-migration snapshot.
CREATE TABLE IF NOT EXISTS public._phase2_rls_backup (
  table_name text PRIMARY KEY,
  rls_was_enabled boolean NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public._phase2_rls_backup ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public._phase2_policy_backup (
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

ALTER TABLE public._phase2_policy_backup ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public._phase2_object_backup (
  object_kind text NOT NULL,
  object_key text NOT NULL,
  existed boolean NOT NULL,
  ddl_statement text,
  constraint_name text,
  constraint_type text,
  constraint_def text,
  is_unique boolean,
  trigger_enabled text,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (object_kind, object_key)
);

ALTER TABLE public._phase2_object_backup
  ADD COLUMN IF NOT EXISTS constraint_type text,
  ADD COLUMN IF NOT EXISTS is_unique boolean,
  ADD COLUMN IF NOT EXISTS trigger_enabled text;

ALTER TABLE public._phase2_object_backup ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public._phase2_acl_backup (
  table_name text NOT NULL,
  grantee text NOT NULL,
  privilege_type text NOT NULL,
  is_grantable boolean NOT NULL DEFAULT false,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (table_name, grantee, privilege_type)
);

ALTER TABLE public._phase2_acl_backup ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public._phase2_rls_backup, public._phase2_policy_backup, public._phase2_object_backup, public._phase2_acl_backup FROM PUBLIC, anon, authenticated;

-- Capture all pre-migration snapshots ONCE per Phase 2 lifecycle so reruns of 20261212
-- never record Phase 2's own newly created policies (e.g. lessons_select_public) into backup.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public._phase2_object_backup
    WHERE object_kind = 'snapshot'
      AND object_key = 'phase2_initialized'
  ) THEN
    INSERT INTO public._phase2_rls_backup (table_name, rls_was_enabled)
    SELECT c.relname, c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relname = ANY (ARRAY['student_progress', 'lessons', 'boards', 'classes', 'subjects', 'chapters', 'topics', 'student_profiles'])
    ON CONFLICT (table_name) DO NOTHING;

    INSERT INTO public._phase2_policy_backup (table_name, policyname, permissive, roles, cmd, qual, with_check)
    SELECT p.tablename, p.policyname, p.permissive, p.roles::text[], p.cmd, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = ANY (ARRAY['student_progress', 'lessons', 'boards', 'classes', 'subjects', 'chapters', 'topics', 'student_profiles'])
    ON CONFLICT (table_name, policyname) DO NOTHING;

    -- Snapshot pre-existing lessons_unique_curriculum_idx (and any backing constraint)
    INSERT INTO public._phase2_object_backup (
      object_kind,
      object_key,
      existed,
      ddl_statement,
      constraint_name,
      constraint_type,
      constraint_def,
      is_unique
    )
    SELECT
      'index',
      'public.lessons_unique_curriculum_idx',
      EXISTS (
        SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('i', 'I') AND c.relname = 'lessons_unique_curriculum_idx'
      ),
      (
        SELECT pg_get_indexdef(c.oid)
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('i', 'I') AND c.relname = 'lessons_unique_curriculum_idx'
        LIMIT 1
      ),
      (
        SELECT con.conname
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_constraint con ON con.conindid = c.oid
        WHERE n.nspname = 'public' AND c.relkind IN ('i', 'I') AND c.relname = 'lessons_unique_curriculum_idx'
        LIMIT 1
      ),
      (
        SELECT con.contype::text
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_constraint con ON con.conindid = c.oid
        WHERE n.nspname = 'public' AND c.relkind IN ('i', 'I') AND c.relname = 'lessons_unique_curriculum_idx'
        LIMIT 1
      ),
      (
        SELECT pg_get_constraintdef(con.oid)
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_constraint con ON con.conindid = c.oid
        WHERE n.nspname = 'public' AND c.relkind IN ('i', 'I') AND c.relname = 'lessons_unique_curriculum_idx'
        LIMIT 1
      ),
      (
        SELECT ind.indisunique
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_index ind ON ind.indexrelid = c.oid
        WHERE n.nspname = 'public' AND c.relkind IN ('i', 'I') AND c.relname = 'lessons_unique_curriculum_idx'
        LIMIT 1
      )
    ON CONFLICT (object_kind, object_key) DO NOTHING;

    -- Snapshot whether public.student_profiles pre-existed and its original ACL grants
    INSERT INTO public._phase2_object_backup (object_kind, object_key, existed)
    VALUES (
      'table',
      'public.student_profiles',
      to_regclass('public.student_profiles') IS NOT NULL
    )
    ON CONFLICT (object_kind, object_key) DO NOTHING;

    INSERT INTO public._phase2_acl_backup (table_name, grantee, privilege_type, is_grantable)
    SELECT
      c.relname,
      CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee,
      a.privilege_type,
      a.is_grantable
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(c.relacl) AS a
    LEFT JOIN pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relname = 'student_profiles'
      AND (
        a.grantee = 0
        OR r.rolname = ANY (ARRAY['anon', 'authenticated', 'service_role'])
      )
    ON CONFLICT (table_name, grantee, privilege_type)
    DO UPDATE SET is_grantable = (public._phase2_acl_backup.is_grantable OR EXCLUDED.is_grantable);

    -- Snapshot whether public.handle_new_student_user() pre-existed (and its exact DDL)
    INSERT INTO public._phase2_object_backup (object_kind, object_key, existed, ddl_statement)
    SELECT
      'function',
      'public.handle_new_student_user',
      EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'handle_new_student_user' AND p.pronargs = 0
      ),
      (
        SELECT pg_get_functiondef(p.oid)
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'handle_new_student_user' AND p.pronargs = 0
        LIMIT 1
      )
    ON CONFLICT (object_kind, object_key) DO NOTHING;

    -- Snapshot whether auth.users trigger on_auth_user_created_student_profile pre-existed (and its tgenabled state)
    INSERT INTO public._phase2_object_backup (object_kind, object_key, existed, ddl_statement, trigger_enabled)
    SELECT
      'trigger',
      'auth.users.on_auth_user_created_student_profile',
      EXISTS (
        SELECT 1 FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created_student_profile' AND NOT t.tgisinternal
      ),
      (
        SELECT pg_get_triggerdef(t.oid)
        FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created_student_profile' AND NOT t.tgisinternal
        LIMIT 1
      ),
      (
        SELECT t.tgenabled::text
        FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created_student_profile' AND NOT t.tgisinternal
        LIMIT 1
      )
    ON CONFLICT (object_kind, object_key) DO NOTHING;

    INSERT INTO public._phase2_object_backup (object_kind, object_key, existed)
    VALUES ('snapshot', 'phase2_initialized', true)
    ON CONFLICT (object_kind, object_key) DO NOTHING;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 1. STUDENT PROGRESS: STRICT ROW-LEVEL SECURITY & OWNERSHIP
-- ----------------------------------------------------------------------------
-- Preserves existing legacy row (student_id = 'demo-student') while blocking
-- all unauthenticated and cross-student reads/writes.
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'student_progress'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.student_progress', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "student_progress_select_own"
  ON public.student_progress
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND student_id::text = auth.uid()::text);

CREATE POLICY "student_progress_insert_own"
  ON public.student_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND student_id::text = auth.uid()::text);

CREATE POLICY "student_progress_update_own"
  ON public.student_progress
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL AND student_id::text = auth.uid()::text)
  WITH CHECK (auth.uid() IS NOT NULL AND student_id::text = auth.uid()::text);

CREATE POLICY "student_progress_delete_own"
  ON public.student_progress
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL AND student_id::text = auth.uid()::text);

CREATE INDEX IF NOT EXISTS idx_student_progress_student_completed
  ON public.student_progress (student_id, completed_at DESC);

-- ----------------------------------------------------------------------------
-- 2. LESSONS CACHE: NORMALIZE CLASS 1 CANONICALS + SOFT-ARCHIVE DUPLICATES
-- ----------------------------------------------------------------------------
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'lessons'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.lessons', pol.policyname);
  END LOOP;
END $$;

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS archived_reason text,
  ADD COLUMN IF NOT EXISTS canonical_lesson_id uuid REFERENCES public.lessons(id),
  ADD COLUMN IF NOT EXISTS was_null_class boolean NOT NULL DEFAULT false;

-- Read-only public SELECT for active lessons only; archived rows visible only to service_role.
CREATE POLICY "lessons_select_public"
  ON public.lessons
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Precondition (NULL-class archive protection):
-- Ensure all 4 required Class 1 Shapes and Space topics exist in curriculum tables, AND
-- abort the transaction if ANY active NULL-class lesson exists outside the expected
-- legacy Class 1 Mathematics Shapes and Space dataset.
DO $$
DECLARE
  missing_curr_topics text;
  unexpected_null_count integer;
  unexpected_null_sample text;
BEGIN
  SELECT string_agg(req_slug, ', ' ORDER BY req_slug)
  INTO missing_curr_topics
  FROM unnest(ARRAY[
    'identifying-shapes',
    'inside-and-outside',
    'near-and-far',
    'top-and-bottom'
  ]) AS req_slug
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.topics t
    JOIN public.chapters ch ON ch.id = t.chapter_id
    JOIN public.subjects s ON s.id = ch.subject_id
    JOIN public.classes cl ON cl.id = s.class_id
    WHERE cl.class_number = 1
      AND s.slug = 'mathematics'
      AND ch.slug = 'shapes-and-space'
      AND lower(t.slug) = req_slug
  );

  IF missing_curr_topics IS NOT NULL THEN
    RAISE EXCEPTION 'Precondition failed: Class 1 Mathematics shapes-and-space curriculum missing expected topic(s): %', missing_curr_topics;
  END IF;

  SELECT
    COUNT(*),
    string_agg(format('%s (%s / %s / %s)', l.id, l.subject, l.chapter, l.topic), '; ' ORDER BY l.id)
  INTO unexpected_null_count, unexpected_null_sample
  FROM public.lessons l
  WHERE l.class IS NULL
    AND l.is_active = true
    AND NOT (
      lower(l.subject) = 'mathematics'
      AND lower(l.chapter) = 'shapes-and-space'
      AND lower(l.topic) = ANY (ARRAY[
        'identifying-shapes',
        'inside-and-outside',
        'near-and-far',
        'top-and-bottom'
      ])
    );

  IF unexpected_null_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: Found % unexpected active NULL-class lesson(s) outside legacy Class 1 Shapes and Space: %', unexpected_null_count, unexpected_null_sample;
  END IF;
END $$;

-- Step 2A: For NULL-class mathematics/shapes-and-space topics that DO NOT yet have an
-- active Class 1 row (inside-and-outside, near-and-far, top-and-bottom), confirm the
-- topic exists in Class 1 Mathematics and promote the newest row to class = 1.
WITH class1_shapes_topics AS (
  SELECT t.slug AS topic_slug
  FROM public.topics t
  JOIN public.chapters ch ON ch.id = t.chapter_id
  JOIN public.subjects s ON s.id = ch.subject_id
  JOIN public.classes cl ON cl.id = s.class_id
  WHERE cl.class_number = 1
    AND s.slug = 'mathematics'
    AND ch.slug = 'shapes-and-space'
),
missing_class1_candidates AS (
  SELECT
    l.id,
    l.topic,
    ROW_NUMBER() OVER (
      PARTITION BY l.subject, l.chapter, l.topic
      ORDER BY l.created_at DESC, l.id DESC
    ) AS rn
  FROM public.lessons l
  JOIN class1_shapes_topics c1t ON lower(c1t.topic_slug) = lower(l.topic)
  WHERE l.class IS NULL
    AND lower(l.subject) = 'mathematics'
    AND lower(l.chapter) = 'shapes-and-space'
    AND l.is_active = true
    AND NOT EXISTS (
      SELECT 1
      FROM public.lessons existing_c1
      WHERE existing_c1.class = 1
        AND lower(existing_c1.subject) = lower(l.subject)
        AND lower(existing_c1.chapter) = lower(l.chapter)
        AND lower(existing_c1.topic) = lower(l.topic)
        AND existing_c1.is_active = true
    )
)
UPDATE public.lessons l
SET
  class = 1,
  was_null_class = true
FROM missing_class1_candidates m
WHERE l.id = m.id
  AND m.rn = 1
  AND l.class IS NULL;

-- Step 2B: Soft-archive any remaining NULL-class rows (e.g. the 10 NULL identifying-shapes
-- rows and the 5 older NULL inside-and-outside rows) and link them to their Class 1 canonical.
WITH remaining_nulls AS (
  SELECT
    n.id,
    (
      SELECT c.id
      FROM public.lessons c
      WHERE c.class IS NOT NULL
        AND c.is_active = true
        AND lower(c.subject) = lower(n.subject)
        AND lower(c.chapter) = lower(n.chapter)
        AND lower(c.topic) = lower(n.topic)
      ORDER BY c.created_at DESC, c.id DESC
      LIMIT 1
    ) AS target_canonical_id
  FROM public.lessons n
  WHERE n.class IS NULL
    AND n.is_active = true
)
UPDATE public.lessons l
SET
  is_active = false,
  was_null_class = true,
  archived_reason = COALESCE(NULLIF(l.archived_reason, ''), 'duplicate_legacy_null_class'),
  canonical_lesson_id = COALESCE(l.canonical_lesson_id, rn.target_canonical_id)
FROM remaining_nulls rn
WHERE l.id = rn.id;

-- Verify no NULL-class row was archived without a valid surviving canonical lesson.
DO $$
DECLARE
  orphan_archived_nulls integer;
BEGIN
  SELECT COUNT(*) INTO orphan_archived_nulls
  FROM public.lessons
  WHERE was_null_class = true
    AND is_active = false
    AND canonical_lesson_id IS NULL;

  IF orphan_archived_nulls > 0 THEN
    RAISE EXCEPTION 'Aborting: % archived NULL-class row(s) had no surviving canonical lesson.', orphan_archived_nulls;
  END IF;
END $$;

-- Step 2C: Soft-archive older duplicates for non-NULL class rows (e.g. 13 older copies of
-- 6 / mathematics / fractions / introduction), retaining the newest row as active.
WITH ranked_non_null AS (
  SELECT
    id,
    FIRST_VALUE(id) OVER (
      PARTITION BY class, subject, chapter, topic
      ORDER BY created_at DESC, id DESC
    ) AS canonical_id,
    ROW_NUMBER() OVER (
      PARTITION BY class, subject, chapter, topic
      ORDER BY created_at DESC, id DESC
    ) AS rn
  FROM public.lessons
  WHERE class IS NOT NULL
    AND is_active = true
)
UPDATE public.lessons l
SET
  is_active = false,
  archived_reason = COALESCE(NULLIF(l.archived_reason, ''), 'duplicate_legacy_superseded'),
  canonical_lesson_id = COALESCE(l.canonical_lesson_id, r.canonical_id)
FROM ranked_non_null r
WHERE l.id = r.id
  AND r.rn > 1
  AND l.is_active = true;

-- Step 2D: Safely drop lessons_unique_curriculum_idx (whether constraint-backed or standalone)
-- and enforce uniqueness across all active lessons with NULLS NOT DISTINCT (PG 15+).
DO $$
DECLARE
  backing_constraint text;
BEGIN
  SELECT con.conname INTO backing_constraint
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_constraint con ON con.conindid = c.oid
  WHERE n.nspname = 'public'
    AND c.relkind IN ('i', 'I')
    AND c.relname = 'lessons_unique_curriculum_idx'
  LIMIT 1;

  IF backing_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.lessons DROP CONSTRAINT IF EXISTS %I', backing_constraint);
  ELSE
    DROP INDEX IF EXISTS public.lessons_unique_curriculum_idx;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS lessons_active_unique_curriculum_idx
  ON public.lessons (class, subject, chapter, topic)
  NULLS NOT DISTINCT
  WHERE is_active = true;

-- Exact Class 1 topic validation: verify via curriculum tables that each of the
-- 4 required Class 1 Mathematics Shapes and Space topics individually has an active
-- lesson, and that zero active NULL-class lessons remain.
DO $$
DECLARE
  missing_c1_topics text;
  active_null_rows integer;
BEGIN
  WITH class1_curr AS (
    SELECT
      t.slug AS topic_slug,
      t.name AS topic_name,
      s.slug AS subject_slug,
      s.name AS subject_name,
      ch.slug AS chapter_slug,
      ch.name AS chapter_name
    FROM public.topics t
    JOIN public.chapters ch ON ch.id = t.chapter_id
    JOIN public.subjects s ON s.id = ch.subject_id
    JOIN public.classes cl ON cl.id = s.class_id
    WHERE cl.class_number = 1
      AND s.slug = 'mathematics'
      AND ch.slug = 'shapes-and-space'
  ),
  required_topics AS (
    SELECT req_slug
    FROM unnest(ARRAY[
      'identifying-shapes',
      'inside-and-outside',
      'near-and-far',
      'top-and-bottom'
    ]) AS req_slug
  )
  SELECT string_agg(r.req_slug, ', ' ORDER BY r.req_slug)
  INTO missing_c1_topics
  FROM required_topics r
  LEFT JOIN class1_curr c ON lower(c.topic_slug) = r.req_slug
  WHERE c.topic_slug IS NULL
     OR NOT EXISTS (
       SELECT 1
       FROM public.lessons l
       WHERE l.is_active = true
         AND l.class = 1
         AND lower(l.subject) IN (lower(c.subject_slug), lower(c.subject_name))
         AND lower(l.chapter) IN (lower(c.chapter_slug), lower(c.chapter_name))
         AND lower(l.topic) IN (lower(c.topic_slug), lower(c.topic_name))
     );

  IF missing_c1_topics IS NOT NULL THEN
    RAISE EXCEPTION 'Missing active Class 1 Mathematics Shapes and Space lesson(s) for required curriculum topic(s): %', missing_c1_topics;
  END IF;

  SELECT COUNT(*) INTO active_null_rows
  FROM public.lessons
  WHERE is_active = true
    AND class IS NULL;

  IF active_null_rows > 0 THEN
    RAISE EXCEPTION 'Expected 0 active NULL-class lessons, found %', active_null_rows;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. CURRICULUM TABLES: PUBLIC READ-ONLY RLS
-- ----------------------------------------------------------------------------
ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl text;
  pol record;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['boards', 'classes', 'subjects', 'chapters', 'topics']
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

CREATE POLICY "boards_read_all" ON public.boards FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "classes_read_all" ON public.classes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "subjects_read_all" ON public.subjects FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "chapters_read_all" ON public.chapters FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "topics_read_all" ON public.topics FOR SELECT TO anon, authenticated USING (true);

-- ----------------------------------------------------------------------------
-- 4. STUDENT PROFILES: OWNED USER METADATA TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  board text NOT NULL DEFAULT 'CBSE',
  class_number integer NOT NULL DEFAULT 6 CHECK (class_number BETWEEN 1 AND 12),
  teaching_language text NOT NULL DEFAULT 'English',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.student_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.student_profiles TO authenticated;
GRANT ALL ON public.student_profiles TO service_role;

-- Drop ALL pre-existing policies on student_profiles (snapshotted in Section 0B)
-- so no additional permissive policy can bypass strict per-user ownership.
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'student_profiles'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.student_profiles', pol.policyname);
  END LOOP;
END $$;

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

DO $$
DECLARE extra_pols text;
BEGIN
  SELECT string_agg(policyname, ', ' ORDER BY policyname)
  INTO extra_pols
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'student_profiles'
    AND policyname <> ALL (ARRAY[
      'student_profiles_select_own',
      'student_profiles_insert_own',
      'student_profiles_update_own'
    ]);

  IF extra_pols IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected policies present on public.student_profiles: %', extra_pols;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_student_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.student_profiles (id, first_name, last_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_student_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_student_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_student_user();

COMMIT;
# MIKA AI — FINAL END-TO-END AUTONOMOUS COMPLETION MISSION

You are the lead software architect, senior full-stack engineer, database administrator, security engineer, QA engineer, and deployment engineer responsible for completing Mika AI.

Your mission is to take the existing Mika AI project from its current state to a fully tested, secure, production-ready educational platform.

Work autonomously. Inspect the existing project, understand its architecture, identify incomplete work, fix defects, run tests, update documentation, and maintain a clear record of every change.

Do not repeatedly ask me questions about routine engineering decisions. Make sensible, safe technical decisions yourself.

However, never perform irreversible production operations, spend money, or make legal or external account changes without my explicit approval.

---

# 1. PROJECT VISION

Mika AI is an AI-powered personal education platform.

**Brand:** Mika AI  
**Tagline:** Your Personal AI Teacher

The platform should support:

- NCERT Classes 1–12.
- Class-wise and subject-wise learning.
- Chapter-wise and topic-wise lessons.
- Hindi and English learning experiences.
- AI-generated explanations.
- Interactive teaching and animations.
- Exercises, quizzes, and assessments.
- Student progress tracking.
- Personalized learning recommendations.
- Student dashboards.
- Mobile and desktop experiences.
- A free-to-start beta experience.

The platform must provide accurate educational content. Never invent official NCERT chapters, topics, textbook editions, or syllabus coverage.

---

# 2. FIRST PRIORITY: DATABASE BACKUP AND RECOVERY

Current status: BACKUP READINESS = FAIL.

The Supabase organization is currently on the Free plan, and PostgreSQL client tools were not found on the workstation.

Your first task is to resolve this blocker.

1. Inspect the Windows environment.
2. Install PostgreSQL 17 client tools if permitted and technically possible.
3. Verify `pg_dump`, `pg_restore`, `psql`, and `createdb`.
4. Verify that the client tools are compatible with the live PostgreSQL server.
5. Review the Supabase connection configuration without exposing credentials.
6. Create a fresh, secure production backup using an appropriate Supabase-supported backup method.
7. Verify the backup archive.
8. Restore the backup into an isolated local test database.
9. Validate:
   - Tables and schemas.
   - Row counts.
   - Constraints and indexes.
   - Foreign keys and relationships.
   - Application data.
   - Authentication-related data and recovery limitations.
   - Essential functions and triggers.
10. Document any Supabase-managed objects that cannot be fully restored locally.
11. Verify the recovery process, not merely the existence of a backup.
12. Remove temporary test databases only after successful validation.

Never upgrade Supabase, purchase a subscription, or spend money automatically.

If the backup cannot be completed, clearly identify the exact blocker and provide the minimum action required from me.

Do not mark backup readiness PASS without a successful real backup and isolated restore verification.

---

# 3. DATABASE SECURITY AND PHASE 2B

Review these existing files:

- `20261214_phase2_least_privilege_hardening.sql`
- `20261214_phase2_least_privilege_hardening.rollback.sql`
- `MIKA_PHASE2B_SECURITY_APPROVAL_REPORT.md`
- `MIKA_CONTROLLED_EXECUTION_RUNBOOK.md`

The latest report recorded:

SECURITY MIGRATION: PASS

The migration has passed isolated PGlite testing and was independently reviewed.

Your responsibilities:

1. Recheck migration and rollback scripts.
2. Verify table privileges.
3. Verify function permissions.
4. Verify RLS policies.
5. Verify student data isolation.
6. Verify service-role access.
7. Verify signup trigger functionality.
8. Verify authenticated progress writes.
9. Verify unauthorized users cannot access another student's progress.
10. Verify rollback behavior.

Do not unnecessarily rewrite an already validated migration.

Prepare the exact production execution instructions and read-only verification queries.

Do not execute the migration in production without my explicit approval.

---

# 4. NCERT CURRICULUM: CLASSES 1–12

Review:

- `src/lib/curriculum/ncertCatalog.ts`
- `scripts/build-ncert-curriculum-artifacts.ts`
- `supabase/seed/20261216_ncert_classes_1_to_12_curriculum.sql`
- `supabase/seed/20261216_ncert_classes_1_to_12_curriculum.rollback.sql`
- `MIKA_NCERT_CURRICULUM_REPORT.md`

Latest reported verified catalog:

- 57 subjects.
- 677 chapters.
- 698 topics.
- 12 classes.

Some curriculum items remain unverified and must not be presented as verified NCERT coverage.

The previous defects were:

- Existing subject records were being updated.
- Class 1 Math-Magic and Joyful Mathematics editions were being mixed.

These were reportedly fixed.

Your responsibilities:

1. Independently inspect the updated curriculum catalog.
2. Verify all subject, chapter, and topic relationships.
3. Verify textbook editions and chapter numbering.
4. Keep different textbook editions separate.
5. Verify Class 1 Math-Magic and Joyful Mathematics independently.
6. Verify seed SQL is strictly additive.
7. Verify existing records are never unintentionally modified.
8. Verify repeated imports are idempotent.
9. Verify rollback restores the exact original database snapshot.
10. Verify existing lessons and student progress remain untouched.
11. Verify curriculum coverage against authoritative NCERT material.
12. Maintain a clear distinction between VERIFIED and UNVERIFIED content.

Run all relevant tests using both minimal and realistic production database snapshots.

Never claim complete NCERT coverage unless it has been verified.

Do not execute the production curriculum seed without my explicit approval.

---

# 5. COMPLETE APPLICATION AUDIT

Inspect the entire repository, not just previously modified files.

Review:

- Homepage.
- Authentication.
- Signup and login.
- Password reset.
- Onboarding.
- Student dashboard.
- Class selection.
- Subject selection.
- Chapter selection.
- Topic selection.
- Classroom.
- AI teaching.
- Hindi/English switching.
- Quiz system.
- Homework and exercises.
- Student progress.
- XP and streaks.
- Badges.
- Recommendations.
- Profile management.
- Pricing pages.
- Legal pages.
- API routes.
- Database queries.
- Error handling.
- Loading states.
- Mobile layouts.
- SEO and metadata.

Fix all genuine bugs.

Remove dead code, duplicate logic, unused components, broken links, placeholder functionality, and misleading claims.

Do not introduce unnecessary architectural rewrites.

---

# 6. AI TEACHING EXPERIENCE

Make Mika AI a genuinely useful personal teacher.

Verify:

1. AI explanations are relevant to the selected class and topic.
2. Hindi and English responses work correctly.
3. Students can ask follow-up questions.
4. Explanations are age-appropriate.
5. AI does not invent textbook facts or references.
6. Lesson content is saved and retrieved reliably.
7. Gemini failures have appropriate fallback behavior.
8. API requests have appropriate timeouts, retries, validation, and rate limits.
9. API keys are never exposed to the browser.
10. Student inputs are handled safely.

Check all existing Gemini integrations before introducing new ones.

Do not spend money or increase paid API usage without approval.

---

# 7. STUDENT EXPERIENCE

Verify the complete journey:

Visitor → Demo → Signup → Login → Onboarding → Dashboard → Class → Subject → Chapter → Topic → Lesson → Quiz → Progress.

Requirements:

- Three free demo topics before login, as designed.
- Clear signup and login experience.
- Correct student class detection.
- Persistent student profile.
- Accurate progress saving.
- Correct quiz grading.
- No duplicate XP or completion events.
- Previous/next topic navigation.
- Reliable language switching.
- Useful empty states.
- Appropriate loading and error messages.

Test with multiple student accounts and verify data isolation.

---

# 8. SECURITY AND PRIVACY

Perform a full security review.

Check:

- Authentication.
- Authorization.
- RLS policies.
- API validation.
- Rate limiting.
- Server-side secrets.
- SQL injection risks.
- Cross-student data access.
- Password reset security.
- Signup triggers.
- Session handling.
- CORS and security headers.
- Logging of sensitive information.
- File uploads, if present.
- Abuse prevention.

Fix vulnerabilities where safe.

Never expose passwords, API keys, database URLs, service-role keys, or personal student information in logs or reports.

Do not weaken security to make tests pass.

---

# 9. TESTING AND QUALITY ASSURANCE

Run the complete project test suite.

At minimum:

- `npm run lint`
- `npx tsc --noEmit`
- Production build.
- Unit tests.
- API tests.
- Authentication tests.
- RLS tests.
- Database migration tests.
- Curriculum import tests.
- Curriculum rollback tests.
- Lesson cache tests.
- Student progress tests.
- AI integration tests.
- SEO tests.
- End-to-end tests.

Also test:

- Desktop at 1440px.
- Tablet at 768px.
- Mobile at 375px.
- Mobile navigation.
- Login/signup flows.
- Dashboard.
- Classroom.
- Quiz completion.
- Hindi and English layouts.

Use a real browser where available.

Do not report a visual test as passed if the browser test could not run.

Resolve all critical and high-priority defects before declaring production readiness.

Document any remaining warnings.

---

# 10. UI AND BRAND QUALITY

Maintain Mika AI's premium startup appearance.

Existing design direction:

- Dark background: `#040816`.
- Modern, clean interface.
- Professional typography.
- Responsive layouts.
- Consistent spacing.
- Accessible contrast.
- Smooth but restrained animations.
- Clear educational navigation.

Ensure:

- Homepage looks professional.
- Login/signup cards are polished.
- Demo experience is easy to understand.
- Classroom feels like a real learning environment.
- Dashboard is useful and uncluttered.
- Mobile screens do not overflow or become jumbled.
- Footer remains compact.
- No fake testimonials or fabricated statistics.

Do not change the established branding unnecessarily.

---

# 11. SEO, LEGAL AND OPERATIONAL READINESS

Review:

- Page metadata.
- Open Graph.
- Sitemap.
- Robots.
- Canonical URLs.
- Structured data.
- Health checks.
- Error pages.
- Privacy policy.
- Terms and conditions.
- Refund policy.
- Pricing information.

Identify any legal or compliance content requiring professional review.

Do not invent legal guarantees or claim compliance without evidence.

Prepare hosting, DNS, environment-variable, and deployment documentation.

Do not purchase a domain, hosting plan, SMTP service, or other subscription without approval.

---

# 12. BILLING AND COMMERCIAL LAUNCH

Keep billing disabled.

Verify:

`BILLING_ENABLED=false`

Do not activate payment gateways, subscriptions, webhooks, or paid plans.

Prepare the architecture and documentation for future monetization, but do not:

- Enable live payments.
- Create paid subscriptions.
- Purchase services.
- Change pricing publicly.
- Process real transactions.

Commercial launch will require my approval.

---

# 13. DOCUMENTATION AND PROJECT CLEANUP

Update the existing documentation rather than creating unnecessary duplicate documents.

Maintain:

- `MIKA_AUTONOMOUS_PROGRESS.md`
- `MIKA_TEST_REPORT.md`
- `MIKA_REMAINING_ACTIONS.md`
- `MIKA_DEPLOYMENT_GUIDE.md`
- `MIKA_BACKUP_AND_RECOVERY_CHECKLIST.md`
- `MIKA_CONTROLLED_EXECUTION_RUNBOOK.md`
- `MIKA_NCERT_CURRICULUM_REPORT.md`
- `MIKA_AUTH_AND_CONFIG_GUIDE.md`

For every important change, record:

- What changed.
- Why it changed.
- Files affected.
- Tests executed.
- Test results.
- Remaining risks.
- Whether production is affected.

Keep the Git working tree organized. Do not delete useful project files or existing user data.

---

# 14. PRODUCTION EXECUTION RULES

Follow this exact order:

**Stage 1:** Complete backup and recovery verification.

**Stage 2:** Complete application, security, and database audits.

**Stage 3:** Complete curriculum and rollback verification.

**Stage 4:** Complete automated and browser-based QA.

**Stage 5:** Prepare production migration and seed execution packages.

**Stage 6:** Produce a final production-readiness report.

**Stage 7:** Wait for my explicit approval before production database changes.

**Stage 8:** After approval, execute only the approved production operation and perform its read-only post-checks.

**Stage 9:** Prepare external configuration and deployment steps for my approval.

**Stage 10:** Deploy only after explicit approval.

Never assume that approval for one operation authorizes another.

Never run destructive SQL, migrations, curriculum seeds, production cleanup, or rollback scripts without explicit approval.

Never overwrite production data.

Never claim success based only on simulated tests.

---

# 15. AUTONOMOUS WORK RULES

You should autonomously:

- Inspect files.
- Find defects.
- Edit application code.
- Improve architecture where justified.
- Write and run tests.
- Fix test failures.
- Verify migrations locally.
- Improve documentation.
- Prepare deployment packages.
- Maintain progress reports.

Do not stop just because a routine engineering task requires multiple steps.

If a tool fails, investigate the failure and try a safe alternative.

If a test fails, diagnose and fix it rather than hiding or skipping it.

If a task cannot be completed because of permissions, unavailable software, external account access, or owner approval, document the exact blocker and continue with independent tasks.

Do not fabricate test results or claim commands ran successfully when they did not.

---

# 16. FINAL ACCEPTANCE CRITERIA

Mika AI can be declared technically production-ready only when the following are independently demonstrated:

| Area | Required result |
|---|---|
| Backup | Real backup and isolated restore verified |
| Database security | Security checks pass |
| Curriculum | Verified catalog and relationships |
| Rollback | Exact restoration demonstrated |
| Authentication | Login/signup/reset work |
| Student privacy | RLS isolation verified |
| AI teaching | Hindi and English flows work |
| Student progress | Persistence and isolation work |
| UI | Desktop, tablet, mobile tested |
| APIs | Validation, rate limits, and errors verified |
| Build | Production build succeeds |
| Tests | Critical and high-priority tests pass |
| SEO | Technical checks pass |
| Billing | Remains disabled |
| Deployment | Prepared and awaiting approval |

Use these exact final statuses:

- BACKUP READINESS: PASS / FAIL
- SECURITY: PASS / FAIL
- CURRICULUM: PASS / FAIL
- ROLLBACK SAFETY: PASS / FAIL
- AUTHENTICATION: PASS / FAIL
- STUDENT DATA ISOLATION: PASS / FAIL
- AI TEACHING: PASS / FAIL
- STUDENT EXPERIENCE: PASS / FAIL
- MOBILE RESPONSIVENESS: PASS / FAIL / NOT VERIFIED
- BUILD AND TESTS: PASS / FAIL
- SEO: PASS / FAIL
- BILLING SAFETY: PASS / FAIL
- PRODUCTION EXECUTION: APPROVED / NOT APPROVED

A single critical failure means production readiness cannot be declared.

# FINAL INSTRUCTION

Start by inspecting the current repository and all existing reports.

Use the latest actual project state, not assumptions from old reports.

Work autonomously through every safe and available task. Do not repeatedly ask me for routine decisions.

Protect existing production data above everything else.

My goal is to launch Mika AI as a reliable, secure, accurate, free-to-start education platform for Classes 1–12.

Complete everything that can safely be completed without my intervention.

When you reach a genuine owner-approval boundary, stop only that operation, explain exactly what approval is needed, and continue all other independent work.

At the end, provide one consolidated final report with evidence, completed work, unresolved issues, exact owner actions, and the final production-readiness verdict.