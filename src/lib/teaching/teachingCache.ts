import crypto from "node:crypto";
import type { TeachingDecision, TeachingEvidenceInput } from "./schemas";
import type {
  AdaptiveExplanationPlan,
  DialogueContextInput,
} from "./adaptiveExplanationSchemas";
import type { MisconceptionDiagnosisResult } from "./misconceptionSchemas";
import type { InteractiveDemoPlan } from "./interactiveTeachingSchemas";
import type { StudentUnderstandingReport } from "./verificationSchemas";
import type { TeacherMemorySnapshot } from "./teacherMemorySchemas";

/**
 * Strictly account-scoped server-side TTL cache for Teaching Intelligence / Ask Mika
 * responses (W5-01 & W5-04 hardened).
 *
 * Guarantees:
 * 1. Canonical serialization of EVERY input affecting `TeachingDecision` and generated
 *    responses (strategy history, failed/preferred strategies, mastery, accuracy,
 *    mistakes, confidence, explicit answer correctness/timesMissed, prerequisites,
 *    learning objective, active simulation, full lesson context, complete history).
 * 2. Cryptographic SHA-256 digest (256-bit) PLUS exact canonical payload verification
 *    on every cache lookup so even a forced hash collision cannot return stale data.
 * 3. Strictly account-scoped (`user:<uid>` or `demo:<ip>:<iat>:<topicKey>`) so one
 *    student's cached state can NEVER leak to another account or demo session.
 * 4. Diagnostic bypass helper (`shouldBypassTeachingCache`) ensures active diagnostic
 *    repairs, failed-strategy switches, and interactive misconception turns always
 *    execute fresh rather than replaying stale teaching responses.
 */

export interface TeachingCacheIdentity {
  key: string;
  canonicalPayload: string;
}

interface CachedTeachingEntry<T> {
  canonicalPayload: string;
  value: T;
  expiresAt: number;
}

export interface TeachingCacheKeyParams {
  accountScope: string;
  input: {
    className: string;
    classNumber?: number | null;
    boardSlug?: string | null;
    subject: string;
    subjectSlug?: string | null;
    chapter: string;
    chapterSlug?: string | null;
    topic: string;
    learningObjective?: string | null;
    language: string;
    question: string;
    requestedStrategy?: string | null;
    triedStrategies?: string[];
    failedStrategies?: string[];
    preferredStrategies?: string[];
    masteryState?: string | null;
    previousAttemptsCount?: number | null;
    recentAccuracyPct?: number | null;
    recentMistakesCount?: number | null;
    prerequisiteHints?: string[];
    activeSimulationId?: string | null;
    lessonContext?: {
      stepIndex?: number;
      stepTitle?: string;
      stepSpeech?: string;
      boardContent?: string;
      commonMistakes?: Array<{
        mistake: string;
        whyItIsWrong: string;
        correctApproach: string;
      }>;
    } | null;
    answerEvaluation?: {
      question: string;
      studentAnswer: string;
      correctAnswer: string;
      isCorrect?: boolean | null;
      studentReasoning?: string | null;
      confidence?: string | null;
      timesMissed?: number | null;
    } | null;
    dialogueContext?: DialogueContextInput | null;
    history?: Array<{ role: string; text: string }>;
  };
  decision: TeachingDecision;
  adaptivePlan?: AdaptiveExplanationPlan | null;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  interactiveDemoPlan?: InteractiveDemoPlan | null;
  verificationReport?: StudentUnderstandingReport | null;
  teacherMemorySnapshot?: TeacherMemorySnapshot | null;
}

const DEFAULT_TTL_MS = 10 * 60_000; // 10 minutes
const MAX_CACHE_ENTRIES = 200;

const globalForTeachingCache = globalThis as typeof globalThis & {
  __mikaWave5TeachingCache?: Map<string, CachedTeachingEntry<unknown>>;
  __mikaWave5TeachingCacheStats?: {
    hits: number;
    misses: number;
    collisionRejects: number;
    bypasses: number;
  };
};

const cacheStore =
  globalForTeachingCache.__mikaWave5TeachingCache ??
  new Map<string, CachedTeachingEntry<unknown>>();
if (!globalForTeachingCache.__mikaWave5TeachingCache) {
  globalForTeachingCache.__mikaWave5TeachingCache = cacheStore;
}

const cacheStats =
  globalForTeachingCache.__mikaWave5TeachingCacheStats ?? {
    hits: 0,
    misses: 0,
    collisionRejects: 0,
    bypasses: 0,
  };
if (!globalForTeachingCache.__mikaWave5TeachingCacheStats) {
  globalForTeachingCache.__mikaWave5TeachingCacheStats = cacheStats;
}

