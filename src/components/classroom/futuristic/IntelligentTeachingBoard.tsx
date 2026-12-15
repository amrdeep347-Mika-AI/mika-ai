"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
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
  buildArcSvgPath,
  clamp01,
  computeArrowheadPoints,
  computeRightAngleCornerPoints,
  computeSpeechSyncProgress,
  computeTickMarkLines,
  estimateTextBox,
  evaluateSceneAtProgress,
  resolveHighlightBoxRect,
  sampleLine,
  samplePolyline,
  type MeasuredTextBox,
} from "@/lib/whiteboard/geometryMath";
import type {
  BoardStrokePrimitive,
  BoardVisualScene,
  TimedBoardItem,
} from "@/lib/whiteboard/sceneTypes";

function ProgressiveSvgText({
  boardUid,
  itemId,
  p,
  localProgress,
  measuredBox,
  onMeasure,
}: {
  boardUid: string;
  itemId: string;
  p: Extract<BoardStrokePrimitive, { kind: "text" }>;
  localProgress: number;
  measuredBox?: MeasuredTextBox;
  onMeasure: (id: string, box: MeasuredTextBox) => void;
}) {
  const [measuredWidths, setMeasuredWidths] = useState<Record<string, number>>({});
  const textRef = useRef<SVGTextElement | null>(null);

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || typeof el.getBBox !== "function") return;
    const raw = el.getBBox();
    if (!Number.isFinite(raw.width) || raw.width <= 0) return;

    const rawW = Math.round(raw.width * 10) / 10;
    const clampedW = p.maxWidth ? Math.min(rawW, p.maxWidth) : rawW;
    setMeasuredWidths((prev) =>
      prev[itemId] === rawW ? prev : { ...prev, [itemId]: rawW }
    );

    const alignX =
      p.align === "middle"
        ? p.x - clampedW / 2
        : p.align === "end"
          ? p.x - clampedW
          : p.x;
    onMeasure(itemId, {
      x: Math.round(Math.max(16, alignX) * 10) / 10,
      y: Math.round(raw.y * 10) / 10,
      width: Math.round(clampedW * 10) / 10,
      height: Math.round(raw.height * 10) / 10,
    });
  }, [itemId, p.text, p.fontSize, p.fontWeight, p.align, p.x, p.y, p.maxWidth, onMeasure]);

  const rawWidth = measuredWidths[itemId];
  const needsCompress = Boolean(p.maxWidth && rawWidth && rawWidth > p.maxWidth);
  const box = measuredBox ?? estimateTextBox(p);
  const t = clamp01(localProgress);
  const writeT = p.underline ? clamp01(t / 0.78) : t;
  const underlineT = p.underline ? clamp01((t - 0.78) / 0.22) : 0;
  const safeId = `${boardUid}-${itemId}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const clipW = Math.max(0, (box.width + 4) * writeT);

  return (
    <g>
      <defs>
        <clipPath id={`txt-clip-${safeId}`}>
          <rect
            x={box.x - 2}
            y={box.y - 6}
            width={clipW}
            height={box.height + 14}
          />
        </clipPath>
      </defs>
      <text
        ref={textRef}
        x={p.x}
        y={p.y}
        fill={p.color}
        fontSize={p.fontSize ?? 18}
        fontWeight={p.fontWeight ?? 700}
        textAnchor={p.align ?? "start"}
        textLength={needsCompress && p.maxWidth ? p.maxWidth : undefined}
        lengthAdjust={needsCompress ? "spacingAndGlyphs" : undefined}
        clipPath={`url(#txt-clip-${safeId})`}
      >
        {p.text}
      </text>
      {p.underline && underlineT > 0.005 && (
        <line
          x1={box.x}
          y1={p.y + 8}
          x2={box.x + box.width * underlineT}
          y2={p.y + 8}
          stroke={p.isAnswer ? "#34d399" : "#22d3ee"}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

export interface IntelligentTeachingBoardProps {
  scene: BoardVisualScene;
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
  showControls?: boolean;
  compact?: boolean;
}

function renderProgressivePrimitive(
  item: TimedBoardItem,
  localProgress: number,
  isActive: boolean,
  boardUid: string,
  measuredBoxes: Record<string, MeasuredTextBox>,
  onMeasureText: (id: string, box: MeasuredTextBox) => void
) {
  if (localProgress <= 0.002) return null;
  const p = item.primitive;
  const t = clamp01(localProgress);

  switch (p.kind) {
    case "line": {
      const tip = sampleLine(p.x1, p.y1, p.x2, p.y2, t);
      const midX = (p.x1 + p.x2) / 2 + (p.labelOffset?.x ?? 0);
      const midY = (p.y1 + p.y2) / 2 + (p.labelOffset?.y ?? 0);
      const ticks =
        p.tickCount && t >= 0.8
          ? computeTickMarkLines(p.x1, p.y1, p.x2, p.y2, p.tickCount)
          : [];

      return (
        <g key={item.id}>
          <line
            x1={p.x1}
            y1={p.y1}
            x2={tip.x}
            y2={tip.y}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth ?? 3.5}
            strokeLinecap="round"
            strokeDasharray={p.dashed ? "8 6" : undefined}
          />
          {ticks.map((tk, idx) => (
            <line
              key={`${item.id}-tick-${idx}`}
              x1={tk.x1}
              y1={tk.y1}
              x2={tk.x2}
              y2={tk.y2}
              stroke="#34d399"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          ))}
          {p.label && t >= 0.45 && (
            <text
              x={midX}
              y={midY}
              fill="#e2e8f0"
              fontSize={13}
              fontWeight={800}
              textAnchor="middle"
              dominantBaseline="middle"
              opacity={Math.min(1, (t - 0.45) / 0.25)}
            >
              {p.label}
            </text>
          )}
        </g>
      );
    }

    case "polyline": {
      const sampled = samplePolyline(p.points, Boolean(p.closed), t);
      const ptsAttr = sampled.drawnPoints
        .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
        .join(" ");
      return (
        <g key={item.id}>
          {p.closed && p.fill && t >= 0.85 && (
            <polygon
              points={p.points
                .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
                .join(" ")}
              fill={p.fill}
              opacity={Math.min(1, (t - 0.85) / 0.15)}
            />
          )}
          <polyline
            points={ptsAttr}
            fill="none"
            stroke={p.stroke}
            strokeWidth={p.strokeWidth ?? 3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={p.dashed ? "8 6" : undefined}
          />
        </g>
      );
    }

    case "circle": {
      const start = p.startAngleDeg ?? -90;
      const sweep = p.sweepAngleDeg ?? 360;
      const arc = buildArcSvgPath(p.cx, p.cy, p.r, start, start + sweep, t);
      return (
        <g key={item.id}>
          {p.fill && t >= 0.8 && (
            <circle
              cx={p.cx}
              cy={p.cy}
              r={p.r}
              fill={p.fill}
              opacity={Math.min(1, (t - 0.8) / 0.2)}
            />
          )}
          <path
            d={arc.d}
            fill="none"
            stroke={p.stroke}
            strokeWidth={p.strokeWidth ?? 3.5}
            strokeLinecap="round"
          />
          {p.showCenterDot && (
            <circle cx={p.cx} cy={p.cy} r={3.5} fill="#facc15" />
          )}
          {p.centerLabel && t >= 0.55 && (
            <text
              x={p.cx}
              y={p.cy + 4}
              fill="#f8fafc"
              fontSize={13}
              fontWeight={800}
              textAnchor="middle"
              opacity={Math.min(1, (t - 0.55) / 0.25)}
            >
              {p.centerLabel}
            </text>
          )}
        </g>
      );
    }

    case "arc": {
      const arc = buildArcSvgPath(
        p.cx,
        p.cy,
        p.r,
        p.startAngleDeg,
        p.endAngleDeg,
        t
      );
      const midDeg = (p.startAngleDeg + p.endAngleDeg) / 2;
      const midRad = (midDeg * Math.PI) / 180;
      const lx = p.cx + (p.r + 16) * Math.cos(midRad);
      const ly = p.cy + (p.r + 16) * Math.sin(midRad);

      return (
        <g key={item.id}>
          <path
            d={arc.d}
            fill={p.fill ?? "none"}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth ?? 2.5}
            strokeLinecap="round"
          />
          {p.label && t >= 0.7 && (
            <text
              x={lx}
              y={ly}
              fill={p.stroke}
              fontSize={12}
              fontWeight={800}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {p.label}
            </text>
          )}
        </g>
      );
    }

    case "rightAngle": {
      const pts = computeRightAngleCornerPoints(
        p.vx,
        p.vy,
        p.angle1Deg,
        p.angle2Deg,
        p.size ?? 14
      );
      const sampled = samplePolyline(pts, false, t);
      return (
        <polyline
          key={item.id}
          points={sampled.drawnPoints
            .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
            .join(" ")}
          fill="none"
          stroke={p.stroke}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    case "arrow": {
      const tip = sampleLine(p.x1, p.y1, p.x2, p.y2, t);
      const head =
        t >= 0.3 ? computeArrowheadPoints(p.x1, p.y1, tip.x, tip.y, 10) : "";
      const mx = (p.x1 + p.x2) / 2 + (p.labelOffset?.x ?? 0);
      const my = (p.y1 + p.y2) / 2 + (p.labelOffset?.y ?? 0);

      return (
        <g key={item.id}>
          <line
            x1={p.x1}
            y1={p.y1}
            x2={tip.x}
            y2={tip.y}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth ?? 3}
            strokeLinecap="round"
          />
          {head && <polygon points={head} fill={p.stroke} />}
          {p.label && t >= 0.6 && (
            <text
              x={mx}
              y={my}
              fill="#fef08a"
              fontSize={12}
              fontWeight={800}
              textAnchor="middle"
              opacity={Math.min(1, (t - 0.6) / 0.25)}
            >
              {p.label}
            </text>
          )}
        </g>
      );
    }

    case "text": {
      return (
        <ProgressiveSvgText
          key={item.id}
          boardUid={boardUid}
          itemId={item.id}
          p={p}
          localProgress={t}
          measuredBox={measuredBoxes[item.id]}
          onMeasure={onMeasureText}
        />
      );
    }

    case "highlightBox": {
      const rect = resolveHighlightBoxRect(p, measuredBoxes);
      const perim = 2 * (rect.width + rect.height);
      const dashOffset = perim * (1 - t);
      return (
        <g key={item.id}>
          <rect
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.height}
            rx={p.rx ?? 10}
            fill={t >= 0.55 ? p.fill ?? "rgba(34,211,238,0.1)" : "none"}
            stroke={p.stroke}
            strokeWidth={isActive ? 2.8 : 2.2}
            strokeDasharray={perim}
            strokeDashoffset={dashOffset}
          />
          {p.label && t >= 0.6 && (
            <text
              x={rect.x + rect.width / 2}
              y={rect.y - 8}
              fill={p.stroke}
              fontSize={12}
              fontWeight={800}
              textAnchor="middle"
              opacity={Math.min(1, (t - 0.6) / 0.3)}
            >
              {p.label}
            </text>
          )}
        </g>
      );
    }

    case "fractionBar": {
      const segW = p.width / Math.max(1, p.denominator);
      const frameT = clamp01(t / 0.3);
      const shadeT = clamp01((t - 0.3) / 0.7);
      const shadedCount = Math.floor(p.numerator * shadeT + 0.0001);
      const partialFrac = p.numerator * shadeT - shadedCount;

      return (
        <g key={item.id}>
          <rect
            x={p.x}
            y={p.y}
            width={p.width * frameT}
            height={p.height}
            rx={10}
            fill="rgba(15, 23, 42, 0.72)"
            stroke={p.stroke}
            strokeWidth={2.8}
          />
          {Array.from({ length: p.denominator }).map((_, idx) => {
            const sx = p.x + idx * segW;
            const fillRatio =
              idx < shadedCount ? 1 : idx === shadedCount ? clamp01(partialFrac) : 0;
            return (
              <g key={`${item.id}-seg-${idx}`}>
                {fillRatio > 0 && idx < p.numerator && (
                  <rect
                    x={sx + 2}
                    y={p.y + 2}
                    width={Math.max(0, segW - 4) * fillRatio}
                    height={p.height - 4}
                    rx={6}
                    fill={p.accentFill}
                    opacity={0.78}
                  />
                )}
                {idx > 0 && frameT > 0.75 && (
                  <line
                    x1={sx}
                    y1={p.y}
                    x2={sx}
                    y2={p.y + p.height}
                    stroke={p.stroke}
                    strokeWidth={1.8}
                  />
                )}
                {frameT > 0.9 && (
                  <text
                    x={sx + segW / 2}
                    y={p.y + p.height / 2 + 5}
                    fill={idx < shadedCount ? "#042f2e" : "#cbd5e1"}
                    fontSize={13}
                    fontWeight={800}
                    textAnchor="middle"
                  >
                    1/{p.denominator}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      );
    }

    case "dot": {
      const r = (p.r ?? 5) * Math.min(1, t * 1.4);
      return (
        <g key={item.id}>
          {p.ringStroke && (
            <circle
              cx={p.cx}
              cy={p.cy}
              r={r + 4}
              fill="none"
              stroke={p.ringStroke}
              strokeWidth={1.6}
              opacity={0.7}
            />
          )}
          <circle cx={p.cx} cy={p.cy} r={r} fill={p.fill} />
          {p.label && t >= 0.4 && (
            <text
              x={p.cx + (p.labelOffset?.x ?? 0)}
              y={p.cy + (p.labelOffset?.y ?? -12)}
              fill="#f8fafc"
              fontSize={13}
              fontWeight={800}
              textAnchor="middle"
            >
              {p.label}
            </text>
          )}
        </g>
      );
    }
  }
}

export function IntelligentTeachingBoard({
  scene,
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
  showControls = true,
  compact = false,
}: IntelligentTeachingBoardProps) {
  const boardUid = useId();
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [boardFullscreen, setBoardFullscreen] = useState(false);
  const [zoomEnabled, setZoomEnabled] = useState(true);
  const [localSpeed, setLocalSpeed] = useState<number>(playbackRate);
  const [localPaused, setLocalPaused] = useState<boolean>(false);
  const [localReplayCount, setLocalReplayCount] = useState<number>(0);
  const [measuredBoxes, setMeasuredBoxes] = useState<Record<string, MeasuredTextBox>>({});
  const handleMeasureText = useCallback((id: string, box: MeasuredTextBox) => {
    setMeasuredBoxes((prev) => {
      const existing = prev[id];
      if (
        existing &&
        Math.abs(existing.x - box.x) < 0.4 &&
        Math.abs(existing.y - box.y) < 0.4 &&
        Math.abs(existing.width - box.width) < 0.4
      ) {
        return prev;
      }
      return { ...prev, [id]: box };
    });
  }, []);
  const syncKey = `${scene.sceneId}:${speechLineIndex}:${replayTrigger}:${localReplayCount}`;
  const [clock, setClock] = useState<{ key: string; elapsedMs: number }>({
    key: syncKey,
    elapsedMs: 0,
  });
  const elapsedLineMs = clock.key === syncKey ? clock.elapsedMs : 0;
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const completionNotifiedRef = useRef<string>("");

  const effectiveSpeed = onSpeedChange ? playbackRate : localSpeed;
  const effectivePaused = onTogglePause ? isPaused : localPaused;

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

  // Reset completion tracking per scene + replay
  useEffect(() => {
    completionNotifiedRef.current = "";
  }, [scene.sceneId, replayTrigger, localReplayCount]);

  // Smooth rAF board clock (freezes immediately when paused or reduced-motion)
  useEffect(() => {
    if (effectivePaused || reducedMotion) return;

    let rafId = 0;
    let cancelled = false;
    let lastTs = performance.now();

    const tick = (now: number) => {
      if (cancelled) return;
      const delta = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;
      setClock((prev) =>
        prev.key === syncKey
          ? { key: syncKey, elapsedMs: prev.elapsedMs + delta }
          : { key: syncKey, elapsedMs: delta }
      );
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [effectivePaused, reducedMotion, syncKey]);

  const timeline = useMemo(() => {
    if (reducedMotion) {
      return {
        overallProgress: 1,
        activeLineProgress: 1,
        syncSource: "board-playback" as const,
        completed: true,
      };
    }

    return computeSpeechSyncProgress({
      speechLines,
      speechLineIndex,
      speechWordIndex,
      elapsedLineMs,
      durationSec,
      playbackRate: effectiveSpeed,
      isSpeaking,
      isPaused: effectivePaused,
      voiceEnabled,
      hasBoundaryEvents,
    });
  }, [
    reducedMotion,
    speechLines,
    speechLineIndex,
    speechWordIndex,
    elapsedLineMs,
    durationSec,
    effectiveSpeed,
    isSpeaking,
    effectivePaused,
    voiceEnabled,
    hasBoundaryEvents,
  ]);

  useEffect(() => {
    if (
      timeline.completed &&
      completionNotifiedRef.current !== `${scene.sceneId}-${replayTrigger}-${localReplayCount}`
    ) {
      completionNotifiedRef.current = `${scene.sceneId}-${replayTrigger}-${localReplayCount}`;
      onBoardComplete?.();
    }
  }, [timeline.completed, scene.sceneId, replayTrigger, localReplayCount, onBoardComplete]);

  const evaluated = useMemo(
    () =>
      evaluateSceneAtProgress(
        scene,
        timeline.overallProgress,
        zoomEnabled,
        measuredBoxes
      ),
    [scene, timeline.overallProgress, zoomEnabled, measuredBoxes]
  );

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
    setClock({ key: syncKey, elapsedMs: 0 });
    setLocalReplayCount((c) => c + 1);
  }

  function handleCycleSpeed(speed: number) {
    setLocalSpeed(speed);
    onSpeedChange?.(speed);
  }

  const pct = Math.round(evaluated.progress * 100);
  const viewBoxStr = `${evaluated.cameraViewBox.x.toFixed(1)} ${evaluated.cameraViewBox.y.toFixed(1)} ${evaluated.cameraViewBox.width.toFixed(1)} ${evaluated.cameraViewBox.height.toFixed(1)}`;

  return (
    <div
      ref={boardContainerRef}
      data-testid="intelligent-teaching-board"
      data-scene-id={scene.sceneId}
      data-progress={pct}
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
            {evaluated.marker.caption || scene.title}
          </span>
          <span
            data-testid="board-sync-badge"
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-bold text-slate-300"
          >
            <Sparkles size={10} className="text-cyan-300" />
            {effectivePaused
              ? "Paused"
              : evaluated.progress >= 0.99
                ? "Drawing Complete"
                : timeline.syncSource === "speech-boundary"
                  ? "Voice Word Sync"
                  : timeline.syncSource === "speech-timeline"
                    ? "Speech Timeline Sync"
                    : "Board Playback"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold text-cyan-200/80">
            {pct}%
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

      {/* Progressive SVG Teaching Canvas */}
      <div
        className={`relative z-10 w-full overflow-hidden rounded-xl border border-white/10 bg-[#050d1c]/85 shadow-inner ${
          boardFullscreen ? "flex-1" : compact ? "aspect-[16/8]" : "aspect-[16/9]"
        }`}
      >
        <svg
          role="img"
          aria-label={`Live drawing board for ${scene.title}`}
          viewBox={viewBoxStr}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full select-none"
        >
          <defs>
            <filter id="mikaGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Blackboard Ruled Guidelines */}
          <line x1="24" y1="68" x2="776" y2="68" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
          <text
            x="28"
            y="42"
            fill="#67e8f9"
            fontSize="16"
            fontWeight="800"
          >
            {scene.title}
          </text>

          {/* Progressive Strokes */}
          {evaluated.visibleItems.map(({ item, localProgress, isActive }) =>
            renderProgressivePrimitive(
              item,
              localProgress,
              isActive,
              boardUid,
              measuredBoxes,
              handleMeasureText
            )
          )}

          {/* Realistic Moving Stylus / Marker Pen */}
          {evaluated.marker.visible && (
            <g
              data-testid="board-stylus-marker"
              data-marker-x={Math.round(evaluated.marker.x)}
              data-marker-y={Math.round(evaluated.marker.y)}
              transform={`translate(${evaluated.marker.x.toFixed(1)}, ${evaluated.marker.y.toFixed(1)})`}
            >
              {/* Soft Ink Contact Glow */}
              <circle
                cx="0"
                cy="0"
                r="7"
                fill={evaluated.marker.color}
                opacity="0.32"
              />
              <circle cx="0" cy="0" r="2.6" fill="#ffffff" />

              {/* Tilted Metallic Teacher Stylus */}
              <g transform={`rotate(${evaluated.marker.angleDeg}) translate(0, -4)`}>
                {/* Nib cone */}
                <polygon
                  points="0,4 -4.5,-8 4.5,-8"
                  fill="#f8fafc"
                  stroke={evaluated.marker.color}
                  strokeWidth="1.2"
                />
                {/* Glowing Collar */}
                <rect
                  x="-5"
                  y="-14"
                  width="10"
                  height="6"
                  rx="2"
                  fill={evaluated.marker.color}
                />
                {/* Pen Barrel */}
                <rect
                  x="-5.5"
                  y="-66"
                  width="11"
                  height="52"
                  rx="4"
                  fill="#1e293b"
                  stroke="#94a3b8"
                  strokeWidth="1.2"
                />
                {/* Metallic Pocket Clip */}
                <rect
                  x="4.5"
                  y="-58"
                  width="2.5"
                  height="22"
                  rx="1"
                  fill="#cbd5e1"
                />
              </g>
            </g>
          )}
        </svg>
      </div>

      {/* Live Drawing Timeline & Board Controls */}
      <div className="relative z-10 mt-2.5 space-y-2">
        <div
          aria-label="Drawing progress"
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/90"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-[width] duration-100 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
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
