import assert from "node:assert/strict";
import Module from "node:module";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import { clearTeachingResponseCacheForTests } from "../src/lib/teaching/teachingCache";
import {
  aggregateTrustedStudentTopicEvidence,
  loadTrustedStudentTopicEvidence,
} from "../src/lib/teaching/trustedStudentEvidence";
import {
  aggregateTrustedStrategyEffectiveness,
  loadTrustedStrategyEffectiveness,
} from "../src/lib/teaching/explanationEffectiveness";
import {
  clearConsumedAssessmentTokensForTests,
  verifyServerAssessmentRow,
  verifyServerStrategyOutcomeRow,
} from "../src/lib/teaching/serverEvidenceAttestation";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

/**
 * Wave 5.1 W5-06 Adversarial Multi-API Trust-Boundary Integration Suite.
 *
 * Exercises the REAL API route handlers together against a shared stateful
 * `student_learning_events` + `student_progress` store (with student_id RLS
 * scoping and unique `(student_id, client_event_id)` enforcement):
 *   - POST /api/learning/events
 *   - POST /api/progress
 *   - POST /api/quiz
 *   - POST /api/chat
 *
 * Verifies every required scenario A–H plus direct PostgREST forgery,
 * column tampering, fake client-invented questions, and W5-05 non-resolution:
 *   A. Forged `mistake_recorded` events via /api/learning/events (distinct IDs).
 *   B. Subsequent /api/chat vague wrong answer + inflated client counters -> `insufficient_evidence`.
 *   C. Forged `mistake_resolved` via /api/learning/events MUST NOT erase server-verified mistakes.
 *   D. Forged `quiz_attempt`, `spaced_review`, `strategy_feedback`, and `/api/progress` records
 *      MUST NOT establish authoritative diagnostic evidence or strategy boosts.
 *   E. Genuine server-verified assessment outcomes (/api/quiz -> /api/chat with valid token)
 *      DO contribute to diagnosis and escalate legitimately on repeated misses.
 *   F. Cross-student isolation: Student B cannot read, replay, or manipulate Student A's evidence.
 *   G. Demo sessions cannot create authoritative records or read authenticated evidence.
 *   H. Repeated legitimate assessment attempts are idempotent (zero double-counting).
 */

interface StoredEventRow {
  id: string;
  student_id: string;
  client_event_id: string | null;
  concept_key: string;
  class_number: number;
  subject_slug: string;
  chapter_slug: string;
  topic_slug: string;
  event_type: string;
  score: number | null;
  total_questions: number | null;
  accuracy_pct: number | null;
  had_high_confidence_miss: boolean;
  duration_seconds: number | null;
  metadata: Record<string, unknown>;
  occurred_at: string;
  created_at: string;
}

