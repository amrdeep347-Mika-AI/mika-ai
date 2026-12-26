import type { MisconceptionState } from "./schemas";
import {
  buildSignedServerAssessmentRow,
  deriveServerAssessmentClientEventId,
  deriveServerStrategyClientEventId,
  normEvidenceSlug,
  verifyServerAssessmentRow,
  verifyServerAssessmentToken,
  type ServerAssessmentEvidencePayload,
  type VerifiableEventRowLike,
} from "./serverEvidenceAttestation";
import {
  queryServerVerifiedLearningEvents,
  resolveServerEvidenceWriteClient,
} from "./serverEvidenceClient";

/**
 * Trusted Server-Authoritative Student Assessment Evidence Loader & Recorder (W5-06).
 *
 * Security Guarantees:
 * 1. Reads ONLY cryptographically attested `server_verified` assessment outcome
 *    rows from RLS-protected `student_learning_events` bound to `student_id = userId`.
 * 2. Strictly IGNORES all client-submitted telemetry rows ingested through
 *    `POST /api/learning/events` (`mistake_recorded`, `mistake_resolved`,
 *    `quiz_attempt`, `spaced_review`, `strategy_feedback`, `study_session`),
 *    all unsigned legacy rows, all tampered rows, and all rows from other accounts.
 * 3. Strictly EXCLUDES unverified `student_progress` rows (client-writable via
 *    `POST /api/progress`) from authoritative diagnostic evidence.
 * 4. Persists new server-verified assessment outcomes ONLY for authenticated users
 *    when the server cryptographically verifies a server-issued `assessmentToken`
 *    proving the question, expected answer, and curriculum context came from Mika's
 *    server — using deterministic idempotent `client_event_id` deduplication.
 * 5. Never reads or writes authoritative history for demo / unauthenticated sessions.
 */

export interface TrustedStudentTopicEvidence {
  available: boolean;
  trustedPriorMissCount: number;
  trustedDistinctMissSessions: number;
  trustedRecentAccuracyPct: number | null;
  ignoredUnverifiedCount: number;
  verifiedCorrectQuestionHashes: string[];
  verifiedCorrectDistinctSessions: number;
  unresolvedVerifiedHighConfidenceMiss: boolean;
  verifiedTopicAttemptsCount: number;
  verifiedTopicCorrectCount: number;
  source: "server_verified_assessments" | "none";
}

const SESSION_GAP_MS = 30 * 60 * 1000;

function countDistinctMissSessions(timestampsMs: number[]): number {
  const sorted = timestampsMs
    .filter((ms) => Number.isFinite(ms) && ms > 0)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  let sessions = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prevDay = new Date(sorted[i - 1]).toISOString().slice(0, 10);
    const currDay = new Date(sorted[i]).toISOString().slice(0, 10);
    if (currDay !== prevDay || sorted[i] - sorted[i - 1] >= SESSION_GAP_MS) {
      sessions += 1;
    }
  }
  return sessions;
}

interface QueryLikeClient {
  from?: (table: string) => unknown;
}

function rowMatchesTopic(
  ev: ServerAssessmentEvidencePayload,
  targetTopicSlug: string,
  targetSubjectSlug: string,
  targetChapterSlug: string
): boolean {
  if (targetSubjectSlug && ev.subjectSlug !== targetSubjectSlug) {
    return false;
  }
  if (targetChapterSlug && ev.chapterSlug !== targetChapterSlug) {
    return false;
  }
  if (targetTopicSlug && ev.topicSlug === targetTopicSlug) {
    return true;
  }
  if (targetTopicSlug && ev.conceptKey.toLowerCase().endsWith(`:${targetTopicSlug}`)) {
    return true;
  }
  return false;
}

/**
 * Pure, deterministic aggregator over database rows that verifies each row's
 * HMAC-SHA256 `serverAttestation` before letting it influence diagnosis.
 */
