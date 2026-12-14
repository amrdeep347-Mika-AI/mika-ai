import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function RefundPolicyPage() {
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
            <h1 className="mt-3 text-4xl font-black">Refund &amp; Cancellation Policy</h1>
          </div>

          <p className="text-sm leading-7 text-slate-300">
            Mika AI currently operates in free-access mode with no active payment
            checkout or paid charges.
          </p>

          <div className="space-y-4 text-sm leading-7 text-slate-400">
            <div>
              <h2 className="font-bold text-white">When Paid Plans Launch</h2>
              <p>
                Once Student Premium, Family, or School plans are enabled by Mika AI:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Subscriptions can be cancelled anytime before the next billing cycle.</li>
                <li>Billing webhook and cancellation timelines will appear clearly at checkout before any charge occurs.</li>
                <li>Duplicate or erroneous charges will always be eligible for full review and reversal via our support team.</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
