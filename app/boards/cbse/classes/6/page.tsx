"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Palette,
  Sparkles,
  Dumbbell,
  Wrench,
  Calculator,
  FlaskConical,
  Globe2,
  Languages,
  Loader2,
} from "lucide-react";

import { supabase } from "@/lib/supabase";

interface Subject {
  id: string;
  name: string;
  book_name: string | null;
  book_image: string | null;
  description: string | null;
  display_order: number | null;
  subject_type: string | null;
  curriculum_role: string | null;
  is_optional: boolean | null;
  slug: string;
}

export default function Class6SubjectsPage() {
  const router = useRouter();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadSubjects();
  }, []);

  async function loadSubjects() {
    try {
      setLoading(true);
      setError("");

      // --------------------------------------------------
      // 1. Find CBSE
      // --------------------------------------------------

      const { data: board, error: boardError } = await supabase
        .from("boards")
        .select("id, name")
        .eq("name", "CBSE")
        .single();

      if (boardError) {
        throw boardError;
      }

      if (!board) {
        throw new Error("CBSE board was not found.");
      }

      // --------------------------------------------------
      // 2. Find Class 6 belonging to CBSE
      // --------------------------------------------------

      const { data: classData, error: classError } = await supabase
        .from("classes")
        .select("id, name, class_number")
        .eq("board_id", board.id)
        .eq("class_number", 6)
        .single();

      if (classError) {
        throw classError;
      }

      if (!classData) {
        throw new Error("CBSE Class 6 was not found.");
      }

      // --------------------------------------------------
      // 3. Fetch subjects for Class 6
      // --------------------------------------------------

      const {
        data: subjectData,
        error: subjectError,
      } = await supabase
        .from("subjects")
        .select(
          `
            id,
            name,
            book_name,
            book_image,
            description,
            display_order,
            subject_type,
            curriculum_role,
            is_optional,
            slug
          `
        )
        .eq("class_id", classData.id)
        .eq("is_active", true)
        .order("display_order", {
          ascending: true,
        });

      if (subjectError) {
        throw subjectError;
      }

      setSubjects(subjectData ?? []);
    } catch (err) {
      console.error(
        "Error loading Class 6 subjects:",
        err
      );

      setError(
        "Unable to load subjects. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // ------------------------------------------------------
  // SUBJECT CLICK
  // ------------------------------------------------------

  function handleSubjectClick(subject: Subject) {
    router.push(
      `/boards/cbse/classes/6/subjects/${subject.slug}`
    );
  }

  // ------------------------------------------------------
  // LOADING
  // ------------------------------------------------------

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
            Loading Class 6 subjects...
          </p>

          <p className="mt-1 text-[10px] text-slate-600">
            Fetching curriculum from database
          </p>

        </div>

      </main>
    );
  }

  // ------------------------------------------------------
  // ERROR
  // ------------------------------------------------------

  if (error) {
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
            Unable to load subjects
          </h1>

          <p className="mt-2 text-xs leading-5 text-slate-400">
            {error}
          </p>

          <button
            type="button"
            onClick={loadSubjects}
            className="mt-5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-300"
          >
            Try Again
          </button>

        </div>

      </main>
    );
  }

  // ------------------------------------------------------
  // SEPARATE ACADEMIC AND ENRICHMENT SUBJECTS
  // ------------------------------------------------------

  const academicSubjects = subjects.filter(
    (subject) =>
      subject.subject_type === "academic" ||
      subject.subject_type === "language"
  );

  const enrichmentSubjects = subjects.filter(
    (subject) =>
      subject.subject_type === "enrichment" ||
      subject.subject_type === "skill"
  );

  // ------------------------------------------------------
  // MAIN PAGE
  // ------------------------------------------------------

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
          MAIN
      ================================================== */}

      <div className="relative z-10 mx-auto max-w-7xl px-5 py-6 sm:px-7 lg:px-9">

        {/* ==================================================
            BACK
        ================================================== */}

        <button
          type="button"
          onClick={() =>
            router.push("/boards/cbse")
          }
          className="mb-5 flex items-center gap-2 text-xs font-semibold text-slate-400 transition hover:text-cyan-300"
        >
          <ArrowLeft size={15} />

          Back to Classes
        </button>

        {/* ==================================================
            HEADER
        ================================================== */}

        <div className="mb-5 text-center">

          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
            <Sparkles size={20} />
          </div>

          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
            CBSE • Class 6 • Mika AI
          </p>

          <h1 className="text-2xl font-black tracking-tight md:text-3xl">
            Choose Your Subject
          </h1>

          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-5 text-slate-400">
            Select a subject to continue your Class 6
            learning journey with Professor Mika.
          </p>

        </div>

        {/* ==================================================
            CLASS BANNER
        ================================================== */}

        <div className="mb-5 flex items-center gap-3 rounded-xl border border-cyan-400/10 bg-[#101d39]/80 px-4 py-3 backdrop-blur-xl">

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
            <BookOpen size={18} />
          </div>

          <div className="min-w-0">

            <h2 className="text-sm font-bold">
              CBSE Class 6
            </h2>

            <p className="text-[10px] text-slate-500">
              {subjects.length} subjects available
            </p>

          </div>

        </div>

        {/* ==================================================
            ACADEMIC SUBJECTS
        ================================================== */}

        {academicSubjects.length > 0 && (
          <section className="mb-6">

            <div className="mb-2.5 flex items-center gap-2">

              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
                <BookOpen size={15} />
              </div>

              <h2 className="text-base font-bold">
                Academic Subjects
              </h2>

            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

              {academicSubjects.map(
                (subject) => (
                  <SubjectCard
                    key={subject.id}
                    subject={subject}
                    onClick={() =>
                      handleSubjectClick(
                        subject
                      )
                    }
                  />
                )
              )}

            </div>

          </section>
        )}

        {/* ==================================================
            ENRICHMENT
        ================================================== */}

        {enrichmentSubjects.length > 0 && (
          <section>

            <div className="mb-2.5 flex items-center gap-2">

              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-400/10 text-blue-300">
                <Sparkles size={15} />
              </div>

              <h2 className="text-base font-bold">
                Enrichment & Well-being
              </h2>

            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

              {enrichmentSubjects.map(
                (subject) => (
                  <SubjectCard
                    key={subject.id}
                    subject={subject}
                    onClick={() =>
                      handleSubjectClick(
                        subject
                      )
                    }
                  />
                )
              )}

            </div>

          </section>
        )}

        {/* ==================================================
            EMPTY STATE
        ================================================== */}

        {subjects.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#101d39]/80 p-8 text-center">

            <BookOpen
              size={28}
              className="mx-auto text-slate-600"
            />

            <h2 className="mt-3 text-sm font-bold">
              No subjects found
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              No active subjects are currently
              configured for Class 6.
            </p>

          </div>
        )}

        {/* ==================================================
            FOOTER
        ================================================== */}

        <div className="mt-5 text-center">

          <p className="text-[10px] text-slate-600">
            Your curriculum journey starts here 🚀
          </p>

        </div>

      </div>

    </main>
  );
}

