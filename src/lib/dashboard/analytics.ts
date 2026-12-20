import type {
  StudentAchievement,
  StudentProgressRecord,
} from "@/lib/db/progress";
import type {
  ActiveLessonCheckpoint,
  StudentDeviceLearningState,
} from "./learningTracker";

export interface DashboardTopicNode {
  id: string;
  name: string;
  slug: string;
  nameHi?: string | null;
  topicOrder: number;
  difficulty?: string | null;
}

export interface DashboardChapterNode {
  id: string;
  chapterNumber: number | null;
  name: string;
  slug: string;
  nameHi?: string | null;
  description?: string | null;
  topics: DashboardTopicNode[];
}

export interface DashboardSubjectNode {
  id: string;
  name: string;
  slug: string;
  nameHi?: string | null;
  subjectCode?: string | null;
  category?: string | null;
  streams?: string[];
  chapters: DashboardChapterNode[];
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  lessonsCount: number;
  xp: number;
}

export interface MonthlyWeekBucket {
  label: string;
  rangeLabel: string;
  lessonsCount: number;
  xp: number;
}

export interface SubjectPerformanceItem {
  subjectId: string;
  subjectName: string;
  subjectSlug: string;
  nameHi?: string | null;
  subjectCode?: string | null;
  category?: string | null;
  totalChapters: number;
  completedChapters: number;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  completionPct: number;
  quizAttempts: number;
  averageAccuracy: number | null;
  totalXp: number;
  weakTopics: Array<{
    topicTitle: string;
    chapterName: string;
    accuracyPct: number;
    href: string;
  }>;
  nextTopic: {
    topicId: string;
    topicName: string;
    topicSlug: string;
    chapterName: string;
    chapterSlug: string;
    href: string;
  } | null;
}

export interface ContinueLearningTarget {
  source: "in-progress" | "last-completed-next" | "curriculum-start";
  classNumber: number;
  boardSlug: string;
  subjectName: string;
  subjectSlug: string;
  chapterName: string;
  chapterSlug: string;
  topicName: string;
  topicSlug: string;
  stepIndex: number | null;
  totalSteps: number | null;
  progressPct: number;
  lastActivityAt: string | null;
  lastCompletedTitle: string | null;
  href: string;
}

export interface MikaRecommendation {
  id: string;
  kind:
    | "resume_lesson"
    | "revise_weak_topic"
    | "start_subject"
    | "next_chapter_topic"
    | "spaced_revision"
    | "first_lesson";
  title: string;
  reason: string;
  tag: string;
  ctaLabel: string;
  href: string;
}

export interface DashboardNotificationItem {
  id: string;
  kind: "reminder" | "achievement" | "revision" | "curriculum";
  title: string;
  detail: string;
  href?: string;
}

export interface RecentActivityItem {
  id: string;
  kind: "lesson_completed" | "topic_in_progress" | "achievement_unlocked";
  title: string;
  subtitle: string;
  timestamp: string | null;
  badgeText?: string;
  href?: string;
}

function normKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function toUtcDateKey(isoString: string | null | undefined): string | null {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * Resolves a matching student_progress record for a curriculum topic node,
 * safely respecting class_id, subject_id, chapter_id, topic_id, and lesson_title.
 */
export function findProgressForCurriculumTopic(
  records: StudentProgressRecord[],
  params: {
    classNumber: number;
    subjectName: string;
    subjectSlug: string;
    chapterName: string;
    chapterSlug: string;
    topicId: string;
    topicSlug: string;
    topicName: string;
  }
): StudentProgressRecord | null {
  const cStr = String(params.classNumber);
  const tSlug = normKey(params.topicSlug);
  const tId = normKey(params.topicId);
  const tName = normKey(params.topicName);
  const sName = normKey(params.subjectName);
  const sSlug = normKey(params.subjectSlug);
  const chName = normKey(params.chapterName);
  const chSlug = normKey(params.chapterSlug);

  let bestMatch: StudentProgressRecord | null = null;
  let bestMs = -Infinity;

  for (const row of records) {
    const rClass = normKey(row.class_id);
    if (rClass && rClass !== cStr) continue;

    const rSubj = normKey(row.subject_id);
    if (rSubj && rSubj !== sName && rSubj !== sSlug) continue;

    const rChap = normKey(row.chapter_id);
    if (rChap && rChap !== chName && rChap !== chSlug) continue;

    const rTopic = normKey(row.topic_id);
    const rTitle = normKey(row.lesson_title);

    const matched =
      (Boolean(rTopic) && (rTopic === tSlug || rTopic === tId)) ||
      (Boolean(rTitle) && rTitle === tName);
    if (!matched) continue;

    const candidateMs = Date.parse(row.completed_at ?? "") || 0;
    if (!bestMatch || candidateMs >= bestMs) {
      bestMatch = row;
      bestMs = candidateMs;
    }
  }

  return bestMatch;
}

export function buildClassroomTopicHref(params: {
  boardSlug?: string;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug?: string;
  resumeStep?: number | null;
  tab?: "practice" | "quiz";
}): string {
  const board = params.boardSlug || "cbse";
  const base = `/boards/${board}/classes/${params.classNumber}/subjects/${params.subjectSlug}/chapters/${params.chapterSlug}`;
  const qs = new URLSearchParams();
  if (params.topicSlug) qs.set("topic", params.topicSlug);
  if (typeof params.resumeStep === "number" && params.resumeStep >= 0) {
    qs.set("resumeStep", String(params.resumeStep));
  }
  if (params.tab) qs.set("tab", params.tab);
  const query = qs.toString();
  return query ? `${base}?${query}` : base;
}

export function buildWeeklyActivity(
  records: StudentProgressRecord[],
  referenceDate: Date = new Date()
): DailyActivityPoint[] {
  const dayBuckets = new Map<string, { count: number; xp: number }>();
  for (const r of records) {
    const k = toUtcDateKey(r.completed_at);
    if (!k) continue;
    const prev = dayBuckets.get(k) ?? { count: 0, xp: 0 };
    prev.count += 1;
    prev.xp += Number(r.xp || 0);
    dayBuckets.set(k, prev);
  }

  const out: DailyActivityPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(
      Date.UTC(
        referenceDate.getUTCFullYear(),
        referenceDate.getUTCMonth(),
        referenceDate.getUTCDate() - offset
      )
    );
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
    const entry = dayBuckets.get(key) ?? { count: 0, xp: 0 };
    out.push({
      dateKey: key,
      label,
      lessonsCount: entry.count,
      xp: entry.xp,
    });
  }
  return out;
}

export function buildMonthlyActivity(
  records: StudentProgressRecord[],
  referenceDate: Date = new Date()
): {
  calendarDays: DailyActivityPoint[];
  weeklyBuckets: MonthlyWeekBucket[];
} {
  const dayBuckets = new Map<string, { count: number; xp: number }>();
  for (const r of records) {
    const k = toUtcDateKey(r.completed_at);
    if (!k) continue;
    const prev = dayBuckets.get(k) ?? { count: 0, xp: 0 };
    prev.count += 1;
    prev.xp += Number(r.xp || 0);
    dayBuckets.set(k, prev);
  }

  const calendarDays: DailyActivityPoint[] = [];
  for (let offset = 27; offset >= 0; offset--) {
    const d = new Date(
      Date.UTC(
        referenceDate.getUTCFullYear(),
        referenceDate.getUTCMonth(),
        referenceDate.getUTCDate() - offset
      )
    );
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const entry = dayBuckets.get(key) ?? { count: 0, xp: 0 };
    calendarDays.push({
      dateKey: key,
      label,
      lessonsCount: entry.count,
      xp: entry.xp,
    });
  }

  const weeklyBuckets: MonthlyWeekBucket[] = [];
  for (let w = 0; w < 4; w++) {
    const slice = calendarDays.slice(w * 7, w * 7 + 7);
    const lessonsCount = slice.reduce((s, d) => s + d.lessonsCount, 0);
    const xp = slice.reduce((s, d) => s + d.xp, 0);
    weeklyBuckets.push({
      label: `Wk ${w + 1}`,
      rangeLabel:
        slice.length > 0 ? `${slice[0].label}–${slice[slice.length - 1].label}` : "",
      lessonsCount,
      xp,
    });
  }

  return { calendarDays, weeklyBuckets };
}

