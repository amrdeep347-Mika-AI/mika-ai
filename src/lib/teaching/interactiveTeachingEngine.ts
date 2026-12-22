import type { LessonLanguage } from "@/lib/curriculum/normalize";
import {
  INTERACTIVE_SIMULATION_CATALOG,
  type InteractiveSimulationId,
  type InteractiveSimulationSpec,
} from "@/lib/simulations/simulationCatalog";
import { planVisualTeachingStrategy } from "@/lib/whiteboard/visualTeachingIntelligence";
import {
  resolvePerformanceBudget,
  type PerformanceBudgetInput,
} from "@/lib/whiteboard/performanceBudget";
import type { TeachingDecision } from "./schemas";
import type {
  AdaptiveStrategyName,
  ContextualVisualPlan,
} from "./adaptiveExplanationSchemas";
import type { MisconceptionDiagnosisResult } from "./misconceptionSchemas";
import {
  interactiveDemoPlanSchema,
  type BoardSyncAction,
  type InteractiveDemoPlan,
  type StudentInteractionMode,
  type StudentInteractionSpec,
  type SynchronizedBoardStep,
  type VisualFallbackFormat,
} from "./interactiveTeachingSchemas";

/**
 * Wave 5.4 — Interactive Teaching Engine.
 *
 * Unifies Wave 3 `planVisualTeachingStrategy()` + verified 22-lab
 * `INTERACTIVE_SIMULATION_CATALOG` + Wave 5.2 `ContextualVisualPlan` + Wave 5.3
 * `MisconceptionDiagnosisResult` + `performanceBudget.ts` into a synchronized,
 * accessible, non-decorative `InteractiveDemoPlan`.
 */

export interface InteractiveTeachingInput {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  question: string;
  language: LessonLanguage;
  strategy: AdaptiveStrategyName;
  decision: TeachingDecision;
  visualPlan: ContextualVisualPlan;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  devicePerformance?: PerformanceBudgetInput | null;
  stepTitle?: string;
  boardContent?: string;
}

function clampToControlStep(
  value: number,
  min: number,
  max: number,
  step: number
): number {
  const safeStep = step > 0 ? step : 1;
  const clamped = Math.max(min, Math.min(max, value));
  const stepsFromMin = Math.round((clamped - min) / safeStep);
  const snapped = min + stepsFromMin * safeStep;
  return Number(Math.max(min, Math.min(max, snapped)).toFixed(4));
}

function buildBaselineControlPatch(
  sim: InteractiveSimulationSpec
): Record<string, number> {
  const patch: Record<string, number> = {};
  for (const ctrl of sim.controls.slice(0, 3)) {
    patch[ctrl.key] = clampToControlStep(
      ctrl.defaultValue,
      ctrl.min,
      ctrl.max,
      ctrl.step
    );
  }
  return patch;
}

function buildDemonstratedChangePatch(
  sim: InteractiveSimulationSpec
): { patch: Record<string, number>; changedLabel: string; changedKey: string } {
  const patch = buildBaselineControlPatch(sim);
  // Pick the most pedagogically meaningful variable (e.g., denominator in fractions, resistance in circuits, angle in angles)
  const preferredKeys = [
    "denominator",
    "resistance",
    "angle",
    "length",
    "sides",
    "voltage",
    "mass",
    "distance",
  ];
  const targetCtrl =
    sim.controls.find((c) => preferredKeys.includes(c.key)) ?? sim.controls[0];

  if (!targetCtrl) {
    return { patch, changedLabel: "variable", changedKey: "value" };
  }

  const candidateUp = clampToControlStep(
    targetCtrl.defaultValue + targetCtrl.step * 2,
    targetCtrl.min,
    targetCtrl.max,
    targetCtrl.step
  );
  const candidateDown = clampToControlStep(
    targetCtrl.defaultValue - targetCtrl.step * 2,
    targetCtrl.min,
    targetCtrl.max,
    targetCtrl.step
  );
  const nextVal =
    Math.abs(candidateUp - targetCtrl.defaultValue) > 1e-6
      ? candidateUp
      : candidateDown;

  patch[targetCtrl.key] = nextVal;
  return {
    patch,
    changedLabel: `${targetCtrl.label} (${targetCtrl.defaultValue}${targetCtrl.unit ? ` ${targetCtrl.unit}` : ""} → ${nextVal}${targetCtrl.unit ? ` ${targetCtrl.unit}` : ""})`,
    changedKey: targetCtrl.key,
  };
}

