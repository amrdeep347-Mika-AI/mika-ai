"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  getCatalogClassSummaries,
  type CatalogClassSummary,
} from "@/lib/curriculum/curriculumLookup";
import { CBSE_ACADEMIC_SESSIONS } from "@/lib/curriculum/cbseStreamMatrix";

interface Board {
  id: string;
  name: string;
}

interface TopicStub {
  id: string;
}

interface ChapterStub {
  id: string;
  topics?: TopicStub[] | null;
}

interface SubjectStub {
  id: string;
  is_active?: boolean | null;
  chapters?: ChapterStub[] | null;
}

interface ClassItem {
  id: string;
  class_number: number;
  name: string;
  subjects?: SubjectStub[] | null;
  subjectCount: number;
  topicCount: number;
}

export default function BoardClassesPage() {
  const router = useRouter();
  const params = useParams();

  const boardSlug = String(params.boardSlug);

  const [board, setBoard] = useState<Board | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [filterMode, setFilterMode] = useState<"all" | "open">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadBoardAndClasses() {
      try {
        setLoading(true);
        setError(null);

        // -----------------------------------------
        // 1. Get board
        // -----------------------------------------
        const { data: boardData, error: boardError } = await supabase
          .from("boards")
          .select("id, name")
          .eq("slug", boardSlug)
          .maybeSingle();

        if (boardError) {
          console.error("Board error:", boardError);
          throw new Error("Unable to load board.");
        }

        if (!boardData) {
          throw new Error("Board not found.");
        }

        setBoard(boardData);

        // -----------------------------------------
        // 2. Get classes with live subject/topic counts
        // -----------------------------------------
        const { data: classData, error: classError } = await supabase
          .from("classes")
          .select("id, class_number, name, subjects(id, is_active, chapters(id, topics(id)))")
          .eq("board_id", boardData.id)
          .order("class_number", { ascending: true });

        if (classError) {
          console.error("Classes error:", classError);
          throw new Error("Unable to load classes.");
        }

        const mappedClasses: ClassItem[] = (classData ?? []).map((item) => {
          const activeSubjects = (item.subjects ?? []).filter(
            (s: SubjectStub) => s.is_active !== false
          );
          const topicCount = activeSubjects.reduce(
            (sum: number, subj: SubjectStub) =>
              sum +
              (subj.chapters ?? []).reduce(
                (cSum: number, ch: ChapterStub) => cSum + (ch.topics?.length ?? 0),
                0
              ),
            0
          );

          return {
            id: item.id,
            class_number: Number(item.class_number),
            name: item.name,
            subjects: activeSubjects,
            subjectCount: activeSubjects.length,
            topicCount,
          };
        });

        setClasses(mappedClasses);
      } catch (err) {
        console.error(err);

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading the classes."
        );
      } finally {
        setLoading(false);
      }
    }

    void loadBoardAndClasses();
  }, [boardSlug]);

  // -----------------------------------------
  // Class availability (only classes with real topics are open)
  // -----------------------------------------
  const isCbse = boardSlug.toLowerCase() === "cbse";
  const catalogSummaries = new Map<number, CatalogClassSummary>(
    (isCbse ? getCatalogClassSummaries() : []).map((c) => [c.classNumber, c])
  );

  const classMap = new Map(
    classes.map((item) => [Number(item.class_number), item])
  );

  const availableClassNumbers = new Set(
    Array.from({ length: 12 }, (_, idx) => idx + 1).filter((n) => {
      const dbTopics = classMap.get(n)?.topicCount ?? 0;
      const catTopics = catalogSummaries.get(n)?.verifiedTopicCount ?? 0;
      return dbTopics > 0 || catTopics > 0;
    })
  );

  function getClassName(classNumber: number) {
    return classMap.get(classNumber)?.name || `Class ${classNumber}`;
  }

  function handleClassClick(classNumber: number) {
    const isAvailable = availableClassNumbers.has(classNumber);

    if (!isAvailable) {
      return;
    }

    router.push(
      `/boards/${boardSlug}/classes/${classNumber}`
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061225] text-white">
      {/* =========================================
          BACKGROUND GLOW
      ========================================= */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[8%] top-[5%] h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[130px]" />

        <div className="absolute right-[-100px] top-[20%] h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[130px]" />

        <div className="absolute bottom-[-150px] left-[35%] h-[350px] w-[350px] rounded-full bg-indigo-600/10 blur-[130px]" />
      </div>

      <div className="relative z-10 mx-auto min-h-screen max-w-7xl px-5 py-6 sm:px-7 lg:px-9">

        {/* =========================================
            HEADER
        ========================================= */}
        <div className="mb-7">
          <button
            type="button"
            onClick={() => router.push("/boards")}
            className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 backdrop-blur-xl transition hover:border-cyan-400/30 hover:bg-cyan-400/10 hover:text-white"
          >
            <ArrowLeft
              size={15}
              className="transition-transform group-hover:-translate-x-0.5"
            />

            <span>Back to Boards</span>
          </button>

          {/* =====================================
              TITLE
          ===================================== */}
          <div className="mt-7 text-center">

            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <Sparkles size={24} />
            </div>

            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
              {board?.name || boardSlug} • MIKA AI
            </p>

            <h1 className="text-3xl font-black tracking-tight md:text-4xl">
              Choose Your Class
            </h1>

            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Select your class to explore the curriculum with Professor
              Mika.
            </p>
          </div>
        </div>

        {/* =========================================
            BOARD INFORMATION
        ========================================= */}
        <div className="mb-7 rounded-2xl border border-cyan-400/15 bg-[#101d39]/80 p-4 shadow-xl backdrop-blur-xl">

          <div className="flex items-center gap-4">

            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <BookOpen size={23} />
            </div>

            <div className="min-w-0">
              <h2 className="text-base font-bold text-white md:text-lg">
                {board?.name || "Loading board..."}
              </h2>

              <p className="mt-0.5 text-xs text-slate-400">
                {CBSE_ACADEMIC_SESSIONS[0]?.label} • Complete NCERT &amp; CBSE Classes 1–12
              </p>
            </div>

          </div>
        </div>

        {/* =========================================
            LOADING
        ========================================= */}
        {loading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">

            {Array.from({ length: 12 }).map((_, index) => (
              <div
                key={index}
                className="h-36 animate-pulse rounded-2xl border border-white/10 bg-[#101d39]/70"
              />
            ))}

          </div>
        )}

        {/* =========================================
            ERROR
        ========================================= */}
        {!loading && error && (
          <div className="rounded-2xl border border-red-400/20 bg-[#101d39]/80 p-8 text-center">

            <p className="text-base font-bold text-white">
              Unable to load classes
            </p>

            <p className="mt-2 text-sm text-slate-400">
              {error}
            </p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/20"
            >
              Try Again
            </button>

          </div>
        )}

        {/* =========================================
    CLASS GRID
========================================= */}
{!loading && !error && (
  <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-slate-400">
        {availableClassNumbers.size} of 12 CBSE classes active with verified NCERT subjects &amp; chapters.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilterMode("all")}
          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            filterMode === "all"
              ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-200"
              : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
          }`}
        >
          All Classes (12)
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("open")}
          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            filterMode === "open"
              ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-200"
              : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
          }`}
        >
          Open Now ({availableClassNumbers.size})
        </button>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {Array.from({ length: 12 }, (_, index) => index + 1)
        .filter((n) => filterMode === "all" || availableClassNumbers.has(n))
        .map((classNumber) => {
          const info = classMap.get(classNumber);
          const catalogInfo = catalogSummaries.get(classNumber);
          const available = availableClassNumbers.has(classNumber);
          const liveTopicCount = info?.topicCount ?? 0;
          const displaySubjects = catalogInfo?.verifiedSubjectCount || info?.subjectCount || 0;
          const displayTopics = Math.max(liveTopicCount, catalogInfo?.verifiedTopicCount ?? 0);

          return (
            <button
              key={classNumber}
              type="button"
              disabled={!available}
              onClick={() => handleClassClick(classNumber)}
              className={`group relative min-h-[145px] overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 ${
                available
                  ? "border-cyan-400/20 bg-[#101d39]/90 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-[#142442] hover:shadow-xl hover:shadow-cyan-500/10"
                  : "cursor-default border-white/10 bg-[#0b172c]/70 opacity-70"
              }`}
            >
              {/* Glow only for available classes */}
              {available && (
                <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-cyan-400/10 blur-2xl transition group-hover:bg-cyan-400/20" />
              )}

              <div className="relative h-full">
                {/* Class number */}
                <div
                  className={`mb-5 flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black ${
                    available
                      ? "bg-cyan-400/10 text-cyan-300"
                      : "bg-white/5 text-slate-500"
                  }`}
                >
                  {classNumber}
                </div>

                {/* Class name + arrow */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3
                      className={`text-base font-black ${
                        available ? "text-white" : "text-slate-400"
                      }`}
                    >
                      {getClassName(classNumber)}
                    </h3>

                    <p className="mt-1 text-[11px] text-slate-400">
                      {available
                        ? `${displaySubjects} subjects • ${displayTopics} chapters/topics`
                        : "Curriculum coming soon"}
                    </p>
                    {catalogInfo && (
                      <p className="mt-0.5 text-[10px] font-semibold text-cyan-300/80">
                        {catalogInfo.stage}
                      </p>
                    )}
                  </div>

                  {/* Arrow only when available */}
                  {available && (
                    <ArrowRight
                      size={17}
                      className="mt-1 shrink-0 text-slate-600 transition-all group-hover:translate-x-1 group-hover:text-cyan-300"
                    />
                  )}
                </div>

                {/* Status */}
                <div className="absolute right-0 top-0">
                  {available ? (
                    <span className="rounded-full bg-cyan-400/10 px-2 py-1 text-[9px] font-bold text-cyan-300">
                      OPEN
                    </span>
                  ) : (
                    <span className="rounded-full border border-white/10 px-2 py-1 text-[9px] font-medium text-slate-600">
                      Soon
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
    </div>
  </>
)}

        {/* =========================================
            FOOTER
        ========================================= */}
        <div className="mt-9 text-center">

          <p className="text-xs text-slate-600">
            {availableClassNumbers.size > 0
              ? `${availableClassNumbers.size} class${
                  availableClassNumbers.size === 1 ? "" : "es"
                } available on Mika AI`
              : "More classes are being prepared"}{" "}
            🚀
          </p>

        </div>

      </div>
    </main>
  );
}