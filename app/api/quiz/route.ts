import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateAdaptiveQuiz } from "@/lib/ai/services/quizGenerator";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import {
  readJsonBodyWithLimit,
  sanitizePromptInput,
} from "@/lib/security/request";
import { issueServerAssessmentToken } from "@/lib/teaching/serverEvidenceAttestation";

const MAX_QUIZ_BODY_BYTES = 16 * 1024;

const quizRequestSchema = z
  .object({
    classNumber: z.number().int().min(1).max(12),
    subject: z.string().trim().min(1).max(120),
    subjectSlug: z.string().trim().min(1).max(120).optional(),
    chapter: z.string().trim().min(1).max(200),
    chapterSlug: z.string().trim().min(1).max(160).optional(),
    topic: z.string().trim().min(1).max(200),
    topicSlug: z.string().trim().min(1).max(160).optional(),
    difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
    count: z.number().int().min(1).max(6).default(3),
    language: z.enum(["English", "Hindi", "Hinglish"]).default("English"),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const rate = checkRateLimit(`quiz:user:${user.id}`, {
      limit: 15,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const bodyResult = await readJsonBodyWithLimit(request, MAX_QUIZ_BODY_BYTES);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = quizRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid quiz request payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const safeSubject = sanitizePromptInput(data.subject);
    const safeChapter = sanitizePromptInput(data.chapter);
    const safeTopic = sanitizePromptInput(data.topic);
    const result = await generateAdaptiveQuiz({
      classNumber: data.classNumber,
      subject: safeSubject,
      chapter: safeChapter,
      topic: safeTopic,
      difficulty: data.difficulty,
      count: data.count,
      language: data.language,
    });

    // Attach server-signed assessment challenge tokens bound to this authenticated user
    // so downstream diagnostic grading can verify question & expected answer authenticity.
    const attestedQuestions = result.questions.map((q) => {
      const token = issueServerAssessmentToken({
        studentId: user.id,
        classNumber: data.classNumber,
        subjectSlug: data.subjectSlug || safeSubject,
        chapterSlug: data.chapterSlug || safeChapter,
        topicSlug: data.topicSlug || safeTopic,
        question: q.question,
        expectedAnswer: q.answer,
        itemId: q.id,
      });
      return token ? { ...q, assessmentToken: token } : q;
    });

    return NextResponse.json({
      ...result,
      questions: attestedQuestions,
    });
  } catch (error) {
    console.error(
      "Quiz API error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Unable to generate adaptive quiz right now." },
      { status: 500 }
    );
  }
}
