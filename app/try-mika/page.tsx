"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  Languages,
  Loader2,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { compareNaturalTopicOrder } from "@/lib/curriculum/normalize";

interface Subject {
  id: string;
  name: string;
  slug: string;
}
interface Chapter {
  id: string;
  name: string;
  slug: string;
  chapter_number: number | null;
  description?: string | null;
}
interface Topic {
  id: string;
  name: string;
  slug: string;
}

const DEMO_COUNT_KEY = "mika_demo_completed_topics";
const DEMO_USED_KEY = "mika_demo_used_topic_ids";

export default function TryMikaPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [selectedClass, setSelectedClass] = useState<number>(6);
  const [liveClassNumbers, setLiveClassNumbers] = useState<Set<number>>(
    () => new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  );
  const [subject, setSubject] = useState<Subject | null>(null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [completedCount, setCompletedCount] = useState(0);
  const [usedTopicIds, setUsedTopicIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;

    async function loadLiveClasses() {
      const { data } = await supabase
        .from("classes")
        .select("class_number, subjects(id, is_active)");

      if (!active || !Array.isArray(data)) return;
      const liveSet = new Set<number>();
      for (const cls of data) {
        const hasSubjects = (cls.subjects ?? []).some(
          (s: { id?: string; is_active?: boolean | null }) =>
            Boolean(s.id) && s.is_active !== false
        );
        if (hasSubjects) liveSet.add(Number(cls.class_number));
      }
      if (liveSet.size > 0) setLiveClassNumbers(liveSet);
    }

    void loadLiveClasses();

    const timer = window.setTimeout(() => {
      setCompletedCount(Number(localStorage.getItem(DEMO_COUNT_KEY) ?? "0"));
      try {
        setUsedTopicIds(JSON.parse(localStorage.getItem(DEMO_USED_KEY) ?? "[]"));
      } catch {
        setUsedTopicIds([]);
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  async function chooseClass(classNum: number) {
    setSelectedClass(classNum);
    setSubject(null);
    setChapter(null);
    setTopic(null);
    setLoading(true);
    setError("");
    const { data: boardData, error: boardError } = await supabase
      .from("boards")
      .select("id")
      .eq("slug", "cbse")
      .single();
    if (boardError || !boardData) {
      setError("CBSE curriculum is temporarily unavailable.");
      setLoading(false);
      return;
    }
    const { data: classData, error: classError } = await supabase
      .from("classes")
      .select("id")
      .eq("board_id", boardData.id)
      .eq("class_number", classNum)
      .single();
    if (classError || !classData) {
      setError(`Class ${classNum} curriculum is temporarily unavailable.`);
      setLoading(false);
      return;
    }
    const { data, error: subjectError } = await supabase
      .from("subjects")
      .select("id, name, slug")
      .eq("class_id", classData.id)
      .eq("is_active", true)
      .order("display_order", { ascending: true });
    if (subjectError) {
      setError("Unable to load subjects.");
    } else {
      setSubjects(data ?? []);
      setStep(3);
    }
    setLoading(false);
  }

  async function chooseSubject(value: Subject) {
    setSubject(value);
    setChapter(null);
    setTopic(null);
    setLoading(true);
    setError("");
    const { data, error: chapterError } = await supabase
      .from("chapters")
      .select("id, name, slug, chapter_number, description")
      .eq("subject_id", value.id)
      .order("chapter_number", { ascending: true });
    if (chapterError) setError("Unable to load chapters.");
    else {
      setChapters(data ?? []);
      setStep(4);
    }
    setLoading(false);
  }

  async function chooseChapter(value: Chapter) {
    setChapter(value);
    setTopic(null);
    setLoading(true);
    setError("");
    const { data, error: topicError } = await supabase
      .from("topics")
      .select("id, name, slug")
      .eq("chapter_id", value.id)
      .order("created_at", { ascending: true });
    if (topicError) setError("Unable to load topics.");
    else {
      const sorted = [...(data ?? [])].sort((a, b) =>
        compareNaturalTopicOrder(a.name, b.name)
      );
      setTopics(sorted);
      setStep(5);
    }
    setLoading(false);
  }

  const availableTopics = useMemo(
    () => topics.filter((item) => !usedTopicIds.includes(item.id)),
    [topics, usedTopicIds]
  );

  function startFreeLesson() {
    if (!topic || !subject || !chapter) return;
    if (completedCount >= 3) {
      router.push("/login?reason=demo-complete");
      return;
    }
    if (usedTopicIds.includes(topic.id)) {
      setError(
        "You have already used this topic. Choose another topic for your free experience."
      );
      return;
    }
    const params = new URLSearchParams({
      demo: "1",
      topic: topic.slug,
      freeSlot: String(completedCount + 1),
    });
    router.push(
      `/boards/cbse/classes/${selectedClass}/subjects/${subject.slug}/chapters/${chapter.slug}?${params.toString()}`
    );
  }

  const progress = Math.round((step / 5) * 100);
  const stepLabels = ["Board", "Class", "Subject", "Chapter", "Topic"];

  return (
    <main className="min-h-screen bg-[#040816] text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[8%] top-[10%] h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[140px]" />
        <div className="absolute right-[-100px] top-[20%] h-[500px] w-[500px] rounded-full bg-blue-600/10 blur-[150px]" />
      </div>
      <div className="relative z-10 mx-auto max-w-6xl px-5 py-8 sm:px-8 lg:py-12">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-400 transition hover:text-cyan-300"
        >
          <ArrowLeft size={16} /> Back to Mika AI
        </button>
        <div className="mx-auto max-w-4xl text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10">
            <Sparkles className="text-cyan-300" size={26} />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.35em] text-cyan-300">
            TRY MIKA FREE
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">
            Pick a topic. <span className="text-cyan-300">Let Mika teach.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
            Choose your curriculum and experience three complete topic lessons
            before you need an account.
          </p>
          <div className="mx-auto mt-7 max-w-2xl">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>Free lessons used: {completedCount}/3</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
        <div className="mx-auto mt-10 grid max-w-5xl gap-6 lg:grid-cols-[220px_1fr]">
          <aside className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-xl">
            <p className="px-3 pb-3 text-xs font-bold uppercase tracking-widest text-slate-500">
              Your path
            </p>
            {stepLabels.map((label, index) => {
              const number = index + 1;
              const active = number === step;
              const done = number < step;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={number > step}
                  onClick={() => number < step && setStep(number)}
                  className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-semibold transition ${
                    active
                      ? "bg-cyan-400/10 text-cyan-300"
                      : done
                        ? "text-white hover:bg-white/5"
                        : "text-slate-600"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs ${
                      active
                        ? "bg-cyan-400 text-slate-950"
                        : done
                          ? "bg-emerald-400/10 text-emerald-300"
                          : "bg-white/5"
                    }`}
                  >
                    {done ? <Check size={14} /> : number}
                  </span>
                  {label}
                </button>
              );
            })}
          </aside>
          <section className="min-h-[520px] rounded-3xl border border-cyan-400/10 bg-[#081321]/90 p-6 shadow-2xl backdrop-blur-2xl sm:p-9">
            {error && (
              <div className="mb-5 rounded-2xl border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}
            {loading ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
                <Loader2 className="animate-spin text-cyan-300" size={30} />
                <p className="mt-4 text-sm font-semibold text-slate-300">
                  Loading your curriculum...
                </p>
              </div>
            ) : (
              <>
                {step === 1 && (
                  <ChoiceStep
                    title="What board do you study in?"
                    subtitle="Mika will use your curriculum to guide the experience."
                    icon={<BookOpen className="text-cyan-300" />}
                  >
                    <ChoiceButton
                      selected
                      onClick={() => setStep(2)}
                      title="CBSE"
                      description="Central Board of Secondary Education"
                    />
                    <ChoiceButton
                      disabled
                      title="CISCE"
                      description="Coming soon"
                    />
                    <ChoiceButton
                      disabled
                      title="State Boards"
                      description="Coming soon"
                    />
                  </ChoiceStep>
                )}
                {step === 2 && (
                  <ChoiceStep
                    title="Which class are you in?"
                    subtitle="Choose any CBSE Class (1–12) to experience three free topic lessons before signing in."
                    icon={<GraduationCap className="text-cyan-300" />}
                  >
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(
                        (classNum) => {
                          const isLive = liveClassNumbers.has(classNum);
                          return (
                            <button
                              key={classNum}
                              type="button"
                              disabled={!isLive}
                              onClick={() => void chooseClass(classNum)}
                              className={`rounded-2xl border px-4 py-5 text-center font-bold transition ${
                                isLive
                                  ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300 hover:bg-cyan-400/15"
                                  : "cursor-not-allowed border-white/5 bg-white/[0.02] text-slate-600"
                              }`}
                            >
                              Class {classNum}
                              {!isLive && (
                                <span className="mt-1 block text-[9px] font-medium">
                                  Soon
                                </span>
                              )}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </ChoiceStep>
                )}
                {step === 3 && (
                  <ChoiceStep
                    title="Choose a subject"
                    subtitle={`CBSE • Class ${selectedClass}`}
                    icon={<Languages className="text-cyan-300" />}
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      {subjects.map((item) => (
                        <ChoiceButton
                          key={item.id}
                          onClick={() => void chooseSubject(item)}
                          title={item.name}
                          description="Explore chapters and topics"
                        />
                      ))}
                    </div>
                  </ChoiceStep>
                )}
                {step === 4 && (
                  <ChoiceStep
                    title="Choose a chapter"
                    subtitle={subject?.name ?? "Your subject"}
                    icon={<BookOpen className="text-cyan-300" />}
                  >
                    <div className="space-y-3">
                      {chapters.map((item) => (
                        <ChoiceButton
                          key={item.id}
                          onClick={() => void chooseChapter(item)}
                          title={`${
                            item.chapter_number
                              ? `${item.chapter_number}. `
                              : ""
                          }${item.name}`}
                          description={
                            item.description ??
                            "Start exploring this chapter with Mika."
                          }
                        />
                      ))}
                    </div>
                  </ChoiceStep>
                )}
                {step === 5 && (
                  <ChoiceStep
                    title="Pick your first topic"
                    subtitle={`${subject?.name} • ${chapter?.name}`}
                    icon={<Sparkles className="text-cyan-300" />}
                  >
                    {completedCount >= 3 ? (
                      <div className="rounded-3xl border border-cyan-400/20 bg-cyan-400/5 p-8 text-center">
                        <h3 className="text-2xl font-black">
                          Your 3 free lessons are complete 🎉
                        </h3>
                        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-400">
                          Create your free account to keep learning with Mika and
                          save your progress.
                        </p>
                        <button
                          onClick={() =>
                            router.push("/login?reason=demo-complete")
                          }
                          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-cyan-300"
                        >
                          Continue Learning <ArrowRight size={16} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-3">
                          {availableTopics.map((item) => (
                            <ChoiceButton
                              key={item.id}
                              selected={topic?.id === item.id}
                              onClick={() => setTopic(item)}
                              title={item.name}
                              description="Free topic experience"
                            />
                          ))}
                        </div>
                        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/5 p-4 text-sm text-slate-300 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <span className="font-bold text-emerald-300">
                              Free lesson {completedCount + 1} of 3.
                            </span>{" "}
                            No account required.
                          </div>
                          <button
                            disabled={!topic}
                            onClick={startFreeLesson}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2.5 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Teach me this <ArrowRight size={14} />
                          </button>
                        </div>
                      </>
                    )}
                  </ChoiceStep>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function ChoiceStep({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-7 flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/10">
          {icon}
        </div>
        <div>
          <h2 className="text-2xl font-black sm:text-3xl">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function ChoiceButton({
  title,
  description,
  onClick,
  selected,
  disabled,
}: {
  title: string;
  description: string;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`group flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
        disabled
          ? "cursor-not-allowed border-white/5 bg-white/[0.02] opacity-45"
          : selected
            ? "border-cyan-300/50 bg-cyan-400/10"
            : "border-white/10 bg-white/[0.03] hover:border-cyan-300/30 hover:bg-cyan-400/5"
      }`}
    >
      <span>
        <span className="block font-bold text-white">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">
          {description}
        </span>
      </span>
      {!disabled && (
        <ArrowRight
          className="shrink-0 text-cyan-300 transition group-hover:translate-x-1"
          size={18}
        />
      )}
    </button>
  );
}
