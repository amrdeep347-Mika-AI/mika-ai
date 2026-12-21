"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import {
  buildDeterministicCoachBriefing,
  type CoachFactSheet,
  type StudyPlanBlock,
  type WeeklyCoachDayPlan,
} from "@/lib/coach/deterministicCoach";

interface StudyCoachCardProps {
  defaultLanguage: LessonLanguage;
  profileFingerprint: string;
  factSheet: CoachFactSheet;
  todayBlocks: StudyPlanBlock[];
  weeklyPlan: WeeklyCoachDayPlan[];
}

interface CoachNarrative {
  greeting: string;
  todayFocusSummary: string;
  strengthSpotlight: string;
  growthAreaCoaching: string;
  planAdjustmentNote: string;
  coachAnswer?: string;
}

const LANGUAGES: Array<{ value: LessonLanguage; label: string }> = [
  { value: "English", label: "EN" },
  { value: "Hindi", label: "हिंदी" },
  { value: "Hinglish", label: "Hinglish" },
];

const MODE_BADGE_STYLES: Record<WeeklyCoachDayPlan["mode"], string> = {
  repair: "border-rose-500/35 bg-rose-500/10 text-rose-200",
  revision: "border-amber-500/35 bg-amber-500/10 text-amber-200",
  new_concept: "border-cyan-500/35 bg-cyan-500/10 text-cyan-200",
  consolidation: "border-emerald-500/35 bg-emerald-500/10 text-emerald-200",
};

