import crypto from "node:crypto";
import {
  buildSignedServerMemoryControlRow,
  verifyServerAssessmentRow,
  verifyServerMemoryControlRow,
  verifyServerStrategyEnvelope,
  type MemoryControlAction,
  type ServerAssessmentEvidencePayload,
  type VerifiableEventRowLike,
  type VerifiedMemoryControlPayload,
  type VerifiedStrategyEnvelope,
} from "./serverEvidenceAttestation";
import {
  queryServerVerifiedLearningEvents,
  resolveServerEvidenceWriteClient,
} from "./serverEvidenceClient";
import { canonicalStringify } from "./teachingCache";
import { evaluateVerifiedConceptMasteryFromRows } from "./understandingVerificationEngine";
import type { AdaptiveStrategyName } from "./adaptiveExplanationSchemas";
import {
  teacherMemorySnapshotSchema,
  type InferredTeachingPreference,
  type ObservedLearningFact,
  type PreferenceLifecycleStatus,
  type TeacherMemorySnapshot,
  type TeachingPreferenceKey,
} from "./teacherMemorySchemas";

/**
 * Wave 5.6 — Teacher Memory Synthesizer (Derived Deterministically from
 * Server-Verified Evidence — Zero Competing Mastery Store, Zero Raw Chat Storage).
 *
 * Security, Privacy & Epistemic Guarantees:
 * 1. Consumes ONLY HMAC-SHA256 verified `server_verified` assessment & strategy
 *    outcome rows via `verifyServerAssessmentRow` and `verifyServerStrategyEnvelope`.
 * 2. Strictly ignores ALL `client_telemetry`, unsigned, tampered, or cross-student rows.
 * 3. Separates `observedFacts` (verified strengths, weaknesses, recurring
 *    misconceptions, prerequisite gaps) from `inferredPreferences` (tentative
 *    teaching style preferences with 45-day exponential half-life, 90-day hard
 *    expiry, and contradiction downgrading/supersession on 2 consecutive verified
 *    failures).
 * 4. Never retains raw chat text, PII, or psychological/medical/demographic labels.
 * 5. Returns an empty zero-assumption snapshot for unauthenticated/demo sessions.
 */

const PREFERENCE_HALF_LIFE_DAYS = 45;
const PREFERENCE_EXPIRY_DAYS = 90;
const MS_PER_DAY = 86_400_000;

interface QueryLikeClient {
  from?: (table: string) => unknown;
}

const STRATEGY_TO_PREFERENCE: Record<AdaptiveStrategyName, TeachingPreferenceKey> = {
  worked_example: "examples_first",
  real_world_application: "examples_first",
  visual_analogy: "visual_first",
  visual_diagram: "visual_first",
  step_by_step_scaffolding: "step_by_step",
  concept_comparison: "contrast_first",
  guided_discovery: "guided_inquiry",
  simple_explanation: "simpler_language",
};

const PREFERENCE_DEFAULT_STRATEGY: Record<
  TeachingPreferenceKey,
  AdaptiveStrategyName
> = {
  examples_first: "worked_example",
  visual_first: "visual_analogy",
  step_by_step: "step_by_step_scaffolding",
  contrast_first: "concept_comparison",
  guided_inquiry: "guided_discovery",
  simpler_language: "simple_explanation",
};

export function createEmptyTeacherMemorySnapshot(
  nowIso = new Date().toISOString()
): TeacherMemorySnapshot {
  const fingerprint = crypto
    .createHash("sha256")
    .update("mika-teacher-memory-empty-v1", "utf8")
    .digest("hex")
    .slice(0, 32);

  return teacherMemorySnapshotSchema.parse({
    version: "5.6",
    available: false,
    storageMode: "empty_unauthenticated",
    observedFacts: [],
    inferredPreferences: [],
    activePreferredStrategies: [],
    summaryForTeacher:
      "No server-verified longitudinal memory yet — teach conservatively from current-turn evidence without assumptions.",
    memoryFingerprint: fingerprint,
    privacyAudit: {
      rawTranscriptsStored: false,
      sensitiveProfilingForbidden: true,
      clientGeneratedFactsRejected: true,
      rlsStudentScopedOnly: true,
      ignoredUnverifiedRowsCount: 0,
      expiredPreferencesPrunedCount: 0,
      contradictedPreferencesDowngradedCount: 0,
    },
    generatedAt: nowIso,
  });
}

