import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type {
  AnswerEvaluationInput,
  DiagnosticAssessment,
  TeachingDecision,
} from "./schemas";
import {
  guidedDialoguePlanSchema,
  type AdaptiveStrategyName,
  type DialogueContextInput,
  type ExplanationAdaptationProfile,
  type GuidedDialoguePlan,
  type GuidedDialogueStage,
} from "./adaptiveExplanationSchemas";

/**
 * Module D — Guided Teaching Dialogue State Machine (Wave 5.2) &
 * Module F — Language-Independent Dialogue Continuity.
 *
 * Implements the 8-stage teaching conversation flow:
 * 1. identify_difficulty
 * 2. explain_one_concept
 * 3. ask_meaningful_question
 * 4. provide_targeted_hint
 * 5. invite_student_reasoning
 * 6. analyze_with_trusted_evidence
 * 7. switch_strategy_on_stall
 * 8. verify_before_progressing
 *
 * Guarantees:
 * - Never dumps the final answer when guided reasoning is more appropriate.
 * - Rejects empty/generic prompts ("Do you understand?", "Samajh aaya?", "Clear?").
 * - Preserves topic, reasoning, diagnostic evidence, strategy, and stage across
 *   English <-> Hindi <-> Hinglish language switches.
 */

const GENERIC_EMPTY_CHECK_RE =
  /^(?:(?:do|did)\s+you\s+understand|is\s+(?:that|this|it|everything)\s+clear|got\s+it|makes?\s+sense|any\s+(?:questions?|doubts?)|are\s+you\s+(?:clear|with\s+me)|okay\s*\??|understand\s*\??|(?:क्या\s*)?(?:आप\s*)?(?:समझ\s*(?:आया|गए|गई|में\s*आया)|साफ़\s*है|कोई\s*(?:शंका|सवाल|डाउट)\s*है?)|(?:kya\s+)?(?:aapko\s+)?(?:samajh\s+(?:aaya|aa\s+gaya|gaye)|clear\s+hai|koi\s+doubt\s+hai?))[.!?।\s]*$/i;

export function isGenericEmptyCheckQuestion(question: string | null | undefined): boolean {
  const q = (question ?? "").trim();
  if (q.length < 8) return true;
  return GENERIC_EMPTY_CHECK_RE.test(q);
}

function buildMeaningfulCheckQuestion(params: {
  topic: string;
  strategy: AdaptiveStrategyName;
  language: LessonLanguage;
  preservedFormulas: ReadonlyArray<string>;
  requiresReasoningVerification: boolean;
  studentAnswer?: string;
  correctAnswer?: string;
}): string {
  const {
    topic,
    strategy,
    language,
    preservedFormulas,
    requiresReasoningVerification,
    studentAnswer,
    correctAnswer,
  } = params;
  const formulaTag = preservedFormulas[0] ? ` (${preservedFormulas[0]})` : "";

  if (requiresReasoningVerification && correctAnswer) {
    if (language === "Hindi") {
      return `अपने शब्दों में एक वाक्य में बताइए: "${topic}"${formulaTag} के नियम से "${correctAnswer}" कैसे मिलता है?`;
    }
    if (language === "Hinglish") {
      return `Apne words mein ek line mein batayiye: "${topic}"${formulaTag} ke rule se "${correctAnswer}" kaise aata hai?`;
    }
    return `In one short sentence, how does the rule for "${topic}"${formulaTag} lead specifically to "${correctAnswer}"?`;
  }

  if (studentAnswer && correctAnswer && studentAnswer !== correctAnswer) {
    if (language === "Hindi") {
      return `आप "${studentAnswer}" तक किस एक चरण या नियम से पहुँचे? वह एक कदम साझा करें।`;
    }
    if (language === "Hinglish") {
      return `Aap "${studentAnswer}" tak kis ek step ya rule se pahunche? Bas wahi ek step batayiye.`;
    }
    return `Which exact step or rule led you to "${studentAnswer}"? Share that one step so we can inspect it together.`;
  }

  if (strategy === "concept_comparison") {
    if (language === "Hindi") {
      return `"${topic}" में कौन-सी एक मुख्य बात इसे अक्सर भ्रम पैदा करने वाले दूसरे विचार से अलग करती है?`;
    }
    if (language === "Hinglish") {
      return `"${topic}" ka kaunsa ek main difference ise commonly confused concept se alag banata hai?`;
    }
    return `What is the one key difference that separates "${topic}" from the idea students often mix it up with?`;
  }

  if (strategy === "worked_example" || strategy === "step_by_step_scaffolding") {
    if (language === "Hindi") {
      return `"${topic}"${formulaTag} को हल करते समय सबसे पहला कदम क्या होगा और क्यों?`;
    }
    if (language === "Hinglish") {
      return `"${topic}"${formulaTag} solve karte waqt sabse pehla step kya hoga aur kyun?`;
    }
    return `When solving a "${topic}"${formulaTag} problem, what is the very first step you would take and why?`;
  }

  if (language === "Hindi") {
    return `यदि हम "${topic}"${formulaTag} में एक मान बदल दें, तो परिणाम कैसे बदलेगा — एक छोटा उदाहरण देकर बताइए।`;
  }
  if (language === "Hinglish") {
    return `Agar hum "${topic}"${formulaTag} mein ek value change karein, to result kaise badlega — ek chhota example bataiye?`;
  }
  return `If we change one value in "${topic}"${formulaTag}, how would the result change? Try predicting with one tiny example.`;
}

