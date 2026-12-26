import type { LessonLanguage } from "@/lib/curriculum/normalize";
import {
  getStrategyLabel,
  type AdaptiveTutorLessonContext,
  type AdaptiveTutorMisconceptionContext,
  type MisconceptionDiagnosticHint,
  type TeachingStrategy,
} from "@/lib/ai/adaptiveTutor";
import { decideTeachingMove, parseClassNumber } from "./teachingIntelligenceEngine";
import { resolveAuthoritativeCorrectness } from "./diagnosticReasoning";
import type {
  DiagnosticAssessment,
  TeachingDecision,
  TeachingEvidenceInput,
} from "./schemas";
import {
  adaptiveExplanationPlanSchema,
  toAdaptiveStrategyName,
  type AdaptiveExplanationPlan,
  type AdaptiveStrategyName,
  type DialogueContextInput,
  type FlexibleStrategyInput,
  type StrategyEffectivenessProfile,
} from "./adaptiveExplanationSchemas";
import { selectAdaptiveStrategy } from "./strategySelector";
import {
  buildContextualVisualPlan,
  buildExplanationAdaptationProfile,
} from "./explanationPersonalizer";
import {
  planGuidedTeachingDialogue,
  sanitizeOrReplaceMicroCheck,
} from "./guidedTeachingDialogue";
import {
  buildMisconceptionPromptBlock,
  diagnoseMisconception,
} from "./misconceptionIntelligence";
import type { MisconceptionDiagnosisResult } from "./misconceptionSchemas";
import {
  buildInteractiveDemoPlan,
  buildInteractiveTeachingPromptBlock,
} from "./interactiveTeachingEngine";
import type { InteractiveDemoPlan } from "./interactiveTeachingSchemas";
import {
  buildStudentUnderstandingReport,
  buildVerificationPromptBlock,
  type NonEvidenceClientSignals,
} from "./understandingVerificationEngine";
import type { StudentUnderstandingReport } from "./verificationSchemas";
import {
  buildTeacherMemoryPromptBlock,
  createEmptyTeacherMemorySnapshot,
} from "./teacherMemoryEngine";
import type { TeacherMemorySnapshot } from "./teacherMemorySchemas";
import type { PerformanceBudgetInput } from "@/lib/whiteboard/performanceBudget";

/**
 * Wave 5.2 — Adaptive Explanation Engine Orchestrator + Module G Deterministic Fallback.
 *
 * Composes Wave 5.1's hardened diagnostic engine (`decideTeachingMove`) with
 * Wave 5.2's Modules A–F into a single Zod-validated `AdaptiveExplanationPlan`:
 *   Module A: Deterministic Strategy Selector (`strategySelector.ts`)
 *   Module B: 9-Dial Personalised Explanation Profile (`explanationPersonalizer.ts`)
 *   Module C: Contextual Verified Visual Teaching (`explanationPersonalizer.ts`)
 *   Module D: 8-Stage Guided Teaching Dialogue (`guidedTeachingDialogue.ts`)
 *   Module E: Trusted Server-Side Strategy Effectiveness (`explanationEffectiveness.ts`)
 *   Module F: Trilingual (EN/HI/Hinglish) Context Continuity
 *   Module G: Adaptive Deterministic Fallback when Gemini is unavailable
 */

export interface AdaptiveExplanationEngineInput extends TeachingEvidenceInput {
  requestedAdaptiveStrategy?: FlexibleStrategyInput | null;
  rawRequestedSimulationId?: string | null;
  effectivenessProfile?: StrategyEffectivenessProfile | null;
  dialogueContext?: DialogueContextInput | null;
  /** Authoritative distinct sessions across unresolved verified misses (Wave 5.3). */
  trustedDistinctMissSessions?: number | null;
  /** Number of unverified client telemetry events ignored by trusted loader (Wave 5.3). */
  ignoredUnverifiedEventsCount?: number;
  /** Optional device performance & reduced-motion hints for Wave 5.4 rendering tier. */
  devicePerformance?: PerformanceBudgetInput | null;
  /** Cryptographically verified correct question hashes for Wave 5.5 anti-duplicate mastery guard. */
  trustedVerifiedCorrectQuestionHashes?: ReadonlyArray<string>;
  trustedVerifiedCorrectSessions?: number | null;
  trustedTotalVerifiedAttempts?: number | null;
  trustedTotalVerifiedCorrect?: number | null;
  trustedUnresolvedHighConfidenceMiss?: boolean;
  nonEvidenceSignals?: NonEvidenceClientSignals;
  /** Optional server-derived Wave 5.6 Teacher Memory snapshot (RLS-scoped, verified rows only). */
  teacherMemorySnapshot?: TeacherMemorySnapshot | null;
  /** AUDIT-04: Explicit server pre-verification status for `answerEvaluation.assessmentToken`. */
  assessmentTokenVerified?: boolean;
}

