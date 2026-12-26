import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredGeminiJson } from "@/lib/ai/provider";
import {
  buildAdaptiveTutorPrompt,
  getStrategyLabel,
  type TeachingStrategy,
} from "@/lib/ai/adaptiveTutor";
import { stripAccidentalPii } from "@/lib/coach/coachPrompt";
import { parseClassNumber } from "@/lib/teaching/teachingIntelligenceEngine";
import {
  resolveAuthoritativeCorrectness,
  toLegacyMisconceptionHint,
} from "@/lib/teaching/diagnosticReasoning";
import {
  loadTrustedStudentTopicEvidence,
  preVerifyServerAssessmentToken,
  recordServerVerifiedAssessmentOutcome,
} from "@/lib/teaching/trustedStudentEvidence";
import { computeMasteryAuditFromVerifiedStats } from "@/lib/teaching/understandingVerificationEngine";
import {
  buildServerVerifiedOutcomeMetadata,
  loadTrustedStrategyEffectiveness,
  recordServerVerifiedExplanationOutcome,
} from "@/lib/teaching/explanationEffectiveness";
import {
  buildAdaptiveDeterministicFallback,
  buildAdaptiveExplanationPlan,
  buildAdaptiveExplanationPromptBlock,
} from "@/lib/teaching/adaptiveExplanationEngine";
import { sanitizeOrReplaceMicroCheck } from "@/lib/teaching/guidedTeachingDialogue";
import {
  dialogueContextInputSchema,
  flexibleStrategyInputSchema,
  isVerifiedSimulationId,
  toCanonicalTeachingStrategy,
  type AdaptiveExplanationPlan,
} from "@/lib/teaching/adaptiveExplanationSchemas";
import {
  answerEvaluationInputSchema,
  type TeachingDecision,
} from "@/lib/teaching/schemas";
import type { MisconceptionDiagnosisResult } from "@/lib/teaching/misconceptionSchemas";
import {
  devicePerformanceInputSchema,
  type InteractiveDemoPlan,
} from "@/lib/teaching/interactiveTeachingSchemas";
import type { StudentUnderstandingReport } from "@/lib/teaching/verificationSchemas";
import {
  createEmptyTeacherMemorySnapshot,
  loadTeacherMemorySnapshot,
} from "@/lib/teaching/teacherMemoryEngine";
import type { TeacherMemorySnapshot } from "@/lib/teaching/teacherMemorySchemas";
import {
  buildTeachingCacheIdentity,
  getCachedTeachingResponse,
  recordTeachingCacheBypass,
  setCachedTeachingResponse,
  shouldBypassTeachingCache,
} from "@/lib/teaching/teachingCache";
import type { InteractiveSimulationId } from "@/lib/simulations/simulationCatalog";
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

export const maxDuration = 60;

const MAX_CHAT_BODY_BYTES = 32 * 1024;

const chatRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(1000),
    className: z.string().trim().min(1).max(60),
    classNumber: z.number().int().min(1).max(12).optional(),
    boardSlug: z.string().trim().min(1).max(40).optional(),
    subject: z.string().trim().min(1).max(120),
    subjectSlug: z.string().trim().min(1).max(120).optional(),
    chapter: z.string().trim().min(1).max(200),
    chapterSlug: z.string().trim().min(1).max(160).optional(),
    topic: z.string().trim().min(1).max(200),
    learningObjective: z.string().trim().max(320).optional(),
    language: z.enum(["English", "Hindi", "Hinglish"]).optional(),
    demo: z.boolean().optional(),
    topicKey: z.string().trim().min(1).max(300).optional(),
    strategy: flexibleStrategyInputSchema.optional(),
    triedStrategies: z.array(flexibleStrategyInputSchema).max(14).optional(),
    failedStrategies: z.array(flexibleStrategyInputSchema).max(14).optional(),
    preferredStrategies: z.array(flexibleStrategyInputSchema).max(11).optional(),
    prerequisiteHints: z.array(z.string().max(240)).max(5).optional(),
    masteryState: z
      .enum([
        "attempted",
        "completed_unverified",
        "demonstrated_understanding",
        "mastered",
      ])
      .optional(),
    previousAttemptsCount: z.number().int().min(0).max(100).optional(),
    recentMistakesCount: z.number().int().min(0).max(100).optional(),
    recentAccuracyPct: z.number().min(0).max(100).optional(),
    activeSimulationId: z.string().trim().max(80).optional(),
    devicePerformance: devicePerformanceInputSchema.optional(),
    dialogueContext: dialogueContextInputSchema.optional(),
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
        studentReasoning: z.string().max(500).optional(),
        confidence: z.enum(["unsure", "somewhat", "confident"]).optional(),
        timesMissed: z.number().int().min(0).max(20).optional(),
        isCorrect: z.boolean().optional(),
        assessmentToken: z.string().trim().min(16).max(1200).optional(),
        attemptId: z.string().trim().min(1).max(120).optional(),
      })
      .optional(),
    answerEvaluation: answerEvaluationInputSchema.optional(),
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

