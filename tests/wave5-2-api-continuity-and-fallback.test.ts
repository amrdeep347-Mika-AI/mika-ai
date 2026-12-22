import assert from "node:assert/strict";
import Module from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import { clearTeachingResponseCacheForTests } from "../src/lib/teaching/teachingCache";
import { buildServerVerifiedOutcomeMetadata } from "../src/lib/teaching/explanationEffectiveness";
import {
  buildSignedServerStrategyOutcomeRow,
  issueServerAssessmentToken,
} from "../src/lib/teaching/serverEvidenceAttestation";
import { isGenericEmptyCheckQuestion } from "../src/lib/teaching/guidedTeachingDialogue";
import { buildAdaptiveExplanationPlan } from "../src/lib/teaching/adaptiveExplanationEngine";
import { FuturisticAskMika } from "../src/components/classroom/futuristic/FuturisticAskMika";
import type { AdaptiveExplanationPlan } from "../src/lib/teaching/adaptiveExplanationSchemas";

/**
 * Wave 5.2 Route Integration, Continuity, Cache, Fallback, and Security Tests.
 *
 * Exercises the real `POST /api/chat` handler with mocked Supabase RLS + Gemini:
 * 1. Wave 5.2 strategy alias acceptance & modality pivot on failed strategy.
 * 2. Mid-explanation language switching (English -> Hindi -> Hinglish) preserving
 *    topic context, student reasoning, strategy, and formulas.
 * 3. Anti-generic-check guard replacing Gemini's "Do you understand?" output.
 * 4. Gemini timeout, 503 outage, and malformed JSON -> adaptive deterministic fallback
 *    with non-answer-dumping and zero fabricated mastery.
 * 5. Unsupported simulation ID rejection + safe fallback note.
 * 6. Server-verified effectiveness tracking vs ignored client engagement signals.
 * 7. Account isolation, cache identity/bypass correctness, and PII redaction inside
 *    dialogueContext.preservedReasoning.
 * 8. FuturisticAskMika SSR verification for Wave 5.2 badges/cues.
 */