function computeDecayFactor(ageDays: number): number {
  if (!Number.isFinite(ageDays) || ageDays <= 0) return 1;
  return Number(Math.pow(0.5, ageDays / PREFERENCE_HALF_LIFE_DAYS).toFixed(4));
}

function buildObservedFactsFromVerifiedAssessments(params: {
  rows: ReadonlyArray<VerifiableEventRowLike>;
  verifiedAssessments: ReadonlyArray<ServerAssessmentEvidencePayload>;
  userId: string;
}): ObservedLearningFact[] {
  const byConcept = new Map<
    string,
    {
      classNumber: number;
      subjectSlug: string;
      chapterSlug: string;
      topicSlug: string;
      events: ServerAssessmentEvidencePayload[];
    }
  >();

  for (const ev of params.verifiedAssessments) {
    const key = ev.conceptKey.toLowerCase();
    const existing = byConcept.get(key);
    if (existing) {
      existing.events.push(ev);
    } else {
      byConcept.set(key, {
        classNumber: ev.classNumber,
        subjectSlug: ev.subjectSlug,
        chapterSlug: ev.chapterSlug,
        topicSlug: ev.topicSlug,
        events: [ev],
      });
    }
  }

  const facts: ObservedLearningFact[] = [];

  for (const [conceptKey, bucket] of byConcept.entries()) {
    const audit = evaluateVerifiedConceptMasteryFromRows({
      rows: params.rows,
      userId: params.userId,
      classNumber: bucket.classNumber,
      subjectSlug: bucket.subjectSlug,
      chapterSlug: bucket.chapterSlug,
      topicSlug: bucket.topicSlug,
    });

    const latestMs = Math.max(
      ...bucket.events.map((e) => Date.parse(e.occurredAt) || 0)
    );
    const observedAt =
      latestMs > 0 ? new Date(latestMs).toISOString() : new Date().toISOString();

    if (audit.unresolvedVerifiedMistakesCount >= 2) {
      facts.push({
        id: `fact-rec-${conceptKey}`,
        kind: "recurring_misconception",
        conceptKey,
        subjectSlug: bucket.subjectSlug,
        topicSlug: bucket.topicSlug,
        masteryState: audit.verifiedMasteryState,
        verifiedAccuracyPct: audit.verifiedAccuracyPct,
        verifiedEvidenceCount: bucket.events.length,
        unresolvedMissCount: audit.unresolvedVerifiedMistakesCount,
        evidenceSource: "server_verified_assessment",
        observedAt,
        summary: `Observed ${audit.unresolvedVerifiedMistakesCount} unresolved server-verified misses on ${bucket.topicSlug}; prerequisite review recommended.`,
      });
    } else if (audit.hasUnresolvedHighConfidenceMiss) {
      facts.push({
        id: `fact-trap-${conceptKey}`,
        kind: "revision_due_trap",
        conceptKey,
        subjectSlug: bucket.subjectSlug,
        topicSlug: bucket.topicSlug,
        masteryState: audit.verifiedMasteryState,
        verifiedAccuracyPct: audit.verifiedAccuracyPct,
        verifiedEvidenceCount: bucket.events.length,
        unresolvedMissCount: audit.unresolvedVerifiedMistakesCount,
        evidenceSource: "server_verified_assessment",
        observedAt,
        summary: `Observed unresolved high-confidence verified miss on ${bucket.topicSlug}; prioritize verification check.`,
      });
    } else if (
      audit.unresolvedVerifiedMistakesCount === 1 ||
      (audit.verifiedAccuracyPct !== null && audit.verifiedAccuracyPct < 70)
    ) {
      facts.push({
        id: `fact-weak-${conceptKey}`,
        kind: "verified_weakness",
        conceptKey,
        subjectSlug: bucket.subjectSlug,
        topicSlug: bucket.topicSlug,
        masteryState: audit.verifiedMasteryState,
        verifiedAccuracyPct: audit.verifiedAccuracyPct,
        verifiedEvidenceCount: bucket.events.length,
        unresolvedMissCount: audit.unresolvedVerifiedMistakesCount,
        evidenceSource: "server_verified_assessment",
        observedAt,
        summary: `Observed verified difficulty on ${bucket.topicSlug} (accuracy ${audit.verifiedAccuracyPct ?? 0}%, ${audit.unresolvedVerifiedMistakesCount} unresolved miss).`,
      });
    } else if (
      audit.verifiedMasteryState === "mastered" ||
      audit.verifiedMasteryState === "demonstrated_understanding"
    ) {
      facts.push({
        id: `fact-str-${conceptKey}`,
        kind: "verified_strength",
        conceptKey,
        subjectSlug: bucket.subjectSlug,
        topicSlug: bucket.topicSlug,
        masteryState: audit.verifiedMasteryState,
        verifiedAccuracyPct: audit.verifiedAccuracyPct,
        verifiedEvidenceCount: bucket.events.length,
        unresolvedMissCount: 0,
        evidenceSource: "server_verified_assessment",
        observedAt,
        summary: `Observed ${audit.verifiedMasteryState === "mastered" ? "verified mastery" : "demonstrated understanding"} on ${bucket.topicSlug} (${audit.verifiedAccuracyPct ?? 100}% verified accuracy).`,
      });
    }
  }

  // Sort: recurring/traps first, then recency
  const kindRank: Record<ObservedLearningFact["kind"], number> = {
    recurring_misconception: 0,
    revision_due_trap: 1,
    verified_prerequisite_gap: 2,
    verified_weakness: 3,
    verified_strength: 4,
  };
  facts.sort(
    (a, b) =>
      kindRank[a.kind] - kindRank[b.kind] ||
      (Date.parse(b.observedAt) || 0) - (Date.parse(a.observedAt) || 0)
  );

  return facts.slice(0, 24);
}

