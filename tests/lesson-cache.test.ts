import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "service-role-test-key";
process.env.GEMINI_API_KEY ||= "gemini-test-key";

import {
  buildLessonTopicStorageKey,
  compareNaturalTopicOrder,
  findMatchingActiveLesson,
  normalizeCurriculumKey,
  normalizeLessonIdentifier,
  normalizeLessonLanguage,
} from "../src/lib/curriculum/normalize";

async function main() {
  const { buildLessonKey } = await import("../src/lib/cache/lessonCache");
  // 1. Capitalization, whitespace, and slug normalization
  assert.equal(normalizeLessonIdentifier("  Shapes   and   Space  "), "Shapes and Space");
  assert.equal(normalizeCurriculumKey("Whole Numbers"), normalizeCurriculumKey("whole-numbers"));
  assert.equal(normalizeCurriculumKey("Shapes and Space"), normalizeCurriculumKey("shapes-and-space"));
  assert.equal(normalizeCurriculumKey("  Mathematics  "), normalizeCurriculumKey("mathematics"));
  assert.equal(normalizeCurriculumKey("Identifying_Shapes"), normalizeCurriculumKey("identifying-shapes"));

  // 2. Language normalization and non-colliding storage keys
  assert.equal(normalizeLessonLanguage(undefined), "English");
  assert.equal(normalizeLessonLanguage("hi"), "Hindi");
  assert.equal(normalizeLessonLanguage("HINGLISH"), "Hinglish");

  assert.equal(buildLessonTopicStorageKey("Identifying Shapes", "English"), "Identifying Shapes");
  assert.equal(buildLessonTopicStorageKey("Identifying Shapes", "Hindi"), "Identifying Shapes [Hindi]");
  assert.equal(buildLessonTopicStorageKey("Identifying Shapes", "Hinglish"), "Identifying Shapes [Hinglish]");

  // 3. Canonical active lesson reuse preserves legacy slug records without duplicates
  const mockActiveRows = [
    {
      id: "legacy-fractions",
      subject: "mathematics",
      chapter: "fractions",
      topic: "introduction",
      lesson_json: { title: "Legacy Fractions Intro" },
      created_at: "2026-07-13T17:11:50Z",
    },
    {
      id: "legacy-whole",
      subject: "mathematics",
      chapter: "whole-numbers",
      topic: "introduction",
      lesson_json: { title: "Whole Numbers Intro" },
      created_at: "2026-07-19T11:29:06Z",
    },
    {
      id: "c1-shapes",
      subject: "Mathematics",
      chapter: "Shapes and Space",
      topic: "Identifying Shapes",
      lesson_json: { title: "Class 1 Identifying Shapes" },
      created_at: "2026-07-15T13:21:07Z",
    },
    {
      id: "c1-shapes-hi",
      subject: "Mathematics",
      chapter: "Shapes and Space",
      topic: "Identifying Shapes [Hindi]",
      lesson_json: { title: "Class 1 Identifying Shapes (Hindi)" },
      created_at: "2026-12-13T18:00:00Z",
    },
  ];

  // Display-name query matches legacy lowercase slug rows cleanly
  const fractionsHit = findMatchingActiveLesson(
    mockActiveRows,
    "Mathematics",
    "Fractions",
    "Introduction",
    "English"
  );
  assert.equal(fractionsHit?.id, "legacy-fractions");

  const wholeHit = findMatchingActiveLesson(
    mockActiveRows,
    "  Mathematics ",
    "Whole Numbers",
    "  INTRODUCTION ",
    "English"
  );
  assert.equal(wholeHit?.id, "legacy-whole");

  // Slug query matches display-name Class 1 row
  const shapesSlugHit = findMatchingActiveLesson(
    mockActiveRows,
    "mathematics",
    "shapes-and-space",
    "identifying-shapes",
    "English"
  );
  assert.equal(shapesSlugHit?.id, "c1-shapes");

  // Hindi query resolves strictly to Hindi cache entry (never returns English row when Hindi requested)
  const hindiHit = findMatchingActiveLesson(
    mockActiveRows,
    "Mathematics",
    "Shapes and Space",
    "Identifying Shapes",
    "Hindi"
  );
  assert.equal(hindiHit?.id, "c1-shapes-hi");

  const hinglishMiss = findMatchingActiveLesson(
    mockActiveRows,
    "Mathematics",
    "Shapes and Space",
    "Identifying Shapes",
    "Hinglish"
  );
  assert.equal(hinglishMiss, null);

  // 4. In-flight dedupe key collapses capitalization/slug/whitespace differences
  const k1 = buildLessonKey({
    classNumber: 6,
    subject: "Mathematics",
    chapter: "Whole Numbers",
    topic: "Introduction",
  });
  const k2 = buildLessonKey({
    classNumber: 6,
    subject: " mathematics ",
    chapter: "whole-numbers",
    topic: "introduction",
    language: "English",
  });
  assert.equal(k1, k2);

  // 5. Natural numeric NCERT topic ordering (2.1 ... 2.2 ... 2.10 ... 2.11)
  const unsortedTopics = [
    "2.10 Drawing Angles",
    "2.2 Line Segment",
    "2.1 Point",
    "2.11 Types of Angles",
    "2.3 Line",
  ];
  const sorted = unsortedTopics.slice().sort(compareNaturalTopicOrder);
  assert.deepEqual(sorted, [
    "2.1 Point",
    "2.2 Line Segment",
    "2.3 Line",
    "2.10 Drawing Angles",
    "2.11 Types of Angles",
  ]);

  console.log("ALL LESSON CACHE NORMALIZATION & CURRICULUM REGRESSION TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
