"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Loader2,
  Play,
  Search,
} from "lucide-react";
import type { StudentProgressRecord } from "@/lib/db/progress";
import {
  buildTopicCheckpointKey,
  type ActiveLessonCheckpoint,
  type SavedMistakeItem,
} from "@/lib/dashboard/learningTracker";
import {
  buildClassroomTopicHref,
  findProgressForCurriculumTopic,
  type DashboardSubjectNode,
} from "@/lib/dashboard/analytics";
import {
  computeTopicReviewSchedule,
  resolveReviewLogForTopic,
  type TopicReviewLogEntry,
} from "@/lib/dashboard/spacedRepetition";
import { classifyConceptMastery } from "@/lib/intelligence/knowledgeProfile";

export function resolveExplorerTopicMasteryBadge(params: {
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  doneRow: StudentProgressRecord;
  inProgress: boolean;
  reviewLogs: Record<string, TopicReviewLogEntry>;
  mistakeBank?: SavedMistakeItem[];
  referenceDate?: Date;
}): { label: string; cls: string; tier: "needs_review" | "due_revision" | "mastered" | "demonstrated" } {
  const {
    classNumber,
    subjectSlug,
    chapterSlug,
    topicSlug,
    doneRow,
    inProgress,
    reviewLogs,
    mistakeBank = [],
    referenceDate,
  } = params;

  const conceptKey = buildTopicCheckpointKey({
    classNumber,
    subjectSlug,
    chapterSlug,
    topicSlug,
  });
  const matchedLog = resolveReviewLogForTopic(reviewLogs, {
    classNumber,
    subjectSlug,
    chapterSlug,
    topicSlug,
  });
  const reviewState = computeTopicReviewSchedule(doneRow, matchedLog, referenceDate);
  const topicMistakes = mistakeBank.filter(
    (m) =>
      buildTopicCheckpointKey({
        classNumber: m.classNumber,
        subjectSlug: m.subjectSlug,
        chapterSlug: m.chapterSlug,
        topicSlug: m.topicSlug,
      }) === conceptKey
  );
  const hasUnresolvedHighConfidenceMiss =
    topicMistakes.some((m) => m.confidence === "confident") ||
    Boolean(matchedLog?.unresolvedHighConfidenceMiss ?? matchedLog?.hadHighConfidenceMiss);

  const mastery = classifyConceptMastery({
    progressRow: doneRow,
    inProgress,
    reviewCount: matchedLog?.reviewCount ?? 0,
    hadHighConfidenceMiss: hasUnresolvedHighConfidenceMiss,
    memoryStrengthPct: reviewState.memoryStrengthPct,
    unresolvedMistakesCount: topicMistakes.length,
  });

  const scorePct =
    doneRow.total_questions > 0
      ? Math.round((doneRow.score / doneRow.total_questions) * 100)
      : null;

  if (
    mastery.state === "completed_unverified" ||
    reviewState.masteryTier === "needs_review"
  ) {
    return {
      tier: "needs_review",
      label: `Needs Review${scorePct !== null ? ` • ${scorePct}%` : ""}`,
      cls: "bg-rose-500/15 text-rose-300",
    };
  }

  if (reviewState.masteryTier === "due_revision") {
    return {
      tier: "due_revision",
      label: `Due Review • ${reviewState.memoryStrengthPct}% mem`,
      cls: "bg-amber-500/15 text-amber-200",
    };
  }

  if (mastery.state === "mastered") {
    return {
      tier: "mastered",
      label: `Mastered${scorePct !== null ? ` • ${scorePct}%` : ""}`,
      cls: "bg-emerald-500/15 text-emerald-300",
    };
  }

  return {
    tier: "demonstrated",
    label: `Demonstrated${scorePct !== null ? ` • ${scorePct}%` : ""}`,
    cls: "bg-cyan-500/15 text-cyan-200",
  };
}

interface CurriculumExplorerSectionProps {
  boardSlug: string;
  initialClassNumber: number;
  initialSubjects: DashboardSubjectNode[];
  availableClassNumbers: number[];
  progress: StudentProgressRecord[];
  inProgressByTopic: Record<string, ActiveLessonCheckpoint>;
  reviewLogs?: Record<string, TopicReviewLogEntry>;
  mistakeBank?: SavedMistakeItem[];
}

