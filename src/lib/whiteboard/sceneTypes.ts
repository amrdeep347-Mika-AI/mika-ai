import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { VisualTeachingPlan } from "./visualTeachingIntelligence";

export interface Point2D {
  x: number;
  y: number;
}

export interface FocusBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type BoardStrokePrimitive =
  | {
      kind: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      strokeWidth?: number;
      dashed?: boolean;
      label?: string;
      labelOffset?: Point2D;
      tickCount?: 1 | 2;
    }
  | {
      kind: "polyline";
      points: Point2D[];
      closed?: boolean;
      stroke: string;
      fill?: string;
      strokeWidth?: number;
      dashed?: boolean;
      vertexLabels?: Array<{ label: string; dx?: number; dy?: number }>;
    }
  | {
      kind: "circle";
      cx: number;
      cy: number;
      r: number;
      stroke: string;
      fill?: string;
      strokeWidth?: number;
      startAngleDeg?: number;
      sweepAngleDeg?: number;
      showCenterDot?: boolean;
      centerLabel?: string;
    }
  | {
      kind: "arc";
      cx: number;
      cy: number;
      r: number;
      startAngleDeg: number;
      endAngleDeg: number;
      stroke: string;
      fill?: string;
      strokeWidth?: number;
      label?: string;
    }
  | {
      kind: "rightAngle";
      vx: number;
      vy: number;
      angle1Deg: number;
      angle2Deg: number;
      size?: number;
      stroke: string;
    }
  | {
      kind: "arrow";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      strokeWidth?: number;
      label?: string;
      labelOffset?: Point2D;
    }
  | {
      kind: "text";
      x: number;
      y: number;
      text: string;
      color: string;
      fontSize?: number;
      fontWeight?: number;
      align?: "start" | "middle" | "end";
      underline?: boolean;
      isAnswer?: boolean;
      maxWidth?: number;
    }
  | {
      kind: "highlightBox";
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
      stroke: string;
      fill?: string;
      label?: string;
      targetTextId?: string;
    }
  | {
      kind: "fractionBar";
      x: number;
      y: number;
      width: number;
      height: number;
      numerator: number;
      denominator: number;
      stroke: string;
      accentFill: string;
    }
  | {
      kind: "dot";
      cx: number;
      cy: number;
      r?: number;
      fill: string;
      ringStroke?: string;
      label?: string;
      labelOffset?: Point2D;
    };

export interface TimedBoardItem {
  id: string;
  startAt: number;
  endAt: number;
  cueKeywords?: string[];
  caption?: string;
  focusBox?: FocusBox;
  primitive: BoardStrokePrimitive;
}

export type BoardSceneCategory =
  | "geometry"
  | "arithmetic"
  | "fractions"
  | "number-system"
  | "science"
  | "geography"
  | "history"
  | "general";

export type SimulationKind =
  | "square-draw"
  | "angle-rotate"
  | "fraction-split"
  | "multiplication-array"
  | "number-transform"
  | "graph-plot"
  | "circuit-current"
  | "electrostatics-field"
  | "motion-kinematics"
  | "heart-pump"
  | "matter-phases"
  | "planetary-orbit"
  | "plant-photosynthesis"
  | "cell-diagram"
  | "chemistry-reaction"
  | "geography-climate"
  | "history-timeline"
  | "english-sentence";

export interface BoardSimulationSpec {
  kind: SimulationKind;
  title: string;
  subtitle?: string;
  primaryMetric?: string;
  rows?: number;
  cols?: number;
  numerator?: number;
  denominator?: number;
  angleDeg?: number;
  terms?: string[];
  years?: string[];
  equation?: string;
}

export interface BoardVisualScene {
  sceneId: string;
  category: BoardSceneCategory;
  title: string;
  subtitle?: string;
  viewBox: { width: number; height: number };
  items: TimedBoardItem[];
  language?: LessonLanguage;
  diagramLabel?: string;
  attribution?: string;
  simulationSpec?: BoardSimulationSpec;
  visualPlan?: VisualTeachingPlan;
  interactiveShapeKind?:
    | "square"
    | "rectangle"
    | "triangle"
    | "circle"
    | null;
}

export type SpeechSyncSource =
  | "speech-boundary"
  | "speech-timeline"
  | "board-playback";

export interface SpeechTimelineInput {
  speechLines: string[];
  speechLineIndex: number;
  speechWordIndex: number;
  elapsedLineMs: number;
  durationSec: number;
  playbackRate: number;
  isSpeaking: boolean;
  isPaused: boolean;
  voiceEnabled: boolean;
  hasBoundaryEvents: boolean;
}

export interface SpeechTimelineState {
  overallProgress: number;
  activeLineProgress: number;
  syncSource: SpeechSyncSource;
  completed: boolean;
}

export interface ActiveMarkerState {
  visible: boolean;
  x: number;
  y: number;
  angleDeg: number;
  color: string;
  caption?: string;
}

export interface EvaluatedBoardState {
  progress: number;
  visibleItems: Array<{
    item: TimedBoardItem;
    localProgress: number;
    isActive: boolean;
  }>;
  marker: ActiveMarkerState;
  cameraViewBox: FocusBox;
}
