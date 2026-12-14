import { z } from "zod";
import { LessonLanguage } from "@/lib/curriculum/normalize";
import { quizPrompt } from "../prompts/quiz";
import { generateStructuredGeminiJson } from "../provider";

export const adaptiveQuizQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  answer: z.string().min(1),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  hint: z.string().default(""),
  explanation: z.string().default(""),
});

export const adaptiveQuizSchema = z.object({
  questions: z.array(adaptiveQuizQuestionSchema).min(1).max(6),
});

export type AdaptiveQuizResult = z.infer<typeof adaptiveQuizSchema>;

export async function generateAdaptiveQuiz(params: {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  count: number;
  language?: LessonLanguage;
}): Promise<AdaptiveQuizResult> {
  const prompt = quizPrompt(params);
  return await generateStructuredGeminiJson({
    taskName: `quiz:${params.classNumber}:${params.difficulty}:${params.language ?? "English"}`,
    prompt,
    schema: adaptiveQuizSchema,
    temperature: 0.4,
    timeoutMs: 22_000,
    retries: 1,
  });
}
