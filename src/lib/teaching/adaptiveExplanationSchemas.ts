import { z } from "zod";
import {
  INTERACTIVE_SIMULATION_CATALOG,
  type InteractiveSimulationId,
} from "@/lib/simulations/simulationCatalog";
import {
  misconceptionStateSchema,
  teachingStrategyIdSchema,
  type Wave5TeachingStrategy,
} from "./schemas";

// =============================================================================
// 1. WAVE 5.2 ADAPTIVE STRATEGY NAMES & CANONICAL MAPPING (ZERO DUPLICATION)
// =============================================================================

export const adaptiveStrategyNameSchema = z.enum([
  "simple_explanation",
  "visual_analogy",
  "visual_diagram",
  "worked_example",
  "guided_discovery",
  "step_by_step_scaffolding",
  "real_world_application",
  "concept_comparison",
]);

export type AdaptiveStrategyName = z.infer<typeof adaptiveStrategyNameSchema>;

export const strategyModalityGroupSchema = z.enum([
  "verbal_simplified",
  "visual_analogical",
  "visual_structural",
  "procedural_model",
  "inquiry_socratic",
  "procedural_scaffold",
  "contextual_applied",
  "contrastive_repair",
  "foundation_bridge",
]);

export type StrategyModalityGroup = z.infer<typeof strategyModalityGroupSchema>;

const CANONICAL_TO_ADAPTIVE: Record<Wave5TeachingStrategy, AdaptiveStrategyName> = {
  simpler_breakdown: "simple_explanation",
  visual_analogy: "visual_analogy",
  diagram_model: "visual_diagram",
  worked_example: "worked_example",
  guided_discovery: "guided_discovery",
  guided_check: "guided_discovery",
  step_by_step: "step_by_step_scaffolding",
  guided_practice: "step_by_step_scaffolding",
  real_life_story: "real_world_application",
  conceptual_comparison: "concept_comparison",
  prerequisite_revision: "simple_explanation",
};

const ADAPTIVE_TO_CANONICAL: Record<AdaptiveStrategyName, Wave5TeachingStrategy> = {
  simple_explanation: "simpler_breakdown",
  visual_analogy: "visual_analogy",
  visual_diagram: "diagram_model",
  worked_example: "worked_example",
  guided_discovery: "guided_discovery",
  step_by_step_scaffolding: "step_by_step",
  real_world_application: "real_life_story",
  concept_comparison: "conceptual_comparison",
};

const ADAPTIVE_MODALITY_GROUP: Record<AdaptiveStrategyName, StrategyModalityGroup> = {
  simple_explanation: "verbal_simplified",
  visual_analogy: "visual_analogical",
  visual_diagram: "visual_structural",
  worked_example: "procedural_model",
  guided_discovery: "inquiry_socratic",
  step_by_step_scaffolding: "procedural_scaffold",
  real_world_application: "contextual_applied",
  concept_comparison: "contrastive_repair",
};

export function toAdaptiveStrategyName(
  strategy: Wave5TeachingStrategy | AdaptiveStrategyName
): AdaptiveStrategyName {
  if ((strategy as AdaptiveStrategyName) in ADAPTIVE_TO_CANONICAL) {
    return strategy as AdaptiveStrategyName;
  }
  return CANONICAL_TO_ADAPTIVE[strategy as Wave5TeachingStrategy] ?? "simple_explanation";
}

export function toCanonicalTeachingStrategy(
  strategy: Wave5TeachingStrategy | AdaptiveStrategyName
): Wave5TeachingStrategy {
  if ((strategy as AdaptiveStrategyName) in ADAPTIVE_TO_CANONICAL) {
    return ADAPTIVE_TO_CANONICAL[strategy as AdaptiveStrategyName];
  }
  return strategy as Wave5TeachingStrategy;
}

export function getStrategyModalityGroup(
  strategy: Wave5TeachingStrategy | AdaptiveStrategyName
): StrategyModalityGroup {
  if (strategy === "prerequisite_revision") {
    return "foundation_bridge";
  }
  return ADAPTIVE_MODALITY_GROUP[toAdaptiveStrategyName(strategy)];
}

/**
 * Accepts BOTH Wave 1–5.1 canonical strategy IDs AND Wave 5.2 adaptive strategy names,
 * normalizing cleanly while preserving full backward compatibility.
 */
export const flexibleStrategyInputSchema = z.union([
  teachingStrategyIdSchema,
  adaptiveStrategyNameSchema,
]);

export type FlexibleStrategyInput = z.infer<typeof flexibleStrategyInputSchema>;

// =============================================================================
// 2. MODULE B — PERSONALISED EXPLANATION ADAPTATION PROFILE (9 CONTROLS)
// =============================================================================

