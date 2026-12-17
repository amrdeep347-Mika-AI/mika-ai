"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ClipboardList,
  Clock,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { StudentProgressRecord } from "@/lib/db/progress";
import {
  buildClassroomTopicHref,
  type DashboardSubjectNode,
  type SubjectPerformanceItem,
} from "@/lib/dashboard/analytics";
import type { SavedMistakeItem } from "@/lib/dashboard/learningTracker";
import type { SpacedRevisionQueueItem } from "@/lib/dashboard/spacedRepetition";

interface PracticeAndTestsSectionProps {
  boardSlug: string;
  classNumber: number;
  subjects: DashboardSubjectNode[];
  subjectPerformance: SubjectPerformanceItem[];
  progress: StudentProgressRecord[];
  spacedRevisionQueue?: SpacedRevisionQueueItem[];
  mistakeBank?: SavedMistakeItem[];
  onResolveMistake?: (mistakeId: string) => void;
}

export function PracticeAndTestsSection({
  boardSlug,
  classNumber,
  subjects,
  subjectPerformance,
  progress,
  spacedRevisionQueue = [],
  mistakeBank = [],
  onResolveMistake,
}: PracticeAndTestsSectionProps) {
  const [mistakeChoices, setMistakeChoices] = useState<Record<string, string>>({});
  const [mistakeFeedback, setMistakeFeedback] = useState<
    Record<string, "correct" | "wrong">
  >({});

  const quizRows = progress.filter((r) => r.total_questions > 0);
  const weakReviewTargets = subjectPerformance.flatMap((s) => s.weakTopics);
  const dueRevisions = spacedRevisionQueue.filter(
    (item) => item.reviewState.status === "due"
  );

  const quickLaunchItems = subjects
    .slice(0, 6)
    .map((subj) => {
      const perf = subjectPerformance.find((p) => p.subjectId === subj.id);
      const targetTopic = perf?.nextTopic
        ? {
            topicName: perf.nextTopic.topicName,
            topicSlug: perf.nextTopic.topicSlug,
            chapterName: perf.nextTopic.chapterName,
            chapterSlug: perf.nextTopic.chapterSlug,
          }
        : subj.chapters[0]?.topics[0]
          ? {
              topicName: subj.chapters[0].topics[0].name,
              topicSlug: subj.chapters[0].topics[0].slug,
              chapterName: subj.chapters[0].name,
              chapterSlug: subj.chapters[0].slug,
            }
          : null;

      if (!targetTopic) return null;
      return {
        subjectId: subj.id,
        subjectName: subj.name,
        subjectSlug: subj.slug,
        ...targetTopic,
        practiceHref: buildClassroomTopicHref({
          boardSlug,
          classNumber,
          subjectSlug: subj.slug,
          chapterSlug: targetTopic.chapterSlug,
          topicSlug: targetTopic.topicSlug,
          tab: "practice",
        }),
        quizHref: buildClassroomTopicHref({
          boardSlug,
          classNumber,
          subjectSlug: subj.slug,
          chapterSlug: targetTopic.chapterSlug,
          topicSlug: targetTopic.topicSlug,
          tab: "quiz",
        }),
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  function resolveRetakeHref(row: StudentProgressRecord): string {
    const subj = subjects.find(
      (s) =>
        s.name.toLowerCase() === (row.subject_id ?? "").toLowerCase() ||
        s.slug.toLowerCase() === (row.subject_id ?? "").toLowerCase()
    );
    if (!subj) {
      return `/boards/${boardSlug}/classes/${row.class_id || classNumber}`;
    }
    const ch = subj.chapters.find(
      (c) =>
        c.name.toLowerCase() === (row.chapter_id ?? "").toLowerCase() ||
        c.slug.toLowerCase() === (row.chapter_id ?? "").toLowerCase()
    );
    if (!ch) {
      return `/boards/${boardSlug}/classes/${row.class_id || classNumber}/subjects/${subj.slug}`;
    }
    const top = ch.topics.find(
      (t) =>
        t.slug.toLowerCase() === (row.topic_id ?? "").toLowerCase() ||
        t.id.toLowerCase() === (row.topic_id ?? "").toLowerCase() ||
        t.name.toLowerCase() === (row.lesson_title ?? "").toLowerCase()
    );
    return buildClassroomTopicHref({
      boardSlug,
      classNumber: Number(row.class_id) || classNumber,
      subjectSlug: subj.slug,
      chapterSlug: ch.slug,
      topicSlug: top?.slug ?? row.topic_id ?? undefined,
      tab: "quiz",
    });
  }

  return (
    <section aria-label="Practice and Tests Center" className="space-y-5">
      {/* Spaced Repetition Review Queue & Memory Strength */}
      <div className="rounded-2xl border border-cyan-500/25 bg-slate-900/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Brain className="h-3.5 w-3.5" />
              Spaced Repetition Schedule (1d → 3d → 7d → 14d → 30d)
            </span>
            <h2 className="mt-1 text-lg font-bold text-white">
              Memory Strength &amp; Due Revisions
            </h2>
            <p className="text-xs text-slate-400">
              Calculated from your real completion timestamps and quiz accuracy to prevent forgetting before exams.
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-semibold text-cyan-200">
            {dueRevisions.length} due now • {spacedRevisionQueue.length} tracked
          </span>
        </div>

        {spacedRevisionQueue.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-5 text-center text-xs text-slate-400">
            Complete your first topic quiz to activate your personalized spaced repetition schedule.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {spacedRevisionQueue.slice(0, 6).map((item) => {
              const rs = item.reviewState;
              const statusBadge =
                rs.status === "due"
                  ? "border-amber-400/40 bg-amber-400/15 text-amber-200"
                  : rs.status === "soon"
                    ? "border-sky-400/40 bg-sky-400/15 text-sky-200"
                    : "border-emerald-400/35 bg-emerald-400/15 text-emerald-200";
              const barColor =
                rs.memoryStrengthPct >= 75
                  ? "from-emerald-400 to-cyan-400"
                  : rs.memoryStrengthPct >= 45
                    ? "from-amber-400 to-cyan-400"
                    : "from-rose-400 to-amber-400";

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/75 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-semibold text-slate-400">
                        {item.subjectName}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${statusBadge}`}
                      >
                        {rs.status === "due"
                          ? "Due Now"
                          : rs.status === "soon"
                            ? `In ${rs.daysUntilDue}d`
                            : "Strong"}
                      </span>
                    </div>
                    <h3 className="mt-1.5 line-clamp-1 text-sm font-bold text-white">
                      {item.topicTitle}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                      {rs.reason}
                    </p>

                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">Memory strength</span>
                        <span className="font-bold text-white">
                          {rs.memoryStrengthPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${barColor}`}
                          style={{ width: `${rs.memoryStrengthPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-0.5 text-[10px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Interval: {rs.intervalDays}d
                        </span>
                        <span>Next: {rs.nextReviewDate}</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={item.href}
                    className="mt-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500 hover:text-slate-950"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{rs.status === "due" ? "Review Now" : "Quick Retest"}</span>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Mistakes Review Deck */}
      <div className="rounded-2xl border border-amber-500/25 bg-slate-900/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Active Recall Mistakes Bank
            </span>
            <h2 className="mt-1 text-lg font-bold text-white">
              Fix Past Mistakes Until Mastered
            </h2>
            <p className="text-xs text-slate-400">
              Missed quiz questions from your sessions appear here. Answer correctly to clear them!
            </p>
          </div>
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200">
            {mistakeBank.length} pending
          </span>
        </div>

        {mistakeBank.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-5 text-center text-xs text-slate-400">
            No pending mistakes right now. Missed quiz questions are saved automatically here so you can actively re-test them later.
          </div>
        ) : (
          <div className="mt-4 grid gap-3.5 lg:grid-cols-2">
            {mistakeBank.slice(0, 6).map((item) => {
              const selected = mistakeChoices[item.id];
              const result = mistakeFeedback[item.id];
              const classroomHref = buildClassroomTopicHref({
                boardSlug: item.boardSlug || boardSlug,
                classNumber: item.classNumber || classNumber,
                subjectSlug: item.subjectSlug,
                chapterSlug: item.chapterSlug,
                topicSlug: item.topicSlug,
                tab: "quiz",
              });

              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-cyan-300">
                      {item.subjectName} • {item.topicName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {item.confidence === "confident" && (
                        <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                          High-Confidence Trap
                        </span>
                      )}
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                        Missed {item.timesMissed}x
                      </span>
                    </div>
                  </div>

                  <p className="text-xs font-bold leading-5 text-white">
                    {item.question}
                  </p>

                  {item.options.length > 0 && (
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {item.options.map((opt) => {
                        const isPicked = selected === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setMistakeChoices((prev) => ({ ...prev, [item.id]: opt }));
                              const isRight = opt === item.correctAnswer;
                              setMistakeFeedback((prev) => ({
                                ...prev,
                                [item.id]: isRight ? "correct" : "wrong",
                              }));
                            }}
                            className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                              isPicked && result === "correct"
                                ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                                : isPicked && result === "wrong"
                                  ? "border-rose-400 bg-rose-500/20 text-rose-100"
                                  : "border-slate-800 bg-slate-900/70 text-slate-200 hover:border-cyan-400/50"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {result === "correct" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                      <span className="font-semibold">
                        Nailed it! Ready to clear this mistake?
                      </span>
                      {onResolveMistake && (
                        <button
                          type="button"
                          onClick={() => onResolveMistake(item.id)}
                          className="rounded-md bg-emerald-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-300"
                        >
                          Mark Cleared
                        </button>
                      )}
                    </div>
                  )}

                  {result === "wrong" && (
                    <div className="space-y-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                      <p>
                        Not quite — earlier you picked &quot;{item.studentAnswer}&quot;.
                        {item.explanationHint ? ` Tip: ${item.explanationHint}` : ""}
                      </p>
                      <Link
                        href={classroomHref}
                        className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200"
                      >
                        Relearn this topic with Mika →
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Launch Interactive Practice & Quizzes */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Practice &amp; Quick Quizzes</h2>
            <p className="text-xs text-slate-400">
              Jump directly into Mika&apos;s interactive Practice Lab or Topic Understanding Check for Class {classNumber}.
            </p>
          </div>
          <ClipboardList className="h-5 w-5 text-cyan-400" />
        </div>

        {weakReviewTargets.length > 0 && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
            <p className="text-xs font-semibold text-rose-200">
              Priority Revision ({weakReviewTargets.length} topic
              {weakReviewTargets.length === 1 ? "" : "s"} under 70% accuracy)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {weakReviewTargets.slice(0, 4).map((w) => (
                <Link
                  key={`${w.chapterName}-${w.topicTitle}`}
                  href={w.href}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/20"
                >
                  <span>
                    {w.topicTitle} ({w.accuracyPct}%)
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {quickLaunchItems.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-5 text-sm text-slate-400">
            No topics available to practice for Class {classNumber} yet.
          </div>
        ) : (
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {quickLaunchItems.map((item) => (
              <div
                key={item.subjectId}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-4"
              >
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    {item.subjectName}
                  </span>
                  <h3 className="mt-1 line-clamp-1 text-sm font-bold text-white">
                    {item.topicName}
                  </h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                    {item.chapterName}
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <Link
                    href={item.practiceHref}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400 hover:text-white"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-cyan-300" />
                    <span>Practice Lab</span>
                  </Link>
                  <Link
                    href={item.quizHref}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Take Quiz</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real Quiz History Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <h3 className="text-base font-bold text-white">Quiz Attempt History</h3>
        <p className="mt-0.5 text-xs text-slate-400">
          Every recorded score from your classroom understanding checks.
        </p>

        {quizRows.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-6 text-center text-sm text-slate-400">
            No quizzes completed yet. Open any topic above and finish the Quiz Check to see your scores here.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2.5 pr-3 font-medium">Topic</th>
                  <th className="pb-2.5 pr-3 font-medium">Subject</th>
                  <th className="pb-2.5 pr-3 font-medium">Score</th>
                  <th className="pb-2.5 pr-3 font-medium">Accuracy</th>
                  <th className="pb-2.5 pr-3 font-medium">Completed</th>
                  <th className="pb-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {quizRows.map((row) => {
                  const pct = Math.round((row.score / row.total_questions) * 100);
                  const badgeStyle =
                    pct >= 80
                      ? "bg-emerald-500/15 text-emerald-300"
                      : pct >= 70
                        ? "bg-cyan-500/15 text-cyan-300"
                        : "bg-rose-500/15 text-rose-300";
                  return (
                    <tr key={row.id} className="hover:bg-slate-800/25">
                      <td className="py-3 pr-3 font-semibold text-white">
                        {row.lesson_title}
                      </td>
                      <td className="py-3 pr-3 text-slate-300">{row.subject_id}</td>
                      <td className="py-3 pr-3 text-slate-200">
                        {row.score}/{row.total_questions}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 font-semibold ${badgeStyle}`}
                        >
                          {pct}%
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-slate-400">
                        {row.completed_at
                          ? new Date(row.completed_at).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "Recorded"}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          href={resolveRetakeHref(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Retake</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
