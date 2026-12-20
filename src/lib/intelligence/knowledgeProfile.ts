import type { StudentProgressRecord } from "@/lib/db/progress";
import type { TeachingStrategy } from "@/lib/ai/adaptiveTutor";
import {
  buildTopicCheckpointKey,
  getPreferredStrategies,
  type ConfidenceCalibrationSummary,
  type SavedMistakeItem,
  type StudentDeviceLearningState,
} from "@/lib/dashboard/learningTracker";
import {
  buildClassroomTopicHref,
  findProgressForCurriculumTopic,
  type DashboardSubjectNode,
} from "@/lib/dashboard/analytics";
import {
  buildSpacedRevisionQueue,
  computeTopicReviewSchedule,
  resolveReviewLogForTopic,
  type SpacedRevisionQueueItem,
} from "@/lib/dashboard/spacedRepetition";
import {
  detectPrerequisiteGaps,
  type DetectedPrerequisiteGap,
} from "./prerequisiteGraph";

/**
 * Evidence-backed concept mastery classification.
 * Completing a lesson alone NEVER earns "mastered" — verified assessment
 * accuracy (>= 90%), spaced retrieval confirmation (reviewCount >= 1), zero
 * unresolved mistakes, and zero unresolved high-confidence traps are required.
 */
export type ConceptMasteryState =
  | "attempted"
  | "completed_unverified"
  | "demonstrated_understanding"
  | "mastered";

export interface ConceptKnowledgeEntry {
  conceptKey: string;
  topicId: string;
  topicName: string;
  topicSlug: string;
  subjectName: string;
  subjectSlug: string;
  chapterName: string;
  chapterSlug: string;
  classNumber: number;
  state: ConceptMasteryState;
  accuracyPct: number | null;
  memoryStrengthPct: number | null;
  reviewCount: number;
  unresolvedMistakesCount: number;
  hasUnresolvedHighConfidenceMiss: boolean;
  evidenceSummary: string;
  href: string;
}

export interface StudentKnowledgeProfile {
  classNumber: number;
  boardSlug: string;
  totalStudiedTopics: number;
  countsByState: Record<ConceptMasteryState, number>;
  conceptsUnderstood: ConceptKnowledgeEntry[];
  conceptsNeedingWork: ConceptKnowledgeEntry[];
  attemptedInProgress: ConceptKnowledgeEntry[];
  repeatedMistakes: SavedMistakeItem[];
  dueRevisions: SpacedRevisionQueueItem[];
  prerequisiteGaps: Array<{
    targetChapterName: string;
    targetSubjectName: string;
    gap: DetectedPrerequisiteGap;
  }>;
  preferredStrategies: TeachingStrategy[];
  confidenceCalibration: ConfidenceCalibrationSummary;
  totalCalibratedChecks: number;
  /** Question-weighted accuracy across deduplicated latest graded attempts per topic. */
  overallAssessmentAccuracy: number | null;
  overallAccuracyPolicy: "latest_attempt_question_weighted";
}

function norm(v: string | null | undefined): string {
  return (v ?? "").trim().toLowerCase();
}

/**
 * Computes question-weighted accuracy using the documented policy:
 * deduplicate repeated progress rows per canonical topic identity by keeping
 * the latest graded attempt (`completed_at`), then divide total correct answers
 * by total graded questions across those attempts.
 */
export function computeWeightedAssessmentAccuracy(
  progressRows: StudentProgressRecord[]
): number | null {
  const latestByTopic = new Map<string, StudentProgressRecord>();

  for (const row of progressRows) {
    if (!row.total_questions || row.total_questions <= 0) continue;
    const identity = [
      norm(row.class_id),
      norm(row.subject_id),
      norm(row.chapter_id),
      norm(row.topic_id || row.lesson_title || row.id),
    ].join(":");

    const existing = latestByTopic.get(identity);
    if (!existing) {
      latestByTopic.set(identity, row);
      continue;
    }
    const existingMs = Date.parse(existing.completed_at ?? "") || 0;
    const candidateMs = Date.parse(row.completed_at ?? "") || 0;
    if (candidateMs >= existingMs) {
      latestByTopic.set(identity, row);
    }
  }

  let totalScore = 0;
  let totalQuestions = 0;
  for (const row of latestByTopic.values()) {
    const q = Math.max(0, Number(row.total_questions || 0));
    const s = Math.max(0, Math.min(q, Number(row.score || 0)));
    totalScore += s;
    totalQuestions += q;
  }

  if (totalQuestions <= 0) return null;
  return Math.round((totalScore / totalQuestions) * 100);
}

