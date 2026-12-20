import type { StudentProgressRecord } from "@/lib/db/progress";
import {
  buildClassroomTopicHref,
  type DashboardSubjectNode,
} from "./analytics";

export type QuizConfidenceLevel = "unsure" | "somewhat" | "confident";

export type MasteryTier =
  | "mastered"
  | "familiar"
  | "needs_review"
  | "due_revision"
  | "not_started";

export type ReviewUrgencyStatus = "due" | "soon" | "strong";

export interface TopicReviewAttemptRecord {
  reviewedAt: string;
  accuracyPct: number;
  hadHighConfidenceMiss: boolean;
}

export interface TopicReviewLogEntry {
  topicKey: string;
  reviewCount: number;
  lastReviewedAt: string;
  lastAccuracyPct: number;
  hadHighConfidenceMiss?: boolean;
  /** Preserved across later clean reviews until explicitly resolved. */
  unresolvedHighConfidenceMiss?: boolean;
  attemptHistory?: TopicReviewAttemptRecord[];
}

export interface TopicSpacedReviewState {
  status: ReviewUrgencyStatus;
  masteryTier: MasteryTier;
  memoryStrengthPct: number;
  intervalDays: number;
  daysSinceLastStudy: number;
  daysUntilDue: number;
  daysOverdue: number;
  nextReviewDate: string;
  reason: string;
}

export interface SpacedRevisionQueueItem {
  id: string;
  topicTitle: string;
  subjectName: string;
  chapterName: string;
  accuracyPct: number | null;
  reviewState: TopicSpacedReviewState;
  href: string;
}

/** Expanding Leitner / SM-2 inspired review intervals (in days). */
export const SPACED_INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;

const MS_PER_DAY = 86_400_000;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normKey(v: string | null | undefined): string {
  return (v ?? "").trim().toLowerCase();
}

export function buildCanonicalConceptKey(params: {
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
}): string {
  return `${params.classNumber}:${normKey(params.subjectSlug)}:${normKey(params.chapterSlug)}:${normKey(params.topicSlug)}`;
}

/**
 * Resolves a topic's review log using full canonical concept identity first
 * (`class:subject:chapter:topic`). Only falls back to legacy un-namespaced
 * slug-only entries when no canonical key is present, preventing cross-subject
 * and cross-chapter collisions.
 */
export function resolveReviewLogForTopic(
  reviewLogs: Record<string, TopicReviewLogEntry>,
  params: {
    classNumber: number;
    subjectSlug?: string | null;
    chapterSlug?: string | null;
    topicSlug?: string | null;
    allowLegacySlugFallback?: boolean;
  }
): TopicReviewLogEntry | null {
  const topicSlug = normKey(params.topicSlug);
  const subjectSlug = normKey(params.subjectSlug);
  const chapterSlug = normKey(params.chapterSlug);

  if (subjectSlug && chapterSlug && topicSlug) {
    const canonical = `${params.classNumber}:${subjectSlug}:${chapterSlug}:${topicSlug}`;
    if (reviewLogs[canonical]) {
      return reviewLogs[canonical];
    }
  }

  // Conservative legacy migration: only match an un-namespaced legacy key (no colons)
  if (params.allowLegacySlugFallback !== false && topicSlug) {
    const legacy = reviewLogs[topicSlug];
    if (legacy && !legacy.topicKey.includes(":")) {
      return legacy;
    }
  }

  return null;
}

