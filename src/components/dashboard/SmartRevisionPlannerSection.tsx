"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CalendarDays,
  CheckCircle2,
  Clock,
  HelpCircle,
  TrendingUp,
} from "lucide-react";
import type { SavedMistakeItem } from "@/lib/dashboard/learningTracker";
import type { SmartRevisionPlan } from "@/lib/intelligence/revisionPlanner";
import type { ProgressIntelligenceReport } from "@/lib/intelligence/progressIntelligence";

interface SmartRevisionPlannerSectionProps {
  revisionPlan: SmartRevisionPlan;
  revisionEffectiveness: ProgressIntelligenceReport["revisionEffectiveness"];
  mistakeBank: SavedMistakeItem[];
  onResolveMistake: (mistakeId: string) => void;
}

const BADGE_STYLE: Record<string, string> = {
  "Critical Trap": "border-rose-500/40 bg-rose-500/15 text-rose-200",
  "Forgotten Risk": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  "Weak Topic": "border-orange-500/40 bg-orange-500/15 text-orange-200",
  "Due Today": "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
  Scheduled: "border-slate-700 bg-slate-900 text-slate-300",
};

export function SmartRevisionPlannerSection({
  revisionPlan,
  revisionEffectiveness,
  mistakeBank,
  onResolveMistake,
}: SmartRevisionPlannerSectionProps) {
  const [scheduleWindow, setScheduleWindow] = useState<7 | 14>(7);
  const [mistakeChoices, setMistakeChoices] = useState<Record<string, string>>({});
  const [mistakeFeedback, setMistakeFeedback] = useState<
    Record<string, "correct" | "wrong">
  >({});

  const scheduleDays =
    scheduleWindow === 7
      ? revisionPlan.upcoming7Days
      : revisionPlan.upcoming14Days;

  return (
    <div className="space-y-6">
      {/* KPI Header Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-cyan-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today&apos;s Revision Queue</span>
            <Brain className="h-4 w-4 text-cyan-300" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {revisionPlan.dailyQueue.length}{" "}
            <span className="text-sm font-normal text-slate-400">
              / cap {revisionPlan.dailyCap}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            ~{revisionPlan.estimatedDailyMinutes} mins • {revisionPlan.completedTodayCount} revised today
          </p>
        </div>

        <div className="rounded-2xl border border-rose-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Forgotten-Concept Risk</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {revisionPlan.forgottenConcepts.length}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Memory &lt;45%, ≥3d overdue, or high-conf trap
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Revision Effectiveness</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {revisionEffectiveness.averageGainPct !== null
              ? `${revisionEffectiveness.averageGainPct >= 0 ? "+" : ""}${revisionEffectiveness.averageGainPct}%`
              : "Baseline"}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {revisionEffectiveness.totalCompletedRevisions > 0
              ? `Across ${revisionEffectiveness.totalCompletedRevisions} spaced review${revisionEffectiveness.totalCompletedRevisions === 1 ? "" : "s"}`
              : "Complete a spaced review to measure lift"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Mistakes Bank</span>
            <HelpCircle className="h-4 w-4 text-amber-300" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {mistakeBank.length}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {revisionEffectiveness.trapResolutionRatePct !== null
              ? `${revisionEffectiveness.trapResolutionRatePct}% resolution rate`
              : "Missed checks saved here automatically"}
          </p>
        </div>
      </div>

      {/* Today's Prioritised Daily Revision Queue */}
      <section
        aria-label="Daily Revision Queue"
        className="rounded-2xl border border-cyan-500/20 bg-slate-900/75 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Today&apos;s Prioritised Revision Queue
            </h2>
            <p className="text-xs text-slate-400">
              Adaptive intervals (1d → 3d → 7d → 14d → 30d → 60d) tuned to your quiz confidence &amp; timezone ({revisionPlan.timeZone}).
            </p>
          </div>
          {revisionPlan.overflowDueCount > 0 && (
            <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-[11px] text-slate-300">
              +{revisionPlan.overflowDueCount} overflow smoothly deferred
            </span>
          )}
        </div>

        {revisionPlan.dailyQueue.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
            {revisionPlan.totalTrackedTopics === 0
              ? "Complete a topic assessment in Mika Classroom to activate adaptive spaced revision."
              : "You have no urgent revisions due today. Check the upcoming calendar below to preview your week."}
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {revisionPlan.dailyQueue.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${BADGE_STYLE[item.priorityBadge] ?? BADGE_STYLE.Scheduled}`}
                    >
                      {item.priorityBadge}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      <span>~{item.estimatedMinutes} min</span>
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-white">
                    {item.topicTitle}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {item.subjectName}
                    {item.chapterName ? ` • ${item.chapterName}` : ""}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {item.reviewState.reason}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                  <div className="text-[11px] text-slate-400">
                    {item.reviewState.verifiedMemoryStrengthPct !== null
                      ? `Memory: ${item.reviewState.verifiedMemoryStrengthPct}%`
                      : "Needs graded check"}{" "}
                    • Interval: {item.reviewState.intervalDays}d
                  </div>
                  <Link
                    href={item.revisionHref}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
                  >
                    <span>Revise Now</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Upcoming 7-Day / 14-Day Revision Calendar */}
      <section
        aria-label="Upcoming Revision Schedule"
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Upcoming Revision Calendar</span>
            </span>
            <h3 className="mt-1 text-base font-bold text-white">
              Scheduled Memory Refreshers
            </h3>
          </div>
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-0.5">
            {([7, 14] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setScheduleWindow(days)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  scheduleWindow === days
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Next {days} Days
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          {scheduleDays.map((day) => (
            <div
              key={day.dateKey}
              className={`rounded-xl border p-3 ${
                day.items.length > 0
                  ? "border-cyan-500/30 bg-cyan-500/5"
                  : "border-slate-800 bg-slate-950/60"
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-white">{day.weekdayLabel}</span>
                <span className="text-slate-500">{day.dateLabel}</span>
              </div>
              <div className="mt-1 text-[10px] font-semibold text-cyan-300">
                {day.items.length > 0
                  ? `${day.items.length} topic${day.items.length === 1 ? "" : "s"} (~${day.totalMinutes}m)`
                  : "Light day"}
              </div>
              {day.items.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {day.items.slice(0, 3).map((it) => (
                    <li
                      key={it.id}
                      className="truncate text-[11px] text-slate-300"
                      title={it.topicTitle}
                    >
                      • {it.topicTitle}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Mistakes Bank */}
      <section
        aria-label="Mistakes Bank"
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">
              Interactive Mistakes Bank
            </h3>
            <p className="text-xs text-slate-400">
              Re-answer saved misconceptions cleanly to unlock confirmed mastery.
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-semibold text-slate-300">
            {mistakeBank.length} open
          </span>
        </div>

        {mistakeBank.length === 0 ? (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-5 text-xs text-slate-400">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>Zero unresolved mistakes right now.</span>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {mistakeBank.slice(0, 8).map((item) => {
              const selected = mistakeChoices[item.id];
              const fb = mistakeFeedback[item.id];
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/80 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-300">
                      {item.subjectName} • {item.topicName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {item.confidence === "confident" && (
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                          High-Confidence Trap
                        </span>
                      )}
                      <span className="text-slate-500">
                        Missed {item.timesMissed}x
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs font-medium text-white">
                    {item.question}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {item.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setMistakeChoices((p) => ({ ...p, [item.id]: opt }));
                          const ok =
                            opt.trim().toLowerCase() ===
                            item.correctAnswer.trim().toLowerCase();
                          setMistakeFeedback((p) => ({
                            ...p,
                            [item.id]: ok ? "correct" : "wrong",
                          }));
                        }}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                          selected === opt
                            ? fb === "correct"
                              ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                              : "border-rose-400 bg-rose-500/20 text-rose-100"
                            : "border-slate-800 bg-slate-900 text-slate-200 hover:border-cyan-500/40"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {fb === "correct" && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                      <span>Correct! You cleared this misconception cleanly.</span>
                      <button
                        type="button"
                        onClick={() => onResolveMistake(item.id)}
                        className="rounded-lg bg-emerald-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  )}
                  {fb === "wrong" && (
                    <p className="mt-2 text-xs text-rose-300">
                      Not quite —{" "}
                      {item.explanationHint ||
                        `Hint: review the core definition in ${item.topicName} and try again.`}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