export function CurriculumExplorerSection({
  boardSlug,
  initialClassNumber,
  initialSubjects,
  availableClassNumbers,
  progress,
  inProgressByTopic,
  reviewLogs = {},
  mistakeBank = [],
}: CurriculumExplorerSectionProps) {
  const [selectedClass, setSelectedClass] = useState<number>(initialClassNumber);
  const [subjectsByClass, setSubjectsByClass] = useState<
    Record<number, DashboardSubjectNode[]>
  >({
    [initialClassNumber]: initialSubjects,
  });
  const [loadingClass, setLoadingClass] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>(() => {
    const first = initialSubjects[0]?.id;
    return first ? { [first]: true } : {};
  });
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>(() => {
    const firstCh = initialSubjects[0]?.chapters[0]?.id;
    return firstCh ? { [firstCh]: true } : {};
  });

  const currentSubjects = useMemo(
    () => subjectsByClass[selectedClass] ?? [],
    [subjectsByClass, selectedClass]
  );

  const inProgressList = useMemo(
    () => Object.values(inProgressByTopic),
    [inProgressByTopic]
  );

  async function handleSelectClass(cls: number) {
    setSelectedClass(cls);
    setLoadError("");
    if (subjectsByClass[cls]) {
      const firstSubj = subjectsByClass[cls][0];
      if (firstSubj) {
        setExpandedSubjects((prev) => ({ ...prev, [firstSubj.id]: true }));
      }
      return;
    }

    setLoadingClass(cls);
    try {
      const res = await fetch(
        `/api/dashboard/curriculum?classNumber=${cls}&board=${encodeURIComponent(boardSlug)}`,
        { cache: "no-store" }
      );
      const data = (await res.json().catch(() => null)) as {
        subjects?: DashboardSubjectNode[];
        error?: string;
      } | null;
      if (!res.ok || !Array.isArray(data?.subjects)) {
        throw new Error(data?.error || "Could not load curriculum for this class.");
      }
      const nextSubjects = data.subjects;
      setSubjectsByClass((prev) => ({ ...prev, [cls]: nextSubjects }));
      if (nextSubjects[0]) {
        setExpandedSubjects((prev) => ({ ...prev, [nextSubjects[0].id]: true }));
        if (nextSubjects[0].chapters[0]) {
          setExpandedChapters((prev) => ({
            ...prev,
            [nextSubjects[0].chapters[0].id]: true,
          }));
        }
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load syllabus.");
    } finally {
      setLoadingClass(null);
    }
  }

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return currentSubjects;
    return currentSubjects
      .map((subj) => {
        const subjMatch = subj.name.toLowerCase().includes(q);
        const filteredChapters = subj.chapters
          .map((ch) => {
            const chMatch = ch.name.toLowerCase().includes(q);
            const matchingTopics = ch.topics.filter((t) =>
              t.name.toLowerCase().includes(q)
            );
            if (subjMatch || chMatch || matchingTopics.length > 0) {
              return {
                ...ch,
                topics: subjMatch || chMatch ? ch.topics : matchingTopics,
              };
            }
            return null;
          })
          .filter((c): c is NonNullable<typeof c> => Boolean(c));

        if (subjMatch || filteredChapters.length > 0) {
          return {
            ...subj,
            chapters: filteredChapters,
          };
        }
        return null;
      })
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [currentSubjects, searchQuery]);

  const classTotals = useMemo(() => {
    let chCount = 0;
    let topicCount = 0;
    for (const s of currentSubjects) {
      chCount += s.chapters.length;
      for (const c of s.chapters) topicCount += c.topics.length;
    }
    return { subjects: currentSubjects.length, chapters: chCount, topics: topicCount };
  }, [currentSubjects]);

  return (
    <section aria-label="My Curriculum Explorer" className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              CBSE / NCERT Curriculum Explorer
            </h2>
            <p className="text-xs text-slate-400">
              Board → Class → Subject → Chapter → Topic • Live Supabase database hierarchy
            </p>
          </div>
          <div className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-300">
            Class {selectedClass}:{" "}
            <span className="font-semibold text-cyan-300">
              {classTotals.subjects} subjects • {classTotals.chapters} chapters •{" "}
              {classTotals.topics} topics
            </span>
          </div>
        </div>

        {/* Class 1-12 Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {availableClassNumbers.map((cls) => {
            const active = selectedClass === cls;
            return (
              <button
                key={cls}
                type="button"
                onClick={() => void handleSelectClass(cls)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/30"
                    : "border border-slate-800 bg-slate-950/70 text-slate-300 hover:border-cyan-500/40 hover:text-white"
                }`}
              >
                Class {cls}
              </button>
            );
          })}
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search Class ${selectedClass} subjects, chapters, or topics...`}
            className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {loadingClass === selectedClass && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-sm text-cyan-300">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading Class {selectedClass} syllabus...</span>
        </div>
      )}

      {loadError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {loadError}
        </div>
      )}

      {loadingClass !== selectedClass && !loadError && filteredSubjects.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
          {searchQuery
            ? `No topics matching "${searchQuery}" in Class ${selectedClass}.`
            : `No curriculum topics available for Class ${selectedClass}.`}
        </div>
      )}

      {loadingClass !== selectedClass && (
        <div className="space-y-3">
          {filteredSubjects.map((subj) => {
            const isSubjExpanded = Boolean(expandedSubjects[subj.id] || searchQuery.trim());
            let completedInSubject = 0;
            let totalInSubject = 0;
            for (const ch of subj.chapters) {
              for (const top of ch.topics) {
                totalInSubject += 1;
                if (
                  findProgressForCurriculumTopic(progress, {
                    classNumber: selectedClass,
                    subjectName: subj.name,
                    subjectSlug: subj.slug,
                    chapterName: ch.name,
                    chapterSlug: ch.slug,
                    topicId: top.id,
                    topicSlug: top.slug,
                    topicName: top.name,
                  })
                ) {
                  completedInSubject += 1;
                }
              }
            }

            return (
              <div
                key={subj.id}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/75"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSubjects((prev) => ({
                      ...prev,
                      [subj.id]: !isSubjExpanded,
                    }))
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {isSubjExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-cyan-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {subj.name}
                        </span>
                        {subj.subjectCode && (
                          <span className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-400">
                            Code {subj.subjectCode}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {subj.chapters.length} chapters • {completedInSubject}/{totalInSubject}{" "}
                        topics completed
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/boards/${boardSlug}/classes/${selectedClass}/subjects/${subj.slug}`}
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-400"
                  >
                    Open Subject
                  </Link>
                </button>

                {isSubjExpanded && (
                  <div className="border-t border-slate-800 bg-slate-950/40 p-3 space-y-2">
                    {subj.chapters.map((ch) => {
                      const isChExpanded = Boolean(
                        expandedChapters[ch.id] || searchQuery.trim()
                      );
                      return (
                        <div
                          key={ch.id}
                          className="rounded-xl border border-slate-800/80 bg-slate-900/60"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedChapters((prev) => ({
                                ...prev,
                                [ch.id]: !isChExpanded,
                              }))
                            }
                            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-slate-800/30"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {isChExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                              )}
                              <span className="truncate text-xs font-semibold text-slate-100">
                                {ch.chapterNumber ? `Ch ${ch.chapterNumber}: ` : ""}
                                {ch.name}
                              </span>
                            </div>
                            <span className="shrink-0 text-[11px] text-slate-400">
                              {ch.topics.length} topic{ch.topics.length === 1 ? "" : "s"}
                            </span>
                          </button>

                          {isChExpanded && (
                            <div className="border-t border-slate-800/70 divide-y divide-slate-800/50">
                              {ch.topics.map((top) => {
                                const doneRow = findProgressForCurriculumTopic(progress, {
                                  classNumber: selectedClass,
                                  subjectName: subj.name,
                                  subjectSlug: subj.slug,
                                  chapterName: ch.name,
                                  chapterSlug: ch.slug,
                                  topicId: top.id,
                                  topicSlug: top.slug,
                                  topicName: top.name,
                                });
                                const activeCp = !doneRow
                                  ? inProgressList.find(
                                      (cp) =>
                                        cp.classNumber === selectedClass &&
                                        cp.subjectSlug.toLowerCase() ===
                                          subj.slug.toLowerCase() &&
                                        cp.chapterSlug.toLowerCase() ===
                                          ch.slug.toLowerCase() &&
                                        cp.topicSlug.toLowerCase() === top.slug.toLowerCase()
                                    )
                                  : undefined;

                                const masteryBadge = doneRow
                                  ? resolveExplorerTopicMasteryBadge({
                                      classNumber: selectedClass,
                                      subjectSlug: subj.slug,
                                      chapterSlug: ch.slug,
                                      topicSlug: top.slug,
                                      doneRow,
                                      inProgress: Boolean(activeCp),
                                      reviewLogs,
                                      mistakeBank,
                                    })
                                  : null;

                                const href = buildClassroomTopicHref({
                                  boardSlug,
                                  classNumber: selectedClass,
                                  subjectSlug: subj.slug,
                                  chapterSlug: ch.slug,
                                  topicSlug: top.slug,
                                  resumeStep: activeCp?.stepIndex ?? null,
                                });

                                return (
                                  <div
                                    key={top.id}
                                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs"
                                  >
                                    <div className="flex min-w-0 flex-1 items-center gap-2">
                                      {doneRow && masteryBadge ? (
                                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                      ) : activeCp ? (
                                        <Play className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                                      ) : (
                                        <Circle className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                                      )}
                                      <span className="truncate text-slate-200">
                                        {top.name}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      {doneRow && masteryBadge ? (
                                        <span
                                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${masteryBadge.cls}`}
                                        >
                                          {masteryBadge.label}
                                        </span>
                                      ) : activeCp ? (
                                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                                          Step {activeCp.stepIndex + 1}/{activeCp.totalSteps}
                                        </span>
                                      ) : (
                                        <span className="text-[10px] text-slate-500">
                                          Not started
                                        </span>
                                      )}
                                      <Link
                                        href={href}
                                        className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 transition hover:bg-cyan-500 hover:text-slate-950"
                                      >
                                        {doneRow ? "Review" : activeCp ? "Resume" : "Learn"}
                                      </Link>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
