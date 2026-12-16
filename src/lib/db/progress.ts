export interface StudentProgressRecord {
  id: string;
  student_id?: string;
  class_id?: string | null;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  lesson_title: string;
  score: number;
  total_questions: number;
  xp: number;
  coins: number;
  completed_at: string;
}

export interface SubjectProgressSummary {
  subject: string;
  lessonsCompleted: number;
  averageAccuracy: number;
  totalXp: number;
}

export interface StudentAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  category?: "milestone" | "streak" | "subject" | "mastery";
}

export interface AchievementContext {
  completedChaptersCount?: number;
  bestStreakDays?: number;
}

function toUtcDateKey(isoString: string): string | null {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

/**
 * Computes consecutive daily learning streak ending today or yesterday (UTC).
 */
export function computeLearningStreak(
  records: StudentProgressRecord[],
  referenceDate: Date = new Date()
): number {
  if (records.length === 0) return 0;

  const uniqueDays = new Set<string>();
  for (const r of records) {
    const key = toUtcDateKey(r.completed_at);
    if (key) uniqueDays.add(key);
  }
  if (uniqueDays.size === 0) return 0;

  const cursor = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate()
    )
  );
  const todayKey = cursor.toISOString().slice(0, 10);

  if (!uniqueDays.has(todayKey)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    const yesterdayKey = cursor.toISOString().slice(0, 10);
    if (!uniqueDays.has(yesterdayKey)) {
      return 0;
    }
  }

  let streak = 0;
  while (uniqueDays.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function computeSubjectBreakdown(
  records: StudentProgressRecord[]
): SubjectProgressSummary[] {
  const buckets = new Map<
    string,
    { count: number; accuracySum: number; xpSum: number }
  >();

  for (const row of records) {
    const subject = (row.subject_id ?? "").trim() || "General";
    const current = buckets.get(subject) ?? { count: 0, accuracySum: 0, xpSum: 0 };
    const acc =
      row.total_questions > 0
        ? (Number(row.score || 0) / Number(row.total_questions)) * 100
        : 0;

    current.count += 1;
    current.accuracySum += acc;
    current.xpSum += Number(row.xp || 0);
    buckets.set(subject, current);
  }

  return Array.from(buckets.entries())
    .map(([subject, stats]) => ({
      subject,
      lessonsCompleted: stats.count,
      averageAccuracy: Math.round(stats.accuracySum / stats.count),
      totalXp: stats.xpSum,
    }))
    .sort((a, b) => b.lessonsCompleted - a.lessonsCompleted);
}

export function computeBestLearningStreak(records: StudentProgressRecord[]): number {
  if (records.length === 0) return 0;
  const days = Array.from(
    new Set(
      records
        .map((r) => toUtcDateKey(r.completed_at))
        .filter((d): d is string => Boolean(d))
    )
  ).sort();
  if (days.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < days.length; i++) {
    const prev = Date.parse(`${days[i - 1]}T00:00:00Z`);
    const next = Date.parse(`${days[i]}T00:00:00Z`);
    const diffDays = Math.round((next - prev) / 86_400_000);
    if (diffDays === 1) {
      current += 1;
      if (current > best) best = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return best;
}

export function computeAchievements(
  records: StudentProgressRecord[],
  streakDays: number,
  context: AchievementContext = {}
): StudentAchievement[] {
  const totalLessons = records.length;
  const highScoreCount = records.filter(
    (r) => r.total_questions > 0 && r.score / r.total_questions >= 0.8
  ).length;
  const perfectOrMasterCount = records.filter(
    (r) => r.total_questions > 0 && r.score / r.total_questions >= 0.9
  ).length;
  const totalXp = records.reduce((s, r) => s + Number(r.xp || 0), 0);
  const mathCount = records.filter((r) =>
    /math|ganita/i.test(r.subject_id ?? "")
  ).length;
  const scienceCount = records.filter((r) =>
    /science|physics|chemistry|biology|curiosity/i.test(r.subject_id ?? "")
  ).length;
  const effectiveBestStreak = Math.max(streakDays, context.bestStreakDays ?? 0);
  const completedChapters = context.completedChaptersCount ?? 0;

  return [
    {
      id: "first-step",
      title: "First Lesson Complete",
      description: "Complete your first topic with Professor Mika.",
      unlocked: totalLessons >= 1,
      category: "milestone",
    },
    {
      id: "quiz-ace",
      title: "Quiz Ace",
      description: "Score 80% or higher on a topic check.",
      unlocked: highScoreCount >= 1,
      category: "mastery",
    },
    {
      id: "streak-3",
      title: "3-Day Learning Streak",
      description: "Practice on 3 consecutive days.",
      unlocked: effectiveBestStreak >= 3,
      category: "streak",
    },
    {
      id: "scholar-5",
      title: "Rising Scholar",
      description: "Complete 5 topics or earn 150 XP.",
      unlocked: totalLessons >= 5 || totalXp >= 150,
      category: "milestone",
    },
    {
      id: "chapter-complete",
      title: "First Chapter Completed",
      description: "Finish every topic inside an NCERT chapter.",
      unlocked: completedChapters >= 1,
      category: "milestone",
    },
    {
      id: "streak-7",
      title: "7-Day Learning Streak",
      description: "Maintain daily study momentum for 7 straight days.",
      unlocked: effectiveBestStreak >= 7,
      category: "streak",
    },
    {
      id: "math-explorer",
      title: "Mathematics Explorer",
      description: "Complete 3 Mathematics lessons with Professor Mika.",
      unlocked: mathCount >= 3,
      category: "subject",
    },
    {
      id: "science-achiever",
      title: "Science Achiever",
      description: "Complete 3 Science, Physics, Chemistry, or Biology lessons.",
      unlocked: scienceCount >= 3,
      category: "subject",
    },
    {
      id: "quiz-master",
      title: "Quiz Master",
      description: "Achieve 90%+ accuracy across 3 or more topic assessments.",
      unlocked: perfectOrMasterCount >= 3,
      category: "mastery",
    },
  ];
}

function normalizeProgressKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export interface ProgressIdentityTarget {
  class_id?: string | null;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  lesson_title: string;
}

/**
 * Finds an existing completion row for the same student + topic/lesson so repeat
 * quiz submissions update best score without awarding duplicate XP or coins.
 */
export function findExistingTopicCompletion(
  records: StudentProgressRecord[],
  target: ProgressIdentityTarget
): StudentProgressRecord | null {
  const targetClass = normalizeProgressKey(target.class_id);
  const targetSubject = normalizeProgressKey(target.subject_id);
  const targetChapter = normalizeProgressKey(target.chapter_id);
  const targetTopic = normalizeProgressKey(target.topic_id);
  const targetTitle = normalizeProgressKey(target.lesson_title);

  for (const row of records) {
    const rowClass = normalizeProgressKey(row.class_id);
    if (targetClass && rowClass && targetClass !== rowClass) {
      continue;
    }

    const rowTopic = normalizeProgressKey(row.topic_id);
    if (targetTopic && rowTopic && targetTopic === rowTopic) {
      const rowChapter = normalizeProgressKey(row.chapter_id);
      if (!targetChapter || !rowChapter || targetChapter === rowChapter) {
        return row;
      }
    }

    const rowTitle = normalizeProgressKey(row.lesson_title);
    const rowSubject = normalizeProgressKey(row.subject_id);
    const rowChapter = normalizeProgressKey(row.chapter_id);
    if (
      targetTitle &&
      rowTitle === targetTitle &&
      (!targetSubject || !rowSubject || rowSubject === targetSubject) &&
      (!targetChapter || !rowChapter || rowChapter === targetChapter)
    ) {
      return row;
    }
  }

  return null;
}
