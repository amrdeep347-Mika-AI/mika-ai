import type { Point2D } from "./sceneTypes";

export const BOARD_LOGICAL_WIDTH = 800;
export const BOARD_LOGICAL_HEIGHT = 440;
export const BOARD_MIN_ZOOM = 0.85;
export const BOARD_MAX_ZOOM = 1.5;

export type BoardAnnotationTool =
  | "freehand"
  | "line"
  | "circle"
  | "square"
  | "triangle"
  | "highlight"
  | "label";

export type BoardAnnotationItem =
  | {
      id: string;
      tool: "freehand" | "highlight";
      color: string;
      strokeWidth: number;
      points: Point2D[];
    }
  | {
      id: string;
      tool: "line" | "circle" | "square" | "triangle";
      color: string;
      strokeWidth: number;
      start: Point2D;
      end: Point2D;
    }
  | {
      id: string;
      tool: "label";
      color: string;
      position: Point2D;
      text: string;
    };

export interface BoardAnnotationHistory {
  items: BoardAnnotationItem[];
  redoStack: BoardAnnotationItem[];
  zoomScale: number;
}

export interface BoardHighlightSignal {
  kind: "correct" | "incorrect" | "focus";
  label?: string;
  x?: number;
  y?: number;
  nonce: number;
}

export const BOARD_ANNOTATION_COLORS = [
  { id: "cyan", label: "Cyan Chalk", hex: "#22d3ee" },
  { id: "amber", label: "Warm Gold", hex: "#facc15" },
  { id: "emerald", label: "Emerald", hex: "#34d399" },
  { id: "rose", label: "Coral Red", hex: "#fb7185" },
] as const;

export function createInitialAnnotationHistory(): BoardAnnotationHistory {
  return {
    items: [],
    redoStack: [],
    zoomScale: 1,
  };
}

export function clampBoardZoom(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.round(Math.min(BOARD_MAX_ZOOM, Math.max(BOARD_MIN_ZOOM, scale)) * 100) / 100;
}

export function addAnnotationItem(
  state: BoardAnnotationHistory,
  item: BoardAnnotationItem
): BoardAnnotationHistory {
  const capped = state.items.length >= 120 ? state.items.slice(1) : state.items;
  return {
    ...state,
    items: [...capped, item],
    redoStack: [],
  };
}

export function undoAnnotation(
  state: BoardAnnotationHistory
): BoardAnnotationHistory {
  if (state.items.length === 0) return state;
  const last = state.items[state.items.length - 1];
  return {
    ...state,
    items: state.items.slice(0, -1),
    redoStack: [...state.redoStack, last],
  };
}

