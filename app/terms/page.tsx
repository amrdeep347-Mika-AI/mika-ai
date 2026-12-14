import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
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
            <h1 className="mt-3 text-4xl font-black">Terms of Use</h1>
          </div>

          <div className="space-y-4 text-sm leading-7 text-slate-400">
            <div>
              <h2 className="font-bold text-white">1. Educational Companion</h2>
              <p>
                Mika AI provides interactive NCERT-aligned study assistance, practice
                questions, and AI tutoring. Students, parents, and educators should
                verify exam-critical material against official school textbooks.
              </p>
            </div>
            <div>
              <h2 className="font-bold text-white">2. Acceptable Use</h2>
              <p>
                Accounts are intended for individual student study. Automated scraping,
                bypassing demo/rate limits, or attempting unauthorized access to other
                student records is strictly prohibited.
              </p>
            </div>
            <div>
              <h2 className="font-bold text-white">3. Billing Status</h2>
              <p>
                Paid subscriptions are currently disabled in this version. Final
                commercial terms will apply only when paid plans are explicitly enabled.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