interface StoredProgressRow {
  id: string;
  student_id: string;
  class_id?: string | null;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  lesson_title: string;
  score: number;
  total_questions: number;
  xp: number;
  coins: number;
  completed_at: string;
}

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();

  const sharedLearningEvents: StoredEventRow[] = [];
  const sharedProgressRows: StoredProgressRow[] = [];
  let rowSeq = 1;

  let activeUser: { id: string; email: string } | null = null;
  let activeDemoSession: { topics: string[]; iat: number; exp: number } | null = null;

  /**
   * Realistic RLS-enforced Supabase table client bound to `rlsStudentId`.
   * Enforces `student_id === rlsStudentId` on SELECT/INSERT/UPDATE and unique
   * `(student_id, client_event_id)` on `student_learning_events`.
   */
  function createRlsSupabaseClient(rlsStudentId: string | null) {
    return {
      from(table: string) {
        if (table === "student_learning_events") {
          return {
            select() {
              const filters: Array<(r: StoredEventRow) => boolean> = [
                (r) => Boolean(rlsStudentId) && r.student_id === rlsStudentId,
              ];
              let orderAsc = false;
              let maxRows = 500;

              const exec = async () => {
                const matched = sharedLearningEvents
                  .filter((r) => filters.every((fn) => fn(r)))
                  .sort((a, b) => {
                    const diff = Date.parse(a.occurred_at) - Date.parse(b.occurred_at);
                    return orderAsc ? diff : -diff;
                  })
                  .slice(0, maxRows)
                  .map((r) => ({ ...r, metadata: structuredClone(r.metadata) }));
                return { data: matched, error: null };
              };

              const builder = {
                eq(col: string, val: unknown) {
                  filters.push(
                    (r) => (r as unknown as Record<string, unknown>)[col] === val
                  );
                  return builder;
                },
                in(col: string, vals: unknown[]) {
                  filters.push((r) =>
                    vals.includes((r as unknown as Record<string, unknown>)[col])
                  );
                  return builder;
                },
                gte(col: string, val: string) {
                  filters.push(
                    (r) =>
                      Date.parse(
                        String((r as unknown as Record<string, unknown>)[col] ?? "")
                      ) >= Date.parse(val)
                  );
                  return builder;
                },
                order(_col: string, opts?: { ascending?: boolean }) {
                  orderAsc = Boolean(opts?.ascending);
                  return builder;
                },
                limit(n: number) {
                  maxRows = n;
                  return exec();
                },
                then(
                  resolve: (v: { data: StoredEventRow[]; error: null }) => unknown,
                  reject?: (e: unknown) => unknown
                ) {
                  return exec().then(resolve, reject);
                },
              };
              return builder;
            },
            insert: async (rows: Array<Record<string, unknown>>) => {
              if (!rlsStudentId) {
                return { error: { code: "42501", message: "RLS denied: unauthenticated" } };
              }
              for (const row of rows) {
                if (row.student_id !== rlsStudentId) {
                  return { error: { code: "42501", message: "RLS denied: cross-student insert" } };
                }
                if (row.client_event_id) {
                  const dup = sharedLearningEvents.some(
                    (e) =>
                      e.student_id === row.student_id &&
                      e.client_event_id === row.client_event_id
                  );
                  if (dup) {
                    return {
                      error: {
                        code: "23505",
                        message:
                          'duplicate key value violates unique constraint "idx_student_learning_events_student_client_id"',
                      },
                    };
                  }
                }
              }
              const nowIso = new Date().toISOString();
              for (const row of rows) {
                sharedLearningEvents.push({
                  id: `evt-${rowSeq++}`,
                  student_id: String(row.student_id),
                  client_event_id:
                    typeof row.client_event_id === "string" ? row.client_event_id : null,
                  concept_key: String(row.concept_key),
                  class_number: Number(row.class_number),
                  subject_slug: String(row.subject_slug),
                  chapter_slug: String(row.chapter_slug),
                  topic_slug: String(row.topic_slug),
                  event_type: String(row.event_type),
                  score: typeof row.score === "number" ? row.score : null,
                  total_questions:
                    typeof row.total_questions === "number" ? row.total_questions : null,
                  accuracy_pct:
                    typeof row.accuracy_pct === "number" ? row.accuracy_pct : null,
                  had_high_confidence_miss: Boolean(row.had_high_confidence_miss),
                  duration_seconds:
                    typeof row.duration_seconds === "number" ? row.duration_seconds : null,
                  metadata: structuredClone(
                    (row.metadata as Record<string, unknown>) ?? {}
                  ),
                  occurred_at:
                    typeof row.occurred_at === "string" ? row.occurred_at : nowIso,
                  created_at: nowIso,
                });
              }
              return { error: null };
            },
          };
        }

        if (table === "student_progress") {
          return {
            select() {
              const filters: Array<(r: StoredProgressRow) => boolean> = [
                (r) => Boolean(rlsStudentId) && r.student_id === rlsStudentId,
              ];
              const exec = async () => ({
                data: sharedProgressRows.filter((r) => filters.every((f) => f(r))),
                error: null,
              });
              const builder = {
                eq(col: string, val: unknown) {
                  filters.push(
                    (r) => (r as unknown as Record<string, unknown>)[col] === val
                  );
                  return builder;
                },
                order() {
                  return exec();
                },
              };
              return builder;
            },
            insert: async (row: Record<string, unknown>) => {
              if (!rlsStudentId || row.student_id !== rlsStudentId) {
                return { error: { code: "42501", message: "RLS denied" } };
              }
              sharedProgressRows.push({
                id: `prog-${rowSeq++}`,
                student_id: String(row.student_id),
                class_id: typeof row.class_id === "string" ? row.class_id : null,
                subject_id: typeof row.subject_id === "string" ? row.subject_id : null,
                chapter_id: typeof row.chapter_id === "string" ? row.chapter_id : null,
                topic_id: typeof row.topic_id === "string" ? row.topic_id : null,
                lesson_title: String(row.lesson_title ?? ""),
                score: Number(row.score ?? 0),
                total_questions: Number(row.total_questions ?? 0),
                xp: Number(row.xp ?? 0),
                coins: Number(row.coins ?? 0),
                completed_at: new Date().toISOString(),
              });
              return { error: null };
            },
            update: () => ({
              eq: () => ({
                eq: async () => ({ error: null }),
              }),
            }),
          };
        }

        return {};
      },
    };
  }

  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  modProto._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: activeUser,
          supabase: createRlsSupabaseClient(activeUser?.id ?? null),
        }),
      };
    }
    if (request === "@/lib/security/demoSession") {
      return {
        MAX_DEMO_TOPICS: 3,
        readDemoSessionFromCookies: async () => activeDemoSession,
      };
    }
    if (request === "@/lib/ai/services/quizGenerator") {
      return {
        generateAdaptiveQuiz: async () => ({
          questions: [
            {
              id: "ohm-q1",
              question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
              options: ["3 A", "48 A", "16 A", "8 A"],
              answer: "3 A",
              difficulty: "medium",
              hint: "Use I = V / R.",
              explanation: "I = 12 / 4 = 3 A.",
            },
            {
              id: "ohm-q2",
              question: "Using Ohm's law, find current when V=20 V and R=5 Ω.",
              options: ["4 A", "100 A", "25 A", "15 A"],
              answer: "4 A",
              difficulty: "medium",
              hint: "Divide voltage by resistance.",
              explanation: "I = 20 / 5 = 4 A.",
            },
          ],
        }),
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => ({
          answer: "Let's carefully verify the step behind Ohm's law (I = V / R).",
          drawing: { type: "none" },
          boardInstruction: "I = V / R",
          animation: "none",
          continueLesson: true,
          microCheck: {
            question: "Which operation combines V and R to find current I?",
            hint: "Check V = I × R.",
          },
        }),
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const eventsRoute = await import("../app/api/learning/events/route");
    const progressRoute = await import("../app/api/progress/route");
    const quizRoute = await import("../app/api/quiz/route");
    const chatRoute = await import("../app/api/chat/route");

    const postEvents = async (body: Record<string, unknown>) => {
      const res = await eventsRoute.POST(
        new Request("http://127.0.0.1/api/learning/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      );
      return { status: res.status, json: (await res.json()) as Record<string, unknown> };
    };

    const postProgress = async (body: Record<string, unknown>) => {
      const res = await progressRoute.POST(
        new Request("http://127.0.0.1/api/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      );
      return { status: res.status, json: (await res.json()) as Record<string, unknown> };
    };

    const postQuiz = async (body: Record<string, unknown>) => {
      const res = await quizRoute.POST(
        new Request("http://127.0.0.1/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }) as never
      );
      return {
        status: res.status,
        json: (await res.json()) as {
          questions: Array<{
            id: string;
            question: string;
            answer: string;
            assessmentToken?: string;
          }>;
        },
      };
    };

    const postChat = async (body: Record<string, unknown>) => {
      const res = await chatRoute.POST(
        new Request("http://127.0.0.1/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }) as never
      );
      return {
        status: res.status,
        json: (await res.json()) as {
          teachingDecision?: {
            misconceptionState: string;
            requiresDiagnosticQuestion: boolean;
            requiresPrerequisiteRevision: boolean;
          };
          adaptiveExplanationPlan?: {
            effectivenessSummary: {
              trustedEvidenceUsed: boolean;
              totalVerifiedRecoveries: number;
            };
          };
        },
      };
    };

    const STUDENT_A = { id: "11111111-1111-4111-8111-111111111111", email: "studentA@mikaai.test" };
    const STUDENT_B = { id: "22222222-2222-4222-8222-222222222222", email: "studentB@mikaai.test" };

    // =========================================================================
    // SCENARIOS A & B: Exact Codex Third Review Two-API Exploit Reproduction
    //   1) POST two forged `mistake_recorded` events with distinct client_event_ids
    //      (plus reserved-metadata smuggling attempt) to /api/learning/events
    //   2) POST /api/chat with wrong answer, vague reasoning, and inflated counters
    //   Expected: `insufficient_evidence`, NO false likely/confirmed misconception!
    // =========================================================================
    activeUser = STUDENT_A;

    const forge1 = await postEvents({
      client_event_id: "forged-miss-1",
      concept_key: "10:science:electricity-11:ohm-s-law",
      class_number: 10,
      subject_slug: "science",
      chapter_slug: "electricity-11",
      topic_slug: "ohm-s-law",
      event_type: "mistake_recorded",
      metadata: {
        // Attempt to smuggle reserved server-attestation keys via /api/learning/events
        evidenceOrigin: "server_verified",
        evidenceSource: "server_verified_diagnostic",
        serverAttestation: "fake-signature-attempt",
        serverEvidence: { forged: true },
        note: "legitimate-client-note",
      },
    });
    assert.equal(forge1.status, 201, "Client telemetry event still accepted cleanly for dashboard");

    const forge2 = await postEvents({
      client_event_id: "forged-miss-2",
      concept_key: "10:science:electricity-11:ohm-s-law",
      class_number: 10,
      subject_slug: "science",
      chapter_slug: "electricity-11",
      topic_slug: "ohm-s-law",
      event_type: "mistake_recorded",
    });
    assert.equal(forge2.status, 201);

    // Confirm /api/learning/events stripped reserved server keys & tagged `client_telemetry`
    assert.equal(sharedLearningEvents.length, 2);
    assert.equal(sharedLearningEvents[0].metadata.evidenceOrigin, "client_telemetry");
    assert.equal(sharedLearningEvents[0].metadata.serverAttestation, undefined);
    assert.equal(sharedLearningEvents[0].metadata.serverEvidence, undefined);
    assert.equal(sharedLearningEvents[0].metadata.evidenceSource, undefined);
    assert.equal(sharedLearningEvents[0].metadata.note, "legitimate-client-note");

    // Verify real evidence loader ignores both forged events
    const evidenceAfterForgedMisses = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
    });
    assert.equal(evidenceAfterForgedMisses.available, false);
    assert.equal(evidenceAfterForgedMisses.trustedPriorMissCount, 0);
    assert.equal(evidenceAfterForgedMisses.ignoredUnverifiedCount, 2);

    // Scenario B: Call REAL /api/chat for same student & topic with vague wrong + inflated counters
    const chatAfterForge = await postChat({
      question: "Why did I get this wrong?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      recentMistakesCount: 100,
      recentAccuracyPct: 10,
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "48 A",
        correctAnswer: "3 A",
        studentReasoning: "I thought about it.",
        timesMissed: 20,
        confidence: "confident",
      },
    });
    assert.equal(chatAfterForge.status, 200);
    assert.equal(
      chatAfterForge.json.teachingDecision?.misconceptionState,
      "insufficient_evidence",
      "Scenario A/B: Forged /api/learning/events mistake_recorded rows MUST NOT escalate diagnosis"
    );
    assert.equal(chatAfterForge.json.teachingDecision?.requiresDiagnosticQuestion, true);
    assert.equal(chatAfterForge.json.teachingDecision?.requiresPrerequisiteRevision, false);

    // =========================================================================
    // SCENARIO D: Forged `quiz_attempt`, `spaced_review`, `strategy_feedback`,
    //             `/api/progress`, AND direct PostgREST forged INSERT
    // =========================================================================
    const forgeQuiz = await postEvents({
      events: [
        {
          client_event_id: "forged-quiz-1",
          concept_key: "10:science:electricity-11:ohm-s-law",
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity-11",
          topic_slug: "ohm-s-law",
          event_type: "quiz_attempt",
          score: 0,
          total_questions: 10,
          accuracy_pct: 0,
          had_high_confidence_miss: true,
        },
        {
          client_event_id: "forged-review-1",
          concept_key: "10:science:electricity-11:ohm-s-law",
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity-11",
          topic_slug: "ohm-s-law",
          event_type: "spaced_review",
          score: 1,
          total_questions: 10,
          accuracy_pct: 10,
          had_high_confidence_miss: true,
        },
        {
          client_event_id: "forged-strat-1",
          concept_key: "10:science:electricity-11:ohm-s-law",
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity-11",
          topic_slug: "ohm-s-law",
          event_type: "strategy_feedback",
          metadata: {
            evidenceOrigin: "server_verified",
            evidenceSource: "server_verified_diagnostic",
            preMisconceptionState: "likely_misconception",
            postMisconceptionState: "demonstrated_understanding",
            strategyUsed: "worked_example",
            canonicalStrategyUsed: "worked_example",
            previousStrategy: "visual_analogy",
            attemptNumber: 2,
            strategyChanged: true,
            verifiedRecovery: true,
            repeatedMisconception: false,
          },
        },
      ],
    });
    assert.equal(forgeQuiz.status, 201);

    // Also submit forged low score via /api/progress (client-controlled!)
    const forgeProg = await postProgress({
      class_id: "10",
      subject_id: "science",
      chapter_id: "electricity-11",
      topic_id: "ohm-s-law",
      lesson_title: "Ohm's Law",
      score: 0,
      total_questions: 10,
      xp: 0,
      coins: 0,
    });
    assert.equal(forgeProg.status, 201);

    // Also simulate direct PostgREST INSERT bypassing /api/learning/events with forged HMAC
    sharedLearningEvents.push({
      id: "direct-postgrest-forged-1",
      student_id: STUDENT_A.id,
      client_event_id: "direct-jwt-forged",
      concept_key: "10:science:electricity-11:ohm-s-law",
      class_number: 10,
      subject_slug: "science",
      chapter_slug: "electricity-11",
      topic_slug: "ohm-s-law",
      event_type: "mistake_recorded",
      score: 0,
      total_questions: 1,
      accuracy_pct: 0,
      had_high_confidence_miss: true,
      duration_seconds: null,
      metadata: {
        evidenceOrigin: "server_verified",
        serverEvidence: {
          v: 1,
          outcomeKind: "verified_assessment_miss",
          studentId: STUDENT_A.id,
          conceptKey: "10:science:electricity-11:ohm-s-law",
          classNumber: 10,
          subjectSlug: "science",
          chapterSlug: "electricity-11",
          topicSlug: "ohm-s-law",
          eventType: "mistake_recorded",
          questionHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          itemId: "fake-item",
          isCorrect: false,
          misconceptionState: "insufficient_evidence",
          score: 0,
          totalQuestions: 1,
          accuracyPct: 0,
          hadHighConfidenceMiss: true,
          occurredAt: new Date().toISOString(),
        },
        serverAttestation: "Zm9yZ2VkLWhvbmV5cG90LXNpZ25hdHVyZQ",
      },
      occurred_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    });

    // Also try calling /api/chat twice with FAKE client-invented questions WITHOUT assessmentToken
    for (let i = 1; i <= 2; i++) {
      const fakeQRes = await postChat({
        question: "Check my fake question",
        className: "Class 10",
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        answerEvaluation: {
          question: `Client invented fake question #${i}`,
          studentAnswer: "wrong",
          correctAnswer: "right",
          studentReasoning: "I thought about it.",
        },
      });
      assert.equal(fakeQRes.status, 200);
      assert.equal(fakeQRes.json.teachingDecision?.misconceptionState, "insufficient_evidence");
    }

    // Confirm ALL forged sources produced ZERO trusted evidence and ZERO effectiveness boost
    const evidenceAfterAllForgeries = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
    });
    assert.equal(evidenceAfterAllForgeries.available, false);
    assert.equal(evidenceAfterAllForgeries.trustedPriorMissCount, 0);
    assert.equal(evidenceAfterAllForgeries.trustedRecentAccuracyPct, null);

    const effAfterForgery = await loadTrustedStrategyEffectiveness({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      subjectSlug: "science",
    });
    assert.equal(effAfterForgery.available, false);
    assert.equal(effAfterForgery.totalVerifiedRecoveries, 0);

    const chatAfterAllForgeries = await postChat({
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
        studentReasoning: "I thought about it.",
      },
    });
    assert.equal(chatAfterAllForgeries.status, 200);
    assert.equal(
      chatAfterAllForgeries.json.teachingDecision?.misconceptionState,
      "insufficient_evidence",
      "Scenario D: Forged quiz/review/progress/PostgREST/tokenless attempts MUST NOT escalate diagnosis"
    );
    assert.equal(
      chatAfterAllForgeries.json.adaptiveExplanationPlan?.effectivenessSummary
        .trustedEvidenceUsed,
      false
    );

    // =========================================================================
    // SCENARIOS E & H: Genuine Server-Verified Assessment Outcomes (/api/quiz -> /api/chat)
    //                  + Idempotency on Replayed Attempts
    // =========================================================================
    const quizRes = await postQuiz({
      classNumber: 10,
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      difficulty: "medium",
      count: 2,
      language: "English",
    });
    assert.equal(quizRes.status, 200);
    assert.equal(quizRes.json.questions.length, 2);
    const [q1, q2] = quizRes.json.questions;
    assert.ok(q1.assessmentToken, "/api/quiz must issue server-signed assessmentToken");
    assert.ok(q2.assessmentToken, "/api/quiz must issue server-signed assessmentToken");

    // Legitimate Attempt 1 (wrong answer to server-issued q1)
    const legit1 = await postChat({
      question: "Check my quiz Q1 answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "48 A",
        correctAnswer: q1.answer,
        studentReasoning: "I thought about it.",
        assessmentToken: q1.assessmentToken,
        attemptId: "legit-attempt-1",
      },
    });
    assert.equal(legit1.status, 200);
    assert.equal(legit1.json.teachingDecision?.misconceptionState, "insufficient_evidence");

    // Scenario H (Idempotency): Replay exact same legitimate attempt 1 -> MUST NOT double-count!
    const legit1Replay = await postChat({
      question: "Check my quiz Q1 answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "48 A",
        correctAnswer: q1.answer,
        studentReasoning: "I thought about it.",
        assessmentToken: q1.assessmentToken,
        attemptId: "legit-attempt-1",
      },
    });
    assert.equal(legit1Replay.status, 200);

    const evidenceAfterReplay = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
    });
    assert.equal(evidenceAfterReplay.available, true);
    assert.equal(
      evidenceAfterReplay.trustedPriorMissCount,
      1,
      "Scenario H: Replaying identical legitimate attempt MUST be idempotent (count === 1, not 2)"
    );

    // Legitimate Attempt 2 (wrong answer to server-issued q2) -> now 2 genuine verified misses!
    const legit2 = await postChat({
      question: "Check my quiz Q2 answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q2.question,
        studentAnswer: "100 A",
        correctAnswer: q2.answer,
        studentReasoning: "I thought about it.",
        assessmentToken: q2.assessmentToken,
        attemptId: "legit-attempt-2",
      },
    });
    assert.equal(legit2.status, 200);

    const evidenceAfterTwoLegit = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
    });
    assert.equal(evidenceAfterTwoLegit.trustedPriorMissCount, 2);
    assert.equal(evidenceAfterTwoLegit.trustedRecentAccuracyPct, 0);

    // Scenario E: Subsequent vague wrong answer now legitimately escalates using 2 server-verified misses!
    const escalated = await postChat({
      question: "Why did I miss again?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "16 A",
        correctAnswer: q1.answer,
        studentReasoning: "I thought about it.",
      },
    });
    assert.equal(escalated.status, 200);
    assert.equal(
      escalated.json.teachingDecision?.misconceptionState,
      "likely_misconception",
      "Scenario E: Two genuine server-verified prior misses MUST escalate legitimately to likely_misconception"
    );
    assert.equal(escalated.json.teachingDecision?.requiresPrerequisiteRevision, true);

    // =========================================================================
    // SCENARIO C: Forged `mistake_resolved` MUST NOT erase server-verified mistakes!
    //             AND W5-05 generic-vocab correct answer MUST NOT erase them either!
    // =========================================================================
    const futureTs = new Date(Date.now() + 60_000).toISOString();
    const forgeResolve = await postEvents({
      client_event_id: "forged-resolve-1",
      concept_key: "10:science:electricity:ohm-s-law",
      class_number: 10,
      subject_slug: "science",
      chapter_slug: "electricity",
      topic_slug: "ohm-s-law",
      event_type: "mistake_resolved",
      occurred_at: futureTs,
      metadata: {
        evidenceOrigin: "server_verified",
        serverAttestation: "fake-resolve-sig",
      },
    });
    assert.equal(forgeResolve.status, 201);

    // Also try W5-05 generic vocab on server-issued q1 -> must NOT resolve verified mistakes!
    const genericVocabTry = await postChat({
      question: "Check my answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "3 A",
        correctAnswer: q1.answer,
        studentReasoning: "Because current, resistance, and voltage are in the circuit.",
        assessmentToken: q1.assessmentToken,
        attemptId: "generic-try-1",
      },
    });
    assert.equal(genericVocabTry.json.teachingDecision?.misconceptionState, "insufficient_evidence");

    // Verify the 2 genuine server-verified mistakes are STILL intact!
    const evidenceAfterForgedResolve = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
    });
    assert.equal(
      evidenceAfterForgedResolve.trustedPriorMissCount,
      2,
      "Scenario C: Forged mistake_resolved & unverified generic vocab MUST NOT erase server-verified mistakes"
    );

    const stillEscalated = await postChat({
      question: "Check again",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "8 A",
        correctAnswer: q1.answer,
        studentReasoning: "I thought about it.",
      },
    });
    assert.equal(stillEscalated.json.teachingDecision?.misconceptionState, "likely_misconception");

    // Tampering check: direct forged row fails, genuine signed row passes, and mutating any DB column invalidates HMAC!
    const forgedDirectRow = sharedLearningEvents.find(
      (r) => r.id === "direct-postgrest-forged-1"
    );
    assert.ok(forgedDirectRow);
    assert.equal(verifyServerAssessmentRow(forgedDirectRow, STUDENT_A.id), null);

    const realSignedRow = sharedLearningEvents.find(
      (r) =>
        r.client_event_id?.startsWith("srv-assess-") &&
        r.metadata.evidenceOrigin === "server_verified" &&
        r.event_type === "mistake_recorded"
    );
    assert.ok(realSignedRow);
    assert.ok(verifyServerAssessmentRow(realSignedRow, STUDENT_A.id));
    assert.equal(
      verifyServerAssessmentRow({ ...realSignedRow, topic_slug: "different-topic" }, STUDENT_A.id),
      null,
      "Tampering topic_slug on signed row MUST invalidate HMAC attestation"
    );
    assert.equal(
      verifyServerAssessmentRow({ ...realSignedRow, event_type: "mistake_resolved" }, STUDENT_A.id),
      null,
      "Tampering event_type on signed row MUST invalidate HMAC attestation"
    );

    // =========================================================================
    // SCENARIO F: Cross-Student Isolation & Cross-Account Token/Row Replay Defense
    // =========================================================================
    activeUser = STUDENT_B;

    // Student B cannot see Student A's verified misses
    const studentBChat = await postChat({
      question: "Why did I miss this?",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "48 A",
        correctAnswer: q1.answer,
        studentReasoning: "I thought about it.",
        // Student B tries replaying Student A's server-issued assessmentToken!
        assessmentToken: q1.assessmentToken,
        attemptId: "stolen-token-attempt",
      },
    });
    assert.equal(studentBChat.status, 200);
    assert.equal(
      studentBChat.json.teachingDecision?.misconceptionState,
      "insufficient_evidence",
      "Scenario F: Student B MUST NOT inherit Student A's verified evidence"
    );

    // Confirm Student B's stolen token attempt persisted ZERO server_verified rows
    const studentBVerifiedRows = sharedLearningEvents.filter(
      (r) => r.student_id === STUDENT_B.id && r.metadata.evidenceOrigin === "server_verified"
    );
    assert.equal(
      studentBVerifiedRows.length,
      0,
      "Scenario F: Student B MUST NOT be able to persist verified records using Student A's assessmentToken"
    );

    // Cross-account metadata copy replay: Student B copies Student A's exact signed metadata into Student B's row
    const replayedRowForB: StoredEventRow = {
      ...realSignedRow,
      id: "cross-account-replay",
      student_id: STUDENT_B.id,
    };
    assert.equal(
      verifyServerAssessmentRow(replayedRowForB, STUDENT_B.id),
      null,
      "Scenario F: Copying Student A's signed metadata into Student B's row MUST fail HMAC studentId binding"
    );

    // =========================================================================
    // SCENARIO G: Demo Sessions Cannot Create Authoritative Records or Load Auth History
    // =========================================================================
    const verifiedCountBeforeDemo = sharedLearningEvents.filter(
      (r) => r.metadata.evidenceOrigin === "server_verified"
    ).length;

    activeUser = null;
    activeDemoSession = {
      topics: ["science:electricity:ohm-s-law"],
      iat: Date.now() - 1000,
      exp: Date.now() + 60_000,
    };

    const demoChat = await postChat({
      question: "Check my Ohm's law answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      demo: true,
      topicKey: "science:electricity:ohm-s-law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "48 A",
        correctAnswer: q1.answer,
        studentReasoning: "I thought about it.",
        assessmentToken: q1.assessmentToken,
        attemptId: "demo-attempt-1",
      },
    });
    assert.equal(demoChat.status, 200);
    assert.equal(demoChat.json.teachingDecision?.misconceptionState, "insufficient_evidence");
    assert.equal(
      sharedLearningEvents.filter((r) => r.metadata.evidenceOrigin === "server_verified")
        .length,
      verifiedCountBeforeDemo,
      "Scenario G: Demo session MUST NEVER persist authoritative evidence records"
    );

    // =========================================================================
    // SCENARIO I: Single-Use Token Replay, Cross-Instance Serverless Replay,
    //             Direct PostgREST NULL / Mutated-Column Replay & Deduplication
    // =========================================================================
    activeUser = STUDENT_A;
    activeDemoSession = null;
    await new Promise((r) => setTimeout(r, 10));

    // I.1: Replaying ALREADY-CONSUMED `q1.assessmentToken` even with valid reasoning MUST NOT resolve misses!
    const consumedReplayAttempt = await postChat({
      question: "Let me replay my old Q1 token to erase misses!",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "3 A",
        correctAnswer: q1.answer,
        studentReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
        assessmentToken: q1.assessmentToken,
        attemptId: "attacker-replayed-q1-token",
      },
    });
    assert.equal(consumedReplayAttempt.status, 200);
    const evidenceAfterConsumedReplay = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
    });
    assert.equal(
      evidenceAfterConsumedReplay.trustedPriorMissCount,
      2,
      "Scenario I.1: Replaying an already-consumed assessmentToken MUST NOT resolve prior verified misses"
    );

    // I.2: Cross-instance serverless replay (simulate fresh Lambda instance with empty RAM!)
    const verifiedRowsBeforeCrossInstance = sharedLearningEvents.filter(
      (r) => r.student_id === STUDENT_A.id && r.metadata.evidenceOrigin === "server_verified"
    ).length;
    clearConsumedAssessmentTokensForTests(); // Simulate a completely separate serverless cold-start instance!

    const crossInstanceReplay = await postChat({
      question: "Replay Q1 token on a second serverless instance with a new attemptId!",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: q1.question,
        studentAnswer: "99 A",
        correctAnswer: q1.answer,
        studentReasoning: "I thought about it.",
        assessmentToken: q1.assessmentToken,
        attemptId: "attacker-fresh-instance-attempt-999",
      },
    });
    assert.equal(crossInstanceReplay.status, 200);
    assert.equal(
      sharedLearningEvents.filter(
        (r) => r.student_id === STUDENT_A.id && r.metadata.evidenceOrigin === "server_verified"
      ).length,
      verifiedRowsBeforeCrossInstance,
      "Scenario I.2: Replaying a token on a fresh serverless instance MUST NOT insert a second assessment or strategy row"
    );

    // I.3: Direct PostgREST valid-HMAC copy with NULL or new client_event_id MUST fail on BOTH assessment & strategy rows!
    assert.equal(
      verifyServerAssessmentRow({ ...realSignedRow, client_event_id: null }, STUDENT_A.id),
      null,
      "Scenario I.3: Copied assessment signature with client_event_id = null MUST fail verification"
    );
    assert.equal(
      verifyServerAssessmentRow(
        { ...realSignedRow, client_event_id: "attacker-new-event-id" },
        STUDENT_A.id
      ),
      null,
      "Scenario I.3: Copied assessment signature with mutated client_event_id MUST fail verification"
    );

    const realStrategyRow = sharedLearningEvents.find(
      (r) =>
        r.student_id === STUDENT_A.id &&
        r.event_type === "strategy_feedback" &&
        r.metadata.evidenceOrigin === "server_verified"
    );
    assert.ok(realStrategyRow, "Expected a server-verified strategy_feedback row from legitimate attempts");
    assert.ok(verifyServerStrategyOutcomeRow(realStrategyRow, STUDENT_A.id));
    assert.equal(
      verifyServerStrategyOutcomeRow({ ...realStrategyRow, client_event_id: null }, STUDENT_A.id),
      null,
      "Scenario I.3: Copied strategy signature with client_event_id = null MUST fail verification"
    );
    assert.equal(
      verifyServerStrategyOutcomeRow(
        { ...realStrategyRow, client_event_id: "attacker-new-strat-id" },
        STUDENT_A.id
      ),
      null,
      "Scenario I.3: Copied strategy signature with mutated client_event_id MUST fail verification"
    );
    assert.equal(
      verifyServerStrategyOutcomeRow(
        {
          ...realStrategyRow,
          class_number: 8,
          chapter_slug: "fractions",
          topic_slug: "comparing-fractions",
          concept_key: "8:science:fractions:comparing-fractions",
        },
        STUDENT_A.id
      ),
      null,
      "Scenario I.3: Copied strategy signature with mutated curriculum columns MUST fail verification"
    );

    // I.4: Aggregator-level deduplication prevents double-counting even if identical verified rows repeat
    const dedupAssessmentEvidence = aggregateTrustedStudentTopicEvidence({
      rows: [realSignedRow, realSignedRow],
      userId: STUDENT_A.id,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
    });
    assert.equal(
      dedupAssessmentEvidence.trustedPriorMissCount,
      1,
      "Scenario I.4: Duplicate copies of the same verified assessment row MUST count at most once"
    );
    const dedupStrategyProfile = aggregateTrustedStrategyEffectiveness(
      [realStrategyRow, realStrategyRow],
      { subjectSlug: "science", expectedStudentId: STUDENT_A.id }
    );
    const stratCounts = Object.values(dedupStrategyProfile.byStrategy);
    assert.equal(
      stratCounts.reduce((acc, s) => acc + s.totalDiagnosticAttempts, 0),
      1,
      "Scenario I.4: Duplicate copies of the same verified strategy row MUST count at most once"
    );

    // I.5: Cross-instance replay after W5-05 unverified_correct_skipped MUST ALSO be blocked!
    const vocabQuiz = await postQuiz({
      classNumber: 10,
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      difficulty: "medium",
      count: 1,
      language: "English",
    });
    assert.equal(vocabQuiz.status, 200);
    const qVocab = vocabQuiz.json.questions[0];
    assert.ok(qVocab?.assessmentToken);

    // Wrong-student attempt MUST NOT DoS-consume Student A's fresh token
    activeUser = STUDENT_B;
    await postChat({
      question: "Try stealing fresh token",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: qVocab.question,
        studentAnswer: "3 A",
        correctAnswer: qVocab.answer,
        studentReasoning: "I = V / R = 12 / 4 = 3 A.",
        assessmentToken: qVocab.assessmentToken,
      },
    });

    // Student A burns `qVocab.assessmentToken` with generic vocab (unverified_correct_skipped)
    activeUser = STUDENT_A;
    await postChat({
      question: "Check my vocab answer",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: qVocab.question,
        studentAnswer: "3 A",
        correctAnswer: qVocab.answer,
        studentReasoning: "Because current, resistance, and voltage are in the circuit.",
        assessmentToken: qVocab.assessmentToken,
      },
    });

    // Now clear RAM to simulate a second serverless instance and replay `qVocab.assessmentToken` with real reasoning!
    clearConsumedAssessmentTokensForTests();
    await new Promise((r) => setTimeout(r, 10));
    await postChat({
      question: "Replay burned vocab token on fresh instance with real reasoning!",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: qVocab.question,
        studentAnswer: "3 A",
        correctAnswer: qVocab.answer,
        studentReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
        assessmentToken: qVocab.assessmentToken,
      },
    });

    const evidenceAfterBurnedVocabReplay = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
    });
    assert.equal(
      evidenceAfterBurnedVocabReplay.trustedPriorMissCount,
      2,
      "Scenario I.5: Replaying a token already burned by an unverified attempt across serverless instances MUST NOT resolve misses"
    );

    // =========================================================================
    // BONUS CHECK: Genuine Fresh Server-Issued Verification Question Resolves Misses
    // =========================================================================
    const followupQuiz = await postQuiz({
      classNumber: 10,
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      difficulty: "medium",
      count: 1,
      language: "English",
    });
    assert.equal(followupQuiz.status, 200);
    const qFollowup = followupQuiz.json.questions[0];
    assert.ok(qFollowup?.assessmentToken, "Fresh follow-up quiz must issue a new single-use assessmentToken");
    await new Promise((r) => setTimeout(r, 10));

    const genuineResolve = await postChat({
      question: "Now I understand Ohm's law — check my reasoning!",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      answerEvaluation: {
        question: qFollowup.question,
        studentAnswer: "3 A",
        correctAnswer: qFollowup.answer,
        studentReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
        assessmentToken: qFollowup.assessmentToken,
        attemptId: "genuine-resolve-1",
      },
    });
    assert.equal(genuineResolve.status, 200);
    assert.equal(
      genuineResolve.json.teachingDecision?.misconceptionState,
      "demonstrated_understanding"
    );

    const evidenceAfterGenuineResolve = await loadTrustedStudentTopicEvidence({
      supabase: createRlsSupabaseClient(STUDENT_A.id),
      userId: STUDENT_A.id,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
    });
    assert.equal(
      evidenceAfterGenuineResolve.trustedPriorMissCount,
      0,
      "Genuine server-verified demonstrated_understanding with fresh single-use token MUST legitimately resolve prior verified misses"
    );
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave5-w506-trust-boundary.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-w506-trust-boundary.test.ts", err);
  process.exit(1);
});
