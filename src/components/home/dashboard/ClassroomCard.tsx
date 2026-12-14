"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  User,
  Send,
  Bot,
} from "lucide-react";

export default function ClassroomCard() {
  const router = useRouter();
  const [question, setQuestion] = useState("");

  function handlePreviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    router.push("/try-mika");
  }

  return (
    <div className="relative min-h-[365px] overflow-hidden rounded-[10px] border border-cyan-400/20 bg-[#081321]/90 backdrop-blur-xl">

      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-cyan-400/10">

        <h3 className="text-xl font-bold text-white">
          Interactive Classroom Preview
        </h3>

        <MessageSquare
          className="text-cyan-400"
          size={26}
        />

      </div>

      <div className="grid min-h-[285px] grid-cols-1 md:grid-cols-[60px_1fr_160px]">

        {/* Sidebar */}

        <div className="hidden border-r border-cyan-400/10 py-5 md:flex md:flex-col md:items-center md:gap-4">

          {[User, Bot, MessageSquare].map((Icon, i) => (

            <div
              key={i}
              className="w-11 h-11 rounded-xl bg-cyan-500/10 flex items-center justify-center"
            >
              <Icon
                size={18}
                className="text-cyan-300"
              />
            </div>

          ))}

        </div>

        {/* Chat */}

        <div className="flex flex-col justify-between p-5">

          <div className="space-y-4">

            <div className="flex gap-3">

              <div className="w-10 h-10 rounded-full bg-cyan-500 flex items-center justify-center font-bold text-black">
                M
              </div>

              <div>

                <h4 className="text-white font-semibold">
                  Professor Mika
                </h4>

                <p className="text-slate-400 text-sm mt-1 leading-6">

                  Hello! Today we&apos;ll solve
                  Linear Equations together.

                </p>

              </div>

            </div>

            <div className="ml-12 inline-block rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-white text-sm">

              Explain Linear Equations

            </div>

            <div className="flex gap-3">

              <div className="w-10 h-10 rounded-full bg-cyan-500 flex items-center justify-center font-bold text-black">
                M
              </div>

              <div>

                <h4 className="text-white font-semibold">
                  Professor Mika
                </h4>

                <p className="text-slate-400 text-sm mt-2 leading-7">

                  Sure!
                  Linear equations are equations
                  of the form ax + b = c.

                </p>

              </div>

            </div>

          </div>

          {/* Input */}

          <form onSubmit={handlePreviewSubmit} className="relative mt-4">

            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Try a free interactive lesson with Mika..."
              aria-label="Ask Mika preview"
              className="
                w-full
                rounded-xl
                border
                border-cyan-400/20
                bg-white/5
                px-5
                py-3.5
                pr-16
                text-sm
                text-white
                outline-none
                placeholder:text-slate-400
              "
            />

            <button
              type="submit"
              aria-label="Try Mika Free"
              className="
                absolute
                right-3
                top-1/2
                -translate-y-1/2
                w-9
                h-9
                rounded-xl
                bg-cyan-500
                flex
                items-center
                justify-center
                transition
                hover:bg-cyan-400
              "
            >
              <Send
                size={16}
                className="text-black"
              />
            </button>

          </form>

        </div>

        {/* Whiteboard */}

        <div className="hidden items-center justify-center border-l border-cyan-400/10 md:flex">

          <div className="w-[135px] h-[205px] rounded-xl border border-cyan-400/20 bg-gradient-to-b from-[#081b2c] to-[#0a1020] relative overflow-hidden">

            <div className="absolute inset-0 opacity-25">

              <div className="grid grid-cols-6 h-full">

                {Array.from({ length: 36 }).map((_, i) => (
                  <div
                    key={i}
                    className="border border-cyan-500/10"
                  />
                ))}

              </div>

            </div>

            <svg
              className="absolute inset-0"
              viewBox="0 0 140 230"
            >
              <line
                x1="25"
                y1="40"
                x2="120"
                y2="150"
                stroke="#22d3ee"
                strokeWidth="3"
              />

              <circle
                cx="25"
                cy="40"
                r="4"
                fill="#22d3ee"
              />

              <circle
                cx="120"
                cy="150"
                r="4"
                fill="#22d3ee"
              />

            </svg>

          </div>

        </div>

      </div>

    </div>
  );
}