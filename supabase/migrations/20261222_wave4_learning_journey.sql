-- ============================================================================
-- MIKA AI — WAVE 4 STUDENT SUCCESS & PERSONALISED LEARNING JOURNEY MIGRATION
-- Prepared for isolated PostgreSQL 17 validation before owner production approval.
--
-- SAFETY & LEAST-PRIVILEGE GUARANTEES:
--   - Strictly additive & idempotent; wrapped in BEGIN; ... COMMIT;.
--   - Does NOT modify or delete existing rows in curriculum tables, lessons,
--     student_profiles, or student_progress.
--   - Preserves Phase 2B least-privilege posture:
--       * RLS enabled immediately on all new tables.
--       * Policies use (select auth.uid()) = student_id for authenticated ONLY.
--       * Zero privileges granted to PUBLIC or anon.
--       * Zero TRUNCATE / TRIGGER / REFERENCES grants for authenticated.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. PRECONDITION CHECK
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  req_tbl text;
BEGIN
  FOREACH req_tbl IN ARRAY ARRAY['student_profiles', 'student_progress']
  LOOP
    IF to_regclass(format('public.%I', req_tbl)) IS NULL THEN
      RAISE EXCEPTION 'Required table public.% is missing. Apply Phase 2 schema first.', req_tbl;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 1. SAFE ADDITIVE PREFERENCES ON student_profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.student_profiles
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS daily_revision_cap smallint NOT NULL DEFAULT 4;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'student_profiles_daily_revision_cap_check'
      AND conrelid = 'public.student_profiles'::regclass
  ) THEN
    ALTER TABLE public.student_profiles
      ADD CONSTRAINT student_profiles_daily_revision_cap_check
      CHECK (daily_revision_cap BETWEEN 2 AND 8);
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. APPEND-ONLY STUDENT LEARNING EVENTS (QUIZ ATTEMPTS, REVISIONS, STUDY TIME)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_learning_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_event_id text,
  concept_key text NOT NULL CHECK (char_length(trim(concept_key)) BETWEEN 3 AND 300),
  class_number smallint NOT NULL CHECK (class_number BETWEEN 1 AND 12),
  subject_slug text NOT NULL CHECK (char_length(trim(subject_slug)) BETWEEN 1 AND 120),
  chapter_slug text NOT NULL CHECK (char_length(trim(chapter_slug)) BETWEEN 1 AND 160),
  topic_slug text NOT NULL CHECK (char_length(trim(topic_slug)) BETWEEN 1 AND 160),
  event_type text NOT NULL CHECK (
    event_type IN (
      'quiz_attempt',
      'spaced_review',
      'mistake_recorded',
      'mistake_resolved',
      'study_session',
      'strategy_feedback'
    )
  ),
  score integer CHECK (score IS NULL OR score >= 0),
  total_questions integer CHECK (total_questions IS NULL OR total_questions >= 0),
  accuracy_pct smallint CHECK (accuracy_pct IS NULL OR accuracy_pct BETWEEN 0 AND 100),
  had_high_confidence_miss boolean NOT NULL DEFAULT false,
  duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 1 AND 7200),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_learning_events_score_le_total
    CHECK (score IS NULL OR total_questions IS NULL OR score <= total_questions)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_learning_events_student_client_id
  ON public.student_learning_events (student_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_learning_events_student_occurred
  ON public.student_learning_events (student_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_learning_events_student_concept
  ON public.student_learning_events (student_id, concept_key, occurred_at DESC);

-- ----------------------------------------------------------------------------
-- 3. STRUCTURED STUDENT LEARNING GOALS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_learning_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_type text NOT NULL CHECK (
    goal_type IN (
      'daily_topics',
      'weekly_days',
      'weekly_topics',
      'chapter_mastery',
      'subject_target',
      'personal_milestone'
    )
  ),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 160),
  target_value integer NOT NULL CHECK (target_value BETWEEN 1 AND 1000),
  class_number smallint CHECK (class_number IS NULL OR class_number BETWEEN 1 AND 12),
  subject_slug text,
  chapter_slug text,
  milestone_rule_key text,
  target_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_student_learning_goals_student_status
  ON public.student_learning_goals (student_id, status, updated_at DESC);

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY & PHASE 2B LEAST-PRIVILEGE GRANTS
-- ----------------------------------------------------------------------------
ALTER TABLE public.student_learning_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_learning_goals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.student_learning_events, public.student_learning_goals
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, DELETE ON public.student_learning_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_learning_goals TO authenticated;
GRANT ALL ON public.student_learning_events, public.student_learning_goals TO service_role;

-- Policies on student_learning_events
DROP POLICY IF EXISTS student_learning_events_select_own ON public.student_learning_events;
CREATE POLICY student_learning_events_select_own
  ON public.student_learning_events
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = student_id);

DROP POLICY IF EXISTS student_learning_events_insert_own ON public.student_learning_events;
CREATE POLICY student_learning_events_insert_own
  ON public.student_learning_events
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = student_id);

DROP POLICY IF EXISTS student_learning_events_delete_own ON public.student_learning_events;
CREATE POLICY student_learning_events_delete_own
  ON public.student_learning_events
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = student_id);

-- Policies on student_learning_goals
DROP POLICY IF EXISTS student_learning_goals_select_own ON public.student_learning_goals;
CREATE POLICY student_learning_goals_select_own
  ON public.student_learning_goals
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = student_id);

DROP POLICY IF EXISTS student_learning_goals_insert_own ON public.student_learning_goals;
CREATE POLICY student_learning_goals_insert_own
  ON public.student_learning_goals
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = student_id);

DROP POLICY IF EXISTS student_learning_goals_update_own ON public.student_learning_goals;
CREATE POLICY student_learning_goals_update_own
  ON public.student_learning_goals
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = student_id)
  WITH CHECK ((select auth.uid()) = student_id);

DROP POLICY IF EXISTS student_learning_goals_delete_own ON public.student_learning_goals;
CREATE POLICY student_learning_goals_delete_own
  ON public.student_learning_goals
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = student_id);

COMMIT;
