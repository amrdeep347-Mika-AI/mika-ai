import assert from "node:assert/strict";
import { readDeviceLearningState, recordTopicSpacedReview } from "../src/lib/dashboard/learningTracker";
import { buildUnifiedLearningProfile } from "../src/lib/intelligence/unifiedProfile";
import { evaluateLearningGoals } from "../src/lib/intelligence/goalsEngine";
import type { DashboardSubjectNode } from "../src/lib/dashboard/analytics";
import type { StudentProgressRecord } from "../src/lib/db/progress";
import type {
  StudentLearningEvent,
  StudentLearningGoalRecord,
} from "../src/lib/intelligence/learningEvents";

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

const SUBJECTS: DashboardSubjectNode[] = [
  {
    id: "subj-math",
    name: "Mathematics",
    slug: "mathematics",
    chapters: [
      {
        id: "ch-quad",
        chapterNumber: 4,
        name: "Quadratic Equations",
        slug: "quadratic-equations",
        topics: [
          { id: "t-1", name: "Standard Form", slug: "standard-form", topicOrder: 1 },
          { id: "t-2", name: "Factorisation Method", slug: "factorisation-method", topicOrder: 2 },
        ],
      },
    ],
  },
];

async function main() {
  installMockLocalStorage();
  const refDate = new Date("2026-12-21T06:00:00Z"); // Monday 11:30 AM IST

  // ------------------------------------------------------------------
  // 1. Adversarial: Ungraded 0-question completion must NEVER satisfy chapter mastery or daily goal
  // ------------------------------------------------------------------
  const ungradedProgress: StudentProgressRecord[] = [
    {
      id: "r-ungraded-1",
      class_id: "10",
      subject_id: "Mathematics",
      chapter_id: "Quadratic Equations",
      topic_id: "standard-form",
      lesson_title: "Standard Form",
      score: 0,
      total_questions: 0,
      xp: 20,
      coins: 10,
      completed_at: "2026-12-21T04:00:00Z",
    },
  ];
  const chapterGoal: StudentLearningGoalRecord = {
    id: "g-ch-1",
    goal_type: "chapter_mastery",
    title: "Master Quadratic Equations (100%)",
    target_value: 100,
    class_number: 10,
    subject_slug: "mathematics",
    chapter_slug: "quadratic-equations",
    status: "active",
    created_at: "2026-12-20T00:00:00Z",
  };

  const ungradedProfile = buildUnifiedLearningProfile({
    studentId: "s-ungraded",
    classNumber: 10,
    subjects: SUBJECTS,
    progress: ungradedProgress,
    deviceState: readDeviceLearningState("s-ungraded"),
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });

  const ungradedGoals = evaluateLearningGoals({
    profile: ungradedProfile,
    progress: ungradedProgress,
    savedGoals: [chapterGoal],
    dailyGoalTopics: 1,
    referenceDate: refDate,
  });

  assert.equal(
    ungradedGoals.dailyGoal.currentValue,
    0,
    "Ungraded completion (total_questions === 0) must NOT satisfy verified daily topic goal"
  );
  const evalChapterGoal = [...ungradedGoals.activeGoals, ...ungradedGoals.completedGoals].find(
    (g) => g.goal.id === "g-ch-1"
  );
  assert.equal(
    evalChapterGoal?.currentValue,
    0,
    "Ungraded completion must NOT count as chapter mastery"
  );
  assert.equal(evalChapterGoal?.isAchieved, false);
  assert.equal(
    ungradedGoals.milestones.find((m) => m.id === "ms-first-verified")?.unlocked,
    false
  );

  // ------------------------------------------------------------------
  // 2. Real Verified Mastery & Revision Events Satisfy Goals & Milestones
  // ------------------------------------------------------------------
  const userId = "s-verified-goals";
  const gradedProgress: StudentProgressRecord[] = [
    {
      id: "r-g1",
      class_id: "10",
      subject_id: "Mathematics",
      chapter_id: "Quadratic Equations",
      topic_id: "standard-form",
      lesson_title: "Standard Form",
      score: 9,
      total_questions: 10,
      xp: 30,
      coins: 10,
      completed_at: "2026-12-21T04:00:00Z",
    },
    {
      id: "r-g2",
      class_id: "10",
      subject_id: "Mathematics",
      chapter_id: "Quadratic Equations",
      topic_id: "factorisation-method",
      lesson_title: "Factorisation Method",
      score: 10,
      total_questions: 10,
      xp: 30,
      coins: 10,
      completed_at: "2026-12-21T05:00:00Z",
    },
  ];
  recordTopicSpacedReview(userId, {
    topicKey: "10:mathematics:quadratic-equations:standard-form",
    classNumber: 10,
    subjectSlug: "mathematics",
    chapterSlug: "quadratic-equations",
    topicSlug: "standard-form",
    accuracyPct: 95,
  });
  recordTopicSpacedReview(userId, {
    topicKey: "10:mathematics:quadratic-equations:factorisation-method",
    classNumber: 10,
    subjectSlug: "mathematics",
    chapterSlug: "quadratic-equations",
    topicSlug: "factorisation-method",
    accuracyPct: 100,
  });

  const events: StudentLearningEvent[] = [
    {
      id: "e-resolve-1",
      concept_key: "10:mathematics:quadratic-equations:standard-form",
      class_number: 10,
      subject_slug: "mathematics",
      chapter_slug: "quadratic-equations",
      topic_slug: "standard-form",
      event_type: "mistake_resolved",
      occurred_at: "2026-12-21T04:30:00Z",
    },
  ];

  const strongProfile = buildUnifiedLearningProfile({
    studentId: userId,
    classNumber: 10,
    subjects: SUBJECTS,
    progress: gradedProgress,
    deviceState: readDeviceLearningState(userId),
    learningEvents: events,
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });

  const strongGoals = evaluateLearningGoals({
    profile: strongProfile,
    progress: gradedProgress,
    learningEvents: events,
    savedGoals: [chapterGoal],
    dailyGoalTopics: 2,
    referenceDate: refDate,
  });

  assert.equal(strongGoals.dailyGoal.isAchieved, true);
  assert.equal(strongGoals.dailyGoal.currentValue, 2);
  const completedChGoal = strongGoals.completedGoals.find(
    (g) => g.goal.id === "g-ch-1"
  );
  assert.ok(completedChGoal?.isAchieved, "Both verified topics achieve 100% chapter goal");
  assert.equal(
    strongGoals.milestones.find((m) => m.id === "ms-first-mastered")?.unlocked,
    true
  );
  assert.equal(
    strongGoals.milestones.find((m) => m.id === "ms-chapter-mastered")?.unlocked,
    true
  );
  assert.equal(
    strongGoals.milestones.find((m) => m.id === "ms-trap-slayer")?.unlocked,
    true
  );

  console.log("PASS: tests/wave4-goals-engine.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-goals-engine.test.ts", err);
  process.exit(1);
});
