import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function Page() {
  return <main className="min-h-screen bg-[#061225] px-5 py-10 text-white"><div className="mx-auto max-w-3xl"><Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-300"><ArrowLeft size={16} /> Back to Mika AI</Link><section className="mt-16 rounded-3xl border border-white/10 bg-[#0b1930]/80 p-8 md:p-12"><p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">Mika AI</p><h1 className="mt-3 text-4xl font-black md:text-5xl">Help Center</h1><p className="mt-6 text-base leading-8 text-slate-400">Start with Login, choose your learning preferences, explore the curriculum, open a topic and enter the Mika classroom. More support tools will be added as the product grows.</p></section></div></main>;
}
