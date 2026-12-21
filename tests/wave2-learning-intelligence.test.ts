import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import {
  pickNextTeachingStrategy,
  TEACHING_STRATEGIES,
  type TeachingStrategy,
} from "../src/lib/ai/adaptiveTutor";
import {
  analyzeStudentMistake,
  evaluateAdaptiveAdjustment,
} from "../src/lib/intelligence/adaptiveEngine";
import {
  buildStudentKnowledgeProfile,
  classifyConceptMastery,
  computeWeightedAssessmentAccuracy,
} from "../src/lib/intelligence/knowledgeProfile";
import { buildNextBestLearningActivities } from "../src/lib/intelligence/nextBestActivity";
import {
  detectPrerequisiteGaps,
  resolvePrerequisitesForChapter,
} from "../src/lib/intelligence/prerequisiteGraph";
import {
  buildTopicCheckpointKey,
  getPreferredStrategies,
  readDeviceLearningState,
  recordConfidenceOutcomes,
  recordSavedMistakes,
  recordStrategyOutcome,
  recordTopicSpacedReview,
  resolveSavedMistake,
} from "../src/lib/dashboard/learningTracker";
import { computeTopicReviewSchedule } from "../src/lib/dashboard/spacedRepetition";
import { resolveExplorerTopicMasteryBadge } from "../src/components/dashboard/CurriculumExplorerSection";
import {
  buildSubjectAnalytics,
  resolveContinueLearningTarget,
  type DashboardSubjectNode,
} from "../src/lib/dashboard/analytics";
import type { StudentProgressRecord } from "../src/lib/db/progress";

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

const CLASS8_CURRICULUM: DashboardSubjectNode[] = [
  {
    id: "subj-c8-math",
    name: "Mathematics",
    slug: "mathematics",
    chapters: [
      {
        id: "ch-c8-alg",
        chapterNumber: 13,
        name: "Algebra Play",
        slug: "algebra-play-13",
        topics: [
          {
            id: "t-alg-1",
            name: "13.1 Linear Expressions and Identities",
            slug: "linear-expressions-and-identities",
            topicOrder: 1,
          },
          {
            id: "t-alg-2",
            name: "13.2 Solving Equations",
            slug: "solving-equations",
            topicOrder: 2,
          },
        ],
      },
      {
        id: "ch-c8-sq",
        chapterNumber: 1,
        name: "A Square and a Cube",
        slug: "a-square-and-a-cube-1",
        topics: [
          {
            id: "t-sq-1",
            name: "1.1 Square Numbers",
            slug: "square-numbers",
            topicOrder: 1,
          },
          {
            id: "t-sq-2",
            name: "1.2 Cube Numbers",
            slug: "cube-numbers",
            topicOrder: 2,
          },
        ],
      },
    ],
  },
];

