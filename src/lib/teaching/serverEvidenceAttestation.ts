import crypto from "node:crypto";
import { z } from "zod";
import { canonicalStringify } from "./teachingCache";
import {
  misconceptionStateSchema,
  type MisconceptionState,
} from "./schemas";
import {
  serverVerifiedOutcomeMetadataSchema,
  type ServerVerifiedOutcomeMetadata,
} from "./adaptiveExplanationSchemas";

const isBrowserRuntime =
  typeof window !== "undefined" &&
  !(typeof process !== "undefined" && typeof process.versions?.node === "string");

if (isBrowserRuntime) {
  throw new Error(
    "Security violation: serverEvidenceAttestation must only be imported on the server."
  );
}

/**
 * Cryptographic Server-Authoritative Assessment Evidence Attestation (W5-06).
 *
 * Security Invariants:
 * 1. Authentication + RLS establish account ownership, NOT assessment authenticity.
 * 2. Every event submitted by a client to `/api/learning/events` is recursively
 *    stripped of reserved server keys and tagged `evidenceOrigin: "client_telemetry"`.
 * 3. Server-verified diagnostic records (mistakes, resolutions, verified attempts,
 *    and verified strategy recovery outcomes) MUST carry a valid HMAC-SHA256
 *    `serverAttestation` bound canonically to `studentId`, DB columns, and
 *    authoritative grading results — verified via `crypto.timingSafeEqual`.
 * 4. To prevent clients from fabricating fake `(question, correctAnswer)` pairs
 *    via `/api/chat`, persistent server-verified assessment records require a
 *    server-issued `assessmentToken` signed when the server generates or serves
 *    the question (`/api/quiz`, `/api/lesson`, etc.).
 * 5. Fail-closed in production: if no server secret env var is configured in
 *    `NODE_ENV === "production"`, signing and verification refuse to trust rows.
 */

const ASSESSMENT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CONSUMED_TOKENS_IN_MEMORY = 10_000;
const MIN_PRODUCTION_SECRET_LENGTH = 16;
const MAX_FUTURE_TIMESTAMP_SKEW_MS = 5 * 60 * 1000; // 5 minutes
const KEY_VERSION_RE = /^[a-zA-Z0-9_-]{1,24}$/;

interface EvidenceKeyEntry {
  kid: string;
  derivedKey: string;
  legacyDerivedKey: string;
  verifyOnly: boolean;
}

// Ephemeral per-process CSPRNG key used ONLY in non-production test/dev when
// env secrets are absent — zero hardcoded fallback strings in source code!
// Also stores process-local single-use consumed assessment token IDs (jti -> expMs).
const globalForEvidenceKey = globalThis as typeof globalThis & {
  __mikaServerEvidenceEphemeralKey?: string;
  __mikaConsumedAssessmentTokens?: Map<string, number>;
};

function sanitizeKeyVersion(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? "").trim();
  return KEY_VERSION_RE.test(cleaned) ? cleaned : fallback;
}

function deriveVersionedEvidenceKey(kid: string, rawSecret: string): string {
  return crypto
    .createHash("sha256")
    .update(`mika-server-evidence-v2:${kid}:${rawSecret}`, "utf8")
    .digest("hex");
}

function deriveLegacyEvidenceKey(rawSecret: string): string {
  return crypto
    .createHash("sha256")
    .update(`mika-server-evidence-v1:${rawSecret}`, "utf8")
    .digest("hex");
}

function parsePreviousEvidenceKeys(): EvidenceKeyEntry[] {
  const entries: EvidenceKeyEntry[] = [];
  const rawList = (process.env.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS ?? "").trim();
  if (rawList) {
    if (rawList.startsWith("{")) {
      try {
        const parsed = JSON.parse(rawList) as Record<string, unknown>;
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "string" && v.trim().length >= MIN_PRODUCTION_SECRET_LENGTH) {
            const kid = sanitizeKeyVersion(k, "prev");
            entries.push({
              kid,
              derivedKey: deriveVersionedEvidenceKey(kid, v.trim()),
              legacyDerivedKey: deriveLegacyEvidenceKey(v.trim()),
              verifyOnly: true,
            });
          }
        }
      } catch {
        // Malformed previous-secrets JSON fails closed without crashing verification
      }
    } else {
      for (const pair of rawList.split(",")) {
        const trimmed = pair.trim();
        if (!trimmed) continue;
        const sepIdx = trimmed.indexOf(":");
        if (sepIdx <= 0) continue;
        const kid = sanitizeKeyVersion(trimmed.slice(0, sepIdx), "");
        const secret = trimmed.slice(sepIdx + 1).trim();
        if (kid && secret.length >= MIN_PRODUCTION_SECRET_LENGTH) {
          entries.push({
            kid,
            derivedKey: deriveVersionedEvidenceKey(kid, secret),
            legacyDerivedKey: deriveLegacyEvidenceKey(secret),
            verifyOnly: true,
          });
        }
      }
    }
  }

  const singlePrev = (process.env.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRET ?? "").trim();
  if (singlePrev.length >= MIN_PRODUCTION_SECRET_LENGTH) {
    const kid = sanitizeKeyVersion(
      process.env.DIAGNOSTIC_EVIDENCE_PREVIOUS_KEY_VERSION,
      "v0"
    );
    if (!entries.some((e) => e.kid === kid)) {
      entries.push({
        kid,
        derivedKey: deriveVersionedEvidenceKey(kid, singlePrev),
        legacyDerivedKey: deriveLegacyEvidenceKey(singlePrev),
        verifyOnly: true,
      });
    }
  }

  return entries;
}

