import assert from "node:assert/strict";
import {
  computeAdaptiveEaseMultiplier,
  computeTopicReviewSchedule,
} from "../src/lib/dashboard/spacedRepetition";
import {
  buildSubjectAnalytics,
  resolveContinueLearningTarget,
  type DashboardSubjectNode,
} from "../src/lib/dashboard/analytics";
import {
  readDeviceLearningState,
  recordSavedMistakes,
  recordTopicSpacedReview,
} from "../src/lib/dashboard/learningTracker";
import { buildUnifiedLearningProfile } from "../src/lib/intelligence/unifiedProfile";
import { buildSmartRevisionPlan } from "../src/lib/intelligence/revisionPlanner";
import { buildPersonalisedLearningPath } from "../src/lib/intelligence/learningPath";
import { resolvePrerequisitesForChapter } from "../src/lib/intelligence/prerequisiteGraph";
import type { StudentProgressRecord } from "../src/lib/db/progress";
import type { StudentLearningGoalRecord } from "../src/lib/intelligence/learningEvents";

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

const CLASS10_SUBJECTS: DashboardSubjectNode[] = [
  {
    id: "subj-sci",
    name: "Science",
    slug: "science",
    chapters: [
      {
        id: "ch-elec",
        chapterNumber: 11,
        name: "Electricity",
        slug: "electricity-11",
        topics: [
          { id: "t-1", name: "Electric Current and Circuit", slug: "electric-current", topicOrder: 1 },
          { id: "t-2", name: "Ohm's Law", slug: "ohms-law", topicOrder: 2 },
          { id: "t-3", name: "Resistors in Series and Parallel", slug: "resistors-series-parallel", topicOrder: 3 },
          { id: "t-4", name: "Heating Effect of Electric Current", slug: "heating-effect", topicOrder: 4 },
          { id: "t-5", name: "Electric Power", slug: "electric-power", topicOrder: 5 },
          { id: "t-6", name: "Circuit Numerals", slug: "circuit-numericals", topicOrder: 6 },
        ],
      },
      {
        id: "ch-life",
        chapterNumber: 5,
        name: "Life Processes",
        slug: "life-processes-5",
        topics: [
          { id: "t-life-1", name: "Nutrition", slug: "nutrition", topicOrder: 1 },
        ],
      },
    ],
  },
];

