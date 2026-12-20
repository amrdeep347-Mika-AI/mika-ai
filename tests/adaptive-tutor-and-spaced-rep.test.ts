import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import {
  buildAdaptiveTutorPrompt,
  buildDeterministicTutorFallback,
  detectConfusionSignal,
  pickNextTeachingStrategy,
  type TeachingStrategy,
} from "../src/lib/ai/adaptiveTutor";
import {
  buildSpacedRevisionQueue,
  computeTopicReviewSchedule,
} from "../src/lib/dashboard/spacedRepetition";
import {
  readDeviceLearningState,
  recordSavedMistakes,
  recordTopicSpacedReview,
  resolveSavedMistake,
} from "../src/lib/dashboard/learningTracker";
import type { StudentProgressRecord } from "../src/lib/db/progress";
import type { DashboardSubjectNode } from "../src/lib/dashboard/analytics";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

function installMockLocalStorage() {
  const store = new Map<string, string>();
  (globalThis as unknown as { window: Record<string, unknown> }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
}

async function main() {
  installMockLocalStorage();

  // ------------------------------------------------------------------
  // 1. Adaptive Tutor 5-Strategy Escalation & Prompt Grounding
  // ------------------------------------------------------------------
  assert.equal(detectConfusionSignal("I am still confused about fractions"), true);
  assert.equal(detectConfusionSignal("मुझे समझ नहीं आया, सरल बताओ"), true);
  assert.equal(detectConfusionSignal("What is the SI unit of charge?"), false);

  const tried: TeachingStrategy[] = [];
  for (let i = 0; i < 5; i++) {
    const next = pickNextTeachingStrategy({
      triedStrategies: tried,
      question: "Explain fractions in a different way",
      hasMisconception: true,
    });
    assert.ok(!tried.includes(next), `Strategy ${next} should not repeat before all 5 are tried`);
    tried.push(next);
  }
  assert.equal(new Set(tried).size, 5, "Must cycle across all 5 distinct teaching strategies");

  const prompt = buildAdaptiveTutorPrompt({
    className: "Class 6",
    subject: "Mathematics",
    chapter: "Fractions",
    topic: "Comparing Fractions",
    question: "Why is 1/2 bigger than 1/4?",
    language: "English",
    strategy: "visual_analogy",
    triedStrategies: ["simpler_breakdown"],
    lessonContext: {
      stepIndex: 1,
      stepTitle: "Equal Parts of a Whole",
      stepSpeech: "A fraction represents equal parts of a whole.",
      boardContent: "1/2 > 1/4",
      commonMistakes: [
        {
          mistake: "Thinking 1/4 > 1/2 because 4 > 2",
          whyItIsWrong: "Larger denominator means the whole is cut into smaller pieces.",
          correctApproach: "Compare piece sizes visually on a bar or pizza.",
        },
      ],
    },
    misconceptionContext: {
      question: "Which fraction is larger: 1/2 or 1/4?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      confidence: "confident",
    },
    history: [{ role: "student", text: "I thought 4 is bigger" }],
  });

  assert.ok(prompt.includes("Equal Parts of a Whole"));
  assert.ok(prompt.includes("CONFIDENT about the wrong option"));
  assert.ok(prompt.includes("<student_question>"));
  assert.ok(prompt.includes("Previously attempted strategies"));

  const hindiFallback = buildDeterministicTutorFallback({
    topic: "Fractions",
    subject: "Mathematics",
    language: "Hindi",
    strategy: "visual_analogy",
    misconceptionContext: {
      question: "Which is larger?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
    },
  });
  assert.ok(hindiFallback.answer.includes("1/2"));
  assert.equal(hindiFallback.strategyUsed, "visual_analogy");
  assert.ok(hindiFallback.microCheck.question.length > 5);

  // ------------------------------------------------------------------
  // 2. Upgraded /api/chat route (Auth + Signed Demo + Escalation + Fallback)
  // ------------------------------------------------------------------
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;
  let mockUser: { id: string; email: string } | null = null;
  let mockDemoTopics: string[] | null = null;

  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({ user: mockUser, supabase: {} }),
      };
    }
    if (request === "@/lib/security/demoSession") {
      return {
        MAX_DEMO_TOPICS: 3,
        readDemoSessionFromCookies: async () =>
          mockDemoTopics
            ? { topics: mockDemoTopics, iat: Date.now(), exp: Date.now() + 60_000 }
            : null,
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => {
          throw new Error("Simulated offline Gemini");
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const { POST: chatPost } = await import("../app/api/chat/route");

    // A. Unauthenticated without demo cookie -> 401
    const unauthRes = await chatPost(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Explain simpler",
          className: "Class 6",
          subject: "Mathematics",
          chapter: "Fractions",
          topic: "Comparing Fractions",
        }),
      }) as never
    );
    assert.equal(unauthRes.status, 401);

    // B. Signed demo session with matching topicKey -> 200 with deterministic adaptive fallback
    mockDemoTopics = ["mathematics:fractions:comparing-fractions"];
    const demoOkRes = await chatPost(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "I am confused, explain another way",
          className: "Class 6",
          subject: "Mathematics",
          chapter: "Fractions",
          topic: "Comparing Fractions",
          demo: true,
          topicKey: "mathematics:fractions:comparing-fractions",
          triedStrategies: ["visual_analogy"],
          misconceptionContext: {
            question: "Which is larger: 1/2 or 1/4?",
            studentAnswer: "1/4",
            correctAnswer: "1/2",
            confidence: "confident",
          },
        }),
      }) as never
    );
    assert.equal(demoOkRes.status, 200);
    const demoJson = (await demoOkRes.json()) as {
      answer: string;
      strategyUsed: TeachingStrategy;
      strategyLabel: string;
      microCheck?: { question: string; hint?: string };
    };
    assert.notEqual(
      demoJson.strategyUsed,
      "visual_analogy",
      "Must escalate away from already-tried strategy"
    );
    assert.ok(demoJson.answer.includes("1/2"));
    assert.ok(demoJson.microCheck?.question);

    // C. Signed demo session with mismatched topicKey -> 401
    const demoMismatchRes = await chatPost(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Explain",
          className: "Class 6",
          subject: "Mathematics",
          chapter: "Fractions",
          topic: "Other Topic",
          demo: true,
          topicKey: "mathematics:fractions:unauthorized-topic",
        }),
      }) as never
    );
    assert.equal(demoMismatchRes.status, 401);

    // D. Authenticated user with lessonContext succeeds and escalates strategy
    mockUser = { id: "student-auth-1", email: "student@example.com" };
    const authRes = await chatPost(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Can you explain another way?",
          className: "Class 6",
          subject: "Mathematics",
          chapter: "Fractions",
          topic: "Comparing Fractions",
          triedStrategies: ["visual_analogy", "diagram_model"],
          lessonContext: {
            stepIndex: 1,
            stepTitle: "Equal Shares",
            stepSpeech: "Divide the bar into equal slices.",
            boardContent: "1/2 > 1/4",
          },
        }),
      }) as never
    );
    assert.equal(authRes.status, 200);
    const authJson = (await authRes.json()) as { strategyUsed: TeachingStrategy };
    assert.equal(authJson.strategyUsed, "real_life_story");
  } finally {
    modProto._load = origLoad;
  }

  // ------------------------------------------------------------------
  // 3. Spaced Repetition Engine & Persistent Mistakes Review Bank
  // ------------------------------------------------------------------
  const refDate = new Date("2026-12-17T12:00:00Z");

  const masteredFreshRecord: StudentProgressRecord = {
    id: "r-fresh",
    student_id: "student-a",
    class_id: "6",
    subject_id: "Mathematics",
    chapter_id: "Fractions",
    topic_id: "comparing-fractions",
    lesson_title: "Comparing Fractions",
    score: 5,
    total_questions: 5,
    xp: 85,
    coins: 30,
    completed_at: "2026-12-16T12:00:00Z", // 1 day ago
  };
  // Single-sitting 100% with reviewCount === 0 must NOT immediately award "mastered"
  const freshState = computeTopicReviewSchedule(masteredFreshRecord, null, refDate);
  assert.equal(freshState.status, "strong");
  assert.equal(freshState.masteryTier, "familiar");
  assert.equal(freshState.intervalDays, 7);

  // Expanding interval + spaced mastery confirmation after 1 successful clean review: 7d -> 14d
  const expandedState = computeTopicReviewSchedule(
    masteredFreshRecord,
    {
      topicKey: "comparing-fractions",
      reviewCount: 1,
      lastReviewedAt: "2026-12-16T12:00:00Z",
      lastAccuracyPct: 100,
    },
    refDate
  );
  assert.equal(expandedState.intervalDays, 14);
  assert.equal(expandedState.masteryTier, "mastered");

  // Ungraded zero-question completion must stay needs_review
  const ungradedState = computeTopicReviewSchedule(
    { ...masteredFreshRecord, id: "r-ungraded", score: 0, total_questions: 0 },
    null,
    refDate
  );
  assert.equal(ungradedState.masteryTier, "needs_review");

  // Overdue record (10 days old on 7d interval) -> due_revision
  const overdueRecord: StudentProgressRecord = {
    ...masteredFreshRecord,
    id: "r-old",
    completed_at: "2026-12-07T12:00:00Z",
  };
  const overdueState = computeTopicReviewSchedule(overdueRecord, null, refDate);
  assert.equal(overdueState.status, "due");
  assert.equal(overdueState.masteryTier, "due_revision");
  assert.equal(overdueState.daysOverdue, 3);

  // High-confidence miss forces urgent 1d review
  const hcMissState = computeTopicReviewSchedule(
    masteredFreshRecord,
    {
      topicKey: "comparing-fractions",
      reviewCount: 2,
      lastReviewedAt: "2026-12-17T10:00:00Z",
      lastAccuracyPct: 60,
      hadHighConfidenceMiss: true,
    },
    refDate
  );
  assert.equal(hcMissState.status, "due");
  assert.equal(hcMissState.masteryTier, "needs_review");
  assert.equal(hcMissState.intervalDays, 1);

  const sampleSubjects: DashboardSubjectNode[] = [
    {
      id: "subj-math",
      name: "Mathematics",
      slug: "mathematics",
      chapters: [
        {
          id: "ch-frac",
          chapterNumber: 7,
          name: "Fractions",
          slug: "fractions",
          topics: [
            {
              id: "t-1",
              name: "Comparing Fractions",
              slug: "comparing-fractions",
              topicOrder: 1,
            },
          ],
        },
      ],
    },
  ];
  const queue = buildSpacedRevisionQueue({
    progress: [masteredFreshRecord, overdueRecord],
    subjects: sampleSubjects,
    classNumber: 6,
    referenceDate: refDate,
  });
  assert.equal(queue[0].id, "rev-r-old", "Due/overdue items must sort before strong items");
  assert.ok(queue[0].href.includes("tab=quiz"));

  // Per-user mistake bank isolation & resolution
  recordSavedMistakes("student-a", [
    {
      boardSlug: "cbse",
      classNumber: 6,
      subjectName: "Mathematics",
      subjectSlug: "mathematics",
      chapterName: "Fractions",
      chapterSlug: "fractions",
      topicSlug: "comparing-fractions",
      topicName: "Comparing Fractions",
      question: "Which fraction is larger: 1/2 or 1/4?",
      options: ["1/2", "1/4", "Both equal", "Cannot tell"],
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      confidence: "confident",
    },
  ]);
  recordSavedMistakes("student-a", [
    {
      boardSlug: "cbse",
      classNumber: 6,
      subjectName: "Mathematics",
      subjectSlug: "mathematics",
      chapterName: "Fractions",
      chapterSlug: "fractions",
      topicSlug: "comparing-fractions",
      topicName: "Comparing Fractions",
      question: "Which fraction is larger: 1/2 or 1/4?",
      options: ["1/2", "1/4", "Both equal", "Cannot tell"],
      studentAnswer: "1/4",
      correctAnswer: "1/2",
    },
  ]);
  recordTopicSpacedReview("student-a", {
    topicKey: "comparing-fractions",
    accuracyPct: 100,
  });

  const devA = readDeviceLearningState("student-a");
  const devB = readDeviceLearningState("student-b");
  assert.equal(devA.mistakeBank.length, 1, "Duplicate question should merge, not duplicate");
  assert.equal(devA.mistakeBank[0].timesMissed, 2);
  // While the unresolved high-confidence mistake remains in mistakeBank, spaced mastery reviewCount stays blocked (0)
  assert.equal(devA.reviewLogs["comparing-fractions"]?.unresolvedHighConfidenceMiss, true);
  assert.equal(devA.reviewLogs["comparing-fractions"]?.reviewCount, 0);
  assert.equal(devB.mistakeBank.length, 0, "Student B must stay strictly isolated");

  resolveSavedMistake("student-a", devA.mistakeBank[0].id);
  assert.equal(readDeviceLearningState("student-a").mistakeBank.length, 0);
  recordTopicSpacedReview("student-a", {
    topicKey: "comparing-fractions",
    accuracyPct: 100,
    resolvedHighConfidenceTraps: true,
  });
  assert.equal(
    readDeviceLearningState("student-a").reviewLogs["comparing-fractions"]?.reviewCount,
    1
  );

  // ------------------------------------------------------------------
  // 4. Semantic Heading Hygiene Audit (Navbar must not hijack <h1>)
  // ------------------------------------------------------------------
  const navbarSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/home/Navbar.tsx"),
    "utf8"
  );
  assert.ok(!navbarSrc.includes("<h1"), "Navbar must not render an <h1> landmark");

  console.log("adaptive-tutor-and-spaced-rep.test.ts PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
