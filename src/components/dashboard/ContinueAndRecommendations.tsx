"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Clock, Play, Sparkles } from "lucide-react";
import type {
  ContinueLearningTarget,
  MikaRecommendation,
} from "@/lib/dashboard/analytics";
import type {
  NextBestActionKind,
  NextBestLearningActivity,
} from "@/lib/intelligence/nextBestActivity";

interface ContinueAndRecommendationsProps {
  continueTarget: ContinueLearningTarget | null;
  recommendations: MikaRecommendation[];
  nextBestActivities?: NextBestLearningActivity[];
  onExploreCurriculum: () => void;
  onOpenPracticeCenter?: () => void;
}

const TAG_COLORS: Record<MikaRecommendation["kind"], string> = {
  resume_lesson: "border-cyan-500/35 bg-cyan-500/10 text-cyan-200",
  revise_weak_topic: "border-rose-500/35 bg-rose-500/10 text-rose-200",
  spaced_revision: "border-amber-500/35 bg-amber-500/10 text-amber-200",
  next_chapter_topic: "border-sky-500/35 bg-sky-500/10 text-sky-200",
  start_subject: "border-emerald-500/35 bg-emerald-500/10 text-emerald-200",
  first_lesson: "border-cyan-500/35 bg-cyan-500/10 text-cyan-200",
};

const NEXT_BEST_BADGE_COLORS: Record<NextBestActionKind, string> = {
  review_misconception: "border-rose-500/40 bg-rose-500/15 text-rose-200",
  complete_prerequisite: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  revise_earlier_concept: "border-amber-400/35 bg-amber-400/10 text-amber-100",
  practice_weak_area: "border-rose-400/35 bg-rose-400/10 text-rose-200",
  take_mastery_assessment: "border-cyan-400/35 bg-cyan-400/15 text-cyan-200",
  attempt_harder_exercise: "border-emerald-400/35 bg-emerald-400/15 text-emerald-200",
  continue_next_concept: "border-sky-400/35 bg-sky-400/10 text-sky-200",
};

export function ContinueAndRecommendations({
  continueTarget,
  recommendations,
  nextBestActivities = [],
  onExploreCurriculum,
  onOpenPracticeCenter,
}: ContinueAndRecommendationsProps) {
  const useWave2 = nextBestActivities.length > 0;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Prominent Continue Learning Card */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Play className="h-3.5 w-3.5" />
              <span>Continue Learning</span>
            </span>
            {continueTarget?.source === "in-progress" && (
              <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">
                In Progress
              </span>
            )}
          </div>

          {continueTarget ? (
            <div className="mt-4 space-y-3">
              <div className="text-xs font-medium text-slate-400">
                Class {continueTarget.classNumber} • {continueTarget.subjectName}
              </div>
              <h2 className="text-xl font-bold text-white">
                {continueTarget.topicName}
              </h2>
              <p className="text-sm text-slate-300">
                Chapter:{" "}
                <span className="text-slate-100">{continueTarget.chapterName}</span>
              </p>

              {continueTarget.source === "in-progress" &&
              continueTarget.totalSteps !== null &&
              continueTarget.stepIndex !== null ? (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>
                      Paused at Step {continueTarget.stepIndex + 1} of{" "}
                      {continueTarget.totalSteps}
                    </span>
                    <span className="font-semibold text-cyan-300">
                      {continueTarget.progressPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-500"
                      style={{ width: `${continueTarget.progressPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs text-slate-300">
                  {continueTarget.lastCompletedTitle
                    ? `Up next after completing "${continueTarget.lastCompletedTitle}".`
                    : "Recommended starting topic in your enrolled CBSE syllabus."}
                </div>
              )}

              {continueTarget.lastActivityAt && (
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    Last activity:{" "}
                    {new Date(continueTarget.lastActivityAt).toLocaleDateString(
                      "en-IN",
                      {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-4 text-sm text-slate-400">
              No curriculum topics loaded for this class yet. Browse all boards and
              classes to start.
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {continueTarget ? (
            <Link
              href={continueTarget.href}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              <span>
                {continueTarget.source === "in-progress"
                  ? "Resume at Saved Step"
                  : "Open Classroom"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}
          <button
            type="button"
            onClick={onExploreCurriculum}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Switch Topic</span>
          </button>
        </div>
      </div>

      {/* Explainable Next Best Learning Activities */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Next Best Learning Activities</span>
            </span>
            <h2 className="mt-1 text-lg font-bold text-white">
              Recommended for You Right Now
            </h2>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-[11px] text-slate-400">
            Evidence-based • Mastery &amp; prerequisites
          </span>
        </div>

        {useWave2 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {nextBestActivities.slice(0, 4).map((act) => (
              <div
                key={act.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 transition hover:border-cyan-500/40"
              >
                <div>
                  <span
                    className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${NEXT_BEST_BADGE_COLORS[act.kind]}`}
                  >
                    {act.badge}
                  </span>
                  <h3 className="mt-2 line-clamp-1 text-sm font-bold text-white">
                    {act.title}
                  </h3>
                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-300">
                    {act.explanation}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                  {act.targetDashboardTab === "practice" && onOpenPracticeCenter ? (
                    <button
                      type="button"
                      onClick={onOpenPracticeCenter}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
                    >
                      <span>{act.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <Link
                      href={act.href}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
                    >
                      <span>{act.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : recommendations.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-5 text-sm text-slate-400">
            Complete a lesson or start exploring subjects in My Curriculum to unlock
            targeted revision tips.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 transition hover:border-cyan-500/40"
              >
                <div>
                  <span
                    className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${TAG_COLORS[rec.kind]}`}
                  >
                    {rec.tag}
                  </span>
                  <h3 className="mt-2 line-clamp-1 text-sm font-bold text-white">
                    {rec.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                    {rec.reason}
                  </p>
                </div>
                <Link
                  href={rec.href}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
                >
                  <span>{rec.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