interface MockEventRow {
  student_id: string;
  event_type: string;
  subject_slug?: string;
  chapter_slug?: string;
  topic_slug?: string;
  concept_key?: string;
  occurred_at: string;
  metadata?: Record<string, unknown>;
}

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();

  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  let mockUser: { id: string; email: string } | null = null;
  let mockDemoSession: { topics: string[]; iat: number; exp: number } | null = null;
  let aiMode: "ok" | "generic_check" | "service_error" | "malformed" | "timeout" = "ok";
  let geminiCallCount = 0;
  let lastPromptSentToGemini = "";

  const mockEventsByStudent = new Map<string, MockEventRow[]>();
  const insertedServerOutcomes: Array<Record<string, unknown>> = [];

  function createMockSupabase(userId: string | null) {
    return {
      from(table: string) {
        if (table === "student_learning_events") {
          return {
            select() {
              return {
                eq(_col: string, val: unknown) {
                  const uid = String(val);
                  return {
                    in(_c2: string, types: string[]) {
                      return {
                        order() {
                          return {
                            limit: async () => {
                              const rows = (mockEventsByStudent.get(uid) ?? []).filter((r) =>
                                types.includes(r.event_type)
                              );
                              return { data: rows, error: null };
                            },
                          };
                        },
                      };
                    },
                  };
                },
              };
            },
            insert: async (rows: Record<string, unknown>[]) => {
              if (!userId) return { error: { message: "RLS denied" } };
              for (const r of rows) {
                insertedServerOutcomes.push(r);
                const list = mockEventsByStudent.get(userId) ?? [];
                list.unshift(r as unknown as MockEventRow);
                mockEventsByStudent.set(userId, list);
              }
              return { error: null };
            },
          };
        }
        return {
          select() {
            return {
              eq() {
                return {
                  order() {
                    return {
                      limit: async () => ({ data: [], error: null }),
                    };
                  },
                };
              },
            };
          },
        };
      },
    };
  }

  modProto._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: mockUser,
          supabase: createMockSupabase(mockUser?.id ?? null),
        }),
      };
    }
    if (request === "@/lib/security/demoSession") {
      return {
        MAX_DEMO_TOPICS: 3,
        readDemoSessionFromCookies: async () => mockDemoSession,
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async (args: { prompt: string }) => {
          geminiCallCount += 1;
          lastPromptSentToGemini = args.prompt;
          if (aiMode === "service_error") {
            throw new Error("503 Service Unavailable");
          }
          if (aiMode === "malformed") {
            throw new Error("Gemini[chat] failed schema validation.");
          }
          if (aiMode === "timeout") {
            throw new Error("Gemini[chat] timed out after 16000ms.");
          }
          if (aiMode === "generic_check") {
            return {
              answer: "Here is one clear visual step for Ohm's law: I = V / R.",
              drawing: { type: "none" },
              boardInstruction: "Show I = V / R",
              animation: "none",
              continueLesson: true,
              microCheck: {
                question: "Do you understand?",
                hint: "",
              },
            };
          }
          return {
            answer: "Mika tailored explanation keeping exact NCERT rules intact.",
            drawing: { type: "none" },
            boardInstruction: "Step board cue",
            animation: "none",
            continueLesson: true,
            microCheck: {
              question: "In one line, why does dividing voltage by resistance give current?",
              hint: "Check V = I × R.",
            },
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
        adaptiveStrategyUsed?: string;
        microCheck?: { question: string; hint?: string };
        teachingDecision?: {
          misconceptionState: string;
          requiresDiagnosticQuestion: boolean;
          recommendedSimulationId: string | null;
        };
        adaptiveExplanationPlan?: AdaptiveExplanationPlan;
      };
      return { status: res.status, json };
    };

    // =========================================================================
    // 1. STRATEGY ALIAS ACCEPTANCE & MODALITY SWITCH AFTER FAILED EXPLANATION
    // =========================================================================
    mockUser = { id: "w52-student-a", email: "a@mikaai.test" };
    aiMode = "ok";

    const failSwitch = await postChat({
      question: "I still don't understand why 1/2 is larger than 1/4",
      className: "Class 6",
      classNumber: 6,
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Fractions",
      chapterSlug: "fractions",
      topic: "Comparing Fractions",
      triedStrategies: ["simple_explanation"],
      failedStrategies: ["simple_explanation"],
    });
    assert.equal(failSwitch.status, 200);
    assert.equal(failSwitch.json.responseSource, "gemini");
    assert.notEqual(failSwitch.json.adaptiveStrategyUsed, "simple_explanation");
    assert.equal(
      failSwitch.json.adaptiveExplanationPlan?.strategySelection.modalityChanged,
      true
    );
    assert.equal(
      failSwitch.json.adaptiveExplanationPlan?.dialoguePlan.currentStage,
      "switch_strategy_on_stall"
    );

    // =========================================================================
    // 2. MID-EXPLANATION LANGUAGE SWITCHING (EN -> HINDI -> HINGLISH) + PII GUARD
    // =========================================================================
    const turnEn = await postChat({
      question: "Explain Ohm's law when V=12 V and R=4 Ω",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      language: "English",
      dialogueContext: {
        languageIndependentKey: "ohm-topic:step-1",
        attemptCountOnConcept: 0,
        preservedReasoning:
          "I thought I should multiply V and R; my phone is +91 98765 43210 and email kid@test.com",
        previousLanguage: "English",
      },
    });
    assert.equal(turnEn.status, 200);
    assert.equal(lastPromptSentToGemini.includes("kid@test.com"), false, "Must redact email in dialogueContext");
    assert.equal(lastPromptSentToGemini.includes("98765 43210"), false, "Must redact phone in dialogueContext");

    const turnHi = await postChat({
      question: "अब इसे हिंदी में आगे समझाएँ (V=12 V, R=4 Ω)",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      language: "Hindi",
      dialogueContext: {
        languageIndependentKey:
          turnEn.json.adaptiveExplanationPlan?.continuity.languageIndependentKey,
        currentStage:
          turnEn.json.adaptiveExplanationPlan?.dialoguePlan.nextExpectedStage,
        activeStrategy: turnEn.json.adaptiveStrategyUsed,
        attemptCountOnConcept:
          turnEn.json.adaptiveExplanationPlan?.dialoguePlan.dialogueTurnNumber,
        preservedReasoning:
          turnEn.json.adaptiveExplanationPlan?.dialoguePlan.preservedStudentReasoning ??
          undefined,
        previousLanguage: "English",
      },
    });
    assert.equal(turnHi.status, 200);
    assert.equal(
      turnHi.json.adaptiveExplanationPlan?.continuity.languageSwitchedMidExplanation,
      true
    );
    assert.equal(
      turnHi.json.adaptiveExplanationPlan?.continuity.languageIndependentKey,
      "ohm-topic:step-1"
    );
    assert.equal(turnHi.json.responseSource, "gemini", "Language switch must bypass stale cache");

    const turnHinglish = await postChat({
      question: "Ab Hinglish mein ek short example do (V=12 V, R=4 Ω)",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      language: "Hinglish",
      dialogueContext: {
        languageIndependentKey:
          turnHi.json.adaptiveExplanationPlan?.continuity.languageIndependentKey,
        currentStage:
          turnHi.json.adaptiveExplanationPlan?.dialoguePlan.nextExpectedStage,
        activeStrategy: turnHi.json.adaptiveStrategyUsed,
        attemptCountOnConcept:
          turnHi.json.adaptiveExplanationPlan?.dialoguePlan.dialogueTurnNumber,
        preservedReasoning:
          turnHi.json.adaptiveExplanationPlan?.dialoguePlan.preservedStudentReasoning ??
          undefined,
        previousLanguage: "Hindi",
      },
    });
    assert.equal(turnHinglish.status, 200);
    assert.equal(
      turnHinglish.json.adaptiveExplanationPlan?.continuity.languageSwitchedMidExplanation,
      true
    );
    assert.equal(
      turnHinglish.json.adaptiveExplanationPlan?.continuity.languageIndependentKey,
      "ohm-topic:step-1"
    );

    // =========================================================================
    // 3. ANTI-GENERIC-CHECK GUARD ON GEMINI OUTPUT ("Do you understand?")
    // =========================================================================
    aiMode = "generic_check";
    const genericBlocked = await postChat({
      question: "Help me understand resistance in a circuit",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Electrical Resistance",
      language: "English",
    });
    assert.equal(genericBlocked.status, 200);
    assert.ok(genericBlocked.json.microCheck?.question);
    assert.equal(
      isGenericEmptyCheckQuestion(genericBlocked.json.microCheck?.question),
      false,
      "Route must replace Gemini's generic 'Do you understand?' check"
    );

    // =========================================================================
    // 4. GEMINI TIMEOUT / 503 / MALFORMED -> ADAPTIVE DETERMINISTIC FALLBACK
    // =========================================================================
    for (const failMode of ["service_error", "malformed", "timeout"] as const) {
      aiMode = failMode;
      const fbRes = await postChat({
        question: "Check my rectangle area working",
        className: "Class 6",
        classNumber: 6,
        subject: "Mathematics",
        subjectSlug: "mathematics",
        chapter: "Mensuration",
        chapterSlug: "mensuration",
        topic: "Area of Rectangle",
        language: "English",
        answerEvaluation: {
          question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
          studentAnswer: "22 cm²",
          correctAnswer: "24 cm²",
          studentReasoning: "Area = length × width so 6 × 4 = 22",
          confidence: "somewhat",
        },
      });
      assert.equal(fbRes.status, 200);
      assert.equal(fbRes.json.responseSource, "deterministic_fallback");
      assert.equal(
        fbRes.json.teachingDecision?.misconceptionState,
        "possible_careless_error"
      );
      assert.equal(
        fbRes.json.adaptiveExplanationPlan?.dialoguePlan.revealAnswerNow,
        false
      );
      assert.equal(
        fbRes.json.answer?.includes("24 cm²"),
        false,
        `Fallback (${failMode}) must not dump 24 cm² before student re-checks arithmetic`
      );
      assert.equal(
        isGenericEmptyCheckQuestion(fbRes.json.microCheck?.question),
        false
      );
    }

    // =========================================================================
    // 5. UNSUPPORTED SIMULATION FALLBACK (NEVER INVENTS SIMULATION ID)
    // =========================================================================
    aiMode = "ok";
    const badSimRes = await postChat({
      question: "Show me a visual diagram of French estates",
      className: "Class 9",
      classNumber: 9,
      subject: "Social Science",
      subjectSlug: "social-science",
      chapter: "French Revolution",
      chapterSlug: "french-revolution",
      topic: "Three Estates",
      activeSimulationId: "fake-vr-simulation-id",
      strategy: "visual_diagram",
    });
    assert.equal(badSimRes.status, 200);
    assert.equal(
      badSimRes.json.adaptiveExplanationPlan?.visualPlan.simulationId,
      null
    );
    assert.equal(badSimRes.json.teachingDecision?.recommendedSimulationId, null);
    assert.ok(
      badSimRes.json.adaptiveExplanationPlan?.visualPlan.fallbackNote?.includes(
        "fake-vr-simulation-id"
      )
    );

    // =========================================================================
    // 6. TRUSTED SERVER EFFECTIVENESS BOOST VS IGNORED CLIENT ENGAGEMENT
    // =========================================================================
    clearTeachingResponseCacheForTests();
    insertedServerOutcomes.length = 0;

    // Student A has cryptographically signed server-verified recovery for `worked_example` in Science
    const signedStudentAOutcome = buildSignedServerStrategyOutcomeRow({
      studentId: "w52-student-verified",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "resistance",
      outcome: buildServerVerifiedOutcomeMetadata({
        preMisconceptionState: "likely_misconception",
        postMisconceptionState: "demonstrated_understanding",
        strategyUsed: "worked_example",
        previousStrategy: "visual_analogy",
        attemptNumber: 2,
        trustedPriorMissCount: 1,
      }),
    });
    assert.ok(signedStudentAOutcome);
    mockEventsByStudent.set("w52-student-verified", [
      signedStudentAOutcome as unknown as MockEventRow,
    ]);

    // Student B has ONLY unverified client click/XP/thumbs-up metadata
    mockEventsByStudent.set("w52-student-unverified", [
      {
        student_id: "w52-student-unverified",
        event_type: "strategy_feedback",
        subject_slug: "science",
        occurred_at: new Date().toISOString(),
        metadata: { helpful: true, strategy: "worked_example", clicks: 50, xp: 500 },
      },
    ]);

    const sharedScienceQ = {
      question: "Why does resistance oppose electric current in a conductor?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Resistance",
      language: "English" as const,
    };

    mockUser = { id: "w52-student-verified", email: "verified@mikaai.test" };
    geminiCallCount = 0;
    const verifiedRes1 = await postChat(sharedScienceQ);
    assert.equal(verifiedRes1.status, 200);
    assert.equal(verifiedRes1.json.responseSource, "gemini");
    assert.equal(verifiedRes1.json.adaptiveStrategyUsed, "worked_example");
    assert.equal(
      verifiedRes1.json.adaptiveExplanationPlan?.strategySelection
        .usedTrustedEffectivenessBoost,
      true
    );

    // Repeat same open question for same user -> cache hit
    const verifiedRes2 = await postChat(sharedScienceQ);
    assert.equal(verifiedRes2.json.responseSource, "cache");
    assert.equal(geminiCallCount, 1);

    // Hint requested -> MUST bypass cache!
    const hintRes = await postChat({
      ...sharedScienceQ,
      dialogueContext: {
        languageIndependentKey: "resistance:0",
        hintRequested: true,
      },
    });
    assert.equal(hintRes.json.responseSource, "gemini");
    assert.equal(
      hintRes.json.adaptiveExplanationPlan?.dialoguePlan.currentStage,
      "provide_targeted_hint"
    );

    // Account isolation: Student B MUST NOT receive Student A's cached response OR boost!
    mockUser = { id: "w52-student-unverified", email: "unverified@mikaai.test" };
    const unverifiedRes = await postChat(sharedScienceQ);
    assert.equal(unverifiedRes.status, 200);
    assert.equal(unverifiedRes.json.responseSource, "gemini");
    assert.equal(
      unverifiedRes.json.adaptiveExplanationPlan?.effectivenessSummary
        .trustedEvidenceUsed,
      false
    );
    assert.equal(
      unverifiedRes.json.adaptiveExplanationPlan?.strategySelection
        .usedTrustedEffectivenessBoost,
      false
    );

    // Diagnostic evaluation turn with server-issued assessmentToken persists server-verified outcome row for authenticated student
    const ohmToken = issueServerAssessmentToken({
      studentId: "w52-student-unverified",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      expectedAnswer: "3 A",
      itemId: "ohm-q1",
    });
    assert.ok(ohmToken);
    const diagTurn = await postChat({
      question: "Check my Ohm's law working",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        studentReasoning: "I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
        assessmentToken: ohmToken,
      },
    });
    assert.equal(diagTurn.status, 200);
    assert.equal(diagTurn.json.teachingDecision?.misconceptionState, "demonstrated_understanding");
    assert.ok(
      insertedServerOutcomes.some(
        (r) =>
          r.student_id === "w52-student-unverified" &&
          r.event_type === "strategy_feedback" &&
          (r.metadata as Record<string, unknown>)?.evidenceSource ===
            "server_verified_diagnostic" &&
          (r.metadata as Record<string, unknown>)?.verifiedRecovery === true
      ),
      "Authenticated diagnostic recovery must persist server-verified outcome metadata"
    );

    // Demo isolation: demo session NEVER receives authenticated cache or writes DB outcomes
    const prevInsertedCount = insertedServerOutcomes.length;
    mockUser = null;
    mockDemoSession = {
      topics: ["science:electricity:resistance"],
      iat: Date.now() - 1000,
      exp: Date.now() + 60_000,
    };
    const demoRes = await postChat({
      ...sharedScienceQ,
      demo: true,
      topicKey: "science:electricity:resistance",
    });
    assert.equal(demoRes.status, 200);
    assert.equal(demoRes.json.responseSource, "gemini");
    assert.equal(insertedServerOutcomes.length, prevInsertedCount);
  } finally {
    modProto._load = origLoad;
  }

  // =========================================================================
  // 7. CLASSROOM UI SSR VERIFICATION FOR WAVE 5.2 CUES
  // =========================================================================
  const uiPlan = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "Ab Hinglish mein samjhao kyun 1/2 bada hai",
    language: "Hinglish",
    triedStrategies: ["simpler_breakdown"],
    failedStrategies: ["simpler_breakdown"],
    dialogueContext: {
      languageIndependentKey: "fractions:0",
      attemptCountOnConcept: 1,
      previousLanguage: "English",
    },
  });

  const html = renderToStaticMarkup(
    React.createElement(FuturisticAskMika, {
      messages: [
        {
          role: "mika",
          text: "Chaliye equal slices ke visual model se dekhte hain.",
          strategyUsed: uiPlan.decision.selectedStrategy,
          strategyLabel: "Visual Analogy",
          teachingDecision: uiPlan.decision,
          adaptiveExplanationPlan: uiPlan.adaptivePlan,
          microCheck: {
            question: uiPlan.adaptivePlan.dialoguePlan.meaningfulQuestion ?? "Why?",
            hint: uiPlan.adaptivePlan.dialoguePlan.targetedHint ?? "",
          },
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
  assert.ok(html.includes('data-testid="mika-modality-shift-badge"'));
  assert.ok(html.includes('data-testid="mika-lang-continuity-badge"'));
  assert.ok(html.includes('data-testid="mika-guided-mode-cue"'));

  console.log("PASS: tests/wave5-2-api-continuity-and-fallback.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-2-api-continuity-and-fallback.test.ts", err);
  process.exit(1);
});
