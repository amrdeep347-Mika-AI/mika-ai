import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { ConceptMasteryState } from "@/lib/intelligence/knowledgeProfile";
import {
  hashNormalizedText,
  normEvidenceSlug,
  verifyServerAssessmentRow,
  type ServerAssessmentEvidencePayload,
  type VerifiableEventRowLike,
} from "./serverEvidenceAttestation";
import { countDistinctSessionsFromTimestamps } from "./misconceptionIntelligence";
import type { AnswerEvaluationInput, TeachingDecision } from "./schemas";
import type { MisconceptionDiagnosisResult } from "./misconceptionSchemas";
import type { InteractiveDemoPlan } from "./interactiveTeachingSchemas";
import {
  VERIFICATION_LEVEL_RANK,
  masteryEvidenceAuditSchema,
  studentUnderstandingReportSchema,
  type MasteryEvidenceAudit,
  type StudentUnderstandingReport,
  type VerificationAuditTrailEntry,
  type VerificationLevel,
  type VerificationModality,
  type VerificationProbe,
} from "./verificationSchemas";

/**
 * Wave 5.5 — Understanding Verification Engine.
 *
 * Security & Pedagogical Invariants:
 * 1. Reuses Wave 2's 4-state `ConceptMasteryState` (`attempted`,
 *    `completed_unverified`, `demonstrated_understanding`, `mastered`) — ZERO
 *    second competing mastery system.
 * 2. Level 1 (`recall`) NEVER alone earns `demonstrated_understanding` or `mastered`.
 * 3. Anti-duplicate-question mastery guard: repeating the EXACT same `questionHash`
 *    never satisfies transfer/mastery criteria; advancing to `mastered` requires
 *    `distinctVerifiedQuestionHashesCount >= 2` AND `distinctVerifiedSessionsCount >= 2`
 *    AND `verifiedAccuracyPct >= 90` AND `0` unresolved verified mistakes/traps.
 * 4. Completion clicks, XP, coins, study seconds, and unsubstantiated long prose
 *    are explicitly ignored and logged in `nonEvidenceSignalsIgnored`.
 * 5. Consumes ONLY HMAC-SHA256 server-attested rows (`verifyServerAssessmentRow`).
 */

// =============================================================================
// 1. BLOOM / NCERT 6-LEVEL QUESTION CLASSIFIER
// =============================================================================

const RECALL_ONLY_QUESTION_RE =
  /^\s*(?:(?:what\s+is\s+(?:the\s+)?(?:definition|meaning|si\s+unit|unit|formula|symbol|full\s+form|name)\s+of)|(?:define|state|name|list|write\s+the\s+(?:formula|definition|unit)\s+of|who\s+discovered|when\s+was)\b|(?:परिभाषा\s*लिखिए|सूत्र\s*बताइए|SI\s*मात्रक\s*क्या\s*है|नाम\s*बताइए)|\b(?:formula\s+kya\s+hai|si\s+unit\s+kya\s+hai|define\s+karo)\b)/i;

const MULTI_STEP_UNSCAFFOLDED_RE =
  /(?:\b(?:derive|prove|show\s+step\s+by\s+step.*and\s+find|find\s+both.*and|multi[- ]step|verify\s+your\s+answer\s+by\s+substituting)\b|(?:सिद्ध\s*कीजिए|दोनों\s*निकालिए.*सत्यापित)|\b(?:dono\s+nikaliye.*verify|prove\s+kijiye)\b)/i;

const TRANSFER_RE =
  /(?:\b(?:new\s+(?:situation|context|scenario)|real[- ]life|daily\s+life|spacecraft|design|apply.*to\s+(?:a\s+)?different|if\s+the\s+same\s+rule\s+is\s+used\s+in)\b|(?:नए\s*संदर्भ|दैनिक\s*जीवन\s*में\s*लागू)|\b(?:real\s+life\s+mein\s+apply|new\s+context)\b)/i;

const ANALYSIS_RE =
  /(?:\b(?:compare|contrast|spot\s+the\s+mistake|find\s+the\s+error|what\s+happens\s+if|if\s+.+\s+(?:doubles|triples|halves|increases|decreases)|predict|which\s+step\s+is\s+wrong|why\s+did\s+.+\s+fail)\b|(?:तुलना\s*करें|गलती\s*पहचानें|दोगुना\s*करने\s*पर|बढ़ाने\s*पर\s*क्या\s*होगा)|\b(?:double\s+karne\s+par|galat\s+step\s+pehchanein|compare\s+kijiye)\b)/i;

const APPLICATION_RE =
  /(?:\b(?:calculate|compute|find\s+(?:the\s+)?(?:value|current|voltage|resistance|area|perimeter|force|speed|angle|slope|energy|third)|solve|evaluate)\b|(?:ज्ञात\s*कीजिए|निकालिए|हल\s*कीजिए|मान\s*निकालिए)|\b(?:calculate\s+kijiye|nikaliye|solve\s+kijiye)\b)/i;

