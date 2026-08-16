"use client";

import Link from "next/link";
import { Brain, BookOpen, Clock3, Gamepad2, UserRound } from "lucide-react";

const features = [
  { icon: UserRound, title: "Understands You", desc: "AI adapts to your learning style", slug: "adaptive-learning" },
  { icon: BookOpen, title: "Explains Better", desc: "Complex topics made simple", slug: "ai-teacher" },
  { icon: Brain, title: "Remembers You", desc: "Tracks your progress", slug: "progress" },
  { icon: Clock3, title: "Teaches 24/7", desc: "Always available", slug: "ai-teacher" },
  { icon: Gamepad2, title: "Interactive", desc: "Quizzes & activities", slug: "quizzes" },
];

export default function FeatureStrip() {
  return (
    <section className="relative z-20 -mt-8 pb-12">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6">
        <div className="grid overflow-hidden rounded-2xl border border-cyan-500/15 bg-[#081321]/90 backdrop-blur-2xl sm:grid-cols-2 lg:grid-cols-5">
          {features.map((item, index) => {
            const Icon = item.icon;
            return (
              <Link key={item.title} href={`/features/${item.slug}`} className={`group flex items-center gap-4 px-6 py-5 transition hover:bg-cyan-500/5 ${index !== features.length - 1 ? "border-b border-cyan-500/15 lg:border-b-0 lg:border-r" : ""}`}>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 transition group-hover:bg-cyan-500/15">
                  <Icon size={21} className="text-cyan-300" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
