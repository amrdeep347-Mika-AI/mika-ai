"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { BrainCircuit, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const menu = [
  { label: "Home", href: "/#hero", id: "hero" },
  { label: "Features", href: "/#features", id: "features" },
  { label: "How It Works", href: "/#how-it-works", id: "how-it-works" },
  { label: "Curriculum", href: "/boards", id: "curriculum" },
];

export default function Navbar() {
  const [visible, setVisible] = useState(true);
  const [active, setActive] = useState("hero");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let activeSession = true;
    supabase.auth.getSession().then(({ data }) => {
      if (activeSession) {
        setIsAuthenticated(Boolean(data.session));
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (activeSession) {
        setIsAuthenticated(Boolean(session));
      }
    });

    return () => {
      activeSession = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let lastScroll = window.scrollY;
    const handleScroll = () => {
      const current = window.scrollY;
      setVisible(current <= 10 || current < lastScroll);
      lastScroll = current;

      for (const id of ["hero", "features", "how-it-works", "subjects", "results", "testimonials", "dashboard", "faq", "footer"]) {
        const section = document.getElementById(id);
        if (!section) continue;
        const top = section.offsetTop - 160;
        if (current >= top && current < top + section.offsetHeight) {
          setActive(id);
          break;
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const closeMobile = () => setMobileOpen(false);

  return (
    <motion.nav
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: visible ? 0 : -120, opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.25, ease: "easeInOut" }}
      className="fixed left-1/2 top-4 z-50 w-[94%] max-w-7xl -translate-x-1/2"
    >
      <div className="rounded-3xl border border-white/10 bg-[#07101d]/80 px-4 py-3 shadow-2xl backdrop-blur-2xl sm:px-6">
        <div className="flex items-center justify-between">
          <Link href="/" onClick={closeMobile} className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 shadow-lg">
              <BrainCircuit className="text-white" size={23} />
            </div>
            <div className="hidden sm:block">
              <span className="block text-lg font-bold text-white">Mika AI</span>
              <p className="text-[11px] text-cyan-200">Your Personal AI Teacher</p>
            </div>
          </Link>

          <div className="hidden items-center gap-7 lg:flex">
            {menu.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={`font-medium transition ${active === item.id ? "text-cyan-300" : "text-white hover:text-cyan-300"}`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="hidden items-center gap-3 sm:flex">
            <Link
              href="/try-mika"
              className="rounded-full border border-cyan-400/25 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:border-cyan-300/60 hover:bg-cyan-400/10"
            >
              Try Demo
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-cyan-300/40 hover:bg-white/5"
                >
                  Dashboard
                </Link>
                <Link
                  href="/boards"
                  className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:scale-[1.03]"
                >
                  Open Classroom
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-cyan-300/40 hover:bg-white/5"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:scale-[1.03]"
                >
                  Start Learning
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white sm:hidden"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="mt-3 space-y-2 border-t border-white/10 pt-3 sm:hidden">
            {menu.map((item) => (
              <Link key={item.id} href={item.href} onClick={closeMobile} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/5 hover:text-cyan-300">
                {item.label}
              </Link>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {isAuthenticated ? (
                <>
                  <Link href="/dashboard" onClick={closeMobile} className="rounded-xl border border-white/10 px-3 py-2.5 text-center text-sm font-semibold text-white">Dashboard</Link>
                  <Link href="/boards" onClick={closeMobile} className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-3 py-2.5 text-center text-sm font-bold text-white">Classroom</Link>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={closeMobile} className="rounded-xl border border-white/10 px-3 py-2.5 text-center text-sm font-semibold text-white">Login</Link>
                  <Link href="/signup" onClick={closeMobile} className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-3 py-2.5 text-center text-sm font-bold text-white">Start Learning</Link>
                </>
              )}
            </div>
            <Link href="/try-mika" onClick={closeMobile} className="block rounded-xl border border-cyan-400/25 px-3 py-2 text-center text-xs font-semibold text-cyan-200">
              Try 3 Free Lessons Without Account
            </Link>
          </div>
        )}
      </div>
    </motion.nav>
  );
}
