"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, GraduationCap, Languages, School } from "lucide-react";

const boards = ["CBSE", "ICSE", "State Board"];
const languages = ["English", "Hindi", "Hinglish"];

export default function OnboardingPage() {
  const router = useRouter();
  const [board, setBoard] = useState("CBSE");
  const [classNumber, setClassNumber] = useState("6");
  const [language, setLanguage] = useState("English");

  function finish() {
    localStorage.setItem("mika_learning_preferences", JSON.stringify({ board, classNumber, language }));
    router.push(board === "CBSE" && classNumber === "6" ? "/boards/cbse/classes/6" : "/dashboard");
  }

  return <main className="min-h-screen bg-[#061225] px-5 py-10 text-white"><div className="mx-auto max-w-3xl"><div className="text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300"><GraduationCap /></div><p className="mt-5 text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">Welcome to Mika AI</p><h1 className="mt-3 text-4xl font-black md:text-5xl">Let Mika know how you learn.</h1><p className="mt-4 text-slate-400">Choose your board, class and teaching language. You can change these later.</p></div>
  <div className="mt-10 space-y-6 rounded-3xl border border-white/10 bg-[#0b1930]/80 p-6 md:p-8">
    <section><div className="mb-3 flex items-center gap-2 text-sm font-bold"><School size={17} className="text-cyan-300" /> Board</div><div className="grid grid-cols-3 gap-2">{boards.map((item) => <button key={item} type="button" onClick={() => setBoard(item)} className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${board === item ? "border-cyan-300 bg-cyan-400/10 text-cyan-200" : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20"}`}>{item}{board === item && <Check size={15} className="mx-auto mt-1" />}</button>)}</div></section>
    <section><div className="mb-3 flex items-center gap-2 text-sm font-bold"><GraduationCap size={17} className="text-cyan-300" /> Class</div><div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{Array.from({ length: 12 }, (_, i) => String(i + 1)).map((item) => <button key={item} type="button" onClick={() => setClassNumber(item)} className={`rounded-xl border px-2 py-3 text-sm font-bold transition ${classNumber === item ? "border-cyan-300 bg-cyan-400/10 text-cyan-200" : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20"}`}>{item}</button>)}</div></section>
    <section><div className="mb-3 flex items-center gap-2 text-sm font-bold"><Languages size={17} className="text-cyan-300" /> Teaching language</div><div className="grid grid-cols-3 gap-2">{languages.map((item) => <button key={item} type="button" onClick={() => setLanguage(item)} className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${language === item ? "border-cyan-300 bg-cyan-400/10 text-cyan-200" : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20"}`}>{item}</button>)}</div></section>
    <button type="button" onClick={finish} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-3.5 font-bold text-white shadow-lg shadow-cyan-500/10">Enter Mika Classroom <ArrowRight size={18} /></button>
  </div></div></main>;
}
