import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildUnifiedLearningProfile } from "../src/lib/intelligence/unifiedProfile";
import { buildSmartRevisionPlan } from "../src/lib/intelligence/revisionPlanner";
import { evaluateLearningGoals } from "../src/lib/intelligence/goalsEngine";
import { buildMonthlyActivity, type DashboardSubjectNode } from "../src/lib/dashboard/analytics";
import type { DashboardServerPayload } from "../src/lib/dashboard/serverData";
import type { StudentProgressRecord } from "../src/lib/db/progress";
import type { StudentDeviceLearningState } from "../src/lib/dashboard/learningTracker";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

const SUBJECTS: DashboardSubjectNode[] = [
  {
    id: "s-sci",
    name: "Science",
    slug: "science",
    chapters: [
      {
        id: "ch-elec",
        chapterNumber: 11,
        name: "Electricity",
        slug: "electricity-11",
        topics: [
          { id: "t-1", name: "Electric Current", slug: "electric-current", topicOrder: 1 },
          { id: "t-2", name: "Ohm's Law", slug: "ohms-law", topicOrder: 2 },
        ],
      },
    ],
  },
];

const EMPTY_DEVICE: StudentDeviceLearningState = {
  lastSession: null,
  inProgressByTopic: {},
  totalStudySeconds: 0,
  studySecondsByDay: {},
  studySecondsBySubject: {},
  dailyGoalTopics: 1,
  dailyRevisionCap: 4,
  timeZone: "Asia/Kolkata",
  localGoals: [],
  pendingSyncEvents: [],
  dismissedNotificationIds: [],
  mistakeBank: [],
  reviewLogs: {},
  strategyStats: {},
  confidenceCalibration: {
    confidentCorrect: 0,
    confidentWrong: 0,
    unsureCorrect: 0,
    unsureWrong: 0,
    somewhatCorrect: 0,
    somewhatWrong: 0,
  },
};

async function main() {
  const { DashboardCommandCenter } = await import(
    "../src/components/dashboard/DashboardCommandCenter"
  );
  const { SmartRevisionPlannerSection } = await import(
    "../src/components/dashboard/SmartRevisionPlannerSection"
  );
  const { GoalsAndProgressSection } = await import(
    "../src/components/dashboard/GoalsAndProgressSection"
  );

  // 1. Fresh student Dashboard 2.0 SSR render check
  const freshPayload: DashboardServerPayload = {
    user: { id: "u-fresh", email: "fresh@mikaai.in", avatarUrl: null, fullName: "Riya Sharma" },
    profile: {
      id: "u-fresh",
      first_name: "Riya",
      last_name: "Sharma",
      phone: "",
      board: "CBSE",
      class_number: 10,
      teaching_language: "English",
    },
    progress: [],
    learningEvents: [],
    learningGoals: [],
    cloudSyncStatus: "synced",
    studentTimeZone: "Asia/Kolkata",
    dailyRevisionCap: 4,
    academicSession: "2025-26",
    enrolledClassNumber: 10,
    boardSlug: "cbse",
    subjects: SUBJECTS,
    availableClassNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  };

  const freshHtml = renderToStaticMarkup(
    React.createElement(DashboardCommandCenter, { initialData: freshPayload })
  );

  // Verify 5-Hub Navigation + all 7 core Today questions + honest empty states
  assert.ok(freshHtml.includes("Today"), "Must render Today hub");
  assert.ok(freshHtml.includes("Path &amp; Syllabus"), "Must render Path & Syllabus hub");
  assert.ok(freshHtml.includes("Revision Planner"), "Must render Revision Planner hub");
  assert.ok(freshHtml.includes("Goals &amp; Progress"), "Must render Goals & Progress hub");
  assert.ok(freshHtml.includes("Profile &amp; Settings"), "Must render Profile & Settings hub");
  assert.ok(freshHtml.includes("Smart Study Plan"), "Must render deterministic Study Coach card");
  assert.ok(freshHtml.includes("Recommended Next Step"), "Must render Personalised Path");
  assert.ok(freshHtml.includes("Revise Today"), "Must render Today's Revision Queue");
  assert.ok(freshHtml.includes("Doing Well In"), "Must render Strengths card");
  assert.ok(freshHtml.includes("Needs Attention"), "Must render Struggling card");
  assert.ok(freshHtml.includes("Goal Progress"), "Must render Goal Progress card");
  assert.ok(freshHtml.includes("Asia/Kolkata"), "Must show student timezone");
  assert.ok(freshHtml.includes("Cloud Synced"), "Must show sync indicator");
  assert.ok(
    freshHtml.includes("No verified strengths recorded yet"),
    "Brand-new student must see honest empty strength state"
  );

  // 2. Active student Revision Planner + Goals & Progress SSR checks
  const progress: StudentProgressRecord[] = [
    {
      id: "p1",
      class_id: "10",
      subject_id: "Science",
      chapter_id: "Electricity",
      topic_id: "ohms-law",
      lesson_title: "Ohm's Law",
      score: 6,
      total_questions: 10,
      xp: 20,
      coins: 5,
      completed_at: "2026-12-10T10:00:00Z",
    },
  ];
  const refDate = new Date("2026-12-21T06:00:00Z");
  const profile = buildUnifiedLearningProfile({
    studentId: "u-active",
    firstName: "Aarav",
    classNumber: 10,
    subjects: SUBJECTS,
    progress,
    deviceState: EMPTY_DEVICE,
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });
  const revPlan = buildSmartRevisionPlan({
    progress,
    subjects: SUBJECTS,
    classNumber: 10,
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });
  const goalsOverview = evaluateLearningGoals({
    profile,
    progress,
    dailyGoalTopics: 2,
    referenceDate: refDate,
  });
  const monthly = buildMonthlyActivity(progress, refDate, "Asia/Kolkata");

  const revHtml = renderToStaticMarkup(
    React.createElement(SmartRevisionPlannerSection, {
      revisionPlan: revPlan,
      revisionEffectiveness: profile.intelligence.revisionEffectiveness,
      mistakeBank: [],
      onResolveMistake: () => {},
    })
  );
  assert.ok(revHtml.includes("Today&#x27;s Prioritised Revision Queue"));
  assert.ok(revHtml.includes("Upcoming Revision Calendar"));
  assert.ok(revHtml.includes("Ohm&#x27;s Law"));

  const goalsHtml = renderToStaticMarkup(
    React.createElement(GoalsAndProgressSection, {
      classNumber: 10,
      subjects: SUBJECTS,
      profile,
      goalsOverview,
      calendarDays: monthly.calendarDays,
      onCreateGoal: async () => {},
      onDeleteGoal: async () => {},
    })
  );
  assert.ok(goalsHtml.includes("Personal Learning Milestones"));
  assert.ok(goalsHtml.includes("28-Day Consistency Heatmap (Asia/Kolkata)"));
  assert.ok(goalsHtml.includes("60%"), "Must display verified weighted accuracy");

  console.log("PASS: tests/wave4-dashboard-ui.test.tsx");
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-dashboard-ui.test.tsx", err);
  process.exit(1);
});