/**
 * Guarantees Mika never outputs generic empty checks like "Do you understand?".
 * Replaces any lazy check with a concept-anchored meaningful question.
 */
export function sanitizeOrReplaceMicroCheck(params: {
  candidateQuestion?: string | null;
  fallbackQuestion?: string | null;
  topic: string;
  strategy: AdaptiveStrategyName;
  language: LessonLanguage;
  preservedFormulas?: ReadonlyArray<string>;
}): string {
  const candidate = (params.candidateQuestion ?? "").trim();
  if (candidate && !isGenericEmptyCheckQuestion(candidate)) {
    return candidate;
  }
  const fallback = (params.fallbackQuestion ?? "").trim();
  if (fallback && !isGenericEmptyCheckQuestion(fallback)) {
    return fallback;
  }
  return buildMeaningfulCheckQuestion({
    topic: params.topic,
    strategy: params.strategy,
    language: params.language,
    preservedFormulas: params.preservedFormulas ?? [],
    requiresReasoningVerification: false,
  });
}

function buildTargetedHint(params: {
  topic: string;
  language: LessonLanguage;
  preservedFormulas: ReadonlyArray<string>;
  preservedCorrectPart?: string | null;
  likelyGap?: string | null;
}): string {
  const formulaCue = params.preservedFormulas[0]
    ? ` (${params.preservedFormulas[0]})`
    : "";

  if (params.language === "Hindi") {
    if (params.preservedCorrectPart) {
      return `संकेत: आपकी मूल विधि सही दिशा में है — अब केवल "${params.topic}"${formulaTagOrEmpty(formulaCue)} की एक गणना या शर्त दोबारा जाँचें।`;
    }
    return `संकेत: "${params.topic}"${formulaTagOrEmpty(formulaCue)} में पहले दी गई दोनों राशियाँ पहचानें और देखें कि उनके बीच कौन-सा संबंध लागू होता है।`;
  }

  if (params.language === "Hinglish") {
    if (params.preservedCorrectPart) {
      return `Hint: Aapka base method sahi track par hai — bas "${params.topic}"${formulaTagOrEmpty(formulaCue)} ke ek calculation ya condition step ko re-check kijiye.`;
    }
    return `Hint: "${params.topic}"${formulaTagOrEmpty(formulaCue)} mein pehle given values identify kijiye aur dekhiye unke beech kaunsa exact relation lagta hai.`;
  }

  if (params.preservedCorrectPart) {
    return `Hint: Your core setup is already on track — re-check just the single arithmetic or boundary step in "${params.topic}"${formulaTagOrEmpty(formulaCue)}.`;
  }
  if (params.likelyGap) {
    return `Hint: Pause and test your rule against a tiny concrete case in "${params.topic}"${formulaTagOrEmpty(formulaCue)} before locking the final answer.`;
  }
  return `Hint: Identify what is given in "${params.topic}"${formulaTagOrEmpty(formulaCue)} first, then link it to the single governing rule.`;
}

function formulaTagOrEmpty(s: string): string {
  return s;
}

/**
 * Computes the deterministic 8-stage Guided Teaching Dialogue plan for the turn.
 */
