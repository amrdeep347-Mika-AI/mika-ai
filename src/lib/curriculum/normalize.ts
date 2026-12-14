export type LessonLanguage = "English" | "Hindi" | "Hinglish";

export interface MatchableLessonRow {
  id?: string;
  subject?: string | null;
  chapter?: string | null;
  topic?: string | null;
  lesson_json: unknown;
  created_at?: string | null;
}

export function normalizeLessonIdentifier(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Normalizes capitalization, hyphens, underscores, and extra whitespace so
 * legacy slug rows (e.g. "whole-numbers", "fractions", "introduction") match
 * display names ("Whole Numbers", "Fractions", "Introduction") without
 * triggering duplicate lesson generation.
 */
export function normalizeCurriculumKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");
}

export function normalizeLessonLanguage(value?: string | null): LessonLanguage {
  const cleaned = (value ?? "").trim().toLowerCase();
  if (cleaned === "hindi" || cleaned === "hi") return "Hindi";
  if (cleaned === "hinglish") return "Hinglish";
  return "English";
}

export function buildLessonTopicStorageKey(
  topic: string,
  language: LessonLanguage = "English"
): string {
  const cleanTopic = normalizeLessonIdentifier(topic);
  if (language === "English") {
    return cleanTopic;
  }
  const suffix = ` [${language}]`;
  return cleanTopic.endsWith(suffix) ? cleanTopic : `${cleanTopic}${suffix}`;
}

export function findMatchingActiveLesson<T extends MatchableLessonRow>(
  rows: T[],
  subject: string,
  chapter: string,
  topic: string,
  language: LessonLanguage = "English"
): T | null {
  if (rows.length === 0) return null;

  const targetSubjectRaw = normalizeLessonIdentifier(subject);
  const targetChapterRaw = normalizeLessonIdentifier(chapter);
  const targetTopicRaw = buildLessonTopicStorageKey(topic, language);

  const exactMatch = rows.find(
    (row) =>
      normalizeLessonIdentifier(row.subject ?? "") === targetSubjectRaw &&
      normalizeLessonIdentifier(row.chapter ?? "") === targetChapterRaw &&
      normalizeLessonIdentifier(row.topic ?? "") === targetTopicRaw
  );
  if (exactMatch) return exactMatch;

  const targetSubjectKey = normalizeCurriculumKey(subject);
  const targetChapterKey = normalizeCurriculumKey(chapter);
  const targetTopicKey = normalizeCurriculumKey(targetTopicRaw);

  const normalizedMatch = rows.find(
    (row) =>
      normalizeCurriculumKey(row.subject ?? "") === targetSubjectKey &&
      normalizeCurriculumKey(row.chapter ?? "") === targetChapterKey &&
      normalizeCurriculumKey(row.topic ?? "") === targetTopicKey
  );

  return normalizedMatch ?? null;
}

/**
 * Sorts NCERT topics naturally (e.g. "2.1 Point", "2.2 ...", "2.10 ...", "2.11 ...")
 * instead of lexicographical order ("2.1", "2.10", "2.2").
 */
export function compareNaturalTopicOrder(aName: string, bName: string): number {
  const extractParts = (name: string): number[] | null => {
    const match = name.trim().match(/^(\d+(?:\.\d+)*)\b/);
    if (!match) return null;
    return match[1].split(".").map((n) => Number.parseInt(n, 10));
  };

  const partsA = extractParts(aName);
  const partsB = extractParts(bName);

  if (partsA && partsB) {
    const len = Math.max(partsA.length, partsB.length);
    for (let i = 0; i < len; i++) {
      const diff = (partsA[i] ?? 0) - (partsB[i] ?? 0);
      if (diff !== 0) return diff;
    }
  } else if (partsA && !partsB) {
    return -1;
  } else if (!partsA && partsB) {
    return 1;
  }

  return aName.localeCompare(bName, undefined, { numeric: true, sensitivity: "base" });
}
