import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;
import { z } from "zod";
import { getLesson } from "@/lib/cache/lessonCache";
import { buildCurriculumFallbackLesson } from "@/lib/ai/services/lessonFallback";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  MAX_DEMO_TOPICS,
  readDemoSessionFromCookies,
} from "@/lib/security/demoSession";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import {
  getClientIp,
  readJsonBodyWithLimit,
  sanitizePromptInput,
} from "@/lib/security/request";

const MAX_LESSON_BODY_BYTES = 16 * 1024;

const lessonRequestSchema = z.object({
  className: z.string().trim().max(80).optional(),
  classNumber: z.union([z.number(), z.string()]).optional(),
  subject: z.string().trim().min(1).max(120),
  chapter: z.string().trim().min(1).max(200),
  topic: z.string().trim().min(1).max(200),
  demo: z.boolean().optional(),
  topicKey: z.string().trim().min(1).max(300).optional(),
  board: z.string().trim().max(120).optional(),
  boardSlug: z.string().trim().max(120).optional(),
  subjectSlug: z.string().trim().max(120).optional(),
  chapterSlug: z.string().trim().max(160).optional(),
  topicSlug: z.string().trim().max(160).optional(),
  language: z.enum(["English", "Hindi", "Hinglish"]).optional(),
});

function resolveClassNumber(
  rawClassNumber: number | string | undefined,
  className: string | undefined
): number {
  if (typeof rawClassNumber === "number" && Number.isFinite(rawClassNumber)) {
    return Math.trunc(rawClassNumber);
  }

  if (typeof rawClassNumber === "string" && rawClassNumber.trim()) {
    const match = rawClassNumber.match(/\d+/);
    if (match) return parseInt(match[0], 10);
  }

  if (typeof className === "string" && className.trim()) {
    const match = className.match(/\d+/);
    if (match) return parseInt(match[0], 10);
  }

  return Number.NaN;
}

export async function POST(request: NextRequest) {
  try {
    const bodyResult = await readJsonBodyWithLimit(
      request,
      MAX_LESSON_BODY_BYTES
    );

    if (!bodyResult.ok) {
      return NextResponse.json(
        { error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = lessonRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid lesson request payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const classNumber = resolveClassNumber(data.classNumber, data.className);

    if (!Number.isInteger(classNumber) || classNumber < 1 || classNumber > 12) {
      return NextResponse.json(
        { error: "Invalid class." },
        { status: 400 }
      );
    }

    // Verify authorization: either an authenticated Supabase user OR a valid signed demo session cookie
    const { user } = await getAuthenticatedUser(request);

    if (user) {
      const rate = checkRateLimit(`lesson:user:${user.id}`, {
        limit: 15,
        windowMs: 60_000,
      });
      if (!rate.allowed) {
        return rateLimitExceededResponse(rate);
      }
    } else {
      const demoSession = await readDemoSessionFromCookies();
      const requestedDemoKey =
        data.topicKey ||
        (data.subjectSlug && data.chapterSlug && data.topicSlug
          ? `${data.subjectSlug}:${data.chapterSlug}:${data.topicSlug}`
          : "");

      const isAuthorizedDemo =
        Boolean(data.demo) &&
        classNumber >= 1 &&
        classNumber <= 12 &&
        Boolean(demoSession) &&
        Boolean(requestedDemoKey) &&
        demoSession!.topics.length <= MAX_DEMO_TOPICS &&
        demoSession!.topics.includes(requestedDemoKey);

      if (!isAuthorizedDemo) {
        return NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }

      const ip = getClientIp(request);
      const demoRate = checkRateLimit(`lesson:demo:${ip}`, {
        limit: 6,
        windowMs: 15 * 60_000,
      });
      if (!demoRate.allowed) {
        return rateLimitExceededResponse(demoRate);
      }
    }

    const safeSubject = sanitizePromptInput(data.subject);
    const safeChapter = sanitizePromptInput(data.chapter);
    const safeTopic = sanitizePromptInput(data.topic);
    const safeLanguage = data.language ?? "English";

    try {
      const lesson = await getLesson({
        classNumber,
        subject: safeSubject,
        chapter: safeChapter,
        topic: safeTopic,
        language: safeLanguage,
      });

      return NextResponse.json(lesson);
    } catch (aiError) {
      const errMsg = aiError instanceof Error ? aiError.message : "Unknown AI error";
      console.warn(
        `Lesson AI generation unavailable for Class ${classNumber} ${safeSubject} (${safeTopic}), serving curriculum-grounded fallback:`,
        errMsg
      );
      const fallbackLesson = buildCurriculumFallbackLesson({
        classNumber,
        subject: safeSubject,
        chapter: safeChapter,
        topic: safeTopic,
        language: safeLanguage,
      });
      return NextResponse.json(fallbackLesson, {
        headers: {
          "X-Mika-Lesson-Source": "curriculum-fallback",
        },
      });
    }
  } catch (error) {
    console.error(
      "Lesson generation failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Failed to generate lesson." },
      { status: 500 }
    );
  }
}
