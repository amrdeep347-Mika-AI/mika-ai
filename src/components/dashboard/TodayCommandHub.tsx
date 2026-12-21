"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Flame,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { RecentActivityItem } from "@/lib/dashboard/analytics";
import type { UnifiedLearningProfile } from "@/lib/intelligence/unifiedProfile";
import type { SmartRevisionPlan } from "@/lib/intelligence/revisionPlanner";
import type { PersonalisedLearningPath } from "@/lib/intelligence/learningPath";
import type { LearningGoalsOverview } from "@/lib/intelligence/goalsEngine";
import type {
  CoachFactSheet,
  StudyPlanBlock,
  WeeklyCoachDayPlan,
} from "@/lib/coach/deterministicCoach";
import { StudyCoachCard } from "./StudyCoachCard";
import { RecentActivityFeed } from "./RecentActivityFeed";

interface TodayCommandHubProps {
  teachingLanguage: LessonLanguage;
  profile: UnifiedLearningProfile;
  revisionPlan: SmartRevisionPlan;
  learningPath: PersonalisedLearningPath;
  goalsOverview: LearningGoalsOverview;
  coachFactSheet: CoachFactSheet;
  todayBlocks: StudyPlanBlock[];
  weeklyPlan: WeeklyCoachDayPlan[];
  recentTimeline: RecentActivityItem[];
  onNavigateHub: (hub: "syllabus" | "revision" | "goals") => void;
}

