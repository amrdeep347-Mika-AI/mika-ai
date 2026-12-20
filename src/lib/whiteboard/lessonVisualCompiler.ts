import type { LessonExample, TeachingStep } from "@/lib/ai/types";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type {
  BoardSceneCategory,
  BoardVisualScene,
  Point2D,
  TimedBoardItem,
} from "./sceneTypes";
import { detectSimulationSpec } from "./simulationEngines";
import { planVisualTeachingStrategy } from "./visualTeachingIntelligence";

export interface CompileStepSceneInput {
  subjectName?: string;
  chapterName?: string;
  topicName?: string;
  step: TeachingStep;
  stepIndex: number;
  language?: LessonLanguage;
}

const BI_LABELS = {
  square: { en: "Square", hi: "वर्ग (Square)" },
  rectangle: { en: "Rectangle", hi: "आयत (Rectangle)" },
  triangle: { en: "Triangle", hi: "त्रिभुज (Triangle)" },
  circle: { en: "Circle", hi: "वृत्त (Circle)" },
  equalSides: { en: "4 Equal Sides", hi: "चारों भुजाएँ बराबर" },
  rightAngles: { en: "All Angles = 90°", hi: "सभी कोण = 90°" },
  oppositeEqual: { en: "Opposite Sides Equal", hi: "सम्मुख भुजाएँ बराबर" },
  radius: { en: "Radius (r)", hi: "त्रिज्या (r)" },
  center: { en: "Centre O", hi: "केंद्र O" },
  side: { en: "Side", hi: "भुजा" },
  length: { en: "Length (L)", hi: "लंबाई (L)" },
  width: { en: "Width (W)", hi: "चौड़ाई (W)" },
  perimeter: { en: "Perimeter", hi: "परिमाप" },
  angleSum: { en: "3 Vertices • 3 Angles", hi: "3 शीर्ष • 3 कोण" },
  solvingSteps: { en: "Step-by-Step Calculation", hi: "चरण-दर-चरण गणना" },
  answer: { en: "Answer", hi: "उत्तर" },
};

function labelText(
  key: keyof typeof BI_LABELS,
  language?: LessonLanguage
): string {
  return language === "Hindi" ? BI_LABELS[key].hi : BI_LABELS[key].en;
}

type DetectedDiagram =
  | "inside-outside"
  | "near-far"
  | "top-bottom"
  | "square"
  | "rectangle"
  | "triangle"
  | "circle"
  | "angle"
  | "line-ray-point"
  | "polygon"
  | "plant"
  | "cell"
  | "circuit"
  | "force"
  | "earth"
  | null;

function detectDiagramKind(
  text: string,
  subjectName?: string
): DetectedDiagram {
  const lower = text.toLowerCase();
  const subjectLower = (subjectName ?? "").toLowerCase();

  if (lower.includes("inside") && lower.includes("outside")) return "inside-outside";
  if (lower.includes("near") && lower.includes("far")) return "near-far";
  if (lower.includes("top") && lower.includes("bottom")) return "top-bottom";

  // Check science / geography diagrams when topic words strongly point to them
  if (
    /photosynthesis|chlorophyll|stomata|leaf|leaves|xylem|root hair|germinat|पत्ती|प्रकाश संश्लेषण|पौध/.test(
      lower
    )
  ) {
    return "plant";
  }
  if (/organelle|nucleus|cytoplasm|mitochondri|cell membrane|cell wall|कोशिका|केन्द्रक/.test(lower)) {
    return "cell";
  }
  if (/circuit|battery|filament|switch|electric current|conductor|insulator|परिपथ|बैटरी/.test(lower)) {
    return "circuit";
  }
  if (/friction|gravity|magnetic|push and pull|force|newtons|गुरुत्व|घर्षण|बल/.test(lower)) {
    return "force";
  }
  if (/equator|latitude|longitude|tropic of|hemisphere|globe|axis tilt|अक्षांश|देशांतर|भूमध्य/.test(lower)) {
    return "earth";
  }

  // Geometry shapes (English + Hindi + Hinglish keywords)
  if (/\btriangle\b|\btriangular\b|त्रिभुज/.test(lower)) return "triangle";
  if (
    /\b(?:draw|make|identify|what is|about|find|area|perimeter|shape)\b.*\bcircle\b|\bcircular\b|\bradius\b|\bdiameter\b|\bcircumference\b|वृत्त|त्रिज्या/.test(
      lower
    ) ||
    (/\bcircle\b/.test(lower) &&
      !/\bcircle\s+(?:the|that|this|each|all|it|them|\+|-|\d|a\s+(?:number|digit|term|word|sentence|answer|denominator|numerator))\b/.test(
        lower
      ))
  ) {
    return "circle";
  }
  if (/\bsquare\b|\bsquares\b|वर्ग/.test(lower)) return "square";
  if (/\brectangle\b|\brectangular\b|\brectangles\b|आयत/.test(lower)) return "rectangle";
  if (/\bpentagon\b|\bhexagon\b|\bpolygon\b|बहुभुज/.test(lower)) return "polygon";
  if (/\bangle\b|\brotating arm|\bright angle|\bacute\b|\bobtuse\b|कोण/.test(lower)) return "angle";
  if (
    (/\bline segment\b|\bray\b|\bpoint\b|किरण|रेखाखंड|बिंदु/.test(lower) &&
      (subjectLower.includes("math") || lower.includes("segment") || lower.includes("endpoint")))
  ) {
    return "line-ray-point";
  }

  return null;
}

function extractFraction(text: string): { num: number; den: number } | null {
  const match = text.match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b/);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  const den = Number.parseInt(match[2], 10);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 1 || den > 12 || num < 0 || num > den) {
    return null;
  }
  return { num, den };
}

function extractMeasurementUnits(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?\s*(?:cm|m|km|mm|सेमी|मी)\b/gi) ?? [];
  return matches.slice(0, 6).map((m) => m.replace(/\s+/g, " ").trim());
}

function extractSequenceNumbers(text: string): number[] | null {
  const match = text.match(/(\d+(?:\s*,\s*\d+){2,6})/);
  if (!match) return null;
  const nums = match[1]
    .split(",")
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
  return nums.length >= 3 ? nums : null;
}

/**
 * Extracts progressive math / concept lines from boardContent & boardInstruction
 * so multi-step calculations expand step-by-step instead of appearing all at once.
 */
