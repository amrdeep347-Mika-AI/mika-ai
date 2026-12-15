"use client";

import type { FormEvent } from "react";
import { Loader2, MessageCircle, Send, Sparkles } from "lucide-react";

interface ChatMessage {
  role: "student" | "mika";
  text: string;
}

interface FuturisticAskMikaProps {
  messages: ChatMessage[];
  inputValue: string;
  loading: boolean;
  error: string;
  onChangeInput: (val: string) => void;
  onSubmit: (e: FormEvent) => void;
  onQuickPrompt: (promptText: string) => void;
}

const QUICK_PROMPTS = [
  "Explain this much simpler",
  "Give me a fun real-life example",
  "Break it down step by step",
  "Samjhao simple Hindi mein",
] as const;

/**
 * Interactive Ask Mika AI companion panel with one-tap smart prompts and follow-up history.
 */
export function FuturisticAskMika({
  messages,
  inputValue,
  loading,
  error,
  onChangeInput,
  onSubmit,
  onQuickPrompt,
}: FuturisticAskMikaProps) {
  return (
    <div className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-500/[0.08] via-[#09172e]/90 to-indigo-500/[0.06] p-4 shadow-[inset_0_0_30px_rgba(34,211,238,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-cyan-200">
          <MessageCircle size={13} className="text-cyan-300" />
          Ask Mika — Personal AI Doubt Solver
        </p>
        <span className="text-[10px] font-semibold text-slate-400">
          Hindi • English • Hinglish
        </span>
      </div>

      {/* One-Tap Quick Prompts */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((promptText) => (
          <button
            key={promptText}
            type="button"
            disabled={loading}
            onClick={() => onQuickPrompt(promptText)}
            className="inline-flex items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 transition hover:border-cyan-300/50 hover:bg-cyan-400/20 disabled:opacity-45"
          >
            <Sparkles size={10} className="text-cyan-300" />
            {promptText}
          </button>
        ))}
      </div>

      {messages.length > 0 && (
        <div className="mt-3 max-h-36 space-y-2 overflow-y-auto pr-1 text-xs">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`rounded-xl px-3 py-2 leading-5 ${
                msg.role === "student"
                  ? "ml-6 border border-cyan-400/20 bg-cyan-400/15 text-cyan-50"
                  : "mr-6 border border-white/10 bg-slate-950/70 text-slate-100"
              }`}
            >
              <span className="font-black text-cyan-300">
                {msg.role === "student" ? "You: " : "Mika: "}
              </span>
              {msg.text}
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="mt-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-200">
          {error}
        </p>
      )}

      <form onSubmit={onSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => onChangeInput(e.target.value)}
          placeholder="Ask Mika anything about this step (English or Hindi)..."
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
