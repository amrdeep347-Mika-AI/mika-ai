-- ============================================================================
-- MIKA AI — NCERT CLASSES 1–12 CURRICULUM IMPORT ROLLBACK
-- Deletes ONLY entities newly inserted by 20261216_ncert_classes_1_to_12_curriculum.sql
-- using _curriculum_seed_20261216_log. Preserves all original production rows.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public._curriculum_seed_20261216_log') IS NOT NULL THEN
    DELETE FROM public.topics
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261216_log WHERE entity_type = 'topic');

    DELETE FROM public.chapters
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261216_log WHERE entity_type = 'chapter');

    DELETE FROM public.subjects
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261216_log WHERE entity_type = 'subject');

    DELETE FROM public.classes
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261216_log WHERE entity_type = 'class');
  END IF;
END $$;

DROP TABLE IF EXISTS public._curriculum_seed_20261216_log;

COMMIT;
