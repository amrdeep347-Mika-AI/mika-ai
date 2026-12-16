import type { BoardSimulationSpec, SimulationKind } from "./sceneTypes";
import type { LessonLanguage } from "@/lib/curriculum/normalize";

export interface SimulationDetectInput {
  subjectName?: string;
  chapterName?: string;
  topicName?: string;
  stepTitle?: string;
  boardInstruction?: string;
  boardContent?: string;
  teacherSpeech?: string;
  language?: LessonLanguage;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Infers the most pedagogically helpful interactive simulation engine from the
 * active teaching step, curriculum subject, and topic context.
 */
export function detectSimulationSpec(
  input: SimulationDetectInput
): BoardSimulationSpec | undefined {
  const subject = (input.subjectName ?? "").toLowerCase();
  const title = input.stepTitle ?? input.topicName ?? "Concept Visual";
  const body = `${input.topicName ?? ""} ${input.chapterName ?? ""} ${input.stepTitle ?? ""} ${input.boardInstruction ?? ""} ${input.boardContent ?? ""} ${input.teacherSpeech ?? ""}`;
  const lower = body.toLowerCase();

  // 1. Physics / Electrostatics & Electricity (respect explicit chapter/topic before generic keyword overlap)
  const topicChapterLower = `${input.topicName ?? ""} ${input.chapterName ?? ""}`.toLowerCase();
  const explicitCircuitTopic =
    /electricity|electric current|circuit|ohm|resistor|voltage|potential difference|ampere|series|parallel|विद्युत धारा|परिपथ/.test(
      topicChapterLower
    );
  const explicitElectrostaticsTopic =
    /electrostatic|electric charges and fields|coulomb|gauss|dipole|electric field|विद्युत क्षेत्र/.test(
      topicChapterLower
    );

  if (
    explicitCircuitTopic ||
    (!explicitElectrostaticsTopic &&
      /circuit|ohm|current|resistor|voltage|potential difference|ampere|series|parallel|battery|bulb|विद्युत परिपथ|धारा/.test(
        lower
      ))
  ) {
    return {
      kind: "circuit-current",
      title: input.language === "Hindi" ? "विद्युत परिपथ में धारा प्रवाह" : "Live Electric Circuit Flow",
      subtitle: "V = I × R",
      primaryMetric: "Closed Loop Current",
    };
  }

  if (
    explicitElectrostaticsTopic ||
    /coulomb|electrostatic|electric field|point charge|permittivity|gauss|flux|dipole|\bq1\b|\bq2\b|विद्युत क्षेत्र|आवेश/.test(
      lower
    )
  ) {
    return {
      kind: "electrostatics-field",
      title: input.language === "Hindi" ? "स्थिरवैद्युत बल और क्षेत्र" : "Electrostatic Field & Force",
      subtitle: "F = k |q₁q₂| / r²",
      primaryMetric: "Inverse-Square Field",
      equation: input.boardContent?.split("\n")[0]?.slice(0, 48),
    };
  }

  if (
    /velocity|acceleration|kinematic|projectile|newton|force|friction|gravity|momentum|laws of motion|displacement|गति|त्वरण|बल/.test(
      lower
    )
  ) {
    return {
      kind: "motion-kinematics",
      title: input.language === "Hindi" ? "गति, वेग और बल" : "Motion, Velocity & Force",
      subtitle: "v = u + at • F = ma",
      primaryMetric: "Vector Kinematics",
    };
  }

  // 2. Biology & Chemistry
  if (/heart|blood|ventricle|atrium|artery|vein|circulation|cardiac|हृदय|रक्त/.test(lower)) {
    return {
      kind: "heart-pump",
      title: input.language === "Hindi" ? "हृदय और रक्त परिसंचरण" : "Cardiac Pumping & Circulation",
      subtitle: "4 Chambers • Oxygenated ↔ Deoxygenated",
    };
  }

  if (/solid|liquid|gas|melting|boiling|evaporat|condens|states of matter|ठोस|द्रव|गैस/.test(lower)) {
    return {
      kind: "matter-phases",
      title: input.language === "Hindi" ? "पदार्थ की अवस्थाएँ (कण गति)" : "States of Matter Particle Sim",
      subtitle: "Solid Lattice ↔ Liquid Flow ↔ Gas Motion",
    };
  }

  if (/orbit|planet|solar system|earth|moon|revolution|rotation|eclipse|सौर मंडल|ग्रह|कक्षा/.test(lower)) {
    return {
      kind: "planetary-orbit",
      title: input.language === "Hindi" ? "ग्रहीय कक्षीय गति" : "Orbital Motion Simulation",
      subtitle: "Centripetal Gravity & Orbit",
    };
  }

  if (/photosynthesis|chlorophyll|stomata|leaf|root|stem|xylem|प्रकाश संश्लेषण|पत्ती/.test(lower)) {
    return {
      kind: "plant-photosynthesis",
      title: input.language === "Hindi" ? "प्रकाश संश्लेषण प्रक्रिया" : "Photosynthesis Process",
      subtitle: "Sunlight + CO₂ + H₂O → Glucose + O₂",
    };
  }

  if (/nucleus|cell membrane|cytoplasm|mitochondri|organelle|कोशिका/.test(lower)) {
    return {
      kind: "cell-diagram",
      title: input.language === "Hindi" ? "कोशिका संरचना" : "Interactive Cell Explorer",
      subtitle: "Membrane • Cytoplasm • Nucleus",
    };
  }

  if (
    subject.includes("chem") ||
    /atom|molecule|covalent|ionic|valency|electron|proton|reaction|equation|परमाणु|अणु|अभिक्रिया/.test(
      lower
    )
  ) {
    return {
      kind: "chemistry-reaction",
      title: input.language === "Hindi" ? "अणु और रासायनिक बंधन" : "Atomic & Molecular Reaction",
      subtitle: "Bond Formation & Shell Electrons",
    };
  }

  // 3. Mathematics
  const fracMatch = body.match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b/);
  const explicitFractionTopic = /fraction|numerator|denominator|भिन्न/.test(topicChapterLower);
  if (
    explicitFractionTopic ||
    fracMatch ||
    /fraction|numerator|denominator|half|quarter|thirds|भिन्न/.test(lower)
  ) {
    const numRaw = fracMatch ? Number.parseInt(fracMatch[1], 10) : 2;
    const denRaw = fracMatch ? Number.parseInt(fracMatch[2], 10) : 4;
    const den = Number.isFinite(denRaw) && denRaw >= 2 && denRaw <= 10 ? denRaw : 4;
    const numerator =
      Number.isFinite(numRaw) && numRaw >= 1 && numRaw <= den ? numRaw : Math.min(2, den);
    return {
      kind: "fraction-split",
      title: input.language === "Hindi" ? `समान भाग: ${numerator}/${den}` : `Equal Parts Visual: ${numerator}/${den}`,
      subtitle: `${numerator} shaded of ${den} equal parts`,
      numerator,
      denominator: den,
    };
  }