/**
 * Resolves the dedicated diagnostic-evidence HMAC keyring (AUDIT-01).
 *
 * Security Invariants:
 * 1. Dedicated secret ONLY: `DIAGNOSTIC_EVIDENCE_SECRET` (active signing) and
 *    optional verify-only `DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS` /
 *    `DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRET`.
 * 2. NEVER falls back to `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or
 *    `DEMO_SESSION_SECRET`.
 * 3. Fail-closed in production (`NODE_ENV === "production"`): if
 *    `DIAGNOSTIC_EVIDENCE_SECRET` is missing or shorter than 16 characters,
 *    active signing returns `null` (and verification only succeeds if an
 *    explicit previous key matches; with no keys configured, verification fails closed).
 */
function getEvidenceKeyring(): {
  active: EvidenceKeyEntry | null;
  all: EvidenceKeyEntry[];
} {
  const isProd = process.env.NODE_ENV === "production";
  const rawActive = (process.env.DIAGNOSTIC_EVIDENCE_SECRET ?? "").trim();
  const activeKid = sanitizeKeyVersion(
    process.env.DIAGNOSTIC_EVIDENCE_KEY_VERSION,
    "v1"
  );
  const previous = parsePreviousEvidenceKeys();

  let active: EvidenceKeyEntry | null = null;
  if (rawActive.length >= MIN_PRODUCTION_SECRET_LENGTH) {
    active = {
      kid: activeKid,
      derivedKey: deriveVersionedEvidenceKey(activeKid, rawActive),
      legacyDerivedKey: deriveLegacyEvidenceKey(rawActive),
      verifyOnly: false,
    };
  } else if (!isProd && rawActive.length === 0) {
    if (!globalForEvidenceKey.__mikaServerEvidenceEphemeralKey) {
      globalForEvidenceKey.__mikaServerEvidenceEphemeralKey = crypto
        .randomBytes(32)
        .toString("hex");
    }
    const eph = globalForEvidenceKey.__mikaServerEvidenceEphemeralKey;
    active = {
      kid: activeKid,
      derivedKey: deriveVersionedEvidenceKey(activeKid, eph),
      legacyDerivedKey: deriveLegacyEvidenceKey(eph),
      verifyOnly: false,
    };
  }

  const all: EvidenceKeyEntry[] = [];
  if (active) all.push(active);
  for (const prev of previous) {
    if (!active || prev.kid !== active.kid) {
      all.push(prev);
    }
  }
  return { active, all };
}

/**
 * Returns non-secret status metadata for operational checks and health diagnostics.
 * Never exposes any secret bytes or hash prefixes.
 */
export function getEvidenceKeyringStatus(): {
  activeSigningReady: boolean;
  activeKeyVersion: string | null;
  verifyOnlyKeyVersions: string[];
  productionFailClosed: boolean;
} {
  const { active, all } = getEvidenceKeyring();
  return {
    activeSigningReady: Boolean(active),
    activeKeyVersion: active?.kid ?? null,
    verifyOnlyKeyVersions: all.filter((k) => k.verifyOnly).map((k) => k.kid),
    productionFailClosed: process.env.NODE_ENV === "production" && !active,
  };
}

function getConsumedAssessmentTokenStore(): Map<string, number> {
  if (!globalForEvidenceKey.__mikaConsumedAssessmentTokens) {
    globalForEvidenceKey.__mikaConsumedAssessmentTokens = new Map<string, number>();
  }
  return globalForEvidenceKey.__mikaConsumedAssessmentTokens;
}