function buildInferredPreferencesFromVerifiedStrategies(params: {
  verifiedStrategies: ReadonlyArray<VerifiedStrategyEnvelope>;
  nowMs: number;
}): {
  preferences: InferredTeachingPreference[];
  expiredCount: number;
  contradictedCount: number;
} {
  // Group chronologically (oldest -> newest) by teaching preference key
  const sorted = [...params.verifiedStrategies].sort(
    (a, b) => (Date.parse(a.occurredAt) || 0) - (Date.parse(b.occurredAt) || 0)
  );

  interface Bucket {
    preference: TeachingPreferenceKey;
    bestStrategyCounts: Map<AdaptiveStrategyName, number>;
    events: VerifiedStrategyEnvelope[];
  }

  const buckets = new Map<TeachingPreferenceKey, Bucket>();

  for (const env of sorted) {
    const strat = env.outcome.strategyUsed;
    const prefKey = STRATEGY_TO_PREFERENCE[strat];
    if (!prefKey) continue;
    const existing = buckets.get(prefKey);
    if (existing) {
      existing.events.push(env);
      if (env.outcome.verifiedRecovery) {
        existing.bestStrategyCounts.set(
          strat,
          (existing.bestStrategyCounts.get(strat) ?? 0) + 1
        );
      }
    } else {
      const counts = new Map<AdaptiveStrategyName, number>();
      if (env.outcome.verifiedRecovery) counts.set(strat, 1);
      buckets.set(prefKey, {
        preference: prefKey,
        bestStrategyCounts: counts,
        events: [env],
      });
    }
  }

  const preferences: InferredTeachingPreference[] = [];
  let expiredCount = 0;
  let contradictedCount = 0;

  for (const [prefKey, bucket] of buckets.entries()) {
    let decayedRecoveryWeight = 0;
    let decayedFailureWeight = 0;
    let recoveryCount = 0;
    let contradictionCount = 0;
    let consecutiveRecentFailures = 0;
    let earliestRecoveryMs = Infinity;
    let latestEventMs = 0;
    let latestRecoveryMs = 0;

    for (const env of bucket.events) {
      const ts = Date.parse(env.occurredAt) || params.nowMs;
      if (ts > latestEventMs) latestEventMs = ts;
      const ageDays = Math.max(0, (params.nowMs - ts) / MS_PER_DAY);
      const weight = computeDecayFactor(ageDays);

      if (env.outcome.verifiedRecovery) {
        recoveryCount += 1;
        decayedRecoveryWeight += weight;
        consecutiveRecentFailures = 0;
        if (ts < earliestRecoveryMs) earliestRecoveryMs = ts;
        if (ts > latestRecoveryMs) latestRecoveryMs = ts;
      } else if (
        env.outcome.postMisconceptionState === "confirmed_misconception" ||
        env.outcome.postMisconceptionState === "likely_misconception" ||
        env.outcome.postMisconceptionState === "insufficient_evidence"
      ) {
        // Count as a contradiction ONLY if this preference had previously worked (or is failing repeatedly)
        if (recoveryCount > 0) {
          contradictionCount += 1;
        }
        decayedFailureWeight += weight;
        consecutiveRecentFailures += 1;
      }
    }

    // Never infer a positive teaching preference without at least 1 server-verified recovery!
    if (recoveryCount === 0) continue;

    const latestRecoveryAgeDays = Math.max(
      0,
      (params.nowMs - latestRecoveryMs) / MS_PER_DAY
    );
    const decayFactor = computeDecayFactor(latestRecoveryAgeDays);
    const expiresAtMs = latestRecoveryMs + PREFERENCE_EXPIRY_DAYS * MS_PER_DAY;
    const isExpired = params.nowMs > expiresAtMs;

    // Choose specific mapped AdaptiveStrategyName with highest verified recoveries
    let mappedStrategy = PREFERENCE_DEFAULT_STRATEGY[prefKey];
    let topCount = -1;
    for (const [strat, cnt] of bucket.bestStrategyCounts.entries()) {
      if (cnt > topCount) {
        topCount = cnt;
        mappedStrategy = strat;
      }
    }

    // Raw confidence from decayed verified recoveries vs failures (capped conservatively at 0.92)
    const baseRatio =
      decayedRecoveryWeight + decayedFailureWeight > 0
        ? decayedRecoveryWeight / (decayedRecoveryWeight + decayedFailureWeight)
        : 0;
    const volumeScale = Math.min(1, 0.55 + recoveryCount * 0.15);
    let confidence = Number((baseRatio * volumeScale * decayFactor).toFixed(3));

    let status: PreferenceLifecycleStatus = "active";
    let rationale: string;

    if (isExpired) {
      status = "expired";
      confidence = 0;
      expiredCount += 1;
      rationale = `Expired after ${Math.round(latestRecoveryAgeDays)} days (> ${PREFERENCE_EXPIRY_DAYS}-day window); no longer assumed.`;
    } else if (
      consecutiveRecentFailures >= 2 ||
      (contradictionCount >= 2 && decayedFailureWeight >= decayedRecoveryWeight)
    ) {
      status = "superseded_by_contradiction";
      confidence = 0;
      contradictedCount += 1;
      rationale = `Superseded after ${consecutiveRecentFailures} recent verified failure(s) (${contradictionCount} total contradictions) — Mika will pivot strategies.`;
    } else if (contradictionCount >= 1 || consecutiveRecentFailures === 1) {
      status = "weakened_by_contradiction";
      confidence = Number((confidence * 0.5).toFixed(3));
      contradictedCount += 1;
      rationale = `Tentative preference weakened by ${contradictionCount} contradicting verified turn(s); verify effectiveness before leaning on it.`;
    } else {
      rationale = `Tentatively inferred from ${recoveryCount} server-verified confusion-to-understanding recovery(ies) (decay ${Math.round(decayFactor * 100)}%).`;
    }

    preferences.push({
      preference: prefKey,
      mappedStrategy,
      status,
      confidence: Math.max(0, Math.min(1, confidence)),
      decayFactor,
      evidenceCount: recoveryCount,
      contradictionCount,
      consecutiveRecentFailures,
      evidenceSource: "server_verified_strategy_recovery",
      createdAt: new Date(
        Number.isFinite(earliestRecoveryMs) ? earliestRecoveryMs : latestEventMs
      ).toISOString(),
      updatedAt: new Date(latestEventMs || params.nowMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      rationale,
    });
  }

  preferences.sort((a, b) => {
    const activeA = a.status === "active" ? 1 : 0;
    const activeB = b.status === "active" ? 1 : 0;
    if (activeA !== activeB) return activeB - activeA;
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return a.preference.localeCompare(b.preference);
  });

  return {
    preferences: preferences.slice(0, 6),
    expiredCount,
    contradictedCount,
  };
}

/**
 * Pure, deterministic Wave 5.6 Teacher Memory Synthesizer operating strictly on
 * cryptographically attested `student_learning_events` rows belonging to `userId`.
 */
export function buildTeacherMemorySnapshotFromRows(params: {
  rows: ReadonlyArray<VerifiableEventRowLike>;
  userId: string;
  nowMs?: number;
}): TeacherMemorySnapshot {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!params.userId || !Array.isArray(params.rows) || params.rows.length === 0) {
    return createEmptyTeacherMemorySnapshot(nowIso);
  }

  const seenAssessmentIds = new Set<string>();
  const seenAssessmentTokens = new Set<string>();
  const seenStrategyIds = new Set<string>();
  const seenStrategyTokens = new Set<string>();

  const verifiedAssessments: ServerAssessmentEvidencePayload[] = [];
  const verifiedStrategies: VerifiedStrategyEnvelope[] = [];
  const verifiedControls: VerifiedMemoryControlPayload[] = [];
  let ignoredUnverifiedRowsCount = 0;

  for (const row of params.rows) {
    if (row.event_type === "strategy_feedback") {
      // Check server-signed student memory control records first (dismiss/restore/reset)
      const ctrl = verifyServerMemoryControlRow(row, params.userId);
      if (ctrl) {
        verifiedControls.push(ctrl);
        continue;
      }

      const env = verifyServerStrategyEnvelope(row, params.userId);
      if (!env) {
        ignoredUnverifiedRowsCount += 1;
        continue;
      }
      if (seenStrategyIds.has(env.clientEventId)) continue;
      if (env.tokenId && seenStrategyTokens.has(env.tokenId)) continue;
      seenStrategyIds.add(env.clientEventId);
      if (env.tokenId) seenStrategyTokens.add(env.tokenId);
      verifiedStrategies.push(env);
      continue;
    }

    const ev = verifyServerAssessmentRow(row, params.userId);
    if (!ev) {
      ignoredUnverifiedRowsCount += 1;
      continue;
    }
    if (seenAssessmentIds.has(ev.clientEventId)) continue;
    if (ev.tokenId && seenAssessmentTokens.has(ev.tokenId)) continue;
    seenAssessmentIds.add(ev.clientEventId);
    if (ev.tokenId) seenAssessmentTokens.add(ev.tokenId);
    verifiedAssessments.push(ev);
  }

  // Apply student-initiated server-signed memory resets and preference corrections chronologically
  const sortedControls = [...verifiedControls].sort(
    (a, b) => (Date.parse(a.occurredAt) || 0) - (Date.parse(b.occurredAt) || 0)
  );
  let lastAllResetMs = 0;
  let lastPrefResetMs = 0;
  const dismissedPrefs = new Set<string>();
  for (const ctrl of sortedControls) {
    const ms = Date.parse(ctrl.occurredAt) || 0;
    if (ctrl.action === "reset_all_memory") {
      if (ms > lastAllResetMs) lastAllResetMs = ms;
      if (ms > lastPrefResetMs) lastPrefResetMs = ms;
      dismissedPrefs.clear();
    } else if (ctrl.action === "reset_preferences") {
      if (ms > lastPrefResetMs) lastPrefResetMs = ms;
      dismissedPrefs.clear();
    } else if (ctrl.action === "dismiss_preference" && ctrl.preferenceKey) {
      dismissedPrefs.add(ctrl.preferenceKey);
    } else if (ctrl.action === "restore_preference" && ctrl.preferenceKey) {
      dismissedPrefs.delete(ctrl.preferenceKey);
    }
  }

  const effectiveAssessments =
    lastAllResetMs > 0
      ? verifiedAssessments.filter((ev) => (Date.parse(ev.occurredAt) || 0) > lastAllResetMs)
      : verifiedAssessments;
  const effectiveRowsForFacts =
    lastAllResetMs > 0
      ? params.rows.filter(
          (r) => (Date.parse(String(r.occurred_at ?? "")) || 0) > lastAllResetMs
        )
      : params.rows;
  const effectiveStrategies =
    lastPrefResetMs > 0
      ? verifiedStrategies.filter((env) => (Date.parse(env.occurredAt) || 0) > lastPrefResetMs)
      : verifiedStrategies;

  const observedFacts = buildObservedFactsFromVerifiedAssessments({
    rows: effectiveRowsForFacts,
    verifiedAssessments: effectiveAssessments,
    userId: params.userId,
  });

  const {
    preferences: rawPreferences,
    expiredCount,
    contradictedCount: baseContradictedCount,
  } = buildInferredPreferencesFromVerifiedStrategies({
    verifiedStrategies: effectiveStrategies,
    nowMs,
  });

  let dismissedDowngraded = 0;
  const inferredPreferences: InferredTeachingPreference[] = rawPreferences.map((pref) => {
    if (dismissedPrefs.has(pref.preference) && pref.status !== "expired") {
      dismissedDowngraded += 1;
      return {
        ...pref,
        status: "superseded_by_contradiction" as const,
        confidence: 0,
        rationale:
          "Dismissed by student memory preference control — Mika will not assume this style unless explicitly requested.",
      };
    }
    return pref;
  });
  const contradictedCount = baseContradictedCount + dismissedDowngraded;

  const activePreferredStrategies = Array.from(
    new Set(
      inferredPreferences
        .filter((p) => p.status === "active" && p.confidence >= 0.35)
        .map((p) => p.mappedStrategy)
    )
  );

  const available = observedFacts.length > 0 || inferredPreferences.length > 0;

  const strengthsCount = observedFacts.filter(
    (f) => f.kind === "verified_strength"
  ).length;
  const recurringCount = observedFacts.filter(
    (f) => f.kind === "recurring_misconception" || f.kind === "revision_due_trap"
  ).length;

  const summaryParts: string[] = [];
  if (observedFacts.length > 0) {
    summaryParts.push(
      `Observed verified facts: ${strengthsCount} strength(s), ${recurringCount} recurring/trap area(s).`
    );
  }
  if (activePreferredStrategies.length > 0) {
    summaryParts.push(
      `Tentative active teaching preferences (decayed): ${activePreferredStrategies.join(", ")}.`
    );
  }
  if (contradictedCount > 0) {
    summaryParts.push(
      `${contradictedCount} prior preference(s) weakened/superseded by newer contradicting evidence.`
    );
  }
  const summaryForTeacher =
    summaryParts.length > 0
      ? summaryParts.join(" ")
      : "No active verified memory facts or preferences yet — rely strictly on current-turn diagnostic evidence.";

  const fingerprintMaterial = canonicalStringify({
    v: "5.6",
    facts: observedFacts.map((f) => ({
      id: f.id,
      kind: f.kind,
      state: f.masteryState,
      misses: f.unresolvedMissCount,
      acc: f.verifiedAccuracyPct,
    })),
    prefs: inferredPreferences.map((p) => ({
      p: p.preference,
      s: p.mappedStrategy,
      st: p.status,
      c: Math.round(p.confidence * 100),
    })),
  });
  const memoryFingerprint = crypto
    .createHash("sha256")
    .update(fingerprintMaterial, "utf8")
    .digest("hex")
    .slice(0, 32);

  return teacherMemorySnapshotSchema.parse({
    version: "5.6",
    available,
    storageMode: available ? "derived_from_verified_events" : "empty_unauthenticated",
    observedFacts,
    inferredPreferences,
    activePreferredStrategies,
    summaryForTeacher,
    memoryFingerprint,
    privacyAudit: {
      rawTranscriptsStored: false,
      sensitiveProfilingForbidden: true,
      clientGeneratedFactsRejected: true,
      rlsStudentScopedOnly: true,
      ignoredUnverifiedRowsCount,
      expiredPreferencesPrunedCount: expiredCount,
      contradictedPreferencesDowngradedCount: contradictedCount,
    },
    generatedAt: nowIso,
  });
}