function normStr(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

/**
 * Deterministic canonical JSON stringifier with sorted object keys at every depth.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean" || typeof value === "number") {
    return JSON.stringify(value);
  }
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(",")}]`;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    return `{${keys
      .map((k) => `${JSON.stringify(k)}:${canonicalStringify(record[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(String(value));
}

function sha256Hex(payload: string): string {
  return crypto.createHash("sha256").update(payload, "utf8").digest("hex");
}

/**
 * Determines whether a teaching turn carries active student-specific diagnostic state
 * or failed-strategy adaptation that should bypass caching completely.
 *
 * Prefer a cache miss over ever returning a potentially stale teaching decision.
 */
export function shouldBypassTeachingCache(params: {
  answerEvaluation?: TeachingEvidenceInput["answerEvaluation"] | null;
  failedStrategies?: string[];
  decision: TeachingDecision;
  adaptivePlan?: AdaptiveExplanationPlan | null;
  dialogueContext?: DialogueContextInput | null;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  verificationReport?: StudentUnderstandingReport | null;
}): boolean {
  if (params.answerEvaluation) {
    return true;
  }
  if (params.misconceptionDiagnosis?.hasActiveMisconception) {
    return true;
  }
  if (
    params.verificationReport?.masteryAudit.duplicateQuestionBlocked ||
    params.verificationReport?.masteryAudit.recallOnlyBlocked
  ) {
    return true;
  }
  if (params.failedStrategies && params.failedStrategies.length > 0) {
    return true;
  }
  if (
    params.decision.misconceptionState === "confirmed_misconception" ||
    params.decision.misconceptionState === "likely_misconception" ||
    params.decision.misconceptionState === "possible_careless_error"
  ) {
    return true;
  }
  if (
    params.decision.requiresDiagnosticQuestion ||
    params.decision.requiresPrerequisiteRevision
  ) {
    return true;
  }
  if (params.dialogueContext?.hintRequested) {
    return true;
  }
  if (params.adaptivePlan) {
    const stage = params.adaptivePlan.dialoguePlan.currentStage;
    if (
      stage === "switch_strategy_on_stall" ||
      stage === "provide_targeted_hint" ||
      stage === "invite_student_reasoning" ||
      stage === "analyze_with_trusted_evidence"
    ) {
      return true;
    }
    if (
      params.adaptivePlan.strategySelection.modalityChanged ||
      params.adaptivePlan.continuity.languageSwitchedMidExplanation
    ) {
      return true;
    }
  }
  return false;
}

export function recordTeachingCacheBypass(): void {
  cacheStats.bypasses += 1;
}

/**
 * Builds a complete, collision-resistant canonical cache identity (SHA-256 key +
 * exact canonical payload string for verification on hit).
 *
 * Every decision-relevant field is represented explicitly — including `isCorrect`,
 * `timesMissed`, `masteryState`, `failedStrategies`, `preferredStrategies`,
 * `prerequisiteHints`, `learningObjective`, `activeSimulationId`, full lessonContext,
 * complete conversation history (no prefix truncation), and the full TeachingDecision.
 */
export function buildTeachingCacheIdentity(
  params: TeachingCacheKeyParams
): TeachingCacheIdentity {
  const safeScope = params.accountScope.trim();
  if (!safeScope) {
    throw new Error("Teaching cache identity requires a non-empty accountScope.");
  }

  const i = params.input;
  const evalObj = i.answerEvaluation
    ? {
        question: normStr(i.answerEvaluation.question),
        studentAnswer: normStr(i.answerEvaluation.studentAnswer),
        correctAnswer: normStr(i.answerEvaluation.correctAnswer),
        isCorrect:
          typeof i.answerEvaluation.isCorrect === "boolean"
            ? i.answerEvaluation.isCorrect
            : null,
        studentReasoning: normStr(i.answerEvaluation.studentReasoning),
        confidence: i.answerEvaluation.confidence ?? null,
        timesMissed:
          typeof i.answerEvaluation.timesMissed === "number"
            ? i.answerEvaluation.timesMissed
            : null,
      }
    : null;

  const lessonCtx = i.lessonContext
    ? {
        stepIndex: i.lessonContext.stepIndex ?? null,
        stepTitle: normStr(i.lessonContext.stepTitle),
        stepSpeech: normStr(i.lessonContext.stepSpeech),
        boardContent: normStr(i.lessonContext.boardContent),
        commonMistakes: (i.lessonContext.commonMistakes ?? []).map((m) => ({
          mistake: normStr(m.mistake),
          whyItIsWrong: normStr(m.whyItIsWrong),
          correctApproach: normStr(m.correctApproach),
        })),
      }
    : null;

  // Preserve COMPLETE relevant conversational history (never truncate to 80 chars!)
  const fullHistory = (i.history ?? []).map((h) => ({
    role: h.role,
    text: normStr(h.text),
  }));

  const canonicalObj = {
    v: 2,
    accountScope: safeScope,
    curriculum: {
      className: normStr(i.className).toLowerCase(),
      classNumber: i.classNumber ?? null,
      boardSlug: normStr(i.boardSlug).toLowerCase(),
      subject: normStr(i.subject).toLowerCase(),
      subjectSlug: normStr(i.subjectSlug).toLowerCase(),
      chapter: normStr(i.chapter).toLowerCase(),
      chapterSlug: normStr(i.chapterSlug).toLowerCase(),
      topic: normStr(i.topic).toLowerCase(),
      learningObjective: normStr(i.learningObjective),
      language: normStr(i.language).toLowerCase(),
    },
    question: normStr(i.question),
    strategyState: {
      requestedStrategy: i.requestedStrategy ?? null,
      triedStrategies: [...(i.triedStrategies ?? [])],
      failedStrategies: [...(i.failedStrategies ?? [])],
      preferredStrategies: [...(i.preferredStrategies ?? [])],
    },
    studentEvidence: {
      masteryState: i.masteryState ?? null,
      previousAttemptsCount: i.previousAttemptsCount ?? null,
      recentAccuracyPct: i.recentAccuracyPct ?? null,
      recentMistakesCount: i.recentMistakesCount ?? null,
      prerequisiteHints: (i.prerequisiteHints ?? []).map(normStr),
      activeSimulationId: i.activeSimulationId ?? null,
    },
    answerEvaluation: evalObj,
    dialogueContext: i.dialogueContext ?? null,
    lessonContext: lessonCtx,
    history: fullHistory,
    decision: params.decision,
    adaptivePlan: params.adaptivePlan ?? null,
    misconceptionDiagnosis: params.misconceptionDiagnosis ?? null,
    interactiveDemoPlan: params.interactiveDemoPlan ?? null,
    verificationReport: params.verificationReport ?? null,
    teacherMemoryFingerprint:
      params.teacherMemorySnapshot?.memoryFingerprint ?? null,
  };

  const canonicalPayload = canonicalStringify(canonicalObj);
  const digest = sha256Hex(canonicalPayload);

  return {
    key: `${safeScope}::${digest}`,
    canonicalPayload,
  };
}

/**
 * Looks up a cached teaching response and verifies exact canonical payload equality
 * before returning a hit (eliminating silent hash-collision reuse).
 */
export function getCachedTeachingResponse<T>(
  identity: TeachingCacheIdentity,
  nowMs = Date.now()
): T | null {
  const entry = cacheStore.get(identity.key);
  if (!entry) {
    cacheStats.misses += 1;
    return null;
  }
  if (nowMs > entry.expiresAt) {
    cacheStore.delete(identity.key);
    cacheStats.misses += 1;
    return null;
  }
  if (entry.canonicalPayload !== identity.canonicalPayload) {
    cacheStats.collisionRejects += 1;
    cacheStats.misses += 1;
    return null;
  }
  cacheStats.hits += 1;
  // Refresh insertion order for bounded LRU behavior
  cacheStore.delete(identity.key);
  cacheStore.set(identity.key, entry);
  return entry.value as T;
}

export function setCachedTeachingResponse<T>(
  identity: TeachingCacheIdentity,
  value: T,
  ttlMs = DEFAULT_TTL_MS,
  nowMs = Date.now()
): void {
  if (cacheStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cacheStore.keys().next().value;
    if (oldestKey) cacheStore.delete(oldestKey);
  }
  cacheStore.set(identity.key, {
    canonicalPayload: identity.canonicalPayload,
    value,
    expiresAt: nowMs + Math.max(1_000, ttlMs),
  });
}

export function getTeachingCacheStats(): {
  hits: number;
  misses: number;
  collisionRejects: number;
  bypasses: number;
  size: number;
} {
  return {
    hits: cacheStats.hits,
    misses: cacheStats.misses,
    collisionRejects: cacheStats.collisionRejects,
    bypasses: cacheStats.bypasses,
    size: cacheStore.size,
  };
}

export function clearTeachingResponseCacheForTests(): void {
  cacheStore.clear();
  cacheStats.hits = 0;
  cacheStats.misses = 0;
  cacheStats.collisionRejects = 0;
  cacheStats.bypasses = 0;
}