export function buildSubjectAnalytics(params: {
  classNumber: number;
  boardSlug?: string;
  subjects: DashboardSubjectNode[];
  progress: StudentProgressRecord[];
  inProgressByTopic: Record<string, ActiveLessonCheckpoint>;
}): {
  subjectsPerformance: SubjectPerformanceItem[];
  totalChaptersCount: number;
  completedChaptersCount: number;
  totalTopicsCount: number;
  completedTopicsCount: number;
} {
  const boardSlug = params.boardSlug || "cbse";
  const inProgressEntries = Object.values(params.inProgressByTopic);
  let totalChaptersCount = 0;
  let completedChaptersCount = 0;
  let totalTopicsCount = 0;
  let completedTopicsCount = 0;

  const subjectsPerformance: SubjectPerformanceItem[] = params.subjects.map((subj) => {
    let subjTotalTopics = 0;
    let subjCompletedTopics = 0;
    let subjInProgress = 0;
    let subjCompletedChapters = 0;
    let subjGradedAttempts = 0;
    let subjWeightedScore = 0;
    let subjWeightedQuestions = 0;
    let subjTotalXp = 0;
    const weakTopics: SubjectPerformanceItem["weakTopics"] = [];
    let nextTopic: SubjectPerformanceItem["nextTopic"] = null;

    for (const ch of subj.chapters) {
      let chCompleted = 0;
      for (const top of ch.topics) {
        subjTotalTopics += 1;
        const matched = findProgressForCurriculumTopic(params.progress, {
          classNumber: params.classNumber,
          subjectName: subj.name,
          subjectSlug: subj.slug,
          chapterName: ch.name,
          chapterSlug: ch.slug,
          topicId: top.id,
          topicSlug: top.slug,
          topicName: top.name,
        });

        if (matched) {
          chCompleted += 1;
          subjCompletedTopics += 1;
          subjTotalXp += Number(matched.xp || 0);
          if (matched.total_questions > 0) {
            const q = Number(matched.total_questions);
            const s = Math.max(0, Math.min(q, Number(matched.score || 0)));
            const pct = Math.round((s / q) * 100);
            subjGradedAttempts += 1;
            subjWeightedScore += s;
            subjWeightedQuestions += q;
            if (pct < 70) {
              weakTopics.push({
                topicTitle: top.name,
                chapterName: ch.name,
                accuracyPct: pct,
                href: buildClassroomTopicHref({
                  boardSlug,
                  classNumber: params.classNumber,
                  subjectSlug: subj.slug,
                  chapterSlug: ch.slug,
                  topicSlug: top.slug,
                }),
              });
            }
          }
        } else {
          const isInProgress = inProgressEntries.some(
            (cp) =>
              cp.classNumber === params.classNumber &&
              normKey(cp.subjectSlug) === normKey(subj.slug) &&
              normKey(cp.chapterSlug) === normKey(ch.slug) &&
              normKey(cp.topicSlug) === normKey(top.slug)
          );
          if (isInProgress) {
            subjInProgress += 1;
          }
          if (!nextTopic) {
            nextTopic = {
              topicId: top.id,
              topicName: top.name,
              topicSlug: top.slug,
              chapterName: ch.name,
              chapterSlug: ch.slug,
              href: buildClassroomTopicHref({
                boardSlug,
                classNumber: params.classNumber,
                subjectSlug: subj.slug,
                chapterSlug: ch.slug,
                topicSlug: top.slug,
              }),
            };
          }
        }
      }

      if (ch.topics.length > 0 && chCompleted === ch.topics.length) {
        subjCompletedChapters += 1;
      }
    }

    // Fallback progress match when student completed rows match subject name even if topic isn't in current chapter snapshot
    const unmatchedSubjRows = params.progress.filter((r) => {
      const s = normKey(r.subject_id);
      const rc = normKey(r.class_id);
      return (
        (s === normKey(subj.name) || s === normKey(subj.slug)) &&
        (!rc || rc === String(params.classNumber))
      );
    });
    const unmatchedGraded = unmatchedSubjRows.filter((r) => r.total_questions > 0);
    const unmatchedLatestByTopic = new Map<string, StudentProgressRecord>();
    for (const r of unmatchedGraded) {
      const tKey = normKey(r.topic_id || r.lesson_title || r.id);
      const prev = unmatchedLatestByTopic.get(tKey);
      if (
        !prev ||
        (Date.parse(r.completed_at ?? "") || 0) >= (Date.parse(prev.completed_at ?? "") || 0)
      ) {
        unmatchedLatestByTopic.set(tKey, r);
      }
    }
    let unmatchedScore = 0;
    let unmatchedQuestions = 0;
    for (const r of unmatchedLatestByTopic.values()) {
      const q = Math.max(0, Number(r.total_questions || 0));
      const s = Math.max(0, Math.min(q, Number(r.score || 0)));
      unmatchedScore += s;
      unmatchedQuestions += q;
    }

    const effectiveAttempts =
      subjGradedAttempts > 0 ? subjGradedAttempts : unmatchedLatestByTopic.size;
    const effectiveAvg =
      subjWeightedQuestions > 0
        ? Math.round((subjWeightedScore / subjWeightedQuestions) * 100)
        : unmatchedQuestions > 0
          ? Math.round((unmatchedScore / unmatchedQuestions) * 100)
          : null;

    totalChaptersCount += subj.chapters.length;
    completedChaptersCount += subjCompletedChapters;
    totalTopicsCount += subjTotalTopics;
    completedTopicsCount += subjCompletedTopics;

    return {
      subjectId: subj.id,
      subjectName: subj.name,
      subjectSlug: subj.slug,
      nameHi: subj.nameHi,
      subjectCode: subj.subjectCode,
      category: subj.category,
      totalChapters: subj.chapters.length,
      completedChapters: subjCompletedChapters,
      totalTopics: subjTotalTopics,
      completedTopics: subjCompletedTopics,
      inProgressTopics: subjInProgress,
      completionPct:
        subjTotalTopics > 0
          ? Math.round((subjCompletedTopics / subjTotalTopics) * 100)
          : 0,
      quizAttempts: effectiveAttempts,
      averageAccuracy: effectiveAvg,
      totalXp:
        subjTotalXp > 0
          ? subjTotalXp
          : unmatchedSubjRows.reduce((s, r) => s + Number(r.xp || 0), 0),
      weakTopics,
      nextTopic,
    };
  });

  return {
    subjectsPerformance,
    totalChaptersCount,
    completedChaptersCount,
    totalTopicsCount,
    completedTopicsCount,
  };
}