export const explanationAdaptationProfileSchema = z.object({
  classBand: z.enum([
    "primary_early",
    "primary_upper",
    "middle",
    "secondary",
    "senior_secondary",
  ]),
  vocabularyComplexity: z.enum([
    "concrete_everyday",
    "school_accessible",
    "ncert_standard",
    "exam_rigorous",
  ]),
  sentenceLength: z.enum([
    "very_short",
    "short",
    "balanced",
    "structured_academic",
  ]),
  maxWordsPerSentence: z.number().int().min(8).max(28),
  explanationDepth: z.enum([
    "single_core_idea",
    "conceptual_bridge",
    "full_ncert_step",
    "analytical_extension",
  ]),
  maxSteps: z.number().int().min(2).max(5),
  exampleDifficulty: z.enum([
    "tiny_concrete",
    "standard_ncert",
    "multi_step_application",
    "transfer_challenge",
  ]),
  pacing: z.enum([
    "micro_step_pause",
    "steady_guided",
    "standard",
    "brisk_extension",
  ]),
  guidanceLevel: z.enum([
    "high_scaffold",
    "medium_hint",
    "socratic_prompt",
    "independent_probe",
  ]),
  mathematicalNotationStyle: z.enum([
    "words_first_with_simple_numbers",
    "visual_plus_symbol",
    "standard_ncert_notation",
    "formal_equations_and_units",
  ]),
  visualVsVerbalBalance: z.enum([
    "visual_primary",
    "balanced_visual_verbal",
    "worked_symbolic_primary",
    "concise_verbal",
  ]),
  accuracyInvariants: z.array(z.string().min(1).max(220)).max(8),
});

export type ExplanationAdaptationProfile = z.infer<
  typeof explanationAdaptationProfileSchema
>;

// =============================================================================
// 3. MODULE C — CONTEXTUAL VISUAL TEACHING PLAN (VERIFIED ASSETS ONLY)
// =============================================================================

const VALID_SIMULATION_IDS = new Set<string>(
  Object.keys(INTERACTIVE_SIMULATION_CATALOG)
);

export function isVerifiedSimulationId(
  id: string | null | undefined
): id is InteractiveSimulationId {
  return typeof id === "string" && VALID_SIMULATION_IDS.has(id);
}

export const contextualVisualModalitySchema = z.enum([
  "interactive_simulation",
  "fraction_model",
  "geometry_demonstration",
  "board_diagram",
  "worked_math_steps",
  "concept_comparison_board",
  "labelled_illustration",
  "none",
]);

export type ContextualVisualModality = z.infer<
  typeof contextualVisualModalitySchema
>;

export const contextualVisualPlanSchema = z.object({
  visualNeeded: z.boolean(),
  decorativeSuppressed: z.boolean(),
  modality: contextualVisualModalitySchema,
  simulationId: z
    .string()
    .refine((id) => VALID_SIMULATION_IDS.has(id), {
      message: "simulationId must exist in INTERACTIVE_SIMULATION_CATALOG",
    })
    .nullable(),
  simulationTitle: z.string().max(160).nullable(),
  simulationChallenge: z.string().max(320).nullable(),
  boardDirective: z.string().max(320),
  rationale: z.string().max(300),
  fallbackNote: z.string().max(260).nullable(),
});

export type ContextualVisualPlan = z.infer<typeof contextualVisualPlanSchema>;

// =============================================================================
// 4. MODULE D — 8-STAGE GUIDED TEACHING DIALOGUE
// =============================================================================

export const guidedDialogueStageSchema = z.enum([
  "identify_difficulty",
  "explain_one_concept",
  "ask_meaningful_question",
  "provide_targeted_hint",
  "invite_student_reasoning",
  "analyze_with_trusted_evidence",
  "switch_strategy_on_stall",
  "verify_before_progressing",
]);

export type GuidedDialogueStage = z.infer<typeof guidedDialogueStageSchema>;

/**
 * Advisory continuity context passed by client across turns / language switches.
 * Strictly sanitized and NEVER trusted to fabricate mastery or override server diagnosis.
 */
export const dialogueContextInputSchema = z
  .object({
    languageIndependentKey: z.string().trim().min(1).max(200).optional(),
    currentStage: guidedDialogueStageSchema.optional(),
    activeStrategy: flexibleStrategyInputSchema.optional(),
    attemptCountOnConcept: z.number().int().min(0).max(20).optional(),
    hintRequested: z.boolean().optional(),
    preservedReasoning: z.string().trim().max(500).optional(),
    previousLanguage: z.enum(["English", "Hindi", "Hinglish"]).optional(),
  })
  .strict();

export type DialogueContextInput = z.infer<typeof dialogueContextInputSchema>;

