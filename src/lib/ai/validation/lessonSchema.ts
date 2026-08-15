import { z } from "zod";

/* =========================================================
   TEACHING STEP
========================================================= */

const teachingStepSchema = z.object({
  title: z.string().min(1),

  teacherSpeech: z.string().min(1),

  boardInstruction: z.string().min(1),

  boardContent: z.string().min(1),

  animation: z.enum([
    "draw",
    "highlight",
    "fade",
    "circle",
    "arrow",
    "erase",
  ]),

  duration: z.number().positive(),

  question: z.string().min(1),

  options: z
    .array(z.string())
    .length(4),

  correctAnswer: z.string().min(1),

  celebration: z.string().min(1),
});

/* =========================================================
   QUIZ QUESTION
========================================================= */

const quizQuestionSchema = z.object({
  question: z.string().min(1),

  options: z
    .array(z.string())
    .length(4),

  answer: z.string().min(1),
});

/* =========================================================
   LESSON EXAMPLE
========================================================= */

const lessonExampleSchema = z.object({
  id: z.string().min(1),

  title: z.string().min(1),

  question: z.string().min(1),

  solutionSteps: z
    .array(z.string().min(1))
    .min(1),

  finalAnswer: z.string().min(1),

  explanation: z.string().min(1),
});

/* =========================================================
   COMMON MISTAKE
========================================================= */

const commonMistakeSchema = z.object({
  id: z.string().min(1),

  mistake: z.string().min(1),

  whyItIsWrong: z.string().min(1),

  correctApproach: z.string().min(1),
});

/* =========================================================
   PRACTICE / MASTERY QUESTION
========================================================= */

const practiceQuestionSchema = z.object({
  id: z.string().min(1),

  question: z.string().min(1),

  type: z.enum([
    "multiple_choice",
    "true_false",
    "short_answer",
    "numeric",
  ]),

  difficulty: z.enum([
    "easy",
    "medium",
    "hard",
  ]),

  options: z.array(z.string()).optional(),

  correctAnswer: z.string().min(1),

  explanation: z.string().min(1),

  hint: z.string().optional(),
});

/* =========================================================
   INTRODUCTION DETAILS
========================================================= */

const introductionDetailsSchema = z.object({
  title: z.string().min(1),

  content: z.string().min(1),
});

/* =========================================================
   EXPLANATION SECTION
========================================================= */

const lessonSectionSchema = z.object({
  id: z.string().min(1),

  title: z.string().min(1),

  explanation: z.string().min(1),

  teachingMode: z
    .enum([
      "explain",
      "analogy",
      "visual",
      "story",
      "step_by_step",
      "real_world",
    ])
    .optional(),
});

/* =========================================================
   COMPLETE LESSON
========================================================= */

export const lessonSchema = z.object({
  /* -------------------------------------------------------
     BASIC INFORMATION
  ------------------------------------------------------- */

  title: z.string().min(1),

  welcomeMessage: z.string().min(1),

  lessonHook: z.string().min(1),

  learningObjective: z.string().min(1),

  difficulty: z.string().min(1),

  /* -------------------------------------------------------
     CURRICULUM INFORMATION
  ------------------------------------------------------- */

  classNumber: z.number().int().positive(),

  subject: z.string().min(1),

  bookName: z.string().min(1),

  chapter: z.string().min(1),

  topic: z.string().min(1),

  /* -------------------------------------------------------
     INTRODUCTION
  ------------------------------------------------------- */

  introduction: z.string().min(1),

  introductionDetails:
    introductionDetailsSchema,

  /* -------------------------------------------------------
     TEACHING STEPS
  ------------------------------------------------------- */

  teachingSteps: z
    .array(teachingStepSchema)
    .min(6),

  /* -------------------------------------------------------
     EXPLANATION
  ------------------------------------------------------- */

  explanation: z
    .array(lessonSectionSchema)
    .min(1),

  /* -------------------------------------------------------
     EXAMPLES
  ------------------------------------------------------- */

  examples: z
    .array(z.string().min(1))
    .length(5),

  detailedExamples: z
    .array(lessonExampleSchema)
    .min(3),

  /* -------------------------------------------------------
     COMMON MISTAKES
  ------------------------------------------------------- */

  commonMistakes: z
    .array(commonMistakeSchema)
    .min(3),

  /* -------------------------------------------------------
     KEY POINTS
  ------------------------------------------------------- */

  keyPoints: z
    .array(z.string().min(1))
    .length(5),

  keyTakeaways: z
    .array(z.string().min(1))
    .length(5),

  /* -------------------------------------------------------
     QUIZ
  ------------------------------------------------------- */

  quiz: z
    .array(quizQuestionSchema)
    .length(5),

  /* -------------------------------------------------------
     PRACTICE
  ------------------------------------------------------- */

  practice: z
    .array(practiceQuestionSchema)
    .min(3),

  /* -------------------------------------------------------
     MASTERY CHECK
  ------------------------------------------------------- */

  masteryCheck: z
    .array(practiceQuestionSchema)
    .min(3),

  /* -------------------------------------------------------
     HOMEWORK
  ------------------------------------------------------- */

  homework: z
    .array(z.string().min(1))
    .length(3),

  /* -------------------------------------------------------
     SUMMARY
  ------------------------------------------------------- */

  summary: z.string().min(1),

  /* -------------------------------------------------------
     COMPLETION
  ------------------------------------------------------- */

  completionMessage: z.string().min(1),

  goodbyeMessage: z.string().min(1),

  /* -------------------------------------------------------
     ESTIMATED TIME
  ------------------------------------------------------- */

  estimatedMinutes: z
    .number()
    .int()
    .positive(),
});

/* =========================================================
   TYPESCRIPT TYPE
========================================================= */

export type ValidatedLesson = z.infer<
  typeof lessonSchema
>;