export function aggregateTrustedStudentTopicEvidence(params: {
  rows: ReadonlyArray<VerifiableEventRowLike>;
  userId: string;
  subjectSlug?: string;
  subjectName?: string;
  chapterSlug?: string;
  topicSlug?: string;
  topicName?: string;
}): TrustedStudentTopicEvidence {
  const empty: TrustedStudentTopicEvidence = {
    available: false,
    trustedPriorMissCount: 0,
    trustedDistinctMissSessions: 0,
    trustedRecentAccuracyPct: null,
    ignoredUnverifiedCount: 0,
    verifiedCorrectQuestionHashes: [],
    verifiedCorrectDistinctSessions: 0,
    unresolvedVerifiedHighConfidenceMiss: false,
    verifiedTopicAttemptsCount: 0,
    verifiedTopicCorrectCount: 0,
    source: "none",
  };

  if (!params.userId || !Array.isArray(params.rows) || params.rows.length === 0) {
    return empty;
  }

  const targetSubjectSlug = normEvidenceSlug(params.subjectSlug || params.subjectName);
  const targetChapterSlug = normEvidenceSlug(params.chapterSlug);
  const targetTopicSlug = normEvidenceSlug(params.topicSlug || params.topicName);

  const verifiedAll: ServerAssessmentEvidencePayload[] = [];
  const seenClientEventIds = new Set<string>();
  const seenTokenIds = new Set<string>();
  let ignoredUnverifiedCount = 0;

  for (const row of params.rows) {
    const verified = verifyServerAssessmentRow(row, params.userId);
    if (!verified) {
      ignoredUnverifiedCount += 1;
      continue;
    }
    if (seenClientEventIds.has(verified.clientEventId)) {
      continue;
    }
    if (verified.tokenId && seenTokenIds.has(verified.tokenId)) {
      continue;
    }
    seenClientEventIds.add(verified.clientEventId);
    if (verified.tokenId) {
      seenTokenIds.add(verified.tokenId);
    }
    verifiedAll.push(verified);
  }

  if (verifiedAll.length === 0) {
    return {
      ...empty,
      ignoredUnverifiedCount,
    };
  }

  const matchingTopic = verifiedAll.filter((ev) =>
    rowMatchesTopic(ev, targetTopicSlug, targetSubjectSlug, targetChapterSlug)
  );

  // Only a cryptographically server-verified `verified_mistake_resolved` event
  // (issued when the student proved `demonstrated_understanding`) clears prior misses.
  // Client-submitted `mistake_resolved` rows are rejected above and NEVER erase misses!
  let latestVerifiedResolvedMs = 0;
  for (const ev of matchingTopic) {
    if (ev.outcomeKind === "verified_mistake_resolved") {
      const ms = Date.parse(ev.occurredAt) || 0;
      if (ms > latestVerifiedResolvedMs) latestVerifiedResolvedMs = ms;
    }
  }

  let unresolvedVerifiedMissCount = 0;
  let unresolvedVerifiedHighConfidenceMiss = false;
  const unresolvedMissTimestampsMs: number[] = [];
  const verifiedCorrectHashes = new Set<string>();
  const verifiedCorrectTimestampsMs: number[] = [];
  let verifiedTopicCorrectCount = 0;

  for (const ev of matchingTopic) {
    const evMs = Date.parse(ev.occurredAt) || 0;
    if (
      ev.outcomeKind === "verified_assessment_correct" ||
      ev.outcomeKind === "verified_mistake_resolved"
    ) {
      verifiedTopicCorrectCount += 1;
      verifiedCorrectHashes.add(ev.questionHash);
      verifiedCorrectTimestampsMs.push(evMs);
    }
    if (latestVerifiedResolvedMs > 0 && evMs <= latestVerifiedResolvedMs) {
      continue;
    }
    if (ev.outcomeKind === "verified_assessment_miss") {
      unresolvedVerifiedMissCount += 1;
      if (ev.hadHighConfidenceMiss) {
        unresolvedVerifiedHighConfidenceMiss = true;
      }
      unresolvedMissTimestampsMs.push(evMs);
    }
  }

  // Question-weighted accuracy across ALL cryptographically verified outcomes
  let weightedScore = 0;
  let weightedTotal = 0;
  for (const ev of verifiedAll) {
    weightedScore += ev.score;
    weightedTotal += ev.totalQuestions;
  }

  const trustedRecentAccuracyPct =
    weightedTotal > 0 ? Math.round((weightedScore / weightedTotal) * 100) : null;

  return {
    available: true,
    trustedPriorMissCount: unresolvedVerifiedMissCount,
    trustedDistinctMissSessions: countDistinctMissSessions(unresolvedMissTimestampsMs),
    trustedRecentAccuracyPct,
    ignoredUnverifiedCount,
    verifiedCorrectQuestionHashes: Array.from(verifiedCorrectHashes),
    verifiedCorrectDistinctSessions: countDistinctMissSessions(
      verifiedCorrectTimestampsMs
    ),
    unresolvedVerifiedHighConfidenceMiss,
    verifiedTopicAttemptsCount: matchingTopic.length,
    verifiedTopicCorrectCount,
    source: "server_verified_assessments",
  };
}

