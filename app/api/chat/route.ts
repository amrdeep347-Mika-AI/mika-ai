import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredGeminiJson } from "@/lib/ai/provider";
import {
  buildAdaptiveTutorPrompt,
  buildDeterministicTutorFallback,
  getStrategyLabel,
  pickNextTeachingStrategy,
  type TeachingStrategy,
} from "@/lib/ai/adaptiveTutor";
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

export const maxDuration = 60;

const MAX_CHAT_BODY_BYTES = 24 * 1024;

const teachingStrategySchema = z.enum([
  "visual_analogy",
  "diagram_model",
  "real_life_story",
  "simpler_breakdown",
  "guided_check",
]);

const chatRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(1000),
    className: z.string().trim().min(1).max(60),
    subject: z.string().trim().min(1).max(120),
    chapter: z.string().trim().min(1).max(200),
    topic: z.string().trim().min(1).max(200),
    language: z.enum(["English", "Hindi", "Hinglish"]).optional(),
    demo: z.boolean().optional(),
    topicKey: z.string().trim().min(1).max(300).optional(),
    strategy: teachingStrategySchema.optional(),
    triedStrategies: z.array(teachingStrategySchema).max(10).optional(),
    history: z
      .array(
        z.object({
          role: z.enum(["student", "mika"]),
          text: z.string().max(1000),
        })
      )
      .max(10)
      .optional(),
    lessonContext: z
      .object({
        stepIndex: z.number().int().min(0).max(50).optional(),
        stepTitle: z.string().max(240).optional(),
        stepSpeech: z.string().max(1500).optional(),
        boardContent: z.string().max(1000).optional(),
        commonMistakes: z
          .array(
            z.object({
              mistake: z.string().max(300),
              whyItIsWrong: z.string().max(400),
              correctApproach: z.string().max(400),
            })
          )
          .max(4)
          .optional(),
      })
      .optional(),
    misconceptionContext: z
      .object({
        question: z.string().max(500),
        studentAnswer: z.string().max(300),
        correctAnswer: z.string().max(300),
        confidence: z.enum(["unsure", "somewhat", "confident"]).optional(),
      })
      .optional(),
  })
  .strict();

const chatResponseSchema = z.object({
  answer: z.string().min(1),
  drawing: z
    .object({
      type: z.enum([
        "square",
        "rectangle",
        "circle",
        "triangle",
        "star",
        "line",
        "none",
      ]),
    })
    .default({ type: "none" }),
  boardInstruction: z.string().default(""),
  animation: z.string().default("none"),
  continueLesson: z.boolean().default(true),
  microCheck: z
    .object({
      question: z.string().min(1).max(400),
      hint: z.string().max(300).default(""),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  let fallbackParams: {
    topic: string;
    subject: string;
    language: "English" | "Hindi" | "Hinglish";
    strategy: TeachingStrategy;
    lessonContext?: z.infer<typeof chatRequestSchema>["lessonContext"];
    misconceptionContext?: z.infer<typeof chatRequestSchema>["misconceptionContext"];
  } | null = null;

  try {
    const bodyResult = await readJsonBodyWithLimit(request, MAX_CHAT_BODY_BYTES);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = chatRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      // Preserve auth-first 401 when unauthenticated caller sends invalid/minimal payload
      const { user: preAuthUser } = await getAuthenticatedUser(request);
      if (!preAuthUser) {
        return NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }
      return NextResponse.json(
        { error: "Invalid chat request payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const { user } = await getAuthenticatedUser(request);

    if (user) {
      const rate = checkRateLimit(`chat:user:${user.id}`, {
        limit: 20,
        windowMs: 60_000,
      });
      if (!rate.allowed) {
        return rateLimitExceededResponse(rate);
      }
    } else {
      const demoSession = await readDemoSessionFromCookies();
      const requestedDemoKey = data.topicKey ?? "";
      const isAuthorizedDemo =
        Boolean(data.demo) &&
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
      const demoRate = checkRateLimit(`chat:demo:${ip}`, {
        limit: 8,
        windowMs: 15 * 60_000,
      });
      if (!demoRate.allowed) {
        return rateLimitExceededResponse(demoRate);
      }
    }

    const question = sanitizePromptInput(data.question);
    const className = sanitizePromptInput(data.className);
    const subject = sanitizePromptInput(data.subject);
    const chapter = sanitizePromptInput(data.chapter);
    const topic = sanitizePromptInput(data.topic);
    const language = data.language ?? "English";

    const sanitizedLessonContext = data.lessonContext
      ? {
          stepIndex: data.lessonContext.stepIndex,
          stepTitle: data.lessonContext.stepTitle
            ? sanitizePromptInput(data.lessonContext.stepTitle)
            : undefined,
          stepSpeech: data.lessonContext.stepSpeech
            ? sanitizePromptInput(data.lessonContext.stepSpeech)
            : undefined,
          boardContent: data.lessonContext.boardContent
            ? sanitizePromptInput(data.lessonContext.boardContent)
            : undefined,
          commonMistakes: data.lessonContext.commonMistakes?.map((m) => ({
            mistake: sanitizePromptInput(m.mistake),
            whyItIsWrong: sanitizePromptInput(m.whyItIsWrong),
            correctApproach: sanitizePromptInput(m.correctApproach),
          })),
        }
      : undefined;

    const sanitizedMisconception = data.misconceptionContext
      ? {
          question: sanitizePromptInput(data.misconceptionContext.question),
          studentAnswer: sanitizePromptInput(data.misconceptionContext.studentAnswer),
          correctAnswer: sanitizePromptInput(data.misconceptionContext.correctAnswer),
          confidence: data.misconceptionContext.confidence,
        }
      : undefined;

    const sanitizedHistory = data.history?.map((h) => ({
      role: h.role,
      text: sanitizePromptInput(h.text),
    }));

    const selectedStrategy = pickNextTeachingStrategy({
      requestedStrategy: data.strategy,
      triedStrategies: data.triedStrategies,
      question,
      hasMisconception: Boolean(sanitizedMisconception),
    });

    fallbackParams = {
      topic,
      subject,
      language,
      strategy: selectedStrategy,
      lessonContext: sanitizedLessonContext,
      misconceptionContext: sanitizedMisconception,
    };

    const prompt = buildAdaptiveTutorPrompt({
      className,
      subject,
      chapter,
      topic,
      question,
      language,
      strategy: selectedStrategy,
      triedStrategies: data.triedStrategies,
      lessonContext: sanitizedLessonContext,
      misconceptionContext: sanitizedMisconception,
      history: sanitizedHistory,
    });

    const validated = await generateStructuredGeminiJson({
      taskName: `chat:${language}`,
      prompt,
      schema: chatResponseSchema,
      temperature: 0.4,
      timeoutMs: 18_000,
      retries: 1,
    });

    return NextResponse.json({
      ...validated,
      strategyUsed: selectedStrategy,
      strategyLabel: getStrategyLabel(selectedStrategy, language),
    });
  } catch (error) {
    console.error(
      "Chat API error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    if (fallbackParams) {
      return NextResponse.json(
        buildDeterministicTutorFallback(fallbackParams),
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        answer: "Let's review this step slowly together!",
        drawing: { type: "none" },
        boardInstruction: "",
        animation: "none",
        continueLesson: true,
        strategyUsed: "simpler_breakdown" as TeachingStrategy,
        strategyLabel: getStrategyLabel("simpler_breakdown", "English"),
      },
      { status: 200 }
    );
  }
}