/**
 * Loads an authenticated student's RLS-scoped Teacher Memory Snapshot directly
 * from existing `student_learning_events` (zero new database table, zero raw
 * transcript storage, strict W5-06 HMAC verification).
 *
 * Returns an empty zero-assumption snapshot for unauthenticated or demo sessions.
 */
export async function loadTeacherMemorySnapshot(params: {
  supabase: unknown;
  userId: string | null | undefined;
  nowMs?: number;
}): Promise<TeacherMemorySnapshot> {
  const client = params.supabase as QueryLikeClient | null | undefined;
  if (!params.userId || !client || typeof client.from !== "function") {
    return createEmptyTeacherMemorySnapshot(
      new Date(params.nowMs ?? Date.now()).toISOString()
    );
  }

  try {
    const data = await queryServerVerifiedLearningEvents({
      supabase: params.supabase,
      userId: params.userId,
      eventTypes: [
        "mistake_recorded",
        "mistake_resolved",
        "quiz_attempt",
        "spaced_review",
        "strategy_feedback",
      ],
      maxRows: 400,
      nowMs: params.nowMs,
    });

    if (data.length === 0) {
      return createEmptyTeacherMemorySnapshot(
        new Date(params.nowMs ?? Date.now()).toISOString()
      );
    }

    return buildTeacherMemorySnapshotFromRows({
      rows: data,
      userId: params.userId,
      nowMs: params.nowMs,
    });
  } catch {
    return createEmptyTeacherMemorySnapshot();
  }
}

