import type {
  BoardStrokePrimitive,
  BoardVisualScene,
  EvaluatedBoardState,
  FocusBox,
  Point2D,
  SpeechTimelineInput,
  SpeechTimelineState,
  TimedBoardItem,
} from "./sceneTypes";

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  progress: number
): Point2D {
  const t = clamp01(progress);
  return {
    x: lerp(x1, x2, t),
    y: lerp(y1, y2, t),
  };
}

export function samplePolyline(
  points: Point2D[],
  closed: boolean,
  progress: number
): { drawnPoints: Point2D[]; tip: Point2D; totalLength: number } {
  if (points.length === 0) {
    return { drawnPoints: [], tip: { x: 0, y: 0 }, totalLength: 0 };
  }
  if (points.length === 1) {
    return { drawnPoints: [points[0]], tip: points[0], totalLength: 0 };
  }

  const vertices = closed ? [...points, points[0]] : [...points];
  const segments: Array<{ from: Point2D; to: Point2D; len: number }> = [];
  let totalLength = 0;

  for (let i = 0; i < vertices.length - 1; i++) {
    const from = vertices[i];
    const to = vertices[i + 1];
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    segments.push({ from, to, len });
    totalLength += len;
  }

  const t = clamp01(progress);
  if (totalLength === 0 || t <= 0) {
    return { drawnPoints: [vertices[0]], tip: vertices[0], totalLength };
  }

  if (t >= 1) {
    return {
      drawnPoints: vertices,
      tip: vertices[vertices.length - 1],
      totalLength,
    };
  }

  const targetDist = totalLength * t;
  const drawnPoints: Point2D[] = [vertices[0]];
  let covered = 0;
  let tip = vertices[0];

  for (const seg of segments) {
    if (covered + seg.len < targetDist) {
      drawnPoints.push(seg.to);
      covered += seg.len;
      tip = seg.to;
    } else {
      const segProgress = seg.len > 0 ? (targetDist - covered) / seg.len : 1;
      tip = sampleLine(seg.from.x, seg.from.y, seg.to.x, seg.to.y, segProgress);
      drawnPoints.push(tip);
      break;
    }
  }

  return { drawnPoints, tip, totalLength };
}

