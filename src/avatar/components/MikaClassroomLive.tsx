"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { resolveTeacherBehavior } from "@/avatar/engine/lessonBehavior";
import type { SpeechLipSyncDriver } from "@/avatar/engine/visemeSync";
import type { MikaLessonContext, MikaTeacherState } from "@/avatar/types/teacher";
import atlasMeta from "@/../public/avatars/mika-futuristic-atlas/atlas.json";
import rigMeta from "@/../public/avatars/mika-futuristic-rig/rig.json";

interface MikaClassroomLiveProps {
  lessonContext?: MikaLessonContext;
  lipSyncDriver?: SpeechLipSyncDriver;
  isSpeaking?: boolean;
  isPaused?: boolean;
  autoWalk?: boolean;
}

type VisemeSpriteKey = "mid" | "aa" | "e" | "o";
type RigLayerKey = keyof typeof rigMeta.layers;

function pickMouthSprite(viseme: string): VisemeSpriteKey {
  switch (viseme) {
    case "AA":
      return "aa";
    case "E":
    case "I":
    case "CH":
    case "SS":
      return "e";
    case "O":
    case "U":
      return "o";
    default:
      return "mid";
  }
}

function drawRigLayer(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  layer: (typeof rigMeta.layers)[RigLayerKey],
  cwDeg: number,
  tx: number,
  ty: number
) {
  if (!img || !img.complete) {
    return;
  }
  const rad = (cwDeg * Math.PI) / 180;
  ctx.save();
  ctx.translate(layer.pivotX + tx, layer.pivotY + ty);
  if (Math.abs(rad) > 0.0002) {
    ctx.rotate(rad);
  }
  ctx.drawImage(
    img,
    layer.x - layer.pivotX,
    layer.y - layer.pivotY,
    layer.w,
    layer.h
  );
  ctx.restore();
}

interface PoseChannels {
  bx: number;
  by: number;
  headDeg: number;
  torsoDeg: number;
  armLeftDeg: number;
  armRightDeg: number;
  legLeftDeg: number;
  legRightDeg: number;
  legLeftY: number;
  legRightY: number;
}

