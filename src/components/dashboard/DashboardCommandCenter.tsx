"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Brain,
  Compass,
  LayoutDashboard,
  Settings,
  Sparkles,
  Target,
} from "lucide-react";
import { computeAchievements } from "@/lib/db/progress";
import type { DashboardServerPayload } from "@/lib/dashboard/serverData";
import {
  dismissDashboardNotification,
  enqueuePendingSyncEvent,
  readDeviceLearningState,
  resolveSavedMistake,
  saveDailyGoalTopics,
  saveDailyRevisionCap,
  saveLocalLearningGoals,
  saveStudentTimeZonePreference,
  type StudentDeviceLearningState,
} from "@/lib/dashboard/learningTracker";
import {
  buildDashboardNotifications,
  buildMikaRecommendations,
  buildMonthlyActivity,
  buildRecentActivityTimeline,
  buildSubjectAnalytics,
  resolveContinueLearningTarget,
} from "@/lib/dashboard/analytics";
import {
  saveStudentLearningPreferences,
  type StudentProfile,
} from "@/lib/db/students";
import { buildUnifiedLearningProfile } from "@/lib/intelligence/unifiedProfile";
import {
  buildSmartRevisionPlan,
  type VerifiedRecurringConceptSignal,
} from "@/lib/intelligence/revisionPlanner";
import type { TeacherMemorySnapshot } from "@/lib/teaching/teacherMemorySchemas";
import { buildPersonalisedLearningPath } from "@/lib/intelligence/learningPath";
import { evaluateLearningGoals } from "@/lib/intelligence/goalsEngine";
import {
  buildCoachFactSheet,
  buildDeterministicStudyBlocksAndWeek,
} from "@/lib/coach/deterministicCoach";
import {
  flushPendingLearningEvents,
  syncLearningEventToCloud,
} from "@/lib/dashboard/cloudSyncClient";
import type {
  CloudSyncStatus,
  LearningGoalType,
  StudentLearningEvent,
  StudentLearningGoalRecord,
} from "@/lib/intelligence/learningEvents";
import { DEFAULT_STUDENT_TIMEZONE } from "@/lib/time/studentCalendar";
import { WelcomeCommandHero } from "./WelcomeCommandHero";
import { TodayCommandHub } from "./TodayCommandHub";
import { KnowledgeIntelligenceCard } from "./KnowledgeIntelligenceCard";
import { SubjectPerformanceGrid } from "./SubjectPerformanceGrid";
import { CurriculumExplorerSection } from "./CurriculumExplorerSection";
import { SmartRevisionPlannerSection } from "./SmartRevisionPlannerSection";
import { GoalsAndProgressSection } from "./GoalsAndProgressSection";
import { ProfileSettingsPanel } from "./ProfileSettingsPanel";

export type DashboardSectionId =
  | "today"
  | "syllabus"
  | "revision"
  | "goals"
  | "profile";

const NAV_ITEMS: Array<{
  id: DashboardSectionId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "today", label: "Today", icon: LayoutDashboard },
  { id: "syllabus", label: "Path & Syllabus", icon: BookOpen },
  { id: "revision", label: "Revision Planner", icon: Brain },
  { id: "goals", label: "Goals & Progress", icon: Target },
  { id: "profile", label: "Profile & Settings", icon: Settings },
];

const EMPTY_DEVICE_STATE: StudentDeviceLearningState = {
  lastSession: null,
  inProgressByTopic: {},
  totalStudySeconds: 0,
  studySecondsByDay: {},
  studySecondsBySubject: {},
  dailyGoalTopics: 1,
  dailyRevisionCap: 4,
  timeZone: DEFAULT_STUDENT_TIMEZONE,
  localGoals: [],
  pendingSyncEvents: [],
  dismissedNotificationIds: [],
  mistakeBank: [],
  reviewLogs: {},
  strategyStats: {},
  confidenceCalibration: {
    confidentCorrect: 0,
    confidentWrong: 0,
    unsureCorrect: 0,
    unsureWrong: 0,
    somewhatCorrect: 0,
    somewhatWrong: 0,
  },
};

interface DashboardCommandCenterProps {
  initialData: DashboardServerPayload;
}

