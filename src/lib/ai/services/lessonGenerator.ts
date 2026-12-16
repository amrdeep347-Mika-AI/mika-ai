import { lessonPrompt } from "../prompts/lesson";
import { generateStructuredGeminiJson } from "../provider";
import { Lesson } from "../types";
import { repairAndValidateLesson } from "../validation/lessonQuality";
import { lessonSchema } from "../validation/lessonSchema";
import { LessonLanguage } from "@/lib/curriculum/normalize";
import { getClassroomCurriculumContext } from "@/lib/curriculum/curriculumLookup";

interface GenerateLessonParams {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  language?: LessonLanguage;
}

export async function generateLesson({
  classNumber,
  subject,
  chapter,
  topic,
  language = "English",
}: GenerateLessonParams): Promise<Lesson> {
  const curriculumContext = getClassroomCurriculumContext({
    classNumber,
    subject,
    chapter,
    topic,
  });

  const prompt = lessonPrompt(
    classNumber.toString(),
    subject,
    chapter,
    topic,
    language,
    curriculumContext
  );

  const rawData = await generateStructuredGeminiJson({
    taskName: `lesson:${classNumber}:${subject}:${language}`,
    prompt,
    schema: lessonSchema,
    temperature: 0.4,
    timeoutMs: 13_000,
    totalBudgetMs: 34_000,
    retries: 1,
  });

  const { lesson, report } = repairAndValidateLesson(rawData as Lesson, {
    classNumber,
    subject,
    topic,
    language,
  });

  if (!report.valid) {
    console.warn(
      `[LessonQuality] Lesson score=${report.score} had quality issues:`,
      report.issues.join(" | ")
    );
  }

  return lesson;
}
