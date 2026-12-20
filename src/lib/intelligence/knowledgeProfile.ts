import type { StudentProgressRecord } from "@/lib/db/progress";
import type { TeachingStrategy } from "@/lib/ai/adaptiveTutor";
import {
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
  type SpacedRevisionQueueItem,
} from "@/lib/dashboard/spacedRepetition";
import {
  detectPrerequisiteGaps,
  type DetectedPrerequisiteGap,
} from "./prerequisiteGraph";

/**
 * Evidence-backed concept mastery classification.
 * Completing a lesson alone NEVER earns "mastered" — verified quiz evidence
 * and clean retention/zero unresolved traps are required.
 */
export type ConceptMasteryState =
  | "attempted"
  | "completed_unverified"
  | "demonstrated_understanding"
  | "mastered";

export interface ConceptKnowledgeEntry {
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
  overallAssessmentAccuracy: number | null;
}

function norm(v: string | null | undefined): string {
  return (v ?? "").trim().toLowerCase();
}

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
            ? "Had a high-confidence mistake — review required to verify conceptual repair."
            : `${unresolvedMistakesCount} unresolved mistakes still active for this topic.`,
    };
  }

  const hasConfirmedSpacedRetention =
    reviewCount >= 1 && (memoryStrengthPct === null || memoryStrengthPct >= 70);
  const hasHighCleanFirstScore =
    accuracyPct >= 90 &&
    unresolvedMistakesCount === 0 &&
    !hadHighConfidenceMiss &&
    (memoryStrengthPct === null || memoryStrengthPct >= 75);

  if (accuracyPct >= 90 && hasConfirmedSpacedRetention) {
    return {
      state: "mastered",
      evidenceSummary: `Mastered: ${accuracyPct}% accuracy confirmed across ${reviewCount} spaced review${reviewCount === 1 ? "" : "s"}.`,
    };
  }

  // Note: A single clean 90%+ check with >= 3 questions and fresh memory reaches "demonstrated_understanding"
  // until confirmed by a spaced retrieval review (or 100% with >= 4 questions & 0 mistakes & fresh memory)
  if (
    hasHighCleanFirstScore &&
    accuracyPct === 100 &&
    progressRow.total_questions >= 4
  ) {
    return {
      state: "mastered",
      evidenceSummary: `Mastered: perfect ${progressRow.score}/${progressRow.total_questions} (100%) with zero pending mistakes.`,
    };
  }

  return {
    state: "demonstrated_understanding",
    evidenceSummary:
      accuracyPct >= 90
        ? `Strong understanding (${accuracyPct}%). One quick spaced review will confirm lasting mastery.`
        : `Demonstrated solid understanding (${accuracyPct}%). Aim for 90%+ to confirm mastery.`,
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
  const inProgressEntries = Object.values(params.deviceState.inProgressByTopic ?? {});
  const mistakes = params.deviceState.mistakeBank ?? [];
  const reviewLogs = params.deviceState.reviewLogs ?? {};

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

        const activeCp = inProgressEntries.find(
          (cp) =>
            cp.classNumber === params.classNumber &&
            norm(cp.subjectSlug) === norm(subj.slug) &&
            norm(cp.chapterSlug) === norm(ch.slug) &&
            norm(cp.topicSlug) === norm(top.slug)
        );

        if (!matchedRow && !activeCp) continue;

        const topicMistakes = mistakes.filter(
          (m) =>
            m.classNumber === params.classNumber &&
            norm(m.topicSlug) === norm(top.slug)
        );
        const log = reviewLogs[norm(top.slug)] ?? null;
        const reviewState = matchedRow
          ? computeTopicReviewSchedule(matchedRow, log, refDate)
          : null;

        const accuracyPct =
          matchedRow && matchedRow.total_questions > 0
            ? Math.round((matchedRow.score / matchedRow.total_questions) * 100)
            : null;

        const { state, evidenceSummary } = classifyConceptMastery({
          progressRow: matchedRow,
          inProgress: Boolean(activeCp),
          reviewCount: log?.reviewCount ?? 0,
          hadHighConfidenceMiss: Boolean(log?.hadHighConfidenceMiss),
          memoryStrengthPct: reviewState?.memoryStrengthPct ?? null,
          unresolvedMistakesCount: topicMistakes.length,
        });

        countsByState[state] += 1;

        const entry: ConceptKnowledgeEntry = {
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

      // Only detect prerequisite gaps for chapters where the student actually shows struggle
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
          const uniqueKey = `${ch.slug}:${gap.prerequisite.id}`;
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

  const gradedRows = params.progress.filter((r) => r.total_questions > 0);
  const overallAssessmentAccuracy =
    gradedRows.length > 0
      ? Math.round(
          gradedRows.reduce(
            (sum, r) => sum + (Number(r.score || 0) / Number(r.total_questions)) * 100,
            0
          ) / gradedRows.length
        )
      : null;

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
  };
}