export const guidedDialoguePlanSchema = z.object({
  currentStage: guidedDialogueStageSchema,
  nextExpectedStage: guidedDialogueStageSchema,
  singleFocusConcept: z.string().min(1).max(220),
  revealAnswerNow: z.boolean(),
  verificationRequiredBeforeProgress: z.boolean(),
  targetedHint: z.string().max(280).nullable(),
  meaningfulQuestion: z.string().max(320).nullable(),
  dialogueTurnNumber: z.number().int().min(1).max(25),
  languageIndependentKey: z.string().min(1).max(200),
  preservedStudentReasoning: z.string().max(500).nullable(),
  languageSwitchPreserved: z.boolean(),
});

export type GuidedDialoguePlan = z.infer<typeof guidedDialoguePlanSchema>;

// =============================================================================
// 5. MODULE E — TRUSTED SERVER-SIDE EXPLANATION EFFECTIVENESS
// =============================================================================

export const strategyEffectivenessMetricsSchema = z.object({
  strategy: adaptiveStrategyNameSchema,
  canonicalStrategy: teachingStrategyIdSchema,
  verifiedRecoveries: z.number().int().min(0),
  totalDiagnosticAttempts: z.number().int().min(0),
  failedAttempts: z.number().int().min(0),
  strategyChanges: z.number().int().min(0),
  repeatedMisconceptions: z.number().int().min(0),
  recoveryRatePct: z.number().int().min(0).max(100).nullable(),
});

export type StrategyEffectivenessMetrics = z.infer<
  typeof strategyEffectivenessMetricsSchema
>;

export const strategyEffectivenessProfileSchema = z.object({
  available: z.boolean(),
  trustedSource: z.enum(["student_learning_events", "none"]),
  byStrategy: z.record(z.string(), strategyEffectivenessMetricsSchema),
  topVerifiedStrategies: z.array(adaptiveStrategyNameSchema).max(8),
  totalVerifiedRecoveries: z.number().int().min(0),
  totalStrategyChanges: z.number().int().min(0),
  ignoredUnverifiedSignalsCount: z.number().int().min(0),
});

export type StrategyEffectivenessProfile = z.infer<
  typeof strategyEffectivenessProfileSchema
>;

export const serverVerifiedOutcomeMetadataSchema = z.object({
  evidenceSource: z.literal("server_verified_diagnostic"),
  preMisconceptionState: misconceptionStateSchema,
  postMisconceptionState: misconceptionStateSchema,
  strategyUsed: adaptiveStrategyNameSchema,
  canonicalStrategyUsed: teachingStrategyIdSchema,
  previousStrategy: adaptiveStrategyNameSchema.nullable(),
  attemptNumber: z.number().int().min(1).max(100),
  strategyChanged: z.boolean(),
  verifiedRecovery: z.boolean(),
  repeatedMisconception: z.boolean(),
});

export type ServerVerifiedOutcomeMetadata = z.infer<
  typeof serverVerifiedOutcomeMetadataSchema
>;

// =============================================================================
// 6. UNIFIED WAVE 5.2 ADAPTIVE EXPLANATION PLAN
// =============================================================================

export const strategySelectionResultSchema = z.object({
  selectedAdaptiveStrategy: adaptiveStrategyNameSchema,
  canonicalStrategy: teachingStrategyIdSchema,
  modalityGroup: strategyModalityGroupSchema,
  previousStrategy: adaptiveStrategyNameSchema.nullable(),
  previousModalityGroup: strategyModalityGroupSchema.nullable(),
  modalityChanged: z.boolean(),
  prerequisiteBridgeActive: z.boolean(),
  usedTrustedEffectivenessBoost: z.boolean(),
  selectionReason: z.string().min(5).max(360),
  avoidedFailedStrategies: z.array(adaptiveStrategyNameSchema).max(14),
});

export type StrategySelectionResult = z.infer<
  typeof strategySelectionResultSchema
>;

export const adaptiveExplanationPlanSchema = z.object({
  version: z.literal("5.2"),
  strategySelection: strategySelectionResultSchema,
  adaptationProfile: explanationAdaptationProfileSchema,
  visualPlan: contextualVisualPlanSchema,
  dialoguePlan: guidedDialoguePlanSchema,
  effectivenessSummary: z.object({
    trustedEvidenceUsed: z.boolean(),
    topVerifiedStrategies: z.array(adaptiveStrategyNameSchema).max(4),
    totalVerifiedRecoveries: z.number().int().min(0),
  }),
  continuity: z.object({
    language: z.enum(["English", "Hindi", "Hinglish"]),
    languageIndependentKey: z.string().min(1).max(200),
    preservedFormulas: z.array(z.string().max(80)).max(8),
    languageSwitchedMidExplanation: z.boolean(),
  }),
});

export type AdaptiveExplanationPlan = z.infer<
  typeof adaptiveExplanationPlanSchema
>;
