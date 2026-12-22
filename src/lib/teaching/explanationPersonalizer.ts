import {
  INTERACTIVE_SIMULATION_CATALOG,
  resolveInteractiveSimulationId,
  type InteractiveSimulationId,
} from "@/lib/simulations/simulationCatalog";
import { planVisualTeachingStrategy } from "@/lib/whiteboard/visualTeachingIntelligence";
import type { ConceptMasteryState } from "@/lib/intelligence/knowledgeProfile";
import type {
  DifficultyType,
  ExplanationComplexity,
  MisconceptionState,
} from "./schemas";
import {
  contextualVisualPlanSchema,
  explanationAdaptationProfileSchema,
  isVerifiedSimulationId,
  type AdaptiveStrategyName,
  type ContextualVisualModality,
  type ContextualVisualPlan,
  type ExplanationAdaptationProfile,
} from "./adaptiveExplanationSchemas";

/**
 * Module B (Personalised Explanation Generator Controls) &
 * Module C (Contextual Visual Teaching Integration) — Wave 5.2.
 *
 * Strictly reuses existing Wave 3 `planVisualTeachingStrategy()` and the verified
 * 22-entry `INTERACTIVE_SIMULATION_CATALOG`. Never invents simulation IDs or
 * decorative animations. Never weakens NCERT scientific/mathematical accuracy
 * when simplifying language for younger or struggling learners.
 */

type ClassBand = ExplanationAdaptationProfile["classBand"];

function resolveClassBand(classNumber: number): ClassBand {
  if (classNumber <= 3) return "primary_early";
  if (classNumber <= 5) return "primary_upper";
  if (classNumber <= 8) return "middle";
  if (classNumber <= 10) return "secondary";
  return "senior_secondary";
}

function buildNcertAccuracyInvariants(params: {
  subject: string;
  chapter: string;
  topic: string;
  preservedFormulas: ReadonlyArray<string>;
}): string[] {
  const combined = `${params.subject} ${params.chapter} ${params.topic}`.toLowerCase();
  const invariants: string[] = [
    "Preserve exact NCERT definitions, signs, units, and mathematical relationships even when using simpler words.",
  ];

  if (params.preservedFormulas.length > 0) {
    invariants.push(
      `Keep exact problem values/formulas verbatim: ${params.preservedFormulas.slice(0, 4).join(", ")}.`
    );
  }
  if (/ohm|electric|current|voltage|resistance/.test(combined)) {
    invariants.push(
      "Ohm's law at constant temperature: V = I × R (so I = V / R); current is conserved in a series loop, not consumed."
    );
  }
  if (/fraction|numerator|denominator/.test(combined)) {
    invariants.push(
      "Fractions require equal-sized parts; for the same whole, a larger denominator means smaller unit slices."
    );
  }
  if (/area|perimeter/.test(combined)) {
    invariants.push(
      "Area measures interior surface (sq units, rectangle L × W); perimeter measures outer boundary length (linear units, 2(L + W))."
    );
  }
  if (/periodic|helium|valence|shell|atom/.test(combined)) {
    invariants.push(
      "General shell capacity is 2n² (2, 8, 18...); Helium (Group 18) has 2 valence electrons (stable duplet), not 8."
    );
  }
  if (/triangle|angle/.test(combined)) {
    invariants.push(
      "Interior angles of every Euclidean triangle sum to exactly 180°."
    );
  }
  if (/gravity|gravitation|free fall/.test(combined)) {
    invariants.push(
      "In vacuum (negligible air resistance), gravitational acceleration g is independent of the falling object's mass."
    );
  }

  return invariants.slice(0, 8);
}

/**
 * Deterministically computes all 9 explanation adaptation controls tailored to
 * the student's class level, Wave 5.1 diagnosis, mastery, and selected strategy.
 */
