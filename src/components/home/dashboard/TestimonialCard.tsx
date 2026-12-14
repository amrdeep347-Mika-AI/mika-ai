"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  BookOpen,
  Languages,
  Target,
  Award,
} from "lucide-react";

const highlights = [
  {
    badge: "Step 01",
    title: "Guided Step-by-Step Teaching",
    summary:
      "Mika breaks NCERT concepts into bite-sized steps with whiteboard illustrations and daily-life examples before testing understanding.",
    detail: "Live interactive whiteboard & voice narration",
    icon: BookOpen,
  },
  {
    badge: "Step 02",
    title: "Learn in English, Hindi, or Hinglish",
    summary:
      "Switch teaching languages directly in the classroom so every student learns in the language they feel most comfortable with.",
    detail: "Browser speech & structured bilingual explanations",
    icon: Languages,
  },
  {
    badge: "Step 03",
    title: "Mastery Quizzes & Instant Feedback",
    summary:
      "Every lesson ends with interactive questions, clear answer feedback, and practice exercises that adapt to school grade levels.",
    detail: "Concept check + full topic quiz",
    icon: Target,
  },
  {
    badge: "Step 04",
    title: "Private Student Dashboard",
    summary:
      "Track completed topics, accuracy, XP, coins, streaks, and recommended next lessons securely in your personal dashboard.",
    detail: "Row-level isolated student progress",
    icon: Award,
  },
] as const;

export default function TestimonialCard() {
  const [index, setIndex] = useState(0);
  const current = highlights[index];
  const Icon = current.icon;

  function prevSlide() {
    setIndex((currentIdx) => (currentIdx - 1 + highlights.length) % highlights.length);
  }

  function nextSlide() {
    setIndex((currentIdx) => (currentIdx + 1) % highlights.length);
  }

  return (
    <div className="relative flex min-h-[370px] flex-col justify-between overflow-hidden rounded-[10px] border border-cyan-400/20 bg-[#081321]/90 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-cyan-400/10 px-7 py-3">
        <h3 className="text-[19px] font-bold text-white">
          Inside a Mika Session
        </h3>

        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous highlight"
            onClick={prevSlide}
            className="flex h-7 w-9 items-center justify-center rounded-full border border-cyan-400/20 text-cyan-300 transition hover:bg-cyan-500/10"
          >
            <ChevronLeft size={17} />
          </button>

          <button
            type="button"
            aria-label="Next highlight"
            onClick={nextSlide}
            className="flex h-7 w-9 items-center justify-center rounded-full border border-cyan-400/20 text-cyan-300 transition hover:bg-cyan-500/10"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-7">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-[11px] font-bold text-cyan-300">
            <Sparkles size={13} />
            <span>{current.badge}</span>
          </div>

          <h4 className="mt-4 text-xl font-black text-white">{current.title}</h4>

          <p className="mt-3 text-[15px] leading-7 text-slate-300">
            {current.summary}
          </p>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
              <Icon size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Built for NCERT Learners</p>
              <p className="text-xs text-slate-400">{current.detail}</p>
            </div>
          </div>

          <Link
            href="/try-mika"
            className="shrink-0 text-xs font-bold text-cyan-300 transition hover:text-white"
          >
            Try Free →
          </Link>
        </div>

        <div className="mt-5 flex justify-center gap-1.5">
          {highlights.map((item, idx) => (
            <button
              key={item.badge}
              type="button"
              aria-label={`Show ${item.title}`}
              onClick={() => setIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === index ? "w-6 bg-cyan-400" : "w-2 bg-slate-600 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