/**
 * Queries RLS-protected `student_learning_events` for an authenticated student
 * and extracts ONLY cryptographically attested `server_verified` assessment outcomes.
 *
 * Returns safe zero-evidence defaults when unauthenticated, in demo mode, when
 * tables are unavailable, or when only unverified client telemetry exists.
 */
export async function loadTrustedStudentTopicEvidence(params: {
  supabase: unknown;
  userId: string | null | undefined;
  classNumber: number;
  subjectSlug?: string;
  subjectName?: string;
  chapterSlug?: string;
  topicSlug?: string;
  topicName?: string;
}): Promise<TrustedStudentTopicEvidence> {
  const empty: TrustedStudentTopicEvidence = {
    available: false,
    trustedPriorMissCount: 0,
    trustedDistinctMissSessions: 0,
    trustedRecentAccuracyPct: null,
    ignoredUnverifiedCount: 0,
    verifiedCorrectQuestionHashes: [],
    verifiedCorrectDistinctSessions: 0,
    unresolvedVerifiedHighConfidenceMiss: false,
    verifiedTopicAttemptsCount: 0,
    verifiedTopicCorrectCount: 0,
    source: "none",
  };

  const client = params.supabase as QueryLikeClient | null | undefined;
  if (!params.userId || !client || typeof client.from !== "function") {
    return empty;
  }

  try {
    const events = await queryServerVerifiedLearningEvents({
      supabase: params.supabase,
      userId: params.userId,
      eventTypes: [
        "mistake_recorded",
        "mistake_resolved",
        "quiz_attempt",
        "spaced_review",
      ],
      maxRows: 400,
    });

    if (events.length === 0) {
      return empty;
    }

    return aggregateTrustedStudentTopicEvidence({
      rows: events,
      userId: params.userId,
      subjectSlug: params.subjectSlug,
      subjectName: params.subjectName,
      chapterSlug: params.chapterSlug,
      topicSlug: params.topicSlug,
      topicName: params.topicName,
    });
  } catch {
    return empty;
  }
}

/**
 * Non-consuming pre-verification check for an incoming `assessmentToken`
 * (AUDIT-04): verifies signature, student/curriculum/question binding,
 * process-local consumption, AND cross-instance DB usage BEFORE planning.
 */
