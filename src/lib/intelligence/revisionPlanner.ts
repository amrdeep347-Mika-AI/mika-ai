import type { StudentProgressRecord } from "@/lib/db/progress";
import type { DashboardSubjectNode } from "@/lib/dashboard/analytics";
import {
  buildSpacedRevisionQueue,
  type SpacedRevisionQueueItem,
  type TopicReviewLogEntry,
} from "@/lib/dashboard/spacedRepetition";
import {
  addDaysToDateKey,
  DEFAULT_STUDENT_TIMEZONE,
  formatDateKeyMonthDay,
  formatDateKeyWeekday,
  getStudentTodayKey,
  normalizeStudentTimeZone,
  toStudentDateKey,
} from "@/lib/time/studentCalendar";
import type {
  StudentLearningEvent,
  StudentLearningGoalRecord,
} from "./learningEvents";

export type RevisionPriorityBadge =
  | "Critical Trap"
  | "Forgotten Risk"
  | "Weak Topic"
  | "Due Today"
  | "Scheduled";

export interface PrioritizedRevisionItem extends SpacedRevisionQueueItem {
  urgencyScore: number;
  priorityBadge: RevisionPriorityBadge;
  estimatedMinutes: number;
  alignedWithGoal: boolean;
  revisionHref: string;
}

export interface RevisionScheduleDayBucket {
  dateKey: string;
  weekdayLabel: string;
  dateLabel: string;
  relativeLabel: string;
  items: PrioritizedRevisionItem[];
  totalMinutes: number;
}

export interface SmartRevisionPlan {
  timeZone: string;
  todayKey: string;
  dailyCap: number;
  dailyQueue: PrioritizedRevisionItem[];
  forgottenConcepts: PrioritizedRevisionItem[];
  allDueItems: PrioritizedRevisionItem[];
  overflowDueCount: number;
  upcoming7Days: RevisionScheduleDayBucket[];
  upcoming14Days: RevisionScheduleDayBucket[];
  completedTodayCount: number;
  totalTrackedTopics: number;
  estimatedDailyMinutes: number;
}

function appendRevisionQuery(href: string): string {
  return href.includes("?") ? `${href}&source=revision` : `${href}?source=revision`;
}

export interface VerifiedRecurringConceptSignal {
  conceptKey: string;
  verifiedRecurrenceCount: number;
  misconceptionId?: string | null;
}

function computeUrgencyScore(
  item: SpacedRevisionQueueItem,
  goalMatch: boolean,
  recurringSignal?: VerifiedRecurringConceptSignal | null
): { score: number; badge: RevisionPriorityBadge; minutes: number } {
  const st = item.reviewState;
  let score = 0;

  if (item.hasUnresolvedHighConfidenceMiss) score += 35;
  if (recurringSignal && recurringSignal.verifiedRecurrenceCount >= 2) score += 30;
  else if (recurringSignal && recurringSignal.verifiedRecurrenceCount === 1) score += 15;
  if (!st.hasGradedEvidence) score += 20;
  if (item.accuracyPct !== null && item.accuracyPct < 70) {
    score += 25 + Math.round((70 - item.accuracyPct) * 0.25);
  }
  if (st.verifiedMemoryStrengthPct !== null) {
    score += Math.round((100 - st.verifiedMemoryStrengthPct) * 0.3);
  }
  if (st.daysOverdue > 0) {
    score += Math.min(20, st.daysOverdue * 4);
  }
  if (st.status === "due") score += 10;
  if (goalMatch) score += 10;

  const clamped = Math.max(0, Math.min(100, score));

  let badge: RevisionPriorityBadge = "Scheduled";
  if (
    item.hasUnresolvedHighConfidenceMiss ||
    (recurringSignal && recurringSignal.verifiedRecurrenceCount >= 2)
  ) {
    badge = "Critical Trap";
  } else if (st.isForgottenRisk) {
    badge = "Forgotten Risk";
  } else if (item.accuracyPct !== null && item.accuracyPct < 70) {
    badge = "Weak Topic";
  } else if (st.status === "due") {
    badge = "Due Today";
  }

  const minutes =
    badge === "Critical Trap" || badge === "Weak Topic"
      ? 5
      : badge === "Forgotten Risk"
        ? 4
        : 3;

  return { score: clamped, badge, minutes };
}

/**
 * Builds Wave 4's Smart Revision Planner directly atop Wave 2 spaced repetition:
 * - Capacity-capped Daily Revision Queue (default 4 topics)
 * - Explicit Forgotten-Concept Detection (<45% memory or >=3d overdue non-mastered or trap)
 * - 7-day & 14-day upcoming schedule calendar in the student's timezone
 * - Today's revision completion counter
 */
