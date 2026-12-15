"use client";

import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  FlaskConical,
  Globe,
  Languages,
  Layers,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  CBSE_ACADEMIC_SESSIONS,
  CBSE_SENIOR_STREAM_PRESETS,
  type CbseStreamId,
  getSubjectMetadata,
  validateCbseSeniorCombination,
} from "@/lib/curriculum/cbseStreamMatrix";
import { getCatalogClassEntry } from "@/lib/curriculum/curriculumLookup";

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
  bookName?: string;
  chapterCount?: number;
  nameHi?: string;
  subjectCode?: string;
  streams?: CbseStreamId[];
  sourceUrl?: string;
  isCatalogOnly?: boolean;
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
  const [streamFilter, setStreamFilter] = useState<CbseStreamId>("all");
  const [comboSlugs, setComboSlugs] = useState<string[]>([
    "english-core",
    "physics",
    "chemistry",
    "mathematics",
    "computer-science",
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const parsedClassNum = Number(classNumber);
  const isSeniorSecondary = parsedClassNum === 11 || parsedClassNum === 12;
  const catalogClass = useMemo(
    () =>
      boardSlug.toLowerCase() === "cbse" && Number.isFinite(parsedClassNum)
        ? getCatalogClassEntry(parsedClassNum)
        : null,
    [boardSlug, parsedClassNum]
  );

  const unverifiedSubjects = useMemo(
    () =>
      (catalogClass?.subjects ?? []).filter(
        (s) => s.verificationStatus === "UNVERIFIED"
      ),
    [catalogClass]
  );

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.filter((s) => {
      if (isSeniorSecondary && streamFilter !== "all") {
        const streams = s.streams ?? ["all"];
        if (!streams.includes(streamFilter) && !streams.includes("all")) {
          return false;
        }
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.nameHi ?? "").toLowerCase().includes(q) ||
        (s.bookName ?? "").toLowerCase().includes(q) ||
        (s.subjectCode ?? "").toLowerCase().includes(q)
      );
    });
  }, [subjects, search, isSeniorSecondary, streamFilter]);

  const comboValidation = useMemo(
    () => validateCbseSeniorCombination(comboSlugs),
    [comboSlugs]
  );

  function toggleComboSubject(slug: string) {
    setComboSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  }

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

        const catalogEntry =
          boardSlug.toLowerCase() === "cbse" ? getCatalogClassEntry(parsedClass) : null;
        const catalogVerified = (catalogEntry?.subjects ?? []).filter(
          (s) => s.verificationStatus === "VERIFIED"
        );
        const catalogBySlug = new Map(catalogVerified.map((s) => [s.slug, s]));

        const dbList = subjectData ?? [];
        const dbSlugs = new Set(dbList.map((s) => s.slug));

        const mergedSubjects: Subject[] = [
          ...dbList.map((dbSubj) => {
            const catMatch = catalogBySlug.get(dbSubj.slug);
            const meta = getSubjectMetadata(dbSubj.slug, dbSubj.name, parsedClass);
            return {
              id: dbSubj.id,
              name: dbSubj.name,
              slug: dbSubj.slug,
              bookName: catMatch?.bookName,
              chapterCount: catMatch?.chapters.filter((c) => c.verificationStatus === "VERIFIED").length,
              nameHi: meta.nameHi,
              subjectCode: meta.subjectCode,
              streams: meta.streams,
              sourceUrl: catMatch?.sourceUrl,
              isCatalogOnly: false,
            };
          }),
          ...catalogVerified
            .filter((catSubj) => !dbSlugs.has(catSubj.slug))
            .map((catSubj) => {
              const meta = getSubjectMetadata(catSubj.slug, catSubj.name, parsedClass);
              return {
                id: `catalog-${parsedClass}-${catSubj.slug}`,
                name: catSubj.name,
                slug: catSubj.slug,
                bookName: catSubj.bookName,
                chapterCount: catSubj.chapters.filter((c) => c.verificationStatus === "VERIFIED").length,
                nameHi: meta.nameHi,
                subjectCode: meta.subjectCode,
                streams: meta.streams,
                sourceUrl: catSubj.sourceUrl,
                isCatalogOnly: true,
              };
            }),
        ];

        if (!active) return;
        setBoard(boardData);
        setClassRecord(classData);
        setSubjects(mergedSubjects);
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
              {catalogClass ? ` • ${catalogClass.stage} Stage` : ""} •{" "}
              {CBSE_ACADEMIC_SESSIONS[0]?.code}
            </p>

            <h1 className="text-3xl font-black tracking-tight md:text-4xl">
              Choose Your Subject
            </h1>

            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Pick any verified NCERT/CBSE subject below to inspect its textbook chapters,
              bilingual terminology, and interactive Mika AI lessons.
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
            {isSeniorSecondary && (
              <div className="mb-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "all", label: "All CBSE Subjects" },
                      { id: "science", label: "Science Stream" },
                      { id: "commerce", label: "Commerce Stream" },
                      { id: "humanities", label: "Humanities & Arts" },
                      { id: "languages", label: "Languages" },
                    ] as Array<{ id: CbseStreamId; label: string }>
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStreamFilter(tab.id)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        streamFilter === tab.id
                          ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-200"
                          : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-cyan-400/20 bg-[#0d1a34]/90 p-4 backdrop-blur-xl">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                        <Layers size={14} /> CBSE Flexible Subject Combination Planner (Class {parsedClassNum})
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Build a custom 5–6 subject CBSE mix across Science, Commerce, Humanities &amp; Languages, or pick a pathway preset:
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CBSE_SENIOR_STREAM_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setComboSlugs(preset.recommendedSlugs)}
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-400/10"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {subjects.map((subj) => {
                      const active = comboSlugs.includes(subj.slug);
                      return (
                        <button
                          key={`combo-${subj.slug}`}
                          type="button"
                          onClick={() => toggleComboSubject(subj.slug)}
                          className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                            active
                              ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200"
                              : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {subj.name}
                          {subj.subjectCode ? ` (${subj.subjectCode})` : ""}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        comboValidation.valid ? "text-emerald-300" : "text-amber-300"
                      }`}
                    >
                      <CheckCircle2 size={14} />
                      {comboValidation.valid
                        ? `Valid CBSE combination (${comboValidation.selectedCount} subjects: ${comboValidation.languageCount} Language + ${comboValidation.electiveCount} Electives)`
                        : comboValidation.errors[0]}
                    </span>
                    {comboValidation.warnings.length > 0 && (
                      <span className="text-[11px] text-slate-400">
                        Note: {comboValidation.warnings[0]}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full max-w-md">
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search subjects, Hindi names, textbooks, or CBSE codes..."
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
                        <div className="min-w-0">
                          <div className="mb-4 flex items-center justify-between gap-2">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                              <Icon size={22} />
                            </div>
                            {subject.subjectCode && (
                              <span className="rounded-full border border-cyan-400/25 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                                Code {subject.subjectCode}
                              </span>
                            )}
                          </div>

                          <h2 className="text-lg font-black text-white">
                            {subject.name}
                          </h2>

                          {subject.nameHi && (
                            <p className="mt-0.5 text-xs font-medium text-cyan-200/80">
                              {subject.nameHi}
                            </p>
                          )}

                          <p className="mt-1.5 line-clamp-1 text-xs text-slate-400">
                            {subject.bookName
                              ? `Textbook: ${subject.bookName}`
                              : "Explore chapters and AI lessons"}
                          </p>

                          {typeof subject.chapterCount === "number" && subject.chapterCount > 0 && (
                            <p className="mt-1 text-[11px] font-semibold text-slate-300">
                              {subject.chapterCount} verified chapter{subject.chapterCount === 1 ? "" : "s"}
                            </p>
                          )}
                        </div>

                        <ArrowRight
                          size={18}
                          className="mt-1 shrink-0 text-slate-500 transition-all group-hover:translate-x-1 group-hover:text-cyan-300"
                        />
                      </div>
                    </button>
                  );
                })}
                {unverifiedSubjects.length > 0 && (
                  <div className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs text-amber-200/90">
                    Pending direct syllabus verification (excluded from verified DB import):{" "}
                    {unverifiedSubjects.map((u) => u.name).join(", ")}.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
