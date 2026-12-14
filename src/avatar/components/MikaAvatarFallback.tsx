"use client";

import { useEffect, useState } from "react";
import type {
  MikaTeacherBehavior,
  MikaVisemeFrame,
} from "../types/teacher";
import { SILENT_VISEME_FRAME } from "../types/teacher";

interface MikaAvatarFallbackProps {
  behavior: MikaTeacherBehavior;
  viseme?: MikaVisemeFrame;
  isSpeaking?: boolean;
  reason?: "loading" | "webgl-unavailable";
}

/**
 * Animated SVG educator portrait used during lazy 3D hydration or when WebGL
 * is unavailable on restricted hardware. Uses live state, blinking, and viseme
 * mouth shapes rather than a static image.
 */
export default function MikaAvatarFallback({
  behavior,
  viseme = SILENT_VISEME_FRAME,
  isSpeaking = false,
  reason = "loading",
}: MikaAvatarFallbackProps) {
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    let active = true;
    let closeTimer = 0;
    let nextTimer = 0;

    const scheduleBlink = () => {
      const delay = 2800 + Math.random() * 2200;
      nextTimer = window.setTimeout(() => {
        if (!active) return;
        setBlinking(true);
        closeTimer = window.setTimeout(() => {
          if (!active) return;
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };

    scheduleBlink();
    return () => {
      active = false;
      window.clearTimeout(closeTimer);
      window.clearTimeout(nextTimer);
    };
  }, []);

  const headTilt =
    behavior.state === "asking_question" || behavior.state === "thinking"
      ? -4
      : behavior.state === "celebrating"
        ? 3
        : 0;

  const mouthHeight = viseme.isActive ? 3 + viseme.jawOpen * 10 : 2.5;
  const mouthWidth =
    viseme.isActive
      ? 14 + viseme.mouthWidth * 7 - viseme.mouthRound * 6
      : 16;

  const smileLift =
    behavior.emotion === "celebrating" ||
    behavior.emotion === "happy" ||
    behavior.emotion === "proud"
      ? 3
      : behavior.emotion === "encouraging"
        ? 2
        : 0.5;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_38%,rgba(34,211,238,0.12),rgba(6,21,43,0.95)_70%)] px-4">
      <svg
        viewBox="0 0 260 320"
        role="img"
        aria-label="Professor Mika AI Teacher"
        className="h-full max-h-[340px] w-full max-w-[260px] select-none"
      >
        <defs>
          <radialGradient id="mikaSkin" cx="50%" cy="42%" r="55%">
            <stop offset="0%" stopColor="#f6d2be" />
            <stop offset="100%" stopColor="#dfb098" />
          </radialGradient>
          <linearGradient id="mikaCoat" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#dce5f2" />
          </linearGradient>
          <linearGradient id="mikaNavy" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e3a6d" />
            <stop offset="100%" stopColor="#0f2042" />
          </linearGradient>
        </defs>

        {/* Torso & Tailored White Teacher Coat + Navy Inner Shirt */}
        <g>
          <path
            d="M48 318 C52 246 72 214 130 214 C188 214 208 246 212 318 Z"
            fill="url(#mikaCoat)"
            stroke="#c7d5e8"
            strokeWidth="2"
          />
          {/* Navy inner shirt */}
          <path
            d="M104 214 L130 296 L156 214 Z"
            fill="url(#mikaNavy)"
          />
          {/* Coat lapels */}
          <path
            d="M104 214 L82 260 L114 294 Z"
            fill="#eef3fa"
            stroke="#3b5b92"
            strokeWidth="1.5"
          />
          <path
            d="M156 214 L178 260 L146 294 Z"
            fill="#eef3fa"
            stroke="#3b5b92"
            strokeWidth="1.5"
          />
          {/* Subtle cyan tech badge & glowing collar core */}
          <rect
            x="160"
            y="246"
            width="28"
            height="10"
            rx="3"
            fill="#162d57"
            stroke="#38bdf8"
            strokeWidth="1"
          />
          <circle
            cx="130"
            cy="223"
            r="9"
            fill="#0b1b36"
            stroke="#38bdf8"
            strokeWidth="2"
          />
          <circle
            cx="130"
            cy="223"
            r={isSpeaking ? "5.2" : "4"}
            fill="#22d3ee"
            opacity={isSpeaking ? "0.95" : "0.75"}
          />
        </g>

        {/* Neck & Sculpted Head */}
        <g transform={`rotate(${headTilt} 130 175)`}>
          <rect x="117" y="176" width="26" height="44" rx="11" fill="#e2b49d" />

          {/* Back hair & top bun */}
          <circle cx="130" cy="48" r="24" fill="#281a16" />
          <ellipse cx="130" cy="108" rx="50" ry="54" fill="#2a1b17" />

          {/* Face contour */}
          <path
            d="M88 108 C88 68 172 68 172 108 C172 146 154 178 130 180 C106 178 88 146 88 108 Z"
            fill="url(#mikaSkin)"
          />

          {/* Side-swept bangs above glasses */}
          <path
            d="M84 102 C88 62 172 62 176 102 C164 84 142 82 130 88 C118 82 96 84 84 102 Z"
            fill="#261814"
          />

          {/* Eyebrows */}
          <path
            d="M99 107 Q110 101 121 106"
            fill="none"
            stroke="#2a1b17"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M139 106 Q150 101 161 107"
            fill="none"
            stroke="#2a1b17"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Eyes */}
          {blinking ? (
            <>
              <path d="M100 120 Q110 124 120 120" stroke="#2a1b17" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <path d="M140 120 Q150 124 160 120" stroke="#2a1b17" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="110" cy="120" rx="8.5" ry="6" fill="#ffffff" />
              <circle cx="110" cy="120" r="4.3" fill="#3a2216" />
              <circle cx="110" cy="120" r="2.1" fill="#0f0a08" />
              <circle cx="111.8" cy="118.4" r="1.2" fill="#ffffff" />

              <ellipse cx="150" cy="120" rx="8.5" ry="6" fill="#ffffff" />
              <circle cx="150" cy="120" r="4.3" fill="#3a2216" />
              <circle cx="150" cy="120" r="2.1" fill="#0f0a08" />
              <circle cx="151.8" cy="118.4" r="1.2" fill="#ffffff" />
            </>
          )}

          {/* Wire-rim glasses */}
          <g fill="none" stroke="#475569" strokeWidth="2">
            <rect x="95" y="110" width="30" height="20" rx="9" fill="rgba(186,230,253,0.08)" />
            <rect x="135" y="110" width="30" height="20" rx="9" fill="rgba(186,230,253,0.08)" />
            <path d="M125 119 Q130 116 135 119" />
          </g>

          {/* Nose */}
          <path
            d="M130 124 L128 139 Q130 142 133 140"
            fill="none"
            stroke="#c8937b"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Speech-synchronized lips & jaw */}
          {viseme.isActive ? (
            <ellipse
              cx="130"
              cy="156"
              rx={mouthWidth / 2}
              ry={mouthHeight / 2}
              fill="#6e292b"
              stroke="#be6b63"
              strokeWidth="2.2"
            />
          ) : (
            <path
              d={`M${130 - mouthWidth / 2} 156 Q130 ${156 + smileLift * 2} ${130 + mouthWidth / 2} 156`}
              fill="none"
              stroke="#b8625a"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>

      <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-slate-950/75 px-3 py-1 text-[10px] font-semibold text-cyan-200 backdrop-blur-md">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isSpeaking ? "animate-pulse bg-cyan-300" : "bg-emerald-400"
          }`}
        />
        <span>{behavior.statusLabel}</span>
        {reason === "webgl-unavailable" && (
          <span className="text-slate-400">(2D Fallback)</span>
        )}
      </div>
    </div>
  );
}
