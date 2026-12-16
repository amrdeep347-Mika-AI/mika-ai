"use client";

import { Award, Flame, Lock, Medal, Trophy } from "lucide-react";
import type { StudentAchievement } from "@/lib/db/progress";
import type { DailyActivityPoint } from "@/lib/dashboard/analytics";

interface AchievementsSectionProps {
  achievements: StudentAchievement[];
  calendarDays: DailyActivityPoint[];
  streakDays: number;
  bestStreakDays: number;
  bestQuizPct: number | null;
  totalXp: number;
}

export function AchievementsSection({
  achievements,
  calendarDays,
  streakDays,
  bestStreakDays,
  bestQuizPct,
  totalXp,
}: AchievementsSectionProps) {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <section aria-label="Achievements and Streaks" className="space-y-5">
      {/* Personal Bests */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Current / Best Streak</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {streakDays}d <span className="text-sm font-normal text-slate-400">/ {bestStreakDays}d</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Calculated from active lesson completion dates
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Personal Best Quiz Score</span>
            <Trophy className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {bestQuizPct !== null ? `${bestQuizPct}%` : "N/A"}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {bestQuizPct !== null ? "Highest recorded quiz score" : "Complete a quiz to set a record"}
          </p>
        </div>

        <div className="rounded-2xl border border-cyan-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Badges Unlocked</span>
            <Medal className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {unlockedCount}/{achievements.length}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">{totalXp} total XP earned</p>
        </div>
      </div>

      {/* 28-Day Streak Calendar Heatmap */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">28-Day Learning Consistency</h3>
            <p className="text-xs text-slate-400">
              Each cell shows your verified completions for that UTC calendar day
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span className="inline-block h-2.5 w-2.5 rounded bg-slate-800" /> 0
            <span className="inline-block h-2.5 w-2.5 rounded bg-cyan-500/60" /> 1
            <span className="inline-block h-2.5 w-2.5 rounded bg-cyan-400" /> 2+
          </div>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-2 sm:grid-cols-14">
          {calendarDays.map((day) => {
            const bg =
              day.lessonsCount >= 2
                ? "border-cyan-400 bg-cyan-400/80 text-slate-950 font-bold"
                : day.lessonsCount === 1
                  ? "border-cyan-500/60 bg-cyan-500/35 text-cyan-100 font-semibold"
                  : "border-slate-800 bg-slate-950 text-slate-500";
            return (
              <div
                key={day.dateKey}
                title={`${day.label} (${day.dateKey}): ${day.lessonsCount} topic(s)`}
                className={`flex h-9 flex-col items-center justify-center rounded-lg border text-[10px] ${bg}`}
              >
                <span>{day.dateKey.slice(8, 10)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.map((badge) => (
          <div
            key={badge.id}
            className={`rounded-2xl border p-4 transition ${
              badge.unlocked
                ? "border-cyan-500/40 bg-gradient-to-br from-cyan-500/10 to-slate-900/90"
                : "border-slate-800 bg-slate-900/50 opacity-75"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                  badge.unlocked
                    ? "border-cyan-400/40 bg-cyan-500/20 text-cyan-300"
                    : "border-slate-700 bg-slate-950 text-slate-500"
                }`}
              >
                {badge.unlocked ? (
                  <Award className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  badge.unlocked
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {badge.unlocked ? "Unlocked" : "Locked"}
              </span>
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">{badge.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {badge.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
