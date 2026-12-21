import {
  buildClassroomTopicHref,
  type ContinueLearningTarget,
  type DashboardSubjectNode,
  type SubjectPerformanceItem,
} from "@/lib/dashboard/analytics";
import { buildCanonicalConceptKey } from "@/lib/dashboard/spacedRepetition";
import type { UnifiedLearningProfile } from "./unifiedProfile";
import type { SmartRevisionPlan } from "./revisionPlanner";
import type { StudentLearningGoalRecord } from "./learningEvents";

export type LearningPathActionKind =
  | "repair_misconception"
  | "foundation_revision"
  | "forgotten_rescue"
  | "spaced_revision"
  | "practice_weak_area"
  | "confirm_mastery"
  | "resume_lesson"
  | "challenge_extension"
  | "next_concept";

export interface PersonalisedPathItem {
  id: string;
  conceptKey: string;
  kind: LearningPathActionKind;
  priority: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  badge: string;
  title: string;
  subjectName: string;
  chapterName: string;
  whyRecommended: string;
  evidenceChips: string[];
  estimatedMinutes: number;
  ctaLabel: string;
  href: string;
  targetHub?: "revision" | "syllabus";
}

export interface PersonalisedLearningPath {
  primaryAction: PersonalisedPathItem | null;
  todayQueue: PersonalisedPathItem[];
  upcomingTopics: PersonalisedPathItem[];
  suppressedMasteredCount: number;
  totalEstimatedMinutes: number;
}

/**
 * Wave 4 Unified Personalised Learning Path Engine.
 * - Single authoritative engine replacing competing Wave 1/Wave 2 recommenders.
 * - Uses full canonical conceptKeys (`class:subject:chapter:topic`) to prevent collisions.
 * - Hard-suppresses already-mastered topics unless explicitly due for spaced review.
 * - Prioritizes active student chapter/subject goals when selecting new topics.
 */
