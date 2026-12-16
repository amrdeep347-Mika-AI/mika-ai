"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Gauge,
  Maximize2,
  Minimize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  clamp01,
  computeSpeechSyncProgress,
  type MeasuredTextBox,
} from "@/lib/whiteboard/geometryMath";
import { renderUnifiedBoardSceneCanvas } from "@/lib/whiteboard/canvasBoardRenderer";
import { LessonTimelineController } from "@/lib/whiteboard/timelineController";
import type { BoardVisualScene } from "@/lib/whiteboard/sceneTypes";

export interface IntelligentTeachingBoardProps {
  scene: BoardVisualScene;
  extraNoteLines?: string[];
  speechLines?: string[];
  speechLineIndex?: number;
  speechWordIndex?: number;
  durationSec?: number;
  isSpeaking?: boolean;
  isPaused?: boolean;
  voiceEnabled?: boolean;
  playbackRate?: number;
  replayTrigger?: number;
  hasBoundaryEvents?: boolean;
  onTogglePause?: () => void;
  onReplayExplanation?: () => void;
  onSpeedChange?: (speed: number) => void;
  onBoardComplete?: () => void;
  onFocusPointChange?: (point: { x: number; y: number }) => void;
  showControls?: boolean;
  compact?: boolean;
}

export function IntelligentTeachingBoard({
  scene,
  extraNoteLines = [],
  speechLines = [],
  speechLineIndex = 0,
  speechWordIndex = 0,
  durationSec = 14,
  isSpeaking = false,
  isPaused = false,
  voiceEnabled = true,
  playbackRate = 1,
  replayTrigger = 0,
  hasBoundaryEvents = false,
  onTogglePause,
  onReplayExplanation,
  onSpeedChange,
  onBoardComplete,
  onFocusPointChange,
  showControls = true,
  compact = false,
}: IntelligentTeachingBoardProps) {
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const boardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarFillRef = useRef<HTMLDivElement | null>(null);
  const pctBadgeRef = useRef<HTMLSpanElement | null>(null);
  const lastFocusSentRef = useRef<{ x: number; y: number; at: number }>({
    x: 0.5,
    y: 0.5,
    at: 0,
  });

  const [boardFullscreen, setBoardFullscreen] = useState(false);
  const [zoomEnabled, setZoomEnabled] = useState(true);
  const [localSpeed, setLocalSpeed] = useState<number>(playbackRate);
  const [localPaused, setLocalPaused] = useState<boolean>(false);
  const [localReplayCount, setLocalReplayCount] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  // Coarse UI-only state updated strictly on discrete transitions (NOT every animation frame!)
  const [uiStatus, setUiStatus] = useState<{
    caption: string;
    syncSource: "speech-boundary" | "speech-timeline" | "board-playback";
    completed: boolean;
  }>({
    caption: scene.title,
    syncSource: "board-playback",
    completed: false,
  });

  const controllerRef = useRef<LessonTimelineController>(
    new LessonTimelineController()
  );
  const measuredBoxesRef = useRef<Record<string, MeasuredTextBox>>({});
  const completionNotifiedRef = useRef<string>("");
  const lastUiCommitAtRef = useRef<number>(0);
  const lastCaptionRef = useRef<string>(scene.title);

  const effectiveSpeed = onSpeedChange ? playbackRate : localSpeed;
  const effectivePaused = onTogglePause ? isPaused : localPaused;
  const hasSim = Boolean(scene.simulationSpec);
  const syncKey = `${scene.sceneId}:${speechLineIndex}:${replayTrigger}:${localReplayCount}`;

  // Store fast-changing props in ref so RAF never tears down or allocates closures mid-speech
  const livePropsRef = useRef({
    scene,
    extraNoteLines,
    speechLines,
    speechLineIndex,
    speechWordIndex,
    durationSec,
    effectiveSpeed,
    isSpeaking,
    effectivePaused,
    voiceEnabled,
    hasBoundaryEvents,
    zoomEnabled,
    reducedMotion,
    syncKey,
    replayTrigger,
    localReplayCount,
    onBoardComplete,
    onFocusPointChange,
  });

  useEffect(() => {
    livePropsRef.current = {
      scene,
      extraNoteLines,
      speechLines,
      speechLineIndex,
      speechWordIndex,
      durationSec,
      effectiveSpeed,
      isSpeaking,
      effectivePaused,
      voiceEnabled,
      hasBoundaryEvents,
      zoomEnabled,
      reducedMotion,
      syncKey,
      replayTrigger,
      localReplayCount,
      onBoardComplete,
      onFocusPointChange,
    };
  }, [
    scene,
    extraNoteLines,
    speechLines,
    speechLineIndex,
    speechWordIndex,
    durationSec,
    effectiveSpeed,
    isSpeaking,
    effectivePaused,
    voiceEnabled,
    hasBoundaryEvents,
    zoomEnabled,
    reducedMotion,
    syncKey,
    replayTrigger,
    localReplayCount,
    onBoardComplete,
    onFocusPointChange,
  ]);

  // Reset measured text cache & timeline key per scene change
  useEffect(() => {
    measuredBoxesRef.current = {};
    completionNotifiedRef.current = "";
    lastCaptionRef.current = scene.title;
    controllerRef.current.setSyncKey(syncKey);
  }, [scene.sceneId, scene.title, syncKey, replayTrigger, localReplayCount]);

  useEffect(() => {
    controllerRef.current.setPaused(effectivePaused);
  }, [effectivePaused]);

  // Reduced motion preference
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    const timer = window.setTimeout(sync, 0);
    mq.addEventListener?.("change", sync);
    return () => {
      window.clearTimeout(timer);
      mq.removeEventListener?.("change", sync);
    };
  }, []);

  // Pause RAF cleanly when scrolled offscreen or browser tab hidden
  useEffect(() => {
    const el = boardContainerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          controllerRef.current.setInView(
            entries.some((entry) => entry.isIntersecting)
          );
        },
        { threshold: 0.05 }
      );
      observer.observe(el);
    }

    const onVisibility = () => {
      controllerRef.current.setTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Fullscreen change listener
  useEffect(() => {
    const onFsChange = () => {
      setBoardFullscreen(
        Boolean(
          boardContainerRef.current &&
            document.fullscreenElement === boardContainerRef.current
        )
      );
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Size Canvas backing resolution responsively without per-frame layout reads
  useEffect(() => {
    const syncCanvasDpr = () => {
      const dpr = Math.min(
        typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
        1.75
      );
      const boardCanvas = boardCanvasRef.current;
      if (boardCanvas) {
        const rect = boardCanvas.getBoundingClientRect();
        const targetW = Math.max(760, Math.round((rect.width || 960) * dpr));
        const targetH = Math.max(412, Math.round((rect.height || 520) * dpr));
        if (boardCanvas.width !== targetW || boardCanvas.height !== targetH) {
          boardCanvas.width = targetW;
          boardCanvas.height = targetH;
        }
      }
    };

    syncCanvasDpr();
    window.addEventListener("resize", syncCanvasDpr, { passive: true });
    return () => window.removeEventListener("resize", syncCanvasDpr);
  }, [scene.sceneId, hasSim, boardFullscreen, compact]);

  // Single unified 60 FPS Canvas + Imperative DOM RAF loop (ZERO React renders per frame!)
  useEffect(() => {
    let rafId = 0;
    let cancelled = false;
    let lastPerfReportAt = performance.now();

    const renderLoop = (now: number) => {
      if (cancelled) return;
      const p = livePropsRef.current;
      const ctrl = controllerRef.current;
      ctrl.setSyncKey(p.syncKey);

      const tick = ctrl.tick(now, p.effectiveSpeed);
      const timeline = p.reducedMotion
        ? {
            overallProgress: 1,
            activeLineProgress: 1,
            syncSource: "board-playback" as const,
            completed: true,
          }
        : computeSpeechSyncProgress({
            speechLines: p.speechLines,
            speechLineIndex: p.speechLineIndex,
            speechWordIndex: p.speechWordIndex,
            elapsedLineMs: tick.elapsedLineMs,
            durationSec: p.durationSec,
            playbackRate: p.effectiveSpeed,
            isSpeaking: p.isSpeaking,
            isPaused: p.effectivePaused,
            voiceEnabled: p.voiceEnabled,
            hasBoundaryEvents: p.hasBoundaryEvents,
          });

      const progress = clamp01(timeline.overallProgress);
      const boardCanvas = boardCanvasRef.current;
      const boardCtx = boardCanvas?.getContext("2d");

      let evaluatedMarkerCaption = p.scene.title;
      if (boardCanvas && boardCtx) {
        const unified = renderUnifiedBoardSceneCanvas(
          boardCtx,
          boardCanvas.width,
          boardCanvas.height,
          p.scene,
          progress,
          tick.totalAnimationSec,
          p.zoomEnabled && !p.reducedMotion,
          measuredBoxesRef.current,
          p.extraNoteLines
        );
        evaluatedMarkerCaption = unified.caption || p.scene.title;

        // Expose stylus coordinates directly without React reconciliation
        if (boardContainerRef.current) {
          boardContainerRef.current.dataset.progress = String(Math.round(progress * 100));
          boardContainerRef.current.dataset.markerX = String(Math.round(unified.markerX));
          boardContainerRef.current.dataset.markerY = String(Math.round(unified.markerY));
        }

        // Throttled normalized board focus emission so Mika looks & points at active board area
        if (
          p.onFocusPointChange &&
          now - lastFocusSentRef.current.at > 420 &&
          Math.hypot(
            unified.focusX - lastFocusSentRef.current.x,
            unified.focusY - lastFocusSentRef.current.y
          ) >= 0.14
        ) {
          lastFocusSentRef.current = { x: unified.focusX, y: unified.focusY, at: now };
          p.onFocusPointChange({ x: unified.focusX, y: unified.focusY });
        }
      }

      // GPU-composited progress bar scaleX (zero layout reflow!)
      if (progressBarFillRef.current) {
        progressBarFillRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
      const pctInt = Math.round(progress * 100);
      if (pctBadgeRef.current) {
        pctBadgeRef.current.textContent = `${pctInt}%`;
      }

      // Notify completion once per scene+replay
      const completeKey = `${p.scene.sceneId}-${p.replayTrigger}-${p.localReplayCount}`;
      if (timeline.completed && completionNotifiedRef.current !== completeKey) {
        completionNotifiedRef.current = completeKey;
        p.onBoardComplete?.();
      }

      // Low-frequency React UI commit ONLY when discrete caption/completion changes
      const captionChanged = evaluatedMarkerCaption !== lastCaptionRef.current;
      if (
        (captionChanged && now - lastUiCommitAtRef.current > 240) ||
        timeline.completed
      ) {
        lastCaptionRef.current = evaluatedMarkerCaption;
        lastUiCommitAtRef.current = now;
        setUiStatus((prev) =>
          prev.caption === evaluatedMarkerCaption &&
          prev.syncSource === timeline.syncSource &&
          prev.completed === timeline.completed
            ? prev
            : {
                caption: evaluatedMarkerCaption,
                syncSource: timeline.syncSource,
                completed: timeline.completed,
              }
        );
      }

      // Publish live measured FPS telemetry every ~1s to DOM attribute without React render
      if (now - lastPerfReportAt >= 900 && boardContainerRef.current) {
        lastPerfReportAt = now;
        const summary = ctrl.getPerfSummary();
        boardContainerRef.current.dataset.measuredFps = String(summary.avgFps);
        boardContainerRef.current.dataset.p95FrameMs = String(summary.p95FrameMs);
        boardContainerRef.current.dataset.droppedFrames = String(summary.droppedFrames);
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  async function handleToggleBoardFullscreen() {
    if (typeof document === "undefined" || !boardContainerRef.current) return;
    try {
      if (document.fullscreenElement === boardContainerRef.current) {
        await document.exitFullscreen?.();
      } else {
        await boardContainerRef.current.requestFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial in restricted browsers
    }
  }

  function handleReplayDrawing() {
    setLocalPaused(false);
    controllerRef.current.resetLineClock();
    setLocalReplayCount((c) => c + 1);
  }

  function handleCycleSpeed(speed: number) {
    setLocalSpeed(speed);
    onSpeedChange?.(speed);
  }

  return (
    <div
      ref={boardContainerRef}
      data-testid="intelligent-teaching-board"
      data-scene-id={scene.sceneId}
      data-progress="0"
      data-simulation-kind={scene.simulationSpec?.kind ?? "none"}
      className={`relative overflow-hidden rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-[#06152c]/95 via-[#071124]/98 to-[#0b1933]/95 shadow-[inset_0_0_45px_rgba(34,211,238,0.06)] ${
        boardFullscreen ? "flex h-screen w-screen flex-col justify-between p-5" : "p-3 sm:p-4"
      }`}
    >
      {/* Subtle Blueprint Grid */}
      <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(103,232,249,0.09)_1px,transparent_1px),linear-gradient(90deg,rgba(103,232,249,0.09)_1px,transparent_1px)] [background-size:28px_28px]" />

      {/* Top Board Telemetry Strip */}
      <div className="relative z-10 mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-cyan-200">
            <Pencil size={11} />
            {uiStatus.caption || scene.title}
          </span>
          <span
            data-testid="board-sync-badge"
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-bold text-slate-300"
          >
            <Sparkles size={10} className="text-cyan-300" />
            {effectivePaused
              ? "Paused"
              : uiStatus.completed
                ? "Drawing Complete"
                : uiStatus.syncSource === "speech-boundary"
                  ? "Voice Word Sync"
                  : uiStatus.syncSource === "speech-timeline"
                    ? "Speech Timeline Sync"
                    : "Board Playback"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            ref={pctBadgeRef}
            className="font-mono text-[10px] font-bold text-cyan-200/80"
          >
            0%
          </span>
          {showControls && (
            <>
              <button
                type="button"
                onClick={() => setZoomEnabled((z) => !z)}
                aria-label={zoomEnabled ? "Disable camera focus zoom" : "Enable camera focus zoom"}
                title={zoomEnabled ? "Auto-focus zoom ON" : "Auto-focus zoom OFF"}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                  zoomEnabled
                    ? "border-cyan-300/30 bg-cyan-400/15 text-cyan-200"
                    : "border-white/10 bg-white/[0.04] text-slate-400"
                }`}
              >
                {zoomEnabled ? <ZoomIn size={12} /> : <ZoomOut size={12} />}
              </button>
              <button
                type="button"
                onClick={handleToggleBoardFullscreen}
                aria-label={boardFullscreen ? "Exit board fullscreen" : "Fullscreen board"}
                title={boardFullscreen ? "Exit board fullscreen" : "Fullscreen board"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-cyan-300/30 hover:text-white"
              >
                {boardFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Unified High-DPI Holographic Whiteboard Stage (Illuminated Diagram + Live Chalk Notes) */}
      <div
        className={`relative z-10 w-full overflow-hidden rounded-xl border border-cyan-300/20 bg-[#050e20]/95 shadow-[inset_0_0_50px_rgba(34,211,238,0.06)] ${
          boardFullscreen ? "flex-1" : compact ? "aspect-[16/8]" : "aspect-[16/9]"
        }`}
      >
        <canvas
          ref={boardCanvasRef}
          role="img"
          aria-label={`Live drawing board for ${scene.title}`}
          className="block h-full w-full select-none"
        />
      </div>

      {/* Live GPU-Composited Drawing Timeline & Board Controls */}
      <div className="relative z-10 mt-2.5 space-y-2">
        <div
          aria-label="Drawing progress"
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/90"
        >
          <div
            ref={progressBarFillRef}
            style={{ transform: "scaleX(0)" }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 will-change-transform motion-reduce:transition-none"
          />
        </div>

        {showControls && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="board-pause-btn"
                onClick={() => {
                  if (onTogglePause) onTogglePause();
                  else setLocalPaused((p) => !p);
                }}
                className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 transition ${
                  effectivePaused
                    ? "border-cyan-300/35 bg-cyan-400/15 text-cyan-200"
                    : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/25"
                }`}
              >
                {effectivePaused ? <Play size={11} /> : <Pause size={11} />}
                <span>{effectivePaused ? "Resume" : "Pause"}</span>
              </button>

              <button
                type="button"
                data-testid="board-replay-drawing-btn"
                onClick={handleReplayDrawing}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-slate-200 transition hover:border-cyan-300/25 hover:text-white"
              >
                <RotateCcw size={11} />
                <span>Replay Drawing</span>
              </button>

              {onReplayExplanation && (
                <button
                  type="button"
                  data-testid="board-replay-explanation-btn"
                  onClick={() => {
                    handleReplayDrawing();
                    onReplayExplanation();
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-2.5 text-cyan-100 transition hover:bg-cyan-400/20"
                >
                  <RotateCcw size={11} />
                  <span>Replay Explanation</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-0.5">
              <span className="inline-flex items-center gap-1 px-1.5 text-slate-400">
                <Gauge size={11} />
                Speed
              </span>
              {[0.75, 1, 1.25].map((speed) => {
                const active = Math.abs(effectiveSpeed - speed) < 0.05;
                return (
                  <button
                    key={speed}
                    type="button"
                    data-testid={`board-speed-${speed}`}
                    onClick={() => handleCycleSpeed(speed)}
                    className={`rounded-md px-2 py-0.5 transition ${
                      active
                        ? "bg-cyan-400 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {speed}x
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export { IntelligentTeachingBoard as AnimatedBoard };
