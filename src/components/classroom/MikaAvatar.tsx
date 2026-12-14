"use client";

import { useMemo } from "react";
import Mika3D from "@/avatar/components/Mika3D";
import { resolveTeacherBehavior } from "@/avatar/engine/lessonBehavior";

interface Props {
  speech: string;
  isSpeaking: boolean;
  pose?:
    | "idle"
    | "talking"
    | "thinking"
    | "pointing"
    | "writing"
    | "celebrating"
    | "waving";
}

export default function MikaAvatar({
  speech,
  isSpeaking,
  pose = "idle",
}: Props) {
  const behavior = useMemo(() => {
    if (pose === "celebrating") {
      return resolveTeacherBehavior({ answerOutcome: "correct", speechText: speech });
    }
    if (pose === "thinking") {
      return resolveTeacherBehavior({ isLoading: true, speechText: speech });
    }
    if (pose === "waving") {
      return resolveTeacherBehavior({ isIntroStep: true, speechText: speech });
    }
    if (pose === "pointing" || pose === "writing") {
      return resolveTeacherBehavior({
        isSpeaking,
        boardInstruction: "Look at the whiteboard",
        speechText: speech,
      });
    }
    return resolveTeacherBehavior({
      isSpeaking: isSpeaking || pose === "talking",
      speechText: speech,
    });
  }, [pose, speech, isSpeaking]);

  return (
    <div className="rounded-3xl border border-cyan-400/15 bg-[#06152b] p-6 text-white shadow-xl">
      <div className="h-[320px] w-full overflow-hidden rounded-2xl border border-cyan-300/10 bg-[#040816]">
        <Mika3D
          behavior={behavior}
          isSpeaking={isSpeaking}
          autoWalk={false}
        />
      </div>

      <h2 className="mt-4 text-center text-2xl font-bold text-white">
        Professor Mika
      </h2>

      <div className="mt-4 rounded-2xl border border-cyan-400/20 bg-white/[0.04] p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            LIVE AI TEACHER
          </span>
          <span className="text-xs text-slate-300">{behavior.statusLabel}</span>
        </div>
        <p className="text-sm leading-6 text-slate-100">{speech}</p>
      </div>
    </div>
  );
}
