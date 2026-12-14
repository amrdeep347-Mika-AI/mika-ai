import { z } from "zod";
import { LessonLanguage } from "@/lib/curriculum/normalize";
import { explainPrompt } from "../prompts/explain";
import { generateStructuredGeminiJson } from "../provider";

export const explanationResponseSchema = z.object({
  explanation: z.string().min(1),
  dailyLifeExample: z.string().default(""),
  misconceptionCheck: z.string().default(""),
  followUpQuestion: z.string().default(""),
});

export type ExplanationResult = z.infer<typeof explanationResponseSchema>;

export async function generateExplanation(params: {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  question: string;
  language?: LessonLanguage;
}): Promise<ExplanationResult> {
  const prompt = explainPrompt(params);
  try {
    return await generateStructuredGeminiJson({
      taskName: `explain:${params.classNumber}:${params.language ?? "English"}`,
      prompt,
      schema: explanationResponseSchema,
      temperature: 0.4,
      timeoutMs: 20_000,
      retries: 1,
    });
  } catch {
    return {
      explanation: `Let's break ${params.topic} down step by step using a simple example from daily life.`,
      dailyLifeExample: `Think about how you spot ${params.topic} in everyday objects around your home or school.`,
      misconceptionCheck: "Take a moment to check the key rule from this step before moving ahead.",
      followUpQuestion: `Would you like me to explain one specific part of ${params.topic} again?`,
    };
  }
}
