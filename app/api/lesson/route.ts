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
import { issueServerAssessmentToken } from "@/lib/teaching/serverEvidenceAttestation";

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
      const rate = await checkDistributedRateLimit(`lesson:user:${user.id}`, {
        limit: 15,
        windowMs: 60_000,
      });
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
      const demoRate = await checkDistributedRateLimit(`lesson:demo:${ip}`, {
        limit: 6,
        windowMs: 15 * 60_000,
      });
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
    const safeLanguage = data.language ?? "English";

    const attachAssessmentTokensIfAuthenticated = <T extends Record<string, unknown>>(
      lessonPayload: T
    ): T => {
      // NEVER issue authoritative assessment tokens to unauthenticated / demo sessions
      if (!user) return lessonPayload;
      const subjectSlug = data.subjectSlug || safeSubject;
      const chapterSlug = data.chapterSlug || safeChapter;
      const topicSlug = data.topicSlug || safeTopic;

      const copy = { ...lessonPayload } as Record<string, unknown>;

      if (Array.isArray(copy.teachingSteps)) {
        copy.teachingSteps = copy.teachingSteps.map((step, idx) => {
          if (
            step &&
            typeof step === "object" &&
            typeof (step as { question?: unknown }).question === "string" &&
            typeof (step as { correctAnswer?: unknown }).correctAnswer === "string"
          ) {
            const st = step as { question: string; correctAnswer: string };
            if (st.question.trim() && st.correctAnswer.trim()) {
              const token = issueServerAssessmentToken({
                studentId: user.id,
                classNumber,
                subjectSlug,
                chapterSlug,
                topicSlug,
                question: st.question,
                expectedAnswer: st.correctAnswer,
                itemId: `lesson-step-${idx + 1}`,
              });
              return token ? { ...step, assessmentToken: token } : step;
            }
          }
          return step;
        });
      }

      if (Array.isArray(copy.quiz)) {
        copy.quiz = copy.quiz.map((item, idx) => {
          if (
            item &&
            typeof item === "object" &&
            typeof (item as { question?: unknown }).question === "string" &&
            typeof (item as { answer?: unknown }).answer === "string"
          ) {
            const q = item as { question: string; answer: string };
            const token = issueServerAssessmentToken({
              studentId: user.id,
              classNumber,
              subjectSlug,
              chapterSlug,
              topicSlug,
              question: q.question,
              expectedAnswer: q.answer,
              itemId: `lesson-quiz-${idx + 1}`,
            });
            return token ? { ...item, assessmentToken: token } : item;
          }
          return item;
        });
      }

      if (
        copy.understandingCheck &&
        typeof copy.understandingCheck === "object" &&
        typeof (copy.understandingCheck as { question?: unknown }).question === "string" &&
        typeof (copy.understandingCheck as { answer?: unknown }).answer === "string"
      ) {
        const uc = copy.understandingCheck as { question: string; answer: string };
        const token = issueServerAssessmentToken({
          studentId: user.id,
          classNumber,
          subjectSlug,
          chapterSlug,
          topicSlug,
          question: uc.question,
          expectedAnswer: uc.answer,
          itemId: "lesson-understanding-check",
        });
        if (token) {
          copy.understandingCheck = { ...copy.understandingCheck, assessmentToken: token };
        }
      }

      return copy as T;
    };

    try {
      const lesson = await getLesson({
        classNumber,
        subject: safeSubject,
        chapter: safeChapter,
        topic: safeTopic,
        language: safeLanguage,
      });

      return NextResponse.json(
        attachAssessmentTokensIfAuthenticated(
          lesson as unknown as Record<string, unknown>
        )
      );
    } catch (aiError) {
      console.warn(
        `Lesson AI generation unavailable for Class ${classNumber}, serving curriculum-grounded fallback:`,
        sanitizeErrorMessageForLog(aiError)
      );
      const fallbackLesson = buildCurriculumFallbackLesson({
        classNumber,
        subject: safeSubject,
        chapter: safeChapter,
        topic: safeTopic,
        language: safeLanguage,
      });
      return NextResponse.json(
        attachAssessmentTokensIfAuthenticated(
          fallbackLesson as unknown as Record<string, unknown>
        ),
        {
          headers: {
            "X-Mika-Lesson-Source": "curriculum-fallback",
          },
        }
      );
    }
  } catch (error) {
    console.error(
      "Lesson generation failed:",
      sanitizeErrorMessageForLog(error)
    );

    return NextResponse.json(
      { error: "Failed to generate lesson." },
      { status: 500 }
    );
  }
}