/**
 * Single authoritative, conservative 4-state mastery contract shared across
 * implementation, UI labels, plans, and tests:
 * - attempted: lesson started, no graded progress row yet.
 * - completed_unverified: ungraded completion, score < 70%, any unresolved
 *   high-confidence trap, or >= 2 unresolved mistakes.
 * - mastered: accuracy >= 90%, confirmed via >= 1 spaced review, memory >= 70%
 *   (if known), 0 unresolved mistakes, and 0 unresolved high-confidence traps.
 * - demonstrated_understanding: accuracy >= 70% without a high-confidence trap
 *   or >= 2 unresolved mistakes, pending spaced confirmation (or clearing 1 minor mistake).
 */
export function classifyConceptMastery(params: {
  progressRow: StudentProgressRecord | null;
  inProgress: boolean;
  reviewCount: number;
  hadHighConfidenceMiss: boolean;
  memoryStrengthPct: number | null;
  unresolvedMistakesCount: number;
}): { state: ConceptMasteryState; evidenceSummary: string } {
  const {
    progressRow,
    inProgress,
    reviewCount,
    hadHighConfidenceMiss,
    memoryStrengthPct,
    unresolvedMistakesCount,
  } = params;

  if (!progressRow) {
    return {
      state: "attempted",
      evidenceSummary: inProgress
        ? "Lesson started in classroom; assessment not completed yet."
        : "Not assessed yet.",
    };
  }

  // Completed without any graded questions -> never assume understanding or mastery
  if (!progressRow.total_questions || progressRow.total_questions <= 0) {
    return {
      state: "completed_unverified",
      evidenceSummary:
        "Lesson finished without graded quiz evidence; take a quick check to verify understanding.",
    };
  }

  const accuracyPct = Math.round(
    (Number(progressRow.score || 0) / Number(progressRow.total_questions)) * 100
  );

  if (accuracyPct < 70 || hadHighConfidenceMiss || unresolvedMistakesCount >= 2) {
    return {
      state: "completed_unverified",
      evidenceSummary:
        accuracyPct < 70
          ? `Scored ${accuracyPct}% (${progressRow.score}/${progressRow.total_questions}) — needs targeted reinforcement before mastery.`
          : hadHighConfidenceMiss
            ? "Unresolved high-confidence mistake active — review and resolve to confirm conceptual repair."
            : `${unresolvedMistakesCount} unresolved mistakes still active for this topic.`,
    };
  }

  const hasConfirmedSpacedRetention =
    reviewCount >= 1 && (memoryStrengthPct === null || memoryStrengthPct >= 70);

  if (
    accuracyPct >= 90 &&
    hasConfirmedSpacedRetention &&
    unresolvedMistakesCount === 0 &&
    !hadHighConfidenceMiss
  ) {
    return {
      state: "mastered",
      evidenceSummary: `Mastered: ${accuracyPct}% accuracy confirmed across ${reviewCount} spaced review${reviewCount === 1 ? "" : "s"} with zero unresolved mistakes.`,
    };
  }

  if (unresolvedMistakesCount === 1) {
    return {
      state: "demonstrated_understanding",
      evidenceSummary: `Demonstrated understanding (${accuracyPct}%), with 1 unresolved mistake still open before mastery.`,
    };
  }

  return {
    state: "demonstrated_understanding",
    evidenceSummary:
      accuracyPct >= 90
        ? `Strong understanding (${accuracyPct}%). One clean spaced review will confirm lasting mastery.`
        : `Demonstrated solid understanding (${accuracyPct}%). Reach 90%+ and confirm with spaced review for mastery.`,
  };
}

