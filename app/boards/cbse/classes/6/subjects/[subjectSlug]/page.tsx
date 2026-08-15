"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  Sparkles,
} from "lucide-react";

import { supabase } from "@/lib/supabase";

interface Subject {
  id: string;
  class_id: string | null;
  name: string;
  icon: string | null;
  slug: string | null;
  book_name: string | null;
  description: string | null;
  display_order: number | null;
  is_active: boolean | null;
  subject_type: string | null;
  curriculum_role: string | null;
  is_optional: boolean | null;
  book_image: string | null;
}

interface Chapter {
  id: string;
  subject_id: string | null;
  chapter_number: number | null;
  name: string;
  slug: string | null;
  description: string | null;
}

export default function SubjectChaptersPage() {
  const router = useRouter();
  const params = useParams();

  const subjectSlug = params.subjectSlug as string;

  const [subject, setSubject] =
    useState<Subject | null>(null);

  const [chapters, setChapters] =
    useState<Chapter[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    if (subjectSlug) {
      loadSubjectAndChapters();
    }
  }, [subjectSlug]);

  async function loadSubjectAndChapters() {
    try {
      setLoading(true);
      setError("");

      // ==================================================
      // 1. FIND CBSE
      // ==================================================

      const {
        data: board,
        error: boardError,
      } = await supabase
        .from("boards")
        .select("id, name")
        .eq("name", "CBSE")
        .single();

      if (boardError) {
        throw boardError;
      }

      if (!board) {
        throw new Error(
          "CBSE board was not found."
        );
      }

      // ==================================================
      // 2. FIND CLASS 6
      // ==================================================

      const {
        data: classData,
        error: classError,
      } = await supabase
        .from("classes")
        .select(
          "id, board_id, class_number, name, slug"
        )
        .eq("board_id", board.id)
        .eq("class_number", 6)
        .single();

      if (classError) {
        throw classError;
      }

      if (!classData) {
        throw new Error(
          "CBSE Class 6 was not found."
        );
      }

      // ==================================================
      // 3. FIND SUBJECT
      // ==================================================

      const {
        data: subjectData,
        error: subjectError,
      } = await supabase
        .from("subjects")
        .select(
          `
            id,
            class_id,
            name,
            icon,
            slug,
            book_name,
            description,
            display_order,
            is_active,
            subject_type,
            curriculum_role,
            is_optional,
            book_image
          `
        )
        .eq("class_id", classData.id)
        .eq("slug", subjectSlug)
        .eq("is_active", true)
        .single();

      if (subjectError) {
        throw subjectError;
      }

      if (!subjectData) {
        throw new Error(
          "Subject was not found."
        );
      }

      setSubject(subjectData);

      // ==================================================
      // 4. FETCH CHAPTERS
      // ==================================================

      const {
        data: chapterData,
        error: chapterError,
      } = await supabase
        .from("chapters")
        .select(
          `
            id,
            subject_id,
            chapter_number,
            name,
            slug,
            description
          `
        )
        .eq("subject_id", subjectData.id)
        .order("chapter_number", {
          ascending: true,
        });

      if (chapterError) {
        throw chapterError;
      }

      setChapters(chapterData ?? []);
    } catch (err) {
      console.error(
        "Error loading subject:",
        err
      );

      setError(
        "Unable to load this subject. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // ======================================================
  // CHAPTER CLICK
  // ======================================================

  function handleChapterClick(
    chapter: Chapter
  ) {
    router.push(
      `/boards/cbse/classes/6/subjects/${subjectSlug}/chapters/${chapter.slug}`
    );
  }

  // ======================================================
  // LOADING
  // ======================================================

  if (loading) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#061225] text-white">

        <div className="pointer-events-none absolute left-[10%] top-[10%] h-[350px] w-[350px] rounded-full bg-cyan-500/10 blur-[120px]" />

        <div className="relative z-10 flex flex-col items-center">

          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10">

            <Loader2
              size={22}
              className="animate-spin text-cyan-300"
            />

          </div>

          <p className="text-sm font-medium text-slate-300">
            Loading subject...
          </p>

          <p className="mt-1 text-[10px] text-slate-600">
            Fetching chapters from database
          </p>

        </div>

      </main>
    );
  }

  // ======================================================
  // ERROR
  // ======================================================

  if (error || !subject) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#061225] px-5 text-white">

        <div className="relative z-10 max-w-md rounded-2xl border border-red-400/20 bg-[#101d39]/90 p-6 text-center">

          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-red-400/10">

            <BookOpen
              size={21}
              className="text-red-300"
            />

          </div>

          <h1 className="text-lg font-bold">
            Unable to load subject
          </h1>

          <p className="mt-2 text-xs leading-5 text-slate-400">
            {error ||
              "The requested subject could not be found."}
          </p>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/boards/cbse/classes/6"
              )
            }
            className="mt-5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-300"
          >
            Back to Subjects
          </button>

        </div>

      </main>
    );
  }

  // ======================================================
  // MAIN
  // ======================================================

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061225] text-white">

      {/* ==================================================
          BACKGROUND
      ================================================== */}

      <div className="pointer-events-none fixed inset-0 overflow-hidden">

        <div className="absolute left-[8%] top-[5%] h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[130px]" />

        <div className="absolute right-[-100px] top-[20%] h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[130px]" />

        <div className="absolute bottom-[-150px] left-[35%] h-[350px] w-[350px] rounded-full bg-indigo-600/10 blur-[130px]" />

      </div>

      {/* ==================================================
          MAIN CONTAINER
      ================================================== */}

      <div className="relative z-10 mx-auto max-w-7xl px-5 py-6 sm:px-7 lg:px-9">

        {/* ==================================================
            BACK
        ================================================== */}

        <button
          type="button"
          onClick={() =>
            router.push(
              "/boards/cbse/classes/6"
            )
          }
          className="mb-5 flex items-center gap-2 text-xs font-semibold text-slate-400 transition hover:text-cyan-300"
        >
          <ArrowLeft size={15} />

          Back to Subjects
        </button>

        {/* ==================================================
            SUBJECT HEADER
        ================================================== */}

        <div className="mb-6 rounded-2xl border border-cyan-400/10 bg-[#101d39]/80 p-4 backdrop-blur-xl">

          <div className="flex items-center gap-4">

            {/* BOOK COVER */}

            <div className="h-24 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-xl">

              {subject.book_image ? (
                <img
                  src={subject.book_image}
                  alt={
                    subject.book_name ??
                    subject.name
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-cyan-400/10">
                  <BookOpen
                    size={25}
                    className="text-cyan-300"
                  />
                </div>
              )}

            </div>

            {/* SUBJECT DETAILS */}

            <div className="min-w-0 flex-1">

              <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
                CBSE • Class 6
              </p>

              <h1 className="text-2xl font-black tracking-tight">
                {subject.name}
              </h1>

              {subject.book_name && (
                <p className="mt-1 text-sm font-semibold text-cyan-300">
                  {subject.book_name}
                </p>
              )}

              {subject.description && (
                <p className="mt-1.5 max-w-2xl text-xs leading-5 text-slate-400">
                  {subject.description}
                </p>
              )}

            </div>

          </div>

        </div>

        {/* ==================================================
            CHAPTER HEADER
        ================================================== */}

        <div className="mb-3 flex items-center justify-between">

          <div className="flex items-center gap-2">

            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
              <BookOpen size={16} />
            </div>

            <div>

              <h2 className="text-base font-bold">
                Chapters
              </h2>

              <p className="text-[10px] text-slate-500">
                {chapters.length} chapters available
              </p>

            </div>

          </div>

        </div>

        {/* ==================================================
            CHAPTERS
        ================================================== */}

        {chapters.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

            {chapters.map(
              (chapter) => (
                <ChapterCard
                  key={chapter.id}
                  chapter={chapter}
                  onClick={() =>
                    handleChapterClick(
                      chapter
                    )
                  }
                />
              )
            )}

          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#101d39]/80 p-8 text-center">

            <BookOpen
              size={28}
              className="mx-auto text-slate-600"
            />

            <h2 className="mt-3 text-sm font-bold">
              No chapters found
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Chapters for this subject have
              not been added yet.
            </p>

          </div>
        )}

        {/* ==================================================
            FOOTER
        ================================================== */}

        <div className="mt-6 text-center">

          <p className="text-[10px] text-slate-600">
            Your learning journey continues 🚀
          </p>

        </div>

      </div>

    </main>
  );
}

