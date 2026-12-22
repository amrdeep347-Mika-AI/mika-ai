import type { MisconceptionState, Wave5TeachingStrategy } from "./schemas";
import {
  adaptiveStrategyNameSchema,
  serverVerifiedOutcomeMetadataSchema,
  strategyEffectivenessProfileSchema,
  toAdaptiveStrategyName,
  toCanonicalTeachingStrategy,
  type AdaptiveStrategyName,
  type ServerVerifiedOutcomeMetadata,
  type StrategyEffectivenessMetrics,
  type StrategyEffectivenessProfile,
} from "./adaptiveExplanationSchemas";
import {
  buildSignedServerStrategyOutcomeRow,
  normEvidenceSlug,
  verifyServerStrategyEnvelope,
  type VerifiableEventRowLike,
} from "./serverEvidenceAttestation";

/**
 * Module E — Trusted Server-Side Explanation Effectiveness Tracking (Wave 5.2 + W5-06 Hardened).
 *
 * Reuses existing Wave 4 RLS-protected `student_learning_events` table with
 * ZERO database migrations.
 *
 * Security & Educational Integrity Rules:
 * 1. NEVER trusts plain client-submitted `metadata.evidenceSource` strings or
 *    engagement/XP/click/thumbs-up ratings.
 * 2. Accepts ONLY rows carrying a valid HMAC-SHA256 `serverAttestation` verified
 *    via `verifyServerStrategyOutcomeRow(row, expectedStudentId)`!
 * 3. Scoped strictly to authenticated `student_id = userId` via RLS Supabase client.
 */

export type StoredStrategyEventRow = VerifiableEventRowLike;

interface QueryLikeClient {
  from?: (table: string) => unknown;
}

function emptyProfile(): StrategyEffectivenessProfile {
  return {
    available: false,
    trustedSource: "none",
    byStrategy: {},
    topVerifiedStrategies: [],
    totalVerifiedRecoveries: 0,
    totalStrategyChanges: 0,
    ignoredUnverifiedSignalsCount: 0,
  };
}

function isRecoveryTransition(
  pre: MisconceptionState,
  post: MisconceptionState
): boolean {
  return (
    post === "demonstrated_understanding" &&
    (pre === "confirmed_misconception" ||
      pre === "likely_misconception" ||
      pre === "possible_careless_error" ||
      pre === "insufficient_evidence")
  );
}

/**
 * Pure, deterministic aggregator computing per-strategy effectiveness strictly
 * from cryptographically attested server-verified strategy outcome rows.
 *
 * Unverified client ratings (e.g. thumbs-up clicks, forged `evidenceSource` JSON,
 * XP events, study_session timers, or long-text flags) fail HMAC verification
 * and are explicitly counted in `ignoredUnverifiedSignalsCount`.
 */
