/**
 * Wave 5 Complete Remediation — Gate B Verification Suite (AUDIT-03, AUDIT-04, AUDIT-07)
 *
 * Verifies:
 *  1. AUDIT-03: End-to-end server `assessmentToken` issuance (`/api/lesson`, `/api/quiz`,
 *     safe re-issuance on `/api/lesson/translate`), authoritative quiz grading (`PUT /api/quiz`),
 *     expired/wrong-student/duplicate-retry handling, `followUpToken` -> `/api/chat` persistence,
 *     and Classroom UI wiring (in-memory only, zero localStorage/sessionStorage persistence).
 *  2. AUDIT-04: Pre-decision token verification blocks tokenless/forged `answerEvaluation` turns
 *     from promoting `verificationReport.masteryAudit`, clearing unresolved high-confidence misses,
 *     or advertising `advance_with_challenge` while keeping coaching helpful.
 *  3. AUDIT-07: `/api/chat` ignores client-supplied `masteryState` and derives authoritative
 *     mastery strictly from server-verified DB evidence (blocking client escalation to `"extended"`
 *     while legitimately honoring real server-verified mastered rows).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import { clearTeachingResponseCacheForTests } from "../src/lib/teaching/teachingCache";
import {
  buildSignedServerAssessmentRow,
  clearConsumedAssessmentTokensForTests,
  issueServerAssessmentToken,
  verifyServerAssessmentToken,
} from "../src/lib/teaching/serverEvidenceAttestation";
import { FuturisticQuizPanel } from "../src/components/classroom/futuristic/FuturisticQuizPanel";
import type { Lesson } from "../src/lib/ai/types";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";
process.env.DIAGNOSTIC_EVIDENCE_SECRET ||= "gate-b-test-evidence-secret-32-chars!!";
process.env.DIAGNOSTIC_EVIDENCE_KEY_VERSION ||= "v-gateb";

interface StoredRow {
  student_id: string;
  event_type: string;
  class_number: number | null;
  subject_slug: string | null;
  chapter_slug: string | null;
  topic_slug: string | null;
  occurred_at: string;
  client_event_id: string | null;
  metadata: Record<string, unknown>;
}

function createInMemorySupabase(store: StoredRow[]) {
  return {
    from(table: string) {
      assert.equal(table, "student_learning_events");
      let rows = [...store];
      const chain: Record<string, unknown> = {
        select() {
          return chain;
        },
        eq(col: string, val: unknown) {
          rows = rows.filter((r) => (r as unknown as Record<string, unknown>)[col] === val);
          return chain;
        },
        in(col: string, vals: unknown[]) {
          const set = new Set(vals);
          rows = rows.filter((r) => set.has((r as unknown as Record<string, unknown>)[col]));
          return chain;
        },
        filter(col: string, op: string, val: unknown) {
          if (col === "metadata->>evidenceOrigin" && op === "eq") {
            rows = rows.filter((r) => r.metadata?.evidenceOrigin === val);
          }
          return chain;
        },
        like(col: string, pattern: string) {
          const prefix = pattern.replace(/%$/, "");
          rows = rows.filter((r) => {
            const v = (r as unknown as Record<string, unknown>)[col];
            return typeof v === "string" && v.startsWith(prefix);
          });
          return chain;
        },
        lte(col: string, val: string) {
          rows = rows.filter((r) => {
            const v = (r as unknown as Record<string, unknown>)[col];
            return typeof v === "string" && v <= val;
          });
          return chain;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          const asc = opts?.ascending ?? true;
          rows.sort((a, b) => {
            const av = String((a as unknown as Record<string, unknown>)[col] ?? "");
            const bv = String((b as unknown as Record<string, unknown>)[col] ?? "");
            return asc ? av.localeCompare(bv) : bv.localeCompare(av);
          });
          return chain;
        },
        range(from: number, to: number) {
          return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
        },
        limit(n: number) {
          return Promise.resolve({ data: rows.slice(0, n), error: null });
        },
        insert(payload: StoredRow | StoredRow[]) {
          const items = Array.isArray(payload) ? payload : [payload];
          for (const item of items) {
            const dup = store.some(
              (r) =>
                r.student_id === item.student_id &&
                r.client_event_id &&
                item.client_event_id &&
                r.client_event_id === item.client_event_id
            );
            if (dup) {
              return Promise.resolve({
                error: { code: "23505", message: "duplicate key value violates unique constraint" },
              });
            }
          }
          store.push(...items);
          return Promise.resolve({ error: null });
        },
      };
      return chain;
    },
  };
}

function sampleLesson(): Lesson {
  return {
    title: "Ohm's Law",
    introduction: "Let us understand how voltage, current, and resistance relate.",
    greeting: "Hello! Welcome to Ohm's Law.",
    teachingSteps: [
      {
        title: "Step 1: Define Ohm's Law",
        teacherSpeech: "Voltage equals current times resistance: V = I × R.",
        boardInstruction: "Write Ohm's law on the board.",
        boardContent: "V = I × R",
        animation: "draw",
        duration: 12,
        question: "Using Ohm's law, find current when V = 12 V and R = 4 Ω.",
        options: ["3 A", "48 A", "8 A", "16 A"],
        correctAnswer: "3 A",
        celebration: "Well done!",
      },
      {
        title: "Step 2: Summary",
        teacherSpeech: "Always check SI units.",
        boardInstruction: "Highlight SI units.",
        boardContent: "I in amperes (A)",
        animation: "highlight",
        duration: 10,
        question: "",
        options: [],
        correctAnswer: "",
        celebration: "",
      },
    ],
    keyPoints: ["V = I × R", "I = V / R"],
    examples: ["Torch bulb: V = 6 V, R = 3 Ω -> I = 2 A"],
    commonMistakes: [
      {
        id: "cm-ohm-1",
        mistake: "Multiplying V and R",
        whyItIsWrong: "Current decreases when resistance increases.",
        correctApproach: "Divide V by R to find I.",
      },
    ],
    understandingCheck: {
      question: "Find current when V = 10 V and R = 5 Ω.",
      answer: "2 A",
      hint: "Use I = V / R.",
    },
    quiz: [
      {
        question: "Using Ohm's law, find current when V = 12 V and R = 4 Ω.",
        options: ["3 A", "48 A", "8 A", "16 A"],
        answer: "3 A",
      },
      {
        question: "If V = 20 V and R = 5 Ω, what is the electric current?",
        options: ["4 A", "100 A", "15 A", "25 A"],
        answer: "4 A",
      },
    ],
    summary: "Current is directly proportional to potential difference.",
    completionMessage: "Great work!",
    goodbyeMessage: "See you next time!",
  } as unknown as Lesson;
}

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();
  clearConsumedAssessmentTokensForTests();

  let mockUser: { id: string; email?: string } | null = null;
  let mockStore: StoredRow[] = [];
  let mockDemoSession: { topics: string[] } | null = null;

  const modProto = Module as unknown as {
    _load: (req: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server" || request.endsWith("/lib/supabase/server")) {
      return {
        getAuthenticatedUser: async () => ({
          user: mockUser,
          supabase: createInMemorySupabase(mockStore),
        }),
      };
    }
    if (
      request === "@/lib/teaching/serverEvidenceClient" ||
      request.endsWith("/lib/teaching/serverEvidenceClient")
    ) {
      const actual = origLoad.call(this, request, parent, isMain) as Record<string, unknown>;
      return {
        ...actual,
        resolveServerEvidenceWriteClient: (fallback: unknown) => fallback,
      };
    }
    if (request === "@/lib/cache/lessonCache" || request.endsWith("/lib/cache/lessonCache")) {
      return {
        getLesson: async () => sampleLesson(),
      };
    }
    if (
      request === "@/lib/ai/services/lessonTranslator" ||
      request.endsWith("/lib/ai/services/lessonTranslator")
    ) {
      return {
        translateLessonPreservingStructure: async ({
          sourceLesson,
          targetLanguage,
        }: {
          sourceLesson: Lesson;
          targetLanguage: string;
        }) => ({
          cacheHit: false,
          lesson: {
            ...sourceLesson,
            title: `${sourceLesson.title} (${targetLanguage})`,
            teachingSteps: sourceLesson.teachingSteps.map((s) => ({
              ...s,
              question: s.question ? `[${targetLanguage}] ${s.question}` : s.question,
              correctAnswer: s.correctAnswer,
            })),
            quiz: sourceLesson.quiz.map((q) => ({
              ...q,
              question: `[${targetLanguage}] ${q.question}`,
              answer: q.answer,
            })),
          },
        }),
      };
    }
    if (
      request === "@/lib/security/demoSession" ||
      request.endsWith("/lib/security/demoSession")
    ) {
      const actual = origLoad.call(this, request, parent, isMain) as Record<string, unknown>;
      return {
        ...actual,
        readDemoSessionFromCookies: async () => mockDemoSession,
      };
    }
    if (request === "@/lib/ai/provider" || request.endsWith("/lib/ai/provider")) {
      return {
        generateStructuredGeminiJson: async () => ({
          answer: "Let us inspect Ohm's law step by step using I = V / R.",
          keyPoints: ["I = V / R", "Check SI units (A, V, Ω)"],
          strategyUsed: "step_by_step_scaffolding",
          microCheck: { question: "What happens to I if R doubles?", hint: "Compare V/R and V/(2R)." },
          boardHighlights: ["V = I × R"],
          encouragement: "Keep reasoning clearly!",
        }),
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const lessonRoute = await import("../app/api/lesson/route");
    const translateRoute = await import("../app/api/lesson/translate/route");
    const quizRoute = await import("../app/api/quiz/route");
    const chatRoute = await import("../app/api/chat/route");

    const { NextRequest } = await import("next/server");

    const postJson = async (
      handler: (req: InstanceType<typeof NextRequest>) => Promise<Response>,
      url: string,
      body: Record<string, unknown>,
      method = "POST"
    ) => {
      const req = new NextRequest(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const res = await handler(req);
      return { status: res.status, json: (await res.json()) as Record<string, unknown> };
    };

    // =========================================================================
    // 1. AUDIT-03: /api/lesson mints assessmentTokens on quiz, teachingSteps,
    //    and understandingCheck for authenticated students — NEVER for demo.
    // =========================================================================
    mockUser = { id: "student-gateb-1", email: "gateb@example.com" };
    mockStore = [];

    const lessonRes = await postJson(lessonRoute.POST, "http://localhost/api/lesson", {
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      topicSlug: "ohm-s-law",
      language: "English",
    });
    assert.equal(lessonRes.status, 200);
    const issuedLesson = lessonRes.json as unknown as Lesson;
    assert.ok(issuedLesson.quiz[0]?.assessmentToken, "Quiz Q1 must receive server assessmentToken");
    assert.ok(issuedLesson.quiz[1]?.assessmentToken, "Quiz Q2 must receive server assessmentToken");
    assert.ok(
      issuedLesson.teachingSteps[0]?.assessmentToken,
      "Teaching step with quick check must receive server assessmentToken"
    );
    assert.equal(
      issuedLesson.teachingSteps[1]?.assessmentToken,
      undefined,
      "Teaching step without quick check must not receive an assessmentToken"
    );
    assert.ok(
      (
        (issuedLesson as unknown as { understandingCheck?: { assessmentToken?: string } })
          .understandingCheck
      )?.assessmentToken,
      "understandingCheck must receive server assessmentToken"
    );

    // Demo user MUST NEVER receive assessment tokens
    mockUser = null;
    mockDemoSession = { topics: ["science:electricity-11:ohm-s-law"] };
    const demoLessonRes = await postJson(lessonRoute.POST, "http://localhost/api/lesson", {
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      topicSlug: "ohm-s-law",
      demo: true,
      topicKey: "science:electricity-11:ohm-s-law",
      language: "English",
    });
    assert.equal(demoLessonRes.status, 200);
    const demoLesson = demoLessonRes.json as unknown as Lesson;
    assert.equal(demoLesson.quiz[0]?.assessmentToken, undefined, "Demo must NEVER receive tokens");
    assert.equal(
      demoLesson.teachingSteps[0]?.assessmentToken,
      undefined,
      "Demo teachingStep must NEVER receive tokens"
    );

    // =========================================================================
    // 2. AUDIT-03: /api/lesson/translate safely re-issues tokens ONLY when
    //    sourceLesson carried a valid server token for THIS student & topic.
    // =========================================================================
    mockUser = { id: "student-gateb-1", email: "gateb@example.com" };
    mockDemoSession = null;

    const translatedOk = await postJson(
      translateRoute.POST,
      "http://localhost/api/lesson/translate",
      {
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        topicSlug: "ohm-s-law",
        targetLanguage: "Hindi",
        sourceLesson: issuedLesson as unknown as Record<string, unknown>,
      }
    );
    assert.equal(translatedOk.status, 200);
    const translatedLesson = translatedOk.json.lesson as Lesson;
    assert.ok(
      translatedLesson.quiz[0]?.assessmentToken,
      "Valid sourceLesson quiz token must re-issue a translated assessmentToken"
    );
    assert.ok(
      translatedLesson.teachingSteps[0]?.assessmentToken,
      "Valid sourceLesson step check token must re-issue a translated assessmentToken"
    );
    // Verify the translated token matches the translated question text!
    const verifiedTranslated = verifyServerAssessmentToken({
      token: translatedLesson.quiz[0].assessmentToken!,
      studentId: "student-gateb-1",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: translatedLesson.quiz[0].question,
      expectedAnswer: translatedLesson.quiz[0].answer,
      consume: false,
    });
    assert.ok(verifiedTranslated, "Translated token must verify against translated question text");

    // Forged client sourceLesson WITHOUT valid server token MUST NOT become a minting oracle!
    const forgedSourceLesson = sampleLesson();
    const translatedForged = await postJson(
      translateRoute.POST,
      "http://localhost/api/lesson/translate",
      {
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        topicSlug: "ohm-s-law",
        targetLanguage: "Hindi",
        sourceLesson: forgedSourceLesson as unknown as Record<string, unknown>,
      }
    );
    assert.equal(translatedForged.status, 200);
    const forgedOut = translatedForged.json.lesson as Lesson;
    assert.equal(
      forgedOut.quiz[0]?.assessmentToken,
      undefined,
      "Translate endpoint must NEVER mint assessmentToken for unattested sourceLesson"
    );

    // Cross-student token on sourceLesson MUST NOT re-issue a token for Student B!
    mockUser = { id: "student-gateb-attacker", email: "attacker@example.com" };
    const translatedCrossStudent = await postJson(
      translateRoute.POST,
      "http://localhost/api/lesson/translate",
      {
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        topicSlug: "ohm-s-law",
        targetLanguage: "Hinglish",
        sourceLesson: issuedLesson as unknown as Record<string, unknown>,
      }
    );
    assert.equal(translatedCrossStudent.status, 200);
    assert.equal(
      (translatedCrossStudent.json.lesson as Lesson).quiz[0]?.assessmentToken,
      undefined,
      "Translate endpoint must NEVER re-issue Student A's token for Student B"
    );

    // =========================================================================
    // 3. AUDIT-03: PUT /api/quiz authoritative grading, DB persistence,
    //    expired/wrong-student rejection, idempotent network retry, and
    //    followUpToken -> POST /api/chat verified resolution!
    // =========================================================================
    mockUser = { id: "student-gateb-1", email: "gateb@example.com" };
    mockStore = [];

    const gradeRes = await postJson(
      quizRoute.PUT,
      "http://localhost/api/quiz",
      {
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        topicSlug: "ohm-s-law",
        language: "English",
        submissions: [
          {
            question: issuedLesson.quiz[0].question,
            expectedAnswer: issuedLesson.quiz[0].answer,
            studentAnswer: "48 A", // wrong!
            studentReasoning: "I multiplied voltage 12 by resistance 4 to get 48 A.",
            confidence: "confident",
            assessmentToken: issuedLesson.quiz[0].assessmentToken!,
          },
          {
            question: issuedLesson.quiz[1].question,
            expectedAnswer: issuedLesson.quiz[1].answer,
            studentAnswer: "4 A", // right + valid working!
            studentReasoning: "By Ohm's law I = V / R = 20 / 5 = 4 A.",
            confidence: "confident",
            assessmentToken: issuedLesson.quiz[1].assessmentToken!,
          },
        ],
      },
      "PUT"
    );
    assert.equal(gradeRes.status, 200);
    assert.equal(gradeRes.json.ok, true);
    assert.equal(gradeRes.json.score, 1);
    assert.equal(gradeRes.json.total, 2);
    assert.equal(gradeRes.json.verifiedPersistedCount, 2);
    const gradeResults = gradeRes.json.results as Array<{
      isCorrect: boolean;
      recorded: boolean;
      deduplicated: boolean;
      tokenValid: boolean;
      tokenExpired: boolean;
      followUpToken: string | null;
    }>;
    assert.equal(gradeResults[0].isCorrect, false);
    assert.equal(gradeResults[0].recorded, true);
    assert.equal(gradeResults[0].tokenValid, true);
    assert.ok(gradeResults[0].followUpToken, "Missed quiz item must mint single-use followUpToken");
    assert.equal(gradeResults[1].isCorrect, true);
    assert.equal(gradeResults[1].recorded, true);
    assert.ok(gradeResults[1].followUpToken, "Correct quiz item must also mint followUpToken");
    assert.equal(mockStore.length, 2, "PUT /api/quiz must persist 2 HMAC-signed server_verified rows");
    assert.equal(mockStore[0].metadata.evidenceOrigin, "server_verified");

    // Duplicate network retry of the exact same quiz token -> deduplicated, never double-counted
    const dupRetry = await postJson(
      quizRoute.PUT,
      "http://localhost/api/quiz",
      {
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        topicSlug: "ohm-s-law",
        language: "English",
        submissions: [
          {
            question: issuedLesson.quiz[0].question,
            expectedAnswer: issuedLesson.quiz[0].answer,
            studentAnswer: "48 A",
            assessmentToken: issuedLesson.quiz[0].assessmentToken!,
          },
        ],
      },
      "PUT"
    );
    assert.equal(dupRetry.status, 200);
    const dupRow = (dupRetry.json.results as Array<{ deduplicated: boolean; recorded: boolean; followUpToken: string | null }>)[0];
    assert.equal(dupRow.deduplicated, true, "Network retry must be cleanly deduplicated");
    assert.equal(dupRow.recorded, false, "Deduplicated retry must not write a duplicate row");
    assert.equal(dupRow.followUpToken, null, "Duplicate retry must NOT mint an extra followUpToken");
    assert.equal(mockStore.length, 2, "Store row count must remain 2 after retry");

    // Expired token -> explicitly reported as tokenExpired: true, recorded: false, no followUpToken
    const expiredToken = issueServerAssessmentToken({
      studentId: "student-gateb-1",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: issuedLesson.quiz[0].question,
      expectedAnswer: issuedLesson.quiz[0].answer,
      nowMs: Date.now() - 4 * 60 * 60 * 1000, // 4 hours ago (expired)
      ttlMs: 1000,
    });
    assert.ok(expiredToken);
    const expiredRes = await postJson(
      quizRoute.PUT,
      "http://localhost/api/quiz",
      {
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        topicSlug: "ohm-s-law",
        language: "English",
        submissions: [
          {
            question: issuedLesson.quiz[0].question,
            expectedAnswer: issuedLesson.quiz[0].answer,
            studentAnswer: "3 A",
            assessmentToken: expiredToken,
          },
        ],
      },
      "PUT"
    );
    const expRow = (
      expiredRes.json.results as Array<{
        tokenExpired: boolean;
        tokenValid: boolean;
        recorded: boolean;
        followUpToken: string | null;
      }>
    )[0];
    assert.equal(expRow.tokenExpired, true, "Expired token must surface tokenExpired: true");
    assert.equal(expRow.recorded, false);
    assert.equal(expRow.followUpToken, null);

    // Cross-student tampered token -> rejected
    const otherStudentToken = issueServerAssessmentToken({
      studentId: "other-student-999",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: issuedLesson.quiz[0].question,
      expectedAnswer: issuedLesson.quiz[0].answer,
    });
    assert.ok(otherStudentToken);
    const wrongStudentRes = await postJson(
      quizRoute.PUT,
      "http://localhost/api/quiz",
      {
        classNumber: 10,
        subject: "Science",
        subjectSlug: "science",
        chapter: "Electricity",
        chapterSlug: "electricity-11",
        topic: "Ohm's Law",
        topicSlug: "ohm-s-law",
        language: "English",
        submissions: [
          {
            question: issuedLesson.quiz[0].question,
            expectedAnswer: issuedLesson.quiz[0].answer,
            studentAnswer: "3 A",
            assessmentToken: otherStudentToken,
          },
        ],
      },
      "PUT"
    );
    const wsRow = (
      wrongStudentRes.json.results as Array<{
        tokenValid: boolean;
        recorded: boolean;
        followUpToken: string | null;
      }>
    )[0];
    assert.equal(wsRow.tokenValid, false, "Wrong-student token must be rejected");
    assert.equal(wsRow.recorded, false);
    assert.equal(wsRow.followUpToken, null);

    // Follow-up Ask Mika chat using `followUpToken` persists a verified row!
    const followUpChatRes = await postJson(chatRoute.POST, "http://localhost/api/chat", {
      question: "Now I see! Since V = I × R, I = 12 / 4 = 3 A.",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      topicKey: "science:electricity-11:ohm-s-law",
      language: "English",
      answerEvaluation: {
        question: issuedLesson.quiz[0].question,
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        studentReasoning: "Using Ohm's law I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
        assessmentToken: gradeResults[0].followUpToken!,
      },
    });
    assert.equal(followUpChatRes.status, 200);
    const assessRows = mockStore.filter((r) => r.client_event_id?.startsWith("srv-assess-"));
    const stratRows = mockStore.filter((r) => r.client_event_id?.startsWith("srv-strat-"));
    assert.equal(
      assessRows.length,
      3,
      "Follow-up Ask Mika call with valid followUpToken must persist a 3rd server_verified assessment row"
    );
    assert.equal(
      stratRows.length,
      1,
      "Follow-up Ask Mika call with valid followUpToken must also persist a server_verified strategy outcome row"
    );
    const followUpReport = followUpChatRes.json.verificationReport as {
      masteryAudit: { verifiedMasteryState: string; unresolvedVerifiedMistakesCount: number };
    };
    assert.equal(
      followUpReport.masteryAudit.verifiedMasteryState,
      "demonstrated_understanding",
      "Valid token-backed reasoning resolution legitimately reaches demonstrated_understanding"
    );

    // =========================================================================
    // 4. AUDIT-04: Tokenless fabricated answerEvaluation MUST NOT promote
    //    verifiedMasteryState, clear unresolved high-confidence misses, or
    //    advertise `advance_with_challenge`!
    // =========================================================================
    mockUser = { id: "student-audit04", email: "audit04@example.com" };
    mockStore = [];
    // Seed 2 prior verified correct answers on 2 separate days PLUS 2 unresolved high-confidence misses!
    const seedCorrectDay1 = buildSignedServerAssessmentRow({
      studentId: "student-audit04",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Find I for V = 6 V, R = 2 Ω.",
      expectedAnswer: "3 A",
      studentAnswer: "3 A",
      isCorrect: true,
      misconceptionState: "demonstrated_understanding",
      hadHighConfidenceMiss: false,
      occurredAt: "2026-12-18T08:00:00.000Z",
      tokenId: "tok-audit04-seed-0001",
    });
    const seedCorrectDay2 = buildSignedServerAssessmentRow({
      studentId: "student-audit04",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Find I for V = 10 V, R = 5 Ω.",
      expectedAnswer: "2 A",
      studentAnswer: "2 A",
      isCorrect: true,
      misconceptionState: "demonstrated_understanding",
      hadHighConfidenceMiss: false,
      occurredAt: "2026-12-19T08:00:00.000Z",
      tokenId: "tok-audit04-seed-0002",
    });
    const seedMiss1 = buildSignedServerAssessmentRow({
      studentId: "student-audit04",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Find I for V = 18 V, R = 3 Ω.",
      expectedAnswer: "6 A",
      studentAnswer: "54 A",
      isCorrect: false,
      misconceptionState: "likely_misconception",
      hadHighConfidenceMiss: true,
      occurredAt: "2026-12-20T08:00:00.000Z",
      tokenId: "tok-audit04-seed-0003",
    });
    const seedMiss2 = buildSignedServerAssessmentRow({
      studentId: "student-audit04",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Find I for V = 24 V, R = 6 Ω.",
      expectedAnswer: "4 A",
      studentAnswer: "144 A",
      isCorrect: false,
      misconceptionState: "confirmed_misconception",
      hadHighConfidenceMiss: true,
      occurredAt: "2026-12-21T08:00:00.000Z",
      tokenId: "tok-audit04-seed-0004",
    });
    assert.ok(seedCorrectDay1 && seedCorrectDay2 && seedMiss1 && seedMiss2);
    mockStore.push(
      seedCorrectDay1 as unknown as StoredRow,
      seedCorrectDay2 as unknown as StoredRow,
      seedMiss1 as unknown as StoredRow,
      seedMiss2 as unknown as StoredRow
    );

    const tokenlessAttack = await postJson(chatRoute.POST, "http://localhost/api/chat", {
      question: "Check my trivial question",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      topicKey: "science:electricity-11:ohm-s-law",
      language: "English",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V = 12 V and R = 4 Ω.",
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        studentReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
        confidence: "confident",
        // NO assessmentToken!
      },
    });
    assert.equal(tokenlessAttack.status, 200);
    const attackReport = tokenlessAttack.json.verificationReport as {
      masteryAudit: {
        verifiedMasteryState: string;
        unresolvedVerifiedMistakesCount: number;
        hasUnresolvedHighConfidenceMiss: boolean;
        promotionBlockers: string[];
      };
      evidenceAuditTrail: Array<{ signal: string; trusted: boolean }>;
    };
    const attackDecision = tokenlessAttack.json.teachingDecision as {
      nextTeachingAction: string;
    };
    assert.notEqual(
      attackReport.masteryAudit.verifiedMasteryState,
      "mastered",
      "AUDIT-04: Tokenless fabricated evaluation MUST NEVER promote masteryAudit to mastered"
    );
    assert.notEqual(
      attackReport.masteryAudit.verifiedMasteryState,
      "demonstrated_understanding",
      "AUDIT-04: Tokenless fabricated evaluation MUST NEVER promote masteryAudit to demonstrated_understanding"
    );
    assert.equal(
      attackReport.masteryAudit.unresolvedVerifiedMistakesCount,
      2,
      "AUDIT-04: Tokenless turn MUST preserve all 2 unresolved verified misses"
    );
    assert.equal(
      attackReport.masteryAudit.hasUnresolvedHighConfidenceMiss,
      true,
      "AUDIT-04: Tokenless turn MUST preserve unresolved high-confidence miss flag"
    );
    assert.notEqual(
      attackDecision.nextTeachingAction,
      "advance_with_challenge",
      "AUDIT-04: Tokenless turn MUST NOT return advance_with_challenge"
    );
    assert.ok(
      attackReport.evidenceAuditTrail.some((e) => e.signal === "unattested_turn_mastery_blocked"),
      "AUDIT-04: Evidence audit trail must record unattested_turn_mastery_blocked"
    );
    assert.equal(mockStore.length, 4, "Tokenless turn must write ZERO rows to DB");

    // =========================================================================
    // 5. AUDIT-07: Untrusted client `masteryState` is ignored; real server-verified
    //    mastered history legitimately unlocks `explanationComplexity: "extended"`.
    // =========================================================================
    mockUser = { id: "student-audit07-novice", email: "novice@example.com" };
    mockStore = [];
    const clientSpoofMastery = await postJson(chatRoute.POST, "http://localhost/api/chat", {
      question: "Explain Ohm's law for me.",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      topicKey: "science:electricity-11:ohm-s-law",
      language: "English",
      masteryState: "mastered", // untrusted client spoof!
      recentAccuracyPct: 100,
      previousAttemptsCount: 25,
    });
    assert.equal(clientSpoofMastery.status, 200);
    const spoofDecision = clientSpoofMastery.json.teachingDecision as {
      explanationComplexity: string;
      nextTeachingAction: string;
    };
    assert.equal(
      spoofDecision.explanationComplexity,
      "grade_level",
      "AUDIT-07: Spoofed client masteryState:'mastered' with zero verified rows MUST stay grade_level"
    );
    assert.notEqual(
      spoofDecision.nextTeachingAction,
      "advance_with_challenge",
      "AUDIT-07: Spoofed masteryState must not skip straight to advance_with_challenge"
    );

    // Genuine server-verified mastered student (2 distinct hashes across 2 distinct days, 100% accuracy, 0 misses)
    mockUser = { id: "student-audit07-mastered", email: "mastered@example.com" };
    mockStore = [];
    const m1 = buildSignedServerAssessmentRow({
      studentId: "student-audit07-mastered",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Find I for V = 12 V, R = 4 Ω.",
      expectedAnswer: "3 A",
      studentAnswer: "3 A",
      isCorrect: true,
      misconceptionState: "demonstrated_understanding",
      hadHighConfidenceMiss: false,
      occurredAt: "2026-12-18T10:00:00.000Z",
      tokenId: "tok-audit07-seed-0001",
    });
    const m2 = buildSignedServerAssessmentRow({
      studentId: "student-audit07-mastered",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: "Find I for V = 20 V, R = 5 Ω.",
      expectedAnswer: "4 A",
      studentAnswer: "4 A",
      isCorrect: true,
      misconceptionState: "demonstrated_understanding",
      hadHighConfidenceMiss: false,
      occurredAt: "2026-12-20T10:00:00.000Z",
      tokenId: "tok-audit07-seed-0002",
    });
    assert.ok(m1 && m2);
    mockStore.push(m1 as unknown as StoredRow, m2 as unknown as StoredRow);

    const verifiedMasteredRes = await postJson(chatRoute.POST, "http://localhost/api/chat", {
      question: "Give me a harder problem on Ohm's law.",
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity-11",
      topic: "Ohm's Law",
      topicKey: "science:electricity-11:ohm-s-law",
      language: "English",
      masteryState: "attempted", // even if client sends lower state, server truth governs!
    });
    assert.equal(verifiedMasteredRes.status, 200);
    const verifiedDecision = verifiedMasteredRes.json.teachingDecision as {
      explanationComplexity: string;
    };
    assert.equal(
      verifiedDecision.explanationComplexity,
      "extended",
      "AUDIT-07: Genuine server-verified mastered history MUST unlock explanationComplexity:'extended'"
    );

    // =========================================================================
    // 6. Classroom Frontend Token Wiring & In-Memory Hygiene Checks (AUDIT-03)
    // =========================================================================
    const pageSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        "app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx"
      ),
      "utf8"
    );
    const quizPanelSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/classroom/futuristic/FuturisticQuizPanel.tsx"),
      "utf8"
    );
    assert.ok(pageSrc.includes('method: "PUT"'), "Classroom page must submit PUT /api/quiz");
    assert.ok(
      pageSrc.includes("quizFollowUpTokensRef"),
      "Classroom page must track followUpTokens in React ref memory"
    );
    assert.ok(
      pageSrc.includes("currentTeachingStep.assessmentToken"),
      "Classroom page must forward step quick-check assessmentToken to /api/chat"
    );
    assert.ok(
      !pageSrc.includes("localStorage.setItem") || !pageSrc.includes("assessmentToken\" ,") ,
      "assessmentToken must never be persisted to localStorage"
    );
    assert.ok(
      !/localStorage\.setItem\([^)]*assessmentToken|sessionStorage\.setItem\([^)]*assessmentToken/.test(
        pageSrc
      ),
      "assessmentToken must never be stored in localStorage or sessionStorage"
    );
    assert.ok(
      quizPanelSrc.includes("assessmentToken?: string"),
      "FuturisticQuizPanel QuizItem must declare assessmentToken"
    );

    const quizHtml = renderToStaticMarkup(
      React.createElement(FuturisticQuizPanel, {
        questions: [
          {
            question: "Using Ohm's law, find I for V = 12 V, R = 4 Ω.",
            options: ["3 A", "48 A"],
            answer: "3 A",
            assessmentToken: "tok-sample-ui",
          },
        ],
        quizAnswers: { 0: "3 A" },
        quizConfidence: { 0: "confident" },
        understandingResult: true,
        allQuizAnswered: true,
        serverVerification: {
          status: "verified",
          verifiedPersistedCount: 1,
          verifiedMasteryState: "demonstrated_understanding",
          message: "1/1 server-verified.",
        },
        onSelectAnswer: () => {},
        onExplainMistake: () => {},
        onCheckAnswers: () => {},
        onRetryQuiz: () => {},
        onFinishTopic: () => {},
      })
    );
    assert.ok(
      quizHtml.includes('data-testid="quiz-server-verification-badge"'),
      "Quiz panel must render server verification status banner"
    );
    assert.ok(
      quizHtml.includes("Verify my reasoning with Mika"),
      "Quiz panel must allow reasoning verification even on correct answers"
    );
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave5-remediation-gate-b-tokens-mastery.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-remediation-gate-b-tokens-mastery.test.ts", err);
  process.exit(1);
});
