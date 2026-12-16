"use client";

import {
  Award,
  BookCheck,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Layers,
  Target,
} from "lucide-react";
import type {
  DailyActivityPoint,
  MonthlyWeekBucket,
} from "@/lib/dashboard/analytics";
import { formatStudyDuration } from "@/lib/dashboard/learningTracker";

interface LearningAnalyticsSectionProps {
  totalLessonsCompleted: number;
  uniqueTopicsStudied: number;
  inProgressTopicsCount: number;
  totalQuizAttempts: number;
  averageQuizAccuracy: number | null;
  streakDays: number;
  bestStreakDays: number;
  totalStudySeconds: number;
  totalXp: number;
  totalCoins: number;
  levelNumber: number;
  levelTitle: string;
  nextLevelXp: number | null;
  weeklyActivity: DailyActivityPoint[];
  monthlyWeeklyBuckets: MonthlyWeekBucket[];
  compact?: boolean;
}

export function LearningAnalyticsSection({
  totalLessonsCompleted,
  uniqueTopicsStudied,
  inProgressTopicsCount,
  totalQuizAttempts,
  averageQuizAccuracy,
  streakDays,
  bestStreakDays,
  totalStudySeconds,
  totalXp,
  totalCoins,
  levelNumber,
  levelTitle,
  nextLevelXp,
  weeklyActivity,
  monthlyWeeklyBuckets,
  compact = false,
}: LearningAnalyticsSectionProps) {
  const maxDailyCount = Math.max(
    1,
    ...weeklyActivity.map((d) => d.lessonsCount)
  );
  const maxWeeklyBucketCount = Math.max(
    1,
    ...monthlyWeeklyBuckets.map((w) => w.lessonsCount)
  );

  const hasWeeklyActivity = weeklyActivity.some((d) => d.lessonsCount > 0);
  const hasMonthlyActivity = monthlyWeeklyBuckets.some((w) => w.lessonsCount > 0);

  const levelProgressPct =
    nextLevelXp && nextLevelXp > 0
      ? Math.min(100, Math.round((totalXp / nextLevelXp) * 100))
      : 100;

  const statCards = [
    {
      label: "Lessons Completed",
      value: String(totalLessonsCompleted),
      sub: `${uniqueTopicsStudied} unique topic${uniqueTopicsStudied === 1 ? "" : "s"}`,
      icon: CheckCircle2,
      accent: "text-emerald-400",
    },
    {
      label: "Topics In Progress",
      value: String(inProgressTopicsCount),
      sub: "Saved mid-lesson on device",
      icon: Layers,
      accent: "text-cyan-400",
    },
    {
      label: "Recorded Study Time",
      value: totalStudySeconds > 0 ? formatStudyDuration(totalStudySeconds) : "0m",
      sub: totalStudySeconds > 0 ? "Measured in classroom" : "Not tracked yet",
      icon: Clock,
      accent: "text-sky-400",
    },
    {
      label: "Quiz Attempts & Avg",
      value: averageQuizAccuracy !== null ? `${averageQuizAccuracy}%` : "N/A",
      sub:
        totalQuizAttempts > 0
          ? `${totalQuizAttempts} quiz${totalQuizAttempts === 1 ? "" : "zes"} attempted`
          : "No quiz attempts yet",
      icon: Target,
      accent: "text-violet-400",
    },
    {
      label: "Learning Streak",
      value: `${streakDays}d`,
      sub: `Best streak: ${bestStreakDays}d`,
      icon: Flame,
      accent: "text-amber-400",
    },
    {
      label: "XP & Reward Coins",
      value: `${totalXp} XP`,
      sub: `${totalCoins} Mika coins earned`,
      icon: Award,
      accent: "text-cyan-300",
    },
  ];

  return (
    <section aria-label="Learning Analytics" className="space-y-5">
      {/* KPI Grid */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight text-white">
                {card.value}
              </div>
              <p className="mt-1 truncate text-[11px] text-slate-400">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Level Milestone + Activity Charts */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Weekly 7-Day Activity */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Weekly Learning Activity</h3>
              <p className="text-xs text-slate-400">
                Completed topics across the last 7 days
              </p>
            </div>
            <BookCheck className="h-4 w-4 text-cyan-400" />
          </div>

          {!hasWeeklyActivity ? (
            <div className="mt-5 flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/50 px-4 text-center">
              <p className="text-xs font-medium text-slate-300">
                No completed lessons in the past 7 days yet.
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Finish a topic quiz in Mika Classroom to plot your daily chart.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-7 items-end gap-2 pt-4">
              {weeklyActivity.map((day) => {
                const heightPct =
                  day.lessonsCount > 0
                    ? Math.max(18, Math.round((day.lessonsCount / maxDailyCount) * 100))
                    : 6;
                return (
                  <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-cyan-300">
                      {day.lessonsCount > 0 ? day.lessonsCount : ""}
                    </span>
                    <div className="flex h-28 w-full max-w-8 items-end rounded-lg bg-slate-950/90 p-1">
                      <div
                        title={`${day.label} (${day.dateKey}): ${day.lessonsCount} topic(s), ${day.xp} XP`}
                        className={`w-full rounded-md transition-all ${
                          day.lessonsCount > 0
                            ? "bg-gradient-to-t from-cyan-500 to-sky-400"
                            : "bg-slate-800"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-400">{day.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly 4-Week Activity & Level Card */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Monthly Activity (28 Days)</h3>
                <p className="text-xs text-slate-400">
                  4-week completion trend from real progress records
                </p>
              </div>
              <GraduationCap className="h-4 w-4 text-sky-400" />
            </div>

            {!hasMonthlyActivity ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-4 text-center text-xs text-slate-400">
                No completed topics recorded over the last 28 days yet.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {monthlyWeeklyBuckets.map((bucket) => {
                  const pct =
                    bucket.lessonsCount > 0
                      ? Math.max(8, Math.round((bucket.lessonsCount / maxWeeklyBucketCount) * 100))
                      : 0;
                  return (
                    <div key={bucket.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-300">
                          {bucket.label}{" "}
                          <span className="text-slate-500">({bucket.rangeLabel})</span>
                        </span>
                        <span className="font-semibold text-cyan-300">
                          {bucket.lessonsCount} topic{bucket.lessonsCount === 1 ? "" : "s"} •{" "}
                          {bucket.xp} XP
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!compact && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">
                  Level {levelNumber} — {levelTitle}
                </span>
                <span className="text-cyan-300">
                  {nextLevelXp ? `${totalXp} / ${nextLevelXp} XP` : `${totalXp} XP (Max Level)`}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
