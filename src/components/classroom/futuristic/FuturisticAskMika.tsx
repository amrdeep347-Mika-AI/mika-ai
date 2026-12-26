"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  BookOpen,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Lightbulb,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import type { TeachingStrategy } from "@/lib/ai/adaptiveTutor";
import type { TeachingDecision } from "@/lib/teaching/schemas";
import type { AdaptiveExplanationPlan } from "@/lib/teaching/adaptiveExplanationSchemas";
import type { MisconceptionDiagnosisResult } from "@/lib/teaching/misconceptionSchemas";
import type { InteractiveDemoPlan } from "@/lib/teaching/interactiveTeachingSchemas";
import type { StudentUnderstandingReport } from "@/lib/teaching/verificationSchemas";
import type { TeacherMemorySnapshot } from "@/lib/teaching/teacherMemorySchemas";
import type { InteractiveSimulationId } from "@/lib/simulations/simulationCatalog";

export interface AskMikaChatMessage {
  role: "student" | "mika";
  text: string;
  strategyUsed?: TeachingStrategy;
  strategyLabel?: string;
  responseSource?: "gemini" | "cache" | "deterministic_fallback";
  microCheck?: {
    question: string;
    hint?: string;
  };
  teachingDecision?: TeachingDecision;
  adaptiveExplanationPlan?: AdaptiveExplanationPlan;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  interactiveDemoPlan?: InteractiveDemoPlan | null;
  verificationReport?: StudentUnderstandingReport | null;
  teacherMemorySnapshot?: TeacherMemorySnapshot | null;
  misconceptionAnalysis?: {
    classification:
      | "likely_conceptual_misconception"
      | "possible_careless_slip"
      | "insufficient_evidence";
    evidenceConfidence: "insufficient" | "moderate" | "strong";
    likelyGap: string | null;
    shouldAskDiagnosticQuestion: boolean;
    diagnosticPrompt: string;
  };
}

interface FuturisticAskMikaProps {
  messages: AskMikaChatMessage[];
  inputValue: string;
  loading: boolean;
  error: string;
  triedStrategiesCount?: number;
  onChangeInput: (val: string) => void;
  onSubmit: (e: FormEvent) => void;
  onQuickPrompt: (promptText: string, strategy?: TeachingStrategy) => void;
  onTryAnotherWay?: () => void;
  onRateStrategy?: (strategy: TeachingStrategy, helpful: boolean) => void;
  onLaunchSimulation?: (
    simulationId: InteractiveSimulationId,
    title: string,
    prompt: string
  ) => void;
  /** Wave 5.4 / AUDIT-05: Synchronize Mika's guided demo step onto board & lab controls. */
  onApplyDemoStep?: (plan: InteractiveDemoPlan, stepIndex: number) => void;
}

const QUICK_PROMPTS: ReadonlyArray<{
  label: string;
  prompt: string;
  strategy?: TeachingStrategy;
}> = [
  {
    label: "Visual analogy",
    prompt: "Explain this step using a simple visual analogy I can picture.",
    strategy: "visual_analogy",
  },
  {
    label: "Worked example",
    prompt: "Walk me through a clean worked example step by step.",
    strategy: "worked_example",
  },
  {
    label: "Compare concepts",
    prompt: "Compare this concept side by side with what students usually mix it up with.",
    strategy: "conceptual_comparison",
  },
  {
    label: "Guided discovery",
    prompt: "Give me one clue and help me discover the rule myself.",
    strategy: "guided_discovery",
  },
  {
    label: "Foundation basics",
    prompt: "Quickly refresh the earlier prerequisite concept before this step.",
    strategy: "prerequisite_revision",
  },
  {
    label: "Real-life example",
    prompt: "Give me a fun Indian real-life example for this concept.",
    strategy: "real_life_story",
  },
  {
    label: "Simpler micro-steps",
    prompt: "Explain this much simpler in tiny step-by-step parts.",
    strategy: "simpler_breakdown",
  },
  {
    label: "Samjhao simple Hindi mein",
    prompt: "Samjhao simple Hindi mein with one easy example.",
    strategy: "real_life_story",
  },
];

