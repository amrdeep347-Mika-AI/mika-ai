import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CBSE_ACADEMIC_SESSIONS,
  getSubjectMetadata,
} from "../src/lib/curriculum/cbseStreamMatrix";
import { buildTopicLearningObjective } from "../src/lib/curriculum/learningObjectives";
import {
  NCERT_OFFICIAL_SOURCES,
  NCERT_VERIFICATION_DATE,
  VERIFIED_NCERT_CATALOG,
} from "../src/lib/curriculum/ncertCatalog";

function sqlStr(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

interface CatalogStats {
  verifiedSubjects: number;
  verifiedChapters: number;
  verifiedTopics: number;
  unverifiedSubjects: number;
  unverifiedChapters: number;
  unverifiedTopics: number;
}

function validateCatalog(): CatalogStats {
  let verifiedSubjects = 0;
  let verifiedChapters = 0;
  let verifiedTopics = 0;
  let unverifiedSubjects = 0;
  let unverifiedChapters = 0;
  let unverifiedTopics = 0;

  for (const cls of VERIFIED_NCERT_CATALOG) {
    assert.ok(cls.classNumber >= 1 && cls.classNumber <= 12, `Invalid class ${cls.classNumber}`);
    const subjSlugs = new Set<string>();

    for (const subj of cls.subjects) {
      assert.ok(subj.name.trim() && subj.slug.trim() && subj.edition.trim() && subj.sourceUrl.trim());
      assert.ok(!subjSlugs.has(subj.slug), `Duplicate subject slug ${subj.slug} in class ${cls.classNumber}`);
      subjSlugs.add(subj.slug);

      if (subj.verificationStatus === "VERIFIED") {
        verifiedSubjects += 1;
      } else {
        unverifiedSubjects += 1;
      }

      const chSlugs = new Set<string>();
      let prevChNum = 0;
      for (const ch of subj.chapters) {
        assert.ok(ch.chapterNumber > prevChNum, `Non-increasing chapter ${ch.chapterNumber} in Class ${cls.classNumber} ${subj.slug}`);
        prevChNum = ch.chapterNumber;
        assert.ok(ch.name.trim() && ch.slug.trim() && ch.edition.trim() && ch.sourceUrl.trim());
        assert.ok(!chSlugs.has(ch.slug), `Duplicate chapter slug ${ch.slug} in Class ${cls.classNumber} ${subj.slug}`);
        chSlugs.add(ch.slug);

        const isVerifiedCh =
          subj.verificationStatus === "VERIFIED" &&
          ch.verificationStatus === "VERIFIED";

        if (isVerifiedCh) {
          verifiedChapters += 1;
        } else {
          unverifiedChapters += 1;
        }

        const topSlugs = new Set<string>();
        for (const top of ch.topics) {
          assert.ok(top.name.trim() && top.slug.trim());
          assert.ok(!topSlugs.has(top.slug), `Duplicate topic slug ${top.slug} in chapter ${ch.slug}`);
          topSlugs.add(top.slug);

          if (isVerifiedCh && top.verificationStatus === "VERIFIED") {
            verifiedTopics += 1;
          } else {
            unverifiedTopics += 1;
          }
        }
      }
    }
  }

  return {
    verifiedSubjects,
    verifiedChapters,
    verifiedTopics,
    unverifiedSubjects,
    unverifiedChapters,
    unverifiedTopics,
  };
}

function buildSql(stats: CatalogStats): string {
  const lines: string[] = [
    "-- ============================================================================",
    "-- MIKA AI — VERIFIED NCERT CLASSES 1–12 CURRICULUM IMPORT (APPROVAL-GATED)",
    `-- Verification Date: ${NCERT_VERIFICATION_DATE}`,
    `-- SQL Seed Scope (VERIFIED entries only): ${VERIFIED_NCERT_CATALOG.length} classes, ${stats.verifiedSubjects} subjects, ${stats.verifiedChapters} chapters, ${stats.verifiedTopics} topics`,
    `-- Excluded UNVERIFIED entries: ${stats.unverifiedSubjects} subject(s), ${stats.unverifiedChapters} chapter(s), ${stats.unverifiedTopics} topic(s)`,
    "-- Sources:",
    ...NCERT_OFFICIAL_SOURCES.map((s) => `--   * ${s.label}: ${s.url}`),
    "--",
    "-- SAFE & IDEMPOTENT:",
    "--   - Wrapped in BEGIN; ... COMMIT; for atomic execution.",
    "--   - NEVER deletes or overwrites existing Class 1/Class 6 curriculum rows.",
    "--   - Uses ON CONFLICT DO NOTHING matching unique keys on subjects/chapters/topics.",
    "--   - Tracks newly inserted IDs in RLS-locked _curriculum_seed_20261216_log for clean rollback.",
    "-- ============================================================================",
    "",
    "BEGIN;",
    "",
    "CREATE TABLE IF NOT EXISTS public._curriculum_seed_20261216_log (",
    "  entity_type text NOT NULL,",
    "  entity_id uuid NOT NULL,",
    "  imported_at timestamptz NOT NULL DEFAULT now(),",
    "  PRIMARY KEY (entity_type, entity_id)",
    ");",
    "ALTER TABLE public._curriculum_seed_20261216_log ENABLE ROW LEVEL SECURITY;",
    "REVOKE ALL ON public._curriculum_seed_20261216_log FROM PUBLIC, anon, authenticated;",
    "",
    "DO $$",
    "DECLARE",
    "  v_board_id uuid;",
    "  v_class_id uuid;",
    "  v_subject_id uuid;",
    "  v_chapter_id uuid;",
    "  v_topic_id uuid;",
    "BEGIN",
    "  SELECT id INTO v_board_id FROM public.boards WHERE slug = 'cbse' LIMIT 1;",
    "  IF v_board_id IS NULL THEN",
    "    RAISE EXCEPTION 'CBSE board row not found in public.boards';",
    "  END IF;",
    "",
  ];

  for (const cls of VERIFIED_NCERT_CATALOG) {
    const verifiedSubjs = cls.subjects.filter((s) => s.verificationStatus === "VERIFIED");
    if (verifiedSubjs.length === 0) continue;

    lines.push(`  -- ====================== CLASS ${cls.classNumber} (${cls.stage}) ======================`);
    lines.push(
      `  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = ${cls.classNumber} LIMIT 1;`
    );
    lines.push(`  IF v_class_id IS NULL THEN`);
    lines.push(
      `    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, ${cls.classNumber}, 'Class ${cls.classNumber}', 'class-${cls.classNumber}') RETURNING id INTO v_class_id;`
    );
    lines.push(
      `    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;`
    );
    lines.push(`  END IF;`);
    lines.push("");

    for (const subj of verifiedSubjs) {
      lines.push(`  -- Class ${cls.classNumber} Subject: ${subj.name} (${subj.bookName}) [VERIFIED]`);
      lines.push(`  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active)`);
      lines.push(
        `  VALUES (v_class_id, ${sqlStr(subj.name)}, ${sqlStr(subj.slug)}, ${sqlStr(subj.bookName)}, ${sqlStr(subj.editionNote)}, ${subj.displayOrder}, true)`
      );
      lines.push(`  ON CONFLICT (class_id, slug) DO NOTHING`);
      lines.push(`  RETURNING id INTO v_subject_id;`);
      lines.push(`  IF v_subject_id IS NOT NULL THEN`);
      lines.push(
        `    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;`
      );
      lines.push(`  ELSE`);
      lines.push(
        `    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = ${sqlStr(subj.slug)} LIMIT 1;`
      );
      lines.push(`  END IF;`);

      for (const ch of subj.chapters.filter((c) => c.verificationStatus === "VERIFIED")) {
        lines.push(`  INSERT INTO public.chapters (subject_id, chapter_number, name, slug, description)`);
        lines.push(
          `  VALUES (v_subject_id, ${ch.chapterNumber}, ${sqlStr(ch.name)}, ${sqlStr(ch.slug)}, ${sqlStr(ch.description)})`
        );
        lines.push(`  ON CONFLICT (subject_id, slug) DO NOTHING`);
        lines.push(`  RETURNING id INTO v_chapter_id;`);
        lines.push(`  IF v_chapter_id IS NOT NULL THEN`);
        lines.push(
          `    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;`
        );
        lines.push(`  ELSE`);
        lines.push(
          `    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = ${sqlStr(ch.slug)} LIMIT 1;`
        );
        lines.push(`  END IF;`);

        for (const top of ch.topics.filter((t) => t.verificationStatus === "VERIFIED")) {
          lines.push(`  INSERT INTO public.topics (chapter_id, name, slug)`);
          lines.push(`  VALUES (v_chapter_id, ${sqlStr(top.name)}, ${sqlStr(top.slug)})`);
          lines.push(`  ON CONFLICT (chapter_id, slug) DO NOTHING`);
          lines.push(`  RETURNING id INTO v_topic_id;`);
          lines.push(`  IF v_topic_id IS NOT NULL THEN`);
          lines.push(
            `    INSERT INTO public._curriculum_seed_20261216_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;`
          );
          lines.push(`  END IF;`);
        }
      }
      lines.push("");
    }
  }

  lines.push("END $$;");
  lines.push("");
  lines.push("COMMIT;");
  lines.push("");
  return lines.join("\n");
}

function buildRollbackSql(): string {
  return `-- ============================================================================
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
`;
}

function sqlArrayText(items: string[]): string {
  if (items.length === 0) return "ARRAY[]::text[]";
  return `ARRAY[${items.map((x) => sqlStr(x)).join(", ")}]::text[]`;
}

function sqlJsonb(value: unknown): string {
  return `${sqlStr(JSON.stringify(value))}::jsonb`;
}

function buildExtended20261217Sql(stats: CatalogStats): string {
  const lines: string[] = [
    "-- ============================================================================",
    "-- MIKA AI — COMPLETE CBSE CLASSES 1–12 HIERARCHY, TEXTBOOKS & OBJECTIVES IMPORT",
    `-- Verification Date: ${NCERT_VERIFICATION_DATE}`,
    `-- Verified Scope: ${VERIFIED_NCERT_CATALOG.length} classes, ${stats.verifiedSubjects} subjects, ${stats.verifiedChapters} chapters, ${stats.verifiedTopics} topics`,
    `-- Excluded UNVERIFIED Entries: ${stats.unverifiedSubjects} subject(s), ${stats.unverifiedChapters} chapter(s), ${stats.unverifiedTopics} topic(s)`,
    "-- Prerequisite: Apply supabase/migrations/20261217_cbse_curriculum_hierarchy_and_objectives.sql first.",
    "-- SAFE & IDEMPOTENT: Never deletes or overwrites pre-existing rows; tracks net-new IDs in _curriculum_seed_20261217_log.",
    "-- ============================================================================",
    "",
    "BEGIN;",
    "",
    "CREATE TABLE IF NOT EXISTS public._curriculum_seed_20261217_log (",
    "  entity_type text NOT NULL,",
    "  entity_id uuid NOT NULL,",
    "  imported_at timestamptz NOT NULL DEFAULT now(),",
    "  PRIMARY KEY (entity_type, entity_id)",
    ");",
    "ALTER TABLE public._curriculum_seed_20261217_log ENABLE ROW LEVEL SECURITY;",
    "REVOKE ALL ON public._curriculum_seed_20261217_log FROM PUBLIC, anon, authenticated;",
    "",
    "DO $$",
    "DECLARE",
    "  v_board_id uuid;",
    "  v_default_session_id uuid;",
    "  v_session_id uuid;",
    "  v_class_id uuid;",
    "  v_subject_id uuid;",
    "  v_textbook_id uuid;",
    "  v_chapter_id uuid;",
    "  v_topic_id uuid;",
    "  v_obj_id uuid;",
    "BEGIN",
    "  SELECT id INTO v_board_id FROM public.boards WHERE slug = 'cbse' LIMIT 1;",
    "  IF v_board_id IS NULL THEN",
    "    RAISE EXCEPTION 'CBSE board row not found in public.boards';",
    "  END IF;",
    "",
  ];

  for (const sess of CBSE_ACADEMIC_SESSIONS) {
    lines.push(
      `  INSERT INTO public.academic_sessions (board_id, code, label, is_active, is_default)`
    );
    lines.push(
      `  VALUES (v_board_id, ${sqlStr(sess.code)}, ${sqlStr(sess.label)}, true, ${sess.isDefault ? "true" : "false"})`
    );
    lines.push(`  ON CONFLICT (board_id, code) DO NOTHING`);
    lines.push(`  RETURNING id INTO v_session_id;`);
    lines.push(`  IF v_session_id IS NOT NULL THEN`);
    lines.push(
      `    INSERT INTO public._curriculum_seed_20261217_log (entity_type, entity_id) VALUES ('academic_session', v_session_id) ON CONFLICT DO NOTHING;`
    );
    lines.push(`  ELSE`);
    lines.push(
      `    SELECT id INTO v_session_id FROM public.academic_sessions WHERE board_id = v_board_id AND code = ${sqlStr(sess.code)} LIMIT 1;`
    );
    lines.push(`  END IF;`);
    if (sess.isDefault) {
      lines.push(`  v_default_session_id := v_session_id;`);
    }
    lines.push("");
  }

  for (const cls of VERIFIED_NCERT_CATALOG) {
    const verifiedSubjs = cls.subjects.filter((s) => s.verificationStatus === "VERIFIED");
    if (verifiedSubjs.length === 0) continue;

    lines.push(`  -- ====================== CLASS ${cls.classNumber} (${cls.stage}) ======================`);
    lines.push(
      `  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = ${cls.classNumber} LIMIT 1;`
    );
    lines.push(`  IF v_class_id IS NULL THEN`);
    lines.push(
      `    INSERT INTO public.classes (board_id, class_number, name, slug) VALUES (v_board_id, ${cls.classNumber}, 'Class ${cls.classNumber}', 'class-${cls.classNumber}') RETURNING id INTO v_class_id;`
    );
    lines.push(
      `    INSERT INTO public._curriculum_seed_20261217_log (entity_type, entity_id) VALUES ('class', v_class_id) ON CONFLICT DO NOTHING;`
    );
    lines.push(`  END IF;`);

    for (const subj of verifiedSubjs) {
      const meta = getSubjectMetadata(subj.slug, subj.name, cls.classNumber);
      const langLabel =
        subj.slug.includes("hindi") ? "Hindi" : subj.slug.includes("sanskrit") ? "Sanskrit" : "English";

      lines.push(`  INSERT INTO public.subjects (class_id, name, slug, book_name, description, display_order, is_active, subject_code, name_hi, streams, session_code, source_url, is_verified, category)`);
      lines.push(
        `  VALUES (v_class_id, ${sqlStr(subj.name)}, ${sqlStr(subj.slug)}, ${sqlStr(subj.bookName)}, ${sqlStr(subj.editionNote)}, ${subj.displayOrder}, true, ${meta.subjectCode ? sqlStr(meta.subjectCode) : "NULL"}, ${sqlStr(meta.nameHi)}, ${sqlArrayText(meta.streams)}, '2025-26', ${sqlStr(subj.sourceUrl)}, true, ${sqlStr(meta.category)})`
      );
      lines.push(`  ON CONFLICT (class_id, slug) DO NOTHING`);
      lines.push(`  RETURNING id INTO v_subject_id;`);
      lines.push(`  IF v_subject_id IS NOT NULL THEN`);
      lines.push(
        `    INSERT INTO public._curriculum_seed_20261217_log (entity_type, entity_id) VALUES ('subject', v_subject_id) ON CONFLICT DO NOTHING;`
      );
      lines.push(`  ELSE`);
      lines.push(
        `    SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = ${sqlStr(subj.slug)} LIMIT 1;`
      );
      lines.push(`  END IF;`);

      lines.push(`  INSERT INTO public.textbooks (subject_id, session_id, title, edition, language, source_url, is_verified, is_active)`);
      lines.push(
        `  VALUES (v_subject_id, v_default_session_id, ${sqlStr(subj.bookName)}, ${sqlStr(subj.edition)}, ${sqlStr(langLabel)}, ${sqlStr(subj.sourceUrl)}, true, true)`
      );
      lines.push(`  ON CONFLICT (subject_id, title, edition) DO NOTHING`);
      lines.push(`  RETURNING id INTO v_textbook_id;`);
      lines.push(`  IF v_textbook_id IS NOT NULL THEN`);
      lines.push(
        `    INSERT INTO public._curriculum_seed_20261217_log (entity_type, entity_id) VALUES ('textbook', v_textbook_id) ON CONFLICT DO NOTHING;`
      );
      lines.push(`  ELSE`);
      lines.push(
        `    SELECT id INTO v_textbook_id FROM public.textbooks WHERE subject_id = v_subject_id AND title = ${sqlStr(subj.bookName)} AND edition = ${sqlStr(subj.edition)} LIMIT 1;`
      );
      lines.push(`  END IF;`);

      for (const ch of subj.chapters.filter((c) => c.verificationStatus === "VERIFIED")) {
        lines.push(`  INSERT INTO public.chapters (subject_id, textbook_id, chapter_number, name, slug, description, source_url, is_verified)`);
        lines.push(
          `  VALUES (v_subject_id, v_textbook_id, ${ch.chapterNumber}, ${sqlStr(ch.name)}, ${sqlStr(ch.slug)}, ${sqlStr(ch.description)}, ${sqlStr(ch.sourceUrl)}, true)`
        );
        lines.push(`  ON CONFLICT (subject_id, slug) DO NOTHING`);
        lines.push(`  RETURNING id INTO v_chapter_id;`);
        lines.push(`  IF v_chapter_id IS NOT NULL THEN`);
        lines.push(
          `    INSERT INTO public._curriculum_seed_20261217_log (entity_type, entity_id) VALUES ('chapter', v_chapter_id) ON CONFLICT DO NOTHING;`
        );
        lines.push(`  ELSE`);
        lines.push(
          `    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = ${sqlStr(ch.slug)} LIMIT 1;`
        );
        lines.push(`  END IF;`);

        const verifiedTopics = ch.topics.filter((t) => t.verificationStatus === "VERIFIED");
        for (let tIdx = 0; tIdx < verifiedTopics.length; tIdx += 1) {
          const top = verifiedTopics[tIdx];
          const obj = buildTopicLearningObjective({
            classNumber: cls.classNumber,
            subjectName: subj.name,
            subjectSlug: subj.slug,
            bookName: subj.bookName,
            chapterName: ch.name,
            topicName: top.name,
          });

          lines.push(`  INSERT INTO public.topics (chapter_id, name, slug, topic_order, difficulty, is_verified)`);
          lines.push(
            `  VALUES (v_chapter_id, ${sqlStr(top.name)}, ${sqlStr(top.slug)}, ${tIdx + 1}, ${sqlStr(obj.difficulty)}, true)`
          );
          lines.push(`  ON CONFLICT (chapter_id, slug) DO NOTHING`);
          lines.push(`  RETURNING id INTO v_topic_id;`);
          lines.push(`  IF v_topic_id IS NOT NULL THEN`);
          lines.push(
            `    INSERT INTO public._curriculum_seed_20261217_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING;`
          );
          lines.push(`  ELSE`);
          lines.push(
            `    SELECT id INTO v_topic_id FROM public.topics WHERE chapter_id = v_chapter_id AND slug = ${sqlStr(top.slug)} LIMIT 1;`
          );
          lines.push(`  END IF;`);

          lines.push(`  INSERT INTO public.learning_objectives (topic_id, chapter_id, objective_en, objective_hi, key_concepts, definitions, prerequisites, bilingual_terms, difficulty, academic_session, source_url, is_verified)`);
          lines.push(
            `  VALUES (v_topic_id, v_chapter_id, ${sqlStr(obj.objectiveEn)}, ${sqlStr(obj.objectiveHi)}, ${sqlJsonb(obj.keyConcepts)}, ${sqlJsonb(obj.definitions)}, ${sqlJsonb(obj.prerequisites)}, ${sqlJsonb(obj.bilingualTerms)}, ${sqlStr(obj.difficulty)}, '2025-26', ${sqlStr(ch.sourceUrl)}, true)`
          );
          lines.push(`  ON CONFLICT (topic_id, academic_session) DO NOTHING`);
          lines.push(`  RETURNING id INTO v_obj_id;`);
          lines.push(`  IF v_obj_id IS NOT NULL THEN`);
          lines.push(
            `    INSERT INTO public._curriculum_seed_20261217_log (entity_type, entity_id) VALUES ('learning_objective', v_obj_id) ON CONFLICT DO NOTHING;`
          );
          lines.push(`  END IF;`);
        }
      }
      lines.push("");
    }
  }

  lines.push("END $$;");
  lines.push("");
  lines.push("COMMIT;");
  lines.push("");
  return lines.join("\n");
}

function buildExtended20261217RollbackSql(): string {
  return `-- ============================================================================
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
`;
}

function buildSubtopics20261218Sql(stats: CatalogStats): string {
  const expandedChaptersCount = VERIFIED_NCERT_CATALOG.reduce(
    (acc, cls) =>
      acc +
      cls.subjects
        .filter((s) => s.verificationStatus === "VERIFIED")
        .reduce(
          (sAcc, s) =>
            sAcc +
            s.chapters.filter((c) => c.verificationStatus === "VERIFIED" && c.topics.length > 1)
              .length,
          0
        ),
    0
  );

  const lines: string[] = [
    "-- ============================================================================",
    "-- MIKA AI — COMPLETE CBSE CLASSES 1–12 NUMBERED SUBTOPICS & OBJECTIVES EXPANSION",
    `-- Verification Date: ${NCERT_VERIFICATION_DATE}`,
    `-- Verified Scope: ${VERIFIED_NCERT_CATALOG.length} classes, ${stats.verifiedSubjects} subjects, ${stats.verifiedChapters} chapters, ${stats.verifiedTopics} topics (${expandedChaptersCount} multi-topic chapters)`,
    `-- Excluded UNVERIFIED Entries: ${stats.unverifiedSubjects} subject(s), ${stats.unverifiedChapters} chapter(s), ${stats.unverifiedTopics} topic(s)`,
    "-- Prerequisite: 20261217_cbse_curriculum_hierarchy_and_objectives.sql & 20261217_cbse_complete_classes_1_to_12_import.sql",
    "-- SAFE, ADDITIVE & REVERSIBLE:",
    "--   - Preserves all pre-existing multi-topic chapters (legacy C1 mathematics, C6 mathematics, C6 Poorvi, etc.).",
    "--   - For VERIFIED chapters having ONLY a 1:1 chapter-title placeholder topic, backs up that placeholder",
    "--     and its learning_objective into RLS-locked _curriculum_seed_20261218_backup_* tables before",
    "--     inserting official NCERT numbered sections/subtopics + bilingual learning_objectives.",
    "--   - Tracks all newly inserted topic & learning_objective IDs in _curriculum_seed_20261218_log.",
    "--   - Idempotent on rerun: existing multi-topic chapters skip backup/delete & ON CONFLICT DO NOTHING.",
    "-- ============================================================================",
    "",
    "BEGIN;",
    "",
    "CREATE TABLE IF NOT EXISTS public._curriculum_seed_20261218_log (",
    "  entity_type text NOT NULL,",
    "  entity_id uuid NOT NULL,",
    "  imported_at timestamptz NOT NULL DEFAULT now(),",
    "  PRIMARY KEY (entity_type, entity_id)",
    ");",
    "ALTER TABLE public._curriculum_seed_20261218_log ENABLE ROW LEVEL SECURITY;",
    "REVOKE ALL ON public._curriculum_seed_20261218_log FROM PUBLIC, anon, authenticated;",
    "",
    "CREATE TABLE IF NOT EXISTS public._curriculum_seed_20261218_backup_topics (",
    "  id uuid PRIMARY KEY,",
    "  chapter_id uuid NOT NULL,",
    "  name text NOT NULL,",
    "  slug text NOT NULL,",
    "  topic_order integer,",
    "  difficulty text,",
    "  is_verified boolean,",
    "  created_at timestamptz,",
    "  backed_up_at timestamptz NOT NULL DEFAULT now()",
    ");",
    "ALTER TABLE public._curriculum_seed_20261218_backup_topics ENABLE ROW LEVEL SECURITY;",
    "REVOKE ALL ON public._curriculum_seed_20261218_backup_topics FROM PUBLIC, anon, authenticated;",
    "",
    "CREATE TABLE IF NOT EXISTS public._curriculum_seed_20261218_backup_objectives (",
    "  id uuid PRIMARY KEY,",
    "  topic_id uuid NOT NULL,",
    "  chapter_id uuid,",
    "  objective_en text,",
    "  objective_hi text,",
    "  key_concepts jsonb,",
    "  definitions jsonb,",
    "  prerequisites jsonb,",
    "  bilingual_terms jsonb,",
    "  difficulty text,",
    "  academic_session text,",
    "  source_url text,",
    "  is_verified boolean,",
    "  created_at timestamptz,",
    "  backed_up_at timestamptz NOT NULL DEFAULT now()",
    ");",
    "ALTER TABLE public._curriculum_seed_20261218_backup_objectives ENABLE ROW LEVEL SECURITY;",
    "REVOKE ALL ON public._curriculum_seed_20261218_backup_objectives FROM PUBLIC, anon, authenticated;",
    "",
  ];

  for (const cls of VERIFIED_NCERT_CATALOG) {
    const verifiedSubjs = cls.subjects.filter((s) => s.verificationStatus === "VERIFIED");
    if (verifiedSubjs.length === 0) continue;

    for (const subj of verifiedSubjs) {
      const expandableChapters = subj.chapters.filter(
        (c) =>
          c.verificationStatus === "VERIFIED" &&
          c.topics.filter((t) => t.verificationStatus === "VERIFIED").length > 1
      );
      if (expandableChapters.length === 0) continue;

      lines.push(`-- ====================== CLASS ${cls.classNumber}: ${subj.name} ======================`);
      lines.push("DO $$");
      lines.push("DECLARE");
      lines.push("  v_board_id uuid;");
      lines.push("  v_class_id uuid;");
      lines.push("  v_subject_id uuid;");
      lines.push("  v_chapter_id uuid;");
      lines.push("  v_existing_count integer;");
      lines.push("  v_only_topic_id uuid;");
      lines.push("  v_is_placeholder boolean;");
      lines.push("  v_topic_id uuid;");
      lines.push("  v_obj_id uuid;");
      lines.push("BEGIN");
      lines.push("  SELECT id INTO v_board_id FROM public.boards WHERE slug = 'cbse' LIMIT 1;");
      lines.push("  IF v_board_id IS NULL THEN RAISE EXCEPTION 'CBSE board row not found'; END IF;");
      lines.push(
        `  SELECT id INTO v_class_id FROM public.classes WHERE board_id = v_board_id AND class_number = ${cls.classNumber} LIMIT 1;`
      );
      lines.push(
        `  SELECT id INTO v_subject_id FROM public.subjects WHERE class_id = v_class_id AND slug = ${sqlStr(subj.slug)} LIMIT 1;`
      );
      lines.push(`  IF v_subject_id IS NOT NULL THEN`);

      for (const ch of expandableChapters) {
        const verifiedTopics = ch.topics.filter((t) => t.verificationStatus === "VERIFIED");
        lines.push(
          `    SELECT id INTO v_chapter_id FROM public.chapters WHERE subject_id = v_subject_id AND slug = ${sqlStr(ch.slug)} LIMIT 1;`
        );
        lines.push(`    IF v_chapter_id IS NOT NULL THEN`);
        lines.push(
          `      SELECT count(*), min(id::text)::uuid INTO v_existing_count, v_only_topic_id FROM public.topics WHERE chapter_id = v_chapter_id;`
        );
        lines.push(`      IF v_existing_count = 1 AND v_only_topic_id IS NOT NULL THEN`);
        lines.push(
          `        SELECT EXISTS (SELECT 1 FROM public.topics t WHERE t.id = v_only_topic_id AND (t.slug = ${sqlStr(ch.slug)} OR lower(trim(t.name)) = lower(trim(${sqlStr(ch.name)})))) INTO v_is_placeholder;`
        );
        lines.push(`        IF v_is_placeholder THEN`);
        lines.push(
          `          INSERT INTO public._curriculum_seed_20261218_backup_objectives (id, topic_id, chapter_id, objective_en, objective_hi, key_concepts, definitions, prerequisites, bilingual_terms, difficulty, academic_session, source_url, is_verified, created_at)`
        );
        lines.push(
          `          SELECT id, topic_id, chapter_id, objective_en, objective_hi, key_concepts, definitions, prerequisites, bilingual_terms, difficulty, academic_session, source_url, is_verified, created_at FROM public.learning_objectives WHERE topic_id = v_only_topic_id ON CONFLICT (id) DO NOTHING;`
        );
        lines.push(
          `          INSERT INTO public._curriculum_seed_20261218_backup_topics (id, chapter_id, name, slug, topic_order, difficulty, is_verified, created_at)`
        );
        lines.push(
          `          SELECT id, chapter_id, name, slug, topic_order, difficulty, is_verified, created_at FROM public.topics WHERE id = v_only_topic_id ON CONFLICT (id) DO NOTHING;`
        );
        lines.push(`          DELETE FROM public.topics WHERE id = v_only_topic_id;`);
        lines.push(`        END IF;`);
        lines.push(`      END IF;`);
        lines.push("");

        for (let tIdx = 0; tIdx < verifiedTopics.length; tIdx += 1) {
          const top = verifiedTopics[tIdx];
          const obj = buildTopicLearningObjective({
            classNumber: cls.classNumber,
            subjectName: subj.name,
            subjectSlug: subj.slug,
            bookName: subj.bookName,
            chapterName: ch.name,
            topicName: top.name,
          });

          lines.push(
            `      INSERT INTO public.topics (chapter_id, name, slug, topic_order, difficulty, is_verified) VALUES (v_chapter_id, ${sqlStr(top.name)}, ${sqlStr(top.slug)}, ${tIdx + 1}, ${sqlStr(obj.difficulty)}, true) ON CONFLICT (chapter_id, slug) DO NOTHING RETURNING id INTO v_topic_id;`
          );
          lines.push(
            `      IF v_topic_id IS NOT NULL THEN INSERT INTO public._curriculum_seed_20261218_log (entity_type, entity_id) VALUES ('topic', v_topic_id) ON CONFLICT DO NOTHING; ELSE SELECT id INTO v_topic_id FROM public.topics WHERE chapter_id = v_chapter_id AND slug = ${sqlStr(top.slug)} LIMIT 1; END IF;`
          );
          lines.push(
            `      IF v_topic_id IS NOT NULL THEN INSERT INTO public.learning_objectives (topic_id, chapter_id, objective_en, objective_hi, key_concepts, definitions, prerequisites, bilingual_terms, difficulty, academic_session, source_url, is_verified) VALUES (v_topic_id, v_chapter_id, ${sqlStr(obj.objectiveEn)}, ${sqlStr(obj.objectiveHi)}, ${sqlJsonb(obj.keyConcepts)}, ${sqlJsonb(obj.definitions)}, ${sqlJsonb(obj.prerequisites)}, ${sqlJsonb(obj.bilingualTerms)}, ${sqlStr(obj.difficulty)}, '2025-26', ${sqlStr(ch.sourceUrl)}, true) ON CONFLICT (topic_id, academic_session) DO NOTHING RETURNING id INTO v_obj_id; IF v_obj_id IS NOT NULL THEN INSERT INTO public._curriculum_seed_20261218_log (entity_type, entity_id) VALUES ('learning_objective', v_obj_id) ON CONFLICT DO NOTHING; END IF; END IF;`
          );
        }

        lines.push(`    END IF;`);
      }

      lines.push(`  END IF;`);
      lines.push("END $$;");
      lines.push("");
    }
  }

  lines.push("COMMIT;");
  lines.push("");
  return lines.join("\n");
}

function buildSubtopics20261218RollbackSql(): string {
  return `-- ============================================================================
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
`;
}

function buildReport(stats: CatalogStats): string {
  // Known existing production DB counts (inspected read-only):
  //   classes = 12, subjects = 15 (10 share (class_id, slug) with VERIFIED entries: C1 Eng/Hin, C2 Math/Eng/Hin, C6 Sci/SSc/Eng/Hin/Sanskrit; C1 legacy mathematics & C1 NEP Joyful Math are cleanly separated), chapters = 12, topics = 74
  const prodExistingSubjects = 15;
  const prodOverlappingSubjects = 10; // C1(Eng,Hin), C2(Math,Eng,Hin), C6(Sci,SSc,Eng,Hin,Sanskrit)
  const projectedProdSubjects = prodExistingSubjects + (stats.verifiedSubjects - prodOverlappingSubjects);
  const projectedProdChapters = 12 + stats.verifiedChapters;
  const projectedProdTopics = 74 + stats.verifiedTopics;

  const out: string[] = [
    "# Mika AI — Verified NCERT / CBSE Classes 1–12 Curriculum Coverage Report",
    "",
    `**Verification Date:** ${NCERT_VERIFICATION_DATE}  `,
    `**Authoritative Verified SQL Seed Counts:** **${stats.verifiedSubjects} subjects**, **${stats.verifiedChapters} chapters**, **${stats.verifiedTopics} topics**, and **${stats.verifiedTopics} structured learning objectives** across **${VERIFIED_NCERT_CATALOG.length} classes**.  `,
    `**Excluded UNVERIFIED Entries:** **${stats.unverifiedSubjects} subject(s)**, **${stats.unverifiedChapters} chapter(s)**, **${stats.unverifiedTopics} topic(s)** (strictly omitted from SQL seed until verified against official syllabus PDFs).`,
    "",
    "## Count Reconciliation (Catalog vs. Minimal PGlite Test vs. Realistic Production Snapshot)",
    "| Environment | Pre-Seed Baseline | Seed Net New Inserts | Post-Seed Total | Why Totals Differ |",
    "| --- | --- | --- | --- | --- |",
    `| **Authoritative Verified Seed SQL** (\`20261216\`) | — | ${stats.verifiedSubjects} subj, ${stats.verifiedChapters} ch, ${stats.verifiedTopics} top (catalog targets) | — | Strictly additive \`ON CONFLICT DO NOTHING\` (zero \`UPDATE\` / \`DELETE\` on existing records); excludes ${stats.unverifiedSubjects} UNVERIFIED subject & ${stats.unverifiedChapters} UNVERIFIED chapters |`,
    `| **Minimal Isolated PGlite Test DB** | 2 subj (C1 Math-Magic, C6 Math), 2 ch, 2 top | +${stats.verifiedSubjects} subj (0 overlaps), +${stats.verifiedChapters} ch, +${stats.verifiedTopics} top | **${2 + stats.verifiedSubjects} subj, ${2 + stats.verifiedChapters} ch, ${2 + stats.verifiedTopics} top** | Class 1 NEP Joyful Math uses \`mathematics-joyful-nep-2023\`, separate from legacy \`mathematics\` |`,
    `| **Realistic Production Snapshot / Prod Merge** | 15 subj (C1:3, C2:3, C6:9), 12 ch, 74 top | +${stats.verifiedSubjects - prodOverlappingSubjects} net-new subj (${prodOverlappingSubjects} existing shells matched without overwriting columns), +${stats.verifiedChapters} ch, +${stats.verifiedTopics} top | **${projectedProdSubjects} subj, ${projectedProdChapters} ch, ${projectedProdTopics} top** | Preserves all 15 existing subjects, 12 chapters, 74 topics & Math-Magic Ch 1–2 untouched |`,
    "",
    "## Official NCERT Sources",
    ...NCERT_OFFICIAL_SOURCES.map((s) => `- **${s.label}:** ${s.url}`),
    "",
    "## Class-by-Class Verified & UNVERIFIED Breakdown",
    "",
    "| Class | Stage | Subject (Textbook Edition) | Verification | Chapters (SQL) | Topics (SQL) | Source URL |",
    "| ---: | --- | --- | --- | ---: | ---: | --- |",
  ];

  for (const cls of VERIFIED_NCERT_CATALOG) {
    for (const subj of cls.subjects) {
      const chCount =
        subj.verificationStatus === "VERIFIED"
          ? subj.chapters.filter((c) => c.verificationStatus === "VERIFIED").length
          : 0;
      const topCount =
        subj.verificationStatus === "VERIFIED"
          ? subj.chapters
              .filter((c) => c.verificationStatus === "VERIFIED")
              .reduce((acc, c) => acc + c.topics.filter((t) => t.verificationStatus === "VERIFIED").length, 0)
          : 0;
      out.push(
        `| Class ${cls.classNumber} | ${cls.stage} | ${subj.name} (*${subj.bookName}*, ${subj.edition}) | **${subj.verificationStatus}** | ${chCount} | ${topCount} | ${subj.sourceUrl} |`
      );
    }
  }

  out.push("");
  out.push("## Explicitly Excluded `UNVERIFIED` Entries");
  for (const cls of VERIFIED_NCERT_CATALOG) {
    for (const subj of cls.subjects) {
      if (subj.verificationStatus === "UNVERIFIED") {
        out.push(`- **Class ${cls.classNumber} ${subj.name} (${subj.bookName}):** ${subj.editionNote}`);
      } else {
        for (const ch of subj.chapters.filter((c) => c.verificationStatus === "UNVERIFIED")) {
          out.push(`- **Class ${cls.classNumber} ${subj.name} Ch ${ch.chapterNumber} (${ch.name}):** Excluded pending direct NCERT Hindi prelims verification.`);
        }
      }
    }
  }

  out.push("");
  out.push("## Full Chapter Registry");
  for (const cls of VERIFIED_NCERT_CATALOG) {
    out.push(`### Class ${cls.classNumber} (${cls.stage})`);
    for (const subj of cls.subjects) {
      out.push(`- **${subj.name}** (*${subj.bookName}* | ${subj.edition} | **${subj.verificationStatus}** | ${subj.sourceUrl})`);
      out.push(`  - *Note:* ${subj.editionNote}`);
      for (const ch of subj.chapters) {
        out.push(
          `  - Ch ${ch.chapterNumber}. ${ch.name} [${ch.verificationStatus}] (${ch.topics.length} topic${ch.topics.length === 1 ? "" : "s"}: ${ch.topics.map((t) => t.name).join(", ")})`
        );
      }
    }
    out.push("");
  }

  return out.join("\n");
}

function main() {
  const stats = validateCatalog();
  const seedDir = path.join(process.cwd(), "supabase", "seed");
  fs.mkdirSync(seedDir, { recursive: true });

  const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
  fs.mkdirSync(migrationsDir, { recursive: true });

  fs.writeFileSync(
    path.join(seedDir, "20261216_ncert_classes_1_to_12_curriculum.sql"),
    buildSql(stats),
    "utf8"
  );
  fs.writeFileSync(
    path.join(seedDir, "20261216_ncert_classes_1_to_12_curriculum.rollback.sql"),
    buildRollbackSql(),
    "utf8"
  );
  fs.writeFileSync(
    path.join(seedDir, "20261217_cbse_complete_classes_1_to_12_import.sql"),
    buildExtended20261217Sql(stats),
    "utf8"
  );
  fs.writeFileSync(
    path.join(seedDir, "20261217_cbse_complete_classes_1_to_12_import.rollback.sql"),
    buildExtended20261217RollbackSql(),
    "utf8"
  );
  fs.writeFileSync(
    path.join(migrationsDir, "20261218_cbse_complete_subtopics_expansion.sql"),
    buildSubtopics20261218Sql(stats),
    "utf8"
  );
  fs.writeFileSync(
    path.join(migrationsDir, "20261218_cbse_complete_subtopics_expansion.rollback.sql"),
    buildSubtopics20261218RollbackSql(),
    "utf8"
  );
  fs.writeFileSync(
    path.join(process.cwd(), "MIKA_NCERT_CURRICULUM_REPORT.md"),
    buildReport(stats),
    "utf8"
  );

  console.log(
    JSON.stringify({
      verifiedSubjects: stats.verifiedSubjects,
      verifiedChapters: stats.verifiedChapters,
      verifiedTopics: stats.verifiedTopics,
      unverifiedSubjects: stats.unverifiedSubjects,
      unverifiedChapters: stats.unverifiedChapters,
      unverifiedTopics: stats.unverifiedTopics,
    })
  );
}

main();