async function main() {
  installMockLocalStorage();
  const refDate = new Date("2026-12-21T05:00:00Z"); // 10:30 AM IST Dec 21

  // ------------------------------------------------------------------
  // 1. Adaptive Ease Multiplier & Honest Ungraded Memory Strength
  // ------------------------------------------------------------------
  assert.equal(computeAdaptiveEaseMultiplier(1.0, 95, false), 1.1);
  assert.equal(computeAdaptiveEaseMultiplier(1.3, 95, false), 1.35); // upper bound
  assert.equal(computeAdaptiveEaseMultiplier(1.0, 80, false), 1.0); // steady
  assert.equal(computeAdaptiveEaseMultiplier(1.0, 60, false), 0.85); // contraction
  assert.equal(computeAdaptiveEaseMultiplier(0.8, 95, true), 0.75); // high-conf trap lowers ease

  const ungradedRow: StudentProgressRecord = {
    id: "r-ungraded",
    class_id: "10",
    subject_id: "Science",
    chapter_id: "Electricity",
    topic_id: "electric-power",
    lesson_title: "Electric Power",
    score: 0,
    total_questions: 0,
    xp: 10,
    coins: 5,
    completed_at: "2026-12-20T05:00:00Z",
  };
  const ungradedSched = computeTopicReviewSchedule(
    ungradedRow,
    null,
    refDate,
    "Asia/Kolkata"
  );
  assert.equal(ungradedSched.hasGradedEvidence, false);
  assert.equal(
    ungradedSched.verifiedMemoryStrengthPct,
    null,
    "Ungraded completion must NOT fabricate a verified memory strength percentage"
  );
  assert.equal(ungradedSched.masteryTier, "needs_review");

  // ------------------------------------------------------------------
  // 2. Smart Revision Planner: Daily Cap, Forgotten Detection & 14d Schedule
  // ------------------------------------------------------------------
  const userId = "student-w4-rev";
  const progress: StudentProgressRecord[] = [
    // Mastered & NOT due (completed Dec 19, reviewed Dec 20 with 100%, interval 14d+)
    {
      id: "r-mastered",
      class_id: "10",
      subject_id: "Science",
      chapter_id: "Electricity",
      topic_id: "electric-current",
      lesson_title: "Electric Current and Circuit",
      score: 10,
      total_questions: 10,
      xp: 30,
      coins: 10,
      completed_at: "2026-12-18T10:00:00Z",
    },
    // Forgotten risk: studied 12 days ago with 70% (3d interval -> 9d overdue!)
    {
      id: "r-forgotten",
      class_id: "10",
      subject_id: "Science",
      chapter_id: "Electricity",
      topic_id: "ohms-law",
      lesson_title: "Ohm's Law",
      score: 7,
      total_questions: 10,
      xp: 20,
      coins: 5,
      completed_at: "2026-12-09T10:00:00Z",
    },
    // Weak topic with high-confidence trap (50%)
    {
      id: "r-trap",
      class_id: "10",
      subject_id: "Science",
      chapter_id: "Electricity",
      topic_id: "resistors-series-parallel",
      lesson_title: "Resistors in Series and Parallel",
      score: 5,
      total_questions: 10,
      xp: 15,
      coins: 5,
      completed_at: "2026-12-19T10:00:00Z",
    },
    // Due today: 70% studied 3 days ago
    {
      id: "r-due-1",
      class_id: "10",
      subject_id: "Science",
      chapter_id: "Electricity",
      topic_id: "heating-effect",
      lesson_title: "Heating Effect of Electric Current",
      score: 7,
      total_questions: 10,
      xp: 20,
      coins: 5,
      completed_at: "2026-12-17T10:00:00Z",
    },
    // Upcoming in 2 days: 80% studied yesterday (3d interval -> due Dec 23)
    {
      id: "r-upcoming",
      class_id: "10",
      subject_id: "Science",
      chapter_id: "Electricity",
      topic_id: "circuit-numericals",
      lesson_title: "Circuit Numerals",
      score: 8,
      total_questions: 10,
      xp: 20,
      coins: 5,
      completed_at: "2026-12-20T10:00:00Z",
    },
    ungradedRow,
  ];

  // Confirm mastered status on electric-current via spaced review on Dec 20
  recordTopicSpacedReview(userId, {
    topicKey: "10:science:electricity-11:electric-current",
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity-11",
    topicSlug: "electric-current",
    accuracyPct: 100,
  });
  recordSavedMistakes(userId, [
    {
      boardSlug: "cbse",
      classNumber: 10,
      subjectName: "Science",
      subjectSlug: "science",
      chapterName: "Electricity",
      chapterSlug: "electricity-11",
      topicSlug: "resistors-series-parallel",
      topicName: "Resistors in Series and Parallel",
      question: "Total resistance in parallel is always greater than largest R?",
      options: ["Yes", "No"],
      studentAnswer: "Yes",
      correctAnswer: "No",
      confidence: "confident",
    },
  ]);

  const deviceState = readDeviceLearningState(userId);
  // Pin mastered log timestamp cleanly to Dec 20 so it's fresh (not due)
  const masteredKey = "10:science:electricity-11:electric-current";
  deviceState.reviewLogs[masteredKey] = {
    ...deviceState.reviewLogs[masteredKey],
    lastReviewedAt: "2026-12-20T10:00:00Z",
    reviewCount: 2,
    easeMultiplier: 1.2,
  };

  const chapterGoal: StudentLearningGoalRecord = {
    id: "goal-ch-life",
    goal_type: "chapter_mastery",
    title: "Master Life Processes",
    target_value: 80,
    class_number: 10,
    subject_slug: "science",
    chapter_slug: "life-processes-5",
    status: "active",
    created_at: "2026-12-20T00:00:00Z",
  };

  const revisionPlan = buildSmartRevisionPlan({
    progress,
    subjects: CLASS10_SUBJECTS,
    classNumber: 10,
    reviewLogs: deviceState.reviewLogs,
    activeGoals: [chapterGoal],
    dailyCap: 3,
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });

  assert.equal(
    revisionPlan.dailyQueue.length,
    3,
    "Daily Revision Queue must strictly obey dailyCap = 3"
  );
  assert.ok(
    revisionPlan.overflowDueCount >= 1,
    "Remaining due items beyond dailyCap must be accounted in overflowDueCount"
  );
  assert.ok(
    revisionPlan.forgottenConcepts.some((c) => c.topicSlug === "ohms-law"),
    "12-day-old 70% topic must be detected as Forgotten Risk"
  );
  assert.equal(revisionPlan.upcoming7Days.length, 7);
  assert.equal(revisionPlan.upcoming14Days.length, 14);
  assert.ok(
    revisionPlan.upcoming7Days.some((day) =>
      day.items.some((item) => item.topicSlug === "circuit-numericals")
    ),
    "Upcoming 3-day topic must appear in upcoming 7-day calendar schedule"
  );

  // ------------------------------------------------------------------
  // 3. Personalised Learning Path: Mastered-Topic Suppression & Goal Alignment
  // ------------------------------------------------------------------
  const unifiedProfile = buildUnifiedLearningProfile({
    studentId: userId,
    firstName: "Meera",
    classNumber: 10,
    subjects: CLASS10_SUBJECTS,
    progress,
    deviceState,
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });

  const { subjectsPerformance } = buildSubjectAnalytics({
    classNumber: 10,
    boardSlug: "cbse",
    subjects: CLASS10_SUBJECTS,
    progress,
    inProgressByTopic: deviceState.inProgressByTopic,
  });

  const continueTarget = resolveContinueLearningTarget({
    classNumber: 10,
    boardSlug: "cbse",
    subjects: CLASS10_SUBJECTS,
    progress,
    deviceState,
  });

  const learningPath = buildPersonalisedLearningPath({
    profile: unifiedProfile,
    revisionPlan,
    subjects: CLASS10_SUBJECTS,
    subjectsPerformance,
    continueTarget,
    activeGoals: [chapterGoal],
  });

  assert.ok(learningPath.primaryAction, "Path must always surface a primary action");
  assert.equal(
    learningPath.primaryAction?.kind,
    "repair_misconception",
    "High-confidence trap must outrank routine syllabus items"
  );
  assert.ok(
    !learningPath.todayQueue.some(
      (item) => item.conceptKey === masteredKey
    ),
    "Already-mastered non-due topic MUST be suppressed from Today's Learning Path"
  );
  assert.ok(
    learningPath.suppressedMasteredCount >= 1,
    "Mastered-topic suppression must be tracked accurately"
  );
  assert.ok(
    learningPath.todayQueue.every(
      (item) => item.whyRecommended.length > 15 && item.evidenceChips.length > 0
    ),
    "Every recommendation must carry a plain-language rationale and evidence chips"
  );

  // Expanded NCERT prerequisite graph check (Class 10 Biology -> Class 9 Cell)
  const bioPrereqs = resolvePrerequisitesForChapter({
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "life-processes-5",
    chapterName: "Life Processes",
  });
  assert.ok(
    bioPrereqs.some((p) => p.classNumber === 9 && p.chapterSlug === "the-fundamental-unit-of-life-5"),
    "Expanded prerequisite graph must link Class 10 Life Processes to Class 9 Fundamental Unit of Life"
  );

  console.log("PASS: tests/wave4-revision-and-path.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-revision-and-path.test.ts", err);
  process.exit(1);
});