async function main() {
  installMockLocalStorage();
  const refDate = new Date("2026-12-20T12:00:00Z");

  // ------------------------------------------------------------------
  // 1. 4-State Mastery Classification (Completion != Mastery)
  // ------------------------------------------------------------------
  const ungradedCompletion: StudentProgressRecord = {
    id: "r-ungraded",
    student_id: "s1",
    class_id: "8",
    subject_id: "Mathematics",
    chapter_id: "Algebra Play",
    topic_id: "solving-equations",
    lesson_title: "13.2 Solving Equations",
    score: 0,
    total_questions: 0,
    xp: 20,
    coins: 10,
    completed_at: "2026-12-20T09:00:00Z",
  };
  assert.equal(
    classifyConceptMastery({
      progressRow: ungradedCompletion,
      inProgress: false,
      reviewCount: 0,
      hadHighConfidenceMiss: false,
      memoryStrengthPct: 80,
      unresolvedMistakesCount: 0,
    }).state,
    "completed_unverified",
    "Ungraded completion must NEVER be classified as mastered"
  );

  const lowScoreRow: StudentProgressRecord = {
    ...ungradedCompletion,
    id: "r-low",
    score: 2,
    total_questions: 5, // 40%
  };
  assert.equal(
    classifyConceptMastery({
      progressRow: lowScoreRow,
      inProgress: false,
      reviewCount: 0,
      hadHighConfidenceMiss: false,
      memoryStrengthPct: 40,
      unresolvedMistakesCount: 1,
    }).state,
    "completed_unverified"
  );

  const solidRow: StudentProgressRecord = {
    ...ungradedCompletion,
    id: "r-solid",
    score: 4,
    total_questions: 5, // 80%
  };
  assert.equal(
    classifyConceptMastery({
      progressRow: solidRow,
      inProgress: false,
      reviewCount: 0,
      hadHighConfidenceMiss: false,
      memoryStrengthPct: 80,
      unresolvedMistakesCount: 0,
    }).state,
    "demonstrated_understanding"
  );

  const highSingleNoReview: StudentProgressRecord = {
    ...ungradedCompletion,
    id: "r-90-once",
    score: 9,
    total_questions: 10, // 90%, 0 spaced reviews yet
  };
  assert.equal(
    classifyConceptMastery({
      progressRow: highSingleNoReview,
      inProgress: false,
      reviewCount: 0,
      hadHighConfidenceMiss: false,
      memoryStrengthPct: 85,
      unresolvedMistakesCount: 0,
    }).state,
    "demonstrated_understanding",
    "90% single check without spaced confirmation stays demonstrated_understanding"
  );

  assert.equal(
    classifyConceptMastery({
      progressRow: highSingleNoReview,
      inProgress: false,
      reviewCount: 1,
      hadHighConfidenceMiss: false,
      memoryStrengthPct: 88,
      unresolvedMistakesCount: 0,
    }).state,
    "mastered",
    "90%+ confirmed by spaced review unlocks mastered"
  );

  // ------------------------------------------------------------------
  // 2. Adaptive Learning Engine (Transparent Evidence Rules)
  // ------------------------------------------------------------------
  const challengeDecision = evaluateAdaptiveAdjustment({
    consecutiveCorrectChecks: 3,
    wrongChecksInSession: 0,
    confusionRequestsInStep: 0,
    recentQuizAccuracyPct: 95,
    repeatedMistakeCountOnTopic: 0,
  });
  assert.equal(challengeDecision.mode, "challenge");
  assert.equal(challengeDecision.recommendedPracticeDifficulty, "hard");
  assert.equal(challengeDecision.reduceRepetition, true);
  assert.equal(challengeDecision.suggestPrerequisiteCheck, false);

  const scaffoldDecision = evaluateAdaptiveAdjustment({
    consecutiveCorrectChecks: 0,
    wrongChecksInSession: 2,
    confusionRequestsInStep: 1,
    recentQuizAccuracyPct: 50,
    repeatedMistakeCountOnTopic: 0,
  });
  assert.equal(scaffoldDecision.mode, "scaffold");
  assert.equal(scaffoldDecision.recommendedPracticeDifficulty, "easy");
  assert.equal(scaffoldDecision.suggestPrerequisiteCheck, true);

  const repeatDecision = evaluateAdaptiveAdjustment({
    consecutiveCorrectChecks: 0,
    wrongChecksInSession: 1,
    confusionRequestsInStep: 0,
    recentQuizAccuracyPct: 60,
    repeatedMistakeCountOnTopic: 3,
  });
  assert.equal(repeatDecision.mode, "scaffold");
  assert.equal(repeatDecision.recommendedStrategy, "conceptual_comparison");
  assert.equal(repeatDecision.suggestPrerequisiteCheck, true);

  // ------------------------------------------------------------------
  // 3. Advanced Misconception Analyzer (Uncertainty Preserved!)
  // ------------------------------------------------------------------
  const unknownErr = analyzeStudentMistake({
    question: "Solve 2x - 4 = 10",
    studentAnswer: "x = 3",
    correctAnswer: "x = 7",
  });
  assert.equal(unknownErr.classification, "insufficient_evidence");
  assert.equal(unknownErr.evidenceConfidence, "insufficient");
  assert.equal(unknownErr.shouldAskDiagnosticQuestion, true);
  assert.equal(unknownErr.likelyGap, null, "Must never invent reasoning without evidence");

  const highConfTrap = analyzeStudentMistake({
    question: "Solve 2x - 4 = 10",
    studentAnswer: "x = 3",
    correctAnswer: "x = 7",
    confidence: "confident",
    timesMissed: 2,
  });
  assert.equal(highConfTrap.classification, "likely_conceptual_misconception");
  assert.equal(highConfTrap.evidenceConfidence, "strong");

  const possibleSlip = analyzeStudentMistake({
    question: "Solve 2x - 4 = 10",
    studentAnswer: "x = 6",
    correctAnswer: "x = 7",
    confidence: "unsure",
    timesMissed: 1,
    recentAccuracyPct: 92,
  });
  assert.equal(possibleSlip.classification, "possible_careless_slip");
  assert.equal(possibleSlip.shouldAskDiagnosticQuestion, true);

  // ------------------------------------------------------------------
  // 4. Prerequisite Intelligence (Verified NCERT Links)
  // ------------------------------------------------------------------
  const c8AlgPrereqs = resolvePrerequisitesForChapter({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    chapterName: "Algebra Play",
  });
  assert.ok(c8AlgPrereqs.length >= 4, "Class 8 Algebra must map Variables, Equality, Integers, Fractions");
  assert.ok(
    c8AlgPrereqs.some((p) => p.chapterSlug === "operations-with-integers-10"),
    "Must link Class 7 Negative Numbers / Integers"
  );
  assert.ok(
    c8AlgPrereqs.some((p) => p.chapterSlug === "expressions-using-letter-numbers-4"),
    "Must link Class 7 Variables"
  );
  assert.ok(
    c8AlgPrereqs.every((p) => p.href.startsWith("/boards/cbse/classes/")),
    "Every prerequisite must have a valid classroom route"
  );

  const c12ElecPrereqs = resolvePrerequisitesForChapter({
    classNumber: 12,
    subjectSlug: "physics",
    chapterSlug: "current-electricity-3",
  });
  assert.ok(c12ElecPrereqs.some((p) => p.classNumber === 10 && p.chapterSlug === "electricity-11"));

  const gaps = detectPrerequisiteGaps({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    progress: [
      {
        id: "p-int-weak",
        student_id: "s8",
        class_id: "7",
        subject_id: "Mathematics",
        chapter_id: "Operations with Integers",
        topic_id: "adding-integers",
        lesson_title: "Adding Integers",
        score: 2,
        total_questions: 5, // 40% weak
        xp: 30,
        coins: 10,
        completed_at: "2026-12-01T10:00:00Z",
      },
      {
        id: "p-frac-ok",
        student_id: "s8",
        class_id: "7",
        subject_id: "Mathematics",
        chapter_id: "Working with Fractions",
        topic_id: "multiplying-fractions",
        lesson_title: "Multiplying Fractions",
        score: 5,
        total_questions: 5, // 100% demonstrated
        xp: 80,
        coins: 25,
        completed_at: "2026-12-05T10:00:00Z",
      },
    ],
  });
  assert.equal(
    gaps.find((g) => g.prerequisite.chapterSlug === "operations-with-integers-10")?.status,
    "weak"
  );
  assert.equal(
    gaps.find((g) => g.prerequisite.chapterSlug === "working-with-fractions-8")?.status,
    "demonstrated"
  );
  assert.equal(
    gaps.find((g) => g.prerequisite.chapterSlug === "expressions-using-letter-numbers-4")?.status,
    "unverified"
  );

  // ------------------------------------------------------------------
  // 5. Full Student Knowledge Profile & Next Best Learning Activity
  // ------------------------------------------------------------------
  const emptyProfile = buildStudentKnowledgeProfile({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: [],
    deviceState: readDeviceLearningState("student-empty"),
    referenceDate: refDate,
  });
  assert.equal(emptyProfile.totalStudiedTopics, 0);
  assert.equal(emptyProfile.overallAssessmentAccuracy, null);
  assert.equal(emptyProfile.prerequisiteGaps.length, 0);

  // Active student with 1 demonstrated topic, 1 struggling algebra topic, repeated mistake, preferred strategy
  recordStrategyOutcome("student-w2", "worked_example", true);
  recordStrategyOutcome("student-w2", "worked_example", true);
  recordConfidenceOutcomes("student-w2", [
    { confidence: "confident", correct: false },
    { confidence: "confident", correct: true },
  ]);
  recordSavedMistakes("student-w2", [
    {
      boardSlug: "cbse",
      classNumber: 8,
      subjectName: "Mathematics",
      subjectSlug: "mathematics",
      chapterName: "Algebra Play",
      chapterSlug: "algebra-play-13",
      topicSlug: "linear-expressions-and-identities",
      topicName: "13.1 Linear Expressions and Identities",
      question: "Simplify 3x - 2(x - 4)",
      options: ["x + 8", "x - 8", "x - 4", "5x - 8"],
      studentAnswer: "x - 8",
      correctAnswer: "x + 8",
      confidence: "confident",
    },
  ]);
  recordTopicSpacedReview("student-w2", {
    topicKey: "linear-expressions-and-identities",
    accuracyPct: 40,
    hadHighConfidenceMiss: true,
  });

  const devW2 = readDeviceLearningState("student-w2");
  assert.equal(getPreferredStrategies(devW2)[0], "worked_example");

  const progressW2: StudentProgressRecord[] = [
    {
      id: "w2-1",
      student_id: "student-w2",
      class_id: "8",
      subject_id: "Mathematics",
      chapter_id: "Algebra Play",
      topic_id: "linear-expressions-and-identities",
      lesson_title: "13.1 Linear Expressions and Identities",
      score: 2,
      total_questions: 5, // 40% struggling
      xp: 35,
      coins: 15,
      completed_at: "2026-12-19T10:00:00Z",
    },
    {
      id: "w2-2",
      student_id: "student-w2",
      class_id: "8",
      subject_id: "Mathematics",
      chapter_id: "A Square and a Cube",
      topic_id: "square-numbers",
      lesson_title: "1.1 Square Numbers",
      score: 4,
      total_questions: 5, // 80% demonstrated
      xp: 70,
      coins: 25,
      completed_at: "2026-12-10T10:00:00Z", // 10 days ago -> overdue spaced review
    },
  ];

  const profileW2 = buildStudentKnowledgeProfile({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: progressW2,
    deviceState: devW2,
    referenceDate: refDate,
  });
  assert.equal(profileW2.countsByState.completed_unverified, 1);
  assert.equal(profileW2.countsByState.demonstrated_understanding, 1);
  assert.equal(profileW2.countsByState.mastered, 0);
  assert.ok(profileW2.prerequisiteGaps.length > 0, "Struggling Algebra Play must surface Class 7 prerequisites");
  assert.equal(profileW2.preferredStrategies[0], "worked_example");
  assert.equal(profileW2.confidenceCalibration.confidentWrong, 1);

  const subjPerf = buildSubjectAnalytics({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: progressW2,
    inProgressByTopic: devW2.inProgressByTopic,
  }).subjectsPerformance;
  const continueTarget = resolveContinueLearningTarget({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: progressW2,
    deviceState: devW2,
  });

  const nextActivities = buildNextBestLearningActivities({
    profile: profileW2,
    subjectsPerformance: subjPerf,
    continueTarget,
    maxItems: 6,
  });
  assert.equal(nextActivities[0].kind, "review_misconception");
  assert.equal(nextActivities[1].kind, "complete_prerequisite");
  assert.ok(nextActivities.some((a) => a.kind === "revise_earlier_concept"));
  assert.ok(nextActivities.every((a) => a.explanation.length > 20 && a.evidenceSignals.length > 0));

  // ------------------------------------------------------------------
  // 6. 9-Strategy Cycle & /api/chat Misconception Analysis Contract
  // ------------------------------------------------------------------
  assert.equal(TEACHING_STRATEGIES.length, 9);
  const allTried: TeachingStrategy[] = [];
  for (let i = 0; i < 9; i++) {
    const picked = pickNextTeachingStrategy({
      triedStrategies: allTried,
      question: "Explain this another way",
    });
    assert.ok(!allTried.includes(picked));
    allTried.push(picked);
  }
  assert.equal(new Set(allTried).size, 9);

  // Preferred strategy is selected first when untried
  assert.equal(
    pickNextTeachingStrategy({
      triedStrategies: [],
      preferredStrategies: ["worked_example"],
      question: "Explain this again",
    }),
    "worked_example"
  );

  // Remove mock browser `window` before importing server-only API route (which enforces server-only guard in demoSession.ts)
  delete (globalThis as unknown as { window?: unknown }).window;

  // Verify /api/chat returns misconceptionAnalysis cleanly
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;
  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: { id: "student-w2-api", email: "w2@example.com" },
          supabase: {},
        }),
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => {
          throw new Error("Offline fallback check");
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const { POST: chatPost } = await import("../app/api/chat/route");
    const res = await chatPost(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Why did I get x = 3 wrong?",
          className: "Class 8",
          subject: "Mathematics",
          chapter: "Algebra Play",
          topic: "Solving Equations",
          preferredStrategies: ["worked_example"],
          misconceptionContext: {
            question: "Solve 2x - 4 = 10",
            studentAnswer: "x = 3",
            correctAnswer: "x = 7",
          },
        }),
      }) as never
    );
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      strategyUsed: TeachingStrategy;
      misconceptionAnalysis?: {
        classification: string;
        evidenceConfidence: string;
        shouldAskDiagnosticQuestion: boolean;
      };
    };
    assert.equal(json.strategyUsed, "worked_example");
    assert.equal(json.misconceptionAnalysis?.classification, "insufficient_evidence");
    assert.equal(json.misconceptionAnalysis?.shouldAskDiagnosticQuestion, true);
  } finally {
    modProto._load = origLoad;
  }

  // ------------------------------------------------------------------
  // 7. Adversarial Remediation Tests (Codex Wave 2 Findings #1-#8)
  // ------------------------------------------------------------------
  installMockLocalStorage();

  // Finding #1: Identical topic slugs across different subjects/chapters NEVER collide
  const duplicateSlugCurriculum: DashboardSubjectNode[] = [
    {
      id: "subj-math-dup",
      name: "Mathematics",
      slug: "mathematics",
      chapters: [
        {
          id: "ch-math-intro",
          chapterNumber: 1,
          name: "Algebra Play",
          slug: "algebra-play-13",
          topics: [{ id: "t-m-intro", name: "Introduction", slug: "introduction", topicOrder: 1 }],
        },
      ],
    },
    {
      id: "subj-sci-dup",
      name: "Science",
      slug: "science",
      chapters: [
        {
          id: "ch-sci-intro",
          chapterNumber: 1,
          name: "Force and Pressure",
          slug: "force-and-pressure-1",
          topics: [{ id: "t-s-intro", name: "Introduction", slug: "introduction", topicOrder: 1 }],
        },
      ],
    },
  ];
  const mathKey = buildTopicCheckpointKey({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "introduction",
  });
  const sciKey = buildTopicCheckpointKey({
    classNumber: 8,
    subjectSlug: "science",
    chapterSlug: "force-and-pressure-1",
    topicSlug: "introduction",
  });
  recordSavedMistakes("student-dup", [
    {
      boardSlug: "cbse",
      classNumber: 8,
      subjectName: "Mathematics",
      subjectSlug: "mathematics",
      chapterName: "Algebra Play",
      chapterSlug: "algebra-play-13",
      topicSlug: "introduction",
      topicName: "Introduction",
      question: "What is 2x when x = 3?",
      options: ["6", "5", "23", "9"],
      studentAnswer: "5",
      correctAnswer: "6",
      confidence: "confident",
    },
  ]);
  recordTopicSpacedReview("student-dup", {
    topicKey: mathKey,
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "introduction",
    accuracyPct: 40,
    hadHighConfidenceMiss: true,
  });
  recordTopicSpacedReview("student-dup", {
    topicKey: sciKey,
    classNumber: 8,
    subjectSlug: "science",
    chapterSlug: "force-and-pressure-1",
    topicSlug: "introduction",
    accuracyPct: 100,
    hadHighConfidenceMiss: false,
  });
  const dupProfile = buildStudentKnowledgeProfile({
    classNumber: 8,
    subjects: duplicateSlugCurriculum,
    progress: [
      {
        id: "dup-m",
        student_id: "student-dup",
        class_id: "8",
        subject_id: "Mathematics",
        chapter_id: "Algebra Play",
        topic_id: "introduction",
        lesson_title: "Introduction",
        score: 2,
        total_questions: 5,
        xp: 20,
        coins: 5,
        completed_at: "2026-12-19T10:00:00Z",
      },
      {
        id: "dup-s",
        student_id: "student-dup",
        class_id: "8",
        subject_id: "Science",
        chapter_id: "Force and Pressure",
        topic_id: "introduction",
        lesson_title: "Introduction",
        score: 5,
        total_questions: 5,
        xp: 80,
        coins: 20,
        completed_at: "2026-12-19T10:00:00Z",
      },
    ],
    deviceState: readDeviceLearningState("student-dup"),
    referenceDate: refDate,
  });
  const mathEntry = dupProfile.conceptsNeedingWork.find((e) => e.subjectSlug === "mathematics");
  const sciEntry = dupProfile.conceptsUnderstood.find((e) => e.subjectSlug === "science");
  assert.ok(mathEntry && mathEntry.state === "completed_unverified", "Math introduction must stay Needs Support");
  assert.ok(sciEntry && sciEntry.state === "mastered" && sciEntry.unresolvedMistakesCount === 0, "Science introduction with identical slug must NOT be contaminated by Math mistake or review log");

  // Finding #2: Lone confident wrong answer stays uncertain; generic word overlap must NOT match NCERT mistake
  const loneConfidentMiss = analyzeStudentMistake({
    question: "Solve 2x - 4 = 10",
    studentAnswer: "x = 3",
    correctAnswer: "x = 7",
    confidence: "confident",
    timesMissed: 1,
  });
  assert.equal(
    loneConfidentMiss.classification,
    "insufficient_evidence",
    "Lone confident wrong answer without reasoning or repetition must NOT be promoted to likely_conceptual_misconception"
  );
  assert.equal(loneConfidentMiss.shouldAskDiagnosticQuestion, true);

  const genericOverlap = analyzeStudentMistake({
    question: "What is the answer?",
    studentAnswer: "same total number",
    correctAnswer: "42",
    commonMistakes: [
      {
        id: "cm-gen",
        mistake: "Adding the same total number to denominators",
        whyItIsWrong: "Total number of equal parts does not change.",
        correctApproach: "Keep denominator unchanged.",
      },
    ],
  });
  assert.equal(
    genericOverlap.matchedNcertMistake,
    null,
    "Generic stopword overlap alone must not trigger a false NCERT misconception match"
  );
  assert.equal(genericOverlap.classification, "insufficient_evidence");

  // Finding #3: Later clean review does NOT erase unresolved high-confidence trap until explicitly resolved; history preserved
  const trapKey = buildTopicCheckpointKey({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "solving-equations",
  });
  recordSavedMistakes("student-lifecycle", [
    {
      boardSlug: "cbse",
      classNumber: 8,
      subjectName: "Mathematics",
      subjectSlug: "mathematics",
      chapterName: "Algebra Play",
      chapterSlug: "algebra-play-13",
      topicSlug: "solving-equations",
      topicName: "13.2 Solving Equations",
      question: "Solve 2x - 4 = 10",
      options: ["7", "3", "6", "14"],
      studentAnswer: "3",
      correctAnswer: "7",
      confidence: "confident",
    },
  ]);
  recordTopicSpacedReview("student-lifecycle", {
    topicKey: trapKey,
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "solving-equations",
    accuracyPct: 60,
    hadHighConfidenceMiss: true,
  });
  // Later review with 100% and no confident miss in that sitting MUST NOT erase unresolved trap
  recordTopicSpacedReview("student-lifecycle", {
    topicKey: trapKey,
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "solving-equations",
    accuracyPct: 100,
    hadHighConfidenceMiss: false,
  });
  const afterCleanReview = readDeviceLearningState("student-lifecycle");
  assert.equal(afterCleanReview.reviewLogs[trapKey]?.unresolvedHighConfidenceMiss, true);
  assert.equal(afterCleanReview.reviewLogs[trapKey]?.attemptHistory?.length, 2, "Historical attempts must be preserved");
  const blockedProfile = buildStudentKnowledgeProfile({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: [
      {
        id: "lc-1",
        student_id: "student-lifecycle",
        class_id: "8",
        subject_id: "Mathematics",
        chapter_id: "Algebra Play",
        topic_id: "solving-equations",
        lesson_title: "13.2 Solving Equations",
        score: 5,
        total_questions: 5,
        xp: 80,
        coins: 20,
        completed_at: "2026-12-20T09:00:00Z",
      },
    ],
    deviceState: afterCleanReview,
    referenceDate: refDate,
  });
  assert.equal(blockedProfile.countsByState.mastered, 0, "Unresolved high-confidence trap must still block mastery");
  assert.equal(blockedProfile.countsByState.completed_unverified, 1);

  // Explicitly resolve the saved high-confidence mistake + complete a clean review -> unlocks mastery!
  const trapMistakeId = afterCleanReview.mistakeBank[0].id;
  resolveSavedMistake("student-lifecycle", trapMistakeId);
  recordTopicSpacedReview("student-lifecycle", {
    topicKey: trapKey,
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "solving-equations",
    accuracyPct: 100,
    hadHighConfidenceMiss: false,
    resolvedHighConfidenceTraps: true,
  });
  const resolvedState = readDeviceLearningState("student-lifecycle");
  assert.equal(resolvedState.reviewLogs[trapKey]?.unresolvedHighConfidenceMiss, false);
  assert.equal(resolvedState.reviewLogs[trapKey]?.attemptHistory?.length, 3);
  const unblockedProfile = buildStudentKnowledgeProfile({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: [
      {
        id: "lc-1",
        student_id: "student-lifecycle",
        class_id: "8",
        subject_id: "Mathematics",
        chapter_id: "Algebra Play",
        topic_id: "solving-equations",
        lesson_title: "13.2 Solving Equations",
        score: 5,
        total_questions: 5,
        xp: 80,
        coins: 20,
        completed_at: "2026-12-20T09:00:00Z",
      },
    ],
    deviceState: resolvedState,
    referenceDate: refDate,
  });
  assert.equal(unblockedProfile.countsByState.mastered, 1, "Explicitly resolving trap + spaced review unlocks mastery");

  // Finding #4: Weighted accuracy (1/1 + 5/10 = 6/11 = 55%, NOT unweighted 75%) + latest-attempt dedup
  const weightedAcc = computeWeightedAssessmentAccuracy([
    {
      id: "w-a-old",
      student_id: "s-w",
      class_id: "8",
      subject_id: "Mathematics",
      chapter_id: "Algebra Play",
      topic_id: "t1",
      lesson_title: "T1",
      score: 0,
      total_questions: 1,
      xp: 0,
      coins: 0,
      completed_at: "2026-12-10T00:00:00Z",
    },
    {
      id: "w-a-latest",
      student_id: "s-w",
      class_id: "8",
      subject_id: "Mathematics",
      chapter_id: "Algebra Play",
      topic_id: "t1",
      lesson_title: "T1",
      score: 1,
      total_questions: 1, // 100%
      xp: 10,
      coins: 5,
      completed_at: "2026-12-15T00:00:00Z",
    },
    {
      id: "w-b",
      student_id: "s-w",
      class_id: "8",
      subject_id: "Mathematics",
      chapter_id: "Algebra Play",
      topic_id: "t2",
      lesson_title: "T2",
      score: 5,
      total_questions: 10, // 50%
      xp: 30,
      coins: 10,
      completed_at: "2026-12-16T00:00:00Z",
    },
  ]);
  assert.equal(weightedAcc, 55, "Weighted accuracy across deduplicated latest attempts must be round(6/11*100)=55");

  // Finding #5: Strict prerequisite identity rejects missing metadata & substring collisions, weights by questions
  const strictPrereqGaps = detectPrerequisiteGaps({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    progress: [
      {
        id: "missing-meta",
        student_id: "s-p",
        class_id: "",
        subject_id: "",
        chapter_id: "Operations with Integers",
        topic_id: "t-miss",
        lesson_title: "T",
        score: 5,
        total_questions: 5,
        xp: 50,
        coins: 10,
        completed_at: "2026-12-15T00:00:00Z",
      },
      {
        id: "substr-collision",
        student_id: "s-p",
        class_id: "7",
        subject_id: "Mathematics",
        chapter_id: "Advanced Operations with Integers Extended",
        topic_id: "t-sub",
        lesson_title: "T",
        score: 5,
        total_questions: 5,
        xp: 50,
        coins: 10,
        completed_at: "2026-12-15T00:00:00Z",
      },
      {
        id: "exact-small",
        student_id: "s-p",
        class_id: "7",
        subject_id: "Mathematics",
        chapter_id: "Working with Fractions",
        topic_id: "t-f1",
        lesson_title: "F1",
        score: 1,
        total_questions: 1, // 100%
        xp: 10,
        coins: 5,
        completed_at: "2026-12-15T00:00:00Z",
      },
      {
        id: "exact-large",
        student_id: "s-p",
        class_id: "7",
        subject_id: "Mathematics",
        chapter_id: "Working with Fractions",
        topic_id: "t-f2",
        lesson_title: "F2",
        score: 4,
        total_questions: 10, // 40% -> weighted = 5/11 = 45% (weak, whereas unweighted would be 70% demonstrated!)
        xp: 20,
        coins: 5,
        completed_at: "2026-12-16T00:00:00Z",
      },
    ],
  });
  assert.equal(
    strictPrereqGaps.find((g) => g.prerequisite.chapterSlug === "operations-with-integers-10")?.status,
    "unverified",
    "Missing class/subject metadata and substring chapter titles must NOT match prerequisite"
  );
  const fracGap = strictPrereqGaps.find((g) => g.prerequisite.chapterSlug === "working-with-fractions-8");
  assert.equal(fracGap?.status, "weak", "Question-weighted 5/11 (45%) must mark prerequisite weak");
  assert.equal(fracGap?.recordedAccuracyPct, 45);

  // Finding #7 & #8: Single 100% check without spaced review stays demonstrated_understanding; challenge requires 3 consecutive checks
  const single100Row: StudentProgressRecord = {
    ...ungradedCompletion,
    id: "r-100-once",
    score: 5,
    total_questions: 5,
  };
  assert.equal(
    classifyConceptMastery({
      progressRow: single100Row,
      inProgress: false,
      reviewCount: 0,
      hadHighConfidenceMiss: false,
      memoryStrengthPct: 100,
      unresolvedMistakesCount: 0,
    }).state,
    "demonstrated_understanding",
    "Single-sitting 100% without spaced confirmation must stay demonstrated_understanding"
  );
  assert.equal(
    evaluateAdaptiveAdjustment({
      consecutiveCorrectChecks: 2,
      wrongChecksInSession: 0,
      confusionRequestsInStep: 0,
      recentQuizAccuracyPct: null,
      repeatedMistakeCountOnTopic: 0,
    }).mode,
    "standard",
    "2 consecutive checks must stay standard (challenge requires >= 3)"
  );

  // ------------------------------------------------------------------
  // 8. Final Acceptance Regression Tests (Findings #1-#4)
  // ------------------------------------------------------------------

  // Finding #1 & #2: CurriculumExplorerSection canonical lookup + consistent mastery rules
  const trappedRow: StudentProgressRecord = {
    id: "acc-trap",
    student_id: "student-dup",
    class_id: "8",
    subject_id: "Mathematics",
    chapter_id: "Algebra Play",
    topic_id: "introduction",
    lesson_title: "Introduction",
    score: 5,
    total_questions: 5, // 100% score, BUT canonical review log & mistake bank hold unresolved high-conf trap!
    xp: 80,
    coins: 20,
    completed_at: "2026-12-20T09:00:00Z",
  };
  const dupDeviceState = readDeviceLearningState("student-dup");
  const trappedExplorerBadge = resolveExplorerTopicMasteryBadge({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "introduction",
    doneRow: trappedRow,
    inProgress: false,
    reviewLogs: dupDeviceState.reviewLogs,
    mistakeBank: dupDeviceState.mistakeBank,
    referenceDate: refDate,
  });
  assert.equal(
    trappedExplorerBadge.tier,
    "needs_review",
    "Topic with canonical unresolved high-confidence mistake must display Needs Review, never Mastered"
  );
  assert.ok(trappedExplorerBadge.label.startsWith("Needs Review"));

  // Science "introduction" (same slug, clean 100% + reviewCount=1) IS mastered without cross-subject collision
  const cleanSciRow: StudentProgressRecord = {
    ...trappedRow,
    id: "acc-sci-clean",
    subject_id: "Science",
    chapter_id: "Force and Pressure",
  };
  const sciExplorerBadge = resolveExplorerTopicMasteryBadge({
    classNumber: 8,
    subjectSlug: "science",
    chapterSlug: "force-and-pressure-1",
    topicSlug: "introduction",
    doneRow: cleanSciRow,
    inProgress: false,
    reviewLogs: dupDeviceState.reviewLogs,
    mistakeBank: dupDeviceState.mistakeBank,
    referenceDate: refDate,
  });
  assert.equal(sciExplorerBadge.tier, "mastered");

  // Single-sitting 100% (reviewCount === 0) must NEVER award Mastered in spacedRepetition OR CurriculumExplorerSection
  const singleSittingBadge = resolveExplorerTopicMasteryBadge({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    topicSlug: "solving-equations",
    doneRow: single100Row,
    inProgress: false,
    reviewLogs: {},
    mistakeBank: [],
    referenceDate: refDate,
  });
  assert.equal(singleSittingBadge.tier, "demonstrated");
  assert.ok(singleSittingBadge.label.startsWith("Demonstrated"));
  assert.equal(
    computeTopicReviewSchedule(single100Row, null, refDate).masteryTier,
    "familiar",
    "Single 100% quiz with reviewCount === 0 must not immediately award mastered"
  );

  // Finding #3: Weighted Assessment Accuracy parity (1/1 = 100% + 5/10 = 50% -> 6/11 = 54.55% -> 55%)
  const weightedRegressionRows: StudentProgressRecord[] = [
    {
      id: "reg-a",
      student_id: "s-reg",
      class_id: "8",
      subject_id: "Mathematics",
      chapter_id: "Algebra Play",
      topic_id: "linear-expressions-and-identities",
      lesson_title: "13.1 Linear Expressions and Identities",
      score: 1,
      total_questions: 1, // 100%
      xp: 20,
      coins: 5,
      completed_at: "2026-12-19T10:00:00Z",
    },
    {
      id: "reg-b",
      student_id: "s-reg",
      class_id: "8",
      subject_id: "Mathematics",
      chapter_id: "Algebra Play",
      topic_id: "solving-equations",
      lesson_title: "13.2 Solving Equations",
      score: 5,
      total_questions: 10, // 50%
      xp: 40,
      coins: 15,
      completed_at: "2026-12-20T10:00:00Z",
    },
  ];
  const regProfile = buildStudentKnowledgeProfile({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: weightedRegressionRows,
    deviceState: readDeviceLearningState("s-reg"),
    referenceDate: refDate,
  });
  assert.equal(
    regProfile.overallAssessmentAccuracy,
    55,
    "Assessment A (1/1) + Assessment B (5/10) must yield weighted 6/11 = 55%, not unweighted 75%"
  );
  const regSubjAnalytics = buildSubjectAnalytics({
    classNumber: 8,
    subjects: CLASS8_CURRICULUM,
    progress: weightedRegressionRows,
    inProgressByTopic: {},
  });
  assert.equal(
    regSubjAnalytics.subjectsPerformance[0].averageAccuracy,
    55,
    "Subject accuracy must agree with weighted 55%"
  );
  // Confirm DashboardCommandCenter & ProgressIntelligence wire weighted accuracy from knowledgeProfile.overallAssessmentAccuracy (zero unweighted averaging)
  const dashCenterSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/dashboard/DashboardCommandCenter.tsx"),
    "utf8"
  );
  const progressIntelSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/intelligence/progressIntelligence.ts"),
    "utf8"
  );
  assert.ok(
    dashCenterSrc.includes("buildUnifiedLearningProfile") &&
      progressIntelSrc.includes(
        "weightedOverallAccuracyPct: params.knowledgeProfile.overallAssessmentAccuracy"
      ),
    "DashboardCommandCenter must wire weighted accuracy from knowledgeProfile.overallAssessmentAccuracy via UnifiedLearningProfile"
  );
  assert.ok(
    !dashCenterSrc.includes("sum / quizRows.length"),
    "DashboardCommandCenter must not compute an unweighted average over quizRows"
  );

  // Finding #4: Strict Prerequisite Evidence — zero-question ungraded row & mistake-only prerequisite
  const ungradedPrereqGaps = detectPrerequisiteGaps({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    progress: [
      {
        id: "ungraded-zero-q",
        student_id: "s-p-adv",
        class_id: "7",
        subject_id: "Mathematics",
        chapter_id: "Operations with Integers",
        topic_id: "adding-integers",
        lesson_title: "Adding Integers",
        score: 0,
        total_questions: 0,
        xp: 10,
        coins: 5,
        completed_at: "2026-12-18T10:00:00Z",
      },
    ],
  });
  const ungradedIntGap = ungradedPrereqGaps.find(
    (g) => g.prerequisite.chapterSlug === "operations-with-integers-10"
  );
  assert.equal(
    ungradedIntGap?.status,
    "unverified",
    "Zero-question ungraded progress row must NEVER count as demonstrated understanding"
  );
  assert.equal(ungradedIntGap?.recordedAccuracyPct, null);

  const mistakeOnlyPrereqGaps = detectPrerequisiteGaps({
    classNumber: 8,
    subjectSlug: "mathematics",
    chapterSlug: "algebra-play-13",
    progress: [],
    mistakeBank: [
      {
        id: "m-prereq-only",
        boardSlug: "cbse",
        classNumber: 7,
        subjectName: "Mathematics",
        subjectSlug: "mathematics",
        chapterName: "Operations with Integers",
        chapterSlug: "operations-with-integers-10",
        topicSlug: "adding-integers",
        topicName: "Adding Integers",
        question: "What is (-5) + (-3)?",
        options: ["-8", "8", "-2", "2"],
        studentAnswer: "8",
        correctAnswer: "-8",
        confidence: "confident",
        recordedAt: "2026-12-19T10:00:00Z",
        timesMissed: 1,
      },
    ],
  });
  const mistakeOnlyIntGap = mistakeOnlyPrereqGaps.find(
    (g) => g.prerequisite.chapterSlug === "operations-with-integers-10"
  );
  assert.equal(
    mistakeOnlyIntGap?.status,
    "weak",
    "Unresolved mistakes on a prerequisite must flag it as weak even when matching progress rows are absent"
  );

  console.log("wave2-learning-intelligence.test.ts PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
