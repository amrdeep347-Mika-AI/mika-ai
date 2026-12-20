"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Compass,
  GraduationCap,
  LayoutDashboard,
  Play,
  Settings,
  Sparkles,
} from "lucide-react";
import {
  computeAchievements,
  computeBestLearningStreak,
  computeLearningStreak,
} from "@/lib/db/progress";
import { getLevel } from "@/lib/level";
import type { DashboardServerPayload } from "@/lib/dashboard/serverData";
import {
  dismissDashboardNotification,
  readDeviceLearningState,
  resolveSavedMistake,
  saveDailyGoalTopics,
  type StudentDeviceLearningState,
} from "@/lib/dashboard/learningTracker";
import { buildSpacedRevisionQueue } from "@/lib/dashboard/spacedRepetition";
import {
  buildDashboardNotifications,
  buildMikaRecommendations,
  buildMonthlyActivity,
  buildRecentActivityTimeline,
  buildSubjectAnalytics,
  buildWeeklyActivity,
  resolveContinueLearningTarget,
} from "@/lib/dashboard/analytics";
import type { StudentProfile } from "@/lib/db/students";
import { buildStudentKnowledgeProfile } from "@/lib/intelligence/knowledgeProfile";
import { buildNextBestLearningActivities } from "@/lib/intelligence/nextBestActivity";
import { WelcomeCommandHero } from "./WelcomeCommandHero";
import { ContinueAndRecommendations } from "./ContinueAndRecommendations";
import { KnowledgeIntelligenceCard } from "./KnowledgeIntelligenceCard";
import { LearningAnalyticsSection } from "./LearningAnalyticsSection";
import { SubjectPerformanceGrid } from "./SubjectPerformanceGrid";
import { CurriculumExplorerSection } from "./CurriculumExplorerSection";
import { PracticeAndTestsSection } from "./PracticeAndTestsSection";
import { AchievementsSection } from "./AchievementsSection";
import { RecentActivityFeed } from "./RecentActivityFeed";
import { ProfileSettingsPanel } from "./ProfileSettingsPanel";

export type DashboardSectionId =
  | "overview"
  | "learning"
  | "curriculum"
  | "subjects"
  | "practice"
  | "achievements"
  | "analytics"
  | "profile";

const NAV_ITEMS: Array<{
  id: DashboardSectionId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "learning", label: "My Learning", icon: Play },
  { id: "curriculum", label: "My Curriculum", icon: BookOpen },
  { id: "subjects", label: "Subjects", icon: GraduationCap },
  { id: "practice", label: "Practice & Tests", icon: ClipboardCheck },
  { id: "achievements", label: "Achievements", icon: Award },
  { id: "analytics", label: "Learning Analytics", icon: BarChart3 },
  { id: "profile", label: "Profile & Settings", icon: Settings },
];

