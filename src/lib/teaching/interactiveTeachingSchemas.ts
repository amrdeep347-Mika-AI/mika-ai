import { z } from "zod";
import { INTERACTIVE_SIMULATION_CATALOG } from "@/lib/simulations/simulationCatalog";
import { contextualVisualModalitySchema } from "./adaptiveExplanationSchemas";

/**
 * Wave 5.4 — Interactive Teaching Engine Schemas.
 *
 * Strictly additive over Wave 3 `visualTeachingIntelligence.ts` + 22 verified
 * simulations (`INTERACTIVE_SIMULATION_CATALOG`), Wave 5.2 `ContextualVisualPlan`,
 * and Wave 5.3 `MisconceptionDiagnosisResult`.
 */

const VALID_SIM_IDS = new Set<string>(Object.keys(INTERACTIVE_SIMULATION_CATALOG));

export const devicePerformanceTierSchema = z.enum([
  "full_60fps",
  "balanced_30fps",
  "reduced_motion_static",
]);

export const devicePerformanceInputSchema = z
  .object({
    prefersReducedMotion: z.boolean().optional(),
    avgFps: z.number().min(0).max(240).optional(),
    p95FrameMs: z.number().min(0).max(1000).optional(),
    droppedFrames: z.number().int().min(0).max(10_000).optional(),
    sampleCount: z.number().int().min(0).max(10_000).optional(),
    hardwareConcurrency: z.number().int().min(1).max(256).optional(),
    deviceMemoryGb: z.number().min(0.25).max(512).optional(),
    previousTier: devicePerformanceTierSchema.optional(),
  })
  .strict();

export type DevicePerformanceInput = z.infer<typeof devicePerformanceInputSchema>;

/**
 * All 6 meaningful student interaction modes for Wave 5.4 (extending Wave 3
 * `participationEngine.ts` without decorative clicks or busywork).
 */
export const studentInteractionModeSchema = z.enum([
  "predict_next",
  "manipulate_variable",
  "complete_missing_step",
  "spot_mistake",
  "explain_observation",
  "construct_or_classify",
]);

export type StudentInteractionMode = z.infer<typeof studentInteractionModeSchema>;

export const avatarSyncCueSchema = z.enum([
  "point_board",
  "turn_to_student",
  "demonstrate_hands",
  "encourage",
  "celebrate",
]);

export type AvatarSyncCue = z.infer<typeof avatarSyncCueSchema>;

export const boardSyncActionSchema = z.enum([
  "draw_primitive",
  "write_equation",
  "annotate_highlight",
  "update_simulation",
  "compare_columns",
  "display_timeline",
  "static_note",
]);

export type BoardSyncAction = z.infer<typeof boardSyncActionSchema>;

export const synchronizedBoardStepSchema = z.object({
  stepIndex: z.number().int().min(0).max(12),
  speechSegmentIndex: z.number().int().min(0).max(12),
  durationHintMs: z.number().int().min(0).max(15_000),
  highlightTarget: z.string().min(2).max(180),
  avatarCue: avatarSyncCueSchema,
  boardAction: boardSyncActionSchema,
  simulationControlPatch: z.record(z.string(), z.number()).nullable(),
  spokenCaptionCue: z.string().min(5).max(340),
  studentPrompt: z.string().max(320).nullable(),
});

export type SynchronizedBoardStep = z.infer<typeof synchronizedBoardStepSchema>;

export const studentInteractionSpecSchema = z.object({
  mode: studentInteractionModeSchema,
  prompt: z.string().min(8).max(360),
  targetConcept: z.string().min(2).max(180),
  expectedCheckHint: z.string().min(4).max(300),
  linkedSimulationId: z
    .string()
    .refine((id) => VALID_SIM_IDS.has(id), {
      message: "linkedSimulationId must exist in INTERACTIVE_SIMULATION_CATALOG",
    })
    .nullable(),
  linkedControlKeys: z.array(z.string().min(1).max(60)).max(6),
  requiresReasoningVerification: z.boolean(),
});

export type StudentInteractionSpec = z.infer<typeof studentInteractionSpecSchema>;

export const visualFallbackFormatSchema = z.enum([
  "structured_diagram",
  "comparison_table",
  "chronological_timeline",
  "step_flowchart",
  "concise_chalk_note",
]);

export type VisualFallbackFormat = z.infer<typeof visualFallbackFormatSchema>;

export const visualFallbackSpecSchema = z.object({
  active: z.boolean(),
  reason: z.string().min(4).max(300),
  structuredFormat: visualFallbackFormatSchema,
  fallbackSummary: z.string().min(5).max(340),
});

export type VisualFallbackSpec = z.infer<typeof visualFallbackSpecSchema>;

export const interactiveDemoPlanSchema = z.object({
  version: z.literal("5.4"),
  visualNeeded: z.boolean(),
  decorativeSuppressed: z.boolean(),
  modality: contextualVisualModalitySchema,
  simulationId: z
    .string()
    .refine((id) => VALID_SIM_IDS.has(id), {
      message: "simulationId must exist in INTERACTIVE_SIMULATION_CATALOG",
    })
    .nullable(),
  simulationTitle: z.string().max(160).nullable(),
  performanceTier: devicePerformanceTierSchema,
  animationPolicy: z.object({
    targetFps: z.union([z.literal(60), z.literal(30), z.literal(0)]),
    drawIntervalMs: z.union([z.literal(16), z.literal(33), z.literal(0)]),
    progressiveStrokeDraw: z.boolean(),
    enableTransitions: z.boolean(),
    steppedKeyframes: z.boolean(),
    staticInteractivePanels: z.boolean(),
    maxParticles: z.number().int().min(0).max(64),
    degradationReason: z.string().max(260).nullable(),
  }),
  synchronizedSteps: z.array(synchronizedBoardStepSchema).min(1).max(6),
  primaryInteraction: studentInteractionSpecSchema.nullable(),
  availableInteractionModes: z.array(studentInteractionModeSchema).max(6),
  fallback: visualFallbackSpecSchema,
  language: z.enum(["English", "Hindi", "Hinglish"]),
});

export type InteractiveDemoPlan = z.infer<typeof interactiveDemoPlanSchema>;
