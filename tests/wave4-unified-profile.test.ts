import assert from "node:assert/strict";
import {
  DEFAULT_STUDENT_TIMEZONE,
  addDaysToDateKey,
  diffDateKeys,
  getCurrentWeekDateKeys,
  getStudentTodayKey,
  toStudentDateKey,
} from "../src/lib/time/studentCalendar";
import {
  computeBestLearningStreak,
  computeLearningStreak,
  computeSubjectBreakdown,
  type StudentProgressRecord,
} from "../src/lib/db/progress";
import {
  resolveContinueLearningTarget,
  type DashboardSubjectNode,
} from "../src/lib/dashboard/analytics";
import {
  addRecordedStudySeconds,
  readDeviceLearningState,
  recordLessonCheckpoint,
  recordSavedMistakes,
  recordTopicSpacedReview,
} from "../src/lib/dashboard/learningTracker";
import { countCanonicalUniqueTopics } from "../src/lib/intelligence/progressIntelligence";
import { buildUnifiedLearningProfile } from "../src/lib/intelligence/unifiedProfile";
import type { StudentLearningEvent } from "../src/lib/intelligence/learningEvents";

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

const SAMPLE_SUBJECTS: DashboardSubjectNode[] = [
  {
    id: "subj-phys",
    name: "Physics",
    slug: "physics",
    chapters: [
      {
        id: "ch-elec",
        chapterNumber: 1,
        name: "Electricity",
        slug: "electricity",
        topics: [
          { id: "t-p-intro", name: "Introduction", slug: "introduction", topicOrder: 1 },
          { id: "t-p-ohm", name: "Ohm's Law", slug: "ohms-law", topicOrder: 2 },
        ],
      },
    ],
  },
  {
    id: "subj-chem",
    name: "Chemistry",
    slug: "chemistry",
    chapters: [
      {
        id: "ch-acids",
        chapterNumber: 2,
        name: "Acids Bases and Salts",
        slug: "acids-bases-and-salts",
        topics: [
          { id: "t-c-intro", name: "Introduction", slug: "introduction", topicOrder: 1 },
        ],
      },
    ],
  },
];

