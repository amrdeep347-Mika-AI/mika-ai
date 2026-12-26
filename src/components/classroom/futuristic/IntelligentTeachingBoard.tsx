"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Circle,
  Eraser,
  Gauge,
  Highlighter,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  PenTool,
  Pencil,
  Play,
  Redo2,
  RotateCcw,
  Sparkles,
  Square,
  Triangle,
  Type,
  Undo2,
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
import {
  readBrowserHardwareProfile,
  resolvePerformanceBudget,
  type AnimationPolicySpec,
  type DevicePerformanceTier,
} from "@/lib/whiteboard/performanceBudget";
import type { BoardVisualScene } from "@/lib/whiteboard/sceneTypes";
import {
  BOARD_ANNOTATION_COLORS,
  addAnnotationItem,
  adjustBoardZoom,
  clearAnnotations,
  clientPointToBoardLogical,
  compositeAnnotationFrame,
  createInitialAnnotationHistory,
  redoAnnotation,
  renderCommittedAnnotationsCache,
  resetBoardZoom,
  undoAnnotation,
  type BoardAnnotationHistory,
  type BoardAnnotationItem,
  type BoardAnnotationTool,
  type BoardHighlightSignal,
} from "@/lib/whiteboard/boardAnnotationEngine";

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
  highlightSignal?: BoardHighlightSignal | null;
  modalityLabel?: string;
  onStudentAnnotate?: (tool: BoardAnnotationTool, count: number) => void;
  showControls?: boolean;
  compact?: boolean;
}

