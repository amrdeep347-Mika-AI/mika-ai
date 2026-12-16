"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Atom, BookOpen, PieChart, Sparkles, Zap } from "lucide-react";
import { SHOWCASE_SAMPLE_LESSONS } from "@/lib/curriculum/showcaseSampleLessons";

export default function ShowcasePage() {
  const samples = [
    {
      ...SHOWCASE_SAMPLE_LESSONS["class6-fractions"],
      icon: PieChart,
      badge: "Class 6 • Mathematics",
      highlights: [
        "3D extruded fraction pie slices rising dynamically",
        "Proportional numerator/denominator readout & equivalent bar",
        "English + Hindi synchronization + Quick Checks",
      ],
    },
    {
      ...SHOWCASE_SAMPLE_LESSONS["class10-electricity"],
      icon: Zap,
      badge: "Class 10 • Science",
      highlights: [
        "Benchtop DC battery, closing knife switch & filament glow",
        "Live analog ammeter deflection & flowing electron current",
        "Ohm's Law numericals, misconceptions & quiz checks",
      ],
    },
    {
      ...SHOWCASE_SAMPLE_LESSONS["class12-electrostatics"],
      icon: Atom,
      badge: "Class 12 • Physics",
      highlights: [
        "3D shaded +q1 / -q2 dipole & equipotential contours",
        "Curved electric field flux lines & moving test charge",
        "Inverse-square force vectors & CBSE board problems",
      ],
    },
  ];

  return (
    <main className="min-h-screen bg-[#040a18] px-5 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 transition hover:text-cyan-300"
          >
            <ArrowLeft size={16} /> Back to Mika AI
          </Link>
          <Link
            href="/boards"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-300/40"
          >
            <BookOpen size={14} /> Browse Full CBSE 1–12
          </Link>
        </div>

        <header className="mt-10 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-cyan-200">
            <Sparkles size={12} /> Interactive Visual Classroom Proof of Concept
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
            3D Teacher + Synchronized{" "}
            <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-emerald-300 bg-clip-text text-transparent">
              Educational Video Scenes
            </span>
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
            Launch any of the three flagship studio lessons below to test Mika&apos;s
            full-body 3D skeletal teacher rig, subject-specific illuminated visuals,
            bilingual switching, and interactive understanding checks.
          </p>
        </header>

        <section className="mt-10 grid gap-6 md:grid-cols-3">
          {samples.map((sample) => {
            const Icon = sample.icon;
            return (
              <article
                key={sample.id}
                className="flex flex-col justify-between rounded-3xl border border-cyan-300/15 bg-gradient-to-br from-[#0b1f3d]/85 to-[#071226]/95 p-6 shadow-xl backdrop-blur-xl transition hover:-translate-y-1 hover:border-cyan-300/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-cyan-300/25 bg-cyan-400/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-cyan-200">
                      {sample.badge}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-400/15 text-cyan-200">
                      <Icon size={20} />
                    </div>
                  </div>

                  <h2 className="mt-4 text-xl font-black text-white">
                    {sample.chapter}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-cyan-300">
                    {sample.topic}
                  </p>
                  <p className="mt-3 text-xs leading-5 text-slate-300">
                    {sample.tagline}
                  </p>

                  <ul className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs text-slate-300">
                    {sample.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={sample.routePath}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-3 text-xs font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
                >
                  Open Live Lesson
                  <ArrowRight size={15} />
                </Link>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