async function main() {
  installMockLocalStorage();

  // ------------------------------------------------------------------
  // 1. IST Timezone Calendar Correctness (late-night IST crossover!)
  // ------------------------------------------------------------------
  // 2026-12-20T19:00:00Z = 2026-12-21 00:30 AM IST (next calendar day in India!)
  const lateNightIstUtcIso = "2026-12-20T19:00:00Z";
  assert.equal(toStudentDateKey(lateNightIstUtcIso, "UTC"), "2026-12-20");
  assert.equal(
    toStudentDateKey(lateNightIstUtcIso, DEFAULT_STUDENT_TIMEZONE),
    "2026-12-21",
    "00:30 AM IST must belong to 2026-12-21 in Asia/Kolkata, not 2026-12-20 UTC"
  );

  // Student studied Dec 20 11:00 PM IST (Dec 20 17:30Z) and Dec 21 00:30 AM IST (Dec 20 19:00Z)
  // In UTC both are Dec 20 (streak = 1), in IST they span Dec 20 + Dec 21 (streak = 2)!
  const istRecords: StudentProgressRecord[] = [
    {
      id: "r1",
      class_id: "10",
      subject_id: "Physics",
      chapter_id: "Electricity",
      topic_id: "introduction",
      lesson_title: "Introduction",
      score: 9,
      total_questions: 10,
      xp: 30,
      coins: 10,
      completed_at: "2026-12-20T17:30:00Z", // 23:00 IST Dec 20
    },
    {
      id: "r2",
      class_id: "10",
      subject_id: "Physics",
      chapter_id: "Electricity",
      topic_id: "ohms-law",
      lesson_title: "Ohm's Law",
      score: 5,
      total_questions: 10,
      xp: 20,
      coins: 5,
      completed_at: "2026-12-20T19:00:00Z", // 00:30 IST Dec 21
    },
  ];
  const refIstMorning = new Date("2026-12-21T04:00:00Z"); // 09:30 AM IST Dec 21
  assert.equal(computeLearningStreak(istRecords, refIstMorning, "UTC"), 1);
  assert.equal(
    computeLearningStreak(istRecords, refIstMorning, "Asia/Kolkata"),
    2,
    "IST streak must count Dec 20 and Dec 21 as 2 consecutive days"
  );
  assert.equal(computeBestLearningStreak(istRecords, "Asia/Kolkata"), 2);
  assert.equal(diffDateKeys("2026-12-20", "2026-12-21"), 1);
  assert.equal(addDaysToDateKey("2026-12-31", 1), "2027-01-01");
  assert.equal(getCurrentWeekDateKeys(refIstMorning, "Asia/Kolkata").length, 7);
  assert.equal(getStudentTodayKey(refIstMorning, "Asia/Kolkata"), "2026-12-21");

  // ------------------------------------------------------------------
  // 2. Canonical Identity Collision Prevention (Duplicate "introduction" slug)
  // ------------------------------------------------------------------
  // Physics "introduction" is completed, Chemistry "introduction" is still in-progress!
  const userId = "student-w4-1";
  recordLessonCheckpoint(userId, {
    boardSlug: "cbse",
    classNumber: 10,
    subjectSlug: "chemistry",
    subjectName: "Chemistry",
    chapterSlug: "acids-bases-and-salts",
    chapterName: "Acids Bases and Salts",
    topicSlug: "introduction",
    topicName: "Introduction",
    stepIndex: 2,
    totalSteps: 6,
    language: "English",
  });

  const devState = readDeviceLearningState(userId);
  const continueTarget = resolveContinueLearningTarget({
    classNumber: 10,
    boardSlug: "cbse",
    subjects: SAMPLE_SUBJECTS,
    progress: istRecords,
    deviceState: devState,
  });
  assert.equal(
    continueTarget?.source,
    "in-progress",
    "Completing Physics/introduction must NOT mark Chemistry/introduction checkpoint as completed"
  );
  assert.equal(continueTarget?.subjectSlug, "chemistry");

  // Duplicate slug across subjects must count as 2 unique topics, not 1
  const crossSubjectProgress: StudentProgressRecord[] = [
    istRecords[0],
    {
      ...istRecords[0],
      id: "r-chem-intro",
      subject_id: "Chemistry",
      chapter_id: "Acids Bases and Salts",
      topic_id: "introduction",
      lesson_title: "Introduction",
    },
  ];
  assert.equal(countCanonicalUniqueTopics(crossSubjectProgress), 2);

  // Weighted breakdown check (1/1 = 100%, 5/10 = 50% -> 6/11 = 55%, NOT 75%)
  const breakdown = computeSubjectBreakdown([
    { ...istRecords[0], score: 1, total_questions: 1 },
    { ...istRecords[1], score: 5, total_questions: 10 },
  ]);
  assert.equal(breakdown[0].averageAccuracy, 55);

  // ------------------------------------------------------------------
  // 3. Honest Empty State for Brand-New Student (Zero Fabricated Metrics)
  // ------------------------------------------------------------------
  const freshProfile = buildUnifiedLearningProfile({
    studentId: "student-brand-new",
    firstName: "Riya",
    classNumber: 10,
    subjects: SAMPLE_SUBJECTS,
    progress: [],
    deviceState: readDeviceLearningState("student-brand-new"),
    referenceDate: refIstMorning,
  });
  assert.equal(freshProfile.knowledge.totalStudiedTopics, 0);
  assert.equal(freshProfile.strengths.length, 0);
  assert.equal(freshProfile.weaknesses.length, 0);
  assert.equal(freshProfile.intelligence.learningImprovement.hasEnoughData, false);
  assert.equal(freshProfile.intelligence.learningImprovement.averageTopicGainPct, null);
  assert.equal(freshProfile.intelligence.revisionEffectiveness.averageGainPct, null);
  assert.equal(freshProfile.intelligence.confidenceTrend.hasEnoughData, false);
  assert.equal(freshProfile.intelligence.studyTime.totalSeconds, 0);

  // ------------------------------------------------------------------
  // 4. Unified Learning Profile with Longitudinal Events, Improvement & Revision Gain
  // ------------------------------------------------------------------
  addRecordedStudySeconds(userId, 600, {
    subjectSlug: "physics",
    dateKey: "2026-12-21",
    timeZone: "Asia/Kolkata",
  });
  recordTopicSpacedReview(userId, {
    topicKey: "10:physics:electricity:introduction",
    classNumber: 10,
    subjectSlug: "physics",
    chapterSlug: "electricity",
    topicSlug: "introduction",
    accuracyPct: 95,
  });
  recordSavedMistakes(userId, [
    {
      boardSlug: "cbse",
      classNumber: 10,
      subjectName: "Physics",
      subjectSlug: "physics",
      chapterName: "Electricity",
      chapterSlug: "electricity",
      topicSlug: "ohms-law",
      topicName: "Ohm's Law",
      question: "If R doubles at constant V, what happens to I?",
      options: ["Doubles", "Halves", "Same", "Zero"],
      studentAnswer: "Doubles",
      correctAnswer: "Halves",
      confidence: "confident",
    },
  ]);

  const cloudEvents: StudentLearningEvent[] = [
    {
      id: "ev-1",
      concept_key: "10:physics:electricity:introduction",
      class_number: 10,
      subject_slug: "physics",
      chapter_slug: "electricity",
      topic_slug: "introduction",
      event_type: "quiz_attempt",
      score: 6,
      total_questions: 10,
      accuracy_pct: 60,
      occurred_at: "2026-12-15T10:00:00Z",
    },
    {
      id: "ev-2",
      concept_key: "10:physics:electricity:introduction",
      class_number: 10,
      subject_slug: "physics",
      chapter_slug: "electricity",
      topic_slug: "introduction",
      event_type: "spaced_review",
      score: 9,
      total_questions: 10,
      accuracy_pct: 90,
      occurred_at: "2026-12-20T17:30:00Z",
    },
    {
      id: "ev-3",
      concept_key: "10:physics:electricity:ohms-law",
      class_number: 10,
      subject_slug: "physics",
      chapter_slug: "electricity",
      topic_slug: "ohms-law",
      event_type: "quiz_attempt",
      score: 5,
      total_questions: 10,
      accuracy_pct: 50,
      had_high_confidence_miss: true,
      occurred_at: "2026-12-20T19:00:00Z",
    },
    {
      id: "ev-4",
      concept_key: "10:physics:electricity:introduction",
      class_number: 10,
      subject_slug: "physics",
      chapter_slug: "electricity",
      topic_slug: "introduction",
      event_type: "mistake_resolved",
      occurred_at: "2026-12-20T17:35:00Z",
    },
  ];

  const activeProfile = buildUnifiedLearningProfile({
    studentId: userId,
    firstName: "Aarav",
    classNumber: 10,
    subjects: SAMPLE_SUBJECTS,
    progress: istRecords,
    deviceState: readDeviceLearningState(userId),
    learningEvents: cloudEvents,
    timeZone: "Asia/Kolkata",
    referenceDate: refIstMorning,
  });

  // Introduction scored 90% in cloud event + 95% in local spaced review -> mastered;
  // Ohm's Law scored 50% + high-conf trap -> completed_unverified
  assert.equal(activeProfile.knowledge.countsByState.mastered, 1);
  assert.equal(activeProfile.knowledge.countsByState.completed_unverified, 1);
  assert.equal(
    activeProfile.intelligence.learningImprovement.averageTopicGainPct,
    35,
    "Introduction improved from 60% (first quiz) to 95% (latest review) (+35% gain)"
  );
  assert.equal(
    activeProfile.intelligence.revisionEffectiveness.averageGainPct,
    30,
    "Spaced review lifted Introduction from 60% to 90% (+30%)"
  );
  assert.equal(
    activeProfile.intelligence.revisionEffectiveness.trapResolutionRatePct,
    50,
    "1 resolved mistake / (1 resolved + 1 active) = 50%"
  );
  assert.equal(activeProfile.intelligence.studyTime.last7DaysSeconds, 600);
  assert.equal(activeProfile.weaknesses[0]?.label, "Ohm's Law");
  assert.equal(activeProfile.profileFingerprint.length, 8);

  console.log("PASS: tests/wave4-unified-profile.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-unified-profile.test.ts", err);
  process.exit(1);
});