export function buildExplanationAdaptationProfile(params: {
  classNumber: number;
  complexity: ExplanationComplexity;
  misconceptionState: MisconceptionState;
  difficultyType: DifficultyType;
  masteryState?: ConceptMasteryState | null;
  strategy: AdaptiveStrategyName;
  subject: string;
  chapter: string;
  topic: string;
  preservedFormulas: ReadonlyArray<string>;
  hasVisualSupport: boolean;
}): ExplanationAdaptationProfile {
  const classBand = resolveClassBand(params.classNumber);
  const struggling =
    params.complexity === "foundational" ||
    params.misconceptionState === "confirmed_misconception" ||
    params.misconceptionState === "likely_misconception";
  const advancing =
    params.misconceptionState === "demonstrated_understanding" ||
    params.complexity === "extended" ||
    params.masteryState === "mastered";

  // 1. Vocabulary complexity
  let vocabularyComplexity: ExplanationAdaptationProfile["vocabularyComplexity"];
  if (classBand === "primary_early" || (classBand === "primary_upper" && struggling)) {
    vocabularyComplexity = "concrete_everyday";
  } else if (
    classBand === "primary_upper" ||
    (classBand === "middle" && (struggling || params.strategy === "simple_explanation"))
  ) {
    vocabularyComplexity = "school_accessible";
  } else if (
    classBand === "senior_secondary" &&
    !struggling &&
    params.strategy !== "simple_explanation"
  ) {
    vocabularyComplexity = "exam_rigorous";
  } else if (classBand === "secondary" && advancing) {
    vocabularyComplexity = "exam_rigorous";
  } else {
    vocabularyComplexity = "ncert_standard";
  }

  // 2. Sentence length & word cap
  let sentenceLength: ExplanationAdaptationProfile["sentenceLength"];
  let maxWordsPerSentence: number;
  if (classBand === "primary_early" || params.strategy === "simple_explanation") {
    sentenceLength = "very_short";
    maxWordsPerSentence = 12;
  } else if (classBand === "primary_upper" || struggling) {
    sentenceLength = "short";
    maxWordsPerSentence = 16;
  } else if (classBand === "senior_secondary" && advancing) {
    sentenceLength = "structured_academic";
    maxWordsPerSentence = 24;
  } else {
    sentenceLength = "balanced";
    maxWordsPerSentence = 20;
  }

  // 3. Explanation depth & step budget
  let explanationDepth: ExplanationAdaptationProfile["explanationDepth"];
  let maxSteps: number;
  if (params.strategy === "simple_explanation" || classBand === "primary_early") {
    explanationDepth = "single_core_idea";
    maxSteps = 2;
  } else if (struggling || params.complexity === "bridging") {
    explanationDepth = "conceptual_bridge";
    maxSteps = params.strategy === "step_by_step_scaffolding" ? 3 : 3;
  } else if (advancing) {
    explanationDepth = "analytical_extension";
    maxSteps = classBand === "primary_upper" ? 3 : 4;
  } else {
    explanationDepth = "full_ncert_step";
    maxSteps = params.strategy === "worked_example" || params.strategy === "step_by_step_scaffolding" ? 4 : 3;
  }

  // 4. Example difficulty
  let exampleDifficulty: ExplanationAdaptationProfile["exampleDifficulty"];
  if (struggling || classBand === "primary_early") {
    exampleDifficulty = "tiny_concrete";
  } else if (advancing) {
    exampleDifficulty = "transfer_challenge";
  } else if (classBand === "secondary" || classBand === "senior_secondary") {
    exampleDifficulty = "multi_step_application";
  } else {
    exampleDifficulty = "standard_ncert";
  }

  // 5. Pacing
  let pacing: ExplanationAdaptationProfile["pacing"];
  if (struggling || classBand === "primary_early") {
    pacing = "micro_step_pause";
  } else if (
    params.misconceptionState === "insufficient_evidence" ||
    params.strategy === "guided_discovery" ||
    params.strategy === "step_by_step_scaffolding"
  ) {
    pacing = "steady_guided";
  } else if (advancing) {
    pacing = "brisk_extension";
  } else {
    pacing = "standard";
  }

  // 6. Guidance level
  let guidanceLevel: ExplanationAdaptationProfile["guidanceLevel"];
  if (
    params.misconceptionState === "confirmed_misconception" ||
    params.complexity === "foundational"
  ) {
    guidanceLevel = "high_scaffold";
  } else if (params.strategy === "guided_discovery") {
    guidanceLevel = "socratic_prompt";
  } else if (advancing) {
    guidanceLevel = "independent_probe";
  } else {
    guidanceLevel = "medium_hint";
  }

  // 7. Mathematical notation style
  let mathematicalNotationStyle: ExplanationAdaptationProfile["mathematicalNotationStyle"];
  if (classBand === "primary_early") {
    mathematicalNotationStyle = "words_first_with_simple_numbers";
  } else if (classBand === "primary_upper" || (classBand === "middle" && struggling)) {
    mathematicalNotationStyle = "visual_plus_symbol";
  } else if (classBand === "secondary" || classBand === "senior_secondary") {
    mathematicalNotationStyle = "formal_equations_and_units";
  } else {
    mathematicalNotationStyle = "standard_ncert_notation";
  }

  // 8. Visual vs verbal balance
  let visualVsVerbalBalance: ExplanationAdaptationProfile["visualVsVerbalBalance"];
  if (
    params.hasVisualSupport &&
    (params.strategy === "visual_diagram" ||
      params.strategy === "visual_analogy" ||
      classBand === "primary_early" ||
      classBand === "primary_upper")
  ) {
    visualVsVerbalBalance = "visual_primary";
  } else if (
    params.strategy === "worked_example" ||
    params.strategy === "step_by_step_scaffolding"
  ) {
    visualVsVerbalBalance = "worked_symbolic_primary";
  } else if (!params.hasVisualSupport && params.strategy === "simple_explanation") {
    visualVsVerbalBalance = "concise_verbal";
  } else {
    visualVsVerbalBalance = "balanced_visual_verbal";
  }

  return explanationAdaptationProfileSchema.parse({
    classBand,
    vocabularyComplexity,
    sentenceLength,
    maxWordsPerSentence,
    explanationDepth,
    maxSteps,
    exampleDifficulty,
    pacing,
    guidanceLevel,
    mathematicalNotationStyle,
    visualVsVerbalBalance,
    accuracyInvariants: buildNcertAccuracyInvariants({
      subject: params.subject,
      chapter: params.chapter,
      topic: params.topic,
      preservedFormulas: params.preservedFormulas,
    }),
  });
}

