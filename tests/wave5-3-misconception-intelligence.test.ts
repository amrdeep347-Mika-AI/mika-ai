import assert from "node:assert/strict";
import Module from "node:module";
import { INTERACTIVE_SIMULATION_CATALOG } from "../src/lib/simulations/simulationCatalog";
import {
  MISCONCEPTION_CATALOG,
  getLocalizedText,
  matchMisconceptionByReasoning,
} from "../src/lib/teaching/misconceptionCatalog";
import {
  buildMisconceptionPromptBlock,
  detectVerifiedMisconceptionRecurrence,
  diagnoseMisconception,
  isUnverifiedSelfReportedUnderstanding,
} from "../src/lib/teaching/misconceptionIntelligence";
import { misconceptionKnowledgeEntrySchema } from "../src/lib/teaching/misconceptionSchemas";
import {
  buildAdaptiveDeterministicFallback,
  buildAdaptiveExplanationPlan,
  buildAdaptiveExplanationPromptBlock,
} from "../src/lib/teaching/adaptiveExplanationEngine";
import {
  buildSignedServerAssessmentRow,
  clearConsumedAssessmentTokensForTests,
} from "../src/lib/teaching/serverEvidenceAttestation";
import { isGenericEmptyCheckQuestion } from "../src/lib/teaching/guidedTeachingDialogue";
import {
  clearTeachingResponseCacheForTests,
  shouldBypassTeachingCache,
} from "../src/lib/teaching/teachingCache";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import { buildSmartRevisionPlan } from "../src/lib/intelligence/revisionPlanner";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();
  clearConsumedAssessmentTokensForTests();

  // ===========================================================================
  // 1. NCERT MISCONCEPTION KNOWLEDGE LIBRARY INTEGRITY
  // ===========================================================================
  assert.ok(
    MISCONCEPTION_CATALOG.length >= 20,
    `Expected >= 20 curated NCERT misconception entries, got ${MISCONCEPTION_CATALOG.length}`
  );

  const seenIds = new Set<string>();
  const domainsCovered = new Set<string>();
  let hasPrimary = false;
  let hasMiddle = false;
  let hasSecondary = false;
  let hasSeniorSecondary = false;

  for (const entry of MISCONCEPTION_CATALOG) {
    misconceptionKnowledgeEntrySchema.parse(entry);
    assert.ok(!seenIds.has(entry.id), `Duplicate misconception catalog ID: ${entry.id}`);
    seenIds.add(entry.id);
    domainsCovered.add(entry.subjectSlug);

    if (entry.classRange[0] <= 5) hasPrimary = true;
    if (entry.classRange[0] <= 8 && entry.classRange[1] >= 6) hasMiddle = true;
    if (entry.classRange[0] <= 10 && entry.classRange[1] >= 9) hasSecondary = true;
    if (entry.classRange[1] >= 11) hasSeniorSecondary = true;

    if (entry.recommendedSimulationId !== null) {
      assert.ok(
        entry.recommendedSimulationId in INTERACTIVE_SIMULATION_CATALOG,
        `Unverified simulation ID in catalog entry ${entry.id}: ${entry.recommendedSimulationId}`
      );
    }

    for (const lang of ["English", "Hindi", "Hinglish"] as const) {
      const diagQ = getLocalizedText(entry.diagnosticQuestion, lang);
      const retryQ = getLocalizedText(entry.independentRetryPrompt, lang);
      const ce = getLocalizedText(entry.counterexample, lang);
      assert.ok(ce.length >= 15, `Counterexample too short for ${entry.id} (${lang})`);
      assert.equal(
        isGenericEmptyCheckQuestion(diagQ),
        false,
        `Generic empty check in diagnosticQuestion for ${entry.id} (${lang})`
      );
      assert.equal(
        isGenericEmptyCheckQuestion(retryQ),
        false,
        `Generic empty check in independentRetryPrompt for ${entry.id} (${lang})`
      );
    }
  }

  assert.ok(hasPrimary && hasMiddle && hasSecondary && hasSeniorSecondary, "Catalog must span Classes 1–12");
  for (const domain of ["mathematics", "science", "physics", "english", "hindi", "social-science"]) {
    assert.ok(domainsCovered.has(domain), `Catalog missing domain: ${domain}`);
  }

  // ===========================================================================
  // 2. ALL 10 ROOT-CAUSE CATEGORIES VERIFIED DETERMINISTICALLY
  // ===========================================================================

  // 2.1 conceptual_misunderstanding (Fractions: 1/4 > 1/2 because 4 > 2)
  const fracPlan = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "Why did I miss this fraction question?",
    language: "English",
    answerEvaluation: {
      question: "Which fraction is larger: 1/2 or 1/4?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      studentReasoning: "Because bigger denominator means bigger fraction.",
      confidence: "confident",
    },
  });
  assert.equal(fracPlan.misconceptionDiagnosis.rootCauseCategory, "conceptual_misunderstanding");
  assert.equal(fracPlan.misconceptionDiagnosis.matchedMisconceptionId, "math-fractions-bigger-denominator");
  // First attempt with explicit flawed reasoning respects Wave 5.1's conservative `likely_misconception`
  assert.equal(fracPlan.misconceptionDiagnosis.alignedWave51State, "likely_misconception");
  assert.equal(fracPlan.misconceptionDiagnosis.correctionPlan.stage, "counterexample_and_demo");
  assert.equal(fracPlan.misconceptionDiagnosis.correctionPlan.recommendedSimulationId, "math-fractions");
  assert.ok(fracPlan.misconceptionDiagnosis.correctionPlan.counterexample?.toLowerCase().includes("roti"));
  assert.ok(fracPlan.misconceptionDiagnosis.correctionPlan.independentRetryPrompt?.includes("1/3"));

  // Corroborated by a prior server-verified miss -> aligns with `confirmed_misconception`
  const confirmedFracPlan = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "Why did I miss again?",
    language: "English",
    trustedPriorMissCount: 1,
    trustedEvidenceAvailable: true,
    answerEvaluation: {
      question: "Which fraction is larger: 1/2 or 1/4?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      studentReasoning: "Because bigger denominator means bigger fraction.",
      confidence: "confident",
    },
  });
  assert.equal(confirmedFracPlan.misconceptionDiagnosis.alignedWave51State, "confirmed_misconception");
  assert.equal(confirmedFracPlan.misconceptionDiagnosis.rootCauseCategory, "conceptual_misunderstanding");

  // 2.2 misapplied_formula (Ohm's Law I = V × R AND dynamic wrong operation without prose)
  const ohmFormulaPlan = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Check my current calculation",
    language: "English",
    answerEvaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      studentReasoning: "I multiplied voltage and resistance to find current, 12 × 4 = 48.",
      confidence: "confident",
    },
  });
  assert.equal(ohmFormulaPlan.misconceptionDiagnosis.rootCauseCategory, "misapplied_formula");
  assert.equal(ohmFormulaPlan.misconceptionDiagnosis.matchedMisconceptionId, "physics-ohms-law-multiply-v-r");
  assert.equal(ohmFormulaPlan.misconceptionDiagnosis.correctionPlan.recommendedSimulationId, "physics-electricity");

  const dynamicWrongOpPlan = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Check my step",
    language: "English",
    answerEvaluation: {
      question: "Find current when V=20 V and R=5 Ω.",
      studentAnswer: "100 A",
      correctAnswer: "4 A",
      studentReasoning: "20 × 5 = 100",
    },
  });
  assert.equal(dynamicWrongOpPlan.misconceptionDiagnosis.rootCauseCategory, "misapplied_formula");
  assert.ok(
    dynamicWrongOpPlan.misconceptionDiagnosis.correctionPlan.pinpointedStep.detectedFlaw?.includes("20 × 5 = 100")
  );

  // 2.3 procedural_error (Linear equation transposition sign error)
  const algProcPlan = buildAdaptiveExplanationPlan({
    className: "Class 8",
    classNumber: 8,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Linear Equations in One Variable",
    chapterSlug: "linear-equations",
    topic: "Solving Linear Equations",
    question: "Why is x = 9 wrong?",
    language: "English",
    answerEvaluation: {
      question: "Solve 2x + 4 = 14",
      studentAnswer: "9",
      correctAnswer: "5",
      studentReasoning: "First I moved +4 to the right side so 2x = 18. Then I divided by 2 to get 9.",
    },
  });
  assert.equal(algProcPlan.misconceptionDiagnosis.rootCauseCategory, "procedural_error");
  assert.equal(algProcPlan.misconceptionDiagnosis.matchedMisconceptionId, "math-algebra-transposition-sign-error");
  assert.equal(algProcPlan.misconceptionDiagnosis.correctionPlan.recommendedSimulationId, "math-algebra");

  // 2.4 calculation_error + Earliest-Broken-Step Pinpointing
  const calcErrPlan = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Mensuration",
    chapterSlug: "mensuration",
    topic: "Area of Rectangle",
    question: "Check my area working",
    language: "English",
    answerEvaluation: {
      question: "Find area of rectangle with length 6 cm and width 4 cm.",
      studentAnswer: "22 cm²",
      correctAnswer: "24 cm²",
      studentReasoning: "Area = length × width. Then 6 × 4 = 22.",
    },
  });
  assert.equal(calcErrPlan.misconceptionDiagnosis.rootCauseCategory, "calculation_error");
  assert.equal(calcErrPlan.misconceptionDiagnosis.alignedWave51State, "possible_careless_error");
  assert.equal(calcErrPlan.misconceptionDiagnosis.correctionPlan.pinpointedStep.stepNumber, 2);
  assert.ok(
    calcErrPlan.misconceptionDiagnosis.correctionPlan.pinpointedStep.detectedFlaw?.includes("6 × 4 = 22 (actual 24)")
  );
  assert.ok(
    calcErrPlan.misconceptionDiagnosis.correctionPlan.pinpointedStep.preservedValidStep?.includes("Area = length × width"),
    "Earliest-broken-step pinpointing must preserve the valid step #1!"
  );

  // 2.5 reading_interpretation_error (Exact right number with wrong physical unit family: 3 V vs 3 A)
  const unitReadPlan = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Why was 3 V marked wrong?",
    language: "English",
    answerEvaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "3 V",
      correctAnswer: "3 A",
      studentReasoning: "I divided 12 by 4 and got 3.",
    },
  });
  assert.equal(unitReadPlan.misconceptionDiagnosis.rootCauseCategory, "reading_interpretation_error");
  assert.ok(
    unitReadPlan.misconceptionDiagnosis.correctionPlan.pinpointedStep.detectedFlaw?.includes('mismatched unit "v"')
  );

  // 2.6 language_comprehension_difficulty (EN & Hindi vocabulary clarification)
  const langPlan = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Perimeter and Area",
    chapterSlug: "perimeter-and-area",
    topic: "Perimeter",
    question: "What does perimeter mean? I don't understand the word.",
    language: "English",
  });
  assert.equal(langPlan.misconceptionDiagnosis.rootCauseCategory, "language_comprehension_difficulty");

  const hindiKarakPlan = buildAdaptiveExplanationPlan({
    className: "Class 7",
    classNumber: 7,
    subject: "Hindi",
    subjectSlug: "hindi",
    chapter: "Vyakaran Karak",
    chapterSlug: "karak",
    topic: "कर्ता कारक",
    question: "मेरा वाक्य गलत क्यों है?",
    language: "Hindi",
    answerEvaluation: {
      question: "शुद्ध वाक्य चुनिए।",
      studentAnswer: "राम ने गया",
      correctAnswer: "राम गया",
      studentReasoning: "हर भूतकाल वाक्य में ने लगता है, इसलिए राम ने गया।",
    },
  });
  assert.equal(hindiKarakPlan.misconceptionDiagnosis.rootCauseCategory, "language_comprehension_difficulty");
  assert.equal(hindiKarakPlan.misconceptionDiagnosis.matchedMisconceptionId, "hindi-karak-ne-intransitive-confusion");

  // 2.7 careless_mistake (Isolated slip with ZERO prior verified misses)
  const carelessPlan = buildAdaptiveExplanationPlan({
    className: "Class 7",
    classNumber: 7,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Integers",
    chapterSlug: "integers",
    topic: "Adding Integers",
    question: "Check my answer",
    language: "English",
    trustedPriorMissCount: 0,
    trustedRecentAccuracyPct: 92,
    answerEvaluation: {
      question: "Evaluate 15 + 27",
      studentAnswer: "41",
      correctAnswer: "42",
      studentReasoning: "Oops, silly mistake and typo while adding quickly.",
    },
  });
  assert.equal(carelessPlan.misconceptionDiagnosis.rootCauseCategory, "careless_mistake");

  // 2.8 guessing (EN, Hindi Devanagari, Hinglish)
  for (const [lang, reasoning] of [
    ["English", "I just guessed randomly."],
    ["Hindi", "मैंने तुक्का मारा था।"],
    ["Hinglish", "Maine tukka lagaya, pata nahi tha."],
  ] as const) {
    const guessPlan = buildAdaptiveExplanationPlan({
      className: "Class 6",
      classNumber: 6,
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Fractions",
      chapterSlug: "fractions",
      topic: "Comparing Fractions",
      question: "Check my answer",
      language: lang,
      answerEvaluation: {
        question: "Which fraction is larger: 1/2 or 1/4?",
        studentAnswer: "1/4",
        correctAnswer: "1/2",
        studentReasoning: reasoning,
      },
    });
    assert.equal(
      guessPlan.misconceptionDiagnosis.rootCauseCategory,
      "guessing",
      `Failed guessing detection for ${lang}`
    );
  }

  // 2.9 incorrect_prerequisite (STRICTLY gated by trusted server prior misses, NEVER client recentMistakesCount!)
  const spoofedPrereqPlan = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Why did I miss?",
    language: "English",
    recentMistakesCount: 99, // Untrusted client counter!
    trustedPriorMissCount: 0,
    answerEvaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      studentReasoning: "I thought about it.",
      confidence: "confident",
      timesMissed: 15, // Untrusted client counter!
    },
  });
  assert.equal(
    spoofedPrereqPlan.misconceptionDiagnosis.rootCauseCategory,
    "insufficient_evidence",
    "Untrusted client recentMistakesCount/timesMissed MUST NEVER fabricate incorrect_prerequisite or conceptual_misunderstanding!"
  );
  assert.equal(spoofedPrereqPlan.misconceptionDiagnosis.recurrence.isRecurring, false);

  const verifiedPrereqPlan = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Why did I miss again?",
    language: "English",
    trustedPriorMissCount: 2, // Server-verified!
    trustedDistinctMissSessions: 2,
    trustedEvidenceAvailable: true,
    prerequisiteHints: ["Class 8 Linear Equations & Formula Rearrangement"],
    answerEvaluation: {
      question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      studentReasoning: "I thought about it.",
    },
  });
  assert.equal(verifiedPrereqPlan.misconceptionDiagnosis.rootCauseCategory, "incorrect_prerequisite");
  assert.equal(verifiedPrereqPlan.misconceptionDiagnosis.recurrence.isRecurring, true);
  assert.equal(verifiedPrereqPlan.misconceptionDiagnosis.recurrence.escalateToPrerequisiteRevision, true);
  assert.equal(verifiedPrereqPlan.misconceptionDiagnosis.recurrence.recommendedRevisionUrgency, "critical");

  // 2.10 insufficient_evidence (Conservative default on single unreasoned wrong answer, even confident!)
  const unreasonedConfident = buildAdaptiveExplanationPlan({
    className: "Class 9",
    classNumber: 9,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Gravitation",
    chapterSlug: "gravitation",
    topic: "Free Fall",
    question: "Why is my answer wrong?",
    language: "English",
    answerEvaluation: {
      question: "In vacuum, which hits the ground first: 1 kg iron or 10 kg iron?",
      studentAnswer: "10 kg iron",
      correctAnswer: "Both at the same time",
      studentReasoning: "",
      confidence: "confident",
    },
  });
  assert.equal(unreasonedConfident.misconceptionDiagnosis.rootCauseCategory, "insufficient_evidence");
  assert.equal(unreasonedConfident.misconceptionDiagnosis.alignedWave51State, "insufficient_evidence");

  // ===========================================================================
  // 3. SELF-REPORTED UNDERSTANDING NEVER RESOLVES A MISCONCEPTION
  // ===========================================================================
  for (const phrase of [
    "Yes, I understand!",
    "Okay got it now, thanks Mika",
    "Samajh aa gaya, clear hai",
    "हाँ समझ गया, आगे बढ़ो",
  ]) {
    assert.equal(
      isUnverifiedSelfReportedUnderstanding(phrase),
      true,
      `Expected self-report detector to match: "${phrase}"`
    );
  }

  const selfReportAttempt = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "Yes, I understand now, move on!",
    language: "English",
    trustedPriorMissCount: 2,
    trustedDistinctMissSessions: 2,
    trustedEvidenceAvailable: true,
  });
  assert.equal(selfReportAttempt.misconceptionDiagnosis.selfReportedUnderstandingRejected, true);
  assert.equal(selfReportAttempt.misconceptionDiagnosis.hasActiveMisconception, true);
  assert.equal(selfReportAttempt.misconceptionDiagnosis.correctionPlan.selfReportCannotResolve, true);
  assert.equal(selfReportAttempt.misconceptionDiagnosis.correctionPlan.stage, "independent_retry_required");
  assert.ok(selfReportAttempt.misconceptionDiagnosis.correctionPlan.independentRetryPrompt);

  // Genuine server-verified demonstrated_understanding DOES resolve!
  const verifiedResolution = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    question: "Check my working",
    language: "English",
    trustedPriorMissCount: 2,
    trustedEvidenceAvailable: true,
    answerEvaluation: {
      question: "Find current when V=18 V and R=6 Ω.",
      studentAnswer: "3 A",
      correctAnswer: "3 A",
      studentReasoning: "Using Ohm's law I = V / R, so 18 / 6 = 3 A.",
      confidence: "confident",
    },
  });
  assert.equal(verifiedResolution.decision.misconceptionState, "demonstrated_understanding");
  assert.equal(verifiedResolution.misconceptionDiagnosis.hasActiveMisconception, false);
  assert.equal(verifiedResolution.misconceptionDiagnosis.rootCauseCategory, null);
  assert.equal(verifiedResolution.misconceptionDiagnosis.correctionPlan.stage, "resolved_verified");
  assert.equal(verifiedResolution.misconceptionDiagnosis.recurrence.verifiedRecurrenceCount, 0);

  // ===========================================================================
  // 4. TRILINGUAL (EN / DEVANAGARI HINDI / HINGLISH) MISCONCEPTION MATCHING
  // ===========================================================================
  const hiFracMatch = matchMisconceptionByReasoning({
    normalizedReasoning: "4, 2 से बड़ा है इसलिए 1/4 बड़ा हिस्सा है",
    subject: "Mathematics",
    chapter: "Fractions",
    topic: "Comparing Fractions",
    classNumber: 6,
  });
  assert.equal(hiFracMatch?.id, "math-fractions-bigger-denominator");

  const hinglishFracMatch = matchMisconceptionByReasoning({
    normalizedReasoning: "bada denominator matlab bada fraction hota hai",
    subject: "Mathematics",
    chapter: "Fractions",
    topic: "Comparing Fractions",
    classNumber: 6,
  });
  assert.equal(hinglishFracMatch?.id, "math-fractions-bigger-denominator");

  const hiPlan = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Fractions",
    chapterSlug: "fractions",
    topic: "Comparing Fractions",
    question: "मेरा उत्तर जाँचिए",
    language: "Hindi",
    answerEvaluation: {
      question: "कौन-सा भिन्न बड़ा है: 1/2 या 1/4?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      studentReasoning: "4, 2 से बड़ा है इसलिए 1/4 बड़ा हिस्सा है।",
    },
  });
  assert.equal(hiPlan.misconceptionDiagnosis.rootCauseCategory, "conceptual_misunderstanding");
  assert.ok(hiPlan.misconceptionDiagnosis.correctionPlan.counterexample?.includes("रोटी"));
  assert.ok(hiPlan.misconceptionDiagnosis.correctionPlan.independentRetryPrompt?.includes("1/3"));

  // Prompt block & Module G deterministic fallback carry concrete counterexample!
  const promptBlock = buildAdaptiveExplanationPromptBlock(
    hiPlan.adaptivePlan,
    hiPlan.misconceptionDiagnosis
  );
  assert.ok(promptBlock.includes("Wave 5.3 Misconception Intelligence"));
  assert.ok(promptBlock.includes("रोटी"));

  const offlineFallback = buildAdaptiveDeterministicFallback({
    topic: "Comparing Fractions",
    subject: "Mathematics",
    language: "Hindi",
    decision: hiPlan.decision,
    adaptivePlan: hiPlan.adaptivePlan,
    misconceptionDiagnosis: hiPlan.misconceptionDiagnosis,
    misconceptionContext: {
      question: "कौन-सा भिन्न बड़ा है: 1/2 या 1/4?",
      studentAnswer: "1/4",
      correctAnswer: "1/2",
      studentReasoning: "4, 2 से बड़ा है इसलिए 1/4 बड़ा हिस्सा है।",
    },
  });
  assert.ok(
    offlineFallback.answer.includes("रोटी"),
    "Offline fallback must deliver localized NCERT counterexample when Gemini is unavailable"
  );
  assert.ok(
    offlineFallback.microCheck?.question.includes("1/3"),
    "Offline fallback must deliver fresh-numbers independent retry prompt"
  );

  // ===========================================================================
  // 5. SERVER-VERIFIED RECURRENCE DETECTION & W5-06 TRUST BOUNDARY
  // ===========================================================================
  const STUDENT_A = "11111111-1111-4111-8111-111111111111";
  const STUDENT_B = "22222222-2222-4222-8222-222222222222";

  const forgedRows = [
    // Forged client telemetry via /api/learning/events
    {
      student_id: STUDENT_A,
      client_event_id: "forged-telemetry-1",
      concept_key: "10:science:electricity:ohm-s-law",
      class_number: 10,
      subject_slug: "science",
      chapter_slug: "electricity",
      topic_slug: "ohm-s-law",
      event_type: "mistake_recorded",
      score: 0,
      total_questions: 1,
      accuracy_pct: 0,
      had_high_confidence_miss: true,
      occurred_at: "2026-12-20T10:00:00.000Z",
      metadata: { evidenceOrigin: "client_telemetry" },
    },
    // Forged direct PostgREST row with fake HMAC
    {
      student_id: STUDENT_A,
      client_event_id: "forged-direct-1",
      concept_key: "10:science:electricity:ohm-s-law",
      class_number: 10,
      subject_slug: "science",
      chapter_slug: "electricity",
      topic_slug: "ohm-s-law",
      event_type: "mistake_recorded",
      score: 0,
      total_questions: 1,
      accuracy_pct: 0,
      had_high_confidence_miss: true,
      occurred_at: "2026-12-21T10:00:00.000Z",
      metadata: {
        evidenceOrigin: "server_verified",
        serverEvidence: { forged: true },
        serverAttestation: "invalid-hmac",
      },
    },
    // Cross-student genuine row belonging to Student B!
    buildSignedServerAssessmentRow({
      studentId: STUDENT_B,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohm-s-law",
      question: "Find current for V=12 V and R=4 Ω",
      expectedAnswer: "3 A",
      studentAnswer: "48 A",
      isCorrect: false,
      misconceptionState: "confirmed_misconception",
      hadHighConfidenceMiss: true,
      occurredAt: "2026-12-21T11:00:00.000Z",
    })!,
  ];

  const forgedRecurrence = detectVerifiedMisconceptionRecurrence({
    rows: forgedRows,
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    misconceptionId: "physics-ohms-law-multiply-v-r",
    prerequisiteFocus: "Class 8 Algebraic Formula Rearrangement",
  });
  assert.equal(forgedRecurrence.verifiedRecurrenceCount, 0);
  assert.equal(forgedRecurrence.isRecurring, false);
  assert.equal(forgedRecurrence.escalateToPrerequisiteRevision, false);
  assert.equal(forgedRecurrence.ignoredUnverifiedEventsCount, 3);

  // Genuine signed misses across 2 separate sessions (+ duplicate copy to verify dedup!)
  const realMiss1 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current for V=12 V and R=4 Ω",
    expectedAnswer: "3 A",
    studentAnswer: "48 A",
    tokenId: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: true,
    occurredAt: "2026-12-20T09:00:00.000Z",
  })!;
  const realMiss2 = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current for V=20 V and R=5 Ω",
    expectedAnswer: "4 A",
    studentAnswer: "100 A",
    tokenId: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: false,
    occurredAt: "2026-12-21T14:00:00.000Z",
  })!;

  const realRecurrence = detectVerifiedMisconceptionRecurrence({
    rows: [...forgedRows, realMiss1, realMiss1, realMiss2], // includes duplicate realMiss1!
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    misconceptionId: "physics-ohms-law-multiply-v-r",
    prerequisiteFocus: "Class 8 Algebraic Formula Rearrangement",
  });
  assert.equal(realRecurrence.verifiedRecurrenceCount, 2, "Duplicate verified rows must be deduplicated");
  assert.equal(realRecurrence.distinctSessionsCount, 2);
  assert.equal(realRecurrence.isRecurring, true);
  assert.equal(realRecurrence.escalateToPrerequisiteRevision, true);
  assert.equal(realRecurrence.recommendedRevisionUrgency, "critical");
  assert.equal(realRecurrence.prerequisiteFocus, "Class 8 Algebraic Formula Rearrangement");

  // Newer server-verified resolution clears recurrence cleanly
  const realResolve = buildSignedServerAssessmentRow({
    studentId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
    question: "Find current for V=18 V and R=6 Ω",
    expectedAnswer: "3 A",
    studentAnswer: "3 A",
    tokenId: "cccccccccccccccccccccccccccccccc",
    isCorrect: true,
    misconceptionState: "demonstrated_understanding",
    hadHighConfidenceMiss: false,
    hadPriorUnresolvedMiss: true,
    occurredAt: "2026-12-22T10:00:00.000Z",
  })!;

  const afterResolveRecurrence = detectVerifiedMisconceptionRecurrence({
    rows: [realMiss1, realMiss2, realResolve],
    userId: STUDENT_A,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohm-s-law",
  });
  assert.equal(afterResolveRecurrence.verifiedRecurrenceCount, 0);
  assert.equal(afterResolveRecurrence.isRecurring, false);
  assert.equal(afterResolveRecurrence.recommendedRevisionUrgency, "none");

  // ===========================================================================
  // 6. WAVE 4 SMART REVISION PLANNER BOOST FOR VERIFIED RECURRING MISCONCEPTIONS
  // ===========================================================================
  const refDate = new Date("2026-12-22T12:00:00.000Z");
  const baseRevisionPlan = buildSmartRevisionPlan({
    progress: [
      {
        id: "p1",
        student_id: STUDENT_A,
        lesson_title: "Ohm's Law",
        score: 8,
        total_questions: 10,
        xp: 80,
        coins: 20,
        completed_at: "2026-12-22T06:00:00.000Z",
        class_id: "10",
        subject_id: "science",
        chapter_id: "electricity",
        topic_id: "ohm-s-law",
      },
    ],
    subjects: [
      {
        id: "s1",
        slug: "science",
        name: "Science",
        chapters: [
          {
            id: "c1",
            slug: "electricity",
            name: "Electricity",
            chapterNumber: 11,
            topics: [
              { id: "t1", slug: "ohm-s-law", name: "Ohm's Law", topicOrder: 1 },
            ],
          },
        ],
      },
    ],
    classNumber: 10,
    referenceDate: refDate,
  });
  assert.equal(
    baseRevisionPlan.dailyQueue.length,
    0,
    "Freshly completed 80% topic with no recurring misconception should not be due today"
  );

  const boostedRevisionPlan = buildSmartRevisionPlan({
    progress: [
      {
        id: "p1",
        student_id: STUDENT_A,
        lesson_title: "Ohm's Law",
        score: 8,
        total_questions: 10,
        xp: 80,
        coins: 20,
        completed_at: "2026-12-22T06:00:00.000Z",
        class_id: "10",
        subject_id: "science",
        chapter_id: "electricity",
        topic_id: "ohm-s-law",
      },
    ],
    subjects: [
      {
        id: "s1",
        slug: "science",
        name: "Science",
        chapters: [
          {
            id: "c1",
            slug: "electricity",
            name: "Electricity",
            chapterNumber: 11,
            topics: [
              { id: "t1", slug: "ohm-s-law", name: "Ohm's Law", topicOrder: 1 },
            ],
          },
        ],
      },
    ],
    classNumber: 10,
    verifiedRecurringConcepts: [
      {
        conceptKey: realRecurrence.conceptKey,
        verifiedRecurrenceCount: realRecurrence.verifiedRecurrenceCount,
        misconceptionId: realRecurrence.misconceptionId,
      },
    ],
    referenceDate: refDate,
  });
  assert.equal(boostedRevisionPlan.dailyQueue.length, 1);
  assert.equal(boostedRevisionPlan.dailyQueue[0].priorityBadge, "Critical Trap");

  // ===========================================================================
  // 7. CACHE BYPASS INVARIANT & LIVE /api/chat INTEGRATION (ONLINE + OFFLINE)
  // ===========================================================================
  assert.equal(
    shouldBypassTeachingCache({
      decision: langPlan.decision,
      adaptivePlan: langPlan.adaptivePlan,
      misconceptionDiagnosis: langPlan.misconceptionDiagnosis,
    }),
    true,
    "Active Wave 5.3 misconception/language diagnosis must bypass teaching cache"
  );

  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;
  let simulateOutage = false;

  modProto._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: { id: STUDENT_A, email: "studentA@mikaai.test" },
          supabase: {
            from() {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        in() {
                          return {
                            order() {
                              return {
                                limit: async () => ({
                                  data: [realMiss1, realMiss2],
                                  error: null,
                                }),
                              };
                            },
                          };
                        },
                      };
                    },
                  };
                },
                insert: async () => ({ error: null }),
              };
            },
          },
        }),
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => {
          if (simulateOutage) throw new Error("503 Service Unavailable");
          return {
            answer: "If I were V × R, doubling resistance would double current, which contradicts physics.",
            drawing: { type: "none" },
            boardInstruction: "I = V / R",
            animation: "none",
            continueLesson: true,
            microCheck: {
              question: "Find current when V = 18 V and R = 6 Ω.",
              hint: "Divide voltage by resistance.",
            },
          };
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const chatRoute = await import("../app/api/chat/route");

    // 7A. Online /api/chat returns full Wave 5.3 misconceptionDiagnosis with verified recurrence!
    const resOnline = await chatRoute.POST(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Why is 48 A wrong?",
          className: "Class 10",
          classNumber: 10,
          subject: "Science",
          subjectSlug: "science",
          chapter: "Electricity",
          chapterSlug: "electricity",
          topic: "Ohm's Law",
          language: "English",
          answerEvaluation: {
            question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
            studentAnswer: "48 A",
            correctAnswer: "3 A",
            studentReasoning: "I multiplied voltage and resistance to find current, I = V × R.",
            confidence: "confident",
          },
        }),
      }) as never
    );
    assert.equal(resOnline.status, 200);
    const jsonOnline = (await resOnline.json()) as {
      misconceptionDiagnosis?: {
        version: string;
        rootCauseCategory: string;
        matchedMisconceptionId: string;
        recurrence: { isRecurring: boolean; verifiedRecurrenceCount: number; distinctSessionsCount: number };
        correctionPlan: { counterexample: string | null; selfReportCannotResolve: boolean };
      };
    };
    assert.equal(jsonOnline.misconceptionDiagnosis?.version, "5.3");
    assert.equal(jsonOnline.misconceptionDiagnosis?.rootCauseCategory, "misapplied_formula");
    assert.equal(jsonOnline.misconceptionDiagnosis?.matchedMisconceptionId, "physics-ohms-law-multiply-v-r");
    assert.equal(jsonOnline.misconceptionDiagnosis?.recurrence.isRecurring, true);
    assert.equal(jsonOnline.misconceptionDiagnosis?.recurrence.verifiedRecurrenceCount, 2);
    assert.equal(jsonOnline.misconceptionDiagnosis?.recurrence.distinctSessionsCount, 2);
    assert.equal(jsonOnline.misconceptionDiagnosis?.correctionPlan.selfReportCannotResolve, true);
    assert.ok(jsonOnline.misconceptionDiagnosis?.correctionPlan.counterexample);

    // 7B. Offline /api/chat (Gemini 503 outage) preserves Wave 5.3 counterexample & retry in fallback!
    simulateOutage = true;
    const resOffline = await chatRoute.POST(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Check my answer",
          className: "Class 10",
          classNumber: 10,
          subject: "Science",
          subjectSlug: "science",
          chapter: "Electricity",
          chapterSlug: "electricity",
          topic: "Ohm's Law",
          language: "Hinglish",
          answerEvaluation: {
            question: "Using Ohm's law, find current when V=12 V and R=4 Ω.",
            studentAnswer: "48 A",
            correctAnswer: "3 A",
            studentReasoning: "Current nikalne ke liye voltage aur resistance multiply kiya.",
            confidence: "confident",
          },
        }),
      }) as never
    );
    assert.equal(resOffline.status, 200);
    const jsonOffline = (await resOffline.json()) as {
      responseSource: string;
      answer: string;
      misconceptionDiagnosis?: { rootCauseCategory: string };
    };
    assert.equal(jsonOffline.responseSource, "deterministic_fallback");
    assert.equal(jsonOffline.misconceptionDiagnosis?.rootCauseCategory, "misapplied_formula");
    assert.ok(
      jsonOffline.answer.includes("roadblock"),
      "Hinglish offline fallback must include localized Ohm's law counterexample"
    );

    // 7C. Direct prompt-block sanity check for resolved state
    const resolvedBlock = buildMisconceptionPromptBlock(verifiedResolution.misconceptionDiagnosis);
    assert.ok(resolvedBlock.includes("Verified understanding"));

    // 7D. Direct unit test of diagnoseMisconception on Helium Group 18 exception
    const hePlan = buildAdaptiveExplanationPlan({
      className: "Class 9",
      classNumber: 9,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Structure of the Atom",
      chapterSlug: "structure-of-the-atom",
      topic: "Valence Electrons",
      question: "Why isn't Helium 8?",
      language: "English",
      answerEvaluation: {
        question: "How many valence electrons does Helium have?",
        studentAnswer: "8",
        correctAnswer: "2",
        studentReasoning: "Because Helium has 8 valence electrons in Group 18.",
      },
    });
    const heDiag = diagnoseMisconception({
      classNumber: 9,
      subject: "Science",
      chapter: "Structure of the Atom",
      topic: "Valence Electrons",
      question: "Why isn't Helium 8?",
      language: "English",
      decision: hePlan.decision,
      diagnostic: hePlan.diagnostic,
      answerEvaluation: {
        question: "How many valence electrons does Helium have?",
        studentAnswer: "8",
        correctAnswer: "2",
        studentReasoning: "Because Helium has 8 valence electrons in Group 18.",
      },
    });
    assert.equal(heDiag.matchedMisconceptionId, "chemistry-helium-eight-valence");
    assert.equal(heDiag.rootCauseCategory, "conceptual_misunderstanding");
    assert.equal(heDiag.correctionPlan.recommendedSimulationId, "chemistry-periodic");
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave5-3-misconception-intelligence.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-3-misconception-intelligence.test.ts", err);
  process.exit(1);
});
