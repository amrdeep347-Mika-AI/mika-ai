import { z } from "zod";

/**
 * Wave 5.5 — Understanding Verification Schemas.
 *
 * Strictly reuses Wave 2's authoritative 4-state `ConceptMasteryState`
 * (`attempted`, `completed_unverified`, `demonstrated_understanding`, `mastered`)
 * — ZERO competing mastery system.
 */

export const conceptMasteryStateSchema = z.enum([
  "attempted",
  "completed_unverified",
  "demonstrated_understanding",
  "mastered",
]);

/**
 * Six progressive Bloom / NCERT verification levels.
 * Level 1 (`recall`) can NEVER alone earn `demonstrated_understanding` or `mastered`.
 */
export const verificationLevelSchema = z.enum([
  "recall",
  "basic_understanding",
  "application",
  "analysis",
  "transfer",
  "independent_problem_solving",
]);

export type VerificationLevel = z.infer<typeof verificationLevelSchema>;

export const VERIFICATION_LEVEL_RANK: Record<VerificationLevel, number> = {
  recall: 1,
  basic_understanding: 2,
  application: 3,
  analysis: 4,
  transfer: 5,
  independent_problem_solving: 6,
};

/**
 * Seven conceptual understanding verification modalities.
 */
export const verificationModalitySchema = z.enum([
  "own_words_explanation",
  "fresh_application_problem",
  "spot_the_error",
  "predict_variable_change",
  "compare_and_contrast",
  "complete_missing_step",
  "multi_step_unscaffolded",
]);

export type VerificationModality = z.infer<typeof verificationModalitySchema>;

export const verificationProbeSchema = z.object({
  level: verificationLevelSchema,
  levelRank: z.number().int().min(1).max(6),
  modality: verificationModalitySchema,
  prompt: z.string().min(10).max(400),
  targetConcept: z.string().min(2).max(180),
  isFreshContext: z.boolean(),
  minimumEvidenceRequired: z.string().min(8).max(320),
  recallCannotEstablishMastery: z.literal(true),
});

export type VerificationProbe = z.infer<typeof verificationProbeSchema>;

export const masteryEvidenceAuditSchema = z.object({
  conceptKey: z.string().min(3).max(300),
  verifiedMasteryState: conceptMasteryStateSchema,
  distinctVerifiedQuestionHashesCount: z.number().int().min(0).max(1000),
  distinctVerifiedSessionsCount: z.number().int().min(0).max(1000),
  verifiedAccuracyPct: z.number().int().min(0).max(100).nullable(),
  unresolvedVerifiedMistakesCount: z.number().int().min(0).max(500),
  hasUnresolvedHighConfidenceMiss: z.boolean(),
  duplicateQuestionBlocked: z.boolean(),
  recallOnlyBlocked: z.boolean(),
  nonEvidenceSignalsIgnored: z.array(z.string().min(2).max(160)).max(12),
  promotionBlockers: z.array(z.string().min(4).max(260)).max(10),
});

export type MasteryEvidenceAudit = z.infer<typeof masteryEvidenceAuditSchema>;

export const verificationAuditTrailEntrySchema = z.object({
  signal: z.string().min(2).max(100),
  trusted: z.boolean(),
  detail: z.string().min(4).max(300),
});

export type VerificationAuditTrailEntry = z.infer<
  typeof verificationAuditTrailEntrySchema
>;

export const studentUnderstandingReportSchema = z.object({
  version: z.literal("5.5"),
  currentLevel: verificationLevelSchema,
  nextRecommendedLevel: verificationLevelSchema,
  nextProbe: verificationProbeSchema,
  masteryAudit: masteryEvidenceAuditSchema,
  understoodConcepts: z.array(z.string().min(2).max(200)).max(10),
  uncertainAreas: z.array(z.string().min(2).max(220)).max(10),
  activeMisconceptions: z.array(z.string().min(2).max(220)).max(10),
  prerequisiteAttentionNeeded: z.array(z.string().min(2).max(220)).max(10),
  recommendedNextPractice: z.string().min(8).max(360),
  evidenceAuditTrail: z.array(verificationAuditTrailEntrySchema).min(1).max(16),
  language: z.enum(["English", "Hindi", "Hinglish"]),
});

export type StudentUnderstandingReport = z.infer<
  typeof studentUnderstandingReportSchema
>;