function computeTargetPose(
  state: MikaTeacherState,
  isSpeaking: boolean,
  isPaused: boolean,
  autoWalk: boolean,
  tSec: number,
  walkElapsedSec: number,
  speechEnergy: number
): PoseChannels {
  if (isPaused) {
    return {
      bx: 0,
      by: 0,
      headDeg: 0,
      torsoDeg: 0,
      armLeftDeg: 0,
      armRightDeg: 0,
      legLeftDeg: 0,
      legRightDeg: 0,
      legLeftY: 0,
      legRightY: 0,
    };
  }

  // Smooth walk-in stride onto the glowing floor octagon (1.5s entrance)
  const walkDur = 1.5;
  const walkT = autoWalk ? Math.min(1, walkElapsedSec / walkDur) : 1;
  const walkEase = 1 - Math.pow(1 - walkT, 3);
  const walkRemaining = 1 - walkEase;
  const walkCycle = walkElapsedSec * Math.PI * 3.4;

  let bx = -44 * walkRemaining;
  let by = -Math.abs(Math.sin(tSec * 1.5)) * 2.2;
  let legLeftDeg = 0;
  let legRightDeg = 0;
  let legLeftY = 0;
  let legRightY = 0;

  if (walkRemaining > 0.02) {
    const stride = Math.sin(walkCycle) * walkRemaining;
    by -= Math.abs(Math.sin(walkCycle)) * 4.5 * walkRemaining;
    legLeftDeg = Math.max(-1.5, stride * 3.6);
    legRightDeg = Math.min(1.5, stride * 3.0);
    legLeftY = -Math.max(0, Math.sin(walkCycle)) * 13 * walkRemaining;
    legRightY = -Math.max(0, -Math.sin(walkCycle)) * 13 * walkRemaining;
  } else if (autoWalk) {
    // Gentle educator weight-shift / mini-step pacing across the platform
    const pacePhase = tSec * 0.55;
    const shift = Math.sin(pacePhase) * 9.5;
    const stepWave = Math.cos(pacePhase);
    bx += shift;
    legLeftDeg = Math.max(-1.2, stepWave * 1.6);
    legRightDeg = Math.min(1.2, stepWave * 1.6);
    legLeftY = -Math.max(0, stepWave) * 3.5;
    legRightY = -Math.max(0, -stepWave) * 3.5;
  }

  let headDeg = Math.sin(tSec * 1.2) * 1.1;
  let torsoDeg = Math.sin(tSec * 0.7) * 0.45;
  let armLeftDeg = 2 + Math.sin(tSec * 1.6) * 2.5;
  let armRightDeg = -3 - Math.sin(tSec * 1.3) * 2.5;

  switch (state) {
    case "greeting":
      headDeg = Math.sin(tSec * 3.4) * 3.2;
      armLeftDeg = 12 + Math.sin(tSec * 4.2) * 8;
      armRightDeg = -6 - Math.sin(tSec * 2.6) * 4;
      break;
    case "celebrating":
      by -= Math.abs(Math.sin(tSec * 4.2)) * 4.5;
      headDeg = Math.sin(tSec * 4.0) * 3.5;
      armLeftDeg = 17 + Math.sin(tSec * 5.0) * 5;
      armRightDeg = -22 - Math.sin(tSec * 5.0) * 5;
      break;
    case "asking_question":
      headDeg = 3.6 + Math.sin(tSec * 1.4) * 1.2;
      torsoDeg = 0.5;
      armLeftDeg = 10 + Math.sin(tSec * 2.0) * 3.5;
      armRightDeg = -7 - Math.sin(tSec * 1.5) * 2;
      break;
    case "listening":
      headDeg = 3.2 + Math.sin(tSec * 1.2) * 0.9;
      armLeftDeg = 4 + Math.sin(tSec * 1.2) * 1.5;
      armRightDeg = -3;
      break;
    case "thinking":
      headDeg = -3.4 + Math.sin(tSec * 1.1) * 1.0;
      armLeftDeg = 14 + Math.sin(tSec * 1.4) * 2.2;
      armRightDeg = -3;
      break;
    case "encouraging":
      headDeg = Math.sin(tSec * 2.5) * 2.8;
      armLeftDeg = 11 + Math.sin(tSec * 2.4) * 5;
      armRightDeg = -13 - Math.sin(tSec * 2.0) * 4;
      break;
    case "emphasizing":
      headDeg = Math.sin(tSec * 2.8) * 2.6;
      armLeftDeg = 12 + Math.sin(tSec * 2.5) * 6 + speechEnergy * 5;
      armRightDeg = -16 - Math.sin(tSec * 2.2 + 0.8) * 5 - speechEnergy * 4;
      break;
    case "explaining":
    case "speaking":
      headDeg =
        Math.sin(tSec * 2.2) * 2.4 +
        (isSpeaking ? Math.sin(tSec * 4.8) * (1.2 + speechEnergy * 1.5) : 0);
      torsoDeg = Math.sin(tSec * 1.1) * 0.7;
      armLeftDeg =
        7 + Math.sin(tSec * 3.0) * 7.5 + (isSpeaking ? speechEnergy * 6 : 0);
      armRightDeg =
        -10 -
        Math.sin(tSec * 2.3 + 1.0) * 6.5 -
        (isSpeaking ? speechEnergy * 5 : 0);
      break;
    default:
      // Idle calm presence with gentle breathing
      armLeftDeg = 2 + Math.sin(tSec * 1.4) * 2.0;
      armRightDeg = -3 - Math.sin(tSec * 1.4) * 1.8;
      break;
  }

  return {
    bx,
    by,
    headDeg,
    torsoDeg,
    armLeftDeg,
    armRightDeg,
    legLeftDeg,
    legRightDeg,
    legLeftY,
    legRightY,
  };
}

/**
 * Articulated full-body futuristic AI teacher presenter built over the exact futuristic academy
 * backdrop with stepping/walk-in motion, bionic forearm gestures, head nods, blinking, and viseme lip-sync.
 */