  const mulMatch = lower.match(/\b([2-9])\s*[×x*]\s*([2-9])\b/);
  if (
    mulMatch ||
    /multiply|multiplication|repeated addition|times table|groups of|गुणा/.test(lower)
  ) {
    const rows = mulMatch ? Math.min(6, Number.parseInt(mulMatch[1], 10)) : 3;
    const cols = mulMatch ? Math.min(8, Number.parseInt(mulMatch[2], 10)) : 4;
    return {
      kind: "multiplication-array",
      title: input.language === "Hindi" ? `गुणा = बार-बार जोड़ (${rows} × ${cols})` : `Repeated Addition Array (${rows} × ${cols})`,
      subtitle: `${Array.from({ length: rows }, () => cols).join(" + ")} = ${rows * cols}`,
      rows,
      cols,
    };
  }

  const degMatch = body.match(/\b(\d{2,3})\s*(?:°|degree|deg)\b/i);
  if (degMatch || /\bangle\b|\bright angle\b|\bacute\b|\bobtuse\b|कोण/.test(lower)) {
    const angleDeg = degMatch
      ? Math.max(15, Math.min(170, Number.parseInt(degMatch[1], 10)))
      : lower.includes("right")
        ? 90
        : lower.includes("obtuse")
          ? 125
          : 55;
    return {
      kind: "angle-rotate",
      title: input.language === "Hindi" ? `कोण निर्माण: ${angleDeg}°` : `Rotating Angle Builder: ${angleDeg}°`,
      subtitle: angleDeg === 90 ? "Right Angle (90°)" : angleDeg < 90 ? "Acute (< 90°)" : "Obtuse (> 90°)",
      angleDeg,
    };
  }

