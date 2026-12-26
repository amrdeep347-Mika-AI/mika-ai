import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateAdaptiveQuiz } from "@/lib/ai/services/quizGenerator";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkDistributedRateLimit,
  checkGeminiProviderBudget,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { sanitizeErrorMessageForLog } from "@/lib/security/logSanitizer";
import {
  readJsonBodyWithLimit,
  sanitizePromptInput,
} from "@/lib/security/request";
import {
  isServerAssessmentTokenAlreadyConsumed,
  issueServerAssessmentToken,
  verifyServerAssessmentToken,
} from "@/lib/teaching/serverEvidenceAttestation";
import {
  evaluateDiagnosticReasoning,
  resolveAuthoritativeCorrectness,
} from "@/lib/teaching/diagnosticReasoning";
import {
  loadTrustedStudentTopicEvidence,
  recordServerVerifiedAssessmentOutcome,
} from "@/lib/teaching/trustedStudentEvidence";
import { computeMasteryAuditFromVerifiedStats } from "@/lib/teaching/understandingVerificationEngine";

const MAX_QUIZ_BODY_BYTES = 24 * 1024;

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

const quizGradeSubmissionSchema = z
  .object({
    question: z.string().trim().min(1).max(500),
    expectedAnswer: z.string().trim().min(1).max(300),
    studentAnswer: z.string().trim().min(1).max(300),
    studentReasoning: z.string().trim().max(500).optional(),
    confidence: z.enum(["unsure", "somewhat", "confident"]).optional(),
    assessmentToken: z.string().trim().min(16).max(1200),
  })
  .strict();