export function buildSmartRevisionPlan(params: {
  progress: StudentProgressRecord[];
  subjects: DashboardSubjectNode[];
  classNumber: number;
  boardSlug?: string;
  reviewLogs?: Record<string, TopicReviewLogEntry>;
  learningEvents?: StudentLearningEvent[];
  activeGoals?: StudentLearningGoalRecord[];
  /** Optional Wave 5.3 server-verified recurring misconception signals to boost critical urgency. */
  verifiedRecurringConcepts?: ReadonlyArray<VerifiedRecurringConceptSignal>;
  dailyCap?: number;
  timeZone?: string;
  referenceDate?: Date;
}): SmartRevisionPlan {
  const tz = normalizeStudentTimeZone(params.timeZone, DEFAULT_STUDENT_TIMEZONE);
  const refDate = params.referenceDate ?? new Date();
  const todayKey = getStudentTodayKey(refDate, tz);
  const dailyCap = Math.max(2, Math.min(8, Math.round(params.dailyCap ?? 4)));
  const activeGoals = (params.activeGoals ?? []).filter((g) => g.status === "active");
  const recurringByConceptKey = new Map<string, VerifiedRecurringConceptSignal>();
  for (const sig of params.verifiedRecurringConcepts ?? []) {
    const k = sig.conceptKey.trim().toLowerCase();
    if (!k) continue;
    const prev = recurringByConceptKey.get(k);
    if (!prev || sig.verifiedRecurrenceCount > prev.verifiedRecurrenceCount) {
      recurringByConceptKey.set(k, sig);
    }
  }

  const goalSubjects = new Set(
    activeGoals
      .map((g) => (g.subject_slug ?? "").trim().toLowerCase())
      .filter(Boolean)
  );
  const goalChapters = new Set(
    activeGoals
      .map((g) => (g.chapter_slug ?? "").trim().toLowerCase())
      .filter(Boolean)
  );

  const rawQueue = buildSpacedRevisionQueue({
    progress: params.progress,
    subjects: params.subjects,
    classNumber: params.classNumber,
    boardSlug: params.boardSlug,
    reviewLogs: params.reviewLogs,
    referenceDate: refDate,
    timeZone: tz,
  });

  // Deduplicate by canonical conceptKey keeping the highest-urgency entry
  const byConcept = new Map<string, PrioritizedRevisionItem>();
  for (const item of rawQueue) {
    const goalMatch =
      goalChapters.has(item.chapterSlug.toLowerCase()) ||
      goalSubjects.has(item.subjectSlug.toLowerCase());
    const recurringSignal =
      recurringByConceptKey.get(item.conceptKey.toLowerCase()) ?? null;
    const { score, badge, minutes } = computeUrgencyScore(
      item,
      goalMatch,
      recurringSignal
    );
    const isCriticalRecurrence = Boolean(
      recurringSignal && recurringSignal.verifiedRecurrenceCount >= 2
    );
    const enriched: PrioritizedRevisionItem = {
      ...item,
      hasUnresolvedHighConfidenceMiss:
        item.hasUnresolvedHighConfidenceMiss || isCriticalRecurrence,
      urgencyScore: score,
      priorityBadge: badge,
      estimatedMinutes: minutes,
      alignedWithGoal: goalMatch,
      revisionHref: appendRevisionQuery(item.href),
    };
    const prev = byConcept.get(item.conceptKey);
    if (!prev || enriched.urgencyScore > prev.urgencyScore) {
      byConcept.set(item.conceptKey, enriched);
    }
  }

  const allItems = Array.from(byConcept.values());

  const allDueItems = allItems
    .filter(
      (item) =>
        item.reviewState.status === "due" ||
        item.reviewState.isForgottenRisk ||
        item.priorityBadge === "Critical Trap"
    )
    .sort(
      (a, b) =>
        b.urgencyScore - a.urgencyScore ||
        b.reviewState.daysOverdue - a.reviewState.daysOverdue
    );

  const forgottenConcepts = allItems
    .filter((item) => item.reviewState.isForgottenRisk)
    .sort((a, b) => b.urgencyScore - a.urgencyScore);

  const dailyQueue = allDueItems.slice(0, dailyCap);
  const overflowDueCount = Math.max(0, allDueItems.length - dailyQueue.length);

  // Upcoming 14-day schedule buckets (starting tomorrow, +1d to +14d)
  const upcomingByDate = new Map<string, PrioritizedRevisionItem[]>();
  for (const item of allItems) {
    if (item.reviewState.status === "due") continue;
    const dueKey = item.reviewState.nextReviewDate;
    if (dueKey <= todayKey) continue;
    const list = upcomingByDate.get(dueKey);
    if (list) list.push(item);
    else upcomingByDate.set(dueKey, [item]);
  }

  const upcoming14Days: RevisionScheduleDayBucket[] = [];
  for (let offset = 1; offset <= 14; offset++) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    const items = (upcomingByDate.get(dateKey) ?? []).sort(
      (a, b) => b.urgencyScore - a.urgencyScore
    );
    upcoming14Days.push({
      dateKey,
      weekdayLabel: formatDateKeyWeekday(dateKey),
      dateLabel: formatDateKeyMonthDay(dateKey),
      relativeLabel: offset === 1 ? "Tomorrow" : `In ${offset}d`,
      items,
      totalMinutes: items.reduce((s, it) => s + it.estimatedMinutes, 0),
    });
  }

  // Count distinct concepts revised today (from reviewLogs + cloud spaced_review events)
  const revisedTodayConcepts = new Set<string>();
  for (const [key, log] of Object.entries(params.reviewLogs ?? {})) {
    const dk = toStudentDateKey(log.lastReviewedAt, tz);
    if (dk === todayKey && (log.attemptHistory?.length ?? 0) > 0) {
      // Count as a revision when reviewCount >= 1 or >= 2 attempts recorded
      if (log.reviewCount >= 1 || (log.attemptHistory?.length ?? 0) >= 2) {
        revisedTodayConcepts.add(key);
      }
    }
  }
  for (const ev of params.learningEvents ?? []) {
    if (ev.event_type === "spaced_review") {
      const dk = toStudentDateKey(ev.occurred_at, tz);
      if (dk === todayKey) {
        revisedTodayConcepts.add(ev.concept_key);
      }
    }
  }

  return {
    timeZone: tz,
    todayKey,
    dailyCap,
    dailyQueue,
    forgottenConcepts,
    allDueItems,
    overflowDueCount,
    upcoming7Days: upcoming14Days.slice(0, 7),
    upcoming14Days,
    completedTodayCount: revisedTodayConcepts.size,
    totalTrackedTopics: allItems.length,
    estimatedDailyMinutes: dailyQueue.reduce(
      (sum, it) => sum + it.estimatedMinutes,
      0
    ),
  };
}
