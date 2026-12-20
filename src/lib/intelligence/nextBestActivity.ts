import type {
  ContinueLearningTarget,
  SubjectPerformanceItem,
} from "@/lib/dashboard/analytics";
import { buildClassroomTopicHref } from "@/lib/dashboard/analytics";
import type { StudentKnowledgeProfile } from "./knowledgeProfile";

export type NextBestActionKind =
  | "review_misconception"
  | "complete_prerequisite"
  | "revise_earlier_concept"
  | "practice_weak_area"
  | "take_mastery_assessment"
  | "attempt_harder_exercise"
  | "continue_next_concept";

export interface NextBestLearningActivity {
  id: string;
  kind: NextBestActionKind;
  priority: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  badge: string;
  title: string;
  explanation: string;
  evidenceSignals: string[];
  ctaLabel: string;
  href: string;
  targetDashboardTab?: "practice" | "curriculum";
}

/**
 * Generates an ordered, fully explainable list of Next Best Learning Activities
 * grounded strictly in verified assessment performance, mistakes, spaced intervals,
 * and NCERT prerequisites.
 */
export function buildNextBestLearningActivities(params: {
  profile: StudentKnowledgeProfile;
  subjectsPerformance: SubjectPerformanceItem[];
  continueTarget: ContinueLearningTarget | null;
  maxItems?: number;
}): NextBestLearningActivity[] {
  const { profile, subjectsPerformance, continueTarget } = params;
  const maxItems = params.maxItems ?? 5;
  const actions: NextBestLearningActivity[] = [];
  const seenKeys = new Set<string>();

  function pushUnique(action: NextBestLearningActivity, dedupeKey: string) {
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    actions.push(action);
  }

  // 1. Review a repeated or high-confidence misconception (Highest priority)
  const topMistake = profile.repeatedMistakes[0];
  if (topMistake) {
    pushUnique(
      {
        id: `nba-misconception-${topMistake.id}`,
        kind: "review_misconception",
        priority: 1,
        badge:
          topMistake.confidence === "confident"
            ? "Fix High-Confidence Trap"
            : `Repeated Mistake (${topMistake.timesMissed}x)`,
        title: `Clear misconception in ${topMistake.topicName}`,
        explanation:
          topMistake.confidence === "confident"
            ? `You felt confident on "${topMistake.question.slice(0, 72)}" in ${topMistake.subjectName}, so revisiting it right away prevents exam-day traps.`
            : `You missed this ${topMistake.subjectName} check ${topMistake.timesMissed} times. Fixing it now turns a weak spot into reliable recall.`,
        evidenceSignals: [
          topMistake.confidence === "confident"
            ? "High-confidence incorrect answer"
            : `Missed ${topMistake.timesMissed} times`,
          `${topMistake.subjectName} • ${topMistake.chapterName}`,
        ],
        ctaLabel: "Practice in Mistakes Bank",
        href: buildClassroomTopicHref({
          boardSlug: topMistake.boardSlug || profile.boardSlug,
          classNumber: topMistake.classNumber || profile.classNumber,
          subjectSlug: topMistake.subjectSlug,
          chapterSlug: topMistake.chapterSlug,
          topicSlug: topMistake.topicSlug,
          tab: "quiz",
        }),
        targetDashboardTab: "practice",
      },
      `misconception:${topMistake.topicSlug}`
    );
  }

  // 2. Complete an identified NCERT prerequisite refresher when struggling
  const topPrereqGap = profile.prerequisiteGaps[0];
  if (topPrereqGap) {
    const p = topPrereqGap.gap.prerequisite;
    pushUnique(
      {
        id: `nba-prereq-${p.id}`,
        kind: "complete_prerequisite",
        priority: 2,
        badge: `Prerequisite • Class ${p.classNumber}`,
        title: `Strengthen ${p.conceptLabel}`,
        explanation: `Because ${topPrereqGap.targetChapterName} (${topPrereqGap.targetSubjectName}) needs more reinforcement, refreshing Class ${p.classNumber} "${p.chapterName}" will make the current chapter click much faster.`,
        evidenceSignals: [
          `Linked foundation for ${topPrereqGap.targetChapterName}`,
          topPrereqGap.gap.evidenceDetail,
        ],
        ctaLabel: `Refresh Class ${p.classNumber} Foundation`,
        href: p.href,
      },
      `prereq:${p.id}`
    );
  }

  // 3. Revise an earlier concept due for spaced repetition
  const topDue = profile.dueRevisions[0];
  if (topDue) {
    pushUnique(
      {
        id: `nba-spaced-${topDue.id}`,
        kind: "revise_earlier_concept",
        priority: 3,
        badge: `Spaced Review • ${topDue.reviewState.memoryStrengthPct}% Memory`,
        title: `Revise ${topDue.topicTitle}`,
        explanation: `${topDue.reviewState.reason} A quick 2-minute check locks ${topDue.subjectName} into long-term memory.`,
        evidenceSignals: [
          `Memory strength: ${topDue.reviewState.memoryStrengthPct}%`,
          `Interval: ${topDue.reviewState.intervalDays}d`,
        ],
        ctaLabel: "Start Quick Revision",
        href: topDue.href,
      },
      `topic:${topDue.topicTitle.toLowerCase()}`
    );
  }

  // 4. Practise a weak area (< 70% accuracy)
  const weakestConcept = [...profile.conceptsNeedingWork]
    .filter((c) => c.accuracyPct !== null)
    .sort((a, b) => (a.accuracyPct ?? 100) - (b.accuracyPct ?? 100))[0];
  if (weakestConcept) {
    const strongSibling = profile.conceptsUnderstood.find(
      (c) => c.subjectSlug === weakestConcept.subjectSlug
    );
    const contextualIntro = strongSibling
      ? `You are doing well with ${strongSibling.topicName}, but ${weakestConcept.topicName} scored ${weakestConcept.accuracyPct}% and needs more practice. Let's strengthen that before moving on.`
      : `Your recent check in ${weakestConcept.topicName} (${weakestConcept.subjectName}) scored ${weakestConcept.accuracyPct}%. Guided practice with hints will lift it above 80%.`;

    pushUnique(
      {
        id: `nba-weak-${weakestConcept.topicId}`,
        kind: "practice_weak_area",
        priority: 4,
        badge: `Needs Practice • ${weakestConcept.accuracyPct}%`,
        title: `Practice ${weakestConcept.topicName}`,
        explanation: contextualIntro,
        evidenceSignals: [
          `Recent accuracy: ${weakestConcept.accuracyPct}%`,
          `${weakestConcept.subjectName} • ${weakestConcept.chapterName}`,
        ],
        ctaLabel: "Open Guided Practice",
        href: buildClassroomTopicHref({
          boardSlug: profile.boardSlug,
          classNumber: profile.classNumber,
          subjectSlug: weakestConcept.subjectSlug,
          chapterSlug: weakestConcept.chapterSlug,
          topicSlug: weakestConcept.topicSlug,
          tab: "practice",
        }),
      },
      `topic:${weakestConcept.topicSlug}`
    );
  }

  // 5. Take a mastery confirmation assessment on a Demonstrated (not yet Mastered) topic
  const readyForMastery = profile.conceptsUnderstood.find(
    (c) => c.state === "demonstrated_understanding"
  );
  if (readyForMastery) {
    pushUnique(
      {
        id: `nba-mastery-${readyForMastery.topicId}`,
        kind: "take_mastery_assessment",
        priority: 5,
        badge: "Confirm Mastery",
        title: `Confirm mastery in ${readyForMastery.topicName}`,
        explanation: `You demonstrated ${readyForMastery.accuracyPct ?? 80}% understanding in ${readyForMastery.topicName}. One clean assessment confirms full mastery and extends your review interval.`,
        evidenceSignals: [
          `Current state: Demonstrated Understanding`,
          readyForMastery.evidenceSummary,
        ],
        ctaLabel: "Take Mastery Check",
        href: buildClassroomTopicHref({
          boardSlug: profile.boardSlug,
          classNumber: profile.classNumber,
          subjectSlug: readyForMastery.subjectSlug,
          chapterSlug: readyForMastery.chapterSlug,
          topicSlug: readyForMastery.topicSlug,
          tab: "quiz",
        }),
      },
      `mastery:${readyForMastery.topicSlug}`
    );
  }

  // 6. Attempt a harder exercise when performing strongly (>= 90% in a subject)
  const strongSubject = subjectsPerformance.find(
    (s) =>
      s.averageAccuracy !== null &&
      s.averageAccuracy >= 90 &&
      s.weakTopics.length === 0 &&
      s.nextTopic
  );
  if (strongSubject && strongSubject.nextTopic) {
    pushUnique(
      {
        id: `nba-challenge-${strongSubject.subjectSlug}`,
        kind: "attempt_harder_exercise",
        priority: 6,
        badge: `Challenge Ready • ${strongSubject.averageAccuracy}% Avg`,
        title: `Level up in ${strongSubject.subjectName}: ${strongSubject.nextTopic.topicName}`,
        explanation: `Your ${strongSubject.subjectName} average is ${strongSubject.averageAccuracy}% with zero weak areas—you are ready for harder problems and faster progression.`,
        evidenceSignals: [
          `${strongSubject.averageAccuracy}% subject accuracy`,
          `${strongSubject.completedTopics}/${strongSubject.totalTopics} topics completed`,
        ],
        ctaLabel: "Try Challenge Practice",
        href: buildClassroomTopicHref({
          boardSlug: profile.boardSlug,
          classNumber: profile.classNumber,
          subjectSlug: strongSubject.subjectSlug,
          chapterSlug: strongSubject.nextTopic.chapterSlug,
          topicSlug: strongSubject.nextTopic.topicSlug,
          tab: "practice",
        }),
      },
      `challenge:${strongSubject.nextTopic.topicSlug}`
    );
  }

  // 7. Continue to the next concept (in-progress checkpoint or syllabus next)
  if (continueTarget) {
    pushUnique(
      {
        id: `nba-continue-${continueTarget.topicSlug}`,
        kind: "continue_next_concept",
        priority: 7,
        badge:
          continueTarget.source === "in-progress"
            ? `Resume Step ${(continueTarget.stepIndex ?? 0) + 1}/${continueTarget.totalSteps ?? 6}`
            : "Next Concept",
        title:
          continueTarget.source === "in-progress"
            ? `Resume ${continueTarget.topicName}`
            : `Start ${continueTarget.topicName}`,
        explanation:
          continueTarget.source === "in-progress"
            ? `Pick up right where you left off in ${continueTarget.subjectName} (${continueTarget.chapterName}).`
            : continueTarget.lastCompletedTitle
              ? `Great progress on "${continueTarget.lastCompletedTitle}". Continue forward with the next verified Class ${profile.classNumber} NCERT topic.`
              : `Begin your Class ${profile.classNumber} ${continueTarget.subjectName} journey with Professor Mika.`,
        evidenceSignals: [
          `Class ${continueTarget.classNumber} • ${continueTarget.subjectName}`,
          continueTarget.chapterName,
        ],
        ctaLabel:
          continueTarget.source === "in-progress"
            ? "Resume Lesson"
            : "Start Lesson",
        href: continueTarget.href,
      },
      `continue:${continueTarget.topicSlug}`
    );
  }

  return actions.slice(0, maxItems);
}
