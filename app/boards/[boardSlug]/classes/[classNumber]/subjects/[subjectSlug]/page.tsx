"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, Search, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { CBSE_ACADEMIC_SESSIONS } from "@/lib/curriculum/cbseStreamMatrix";
import { findCatalogSubject } from "@/lib/curriculum/curriculumLookup";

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

  const boardSlug = String(params.boardSlug ?? "");
  const classNumber = String(params.classNumber ?? "");
  const subjectSlug = String(params.subjectSlug ?? "");

  const [board, setBoard] = useState<Board | null>(null);
  const [classRecord, setClassRecord] = useState<ClassRecord | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return chapters;
    return chapters.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q) ||
        String(c.chapter_number ?? "").includes(q)
    );
  }, [chapters, search]);

  useEffect(() => {
    let active = true;

    async function loadChapters() {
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

        const catalogSubject =
          boardSlug.toLowerCase() === "cbse"
            ? findCatalogSubject(parsedClass, subjectSlug)
            : null;

        const { data: subjectData, error: subjectError } = await supabase
          .from("subjects")
          .select("id, name, slug")
          .eq("class_id", classData.id)
          .eq("slug", subjectSlug)
          .eq("is_active", true)
          .maybeSingle();

        if (subjectError) {
          throw new Error("Unable to load subject.");
        }

        let resolvedSubject: Subject | null = subjectData;
        let resolvedChapters: Chapter[] = [];

        if (subjectData) {
          const { data: chapterData, error: chapterError } = await supabase
            .from("chapters")
            .select("id, subject_id, chapter_number, name, slug, description")
            .eq("subject_id", subjectData.id)
            .order("chapter_number", { ascending: true });

          if (chapterError) {
            throw new Error("Unable to load chapters.");
          }
          resolvedChapters = chapterData ?? [];
        }

        if (
          resolvedChapters.length === 0 &&
          catalogSubject &&
          catalogSubject.verificationStatus === "VERIFIED"
        ) {
          if (!resolvedSubject) {
            resolvedSubject = {
              id: `catalog-${parsedClass}-${catalogSubject.slug}`,
              name: catalogSubject.name,
              slug: catalogSubject.slug,
            };
          }
          resolvedChapters = catalogSubject.chapters
            .filter((ch) => ch.verificationStatus === "VERIFIED")
            .map((ch) => ({
              id: `catalog-${parsedClass}-${catalogSubject.slug}-${ch.slug}`,
              subject_id: resolvedSubject?.id ?? null,
              chapter_number: ch.chapterNumber,
              name: ch.name,
              slug: ch.slug,
              description: ch.description,
            }));
        }

        if (!resolvedSubject) {
          throw new Error("Subject not found.");
        }

        if (!active) return;
        setBoard(boardData);
        setClassRecord(classData);
        setSubject(resolvedSubject);
        setChapters(resolvedChapters);
      } catch (err) {
        if (!active) return;
        console.error("Failed to load chapters:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading chapters."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (boardSlug && classNumber && subjectSlug) {
      void loadChapters();
    }

    return () => {
      active = false;
    };
  }, [boardSlug, classNumber, subjectSlug]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061225] text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[8%] top-[5%] h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute right-[-100px] top-[20%] h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[130px]" />
        <div className="absolute bottom-[-150px] left-[35%] h-[350px] w-[350px] rounded-full bg-indigo-600/10 blur-[130px]" />
      </div>

      <div className="relative z-10 mx-auto min-h-screen max-w-6xl px-5 py-6 sm:px-7 lg:px-9">
        <div className="mb-7">
          <button
            type="button"
            onClick={() =>
              router.push(`/boards/${boardSlug}/classes/${classNumber}`)
            }
            className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 backdrop-blur-xl transition hover:border-cyan-400/30 hover:bg-cyan-400/10 hover:text-white"
          >
            <ArrowLeft
              size={15}
              className="transition-transform group-hover:-translate-x-0.5"
            />
            <span>Back to Subjects</span>
          </button>

          <div className="mt-7 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <Sparkles size={24} />
            </div>

            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
              {board?.name || boardSlug.toUpperCase()} •{" "}
              {classRecord?.name || `Class ${classNumber}`} •{" "}
              {subject?.name || subjectSlug}
            </p>

            <h1 className="text-3xl font-black tracking-tight md:text-4xl">
              Choose a Chapter
            </h1>

            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Select a chapter to view its topics and enter Mika&apos;s
              interactive classroom.
            </p>
          </div>

          {(() => {
            const cat =
              boardSlug.toLowerCase() === "cbse"
                ? findCatalogSubject(Number(classNumber), subjectSlug)
                : null;
            if (!cat) return null;
            return (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/20 bg-[#0d1a34]/90 px-4 py-3 text-xs backdrop-blur-xl">
                <div className="space-y-0.5">
                  <p className="font-bold text-white">
                    Textbook: <span className="text-cyan-300">{cat.bookName}</span>{" "}
                    <span className="text-slate-400">({cat.edition})</span>
                  </p>
                  <p className="text-slate-400">
                    {cat.meta.nameHi} • {CBSE_ACADEMIC_SESSIONS[0]?.code}
                    {cat.meta.subjectCode ? ` • CBSE Code ${cat.meta.subjectCode}` : ""}
                  </p>
                </div>
                <a
                  href={cat.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-cyan-400/10 px-3 py-1.5 font-semibold text-cyan-200 transition hover:bg-cyan-400/20"
                >
                  Official NCERT/CBSE Source <ExternalLink size={12} />
                </a>
              </div>
            );
          })()}
        </div>

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-2xl border border-white/10 bg-[#101d39]/70"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-400/20 bg-[#101d39]/80 p-8 text-center">
            <p className="text-base font-bold text-white">
              Unable to load chapters
            </p>
            <p className="mt-2 text-sm text-slate-400">{error}</p>
            <button
              type="button"
              onClick={() =>
                router.push(`/boards/${boardSlug}/classes/${classNumber}`)
              }
              className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/20"
            >
              Back to Subjects
            </button>
          </div>
        )}

        {!loading && !error && chapters.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#101d39]/80 p-8 text-center">
            <BookOpen size={28} className="mx-auto text-slate-500" />
            <p className="mt-3 text-base font-bold text-white">
              No chapters found
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Chapters for this subject are being added.
            </p>
          </div>
        )}

        {!loading && !error && chapters.length > 0 && (
          <>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full max-w-md">
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search chapters..."
                  aria-label="Search chapters"
                  className="w-full rounded-xl border border-white/10 bg-[#101d39]/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
              </div>
              <p className="text-xs text-slate-400">
                Showing {filteredChapters.length} of {chapters.length} chapter
                {chapters.length === 1 ? "" : "s"}
              </p>
            </div>

            {filteredChapters.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#101d39]/80 p-8 text-center">
                <p className="text-sm font-semibold text-white">
                  No chapters match &ldquo;{search}&rdquo;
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
              <div className="space-y-3">
                {filteredChapters.map((chapter) => {
                  const targetSlug = chapter.slug || chapter.id;

                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() =>
                        router.push(
                          `/boards/${boardSlug}/classes/${classNumber}/subjects/${subjectSlug}/chapters/${targetSlug}`
                        )
                      }
                      className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#101d39]/85 p-5 text-left shadow-lg backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-[#142442]"
                    >
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-base font-black text-cyan-300">
                          {chapter.chapter_number ?? "•"}
                        </div>

                        <div className="min-w-0">
                          <h2 className="text-base font-black text-white sm:text-lg">
                            {chapter.name}
                          </h2>

                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
                            {chapter.description ||
                              "Explore topics and learn step by step with Professor Mika."}
                          </p>
                        </div>
                      </div>

                      <ArrowRight
                        size={18}
                        className="shrink-0 text-slate-500 transition-all group-hover:translate-x-1 group-hover:text-cyan-300"
                      />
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