export function aggregateTrustedStrategyEffectiveness(
  rows: ReadonlyArray<StoredStrategyEventRow>,
  filter?: {
    subjectSlug?: string;
    chapterSlug?: string;
    topicSlug?: string;
    expectedStudentId?: string;
  }
): StrategyEffectivenessProfile {
  if (!Array.isArray(rows) || rows.length === 0) {
    return emptyProfile();
  }

  const targetSubject = normEvidenceSlug(filter?.subjectSlug);
  const buckets = new Map<AdaptiveStrategyName, StrategyEffectivenessMetrics>();
  const seenClientEventIds = new Set<string>();
  const seenTokenIds = new Set<string>();
  let totalVerifiedRecoveries = 0;
  let totalStrategyChanges = 0;
  let ignoredUnverifiedSignalsCount = 0;
  let verifiedRowsSeen = 0;

  function getBucket(name: AdaptiveStrategyName): StrategyEffectivenessMetrics {
    const existing = buckets.get(name);
    if (existing) return existing;
    const created: StrategyEffectivenessMetrics = {
      strategy: name,
      canonicalStrategy: toCanonicalTeachingStrategy(name),
      verifiedRecoveries: 0,
      totalDiagnosticAttempts: 0,
      failedAttempts: 0,
      strategyChanges: 0,
      repeatedMisconceptions: 0,
      recoveryRatePct: null,
    };
    buckets.set(name, created);
    return created;
  }

  for (const row of rows) {
    if (row.event_type !== "strategy_feedback") {
      continue;
    }

    const rowSubj = normEvidenceSlug(row.subject_slug);
    if (targetSubject && rowSubj && rowSubj !== targetSubject) {
      continue;
    }

    // Strict cryptographic trust gate: ONLY accept HMAC-SHA256 server-attested rows
    // with bound `client_event_id`, curriculum columns, and deduplicated event/token IDs!
    const verifiedEnvelope = verifyServerStrategyEnvelope(
      row,
      filter?.expectedStudentId
    );
    if (!verifiedEnvelope) {
      ignoredUnverifiedSignalsCount += 1;
      continue;
    }

    if (seenClientEventIds.has(verifiedEnvelope.clientEventId)) {
      continue;
    }
    if (verifiedEnvelope.tokenId && seenTokenIds.has(verifiedEnvelope.tokenId)) {
      continue;
    }
    seenClientEventIds.add(verifiedEnvelope.clientEventId);
    if (verifiedEnvelope.tokenId) {
      seenTokenIds.add(verifiedEnvelope.tokenId);
    }

    verifiedRowsSeen += 1;
    const m = verifiedEnvelope.outcome;
    const bucket = getBucket(m.strategyUsed);
    bucket.totalDiagnosticAttempts += 1;

    if (m.strategyChanged) {
      bucket.strategyChanges += 1;
      totalStrategyChanges += 1;
    }

    if (m.repeatedMisconception) {
      bucket.repeatedMisconceptions += 1;
    }

    const trueRecovery =
      m.verifiedRecovery &&
      isRecoveryTransition(m.preMisconceptionState, m.postMisconceptionState);

    if (trueRecovery) {
      bucket.verifiedRecoveries += 1;
      totalVerifiedRecoveries += 1;
    } else if (
      m.postMisconceptionState === "confirmed_misconception" ||
      m.postMisconceptionState === "likely_misconception" ||
      m.postMisconceptionState === "insufficient_evidence"
    ) {
      bucket.failedAttempts += 1;
    }
  }

  const byStrategy: Record<string, StrategyEffectivenessMetrics> = {};
  const ranked: StrategyEffectivenessMetrics[] = [];

  for (const [name, metrics] of buckets.entries()) {
    const rate =
      metrics.totalDiagnosticAttempts > 0
        ? Math.round(
            (metrics.verifiedRecoveries / metrics.totalDiagnosticAttempts) * 100
          )
        : null;
    const finalized: StrategyEffectivenessMetrics = {
      ...metrics,
      recoveryRatePct: rate,
    };
    byStrategy[name] = finalized;
    if (finalized.verifiedRecoveries >= 1) {
      ranked.push(finalized);
    }
  }

  ranked.sort((a, b) => {
    const rateDiff = (b.recoveryRatePct ?? 0) - (a.recoveryRatePct ?? 0);
    if (rateDiff !== 0) return rateDiff;
    const recDiff = b.verifiedRecoveries - a.verifiedRecoveries;
    if (recDiff !== 0) return recDiff;
    return a.strategy.localeCompare(b.strategy);
  });

  const topVerifiedStrategies = ranked
    .map((item) => item.strategy)
    .filter((s): s is AdaptiveStrategyName =>
      adaptiveStrategyNameSchema.safeParse(s).success
    )
    .slice(0, 8);

  return strategyEffectivenessProfileSchema.parse({
    available: verifiedRowsSeen > 0,
    trustedSource: verifiedRowsSeen > 0 ? "student_learning_events" : "none",
    byStrategy,
    topVerifiedStrategies,
    totalVerifiedRecoveries,
    totalStrategyChanges,
    ignoredUnverifiedSignalsCount,
  });
}

/**
 * Loads authenticated student's cryptographically verified strategy effectiveness
 * profile from existing RLS-protected `student_learning_events` (zero migrations).
 */