/* =========================================================
   CHAPTER CARD
========================================================= */

function ChapterCard({
  chapter,
  onClick,
}: {
  chapter: Chapter;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="
        group
        relative
        overflow-hidden
        rounded-xl
        border
        border-white/10
        bg-[#101d39]/80
        p-4
        text-left
        shadow-lg
        backdrop-blur-xl
        transition-all
        duration-300
        hover:-translate-y-1
        hover:border-cyan-400/30
        hover:bg-[#142442]
        hover:shadow-cyan-500/10
      "
    >

      {/* CARD GLOW */}

      <div className="pointer-events-none absolute right-[-45px] top-[-45px] h-28 w-28 rounded-full bg-cyan-400/5 blur-3xl transition group-hover:bg-cyan-400/10" />

      <div className="relative">

        {/* CHAPTER NUMBER */}

        <div className="mb-3 flex items-center justify-between">

          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-xs font-black text-cyan-300">
            {chapter.chapter_number ?? "•"}
          </div>

          <ArrowRight
            size={16}
            className="
              text-slate-600
              transition-all
              group-hover:translate-x-1
              group-hover:text-cyan-300
            "
          />

        </div>

        {/* CHAPTER NAME */}

        <h3 className="text-base font-black">
          {chapter.name}
        </h3>

        {/* DESCRIPTION */}

        {chapter.description && (
          <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-slate-400">
            {chapter.description}
          </p>
        )}

        {/* START LABEL */}

        <div className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-cyan-300">

          <Sparkles size={12} />

          Explore chapter

        </div>

      </div>

    </button>
  );
}