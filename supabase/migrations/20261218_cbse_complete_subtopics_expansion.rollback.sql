-- ============================================================================
-- MIKA AI — COMPLETE CBSE CLASSES 1–12 SUBTOPICS EXPANSION ROLLBACK
-- Deletes newly inserted topics & objectives logged in _curriculum_seed_20261218_log,
-- and restores any 1:1 placeholder topics & objectives from _curriculum_seed_20261218_backup_*.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public._curriculum_seed_20261218_log') IS NOT NULL THEN
    DELETE FROM public.learning_objectives
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261218_log WHERE entity_type = 'learning_objective');

    DELETE FROM public.topics
    WHERE id IN (SELECT entity_id FROM public._curriculum_seed_20261218_log WHERE entity_type = 'topic');
  END IF;

  IF to_regclass('public._curriculum_seed_20261218_backup_topics') IS NOT NULL THEN
    INSERT INTO public.topics (id, chapter_id, name, slug, topic_order, difficulty, is_verified, created_at)
    SELECT id, chapter_id, name, slug, topic_order, difficulty, is_verified, created_at
    FROM public._curriculum_seed_20261218_backup_topics
    ON CONFLICT (id) DO NOTHING;
  END IF;

  IF to_regclass('public._curriculum_seed_20261218_backup_objectives') IS NOT NULL THEN
    INSERT INTO public.learning_objectives (id, topic_id, chapter_id, objective_en, objective_hi, key_concepts, definitions, prerequisites, bilingual_terms, difficulty, academic_session, source_url, is_verified, created_at)
    SELECT id, topic_id, chapter_id, objective_en, objective_hi, key_concepts, definitions, prerequisites, bilingual_terms, difficulty, academic_session, source_url, is_verified, created_at
    FROM public._curriculum_seed_20261218_backup_objectives
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

DROP TABLE IF EXISTS public._curriculum_seed_20261218_backup_objectives;
DROP TABLE IF EXISTS public._curriculum_seed_20261218_backup_topics;
DROP TABLE IF EXISTS public._curriculum_seed_20261218_log;

COMMIT;