export async function loadTrustedStrategyEffectiveness(params: {
  supabase: unknown;
  userId: string | null | undefined;
  subjectSlug?: string;
  subjectName?: string;
  chapterSlug?: string;
  topicSlug?: string;
}): Promise<StrategyEffectivenessProfile> {
  const client = params.supabase as QueryLikeClient | null | undefined;
  if (!params.userId || !client || typeof client.from !== "function") {
    return emptyProfile();
  }

  try {
    const eventsTable = client.from("student_learning_events") as {
      select?: (cols: string) => {
        eq: (col: string, val: unknown) => {
          in: (col: string, vals: string[]) => {
            order: (col: string, opts: { ascending: boolean }) => {
              limit: (n: number) => Promise<{
                data: StoredStrategyEventRow[] | null;
                error: { code?: string; message?: string } | null;
              }>;
            };
          };
        };
      };
    };

    if (typeof eventsTable?.select !== "function") {
      return emptyProfile();
    }

    const { data, error } = await eventsTable
      .select(
        "student_id, client_event_id, event_type, class_number, subject_slug, chapter_slug, topic_slug, concept_key, had_high_confidence_miss, occurred_at, metadata"
      )
      .eq("student_id", params.userId)
      .in("event_type", ["strategy_feedback"])
      .order("occurred_at", { ascending: false })
      .limit(120);

    if (error || !Array.isArray(data) || data.length === 0) {
      return emptyProfile();
    }

    return aggregateTrustedStrategyEffectiveness(data, {
      subjectSlug: params.subjectSlug || params.subjectName,
      chapterSlug: params.chapterSlug,
      topicSlug: params.topicSlug,
      expectedStudentId: params.userId,
    });
  } catch {
    return emptyProfile();
  }
}

/**
 * Builds validated server-only effectiveness outcome metadata when an
 * authenticated student completes a diagnostic evaluation turn.
 */
export function buildServerVerifiedOutcomeMetadata(params: {
  preMisconceptionState: MisconceptionState;
  postMisconceptionState: MisconceptionState;
  strategyUsed: Wave5TeachingStrategy | AdaptiveStrategyName;
  previousStrategy?: Wave5TeachingStrategy | AdaptiveStrategyName | null;
  attemptNumber: number;
  trustedPriorMissCount: number;
}): ServerVerifiedOutcomeMetadata {
  const adaptiveUsed = toAdaptiveStrategyName(params.strategyUsed);
  const canonicalUsed = toCanonicalTeachingStrategy(params.strategyUsed);
  const prevAdaptive = params.previousStrategy
    ? toAdaptiveStrategyName(params.previousStrategy)
    : null;

  const verifiedRecovery = isRecoveryTransition(
    params.preMisconceptionState,
    params.postMisconceptionState
  );
  const repeatedMisconception =
    params.trustedPriorMissCount >= 1 &&
    (params.postMisconceptionState === "confirmed_misconception" ||
      params.postMisconceptionState === "likely_misconception");

  return serverVerifiedOutcomeMetadataSchema.parse({
    evidenceSource: "server_verified_diagnostic",
    preMisconceptionState: params.preMisconceptionState,
    postMisconceptionState: params.postMisconceptionState,
    strategyUsed: adaptiveUsed,
    canonicalStrategyUsed: canonicalUsed,
    previousStrategy: prevAdaptive,
    attemptNumber: Math.max(1, Math.min(100, Math.floor(params.attemptNumber))),
    strategyChanged: Boolean(prevAdaptive && prevAdaptive !== adaptiveUsed),
    verifiedRecovery,
    repeatedMisconception,
  });
}

/**
 * Signs and persists a server-verified explanation outcome transition to existing
 * RLS-protected `student_learning_events` for authenticated users only.
 */
export async function recordServerVerifiedExplanationOutcome(params: {
  supabase: unknown;
  userId: string | null | undefined;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  metadata: ServerVerifiedOutcomeMetadata;
  tokenId?: string;
}): Promise<boolean> {
  const client = params.supabase as QueryLikeClient | null | undefined;
  if (!params.userId || !client || typeof client.from !== "function") {
    return false;
  }

  const signedRow = buildSignedServerStrategyOutcomeRow({
    studentId: params.userId,
    classNumber: params.classNumber,
    subjectSlug: params.subjectSlug,
    chapterSlug: params.chapterSlug,
    topicSlug: params.topicSlug,
    outcome: params.metadata,
    tokenId: params.tokenId,
  });
  if (!signedRow) return false;

  try {
    const eventsTable = client.from("student_learning_events") as {
      insert?: (rows: Record<string, unknown>[]) => Promise<{
        error: { code?: string; message?: string } | null;
      }>;
    };
    if (typeof eventsTable?.insert !== "function") {
      return false;
    }

    const { error } = await eventsTable.insert([
      signedRow as unknown as Record<string, unknown>,
    ]);

    return !error;
  } catch {
    return false;
  }
}
