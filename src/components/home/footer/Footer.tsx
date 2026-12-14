"use client";

import { useState } from "react";
import Link from "next/link";
import { BrainCircuit, Send } from "lucide-react";

export default function Footer() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");

  function handleUpdatesSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setNotice("Product updates list opens soon — reach us anytime via Contact.");
    setEmail("");
  }

  return (
    <footer className="relative overflow-hidden bg-gradient-to-r from-[#081321] via-[#0b1d32] to-[#081321]">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-[220px] w-[900px] -translate-x-1/2 rounded-full bg-cyan-500/8 blur-[140px]" />

      <div className="relative z-10 mx-auto max-w-[1500px] px-6 py-8 sm:px-8">
        {/* Main footer */}
        <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10">
                <BrainCircuit size={21} className="text-cyan-300" />
              </div>

              <div>
                <h2 className="text-lg font-bold leading-none text-white">
                  Mika AI
                </h2>
                <p className="mt-1 text-[11px] text-slate-400">
                  Your Personal AI Teacher
                </p>
              </div>
            </Link>

            <p className="mt-3 max-w-md text-xs leading-5 text-slate-400">
              Personalized learning with interactive lessons, practice,
              quizzes and an AI teacher that is always ready to help.
            </p>

            <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
              <Link
                href="/boards"
                className="rounded-lg border border-cyan-400/15 bg-white/5 px-3 py-1.5 text-cyan-300 transition hover:border-cyan-300 hover:bg-cyan-500/10"
              >
                Explore Curriculum
              </Link>
              <Link
                href="/try-mika"
                className="rounded-lg border border-cyan-400/15 bg-white/5 px-3 py-1.5 text-slate-200 transition hover:border-cyan-300 hover:bg-cyan-500/10"
              >
                Free Demo
              </Link>
            </div>
          </div>

          {/* Product */}
          <div className="lg:col-span-2">
            <h3 className="mb-3 text-sm font-bold text-white">Product</h3>

            <div className="space-y-2 text-xs">
              <Link
                href="/try-mika"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                Try Mika Free
              </Link>

              <Link
                href="/boards"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                Curriculum
              </Link>

              <Link
                href="/#features"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                Features
              </Link>

              <Link
                href="/features/ai-teacher"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                AI Teacher
              </Link>

              <Link
                href="/pricing"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                Pricing
              </Link>
            </div>
          </div>

          {/* Company */}
          <div className="lg:col-span-2">
            <h3 className="mb-3 text-sm font-bold text-white">Company</h3>

            <div className="space-y-2 text-xs">
              <Link
                href="/about"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                About Mika
              </Link>

              <Link
                href="/contact"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                Contact
              </Link>

              <Link
                href="/help"
                className="block text-slate-400 transition hover:text-cyan-300"
              >
                Help Center
              </Link>
            </div>
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-3">
            <h3 className="mb-2 text-sm font-bold text-white">
              Stay Updated
            </h3>

            <p className="text-xs leading-5 text-slate-400">
              Get learning tips and product updates from Mika AI.
            </p>

            <form
              onSubmit={handleUpdatesSubmit}
              className="relative mt-3"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                aria-label="Email address"
                className="h-10 w-full rounded-lg border border-cyan-400/20 bg-white/5 py-2 pl-4 pr-12 text-xs text-white outline-none placeholder:text-slate-500 focus:border-cyan-300"
              />

              <button
                type="submit"
                aria-label="Subscribe"
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md bg-gradient-to-r from-cyan-400 to-blue-600 transition hover:scale-105"
              >
                <Send size={13} className="text-white" />
              </button>
            </form>
            {notice && (
              <p className="mt-2 text-[11px] text-cyan-300">{notice}</p>
            )}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-7 flex flex-col gap-2 border-t border-cyan-400/10 pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Mika AI. All rights reserved.</p>

          <div className="flex gap-4">
            <Link href="/privacy" className="transition hover:text-cyan-300">
              Privacy
            </Link>

            <Link href="/terms" className="transition hover:text-cyan-300">
              Terms
            </Link>

            <Link href="/refund-policy" className="transition hover:text-cyan-300">
              Refund Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}