export function polarPoint(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number
): Point2D {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function buildArcSvgPath(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number,
  progress = 1
): { d: string; tip: Point2D; currentDeg: number } {
  const t = clamp01(progress);
  const currentDeg = lerp(startAngleDeg, endAngleDeg, t);
  const start = polarPoint(cx, cy, r, startAngleDeg);
  const tip = polarPoint(cx, cy, r, currentDeg);
  const delta = currentDeg - startAngleDeg;

  if (Math.abs(delta) < 0.01) {
    return {
      d: `M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
      tip: start,
      currentDeg,
    };
  }

  // SVG single-arc limit at 360deg: split almost-full circle cleanly into two 180deg halves
  if (Math.abs(delta) >= 359.5) {
    const midDeg = startAngleDeg + delta / 2;
    const mid = polarPoint(cx, cy, r, midDeg);
    const sweepFlag = delta >= 0 ? 1 : 0;
    const d = [
      `M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
      `A ${r} ${r} 0 0 ${sweepFlag} ${mid.x.toFixed(2)} ${mid.y.toFixed(2)}`,
      `A ${r} ${r} 0 0 ${sweepFlag} ${tip.x.toFixed(2)} ${tip.y.toFixed(2)}`,
    ].join(" ");
    return { d, tip, currentDeg };
  }

  const largeArcFlag = Math.abs(delta) > 180 ? 1 : 0;
  const sweepFlag = delta >= 0 ? 1 : 0;
  const d = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} ${sweepFlag} ${tip.x.toFixed(2)} ${tip.y.toFixed(2)}`;
  return { d, tip, currentDeg };
}

export function computeTickMarkLines(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tickCount: 1 | 2
): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const halfTick = 8;

  if (tickCount === 1) {
    return [
      {
        x1: mx - nx * halfTick,
        y1: my - ny * halfTick,
        x2: mx + nx * halfTick,
        y2: my + ny * halfTick,
      },
    ];
  }

  const offset = 4.5;
  return [-offset, offset].map((shift) => {
    const cx = mx + ux * shift;
    const cy = my + uy * shift;
    return {
      x1: cx - nx * halfTick,
      y1: cy - ny * halfTick,
      x2: cx + nx * halfTick,
      y2: cy + ny * halfTick,
    };
  });
}

export interface MeasuredTextBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function estimateTextBox(
  p: Extract<BoardStrokePrimitive, { kind: "text" }>
): MeasuredTextBox {
  const fontSize = p.fontSize ?? 18;
  // Wide fallback estimate before DOM measurement settles
  const rawWidth = Math.max(24, p.text.length * (fontSize * 0.56));
  const approxWidth = p.maxWidth ? Math.min(rawWidth, p.maxWidth) : rawWidth;
  const x =
    p.align === "middle"
      ? p.x - approxWidth / 2
      : p.align === "end"
        ? p.x - approxWidth
        : p.x;
  return {
    x: Math.max(16, x),
    y: p.y - fontSize * 0.85,
    width: Math.min(768, approxWidth),
    height: fontSize * 1.15,
  };
}

export function resolveHighlightBoxRect(
  p: Extract<BoardStrokePrimitive, { kind: "highlightBox" }>,
  measuredBoxes?: Record<string, MeasuredTextBox>
): MeasuredTextBox {
  const targetBox = p.targetTextId ? measuredBoxes?.[p.targetTextId] : undefined;
  if (targetBox) {
    const x = Math.max(18, targetBox.x - 14);
    const width = Math.min(782 - x, Math.max(60, targetBox.width + 28));
    return {
      x,
      y: Math.max(12, targetBox.y - 6),
      width,
      height: Math.max(p.height, targetBox.height + 12),
    };
  }
  const x = Math.max(18, Math.min(760, p.x));
  const width = Math.min(782 - x, Math.max(40, p.width));
  return { x, y: p.y, width, height: p.height };
}

export function computeRightAngleCornerPoints(
  vx: number,
  vy: number,
  angle1Deg: number,
  angle2Deg: number,
  size = 14
): Point2D[] {
  const p1 = polarPoint(vx, vy, size, angle1Deg);
  const p2 = polarPoint(vx, vy, size, angle2Deg);
  const pCorner = {
    x: p1.x + (p2.x - vx),
    y: p1.y + (p2.y - vy),
  };
  return [p1, pCorner, p2];
}

export function computeRightAngleCornerPath(
  vx: number,
  vy: number,
  angle1Deg: number,
  angle2Deg: number,
  size = 14
): string {
  const [p1, pCorner, p2] = computeRightAngleCornerPoints(
    vx,
    vy,
    angle1Deg,
    angle2Deg,
    size
  );
  return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${pCorner.x.toFixed(1)} ${pCorner.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

export function computeArrowheadPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  headLength = 10
): string {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const p1 = {
    x: x2 - headLength * Math.cos(angle - Math.PI / 6),
    y: y2 - headLength * Math.sin(angle - Math.PI / 6),
  };
  const p2 = {
    x: x2 - headLength * Math.cos(angle + Math.PI / 6),
    y: y2 - headLength * Math.sin(angle + Math.PI / 6),
  };
  return `${x2.toFixed(1)},${y2.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
}

/**
 * Dual-clock honest synchronization between speech cues and board progression.
 *
 * When real Web Speech `onBoundary` or Video `onCueProgress` events fire, word progress tracks them.
 * When muted (`!voiceEnabled`) or when browser voices don't emit boundary events inside a sentence,
 * progress advances smoothly at an honest estimated speaking cadence bounded strictly to the active line.
 */
export function computeSpeechSyncProgress(
  input: SpeechTimelineInput
): SpeechTimelineState {
  const {
    speechLines,
    speechLineIndex,
    speechWordIndex,
    elapsedLineMs,
    durationSec,
    playbackRate,
    isSpeaking,
    isPaused,
    voiceEnabled,
    hasBoundaryEvents,
  } = input;

  const rate = Math.max(0.5, Math.min(2, playbackRate || 1));

  if (!speechLines.length) {
    const targetMs = Math.max(4000, (durationSec || 12) * 1000) / rate;
    const progress = clamp01(elapsedLineMs / targetMs);
    return {
      overallProgress: progress,
      activeLineProgress: progress,
      syncSource: "board-playback",
      completed: progress >= 1,
    };
  }

  const weights = speechLines.map((line) => Math.max(12, line.trim().length));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;
  const safeLineIdx = Math.max(
    0,
    Math.min(speechLineIndex, speechLines.length - 1)
  );

  let prefixWeight = 0;
  for (let i = 0; i < safeLineIdx; i++) {
    prefixWeight += weights[i];
  }

  const lineStart = prefixWeight / totalWeight;
  const lineSpan = weights[safeLineIdx] / totalWeight;
  const activeLine = speechLines[safeLineIdx] ?? "";
  const words = activeLine.trim().split(/\s+/).filter(Boolean);
  const wordCount = Math.max(1, words.length);

  let activeLineProgress = 0;
  let syncSource: SpeechTimelineState["syncSource"] = voiceEnabled
    ? "speech-timeline"
    : "board-playback";

  // Keep estimated cadence continuous across each spoken line & smoothly blend word boundary cues
  const expectedLineMs = Math.max(1600, (activeLine.length / 13.5) * 1000) / rate;
  const timeRatio = clamp01(elapsedLineMs / expectedLineMs);

  if (hasBoundaryEvents && words.length > 0 && speechWordIndex > 0) {
    const wordStart = clamp01(speechWordIndex / wordCount);
    const wordEnd = clamp01((speechWordIndex + 1) / wordCount);
    const softCeil = Math.min(1, wordEnd + 0.05);
    const subWordFrac = clamp01(
      (timeRatio - wordStart) / Math.max(0.05, wordEnd - wordStart)
    );
    const boundaryProg = clamp01(
      lerp(wordStart, wordEnd, 0.2 + subWordFrac * 0.8)
    );
    activeLineProgress = clamp01(
      Math.max(boundaryProg, Math.min(timeRatio, softCeil))
    );
    syncSource = "speech-boundary";
  } else if (
    voiceEnabled &&
    !isSpeaking &&
    elapsedLineMs <= 0 &&
    safeLineIdx === speechLines.length - 1 &&
    speechWordIndex >= wordCount - 1
  ) {
    activeLineProgress = 1;
  } else if (!voiceEnabled) {
    const totalBoardMs = Math.max(7000, Math.min(18000, totalWeight * 55)) / rate;
    const overallProgress = clamp01(elapsedLineMs / totalBoardMs);
    return {
      overallProgress,
      activeLineProgress: overallProgress,
      syncSource: "board-playback",
      completed: overallProgress >= 1,
    };
  } else {
    const wordFloor =
      words.length > 1 && speechWordIndex > 0
        ? clamp01(speechWordIndex / wordCount)
        : 0;
    activeLineProgress = Math.max(wordFloor, timeRatio);
    syncSource =
      speechWordIndex > 0 && hasBoundaryEvents ? "speech-boundary" : "speech-timeline";
  }

  // Never let an unfinished line overrun the boundary into the next line
  const cappedLineProgress =
    isSpeaking || isPaused ? Math.min(0.96, activeLineProgress) : activeLineProgress;
  const overallProgress = clamp01(lineStart + lineSpan * cappedLineProgress);

  return {
    overallProgress,
    activeLineProgress: cappedLineProgress,
    syncSource,
    completed:
      safeLineIdx >= speechLines.length - 1 &&
      !isSpeaking &&
      !isPaused &&
      overallProgress >= 0.96,
  };
}

export function getPrimitiveTipPoint(
  item: TimedBoardItem,
  localProgress: number,
  measuredBoxes?: Record<string, MeasuredTextBox>
): Point2D & { angleDeg?: number } {
  const p = item.primitive;
  const t = clamp01(localProgress);

  switch (p.kind) {
    case "line":
    case "arrow": {
      const pt = sampleLine(p.x1, p.y1, p.x2, p.y2, t);
      return { ...pt, angleDeg: -35 };
    }
    case "polyline": {
      const { tip } = samplePolyline(p.points, Boolean(p.closed), t);
      return { ...tip, angleDeg: -32 };
    }
    case "circle": {
      const start = p.startAngleDeg ?? -90;
      const sweep = p.sweepAngleDeg ?? 360;
      const tip = polarPoint(p.cx, p.cy, p.r, start + sweep * t);
      return { ...tip, angleDeg: -28 };
    }
    case "arc": {
      const tip = polarPoint(
        p.cx,
        p.cy,
        p.r,
        lerp(p.startAngleDeg, p.endAngleDeg, t)
      );
      return { ...tip, angleDeg: -28 };
    }
    case "rightAngle": {
      const pts = computeRightAngleCornerPoints(
        p.vx,
        p.vy,
        p.angle1Deg,
        p.angle2Deg,
        p.size ?? 14
      );
      const { tip } = samplePolyline(pts, false, t);
      return { ...tip, angleDeg: -34 };
    }
    case "text": {
      const box = measuredBoxes?.[item.id] ?? estimateTextBox(p);
      if (p.underline && t >= 0.78) {
        const ulT = clamp01((t - 0.78) / 0.22);
        return {
          x: box.x + box.width * ulT,
          y: p.y + 8,
          angleDeg: -28,
        };
      }
      const writeT = p.underline ? clamp01(t / 0.78) : t;
      return {
        x: box.x + box.width * writeT,
        y: p.y - 3,
        angleDeg: -30,
      };
    }
    case "highlightBox": {
      const rect = resolveHighlightBoxRect(p, measuredBoxes);
      // Exact clockwise perimeter match for SVG strokeDashoffset on <rect>
      const { tip } = samplePolyline(
        [
          { x: rect.x, y: rect.y },
          { x: rect.x + rect.width, y: rect.y },
          { x: rect.x + rect.width, y: rect.y + rect.height },
          { x: rect.x, y: rect.y + rect.height },
        ],
        true,
        t
      );
      return { ...tip, angleDeg: -25 };
    }
    case "fractionBar": {
      if (t <= 0.3) {
        const frameT = clamp01(t / 0.3);
        return {
          x: p.x + p.width * frameT,
          y: p.y,
          angleDeg: -30,
        };
      }
      const shadeT = clamp01((t - 0.3) / 0.7);
      const shadedFraction = p.numerator / Math.max(1, p.denominator);
      return {
        x: p.x + p.width * shadedFraction * shadeT,
        y: p.y + p.height * 0.5,
        angleDeg: -30,
      };
    }
    case "dot": {
      return { x: p.cx, y: p.cy, angleDeg: -32 };
    }
  }
}

export function evaluateSceneAtProgress(
  scene: BoardVisualScene,
  rawProgress: number,
  zoomEnabled = true,
  measuredBoxes?: Record<string, MeasuredTextBox>
): EvaluatedBoardState {
  const progress = clamp01(rawProgress);
  const fullBox: FocusBox = {
    x: 0,
    y: 0,
    width: scene.viewBox.width,
    height: scene.viewBox.height,
  };

  let activeItem: TimedBoardItem | null = null;
  let activeLocal = 0;

  const visibleItems = scene.items.map((item) => {
    const span = Math.max(0.015, item.endAt - item.startAt);
    const localProgress =
      progress <= item.startAt
        ? 0
        : progress >= item.endAt
          ? 1
          : clamp01((progress - item.startAt) / span);

    const isActive =
      progress >= item.startAt && progress < item.endAt && localProgress < 1;

    if (isActive) {
      activeItem = item;
      activeLocal = localProgress;
    }

    return { item, localProgress, isActive };
  });

  // Fallback marker onto latest started item while drawing is still mid-timeline
  if (!activeItem && progress > 0 && progress < 0.995) {
    const started = visibleItems.filter((v) => v.localProgress > 0);
    const last = started[started.length - 1];
    if (last) {
      activeItem = last.item;
      activeLocal = last.localProgress;
    }
  }

  let marker: EvaluatedBoardState["marker"] = {
    visible: false,
    x: scene.viewBox.width / 2,
    y: scene.viewBox.height / 2,
    angleDeg: -32,
    color: "#22d3ee",
  };

  let cameraViewBox = fullBox;

  if (activeItem && progress > 0.005 && progress < 0.995) {
    const tip = getPrimitiveTipPoint(activeItem, activeLocal, measuredBoxes);
    const strokeColor =
      "stroke" in activeItem.primitive
        ? activeItem.primitive.stroke
        : "color" in activeItem.primitive
          ? activeItem.primitive.color
          : "#22d3ee";

    marker = {
      visible: true,
      x: Math.max(18, Math.min(scene.viewBox.width - 18, tip.x)),
      y: Math.max(18, Math.min(scene.viewBox.height - 18, tip.y)),
      angleDeg: tip.angleDeg ?? -32,
      color: strokeColor,
      caption: activeItem.caption,
    };

    if (zoomEnabled && activeItem.focusBox) {
      const fb = activeItem.focusBox;
      // Blend gently between full canvas and focus region so top labels & board title stay readable
      const blend = 0.28;
      cameraViewBox = {
        x: Math.max(0, lerp(fullBox.x, fb.x, blend)),
        y: Math.max(0, lerp(fullBox.y, fb.y, blend)),
        width: Math.min(fullBox.width, lerp(fullBox.width, fb.width, blend)),
        height: Math.min(fullBox.height, lerp(fullBox.height, fb.height, blend)),
      };
    }
  }

  return {
    progress,
    visibleItems,
    marker,
    cameraViewBox,
  };
}
