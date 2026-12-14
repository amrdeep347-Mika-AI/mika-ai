-- ============================================================================
-- MIKA AI — ROLLBACK FOR 20261213_phase2_lesson_compatibility_normalization.sql
-- Restores exact original (subject, chapter, topic, lesson_json) from
-- public._phase2_lesson_compat_backup. Do NOT run unless reverting normalization.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public._phase2_lesson_compat_backup') IS NOT NULL THEN
    UPDATE public.lessons l
    SET
      subject = b.original_subject,
      chapter = b.original_chapter,
      topic = b.original_topic,
      lesson_json = b.original_lesson_json
    FROM public._phase2_lesson_compat_backup b
    WHERE l.id = b.lesson_id;
  END IF;
END $$;

DROP TABLE IF EXISTS public._phase2_lesson_compat_backup;

COMMIT;