export interface AdaptiveExplanationEngineOutput {
  decision: TeachingDecision;
  diagnostic: DiagnosticAssessment | null;
  adaptivePlan: AdaptiveExplanationPlan;
  misconceptionDiagnosis: MisconceptionDiagnosisResult;
  interactiveDemoPlan: InteractiveDemoPlan;
  verificationReport: StudentUnderstandingReport;
  teacherMemorySnapshot: TeacherMemorySnapshot;
}

export function buildAdaptiveExplanationPlan(
  input: AdaptiveExplanationEngineInput
): AdaptiveExplanationEngineOutput {
  const classNumber = parseClassNumber(input.className, input.classNumber);

  // 1. Run Wave 5.1 Teaching Intelligence & conservative diagnostic classifier FIRST
  //    (single source of truth — zero diagnostic duplication!)
  const { decision: baseDecision, diagnostic } = decideTeachingMove(input);

  // 1B. Run Wave 5.3 Misconception Intelligence (10-category root-cause, earliest
  //     broken step, NCERT counterexample, and server-verified recurrence report)
  const misconceptionDiagnosis = diagnoseMisconception({
    classNumber,
    subject: input.subject,
    subjectSlug: input.subjectSlug,
    chapter: input.chapter,
    chapterSlug: input.chapterSlug,
    topic: input.topic,
    question: input.question,
    language: input.language,
    decision: baseDecision,
    diagnostic,
    answerEvaluation: input.answerEvaluation ?? null,
    trustedPriorMissCount: input.trustedPriorMissCount ?? null,
    trustedDistinctMissSessions: input.trustedDistinctMissSessions ?? null,
    trustedRecentAccuracyPct: input.trustedRecentAccuracyPct ?? null,
    ignoredUnverifiedEventsCount: input.ignoredUnverifiedEventsCount ?? 0,
  });

  // Only pass a Wave 5.3 corrective strategy hint when a specific root cause
  // (not conservative `insufficient_evidence`) was diagnosed with moderate/high confidence.
  const misconceptionStrategyHint =
    misconceptionDiagnosis.hasActiveMisconception &&
    misconceptionDiagnosis.rootCauseCategory !== null &&
    misconceptionDiagnosis.rootCauseCategory !== "insufficient_evidence" &&
    misconceptionDiagnosis.confidence !== "low"
      ? misconceptionDiagnosis.correctionPlan.correctiveStrategy
      : null;

  // 2. Check verified visual & simulation availability upfront (Module C pre-check)
  const preliminaryVisual = buildContextualVisualPlan({
    subject: input.subject,
    chapter: input.chapter,
    topic: input.topic,
    stepTitle: input.lessonContext?.stepTitle,
    boardContent: input.lessonContext?.boardContent,
    question: input.question,
    strategy: toAdaptiveStrategyName(baseDecision.selectedStrategy),
    misconceptionState: baseDecision.misconceptionState,
    difficultyType: baseDecision.difficultyType,
    requestedSimulationId:
      input.rawRequestedSimulationId ??
      input.activeSimulationId ??
      misconceptionDiagnosis.correctionPlan.recommendedSimulationId ??
      null,
  });

  const resolvedTeacherMemory =
    input.teacherMemorySnapshot ?? createEmptyTeacherMemorySnapshot();

  // 3. Module A — Deterministic Adaptive Strategy Selector
  const strategySelection = selectAdaptiveStrategy({
    classNumber,
    subject: input.subject,
    topic: input.topic,
    question: input.question,
    wave51Decision: baseDecision,
    diagnostic,
    requestedStrategy: input.requestedAdaptiveStrategy ?? input.requestedStrategy ?? null,
    triedStrategies: input.triedStrategies,
    failedStrategies: input.failedStrategies,
    preferredStrategies: input.preferredStrategies,
    hasVerifiedSimulation: Boolean(preliminaryVisual.simulationId),
    hasVisualDiagramSupport:
      preliminaryVisual.visualNeeded && !preliminaryVisual.decorativeSuppressed,
    effectivenessProfile: input.effectivenessProfile ?? null,
    activeStrategyBeforeTurn: input.dialogueContext?.activeStrategy ?? null,
    misconceptionStrategyHint,
    teacherMemoryStrategies: resolvedTeacherMemory.activePreferredStrategies,
  });

  // 4. Finalize Module C Contextual Visual Plan aligned to the selected strategy
  const visualPlan = buildContextualVisualPlan({
    subject: input.subject,
    chapter: input.chapter,
    topic: input.topic,
    stepTitle: input.lessonContext?.stepTitle,
    boardContent: input.lessonContext?.boardContent,
    question: input.question,
    strategy: strategySelection.selectedAdaptiveStrategy,
    misconceptionState: baseDecision.misconceptionState,
    difficultyType: baseDecision.difficultyType,
    requestedSimulationId:
      input.rawRequestedSimulationId ??
      input.activeSimulationId ??
      misconceptionDiagnosis.correctionPlan.recommendedSimulationId ??
      null,
  });

  // 5. Module B — 9-Dial Personalised Explanation Profile
  const adaptationProfile = buildExplanationAdaptationProfile({
    classNumber,
    complexity: baseDecision.explanationComplexity,
    misconceptionState: baseDecision.misconceptionState,
    difficultyType: baseDecision.difficultyType,
    masteryState: input.masteryState ?? null,
    strategy: strategySelection.selectedAdaptiveStrategy,
    subject: input.subject,
    chapter: input.chapter,
    topic: input.topic,
    preservedFormulas: baseDecision.preservedFormulas,
    hasVisualSupport: visualPlan.visualNeeded,
  });

  // Synchronize Wave 5.1 decision with selected strategy & verified visual IDs (strictly additive/consistent)
  const unattestedAnswerTurn = Boolean(
    input.answerEvaluation && input.assessmentTokenVerified === false
  );
  const syncedDecision: TeachingDecision = {
    ...baseDecision,
    selectedStrategy: strategySelection.canonicalStrategy,
    strategySwitchReason:
      strategySelection.modalityChanged || (input.failedStrategies?.length ?? 0) > 0
        ? strategySelection.selectionReason
        : baseDecision.strategySwitchReason,
    recommendedSimulationId: visualPlan.simulationId,
    recommendedSimulationTitle: visualPlan.simulationTitle,
    recommendedSimulationPrompt: visualPlan.simulationChallenge,
    // AUDIT-04: Never advertise a verified mastery challenge transition on an unattested turn
    nextTeachingAction:
      unattestedAnswerTurn &&
      baseDecision.nextTeachingAction === "advance_with_challenge"
        ? "verify_correct_reasoning"
        : baseDecision.nextTeachingAction,
  };

  // 6. Module D & F — 8-Stage Guided Teaching Dialogue + Language-Independent Key
  const fallbackKey = `${(input.subjectSlug ?? input.subject).toLowerCase()}:${(input.chapterSlug ?? input.chapter).toLowerCase()}:${input.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}:${input.lessonContext?.stepIndex ?? 0}`;
  const dialoguePlan = planGuidedTeachingDialogue({
    decision: syncedDecision,
    diagnostic,
    strategy: strategySelection.selectedAdaptiveStrategy,
    adaptationProfile,
    language: input.language,
    topic: input.topic,
    stepTitle: input.lessonContext?.stepTitle,
    failedStrategies: input.failedStrategies ?? [],
    priorDialogueContext: input.dialogueContext ?? null,
    answerEvaluation: input.answerEvaluation ?? null,
    fallbackLanguageIndependentKey: fallbackKey,
  });

  const adaptivePlan = adaptiveExplanationPlanSchema.parse({
    version: "5.2",
    strategySelection,
    adaptationProfile,
    visualPlan,
    dialoguePlan,
    effectivenessSummary: {
      trustedEvidenceUsed: Boolean(input.effectivenessProfile?.available),
      topVerifiedStrategies: (
        input.effectivenessProfile?.topVerifiedStrategies ?? []
      ).slice(0, 4),
      totalVerifiedRecoveries:
        input.effectivenessProfile?.totalVerifiedRecoveries ?? 0,
    },
    continuity: {
      language: input.language,
      languageIndependentKey: dialoguePlan.languageIndependentKey,
      preservedFormulas: syncedDecision.preservedFormulas,
      languageSwitchedMidExplanation: dialoguePlan.languageSwitchPreserved,
    },
  });

  // 7. Wave 5.4 Interactive Teaching Engine — Synchronized Board/Lab Demo + Performance Tier
  const interactiveDemoPlan = buildInteractiveDemoPlan({
    classNumber,
    subject: input.subject,
    chapter: input.chapter,
    topic: input.topic,
    question: input.question,
    language: input.language,
    strategy: strategySelection.selectedAdaptiveStrategy,
    decision: syncedDecision,
    visualPlan,
    misconceptionDiagnosis,
    devicePerformance: input.devicePerformance ?? null,
    stepTitle: input.lessonContext?.stepTitle,
    boardContent: input.lessonContext?.boardContent,
  });

  // 8. Wave 5.5 Understanding Verification — 6-Level Probes & Anti-Gaming Mastery Audit
  const verificationReport = buildStudentUnderstandingReport({
    classNumber,
    subject: input.subject,
    subjectSlug: input.subjectSlug,
    chapter: input.chapter,
    chapterSlug: input.chapterSlug,
    topic: input.topic,
    question: input.question,
    language: input.language,
    decision: syncedDecision,
    answerEvaluation: input.answerEvaluation ?? null,
    misconceptionDiagnosis,
    interactiveDemoPlan,
    trustedPriorMissCount: input.trustedPriorMissCount ?? null,
    trustedDistinctMissSessions: input.trustedDistinctMissSessions ?? null,
    trustedRecentAccuracyPct: input.trustedRecentAccuracyPct ?? null,
    trustedVerifiedCorrectQuestionHashes:
      input.trustedVerifiedCorrectQuestionHashes ?? [],
    trustedVerifiedCorrectSessions: input.trustedVerifiedCorrectSessions ?? null,
    trustedTotalVerifiedAttempts: input.trustedTotalVerifiedAttempts ?? null,
    trustedTotalVerifiedCorrect: input.trustedTotalVerifiedCorrect ?? null,
    trustedUnresolvedHighConfidenceMiss:
      input.trustedUnresolvedHighConfidenceMiss ?? false,
    ignoredUnverifiedEventsCount: input.ignoredUnverifiedEventsCount ?? 0,
    nonEvidenceSignals: input.nonEvidenceSignals,
    assessmentTokenVerified: input.assessmentTokenVerified,
  });

  return {
    decision: syncedDecision,
    diagnostic,
    adaptivePlan,
    misconceptionDiagnosis,
    interactiveDemoPlan,
    verificationReport,
    teacherMemorySnapshot: resolvedTeacherMemory,
  };
}

