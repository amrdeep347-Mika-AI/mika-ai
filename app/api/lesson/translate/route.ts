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
  checkDistributedRateLimit,
  checkGeminiProviderBudget,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { sanitizeErrorMessageForLog } from "@/lib/security/logSanitizer";
import {
  getClientIp,
  readJsonBodyWithLimit,
  sanitizePromptInput,
} from "@/lib/security/request";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  issueServerAssessmentToken,
  verifyServerAssessmentToken,
} from "@/lib/teaching/serverEvidenceAttestation";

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
      const rate = await checkDistributedRateLimit(
        `lesson-translate:user:${user.id}`,
        {
          limit: 20,
          windowMs: 60_000,
        }
      );
      if (!rate.allowed) {
        return rateLimitExceededResponse(rate);
      }
      const budget = await checkGeminiProviderBudget({ userId: user.id });
      if (!budget.allowed) {
        return rateLimitExceededResponse(budget);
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
      const demoRate = await checkDistributedRateLimit(
        `lesson-translate:demo:${ip}`,
        {
          limit: 12,
          windowMs: 15 * 60_000,
        }
      );
      if (!demoRate.allowed) {
        return rateLimitExceededResponse(demoRate);
      }
      const demoBudget = await checkGeminiProviderBudget({ ip });
      if (!demoBudget.allowed) {
        return rateLimitExceededResponse(demoBudget);
      }
    }

    const safeSubject = sanitizePromptInput(data.subject);
    const safeChapter = sanitizePromptInput(data.chapter);
    const safeTopic = sanitizePromptInput(data.topic);

    const { lesson, cacheHit } = await translateLessonPreservingStructure({
      classNumber: data.classNumber,
      subject: safeSubject,
      chapter: safeChapter,
      topic: safeTopic,
      targetLanguage: data.targetLanguage,
      sourceLesson: data.sourceLesson as Lesson,
    });

    // Re-issue server assessment tokens for translated quiz & step checks ONLY when
    // the corresponding incoming sourceLesson item carried a valid server-issued
    // assessmentToken for this exact authenticated student and curriculum context.
    let responseLesson = lesson as unknown as Record<string, unknown>;
    if (user) {
      const subjectSlug = data.subjectSlug || safeSubject;
      const chapterSlug = data.chapterSlug || safeChapter;
      const topicSlug = data.topicSlug || safeTopic;
      const rawSource = bodyResult.data as {
        sourceLesson?: {
          quiz?: Array<{ question?: unknown; answer?: unknown; assessmentToken?: unknown }>;
          teachingSteps?: Array<{ question?: unknown; correctAnswer?: unknown; assessmentToken?: unknown }>;
        };
      };
      const copy = { ...responseLesson };

      if (Array.isArray(copy.quiz) && Array.isArray(rawSource.sourceLesson?.quiz)) {
        copy.quiz = copy.quiz.map((item, idx) => {
          const orig = rawSource.sourceLesson?.quiz?.[idx];
          if (
            orig &&
            typeof orig.assessmentToken === "string" &&
            typeof orig.question === "string" &&
            typeof orig.answer === "string" &&
            item &&
            typeof item === "object" &&
            typeof (item as { question?: unknown }).question === "string" &&
            typeof (item as { answer?: unknown }).answer === "string"
          ) {
            const origVerified = verifyServerAssessmentToken({
              token: orig.assessmentToken,
              studentId: user.id,
              classNumber: data.classNumber,
              subjectSlug,
              chapterSlug,
              topicSlug,
              question: orig.question,
              expectedAnswer: orig.answer,
              consume: false,
            });
            if (origVerified) {
              const translatedQ = item as { question: string; answer: string };
              const nextToken = issueServerAssessmentToken({
                studentId: user.id,
                classNumber: data.classNumber,
                subjectSlug,
                chapterSlug,
                topicSlug,
                question: translatedQ.question,
                expectedAnswer: translatedQ.answer,
                itemId: origVerified.itemId,
              });
              return nextToken ? { ...item, assessmentToken: nextToken } : item;
            }
          }
          return item;
        });
      }

      if (
        Array.isArray(copy.teachingSteps) &&
        Array.isArray(rawSource.sourceLesson?.teachingSteps)
      ) {
        copy.teachingSteps = copy.teachingSteps.map((step, idx) => {
          const orig = rawSource.sourceLesson?.teachingSteps?.[idx];
          if (
            orig &&
            typeof orig.assessmentToken === "string" &&
            typeof orig.question === "string" &&
            typeof orig.correctAnswer === "string" &&
            step &&
            typeof step === "object" &&
            typeof (step as { question?: unknown }).question === "string" &&
            typeof (step as { correctAnswer?: unknown }).correctAnswer === "string"
          ) {
            const origVerified = verifyServerAssessmentToken({
              token: orig.assessmentToken,
              studentId: user.id,
              classNumber: data.classNumber,
              subjectSlug,
              chapterSlug,
              topicSlug,
              question: orig.question,
              expectedAnswer: orig.correctAnswer,
              consume: false,
            });
            if (origVerified) {
              const translatedSt = step as { question: string; correctAnswer: string };
              const nextToken = issueServerAssessmentToken({
                studentId: user.id,
                classNumber: data.classNumber,
                subjectSlug,
                chapterSlug,
                topicSlug,
                question: translatedSt.question,
                expectedAnswer: translatedSt.correctAnswer,
                itemId: origVerified.itemId,
              });
              return nextToken ? { ...step, assessmentToken: nextToken } : step;
            }
          }
          return step;
        });
      }

      responseLesson = copy;
    }

    return NextResponse.json({
      lesson: responseLesson,
      cacheHit,
      targetLanguage: data.targetLanguage,
    });
  } catch (error) {
    console.error(
      "Lesson translation failed:",
      sanitizeErrorMessageForLog(error)
    );

    return NextResponse.json(
      { error: "Unable to switch language right now." },
      { status: 500 }
    );
  }
}