function getDiagnosisBadgeText(decision: TeachingDecision): {
  label: string;
  tone: string;
} {
  switch (decision.misconceptionState) {
    case "confirmed_misconception":
      return {
        label: "Confirmed conceptual repair — switching teaching approach",
        tone: "border-rose-300/30 bg-rose-500/15 text-rose-100",
      };
    case "likely_misconception":
      return {
        label: "Likely conceptual gap — let's clarify the exact rule",
        tone: "border-amber-300/30 bg-amber-500/15 text-amber-100",
      };
    case "possible_careless_error":
      return {
        label: "Possible quick slip — your core method looks on track",
        tone: "border-sky-300/30 bg-sky-500/15 text-sky-100",
      };
    case "demonstrated_understanding":
      return {
        label: "Reasoning verified — ready for a deeper extension",
        tone: "border-emerald-300/30 bg-emerald-500/15 text-emerald-100",
      };
    default:
      return {
        label: "Diagnostic check — share one step of your thinking so Mika targets the right spot",
        tone: "border-cyan-300/25 bg-cyan-500/10 text-cyan-100",
      };
  }
}

/**
 * Adaptive Ask Mika AI companion panel enhanced with Wave 5.1 Teaching Intelligence:
 * 11-strategy escalation, conservative 5-state diagnosis cues, partial-credit affirmation,
 * NCERT prerequisite bridge links, interactive simulation launches, and strategy feedback.
 */
