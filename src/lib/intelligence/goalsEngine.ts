import type { StudentProgressRecord } from "@/lib/db/progress";
import {
  getCurrentWeekDateKeys,
  getStudentTodayKey,
  toStudentDateKey,
} from "@/lib/time/studentCalendar";
import type { UnifiedLearningProfile } from "./unifiedProfile";
import type {
  LearningGoalType,
  StudentLearningEvent,
  StudentLearningGoalRecord,
} from "./learningEvents";

export interface EvaluatedLearningGoal {
  goal: StudentLearningGoalRecord;
  currentValue: number;
  targetValue: number;
  unitLabel: string;
  progressPct: number;
  isAchieved: boolean;
  isDefaultGoal: boolean;
  statusDetail: string;
}

export interface AuthenticLearningMilestone {
  id: string;
  title: string;
  description: string;
  category: "mastery" | "revision" | "consistency" | "trap_repair";
  unlocked: boolean;
  evidenceText: string;
}

export interface LearningGoalsOverview {
  dailyGoal: EvaluatedLearningGoal;
  weeklyGoal: EvaluatedLearningGoal;
  activeGoals: EvaluatedLearningGoal[];
  completedGoals: EvaluatedLearningGoal[];
  milestones: AuthenticLearningMilestone[];
  unlockedMilestonesCount: number;
  overallGoalCompletionPct: number;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

/**
 * Evaluates structured learning goals and authentic mastery milestones strictly
 * against verified assessment, spaced-revision, and consistency evidence.
 * Ungraded lesson clicks (total_questions === 0) NEVER satisfy mastery goals.
 */
export function evaluateLearningGoals(params: {
  profile: UnifiedLearningProfile;
  progress: StudentProgressRecord[];
  learningEvents?: StudentLearningEvent[];
  savedGoals?: StudentLearningGoalRecord[];
  dailyGoalTopics?: number;
  weeklyTargetDays?: number;
  referenceDate?: Date;
}): LearningGoalsOverview {
  const { profile, progress } = params;
  const events = params.learningEvents ?? [];
  const tz = profile.timeZone;
  const refDate = params.referenceDate ?? new Date();
  const todayKey = getStudentTodayKey(refDate, tz);
  const weekKeys = new Set(getCurrentWeekDateKeys(refDate, tz));

  // Count distinct graded or spaced-reviewed concepts today (student timezone)
  const todayVerifiedConcepts = new Set<string>();
  const weekVerifiedConcepts = new Set<string>();
  const weekActiveDays = new Set<string>();

  for (const row of progress) {
    const dk = toStudentDateKey(row.completed_at, tz);
    if (!dk) continue;
    const isGradedPassing =
      row.total_questions > 0 &&
      row.score / row.total_questions >= 0.7;
    const key = `${norm(row.class_id)}:${norm(row.subject_id)}:${norm(row.chapter_id)}:${norm(row.topic_id || row.lesson_title || row.id)}`;

    if (dk === todayKey && row.total_questions > 0) {
      todayVerifiedConcepts.add(key);
    }
    if (weekKeys.has(dk)) {
      weekActiveDays.add(dk);
      if (isGradedPassing) {
        weekVerifiedConcepts.add(key);
      }
    }
  }

  for (const ev of events) {
    const dk = toStudentDateKey(ev.occurred_at, tz);
    if (!dk) continue;
    if (
      ev.event_type === "quiz_attempt" ||
      ev.event_type === "spaced_review"
    ) {
      const hasGraded =
        (ev.total_questions !== null &&
          ev.total_questions !== undefined &&
          ev.total_questions > 0) ||
        typeof ev.accuracy_pct === "number";
      const acc =
        typeof ev.accuracy_pct === "number"
          ? ev.accuracy_pct
          : ev.total_questions && ev.total_questions > 0
            ? Math.round(((ev.score ?? 0) / ev.total_questions) * 100)
            : 0;

      if (dk === todayKey && hasGraded) {
        todayVerifiedConcepts.add(ev.concept_key);
      }
      if (weekKeys.has(dk)) {
        weekActiveDays.add(dk);
        if (hasGraded && acc >= 70 && !ev.had_high_confidence_miss) {
          weekVerifiedConcepts.add(ev.concept_key);
        }
      }
    } else if (ev.event_type === "study_session" && (ev.duration_seconds ?? 0) >= 60) {
      if (weekKeys.has(dk)) {
        weekActiveDays.add(dk);
      }
    }
  }

  const saved = (params.savedGoals ?? []).filter((g) => g.status !== "archived");

  const defaultDailyTarget = Math.max(
    1,
    Math.min(5, Math.round(params.dailyGoalTopics ?? 1))
  );
  const defaultWeeklyDays = Math.max(
    1,
    Math.min(7, Math.round(params.weeklyTargetDays ?? 5))
  );

  const hasCustomDaily = saved.some(
    (g) => g.goal_type === "daily_topics" && g.status === "active"
  );
  const hasCustomWeekly = saved.some(
    (g) =>
      (g.goal_type === "weekly_days" || g.goal_type === "weekly_topics") &&
      g.status === "active"
  );

  const syntheticDaily: StudentLearningGoalRecord = {
    id: "default-daily-topics",
    goal_type: "daily_topics",
    title: `Complete or revise ${defaultDailyTarget} topic${defaultDailyTarget === 1 ? "" : "s"} today`,
    target_value: defaultDailyTarget,
    class_number: profile.classNumber,
    status: "active",
    created_at: refDate.toISOString(),
  };

  const syntheticWeekly: StudentLearningGoalRecord = {
    id: "default-weekly-days",
    goal_type: "weekly_days",
    title: `Study ${defaultWeeklyDays} active days this week`,
    target_value: defaultWeeklyDays,
    class_number: profile.classNumber,
    status: "active",
    created_at: refDate.toISOString(),
  };

  function evaluateSingle(
    goal: StudentLearningGoalRecord,
    isDefaultGoal: boolean
  ): EvaluatedLearningGoal {
    const target = Math.max(1, Math.round(goal.target_value));

    switch (goal.goal_type as LearningGoalType) {
      case "daily_topics": {
        const cur = todayVerifiedConcepts.size;
        const pct = clampPct((cur / target) * 100);
        const achieved = cur >= target;
        return {
          goal,
          currentValue: cur,
          targetValue: target,
          unitLabel: target === 1 ? "topic today" : "topics today",
          progressPct: pct,
          isAchieved: achieved,
          isDefaultGoal,
          statusDetail: achieved
            ? `Daily target met (${cur}/${target} verified topics today).`
            : `${target - cur} more graded/revised topic${target - cur === 1 ? "" : "s"} to hit today's goal.`,
        };
      }

      case "weekly_days": {
        const cur = weekActiveDays.size;
        const pct = clampPct((cur / target) * 100);
        const achieved = cur >= target;
        return {
          goal,
          currentValue: cur,
          targetValue: target,
          unitLabel: "active days this week",
          progressPct: pct,
          isAchieved: achieved,
          isDefaultGoal,
          statusDetail: achieved
            ? `Weekly consistency achieved (${cur}/${target} days active).`
            : `${cur}/${target} active days this week (Mon–Sun in ${tz}).`,
        };
      }

      case "weekly_topics": {
        const cur = weekVerifiedConcepts.size;
        const pct = clampPct((cur / target) * 100);
        const achieved = cur >= target;
        return {
          goal,
          currentValue: cur,
          targetValue: target,
          unitLabel: "verified topics this week",
          progressPct: pct,
          isAchieved: achieved,
          isDefaultGoal,
          statusDetail: achieved
            ? `Reached verified understanding in ${cur}/${target} topics this week.`
            : `${cur}/${target} topics with ≥70% verified checks this week.`,
        };
      }

      case "chapter_mastery": {
        const ch = profile.intelligence.chapterMastery.find(
          (c) =>
            norm(c.chapterSlug) === norm(goal.chapter_slug) &&
            (!goal.subject_slug || norm(c.subjectSlug) === norm(goal.subject_slug))
        );
        const curPct = ch
          ? ch.totalTopics > 0
            ? Math.round((ch.demonstratedOrMasteredTopics / ch.totalTopics) * 100)
            : 0
          : 0;
        const pct = clampPct((curPct / target) * 100);
        const achieved = curPct >= target;
        return {
          goal,
          currentValue: curPct,
          targetValue: target,
          unitLabel: "% chapter understanding",
          progressPct: pct,
          isAchieved: achieved,
          isDefaultGoal,
          statusDetail: ch
            ? `${ch.demonstratedOrMasteredTopics}/${ch.totalTopics} topics verified (${ch.masteredTopics} mastered) in ${ch.chapterName}.`
            : "Chapter tracked in your syllabus — take graded topic checks to advance.",
        };
      }

      case "subject_target": {
        const subj = profile.intelligence.subjectMastery.find(
          (s) => norm(s.subjectSlug) === norm(goal.subject_slug)
        );
        const curPct = subj
          ? subj.totalTopics > 0
            ? Math.round(
                (subj.demonstratedOrMasteredTopics / subj.totalTopics) * 100
              )
            : 0
          : 0;
        const pct = clampPct((curPct / target) * 100);
        const achieved = curPct >= target;
        return {
          goal,
          currentValue: curPct,
          targetValue: target,
          unitLabel: "% subject understanding",
          progressPct: pct,
          isAchieved: achieved,
          isDefaultGoal,
          statusDetail: subj
            ? `${subj.demonstratedOrMasteredTopics}/${subj.totalTopics} verified topics in ${subj.subjectName} (${subj.masteredTopics} mastered).`
            : "Begin verified topic checks in this subject to track progress.",
        };
      }

      case "personal_milestone":
      default: {
        const rule = norm(goal.milestone_rule_key);
        let cur = 0;
        let unitLabel = "steps";
        let detail = "";
        if (rule === "spaced_revisions") {
          cur = profile.intelligence.revisionEffectiveness.totalCompletedRevisions;
          unitLabel = "spaced revisions";
          detail = `${cur}/${target} spaced revisions completed.`;
        } else if (rule === "clear_high_conf_traps") {
          const remaining = profile.misconceptionSummary.highConfidenceTrapCount;
          cur = remaining === 0 ? target : 0;
          unitLabel = "traps cleared";
          detail =
            remaining === 0
              ? "Zero active high-confidence traps remaining."
              : `${remaining} high-confidence trap${remaining === 1 ? "" : "s"} left to clear.`;
        } else {
          cur = profile.knowledge.countsByState.mastered;
          unitLabel = "mastered topics";
          detail = `${cur}/${target} topics fully mastered (≥90% + spaced confirmation).`;
        }
        const pct = clampPct((cur / target) * 100);
        return {
          goal,
          currentValue: cur,
          targetValue: target,
          unitLabel,
          progressPct: pct,
          isAchieved: cur >= target,
          isDefaultGoal,
          statusDetail: detail,
        };
      }
    }
  }

  const allEvaluated: EvaluatedLearningGoal[] = [];
  if (!hasCustomDaily) {
    allEvaluated.push(evaluateSingle(syntheticDaily, true));
  }
  if (!hasCustomWeekly) {
    allEvaluated.push(evaluateSingle(syntheticWeekly, true));
  }
  for (const g of saved) {
    allEvaluated.push(evaluateSingle(g, false));
  }

  const dailyGoal =
    allEvaluated.find((e) => e.goal.goal_type === "daily_topics") ??
    evaluateSingle(syntheticDaily, true);
  const weeklyGoal =
    allEvaluated.find(
      (e) =>
        e.goal.goal_type === "weekly_days" ||
        e.goal.goal_type === "weekly_topics"
    ) ?? evaluateSingle(syntheticWeekly, true);

  const activeGoals = allEvaluated.filter(
    (e) => e.goal.status === "active" && !e.isAchieved
  );
  const completedGoals = allEvaluated.filter(
    (e) => e.goal.status === "completed" || e.isAchieved
  );

  // Authentic, anti-XP-grinding Personal Learning Milestones
  const masteredCount = profile.knowledge.countsByState.mastered;
  const demonstratedCount =
    profile.knowledge.countsByState.demonstrated_understanding + masteredCount;
  const revCount =
    profile.intelligence.revisionEffectiveness.totalCompletedRevisions;
  const resolvedMistakes =
    profile.intelligence.revisionEffectiveness.resolvedMistakesCount;
  const masteredChapters = profile.intelligence.chapterMastery.filter(
    (c) => c.totalTopics > 0 && c.masteredTopics === c.totalTopics
  ).length;

  const milestones: AuthenticLearningMilestone[] = [
    {
      id: "ms-first-verified",
      title: "First Verified Concept",
      description: "Demonstrate ≥70% graded understanding on a topic check.",
      category: "mastery",
      unlocked: demonstratedCount >= 1,
      evidenceText:
        demonstratedCount >= 1
          ? `${demonstratedCount} topic${demonstratedCount === 1 ? "" : "s"} verified.`
          : "Complete a graded topic check with ≥70% accuracy.",
    },
    {
      id: "ms-first-mastered",
      title: "Confirmed Lasting Mastery",
      description:
        "Reach ≥90% accuracy confirmed by at least 1 spaced retrieval review with zero unresolved mistakes.",
      category: "mastery",
      unlocked: masteredCount >= 1,
      evidenceText:
        masteredCount >= 1
          ? `${masteredCount} topic${masteredCount === 1 ? "" : "s"} fully mastered.`
          : "Revisit a strong topic when its spaced review opens.",
    },
    {
      id: "ms-trap-slayer",
      title: "Misconception Repairer",
      description:
        "Resolve a saved mistake cleanly and strengthen conceptual calibration.",
      category: "trap_repair",
      unlocked: resolvedMistakes >= 1,
      evidenceText:
        resolvedMistakes >= 1
          ? `${resolvedMistakes} mistake${resolvedMistakes === 1 ? "" : "s"} repaired.`
          : "Clear an item in your Mistakes Bank after re-understanding it.",
    },
    {
      id: "ms-consistent-week",
      title: "Steady Weekly Rhythm",
      description: "Study on 5 different days within a 7-day window.",
      category: "consistency",
      unlocked: profile.intelligence.consistency.activeDaysLast7 >= 5,
      evidenceText: `${profile.intelligence.consistency.activeDaysLast7}/5 active days in the last 7 days.`,
    },
    {
      id: "ms-spaced-5",
      title: "Long-Term Memory Builder",
      description: "Complete 5 spaced retrieval revisions across your syllabus.",
      category: "revision",
      unlocked: revCount >= 5,
      evidenceText: `${revCount}/5 spaced revisions completed.`,
    },
    {
      id: "ms-chapter-mastered",
      title: "Full Chapter Master",
      description: "Confirm mastery across every topic in a CBSE chapter.",
      category: "mastery",
      unlocked: masteredChapters >= 1,
      evidenceText:
        masteredChapters >= 1
          ? `${masteredChapters} chapter${masteredChapters === 1 ? "" : "s"} completely mastered.`
          : "Master every topic inside one chapter.",
    },
  ];

  const overallGoalCompletionPct =
    allEvaluated.length > 0
      ? Math.round(
          allEvaluated.reduce((sum, item) => sum + item.progressPct, 0) /
            allEvaluated.length
        )
      : 0;

  return {
    dailyGoal,
    weeklyGoal,
    activeGoals,
    completedGoals,
    milestones,
    unlockedMilestonesCount: milestones.filter((m) => m.unlocked).length,
    overallGoalCompletionPct,
  };
}