/**
 * Persists a server-signed student memory control record (dismiss/restore an
 * inferred preference or safely reset retained teaching memory) into the
 * existing RLS-protected `student_learning_events` table without weakening
 * anti-DELETE RLS protection or creating a duplicate database table.
 */
export async function recordStudentMemoryControl(params: {
  supabase: unknown;
  userId: string | null | undefined;
  classNumber?: number;
  action: MemoryControlAction;
  preferenceKey?: string | null;
}): Promise<{ recorded: boolean; reason: "recorded" | "unauthenticated" | "signing_unavailable" | "db_unavailable" }> {
  if (!params.userId) {
    return { recorded: false, reason: "unauthenticated" };
  }
  const signedRow = buildSignedServerMemoryControlRow({
    studentId: params.userId,
    classNumber: params.classNumber,
    action: params.action,
    preferenceKey: params.preferenceKey ?? null,
  });
  if (!signedRow) {
    return { recorded: false, reason: "signing_unavailable" };
  }
  const writeClient = resolveServerEvidenceWriteClient(params.supabase) as QueryLikeClient | null;
  if (!writeClient || typeof writeClient.from !== "function") {
    return { recorded: false, reason: "db_unavailable" };
  }
  try {
    const table = writeClient.from("student_learning_events") as {
      insert?: (rows: Record<string, unknown>[]) => Promise<{
        error: { code?: string; message?: string } | null;
      }>;
    };
    if (typeof table?.insert !== "function") {
      return { recorded: false, reason: "db_unavailable" };
    }
    const { error } = await table.insert([
      signedRow as unknown as Record<string, unknown>,
    ]);
    return error
      ? { recorded: false, reason: "db_unavailable" }
      : { recorded: true, reason: "recorded" };
  } catch {
    return { recorded: false, reason: "db_unavailable" };
  }
}