export function TodayCommandHub({
  teachingLanguage,
  profile,
  revisionPlan,
  learningPath,
  goalsOverview,
  coachFactSheet,
  todayBlocks,
  weeklyPlan,
  recentTimeline,
  onNavigateHub,
}: TodayCommandHubProps) {
  const primary = learningPath.primaryAction;

  return (
    <div className="space-y-6">
      {/* Q1 & Q7: Mika Proactive Study Coach & Today's Focus */}
      <StudyCoachCard
        defaultLanguage={teachingLanguage}
        profileFingerprint={profile.profileFingerprint}
        factSheet={coachFactSheet}
        todayBlocks={todayBlocks}
        weeklyPlan={weeklyPlan}
      />

      {/* Row 2: Next Best Action (What should I study?) + Today's Revision Queue (What do I need to revise?) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Primary Recommended Action + Next Up Path */}
        <section
          aria-label="What Mika recommends next"
          className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-7"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Recommended Next Step</span>
              </span>
              {learningPath.suppressedMasteredCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                  <ShieldCheck className="h-3 w-3" />
                  <span>
                    {learningPath.suppressedMasteredCount} mastered skipped
                  </span>
                </span>
              )}
            </div>

            {primary ? (
              <div className="mt-3 rounded-xl border border-cyan-500/25 bg-slate-950/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-cyan-200">
                    {primary.badge}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    <span>~{primary.estimatedMinutes} min</span>
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-white">
                  {primary.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {primary.whyRecommended}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {primary.evidenceChips.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-0.5 text-[11px] text-slate-300"
                    >
                      {chip}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {primary.targetHub === "revision" ? (
                    <button
                      type="button"
                      onClick={() => onNavigateHub("revision")}
                      className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
                    >
                      <span>{primary.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <Link
                      href={primary.href}
                      className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
                    >
                      <span>{primary.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateHub("syllabus")}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/40"
                  >
                    Full Learning Path
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">
                Explore your Class {profile.classNumber} NCERT syllabus to begin your personalised learning path.
              </p>
            )}

            {/* Next 2 Path Preview Items */}
            {learningPath.todayQueue.length > 1 && (
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {learningPath.todayQueue.slice(1, 3).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 transition hover:border-cyan-500/40"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {item.badge}
                    </span>
                    <p className="mt-1 line-clamp-1 text-xs font-bold text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
                      {item.whyRecommended}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Q2: Smart Revision Queue Snapshot */}
        <section
          aria-label="What to revise today"
          className="flex flex-col justify-between rounded-2xl border border-amber-500/20 bg-slate-900/75 p-5 lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
                <Brain className="h-3.5 w-3.5 text-amber-300" />
                <span>Revise Today</span>
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
                {revisionPlan.completedTodayCount} done • {revisionPlan.dailyQueue.length} queued
              </span>
            </div>

            {revisionPlan.forgottenConcepts.length > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
                <span>
                  {revisionPlan.forgottenConcepts.length} concept
                  {revisionPlan.forgottenConcepts.length === 1 ? "" : "s"} at risk of forgetting
                </span>
              </div>
            )}

            {revisionPlan.dailyQueue.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
                {revisionPlan.totalTrackedTopics === 0
                  ? "Complete your first topic quiz to activate your spaced revision schedule."
                  : "All caught up for today! Your studied concepts are fresh in memory."}
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {revisionPlan.dailyQueue.slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    href={item.revisionHref}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2.5 transition hover:border-amber-400/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {item.topicTitle}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {item.subjectName} • {item.priorityBadge}
                        {item.reviewState.verifiedMemoryStrengthPct !== null
                          ? ` • ${item.reviewState.verifiedMemoryStrengthPct}% mem`
                          : " • Unverified"}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold text-amber-300">
                      ~{item.estimatedMinutes}m →
                    </span>
                  </Link>
                ))}
                {revisionPlan.overflowDueCount > 0 && (
                  <p className="text-[11px] text-slate-400">
                    +{revisionPlan.overflowDueCount} more smoothly paced for upcoming days so you stay stress-free.
                  </p>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateHub("revision")}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20"
          >
            <span>Open Smart Revision Planner</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>

      {/* Row 3: Q3 Strengths | Q4 Struggling | Q5 Goals Progress */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Q3: What am I doing well in? */}
        <section
          aria-label="Verified strengths"
          className="rounded-2xl border border-emerald-500/20 bg-slate-900/75 p-5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Doing Well In</span>
            </span>
            <span className="text-[11px] text-slate-400">
              {profile.knowledge.countsByState.mastered} mastered
            </span>
          </div>

          {profile.strengths.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-3.5 text-xs text-slate-400">
              Score ≥80% on graded checks to surface your verified strengths here.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {profile.strengths.slice(0, 3).map((str) => (
                <Link
                  key={str.id}
                  href={str.href}
                  className="block rounded-xl border border-slate-800 bg-slate-950/75 p-3 transition hover:border-emerald-400/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-white">
                      {str.label}
                    </span>
                    {str.accuracyPct !== null && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        {str.accuracyPct}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                    {str.evidenceText}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Q4: Where am I struggling? */}
        <section
          aria-label="Areas needing attention"
          className="rounded-2xl border border-rose-500/20 bg-slate-900/75 p-5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Needs Attention</span>
            </span>
            <span className="text-[11px] text-slate-400">
              {profile.misconceptionSummary.active.length} active mistake
              {profile.misconceptionSummary.active.length === 1 ? "" : "s"}
            </span>
          </div>

          {profile.weaknesses.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-3.5 text-xs text-slate-400">
              {profile.knowledge.totalStudiedTopics === 0
                ? "No weak areas detected yet. Start your first topic quiz to map conceptual gaps."
                : "No weak topics active right now — keep maintaining spaced reviews!"}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {profile.weaknesses.slice(0, 3).map((wk) => (
                <Link
                  key={wk.id}
                  href={wk.href}
                  className="block rounded-xl border border-slate-800 bg-slate-950/75 p-3 transition hover:border-rose-400/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-white">
                      {wk.label}
                    </span>
                    {wk.accuracyPct !== null && (
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        {wk.accuracyPct}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                    {wk.evidenceText}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Q5: How close am I to my goals? */}
        <section
          aria-label="Goals progress overview"
          className="flex flex-col justify-between rounded-2xl border border-sky-500/20 bg-slate-900/75 p-5"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Target className="h-3.5 w-3.5" />
                <span>Goal Progress</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                <span>{profile.intelligence.consistency.currentStreakDays}d streak</span>
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {[goalsOverview.dailyGoal, goalsOverview.weeklyGoal].map((g) => (
                <div
                  key={g.goal.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/75 p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-white">
                      {g.goal.title}
                    </span>
                    <span className="shrink-0 font-bold text-cyan-300">
                      {g.currentValue}/{g.targetValue}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        g.isAchieved
                          ? "bg-emerald-400"
                          : "bg-gradient-to-r from-cyan-400 to-sky-500"
                      }`}
                      style={{ width: `${g.progressPct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {g.isAchieved ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {g.statusDetail}
                      </span>
                    ) : (
                      g.statusDetail
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateHub("goals")}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-4 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/20"
          >
            <span>Manage Goals &amp; Progress</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>

      {/* Q6: What did I learn recently? */}
      <RecentActivityFeed
        items={recentTimeline}
        maxItems={5}
        timeZone={profile.timeZone}
      />
    </div>
  );
}
