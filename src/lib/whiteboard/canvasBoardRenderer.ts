import {
  clamp01,
  computeArrowheadPoints,
  computeRightAngleCornerPoints,
  computeTickMarkLines,
  evaluateSceneAtProgress,
  resolveHighlightBoxRect,
  sampleLine,
  samplePolyline,
  type MeasuredTextBox,
} from "./geometryMath";
import type {
  ActiveMarkerState,
  BoardVisualScene,
  TimedBoardItem,
} from "./sceneTypes";
import { renderRichEducationalScene } from "./richSceneRenderer";
import { renderEducationalSimulation } from "./simulationEngines";

function drawTextPrimitive(
  ctx: CanvasRenderingContext2D,
  p: Extract<TimedBoardItem["primitive"], { kind: "text" }>,
  t: number
): MeasuredTextBox {
  const fontSize = p.fontSize ?? 18;
  const fontWeight = p.fontWeight ?? 700;
  ctx.font = `${fontWeight} ${fontSize}px ui-sans-serif, system-ui, sans-serif`;

  const metrics = ctx.measureText(p.text);
  const rawW = metrics.width || p.text.length * fontSize * 0.55;
  const drawW = p.maxWidth && rawW > p.maxWidth ? p.maxWidth : rawW;
  const align = p.align ?? "start";
  const boxX =
    align === "middle"
      ? p.x - drawW / 2
      : align === "end"
        ? p.x - drawW
        : p.x;
  const boxY = p.y - fontSize * 0.9;
  const boxH = fontSize * 1.3;

  const writeT = p.underline ? clamp01(t / 0.78) : t;
  const underlineT = p.underline ? clamp01((t - 0.78) / 0.22) : 0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX - 2, boxY - 6, Math.max(0, (drawW + 4) * writeT), boxH + 14);
  ctx.clip();

  ctx.fillStyle = p.color;
  ctx.textAlign = align === "middle" ? "center" : align;
  ctx.textBaseline = "alphabetic";
  if (p.maxWidth && rawW > p.maxWidth) {
    ctx.fillText(p.text, p.x, p.y, p.maxWidth);
  } else {
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();

  if (p.underline && underlineT > 0.005) {
    ctx.save();
    ctx.strokeStyle = p.isAnswer ? "#34d399" : "#22d3ee";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(boxX, p.y + 8);
    ctx.lineTo(boxX + drawW * underlineT, p.y + 8);
    ctx.stroke();
    ctx.restore();
  }

  return {
    x: Math.max(16, boxX),
    y: boxY,
    width: drawW,
    height: boxH,
  };
}

