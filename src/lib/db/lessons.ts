import { supabaseAdmin } from "@/lib/supabase-admin";
import { Lesson } from "@/lib/ai/types";
import {
  buildLessonTopicStorageKey,
  findMatchingActiveLesson,
  LessonLanguage,
  MatchableLessonRow,
  normalizeLessonIdentifier,
  normalizeLessonLanguage,
} from "@/lib/curriculum/normalize";

export async function getStoredLesson(
  classNumber: number,
  subject: string,
  chapter: string,
  topic: string,
  language: LessonLanguage = "English"
): Promise<Lesson | null> {
  const normalizedSubject = normalizeLessonIdentifier(subject);
  const normalizedChapter = normalizeLessonIdentifier(chapter);
  const normalizedTopic = normalizeLessonIdentifier(topic);
  const normalizedLanguage = normalizeLessonLanguage(language);
  const storageTopic = buildLessonTopicStorageKey(normalizedTopic, normalizedLanguage);

  // 1. Fast path: exact index match on (class, subject, chapter, topic) WHERE is_active = true
  const { data: exactData, error: exactError } = await supabaseAdmin
    .from("lessons")
    .select("lesson_json")
    .eq("class", classNumber)
    .eq("subject", normalizedSubject)
    .eq("chapter", normalizedChapter)
    .eq("topic", storageTopic)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!exactError && exactData) {
    return exactData.lesson_json as Lesson;
  }

  // Backward-compatible fallback before Phase 2 SQL migration adds is_active (PostgreSQL 42703)
  if (exactError?.code === "42703") {
    const { data: legacyExact, error: legacyExactError } = await supabaseAdmin
      .from("lessons")
      .select("lesson_json")
      .eq("class", classNumber)
      .eq("subject", normalizedSubject)
      .eq("chapter", normalizedChapter)
      .eq("topic", storageTopic)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (legacyExactError) {
      throw legacyExactError;
    }

    if (legacyExact) {
      return legacyExact.lesson_json as Lesson;
    }
  } else if (exactError) {
    throw exactError;
  }

  // 2. Normalized canonical match fallback (reuses legacy lowercase/slug rows such as
  //    "mathematics / fractions / introduction" without creating duplicates)
  const { data: candidateRows, error: scanError } = await supabaseAdmin
    .from("lessons")
    .select("id, subject, chapter, topic, lesson_json, created_at")
    .eq("class", classNumber)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(500);

  if (scanError) {
    if (scanError.code === "42703") {
      return null;
    }
    throw scanError;
  }

  if (!Array.isArray(candidateRows)) {
    return null;
  }

  const normalizedMatch = findMatchingActiveLesson(
    candidateRows as MatchableLessonRow[],
    normalizedSubject,
    normalizedChapter,
    normalizedTopic,
    normalizedLanguage
  );

  return normalizedMatch ? (normalizedMatch.lesson_json as Lesson) : null;
}

export async function saveLesson(
  classNumber: number,
  subject: string,
  chapter: string,
  topic: string,
  lesson: Lesson,
  language: LessonLanguage = "English"
) {
  const normalizedSubject = normalizeLessonIdentifier(subject);
  const normalizedChapter = normalizeLessonIdentifier(chapter);
  const normalizedLanguage = normalizeLessonLanguage(language);
  const storageTopic = buildLessonTopicStorageKey(topic, normalizedLanguage);

  // Reuse any existing canonical active lesson matching case/whitespace/slug variants
  const existingCanonical = await getStoredLesson(
    classNumber,
    normalizedSubject,
    normalizedChapter,
    topic,
    normalizedLanguage
  );
  if (existingCanonical) {
    return [existingCanonical];
  }

  // Direct insert relies on database default (is_active = true) and the partial
  // unique index lessons_active_unique_curriculum_idx (WHERE is_active = true).
  // PostgREST upsert onConflict without WHERE returns 42P10 for partial indexes,
  // so we catch unique violation 23505 and return the canonical active lesson instead.
  const { data, error } = await supabaseAdmin
    .from("lessons")
    .insert({
      class: classNumber,
      subject: normalizedSubject,
      chapter: normalizedChapter,
      topic: storageTopic,
      lesson_json: lesson,
    })
    .select();

  if (!error) {
    return data;
  }

  if (error.code === "23505") {
    const existing = await getStoredLesson(
      classNumber,
      normalizedSubject,
      normalizedChapter,
      topic,
      normalizedLanguage
    );
    return existing ? [existing] : [];
  }

  throw error;
}
