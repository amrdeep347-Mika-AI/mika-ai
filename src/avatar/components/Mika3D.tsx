"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { avatarEngine } from "@/engine/AvatarEngine";
import { resolveTeacherBehavior } from "../engine/lessonBehavior";
import type { SpeechLipSyncDriver } from "../engine/visemeSync";
import type {
  MikaLessonContext,
  MikaTeacherBehavior,
  MikaVisemeFrame,
} from "../types/teacher";
import MikaAvatarFallback from "./MikaAvatarFallback";

const LazyMikaTeacherScene = dynamic(() => import("./MikaTeacherScene"), {
  ssr: false,
});

export interface Mika3DProps {
  position?: [number, number, number];
  teachingPosition?: [number, number, number];
  autoWalk?: boolean;
  walkDuration?: number;
  lessonContext?: MikaLessonContext;
  behavior?: MikaTeacherBehavior;
  lipSyncDriver?: SpeechLipSyncDriver | null;
  viseme?: MikaVisemeFrame;
  isSpeaking?: boolean;
  isPaused?: boolean;
  modelUrl?: string;
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") ||
          canvas.getContext("webgl") ||
          canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

/**
 * Classroom entry point for Professor Mika's 3D Teacher Avatar.
 * Lazy-loads WebGL/Three.js scene client-side, drives live behavior & viseme
 * synchronization, and falls back gracefully if WebGL is unavailable.
 */
export default function Mika3D({
  autoWalk = true,
  lessonContext,
  behavior: explicitBehavior,
  lipSyncDriver,
  viseme,
  isSpeaking = false,
  isPaused = false,
  modelUrl = process.env.NEXT_PUBLIC_MIKA_AVATAR_MODEL_URL || "/avatars/mika-teacher.glb",
}: Mika3DProps) {
  const [webglReady, setWebglReady] = useState<boolean | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setWebglReady(detectWebGLSupport());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const behavior = useMemo<MikaTeacherBehavior>(() => {
    if (explicitBehavior) return explicitBehavior;
    return resolveTeacherBehavior(
      lessonContext ?? {
        isSpeaking,
        isPaused,
      }
    );
  }, [explicitBehavior, lessonContext, isSpeaking, isPaused]);

  // Keep global avatarEngine synchronized for any subscribers
  useEffect(() => {
    avatarEngine.setEmotion(behavior.emotion);
    avatarEngine.setGesture(behavior.gesture);
    avatarEngine.lookAt(behavior.lookTarget);

    if (behavior.state === "thinking") {
      avatarEngine.think();
    } else if (behavior.state === "listening") {
      avatarEngine.startListening();
    } else if (
      behavior.state === "celebrating" ||
      behavior.state === "lesson_complete"
    ) {
      avatarEngine.celebrate();
    } else if (
      behavior.state === "explaining" ||
      behavior.state === "emphasizing" ||
      behavior.state === "speaking" ||
      behavior.state === "greeting"
    ) {
      avatarEngine.explain();
    }
  }, [behavior]);

  if (webglReady === null) {
    return (
      <MikaAvatarFallback
        behavior={behavior}
        viseme={viseme}
        isSpeaking={isSpeaking}
        reason="loading"
      />
    );
  }

  if (!webglReady) {
    return (
      <MikaAvatarFallback
        behavior={behavior}
        viseme={viseme}
        isSpeaking={isSpeaking}
        reason="webgl-unavailable"
      />
    );
  }

  return (
    <LazyMikaTeacherScene
      behavior={behavior}
      lipSyncDriver={lipSyncDriver}
      viseme={viseme}
      isSpeaking={isSpeaking}
      isPaused={isPaused}
      autoWalk={autoWalk}
      modelUrl={modelUrl}
    />
  );
}
