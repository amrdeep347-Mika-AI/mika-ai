import assert from "node:assert/strict";
import Module from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import {
  buildTeachingCacheIdentity,
  clearTeachingResponseCacheForTests,
  getCachedTeachingResponse,
  getTeachingCacheStats,
  setCachedTeachingResponse,
  shouldBypassTeachingCache,
  type TeachingCacheKeyParams,
} from "../src/lib/teaching/teachingCache";
import { generateStructuredGeminiJson } from "../src/lib/ai/provider";
import { decideTeachingMove } from "../src/lib/teaching/teachingIntelligenceEngine";
import {
  buildSignedServerAssessmentRow,
  issueServerAssessmentToken,
} from "../src/lib/teaching/serverEvidenceAttestation";
import { FuturisticAskMika } from "../src/components/classroom/futuristic/FuturisticAskMika";
import { FuturisticQuizPanel } from "../src/components/classroom/futuristic/FuturisticQuizPanel";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();

  // =========================================================================
  // 1. W5-01 & W5-04 CACHE CORRECTNESS, FULL CANONICAL IDENTITY, COLLISION
  //    REJECTION, ACCOUNT ISOLATION & TTL EXPIRY
  // =========================================================================
  const { decision: baseDecision } = decideTeachingMove({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "Why is 1/2 larger than 1/4?",
    language: "English",
    masteryState: "attempted",
  });

  const makeCacheParams = (
    overrides: Partial<TeachingCacheKeyParams["input"]> = {},
    scope = "user:student-1",
    decisionOverride = baseDecision
  ): TeachingCacheKeyParams => ({
    accountScope: scope,
    input: {
      className: "Class 6",
      classNumber: 6,
      boardSlug: "cbse",
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Fractions",
      chapterSlug: "fractions",
      topic: "Comparing Fractions",
      learningObjective: "Compare unit fractions using equal parts",
      language: "English",
      question: "Why is 1/2 larger than 1/4?",
      requestedStrategy: null,
      triedStrategies: [],
      failedStrategies: [],
      preferredStrategies: ["visual_analogy"],
      masteryState: "attempted",
      previousAttemptsCount: 1,
      recentAccuracyPct: 75,
      recentMistakesCount: 0,
      prerequisiteHints: ["Class 5 Fractions: equal shares"],
      activeSimulationId: null,
      lessonContext: {
        stepIndex: 1,
        stepTitle: "Equal Parts",
        stepSpeech: "Divide one roti into equal pieces.",
        boardContent: "1/2 > 1/4",
        commonMistakes: [],
      },
      answerEvaluation: null,
      history: [
        {
          role: "student",
          text: "First I looked at the pizza diagram on the board and noticed it was split into equal slices with numerator one and denominator two.",
        },
      ],
      ...overrides,
    },
    decision: decisionOverride,
  });

  const idBase1 = buildTeachingCacheIdentity(makeCacheParams());
  const idBase2 = buildTeachingCacheIdentity(makeCacheParams());
  assert.equal(idBase1.key, idBase2.key);
  setCachedTeachingResponse(idBase1, { answer: "cached-base" }, 60_000, 1_000);
  assert.deepEqual(getCachedTeachingResponse(idBase2, 2_000), { answer: "cached-base" });

  assert.notEqual(buildTeachingCacheIdentity(makeCacheParams({ masteryState: "mastered" })).key, idBase1.key);
  assert.notEqual(buildTeachingCacheIdentity(makeCacheParams({ failedStrategies: ["visual_analogy"] })).key, idBase1.key);
  assert.notEqual(buildTeachingCacheIdentity(makeCacheParams({ prerequisiteHints: ["Class 4 Sharing"] })).key, idBase1.key);
  assert.notEqual(buildTeachingCacheIdentity(makeCacheParams({ activeSimulationId: "math-fractions" })).key, idBase1.key);

  const idEvalTrue = buildTeachingCacheIdentity(
    makeCacheParams({
      answerEvaluation: {
        question: "Which is larger: 1/2 or 1/4?",
        studentAnswer: "1/2",
        correctAnswer: "1/2",
        isCorrect: true,
        studentReasoning: "Equal shares",
        confidence: "confident",
        timesMissed: 0,
      },
    })
  );
  const idEvalFalse = buildTeachingCacheIdentity(
    makeCacheParams({
      answerEvaluation: {
        question: "Which is larger: 1/2 or 1/4?",
        studentAnswer: "1/2",
        correctAnswer: "1/2",
        isCorrect: false,
        studentReasoning: "Equal shares",
        confidence: "confident",
        timesMissed: 0,
      },
    })
  );
  assert.notEqual(idEvalTrue.key, idEvalFalse.key);

  const sharedPrefix =
    "First I looked at the pizza diagram on the board and noticed it was split into equal slices with numerator one and denominator ";
  assert.ok(sharedPrefix.length > 100);
  const idHistA = buildTeachingCacheIdentity(makeCacheParams({ history: [{ role: "student", text: `${sharedPrefix}two, so each piece is half.` }] }));
  const idHistB = buildTeachingCacheIdentity(makeCacheParams({ history: [{ role: "student", text: `${sharedPrefix}eight, so I got totally confused.` }] }));
  assert.notEqual(idHistA.key, idHistB.key);

  assert.equal(getCachedTeachingResponse(buildTeachingCacheIdentity(makeCacheParams({}, "user:student-2")), 2_000), null);
  assert.equal(getCachedTeachingResponse(buildTeachingCacheIdentity(makeCacheParams({}, "demo:127.0.0.1:1:fractions")), 2_000), null);
  assert.equal(getCachedTeachingResponse(idBase1, 62_000), null);

  setCachedTeachingResponse(idBase1, { answer: "payload-A" }, 60_000, 10_000);
  assert.equal(
    getCachedTeachingResponse(
      { key: idBase1.key, canonicalPayload: idEvalFalse.canonicalPayload },
      11_000
    ),
    null
  );
  assert.ok(getTeachingCacheStats().collisionRejects >= 1);
  assert.equal(shouldBypassTeachingCache({ answerEvaluation: null, failedStrategies: ["visual_analogy"], decision: baseDecision }), true);

  // =========================================================================
  // 2. Direct Provider Reliability: Malformed JSON & Timeout
  // =========================================================================
  const minimalSchema = z.object({ answer: z.string().min(1) });
  let malformedFailed = false;
  try {
    await generateStructuredGeminiJson({
      taskName: "wave5_malformed_test",
      prompt: "test",
      schema: minimalSchema,
      retries: 0,
      timeoutMs: 3_000,
      totalBudgetMs: 4_000,
      client: { models: { generateContent: async () => ({ text: "{ not-valid-json" }) } },
    });
  } catch {
    malformedFailed = true;
  }
  assert.equal(malformedFailed, true);

  let timeoutFailed = false;
  try {
    await generateStructuredGeminiJson({
      taskName: "wave5_timeout_test",
      prompt: "test",
      schema: minimalSchema,
      retries: 0,
      timeoutMs: 80,
      totalBudgetMs: 3_500,
      client: {
        models: {
          generateContent: async () =>
            new Promise((resolve) => {
              const t = setTimeout(() => resolve({ text: '{"answer":"too late"}' }), 5000);
              if (typeof t.unref === "function") t.unref();
            }),
        },
      },
    });
  } catch (err) {
    timeoutFailed = err instanceof Error && /timed out|exhausted/i.test(err.message);
  }
  assert.equal(timeoutFailed, true);

  // =========================================================================
  // 3. /api/chat ROUTE-LEVEL SECURITY, W5-05, W5-06 & MULTILINGUAL REGRESSION
  // =========================================================================
  clearTeachingResponseCacheForTests();
  clearRateLimitStoreForTests();

  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  let mockUser: { id: string; email: string } | null = null;
  let mockDemoTopics: string[] | null = null;
  let mockServerLearningEvents: Array<Record<string, unknown>> = [];
  let aiMode: "ok" | "malformed" | "timeout" | "service_error" = "ok";
  let geminiCallCount = 0;
  let lastPromptSentToGemini = "";

  const mockSupabase = {
    from: (table: string) => {
      if (table === "student_learning_events") {
        return {
          select: () => ({
            eq: (_col: string, uid: unknown) => ({
              in: () => ({
                order: () => ({
                  limit: async () => ({
                    data: mockServerLearningEvents.filter((e) => e.student_id === uid),
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "student_progress") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      return {};
    },
  };

  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({ user: mockUser, supabase: mockSupabase }),
      };
    }
    if (request === "@/lib/security/demoSession") {
      return {
        MAX_DEMO_TOPICS: 3,
        readDemoSessionFromCookies: async () =>
          mockDemoTopics
            ? { topics: mockDemoTopics, iat: 1700000000000, exp: Date.now() + 60_000 }
            : null,
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async (opts: { prompt: string }) => {
          geminiCallCount += 1;
          lastPromptSentToGemini = opts.prompt;
          if (aiMode === "malformed") throw new Error("Gemini[chat] failed schema validation.");
          if (aiMode === "timeout") throw new Error("Gemini[chat] timed out after 16000ms.");
          if (aiMode === "service_error") throw new Error("503 Service Unavailable");
          return {
            answer: `Tailored teacher reply #${geminiCallCount}.`,
            drawing: { type: "none" as const },
            boardInstruction: "Board step",
            animation: "none",
            continueLesson: true,
            microCheck: { question: "Check one step?", hint: "Use the rule." },
          };
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const { POST: chatPost } = await import("../app/api/chat/route");

    const postChat = async (body: Record<string, unknown>) => {
      const res = await chatPost(
        new Request("http://127.0.0.1/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }) as never
      );
      const json = (await res.json()) as {
        answer?: string;
        responseSource?: string;
        strategyUsed?: string;
        teachingDecision?: {
          misconceptionState: string;
          explanationComplexity: string;
          requiresDiagnosticQuestion: boolean;
          diagnosticQuestion: string | null;
          requiresPrerequisiteRevision: boolean;
          nextTeachingAction: string;
          preservedCorrectParts: string[];
          strategySwitchReason: string | null;
        };
      };
      return { status: res.status, json };
    };

    // Unauthenticated blocked with 401
    const unauth = await postChat({
      question: "Explain fractions",
      className: "Class 6",
      subject: "Mathematics",
      chapter: "Fractions",
      topic: "Comparing Fractions",
    });
    assert.equal(unauth.status, 401);

    // -----------------------------------------------------------------------
    // PRIORITY 3: ALL 10 REQUIRED W5-05 & W5-06 ROUTE SECURITY / INTEGRITY TESTS
    // -----------------------------------------------------------------------
    mockUser = { id: "student-w506-clean", email: "clean@example.com" };
    mockServerLearningEvents = [];
    aiMode = "ok";

    // Test 1: Correct answer (`3 A`) + malicious client `isCorrect: false` -> server treats as CORRECT!
    const t1 = await postChat({
      question: "Check my Ohm's law answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        isCorrect: false, // forged false claim!
        studentReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
      },
    });
    assert.equal(t1.status, 200);
    assert.equal(
      t1.json.teachingDecision?.misconceptionState,
      "demonstrated_understanding",
      "Route Test 1: Matching answer + valid working MUST stay demonstrated_understanding even if client claims isCorrect: false"
    );

    // Test 2: Incorrect answer (`1/4` vs `1/2`) + malicious client `isCorrect: true` -> server treats as INCORRECT!
    const t2 = await postChat({
      question: "Check my fraction answer",
      className: "Class 6",
      classNumber: 6,
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Fractions",
      chapterSlug: "fractions",
      topic: "Comparing Fractions",
      answerEvaluation: {
        question: "Which fraction is larger: 1/2 or 1/4?",
        studentAnswer: "1/4",
        correctAnswer: "1/2",
        isCorrect: true, // forged true claim!
        studentReasoning: "Cutting one roti into 2 equal parts makes bigger slices.",
        confidence: "confident",
      },
    });
    assert.equal(t2.status, 200);
    assert.equal(t2.json.teachingDecision?.misconceptionState, "insufficient_evidence");
    assert.equal(t2.json.teachingDecision?.requiresDiagnosticQuestion, true);

    // Test 3: One vague wrong answer + forged `timesMissed: 20` -> MUST stay insufficient_evidence!
    const t3 = await postChat({
      question: "Why did I miss this?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "48 A",
        correctAnswer: "3 A",
        isCorrect: false,
        studentReasoning: "I thought about it.",
        timesMissed: 20, // forged!
      },
    });
    assert.equal(t3.status, 200);
    assert.equal(
      t3.json.teachingDecision?.misconceptionState,
      "insufficient_evidence",
      "Route Test 3: Client timesMissed: 20 MUST NOT force likely_misconception"
    );

    // Test 4: One vague wrong answer + forged `recentMistakesCount: 100` -> MUST stay insufficient_evidence & no prereq trigger!
    const t4 = await postChat({
      question: "Why did I miss this?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      recentMistakesCount: 100, // forged!
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "48 A",
        correctAnswer: "3 A",
        studentReasoning: "I thought about it.",
      },
    });
    assert.equal(t4.status, 200);
    assert.equal(t4.json.teachingDecision?.misconceptionState, "insufficient_evidence");
    assert.equal(t4.json.teachingDecision?.requiresPrerequisiteRevision, false);

    // Test 5: One correct answer + forged historical failure counts (`timesMissed: 20`, `recentMistakesCount: 100`) -> clean demonstrated_understanding!
    const t5 = await postChat({
      question: "Check my answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      recentMistakesCount: 100,
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        studentReasoning: "I = V / R, so 12 / 4 = 3 A.",
        timesMissed: 20,
        confidence: "confident",
      },
    });
    assert.equal(t5.status, 200);
    assert.equal(t5.json.teachingDecision?.misconceptionState, "demonstrated_understanding");
    assert.equal(t5.json.teachingDecision?.requiresPrerequisiteRevision, false);

    // Test 6: Repeated genuine failures supported by cryptographically attested server `student_learning_events`!
    mockUser = { id: "student-w506-trusted", email: "trusted@example.com" };
    const signedMiss1 = buildSignedServerAssessmentRow({
      studentId: "student-w506-trusted",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      expectedAnswer: "3 A",
      studentAnswer: "48 A",
      attemptId: "verified-attempt-1",
      isCorrect: false,
      misconceptionState: "insufficient_evidence",
      hadHighConfidenceMiss: false,
      occurredAt: "2026-12-20T10:00:00.000Z",
    });
    const signedMiss2 = buildSignedServerAssessmentRow({
      studentId: "student-w506-trusted",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Using Ohm's law, find current when V=20 V and R=5 Ω.",
      expectedAnswer: "4 A",
      studentAnswer: "100 A",
      attemptId: "verified-attempt-2",
      isCorrect: false,
      misconceptionState: "insufficient_evidence",
      hadHighConfidenceMiss: false,
      occurredAt: "2026-12-21T08:00:00.000Z",
    });
    assert.ok(signedMiss1 && signedMiss2);
    mockServerLearningEvents = [
      signedMiss1 as unknown as Record<string, unknown>,
      signedMiss2 as unknown as Record<string, unknown>,
    ];
    const t6 = await postChat({
      question: "Why did I miss this again?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "48 A",
        correctAnswer: "3 A",
        studentReasoning: "I thought about it.",
      },
    });
    assert.equal(t6.status, 200);
    assert.equal(
      t6.json.teachingDecision?.misconceptionState,
      "likely_misconception",
      "Route Test 6: Trusted server mistake_recorded history MUST legitimately escalate to likely_misconception"
    );
    assert.equal(t6.json.teachingDecision?.requiresPrerequisiteRevision, true);

    // Test 7: Missing trusted historical evidence (demo session) -> vague miss stays insufficient_evidence even with timesMissed: 20!
    mockUser = null;
    mockDemoTopics = ["science:electricity-11:ohm-s-law"];
    const t7 = await postChat({
      question: "Why did I miss this?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      demo: true,
      topicKey: "science:electricity-11:ohm-s-law",
      recentMistakesCount: 100,
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "48 A",
        correctAnswer: "3 A",
        studentReasoning: "I thought about it.",
        timesMissed: 20,
      },
    });
    assert.equal(t7.status, 200);
    assert.equal(t7.json.teachingDecision?.misconceptionState, "insufficient_evidence");
    assert.equal(t7.json.teachingDecision?.requiresPrerequisiteRevision, false);

    // Test 8: Valid partial reasoning (sound formula + arithmetic slip) -> possible_careless_error + preservedCorrectParts!
    mockUser = { id: "student-w506-partial", email: "partial@example.com" };
    mockServerLearningEvents = [];
    const t8 = await postChat({
      question: "Check my area calculation",
      className: "Class 6",
      classNumber: 6,
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Perimeter and Area",
      chapterSlug: "perimeter-and-area",
      topic: "Area of Rectangle",
      answerEvaluation: {
        question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
        studentAnswer: "22 cm²",
        correctAnswer: "24 cm²",
        studentReasoning: "I used Area = L × W and multiplied 6 × 4 = 22.",
      },
    });
    assert.equal(t8.status, 200);
    assert.equal(t8.json.teachingDecision?.misconceptionState, "possible_careless_error");
    assert.ok((t8.json.teachingDecision?.preservedCorrectParts?.length ?? 0) >= 1);

    // Test 9: Correct answer with generic concept vocabulary via /api/chat (W5-05!) -> insufficient_evidence!
    const t9 = await postChat({
      question: "Check my Ohm's law reasoning",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        studentReasoning: "Because current, resistance, and voltage are in the circuit.",
        confidence: "confident",
      },
    });
    assert.equal(t9.status, 200);
    assert.equal(
      t9.json.teachingDecision?.misconceptionState,
      "insufficient_evidence",
      "Route Test 9 (W5-05): Generic concept vocabulary MUST NOT earn demonstrated_understanding"
    );
    assert.equal(t9.json.teachingDecision?.requiresDiagnosticQuestion, true);

    // Test 10: Equivalent correct answers with supported units & math formatting + unit-mismatch safety!
    const t10Ok = await postChat({
      question: "Check my answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "3.0 amperes",
        correctAnswer: "3 A",
        studentReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3.",
        confidence: "confident",
      },
    });
    assert.equal(t10Ok.status, 200);
    assert.equal(t10Ok.json.teachingDecision?.misconceptionState, "demonstrated_understanding");

    const t10WrongUnit = await postChat({
      question: "Check my answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "3 V",
        correctAnswer: "3 A",
        isCorrect: true, // spoofed on wrong unit!
        studentReasoning: "12 / 4 = 3",
      },
    });
    assert.equal(t10WrongUnit.status, 200);
    assert.notEqual(
      t10WrongUnit.json.teachingDecision?.misconceptionState,
      "demonstrated_understanding",
      "Route Test 10: Wrong unit (3 V vs 3 A) MUST NOT match as correct"
    );

    // Route Test 11: Multilingual (English, Devanagari Hindi, Romanized Hindi, Hinglish) W5-05 & W5-06 end-to-end
    const multilingualRouteCases = [
      {
        label: "English",
        language: "English" as const,
        genericReasoning: "Because current, resistance, and voltage are in the circuit.",
        validReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
        vagueWrong: "Not really sure, maybe.",
      },
      {
        label: "Devanagari Hindi",
        language: "Hindi" as const,
        genericReasoning: "क्योंकि परिपथ में विद्युत धारा, वोल्टेज और प्रतिरोध होते हैं।",
        validReasoning: "ओम के नियम से I = V / R होता है, इसलिए १२ ÷ ४ = ३ A।",
        vagueWrong: "पक्का नहीं पता, बस लगा।",
      },
      {
        label: "Romanized Hindi",
        language: "Hinglish" as const,
        genericReasoning: "Kyunki paripath mein vidyut dhara, vibhavantar aur pratirodh hote hain.",
        validReasoning: "Vibhavantar 12 ko pratirodh 4 se bhag dene par dhara 3 A milti hai.",
        vagueWrong: "Pakka nahi pata, bas tukka lagaya.",
      },
      {
        label: "Hinglish",
        language: "Hinglish" as const,
        genericReasoning: "Kyunki circuit mein current, voltage aur resistance hote hain.",
        validReasoning: "Voltage 12 ko resistance 4 se divide karne par current 3 A aata hai.",
        vagueWrong: "Bas guess kar diya, sure nahi tha.",
      },
    ];

    for (const ml of multilingualRouteCases) {
      const mlGeneric = await postChat({
        question: "Check my Ohm's law answer",
        className: "Class 10",
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        language: ml.language,
        answerEvaluation: {
          question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
          studentAnswer: "3 A",
          correctAnswer: "3 A",
          studentReasoning: ml.genericReasoning,
          confidence: "confident",
        },
      });
      assert.equal(mlGeneric.status, 200);
      assert.equal(
        mlGeneric.json.teachingDecision?.misconceptionState,
        "insufficient_evidence",
        `Route ML (${ml.label}): generic vocab must return insufficient_evidence`
      );
      assert.equal(
        mlGeneric.json.teachingDecision?.requiresDiagnosticQuestion,
        true,
        `Route ML (${ml.label}): must ask diagnostic question`
      );

      const mlValidToken = issueServerAssessmentToken({
        studentId: mockUser!.id,
        classNumber: 10,
        subjectSlug: "science",
        chapterSlug: "electricity-11",
        topicSlug: "ohm-s-law",
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        expectedAnswer: "3 A",
        itemId: `ml-valid-${ml.label}`,
      });
      const mlValid = await postChat({
        question: "Check my Ohm's law answer",
        className: "Class 10",
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        language: ml.language,
        answerEvaluation: {
          question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
          studentAnswer: "3 A",
          correctAnswer: "3 A",
          studentReasoning: ml.validReasoning,
          confidence: "confident",
          assessmentToken: mlValidToken ?? undefined,
        },
      });
      assert.equal(mlValid.status, 200);
      assert.equal(
        mlValid.json.teachingDecision?.misconceptionState,
        "demonstrated_understanding",
        `Route ML (${ml.label}): valid reasoning must earn demonstrated_understanding`
      );
      assert.equal(
        mlValid.json.teachingDecision?.requiresDiagnosticQuestion,
        false,
        `Route ML (${ml.label}): demonstrated_understanding must NOT trigger a confusion diagnostic question`
      );
      assert.equal(
        mlValid.json.teachingDecision?.diagnosticQuestion,
        null,
        `Route ML (${ml.label}): demonstrated_understanding must have null diagnosticQuestion`
      );
      assert.equal(
        mlValid.json.teachingDecision?.nextTeachingAction,
        "advance_with_challenge",
        `Route ML (${ml.label}): demonstrated_understanding should advance_with_challenge`
      );

      const mlForged = await postChat({
        question: "Check my Ohm's law answer",
        className: "Class 10",
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        language: ml.language,
        recentMistakesCount: 100,
        answerEvaluation: {
          question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
          studentAnswer: "48 A",
          correctAnswer: "3 A",
          timesMissed: 20,
          studentReasoning: ml.vagueWrong,
          confidence: "confident",
        },
      });
      assert.equal(mlForged.status, 200);
      assert.equal(
        mlForged.json.teachingDecision?.misconceptionState,
        "insufficient_evidence",
        `Route ML (${ml.label}): vague wrong + forged counts must remain insufficient_evidence`
      );
    }

    // -----------------------------------------------------------------------
    // ROUTE CACHE, ACCOUNT ISOLATION, PII, MULTILINGUAL, FALLBACK & RATE LIMIT
    // -----------------------------------------------------------------------
    clearTeachingResponseCacheForTests();
    geminiCallCount = 0;
    mockUser = { id: "student-a-cache", email: "a@example.com" };
    const openQuestionBase = {
      question:
        "Why is 1/2 bigger than 1/4? Email me at aarav.private@gmail.com or call +91 98765 43210",
      className: "Class 6",
      classNumber: 6,
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Fractions",
      chapterSlug: "fractions",
      topic: "Comparing Fractions",
      learningObjective: "Compare simple unit fractions",
      language: "English" as const,
      masteryState: "attempted" as const,
      prerequisiteHints: ["Class 5 Fractions: equal shares"],
      history: [{ role: "student" as const, text: `${sharedPrefix}two equal parts.` }],
    };

    const r1 = await postChat(openQuestionBase);
    assert.equal(r1.json.responseSource, "gemini");
    assert.equal(r1.json.teachingDecision?.explanationComplexity, "grade_level");
    assert.equal(lastPromptSentToGemini.includes("aarav.private@gmail.com"), false);
    assert.equal(lastPromptSentToGemini.includes("98765 43210"), false);

    const r2 = await postChat(openQuestionBase);
    assert.equal(r2.json.responseSource, "cache");
    assert.equal(geminiCallCount, 1);

    // AUDIT-07 security invariant: untrusted client `masteryState: "mastered"` MUST NOT
    // escalate server-calculated explanationComplexity to "extended" without verified history!
    const rMastered = await postChat({ ...openQuestionBase, masteryState: "mastered" });
    assert.equal(rMastered.json.teachingDecision?.explanationComplexity, "grade_level");

    const rFailed = await postChat({
      ...openQuestionBase,
      triedStrategies: ["visual_analogy"],
      failedStrategies: ["visual_analogy"],
    });
    assert.equal(rFailed.json.responseSource, "gemini");
    assert.notEqual(rFailed.json.strategyUsed, "visual_analogy");

    const rHistChanged = await postChat({
      ...openQuestionBase,
      history: [{ role: "student", text: `${sharedPrefix}eight slices and I am stuck.` }],
    });
    assert.equal(rHistChanged.json.responseSource, "gemini");

    mockUser = { id: "student-b-cache", email: "b@example.com" };
    const rStudentB = await postChat(openQuestionBase);
    assert.equal(rStudentB.json.responseSource, "gemini");

    // Multilingual fallback + malformed + timeout
    for (const lang of ["Hindi", "Hinglish"] as const) {
      aiMode = "service_error";
      const sw = await postChat({
        question: "Explain 1/2 > 1/4 in my selected language",
        className: "Class 6",
        subject: "Mathematics",
        chapter: "Fractions",
        topic: "Comparing Fractions",
        language: lang,
      });
      assert.equal(sw.status, 200);
      assert.equal(sw.json.responseSource, "deterministic_fallback");
      assert.ok(sw.json.answer?.includes("1/2"));
    }

    aiMode = "malformed";
    assert.equal((await postChat({ question: "Help V = I × R", className: "Class 10", subject: "Science", chapter: "Electricity", topic: "Ohm's Law" })).json.responseSource, "deterministic_fallback");
    aiMode = "timeout";
    assert.equal((await postChat({ question: "Triangle angles?", className: "Class 7", subject: "Mathematics", chapter: "Lines and Angles", topic: "Angle Sum" })).json.responseSource, "deterministic_fallback");

    // Rate-limit -> 429
    clearRateLimitStoreForTests();
    mockUser = { id: "rate-limit-student", email: "rl@example.com" };
    aiMode = "ok";
    let got429 = false;
    for (let i = 0; i < 22; i++) {
      const r = await postChat({
        question: `Unique question #${i}`,
        className: "Class 6",
        subject: "Mathematics",
        chapter: "Fractions",
        topic: "Comparing Fractions",
      });
      if (r.status === 429) {
        got429 = true;
        break;
      }
    }
    assert.equal(got429, true);
  } finally {
    modProto._load = origLoad;
  }

  // =========================================================================
  // 4. Classroom UI SSR Verification
  // =========================================================================
  const { decision: uiDecision } = decideTeachingMove({
    className: "Class 6",
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "I picked 1/2 because bigger denominator is bigger",
    language: "English",
    failedStrategies: ["visual_analogy"],
    trustedRecentAccuracyPct: 45,
    trustedPriorMissCount: 2,
    answerEvaluation: {
      question: "Which is larger: 1/2 or 1/4?",
      studentAnswer: "1/2",
      correctAnswer: "1/2",
      studentReasoning: "Bigger denominator means bigger fraction",
      confidence: "confident",
    },
  });

  const askHtml = renderToStaticMarkup(
    React.createElement(FuturisticAskMika, {
      messages: [
        {
          role: "mika",
          text: "You chose 1/2 right, let's check why fewer slices mean bigger pieces!",
          strategyUsed: uiDecision.selectedStrategy,
          strategyLabel: "Prerequisite Foundation Bridge",
          teachingDecision: uiDecision,
          microCheck: { question: uiDecision.diagnosticQuestion ?? "Why?", hint: "Share one roti." },
        },
      ],
      inputValue: "",
      loading: false,
      error: "",
      triedStrategiesCount: 2,
      onChangeInput: () => {},
      onSubmit: () => {},
      onQuickPrompt: () => {},
      onTryAnotherWay: () => {},
      onRateStrategy: () => {},
      onLaunchSimulation: () => {},
    })
  );
  assert.ok(askHtml.includes("What you got right:"));
  assert.ok(askHtml.includes("mika-launch-sim-btn"));
  assert.ok(askHtml.includes("Interactive Fraction Builder"));
  assert.ok(askHtml.includes("Review Class 5"));

  const quizHtml = renderToStaticMarkup(
    React.createElement(FuturisticQuizPanel, {
      questions: [{ question: "Which fraction is larger: 1/2 or 1/4?", options: ["1/2", "1/4"], answer: "1/2" }],
      quizAnswers: { 0: "1/2" },
      quizConfidence: { 0: "unsure" },
      understandingResult: true,
      allQuizAnswered: true,
      onSelectAnswer: () => {},
      onExplainMistake: () => {},
      onCheckAnswers: () => {},
      onRetryQuiz: () => {},
      onFinishTopic: () => {},
    })
  );
  assert.ok(quizHtml.includes('data-testid="quiz-reasoning-input"'));

  console.log("PASS: tests/wave5-chat-reliability-and-security.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-chat-reliability-and-security.test.ts", err);
  process.exit(1);
});