const quizGradeRequestSchema = z
  .object({
    classNumber: z.number().int().min(1).max(12),
    subject: z.string().trim().min(1).max(120),
    subjectSlug: z.string().trim().min(1).max(120),
    chapter: z.string().trim().min(1).max(200),
    chapterSlug: z.string().trim().min(1).max(160),
    topic: z.string().trim().min(1).max(200),
    topicSlug: z.string().trim().min(1).max(160),
    language: z.enum(["English", "Hindi", "Hinglish"]).default("English"),
    submissions: z.array(quizGradeSubmissionSchema).min(1).max(8),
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

    const rate = await checkDistributedRateLimit(`quiz:user:${user.id}`, {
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
      sanitizeErrorMessageForLog(error)
    );
    return NextResponse.json(
      { error: "Unable to generate quiz right now." },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/quiz — Authoritative Server-Side Quiz Assessment Grading & Evidence
 * Persistence (AUDIT-03).
 *
 * Accepts classroom quiz submissions carrying server-issued `assessmentToken`s,
 * cryptographically validates ownership, curriculum scope, expiration, and
 * single-use idempotency, grades authoritatively using Wave 5.1/W5-05 diagnostic
 * rules, persists HMAC-signed `server_verified` outcomes, and mints a fresh
 * single-use `followUpToken` for follow-up reasoning verification in Ask Mika.
 */
export async function PUT(request: NextRequest) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const rate = await checkDistributedRateLimit(`quiz-grade:user:${user.id}`, {
      limit: 30,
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

    const parsed = quizGradeRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid quiz grading payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const trustedEvidence = await loadTrustedStudentTopicEvidence({
      supabase,
      userId: user.id,
      classNumber: data.classNumber,
      subjectSlug: data.subjectSlug,
      subjectName: data.subject,
      chapterSlug: data.chapterSlug,
      topicSlug: data.topicSlug,
      topicName: data.topic,
    });

    const results: Array<{
      index: number;
      isCorrect: boolean;
      misconceptionState: string;
      recorded: boolean;
      deduplicated: boolean;
      tokenValid: boolean;
      tokenExpired: boolean;
      reason: string;
      followUpToken: string | null;
      diagnosticQuestion: string | null;
    }> = [];

    let correctCount = 0;
    let verifiedPersistedCount = 0;
    let hasUnresolvedMiss = trustedEvidence.trustedPriorMissCount > 0;

    for (let idx = 0; idx < data.submissions.length; idx++) {
      const sub = data.submissions[idx];
      const safeQuestion = sanitizePromptInput(sub.question);
      const safeExpected = sanitizePromptInput(sub.expectedAnswer);
      const safeStudentAnswer = sanitizePromptInput(sub.studentAnswer);
      const safeReasoning = sub.studentReasoning
        ? sanitizePromptInput(sub.studentReasoning)
        : undefined;

      // Detect expired token or idempotent duplicate retry vs tampering
      let tokenExpired = false;
      let alreadyConsumedRetry = false;
      const preCheck = verifyServerAssessmentToken({
        token: sub.assessmentToken,
        studentId: user.id,
        classNumber: data.classNumber,
        subjectSlug: data.subjectSlug,
        chapterSlug: data.chapterSlug,
        topicSlug: data.topicSlug,
        question: safeQuestion,
        expectedAnswer: safeExpected,
        consume: false,
      });

      if (!preCheck) {
        alreadyConsumedRetry = isServerAssessmentTokenAlreadyConsumed({
          token: sub.assessmentToken,
          studentId: user.id,
          classNumber: data.classNumber,
          subjectSlug: data.subjectSlug,
          chapterSlug: data.chapterSlug,
          topicSlug: data.topicSlug,
          question: safeQuestion,
          expectedAnswer: safeExpected,
        });
        if (!alreadyConsumedRetry) {
          // Check if token was merely expired (non-consuming structural check only)
          const parts = sub.assessmentToken.split(".");
          if (parts.length === 2) {
            try {
              const rawObj = JSON.parse(
                Buffer.from(parts[0], "base64url").toString("utf8")
              ) as { exp?: unknown; studentId?: unknown };
              if (
                typeof rawObj.exp === "number" &&
                Date.now() > rawObj.exp &&
                rawObj.studentId === user.id
              ) {
                tokenExpired = true;
              }
            } catch {
              // ignore
            }
          }
        }
      }

      const authoritative = resolveAuthoritativeCorrectness({
        question: safeQuestion,
        studentAnswer: safeStudentAnswer,
        correctAnswer: safeExpected,
      });

      const diagnostic = evaluateDiagnosticReasoning({
        evaluation: {
          question: safeQuestion,
          studentAnswer: safeStudentAnswer,
          correctAnswer: safeExpected,
          studentReasoning: safeReasoning,
          confidence: sub.confidence,
        },
        language: data.language,
        topic: data.topic,
        subject: data.subject,
        trustedPriorMissCount: trustedEvidence.trustedPriorMissCount,
        trustedRecentAccuracyPct: trustedEvidence.trustedRecentAccuracyPct,
      });

      if (authoritative.isCorrect) {
        correctCount += 1;
      }

      const persistResult = await recordServerVerifiedAssessmentOutcome({
        supabase,
        userId: user.id,
        assessmentToken: sub.assessmentToken,
        classNumber: data.classNumber,
        subjectSlug: data.subjectSlug,
        chapterSlug: data.chapterSlug,
        topicSlug: data.topicSlug,
        question: safeQuestion,
        expectedAnswer: safeExpected,
        studentAnswer: safeStudentAnswer,
        studentReasoning: safeReasoning,
        isCorrect: authoritative.isCorrect,
        misconceptionState: diagnostic.misconceptionState,
        hadHighConfidenceMiss:
          !authoritative.isCorrect && sub.confidence === "confident",
        hadPriorUnresolvedMiss: hasUnresolvedMiss,
      });

      const deduplicated = alreadyConsumedRetry || persistResult.deduplicated;
      const tokenValid =
        alreadyConsumedRetry ||
        persistResult.reason !== "missing_or_invalid_assessment_token";
      if (persistResult.recorded) {
        verifiedPersistedCount += 1;
        if (!authoritative.isCorrect) {
          hasUnresolvedMiss = true;
        }
      }

      // Mint a fresh single-use follow-up token ONLY on first-time valid verified submission
      // (NEVER on replay/duplicate retry, expired token, or tampered token!)
      const followUpToken =
        tokenValid && !tokenExpired && !deduplicated && persistResult.recorded
          ? issueServerAssessmentToken({
              studentId: user.id,
              classNumber: data.classNumber,
              subjectSlug: data.subjectSlug,
              chapterSlug: data.chapterSlug,
              topicSlug: data.topicSlug,
              question: safeQuestion,
              expectedAnswer: safeExpected,
              itemId: `quiz-followup-${idx + 1}`,
            })
          : null;

      results.push({
        index: idx,
        isCorrect: authoritative.isCorrect,
        misconceptionState: diagnostic.misconceptionState,
        recorded: persistResult.recorded,
        deduplicated,
        tokenValid,
        tokenExpired,
        reason: deduplicated ? "duplicate_skipped" : persistResult.reason,
        followUpToken,
        diagnosticQuestion: diagnostic.diagnosticQuestion,
      });
    }

    // Recompute authoritative post-quiz topic mastery state strictly from verified DB rows
    const updatedEvidence = await loadTrustedStudentTopicEvidence({
      supabase,
      userId: user.id,
      classNumber: data.classNumber,
      subjectSlug: data.subjectSlug,
      subjectName: data.subject,
      chapterSlug: data.chapterSlug,
      topicSlug: data.topicSlug,
      topicName: data.topic,
    });
    const conceptKey = `${data.classNumber}:${data.subjectSlug}:${data.chapterSlug}:${data.topicSlug}`;
    const masteryAudit = computeMasteryAuditFromVerifiedStats({
      conceptKey,
      totalVerifiedAttempts: updatedEvidence.verifiedTopicAttemptsCount,
      totalVerifiedCorrectCount: updatedEvidence.verifiedTopicCorrectCount,
      distinctVerifiedQuestionHashesCount:
        updatedEvidence.verifiedCorrectQuestionHashes.length,
      distinctVerifiedSessionsCount:
        updatedEvidence.verifiedCorrectDistinctSessions,
      verifiedAccuracyPct: updatedEvidence.trustedRecentAccuracyPct,
      unresolvedVerifiedMistakesCount: updatedEvidence.trustedPriorMissCount,
      hasUnresolvedHighConfidenceMiss:
        updatedEvidence.unresolvedVerifiedHighConfidenceMiss,
      ignoredUnverifiedRowCount: updatedEvidence.ignoredUnverifiedCount,
    });

    return NextResponse.json({
      ok: true,
      score: correctCount,
      total: data.submissions.length,
      verifiedPersistedCount,
      results,
      masteryAudit,
    });
  } catch (error) {
    console.error(
      "Quiz grading API error:",
      sanitizeErrorMessageForLog(error)
    );
    return NextResponse.json(
      { error: "Unable to verify quiz right now." },
      { status: 500 }
    );
  }
}
