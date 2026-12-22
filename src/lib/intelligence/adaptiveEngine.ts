import type { CommonMistake } from "@/lib/ai/types";
import type {
  MisconceptionDiagnosticHint,
  TeachingStrategy,
} from "@/lib/ai/adaptiveTutor";
import type { QuizConfidenceLevel } from "@/lib/dashboard/spacedRepetition";

export type AdaptiveDifficultyMode = "scaffold" | "standard" | "challenge";

export interface AdaptiveAdjustmentDecision {
  mode: AdaptiveDifficultyMode;
  recommendedPracticeDifficulty: "easy" | "medium" | "hard";
  reduceRepetition: boolean;
  suggestPrerequisiteCheck: boolean;
  recommendedStrategy: TeachingStrategy;
  evidenceReason: string;
}

export interface AdaptiveSignals {
  consecutiveCorrectChecks: number;
  wrongChecksInSession: number;
  /** Explicit confusion requests only (never generic strategy rotation counts). */
  confusionRequestsInStep: number;
  recentQuizAccuracyPct: number | null;
  repeatedMistakeCountOnTopic: number;
  preferredStrategies?: TeachingStrategy[];
}

export const ADAPTIVE_CHALLENGE_STREAK_THRESHOLD = 3;

/**
 * Transparent, evidence-based adaptive pacing & difficulty engine.
 * Every adjustment cites its exact qualifying signal and threshold.
 */
export function evaluateAdaptiveAdjustment(
  signals: AdaptiveSignals
): AdaptiveAdjustmentDecision {
  const preferredFirst = signals.preferredStrategies?.[0];

  // 1. Repeated identical mistake -> focused misconception repair + different example
  if (signals.repeatedMistakeCountOnTopic >= 2) {
    return {
      mode: "scaffold",
      recommendedPracticeDifficulty: "easy",
      reduceRepetition: false,
      suggestPrerequisiteCheck: true,
      recommendedStrategy:
        preferredFirst && preferredFirst !== "guided_check"
          ? preferredFirst
          : "conceptual_comparison",
      evidenceReason: `Repeated mistake detected (${signals.repeatedMistakeCountOnTopic}x on this topic) — switching to misconception comparison, targeted easy practice, and prerequisite review.`,
    };
  }

  // 2. Active struggle in current lesson or low recent quiz accuracy (< 70%)
  if (
    signals.wrongChecksInSession >= 2 ||
    signals.confusionRequestsInStep >= 2 ||
    (signals.recentQuizAccuracyPct !== null && signals.recentQuizAccuracyPct < 70)
  ) {
    const reasons: string[] = [];
    if (signals.wrongChecksInSession >= 2) {
      reasons.push(`${signals.wrongChecksInSession} missed checks`);
    }
    if (signals.confusionRequestsInStep >= 2) {
      reasons.push(`${signals.confusionRequestsInStep} explicit confusion requests`);
    }
    if (signals.recentQuizAccuracyPct !== null && signals.recentQuizAccuracyPct < 70) {
      reasons.push(`${signals.recentQuizAccuracyPct}% recent accuracy`);
    }

    return {
      mode: "scaffold",
      recommendedPracticeDifficulty: "easy",
      reduceRepetition: false,
      suggestPrerequisiteCheck: true,
      recommendedStrategy: preferredFirst ?? "visual_analogy",
      evidenceReason: `Scaffolding active based on ${reasons.join(", ")} — simplifying into smaller visual steps and checking prerequisite foundations.`,
    };
  }

  // 3. Consistent mastery (>= 3 consecutive correct checks OR verified >= 90% quiz with 0 misses)
  if (
    signals.consecutiveCorrectChecks >= ADAPTIVE_CHALLENGE_STREAK_THRESHOLD ||
    (signals.recentQuizAccuracyPct !== null &&
      signals.recentQuizAccuracyPct >= 90 &&
      signals.wrongChecksInSession === 0)
  ) {
    return {
      mode: "challenge",
      recommendedPracticeDifficulty: "hard",
      reduceRepetition: true,
      suggestPrerequisiteCheck: false,
      recommendedStrategy: "worked_example",
      evidenceReason:
        signals.consecutiveCorrectChecks >= ADAPTIVE_CHALLENGE_STREAK_THRESHOLD
          ? `${signals.consecutiveCorrectChecks} consecutive correct checks (threshold: ${ADAPTIVE_CHALLENGE_STREAK_THRESHOLD}) — unlocking challenge problems and reducing basic repetition.`
          : `${signals.recentQuizAccuracyPct}% verified accuracy with 0 session misses — ready for harder exam-level exercises.`,
    };
  }

  // 4. Default balanced progression
  return {
    mode: "standard",
    recommendedPracticeDifficulty: "medium",
    reduceRepetition: false,
    suggestPrerequisiteCheck: false,
    recommendedStrategy: preferredFirst ?? "step_by_step",
    evidenceReason:
      "Balanced NCERT progression — building conceptual intuition alongside standard practice.",
  };
}