function resolveStructuredFallbackFormat(params: {
  wave3Modality: string;
  visualPlan: ContextualVisualPlan;
  strategy: AdaptiveStrategyName;
  subject: string;
  topic: string;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
}): VisualFallbackFormat {
  const combined = `${params.subject} ${params.topic}`.toLowerCase();
  if (
    params.wave3Modality === "timeline" ||
    /\b(history|timeline|dynasty|revolution|century|era)\b|इतिहास|कालक्रम/.test(combined)
  ) {
    return "chronological_timeline";
  }
  if (
    params.visualPlan.modality === "concept_comparison_board" ||
    params.strategy === "concept_comparison" ||
    params.wave3Modality === "comparison" ||
    params.misconceptionDiagnosis?.rootCauseCategory === "conceptual_misunderstanding"
  ) {
    return "comparison_table";
  }
  if (
    params.visualPlan.modality === "worked_math_steps" ||
    params.strategy === "worked_example" ||
    params.strategy === "step_by_step_scaffolding" ||
    params.misconceptionDiagnosis?.rootCauseCategory === "procedural_error" ||
    params.misconceptionDiagnosis?.rootCauseCategory === "calculation_error"
  ) {
    return "step_flowchart";
  }
  if (params.visualPlan.decorativeSuppressed) {
    return "concise_chalk_note";
  }
  return "structured_diagram";
}

function selectPrimaryInteractionMode(params: {
  simSpec: InteractiveSimulationSpec | null;
  strategy: AdaptiveStrategyName;
  decision: TeachingDecision;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
  topic: string;
  subject: string;
}): StudentInteractionMode {
  const root = params.misconceptionDiagnosis?.rootCauseCategory ?? null;

  // 1. Verified understanding -> deepen with cause-and-effect observation explanation
  if (params.decision.misconceptionState === "demonstrated_understanding") {
    return "explain_observation";
  }

  // 2. Calculation or procedural breakdown -> spot the exact broken step or complete missing transition
  if (root === "calculation_error" || root === "procedural_error") {
    return "spot_mistake";
  }

  // 3. Reading/interpretation error or geometric/classification concept
  if (root === "reading_interpretation_error") {
    return "construct_or_classify";
  }

  // 4. Verified interactive simulation available
  if (params.simSpec) {
    if (
      params.strategy === "guided_discovery" ||
      (root === "insufficient_evidence" &&
        Boolean(params.misconceptionDiagnosis?.hasActiveMisconception))
    ) {
      return "predict_next";
    }
    if (
      params.simSpec.id === "math-geometry" ||
      params.simSpec.id === "math-angles"
    ) {
      return "construct_or_classify";
    }
    return "manipulate_variable";
  }

  // 5. Non-simulation domain strategies
  if (
    params.strategy === "worked_example" ||
    params.strategy === "step_by_step_scaffolding"
  ) {
    return "complete_missing_step";
  }
  if (params.strategy === "concept_comparison" || root === "conceptual_misunderstanding") {
    return "spot_mistake";
  }
  if (/\b(angle|shape|polygon|triangle|latitude|longitude|karak|verb|noun|classify)\b/i.test(`${params.subject} ${params.topic}`)) {
    return "construct_or_classify";
  }
  if (params.strategy === "guided_discovery") {
    return "predict_next";
  }
  return "explain_observation";
}

