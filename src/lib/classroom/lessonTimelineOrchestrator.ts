import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { ClassroomJourneyStage } from "@/components/classroom/futuristic/FuturisticHudBar";
import type { AdaptiveDifficultyMode } from "@/lib/intelligence/adaptiveEngine";

export type LessonTimelinePhase =
  | "INTRODUCTION"
  | "EXPLANATION"
  | "VISUAL_DEMONSTRATION"
  | "STUDENT_INTERACTION"
  | "QUICK_CHECK"
  | "PRACTICE"
  | "RECAP";

export interface TimelinePhaseDescriptor {
  id: LessonTimelinePhase;
  shortLabel: string;
  description: string;
  targetJourneyStage: ClassroomJourneyStage;
}

export const LESSON_TIMELINE_PHASES: readonly TimelinePhaseDescriptor[] = [
  {
    id: "INTRODUCTION",
    shortLabel: "Introduction",
    description: "Meet Mika and preview why this topic matters",
    targetJourneyStage: "welcome",
  },
  {
    id: "EXPLANATION",
    shortLabel: "Explanation",
    description: "Step-by-step spoken and chalk explanation",
    targetJourneyStage: "concept",
  },
  {
    id: "VISUAL_DEMONSTRATION",
    shortLabel: "Visual Demo",
    description: "Progressive drawing, diagram, or simulation",
    targetJourneyStage: "concept",
  },
  {
    id: "STUDENT_INTERACTION",
    shortLabel: "Interact",
    description: "Hands-on lab experiment or participation prompt",
    targetJourneyStage: "concept",
  },
  {
    id: "QUICK_CHECK",
    shortLabel: "Quick Check",
    description: "Check understanding and diagnose misconceptions",
    targetJourneyStage: "quiz",
  },
  {
    id: "PRACTICE",
    shortLabel: "Practice",
    description: "Adaptive difficulty guided practice",
    targetJourneyStage: "practice",
  },
  {
    id: "RECAP",
    shortLabel: "Recap",
    description: "Key takeaways, summary, and mastery celebration",
    targetJourneyStage: "complete",
  },
] as const;

export interface DeriveTimelinePhaseInput {
  lessonLoaded: boolean;
  classroomTab: "concept" | "examples" | "practice";
  showUnderstandingCheck: boolean;
  lessonComplete: boolean;
  currentStep: number;
  boardProgress: number;
  hasVisualOrSim: boolean;
  hasInteractedInStep: boolean;
  hasAnsweredStepCheck: boolean;
}

export interface TimelinePhaseState {
  activePhase: LessonTimelinePhase;
  activeIndex: number;
  phases: Array<
    TimelinePhaseDescriptor & {
      status: "completed" | "active" | "upcoming";
    }
  >;
}

export interface LessonContinuitySnapshot {
  topicId: string;
  stepIndex: number;
  language: LessonLanguage;
  classroomTab: "concept" | "examples" | "practice";
  adaptiveMode: AdaptiveDifficultyMode;
  isPaused: boolean;
  askMikaOpen: boolean;
  /** Preserved interactive simulation slider/toggle values across language switch or Ask Mika. */
  simulationParamsBySim: Record<string, Record<string, number>>;
  capturedAt: string;
}

/**
 * Derives the current Wave 3 7-phase Intelligent Lesson Timeline state directly
 * from live classroom state without breaking existing journey controls or Ask Mika.
 */
export function deriveLessonTimelineState(
  input: DeriveTimelinePhaseInput
): TimelinePhaseState {
  let activePhase: LessonTimelinePhase = "INTRODUCTION";

  if (!input.lessonLoaded) {
    activePhase = "INTRODUCTION";
  } else if (input.lessonComplete) {
    activePhase = "RECAP";
  } else if (input.classroomTab === "practice") {
    activePhase = "PRACTICE";
  } else if (input.showUnderstandingCheck) {
    activePhase = "QUICK_CHECK";
  } else if (input.classroomTab === "examples") {
    activePhase = "VISUAL_DEMONSTRATION";
  } else {
    // Active Concept Teaching Step: progress naturally across Explain → Visual Demo → Interact → Quick Check
    if (input.hasAnsweredStepCheck) {
      activePhase = "QUICK_CHECK";
    } else if (input.hasInteractedInStep) {
      activePhase = "STUDENT_INTERACTION";
    } else if (input.hasVisualOrSim && input.boardProgress >= 0.25) {
      activePhase = "VISUAL_DEMONSTRATION";
    } else if (input.currentStep === 0 && input.boardProgress < 0.12) {
      activePhase = "INTRODUCTION";
    } else {
      activePhase = "EXPLANATION";
    }
  }

  const activeIndex = LESSON_TIMELINE_PHASES.findIndex(
    (p) => p.id === activePhase
  );

  return {
    activePhase,
    activeIndex,
    phases: LESSON_TIMELINE_PHASES.map((phase, idx) => ({
      ...phase,
      status:
        idx < activeIndex
          ? "completed"
          : idx === activeIndex
            ? "active"
            : "upcoming",
    })),
  };
}

/**
 * Captures an immutable deep-cloned continuity snapshot so switching languages,
 * pausing, or asking Mika a question preserves exact step, tab, and simulation state.
 */
export function createLessonContinuitySnapshot(
  snapshot: Omit<LessonContinuitySnapshot, "capturedAt" | "simulationParamsBySim"> & {
    simulationParamsBySim?: Record<string, Record<string, number>>;
  }
): LessonContinuitySnapshot {
  const clonedSims: Record<string, Record<string, number>> = {};
  for (const [simId, params] of Object.entries(snapshot.simulationParamsBySim ?? {})) {
    clonedSims[simId] = { ...params };
  }
  return {
    ...snapshot,
    stepIndex: Math.max(0, Math.floor(snapshot.stepIndex)),
    simulationParamsBySim: clonedSims,
    capturedAt: new Date().toISOString(),
  };
}

/**
 * Restores a bounded continuity snapshot safely onto a new or translated lesson
 * (clamping stepIndex to the target lesson's actual step count while keeping
 * simulation parameters intact).
 */
export function restoreLessonContinuitySnapshot(
  snapshot: LessonContinuitySnapshot,
  totalSteps: number
): {
  stepIndex: number;
  classroomTab: "concept" | "examples" | "practice";
  isPaused: boolean;
  simulationParamsBySim: Record<string, Record<string, number>>;
} {
  const maxStep = Math.max(0, totalSteps - 1);
  const restoredSims: Record<string, Record<string, number>> = {};
  for (const [simId, params] of Object.entries(snapshot.simulationParamsBySim)) {
    restoredSims[simId] = { ...params };
  }
  return {
    stepIndex: Math.max(0, Math.min(maxStep, snapshot.stepIndex)),
    classroomTab: snapshot.classroomTab,
    isPaused: snapshot.isPaused,
    simulationParamsBySim: restoredSims,
  };
}

export function getNextTimelinePhase(
  current: LessonTimelinePhase
): LessonTimelinePhase {
  const idx = LESSON_TIMELINE_PHASES.findIndex((p) => p.id === current);
  if (idx < 0 || idx >= LESSON_TIMELINE_PHASES.length - 1) return "RECAP";
  return LESSON_TIMELINE_PHASES[idx + 1].id;
}
