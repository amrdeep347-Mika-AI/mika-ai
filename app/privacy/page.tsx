import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#061225] px-5 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-300"
        >
          <ArrowLeft size={16} /> Back to Mika AI
        </Link>
        <section className="mt-12 space-y-6 rounded-3xl border border-white/10 bg-[#0b1930]/80 p-8 md:p-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">
              Mika AI
            </p>
            <h1 className="mt-3 text-4xl font-black">Privacy Notice</h1>
          </div>

          <p className="text-sm leading-7 text-slate-300">
            Mika AI is designed with student privacy and data minimization at its core.
            Only the data needed to authenticate your account, store your curriculum
            preferences, and save your personal learning progress is collected.
          </p>

          <div className="space-y-4 text-sm leading-7 text-slate-400">
            <div>
              <h2 className="font-bold text-white">1. Data We Store</h2>
              <p>
                Authentication identifiers, optional onboarding preferences (board,
                class, teaching language), and student quiz/lesson progress records
                strictly isolated per authenticated user ID via database Row-Level Security.
              </p>
            </div>
            <div>
              <h2 className="font-bold text-white">2. AI Processing</h2>
              <p>
                Questions asked to Professor Mika are processed server-side to generate
                educational explanations without exposing private credentials or API keys.
              </p>
            </div>
            <div>
              <h2 className="font-bold text-white">3. Legal Review Notice</h2>
              <p>
                Before commercial launch and guardian/school onboarding, the founder
                should finalize jurisdiction-specific compliance notices (such as India DPDP
                Act parental consent disclosures) with legal counsel.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
