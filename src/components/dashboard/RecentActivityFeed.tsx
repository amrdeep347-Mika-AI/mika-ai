"use client";

import Link from "next/link";
import { Award, CheckCircle2, Clock, Play } from "lucide-react";
import type { RecentActivityItem } from "@/lib/dashboard/analytics";
import {
  DEFAULT_STUDENT_TIMEZONE,
  formatStudentShortDayMonth,
} from "@/lib/time/studentCalendar";

interface RecentActivityFeedProps {
  items: RecentActivityItem[];
  maxItems?: number;
  timeZone?: string;
}

export function RecentActivityFeed({
  items,
  maxItems = 8,
  timeZone = DEFAULT_STUDENT_TIMEZONE,
}: RecentActivityFeedProps) {
  const visible = items.slice(0, maxItems);

  return (
    <section
      aria-label="Recent Learning Activity"
      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">Recent Activity Timeline</h2>
          <p className="text-xs text-slate-400">
            Real lessons, quiz scores, and earned milestones
          </p>
        </div>
        <Clock className="h-4 w-4 text-cyan-400" />
      </div>

      {visible.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-5 text-center text-xs text-slate-400">
          No recorded learning events yet. Start your first Mika lesson to build your timeline.
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {visible.map((item) => {
            const Icon =
              item.kind === "topic_in_progress"
                ? Play
                : item.kind === "achievement_unlocked"
                  ? Award
                  : CheckCircle2;
            const iconStyle =
              item.kind === "topic_in_progress"
                ? "text-cyan-300 bg-cyan-500/15 border-cyan-500/30"
                : item.kind === "achievement_unlocked"
                  ? "text-amber-300 bg-amber-500/15 border-amber-500/30"
                  : "text-emerald-300 bg-emerald-500/15 border-emerald-500/30";

            return (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconStyle}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {item.subtitle}
                    </p>
                    {item.href && (
                      <Link
                        href={item.href}
                        className="mt-1 inline-block text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                      >
                        Continue →
                      </Link>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {item.badgeText && (
                    <span className="inline-block rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                      {item.badgeText}
                    </span>
                  )}
                  {item.timestamp && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      {formatStudentShortDayMonth(item.timestamp, timeZone)}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
