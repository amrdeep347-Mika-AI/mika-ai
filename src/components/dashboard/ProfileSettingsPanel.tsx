"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LogOut, Save, UserCog } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { saveMyStudentProfile, type StudentProfile } from "@/lib/db/students";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import { SUPPORTED_STUDENT_TIMEZONES } from "@/lib/time/studentCalendar";
import type { CloudSyncStatus } from "@/lib/intelligence/learningEvents";

interface ProfileSettingsPanelProps {
  email: string;
  academicSession: string;
  profile: StudentProfile | null;
  availableClassNumbers: number[];
  dailyGoalTopics: number;
  dailyRevisionCap?: number;
  timeZone?: string;
  cloudSyncStatus?: CloudSyncStatus;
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
    </section>
  );
}
