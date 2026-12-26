"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { MousePointerClick, Sparkles } from "lucide-react";
import type { Lesson, TeachingStep } from "@/lib/ai/types";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import { compileStepToVisualScene } from "@/lib/whiteboard/lessonVisualCompiler";
import type { BoardHighlightSignal } from "@/lib/whiteboard/boardAnnotationEngine";
import type { InteractiveSimulationId } from "@/lib/simulations/simulationCatalog";
import type { InteractiveDemoPlan } from "@/lib/teaching/interactiveTeachingSchemas";
import { IntelligentTeachingBoard } from "./IntelligentTeachingBoard";

const LazyInteractiveSimulationLab = dynamic(
  () =>
    import("@/components/classroom/interactive/InteractiveSimulationLab").then(
      (mod) => mod.InteractiveSimulationLab
    ),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-2xl border border-cyan-300/15 bg-slate-950/60 p-4 text-xs text-slate-400">
        Loading interactive simulation lab…
      </div>
    ),
  }
);

interface InteractiveLearningCanvasProps {
  subjectName?: string;
  chapterName?: string;
  topicName?: string;
  step: TeachingStep;
  stepIndex: number;
  totalSteps: number;
  lesson: Lesson;
  language?: LessonLanguage;
  speechLines?: string[];
  speechLineIndex?: number;
  speechWordIndex?: number;
  isSpeaking?: boolean;
  isPaused?: boolean;
  voiceEnabled?: boolean;
  playbackRate?: number;
  replayTrigger?: number;
  hasBoundaryEvents?: boolean;
  onTogglePause?: () => void;
  onReplayExplanation?: () => void;
  onSpeedChange?: (speed: number) => void;
  onBoardComplete?: () => void;
  onFocusPointChange?: (point: { x: number; y: number }) => void;
  highlightSignal?: BoardHighlightSignal | null;
  simulationParamsBySim?: Record<string, Record<string, number>>;
  onSimulationParamsChange?: (
    simulationId: InteractiveSimulationId,
    nextParams: Record<string, number>
  ) => void;
  onExplore?: (detail: string) => void;
  onSimulationChallengeComplete?: (
    simulationId: InteractiveSimulationId,
    summary: string
  ) => void;
  /** Wave 5.1: Teaching Intelligence can activate an existing simulation on demand. */
  overrideSimulationId?: InteractiveSimulationId | null;
  overrideSimulationNote?: string | null;
  onClearSimulationOverride?: () => void;
  /** Wave 5.4 / AUDIT-05: Synchronized guided demo steps & structured board fallback. */
  activeDemoPlan?: InteractiveDemoPlan | null;
  activeDemoStepIndex?: number;
  onSelectDemoStep?: (stepIndex: number) => void;
  onDismissDemoPlan?: () => void;
}

const INDIAN_PLACE_NAMES = [
  "Ones",
  "Tens",
  "Hundreds",
  "Thousands",
  "Ten Thousands",
  "Lakhs",
  "Ten Lakhs",
  "Crores",
];

function detectShapeKind(text: string):
  | "circle"
  | "square"
  | "triangle"
  | "rectangle"
  | "oval"
  | "inside-outside"
  | "near-far"
  | "top-bottom"
  | null {
  const lower = text.toLowerCase();
  if (lower.includes("inside") && lower.includes("outside")) {
    return "inside-outside";
  }
  if (lower.includes("near") && lower.includes("far")) {
    return "near-far";
  }
  if (lower.includes("top") && lower.includes("bottom")) {
    return "top-bottom";
  }
  if (lower.includes("circle")) return "circle";
  if (lower.includes("triangle")) return "triangle";
  if (lower.includes("rectangle")) return "rectangle";
  if (lower.includes("square")) return "square";
  if (lower.includes("oval")) return "oval";
  return null;
}

function extractFraction(text: string): { num: number; den: number } | null {
  const match = text.match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b/);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  const den = Number.parseInt(match[2], 10);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 1 || den > 12 || num < 0 || num > den) {
    return null;
  }
  return { num, den };
}

function extractMultiDigitToken(text: string): string | null {
  const matches = text.match(/\b\d{3,8}\b/g);
  return matches?.[0] ?? null;
}

