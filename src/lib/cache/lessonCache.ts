import { generateLesson } from "@/lib/ai/services/lessonGenerator";
import { recordLessonCacheHit } from "@/lib/ai/provider";
import { getStoredLesson, saveLesson } from "@/lib/db/lessons";
import { Lesson } from "@/lib/ai/types";
import {
  LessonLanguage,
  normalizeCurriculumKey,
  normalizeLessonIdentifier,
  normalizeLessonLanguage,
} from "@/lib/curriculum/normalize";

export interface LessonRequest {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  language?: LessonLanguage;
}

const globalForLessonCache = globalThis as typeof globalThis & {
  __mikaInFlightLessons?: Map<string, Promise<Lesson>>;
};

const inFlightLessons: Map<string, Promise<Lesson>> =
  globalForLessonCache.__mikaInFlightLessons ?? new Map<string, Promise<Lesson>>();

if (!globalForLessonCache.__mikaInFlightLessons) {
  globalForLessonCache.__mikaInFlightLessons = inFlightLessons;
}

export function buildLessonKey(params: LessonRequest): string {
  const language = normalizeLessonLanguage(params.language);
  return [
    params.classNumber,
    normalizeCurriculumKey(params.subject),
    normalizeCurriculumKey(params.chapter),
    normalizeCurriculumKey(params.topic),
    language.toLowerCase(),
  ].join("::");
}

export async function getLesson(params: LessonRequest): Promise<Lesson> {
  const language = normalizeLessonLanguage(params.language);
  const normalized: LessonRequest = {
    classNumber: params.classNumber,
    subject: normalizeLessonIdentifier(params.subject),
    chapter: normalizeLessonIdentifier(params.chapter),
    topic: normalizeLessonIdentifier(params.topic),
    language,
  };

  // 1. Check Supabase cache first using normalized canonical matching
  const storedLesson = await getStoredLesson(
    normalized.classNumber,
    normalized.subject,
    normalized.chapter,
    normalized.topic,
    language
  );

  if (storedLesson) {
    recordLessonCacheHit();
    return storedLesson;
  }

  // 2. Deduplicate concurrent in-flight generation for the same topic & language
  const key = buildLessonKey(normalized);
  const existingFlight = inFlightLessons.get(key);
  if (existingFlight) {
    return existingFlight;
  }

  const generationPromise = (async () => {
    // Re-check DB inside lock in case another worker finished just before
    const doubleChecked = await getStoredLesson(
      normalized.classNumber,
      normalized.subject,
      normalized.chapter,
      normalized.topic,
      language
    );

    if (doubleChecked) {
      return doubleChecked;
    }

    try {
      const lesson = await generateLesson({
        classNumber: normalized.classNumber,
        subject: normalized.subject,
        chapter: normalized.chapter,
        topic: normalized.topic,
        language,
      });

      await saveLesson(
        normalized.classNumber,
        normalized.subject,
        normalized.chapter,
        normalized.topic,
        lesson,
        language
      );

      return lesson;
    } catch (generationError) {
      if (language !== "English") {
        const englishFallback = await getStoredLesson(
          normalized.classNumber,
          normalized.subject,
          normalized.chapter,
          normalized.topic,
          "English"
        );
        if (englishFallback) {
          console.warn(
            `[LessonCache] Serving cached English lesson after ${language} generation failure:`,
            generationError instanceof Error ? generationError.message : generationError
          );
          recordLessonCacheHit();
          return englishFallback;
        }
      }
      throw generationError;
    }
  })();

  inFlightLessons.set(key, generationPromise);

  try {
    return await generationPromise;
  } finally {
    inFlightLessons.delete(key);
  }
}
