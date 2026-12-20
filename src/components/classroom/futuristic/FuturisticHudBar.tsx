"use client";

import {
  Award,
  CheckCircle2,
  Coins,
  Flame,
  Lightbulb,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  LESSON_TIMELINE_PHASES,
  type LessonTimelinePhase,
} from "@/lib/classroom/lessonTimelineOrchestrator";

export type ClassroomJourneyStage =
  | "welcome"
  | "concept"
  | "examples"
  | "practice"
  | "quiz"
  | "complete";

interface FuturisticHudBarProps {
  completedTopicCount: number;
  totalTopicsCount: number;
  xp: number;
  coins: number;
  streakDays: number;
  lessonLoaded: boolean;
  hasExamples: boolean;
  hasPractice: boolean;
  currentStage: ClassroomJourneyStage;
  currentStep: number;
  totalSteps: number;
  activeTimelinePhase?: LessonTimelinePhase;
  mikaPromptBanner?: string | null;
  onSelectStage?: (stage: ClassroomJourneyStage) => void;
}

function resolveRankBadge(xp: number, completedCount: number): string {
  if (completedCount >= 10 || xp >= 500) return "Star Scholar";
  if (completedCount >= 5 || xp >= 250) return "Concept Explorer";
  if (completedCount >= 1 || xp >= 60) return "Rising Learner";
  return "Space Cadet";
}

/**
 * Displays student gamification metrics (XP, Coins, Streak, Rank Badge, Progress Ring)
 * and the interactive 6-stage learning journey stepper.
 */
