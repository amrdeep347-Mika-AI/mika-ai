import { z } from "zod";
import { LessonLanguage } from "@/lib/curriculum/normalize";
import { homeworkPrompt } from "../prompts/homework";
import { generateStructuredGeminiJson } from "../provider";

export const homeworkGenerateSchema = z.object({
  exercises: z
    .array(
      z.object({
        id: z.string().min(1),
        difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
        prompt: z.string().min(1),
        hint: z.string().default(""),
        expectedIdea: z.string().default(""),
      })
    )
    .min(1)
    .max(5),
});

export const homeworkCheckSchema = z.object({
  isCorrect: z.boolean(),
  feedback: z.string().min(1),
  misconceptionDetected: z.string().default(""),
  guidedSolutionSteps: z.array(z.string().min(1)).min(1),
  encouragement: z.string().default("Great effort! Keep practicing with Mika."),
});

export async function generateOrCheckHomework(params: {
  mode: "generate" | "check";
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  question?: string;
  studentAnswer?: string;
  language?: LessonLanguage;
}) {
  const prompt = homeworkPrompt(params);
  if (params.mode === "check") {
    return await generateStructuredGeminiJson({
      taskName: `homework:check:${params.classNumber}:${params.language ?? "English"}`,
      prompt,
      schema: homeworkCheckSchema,
      temperature: 0.3,
      timeoutMs: 20_000,
      retries: 1,
    });
  }

  return await generateStructuredGeminiJson({
    taskName: `homework:generate:${params.classNumber}:${params.language ?? "English"}`,
    prompt,
    schema: homeworkGenerateSchema,
    temperature: 0.4,
    timeoutMs: 22_000,
    retries: 1,
  });
}