function pruneConsumedAssessmentTokens(store: Map<string, number>, nowMs: number): void {
  for (const [tokenId, expMs] of store.entries()) {
    if (expMs < nowMs) {
      store.delete(tokenId);
    }
  }
  while (store.size >= MAX_CONSUMED_TOKENS_IN_MEMORY) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

export function clearConsumedAssessmentTokensForTests(): void {
  globalForEvidenceKey.__mikaConsumedAssessmentTokens?.clear();
}

export function deriveServerAssessmentClientEventId(params: {
  studentId: string;
  tokenId?: string | null;
  conceptKey?: string;
  eventType?: "mistake_recorded" | "mistake_resolved" | "quiz_attempt";
  outcomeKind?: ServerAssessmentOutcomeKind;
  itemId?: string;
  questionHash?: string;
}): string {
  const normalizedTokenId = (params.tokenId ?? "").trim();
  const material = normalizedTokenId
    ? canonicalStringify({
        v: 1,
        kind: "token-bound-assessment",
        studentId: params.studentId,
        tokenId: normalizedTokenId,
      })
    : canonicalStringify({
        v: 1,
        kind: "item-bound-assessment",
        studentId: params.studentId,
        conceptKey: params.conceptKey ?? "",
        eventType: params.eventType ?? "",
        outcomeKind: params.outcomeKind ?? "",
        itemId: params.itemId ?? "",
        questionHash: params.questionHash ?? "",
      });

  return `srv-assess-${crypto
    .createHash("sha256")
    .update(material, "utf8")
    .digest("hex")
    .slice(0, 32)}`;
}

export function deriveServerStrategyClientEventId(params: {
  studentId: string;
  tokenId?: string | null;
  conceptKey?: string;
  occurredAt?: string;
  outcome?: ServerVerifiedOutcomeMetadata;
}): string {
  const normalizedTokenId = (params.tokenId ?? "").trim();
  const material = normalizedTokenId
    ? canonicalStringify({
        v: 1,
        kind: "token-bound-strategy",
        studentId: params.studentId,
        tokenId: normalizedTokenId,
      })
    : canonicalStringify({
        v: 1,
        kind: "outcome-bound-strategy",
        studentId: params.studentId,
        conceptKey: params.conceptKey ?? "",
        occurredAt: params.occurredAt ?? "",
        outcome: params.outcome ?? null,
      });

  return `srv-strat-${crypto
    .createHash("sha256")
    .update(material, "utf8")
    .digest("hex")
    .slice(0, 32)}`;
}

function timingSafeEqualsUtf8(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, "utf8");
  const b = Buffer.from(bStr, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function hmacSign(domain: string, canonicalPayload: string): string | null {
  const { active } = getEvidenceKeyring();
  if (!active) return null;
  const mac = crypto
    .createHmac("sha256", active.derivedKey)
    .update(`${domain}:${active.kid}:${canonicalPayload}`, "utf8")
    .digest("base64url");
  return `${active.kid}:${mac}`;
}

function hmacVerify(
  domain: string,
  canonicalPayload: string,
  signature: string
): boolean {
  if (!signature || typeof signature !== "string") return false;
  const { all } = getEvidenceKeyring();
  if (all.length === 0) return false;

  const colonIdx = signature.indexOf(":");
  if (colonIdx > 0) {
    const kid = signature.slice(0, colonIdx);
    const mac = signature.slice(colonIdx + 1);
    if (!kid || !mac || !KEY_VERSION_RE.test(kid)) return false;
    const entry = all.find((k) => k.kid === kid);
    if (!entry) return false;
    const expected = crypto
      .createHmac("sha256", entry.derivedKey)
      .update(`${domain}:${entry.kid}:${canonicalPayload}`, "utf8")
      .digest("base64url");
    return timingSafeEqualsUtf8(mac, expected);
  }

  // Legacy pre-keyring signature support strictly against explicitly configured
  // keyring entries (NEVER falls back to unrelated secrets).
  for (const entry of all) {
    const legacyExpected = crypto
      .createHmac("sha256", entry.legacyDerivedKey)
      .update(`${domain}:${canonicalPayload}`, "utf8")
      .digest("base64url");
    if (timingSafeEqualsUtf8(signature, legacyExpected)) {
      return true;
    }
  }
  return false;
}

export function extractSignatureKeyVersion(
  signature: string | null | undefined
): string | null {
  if (!signature || typeof signature !== "string") return null;
  const idx = signature.indexOf(":");
  if (idx <= 0) return null;
  const kid = signature.slice(0, idx);
  return KEY_VERSION_RE.test(kid) ? kid : null;
}

export function normEvidenceSlug(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normCanonicalText(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function hashNormalizedText(value: string): string {
  return crypto
    .createHash("sha256")
    .update(normCanonicalText(value), "utf8")
    .digest("hex")
    .slice(0, 32);
}

// =============================================================================
// 1. CLIENT TELEMETRY SANITIZATION (POST /api/learning/events BOUNDARY)
// =============================================================================

const RESERVED_SERVER_METADATA_KEYS = new Set<string>([
  "evidenceorigin",
  "evidence_origin",
  "evidencesource",
  "evidence_source",
  "serverevidence",
  "server_evidence",
  "serverattestation",
  "server_attestation",
  "serververified",
  "server_verified",
  "verifiedoutcome",
  "verified_outcome",
  "verifiedrecovery",
  "verified_recovery",
  "assessmenttoken",
  "assessment_token",
  "assessmentevidence",
  "assessment_evidence",
  "diagnosticoutcome",
  "diagnostic_outcome",
  "strategyoutcome",
  "strategy_outcome",
  "strategyenvelope",
  "strategy_envelope",
  "memorycontrol",
  "memory_control",
  "keyversion",
  "key_version",
]);

function stripReservedRecursively(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripReservedRecursively(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (RESERVED_SERVER_METADATA_KEYS.has(k.toLowerCase())) {
        continue;
      }
      out[k] = stripReservedRecursively(v, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Sanitizes client-submitted metadata on `POST /api/learning/events`:
 * recursively removes all reserved server-evidence / attestation keys and
 * unconditionally marks the event as `evidenceOrigin: "client_telemetry"`.
 */
export function sanitizeClientEventMetadata(
  rawMetadata: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  const cleaned =
    rawMetadata && typeof rawMetadata === "object"
      ? (stripReservedRecursively(rawMetadata) as Record<string, unknown>)
      : {};
  return {
    ...cleaned,
    evidenceOrigin: "client_telemetry",
  };
}

// =============================================================================
// 2. SERVER-ISSUED ASSESSMENT CHALLENGE TOKENS (QUESTION + EXPECTED ANSWER PROOF)
// =============================================================================

const assessmentTokenPayloadSchema = z.object({
  v: z.literal(1),
  tokenId: z.string().min(16).max(64),
  studentId: z.string().min(1).max(128),
  classNumber: z.number().int().min(1).max(12),
  subjectSlug: z.string().min(1).max(120),
  chapterSlug: z.string().min(1).max(160),
  topicSlug: z.string().min(1).max(160),
  itemId: z.string().min(1).max(120),
  questionHash: z.string().min(16).max(64),
  expectedAnswerHash: z.string().min(16).max(64),
  iat: z.number().int(),
  exp: z.number().int(),
});

export type VerifiedAssessmentTokenPayload = z.infer<
  typeof assessmentTokenPayloadSchema
>;

/**
 * Issues a cryptographically signed single-use assessment challenge token bound
 * to a unique server nonce (`tokenId`), authenticated student, curriculum
 * context, and server-authored question & expected answer hashes. NEVER issue
 * for unauthenticated/demo sessions.
 */
export function issueServerAssessmentToken(params: {
  studentId: string;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  question: string;
  expectedAnswer: string;
  itemId?: string;
  ttlMs?: number;
  nowMs?: number;
}): string | null {
  if (!params.studentId || !params.question.trim() || !params.expectedAnswer.trim()) {
    return null;
  }
  const now = params.nowMs ?? Date.now();
  const payload: VerifiedAssessmentTokenPayload = {
    v: 1,
    tokenId: crypto.randomBytes(16).toString("hex"),
    studentId: params.studentId,
    classNumber: Math.max(1, Math.min(12, Math.round(params.classNumber))),
    subjectSlug: normEvidenceSlug(params.subjectSlug) || "general",
    chapterSlug: normEvidenceSlug(params.chapterSlug) || "chapter",
    topicSlug: normEvidenceSlug(params.topicSlug) || "topic",
    itemId:
      (params.itemId ?? "").trim().slice(0, 120) ||
      `q-${hashNormalizedText(params.question).slice(0, 12)}`,
    questionHash: hashNormalizedText(params.question),
    expectedAnswerHash: hashNormalizedText(params.expectedAnswer),
    iat: now,
    exp: now + Math.max(60_000, params.ttlMs ?? ASSESSMENT_TOKEN_TTL_MS),
  };

  const canonical = canonicalStringify(payload);
  const sig = hmacSign("assessment-token-v1", canonical);
  if (!sig) return null;
  const encoded = Buffer.from(canonical, "utf8").toString("base64url");
  return `${encoded}.${sig}`;
}

/**
 * Verifies that an assessment submission matches a genuine, non-expired,
 * unconsumed server-issued single-use challenge token for THIS exact
 * authenticated student, topic, question, and expected answer.
 *
 * Consumes `payload.tokenId` on valid verification so a second submission of
 * the same token is immediately rejected (`null`). Invalid or wrong-student
 * attempts never consume a legitimate token.
 */
export function verifyServerAssessmentToken(params: {
  token: string | null | undefined;
  studentId: string;
  classNumber: number;
  subjectSlug?: string;
  chapterSlug?: string;
  topicSlug?: string;
  question: string;
  expectedAnswer: string;
  nowMs?: number;
  consume?: boolean;
}): VerifiedAssessmentTokenPayload | null {
  const token = (params.token ?? "").trim();
  if (!token || !params.studentId) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  let decodedJson: string;
  let parsedRaw: unknown;
  try {
    decodedJson = Buffer.from(encoded, "base64url").toString("utf8");
    parsedRaw = JSON.parse(decodedJson);
  } catch {
    return null;
  }

  const parsed = assessmentTokenPayloadSchema.safeParse(parsedRaw);
  if (!parsed.success) return null;

  const payload = parsed.data;
  const canonical = canonicalStringify(payload);
  if (!hmacVerify("assessment-token-v1", canonical, sig)) {
    return null;
  }

  const now = params.nowMs ?? Date.now();
  if (now > payload.exp) return null;

  // Bind strictly to authenticated student
  if (payload.studentId !== params.studentId) return null;

  // Bind strictly to validated curriculum context
  if (payload.classNumber !== Math.max(1, Math.min(12, Math.round(params.classNumber)))) {
    return null;
  }
  const reqSubj = normEvidenceSlug(params.subjectSlug);
  const reqChap = normEvidenceSlug(params.chapterSlug);
  const reqTopic = normEvidenceSlug(params.topicSlug);
  if (reqSubj && payload.subjectSlug !== reqSubj) return null;
  if (reqChap && payload.chapterSlug !== reqChap) return null;
  if (reqTopic && payload.topicSlug !== reqTopic) return null;

  // Bind strictly to the exact question and expected answer issued by server
  if (payload.questionHash !== hashNormalizedText(params.question)) return null;
  if (payload.expectedAnswerHash !== hashNormalizedText(params.expectedAnswer)) {
    return null;
  }

  // Enforce single-use token consumption (process-local guard; backed by DB unique
  // `(student_id, client_event_id)` derived from `payload.tokenId` across instances).
  const consumedStore = getConsumedAssessmentTokenStore();
  if (consumedStore.has(payload.tokenId)) {
    return null;
  }

  if (params.consume !== false) {
    if (consumedStore.size >= MAX_CONSUMED_TOKENS_IN_MEMORY) {
      pruneConsumedAssessmentTokens(consumedStore, now);
    }
    consumedStore.set(payload.tokenId, payload.exp);
  }

  return payload;
}

/**
 * Cryptographically verifies whether a token is authentic, unexpired, bound to
 * this student/curriculum/question/answer, AND was already consumed in this
 * process (allowing `PUT /api/quiz` to report idempotent network retries
 * cleanly without weakening `verifyServerAssessmentToken` replay rejection).
 */
export function isServerAssessmentTokenAlreadyConsumed(params: {
  token: string | null | undefined;
  studentId: string;
  classNumber: number;
  subjectSlug?: string;
  chapterSlug?: string;
  topicSlug?: string;
  question: string;
  expectedAnswer: string;
  nowMs?: number;
}): boolean {
  const token = (params.token ?? "").trim();
  if (!token || !params.studentId) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return false;
  }
  const parsed = assessmentTokenPayloadSchema.safeParse(parsedRaw);
  if (!parsed.success) return false;
  const payload = parsed.data;
  if (!hmacVerify("assessment-token-v1", canonicalStringify(payload), sig)) {
    return false;
  }
  const now = params.nowMs ?? Date.now();
  if (now > payload.exp) return false;
  if (payload.studentId !== params.studentId) return false;
  if (payload.classNumber !== Math.max(1, Math.min(12, Math.round(params.classNumber)))) {
    return false;
  }
  const reqSubj = normEvidenceSlug(params.subjectSlug);
  const reqChap = normEvidenceSlug(params.chapterSlug);
  const reqTopic = normEvidenceSlug(params.topicSlug);
  if (reqSubj && payload.subjectSlug !== reqSubj) return false;
  if (reqChap && payload.chapterSlug !== reqChap) return false;
  if (reqTopic && payload.topicSlug !== reqTopic) return false;
  if (payload.questionHash !== hashNormalizedText(params.question)) return false;
  if (payload.expectedAnswerHash !== hashNormalizedText(params.expectedAnswer)) {
    return false;
  }
  return getConsumedAssessmentTokenStore().has(payload.tokenId);
}

// =============================================================================
// 3. SERVER-VERIFIED ASSESSMENT EVIDENCE ROW SIGNING & VERIFICATION
// =============================================================================

export const serverAssessmentOutcomeKindSchema = z.enum([
  "verified_assessment_miss",
  "verified_mistake_resolved",
  "verified_assessment_correct",
]);

export type ServerAssessmentOutcomeKind = z.infer<
  typeof serverAssessmentOutcomeKindSchema
>;

export const serverAssessmentEvidencePayloadSchema = z.object({
  v: z.literal(1),
  clientEventId: z.string().min(10).max(120),
  tokenId: z.string().min(16).max(64).optional(),
  outcomeKind: serverAssessmentOutcomeKindSchema,
  studentId: z.string().min(1).max(128),
  conceptKey: z.string().min(3).max(300),
  classNumber: z.number().int().min(1).max(12),
  subjectSlug: z.string().min(1).max(120),
  chapterSlug: z.string().min(1).max(160),
  topicSlug: z.string().min(1).max(160),
  eventType: z.enum(["mistake_recorded", "mistake_resolved", "quiz_attempt"]),
  questionHash: z.string().min(16).max(64),
  itemId: z.string().min(1).max(120),
  isCorrect: z.boolean(),
  misconceptionState: misconceptionStateSchema,
  score: z.number().int().min(0).max(1),
  totalQuestions: z.literal(1),
  accuracyPct: z.number().int().min(0).max(100),
  hadHighConfidenceMiss: z.boolean(),
  occurredAt: z.string().min(10).max(64),
});

export type ServerAssessmentEvidencePayload = z.infer<
  typeof serverAssessmentEvidencePayloadSchema
>;

export interface SignedServerAssessmentRow {
  student_id: string;
  client_event_id: string;
  concept_key: string;
  class_number: number;
  subject_slug: string;
  chapter_slug: string;
  topic_slug: string;
  event_type: "mistake_recorded" | "mistake_resolved" | "quiz_attempt";
  score: number;
  total_questions: number;
  accuracy_pct: number;
  had_high_confidence_miss: boolean;
  duration_seconds: null;
  metadata: {
    evidenceOrigin: "server_verified";
    serverEvidence: ServerAssessmentEvidencePayload;
    serverAttestation: string;
  };
  occurred_at: string;
}

/**
 * Builds a cryptographically signed, idempotent `student_learning_events` row
 * representing a genuine server-verified assessment outcome.
 */
export function buildSignedServerAssessmentRow(params: {
  studentId: string;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  question: string;
  expectedAnswer: string;
  studentAnswer: string;
  studentReasoning?: string;
  itemId?: string;
  tokenId?: string;
  /** Accepted for backward caller compatibility only; NEVER used to derive client_event_id. */
  attemptId?: string;
  isCorrect: boolean;
  misconceptionState: MisconceptionState;
  hadHighConfidenceMiss: boolean;
  hadPriorUnresolvedMiss?: boolean;
  occurredAt?: string;
}): SignedServerAssessmentRow | null {
  const sSlug = normEvidenceSlug(params.subjectSlug) || "general";
  const cSlug = normEvidenceSlug(params.chapterSlug) || "chapter";
  const tSlug = normEvidenceSlug(params.topicSlug) || "topic";
  const safeClass = Math.max(1, Math.min(12, Math.round(params.classNumber)));
  const conceptKey = `${safeClass}:${sSlug}:${cSlug}:${tSlug}`;

  // Determine authoritative outcome kind:
  // - Incorrect answer -> verified_assessment_miss (mistake_recorded)
  // - Correct + demonstrated_understanding -> verified_mistake_resolved (if resolving prior miss) or verified_assessment_correct
  // - Correct WITHOUT demonstrated_understanding (e.g. generic vocab W5-05) -> NOT eligible to resolve mistakes or record 100% verified mastery!
  let outcomeKind: ServerAssessmentOutcomeKind;
  let eventType: "mistake_recorded" | "mistake_resolved" | "quiz_attempt";
  let score: 0 | 1;
  let accuracyPct: number;

  if (!params.isCorrect) {
    outcomeKind = "verified_assessment_miss";
    eventType = "mistake_recorded";
    score = 0;
    accuracyPct = 0;
  } else if (params.misconceptionState === "demonstrated_understanding") {
    outcomeKind = params.hadPriorUnresolvedMiss
      ? "verified_mistake_resolved"
      : "verified_assessment_correct";
    eventType = params.hadPriorUnresolvedMiss
      ? "mistake_resolved"
      : "quiz_attempt";
    score = 1;
    accuracyPct = 100;
  } else {
    // Unverified correct guess / generic vocab: do not record as verified resolution or miss
    return null;
  }

  const questionHash = hashNormalizedText(
    `${params.question}::${params.expectedAnswer}`
  );
  const itemId =
    (params.itemId ?? "").trim().slice(0, 120) ||
    `item-${questionHash.slice(0, 12)}`;
  const occurredAt = params.occurredAt ?? new Date().toISOString();
  const normalizedTokenId = (params.tokenId ?? "").trim() || undefined;

  // Deterministic server-controlled idempotency key:
  // - Bound to server-issued `tokenId` (when present) OR canonical server item/outcome.
  // - Client-controlled `attemptId`, `studentAnswer`, and `studentReasoning` are NEVER
  //   allowed to mint a second trusted `client_event_id` for the same token/item.
  const clientEventId = deriveServerAssessmentClientEventId({
    studentId: params.studentId,
    tokenId: normalizedTokenId,
    conceptKey,
    eventType,
    outcomeKind,
    itemId,
    questionHash,
  });

  const serverEvidence: ServerAssessmentEvidencePayload =
    serverAssessmentEvidencePayloadSchema.parse({
      v: 1,
      clientEventId,
      ...(normalizedTokenId ? { tokenId: normalizedTokenId } : {}),
      outcomeKind,
      studentId: params.studentId,
      conceptKey,
      classNumber: safeClass,
      subjectSlug: sSlug,
      chapterSlug: cSlug,
      topicSlug: tSlug,
      eventType,
      questionHash,
      itemId,
      isCorrect: params.isCorrect,
      misconceptionState: params.misconceptionState,
      score,
      totalQuestions: 1,
      accuracyPct,
      hadHighConfidenceMiss: !params.isCorrect && Boolean(params.hadHighConfidenceMiss),
      occurredAt,
    });

  const attestation = hmacSign(
    "server-assessment-v1",
    canonicalStringify(serverEvidence)
  );
  if (!attestation) return null;

  return {
    student_id: params.studentId,
    client_event_id: clientEventId,
    concept_key: conceptKey,
    class_number: safeClass,
    subject_slug: sSlug,
    chapter_slug: cSlug,
    topic_slug: tSlug,
    event_type: eventType,
    score,
    total_questions: 1,
    accuracy_pct: accuracyPct,
    had_high_confidence_miss: serverEvidence.hadHighConfidenceMiss,
    duration_seconds: null,
    metadata: {
      evidenceOrigin: "server_verified",
      serverEvidence,
      serverAttestation: attestation,
    },
    occurred_at: occurredAt,
  };
}

export interface VerifiableEventRowLike {
  student_id?: string | null;
  client_event_id?: string | null;
  event_type?: string | null;
  concept_key?: string | null;
  class_number?: number | null;
  subject_slug?: string | null;
  chapter_slug?: string | null;
  topic_slug?: string | null;
  score?: number | null;
  total_questions?: number | null;
  accuracy_pct?: number | null;
  had_high_confidence_miss?: boolean | null;
  occurred_at?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Cryptographically verifies that a database row from `student_learning_events`
 * is a genuine, untampered, server-verified assessment outcome belonging to
 * `expectedStudentId`. Strictly binds ALL persisted DB columns — including
 * non-null `client_event_id` — to the HMAC-SHA256 `serverEvidence` payload so
 * a copied signature can never authenticate a new event ID, NULL event ID, or
 * mutated curriculum/score column.
 */
export function verifyServerAssessmentRow(
  row: VerifiableEventRowLike,
  expectedStudentId: string
): ServerAssessmentEvidencePayload | null {
  if (!expectedStudentId || !row || typeof row !== "object") return null;
  const meta = row.metadata;
  if (!meta || typeof meta !== "object") return null;

  if (meta.evidenceOrigin !== "server_verified") return null;
  const rawEvidence = meta.serverEvidence;
  const attestation = meta.serverAttestation;
  if (!rawEvidence || typeof attestation !== "string") return null;

  const parsed = serverAssessmentEvidencePayloadSchema.safeParse(rawEvidence);
  if (!parsed.success) return null;
  const ev = parsed.data;

  // Strictly require & bind EVERY persisted database column (reject NULL/missing/mutated)
  if (ev.studentId !== expectedStudentId) return null;
  if (typeof row.student_id !== "string" || row.student_id !== expectedStudentId) {
    return null;
  }
  if (
    typeof row.client_event_id !== "string" ||
    row.client_event_id.trim().length === 0 ||
    row.client_event_id !== ev.clientEventId
  ) {
    return null;
  }
  if (typeof row.event_type !== "string" || row.event_type !== ev.eventType) {
    return null;
  }
  if (
    typeof row.concept_key !== "string" ||
    row.concept_key.toLowerCase() !== ev.conceptKey.toLowerCase()
  ) {
    return null;
  }
  if (typeof row.class_number !== "number" || row.class_number !== ev.classNumber) {
    return null;
  }
  if (
    typeof row.subject_slug !== "string" ||
    normEvidenceSlug(row.subject_slug) !== ev.subjectSlug
  ) {
    return null;
  }
  if (
    typeof row.chapter_slug !== "string" ||
    normEvidenceSlug(row.chapter_slug) !== ev.chapterSlug
  ) {
    return null;
  }
  if (
    typeof row.topic_slug !== "string" ||
    normEvidenceSlug(row.topic_slug) !== ev.topicSlug
  ) {
    return null;
  }
  if (typeof row.score !== "number" || row.score !== ev.score) return null;
  if (
    typeof row.total_questions !== "number" ||
    row.total_questions !== ev.totalQuestions
  ) {
    return null;
  }
  if (typeof row.accuracy_pct !== "number" || row.accuracy_pct !== ev.accuracyPct) {
    return null;
  }
  if (
    typeof row.had_high_confidence_miss !== "boolean" ||
    row.had_high_confidence_miss !== ev.hadHighConfidenceMiss
  ) {
    return null;
  }
  if (typeof row.occurred_at !== "string") return null;
  const rowMs = Date.parse(row.occurred_at);
  const evMs = Date.parse(ev.occurredAt);
  if (!Number.isFinite(rowMs) || !Number.isFinite(evMs) || Math.abs(rowMs - evMs) > 2000) {
    return null;
  }
  if (rowMs > Date.now() + MAX_FUTURE_TIMESTAMP_SKEW_MS) {
    return null;
  }

  // Constant-time HMAC-SHA256 verification
  if (!hmacVerify("server-assessment-v1", canonicalStringify(ev), attestation)) {
    return null;
  }

  return ev;
}

// =============================================================================
// 4. SERVER-VERIFIED STRATEGY EFFECTIVENESS SIGNING & VERIFICATION (WAVE 5.2)
// =============================================================================

const signedStrategyEnvelopeSchema = z.object({
  v: z.literal(1),
  clientEventId: z.string().min(10).max(120),
  tokenId: z.string().min(16).max(64).optional(),
  studentId: z.string().min(1).max(128),
  conceptKey: z.string().min(3).max(300),
  classNumber: z.number().int().min(1).max(12),
  subjectSlug: z.string().min(1).max(120),
  chapterSlug: z.string().min(1).max(160),
  topicSlug: z.string().min(1).max(160),
  eventType: z.literal("strategy_feedback"),
  hadHighConfidenceMiss: z.boolean(),
  occurredAt: z.string().min(10).max(64),
  outcome: serverVerifiedOutcomeMetadataSchema,
});

export type VerifiedStrategyEnvelope = z.infer<typeof signedStrategyEnvelopeSchema>;

export interface SignedServerStrategyOutcomeRow {
  student_id: string;
  client_event_id: string;
  concept_key: string;
  class_number: number;
  subject_slug: string;
  chapter_slug: string;
  topic_slug: string;
  event_type: "strategy_feedback";
  score: null;
  total_questions: null;
  accuracy_pct: null;
  had_high_confidence_miss: boolean;
  duration_seconds: null;
  metadata: ServerVerifiedOutcomeMetadata & {
    evidenceOrigin: "server_verified";
    strategyEnvelope: VerifiedStrategyEnvelope;
    serverAttestation: string;
  };
  occurred_at: string;
}

export function buildSignedServerStrategyOutcomeRow(params: {
  studentId: string;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  outcome: ServerVerifiedOutcomeMetadata;
  tokenId?: string;
  occurredAt?: string;
}): SignedServerStrategyOutcomeRow | null {
  const sSlug = normEvidenceSlug(params.subjectSlug) || "general";
  const cSlug = normEvidenceSlug(params.chapterSlug) || "chapter";
  const tSlug = normEvidenceSlug(params.topicSlug) || "topic";
  const safeClass = Math.max(1, Math.min(12, Math.round(params.classNumber)));
  const conceptKey = `${safeClass}:${sSlug}:${cSlug}:${tSlug}`;
  const occurredAt = params.occurredAt ?? new Date().toISOString();
  const normalizedTokenId = (params.tokenId ?? "").trim() || undefined;
  const clientEventId = deriveServerStrategyClientEventId({
    studentId: params.studentId,
    tokenId: normalizedTokenId,
    conceptKey,
    occurredAt,
    outcome: params.outcome,
  });

  const envelope = signedStrategyEnvelopeSchema.parse({
    v: 1,
    clientEventId,
    ...(normalizedTokenId ? { tokenId: normalizedTokenId } : {}),
    studentId: params.studentId,
    conceptKey,
    classNumber: safeClass,
    subjectSlug: sSlug,
    chapterSlug: cSlug,
    topicSlug: tSlug,
    eventType: "strategy_feedback",
    hadHighConfidenceMiss: params.outcome.repeatedMisconception,
    occurredAt,
    outcome: params.outcome,
  });

  const attestation = hmacSign(
    "server-strategy-v1",
    canonicalStringify(envelope)
  );
  if (!attestation) return null;

  return {
    student_id: params.studentId,
    client_event_id: clientEventId,
    concept_key: conceptKey,
    class_number: safeClass,
    subject_slug: sSlug,
    chapter_slug: cSlug,
    topic_slug: tSlug,
    event_type: "strategy_feedback",
    score: null,
    total_questions: null,
    accuracy_pct: null,
    had_high_confidence_miss: envelope.hadHighConfidenceMiss,
    duration_seconds: null,
    metadata: {
      ...params.outcome,
      evidenceOrigin: "server_verified",
      strategyEnvelope: envelope,
      serverAttestation: attestation,
    },
    occurred_at: occurredAt,
  };
}

/**
 * Cryptographically verifies a server-signed `strategy_feedback` outcome row
 * and returns the full verified envelope (including `clientEventId` & optional
 * `tokenId` for deduplication). Strictly cross-checks ALL persisted columns:
 * `student_id`, `client_event_id`, `event_type`, `class_number`, `subject_slug`,
 * `chapter_slug`, `topic_slug`, `concept_key`, `had_high_confidence_miss`, and
 * `occurred_at`.
 */
export function verifyServerStrategyEnvelope(
  row: VerifiableEventRowLike,
  expectedStudentId?: string
): VerifiedStrategyEnvelope | null {
  if (!row || typeof row !== "object") return null;
  if (row.event_type !== "strategy_feedback") return null;

  const meta = row.metadata;
  if (!meta || typeof meta !== "object") return null;
  if (meta.evidenceOrigin !== "server_verified") return null;

  const rawEnvelope = meta.strategyEnvelope;
  const attestation = meta.serverAttestation;
  if (!rawEnvelope || typeof attestation !== "string") return null;

  const parsed = signedStrategyEnvelopeSchema.safeParse(rawEnvelope);
  if (!parsed.success) return null;
  const env = parsed.data;

  if (expectedStudentId && env.studentId !== expectedStudentId) return null;
  if (typeof row.student_id !== "string" || row.student_id !== env.studentId) {
    return null;
  }
  if (
    typeof row.client_event_id !== "string" ||
    row.client_event_id.trim().length === 0 ||
    row.client_event_id !== env.clientEventId
  ) {
    return null;
  }
  if (typeof row.class_number !== "number" || row.class_number !== env.classNumber) {
    return null;
  }
  if (
    typeof row.subject_slug !== "string" ||
    normEvidenceSlug(row.subject_slug) !== env.subjectSlug
  ) {
    return null;
  }
  if (
    typeof row.chapter_slug !== "string" ||
    normEvidenceSlug(row.chapter_slug) !== env.chapterSlug
  ) {
    return null;
  }
  if (
    typeof row.topic_slug !== "string" ||
    normEvidenceSlug(row.topic_slug) !== env.topicSlug
  ) {
    return null;
  }
  if (
    typeof row.concept_key !== "string" ||
    row.concept_key.toLowerCase() !== env.conceptKey.toLowerCase()
  ) {
    return null;
  }
  if (
    typeof row.had_high_confidence_miss === "boolean" &&
    row.had_high_confidence_miss !== env.hadHighConfidenceMiss
  ) {
    return null;
  }
  if (typeof row.occurred_at !== "string") return null;
  const rowMs = Date.parse(row.occurred_at);
  const envMs = Date.parse(env.occurredAt);
  if (!Number.isFinite(rowMs) || !Number.isFinite(envMs) || Math.abs(rowMs - envMs) > 2000) {
    return null;
  }
  if (rowMs > Date.now() + MAX_FUTURE_TIMESTAMP_SKEW_MS) {
    return null;
  }

  if (!hmacVerify("server-strategy-v1", canonicalStringify(env), attestation)) {
    return null;
  }

  return env;
}

/**
 * Cryptographically verifies a server-signed `strategy_feedback` outcome row.
 * Rejects ALL client-submitted `strategy_feedback` rows, copied signatures with
 * changed `client_event_id` or `NULL`, and any mutated curriculum/timestamp column.
 */
export function verifyServerStrategyOutcomeRow(
  row: VerifiableEventRowLike,
  expectedStudentId?: string
): ServerVerifiedOutcomeMetadata | null {
  const env = verifyServerStrategyEnvelope(row, expectedStudentId);
  return env ? env.outcome : null;
}

// =============================================================================
// 5. SERVER-SIGNED STUDENT MEMORY CONTROL RECORDS (WAVE 5.6 AUDIT-05 LIFECYCLE)
// =============================================================================

export const memoryControlActionSchema = z.enum([
  "dismiss_preference",
  "restore_preference",
  "reset_preferences",
  "reset_all_memory",
]);

export type MemoryControlAction = z.infer<typeof memoryControlActionSchema>;

const signedMemoryControlPayloadSchema = z.object({
  v: z.literal(1),
  clientEventId: z.string().min(10).max(120),
  studentId: z.string().min(1).max(128),
  eventType: z.literal("strategy_feedback"),
  action: memoryControlActionSchema,
  preferenceKey: z.string().min(1).max(60).nullable(),
  occurredAt: z.string().min(10).max(64),
});

export type VerifiedMemoryControlPayload = z.infer<
  typeof signedMemoryControlPayloadSchema
>;

export interface SignedServerMemoryControlRow {
  student_id: string;
  client_event_id: string;
  concept_key: string;
  class_number: number;
  subject_slug: string;
  chapter_slug: string;
  topic_slug: string;
  event_type: "strategy_feedback";
  score: null;
  total_questions: null;
  accuracy_pct: null;
  had_high_confidence_miss: false;
  duration_seconds: null;
  metadata: {
    evidenceOrigin: "server_verified";
    memoryControl: VerifiedMemoryControlPayload;
    serverAttestation: string;
  };
  occurred_at: string;
}

export function buildSignedServerMemoryControlRow(params: {
  studentId: string;
  classNumber?: number;
  action: MemoryControlAction;
  preferenceKey?: string | null;
  occurredAt?: string;
}): SignedServerMemoryControlRow | null {
  if (!params.studentId) return null;
  const occurredAt = params.occurredAt ?? new Date().toISOString();
  const safeClass = Math.max(1, Math.min(12, Math.round(params.classNumber ?? 6)));
  const nonce = crypto.randomBytes(8).toString("hex");
  const clientEventId = `srv-mem-${crypto
    .createHash("sha256")
    .update(
      canonicalStringify({
        v: 1,
        studentId: params.studentId,
        action: params.action,
        preferenceKey: params.preferenceKey ?? null,
        occurredAt,
        nonce,
      }),
      "utf8"
    )
    .digest("hex")
    .slice(0, 32)}`;

  const payload = signedMemoryControlPayloadSchema.parse({
    v: 1,
    clientEventId,
    studentId: params.studentId,
    eventType: "strategy_feedback",
    action: params.action,
    preferenceKey: params.preferenceKey ?? null,
    occurredAt,
  });

  const attestation = hmacSign(
    "server-memory-control-v1",
    canonicalStringify(payload)
  );
  if (!attestation) return null;

  return {
    student_id: params.studentId,
    client_event_id: clientEventId,
    concept_key: `${safeClass}:memory:teacher-memory:control`,
    class_number: safeClass,
    subject_slug: "memory",
    chapter_slug: "teacher-memory",
    topic_slug: "control",
    event_type: "strategy_feedback",
    score: null,
    total_questions: null,
    accuracy_pct: null,
    had_high_confidence_miss: false,
    duration_seconds: null,
    metadata: {
      evidenceOrigin: "server_verified",
      memoryControl: payload,
      serverAttestation: attestation,
    },
    occurred_at: occurredAt,
  };
}

export function verifyServerMemoryControlRow(
  row: VerifiableEventRowLike,
  expectedStudentId: string
): VerifiedMemoryControlPayload | null {
  if (!expectedStudentId || !row || typeof row !== "object") return null;
  if (row.event_type !== "strategy_feedback") return null;
  const meta = row.metadata;
  if (!meta || typeof meta !== "object") return null;
  if (meta.evidenceOrigin !== "server_verified") return null;
  const rawControl = meta.memoryControl;
  const attestation = meta.serverAttestation;
  if (!rawControl || typeof attestation !== "string") return null;

  const parsed = signedMemoryControlPayloadSchema.safeParse(rawControl);
  if (!parsed.success) return null;
  const payload = parsed.data;

  if (payload.studentId !== expectedStudentId) return null;
  if (typeof row.student_id !== "string" || row.student_id !== expectedStudentId) {
    return null;
  }
  if (
    typeof row.client_event_id !== "string" ||
    !row.client_event_id.startsWith("srv-mem-") ||
    row.client_event_id !== payload.clientEventId
  ) {
    return null;
  }
  if (typeof row.occurred_at !== "string") return null;
  const rowMs = Date.parse(row.occurred_at);
  const pMs = Date.parse(payload.occurredAt);
  if (!Number.isFinite(rowMs) || !Number.isFinite(pMs) || Math.abs(rowMs - pMs) > 2000) {
    return null;
  }
  if (rowMs > Date.now() + MAX_FUTURE_TIMESTAMP_SKEW_MS) {
    return null;
  }

  if (
    !hmacVerify(
      "server-memory-control-v1",
      canonicalStringify(payload),
      attestation
    )
  ) {
    return null;
  }
  return payload;
}
