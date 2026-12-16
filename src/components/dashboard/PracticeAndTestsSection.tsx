"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardList, HelpCircle, RotateCcw } from "lucide-react";
import type { StudentProgressRecord } from "@/lib/db/progress";
import {
  buildClassroomTopicHref,
  type DashboardSubjectNode,
  type SubjectPerformanceItem,
} from "@/lib/dashboard/analytics";

interface PracticeAndTestsSectionProps {
  boardSlug: string;
  classNumber: number;
  subjects: DashboardSubjectNode[];
  subjectPerformance: SubjectPerformanceItem[];
  progress: StudentProgressRecord[];
}

export function PracticeAndTestsSection({
  boardSlug,
  classNumber,
  subjects,
  subjectPerformance,
  progress,
}: PracticeAndTestsSectionProps) {
  const quizRows = progress.filter((r) => r.total_questions > 0);
  const weakReviewTargets = subjectPerformance.flatMap((s) => s.weakTopics);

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