export async function preVerifyServerAssessmentToken(params: {
  supabase: unknown;
  userId: string | null | undefined;
  assessmentToken: string | null | undefined;
  classNumber: number;
  subjectSlug?: string;
  chapterSlug?: string;
  topicSlug?: string;
  question: string;
  expectedAnswer: string;
}): Promise<{ valid: boolean; alreadyConsumed: boolean; tokenId: string | null }> {
  if (!params.userId || !params.assessmentToken) {
    return { valid: false, alreadyConsumed: false, tokenId: null };
  }

  const verifiedToken = verifyServerAssessmentToken({
    token: params.assessmentToken,
    studentId: params.userId,
    classNumber: params.classNumber,
    subjectSlug: params.subjectSlug,
    chapterSlug: params.chapterSlug,
    topicSlug: params.topicSlug,
    question: params.question,
    expectedAnswer: params.expectedAnswer,
    consume: false,
  });

  if (!verifiedToken) {
    return { valid: false, alreadyConsumed: false, tokenId: null };
  }

  const writeClient = resolveServerEvidenceWriteClient(
    params.supabase
  ) as QueryLikeClient | null;
  if (!writeClient || typeof writeClient.from !== "function") {
    return { valid: true, alreadyConsumed: false, tokenId: verifiedToken.tokenId };
  }

  const tokenAssessClientEventId = deriveServerAssessmentClientEventId({
    studentId: params.userId,
    tokenId: verifiedToken.tokenId,
  });
  const tokenStrategyClientEventId = deriveServerStrategyClientEventId({
    studentId: params.userId,
    tokenId: verifiedToken.tokenId,
  });

  try {
    const eventsTable = writeClient.from("student_learning_events") as {
      select?: (cols: string) => {
        eq: (col: string, val: unknown) => {
          in?: (col: string, vals: string[]) => Promise<{
            data: Array<{ client_event_id?: string | null }> | null;
            error: { code?: string; message?: string } | null;
          }>;
        };
      };
    };
    if (typeof eventsTable?.select === "function") {
      const eqStep = eventsTable
        .select("client_event_id")
        .eq("student_id", params.userId);
      if (typeof eqStep?.in === "function") {
        const lookup = await eqStep.in("client_event_id", [
          tokenAssessClientEventId,
          tokenStrategyClientEventId,
        ]);
        if (
          !lookup?.error &&
          Array.isArray(lookup?.data) &&
          lookup.data.some(
            (r) =>
              r.client_event_id === tokenAssessClientEventId ||
              r.client_event_id === tokenStrategyClientEventId
          )
        ) {
          return {
            valid: false,
            alreadyConsumed: true,
            tokenId: verifiedToken.tokenId,
          };
        }
      }
    }
  } catch {
    // Allow main persistence path to enforce DB uniqueness
  }

  return { valid: true, alreadyConsumed: false, tokenId: verifiedToken.tokenId };
}

export interface RecordServerAssessmentResult {
  recorded: boolean;
  deduplicated: boolean;
  reason:
    | "recorded"
    | "duplicate_skipped"
    | "unauthenticated_or_demo"
    | "missing_or_invalid_assessment_token"
    | "unverified_correct_skipped"
    | "signing_unavailable"
    | "db_unavailable";
  clientEventId?: string;
  tokenId?: string;
  eventType?: "mistake_recorded" | "mistake_resolved" | "quiz_attempt";
}

/**
 * Validates a server-issued `assessmentToken` against the submitted question,
 * expected answer, authenticated student, and curriculum context, then persists
 * an idempotent, HMAC-SHA256 attested assessment outcome row into RLS-protected
 * `student_learning_events`.
 *
 * Refuses to record when:
 * - User is unauthenticated or in a demo session.
 * - `assessmentToken` is missing, expired, tampered, issued for another student,
 *   or does not match the exact question + expected answer + curriculum context.
 * - Student answered correctly without demonstrating understanding (W5-05).
 */