export interface StudentMistakeInput {
  question: string;
  studentAnswer: string;
  correctAnswer: string;
  studentReasoning?: string;
  confidence?: QuizConfidenceLevel;
  timesMissed?: number;
  recentAccuracyPct?: number | null;
  commonMistakes?: CommonMistake[];
}

export interface AnalyzedMistakeResult extends MisconceptionDiagnosticHint {
  recommendedStrategy: TeachingStrategy;
  matchedNcertMistake: CommonMistake | null;
}

const GENERIC_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "they",
  "them",
  "then",
  "than",
  "when",
  "what",
  "which",
  "where",
  "into",
  "each",
  "both",
  "only",
  "same",
  "more",
  "less",
  "does",
  "make",
  "makes",
  "number",
  "numbers",
  "value",
  "answer",
  "option",
  "question",
  "correct",
  "wrong",
  "part",
  "parts",
  "size",
  "total",
  "equal",
  "always",
  "never",
  "just",
  "very",
  "using",
  "because",
  "about",
]);

function tokenizeDistinctiveWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9/+\-*=°.%\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !GENERIC_STOPWORDS.has(w));
}

function extractSymbolicValues(text: string): string[] {
  const matches =
    text.toLowerCase().match(/\b\d+\s*\/\s*\d+\b|\b\d+(?:\.\d+)?\s*(?:°|%|cm|m|Ω|a|v|n)\b/g) ?? [];
  return matches.map((m) => m.replace(/\s+/g, ""));
}