function buildLocalizedInteractionSpec(params: {
  mode: StudentInteractionMode;
  language: LessonLanguage;
  topic: string;
  simSpec: InteractiveSimulationSpec | null;
  changedLabel: string | null;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
}): StudentInteractionSpec {
  const { mode, language, topic, simSpec, changedLabel, misconceptionDiagnosis } = params;
  const controlKeys = simSpec ? simSpec.controls.slice(0, 4).map((c) => c.key) : [];
  const concept = misconceptionDiagnosis?.matchedConcept ?? topic;

  let prompt: string;
  let expectedCheckHint: string;

  if (mode === "predict_next") {
    prompt =
      language === "Hindi"
        ? `प्रदर्शन चलने से पहले अनुमान लगाएँ: यदि हम ${changedLabel ?? `"${concept}" का मुख्य मान`} बदलें, तो परिणाम बढ़ेगा, घटेगा या समान रहेगा?`
        : language === "Hinglish"
          ? `Demo chalne se pehle predict kijiye: agar hum ${changedLabel ?? `"${concept}" ka main variable`} badlein, toh result badhega, ghatega, ya same rahega?`
          : `Before the board updates, predict: if we change ${changedLabel ?? `the key variable in "${concept}"`}, will the outcome increase, decrease, or stay constant?`;
    expectedCheckHint =
      language === "Hindi"
        ? "अपना अनुमान एक कारण के साथ जोड़ें, फिर लाइव प्रदर्शन से मिलाएँ।"
        : language === "Hinglish"
          ? "Apne prediction ko ek reason se connect kijiye, phir live board demo se match kijiye."
          : "State both your predicted direction and the one-line rule behind it before running the step.";
  } else if (mode === "manipulate_variable") {
    prompt =
      language === "Hindi"
        ? `"${simSpec?.title ?? concept}" में स्लाइडर बदलकर जाँचें: ${simSpec?.challengePrompt ?? `${changedLabel ?? concept} बदलने पर परिणाम कैसे बदलता है?`}`
        : language === "Hinglish"
          ? `"${simSpec?.title ?? concept}" mein control adjust karke dekhein: ${simSpec?.challengePrompt ?? `${changedLabel ?? concept} badalne par output kaise change hota hai?`}`
          : `Adjust the controls in "${simSpec?.title ?? concept}" to test: ${simSpec?.challengePrompt ?? `observe how changing ${changedLabel ?? concept} shifts the result.`}`;
    expectedCheckHint =
      language === "Hindi"
        ? "मान बदलने के तुरंत बाद बोर्ड के सूत्र और माप में हुए बदलाव को पढ़ें।"
        : language === "Hinglish"
          ? "Slider change karne ke turant baad formula aur metric readout mein change notice kijiye."
          : "Watch how the live readout responds to your control change and tie it back to the NCERT formula.";
  } else if (mode === "complete_missing_step") {
    prompt =
      language === "Hindi"
        ? `"${concept}" के बोर्ड हल में बीच का छूटा हुआ एक चरण पूरा करें और अपनी गणना दिखाएँ।`
        : language === "Hinglish"
          ? `"${concept}" ke board solution mein beech ka missing step complete kijiye aur apna rule dikhaiye.`
          : `Fill in the single missing transition step in the board derivation for "${concept}" before revealing the final value.`;
    expectedCheckHint =
      language === "Hindi"
        ? "दी गई राशियों को सटीक सूत्र में रखकर अगला एक कदम लिखें।"
        : language === "Hinglish"
          ? "Given values ko exact formula mein substitute karke sirf next step likhiye."
          : "Substitute the given quantities into the governing relation for the next atomic line.";
  } else if (mode === "spot_mistake") {
    const flaw = misconceptionDiagnosis?.correctionPlan.pinpointedStep.detectedFlaw;
    prompt =
      language === "Hindi"
        ? `बोर्ड पर दिखाए गए हल में सबसे पहला गलत चरण पहचानें${flaw ? ` (संकेत: ${flaw})` : ""} और बताएँ कि सही नियम क्या होना चाहिए।`
        : language === "Hinglish"
          ? `Board par dikhaye gaye solution mein sabse pehla broken step spot kijiye${flaw ? ` (focus: ${flaw})` : ""} aur correct rule batayiye.`
          : `Spot the earliest broken step on the board${flaw ? ` (focus: ${flaw})` : ""} and explain the single correction needed.`;
    expectedCheckHint =
      language === "Hindi"
        ? "पहली सही पंक्ति को बचाए रखते हुए केवल उस एक कदम को सुधारें जहाँ नियम टूटा।"
        : language === "Hinglish"
          ? "Valid step ko keep karte hue sirf us exact line ko fix kijiye jahan rule toot gaya."
          : "Keep any valid earlier setup intact and correct only the first step where the rule failed.";
  } else if (mode === "construct_or_classify") {
    prompt =
      language === "Hindi"
        ? `बोर्ड पर "${concept}" के गुणों की पहचान करें या सही आकृति/श्रेणी बनाकर उसकी मुख्य विशेषता बताएँ।`
        : language === "Hinglish"
          ? `Board par "${concept}" ki properties classify ya construct kijiye aur uska exact identifying rule batayiye.`
          : `Construct or classify the target example of "${concept}" on the board and name the defining NCERT property.`;
    expectedCheckHint =
      language === "Hindi"
        ? "प्रत्येक गुण को दी गई शर्त (जैसे कोण, भुजा, इकाई या दिशा) से मिलाएँ।"
        : language === "Hinglish"
          ? "Har property ko exact NCERT criterion (angle, side, unit, ya direction) se verify kijiye."
          : "Match each visual feature directly against the defining NCERT criterion.";
  } else {
    prompt =
      language === "Hindi"
        ? `आपने बोर्ड/प्रयोग में जो बदलाव देखा, एक छोटे वाक्य में कारण-और-प्रभाव सहित समझाएँ।`
        : language === "Hinglish"
          ? `Aapne board ya lab mein jo observation dekha, ek short sentence mein cause-and-effect ke saath explain kijiye.`
          : `In one crisp cause-and-effect sentence, explain WHY the visual observation on "${concept}" behaved that way.`;
    expectedCheckHint =
      language === "Hindi"
        ? "कारण (क्या बदला) और प्रभाव (परिणाम क्यों बदला) दोनों को सूत्र/सिद्धांत से जोड़ें।"
        : language === "Hinglish"
          ? "Cause (kya badla) aur effect (result kyun badla) dono ko core rule se link kijiye."
          : "Link the cause (what changed) to the effect (why the result changed) using the core principle.";
  }

  return {
    mode,
    prompt,
    targetConcept: concept,
    expectedCheckHint,
    linkedSimulationId: simSpec?.id ?? null,
    linkedControlKeys: controlKeys,
    requiresReasoningVerification:
      mode === "explain_observation" || mode === "spot_mistake" || mode === "predict_next",
  };
}