  if (/graph|coordinate|plot|slope|parabola|linear equation|x-axis|y-axis|ग्राफ|निर्देशांक/.test(lower)) {
    return {
      kind: "graph-plot",
      title: input.language === "Hindi" ? "निर्देशांक और ग्राफ" : "Progressive Function Graph",
      subtitle: "Points → Smooth Curve",
      equation: input.boardContent?.split("\n")[0]?.slice(0, 36),
    };
  }

  if (/\bsquare\b|वर्ग/.test(lower)) {
    return {
      kind: "square-draw",
      title: input.language === "Hindi" ? "वर्ग निर्माण (4 बराबर भुजाएँ)" : "Square Construction (4 Equal Sides)",
      subtitle: "Equal Sides + 90° Corners",
    };
  }

  if (/number line|addition|subtraction|pattern|skip count|decimal|संख्या रेखा/.test(lower)) {
    const nums = (body.match(/\b\d{1,3}\b/g) ?? ["2", "4", "6", "8"]).slice(0, 5);
    return {
      kind: "number-transform",
      title: input.language === "Hindi" ? "संख्या पैटर्न और छलांग" : "Number Progression & Hops",
      terms: nums,
    };
  }

  // 4. Geography, History & English
  if (
    subject.includes("geo") ||
    /river|mountain|monsoon|rain|climate|latitude|equator|watershed|नदी|पर्वत|जलवायु/.test(lower)
  ) {
    return {
      kind: "geography-climate",
      title: input.language === "Hindi" ? "भौगोलिक जल चक्र और भू-आकृति" : "Relief, Monsoon & River Flow",
      subtitle: "Moisture Rise → Rain → River Basin",
    };
  }

  if (
    subject.includes("hist") ||
    /timeline|century|empire|dynasty|revolution|independence|इतिहास|कालक्रम/.test(lower) ||
    /\b1[5-9]\d{2}\b|\b20[0-2]\d\b/.test(body)
  ) {
    const years = (body.match(/\b1[5-9]\d{2}\b|\b20[0-2]\d\b/g) ?? ["1857", "1920", "1947"]).slice(
      0,
      4
    );
    return {
      kind: "history-timeline",
      title: input.language === "Hindi" ? "ऐतिहासिक कालक्रम" : "Chronological Event Timeline",
      years,
    };
  }

  if (
    subject.includes("eng") ||
    subject.includes("hindi") ||
    /noun|verb|adjective|adverb|sentence|tense|subject|predicate|clause|grammar|व्याकरण/.test(lower)
  ) {
    return {
      kind: "english-sentence",
      title,
      subtitle: "Subject → Action Verb → Object",
      terms: ["Subject (Who)", "Verb (Action)", "Object / Complement"],
    };
  }

