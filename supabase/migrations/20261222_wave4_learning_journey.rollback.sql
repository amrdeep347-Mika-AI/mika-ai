-- ============================================================================
-- MIKA AI — WAVE 4 ROLLBACK SCRIPT
-- Cleanly reverses 20261222_wave4_learning_journey.sql WITHOUT modifying any
-- existing rows in student_profiles, student_progress, lessons, or curriculum.
-- ============================================================================

BEGIN;

DROP POLICY IF EXISTS student_learning_events_select_own ON public.student_learning_events;
DROP POLICY IF EXISTS student_learning_events_insert_own ON public.student_learning_events;
DROP POLICY IF EXISTS student_learning_events_delete_own ON public.student_learning_events;

DROP POLICY IF EXISTS student_learning_goals_select_own ON public.student_learning_goals;
DROP POLICY IF EXISTS student_learning_goals_insert_own ON public.student_learning_goals;
DROP POLICY IF EXISTS student_learning_goals_update_own ON public.student_learning_goals;
DROP POLICY IF EXISTS student_learning_goals_delete_own ON public.student_learning_goals;

DROP TABLE IF EXISTS public.student_learning_events;
DROP TABLE IF EXISTS public.student_learning_goals;

ALTER TABLE public.student_profiles
  DROP CONSTRAINT IF EXISTS student_profiles_daily_revision_cap_check;

ALTER TABLE public.student_profiles
  DROP COLUMN IF EXISTS daily_revision_cap,
  DROP COLUMN IF EXISTS timezone;

COMMIT;
