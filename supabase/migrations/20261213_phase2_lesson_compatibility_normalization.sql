-- ============================================================================
-- MIKA AI — OPTIONAL SEPARATE COMPATIBILITY & DISPLAY-NAME NORMALIZATION MIGRATION
-- Run ONLY AFTER 20261212_phase2_security_and_integrity.sql is approved & applied.
-- Do NOT execute against production without explicit approval.
-- SAFE & REVERSIBLE:
--   - Snapshots original (subject, chapter, topic, lesson_json) into an RLS-locked
--     backup table (_phase2_lesson_compat_backup) using ON CONFLICT DO NOTHING.
--   - Normalizes the 4 active Class 1 Shapes and Space rows from slug keys
--     ('mathematics', 'shapes-and-space', '<topic-slug>') to the curriculum
--     display names ('Mathematics', 'Shapes and Space', '<Topic Name>') queried
--     by the active classroom UI.
--   - Safely backfills factual metadata keys into lesson_json (never overwriting
--     existing teachingSteps, quiz, examples, homework, summary, or titles).
-- ============================================================================

-- Pre-check (read-only): inspect the 4 active Class 1 rows + Class 6 Fractions row
-- SELECT id, class, subject, chapter, topic, is_active, lesson_json->>'title' AS title
-- FROM public.lessons
-- WHERE is_active = true
--   AND ((class = 1 AND lower(subject) = 'mathematics' AND lower(chapter) IN ('shapes-and-space', 'shapes and space'))
--     OR (class = 6 AND lower(subject) = 'mathematics' AND lower(chapter) = 'fractions' AND lower(topic) = 'introduction'));

BEGIN;

-- 0. Pre-normalization verification of prerequisite schema and all 5 target lessons
DO $$
DECLARE
  missing_curr_topics text;
  missing_or_dup_c1 text;
  c6_count integer;
  bad_json_count integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'lessons' AND column_name = 'is_active'
  ) THEN
    RAISE EXCEPTION 'Prerequisite missing: run 20261212_phase2_security_and_integrity.sql before 20261213_phase2_lesson_compatibility_normalization.sql.';
  END IF;

  -- Confirm curriculum tables contain all 4 Class 1 Shapes and Space topics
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
    RAISE EXCEPTION 'Precondition failed: curriculum missing Class 1 Mathematics shapes-and-space topic(s): %', missing_curr_topics;
  END IF;

  -- Verify each of the 4 Class 1 topics exists as exactly 1 active lesson row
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
      AND lower(t.slug) = ANY (ARRAY[
        'identifying-shapes',
        'inside-and-outside',
        'near-and-far',
        'top-and-bottom'
      ])
  ),
  topic_counts AS (
    SELECT
      c.topic_slug,
      COUNT(l.id) AS active_count
    FROM class1_curr c
    LEFT JOIN public.lessons l
      ON l.is_active = true
      AND l.class = 1
      AND lower(l.subject) IN (lower(c.subject_slug), lower(c.subject_name))
      AND lower(l.chapter) IN (lower(c.chapter_slug), lower(c.chapter_name))
      AND lower(l.topic) IN (lower(c.topic_slug), lower(c.topic_name))
    GROUP BY c.topic_slug
  )
  SELECT string_agg(format('%s (count=%s)', topic_slug, active_count), ', ' ORDER BY topic_slug)
  INTO missing_or_dup_c1
  FROM topic_counts
  WHERE active_count <> 1;

  IF missing_or_dup_c1 IS NOT NULL THEN
    RAISE EXCEPTION 'Precondition failed for target Class 1 Shapes and Space lessons: %', missing_or_dup_c1;
  END IF;

  -- Verify the 5th target lesson (Class 6 Mathematics Fractions introduction) exists uniquely
  SELECT COUNT(*) INTO c6_count
  FROM public.lessons
  WHERE is_active = true
    AND class = 6
    AND lower(subject) = 'mathematics'
    AND lower(chapter) = 'fractions'
    AND lower(topic) = 'introduction';

  IF c6_count <> 1 THEN
    RAISE EXCEPTION 'Precondition failed: expected exactly 1 active Class 6 mathematics/fractions/introduction lesson, found %.', c6_count;
  END IF;

  -- Verify lesson_json is a JSON object on all 5 target active lessons (treating SQL NULL and JSON null as invalid)
  SELECT COUNT(*) INTO bad_json_count
  FROM public.lessons
  WHERE is_active = true
    AND jsonb_typeof(lesson_json) IS DISTINCT FROM 'object'
    AND (
      (class = 1 AND lower(subject) = 'mathematics' AND lower(chapter) IN ('shapes-and-space', 'shapes and space'))
      OR
      (class = 6 AND lower(subject) = 'mathematics' AND lower(chapter) = 'fractions' AND lower(topic) = 'introduction')
    );

  IF bad_json_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % target lesson row(s) do not have a JSON object lesson_json.', bad_json_count;
  END IF;