function drawPrimitive(
  ctx: CanvasRenderingContext2D,
  item: TimedBoardItem,
  t: number,
  isActive: boolean,
  measuredBoxes: Record<string, MeasuredTextBox>
): void {
  if (t <= 0.002) return;
  const p = item.primitive;

  switch (p.kind) {
    case "line": {
      const tip = sampleLine(p.x1, p.y1, p.x2, p.y2, t);
      ctx.save();
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = p.strokeWidth ?? 3.5;
      ctx.lineCap = "round";
      if (p.dashed) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.setLineDash([]);

      if (p.tickCount && t >= 0.8) {
        const ticks = computeTickMarkLines(p.x1, p.y1, p.x2, p.y2, p.tickCount);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2.5;
        for (const tk of ticks) {
          ctx.beginPath();
          ctx.moveTo(tk.x1, tk.y1);
          ctx.lineTo(tk.x2, tk.y2);
          ctx.stroke();
        }
      }

      if (p.label && t >= 0.45) {
        const midX = (p.x1 + p.x2) / 2 + (p.labelOffset?.x ?? 0);
        const midY = (p.y1 + p.y2) / 2 + (p.labelOffset?.y ?? 0);
        ctx.globalAlpha = Math.min(1, (t - 0.45) / 0.25);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "800 13px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.label, midX, midY);
      }
      ctx.restore();
      break;
    }

    case "polyline": {
      const sampled = samplePolyline(p.points, Boolean(p.closed), t);
      ctx.save();
      if (p.closed && p.fill && t >= 0.85 && p.points.length >= 3) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (t - 0.85) / 0.15);
        ctx.fillStyle = p.fill;
        ctx.beginPath();
        ctx.moveTo(p.points[0].x, p.points[0].y);
        for (let i = 1; i < p.points.length; i++) {
          ctx.lineTo(p.points[i].x, p.points[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (sampled.drawnPoints.length >= 2) {
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = p.strokeWidth ?? 3.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (p.dashed) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(sampled.drawnPoints[0].x, sampled.drawnPoints[0].y);
        for (let i = 1; i < sampled.drawnPoints.length; i++) {
          ctx.lineTo(sampled.drawnPoints[i].x, sampled.drawnPoints[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case "circle": {
      const startDeg = p.startAngleDeg ?? -90;
      const sweepDeg = p.sweepAngleDeg ?? 360;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = ((startDeg + sweepDeg * t) * Math.PI) / 180;

      ctx.save();
      if (p.fill && t >= 0.8) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (t - 0.8) / 0.2);
        ctx.fillStyle = p.fill;
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = p.strokeWidth ?? 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, startRad, endRad, sweepDeg < 0);
      ctx.stroke();

      if (p.showCenterDot) {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (p.centerLabel && t >= 0.55) {
        ctx.globalAlpha = Math.min(1, (t - 0.55) / 0.25);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "800 13px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.centerLabel, p.cx, p.cy + 1);
      }
      ctx.restore();
      break;
    }

    case "arc": {
      const sRad = (p.startAngleDeg * Math.PI) / 180;
      const eRad =
        ((p.startAngleDeg + (p.endAngleDeg - p.startAngleDeg) * t) * Math.PI) /
        180;
      ctx.save();
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = p.strokeWidth ?? 2.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(
        p.cx,
        p.cy,
        p.r,
        sRad,
        eRad,
        p.endAngleDeg < p.startAngleDeg
      );
      ctx.stroke();

      if (p.label && t >= 0.7) {
        const midRad = (((p.startAngleDeg + p.endAngleDeg) / 2) * Math.PI) / 180;
        const lx = p.cx + (p.r + 16) * Math.cos(midRad);
        const ly = p.cy + (p.r + 16) * Math.sin(midRad);
        ctx.fillStyle = p.stroke;
        ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.label, lx, ly);
      }
      ctx.restore();
      break;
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
      if (sampled.drawnPoints.length >= 2) {
        ctx.save();
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(sampled.drawnPoints[0].x, sampled.drawnPoints[0].y);
        for (let i = 1; i < sampled.drawnPoints.length; i++) {
          ctx.lineTo(sampled.drawnPoints[i].x, sampled.drawnPoints[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case "arrow": {
      const tip = sampleLine(p.x1, p.y1, p.x2, p.y2, t);
      ctx.save();
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = p.strokeWidth ?? 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();

      if (t >= 0.3) {
        const headStr = computeArrowheadPoints(p.x1, p.y1, tip.x, tip.y, 10);
        const coords = headStr.split(" ").map((pair) => pair.split(",").map(Number));
        if (coords.length === 3) {
          ctx.fillStyle = p.stroke;
          ctx.beginPath();
          ctx.moveTo(coords[0][0], coords[0][1]);
          ctx.lineTo(coords[1][0], coords[1][1]);
          ctx.lineTo(coords[2][0], coords[2][1]);
          ctx.closePath();
          ctx.fill();
        }
      }

      if (p.label && t >= 0.6) {
        const mx = (p.x1 + p.x2) / 2 + (p.labelOffset?.x ?? 0);
        const my = (p.y1 + p.y2) / 2 + (p.labelOffset?.y ?? 0);
        ctx.globalAlpha = Math.min(1, (t - 0.6) / 0.25);
        ctx.fillStyle = "#fef08a";
        ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.label, mx, my);
      }
      ctx.restore();
      break;
    }

    case "text": {
      measuredBoxes[item.id] = drawTextPrimitive(ctx, p, t);
      break;
    }

    case "highlightBox": {
      const rect = resolveHighlightBoxRect(p, measuredBoxes);
      const perim = 2 * (rect.width + rect.height);
      const rx = p.rx ?? 10;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.width, rect.height, rx);
      if (t >= 0.55) {
        ctx.fillStyle = p.fill ?? "rgba(34,211,238,0.1)";
        ctx.fill();
      }
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = isActive ? 2.8 : 2.2;
      ctx.setLineDash([perim, perim]);
      ctx.lineDashOffset = perim * (1 - t);
      ctx.stroke();
      ctx.setLineDash([]);

      if (p.label && t >= 0.6) {
        ctx.globalAlpha = Math.min(1, (t - 0.6) / 0.3);
        ctx.fillStyle = p.stroke;
        ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.label, rect.x + rect.width / 2, rect.y - 8);
      }
      ctx.restore();
      break;
    }

    case "fractionBar": {
      const segW = p.width / Math.max(1, p.denominator);
      const frameT = clamp01(t / 0.3);
      const shadeT = clamp01((t - 0.3) / 0.7);
      const shadedCount = Math.floor(p.numerator * shadeT + 0.0001);
      const partialFrac = p.numerator * shadeT - shadedCount;

      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.width * frameT, p.height, 10);
      ctx.fill();
      ctx.stroke();

      for (let idx = 0; idx < p.denominator; idx++) {
        const sx = p.x + idx * segW;
        const fillRatio =
          idx < shadedCount ? 1 : idx === shadedCount ? clamp01(partialFrac) : 0;
        if (fillRatio > 0 && idx < p.numerator) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = p.accentFill;
          ctx.beginPath();
          ctx.roundRect(sx + 2, p.y + 2, Math.max(0, segW - 4) * fillRatio, p.height - 4, 6);
          ctx.fill();
          ctx.restore();
        }
        if (idx > 0 && frameT > 0.75) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(sx, p.y);
          ctx.lineTo(sx, p.y + p.height);
          ctx.stroke();
        }
        if (frameT > 0.9) {
          ctx.fillStyle = idx < shadedCount ? "#042f2e" : "#cbd5e1";
          ctx.font = "800 13px ui-sans-serif, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`1/${p.denominator}`, sx + segW / 2, p.y + p.height / 2);
        }
      }
      ctx.restore();
      break;
    }

    case "dot": {
      const r = (p.r ?? 5) * Math.min(1, t * 1.4);
      ctx.save();
      if (p.ringStroke) {
        ctx.strokeStyle = p.ringStroke;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.fill;
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, r, 0, Math.PI * 2);
      ctx.fill();
      if (p.label && t >= 0.4) {
        ctx.fillStyle = "#f8fafc";
        ctx.font = "800 13px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          p.label,
          p.cx + (p.labelOffset?.x ?? 0),
          p.cy + (p.labelOffset?.y ?? -12)
        );
      }
      ctx.restore();
      break;
    }
  }
}

function drawStylusMarker(
  ctx: CanvasRenderingContext2D,
  marker: ActiveMarkerState
): void {
  if (!marker.visible) return;
  ctx.save();
  ctx.translate(marker.x, marker.y);

  // Soft glow dot without expensive Gaussian blur
  ctx.fillStyle = marker.color;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Tilted metallic stylus
  ctx.rotate((marker.angleDeg * Math.PI) / 180);
  ctx.translate(0, -4);

  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = marker.color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(-4.5, -8);
  ctx.lineTo(4.5, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = marker.color;
  ctx.beginPath();
  ctx.roundRect(-5, -14, 10, 6, 2);
  ctx.fill();

  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-5.5, -66, 11, 52, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.roundRect(4.5, -58, 2.5, 22, 1);
  ctx.fill();

  ctx.restore();
}

/**
 * Renders the complete BoardVisualScene smoothly at native 60 FPS inside an HTML5
 * Canvas2D surface with zero React re-renders and zero DOM layout thrashing.
 */
export function renderBoardSceneCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  scene: BoardVisualScene,
  progress: number,
  zoomEnabled: boolean,
  measuredBoxes: Record<string, MeasuredTextBox>
): ReturnType<typeof evaluateSceneAtProgress> {
  const evaluated = evaluateSceneAtProgress(
    scene,
    progress,
    zoomEnabled,
    measuredBoxes
  );

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.save();

  const cam = evaluated.cameraViewBox;
  const scaleX = canvasWidth / Math.max(1, cam.width);
  const scaleY = canvasHeight / Math.max(1, cam.height);
  const scale = Math.min(scaleX, scaleY);
  const offsetX = (canvasWidth - cam.width * scale) / 2;
  const offsetY = (canvasHeight - cam.height * scale) / 2;

  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  // Ruled top header guideline + title
  ctx.strokeStyle = "rgba(148,163,184,0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(24, 68);
  ctx.lineTo(776, 68);
  ctx.stroke();

  ctx.fillStyle = "#67e8f9";
  ctx.font = "800 16px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(scene.title, 28, 42, 740);

  for (const { item, localProgress, isActive } of evaluated.visibleItems) {
    drawPrimitive(ctx, item, localProgress, isActive, measuredBoxes);
  }

  drawStylusMarker(ctx, evaluated.marker);
  ctx.restore();

  return evaluated;
}

function wrapNoteLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export interface UnifiedBoardRenderResult {
  caption: string;
  markerX: number;
  markerY: number;
  focusX: number;
  focusY: number;
}

/**
 * Renders ONE seamless holographic teacher whiteboard (960x520 logical space):
 * - When simulationSpec is present: Left 56% illuminated live 2D/3D concept stage + Right 44%
 *   progressive chalk/stylus notes & boxed key formula with zero blank dead space.
 * - Otherwise renders the full-canvas vector BoardVisualScene.
 */
export function renderUnifiedBoardSceneCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  scene: BoardVisualScene,
  progress: number,
  timeSec: number,
  zoomEnabled: boolean,
  measuredBoxes: Record<string, MeasuredTextBox>,
  extraNoteLines: string[] = []
): UnifiedBoardRenderResult {
  const p = clamp01(progress);

  if (!scene.simulationSpec) {
    const ev = renderBoardSceneCanvas(
      ctx,
      canvasWidth,
      canvasHeight,
      scene,
      p,
      zoomEnabled,
      measuredBoxes
    );
    return {
      caption: ev.marker.caption || scene.title,
      markerX: ev.marker.x,
      markerY: ev.marker.y,
      focusX: clamp01(ev.marker.x / Math.max(1, scene.viewBox.width)),
      focusY: clamp01(ev.marker.y / Math.max(1, scene.viewBox.height)),
    };
  }

  const VW = 960;
  const VH = 520;
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.save();

  const scaleX = canvasWidth / VW;
  const scaleY = canvasHeight / VH;
  const scale = Math.min(scaleX, scaleY);
  const offsetX = (canvasWidth - VW * scale) / 2;
  const offsetY = (canvasHeight - VH * scale) / 2;

  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Subtle holographic board vignette & ruling
  const bgGrad = ctx.createLinearGradient(0, 0, VW, VH);
  bgGrad.addColorStop(0, "rgba(7, 19, 41, 0.96)");
  bgGrad.addColorStop(0.55, "rgba(6, 16, 36, 0.98)");
  bgGrad.addColorStop(1, "rgba(10, 25, 52, 0.96)");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, VW, VH);

  // Subtle fine blueprint dots across board
  ctx.fillStyle = "rgba(103, 232, 249, 0.08)";
  for (let gx = 28; gx < VW; gx += 32) {
    for (let gy = 72; gy < VH; gy += 32) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Board Header Bar
  ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(22, 58);
  ctx.lineTo(VW - 22, 58);
  ctx.stroke();

  ctx.fillStyle = "#67e8f9";
  ctx.font = "800 18px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(scene.title, 26, 37, 620);

  if (scene.simulationSpec.subtitle) {
    ctx.fillStyle = "#fde047";
    ctx.font = "800 13px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(scene.simulationSpec.subtitle, VW - 26, 36, 260);
  }

  // Left 55% Visual Stage (x: 18..524, y: 70..500)
  const leftX = 18;
  const leftY = 70;
  const leftW = 506;
  const leftH = 428;
  ctx.save();
  ctx.translate(leftX, leftY);
  renderRichEducationalScene(
    ctx,
    leftW,
    leftH,
    scene.simulationSpec,
    p,
    timeSec,
    renderEducationalSimulation,
    true
  );
  ctx.restore();

  // Luminous holographic separator
  const sepGrad = ctx.createLinearGradient(538, 72, 538, VH - 22);
  sepGrad.addColorStop(0, "rgba(34, 211, 238, 0)");
  sepGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.35)");
  sepGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
  ctx.strokeStyle = sepGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(538, 74);
  ctx.lineTo(538, VH - 20);
  ctx.stroke();

  // Right 43% Teacher Progressive Chalk Notes & Formula Derivation (x: 556..938)
  const rightX = 556;
  const rightW = 382;
  ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
  ctx.strokeStyle = "rgba(56, 189, 248, 0.3)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(rightX, 74, 178, 26, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#67e8f9";
  ctx.font = "800 11px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("LIVE BOARD NOTES", rightX + 12, 87);

  // Collect clean non-duplicate lines from scene text primitives + extraNoteLines
  const rawEntries: Array<{ text: string; isAnswer: boolean }> = [];
  const seenText = new Set<string>();
  const pushText = (raw: string, isAnswer: boolean) => {
    const clean = raw.replace(/\s+/g, " ").trim();
    if (!clean || clean.length < 2) return;
    if (/^step-by-step calculation$/i.test(clean)) return;
    if (seenText.has(clean.toLowerCase())) return;
    seenText.add(clean.toLowerCase());
    rawEntries.push({ text: clean, isAnswer });
  };

  for (const item of scene.items) {
    if (item.primitive.kind === "text") {
      pushText(item.primitive.text, Boolean(item.primitive.isAnswer));
    }
  }
  for (const extra of extraNoteLines) {
    pushText(extra, false);
  }
  if (rawEntries.length === 0) {
    pushText(scene.subtitle || scene.title, false);
  }

  // Wrap lines cleanly into display rows
  const noteRows: Array<{ text: string; caption: string; isAnswer: boolean; newBullet: boolean }> = [];
  ctx.font = "700 16px ui-sans-serif, system-ui, sans-serif";
  for (const entry of rawEntries.slice(0, 6)) {
    const wrapped = wrapNoteLine(ctx, entry.text, rightW - 28).slice(0, 2);
    const shortCaption =
      entry.text.length > 34 ? `${entry.text.slice(0, 32)}…` : entry.text;
    wrapped.forEach((line, idx) => {
      noteRows.push({
        text: line,
        caption: shortCaption,
        isAnswer: entry.isAnswer,
        newBullet: idx === 0,
      });
    });
  }

  // Progressive write timing: 0..0.34 draws visual diagram, 0.34..0.96 writes notes line-by-line
  let activeMarkerX = leftX + leftW * 0.5 + Math.cos(p * Math.PI * 3) * 85;
  let activeMarkerY = leftY + leftH * 0.45 + Math.sin(p * Math.PI * 2) * 55;
  let activeCaption = scene.simulationSpec.title || scene.title;

  let curY = 128;
  const rowCount = Math.max(1, noteRows.length);
  const rowSpacing = Math.min(44, Math.max(30, Math.floor((430 - curY) / rowCount)));

  noteRows.forEach((row, idx) => {
    const rowStart = 0.28 + (idx / rowCount) * 0.66;
    const rowSpan = 0.66 / rowCount;
    const rowT = clamp01((p - rowStart) / Math.max(0.08, rowSpan));

    if (rowT > 0.01) {
      const textX = rightX + 20;
      const drawFont = row.isAnswer
        ? "800 17px ui-sans-serif, system-ui, sans-serif"
        : row.newBullet
          ? "700 16px ui-sans-serif, system-ui, sans-serif"
          : "600 15px ui-sans-serif, system-ui, sans-serif";
      ctx.font = drawFont;
      const textW = Math.min(rightW - 24, ctx.measureText(row.text).width);
      const isRowActive = rowT > 0.02 && rowT < 0.99;

      if (row.newBullet) {
        ctx.fillStyle = row.isAnswer ? "#34d399" : "#22d3ee";
        ctx.beginPath();
        ctx.arc(rightX + 8, curY - 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (row.isAnswer || isRowActive) {
        ctx.save();
        ctx.fillStyle = row.isAnswer
          ? "rgba(16, 185, 129, 0.14)"
          : "rgba(34, 211, 238, 0.11)";
        ctx.strokeStyle = row.isAnswer
          ? "rgba(52, 211, 153, 0.48)"
          : "rgba(56, 189, 248, 0.35)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(textX - 8, curY - 21, Math.min(rightW - 14, textW + 18) * Math.min(1, rowT * 1.15), 30, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(textX - 4, curY - 22, (textW + 12) * rowT, 34);
      ctx.clip();
      ctx.fillStyle = row.isAnswer ? "#6ee7b7" : isRowActive ? "#fef08a" : "#f1f5f9";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(row.text, textX, curY, rightW - 24);
      ctx.restore();

      if (isRowActive) {
        activeMarkerX = textX + textW * rowT;
        activeMarkerY = curY - 4;
        activeCaption = row.caption;
      } else if (rowT >= 0.99 && idx === rowCount - 1) {
        activeMarkerX = textX + textW;
        activeMarkerY = curY - 4;
        activeCaption = row.caption;
      }
    }

    curY += rowSpacing;
  });

  // Key Equation Footer Pill at bottom-right when explanation highlights key rule
  if (scene.simulationSpec.equation && p >= 0.52) {
    const eqT = clamp01((p - 0.52) / 0.25);
    ctx.save();
    ctx.globalAlpha = eqT;
    ctx.fillStyle = "rgba(250, 204, 21, 0.12)";
    ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(rightX, VH - 64, rightW, 42, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fde047";
    ctx.font = "800 15px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(scene.simulationSpec.equation, rightX + rightW / 2, VH - 43, rightW - 22);
    ctx.restore();
  }

  // Animated metallic glowing stylus marker on active stroke or note
  drawStylusMarker(ctx, {
    x: activeMarkerX,
    y: activeMarkerY,
    visible: p > 0.01 && p < 0.985,
    color: p < 0.32 ? "#22d3ee" : "#fde047",
    angleDeg: -26 + Math.sin(p * Math.PI * 10) * 5,
    caption: activeCaption,
  });

  ctx.restore();
  return {
    caption: activeCaption,
    markerX: activeMarkerX,
    markerY: activeMarkerY,
    focusX: clamp01(activeMarkerX / VW),
    focusY: clamp01(activeMarkerY / VH),
  };
}
