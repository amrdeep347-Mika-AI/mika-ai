"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  MessageCircle,
  GraduationCap,
  ClipboardCheck,
  TrendingUp,
  ArrowRight,
} from "lucide-react";

const steps = [
  {
    number: "01",
    icon: MessageCircle,
    title: "Ask Anything",
    description:
      "Choose a topic or ask Mika what you want to understand.",
    color: "#06b6d4",
  },
  {
    number: "02",
    icon: GraduationCap,
    title: "Learn with Mika",
    description:
      "Get clear explanations, examples, visuals and guided teaching.",
    color: "#3b82f6",
  },
  {
    number: "03",
    icon: ClipboardCheck,
    title: "Practice",
    description:
      "Answer interactive questions and get instant, helpful feedback.",
    color: "#10b981",
  },
  {
    number: "04",
    icon: TrendingUp,
    title: "Master & Grow",
    description:
      "Mika tracks your progress and recommends what to learn next.",
    color: "#8b5cf6",
  },
];

export default function ExperienceSection() {
  return (
    <section className="relative overflow-hidden py-10 sm:py-12 lg:py-14">
      {/* Background glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[280px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/[0.06] blur-[140px]" />
      </div>

      {/* SAME WIDE CONTAINER STYLE AS THE SECTIONS BELOW */}
      <div className="relative z-10 mx-auto w-full max-w-[1920px] px-7 sm:px-8 lg:px-10">
        {/* Heading */}
        <div className="mx-auto mb-7 max-w-2xl text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-cyan-400">
            EXPERIENCE MIKA AI
          </p>

          <h2 className="mt-2 text-3xl font-black leading-tight text-white sm:text-4xl">
            Learn Smarter.
            <span className="block bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              Every Step Guided by AI.
            </span>
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
            From your first question to topic mastery, Mika guides every step
            with personalized AI teaching.
          </p>
        </div>

        {/* Learning journey */}
        <div className="relative">
          {/* Connecting line */}
          <div className="absolute left-[12.5%] right-[12.5%] top-7 hidden h-px bg-cyan-400/15 lg:block" />

          {/* Moving light */}
          <motion.div
            initial={{ x: "-120%", opacity: 0 }}
            whileInView={{
              x: "650%",
              opacity: [0, 1, 1, 0],
            }}
            viewport={{ once: true }}
            transition={{
              duration: 4.5,
              ease: "linear",
            }}
            className="absolute left-[12.5%] top-[27px] hidden h-px w-24 bg-gradient-to-r from-transparent via-cyan-300 to-transparent lg:block"
          />

          {/* Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => {
              const Icon = step.icon;

              return (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.4,
                    delay: index * 0.07,
                  }}
                  whileHover={{ y: -4 }}
                  className="group relative"
                >
                  {/* Step number */}
                  <div className="relative z-10 mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-cyan-400/25 bg-[#0d1323] shadow-[0_0_25px_rgba(34,211,238,0.08)]">
                    <div
                      className="absolute inset-1 rounded-full opacity-20 blur-md transition-opacity duration-300 group-hover:opacity-40"
                      style={{
                        backgroundColor: step.color,
                      }}
                    />

                    <span className="relative text-xs font-bold text-cyan-300">
                      {step.number}
                    </span>
                  </div>

                  {/* Card */}
                  <div className="relative h-[176px] overflow-hidden rounded-2xl border border-cyan-500/15 bg-gradient-to-b from-[#111c2e] to-[#0c1424] px-5 py-4 text-center shadow-lg shadow-black/10 transition-all duration-300 group-hover:border-cyan-400/30">
                    {/* Hover glow */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                      style={{
                        background: `radial-gradient(circle at top, ${step.color}18, transparent 65%)`,
                      }}
                    />

                    {/* Icon */}
                    <div
                      className="relative mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${step.color}18`,
                      }}
                    >
                      <Icon size={18} color={step.color} />
                    </div>

                    <h3 className="relative text-[15px] font-bold text-white">
                      {step.title}
                    </h3>

                    <p className="relative mx-auto mt-1.5 max-w-[300px] text-[11px] leading-5 text-slate-400">
                      {step.description}
                    </p>

                    <span className="relative mt-2.5 inline-flex rounded-full border border-cyan-500/15 bg-cyan-500/8 px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.15em] text-cyan-300">
                      AI STEP
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* CTA */}
        <div className="mt-6 flex justify-center">
          <Link
            href="/try-mika"
            className="group inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/5 px-4 py-2 text-xs font-semibold text-cyan-300 transition-all duration-300 hover:border-cyan-300/40 hover:bg-cyan-400/10"
          >
            Try Mika Free

            <ArrowRight
              size={14}
              className="transition-transform duration-300 group-hover:translate-x-1"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}