export function MikaClassroomLive({
  lessonContext,
  lipSyncDriver,
  isSpeaking = false,
  isPaused = false,
  autoWalk = true,
}: MikaClassroomLiveProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [rigReady, setRigReady] = useState(false);

  const imagesRef = useRef<{
    bg?: HTMLImageElement;
    head?: HTMLImageElement;
    torso?: HTMLImageElement;
    armLeftFore?: HTMLImageElement;
    armRightFore?: HTMLImageElement;
    legLeft?: HTMLImageElement;
    legRight?: HTMLImageElement;
    blink?: HTMLImageElement;
    aa?: HTMLImageElement;
    e?: HTMLImageElement;
    o?: HTMLImageElement;
    mid?: HTMLImageElement;
  }>({});

  const behavior = useMemo(
    () =>
      resolveTeacherBehavior({
        ...lessonContext,
        isSpeaking,
        isPaused,
      }),
    [lessonContext, isSpeaking, isPaused]
  );

  const walkStartRef = useRef<number>(0);
  const walkTriggerKey = `${lessonContext?.topic ?? ""}:${lessonContext?.isIntroStep ? "intro" : "step"}`;

  useEffect(() => {
    walkStartRef.current = performance.now();
  }, [walkTriggerKey]);

  const stateRef = useRef({
    isSpeaking,
    isPaused,
    autoWalk,
    behaviorState: behavior.state,
    lipSyncDriver,
  });

  useEffect(() => {
    stateRef.current = {
      isSpeaking,
      isPaused,
      autoWalk,
      behaviorState: behavior.state,
      lipSyncDriver,
    };
  }, [isSpeaking, isPaused, autoWalk, behavior.state, lipSyncDriver]);

  // Preload clean futuristic room plate, articulated body layers, and facial viseme atlas
  useEffect(() => {
    let cancelled = false;
    const sources: Record<keyof typeof imagesRef.current, string> = {
      bg: rigMeta.bgImageUrl,
      head: rigMeta.layers.head.url,
      torso: rigMeta.layers.torso.url,
      armLeftFore: rigMeta.layers.armLeftFore.url,
      armRightFore: rigMeta.layers.armRightFore.url,
      legLeft: rigMeta.layers.legLeft.url,
      legRight: rigMeta.layers.legRight.url,
      blink: atlasMeta.sprites.blink,
      aa: atlasMeta.sprites.aa,
      e: atlasMeta.sprites.e,
      o: atlasMeta.sprites.o,
      mid: atlasMeta.sprites.mid,
    };

    const entries = Object.entries(sources) as Array<
      [keyof typeof imagesRef.current, string]
    >;
    let loaded = 0;

    for (const [key, url] of entries) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (cancelled) return;
        imagesRef.current[key] = img;
        loaded += 1;
        if (loaded === entries.length) {
          setRigReady(true);
        }
      };
      img.src = url;
    }

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    let cancelled = false;
    if (walkStartRef.current === 0) {
      walkStartRef.current = performance.now();
    }

    let nextBlinkAt = performance.now() + 2400 + Math.random() * 2000;
    let blinkEndAt = 0;
    let smoothedMouthAlpha = 0;
    let activeSpriteKey: VisemeSpriteKey = "mid";

    const currentPose: PoseChannels = {
      bx: -44,
      by: 0,
      headDeg: 0,
      torsoDeg: 0,
      armLeftDeg: 0,
      armRightDeg: 0,
      legLeftDeg: 0,
      legRightDeg: 0,
      legLeftY: 0,
      legRightY: 0,
    };

    const renderFrame = (now: number) => {
      if (cancelled) {
        return;
      }

      const imgs = imagesRef.current;
      if (imgs.bg && imgs.bg.complete && imgs.torso && imgs.head) {
        const w = rigMeta.imageWidth;
        const h = rigMeta.imageHeight;
        const tSec = now * 0.001;
        const st = stateRef.current;

        // Sample speech energy + viseme first so gesture amplitude reacts to voice
        let targetMouthAlpha = 0;
        let speechEnergy = 0;
        let nextSpriteKey: VisemeSpriteKey = activeSpriteKey;

        if (st.isSpeaking && !st.isPaused) {
          const sample = st.lipSyncDriver?.sample(now);
          if (sample && sample.isActive) {
            speechEnergy = Math.min(1, sample.jawOpen * 1.2);
            if (sample.viseme === "MBP" || sample.jawOpen < 0.08) {
              targetMouthAlpha = 0.14;
              nextSpriteKey = "mid";
            } else {
              nextSpriteKey = pickMouthSprite(sample.viseme);
              targetMouthAlpha = Math.min(
                1,
                Math.max(0.42, sample.jawOpen * 1.15)
              );
            }
          } else {
            const wave = (Math.sin(now * 0.016) + 1) * 0.5;
            speechEnergy = wave * 0.7;
            nextSpriteKey = wave > 0.65 ? "aa" : wave > 0.3 ? "mid" : "e";
            targetMouthAlpha = 0.35 + wave * 0.5;
          }
        }

        activeSpriteKey = nextSpriteKey;
        smoothedMouthAlpha += (targetMouthAlpha - smoothedMouthAlpha) * 0.38;

        const walkElapsedSec = Math.max(0, (now - walkStartRef.current) * 0.001);
        const target = computeTargetPose(
          st.behaviorState,
          st.isSpeaking,
          st.isPaused,
          st.autoWalk,
          tSec,
          walkElapsedSec,
          speechEnergy
        );

        // Smooth interpolation across state transitions
        const k = st.isPaused ? 0.08 : 0.16;
        (Object.keys(currentPose) as Array<keyof PoseChannels>).forEach((ch) => {
          currentPose[ch] += (target[ch] - currentPose[ch]) * k;
        });

        ctx.clearRect(0, 0, w, h);

        // Layer 0: Clean futuristic academy backdrop + subtle holographic ceiling/podium shimmer
        ctx.drawImage(imgs.bg, 0, 0, w, h);
        if (!st.isPaused) {
          const holoPulse = 0.09 + 0.05 * Math.sin(tSec * 2.1);
          const holoGrad = ctx.createRadialGradient(
            w * 0.72,
            h * 0.35,
            20,
            w * 0.72,
            h * 0.35,
            240
          );
          holoGrad.addColorStop(0, `rgba(56, 189, 248, ${holoPulse.toFixed(3)})`);
          holoGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.fillStyle = holoGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Floor contact shadow tracking Mika's walking position
        const footCx = 440 + currentPose.bx;
        const footCy = rigMeta.floorBaselineY;
        ctx.save();
        const shadowGrad = ctx.createRadialGradient(
          footCx,
          footCy,
          10,
          footCx,
          footCy,
          82
        );
        shadowGrad.addColorStop(0, "rgba(3, 8, 20, 0.62)");
        shadowGrad.addColorStop(1, "rgba(3, 8, 20, 0)");
        ctx.fillStyle = shadowGrad;
        ctx.translate(footCx, footCy);
        ctx.scale(1, 0.24);
        ctx.beginPath();
        ctx.arc(0, 0, 82, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Layer 1: Articulated legs beneath white coat skirt
        drawRigLayer(
          ctx,
          imgs.legLeft,
          rigMeta.layers.legLeft,
          currentPose.legLeftDeg,
          currentPose.bx,
          currentPose.by + currentPose.legLeftY
        );
        drawRigLayer(
          ctx,
          imgs.legRight,
          rigMeta.layers.legRight,
          currentPose.legRightDeg,
          currentPose.bx,
          currentPose.by + currentPose.legRightY
        );

        // Layer 2: Bionic forearms seated smoothly inside short sleeve elbow sockets
        drawRigLayer(
          ctx,
          imgs.armLeftFore,
          rigMeta.layers.armLeftFore,
          currentPose.armLeftDeg,
          currentPose.bx,
          currentPose.by
        );
        drawRigLayer(
          ctx,
          imgs.armRightFore,
          rigMeta.layers.armRightFore,
          currentPose.armRightDeg,
          currentPose.bx,
          currentPose.by
        );

        // Layer 3: Coat torso & glowing collar
        drawRigLayer(
          ctx,
          imgs.torso,
          rigMeta.layers.torso,
          currentPose.torsoDeg,
          currentPose.bx,
          currentPose.by
        );

        // Cyan neck collar AI medallion pulse
        if (!st.isPaused && st.behaviorState !== "idle") {
          const coreStrength =
            st.behaviorState === "thinking" || st.behaviorState === "listening"
              ? 0.30 + 0.14 * Math.sin(tSec * 5.2)
              : st.behaviorState === "celebrating"
                ? 0.38 + 0.16 * Math.sin(tSec * 8.0)
                : 0.18 + 0.08 * Math.sin(tSec * 3.8);
          const gx = atlasMeta.neckCoreNormalized.x * w + currentPose.bx;
          const gy = atlasMeta.neckCoreNormalized.y * h + currentPose.by;
          const r = w * 0.045;
          const cGrad = ctx.createRadialGradient(gx, gy, r * 0.1, gx, gy, r);
          cGrad.addColorStop(0, `rgba(56, 189, 248, ${coreStrength.toFixed(3)})`);
          cGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.fillStyle = cGrad;
          ctx.beginPath();
          ctx.arc(gx, gy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Layer 4: Head + locked eye-blink + locked mouth viseme inside identical head transform
        const headLayer = rigMeta.layers.head;
        const headRad = (currentPose.headDeg * Math.PI) / 180;
        ctx.save();
        ctx.translate(
          headLayer.pivotX + currentPose.bx,
          headLayer.pivotY + currentPose.by
        );
        ctx.rotate(headRad);
        ctx.translate(-headLayer.pivotX, -headLayer.pivotY);

        ctx.drawImage(
          imgs.head,
          headLayer.x,
          headLayer.y,
          headLayer.w,
          headLayer.h
        );

        // Blink schedule
        if (!st.isPaused && now >= nextBlinkAt && blinkEndAt === 0) {
          blinkEndAt = now + 150;
        }
        if (imgs.blink && imgs.blink.complete && blinkEndAt > 0) {
          if (now <= blinkEndAt) {
            const p = (now - (blinkEndAt - 150)) / 150;
            const blinkAlpha = Math.sin(Math.max(0, Math.min(1, p)) * Math.PI);
            if (blinkAlpha > 0.02) {
              ctx.save();
              ctx.globalAlpha = blinkAlpha;
              ctx.drawImage(
                imgs.blink,
                atlasMeta.eyeRoi.x,
                atlasMeta.eyeRoi.y,
                atlasMeta.eyeRoi.w,
                atlasMeta.eyeRoi.h
              );
              ctx.restore();
            }
          } else {
            blinkEndAt = 0;
            nextBlinkAt = now + 2800 + Math.random() * 2200;
          }
        }

        // Mouth viseme overlay locked to head transform
        const mouthPatch = imgs[activeSpriteKey];
        if (mouthPatch && mouthPatch.complete && smoothedMouthAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, smoothedMouthAlpha);
          ctx.drawImage(
            mouthPatch,
            atlasMeta.mouthRoi.x,
            atlasMeta.mouthRoi.y,
            atlasMeta.mouthRoi.w,
            atlasMeta.mouthRoi.h
          );
          ctx.restore();
        }

        ctx.restore();
      }

      rafRef.current = window.requestAnimationFrame(renderFrame);
    };

    rafRef.current = window.requestAnimationFrame(renderFrame);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [rigReady]);

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-3xl bg-[#07111f]"
      data-avatar-mode="futuristic-live"
      data-avatar-ready={rigReady ? "true" : "false"}
      data-avatar-state={behavior.state}
      data-speaking={isSpeaking && !isPaused ? "true" : "false"}
    >
      {/* Ambient full-height futuristic classroom backdrop prevents hard letterbox bars while keeping hands uncropped */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={rigMeta.bgImageUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-70 blur-[2px]"
      />

      {/* Crisp static fallback while multi-layer assets hydrate */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={atlasMeta.baseImageUrl}
        alt="Mika AI Teacher in futuristic classroom"
        className={`relative z-10 h-full w-full object-contain object-center transition-opacity duration-300 ${
          rigReady ? "opacity-0" : "opacity-100"
        }`}
      />

      <canvas
        ref={canvasRef}
        width={rigMeta.imageWidth}
        height={rigMeta.imageHeight}
        aria-label="Mika AI futuristic interactive teacher"
        className="absolute inset-0 z-10 h-full w-full object-contain object-center [mask-image:linear-gradient(to_bottom,transparent_0%,black_6%,black_94%,transparent_100%)]"
      />

      <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />

      <div className="pointer-events-none absolute bottom-3 left-3 z-30 flex items-center gap-2 rounded-full border border-cyan-300/30 bg-slate-950/75 px-3 py-1 text-xs font-medium text-cyan-100 backdrop-blur-md">
        <span
          className={`h-2 w-2 rounded-full ${
            behavior.state === "celebrating"
              ? "bg-emerald-400"
              : behavior.state === "listening" || behavior.state === "thinking"
                ? "animate-pulse bg-cyan-300"
                : isSpeaking && !isPaused
                  ? "animate-pulse bg-emerald-400"
                  : "bg-cyan-400"
          }`}
        />
        <span>{behavior.statusLabel}</span>
      </div>
    </div>
  );
}

export default MikaClassroomLive;