export function FuturisticHudBar({
  completedTopicCount,
  totalTopicsCount,
  xp,
  coins,
  streakDays,
  lessonLoaded,
  hasExamples,
  hasPractice,
  currentStage,
  currentStep,
  totalSteps,
  activeTimelinePhase,
  mikaPromptBanner,
  onSelectStage,
}: FuturisticHudBarProps) {
  const safeTotal = Math.max(1, totalTopicsCount);
  const chapterPct = Math.min(
    100,
    Math.round((completedTopicCount / safeTotal) * 100)
  );
  const ringRadius = 16;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (chapterPct / 100) * ringCircumference;
  const rankBadge = resolveRankBadge(xp, completedTopicCount);

  const journeyItems: Array<{
    id: ClassroomJourneyStage;
    label: string;
    enabled: boolean;
    active: boolean;
    completed: boolean;
  }> = [
    {
      id: "welcome",
      label: "Meet Mika",
      enabled: true,
      active: currentStage === "welcome",
      completed: lessonLoaded,
    },
    {
      id: "concept",
      label:
        lessonLoaded && totalSteps > 0
          ? `Learn (${currentStep + 1}/${totalSteps})`
          : "Learn Concept",
      enabled: lessonLoaded,
      active: currentStage === "concept",
      completed:
        currentStage === "examples" ||
        currentStage === "practice" ||
        currentStage === "quiz" ||
        currentStage === "complete",
    },
    ...(hasExamples
      ? [
          {
            id: "examples" as const,
            label: "Examples Lab",
            enabled: lessonLoaded,
            active: currentStage === "examples",
            completed:
              currentStage === "quiz" || currentStage === "complete",
          },
        ]
      : []),
    ...(hasPractice
      ? [
          {
            id: "practice" as const,
            label: "Practice",
            enabled: lessonLoaded,
            active: currentStage === "practice",
            completed:
              currentStage === "quiz" || currentStage === "complete",
          },
        ]
      : []),
    {
      id: "quiz",
      label: "Quiz Check",
      enabled: lessonLoaded,
      active: currentStage === "quiz",
      completed: currentStage === "complete",
    },
    {
      id: "complete",
      label: "Celebrate",
      enabled: currentStage === "complete",
      active: currentStage === "complete",
      completed: currentStage === "complete",
    },
  ];

  return (
    <div className="mb-4 space-y-3">
      {/* Top Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/15 bg-[#0a1830]/80 px-4 py-2.5 shadow-[0_8px_30px_rgba(2,6,23,0.45)] backdrop-blur-xl">
        {/* Progress Ring */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center">
            <svg
              className="h-10 w-10 -rotate-90"
              viewBox="0 0 40 40"
              aria-hidden="true"
            >
              <circle
                cx="20"
                cy="20"
                r={ringRadius}
                fill="none"
                stroke="rgba(148,163,184,0.18)"
                strokeWidth="3.5"
              />
              <circle
                cx="20"
                cy="20"
                r={ringRadius}
                fill="none"
                stroke="url(#hudRingGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700 motion-reduce:transition-none"
              />
              <defs>
                <linearGradient id="hudRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#60a5fa" />
                </linearGradient>
              </defs>
            </svg>
            <span className="absolute text-[10px] font-black text-cyan-200">
              {chapterPct}%
            </span>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300/80">
              Chapter Progress
            </p>
            <p className="text-xs font-extrabold text-white">
              {completedTopicCount} / {totalTopicsCount} topics completed
            </p>
          </div>
        </div>

        {/* Rewards & Streak Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/20 bg-amber-400/10 px-2.5 py-1.5 text-xs font-bold text-amber-200"
            title="Total Experience Points"
          >
            <Zap size={13} className="text-amber-300" />
            <span>{xp} XP</span>
          </div>

          <div
            className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/20 bg-yellow-300/10 px-2.5 py-1.5 text-xs font-bold text-yellow-100"
            title="Mika Reward Coins"
          >
            <Coins size={13} className="text-yellow-300" />
            <span>{coins}</span>
          </div>

          <div
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-400/20 bg-orange-500/10 px-2.5 py-1.5 text-xs font-bold text-orange-200"
            title="Learning Streak"
          >
            <Flame size={13} className="text-orange-400" />
            <span>{streakDays}d streak</span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-1.5 text-xs font-bold text-cyan-200">
            <Award size={13} className="text-cyan-300" />
            <span>{rankBadge}</span>
          </div>
        </div>
      </div>

      {/* Smart Lesson Journey Stepper */}
      <nav
        aria-label="Lesson learning journey"
        className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#08152b]/75 p-1.5 backdrop-blur-xl"
      >
        {journeyItems.map((item, idx) => {
          const interactive = item.enabled && Boolean(onSelectStage);
          return (
            <button
              key={item.id}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && onSelectStage?.(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                item.active
                  ? "bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.28)]"
                  : item.completed
                    ? "border border-emerald-400/25 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/15"
                    : item.enabled
                      ? "border border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/30 hover:text-white"
                      : "cursor-default border border-transparent text-slate-500"
              }`}
            >
              {item.completed && !item.active ? (
                <CheckCircle2 size={12} className="text-emerald-300" />
              ) : (
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black ${
                    item.active
                      ? "bg-slate-950/20 text-slate-950"
                      : "bg-white/10 text-slate-300"
                  }`}
                >
                  {idx + 1}
                </span>
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Wave 3 Intelligent 7-Phase Lesson Timeline Strip */}
      {lessonLoaded && activeTimelinePhase && (
        <div
          data-testid="intelligent-lesson-timeline"
          data-active-phase={activeTimelinePhase}
          aria-label="Lesson teaching timeline phases"
          className="flex items-center gap-1 overflow-x-auto rounded-xl border border-cyan-400/15 bg-slate-950/65 px-2.5 py-1.5 text-[10px]"
        >
          {LESSON_TIMELINE_PHASES.map((phase, idx) => {
            const activeIdx = LESSON_TIMELINE_PHASES.findIndex(
              (p) => p.id === activeTimelinePhase
            );
            const isActive = phase.id === activeTimelinePhase;
            const isDone = idx < activeIdx;
            return (
              <div key={phase.id} className="flex shrink-0 items-center gap-1">
                <span
                  title={phase.description}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                    isActive
                      ? "border border-cyan-300/50 bg-cyan-400/20 text-cyan-100"
                      : isDone
                        ? "text-emerald-300/90"
                        : "text-slate-500"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive
                        ? "bg-cyan-300"
                        : isDone
                          ? "bg-emerald-400"
                          : "bg-slate-600"
                    }`}
                  />
                  {phase.shortLabel}
                </span>
                {idx < LESSON_TIMELINE_PHASES.length - 1 && (
                  <span className="text-slate-600" aria-hidden="true">
                    →
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Context-Aware Mika Encouraging Toast */}
      {mikaPromptBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-2xl border border-cyan-300/25 bg-gradient-to-r from-cyan-500/15 via-blue-500/10 to-indigo-500/10 px-4 py-2 text-xs font-semibold text-cyan-100 shadow-sm"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-400/20 text-cyan-200">
            {currentStage === "complete" || currentStage === "quiz" ? (
              <Sparkles size={13} />
            ) : (
              <Lightbulb size={13} />
            )}
          </span>
          <span>{mikaPromptBanner}</span>
        </div>
      )}
    </div>
  );
}