export function redoAnnotation(
  state: BoardAnnotationHistory
): BoardAnnotationHistory {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    items: [...state.items, next],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function clearAnnotations(
  state: BoardAnnotationHistory
): BoardAnnotationHistory {
  if (state.items.length === 0 && state.redoStack.length === 0) return state;
  return {
    ...state,
    items: [],
    redoStack: [],
  };
}

export function adjustBoardZoom(
  state: BoardAnnotationHistory,
  delta: number
): BoardAnnotationHistory {
  return {
    ...state,
    zoomScale: clampBoardZoom(state.zoomScale + delta),
  };
}

export function resetBoardZoom(
  state: BoardAnnotationHistory
): BoardAnnotationHistory {
  return {
    ...state,
    zoomScale: 1,
  };
}

export function clientPointToBoardLogical(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): Point2D {
  const safeW = Math.max(1, rect.width);
  const safeH = Math.max(1, rect.height);
  const x = ((clientX - rect.left) / safeW) * BOARD_LOGICAL_WIDTH;
  const y = ((clientY - rect.top) / safeH) * BOARD_LOGICAL_HEIGHT;
  return {
    x: Math.max(0, Math.min(BOARD_LOGICAL_WIDTH, Math.round(x * 10) / 10)),
    y: Math.max(0, Math.min(BOARD_LOGICAL_HEIGHT, Math.round(y * 10) / 10)),
  };
}

function drawSingleAnnotation(
  ctx: CanvasRenderingContext2D,
  item: BoardAnnotationItem
): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (item.tool === "freehand" || item.tool === "highlight") {
    if (item.points.length < 2) {
      ctx.restore();
      return;
    }
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.tool === "highlight" ? Math.max(14, item.strokeWidth * 4) : item.strokeWidth;
    ctx.globalAlpha = item.tool === "highlight" ? 0.28 : 0.95;
    ctx.beginPath();
    ctx.moveTo(item.points[0].x, item.points[0].y);
    for (let i = 1; i < item.points.length; i++) {
      ctx.lineTo(item.points[i].x, item.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (item.tool === "label") {
    const cleanText = item.text.trim().slice(0, 64);
    if (!cleanText) {
      ctx.restore();
      return;
    }
    ctx.font = "800 14px ui-sans-serif, system-ui, sans-serif";
    const textW = Math.min(240, ctx.measureText(cleanText).width);
    const padX = 10;
    const boxW = textW + padX * 2;
    const boxH = 26;
    const bx = Math.max(8, Math.min(BOARD_LOGICAL_WIDTH - boxW - 8, item.position.x - boxW / 2));
    const by = Math.max(8, Math.min(BOARD_LOGICAL_HEIGHT - boxH - 8, item.position.y - boxH / 2));

    ctx.fillStyle = "rgba(6, 20, 42, 0.88)";
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = item.color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(cleanText, bx + padX, by + boxH / 2, 240);
    ctx.restore();
    return;
  }

  if (
    item.tool !== "line" &&
    item.tool !== "circle" &&
    item.tool !== "square" &&
    item.tool !== "triangle"
  ) {
    ctx.restore();
    return;
  }

  ctx.strokeStyle = item.color;
  ctx.lineWidth = item.strokeWidth;
  const { start, end } = item;

  if (item.tool === "line") {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  } else if (item.tool === "circle") {
    const r = Math.hypot(end.x - start.x, end.y - start.y);
    if (r >= 2) {
      ctx.fillStyle = `${item.color}18`;
      ctx.beginPath();
      ctx.arc(start.x, start.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Center dot for geometry clarity
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(start.x, start.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.tool === "square") {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    const x = dx >= 0 ? start.x : start.x - side;
    const y = dy >= 0 ? start.y : start.y - side;
    if (side >= 3) {
      ctx.fillStyle = `${item.color}16`;
      ctx.fillRect(x, y, side, side);
      ctx.strokeRect(x, y, side, side);
    }
  } else if (item.tool === "triangle") {
    const midX = (start.x + end.x) / 2;
    const topY = Math.min(start.y, end.y);
    const botY = Math.max(start.y, end.y);
    const leftX = Math.min(start.x, end.x);
    const rightX = Math.max(start.x, end.x);
    if (rightX - leftX >= 4 && botY - topY >= 4) {
      ctx.fillStyle = `${item.color}16`;
      ctx.beginPath();
      ctx.moveTo(midX, topY);
      ctx.lineTo(rightX, botY);
      ctx.lineTo(leftX, botY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Renders ONLY committed annotations + optional answer highlight pulse onto a
 * cached offscreen/backing canvas. Rebuilt only on add, undo, redo, clear,
 * highlight change, or resize — NEVER on pointermove.
 */
export function renderCommittedAnnotationsCache(
  cacheCtx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  items: BoardAnnotationItem[],
  highlightSignal?: BoardHighlightSignal | null
): void {
  cacheCtx.clearRect(0, 0, canvasWidth, canvasHeight);
  if (items.length === 0 && !highlightSignal) return;

  const scaleX = canvasWidth / BOARD_LOGICAL_WIDTH;
  const scaleY = canvasHeight / BOARD_LOGICAL_HEIGHT;

  cacheCtx.save();
  cacheCtx.scale(scaleX, scaleY);

  for (const item of items) {
    drawSingleAnnotation(cacheCtx, item);
  }

  if (highlightSignal) {
    const cx = highlightSignal.x ?? BOARD_LOGICAL_WIDTH * 0.28;
    const cy = highlightSignal.y ?? BOARD_LOGICAL_HEIGHT * 0.52;
    const stroke =
      highlightSignal.kind === "correct"
        ? "#34d399"
        : highlightSignal.kind === "incorrect"
          ? "#fbbf24"
          : "#22d3ee";
    const fill =
      highlightSignal.kind === "correct"
        ? "rgba(52, 211, 153, 0.14)"
        : highlightSignal.kind === "incorrect"
          ? "rgba(251, 191, 36, 0.14)"
          : "rgba(34, 211, 238, 0.12)";

    cacheCtx.save();
    cacheCtx.strokeStyle = stroke;
    cacheCtx.fillStyle = fill;
    cacheCtx.lineWidth = 2.5;
    cacheCtx.setLineDash([7, 5]);
    cacheCtx.beginPath();
    cacheCtx.arc(cx, cy, 46, 0, Math.PI * 2);
    cacheCtx.fill();
    cacheCtx.stroke();
    cacheCtx.setLineDash([]);

    if (highlightSignal.label) {
      const label = highlightSignal.label.slice(0, 42);
      cacheCtx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
      const tw = cacheCtx.measureText(label).width + 18;
      const lx = Math.max(12, Math.min(BOARD_LOGICAL_WIDTH - tw - 12, cx - tw / 2));
      const ly = Math.max(12, cy - 72);
      cacheCtx.fillStyle = "rgba(4, 15, 34, 0.92)";
      cacheCtx.strokeStyle = stroke;
      cacheCtx.lineWidth = 1.4;
      cacheCtx.beginPath();
      cacheCtx.roundRect(lx, ly, tw, 24, 999);
      cacheCtx.fill();
      cacheCtx.stroke();
      cacheCtx.fillStyle = stroke;
      cacheCtx.textAlign = "center";
      cacheCtx.textBaseline = "middle";
      cacheCtx.fillText(label, lx + tw / 2, ly + 12);
    }
    cacheCtx.restore();
  }

  cacheCtx.restore();
}

/**
 * O(1) per-pointermove composite pass: blits the cached committed layer in one
 * `drawImage` call and renders ONLY the single active in-progress stroke on top.
 */
export function compositeAnnotationFrame(
  visibleCtx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  committedCacheCanvas: CanvasImageSource | null,
  draftItem: BoardAnnotationItem | null
): void {
  visibleCtx.clearRect(0, 0, canvasWidth, canvasHeight);
  if (committedCacheCanvas) {
    visibleCtx.drawImage(committedCacheCanvas, 0, 0, canvasWidth, canvasHeight);
  }
  if (!draftItem) return;

  const scaleX = canvasWidth / BOARD_LOGICAL_WIDTH;
  const scaleY = canvasHeight / BOARD_LOGICAL_HEIGHT;
  visibleCtx.save();
  visibleCtx.scale(scaleX, scaleY);
  drawSingleAnnotation(visibleCtx, draftItem);
  visibleCtx.restore();
}

/**
 * Convenience single-pass renderer retained for compatibility and non-cached callers.
 */
export function renderBoardAnnotationsCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  items: BoardAnnotationItem[],
  draftItem: BoardAnnotationItem | null,
  highlightSignal?: BoardHighlightSignal | null
): void {
  renderCommittedAnnotationsCache(ctx, canvasWidth, canvasHeight, items, highlightSignal);
  if (!draftItem) return;

  const scaleX = canvasWidth / BOARD_LOGICAL_WIDTH;
  const scaleY = canvasHeight / BOARD_LOGICAL_HEIGHT;
  ctx.save();
  ctx.scale(scaleX, scaleY);
  drawSingleAnnotation(ctx, draftItem);
  ctx.restore();
}
