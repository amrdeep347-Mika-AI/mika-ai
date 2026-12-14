-- ============================================================================
-- MIKA AI — VERIFIED NCERT CLASSES 1–12 CURRICULUM IMPORT (APPROVAL-GATED)
-- Verification Date: 2026-12-13
-- SQL Seed Scope (VERIFIED entries only): 12 classes, 57 subjects, 677 chapters, 698 topics
-- Excluded UNVERIFIED entries: 1 subject(s), 6 chapter(s), 6 topic(s)
-- Sources:
--   * NCERT Online Textbooks Portal (Classes I–XII): https://ncert.nic.in/textbook.php
--   * NCERT NEP-Aligned New Publications Directory: https://ncert.nic.in/list-publication.php
--   * CIET / NCERT Official Digital Resources: https://ciet.ncert.gov.in/
--
-- SAFE & IDEMPOTENT:
--   - Wrapped in BEGIN; ... COMMIT; for atomic execution.
--   - NEVER deletes or overwrites existing Class 1/Class 6 curriculum rows.
--   - Uses ON CONFLICT DO NOTHING matching unique keys on subjects/chapters/topics.
--   - Tracks newly inserted IDs in RLS-locked _curriculum_seed_20261216_log for clean rollback.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public._curriculum_seed_20261216_log (
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, entity_id)
);
ALTER TABLE public._curriculum_seed_20261216_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._curriculum_seed_20261216_log FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_board_id uuid;
  v_class_id uuid;
  v_subject_id uuid;
  v_chapter_id uuid;
  v_topic_id uuid;
