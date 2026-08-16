import Link from "next/link";
import { ArrowLeft, ArrowRight, Brain, BookOpen, Gamepad2, Sparkles } from "lucide-react";

const features = [
  ["ai-teacher", "AI Teacher", "Step-by-step teaching, questions and explanations.", Sparkles],
  ["adaptive-learning", "Adaptive Learning", "Learning experiences that can respond to the student.", Brain],
  ["progress", "Progress Tracking", "XP, lesson history and learning progress.", BookOpen],
  ["quizzes", "Interactive Quizzes", "Practice, feedback and topic-level checks.", Gamepad2],
] as const;

export default function FeaturesPage() {
  return <main className="min-h-screen bg-[#061225] px-5 py-10 text-white">
    <div className="mx-auto max-w-6xl">
      <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-300"><ArrowLeft size={16} /> Back to Mika AI</Link>
      <div className="mt-16 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">Why Mika AI</p>
        <h1 className="mt-3 text-4xl font-black md:text-6xl">A classroom built around the student.</h1>
        <p className="mt-5 text-lg leading-8 text-slate-400">Mika combines teaching, practice and progress into one learning journey.</p>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {features.map(([slug, title, description, Icon]) => <Link key={slug} href={`/features/${slug}`} className="group rounded-3xl border border-white/10 bg-[#0b1930]/80 p-7 transition hover:-translate-y-1 hover:border-cyan-300/30">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300"><Icon size={24} /></div>
          <h2 className="mt-6 text-2xl font-black">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
          <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-cyan-300">Explore <ArrowRight size={16} className="transition group-hover:translate-x-1" /></span>
        </Link>)}
      </div>
    </div>
  </main>;
}
