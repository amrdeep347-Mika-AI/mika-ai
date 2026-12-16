import type { BoardSimulationSpec } from "./sceneTypes";

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawVectorArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 2.6,
  headSize = 8
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headSize * Math.cos(angle - 0.44), y2 - headSize * Math.sin(angle - 0.44));
  ctx.lineTo(x2 - headSize * Math.cos(angle + 0.44), y2 - headSize * Math.sin(angle + 0.44));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawShadedSphere(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  highlightColor: string,
  baseColor: string,
  shadowColor: string,
  label?: string
) {
  ctx.save();
  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.1, x, y, r);
  grad.addColorStop(0, highlightColor);
  grad.addColorStop(0.55, baseColor);
  grad.addColorStop(1, shadowColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rim shine
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (label) {
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${Math.max(10, Math.round(r * 0.62))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 1);
  }
  ctx.restore();
}

/**
 * Class 6 Mathematics — Fractions:
 * Renders a perspective-tilted 3D fractional pizza/pie with golden crust depth,
 * extruded slices lifting cleanly out as selected, plus a synchronized equivalent fraction bar.
 */
function renderRichFractionScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: BoardSimulationSpec,
  p: number,
  tSec: number
) {
  const den = Math.max(2, Math.min(10, spec.denominator ?? 4));
  const num = Math.max(1, Math.min(den, spec.numerator ?? 3));

  const cx = w * 0.5;
  const cy = h * 0.46;
  const rx = Math.min(w * 0.34, h * 0.28, 114);
  const ry = rx * 0.62; // Isometric 3D plate tilt
  const depth = Math.max(12, rx * 0.21);

  // Studio table shadow ellipse
  ctx.save();
  const tableGrad = ctx.createRadialGradient(cx, cy + depth + 10, 6, cx, cy + depth + 10, rx * 1.25);
  tableGrad.addColorStop(0, "rgba(2, 6, 23, 0.72)");
  tableGrad.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = tableGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + depth + 10, rx * 1.25, ry * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const splitProg = easeOutCubic(clamp01(p / 0.38));
  const shadeProg = clamp01((p - 0.3) / 0.52);
  const activeSlices = shadeProg * num;
  const angleStep = (Math.PI * 2) / den;

  // Painter's order: draw back-to-front by slice mid-angle sin()
  const order = Array.from({ length: den }, (_, i) => i).sort((a, b) => {
    const ma = -Math.PI / 2 + (a + 0.5) * angleStep;
    const mb = -Math.PI / 2 + (b + 0.5) * angleStep;
    return Math.sin(ma) - Math.sin(mb);
  });

  for (const idx of order) {
    const a0 = -Math.PI / 2 + idx * angleStep;
    const a1 = a0 + angleStep;
    const midA = (a0 + a1) / 2;
    const sliceFill = clamp01(activeSlices - idx);
    const isSelected = sliceFill > 0.05;
    const pullOut = isSelected ? easeInOutSine(sliceFill) * (8 + Math.sin(tSec * 2.5 + idx) * 1.5) : 0;

    const ox = Math.cos(midA) * pullOut * 0.7;
    const oy = Math.sin(midA) * pullOut * 0.45 - (isSelected ? easeInOutSine(sliceFill) * 5 : 0);

    // 3D Crust Side Extrusion
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = isSelected ? "#0e7490" : "#1e293b";
    ctx.beginPath();
    ctx.ellipse(cx, cy + depth, rx, ry, 0, a0, a1);
    ctx.ellipse(cx, cy, rx, ry, 0, a1, a0, true);
    ctx.closePath();
    ctx.fill();

    // Slice Top Face with radial light gradient
    const sliceGrad = ctx.createRadialGradient(
      cx - rx * 0.2,
      cy - ry * 0.2,
      4,
      cx,
      cy,
      rx
    );
    if (isSelected) {
      sliceGrad.addColorStop(0, "#67e8f9");
      sliceGrad.addColorStop(0.65, "#06b6d4");
      sliceGrad.addColorStop(1, "#0e7490");
    } else {
      sliceGrad.addColorStop(0, "#334155");
      sliceGrad.addColorStop(1, "#0f172a");
    }

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, a0, a1);
    ctx.closePath();
    ctx.fillStyle = sliceGrad;
    ctx.fill();

    ctx.strokeStyle = isSelected ? "#a5f3fc" : "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = isSelected ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * rx * splitProg, cy + Math.sin(a0) * ry * splitProg);
    ctx.stroke();
    ctx.ellipse(cx, cy, rx, ry, 0, a0, a1);
    ctx.stroke();

    // Label 1/den cleanly on each slice top
    if (splitProg > 0.7) {
      ctx.fillStyle = isSelected ? "#042f2e" : "#94a3b8";
      ctx.font = "800 10px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `1/${den}`,
        cx + Math.cos(midA) * rx * 0.58,
        cy + Math.sin(midA) * ry * 0.58
      );
    }
    ctx.restore();
  }

  // Bottom Readout Bar showing exact count & percentage
  const activeCount = Math.min(num, Math.ceil(activeSlices));
  const pctVal = Math.round((activeCount / den) * 100);
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, 18, h - 38, w - 36, 26, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fde047";
  ctx.font = "800 11px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    `${activeCount} / ${den} Shaded Parts  =  ${pctVal}%`,
    cx,
    h - 25
  );
}

