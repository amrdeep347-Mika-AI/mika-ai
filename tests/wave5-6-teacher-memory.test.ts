import assert from "node:assert/strict";
import Module from "node:module";
import {
  buildTeacherMemoryPromptBlock,
  buildTeacherMemorySnapshotFromRows,
} from "../src/lib/teaching/teacherMemoryEngine";
import {
  inferredTeachingPreferenceSchema,
  observedLearningFactSchema,
  teacherMemorySnapshotSchema,
  type TeacherMemorySnapshot,
} from "../src/lib/teaching/teacherMemorySchemas";
import {
  buildServerVerifiedOutcomeMetadata,
} from "../src/lib/teaching/explanationEffectiveness";
import {
  buildSignedServerAssessmentRow,
  buildSignedServerStrategyOutcomeRow,
  clearConsumedAssessmentTokensForTests,
} from "../src/lib/teaching/serverEvidenceAttestation";
import {
  buildAdaptiveExplanationPlan,
  buildAdaptiveExplanationPromptBlock,
} from "../src/lib/teaching/adaptiveExplanationEngine";
import {
  buildTeachingCacheIdentity,
  clearTeachingResponseCacheForTests,
} from "../src/lib/teaching/teachingCache";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();
  clearConsumedAssessmentTokensForTests();

  const STUDENT_A = "11111111-1111-4111-8111-111111111111";
  const STUDENT_B = "22222222-2222-4222-8222-222222222222";
  const NOW_MS = Date.parse("2026-12-22T12:00:00.000Z");
  const MS_PER_DAY = 86_400_000;

  // ===========================================================================
  // 1. OBSERVED VERIFIED FACTS VS. INFERRED PREFERENCES + TIME DECAY & EXPIRY
  // ===========================================================================
  // Two spaced distinct verified correct answers on Fractions -> verified_strength (mastered)
  const masteredFrac1 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 6,
    subjectSlug: "mathematics",
    chapterSlug: "fractions",
    topicSlug: "comparing-fractions",
    question: "Which fraction is larger: 1/2 or 1/4?",
    expectedAnswer: "1/2",
    studentAnswer: "1/2",
    tokenId: "aaaaaaaaaaaaaaaa1111111111111111",
    isCorrect: true,
    misconceptionState: "demonstrated_understanding",
    hadHighConfidenceMiss: false,
    occurredAt: new Date(NOW_MS - 3 * MS_PER_DAY).toISOString(),
  })!;
  const masteredFrac2 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 6,
    subjectSlug: "mathematics",
    chapterSlug: "fractions",
    topicSlug: "comparing-fractions",
    question: "Which fraction is larger: 1/3 or 1/6?",
    expectedAnswer: "1/3",
    studentAnswer: "1/3",
    tokenId: "aaaaaaaaaaaaaaaa2222222222222222",
    isCorrect: true,
    misconceptionState: "demonstrated_understanding",
    hadHighConfidenceMiss: false,
    occurredAt: new Date(NOW_MS - 1 * MS_PER_DAY).toISOString(),
  })!;

  // Two verified misses on Ohm's Law -> recurring_misconception
  const missOhm1 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V=12 V and R=4 Ω",
    expectedAnswer: "3 A",
    studentAnswer: "48 A",
    tokenId: "bbbbbbbbbbbbbbbb1111111111111111",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: true,
    occurredAt: new Date(NOW_MS - 2 * MS_PER_DAY).toISOString(),
  })!;
  const missOhm2 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V=20 V and R=5 Ω",
    expectedAnswer: "4 A",
    studentAnswer: "100 A",
    tokenId: "bbbbbbbbbbbbbbbb2222222222222222",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: false,
    occurredAt: new Date(NOW_MS - 1 * MS_PER_DAY).toISOString(),
  })!;

  // Strategy recoveries at 3 ages: fresh (0d), half-life (45d), expired (100d)
  const freshVisualRec = buildSignedServerStrategyOutcomeRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    tokenId: "cccccccccccccccc1111111111111111",
    occurredAt: new Date(NOW_MS).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "likely_misconception",
      postMisconceptionState: "demonstrated_understanding",
      strategyUsed: "visual_analogy",
      previousStrategy: "simple_explanation",
      attemptNumber: 2,
      trustedPriorMissCount: 1,
    }),
  })!;
  const halfLifeStepRec = buildSignedServerStrategyOutcomeRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    tokenId: "cccccccccccccccc2222222222222222",
    occurredAt: new Date(NOW_MS - 45 * MS_PER_DAY).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "likely_misconception",
      postMisconceptionState: "demonstrated_understanding",
      strategyUsed: "step_by_step_scaffolding",
      previousStrategy: "simple_explanation",
      attemptNumber: 2,
      trustedPriorMissCount: 1,
    }),
  })!;
  const expiredExampleRec = buildSignedServerStrategyOutcomeRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    tokenId: "cccccccccccccccc3333333333333333",
    occurredAt: new Date(NOW_MS - 100 * MS_PER_DAY).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "likely_misconception",
      postMisconceptionState: "demonstrated_understanding",
      strategyUsed: "worked_example",
      previousStrategy: "simple_explanation",
      attemptNumber: 2,
      trustedPriorMissCount: 1,
    }),
  })!;

  const memDecay = buildTeacherMemorySnapshotFromRows({
    rows: [
      masteredFrac1,
      masteredFrac2,
      missOhm1,
      missOhm2,
      freshVisualRec,
      halfLifeStepRec,
      expiredExampleRec,
    ],
    userId: STUDENT_A,
    nowMs: NOW_MS,
  });

  assert.equal(memDecay.available, true);
  assert.equal(memDecay.storageMode, "derived_from_verified_events");

  // Observed facts strictly verified
  const ohmFact = memDecay.observedFacts.find((f) => f.topicSlug === "ohm-s-law");
  const fracFact = memDecay.observedFacts.find((f) => f.topicSlug === "comparing-fractions");
  assert.equal(ohmFact?.kind, "recurring_misconception");
  assert.equal(ohmFact?.unresolvedMissCount, 2);
  assert.equal(fracFact?.kind, "verified_strength");
  assert.equal(fracFact?.masteryState, "mastered");

  // Decay & expiry verified mathematically
  const visualPref = memDecay.inferredPreferences.find((p) => p.preference === "visual_first");
  const stepPref = memDecay.inferredPreferences.find((p) => p.preference === "step_by_step");
  const examplePref = memDecay.inferredPreferences.find((p) => p.preference === "examples_first");
  assert.equal(visualPref?.status, "active");
  assert.equal(visualPref?.decayFactor, 1);
  assert.equal(stepPref?.status, "active");
  assert.equal(stepPref?.decayFactor, 0.5);
  assert.ok(
    (stepPref?.confidence ?? 1) < (visualPref?.confidence ?? 0),
    "45-day half-life preference must have strictly lower decayed confidence than fresh preference"
  );
  assert.equal(examplePref?.status, "expired");
  assert.equal(examplePref?.confidence, 0);
  assert.equal(memDecay.privacyAudit.expiredPreferencesPrunedCount, 1);
  assert.ok(memDecay.activePreferredStrategies.includes("visual_analogy"));
  assert.ok(
    !memDecay.activePreferredStrategies.includes("worked_example"),
    "Expired preference MUST NOT appear in activePreferredStrategies"
  );

  // ===========================================================================
  // 2. CONTRADICTION CORRECTION (WEAKENED ON 1 FAILURE, SUPERSEDED ON 2!)
  // ===========================================================================
  const freshExampleRec = buildSignedServerStrategyOutcomeRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    tokenId: "dddddddddddddddd1111111111111111",
    occurredAt: new Date(NOW_MS - 4 * MS_PER_DAY).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "likely_misconception",
      postMisconceptionState: "demonstrated_understanding",
      strategyUsed: "worked_example",
      previousStrategy: "simple_explanation",
      attemptNumber: 2,
      trustedPriorMissCount: 1,
    }),
  })!;
  const exampleFail1 = buildSignedServerStrategyOutcomeRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    tokenId: "dddddddddddddddd2222222222222222",
    occurredAt: new Date(NOW_MS - 2 * MS_PER_DAY).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "likely_misconception",
      postMisconceptionState: "confirmed_misconception",
      strategyUsed: "worked_example",
      previousStrategy: "worked_example",
      attemptNumber: 3,
      trustedPriorMissCount: 2,
    }),
  })!;
  const exampleFail2 = buildSignedServerStrategyOutcomeRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    tokenId: "dddddddddddddddd3333333333333333",
    occurredAt: new Date(NOW_MS - 1 * MS_PER_DAY).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "confirmed_misconception",
      postMisconceptionState: "confirmed_misconception",
      strategyUsed: "worked_example",
      previousStrategy: "worked_example",
      attemptNumber: 4,
      trustedPriorMissCount: 3,
    }),
  })!;

  const memWeakened = buildTeacherMemorySnapshotFromRows({
    rows: [freshExampleRec, exampleFail1],
    userId: STUDENT_A,
    nowMs: NOW_MS,
  });
  const weakPref = memWeakened.inferredPreferences.find((p) => p.preference === "examples_first");
  assert.equal(weakPref?.status, "weakened_by_contradiction");
  assert.equal(weakPref?.contradictionCount, 1);
  assert.ok(!memWeakened.activePreferredStrategies.includes("worked_example"));

  const memSuperseded = buildTeacherMemorySnapshotFromRows({
    rows: [freshExampleRec, exampleFail1, exampleFail2, freshVisualRec],
    userId: STUDENT_A,
    nowMs: NOW_MS,
  });
  const supersededPref = memSuperseded.inferredPreferences.find(
    (p) => p.preference === "examples_first"
  );
  assert.equal(supersededPref?.status, "superseded_by_contradiction");
  assert.equal(supersededPref?.confidence, 0);
  assert.equal(supersededPref?.consecutiveRecentFailures, 2);
  assert.equal(memSuperseded.privacyAudit.contradictedPreferencesDowngradedCount, 1);
  assert.deepEqual(memSuperseded.activePreferredStrategies, ["visual_analogy"]);

  // ===========================================================================
  // 3. ZERO CLIENT-GENERATED MEMORY, FORGERY, OR CROSS-STUDENT LEAKAGE
  // ===========================================================================
  const studentBSigned = buildSignedServerAssessmentRow({
    studentId: STUDENT_B,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current when V=12 V and R=4 Ω",
    expectedAnswer: "3 A",
    studentAnswer: "48 A",
    tokenId: "eeeeeeeeeeeeeeee1111111111111111",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: true,
    occurredAt: new Date(NOW_MS).toISOString(),
  })!;
  const studentBStrategy = buildSignedServerStrategyOutcomeRow({
    studentId: STUDENT_B,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    tokenId: "eeeeeeeeeeeeeeee2222222222222222",
    occurredAt: new Date(NOW_MS).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "likely_misconception",
      postMisconceptionState: "demonstrated_understanding",
      strategyUsed: "worked_example",
      previousStrategy: "simple_explanation",
      attemptNumber: 2,
      trustedPriorMissCount: 1,
    }),
  })!;

  const poisonedMem = buildTeacherMemorySnapshotFromRows({
    rows: [
      {
        student_id: STUDENT_A,
        client_event_id: "forged-telemetry-miss",
        concept_key: "10:science:electricity:ohm-s-law",
        class_number: 10,
        subject_slug: "science",
        chapter_slug: "electricity",
        topic_slug: "ohm-s-law",
        event_type: "mistake_recorded",
        score: 0,
        total_questions: 1,
        accuracy_pct: 0,
        had_high_confidence_miss: true,
        occurred_at: new Date(NOW_MS).toISOString(),
        metadata: { evidenceOrigin: "client_telemetry" },
      },
      {
        student_id: STUDENT_A,
        client_event_id: "forged-strat-telemetry",
        concept_key: "10:science:electricity:ohm-s-law",
        class_number: 10,
        subject_slug: "science",
        chapter_slug: "electricity",
        topic_slug: "ohm-s-law",
        event_type: "strategy_feedback",
        occurred_at: new Date(NOW_MS).toISOString(),
        metadata: {
          evidenceOrigin: "client_telemetry",
          evidenceSource: "server_verified_diagnostic",
          strategyUsed: "worked_example",
          verifiedRecovery: true,
        },
      },
      studentBSigned,
      studentBStrategy,
    ],
    userId: STUDENT_A,
    nowMs: NOW_MS,
  });
  assert.equal(poisonedMem.available, false);
  assert.equal(poisonedMem.observedFacts.length, 0);
  assert.equal(poisonedMem.inferredPreferences.length, 0);
  assert.equal(poisonedMem.privacyAudit.ignoredUnverifiedRowsCount, 4);

  // ===========================================================================
  // 4. PRIVACY & ANTI-PROFILING STRICT SCHEMA ENFORCEMENT (NO RAW CHAT / PII)
  // ===========================================================================
  assert.equal(memDecay.privacyAudit.rawTranscriptsStored, false);
  assert.equal(memDecay.privacyAudit.sensitiveProfilingForbidden, true);
  assert.equal(memDecay.privacyAudit.clientGeneratedFactsRejected, true);
  assert.equal(memDecay.privacyAudit.rlsStudentScopedOnly, true);

  // Attempting to inject raw chat transcripts or sensitive personal profiling MUST fail Zod strict parsing!
  assert.equal(
    observedLearningFactSchema.safeParse({
      ...ohmFact,
      rawChatTranscript: "My phone is 9876543210",
    }).success,
    false
  );
  assert.equal(
    inferredTeachingPreferenceSchema.safeParse({
      ...visualPref,
      personalityTrait: "anxious",
    }).success,
    false
  );
  assert.equal(
    teacherMemorySnapshotSchema.safeParse({
      ...memDecay,
      socioeconomicStatus: "private",
    }).success,
    false
  );

  // Ensure serialized memory snapshot contains ZERO student email or raw question text
  const serialized = JSON.stringify(memDecay);
  assert.equal(serialized.includes("Find current when V=12 V"), false);
  assert.equal(serialized.includes("@"), false);

  // ===========================================================================
  // 5. CACHE FINGERPRINT DIFFERENTIATION & LIVE /api/chat INTEGRATION (AUTH VS DEMO)
  // ===========================================================================
  const planActive = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Explain Ohm's law clearly",
    language: "English",
    teacherMemorySnapshot: memDecay,
  });
  const planSuperseded = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Explain Ohm's law clearly",
    language: "English",
    teacherMemorySnapshot: memSuperseded,
  });
  assert.notEqual(memDecay.memoryFingerprint, memSuperseded.memoryFingerprint);

  const cacheA = buildTeachingCacheIdentity({
    accountScope: `user:${STUDENT_A}`,
    input: {
      className: "Class 10",
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      language: "English",
      question: "Explain Ohm's law clearly",
    },
    decision: planActive.decision,
    adaptivePlan: planActive.adaptivePlan,
    teacherMemorySnapshot: memDecay,
  });
  const cacheB = buildTeachingCacheIdentity({
    accountScope: `user:${STUDENT_A}`,
    input: {
      className: "Class 10",
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      language: "English",
      question: "Explain Ohm's law clearly",
    },
    decision: planSuperseded.decision,
    adaptivePlan: planSuperseded.adaptivePlan,
    teacherMemorySnapshot: memSuperseded,
  });
  assert.notEqual(cacheA.key, cacheB.key, "Memory fingerprint change must invalidate stale cache key");

  const promptWith56 = buildAdaptiveExplanationPromptBlock(
    planActive.adaptivePlan,
    planActive.misconceptionDiagnosis,
    planActive.interactiveDemoPlan,
    planActive.verificationReport,
    planActive.teacherMemorySnapshot
  );
  assert.ok(promptWith56.includes("Wave 5.6 Teacher Memory"));
  assert.ok(buildTeacherMemoryPromptBlock(memDecay).includes("OBSERVED VERIFIED FACT"));
  assert.ok(buildTeacherMemoryPromptBlock(memDecay).includes("TENTATIVE INFERRED PREFERENCE"));

  // Live /api/chat route check: Authenticated user loads verified memory; Demo gets empty zero-assumption memory!
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;
  let activeUser: { id: string; email: string } | null = {
    id: STUDENT_A,
    email: "studentA@mikaai.test",
  };
  let activeDemo: { topics: string[]; iat: number; exp: number } | null = null;

  modProto._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: activeUser,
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
                                limit: async () => ({
                                  data: activeUser
                                    ? [masteredFrac1, masteredFrac2, freshVisualRec]
                                    : [],
                                  error: null,
                                }),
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
    if (request === "@/lib/security/demoSession") {
      return {
        MAX_DEMO_TOPICS: 3,
        readDemoSessionFromCookies: async () => activeDemo,
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => ({
          answer: "Let's visualize current and resistance like water flowing through pipes.",
          drawing: { type: "none" },
          boardInstruction: "I = V / R",
          animation: "none",
          continueLesson: true,
          microCheck: {
            question: "If pipe resistance doubles with the same pressure, what happens to water flow?",
            hint: "More resistance means slower flow.",
          },
        }),
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const chatRoute = await import("../app/api/chat/route");

    const authRes = await chatRoute.POST(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Explain Ohm's law clearly",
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
    assert.equal(authRes.status, 200);
    const authJson = (await authRes.json()) as {
      teacherMemorySnapshot?: TeacherMemorySnapshot;
    };
    assert.equal(authJson.teacherMemorySnapshot?.version, "5.6");
    assert.equal(authJson.teacherMemorySnapshot?.available, true);
    assert.ok(authJson.teacherMemorySnapshot?.observedFacts.some((f) => f.kind === "verified_strength"));
    assert.ok(authJson.teacherMemorySnapshot?.activePreferredStrategies.includes("visual_analogy"));

    // Demo session must NEVER load authenticated memory or make assumptions!
    activeUser = null;
    activeDemo = {
      topics: ["science:electricity:ohm-s-law"],
      iat: Date.now() - 1000,
      exp: Date.now() + 60_000,
    };
    const demoRes = await chatRoute.POST(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Explain Ohm's law clearly",
          className: "Class 10",
          classNumber: 10,
          subject: "Science",
          subjectSlug: "science",
          chapter: "Electricity",
          chapterSlug: "electricity",
          topic: "Ohm's Law",
          language: "English",
          demo: true,
          topicKey: "science:electricity:ohm-s-law",
        }),
      }) as never
    );
    assert.equal(demoRes.status, 200);
    const demoJson = (await demoRes.json()) as {
      teacherMemorySnapshot?: TeacherMemorySnapshot;
    };
    assert.equal(demoJson.teacherMemorySnapshot?.available, false);
    assert.equal(demoJson.teacherMemorySnapshot?.storageMode, "empty_unauthenticated");
    assert.equal(demoJson.teacherMemorySnapshot?.observedFacts.length, 0);
    assert.equal(demoJson.teacherMemorySnapshot?.inferredPreferences.length, 0);
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave5-6-teacher-memory.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-6-teacher-memory.test.ts", err);
  process.exit(1);
});
