"use client";

import { useState, type FormEvent } from "react";
import {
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

export interface AskMikaChatMessage {
  role: "student" | "mika";
  text: string;
  strategyUsed?: TeachingStrategy;
  strategyLabel?: string;
  microCheck?: {
    question: string;
    hint?: string;
  };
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

/**
 * Adaptive Ask Mika AI companion panel with 9-strategy escalation, strategy-effectiveness
 * feedback ("Helped" / "Still unclear"), misconception uncertainty awareness, and micro-checks.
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
}: FuturisticAskMikaProps) {
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [ratedMessages, setRatedMessages] = useState<
    Record<number, "helpful" | "unhelpful">
  >({});

  return (
    <div className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-500/[0.08] via-[#09172e]/90 to-indigo-500/[0.06] p-4 shadow-[inset_0_0_30px_rgba(34,211,238,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-cyan-200">
          <MessageCircle size={13} className="text-cyan-300" />
          Ask Mika — Adaptive AI Tutor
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
              {triedStrategiesCount > 0 ? ` (${Math.min(triedStrategiesCount, 9)}/9)` : ""}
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
          className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1 text-xs"
        >
          {messages.map((msg, i) => {
            const rating = ratedMessages[i];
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
                  {msg.role === "mika" && msg.strategyLabel && (
                    <span className="rounded-full border border-cyan-300/25 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                      {msg.strategyLabel}
                    </span>
                  )}
                </div>

                {msg.role === "mika" && msg.misconceptionAnalysis && (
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

                <p className="mt-1">{msg.text}</p>

                {msg.role === "mika" && msg.microCheck?.question && (
                  <div className="mt-2 rounded-lg border border-indigo-300/20 bg-indigo-500/10 p-2.5 text-[11px]">
                    <p className="flex items-start gap-1.5 font-semibold text-indigo-100">
                      <Lightbulb
                        size={12}
                        className="mt-0.5 shrink-0 text-amber-300"
                      />
                      <span>Quick Check: {msg.microCheck.question}</span>
                    </p>
                    {msg.microCheck.hint && (
                      <div className="mt-1.5">
                        {revealedHints[i] ? (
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
                        )}
                      </div>
                    )}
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
          type="text"
          value={inputValue}
          onChange={(e) => onChangeInput(e.target.value)}
          placeholder="Ask Mika or share your thinking step (English or Hindi)..."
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