function computeAvailableModes(simSpec: InteractiveSimulationSpec | null): StudentInteractionMode[] {
  if (simSpec) {
    return [
      "predict_next",
      "manipulate_variable",
      "complete_missing_step",
      "spot_mistake",
      "explain_observation",
      "construct_or_classify",
    ];
  }
  return [
    "predict_next",
    "complete_missing_step",
    "spot_mistake",
    "explain_observation",
    "construct_or_classify",
  ];
}

function buildSynchronizedSteps(params: {
  language: LessonLanguage;
  topic: string;
  simSpec: InteractiveSimulationSpec | null;
  fallbackFormat: VisualFallbackFormat;
  primaryInteraction: StudentInteractionSpec;
  isStaticTier: boolean;
  isBalancedTier: boolean;
  changedPatch: Record<string, number> | null;
  changedLabel: string | null;
  baselinePatch: Record<string, number> | null;
  misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
}): SynchronizedBoardStep[] {
  const {
    language,
    topic,
    simSpec,
    fallbackFormat,
    primaryInteraction,
    isStaticTier,
    isBalancedTier,
    changedPatch,
    changedLabel,
    baselinePatch,
    misconceptionDiagnosis,
  } = params;

  const stepDuration = (baseMs: number): number => {
    if (isStaticTier) return 0;
    return isBalancedTier ? Math.round(baseMs * 1.15) : baseMs;
  };

  if (simSpec && baselinePatch && changedPatch && changedLabel) {
    const step0Caption =
      language === "Hindi"
        ? `आइए "${simSpec.title}" में शुरुआती मान सेट करें और सूत्र ${simSpec.formulaLabel} देखें।`
        : language === "Hinglish"
          ? `Chaliye "${simSpec.title}" mein baseline values set karein aur formula ${simSpec.formulaLabel} dekhein.`
          : `Let's set the baseline state in "${simSpec.title}" and anchor it to ${simSpec.formulaLabel}.`;

    const step1Caption =
      language === "Hindi"
        ? `बदलाव करने से पहले रुकें और अनुमान लगाएँ: ${changedLabel} बदलने पर क्या होगा?`
        : language === "Hinglish"
          ? `Change karne se pehle pause karein aur predict karein: ${changedLabel} badalne par kya hoga?`
          : `Pause before we move the control: predict what happens when we change ${changedLabel}.`;

    const step2Caption =
      language === "Hindi"
        ? `अब बोर्ड पर ${changedLabel} बदलें और लाइव परिणाम को सूत्र से मिलाएँ।`
        : language === "Hinglish"
          ? `Ab board par ${changedLabel} adjust karein aur live output ko formula se match karein.`
          : `Now apply ${changedLabel} on the board and watch how the live physical/math readout responds.`;

    const step3Caption =
      language === "Hindi"
        ? `अब आपकी बारी है — खुद नियंत्रण बदलकर परिणाम की व्याख्या करें।`
        : language === "Hinglish"
          ? `Ab aapki turn hai — khud control test karke cause-and-effect explain kijiye.`
          : `Now it is your turn — test the concept directly and explain what you observed.`;

    return [
      {
        stepIndex: 0,
        speechSegmentIndex: 0,
        durationHintMs: stepDuration(3200),
        highlightTarget: `${simSpec.title} baseline (${simSpec.formulaLabel})`,
        avatarCue: "point_board",
        boardAction: "update_simulation",
        simulationControlPatch: baselinePatch,
        spokenCaptionCue: step0Caption,
        studentPrompt: null,
      },
      {
        stepIndex: 1,
        speechSegmentIndex: 1,
        durationHintMs: stepDuration(2600),
        highlightTarget: `Prediction checkpoint: ${changedLabel}`,
        avatarCue: "turn_to_student",
        boardAction: "annotate_highlight",
        simulationControlPatch: null,
        spokenCaptionCue: step1Caption,
        studentPrompt: primaryInteraction.mode === "predict_next" ? primaryInteraction.prompt : step1Caption,
      },
      {
        stepIndex: 2,
        speechSegmentIndex: 2,
        durationHintMs: stepDuration(3800),
        highlightTarget: `Live response to ${changedLabel}`,
        avatarCue: "demonstrate_hands",
        boardAction: "update_simulation",
        simulationControlPatch: changedPatch,
        spokenCaptionCue: step2Caption,
        studentPrompt: null,
      },
      {
        stepIndex: 3,
        speechSegmentIndex: 3,
        durationHintMs: stepDuration(3000),
        highlightTarget: `Student interactive challenge (${primaryInteraction.mode})`,
        avatarCue: "encourage",
        boardAction: "annotate_highlight",
        simulationControlPatch: null,
        spokenCaptionCue: step3Caption,
        studentPrompt: primaryInteraction.prompt,
      },
    ];
  }

  // Non-simulation structured board sequence (diagram / comparison table / timeline / flowchart)
  const primaryBoardAction: BoardSyncAction =
    fallbackFormat === "chronological_timeline"
      ? "display_timeline"
      : fallbackFormat === "comparison_table"
        ? "compare_columns"
        : fallbackFormat === "step_flowchart"
          ? "write_equation"
          : "draw_primitive";

  const hasCounterexample = Boolean(misconceptionDiagnosis?.correctionPlan.counterexample);

  const step0Caption =
    language === "Hindi"
      ? `बोर्ड पर "${topic}" का स्पष्ट ढाँचा बनाते हैं और मुख्य संबंध को चिह्नित करते हैं।`
      : language === "Hinglish"
        ? `Board par "${topic}" ka structured visual map banate hain aur core rule highlight karte hain.`
        : `Let's sketch the structured board layout for "${topic}" and highlight the governing relationship.`;

  const step1Caption = hasCounterexample
    ? misconceptionDiagnosis!.correctionPlan.counterexample!.slice(0, 320)
    : language === "Hindi"
      ? `अब प्रत्येक भाग को मुख्य नियम से जोड़कर चरण-दर-चरण तुलना करते हैं।`
      : language === "Hinglish"
        ? `Ab har part ko core NCERT rule se link karke step-by-step compare karte hain.`
        : `Now link each highlighted element directly to the NCERT principle step by step.`;

  const step2Caption =
    language === "Hindi"
      ? `अब बोर्ड पर दिखाए गए संकेत का उपयोग करके अगला कदम खुद पूरा करें।`
      : language === "Hinglish"
        ? `Ab board par dikhaye gaye cue ko use karke next step khud attempt kijiye.`
        : `Now apply the board cue independently to complete this check.`;

  return [
    {
      stepIndex: 0,
      speechSegmentIndex: 0,
      durationHintMs: stepDuration(3000),
      highlightTarget: `${topic} (${fallbackFormat.replace(/_/g, " ")})`,
      avatarCue: "point_board",
      boardAction: primaryBoardAction,
      simulationControlPatch: null,
      spokenCaptionCue: step0Caption,
      studentPrompt: null,
    },
    {
      stepIndex: 1,
      speechSegmentIndex: 1,
      durationHintMs: stepDuration(3400),
      highlightTarget: hasCounterexample
        ? "Counterexample contrast highlight"
        : `Core NCERT rule for ${topic}`,
      avatarCue: "demonstrate_hands",
      boardAction: "annotate_highlight",
      simulationControlPatch: null,
      spokenCaptionCue: step1Caption,
      studentPrompt: null,
    },
    {
      stepIndex: 2,
      speechSegmentIndex: 2,
      durationHintMs: stepDuration(2600),
      highlightTarget: `Interactive check (${primaryInteraction.mode})`,
      avatarCue: "turn_to_student",
      boardAction: "annotate_highlight",
      simulationControlPatch: null,
      spokenCaptionCue: step2Caption,
      studentPrompt: primaryInteraction.prompt,
    },
  ];
}

