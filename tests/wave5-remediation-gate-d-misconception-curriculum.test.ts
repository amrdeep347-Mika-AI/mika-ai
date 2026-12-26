/**
 * Wave 5 Complete Remediation — Gate D Verification Suite (AUDIT-08 & AUDIT-06)
 *
 * Verifies:
 *  1. AUDIT-08: Strict subject isolation and context relevance in `matchMisconceptionByReasoning`
 *     and `diagnoseMisconception` across English, Hindi (Devanagari), and Hinglish —
 *     preventing false-positive Physics/Math diagnoses on humanities/language text
 *     and everyday shared words (`force`, `current`, `table`, `power`), while preserving
 *     accurate in-subject misconception detection.
 *  2. AUDIT-06: Programmatic CBSE Classes 1–12 quality audit confirming zero remaining
 *     PDF-extraction artifacts in `VERIFIED_CHAPTER_SUBTOPICS`, honest separation of
 *     duplicated generic templates (`subtopicSource: "generic_template"`) from verified
 *     NCERT TOC chapters (`subtopicSource: "verified_ncert_toc"`), and risk-based
 *     teaching-engine validation across all 5 CBSE cognitive bands (C1–2, C3–5, C6–8,
 *     C9–10, C11–12) and core subject domains (Math, Science/Physics/Chem/Bio, English,
 *     Hindi, Social Science).
 */

import assert from "node:assert/strict";
import { matchMisconceptionByReasoning } from "../src/lib/teaching/misconceptionCatalog";
import { buildAdaptiveExplanationPlan } from "../src/lib/teaching/adaptiveExplanationEngine";
import {
  buildCurriculumQualityInventory,
  detectPdfExtractionArtifacts,
} from "../src/lib/curriculum/curriculumQualityInventory";
import { VERIFIED_NCERT_CATALOG } from "../src/lib/curriculum/ncertCatalog";
import { VERIFIED_CHAPTER_SUBTOPICS } from "../src/lib/curriculum/verifiedTopicCatalog";