export function resolveContinueLearningTarget(params: {
  classNumber: number;
  boardSlug?: string;
  subjects: DashboardSubjectNode[];
  progress: StudentProgressRecord[];
  deviceState: StudentDeviceLearningState;
}): ContinueLearningTarget | null {
  const boardSlug = params.boardSlug || "cbse";
  const lastCp = params.deviceState.lastSession;

  // 1. Exact in-progress session checkpoint if still uncompleted
  if (lastCp) {
    const alreadyCompleted = params.progress.some(
      (r) =>
        normKey(r.topic_id) === normKey(lastCp.topicSlug) ||
        normKey(r.lesson_title) === normKey(lastCp.topicName)
    );
    if (!alreadyCompleted) {
      const total = Math.max(1, lastCp.totalSteps || 6);
      const stepNum = Math.min(total - 1, Math.max(0, lastCp.stepIndex));
      return {
        source: "in-progress",
        classNumber: lastCp.classNumber,
        boardSlug: lastCp.boardSlug || boardSlug,
        subjectName: lastCp.subjectName,
        subjectSlug: lastCp.subjectSlug,
        chapterName: lastCp.chapterName,
        chapterSlug: lastCp.chapterSlug,
        topicName: lastCp.topicName,
        topicSlug: lastCp.topicSlug,
        stepIndex: stepNum,
        totalSteps: total,
        progressPct: Math.min(95, Math.round(((stepNum + 1) / total) * 100)),
        lastActivityAt: lastCp.updatedAt,
        lastCompletedTitle: params.progress[0]?.lesson_title ?? null,
        href: buildClassroomTopicHref({
          boardSlug: lastCp.boardSlug || boardSlug,
          classNumber: lastCp.classNumber,
          subjectSlug: lastCp.subjectSlug,
          chapterSlug: lastCp.chapterSlug,
          topicSlug: lastCp.topicSlug,
          resumeStep: stepNum,
        }),
      };
    }
  }

  // 2. Next uncompleted topic from student's most recent completed lesson's subject
  if (params.progress.length > 0) {
    const latest = params.progress[0];
    const matchedSubj = params.subjects.find(
      (s) =>
        normKey(s.name) === normKey(latest.subject_id) ||
        normKey(s.slug) === normKey(latest.subject_id)
    );
    const searchSubjs = matchedSubj
      ? [matchedSubj, ...params.subjects.filter((s) => s.id !== matchedSubj.id)]
      : params.subjects;

    for (const subj of searchSubjs) {
      for (const ch of subj.chapters) {
        for (const top of ch.topics) {
          const done = findProgressForCurriculumTopic(params.progress, {
            classNumber: params.classNumber,
            subjectName: subj.name,
            subjectSlug: subj.slug,
            chapterName: ch.name,
            chapterSlug: ch.slug,
            topicId: top.id,
            topicSlug: top.slug,
            topicName: top.name,
          });
          if (!done) {
            return {
              source: "last-completed-next",
              classNumber: params.classNumber,
              boardSlug,
              subjectName: subj.name,
              subjectSlug: subj.slug,
              chapterName: ch.name,
              chapterSlug: ch.slug,
              topicName: top.name,
              topicSlug: top.slug,
              stepIndex: null,
              totalSteps: null,
              progressPct: 0,
              lastActivityAt: latest.completed_at,
              lastCompletedTitle: latest.lesson_title,
              href: buildClassroomTopicHref({
                boardSlug,
                classNumber: params.classNumber,
                subjectSlug: subj.slug,
                chapterSlug: ch.slug,
                topicSlug: top.slug,
              }),
            };
          }
        }
      }
    }
  }

  // 3. Starting topic from enrolled NCERT curriculum
  for (const subj of params.subjects) {
    for (const ch of subj.chapters) {
      if (ch.topics.length > 0) {
        const firstTopic = ch.topics[0];
        return {
          source: "curriculum-start",
          classNumber: params.classNumber,
          boardSlug,
          subjectName: subj.name,
          subjectSlug: subj.slug,
          chapterName: ch.name,
          chapterSlug: ch.slug,
          topicName: firstTopic.name,
          topicSlug: firstTopic.slug,
          stepIndex: null,
          totalSteps: null,
          progressPct: 0,
          lastActivityAt: null,
          lastCompletedTitle: null,
          href: buildClassroomTopicHref({
            boardSlug,
            classNumber: params.classNumber,
            subjectSlug: subj.slug,
            chapterSlug: ch.slug,
            topicSlug: firstTopic.slug,
          }),
        };
      }
    }
  }

  return null;
}