  return undefined;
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

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 2.5
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 8 * Math.cos(angle - 0.45), y2 - 8 * Math.sin(angle - 0.45));
  ctx.lineTo(x2 - 8 * Math.cos(angle + 0.45), y2 - 8 * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Renders the synchronized 60 FPS educational visual simulation cleanly inside a Canvas2D
 * viewport aligned strictly with timeline progress [0..1] and monotonic animation clock.
 */
export function renderEducationalSimulation(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: BoardSimulationSpec,
  progress: number,
  timeSec: number
): void {
  const p = clamp01(progress);
  ctx.clearRect(0, 0, width, height);

  // Clean subtle simulation backdrop pill
  ctx.save();
  ctx.fillStyle = "rgba(7, 17, 36, 0.72)";
  ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, 2, 2, width - 4, height - 4, 12);
  ctx.fill();
  ctx.stroke();

  // Header badge inside simulation frame
  ctx.fillStyle = "#67e8f9";
  ctx.font = "700 11px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(spec.title.slice(0, 42), 12, 19);
  if (spec.subtitle) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(spec.subtitle.slice(0, 48), 12, 33);
  }

  const cx = width * 0.5;
  const cy = height * 0.58;

  const kind: SimulationKind = spec.kind;
  switch (kind) {
    case "multiplication-array": {
      const rows = spec.rows ?? 3;
      const cols = spec.cols ?? 4;
      const cellX = Math.min(28, (width - 56) / Math.max(1, cols));
      const cellY = Math.min(24, (height - 76) / Math.max(1, rows));
      const originX = cx - ((cols - 1) * cellX) / 2;
      const originY = 56;
      const totalDots = rows * cols;
      const visibleDots = Math.floor(easeOutCubic(Math.min(1, p * 1.25)) * totalDots);

      for (let r = 0; r < rows; r++) {
        const y = originY + r * cellY;
        const rowFilled = visibleDots > r * cols;
        if (rowFilled) {
          ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
          ctx.lineWidth = 1.4;
          drawRoundedRect(ctx, originX - 12, y - 9, (cols - 1) * cellX + 24, 18, 9);
          ctx.stroke();
        }
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const x = originX + c * cellX;
          if (idx < visibleDots) {
            ctx.fillStyle = r % 2 === 0 ? "#22d3ee" : "#34d399";
            ctx.beginPath();
            ctx.arc(x, y, 5.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.strokeStyle = "rgba(148,163,184,0.28)";
            ctx.beginPath();
            ctx.arc(x, y, 4.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      if (p > 0.72) {
        ctx.fillStyle = "#fde047";
        ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${rows} × ${cols} = ${rows * cols}`, cx, height - 14);
      }
      break;
    }

    case "fraction-split": {
      const den = spec.denominator ?? 4;
      const num = spec.numerator ?? 2;
      const radius = Math.min(width * 0.24, height * 0.28, 46);
      const splitProgress = easeOutCubic(clamp01(p / 0.45));
      const shadeProgress = clamp01((p - 0.35) / 0.5);
      const targetAngleStep = (Math.PI * 2) / den;

      // Shaded slices progressively lighting up clockwise
      const activeSlices = shadeProgress * num;
      for (let i = 0; i < den; i++) {
        const a0 = -Math.PI / 2 + i * targetAngleStep;
        const a1 = a0 + targetAngleStep;
        const sliceFill = clamp01(activeSlices - i);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.closePath();
        ctx.fillStyle =
          sliceFill > 0.05
            ? `rgba(34, 211, 238, ${(0.18 + 0.62 * sliceFill).toFixed(2)})`
            : "rgba(15, 23, 42, 0.75)";
        ctx.fill();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(
          cx + Math.cos(a0) * radius * splitProgress,
          cy + Math.sin(a0) * radius * splitProgress
        );
        ctx.stroke();
      }
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        `${Math.min(num, Math.ceil(activeSlices))}/${den}`,
        cx,
        height - 12
      );
      break;
    }

    case "angle-rotate": {
      const targetDeg = spec.angleDeg ?? 60;
      const curDeg = targetDeg * easeOutCubic(clamp01(p / 0.78));
      const rad = (-curDeg * Math.PI) / 180;
      const vx = width * 0.28;
      const vy = height * 0.74;
      const armLen = Math.min(width * 0.48, height * 0.48);

      drawArrow(ctx, vx, vy, vx + armLen, vy, "#22d3ee", 2.5);
      drawArrow(
        ctx,
        vx,
        vy,
        vx + armLen * Math.cos(rad),
        vy + armLen * Math.sin(rad),
        "#34d399",
        2.8
      );

      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(vx, vy, Math.min(34, armLen * 0.42), rad, 0);
      ctx.stroke();

      ctx.fillStyle = "#fde047";
      ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${Math.round(curDeg)}°`, vx + 40, vy - 18);
      break;
    }

    case "square-draw": {
      const side = Math.min(width * 0.46, height * 0.48);
      const sx = cx - side / 2;
      const sy = cy - side / 2 + 4;
      const trace = clamp01(p / 0.75) * 4;
      const pts: Array<[number, number]> = [
        [sx, sy],
        [sx + side, sy],
        [sx + side, sy + side],
        [sx, sy + side],
        [sx, sy],
      ];
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const segP = clamp01(trace - i);
        if (segP <= 0) break;
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + (x2 - x1) * segP, y1 + (y2 - y1) * segP);
        ctx.stroke();
      }
      if (p > 0.78) {
        const pulse = 0.45 + 0.35 * Math.sin(timeSec * 4.5);
        ctx.strokeStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(sx - 5, sy - 5, side + 10, side + 10);
      }
      break;
    }

    case "graph-plot": {
      const gx = 32;
      const gy = height - 24;
      const gw = width - 52;
      const gh = height - 66;
      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy - gh);
      ctx.lineTo(gx, gy);
      ctx.lineTo(gx + gw, gy);
      ctx.stroke();

      const steps = 28;
      const drawnSteps = Math.max(2, Math.floor(easeOutCubic(p) * steps));
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i <= drawnSteps; i++) {
        const u = i / steps;
        const x = gx + u * gw;
        const y = gy - (0.18 + 0.72 * (u * u)) * gh;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        if (i % 7 === 0) {
          ctx.fillStyle = "#fde047";
          ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
        }
      }
      ctx.stroke();
      break;
    }

    case "circuit-current": {
      const left = 30;
      const right = width - 30;
      const top = 52;
      const bottom = height - 24;
      const loopPts: Array<[number, number]> = [
        [left, bottom],
        [left, top],
        [right, top],
        [right, bottom],
        [left, bottom],
      ];

      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(loopPts[0][0], loopPts[0][1]);
      for (let i = 1; i < loopPts.length; i++) {
        ctx.lineTo(loopPts[i][0], loopPts[i][1]);
      }
      ctx.stroke();

      // Battery symbol on left branch
      ctx.fillStyle = "#061224";
      ctx.fillRect(left - 8, cy - 16, 16, 32);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(left - 10, cy - 8);
      ctx.lineTo(left + 10, cy - 8);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left - 5, cy + 6);
      ctx.lineTo(left + 5, cy + 6);
      ctx.stroke();

      // Glowing bulb on right branch
      const switchClosed = p > 0.22;
      const glowAlpha = switchClosed ? 0.45 + 0.3 * Math.sin(timeSec * 5) : 0.12;
      ctx.fillStyle = `rgba(250, 204, 21, ${glowAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(right, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(right, cy, 9, 0, Math.PI * 2);
      ctx.stroke();

      // Moving glowing current electrons along closed circuit
      if (switchClosed) {
        const perimeter = (right - left) * 2 + (bottom - top) * 2;
        const speedOffset = (timeSec * 0.42) % 1;
        for (let b = 0; b < 8; b++) {
          const dist = ((b / 8 + speedOffset) % 1) * perimeter;
          const topLen = right - left;
          const sideLen = bottom - top;
          let ex = left;
          let ey = top;
          if (dist < sideLen) {
            ex = left;
            ey = bottom - dist;
          } else if (dist < sideLen + topLen) {
            ex = left + (dist - sideLen);
            ey = top;
          } else if (dist < sideLen * 2 + topLen) {
            ex = right;
            ey = top + (dist - sideLen - topLen);
          } else {
            ex = right - (dist - sideLen * 2 - topLen);
            ey = bottom;
          }
          ctx.fillStyle = "#22d3ee";
          ctx.beginPath();
          ctx.arc(ex, ey, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case "electrostatics-field": {
      const qx1 = cx - width * 0.18;
      const qx2 = cx + width * 0.18;
      const radius = 14;
      const ripple = (timeSec * 0.85) % 1;

      // Radiating field rings around positive source charge
      ctx.strokeStyle = `rgba(34, 211, 238, ${(0.55 * (1 - ripple)).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(qx1, cy, radius + ripple * 44, 0, Math.PI * 2);
      ctx.stroke();

      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const rStart = radius + 4;
        const rEnd = radius + 22 + 12 * easeOutCubic(p);
        drawArrow(
          ctx,
          qx1 + Math.cos(ang) * rStart,
          cy + Math.sin(ang) * rStart,
          qx1 + Math.cos(ang) * rEnd,
          cy + Math.sin(ang) * rEnd,
          "rgba(56, 189, 248, 0.75)",
          1.4
        );
      }

      // +Q and -q interaction pair
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(qx1, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("+q₁", qx1, cy + 4);

      ctx.fillStyle = "#3b82f6";
      ctx.beginPath();
      ctx.arc(qx2, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText("-q₂", qx2, cy + 4);

      drawArrow(ctx, qx2 - radius - 4, cy, qx1 + radius + 8, cy, "#fde047", 2.4);
      break;
    }

    case "motion-kinematics": {
      const trackY = cy + 16;
      const startX = 28;
      const endX = width - 36;
      const x = startX + (endX - startX) * ((0.15 + 0.72 * easeOutCubic(p) + (Math.sin(timeSec * 1.4) + 1) * 0.08) % 0.92);

      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, trackY);
      ctx.lineTo(endX, trackY);
      ctx.stroke();

      ctx.fillStyle = "#22d3ee";
      drawRoundedRect(ctx, x - 14, trackY - 22, 28, 18, 5);
      ctx.fill();
      drawArrow(ctx, x + 16, trackY - 13, x + 46, trackY - 13, "#34d399", 2.5);
      ctx.fillStyle = "#34d399";
      ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("v", x + 50, trackY - 10);
      break;
    }

    case "heart-pump": {
      const beat = 1 + 0.09 * Math.max(0, Math.sin(timeSec * 4.6));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(beat, beat);
      ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, -32, -26, 64, 52, 16);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawArrow(ctx, cx - 54, cy - 10, cx - 34, cy - 10, "#38bdf8", 2.2);
      drawArrow(ctx, cx + 34, cy + 10, cx + 56, cy + 10, "#f87171", 2.2);
      break;
    }

    case "matter-phases": {
      const cols = 3;
      const gap = 10;
      const boxW = (width - 28 - gap * 2) / cols;
      const boxH = height - 62;
      const labels = ["Solid", "Liquid", "Gas"];
      for (let m = 0; m < 3; m++) {
        const bx = 14 + m * (boxW + gap);
        const by = 46;
        ctx.strokeStyle = m === 0 ? "#38bdf8" : m === 1 ? "#34d399" : "#facc15";
        ctx.strokeRect(bx, by, boxW, boxH);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(labels[m], bx + boxW / 2, by + boxH - 6);

        for (let k = 0; k < 6; k++) {
          const px =
            m === 0
              ? bx + boxW * (0.28 + (k % 3) * 0.22) + Math.sin(timeSec * 12 + k) * 1.4
              : m === 1
                ? bx + boxW * (0.25 + ((k + Math.sin(timeSec * 2 + k) * 0.4) % 3) * 0.22)
                : bx + boxW * (0.2 + ((Math.sin(timeSec * 3.8 + k * 2.1) + 1) * 0.3));
          const py =
            m === 0
              ? by + boxH * (0.34 + Math.floor(k / 3) * 0.22) + Math.cos(timeSec * 12 + k) * 1.4
              : m === 1
                ? by + boxH * (0.45 + Math.floor(k / 3) * 0.16 + Math.cos(timeSec * 2.6 + k) * 0.06)
                : by + boxH * (0.22 + ((Math.cos(timeSec * 4.1 + k * 1.7) + 1) * 0.24));
          ctx.fillStyle = m === 0 ? "#38bdf8" : m === 1 ? "#34d399" : "#facc15";
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case "planetary-orbit": {
      const rx = Math.min(82, width * 0.34);
      const ry = Math.min(36, height * 0.24);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();

      const ang = timeSec * 1.35 + p * Math.PI * 2;
      const px = cx + Math.cos(ang) * rx;
      const py = cy + Math.sin(ang) * ry;
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "plant-photosynthesis": {
      ctx.fillStyle = "rgba(34, 197, 94, 0.25)";
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 44, 22, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const rayT = (timeSec * 0.9) % 1;
      drawArrow(ctx, cx - 52, 42, cx - 22 + rayT * 10, cy - 10 + rayT * 10, "#fde047", 2.2);
      const o2Y = cy - 16 - ((timeSec * 22) % 24);
      ctx.fillStyle = "#67e8f9";
      ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("O₂ ↑", cx + 32, o2Y);
      break;
    }

    case "cell-diagram": {
      const r = Math.min(44, height * 0.28);
      ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const nucR = 14 + Math.sin(timeSec * 3) * 1.5;
      ctx.fillStyle = "rgba(167, 139, 250, 0.45)";
      ctx.strokeStyle = "#c084fc";
      ctx.beginPath();
      ctx.arc(cx, cy, nucR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "chemistry-reaction": {
      const sep = 42 * (1 - easeOutCubic(p) * 0.55);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(cx - sep, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#34d399";
      ctx.beginPath();
      ctx.arc(cx + sep, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      if (p > 0.5) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - sep + 13, cy);
        ctx.lineTo(cx + sep - 13, cy);
        ctx.stroke();
      }
      break;
    }

    case "geography-climate": {
      // Mountain relief + cloud + animated rain drops
      ctx.fillStyle = "rgba(34, 197, 94, 0.25)";
      ctx.strokeStyle = "#22c55e";
      ctx.beginPath();
      ctx.moveTo(28, height - 20);
      ctx.lineTo(cx, cy - 4);
      ctx.lineTo(width - 28, height - 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
      ctx.beginPath();
      ctx.ellipse(cx - 24, 58, 28, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      const dropY = 72 + ((timeSec * 36) % 28);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(cx - 32, dropY, 2, 6);
      ctx.fillRect(cx - 20, dropY + 5, 2, 6);
      break;
    }

    case "history-timeline": {
      const years = spec.years ?? ["1857", "1920", "1947"];
      const xStart = 34;
      const xEnd = width - 34;
      const progX = xStart + (xEnd - xStart) * easeOutCubic(p);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xStart, cy);
      ctx.lineTo(progX, cy);
      ctx.stroke();

      years.forEach((yr, idx) => {
        const nx = xStart + (idx / Math.max(1, years.length - 1)) * (xEnd - xStart);
        if (nx <= progX + 4) {
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(nx, cy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f8fafc";
          ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(yr, nx, cy - 12);
        }
      });
      break;
    }

    case "english-sentence": {
      const terms = spec.terms ?? ["Subject", "Verb", "Object"];
      const colors = ["#38bdf8", "#34d399", "#a78bfa"];
      const segW = (width - 40) / terms.length;
      terms.forEach((term, idx) => {
        const revealed = p >= idx / terms.length;
        if (!revealed) return;
        const bx = 20 + idx * segW;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.strokeStyle = colors[idx % colors.length];
        ctx.lineWidth = 1.8;
        drawRoundedRect(ctx, bx + 4, cy - 16, segW - 8, 32, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f8fafc";
        ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(term, bx + segW / 2, cy + 4);
      });
      break;
    }

    case "number-transform":
    default: {
      const terms = spec.terms ?? ["2", "4", "6", "8"];
      const stepW = (width - 52) / Math.max(1, terms.length - 1);
      ctx.strokeStyle = "rgba(148,163,184,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(26, cy + 12);
      ctx.lineTo(width - 26, cy + 12);
      ctx.stroke();

      const hops = Math.floor(easeOutCubic(p) * Math.max(1, terms.length - 1));
      terms.forEach((term, i) => {
        const tx = 26 + i * stepW;
        ctx.fillStyle = i <= hops ? "#22d3ee" : "#475569";
        ctx.beginPath();
        ctx.arc(tx, cy + 12, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(term, tx, cy + 28);
        if (i > 0 && i <= hops) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(tx - stepW / 2, cy + 10, stepW / 2, Math.PI, 0);
          ctx.stroke();
        }
      });
      break;
    }
  }

  ctx.restore();
}
