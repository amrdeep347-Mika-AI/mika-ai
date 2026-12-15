-- ============================================================================
-- MIKA AI — COMPLETE CBSE CLASSES 1–12 HIERARCHY IMPORT ROLLBACK
-- Deletes ONLY rows logged in _curriculum_seed_20261217_log.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public._curriculum_seed_20261217_log') IS NOT NULL THEN
    DELETE FROM public.learning_objectives
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261217_log WHERE entity_type = 'learning_objective');

    DELETE FROM public.topics
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261217_log WHERE entity_type = 'topic');

    DELETE FROM public.chapters
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261217_log WHERE entity_type = 'chapter');

    DELETE FROM public.textbooks
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261217_log WHERE entity_type = 'textbook');

    DELETE FROM public.subjects
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261217_log WHERE entity_type = 'subject');

    DELETE FROM public.classes
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261217_log WHERE entity_type = 'class');

    DELETE FROM public.academic_sessions
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261217_log WHERE entity_type = 'academic_session');
  END IF;
END $$;

DROP TABLE IF EXISTS public._curriculum_seed_20261217_log;

COMMIT;
