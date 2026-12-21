"use client";

import Link from "next/link";
import {
  Bell,
  Calendar,
  Clock,
  Flame,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  ContinueLearningTarget,
  DashboardNotificationItem,
} from "@/lib/dashboard/analytics";
import { formatStudyDuration } from "@/lib/dashboard/learningTracker";
import {
  DEFAULT_STUDENT_TIMEZONE,
  formatStudentFullDate,
} from "@/lib/time/studentCalendar";

interface WelcomeCommandHeroProps {
  displayName: string;
  initials: string;
  boardLabel: string;
  classNumber: number;
  academicSession: string;
  streakDays: number;
  totalStudySeconds: number;
  overallProgressPct: number;
  completedTopicsCount: number;
  totalTopicsCount: number;
  dailyCompletedCount: number;
  dailyGoalTopics: number;
  masteredTopicsCount?: number;
  timeZone?: string;
  referenceDateIso?: string;
  cloudSyncStatus?: "synced" | "local_only" | "syncing";
  levelTitle?: string;
  levelNumber?: number;
  continueTarget: ContinueLearningTarget | null;
  notifications: DashboardNotificationItem[];
  onDismissNotification: (id: string) => void;
  showNotifications: boolean;
  onToggleNotifications: () => void;
  onSelectSection: (section: "syllabus" | "profile") => void;
}

export function WelcomeCommandHero({
  displayName,
  initials,
  boardLabel,
  classNumber,
  academicSession,
  streakDays,
  totalStudySeconds,
  overallProgressPct,
  completedTopicsCount,
  totalTopicsCount,
  dailyCompletedCount,
  dailyGoalTopics,
  masteredTopicsCount = 0,
  timeZone = DEFAULT_STUDENT_TIMEZONE,
  referenceDateIso,
  cloudSyncStatus = "local_only",
  continueTarget,
  notifications,
  onDismissNotification,
  showNotifications,
  onToggleNotifications,
  onSelectSection,
}: WelcomeCommandHeroProps) {
  const formattedDate = formatStudentFullDate(
    referenceDateIso ?? new Date(),
    timeZone
  );

  const goalPct =
    dailyGoalTopics > 0
      ? Math.min(100, Math.round((dailyCompletedCount / dailyGoalTopics) * 100))
      : 0;
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - goalPct / 100);

  const studyDurationText =
    totalStudySeconds > 0 ? formatStudyDuration(totalStudySeconds) : "0m tracked";

  return (
    <section
      aria-label="Student Welcome Command Header"
      className="relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-[#0b162c] via-[#091224] to-[#070d1b] p-5 shadow-[0_20px_60px_-15px_rgba(6,182,212,0.18)] sm:p-7"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-sky-500/10 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Left Identity + Context */}
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-200">
              <Calendar className="h-3.5 w-3.5 text-cyan-300" />
              <span>{formattedDate}</span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={onToggleNotifications}
                aria-label="Toggle learning reminders and notifications"
                className="relative inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                <Bell className="h-4 w-4 text-cyan-300" />
                <span>Reminders</span>
                {notifications.length > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-500 px-1.5 text-[11px] font-bold text-slate-950">
                    {notifications.length}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div
                  role="region"
                  aria-label="Learning notifications"
                  className="absolute right-0 top-11 z-30 w-80 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-slate-700 bg-[#0c162b] p-3.5 shadow-2xl"
                >
                  <div className="mb-2.5 flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      Smart Learning Reminders
                    </span>
                    <button
                      type="button"
                      onClick={onToggleNotifications}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      aria-label="Close notifications"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-3 text-center text-xs text-slate-400">
                      All caught up for today. Great consistency!
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-100">{n.title}</p>
                            <button
                              type="button"
                              onClick={() => onDismissNotification(n.id)}
                              aria-label={`Dismiss ${n.title}`}
                              className="text-slate-500 hover:text-slate-200"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="mt-1 leading-relaxed text-slate-400">{n.detail}</p>
                          {n.href && (
                            <Link
                              href={n.href}
                              className="mt-1.5 inline-flex items-center gap-1 font-medium text-cyan-300 hover:text-cyan-200"
                            >
                              Open topic →
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onSelectSection("profile")}
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/40 bg-gradient-to-br from-cyan-500/30 to-sky-600/30 text-lg font-bold text-white shadow-inner transition hover:scale-105"
              title="Open Profile & Settings"
            >
              {initials}
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-slate-700 bg-slate-900/90 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-cyan-300">
                  {boardLabel} • Class {classNumber}
                </span>
                <span className="rounded-md border border-slate-800 bg-slate-900/70 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                  Session {academicSession}
                </span>
                <span className="rounded-md border border-slate-800 bg-slate-900/70 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                  {timeZone}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                    cloudSyncStatus === "synced"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                      : "border-slate-700 bg-slate-900/80 text-slate-300"
                  }`}
                >
                  {cloudSyncStatus === "synced" ? "Cloud Synced" : "Device Local Mode"}
                </span>
              </div>
              <h1 className="mt-1.5 text-xl font-bold tracking-tight text-white sm:text-3xl">
                Welcome back, {displayName}
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                {completedTopicsCount === 0
                  ? "Your personalised NCERT learning companion is ready. Start your first topic with Professor Mika."
                  : `${masteredTopicsCount} mastered • ${completedTopicsCount}${
                      totalTopicsCount > 0 ? ` of ${totalTopicsCount}` : ""
                    } Class ${classNumber} topics completed.`}
              </p>
            </div>
          </div>

          {/* Real compact telemetry pills */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200">
              <Flame className="h-4 w-4 text-amber-400" />
              <span>
                {streakDays} day{streakDays === 1 ? "" : "s"} streak
              </span>
            </div>
            <div
              title="Recorded active classroom time on this device"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              <Clock className="h-4 w-4 text-cyan-300" />
              <span>{studyDurationText}</span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <span>{overallProgressPct}% syllabus progress</span>
            </div>
          </div>
        </div>

        {/* Right: Daily Goal Ring + Primary CTA */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-slate-950/60 p-4 sm:flex-row sm:items-center sm:justify-between lg:w-80 lg:flex-col lg:items-stretch">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(51,65,85,0.55)"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-bold text-white">
                  {dailyCompletedCount}/{dailyGoalTopics}
                </span>
                <span className="text-[10px] text-slate-400">today</span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <Target className="h-3.5 w-3.5" />
                <span>Daily Goal</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-white">
                {dailyCompletedCount >= dailyGoalTopics
                  ? "Goal achieved today!"
                  : `${dailyGoalTopics - dailyCompletedCount} topic${
                      dailyGoalTopics - dailyCompletedCount === 1 ? "" : "s"
                    } to go`}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Target: {dailyGoalTopics} topic{dailyGoalTopics === 1 ? "" : "s"}/day
              </p>
            </div>
          </div>

          {continueTarget ? (
            <Link
              href={continueTarget.href}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:from-cyan-300 hover:to-sky-400 sm:w-auto sm:shrink-0 lg:w-full"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {continueTarget.source === "in-progress"
                  ? "Resume Lesson"
                  : continueTarget.source === "last-completed-next"
                    ? "Continue Learning"
                    : "Start Learning"}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onSelectSection("syllabus")}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:from-cyan-300 hover:to-sky-400 sm:w-auto sm:shrink-0 lg:w-full"
            >
              <Sparkles className="h-4 w-4" />
              <span>Explore Curriculum</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