export function planGuidedTeachingDialogue(params: {
  decision: TeachingDecision;
  diagnostic: DiagnosticAssessment | null;
  strategy: AdaptiveStrategyName;
  adaptationProfile: ExplanationAdaptationProfile;
  language: LessonLanguage;
  topic: string;
  stepTitle?: string;
  failedStrategies: ReadonlyArray<string>;
  priorDialogueContext?: DialogueContextInput | null;
  answerEvaluation?: AnswerEvaluationInput | null;
  fallbackLanguageIndependentKey: string;
}): GuidedDialoguePlan {
  const {
    decision,
    diagnostic,
    strategy,
    language,
    topic,
    stepTitle,
    failedStrategies,
    priorDialogueContext,
    answerEvaluation,
  } = params;

  const languageIndependentKey =
    priorDialogueContext?.languageIndependentKey?.trim() ||
    params.fallbackLanguageIndependentKey;

  const dialogueTurnNumber = Math.min(
    25,
    Math.max(1, (priorDialogueContext?.attemptCountOnConcept ?? 0) + 1)
  );

  const languageSwitchPreserved = Boolean(
    priorDialogueContext?.previousLanguage &&
      priorDialogueContext.previousLanguage !== language
  );

  const preservedStudentReasoning =
    answerEvaluation?.studentReasoning?.trim() ||
    priorDialogueContext?.preservedReasoning?.trim() ||
    null;

  const singleFocusConcept = (stepTitle || topic).slice(0, 220);

  // 1. Verified understanding -> complete verification gate, do NOT ask confusion question
  if (decision.misconceptionState === "demonstrated_understanding") {
    return guidedDialoguePlanSchema.parse({
      currentStage: "verify_before_progressing",
      nextExpectedStage: "verify_before_progressing",
      singleFocusConcept,
      revealAnswerNow: true,
      verificationRequiredBeforeProgress: false,
      targetedHint: null,
      meaningfulQuestion: null,
      dialogueTurnNumber,
      languageIndependentKey,
      preservedStudentReasoning,
      languageSwitchPreserved,
    });
  }

  let currentStage: GuidedDialogueStage;
  let nextExpectedStage: GuidedDialogueStage;
  let revealAnswerNow: boolean;
  const verificationRequiredBeforeProgress = true;

  // 2. Active strategy stall / failed previous explanation -> switch_strategy_on_stall
  if (failedStrategies.length > 0) {
    currentStage = "switch_strategy_on_stall";
    nextExpectedStage = "invite_student_reasoning";
    // After a prior explanation failed, show a clear scaffolded bridge or worked step, then verify
    revealAnswerNow =
      strategy === "worked_example" || strategy === "step_by_step_scaffolding";
  } else if (priorDialogueContext?.hintRequested) {
    currentStage = "provide_targeted_hint";
    nextExpectedStage = "invite_student_reasoning";
    revealAnswerNow = false;
  } else if (diagnostic && decision.misconceptionState === "possible_careless_error") {
    // Student's method is sound; guide with targeted hint instead of dumping answer immediately!
    currentStage = "provide_targeted_hint";
    nextExpectedStage = "verify_before_progressing";
    revealAnswerNow = false;
  } else if (diagnostic && decision.misconceptionState === "insufficient_evidence") {
    // Either correct answer with generic reasoning OR wrong vague answer -> invite reasoning first!
    currentStage =
      decision.difficultyType === "verification_needed"
        ? "verify_before_progressing"
        : "invite_student_reasoning";
    nextExpectedStage = "analyze_with_trusted_evidence";
    revealAnswerNow = false;
  } else if (
    diagnostic &&
    (decision.misconceptionState === "confirmed_misconception" ||
      decision.misconceptionState === "likely_misconception")
  ) {
    currentStage = "analyze_with_trusted_evidence";
    nextExpectedStage = "verify_before_progressing";
    // On confirmed misconception, clarify the rule clearly without skipping student verification
    revealAnswerNow = strategy === "worked_example" || strategy === "concept_comparison";
  } else if (dialogueTurnNumber === 1) {
    currentStage = "explain_one_concept";
    nextExpectedStage = "ask_meaningful_question";
    revealAnswerNow = strategy !== "guided_discovery";
  } else {
    currentStage = "ask_meaningful_question";
    nextExpectedStage = "invite_student_reasoning";
    revealAnswerNow = strategy === "worked_example";
  }

  const targetedHint = buildTargetedHint({
    topic: singleFocusConcept,
    language,
    preservedFormulas: decision.preservedFormulas,
    preservedCorrectPart: decision.preservedCorrectParts[0] ?? null,
    likelyGap: diagnostic?.likelyGap ?? null,
  });

  const meaningfulQuestion = sanitizeOrReplaceMicroCheck({
    candidateQuestion: decision.diagnosticQuestion,
    fallbackQuestion: buildMeaningfulCheckQuestion({
      topic: singleFocusConcept,
      strategy,
      language,
      preservedFormulas: decision.preservedFormulas,
      requiresReasoningVerification:
        decision.difficultyType === "verification_needed",
      studentAnswer: answerEvaluation?.studentAnswer,
      correctAnswer: answerEvaluation?.correctAnswer,
    }),
    topic: singleFocusConcept,
    strategy,
    language,
    preservedFormulas: decision.preservedFormulas,
  });

  return guidedDialoguePlanSchema.parse({
    currentStage,
    nextExpectedStage,
    singleFocusConcept,
    revealAnswerNow,
    verificationRequiredBeforeProgress,
    targetedHint,
    meaningfulQuestion,
    dialogueTurnNumber,
    languageIndependentKey,
    preservedStudentReasoning,
    languageSwitchPreserved,
  });
}
