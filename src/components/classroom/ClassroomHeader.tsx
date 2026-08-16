"use client";

import { Maximize2, Minimize2, ArrowLeft } from "lucide-react";

interface Props {
  title: string;
  current: number;
  total: number;
  xp: number;
  coins: number;
  fullscreen: boolean;
  onFullscreen: () => void;
  onExit?: () => void;
}

export default function ClassroomHeader({ title, current, total, xp, coins, fullscreen, onFullscreen, onExit }: Props) {
  const progress = total === 0 ? 0 : (current / total) * 100;

  return (
    <header className="sticky top-0 z-40 border-b border-cyan-400/10 bg-[#06101d]/90 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-4 py-3 sm:px-6">
        {fullscreen && onExit ? (
          <button type="button" onClick={onExit} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/30 hover:text-cyan-300" aria-label="Exit classroom">
            <ArrowLeft size={18} />
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-cyan-300 sm:inline-flex">Mika Classroom</span>
            <h1 className="truncate text-sm font-black text-white sm:text-base">{title}</h1>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5">
              <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-[10px] font-semibold text-slate-500">{current}/{total}</span>
          </div>
        </div>
        <div className="hidden items-center gap-3 sm:flex">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center"><div className="text-[9px] uppercase tracking-wider text-slate-500">XP</div><div className="text-sm font-black text-cyan-300">{xp}</div></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center"><div className="text-[9px] uppercase tracking-wider text-slate-500">Coins</div><div className="text-sm font-black text-amber-300">{coins}</div></div>
        </div>
        <button type="button" onClick={onFullscreen} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/5 text-cyan-300 transition hover:bg-cyan-400/10" aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}>
          {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      </div>
    </header>
  );
}
