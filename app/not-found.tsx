import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#040816] px-5 text-white">
      <div className="max-w-lg rounded-3xl border border-cyan-400/20 bg-[#081321]/90 p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300">
          <Compass size={26} />
        </div>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">
          404 • Page Not Found
        </p>
        <h1 className="mt-3 text-3xl font-black">
          We couldn&apos;t find that classroom page.
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          The link may have moved or the curriculum page doesn&apos;t exist yet. Let&apos;s take you back to Mika AI.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2.5 text-sm font-bold text-white"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
          <Link
            href="/boards"
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
          >
            Browse Curriculum
          </Link>
        </div>
      </div>
    </main>
  );
}
