"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { resolveTeacherBehavior } from "@/avatar/engine/lessonBehavior";
import type { SpeechLipSyncDriver } from "@/avatar/engine/visemeSync";
import type { MikaLessonContext } from "@/avatar/types/teacher";
import {
  computeCanvasTeacherPose,
  type TeacherCanvasPoseChannels,
} from "@/avatar/controllers/TeacherGestureController";
import { LessonTimelineController } from "@/lib/whiteboard/timelineController";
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

function createRadialStamp(
  radius: number,
  innerColor: string,
  outerColor: string
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const stamp = document.createElement("canvas");
  const size = Math.ceil(radius * 2);
  stamp.width = size;
  stamp.height = size;
  const sctx = stamp.getContext("2d");
  if (!sctx) return null;
  const grad = sctx.createRadialGradient(
    radius,
    radius,
    Math.max(2, radius * 0.1),
    radius,
    radius,
    radius
  );
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, size, size);
  return stamp;
}

/**
 * Expressive full-body futuristic AI teacher presenter with offscreen-baked
 * glow stamps, dt-independent spring damping, visibility/offscreen auto-pause,
 * purposeful board-vs-student eye gaze, eyebrow emotions, bionic arm gestures,
 * natural variable blinking, and live viseme lip-sync.
 */
