import { z } from "zod";
import { adaptiveStrategyNameSchema } from "./adaptiveExplanationSchemas";
import { conceptMasteryStateSchema } from "./verificationSchemas";

/**
 * Wave 5.6 — Teacher Memory Schemas.
 *
 * Strict Architectural & Privacy Guarantees:
 * 1. Separates `ObservedLearningFact` (cryptographically verified assessment
 *    outcomes only) from `InferredTeachingPreference` (tentative strategy
 *    preferences with explicit confidence, time decay, expiry, and contradiction
 *    tracking).
 * 2. Reuses Wave 2 `ConceptMasteryState` verbatim — ZERO competing mastery store.
 * 3. Strict `.strict()` Zod objects prevent persisting raw chat transcripts, PII,
 *    or sensitive personal/psychological/demographic/medical attributes.
 */

export const observedFactKindSchema = z.enum([
  "verified_strength",
  "verified_weakness",
  "recurring_misconception",
  "verified_prerequisite_gap",
  "revision_due_trap",
]);

export type ObservedFactKind = z.infer<typeof observedFactKindSchema>;

export const observedLearningFactSchema = z
  .object({
    id: z.string().min(3).max(160),
    kind: observedFactKindSchema,
    conceptKey: z.string().min(3).max(300),
    subjectSlug: z.string().min(1).max(120),
    topicSlug: z.string().min(1).max(160),
    masteryState: conceptMasteryStateSchema,
    verifiedAccuracyPct: z.number().int().min(0).max(100).nullable(),
    verifiedEvidenceCount: z.number().int().min(1).max(1000),
    unresolvedMissCount: z.number().int().min(0).max(500),
    evidenceSource: z.literal("server_verified_assessment"),
    observedAt: z.string().min(10).max(64),
    summary: z.string().min(6).max(260),
  })
  .strict();

export type ObservedLearningFact = z.infer<typeof observedLearningFactSchema>;

export const teachingPreferenceKeySchema = z.enum([
  "examples_first",
  "visual_first",
  "step_by_step",
  "contrast_first",
  "guided_inquiry",
  "simpler_language",
]);

export type TeachingPreferenceKey = z.infer<typeof teachingPreferenceKeySchema>;

export const preferenceLifecycleStatusSchema = z.enum([
  "active",
  "weakened_by_contradiction",
  "superseded_by_contradiction",
  "expired",
]);

export type PreferenceLifecycleStatus = z.infer<
  typeof preferenceLifecycleStatusSchema
>;

export const inferredTeachingPreferenceSchema = z
  .object({
    preference: teachingPreferenceKeySchema,
    mappedStrategy: adaptiveStrategyNameSchema,
    status: preferenceLifecycleStatusSchema,
    /** Decayed & contradiction-adjusted confidence in [0, 1]. */
    confidence: z.number().min(0).max(1),
    /** Exponential time-decay multiplier in [0, 1] (45-day half-life). */
    decayFactor: z.number().min(0).max(1),
    evidenceCount: z.number().int().min(1).max(500),
    contradictionCount: z.number().int().min(0).max(500),
    consecutiveRecentFailures: z.number().int().min(0).max(100),
    evidenceSource: z.literal("server_verified_strategy_recovery"),
    createdAt: z.string().min(10).max(64),
    updatedAt: z.string().min(10).max(64),
    expiresAt: z.string().min(10).max(64),
    rationale: z.string().min(8).max(280),
  })
  .strict();

export type InferredTeachingPreference = z.infer<
  typeof inferredTeachingPreferenceSchema
>;

export const teacherMemoryPrivacyAuditSchema = z
  .object({
    rawTranscriptsStored: z.literal(false),
    sensitiveProfilingForbidden: z.literal(true),
    clientGeneratedFactsRejected: z.literal(true),
    rlsStudentScopedOnly: z.literal(true),
    ignoredUnverifiedRowsCount: z.number().int().min(0).max(5000),
    expiredPreferencesPrunedCount: z.number().int().min(0).max(500),
    contradictedPreferencesDowngradedCount: z.number().int().min(0).max(500),
  })
  .strict();

export type TeacherMemoryPrivacyAudit = z.infer<
  typeof teacherMemoryPrivacyAuditSchema
>;

export const teacherMemorySnapshotSchema = z
  .object({
    version: z.literal("5.6"),
    available: z.boolean(),
    storageMode: z.enum(["derived_from_verified_events", "empty_unauthenticated"]),
    /** Observed, cryptographically verified learning facts (NEVER client claims). */
    observedFacts: z.array(observedLearningFactSchema).max(24),
    /** Tentative inferred teaching preferences with decay & contradiction lifecycle. */
    inferredPreferences: z.array(inferredTeachingPreferenceSchema).max(6),
    /** Ordered active non-contradicted, non-expired strategies safe to guide Mika. */
    activePreferredStrategies: z.array(adaptiveStrategyNameSchema).max(6),
    /** Concise non-PII pedagogical memory summary for prompt injection. */
    summaryForTeacher: z.string().max(420),
    /** Stable SHA-256 fingerprint for teaching cache differentiation (zero PII). */
    memoryFingerprint: z.string().min(16).max(64),
    privacyAudit: teacherMemoryPrivacyAuditSchema,
    generatedAt: z.string().min(10).max(64),
  })
  .strict();

export type TeacherMemorySnapshot = z.infer<typeof teacherMemorySnapshotSchema>;
