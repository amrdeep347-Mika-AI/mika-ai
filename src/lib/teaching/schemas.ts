import { z } from "zod";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { CommonMistake } from "@/lib/ai/types";
import type { QuizConfidenceLevel } from "@/lib/dashboard/spacedRepetition";
import type { ConceptMasteryState } from "@/lib/intelligence/knowledgeProfile";
import type { DetectedPrerequisiteGap, PrerequisiteLink } from "@/lib/intelligence/prerequisiteGraph";
import type { InteractiveSimulationId } from "@/lib/simulations/simulationCatalog";

/**
 * Full Wave 5.1 Teaching Strategy IDs:
 * Preserves all 9 Wave 1–2 strategy IDs and adds explicit Wave 5.1 strategies
 * (`guided_discovery`, `prerequisite_revision`) with zero breaking changes.
 */
export const teachingStrategyIdSchema = z.enum([
  "visual_analogy",
  "diagram_model",
  "real_life_story",
  "simpler_breakdown",
  "guided_check",
  "step_by_step",
  "guided_practice",
  "worked_example",
  "conceptual_comparison",
  "guided_discovery",
  "prerequisite_revision",
]);

export type Wave5TeachingStrategy = z.infer<typeof teachingStrategyIdSchema>;

export const misconceptionStateSchema = z.enum([
  "confirmed_misconception",
  "likely_misconception",
  "possible_careless_error",
  "insufficient_evidence",
  "demonstrated_understanding",
]);

export type MisconceptionState = z.infer<typeof misconceptionStateSchema>;

export const diagnosisConfidenceSchema = z.enum(["low", "moderate", "high"]);
export type DiagnosisConfidence = z.infer<typeof diagnosisConfidenceSchema>;

export const difficultyTypeSchema = z.enum([
  "conceptual",
  "procedural",
  "prerequisite_gap",
  "expression_language",
  "verification_needed",
  "none",
]);

export type DifficultyType = z.infer<typeof difficultyTypeSchema>;

export const explanationComplexitySchema = z.enum([
  "foundational",
  "bridging",
  "grade_level",
  "extended",
]);

export type ExplanationComplexity = z.infer<typeof explanationComplexitySchema>;

export const visualModalitySchema = z.enum([
  "interactive_simulation",
  "step_diagram",
  "worked_board",
  "comparison_table",
  "analogy_sketch",
  "none",
]);

export type VisualModality = z.infer<typeof visualModalitySchema>;

export const nextTeachingActionSchema = z.enum([
  "ask_diagnostic_question",
  "repair_with_alternative_strategy",
  "launch_simulation_demo",
  "revise_prerequisite",
  "verify_correct_reasoning",
  "scaffold_step_by_step",
  "advance_with_challenge",
  "continue_lesson",
]);

export type NextTeachingAction = z.infer<typeof nextTeachingActionSchema>;

export const teachingEvidenceItemSchema = z.object({
  signal: z.string().min(1).max(80),
  weight: z.enum(["supporting", "strong", "cautionary"]),
  detail: z.string().min(1).max(300),
});

export type TeachingEvidenceItem = z.infer<typeof teachingEvidenceItemSchema>;

export const prerequisiteTargetSchema = z.object({
  conceptLabel: z.string().min(1).max(160),
  classNumber: z.number().int().min(1).max(12),
  subjectName: z.string().min(1).max(120),
  chapterName: z.string().min(1).max(160),
  pedagogicalBasis: z.string().min(1).max(400),
  href: z.string().min(1).max(300),
});

export type PrerequisiteTarget = z.infer<typeof prerequisiteTargetSchema>;

export const diagnosticAssessmentSchema = z.object({
  misconceptionState: misconceptionStateSchema,
  diagnosisConfidence: diagnosisConfidenceSchema,
  difficultyType: difficultyTypeSchema,
  evidence: z.array(teachingEvidenceItemSchema).min(1).max(10),
  likelyGap: z.string().max(400).nullable(),
  preservedCorrectParts: z.array(z.string().max(260)).max(4),
  requiresDiagnosticQuestion: z.boolean(),
  diagnosticQuestion: z.string().max(320).nullable(),
  matchedNcertMistakeText: z.string().max(300).nullable(),
  preservedFormulas: z.array(z.string().max(80)).max(8),
});

