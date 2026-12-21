import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { StudentProgressRecord } from "@/lib/db/progress";
import type { DashboardSubjectNode } from "@/lib/dashboard/analytics";
import type {
  SavedMistakeItem,
  StudentDeviceLearningState,
} from "@/lib/dashboard/learningTracker";
import {
  DEFAULT_STUDENT_TIMEZONE,
  normalizeStudentTimeZone,
} from "@/lib/time/studentCalendar";
import {
  buildStudentKnowledgeProfile,
  type StudentKnowledgeProfile,
} from "./knowledgeProfile";
import {
  buildProgressIntelligence,
  type ProgressIntelligenceReport,
} from "./progressIntelligence";
import type { StudentLearningEvent } from "./learningEvents";

export interface StrengthWeaknessSignal {
  id: string;
  scope: "subject" | "chapter" | "topic";
  label: string;
  subjectName: string;
  subjectSlug: string;
  accuracyPct: number | null;
  masteryPct?: number;
  evidenceText: string;
  href: string;
}

export interface UnifiedLearningProfile {
  studentId: string;
  firstName: string;
  boardSlug: string;
  classNumber: number;
  academicSession: string;
  teachingLanguage: LessonLanguage;
  timeZone: string;
  dailyRevisionCap: number;
  knowledge: StudentKnowledgeProfile;
  intelligence: ProgressIntelligenceReport;
  strengths: StrengthWeaknessSignal[];
  weaknesses: StrengthWeaknessSignal[];
  misconceptionSummary: {
    active: SavedMistakeItem[];
    highConfidenceTrapCount: number;
    resolvedCount: number;
    topRecurringTopics: Array<{
      conceptKey: string;
      topicName: string;
      subjectName: string;
      misses: number;
    }>;
  };
  /** Stable FNV-1a hex fingerprint of learning state for safe AI coach caching. */
  profileFingerprint: string;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Hydrates a merged device learning state by folding in cloud-synced
 * StudentLearningEvent rows (if present) without mutating inputs.
 */
export function mergeCloudEventsIntoDeviceState(
  deviceState: StudentDeviceLearningState,
  cloudEvents: StudentLearningEvent[] = []
): StudentDeviceLearningState {
  if (cloudEvents.length === 0) return deviceState;

  const mergedReviewLogs = { ...(deviceState.reviewLogs ?? {}) };
  const sorted = [...cloudEvents].sort(
    (a, b) => (Date.parse(a.occurred_at) || 0) - (Date.parse(b.occurred_at) || 0)
  );

  for (const ev of sorted) {
    if (ev.event_type === "quiz_attempt" || ev.event_type === "spaced_review") {
      const existing = mergedReviewLogs[ev.concept_key];
      const evMs = Date.parse(ev.occurred_at) || 0;
      const existingMs = existing ? Date.parse(existing.lastReviewedAt) || 0 : 0;
      const acc =
        typeof ev.accuracy_pct === "number"
          ? ev.accuracy_pct
          : ev.total_questions && ev.total_questions > 0
            ? Math.round(((ev.score ?? 0) / ev.total_questions) * 100)
            : 0;

      if (!existing || evMs > existingMs) {
        const prevHistory = existing?.attemptHistory ?? [];
        const alreadyLogged = prevHistory.some(
          (a) => a.reviewedAt === ev.occurred_at && a.accuracyPct === acc
        );
        const passed = acc >= 70 && !ev.had_high_confidence_miss;
        const nextCount =
          ev.event_type === "spaced_review"
            ? passed
              ? (existing?.reviewCount ?? 0) + 1
              : 0
            : existing?.reviewCount ?? 0;

        mergedReviewLogs[ev.concept_key] = {
          topicKey: ev.concept_key,
          reviewCount: nextCount,
          lastReviewedAt: ev.occurred_at,
          lastAccuracyPct: acc,
          hadHighConfidenceMiss: Boolean(
            ev.had_high_confidence_miss || existing?.unresolvedHighConfidenceMiss
          ),
          unresolvedHighConfidenceMiss: Boolean(
            ev.had_high_confidence_miss || existing?.unresolvedHighConfidenceMiss
          ),
          attemptHistory: alreadyLogged
            ? prevHistory
            : [
                ...prevHistory,
                {
                  reviewedAt: ev.occurred_at,
                  accuracyPct: acc,
                  hadHighConfidenceMiss: Boolean(ev.had_high_confidence_miss),
                },
              ].slice(-20),
        };
      }
    }
  }

  return {
    ...deviceState,
    reviewLogs: mergedReviewLogs,
  };
}

/**
 * Builds Mika's single authoritative Unified Student Learning Profile.
 * Extends Wave 2 StudentKnowledgeProfile with longitudinal progress intelligence,
 * ranked strengths/weaknesses, misconception summary, and cache fingerprint.
 */
export function buildUnifiedLearningProfile(params: {
  studentId: string;
  firstName?: string;
  boardSlug?: string;
  classNumber: number;
  academicSession?: string;
  teachingLanguage?: LessonLanguage;
  timeZone?: string;
  dailyRevisionCap?: number;
  subjects: DashboardSubjectNode[];
  progress: StudentProgressRecord[];
  deviceState: StudentDeviceLearningState;
  learningEvents?: StudentLearningEvent[];
  weeklyTargetDays?: number;
  referenceDate?: Date;
}): UnifiedLearningProfile {
  const boardSlug = (params.boardSlug || "cbse").toLowerCase();
  const timeZone = normalizeStudentTimeZone(
    params.timeZone ?? params.deviceState.timeZone,
    DEFAULT_STUDENT_TIMEZONE
  );
  const dailyRevisionCap = Math.max(
    2,
    Math.min(8, Math.round(params.dailyRevisionCap ?? params.deviceState.dailyRevisionCap ?? 4))
  );
  const effectiveDeviceState = mergeCloudEventsIntoDeviceState(
    params.deviceState,
    params.learningEvents
  );

  const knowledge = buildStudentKnowledgeProfile({
    classNumber: params.classNumber,
    boardSlug,
    subjects: params.subjects,
    progress: params.progress,
    deviceState: effectiveDeviceState,
    referenceDate: params.referenceDate,
  });

  const intelligence = buildProgressIntelligence({
    classNumber: params.classNumber,
    subjects: params.subjects,
    progress: params.progress,
    knowledgeProfile: knowledge,
    deviceState: effectiveDeviceState,
    learningEvents: params.learningEvents,
    timeZone,
    weeklyTargetDays: params.weeklyTargetDays,
    referenceDate: params.referenceDate,
  });

  // Derive strictly evidence-backed Strengths (>= 80% accuracy or mastered)
  const strengths: StrengthWeaknessSignal[] = [];
  for (const subj of intelligence.subjectMastery) {
    if (
      subj.weightedAccuracyPct !== null &&
      subj.weightedAccuracyPct >= 80 &&
      subj.demonstratedOrMasteredTopics >= 1
    ) {
      strengths.push({
        id: `str-subj-${subj.subjectSlug}`,
        scope: "subject",
        label: subj.subjectName,
        subjectName: subj.subjectName,
        subjectSlug: subj.subjectSlug,
        accuracyPct: subj.weightedAccuracyPct,
        masteryPct: subj.masteryPct,
        evidenceText: `${subj.weightedAccuracyPct}% weighted accuracy across ${subj.demonstratedOrMasteredTopics} verified topic${subj.demonstratedOrMasteredTopics === 1 ? "" : "s"} (${subj.masteredTopics} mastered).`,
        href: `/boards/${boardSlug}/classes/${params.classNumber}/subjects/${subj.subjectSlug}`,
      });
    }
  }
  if (strengths.length < 3) {
    const strongTopics = [...knowledge.conceptsUnderstood]
      .filter((c) => c.accuracyPct !== null && c.accuracyPct >= 85)
      .sort(
        (a, b) =>
          (b.state === "mastered" ? 1 : 0) - (a.state === "mastered" ? 1 : 0) ||
          (b.accuracyPct ?? 0) - (a.accuracyPct ?? 0)
      );
    for (const c of strongTopics) {
      if (strengths.length >= 4) break;
      strengths.push({
        id: `str-top-${c.conceptKey}`,
        scope: "topic",
        label: c.topicName,
        subjectName: c.subjectName,
        subjectSlug: c.subjectSlug,
        accuracyPct: c.accuracyPct,
        evidenceText: c.evidenceSummary,
        href: c.href,
      });
    }
  }

  // Derive strictly evidence-backed Weaknesses (high-conf traps, < 70% accuracy, or weak subjects)
  const weaknesses: StrengthWeaknessSignal[] = [];
  const seenWeakIds = new Set<string>();
  const sortedStruggles = [...knowledge.conceptsNeedingWork].sort((a, b) => {
    const trapDiff =
      (b.hasUnresolvedHighConfidenceMiss ? 1 : 0) -
      (a.hasUnresolvedHighConfidenceMiss ? 1 : 0);
    if (trapDiff !== 0) return trapDiff;
    return (a.accuracyPct ?? 100) - (b.accuracyPct ?? 100);
  });

  for (const c of sortedStruggles) {
    if (weaknesses.length >= 4) break;
    seenWeakIds.add(c.conceptKey);
    weaknesses.push({
      id: `weak-top-${c.conceptKey}`,
      scope: "topic",
      label: c.topicName,
      subjectName: c.subjectName,
      subjectSlug: c.subjectSlug,
      accuracyPct: c.accuracyPct,
      evidenceText: c.evidenceSummary,
      href: c.href,
    });
  }
  for (const subj of intelligence.subjectMastery) {
    if (weaknesses.length >= 4) break;
    if (
      subj.weightedAccuracyPct !== null &&
      subj.weightedAccuracyPct < 70 &&
      !seenWeakIds.has(`subj:${subj.subjectSlug}`)
    ) {
      weaknesses.push({
        id: `weak-subj-${subj.subjectSlug}`,
        scope: "subject",
        label: subj.subjectName,
        subjectName: subj.subjectName,
        subjectSlug: subj.subjectSlug,
        accuracyPct: subj.weightedAccuracyPct,
        masteryPct: subj.masteryPct,
        evidenceText: `${subj.weightedAccuracyPct}% weighted accuracy with ${subj.needsSupportTopics} topic${subj.needsSupportTopics === 1 ? "" : "s"} needing reinforcement.`,
        href: `/boards/${boardSlug}/classes/${params.classNumber}/subjects/${subj.subjectSlug}`,
      });
    }
  }

  // Misconception summary
  const activeMistakes = effectiveDeviceState.mistakeBank ?? [];
  const recurringMap = new Map<
    string,
    { conceptKey: string; topicName: string; subjectName: string; misses: number }
  >();
  for (const m of activeMistakes) {
    const key = `${m.classNumber}:${m.subjectSlug.toLowerCase()}:${m.chapterSlug.toLowerCase()}:${m.topicSlug.toLowerCase()}`;
    const prev = recurringMap.get(key);
    if (prev) {
      prev.misses += m.timesMissed;
    } else {
      recurringMap.set(key, {
        conceptKey: key,
        topicName: m.topicName,
        subjectName: m.subjectName,
        misses: m.timesMissed,
      });
    }
  }

  const topRecurringTopics = Array.from(recurringMap.values())
    .sort((a, b) => b.misses - a.misses)
    .slice(0, 5);

  const fingerprintSeed = [
    params.classNumber,
    boardSlug,
    knowledge.totalStudiedTopics,
    knowledge.countsByState.mastered,
    knowledge.countsByState.demonstrated_understanding,
    knowledge.countsByState.completed_unverified,
    knowledge.overallAssessmentAccuracy ?? "na",
    knowledge.dueRevisions.length,
    activeMistakes.length,
    intelligence.consistency.currentStreakDays,
    intelligence.revisionEffectiveness.totalCompletedRevisions,
    strengths.map((s) => s.id).join(","),
    weaknesses.map((w) => w.id).join(","),
  ].join("|");

  return {
    studentId: params.studentId,
    firstName: (params.firstName ?? "").trim() || "Student",
    boardSlug,
    classNumber: params.classNumber,
    academicSession: params.academicSession || "2025-26",
    teachingLanguage: params.teachingLanguage ?? "English",
    timeZone,
    dailyRevisionCap,
    knowledge,
    intelligence,
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 4),
    misconceptionSummary: {
      active: activeMistakes,
      highConfidenceTrapCount: activeMistakes.filter(
        (m) => m.confidence === "confident"
      ).length,
      resolvedCount: intelligence.revisionEffectiveness.resolvedMistakesCount,
      topRecurringTopics,
    },
    profileFingerprint: fnv1aHex(fingerprintSeed),
  };
}