const EMPTY_DEVICE_STATE: StudentDeviceLearningState = {
  lastSession: null,
  inProgressByTopic: {},
  totalStudySeconds: 0,
  dailyGoalTopics: 1,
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

export function DashboardCommandCenter({ initialData }: DashboardCommandCenterProps) {
  const [activeSection, setActiveSection] =
    useState<DashboardSectionId>("overview");
  const [profile, setProfile] = useState<StudentProfile | null>(
    initialData.profile
  );
  const [deviceState, setDeviceState] =
    useState<StudentDeviceLearningState>(EMPTY_DEVICE_STATE);
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDeviceState(readDeviceLearningState(initialData.user.id));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialData.user.id]);

  const enrolledClassNumber =
    profile?.class_number ?? initialData.enrolledClassNumber;
  const boardLabel = (profile?.board || initialData.boardSlug || "CBSE").toUpperCase();
  const boardSlug = (profile?.board || initialData.boardSlug || "cbse").toLowerCase();

  const displayName = useMemo(() => {
    const first = profile?.first_name?.trim() ?? "";
    const last = profile?.last_name?.trim() ?? "";
    const joined = `${first} ${last}`.trim();
    if (joined) return joined;
    if (initialData.user.fullName?.trim()) return initialData.user.fullName.trim();
    return initialData.user.email.split("@")[0] || "Student";
  }, [profile, initialData.user]);

  const initials = useMemo(() => {
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  }, [displayName]);

  const progress = initialData.progress;

  const totalXp = useMemo(
    () => progress.reduce((sum, r) => sum + Number(r.xp || 0), 0),
    [progress]
  );
  const totalCoins = useMemo(
    () => progress.reduce((sum, r) => sum + Number(r.coins || 0), 0),
    [progress]
  );

  const streakDays = useMemo(() => computeLearningStreak(progress), [progress]);
  const bestStreakDays = useMemo(
    () => computeBestLearningStreak(progress),
    [progress]
  );

  const levelInfo = useMemo(() => getLevel(totalXp), [totalXp]);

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

  const achievements = useMemo(
    () =>
      computeAchievements(progress, streakDays, {
        bestStreakDays,
        completedChaptersCount,
      }),
    [progress, streakDays, bestStreakDays, completedChaptersCount]
  );

  const weeklyActivity = useMemo(() => buildWeeklyActivity(progress), [progress]);
  const monthlyActivity = useMemo(
    () => buildMonthlyActivity(progress),
    [progress]
  );

  const spacedRevisionQueue = useMemo(
    () =>
      buildSpacedRevisionQueue({
        progress,
        subjects: initialData.subjects,
        classNumber: enrolledClassNumber,
        boardSlug,
        reviewLogs: deviceState.reviewLogs,
      }),
    [
      progress,
      initialData.subjects,
      enrolledClassNumber,
      boardSlug,
      deviceState.reviewLogs,
    ]
  );

  const dueRevisionCount = useMemo(
    () => spacedRevisionQueue.filter((item) => item.reviewState.status === "due").length,
    [spacedRevisionQueue]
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

  const knowledgeProfile = useMemo(
    () =>
      buildStudentKnowledgeProfile({
        classNumber: enrolledClassNumber,
        boardSlug,
        subjects: initialData.subjects,
        progress,
        deviceState,
      }),
    [enrolledClassNumber, boardSlug, initialData.subjects, progress, deviceState]
  );

  const nextBestActivities = useMemo(
    () =>
      buildNextBestLearningActivities({
        profile: knowledgeProfile,
        subjectsPerformance,
        continueTarget,
      }),
    [knowledgeProfile, subjectsPerformance, continueTarget]
  );

  const recommendations = useMemo(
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

  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyCompletedCount = useMemo(
    () =>
      progress.filter((r) => (r.completed_at ?? "").slice(0, 10) === todayKey)
        .length,
    [progress, todayKey]
  );

  const notifications = useMemo(
    () =>
      buildDashboardNotifications({
        progress,
        achievements,
        recommendations,
        academicSession: initialData.academicSession,
        classNumber: enrolledClassNumber,
        dailyCompletedCount,
        dailyGoalTopics: deviceState.dailyGoalTopics,
      }).filter((n) => !deviceState.dismissedNotificationIds.includes(n.id)),
    [
      progress,
      achievements,
      recommendations,
      initialData.academicSession,
      enrolledClassNumber,
      dailyCompletedCount,
      deviceState.dailyGoalTopics,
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

  const quizRows = useMemo(
    () => progress.filter((r) => r.total_questions > 0),
    [progress]
  );
  const averageQuizAccuracy = useMemo(() => {
    if (quizRows.length === 0) return null;
    const sum = quizRows.reduce(
      (acc, r) => acc + (Number(r.score || 0) / Number(r.total_questions)) * 100,
      0
    );
    return Math.round(sum / quizRows.length);
  }, [quizRows]);

  const bestQuizPct = useMemo(() => {
    if (quizRows.length === 0) return null;
    return Math.max(
      ...quizRows.map((r) =>
        Math.round((Number(r.score || 0) / Number(r.total_questions)) * 100)
      )
    );
  }, [quizRows]);

  const uniqueTopicsStudied = useMemo(() => {
    const keys = new Set(
      progress.map((r) => (r.topic_id || r.lesson_title || r.id).toLowerCase())
    );
    return keys.size;
  }, [progress]);

  const inProgressTopicsCount = useMemo(
    () => Object.keys(deviceState.inProgressByTopic).length,
    [deviceState.inProgressByTopic]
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

  function handleResolveMistake(mistakeId: string) {
    resolveSavedMistake(initialData.user.id, mistakeId);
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
                • Learning Command Center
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
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-20 space-y-1.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Command Menu
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? "border border-cyan-400/30 bg-cyan-500/15 text-cyan-200 shadow-sm"
                      : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-cyan-300" : "text-slate-400"}`}
                  />
                  <span>{item.label}</span>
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

        {/* Mobile / Tablet Section Navigation */}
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

        {/* Main Command Content */}
        <main className="min-w-0 flex-1 space-y-6">
          <WelcomeCommandHero
            displayName={displayName}
            initials={initials}
            boardLabel={boardLabel}
            classNumber={enrolledClassNumber}
            academicSession={initialData.academicSession}
            streakDays={streakDays}
            totalStudySeconds={deviceState.totalStudySeconds}
            overallProgressPct={overallProgressPct}
            completedTopicsCount={completedTopicsCount}
            totalTopicsCount={totalTopicsCount}
            dailyCompletedCount={dailyCompletedCount}
            dailyGoalTopics={deviceState.dailyGoalTopics}
            levelTitle={levelInfo.title}
            levelNumber={levelInfo.level}
            continueTarget={continueTarget}
            notifications={notifications}
            onDismissNotification={handleDismissNotification}
            showNotifications={showNotifications}
            onToggleNotifications={() => setShowNotifications((s) => !s)}
            onSelectSection={(sec) => setActiveSection(sec)}
          />

          {activeSection === "overview" && (
            <>
              {(dueRevisionCount > 0 || deviceState.mistakeBank.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/10 via-slate-900/90 to-cyan-500/10 px-5 py-3.5">
                  <div className="text-xs">
                    <p className="font-bold text-amber-200">
                      Smart Revision Ready:{" "}
                      {dueRevisionCount > 0
                        ? `${dueRevisionCount} topic${dueRevisionCount === 1 ? "" : "s"} due for spaced review`
                        : ""}
                      {dueRevisionCount > 0 && deviceState.mistakeBank.length > 0
                        ? " • "
                        : ""}
                      {deviceState.mistakeBank.length > 0
                        ? `${deviceState.mistakeBank.length} saved mistake${deviceState.mistakeBank.length === 1 ? "" : "s"} to master`
                        : ""}
                    </p>
                    <p className="mt-0.5 text-slate-400">
                      Quick retrieval practice locks concepts into long-term exam memory.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection("practice")}
                    className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                  >
                    Open Revision Center →
                  </button>
                </div>
              )}
              <ContinueAndRecommendations
                continueTarget={continueTarget}
                recommendations={recommendations}
                nextBestActivities={nextBestActivities}
                onExploreCurriculum={() => setActiveSection("curriculum")}
                onOpenPracticeCenter={() => setActiveSection("practice")}
              />
              <KnowledgeIntelligenceCard
                profile={knowledgeProfile}
                onOpenPractice={() => setActiveSection("practice")}
              />
              <LearningAnalyticsSection
                totalLessonsCompleted={progress.length}
                uniqueTopicsStudied={uniqueTopicsStudied}
                inProgressTopicsCount={inProgressTopicsCount}
                totalQuizAttempts={quizRows.length}
                averageQuizAccuracy={averageQuizAccuracy}
                streakDays={streakDays}
                bestStreakDays={bestStreakDays}
                totalStudySeconds={deviceState.totalStudySeconds}
                totalXp={totalXp}
                totalCoins={totalCoins}
                levelNumber={levelInfo.level}
                levelTitle={levelInfo.title}
                nextLevelXp={levelInfo.nextLevelXP}
                weeklyActivity={weeklyActivity}
                monthlyWeeklyBuckets={monthlyActivity.weeklyBuckets}
              />
              <SubjectPerformanceGrid
                classNumber={enrolledClassNumber}
                subjects={subjectsPerformance}
                onOpenCurriculum={() => setActiveSection("curriculum")}
              />
              <RecentActivityFeed items={recentTimeline} maxItems={6} />
            </>
          )}

          {activeSection === "learning" && (
            <div className="space-y-6">
              <ContinueAndRecommendations
                continueTarget={continueTarget}
                recommendations={recommendations}
                nextBestActivities={nextBestActivities}
                onExploreCurriculum={() => setActiveSection("curriculum")}
                onOpenPracticeCenter={() => setActiveSection("practice")}
              />
              <KnowledgeIntelligenceCard
                profile={knowledgeProfile}
                onOpenPractice={() => setActiveSection("practice")}
              />
              <RecentActivityFeed items={recentTimeline} maxItems={12} />
            </div>
          )}

          {activeSection === "curriculum" && (
            <CurriculumExplorerSection
              boardSlug={boardSlug}
              initialClassNumber={enrolledClassNumber}
              initialSubjects={initialData.subjects}
              availableClassNumbers={initialData.availableClassNumbers}
              progress={progress}
              inProgressByTopic={deviceState.inProgressByTopic}
              reviewLogs={deviceState.reviewLogs}
            />
          )}

          {activeSection === "subjects" && (
            <SubjectPerformanceGrid
              classNumber={enrolledClassNumber}
              subjects={subjectsPerformance}
              onOpenCurriculum={() => setActiveSection("curriculum")}
            />
          )}

          {activeSection === "practice" && (
            <PracticeAndTestsSection
              boardSlug={boardSlug}
              classNumber={enrolledClassNumber}
              subjects={initialData.subjects}
              subjectPerformance={subjectsPerformance}
              progress={progress}
              spacedRevisionQueue={spacedRevisionQueue}
              mistakeBank={deviceState.mistakeBank}
              onResolveMistake={handleResolveMistake}
            />
          )}

          {activeSection === "achievements" && (
            <AchievementsSection
              achievements={achievements}
              calendarDays={monthlyActivity.calendarDays}
              streakDays={streakDays}
              bestStreakDays={bestStreakDays}
              bestQuizPct={bestQuizPct}
              totalXp={totalXp}
            />
          )}

          {activeSection === "analytics" && (
            <div className="space-y-6">
              <KnowledgeIntelligenceCard
                profile={knowledgeProfile}
                onOpenPractice={() => setActiveSection("practice")}
              />
              <LearningAnalyticsSection
                totalLessonsCompleted={progress.length}
                uniqueTopicsStudied={uniqueTopicsStudied}
                inProgressTopicsCount={inProgressTopicsCount}
                totalQuizAttempts={quizRows.length}
                averageQuizAccuracy={averageQuizAccuracy}
                streakDays={streakDays}
                bestStreakDays={bestStreakDays}
                totalStudySeconds={deviceState.totalStudySeconds}
                totalXp={totalXp}
                totalCoins={totalCoins}
                levelNumber={levelInfo.level}
                levelTitle={levelInfo.title}
                nextLevelXp={levelInfo.nextLevelXP}
                weeklyActivity={weeklyActivity}
                monthlyWeeklyBuckets={monthlyActivity.weeklyBuckets}
              />
            </div>
          )}

          {activeSection === "profile" && (
            <ProfileSettingsPanel
              email={initialData.user.email}
              academicSession={initialData.academicSession}
              profile={profile}
              availableClassNumbers={initialData.availableClassNumbers}
              dailyGoalTopics={deviceState.dailyGoalTopics}
              onUpdateDailyGoal={handleUpdateDailyGoal}
              onProfileSaved={(updated) => setProfile(updated)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