/* =========================================================
   SUBJECT CARD
========================================================= */

function SubjectCard({
  subject,
  onClick,
}: {
  subject: Subject;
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
        p-3.5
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

      {/* ==================================================
          CARD GLOW
      ================================================== */}

      <div className="pointer-events-none absolute right-[-45px] top-[-45px] h-28 w-28 rounded-full bg-cyan-400/5 blur-3xl transition group-hover:bg-cyan-400/10" />

      <div className="relative">

        {/* ==================================================
            BOOK + SUBJECT INFORMATION
        ================================================== */}

        <div className="flex items-center gap-3">

          {/* ==================================================
              BOOK COVER
          ================================================== */}

          <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5 shadow-lg">

            {subject.book_image ? (
              <img
                src={subject.book_image}
                alt={`${subject.book_name ?? subject.name} cover`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <SubjectIcon
                  subjectName={subject.name}
                />
              </div>
            )}

          </div>

          {/* ==================================================
              SUBJECT INFORMATION
          ================================================== */}

          <div className="min-w-0 flex-1">

            <div className="flex items-start justify-between gap-2">

              <div className="min-w-0">

                <h3 className="text-base font-black">
                  {subject.name}
                </h3>

                {subject.book_name && (
                  <p className="mt-0.5 text-[11px] font-semibold text-cyan-300">
                    {subject.book_name}
                  </p>
                )}

              </div>

              <ArrowRight
                size={16}
                className="
                  mt-0.5
                  shrink-0
                  text-slate-600
                  transition-all
                  group-hover:translate-x-1
                  group-hover:text-cyan-300
                "
              />

            </div>

            {/* ==================================================
                DESCRIPTION
            ================================================== */}

            {subject.description && (
              <p className="mt-2 text-[10px] leading-4 text-slate-400">
                {subject.description}
              </p>
            )}

          </div>

        </div>

        {/* ==================================================
            OPTIONAL BADGE
        ================================================== */}

        {subject.is_optional && (
          <div className="mt-2.5">

            <span className="inline-flex rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-semibold text-slate-400">
              Language option
            </span>

          </div>
        )}

      </div>

    </button>
  );
}

/* =========================================================
   SUBJECT ICON
========================================================= */

function SubjectIcon({
  subjectName,
}: {
  subjectName: string;
}) {
  const name = subjectName.toLowerCase();

  let Icon = BookOpen;

  if (name.includes("math")) {
    Icon = Calculator;
  } else if (
    name.includes("science")
  ) {
    Icon = FlaskConical;
  } else if (
    name.includes("social")
  ) {
    Icon = Globe2;
  } else if (
    name.includes("english") ||
    name.includes("hindi") ||
    name.includes("sanskrit")
  ) {
    Icon = Languages;
  } else if (
    name.includes("art")
  ) {
    Icon = Palette;
  } else if (
    name.includes("physical")
  ) {
    Icon = Dumbbell;
  } else if (
    name.includes("kaushal")
  ) {
    Icon = Wrench;
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-cyan-400/10 text-cyan-300">
      <Icon size={20} />
    </div>
  );
}