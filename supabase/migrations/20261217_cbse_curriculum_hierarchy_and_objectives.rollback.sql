-- ============================================================================
-- MIKA AI — ROLLBACK FOR PHASE 3 CBSE CURRICULUM HIERARCHY & OBJECTIVES
-- Safely reverses 20261217_cbse_curriculum_hierarchy_and_objectives.sql
-- without touching pre-existing curriculum rows or student data.
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS public.idx_learning_objectives_chapter_id;
DROP INDEX IF EXISTS public.idx_learning_objectives_topic_id;
DROP TABLE IF EXISTS public.learning_objectives;

ALTER TABLE public.topics
  DROP COLUMN IF EXISTS is_verified,
  DROP COLUMN IF EXISTS difficulty,
  DROP COLUMN IF EXISTS name_hi,
  DROP COLUMN IF EXISTS topic_order;

DROP INDEX IF EXISTS public.idx_chapters_textbook_id;
ALTER TABLE public.chapters
  DROP COLUMN IF EXISTS is_verified,
  DROP COLUMN IF EXISTS source_url,
  DROP COLUMN IF EXISTS unit_name,
  DROP COLUMN IF EXISTS name_hi,
  DROP COLUMN IF EXISTS textbook_id;

DROP INDEX IF EXISTS public.idx_textbooks_session_id;
DROP INDEX IF EXISTS public.idx_textbooks_subject_id;
DROP TABLE IF EXISTS public.textbooks;

ALTER TABLE public.subjects
  DROP COLUMN IF EXISTS category,
  DROP COLUMN IF EXISTS is_verified,
  DROP COLUMN IF EXISTS source_url,
  DROP COLUMN IF EXISTS session_code,
  DROP COLUMN IF EXISTS streams,
  DROP COLUMN IF EXISTS name_hi,
  DROP COLUMN IF EXISTS subject_code;

DROP INDEX IF EXISTS public.idx_academic_sessions_board_id;
DROP TABLE IF EXISTS public.academic_sessions;

COMMIT;