export function buildMikaRecommendations(params: {
  classNumber: number;
  boardSlug?: string;
  subjectsPerformance: SubjectPerformanceItem[];
  progress: StudentProgressRecord[];
  continueTarget: ContinueLearningTarget | null;
  referenceDate?: Date;
}): MikaRecommendation[] {
  const recs: MikaRecommendation[] = [];
  const boardSlug = params.boardSlug || "cbse";
  const now = params.referenceDate ?? new Date();

  if (params.continueTarget?.source === "in-progress") {
    const ct = params.continueTarget;
    recs.push({
      id: "rec-resume-active",
      kind: "resume_lesson",
      title: `Continue ${ct.topicName}`,
      reason: `You paused at Step ${(ct.stepIndex ?? 0) + 1} of ${ct.totalSteps ?? 6} in ${ct.subjectName} (${ct.chapterName}).`,
      tag: "Resume Session",
      ctaLabel: "Resume Lesson",
      href: ct.href,
    });
  }

  // Weak topics with < 70% recorded quiz accuracy
  for (const subj of params.subjectsPerformance) {
    for (const wt of subj.weakTopics) {
      if (recs.length >= 4) break;
      recs.push({
        id: `rec-weak-${subj.subjectSlug}-${wt.topicTitle}`,
        kind: "revise_weak_topic",
        title: `Revise ${wt.topicTitle}`,
        reason: `Recent check scored ${wt.accuracyPct}% in ${subj.subjectName}. A quick walkthrough with Mika can boost mastery above 80%.`,
        tag: `Needs Review • ${wt.accuracyPct}%`,
        ctaLabel: "Revise with Mika",
        href: wt.href,
      });
    }
  }

  // Unexplored core subjects
  for (const subj of params.subjectsPerformance) {
    if (recs.length >= 5) break;
    if (subj.completedTopics === 0 && subj.nextTopic) {
      recs.push({
        id: `rec-start-${subj.subjectSlug}`,
        kind: "start_subject",
        title: `Start ${subj.subjectName}: ${subj.nextTopic.topicName}`,
        reason: `Begin Chapter "${subj.nextTopic.chapterName}" in your Class ${params.classNumber} curriculum.`,
        tag: "New Subject",
        ctaLabel: "Explore Topic",
        href: subj.nextTopic.href,
      });
    }
  }

  // Next sequential chapter topic
  for (const subj of params.subjectsPerformance) {
    if (recs.length >= 5) break;
    if (subj.completedTopics > 0 && subj.nextTopic) {
      recs.push({
        id: `rec-next-${subj.subjectSlug}`,
        kind: "next_chapter_topic",
        title: `Next in ${subj.subjectName}: ${subj.nextTopic.topicName}`,
        reason: `You have completed ${subj.completedTopics} of ${subj.totalTopics} topics here. Keep your momentum going.`,
        tag: `${subj.completionPct}% Complete`,
        ctaLabel: "Start Next Topic",
        href: subj.nextTopic.href,
      });
    }
  }

  // Older completed lesson due for spaced revision (> 7 days)
  const oldestEligible = [...params.progress]
    .reverse()
    .find((row) => {
      const ts = Date.parse(row.completed_at);
      return Number.isFinite(ts) && now.getTime() - ts >= 7 * 86_400_000;
    });
  if (oldestEligible && recs.length < 6) {
    const matchedSubj = params.subjectsPerformance.find(
      (s) =>
        normKey(s.subjectName) === normKey(oldestEligible.subject_id) ||
        normKey(s.subjectSlug) === normKey(oldestEligible.subject_id)
    );
    const chSlug = matchedSubj?.nextTopic?.chapterSlug;
    recs.push({
      id: `rec-spaced-${oldestEligible.id}`,
      kind: "spaced_revision",
      title: `Quick Revision: ${oldestEligible.lesson_title}`,
      reason: `Completed over 7 days ago. Reviewing key points strengthens long-term retention.`,
      tag: "Spaced Revision",
      ctaLabel: "Review Topic",
      href: chSlug
        ? buildClassroomTopicHref({
            boardSlug,
            classNumber: params.classNumber,
            subjectSlug: matchedSubj!.subjectSlug,
            chapterSlug: chSlug,
            topicSlug: oldestEligible.topic_id ?? undefined,
          })
        : `/boards/${boardSlug}/classes/${params.classNumber}`,
    });
  }

  if (recs.length === 0 && params.continueTarget) {
    recs.push({
      id: "rec-first-start",
      kind: "first_lesson",
      title: `Start ${params.continueTarget.topicName}`,
      reason: `Recommended starting topic for Class ${params.classNumber} ${params.continueTarget.subjectName}.`,
      tag: "Recommended Start",
      ctaLabel: "Begin Lesson",
      href: params.continueTarget.href,
    });
  }

  return recs.slice(0, 6);
}

