import {
  detectConfusionSignal,
  STRATEGY_BY_ID,
} from "@/lib/ai/adaptiveTutor";
import { resolvePrerequisitesForChapter } from "@/lib/intelligence/prerequisiteGraph";
import {
  INTERACTIVE_SIMULATION_CATALOG,
  resolveInteractiveSimulationId,
} from "@/lib/simulations/simulationCatalog";
import {
  evaluateDiagnosticReasoning,
  extractPreservedFormulasAndNumbers,
  resolveAuthoritativeCorrectness,
} from "./diagnosticReasoning";
import {
  teachingDecisionSchema,
  type DiagnosticAssessment,
  type DifficultyType,
  type ExplanationComplexity,
  type MisconceptionState,
  type NextTeachingAction,
  type PrerequisiteTarget,
  type TeachingDecision,
  type TeachingEvidenceInput,
  type TeachingEvidenceItem,
  type VisualModality,
  type Wave5TeachingStrategy,
} from "./schemas";

type ClassCognitiveBand =
  | "primary_early"
  | "primary_upper"
  | "middle"
  | "secondary"
  | "senior_secondary";

export function parseClassNumber(className: string, explicitClassNumber?: number): number {
  if (
    typeof explicitClassNumber === "number" &&
    Number.isFinite(explicitClassNumber) &&
    explicitClassNumber >= 1 &&
    explicitClassNumber <= 12
  ) {
    return Math.round(explicitClassNumber);
  }
  const match = className.match(/\b(1[0-2]|[1-9])\b/);
  if (match) return Number(match[1]);
  return 6;
}

function getClassCognitiveBand(classNumber: number): ClassCognitiveBand {
  if (classNumber <= 3) return "primary_early";
  if (classNumber <= 5) return "primary_upper";
  if (classNumber <= 8) return "middle";
  if (classNumber <= 10) return "secondary";
  return "senior_secondary";
}

function buildToneDirective(
  classNumber: number,
  complexity: ExplanationComplexity,
  hasPartialCorrect: boolean
): string {
  const band = getClassCognitiveBand(classNumber);
  const partialNote = hasPartialCorrect
    ? " First explicitly affirm what the student already got right before addressing the single broken step."
    : "";

  switch (band) {
    case "primary_early":
      return `Use very short, playful, concrete Class ${classNumber} sentences with everyday objects (3 sentences max). Avoid heavy technical jargon.${partialNote}`;
    case "primary_upper":
      return `Use warm, clear Class ${classNumber} language with concrete everyday visuals and 3–4 short sentences.${partialNote}`;
    case "middle":
      return `Balance intuitive visual intuition with clean NCERT Class ${classNumber} terminology (${complexity} complexity). Keep it concise and structured.${partialNote}`;
    case "secondary":
      return `Provide precise CBSE Class ${classNumber} conceptual reasoning with exact NCERT formulas/units (${complexity} complexity) without bloated lecture text.${partialNote}`;
    case "senior_secondary":
      return `Provide rigorous CBSE Class ${classNumber} conceptual depth, exact definitions, and step-by-step logic (${complexity} complexity) while staying direct and clear.${partialNote}`;
  }
}

