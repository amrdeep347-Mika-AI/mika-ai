"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Lightbulb,
  MessageCircle,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { CommonMistake } from "@/lib/ai/types";
import type { QuizConfidenceLevel } from "@/lib/dashboard/spacedRepetition";

export interface QuizItem {
  question: string;
  options: string[];
  answer: string;
  assessmentToken?: string;
}

export interface QuizServerVerificationSummary {
  status: "idle" | "verifying" | "verified" | "expired" | "unauthenticated" | "error";
  verifiedMasteryState?: string | null;
  verifiedPersistedCount?: number;
  message?: string | null;
}

interface FuturisticQuizPanelProps {
  questions: QuizItem[];
  quizAnswers: Record<number, string>;
  quizConfidence?: Record<number, QuizConfidenceLevel>;
  commonMistakes?: CommonMistake[];
  understandingResult: boolean;
  allQuizAnswered: boolean;
  explainLoading?: boolean;
  serverVerification?: QuizServerVerificationSummary;
  onSelectAnswer: (qIndex: number, option: string) => void;
  onSelectConfidence?: (qIndex: number, level: QuizConfidenceLevel) => void;
  onExplainMistake?: (params: {
    questionIndex: number;
    question: string;
    studentAnswer: string;
    correctAnswer: string;
    isCorrect?: boolean;
    confidence?: QuizConfidenceLevel;
    studentReasoning?: string;
    assessmentToken?: string;
  }) => void;
  onCheckAnswers: (reasoningByQuestion?: Record<number, string>) => void;
  onRetryQuiz: () => void;
  onFinishTopic: () => void;
  onBackToLesson?: () => void;
}

const CONFIDENCE_OPTIONS: ReadonlyArray<{
  value: QuizConfidenceLevel;
  label: string;
}> = [
  { value: "unsure", label: "Not sure" },
  { value: "somewhat", label: "Somewhat sure" },
  { value: "confident", label: "Confident" },
];

/**
 * Interactive dark-glass quiz arena with optional metacognitive confidence calibration,
 * misconception-targeted "Explain Why" triggers, NCERT common-mistake reinforcement,
 * and zero pre-attempt answer spoilers.
 */
