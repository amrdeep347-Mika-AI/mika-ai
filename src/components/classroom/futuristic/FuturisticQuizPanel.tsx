"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";

export interface QuizItem {
  question: string;
  options: string[];
  answer: string;
}

interface FuturisticQuizPanelProps {
  questions: QuizItem[];
  quizAnswers: Record<number, string>;
  understandingResult: boolean;
  allQuizAnswered: boolean;
  onSelectAnswer: (qIndex: number, option: string) => void;
  onCheckAnswers: () => void;
  onRetryQuiz: () => void;
  onFinishTopic: () => void;
  onBackToLesson?: () => void;
}

/**
 * Interactive dark-glass quiz arena with question-by-question stepping, retry flow,
 * encouraging Mika feedback, and zero pre-attempt answer spoilers.
 */
export function FuturisticQuizPanel({
  questions,
  quizAnswers,
  understandingResult,
  allQuizAnswered,
  onSelectAnswer,
  onCheckAnswers,
  onRetryQuiz,
  onFinishTopic,
  onBackToLesson,
}: FuturisticQuizPanelProps) {
  const [activeQIndex, setActiveQIndex] = useState(0);

  if (questions.length === 0) {
    return (
      <div className="flex min-h-[440px] flex-col items-center justify-center rounded-3xl border border-white/15 bg-[#091830]/80 p-6 text-center backdrop-blur-2xl">
        <p className="text-sm font-bold text-slate-300">
          No understanding question was provided for this topic.
        </p>
        <button
          type="button"
          onClick={onFinishTopic}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-cyan-300"
        >
          Finish Topic &amp; Claim XP
          <ArrowRight size={14} />
        </button>
      </div>
    );
  }

  const safeIdx = Math.min(activeQIndex, questions.length - 1);
  const currentQ = questions[safeIdx];
  const picked = quizAnswers[safeIdx] ?? null;

  const correctCount = understandingResult
    ? questions.filter((q, i) => quizAnswers[i] === q.answer).length
    : 0;

  return (
    <div className="relative min-h-[440px] overflow-hidden rounded-3xl border border-cyan-300/20 bg-gradient-to-br from-[#081935]/95 via-[#071226]/95 to-[#0c1d3d]/95 p-5 text-left shadow-[0_0_50px_rgba(34,211,238,0.08)] backdrop-blur-2xl">
      {/* Header & Progress Dots */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
            Understanding Check
          </p>
          <p className="text-xs font-bold text-slate-300">
            Question {safeIdx + 1} of {questions.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {questions.map((_, i) => {
            const answered = Boolean(quizAnswers[i]);
            const correct =
              understandingResult && quizAnswers[i] === questions[i].answer;
            const wrong =
              understandingResult &&
              answered &&
              quizAnswers[i] !== questions[i].answer;

            return (
              <button
                key={i}
                type="button"
                onClick={() => setActiveQIndex(i)}
                aria-label={`Go to question ${i + 1}`}
                className={`flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-black transition ${
                  i === safeIdx
                    ? "ring-2 ring-cyan-300 ring-offset-2 ring-offset-[#081935]"
                    : ""
                } ${
                  correct
                    ? "bg-emerald-400 text-slate-950"
                    : wrong
                      ? "bg-amber-400 text-slate-950"
                      : answered
                        ? "bg-cyan-400 text-slate-950"
                        : "border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focused Question Card */}
      <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 sm:p-5">
        <h3 className="text-base font-black leading-6 text-white">
          {currentQ.question}
        </h3>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(currentQ.options ?? []).map((option, optIdx) => {
            const isSelected = picked === option;
            const isCorrect =
              understandingResult && option === currentQ.answer;
            const isWrong =
              understandingResult && isSelected && option !== currentQ.answer;
            const letter = String.fromCharCode(65 + optIdx);

            return (
              <button
                key={option}
                type="button"
                disabled={understandingResult}
                onClick={() => onSelectAnswer(safeIdx, option)}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-xs font-bold transition motion-reduce:transition-none ${
                  isCorrect
                    ? "border-emerald-400 bg-emerald-400/20 text-emerald-100 shadow-[0_0_20px_rgba(52,211,153,0.2)]"
                    : isWrong
                      ? "border-amber-400 bg-amber-400/20 text-amber-100"
                      : isSelected
                        ? "border-cyan-300 bg-cyan-400/20 text-white shadow-[0_0_18px_rgba(34,211,238,0.22)]"
                        : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/40 hover:bg-white/[0.08]"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-black ${
                    isCorrect
                      ? "bg-emerald-400 text-slate-950"
                      : isWrong
                        ? "bg-amber-400 text-slate-950"
                        : isSelected
                          ? "bg-cyan-400 text-slate-950"
                          : "bg-white/10 text-slate-300"
                  }`}
                >
                  {letter}
                </span>
                <span className="flex-1">{option}</span>
                {isCorrect && (
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-300" />
                )}
                {isWrong && (
                  <XCircle size={16} className="shrink-0 text-amber-300" />
                )}
              </button>
            );
          })}
        </div>

        {/* Encouraging Post-Attempt Explanation */}
        {understandingResult && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs ${
              picked === currentQ.answer
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
                : "border-amber-400/30 bg-amber-400/10 text-amber-100"
            }`}
          >
            {picked === currentQ.answer ? (
              <p className="font-bold">
                Spot on! Mika is cheering for you!
              </p>
            ) : (
              <p>
                Great effort! The right answer is{" "}
                <span className="font-black text-cyan-200">
                  {currentQ.answer}
                </span>
                . Keep going — every mistake makes your brain stronger!
              </p>
            )}
          </div>
        )}
      </div>

      {/* Navigation & Submit Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBackToLesson && !understandingResult && (
            <button
              type="button"
              onClick={onBackToLesson}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-300 hover:text-white"
            >
              Review Lesson
            </button>
          )}
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setActiveQIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:border-cyan-300/30 disabled:opacity-30"
          >
            <ArrowLeft size={13} />
            Prev
          </button>
          {safeIdx < questions.length - 1 && (
            <button
              type="button"
              onClick={() =>
                setActiveQIndex((i) => Math.min(questions.length - 1, i + 1))
              }
              className="inline-flex items-center gap-1 rounded-xl border border-cyan-300/30 bg-cyan-400/15 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-400/25"
            >
              Next Question
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {!understandingResult ? (
          <button
            type="button"
            disabled={!allQuizAnswered}
            onClick={onCheckAnswers}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-xs font-black text-slate-950 shadow-[0_0_25px_rgba(34,211,238,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles size={14} />
            Check Answer{questions.length > 1 ? "s" : ""}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-400/15 px-3 py-2 text-xs font-black text-emerald-200">
              <Award size={14} />
              Score: {correctCount} / {questions.length}
            </div>

            {correctCount < questions.length && (
              <button
                type="button"
                onClick={() => {
                  setActiveQIndex(0);
                  onRetryQuiz();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-white hover:border-cyan-300/40"
              >
                <RotateCcw size={13} />
                Retry Quiz
              </button>
            )}

            <button
              type="button"
              onClick={onFinishTopic}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 shadow-[0_0_25px_rgba(52,211,153,0.3)] hover:brightness-110"
            >
              Finish Topic &amp; Save Progress
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
