"use client";

import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Sparkles,
} from "lucide-react";

const classes = [
  { id: "1", name: "Class 1" },
  { id: "2", name: "Class 2" },
  { id: "3", name: "Class 3" },
  { id: "4", name: "Class 4" },
  { id: "5", name: "Class 5" },
  { id: "6", name: "Class 6" },
  { id: "7", name: "Class 7" },
  { id: "8", name: "Class 8" },
  { id: "9", name: "Class 9" },
  { id: "10", name: "Class 10" },
  { id: "11", name: "Class 11" },
  { id: "12", name: "Class 12" },
];

export default function CBSEPage() {
  const router = useRouter();

  function handleClassSelect(classId: string) {
    if (classId === "6") {
      router.push(`/boards/cbse/classes/${classId}`);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061225] text-white">

      {/* Background */}

      <div className="pointer-events-none fixed inset-0 overflow-hidden">

        <div
          className="
            absolute
            left-[8%]
            top-[5%]
            h-[420px]
            w-[420px]
            rounded-full
            bg-cyan-500/10
            blur-[130px]
          "
        />

        <div
          className="
            absolute
            right-[-100px]
            top-[20%]
            h-[420px]
            w-[420px]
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

      <div className="relative z-10 mx-auto max-w-7xl px-5 py-6 sm:px-7 lg:px-9">

        {/* Back */}

        <button
          type="button"
          onClick={() => router.push("/boards")}
          className="
            mb-5
            flex
            items-center
            gap-2
            text-xs
            font-semibold
            text-slate-400
            transition
            hover:text-cyan-300
          "
        >
          <ArrowLeft size={15} />
          Back to Boards
        </button>

        {/* Header */}

        <div className="mb-6 text-center">

          <div
            className="
              mx-auto
              mb-2
              flex
              h-10
              w-10
              items-center
              justify-center
              rounded-xl
              bg-cyan-400/10
              text-cyan-300
            "
          >
            <Sparkles size={20} />
          </div>

          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
            CBSE • Mika AI
          </p>

          <h1 className="text-2xl font-black tracking-tight md:text-3xl">
            Choose Your Class
          </h1>

          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-5 text-slate-400">
            Select your class to explore the CBSE curriculum
            with Professor Mika.
          </p>

        </div>

        {/* CBSE Banner */}

        <div
          className="
            mb-6
            flex
            items-center
            gap-3
            rounded-xl
            border
            border-cyan-400/10
            bg-[#101d39]/80
            px-4
            py-3
            backdrop-blur-xl
          "
        >

          <div
            className="
              flex
              h-9
              w-9
              shrink-0
              items-center
              justify-center
              rounded-lg
              bg-cyan-400/10
              text-cyan-300
            "
          >
            <BookOpen size={18} />
          </div>

          <div className="min-w-0">

            <h2 className="text-sm font-bold">
              Central Board of Secondary Education
            </h2>

            <p className="text-[10px] text-slate-500">
              Classes 1–12 • Personalized learning with Mika AI
            </p>

          </div>

        </div>

        {/* Classes */}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">

          {classes.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                handleClassSelect(item.id)
              }
              className={`group relative overflow-hidden rounded-xl border p-4 text-left shadow-lg backdrop-blur-xl transition-all duration-300 ${
                item.id === "6"
                  ? "border-cyan-400/20 bg-[#101d39]/80 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-[#142442] hover:shadow-cyan-500/10"
                  : "cursor-not-allowed border-white/10 bg-white/[0.02] opacity-60"
              }`}
            >

              {/* Glow */}

              <div
                className="
                  pointer-events-none
                  absolute
                  right-[-25px]
                  top-[-25px]
                  h-20
                  w-20
                  rounded-full
                  bg-cyan-400/5
                  blur-2xl
                  transition
                  group-hover:bg-cyan-400/10
                "
              />

              <div className="relative">

                <div
                  className="
                    mb-3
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
                  <span className="text-sm font-black">
                    {item.id}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">

                  <h3 className="text-sm font-black">
                    {item.name}
                  </h3>

                  {item.id === "6" ? (
                    <ArrowRight size={15} className="shrink-0 text-slate-600 transition-all group-hover:translate-x-1 group-hover:text-cyan-300" />
                  ) : (
                    <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] font-semibold text-slate-500">Soon</span>
                  )}

                </div>

                <p className="mt-1 text-[10px] text-slate-500">
                  {item.id === "6" ? "Available now" : "Curriculum coming soon"}
                </p>

              </div>

            </button>
          ))}

        </div>

        {/* Footer */}

        <div className="mt-7 text-center">

          <p className="text-[10px] text-slate-600">
            Class 6 is available now. More CBSE classes are being prepared 🚀
          </p>

        </div>

      </div>

    </main>
  );
}