export function computeTopicReviewSchedule(
  record: StudentProgressRecord,
  reviewLog?: TopicReviewLogEntry | null,
  referenceDate: Date = new Date()
): TopicSpacedReviewState {
  const accuracyPct =
    record.total_questions > 0
      ? Math.round((Number(record.score || 0) / Number(record.total_questions)) * 100)
      : 80;

  const effectiveAccuracy =
    reviewLog && typeof reviewLog.lastAccuracyPct === "number"
      ? reviewLog.lastAccuracyPct
      : accuracyPct;

  const baseTimestamp =
    reviewLog?.lastReviewedAt &&
    Date.parse(reviewLog.lastReviewedAt) > Date.parse(record.completed_at ?? "")
      ? reviewLog.lastReviewedAt
      : record.completed_at;

  const studiedMs = baseTimestamp ? Date.parse(baseTimestamp) : referenceDate.getTime();
  const safeStudiedMs = Number.isNaN(studiedMs) ? referenceDate.getTime() : studiedMs;
  const daysSinceLastStudy = Math.max(
    0,
    Math.floor((referenceDate.getTime() - safeStudiedMs) / MS_PER_DAY)
  );

  // Determine base interval bucket from real performance + unresolved high-confidence trap flag
  const activeHighConfTrap = Boolean(
    reviewLog?.unresolvedHighConfidenceMiss ?? reviewLog?.hadHighConfidenceMiss
  );
  let baseBucketIndex = 0; // 1 day
  if (activeHighConfTrap || effectiveAccuracy < 70) {
    baseBucketIndex = 0; // 1 day urgent reinforcement
  } else if (effectiveAccuracy < 90) {
    baseBucketIndex = 1; // 3 days
  } else {
    baseBucketIndex = 2; // 7 days
  }

  const completedReviews = Math.max(0, reviewLog?.reviewCount ?? 0);
  const effectiveBucketIndex =
    activeHighConfTrap || effectiveAccuracy < 70
      ? 0
      : Math.min(SPACED_INTERVAL_DAYS.length - 1, baseBucketIndex + completedReviews);

  const intervalDays = SPACED_INTERVAL_DAYS[effectiveBucketIndex];
  const nextReviewMs = safeStudiedMs + intervalDays * MS_PER_DAY;
  const nextReviewDate = new Date(nextReviewMs).toISOString().slice(0, 10);

  const daysUntilDue = Math.max(0, intervalDays - daysSinceLastStudy);
  const daysOverdue = Math.max(0, daysSinceLastStudy - intervalDays);

  // Honest forgetting-curve strength estimate based purely on elapsed days vs interval
  const decayRatio = daysSinceLastStudy / Math.max(1, intervalDays);
  const accuracyFactor = clamp(effectiveAccuracy / 100, 0.35, 1);
  const rawMemory = Math.round(100 * accuracyFactor * Math.exp(-0.45 * decayRatio));
  const memoryStrengthPct = clamp(rawMemory, 12, 100);

  let status: ReviewUrgencyStatus;
  let masteryTier: MasteryTier;
  let reason: string;

  const hasGradedEvidence =
    record.total_questions > 0 ||
    (reviewLog !== null &&
      reviewLog !== undefined &&
      typeof reviewLog.lastAccuracyPct === "number");
  const isSpacedMastered =
    hasGradedEvidence &&
    effectiveAccuracy >= 90 &&
    completedReviews >= 1 &&
    memoryStrengthPct >= 70 &&
    !activeHighConfTrap;

  if (!hasGradedEvidence) {
    status = "due";
    masteryTier = "needs_review";
    reason =
      "Completed without a graded quiz — take a quick check to verify understanding.";
  } else if (effectiveAccuracy < 70 || activeHighConfTrap) {
    status = "due";
    masteryTier = "needs_review";
    reason = activeHighConfTrap
      ? "High-confidence mistake detected — review right away to lock in the right concept."
      : `Scored ${effectiveAccuracy}% — targeted revision recommended within 24 hours.`;
  } else if (daysSinceLastStudy >= intervalDays) {
    status = "due";
    masteryTier = "due_revision";
    reason =
      daysOverdue > 0
        ? `Memory fades after ${daysSinceLastStudy}d — due for ${intervalDays}-day spaced review (${daysOverdue}d overdue).`
        : `Scheduled ${intervalDays}-day spaced retrieval review is due today.`;
  } else if (daysUntilDue <= 2) {
    status = "soon";
    masteryTier = isSpacedMastered ? "mastered" : "familiar";
    reason = `Coming up for spaced review in ${daysUntilDue} day${daysUntilDue === 1 ? "" : "s"}.`;
  } else {
    status = "strong";
    masteryTier = isSpacedMastered ? "mastered" : "familiar";
    reason = isSpacedMastered
      ? `Mastered and fresh in memory — next spaced review scheduled in ${daysUntilDue} days.`
      : `Fresh in memory — complete 1 spaced review in ${daysUntilDue} days to confirm mastery.`;
  }

  return {
    status,
    masteryTier,
    memoryStrengthPct,
    intervalDays,
    daysSinceLastStudy,
    daysUntilDue,
    daysOverdue,
    nextReviewDate,
    reason,
  };
}