export function FuturisticQuizPanel({
  questions,
  quizAnswers,
  quizConfidence = {},
  commonMistakes = [],
  understandingResult,
  allQuizAnswered,
  explainLoading = false,
  serverVerification,
  onSelectAnswer,
  onSelectConfidence,
  onExplainMistake,
  onCheckAnswers,
  onRetryQuiz,
  onFinishTopic,
  onBackToLesson,
}: FuturisticQuizPanelProps) {
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [reasoningByQ, setReasoningByQ] = useState<Record<number, string>>({});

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
  const pickedConfidence = quizConfidence[safeIdx];

  const correctCount = understandingResult
    ? questions.filter((q, i) => quizAnswers[i] === q.answer).length
    : 0;

  const isCurrentRight = understandingResult && picked === currentQ.answer;
  const isHighConfidenceMiss =
    understandingResult &&
    !isCurrentRight &&
    pickedConfidence === "confident";
  const isLuckyGuess =
    understandingResult && isCurrentRight && pickedConfidence === "unsure";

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

        {/* Optional Confidence Check (Metacognitive Calibration) */}
        {!understandingResult && onSelectConfidence && picked && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <span className="text-[11px] font-semibold text-slate-300">
              How sure do you feel about this answer?
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CONFIDENCE_OPTIONS.map((opt) => {
                const active = pickedConfidence === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSelectConfidence(safeIdx, opt.value)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                      active
                        ? "bg-cyan-400 text-slate-950"
                        : "border border-white/10 bg-slate-900/80 text-slate-300 hover:border-cyan-300/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Diagnostic Post-Attempt Explanation & Ask Mika Misconception Repair */}
        {understandingResult && (
          <div
            aria-live="polite"
            className={`mt-4 space-y-2.5 rounded-xl border px-3.5 py-3 text-xs ${
              isCurrentRight
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
                : isHighConfidenceMiss
                  ? "border-rose-400/40 bg-rose-500/15 text-rose-100"
                  : "border-amber-400/30 bg-amber-400/10 text-amber-100"
            }`}
          >
            {isCurrentRight ? (
              <p className="font-bold">
                {isLuckyGuess
                  ? "You got it right even though you felt unsure! Ask Mika for a quick recap so this sticks permanently."
                  : "Spot on! Strong conceptual recall — Mika is cheering for you!"}
              </p>
            ) : (
              <div className="space-y-1.5">
                {isHighConfidenceMiss && (
                  <p className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-rose-200">
                    <AlertTriangle size={11} />
                    High-Confidence Trap Detected — Scheduled for Urgent Review
                  </p>
                )}
                <p>
                  You picked{" "}
                  <span className="font-bold text-white">{picked}</span>, while the right answer is{" "}
                  <span className="font-black text-cyan-200">
                    {currentQ.answer}
                  </span>
                  . Let Mika walk you through why so you never get caught by this again!
                </p>
              </div>
            )}

            {onExplainMistake && picked && (
              <div className="space-y-2 pt-1">
                <div className="space-y-1">
                  <label
                    htmlFor={`quiz-reasoning-${safeIdx}`}
                    className="block text-[10px] font-bold text-slate-300"
                  >
                    {isCurrentRight
                      ? "Share why you chose this answer — Mika verifies your reasoning for mastery:"
                      : "Share your thinking (optional) — helps Mika diagnose the exact step:"}
                  </label>
                  <input
                    id={`quiz-reasoning-${safeIdx}`}
                    data-testid="quiz-reasoning-input"
                    type="text"
                    maxLength={200}
                    value={reasoningByQ[safeIdx] ?? ""}
                    onChange={(e) =>
                      setReasoningByQ((prev) => ({
                        ...prev,
                        [safeIdx]: e.target.value,
                      }))
                    }
                    placeholder={
                      isCurrentRight
                        ? "e.g. I applied I = V / R = 12 / 4 = 3 A..."
                        : "e.g. I added both denominators together..."
                    }
                    className="w-full rounded-lg border border-white/15 bg-slate-950/75 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-400 focus:border-cyan-300 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={explainLoading}
                  data-testid="quiz-explain-with-mika-btn"
                  onClick={() =>
                    onExplainMistake({
                      questionIndex: safeIdx,
                      question: currentQ.question,
                      studentAnswer: picked,
                      correctAnswer: currentQ.answer,
                      isCorrect: isCurrentRight,
                      confidence: pickedConfidence,
                      studentReasoning: (reasoningByQ[safeIdx] ?? "").trim() || undefined,
                      assessmentToken: currentQ.assessmentToken,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-cyan-400/15 px-3 py-1.5 text-[11px] font-bold text-cyan-100 transition hover:bg-cyan-400/25 disabled:opacity-50"
                >
                  <MessageCircle size={12} />
                  {isCurrentRight
                    ? isLuckyGuess
                      ? "Ask Mika to reinforce why this is right"
                      : "Verify my reasoning with Mika"
                    : "Explain why I missed this with Mika"}
                </button>
              </div>
            )}

            {serverVerification && serverVerification.status !== "idle" && (
              <div
                data-testid="quiz-server-verification-badge"
                className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                  serverVerification.status === "verified"
                    ? "border-emerald-300/35 bg-emerald-500/15 text-emerald-100"
                    : serverVerification.status === "expired" ||
                        serverVerification.status === "unauthenticated"
                      ? "border-amber-300/35 bg-amber-500/15 text-amber-100"
                      : serverVerification.status === "error"
                        ? "border-rose-300/35 bg-rose-500/15 text-rose-100"
                        : "border-cyan-300/25 bg-cyan-500/10 text-cyan-100"
                }`}
              >
                {serverVerification.status === "verifying" &&
                  "Verifying your assessment securely on the server..."}
                {serverVerification.status === "verified" &&
                  (serverVerification.message ||
                    `Server-verified check recorded${
                      serverVerification.verifiedMasteryState
                        ? ` • Mastery state: ${serverVerification.verifiedMasteryState.replace(/_/g, " ")}`
                        : ""
                    }`)}
                {serverVerification.status === "expired" &&
                  (serverVerification.message ||
                    "Assessment token expired — click Retry Quiz to refresh a new verified check.")}
                {serverVerification.status === "unauthenticated" &&
                  (serverVerification.message ||
                    "Session expired — sign in again to record verified mastery.")}
                {serverVerification.status === "error" &&
                  (serverVerification.message ||
                    "Could not reach server verification right now — you can still review with Mika.")}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Automatic NCERT Misconception Repair Cards on <100% Quiz */}
      {understandingResult &&
        correctCount < questions.length &&
        commonMistakes.length > 0 && (
          <div className="mt-3.5 space-y-2 rounded-2xl border border-amber-300/25 bg-amber-400/[0.07] p-3.5 text-xs">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
              <Lightbulb size={12} />
              Watch Out — Common NCERT Mistakes for This Topic
            </p>
            <div className="space-y-2">
              {commonMistakes.slice(0, 2).map((m, idx) => (
                <div
                  key={m.id ?? idx}
                  className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5"
                >
                  <p className="font-bold text-amber-100">{m.mistake}</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">{m.whyItIsWrong}</p>
                  <p className="mt-1 text-[11px] font-semibold text-emerald-300">
                    Right approach: {m.correctApproach}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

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
            onClick={() => onCheckAnswers(reasoningByQ)}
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
