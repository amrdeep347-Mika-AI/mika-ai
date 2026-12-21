import {
  computeBestLearningStreak,
  computeLearningStreak,
  type StudentProgressRecord,
} from "@/lib/db/progress";
import type { DashboardSubjectNode } from "@/lib/dashboard/analytics";
import {
  buildTopicCheckpointKey,
  type StudentDeviceLearningState,
} from "@/lib/dashboard/learningTracker";
import {
  addDaysToDateKey,
  DEFAULT_STUDENT_TIMEZONE,
  formatDateKeyWeekday,
  getRecentDateKeys,
  getStudentTodayKey,
  normalizeStudentTimeZone,
  toStudentDateKey,
} from "@/lib/time/studentCalendar";
import {
  computeWeightedAssessmentAccuracy,
  type ConceptKnowledgeEntry,
  type StudentKnowledgeProfile,
} from "./knowledgeProfile";
import type { StudentLearningEvent } from "./learningEvents";

export interface AssessmentHistoryPoint {
  id: string;
  conceptKey: string;
  topicName: string;
  subjectSlug: string;
  chapterSlug: string;
  accuracyPct: number;
  score: number | null;
  totalQuestions: number | null;
  source: "quiz_attempt" | "spaced_review" | "progress_record";
  hadHighConfidenceMiss: boolean;
  occurredAt: string;
  dateKey: string;
}

export interface TopicImprovementItem {
  conceptKey: string;
  topicName: string;
  subjectSlug: string;
  firstAccuracyPct: number;
  latestAccuracyPct: number;
  deltaPct: number;
  attemptsCount: number;
}

export interface ChapterMasteryRollup {
  chapterId: string;
  chapterSlug: string;
  chapterName: string;
  chapterNumber: number | null;
  subjectSlug: string;
  subjectName: string;
  totalTopics: number;
  completedTopics: number;
  demonstratedOrMasteredTopics: number;
  masteredTopics: number;
  needsSupportTopics: number;
  completionPct: number;
  masteryPct: number;
  weightedAccuracyPct: number | null;
}

export interface SubjectMasteryRollup {
  subjectId: string;
  subjectSlug: string;
  subjectName: string;
  totalChapters: number;
  completedChapters: number;
  masteredChapters: number;
  totalTopics: number;
  completedTopics: number;
  demonstratedOrMasteredTopics: number;
  masteredTopics: number;
  needsSupportTopics: number;
  completionPct: number;
  masteryPct: number;
  weightedAccuracyPct: number | null;
  dueRevisionsCount: number;
  studySeconds: number;
  trend: "improving" | "steady" | "declining" | "insufficient_data";
}

export interface DailyStudyTimePoint {
  dateKey: string;
  label: string;
  seconds: number;
  minutes: number;
}

export interface ProgressIntelligenceReport {
  timeZone: string;
  canonicalUniqueTopicsStudied: number;
  totalGradedAttempts: number;
  weightedOverallAccuracyPct: number | null;
  chapterMastery: ChapterMasteryRollup[];
  subjectMastery: SubjectMasteryRollup[];
  assessmentHistory: AssessmentHistoryPoint[];
  learningImprovement: {
    improvedTopics: TopicImprovementItem[];
    averageTopicGainPct: number | null;
    rolling14dAccuracyPct: number | null;
    prior14dAccuracyPct: number | null;
    rolling14dDeltaPct: number | null;
    hasEnoughData: boolean;
  };
  revisionEffectiveness: {
    totalCompletedRevisions: number;
    completedLast7Days: number;
    averagePreRevisionAccuracyPct: number | null;
    averagePostRevisionAccuracyPct: number | null;
    averageGainPct: number | null;
    resolvedMistakesCount: number;
    activeMistakesCount: number;
    trapResolutionRatePct: number | null;
  };
  studyTime: {
    totalSeconds: number;
    last7DaysSeconds: number;
    dailyLast7Days: DailyStudyTimePoint[];
    bySubjectSeconds: Record<string, number>;
  };
  consistency: {
    currentStreakDays: number;
    bestStreakDays: number;
    activeDaysLast7: number;
    activeDaysLast28: number;
    weeklyTargetDays: number;
    consistencyScorePct: number;
    activeDateKeysLast28: string[];
  };
  confidenceTrend: {
    totalCalibratedChecks: number;
    calibrationAccuracyPct: number | null;
    overconfidenceRatePct: number | null;
    underconfidenceRatePct: number | null;
    hasEnoughData: boolean;
  };
}

