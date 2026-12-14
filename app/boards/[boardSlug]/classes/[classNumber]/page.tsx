"use client";

import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  FlaskConical,
  Globe,
  Languages,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

interface Board {
  id: string;
  name: string;
  slug: string;
}

interface ClassRecord {
  id: string;
  board_id: string;
  class_number: number;
  name: string;
  slug: string;
}

interface Subject {
  id: string;
  name: string;
  slug: string;
}

function getSubjectIcon(slug: string, name: string) {
  const key = `${slug} ${name}`.toLowerCase();

  if (key.includes("math") || key.includes("ganita")) {
    return Calculator;
  }

  if (key.includes("science") || key.includes("curiosity")) {
    return FlaskConical;
  }

  if (key.includes("social") || key.includes("history") || key.includes("geography")) {
    return Globe;
  }

  if (
    key.includes("hindi") ||
    key.includes("sanskrit") ||
    key.includes("malhar") ||
    key.includes("deepakam")
  ) {
    return Languages;
  }

  return BookOpen;
}

export default function ClassSubjectsPage() {
  const router = useRouter();
  const params = useParams();

  const boardSlug = String(params.boardSlug ?? "");
  const classNumber = String(params.classNumber ?? "");

  const [board, setBoard] = useState<Board | null>(null);
  const [classRecord, setClassRecord] = useState<ClassRecord | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q)
    );
  }, [subjects, search]);

  useEffect(() => {
    let active = true;

    async function loadSubjects() {
      try {
        setLoading(true);
        setError(null);

        const parsedClass = Number(classNumber);
        if (!Number.isFinite(parsedClass)) {
          throw new Error("Invalid class number.");
        }

        const { data: boardData, error: boardError } = await supabase
          .from("boards")
          .select("id, name, slug")
          .eq("slug", boardSlug)
          .maybeSingle();

        if (boardError) {
          throw new Error("Unable to load board.");
        }
        if (!boardData) {
          throw new Error("Board not found.");
        }

        const { data: classData, error: classError } = await supabase
          .from("classes")
          .select("id, board_id, class_number, name, slug")
          .eq("board_id", boardData.id)
          .eq("class_number", parsedClass)
          .maybeSingle();

        if (classError) {
          throw new Error("Unable to load class.");
        }
        if (!classData) {
          throw new Error(`Class ${classNumber} was not found.`);
        }

        const { data: subjectData, error: subjectError } = await supabase
          .from("subjects")
          .select("id, name, slug")
          .eq("class_id", classData.id)
          .eq("is_active", true)
          .order("display_order", { ascending: true });

        if (subjectError) {
          throw new Error("Unable to load subjects.");
        }

        if (!active) return;
        setBoard(boardData);
        setClassRecord(classData);
        setSubjects(subjectData ?? []);
      } catch (err) {
        if (!active) return;
        console.error("Failed to load subjects:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading subjects."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (boardSlug && classNumber) {
      void loadSubjects();
    }

    return () => {
      active = false;
    };
  }, [boardSlug, classNumber]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061225] text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[8%] top-[5%] h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute right-[-100px] top-[20%] h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[130px]" />
        <div className="absolute bottom-[-150px] left-[35%] h-[350px] w-[350px] rounded-full bg-indigo-600/10 blur-[130px]" />
      </div>

      <div className="relative z-10 mx-auto min-h-screen max-w-7xl px-5 py-6 sm:px-7 lg:px-9">
        <div className="mb-7">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => router.push(`/boards/${boardSlug}`)}
              className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 backdrop-blur-xl transition hover:border-cyan-400/30 hover:bg-cyan-400/10 hover:text-white"
            >
              <ArrowLeft
                size={15}
                className="transition-transform group-hover:-translate-x-0.5"
              />
              <span>Back to Classes</span>
            </button>

            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/30 hover:text-white"
            >
              Dashboard
            </button>
          </div>

          <div className="mt-7 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <Sparkles size={24} />
            </div>

            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
              {board?.name || boardSlug.toUpperCase()} •{" "}
              {classRecord?.name || `Class ${classNumber}`}
            </p>

            <h1 className="text-3xl font-black tracking-tight md:text-4xl">
              Choose Your Subject
            </h1>

            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Pick a subject to explore its chapters and start learning with
              Professor Mika.
            </p>
          </div>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="h-36 animate-pulse rounded-2xl border border-white/10 bg-[#101d39]/70"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-400/20 bg-[#101d39]/80 p-8 text-center">
            <p className="text-base font-bold text-white">
              Unable to load subjects
            </p>
            <p className="mt-2 text-sm text-slate-400">{error}</p>
            <button
              type="button"
              onClick={() => router.push(`/boards/${boardSlug}`)}
              className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/20"
            >
              Back to Classes
            </button>
          </div>
        )}

        {!loading && !error && subjects.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#101d39]/80 p-8 text-center">
            <p className="text-base font-bold text-white">
              No subjects available yet
            </p>
            <p className="mt-2 text-sm text-slate-400">
              Subjects for this class are being prepared.
            </p>
          </div>
        )}

        {!loading && !error && subjects.length > 0 && (
          <>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full max-w-md">
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search subjects..."
                  aria-label="Search subjects"
                  className="w-full rounded-xl border border-white/10 bg-[#101d39]/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
              </div>
              <p className="text-xs text-slate-400">
                Showing {filteredSubjects.length} of {subjects.length} subject
                {subjects.length === 1 ? "" : "s"}
              </p>
            </div>

            {filteredSubjects.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#101d39]/80 p-8 text-center">
                <p className="text-sm font-semibold text-white">
                  No subjects match &ldquo;{search}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-3 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-300"
                >
                  Clear filter
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredSubjects.map((subject) => {
                  const Icon = getSubjectIcon(subject.slug, subject.name);

                  return (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() =>
                        router.push(
                          `/boards/${boardSlug}/classes/${classNumber}/subjects/${subject.slug}`
                        )
                      }
                      className="group relative overflow-hidden rounded-2xl border border-cyan-400/15 bg-[#101d39]/85 p-5 text-left shadow-lg backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-[#142442] hover:shadow-cyan-500/10"
                    >
                      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-cyan-400/10 blur-2xl transition group-hover:bg-cyan-400/20" />

                      <div className="relative flex items-start justify-between gap-3">
                        <div>
                          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                            <Icon size={22} />
                          </div>

                          <h2 className="text-lg font-black text-white">
                            {subject.name}
                          </h2>

                          <p className="mt-1 text-xs text-slate-400">
                            Explore chapters and AI lessons
                          </p>
                        </div>

                        <ArrowRight
                          size={18}
                          className="mt-1 shrink-0 text-slate-500 transition-all group-hover:translate-x-1 group-hover:text-cyan-300"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
