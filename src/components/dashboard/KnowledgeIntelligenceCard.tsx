"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Compass,
  Gauge,
  Layers,
  Sparkles,
} from "lucide-react";
import { getStrategyLabel } from "@/lib/ai/adaptiveTutor";
import type { StudentKnowledgeProfile } from "@/lib/intelligence/knowledgeProfile";

interface KnowledgeIntelligenceCardProps {
  profile: StudentKnowledgeProfile;
  onOpenPractice: () => void;
}

export function KnowledgeIntelligenceCard({
  profile,
  onOpenPractice,
}: KnowledgeIntelligenceCardProps) {
  const { countsByState, totalStudiedTopics, preferredStrategies, prerequisiteGaps } =
    profile;

  const stateTiles = [
    {
      label: "Mastered",
      count: countsByState.mastered,
      desc: "90%+ confirmed via spaced review, 0 unresolved mistakes",
      color: "border-emerald-500/35 bg-emerald-500/10 text-emerald-200",
    },
    {
      label: "Demonstrated",
      count: countsByState.demonstrated_understanding,
      desc: "70%+ check — confirm with spaced review",
      color: "border-cyan-500/35 bg-cyan-500/10 text-cyan-200",
    },
    {
      label: "Needs Support",
      count: countsByState.completed_unverified,
      desc: "Below 70%, high-confidence trap, or 2+ unresolved mistakes",
      color: "border-rose-500/35 bg-rose-500/10 text-rose-200",
    },
    {
      label: "Attempted",
      count: countsByState.attempted,
      desc: "Lesson started; graded check pending",
      color: "border-amber-500/35 bg-amber-500/10 text-amber-200",
    },
  ];

  return (
    <section
      aria-label="Student Knowledge Intelligence Profile"
      className="rounded-2xl border border-cyan-500/20 bg-slate-900/75 p-5 shadow-lg space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            <Brain className="h-3.5 w-3.5" />
            Student Knowledge Profile • Class {profile.classNumber}
          </span>
          <h2 className="mt-1 text-lg font-bold text-white">
            Evidence-Based Mastery &amp; Concept Map
          </h2>
          <p className="text-xs text-slate-400">
            Mika separates finishing a lesson from true mastery using your actual quiz accuracy, confidence, and spaced reviews.
          </p>
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-semibold text-slate-300">
          {totalStudiedTopics} studied topic{totalStudiedTopics === 1 ? "" : "s"}
        </span>
      </div>

      {/* 4-State Mastery Breakdown */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stateTiles.map((tile) => (
          <div
            key={tile.label}
            className={`rounded-xl border p-3.5 ${tile.color}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">{tile.label}</span>
              <span className="text-xl font-black text-white">{tile.count}</span>
            </div>
            <p className="mt-1 text-[11px] opacity-85">{tile.desc}</p>
          </div>
        ))}
      </div>

      {/* Learned Teaching Style + Confidence Calibration + Prerequisite Gaps */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Preferred Teaching Strategies */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-200">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            What Helps You Learn Best
          </p>
          {preferredStrategies.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {preferredStrategies.slice(0, 4).map((st) => (
                <span
                  key={st}
                  className="rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-100"
                >
                  {getStrategyLabel(st)}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              No strategy preferences recorded yet. Tap &quot;Helped&quot; on Mika&apos;s classroom explanations so Mika adapts to your favorite learning style.
            </p>
          )}
        </div>

        {/* Confidence Calibration */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-200">
            <Gauge className="h-3.5 w-3.5 text-sky-300" />
            Confidence Calibration
          </p>
          {profile.totalCalibratedChecks > 0 ? (
            <div className="mt-2.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-emerald-300">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confident &amp; Correct
                </span>
                <span className="font-bold">
                  {profile.confidenceCalibration.confidentCorrect}
                </span>
              </div>
              <div className="flex items-center justify-between text-rose-300">
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  High-Confidence Traps
                </span>
                <span className="font-bold">
                  {profile.confidenceCalibration.confidentWrong}
                </span>
              </div>
              <div className="flex items-center justify-between text-amber-200">
                <span className="inline-flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5" />
                  Lucky / Unsure Correct
                </span>
                <span className="font-bold">
                  {profile.confidenceCalibration.unsureCorrect}
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Rate how sure you feel during quiz checks to track confident mastery vs hidden exam traps.
            </p>
          )}
        </div>

        {/* Prerequisite Foundation Intelligence */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
            <Compass className="h-3.5 w-3.5 text-amber-300" />
            NCERT Prerequisite Intelligence
          </p>
          {prerequisiteGaps.length > 0 ? (
            <ul className="mt-2.5 space-y-2 text-xs">
              {prerequisiteGaps.slice(0, 2).map((item) => (
                <li
                  key={`${item.targetChapterName}-${item.gap.prerequisite.id}`}
                  className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-2"
                >
                  <p className="font-semibold text-amber-100">
                    {item.gap.prerequisite.conceptLabel} (Class{" "}
                    {item.gap.prerequisite.classNumber})
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    Supports {item.targetChapterName}
                  </p>
                  <Link
                    href={item.gap.prerequisite.href}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 hover:text-cyan-200"
                  >
                    Refresh Foundation <ArrowRight className="h-3 w-3" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {profile.conceptsNeedingWork.length > 0
                ? "No lower-class prerequisite blockers detected yet—focus on targeted practice."
                : "No prerequisite gaps detected. If a chapter ever feels tough, Mika will automatically surface earlier NCERT foundations here."}
            </p>
          )}
          {profile.repeatedMistakes.length > 0 && (
            <button
              type="button"
              onClick={onOpenPractice}
              className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:text-amber-200"
            >
              Review {profile.repeatedMistakes.length} repeated mistake
              {profile.repeatedMistakes.length === 1 ? "" : "s"} →
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
