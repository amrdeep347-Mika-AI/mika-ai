import { generateStructuredGeminiJson } from "@/lib/ai/provider";
import type { Lesson } from "@/lib/ai/types";
import { repairAndValidateLesson } from "@/lib/ai/validation/lessonQuality";
import { flexibleLessonSchema } from "@/lib/ai/validation/lessonSchema";
import { getStoredLesson, saveLesson } from "@/lib/db/lessons";
import {
  LessonLanguage,
  normalizeLessonIdentifier,
  normalizeLessonLanguage,
} from "@/lib/curriculum/normalize";

export interface TranslateLessonParams {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  targetLanguage: LessonLanguage;
  sourceLesson: Lesson;
}

function buildLanguageTranslationDirective(targetLanguage: LessonLanguage, classNumber: number): string {
  if (targetLanguage === "Hindi") {
    return `TARGET LANGUAGE: Natural, clear Hindi in Devanagari script appropriate for Class ${classNumber}. Keep technical formulas, SI units, numbers, chemical/physics symbols, code tokens, and standard board keywords accurate (you may include short English bracket terms where helpful for CBSE exams).`;
  }
  if (targetLanguage === "Hinglish") {
    return `TARGET LANGUAGE: Natural conversational Hinglish (friendly Hindi in Roman script mixed with standard English Class ${classNumber} academic terms). Preserve formulas, SI units, equations, and code tokens accurately.`;
  }
  return `TARGET LANGUAGE: Natural, encouraging Indian English suitable for Class ${classNumber}, preserving all formulas, equations, SI units, and CBSE academic terminology.`;
}

function buildLessonTranslationPrompt(
  sourceLesson: Lesson,
  targetLanguage: LessonLanguage,
  classNumber: number
): string {
  const directive = buildLanguageTranslationDirective(targetLanguage, classNumber);
  return `You are Mika AI's bilingual curriculum translator and teacher.

${directive}

Translate the structured lesson JSON below into ${targetLanguage} so the student can continue seamlessly from their exact teaching step without resetting diagrams or calculations.

STRICT STRUCTURAL PRESERVATION RULES:
1. Keep the EXACT same number of items in every array:
   - teachingSteps: ${sourceLesson.teachingSteps.length} items (translate each step cleanly in place!)
   - explanation: ${sourceLesson.explanation.length} items
   - examples: ${sourceLesson.examples.length} items
   - detailedExamples: ${sourceLesson.detailedExamples.length} items
   - commonMistakes: ${sourceLesson.commonMistakes.length} items
   - keyPoints: ${sourceLesson.keyPoints.length} items
   - keyTakeaways: ${sourceLesson.keyTakeaways.length} items
   - quiz: ${sourceLesson.quiz.length} items
   - practice: ${sourceLesson.practice.length} items
   - masteryCheck: ${sourceLesson.masteryCheck.length} items
   - homework: ${sourceLesson.homework.length} items
2. Keep "classNumber" (${sourceLesson.classNumber}), "duration", "estimatedMinutes", every "animation" enum value, every "id", and every "practice"/"masteryCheck" "type" & "difficulty" UNCHANGED.
3. Preserve mathematical equations, numbers, units, chemical formulas, code snippets, and board diagrams cleanly inside "boardContent" and "solutionSteps" while translating prose labels cleanly.
4. For every teachingStep and quiz/practice MCQ, translate both "options" and "correctAnswer"/"answer" consistently so the correct answer EXACTLY matches one of the translated options.
5. Return ONLY valid JSON matching the exact input schema (no markdown, no code fences).

SOURCE LESSON JSON:
${JSON.stringify(sourceLesson)}
`;
}

export async function translateLessonPreservingStructure(
  params: TranslateLessonParams
): Promise<{ lesson: Lesson; cacheHit: boolean }> {
  const targetLanguage = normalizeLessonLanguage(params.targetLanguage);
  const subject = normalizeLessonIdentifier(params.subject);
  const chapter = normalizeLessonIdentifier(params.chapter);
  const topic = normalizeLessonIdentifier(params.topic);

  // 1. Check Supabase cache for matching step-aligned lesson first
  const cached = await getStoredLesson(
    params.classNumber,
    subject,
    chapter,
    topic,
    targetLanguage
  );

  if (
    cached &&
    Array.isArray(cached.teachingSteps) &&
    cached.teachingSteps.length === params.sourceLesson.teachingSteps.length &&
    (cached.quiz?.length ?? 0) === (params.sourceLesson.quiz?.length ?? 0)
  ) {
    return { lesson: cached, cacheHit: true };
  }

  // 2. Structure-preserving Gemini translation so step index, quiz answers, & board alignment never break
  const prompt = buildLessonTranslationPrompt(
    params.sourceLesson,
    targetLanguage,
    params.classNumber
  );

  const translatedRaw = await generateStructuredGeminiJson({
    taskName: `lesson-translate:${params.classNumber}:${subject}:${targetLanguage}`,
    prompt,
    schema: flexibleLessonSchema,
    temperature: 0.2,
    timeoutMs: 26_000,
    retries: 1,
  });

  const mergedLesson: Lesson = {
    ...params.sourceLesson,
    ...(translatedRaw as unknown as Lesson),
    classNumber: params.sourceLesson.classNumber,
    estimatedMinutes: params.sourceLesson.estimatedMinutes || 12,
  };

  const { lesson } = repairAndValidateLesson(mergedLesson, {
    classNumber: params.classNumber,
    subject,
    topic,
    language: targetLanguage,
  });

  // Save asynchronously if not already stored so repeat switches across students are instant
  try {
    await saveLesson(
      params.classNumber,
      subject,
      chapter,
      topic,
      lesson,
      targetLanguage
    );
  } catch (saveErr) {
    console.warn(
      "[LessonTranslator] Could not persist translated lesson cache:",
      saveErr instanceof Error ? saveErr.message : saveErr
    );
  }

  return { lesson, cacheHit: false };
}