/**
 * Formats Wave 5.2 adaptation controls, visual guidance, guided-dialogue
 * constraints, Wave 5.3 misconception intelligence, Wave 5.4 interactive
 * teaching, Wave 5.5 verification, and Wave 5.6 teacher memory for prompts.
 */
export function buildAdaptiveExplanationPromptBlock(
  plan: AdaptiveExplanationPlan,
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null,
  interactiveDemoPlan?: InteractiveDemoPlan | null,
  verificationReport?: StudentUnderstandingReport | null,
  teacherMemorySnapshot?: TeacherMemorySnapshot | null
): string {
  const { strategySelection, adaptationProfile, visualPlan, dialoguePlan } = plan;
  const wave53Block = misconceptionDiagnosis
    ? buildMisconceptionPromptBlock(misconceptionDiagnosis)
    : "";
  const wave54Block = interactiveDemoPlan
    ? buildInteractiveTeachingPromptBlock(interactiveDemoPlan)
    : "";
  const wave55Block = verificationReport
    ? buildVerificationPromptBlock(verificationReport)
    : "";
  const wave56Block = teacherMemorySnapshot
    ? buildTeacherMemoryPromptBlock(teacherMemorySnapshot)
    : "";

  return `
Wave 5.2 Adaptive Explanation Contract (MUST FOLLOW STRICTLY):
- Adaptive Strategy: ${strategySelection.selectedAdaptiveStrategy} (modality: ${strategySelection.modalityGroup})${
    strategySelection.modalityChanged && strategySelection.previousStrategy
      ? ` — PIVOTED from failed "${strategySelection.previousStrategy}" (${strategySelection.previousModalityGroup}); explain using a genuinely different modality, do NOT repeat phrasing!`
      : ""
  }
- Adaptation Profile (9 Controls):
  * Class Band & Vocabulary: ${adaptationProfile.classBand} / ${adaptationProfile.vocabularyComplexity}
  * Sentence Length: ${adaptationProfile.sentenceLength} (aim <= ${adaptationProfile.maxWordsPerSentence} words per sentence)
  * Depth & Step Limit: ${adaptationProfile.explanationDepth} (max ${adaptationProfile.maxSteps} atomic steps)
  * Example Difficulty & Pacing: ${adaptationProfile.exampleDifficulty} / ${adaptationProfile.pacing}
  * Guidance & Math Notation: ${adaptationProfile.guidanceLevel} / ${adaptationProfile.mathematicalNotationStyle}
  * Visual vs Verbal Balance: ${adaptationProfile.visualVsVerbalBalance}
- Educational Accuracy Invariants (NEVER distort when simplifying):
${adaptationProfile.accuracyInvariants.map((inv) => `  * ${inv}`).join("\n")}
- Contextual Visual Teaching:
  * Visual Needed: ${visualPlan.visualNeeded ? "YES" : "NO (decorative visuals suppressed)"} (${visualPlan.modality})
  * Board Directive: ${visualPlan.boardDirective}${
    visualPlan.simulationId
      ? `\n  * Verified Interactive Lab: "${visualPlan.simulationTitle}" [${visualPlan.simulationId}]`
      : ""
  }${visualPlan.fallbackNote ? `\n  * Fallback Note: ${visualPlan.fallbackNote}` : ""}
- Guided Teaching Dialogue (Stage: ${dialoguePlan.currentStage} -> Next: ${dialoguePlan.nextExpectedStage}):
  * Focus strictly on ONE manageable concept: "${dialoguePlan.singleFocusConcept}"
  * Reveal Final Answer Now: ${
    dialoguePlan.revealAnswerNow
      ? "YES (show clearly and verify understanding before advancing)"
      : "NO — DO NOT DUMP THE FINAL ANSWER! Give a crisp hint and invite the student to reason through the next step."
  }
  * NEVER ask generic empty checks like "Do you understand?", "Is that clear?", or "Samajh aaya?".
${
  dialoguePlan.meaningfulQuestion
    ? `  * Preferred Concept-Anchored Check: ${dialoguePlan.meaningfulQuestion}`
    : "  * Student already demonstrated understanding — celebrate concisely and offer an optional extension, NOT a confusion check."
}
${
  plan.continuity.languageSwitchedMidExplanation
    ? `  * Mid-Explanation Language Continuity: Continue seamlessly in ${plan.continuity.language} from stage "${dialoguePlan.currentStage}" without resetting topic progress, strategy, or prior reasoning.`
    : ""
}${wave53Block}${wave54Block}${wave55Block}${wave56Block}
`;
}

