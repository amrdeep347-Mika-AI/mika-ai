import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import {
  computeAchievements,
  computeBestLearningStreak,
  computeLearningStreak,
  type StudentProgressRecord,
} from "../src/lib/db/progress";
import {
  buildClassroomTopicHref,
  buildDashboardNotifications,
  buildMikaRecommendations,
  buildMonthlyActivity,
  buildRecentActivityTimeline,
  buildSubjectAnalytics,
  buildWeeklyActivity,
  resolveContinueLearningTarget,
  type DashboardSubjectNode,
} from "../src/lib/dashboard/analytics";
import {
  addRecordedStudySeconds,
  clearTopicCheckpoint,
  dismissDashboardNotification,
  formatStudyDuration,
  readDeviceLearningState,
  recordLessonCheckpoint,
  saveDailyGoalTopics,
} from "../src/lib/dashboard/learningTracker";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

const SAMPLE_CURRICULUM: DashboardSubjectNode[] = [
  {
    id: "subj-math",
    name: "Mathematics",
    slug: "mathematics",
    category: "mathematics",
    subjectCode: "041",
    chapters: [
      {
        id: "ch-patterns",
        chapterNumber: 1,
        name: "Patterns in Mathematics",
        slug: "patterns-in-mathematics",
        topics: [
          {
            id: "top-1",
            name: "1.1 What is Mathematics?",
            slug: "what-is-mathematics",
            topicOrder: 1,
          },
          {
            id: "top-2",
            name: "1.2 Patterns in Numbers",
            slug: "patterns-in-numbers",
            topicOrder: 2,
          },
        ],
      },
      {
        id: "ch-fractions",
        chapterNumber: 7,
        name: "Fractions",
        slug: "fractions",
        topics: [
          {
            id: "top-3",
            name: "7.1 Fractional Units and Equal Shares",
            slug: "fractional-units-and-equal-shares",
            topicOrder: 1,
          },
        ],
      },
    ],
  },
  {
    id: "subj-sci",
    name: "Science",
    slug: "science",
    category: "science",
    subjectCode: "086",
    chapters: [
      {
        id: "ch-wonder",
        chapterNumber: 1,
        name: "The Wonderful World of Science",
        slug: "the-wonderful-world-of-science",
        topics: [
          {
            id: "top-s1",
            name: "1.1 Exploring Science",
            slug: "exploring-science",
            topicOrder: 1,
          },
        ],
      },
    ],
  },
];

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
  const refDate = new Date("2026-12-16T12:00:00Z");

  // ------------------------------------------------------------------
  // 1. New student (0 progress): honest empty metrics, no fake numbers
  // ------------------------------------------------------------------
  const emptyState = readDeviceLearningState("student-new");
  assert.equal(emptyState.totalStudySeconds, 0);
  assert.equal(formatStudyDuration(emptyState.totalStudySeconds), "0m");

  const emptySubjAnalytics = buildSubjectAnalytics({
    classNumber: 6,
    boardSlug: "cbse",
    subjects: SAMPLE_CURRICULUM,
    progress: [],
    inProgressByTopic: emptyState.inProgressByTopic,
  });

  assert.equal(emptySubjAnalytics.completedTopicsCount, 0);
  assert.equal(emptySubjAnalytics.completedChaptersCount, 0);
  assert.equal(emptySubjAnalytics.totalTopicsCount, 4);
  assert.equal(emptySubjAnalytics.subjectsPerformance[0].averageAccuracy, null);
  assert.equal(emptySubjAnalytics.subjectsPerformance[0].quizAttempts, 0);

  const emptyWeekly = buildWeeklyActivity([], refDate);
  assert.equal(emptyWeekly.length, 7);
  assert.ok(emptyWeekly.every((d) => d.lessonsCount === 0 && d.xp === 0));

  const emptyMonthly = buildMonthlyActivity([], refDate);
  assert.equal(emptyMonthly.calendarDays.length, 28);
  assert.equal(emptyMonthly.weeklyBuckets.length, 4);

  const freshContinue = resolveContinueLearningTarget({
    classNumber: 6,
    boardSlug: "cbse",
    subjects: SAMPLE_CURRICULUM,
    progress: [],
    deviceState: emptyState,
  });
  assert.equal(freshContinue?.source, "curriculum-start");
  assert.equal(freshContinue?.topicSlug, "what-is-mathematics");

  // ------------------------------------------------------------------
  // 2. Device checkpoint isolation & classroom resume/tab href builders
  // ------------------------------------------------------------------
  recordLessonCheckpoint("student-a", {
    boardSlug: "cbse",
    classNumber: 6,
    subjectSlug: "mathematics",
    subjectName: "Mathematics",
    chapterSlug: "patterns-in-mathematics",
    chapterName: "Patterns in Mathematics",
    topicSlug: "patterns-in-numbers",
    topicName: "1.2 Patterns in Numbers",
    stepIndex: 2,
    totalSteps: 6,
    language: "English",
  });
  addRecordedStudySeconds("student-a", 125);
  saveDailyGoalTopics("student-a", 3);
  dismissDashboardNotification("student-a", "notif-daily-goal-3");

  const stateA = readDeviceLearningState("student-a");
  const stateB = readDeviceLearningState("student-b");
  assert.equal(stateA.lastSession?.topicSlug, "patterns-in-numbers");
  assert.equal(stateA.totalStudySeconds, 125);
  assert.equal(formatStudyDuration(stateA.totalStudySeconds), "2m");
  assert.equal(stateA.dailyGoalTopics, 3);
  assert.equal(stateB.lastSession, null, "Student B must stay isolated from Student A");
  assert.equal(stateB.totalStudySeconds, 0);

  const resumeContinue = resolveContinueLearningTarget({
    classNumber: 6,
    boardSlug: "cbse",
    subjects: SAMPLE_CURRICULUM,
    progress: [],
    deviceState: stateA,
  });
  assert.equal(resumeContinue?.source, "in-progress");
  assert.equal(resumeContinue?.stepIndex, 2);
  assert.ok(resumeContinue?.href.includes("resumeStep=2"));
  assert.ok(
    buildClassroomTopicHref({
      classNumber: 6,
      subjectSlug: "mathematics",
      chapterSlug: "fractions",
      topicSlug: "fractional-units-and-equal-shares",
      tab: "quiz",
    }).includes("tab=quiz")
  );

  // Completing the topic clears checkpoint cleanly
  clearTopicCheckpoint("student-a", {
    classNumber: 6,
    subjectSlug: "mathematics",
    chapterSlug: "patterns-in-mathematics",
    topicSlug: "patterns-in-numbers",
  });
  assert.equal(readDeviceLearningState("student-a").lastSession, null);

  // ------------------------------------------------------------------
  // 3. Partial + Completed + Weak Topic (<70%) + Chapter Complete + Spaced Revision
  // ------------------------------------------------------------------
  const activeRecords: StudentProgressRecord[] = [
    {
      id: "p-1",
      student_id: "student-a",
      class_id: "6",
      subject_id: "Mathematics",
      chapter_id: "Patterns in Mathematics",
      topic_id: "what-is-mathematics",
      lesson_title: "1.1 What is Mathematics?",
      score: 5,
      total_questions: 5,
      xp: 85,
      coins: 30,
      completed_at: "2026-12-16T09:00:00Z",
    },
    {
      id: "p-2",
      student_id: "student-a",
      class_id: "6",
      subject_id: "Mathematics",
      chapter_id: "Patterns in Mathematics",
      topic_id: "patterns-in-numbers",
      lesson_title: "1.2 Patterns in Numbers",
      score: 1,
      total_questions: 3, // 33% weak topic!
      xp: 25,
      coins: 10,
      completed_at: "2026-12-01T10:00:00Z", // >7d old -> spaced revision eligible
    },
  ];

  const subjStats = buildSubjectAnalytics({
    classNumber: 6,
    boardSlug: "cbse",
    subjects: SAMPLE_CURRICULUM,
    progress: activeRecords,
    inProgressByTopic: {},
  });

  const mathPerf = subjStats.subjectsPerformance.find(
    (s) => s.subjectSlug === "mathematics"
  )!;
  assert.equal(mathPerf.completedChapters, 1, "Chapter 1 has both topics completed");
  assert.equal(mathPerf.completedTopics, 2);
  assert.equal(mathPerf.weakTopics.length, 1);
  assert.equal(mathPerf.weakTopics[0].accuracyPct, 33);
  assert.equal(mathPerf.nextTopic?.topicSlug, "fractional-units-and-equal-shares");

  const streak = computeLearningStreak(activeRecords, refDate);
  const bestStreak = computeBestLearningStreak(activeRecords);
  assert.equal(streak, 1);
  assert.equal(bestStreak, 1);

  const badges = computeAchievements(activeRecords, streak, {
    bestStreakDays: bestStreak,
    completedChaptersCount: subjStats.completedChaptersCount,
  });
  assert.ok(badges.find((b) => b.id === "chapter-complete")?.unlocked);
  assert.ok(badges.find((b) => b.id === "quiz-ace")?.unlocked);
  assert.equal(badges.find((b) => b.id === "math-explorer")?.unlocked, false);
  assert.equal(badges.find((b) => b.id === "quiz-master")?.unlocked, false);
  assert.equal(badges.find((b) => b.id === "streak-7")?.unlocked, false);

  const threeMasterRecords: StudentProgressRecord[] = [
    ...activeRecords,
    {
      id: "p-3",
      student_id: "student-a",
      class_id: "6",
      subject_id: "Mathematics",
      chapter_id: "Fractions",
      topic_id: "fractional-units-and-equal-shares",
      lesson_title: "7.1 Fractional Units and Equal Shares",
      score: 5,
      total_questions: 5,
      xp: 85,
      coins: 30,
      completed_at: "2026-12-15T10:00:00Z",
    },
    {
      id: "p-4",
      student_id: "student-a",
      class_id: "6",
      subject_id: "Mathematics",
      chapter_id: "Lines",
      topic_id: "point-and-line",
      lesson_title: "2.1 Point and Line",
      score: 9,
      total_questions: 10,
      xp: 90,
      coins: 30,
      completed_at: "2026-12-14T10:00:00Z",
    },
  ];
  const masterBadges = computeAchievements(threeMasterRecords, 3, {
    bestStreakDays: 3,
    completedChaptersCount: 1,
  });
  assert.ok(masterBadges.find((b) => b.id === "math-explorer")?.unlocked);
  assert.ok(masterBadges.find((b) => b.id === "quiz-master")?.unlocked);

  const recs = buildMikaRecommendations({
    classNumber: 6,
    boardSlug: "cbse",
    progress: activeRecords,
    subjectsPerformance: subjStats.subjectsPerformance,
    continueTarget: resolveContinueLearningTarget({
      classNumber: 6,
      boardSlug: "cbse",
      subjects: SAMPLE_CURRICULUM,
      progress: activeRecords,
      deviceState: emptyState,
    }),
    referenceDate: refDate,
  });
  assert.ok(recs.some((r) => r.kind === "revise_weak_topic"));
  assert.ok(recs.some((r) => r.kind === "start_subject"));
  assert.ok(recs.some((r) => r.kind === "spaced_revision"));

  const notifs = buildDashboardNotifications({
    progress: activeRecords,
    achievements: badges,
    recommendations: recs,
    academicSession: "2025-26",
    classNumber: 6,
    dailyCompletedCount: 1,
    dailyGoalTopics: 2,
  });
  assert.ok(notifs.some((n) => n.kind === "revision"));

  const timeline = buildRecentActivityTimeline({
    progress: activeRecords,
    achievements: badges,
    deviceState: emptyState,
  });
  assert.ok(timeline.some((t) => t.kind === "lesson_completed"));

  // ------------------------------------------------------------------
  // 4. API & SSR Security Checks (/api/dashboard/curriculum & serverData)
  // ------------------------------------------------------------------
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;
  let mockAuthenticatedUser: { id: string; email: string } | null = null;
  modProto._load = function (
    request: string,
    parent: unknown,
    isMain: boolean
  ) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: mockAuthenticatedUser,
          supabase: {},
        }),
      };
    }
    if (request === "@/lib/dashboard/serverData") {
      return {
        fetchClassCurriculumFromDb: async () => SAMPLE_CURRICULUM,
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const routeMod = await import("../app/api/dashboard/curriculum/route");
    const unauthRes = await routeMod.GET(
      new Request("http://127.0.0.1/api/dashboard/curriculum?classNumber=6")
    );
    assert.equal(unauthRes.status, 401, "Unauthenticated curriculum API call must return 401");

    mockAuthenticatedUser = { id: "student-a", email: "a@example.com" };
    const invalidRes = await routeMod.GET(
      new Request("http://127.0.0.1/api/dashboard/curriculum?classNumber=99")
    );
    assert.equal(invalidRes.status, 400, "Out-of-range classNumber must return 400");

    const okRes = await routeMod.GET(
      new Request("http://127.0.0.1/api/dashboard/curriculum?classNumber=6")
    );
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as { classNumber: number; subjects: unknown[] };
    assert.equal(okJson.classNumber, 6);
    assert.equal(okJson.subjects.length, 2);
  } finally {
    modProto._load = origLoad;
  }

  // Static audit of RLS-scoping in serverData.ts & SSR auth redirect in app/dashboard/page.tsx
  const serverDataSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/dashboard/serverData.ts"),
    "utf8"
  );
  assert.ok(serverDataSrc.includes('.eq("student_id", user.id)'));
  assert.ok(serverDataSrc.includes('.eq("id", user.id)'));
  assert.ok(!serverDataSrc.includes("SUPABASE_SERVICE_ROLE_KEY"));

  const dashboardPageSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dashboard/page.tsx"),
    "utf8"
  );
  assert.ok(dashboardPageSrc.includes('redirect("/login?redirect=/dashboard")'));

  console.log("dashboard-command-center.test.ts PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
