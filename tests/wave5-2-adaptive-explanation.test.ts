import assert from "node:assert/strict";
import { INTERACTIVE_SIMULATION_CATALOG } from "../src/lib/simulations/simulationCatalog";
import {
  buildAdaptiveDeterministicFallback,
  buildAdaptiveExplanationPlan,
  buildAdaptiveExplanationPromptBlock,
} from "../src/lib/teaching/adaptiveExplanationEngine";
import {
  adaptiveStrategyNameSchema,
  toAdaptiveStrategyName,
  toCanonicalTeachingStrategy,
} from "../src/lib/teaching/adaptiveExplanationSchemas";
import {
  aggregateTrustedStrategyEffectiveness,
  buildServerVerifiedOutcomeMetadata,
} from "../src/lib/teaching/explanationEffectiveness";
import { buildSignedServerStrategyOutcomeRow } from "../src/lib/teaching/serverEvidenceAttestation";
import {
  isGenericEmptyCheckQuestion,
  sanitizeOrReplaceMicroCheck,
} from "../src/lib/teaching/guidedTeachingDialogue";

async function main() {
  // =========================================================================
  // 1. ALL 8 WAVE 5.2 STRATEGIES MAP CLEANLY & DETERMINISTICALLY
  // =========================================================================
  const all8 = [
    "simple_explanation",
    "visual_analogy",
    "visual_diagram",
    "worked_example",
    "guided_discovery",
    "step_by_step_scaffolding",
    "real_world_application",
    "concept_comparison",
  ] as const;

  for (const s of all8) {
    assert.equal(adaptiveStrategyNameSchema.safeParse(s).success, true);
    const canonical = toCanonicalTeachingStrategy(s);
    assert.equal(toAdaptiveStrategyName(canonical), s);
  }

  // =========================================================================
  // 2. IMMEDIATE STUDENT UNDERSTANDING -> EXTENSION, NO FALSE CONFUSION CHECK
  // =========================================================================
  const immediateUnderstood = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Check my Ohm's law working",
    language: "English",
    answerEvaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "3 A",
      correctAnswer: "3 A",
      studentReasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
      confidence: "confident",
    },
  });

  assert.equal(immediateUnderstood.decision.misconceptionState, "demonstrated_understanding");
  assert.equal(immediateUnderstood.decision.requiresDiagnosticQuestion, false);
  assert.equal(immediateUnderstood.adaptivePlan.dialoguePlan.verificationRequiredBeforeProgress, false);
  assert.equal(immediateUnderstood.adaptivePlan.dialoguePlan.meaningfulQuestion, null);
  assert.equal(immediateUnderstood.adaptivePlan.adaptationProfile.explanationDepth, "analytical_extension");
  assert.equal(immediateUnderstood.adaptivePlan.adaptationProfile.exampleDifficulty, "transfer_challenge");
  assert.equal(immediateUnderstood.adaptivePlan.strategySelection.selectedAdaptiveStrategy, "guided_discovery");

  // =========================================================================
  // 3. VAGUE / GENERIC VOCAB / BARE FORMULA -> NEVER FALSELY CLAIMS UNDERSTANDING
  // =========================================================================
  const falseUnderstandingTraps = [
    "Because current, resistance, and voltage are in the circuit.",
    "Because I = V / R.",
    "I thought about it.",
    "क्योंकि परिपथ में विद्युत धारा, वोल्टेज और प्रतिरोध होते हैं।",
    "Kyunki circuit mein current, voltage aur resistance hote hain.",
  ];

  for (const trapReasoning of falseUnderstandingTraps) {
    const out = buildAdaptiveExplanationPlan({
      className: "Class 10",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      chapterSlug: "electricity",
      topic: "Ohm's Law",
      question: "Check my answer",
      language: /[\u0900-\u097F]/.test(trapReasoning)
        ? "Hindi"
        : /kyunki/i.test(trapReasoning)
          ? "Hinglish"
          : "English",
      answerEvaluation: {
        question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
        studentAnswer: "3 A",
        correctAnswer: "3 A",
        studentReasoning: trapReasoning,
        confidence: "confident",
      },
    });
    assert.equal(
      out.decision.misconceptionState,
      "insufficient_evidence",
      `Must NOT falsely claim understanding for "${trapReasoning}"`
    );
    assert.equal(out.adaptivePlan.dialoguePlan.verificationRequiredBeforeProgress, true);
    assert.equal(out.adaptivePlan.dialoguePlan.revealAnswerNow, false);
    assert.ok(out.adaptivePlan.dialoguePlan.meaningfulQuestion);
    assert.equal(
      isGenericEmptyCheckQuestion(out.adaptivePlan.dialoguePlan.meaningfulQuestion),
      false
    );
  }

  // =========================================================================
  // 4. REPEATED MISCONCEPTIONS (TRUSTED SERVER EVIDENCE) -> REPAIR + PREREQUISITE
  // =========================================================================
  const repeatedMisconception = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "Why is my fraction answer wrong again?",
    language: "English",
    trustedPriorMissCount: 2,
    trustedRecentAccuracyPct: 40,
    trustedEvidenceAvailable: true,
    answerEvaluation: {
      question: "Which fraction is larger: 1/2 or 1/4?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      studentReasoning: "Bigger denominator means bigger fraction because 4 is greater than 2.",
      confidence: "confident",
    },
  });

  assert.equal(repeatedMisconception.decision.misconceptionState, "confirmed_misconception");
  assert.equal(repeatedMisconception.decision.requiresPrerequisiteRevision, true);
  assert.equal(repeatedMisconception.adaptivePlan.strategySelection.prerequisiteBridgeActive, true);
  assert.equal(repeatedMisconception.adaptivePlan.adaptationProfile.guidanceLevel, "high_scaffold");
  assert.equal(repeatedMisconception.adaptivePlan.adaptationProfile.pacing, "micro_step_pause");
  assert.equal(repeatedMisconception.adaptivePlan.visualPlan.simulationId, "math-fractions");
  assert.equal(repeatedMisconception.adaptivePlan.visualPlan.modality, "fraction_model");

  // =========================================================================
  // 5. STRATEGY CHANGES AFTER FAILED EXPLANATIONS (MEANINGFUL MODALITY PIVOT)
  // =========================================================================
  const afterFailedSimple = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "I still don't get why 1/2 is larger than 1/4",
    language: "English",
    triedStrategies: ["simpler_breakdown"],
    failedStrategies: ["simpler_breakdown"],
  });

  assert.notEqual(
    afterFailedSimple.adaptivePlan.strategySelection.selectedAdaptiveStrategy,
    "simple_explanation",
    "Must NOT repeat failed simple_explanation"
  );
  assert.equal(afterFailedSimple.adaptivePlan.strategySelection.modalityChanged, true);
  assert.notEqual(
    afterFailedSimple.adaptivePlan.strategySelection.modalityGroup,
    "verbal_simplified"
  );
  assert.equal(
    afterFailedSimple.adaptivePlan.dialoguePlan.currentStage,
    "switch_strategy_on_stall"
  );

  // Determinism check: identical inputs produce byte-identical plan
  const repeatDeterminism = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "I still don't get why 1/2 is larger than 1/4",
    language: "English",
    triedStrategies: ["simpler_breakdown"],
    failedStrategies: ["simpler_breakdown"],
  });
  assert.deepEqual(afterFailedSimple.adaptivePlan, repeatDeterminism.adaptivePlan);

  // Chained failures continue switching across distinct modalities without repeating
  const afterTwoFailures = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "Still unclear, try another way",
    language: "English",
    triedStrategies: [
      "simpler_breakdown",
      afterFailedSimple.decision.selectedStrategy,
    ],
    failedStrategies: [
      "simpler_breakdown",
      afterFailedSimple.decision.selectedStrategy,
    ],
  });
  assert.notEqual(
    afterTwoFailures.adaptivePlan.strategySelection.selectedAdaptiveStrategy,
    afterFailedSimple.adaptivePlan.strategySelection.selectedAdaptiveStrategy
  );
  assert.notEqual(
    afterTwoFailures.adaptivePlan.strategySelection.selectedAdaptiveStrategy,
    "simple_explanation"
  );

  // =========================================================================
  // 6. CLASS-LEVEL PERSONALIZATION & NCERT ACCURACY INVARIANTS
  // =========================================================================
  const class2 = buildAdaptiveExplanationPlan({
    className: "Class 2",
    classNumber: 2,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Shapes",
    chapterSlug: "shapes",
    topic: "Triangles and Squares",
    question: "What is a triangle?",
    language: "English",
  });
  const class12 = buildAdaptiveExplanationPlan({
    className: "Class 12",
    classNumber: 12,
    subject: "Physics",
    subjectSlug: "physics",
    chapter: "Current Electricity",
    chapterSlug: "current-electricity",
    topic: "Ohm's Law and Resistance",
    question: "How does resistance affect current when V = 12 V?",
    language: "English",
  });

  assert.equal(class2.adaptivePlan.adaptationProfile.classBand, "primary_early");
  assert.equal(class2.adaptivePlan.adaptationProfile.vocabularyComplexity, "concrete_everyday");
  assert.equal(class2.adaptivePlan.adaptationProfile.sentenceLength, "very_short");
  assert.equal(class2.adaptivePlan.adaptationProfile.maxSteps, 2);
  assert.equal(
    class2.adaptivePlan.adaptationProfile.mathematicalNotationStyle,
    "words_first_with_simple_numbers"
  );

  assert.equal(class12.adaptivePlan.adaptationProfile.classBand, "senior_secondary");
  assert.equal(class12.adaptivePlan.adaptationProfile.vocabularyComplexity, "exam_rigorous");
  assert.equal(
    class12.adaptivePlan.adaptationProfile.mathematicalNotationStyle,
    "formal_equations_and_units"
  );
  assert.ok(
    class12.adaptivePlan.adaptationProfile.accuracyInvariants.some((i) =>
      i.includes("V = I × R")
    ),
    "Must preserve Ohm's law NCERT accuracy invariant"
  );

  // Even simplified explanation preserves NCERT accuracy invariants (e.g. Helium duplet = 2)
  const simplifiedChem = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Periodic Classification of Elements",
    chapterSlug: "periodic-classification",
    topic: "Helium and Group 18 Valence Electrons",
    question: "Explain Helium valence electrons in very simple words",
    language: "English",
    requestedAdaptiveStrategy: "simple_explanation",
  });
  assert.equal(
    simplifiedChem.adaptivePlan.strategySelection.selectedAdaptiveStrategy,
    "simple_explanation"
  );
  assert.ok(
    simplifiedChem.adaptivePlan.adaptationProfile.accuracyInvariants.some((i) =>
      i.includes("Helium") && i.includes("2 valence electrons")
    ),
    "Simplifying language must NEVER soften Helium Group 18 duplet accuracy"
  );

  // =========================================================================
  // 7. VISUAL AVAILABILITY, DECORATIVE SUPPRESSION & UNSUPPORTED SIM FALLBACK
  // =========================================================================
  // 7A. Pure standalone definition -> decorative visuals suppressed
  const pureDefinition = buildAdaptiveExplanationPlan({
    className: "Class 8",
    classNumber: 8,
    subject: "History",
    subjectSlug: "history",
    chapter: "How When and Where",
    chapterSlug: "how-when-and-where",
    topic: "Colonialism",
    question: "What does colonialism mean?",
    language: "English",
    lessonContext: {
      stepTitle: "Definition of Colonialism",
      boardContent: "Colonialism: political and economic control by one country over another.",
    },
  });
  assert.equal(pureDefinition.adaptivePlan.visualPlan.visualNeeded, false);
  assert.equal(pureDefinition.adaptivePlan.visualPlan.decorativeSuppressed, true);
  assert.equal(pureDefinition.adaptivePlan.visualPlan.simulationId, null);

  // 7B. Unsupported / invented simulation ID -> NEVER echoed as valid; graceful fallback!
  const unsupportedSim = buildAdaptiveExplanationPlan({
    className: "Class 9",
    classNumber: 9,
    subject: "Social Science",
    subjectSlug: "social-science",
    chapter: "French Revolution",
    chapterSlug: "french-revolution",
    topic: "Estates General",
    question: "Show me a visual diagram of the three estates",
    language: "English",
    requestedAdaptiveStrategy: "visual_diagram",
    rawRequestedSimulationId: "invented-history-vr-simulator-999",
  });
  assert.equal(unsupportedSim.adaptivePlan.visualPlan.simulationId, null);
  assert.equal(unsupportedSim.adaptivePlan.visualPlan.modality, "board_diagram");
  assert.ok(
    unsupportedSim.adaptivePlan.visualPlan.fallbackNote?.includes(
      "invented-history-vr-simulator-999"
    ),
    "Unsupported simulation must log explicit fallback note instead of inventing an asset"
  );

  // 7C. Verified simulation check (every non-null simulationId exists in INTERACTIVE_SIMULATION_CATALOG)
  const angleLab = buildAdaptiveExplanationPlan({
    className: "Class 7",
    classNumber: 7,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Lines and Angles",
    chapterSlug: "lines-and-angles",
    topic: "Right Angles and Acute Angles",
    question: "Show me an angle diagram",
    language: "English",
  });
  assert.equal(angleLab.adaptivePlan.visualPlan.simulationId, "math-angles");
  assert.equal(angleLab.adaptivePlan.visualPlan.modality, "geometry_demonstration");
  assert.ok(
    angleLab.adaptivePlan.visualPlan.simulationId! in INTERACTIVE_SIMULATION_CATALOG
  );

  // =========================================================================
  // 8. GUIDED DIALOGUE: NO ANSWER DUMPING & NO GENERIC "DO YOU UNDERSTAND?"
  // =========================================================================
  const carelessSlip = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Mensuration",
    chapterSlug: "mensuration",
    topic: "Area of Rectangle",
    question: "Check my area calculation",
    language: "English",
    answerEvaluation: {
      question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
      studentAnswer: "22 cm²",
      correctAnswer: "24 cm²",
      studentReasoning: "Area = length × width so 6 × 4 = 22",
      confidence: "somewhat",
    },
  });
  assert.equal(carelessSlip.decision.misconceptionState, "possible_careless_error");
  assert.equal(carelessSlip.adaptivePlan.dialoguePlan.currentStage, "provide_targeted_hint");
  assert.equal(
    carelessSlip.adaptivePlan.dialoguePlan.revealAnswerNow,
    false,
    "Careless slip with sound method should guide with hint rather than dumping answer"
  );

  // Generic empty checks MUST be detected & replaced across EN/HI/Hinglish
  const bannedChecks = [
    "Do you understand?",
    "Did you understand?",
    "Is that clear?",
    "Got it?",
    "Makes sense?",
    "Any doubts?",
    "समझ आया?",
    "क्या आप समझ गए?",
    "Samajh aaya?",
    "Clear hai?",
  ];
  for (const bad of bannedChecks) {
    assert.equal(isGenericEmptyCheckQuestion(bad), true, `Must reject generic prompt: ${bad}`);
    const cleaned = sanitizeOrReplaceMicroCheck({
      candidateQuestion: bad,
      topic: "Ohm's Law",
      strategy: "worked_example",
      language: "English",
    });
    assert.equal(isGenericEmptyCheckQuestion(cleaned), false);
    assert.ok(cleaned.includes("Ohm's Law"));
  }

  // =========================================================================
  // 9. MODULE E: TRUSTED EFFECTIVENESS TRACKING (NO CLICKS/XP/UNVERIFIED BOOST)
  // =========================================================================
  const verifiedOutcomeMeta = buildServerVerifiedOutcomeMetadata({
    preMisconceptionState: "likely_misconception",
    postMisconceptionState: "demonstrated_understanding",
    strategyUsed: "worked_example",
    previousStrategy: "visual_analogy",
    attemptNumber: 2,
    trustedPriorMissCount: 1,
  });
  assert.equal(verifiedOutcomeMeta.verifiedRecovery, true);
  assert.equal(verifiedOutcomeMeta.strategyChanged, true);

  // Unverified clicks / XP / long answers / thumbs-up WITHOUT server_verified_diagnostic MUST BE IGNORED
  const fakeEngagementProfile = aggregateTrustedStrategyEffectiveness([
    {
      event_type: "strategy_feedback",
      subject_slug: "mathematics",
      metadata: { strategy: "simple_explanation", helpful: true, clicks: 45, xp: 900, answerLength: 400 },
    },
    {
      event_type: "strategy_feedback",
      subject_slug: "mathematics",
      metadata: { evidenceSource: "client_click", verifiedRecovery: true, strategyUsed: "simple_explanation" },
    },
  ]);
  assert.equal(fakeEngagementProfile.available, false);
  assert.equal(fakeEngagementProfile.totalVerifiedRecoveries, 0);
  assert.equal(fakeEngagementProfile.topVerifiedStrategies.length, 0);
  assert.equal(fakeEngagementProfile.ignoredUnverifiedSignalsCount, 2);

  // Genuine cryptographically server-verified recovery boosts `worked_example` deterministically (and respects subject filter!)
  const signedScienceOutcome = buildSignedServerStrategyOutcomeRow({
    studentId: "w52-unit-student",
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohms-law",
    outcome: verifiedOutcomeMeta,
  });
  const signedMathOutcome = buildSignedServerStrategyOutcomeRow({
    studentId: "w52-unit-student",
    classNumber: 6,
    subjectSlug: "mathematics",
    chapterSlug: "fractions",
    topicSlug: "comparing-fractions",
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "confirmed_misconception",
      postMisconceptionState: "demonstrated_understanding",
      strategyUsed: "concept_comparison",
      previousStrategy: "visual_analogy",
      attemptNumber: 3,
      trustedPriorMissCount: 2,
    }),
  });
  assert.ok(signedScienceOutcome && signedMathOutcome);

  const trustedProfile = aggregateTrustedStrategyEffectiveness(
    [signedScienceOutcome, signedMathOutcome],
    { subjectSlug: "science", expectedStudentId: "w52-unit-student" }
  );
  assert.equal(trustedProfile.available, true);
  assert.deepEqual(trustedProfile.topVerifiedStrategies, ["worked_example"]);

  const boostedSelection = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Why does current drop when resistance doubles?",
    language: "English",
    effectivenessProfile: trustedProfile,
  });
  assert.equal(
    boostedSelection.adaptivePlan.strategySelection.selectedAdaptiveStrategy,
    "worked_example"
  );
  assert.equal(
    boostedSelection.adaptivePlan.strategySelection.usedTrustedEffectivenessBoost,
    true
  );

  // =========================================================================
  // 10. MULTILINGUAL CONTINUITY & MODULE G DETERMINISTIC FALLBACK
  // =========================================================================
  const enTurn = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Explain Ohm's law for V=12 V and R=4 Ω",
    language: "English",
    dialogueContext: {
      languageIndependentKey: "topic-ohm:step-2",
      attemptCountOnConcept: 1,
      preservedReasoning: "I thought V and R multiply",
      previousLanguage: "English",
    },
  });

  const hiSwitchedTurn = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "इसे हिंदी में आगे समझाएँ (V=12 V, R=4 Ω)",
    language: "Hindi",
    dialogueContext: {
      languageIndependentKey: enTurn.adaptivePlan.continuity.languageIndependentKey,
      currentStage: enTurn.adaptivePlan.dialoguePlan.nextExpectedStage,
      activeStrategy: enTurn.adaptivePlan.strategySelection.selectedAdaptiveStrategy,
      attemptCountOnConcept: enTurn.adaptivePlan.dialoguePlan.dialogueTurnNumber,
      preservedReasoning: enTurn.adaptivePlan.dialoguePlan.preservedStudentReasoning ?? undefined,
      previousLanguage: "English",
    },
  });

  assert.equal(hiSwitchedTurn.adaptivePlan.continuity.languageSwitchedMidExplanation, true);
  assert.equal(
    hiSwitchedTurn.adaptivePlan.continuity.languageIndependentKey,
    "topic-ohm:step-2"
  );
  assert.equal(
    hiSwitchedTurn.adaptivePlan.dialoguePlan.preservedStudentReasoning,
    "I thought V and R multiply"
  );
  assert.ok(
    hiSwitchedTurn.adaptivePlan.continuity.preservedFormulas.some((f) => f.includes("12"))
  );

  // Prompt block contains adaptation & continuity directives
  const promptBlock = buildAdaptiveExplanationPromptBlock(hiSwitchedTurn.adaptivePlan);
  assert.ok(promptBlock.includes("Mid-Explanation Language Continuity"));
  assert.ok(promptBlock.includes("NEVER ask generic empty checks"));

  // Module G Deterministic Fallback across English, Hindi, Hinglish + no answer dumping on careless slip
  for (const lang of ["English", "Hindi", "Hinglish"] as const) {
    const planOut = buildAdaptiveExplanationPlan({
      className: "Class 6",
      classNumber: 6,
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Mensuration",
      chapterSlug: "mensuration",
      topic: "Area of Rectangle",
      question: "Check my work",
      language: lang,
      answerEvaluation: {
        question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
        studentAnswer: "22 cm²",
        correctAnswer: "24 cm²",
        studentReasoning: "Area = length × width so 6 × 4 = 22",
        confidence: "somewhat",
      },
    });
    const fb = buildAdaptiveDeterministicFallback({
      topic: "Area of Rectangle",
      subject: "Mathematics",
      language: lang,
      decision: planOut.decision,
      adaptivePlan: planOut.adaptivePlan,
      misconceptionContext: {
        question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
        studentAnswer: "22 cm²",
        correctAnswer: "24 cm²",
        studentReasoning: "Area = length × width so 6 × 4 = 22",
      },
    });
    assert.ok(fb.answer.length > 20);
    assert.equal(
      fb.answer.includes("24 cm²"),
      false,
      `Fallback (${lang}) must NOT dump final answer 24 cm² when revealAnswerNow is false`
    );
    assert.ok(fb.microCheck?.question);
    assert.equal(isGenericEmptyCheckQuestion(fb.microCheck?.question), false);
    if (lang === "Hindi") {
      assert.ok(/[\u0900-\u097F]/.test(fb.answer), "Hindi fallback must render Devanagari");
    }
  }

  console.log("PASS: tests/wave5-2-adaptive-explanation.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-2-adaptive-explanation.test.ts", err);
  process.exit(1);
});
