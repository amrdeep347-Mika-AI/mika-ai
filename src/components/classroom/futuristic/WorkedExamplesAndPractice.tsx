"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { Lesson } from "@/lib/ai/types";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { AdaptiveAdjustmentDecision } from "@/lib/intelligence/adaptiveEngine";
import type { PrerequisiteLink } from "@/lib/intelligence/prerequisiteGraph";
import Link from "next/link";
import { compileExampleToVisualScene } from "@/lib/whiteboard/lessonVisualCompiler";
import { IntelligentTeachingBoard } from "./IntelligentTeachingBoard";

interface WorkedExamplesLabProps {
  lesson: Lesson;
  language?: LessonLanguage;
  onGainXp?: (amount: number, reason: string) => void;
  onBackToConcept?: () => void;
  onGoToPractice?: () => void;
  onGoToQuiz?: () => void;
}

/**
 * Progressive step-by-step worked example solver + common mistakes panel using real lesson data.
 */
export function WorkedExamplesLab({
  lesson,
  language,
  onGainXp,
  onBackToConcept,
  onGoToPractice,
  onGoToQuiz,
}: WorkedExamplesLabProps) {
  const examples = lesson.detailedExamples ?? [];
  const quickExamples = lesson.examples ?? [];
  const mistakes = lesson.commonMistakes ?? [];

  const [activeIdx, setActiveIdx] = useState(0);
  const [revealedStepCount, setRevealedStepCount] = useState(1);
  const [showFinal, setShowFinal] = useState(false);

  const currentExample = examples[activeIdx];
  const totalExSteps = currentExample?.solutionSteps?.length ?? 0;

  const exampleVisualScene = useMemo(
    () =>
      currentExample
        ? compileExampleToVisualScene(
            currentExample,
            lesson.subject,
            lesson.chapter,
            language
          )
        : null,
    [currentExample, lesson.subject, lesson.chapter, language]
  );

  return (
    <div className="space-y-4 rounded-3xl border border-white/15 bg-[#091830]/80 p-5 text-left backdrop-blur-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
            Worked Examples Lab
          </p>
          <h3 className="text-base font-black text-white">
            Explore Examples Step by Step
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {onBackToConcept && (
            <button
              type="button"
              onClick={onBackToConcept}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-cyan-300/30"
            >
              Back to Lesson
            </button>
          )}
          {onGoToPractice && (lesson.practice?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={onGoToPractice}
              className="inline-flex items-center gap-1 rounded-xl bg-cyan-400/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-400/25"
            >
              Try Practice
              <ArrowRight size={13} />
            </button>
          )}
          {onGoToQuiz && (
            <button
              type="button"
              onClick={onGoToQuiz}
              className="inline-flex items-center gap-1 rounded-xl bg-cyan-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-300"
            >
              Take Quiz
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {currentExample ? (
        <div className="space-y-3 rounded-2xl border border-cyan-300/20 bg-slate-950/60 p-4">
          {examples.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {examples.map((ex, i) => (
                <button
                  key={ex.id ?? i}
                  type="button"
                  onClick={() => {
                    setActiveIdx(i);
                    setRevealedStepCount(1);
                    setShowFinal(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    activeIdx === i
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  Example {i + 1}
                </button>
              ))}
            </div>
          )}

          <p className="text-sm font-black text-cyan-100">
            {currentExample.title}
          </p>
          <p className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs leading-6 text-slate-100">
            {currentExample.question}
          </p>

          {exampleVisualScene && (
            <IntelligentTeachingBoard
              key={`${currentExample.id ?? activeIdx}-${language ?? "English"}`}
              scene={exampleVisualScene}
              speechLines={[
                currentExample.question,
                ...(currentExample.solutionSteps ?? []),
                currentExample.finalAnswer,
              ]}
              speechLineIndex={Math.min(
                revealedStepCount + (showFinal ? 1 : 0),
                (currentExample.solutionSteps?.length ?? 0) + 1
              )}
              voiceEnabled={false}
              isPaused={false}
              compact={true}
              showControls={true}
            />
          )}

          <div className="space-y-2">
            {(currentExample.solutionSteps ?? [])
              .slice(0, revealedStepCount)
              .map((solStep, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-2.5 text-xs leading-5 text-slate-100"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/20 text-[10px] font-black text-cyan-200">
                    {idx + 1}
                  </span>
                  <span>{solStep}</span>
                </div>
              ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {revealedStepCount < totalExSteps && (
              <button
                type="button"
                onClick={() =>
                  setRevealedStepCount((c) => Math.min(totalExSteps, c + 1))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/15 px-3.5 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-400/25"
              >
                <Eye size={13} />
                Reveal Next Step ({revealedStepCount}/{totalExSteps})
              </button>
            )}

            {!showFinal && (
              <button
                type="button"
                onClick={() => {
                  setRevealedStepCount(totalExSteps);
                  setShowFinal(true);
                  onGainXp?.(5, "Solved worked example with Mika!");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-emerald-300"
              >
                <Sparkles size={13} />
                Show Final Answer
              </button>
            )}
          </div>

          {showFinal && (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs">
              <p className="font-black text-emerald-200">
                Final Answer: {currentExample.finalAnswer}
              </p>
              {currentExample.explanation && (
                <p className="mt-1 leading-5 text-slate-200">
                  {currentExample.explanation}
                </p>
              )}
            </div>
          )}
        </div>
      ) : quickExamples.length > 0 ? (
        <ul className="space-y-2">
          {quickExamples.map((ex, i) => (
            <li
              key={i}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs leading-5 text-slate-200"
            >
              {ex}
            </li>
          ))}
        </ul>
      ) : null}

      {mistakes.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-300/20 bg-amber-400/[0.06] p-4">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
            <AlertTriangle size={13} />
            Watch Out — Common Mistakes
          </p>
          {mistakes.slice(0, 2).map((m, idx) => (
            <div key={m.id ?? idx} className="space-y-1 text-xs">
              <p className="font-bold text-amber-100">{m.mistake}</p>
              <p className="text-slate-300">{m.whyItIsWrong}</p>
              <p className="font-semibold text-emerald-300">
                Right way: {m.correctApproach}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface PracticeLabProps {
  lesson: Lesson;
  adaptiveDecision?: AdaptiveAdjustmentDecision | null;
  prerequisites?: PrerequisiteLink[];
  onGainXp?: (amount: number, reason: string) => void;
  onPracticeResult?: (correct: boolean) => void;
  onBackToConcept?: () => void;
  onGoToQuiz?: () => void;
}

/**
 * Interactive guided practice questions with adaptive difficulty ordering,
 * optional prerequisite refresher links, hints, and encouraging feedback
 * (never reveals the answer before the student attempts).
 */
export function PracticeLab({
  lesson,
  adaptiveDecision,
  prerequisites = [],
  onGainXp,
  onPracticeResult,
  onBackToConcept,
  onGoToQuiz,
}: PracticeLabProps) {
  const questions = useMemo(() => {
    const rawQuestions =
      (lesson.practice ?? []).length > 0
        ? lesson.practice
        : lesson.masteryCheck ?? [];
    if (!adaptiveDecision) return rawQuestions;
    const rankByMode: Record<"easy" | "medium" | "hard", Record<string, number>> = {
      easy: { easy: 0, medium: 1, hard: 2 },
      medium: { medium: 0, easy: 1, hard: 2 },
      hard: { hard: 0, medium: 1, easy: 2 },
    };
    const weights = rankByMode[adaptiveDecision.recommendedPracticeDifficulty];
    return [...rawQuestions].sort(
      (a, b) => (weights[a.difficulty] ?? 1) - (weights[b.difficulty] ?? 1)
    );
  }, [lesson.practice, lesson.masteryCheck, adaptiveDecision]);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [hintsShown, setHintsShown] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-4 rounded-3xl border border-white/15 bg-[#091830]/80 p-5 text-left backdrop-blur-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
            Guided Practice Lab
          </p>
          <h3 className="text-base font-black text-white">
            Try Practice Before the Quiz
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {onBackToConcept && (
            <button
              type="button"
              onClick={onBackToConcept}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-cyan-300/30"
            >
              Back to Lesson
            </button>
          )}
          {onGoToQuiz && (
            <button
              type="button"
              onClick={onGoToQuiz}
              className="inline-flex items-center gap-1 rounded-xl bg-cyan-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-300"
            >
              Start Quiz
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {adaptiveDecision && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs ${
            adaptiveDecision.mode === "challenge"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : adaptiveDecision.mode === "scaffold"
                ? "border-amber-400/30 bg-amber-400/10 text-amber-100"
                : "border-cyan-400/20 bg-cyan-400/[0.06] text-cyan-100"
          }`}
        >
          <p className="text-[10px] font-black uppercase tracking-wider">
            Adaptive Pace:{" "}
            {adaptiveDecision.mode === "challenge"
              ? "Challenge Mode (Harder First)"
              : adaptiveDecision.mode === "scaffold"
                ? "Scaffold Mode (Step-by-Step Support)"
                : "Balanced Practice"}
          </p>
          <p className="mt-1 text-[11px] opacity-90">
            {adaptiveDecision.evidenceReason}
          </p>
          {adaptiveDecision.suggestPrerequisiteCheck && prerequisites.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase text-amber-200">
                Refresh foundation:
              </span>
              {prerequisites.slice(0, 2).map((p) => (
                <Link
                  key={p.id}
                  href={p.href}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300/35 bg-slate-950/70 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:border-cyan-300"
                >
                  <span>
                    Class {p.classNumber}: {p.conceptLabel}
                  </span>
                  <ArrowRight size={11} />
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {questions.slice(0, 4).map((q, idx) => {
        const qKey = q.id || q.question;
        const userAns = (answers[qKey] ?? "").trim();
        const isChecked = Boolean(checked[qKey]);
        const isCorrect =
          isChecked &&
          userAns.toLowerCase() === q.correctAnswer.trim().toLowerCase();

        return (
          <div
            key={qKey}
            className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/60 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-bold leading-5 text-white">
                {idx + 1}. {q.question}
              </p>
              <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-bold uppercase text-cyan-200">
                {q.difficulty}
              </span>
            </div>

            {q.options && q.options.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {q.options.map((opt) => {
                  const picked = answers[qKey] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isChecked && isCorrect}
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [qKey]: opt }))
                      }
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        picked
                          ? "border-cyan-400 bg-cyan-400/20 text-cyan-100"
                          : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/35"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                type="text"
                value={answers[qKey] ?? ""}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [qKey]: e.target.value }))
                }
                placeholder="Type your answer..."
                className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              {q.hint && !hintsShown[qKey] && (
                <button
                  type="button"
                  onClick={() =>
                    setHintsShown((prev) => ({ ...prev, [qKey]: true }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300/25 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/20"
                >
                  <HelpCircle size={12} />
                  Show Hint
                </button>
              )}

              <button
                type="button"
                disabled={!userAns}
                onClick={() => {
                  const right =
                    userAns.toLowerCase() ===
                    q.correctAnswer.trim().toLowerCase();
                  setChecked((prev) => ({ ...prev, [qKey]: true }));
                  onPracticeResult?.(right);
                  if (right) {
                    onGainXp?.(10, "Nice! Practice answer correct (+10 XP)");
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:bg-cyan-300 disabled:opacity-40"
              >
                Check
              </button>

              {isChecked && !isCorrect && (
                <button
                  type="button"
                  onClick={() =>
                    setChecked((prev) => ({ ...prev, [qKey]: false }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:text-white"
                >
                  <RotateCcw size={11} />
                  Try Again
                </button>
              )}
            </div>

            {hintsShown[qKey] && q.hint && (
              <p className="flex items-start gap-1.5 rounded-xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-100">
                <Lightbulb size={13} className="mt-0.5 shrink-0 text-amber-300" />
                <span>Hint: {q.hint}</span>
              </p>
            )}

            {isChecked && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  isCorrect
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
                    : "border-amber-400/30 bg-amber-400/10 text-amber-100"
                }`}
              >
                {isCorrect ? (
                  <p className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 size={14} className="text-emerald-300" />
                    Great job! {q.explanation}
                  </p>
                ) : (
                  <p>
                    Good try! Check the concept or tap Hint and try again — you&apos;ve got this!
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
