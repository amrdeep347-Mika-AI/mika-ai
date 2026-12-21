"use client";

import { useState } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  Lock,
  Plus,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import type {
  DailyActivityPoint,
  DashboardSubjectNode,
} from "@/lib/dashboard/analytics";
import { formatStudyDuration } from "@/lib/dashboard/learningTracker";
import type { UnifiedLearningProfile } from "@/lib/intelligence/unifiedProfile";
import type { LearningGoalsOverview } from "@/lib/intelligence/goalsEngine";
import type {
  LearningGoalType,
  StudentLearningGoalRecord,
} from "@/lib/intelligence/learningEvents";

interface GoalsAndProgressSectionProps {
  classNumber: number;
  subjects: DashboardSubjectNode[];
  profile: UnifiedLearningProfile;
  goalsOverview: LearningGoalsOverview;
  calendarDays: DailyActivityPoint[];
  onCreateGoal: (goal: {
    goal_type: LearningGoalType;
    title: string;
    target_value: number;
    class_number?: number | null;
    subject_slug?: string | null;
    chapter_slug?: string | null;
    milestone_rule_key?: string | null;
    target_date?: string | null;
  }) => Promise<void>;
  onDeleteGoal: (goal: StudentLearningGoalRecord) => Promise<void>;
}

export function GoalsAndProgressSection({
  classNumber,
  subjects,
  profile,
  goalsOverview,
  calendarDays,
  onCreateGoal,
  onDeleteGoal,
}: GoalsAndProgressSectionProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [goalType, setGoalType] = useState<LearningGoalType>("chapter_mastery");
  const [selectedSubjectSlug, setSelectedSubjectSlug] = useState(
    subjects[0]?.slug ?? ""
  );
  const [selectedChapterSlug, setSelectedChapterSlug] = useState(
    subjects[0]?.chapters[0]?.slug ?? ""
  );
  const [targetValue, setTargetValue] = useState(80);
  const [customTitle, setCustomTitle] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeSubject = subjects.find((s) => s.slug === selectedSubjectSlug);
  const chaptersForSubj = activeSubject?.chapters ?? [];

  async function handleSubmitGoal(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const chName = chaptersForSubj.find(
        (c) => c.slug === selectedChapterSlug
      )?.name;
      const subjName = activeSubject?.name ?? "Subject";
      const autoTitle =
        customTitle.trim() ||
        (goalType === "chapter_mastery"
          ? `Master ${chName || "Chapter"} (${targetValue}%)`
          : goalType === "subject_target"
            ? `Reach ${targetValue}% verified progress in ${subjName}`
            : goalType === "weekly_topics"
              ? `Verify ${targetValue} topics this week`
              : goalType === "weekly_days"
                ? `Study ${targetValue} days this week`
                : goalType === "daily_topics"
                  ? `Complete ${targetValue} verified topic${targetValue === 1 ? "" : "s"} daily`
                  : `Confirm ${targetValue} mastered concepts`);

      await onCreateGoal({
        goal_type: goalType,
        title: autoTitle,
        target_value: Math.max(1, Math.round(targetValue)),
        class_number: classNumber,
        subject_slug:
          goalType === "chapter_mastery" || goalType === "subject_target"
            ? selectedSubjectSlug || null
            : null,
        chapter_slug:
          goalType === "chapter_mastery" ? selectedChapterSlug || null : null,
        milestone_rule_key:
          goalType === "personal_milestone" ? "mastered_topics" : null,
        target_date: targetDate || null,
      });
      setCustomTitle("");
      setTargetDate("");
      setShowCreateForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  const intel = profile.intelligence;
  const maxStudyMins = Math.max(
    1,
    ...intel.studyTime.dailyLast7Days.map((d) => d.minutes)
  );
  const hasStudyMinutes = intel.studyTime.dailyLast7Days.some((d) => d.minutes > 0);

  return (
    <div className="space-y-6">
      {/* Progress Intelligence KPI Strip (100% Honest Verified Metrics) */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Verified Mastery</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {profile.knowledge.countsByState.mastered}{" "}
            <span className="text-sm font-normal text-slate-400">
              / {profile.knowledge.totalStudiedTopics} studied
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            +{profile.knowledge.countsByState.demonstrated_understanding} demonstrated (pending spaced review)
          </p>
        </div>

        <div className="rounded-2xl border border-cyan-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Weighted Accuracy &amp; Gain</span>
            <TrendingUp className="h-4 w-4 text-cyan-300" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {intel.weightedOverallAccuracyPct !== null
              ? `${intel.weightedOverallAccuracyPct}%`
              : "N/A"}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {intel.learningImprovement.averageTopicGainPct !== null
              ? `Avg retake gain: ${intel.learningImprovement.averageTopicGainPct >= 0 ? "+" : ""}${intel.learningImprovement.averageTopicGainPct}%`
              : "Retake a topic to measure improvement"}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Consistency ({intel.timeZone})</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {intel.consistency.consistencyScorePct}%
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {intel.consistency.currentStreakDays}d streak • {intel.consistency.activeDaysLast7}/7 days active
          </p>
        </div>

        <div className="rounded-2xl border border-sky-500/25 bg-slate-900/75 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Study Time</span>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {intel.studyTime.totalSeconds > 0
              ? formatStudyDuration(intel.studyTime.totalSeconds)
              : "0m"}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {intel.studyTime.last7DaysSeconds > 0
              ? `${formatStudyDuration(intel.studyTime.last7DaysSeconds)} in the last 7 days`
              : "Measured honestly in classroom"}
          </p>
        </div>
      </div>

      {/* Learning Goals Manager */}
      <section
        aria-label="Personal Learning Goals"
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
              <Target className="h-3.5 w-3.5" />
              <span>Learning Goals (Verified Understanding Only)</span>
            </span>
            <h2 className="mt-1 text-base font-bold text-white">
              Daily, Weekly, Chapter &amp; Subject Targets
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showCreateForm ? "Cancel" : "Add Learning Goal"}</span>
          </button>
        </div>

        {showCreateForm && (
          <form
            onSubmit={(e) => void handleSubmitGoal(e)}
            className="mt-4 grid gap-3 rounded-xl border border-cyan-500/30 bg-slate-950/90 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <label className="space-y-1 text-xs">
              <span className="text-slate-300">Goal Type</span>
              <select
                value={goalType}
                onChange={(e) => {
                  const next = e.target.value as LearningGoalType;
                  setGoalType(next);
                  setTargetValue(
                    next === "daily_topics"
                      ? 2
                      : next === "weekly_days"
                        ? 5
                        : next === "weekly_topics"
                          ? 6
                          : next === "personal_milestone"
                            ? 5
                            : 80
                  );
                }}
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
              >
                <option value="chapter_mastery">Chapter Mastery (%)</option>
                <option value="subject_target">Subject Target (%)</option>
                <option value="daily_topics">Daily Topics</option>
                <option value="weekly_days">Weekly Study Days</option>
                <option value="weekly_topics">Weekly Verified Topics</option>
                <option value="personal_milestone">Personal Mastery Milestone</option>
              </select>
            </label>

            {(goalType === "chapter_mastery" || goalType === "subject_target") && (
              <label className="space-y-1 text-xs">
                <span className="text-slate-300">Subject</span>
                <select
                  value={selectedSubjectSlug}
                  onChange={(e) => {
                    setSelectedSubjectSlug(e.target.value);
                    const s = subjects.find((x) => x.slug === e.target.value);
                    setSelectedChapterSlug(s?.chapters[0]?.slug ?? "");
                  }}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  {subjects.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {goalType === "chapter_mastery" && (
              <label className="space-y-1 text-xs">
                <span className="text-slate-300">Chapter</span>
                <select
                  value={selectedChapterSlug}
                  onChange={(e) => setSelectedChapterSlug(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  {chaptersForSubj.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.chapterNumber ? `Ch ${c.chapterNumber}: ` : ""}
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="space-y-1 text-xs">
              <span className="text-slate-300">
                Target ({goalType === "chapter_mastery" || goalType === "subject_target" ? "%" : "count"})
              </span>
              <input
                type="number"
                min={1}
                max={goalType === "weekly_days" ? 7 : goalType === "chapter_mastery" || goalType === "subject_target" ? 100 : 50}
                value={targetValue}
                onChange={(e) => setTargetValue(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
              />
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-slate-300">Custom Title (Optional)</span>
              <input
                type="text"
                maxLength={140}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Leave blank for automatic goal title"
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-300">Target Date (Optional)</span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
              />
            </label>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Save Goal"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...goalsOverview.activeGoals, ...goalsOverview.completedGoals].map(
            (item) => (
              <div
                key={item.goal.id}
                className={`rounded-xl border p-4 ${
                  item.isAchieved
                    ? "border-emerald-500/35 bg-emerald-500/5"
                    : "border-slate-800 bg-slate-950/75"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-cyan-300">
                      {item.goal.goal_type.replace("_", " ")}
                    </span>
                    <h3 className="mt-1 text-xs font-bold text-white">
                      {item.goal.title}
                    </h3>
                  </div>
                  {!item.isDefaultGoal && (
                    <button
                      type="button"
                      aria-label={`Delete goal ${item.goal.title}`}
                      onClick={() => void onDeleteGoal(item.goal)}
                      className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-slate-400">{item.unitLabel}</span>
                  <span className="font-bold text-white">
                    {item.currentValue} / {item.targetValue}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      item.isAchieved
                        ? "bg-emerald-400"
                        : "bg-gradient-to-r from-cyan-400 to-sky-500"
                    }`}
                    style={{ width: `${item.progressPct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  {item.statusDetail}
                </p>
              </div>
            )
          )}
        </div>
      </section>

      {/* Study Time + Confidence Calibration + 28-Day Local Consistency Heatmap */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">
                7-Day Focused Study Time
              </h3>
              <p className="text-xs text-slate-400">
                Active minutes recorded in {intel.timeZone}
              </p>
            </div>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>

          {!hasStudyMinutes ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
              No active study minutes recorded over the past 7 days yet. Classroom sessions track your real learning time automatically.
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-7 items-end gap-2">
              {intel.studyTime.dailyLast7Days.map((day) => {
                const h =
                  day.minutes > 0
                    ? Math.max(16, Math.round((day.minutes / maxStudyMins) * 100))
                    : 6;
                return (
                  <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-sky-300">
                      {day.minutes > 0 ? `${day.minutes}m` : ""}
                    </span>
                    <div className="flex h-24 w-full max-w-8 items-end rounded-lg bg-slate-950 p-1">
                      <div
                        className={`w-full rounded-md ${
                          day.minutes > 0
                            ? "bg-gradient-to-t from-sky-500 to-cyan-400"
                            : "bg-slate-800"
                        }`}
                        style={{ height: `${h}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-400">{day.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">
                28-Day Consistency Heatmap ({intel.timeZone})
              </h3>
              <p className="text-xs text-slate-400">
                Verified learning days in your local timezone
              </p>
            </div>
            <Gauge className="h-4 w-4 text-cyan-400" />
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
            {calendarDays.map((day) => {
              const cls =
                day.lessonsCount >= 2
                  ? "border-cyan-400 bg-cyan-400/80 text-slate-950 font-bold"
                  : day.lessonsCount === 1
                    ? "border-cyan-500/60 bg-cyan-500/35 text-cyan-100 font-semibold"
                    : "border-slate-800 bg-slate-950 text-slate-500";
              return (
                <div
                  key={day.dateKey}
                  title={`${day.label} (${day.dateKey}): ${day.lessonsCount} topic(s)`}
                  className={`flex h-8 items-center justify-center rounded-md border text-[10px] ${cls}`}
                >
                  {day.dateKey.slice(8, 10)}
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-200">
                Confidence Calibration
              </span>
              <span className="text-cyan-300 font-bold">
                {intel.confidenceTrend.calibrationAccuracyPct !== null
                  ? `${intel.confidenceTrend.calibrationAccuracyPct}% calibrated`
                  : "Needs ≥3 calibrated checks"}
              </span>
            </div>
            {intel.confidenceTrend.overconfidenceRatePct !== null && (
              <p className="mt-1 text-[11px] text-slate-400">
                High-confidence miss rate: {intel.confidenceTrend.overconfidenceRatePct}% across {intel.confidenceTrend.totalCalibratedChecks} checks.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Authentic Personal Learning Milestones (Zero XP Grinding) */}
      <section
        aria-label="Personal Learning Milestones"
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              Personal Learning Milestones
            </h3>
            <p className="text-xs text-slate-400">
              Earned purely through verified mastery, misconception repair, and steady consistency.
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-semibold text-cyan-200">
            {goalsOverview.unlockedMilestonesCount}/{goalsOverview.milestones.length} earned
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {goalsOverview.milestones.map((ms) => (
            <div
              key={ms.id}
              className={`rounded-xl border p-4 ${
                ms.unlocked
                  ? "border-emerald-500/35 bg-emerald-500/5"
                  : "border-slate-800 bg-slate-950/60 opacity-80"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{ms.title}</span>
                {ms.unlocked ? (
                  <Award className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{ms.description}</p>
              <p className="mt-2 text-[11px] font-medium text-cyan-200">
                {ms.evidenceText}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
