import { z } from "zod";
import { INTERACTIVE_SIMULATION_CATALOG } from "@/lib/simulations/simulationCatalog";
import {
  diagnosisConfidenceSchema,
  misconceptionStateSchema,
  teachingEvidenceItemSchema,
} from "./schemas";
import { adaptiveStrategyNameSchema } from "./adaptiveExplanationSchemas";

/**
 * Wave 5.3 — Misconception Intelligence Schemas.
 *
 * Strictly additive over Wave 5.1's 5-state `MisconceptionState` and Wave 5.2's
 * 8 `AdaptiveStrategyName` values. Every simulation ID is validated against
 * `INTERACTIVE_SIMULATION_CATALOG` so invented lab IDs are structurally impossible.
 */

const VALID_SIM_IDS = new Set<string>(Object.keys(INTERACTIVE_SIMULATION_CATALOG));

/**
 * Exact 10-category root-cause taxonomy for student difficulties & misconceptions.
 */
export const rootCauseCategorySchema = z.enum([
  "conceptual_misunderstanding",
  "incorrect_prerequisite",
  "misapplied_formula",
  "procedural_error",
  "calculation_error",
  "reading_interpretation_error",
  "language_comprehension_difficulty",
  "careless_mistake",
  "guessing",
  "insufficient_evidence",
]);

export type RootCauseCategory = z.infer<typeof rootCauseCategorySchema>;

export const trilingualTextSchema = z.object({
  English: z.string().min(5).max(500),
  Hindi: z.string().min(5).max(500),
  Hinglish: z.string().min(5).max(500),
});

export type TrilingualText = z.infer<typeof trilingualTextSchema>;

export const verifiedSimulationIdOrNullSchema = z
  .string()
  .refine((id) => VALID_SIM_IDS.has(id), {
    message: "recommendedSimulationId must exist in INTERACTIVE_SIMULATION_CATALOG",
  })
  .nullable();

export const misconceptionKnowledgeEntrySchema = z.object({
  id: z.string().min(3).max(96),
  classRange: z.tuple([
    z.number().int().min(1).max(12),
    z.number().int().min(1).max(12),
  ]),
  subjectSlug: z.string().min(2).max(60),
  chapterSlugs: z.array(z.string().min(2).max(120)).min(1).max(10),
  topicKeywords: z.array(z.string().min(2).max(100)).min(1).max(20),
  concept: z.string().min(3).max(160),
  prerequisiteConcept: z.string().min(3).max(200),
  defaultRootCause: rootCauseCategorySchema,
  commonMisconception: z.string().min(10).max(320),
  correctConceptualModel: z.string().min(10).max(400),
  counterexample: trilingualTextSchema,
  diagnosticQuestion: trilingualTextSchema,
  independentRetryPrompt: trilingualTextSchema,
  correctiveStrategy: adaptiveStrategyNameSchema,
  recommendedSimulationId: verifiedSimulationIdOrNullSchema,
  ncertSourceRef: z.string().min(5).max(200),
});

export type MisconceptionKnowledgeEntry = z.infer<
  typeof misconceptionKnowledgeEntrySchema
>;

export const earliestBrokenStepSchema = z.object({
  stepNumber: z.number().int().min(1).max(10),
  detectedFlaw: z.string().max(320).nullable(),
  whyItFails: z.string().max(420),
  preservedValidStep: z.string().max(300).nullable(),
});

export type EarliestBrokenStep = z.infer<typeof earliestBrokenStepSchema>;

export const correctionStageSchema = z.enum([
  "probe_missing_evidence",
  "pinpoint_earliest_step",
  "counterexample_and_demo",
  "guided_correction",
  "independent_retry_required",
  "verify_understanding",
  "resolved_verified",
]);

export type CorrectionStage = z.infer<typeof correctionStageSchema>;

export const correctionSequencePlanSchema = z.object({
  stage: correctionStageSchema,
  pinpointedStep: earliestBrokenStepSchema,
  counterexample: z.string().max(500).nullable(),
  correctConceptualModel: z.string().max(400).nullable(),
  correctiveStrategy: adaptiveStrategyNameSchema,
  recommendedSimulationId: verifiedSimulationIdOrNullSchema,
  independentRetryPrompt: z.string().max(500).nullable(),
  selfReportCannotResolve: z.literal(true),
  resolutionRule: z.string().min(10).max(320),
});

export type CorrectionSequencePlan = z.infer<typeof correctionSequencePlanSchema>;

export const recurrenceUrgencySchema = z.enum([
  "none",
  "standard",
  "high",
  "critical",
]);

export type RecurrenceUrgency = z.infer<typeof recurrenceUrgencySchema>;

export const recurrenceReportSchema = z.object({
  conceptKey: z.string().min(3).max(300),
  misconceptionId: z.string().max(96).nullable(),
  verifiedRecurrenceCount: z.number().int().min(0).max(500),
  distinctSessionsCount: z.number().int().min(0).max(500),
  isRecurring: z.boolean(),
  escalateToPrerequisiteRevision: z.boolean(),
  prerequisiteFocus: z.string().max(220).nullable(),
  recommendedRevisionUrgency: recurrenceUrgencySchema,
  ignoredUnverifiedEventsCount: z.number().int().min(0).max(5000),
});

export type RecurrenceReport = z.infer<typeof recurrenceReportSchema>;

export const misconceptionDiagnosisResultSchema = z.object({
  version: z.literal("5.3"),
  hasActiveMisconception: z.boolean(),
  /** Null ONLY when student has demonstrated verified understanding with no active error. */
  rootCauseCategory: rootCauseCategorySchema.nullable(),
  confidence: diagnosisConfidenceSchema,
  alignedWave51State: misconceptionStateSchema,
  matchedMisconceptionId: z.string().max(96).nullable(),
  matchedConcept: z.string().max(160).nullable(),
  selfReportedUnderstandingRejected: z.boolean(),
  evidence: z.array(teachingEvidenceItemSchema).min(1).max(12),
  correctionPlan: correctionSequencePlanSchema,
  recurrence: recurrenceReportSchema,
  language: z.enum(["English", "Hindi", "Hinglish"]),
});

export type MisconceptionDiagnosisResult = z.infer<
  typeof misconceptionDiagnosisResultSchema
>;