export function buildPersonalisedLearningPath(params: {
  profile: UnifiedLearningProfile;
  revisionPlan: SmartRevisionPlan;
  subjects: DashboardSubjectNode[];
  subjectsPerformance: SubjectPerformanceItem[];
  continueTarget: ContinueLearningTarget | null;
  activeGoals?: StudentLearningGoalRecord[];
  maxTodayItems?: number;
}): PersonalisedLearningPath {
  const { profile, revisionPlan, subjects, subjectsPerformance, continueTarget } =
    params;
  const maxTodayItems = Math.max(3, Math.min(8, params.maxTodayItems ?? 5));
  const knowledge = profile.knowledge;
  const activeGoals = (params.activeGoals ?? []).filter(
    (g) => g.status === "active"
  );

  // Build canonical mastered-and-not-due suppression set
  const dueConceptKeys = new Set(
    revisionPlan.allDueItems.map((item) => item.conceptKey)
  );
  const masteredNonDueKeys = new Set<string>();
  for (const entry of knowledge.conceptsUnderstood) {
    if (entry.state === "mastered" && !dueConceptKeys.has(entry.conceptKey)) {
      masteredNonDueKeys.add(entry.conceptKey);
    }
  }

  let suppressedMasteredCount = 0;
  const todayQueue: PersonalisedPathItem[] = [];
  const seenKeys = new Set<string>();

  function pushUnique(item: PersonalisedPathItem, dedupeKey: string): boolean {
    if (seenKeys.has(dedupeKey)) return false;
    // Enforce hard mastered-topic suppression for non-revision actions
    if (
      item.kind !== "spaced_revision" &&
      item.kind !== "forgotten_rescue" &&
      masteredNonDueKeys.has(item.conceptKey)
    ) {
      suppressedMasteredCount += 1;
      return false;
    }
    seenKeys.add(dedupeKey);
    todayQueue.push(item);
    return true;
  }

  // 1. Repair unresolved high-confidence misconception or repeated mistake
  const topMistake = knowledge.repeatedMistakes[0];
  if (topMistake) {
    const conceptKey = buildCanonicalConceptKey({
      classNumber: topMistake.classNumber || profile.classNumber,
      subjectSlug: topMistake.subjectSlug,
      chapterSlug: topMistake.chapterSlug,
      topicSlug: topMistake.topicSlug,
    });
    pushUnique(
      {
        id: `path-misconception-${topMistake.id}`,
        conceptKey,
        kind: "repair_misconception",
        priority: 1,
        badge:
          topMistake.confidence === "confident"
            ? "Fix High-Confidence Trap"
            : `Repeated Mistake (${topMistake.timesMissed}x)`,
        title: `Clear misconception in ${topMistake.topicName}`,
        subjectName: topMistake.subjectName,
        chapterName: topMistake.chapterName,
        whyRecommended:
          topMistake.confidence === "confident"
            ? `You answered confidently but missed "${topMistake.question.slice(0, 72)}" in ${topMistake.subjectName}. Repairing this now prevents exam-day traps.`
            : `You missed this ${topMistake.subjectName} question ${topMistake.timesMissed} times. Fixing it now turns a fragile point into solid recall.`,
        evidenceChips: [
          topMistake.confidence === "confident"
            ? "High-confidence wrong answer"
            : `Missed ${topMistake.timesMissed}x`,
          `${topMistake.subjectName} • ${topMistake.chapterName}`,
        ],
        estimatedMinutes: 5,
        ctaLabel: "Fix in Revision Planner",
        href: buildClassroomTopicHref({
          boardSlug: topMistake.boardSlug || profile.boardSlug,
          classNumber: topMistake.classNumber || profile.classNumber,
          subjectSlug: topMistake.subjectSlug,
          chapterSlug: topMistake.chapterSlug,
          topicSlug: topMistake.topicSlug,
          tab: "quiz",
        }),
        targetHub: "revision",
      },
      `concept:${conceptKey}`
    );
  }

  // 2. Foundation Prerequisite Revision when struggling in a chapter
  const topPrereqGap = knowledge.prerequisiteGaps[0];
  if (topPrereqGap) {
    const p = topPrereqGap.gap.prerequisite;
    const conceptKey = buildCanonicalConceptKey({
      classNumber: p.classNumber,
      subjectSlug: p.subjectSlug,
      chapterSlug: p.chapterSlug,
      topicSlug: p.chapterSlug,
    });
    pushUnique(
      {
        id: `path-prereq-${p.id}`,
        conceptKey,
        kind: "foundation_revision",
        priority: 2,
        badge: `Foundation • Class ${p.classNumber}`,
        title: `Refresh ${p.conceptLabel}`,
        subjectName: p.subjectName,
        chapterName: p.chapterName,
        whyRecommended: `Because ${topPrereqGap.targetChapterName} (${topPrereqGap.targetSubjectName}) needs reinforcement, revisiting Class ${p.classNumber} "${p.chapterName}" will make the current chapter click faster.`,
        evidenceChips: [
          `Prerequisite for ${topPrereqGap.targetChapterName}`,
          topPrereqGap.gap.status === "weak" ? "Weak foundation" : "Unverified foundation",
        ],
        estimatedMinutes: 7,
        ctaLabel: `Review Class ${p.classNumber} Foundation`,
        href: p.href,
      },
      `prereq:${p.id}`
    );
  }

  // 3. Forgotten-concept rescue or top due spaced revision
  const topRevision = revisionPlan.dailyQueue[0];
  if (topRevision) {
    const isForgotten = topRevision.reviewState.isForgottenRisk;
    pushUnique(
      {
        id: `path-rev-${topRevision.id}`,
        conceptKey: topRevision.conceptKey,
        kind: isForgotten ? "forgotten_rescue" : "spaced_revision",
        priority: 3,
        badge: isForgotten
          ? `Forgotten Risk • ${topRevision.reviewState.verifiedMemoryStrengthPct ?? "Unverified"}%`
          : `Due Revision • ${topRevision.reviewState.intervalDays}d Interval`,
        title: `Revise ${topRevision.topicTitle}`,
        subjectName: topRevision.subjectName,
        chapterName: topRevision.chapterName,
        whyRecommended: `${topRevision.reviewState.reason} A ${topRevision.estimatedMinutes}-minute retrieval check strengthens long-term memory.`,
        evidenceChips: [
          topRevision.reviewState.verifiedMemoryStrengthPct !== null
            ? `${topRevision.reviewState.verifiedMemoryStrengthPct}% estimated memory`
            : "Needs graded verification",
          topRevision.reviewState.daysOverdue > 0
            ? `${topRevision.reviewState.daysOverdue}d overdue`
            : "Due today",
        ],
        estimatedMinutes: topRevision.estimatedMinutes,
        ctaLabel: "Start Quick Revision",
        href: topRevision.revisionHref,
      },
      `concept:${topRevision.conceptKey}`
    );
  }

  // 4. Targeted weak topic practice (< 70% accuracy)
  const weakestConcept = [...knowledge.conceptsNeedingWork]
    .filter((c) => c.accuracyPct !== null)
    .sort((a, b) => (a.accuracyPct ?? 100) - (b.accuracyPct ?? 100))[0];
  if (weakestConcept) {
    pushUnique(
      {
        id: `path-weak-${weakestConcept.conceptKey}`,
        conceptKey: weakestConcept.conceptKey,
        kind: "practice_weak_area",
        priority: 4,
        badge: `Needs Practice • ${weakestConcept.accuracyPct}%`,
        title: `Strengthen ${weakestConcept.topicName}`,
        subjectName: weakestConcept.subjectName,
        chapterName: weakestConcept.chapterName,
        whyRecommended: `Your recent check in ${weakestConcept.topicName} (${weakestConcept.subjectName}) scored ${weakestConcept.accuracyPct}%. Guided step-by-step practice will lift understanding above 80%.`,
        evidenceChips: [
          `Last score: ${weakestConcept.accuracyPct}%`,
          `${weakestConcept.subjectName} • ${weakestConcept.chapterName}`,
        ],
        estimatedMinutes: 8,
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
      `concept:${weakestConcept.conceptKey}`
    );
  }

  // 5. Confirm lasting mastery on a Demonstrated (not yet Mastered) topic
  const readyForMastery = knowledge.conceptsUnderstood.find(
    (c) => c.state === "demonstrated_understanding"
  );
  if (readyForMastery) {
    pushUnique(
      {
        id: `path-mastery-${readyForMastery.conceptKey}`,
        conceptKey: readyForMastery.conceptKey,
        kind: "confirm_mastery",
        priority: 5,
        badge: "Confirm Mastery",
        title: `Confirm mastery in ${readyForMastery.topicName}`,
        subjectName: readyForMastery.subjectName,
        chapterName: readyForMastery.chapterName,
        whyRecommended: `You demonstrated ${readyForMastery.accuracyPct ?? 80}% understanding in ${readyForMastery.topicName}. One clean spaced check confirms lasting mastery and expands your review interval.`,
        evidenceChips: [
          "State: Demonstrated",
          `${readyForMastery.accuracyPct ?? 80}% last accuracy`,
        ],
        estimatedMinutes: 4,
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
      `concept:${readyForMastery.conceptKey}`
    );
  }

  // 6. Resume unfinished checkpoint (suppressed if already mastered)
  if (continueTarget && continueTarget.source === "in-progress") {
    const conceptKey = buildCanonicalConceptKey({
      classNumber: continueTarget.classNumber,
      subjectSlug: continueTarget.subjectSlug,
      chapterSlug: continueTarget.chapterSlug,
      topicSlug: continueTarget.topicSlug,
    });
    pushUnique(
      {
        id: `path-resume-${conceptKey}`,
        conceptKey,
        kind: "resume_lesson",
        priority: 6,
        badge: `Resume Step ${(continueTarget.stepIndex ?? 0) + 1}/${continueTarget.totalSteps ?? 6}`,
        title: `Resume ${continueTarget.topicName}`,
        subjectName: continueTarget.subjectName,
        chapterName: continueTarget.chapterName,
        whyRecommended: `You paused partway through ${continueTarget.topicName} (${continueTarget.chapterName}). Finishing this lesson keeps your study momentum intact.`,
        evidenceChips: [
          `${continueTarget.progressPct}% complete`,
          continueTarget.subjectName,
        ],
        estimatedMinutes: 8,
        ctaLabel: "Resume Lesson",
        href: continueTarget.href,
      },
      `concept:${conceptKey}`
    );
  }

  // 7. Next unmastered concept (goal-prioritized -> challenge -> syllabus continuation)
  const completedConceptKeys = new Set(
    [
      ...knowledge.conceptsUnderstood,
      ...knowledge.conceptsNeedingWork,
    ].map((c) => c.conceptKey)
  );

  // Check active chapter or subject goal first
  const chapterGoal = activeGoals.find(
    (g) => g.goal_type === "chapter_mastery" && g.subject_slug && g.chapter_slug
  );
  const subjectGoal = activeGoals.find(
    (g) => g.goal_type === "subject_target" && g.subject_slug
  );

  const prioritizedSubjects = [...subjects].sort((a, b) => {
    const aGoal =
      (chapterGoal?.subject_slug && a.slug === chapterGoal.subject_slug) ||
      (subjectGoal?.subject_slug && a.slug === subjectGoal.subject_slug)
        ? 1
        : 0;
    const bGoal =
      (chapterGoal?.subject_slug && b.slug === chapterGoal.subject_slug) ||
      (subjectGoal?.subject_slug && b.slug === subjectGoal.subject_slug)
        ? 1
        : 0;
    return bGoal - aGoal;
  });

  const upcomingTopics: PersonalisedPathItem[] = [];

  // Challenge extension for a high-performing subject (>= 90% accuracy, 0 weak topics)
  const strongSubj = subjectsPerformance.find(
    (s) =>
      s.averageAccuracy !== null &&
      s.averageAccuracy >= 90 &&
      s.weakTopics.length === 0 &&
      s.nextTopic
  );
  if (strongSubj && strongSubj.nextTopic) {
    const nt = strongSubj.nextTopic;
    const conceptKey = buildCanonicalConceptKey({
      classNumber: profile.classNumber,
      subjectSlug: strongSubj.subjectSlug,
      chapterSlug: nt.chapterSlug,
      topicSlug: nt.topicSlug,
    });
    pushUnique(
      {
        id: `path-challenge-${conceptKey}`,
        conceptKey,
        kind: "challenge_extension",
        priority: 7,
        badge: `Challenge Ready • ${strongSubj.averageAccuracy}% Avg`,
        title: `Advance in ${strongSubj.subjectName}: ${nt.topicName}`,
        subjectName: strongSubj.subjectName,
        chapterName: nt.chapterName,
        whyRecommended: `Your ${strongSubj.subjectName} accuracy is ${strongSubj.averageAccuracy}% with zero weak areas — you are ready to advance directly to harder exercises.`,
        evidenceChips: [
          `${strongSubj.averageAccuracy}% weighted avg`,
          "Zero weak topics",
        ],
        estimatedMinutes: 10,
        ctaLabel: "Try Challenge Practice",
        href: buildClassroomTopicHref({
          boardSlug: profile.boardSlug,
          classNumber: profile.classNumber,
          subjectSlug: strongSubj.subjectSlug,
          chapterSlug: nt.chapterSlug,
          topicSlug: nt.topicSlug,
          tab: "practice",
        }),
      },
      `concept:${conceptKey}`
    );
  }

  // Scan syllabus for next unmastered topics (respecting active chapter goal first)
  for (const subj of prioritizedSubjects) {
    const orderedChapters = [...subj.chapters].sort((a, b) => {
      const aGoal = chapterGoal?.chapter_slug === a.slug ? 1 : 0;
      const bGoal = chapterGoal?.chapter_slug === b.slug ? 1 : 0;
      return bGoal - aGoal;
    });

    for (const ch of orderedChapters) {
      for (const top of ch.topics) {
        const conceptKey = buildCanonicalConceptKey({
          classNumber: profile.classNumber,
          subjectSlug: subj.slug,
          chapterSlug: ch.slug,
          topicSlug: top.slug,
        });

        if (masteredNonDueKeys.has(conceptKey)) {
          suppressedMasteredCount += 1;
          continue;
        }
        if (completedConceptKeys.has(conceptKey) || seenKeys.has(`concept:${conceptKey}`)) {
          continue;
        }

        const isGoalAligned =
          chapterGoal?.chapter_slug === ch.slug ||
          subjectGoal?.subject_slug === subj.slug;

        const nextItem: PersonalisedPathItem = {
          id: `path-next-${conceptKey}`,
          conceptKey,
          kind: "next_concept",
          priority: 7,
          badge: isGoalAligned ? "Goal Aligned • Next Topic" : "Next Concept",
          title: `Learn ${top.name}`,
          subjectName: subj.name,
          chapterName: ch.name,
          whyRecommended: isGoalAligned
            ? `Directly advances your active learning goal in ${subj.name} (${ch.name}).`
            : `Next unstudied Class ${profile.classNumber} NCERT concept in ${subj.name} (${ch.name}).`,
          evidenceChips: [
            `Class ${profile.classNumber} • ${subj.name}`,
            isGoalAligned ? "Active goal chapter" : ch.name,
          ],
          estimatedMinutes: 10,
          ctaLabel: "Start with Mika",
          href: buildClassroomTopicHref({
            boardSlug: profile.boardSlug,
            classNumber: profile.classNumber,
            subjectSlug: subj.slug,
            chapterSlug: ch.slug,
            topicSlug: top.slug,
          }),
        };

        if (todayQueue.length < maxTodayItems) {
          pushUnique(nextItem, `concept:${conceptKey}`);
        } else if (upcomingTopics.length < 4) {
          seenKeys.add(`concept:${conceptKey}`);
          upcomingTopics.push(nextItem);
        }

        if (todayQueue.length >= maxTodayItems && upcomingTopics.length >= 4) {
          break;
        }
      }
      if (todayQueue.length >= maxTodayItems && upcomingTopics.length >= 4) {
        break;
      }
    }
    if (todayQueue.length >= maxTodayItems && upcomingTopics.length >= 4) {
      break;
    }
  }

  // Fallback continueTarget check (counting suppression if continueTarget was already mastered)
  if (todayQueue.length === 0 && continueTarget) {
    const conceptKey = buildCanonicalConceptKey({
      classNumber: continueTarget.classNumber,
      subjectSlug: continueTarget.subjectSlug,
      chapterSlug: continueTarget.chapterSlug,
      topicSlug: continueTarget.topicSlug,
    });
    pushUnique(
      {
        id: `path-continue-${conceptKey}`,
        conceptKey,
        kind: "next_concept",
        priority: 7,
        badge: "Recommended Start",
        title: `Start ${continueTarget.topicName}`,
        subjectName: continueTarget.subjectName,
        chapterName: continueTarget.chapterName,
        whyRecommended: `Begin your Class ${profile.classNumber} ${continueTarget.subjectName} journey with Professor Mika.`,
        evidenceChips: [
          `Class ${continueTarget.classNumber}`,
          continueTarget.subjectName,
        ],
        estimatedMinutes: 10,
        ctaLabel: "Start Lesson",
        href: continueTarget.href,
      },
      `concept:${conceptKey}`
    );
  }

  const trimmedToday = todayQueue.slice(0, maxTodayItems);

  return {
    primaryAction: trimmedToday[0] ?? null,
    todayQueue: trimmedToday,
    upcomingTopics,
    suppressedMasteredCount,
    totalEstimatedMinutes: trimmedToday.reduce(
      (sum, item) => sum + item.estimatedMinutes,
      0
    ),
  };
}