export function buildStudentKnowledgeProfile(params: {
  classNumber: number;
  boardSlug?: string;
  subjects: DashboardSubjectNode[];
  progress: StudentProgressRecord[];
  deviceState: StudentDeviceLearningState;
  referenceDate?: Date;
}): StudentKnowledgeProfile {
  const boardSlug = params.boardSlug || "cbse";
  const refDate = params.referenceDate ?? new Date();
  const mistakes = params.deviceState.mistakeBank ?? [];
  const reviewLogs = params.deviceState.reviewLogs ?? {};

  // Index checkpoints and mistakes once by full canonical concept key (O(N) lookup)
  const checkpointByConcept = new Map<
    string,
    StudentDeviceLearningState["inProgressByTopic"][string]
  >();
  for (const cp of Object.values(params.deviceState.inProgressByTopic ?? {})) {
    const key = buildTopicCheckpointKey({
      classNumber: cp.classNumber,
      subjectSlug: cp.subjectSlug,
      chapterSlug: cp.chapterSlug,
      topicSlug: cp.topicSlug,
    });
    checkpointByConcept.set(key, cp);
  }

  const mistakesByConcept = new Map<string, SavedMistakeItem[]>();
  for (const m of mistakes) {
    const key = buildTopicCheckpointKey({
      classNumber: m.classNumber,
      subjectSlug: m.subjectSlug,
      chapterSlug: m.chapterSlug,
      topicSlug: m.topicSlug,
    });
    const list = mistakesByConcept.get(key);
    if (list) list.push(m);
    else mistakesByConcept.set(key, [m]);
  }

  const countsByState: Record<ConceptMasteryState, number> = {
    attempted: 0,
    completed_unverified: 0,
    demonstrated_understanding: 0,
    mastered: 0,
  };

  const conceptsUnderstood: ConceptKnowledgeEntry[] = [];
  const conceptsNeedingWork: ConceptKnowledgeEntry[] = [];
  const attemptedInProgress: ConceptKnowledgeEntry[] = [];
  const prerequisiteGaps: StudentKnowledgeProfile["prerequisiteGaps"] = [];
  const seenPrereqGapIds = new Set<string>();

  for (const subj of params.subjects) {
    for (const ch of subj.chapters) {
      let chapterHasStruggle = false;

      for (const top of ch.topics) {
        const conceptKey = buildTopicCheckpointKey({
          classNumber: params.classNumber,
          subjectSlug: subj.slug,
          chapterSlug: ch.slug,
          topicSlug: top.slug,
        });

        const matchedRow = findProgressForCurriculumTopic(params.progress, {
          classNumber: params.classNumber,
          subjectName: subj.name,
          subjectSlug: subj.slug,
          chapterName: ch.name,
          chapterSlug: ch.slug,
          topicId: top.id,
          topicSlug: top.slug,
          topicName: top.name,
        });

        const activeCp = checkpointByConcept.get(conceptKey) ?? null;

        if (!matchedRow && !activeCp) continue;

        const topicMistakes = mistakesByConcept.get(conceptKey) ?? [];
        const log = resolveReviewLogForTopic(reviewLogs, {
          classNumber: params.classNumber,
          subjectSlug: subj.slug,
          chapterSlug: ch.slug,
          topicSlug: top.slug,
        });
        const reviewState = matchedRow
          ? computeTopicReviewSchedule(matchedRow, log, refDate)
          : null;

        const accuracyPct =
          matchedRow && matchedRow.total_questions > 0
            ? Math.round((matchedRow.score / matchedRow.total_questions) * 100)
            : null;

        // Derive high-confidence trap blocker from BOTH unresolved mistake bank items AND preserved log flag
        const hasUnresolvedHighConfidenceMiss =
          topicMistakes.some((m) => m.confidence === "confident") ||
          Boolean(log?.unresolvedHighConfidenceMiss ?? log?.hadHighConfidenceMiss);

        const { state, evidenceSummary } = classifyConceptMastery({
          progressRow: matchedRow,
          inProgress: Boolean(activeCp),
          reviewCount: log?.reviewCount ?? 0,
          hadHighConfidenceMiss: hasUnresolvedHighConfidenceMiss,
          memoryStrengthPct: reviewState?.memoryStrengthPct ?? null,
          unresolvedMistakesCount: topicMistakes.length,
        });

        countsByState[state] += 1;

        const entry: ConceptKnowledgeEntry = {
          conceptKey,
          topicId: top.id,
          topicName: top.name,
          topicSlug: top.slug,
          subjectName: subj.name,
          subjectSlug: subj.slug,
          chapterName: ch.name,
          chapterSlug: ch.slug,
          classNumber: params.classNumber,
          state,
          accuracyPct,
          memoryStrengthPct: reviewState?.memoryStrengthPct ?? null,
          reviewCount: log?.reviewCount ?? 0,
          unresolvedMistakesCount: topicMistakes.length,
          hasUnresolvedHighConfidenceMiss,
          evidenceSummary,
          href: buildClassroomTopicHref({
            boardSlug,
            classNumber: params.classNumber,
            subjectSlug: subj.slug,
            chapterSlug: ch.slug,
            topicSlug: top.slug,
            resumeStep: activeCp?.stepIndex ?? null,
          }),
        };

        if (state === "mastered" || state === "demonstrated_understanding") {
          conceptsUnderstood.push(entry);
        } else if (state === "completed_unverified") {
          conceptsNeedingWork.push(entry);
          chapterHasStruggle = true;
        } else {
          attemptedInProgress.push(entry);
        }
      }

      if (chapterHasStruggle) {
        const gaps = detectPrerequisiteGaps({
          classNumber: params.classNumber,
          subjectSlug: subj.slug,
          chapterSlug: ch.slug,
          chapterName: ch.name,
          boardSlug,
          progress: params.progress,
          mistakeBank: mistakes,
        });
        for (const gap of gaps) {
          if (gap.status === "demonstrated") continue;
          const uniqueKey = `${subj.slug}:${ch.slug}:${gap.prerequisite.id}`;
          if (seenPrereqGapIds.has(uniqueKey)) continue;
          seenPrereqGapIds.add(uniqueKey);
          prerequisiteGaps.push({
            targetChapterName: ch.name,
            targetSubjectName: subj.name,
            gap,
          });
        }
      }
    }
  }

  const spacedQueue = buildSpacedRevisionQueue({
    progress: params.progress,
    subjects: params.subjects,
    classNumber: params.classNumber,
    boardSlug,
    reviewLogs,
    referenceDate: refDate,
  });

  const dueRevisions = spacedQueue.filter(
    (item) => item.reviewState.status === "due"
  );

  const repeatedMistakes = mistakes
    .filter((m) => m.timesMissed >= 2 || m.confidence === "confident")
    .sort((a, b) => b.timesMissed - a.timesMissed);

  const overallAssessmentAccuracy = computeWeightedAssessmentAccuracy(
    params.progress
  );

  const cal = params.deviceState.confidenceCalibration ?? {
    confidentCorrect: 0,
    confidentWrong: 0,
    unsureCorrect: 0,
    unsureWrong: 0,
    somewhatCorrect: 0,
    somewhatWrong: 0,
  };
  const totalCalibratedChecks =
    cal.confidentCorrect +
    cal.confidentWrong +
    cal.unsureCorrect +
    cal.unsureWrong +
    cal.somewhatCorrect +
    cal.somewhatWrong;

  const totalStudiedTopics =
    countsByState.attempted +
    countsByState.completed_unverified +
    countsByState.demonstrated_understanding +
    countsByState.mastered;

  return {
    classNumber: params.classNumber,
    boardSlug,
    totalStudiedTopics,
    countsByState,
    conceptsUnderstood,
    conceptsNeedingWork,
    attemptedInProgress,
    repeatedMistakes,
    dueRevisions,
    prerequisiteGaps: prerequisiteGaps.slice(0, 6),
    preferredStrategies: getPreferredStrategies(params.deviceState),
    confidenceCalibration: cal,
    totalCalibratedChecks,
    overallAssessmentAccuracy,
    overallAccuracyPolicy: "latest_attempt_question_weighted",
  };
}
