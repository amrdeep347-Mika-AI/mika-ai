"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brain, CheckCircle2, LogOut, RotateCcw, Save, ShieldCheck, Trash2, UserCog } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { saveMyStudentProfile, type StudentProfile } from "@/lib/db/students";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import { SUPPORTED_STUDENT_TIMEZONES } from "@/lib/time/studentCalendar";
import type { CloudSyncStatus } from "@/lib/intelligence/learningEvents";
import type {
  TeacherMemorySnapshot,
  TeachingPreferenceKey,
} from "@/lib/teaching/teacherMemorySchemas";

interface ProfileSettingsPanelProps {
  email: string;
  academicSession: string;
  profile: StudentProfile | null;
  availableClassNumbers: number[];
  dailyGoalTopics: number;
  dailyRevisionCap?: number;
  timeZone?: string;
  cloudSyncStatus?: CloudSyncStatus;
  teacherMemory?: TeacherMemorySnapshot | null;
  onTeacherMemoryUpdated?: (next: TeacherMemorySnapshot) => void;
  onUpdateDailyGoal: (n: number) => void;
  onUpdateRevisionCap?: (n: number) => void;
  onUpdateTimeZone?: (tz: string) => void;
  onProfileSaved: (updated: StudentProfile) => void;
}

export function ProfileSettingsPanel({
  email,
  academicSession,
  profile,
  availableClassNumbers,
  dailyGoalTopics,
  dailyRevisionCap = 4,
  timeZone = "Asia/Kolkata",
  cloudSyncStatus = "local_only",
  teacherMemory = null,
  onTeacherMemoryUpdated,
  onUpdateDailyGoal,
  onUpdateRevisionCap,
  onUpdateTimeZone,
  onProfileSaved,
}: ProfileSettingsPanelProps) {
  const router = useRouter();
  const [firstName, setFirstName] = useState(profile?.first_name ?? "");
  const [lastName, setLastName] = useState(profile?.last_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [board, setBoard] = useState(profile?.board ?? "CBSE");
  const [classNumber, setClassNumber] = useState<number>(profile?.class_number ?? 6);
  const [teachingLanguage, setTeachingLanguage] = useState<LessonLanguage>(
    profile?.teaching_language ?? "English"
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [memoryBusy, setMemoryBusy] = useState(false);
  const [memoryStatus, setMemoryStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleMemoryPreferenceToggle(
    preferenceKey: TeachingPreferenceKey,
    action: "dismiss_preference" | "restore_preference"
  ) {
    setMemoryBusy(true);
    setMemoryStatus(null);
    try {
      const res = await fetch("/api/learning/memory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          preferenceKey,
          classNumber,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        snapshot?: TeacherMemorySnapshot;
      };
      if (!res.ok || !json.success || !json.snapshot) {
        setMemoryStatus({
          type: "error",
          text: json.error || "Unable to update teaching preference right now.",
        });
        return;
      }
      onTeacherMemoryUpdated?.(json.snapshot);
      setMemoryStatus({
        type: "success",
        text:
          action === "dismiss_preference"
            ? "Preference dismissed — Mika will stop prioritizing that style."
            : "Preference restored.",
      });
    } catch {
      setMemoryStatus({
        type: "error",
        text: "Network error while updating teaching memory.",
      });
    } finally {
      setMemoryBusy(false);
    }
  }

  async function handleMemoryReset(scope: "preferences" | "all") {
    setMemoryBusy(true);
    setMemoryStatus(null);
    try {
      const res = await fetch("/api/learning/memory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, classNumber }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        snapshot?: TeacherMemorySnapshot;
      };
      if (!res.ok || !json.success || !json.snapshot) {
        setMemoryStatus({
          type: "error",
          text: json.error || "Unable to reset teaching memory right now.",
        });
        return;
      }
      onTeacherMemoryUpdated?.(json.snapshot);
      setMemoryStatus({
        type: "success",
        text:
          scope === "all"
            ? "Retained teaching memory reset cleanly. Mika starts fresh from your next verified check."
            : "Inferred teaching preferences cleared. Verified learning facts remain intact.",
      });
    } catch {
      setMemoryStatus({
        type: "error",
        text: "Network error while resetting teaching memory.",
      });
    } finally {
      setMemoryBusy(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    const result = await saveMyStudentProfile({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      phone: phone.trim(),
      board: board.trim() || "CBSE",
      class_number: classNumber,
      teaching_language: teachingLanguage,
      timezone: timeZone,
      daily_revision_cap: dailyRevisionCap,
    });
    setSaving(false);

    if (!result.ok) {
      setStatusMessage({
        type: "error",
        text: result.error || "Unable to update student profile right now.",
      });
      return;
    }

    onProfileSaved({
      id: profile?.id ?? "",
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      phone: phone.trim(),
      board: board.trim() || "CBSE",
      class_number: classNumber,
      teaching_language: teachingLanguage,
      timezone: timeZone,
      daily_revision_cap: dailyRevisionCap,
    });
    setStatusMessage({
      type: "success",
      text: "Profile saved. Refreshing your enrolled curriculum...",
    });
    router.refresh();
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <section aria-label="Student Profile and Settings" className="grid gap-5 lg:grid-cols-12">
      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-8"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">Student Profile &amp; Preferences</h2>
              <p className="text-xs text-slate-400">
                Changes save securely to your Supabase student profile
              </p>
            </div>
          </div>
          <span className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-300">
            {academicSession}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">First Name</span>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First name"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Last Name</span>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last name"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Email Account</span>
            <input
              type="email"
              value={email}
              disabled
              className="w-full cursor-not-allowed rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-slate-400"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Phone (Optional)</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Board</span>
            <select
              value={board}
              onChange={(e) => setBoard(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="CBSE">CBSE</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Enrolled Class</span>
            <select
              value={classNumber}
              onChange={(e) => setClassNumber(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              {availableClassNumbers.map((cls) => (
                <option key={cls} value={cls}>
                  Class {cls}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs sm:col-span-2">
            <span className="font-medium text-slate-300">Preferred Teaching Language</span>
            <select
              value={teachingLanguage}
              onChange={(e) => setTeachingLanguage(e.target.value as LessonLanguage)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
            </select>
          </label>
        </div>

        {statusMessage && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
              statusMessage.type === "success"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            {statusMessage.type === "success" && <CheckCircle2 className="h-4 w-4" />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Saving..." : "Save Profile Changes"}</span>
        </button>
      </form>

      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Daily Learning Target</h3>
          <p className="text-xs text-slate-400">
            Choose how many topics per day your progress ring tracks on this device.
          </p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => onUpdateDailyGoal(goal)}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                  dailyGoalTopics === goal
                    ? "bg-cyan-500 text-slate-950"
                    : "border border-slate-800 bg-slate-950 text-slate-300 hover:border-cyan-500/40"
                }`}
              >
                {goal}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Daily Revision Capacity</h3>
          <p className="text-xs text-slate-400">
            Cap how many due spaced reviews appear in Today&apos;s Revision Queue so catch-up stays calm.
          </p>
          <div className="flex gap-2">
            {[2, 3, 4, 6, 8].map((cap) => (
              <button
                key={cap}
                type="button"
                onClick={() => onUpdateRevisionCap?.(cap)}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                  dailyRevisionCap === cap
                    ? "bg-cyan-500 text-slate-950"
                    : "border border-slate-800 bg-slate-950 text-slate-300 hover:border-cyan-500/40"
                }`}
              >
                {cap}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Study Calendar Timezone</h3>
          <p className="text-xs text-slate-400">
            Streaks, daily goals, and spaced revision dates follow your local calendar day.
          </p>
          <select
            value={timeZone}
            onChange={(e) => onUpdateTimeZone?.(e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            {SUPPORTED_STUDENT_TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400">
            Sync status:{" "}
            <span className="font-semibold text-cyan-200">
              {cloudSyncStatus === "synced"
                ? "Cloud synced across devices"
                : "Local device mode (auto-syncs when cloud tables are active)"}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Account Session</h3>
          <p className="text-xs text-slate-400">
            Signed in with Supabase Authentication as{" "}
            <span className="text-slate-200">{email}</span>.
          </p>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </div>

      {/* Wave 5.6 Transparent Student Teaching Memory Inspection, Correction & Reset (AUDIT-05) */}
      <div
        data-testid="teacher-memory-management-card"
        className="space-y-4 rounded-2xl border border-cyan-500/25 bg-slate-900/75 p-5 lg:col-span-12"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-start gap-2.5">
            <Brain className="mt-0.5 h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                Mika&apos;s Teaching Memory &amp; Privacy Controls
              </h2>
              <p className="text-xs text-slate-400">
                Inspect what Mika learned from your server-verified checks. Raw chat transcripts and personal profiling are never stored.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Server-Verified Only • Zero Chat Storage
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Observed Verified Facts */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Observed Verified Learning Facts
              </h3>
              <span className="text-[11px] text-slate-400">
                {teacherMemory?.observedFacts.length ?? 0} recorded
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Authoritative strengths, weaknesses, and recurring misconceptions derived strictly from verified assessments.
            </p>
            {teacherMemory && teacherMemory.observedFacts.length > 0 ? (
              <ul className="space-y-2">
                {teacherMemory.observedFacts.slice(0, 8).map((fact) => (
                  <li
                    key={fact.id}
                    data-testid="memory-observed-fact-item"
                    className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-slate-200"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-semibold text-white">
                        {fact.topicSlug.replace(/-/g, " ")}
                      </span>
                      <span className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-cyan-200">
                        {fact.kind.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">{fact.summary}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-800 px-3 py-4 text-xs text-slate-400">
                No server-verified learning facts yet. Complete a graded classroom check or Ask Mika reasoning check to populate verified memory.
              </p>
            )}
          </div>

          {/* Tentative Inferred Preferences */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Tentative Inferred Teaching Preferences
              </h3>
              <span className="text-[11px] text-slate-400">
                {teacherMemory?.inferredPreferences.length ?? 0} tracked
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Soft hints inferred from past recoveries (automatically decay over 45–90 days and immediately yield if you get stuck). You can dismiss any preference anytime.
            </p>
            {teacherMemory && teacherMemory.inferredPreferences.length > 0 ? (
              <ul className="space-y-2">
                {teacherMemory.inferredPreferences.map((pref) => (
                  <li
                    key={pref.preference}
                    data-testid="memory-inferred-pref-item"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-100">
                        {pref.preference.replace(/_/g, " ")} →{" "}
                        <span className="text-cyan-300">
                          {pref.mappedStrategy.replace(/_/g, " ")}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Status: {pref.status.replace(/_/g, " ")} •{" "}
                        {Math.round(pref.confidence * 100)}% tentative confidence
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={memoryBusy}
                      onClick={() =>
                        void handleMemoryPreferenceToggle(
                          pref.preference,
                          pref.status === "active"
                            ? "dismiss_preference"
                            : "restore_preference"
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white disabled:opacity-50"
                    >
                      {pref.status === "active" ? "Dismiss" : "Restore"}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-800 px-3 py-4 text-xs text-slate-400">
                No tentative teaching preferences inferred yet. Mika adapts fresh on every turn until verified recovery patterns emerge.
              </p>
            )}
          </div>
        </div>

        {memoryStatus && (
          <div
            className={`rounded-xl border px-3 py-2 text-xs ${
              memoryStatus.type === "success"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            {memoryStatus.text}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={memoryBusy}
            data-testid="memory-reset-preferences-btn"
            onClick={() => void handleMemoryReset("preferences")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/20 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Teaching Preferences
          </button>
          <button
            type="button"
            disabled={memoryBusy}
            data-testid="memory-reset-all-btn"
            onClick={() => void handleMemoryReset("all")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset All Retained Memory
          </button>
        </div>
      </div>
    </section>
  );
}