function extractBoardExpressionLines(step: TeachingStep): string[] {
  const rawLines = step.boardContent
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\(.*\)$/.test(l));

  const expanded: string[] = [];
  for (const line of rawLines) {
    // Expand chained equalities like "P = 2 * (100 + 50) = 2 * 150 = 300 cm" into individual lines
    const equalsParts = line.split(/\s*=\s*/);
    if (equalsParts.length >= 3 && line.length > 26) {
      const lhs = equalsParts[0].trim();
      for (let i = 1; i < equalsParts.length; i++) {
        expanded.push(`${i === 1 ? lhs : " "} = ${equalsParts[i].trim()}`.trim());
      }
    } else {
      expanded.push(line);
    }
  }

  return expanded.slice(0, 7);
}

function looksLikeCalculationLine(line: string): boolean {
  return /[=×÷+\-→]/.test(line) && /\d|[a-zA-Z]\s*=/.test(line);
}

function wrapBoardLines(lines: string[], maxChars: number): string[] {
  const safeMax = Math.max(22, maxChars);
  const out: string[] = [];
  for (const raw of lines) {
    const clean = raw.trim();
    if (!clean) continue;
    if (clean.length <= safeMax) {
      out.push(clean);
      continue;
    }
    const words = clean.split(/\s+/);
    let current = "";
    for (const w of words) {
      if (!current) {
        current = w;
      } else if (current.length + 1 + w.length <= safeMax) {
        current += ` ${w}`;
      } else {
        out.push(current);
        current = w;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function buildSquareItems(
  originX: number,
  originY: number,
  size: number,
  sideLabels: [string, string, string, string],
  language: LessonLanguage | undefined,
  emphasizeEqualSides: boolean,
  startTime = 0.06,
  endTime = 0.62
): TimedBoardItem[] {
  const x1 = originX;
  const y1 = originY;
  const x2 = originX + size;
  const y2 = originY + size;
  const span = endTime - startTime;
  const t = (frac: number) => startTime + span * frac;

  const focusBox = {
    x: Math.max(0, originX - 48),
    y: Math.max(0, originY - 46),
    width: Math.min(800, size + 120),
    height: Math.min(440, size + 115),
  };

  const items: TimedBoardItem[] = [
    {
      id: "sq-side-1",
      startAt: t(0.0),
      endAt: t(0.18),
      cueKeywords: ["first", "side 1", "top", "square", "भुजा", "वर्ग"],
      caption: `${labelText("square", language)}: ${sideLabels[0]}`,
      focusBox,
      primitive: {
        kind: "line",
        x1,
        y1,
        x2,
        y2: y1,
        stroke: "#22d3ee",
        strokeWidth: 4,
        label: sideLabels[0],
        labelOffset: { x: 0, y: emphasizeEqualSides ? 18 : -16 },
        tickCount: emphasizeEqualSides ? 1 : undefined,
      },
    },
    {
      id: "sq-side-2",
      startAt: t(0.18),
      endAt: t(0.36),
      cueKeywords: ["second", "side 2", "90", "right", "दूसरी"],
      caption: `${labelText("square", language)}: ${sideLabels[1]}`,
      focusBox,
      primitive: {
        kind: "line",
        x1: x2,
        y1,
        x2,
        y2,
        stroke: "#22d3ee",
        strokeWidth: 4,
        label: sideLabels[1],
        labelOffset: { x: 28, y: 4 },
        tickCount: emphasizeEqualSides ? 1 : undefined,
      },
    },
    {
      id: "sq-side-3",
      startAt: t(0.36),
      endAt: t(0.54),
      cueKeywords: ["third", "side 3", "bottom", "equal", "तीसरी"],
      caption: `${labelText("square", language)}: ${sideLabels[2]}`,
      focusBox,
      primitive: {
        kind: "line",
        x1: x2,
        y1: y2,
        x2: x1,
        y2,
        stroke: "#22d3ee",
        strokeWidth: 4,
        label: sideLabels[2],
        labelOffset: { x: 0, y: 22 },
        tickCount: emphasizeEqualSides ? 1 : undefined,
      },
    },
    {
      id: "sq-side-4",
      startAt: t(0.54),
      endAt: t(0.72),
      cueKeywords: ["fourth", "side 4", "close", "four sides", "चौथी"],
      caption: `${labelText("square", language)}: ${sideLabels[3]}`,
      focusBox,
      primitive: {
        kind: "line",
        x1,
        y1: y2,
        x2: x1,
        y2: y1,
        stroke: "#22d3ee",
        strokeWidth: 4,
        label: sideLabels[3],
        labelOffset: { x: -30, y: 4 },
        tickCount: emphasizeEqualSides ? 1 : undefined,
      },
    },
    {
      id: "sq-corner-a",
      startAt: t(0.72),
      endAt: t(0.79),
      caption: labelText("rightAngles", language),
      focusBox,
      primitive: {
        kind: "rightAngle",
        vx: x1,
        vy: y1,
        angle1Deg: 0,
        angle2Deg: 90,
        size: 16,
        stroke: "#38bdf8",
      },
    },
    {
      id: "sq-corner-b",
      startAt: t(0.75),
      endAt: t(0.82),
      caption: labelText("rightAngles", language),
      focusBox,
      primitive: {
        kind: "rightAngle",
        vx: x2,
        vy: y1,
        angle1Deg: 90,
        angle2Deg: 180,
        size: 16,
        stroke: "#38bdf8",
      },
    },
    {
      id: "sq-corner-c",
      startAt: t(0.78),
      endAt: t(0.84),
      caption: labelText("rightAngles", language),
      focusBox,
      primitive: {
        kind: "rightAngle",
        vx: x2,
        vy: y2,
        angle1Deg: 180,
        angle2Deg: 270,
        size: 16,
        stroke: "#38bdf8",
      },
    },
    {
      id: "sq-corner-d",
      startAt: t(0.8),
      endAt: t(0.86),
      caption: labelText("rightAngles", language),
      focusBox,
      primitive: {
        kind: "rightAngle",
        vx: x1,
        vy: y2,
        angle1Deg: 270,
        angle2Deg: 360,
        size: 16,
        stroke: "#38bdf8",
      },
    },
    {
      id: "sq-vertices",
      startAt: t(0.72),
      endAt: t(0.84),
      primitive: {
        kind: "text",
        x: x1 - 16,
        y: y1 - 8,
        text: "A",
        color: "#cbd5e1",
        fontSize: 14,
        fontWeight: 800,
      },
    },
    {
      id: "sq-vertex-b",
      startAt: t(0.74),
      endAt: t(0.85),
      primitive: {
        kind: "text",
        x: x2 + 12,
        y: y1 - 8,
        text: "B",
        color: "#cbd5e1",
        fontSize: 14,
        fontWeight: 800,
      },
    },
    {
      id: "sq-vertex-c",
      startAt: t(0.76),
      endAt: t(0.86),
      primitive: {
        kind: "text",
        x: x2 + 12,
        y: y2 + 16,
        text: "C",
        color: "#cbd5e1",
        fontSize: 14,
        fontWeight: 800,
      },
    },
    {
      id: "sq-vertex-d",
      startAt: t(0.78),
      endAt: t(0.88),
      primitive: {
        kind: "text",
        x: x1 - 16,
        y: y2 + 16,
        text: "D",
        color: "#cbd5e1",
        fontSize: 14,
        fontWeight: 800,
      },
    },
  ];

  // Explicitly highlight all 4 equal sides with a glowing highlight frame + equal caption
  items.push({
    id: "sq-equal-highlight",
    startAt: t(0.84),
    endAt: t(1.0),
    cueKeywords: ["equal", "same", "four", "4 × side", "बराबर", "चारों"],
    caption: labelText("equalSides", language),
    focusBox,
    primitive: {
      kind: "highlightBox",
      x: x1 - 10,
      y: y1 - 10,
      width: size + 20,
      height: size + 20,
      rx: 8,
      stroke: "#34d399",
      fill: "rgba(52, 211, 153, 0.08)",
      label: labelText("equalSides", language),
    },
  });

  return items;
}

function buildRectangleItems(
  originX: number,
  originY: number,
  width: number,
  height: number,
  lengthLabel: string,
  widthLabel: string,
  language: LessonLanguage | undefined,
  dashedBoundary: boolean,
  startTime = 0.08,
  endTime = 0.65
): TimedBoardItem[] {
  const x1 = originX;
  const y1 = originY;
  const x2 = originX + width;
  const y2 = originY + height;
  const span = endTime - startTime;
  const t = (frac: number) => startTime + span * frac;

  const focusBox = {
    x: Math.max(0, originX - 40),
    y: Math.max(0, originY - 45),
    width: Math.min(800, width + 110),
    height: Math.min(440, height + 110),
  };

  const items: TimedBoardItem[] = [
    {
      id: "rect-top",
      startAt: t(0.0),
      endAt: t(0.22),
      caption: `${labelText("rectangle", language)}: ${lengthLabel}`,
      focusBox,
      primitive: {
        kind: "line",
        x1,
        y1,
        x2,
        y2: y1,
        stroke: "#38bdf8",
        strokeWidth: 4,
        label: lengthLabel,
        labelOffset: { x: 0, y: -15 },
        tickCount: 1,
      },
    },
    {
      id: "rect-right",
      startAt: t(0.22),
      endAt: t(0.42),
      caption: `${labelText("rectangle", language)}: ${widthLabel}`,
      focusBox,
      primitive: {
        kind: "line",
        x1: x2,
        y1,
        x2,
        y2,
        stroke: "#38bdf8",
        strokeWidth: 4,
        label: widthLabel,
        labelOffset: { x: 26, y: 4 },
        tickCount: 2,
      },
    },
    {
      id: "rect-bottom",
      startAt: t(0.42),
      endAt: t(0.64),
      caption: labelText("oppositeEqual", language),
      focusBox,
      primitive: {
        kind: "line",
        x1: x2,
        y1: y2,
        x2: x1,
        y2,
        stroke: "#38bdf8",
        strokeWidth: 4,
        label: lengthLabel,
        labelOffset: { x: 0, y: 21 },
        tickCount: 1,
      },
    },
    {
      id: "rect-left",
      startAt: t(0.64),
      endAt: t(0.84),
      caption: labelText("rightAngles", language),
      focusBox,
      primitive: {
        kind: "line",
        x1,
        y1: y2,
        x2: x1,
        y2: y1,
        stroke: "#38bdf8",
        strokeWidth: 4,
        label: widthLabel,
        labelOffset: { x: -28, y: 4 },
        tickCount: 2,
      },
    },
    {
      id: "rect-corner-1",
      startAt: t(0.82),
      endAt: t(0.92),
      primitive: {
        kind: "rightAngle",
        vx: x1,
        vy: y1,
        angle1Deg: 0,
        angle2Deg: 90,
        size: 14,
        stroke: "#22d3ee",
      },
    },
    {
      id: "rect-corner-2",
      startAt: t(0.84),
      endAt: t(0.94),
      primitive: {
        kind: "rightAngle",
        vx: x2,
        vy: y2,
        angle1Deg: 180,
        angle2Deg: 270,
        size: 14,
        stroke: "#22d3ee",
      },
    },
  ];

  if (dashedBoundary) {
    items.push({
      id: "rect-boundary-walk",
      startAt: t(0.86),
      endAt: t(1.0),
      caption: `${labelText("perimeter", language)}`,
      focusBox,
      primitive: {
        kind: "highlightBox",
        x: x1 - 12,
        y: y1 - 12,
        width: width + 24,
        height: height + 24,
        rx: 10,
        stroke: "#facc15",
        fill: "rgba(250, 204, 21, 0.06)",
        label: labelText("perimeter", language),
      },
    });
  }

  return items;
}

function buildTriangleItems(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  sideLabels: [string, string, string],
  language: LessonLanguage | undefined,
  startTime = 0.06,
  endTime = 0.66
): TimedBoardItem[] {
  const span = endTime - startTime;
  const t = (frac: number) => startTime + span * frac;
  const focusBox = {
    x: Math.max(0, Math.min(ax, bx, cx) - 45),
    y: Math.max(0, Math.min(ay, by, cy) - 42),
    width: Math.min(800, Math.max(ax, bx, cx) - Math.min(ax, bx, cx) + 95),
    height: Math.min(440, Math.max(ay, by, cy) - Math.min(ay, by, cy) + 95),
  };

  return [
    {
      id: "tri-base-bc",
      startAt: t(0.0),
      endAt: t(0.24),
      caption: `${labelText("triangle", language)}: BC (${sideLabels[0]})`,
      focusBox,
      primitive: {
        kind: "line",
        x1: bx,
        y1: by,
        x2: cx,
        y2: cy,
        stroke: "#34d399",
        strokeWidth: 4,
        label: sideLabels[0],
        labelOffset: { x: 0, y: 22 },
      },
    },
    {
      id: "tri-side-ab",
      startAt: t(0.24),
      endAt: t(0.48),
      caption: `${labelText("triangle", language)}: BA (${sideLabels[1]})`,
      focusBox,
      primitive: {
        kind: "line",
        x1: bx,
        y1: by,
        x2: ax,
        y2: ay,
        stroke: "#34d399",
        strokeWidth: 4,
        label: sideLabels[1],
        labelOffset: { x: -24, y: -4 },
      },
    },
    {
      id: "tri-side-ca",
      startAt: t(0.48),
      endAt: t(0.72),
      caption: `${labelText("triangle", language)}: AC (${sideLabels[2]})`,
      focusBox,
      primitive: {
        kind: "line",
        x1: ax,
        y1: ay,
        x2: cx,
        y2: cy,
        stroke: "#34d399",
        strokeWidth: 4,
        label: sideLabels[2],
        labelOffset: { x: 24, y: -4 },
      },
    },
    {
      id: "tri-vertex-a",
      startAt: t(0.72),
      endAt: t(0.8),
      caption: labelText("angleSum", language),
      focusBox,
      primitive: {
        kind: "dot",
        cx: ax,
        cy: ay,
        r: 5.5,
        fill: "#facc15",
        ringStroke: "#fef08a",
        label: "A",
        labelOffset: { x: 0, y: -14 },
      },
    },
    {
      id: "tri-vertex-b",
      startAt: t(0.76),
      endAt: t(0.84),
      primitive: {
        kind: "dot",
        cx: bx,
        cy: by,
        r: 5.5,
        fill: "#facc15",
        ringStroke: "#fef08a",
        label: "B",
        labelOffset: { x: -16, y: 14 },
      },
    },
    {
      id: "tri-vertex-c",
      startAt: t(0.8),
      endAt: t(0.88),
      primitive: {
        kind: "dot",
        cx: cx,
        cy: cy,
        r: 5.5,
        fill: "#facc15",
        ringStroke: "#fef08a",
        label: "C",
        labelOffset: { x: 14, y: 14 },
      },
    },
    {
      id: "tri-angle-a",
      startAt: t(0.84),
      endAt: t(0.92),
      caption: labelText("angleSum", language),
      focusBox,
      primitive: {
        kind: "arc",
        cx: ax,
        cy: ay,
        r: 22,
        startAngleDeg: 52,
        endAngleDeg: 128,
        stroke: "#facc15",
        strokeWidth: 2.5,
        label: "∠A",
      },
    },
    {
      id: "tri-angle-b",
      startAt: t(0.88),
      endAt: t(0.96),
      primitive: {
        kind: "arc",
        cx: bx,
        cy: by,
        r: 22,
        startAngleDeg: -56,
        endAngleDeg: 0,
        stroke: "#facc15",
        strokeWidth: 2.5,
        label: "∠B",
      },
    },
    {
      id: "tri-angle-c",
      startAt: t(0.91),
      endAt: t(1.0),
      primitive: {
        kind: "arc",
        cx: cx,
        cy: cy,
        r: 22,
        startAngleDeg: 180,
        endAngleDeg: 236,
        stroke: "#facc15",
        strokeWidth: 2.5,
        label: "∠C",
      },
    },
  ];
}

function buildCircleItems(
  cx: number,
  cy: number,
  r: number,
  language: LessonLanguage | undefined,
  startTime = 0.08,
  endTime = 0.7
): TimedBoardItem[] {
  const span = endTime - startTime;
  const t = (frac: number) => startTime + span * frac;
  const focusBox = {
    x: Math.max(0, cx - r - 45),
    y: Math.max(0, cy - r - 40),
    width: Math.min(800, r * 2 + 100),
    height: Math.min(440, r * 2 + 95),
  };

  return [
    {
      id: "circle-center",
      startAt: t(0.0),
      endAt: t(0.16),
      caption: labelText("center", language),
      focusBox,
      primitive: {
        kind: "dot",
        cx,
        cy,
        r: 5,
        fill: "#facc15",
        ringStroke: "#22d3ee",
        label: "O",
        labelOffset: { x: -12, y: -12 },
      },
    },
    {
      id: "circle-sweep",
      startAt: t(0.16),
      endAt: t(0.68),
      caption: labelText("circle", language),
      focusBox,
      primitive: {
        kind: "circle",
        cx,
        cy,
        r,
        stroke: "#22d3ee",
        fill: "rgba(34, 211, 238, 0.1)",
        strokeWidth: 4,
        startAngleDeg: -90,
        sweepAngleDeg: 360,
      },
    },
    {
      id: "circle-radius",
      startAt: t(0.68),
      endAt: t(0.92),
      caption: labelText("radius", language),
      focusBox,
      primitive: {
        kind: "arrow",
        x1: cx,
        y1: cy,
        x2: cx + r,
        y2: cy,
        stroke: "#facc15",
        strokeWidth: 3,
        label: labelText("radius", language),
        labelOffset: { x: 0, y: -14 },
      },
    },
  ];
}

function buildCalculationColumnItems(
  lines: string[],
  startX: number,
  startY: number,
  width: number,
  align: "start" | "middle",
  language: LessonLanguage | undefined,
  startTime: number,
  endTime: number
): TimedBoardItem[] {
  if (lines.length === 0) return [];
  const items: TimedBoardItem[] = [];
  const span = Math.max(0.18, endTime - startTime);

  const hasResultLine = lines.length >= 2 && looksLikeCalculationLine(lines[lines.length - 1]);
  const rawSetupLines = hasResultLine ? lines.slice(0, -1) : lines;
  const maxLineChars = Math.max(24, Math.floor(width / 9.2));
  const setupLines = wrapBoardLines(rawSetupLines, maxLineChars).slice(0, 7);
  const finalLine = hasResultLine ? lines[lines.length - 1] : null;

  // Compute safe vertical spacing so lines never overflow bottom of 800x440 SVG
  const headerY = Math.max(92, startY - 24);
  const firstLineY = Math.max(headerY + 26, startY);
  const maxBottomY = finalLine ? 364 : 412;
  const lineStepY =
    setupLines.length <= 1
      ? 40
      : Math.max(25, Math.min(40, Math.floor((maxBottomY - firstLineY) / Math.max(1, setupLines.length - 1))));

  // Section header
  items.push({
    id: "calc-header",
    startAt: startTime,
    endAt: startTime + span * 0.12,
    caption: labelText("solvingSteps", language),
    primitive: {
      kind: "text",
      x: startX,
      y: headerY,
      text: labelText("solvingSteps", language),
      color: "#67e8f9",
      fontSize: 13,
      fontWeight: 800,
      align,
      maxWidth: width,
    },
  });

  const setupBudget = finalLine ? span * 0.62 : span * 0.85;
  const perLine = setupBudget / Math.max(1, setupLines.length);

  setupLines.forEach((line, idx) => {
    const lineY = firstLineY + idx * lineStepY;
    const itemStart = startTime + span * 0.12 + idx * perLine;
    const itemEnd = Math.min(endTime, itemStart + perLine * 0.92);
    const isOperationLine = /[+\-×÷()]/.test(line);
    const writeEnd = isOperationLine
      ? itemStart + (itemEnd - itemStart) * 0.72
      : itemEnd;

    const fontSize = Math.max(
      11,
      Math.min(
        line.length > 34 ? 15 : 18,
        Math.floor((width * 1.56) / Math.max(12, line.length))
      )
    );
    const estBoxW = Math.min(
      width + 20,
      Math.max(180, Math.round(line.length * fontSize * 0.62) + 28)
    );
    const fallbackBoxX =
      align === "middle"
        ? Math.max(20, startX - estBoxW / 2)
        : Math.max(20, startX - 10);

    items.push({
      id: `calc-line-${idx}`,
      startAt: itemStart,
      endAt: writeEnd,
      caption: line,
      primitive: {
        kind: "text",
        x: startX,
        y: lineY,
        text: line,
        color: idx === 0 ? "#f8fafc" : "#cbd5e1",
        fontSize,
        fontWeight: idx === 0 ? 800 : 700,
        align,
        maxWidth: width,
      },
    });

    if (isOperationLine) {
      items.push({
        id: `calc-op-hl-${idx}`,
        startAt: writeEnd,
        endAt: itemEnd,
        caption: `Step ${idx + 1}: ${line}`,
        focusBox: {
          x: Math.max(0, (align === "middle" ? startX - width / 2 : startX) - 16),
          y: Math.max(0, lineY - 34),
          width: Math.min(800, width + 32),
          height: 96,
        },
        primitive: {
          kind: "highlightBox",
          x: fallbackBoxX,
          y: lineY - 21,
          width: Math.min(780 - fallbackBoxX, estBoxW),
          height: 30,
          rx: 8,
          stroke: "#facc15",
          fill: "rgba(250, 204, 21, 0.08)",
          targetTextId: `calc-line-${idx}`,
        },
      });
    }
  });

  if (finalLine) {
    const ansY = Math.min(410, firstLineY + Math.max(1, setupLines.length) * lineStepY + 12);
    const ansStart = Math.max(startTime + span * 0.74, endTime - span * 0.24);
    const arrowY = ansY - 28;
    const arrowEnd = Math.min(endTime, ansStart + (endTime - ansStart) * 0.16);
    const textEnd = Math.min(endTime, ansStart + (endTime - ansStart) * 0.76);

    const ansFontSize = Math.max(
      12,
      Math.min(
        finalLine.length > 32 ? 16 : 20,
        Math.floor((width * 1.56) / Math.max(12, finalLine.length))
      )
    );
    const ansBoxW = Math.min(
      width + 20,
      Math.max(190, Math.round(finalLine.length * ansFontSize * 0.64) + 32)
    );
    const ansBoxX =
      align === "middle"
        ? Math.max(20, startX - ansBoxW / 2)
        : Math.max(20, startX - 10);

    items.push({
      id: "calc-answer-arrow",
      startAt: Math.max(startTime, ansStart - 0.04),
      endAt: arrowEnd,
      primitive: {
        kind: "arrow",
        x1: align === "middle" ? startX : startX + 20,
        y1: arrowY,
        x2: align === "middle" ? startX : startX + 20,
        y2: arrowY + 16,
        stroke: "#34d399",
        strokeWidth: 2.5,
      },
    });

    items.push({
      id: "calc-answer-line",
      startAt: arrowEnd,
      endAt: textEnd,
      caption: `${labelText("answer", language)}: ${finalLine}`,
      primitive: {
        kind: "text",
        x: startX,
        y: ansY,
        text: finalLine,
        color: "#6ee7b7",
        fontSize: ansFontSize,
        fontWeight: 900,
        align,
        underline: true,
        isAnswer: true,
        maxWidth: width,
      },
    });

    items.push({
      id: "calc-answer-box",
      startAt: textEnd,
      endAt: endTime,
      caption: `${labelText("answer", language)}: ${finalLine}`,
      primitive: {
        kind: "highlightBox",
        x: ansBoxX,
        y: ansY - 23,
        width: Math.min(780 - ansBoxX, ansBoxW),
        height: 34,
        rx: 9,
        stroke: "#34d399",
        fill: "rgba(52, 211, 153, 0.14)",
        targetTextId: "calc-answer-line",
      },
    });
  }

  return items;
}

function buildScienceOrGeoDiagram(
  kind: "plant" | "cell" | "circuit" | "force" | "earth"
): TimedBoardItem[] {
  if (kind === "circuit") {
    return [
      {
        id: "cir-wire",
        startAt: 0.06,
        endAt: 0.34,
        caption: "Drawing closed circuit loop",
        primitive: {
          kind: "polyline",
          points: [
            { x: 130, y: 110 },
            { x: 430, y: 110 },
            { x: 430, y: 310 },
            { x: 130, y: 310 },
          ],
          closed: true,
          stroke: "#38bdf8",
          strokeWidth: 3.5,
        },
      },
      {
        id: "cir-battery",
        startAt: 0.34,
        endAt: 0.52,
        caption: "Cell / Battery (+ and − terminals)",
        primitive: {
          kind: "highlightBox",
          x: 108,
          y: 185,
          width: 44,
          height: 50,
          rx: 8,
          stroke: "#facc15",
          fill: "rgba(250, 204, 21, 0.15)",
          label: "+ Battery −",
        },
      },
      {
        id: "cir-bulb",
        startAt: 0.52,
        endAt: 0.7,
        caption: "Electric Bulb glowing in closed path",
        primitive: {
          kind: "circle",
          cx: 430,
          cy: 210,
          r: 26,
          stroke: "#facc15",
          fill: "rgba(250, 204, 21, 0.25)",
          strokeWidth: 3.5,
          centerLabel: "Bulb",
        },
      },
      {
        id: "cir-current-arrow",
        startAt: 0.7,
        endAt: 0.92,
        caption: "Electric current flow (+ to −)",
        primitive: {
          kind: "arrow",
          x1: 210,
          y1: 92,
          x2: 345,
          y2: 92,
          stroke: "#34d399",
          strokeWidth: 3,
          label: "Current Flow",
          labelOffset: { x: 0, y: -12 },
        },
      },
    ];
  }

  if (kind === "plant") {
    return [
      {
        id: "plt-soil",
        startAt: 0.05,
        endAt: 0.18,
        caption: "Soil surface & root zone",
        primitive: {
          kind: "line",
          x1: 110,
          y1: 295,
          x2: 370,
          y2: 295,
          stroke: "#a16207",
          strokeWidth: 3,
          dashed: true,
        },
      },
      {
        id: "plt-stem",
        startAt: 0.18,
        endAt: 0.36,
        caption: "Stem transports water & minerals",
        primitive: {
          kind: "line",
          x1: 240,
          y1: 295,
          x2: 240,
          y2: 125,
          stroke: "#22c55e",
          strokeWidth: 5,
          label: "Stem",
          labelOffset: { x: 24, y: 0 },
        },
      },
      {
        id: "plt-roots",
        startAt: 0.36,
        endAt: 0.52,
        caption: "Roots absorb water (H₂O)",
        primitive: {
          kind: "polyline",
          points: [
            { x: 240, y: 295 },
            { x: 205, y: 345 },
            { x: 240, y: 360 },
            { x: 275, y: 345 },
          ],
          stroke: "#eab308",
          strokeWidth: 3,
        },
      },
      {
        id: "plt-leaf",
        startAt: 0.52,
        endAt: 0.72,
        caption: "Leaf captures Sunlight & CO₂",
        primitive: {
          kind: "circle",
          cx: 295,
          cy: 175,
          r: 34,
          stroke: "#4ade80",
          fill: "rgba(74, 222, 128, 0.22)",
          strokeWidth: 3,
          centerLabel: "Leaf",
        },
      },
      {
        id: "plt-sun-arrow",
        startAt: 0.72,
        endAt: 0.92,
        caption: "Sunlight energy → Photosynthesis",
        primitive: {
          kind: "arrow",
          x1: 125,
          y1: 75,
          x2: 248,
          y2: 145,
          stroke: "#facc15",
          strokeWidth: 3,
          label: "Sunlight",
          labelOffset: { x: -12, y: -14 },
        },
      },
    ];
  }

  if (kind === "cell") {
    return [
      {
        id: "cell-membrane",
        startAt: 0.08,
        endAt: 0.4,
        caption: "Cell Membrane & Cytoplasm",
        primitive: {
          kind: "circle",
          cx: 245,
          cy: 220,
          r: 115,
          stroke: "#22d3ee",
          fill: "rgba(34, 211, 238, 0.1)",
          strokeWidth: 4,
        },
      },
      {
        id: "cell-nucleus",
        startAt: 0.4,
        endAt: 0.72,
        caption: "Nucleus (Control Centre)",
        primitive: {
          kind: "circle",
          cx: 245,
          cy: 215,
          r: 38,
          stroke: "#a78bfa",
          fill: "rgba(167, 139, 250, 0.28)",
          strokeWidth: 3.5,
          centerLabel: "Nucleus",
        },
      },
      {
        id: "cell-organelle",
        startAt: 0.72,
        endAt: 0.92,
        caption: "Mitochondria / Vacuole",
        primitive: {
          kind: "circle",
          cx: 175,
          cy: 265,
          r: 16,
          stroke: "#fb923c",
          fill: "rgba(251, 146, 60, 0.25)",
          strokeWidth: 2.5,
          centerLabel: "Organelle",
        },
      },
    ];
  }

  if (kind === "earth") {
    return [
      {
        id: "earth-sphere",
        startAt: 0.08,
        endAt: 0.44,
        caption: "Earth Sphere",
        primitive: {
          kind: "circle",
          cx: 240,
          cy: 220,
          r: 112,
          stroke: "#38bdf8",
          fill: "rgba(56, 189, 248, 0.14)",
          strokeWidth: 4,
        },
      },
      {
        id: "earth-axis",
        startAt: 0.44,
        endAt: 0.64,
        caption: "Tilted Axis (23.5°)",
        primitive: {
          kind: "line",
          x1: 278,
          y1: 88,
          x2: 202,
          y2: 352,
          stroke: "#facc15",
          strokeWidth: 2.5,
          dashed: true,
        },
      },
      {
        id: "earth-equator",
        startAt: 0.64,
        endAt: 0.9,
        caption: "Equator (0° Latitude)",
        primitive: {
          kind: "line",
          x1: 128,
          y1: 220,
          x2: 352,
          y2: 220,
          stroke: "#34d399",
          strokeWidth: 3,
          label: "Equator 0°",
          labelOffset: { x: 0, y: -12 },
        },
      },
    ];
  }

  // force diagram
  return [
    {
      id: "force-ground",
      startAt: 0.08,
      endAt: 0.28,
      primitive: {
        kind: "line",
        x1: 90,
        y1: 275,
        x2: 390,
        y2: 275,
        stroke: "#64748b",
        strokeWidth: 3,
      },
    },
    {
      id: "force-object",
      startAt: 0.28,
      endAt: 0.56,
      caption: "Object Mass",
      primitive: {
        kind: "highlightBox",
        x: 195,
        y: 205,
        width: 90,
        height: 70,
        rx: 8,
        stroke: "#38bdf8",
        fill: "rgba(56, 189, 248, 0.22)",
        label: "Object",
      },
    },
    {
      id: "force-push",
      startAt: 0.56,
      endAt: 0.88,
      caption: "Applied Force → Motion",
      primitive: {
        kind: "arrow",
        x1: 105,
        y1: 240,
        x2: 190,
        y2: 240,
        stroke: "#34d399",
        strokeWidth: 4,
        label: "Force (F)",
        labelOffset: { x: 0, y: -16 },
      },
    },
  ];
}

export function compileStepToVisualScene(
  input: CompileStepSceneInput
): BoardVisualScene {
  const { subjectName, chapterName, topicName, step, stepIndex, language } = input;
  const combined = `${topicName ?? ""} ${step.title} ${step.boardInstruction} ${step.boardContent}`;
  const diagramKind = detectDiagramKind(combined, subjectName);
  const fractionSpec = extractFraction(`${step.boardContent} ${step.teacherSpeech}`);
  const seqNums = extractSequenceNumbers(`${step.boardContent} ${step.teacherSpeech}`);
  const units = extractMeasurementUnits(`${step.boardInstruction} ${step.boardContent} ${step.question ?? ""}`);
  const exprLines = extractBoardExpressionLines(step);
  const hasCalc = exprLines.some((l) => looksLikeCalculationLine(l));

  const items: TimedBoardItem[] = [];
  let category: BoardSceneCategory = "general";
  let interactiveShapeKind: BoardVisualScene["interactiveShapeKind"] = null;

  const hasRightPanel = exprLines.length > 0;
  const emphasizeEqualSides =
    /equal|same length|4\s*[×*x]\s*side|side 1|बराबर|समान/i.test(combined);
  const dashedBoundary =
    /boundary|around|fence|dashed|garden|border|perimeter|परिमाप|बाहरी/i.test(combined);

  if (diagramKind === "square") {
    category = "geometry";
    interactiveShapeKind = "square";
    const sLabel = units[0] || (language === "Hindi" ? "भुजा" : "Side");
    const sideLabels: [string, string, string, string] = /side 1/i.test(step.boardContent)
      ? ["Side 1", "Side 2", "Side 3", "Side 4"]
      : [sLabel, sLabel, sLabel, sLabel];

    const originX = hasRightPanel ? 105 : 295;
    items.push(
      ...buildSquareItems(
        originX,
        112,
        195,
        sideLabels,
        language,
        emphasizeEqualSides,
        0.05,
        hasRightPanel ? 0.56 : 0.78
      )
    );
    if (hasRightPanel) {
      items.push(
        ...buildCalculationColumnItems(
          exprLines,
          415,
          135,
          345,
          "start",
          language,
          0.54,
          0.97
        )
      );
    }
  } else if (diagramKind === "triangle") {
    category = "geometry";
    interactiveShapeKind = "triangle";
    const sideLabels: [string, string, string] = [
      units[0] ?? (language === "Hindi" ? "आधार" : "Base"),
      units[1] ?? (language === "Hindi" ? "भुजा a" : "Side a"),
      units[2] ?? (language === "Hindi" ? "भुजा b" : "Side b"),
    ];
    items.push(
      ...buildTriangleItems(
        hasRightPanel ? 210 : 400,
        96,
        hasRightPanel ? 92 : 250,
        305,
        hasRightPanel ? 328 : 550,
        305,
        sideLabels,
        language,
        0.05,
        hasRightPanel ? 0.58 : 0.82
      )
    );
    if (hasRightPanel) {
      items.push(
        ...buildCalculationColumnItems(
          exprLines,
          415,
          140,
          345,
          "start",
          language,
          0.56,
          0.97
        )
      );
    }
  } else if (diagramKind === "rectangle") {
    category = "geometry";
    interactiveShapeKind = "rectangle";
    const lLabel = units[0] ?? (language === "Hindi" ? "लंबाई (L)" : "Length (L)");
    const wLabel = units[1] ?? (language === "Hindi" ? "चौड़ाई (W)" : "Width (W)");
    items.push(
      ...buildRectangleItems(
        hasRightPanel ? 78 : 240,
        130,
        265,
        155,
        lLabel,
        wLabel,
        language,
        dashedBoundary,
        0.06,
        hasRightPanel ? 0.56 : 0.78
      )
    );
    if (hasRightPanel) {
      items.push(
        ...buildCalculationColumnItems(
          exprLines,
          415,
          135,
          345,
          "start",
          language,
          0.54,
          0.97
        )
      );
    }
  } else if (diagramKind === "circle") {
    category = "geometry";
    interactiveShapeKind = "circle";
    items.push(...buildCircleItems(hasRightPanel ? 205 : 395, 220, 108, language, 0.06, 0.68));
    if (hasRightPanel) {
      items.push(
        ...buildCalculationColumnItems(
          exprLines,
          415,
          140,
          345,
          "start",
          language,
          0.64,
          0.97
        )
      );
    }
  } else if (diagramKind === "angle" || diagramKind === "line-ray-point") {
    category = "geometry";
    const isAngle = diagramKind === "angle";
    items.push(
      {
        id: "geo-vertex",
        startAt: 0.06,
        endAt: 0.2,
        caption: isAngle ? "Vertex O" : "Point A",
        primitive: {
          kind: "dot",
          cx: 130,
          cy: 270,
          r: 6,
          fill: "#facc15",
          ringStroke: "#22d3ee",
          label: "O",
          labelOffset: { x: -16, y: 16 },
        },
      },
      {
        id: "geo-ray-1",
        startAt: 0.2,
        endAt: 0.45,
        caption: isAngle ? "Base Arm OA" : "Line Segment AB",
        primitive: {
          kind: "arrow",
          x1: 130,
          y1: 270,
          x2: 340,
          y2: 270,
          stroke: "#22d3ee",
          strokeWidth: 4,
          label: "A",
          labelOffset: { x: 112, y: 18 },
        },
      }
    );
    if (isAngle) {
      items.push(
        {
          id: "geo-ray-2",
          startAt: 0.45,
          endAt: 0.68,
          caption: "Rotating Arm OB",
          primitive: {
            kind: "arrow",
            x1: 130,
            y1: 270,
            x2: 280,
            y2: 120,
            stroke: "#34d399",
            strokeWidth: 4,
            label: "B",
            labelOffset: { x: 75, y: -76 },
          },
        },
        {
          id: "geo-arc",
          startAt: 0.68,
          endAt: 0.88,
          caption: "Angle ∠AOB",
          primitive: {
            kind: "arc",
            cx: 130,
            cy: 270,
            r: 48,
            startAngleDeg: -45,
            endAngleDeg: 0,
            stroke: "#facc15",
            strokeWidth: 3.5,
            label: "∠",
          },
        }
      );
    }
    if (exprLines.length > 0) {
      items.push(...buildCalculationColumnItems(exprLines, 415, 135, 340, "start", language, 0.6, 0.97));
    }
  } else if (diagramKind === "polygon") {
    category = "geometry";
    const polyPoints: Point2D[] = [
      { x: 145, y: 120 },
      { x: 285, y: 105 },
      { x: 345, y: 215 },
      { x: 255, y: 315 },
      { x: 115, y: 270 },
    ];
    items.push({
      id: "poly-outline",
      startAt: 0.06,
      endAt: 0.56,
      caption: "Tracing every side of the polygon",
      primitive: {
        kind: "polyline",
        points: polyPoints,
        closed: true,
        stroke: "#34d399",
        fill: "rgba(52, 211, 153, 0.1)",
        strokeWidth: 4,
      },
    });
    if (exprLines.length > 0) {
      items.push(...buildCalculationColumnItems(exprLines, 415, 135, 340, "start", language, 0.52, 0.97));
    }
  } else if (
    diagramKind === "plant" ||
    diagramKind === "cell" ||
    diagramKind === "circuit" ||
    diagramKind === "force" ||
    diagramKind === "earth"
  ) {
    category = diagramKind === "earth" ? "geography" : "science";
    items.push(...buildScienceOrGeoDiagram(diagramKind));
    if (exprLines.length > 0) {
      items.push(...buildCalculationColumnItems(exprLines, 495, 135, 275, "start", language, 0.56, 0.97));
    }
  } else if (fractionSpec) {
    category = "fractions";
    items.push(
      {
        id: "frac-bar",
        startAt: 0.08,
        endAt: 0.62,
        caption: `Dividing whole into ${fractionSpec.den} equal parts, shading ${fractionSpec.num}`,
        primitive: {
          kind: "fractionBar",
          x: 110,
          y: 165,
          width: 580,
          height: 68,
          numerator: fractionSpec.num,
          denominator: fractionSpec.den,
          stroke: "#38bdf8",
          accentFill: "#22d3ee",
        },
      },
      ...buildCalculationColumnItems(exprLines, 400, 290, 560, "middle", language, 0.58, 0.96)
    );
  } else if (hasCalc) {
    category = "arithmetic";
    items.push(
      ...buildCalculationColumnItems(exprLines, 400, 125, 620, "middle", language, 0.08, 0.96)
    );
  } else if (seqNums) {
    category = "number-system";
    const stepX = Math.min(115, 560 / Math.max(1, seqNums.length));
    const startX = 400 - ((seqNums.length - 1) * stepX) / 2;
    seqNums.forEach((n, idx) => {
      const nodeStart = 0.08 + (idx / seqNums.length) * 0.55;
      const nodeEnd = nodeStart + 0.14;
      const cx = startX + idx * stepX;
      items.push({
        id: `seq-node-${idx}`,
        startAt: nodeStart,
        endAt: Math.min(0.75, nodeEnd),
        caption: `Pattern step: ${n}`,
        primitive: {
          kind: "circle",
          cx,
          cy: 165,
          r: 28,
          stroke: "#22d3ee",
          fill: "rgba(34, 211, 238, 0.16)",
          strokeWidth: 3,
          centerLabel: String(n),
        },
      });
      if (idx > 0) {
        items.push({
          id: `seq-arrow-${idx}`,
          startAt: Math.max(0.08, nodeStart - 0.04),
          endAt: nodeStart + 0.06,
          primitive: {
            kind: "arrow",
            x1: cx - stepX + 32,
            y1: 165,
            x2: cx - 32,
            y2: 165,
            stroke: "#facc15",
            strokeWidth: 2.5,
          },
        });
      }
    });
    items.push(...buildCalculationColumnItems(exprLines, 400, 265, 580, "middle", language, 0.62, 0.97));
  } else {
    // Concept flow diagram for humanities/general lessons — still builds progressively with stylus!
    category = subjectName?.toLowerCase().includes("history")
      ? "history"
      : subjectName?.toLowerCase().includes("geo")
        ? "geography"
        : "general";
    items.push(
      {
        id: "concept-root",
        startAt: 0.06,
        endAt: 0.22,
        caption: step.title,
        primitive: {
          kind: "highlightBox",
          x: 150,
          y: 80,
          width: 500,
          height: 44,
          rx: 12,
          stroke: "#22d3ee",
          fill: "rgba(34, 211, 238, 0.12)",
          targetTextId: "concept-root-text",
        },
      },
      {
        id: "concept-root-text",
        startAt: 0.12,
        endAt: 0.3,
        caption: step.title,
        primitive: {
          kind: "text",
          x: 400,
          y: 108,
          text: step.title,
          color: "#67e8f9",
          fontSize: 16,
          fontWeight: 800,
          align: "middle",
          maxWidth: 460,
        },
      }
    );
    const wrappedBody = wrapBoardLines(exprLines, 58).slice(0, 5);
    const bodyStepY =
      wrappedBody.length <= 1
        ? 54
        : Math.max(36, Math.min(54, Math.floor((410 - 178) / Math.max(1, wrappedBody.length - 1))));

    wrappedBody.forEach((line, idx) => {
      const y = 178 + idx * bodyStepY;
      const start = 0.3 + idx * (0.64 / Math.max(1, wrappedBody.length));
      const end = Math.min(0.96, start + 0.64 / Math.max(1, wrappedBody.length));
      items.push(
        {
          id: `concept-arrow-${idx}`,
          startAt: start,
          endAt: start + 0.04,
          primitive: {
            kind: "arrow",
            x1: 400,
            y1: idx === 0 ? 126 : y - bodyStepY + 8,
            x2: 400,
            y2: y - 16,
            stroke: "#38bdf8",
            strokeWidth: 2.5,
          },
        },
        {
          id: `concept-line-${idx}`,
          startAt: start + 0.03,
          endAt: end,
          caption: line,
          primitive: {
            kind: "text",
            x: 400,
            y,
            text: line,
            color: idx === 0 ? "#f8fafc" : "#bae6fd",
            fontSize: line.length > 44 ? 14 : 17,
            fontWeight: 700,
            align: "middle",
            maxWidth: 700,
          },
        }
      );
    });
  }

  const rawSimulationSpec = detectSimulationSpec({
    subjectName,
    chapterName,
    topicName,
    stepTitle: step.title,
    boardInstruction: step.boardInstruction,
    boardContent: step.boardContent,
    teacherSpeech: step.teacherSpeech,
    language,
  });

  const visualPlan = planVisualTeachingStrategy({
    subjectName,
    chapterName,
    topicName,
    stepTitle: step.title,
    boardInstruction: step.boardInstruction,
    boardContent: step.boardContent,
    teacherSpeech: step.teacherSpeech,
    detectedSimulationKind: rawSimulationSpec?.kind,
  });

  // Suppress decorative simulation animations for pure concise text definitions
  const simulationSpec = visualPlan.shouldAnimate ? rawSimulationSpec : undefined;

  return {
    sceneId: `step-${stepIndex}-${diagramKind ?? category}`,
    category,
    title: step.title,
    subtitle: `${subjectName ?? "Concept"} • ${chapterName ?? topicName ?? ""}`,
    viewBox: { width: 800, height: 440 },
    items,
    language,
    simulationSpec,
    visualPlan,
    interactiveShapeKind,
  };
}

/**
 * Compiles a Worked Example into a progressive step-by-step BoardVisualScene
 * so Examples Lab draws shapes and calculations smoothly too.
 */
export function compileExampleToVisualScene(
  example: LessonExample,
  subjectName?: string,
  chapterName?: string,
  language?: LessonLanguage
): BoardVisualScene {
  const syntheticStep: TeachingStep = {
    title: example.title,
    teacherSpeech: `${example.question} ${example.solutionSteps.join(" ")} ${example.finalAnswer}`,
    boardInstruction: example.question,
    boardContent: [...example.solutionSteps, `Final Answer: ${example.finalAnswer}`].join("\n"),
    animation: "draw",
    duration: 24,
    question: example.question,
    options: ["A", "B", "C", "D"],
    correctAnswer: example.finalAnswer,
    celebration: example.explanation,
  };

  return compileStepToVisualScene({
    subjectName,
    chapterName,
    topicName: example.title,
    step: syntheticStep,
    stepIndex: 0,
    language,
  });
}
