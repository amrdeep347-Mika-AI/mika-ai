-- ============================================================================
-- MIKA AI — PHASE 3 CBSE CURRICULUM HIERARCHY, TEXTBOOKS & OBJECTIVES SCHEMA
-- Additive, non-destructive, idempotent migration (PostgreSQL 15+ / Supabase).
--
-- SAFETY & LEAST-PRIVILEGE GUARANTEES:
--   - Does NOT modify or delete existing rows in boards, classes, subjects,
--     chapters, topics, lessons, student_progress, or student_profiles.
--   - Enables RLS and grants read-only SELECT to anon/authenticated ONLY on
--     new verified catalog tables (no INSERT/UPDATE/DELETE/TRUNCATE).
--   - Preserves Phase 2B least-privilege posture.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. PRECONDITION CHECK
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  req_tbl text;
BEGIN
  FOREACH req_tbl IN ARRAY ARRAY['boards', 'classes', 'subjects', 'chapters', 'topics']
  LOOP
    IF to_regclass(format('public.%I', req_tbl)) IS NULL THEN
      RAISE EXCEPTION 'Required curriculum table public.% is missing.', req_tbl;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 1. ACADEMIC SESSIONS (e.g. 2025-26, 2026-27)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  code text NOT NULL,
  label text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_sessions_board_code_key UNIQUE (board_id, code)
);

CREATE INDEX IF NOT EXISTS idx_academic_sessions_board_id
  ON public.academic_sessions (board_id);

-- ----------------------------------------------------------------------------
-- 2. SUBJECT EXTENSION COLUMNS (NULLABLE / SAFE DEFAULTS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS subject_code text,
  ADD COLUMN IF NOT EXISTS name_hi text,
  ADD COLUMN IF NOT EXISTS streams text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS session_code text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS category text;

-- ----------------------------------------------------------------------------
-- 3. TEXTBOOKS (SUBJECT -> OFFICIAL NCERT/CBSE TEXTBOOK METADATA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.textbooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.academic_sessions(id) ON DELETE SET NULL,
  title text NOT NULL,
  edition text NOT NULL,
  language text NOT NULL DEFAULT 'English',
  publication_code text,
  source_url text NOT NULL,
  is_verified boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT textbooks_subject_title_edition_key UNIQUE (subject_id, title, edition)
);

CREATE INDEX IF NOT EXISTS idx_textbooks_subject_id
  ON public.textbooks (subject_id);

CREATE INDEX IF NOT EXISTS idx_textbooks_session_id
  ON public.textbooks (session_id);

-- ----------------------------------------------------------------------------
-- 4. CHAPTER & TOPIC EXTENSION COLUMNS
-- ----------------------------------------------------------------------------
ALTER TABLE public.chapters
  ADD COLUMN IF NOT EXISTS textbook_id uuid REFERENCES public.textbooks(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS name_hi text,
  ADD COLUMN IF NOT EXISTS unit_name text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_chapters_textbook_id
  ON public.chapters (textbook_id);

ALTER TABLE public.topics
  ADD COLUMN IF NOT EXISTS topic_order integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS name_hi text,
  ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'foundation'
    CHECK (difficulty IN ('foundation', 'intermediate', 'advanced')),
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT true;

-- ----------------------------------------------------------------------------
-- 5. LEARNING OBJECTIVES & BILINGUAL TERMINOLOGY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.learning_objectives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  chapter_id uuid NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  objective_en text NOT NULL,
  objective_hi text,
  key_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
  definitions jsonb NOT NULL DEFAULT '[]'::jsonb,
  prerequisites jsonb NOT NULL DEFAULT '[]'::jsonb,
  bilingual_terms jsonb NOT NULL DEFAULT '[]'::jsonb,
  difficulty text NOT NULL DEFAULT 'foundation'
    CHECK (difficulty IN ('foundation', 'intermediate', 'advanced')),
  academic_session text NOT NULL DEFAULT '2025-26',
  source_url text NOT NULL,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learning_objectives_topic_session_key UNIQUE (topic_id, academic_session)
);

CREATE INDEX IF NOT EXISTS idx_learning_objectives_topic_id
  ON public.learning_objectives (topic_id);

CREATE INDEX IF NOT EXISTS idx_learning_objectives_chapter_id
  ON public.learning_objectives (chapter_id);

-- ----------------------------------------------------------------------------
-- 6. RLS & LEAST-PRIVILEGE ACLS ON NEW TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.textbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_objectives ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.academic_sessions, public.textbooks, public.learning_objectives
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.academic_sessions, public.textbooks, public.learning_objectives
  TO anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON public.academic_sessions, public.textbooks, public.learning_objectives
      TO service_role;
  END IF;
END $$;

DROP POLICY IF EXISTS "academic_sessions_read_active" ON public.academic_sessions;
CREATE POLICY "academic_sessions_read_active"
  ON public.academic_sessions
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "textbooks_read_verified_active" ON public.textbooks;
CREATE POLICY "textbooks_read_verified_active"
  ON public.textbooks
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true AND is_verified = true);

DROP POLICY IF EXISTS "learning_objectives_read_verified" ON public.learning_objectives;
CREATE POLICY "learning_objectives_read_verified"
  ON public.learning_objectives
  FOR SELECT
  TO anon, authenticated
  USING (is_verified = true);

COMMIT;