function detectExplicitIntentStrategy(
  question: string,
  blocked: Set<Wave5TeachingStrategy>
): { strategy: Wave5TeachingStrategy; reason: string } | null {
  const lower = question.toLowerCase();

  if (
    (/\b(prerequisite|basics|earlier class|foundation|before this|from scratch)\b/.test(lower) ||
      /(बुनियाद|पिछली कक्षा|बेसिक|शुरू से)/.test(question)) &&
    !blocked.has("prerequisite_revision")
  ) {
    return {
      strategy: "prerequisite_revision",
      reason: "Student asked to revisit foundational prerequisite concepts.",
    };
  }

  if (
    (/\b(discover|figure it out|let me guess|hint only|guide me|don'?t tell the answer)\b/.test(
      lower
    ) ||
      /(खुद समझना|संकेत दो|हिंट)/.test(question)) &&
    !blocked.has("guided_discovery")
  ) {
    return {
      strategy: "guided_discovery",
      reason: "Student asked for guided discovery rather than a direct lecture.",
    };
  }

  if (
    (/\b(compare|difference|versus|vs|confuse between)\b/.test(lower) ||
      /(अंतर|तुलना)/.test(question)) &&
    !blocked.has("conceptual_comparison")
  ) {
    return {
      strategy: "conceptual_comparison",
      reason: "Student asked to compare and contrast concepts directly.",
    };
  }

  if (
    (/\b(worked example|solve an example|show an example|sample problem|calculate|numerical)\b/.test(
      lower
    ) ||
      /(हल करके|उदाहरण हल|सवाल हल)/.test(question)) &&
    !blocked.has("worked_example")
  ) {
    return {
      strategy: "worked_example",
      reason: "Student requested a worked problem demonstration.",
    };
  }

  if (
    (/\b(step by step|step-by-step|walk me through|how to solve)\b/.test(lower) ||
      /(चरण|स्टेप बाय स्टेप)/.test(question)) &&
    !blocked.has("step_by_step")
  ) {
    return {
      strategy: "step_by_step",
      reason: "Student asked for an explicit step-by-step walkthrough.",
    };
  }

  if (
    (/\b(real[- ]life|daily life|application|everyday|where do we use)\b/.test(lower) ||
      /(दैनिक जीवन|रोज़मर्रा|उपयोग)/.test(question)) &&
    !blocked.has("real_life_story")
  ) {
    return {
      strategy: "real_life_story",
      reason: "Student asked for a real-world application.",
    };
  }

  if (
    (/\b(draw|diagram|visual|picture|graph|simulate|simulation|show me)\b/.test(lower) ||
      /(चित्र|दिखाओ|डायग्राम)/.test(question)) &&
    !blocked.has("diagram_model")
  ) {
    return {
      strategy: "diagram_model",
      reason: "Student asked for a visual or diagram-based explanation.",
    };
  }

  if (
    (/\b(analogy|like what|simpler|simple|easy)\b/.test(lower) ||
      /(सरल|आसान)/.test(question)) &&
    !blocked.has("visual_analogy")
  ) {
    return {
      strategy: "visual_analogy",
      reason: "Student asked for a simpler everyday analogy.",
    };
  }

  return null;
}

function inferOpenQuestionDifficulty(question: string): DifficultyType {
  const lower = question.toLowerCase();
  if (
    /\b(prerequisite|basics|foundation|earlier class|forgot how to)\b/.test(lower) ||
    /(बुनियाद|पिछली कक्षा|बेसिक)/.test(question)
  ) {
    return "prerequisite_gap";
  }
  if (
    /\b(how do i calculate|how to solve|step|formula|substitute|sign|simplif\w*|equation|multiply|divide|numerical)\b/.test(
      lower
    ) ||
    /(कैसे हल|गणना|सूत्र कैसे|समीकरण)/.test(question)
  ) {
    return "procedural";
  }
  if (
    /\b(why|what does .* mean|difference|confus\w*|understand|meaning|concept|how does .* work)\b/.test(
      lower
    ) ||
    /(क्यों|मतलब|अंतर|समझ नहीं|कैसे काम)/.test(question)
  ) {
    return "conceptual";
  }
  return "none";
}

function buildSimulationPromptForLanguage(
  title: string,
  challengePrompt: string,
  language: TeachingEvidenceInput["language"]
): string {
  if (language === "Hindi") {
    return `${title} में प्रयोग करके देखें: ${challengePrompt}`;
  }
  if (language === "Hinglish") {
    return `${title} mein khud try karke dekhein: ${challengePrompt}`;
  }
  return `Try this directly in ${title}: ${challengePrompt}`;
}

function pickVisualModality(params: {
  strategy: Wave5TeachingStrategy;
  hasSimulation: boolean;
  difficultyType: DifficultyType;
  misconceptionState: MisconceptionState;
}): VisualModality {
  const { strategy, hasSimulation, difficultyType, misconceptionState } = params;

  if (
    hasSimulation &&
    (strategy === "diagram_model" ||
      strategy === "guided_discovery" ||
      misconceptionState === "confirmed_misconception" ||
      misconceptionState === "likely_misconception" ||
      difficultyType === "conceptual")
  ) {
    return "interactive_simulation";
  }

  switch (strategy) {
    case "conceptual_comparison":
      return "comparison_table";
    case "worked_example":
    case "step_by_step":
    case "guided_practice":
      return "worked_board";
    case "diagram_model":
    case "prerequisite_revision":
      return hasSimulation ? "interactive_simulation" : "step_diagram";
    case "visual_analogy":
    case "real_life_story":
    case "simpler_breakdown":
      return "analogy_sketch";
    case "guided_discovery":
      return hasSimulation ? "interactive_simulation" : "step_diagram";
    case "guided_check":
      return "none";
  }
}