/**
 * Deterministically builds a Wave 5.4 synchronized, accessible, non-decorative
 * `InteractiveDemoPlan` anchored strictly to verified simulation assets and
 * real device/accessibility performance budgets.
 */
export function buildInteractiveDemoPlan(
  input: InteractiveTeachingInput
): InteractiveDemoPlan {
  const perfPolicy = resolvePerformanceBudget(input.devicePerformance ?? {});
  const isStaticTier = perfPolicy.tier === "reduced_motion_static";
  const isBalancedTier = perfPolicy.tier === "balanced_30fps";

  const wave3Plan = planVisualTeachingStrategy({
    subjectName: input.subject,
    chapterName: input.chapter,
    topicName: input.topic,
    stepTitle: input.stepTitle ?? input.topic,
    boardContent: input.boardContent,
    teacherSpeech: input.question,
  });

  const simId = input.visualPlan.simulationId as InteractiveSimulationId | null;
  const simSpec =
    simId && simId in INTERACTIVE_SIMULATION_CATALOG
      ? INTERACTIVE_SIMULATION_CATALOG[simId]
      : null;

  // 1. Decorative animation suppression on pure standalone definitions
  //    (only active conceptual/formula/procedural/reading/prerequisite repairs override suppression)
  const needsVisualForMisconception =
    Boolean(input.misconceptionDiagnosis?.hasActiveMisconception) &&
    input.misconceptionDiagnosis?.rootCauseCategory !== "language_comprehension_difficulty" &&
    input.misconceptionDiagnosis?.rootCauseCategory !== "insufficient_evidence";

  if (
    input.visualPlan.decorativeSuppressed &&
    !simSpec &&
    !needsVisualForMisconception
  ) {
    const staticCaption =
      input.language === "Hindi"
        ? `"${input.topic}" की स्पष्ट परिभाषा बिना अनावश्यक एनीमेशन के बोर्ड पर दिखाएँ।`
        : input.language === "Hinglish"
          ? `"${input.topic}" ka crisp definition note bina unnecessary animation ke board par dikhaiye.`
          : `Present the crisp key-term definition for "${input.topic}" without decorative animation.`;

    return interactiveDemoPlanSchema.parse({
      version: "5.4",
      visualNeeded: false,
      decorativeSuppressed: true,
      modality: "none",
      simulationId: null,
      simulationTitle: null,
      performanceTier: perfPolicy.tier,
      animationPolicy: {
        targetFps: perfPolicy.targetFps,
        drawIntervalMs: perfPolicy.drawIntervalMs,
        progressiveStrokeDraw: false,
        enableTransitions: false,
        steppedKeyframes: false,
        staticInteractivePanels: true,
        maxParticles: 0,
        degradationReason:
          perfPolicy.degradationReason ??
          "Pure conceptual definition — decorative animations intentionally suppressed.",
      },
      synchronizedSteps: [
        {
          stepIndex: 0,
          speechSegmentIndex: 0,
          durationHintMs: 0,
          highlightTarget: `Key Definition: ${input.topic}`,
          avatarCue: "point_board",
          boardAction: "static_note",
          simulationControlPatch: null,
          spokenCaptionCue: staticCaption,
          studentPrompt: null,
        },
      ],
      primaryInteraction: null,
      availableInteractionModes: [],
      fallback: {
        active: true,
        reason: "Standalone definition needs crisp chalk notes rather than decorative motion.",
        structuredFormat: "concise_chalk_note",
        fallbackSummary: staticCaption,
      },
      language: input.language,
    });
  }

  // 2. Context-aware synchronized visual + interaction plan
  const fallbackFormat = resolveStructuredFallbackFormat({
    wave3Modality: wave3Plan.modality,
    visualPlan: input.visualPlan,
    strategy: input.strategy,
    subject: input.subject,
    topic: input.topic,
    misconceptionDiagnosis: input.misconceptionDiagnosis,
  });

  const baselinePatch = simSpec ? buildBaselineControlPatch(simSpec) : null;
  const changed = simSpec ? buildDemonstratedChangePatch(simSpec) : null;

  const primaryMode = selectPrimaryInteractionMode({
    simSpec,
    strategy: input.strategy,
    decision: input.decision,
    misconceptionDiagnosis: input.misconceptionDiagnosis,
    topic: input.topic,
    subject: input.subject,
  });

  const primaryInteraction = buildLocalizedInteractionSpec({
    mode: primaryMode,
    language: input.language,
    topic: input.topic,
    simSpec,
    changedLabel: changed?.changedLabel ?? null,
    misconceptionDiagnosis: input.misconceptionDiagnosis,
  });

  const synchronizedSteps = buildSynchronizedSteps({
    language: input.language,
    topic: input.topic,
    simSpec,
    fallbackFormat,
    primaryInteraction,
    isStaticTier,
    isBalancedTier,
    changedPatch: changed?.patch ?? null,
    changedLabel: changed?.changedLabel ?? null,
    baselinePatch,
    misconceptionDiagnosis: input.misconceptionDiagnosis,
  });

  const fallbackActive = !simSpec || Boolean(input.visualPlan.fallbackNote);
  const fallbackReason = input.visualPlan.fallbackNote
    ? input.visualPlan.fallbackNote
    : simSpec
      ? `Verified interactive simulation "${simSpec.title}" available for live manipulation.`
      : `No interactive simulation exists for "${input.topic}" (${input.subject}); using a structured ${fallbackFormat.replace(/_/g, " ")} on the board.`;

  const fallbackSummary =
    input.language === "Hindi"
      ? simSpec
        ? `सत्यापित लैब "${simSpec.title}" सक्रिय है।`
        : `"${input.topic}" के लिए बोर्ड पर स्पष्ट ${fallbackFormat.replace(/_/g, " ")} उपयोग किया जा रहा है।`
      : input.language === "Hinglish"
        ? simSpec
          ? `Verified lab "${simSpec.title}" active hai.`
          : `"${input.topic}" ke liye board par structured ${fallbackFormat.replace(/_/g, " ")} use ho raha hai.`
        : simSpec
          ? `Verified interactive lab "${simSpec.title}" is synchronized with this explanation.`
          : `Using a structured ${fallbackFormat.replace(/_/g, " ")} on the board for "${input.topic}" with interactive student checks.`;

  return interactiveDemoPlanSchema.parse({
    version: "5.4",
    visualNeeded: true,
    decorativeSuppressed: false,
    modality: input.visualPlan.modality,
    simulationId: simSpec?.id ?? null,
    simulationTitle: simSpec?.title ?? null,
    performanceTier: perfPolicy.tier,
    animationPolicy: {
      targetFps: perfPolicy.targetFps,
      drawIntervalMs: perfPolicy.drawIntervalMs,
      progressiveStrokeDraw: perfPolicy.progressiveStrokeDraw,
      enableTransitions: perfPolicy.enableTransitions,
      steppedKeyframes: perfPolicy.steppedKeyframes,
      staticInteractivePanels: perfPolicy.staticInteractivePanels,
      maxParticles: perfPolicy.maxParticles,
      degradationReason: perfPolicy.degradationReason,
    },
    synchronizedSteps,
    primaryInteraction,
    availableInteractionModes: computeAvailableModes(simSpec),
    fallback: {
      active: fallbackActive,
      reason: fallbackReason,
      structuredFormat: fallbackFormat,
      fallbackSummary,
    },
    language: input.language,
  });
}

