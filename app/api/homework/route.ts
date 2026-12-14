import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateOrCheckHomework } from "@/lib/ai/services/homeworkGenerator";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import {
  readJsonBodyWithLimit,
  sanitizePromptInput,
} from "@/lib/security/request";

const MAX_HOMEWORK_BODY_BYTES = 16 * 1024;

const homeworkRequestSchema = z
  .object({
    mode: z.enum(["generate", "check"]).default("generate"),
    classNumber: z.number().int().min(1).max(12),
    subject: z.string().trim().min(1).max(120),
    chapter: z.string().trim().min(1).max(200),
    topic: z.string().trim().min(1).max(200),
    question: z.string().trim().max(1000).optional(),
    studentAnswer: z.string().trim().max(1500).optional(),
    language: z.enum(["English", "Hindi", "Hinglish"]).default("English"),
  })
  .strict()
  .refine(
    (data) => data.mode !== "check" || Boolean(data.studentAnswer?.trim()),
    {
      message: "studentAnswer is required when checking homework.",
      path: ["studentAnswer"],
    }
  );

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const rate = checkRateLimit(`homework:user:${user.id}`, {
      limit: 15,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const bodyResult = await readJsonBodyWithLimit(request, MAX_HOMEWORK_BODY_BYTES);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = homeworkRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid homework request payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const result = await generateOrCheckHomework({
      mode: data.mode,
      classNumber: data.classNumber,
      subject: sanitizePromptInput(data.subject),
      chapter: sanitizePromptInput(data.chapter),
      topic: sanitizePromptInput(data.topic),
      question: data.question ? sanitizePromptInput(data.question) : undefined,
      studentAnswer: data.studentAnswer
        ? sanitizePromptInput(data.studentAnswer)
        : undefined,
      language: data.language,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error(
      "Homework API error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Unable to process homework right now." },
      { status: 500 }
    );
  }
}