export function StudyCoachCard({
  defaultLanguage,
  profileFingerprint,
  factSheet,
  todayBlocks,
  weeklyPlan,
}: StudyCoachCardProps) {
  const [language, setLanguage] = useState<LessonLanguage>(defaultLanguage);
  const [aiNarrativesByLang, setAiNarrativesByLang] = useState<
    Partial<Record<LessonLanguage, { source: string; narrative: CoachNarrative }>>
  >({});
  const [loadingBriefing, setLoadingBriefing] = useState(false);
  const [showWeeklyPlan, setShowWeeklyPlan] = useState(false);
  const [showAskDrawer, setShowAskDrawer] = useState(false);
  const [questionInput, setQuestionInput] = useState("");
  const [askingCoach, setAskingCoach] = useState(false);
  const [coachAnswer, setCoachAnswer] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);

  const deterministic = useMemo(
    () =>
      buildDeterministicCoachBriefing({
        factSheet,
        language,
        todayBlocks,
        weeklyPlan,
      }),
    [factSheet, language, todayBlocks, weeklyPlan]
  );

  const activeAi = aiNarrativesByLang[language];
  const narrative: CoachNarrative = activeAi?.narrative ?? deterministic;
  const sourceBadge =
    activeAi?.source === "gemini"
      ? "Mika AI Coach"
      : activeAi?.source === "cache"
        ? "Mika AI Coach (Cached)"
        : "Smart Study Plan";

  async function handleRefreshAiBriefing() {
    setLoadingBriefing(true);
    setCoachError(null);
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "briefing",
          language,
          profileFingerprint,
          factSheet,
        }),
      });
      if (!res.ok) {
        setCoachError("Coach synthesis is busy right now — showing your smart plan.");
        return;
      }
      const json = (await res.json()) as {
        source?: string;
        narrative?: CoachNarrative;
      };
      if (json.narrative) {
        setAiNarrativesByLang((prev) => ({
          ...prev,
          [language]: {
            source: json.source ?? "deterministic_fallback",
            narrative: json.narrative!,
          },
        }));
      }
    } catch {
      setCoachError("Offline mode — showing your local smart study plan.");
    } finally {
      setLoadingBriefing(false);
    }
  }

  async function handleAskCoach(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = questionInput.trim();
    if (trimmed.length < 2) return;
    setAskingCoach(true);
    setCoachError(null);
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "question",
          language,
          profileFingerprint,
          question: trimmed,
          factSheet,
        }),
      });
      if (!res.ok) {
        const fb = buildDeterministicCoachBriefing({
          factSheet,
          language,
          todayBlocks,
          weeklyPlan,
          question: trimmed,
        });
        setCoachAnswer(fb.coachAnswer ?? null);
        return;
      }
      const json = (await res.json()) as {
        narrative?: CoachNarrative;
      };
      setCoachAnswer(json.narrative?.coachAnswer ?? null);
      setQuestionInput("");
    } catch {
      const fb = buildDeterministicCoachBriefing({
        factSheet,
        language,
        todayBlocks,
        weeklyPlan,
        question: trimmed,
      });
      setCoachAnswer(fb.coachAnswer ?? null);
    } finally {
      setAskingCoach(false);
    }
  }

  const totalTodayMinutes =
    todayBlocks.reduce((sum, b) => sum + b.estimatedMinutes, 0) || 12;

  return (
    <section
      aria-label="Mika AI Study Coach"
      className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#0b1730] via-[#091225] to-[#070e1d] p-5 shadow-[0_16px_48px_-18px_rgba(6,182,212,0.22)]"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cyan-200">
              <Sparkles className="h-3 w-3 text-cyan-300" />
              <span>{sourceBadge}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Clock className="h-3 w-3" />
              <span>~{totalTodayMinutes} min today</span>
            </span>
          </div>
          <h2 className="text-base font-bold text-white sm:text-lg">
            {narrative.greeting}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Coach language switcher"
            className="inline-flex rounded-xl border border-slate-800 bg-slate-950/90 p-0.5"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.value}
                type="button"
                onClick={() => setLanguage(lang.value)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  language === lang.value
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loadingBriefing}
            onClick={() => void handleRefreshAiBriefing()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-60"
          >
            {loadingBriefing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{activeAi ? "Refresh Briefing" : "Personalise with AI"}</span>
          </button>
        </div>
      </div>

      {/* Main Coaching Summary */}
      <p className="mt-3 text-sm leading-relaxed text-slate-200">
        {narrative.todayFocusSummary}
      </p>

      {/* Honest Strength vs Growth Coaching Row */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Strength Spotlight</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {narrative.strengthSpotlight}
          </p>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Focus Guidance</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {narrative.growthAreaCoaching}
          </p>
        </div>
      </div>

      {/* Today's Structured Study Blocks */}
      {todayBlocks.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold uppercase tracking-wider text-slate-400">
              Today&apos;s Achievable Plan
            </span>
            <span className="text-[11px] text-slate-400">
              {narrative.planAdjustmentNote}
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {todayBlocks.map((blk) => (
              <Link
                key={blk.id}
                href={blk.href}
                className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/75 p-3 transition hover:border-cyan-400/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-cyan-300">
                    <span>Step {blk.order}</span>
                    <span className="text-slate-400">~{blk.estimatedMinutes}m</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-bold text-white group-hover:text-cyan-200">
                    {blk.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                    {blk.reason}
                  </p>
                </div>
                <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300">
                  <span>Start</span>
                  <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Action Footer: 7-Day Plan Toggle + Ask Study Coach */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
        <button
          type="button"
          onClick={() => setShowWeeklyPlan((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/40 hover:text-white"
        >
          <CalendarDays className="h-3.5 w-3.5 text-cyan-300" />
          <span>7-Day Adaptive Plan</span>
          {showWeeklyPlan ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowAskDrawer((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/40 hover:text-white"
        >
          <MessageSquare className="h-3.5 w-3.5 text-sky-300" />
          <span>Ask Mika Coach</span>
        </button>

        {coachError && (
          <span className="text-[11px] text-amber-300">{coachError}</span>
        )}
      </div>

      {/* Collapsible 7-Day Adaptive Plan */}
      {showWeeklyPlan && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {weeklyPlan.map((day) => (
            <div
              key={day.dateKey}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-2.5"
            >
              <div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-white">{day.dayLabel}</span>
                  <span className="text-slate-500">~{day.estimatedMinutes}m</span>
                </div>
                <span
                  className={`mt-1.5 inline-flex rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${MODE_BADGE_STYLES[day.mode]}`}
                >
                  {day.mode.replace("_", " ")}
                </span>
                <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
                  {day.focusTitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Ask Coach Planning Drawer */}
      {showAskDrawer && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
          <form
            onSubmit={(e) => void handleAskCoach(e)}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              maxLength={400}
              placeholder={
                language === "Hindi"
                  ? "पूछें: इस हफ्ते परीक्षा की तैयारी कैसे करूँ?"
                  : language === "Hinglish"
                    ? "Puchho: Exam ke liye iss hafte kya revise karun?"
                    : "Ask Mika: How should I plan my revision before my exam?"
              }
              className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={askingCoach || questionInput.trim().length < 2}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
            >
              {askingCoach ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Ask</span>
            </button>
          </form>

          {coachAnswer && (
            <div className="flex items-start gap-2 rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3 text-xs leading-relaxed text-slate-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <p>{coachAnswer}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