export function DashboardCommandCenter({
  initialData,
}: DashboardCommandCenterProps) {
  const [activeSection, setActiveSection] =
    useState<DashboardSectionId>("today");
  const [profile, setProfile] = useState<StudentProfile | null>(
    initialData.profile
  );
  const [deviceState, setDeviceState] =
    useState<StudentDeviceLearningState>(EMPTY_DEVICE_STATE);
  const [cloudEvents] = useState<StudentLearningEvent[]>(
    initialData.learningEvents ?? []
  );
  const [cloudGoals, setCloudGoals] = useState<StudentLearningGoalRecord[]>(
    initialData.learningGoals ?? []
  );
  const [teacherMemory, setTeacherMemory] = useState<TeacherMemorySnapshot | null>(
    initialData.teacherMemorySnapshot ?? null
  );
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>(
    initialData.cloudSyncStatus ?? "local_only"
  );
  const [showNotifications, setShowNotifications] = useState(false);
  const [hasHydratedDeviceState, setHasHydratedDeviceState] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDeviceState(readDeviceLearningState(initialData.user.id));
      setHasHydratedDeviceState(true);
      const sectionParam = new URLSearchParams(window.location.search).get(
        "section"
      );
      if (
        sectionParam === "today" ||
        sectionParam === "syllabus" ||
        sectionParam === "revision" ||
        sectionParam === "goals" ||
        sectionParam === "profile"
      ) {
        setActiveSection(sectionParam);
      }
    }, 0);

    // Gate cloud sync flush strictly behind active migrated cloud tables so
    // pre-migration local_only sessions never fire premature POST requests
    // and pending local events stay preserved until migration is applied.
    if (initialData.cloudSyncStatus === "synced") {
      void flushPendingLearningEvents(initialData.user.id).then((res) => {
        if (res.syncedCount > 0) {
          setCloudSyncStatus("synced");
          setDeviceState(readDeviceLearningState(initialData.user.id));
        }
      });
    }

    return () => window.clearTimeout(timer);
  }, [initialData.user.id, initialData.cloudSyncStatus]);

  // Stable reference timestamp anchored to SSR render instant so server HTML
  // and initial client hydration always agree byte-for-byte across timezones.
  const referenceDate = useMemo(
    () =>
      initialData.serverRenderedAtIso
        ? new Date(initialData.serverRenderedAtIso)
        : new Date("2026-12-21T06:00:00Z"),
    [initialData.serverRenderedAtIso]
  );

  const enrolledClassNumber =
    profile?.class_number ?? initialData.enrolledClassNumber;
  const boardLabel = (
    profile?.board ||
    initialData.boardSlug ||
    "CBSE"
  ).toUpperCase();
  const boardSlug = (
    profile?.board ||
    initialData.boardSlug ||
    "cbse"
  ).toLowerCase();
  const activeTimeZone =
    (hasHydratedDeviceState ? deviceState.timeZone : undefined) ||
    profile?.timezone ||
    initialData.studentTimeZone ||
    DEFAULT_STUDENT_TIMEZONE;
  const activeRevisionCap =
    (hasHydratedDeviceState ? deviceState.dailyRevisionCap : undefined) ||
    profile?.daily_revision_cap ||
    initialData.dailyRevisionCap ||
    4;
  const teachingLanguage = profile?.teaching_language ?? "English";

  const displayName = useMemo(() => {
    const first = profile?.first_name?.trim() ?? "";
    const last = profile?.last_name?.trim() ?? "";
    const joined = `${first} ${last}`.trim();
    if (joined) return joined;
    if (initialData.user.fullName?.trim()) return initialData.user.fullName.trim();
    return initialData.user.email.split("@")[0] || "Student";
  }, [profile, initialData.user]);

  const firstName = useMemo(() => {
    return (
      profile?.first_name?.trim() ||
      displayName.split(/\s+/)[0] ||
      "Student"
    );
  }, [profile, displayName]);

  const initials = useMemo(() => {
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  }, [displayName]);

  const progress = initialData.progress;

  const mergedGoals = useMemo(() => {
    const map = new Map<string, StudentLearningGoalRecord>();
    for (const g of deviceState.localGoals ?? []) map.set(g.id, g);
    for (const g of cloudGoals) map.set(g.id, g);
    return Array.from(map.values());
  }, [deviceState.localGoals, cloudGoals]);

  const {
    subjectsPerformance,
    completedChaptersCount,
    totalTopicsCount,
    completedTopicsCount,
  } = useMemo(
    () =>
      buildSubjectAnalytics({
        classNumber: enrolledClassNumber,
        boardSlug,
        subjects: initialData.subjects,
        progress,
        inProgressByTopic: deviceState.inProgressByTopic,
      }),
    [
      enrolledClassNumber,
      boardSlug,
      initialData.subjects,
      progress,
      deviceState.inProgressByTopic,
    ]
  );

  // Authoritative Wave 4 Unified Learning Profile (wraps Wave 2 Knowledge Profile + Progress Intelligence)
  const unifiedProfile = useMemo(
    () =>
      buildUnifiedLearningProfile({
        studentId: initialData.user.id,
        firstName,
        boardSlug,
        classNumber: enrolledClassNumber,
        academicSession: initialData.academicSession,
        teachingLanguage,
        timeZone: activeTimeZone,
        dailyRevisionCap: activeRevisionCap,
        subjects: initialData.subjects,
        progress,
        deviceState,
        learningEvents: cloudEvents,
        referenceDate,
      }),
    [
      initialData.user.id,
      firstName,
      boardSlug,
      enrolledClassNumber,
      initialData.academicSession,
      teachingLanguage,
      activeTimeZone,
      activeRevisionCap,
      initialData.subjects,
      progress,
      deviceState,
      cloudEvents,
      referenceDate,
    ]
  );

  const verifiedRecurringConcepts = useMemo<VerifiedRecurringConceptSignal[]>(() => {
    if (!teacherMemory?.available) return [];
    return teacherMemory.observedFacts
      .filter(
        (fact) =>
          fact.kind === "recurring_misconception" ||
          fact.kind === "revision_due_trap" ||
          fact.kind === "verified_prerequisite_gap" ||
          fact.unresolvedMissCount >= 2
      )
      .map((fact) => ({
        conceptKey: fact.conceptKey,
        verifiedRecurrenceCount: Math.max(
          fact.kind === "recurring_misconception" || fact.kind === "revision_due_trap"
            ? 2
            : 1,
          fact.unresolvedMissCount
        ),
        misconceptionId: fact.id,
      }));
  }, [teacherMemory]);

  const revisionPlan = useMemo(
    () =>
      buildSmartRevisionPlan({
        progress,
        subjects: initialData.subjects,
        classNumber: enrolledClassNumber,
        boardSlug,
        reviewLogs: deviceState.reviewLogs,
        learningEvents: cloudEvents,
        activeGoals: mergedGoals,
        verifiedRecurringConcepts,
        dailyCap: activeRevisionCap,
        timeZone: activeTimeZone,
        referenceDate,
      }),
    [
      progress,
      initialData.subjects,
      enrolledClassNumber,
      boardSlug,
      deviceState.reviewLogs,
      cloudEvents,
      mergedGoals,
      verifiedRecurringConcepts,
      activeRevisionCap,
      activeTimeZone,
      referenceDate,
    ]
  );

  const continueTarget = useMemo(
    () =>
      resolveContinueLearningTarget({
        classNumber: enrolledClassNumber,
        boardSlug,
        subjects: initialData.subjects,
        progress,
        deviceState,
      }),
    [
      enrolledClassNumber,
      boardSlug,
      initialData.subjects,
      progress,
      deviceState,
    ]
  );

  const learningPath = useMemo(
    () =>
      buildPersonalisedLearningPath({
        profile: unifiedProfile,
        revisionPlan,
        subjects: initialData.subjects,
        subjectsPerformance,
        continueTarget,
        activeGoals: mergedGoals,
      }),
    [
      unifiedProfile,
      revisionPlan,
      initialData.subjects,
      subjectsPerformance,
      continueTarget,
      mergedGoals,
    ]
  );

  const goalsOverview = useMemo(
    () =>
      evaluateLearningGoals({
        profile: unifiedProfile,
        progress,
        learningEvents: cloudEvents,
        savedGoals: mergedGoals,
        dailyGoalTopics: deviceState.dailyGoalTopics,
        referenceDate,
      }),
    [
      unifiedProfile,
      progress,
      cloudEvents,
      mergedGoals,
      deviceState.dailyGoalTopics,
      referenceDate,
    ]
  );

  const coachFactSheet = useMemo(
    () =>
      buildCoachFactSheet({
        profile: unifiedProfile,
        revisionPlan,
        learningPath,
        goalsOverview,
        referenceDate,
      }),
    [unifiedProfile, revisionPlan, learningPath, goalsOverview, referenceDate]
  );

  const { todayBlocks, weeklyPlan } = useMemo(
    () =>
      buildDeterministicStudyBlocksAndWeek({
        factSheet: coachFactSheet,
        revisionPlan,
        learningPath,
      }),
    [coachFactSheet, revisionPlan, learningPath]
  );

  const monthlyActivity = useMemo(
    () => buildMonthlyActivity(progress, referenceDate, activeTimeZone),
    [progress, referenceDate, activeTimeZone]
  );

  const streakDays = unifiedProfile.intelligence.consistency.currentStreakDays;
  const bestStreakDays = unifiedProfile.intelligence.consistency.bestStreakDays;

  const achievements = useMemo(
    () =>
      computeAchievements(progress, streakDays, {
        bestStreakDays,
        completedChaptersCount,
      }),
    [progress, streakDays, bestStreakDays, completedChaptersCount]
  );

  const legacyRecommendations = useMemo(
    () =>
      buildMikaRecommendations({
        classNumber: enrolledClassNumber,
        boardSlug,
        progress,
        subjectsPerformance,
        continueTarget,
      }),
    [
      enrolledClassNumber,
      boardSlug,
      progress,
      subjectsPerformance,
      continueTarget,
    ]
  );

  const notifications = useMemo(
    () =>
      buildDashboardNotifications({
        progress,
        achievements,
        recommendations: legacyRecommendations,
        academicSession: initialData.academicSession,
        classNumber: enrolledClassNumber,
        dailyCompletedCount: goalsOverview.dailyGoal.currentValue,
        dailyGoalTopics: goalsOverview.dailyGoal.targetValue,
      }).filter((n) => !deviceState.dismissedNotificationIds.includes(n.id)),
    [
      progress,
      achievements,
      legacyRecommendations,
      initialData.academicSession,
      enrolledClassNumber,
      goalsOverview.dailyGoal.currentValue,
      goalsOverview.dailyGoal.targetValue,
      deviceState.dismissedNotificationIds,
    ]
  );

  const recentTimeline = useMemo(
    () =>
      buildRecentActivityTimeline({
        progress,
        achievements,
        deviceState,
        boardSlug,
      }),
    [progress, achievements, deviceState, boardSlug]
  );

  const overallProgressPct =
    totalTopicsCount > 0
      ? Math.round((completedTopicsCount / totalTopicsCount) * 100)
      : 0;

  function handleDismissNotification(id: string) {
    dismissDashboardNotification(initialData.user.id, id);
    setDeviceState(readDeviceLearningState(initialData.user.id));
  }

  function handleUpdateDailyGoal(n: number) {
    saveDailyGoalTopics(initialData.user.id, n);
    setDeviceState(readDeviceLearningState(initialData.user.id));
  }

  function handleUpdateRevisionCap(cap: number) {
    saveDailyRevisionCap(initialData.user.id, cap);
    setDeviceState(readDeviceLearningState(initialData.user.id));
    setProfile((prev) => (prev ? { ...prev, daily_revision_cap: cap } : prev));
    if (cloudSyncStatus === "synced") {
      void saveStudentLearningPreferences({ daily_revision_cap: cap });
    }
  }

  function handleUpdateTimeZone(tz: string) {
    saveStudentTimeZonePreference(initialData.user.id, tz);
    setDeviceState(readDeviceLearningState(initialData.user.id));
    setProfile((prev) => (prev ? { ...prev, timezone: tz } : prev));
    if (cloudSyncStatus === "synced") {
      void saveStudentLearningPreferences({ timezone: tz });
    }
  }

  function handleResolveMistake(mistakeId: string) {
    const target = deviceState.mistakeBank.find((m) => m.id === mistakeId);
    resolveSavedMistake(initialData.user.id, mistakeId);
    setDeviceState(readDeviceLearningState(initialData.user.id));
    if (target) {
      const resolvedEvent = {
        concept_key: `${target.classNumber}:${target.subjectSlug.toLowerCase()}:${target.chapterSlug.toLowerCase()}:${target.topicSlug.toLowerCase()}`,
        class_number: target.classNumber,
        subject_slug: target.subjectSlug,
        chapter_slug: target.chapterSlug,
        topic_slug: target.topicSlug,
        event_type: "mistake_resolved" as const,
        occurred_at: new Date().toISOString(),
      };
      if (cloudSyncStatus === "synced") {
        void syncLearningEventToCloud(initialData.user.id, resolvedEvent);
      } else {
        enqueuePendingSyncEvent(initialData.user.id, {
          ...resolvedEvent,
          client_event_id: `mistake_resolved-${target.id}`,
        });
        setDeviceState(readDeviceLearningState(initialData.user.id));
      }
    }
  }

  async function handleCreateGoal(payload: {
    goal_type: LearningGoalType;
    title: string;
    target_value: number;
    class_number?: number | null;
    subject_slug?: string | null;
    chapter_slug?: string | null;
    milestone_rule_key?: string | null;
    target_date?: string | null;
  }) {
    const localFallbackGoal: StudentLearningGoalRecord = {
      id: `local-goal-${Date.now()}`,
      goal_type: payload.goal_type,
      title: payload.title,
      target_value: payload.target_value,
      class_number: payload.class_number ?? enrolledClassNumber,
      subject_slug: payload.subject_slug ?? null,
      chapter_slug: payload.chapter_slug ?? null,
      milestone_rule_key: payload.milestone_rule_key ?? null,
      target_date: payload.target_date ?? null,
      status: "active",
      created_at: new Date().toISOString(),
    };

    try {
      const res = await fetch("/api/learning/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 201) {
        const json = (await res.json()) as { goal?: StudentLearningGoalRecord };
        if (json.goal) {
          setCloudGoals((prev) => [json.goal!, ...prev]);
          setCloudSyncStatus("synced");
          return;
        }
      }
    } catch {
      // Fallback seamlessly to local goal storage
    }

    const updatedLocal = [localFallbackGoal, ...(deviceState.localGoals ?? [])];
    saveLocalLearningGoals(initialData.user.id, updatedLocal);
    setDeviceState(readDeviceLearningState(initialData.user.id));
  }

  async function handleDeleteGoal(goal: StudentLearningGoalRecord) {
    if (!goal.id.startsWith("local-goal-")) {
      try {
        await fetch(`/api/learning/goals?id=${encodeURIComponent(goal.id)}`, {
          method: "DELETE",
        });
      } catch {
        // continue removing optimistically
      }
      setCloudGoals((prev) => prev.filter((g) => g.id !== goal.id));
    }
    const nextLocal = (deviceState.localGoals ?? []).filter(
      (g) => g.id !== goal.id
    );
    saveLocalLearningGoals(initialData.user.id, nextLocal);
    setDeviceState(readDeviceLearningState(initialData.user.id));
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#050b18] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#050b18]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-sky-600 text-sm font-black text-slate-950">
              M
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">
                Mika AI
              </span>
              <span className="hidden text-xs text-slate-400 sm:inline">
                {" "}
                • Student Success Companion
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href={`/boards/${boardSlug}/classes/${enrolledClassNumber}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40 hover:text-white"
            >
              <Compass className="h-3.5 w-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Class {enrolledClassNumber} View</span>
              <span className="sm:hidden">Syllabus</span>
            </Link>
            <Link
              href="/showcase"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Classroom Showcase</span>
              <span className="sm:hidden">Demo</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        {/* Desktop 5-Hub Sidebar Navigation */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-20 space-y-1.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Learning Companion
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              const badgeCount =
                item.id === "revision" && revisionPlan.dailyQueue.length > 0
                  ? revisionPlan.dailyQueue.length
                  : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? "border border-cyan-400/30 bg-cyan-500/15 text-cyan-200 shadow-sm"
                      : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${active ? "text-cyan-300" : "text-slate-400"}`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {badgeCount !== null && (
                    <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="mt-3 border-t border-slate-800 pt-3">
              <Link
                href="/boards"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800/60 hover:text-white"
              >
                <Compass className="h-4 w-4" />
                <span>Browse All Boards</span>
              </Link>
            </div>
          </div>
        </aside>

        {/* Mobile / Tablet 5-Hub Navigation */}
        <nav
          aria-label="Dashboard sections"
          className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-cyan-500 text-slate-950"
                    : "border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 space-y-6">
          <WelcomeCommandHero
            displayName={displayName}
            initials={initials}
            boardLabel={boardLabel}
            classNumber={enrolledClassNumber}
            academicSession={initialData.academicSession}
            streakDays={streakDays}
            totalStudySeconds={unifiedProfile.intelligence.studyTime.totalSeconds}
            overallProgressPct={overallProgressPct}
            completedTopicsCount={completedTopicsCount}
            totalTopicsCount={totalTopicsCount}
            masteredTopicsCount={unifiedProfile.knowledge.countsByState.mastered}
            dailyCompletedCount={goalsOverview.dailyGoal.currentValue}
            dailyGoalTopics={goalsOverview.dailyGoal.targetValue}
            timeZone={activeTimeZone}
            referenceDateIso={initialData.serverRenderedAtIso}
            cloudSyncStatus={cloudSyncStatus}
            continueTarget={continueTarget}
            notifications={notifications}
            onDismissNotification={handleDismissNotification}
            showNotifications={showNotifications}
            onToggleNotifications={() => setShowNotifications((s) => !s)}
            onSelectSection={(sec) => setActiveSection(sec)}
          />

          {activeSection === "today" && (
            <TodayCommandHub
              teachingLanguage={teachingLanguage}
              profile={unifiedProfile}
              revisionPlan={revisionPlan}
              learningPath={learningPath}
              goalsOverview={goalsOverview}
              coachFactSheet={coachFactSheet}
              todayBlocks={todayBlocks}
              weeklyPlan={weeklyPlan}
              recentTimeline={recentTimeline}
              onNavigateHub={(hub) => setActiveSection(hub)}
            />
          )}

          {activeSection === "syllabus" && (
            <div className="space-y-6">
              <KnowledgeIntelligenceCard
                profile={unifiedProfile.knowledge}
                onOpenPractice={() => setActiveSection("revision")}
              />
              <CurriculumExplorerSection
                boardSlug={boardSlug}
                initialClassNumber={enrolledClassNumber}
                initialSubjects={initialData.subjects}
                availableClassNumbers={initialData.availableClassNumbers}
                progress={progress}
                inProgressByTopic={deviceState.inProgressByTopic}
                reviewLogs={deviceState.reviewLogs}
                mistakeBank={deviceState.mistakeBank}
              />
              <SubjectPerformanceGrid
                classNumber={enrolledClassNumber}
                subjects={subjectsPerformance}
                onOpenCurriculum={() => setActiveSection("syllabus")}
              />
            </div>
          )}

          {activeSection === "revision" && (
            <SmartRevisionPlannerSection
              revisionPlan={revisionPlan}
              revisionEffectiveness={
                unifiedProfile.intelligence.revisionEffectiveness
              }
              mistakeBank={deviceState.mistakeBank}
              onResolveMistake={handleResolveMistake}
            />
          )}

          {activeSection === "goals" && (
            <GoalsAndProgressSection
              classNumber={enrolledClassNumber}
              subjects={initialData.subjects}
              profile={unifiedProfile}
              goalsOverview={goalsOverview}
              calendarDays={monthlyActivity.calendarDays}
              onCreateGoal={handleCreateGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          )}

          {activeSection === "profile" && (
            <ProfileSettingsPanel
              email={initialData.user.email}
              academicSession={initialData.academicSession}
              profile={profile}
              availableClassNumbers={initialData.availableClassNumbers}
              dailyGoalTopics={deviceState.dailyGoalTopics}
              dailyRevisionCap={activeRevisionCap}
              timeZone={activeTimeZone}
              cloudSyncStatus={cloudSyncStatus}
              teacherMemory={teacherMemory}
              onTeacherMemoryUpdated={setTeacherMemory}
              onUpdateDailyGoal={handleUpdateDailyGoal}
              onUpdateRevisionCap={handleUpdateRevisionCap}
              onUpdateTimeZone={handleUpdateTimeZone}
              onProfileSaved={(updated) => setProfile(updated)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
