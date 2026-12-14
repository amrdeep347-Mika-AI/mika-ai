"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application boundary error:", error.message);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#040816] px-5 text-white">
      <div className="max-w-lg rounded-3xl border border-red-400/20 bg-[#081321]/90 p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-400/10 text-red-300">
          <AlertTriangle size={26} />
        </div>
        <h1 className="mt-5 text-2xl font-black">Something went wrong</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Mika hit an unexpected error loading this view. Your saved progress remains safe.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950"
          >
            <RotateCcw size={16} />
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