/**
 * Module C — Contextual Visual Teaching Plan.
 *
 * Reuses Wave 3 `planVisualTeachingStrategy()` + verified `INTERACTIVE_SIMULATION_CATALOG`.
 * Never invents simulation IDs or decorative visuals. Gracefully falls back when
 * an unsupported or non-existent simulation ID is requested.
 */
export function buildContextualVisualPlan(params: {
  subject: string;
  chapter: string;
  topic: string;
  stepTitle?: string;
  boardContent?: string;
  question: string;
  strategy: AdaptiveStrategyName;
  misconceptionState: MisconceptionState;
  difficultyType: DifficultyType;
  requestedSimulationId?: string | null;
}): ContextualVisualPlan {
  // Check whether caller supplied an explicit simulation ID that is NOT in our verified catalog
  let fallbackNote: string | null = null;
  let verifiedSimId: InteractiveSimulationId | null = null;

  if (params.requestedSimulationId) {
    if (isVerifiedSimulationId(params.requestedSimulationId)) {
      verifiedSimId = params.requestedSimulationId;
    } else {
      fallbackNote = `Requested simulation "${params.requestedSimulationId}" is not in Mika's verified catalog; fell back safely to a contextual board visual instead.`;
    }
  }

  // Consult existing Wave 3 visual teaching intelligence engine
  const wave3Plan = planVisualTeachingStrategy({
    subjectName: params.subject,
    chapterName: params.chapter,
    topicName: params.topic,
    stepTitle: params.stepTitle ?? params.topic,
    boardContent: params.boardContent,
    teacherSpeech: params.question,
  });

  if (!verifiedSimId) {
    const resolved =
      wave3Plan.recommendedSimulationId ??
      resolveInteractiveSimulationId({
        subjectName: params.subject,
        chapterName: params.chapter,
        topicName: params.topic,
        stepTitle: params.stepTitle,
        boardContent: params.boardContent,
        teacherSpeech: params.question,
      });
    if (isVerifiedSimulationId(resolved)) {
      verifiedSimId = resolved;
    }
  }

  const simSpec = verifiedSimId
    ? INTERACTIVE_SIMULATION_CATALOG[verifiedSimId]
    : null;

  // Suppress decorative visuals on pure standalone definitions unless a verified visual/strategy demands it
  const isPureDefinitionNoVisual =
    wave3Plan.modality === "concise-explanation" &&
    !simSpec &&
    params.strategy !== "visual_diagram" &&
    params.strategy !== "concept_comparison" &&
    params.strategy !== "worked_example" &&
    params.strategy !== "step_by_step_scaffolding";

  if (isPureDefinitionNoVisual) {
    return contextualVisualPlanSchema.parse({
      visualNeeded: false,
      decorativeSuppressed: true,
      modality: "none",
      simulationId: null,
      simulationTitle: null,
      simulationChallenge: null,
      boardDirective: `Show crisp key-term summary note for "${params.topic}" without decorative animations.`,
      rationale: wave3Plan.rationale,
      fallbackNote,
    });
  }

  // Determine exact contextual visual modality
  let modality: ContextualVisualModality;
  let boardDirective: string;

  if (simSpec) {
    if (simSpec.id === "math-fractions") {
      modality = "fraction_model";
    } else if (
      simSpec.id === "math-geometry" ||
      simSpec.id === "math-angles" ||
      simSpec.id === "math-area-perimeter"
    ) {
      modality = "geometry_demonstration";
    } else {
      modality = "interactive_simulation";
    }
    boardDirective = `Launch verified "${simSpec.title}" (${simSpec.formulaLabel}) and guide the student through: ${simSpec.challengePrompt}`;
  } else if (params.strategy === "concept_comparison") {
    modality = "concept_comparison_board";
    boardDirective = `Draw a clean two-column comparison board contrasting the core rule of "${params.topic}" against the commonly confused idea.`;
  } else if (
    params.strategy === "worked_example" ||
    params.strategy === "step_by_step_scaffolding" ||
    params.difficultyType === "procedural"
  ) {
    modality = "worked_math_steps";
    boardDirective = `Write numbered line-by-line worked steps on the whiteboard for "${params.topic}", highlighting one transition at a time.`;
  } else if (wave3Plan.modality === "labelled-illustration") {
    modality = "labelled_illustration";
    boardDirective = `Sketch a labelled structural diagram for "${params.topic}" linking each part to its function.`;
  } else {
    modality = "board_diagram";
    boardDirective = `Draw a focused step-by-step concept diagram on the board for "${params.topic}" without clutter.`;
    if (params.strategy === "visual_diagram" && !fallbackNote) {
      fallbackNote =
        "No dedicated interactive simulator exists for this topic; using a structured whiteboard diagram instead.";
    }
  }

  return contextualVisualPlanSchema.parse({
    visualNeeded: true,
    decorativeSuppressed: false,
    modality,
    simulationId: simSpec ? simSpec.id : null,
    simulationTitle: simSpec ? simSpec.title : null,
    simulationChallenge: simSpec ? simSpec.challengePrompt : null,
    boardDirective,
    rationale: simSpec
      ? `${wave3Plan.rationale} Verified lab "${simSpec.title}" directly models "${params.topic}".`
      : wave3Plan.rationale,
    fallbackNote,
  });
}