export function findDiscriminativeNcertMistake(
  input: StudentMistakeInput,
  reasoning: string
): CommonMistake | null {
  const mistakes = input.commonMistakes ?? [];
  if (mistakes.length === 0) return null;

  const answerSymbols = new Set(extractSymbolicValues(input.studentAnswer));
  const questionTokens = new Set(tokenizeDistinctiveWords(input.question));
  const reasoningTokens = new Set(tokenizeDistinctiveWords(reasoning));
  const combinedTokens = new Set([
    ...tokenizeDistinctiveWords(input.studentAnswer),
    ...reasoningTokens,
    ...questionTokens,
  ]);

  let best: CommonMistake | null = null;
  let bestScore = 0;

  for (const m of mistakes) {
    const mFull = `${m.mistake} ${m.whyItIsWrong}`;
    const mTokens = new Set(tokenizeDistinctiveWords(mFull));
    const mSymbols = extractSymbolicValues(m.mistake);

    // Signal 1: Exact symbolic/numeric trap match (e.g., "3/8" in student answer & in mistake) + question context overlap
    const symbolMatch = mSymbols.some((sym) => answerSymbols.has(sym));
    const questionOverlap = [...questionTokens].filter((t) => mTokens.has(t)).length;

    // Signal 2: Explicit student reasoning shares >= 2 distinctive conceptual tokens with the NCERT trap
    const reasoningOverlap = [...reasoningTokens].filter((t) => mTokens.has(t)).length;

    // Signal 3: High distinctive overlap (>= 3 domain words across question + answer + reasoning)
    const combinedOverlap = [...combinedTokens].filter((t) => mTokens.has(t)).length;

    let score = 0;
    if (symbolMatch && (questionOverlap >= 1 || reasoningOverlap >= 1)) {
      score = 10 + questionOverlap + reasoningOverlap;
    } else if (reasoning.length >= 6 && reasoningOverlap >= 2) {
      score = 6 + reasoningOverlap;
    } else if (reasoning.length >= 6 && combinedOverlap >= 3) {
      score = combinedOverlap;
    }

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  return best;
}

/**
 * Evidence-aware, uncertainty-preserving misconception analyzer.
 * - NEVER promotes a lone, unreasoned confident wrong answer into a proven conceptual misconception.
 * - Requires genuine supporting evidence (discriminative NCERT trap match, repeated misses >= 2,
 *   or student-supplied reasoning) before diagnosing a likely conceptual misconception.
 */
export function analyzeStudentMistake(
  input: StudentMistakeInput
): AnalyzedMistakeResult {
  const reasoning = (input.studentReasoning ?? "").trim();
  const timesMissed = Math.max(1, input.timesMissed ?? 1);
  const matchedMistake = findDiscriminativeNcertMistake(input, reasoning);

  // Case A: Genuine supporting conceptual evidence (discriminative NCERT match OR repeated misses >= 2)
  if (matchedMistake || timesMissed >= 2) {
    const isStrong = Boolean(
      (matchedMistake && (reasoning.length >= 6 || timesMissed >= 2)) ||
        (timesMissed >= 2 && input.confidence === "confident")
    );
    const likelyGap = matchedMistake
      ? `Likely conceptual trap: ${matchedMistake.mistake} (${matchedMistake.whyItIsWrong})`
      : `Repeated error (${timesMissed}x) on this question suggests a persistent conceptual gap rather than a one-time slip.`;

    return {
      classification: "likely_conceptual_misconception",
      evidenceConfidence: isStrong ? "strong" : "moderate",
      likelyGap,
      shouldAskDiagnosticQuestion: reasoning.length < 6,
      diagnosticPrompt:
        reasoning.length >= 6
          ? `Let's verify your updated thinking: why does "${input.correctAnswer}" hold here?`
          : `What clue made "${input.studentAnswer}" seem right before we compare it with "${input.correctAnswer}"?`,
      recommendedStrategy: matchedMistake
        ? "conceptual_comparison"
        : "visual_analogy",
      matchedNcertMistake: matchedMistake,
    };
  }

  // Case B: Student supplied their own reasoning -> moderate conceptual diagnostic without inventing thoughts
  if (reasoning.length >= 6) {
    return {
      classification: "likely_conceptual_misconception",
      evidenceConfidence: "moderate",
      likelyGap: `Based on the student's stated reasoning ("${reasoning.slice(0, 140)}"), clarify how that step diverges from "${input.correctAnswer}".`,
      shouldAskDiagnosticQuestion: false,
      diagnosticPrompt: `Can you re-check that step using the rule for "${input.correctAnswer}"?`,
      recommendedStrategy: "step_by_step",
      matchedNcertMistake: null,
    };
  }

  // Case C: Lone confident wrong answer without reasoning or repetition -> preserve honest uncertainty!
  if (input.confidence === "confident") {
    return {
      classification: "insufficient_evidence",
      evidenceConfidence: "insufficient",
      likelyGap: `Possible high-confidence trap: student felt confident picking "${input.studentAnswer}" instead of "${input.correctAnswer}", but reasoning has not been confirmed yet.`,
      shouldAskDiagnosticQuestion: true,
      diagnosticPrompt: `You felt confident choosing "${input.studentAnswer}" — what rule or clue led you there?`,
      recommendedStrategy: "conceptual_comparison",
      matchedNcertMistake: null,
    };
  }

  // Case D: Isolated non-confident miss by a strong recent performer -> possible careless slip (still uncertain)
  if (
    timesMissed === 1 &&
    input.recentAccuracyPct !== null &&
    input.recentAccuracyPct !== undefined &&
    input.recentAccuracyPct >= 85
  ) {
    return {
      classification: "possible_careless_slip",
      evidenceConfidence: "moderate",
      likelyGap:
        "Possible slip or quick-reading error (recent accuracy is strong), though exact reasoning is unconfirmed.",
      shouldAskDiagnosticQuestion: true,
      diagnosticPrompt: `Was "${input.studentAnswer}" a quick slip, or did a part of the question feel tricky?`,
      recommendedStrategy: "guided_check",
      matchedNcertMistake: null,
    };
  }

  // Case E: Insufficient evidence — preserve uncertainty and ask before assuming
  return {
    classification: "insufficient_evidence",
    evidenceConfidence: "insufficient",
    likelyGap: null,
    shouldAskDiagnosticQuestion: true,
    diagnosticPrompt: `How did you arrive at "${input.studentAnswer}"? Sharing your step helps Mika pinpoint the exact spot!`,
    recommendedStrategy: "visual_analogy",
    matchedNcertMistake: null,
  };
}