function extractSequenceNumbers(text: string): number[] | null {
  const match = text.match(/(\d+(?:\s*,\s*\d+){2,7})/);
  if (!match) return null;
  const nums = match[1]
    .split(",")
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
  return nums.length >= 3 ? nums : null;
}

/**
 * Transforms static whiteboard strings into an interactive, subject-aware learning lab
 * grounded strictly in the active curriculum lesson data.
 */
export function InteractiveLearningCanvas({
  subjectName,
  chapterName,
  topicName,
  step,
  stepIndex,
  totalSteps,
  lesson,
  language,
  speechLines,
  speechLineIndex,
  speechWordIndex,
  isSpeaking,
  isPaused,
  voiceEnabled,
  playbackRate,
  replayTrigger,
  hasBoundaryEvents,
  onTogglePause,
  onReplayExplanation,
  onSpeedChange,
  onBoardComplete,
  onFocusPointChange,
  highlightSignal,
  simulationParamsBySim,
  onSimulationParamsChange,
  onExplore,
  onSimulationChallengeComplete,
  overrideSimulationId = null,
  overrideSimulationNote = null,
  onClearSimulationOverride,
  activeDemoPlan = null,
  activeDemoStepIndex = 0,
  onSelectDemoStep,
  onDismissDemoPlan,
}: InteractiveLearningCanvasProps) {
  const combinedText = `${topicName ?? ""} ${step.title} ${step.boardInstruction} ${step.boardContent}`;

  const shapeKind = useMemo(() => detectShapeKind(combinedText), [combinedText]);
  const fractionSpec = useMemo(
    () => extractFraction(`${step.boardContent} ${step.teacherSpeech}`),
    [step.boardContent, step.teacherSpeech]
  );
  const multiDigitToken = useMemo(
    () => extractMultiDigitToken(step.boardContent),
    [step.boardContent]
  );
  const numberSequence = useMemo(
    () => extractSequenceNumbers(`${step.boardContent} ${step.teacherSpeech}`),
    [step.boardContent, step.teacherSpeech]
  );

  // Interactive local states (reset cleanly per step via key in parent or derived index)
  const [selectedDigitIdx, setSelectedDigitIdx] = useState<number>(0);
  const [spatialToggle, setSpatialToggle] = useState<boolean>(true);
  const [shadedSlices, setShadedSlices] = useState<number>(
    fractionSpec?.num ?? 1
  );
  const [selectedSeqIdx, setSelectedSeqIdx] = useState<number>(0);

  const visualScene = useMemo(
    () =>
      compileStepToVisualScene({
        subjectName,
        chapterName,
        topicName,
        step,
        stepIndex,
        language,
      }),
    [subjectName, chapterName, topicName, step, stepIndex, language]
  );

  const isSpatialWidget =
    shapeKind === "inside-outside" ||
    shapeKind === "near-far" ||
    shapeKind === "top-bottom";

  const extraNoteLines = useMemo(() => {
    return (step.boardContent ?? "")
      .split(/\r?\n|•/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }, [step.boardContent]);

  function handleExplorePing(detail: string) {
    onExplore?.(detail);
  }

  return (
    <div className="relative text-left">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300/80">
            {subjectName ?? "Concept"} • {chapterName ?? "Studio"}
          </span>
          <span className="text-[10px] font-semibold text-slate-400">
            Interactive Step {stepIndex + 1} of {totalSteps}
          </span>
        </div>

        {/* REAL-TIME PROGRESSIVE UNIFIED HOLOGRAPHIC TEACHING BOARD */}
        <IntelligentTeachingBoard
          scene={visualScene}
          extraNoteLines={extraNoteLines}
          speechLines={speechLines}
          speechLineIndex={speechLineIndex}
          speechWordIndex={speechWordIndex}
          durationSec={step.duration}
          isSpeaking={isSpeaking}
          isPaused={isPaused}
          voiceEnabled={voiceEnabled}
          playbackRate={playbackRate}
          replayTrigger={replayTrigger}
          hasBoundaryEvents={hasBoundaryEvents}
          onTogglePause={onTogglePause}
          onReplayExplanation={onReplayExplanation}
          onSpeedChange={onSpeedChange}
          onBoardComplete={onBoardComplete}
          onFocusPointChange={onFocusPointChange}
          highlightSignal={highlightSignal}
          modalityLabel={visualScene.visualPlan?.modalityLabel}
          onStudentAnnotate={(tool, count) =>
            handleExplorePing(`Board ${tool} annotation (#${count})`)
          }
          showControls={true}
        />

        {/* WAVE 5.4 SYNCHRONIZED GUIDED DEMO STRIP (BOARD + LAB PATCH + STRUCTURED FALLBACK) */}
        {activeDemoPlan && activeDemoPlan.synchronizedSteps.length > 0 && (() => {
          const safeDemoIdx = Math.min(
            Math.max(0, activeDemoStepIndex),
            activeDemoPlan.synchronizedSteps.length - 1
          );
          const curDemoStep = activeDemoPlan.synchronizedSteps[safeDemoIdx];
          return (
            <div
              data-testid="mika-guided-demo-strip"
              className="space-y-2 rounded-2xl border border-cyan-300/35 bg-gradient-to-r from-cyan-500/[0.10] via-slate-900/90 to-indigo-500/[0.08] p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Sparkles size={13} className="text-cyan-300" />
                  <span className="font-bold text-cyan-100">
                    Mika&apos;s Guided Visual Demo — Step {curDemoStep.stepIndex + 1} of{" "}
                    {activeDemoPlan.synchronizedSteps.length}
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    {activeDemoPlan.performanceTier.replace(/_/g, " ")}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeDemoIdx <= 0}
                    onClick={() => onSelectDemoStep?.(safeDemoIdx - 1)}
                    className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:text-white disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={safeDemoIdx >= activeDemoPlan.synchronizedSteps.length - 1}
                    onClick={() => onSelectDemoStep?.(safeDemoIdx + 1)}
                    className="rounded-md border border-cyan-300/35 bg-cyan-400/15 px-2 py-0.5 text-[10px] font-bold text-cyan-100 hover:bg-cyan-400/25 disabled:opacity-40"
                  >
                    Next Step
                  </button>
                  {onDismissDemoPlan && (
                    <button
                      type="button"
                      onClick={onDismissDemoPlan}
                      className="rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-slate-400 hover:text-white"
                    >
                      Close
                    </button>
                  )}
                </div>
              </div>
              <p className="text-slate-100">{curDemoStep.spokenCaptionCue}</p>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-cyan-200/90">
                <span>Board cue: {curDemoStep.boardAction.replace(/_/g, " ")}</span>
                <span>• Focus: {curDemoStep.highlightTarget}</span>
                <span>• Teacher cue: {curDemoStep.avatarCue.replace(/_/g, " ")}</span>
                {curDemoStep.simulationControlPatch && (
                  <span
                    data-testid="mika-demo-sim-patch-badge"
                    className="rounded-full border border-emerald-300/30 bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-200"
                  >
                    Lab controls synced:{" "}
                    {Object.entries(curDemoStep.simulationControlPatch)
                      .map(([k, v]) => `${k}=${v}`)
                      .join(", ")}
                  </span>
                )}
              </div>
              {!activeDemoPlan.simulationId && activeDemoPlan.fallback.active && (
                <p
                  data-testid="mika-structured-board-fallback"
                  className="rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1.5 text-[11px] text-slate-300"
                >
                  {activeDemoPlan.fallback.fallbackSummary}
                </p>
              )}
            </div>
          );
        })()}

        {/* WAVE 3 REUSABLE INTERACTIVE SIMULATION LAB (LAZY-LOADED + WAVE 5.1 TEACHER LAUNCH) */}
        {(overrideSimulationId ?? visualScene.visualPlan?.recommendedSimulationId) && (
          <div className="space-y-1.5">
            {overrideSimulationId && overrideSimulationNote && (
              <div
                data-testid="mika-recommended-sim-banner"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-300/35 bg-cyan-400/12 px-3 py-1.5 text-[11px] text-cyan-100"
              >
                <span className="font-semibold">
                  <Sparkles size={12} className="mr-1 inline text-cyan-300" />
                  Mika&apos;s Guided Visual Demo: {overrideSimulationNote}
                </span>
                {onClearSimulationOverride && (
                  <button
                    type="button"
                    onClick={onClearSimulationOverride}
                    className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white"
                  >
                    Default view
                  </button>
                )}
              </div>
            )}
            <LazyInteractiveSimulationLab
              simulationId={
                overrideSimulationId ?? visualScene.visualPlan!.recommendedSimulationId!
              }
              externalParamsBySim={simulationParamsBySim}
              onParamsChange={onSimulationParamsChange}
              onInteract={handleExplorePing}
              onChallengeComplete={onSimulationChallengeComplete}
            />
          </div>
        )}

        {/* SUBJECT-AWARE INTERACTIVE WIDGETS */}
        {multiDigitToken && (
          <div className="rounded-2xl border border-cyan-300/20 bg-cyan-500/[0.06] p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-cyan-200">
                <MousePointerClick size={13} />
                Interactive Digit Inspector — Tap any digit
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                {multiDigitToken.length} digits
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {multiDigitToken.split("").map((digit, idx) => {
                const active = selectedDigitIdx === idx;
                return (
                  <button
                    key={`${digit}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedDigitIdx(idx);
                      handleExplorePing(`Inspected digit ${digit}`);
                    }}
                    className={`flex h-12 w-11 flex-col items-center justify-center rounded-xl border text-lg font-black transition ${
                      active
                        ? "scale-105 border-cyan-300 bg-cyan-400 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.4)]"
                        : "border-white/15 bg-slate-900/70 text-white hover:border-cyan-300/40"
                    }`}
                  >
                    <span>{digit}</span>
                    <span
                      className={`text-[8px] font-bold ${
                        active ? "text-slate-900" : "text-slate-400"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
            {multiDigitToken[selectedDigitIdx] !== undefined && (
              <p className="mt-2.5 text-center text-xs font-semibold text-cyan-100">
                Digit{" "}
                <span className="rounded bg-cyan-400/20 px-1.5 py-0.5 font-black text-cyan-200">
                  {multiDigitToken[selectedDigitIdx]}
                </span>{" "}
                is at position{" "}
                <span className="font-bold text-white">
                  {selectedDigitIdx + 1} from left
                </span>{" "}
                (
                {INDIAN_PLACE_NAMES[
                  multiDigitToken.length - 1 - selectedDigitIdx
                ] ?? "Place"}
                {" place"})
              </p>
            )}
          </div>
        )}

        {isSpatialWidget && !multiDigitToken && (
          <div className="rounded-2xl border border-cyan-300/20 bg-cyan-500/[0.06] p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-cyan-200">
                <Sparkles size={13} />
                Interactive Spatial Explorer
              </span>
              <button
                type="button"
                onClick={() => {
                  setSpatialToggle((v) => !v);
                  handleExplorePing("Tested spatial position");
                }}
                className="rounded-lg border border-cyan-300/30 bg-cyan-400/15 px-2.5 py-1 text-[11px] font-bold text-cyan-100 hover:bg-cyan-400/25"
              >
                {shapeKind === "inside-outside"
                  ? spatialToggle
                    ? "Move Star Outside"
                    : "Move Star Inside"
                  : shapeKind === "near-far"
                    ? spatialToggle
                      ? "Move Ball Far"
                      : "Move Ball Near"
                    : spatialToggle
                      ? "Move Object to Bottom"
                      : "Move Object to Top"}
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-around">
              <div className="flex h-28 w-44 items-center justify-center rounded-xl border border-white/10 bg-slate-950/60">
                {shapeKind === "inside-outside" ? (
                  <svg viewBox="0 0 160 100" className="h-24 w-40">
                    <rect
                      x="28"
                      y="16"
                      width="76"
                      height="68"
                      rx="12"
                      fill="rgba(34,211,238,0.08)"
                      stroke="#22d3ee"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx={spatialToggle ? 66 : 132}
                      cy="50"
                      r="12"
                      fill="#facc15"
                      className="transition-all duration-300 motion-reduce:transition-none"
                    />
                  </svg>
                ) : shapeKind === "near-far" ? (
                  <svg viewBox="0 0 160 100" className="h-24 w-40">
                    <rect x="14" y="34" width="24" height="36" rx="4" fill="#38bdf8" />
                    <circle
                      cx={spatialToggle ? 54 : 138}
                      cy="54"
                      r="11"
                      fill="#fb923c"
                      className="transition-all duration-300 motion-reduce:transition-none"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 160 100" className="h-24 w-40">
                    <line x1="25" y1="50" x2="135" y2="50" stroke="#64748b" strokeDasharray="4 4" />
                    <circle
                      cx="80"
                      cy={spatialToggle ? 24 : 76}
                      r="12"
                      fill="#34d399"
                      className="transition-all duration-300 motion-reduce:transition-none"
                    />
                  </svg>
                )}
              </div>

              <div className="space-y-1 text-xs text-slate-200">
                <p className="font-black capitalize text-cyan-200">
                  {shapeKind.replace("-", " & ")}
                </p>
                {shapeKind === "inside-outside" && (
                  <p className="text-[11px] text-slate-300">
                    The yellow star is currently{" "}
                    <span className="font-bold text-amber-300">
                      {spatialToggle ? "INSIDE" : "OUTSIDE"}
                    </span>{" "}
                    the box.
                  </p>
                )}
                {shapeKind === "near-far" && (
                  <p className="text-[11px] text-slate-300">
                    The orange ball is{" "}
                    <span className="font-bold text-amber-300">
                      {spatialToggle ? "NEAR" : "FAR FROM"}
                    </span>{" "}
                    the blue block.
                  </p>
                )}
                {shapeKind === "top-bottom" && (
                  <p className="text-[11px] text-slate-300">
                    The green sphere is at the{" "}
                    <span className="font-bold text-emerald-300">
                      {spatialToggle ? "TOP" : "BOTTOM"}
                    </span>
                    .
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {fractionSpec && (
          <div className="rounded-2xl border border-cyan-300/20 bg-cyan-500/[0.06] p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-cyan-200">
                Interactive Fraction Bar — Tap parts to shade
              </span>
              <span className="rounded-full bg-cyan-400/15 px-2.5 py-0.5 text-xs font-black text-cyan-200">
                {shadedSlices} / {fractionSpec.den}
              </span>
            </div>
            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${fractionSpec.den}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: fractionSpec.den }).map((_, idx) => {
                const isShaded = idx < shadedSlices;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setShadedSlices(idx + 1 === shadedSlices ? idx : idx + 1);
                      handleExplorePing("Tested fraction slices");
                    }}
                    className={`h-9 rounded-lg border text-[11px] font-black transition ${
                      isShaded
                        ? "border-cyan-300 bg-cyan-400 text-slate-950"
                        : "border-white/15 bg-slate-900/70 text-slate-400 hover:border-cyan-300/40"
                    }`}
                  >
                    1/{fractionSpec.den}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {numberSequence && !multiDigitToken && (
          <div className="rounded-2xl border border-cyan-300/20 bg-cyan-500/[0.06] p-3.5">
            <p className="mb-2 text-[11px] font-bold text-cyan-200">
              Interactive Pattern / Number Explorer
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {numberSequence.map((num, idx) => {
                const active = selectedSeqIdx === idx;
                return (
                  <button
                    key={`${num}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedSeqIdx(idx);
                      handleExplorePing(`Selected node ${num}`);
                    }}
                    className={`rounded-xl border px-3 py-2 text-sm font-black transition ${
                      active
                        ? "border-cyan-300 bg-cyan-400 text-slate-950"
                        : "border-white/15 bg-slate-900/70 text-slate-200 hover:border-cyan-300/40"
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Topic Key Takeaway Strip when no special widget or simulation matched */}
        {!visualScene.visualPlan?.recommendedSimulationId &&
          !multiDigitToken &&
          !shapeKind &&
          !fractionSpec &&
          !numberSequence &&
          (lesson.keyPoints?.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-cyan-300">
                Core Concept Highlight
              </p>
              <p className="text-xs leading-5 text-slate-200">
                {lesson.keyPoints[stepIndex % lesson.keyPoints.length]}
              </p>
            </div>
          )}
      </div>
    </div>
  );
}