/**
 * Class 10 Science — Electricity:
 * Renders an illuminated lab benchtop DC circuit with 3D-shaded battery cell,
 * closing knife switch, volumetric tungsten bulb filament glow, analog ammeter needle,
 * and smooth luminous current flow beads.
 */
function renderRichCircuitScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  tSec: number
) {
  const left = 42;
  const right = w - 42;
  const top = 54;
  const bottom = h - 38;
  const midX = w * 0.5;
  const midY = (top + bottom) * 0.5;

  const switchProgress = clamp01((p - 0.1) / 0.2);
  const circuitClosed = switchProgress > 0.72;
  const brightness = circuitClosed ? 0.65 + 0.35 * easeInOutSine((Math.sin(tSec * 4.5) + 1) * 0.5) : 0;

  // Lab mat shadow plate
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.6)";
  ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
  drawRoundedRect(ctx, 22, 42, w - 44, h - 62, 12);
  ctx.fill();
  ctx.stroke();

  // Warm illuminated light wash from bulb onto lab bench
  if (brightness > 0.05) {
    const bulbHalo = ctx.createRadialGradient(right, midY, 4, right, midY, 72);
    bulbHalo.addColorStop(0, `rgba(253, 224, 71, ${(0.55 * brightness).toFixed(2)})`);
    bulbHalo.addColorStop(0.5, `rgba(250, 204, 21, ${(0.18 * brightness).toFixed(2)})`);
    bulbHalo.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = bulbHalo;
    ctx.beginPath();
    ctx.arc(right, midY, 72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Insulated Copper Circuit Track (split at top switch gap)
  const swGapStart = midX - 24;
  const swGapEnd = midX + 24;
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(swGapStart, top);
  ctx.lineTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.lineTo(right, top);
  ctx.lineTo(swGapEnd, top);
  ctx.stroke();

  // Inner metallic copper shine highlight
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Animated Knife Switch Blade swinging shut smoothly
  const bladeAngle = -(1 - switchProgress) * 0.65;
  ctx.save();
  ctx.translate(swGapStart, top);
  ctx.rotate(bladeAngle);
  ctx.strokeStyle = circuitClosed ? "#34d399" : "#94a3b8";
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(swGapEnd - swGapStart, 0);
  ctx.stroke();
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.arc(swGapEnd, top, 4, 0, Math.PI * 2);
  ctx.fill();

  // 3D Cylindrical Battery on left branch
  ctx.save();
  const batGrad = ctx.createLinearGradient(left - 14, midY - 22, left + 14, midY - 22);
  batGrad.addColorStop(0, "#1e293b");
  batGrad.addColorStop(0.4, "#475569");
  batGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = batGrad;
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, left - 14, midY - 22, 28, 44, 5);
  ctx.fill();
  ctx.stroke();
  // Positive red cap
  ctx.fillStyle = "#ef4444";
  drawRoundedRect(ctx, left - 14, midY - 22, 28, 12, 4);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 9px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("+ 6V -", left, midY + 9);
  ctx.restore();

  // Glass Light Bulb on right branch
  ctx.save();
  ctx.fillStyle = brightness > 0.05 ? `rgba(254, 240, 138, ${(0.28 + 0.55 * brightness).toFixed(2)})` : "rgba(30, 41, 59, 0.7)";
  ctx.strokeStyle = brightness > 0.05 ? "#fde047" : "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(right, midY, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tungsten filament coil
  ctx.strokeStyle = brightness > 0.05 ? "#ffffff" : "#64748b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(right - 6, midY + 5);
  ctx.lineTo(right - 3, midY - 4);
  ctx.lineTo(right, midY + 3);
  ctx.lineTo(right + 3, midY - 4);
  ctx.lineTo(right + 6, midY + 5);
  ctx.stroke();
  ctx.restore();

  // Live Analog Ammeter Dial along bottom wire
  const ammeterR = 19;
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(midX, bottom, ammeterR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const needleAngle = -Math.PI * 0.8 + (circuitClosed ? 1.15 : 0);
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(midX, bottom + 2);
  ctx.lineTo(
    midX + Math.cos(needleAngle) * (ammeterR - 4),
    bottom + Math.sin(needleAngle) * (ammeterR - 4)
  );
  ctx.stroke();
  ctx.fillStyle = "#bae6fd";
  ctx.font = "800 8px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(circuitClosed ? "A: 1.5A" : "A: 0A", midX, bottom + 13);
  ctx.restore();

  // Flowing Electron Charge Particles with trailing tails around closed loop
  if (circuitClosed) {
    const wLen = right - left;
    const hLen = bottom - top;
    const perim = wLen * 2 + hLen * 2;
    const flowPhase = (tSec * 0.34) % 1;
    for (let i = 0; i < 12; i++) {
      const dist = ((i / 12 + flowPhase) % 1) * perim;
      let ex = left;
      let ey = top;
      if (dist < hLen) {
        ex = left;
        ey = bottom - dist;
      } else if (dist < hLen + wLen) {
        ex = left + (dist - hLen);
        ey = top;
      } else if (dist < hLen * 2 + wLen) {
        ex = right;
        ey = top + (dist - hLen - wLen);
      } else {
        ex = right - (dist - hLen * 2 - wLen);
        ey = bottom;
      }
      ctx.fillStyle = "rgba(34, 211, 238, 0.32)";
      ctx.beginPath();
      ctx.arc(ex, ey, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#67e8f9";
      ctx.beginPath();
      ctx.arc(ex, ey, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = circuitClosed ? "#34d399" : "#94a3b8";
  ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    circuitClosed ? "Switch CLOSED → Current Flowing (I = V/R)" : "Switch OPEN → No Current",
    midX,
    h - 8
  );
  ctx.restore();
}

/**
 * Class 12 Physics — Electric Charges and Fields:
 * Renders 3D-shaded dipole charges (+q₁, -q₂), smooth curved cubic Bézier electric field lines,
 * moving test-charge probe pulses along field geometry, concentric equipotential rings,
 * and dynamic inverse-square force arrows.
 */
function renderRichElectrostaticsScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  tSec: number
) {
  const cy = h * 0.5;
  // Subtle oscillation showing distance scaling (F ∝ 1/r²)
  const sep = w * (0.24 + 0.03 * Math.sin(tSec * 1.1));
  const q1x = w * 0.5 - sep;
  const q2x = w * 0.5 + sep;

  // Concentric Equipotential Contours around +q1 and -q2
  ctx.save();
  const fieldReveal = easeOutCubic(clamp01(p / 0.55));
  const ripple = (tSec * 0.75) % 1;

  for (let ring = 1; ring <= 2; ring++) {
    ctx.strokeStyle = `rgba(56, 189, 248, ${(0.18 * fieldReveal).toFixed(2)})`;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(q1x, cy, 22 + ring * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(q2x, cy, 22 + ring * 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Pulsing energy wave radiating from +q1
  ctx.strokeStyle = `rgba(248, 113, 113, ${(0.42 * (1 - ripple)).toFixed(2)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(q1x, cy, 22 + ripple * 54, 0, Math.PI * 2);
  ctx.stroke();

  // Smooth Curved Dipole Electric Field Lines (+q1 -> -q2) with moving flux beads
  const curveHeights = [-88, -46, 0, 46, 88];
  curveHeights.forEach((archY, idx) => {
    const startX = q1x + 19;
    const endX = q2x - 19;
    const ctrlX = (startX + endX) * 0.5;
    const ctrlY = cy + archY * 1.45;

    ctx.strokeStyle = `rgba(56, 189, 248, ${(0.5 * fieldReveal).toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(startX, cy);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, cy);
    ctx.stroke();

    // Animated traveling test charge bead moving along each electric field curve
    if (fieldReveal > 0.3) {
      const u = (tSec * 0.55 + idx * 0.17) % 1;
      const inv = 1 - u;
      const px = inv * inv * startX + 2 * inv * u * ctrlX + u * u * endX;
      const py = inv * inv * cy + 2 * inv * u * ctrlY + u * u * cy;
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 3D-shaded Charges (+q1 red, -q2 blue)
  drawShadedSphere(ctx, q1x, cy, 21, "#fca5a5", "#ef4444", "#7f1d1d", "+q₁");
  drawShadedSphere(ctx, q2x, cy, 21, "#93c5fd", "#2563eb", "#1e3a8a", "-q₂");

  // Attractive electrostatic force vectors proportional to 1/r²
  const forceScale = Math.min(44, 24 + 10 * (1 - Math.sin(tSec * 1.1)));
  drawVectorArrow(ctx, q1x + 24, cy + 34, q1x + 24 + forceScale, cy + 34, "#fde047", 2.8, 8);
  drawVectorArrow(ctx, q2x - 24, cy + 34, q2x - 24 - forceScale, cy + 34, "#fde047", 2.8, 8);

  ctx.fillStyle = "#fde047";
  ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("F₁₂ = -F₂₁ ∝ q₁q₂ / r²", w * 0.5, h - 18);
  ctx.restore();
}

/**
 * Dispatches any visual simulation spec through Mika's illuminated 2D/3D educational scene library.
 */
export function renderRichEducationalScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: BoardSimulationSpec,
  progress: number,
  timeSec: number,
  fallbackRenderer: (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: BoardSimulationSpec,
    p: number,
    t: number
  ) => void,
  embedded = false
): void {
  const p = clamp01(progress);
  const drawBackdrop = (title: string) => {
    if (!embedded) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(6, 15, 34, 0.84)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      drawRoundedRect(ctx, 2, 2, width - 4, height - 4, 12);
      ctx.fill();
      ctx.stroke();
    } else {
      const stageGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        12,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.55
      );
      stageGlow.addColorStop(0, "rgba(14, 116, 144, 0.14)");
      stageGlow.addColorStop(1, "rgba(6, 15, 34, 0)");
      ctx.fillStyle = stageGlow;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.fillStyle = "#67e8f9";
    ctx.font = embedded ? "800 13px ui-sans-serif, system-ui, sans-serif" : "700 11px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(title.slice(0, 44), 14, embedded ? 22 : 19);
  };

  if (spec.kind === "fraction-split") {
    ctx.save();
    drawBackdrop(spec.title);
    renderRichFractionScene(ctx, width, height, spec, p, timeSec);
    ctx.restore();
    return;
  }

  if (spec.kind === "circuit-current") {
    ctx.save();
    drawBackdrop(spec.title);
    renderRichCircuitScene(ctx, width, height, p, timeSec);
    ctx.restore();
    return;
  }

  if (spec.kind === "electrostatics-field") {
    ctx.save();
    drawBackdrop(spec.title);
    renderRichElectrostaticsScene(ctx, width, height, p, timeSec);
    ctx.restore();
    return;
  }

  // Fallback to complete 18-subject Canvas2D simulation suite
  if (!embedded) {
    fallbackRenderer(ctx, width, height, spec, p, timeSec);
  } else {
    ctx.save();
    fallbackRenderer(ctx, width, height, spec, p, timeSec);
    ctx.restore();
  }
}