/**
 * Formats Wave 5.4 synchronized visual-speech & student interaction rules for
 * injection into Gemini's adaptive tutor prompt.
 */
export function buildInteractiveTeachingPromptBlock(
  plan: InteractiveDemoPlan
): string {
  if (!plan.visualNeeded || plan.decorativeSuppressed) {
    return `
Wave 5.4 Interactive Teaching Engine:
- Decorative Animations Suppressed: Present a crisp, uncluttered definition note (${plan.fallback.structuredFormat}) with zero gratuitous animations.`;
  }

  const stepLines = plan.synchronizedSteps
    .map(
      (s) =>
        `  ${s.stepIndex + 1}. [speech#${s.speechSegmentIndex} | avatar:${s.avatarCue} | board:${s.boardAction}] Highlight "${s.highlightTarget}" — ${s.spokenCaptionCue}`
    )
    .join("\n");

  return `
Wave 5.4 Interactive Teaching Engine (Synchronized Visual + Interaction):
- Render Tier: ${plan.performanceTier} (target ${plan.animationPolicy.targetFps} FPS${
    plan.animationPolicy.staticInteractivePanels ? ", static reduced-motion panels active" : ""
  })
- Visual Asset: ${
    plan.simulationId
      ? `Verified Interactive Lab "${plan.simulationTitle}" [${plan.simulationId}]`
      : `Structured Board Fallback (${plan.fallback.structuredFormat})`
  }
- Synchronized Speech-to-Board Cues:
${stepLines}
${
  plan.primaryInteraction
    ? `- Primary Student Interaction (${plan.primaryInteraction.mode}): ${plan.primaryInteraction.prompt}`
    : ""
}
`;
}