function norm(v: string | null | undefined): string {
  return (v ?? "").trim().toLowerCase();
}

export function countCanonicalUniqueTopics(
  progress: StudentProgressRecord[]
): number {
  const keys = new Set<string>();
  for (const row of progress) {
    const cls = norm(row.class_id) || "unknown-class";
    const subj = norm(row.subject_id) || "unknown-subject";
    const ch = norm(row.chapter_id) || "unknown-chapter";
    const top = norm(row.topic_id || row.lesson_title || row.id);
    keys.add(`${cls}:${subj}:${ch}:${top}`);
  }
  return keys.size;
}

export function buildProgressIntelligence(params: {
  classNumber: number;
  subjects: DashboardSubjectNode[];
  progress: StudentProgressRecord[];
  knowledgeProfile: StudentKnowledgeProfile;
  deviceState: StudentDeviceLearningState;
  learningEvents?: StudentLearningEvent[];
  timeZone?: string;
  weeklyTargetDays?: number;
  referenceDate?: Date;
}): ProgressIntelligenceReport {
  const tz = normalizeStudentTimeZone(
    params.timeZone ?? params.deviceState.timeZone,
    DEFAULT_STUDENT_TIMEZONE
  );
  const refDate = params.referenceDate ?? new Date();
  const todayKey = getStudentTodayKey(refDate, tz);
  const events = params.learningEvents ?? [];
  const weeklyTargetDays = Math.max(
    1,
    Math.min(7, Math.round(params.weeklyTargetDays ?? 5))
  );

  // Index all KnowledgeProfile entries by canonical conceptKey (O(N))
  const conceptEntryMap = new Map<string, ConceptKnowledgeEntry>();
  for (const entry of [
    ...params.knowledgeProfile.conceptsUnderstood,
    ...params.knowledgeProfile.conceptsNeedingWork,
    ...params.knowledgeProfile.attemptedInProgress,
  ]) {
    conceptEntryMap.set(entry.conceptKey, entry);
  }

  // Build topic name lookup for human-readable assessment history
  const topicMetaByKey = new Map<
    string,
    { topicName: string; subjectSlug: string; chapterSlug: string }
  >();
  for (const subj of params.subjects) {
    for (const ch of subj.chapters) {
      for (const top of ch.topics) {
        const key = buildTopicCheckpointKey({
          classNumber: params.classNumber,
          subjectSlug: subj.slug,
          chapterSlug: ch.slug,
          topicSlug: top.slug,
        });
        topicMetaByKey.set(key, {
          topicName: top.name,
          subjectSlug: subj.slug,
          chapterSlug: ch.slug,
        });
      }
    }
  }

  // 1. Assemble chronological graded assessment history from cloud events + local review logs + progress rows
  const historyBySignature = new Map<string, AssessmentHistoryPoint>();

  for (const ev of events) {
    if (ev.event_type !== "quiz_attempt" && ev.event_type !== "spaced_review") {
      continue;
    }
    const accuracy =
      typeof ev.accuracy_pct === "number"
        ? ev.accuracy_pct
        : ev.total_questions && ev.total_questions > 0
          ? Math.round(((ev.score ?? 0) / ev.total_questions) * 100)
          : null;
    if (accuracy === null) continue;
    const dateKey = toStudentDateKey(ev.occurred_at, tz) ?? todayKey;
    const meta = topicMetaByKey.get(ev.concept_key);
    const sig = `${ev.concept_key}|${ev.occurred_at}|${ev.event_type}|${accuracy}`;
    historyBySignature.set(sig, {
      id: ev.id || ev.client_event_id || sig,
      conceptKey: ev.concept_key,
      topicName: meta?.topicName ?? ev.topic_slug,
      subjectSlug: ev.subject_slug,
      chapterSlug: ev.chapter_slug,
      accuracyPct: accuracy,
      score: ev.score ?? null,
      totalQuestions: ev.total_questions ?? null,
      source: ev.event_type,
      hadHighConfidenceMiss: Boolean(ev.had_high_confidence_miss),
      occurredAt: ev.occurred_at,
      dateKey,
    });
  }

  // Local review log attempt histories (always available even before cloud migration)
  for (const [key, log] of Object.entries(params.deviceState.reviewLogs ?? {})) {
    const attempts = Array.isArray(log.attemptHistory) ? log.attemptHistory : [];
    const parts = key.split(":");
    const subjSlug = parts.length === 4 ? parts[1] : "general";
    const chSlug = parts.length === 4 ? parts[2] : "";
    const topSlug = parts.length === 4 ? parts[3] : key;
    const meta = topicMetaByKey.get(key);

    for (let i = 0; i < attempts.length; i++) {
      const att = attempts[i];
      const dateKey = toStudentDateKey(att.reviewedAt, tz) ?? todayKey;
      const source: AssessmentHistoryPoint["source"] =
        i === 0 ? "quiz_attempt" : "spaced_review";
      const sig = `${key}|${att.reviewedAt}|${att.accuracyPct}`;
      if (
        !Array.from(historyBySignature.keys()).some(
          (k) => k.startsWith(`${key}|${att.reviewedAt}|`)
        )
      ) {
        historyBySignature.set(sig, {
          id: `local-${sig}`,
          conceptKey: key,
          topicName: meta?.topicName ?? topSlug,
          subjectSlug: meta?.subjectSlug ?? subjSlug,
          chapterSlug: meta?.chapterSlug ?? chSlug,
          accuracyPct: att.accuracyPct,
          score: null,
          totalQuestions: null,
          source,
          hadHighConfidenceMiss: Boolean(att.hadHighConfidenceMiss),
          occurredAt: att.reviewedAt,
          dateKey,
        });
      }
    }
  }

  // Supplement with Supabase student_progress rows where no event exists yet for that topic
  const conceptsInHistory = new Set(
    Array.from(historyBySignature.values()).map((h) => h.conceptKey)
  );
  for (const row of params.progress) {
    if (!row.total_questions || row.total_questions <= 0) continue;
    const matchedSubj = params.subjects.find(
      (s) =>
        norm(s.name) === norm(row.subject_id) ||
        norm(s.slug) === norm(row.subject_id)
    );
    const matchedCh = matchedSubj?.chapters.find(
      (c) =>
        norm(c.name) === norm(row.chapter_id) ||
        norm(c.slug) === norm(row.chapter_id)
    );
    const matchedTop = matchedCh?.topics.find(
      (t) =>
        norm(t.slug) === norm(row.topic_id) ||
        norm(t.id) === norm(row.topic_id) ||
        norm(t.name) === norm(row.lesson_title)
    );
    const conceptKey =
      matchedSubj && matchedCh && matchedTop
        ? buildTopicCheckpointKey({
            classNumber: Number(row.class_id) || params.classNumber,
            subjectSlug: matchedSubj.slug,
            chapterSlug: matchedCh.slug,
            topicSlug: matchedTop.slug,
          })
        : `${Number(row.class_id) || params.classNumber}:${norm(row.subject_id) || "general"}:${norm(row.chapter_id) || "chapter"}:${norm(row.topic_id || row.lesson_title || row.id)}`;

    if (conceptsInHistory.has(conceptKey)) continue;
    const acc = Math.round(
      (Math.max(0, Number(row.score || 0)) / Number(row.total_questions)) * 100
    );
    const dateKey = toStudentDateKey(row.completed_at, tz) ?? todayKey;
    const sig = `prog|${row.id}`;
    historyBySignature.set(sig, {
      id: `prog-${row.id}`,
      conceptKey,
      topicName: matchedTop?.name ?? row.lesson_title,
      subjectSlug: matchedSubj?.slug ?? (norm(row.subject_id) || "general"),
      chapterSlug: matchedCh?.slug ?? (norm(row.chapter_id) || ""),
      accuracyPct: acc,
      score: Number(row.score || 0),
      totalQuestions: Number(row.total_questions),
      source: "progress_record",
      hadHighConfidenceMiss: false,
      occurredAt: row.completed_at,
      dateKey,
    });
  }

  const assessmentHistory = Array.from(historyBySignature.values()).sort(
    (a, b) => (Date.parse(a.occurredAt) || 0) - (Date.parse(b.occurredAt) || 0)
  );

  // 2. Learning Improvement Trajectory (per-topic first -> latest + rolling 14d vs prior 14d)
  const historyByConcept = new Map<string, AssessmentHistoryPoint[]>();
  for (const pt of assessmentHistory) {
    const list = historyByConcept.get(pt.conceptKey);
    if (list) list.push(pt);
    else historyByConcept.set(pt.conceptKey, [pt]);
  }

  const improvedTopics: TopicImprovementItem[] = [];
  for (const [conceptKey, pts] of historyByConcept.entries()) {
    if (pts.length < 2) continue;
    const first = pts[0];
    const latest = pts[pts.length - 1];
    improvedTopics.push({
      conceptKey,
      topicName: latest.topicName,
      subjectSlug: latest.subjectSlug,
      firstAccuracyPct: first.accuracyPct,
      latestAccuracyPct: latest.accuracyPct,
      deltaPct: latest.accuracyPct - first.accuracyPct,
      attemptsCount: pts.length,
    });
  }
  improvedTopics.sort((a, b) => b.deltaPct - a.deltaPct);

  const averageTopicGainPct =
    improvedTopics.length > 0
      ? Math.round(
          improvedTopics.reduce((s, item) => s + item.deltaPct, 0) /
            improvedTopics.length
        )
      : null;

  const recent14Start = addDaysToDateKey(todayKey, -13);
  const prior14Start = addDaysToDateKey(todayKey, -27);
  const prior14End = addDaysToDateKey(todayKey, -14);

  const recent14Pts = assessmentHistory.filter(
    (pt) => pt.dateKey >= recent14Start && pt.dateKey <= todayKey
  );
  const prior14Pts = assessmentHistory.filter(
    (pt) => pt.dateKey >= prior14Start && pt.dateKey <= prior14End
  );

  function weightedOrMeanAccuracy(pts: AssessmentHistoryPoint[]): number | null {
    if (pts.length === 0) return null;
    let scoreSum = 0;
    let qSum = 0;
    for (const p of pts) {
      if (p.totalQuestions && p.totalQuestions > 0 && p.score !== null) {
        scoreSum += p.score;
        qSum += p.totalQuestions;
      }
    }
    if (qSum > 0 && pts.every((p) => p.totalQuestions && p.totalQuestions > 0)) {
      return Math.round((scoreSum / qSum) * 100);
    }
    const avgAll =
      pts.reduce((s, p) => s + p.accuracyPct, 0) / pts.length;
    return Math.round(avgAll);
  }

  const rolling14dAccuracyPct =
    recent14Pts.length >= 2 ? weightedOrMeanAccuracy(recent14Pts) : null;
  const prior14dAccuracyPct =
    prior14Pts.length >= 2 ? weightedOrMeanAccuracy(prior14Pts) : null;
  const rolling14dDeltaPct =
    rolling14dAccuracyPct !== null && prior14dAccuracyPct !== null
      ? rolling14dAccuracyPct - prior14dAccuracyPct
      : null;

  // 3. Revision Effectiveness (pre vs post revision accuracy gain + trap resolution rate)
  const last7Start = addDaysToDateKey(todayKey, -6);
  const revisionPairs: Array<{ pre: number; post: number; dateKey: string }> = [];
  for (const pts of historyByConcept.values()) {
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].source === "spaced_review") {
        revisionPairs.push({
          pre: pts[i - 1].accuracyPct,
          post: pts[i].accuracyPct,
          dateKey: pts[i].dateKey,
        });
      }
    }
  }
  const completedRevisionsLast7 = revisionPairs.filter(
    (p) => p.dateKey >= last7Start && p.dateKey <= todayKey
  ).length;
  const avgPre =
    revisionPairs.length > 0
      ? Math.round(
          revisionPairs.reduce((s, p) => s + p.pre, 0) / revisionPairs.length
        )
      : null;
  const avgPost =
    revisionPairs.length > 0
      ? Math.round(
          revisionPairs.reduce((s, p) => s + p.post, 0) / revisionPairs.length
        )
      : null;

  const resolvedMistakesCount = events.filter(
    (e) => e.event_type === "mistake_resolved"
  ).length;
  const activeMistakesCount = (params.deviceState.mistakeBank ?? []).length;
  const totalTrackedMistakes = resolvedMistakesCount + activeMistakesCount;
  const trapResolutionRatePct =
    totalTrackedMistakes > 0
      ? Math.round((resolvedMistakesCount / totalTrackedMistakes) * 100)
      : null;

  // 4. Study Time Intelligence (merging device buckets + cloud study_session events)
  const daySecondsMap = new Map<string, number>();
  for (const [k, secs] of Object.entries(params.deviceState.studySecondsByDay ?? {})) {
    if (Number.isFinite(secs) && secs > 0) {
      daySecondsMap.set(k, (daySecondsMap.get(k) ?? 0) + Math.round(secs));
    }
  }
  const subjectSecondsMap: Record<string, number> = {};
  for (const [subj, secs] of Object.entries(
    params.deviceState.studySecondsBySubject ?? {}
  )) {
    if (Number.isFinite(secs) && secs > 0) {
      subjectSecondsMap[subj.toLowerCase()] = Math.round(secs);
    }
  }
  let cloudStudyTotal = 0;
  for (const ev of events) {
    if (ev.event_type !== "study_session" || !ev.duration_seconds) continue;
    const secs = Math.max(0, Math.round(ev.duration_seconds));
    cloudStudyTotal += secs;
    const dk = toStudentDateKey(ev.occurred_at, tz) ?? todayKey;
    // Prefer max between local bucket and summed cloud sessions to avoid double counting
    daySecondsMap.set(dk, Math.max(daySecondsMap.get(dk) ?? 0, secs));
    const sk = ev.subject_slug.toLowerCase();
    subjectSecondsMap[sk] = Math.max(subjectSecondsMap[sk] ?? 0, secs);
  }

  const last7Keys = getRecentDateKeys(7, refDate, tz);
  const dailyLast7Days: DailyStudyTimePoint[] = last7Keys.map((dk) => {
    const seconds = daySecondsMap.get(dk) ?? 0;
    return {
      dateKey: dk,
      label: formatDateKeyWeekday(dk),
      seconds,
      minutes: Math.round(seconds / 60),
    };
  });
  const last7DaysSeconds = dailyLast7Days.reduce((s, d) => s + d.seconds, 0);
  const totalStudySeconds = Math.max(
    params.deviceState.totalStudySeconds ?? 0,
    cloudStudyTotal,
    last7DaysSeconds
  );

  // 5. Chapter & Subject Mastery Rollups (Completion % vs Mastery %)
  const dueBySubject = new Map<string, number>();
  for (const rev of params.knowledgeProfile.dueRevisions) {
    const key = norm(rev.subjectName);
    dueBySubject.set(key, (dueBySubject.get(key) ?? 0) + 1);
  }

  const chapterMastery: ChapterMasteryRollup[] = [];
  const subjectMastery: SubjectMasteryRollup[] = [];

  for (const subj of params.subjects) {
    let subjTotalTopics = 0;
    let subjCompleted = 0;
    let subjDemoOrMastered = 0;
    let subjMastered = 0;
    let subjNeedsSupport = 0;
    let subjCompletedChapters = 0;
    let subjMasteredChapters = 0;
    const subjAccuracies: number[] = [];

    for (const ch of subj.chapters) {
      let chCompleted = 0;
      let chDemoOrMastered = 0;
      let chMastered = 0;
      let chNeedsSupport = 0;
      const chAccuracies: number[] = [];

      for (const top of ch.topics) {
        subjTotalTopics += 1;
        const cKey = buildTopicCheckpointKey({
          classNumber: params.classNumber,
          subjectSlug: subj.slug,
          chapterSlug: ch.slug,
          topicSlug: top.slug,
        });
        const entry = conceptEntryMap.get(cKey);
        if (!entry) continue;

        if (entry.state !== "attempted") {
          chCompleted += 1;
          subjCompleted += 1;
        }
        if (entry.state === "mastered") {
          chMastered += 1;
          chDemoOrMastered += 1;
          subjMastered += 1;
          subjDemoOrMastered += 1;
        } else if (entry.state === "demonstrated_understanding") {
          chDemoOrMastered += 1;
          subjDemoOrMastered += 1;
        } else if (entry.state === "completed_unverified") {
          chNeedsSupport += 1;
          subjNeedsSupport += 1;
        }

        if (entry.accuracyPct !== null) {
          chAccuracies.push(entry.accuracyPct);
          subjAccuracies.push(entry.accuracyPct);
        }
      }

      const chTotal = ch.topics.length;
      if (chTotal > 0 && chCompleted === chTotal) subjCompletedChapters += 1;
      if (chTotal > 0 && chMastered === chTotal) subjMasteredChapters += 1;

      chapterMastery.push({
        chapterId: ch.id,
        chapterSlug: ch.slug,
        chapterName: ch.name,
        chapterNumber: ch.chapterNumber,
        subjectSlug: subj.slug,
        subjectName: subj.name,
        totalTopics: chTotal,
        completedTopics: chCompleted,
        demonstratedOrMasteredTopics: chDemoOrMastered,
        masteredTopics: chMastered,
        needsSupportTopics: chNeedsSupport,
        completionPct: chTotal > 0 ? Math.round((chCompleted / chTotal) * 100) : 0,
        masteryPct: chTotal > 0 ? Math.round((chMastered / chTotal) * 100) : 0,
        weightedAccuracyPct:
          chAccuracies.length > 0
            ? Math.round(
                chAccuracies.reduce((s, a) => s + a, 0) / chAccuracies.length
              )
            : null,
      });
    }

    // Subject-specific weighted accuracy via canonical student_progress rows
    const subjProgressRows = params.progress.filter((r) => {
      const rc = norm(r.class_id);
      const rs = norm(r.subject_id);
      return (
        (!rc || rc === String(params.classNumber)) &&
        (rs === norm(subj.name) || rs === norm(subj.slug))
      );
    });
    const weightedSubjAcc = computeWeightedAssessmentAccuracy(subjProgressRows);

    // Determine subject trend from topic improvement items in this subject
    const subjImprovements = improvedTopics.filter(
      (item) => norm(item.subjectSlug) === norm(subj.slug)
    );
    let trend: SubjectMasteryRollup["trend"] = "insufficient_data";
    if (subjImprovements.length > 0) {
      const avgDelta =
        subjImprovements.reduce((s, i) => s + i.deltaPct, 0) /
        subjImprovements.length;
      trend =
        avgDelta >= 5 ? "improving" : avgDelta <= -5 ? "declining" : "steady";
    }

    subjectMastery.push({
      subjectId: subj.id,
      subjectSlug: subj.slug,
      subjectName: subj.name,
      totalChapters: subj.chapters.length,
      completedChapters: subjCompletedChapters,
      masteredChapters: subjMasteredChapters,
      totalTopics: subjTotalTopics,
      completedTopics: subjCompleted,
      demonstratedOrMasteredTopics: subjDemoOrMastered,
      masteredTopics: subjMastered,
      needsSupportTopics: subjNeedsSupport,
      completionPct:
        subjTotalTopics > 0
          ? Math.round((subjCompleted / subjTotalTopics) * 100)
          : 0,
      masteryPct:
        subjTotalTopics > 0
          ? Math.round((subjMastered / subjTotalTopics) * 100)
          : 0,
      weightedAccuracyPct:
        weightedSubjAcc ??
        (subjAccuracies.length > 0
          ? Math.round(
              subjAccuracies.reduce((s, a) => s + a, 0) / subjAccuracies.length
            )
          : null),
      dueRevisionsCount:
        (dueBySubject.get(norm(subj.name)) ?? 0) +
        (norm(subj.name) !== norm(subj.slug)
          ? dueBySubject.get(norm(subj.slug)) ?? 0
          : 0),
      studySeconds: subjectSecondsMap[norm(subj.slug)] ?? 0,
      trend,
    });
  }

  // 6. Consistency Metrics (Timezone-aware!)
  const activeDaySet = new Set<string>();
  const pseudoRecordsForStreak: StudentProgressRecord[] = [...params.progress];
  for (const r of params.progress) {
    const dk = toStudentDateKey(r.completed_at, tz);
    if (dk) activeDaySet.add(dk);
  }
  for (const ev of events) {
    if (
      ev.event_type === "quiz_attempt" ||
      ev.event_type === "spaced_review" ||
      ev.event_type === "study_session"
    ) {
      const dk = toStudentDateKey(ev.occurred_at, tz);
      if (dk) {
        activeDaySet.add(dk);
        pseudoRecordsForStreak.push({
          id: `ev-${dk}`,
          lesson_title: ev.topic_slug,
          score: 0,
          total_questions: 0,
          xp: 0,
          coins: 0,
          completed_at: ev.occurred_at,
        });
      }
    }
  }

  const last28Keys = getRecentDateKeys(28, refDate, tz);
  const last14Keys = getRecentDateKeys(14, refDate, tz);
  const activeDateKeysLast28 = last28Keys.filter((k) => activeDaySet.has(k));
  const activeDaysLast7 = last7Keys.filter((k) => activeDaySet.has(k)).length;
  const activeDaysLast14 = last14Keys.filter((k) => activeDaySet.has(k)).length;
  const targetDays14 = Math.max(2, weeklyTargetDays * 2);
  const consistencyScorePct = Math.min(
    100,
    Math.round((activeDaysLast14 / targetDays14) * 100)
  );

  const currentStreakDays = computeLearningStreak(
    pseudoRecordsForStreak,
    refDate,
    tz
  );
  const bestStreakDays = computeBestLearningStreak(pseudoRecordsForStreak, tz);

  // 7. Confidence Calibration Trends
  const cal = params.knowledgeProfile.confidenceCalibration;
  const totalCal = params.knowledgeProfile.totalCalibratedChecks;
  const confidentTotal = cal.confidentCorrect + cal.confidentWrong;
  const unsureTotal = cal.unsureCorrect + cal.unsureWrong;
  const alignedCount = cal.confidentCorrect + cal.unsureWrong + cal.somewhatCorrect;

  return {
    timeZone: tz,
    canonicalUniqueTopicsStudied: countCanonicalUniqueTopics(params.progress),
    totalGradedAttempts: assessmentHistory.length,
    weightedOverallAccuracyPct: params.knowledgeProfile.overallAssessmentAccuracy,
    chapterMastery,
    subjectMastery,
    assessmentHistory,
    learningImprovement: {
      improvedTopics,
      averageTopicGainPct,
      rolling14dAccuracyPct,
      prior14dAccuracyPct,
      rolling14dDeltaPct,
      hasEnoughData: improvedTopics.length > 0 || rolling14dDeltaPct !== null,
    },
    revisionEffectiveness: {
      totalCompletedRevisions: revisionPairs.length,
      completedLast7Days: completedRevisionsLast7,
      averagePreRevisionAccuracyPct: avgPre,
      averagePostRevisionAccuracyPct: avgPost,
      averageGainPct:
        avgPre !== null && avgPost !== null ? avgPost - avgPre : null,
      resolvedMistakesCount,
      activeMistakesCount,
      trapResolutionRatePct,
    },
    studyTime: {
      totalSeconds: totalStudySeconds,
      last7DaysSeconds,
      dailyLast7Days,
      bySubjectSeconds: subjectSecondsMap,
    },
    consistency: {
      currentStreakDays,
      bestStreakDays,
      activeDaysLast7,
      activeDaysLast28: activeDateKeysLast28.length,
      weeklyTargetDays,
      consistencyScorePct,
      activeDateKeysLast28,
    },
    confidenceTrend: {
      totalCalibratedChecks: totalCal,
      calibrationAccuracyPct:
        totalCal >= 3 ? Math.round((alignedCount / totalCal) * 100) : null,
      overconfidenceRatePct:
        confidentTotal >= 2
          ? Math.round((cal.confidentWrong / confidentTotal) * 100)
          : null,
      underconfidenceRatePct:
        unsureTotal >= 2
          ? Math.round((cal.unsureCorrect / unsureTotal) * 100)
          : null,
      hasEnoughData: totalCal >= 3,
    },
  };
}