function sanitizeStudentText(text: string): string {
  return stripAccidentalPii(sanitizePromptInput(text));
}

export async function POST(request: NextRequest) {
  let fallbackParams: {
    topic: string;
    subject: string;
    language: "English" | "Hindi" | "Hinglish";
    decision: TeachingDecision;
    adaptivePlan: AdaptiveExplanationPlan;
    misconceptionDiagnosis: MisconceptionDiagnosisResult;
    interactiveDemoPlan: InteractiveDemoPlan;
    verificationReport: StudentUnderstandingReport;
    teacherMemorySnapshot: TeacherMemorySnapshot;
    lessonContext?: z.infer<typeof chatRequestSchema>["lessonContext"];
    misconceptionContext?: z.infer<typeof chatRequestSchema>["misconceptionContext"];
    misconceptionDiagnostic?: ReturnType<typeof toLegacyMisconceptionHint> | null;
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
    const { user, supabase } = await getAuthenticatedUser(request);
    let accountScope = "";

    if (user) {
      accountScope = `user:${user.id}`;
      const rate = await checkDistributedRateLimit(`chat:user:${user.id}`, {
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
      accountScope = `demo:${ip}:${demoSession!.iat}:${requestedDemoKey}`;
      const demoRate = await checkDistributedRateLimit(`chat:demo:${ip}`, {
        limit: 8,
        windowMs: 15 * 60_000,
      });
      if (!demoRate.allowed) {
        return rateLimitExceededResponse(demoRate);
      }
    }

    const question = sanitizeStudentText(data.question);
    const className = sanitizePromptInput(data.className);
    const subject = sanitizePromptInput(data.subject);
    const chapter = sanitizePromptInput(data.chapter);
    const topic = sanitizePromptInput(data.topic);
    const learningObjective = data.learningObjective
      ? sanitizePromptInput(data.learningObjective)
      : undefined;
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

    const rawEval = data.answerEvaluation ?? data.misconceptionContext;
    const sanitizedAnswerEvaluation = rawEval
      ? {
          question: sanitizeStudentText(rawEval.question),
          studentAnswer: sanitizeStudentText(rawEval.studentAnswer),
          correctAnswer: sanitizeStudentText(rawEval.correctAnswer),
          isCorrect: rawEval.isCorrect,
          studentReasoning: rawEval.studentReasoning
            ? sanitizeStudentText(rawEval.studentReasoning)
            : undefined,
          confidence: rawEval.confidence,
          timesMissed: rawEval.timesMissed,
          assessmentToken: rawEval.assessmentToken,
          attemptId: rawEval.attemptId,
        }
      : null;

    const sanitizedHistory = data.history?.map((h) => ({
      role: h.role,
      text: sanitizeStudentText(h.text),
    }));

    const sanitizedPrereqs = data.prerequisiteHints?.map(sanitizePromptInput);
    const sanitizedDialogueContext = data.dialogueContext
      ? {
          ...data.dialogueContext,
          preservedReasoning: data.dialogueContext.preservedReasoning
            ? sanitizeStudentText(data.dialogueContext.preservedReasoning)
            : undefined,
        }
      : undefined;

    const canonicalRequestedStrategy = data.strategy
      ? toCanonicalTeachingStrategy(data.strategy)
      : null;
    const canonicalTriedStrategies = data.triedStrategies?.map(
      toCanonicalTeachingStrategy
    );
    const canonicalFailedStrategies = data.failedStrategies?.map(
      toCanonicalTeachingStrategy
    );
    const canonicalPreferredStrategies = data.preferredStrategies?.map(
      toCanonicalTeachingStrategy
    );
    const verifiedActiveSimId = isVerifiedSimulationId(data.activeSimulationId)
      ? data.activeSimulationId
      : null;

    // 1. Load trusted server-side student history & strategy effectiveness in parallel (W5-06 + W5.2 Module E)
    //    Client-supplied timesMissed / recentMistakesCount / isCorrect / ratings NEVER override server truth.
    const resolvedClassNumber = parseClassNumber(className, data.classNumber);
    const resolvedTopicSlug =
      data.topicKey?.split(":").pop() ||
      topic.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const [trustedEvidence, effectivenessProfile, loadedTeacherMemory] = user
      ? await Promise.all([
          loadTrustedStudentTopicEvidence({
            supabase,
            userId: user.id,
            classNumber: resolvedClassNumber,
            subjectSlug: data.subjectSlug,
            subjectName: subject,
            chapterSlug: data.chapterSlug,
            topicSlug: resolvedTopicSlug,
            topicName: topic,
          }),
          loadTrustedStrategyEffectiveness({
            supabase,
            userId: user.id,
            subjectSlug: data.subjectSlug,
            subjectName: subject,
            chapterSlug: data.chapterSlug,
            topicSlug: resolvedTopicSlug,
          }),
          loadTeacherMemorySnapshot({
            supabase,
            userId: user.id,
          }),
        ])
      : [
          {
            available: false,
            trustedPriorMissCount: 0,
            trustedDistinctMissSessions: 0,
            trustedRecentAccuracyPct: null,
            ignoredUnverifiedCount: 0,
            verifiedCorrectQuestionHashes: [] as string[],
            verifiedCorrectDistinctSessions: 0,
            unresolvedVerifiedHighConfidenceMiss: false,
            verifiedTopicAttemptsCount: 0,
            verifiedTopicCorrectCount: 0,
            source: "none" as const,
          },
          {
            available: false,
            trustedSource: "none" as const,
            byStrategy: {},
            topVerifiedStrategies: [],
            totalVerifiedRecoveries: 0,
            totalStrategyChanges: 0,
            ignoredUnverifiedSignalsCount: 0,
          },
          createEmptyTeacherMemorySnapshot(),
        ];

    // 1B. AUDIT-04 & AUDIT-07:
    //     - Pre-verify `assessmentToken` BEFORE running `buildAdaptiveExplanationPlan()` so
    //       tokenless/replayed/invalid client evaluations NEVER promote same-turn verified
    //       mastery or clear unresolved verified misses.
    //     - Derive `authoritativeMasteryState` STRICTLY from server-verified DB evidence
    //       (NEVER trust client-supplied `data.masteryState`).
    const preVerifiedToken =
      user && sanitizedAnswerEvaluation
        ? await preVerifyServerAssessmentToken({
            supabase,
            userId: user.id,
            assessmentToken: sanitizedAnswerEvaluation.assessmentToken,
            classNumber: resolvedClassNumber,
            subjectSlug: data.subjectSlug ?? subject,
            chapterSlug: data.chapterSlug ?? chapter,
            topicSlug: resolvedTopicSlug,
            question: sanitizedAnswerEvaluation.question,
            expectedAnswer: sanitizedAnswerEvaluation.correctAnswer,
          })
        : { valid: false, alreadyConsumed: false, tokenId: null };

    const authoritativeMasteryState =
      user && trustedEvidence.available && trustedEvidence.verifiedTopicAttemptsCount > 0
        ? computeMasteryAuditFromVerifiedStats({
            conceptKey: `${resolvedClassNumber}:${data.subjectSlug ?? subject}:${data.chapterSlug ?? chapter}:${resolvedTopicSlug}`,
            totalVerifiedAttempts: trustedEvidence.verifiedTopicAttemptsCount,
            totalVerifiedCorrectCount: trustedEvidence.verifiedTopicCorrectCount,
            distinctVerifiedQuestionHashesCount:
              trustedEvidence.verifiedCorrectQuestionHashes.length,
            distinctVerifiedSessionsCount:
              trustedEvidence.verifiedCorrectDistinctSessions,
            verifiedAccuracyPct: trustedEvidence.trustedRecentAccuracyPct,
            unresolvedVerifiedMistakesCount: trustedEvidence.trustedPriorMissCount,
            hasUnresolvedHighConfidenceMiss:
              trustedEvidence.unresolvedVerifiedHighConfidenceMiss,
          }).verifiedMasteryState
        : null;

    // 2. Run Wave 5.1–5.6 Teaching Stack (Diagnostic + Adaptive + Misconception + Interactive + Verification + Memory)
    const {
      decision: teachingDecision,
      diagnostic,
      adaptivePlan,
      misconceptionDiagnosis,
      interactiveDemoPlan,
      verificationReport,
      teacherMemorySnapshot,
    } = buildAdaptiveExplanationPlan({
      className,
      classNumber: resolvedClassNumber,
      boardSlug: data.boardSlug,
      subject,
      subjectSlug: data.subjectSlug,
      chapter,
      chapterSlug: data.chapterSlug,
      topic,
      learningObjective,
      question,
      language,
      masteryState: authoritativeMasteryState,
      previousAttemptsCount: data.previousAttemptsCount,
      recentAccuracyPct: trustedEvidence.trustedRecentAccuracyPct,
      recentMistakesCount: trustedEvidence.trustedPriorMissCount,
      trustedPriorMissCount: trustedEvidence.trustedPriorMissCount,
      trustedDistinctMissSessions: trustedEvidence.trustedDistinctMissSessions,
      trustedRecentAccuracyPct: trustedEvidence.trustedRecentAccuracyPct,
      trustedEvidenceAvailable: trustedEvidence.available,
      ignoredUnverifiedEventsCount: trustedEvidence.ignoredUnverifiedCount,
      trustedVerifiedCorrectQuestionHashes:
        trustedEvidence.verifiedCorrectQuestionHashes,
      trustedVerifiedCorrectSessions:
        trustedEvidence.verifiedCorrectDistinctSessions,
      trustedTotalVerifiedAttempts: trustedEvidence.verifiedTopicAttemptsCount,
      trustedTotalVerifiedCorrect: trustedEvidence.verifiedTopicCorrectCount,
      trustedUnresolvedHighConfidenceMiss:
        trustedEvidence.unresolvedVerifiedHighConfidenceMiss,
      requestedStrategy: canonicalRequestedStrategy,
      requestedAdaptiveStrategy: data.strategy ?? null,
      triedStrategies: canonicalTriedStrategies,
      failedStrategies: canonicalFailedStrategies,
      preferredStrategies: canonicalPreferredStrategies,
      prerequisiteHints: sanitizedPrereqs,
      commonMistakes: sanitizedLessonContext?.commonMistakes?.map((m, idx) => ({
        id: `cm-${idx}`,
        ...m,
      })),
      lessonContext: sanitizedLessonContext,
      answerEvaluation: sanitizedAnswerEvaluation,
      activeSimulationId: verifiedActiveSimId as InteractiveSimulationId | null,
      rawRequestedSimulationId: data.activeSimulationId ?? null,
      effectivenessProfile,
      dialogueContext: sanitizedDialogueContext ?? null,
      devicePerformance: data.devicePerformance ?? null,
      teacherMemorySnapshot: loadedTeacherMemory,
      assessmentTokenVerified: sanitizedAnswerEvaluation
        ? preVerifiedToken.valid
        : undefined,
    });

    const selectedStrategy: TeachingStrategy = teachingDecision.selectedStrategy;
    const legacyMisconceptionDiagnostic = diagnostic
      ? toLegacyMisconceptionHint(diagnostic)
      : null;

    // 2B. Server-authoritative assessment evidence persistence (W5-06)
    //     Persists ONLY when authenticated + valid server-issued `assessmentToken`
    //     verifying question, expected answer, and curriculum context (NEVER for demo,
    //     NEVER from unverified client telemetry).
    if (user && diagnostic && sanitizedAnswerEvaluation) {
      const authoritativeIsCorrect = resolveAuthoritativeCorrectness(
        sanitizedAnswerEvaluation
      ).isCorrect;
      const assessmentPersistResult = await recordServerVerifiedAssessmentOutcome({
        supabase,
        userId: user.id,
        assessmentToken: sanitizedAnswerEvaluation.assessmentToken,
        classNumber: resolvedClassNumber,
        subjectSlug: data.subjectSlug ?? subject,
        chapterSlug: data.chapterSlug ?? chapter,
        topicSlug: resolvedTopicSlug,
        question: sanitizedAnswerEvaluation.question,
        expectedAnswer: sanitizedAnswerEvaluation.correctAnswer,
        studentAnswer: sanitizedAnswerEvaluation.studentAnswer,
        studentReasoning: sanitizedAnswerEvaluation.studentReasoning,
        attemptId: sanitizedAnswerEvaluation.attemptId,
        isCorrect: authoritativeIsCorrect,
        misconceptionState: teachingDecision.misconceptionState,
        hadHighConfidenceMiss:
          !authoritativeIsCorrect &&
          sanitizedAnswerEvaluation.confidence === "confident",
        hadPriorUnresolvedMiss: trustedEvidence.trustedPriorMissCount > 0,
      });

      // Wave 5.2 Module E: cryptographically signed strategy outcome tracking (RLS-scoped)
      // Persist ONLY for a freshly consumed single-use server assessment token (NEVER
      // on replayed/duplicate tokens, tokenless submissions, or failed writes).
      const isFreshVerifiedTokenOutcome =
        Boolean(assessmentPersistResult.tokenId) &&
        (assessmentPersistResult.reason === "recorded" ||
          assessmentPersistResult.reason === "unverified_correct_skipped");

      if (isFreshVerifiedTokenOutcome) {
        const preState =
          trustedEvidence.trustedPriorMissCount >= 2
            ? "likely_misconception"
            : trustedEvidence.trustedPriorMissCount >= 1
              ? "insufficient_evidence"
              : sanitizedDialogueContext?.currentStage === "switch_strategy_on_stall"
                ? "likely_misconception"
                : "insufficient_evidence";
        const outcomeMeta = buildServerVerifiedOutcomeMetadata({
          preMisconceptionState: preState,
          postMisconceptionState: teachingDecision.misconceptionState,
          strategyUsed: adaptivePlan.strategySelection.selectedAdaptiveStrategy,
          previousStrategy: adaptivePlan.strategySelection.previousStrategy,
          attemptNumber: adaptivePlan.dialoguePlan.dialogueTurnNumber,
          trustedPriorMissCount: trustedEvidence.trustedPriorMissCount,
        });
        await recordServerVerifiedExplanationOutcome({
          supabase,
          userId: user.id,
          classNumber: resolvedClassNumber,
          subjectSlug: data.subjectSlug ?? subject,
          chapterSlug: data.chapterSlug ?? chapter,
          topicSlug: resolvedTopicSlug,
          metadata: outcomeMeta,
          tokenId: assessmentPersistResult.tokenId,
        });
      }
    }

    fallbackParams = {
      topic,
      subject,
      language,
      decision: teachingDecision,
      adaptivePlan,
      misconceptionDiagnosis,
      interactiveDemoPlan,
      verificationReport,
      teacherMemorySnapshot,
      lessonContext: sanitizedLessonContext,
      misconceptionContext: sanitizedAnswerEvaluation ?? undefined,
      misconceptionDiagnostic: legacyMisconceptionDiagnostic,
    };

    // 3. Evaluate cache eligibility & complete canonical SHA-256 identity (W5-01, W5-04, W5.2–5.5)
    const bypassCache = shouldBypassTeachingCache({
      answerEvaluation: sanitizedAnswerEvaluation,
      failedStrategies: canonicalFailedStrategies,
      decision: teachingDecision,
      adaptivePlan,
      dialogueContext: sanitizedDialogueContext ?? null,
      misconceptionDiagnosis,
      verificationReport,
    });

    const cacheIdentity = bypassCache
      ? null
      : buildTeachingCacheIdentity({
          accountScope,
          input: {
            className,
            classNumber: data.classNumber ?? null,
            boardSlug: data.boardSlug ?? null,
            subject,
            subjectSlug: data.subjectSlug ?? null,
            chapter,
            chapterSlug: data.chapterSlug ?? null,
            topic,
            learningObjective: learningObjective ?? null,
            language,
            question,
            requestedStrategy: canonicalRequestedStrategy,
            triedStrategies: canonicalTriedStrategies,
            failedStrategies: canonicalFailedStrategies,
            preferredStrategies: canonicalPreferredStrategies,
            masteryState: authoritativeMasteryState,
            previousAttemptsCount: data.previousAttemptsCount ?? null,
            recentAccuracyPct: trustedEvidence.trustedRecentAccuracyPct,
            recentMistakesCount: trustedEvidence.trustedPriorMissCount,
            prerequisiteHints: sanitizedPrereqs,
            activeSimulationId: verifiedActiveSimId,
            dialogueContext: sanitizedDialogueContext ?? null,
            lessonContext: sanitizedLessonContext ?? null,
            answerEvaluation: sanitizedAnswerEvaluation,
            history: sanitizedHistory,
          },
          decision: teachingDecision,
          adaptivePlan,
          misconceptionDiagnosis,
          interactiveDemoPlan,
          verificationReport,
          teacherMemorySnapshot,
        });

    if (bypassCache) {
      recordTeachingCacheBypass();
    } else if (cacheIdentity) {
      const cachedPayload =
        getCachedTeachingResponse<Record<string, unknown>>(cacheIdentity);
      if (cachedPayload) {
        return NextResponse.json({
          ...cachedPayload,
          responseSource: "cache",
        });
      }
    }

    // 4. Shared distributed Gemini provider budget check before live LLM synthesis (AUDIT-10)
    const budget = await checkGeminiProviderBudget({
      userId: user?.id ?? null,
      ip: user ? null : getClientIp(request),
    });
    if (!budget.allowed) {
      return rateLimitExceededResponse(budget);
    }

    // Synthesize tailored explanation via existing Gemini server provider
    const adaptivePromptBlock = buildAdaptiveExplanationPromptBlock(
      adaptivePlan,
      misconceptionDiagnosis,
      interactiveDemoPlan,
      verificationReport,
      teacherMemorySnapshot
    );
    const prompt = buildAdaptiveTutorPrompt({
      className,
      subject,
      chapter,
      topic,
      question,
      language,
      strategy: selectedStrategy,
      triedStrategies: [
        ...(canonicalTriedStrategies ?? []),
        ...(canonicalFailedStrategies ?? []),
      ],
      lessonContext: sanitizedLessonContext,
      misconceptionContext: sanitizedAnswerEvaluation ?? undefined,
      misconceptionDiagnostic: legacyMisconceptionDiagnostic,
      teachingDecision,
      adaptiveExplanationPlan: adaptivePlan,
      adaptivePromptBlock,
      prerequisiteHints: sanitizedPrereqs,
      history: sanitizedHistory,
    });

    const validated = await generateStructuredGeminiJson({
      taskName: `chat:${language}:${selectedStrategy}`,
      prompt,
      schema: chatResponseSchema,
      temperature: 0.35,
      timeoutMs: 16_000,
      totalBudgetMs: 26_000,
      retries: 1,
    });

    // Enforce non-generic meaningful micro-check (never "Do you understand?"), and omit confusion checks when already verified
    const finalMicroCheck =
      teachingDecision.misconceptionState === "demonstrated_understanding"
        ? validated.microCheck?.question
          ? {
              question: sanitizeOrReplaceMicroCheck({
                candidateQuestion: validated.microCheck.question,
                fallbackQuestion: null,
                topic,
                strategy: adaptivePlan.strategySelection.selectedAdaptiveStrategy,
                language,
                preservedFormulas: teachingDecision.preservedFormulas,
              }),
              hint: validated.microCheck.hint ?? "",
            }
          : undefined
        : {
            question: sanitizeOrReplaceMicroCheck({
              candidateQuestion: validated.microCheck?.question,
              fallbackQuestion:
                adaptivePlan.dialoguePlan.meaningfulQuestion ??
                teachingDecision.diagnosticQuestion,
              topic,
              strategy: adaptivePlan.strategySelection.selectedAdaptiveStrategy,
              language,
              preservedFormulas: teachingDecision.preservedFormulas,
            }),
            hint:
              validated.microCheck?.hint ||
              adaptivePlan.dialoguePlan.targetedHint ||
              "",
          };

    const responseBody = {
      ...validated,
      microCheck: finalMicroCheck,
      strategyUsed: selectedStrategy,
      adaptiveStrategyUsed: adaptivePlan.strategySelection.selectedAdaptiveStrategy,
      strategyLabel: getStrategyLabel(selectedStrategy, language),
      teachingDecision,
      adaptiveExplanationPlan: adaptivePlan,
      misconceptionDiagnosis,
      interactiveDemoPlan,
      verificationReport,
      teacherMemorySnapshot,
      misconceptionAnalysis: legacyMisconceptionDiagnostic
        ? {
            classification: legacyMisconceptionDiagnostic.classification,
            evidenceConfidence: legacyMisconceptionDiagnostic.evidenceConfidence,
            likelyGap: legacyMisconceptionDiagnostic.likelyGap,
            shouldAskDiagnosticQuestion:
              legacyMisconceptionDiagnostic.shouldAskDiagnosticQuestion,
            diagnosticPrompt: legacyMisconceptionDiagnostic.diagnosticPrompt,
          }
        : undefined,
    };

    if (cacheIdentity) {
      setCachedTeachingResponse(cacheIdentity, responseBody);
    }

    return NextResponse.json({
      ...responseBody,
      responseSource: "gemini",
    });
  } catch (error) {
    console.error(
      "Chat API error:",
      sanitizeErrorMessageForLog(error)
    );

    if (fallbackParams) {
      const fb = buildAdaptiveDeterministicFallback(fallbackParams);
      const diag = fallbackParams.misconceptionDiagnostic;
      return NextResponse.json(
        {
          ...fb,
          adaptiveStrategyUsed:
            fallbackParams.adaptivePlan.strategySelection.selectedAdaptiveStrategy,
          teachingDecision: fallbackParams.decision,
          adaptiveExplanationPlan: fallbackParams.adaptivePlan,
          misconceptionDiagnosis: fallbackParams.misconceptionDiagnosis,
          interactiveDemoPlan: fallbackParams.interactiveDemoPlan,
          verificationReport: fallbackParams.verificationReport,
          teacherMemorySnapshot: fallbackParams.teacherMemorySnapshot,
          responseSource: "deterministic_fallback",
          misconceptionAnalysis: diag
            ? {
                classification: diag.classification,
                evidenceConfidence: diag.evidenceConfidence,
                likelyGap: diag.likelyGap,
                shouldAskDiagnosticQuestion: diag.shouldAskDiagnosticQuestion,
                diagnosticPrompt: diag.diagnosticPrompt,
              }
            : undefined,
        },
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
        responseSource: "deterministic_fallback",
      },
      { status: 200 }
    );
  }
}