/**
 * Module G — Adaptive Deterministic Fallback (Wave 5.2).
 *
 * Used whenever Gemini is unavailable, times out, returns malformed JSON, or
 * fails schema validation. Preserves class-level personalization, guided
 * dialogue non-answer-dumping rules, verified visual directives, multilingual
 * continuity, and strict non-fabrication of understanding or mastery.
 */
export function buildAdaptiveDeterministicFallback(params: {
  topic: string;
  subject: string;
  language: LessonLanguage;
  decision: TeachingDecision;
  adaptivePlan: AdaptiveExplanationPlan;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  lessonContext?: AdaptiveTutorLessonContext;
  misconceptionContext?: AdaptiveTutorMisconceptionContext;
  misconceptionDiagnostic?: MisconceptionDiagnosticHint | null;
}): {
  answer: string;
  drawing: { type: "none" };
  boardInstruction: string;
  animation: string;
  continueLesson: boolean;
  strategyUsed: TeachingStrategy;
  strategyLabel: string;
  microCheck?: { question: string; hint: string };
} {
  const {
    topic,
    language,
    decision,
    adaptivePlan,
    misconceptionDiagnosis,
    lessonContext,
    misconceptionContext,
  } = params;
  const { strategySelection, adaptationProfile, visualPlan, dialoguePlan } =
    adaptivePlan;

  const strategyUsed = strategySelection.canonicalStrategy;
  const adaptiveName: AdaptiveStrategyName =
    strategySelection.selectedAdaptiveStrategy;
  const strategyLabel = getStrategyLabel(strategyUsed, language);
  const focus = dialoguePlan.singleFocusConcept || lessonContext?.stepTitle || topic;
  const formulaReminder =
    decision.preservedFormulas.length > 0
      ? decision.preservedFormulas.slice(0, 2).join(", ")
      : "";
  const formulaSuffix = formulaReminder
    ? language === "Hindi"
      ? ` (${formulaReminder} को सटीक रखें।)`
      : language === "Hinglish"
        ? ` (${formulaReminder} ko exact rakhein.)`
        : ` (Keep ${formulaReminder} exact.)`
    : "";

  const visualCue = visualPlan.simulationTitle
    ? language === "Hindi"
      ? ` आप बोर्ड पर "${visualPlan.simulationTitle}" में इसे खुद आज़मा सकते हैं।`
      : language === "Hinglish"
        ? ` Aap board par "${visualPlan.simulationTitle}" mein ise khud try karke dekh sakte hain.`
        : ` You can test this directly in "${visualPlan.simulationTitle}" on your board.`
    : "";

  // Case 1: Demonstrated understanding — affirm without fabricating extra claims or confusion checks
  if (decision.misconceptionState === "demonstrated_understanding") {
    const answer =
      language === "Hindi"
        ? `बहुत बढ़िया! आपने "${focus}" के पीछे का सही नियम और तर्क स्पष्ट रूप से दिखाया है।${formulaSuffix}${visualCue}`
        : language === "Hinglish"
          ? `Bahut badhiya! Aapne "${focus}" ke peeche ka exact rule aur reasoning clearly dikhaya hai.${formulaSuffix}${visualCue}`
          : `Well reasoned! You clearly demonstrated the governing rule behind "${focus}".${formulaSuffix}${visualCue}`;
    return {
      answer,
      drawing: { type: "none" },
      boardInstruction: visualPlan.boardDirective,
      animation: "none",
      continueLesson: true,
      strategyUsed,
      strategyLabel,
    };
  }

  // Case 2: Active answer evaluation (strict non-answer-dumping when revealAnswerNow === false!)
  if (misconceptionContext) {
    const isCorrect = resolveAuthoritativeCorrectness({
      question: misconceptionContext.question,
      studentAnswer: misconceptionContext.studentAnswer,
      correctAnswer: misconceptionContext.correctAnswer,
    }).isCorrect;

    const affirmedPart = decision.preservedCorrectParts[0]
      ? `${decision.preservedCorrectParts[0]} `
      : "";
    const firstMistake = lessonContext?.commonMistakes?.[0];

    let answer: string;
    if (isCorrect) {
      answer =
        language === "Hindi"
          ? `आपका उत्तर "${misconceptionContext.correctAnswer}" सही है — आगे बढ़ने से पहले आइए एक छोटे कदम में इसके पीछे का नियम पक्का करें।${formulaSuffix}`
          : language === "Hinglish"
            ? `Aapka answer "${misconceptionContext.correctAnswer}" sahi hai — aage badhne se pehle ek chhote step mein iske peeche ka rule pakka kar lete hain.${formulaSuffix}`
            : `Your answer "${misconceptionContext.correctAnswer}" is right — before moving on, let's verify the exact rule that produces it.${formulaSuffix}`;
    } else if (!dialoguePlan.revealAnswerNow) {
      // Guided non-answer-dumping mode (careless slip, insufficient evidence, or first-attempt counterexample)
      const guidedCounterexample =
        misconceptionDiagnosis?.correctionPlan.stage === "counterexample_and_demo" &&
        misconceptionDiagnosis.correctionPlan.counterexample
          ? ` ${misconceptionDiagnosis.correctionPlan.counterexample}`
          : "";
      answer =
        language === "Hindi"
          ? `${affirmedPart ? "आपकी शुरुआती सोच सही दिशा में है। " : ""}सीधे अंतिम उत्तर देखने के बजाय आइए एक छोटे संकेत से खुद जाँचें: ${dialoguePlan.targetedHint ?? `"${focus}" के मुख्य नियम को दी गई जानकारी पर लगाएँ।`}${guidedCounterexample}${formulaSuffix}${visualCue}`
          : language === "Hinglish"
            ? `${affirmedPart ? "Aapka basic approach sahi track par hai. " : ""}Seedha final answer dekhne ke bajay ek chhote hint se khud try karte hain: ${dialoguePlan.targetedHint ?? `"${focus}" ke main rule ko given values par apply kijiye.`}${guidedCounterexample}${formulaSuffix}${visualCue}`
            : `${affirmedPart}Instead of jumping straight to the final answer, let's trace one quick hint together: ${dialoguePlan.targetedHint ?? `link the given values directly to the core rule of "${focus}".`}${guidedCounterexample}${formulaSuffix}${visualCue}`;
    } else {
      // Scaffolded misconception repair (confirmed/likely misconception or repeated stall)
      const pivotNote =
        strategySelection.modalityChanged && strategySelection.previousStrategy
          ? language === "Hindi"
            ? "आइए इसे बिल्कुल नए तरीके से देखें: "
            : language === "Hinglish"
              ? "Chaliye isse ek naye angle se dekhte hain: "
              : "Let's look at this through a fresh approach: "
          : "";
      const prereqCue =
        decision.requiresPrerequisiteRevision && decision.prerequisiteTarget
          ? language === "Hindi"
            ? ` पहले कक्षा ${decision.prerequisiteTarget.classNumber} के "${decision.prerequisiteTarget.chapterName}" की बुनियाद याद करें।`
            : language === "Hinglish"
              ? ` Pehle Class ${decision.prerequisiteTarget.classNumber} ke "${decision.prerequisiteTarget.chapterName}" ka basic idea recall karein.`
              : ` First let's briefly refresh Class ${decision.prerequisiteTarget.classNumber} "${decision.prerequisiteTarget.chapterName}".`
          : "";

      const counterexampleSuffix = misconceptionDiagnosis?.correctionPlan.counterexample
        ? ` ${misconceptionDiagnosis.correctionPlan.counterexample}`
        : "";

      answer =
        language === "Hindi"
          ? `${pivotNote}"${misconceptionContext.studentAnswer}" चुनना सामान्य भ्रम है।${prereqCue}${counterexampleSuffix} "${focus}" के मुख्य नियम के अनुसार "${misconceptionContext.correctAnswer}" सही बैठता है।${firstMistake ? ` ${firstMistake.correctApproach}` : ""}${formulaSuffix}${visualCue}`
          : language === "Hinglish"
            ? `${pivotNote}"${misconceptionContext.studentAnswer}" choose karna common confusion hai.${prereqCue}${counterexampleSuffix} "${focus}" ke core rule ke according "${misconceptionContext.correctAnswer}" sahi baithta hai.${firstMistake ? ` ${firstMistake.correctApproach}` : ""}${formulaSuffix}${visualCue}`
            : `${affirmedPart}${pivotNote}Choosing "${misconceptionContext.studentAnswer}" is a very common mix-up.${prereqCue}${counterexampleSuffix} By the core rule of "${focus}", "${misconceptionContext.correctAnswer}" is the valid result.${firstMistake ? ` ${firstMistake.correctApproach}` : ""}${formulaSuffix}${visualCue}`;
    }

    const cleanQuestion = sanitizeOrReplaceMicroCheck({
      candidateQuestion:
        misconceptionDiagnosis?.correctionPlan.stage === "counterexample_and_demo" ||
        misconceptionDiagnosis?.correctionPlan.stage === "independent_retry_required"
          ? misconceptionDiagnosis.correctionPlan.independentRetryPrompt ??
            dialoguePlan.meaningfulQuestion
          : dialoguePlan.meaningfulQuestion,
      fallbackQuestion: decision.diagnosticQuestion,
      topic: focus,
      strategy: adaptiveName,
      language,
      preservedFormulas: decision.preservedFormulas,
    });

    return {
      answer,
      drawing: { type: "none" },
      boardInstruction: visualPlan.boardDirective,
      animation: "none",
      continueLesson: true,
      strategyUsed,
      strategyLabel,
      microCheck: {
        question: cleanQuestion,
        hint:
          dialoguePlan.targetedHint ??
          firstMistake?.correctApproach ??
          (language === "Hindi"
            ? "बोर्ड पर लिखे मुख्य नियम से जोड़ें।"
            : language === "Hinglish"
              ? "Board par likhe main rule se connect kijiye."
              : "Connect the given values back to the core rule."),
      },
    };
  }

  // Case 3: Open explanation tailored to class band, step budget, and selected Wave 5.2 strategy
  const isYoungLearner =
    adaptationProfile.classBand === "primary_early" ||
    adaptationProfile.classBand === "primary_upper";
  const stepBudget = adaptationProfile.maxSteps;

  const strategyTemplatesEn: Record<AdaptiveStrategyName, string> = {
    simple_explanation: isYoungLearner
      ? `Let's keep "${focus}" super tiny and clear. Look at just one thing: what "${focus}" does in everyday life. Everything else builds from that one idea.${formulaSuffix}`
      : `Let's simplify "${focus}" without losing accuracy: focus on its single core rule first, then apply it cleanly to one small example.${formulaSuffix}`,
    visual_analogy: `Picture "${focus}" with an everyday visual model — like equal slices or a balanced scale — so you can see *why* the rule works before using symbols.${formulaSuffix}${visualCue}`,
    visual_diagram: `Let's map "${focus}" visually: trace what is given, connect each label to the rule, and watch how changing one part changes the result.${formulaSuffix}${visualCue}`,
    worked_example: `Let's solve one clean mini-example of "${focus}" in ${stepBudget} short lines: (1) list what is given, (2) apply the exact rule, and (3) check the units and final value.${formulaSuffix}`,
    guided_discovery: `Let's discover the rule behind "${focus}" together instead of memorizing it: notice what stays fixed and what changes in one tiny case on the board.${formulaSuffix}${visualCue}`,
    step_by_step_scaffolding: `Let's break "${focus}" into ${stepBudget} bite-sized steps: Step 1 identifies the given values; Step 2 applies the exact NCERT relation; Step 3 verifies the result.${formulaSuffix}`,
    real_world_application: `Think of "${focus}" in daily Indian life — like ₹ change at a shop, sharing food equally, or checking household electric appliances — to see why this rule matters.${formulaSuffix}`,
    concept_comparison: `Let's separate "${focus}" cleanly from the idea students mix it up with: compare what "${focus}" actually measures versus the common trap side by side.${formulaSuffix}`,
  };

  const strategyTemplatesHi: Record<AdaptiveStrategyName, string> = {
    simple_explanation: `"${focus}" को बहुत सरल शब्दों में समझें — पहले सिर्फ एक मुख्य नियम पर ध्यान दें, फिर उसे छोटे उदाहरण पर लगाएँ।${formulaSuffix}`,
    visual_analogy: `"${focus}" को एक रोज़मर्रा के दृश्य उदाहरण की तरह सोचिए (जैसे बराबर टुकड़े या तराज़ू), ताकि नियम आँखों के सामने साफ़ दिखे।${formulaSuffix}${visualCue}`,
    visual_diagram: `आइए "${focus}" को चित्र/मॉडल से समझें: पहले दी गई जानकारी देखें, फिर हर हिस्से को नियम से जोड़कर परिणाम जाँचें।${formulaSuffix}${visualCue}`,
    worked_example: `आइए "${focus}" का एक छोटा उदाहरण ${stepBudget} आसान चरणों में हल करें: (1) दी गई जानकारी लिखें, (2) सटीक नियम लगाएँ, (3) उत्तर और इकाई जाँचें।${formulaSuffix}`,
    guided_discovery: `आइए "${focus}" का नियम रटने के बजाय खुद खोजें — एक छोटे उदाहरण में एक मान बदलकर देखें कि क्या बदलता है और क्या समान रहता है।${formulaSuffix}${visualCue}`,
    step_by_step_scaffolding: `"${focus}" को ${stepBudget} छोटे चरणों में बाँटें: पहला चरण दी गई राशियाँ पहचानता है, दूसरा सटीक संबंध लगाता है, और तीसरा उत्तर की पुष्टि करता है।${formulaSuffix}`,
    real_world_application: `"${focus}" को दैनिक जीवन से जोड़िए — जैसे दुकान पर ₹ का हिसाब, बराबर हिस्से बाँटना, या घर के उपकरणों का उपयोग।${formulaSuffix}`,
    concept_comparison: `"${focus}" की तुलना उस विचार से करें जिससे अक्सर भ्रम होता है — दोनों का मुख्य अंतर साफ़ दिखते ही नियम पक्का हो जाएगा।${formulaSuffix}`,
  };

  const strategyTemplatesHinglish: Record<AdaptiveStrategyName, string> = {
    simple_explanation: `"${focus}" ko bilkul simple language mein dekhte hain — pehle sirf ek core rule samjhein, phir chhote example par apply karein.${formulaSuffix}`,
    visual_analogy: `"${focus}" ko ek daily visual model ki tarah imagine kijiye (jaise equal slices ya balance scale) taaki rule bina ratta maare click kare.${formulaSuffix}${visualCue}`,
    visual_diagram: `Chaliye "${focus}" ko visual diagram par map karte hain: given values dekhein, rule se link karein, aur effect trace karein.${formulaSuffix}${visualCue}`,
    worked_example: `Chaliye "${focus}" ka ek chhota worked example ${stepBudget} clean steps mein solve karte hain: (1) given likhein, (2) exact rule lagayein, (3) final answer aur unit check karein.${formulaSuffix}`,
    guided_discovery: `Chaliye "${focus}" ka pattern khud discover karte hain — board ke tiny example mein ek value badalkar dekhein kya change hota hai.${formulaSuffix}${visualCue}`,
    step_by_step_scaffolding: `"${focus}" ko ${stepBudget} chhote steps mein solve karte hain: Step 1 given pehchanein, Step 2 exact NCERT relation lagayein, Step 3 result verify karein.${formulaSuffix}`,
    real_world_application: `"${focus}" ko daily Indian life se jodiye — jaise shop par ₹ change, equal snacks sharing, ya ghar ke appliances.${formulaSuffix}`,
    concept_comparison: `"${focus}" ko uske commonly confused concept ke saath side-by-side compare karte hain — exact difference turant clear ho jayega.${formulaSuffix}`,
  };

  const answer =
    language === "Hindi"
      ? strategyTemplatesHi[adaptiveName]
      : language === "Hinglish"
        ? strategyTemplatesHinglish[adaptiveName]
        : strategyTemplatesEn[adaptiveName];

  const cleanQuestion = sanitizeOrReplaceMicroCheck({
    candidateQuestion: dialoguePlan.meaningfulQuestion,
    fallbackQuestion: decision.diagnosticQuestion,
    topic: focus,
    strategy: adaptiveName,
    language,
    preservedFormulas: decision.preservedFormulas,
  });

  return {
    answer,
    drawing: { type: "none" },
    boardInstruction: visualPlan.boardDirective,
    animation: "none",
    continueLesson: true,
    strategyUsed,
    strategyLabel,
    microCheck: {
      question: cleanQuestion,
      hint:
        dialoguePlan.targetedHint ??
        (language === "Hindi"
          ? "बोर्ड पर पहले चरण से शुरुआत करें।"
          : language === "Hinglish"
            ? "Board ke pehle step se start kijiye."
            : "Start from the first given value on the board."),
    },
  };
}