export function buildDashboardNotifications(params: {
  progress: StudentProgressRecord[];
  achievements: StudentAchievement[];
  recommendations: MikaRecommendation[];
  academicSession: string;
  classNumber: number;
  dailyCompletedCount: number;
  dailyGoalTopics: number;
}): DashboardNotificationItem[] {
  const items: DashboardNotificationItem[] = [];

  const resumeRec = params.recommendations.find((r) => r.kind === "resume_lesson");
  if (resumeRec) {
    items.push({
      id: `notif-${resumeRec.id}`,
      kind: "reminder",
      title: "Unfinished Lesson Ready",
      detail: resumeRec.reason,
      href: resumeRec.href,
    });
  }

  if (params.dailyCompletedCount < params.dailyGoalTopics) {
    const rem = params.dailyGoalTopics - params.dailyCompletedCount;
    items.push({
      id: `notif-daily-goal-${params.dailyGoalTopics}`,
      kind: "reminder",
      title: "Daily Learning Goal",
      detail: `Complete ${rem} more topic${rem === 1 ? "" : "s"} today to hit your ${params.dailyGoalTopics}-topic daily target.`,
    });
  }

  const weakRec = params.recommendations.find((r) => r.kind === "revise_weak_topic");
  if (weakRec) {
    items.push({
      id: `notif-${weakRec.id}`,
      kind: "revision",
      title: weakRec.title,
      detail: weakRec.reason,
      href: weakRec.href,
    });
  }

  const unlockedBadges = params.achievements.filter((a) => a.unlocked);
  if (unlockedBadges.length > 0) {
    const latestBadge = unlockedBadges[unlockedBadges.length - 1];
    items.push({
      id: `notif-badge-${latestBadge.id}`,
      kind: "achievement",
      title: `Achievement Unlocked: ${latestBadge.title}`,
      detail: latestBadge.description,
    });
  }

  items.push({
    id: `notif-curriculum-${params.academicSession}-${params.classNumber}`,
    kind: "curriculum",
    title: `CBSE Class ${params.classNumber} Syllabus Ready`,
    detail: `Aligned with NCERT ${params.academicSession} curriculum hierarchy and interactive Mika lessons.`,
    href: `/boards/cbse/classes/${params.classNumber}`,
  });

  return items;
}

