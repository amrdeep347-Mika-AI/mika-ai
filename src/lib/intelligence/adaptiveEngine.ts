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
  confusionRequestsInStep: number;
  recentQuizAccuracyPct: number | null;
  repeatedMistakeCountOnTopic: number;
  preferredStrategies?: TeachingStrategy[];
}

/**
 * Transparent, evidence-based adaptive pacing & difficulty engine.
 * Never makes arbitrary difficulty jumps — every adjustment cites its exact evidence rule.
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
      reasons.push(`${signals.confusionRequestsInStep} re-explanation requests`);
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

  // 3. Consistent mastery -> step up difficulty & reduce unnecessary repetition
  if (
    signals.consecutiveCorrectChecks >= 2 ||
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
        signals.consecutiveCorrectChecks >= 2
          ? `${signals.consecutiveCorrectChecks} consecutive correct checks — unlocking challenge problems and reducing basic repetition.`
          : `${signals.recentQuizAccuracyPct}% verified accuracy — ready for harder exam-level exercises.`,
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

function tokenizeSignificantWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9/+\-*=.\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

/**
 * Evidence-aware misconception analyzer.
 * Strictly maintains uncertainty when reasoning evidence is missing — NEVER invents
 * a student's internal thought process.
 */
export function analyzeStudentMistake(
  input: StudentMistakeInput
): AnalyzedMistakeResult {
  const reasoning = (input.studentReasoning ?? "").trim();
  const timesMissed = Math.max(1, input.timesMissed ?? 1);
  const mistakes = input.commonMistakes ?? [];

  // Check for direct lexical overlap with known NCERT common mistakes
  const studentEvidenceText = `${input.studentAnswer} ${reasoning}`.toLowerCase();
  const studentTokens = new Set(tokenizeSignificantWords(studentEvidenceText));

  let matchedMistake: CommonMistake | null = null;
  let bestOverlap = 0;
  for (const m of mistakes) {
    const mTokens = tokenizeSignificantWords(`${m.mistake} ${m.whyItIsWrong}`);
    const overlap = mTokens.filter((t) => studentTokens.has(t)).length;
    if (overlap >= 2 && overlap > bestOverlap) {
      bestOverlap = overlap;
      matchedMistake = m;
    }
  }

  // Case A: Strong conceptual misconception evidence
  if (matchedMistake || timesMissed >= 2 || input.confidence === "confident") {
    const isStrong = Boolean(matchedMistake || (timesMissed >= 2 && input.confidence === "confident"));
    const likelyGap = matchedMistake
      ? `Likely conceptual trap: ${matchedMistake.mistake} (${matchedMistake.whyItIsWrong})`
      : input.confidence === "confident"
        ? `Student felt confident choosing "${input.studentAnswer}" instead of "${input.correctAnswer}" — likely an active conceptual rule mix-up rather than a random guess.`
        : `Repeated error (${timesMissed}x) on this question indicates a persistent conceptual gap rather than a one-time slip.`;

    return {
      classification: "likely_conceptual_misconception",
      evidenceConfidence: isStrong ? "strong" : "moderate",
      likelyGap,
      shouldAskDiagnosticQuestion: !reasoning,
      diagnosticPrompt: reasoning
        ? `Let's test your corrected idea: why does "${input.correctAnswer}" fit better here?`
        : `What clue made "${input.studentAnswer}" seem right at first?`,
      recommendedStrategy: matchedMistake
        ? "conceptual_comparison"
        : timesMissed >= 2
          ? "visual_analogy"
          : "worked_example",
      matchedNcertMistake: matchedMistake,
    };
  }

  // Case B: Student provided reasoning -> moderate conceptual diagnostic without inventing thoughts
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

  // Case C: Isolated miss by a strong recent performer (non-confident, narrowed by Case A) -> possible careless slip (uncertain)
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

  // Case D: Insufficient evidence — maintain honest uncertainty and ask before assuming!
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