const BASIC_UNDERSTANDING_RE =
  /(?:\b(?:why\s+(?:is|does|do|are|can'?t)|explain\s+(?:why|how|in\s+your\s+own\s+words)|how\s+does|which\s+(?:fraction|one|is)\s+(?:larger|bigger|smaller|greater))\b|(?:क्यों|कैसे\s*काम\s*करता|अपने\s*शब्दों\s*में\s*समझाएँ)|\b(?:kyun|kaise\s+hota\s+hai|apne\s+words\s+mein)\b)/i;

/**
 * Classifies a question/prompt into one of the 6 progressive Bloom/NCERT
 * verification levels so pure recall items cannot masquerade as mastery checks.
 */
export function classifyQuestionVerificationLevel(
  question: string,
  classNumber = 8
): VerificationLevel {
  const q = question.trim();
  if (!q) return "recall";

  if (MULTI_STEP_UNSCAFFOLDED_RE.test(q)) {
    return "independent_problem_solving";
  }
  if (TRANSFER_RE.test(q)) {
    return "transfer";
  }
  if (ANALYSIS_RE.test(q)) {
    return "analysis";
  }
  if (APPLICATION_RE.test(q)) {
    return "application";
  }
  if (RECALL_ONLY_QUESTION_RE.test(q)) {
    return "recall";
  }
  if (BASIC_UNDERSTANDING_RE.test(q)) {
    return "basic_understanding";
  }
  // Default conservatively: higher classes with numerical givens -> application; otherwise basic_understanding
  const numCount = (q.match(/\b\d+(?:\.\d+)?\b/g) ?? []).length;
  if (numCount >= 2) return "application";
  return classNumber <= 3 ? "basic_understanding" : "recall";
}

// =============================================================================
// 2. ANTI-GAMING VERIFIED MASTERY EVIDENCE EVALUATOR (W5-06 CRYPTOGRAPHIC ONLY)
// =============================================================================

export interface NonEvidenceClientSignals {
  xp?: number | null;
  coins?: number | null;
  lessonCompletedClick?: boolean | null;
  studyDurationSeconds?: number | null;
  answerLengthChars?: number | null;
  clientClaimedMastered?: boolean | null;
}

/**
 * Pure, deterministic mastery auditor operating STRICTLY on cryptographically
 * attested `server_verified` assessment rows verified via `verifyServerAssessmentRow`.
 *
 * Enforces ALL anti-gaming invariants:
 * - Repeating the same `questionHash` never promotes `demonstrated_understanding` -> `mastered`.
 * - Level 1 `recall` never earns `demonstrated_understanding` or `mastered`.
 * - XP, coins, completion clicks, study time, and raw text length are explicitly ignored.
 * - Matches Wave 2 `ConceptMasteryState` (`attempted` | `completed_unverified` | `demonstrated_understanding` | `mastered`).
 */
export function evaluateVerifiedConceptMasteryFromRows(params: {
  rows: ReadonlyArray<VerifiableEventRowLike>;
  userId: string;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  currentTurnLevel?: VerificationLevel;
  nonEvidenceSignals?: NonEvidenceClientSignals;
}): MasteryEvidenceAudit {
  const safeClass = Math.max(1, Math.min(12, Math.round(params.classNumber)));
  const sSlug = normEvidenceSlug(params.subjectSlug) || "general";
  const cSlug = normEvidenceSlug(params.chapterSlug) || "chapter";
  const tSlug = normEvidenceSlug(params.topicSlug) || "topic";
  const conceptKey = `${safeClass}:${sSlug}:${cSlug}:${tSlug}`;

  const seenClientEventIds = new Set<string>();
  const seenTokenIds = new Set<string>();
  const verifiedTopicRows: ServerAssessmentEvidencePayload[] = [];
  let ignoredRowCount = 0;

  for (const row of params.rows) {
    const verified = verifyServerAssessmentRow(row, params.userId);
    if (!verified) {
      ignoredRowCount += 1;
      continue;
    }
    if (seenClientEventIds.has(verified.clientEventId)) continue;
    if (verified.tokenId && seenTokenIds.has(verified.tokenId)) continue;
    seenClientEventIds.add(verified.clientEventId);
    if (verified.tokenId) seenTokenIds.add(verified.tokenId);

    if (
      verified.subjectSlug === sSlug &&
      verified.chapterSlug === cSlug &&
      (verified.topicSlug === tSlug ||
        verified.conceptKey.toLowerCase() === conceptKey.toLowerCase())
    ) {
      verifiedTopicRows.push(verified);
    }
  }

  let latestResolvedMs = 0;
  for (const ev of verifiedTopicRows) {
    if (ev.outcomeKind === "verified_mistake_resolved") {
      const ms = Date.parse(ev.occurredAt) || 0;
      if (ms > latestResolvedMs) latestResolvedMs = ms;
    }
  }

  const unresolvedMisses = verifiedTopicRows.filter((ev) => {
    if (ev.outcomeKind !== "verified_assessment_miss") return false;
    const ms = Date.parse(ev.occurredAt) || 0;
    return latestResolvedMs === 0 || ms > latestResolvedMs;
  });

  const verifiedCorrectRows = verifiedTopicRows.filter(
    (ev) =>
      ev.outcomeKind === "verified_assessment_correct" ||
      ev.outcomeKind === "verified_mistake_resolved"
  );

  const distinctCorrectHashes = new Set<string>(
    verifiedCorrectRows.map((ev) => ev.questionHash)
  );
  const distinctCorrectSessions = countDistinctSessionsFromTimestamps(
    verifiedCorrectRows.map((ev) => Date.parse(ev.occurredAt) || 0)
  );

  let totalScore = 0;
  let totalQuestions = 0;
  for (const ev of verifiedTopicRows) {
    totalScore += ev.score;
    totalQuestions += ev.totalQuestions;
  }
  const verifiedAccuracyPct =
    totalQuestions > 0 ? Math.round((totalScore / totalQuestions) * 100) : null;

  const hasUnresolvedHighConfidenceMiss = unresolvedMisses.some(
    (ev) => ev.hadHighConfidenceMiss
  );

  return computeMasteryAuditFromVerifiedStats({
    conceptKey,
    totalVerifiedAttempts: verifiedTopicRows.length,
    totalVerifiedCorrectCount: verifiedCorrectRows.length,
    distinctVerifiedQuestionHashesCount: distinctCorrectHashes.size,
    distinctVerifiedSessionsCount: distinctCorrectSessions,
    verifiedAccuracyPct,
    unresolvedVerifiedMistakesCount: unresolvedMisses.length,
    hasUnresolvedHighConfidenceMiss,
    ignoredUnverifiedRowCount: ignoredRowCount,
    currentTurnLevel: params.currentTurnLevel,
    nonEvidenceSignals: params.nonEvidenceSignals,
  });
}

export function computeMasteryAuditFromVerifiedStats(params: {
  conceptKey: string;
  totalVerifiedAttempts: number;
  totalVerifiedCorrectCount: number;
  distinctVerifiedQuestionHashesCount: number;
  distinctVerifiedSessionsCount: number;
  verifiedAccuracyPct: number | null;
  unresolvedVerifiedMistakesCount: number;
  hasUnresolvedHighConfidenceMiss: boolean;
  ignoredUnverifiedRowCount?: number;
  currentTurnLevel?: VerificationLevel;
  currentTurnDemonstratedUnderstanding?: boolean;
  currentTurnQuestionHash?: string | null;
  priorVerifiedQuestionHashes?: ReadonlyArray<string>;
  nonEvidenceSignals?: NonEvidenceClientSignals;
}): MasteryEvidenceAudit {
  const nonEvidenceSignalsIgnored: string[] = [];
  const sig = params.nonEvidenceSignals;
  if (sig?.xp && sig.xp > 0) {
    nonEvidenceSignalsIgnored.push(`Ignored client XP (${sig.xp}) — XP never grants mastery.`);
  }
  if (sig?.coins && sig.coins > 0) {
    nonEvidenceSignalsIgnored.push(`Ignored coins (${sig.coins}) — rewards never grant mastery.`);
  }
  if (sig?.lessonCompletedClick) {
    nonEvidenceSignalsIgnored.push("Ignored lesson-completion click — completion alone never verifies understanding.");
  }
  if (sig?.studyDurationSeconds && sig.studyDurationSeconds > 0) {
    nonEvidenceSignalsIgnored.push(`Ignored study time (${sig.studyDurationSeconds}s) — seat time is not conceptual proof.`);
  }
  if (sig?.answerLengthChars && sig.answerLengthChars > 0) {
    nonEvidenceSignalsIgnored.push(`Ignored raw prose length (${sig.answerLengthChars} chars) — verbosity is not conceptual proof.`);
  }
  if (sig?.clientClaimedMastered) {
    nonEvidenceSignalsIgnored.push("Ignored client mastery claim — mastery requires server-verified evidence.");
  }
  if ((params.ignoredUnverifiedRowCount ?? 0) > 0) {
    nonEvidenceSignalsIgnored.push(
      `Ignored ${params.ignoredUnverifiedRowCount} unverified/client-telemetry DB row(s).`
    );
  }

  const recallOnlyBlocked = params.currentTurnLevel === "recall";

  // Account for duplicate-question detection both across historical rows and current turn
  const priorHashes = new Set<string>(params.priorVerifiedQuestionHashes ?? []);
  const currentHashAlreadyMastered = Boolean(
    params.currentTurnQuestionHash && priorHashes.has(params.currentTurnQuestionHash)
  );

  const duplicateQuestionBlocked =
    (params.totalVerifiedCorrectCount >= 2 &&
      params.distinctVerifiedQuestionHashesCount < 2) ||
    (Boolean(params.currentTurnDemonstratedUnderstanding) &&
      currentHashAlreadyMastered &&
      params.distinctVerifiedQuestionHashesCount < 2);

  const promotionBlockers: string[] = [];

  let verifiedMasteryState: ConceptMasteryState = "attempted";

  const hasAnyVerifiedAttempt =
    params.totalVerifiedAttempts > 0 ||
    Boolean(params.currentTurnDemonstratedUnderstanding);

  if (
    recallOnlyBlocked &&
    (params.totalVerifiedAttempts === 0 ||
      params.distinctVerifiedQuestionHashesCount === 0)
  ) {
    verifiedMasteryState = "completed_unverified";
    promotionBlockers.push(
      "Level 1 recall alone cannot establish demonstrated understanding or mastery; complete a Level 2+ explanation or application check."
    );
  } else if (!hasAnyVerifiedAttempt) {
    verifiedMasteryState = "attempted";
    promotionBlockers.push("No server-verified conceptual check completed yet.");
  } else if (
    !params.currentTurnDemonstratedUnderstanding &&
    (params.hasUnresolvedHighConfidenceMiss ||
      params.unresolvedVerifiedMistakesCount >= 2 ||
      (params.verifiedAccuracyPct !== null && params.verifiedAccuracyPct < 70))
  ) {
    verifiedMasteryState = "completed_unverified";
    if (params.hasUnresolvedHighConfidenceMiss) {
      promotionBlockers.push("Unresolved high-confidence misconception must be cleared on a fresh verified check.");
    }
    if (params.unresolvedVerifiedMistakesCount >= 2) {
      promotionBlockers.push(
        `${params.unresolvedVerifiedMistakesCount} unresolved verified misses remain on this concept.`
      );
    }
    if (params.verifiedAccuracyPct !== null && params.verifiedAccuracyPct < 70) {
      promotionBlockers.push(
        `Verified accuracy (${params.verifiedAccuracyPct}%) is below the 70% understanding threshold.`
      );
    }
  } else {
    // Eligible for `demonstrated_understanding` — check ALL 5 strict `mastered` gates!
    const effectiveDistinctHashes =
      params.currentTurnDemonstratedUnderstanding &&
      params.currentTurnQuestionHash &&
      !currentHashAlreadyMastered
        ? params.distinctVerifiedQuestionHashesCount + 1
        : Math.max(
            params.distinctVerifiedQuestionHashesCount,
            params.currentTurnDemonstratedUnderstanding ? 1 : 0
          );
    const effectiveDistinctSessions = Math.max(
      params.distinctVerifiedSessionsCount,
      params.currentTurnDemonstratedUnderstanding ? 1 : 0
    );
    const effectiveAccuracy = params.currentTurnDemonstratedUnderstanding
      ? Math.round(
          ((params.totalVerifiedCorrectCount + 1) /
            (params.totalVerifiedAttempts + 1)) *
            100
        )
      : params.verifiedAccuracyPct ?? 0;

    const meetsFreshQuestions = effectiveDistinctHashes >= 2;
    const meetsSpacedSessions = effectiveDistinctSessions >= 2;
    const meetsAccuracy = effectiveAccuracy >= 90;
    const meetsZeroMistakes = params.unresolvedVerifiedMistakesCount === 0;
    const meetsZeroTraps = !params.hasUnresolvedHighConfidenceMiss;

    if (
      meetsFreshQuestions &&
      meetsSpacedSessions &&
      meetsAccuracy &&
      meetsZeroMistakes &&
      meetsZeroTraps
    ) {
      verifiedMasteryState = "mastered";
    } else {
      verifiedMasteryState = "demonstrated_understanding";
      if (!meetsFreshQuestions) {
        promotionBlockers.push(
          duplicateQuestionBlocked
            ? "Repeated answers on the exact same question do not grant mastery — prove understanding on a fresh problem/context."
            : "Solve at least 1 additional distinct problem/context (2 unique verified questions required for mastery)."
        );
      }
      if (!meetsSpacedSessions) {
        promotionBlockers.push(
          "Spaced retrieval confirmation in a separate session is required before awarding mastery."
        );
      }
      if (!meetsAccuracy) {
        promotionBlockers.push(
          `Verified accuracy (${effectiveAccuracy}%) must reach >= 90% for mastery.`
        );
      }
      if (!meetsZeroMistakes) {
        promotionBlockers.push(
          `Resolve the remaining ${params.unresolvedVerifiedMistakesCount} verified mistake(s) before mastery.`
        );
      }
    }
  }

  return masteryEvidenceAuditSchema.parse({
    conceptKey: params.conceptKey,
    verifiedMasteryState,
    distinctVerifiedQuestionHashesCount: params.distinctVerifiedQuestionHashesCount,
    distinctVerifiedSessionsCount: params.distinctVerifiedSessionsCount,
    verifiedAccuracyPct: params.verifiedAccuracyPct,
    unresolvedVerifiedMistakesCount: params.unresolvedVerifiedMistakesCount,
    hasUnresolvedHighConfidenceMiss: params.hasUnresolvedHighConfidenceMiss,
    duplicateQuestionBlocked,
    recallOnlyBlocked,
    nonEvidenceSignalsIgnored: nonEvidenceSignalsIgnored.slice(0, 12),
    promotionBlockers: promotionBlockers.slice(0, 10),
  });
}

// =============================================================================
// 3. PROGRESSIVE 6-LEVEL × 7-MODALITY VERIFICATION PROBE GENERATOR
// =============================================================================

function selectNextLevelAndModality(params: {
  classNumber: number;
  currentLevel: VerificationLevel;
  masteryAudit: MasteryEvidenceAudit;
  decision: TeachingDecision;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  interactiveDemoPlan?: InteractiveDemoPlan | null;
}): { level: VerificationLevel; modality: VerificationModality } {
  const {
    classNumber,
    currentLevel,
    masteryAudit,
    decision,
    misconceptionDiagnosis,
    interactiveDemoPlan,
  } = params;

  const root = misconceptionDiagnosis?.rootCauseCategory ?? null;

  // 1. Active misconception or unresolved error -> targeted Level 2–4 probe
  if (root === "calculation_error" || root === "procedural_error") {
    return { level: "analysis", modality: "spot_the_error" };
  }
  if (root === "conceptual_misunderstanding" || root === "misapplied_formula") {
    return interactiveDemoPlan?.simulationId
      ? { level: "analysis", modality: "predict_variable_change" }
      : { level: "basic_understanding", modality: "compare_and_contrast" };
  }
  if (root === "incorrect_prerequisite" || root === "language_comprehension_difficulty") {
    return { level: "basic_understanding", modality: "own_words_explanation" };
  }
  if (root === "reading_interpretation_error") {
    return { level: "application", modality: "complete_missing_step" };
  }

  // 2. Duplicate question blocked -> force fresh transfer/application problem!
  if (masteryAudit.duplicateQuestionBlocked) {
    return classNumber >= 9
      ? { level: "transfer", modality: "fresh_application_problem" }
      : { level: "application", modality: "fresh_application_problem" };
  }

  // 3A. Already earned verified mastery with no active misconception -> challenge at Level 5–6!
  if (
    masteryAudit.verifiedMasteryState === "mastered" &&
    !misconceptionDiagnosis?.hasActiveMisconception &&
    !masteryAudit.recallOnlyBlocked
  ) {
    return classNumber <= 5
      ? { level: "transfer", modality: "fresh_application_problem" }
      : { level: "independent_problem_solving", modality: "multi_step_unscaffolded" };
  }

  // 3B. Level 1 recall blocked -> immediately step up to Level 2 basic_understanding
  if (masteryAudit.recallOnlyBlocked || currentLevel === "recall") {
    return { level: "basic_understanding", modality: "own_words_explanation" };
  }

  // 4. Verified demonstrated understanding -> advance progressively!
  if (decision.misconceptionState === "demonstrated_understanding") {
    if (masteryAudit.verifiedMasteryState === "mastered" || currentLevel === "transfer") {
      return classNumber <= 5
        ? { level: "transfer", modality: "fresh_application_problem" }
        : { level: "independent_problem_solving", modality: "multi_step_unscaffolded" };
    }
    if (currentLevel === "analysis") {
      return { level: "transfer", modality: "fresh_application_problem" };
    }
    if (currentLevel === "application") {
      return interactiveDemoPlan?.simulationId
        ? { level: "analysis", modality: "predict_variable_change" }
        : { level: "analysis", modality: "spot_the_error" };
    }
    return { level: "application", modality: "fresh_application_problem" };
  }

  // 5. Insufficient evidence / initial check -> Level 2 own-words explanation
  return { level: "basic_understanding", modality: "own_words_explanation" };
}

function buildLocalizedVerificationProbe(params: {
  level: VerificationLevel;
  modality: VerificationModality;
  language: LessonLanguage;
  topic: string;
  concept: string;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  isFreshContext: boolean;
}): VerificationProbe {
  const {
    level,
    modality,
    language,
    topic,
    concept,
    misconceptionDiagnosis,
    isFreshContext,
  } = params;

  // Prefer Wave 5.3's curated fresh-numbers retry prompt when available for fresh_application_problem!
  const curatedFreshRetry =
    modality === "fresh_application_problem" &&
    misconceptionDiagnosis?.correctionPlan.independentRetryPrompt
      ? misconceptionDiagnosis.correctionPlan.independentRetryPrompt
      : null;

  let prompt: string;
  let minimumEvidenceRequired: string;

  if (curatedFreshRetry) {
    prompt = curatedFreshRetry;
    minimumEvidenceRequired =
      "Correct final result on fresh values backed by the governing NCERT rule or valid working.";
  } else if (modality === "own_words_explanation") {
    prompt =
      language === "Hindi"
        ? `अपने शब्दों में एक छोटे वाक्य में समझाइए कि "${concept}" का मुख्य नियम क्यों काम करता है?`
        : language === "Hinglish"
          ? `Apne words mein ek short sentence mein explain kijiye ki "${concept}" ka main rule kyun kaam karta hai?`
          : `In one short sentence in your own words, explain WHY the core rule of "${concept}" holds true.`;
    minimumEvidenceRequired =
      "Own-words explanation linking cause to effect (not a bare formula name or 'Yes, I understand').";
  } else if (modality === "fresh_application_problem") {
    prompt =
      language === "Hindi"
        ? `अब बिल्कुल नई संख्याओं/स्थिति के साथ "${concept}" का एक ताज़ा प्रश्न हल करें और अपना नियम-कदम लिखें।`
        : language === "Hinglish"
          ? `Ab bilkul naye numbers/context ke saath "${concept}" ka ek fresh problem solve kijiye aur apna exact rule step likhiye.`
          : `Apply "${concept}" to a fresh set of numbers or a new everyday context and show the key step yielding your answer.`;
    minimumEvidenceRequired =
      "Valid application of the governing relationship to a new question hash (distinct from prior answered items).";
  } else if (modality === "spot_the_error") {
    prompt =
      language === "Hindi"
        ? `एक छात्र के गलत हल में सबसे पहला टूटा हुआ चरण पहचानें और बताएँ कि "${concept}" के नियम से उसे कैसे सुधारें।`
        : language === "Hinglish"
          ? `Ek flawed solution mein sabse pehla broken step spot kijiye aur batayiye "${concept}" ke rule se use kaise fix karein.`
          : `Identify the earliest broken step in a flawed worked solution for "${concept}" and explain the exact correction.`;
    minimumEvidenceRequired =
      "Pinpoints the faulty line/assumption and states the accurate NCERT correction.";
  } else if (modality === "predict_variable_change") {
    prompt =
      language === "Hindi"
        ? `यदि "${concept}" में एक मुख्य राशि दोगुनी या आधी कर दी जाए, तो परिणाम कैसे बदलेगा और क्यों?`
        : language === "Hinglish"
          ? `Agar "${concept}" mein ek key quantity double ya half kar di jaye, toh output kaise badlega aur kyun?`
          : `Predict what happens to the outcome in "${concept}" if a key input quantity doubles or halves, and justify why.`;
    minimumEvidenceRequired =
      "Correct directional/proportional prediction paired with the governing physical or mathematical relation.";
  } else if (modality === "compare_and_contrast") {
    prompt =
      language === "Hindi"
        ? `"${concept}" और उससे अक्सर भ्रमित होने वाले विचार के बीच एक मुख्य अंतर उदाहरण सहित स्पष्ट कीजिए।`
        : language === "Hinglish"
          ? `"${concept}" aur uske commonly confused idea ke beech ka ek key difference example ke saath clear kijiye.`
          : `Distinguish "${concept}" from the closely confused idea using one crisp rule or counterexample.`;
    minimumEvidenceRequired =
      "Accurately separates the two concepts on their defining property or formula.";
  } else if (modality === "complete_missing_step") {
    prompt =
      language === "Hindi"
        ? `"${topic}" के हल में छूटा हुआ मध्य चरण भरें और बताएँ कि वह कदम अगले उत्तर तक कैसे ले जाता है।`
        : language === "Hinglish"
          ? `"${topic}" ke solution mein missing middle step fill kijiye aur batayiye woh final answer tak kaise le jata hai.`
          : `Supply the missing intermediate step in the "${topic}" solution and justify why that transition is valid.`;
    minimumEvidenceRequired =
      "Accurate intermediate transformation matching the given quantities and units.";
  } else {
    prompt =
      language === "Hindi"
        ? `बिना किसी संकेत के "${concept}" पर आधारित एक बहु-चरणीय प्रश्न हल करें और उत्तर व इकाई दोनों की पुष्टि करें।`
        : language === "Hinglish"
          ? `Bina hint ke "${concept}" par based ek multi-step problem solve kijiye aur final value + unit dono justify kijiye.`
          : `Independently solve a multi-step problem on "${concept}" without scaffolding, showing every step, unit, and final verification.`;
    minimumEvidenceRequired =
      "Complete unscaffolded multi-step derivation with verified arithmetic, exact units, and conceptual justification.";
  }

  return {
    level,
    levelRank: VERIFICATION_LEVEL_RANK[level],
    modality,
    prompt,
    targetConcept: concept,
    isFreshContext,
    minimumEvidenceRequired,
    recallCannotEstablishMastery: true,
  };
}

// =============================================================================
// 4. MAIN WAVE 5.5 AUDITABLE STUDENT UNDERSTANDING REPORT BUILDER
// =============================================================================

export interface UnderstandingVerificationInput {
  classNumber: number;
  subject: string;
  subjectSlug?: string;
  chapter: string;
  chapterSlug?: string;
  topic: string;
  topicSlug?: string;
  question: string;
  language: LessonLanguage;
  decision: TeachingDecision;
  answerEvaluation?: AnswerEvaluationInput | null;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  interactiveDemoPlan?: InteractiveDemoPlan | null;
  /** Cryptographically verified historical stats from `trustedStudentEvidence.ts`. */
  trustedPriorMissCount?: number | null;
  trustedDistinctMissSessions?: number | null;
  trustedRecentAccuracyPct?: number | null;
  trustedVerifiedCorrectQuestionHashes?: ReadonlyArray<string>;
  trustedVerifiedCorrectSessions?: number | null;
  trustedTotalVerifiedAttempts?: number | null;
  trustedTotalVerifiedCorrect?: number | null;
  trustedUnresolvedHighConfidenceMiss?: boolean;
  ignoredUnverifiedEventsCount?: number;
  nonEvidenceSignals?: NonEvidenceClientSignals;
  /**
   * AUDIT-04: When `answerEvaluation` is present on an API request, explicitly
   * indicates whether a valid, unconsumed server-issued `assessmentToken` backed
   * this turn. When `false`, same-turn coaching is provided without elevating
   * authoritative mastery or clearing unresolved verified mistakes.
   */
  assessmentTokenVerified?: boolean;
}

export function buildStudentUnderstandingReport(
  input: UnderstandingVerificationInput
): StudentUnderstandingReport {
  const safeClass = Math.max(1, Math.min(12, Math.round(input.classNumber)));
  const sSlug = normEvidenceSlug(input.subjectSlug || input.subject) || "general";
  const cSlug = normEvidenceSlug(input.chapterSlug || input.chapter) || "chapter";
  const tSlug = normEvidenceSlug(input.topicSlug || input.topic) || "topic";
  const conceptKey = `${safeClass}:${sSlug}:${cSlug}:${tSlug}`;

  const activeQuestionText = input.answerEvaluation?.question ?? input.question;
  const currentLevel = classifyQuestionVerificationLevel(activeQuestionText, safeClass);

  const currentQuestionHash = input.answerEvaluation
    ? hashNormalizedText(
        `${input.answerEvaluation.question}::${input.answerEvaluation.correctAnswer}`
      )
    : null;

  const unattestedAnswerTurn = Boolean(
    input.answerEvaluation && input.assessmentTokenVerified === false
  );

  const currentTurnDemonstrated =
    !unattestedAnswerTurn &&
    input.decision.misconceptionState === "demonstrated_understanding" &&
    currentLevel !== "recall";

  const priorHashes = input.trustedVerifiedCorrectQuestionHashes ?? [];
  const unresolvedMisses =
    currentTurnDemonstrated
      ? 0
      : Math.max(0, Math.floor(input.trustedPriorMissCount ?? 0));
  const hasHighConfMiss =
    currentTurnDemonstrated
      ? false
      : Boolean(input.trustedUnresolvedHighConfidenceMiss);

  const totalAttempts = Math.max(0, Math.floor(input.trustedTotalVerifiedAttempts ?? 0));
  const totalCorrect = Math.max(0, Math.floor(input.trustedTotalVerifiedCorrect ?? 0));
  const distinctHashesCount = new Set(priorHashes).size;
  const distinctSessionsCount = Math.max(
    0,
    Math.floor(input.trustedVerifiedCorrectSessions ?? 0)
  );

  const rawMasteryAudit = computeMasteryAuditFromVerifiedStats({
    conceptKey,
    totalVerifiedAttempts: totalAttempts,
    totalVerifiedCorrectCount: totalCorrect,
    distinctVerifiedQuestionHashesCount: distinctHashesCount,
    distinctVerifiedSessionsCount: distinctSessionsCount,
    verifiedAccuracyPct: input.trustedRecentAccuracyPct ?? null,
    unresolvedVerifiedMistakesCount: unresolvedMisses,
    hasUnresolvedHighConfidenceMiss: hasHighConfMiss,
    ignoredUnverifiedRowCount: input.ignoredUnverifiedEventsCount ?? 0,
    currentTurnLevel: input.answerEvaluation ? currentLevel : undefined,
    currentTurnDemonstratedUnderstanding: currentTurnDemonstrated,
    currentTurnQuestionHash: currentQuestionHash,
    priorVerifiedQuestionHashes: priorHashes,
    nonEvidenceSignals: input.nonEvidenceSignals,
  });

  const masteryAudit = unattestedAnswerTurn
    ? masteryEvidenceAuditSchema.parse({
        ...rawMasteryAudit,
        promotionBlockers: [
          "No valid server-issued assessment token backed this check — complete a classroom quiz or verified check to record authoritative mastery.",
          ...rawMasteryAudit.promotionBlockers,
        ].slice(0, 10),
      })
    : rawMasteryAudit;

  const { level: nextRecommendedLevel, modality } = selectNextLevelAndModality({
    classNumber: safeClass,
    currentLevel,
    masteryAudit,
    decision: input.decision,
    misconceptionDiagnosis: input.misconceptionDiagnosis,
    interactiveDemoPlan: input.interactiveDemoPlan,
  });

  const concept = input.misconceptionDiagnosis?.matchedConcept ?? input.topic;
  const nextProbe = buildLocalizedVerificationProbe({
    level: nextRecommendedLevel,
    modality,
    language: input.language,
    topic: input.topic,
    concept,
    misconceptionDiagnosis: input.misconceptionDiagnosis,
    isFreshContext:
      masteryAudit.duplicateQuestionBlocked ||
      nextRecommendedLevel === "application" ||
      nextRecommendedLevel === "transfer" ||
      nextRecommendedLevel === "independent_problem_solving",
  });

  // Build auditable human-readable summary buckets
  const understoodConcepts: string[] = [];
  const uncertainAreas: string[] = [];
  const activeMisconceptions: string[] = [];
  const prerequisiteAttentionNeeded: string[] = [];

  if (
    masteryAudit.verifiedMasteryState === "mastered" ||
    masteryAudit.verifiedMasteryState === "demonstrated_understanding"
  ) {
    understoodConcepts.push(
      `${concept} (${masteryAudit.verifiedMasteryState === "mastered" ? "Mastered across spaced fresh checks" : "Demonstrated understanding — spaced fresh check pending for mastery"})`
    );
  } else {
    uncertainAreas.push(
      `${concept}: ${masteryAudit.promotionBlockers[0] ?? "Verification evidence incomplete."}`
    );
  }

  if (
    input.misconceptionDiagnosis?.hasActiveMisconception &&
    input.misconceptionDiagnosis.rootCauseCategory &&
    input.misconceptionDiagnosis.rootCauseCategory !== "insufficient_evidence"
  ) {
    activeMisconceptions.push(
      `${input.misconceptionDiagnosis.rootCauseCategory}: ${
        input.misconceptionDiagnosis.correctionPlan.pinpointedStep.detectedFlaw ??
        concept
      }`
    );
  }

  if (
    input.decision.requiresPrerequisiteRevision ||
    input.misconceptionDiagnosis?.recurrence.escalateToPrerequisiteRevision
  ) {
    prerequisiteAttentionNeeded.push(
      input.misconceptionDiagnosis?.recurrence.prerequisiteFocus ??
        input.decision.prerequisiteTarget?.conceptLabel ??
        `Foundational prerequisite for ${input.chapter}`
    );
  }

  const evidenceAuditTrail: VerificationAuditTrailEntry[] = [
    {
      signal: `verification_level:${currentLevel}`,
      trusted: true,
      detail: `Classified active check as Level ${VERIFICATION_LEVEL_RANK[currentLevel]} (${currentLevel}).`,
    },
    {
      signal: `mastery_state:${masteryAudit.verifiedMasteryState}`,
      trusted: true,
      detail: `Verified state: ${masteryAudit.verifiedMasteryState} (${masteryAudit.distinctVerifiedQuestionHashesCount} distinct verified question hash(es), ${masteryAudit.distinctVerifiedSessionsCount} verified session(s)).`,
    },
  ];

  if (unattestedAnswerTurn) {
    evidenceAuditTrail.push({
      signal: "unattested_turn_mastery_blocked",
      trusted: false,
      detail:
        "Tokenless or invalid-token answerEvaluation received; coaching provided without promoting verified mastery or clearing unresolved mistakes.",
    });
  }
  if (masteryAudit.duplicateQuestionBlocked) {
    evidenceAuditTrail.push({
      signal: "duplicate_question_mastery_blocked",
      trusted: true,
      detail: "Prevented mastery promotion from repeating the exact same question hash.",
    });
  }
  if (masteryAudit.recallOnlyBlocked) {
    evidenceAuditTrail.push({
      signal: "recall_only_mastery_blocked",
      trusted: true,
      detail: "Blocked understanding/mastery award from Level 1 recall alone.",
    });
  }
  for (const ignored of masteryAudit.nonEvidenceSignalsIgnored.slice(0, 4)) {
    evidenceAuditTrail.push({
      signal: "non_evidence_signal_ignored",
      trusted: false,
      detail: ignored,
    });
  }

  const recommendedNextPractice =
    input.language === "Hindi"
      ? `अगला अभ्यास (स्तर ${nextProbe.levelRank} — ${nextProbe.level}): ${nextProbe.prompt}`
      : input.language === "Hinglish"
        ? `Next practice (Level ${nextProbe.levelRank} — ${nextProbe.level}): ${nextProbe.prompt}`
        : `Next practice (Level ${nextProbe.levelRank} — ${nextProbe.level}): ${nextProbe.prompt}`;

  return studentUnderstandingReportSchema.parse({
    version: "5.5",
    currentLevel,
    nextRecommendedLevel,
    nextProbe,
    masteryAudit,
    understoodConcepts,
    uncertainAreas,
    activeMisconceptions,
    prerequisiteAttentionNeeded,
    recommendedNextPractice,
    evidenceAuditTrail,
    language: input.language,
  });
}

/**
 * Formats Wave 5.5 Understanding Verification rules for Gemini prompt injection.
 */
export function buildVerificationPromptBlock(
  report: StudentUnderstandingReport
): string {
  return `
Wave 5.5 Understanding Verification Contract:
- Current Level: L${VERIFICATION_LEVEL_RANK[report.currentLevel]} (${report.currentLevel}) -> Next Target: L${report.nextProbe.levelRank} (${report.nextProbe.level}, modality: ${report.nextProbe.modality})
- Verified Mastery State (Wave 2 Canonical): ${report.masteryAudit.verifiedMasteryState}
- Anti-Gaming Rules: Level 1 recall, XP, clicks, and repeated identical questions NEVER earn mastery.
- Next Verification Probe: ${report.nextProbe.prompt}
  * Minimum Evidence Required: ${report.nextProbe.minimumEvidenceRequired}${
    report.masteryAudit.promotionBlockers.length > 0
      ? `\n- Remaining Mastery Blockers: ${report.masteryAudit.promotionBlockers.slice(0, 2).join(" | ")}`
      : ""
  }
`;
}
