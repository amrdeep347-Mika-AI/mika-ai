"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Star,
  Coins,
  Target,
  LogOut,
  Trophy,
  TrendingUp,
} from "lucide-react";
import { getLevel } from "@/lib/level";
import { supabase } from "@/lib/supabase";

interface Progress {
  id: string;
  lesson_title: string;
  score: number;
  total_questions: number;
  xp: number;
  coins: number;
  completed_at: string;
}

interface StatCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  subtitle: string;
  iconBg: string;
  iconColor: string;
}

interface ProgressRowProps {
  label: string;
  value: string;
  percentage: number;
}

export default function DashboardPage() {
  const router = useRouter();

  const [progress, setProgress] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProgress();
  }, []);

  async function loadProgress() {
    try {
      const res = await fetch("/api/progress");

      if (!res.ok) {
        throw new Error("Failed to load progress");
      }

      const data = await res.json();

      setProgress(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Dashboard error:", error);
      setProgress([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    localStorage.removeItem("mika_learning_preferences");
    router.push("/login");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#061225] flex items-center justify-center text-white">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-cyan-400/20 border-t-cyan-400" />

          <p className="text-sm text-slate-300">
            Loading your dashboard...
          </p>
        </div>
      </main>
    );
  }

  /* =========================
     CALCULATIONS
  ========================= */

  const totalLessons = progress.length;

  const totalXP = progress.reduce(
    (sum, lesson) => sum + Number(lesson.xp || 0),
    0
  );

  const totalCoins = progress.reduce(
    (sum, lesson) => sum + Number(lesson.coins || 0),
    0
  );

  const averageScore =
    totalLessons === 0
      ? 0
      : Math.round(
          progress.reduce((sum, lesson) => {
            if (!lesson.total_questions) {
              return sum;
            }

            return (
              sum +
              (Number(lesson.score) /
                Number(lesson.total_questions)) *
                100
            );
          }, 0) / totalLessons
        );

  const levelInfo = getLevel(totalXP);

  const currentXP = totalXP;

  const nextLevelXP =
    levelInfo?.nextLevelXP ?? 100;

  const progressPercentage =
    nextLevelXP > 0
      ? Math.min(
          (currentXP / nextLevelXP) * 100,
          100
        )
      : 0;

  /* =========================
     PAGE
  ========================= */

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061225] text-white">

      {/* =========================
          BACKGROUND GLOW
      ========================= */}

      <div className="pointer-events-none fixed inset-0 overflow-hidden">

        <div
          className="
            absolute
            left-[10%]
            top-[5%]
            h-[400px]
            w-[400px]
            rounded-full
            bg-cyan-500/10
            blur-[120px]
          "
        />

        <div
          className="
            absolute
            right-[-80px]
            top-[25%]
            h-[400px]
            w-[400px]
            rounded-full
            bg-blue-600/10
            blur-[130px]
          "
        />

        <div
          className="
            absolute
            bottom-[-150px]
            left-[35%]
            h-[350px]
            w-[350px]
            rounded-full
            bg-indigo-600/10
            blur-[130px]
          "
        />

      </div>

      {/* =========================
          MAIN CONTAINER
      ========================= */}

      <div className="relative z-10 mx-auto max-w-7xl px-5 py-5 sm:px-7 lg:px-9">

        {/* =========================
            HEADER
        ========================= */}

        <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

          <div>

            <p className="mb-1 text-xs font-medium text-cyan-300">
              👋 Welcome back, Student
            </p>

            <h1 className="text-3xl font-black tracking-tight text-white md:text-4xl">
              Student Dashboard
            </h1>

            <p className="mt-1 text-sm text-slate-400">
              Track your learning progress with Professor Mika.
            </p>

          </div>

          {/* LOGOUT */}

          <button
            type="button"
            onClick={handleLogout}
            className="
              flex
              items-center
              justify-center
              gap-2
              rounded-xl
              border
              border-white/10
              bg-white/5
              px-4
              py-2
              text-sm
              font-semibold
              text-slate-300
              backdrop-blur-xl
              transition-all
              duration-300
              hover:border-red-400/30
              hover:bg-red-500/10
              hover:text-red-300
            "
          >
            <LogOut size={16} />
            Logout
          </button>

        </header>

        {/* =========================
            LEVEL CARD
        ========================= */}

        <section
          className="
            mb-4
            overflow-hidden
            rounded-2xl
            border
            border-white/10
            bg-[#101d39]/80
            p-4
            shadow-xl
            backdrop-blur-xl
          "
        >

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">

            {/* LEVEL */}

            <div className="flex items-center gap-3">

              <div
                className="
                  flex
                  h-12
                  w-12
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-gradient-to-br
                  from-cyan-400
                  to-blue-600
                  text-2xl
                  shadow-lg
                  shadow-cyan-500/20
                "
              >
                🌱
              </div>

              <div>

                <p className="text-xs font-medium text-slate-400">
                  Current Level
                </p>

                <h2 className="text-lg font-black text-white">
                  {levelInfo?.title ??
  "Beginner"}
                </h2>

                <p className="mt-0.5 text-xs text-slate-400">
                  Keep learning to unlock your next level!
                </p>

              </div>

            </div>

            {/* XP */}

            <div className="md:text-right">

              <p className="text-sm font-semibold text-cyan-300">
                {currentXP} / {nextLevelXP} XP
              </p>

              <p className="mt-0.5 text-[11px] text-slate-500">
                Progress to next level
              </p>

            </div>

          </div>

          {/* XP BAR */}

          <div className="mt-3">

            <div className="h-2 overflow-hidden rounded-full bg-white/10">

              <div
                className="
                  h-full
                  rounded-full
                  bg-gradient-to-r
                  from-cyan-400
                  via-blue-500
                  to-indigo-600
                  shadow-[0_0_15px_rgba(34,211,238,0.35)]
                  transition-all
                  duration-700
                "
                style={{
                  width: `${progressPercentage}%`,
                }}
              />

            </div>

          </div>

        </section>

        {/* =========================
            STAT CARDS
        ========================= */}

        <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">

          <StatCard
            icon={<BookOpen size={20} />}
            iconBg="bg-blue-400/10"
            iconColor="text-blue-300"
            title="Lessons"
            value={totalLessons}
            subtitle="Completed"
          />

          <StatCard
            icon={<Star size={20} />}
            iconBg="bg-yellow-400/10"
            iconColor="text-yellow-300"
            title="XP"
            value={totalXP}
            subtitle="Total earned"
          />

          <StatCard
            icon={<Coins size={20} />}
            iconBg="bg-orange-400/10"
            iconColor="text-orange-300"
            title="Coins"
            value={totalCoins}
            subtitle="Total collected"
          />

          <StatCard
            icon={<Target size={20} />}
            iconBg="bg-pink-400/10"
            iconColor="text-pink-300"
            title="Accuracy"
            value={`${averageScore}%`}
            subtitle="Average score"
          />

        </section>

        {/* =========================
            PROGRESS + MOTIVATION
        ========================= */}

        <section className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">

          {/* LEARNING PROGRESS */}

          <div
            className="
              rounded-2xl
              border
              border-white/10
              bg-[#101d39]/80
              p-4
              shadow-lg
              backdrop-blur-xl
            "
          >

            <div className="mb-4 flex items-center gap-3">

              <div
                className="
                  flex
                  h-9
                  w-9
                  items-center
                  justify-center
                  rounded-lg
                  bg-cyan-400/10
                  text-cyan-300
                "
              >
                <TrendingUp size={19} />
              </div>

              <div>

                <h2 className="text-base font-bold text-white">
                  Learning Progress
                </h2>

                <p className="text-xs text-slate-400">
                  Your overall learning activity
                </p>

              </div>

            </div>

            <div className="space-y-3">

              <ProgressRow
                label="Lessons completed"
                value={`${totalLessons}`}
                percentage={Math.min(
                  totalLessons * 10,
                  100
                )}
              />

              <ProgressRow
                label="Accuracy"
                value={`${averageScore}%`}
                percentage={averageScore}
              />

              <ProgressRow
                label="XP progress"
                value={`${currentXP} XP`}
                percentage={progressPercentage}
              />

            </div>

          </div>

          {/* MOTIVATION */}

          <div
            className="
              relative
              overflow-hidden
              rounded-2xl
              border
              border-cyan-400/10
              bg-gradient-to-br
              from-indigo-500/20
              via-blue-500/10
              to-cyan-400/10
              p-4
              shadow-lg
              backdrop-blur-xl
            "
          >

            <div
              className="
                pointer-events-none
                absolute
                right-[-60px]
                top-[-60px]
                h-36
                w-36
                rounded-full
                bg-cyan-400/10
                blur-3xl
              "
            />

            <div className="relative flex h-full flex-col justify-between">

              <div>

                <div
                  className="
                    mb-3
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-lg
                    bg-yellow-400/10
                    text-yellow-300
                  "
                >
                  <Trophy size={20} />
                </div>

                <h2 className="text-xl font-black text-white">
                  Keep Going! 🚀
                </h2>

                <p className="mt-1 max-w-md text-xs leading-5 text-slate-300">
                  Every lesson you complete brings you closer
                  to your next level. Keep learning with Professor
                  Mika.
                </p>

              </div>

              <div className="mt-4">

                <button
                  type="button"
                  onClick={() =>
                    router.push("/boards")
                  }
                  className="
                    rounded-lg
                    bg-gradient-to-r
                    from-cyan-400
                    to-blue-600
                    px-5
                    py-2.5
                    text-sm
                    font-bold
                    text-white
                    shadow-lg
                    shadow-blue-500/20
                    transition-all
                    duration-300
                    hover:scale-[1.02]
                    hover:shadow-cyan-400/20
                  "
                >
                  Continue Learning
                </button>

              </div>

            </div>

          </div>

        </section>

        {/* =========================
            LESSON HISTORY
        ========================= */}

        <section
          className="
            overflow-hidden
            rounded-2xl
            border
            border-white/10
            bg-[#101d39]/80
            shadow-xl
            backdrop-blur-xl
          "
        >

          {/* TITLE */}

          <div className="border-b border-white/10 px-4 py-3">

            <h2 className="text-lg font-black text-white">
              Lesson History
            </h2>

            <p className="mt-0.5 text-xs text-slate-400">
              Your recently completed lessons.
            </p>

          </div>

          {/* EMPTY */}

          {progress.length === 0 ? (

            <div className="px-5 py-10 text-center">

              <div className="mb-3 text-4xl">
                📚
              </div>

              <h3 className="text-base font-bold text-white">
                No lessons completed yet
              </h3>

              <p className="mt-1 text-xs text-slate-400">
                Start your first lesson with Professor Mika.
              </p>

              <button
                type="button"
                onClick={() =>
                  router.push("/boards")
                }
                className="
                  mt-4
                  rounded-lg
                  bg-gradient-to-r
                  from-cyan-400
                  to-blue-600
                  px-5
                  py-2.5
                  text-sm
                  font-bold
                  text-white
                  transition-all
                  hover:scale-[1.02]
                "
              >
                Start Learning
              </button>

            </div>

          ) : (

            <div className="overflow-x-auto">

              <table className="w-full min-w-[700px]">

                {/* TABLE HEADER */}

                <thead>

                  <tr className="border-b border-white/10 bg-white/[0.03]">

                    <th className="px-4 py-2.5 text-left text-xs font-bold text-slate-300">
                      Lesson
                    </th>

                    <th className="px-4 py-2.5 text-left text-xs font-bold text-slate-300">
                      Score
                    </th>

                    <th className="px-4 py-2.5 text-left text-xs font-bold text-slate-300">
                      XP
                    </th>

                    <th className="px-4 py-2.5 text-left text-xs font-bold text-slate-300">
                      Coins
                    </th>

                    <th className="px-4 py-2.5 text-left text-xs font-bold text-slate-300">
                      Completed
                    </th>

                  </tr>

                </thead>

                {/* TABLE BODY */}

                <tbody>

                  {progress.map((lesson) => {

                    const percentage =
                      lesson.total_questions > 0
                        ? Math.round(
                            (lesson.score /
                              lesson.total_questions) *
                              100
                          )
                        : 0;

                    return (
                      <tr
                        key={lesson.id}
                        className="
                          border-b
                          border-white/5
                          transition-colors
                          hover:bg-white/[0.04]
                        "
                      >

                        {/* LESSON */}

                        <td className="px-4 py-2.5">

                          <div className="font-semibold text-sm text-white">
                            {lesson.lesson_title}
                          </div>

                        </td>

                        {/* SCORE */}

                        <td className="px-4 py-2.5">

                          <span
                            className={`
                              inline-flex
                              rounded-full
                              border
                              px-2.5
                              py-0.5
                              text-[11px]
                              font-bold
                              ${
                                percentage >= 80
                                  ? "border-green-400/20 bg-green-400/10 text-green-300"
                                  : percentage >= 50
                                  ? "border-yellow-400/20 bg-yellow-400/10 text-yellow-300"
                                  : "border-red-400/20 bg-red-400/10 text-red-300"
                              }
                            `}
                          >
                            {lesson.score}/
                            {lesson.total_questions}{" "}
                            ({percentage}%)
                          </span>

                        </td>

                        {/* XP */}

                        <td className="px-4 py-2.5 text-sm font-semibold text-slate-200">
                          ⭐ {lesson.xp}
                        </td>

                        {/* COINS */}

                        <td className="px-4 py-2.5 text-sm font-semibold text-slate-200">
                          🪙 {lesson.coins}
                        </td>

                        {/* DATE */}

                        <td className="px-4 py-2.5 text-xs text-slate-400">

                          {lesson.completed_at
                            ? new Date(
                                lesson.completed_at
                              ).toLocaleDateString()
                            : "-"}

                        </td>

                      </tr>
                    );

                  })}

                </tbody>

              </table>

            </div>

          )}

        </section>

      </div>

    </main>
  );
}

/* =========================================================
   STAT CARD
========================================================= */

function StatCard({
  icon,
  title,
  value,
  subtitle,
  iconBg,
  iconColor,
}: StatCardProps) {

  return (
    <div
      className="
        rounded-2xl
        border
        border-white/10
        bg-[#101d39]/80
        p-4
        shadow-lg
        backdrop-blur-xl
        transition-all
        duration-300
        hover:-translate-y-1
        hover:border-cyan-400/20
        hover:shadow-cyan-500/10
      "
    >

      <div className="flex items-center gap-2.5">

        <div
          className={`
            flex
            h-9
            w-9
            items-center
            justify-center
            rounded-lg
            ${iconBg}
            ${iconColor}
          `}
        >
          {icon}
        </div>

        <span className="text-xs font-medium text-slate-400">
          {title}
        </span>

      </div>

      <div className="mt-3">

        <div className="text-2xl font-black text-white">
          {value}
        </div>

        <p className="mt-0.5 text-xs text-slate-500">
          {subtitle}
        </p>

      </div>

    </div>
  );
}

/* =========================================================
   PROGRESS ROW
========================================================= */

function ProgressRow({
  label,
  value,
  percentage,
}: ProgressRowProps) {

  const safePercentage = Math.min(
    Math.max(percentage, 0),
    100
  );

  return (
    <div>

      <div className="mb-1.5 flex items-center justify-between">

        <span className="text-xs text-slate-300">
          {label}
        </span>

        <span className="text-xs font-bold text-white">
          {value}
        </span>

      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">

        <div
          className="
            h-full
            rounded-full
            bg-gradient-to-r
            from-cyan-400
            to-blue-500
            shadow-[0_0_10px_rgba(34,211,238,0.25)]
            transition-all
            duration-700
          "
          style={{
            width: `${safePercentage}%`,
          }}
        />

      </div>

    </div>
  );
}