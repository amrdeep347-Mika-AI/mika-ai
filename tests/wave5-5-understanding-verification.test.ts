import assert from "node:assert/strict";
import Module from "node:module";
import {
  buildVerificationPromptBlock,
  classifyQuestionVerificationLevel,
  evaluateVerifiedConceptMasteryFromRows,
} from "../src/lib/teaching/understandingVerificationEngine";
import {
  buildAdaptiveExplanationPlan,
  buildAdaptiveExplanationPromptBlock,
} from "../src/lib/teaching/adaptiveExplanationEngine";
import {
  buildSignedServerAssessmentRow,
  clearConsumedAssessmentTokensForTests,
} from "../src/lib/teaching/serverEvidenceAttestation";
import { isGenericEmptyCheckQuestion } from "../src/lib/teaching/guidedTeachingDialogue";
import { clearTeachingResponseCacheForTests } from "../src/lib/teaching/teachingCache";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import type { StudentUnderstandingReport } from "../src/lib/teaching/verificationSchemas";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();
  clearConsumedAssessmentTokensForTests();

  // ===========================================================================
  // 1. ALL 6 BLOOM / NCERT VERIFICATION LEVELS CLASSIFIED ACCURATELY
  // ===========================================================================
  assert.equal(classifyQuestionVerificationLevel("What is the SI unit of current?", 10), "recall");
  assert.equal(classifyQuestionVerificationLevel("Define photosynthesis.", 7), "recall");
  assert.equal(classifyQuestionVerificationLevel("State Ohm's law formula.", 10), "recall");
  assert.equal(classifyQuestionVerificationLevel("Why is 1/2 larger than 1/4?", 6), "basic_understanding");
  assert.equal(
    classifyQuestionVerificationLevel("Find current when V = 12 V and R = 4 Ω.", 10),
    "application"
  );
  assert.equal(
    classifyQuestionVerificationLevel("What happens to current if resistance doubles while voltage stays fixed?", 10),
    "analysis"
  );
  assert.equal(
    classifyQuestionVerificationLevel("Apply Newton's first law to a real-life spacecraft drifting in deep space.", 9),
    "transfer"
  );
  assert.equal(
    classifyQuestionVerificationLevel("Solve 3x - 5 = 16 and verify your answer by substituting back.", 8),
    "independent_problem_solving"
  );

  // ===========================================================================
  // 2. LEVEL 1 RECALL CANNOT EARN DEMONSTRATED UNDERSTANDING OR MASTERY
  // ===========================================================================
  const recallAttempt = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Check my answer",
    language: "English",
    answerEvaluation: {
      question: "What is the formula of Ohm's law?",
      studentAnswer: "V = I × R",
      correctAnswer: "V = I × R",
      studentReasoning: "V = I × R",
      confidence: "confident",
    },
  });
  assert.equal(recallAttempt.verificationReport.currentLevel, "recall");
  assert.equal(recallAttempt.verificationReport.masteryAudit.recallOnlyBlocked, true);
  assert.equal(
    recallAttempt.verificationReport.masteryAudit.verifiedMasteryState,
    "completed_unverified",
    "Level 1 recall alone MUST NEVER earn demonstrated_understanding or mastered"
  );
  assert.equal(recallAttempt.verificationReport.nextRecommendedLevel, "basic_understanding");
  assert.equal(recallAttempt.verificationReport.nextProbe.modality, "own_words_explanation");
  assert.equal(isGenericEmptyCheckQuestion(recallAttempt.verificationReport.nextProbe.prompt), false);

  // ===========================================================================
  // 3. ANTI-DUPLICATE-QUESTION & SPACED-SESSION MASTERY GUARD (W5-06 SIGNED ROWS)
  // ===========================================================================
  const STUDENT_A = "11111111-1111-4111-8111-111111111111";
  const STUDENT_B = "22222222-2222-4222-8222-222222222222";

  // Same exact question answered correctly twice across 2 different days!
  const dupQDay1 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V = 12 V and R = 4 Ω.",
    expectedAnswer: "3 A",
    studentAnswer: "3 A",
    tokenId: "1111111111111111aaaaaaaaaaaaaaaa",
    isCorrect: true,
    misconceptionState: "demonstrated_understanding",
    hadHighConfidenceMiss: false,
    occurredAt: "2026-12-20T09:00:00.000Z",
  })!;
  const dupQDay2 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V = 12 V and R = 4 Ω.", // EXACT SAME QUESTION HASH!
    expectedAnswer: "3 A",
    studentAnswer: "3 A",
    tokenId: "2222222222222222bbbbbbbbbbbbbbbb",
    isCorrect: true,
    misconceptionState: "demonstrated_understanding",
    hadHighConfidenceMiss: false,
    occurredAt: "2026-12-21T10:00:00.000Z",
  })!;

  const dupMasteryAudit = evaluateVerifiedConceptMasteryFromRows({
    rows: [dupQDay1, dupQDay2],
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
  });
  assert.equal(dupMasteryAudit.distinctVerifiedQuestionHashesCount, 1);
  assert.equal(dupMasteryAudit.duplicateQuestionBlocked, true);
  assert.equal(
    dupMasteryAudit.verifiedMasteryState,
    "demonstrated_understanding",
    "Repeating the exact same question hash across sessions MUST NOT award mastered"
  );
  assert.ok(
    dupMasteryAudit.promotionBlockers.some((b) =>
      b.toLowerCase().includes("same question")
    )
  );

  // Two DISTINCT questions answered in the SAME single session (2 minutes apart) -> NOT mastered yet!
  const freshQSameSession = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V = 18 V and R = 6 Ω.",
    expectedAnswer: "3 A",
    studentAnswer: "3 A",
    tokenId: "3333333333333333cccccccccccccccc",
    isCorrect: true,
    misconceptionState: "demonstrated_understanding",
    hadHighConfidenceMiss: false,
    occurredAt: "2026-12-20T09:02:00.000Z",
  })!;

  const sameSessionAudit = evaluateVerifiedConceptMasteryFromRows({
    rows: [dupQDay1, freshQSameSession],
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
  });
  assert.equal(sameSessionAudit.distinctVerifiedQuestionHashesCount, 2);
  assert.equal(sameSessionAudit.distinctVerifiedSessionsCount, 1);
  assert.equal(sameSessionAudit.duplicateQuestionBlocked, false);
  assert.equal(
    sameSessionAudit.verifiedMasteryState,
    "demonstrated_understanding",
    "Single-session answers MUST wait for spaced confirmation before earning mastered"
  );

  // Two DISTINCT questions answered across TWO DISTINCT spaced sessions (100% accuracy, 0 unresolved misses) -> MASTERED!
  const freshQDay2 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V = 18 V and R = 6 Ω.",
    expectedAnswer: "3 A",
    studentAnswer: "3 A",
    tokenId: "4444444444444444dddddddddddddddd",
    isCorrect: true,
    misconceptionState: "demonstrated_understanding",
    hadHighConfidenceMiss: false,
    occurredAt: "2026-12-22T09:00:00.000Z",
  })!;

  const earnedMasteryAudit = evaluateVerifiedConceptMasteryFromRows({
    rows: [dupQDay1, freshQDay2],
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
  });
  assert.equal(earnedMasteryAudit.distinctVerifiedQuestionHashesCount, 2);
  assert.equal(earnedMasteryAudit.distinctVerifiedSessionsCount, 2);
  assert.equal(earnedMasteryAudit.verifiedAccuracyPct, 100);
  assert.equal(earnedMasteryAudit.unresolvedVerifiedMistakesCount, 0);
  assert.equal(earnedMasteryAudit.verifiedMasteryState, "mastered");
  assert.equal(earnedMasteryAudit.promotionBlockers.length, 0);

  // ===========================================================================
  // 4. ZERO XP / COINS / CLICKS / STUDY-TIME / LENGTH / TELEMETRY INFLATION
  // ===========================================================================
  const fakeGamingAudit = evaluateVerifiedConceptMasteryFromRows({
    rows: [
      // Forged client telemetry quiz_attempt 10/10
      {
        student_id: STUDENT_A,
        client_event_id: "forged-quiz-100",
        concept_key: "10:science:electricity:ohm-s-law",
        class_number: 10,
        subject_slug: "science",
        chapter_slug: "electricity",
        topic_slug: "ohm-s-law",
        event_type: "quiz_attempt",
        score: 10,
        total_questions: 10,
        accuracy_pct: 100,
        had_high_confidence_miss: false,
        occurred_at: "2026-12-22T10:00:00.000Z",
        metadata: { evidenceOrigin: "client_telemetry" },
      },
      // Cross-student genuine signed row from Student B
      buildSignedServerAssessmentRow({
        studentId: STUDENT_B,
        classNumber: 10,
        subjectSlug: "science",
        chapterSlug: "electricity",
        topicSlug: "ohm-s-law",
        question: "Find current when V = 12 V and R = 4 Ω.",
        expectedAnswer: "3 A",
        studentAnswer: "3 A",
        tokenId: "5555555555555555eeeeeeeeeeeeeeee",
        isCorrect: true,
        misconceptionState: "demonstrated_understanding",
        hadHighConfidenceMiss: false,
        occurredAt: "2026-12-22T10:05:00.000Z",
      })!,
    ],
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    nonEvidenceSignals: {
      xp: 9500,
      coins: 500,
      lessonCompletedClick: true,
      studyDurationSeconds: 3600,
      answerLengthChars: 2400,
      clientClaimedMastered: true,
    },
  });
  assert.equal(fakeGamingAudit.verifiedMasteryState, "attempted");
  assert.equal(fakeGamingAudit.distinctVerifiedQuestionHashesCount, 0);
  assert.ok(
    fakeGamingAudit.nonEvidenceSignalsIgnored.length >= 6,
    "Must explicitly audit all ignored XP/coins/clicks/time/length/client-telemetry signals"
  );

  // ===========================================================================
  // 5. UNRESOLVED HIGH-CONFIDENCE MISS BLOCKS MASTERY EVEN WITH PRIOR PASSES
  // ===========================================================================
  const highConfMiss = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V = 20 V and R = 5 Ω.",
    expectedAnswer: "4 A",
    studentAnswer: "100 A",
    tokenId: "6666666666666666ffffffffffffffff",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: true,
    occurredAt: "2026-12-22T11:00:00.000Z",
  })!;

  const blockedByTrap = evaluateVerifiedConceptMasteryFromRows({
    rows: [dupQDay1, freshQDay2, highConfMiss],
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
  });
  assert.equal(blockedByTrap.hasUnresolvedHighConfidenceMiss, true);
  assert.equal(blockedByTrap.verifiedMasteryState, "completed_unverified");

  // ===========================================================================
  // 6. TRILINGUAL PROBES (EN / HI / HINGLISH) & PROGRESSIVE LEVEL ESCALATION
  // ===========================================================================
  for (const lang of ["English", "Hindi", "Hinglish"] as const) {
    const out = buildAdaptiveExplanationPlan({
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      question: "Check my working",
      language: lang,
      trustedVerifiedCorrectQuestionHashes: [dupQDay1.metadata.serverEvidence.questionHash],
      trustedVerifiedCorrectSessions: 2,
      trustedTotalVerifiedAttempts: 2,
      trustedTotalVerifiedCorrect: 2,
      trustedRecentAccuracyPct: 100,
      answerEvaluation: {
        question: "Find current when V = 12 V and R = 4 Ω.",
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        studentReasoning: "I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
      },
    });
    assert.equal(out.verificationReport.masteryAudit.duplicateQuestionBlocked, true);
    assert.equal(out.verificationReport.nextProbe.modality, "fresh_application_problem");
    assert.equal(out.verificationReport.nextProbe.isFreshContext, true);
    assert.equal(isGenericEmptyCheckQuestion(out.verificationReport.nextProbe.prompt), false);
    if (lang === "Hindi") {
      assert.ok(/[\u0900-\u097F]/.test(out.verificationReport.nextProbe.prompt));
    }
  }

  // Prompt block sanity check
  const promptWith55 = buildAdaptiveExplanationPromptBlock(
    recallAttempt.adaptivePlan,
    recallAttempt.misconceptionDiagnosis,
    recallAttempt.interactiveDemoPlan,
    recallAttempt.verificationReport
  );
  assert.ok(promptWith55.includes("Wave 5.5 Understanding Verification Contract"));
  assert.ok(
    buildVerificationPromptBlock(recallAttempt.verificationReport).includes("Level 1 recall")
  );

  // ===========================================================================
  // 7. LIVE /api/chat INTEGRATION FOR AUDITABLE `verificationReport`
  // ===========================================================================
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;
  let dbRows: ReadonlyArray<unknown> = [dupQDay1, dupQDay2];

  modProto._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: { id: STUDENT_A, email: "studentA@mikaai.test" },
          supabase: {
            from() {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        in() {
                          return {
                            order() {
                              return {
                                limit: async () => ({ data: dbRows, error: null }),
                              };
                            },
                          };
                        },
                      };
                    },
                  };
                },
              };
            },
          },
        }),
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => ({
          answer: "Great start — let's test Ohm's law on fresh values next!",
          drawing: { type: "none" },
          boardInstruction: "I = V / R",
          animation: "none",
          continueLesson: true,
          microCheck: {
            question: "Find current when V = 24 V and R = 8 Ω.",
            hint: "Divide voltage by resistance.",
          },
        }),
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const chatRoute = await import("../app/api/chat/route");

    // 7A. Duplicate question hashes -> blocked from mastered over live /api/chat
    const resDup = await chatRoute.POST(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Have I mastered Ohm's law?",
          className: "Class 10",
          classNumber: 10,
          subject: "Science",
          subjectSlug: "science",
          chapter: "Electricity",
          chapterSlug: "electricity",
          topic: "Ohm's Law",
          language: "English",
        }),
      }) as never
    );
    assert.equal(resDup.status, 200);
    const jsonDup = (await resDup.json()) as {
      verificationReport?: StudentUnderstandingReport;
    };
    assert.equal(jsonDup.verificationReport?.version, "5.5");
    assert.equal(jsonDup.verificationReport?.masteryAudit.duplicateQuestionBlocked, true);
    assert.equal(
      jsonDup.verificationReport?.masteryAudit.verifiedMasteryState,
      "demonstrated_understanding"
    );
    assert.ok(jsonDup.verificationReport?.evidenceAuditTrail.length);

    // 7B. Distinct spaced verified hashes -> mastered confirmed over live /api/chat
    dbRows = [dupQDay1, freshQDay2];
    const resMastered = await chatRoute.POST(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Check my mastery status on Ohm's law now",
          className: "Class 10",
          classNumber: 10,
          subject: "Science",
          subjectSlug: "science",
          chapter: "Electricity",
          chapterSlug: "electricity",
          topic: "Ohm's Law",
          language: "English",
        }),
      }) as never
    );
    assert.equal(resMastered.status, 200);
    const jsonMastered = (await resMastered.json()) as {
      verificationReport?: StudentUnderstandingReport;
    };
    assert.equal(jsonMastered.verificationReport?.masteryAudit.verifiedMasteryState, "mastered");
    assert.equal(jsonMastered.verificationReport?.masteryAudit.duplicateQuestionBlocked, false);
    assert.equal(jsonMastered.verificationReport?.understoodConcepts.length, 1);
    assert.equal(
      jsonMastered.verificationReport?.nextRecommendedLevel,
      "independent_problem_solving"
    );
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave5-5-understanding-verification.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-5-understanding-verification.test.ts", err);
  process.exit(1);
});
