"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, GraduationCap, Languages, School } from "lucide-react";
import { getMyStudentProfile, saveMyStudentProfile } from "@/lib/db/students";
import { LessonLanguage, normalizeLessonLanguage } from "@/lib/curriculum/normalize";
import { supabase } from "@/lib/supabase";

const boards = ["CBSE", "ICSE", "State Board"];
const languages: LessonLanguage[] = ["English", "Hindi", "Hinglish"];

export default function OnboardingPage() {
  const router = useRouter();
  const [board, setBoard] = useState("CBSE");
  const [classNumber, setClassNumber] = useState("6");
  const [language, setLanguage] = useState<LessonLanguage>("English");
  const [liveClassNumbers, setLiveClassNumbers] = useState<Set<number>>(() => new Set([1, 6]));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadLiveClasses() {
      const { data } = await supabase
        .from("classes")
        .select("class_number, subjects(is_active, chapters(topics(id)))");

      if (!active || !Array.isArray(data)) return;
      const liveSet = new Set<number>();
      for (const cls of data) {
        const hasTopics = (cls.subjects ?? []).some(
          (s: { is_active?: boolean | null; chapters?: Array<{ topics?: Array<{ id: string }> | null }> | null }) =>
            s.is_active !== false &&
            (s.chapters ?? []).some((ch) => (ch.topics?.length ?? 0) > 0)
        );
        if (hasTopics) liveSet.add(Number(cls.class_number));
      }
      if (liveSet.size > 0) setLiveClassNumbers(liveSet);
    }

    async function loadExistingPreferences() {
      const profile = await getMyStudentProfile();
      if (profile && active) {
        setBoard(profile.board || "CBSE");
        setClassNumber(String(profile.class_number || 6));
        setLanguage(normalizeLessonLanguage(profile.teaching_language));
        return;
      }

      if (typeof window !== "undefined") {
        try {
          const saved = JSON.parse(
            localStorage.getItem("mika_learning_preferences") ?? "{}"
          ) as { board?: string; classNumber?: string; language?: string };
          if (saved.board && active) setBoard(saved.board);
          if (saved.classNumber && active) setClassNumber(String(saved.classNumber));
          if (saved.language && active) setLanguage(normalizeLessonLanguage(saved.language));
        } catch {
          // ignore malformed localStorage
        }
      }
    }

    void loadLiveClasses();
    void loadExistingPreferences();
    return () => {
      active = false;
    };
  }, []);

  async function finish() {
    setSaving(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(
          "mika_learning_preferences",
          JSON.stringify({ board, classNumber, language })
        );
      }

      await saveMyStudentProfile({
        board,
        class_number: Number(classNumber) || 6,
        teaching_language: language,
      });

      const parsedClass = Number(classNumber);
      const hasActiveCurriculum =
        board === "CBSE" && liveClassNumbers.has(parsedClass);

      router.push(
        hasActiveCurriculum
          ? `/boards/cbse/classes/${classNumber}`
          : "/dashboard"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#061225] px-5 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300">
            <GraduationCap />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">
            Welcome to Mika AI
          </p>
          <h1 className="mt-3 text-4xl font-black md:text-5xl">
            Let Mika know how you learn.
          </h1>
          <p className="mt-4 text-slate-400">
            Choose your board, class and teaching language. Classes 1 and 6 have live CBSE topics ready now.
          </p>
        </div>

        <div className="mt-10 space-y-6 rounded-3xl border border-white/10 bg-[#0b1930]/80 p-6 md:p-8">
          <section>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold">
              <School size={17} className="text-cyan-300" /> Board
            </div>
            <div className="grid grid-cols-3 gap-2">
              {boards.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setBoard(item)}
                  className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                    board === item
                      ? "border-cyan-300 bg-cyan-400/10 text-cyan-200"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20"
                  }`}
                >
                  {item}
                  {board === item && <Check size={15} className="mx-auto mt-1" />}
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold">
              <GraduationCap size={17} className="text-cyan-300" /> Class
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((item) => {
                const isLive = liveClassNumbers.has(Number(item));
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setClassNumber(item)}
                    className={`rounded-xl border px-2 py-3 text-sm font-bold transition ${
                      classNumber === item
                        ? "border-cyan-300 bg-cyan-400/10 text-cyan-200"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20"
                    }`}
                  >
                    <div>{item}</div>
                    {isLive && (
                      <div className="mt-0.5 text-[9px] font-semibold text-cyan-300">
                        LIVE
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold">
              <Languages size={17} className="text-cyan-300" /> Teaching language
            </div>
            <div className="grid grid-cols-3 gap-2">
              {languages.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLanguage(item)}
                  className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                    language === item
                      ? "border-cyan-300 bg-cyan-400/10 text-cyan-200"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <button
            type="button"
            disabled={saving}
            onClick={() => void finish()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-3.5 font-bold text-white shadow-lg shadow-cyan-500/10 disabled:opacity-60"
          >
            {saving ? "Saving preferences..." : "Enter Mika Classroom"}
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </main>
  );
}