export type DiagnosticAssessment = z.infer<typeof diagnosticAssessmentSchema>;

export const teachingDecisionSchema = z.object({
  detectedLearningNeed: z.string().min(3).max(260),
  evidence: z.array(teachingEvidenceItemSchema).min(1).max(12),
  diagnosisConfidence: diagnosisConfidenceSchema,
  misconceptionState: misconceptionStateSchema,
  difficultyType: difficultyTypeSchema,
  selectedStrategy: teachingStrategyIdSchema,
  strategySwitchReason: z.string().max(300).nullable(),
  explanationComplexity: explanationComplexitySchema,
  recommendedVisualModality: visualModalitySchema,
  recommendedSimulationId: z.string().max(80).nullable(),
  recommendedSimulationTitle: z.string().max(160).nullable(),
  recommendedSimulationPrompt: z.string().max(320).nullable(),
  requiresDiagnosticQuestion: z.boolean(),
  diagnosticQuestion: z.string().max(320).nullable(),
  requiresPrerequisiteRevision: z.boolean(),
  prerequisiteTarget: prerequisiteTargetSchema.nullable(),
  preservedCorrectParts: z.array(z.string().max(260)).max(4),
  preservedFormulas: z.array(z.string().max(80)).max(8),
  nextTeachingAction: nextTeachingActionSchema,
  teacherToneDirective: z.string().min(10).max(400),
});

export type TeachingDecision = z.infer<typeof teachingDecisionSchema>;

export const answerEvaluationInputSchema = z
  .object({
    question: z.string().trim().min(1).max(500),
    studentAnswer: z.string().trim().min(1).max(300),
    correctAnswer: z.string().trim().min(1).max(300),
    isCorrect: z.boolean().optional(),
    studentReasoning: z.string().max(600).optional(),
    confidence: z.enum(["unsure", "somewhat", "confident"]).optional(),
    timesMissed: z.number().int().min(0).max(20).optional(),
    /** Optional server-issued HMAC challenge token verifying question + expected answer authenticity. */
    assessmentToken: z.string().trim().min(16).max(1200).optional(),
    /** Optional caller-supplied attempt identifier for idempotent deduplication of server-verified attempts. */
    attemptId: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export type AnswerEvaluationInput = z.infer<typeof answerEvaluationInputSchema>;

export interface TeachingEvidenceInput {
  className: string;
  classNumber?: number;
  boardSlug?: string;
  subject: string;
  subjectSlug?: string;
  chapter: string;
  chapterSlug?: string;
  topic: string;
  learningObjective?: string;
  question: string;
  language: LessonLanguage;
  masteryState?: ConceptMasteryState | null;
  previousAttemptsCount?: number;
  /** Client-advisory accuracy (never trusted over server evidence). */
  recentAccuracyPct?: number | null;
  /** Client-advisory mistake count (NEVER trusted to fabricate repeated misses). */
  recentMistakesCount?: number;
  /** Authoritative historical unresolved mistake count from trusted server records ONLY. */
  trustedPriorMissCount?: number | null;
  /** Authoritative recent verified accuracy from trusted server records ONLY. */
  trustedRecentAccuracyPct?: number | null;
  /** Whether trusted server historical evidence was loaded for this student. */
  trustedEvidenceAvailable?: boolean;
  requestedStrategy?: Wave5TeachingStrategy | null;
  triedStrategies?: Wave5TeachingStrategy[];
  failedStrategies?: Wave5TeachingStrategy[];
  preferredStrategies?: Wave5TeachingStrategy[];
  prerequisiteLinks?: PrerequisiteLink[];
  prerequisiteGaps?: DetectedPrerequisiteGap[];
  prerequisiteHints?: string[];
  commonMistakes?: CommonMistake[];
  lessonContext?: {
    stepIndex?: number;
    stepTitle?: string;
    stepSpeech?: string;
    boardContent?: string;
  };
  answerEvaluation?: AnswerEvaluationInput | null;
  /** Optional explicit simulation ID already active in the classroom. */
  activeSimulationId?: InteractiveSimulationId | null;
  /** Confidence signal from prior interaction if not inside answerEvaluation. */
  confidence?: QuizConfidenceLevel;
}