/**
 * Wave 5.1 Teaching Intelligence Engine.
 *
 * Synthesizes student mastery, diagnostic reasoning, prerequisite dependencies,
 * failed/tried/preferred strategies, class cognitive band, and existing interactive
 * simulations into a single Zod-validated TeachingDecision BEFORE any Gemini call.
 */
export function decideTeachingMove(input: TeachingEvidenceInput): {
  decision: TeachingDecision;
  diagnostic: DiagnosticAssessment | null;
} {
  const classNumber = parseClassNumber(input.className, input.classNumber);
  const triedStrategies = input.triedStrategies ?? [];
  const failedStrategies = input.failedStrategies ?? [];
  const preferredStrategies = input.preferredStrategies ?? [];
  const blocked = new Set<Wave5TeachingStrategy>([
    ...triedStrategies,
    ...failedStrategies,
  ]);
  const confusionDetected = detectConfusionSignal(input.question);

  const evidence: TeachingEvidenceItem[] = [];
  const preservedFormulas = extractPreservedFormulasAndNumbers(
    `${input.question} ${input.lessonContext?.boardContent ?? ""} ${input.answerEvaluation?.question ?? ""} ${input.answerEvaluation?.correctAnswer ?? ""}`
  );

  // Authoritative server-backed history (NEVER trust client-forged recentMistakesCount/timesMissed!)
  const trustedPriorMissCount =
    typeof input.trustedPriorMissCount === "number" &&
    Number.isFinite(input.trustedPriorMissCount)
      ? Math.max(0, Math.floor(input.trustedPriorMissCount))
      : 0;
  const trustedRecentAccuracyPct =
    typeof input.trustedRecentAccuracyPct === "number" &&
    Number.isFinite(input.trustedRecentAccuracyPct)
      ? input.trustedRecentAccuracyPct
      : null;

  // 1. Run conservative 5-state diagnostic reasoning if evaluating an answer
  const diagnostic = input.answerEvaluation
    ? evaluateDiagnosticReasoning({
        evaluation: input.answerEvaluation,
        language: input.language,
        topic: input.topic,
        subject: input.subject,
        trustedPriorMissCount,
        trustedRecentAccuracyPct,
        commonMistakes: input.commonMistakes,
      })
    : null;

  const misconceptionState: MisconceptionState =
    diagnostic?.misconceptionState ?? "insufficient_evidence";
  let diagnosisConfidence = diagnostic?.diagnosisConfidence ?? "low";
  let difficultyType: DifficultyType =
    diagnostic?.difficultyType ?? inferOpenQuestionDifficulty(input.question);

  if (diagnostic) {
    evidence.push(...diagnostic.evidence);
  } else {
    evidence.push({
      signal: confusionDetected ? "student_confusion_signal" : "active_topic_inquiry",
      weight: confusionDetected ? "strong" : "supporting",
      detail: confusionDetected
        ? `Student signaled confusion on "${input.topic}" (Class ${classNumber} ${input.subject}).`
        : `Student asked a concept question on "${input.topic}" (Class ${classNumber} ${input.subject}).`,
    });
  }

  if (input.masteryState) {
    evidence.push({
      signal: `mastery_state_${input.masteryState}`,
      weight: input.masteryState === "completed_unverified" ? "cautionary" : "supporting",
      detail: `Current topic mastery state is "${input.masteryState}".`,
    });
  }

  if (trustedRecentAccuracyPct !== null) {
    evidence.push({
      signal: "trusted_recent_assessment_accuracy",
      weight: trustedRecentAccuracyPct < 70 ? "cautionary" : "supporting",
      detail: `Trusted verified assessment accuracy is ${Math.round(trustedRecentAccuracyPct)}%.`,
    });
  }

  if (trustedPriorMissCount >= 2) {
    evidence.push({
      signal: "trusted_recurring_topic_mistakes",
      weight: "strong",
      detail: `${trustedPriorMissCount} unresolved/repeated mistakes verified in server history on this topic.`,
    });
  } else if ((input.recentMistakesCount ?? 0) >= 2) {
    evidence.push({
      signal: "untrusted_client_mistake_count_ignored",
      weight: "cautionary",
      detail: `Client reported ${input.recentMistakesCount} prior mistakes without trusted server backing; ignored for diagnostic escalation.`,
    });
  }

  if (failedStrategies.length > 0) {
    evidence.push({
      signal: "prior_strategy_did_not_click",
      weight: "strong",
      detail: `Previously unsuccessful strategies to switch away from: ${failedStrategies.join(", ")}.`,
    });
  }

  // 2. Resolve NCERT prerequisite foundations (reusing Wave 2 prerequisiteGraph.ts)
  const resolvedPrereqs =
    input.prerequisiteLinks && input.prerequisiteLinks.length > 0
      ? input.prerequisiteLinks
      : resolvePrerequisitesForChapter({
          classNumber,
          subjectSlug: input.subjectSlug ?? input.subject.toLowerCase().replace(/\s+/g, "-"),
          chapterSlug: input.chapterSlug ?? input.chapter.toLowerCase().replace(/\s+/g, "-"),
          chapterName: input.chapter,
          boardSlug: input.boardSlug ?? "cbse",
        });

  const weakPrereqGap = (input.prerequisiteGaps ?? []).find(
    (g) => g.status === "weak"
  );
  const unverifiedPrereqGap = (input.prerequisiteGaps ?? []).find(
    (g) => g.status === "unverified"
  );
  const primaryPrereqLink =
    weakPrereqGap?.prerequisite ??
    unverifiedPrereqGap?.prerequisite ??
    resolvedPrereqs[0] ??
    null;

  const strongStruggleForPrereq =
    Boolean(weakPrereqGap) ||
    difficultyType === "prerequisite_gap" ||
    (Boolean(primaryPrereqLink) &&
      (misconceptionState === "confirmed_misconception" ||
        failedStrategies.length >= 2 ||
        trustedPriorMissCount >= 2 ||
        (trustedRecentAccuracyPct !== null &&
          trustedRecentAccuracyPct < 55)));

  const requiresPrerequisiteRevision = Boolean(
    primaryPrereqLink && strongStruggleForPrereq
  );

  const prerequisiteTarget: PrerequisiteTarget | null =
    requiresPrerequisiteRevision && primaryPrereqLink
      ? {
          conceptLabel: primaryPrereqLink.conceptLabel,
          classNumber: primaryPrereqLink.classNumber,
          subjectName: primaryPrereqLink.subjectName,
          chapterName: primaryPrereqLink.chapterName,
          pedagogicalBasis: primaryPrereqLink.pedagogicalBasis,
          href: primaryPrereqLink.href,
        }
      : null;

  if (requiresPrerequisiteRevision && prerequisiteTarget) {
    difficultyType = "prerequisite_gap";
    diagnosisConfidence = diagnosisConfidence === "low" ? "moderate" : diagnosisConfidence;
    evidence.push({
      signal: "prerequisite_gap_triggered",
      weight: "strong",
      detail: `Revisit Class ${prerequisiteTarget.classNumber} "${prerequisiteTarget.chapterName}" (${prerequisiteTarget.conceptLabel}) to unblock "${input.chapter}".`,
    });
  }

  // 3. Resolve existing Wave 3 interactive simulation (NEVER create duplicates)
  const matchedSimId =
    input.activeSimulationId ??
    resolveInteractiveSimulationId({
      subjectName: input.subject,
      chapterName: input.chapter,
      topicName: input.topic,
      stepTitle: input.lessonContext?.stepTitle,
      boardContent: input.lessonContext?.boardContent,
      teacherSpeech: `${input.question} ${input.lessonContext?.stepSpeech ?? ""}`,
    });
  const matchedSimSpec = matchedSimId
    ? INTERACTIVE_SIMULATION_CATALOG[matchedSimId] ?? null
    : null;

  // 4. Select Adaptive Strategy with Failure-Aware Switching
  let selectedStrategy: Wave5TeachingStrategy;
  let strategySwitchReason: string | null = null;

  const isExplicitRequestUsable = Boolean(
    input.requestedStrategy &&
      STRATEGY_BY_ID[input.requestedStrategy] &&
      !failedStrategies.includes(input.requestedStrategy)
  );

  if (isExplicitRequestUsable && input.requestedStrategy) {
    selectedStrategy = input.requestedStrategy;
  } else {
    const intentMatch = detectExplicitIntentStrategy(input.question, blocked);
    if (intentMatch) {
      selectedStrategy = intentMatch.strategy;
      if (blocked.size > 0) {
        strategySwitchReason = `${intentMatch.reason} (avoiding previously tried: ${Array.from(blocked).join(", ")}).`;
      }
    } else if (
      requiresPrerequisiteRevision &&
      !blocked.has("prerequisite_revision")
    ) {
      selectedStrategy = "prerequisite_revision";
      strategySwitchReason = `Switched to Prerequisite Concept Revision (Class ${prerequisiteTarget!.classNumber} ${prerequisiteTarget!.chapterName}) because earlier attempts indicate a foundation gap.`;
    } else {
      // Determine modality-diverse candidate progression based on diagnosis & difficulty type
      let candidateOrder: Wave5TeachingStrategy[];

      if (misconceptionState === "demonstrated_understanding") {
        candidateOrder = [
          "guided_discovery",
          "worked_example",
          "real_life_story",
          "guided_practice",
          "conceptual_comparison",
        ];
      } else if (
        misconceptionState === "possible_careless_error" ||
        difficultyType === "procedural"
      ) {
        candidateOrder = [
          "worked_example",
          "step_by_step",
          "guided_practice",
          "guided_check",
          "diagram_model",
          "simpler_breakdown",
          "visual_analogy",
        ];
      } else if (
        misconceptionState === "confirmed_misconception" ||
        misconceptionState === "likely_misconception"
      ) {
        candidateOrder = matchedSimSpec
          ? [
              "diagram_model",
              "conceptual_comparison",
              "visual_analogy",
              "worked_example",
              "real_life_story",
              "guided_discovery",
              "step_by_step",
              "simpler_breakdown",
              "guided_check",
            ]
          : [
              "conceptual_comparison",
              "visual_analogy",
              "worked_example",
              "diagram_model",
              "real_life_story",
              "step_by_step",
              "guided_discovery",
              "simpler_breakdown",
              "guided_check",
            ];
      } else if (
        diagnostic &&
        misconceptionState === "insufficient_evidence"
      ) {
        // Conservative diagnostic mode: ask gently before over-explaining
        candidateOrder = [
          "guided_check",
          "visual_analogy",
          "simpler_breakdown",
          "diagram_model",
          "worked_example",
          "real_life_story",
          "step_by_step",
          "guided_discovery",
        ];
      } else {
        // Open classroom inquiry (adapt to class age + confusion)
        const band = getClassCognitiveBand(classNumber);
        candidateOrder =
          band === "primary_early" || band === "primary_upper"
            ? [
                "visual_analogy",
                "real_life_story",
                "diagram_model",
                "simpler_breakdown",
                "guided_discovery",
                "step_by_step",
                "worked_example",
                "guided_check",
              ]
            : band === "senior_secondary"
              ? [
                  "step_by_step",
                  "worked_example",
                  "diagram_model",
                  "conceptual_comparison",
                  "real_life_story",
                  "guided_discovery",
                  "visual_analogy",
                  "guided_check",
                ]
              : [
                  "visual_analogy",
                  "diagram_model",
                  "real_life_story",
                  "worked_example",
                  "step_by_step",
                  "guided_discovery",
                  "conceptual_comparison",
                  "simpler_breakdown",
                  "guided_check",
                ];
      }

      // Honor student's previously successful strategy if untried, not failed, and appropriate
      const preferredCandidate = preferredStrategies.find(
        (s) =>
          Boolean(STRATEGY_BY_ID[s]) &&
          !blocked.has(s) &&
          candidateOrder.includes(s)
      );

      if (preferredCandidate) {
        selectedStrategy = preferredCandidate;
        evidence.push({
          signal: "student_preferred_strategy",
          weight: "supporting",
          detail: `Selected "${preferredCandidate}" because this style previously helped the student.`,
        });
      } else {
        const nextUntried = candidateOrder.find((s) => !blocked.has(s));
        if (nextUntried) {
          selectedStrategy = nextUntried;
        } else {
          // All preferred candidates tried: cycle deterministically, still avoiding explicitly failed strategies first
          const nonFailed = candidateOrder.filter(
            (s) => !failedStrategies.includes(s)
          );
          const pool = nonFailed.length > 0 ? nonFailed : candidateOrder;
          selectedStrategy = pool[triedStrategies.length % pool.length];
        }
      }

      if (failedStrategies.length > 0 || triedStrategies.length > 0) {
        const lastAttempted =
          failedStrategies[failedStrategies.length - 1] ??
          triedStrategies[triedStrategies.length - 1];
        if (lastAttempted && lastAttempted !== selectedStrategy) {
          strategySwitchReason = `Switched from "${lastAttempted}" to "${selectedStrategy}" (${difficultyType === "procedural" ? "procedural step support" : "fresh conceptual modality"}) so Mika teaches differently instead of repeating.`;
        }
      }
    }
  }

  // 5. Calibrate explanation complexity (using trusted accuracy, never forged client counts)
  let explanationComplexity: ExplanationComplexity = "grade_level";
  if (
    requiresPrerequisiteRevision ||
    misconceptionState === "confirmed_misconception" ||
    failedStrategies.length >= 2 ||
    (trustedRecentAccuracyPct !== null && trustedRecentAccuracyPct < 55)
  ) {
    explanationComplexity = "foundational";
  } else if (
    misconceptionState === "likely_misconception" ||
    confusionDetected ||
    input.masteryState === "completed_unverified"
  ) {
    explanationComplexity = "bridging";
  } else if (
    misconceptionState === "demonstrated_understanding" ||
    (input.masteryState === "mastered" && !confusionDetected) ||
    (trustedRecentAccuracyPct !== null &&
      trustedRecentAccuracyPct >= 90 &&
      !confusionDetected &&
      !diagnostic)
  ) {
    explanationComplexity = "extended";
  }

  // 6. Visual modality & existing simulation recommendation
  const recommendedVisualModality = pickVisualModality({
    strategy: selectedStrategy,
    hasSimulation: Boolean(matchedSimSpec),
    difficultyType,
    misconceptionState,
  });

  const shouldRecommendSimulation = Boolean(matchedSimSpec);

  // 7. Determine focused diagnostic question & next teaching action
  const requiresDiagnosticQuestion = Boolean(
    misconceptionState !== "demonstrated_understanding" &&
      (diagnostic?.requiresDiagnosticQuestion ||
        selectedStrategy === "guided_check" ||
        selectedStrategy === "guided_discovery")
  );

  let diagnosticQuestion: string | null = diagnostic?.diagnosticQuestion ?? null;
  if (requiresDiagnosticQuestion && !diagnosticQuestion) {
    diagnosticQuestion =
      input.language === "Hindi"
        ? `"${input.topic}" के किस एक हिस्से में आपको सबसे पहले उलझन महसूस हुई?`
        : input.language === "Hinglish"
          ? `"${input.topic}" ke kis ek step mein aapko sabse pehle confusion laga?`
          : `Which exact part of "${input.topic}" felt unclear first?`;
  }

  const authoritativeAnswerCorrect = input.answerEvaluation
    ? resolveAuthoritativeCorrectness(input.answerEvaluation).isCorrect
    : false;

  let nextTeachingAction: NextTeachingAction;
  if (requiresPrerequisiteRevision) {
    nextTeachingAction = "revise_prerequisite";
  } else if (
    diagnostic &&
    misconceptionState === "insufficient_evidence" &&
    diagnostic.difficultyType === "verification_needed" &&
    authoritativeAnswerCorrect
  ) {
    nextTeachingAction = "verify_correct_reasoning";
  } else if (
    diagnostic &&
    misconceptionState === "insufficient_evidence"
  ) {
    nextTeachingAction = "ask_diagnostic_question";
  } else if (
    shouldRecommendSimulation &&
    (misconceptionState === "confirmed_misconception" ||
      misconceptionState === "likely_misconception" ||
      confusionDetected)
  ) {
    nextTeachingAction = "launch_simulation_demo";
  } else if (
    misconceptionState === "confirmed_misconception" ||
    misconceptionState === "likely_misconception" ||
    failedStrategies.length > 0
  ) {
    nextTeachingAction = "repair_with_alternative_strategy";
  } else if (
    misconceptionState === "possible_careless_error" ||
    difficultyType === "procedural"
  ) {
    nextTeachingAction = "scaffold_step_by_step";
  } else if (
    misconceptionState === "demonstrated_understanding" ||
    explanationComplexity === "extended"
  ) {
    nextTeachingAction = "advance_with_challenge";
  } else {
    nextTeachingAction = "continue_lesson";
  }

  // 8. Compose concise detected learning need summary
  let detectedLearningNeed: string;
  if (requiresPrerequisiteRevision && prerequisiteTarget) {
    detectedLearningNeed = `Bridge prerequisite gap in Class ${prerequisiteTarget.classNumber} "${prerequisiteTarget.chapterName}" before continuing "${input.topic}".`;
  } else if (misconceptionState === "confirmed_misconception") {
    detectedLearningNeed = `Repair confirmed conceptual misconception in "${input.topic}" using a different teaching modality.`;
  } else if (misconceptionState === "likely_misconception") {
    detectedLearningNeed = diagnostic?.likelyGap
      ? `Address likely conceptual gap in "${input.topic}": ${diagnostic.likelyGap.slice(0, 160)}`
      : `Clarify likely conceptual misunderstanding in "${input.topic}".`;
  } else if (misconceptionState === "possible_careless_error") {
    detectedLearningNeed = `Verify a likely calculation/procedural slip in "${input.topic}" while preserving the student's correct method.`;
  } else if (misconceptionState === "demonstrated_understanding") {
    detectedLearningNeed = `Student demonstrated conceptual understanding of "${input.topic}" — reinforce and extend to a deeper application.`;
  } else if (diagnostic) {
    detectedLearningNeed = `Gather one focused reasoning clue on "${input.topic}" before assuming a misconception.`;
  } else if (confusionDetected) {
    detectedLearningNeed = `Re-explain "${input.topic}" using a fresh ${STRATEGY_BY_ID[selectedStrategy]?.label ?? selectedStrategy} approach.`;
  } else {
    detectedLearningNeed = `Build clear Class ${classNumber} understanding of "${input.topic}"${input.learningObjective ? ` (${input.learningObjective.slice(0, 100)})` : ""}.`;
  }

  const preservedCorrectParts = diagnostic?.preservedCorrectParts ?? [];
  const teacherToneDirective = buildToneDirective(
    classNumber,
    explanationComplexity,
    preservedCorrectParts.length > 0
  );

  const decision = teachingDecisionSchema.parse({
    detectedLearningNeed: detectedLearningNeed.slice(0, 260),
    evidence: evidence.slice(0, 12),
    diagnosisConfidence,
    misconceptionState,
    difficultyType,
    selectedStrategy,
    strategySwitchReason: strategySwitchReason
      ? strategySwitchReason.slice(0, 300)
      : null,
    explanationComplexity,
    recommendedVisualModality,
    recommendedSimulationId: shouldRecommendSimulation && matchedSimSpec
      ? matchedSimSpec.id
      : null,
    recommendedSimulationTitle: shouldRecommendSimulation && matchedSimSpec
      ? matchedSimSpec.title
      : null,
    recommendedSimulationPrompt: shouldRecommendSimulation && matchedSimSpec
      ? buildSimulationPromptForLanguage(
          matchedSimSpec.title,
          matchedSimSpec.challengePrompt,
          input.language
        ).slice(0, 320)
      : null,
    requiresDiagnosticQuestion,
    diagnosticQuestion: diagnosticQuestion ? diagnosticQuestion.slice(0, 320) : null,
    requiresPrerequisiteRevision,
    prerequisiteTarget,
    preservedCorrectParts,
    preservedFormulas,
    nextTeachingAction,
    teacherToneDirective,
  });

  return { decision, diagnostic };
}