END $$;

-- 1. Create RLS-locked backup table for 100% lossless rollback
CREATE TABLE IF NOT EXISTS public._phase2_lesson_compat_backup (
  lesson_id uuid PRIMARY KEY REFERENCES public.lessons(id) ON DELETE CASCADE,
  original_class integer,
  original_subject text NOT NULL,
  original_chapter text NOT NULL,
  original_topic text NOT NULL,
  original_lesson_json jsonb NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public._phase2_lesson_compat_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._phase2_lesson_compat_backup FROM PUBLIC, anon, authenticated;

-- Snapshot target active rows before normalizing (idempotent: ON CONFLICT DO NOTHING)
INSERT INTO public._phase2_lesson_compat_backup (
  lesson_id,
  original_class,
  original_subject,
  original_chapter,
  original_topic,
  original_lesson_json
)
SELECT
  l.id,
  l.class,
  l.subject,
  l.chapter,
  l.topic,
  l.lesson_json
FROM public.lessons l
WHERE l.is_active = true
  AND (
    (l.class = 1 AND lower(l.subject) = 'mathematics' AND lower(l.chapter) IN ('shapes-and-space', 'shapes and space'))
    OR
    (l.class = 6 AND lower(l.subject) = 'mathematics' AND lower(l.chapter) = 'fractions' AND lower(l.topic) = 'introduction')
  )
ON CONFLICT (lesson_id) DO NOTHING;

-- 2. Normalize the 4 active Class 1 Shapes and Space rows to exact curriculum display names
--    so chapters/[chapterSlug]/page.tsx -> /api/lesson -> getStoredLesson() hits the cache.
--    Treats both JSON null ('null'::jsonb) and SQL NULL (plus empty/wrong-type metadata)
--    as missing, and parses estimatedMinutes safely for any non-numeric text.
WITH class1_mapping AS (
  SELECT
    cl.class_number,
    s.slug AS subject_slug,
    s.name AS subject_name,
    COALESCE(NULLIF(BTRIM(s.book_name), ''), s.name) AS book_name,
    ch.slug AS chapter_slug,
    ch.name AS chapter_name,
    t.slug AS topic_slug,
    t.name AS topic_name
  FROM public.topics t
  JOIN public.chapters ch ON ch.id = t.chapter_id
  JOIN public.subjects s ON s.id = ch.subject_id
  JOIN public.classes cl ON cl.id = s.class_id
  WHERE cl.class_number = 1
    AND s.slug = 'mathematics'
    AND ch.slug = 'shapes-and-space'
)
UPDATE public.lessons l
SET
  subject = m.subject_name,
  chapter = m.chapter_name,
  topic = m.topic_name,
  lesson_json = jsonb_build_object(
    'classNumber', m.class_number,
    'subject', m.subject_name,
    'bookName', m.book_name,
    'chapter', m.chapter_name,
    'topic', m.topic_name,
    'completionMessage', COALESCE(
      NULLIF(BTRIM(l.lesson_json->>'completionMessage'), ''),
      NULLIF(BTRIM(l.lesson_json->>'summary'), ''),
      'Great job completing this topic!'
    ),
    'estimatedMinutes', CASE
      WHEN jsonb_typeof(l.lesson_json->'estimatedMinutes') IN ('number', 'string')
        AND BTRIM(l.lesson_json->>'estimatedMinutes') ~ '^[0-9]{1,3}$'
        AND (BTRIM(l.lesson_json->>'estimatedMinutes'))::integer > 0
      THEN (BTRIM(l.lesson_json->>'estimatedMinutes'))::integer
      ELSE 10
    END,
    'introductionDetails', CASE
      WHEN jsonb_typeof(l.lesson_json->'introductionDetails') = 'object'
        AND l.lesson_json->'introductionDetails' <> '{}'::jsonb
      THEN l.lesson_json->'introductionDetails'
      ELSE jsonb_build_object(
        'title', COALESCE(NULLIF(BTRIM(l.lesson_json->>'title'), ''), m.topic_name),
        'content', COALESCE(NULLIF(BTRIM(l.lesson_json->>'introduction'), ''), '')
      )
    END,
    'explanation', CASE
      WHEN jsonb_typeof(l.lesson_json->'explanation') = 'array'
      THEN l.lesson_json->'explanation'
      ELSE jsonb_build_array(
        jsonb_build_object(
          'id', 'exp-1',
          'title', 'Core Concept',
          'explanation', COALESCE(NULLIF(BTRIM(l.lesson_json->>'introduction'), ''), ''),
          'teachingMode', 'explain'
        )
      )
    END,
    'keyTakeaways', COALESCE(
      CASE WHEN jsonb_typeof(l.lesson_json->'keyTakeaways') = 'array' THEN l.lesson_json->'keyTakeaways' END,
      CASE WHEN jsonb_typeof(l.lesson_json->'keyPoints') = 'array' THEN l.lesson_json->'keyPoints' END,
      '[]'::jsonb
    )
  ) || (
    SELECT COALESCE(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
    FROM jsonb_each(l.lesson_json) AS e(key, value)
    WHERE e.value <> 'null'::jsonb
      AND e.key <> ALL (ARRAY['classNumber', 'subject', 'bookName', 'chapter', 'topic'])
      AND NOT (
        e.key = 'completionMessage'
        AND (jsonb_typeof(e.value) <> 'string' OR BTRIM(e.value #>> '{}') = '')
      )
      AND NOT (
        e.key = 'estimatedMinutes'
        AND NOT (
          jsonb_typeof(e.value) IN ('number', 'string')
          AND BTRIM(e.value #>> '{}') ~ '^[0-9]{1,3}$'
          AND (BTRIM(e.value #>> '{}'))::integer > 0
        )
      )
      AND NOT (
        e.key = 'introductionDetails'
        AND (jsonb_typeof(e.value) <> 'object' OR e.value = '{}'::jsonb)
      )
      AND NOT (e.key = 'explanation' AND jsonb_typeof(e.value) <> 'array')
      AND NOT (e.key = 'keyTakeaways' AND jsonb_typeof(e.value) <> 'array')
  )
FROM class1_mapping m
WHERE l.is_active = true
  AND l.class = m.class_number
  AND lower(l.subject) = m.subject_slug
  AND lower(l.chapter) = m.chapter_slug
  AND lower(l.topic) = m.topic_slug;

-- Atomic sanity check: fail & rollback if any active Class 1 Shapes and Space row was skipped,
-- remains in slug form, or lacks any of the 4 required normalized topics.
DO $$
DECLARE
  remaining_slug_rows integer;
  missing_normalized text;
BEGIN
  SELECT COUNT(*) INTO remaining_slug_rows
  FROM public.lessons
  WHERE is_active = true
    AND class = 1
    AND subject = 'mathematics'
    AND chapter = 'shapes-and-space';

  IF remaining_slug_rows > 0 THEN
    RAISE EXCEPTION 'Compatibility normalization skipped % active Class 1 slug row(s).', remaining_slug_rows;
  END IF;

  WITH expected_c1 AS (
    SELECT t.slug, t.name, s.name AS subject_name, ch.name AS chapter_name
    FROM public.topics t
    JOIN public.chapters ch ON ch.id = t.chapter_id
    JOIN public.subjects s ON s.id = ch.subject_id
    JOIN public.classes cl ON cl.id = s.class_id
    WHERE cl.class_number = 1
      AND s.slug = 'mathematics'
      AND ch.slug = 'shapes-and-space'
      AND lower(t.slug) = ANY (ARRAY[
        'identifying-shapes',
        'inside-and-outside',
        'near-and-far',
        'top-and-bottom'
      ])
  )
  SELECT string_agg(e.name, ', ' ORDER BY e.slug)
  INTO missing_normalized
  FROM expected_c1 e
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.lessons l
    WHERE l.is_active = true
      AND l.class = 1
      AND l.subject = e.subject_name
      AND l.chapter = e.chapter_name
      AND l.topic = e.name
  );

  IF missing_normalized IS NOT NULL THEN
    RAISE EXCEPTION 'Missing normalized active Class 1 Shapes and Space lesson(s): %', missing_normalized;
  END IF;
END $$;

-- 3. Backfill factual metadata on the retained Class 6 legacy Fractions introduction row
--    (keeps its legacy topic key 'introduction' since current NCERT Ganita Prakash uses 7.1-7.9).
UPDATE public.lessons l
SET
  lesson_json = jsonb_build_object(
    'classNumber', 6,
    'subject', 'Mathematics',
    'bookName', 'Mathematics',
    'chapter', 'Fractions',
    'topic', 'Introduction to Fractions',
    'completionMessage', COALESCE(
      NULLIF(BTRIM(l.lesson_json->>'completionMessage'), ''),
      NULLIF(BTRIM(l.lesson_json->>'summary'), ''),
      'Great job completing this topic!'
    ),
    'estimatedMinutes', CASE
      WHEN jsonb_typeof(l.lesson_json->'estimatedMinutes') IN ('number', 'string')
        AND BTRIM(l.lesson_json->>'estimatedMinutes') ~ '^[0-9]{1,3}$'
        AND (BTRIM(l.lesson_json->>'estimatedMinutes'))::integer > 0
      THEN (BTRIM(l.lesson_json->>'estimatedMinutes'))::integer
      ELSE 12
    END,
    'introductionDetails', CASE
      WHEN jsonb_typeof(l.lesson_json->'introductionDetails') = 'object'
        AND l.lesson_json->'introductionDetails' <> '{}'::jsonb
      THEN l.lesson_json->'introductionDetails'
      ELSE jsonb_build_object(
        'title', COALESCE(NULLIF(BTRIM(l.lesson_json->>'title'), ''), 'Introduction to Fractions'),
        'content', COALESCE(NULLIF(BTRIM(l.lesson_json->>'introduction'), ''), '')
      )
    END,
    'explanation', CASE
      WHEN jsonb_typeof(l.lesson_json->'explanation') = 'array'
      THEN l.lesson_json->'explanation'
      ELSE jsonb_build_array(
        jsonb_build_object(
          'id', 'exp-1',
          'title', 'Core Concept',
          'explanation', COALESCE(NULLIF(BTRIM(l.lesson_json->>'introduction'), ''), ''),
          'teachingMode', 'explain'
        )
      )
    END,
    'keyTakeaways', COALESCE(
      CASE WHEN jsonb_typeof(l.lesson_json->'keyTakeaways') = 'array' THEN l.lesson_json->'keyTakeaways' END,
      CASE WHEN jsonb_typeof(l.lesson_json->'keyPoints') = 'array' THEN l.lesson_json->'keyPoints' END,
      '[]'::jsonb
    )
  ) || (
    SELECT COALESCE(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
    FROM jsonb_each(l.lesson_json) AS e(key, value)
    WHERE e.value <> 'null'::jsonb
      AND e.key <> ALL (ARRAY['classNumber', 'subject', 'bookName', 'chapter', 'topic'])
      AND NOT (
        e.key = 'completionMessage'
        AND (jsonb_typeof(e.value) <> 'string' OR BTRIM(e.value #>> '{}') = '')
      )
      AND NOT (
        e.key = 'estimatedMinutes'
        AND NOT (
          jsonb_typeof(e.value) IN ('number', 'string')
          AND BTRIM(e.value #>> '{}') ~ '^[0-9]{1,3}$'
          AND (BTRIM(e.value #>> '{}'))::integer > 0
        )
      )
      AND NOT (
        e.key = 'introductionDetails'
        AND (jsonb_typeof(e.value) <> 'object' OR e.value = '{}'::jsonb)
      )
      AND NOT (e.key = 'explanation' AND jsonb_typeof(e.value) <> 'array')
      AND NOT (e.key = 'keyTakeaways' AND jsonb_typeof(e.value) <> 'array')
  )
WHERE l.is_active = true
  AND l.class = 6
  AND lower(l.subject) = 'mathematics'
  AND lower(l.chapter) = 'fractions'
  AND lower(l.topic) = 'introduction';

-- Atomic sanity check: verify the Class 6 Fractions introduction row was normalized cleanly
DO $$
DECLARE
  c6_ok integer;
BEGIN
  SELECT COUNT(*) INTO c6_ok
  FROM public.lessons
  WHERE is_active = true
    AND class = 6
    AND lower(subject) = 'mathematics'
    AND lower(chapter) = 'fractions'
    AND lower(topic) = 'introduction'
    AND lesson_json->>'subject' = 'Mathematics'
    AND lesson_json->>'chapter' = 'Fractions'
    AND (lesson_json->>'estimatedMinutes') ~ '^[0-9]+$'
    AND (lesson_json->>'estimatedMinutes')::integer > 0;

  IF c6_ok <> 1 THEN
    RAISE EXCEPTION 'Expected exactly 1 normalized active Class 6 Fractions introduction row, found %.', c6_ok;
  END IF;
END $$;

COMMIT;
