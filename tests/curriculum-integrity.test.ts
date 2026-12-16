import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CBSE_ACADEMIC_SESSIONS,
  CBSE_SENIOR_STREAM_PRESETS,
  validateCbseSeniorCombination,
} from "../src/lib/curriculum/cbseStreamMatrix";
import {
  findCatalogChapter,
  findCatalogSubject,
  getCatalogClassSummaries,
  getClassroomCurriculumContext,
} from "../src/lib/curriculum/curriculumLookup";
import { VERIFIED_NCERT_CATALOG } from "../src/lib/curriculum/ncertCatalog";
import { lessonPrompt } from "../src/lib/ai/prompts/lesson";

async function main() {
  // 1. Complete Classes 1-12 coverage
  assert.equal(VERIFIED_NCERT_CATALOG.length, 12, "Expected all 12 CBSE classes");
  const summaries = getCatalogClassSummaries();
  for (let c = 1; c <= 12; c += 1) {
    const summary = summaries.find((s) => s.classNumber === c);
    assert.ok(summary, `Missing summary for Class ${c}`);
    assert.ok(summary.verifiedSubjectCount >= 3, `Expected >=3 verified subjects in Class ${c}`);
    assert.ok(summary.verifiedChapterCount > 0, `Expected chapters in Class ${c}`);
    assert.ok(summary.verifiedTopicCount > 0, `Expected topics in Class ${c}`);
  }

  // 2. Previously missing verified subjects & chapters are now present cleanly
  const c5Hindi = findCatalogSubject(5, "hindi");
  assert.ok(c5Hindi && c5Hindi.verificationStatus === "VERIFIED");
  const c5Ch4 = c5Hindi.chapters.find((c) => c.chapterNumber === 4);
  assert.ok(c5Ch4 && c5Ch4.verificationStatus === "VERIFIED" && c5Ch4.name.includes("Saiken"));

  const c7Eng = findCatalogSubject(7, "english");
  assert.ok(c7Eng && c7Eng.bookName === "Poorvi" && c7Eng.verificationStatus === "VERIFIED");
  assert.equal(c7Eng.chapters.length, 14);

  const c6Eng = findCatalogSubject(6, "english");
  assert.ok(c6Eng && c6Eng.chapters.length === 5);
  assert.equal(c6Eng.chapters[4].topics.length, 4);

  const c7Math = findCatalogSubject(7, "mathematics");
  assert.ok(c7Math && c7Math.chapters.length === 15);

  const c9Geo = findCatalogSubject(9, "geography");
  assert.ok(c9Geo && c9Geo.chapters.length === 6 && c9Geo.chapters[5].name === "Population");

  const c11Econ = findCatalogSubject(11, "economics");
  assert.ok(c11Econ && c11Econ.bookName.includes("Microeconomics") && c11Econ.chapters.length === 12);

  const c12Econ = findCatalogSubject(12, "economics");
  assert.ok(c12Econ && c12Econ.bookName.includes("Indian Economic Development") && c12Econ.chapters.length === 13);

  assert.ok(findCatalogSubject(6, "sanskrit")?.bookName.includes("Deepakam"));
  assert.ok(findCatalogSubject(8, "english")?.bookName === "Poorvi");
  assert.ok(findCatalogSubject(8, "hindi")?.bookName.includes("Malhar"));
  assert.ok(findCatalogSubject(9, "hindi-course-a")?.meta.subjectCode === "002");
  assert.ok(findCatalogSubject(10, "hindi-course-b")?.meta.subjectCode === "085");
  assert.ok(findCatalogSubject(11, "computer-science")?.chapters.length === 11);
  assert.ok(findCatalogSubject(12, "computer-science")?.chapters.length === 13);
  assert.ok(findCatalogSubject(11, "informatics-practices")?.chapters.length === 8);
  assert.ok(findCatalogSubject(12, "informatics-practices")?.chapters.length === 7);
  assert.ok(findCatalogSubject(11, "history")?.chapters.length === 7);
  assert.ok(findCatalogSubject(12, "history")?.chapters.length === 12);
  assert.ok(findCatalogSubject(11, "geography")?.chapters.length === 20);
  assert.ok(findCatalogSubject(12, "geography")?.chapters.length === 17);
  assert.ok(findCatalogSubject(11, "political-science")?.chapters.length === 18);
  assert.ok(findCatalogSubject(12, "political-science")?.chapters.length === 15);
  assert.ok(findCatalogSubject(11, "applied-mathematics")?.chapters.length === 8);
  assert.ok(findCatalogSubject(12, "physical-education")?.chapters.length === 10);

  // 3. Unique slugs and strictly increasing chapter numbers across all classes
  for (const cls of VERIFIED_NCERT_CATALOG) {
    const subjSlugs = new Set<string>();
    for (const subj of cls.subjects) {
      assert.ok(!subjSlugs.has(subj.slug), `Duplicate subject slug ${subj.slug} in Class ${cls.classNumber}`);
      subjSlugs.add(subj.slug);

      const chSlugs = new Set<string>();
      let prevCh = 0;
      for (const ch of subj.chapters) {
        assert.ok(ch.chapterNumber > prevCh, `Chapter order invalid in Class ${cls.classNumber} ${subj.slug}`);
        prevCh = ch.chapterNumber;
        assert.ok(!chSlugs.has(ch.slug), `Duplicate chapter slug ${ch.slug} in Class ${cls.classNumber} ${subj.slug}`);
        chSlugs.add(ch.slug);

        const topSlugs = new Set<string>();
        assert.ok(
          subj.verificationStatus !== "VERIFIED" || ch.verificationStatus !== "VERIFIED" || ch.topics.length >= 2,
          `Expected >=2 subtopics in Class ${cls.classNumber} ${subj.slug} ch ${ch.chapterNumber} (${ch.name}), got ${ch.topics.length}`
        );
        for (const top of ch.topics) {
          assert.ok(!topSlugs.has(top.slug), `Duplicate topic slug ${top.slug} in Class ${cls.classNumber} ${subj.slug}`);
          topSlugs.add(top.slug);
        }
      }
    }
  }

  // 3b. Verify rich numbered NCERT/CBSE subtopic coverage across stages
  const c12PhyCh1 = findCatalogChapter(12, "physics", "electric-charges-and-fields-1");
  assert.ok(c12PhyCh1 && c12PhyCh1.topics.length === 24, `Expected 24 C12 Physics Ch1 topics, got ${c12PhyCh1?.topics.length}`);
  assert.equal(c12PhyCh1.topics[0].name, "1.1 Introduction");
  assert.equal(c12PhyCh1.topics[23].name, "1.14.3 Field due to a uniformly charged thin spherical shell");

  const c12ChemCh1 = findCatalogChapter(12, "chemistry", "solutions-1");
  assert.ok(c12ChemCh1 && c12ChemCh1.topics.length >= 16, `Expected >=16 C12 Chem Ch1 topics, got ${c12ChemCh1?.topics.length}`);

  const c10SciCh1 = findCatalogChapter(10, "science", "chemical-reactions-and-equations-1");
  assert.ok(c10SciCh1 && c10SciCh1.topics.length >= 3);

  const c9MathCh2 = findCatalogChapter(9, "mathematics", "polynomials-2");
  assert.ok(c9MathCh2 && c9MathCh2.topics.length >= 5);

  // 4. Honest UNVERIFIED boundary: Class 11 PE is UNVERIFIED and excluded from generated SQL seeds
  const c11Pe = findCatalogSubject(11, "physical-education");
  assert.ok(c11Pe && c11Pe.verificationStatus === "UNVERIFIED");

  const sql20261217 = fs.readFileSync(
    path.join(process.cwd(), "supabase/seed/20261217_cbse_complete_classes_1_to_12_import.sql"),
    "utf8"
  );
  assert.ok(
    !sql20261217.includes("Changing Trends and Careers in Physical Education"),
    "UNVERIFIED Class 11 PE content must never leak into verified SQL import"
  );

  const sql20261218 = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261218_cbse_complete_subtopics_expansion.sql"),
    "utf8"
  );
  assert.ok(sql20261218.includes("_curriculum_seed_20261218_backup_topics"));
  assert.ok(sql20261218.includes("1.14.3 Field due to a uniformly charged thin spherical shell"));
  assert.ok(!sql20261218.includes("Changing Trends and Careers in Physical Education"));

  // 5. Class 11-12 CBSE stream presets & flexible custom combinations
  assert.ok(CBSE_ACADEMIC_SESSIONS.some((s) => s.code === "2025-26" && s.isDefault));
  for (const preset of CBSE_SENIOR_STREAM_PRESETS) {
    const check = validateCbseSeniorCombination(preset.recommendedSlugs);
    assert.equal(check.valid, true, `Preset ${preset.id} should be valid: ${check.errors.join("; ")}`);
  }

  const flexibleValid = validateCbseSeniorCombination([
    "english-core",
    "economics",
    "mathematics",
    "informatics-practices",
    "psychology",
  ]);
  assert.equal(flexibleValid.valid, true);

  const mathConflict = validateCbseSeniorCombination([
    "english-core",
    "mathematics",
    "applied-mathematics",
    "economics",
    "accountancy",
  ]);
  assert.equal(mathConflict.valid, false);

  const noLanguage = validateCbseSeniorCombination([
    "physics",
    "chemistry",
    "mathematics",
    "computer-science",
    "economics",
  ]);
  assert.equal(noLanguage.valid, false);

  // 6. Learning objectives, bilingual terms & prompt attribution
  const csChapter = findCatalogChapter(12, "computer-science", "ch-3-stack");
  assert.ok(csChapter && csChapter.name === "Stack");

  const ctx = getClassroomCurriculumContext({
    classNumber: 12,
    subject: "Computer Science",
    chapter: "Stack",
    topic: "Stack",
  });
  assert.ok(ctx.bookName.includes("Computer Science"));
  assert.equal(ctx.subjectCode, "083");

  const c1Ctx = getClassroomCurriculumContext({
    classNumber: 1,
    subject: "English",
    chapter: "Two Little Hands",
    topic: "Two Little Hands",
  });
  assert.equal(c1Ctx.subjectCode, undefined, "Class 1 must not show IX-X board exam codes");

  const c10Eng = findCatalogSubject(10, "english");
  assert.equal(c10Eng?.meta.subjectCode, "184");
  assert.ok(ctx.objectives.objectiveHi.length > 0);
  assert.ok(ctx.objectives.bilingualTerms.length >= 3);

  const prompt = lessonPrompt("12", "Computer Science", "Stack", "Stack", "English", ctx);
  assert.ok(prompt.includes("CBSE Code: 083"));
  assert.ok(prompt.includes("never claim AI-generated text is verbatim copyrighted textbook prose"));
  assert.ok(prompt.includes("COMPUTING GUIDANCE"));

  console.log("ALL CBSE CURRICULUM INTEGRITY TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