export function MikaClassroomLive({
  lessonContext,
  lipSyncDriver,
  isSpeaking = false,
  isPaused = false,
  autoWalk = true,
}: MikaClassroomLiveProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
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

  const stampsRef = useRef<{
    holo: HTMLCanvasElement | null;
    collar: HTMLCanvasElement | null;
    shadow: HTMLCanvasElement | null;
  }>({ holo: null, collar: null, shadow: null });

  const behavior = useMemo(
    () =>
      resolveTeacherBehavior({
        ...lessonContext,
        isSpeaking,
        isPaused,
      }),
    [lessonContext, isSpeaking, isPaused]
  );

  const timelineRef = useRef<LessonTimelineController>(
    new LessonTimelineController("avatar-clock")
  );
  const walkTriggerKey = `${lessonContext?.topic ?? ""}:${lessonContext?.isIntroStep ? "intro" : "step"}`;
  const walkStartAnimSecRef = useRef<number>(0);

  useEffect(() => {
    walkStartAnimSecRef.current = 0;
  }, [walkTriggerKey]);

  const stateRef = useRef({
    isSpeaking,
    isPaused,
    autoWalk,
    behavior,
    lipSyncDriver,
  });

  useEffect(() => {
    stateRef.current = {
      isSpeaking,
      isPaused,
      autoWalk,
      behavior,
      lipSyncDriver,
    };
    timelineRef.current.setPaused(isPaused);
  }, [isSpeaking, isPaused, autoWalk, behavior, lipSyncDriver]);

  // Pause avatar RAF automatically when scrolled offscreen or browser tab hidden
  useEffect(() => {
    const el = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          timelineRef.current.setInView(
            entries.some((entry) => entry.isIntersecting)
          );
        },
        { threshold: 0.05 }
      );
      observer.observe(el);
    }

    const onVisibility = () => {
      timelineRef.current.setTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Preload & pre-decode rig plates and viseme patches off main render path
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

    Promise.all(
      entries.map(
        ([key, url]) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.decoding = "async";
            img.onload = async () => {
              if (cancelled) {
                resolve();
                return;
              }
              try {
                if (typeof img.decode === "function") {
                  await img.decode();
                }
              } catch {
                // ignore decode rejection on cached/svg frames
              }
              if (!cancelled) {
                imagesRef.current[key] = img;
              }
              resolve();
            };
            img.onerror = () => resolve();
            img.src = url;
          })
      )
    ).then(() => {
      if (!cancelled) {
        setRigReady(true);
      }
    });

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

    // Pre-bake reusable offscreen gradient stamps once (zero per-frame gradient alloc!)
    if (!stampsRef.current.holo) {
      stampsRef.current.holo = createRadialStamp(
        240,
        "rgba(56, 189, 248, 0.35)",
        "rgba(56, 189, 248, 0)"
      );
      stampsRef.current.collar = createRadialStamp(
        Math.round(rigMeta.imageWidth * 0.048),
        "rgba(56, 189, 248, 0.85)",
        "rgba(56, 189, 248, 0)"
      );
      stampsRef.current.shadow = createRadialStamp(
        82,
        "rgba(3, 8, 20, 0.65)",
        "rgba(3, 8, 20, 0)"
      );
    }

    let cancelled = false;
    let nextBlinkAt = performance.now() + 2400 + Math.random() * 1900;
    let blinkEndAt = 0;
    let smoothedMouthAlpha = 0;
    let activeSpriteKey: VisemeSpriteKey = "mid";
    let lastPerfWriteAt = performance.now();

    const currentPose: TeacherCanvasPoseChannels = {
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
      eyebrowOffsetPx: 0,
      eyeGazePx: 0,
      eyeGazePy: 0,
      smileGlow: 0.2,
    };

    const renderFrame = (now: number) => {
      if (cancelled) {
        return;
      }

      const imgs = imagesRef.current;
      const tick = timelineRef.current.tick(now, 1);

      if (imgs.bg && imgs.bg.complete && imgs.torso && imgs.head) {
        const w = rigMeta.imageWidth;
        const h = rigMeta.imageHeight;
        const st = stateRef.current;
        const tSec = tick.totalAnimationSec;
        const dt = Math.max(0.008, tick.dtSec || 0.016);

        // Live speech viseme sampling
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
            const wave = (Math.sin(tSec * 16) + 1) * 0.5;
            speechEnergy = wave * 0.7;
            nextSpriteKey = wave > 0.65 ? "aa" : wave > 0.3 ? "mid" : "e";
            targetMouthAlpha = 0.35 + wave * 0.5;
          }
        }

        activeSpriteKey = nextSpriteKey;
        const mouthBlend = 1 - Math.exp(-22 * dt);
        smoothedMouthAlpha += (targetMouthAlpha - smoothedMouthAlpha) * mouthBlend;

        const walkElapsedSec = Math.max(0, tSec - walkStartAnimSecRef.current);
        const target = computeCanvasTeacherPose(
          st.behavior,
          st.isSpeaking,
          st.isPaused,
          st.autoWalk,
          tSec,
          walkElapsedSec,
          speechEnergy
        );

        // Frame-rate-independent exponential spring damping (identical feel on 60Hz & 120Hz)
        const lambda = st.isPaused ? 5.5 : 10.5;
        const k = 1 - Math.exp(-lambda * dt);
        (Object.keys(currentPose) as Array<keyof TeacherCanvasPoseChannels>).forEach(
          (ch) => {
            currentPose[ch] += (target[ch] - currentPose[ch]) * k;
          }
        );

        ctx.clearRect(0, 0, w, h);

        // Layer 0: Clean futuristic classroom backdrop + stamped holographic shimmer
        ctx.drawImage(imgs.bg, 0, 0, w, h);
        const holoStamp = stampsRef.current.holo;
        if (holoStamp && !st.isPaused) {
          const holoAlpha = 0.25 + 0.15 * Math.sin(tSec * 2.1);
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = holoAlpha;
          ctx.drawImage(holoStamp, w * 0.72 - 240, h * 0.35 - 240);
          ctx.restore();
        }

        // Stamped floor contact shadow tracking posture horizontally
        const shadowStamp = stampsRef.current.shadow;
        if (shadowStamp) {
          const footCx = 440 + currentPose.bx;
          const footCy = rigMeta.floorBaselineY;
          ctx.save();
          ctx.translate(footCx, footCy);
          ctx.scale(1, 0.24);
          ctx.drawImage(shadowStamp, -82, -82);
          ctx.restore();
        }

        // Layer 1: Articulated legs beneath coat skirt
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

        // Layer 2: Articulated forearms inside elbow sockets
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

        // Layer 3: Torso & glowing collar core stamp
        drawRigLayer(
          ctx,
          imgs.torso,
          rigMeta.layers.torso,
          currentPose.torsoDeg,
          currentPose.bx,
          currentPose.by
        );

        const collarStamp = stampsRef.current.collar;
        if (collarStamp && !st.isPaused && st.behavior.state !== "idle") {
          const auraBase = st.behavior.expression?.warmthAura ?? 0.25;
          const coreAlpha = Math.min(
            0.7,
            auraBase * 0.65 + 0.16 * Math.sin(tSec * 4.4)
          );
          const gx = atlasMeta.neckCoreNormalized.x * w + currentPose.bx;
          const gy = atlasMeta.neckCoreNormalized.y * h + currentPose.by;
          const half = collarStamp.width / 2;
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = coreAlpha;
          ctx.drawImage(collarStamp, gx - half, gy - half);
          ctx.restore();
        }

        // Layer 4: Head + purpose-driven iris gaze + expressive eyebrows + blink + mouth visemes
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

        // Subtle animated iris catchlights shifting behind Mika's glasses toward board vs student
        const eyeRoi = atlasMeta.eyeRoi;
        const leftPupilX = eyeRoi.x + eyeRoi.w * 0.25 + currentPose.eyeGazePx;
        const rightPupilX = eyeRoi.x + eyeRoi.w * 0.75 + currentPose.eyeGazePx;
        const pupilY = eyeRoi.y + eyeRoi.h * 0.52 + currentPose.eyeGazePy;

        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.32)";
        ctx.beginPath();
        ctx.arc(leftPupilX, pupilY, 2.2, 0, Math.PI * 2);
        ctx.arc(rightPupilX, pupilY, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(224, 242, 254, 0.72)";
        ctx.beginPath();
        ctx.arc(leftPupilX + 0.8, pupilY - 0.8, 0.9, 0, Math.PI * 2);
        ctx.arc(rightPupilX + 0.8, pupilY - 0.8, 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Expressive brow accent curves locked inside head coordinates
        if (Math.abs(currentPose.eyebrowOffsetPx) > 0.25) {
          const browY = eyeRoi.y - 2 - currentPose.eyebrowOffsetPx;
          ctx.strokeStyle = "rgba(30, 20, 18, 0.42)";
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(eyeRoi.x + 6, browY + 1);
          ctx.quadraticCurveTo(eyeRoi.x + eyeRoi.w * 0.25, browY - 2, eyeRoi.x + eyeRoi.w * 0.42, browY);
          ctx.moveTo(eyeRoi.x + eyeRoi.w * 0.58, browY);
          ctx.quadraticCurveTo(eyeRoi.x + eyeRoi.w * 0.75, browY - 2, eyeRoi.x + eyeRoi.w - 6, browY + 1);
          ctx.stroke();
        }
        ctx.restore();

        // Natural variable-interval blink
        const blinkInterval = st.behavior.expression?.blinkIntervalMs ?? 3200;
        if (!st.isPaused && now >= nextBlinkAt && blinkEndAt === 0) {
          blinkEndAt = now + 145;
        }
        if (imgs.blink && imgs.blink.complete && blinkEndAt > 0) {
          if (now <= blinkEndAt) {
            const p = (now - (blinkEndAt - 145)) / 145;
            const blinkAlpha = Math.sin(Math.max(0, Math.min(1, p)) * Math.PI);
            if (blinkAlpha > 0.02) {
              ctx.save();
              ctx.globalAlpha = blinkAlpha;
              ctx.drawImage(
                imgs.blink,
                eyeRoi.x,
                eyeRoi.y,
                eyeRoi.w,
                eyeRoi.h
              );
              ctx.restore();
            }
          } else {
            blinkEndAt = 0;
            nextBlinkAt =
              now + Math.max(1800, blinkInterval * 0.7 + Math.random() * 1800);
          }
        }

        // Mouth viseme overlay locked inside head coordinates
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

      if (now - lastPerfWriteAt >= 1000 && containerRef.current) {
        lastPerfWriteAt = now;
        const perf = timelineRef.current.getPerfSummary();
        containerRef.current.dataset.avatarFps = String(perf.avgFps);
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
      ref={containerRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-3xl bg-[#07111f]"
      data-avatar-mode="futuristic-live"
      data-avatar-ready={rigReady ? "true" : "false"}
      data-avatar-state={behavior.state}
      data-avatar-look={behavior.lookTarget}
      data-speaking={isSpeaking && !isPaused ? "true" : "false"}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={rigMeta.bgImageUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-70 blur-[2px]"
      />

      {/* Crisp static fallback while multi-layer assets decode */}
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
              : behavior.state === "listening" ||
                  behavior.state === "thinking" ||
                  behavior.state === "correcting"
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
