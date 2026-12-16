import type { Lesson, PracticeQuestion, TeachingStep } from "@/lib/ai/types";

export interface LessonQualityReport {
  valid: boolean;
  score: number;
  issues: string[];
  warnings: string[];
  metrics: {
    stepCount: number;
    validStepChecks: number;
    explanationSections: number;
    detailedExamplesCount: number;
    commonMistakesCount: number;
    validQuizCount: number;
    practiceDifficulties: string[];
    masteryCount: number;
  };
}

const PLACEHOLDER_RE = /^(?:tbd|todo|\.{2,}|placeholder|coming soon|n\/a|none)$/i;

function normalizeChoiceMatch(answer: string, options: string[]): string | null {
  const trimmedAns = answer.trim();
  if (!trimmedAns || options.length === 0) return null;

  // Exact match
  const exact = options.find((opt) => opt === trimmedAns);
  if (exact) return exact;

  // Case/whitespace-insensitive exact match
  const normAns = trimmedAns.replace(/\s+/g, " ").toLowerCase();
  const ci = options.find(
    (opt) => opt.trim().replace(/\s+/g, " ").toLowerCase() === normAns
  );
  if (ci) return ci;

  // Handle "A) ..." or "Option A" letter references safely
  const letterMatch = trimmedAns.match(/^(?:option\s*)?([A-Da-d])(?:[).:\s]+(.*))?$/i);
  if (letterMatch) {
    const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) {
      return options[idx];
    }
  }

  return null;
}

function isSubstantiveText(value: string, minLen = 8): boolean {
  const cleaned = value.trim();
  if (cleaned.length < minLen) return false;
  if (PLACEHOLDER_RE.test(cleaned)) return false;
  return true;
}

function repairQuestionOptions<T extends { options?: string[] }>(
  items: T[],
  getAnswer: (item: T) => string,
  setAnswer: (item: T, next: string) => T
): T[] {
  return items.map((item) => {
    const opts = (item.options ?? []).map((o) => o.trim()).filter(Boolean);
    if (opts.length === 0) return item;
    const matched = normalizeChoiceMatch(getAnswer(item), opts);
    if (matched) {
      return setAnswer({ ...item, options: opts }, matched);
    }
    return { ...item, options: opts };
  });
}

/**
 * Repairs deterministic formatting discrepancies (trimmed whitespace, option-letter references)
 * and evaluates pedagogical completeness, curriculum alignment, and assessment integrity.
 */
export function repairAndValidateLesson(
  rawLesson: Lesson,
  expectedContext?: {
    classNumber?: number;
    subject?: string;
    topic?: string;
    language?: string;
  }
): { lesson: Lesson; report: LessonQualityReport } {
  const lesson: Lesson = {
    ...rawLesson,
    teachingSteps: repairQuestionOptions<TeachingStep>(
      rawLesson.teachingSteps ?? [],
      (s) => s.correctAnswer,
      (s, next) => ({ ...s, correctAnswer: next })
    ),
    quiz: repairQuestionOptions(
      rawLesson.quiz ?? [],
      (q) => q.answer,
      (q, next) => ({ ...q, answer: next })
    ),
    practice: repairQuestionOptions<PracticeQuestion>(
      rawLesson.practice ?? [],
      (p) => p.correctAnswer,
      (p, next) => ({ ...p, correctAnswer: next })
    ),
    masteryCheck: repairQuestionOptions<PracticeQuestion>(
      rawLesson.masteryCheck ?? [],
      (m) => m.correctAnswer,
      (m, next) => ({ ...m, correctAnswer: next })
    ),
  };

  const report = validateLessonQuality(lesson, expectedContext);
  return { lesson, report };
}