export function FuturisticAskMika({
  messages,
  inputValue,
  loading,
  error,
  triedStrategiesCount = 0,
  onChangeInput,
  onSubmit,
  onQuickPrompt,
  onTryAnotherWay,
  onRateStrategy,
  onLaunchSimulation,
  onApplyDemoStep,
}: FuturisticAskMikaProps) {
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [ratedMessages, setRatedMessages] = useState<
    Record<number, "helpful" | "unhelpful">
  >({});
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      data-testid="ask-mika-panel"
      className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-500/[0.08] via-[#09172e]/90 to-indigo-500/[0.06] p-4 shadow-[inset_0_0_30px_rgba(34,211,238,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-cyan-200">
          <MessageCircle size={13} className="text-cyan-300" />
          Ask Mika — Adaptive AI Teacher
        </p>
        <div className="flex items-center gap-2">
          {onTryAnotherWay && (
            <button
              type="button"
              disabled={loading}
              onClick={onTryAnotherWay}
              className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-45"
              title="Mika switches to a brand-new explanation strategy instead of repeating"
            >
              <RefreshCw size={10} className={loading ? "animate-spin" : ""} />
              Still confused? Try another way
              {triedStrategiesCount > 0 ? ` (${Math.min(triedStrategiesCount, 11)}/11)` : ""}
            </button>
          )}
          <span className="hidden text-[10px] font-semibold text-slate-400 sm:inline">
            Hindi • English • Hinglish
          </span>
        </div>
      </div>

      {/* One-Tap Strategy Quick Prompts */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={loading}
            onClick={() => onQuickPrompt(item.prompt, item.strategy)}
            className="inline-flex items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 transition hover:border-cyan-300/50 hover:bg-cyan-400/20 disabled:opacity-45"
          >
            <Sparkles size={10} className="text-cyan-300" />
            {item.label}
          </button>
        ))}
      </div>

      {messages.length > 0 && (
        <div
          aria-live="polite"
          className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1 text-xs"
        >
          {messages.map((msg, i) => {
            const rating = ratedMessages[i];
            const decision = msg.teachingDecision;
            const adaptivePlan = msg.adaptiveExplanationPlan;
            const diagBadge = decision ? getDiagnosisBadgeText(decision) : null;
            return (
              <div
                key={i}
                className={`rounded-xl px-3 py-2.5 leading-5 ${
                  msg.role === "student"
                    ? "ml-6 border border-cyan-400/20 bg-cyan-400/15 text-cyan-50"
                    : "mr-4 border border-white/10 bg-slate-950/75 text-slate-100"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-black text-cyan-300">
                    {msg.role === "student" ? "You" : "Professor Mika"}
                  </span>
                  {msg.role === "mika" && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {msg.strategyLabel && (
                        <span
                          data-testid="mika-strategy-badge"
                          className="rounded-full border border-cyan-300/25 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
                        >
                          {msg.strategyLabel}
                        </span>
                      )}
                      {decision && (
                        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-300">
                          {decision.explanationComplexity.replace("_", " ")}
                        </span>
                      )}
                      {adaptivePlan?.strategySelection.modalityChanged && (
                        <span
                          data-testid="mika-modality-shift-badge"
                          className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-200"
                        >
                          New approach
                        </span>
                      )}
                      {adaptivePlan?.continuity.languageSwitchedMidExplanation && (
                        <span
                          data-testid="mika-lang-continuity-badge"
                          className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-bold text-emerald-200"
                        >
                          Context preserved ({adaptivePlan.continuity.language})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {msg.role === "mika" &&
                  decision &&
                  (msg.misconceptionAnalysis ||
                    decision.misconceptionState !== "insufficient_evidence") &&
                  diagBadge && (
                    <p
                      data-testid="mika-diagnosis-cue"
                      className={`mt-1.5 rounded-lg border px-2.5 py-1 text-[10px] ${diagBadge.tone}`}
                    >
                      {diagBadge.label}
                    </p>
                  )}

                {msg.role === "mika" &&
                  !decision &&
                  msg.misconceptionAnalysis && (
                    <p className="mt-1.5 rounded-lg border border-amber-300/20 bg-amber-400/10 px-2.5 py-1 text-[10px] text-amber-100">
                      {msg.misconceptionAnalysis.classification ===
                      "insufficient_evidence"
                        ? "Diagnostic check: share how you worked this out so Mika targets the exact spot."
                        : msg.misconceptionAnalysis.classification ===
                            "possible_careless_slip"
                          ? "Possible quick slip (unconfirmed) — double-check the wording before moving on."
                          : "Targeted misconception repair based on your answer evidence."}
                    </p>
                  )}

                {msg.role === "mika" &&
                  decision &&
                  decision.preservedCorrectParts.length > 0 && (
                    <p className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[10px] text-emerald-100">
                      <CheckCircle2
                        size={11}
                        className="mt-0.5 shrink-0 text-emerald-300"
                      />
                      <span>
                        <strong className="font-bold">What you got right:</strong>{" "}
                        {decision.preservedCorrectParts[0]}
                      </span>
                    </p>
                  )}

                {msg.role === "mika" && decision?.strategySwitchReason && (
                  <p className="mt-1 text-[10px] italic text-cyan-200/80">
                    {decision.strategySwitchReason}
                  </p>
                )}

                {msg.role === "mika" &&
                  adaptivePlan &&
                  !adaptivePlan.dialoguePlan.revealAnswerNow && (
                    <p
                      data-testid="mika-guided-mode-cue"
                      className="mt-1 text-[10px] font-semibold text-indigo-200/90"
                    >
                      Guided reasoning step — try reasoning with the clue before revealing the answer.
                    </p>
                  )}

                <p className="mt-1.5">{msg.text}</p>

                {msg.role === "mika" &&
                  adaptivePlan?.visualPlan.fallbackNote && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      {adaptivePlan.visualPlan.fallbackNote}
                    </p>
                  )}

                {/* Wave 5.3 Structured Misconception Diagnosis (Preserves Uncertainty Clearly) */}
                {msg.role === "mika" &&
                  msg.misconceptionDiagnosis &&
                  (msg.misconceptionDiagnosis.hasActiveMisconception ||
                    msg.misconceptionDiagnosis.rootCauseCategory ===
                      "insufficient_evidence" ||
                    msg.misconceptionDiagnosis.selfReportedUnderstandingRejected) && (
                    <div
                      data-testid="mika-misconception-card"
                      className="mt-2 space-y-1 rounded-lg border border-amber-300/25 bg-amber-500/[0.08] px-2.5 py-2 text-[10px] text-amber-100"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold uppercase tracking-wide text-amber-200">
                          {msg.misconceptionDiagnosis.rootCauseCategory ===
                            "insufficient_evidence" ||
                          msg.misconceptionDiagnosis.confidence === "low"
                            ? "Diagnostic check — uncertainty preserved"
                            : `Pinpointed gap: ${String(
                                msg.misconceptionDiagnosis.rootCauseCategory ?? "concept"
                              ).replace(/_/g, " ")}`}
                        </span>
                        <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2 py-0.5 text-[9px] font-semibold">
                          Confidence: {msg.misconceptionDiagnosis.confidence}
                        </span>
                      </div>
                      {msg.misconceptionDiagnosis.selfReportedUnderstandingRejected && (
                        <p
                          data-testid="mika-self-report-guard"
                          className="text-amber-200"
                        >
                          Saying &ldquo;I understand&rdquo; is a great sign — let&apos;s confirm it with one quick check!
                        </p>
                      )}
                      {msg.misconceptionDiagnosis.correctionPlan.pinpointedStep
                        .preservedValidStep && (
                        <p className="text-emerald-200">
                          <strong>Valid part kept:</strong>{" "}
                          {
                            msg.misconceptionDiagnosis.correctionPlan.pinpointedStep
                              .preservedValidStep
                          }
                        </p>
                      )}
                      {msg.misconceptionDiagnosis.correctionPlan.pinpointedStep
                        .detectedFlaw && (
                        <p className="text-amber-100">
                          <strong>Exact step to repair:</strong>{" "}
                          {
                            msg.misconceptionDiagnosis.correctionPlan.pinpointedStep
                              .detectedFlaw
                          }
                        </p>
                      )}
                      {msg.misconceptionDiagnosis.correctionPlan.counterexample && (
                        <p className="text-slate-200">
                          <strong>Quick counterexample:</strong>{" "}
                          {msg.misconceptionDiagnosis.correctionPlan.counterexample}
                        </p>
                      )}
                    </div>
                  )}

                {/* Wave 5.4 Synchronized Visual & Student Interaction Cue (Respects Reduced Motion) */}
                {msg.role === "mika" &&
                  msg.interactiveDemoPlan &&
                  msg.interactiveDemoPlan.visualNeeded &&
                  msg.interactiveDemoPlan.primaryInteraction && (
                    <div
                      data-testid="mika-interactive-demo-card"
                      className="mt-2 space-y-1.5 rounded-lg border border-cyan-300/20 bg-cyan-500/[0.06] px-2.5 py-2 text-[10px] text-cyan-100"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold uppercase tracking-wide text-cyan-200">
                          Interactive step:{" "}
                          {msg.interactiveDemoPlan.primaryInteraction.mode.replace(/_/g, " ")}
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] font-semibold text-slate-300">
                          {msg.interactiveDemoPlan.performanceTier === "reduced_motion_static"
                            ? "Reduced-motion static"
                            : msg.interactiveDemoPlan.performanceTier === "balanced_30fps"
                              ? "Balanced 30 FPS"
                              : `${msg.interactiveDemoPlan.synchronizedSteps.length} synced cues`}
                        </span>
                      </div>
                      <p className="text-slate-200">
                        {msg.interactiveDemoPlan.primaryInteraction.prompt}
                      </p>
                      {msg.interactiveDemoPlan.synchronizedSteps.length > 0 &&
                        onApplyDemoStep && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {msg.interactiveDemoPlan.synchronizedSteps
                              .slice(0, 4)
                              .map((syncStep, stepIdx) => (
                                <button
                                  key={syncStep.stepIndex}
                                  type="button"
                                  data-testid={`mika-sync-step-btn-${stepIdx}`}
                                  onClick={() =>
                                    onApplyDemoStep(msg.interactiveDemoPlan!, stepIdx)
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-cyan-300/35 bg-cyan-400/15 px-2 py-0.5 text-[10px] font-bold text-cyan-100 transition hover:bg-cyan-400/25"
                                >
                                  Step {syncStep.stepIndex + 1}
                                  {syncStep.simulationControlPatch ? " • Apply Lab" : " • Sync Board"}
                                </button>
                              ))}
                          </div>
                        )}
                    </div>
                  )}

                {/* Wave 5.5 Auditable Understanding Verification Status (Verified vs Practice-Only) */}
                {msg.role === "mika" && msg.verificationReport && (
                  <div
                    data-testid="mika-verification-report-card"
                    className="mt-2 space-y-1 rounded-lg border border-indigo-300/25 bg-indigo-500/[0.08] px-2.5 py-2 text-[10px] text-indigo-100"
                  >
                    {(() => {
                      const vr = msg.verificationReport;
                      const isUnattested = vr.evidenceAuditTrail.some(
                        (e) => e.signal === "unattested_turn_mastery_blocked"
                      );
                      const state = vr.masteryAudit.verifiedMasteryState;
                      const badgeLabel = isUnattested
                        ? "Practice only (unverified turn)"
                        : vr.masteryAudit.recallOnlyBlocked
                          ? "Recall only — explain why to verify"
                          : state === "mastered"
                            ? "Server-verified mastery"
                            : state === "demonstrated_understanding"
                              ? "Verified understanding (spaced check next)"
                              : `Verification status: ${state.replace(/_/g, " ")}`;
                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span
                              data-testid="mika-verification-badge"
                              className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${
                                !isUnattested &&
                                (state === "mastered" ||
                                  state === "demonstrated_understanding")
                                  ? "border-emerald-300/35 bg-emerald-500/15 text-emerald-200"
                                  : "border-indigo-300/30 bg-indigo-400/15 text-indigo-100"
                              }`}
                            >
                              {badgeLabel}
                            </span>
                            <span className="text-[9px] text-slate-300">
                              Level {vr.nextProbe.levelRank}/6 •{" "}
                              {vr.nextProbe.level.replace(/_/g, " ")}
                            </span>
                          </div>
                          {vr.masteryAudit.promotionBlockers[0] && (
                            <p className="text-slate-300">
                              {vr.masteryAudit.promotionBlockers[0]}
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* Wave 5.6 Transparent Teacher Memory Indicator (Links to Student Inspect/Reset Controls) */}
                {msg.role === "mika" &&
                  msg.teacherMemorySnapshot &&
                  msg.teacherMemorySnapshot.available && (
                    <div
                      data-testid="mika-teacher-memory-chip"
                      className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-slate-300"
                    >
                      <span>
                        Guided by your verified study memory (
                        {msg.teacherMemorySnapshot.observedFacts.length} verified fact
                        {msg.teacherMemorySnapshot.observedFacts.length === 1 ? "" : "s"})
                      </span>
                      <Link
                        href="/dashboard?section=profile"
                        className="font-bold text-cyan-300 underline-offset-2 hover:underline"
                      >
                        Inspect / Reset
                      </Link>
                    </div>
                  )}

                {/* Wave 5.1 Classroom Integrations: Recommended Existing Simulation & Prerequisite Link */}
                {msg.role === "mika" &&
                  decision &&
                  (decision.recommendedSimulationId ||
                    decision.prerequisiteTarget) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {decision.recommendedSimulationId &&
                        decision.recommendedSimulationTitle &&
                        onLaunchSimulation && (
                          <button
                            type="button"
                            data-testid="mika-launch-sim-btn"
                            onClick={() =>
                              onLaunchSimulation(
                                decision.recommendedSimulationId as InteractiveSimulationId,
                                decision.recommendedSimulationTitle!,
                                decision.recommendedSimulationPrompt ??
                                  decision.recommendedSimulationTitle!
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/40 bg-cyan-400/15 px-2.5 py-1 text-[10px] font-bold text-cyan-100 transition hover:bg-cyan-400/25"
                          >
                            <FlaskConical size={11} className="text-cyan-300" />
                            Try in {decision.recommendedSimulationTitle}
                          </button>
                        )}
                      {decision.requiresPrerequisiteRevision &&
                        decision.prerequisiteTarget && (
                          <Link
                            href={decision.prerequisiteTarget.href}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[10px] font-bold text-amber-100 transition hover:bg-amber-400/25"
                          >
                            <BookOpen size={11} className="text-amber-300" />
                            Review Class {decision.prerequisiteTarget.classNumber}:{" "}
                            {decision.prerequisiteTarget.chapterName}
                          </Link>
                        )}
                    </div>
                  )}

                {msg.role === "mika" && msg.microCheck?.question && (
                  <div className="mt-2 rounded-lg border border-indigo-300/20 bg-indigo-500/10 p-2.5 text-[11px]">
                    <p className="flex items-start gap-1.5 font-semibold text-indigo-100">
                      <Lightbulb
                        size={12}
                        className="mt-0.5 shrink-0 text-amber-300"
                      />
                      <span>
                        {decision?.requiresDiagnosticQuestion
                          ? "Focused Check: "
                          : "Quick Check: "}
                        {msg.microCheck.question}
                      </span>
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3">
                      {msg.microCheck.hint &&
                        (revealedHints[i] ? (
                          <p className="text-[10px] text-amber-200">
                            Hint: {msg.microCheck.hint}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedHints((prev) => ({ ...prev, [i]: true }))
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-300 hover:text-cyan-200"
                          >
                            <HelpCircle size={10} />
                            Show hint
                          </button>
                        ))}
                      <button
                        type="button"
                        onClick={() => inputRef.current?.focus()}
                        className="text-[10px] font-bold text-indigo-200 hover:text-white"
                      >
                        Reply with your thinking →
                      </button>
                    </div>
                  </div>
                )}

                {msg.role === "mika" && msg.strategyUsed && onRateStrategy && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[10px] text-slate-400">
                    <span>Did this teaching style click?</span>
                    {rating ? (
                      <span
                        className={`font-semibold ${
                          rating === "helpful"
                            ? "text-emerald-300"
                            : "text-amber-200"
                        }`}
                      >
                        {rating === "helpful"
                          ? "Saved — Mika will prioritize this style!"
                          : "Got it — switching to a new explanation style."}
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRatedMessages((prev) => ({
                              ...prev,
                              [i]: "helpful",
                            }));
                            onRateStrategy(msg.strategyUsed!, true);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 font-semibold text-emerald-200 hover:bg-emerald-400/20"
                        >
                          <ThumbsUp size={10} />
                          Helped
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => {
                            setRatedMessages((prev) => ({
                              ...prev,
                              [i]: "unhelpful",
                            }));
                            onRateStrategy(msg.strategyUsed!, false);
                            onTryAnotherWay?.();
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-semibold text-amber-200 hover:bg-amber-400/20 disabled:opacity-45"
                        >
                          <ThumbsDown size={10} />
                          Still unclear
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-200"
        >
          {error}
        </p>
      )}

      <form onSubmit={onSubmit} className="mt-3 flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => onChangeInput(e.target.value)}
          placeholder="Ask Mika or share your thinking step (English, Hindi, or Hinglish)..."
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2.5 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400/50 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !inputValue.trim()}
          aria-label="Send question to Mika"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2.5 text-xs font-black text-slate-950 transition hover:brightness-110 disabled:opacity-40"
        >
          {loading ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <Send size={13} />
          )}
          Ask
        </button>
      </form>
    </div>
  );
}
