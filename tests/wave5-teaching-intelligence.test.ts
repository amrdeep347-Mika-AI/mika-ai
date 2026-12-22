import assert from "node:assert/strict";
import {
  ALL_TEACHING_STRATEGIES,
  buildAdaptiveTutorPrompt,
  buildDeterministicTutorFallback,
  STRATEGY_BY_ID,
  TEACHING_STRATEGIES,
} from "../src/lib/ai/adaptiveTutor";
import {
  detectExplicitArithmeticSlip,
  evaluateDiagnosticReasoning,
  extractPreservedFormulasAndNumbers,
  normalizeReasoningForAnalysis,
  resolveAuthoritativeCorrectness,
  toLegacyMisconceptionHint,
} from "../src/lib/teaching/diagnosticReasoning";
import { decideTeachingMove } from "../src/lib/teaching/teachingIntelligenceEngine";
import { teachingDecisionSchema } from "../src/lib/teaching/schemas";
import {
  buildCoachFactSheet,
  buildDeterministicCoachBriefing,
  buildDeterministicStudyBlocksAndWeek,
} from "../src/lib/coach/deterministicCoach";
import { buildUnifiedLearningProfile } from "../src/lib/intelligence/unifiedProfile";
import { buildSmartRevisionPlan } from "../src/lib/intelligence/revisionPlanner";
import { buildPersonalisedLearningPath } from "../src/lib/intelligence/learningPath";
import { evaluateLearningGoals } from "../src/lib/intelligence/goalsEngine";
import type { CommonMistake } from "../src/lib/ai/types";
import type { DashboardSubjectNode } from "../src/lib/dashboard/analytics";
import type { StudentDeviceLearningState } from "../src/lib/dashboard/learningTracker";

const FRACTION_COMMON_MISTAKES: CommonMistake[] = [
  {
    id: "cm-frac-1",
    mistake: "Thinking 1/4 > 1/2 because 4 is greater than 2",
    whyItIsWrong: "A larger denominator cuts the whole into more, smaller equal parts.",
    correctApproach: "Compare equal-sized parts visually or convert to a common denominator.",
  },
];

