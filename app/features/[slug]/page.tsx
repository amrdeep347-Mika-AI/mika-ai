import Link from "next/link";
import { ArrowLeft, ArrowRight, Brain, BookOpen, Gamepad2, Sparkles } from "lucide-react";

const content: Record<string, { title: string; description: string; icon: typeof Brain; bullets: string[] }> = {
  "ai-teacher": { title: "Your AI Teacher", description: "Mika explains concepts step by step, answers questions and adjusts the lesson to the learner.", icon: Sparkles, bullets: ["Step-by-step explanations", "Ask questions in natural language", "Practice immediately after teaching"] },
  "adaptive-learning": { title: "Learning That Adapts", description: "Mika can personalize the pace, examples and practice based on how a student learns.", icon: Brain, bullets: ["Personalized explanations", "Difficulty can grow with confidence", "Learning progress stays connected"] },
  progress: { title: "Progress That Matters", description: "Every completed lesson and quiz contributes to a clear picture of the student's learning journey.", icon: BookOpen, bullets: ["Lesson history", "XP and level progression", "Scores and completion tracking"] },
  quizzes: { title: "Interactive Practice", description: "Turn every lesson into active learning with questions, feedback and practice.", icon: Gamepad2, bullets: ["Topic-based questions", "Instant feedback", "Practice before moving ahead"] },
};

export default async function FeaturePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const feature = content[slug] ?? content["ai-teacher"];
  const Icon = feature.icon;
  return (
    <main className="min-h-screen bg-[#061225] px-5 py-8 text-white">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-300"><ArrowLeft size={16} /> Back to Mika AI</Link>
        <section className="mt-16 rounded-3xl border border-cyan-400/15 bg-[#0b1930]/80 p-8 shadow-2xl backdrop-blur-xl md:p-14">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300"><Icon size={28} /></div>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">Mika AI</p>
          <h1 className="mt-3 text-4xl font-black md:text-6xl">{feature.title}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-400">{feature.description}</p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">{feature.bullets.map((bullet) => <div key={bullet} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm font-semibold text-slate-200">✓ {bullet}</div>)}</div>
          <div className="mt-10 flex flex-wrap gap-3"><Link href="/login" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-6 py-3 font-bold">Start Learning <ArrowRight size={17} /></Link><Link href="/boards" className="rounded-xl border border-white/10 px-6 py-3 font-semibold text-slate-200">Explore Curriculum</Link></div>
        </section>
      </div>
    </main>
  );
}