/**
 * Formats Wave 5.6 Teacher Memory into a privacy-safe prompt contract that
 * clearly distinguishes verified facts from tentative inferred preferences.
 */
export function buildTeacherMemoryPromptBlock(
  memory: TeacherMemorySnapshot
): string {
  if (!memory.available) {
    return `
Wave 5.6 Teacher Memory:
- Status: No prior verified memory available — adapt strictly from this turn's evidence; NEVER assume or label the student.`;
  }

  const factLines = memory.observedFacts
    .slice(0, 4)
    .map((f) => `  * [OBSERVED VERIFIED FACT | ${f.kind}] ${f.summary}`)
    .join("\n");

  const activePrefs = memory.inferredPreferences.filter(
    (p) => p.status === "active"
  );
  const prefLines =
    activePrefs.length > 0
      ? activePrefs
          .slice(0, 3)
          .map(
            (p) =>
              `  * [TENTATIVE INFERRED PREFERENCE | confidence ${Math.round(p.confidence * 100)}%] ${p.preference} -> ${p.mappedStrategy} (${p.rationale})`
          )
          .join("\n")
      : "  * None currently active (expired or superseded preferences are NOT applied).";

  return `
Wave 5.6 Teacher Memory (Strict Fact vs. Inference Separation — Zero Personal Profiling):
- Observed Verified Facts (Authoritative):
${factLines || "  * None recorded yet."}
- Inferred Teaching Preferences (Tentative — override immediately if student struggles):
${prefLines}
`;
}