export function buildSpacedRevisionQueue(params: {
  progress: StudentProgressRecord[];
  subjects: DashboardSubjectNode[];
  classNumber: number;
  boardSlug?: string;
  reviewLogs?: Record<string, TopicReviewLogEntry>;
  referenceDate?: Date;
}): SpacedRevisionQueueItem[] {
  const boardSlug = params.boardSlug || "cbse";
  const refDate = params.referenceDate ?? new Date();
  const logs = params.reviewLogs ?? {};

  const items: SpacedRevisionQueueItem[] = params.progress.map((row) => {
    // Resolve canonical curriculum identity first to avoid slug collisions
    const matchedSubj = params.subjects.find(
      (s) =>
        normKey(s.name) === normKey(row.subject_id) ||
        normKey(s.slug) === normKey(row.subject_id)
    );
    const matchedCh = matchedSubj?.chapters.find(
      (c) =>
        normKey(c.name) === normKey(row.chapter_id) ||
        normKey(c.slug) === normKey(row.chapter_id)
    );
    const matchedTopic = matchedCh?.topics.find(
      (t) =>
        normKey(t.slug) === normKey(row.topic_id) ||
        normKey(t.id) === normKey(row.topic_id) ||
        normKey(t.name) === normKey(row.lesson_title)
    );

    const rowClassNum = Number(row.class_id) || params.classNumber;
    const matchingLog = resolveReviewLogForTopic(logs, {
      classNumber: rowClassNum,
      subjectSlug: matchedSubj?.slug ?? row.subject_id,
      chapterSlug: matchedCh?.slug ?? row.chapter_id,
      topicSlug: matchedTopic?.slug ?? row.topic_id ?? row.lesson_title,
    });

    const reviewState = computeTopicReviewSchedule(row, matchingLog, refDate);
    const accuracyPct =
      row.total_questions > 0
        ? Math.round((Number(row.score || 0) / Number(row.total_questions)) * 100)
        : null;

    const href =
      matchedSubj && matchedCh
        ? buildClassroomTopicHref({
            boardSlug,
            classNumber: rowClassNum,
            subjectSlug: matchedSubj.slug,
            chapterSlug: matchedCh.slug,
            topicSlug: matchedTopic?.slug ?? row.topic_id ?? undefined,
            tab: "quiz",
          })
        : matchedSubj
          ? `/boards/${boardSlug}/classes/${rowClassNum}/subjects/${matchedSubj.slug}`
          : `/boards/${boardSlug}/classes/${rowClassNum}`;

    return {
      id: `rev-${row.id}`,
      topicTitle: row.lesson_title || "Completed Topic",
      subjectName: row.subject_id || "General",
      chapterName: row.chapter_id || "",
      accuracyPct,
      reviewState,
      href,
    };
  });

  const statusRank: Record<ReviewUrgencyStatus, number> = {
    due: 0,
    soon: 1,
    strong: 2,
  };

  return items.sort((a, b) => {
    const rankDiff = statusRank[a.reviewState.status] - statusRank[b.reviewState.status];
    if (rankDiff !== 0) return rankDiff;
    if (a.reviewState.daysOverdue !== b.reviewState.daysOverdue) {
      return b.reviewState.daysOverdue - a.reviewState.daysOverdue;
    }
    return a.reviewState.memoryStrengthPct - b.reviewState.memoryStrengthPct;
  });
}
