"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Link2,
  Send,
  Sparkles,
} from "lucide-react";
import type { StudentParticipationActivity } from "@/lib/classroom/participationEngine";

export interface ParticipationOutcomePayload {
  activityId: string;
  kind: StudentParticipationActivity["kind"];
  correct: boolean;
  studentAnswer: string;
  correctAnswer: string;
  studentReasoning?: string;
}

interface StudentParticipationCardProps {
  activity: StudentParticipationActivity;
  askLoading?: boolean;
  onOutcome?: (payload: ParticipationOutcomePayload) => void;
  onAskMikaAboutMistake?: (payload: {
    question: string;
    studentAnswer: string;
    correctAnswer: string;
    studentReasoning?: string;
  }) => void;
}

/**
 * Embedded interactive student participation card (Predict / Complete Equation /
 * Spot the Mistake / Drag & Tap Match / Check Visual) that preserves lesson
 * continuity and feeds Wave 1 & Wave 2 tutoring + adaptive pacing.
 */
export function StudentParticipationCard({
  activity,
  askLoading = false,
  onOutcome,
  onAskMikaAboutMistake,
}: StudentParticipationCardProps) {
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [studentReasoning, setStudentReasoning] = useState<string>("");

  // Accessible Tap + Drag Match state
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedMap, setMatchedMap] = useState<Record<string, string>>({});
  const [matchMistakes, setMatchMistakes] = useState<number>(0);

  const rightColumnOrder = useMemo(() => {
    const pairs = activity.pairs ?? [];
    if (pairs.length <= 1) return pairs;
    // Deterministic non-identical order so matching requires real thought
    return [...pairs.slice(1), pairs[0]];
  }, [activity.pairs]);

  const isChoiceCorrect =
    submitted &&
    selectedOption.trim().toLowerCase() ===
      (activity.correctAnswer ?? "").trim().toLowerCase();

  const totalPairs = activity.pairs?.length ?? 0;
  const allMatched = totalPairs > 0 && Object.keys(matchedMap).length === totalPairs;

  function handleSubmitChoice(option: string) {
    setSelectedOption(option);
    setSubmitted(true);
    const correct =
      option.trim().toLowerCase() ===
      (activity.correctAnswer ?? "").trim().toLowerCase();
    onOutcome?.({
      activityId: activity.id,
      kind: activity.kind,
      correct,
      studentAnswer: option,
      correctAnswer: activity.correctAnswer ?? "",
    });
  }

  function attemptMatch(leftId: string, rightId: string) {
    if (matchedMap[leftId]) return;
    if (leftId === rightId) {
      const nextMap = { ...matchedMap, [leftId]: rightId };
      setMatchedMap(nextMap);
      setSelectedLeftId(null);
      if (Object.keys(nextMap).length === totalPairs) {
        onOutcome?.({
          activityId: activity.id,
          kind: "tap_match",
          correct: true,
          studentAnswer: `Matched all ${totalPairs} pairs`,
          correctAnswer: `All ${totalPairs} pairs`,
        });
      }
    } else {
      setMatchMistakes((m) => m + 1);
      onOutcome?.({
        activityId: activity.id,
        kind: "tap_match",
        correct: false,
        studentAnswer: `${leftId} -> ${rightId}`,
        correctAnswer: `${leftId} -> ${leftId}`,
      });
    }
  }

  return (
    <section
      data-testid="student-participation-card"
      data-activity-kind={activity.kind}
      aria-label={activity.badgeLabel}
      className="rounded-2xl border border-indigo-400/25 bg-gradient-to-br from-indigo-950/50 via-[#08152b]/90 to-[#0a1a35]/90 p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300/35 bg-indigo-400/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-indigo-200">
          <Sparkles size={11} />
          Interactive Activity • {activity.badgeLabel}
        </span>

        <button
          type="button"
          onClick={() => setShowHint((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-300/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-400/20"
        >
          <HelpCircle size={11} />
          {showHint ? "Hide Hint" : "Hint"}
        </button>
      </div>

      <p className="mt-2 text-xs font-bold leading-5 text-white">
        {activity.prompt}
      </p>

      {activity.equationTemplate && (
        <div className="mt-2 rounded-xl border border-cyan-300/30 bg-slate-950/80 px-3 py-2 text-center font-mono text-sm font-black text-cyan-200">
          {activity.equationTemplate}
        </div>
      )}

      {showHint && (
        <p className="mt-2 rounded-xl border border-amber-300/20 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-100">
          <Lightbulb size={12} className="mr-1 inline text-amber-300" />
          {activity.hint}
        </p>
      )}

      {/* TAP / DRAG & MATCH MODE */}
      {activity.kind === "tap_match" && activity.pairs ? (
        <div className="mt-3 space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                1. Pick a Concept
              </p>
              {activity.pairs.map((pair) => {
                const matched = Boolean(matchedMap[pair.id]);
                const selected = selectedLeftId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    draggable={!matched}
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", pair.id)}
                    disabled={matched}
                    onClick={() => setSelectedLeftId(pair.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-bold transition ${
                      matched
                        ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-100"
                        : selected
                          ? "border-cyan-300 bg-cyan-400/20 text-white"
                          : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/35"
                    }`}
                  >
                    <span>{pair.left}</span>
                    {matched ? (
                      <CheckCircle2 size={13} className="shrink-0 text-emerald-300" />
                    ) : (
                      <Link2 size={12} className="shrink-0 text-slate-400" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                2. Tap or Drop on Its Match
              </p>
              {rightColumnOrder.map((pair) => {
                const matched = Boolean(matchedMap[pair.id]);
                return (
                  <button
                    key={pair.id}
                    type="button"
                    disabled={matched}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData("text/plain");
                      if (draggedId) attemptMatch(draggedId, pair.id);
                    }}
                    onClick={() => {
                      if (selectedLeftId) attemptMatch(selectedLeftId, pair.id);
                    }}
                    className={`w-full rounded-xl border px-3 py-2 text-left text-[11px] transition ${
                      matched
                        ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-100"
                        : selectedLeftId
                          ? "border-indigo-300/40 bg-indigo-400/10 text-white hover:border-cyan-300"
                          : "border-white/10 bg-white/[0.03] text-slate-300"
                    }`}
                  >
                    {pair.right}
                  </button>
                );
              })}
            </div>
          </div>

          {allMatched ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-400/35 bg-emerald-400/15 px-3 py-2 text-[11px] text-emerald-100"
            >
              <p className="font-bold">✓ {activity.feedbackCorrect}</p>
              <p className="mt-0.5 text-[10px] opacity-90">
                Next guidance: {activity.nextStepGuidance.onCorrect}
              </p>
            </div>
          ) : matchMistakes > 0 ? (
            <p role="status" className="text-[11px] font-semibold text-amber-200">
              {activity.feedbackIncorrect}
            </p>
          ) : null}
        </div>
      ) : (
        /* CHOICE / PREDICT / COMPLETE EQUATION / SPOT MISTAKE MODE */
        <div className="mt-3 space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(activity.options ?? []).map((opt) => {
              const isChosen = selectedOption === opt;
              const isRight =
                submitted &&
                opt.trim().toLowerCase() ===
                  (activity.correctAnswer ?? "").trim().toLowerCase();
              const isWrong = submitted && isChosen && !isRight;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSubmitChoice(opt)}
                  className={`rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition ${
                    isRight
                      ? "border-emerald-400 bg-emerald-400/20 text-emerald-100"
                      : isWrong
                        ? "border-amber-400 bg-amber-400/20 text-amber-100"
                        : isChosen
                          ? "border-cyan-300 bg-cyan-400/15 text-white"
                          : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/35"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {submitted && (
            <div
              role="status"
              aria-live="polite"
              className={`space-y-2 rounded-xl border px-3 py-2.5 text-[11px] ${
                isChoiceCorrect
                  ? "border-emerald-400/35 bg-emerald-400/15 text-emerald-100"
                  : "border-amber-400/30 bg-amber-400/10 text-amber-100"
              }`}
            >
              <p className="font-bold">
                {isChoiceCorrect
                  ? `✓ ${activity.feedbackCorrect}`
                  : activity.feedbackIncorrect}
              </p>
              <p className="text-[10px] opacity-90">
                Next step:{" "}
                {isChoiceCorrect
                  ? activity.nextStepGuidance.onCorrect
                  : activity.nextStepGuidance.onIncorrect}
              </p>

              {/* Optional Student Reasoning Capture wired into Wave 1 & Wave 2 misconception analysis */}
              {!isChoiceCorrect && onAskMikaAboutMistake && (
                <div className="mt-2 space-y-1.5 border-t border-amber-300/20 pt-2">
                  <label
                    htmlFor={`reasoning-${activity.id}`}
                    className="block text-[10px] font-bold text-amber-200"
                  >
                    Share your thinking (optional) — helps Mika spot the exact step:
                  </label>
                  <div className="flex flex-col gap-1.5 sm:flex-row">
                    <input
                      id={`reasoning-${activity.id}`}
                      data-testid="participation-reasoning-input"
                      type="text"
                      maxLength={200}
                      value={studentReasoning}
                      onChange={(e) => setStudentReasoning(e.target.value)}
                      placeholder="e.g. I thought larger denominator means bigger slice..."
                      className="flex-1 rounded-lg border border-white/15 bg-slate-950/75 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-400 focus:border-cyan-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={askLoading}
                      onClick={() =>
                        onAskMikaAboutMistake({
                          question: activity.prompt,
                          studentAnswer: selectedOption,
                          correctAnswer: activity.correctAnswer ?? "",
                          studentReasoning: studentReasoning.trim() || undefined,
                        })
                      }
                      className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-cyan-400 px-3 py-1.5 text-[10px] font-black text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                    >
                      <Send size={11} />
                      Ask Mika Why
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