const TOOL_BUTTONS: Array<{
  id: BoardAnnotationTool;
  label: string;
  Icon: typeof PenTool;
}> = [
  { id: "freehand", label: "Freehand pen", Icon: PenTool },
  { id: "line", label: "Straight line", Icon: Minus },
  { id: "square", label: "Square", Icon: Square },
  { id: "circle", label: "Circle", Icon: Circle },
  { id: "triangle", label: "Triangle", Icon: Triangle },
  { id: "highlight", label: "Highlighter", Icon: Highlighter },
  { id: "label", label: "Add label", Icon: Type },
];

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
  highlightSignal = null,
  modalityLabel,
  onStudentAnnotate,
  showControls = true,
  compact = false,
}: IntelligentTeachingBoardProps) {
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const boardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const annotationCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const committedCacheCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarFillRef = useRef<HTMLDivElement | null>(null);
  const pctBadgeRef = useRef<HTMLSpanElement | null>(null);
  const lastFocusSentRef = useRef<{ x: number; y: number; at: number }>({
    x: 0.5,
    y: 0.5,
    at: 0,
  });

  const [boardFullscreen, setBoardFullscreen] = useState(false);
  const [zoomEnabled, setZoomEnabled] = useState(true);
  const [drawMode, setDrawMode] = useState(false);
  const [activeTool, setActiveTool] = useState<BoardAnnotationTool>("freehand");
  const [activeColor, setActiveColor] = useState<string>(BOARD_ANNOTATION_COLORS[0].hex);
  const [labelDraft, setLabelDraft] = useState("");
  const [annotationHistory, setAnnotationHistory] = useState<BoardAnnotationHistory>(
    createInitialAnnotationHistory
  );
  const draftAnnotationRef = useRef<BoardAnnotationItem | null>(null);
  const drawingActiveRef = useRef(false);
  const [localSpeed, setLocalSpeed] = useState<number>(playbackRate);
  const [localPaused, setLocalPaused] = useState<boolean>(false);
  const [localReplayCount, setLocalReplayCount] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [activePerfTier, setActivePerfTier] =
    useState<DevicePerformanceTier>("full_60fps");
  const perfBudgetRef = useRef<AnimationPolicySpec>(resolvePerformanceBudget({}));
  const hardwareProfileRef = useRef(readBrowserHardwareProfile());
  const lastDrawAtRef = useRef<number>(0);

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

  const rebuildCommittedLayer = useCallback(
    (items: BoardAnnotationItem[]) => {
      const overlay = annotationCanvasRef.current;
      if (!overlay) return;
      if (!committedCacheCanvasRef.current && typeof document !== "undefined") {
        committedCacheCanvasRef.current = document.createElement("canvas");
      }
      const cache = committedCacheCanvasRef.current;
      if (!cache) return;
      if (cache.width !== overlay.width || cache.height !== overlay.height) {
        cache.width = overlay.width;
        cache.height = overlay.height;
      }
      const cacheCtx = cache.getContext("2d");
      if (!cacheCtx) return;
      renderCommittedAnnotationsCache(
        cacheCtx,
        cache.width,
        cache.height,
        items,
        highlightSignal
      );
    },
    [highlightSignal]
  );

  const compositeActiveDraft = useCallback((draft: BoardAnnotationItem | null) => {
    const overlay = annotationCanvasRef.current;
    const ctx = overlay?.getContext("2d");
    if (!overlay || !ctx) return;
    compositeAnnotationFrame(
      ctx,
      overlay.width,
      overlay.height,
      committedCacheCanvasRef.current,
      draft
    );
  }, []);

  // Size Canvas backing resolution responsively without per-frame layout reads
  useEffect(() => {
    const syncCanvasDpr = () => {
      const dpr = Math.min(
        typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
        1.75
      );
      const boardCanvas = boardCanvasRef.current;
      const annotationCanvas = annotationCanvasRef.current;
      if (boardCanvas) {
        const rect = boardCanvas.getBoundingClientRect();
        const targetW = Math.max(760, Math.round((rect.width || 960) * dpr));
        const targetH = Math.max(412, Math.round((rect.height || 520) * dpr));
        if (boardCanvas.width !== targetW || boardCanvas.height !== targetH) {
          boardCanvas.width = targetW;
          boardCanvas.height = targetH;
        }
        if (
          annotationCanvas &&
          (annotationCanvas.width !== targetW || annotationCanvas.height !== targetH)
        ) {
          annotationCanvas.width = targetW;
          annotationCanvas.height = targetH;
          rebuildCommittedLayer(annotationHistory.items);
          compositeActiveDraft(draftAnnotationRef.current);
        }
      }
    };

    syncCanvasDpr();
    window.addEventListener("resize", syncCanvasDpr, { passive: true });
    return () => window.removeEventListener("resize", syncCanvasDpr);
  }, [
    scene.sceneId,
    hasSim,
    boardFullscreen,
    compact,
    annotationHistory.items,
    rebuildCommittedLayer,
    compositeActiveDraft,
  ]);

  // Rebuild committed cache ONLY on add, undo, redo, clear, or highlight signal change
  useEffect(() => {
    rebuildCommittedLayer(annotationHistory.items);
    compositeActiveDraft(draftAnnotationRef.current);
  }, [annotationHistory.items, rebuildCommittedLayer, compositeActiveDraft]);

  // Clear stale annotations when switching to a brand new scene
  useEffect(() => {
    draftAnnotationRef.current = null;
    drawingActiveRef.current = false;
    const resetTimer = window.setTimeout(() => {
      setAnnotationHistory(createInitialAnnotationHistory());
    }, 0);
    return () => window.clearTimeout(resetTimer);
  }, [scene.sceneId]);

  function handleAnnotationPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawMode) return;
    const canvas = annotationCanvasRef.current;
    if (!canvas) return;
    const pt = clientPointToBoardLogical(e.clientX, e.clientY, canvas.getBoundingClientRect());

    if (activeTool === "label") {
      const text = labelDraft.trim() || "Key point";
      const nextItem: BoardAnnotationItem = {
        id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tool: "label",
        color: activeColor,
        position: pt,
        text,
      };
      setAnnotationHistory((prev) => {
        const updated = addAnnotationItem(prev, nextItem);
        onStudentAnnotate?.("label", updated.items.length);
        return updated;
      });
      setLabelDraft("");
      return;
    }

    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore NotFoundError when pointerId is synthetic or released
    }
    drawingActiveRef.current = true;
    const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (activeTool === "freehand" || activeTool === "highlight") {
      draftAnnotationRef.current = {
        id,
        tool: activeTool,
        color: activeColor,
        strokeWidth: 3.2,
        points: [pt],
      };
    } else {
      draftAnnotationRef.current = {
        id,
        tool: activeTool,
        color: activeColor,
        strokeWidth: 3,
        start: pt,
        end: pt,
      };
    }
    compositeActiveDraft(draftAnnotationRef.current);
  }

  function handleAnnotationPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawMode || !drawingActiveRef.current || !draftAnnotationRef.current) return;
    const canvas = annotationCanvasRef.current;
    if (!canvas) return;
    const pt = clientPointToBoardLogical(e.clientX, e.clientY, canvas.getBoundingClientRect());
    const draft = draftAnnotationRef.current;

    if (draft.tool === "freehand" || draft.tool === "highlight") {
      const prevPt = draft.points[draft.points.length - 1];
      if (!prevPt || Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y) >= 2.5) {
        draft.points.push(pt);
      }
    } else if (
      draft.tool === "line" ||
      draft.tool === "circle" ||
      draft.tool === "square" ||
      draft.tool === "triangle"
    ) {
      draft.end = pt;
    }
    // O(1) composite over cached committed layer — zero full-history redraw and zero React re-render!
    compositeActiveDraft(draft);
  }

  function handleAnnotationPointerUp() {
    if (!drawingActiveRef.current) return;
    drawingActiveRef.current = false;
    const finished = draftAnnotationRef.current;
    draftAnnotationRef.current = null;
    if (!finished) return;
    setAnnotationHistory((prev) => {
      const updated = addAnnotationItem(prev, finished);
      onStudentAnnotate?.(finished.tool, updated.items.length);
      return updated;
    });
  }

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

      const budget = perfBudgetRef.current;
      const effectiveStatic = p.reducedMotion || budget.staticInteractivePanels;
      const minFrameGapMs = effectiveStatic
        ? 250
        : budget.drawIntervalMs > 16
          ? budget.drawIntervalMs
          : 0;
      if (minFrameGapMs > 0 && now - lastDrawAtRef.current < minFrameGapMs) {
        rafId = window.requestAnimationFrame(renderLoop);
        return;
      }
      lastDrawAtRef.current = now;

      const tick = ctrl.tick(now, p.effectiveSpeed);
      const timeline = effectiveStatic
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
          p.zoomEnabled && !effectiveStatic && budget.enableTransitions,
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

      // Publish live measured FPS telemetry & re-evaluate Wave 5.4 Performance Budget every ~1s
      if (now - lastPerfReportAt >= 900 && boardContainerRef.current) {
        lastPerfReportAt = now;
        const summary = ctrl.getPerfSummary();
        const hw = hardwareProfileRef.current;
        const nextBudget = resolvePerformanceBudget({
          prefersReducedMotion: p.reducedMotion || hw.prefersReducedMotion,
          perfSummary: summary,
          hardwareConcurrency: hw.hardwareConcurrency,
          deviceMemoryGb: hw.deviceMemoryGb,
          previousTier: perfBudgetRef.current.tier,
        });
        const prevTier = perfBudgetRef.current.tier;
        perfBudgetRef.current = nextBudget;
        boardContainerRef.current.dataset.measuredFps = String(summary.avgFps);
        boardContainerRef.current.dataset.p95FrameMs = String(summary.p95FrameMs);
        boardContainerRef.current.dataset.droppedFrames = String(summary.droppedFrames);
        boardContainerRef.current.dataset.performanceTier = nextBudget.tier;
        if (nextBudget.tier !== prevTier) {
          setActivePerfTier(nextBudget.tier);
        }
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
          {modalityLabel && (
            <span
              data-testid="board-modality-badge"
              className="hidden rounded-full border border-indigo-300/25 bg-indigo-400/10 px-2.5 py-1 text-[10px] font-bold text-indigo-200 sm:inline-flex"
            >
              {modalityLabel}
            </span>
          )}
          {activePerfTier !== "full_60fps" && (
            <span
              data-testid="board-perf-tier-badge"
              className="rounded-full border border-amber-300/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold text-amber-200"
            >
              {activePerfTier === "reduced_motion_static"
                ? "Static Mode"
                : "Balanced 30 FPS"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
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
                data-testid="board-draw-toggle-btn"
                aria-pressed={drawMode}
                onClick={() => setDrawMode((v) => !v)}
                className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold transition ${
                  drawMode
                    ? "border-cyan-300 bg-cyan-400 text-slate-950"
                    : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/35"
                }`}
              >
                <PenTool size={11} />
                <span className="hidden sm:inline">{drawMode ? "Drawing ON" : "Draw"}</span>
              </button>
              <button
                type="button"
                onClick={() => setAnnotationHistory((prev) => adjustBoardZoom(prev, -0.15))}
                aria-label="Zoom out board"
                title="Zoom out board"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-cyan-300/30 hover:text-white"
              >
                <ZoomOut size={12} />
              </button>
              {annotationHistory.zoomScale !== 1 && (
                <button
                  type="button"
                  onClick={() => setAnnotationHistory((prev) => resetBoardZoom(prev))}
                  aria-label="Reset board zoom"
                  className="rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200"
                >
                  {Math.round(annotationHistory.zoomScale * 100)}%
                </button>
              )}
              <button
                type="button"
                onClick={() => setAnnotationHistory((prev) => adjustBoardZoom(prev, 0.15))}
                aria-label="Zoom in board"
                title="Zoom in board"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-cyan-300/30 hover:text-white"
              >
                <ZoomIn size={12} />
              </button>
              <button
                type="button"
                onClick={() => setZoomEnabled((z) => !z)}
                aria-label={zoomEnabled ? "Disable auto focus zoom" : "Enable auto focus zoom"}
                title={zoomEnabled ? "Auto-focus camera ON" : "Auto-focus camera OFF"}
                className={`hidden h-7 items-center rounded-lg border px-2 text-[10px] font-bold transition sm:inline-flex ${
                  zoomEnabled
                    ? "border-cyan-300/30 bg-cyan-400/15 text-cyan-200"
                    : "border-white/10 bg-white/[0.04] text-slate-400"
                }`}
              >
                Focus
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

      {/* Wave 3 Interactive Drawing & Annotation Toolbar */}
      {showControls && drawMode && (
        <div
          data-testid="board-annotation-toolbar"
          role="toolbar"
          aria-label="Teaching board drawing tools"
          className="relative z-10 mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-300/25 bg-slate-950/80 px-2.5 py-2 text-[10px]"
        >
          <div className="flex flex-wrap items-center gap-1">
            {TOOL_BUTTONS.map(({ id, label, Icon }) => {
              const active = activeTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`board-tool-${id}`}
                  aria-label={label}
                  aria-pressed={active}
                  title={label}
                  onClick={() => setActiveTool(id)}
                  className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 font-bold transition ${
                    active
                      ? "border-cyan-300 bg-cyan-400/20 text-cyan-100"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-cyan-300/30"
                  }`}
                >
                  <Icon size={12} />
                  <span className="hidden md:inline">{label.split(" ")[0]}</span>
                </button>
              );
            })}
            {activeTool === "label" && (
              <input
                type="text"
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                placeholder="Label text, then click board..."
                aria-label="Board annotation label text"
                maxLength={48}
                className="h-7 w-44 rounded-lg border border-cyan-300/30 bg-slate-900/90 px-2 text-[11px] text-white placeholder:text-slate-400 focus:border-cyan-300 focus:outline-none"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1" role="group" aria-label="Chalk color">
              {BOARD_ANNOTATION_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={c.label}
                  aria-pressed={activeColor === c.hex}
                  onClick={() => setActiveColor(c.hex)}
                  style={{ backgroundColor: c.hex }}
                  className={`h-4 w-4 rounded-full transition ${
                    activeColor === c.hex
                      ? "ring-2 ring-white ring-offset-2 ring-offset-slate-950"
                      : "opacity-75 hover:opacity-100"
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              data-testid="board-undo-btn"
              disabled={annotationHistory.items.length === 0}
              onClick={() => setAnnotationHistory(undoAnnotation)}
              aria-label="Undo drawing"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 font-bold text-slate-200 hover:border-cyan-300/30 disabled:opacity-40"
            >
              <Undo2 size={11} />
              <span>Undo</span>
            </button>
            <button
              type="button"
              data-testid="board-redo-btn"
              disabled={annotationHistory.redoStack.length === 0}
              onClick={() => setAnnotationHistory(redoAnnotation)}
              aria-label="Redo drawing"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 font-bold text-slate-200 hover:border-cyan-300/30 disabled:opacity-40"
            >
              <Redo2 size={11} />
              <span>Redo</span>
            </button>
            <button
              type="button"
              data-testid="board-clear-annotations-btn"
              disabled={annotationHistory.items.length === 0}
              onClick={() => setAnnotationHistory(clearAnnotations)}
              aria-label="Clear annotations"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2 font-bold text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
            >
              <Eraser size={11} />
              <span>Clear</span>
            </button>
          </div>
        </div>
      )}

      {/* Unified High-DPI Holographic Whiteboard Stage (Illuminated Diagram + Live Chalk Notes + Interactive Overlay) */}
      <div
        className={`relative z-10 w-full overflow-hidden rounded-xl border border-cyan-300/20 bg-[#050e20]/95 shadow-[inset_0_0_50px_rgba(34,211,238,0.06)] ${
          boardFullscreen ? "flex-1" : compact ? "aspect-[16/8]" : "aspect-[16/9]"
        }`}
      >
        <div
          style={{
            transform: `scale(${annotationHistory.zoomScale})`,
            transformOrigin: "center center",
          }}
          className="relative h-full w-full transition-transform duration-200 motion-reduce:transition-none"
        >
          <canvas
            ref={boardCanvasRef}
            role="img"
            aria-label={`Live drawing board for ${scene.title}`}
            className="block h-full w-full select-none"
          />
          <canvas
            ref={annotationCanvasRef}
            data-testid="board-annotation-canvas"
            data-annotation-count={String(annotationHistory.items.length)}
            onPointerDown={handleAnnotationPointerDown}
            onPointerMove={handleAnnotationPointerMove}
            onPointerUp={handleAnnotationPointerUp}
            onPointerCancel={handleAnnotationPointerUp}
            aria-label="Interactive student annotation layer"
            className={`absolute inset-0 block h-full w-full select-none ${
              drawMode
                ? "pointer-events-auto cursor-crosshair touch-none"
                : "pointer-events-none"
            }`}
          />
        </div>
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
