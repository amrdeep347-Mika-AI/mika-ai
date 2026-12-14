import Link from "next/link";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { MIKA_PLAN_CONCEPTS } from "@/lib/billing/plans";

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#061225] px-5 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-300"
        >
          <ArrowLeft size={16} /> Back to Mika AI
        </Link>

        <section className="mt-10 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">
            Mika AI Plans
          </p>
          <h1 className="mt-3 text-4xl font-black md:text-5xl">
            Free to start. Built to scale responsibly.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
            Payments and paid subscriptions are not active in this pre-launch version.
            You can explore 3 demo topics right away or create a free student account.
          </p>
        </section>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {MIKA_PLAN_CONCEPTS.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0b1930]/85 p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-black">{plan.name}</h2>
                  <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-bold text-cyan-300">
                    {plan.billingActive ? "Active" : "Planned"}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  {plan.summary}
                </p>
                <p className="mt-4 text-sm font-bold text-cyan-200">
                  {plan.priceLabel}
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-300">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check size={14} className="mt-0.5 shrink-0 text-cyan-300" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6">
                {plan.id === "free" ? (
                  <Link
                    href="/try-mika"
                    className="block rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-4 py-2.5 text-center text-xs font-bold text-white"
                  >
                    Try 3 Free Lessons
                  </Link>
                ) : (
                  <Link
                    href="/contact"
                    className="block rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-center text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Register Interest
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b1930]/70 px-6 py-4 text-xs text-slate-400 sm:flex-row">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-cyan-300" />
            <span>No charges or auto-renewals exist until billing is explicitly launched.</span>
          </div>
          <Link href="/refund-policy" className="font-semibold text-cyan-300 hover:underline">
            View Planned Refund Policy →
          </Link>
        </div>
      </div>
    </main>
  );
}