BEGIN
  SELECT id INTO v_board_id FROM public.boards WHERE slug = 'cbse' LIMIT 1;
  IF v_board_id IS NULL THEN
    RAISE EXCEPTION 'CBSE board row not found in public.boards';
  END IF;

  -- ====================== CLASS 1 (Foundational) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 1 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 1, 'Class 1', 'class-1') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 1 Subject: Mathematics (Joyful Mathematics — NEP 2023) (Joyful Mathematics) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics (Joyful Mathematics — NEP 2023)', 'mathematics-joyful-nep-2023', 'Joyful Mathematics', '13 chapters (NEP 2023 Joyful Mathematics Ch 1–13); seeded as an explicit NEP 2023 subject so existing Math-Magic Ch 1–2 (slug: mathematics) remains completely untouched without mixed chapter numbers.', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics-joyful-nep-2023' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Finding the Furry Cat! (Pre-number Concepts)', 'joyful-finding-the-furry-cat', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-finding-the-furry-cat' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Finding the Furry Cat! (Pre-number Concepts)', 'joyful-finding-the-furry-cat')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'What is Long? What is Round? (Shapes)', 'joyful-what-is-long-what-is-round', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-what-is-long-what-is-round' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'What is Long? What is Round? (Shapes)', 'joyful-what-is-long-what-is-round')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Mango Treat (Numbers 1 to 9)', 'joyful-mango-treat', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-mango-treat' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Mango Treat (Numbers 1 to 9)', 'joyful-mango-treat')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Making 10 (Numbers 10 to 20)', 'joyful-making-10', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-making-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Making 10 (Numbers 10 to 20)', 'joyful-making-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'How Many? (Addition & Subtraction of Single Digits)', 'joyful-how-many', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-how-many' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How Many? (Addition & Subtraction of Single Digits)', 'joyful-how-many')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Vegetable Farm (Subtraction)', 'joyful-vegetable-farm', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-vegetable-farm' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Vegetable Farm (Subtraction)', 'joyful-vegetable-farm')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Lina''s Family (Numbers and Comparison)', 'joyful-linas-family', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-linas-family' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Lina''s Family (Numbers and Comparison)', 'joyful-linas-family')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Fun with Numbers (Numbers up to 99)', 'joyful-fun-with-numbers', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-fun-with-numbers' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fun with Numbers (Numbers up to 99)', 'joyful-fun-with-numbers')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Utsav (Patterns and Time)', 'joyful-utsav', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-utsav' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Utsav (Patterns and Time)', 'joyful-utsav')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'How do I Spend my Day?', 'joyful-how-do-i-spend-my-day', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-how-do-i-spend-my-day' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How do I Spend my Day?', 'joyful-how-do-i-spend-my-day')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'How Many Times? (Repeated Addition)', 'joyful-how-many-times', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-how-many-times' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How Many Times? (Repeated Addition)', 'joyful-how-many-times')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'How Much Can We Spend? (Money)', 'joyful-how-much-can-we-spend', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-how-much-can-we-spend' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How Much Can We Spend? (Money)', 'joyful-how-much-can-we-spend')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'So Many Toys (Data Handling)', 'joyful-so-many-toys', 'Joyful Mathematics Class 1 (NEP 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'joyful-so-many-toys' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'So Many Toys (Data Handling)', 'joyful-so-many-toys')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 1 Subject: English (Mridang) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'Mridang', '9 chapters across 4 units (replaces Marigold).', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Two Little Hands', 'two-little-hands-1', 'Mridang Class 1 (NEP 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'two-little-hands-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Two Little Hands', 'two-little-hands-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Greetings', 'greetings-2', 'Mridang Class 1 (NEP 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'greetings-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Greetings', 'greetings-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Picture Time', 'picture-time-3', 'Mridang Class 1 (NEP 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'picture-time-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Picture Time', 'picture-time-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'The Cap-seller and the Monkeys', 'the-cap-seller-and-the-monkeys-4', 'Mridang Class 1 (NEP 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-cap-seller-and-the-monkeys-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Cap-seller and the Monkeys', 'the-cap-seller-and-the-monkeys-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'A Farm', 'a-farm-5', 'Mridang Class 1 (NEP 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-farm-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Farm', 'a-farm-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Fun with Pictures', 'fun-with-pictures-6', 'Mridang Class 1 (NEP 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fun-with-pictures-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fun with Pictures', 'fun-with-pictures-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'The Food We Eat', 'the-food-we-eat-7', 'Mridang Class 1 (NEP 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-food-we-eat-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Food We Eat', 'the-food-we-eat-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'The Four Seasons', 'the-four-seasons-8', 'Mridang Class 1 (NEP 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-four-seasons-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Four Seasons', 'the-four-seasons-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Anandi''s Rainbow', 'anandi-s-rainbow-9', 'Mridang Class 1 (NEP 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'anandi-s-rainbow-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Anandi''s Rainbow', 'anandi-s-rainbow-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 1 Subject: Hindi (Sarangi (सारंगी)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Hindi', 'hindi', 'Sarangi (सारंगी)', '19 chapters verified (replaces Rimjhim).', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'hindi' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'मीना का परिवार (Meena ka Parivar)', 'sarangi-1-meena-ka-parivar', 'Sarangi Class 1 (NEP 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-meena-ka-parivar' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मीना का परिवार (Meena ka Parivar)', 'sarangi-1-meena-ka-parivar')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'दादा-दादी (Dada-Dadi)', 'sarangi-1-dada-dadi', 'Sarangi Class 1 (NEP 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-dada-dadi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'दादा-दादी (Dada-Dadi)', 'sarangi-1-dada-dadi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'रीना का दिन (Reena ka Din)', 'sarangi-1-reena-ka-din', 'Sarangi Class 1 (NEP 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-reena-ka-din' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'रीना का दिन (Reena ka Din)', 'sarangi-1-reena-ka-din')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'रानी भी (Rani Bhi)', 'sarangi-1-rani-bhi', 'Sarangi Class 1 (NEP 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-rani-bhi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'रानी भी (Rani Bhi)', 'sarangi-1-rani-bhi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'मिठाई (Mithai)', 'sarangi-1-mithai', 'Sarangi Class 1 (NEP 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-mithai' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मिठाई (Mithai)', 'sarangi-1-mithai')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'तीन साथी (Teen Sathi)', 'sarangi-1-teen-sathi', 'Sarangi Class 1 (NEP 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-teen-sathi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'तीन साथी (Teen Sathi)', 'sarangi-1-teen-sathi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'वाह, मेरे घोड़े! (Wah Mere Ghode)', 'sarangi-1-wah-mere-ghode', 'Sarangi Class 1 (NEP 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-wah-mere-ghode' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'वाह, मेरे घोड़े! (Wah Mere Ghode)', 'sarangi-1-wah-mere-ghode')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'खतरे में साँप (Khatre Mein Saanp)', 'sarangi-1-khatre-mein-saanp', 'Sarangi Class 1 (NEP 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-khatre-mein-saanp' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'खतरे में साँप (Khatre Mein Saanp)', 'sarangi-1-khatre-mein-saanp')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'आलू की सड़क (Aloo ki Sadak)', 'sarangi-1-aloo-ki-sadak', 'Sarangi Class 1 (NEP 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-aloo-ki-sadak' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'आलू की सड़क (Aloo ki Sadak)', 'sarangi-1-aloo-ki-sadak')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'झूलम-झूली (Jhoolam-Jhooli)', 'sarangi-1-jhoolam-jhooli', 'Sarangi Class 1 (NEP 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-jhoolam-jhooli' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'झूलम-झूली (Jhoolam-Jhooli)', 'sarangi-1-jhoolam-jhooli')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'भुट्टे (Bhutte)', 'sarangi-1-bhutte', 'Sarangi Class 1 (NEP 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-bhutte' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'भुट्टे (Bhutte)', 'sarangi-1-bhutte')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'फूली रोटी (Phooli Roti)', 'sarangi-1-phooli-roti', 'Sarangi Class 1 (NEP 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-phooli-roti' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'फूली रोटी (Phooli Roti)', 'sarangi-1-phooli-roti')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'मेला (Mela)', 'sarangi-1-mela', 'Sarangi Class 1 (NEP 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-mela' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मेला (Mela)', 'sarangi-1-mela')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'बरखा और मेघा (Barkha aur Megha)', 'sarangi-1-barkha-aur-megha', 'Sarangi Class 1 (NEP 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-barkha-aur-megha' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बरखा और मेघा (Barkha aur Megha)', 'sarangi-1-barkha-aur-megha')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'होली (Holi)', 'sarangi-1-holi', 'Sarangi Class 1 (NEP 2023) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-holi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'होली (Holi)', 'sarangi-1-holi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'जन्मदिवस पर पेड़ लगाओ (Janmadivas par Ped Lagao)', 'sarangi-1-janmadivas', 'Sarangi Class 1 (NEP 2023) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-janmadivas' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'जन्मदिवस पर पेड़ लगाओ (Janmadivas par Ped Lagao)', 'sarangi-1-janmadivas')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 17, 'हवा (Hawa)', 'sarangi-1-hawa', 'Sarangi Class 1 (NEP 2023) — Chapter 17')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-hawa' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हवा (Hawa)', 'sarangi-1-hawa')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 18, 'कितनी प्यारी है ये दुनिया (Kitni Pyari Hai Ye Duniya)', 'sarangi-1-kitni-pyari-duniya', 'Sarangi Class 1 (NEP 2023) — Chapter 18')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-kitni-pyari-duniya' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'कितनी प्यारी है ये दुनिया (Kitni Pyari Hai Ye Duniya)', 'sarangi-1-kitni-pyari-duniya')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 19, 'चाँद का बच्चा (Chand ka Baccha)', 'sarangi-1-chand-ka-baccha', 'Sarangi Class 1 (NEP 2023) — Chapter 19')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-1-chand-ka-baccha' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चाँद का बच्चा (Chand ka Baccha)', 'sarangi-1-chand-ka-baccha')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 2 (Foundational) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 2 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 2, 'Class 2', 'class-2') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 2 Subject: Mathematics (Joyful Mathematics) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'Joyful Mathematics', '11 chapters (replaces Math-Magic).', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'A Day at the Beach (Counting in Groups)', 'a-day-at-the-beach-counting-in-groups-1', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-day-at-the-beach-counting-in-groups-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Day at the Beach (Counting in Groups)', 'a-day-at-the-beach-counting-in-groups-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Shapes Around Us (3D Shapes)', 'shapes-around-us-3d-shapes-2', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'shapes-around-us-3d-shapes-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Shapes Around Us (3D Shapes)', 'shapes-around-us-3d-shapes-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Fun with Numbers (Numbers 1 to 100)', 'fun-with-numbers-numbers-1-to-100-3', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fun-with-numbers-numbers-1-to-100-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fun with Numbers (Numbers 1 to 100)', 'fun-with-numbers-numbers-1-to-100-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Shadow Story (Togalu) (2D Shapes)', 'shadow-story-togalu-2d-shapes-4', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'shadow-story-togalu-2d-shapes-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Shadow Story (Togalu) (2D Shapes)', 'shadow-story-togalu-2d-shapes-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Playing with Lines (Orientations of a Line)', 'playing-with-lines-orientations-of-a-line-5', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'playing-with-lines-orientations-of-a-line-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Playing with Lines (Orientations of a Line)', 'playing-with-lines-orientations-of-a-line-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Decoration for Festival (Addition and Subtraction)', 'decoration-for-festival-addition-and-subtraction-6', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'decoration-for-festival-addition-and-subtraction-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Decoration for Festival (Addition and Subtraction)', 'decoration-for-festival-addition-and-subtraction-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Rani''s Gift (Measurement)', 'rani-s-gift-measurement-7', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'rani-s-gift-measurement-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Rani''s Gift (Measurement)', 'rani-s-gift-measurement-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Grouping and Sharing (Multiplication and Division)', 'grouping-and-sharing-multiplication-and-division-8', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'grouping-and-sharing-multiplication-and-division-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Grouping and Sharing (Multiplication and Division)', 'grouping-and-sharing-multiplication-and-division-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Which Season is it? (Measurement of Time)', 'which-season-is-it-measurement-of-time-9', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'which-season-is-it-measurement-of-time-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Which Season is it? (Measurement of Time)', 'which-season-is-it-measurement-of-time-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Fun at the Fair (Money)', 'fun-at-the-fair-money-10', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fun-at-the-fair-money-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fun at the Fair (Money)', 'fun-at-the-fair-money-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Data Handling', 'data-handling-11', 'Joyful Mathematics Class 2 (NEP 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'data-handling-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Data Handling', 'data-handling-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 2 Subject: English (Mridang) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'Mridang', '13 chapters across 5 units (replaces Marigold).', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'My Bicycle', 'my-bicycle-1', 'Mridang Class 2 (NEP 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'my-bicycle-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'My Bicycle', 'my-bicycle-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Picture Reading', 'picture-reading-2', 'Mridang Class 2 (NEP 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'picture-reading-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Picture Reading', 'picture-reading-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'It Is Fun', 'it-is-fun-3', 'Mridang Class 2 (NEP 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'it-is-fun-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'It Is Fun', 'it-is-fun-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Seeing without Seeing', 'seeing-without-seeing-4', 'Mridang Class 2 (NEP 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'seeing-without-seeing-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Seeing without Seeing', 'seeing-without-seeing-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Come Back Soon', 'come-back-soon-5', 'Mridang Class 2 (NEP 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'come-back-soon-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Come Back Soon', 'come-back-soon-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Between Home and School', 'between-home-and-school-6', 'Mridang Class 2 (NEP 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'between-home-and-school-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Between Home and School', 'between-home-and-school-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'This is My Town', 'this-is-my-town-7', 'Mridang Class 2 (NEP 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'this-is-my-town-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'This is My Town', 'this-is-my-town-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'A Show of Clouds', 'a-show-of-clouds-8', 'Mridang Class 2 (NEP 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-show-of-clouds-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Show of Clouds', 'a-show-of-clouds-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'My Name', 'my-name-9', 'Mridang Class 2 (NEP 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'my-name-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'My Name', 'my-name-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'The Crow', 'the-crow-10', 'Mridang Class 2 (NEP 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-crow-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Crow', 'the-crow-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'The Smart Monkey', 'the-smart-monkey-11', 'Mridang Class 2 (NEP 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-smart-monkey-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Smart Monkey', 'the-smart-monkey-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Little Drops of Water', 'little-drops-of-water-12', 'Mridang Class 2 (NEP 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'little-drops-of-water-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Little Drops of Water', 'little-drops-of-water-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'We Are All Indians', 'we-are-all-indians-13', 'Mridang Class 2 (NEP 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'we-are-all-indians-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'We Are All Indians', 'we-are-all-indians-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 2 Subject: Hindi (Sarangi (सारंगी)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Hindi', 'hindi', 'Sarangi (सारंगी)', '26 chapters across 5 units (replaces Rimjhim).', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'hindi' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'नीमा की दादी (Neema ki Dadi)', 'sarangi-2-neema-ki-dadi', 'Sarangi Class 2 (NEP 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-neema-ki-dadi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'नीमा की दादी (Neema ki Dadi)', 'sarangi-2-neema-ki-dadi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'घर (Ghar)', 'sarangi-2-ghar', 'Sarangi Class 2 (NEP 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-ghar' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'घर (Ghar)', 'sarangi-2-ghar')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'माला की चाँदी की पायल (Mala ki Chandi ki Payal)', 'sarangi-2-mala-ki-chandi-ki-payal', 'Sarangi Class 2 (NEP 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-mala-ki-chandi-ki-payal' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'माला की चाँदी की पायल (Mala ki Chandi ki Payal)', 'sarangi-2-mala-ki-chandi-ki-payal')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'माँ (Maa)', 'sarangi-2-maa', 'Sarangi Class 2 (NEP 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-maa' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'माँ (Maa)', 'sarangi-2-maa')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'थाथू और मैं (Thathu aur Main)', 'sarangi-2-thathu-aur-main', 'Sarangi Class 2 (NEP 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-thathu-aur-main' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'थाथू और मैं (Thathu aur Main)', 'sarangi-2-thathu-aur-main')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'चींटा (Cheenta)', 'sarangi-2-cheenta', 'Sarangi Class 2 (NEP 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-cheenta' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चींटा (Cheenta)', 'sarangi-2-cheenta')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'टिल्लू जी (Tillu Ji)', 'sarangi-2-tillu-ji', 'Sarangi Class 2 (NEP 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-tillu-ji' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'टिल्लू जी (Tillu Ji)', 'sarangi-2-tillu-ji')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'तीन दोस्त (Teen Dost)', 'sarangi-2-teen-dost', 'Sarangi Class 2 (NEP 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-teen-dost' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'तीन दोस्त (Teen Dost)', 'sarangi-2-teen-dost')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'दुनिया रंग-बिरंगी (Duniya Rang-Birangi)', 'sarangi-2-duniya-rang-birangi', 'Sarangi Class 2 (NEP 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-duniya-rang-birangi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'दुनिया रंग-बिरंगी (Duniya Rang-Birangi)', 'sarangi-2-duniya-rang-birangi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'कौन (Kaun)', 'sarangi-2-kaun', 'Sarangi Class 2 (NEP 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-kaun' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'कौन (Kaun)', 'sarangi-2-kaun')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'बैंगनी जोजो (Baingani Jojo)', 'sarangi-2-baingani-jojo', 'Sarangi Class 2 (NEP 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-baingani-jojo' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बैंगनी जोजो (Baingani Jojo)', 'sarangi-2-baingani-jojo')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'तोसिया का सपना (Tosiya ka Sapna)', 'sarangi-2-tosiya-ka-sapna', 'Sarangi Class 2 (NEP 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-tosiya-ka-sapna' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'तोसिया का सपना (Tosiya ka Sapna)', 'sarangi-2-tosiya-ka-sapna')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'तालाब (Talab)', 'sarangi-2-talab', 'Sarangi Class 2 (NEP 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-talab' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'तालाब (Talab)', 'sarangi-2-talab')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'बीज (Beej)', 'sarangi-2-beej', 'Sarangi Class 2 (NEP 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-beej' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बीज (Beej)', 'sarangi-2-beej')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'किसान (Kisan)', 'sarangi-2-kisan', 'Sarangi Class 2 (NEP 2023) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-kisan' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'किसान (Kisan)', 'sarangi-2-kisan')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'मूली (Mooli)', 'sarangi-2-mooli', 'Sarangi Class 2 (NEP 2023) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-mooli' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मूली (Mooli)', 'sarangi-2-mooli')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 17, 'बरसात और मेंढक (Barsat aur Medhak)', 'sarangi-2-barsat-aur-medhak', 'Sarangi Class 2 (NEP 2023) — Chapter 17')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-barsat-aur-medhak' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बरसात और मेंढक (Barsat aur Medhak)', 'sarangi-2-barsat-aur-medhak')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 18, 'शेर और चूहे की दोस्ती (Sher aur Chuhe ki Dosti)', 'sarangi-2-sher-aur-chuha', 'Sarangi Class 2 (NEP 2023) — Chapter 18')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-sher-aur-chuha' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'शेर और चूहे की दोस्ती (Sher aur Chuhe ki Dosti)', 'sarangi-2-sher-aur-chuha')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 19, 'आउट (Out)', 'sarangi-2-out', 'Sarangi Class 2 (NEP 2023) — Chapter 19')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-out' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'आउट (Out)', 'sarangi-2-out')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 20, 'छुपन-छुपाई (Chhupan-Chhupai)', 'sarangi-2-chhupan-chhupai', 'Sarangi Class 2 (NEP 2023) — Chapter 20')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-chhupan-chhupai' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'छुपन-छुपाई (Chhupan-Chhupai)', 'sarangi-2-chhupan-chhupai')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 21, 'हाथी साइकिल चला रहा था (Hathi Cycle Chala Raha Tha)', 'sarangi-2-hathi-cycle', 'Sarangi Class 2 (NEP 2023) — Chapter 21')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-hathi-cycle' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हाथी साइकिल चला रहा था (Hathi Cycle Chala Raha Tha)', 'sarangi-2-hathi-cycle')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 22, 'चार दिशाएँ (Char Dishaen)', 'sarangi-2-char-dishaen', 'Sarangi Class 2 (NEP 2023) — Chapter 22')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-char-dishaen' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चार दिशाएँ (Char Dishaen)', 'sarangi-2-char-dishaen')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 23, 'चंदा मामा (Chanda Mama)', 'sarangi-2-chanda-mama', 'Sarangi Class 2 (NEP 2023) — Chapter 23')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-chanda-mama' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चंदा मामा (Chanda Mama)', 'sarangi-2-chanda-mama')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 24, 'गिरे ताल में चंदा मामा (Gire Taal mein Chanda Mama)', 'sarangi-2-gire-taal', 'Sarangi Class 2 (NEP 2023) — Chapter 24')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-gire-taal' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'गिरे ताल में चंदा मामा (Gire Taal mein Chanda Mama)', 'sarangi-2-gire-taal')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 25, 'सबसे बड़ा छाता (Sabse Bada Chhata)', 'sarangi-2-sabse-bada-chhata', 'Sarangi Class 2 (NEP 2023) — Chapter 25')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-sabse-bada-chhata' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'सबसे बड़ा छाता (Sabse Bada Chhata)', 'sarangi-2-sabse-bada-chhata')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 26, 'बादल (Badal)', 'sarangi-2-badal', 'Sarangi Class 2 (NEP 2023) — Chapter 26')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sarangi-2-badal' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बादल (Badal)', 'sarangi-2-badal')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 3 (Preparatory) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 3 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 3, 'Class 3', 'class-3') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 3 Subject: Mathematics (Maths Mela) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'Maths Mela', '14 chapters (replaces Math-Magic).', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'What''s in a Name?', 'what-s-in-a-name-1', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'what-s-in-a-name-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'What''s in a Name?', 'what-s-in-a-name-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Toy Joy', 'toy-joy-2', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'toy-joy-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Toy Joy', 'toy-joy-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Double Century', 'double-century-3', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'double-century-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Double Century', 'double-century-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Vacation with My Nani Maa', 'vacation-with-my-nani-maa-4', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'vacation-with-my-nani-maa-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Vacation with My Nani Maa', 'vacation-with-my-nani-maa-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Fun with Shapes', 'fun-with-shapes-5', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fun-with-shapes-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fun with Shapes', 'fun-with-shapes-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'House of Hundreds – I', 'house-of-hundreds-i-6', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'house-of-hundreds-i-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'House of Hundreds – I', 'house-of-hundreds-i-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Raksha Bandhan', 'raksha-bandhan-7', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'raksha-bandhan-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Raksha Bandhan', 'raksha-bandhan-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Fair Share', 'fair-share-8', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fair-share-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fair Share', 'fair-share-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'House of Hundreds – II', 'house-of-hundreds-ii-9', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'house-of-hundreds-ii-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'House of Hundreds – II', 'house-of-hundreds-ii-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Fun at Class Party!', 'fun-at-class-party-10', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fun-at-class-party-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fun at Class Party!', 'fun-at-class-party-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Filling and Lifting', 'filling-and-lifting-11', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'filling-and-lifting-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Filling and Lifting', 'filling-and-lifting-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Give and Take', 'give-and-take-12', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'give-and-take-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Give and Take', 'give-and-take-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Time Goes On', 'time-goes-on-13', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'time-goes-on-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Time Goes On', 'time-goes-on-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'The Surajkund Fair', 'the-surajkund-fair-14', 'Maths Mela Class 3 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-surajkund-fair-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Surajkund Fair', 'the-surajkund-fair-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 3 Subject: The World Around Us (EVS) (Our Wondrous World) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'The World Around Us (EVS)', 'evs', 'Our Wondrous World', '12 chapters (replaces Looking Around).', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'evs' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Family and Friends', 'family-and-friends-1', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'family-and-friends-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Family and Friends', 'family-and-friends-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Going to the Mela', 'going-to-the-mela-2', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'going-to-the-mela-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Going to the Mela', 'going-to-the-mela-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Celebrating Festivals', 'celebrating-festivals-3', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'celebrating-festivals-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Celebrating Festivals', 'celebrating-festivals-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Getting to Know Plants', 'getting-to-know-plants-4', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'getting-to-know-plants-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Getting to Know Plants', 'getting-to-know-plants-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Plants and Animals Live Together', 'plants-and-animals-live-together-5', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'plants-and-animals-live-together-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Plants and Animals Live Together', 'plants-and-animals-live-together-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Living in Harmony', 'living-in-harmony-6', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'living-in-harmony-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Living in Harmony', 'living-in-harmony-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Water – A Precious Gift', 'water-a-precious-gift-7', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'water-a-precious-gift-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Water – A Precious Gift', 'water-a-precious-gift-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Food We Eat', 'food-we-eat-8', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'food-we-eat-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Food We Eat', 'food-we-eat-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Staying Healthy and Happy', 'staying-healthy-and-happy-9', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'staying-healthy-and-happy-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Staying Healthy and Happy', 'staying-healthy-and-happy-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'This World of Things', 'this-world-of-things-10', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'this-world-of-things-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'This World of Things', 'this-world-of-things-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Making Things', 'making-things-11', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'making-things-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Making Things', 'making-things-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Taking Charge of Waste', 'taking-charge-of-waste-12', 'Our Wondrous World Class 3 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'taking-charge-of-waste-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Taking Charge of Waste', 'taking-charge-of-waste-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 3 Subject: English (Santoor) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'Santoor', '12 chapters across 4 units (replaces Marigold).', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Colours', 'colours-1', 'Santoor Class 3 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'colours-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Colours', 'colours-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Badal and Moti', 'badal-and-moti-2', 'Santoor Class 3 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'badal-and-moti-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Badal and Moti', 'badal-and-moti-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Best Friends', 'best-friends-3', 'Santoor Class 3 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'best-friends-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Best Friends', 'best-friends-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Out in the Garden', 'out-in-the-garden-4', 'Santoor Class 3 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'out-in-the-garden-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Out in the Garden', 'out-in-the-garden-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Talking Toys', 'talking-toys-5', 'Santoor Class 3 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'talking-toys-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Talking Toys', 'talking-toys-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Paper Boats', 'paper-boats-6', 'Santoor Class 3 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'paper-boats-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Paper Boats', 'paper-boats-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'The Big Laddoo', 'the-big-laddoo-7', 'Santoor Class 3 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-big-laddoo-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Big Laddoo', 'the-big-laddoo-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Thank God!', 'thank-god-8', 'Santoor Class 3 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'thank-god-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Thank God!', 'thank-god-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Madhu''s Wish', 'madhu-s-wish-9', 'Santoor Class 3 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'madhu-s-wish-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Madhu''s Wish', 'madhu-s-wish-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Night', 'night-10', 'Santoor Class 3 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'night-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Night', 'night-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Chanda Mama Counts the Stars', 'chanda-mama-counts-the-stars-11', 'Santoor Class 3 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'chanda-mama-counts-the-stars-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Chanda Mama Counts the Stars', 'chanda-mama-counts-the-stars-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Chandrayaan', 'chandrayaan-12', 'Santoor Class 3 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'chandrayaan-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Chandrayaan', 'chandrayaan-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 3 Subject: Hindi (Veena (वीणा)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Hindi', 'hindi', 'Veena (वीणा)', '18 chapters across 5 units (replaces Rimjhim).', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'hindi' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'सीखो (Seekho)', 'veena-3-seekho', 'Veena Class 3 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-seekho' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'सीखो (Seekho)', 'veena-3-seekho')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'चींटी (Cheenti)', 'veena-3-cheenti', 'Veena Class 3 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-cheenti' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चींटी (Cheenti)', 'veena-3-cheenti')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'कितने पैर? (Kitne Pair?)', 'veena-3-kitne-pair', 'Veena Class 3 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-kitne-pair' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'कितने पैर? (Kitne Pair?)', 'veena-3-kitne-pair')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'बया हमारी चिड़िया रानी! (Baya Hamari Chidiya Rani)', 'veena-3-baya', 'Veena Class 3 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-baya' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बया हमारी चिड़िया रानी! (Baya Hamari Chidiya Rani)', 'veena-3-baya')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'आम का पेड़ (Aam ka Ped)', 'veena-3-aam-ka-ped', 'Veena Class 3 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-aam-ka-ped' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'आम का पेड़ (Aam ka Ped)', 'veena-3-aam-ka-ped')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'बीरबल की खिचड़ी (Birbal ki Khichdi)', 'veena-3-birbal-ki-khichdi', 'Veena Class 3 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-birbal-ki-khichdi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बीरबल की खिचड़ी (Birbal ki Khichdi)', 'veena-3-birbal-ki-khichdi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'मित्र को पत्र (Mitr ko Patra)', 'veena-3-mitr-ko-patra', 'Veena Class 3 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-mitr-ko-patra' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मित्र को पत्र (Mitr ko Patra)', 'veena-3-mitr-ko-patra')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'चतुर गीदड़ (Chatur Gidad)', 'veena-3-chatur-gidad', 'Veena Class 3 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-chatur-gidad' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चतुर गीदड़ (Chatur Gidad)', 'veena-3-chatur-gidad')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'प्रकृति पर्व – फूलदेई (Phooldei)', 'veena-3-phooldei', 'Veena Class 3 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-phooldei' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'प्रकृति पर्व – फूलदेई (Phooldei)', 'veena-3-phooldei')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'रस्साकशी (Rassakashi)', 'veena-3-rassakashi', 'Veena Class 3 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-rassakashi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'रस्साकशी (Rassakashi)', 'veena-3-rassakashi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'एक जादुई पिटारा (Ek Jadui Pitara)', 'veena-3-jadui-pitara', 'Veena Class 3 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-jadui-pitara' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'एक जादुई पिटारा (Ek Jadui Pitara)', 'veena-3-jadui-pitara')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'अपना-अपना काम (Apna-Apna Kaam)', 'veena-3-apna-apna-kaam', 'Veena Class 3 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-apna-apna-kaam' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'अपना-अपना काम (Apna-Apna Kaam)', 'veena-3-apna-apna-kaam')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'पेड़ों की अम्मा ''थिमक्का'' (Thimmakka)', 'veena-3-thimmakka', 'Veena Class 3 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-thimmakka' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'पेड़ों की अम्मा ''थिमक्का'' (Thimmakka)', 'veena-3-thimmakka')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'किसान की होशियारी (Kisan ki Hoshiyari)', 'veena-3-kisan-ki-hoshiyari', 'Veena Class 3 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-kisan-ki-hoshiyari' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'किसान की होशियारी (Kisan ki Hoshiyari)', 'veena-3-kisan-ki-hoshiyari')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'भारत (Bharat)', 'veena-3-bharat', 'Veena Class 3 (NCF-SE 2023) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-bharat' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'भारत (Bharat)', 'veena-3-bharat')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'चंद्रयान (संवाद) (Chandrayaan)', 'veena-3-chandrayaan', 'Veena Class 3 (NCF-SE 2023) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-chandrayaan' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चंद्रयान (संवाद) (Chandrayaan)', 'veena-3-chandrayaan')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 17, 'बोलने वाली माँद (Bolne Wali Maand)', 'veena-3-bolne-wali-maand', 'Veena Class 3 (NCF-SE 2023) — Chapter 17')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-bolne-wali-maand' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बोलने वाली माँद (Bolne Wali Maand)', 'veena-3-bolne-wali-maand')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 18, 'हम अनेक किंतु एक (Hum Anek Kintu Ek)', 'veena-3-hum-anek-kintu-ek', 'Veena Class 3 (NCF-SE 2023) — Chapter 18')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-3-hum-anek-kintu-ek' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हम अनेक किंतु एक (Hum Anek Kintu Ek)', 'veena-3-hum-anek-kintu-ek')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 4 (Preparatory) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 4 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 4, 'Class 4', 'class-4') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 4 Subject: Mathematics (Maths Mela) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'Maths Mela', '14 chapters.', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Shapes Around Us', 'shapes-around-us-1', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'shapes-around-us-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Shapes Around Us', 'shapes-around-us-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Hide and Seek', 'hide-and-seek-2', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'hide-and-seek-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Hide and Seek', 'hide-and-seek-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Pattern Around Us', 'pattern-around-us-3', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'pattern-around-us-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Pattern Around Us', 'pattern-around-us-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Thousands Around Us', 'thousands-around-us-4', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'thousands-around-us-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Thousands Around Us', 'thousands-around-us-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Sharing and Measuring', 'sharing-and-measuring-5', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sharing-and-measuring-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Sharing and Measuring', 'sharing-and-measuring-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Measuring Length', 'measuring-length-6', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'measuring-length-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Measuring Length', 'measuring-length-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'The Cleanest Village', 'the-cleanest-village-7', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-cleanest-village-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Cleanest Village', 'the-cleanest-village-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Weigh it, Pour it', 'weigh-it-pour-it-8', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'weigh-it-pour-it-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Weigh it, Pour it', 'weigh-it-pour-it-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Equal Groups', 'equal-groups-9', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'equal-groups-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Equal Groups', 'equal-groups-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Elephants, Tigers, and Leopards', 'elephants-tigers-and-leopards-10', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'elephants-tigers-and-leopards-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Elephants, Tigers, and Leopards', 'elephants-tigers-and-leopards-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Fun with Symmetry', 'fun-with-symmetry-11', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fun-with-symmetry-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fun with Symmetry', 'fun-with-symmetry-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Ticking Clocks and Turning Calendar', 'ticking-clocks-and-turning-calendar-12', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'ticking-clocks-and-turning-calendar-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Ticking Clocks and Turning Calendar', 'ticking-clocks-and-turning-calendar-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'The Transport Museum', 'the-transport-museum-13', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-transport-museum-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Transport Museum', 'the-transport-museum-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Data Handling', 'data-handling-14', 'Maths Mela Class 4 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'data-handling-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Data Handling', 'data-handling-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 4 Subject: The World Around Us (EVS) (Our Wondrous World) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'The World Around Us (EVS)', 'evs', 'Our Wondrous World', '10 chapters.', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'evs' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Living Together', 'living-together-1', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'living-together-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Living Together', 'living-together-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Exploring Our Neighbourhood', 'exploring-our-neighbourhood-2', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'exploring-our-neighbourhood-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Exploring Our Neighbourhood', 'exploring-our-neighbourhood-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Nature Trail', 'nature-trail-3', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nature-trail-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nature Trail', 'nature-trail-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Growing Up with Nature', 'growing-up-with-nature-4', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'growing-up-with-nature-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Growing Up with Nature', 'growing-up-with-nature-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Food for Health', 'food-for-health-5', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'food-for-health-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Food for Health', 'food-for-health-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Happy and Healthy Living', 'happy-and-healthy-living-6', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'happy-and-healthy-living-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Happy and Healthy Living', 'happy-and-healthy-living-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'How Things Work', 'how-things-work-7', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'how-things-work-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How Things Work', 'how-things-work-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'How Things Are Made', 'how-things-are-made-8', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'how-things-are-made-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How Things Are Made', 'how-things-are-made-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Different Lands, Different Lives', 'different-lands-different-lives-9', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'different-lands-different-lives-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Different Lands, Different Lives', 'different-lands-different-lives-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Our Sky', 'our-sky-10', 'Our Wondrous World Class 4 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'our-sky-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Our Sky', 'our-sky-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 4 Subject: English (Santoor) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'Santoor', 'All 12 chapters verified across 4 units.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Together We Can', 'together-we-can-1', 'Santoor Class 4 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'together-we-can-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Together We Can', 'together-we-can-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'The Tinkling Bells', 'the-tinkling-bells-2', 'Santoor Class 4 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-tinkling-bells-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Tinkling Bells', 'the-tinkling-bells-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Be Smart, Be Safe', 'be-smart-be-safe-3', 'Santoor Class 4 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'be-smart-be-safe-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Be Smart, Be Safe', 'be-smart-be-safe-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'One Thing at a Time', 'one-thing-at-a-time-4', 'Santoor Class 4 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'one-thing-at-a-time-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'One Thing at a Time', 'one-thing-at-a-time-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'The Old Stag', 'the-old-stag-5', 'Santoor Class 4 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-old-stag-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Old Stag', 'the-old-stag-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Braille', 'braille-6', 'Santoor Class 4 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'braille-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Braille', 'braille-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Fit Body, Fit Mind, Fit Nation', 'fit-body-fit-mind-fit-nation-7', 'Santoor Class 4 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fit-body-fit-mind-fit-nation-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fit Body, Fit Mind, Fit Nation', 'fit-body-fit-mind-fit-nation-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'The Lagori Champions', 'the-lagori-champions-8', 'Santoor Class 4 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-lagori-champions-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Lagori Champions', 'the-lagori-champions-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Hekko', 'hekko-9', 'Santoor Class 4 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'hekko-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Hekko', 'hekko-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'The Swing', 'the-swing-10', 'Santoor Class 4 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-swing-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Swing', 'the-swing-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'A Journey to the Magical Mountains', 'a-journey-to-the-magical-mountains-11', 'Santoor Class 4 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-journey-to-the-magical-mountains-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Journey to the Magical Mountains', 'a-journey-to-the-magical-mountains-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Maheshwar', 'maheshwar-12', 'Santoor Class 4 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'maheshwar-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Maheshwar', 'maheshwar-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 4 Subject: Hindi (Veena (वीणा)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Hindi', 'hindi', 'Veena (वीणा)', '13 chapters verified.', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'hindi' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'चिड़िया का गीत (Chidiya ka Geet)', 'veena-4-chidiya-ka-geet', 'Veena Class 4 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-chidiya-ka-geet' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चिड़िया का गीत (Chidiya ka Geet)', 'veena-4-chidiya-ka-geet')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'बगीचे का घोंघा (Bagiche ka Ghongha)', 'veena-4-bagiche-ka-ghongha', 'Veena Class 4 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-bagiche-ka-ghongha' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बगीचे का घोंघा (Bagiche ka Ghongha)', 'veena-4-bagiche-ka-ghongha')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'नीम (Neem)', 'veena-4-neem', 'Veena Class 4 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-neem' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'नीम (Neem)', 'veena-4-neem')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'हमारा आहार (Hamara Aahar)', 'veena-4-hamara-aahar', 'Veena Class 4 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-hamara-aahar' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हमारा आहार (Hamara Aahar)', 'veena-4-hamara-aahar')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'आसमान गिरा (Aasman Gira)', 'veena-4-aasman-gira', 'Veena Class 4 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-aasman-gira' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'आसमान गिरा (Aasman Gira)', 'veena-4-aasman-gira')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'जयपुर से पत्र (Jaipur se Patra)', 'veena-4-jaipur-se-patra', 'Veena Class 4 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-jaipur-se-patra' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'जयपुर से पत्र (Jaipur se Patra)', 'veena-4-jaipur-se-patra')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'नकली हीरे (Nakli Heere)', 'veena-4-nakli-heere', 'Veena Class 4 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-nakli-heere' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'नकली हीरे (Nakli Heere)', 'veena-4-nakli-heere')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'ओणम के रंग (Onam ke Rang)', 'veena-4-onam-ke-rang', 'Veena Class 4 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-onam-ke-rang' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'ओणम के रंग (Onam ke Rang)', 'veena-4-onam-ke-rang')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'मिठाइयों का सम्मेलन (Mithaiyon ka Sammelan)', 'veena-4-mithaiyon-ka-sammelan', 'Veena Class 4 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-mithaiyon-ka-sammelan' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मिठाइयों का सम्मेलन (Mithaiyon ka Sammelan)', 'veena-4-mithaiyon-ka-sammelan')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'कैमरा (Camera)', 'veena-4-camera', 'Veena Class 4 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-camera' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'कैमरा (Camera)', 'veena-4-camera')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'कविता का कमाल (Kavita ka Kamaal)', 'veena-4-kavita-ka-kamaal', 'Veena Class 4 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-kavita-ka-kamaal' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'कविता का कमाल (Kavita ka Kamaal)', 'veena-4-kavita-ka-kamaal')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'शतरंज में मात (Shatranj mein Maat)', 'veena-4-shatranj-mein-maat', 'Veena Class 4 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-shatranj-mein-maat' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'शतरंज में मात (Shatranj mein Maat)', 'veena-4-shatranj-mein-maat')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'हमारा आदित्य (Hamara Aditya)', 'veena-4-hamara-aditya', 'Veena Class 4 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-4-hamara-aditya' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हमारा आदित्य (Hamara Aditya)', 'veena-4-hamara-aditya')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 5 (Preparatory) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 5 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 5, 'Class 5', 'class-5') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 5 Subject: Mathematics (Maths Mela) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'Maths Mela', '15 chapters.', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'We the Travellers — I', 'we-the-travellers-i-1', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'we-the-travellers-i-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'We the Travellers — I', 'we-the-travellers-i-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Fractions', 'fractions-2', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fractions-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fractions', 'fractions-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Angles as Turns', 'angles-as-turns-3', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'angles-as-turns-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Angles as Turns', 'angles-as-turns-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'We the Travellers — II', 'we-the-travellers-ii-4', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'we-the-travellers-ii-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'We the Travellers — II', 'we-the-travellers-ii-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Far and Near', 'far-and-near-5', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'far-and-near-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Far and Near', 'far-and-near-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'The Dairy Farm', 'the-dairy-farm-6', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-dairy-farm-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Dairy Farm', 'the-dairy-farm-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Shapes and Patterns', 'shapes-and-patterns-7', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'shapes-and-patterns-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Shapes and Patterns', 'shapes-and-patterns-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Weight and Capacity', 'weight-and-capacity-8', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'weight-and-capacity-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Weight and Capacity', 'weight-and-capacity-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Coconut Farm', 'coconut-farm-9', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'coconut-farm-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Coconut Farm', 'coconut-farm-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Symmetrical Designs', 'symmetrical-designs-10', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'symmetrical-designs-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Symmetrical Designs', 'symmetrical-designs-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Grandmother''s Quilt', 'grandmother-s-quilt-11', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'grandmother-s-quilt-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Grandmother''s Quilt', 'grandmother-s-quilt-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Racing Seconds', 'racing-seconds-12', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'racing-seconds-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Racing Seconds', 'racing-seconds-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Animal Jumps', 'animal-jumps-13', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'animal-jumps-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Animal Jumps', 'animal-jumps-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Maps and Locations', 'maps-and-locations-14', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'maps-and-locations-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Maps and Locations', 'maps-and-locations-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'Data Through Pictures', 'data-through-pictures-15', 'Maths Mela Class 5 (NCF-SE 2023) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'data-through-pictures-15' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Data Through Pictures', 'data-through-pictures-15')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 5 Subject: The World Around Us (EVS) (Our Wondrous World) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'The World Around Us (EVS)', 'evs', 'Our Wondrous World', '10 chapters.', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'evs' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Life Around Us', 'life-around-us-1', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'life-around-us-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Life Around Us', 'life-around-us-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Journey of a River', 'journey-of-a-river-2', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'journey-of-a-river-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Journey of a River', 'journey-of-a-river-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Health and Well-being', 'health-and-well-being-3', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'health-and-well-being-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Health and Well-being', 'health-and-well-being-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Our School: A Happy Place', 'our-school-a-happy-place-4', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'our-school-a-happy-place-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Our School: A Happy Place', 'our-school-a-happy-place-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Incredible India', 'incredible-india-5', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'incredible-india-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Incredible India', 'incredible-india-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Some Unique Places', 'some-unique-places-6', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'some-unique-places-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Some Unique Places', 'some-unique-places-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Things Around Us', 'things-around-us-7', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'things-around-us-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Things Around Us', 'things-around-us-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Clothes: How Things Are Made', 'clothes-how-things-are-made-8', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'clothes-how-things-are-made-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Clothes: How Things Are Made', 'clothes-how-things-are-made-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Our Amazing Planet', 'our-amazing-planet-9', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'our-amazing-planet-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Our Amazing Planet', 'our-amazing-planet-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Earth: Our Shared Home', 'earth-our-shared-home-10', 'Our Wondrous World Class 5 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'earth-our-shared-home-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Earth: Our Shared Home', 'earth-our-shared-home-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 5 Subject: English (Santoor) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'Santoor', '10 chapters.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Papa''s Spectacles', 'papa-s-spectacles-1', 'Santoor Class 5 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'papa-s-spectacles-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Papa''s Spectacles', 'papa-s-spectacles-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Gone with the Scooter', 'gone-with-the-scooter-2', 'Santoor Class 5 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'gone-with-the-scooter-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Gone with the Scooter', 'gone-with-the-scooter-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'The Rainbow', 'the-rainbow-3', 'Santoor Class 5 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-rainbow-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Rainbow', 'the-rainbow-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'The Wise Parrot', 'the-wise-parrot-4', 'Santoor Class 5 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-wise-parrot-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Wise Parrot', 'the-wise-parrot-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'The Frog', 'the-frog-5', 'Santoor Class 5 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-frog-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Frog', 'the-frog-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'What a Tank!', 'what-a-tank-6', 'Santoor Class 5 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'what-a-tank-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'What a Tank!', 'what-a-tank-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Gilli Danda', 'gilli-danda-7', 'Santoor Class 5 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'gilli-danda-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Gilli Danda', 'gilli-danda-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'The Decision of the Panchayat', 'the-decision-of-the-panchayat-8', 'Santoor Class 5 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-decision-of-the-panchayat-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Decision of the Panchayat', 'the-decision-of-the-panchayat-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Vocation', 'vocation-9', 'Santoor Class 5 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'vocation-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Vocation', 'vocation-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Glass Bangles', 'glass-bangles-10', 'Santoor Class 5 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'glass-bangles-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Glass Bangles', 'glass-bangles-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 5 Subject: Hindi (Veena (वीणा)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Hindi', 'hindi', 'Veena (वीणा)', '11 chapters verified cleanly; Ch 4 flagged UNVERIFIED due to spelling ambiguity across secondary listings.', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'hindi' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'किरण (Kiran)', 'veena-5-kiran', 'Veena Class 5 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-kiran' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'किरण (Kiran)', 'veena-5-kiran')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'न्याय की कुर्सी (Nyay ki Kursi)', 'veena-5-nyay-ki-kursi', 'Veena Class 5 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-nyay-ki-kursi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'न्याय की कुर्सी (Nyay ki Kursi)', 'veena-5-nyay-ki-kursi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'चाँद का कुर्ता (Chand ka Kurta)', 'veena-5-chand-ka-kurta', 'Veena Class 5 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-chand-ka-kurta' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चाँद का कुर्ता (Chand ka Kurta)', 'veena-5-chand-ka-kurta')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'सुंदरिया (Sundariya)', 'veena-5-sundariya', 'Veena Class 5 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-sundariya' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'सुंदरिया (Sundariya)', 'veena-5-sundariya')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'चतुर चित्रकार (Chatur Chitrakar)', 'veena-5-chatur-chitrakar', 'Veena Class 5 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-chatur-chitrakar' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चतुर चित्रकार (Chatur Chitrakar)', 'veena-5-chatur-chitrakar')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'मेरा बचपन (Mera Bachpan)', 'veena-5-mera-bachpan', 'Veena Class 5 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-mera-bachpan' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मेरा बचपन (Mera Bachpan)', 'veena-5-mera-bachpan')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'काजीरंगा राष्ट्रीय उद्यान की यात्रा (Kaziranga)', 'veena-5-kaziranga', 'Veena Class 5 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-kaziranga' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'काजीरंगा राष्ट्रीय उद्यान की यात्रा (Kaziranga)', 'veena-5-kaziranga')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'न्याय (Nyay)', 'veena-5-nyay', 'Veena Class 5 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-nyay' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'न्याय (Nyay)', 'veena-5-nyay')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'तीन मछलियाँ (Teen Machliyan)', 'veena-5-teen-machliyan', 'Veena Class 5 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-teen-machliyan' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'तीन मछलियाँ (Teen Machliyan)', 'veena-5-teen-machliyan')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'हमारे ये कलामंदिर (Humare ye Kalamandir)', 'veena-5-kalamandir', 'Veena Class 5 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-kalamandir' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हमारे ये कलामंदिर (Humare ye Kalamandir)', 'veena-5-kalamandir')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'गंगा की कहानी (Ganga ki Kahani)', 'veena-5-ganga-ki-kahani', 'Veena Class 5 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'veena-5-ganga-ki-kahani' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'गंगा की कहानी (Ganga ki Kahani)', 'veena-5-ganga-ki-kahani')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 6 (Middle) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 6 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 6, 'Class 6', 'class-6') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 6 Subject: Science (Curiosity) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Science', 'science', 'Curiosity', '12 chapters (subject shell already exists in production DB).', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'The Wonderful World of Science', 'the-wonderful-world-of-science-1', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-wonderful-world-of-science-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Wonderful World of Science', 'the-wonderful-world-of-science-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Diversity in the Living World', 'diversity-in-the-living-world-2', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'diversity-in-the-living-world-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Diversity in the Living World', 'diversity-in-the-living-world-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Mindful Eating — A Path to a Healthy Body', 'mindful-eating-a-path-to-a-healthy-body-3', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'mindful-eating-a-path-to-a-healthy-body-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Mindful Eating — A Path to a Healthy Body', 'mindful-eating-a-path-to-a-healthy-body-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Exploring Magnets', 'exploring-magnets-4', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'exploring-magnets-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Exploring Magnets', 'exploring-magnets-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Measurement of Length and Motion', 'measurement-of-length-and-motion-5', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'measurement-of-length-and-motion-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Measurement of Length and Motion', 'measurement-of-length-and-motion-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Materials Around Us', 'materials-around-us-6', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'materials-around-us-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Materials Around Us', 'materials-around-us-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Temperature and its Measurement', 'temperature-and-its-measurement-7', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'temperature-and-its-measurement-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Temperature and its Measurement', 'temperature-and-its-measurement-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'A Journey through States of Water', 'a-journey-through-states-of-water-8', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-journey-through-states-of-water-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Journey through States of Water', 'a-journey-through-states-of-water-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Methods of Separation in Everyday Life', 'methods-of-separation-in-everyday-life-9', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'methods-of-separation-in-everyday-life-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Methods of Separation in Everyday Life', 'methods-of-separation-in-everyday-life-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Living Creatures — Exploring their Characteristics', 'living-creatures-exploring-their-characteristics-10', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'living-creatures-exploring-their-characteristics-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Living Creatures — Exploring their Characteristics', 'living-creatures-exploring-their-characteristics-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Nature''s Treasures', 'nature-s-treasures-11', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nature-s-treasures-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nature''s Treasures', 'nature-s-treasures-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Beyond Earth', 'beyond-earth-12', 'Curiosity Class 6 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'beyond-earth-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Beyond Earth', 'beyond-earth-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 6 Subject: Social Science (Exploring Society: India and Beyond) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science', 'social-science', 'Exploring Society: India and Beyond', '14 integrated chapters (subject shell already exists in production DB).', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'social-science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Locating Places on the Earth', 'locating-places-on-the-earth-1', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'locating-places-on-the-earth-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Locating Places on the Earth', 'locating-places-on-the-earth-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Oceans and Continents', 'oceans-and-continents-2', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'oceans-and-continents-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Oceans and Continents', 'oceans-and-continents-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Landforms and Life', 'landforms-and-life-3', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'landforms-and-life-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Landforms and Life', 'landforms-and-life-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Timeline and Sources of History', 'timeline-and-sources-of-history-4', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'timeline-and-sources-of-history-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Timeline and Sources of History', 'timeline-and-sources-of-history-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'India, That Is Bharat', 'india-that-is-bharat-5', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'india-that-is-bharat-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'India, That Is Bharat', 'india-that-is-bharat-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'The Beginnings of Indian Civilisation', 'the-beginnings-of-indian-civilisation-6', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-beginnings-of-indian-civilisation-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Beginnings of Indian Civilisation', 'the-beginnings-of-indian-civilisation-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'India''s Cultural Roots', 'india-s-cultural-roots-7', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'india-s-cultural-roots-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'India''s Cultural Roots', 'india-s-cultural-roots-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Unity in Diversity, or ''Many in the One''', 'unity-in-diversity-or-many-in-the-one-8', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'unity-in-diversity-or-many-in-the-one-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Unity in Diversity, or ''Many in the One''', 'unity-in-diversity-or-many-in-the-one-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Family and Community', 'family-and-community-9', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'family-and-community-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Family and Community', 'family-and-community-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Grassroots Democracy, Part 1: Governance', 'grassroots-democracy-part-1-governance-10', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'grassroots-democracy-part-1-governance-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Grassroots Democracy, Part 1: Governance', 'grassroots-democracy-part-1-governance-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Grassroots Democracy, Part 2: Local Government in Rural Areas', 'grassroots-democracy-part-2-local-government-in-rural-areas-11', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'grassroots-democracy-part-2-local-government-in-rural-areas-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Grassroots Democracy, Part 2: Local Government in Rural Areas', 'grassroots-democracy-part-2-local-government-in-rural-areas-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Grassroots Democracy, Part 3: Local Government in Urban Areas', 'grassroots-democracy-part-3-local-government-in-urban-areas-12', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'grassroots-democracy-part-3-local-government-in-urban-areas-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Grassroots Democracy, Part 3: Local Government in Urban Areas', 'grassroots-democracy-part-3-local-government-in-urban-areas-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'The Value of Work', 'the-value-of-work-13', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-value-of-work-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Value of Work', 'the-value-of-work-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Economic Activities Around Us', 'economic-activities-around-us-14', 'Exploring Society Class 6 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'economic-activities-around-us-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Economic Activities Around Us', 'economic-activities-around-us-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 6 Subject: English (Poorvi) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'Poorvi', '5 thematic units verified; Unit 1–3 official ncert.nic.in readings included verbatim, Unit 4–5 piece sublists excluded as UNVERIFIED due to source discrepancies.', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Unit 1: Fables and Folk Tales', 'unit-1-fables-and-folk-tales-1', 'Poorvi Class 6 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'unit-1-fables-and-folk-tales-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Bottle of Dew', 'a-bottle-of-dew-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Raven and the Fox', 'the-raven-and-the-fox-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Rama to the Rescue', 'rama-to-the-rescue-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Unit 2: Friendship', 'unit-2-friendship-2', 'Poorvi Class 6 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'unit-2-friendship-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Unlikely Best Friends', 'unit-2-friendship-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Unit 3: Nurturing Nature', 'unit-3-nurturing-nature-3', 'Poorvi Class 6 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'unit-3-nurturing-nature-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Neem Baba', 'neem-baba-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'What a Bird Thought', 'what-a-bird-thought-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Unit 4: Sports and Wellness', 'unit-4-sports-and-wellness-4', 'Poorvi Class 6 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'unit-4-sports-and-wellness-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Change of Heart', 'unit-4-sports-and-wellness-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Unit 5: Culture and Tradition', 'unit-5-culture-and-tradition-5', 'Poorvi Class 6 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'unit-5-culture-and-tradition-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Unit 5: Culture and Tradition', 'unit-5-culture-and-tradition-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 6 Subject: Hindi (Malhar (मल्हार)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Hindi', 'hindi', 'Malhar (मल्हार)', '13 chapters.', 5, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'hindi' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'मातृभूमि (कविता)', 'malhar-6-matribhumi', 'Malhar Class 6 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-matribhumi' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मातृभूमि (कविता)', 'malhar-6-matribhumi')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'गोल (संस्मरण)', 'malhar-6-gol', 'Malhar Class 6 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-gol' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'गोल (संस्मरण)', 'malhar-6-gol')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'पहली बूँद (कविता)', 'malhar-6-pahli-boond', 'Malhar Class 6 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-pahli-boond' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'पहली बूँद (कविता)', 'malhar-6-pahli-boond')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'हार की जीत (कहानी)', 'malhar-6-haar-ki-jeet', 'Malhar Class 6 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-haar-ki-jeet' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हार की जीत (कहानी)', 'malhar-6-haar-ki-jeet')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'रहीम के दोहे', 'malhar-6-rahim-ke-dohe', 'Malhar Class 6 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-rahim-ke-dohe' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'रहीम के दोहे', 'malhar-6-rahim-ke-dohe')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'मेरी माँ (आत्मकथा)', 'malhar-6-meri-maa', 'Malhar Class 6 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-meri-maa' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मेरी माँ (आत्मकथा)', 'malhar-6-meri-maa')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'जलाते चलो ये दिये स्नेह भर-भर', 'malhar-6-jalate-chalo', 'Malhar Class 6 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-jalate-chalo' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'जलाते चलो ये दिये स्नेह भर-भर', 'malhar-6-jalate-chalo')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'सत्रिया और बिहू नृत्य', 'malhar-6-sattriya-bihu', 'Malhar Class 6 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-sattriya-bihu' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'सत्रिया और बिहू नृत्य', 'malhar-6-sattriya-bihu')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'मैया मैं नहिं माखन खायो', 'malhar-6-maiya-makhan', 'Malhar Class 6 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-maiya-makhan' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मैया मैं नहिं माखन खायो', 'malhar-6-maiya-makhan')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'परीक्षा (कहानी)', 'malhar-6-pariksha', 'Malhar Class 6 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-pariksha' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'परीक्षा (कहानी)', 'malhar-6-pariksha')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'चेतक की वीरता', 'malhar-6-chetak-ki-veerta', 'Malhar Class 6 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-chetak-ki-veerta' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चेतक की वीरता', 'malhar-6-chetak-ki-veerta')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'हिंद महासागर में छोटा-सा हिंदुस्तान', 'malhar-6-hind-mahasagar', 'Malhar Class 6 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-hind-mahasagar' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'हिंद महासागर में छोटा-सा हिंदुस्तान', 'malhar-6-hind-mahasagar')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'पेड़ की बात', 'malhar-6-ped-ki-baat', 'Malhar Class 6 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-6-ped-ki-baat' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'पेड़ की बात', 'malhar-6-ped-ki-baat')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 7 (Middle) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 7 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 7, 'Class 7', 'class-7') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 7 Subject: Mathematics (Ganita Prakash) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'Ganita Prakash', 'Part 1 Chapters 1–8 verified directly against NCERT portal.', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Large Numbers Around Us', 'large-numbers-around-us-1', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'large-numbers-around-us-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Large Numbers Around Us', 'large-numbers-around-us-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Arithmetic Expressions', 'arithmetic-expressions-2', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'arithmetic-expressions-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Arithmetic Expressions', 'arithmetic-expressions-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'A Peek Beyond the Point', 'a-peek-beyond-the-point-3', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-peek-beyond-the-point-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Peek Beyond the Point', 'a-peek-beyond-the-point-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Expressions Using Letter-Numbers', 'expressions-using-letter-numbers-4', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'expressions-using-letter-numbers-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Expressions Using Letter-Numbers', 'expressions-using-letter-numbers-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Parallel and Intersecting Lines', 'parallel-and-intersecting-lines-5', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'parallel-and-intersecting-lines-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Parallel and Intersecting Lines', 'parallel-and-intersecting-lines-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Number Play', 'number-play-6', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'number-play-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Number Play', 'number-play-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'A Tale of Three Intersecting Lines', 'a-tale-of-three-intersecting-lines-7', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-tale-of-three-intersecting-lines-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Tale of Three Intersecting Lines', 'a-tale-of-three-intersecting-lines-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Working with Fractions', 'working-with-fractions-8', 'Ganita Prakash Class 7 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'working-with-fractions-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Working with Fractions', 'working-with-fractions-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 7 Subject: Science (Curiosity) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Science', 'science', 'Curiosity', '12 chapters.', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'The Ever-Evolving World of Science', 'the-ever-evolving-world-of-science-1', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-ever-evolving-world-of-science-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Ever-Evolving World of Science', 'the-ever-evolving-world-of-science-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Exploring Substances: Acidic, Basic, and Neutral', 'exploring-substances-acidic-basic-and-neutral-2', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'exploring-substances-acidic-basic-and-neutral-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Exploring Substances: Acidic, Basic, and Neutral', 'exploring-substances-acidic-basic-and-neutral-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Electricity: Circuits and their Components', 'electricity-circuits-and-their-components-3', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electricity-circuits-and-their-components-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electricity: Circuits and their Components', 'electricity-circuits-and-their-components-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'The World of Metals and Non-metals', 'the-world-of-metals-and-non-metals-4', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-world-of-metals-and-non-metals-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The World of Metals and Non-metals', 'the-world-of-metals-and-non-metals-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Changes Around Us: Physical and Chemical', 'changes-around-us-physical-and-chemical-5', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'changes-around-us-physical-and-chemical-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Changes Around Us: Physical and Chemical', 'changes-around-us-physical-and-chemical-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Adolescence: A Stage of Growth and Change', 'adolescence-a-stage-of-growth-and-change-6', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'adolescence-a-stage-of-growth-and-change-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Adolescence: A Stage of Growth and Change', 'adolescence-a-stage-of-growth-and-change-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Heat Transfer in Nature', 'heat-transfer-in-nature-7', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'heat-transfer-in-nature-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Heat Transfer in Nature', 'heat-transfer-in-nature-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Measurement of Time and Motion', 'measurement-of-time-and-motion-8', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'measurement-of-time-and-motion-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Measurement of Time and Motion', 'measurement-of-time-and-motion-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Life Processes in Animals', 'life-processes-in-animals-9', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'life-processes-in-animals-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Life Processes in Animals', 'life-processes-in-animals-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Life Processes in Plants', 'life-processes-in-plants-10', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'life-processes-in-plants-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Life Processes in Plants', 'life-processes-in-plants-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Light: Shadows and Reflections', 'light-shadows-and-reflections-11', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'light-shadows-and-reflections-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Light: Shadows and Reflections', 'light-shadows-and-reflections-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Earth, Moon, and the Sun', 'earth-moon-and-the-sun-12', 'Curiosity Class 7 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'earth-moon-and-the-sun-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Earth, Moon, and the Sun', 'earth-moon-and-the-sun-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 7 Subject: Social Science (Exploring Society: India and Beyond) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science', 'social-science', 'Exploring Society: India and Beyond', '20 chapters across Parts I & II.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'social-science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Geographical Diversity of India', 'geographical-diversity-of-india-1', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'geographical-diversity-of-india-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Geographical Diversity of India', 'geographical-diversity-of-india-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Understanding the Weather', 'understanding-the-weather-2', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'understanding-the-weather-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Understanding the Weather', 'understanding-the-weather-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Climates of India', 'climates-of-india-3', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'climates-of-india-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Climates of India', 'climates-of-india-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'New Beginnings: Cities and States', 'new-beginnings-cities-and-states-4', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'new-beginnings-cities-and-states-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'New Beginnings: Cities and States', 'new-beginnings-cities-and-states-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'The Rise of Empires', 'the-rise-of-empires-5', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-rise-of-empires-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Rise of Empires', 'the-rise-of-empires-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'The Age of Reorganisation', 'the-age-of-reorganisation-6', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-age-of-reorganisation-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Age of Reorganisation', 'the-age-of-reorganisation-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'The Gupta Era: An Age of Tireless Creativity', 'the-gupta-era-an-age-of-tireless-creativity-7', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-gupta-era-an-age-of-tireless-creativity-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Gupta Era: An Age of Tireless Creativity', 'the-gupta-era-an-age-of-tireless-creativity-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'How the Land Becomes Sacred', 'how-the-land-becomes-sacred-8', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'how-the-land-becomes-sacred-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How the Land Becomes Sacred', 'how-the-land-becomes-sacred-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'From the Rulers to the Ruled: Types of Governments', 'from-the-rulers-to-the-ruled-types-of-governments-9', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'from-the-rulers-to-the-ruled-types-of-governments-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'From the Rulers to the Ruled: Types of Governments', 'from-the-rulers-to-the-ruled-types-of-governments-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'The Constitution of India — An Introduction', 'the-constitution-of-india-an-introduction-10', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-constitution-of-india-an-introduction-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Constitution of India — An Introduction', 'the-constitution-of-india-an-introduction-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'From Barter to Money', 'from-barter-to-money-11', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'from-barter-to-money-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'From Barter to Money', 'from-barter-to-money-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Understanding Markets', 'understanding-markets-12', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'understanding-markets-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Understanding Markets', 'understanding-markets-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'The Story of Indian Farming', 'the-story-of-indian-farming-13', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-story-of-indian-farming-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Story of Indian Farming', 'the-story-of-indian-farming-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'India and Her Neighbours', 'india-and-her-neighbours-14', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'india-and-her-neighbours-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'India and Her Neighbours', 'india-and-her-neighbours-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'Empires and Kingdoms: 6th to 10th Centuries', 'empires-and-kingdoms-6th-to-10th-centuries-15', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'empires-and-kingdoms-6th-to-10th-centuries-15' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Empires and Kingdoms: 6th to 10th Centuries', 'empires-and-kingdoms-6th-to-10th-centuries-15')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'Turning Tides: 11th and 12th Centuries', 'turning-tides-11th-and-12th-centuries-16', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'turning-tides-11th-and-12th-centuries-16' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Turning Tides: 11th and 12th Centuries', 'turning-tides-11th-and-12th-centuries-16')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 17, 'India, a Home to Many', 'india-a-home-to-many-17', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 17')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'india-a-home-to-many-17' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'India, a Home to Many', 'india-a-home-to-many-17')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 18, 'The State, the Government, and You', 'the-state-the-government-and-you-18', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 18')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-state-the-government-and-you-18' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The State, the Government, and You', 'the-state-the-government-and-you-18')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 19, 'Infrastructure: Engine of India''s Development', 'infrastructure-engine-of-india-s-development-19', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 19')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'infrastructure-engine-of-india-s-development-19' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Infrastructure: Engine of India''s Development', 'infrastructure-engine-of-india-s-development-19')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 20, 'Banks and the Magic of Finance', 'banks-and-the-magic-of-finance-20', 'Exploring Society Class 7 (NCF-SE 2023) — Chapter 20')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'banks-and-the-magic-of-finance-20' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Banks and the Magic of Finance', 'banks-and-the-magic-of-finance-20')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 7 Subject: Hindi (Malhar (मल्हार)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Hindi', 'hindi', 'Malhar (मल्हार)', '10 chapters verified.', 5, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'hindi' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'माँ, कह एक कहानी', 'malhar-7-maa-kah-ek-kahani', 'Malhar Class 7 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-maa-kah-ek-kahani' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'माँ, कह एक कहानी', 'malhar-7-maa-kah-ek-kahani')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'तीन बुद्धिमान', 'malhar-7-teen-buddhimaan', 'Malhar Class 7 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-teen-buddhimaan' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'तीन बुद्धिमान', 'malhar-7-teen-buddhimaan')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'फूल और काँटा', 'malhar-7-phool-aur-kanta', 'Malhar Class 7 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-phool-aur-kanta' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'फूल और काँटा', 'malhar-7-phool-aur-kanta')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'पानी रे पानी', 'malhar-7-paani-re-paani', 'Malhar Class 7 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-paani-re-paani' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'पानी रे पानी', 'malhar-7-paani-re-paani')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'नहीं होना बीमार', 'malhar-7-nahi-hona-bimaar', 'Malhar Class 7 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-nahi-hona-bimaar' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'नहीं होना बीमार', 'malhar-7-nahi-hona-bimaar')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'गिरिधर कविराय की कुंडलिया', 'malhar-7-giridhar-kundaliya', 'Malhar Class 7 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-giridhar-kundaliya' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'गिरिधर कविराय की कुंडलिया', 'malhar-7-giridhar-kundaliya')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'वर्षा बहार', 'malhar-7-varsha-bahaar', 'Malhar Class 7 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-varsha-bahaar' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'वर्षा बहार', 'malhar-7-varsha-bahaar')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'बिरजू महाराज से साक्षात्कार', 'malhar-7-birju-maharaj', 'Malhar Class 7 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-birju-maharaj' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'बिरजू महाराज से साक्षात्कार', 'malhar-7-birju-maharaj')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'चिड़िया', 'malhar-7-chidiya', 'Malhar Class 7 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-chidiya' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'चिड़िया', 'malhar-7-chidiya')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'मीरा के पद', 'malhar-7-meera-ke-pad', 'Malhar Class 7 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'malhar-7-meera-ke-pad' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'मीरा के पद', 'malhar-7-meera-ke-pad')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 8 (Middle) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 8 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 8, 'Class 8', 'class-8') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 8 Subject: Mathematics (Ganita Prakash (Parts 1 & 2)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'Ganita Prakash (Parts 1 & 2)', '14 chapters across Parts 1 & 2.', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'A Square and A Cube', 'a-square-and-a-cube-1', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-square-and-a-cube-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Square and A Cube', 'a-square-and-a-cube-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Power Play', 'power-play-2', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'power-play-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Power Play', 'power-play-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'A Story of Numbers', 'a-story-of-numbers-3', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-story-of-numbers-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Story of Numbers', 'a-story-of-numbers-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Quadrilaterals', 'quadrilaterals-4', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'quadrilaterals-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Quadrilaterals', 'quadrilaterals-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Number Play', 'number-play-5', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'number-play-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Number Play', 'number-play-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'We Distribute, Yet Things Multiply', 'we-distribute-yet-things-multiply-6', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'we-distribute-yet-things-multiply-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'We Distribute, Yet Things Multiply', 'we-distribute-yet-things-multiply-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Proportional Reasoning-1', 'proportional-reasoning-1-7', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'proportional-reasoning-1-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Proportional Reasoning-1', 'proportional-reasoning-1-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Fractions in Disguise', 'fractions-in-disguise-8', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'fractions-in-disguise-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fractions in Disguise', 'fractions-in-disguise-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'The Baudhayana-Pythagoras Theorem', 'the-baudhayana-pythagoras-theorem-9', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-baudhayana-pythagoras-theorem-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Baudhayana-Pythagoras Theorem', 'the-baudhayana-pythagoras-theorem-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Proportional Reasoning-2', 'proportional-reasoning-2-10', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'proportional-reasoning-2-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Proportional Reasoning-2', 'proportional-reasoning-2-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Exploring Some Geometric Themes', 'exploring-some-geometric-themes-11', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'exploring-some-geometric-themes-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Exploring Some Geometric Themes', 'exploring-some-geometric-themes-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Tales by Dots and Lines', 'tales-by-dots-and-lines-12', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'tales-by-dots-and-lines-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Tales by Dots and Lines', 'tales-by-dots-and-lines-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Algebra Play', 'algebra-play-13', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'algebra-play-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Algebra Play', 'algebra-play-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Area', 'area-14', 'Ganita Prakash Class 8 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'area-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Area', 'area-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 8 Subject: Science (Curiosity) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Science', 'science', 'Curiosity', '13 chapters.', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Exploring the Investigative World of Science', 'exploring-the-investigative-world-of-science-1', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'exploring-the-investigative-world-of-science-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Exploring the Investigative World of Science', 'exploring-the-investigative-world-of-science-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'The Invisible Living World: Beyond Our Naked Eye', 'the-invisible-living-world-beyond-our-naked-eye-2', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-invisible-living-world-beyond-our-naked-eye-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Invisible Living World: Beyond Our Naked Eye', 'the-invisible-living-world-beyond-our-naked-eye-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Health: The Ultimate Treasure', 'health-the-ultimate-treasure-3', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'health-the-ultimate-treasure-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Health: The Ultimate Treasure', 'health-the-ultimate-treasure-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Electricity: Magnetic and Heating Effects', 'electricity-magnetic-and-heating-effects-4', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electricity-magnetic-and-heating-effects-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electricity: Magnetic and Heating Effects', 'electricity-magnetic-and-heating-effects-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Exploring Forces', 'exploring-forces-5', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'exploring-forces-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Exploring Forces', 'exploring-forces-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Pressure, Winds, Storms, and Cyclones', 'pressure-winds-storms-and-cyclones-6', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'pressure-winds-storms-and-cyclones-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Pressure, Winds, Storms, and Cyclones', 'pressure-winds-storms-and-cyclones-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Particulate Nature of Matter', 'particulate-nature-of-matter-7', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'particulate-nature-of-matter-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Particulate Nature of Matter', 'particulate-nature-of-matter-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Nature of Matter: Elements, Compounds, and Mixtures', 'nature-of-matter-elements-compounds-and-mixtures-8', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nature-of-matter-elements-compounds-and-mixtures-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nature of Matter: Elements, Compounds, and Mixtures', 'nature-of-matter-elements-compounds-and-mixtures-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'The Amazing World of Solutes, Solvents, and Solutions', 'the-amazing-world-of-solutes-solvents-and-solutions-9', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-amazing-world-of-solutes-solvents-and-solutions-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Amazing World of Solutes, Solvents, and Solutions', 'the-amazing-world-of-solutes-solvents-and-solutions-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Light: Mirrors and Lenses', 'light-mirrors-and-lenses-10', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'light-mirrors-and-lenses-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Light: Mirrors and Lenses', 'light-mirrors-and-lenses-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Keeping Time with the Skies', 'keeping-time-with-the-skies-11', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'keeping-time-with-the-skies-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Keeping Time with the Skies', 'keeping-time-with-the-skies-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'How Nature Works in Harmony', 'how-nature-works-in-harmony-12', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'how-nature-works-in-harmony-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How Nature Works in Harmony', 'how-nature-works-in-harmony-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Our Home: Earth, a Unique Life Sustaining Planet', 'our-home-earth-a-unique-life-sustaining-planet-13', 'Curiosity Class 8 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'our-home-earth-a-unique-life-sustaining-planet-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Our Home: Earth, a Unique Life Sustaining Planet', 'our-home-earth-a-unique-life-sustaining-planet-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 8 Subject: Social Science (Exploring Society: India and Beyond (Parts 1 & 2)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science', 'social-science', 'Exploring Society: India and Beyond (Parts 1 & 2)', '15 chapters across Parts 1 & 2.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'social-science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Natural Resources and Their Use', 'natural-resources-and-their-use-1', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'natural-resources-and-their-use-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Natural Resources and Their Use', 'natural-resources-and-their-use-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Reshaping India''s Political Map', 'reshaping-india-s-political-map-2', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'reshaping-india-s-political-map-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Reshaping India''s Political Map', 'reshaping-india-s-political-map-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'The Rise of the Marathas', 'the-rise-of-the-marathas-3', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-rise-of-the-marathas-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Rise of the Marathas', 'the-rise-of-the-marathas-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'The Colonial Era in India', 'the-colonial-era-in-india-4', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-colonial-era-in-india-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Colonial Era in India', 'the-colonial-era-in-india-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Universal Franchise and India''s Electoral System', 'universal-franchise-and-india-s-electoral-system-5', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'universal-franchise-and-india-s-electoral-system-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Universal Franchise and India''s Electoral System', 'universal-franchise-and-india-s-electoral-system-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'The Parliamentary System: Legislature and Executive', 'the-parliamentary-system-legislature-and-executive-6', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-parliamentary-system-legislature-and-executive-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Parliamentary System: Legislature and Executive', 'the-parliamentary-system-legislature-and-executive-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Factors of Production', 'factors-of-production-7', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'factors-of-production-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Factors of Production', 'factors-of-production-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'World Geography: Some Glimpses', 'world-geography-some-glimpses-8', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'world-geography-some-glimpses-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'World Geography: Some Glimpses', 'world-geography-some-glimpses-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'India''s Long Road to Independence', 'india-s-long-road-to-independence-9', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'india-s-long-road-to-independence-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'India''s Long Road to Independence', 'india-s-long-road-to-independence-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'A Journey Through Indian Architecture', 'a-journey-through-indian-architecture-10', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-journey-through-indian-architecture-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Journey Through Indian Architecture', 'a-journey-through-indian-architecture-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'The Role of the Judiciary in Our Society', 'the-role-of-the-judiciary-in-our-society-11', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-role-of-the-judiciary-in-our-society-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Role of the Judiciary in Our Society', 'the-role-of-the-judiciary-in-our-society-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Citizenship: Rights and Duties', 'citizenship-rights-and-duties-12', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'citizenship-rights-and-duties-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Citizenship: Rights and Duties', 'citizenship-rights-and-duties-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Dynamics of Population', 'dynamics-of-population-13', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'dynamics-of-population-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Dynamics of Population', 'dynamics-of-population-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'India''s Urban Landscape', 'india-s-urban-landscape-14', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'india-s-urban-landscape-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'India''s Urban Landscape', 'india-s-urban-landscape-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'Cultural Currents: 13th to 17th Centuries', 'cultural-currents-13th-to-17th-centuries-15', 'Exploring Society Class 8 (NCF-SE 2023) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'cultural-currents-13th-to-17th-centuries-15' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Cultural Currents: 13th to 17th Centuries', 'cultural-currents-13th-to-17th-centuries-15')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 9 (Secondary) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 9 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 9, 'Class 9', 'class-9') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 9 Subject: Mathematics (NCERT Mathematics (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'NCERT Mathematics (Rationalised)', '12 chapters (Constructions removed).', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Number Systems', 'number-systems-1', 'Mathematics Class 9 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'number-systems-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Number Systems', 'number-systems-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Polynomials', 'polynomials-2', 'Mathematics Class 9 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'polynomials-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Polynomials', 'polynomials-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Coordinate Geometry', 'coordinate-geometry-3', 'Mathematics Class 9 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'coordinate-geometry-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Coordinate Geometry', 'coordinate-geometry-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Linear Equations in Two Variables', 'linear-equations-in-two-variables-4', 'Mathematics Class 9 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'linear-equations-in-two-variables-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Linear Equations in Two Variables', 'linear-equations-in-two-variables-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Introduction to Euclid''s Geometry', 'introduction-to-euclid-s-geometry-5', 'Mathematics Class 9 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'introduction-to-euclid-s-geometry-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Introduction to Euclid''s Geometry', 'introduction-to-euclid-s-geometry-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Lines and Angles', 'lines-and-angles-6', 'Mathematics Class 9 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'lines-and-angles-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Lines and Angles', 'lines-and-angles-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Triangles', 'triangles-7', 'Mathematics Class 9 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'triangles-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Triangles', 'triangles-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Quadrilaterals', 'quadrilaterals-8', 'Mathematics Class 9 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'quadrilaterals-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Quadrilaterals', 'quadrilaterals-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Circles', 'circles-9', 'Mathematics Class 9 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'circles-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Circles', 'circles-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Heron''s Formula', 'heron-s-formula-10', 'Mathematics Class 9 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'heron-s-formula-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Heron''s Formula', 'heron-s-formula-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Surface Areas and Volumes', 'surface-areas-and-volumes-11', 'Mathematics Class 9 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'surface-areas-and-volumes-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Surface Areas and Volumes', 'surface-areas-and-volumes-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Statistics', 'statistics-12', 'Mathematics Class 9 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'statistics-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Statistics', 'statistics-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 9 Subject: Science (NCERT Science (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Science', 'science', 'NCERT Science (Rationalised)', '12 chapters (Diversity, Why Do We Fall Ill, Natural Resources deleted in rationalisation).', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Matter in Our Surroundings', 'matter-in-our-surroundings-1', 'Science Class 9 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'matter-in-our-surroundings-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Matter in Our Surroundings', 'matter-in-our-surroundings-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Is Matter Around Us Pure?', 'is-matter-around-us-pure-2', 'Science Class 9 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'is-matter-around-us-pure-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Is Matter Around Us Pure?', 'is-matter-around-us-pure-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Atoms and Molecules', 'atoms-and-molecules-3', 'Science Class 9 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'atoms-and-molecules-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Atoms and Molecules', 'atoms-and-molecules-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Structure of the Atom', 'structure-of-the-atom-4', 'Science Class 9 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'structure-of-the-atom-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Structure of the Atom', 'structure-of-the-atom-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'The Fundamental Unit of Life', 'the-fundamental-unit-of-life-5', 'Science Class 9 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-fundamental-unit-of-life-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Fundamental Unit of Life', 'the-fundamental-unit-of-life-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Tissues', 'tissues-6', 'Science Class 9 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'tissues-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Tissues', 'tissues-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Motion', 'motion-7', 'Science Class 9 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'motion-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Motion', 'motion-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Force and Laws of Motion', 'force-and-laws-of-motion-8', 'Science Class 9 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'force-and-laws-of-motion-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Force and Laws of Motion', 'force-and-laws-of-motion-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Gravitation', 'gravitation-9', 'Science Class 9 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'gravitation-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Gravitation', 'gravitation-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Work and Energy', 'work-and-energy-10', 'Science Class 9 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'work-and-energy-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Work and Energy', 'work-and-energy-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Sound', 'sound-11', 'Science Class 9 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sound-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Sound', 'sound-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Improvement in Food Resources', 'improvement-in-food-resources-12', 'Science Class 9 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'improvement-in-food-resources-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Improvement in Food Resources', 'improvement-in-food-resources-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 9 Subject: Social Science — History (India and the Contemporary World – I (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — History', 'history', 'India and the Contemporary World – I (Rationalised)', '3 core rationalised chapters.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'history' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'The French Revolution', 'the-french-revolution-1', 'History Class 9 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-french-revolution-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The French Revolution', 'the-french-revolution-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Socialism in Europe and the Russian Revolution', 'socialism-in-europe-and-the-russian-revolution-2', 'History Class 9 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'socialism-in-europe-and-the-russian-revolution-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Socialism in Europe and the Russian Revolution', 'socialism-in-europe-and-the-russian-revolution-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Nazism and the Rise of Hitler', 'nazism-and-the-rise-of-hitler-3', 'History Class 9 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nazism-and-the-rise-of-hitler-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nazism and the Rise of Hitler', 'nazism-and-the-rise-of-hitler-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 9 Subject: Social Science — Geography (Contemporary India – I (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — Geography', 'geography', 'Contemporary India – I (Rationalised)', '5 chapters.', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'geography' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'India – Size and Location', 'india-size-and-location-1', 'Geography Class 9 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'india-size-and-location-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'India – Size and Location', 'india-size-and-location-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Physical Features of India', 'physical-features-of-india-2', 'Geography Class 9 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'physical-features-of-india-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Physical Features of India', 'physical-features-of-india-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Drainage', 'drainage-3', 'Geography Class 9 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'drainage-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Drainage', 'drainage-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Climate', 'climate-4', 'Geography Class 9 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'climate-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Climate', 'climate-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Natural Vegetation and Wildlife', 'natural-vegetation-and-wildlife-5', 'Geography Class 9 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'natural-vegetation-and-wildlife-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Natural Vegetation and Wildlife', 'natural-vegetation-and-wildlife-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 9 Subject: Social Science — Political Science (Democratic Politics – I) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — Political Science', 'political-science', 'Democratic Politics – I', '5 chapters.', 5, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'political-science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'What Is Democracy? Why Democracy?', 'what-is-democracy-why-democracy-1', 'Democratic Politics – I (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'what-is-democracy-why-democracy-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'What Is Democracy? Why Democracy?', 'what-is-democracy-why-democracy-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Constitutional Design', 'constitutional-design-2', 'Democratic Politics – I (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'constitutional-design-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Constitutional Design', 'constitutional-design-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Electoral Politics', 'electoral-politics-3', 'Democratic Politics – I (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electoral-politics-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electoral Politics', 'electoral-politics-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Working of Institutions', 'working-of-institutions-4', 'Democratic Politics – I (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'working-of-institutions-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Working of Institutions', 'working-of-institutions-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Democratic Rights', 'democratic-rights-5', 'Democratic Politics – I (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'democratic-rights-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Democratic Rights', 'democratic-rights-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 9 Subject: Social Science — Economics (NCERT Economics Class 9) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — Economics', 'economics', 'NCERT Economics Class 9', '4 chapters.', 6, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'economics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'The Story of Village Palampur', 'the-story-of-village-palampur-1', 'Economics Class 9 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-story-of-village-palampur-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Story of Village Palampur', 'the-story-of-village-palampur-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'People as Resource', 'people-as-resource-2', 'Economics Class 9 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'people-as-resource-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'People as Resource', 'people-as-resource-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Poverty as a Challenge', 'poverty-as-a-challenge-3', 'Economics Class 9 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'poverty-as-a-challenge-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Poverty as a Challenge', 'poverty-as-a-challenge-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Food Security in India', 'food-security-in-india-4', 'Economics Class 9 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'food-security-in-india-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Food Security in India', 'food-security-in-india-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 9 Subject: English (Beehive & Moments (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'Beehive & Moments (Rationalised)', 'Beehive (9 prose + poems) + Moments (8 chapters); deleted Pack/Bond of Love/Ersama/Accidental Tourist excluded.', 7, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'The Fun They Had (Beehive)', 'the-fun-they-had-beehive-1', 'Beehive & Moments Class 9 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-fun-they-had-beehive-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Fun They Had', 'the-fun-they-had-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Road Not Taken', 'the-road-not-taken-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'The Sound of Music (Beehive)', 'the-sound-of-music-beehive-2', 'Beehive & Moments Class 9 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-sound-of-music-beehive-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Sound of Music', 'the-sound-of-music-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Wind', 'wind-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'The Little Girl (Beehive)', 'the-little-girl-beehive-3', 'Beehive & Moments Class 9 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-little-girl-beehive-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Little Girl', 'the-little-girl-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Rain on the Roof', 'rain-on-the-roof-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'A Truly Beautiful Mind (Beehive)', 'a-truly-beautiful-mind-beehive-4', 'Beehive & Moments Class 9 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-truly-beautiful-mind-beehive-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Truly Beautiful Mind', 'a-truly-beautiful-mind-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Lake Isle of Innisfree', 'the-lake-isle-of-innisfree-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'The Snake and the Mirror (Beehive)', 'the-snake-and-the-mirror-beehive-5', 'Beehive & Moments Class 9 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-snake-and-the-mirror-beehive-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Snake and the Mirror', 'the-snake-and-the-mirror-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Legend of the Northland', 'a-legend-of-the-northland-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'My Childhood (Beehive)', 'my-childhood-beehive-6', 'Beehive & Moments Class 9 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'my-childhood-beehive-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'My Childhood', 'my-childhood-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'No Men Are Foreign', 'no-men-are-foreign-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Reach for the Top (Beehive)', 'reach-for-the-top-beehive-7', 'Beehive & Moments Class 9 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'reach-for-the-top-beehive-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Reach for the Top', 'reach-for-the-top-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'On Killing a Tree', 'on-killing-a-tree-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Kathmandu (Beehive)', 'kathmandu-beehive-8', 'Beehive & Moments Class 9 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'kathmandu-beehive-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Kathmandu', 'kathmandu-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Slumber Did My Spirit Seal', 'a-slumber-did-my-spirit-seal-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'If I Were You (Beehive)', 'if-i-were-you-beehive-9', 'Beehive & Moments Class 9 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'if-i-were-you-beehive-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'If I Were You (Beehive)', 'if-i-were-you-beehive-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'The Lost Child (Moments)', 'the-lost-child-moments-10', 'Beehive & Moments Class 9 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-lost-child-moments-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Lost Child (Moments)', 'the-lost-child-moments-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'The Adventures of Toto (Moments)', 'the-adventures-of-toto-moments-11', 'Beehive & Moments Class 9 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-adventures-of-toto-moments-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Adventures of Toto (Moments)', 'the-adventures-of-toto-moments-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Iswaran the Storyteller (Moments)', 'iswaran-the-storyteller-moments-12', 'Beehive & Moments Class 9 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'iswaran-the-storyteller-moments-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Iswaran the Storyteller (Moments)', 'iswaran-the-storyteller-moments-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'In the Kingdom of Fools (Moments)', 'in-the-kingdom-of-fools-moments-13', 'Beehive & Moments Class 9 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'in-the-kingdom-of-fools-moments-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'In the Kingdom of Fools (Moments)', 'in-the-kingdom-of-fools-moments-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'The Happy Prince (Moments)', 'the-happy-prince-moments-14', 'Beehive & Moments Class 9 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-happy-prince-moments-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Happy Prince (Moments)', 'the-happy-prince-moments-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'The Last Leaf (Moments)', 'the-last-leaf-moments-15', 'Beehive & Moments Class 9 (Rationalised) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-last-leaf-moments-15' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Last Leaf (Moments)', 'the-last-leaf-moments-15')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'A House Is Not a Home (Moments)', 'a-house-is-not-a-home-moments-16', 'Beehive & Moments Class 9 (Rationalised) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-house-is-not-a-home-moments-16' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A House Is Not a Home (Moments)', 'a-house-is-not-a-home-moments-16')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 17, 'The Beggar (Moments)', 'the-beggar-moments-17', 'Beehive & Moments Class 9 (Rationalised) — Chapter 17')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-beggar-moments-17' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Beggar (Moments)', 'the-beggar-moments-17')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 10 (Secondary) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 10 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 10, 'Class 10', 'class-10') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 10 Subject: Mathematics (NCERT Mathematics Class 10 (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'NCERT Mathematics Class 10 (Rationalised)', '14 chapters (Constructions removed).', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Real Numbers', 'real-numbers-1', 'Mathematics Class 10 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'real-numbers-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Real Numbers', 'real-numbers-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Polynomials', 'polynomials-2', 'Mathematics Class 10 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'polynomials-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Polynomials', 'polynomials-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Pair of Linear Equations in Two Variables', 'pair-of-linear-equations-in-two-variables-3', 'Mathematics Class 10 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'pair-of-linear-equations-in-two-variables-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Pair of Linear Equations in Two Variables', 'pair-of-linear-equations-in-two-variables-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Quadratic Equations', 'quadratic-equations-4', 'Mathematics Class 10 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'quadratic-equations-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Quadratic Equations', 'quadratic-equations-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Arithmetic Progressions', 'arithmetic-progressions-5', 'Mathematics Class 10 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'arithmetic-progressions-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Arithmetic Progressions', 'arithmetic-progressions-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Triangles', 'triangles-6', 'Mathematics Class 10 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'triangles-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Triangles', 'triangles-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Coordinate Geometry', 'coordinate-geometry-7', 'Mathematics Class 10 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'coordinate-geometry-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Coordinate Geometry', 'coordinate-geometry-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Introduction to Trigonometry', 'introduction-to-trigonometry-8', 'Mathematics Class 10 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'introduction-to-trigonometry-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Introduction to Trigonometry', 'introduction-to-trigonometry-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Some Applications of Trigonometry', 'some-applications-of-trigonometry-9', 'Mathematics Class 10 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'some-applications-of-trigonometry-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Some Applications of Trigonometry', 'some-applications-of-trigonometry-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Circles', 'circles-10', 'Mathematics Class 10 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'circles-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Circles', 'circles-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Areas Related to Circles', 'areas-related-to-circles-11', 'Mathematics Class 10 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'areas-related-to-circles-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Areas Related to Circles', 'areas-related-to-circles-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Surface Areas and Volumes', 'surface-areas-and-volumes-12', 'Mathematics Class 10 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'surface-areas-and-volumes-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Surface Areas and Volumes', 'surface-areas-and-volumes-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Statistics', 'statistics-13', 'Mathematics Class 10 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'statistics-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Statistics', 'statistics-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Probability', 'probability-14', 'Mathematics Class 10 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'probability-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Probability', 'probability-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 10 Subject: Science (NCERT Science Class 10 (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Science', 'science', 'NCERT Science Class 10 (Rationalised)', '13 chapters (Periodic Classification, Sources of Energy, Sustainable Management dropped).', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Chemical Reactions and Equations', 'chemical-reactions-and-equations-1', 'Science Class 10 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'chemical-reactions-and-equations-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Chemical Reactions and Equations', 'chemical-reactions-and-equations-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Acids, Bases and Salts', 'acids-bases-and-salts-2', 'Science Class 10 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'acids-bases-and-salts-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Acids, Bases and Salts', 'acids-bases-and-salts-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Metals and Non-metals', 'metals-and-non-metals-3', 'Science Class 10 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'metals-and-non-metals-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Metals and Non-metals', 'metals-and-non-metals-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Carbon and its Compounds', 'carbon-and-its-compounds-4', 'Science Class 10 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'carbon-and-its-compounds-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Carbon and its Compounds', 'carbon-and-its-compounds-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Life Processes', 'life-processes-5', 'Science Class 10 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'life-processes-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Life Processes', 'life-processes-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Control and Coordination', 'control-and-coordination-6', 'Science Class 10 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'control-and-coordination-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Control and Coordination', 'control-and-coordination-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'How do Organisms Reproduce?', 'how-do-organisms-reproduce-7', 'Science Class 10 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'how-do-organisms-reproduce-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How do Organisms Reproduce?', 'how-do-organisms-reproduce-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Heredity', 'heredity-8', 'Science Class 10 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'heredity-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Heredity', 'heredity-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Light – Reflection and Refraction', 'light-reflection-and-refraction-9', 'Science Class 10 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'light-reflection-and-refraction-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Light – Reflection and Refraction', 'light-reflection-and-refraction-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'The Human Eye and the Colourful World', 'the-human-eye-and-the-colourful-world-10', 'Science Class 10 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-human-eye-and-the-colourful-world-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Human Eye and the Colourful World', 'the-human-eye-and-the-colourful-world-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Electricity', 'electricity-11', 'Science Class 10 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electricity-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electricity', 'electricity-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Magnetic Effects of Electric Current', 'magnetic-effects-of-electric-current-12', 'Science Class 10 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'magnetic-effects-of-electric-current-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Magnetic Effects of Electric Current', 'magnetic-effects-of-electric-current-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Our Environment', 'our-environment-13', 'Science Class 10 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'our-environment-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Our Environment', 'our-environment-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 10 Subject: Social Science — History (India and the Contemporary World – II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — History', 'history', 'India and the Contemporary World – II (Rationalised)', '5 chapters.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'history' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'The Rise of Nationalism in Europe', 'the-rise-of-nationalism-in-europe-1', 'History Class 10 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-rise-of-nationalism-in-europe-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Rise of Nationalism in Europe', 'the-rise-of-nationalism-in-europe-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Nationalism in India', 'nationalism-in-india-2', 'History Class 10 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nationalism-in-india-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nationalism in India', 'nationalism-in-india-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'The Making of a Global World', 'the-making-of-a-global-world-3', 'History Class 10 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-making-of-a-global-world-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Making of a Global World', 'the-making-of-a-global-world-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'The Age of Industrialisation', 'the-age-of-industrialisation-4', 'History Class 10 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-age-of-industrialisation-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Age of Industrialisation', 'the-age-of-industrialisation-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Print Culture and the Modern World', 'print-culture-and-the-modern-world-5', 'History Class 10 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'print-culture-and-the-modern-world-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Print Culture and the Modern World', 'print-culture-and-the-modern-world-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 10 Subject: Social Science — Geography (Contemporary India – II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — Geography', 'geography', 'Contemporary India – II (Rationalised)', '7 chapters.', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'geography' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Resources and Development', 'resources-and-development-1', 'Geography Class 10 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'resources-and-development-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Resources and Development', 'resources-and-development-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Forest and Wildlife Resources', 'forest-and-wildlife-resources-2', 'Geography Class 10 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'forest-and-wildlife-resources-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Forest and Wildlife Resources', 'forest-and-wildlife-resources-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Water Resources', 'water-resources-3', 'Geography Class 10 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'water-resources-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Water Resources', 'water-resources-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Agriculture', 'agriculture-4', 'Geography Class 10 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'agriculture-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Agriculture', 'agriculture-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Minerals and Energy Resources', 'minerals-and-energy-resources-5', 'Geography Class 10 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'minerals-and-energy-resources-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Minerals and Energy Resources', 'minerals-and-energy-resources-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Manufacturing Industries', 'manufacturing-industries-6', 'Geography Class 10 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'manufacturing-industries-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Manufacturing Industries', 'manufacturing-industries-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Lifelines of National Economy', 'lifelines-of-national-economy-7', 'Geography Class 10 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'lifelines-of-national-economy-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Lifelines of National Economy', 'lifelines-of-national-economy-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 10 Subject: Social Science — Political Science (Democratic Politics – II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — Political Science', 'political-science', 'Democratic Politics – II (Rationalised)', '5 chapters.', 5, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'political-science' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Power Sharing', 'power-sharing-1', 'Democratic Politics – II (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'power-sharing-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Power Sharing', 'power-sharing-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Federalism', 'federalism-2', 'Democratic Politics – II (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'federalism-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Federalism', 'federalism-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Gender, Religion and Caste', 'gender-religion-and-caste-3', 'Democratic Politics – II (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'gender-religion-and-caste-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Gender, Religion and Caste', 'gender-religion-and-caste-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Political Parties', 'political-parties-4', 'Democratic Politics – II (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'political-parties-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Political Parties', 'political-parties-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Outcomes of Democracy', 'outcomes-of-democracy-5', 'Democratic Politics – II (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'outcomes-of-democracy-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Outcomes of Democracy', 'outcomes-of-democracy-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 10 Subject: Social Science — Economics (Understanding Economic Development) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Social Science — Economics', 'economics', 'Understanding Economic Development', '5 chapters.', 6, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'economics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Development', 'development-1', 'Economics Class 10 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'development-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Development', 'development-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Sectors of the Indian Economy', 'sectors-of-the-indian-economy-2', 'Economics Class 10 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sectors-of-the-indian-economy-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Sectors of the Indian Economy', 'sectors-of-the-indian-economy-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Money and Credit', 'money-and-credit-3', 'Economics Class 10 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'money-and-credit-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Money and Credit', 'money-and-credit-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Globalisation and the Indian Economy', 'globalisation-and-the-indian-economy-4', 'Economics Class 10 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'globalisation-and-the-indian-economy-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Globalisation and the Indian Economy', 'globalisation-and-the-indian-economy-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Consumer Rights', 'consumer-rights-5', 'Economics Class 10 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'consumer-rights-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Consumer Rights', 'consumer-rights-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 10 Subject: English (First Flight & Footprints Without Feet (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'English', 'english', 'First Flight & Footprints Without Feet (Rationalised)', 'First Flight (9 chapters) + Footprints (9 chapters).', 7, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'english' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'A Letter to God (First Flight)', 'a-letter-to-god-first-flight-1', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-letter-to-god-first-flight-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Letter to God', 'a-letter-to-god-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Dust of Snow', 'dust-of-snow-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fire and Ice', 'fire-and-ice-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Nelson Mandela: Long Walk to Freedom (First Flight)', 'nelson-mandela-long-walk-to-freedom-first-flight-2', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nelson-mandela-long-walk-to-freedom-first-flight-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nelson Mandela: Long Walk to Freedom', 'nelson-mandela-long-walk-to-freedom-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Tiger in the Zoo', 'a-tiger-in-the-zoo-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Two Stories about Flying (First Flight)', 'two-stories-about-flying-first-flight-3', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'two-stories-about-flying-first-flight-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Two Stories about Flying', 'two-stories-about-flying-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'How to Tell Wild Animals', 'how-to-tell-wild-animals-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Ball Poem', 'the-ball-poem-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'From the Diary of Anne Frank (First Flight)', 'from-the-diary-of-anne-frank-first-flight-4', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'from-the-diary-of-anne-frank-first-flight-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'From the Diary of Anne Frank', 'from-the-diary-of-anne-frank-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Amanda!', 'amanda-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Glimpses of India (First Flight)', 'glimpses-of-india-first-flight-5', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'glimpses-of-india-first-flight-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Glimpses of India', 'glimpses-of-india-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Trees', 'the-trees-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Fog', 'fog-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Mijbil the Otter (First Flight)', 'mijbil-the-otter-first-flight-6', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'mijbil-the-otter-first-flight-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Mijbil the Otter', 'mijbil-the-otter-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Tale of Custard the Dragon', 'the-tale-of-custard-the-dragon-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Madam Rides the Bus (First Flight)', 'madam-rides-the-bus-first-flight-7', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'madam-rides-the-bus-first-flight-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Madam Rides the Bus', 'madam-rides-the-bus-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'For Anne Gregory', 'for-anne-gregory-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'The Sermon at Benares (First Flight)', 'the-sermon-at-benares-first-flight-8', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-sermon-at-benares-first-flight-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Sermon at Benares (First Flight)', 'the-sermon-at-benares-first-flight-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'The Proposal (First Flight)', 'the-proposal-first-flight-9', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-proposal-first-flight-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Proposal (First Flight)', 'the-proposal-first-flight-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'A Triumph of Surgery (Footprints Without Feet)', 'a-triumph-of-surgery-footprints-without-feet-10', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-triumph-of-surgery-footprints-without-feet-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Triumph of Surgery (Footprints Without Feet)', 'a-triumph-of-surgery-footprints-without-feet-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'The Thief''s Story (Footprints Without Feet)', 'the-thief-s-story-footprints-without-feet-11', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-thief-s-story-footprints-without-feet-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Thief''s Story (Footprints Without Feet)', 'the-thief-s-story-footprints-without-feet-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'The Midnight Visitor (Footprints Without Feet)', 'the-midnight-visitor-footprints-without-feet-12', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-midnight-visitor-footprints-without-feet-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Midnight Visitor (Footprints Without Feet)', 'the-midnight-visitor-footprints-without-feet-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'A Question of Trust (Footprints Without Feet)', 'a-question-of-trust-footprints-without-feet-13', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'a-question-of-trust-footprints-without-feet-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'A Question of Trust (Footprints Without Feet)', 'a-question-of-trust-footprints-without-feet-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Footprints without Feet (Footprints Without Feet)', 'footprints-without-feet-footprints-without-feet-14', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'footprints-without-feet-footprints-without-feet-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Footprints without Feet (Footprints Without Feet)', 'footprints-without-feet-footprints-without-feet-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'The Making of a Scientist (Footprints Without Feet)', 'the-making-of-a-scientist-footprints-without-feet-15', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-making-of-a-scientist-footprints-without-feet-15' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Making of a Scientist (Footprints Without Feet)', 'the-making-of-a-scientist-footprints-without-feet-15')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'The Necklace (Footprints Without Feet)', 'the-necklace-footprints-without-feet-16', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-necklace-footprints-without-feet-16' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Necklace (Footprints Without Feet)', 'the-necklace-footprints-without-feet-16')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 17, 'Bholi (Footprints Without Feet)', 'bholi-footprints-without-feet-17', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 17')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'bholi-footprints-without-feet-17' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Bholi (Footprints Without Feet)', 'bholi-footprints-without-feet-17')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 18, 'The Book That Saved the Earth (Footprints Without Feet)', 'the-book-that-saved-the-earth-footprints-without-feet-18', 'First Flight & Footprints Class 10 (Rationalised) — Chapter 18')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-book-that-saved-the-earth-footprints-without-feet-18' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Book That Saved the Earth (Footprints Without Feet)', 'the-book-that-saved-the-earth-footprints-without-feet-18')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 11 (Senior Secondary) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 11 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 11, 'Class 11', 'class-11') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 11 Subject: Mathematics (NCERT Mathematics Class 11 (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'NCERT Mathematics Class 11 (Rationalised)', '14 chapters (Mathematical Induction and Reasoning deleted).', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Sets', 'sets-1', 'Mathematics Class 11 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sets-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Sets', 'sets-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Relations and Functions', 'relations-and-functions-2', 'Mathematics Class 11 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'relations-and-functions-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Relations and Functions', 'relations-and-functions-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Trigonometric Functions', 'trigonometric-functions-3', 'Mathematics Class 11 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'trigonometric-functions-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Trigonometric Functions', 'trigonometric-functions-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Complex Numbers and Quadratic Equations', 'complex-numbers-and-quadratic-equations-4', 'Mathematics Class 11 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'complex-numbers-and-quadratic-equations-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Complex Numbers and Quadratic Equations', 'complex-numbers-and-quadratic-equations-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Linear Inequalities', 'linear-inequalities-5', 'Mathematics Class 11 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'linear-inequalities-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Linear Inequalities', 'linear-inequalities-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Permutations and Combinations', 'permutations-and-combinations-6', 'Mathematics Class 11 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'permutations-and-combinations-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Permutations and Combinations', 'permutations-and-combinations-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Binomial Theorem', 'binomial-theorem-7', 'Mathematics Class 11 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'binomial-theorem-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Binomial Theorem', 'binomial-theorem-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Sequences and Series', 'sequences-and-series-8', 'Mathematics Class 11 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sequences-and-series-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Sequences and Series', 'sequences-and-series-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Straight Lines', 'straight-lines-9', 'Mathematics Class 11 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'straight-lines-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Straight Lines', 'straight-lines-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Conic Sections', 'conic-sections-10', 'Mathematics Class 11 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'conic-sections-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Conic Sections', 'conic-sections-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Introduction to Three-dimensional Geometry', 'introduction-to-three-dimensional-geometry-11', 'Mathematics Class 11 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'introduction-to-three-dimensional-geometry-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Introduction to Three-dimensional Geometry', 'introduction-to-three-dimensional-geometry-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Limits and Derivatives', 'limits-and-derivatives-12', 'Mathematics Class 11 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'limits-and-derivatives-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Limits and Derivatives', 'limits-and-derivatives-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Statistics', 'statistics-13', 'Mathematics Class 11 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'statistics-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Statistics', 'statistics-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Probability', 'probability-14', 'Mathematics Class 11 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'probability-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Probability', 'probability-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 11 Subject: Physics (NCERT Physics Class 11 Parts I & II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Physics', 'physics', 'NCERT Physics Class 11 Parts I & II (Rationalised)', '14 active chapters (Physical World deleted).', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'physics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Units and Measurements', 'units-and-measurements-1', 'Physics Class 11 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'units-and-measurements-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Units and Measurements', 'units-and-measurements-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Motion in a Straight Line', 'motion-in-a-straight-line-2', 'Physics Class 11 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'motion-in-a-straight-line-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Motion in a Straight Line', 'motion-in-a-straight-line-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Motion in a Plane', 'motion-in-a-plane-3', 'Physics Class 11 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'motion-in-a-plane-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Motion in a Plane', 'motion-in-a-plane-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Laws of Motion', 'laws-of-motion-4', 'Physics Class 11 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'laws-of-motion-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Laws of Motion', 'laws-of-motion-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Work, Energy, and Power', 'work-energy-and-power-5', 'Physics Class 11 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'work-energy-and-power-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Work, Energy, and Power', 'work-energy-and-power-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'System of Particles and Rotational Motion', 'system-of-particles-and-rotational-motion-6', 'Physics Class 11 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'system-of-particles-and-rotational-motion-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'System of Particles and Rotational Motion', 'system-of-particles-and-rotational-motion-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Gravitation', 'gravitation-7', 'Physics Class 11 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'gravitation-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Gravitation', 'gravitation-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Mechanical Properties of Solids', 'mechanical-properties-of-solids-8', 'Physics Class 11 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'mechanical-properties-of-solids-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Mechanical Properties of Solids', 'mechanical-properties-of-solids-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Mechanical Properties of Fluids', 'mechanical-properties-of-fluids-9', 'Physics Class 11 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'mechanical-properties-of-fluids-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Mechanical Properties of Fluids', 'mechanical-properties-of-fluids-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Thermal Properties of Matter', 'thermal-properties-of-matter-10', 'Physics Class 11 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'thermal-properties-of-matter-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Thermal Properties of Matter', 'thermal-properties-of-matter-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Thermodynamics', 'thermodynamics-11', 'Physics Class 11 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'thermodynamics-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Thermodynamics', 'thermodynamics-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Kinetic Theory', 'kinetic-theory-12', 'Physics Class 11 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'kinetic-theory-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Kinetic Theory', 'kinetic-theory-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Oscillations', 'oscillations-13', 'Physics Class 11 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'oscillations-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Oscillations', 'oscillations-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Waves', 'waves-14', 'Physics Class 11 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'waves-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Waves', 'waves-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 11 Subject: Chemistry (NCERT Chemistry Class 11 Parts I & II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Chemistry', 'chemistry', 'NCERT Chemistry Class 11 Parts I & II (Rationalised)', '9 chapters.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'chemistry' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Some Basic Concepts of Chemistry', 'some-basic-concepts-of-chemistry-1', 'Chemistry Class 11 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'some-basic-concepts-of-chemistry-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Some Basic Concepts of Chemistry', 'some-basic-concepts-of-chemistry-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Structure of Atom', 'structure-of-atom-2', 'Chemistry Class 11 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'structure-of-atom-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Structure of Atom', 'structure-of-atom-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Classification of Elements and Periodicity in Properties', 'classification-of-elements-and-periodicity-in-properties-3', 'Chemistry Class 11 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'classification-of-elements-and-periodicity-in-properties-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Classification of Elements and Periodicity in Properties', 'classification-of-elements-and-periodicity-in-properties-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Chemical Bonding and Molecular Structure', 'chemical-bonding-and-molecular-structure-4', 'Chemistry Class 11 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'chemical-bonding-and-molecular-structure-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Chemical Bonding and Molecular Structure', 'chemical-bonding-and-molecular-structure-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Chemical Thermodynamics', 'chemical-thermodynamics-5', 'Chemistry Class 11 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'chemical-thermodynamics-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Chemical Thermodynamics', 'chemical-thermodynamics-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Equilibrium', 'equilibrium-6', 'Chemistry Class 11 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'equilibrium-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Equilibrium', 'equilibrium-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Redox Reactions', 'redox-reactions-7', 'Chemistry Class 11 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'redox-reactions-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Redox Reactions', 'redox-reactions-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Organic Chemistry – Some Basic Principles and Techniques', 'organic-chemistry-some-basic-principles-and-techniques-8', 'Chemistry Class 11 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'organic-chemistry-some-basic-principles-and-techniques-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Organic Chemistry – Some Basic Principles and Techniques', 'organic-chemistry-some-basic-principles-and-techniques-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Hydrocarbons', 'hydrocarbons-9', 'Chemistry Class 11 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'hydrocarbons-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Hydrocarbons', 'hydrocarbons-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 11 Subject: Biology (NCERT Biology Class 11 (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Biology', 'biology', 'NCERT Biology Class 11 (Rationalised)', '19 chapters.', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'biology' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'The Living World', 'the-living-world-1', 'Biology Class 11 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'the-living-world-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'The Living World', 'the-living-world-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Biological Classification', 'biological-classification-2', 'Biology Class 11 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'biological-classification-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Biological Classification', 'biological-classification-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Plant Kingdom', 'plant-kingdom-3', 'Biology Class 11 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'plant-kingdom-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Plant Kingdom', 'plant-kingdom-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Animal Kingdom', 'animal-kingdom-4', 'Biology Class 11 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'animal-kingdom-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Animal Kingdom', 'animal-kingdom-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Morphology of Flowering Plants', 'morphology-of-flowering-plants-5', 'Biology Class 11 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'morphology-of-flowering-plants-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Morphology of Flowering Plants', 'morphology-of-flowering-plants-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Anatomy of Flowering Plants', 'anatomy-of-flowering-plants-6', 'Biology Class 11 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'anatomy-of-flowering-plants-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Anatomy of Flowering Plants', 'anatomy-of-flowering-plants-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Structural Organisation in Animals', 'structural-organisation-in-animals-7', 'Biology Class 11 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'structural-organisation-in-animals-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Structural Organisation in Animals', 'structural-organisation-in-animals-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Cell: The Unit of Life', 'cell-the-unit-of-life-8', 'Biology Class 11 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'cell-the-unit-of-life-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Cell: The Unit of Life', 'cell-the-unit-of-life-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Biomolecules', 'biomolecules-9', 'Biology Class 11 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'biomolecules-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Biomolecules', 'biomolecules-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Cell Cycle and Cell Division', 'cell-cycle-and-cell-division-10', 'Biology Class 11 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'cell-cycle-and-cell-division-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Cell Cycle and Cell Division', 'cell-cycle-and-cell-division-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Photosynthesis in Higher Plants', 'photosynthesis-in-higher-plants-11', 'Biology Class 11 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'photosynthesis-in-higher-plants-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Photosynthesis in Higher Plants', 'photosynthesis-in-higher-plants-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Respiration in Plants', 'respiration-in-plants-12', 'Biology Class 11 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'respiration-in-plants-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Respiration in Plants', 'respiration-in-plants-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Plant Growth and Development', 'plant-growth-and-development-13', 'Biology Class 11 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'plant-growth-and-development-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Plant Growth and Development', 'plant-growth-and-development-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Breathing and Exchange of Gases', 'breathing-and-exchange-of-gases-14', 'Biology Class 11 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'breathing-and-exchange-of-gases-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Breathing and Exchange of Gases', 'breathing-and-exchange-of-gases-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'Body Fluids and Circulation', 'body-fluids-and-circulation-15', 'Biology Class 11 (Rationalised) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'body-fluids-and-circulation-15' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Body Fluids and Circulation', 'body-fluids-and-circulation-15')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'Excretory Products and Their Elimination', 'excretory-products-and-their-elimination-16', 'Biology Class 11 (Rationalised) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'excretory-products-and-their-elimination-16' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Excretory Products and Their Elimination', 'excretory-products-and-their-elimination-16')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 17, 'Locomotion and Movement', 'locomotion-and-movement-17', 'Biology Class 11 (Rationalised) — Chapter 17')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'locomotion-and-movement-17' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Locomotion and Movement', 'locomotion-and-movement-17')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 18, 'Neural Control and Coordination', 'neural-control-and-coordination-18', 'Biology Class 11 (Rationalised) — Chapter 18')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'neural-control-and-coordination-18' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Neural Control and Coordination', 'neural-control-and-coordination-18')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 19, 'Chemical Coordination and Integration', 'chemical-coordination-and-integration-19', 'Biology Class 11 (Rationalised) — Chapter 19')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'chemical-coordination-and-integration-19' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Chemical Coordination and Integration', 'chemical-coordination-and-integration-19')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 11 Subject: Economics (Statistics for Economics & Indian Economic Development) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Economics', 'economics', 'Statistics for Economics & Indian Economic Development', '16 chapters across both volumes.', 5, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'economics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Introduction (Statistics)', 'introduction-statistics-1', 'Economics Class 11 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'introduction-statistics-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Introduction (Statistics)', 'introduction-statistics-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Collection of Data', 'collection-of-data-2', 'Economics Class 11 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'collection-of-data-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Collection of Data', 'collection-of-data-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Organisation of Data', 'organisation-of-data-3', 'Economics Class 11 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'organisation-of-data-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Organisation of Data', 'organisation-of-data-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Presentation of Data', 'presentation-of-data-4', 'Economics Class 11 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'presentation-of-data-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Presentation of Data', 'presentation-of-data-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Measures of Central Tendency', 'measures-of-central-tendency-5', 'Economics Class 11 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'measures-of-central-tendency-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Measures of Central Tendency', 'measures-of-central-tendency-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Measures of Dispersion', 'measures-of-dispersion-6', 'Economics Class 11 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'measures-of-dispersion-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Measures of Dispersion', 'measures-of-dispersion-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Correlation', 'correlation-7', 'Economics Class 11 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'correlation-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Correlation', 'correlation-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Index Numbers', 'index-numbers-8', 'Economics Class 11 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'index-numbers-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Index Numbers', 'index-numbers-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Indian Economy on the Eve of Independence', 'indian-economy-on-the-eve-of-independence-9', 'Economics Class 11 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'indian-economy-on-the-eve-of-independence-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Indian Economy on the Eve of Independence', 'indian-economy-on-the-eve-of-independence-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Indian Economy (1950–1990)', 'indian-economy-1950-1990-10', 'Economics Class 11 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'indian-economy-1950-1990-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Indian Economy (1950–1990)', 'indian-economy-1950-1990-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Liberalisation, Privatisation and Globalisation: An Appraisal', 'liberalisation-privatisation-and-globalisation-an-appraisal-11', 'Economics Class 11 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'liberalisation-privatisation-and-globalisation-an-appraisal-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Liberalisation, Privatisation and Globalisation: An Appraisal', 'liberalisation-privatisation-and-globalisation-an-appraisal-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Human Capital Formation in India', 'human-capital-formation-in-india-12', 'Economics Class 11 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'human-capital-formation-in-india-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Human Capital Formation in India', 'human-capital-formation-in-india-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Rural Development', 'rural-development-13', 'Economics Class 11 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'rural-development-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Rural Development', 'rural-development-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Employment, Growth, Informalisation and Other Issues', 'employment-growth-informalisation-and-other-issues-14', 'Economics Class 11 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'employment-growth-informalisation-and-other-issues-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Employment, Growth, Informalisation and Other Issues', 'employment-growth-informalisation-and-other-issues-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 15, 'Environment and Sustainable Development', 'environment-and-sustainable-development-15', 'Economics Class 11 (Rationalised) — Chapter 15')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'environment-and-sustainable-development-15' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Environment and Sustainable Development', 'environment-and-sustainable-development-15')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 16, 'Comparative Development Experiences of India and its Neighbours', 'comparative-development-experiences-of-india-and-its-neighbours-16', 'Economics Class 11 (Rationalised) — Chapter 16')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'comparative-development-experiences-of-india-and-its-neighbours-16' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Comparative Development Experiences of India and its Neighbours', 'comparative-development-experiences-of-india-and-its-neighbours-16')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 11 Subject: Business Studies (NCERT Business Studies Class 11) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Business Studies', 'business-studies', 'NCERT Business Studies Class 11', '11 chapters.', 6, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'business-studies' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Nature and Purpose of Business', 'nature-and-purpose-of-business-1', 'Business Studies Class 11 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nature-and-purpose-of-business-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nature and Purpose of Business', 'nature-and-purpose-of-business-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Forms of Business Organisation', 'forms-of-business-organisation-2', 'Business Studies Class 11 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'forms-of-business-organisation-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Forms of Business Organisation', 'forms-of-business-organisation-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Private, Public and Global Enterprises', 'private-public-and-global-enterprises-3', 'Business Studies Class 11 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'private-public-and-global-enterprises-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Private, Public and Global Enterprises', 'private-public-and-global-enterprises-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Business Services', 'business-services-4', 'Business Studies Class 11 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'business-services-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Business Services', 'business-services-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Emerging Modes of Business', 'emerging-modes-of-business-5', 'Business Studies Class 11 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'emerging-modes-of-business-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Emerging Modes of Business', 'emerging-modes-of-business-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Social Responsibilities of Business and Business Ethics', 'social-responsibilities-of-business-and-business-ethics-6', 'Business Studies Class 11 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'social-responsibilities-of-business-and-business-ethics-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Social Responsibilities of Business and Business Ethics', 'social-responsibilities-of-business-and-business-ethics-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Formation of a Company', 'formation-of-a-company-7', 'Business Studies Class 11 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'formation-of-a-company-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Formation of a Company', 'formation-of-a-company-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Sources of Business Finance', 'sources-of-business-finance-8', 'Business Studies Class 11 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sources-of-business-finance-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Sources of Business Finance', 'sources-of-business-finance-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Small Business', 'small-business-9', 'Business Studies Class 11 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'small-business-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Small Business', 'small-business-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Internal Trade', 'internal-trade-10', 'Business Studies Class 11 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'internal-trade-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Internal Trade', 'internal-trade-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'International Business', 'international-business-11', 'Business Studies Class 11 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'international-business-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'International Business', 'international-business-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 11 Subject: Accountancy (Financial Accounting Parts I & II) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Accountancy', 'accountancy', 'Financial Accounting Parts I & II', '10 chapters.', 7, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'accountancy' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Introduction to Accounting', 'introduction-to-accounting-1', 'Accountancy Class 11 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'introduction-to-accounting-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Introduction to Accounting', 'introduction-to-accounting-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Theory Base of Accounting', 'theory-base-of-accounting-2', 'Accountancy Class 11 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'theory-base-of-accounting-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Theory Base of Accounting', 'theory-base-of-accounting-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Recording of Transactions – I', 'recording-of-transactions-i-3', 'Accountancy Class 11 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'recording-of-transactions-i-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Recording of Transactions – I', 'recording-of-transactions-i-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Recording of Transactions – II', 'recording-of-transactions-ii-4', 'Accountancy Class 11 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'recording-of-transactions-ii-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Recording of Transactions – II', 'recording-of-transactions-ii-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Bank Reconciliation Statement', 'bank-reconciliation-statement-5', 'Accountancy Class 11 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'bank-reconciliation-statement-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Bank Reconciliation Statement', 'bank-reconciliation-statement-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Trial Balance and Rectification of Errors', 'trial-balance-and-rectification-of-errors-6', 'Accountancy Class 11 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'trial-balance-and-rectification-of-errors-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Trial Balance and Rectification of Errors', 'trial-balance-and-rectification-of-errors-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Depreciation, Provisions and Reserves', 'depreciation-provisions-and-reserves-7', 'Accountancy Class 11 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'depreciation-provisions-and-reserves-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Depreciation, Provisions and Reserves', 'depreciation-provisions-and-reserves-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Financial Statements – I', 'financial-statements-i-8', 'Accountancy Class 11 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'financial-statements-i-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Financial Statements – I', 'financial-statements-i-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Financial Statements – II', 'financial-statements-ii-9', 'Accountancy Class 11 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'financial-statements-ii-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Financial Statements – II', 'financial-statements-ii-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Accounts from Incomplete Records', 'accounts-from-incomplete-records-10', 'Accountancy Class 11 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'accounts-from-incomplete-records-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Accounts from Incomplete Records', 'accounts-from-incomplete-records-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ====================== CLASS 12 (Senior Secondary) ======================
  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = 12 LIMIT 1;
  IF v_class_id IS NULL THEN
    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, 12, 'Class 12', 'class-12') RETURNING id INTO v_class_id;
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 12 Subject: Mathematics (NCERT Mathematics Class 12 Parts I & II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Mathematics', 'mathematics', 'NCERT Mathematics Class 12 Parts I & II (Rationalised)', '13 chapters.', 1, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'mathematics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Relations and Functions', 'relations-and-functions-1', 'Mathematics Class 12 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'relations-and-functions-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Relations and Functions', 'relations-and-functions-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Inverse Trigonometric Functions', 'inverse-trigonometric-functions-2', 'Mathematics Class 12 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'inverse-trigonometric-functions-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Inverse Trigonometric Functions', 'inverse-trigonometric-functions-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Matrices', 'matrices-3', 'Mathematics Class 12 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'matrices-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Matrices', 'matrices-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Determinants', 'determinants-4', 'Mathematics Class 12 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'determinants-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Determinants', 'determinants-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Continuity and Differentiability', 'continuity-and-differentiability-5', 'Mathematics Class 12 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'continuity-and-differentiability-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Continuity and Differentiability', 'continuity-and-differentiability-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Application of Derivatives', 'application-of-derivatives-6', 'Mathematics Class 12 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'application-of-derivatives-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Application of Derivatives', 'application-of-derivatives-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Integrals', 'integrals-7', 'Mathematics Class 12 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'integrals-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Integrals', 'integrals-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Application of Integrals', 'application-of-integrals-8', 'Mathematics Class 12 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'application-of-integrals-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Application of Integrals', 'application-of-integrals-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Differential Equations', 'differential-equations-9', 'Mathematics Class 12 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'differential-equations-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Differential Equations', 'differential-equations-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Vector Algebra', 'vector-algebra-10', 'Mathematics Class 12 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'vector-algebra-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Vector Algebra', 'vector-algebra-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Three Dimensional Geometry', 'three-dimensional-geometry-11', 'Mathematics Class 12 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'three-dimensional-geometry-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Three Dimensional Geometry', 'three-dimensional-geometry-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Linear Programming', 'linear-programming-12', 'Mathematics Class 12 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'linear-programming-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Linear Programming', 'linear-programming-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Probability', 'probability-13', 'Mathematics Class 12 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'probability-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Probability', 'probability-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 12 Subject: Physics (NCERT Physics Class 12 Parts I & II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Physics', 'physics', 'NCERT Physics Class 12 Parts I & II (Rationalised)', '14 chapters.', 2, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'physics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Electric Charges and Fields', 'electric-charges-and-fields-1', 'Physics Class 12 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electric-charges-and-fields-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electric Charges and Fields', 'electric-charges-and-fields-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Electrostatic Potential and Capacitance', 'electrostatic-potential-and-capacitance-2', 'Physics Class 12 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electrostatic-potential-and-capacitance-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electrostatic Potential and Capacitance', 'electrostatic-potential-and-capacitance-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Current Electricity', 'current-electricity-3', 'Physics Class 12 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'current-electricity-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Current Electricity', 'current-electricity-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Moving Charges and Magnetism', 'moving-charges-and-magnetism-4', 'Physics Class 12 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'moving-charges-and-magnetism-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Moving Charges and Magnetism', 'moving-charges-and-magnetism-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Magnetism and Matter', 'magnetism-and-matter-5', 'Physics Class 12 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'magnetism-and-matter-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Magnetism and Matter', 'magnetism-and-matter-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Electromagnetic Induction', 'electromagnetic-induction-6', 'Physics Class 12 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electromagnetic-induction-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electromagnetic Induction', 'electromagnetic-induction-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Alternating Current', 'alternating-current-7', 'Physics Class 12 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'alternating-current-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Alternating Current', 'alternating-current-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Electromagnetic Waves', 'electromagnetic-waves-8', 'Physics Class 12 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electromagnetic-waves-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electromagnetic Waves', 'electromagnetic-waves-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Ray Optics and Optical Instruments', 'ray-optics-and-optical-instruments-9', 'Physics Class 12 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'ray-optics-and-optical-instruments-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Ray Optics and Optical Instruments', 'ray-optics-and-optical-instruments-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Wave Optics', 'wave-optics-10', 'Physics Class 12 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'wave-optics-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Wave Optics', 'wave-optics-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Dual Nature of Radiation and Matter', 'dual-nature-of-radiation-and-matter-11', 'Physics Class 12 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'dual-nature-of-radiation-and-matter-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Dual Nature of Radiation and Matter', 'dual-nature-of-radiation-and-matter-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Atoms', 'atoms-12', 'Physics Class 12 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'atoms-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Atoms', 'atoms-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Nuclei', 'nuclei-13', 'Physics Class 12 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nuclei-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nuclei', 'nuclei-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 14, 'Semiconductor Electronics: Materials, Devices and Simple Circuits', 'semiconductor-electronics-materials-devices-and-simple-circuits-14', 'Physics Class 12 (Rationalised) — Chapter 14')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'semiconductor-electronics-materials-devices-and-simple-circuits-14' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Semiconductor Electronics: Materials, Devices and Simple Circuits', 'semiconductor-electronics-materials-devices-and-simple-circuits-14')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 12 Subject: Chemistry (NCERT Chemistry Class 12 Parts I & II (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Chemistry', 'chemistry', 'NCERT Chemistry Class 12 Parts I & II (Rationalised)', '10 chapters.', 3, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'chemistry' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Solutions', 'solutions-1', 'Chemistry Class 12 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'solutions-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Solutions', 'solutions-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Electrochemistry', 'electrochemistry-2', 'Chemistry Class 12 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'electrochemistry-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Electrochemistry', 'electrochemistry-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Chemical Kinetics', 'chemical-kinetics-3', 'Chemistry Class 12 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'chemical-kinetics-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Chemical Kinetics', 'chemical-kinetics-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'd- and f-Block Elements', 'd-and-f-block-elements-4', 'Chemistry Class 12 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'd-and-f-block-elements-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'd- and f-Block Elements', 'd-and-f-block-elements-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Coordination Compounds', 'coordination-compounds-5', 'Chemistry Class 12 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'coordination-compounds-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Coordination Compounds', 'coordination-compounds-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Haloalkanes and Haloarenes', 'haloalkanes-and-haloarenes-6', 'Chemistry Class 12 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'haloalkanes-and-haloarenes-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Haloalkanes and Haloarenes', 'haloalkanes-and-haloarenes-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Alcohols, Phenols and Ethers', 'alcohols-phenols-and-ethers-7', 'Chemistry Class 12 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'alcohols-phenols-and-ethers-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Alcohols, Phenols and Ethers', 'alcohols-phenols-and-ethers-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Aldehydes, Ketones and Carboxylic Acids', 'aldehydes-ketones-and-carboxylic-acids-8', 'Chemistry Class 12 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'aldehydes-ketones-and-carboxylic-acids-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Aldehydes, Ketones and Carboxylic Acids', 'aldehydes-ketones-and-carboxylic-acids-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Amines', 'amines-9', 'Chemistry Class 12 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'amines-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Amines', 'amines-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Biomolecules', 'biomolecules-10', 'Chemistry Class 12 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'biomolecules-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Biomolecules', 'biomolecules-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 12 Subject: Biology (NCERT Biology Class 12 (Rationalised)) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Biology', 'biology', 'NCERT Biology Class 12 (Rationalised)', '13 chapters.', 4, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'biology' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Sexual Reproduction in Flowering Plants', 'sexual-reproduction-in-flowering-plants-1', 'Biology Class 12 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'sexual-reproduction-in-flowering-plants-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Sexual Reproduction in Flowering Plants', 'sexual-reproduction-in-flowering-plants-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Human Reproduction', 'human-reproduction-2', 'Biology Class 12 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'human-reproduction-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Human Reproduction', 'human-reproduction-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Reproductive Health', 'reproductive-health-3', 'Biology Class 12 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'reproductive-health-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Reproductive Health', 'reproductive-health-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Principles of Inheritance and Variation', 'principles-of-inheritance-and-variation-4', 'Biology Class 12 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'principles-of-inheritance-and-variation-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Principles of Inheritance and Variation', 'principles-of-inheritance-and-variation-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Molecular Basis of Inheritance', 'molecular-basis-of-inheritance-5', 'Biology Class 12 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'molecular-basis-of-inheritance-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Molecular Basis of Inheritance', 'molecular-basis-of-inheritance-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Evolution', 'evolution-6', 'Biology Class 12 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'evolution-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Evolution', 'evolution-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Human Health and Disease', 'human-health-and-disease-7', 'Biology Class 12 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'human-health-and-disease-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Human Health and Disease', 'human-health-and-disease-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Microbes in Human Welfare', 'microbes-in-human-welfare-8', 'Biology Class 12 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'microbes-in-human-welfare-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Microbes in Human Welfare', 'microbes-in-human-welfare-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Biotechnology: Principles and Processes', 'biotechnology-principles-and-processes-9', 'Biology Class 12 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'biotechnology-principles-and-processes-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Biotechnology: Principles and Processes', 'biotechnology-principles-and-processes-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Biotechnology and its Applications', 'biotechnology-and-its-applications-10', 'Biology Class 12 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'biotechnology-and-its-applications-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Biotechnology and its Applications', 'biotechnology-and-its-applications-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Organisms and Populations', 'organisms-and-populations-11', 'Biology Class 12 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'organisms-and-populations-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Organisms and Populations', 'organisms-and-populations-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Ecosystem', 'ecosystem-12', 'Biology Class 12 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'ecosystem-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Ecosystem', 'ecosystem-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 13, 'Biodiversity and Conservation', 'biodiversity-and-conservation-13', 'Biology Class 12 (Rationalised) — Chapter 13')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'biodiversity-and-conservation-13' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Biodiversity and Conservation', 'biodiversity-and-conservation-13')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 12 Subject: Economics (Introductory Microeconomics & Introductory Macroeconomics) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Economics', 'economics', 'Introductory Microeconomics & Introductory Macroeconomics', '9 chapters.', 5, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'economics' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Introduction to Microeconomics', 'introduction-to-microeconomics-1', 'Economics Class 12 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'introduction-to-microeconomics-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Introduction to Microeconomics', 'introduction-to-microeconomics-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Consumer''s Equilibrium and Demand', 'consumer-s-equilibrium-and-demand-2', 'Economics Class 12 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'consumer-s-equilibrium-and-demand-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Consumer''s Equilibrium and Demand', 'consumer-s-equilibrium-and-demand-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Producer Behaviour and Supply', 'producer-behaviour-and-supply-3', 'Economics Class 12 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'producer-behaviour-and-supply-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Producer Behaviour and Supply', 'producer-behaviour-and-supply-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Forms of Market and Price Determination under Perfect Competition', 'forms-of-market-and-price-determination-under-perfect-competition-4', 'Economics Class 12 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'forms-of-market-and-price-determination-under-perfect-competition-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Forms of Market and Price Determination under Perfect Competition', 'forms-of-market-and-price-determination-under-perfect-competition-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'National Income Accounting', 'national-income-accounting-5', 'Economics Class 12 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'national-income-accounting-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'National Income Accounting', 'national-income-accounting-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Money and Banking', 'money-and-banking-6', 'Economics Class 12 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'money-and-banking-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Money and Banking', 'money-and-banking-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Determination of Income and Employment', 'determination-of-income-and-employment-7', 'Economics Class 12 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'determination-of-income-and-employment-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Determination of Income and Employment', 'determination-of-income-and-employment-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Government Budget and the Economy', 'government-budget-and-the-economy-8', 'Economics Class 12 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'government-budget-and-the-economy-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Government Budget and the Economy', 'government-budget-and-the-economy-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Balance of Payments', 'balance-of-payments-9', 'Economics Class 12 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'balance-of-payments-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Balance of Payments', 'balance-of-payments-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 12 Subject: Business Studies (NCERT Business Studies Class 12 Parts I & II) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Business Studies', 'business-studies', 'NCERT Business Studies Class 12 Parts I & II', '12 chapters.', 6, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'business-studies' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Nature and Significance of Management', 'nature-and-significance-of-management-1', 'Business Studies Class 12 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'nature-and-significance-of-management-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Nature and Significance of Management', 'nature-and-significance-of-management-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Principles of Management', 'principles-of-management-2', 'Business Studies Class 12 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'principles-of-management-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Principles of Management', 'principles-of-management-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Business Environment', 'business-environment-3', 'Business Studies Class 12 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'business-environment-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Business Environment', 'business-environment-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Planning', 'planning-4', 'Business Studies Class 12 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'planning-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Planning', 'planning-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Organising', 'organising-5', 'Business Studies Class 12 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'organising-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Organising', 'organising-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Staffing', 'staffing-6', 'Business Studies Class 12 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'staffing-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Staffing', 'staffing-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Directing', 'directing-7', 'Business Studies Class 12 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'directing-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Directing', 'directing-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Controlling', 'controlling-8', 'Business Studies Class 12 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'controlling-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Controlling', 'controlling-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Financial Management', 'financial-management-9', 'Business Studies Class 12 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'financial-management-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Financial Management', 'financial-management-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Financial Markets', 'financial-markets-10', 'Business Studies Class 12 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'financial-markets-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Financial Markets', 'financial-markets-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 11, 'Marketing', 'marketing-11', 'Business Studies Class 12 (Rationalised) — Chapter 11')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'marketing-11' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Marketing', 'marketing-11')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 12, 'Consumer Protection', 'consumer-protection-12', 'Business Studies Class 12 (Rationalised) — Chapter 12')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'consumer-protection-12' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Consumer Protection', 'consumer-protection-12')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Class 12 Subject: Accountancy (Partnership, Company Accounts & Analysis of Financial Statements) [VERIFIED]
  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)
  VALUES (v_class_id, 'Accountancy', 'accountancy', 'Partnership, Company Accounts & Analysis of Financial Statements', '10 chapters.', 7, true)
  ON CONFLICT (class_id, slug) DO NOTHING
  RETURNING id INTO v_subject_id;
  IF v_subject_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = 'accountancy' LIMIT 1;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 1, 'Accounting for Partnership: Basic Concepts', 'accounting-for-partnership-basic-concepts-1', 'Accountancy Class 12 (Rationalised) — Chapter 1')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'accounting-for-partnership-basic-concepts-1' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Accounting for Partnership: Basic Concepts', 'accounting-for-partnership-basic-concepts-1')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 2, 'Reconstitution of a Partnership Firm – Admission of a Partner', 'reconstitution-of-a-partnership-firm-admission-of-a-partner-2', 'Accountancy Class 12 (Rationalised) — Chapter 2')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'reconstitution-of-a-partnership-firm-admission-of-a-partner-2' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Reconstitution of a Partnership Firm – Admission of a Partner', 'reconstitution-of-a-partnership-firm-admission-of-a-partner-2')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 3, 'Reconstitution of a Partnership Firm – Retirement/Death of a Partner', 'reconstitution-of-a-partnership-firm-retirement-death-of-a-partner-3', 'Accountancy Class 12 (Rationalised) — Chapter 3')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'reconstitution-of-a-partnership-firm-retirement-death-of-a-partner-3' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Reconstitution of a Partnership Firm – Retirement/Death of a Partner', 'reconstitution-of-a-partnership-firm-retirement-death-of-a-partner-3')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 4, 'Dissolution of a Partnership Firm', 'dissolution-of-a-partnership-firm-4', 'Accountancy Class 12 (Rationalised) — Chapter 4')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'dissolution-of-a-partnership-firm-4' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Dissolution of a Partnership Firm', 'dissolution-of-a-partnership-firm-4')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 5, 'Accounting for Share Capital', 'accounting-for-share-capital-5', 'Accountancy Class 12 (Rationalised) — Chapter 5')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'accounting-for-share-capital-5' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Accounting for Share Capital', 'accounting-for-share-capital-5')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 6, 'Issue and Redemption of Debentures', 'issue-and-redemption-of-debentures-6', 'Accountancy Class 12 (Rationalised) — Chapter 6')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'issue-and-redemption-of-debentures-6' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Issue and Redemption of Debentures', 'issue-and-redemption-of-debentures-6')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 7, 'Financial Statements of a Company', 'financial-statements-of-a-company-7', 'Accountancy Class 12 (Rationalised) — Chapter 7')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'financial-statements-of-a-company-7' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Financial Statements of a Company', 'financial-statements-of-a-company-7')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 8, 'Analysis of Financial Statements', 'analysis-of-financial-statements-8', 'Accountancy Class 12 (Rationalised) — Chapter 8')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'analysis-of-financial-statements-8' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Analysis of Financial Statements', 'analysis-of-financial-statements-8')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 9, 'Accounting Ratios', 'accounting-ratios-9', 'Accountancy Class 12 (Rationalised) — Chapter 9')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'accounting-ratios-9' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Accounting Ratios', 'accounting-ratios-9')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)
  VALUES (v_subject_id, 10, 'Cash Flow Statement', 'cash-flow-statement-10', 'Accountancy Class 12 (Rationalised) — Chapter 10')
  ON CONFLICT (subject_id, slug) DO NOTHING
  RETURNING id INTO v_chapter_id;
  IF v_chapter_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;
  ELSE
    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = 'cash-flow-statement-10' LIMIT 1;
  END IF;
  INSERT INTO public.topics (chapter_id, name, slug)
  VALUES (v_chapter_id, 'Cash Flow Statement', 'cash-flow-statement-10')
  ON CONFLICT (chapter_id, slug) DO NOTHING
  RETURNING id INTO v_topic_id;
  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;
  END IF;

END $$;

COMMIT;
