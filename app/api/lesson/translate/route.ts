import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { translateLessonPreservingStructure } from "@/lib/ai/services/lessonTranslator";
import type { Lesson } from "@/lib/ai/types";
import { flexibleLessonSchema } from "@/lib/ai/validation/lessonSchema";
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
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const maxDuration = 60;

const MAX_TRANSLATE_BODY_BYTES = 160 * 1024;

const translateRequestSchema = z.object({
  classNumber: z.number().int().min(1).max(12),
  subject: z.string().trim().min(1).max(120),
  chapter: z.string().trim().min(1).max(200),
  topic: z.string().trim().min(1).max(200),
  subjectSlug: z.string().trim().max(120).optional(),
  chapterSlug: z.string().trim().max(160).optional(),
  topicSlug: z.string().trim().max(160).optional(),
  demo: z.boolean().optional(),
  topicKey: z.string().trim().min(1).max(300).optional(),
    targetLanguage: z.enum(["English", "Hindi", "Hinglish"]),
  sourceLesson: flexibleLessonSchema,
});

export async function POST(request: NextRequest) {
  try {
    const bodyResult = await readJsonBodyWithLimit(
      request,
      MAX_TRANSLATE_BODY_BYTES
    );

    if (!bodyResult.ok) {
      return NextResponse.json(
        { error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = translateRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid lesson translation payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const { user } = await getAuthenticatedUser(request);

    if (user) {
      const rate = checkRateLimit(`lesson-translate:user:${user.id}`, {
        limit: 20,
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
        data.classNumber >= 1 &&
        data.classNumber <= 12 &&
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
      const demoRate = checkRateLimit(`lesson-translate:demo:${ip}`, {
        limit: 12,
        windowMs: 15 * 60_000,
      });
      if (!demoRate.allowed) {
        return rateLimitExceededResponse(demoRate);
      }
    }

    const { lesson, cacheHit } = await translateLessonPreservingStructure({
      classNumber: data.classNumber,
      subject: sanitizePromptInput(data.subject),
      chapter: sanitizePromptInput(data.chapter),
      topic: sanitizePromptInput(data.topic),
      targetLanguage: data.targetLanguage,
      sourceLesson: data.sourceLesson as Lesson,
    });

    return NextResponse.json({
      lesson,
      cacheHit,
      targetLanguage: data.targetLanguage,
    });
  } catch (error) {
    console.error(
      "Lesson translation failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Unable to switch language right now." },
      { status: 500 }
    );
  }
}