async function main() {
  // =========================================================================
  // 1. Strategy Catalog Integrity & Wave 2 Backward Compatibility
  // =========================================================================
  assert.equal(
    TEACHING_STRATEGIES.length,
    9,
    "Core Wave 2 TEACHING_STRATEGIES length must remain 9 for backward compatibility"
  );
  assert.equal(ALL_TEACHING_STRATEGIES.length, 11);
  for (const requiredId of [
    "visual_analogy",
    "step_by_step",
    "diagram_model",
    "real_life_story",
    "guided_discovery",
    "worked_example",
    "guided_check",
    "prerequisite_revision",
  ] as const) {
    assert.ok(STRATEGY_BY_ID[requiredId], `Missing required Wave 5.1 strategy: ${requiredId}`);
  }

  // =========================================================================
  // 2. W5-05 REGRESSION: BROAD CONCEPT VOCABULARY + "BECAUSE" MUST NEVER
  //    FALSELY AWARD DEMONSTRATED UNDERSTANDING (ALL CONCEPT DOMAINS!)
  // =========================================================================

  // 2A. Exact Codex W5-05 reproduction (Ohm's law)
  const codexOhmsRepro = evaluateDiagnosticReasoning({
    evaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "3 A",
      correctAnswer: "3 A",
      isCorrect: true,
      studentReasoning: "Because current, resistance, and voltage are in the circuit.",
      confidence: "confident",
    },
    language: "English",
    topic: "Ohm's Law",
    subject: "Science",
  });
  assert.equal(
    codexOhmsRepro.misconceptionState,
    "insufficient_evidence",
    "EXACT W5-05 REPRO: generic electricity vocab MUST return insufficient_evidence, never demonstrated_understanding"
  );
  assert.equal(codexOhmsRepro.requiresDiagnosticQuestion, true);
  assert.ok(codexOhmsRepro.diagnosticQuestion && codexOhmsRepro.diagnosticQuestion.length > 10);

  // Memorized formula without meaningful application on numerical problem -> insufficient_evidence
  const memFormulaOnly = evaluateDiagnosticReasoning({
    evaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "3 A",
      correctAnswer: "3 A",
      studentReasoning: "Because Ohm's law is V = IR.",
      confidence: "confident",
    },
    language: "English",
    topic: "Ohm's Law",
    subject: "Science",
  });
  assert.equal(memFormulaOnly.misconceptionState, "insufficient_evidence");

  // 2B. Generic concept-word counterexamples across EVERY curriculum concept group!
  const genericConceptVocabCases: Array<{
    domain: string;
    question: string;
    answer: string;
    reasoning: string;
    language: "English" | "Hindi" | "Hinglish";
    topic: string;
    subject: string;
  }> = [
    {
      domain: "Electricity (Devanagari Hindi)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "क्योंकि परिपथ में विद्युत धारा, प्रतिरोध और वोल्टेज होते हैं।",
      language: "Hindi",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      domain: "Electricity (Romanized Hindi)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "Kyunki paripath mein dhara, pratirodh aur vibhavantar hote hain.",
      language: "Hinglish",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      domain: "Electricity (Hinglish)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "Kyunki circuit mein current, resistance aur voltage hote hain.",
      language: "Hinglish",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      domain: "Fractions (English)",
      question: "Which fraction is larger: 1/2 or 1/4?",
      answer: "1/2",
      reasoning: "Because fractions have a numerator, denominator, and equal slices.",
      language: "English",
      topic: "Comparing Fractions",
      subject: "Mathematics",
    },
    {
      domain: "Fractions (Hindi)",
      question: "Which fraction is larger: 1/2 or 1/4?",
      answer: "1/2",
      reasoning: "क्योंकि भिन्न में अंश, हर और बराबर टुकड़े होते हैं।",
      language: "Hindi",
      topic: "Comparing Fractions",
      subject: "Mathematics",
    },
    {
      domain: "Fractions (Hinglish)",
      question: "Which fraction is larger: 1/2 or 1/4?",
      answer: "1/2",
      reasoning: "Kyunki fraction mein numerator, denominator aur equal parts hote hain.",
      language: "Hinglish",
      topic: "Comparing Fractions",
      subject: "Mathematics",
    },
    {
      domain: "Area and Perimeter",
      question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
      answer: "24 cm²",
      reasoning: "Because a rectangle has length, width, area, and perimeter.",
      language: "English",
      topic: "Area and Perimeter",
      subject: "Mathematics",
    },
    {
      domain: "Gravity & Forces",
      question: "In vacuum, do a 10 kg stone and a 1 kg stone fall with the same acceleration?",
      answer: "Yes",
      reasoning: "Because gravity, mass, force, and acceleration act on falling objects.",
      language: "English",
      topic: "Gravitation",
      subject: "Physics",
    },
    {
      domain: "Triangles & Angles",
      question: "What is the sum of interior angles of a triangle?",
      answer: "180°",
      reasoning: "Because a triangle has three angles, three sides, and vertices.",
      language: "English",
      topic: "Triangles",
      subject: "Mathematics",
    },
    {
      domain: "Atoms & Periodic Table",
      question: "How many valence electrons does Helium have?",
      answer: "2",
      reasoning: "Because atoms have protons, neutrons, and electron shells in the periodic table.",
      language: "English",
      topic: "Periodic Classification",
      subject: "Chemistry",
    },
    {
      domain: "Biology / Cells",
      question: "Which organelle releases usable energy in a cell?",
      answer: "Mitochondria",
      reasoning: "Because cells have a nucleus, mitochondria, and cytoplasm.",
      language: "English",
      topic: "Cell Structure",
      subject: "Biology",
    },
    {
      domain: "Bare memorized formula without application (I = V / R)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "Because I = V / R.",
      language: "English",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      domain: "Bare memorized formula without application (Area = L × W)",
      question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
      answer: "24 cm²",
      reasoning: "Because Area = L × W.",
      language: "English",
      topic: "Area of Rectangle",
      subject: "Mathematics",
    },
    {
      domain: "Restating givens + formula name without applying operation",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "Because voltage is 12 V and resistance is 4 Ω in Ohm's law V = IR.",
      language: "English",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      domain: "Trivial fraction tautology (1/2 = 1/2)",
      question: "Which fraction is larger: 1/2 or 1/4?",
      answer: "1/2",
      reasoning: "Because 1/2 = 1/2.",
      language: "English",
      topic: "Comparing Fractions",
      subject: "Mathematics",
    },
    {
      domain: "Algebra / Equations",
      question: "Solve 2x + 4 = 14",
      answer: "x = 5",
      reasoning: "Because equations have variables, LHS, and RHS.",
      language: "English",
      topic: "Linear Equations",
      subject: "Mathematics",
    },
  ];

  for (const tc of genericConceptVocabCases) {
    const res = evaluateDiagnosticReasoning({
      evaluation: {
        question: tc.question,
        studentAnswer: tc.answer,
        correctAnswer: tc.answer,
        studentReasoning: tc.reasoning,
        confidence: "confident",
      },
      language: tc.language,
      topic: tc.topic,
      subject: tc.subject,
    });
    assert.equal(
      res.misconceptionState,
      "insufficient_evidence",
      `[W5-05 Generic Vocab: ${tc.domain}] MUST return insufficient_evidence, got ${res.misconceptionState}`
    );
    assert.equal(res.requiresDiagnosticQuestion, true);
  }

  // 2C. W5-05 POSITIVE VERIFICATION: Genuine understanding in natural student wording
  //     (English, Devanagari Hindi, Romanized Hindi, Hinglish) -> MUST return demonstrated_understanding!
  const genuineUnderstandingCases: Array<{
    label: string;
    question: string;
    answer: string;
    reasoning: string;
    language: "English" | "Hindi" | "Hinglish";
    topic: string;
    subject: string;
  }> = [
    {
      label: "Ohm's Law arbitrary numbers (V=20, R=5 -> 4 A)",
      question: "Using Ohm's law, find current when V=20 V and R=5 Ω.",
      answer: "4 A",
      reasoning: "Divide 20 V by 5 Ω to get 4 A.",
      language: "English",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      label: "Speed arbitrary numbers (100 km / 2 h = 50 km/h)",
      question: "Find the speed of a car travelling 100 km in 2 hours.",
      answer: "50 km/h",
      reasoning: "Speed is distance divided by time, so dividing 100 km by 2 hours gives 50 km/h.",
      language: "English",
      topic: "Motion and Time",
      subject: "Science",
    },
    {
      label: "Area arbitrary numbers (8 cm × 3 cm = 24 cm²)",
      question: "Find the area of a rectangle of length 8 cm and width 3 cm.",
      answer: "24 cm²",
      reasoning: "Multiplying length 8 cm by width 3 cm gives 24 cm².",
      language: "English",
      topic: "Area of Rectangle",
      subject: "Mathematics",
    },
    {
      label: "Ohm's Law with explicit working (EN)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "By Ohm's law I = V / R, so 12 / 4 = 3 A.",
      language: "English",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      label: "Ohm's Law own-words operational (EN)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "Current equals voltage divided by resistance, so dividing 12 V by 4 Ω gives 3 A.",
      language: "English",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      label: "Ohm's Law (Devanagari Hindi)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "ओम के नियम के अनुसार 12 वोल्ट को 4 ओम प्रतिरोध से भाग देने पर 3 A धारा मिलती है।",
      language: "Hindi",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      label: "Ohm's Law (Romanized Hindi)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "Vibhavantar 12 ko pratirodh 4 se bhag dene par dhara 3 A milti hai.",
      language: "Hinglish",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      label: "Ohm's Law (Hinglish)",
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      answer: "3 A",
      reasoning: "Voltage 12 ko resistance 4 se divide karne par current 3 A aata hai.",
      language: "Hinglish",
      topic: "Ohm's Law",
      subject: "Science",
    },
    {
      label: "Fractions comparison (EN alternative wording)",
      question: "Which fraction is larger: 1/2 or 1/4?",
      answer: "1/2",
      reasoning: "Fewer equal divisions mean each share is bigger, and 1/2 = 2/4 which is more than 1/4.",
      language: "English",
      topic: "Comparing Fractions",
      subject: "Mathematics",
    },
    {
      label: "Fractions comparison (Devanagari Hindi)",
      question: "Which fraction is larger: 1/2 or 1/4?",
      answer: "1/2",
      reasoning: "एक रोटी को 2 बराबर हिस्सों में बाँटने पर हर टुकड़ा 4 बराबर हिस्सों के टुकड़े से बड़ा होता है।",
      language: "Hindi",
      topic: "Comparing Fractions",
      subject: "Mathematics",
    },
    {
      label: "Fractions comparison (Hinglish)",
      question: "Which fraction is larger: 1/2 or 1/4?",
      answer: "1/2",
      reasoning: "Ek roti ko 2 barabar hisson mein baantne par har tukda 4 barabar hisson ke tukde se bada hota hai.",
      language: "Hinglish",
      topic: "Comparing Fractions",
      subject: "Mathematics",
    },
    {
      label: "Area calculation & explanation (EN)",
      question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
      answer: "24 cm²",
      reasoning: "Area of a rectangle is length times width, so multiplying 6 cm by 4 cm gives 24 cm².",
      language: "English",
      topic: "Area of Rectangle",
      subject: "Mathematics",
    },
    {
      label: "Area calculation (Devanagari Hindi)",
      question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
      answer: "24 cm²",
      reasoning: "आयत का क्षेत्रफल लंबाई × चौड़ाई होता है, इसलिए ६ × ४ = २४ cm²।",
      language: "Hindi",
      topic: "Area of Rectangle",
      subject: "Mathematics",
    },
    {
      label: "Triangle angle sum (EN)",
      question: "What is the sum of interior angles of a triangle?",
      answer: "180°",
      reasoning: "The three interior angles of any triangle always add up to 180°, equal to a straight line.",
      language: "English",
      topic: "Triangles",
      subject: "Mathematics",
    },
    {
      label: "Triangle angle sum (Devanagari Hindi)",
      question: "What is the sum of interior angles of a triangle?",
      answer: "180°",
      reasoning: "किसी भी त्रिभुज के तीनों अंतः कोणों का योग हमेशा 180° होता है।",
      language: "Hindi",
      topic: "Triangles",
      subject: "Mathematics",
    },
    {
      label: "Gravity independence of mass (EN)",
      question: "In vacuum, do a 10 kg stone and a 1 kg stone fall with the same acceleration?",
      answer: "Yes",
      reasoning: "Gravitational acceleration does not depend on mass, so without air resistance both fall at the same rate.",
      language: "English",
      topic: "Gravitation",
      subject: "Physics",
    },
    {
      label: "Algebra equation balancing (EN)",
      question: "Solve 2x + 4 = 14",
      answer: "x = 5",
      reasoning: "Subtracting 4 from both sides gives 2x = 10, and dividing both sides by 2 gives x = 5.",
      language: "English",
      topic: "Linear Equations",
      subject: "Mathematics",
    },
    {
      label: "Helium duplet shell (EN)",
      question: "How many valence electrons does Helium have?",
      answer: "2",
      reasoning: "Helium has only 2 electrons total, filling its first K shell as a stable duplet.",
      language: "English",
      topic: "Periodic Classification",
      subject: "Chemistry",
    },
    {
      label: "Mitochondria cellular respiration (EN)",
      question: "Which organelle releases usable energy in a cell?",
      answer: "Mitochondria",
      reasoning: "Mitochondria break down glucose during cellular respiration to release usable ATP energy.",
      language: "English",
      topic: "Cell Structure",
      subject: "Biology",
    },
  ];

  for (const tc of genuineUnderstandingCases) {
    const res = evaluateDiagnosticReasoning({
      evaluation: {
        question: tc.question,
        studentAnswer: tc.answer,
        correctAnswer: tc.answer,
        studentReasoning: tc.reasoning,
        confidence: "confident",
      },
      language: tc.language,
      topic: tc.topic,
      subject: tc.subject,
    });
    assert.equal(
      res.misconceptionState,
      "demonstrated_understanding",
      `[W5-05 Positive: ${tc.label}] expected demonstrated_understanding, got ${res.misconceptionState}`
    );
    assert.equal(res.requiresDiagnosticQuestion, false);
  }

  // =========================================================================
  // 3. W5-06 AUTHORITATIVE CORRECTNESS & UNTRUSTED CLIENT COUNT DEFENSE
  // =========================================================================

  // 3A. Client isCorrect: false MUST NOT override exact matching answer!
  const clientFalseOnMatch = resolveAuthoritativeCorrectness({
    question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
    studentAnswer: "3 A",
    correctAnswer: "3 A",
    isCorrect: false,
  });
  assert.equal(clientFalseOnMatch.isCorrect, true, "Matching answer must remain correct even if client sends isCorrect: false");
  assert.equal(clientFalseOnMatch.clientClaimDisagreed, true);

  // 3B. Client isCorrect: true MUST NOT override mismatching answer!
  const clientTrueOnMismatch = resolveAuthoritativeCorrectness({
    question: "Which fraction is larger: 1/2 or 1/4?",
    studentAnswer: "1/4",
    correctAnswer: "1/2",
    isCorrect: true,
  });
  assert.equal(clientTrueOnMismatch.isCorrect, false);
  assert.equal(clientTrueOnMismatch.spoofedClaimRejected, true);

  // 3C. Equivalent supported units & mathematical formatting match safely; mismatched units NEVER match!
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "3A", correctAnswer: "3 A" }).isCorrect, true);
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "3.0 amperes", correctAnswer: "3 A" }).isCorrect, true);
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "24 cm2", correctAnswer: "24 cm²" }).isCorrect, true);
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "0.5", correctAnswer: "1/2" }).isCorrect, true);
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "90 deg", correctAnswer: "90°" }).isCorrect, true);
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "x=5", correctAnswer: "x = 5" }).isCorrect, true);
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "3 V", correctAnswer: "3 A" }).isCorrect, false, "Different physical units MUST NOT match");
  assert.equal(resolveAuthoritativeCorrectness({ question: "q", studentAnswer: "24 m²", correctAnswer: "24 cm²" }).isCorrect, false, "Different area units MUST NOT match");

  // 3D. Exact Codex W5-06 reproduction: lone vague wrong answer + untrusted timesMissed: 20 -> insufficient_evidence!
  const forgedRepetitionDirect = evaluateDiagnosticReasoning({
    evaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      isCorrect: false,
      studentReasoning: "I thought about it.",
      timesMissed: 20, // untrusted client claim!
    },
    language: "English",
    topic: "Ohm's Law",
    subject: "Science",
    // NO trustedPriorMissCount supplied!
  });
  assert.equal(
    forgedRepetitionDirect.misconceptionState,
    "insufficient_evidence",
    "W5-06: Untrusted client timesMissed: 20 MUST NOT escalate a vague single miss to likely_misconception"
  );
  assert.ok(
    forgedRepetitionDirect.evidence.some((e) => e.signal === "untrusted_client_repetition_ignored")
  );

  // 3E. Genuine server-backed trustedPriorMissCount >= 1 DOES establish repeated failure!
  const trustedRepeatedMiss = evaluateDiagnosticReasoning({
    evaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      studentReasoning: "I thought about it.",
    },
    language: "English",
    topic: "Ohm's Law",
    subject: "Science",
    trustedPriorMissCount: 2, // authoritative server record
  });
  assert.equal(
    trustedRepeatedMiss.misconceptionState,
    "likely_misconception",
    "Trusted server repetition history must legitimately identify repeated struggle"
  );

  // =========================================================================
  // 4. W5-02 & W5-03 COUNTEREXAMPLES, SLIPS & MISCONCEPTION PARITY
  // =========================================================================
  for (const text of [
    "I thought about it.",
    "I used the formula.",
    "I guessed.",
    "Because today is sunny and I like playing cricket.",
    "Water boils at 100 degrees Celsius.",
    "Used Ohm's law.",
    "Wait no, maybe it is the opposite of what I thought.",
  ]) {
    const r = evaluateDiagnosticReasoning({
      evaluation: {
        question: "What is the SI unit of electrical resistance?",
        studentAnswer: "Volt",
        correctAnswer: "Ohm",
        studentReasoning: text,
      },
      language: "English",
      topic: "Ohm's Law",
      subject: "Science",
    });
    assert.equal(r.misconceptionState, "insufficient_evidence");
  }

  for (const tc of [
    { reasoning: "Because I remembered it.", expected: "insufficient_evidence" },
    { reasoning: "I guessed.", expected: "insufficient_evidence" },
    { reasoning: "I used the formula.", expected: "insufficient_evidence" },
    { reasoning: "1/2 is smaller than 1/4 so I picked 1/2.", expected: "insufficient_evidence" },
    { reasoning: "I picked 1/2 because bigger denominator means bigger fraction.", expected: "likely_misconception" },
  ] as const) {
    const r = evaluateDiagnosticReasoning({
      evaluation: {
        question: "Which fraction is larger: 1/2 or 1/4?",
        studentAnswer: "1/2",
        correctAnswer: "1/2",
        studentReasoning: tc.reasoning,
        confidence: "confident",
      },
      language: "English",
      topic: "Comparing Fractions",
      subject: "Mathematics",
      commonMistakes: FRACTION_COMMON_MISTAKES,
    });
    assert.equal(r.misconceptionState, tc.expected);
  }

  // Confirmed misconception requires trusted convergence (server repetition + specific misconception)
  const confirmed = evaluateDiagnosticReasoning({
    evaluation: {
      question: "Which fraction is larger: 1/2 or 1/4?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      studentReasoning:
        "4 is greater than 2 so 1/4 must be larger because bigger denominator means bigger piece.",
      confidence: "confident",
    },
    language: "English",
    topic: "Comparing Fractions",
    subject: "Mathematics",
    trustedPriorMissCount: 1,
    commonMistakes: FRACTION_COMMON_MISTAKES,
  });
  assert.equal(confirmed.misconceptionState, "confirmed_misconception");

  // Careless slip in English, Devanagari Hindi, Romanized Hinglish
  assert.equal(normalizeReasoningForAnalysis("६ × ४ = २२"), "6 × 4 = 22");
  assert.equal(detectExplicitArithmeticSlip("Area = L x W so 6 x 4 = 22"), "6 x 4 = 22 (actual 24)");
  for (const slip of [
    { lang: "English" as const, reasoning: "I used Area = L × W and multiplied 6 × 4 = 22 by mistake." },
    { lang: "Hindi" as const, reasoning: "मैंने क्षेत्रफल = लंबाई × चौड़ाई लगाया पर जल्दी में ६ × ४ = २२ गुणा गलत हो गया।" },
    { lang: "Hinglish" as const, reasoning: "Maine lambai × chaudai formula lagaya par jaldi mein 6 × 4 = 22 guna galat ho gaya." },
  ]) {
    const r = evaluateDiagnosticReasoning({
      evaluation: {
        question: "Find the area of a rectangle of length 6 cm and width 4 cm.",
        studentAnswer: "22 cm²",
        correctAnswer: "24 cm²",
        studentReasoning: slip.reasoning,
      },
      language: slip.lang,
      topic: "Area of Rectangle",
      subject: "Mathematics",
    });
    assert.equal(r.misconceptionState, "possible_careless_error");
    assert.ok(r.preservedCorrectParts.length >= 1);
  }

  // Trilingual misconception parity (EN / Devanagari HI / Romanized Hinglish)
  for (const item of [
    { lang: "English" as const, reasoning: "Bigger denominator means a bigger fraction, so 1/4 is larger." },
    { lang: "Hindi" as const, reasoning: "बड़ा हर मतलब बड़ा हिस्सा होता है, क्योंकि 4, 2 से बड़ा है इसलिए 1/4 बड़ा है।" },
    { lang: "Hinglish" as const, reasoning: "Bada denominator matlab bada fraction hota hai, 4, 2 se bada hai isliye 1/4 bada hai." },
  ]) {
    const r = evaluateDiagnosticReasoning({
      evaluation: {
        question: "Which fraction is larger: 1/2 or 1/4?",
        studentAnswer: "1/4",
        correctAnswer: "1/2",
        studentReasoning: item.reasoning,
      },
      language: item.lang,
      topic: "Comparing Fractions",
      subject: "Mathematics",
    });
    assert.equal(r.misconceptionState, "likely_misconception");
  }

  // Trusted high accuracy isolated slip
  const trustedSlip = evaluateDiagnosticReasoning({
    evaluation: {
      question: "What is 15 × 4?",
      studentAnswer: "50",
      correctAnswer: "60",
      confidence: "somewhat",
    },
    language: "English",
    trustedRecentAccuracyPct: 92,
  });
  assert.equal(trustedSlip.misconceptionState, "possible_careless_error");

  const loneConf = evaluateDiagnosticReasoning({
    evaluation: {
      question: "What is the SI unit of resistance?",
      studentAnswer: "Volt",
      correctAnswer: "Ohm",
      confidence: "confident",
    },
    language: "English",
  });
  assert.equal(loneConf.misconceptionState, "insufficient_evidence");
  assert.equal(toLegacyMisconceptionHint(loneConf).classification, "insufficient_evidence");

  // =========================================================================
  // 5. STRATEGY SWITCHING, PREREQUISITES (TRUSTED ONLY) & GRADE BANDS
  // =========================================================================
  const prereqFromTrusted = decideTeachingMove({
    className: "Class 10",
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity-11",
    topic: "Ohm's Law",
    question: "I still don't understand how circuits work",
    language: "English",
    trustedRecentAccuracyPct: 40,
    trustedPriorMissCount: 2,
    failedStrategies: ["visual_analogy", "diagram_model"],
  });
  assert.equal(prereqFromTrusted.decision.requiresPrerequisiteRevision, true);
  assert.equal(prereqFromTrusted.decision.selectedStrategy, "prerequisite_revision");
  assert.equal(prereqFromTrusted.decision.prerequisiteTarget?.classNumber, 8);
  assert.equal(prereqFromTrusted.decision.recommendedSimulationId, "physics-electricity");

  // Untrusted client recentMistakesCount: 100 WITHOUT trusted server count MUST NOT force prerequisite revision!
  const untrustedPrereqSpoof = decideTeachingMove({
    className: "Class 10",
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity-11",
    topic: "Ohm's Law",
    question: "Check my answer",
    language: "English",
    recentMistakesCount: 100, // untrusted client claim
    answerEvaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      studentReasoning: "I thought about it.",
      timesMissed: 20, // untrusted client claim
    },
  });
  assert.equal(untrustedPrereqSpoof.decision.misconceptionState, "insufficient_evidence");
  assert.equal(untrustedPrereqSpoof.decision.requiresPrerequisiteRevision, false);

  // Representative Class 1-5, 6-8, 9-10, 11-12 checks
  const c3 = decideTeachingMove({
    className: "Class 3",
    subject: "Mathematics",
    chapter: "Shapes and Designs",
    topic: "Triangles and Squares",
    question: "How many sides does a triangle have?",
    language: "English",
  });
  assert.ok(c3.decision.teacherToneDirective.includes("Class 3"));
  assert.equal(c3.decision.recommendedSimulationId, "math-geometry");

  const c6Switch = decideTeachingMove({
    className: "Class 6",
    subject: "Mathematics",
    chapter: "Fractions",
    topic: "Comparing Fractions",
    question: "I still don't understand why 1/2 is larger than 1/4",
    language: "English",
    triedStrategies: ["visual_analogy", "diagram_model"],
    failedStrategies: ["visual_analogy", "diagram_model"],
  });
  assert.ok(!["visual_analogy", "diagram_model"].includes(c6Switch.decision.selectedStrategy));
  assert.equal(c6Switch.decision.recommendedSimulationId, "math-fractions");

  const c12 = decideTeachingMove({
    className: "Class 12",
    subject: "Physics",
    chapter: "Electric Charges and Fields",
    topic: "Coulomb's Law",
    question: "Explain inverse square dependence in Coulomb's law.",
    language: "English",
  });
  assert.ok(c12.decision.teacherToneDirective.includes("Class 12"));
  assert.equal(c12.decision.recommendedSimulationId, "physics-electrostatics");

  // Formula preservation & trilingual fallback
  const formulas = extractPreservedFormulasAndNumbers("V = I × R, 12 V, 4 Ω, 1/2, 90°");
  assert.ok(formulas.some((f) => /V\s*=\s*I/i.test(f)));
  assert.ok(formulas.includes("1/2"));
  assert.ok(formulas.includes("90°"));

  for (const lang of ["English", "Hindi", "Hinglish"] as const) {
    const move = decideTeachingMove({
      className: "Class 10",
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      question: "Explain V = I × R with V = 12 V and R = 4 Ω",
      language: lang,
      answerEvaluation: {
        question: "If V = 12 V and R = 4 Ω, find I using V = I × R",
        studentAnswer: "48 A",
        correctAnswer: "3 A",
      },
    });
    const parsed = teachingDecisionSchema.parse(move.decision);
    const fb = buildDeterministicTutorFallback({
      topic: "Ohm's Law",
      subject: "Science",
      language: lang,
      strategy: parsed.selectedStrategy,
      misconceptionContext: {
        question: "If V = 12 V and R = 4 Ω, find I using V = I × R",
        studentAnswer: "48 A",
        correctAnswer: "3 A",
      },
      teachingDecision: parsed,
    });
    assert.ok(fb.answer.includes("3 A"));
    const prompt = buildAdaptiveTutorPrompt({
      className: "Class 10",
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      question: "Explain V = I × R",
      language: lang,
      strategy: parsed.selectedStrategy,
      teachingDecision: parsed,
    });
    assert.ok(prompt.includes("Exact Formulas/Numbers to Preserve Verbatim"));
  }

  // Study Coach Bridge
  const sampleSubjects: DashboardSubjectNode[] = [
    {
      id: "subj-math",
      name: "Mathematics",
      slug: "mathematics",
      chapters: [
        {
          id: "ch-frac",
          chapterNumber: 7,
          name: "Fractions",
          slug: "fractions",
          topics: [{ id: "t1", name: "Comparing Fractions", slug: "comparing-fractions", topicOrder: 1 }],
        },
      ],
    },
  ];
  const deviceState: StudentDeviceLearningState = {
    lastSession: null,
    inProgressByTopic: {},
    totalStudySeconds: 300,
    dailyGoalTopics: 1,
    dismissedNotificationIds: [],
    mistakeBank: [],
    reviewLogs: {},
    strategyStats: {
      worked_example: { helpfulCount: 4, unhelpfulCount: 0, lastUsedAt: "2026-12-21T10:00:00.000Z" },
    },
    confidenceCalibration: {
      confidentCorrect: 0, confidentWrong: 0, unsureCorrect: 0, unsureWrong: 0, somewhatCorrect: 0, somewhatWrong: 0,
    },
  };
  const unified = buildUnifiedLearningProfile({
    studentId: "synth-coach-student",
    firstName: "Aarav",
    classNumber: 6,
    subjects: sampleSubjects,
    progress: [],
    deviceState,
  });
  const revPlan = buildSmartRevisionPlan({ classNumber: 6, subjects: sampleSubjects, progress: [], reviewLogs: deviceState.reviewLogs });
  const path = buildPersonalisedLearningPath({ profile: unified, revisionPlan: revPlan, subjects: sampleSubjects, subjectsPerformance: [], continueTarget: null });
  const goals = evaluateLearningGoals({ profile: unified, progress: [], savedGoals: [] });
  const factSheet = buildCoachFactSheet({ profile: unified, revisionPlan: revPlan, learningPath: path, goalsOverview: goals });
  assert.equal(factSheet.preferredStrategyLabel, "Worked Example");
  const { todayBlocks, weeklyPlan } = buildDeterministicStudyBlocksAndWeek({ factSheet, revisionPlan: revPlan, learningPath: path });
  const briefing = buildDeterministicCoachBriefing({ factSheet, language: "English", todayBlocks, weeklyPlan });
  assert.ok(briefing.planAdjustmentNote.includes("Worked Example"));

  console.log("PASS: tests/wave5-teaching-intelligence.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-teaching-intelligence.test.ts", err);
  process.exit(1);
});