export async function recordServerVerifiedAssessmentOutcome(params: {
  supabase: unknown;
  userId: string | null | undefined;
  assessmentToken: string | null | undefined;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  question: string;
  expectedAnswer: string;
  studentAnswer: string;
  studentReasoning?: string;
  attemptId?: string;
  isCorrect: boolean;
  misconceptionState: MisconceptionState;
  hadHighConfidenceMiss: boolean;
  hadPriorUnresolvedMiss: boolean;
}): Promise<RecordServerAssessmentResult> {
  const client = params.supabase as QueryLikeClient | null | undefined;
  if (!params.userId || !client || typeof client.from !== "function") {
    return {
      recorded: false,
      deduplicated: false,
      reason: "unauthenticated_or_demo",
    };
  }

  // Cryptographically verify that question, expected answer, and topic context
  // were legitimately issued by Mika's server for THIS exact student!
  const verifiedToken = verifyServerAssessmentToken({
    token: params.assessmentToken,
    studentId: params.userId,
    classNumber: params.classNumber,
    subjectSlug: params.subjectSlug,
    chapterSlug: params.chapterSlug,
    topicSlug: params.topicSlug,
    question: params.question,
    expectedAnswer: params.expectedAnswer,
  });

  if (!verifiedToken) {
    return {
      recorded: false,
      deduplicated: false,
      reason: "missing_or_invalid_assessment_token",
    };
  }

  // Cross-instance persistent replay check: even across separate serverless
  // instances where process RAM is empty, a tokenId maps deterministically to
  // `(assessEventId, stratEventId)` in `student_learning_events`.
  const tokenAssessClientEventId = deriveServerAssessmentClientEventId({
    studentId: params.userId,
    tokenId: verifiedToken.tokenId,
  });
  const tokenStrategyClientEventId = deriveServerStrategyClientEventId({
    studentId: params.userId,
    tokenId: verifiedToken.tokenId,
  });

  const writeClient = resolveServerEvidenceWriteClient(
    params.supabase
  ) as QueryLikeClient | null;
  if (!writeClient || typeof writeClient.from !== "function") {
    return {
      recorded: false,
      deduplicated: false,
      reason: "db_unavailable",
    };
  }

  const eventsTable = writeClient.from("student_learning_events") as {
    select?: (cols: string) => {
      eq: (col: string, val: unknown) => {
        in?: (col: string, vals: string[]) => Promise<{
          data: Array<{ client_event_id?: string | null }> | null;
          error: { code?: string; message?: string } | null;
        }>;
      };
    };
    insert?: (rows: Record<string, unknown>[]) => Promise<{
      error: { code?: string; message?: string } | null;
    }>;
  };

  if (typeof eventsTable?.select === "function") {
    try {
      const eqStep = eventsTable
        .select("client_event_id")
        .eq("student_id", params.userId);
      if (typeof eqStep?.in === "function") {
        const lookup = await eqStep.in("client_event_id", [
          tokenAssessClientEventId,
          tokenStrategyClientEventId,
        ]);
        if (
          !lookup?.error &&
          Array.isArray(lookup?.data) &&
          lookup.data.some(
            (r) =>
              r.client_event_id === tokenAssessClientEventId ||
              r.client_event_id === tokenStrategyClientEventId
          )
        ) {
          return {
            recorded: false,
            deduplicated: true,
            reason: "duplicate_skipped",
            clientEventId: tokenAssessClientEventId,
            tokenId: verifiedToken.tokenId,
          };
        }
      }
    } catch {
      // Proceed to insert; unique index / 23505 guards concurrency
    }
  }

  const signedRow = buildSignedServerAssessmentRow({
    studentId: params.userId,
    classNumber: verifiedToken.classNumber,
    subjectSlug: verifiedToken.subjectSlug,
    chapterSlug: verifiedToken.chapterSlug,
    topicSlug: verifiedToken.topicSlug,
    question: params.question,
    expectedAnswer: params.expectedAnswer,
    studentAnswer: params.studentAnswer,
    studentReasoning: params.studentReasoning,
    itemId: verifiedToken.itemId,
    tokenId: verifiedToken.tokenId,
    attemptId: params.attemptId,
    isCorrect: params.isCorrect,
    misconceptionState: params.misconceptionState,
    hadHighConfidenceMiss: params.hadHighConfidenceMiss,
    hadPriorUnresolvedMiss: params.hadPriorUnresolvedMiss,
  });

  if (!signedRow) {
    return {
      recorded: false,
      deduplicated: false,
      reason: params.isCorrect
        ? "unverified_correct_skipped"
        : "signing_unavailable",
      tokenId: verifiedToken.tokenId,
    };
  }

  try {
    if (typeof eventsTable?.insert !== "function") {
      return {
        recorded: false,
        deduplicated: false,
        reason: "db_unavailable",
      };
    }

    const { error } = await eventsTable.insert([
      signedRow as unknown as Record<string, unknown>,
    ]);

    if (error) {
      if (error.code === "23505") {
        return {
          recorded: false,
          deduplicated: true,
          reason: "duplicate_skipped",
          clientEventId: signedRow.client_event_id,
          tokenId: verifiedToken.tokenId,
          eventType: signedRow.event_type,
        };
      }
      return {
        recorded: false,
        deduplicated: false,
        reason: "db_unavailable",
      };
    }

    return {
      recorded: true,
      deduplicated: false,
      reason: "recorded",
      clientEventId: signedRow.client_event_id,
      tokenId: verifiedToken.tokenId,
      eventType: signedRow.event_type,
    };
  } catch {
    return {
      recorded: false,
      deduplicated: false,
      reason: "db_unavailable",
    };
  }
}
