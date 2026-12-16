"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Briefcase,
  Calculator,
  Cpu,
  FlaskConical,
  Globe,
  Languages,
} from "lucide-react";
import type { SubjectPerformanceItem } from "@/lib/dashboard/analytics";

interface SubjectPerformanceGridProps {
  classNumber: number;
  subjects: SubjectPerformanceItem[];
  onOpenCurriculum?: () => void;
}

function getSubjectIcon(category: string | null | undefined, name: string) {
  const lower = `${category ?? ""} ${name}`.toLowerCase();
  if (/math|ganita|accountancy|business/.test(lower)) {
    return /account|business|commerce/.test(lower) ? Briefcase : Calculator;
  }
  if (/science|physics|chemistry|biology|curiosity/.test(lower)) return FlaskConical;
  if (/social|history|geography|politic|economics/.test(lower)) return Globe;
  if (/computer|informatics|ai|coding/.test(lower)) return Cpu;
  if (/english|hindi|sanskrit|language/.test(lower)) return Languages;
  return BookOpen;
}

export function SubjectPerformanceGrid({
  classNumber,
  subjects,
  onOpenCurriculum,
}: SubjectPerformanceGridProps) {
  return (
    <section aria-label="Subject-Wise Progress" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white">
            Subject-Wise Performance (Class {classNumber})
          </h2>
          <p className="text-xs text-slate-400">
            Chapter coverage, quiz accuracy, and weak areas calculated from your real curriculum progress.
          </p>
        </div>
        {onOpenCurriculum && (
          <button
            type="button"
            onClick={onOpenCurriculum}
            className="text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
          >
            Inspect Full Syllabus Tree →
          </button>
        )}
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
          No subjects found for Class {classNumber}. Select another class in My Curriculum or Profile settings.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subj) => {
            const Icon = getSubjectIcon(subj.category, subj.subjectName);
            return (
              <div
                key={subj.subjectId}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-4.5 transition hover:border-cyan-500/35"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-500/25 bg-cyan-500/10 text-cyan-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-white">
                          {subj.subjectName}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {subj.completedChapters}/{subj.totalChapters} chapters •{" "}
                          {subj.completedTopics}/{subj.totalTopics} topics
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-2 py-0.5 text-xs font-bold text-cyan-300">
                      {subj.completionPct}%
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-950">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-500"
                      style={{ width: `${subj.completionPct}%` }}
                    />
                  </div>

                  {/* Metrics Row */}
                  <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2">
                      <div className="text-[10px] text-slate-400">Accuracy</div>
                      <div className="mt-0.5 text-xs font-bold text-white">
                        {subj.averageAccuracy !== null ? `${subj.averageAccuracy}%` : "N/A"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2">
                      <div className="text-[10px] text-slate-400">Quizzes</div>
                      <div className="mt-0.5 text-xs font-bold text-white">
                        {subj.quizAttempts}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2">
                      <div className="text-[10px] text-slate-400">Subject XP</div>
                      <div className="mt-0.5 text-xs font-bold text-cyan-300">
                        {subj.totalXp}
                      </div>
                    </div>
                  </div>

                  {/* Weak Topic Callout (<70%) */}
                  {subj.weakTopics.length > 0 && (
                    <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-rose-200">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Needs Revision ({subj.weakTopics[0].accuracyPct}%)</span>
                      </div>
                      <Link
                        href={subj.weakTopics[0].href}
                        className="mt-1 block truncate text-rose-100 underline decoration-rose-400/50 hover:text-white"
                      >
                        {subj.weakTopics[0].topicTitle}
                      </Link>
                    </div>
                  )}
                </div>

                {/* Next Recommended Topic */}
                <div className="mt-4 border-t border-slate-800/80 pt-3">
                  {subj.nextTopic ? (
                    <Link
                      href={subj.nextTopic.href}
                      className="flex items-center justify-between gap-2 text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
                    >
                      <span className="truncate">Next: {subj.nextTopic.topicName}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  ) : (
                    <span className="text-xs font-medium text-emerald-400">
                      All topics completed in this subject!
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