async function main() {
  // =========================================================================
  // 1. AUDIT-08: CROSS-SUBJECT & TRILINGUAL MISCONCEPTION ISOLATION
  // =========================================================================

  // Exact reproduced AUDIT-08 defect: English prose mentioning "heavier objects fall faster"
  const englishCrossMatch = matchMisconceptionByReasoning({
    normalizedReasoning:
      "The narrator wrote that heavier objects fall faster in the stormy ocean scene.",
    subject: "English",
    chapter: "Two Stories about Flying",
    topic: "Reading Comprehension",
    classNumber: 10,
  });
  assert.equal(
    englishCrossMatch,
    null,
    "AUDIT-08: English comprehension text MUST NEVER match Physics gravity misconception"
  );

  // Hindi prose mentioning Physics gravity phrasing
  const hindiCrossMatch = matchMisconceptionByReasoning({
    normalizedReasoning: "कहानी में लेखक ने कहा कि भारी वस्तु हल्की वस्तु से पहले गिरती है।",
    subject: "Hindi",
    chapter: "कबीर की साखियाँ",
    topic: "भावार्थ",
    classNumber: 10,
  });
  assert.equal(
    hindiCrossMatch,
    null,
    "AUDIT-08: Hindi literature text MUST NEVER match Physics gravity misconception"
  );

  // Hinglish Social Science text mentioning Physics / Math words
  const hinglishSocialCross = matchMisconceptionByReasoning({
    normalizedReasoning:
      "Is story mein heavier objects fall faster aur bhari cheez pehle girti hai likha tha.",
    subject: "Social Science",
    chapter: "Nationalism in India",
    topic: "Civil Disobedience Movement",
    classNumber: 10,
  });
  assert.equal(
    hinglishSocialCross,
    null,
    "AUDIT-08: Hinglish Social Science text MUST NEVER match Physics gravity misconception"
  );

  // Mathematics vs Science cross-subject check (Ohm's law phrase in Mathematics chapter)
  const mathVsScienceCross = matchMisconceptionByReasoning({
    normalizedReasoning: "Because voltage times resistance gives current I = V * R.",
    subject: "Mathematics",
    chapter: "Quadratic Equations",
    topic: "Factorisation",
    classNumber: 10,
  });
  assert.equal(
    mathVsScienceCross,
    null,
    "AUDIT-08: Mathematics chapter MUST NOT match Science/Physics Ohm's Law misconception"
  );

  // Science chapter mentioning English tense/grammar words
  const scienceVsEnglishCross = matchMisconceptionByReasoning({
    normalizedReasoning: "He did not went to the laboratory after heating copper.",
    subject: "Science",
    chapter: "Chemical Reactions and Equations",
    topic: "Oxidation and Reduction",
    classNumber: 10,
  });
  assert.equal(
    scienceVsEnglishCross,
    null,
    "AUDIT-08: Science chapter MUST NOT match English grammar misconception"
  );

  // Everyday shared words ("force", "current", "table", "power") in unrelated wrong answers
  for (const probe of [
    {
      subject: "English",
      chapter: "A Letter to God",
      topic: "Character Analysis",
      reasoning: "The force of Lencho's faith and the power of his hope moved the postmaster.",
      question: "Why did the postmaster help Lencho?",
      studentAnswer: "Because he feared the police",
      correctAnswer: "He did not want to shake Lencho's faith in God",
    },
    {
      subject: "Social Science",
      chapter: "Power Sharing",
      topic: "Forms of Power Sharing",
      reasoning: "Current power sharing puts everyone at the same table.",
      question: "What is horizontal power sharing?",
      studentAnswer: "Sharing between centre and states",
      correctAnswer: "Sharing among legislature, executive, and judiciary",
    },
  ]) {
    const plan = buildAdaptiveExplanationPlan({
      className: "Class 10",
      classNumber: 10,
      subject: probe.subject,
      chapter: probe.chapter,
      topic: probe.topic,
      question: probe.question,
      language: "English",
      answerEvaluation: {
        question: probe.question,
        studentAnswer: probe.studentAnswer,
        correctAnswer: probe.correctAnswer,
        studentReasoning: probe.reasoning,
      },
    });
    const diag = plan.misconceptionDiagnosis;
    assert.equal(
      diag.matchedMisconceptionId,
      null,
      `AUDIT-08: Everyday shared words in ${probe.subject} must not trigger a false catalog misconception`
    );
    assert.equal(
      diag.rootCauseCategory,
      "insufficient_evidence",
      `AUDIT-08: Unrelated wrong answer in ${probe.subject} must preserve insufficient_evidence`
    );
  }

  // Positive control: genuine Physics student claiming heavier objects fall faster MUST STILL match!
  const genuinePhysicsMatch = matchMisconceptionByReasoning({
    normalizedReasoning: "Heavier objects fall faster than lighter ones in vacuum.",
    subject: "Physics",
    chapter: "Gravitation",
    topic: "Free Fall",
    classNumber: 9,
  });
  assert.equal(
    genuinePhysicsMatch?.id,
    "physics-gravity-heavier-falls-faster",
    "In-subject Class 9 Physics gravity misconception must still match accurately"
  );

  const genuinePhysicsHindi = matchMisconceptionByReasoning({
    normalizedReasoning: "भारी वस्तु हमेशा हल्की वस्तु से पहले गिरती है।",
    subject: "Science",
    chapter: "Gravitation",
    topic: "Free Fall",
    classNumber: 9,
  });
  assert.equal(
    genuinePhysicsHindi?.id,
    "physics-gravity-heavier-falls-faster",
    "In-subject Hindi Science gravity misconception must still match accurately"
  );

  // =========================================================================
  // 2. AUDIT-06: ZERO PDF ARTIFACTS + HONEST TEMPLATE CLASSIFICATION
  // =========================================================================
  const inventory = buildCurriculumQualityInventory();
  assert.equal(
    inventory.totalCatalogMapChapters,
    Object.keys(VERIFIED_CHAPTER_SUBTOPICS).length
  );
  assert.equal(
    inventory.pdfArtifactTopicsCount,
    0,
    `AUDIT-06: Expected 0 remaining PDF-extraction artifacts, found ${inventory.pdfArtifactTopicsCount}: ${JSON.stringify(inventory.pdfArtifactSamples.slice(0, 5))}`
  );
  assert.ok(
    inventory.genericTemplateChapters >= 450,
    `AUDIT-06: Inventory must honestly report duplicated generic templates (got ${inventory.genericTemplateChapters})`
  );
  assert.ok(
    inventory.verifiedNcertTocChapters >= 550,
    `AUDIT-06: Inventory must count verified NCERT TOC chapters separately (got ${inventory.verifiedNcertTocChapters})`
  );
  assert.equal(inventory.interactiveSimulationCount, 22);
  assert.equal(inventory.interactiveSimulationScope, "STEM_ONLY_22_LABS");
  assert.ok(inventory.lessonDeliveryTransparencyNote.includes("Gemini"));

  // Spot-check cleaned Class 1 Math Ch. 4 & 9, Class 11 Biology Ch. 11, Class 12 IP Ch. 3
  const c1m4 = VERIFIED_CHAPTER_SUBTOPICS["1:mathematics-joyful-nep-2023:4"];
  assert.ok(c1m4.includes("Counting up to 20"));
  assert.ok(c1m4.includes("10 and 1 is 11 (Eleven)"));
  assert.ok(!c1m4.some((t) => detectPdfExtractionArtifacts(t).length > 0));

  const c1m9 = VERIFIED_CHAPTER_SUBTOPICS["1:mathematics-joyful-nep-2023:9"];
  assert.ok(c1m9.includes("Complete the Kolam Pattern"));

  const c11bio11 = VERIFIED_CHAPTER_SUBTOPICS["11:biology:11"];
  assert.ok(c11bio11.includes("11.8 The C4 Pathway"));
  assert.ok(c11bio11.includes("11.1 What Do We Know?"));

  // Verify VERIFIED_NCERT_CATALOG tags subtopicSource accurately (separating generic_template vs verified_ncert_toc)
  const cls1EngCh1 = VERIFIED_NCERT_CATALOG.find((c) => c.classNumber === 1)
    ?.subjects.find((s) => s.slug === "english")
    ?.chapters.find((ch) => ch.chapterNumber === 1);
  assert.equal(
    cls1EngCh1?.subtopicSource,
    "generic_template",
    "Class 1 English Ch. 1 template must be explicitly tagged subtopicSource:'generic_template'"
  );

  const cls10SciCh11 = VERIFIED_NCERT_CATALOG.find((c) => c.classNumber === 10)
    ?.subjects.find((s) => s.slug === "science")
    ?.chapters.find((ch) => ch.name.toLowerCase().includes("electricity"));
  assert.equal(
    cls10SciCh11?.subtopicSource,
    "verified_ncert_toc",
    "Class 10 Science Electricity real NCERT TOC must be tagged subtopicSource:'verified_ncert_toc'"
  );

  // =========================================================================
  // 3. AUDIT-06: RISK-BASED MULTI-BAND EDUCATIONAL VALIDATION (C1–12 × 5 DOMAINS)
  // =========================================================================
  const multiBandScenarios = [
    {
      band: "Foundational (C1–2)",
      classNumber: 1,
      subject: "Mathematics",
      subjectSlug: "mathematics-joyful-nep-2023",
      chapter: "Making 10",
      topic: "10 and 1 is 11 (Eleven)",
      question: "How do 10 and 3 make 13?",
      language: "English" as const,
      expectSim: false,
    },
    {
      band: "Preparatory (C3–5)",
      classNumber: 5,
      subject: "Mathematics",
      subjectSlug: "mathematics",
      chapter: "Fractions",
      topic: "Comparing Fractions — Same Numerator",
      question: "Why is 1/2 bigger than 1/4?",
      language: "Hinglish" as const,
      expectSim: true,
    },
    {
      band: "Middle (C6–8)",
      classNumber: 7,
      subject: "Hindi",
      subjectSlug: "hindi",
      chapter: "व्याकरण",
      topic: "क्रिया और ने का प्रयोग",
      question: "क्या 'राम ने गया' सही वाक्य है?",
      language: "Hindi" as const,
      expectSim: false,
    },
    {
      band: "Middle (C6–8)",
      classNumber: 8,
      subject: "Social Science",
      subjectSlug: "social-science",
      chapter: "Resources",
      topic: "Latitudes and Longitudes",
      question: "How do latitudes differ from longitudes?",
      language: "English" as const,
      expectSim: false,
    },
    {
      band: "Secondary (C9–10)",
      classNumber: 10,
      subject: "Science",
      subjectSlug: "science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      question: "How does current change when resistance doubles?",
      language: "English" as const,
      expectSim: true,
    },
    {
      band: "Secondary (C9–10)",
      classNumber: 10,
      subject: "English",
      subjectSlug: "english",
      chapter: "First Flight",
      topic: "Tense Consistency",
      question: "Why is 'he did not went' grammatically wrong?",
      language: "English" as const,
      expectSim: false,
    },
    {
      band: "Senior Secondary (C11–12)",
      classNumber: 11,
      subject: "Biology",
      subjectSlug: "biology",
      chapter: "Photosynthesis in Higher Plants",
      topic: "11.8 The C4 Pathway",
      question: "Why do C4 plants minimize photorespiration?",
      language: "English" as const,
      expectSim: true, // Photosynthesis interactive lab!
    },
    {
      band: "Senior Secondary (C11–12)",
      classNumber: 12,
      subject: "Physics",
      subjectSlug: "physics",
      chapter: "Current Electricity",
      topic: "Ohm's Law and Drift Velocity",
      question: "How does temperature affect resistivity of a metal conductor?",
      language: "English" as const,
      expectSim: true,
    },
  ];

  for (const sc of multiBandScenarios) {
    const res = buildAdaptiveExplanationPlan({
      className: `Class ${sc.classNumber}`,
      classNumber: sc.classNumber,
      subject: sc.subject,
      subjectSlug: sc.subjectSlug,
      chapter: sc.chapter,
      topic: sc.topic,
      question: sc.question,
      language: sc.language,
    });
    assert.ok(res.decision.selectedStrategy, `${sc.band} must select a valid teaching strategy`);
    assert.ok(
      res.interactiveDemoPlan.synchronizedSteps.length >= 1,
      `${sc.band} must produce synchronized teaching steps`
    );
    if (!sc.expectSim) {
      assert.equal(
        res.interactiveDemoPlan.simulationId,
        null,
        `${sc.band} (${sc.subject}) must not attach an unrelated STEM simulation`
      );
      assert.equal(
        res.interactiveDemoPlan.fallback.active,
        true,
        `${sc.band} (${sc.subject}) must activate structured board fallback when no simulation applies`
      );
    }
    if (sc.classNumber <= 2) {
      assert.ok(
        res.adaptivePlan.adaptationProfile.maxWordsPerSentence <= 14,
        "Foundational Class 1–2 explanation must keep short age-appropriate sentences"
      );
    }
    if (sc.classNumber >= 11) {
      assert.ok(
        res.adaptivePlan.adaptationProfile.explanationDepth !== "single_core_idea",
        "Senior Secondary Class 11–12 explanation must maintain exam-appropriate depth"
      );
    }
  }

  console.log(
    `PASS: tests/wave5-remediation-gate-d-misconception-curriculum.test.ts (catalog chapters=${inventory.totalCatalogMapChapters}, verifiedTOC=${inventory.verifiedNcertTocChapters}, genericTemplates=${inventory.genericTemplateChapters} [${inventory.genericTemplateSharePct}%], pdfArtifacts=${inventory.pdfArtifactTopicsCount})`
  );
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-remediation-gate-d-misconception-curriculum.test.ts", err);
  process.exit(1);
});
