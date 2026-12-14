"use client";

import Link from "next/link";
import { Check } from "lucide-react";

const planConcepts = [
  {
    title: "Free Access",
    status: "Active Now",
    subtitle: "3 free demo topics + student account",
    border: "border-cyan-400/30",
    features: ["Try 3 free lessons", "English & Hindi", "Progress tracking"],
    href: "/try-mika",
  },
  {
    title: "Student Premium",
    status: "Coming Soon",
    subtitle: "Planned tier (billing not active)",
    border: "border-cyan-400/15",
    features: ["Extended AI Q&A", "Adaptive quizzes", "Full class library"],
    href: "/pricing",
  },
  {
    title: "Family & School",
    status: "Coming Soon",
    subtitle: "Planned tier (billing not active)",
    border: "border-violet-400/30",
    features: ["Multi-student seats", "School rollout tools", "Dedicated support"],
    href: "/pricing",
  },
] as const;

export default function PricingRow() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {planConcepts.map((plan) => (
        <Link
          key={plan.title}
          href={plan.href}
          className={`relative flex min-h-[180px] flex-col justify-between rounded-[10px] border ${plan.border} bg-[#081321]/90 px-5 py-4 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_0_35px_rgba(0,220,255,.12)]`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">{plan.title}</h3>
              <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-bold text-cyan-300">
                {plan.status}
              </span>
            </div>

            <p className="mt-2 text-xs text-slate-400">{plan.subtitle}</p>
          </div>

          <div className="mt-3 space-y-1.5 text-xs">
            {plan.features.map((feat) => (
              <div key={feat} className="flex items-center gap-2">
                <Check size={14} className="shrink-0 text-cyan-300" />
                <span className="text-slate-300">{feat}</span>
              </div>
            ))}
          </div>
        </Link>
      ))}
    </div>
  );
}