export function validateLessonQuality(
  lesson: Lesson,
  expectedContext?: {
    classNumber?: number;
    subject?: string;
    topic?: string;
    language?: string;
  }
): LessonQualityReport {
  const issues: string[] = [];
  const warnings: string[] = [];
  let score = 100;

  if (!isSubstantiveText(lesson.title, 3)) {
    issues.push("Lesson title is missing or placeholder.");
    score -= 15;
  }
  if (!isSubstantiveText(lesson.learningObjective, 12)) {
    issues.push("Learning objective is too short.");
    score -= 10;
  }
  if (!isSubstantiveText(lesson.introduction, 25)) {
    issues.push("Introduction does not adequately introduce why the topic matters.");
    score -= 10;
  }
  if (!isSubstantiveText(lesson.summary, 20)) {
    issues.push("Lesson summary is too shallow.");
    score -= 8;
  }

  // Class alignment check
  if (
    expectedContext?.classNumber &&
    lesson.classNumber !== expectedContext.classNumber
  ) {
    warnings.push(
      `Lesson classNumber (${lesson.classNumber}) differs from requested (${expectedContext.classNumber}).`
    );
    score -= 5;
  }

  // Teaching steps depth & interactive checks
  const steps = lesson.teachingSteps ?? [];
  if (steps.length < 6) {
    issues.push(`Expected at least 6 teachingSteps, received ${steps.length}.`);
    score -= 20;
  }

  let validStepChecks = 0;
  const stepTitlesSeen = new Set<string>();
  steps.forEach((step, idx) => {
    if (!isSubstantiveText(step.teacherSpeech, 20)) {
      issues.push(`Teaching step ${idx + 1} teacherSpeech is too brief.`);
      score -= 6;
    }
    if (!isSubstantiveText(step.boardContent, 3) || !isSubstantiveText(step.boardInstruction, 5)) {
      issues.push(`Teaching step ${idx + 1} whiteboard content/instruction is empty.`);
      score -= 6;
    }
    const cleanTitle = step.title.trim().toLowerCase();
    if (stepTitlesSeen.has(cleanTitle)) {
      warnings.push(`Duplicate teaching step title: "${step.title}".`);
      score -= 2;
    }
    stepTitlesSeen.add(cleanTitle);

    const uniqueOpts = new Set((step.options ?? []).map((o) => o.trim()));
    if (uniqueOpts.size === 4 && step.options.includes(step.correctAnswer)) {
      validStepChecks += 1;
    } else {
      issues.push(
        `Teaching step ${idx + 1} understanding check options/correctAnswer do not cleanly match 4 unique options.`
      );
      score -= 5;
    }
  });

  // Concept breakdown
  const explanationSections = lesson.explanation?.length ?? 0;
  if (explanationSections < 3) {
    warnings.push(`Expected >= 3 explanation sections, got ${explanationSections}.`);
    score -= 5;
  }

  // Worked examples & common mistakes
  const detailedExamplesCount = lesson.detailedExamples?.length ?? 0;
  if (detailedExamplesCount < 3) {
    issues.push(`Expected >= 3 detailedExamples, got ${detailedExamplesCount}.`);
    score -= 10;
  } else {
    lesson.detailedExamples.forEach((ex, i) => {
      if ((ex.solutionSteps?.length ?? 0) < 2) {
        issues.push(`Detailed example ${i + 1} needs at least 2 solutionSteps.`);
        score -= 4;
      }
    });
  }

  const commonMistakesCount = lesson.commonMistakes?.length ?? 0;
  if (commonMistakesCount < 3) {
    issues.push(`Expected >= 3 commonMistakes, got ${commonMistakesCount}.`);
    score -= 10;
  }

  // Quiz alignment
  const quiz = lesson.quiz ?? [];
  let validQuizCount = 0;
  quiz.forEach((q, idx) => {
    const uniq = new Set((q.options ?? []).map((o) => o.trim()));
    if (uniq.size === 4 && q.options.includes(q.answer)) {
      validQuizCount += 1;
    } else {
      issues.push(`Quiz question ${idx + 1} answer does not match its 4 unique options.`);
      score -= 5;
    }
  });

  // Practice & Mastery progressive difficulty & non-duplication
  const practice = lesson.practice ?? [];
  const mastery = lesson.masteryCheck ?? [];
  const practiceDifficulties = Array.from(new Set(practice.map((p) => p.difficulty)));
  if (practice.length < 3) {
    issues.push(`Expected >= 3 practice questions, got ${practice.length}.`);
    score -= 8;
  } else if (practiceDifficulties.length < 2) {
    warnings.push("Practice questions should span multiple difficulty levels.");
    score -= 3;
  }
  if (mastery.length < 3) {
    issues.push(`Expected >= 3 masteryCheck questions, got ${mastery.length}.`);
    score -= 8;
  }
  const practiceQSet = new Set(practice.map((p) => p.question.trim().toLowerCase()));
  const duplicateMastery = mastery.filter((m) =>
    practiceQSet.has(m.question.trim().toLowerCase())
  );
  if (duplicateMastery.length > 0) {
    warnings.push("Mastery check duplicates a practice question.");
    score -= 3;
  }

  // Language sanity check (Devanagari presence check when Hindi is expected)
  if (expectedContext?.language === "Hindi") {
    const devanagariRe = /[\u0900-\u097F]/;
    if (!devanagariRe.test(`${lesson.introduction} ${steps[0]?.teacherSpeech ?? ""}`)) {
      issues.push("Hindi lesson payload is missing Devanagari script in core teaching text.");
      score -= 20;
    }
  }

  // Unverified textbook quotation claims check
  const fullBlob = JSON.stringify(lesson).toLowerCase();
  if (fullBlob.includes("verbatim ncert") || fullBlob.includes("word-for-word ncert")) {
    issues.push("Lesson claims verbatim NCERT copyrighted text.");
    score -= 10;
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  return {
    valid: issues.length === 0,
    score: clampedScore,
    issues,
    warnings,
    metrics: {
      stepCount: steps.length,
      validStepChecks,
      explanationSections,
      detailedExamplesCount,
      commonMistakesCount,
      validQuizCount,
      practiceDifficulties,
      masteryCount: mastery.length,
    },
  };
}