export function buildRecentActivityTimeline(params: {
  progress: StudentProgressRecord[];
  achievements: StudentAchievement[];
  deviceState: StudentDeviceLearningState;
  boardSlug?: string;
}): RecentActivityItem[] {
  const items: RecentActivityItem[] = [];

  if (params.deviceState.lastSession) {
    const s = params.deviceState.lastSession;
    items.push({
      id: `act-cp-${s.topicSlug}-${s.updatedAt}`,
      kind: "topic_in_progress",
      title: `Studied ${s.topicName}`,
      subtitle: `${s.subjectName} • ${s.chapterName} • Step ${s.stepIndex + 1}/${Math.max(1, s.totalSteps)}`,
      timestamp: s.updatedAt,
      badgeText: "In Progress",
      href: buildClassroomTopicHref({
        boardSlug: s.boardSlug || params.boardSlug || "cbse",
        classNumber: s.classNumber,
        subjectSlug: s.subjectSlug,
        chapterSlug: s.chapterSlug,
        topicSlug: s.topicSlug,
        resumeStep: s.stepIndex,
      }),
    });
  }

  for (const row of params.progress.slice(0, 12)) {
    const pct =
      row.total_questions > 0
        ? Math.round((Number(row.score || 0) / Number(row.total_questions)) * 100)
        : null;
    items.push({
      id: `act-prog-${row.id}`,
      kind: "lesson_completed",
      title: `Completed ${row.lesson_title}`,
      subtitle: [
        row.subject_id,
        row.chapter_id,
        pct !== null ? `Quiz: ${row.score}/${row.total_questions} (${pct}%)` : null,
      ]
        .filter(Boolean)
        .join(" • "),
      timestamp: row.completed_at,
      badgeText: `+${row.xp} XP`,
    });
  }

  for (const badge of params.achievements.filter((a) => a.unlocked).slice(0, 4)) {
    items.push({
      id: `act-badge-${badge.id}`,
      kind: "achievement_unlocked",
      title: `Badge Earned: ${badge.title}`,
      subtitle: badge.description,
      timestamp: params.progress[0]?.completed_at ?? null,
      badgeText: "Achievement",
    });
  }

  return items.sort((a, b) => {
    const ta = a.timestamp ? Date.parse(a.timestamp) : 0;
    const tb = b.timestamp ? Date.parse(b.timestamp) : 0;
    return tb - ta;
  });
}
