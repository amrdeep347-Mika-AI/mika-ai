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

/**
 * Bounded flexible schema for translating existing or legacy cached lessons
 * without rejecting valid lessons whose array lengths or optional fields vary.
 */
export const flexibleLessonSchema = z.object({
  title: z.string().trim().min(1).max(400),
  welcomeMessage: z.string().max(4000).optional().default(""),
  lessonHook: z.string().max(4000).optional().default(""),
  learningObjective: z.string().max(4000).optional().default(""),
  difficulty: z.string().max(200).optional().default("Standard"),
  classNumber: z.coerce.number().int().min(1).max(12).optional().default(6),
  subject: z.string().max(200).optional().default(""),
  bookName: z.string().max(300).optional().default(""),
  chapter: z.string().max(300).optional().default(""),
  topic: z.string().max(300).optional().default(""),
  introduction: z.string().max(8000).optional().default(""),
  introductionDetails: z
    .object({
      title: z.string().max(500).optional().default(""),
      content: z.string().max(8000).optional().default(""),
    })
    .optional()
    .default({ title: "", content: "" }),
  teachingSteps: z
    .array(
      z.object({
        title: z.string().min(1).max(500),
        teacherSpeech: z.string().min(1).max(8000),
        boardInstruction: z.string().max(2000).optional().default(""),
        boardContent: z.string().max(4000).optional().default(""),
        animation: z
          .enum(["draw", "highlight", "fade", "circle", "arrow", "erase"])
          .optional()
          .default("draw"),
        duration: z.coerce.number().positive().max(300).optional().default(6),
        question: z.string().max(2000).optional().default(""),
        options: z.array(z.string().max(1000)).max(6).optional().default([]),
        correctAnswer: z.string().max(1000).optional().default(""),
        celebration: z.string().max(2000).optional().default(""),
      })
    )
    .min(1)
    .max(20),
  explanation: z
    .array(
      z.object({
        id: z.string().max(100).optional().default("exp"),
        title: z.string().max(500),
        explanation: z.string().max(8000),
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
      })
    )
    .max(20)
    .optional()
    .default([]),
  examples: z.array(z.string().max(4000)).max(20).optional().default([]),
  detailedExamples: z
    .array(
      z.object({
        id: z.string().max(100).optional().default("ex"),
        title: z.string().max(500),
        question: z.string().max(4000),
        solutionSteps: z.array(z.string().max(4000)).max(20).optional().default([]),
        finalAnswer: z.string().max(2000).optional().default(""),
        explanation: z.string().max(4000).optional().default(""),
      })
    )
    .max(20)
    .optional()
    .default([]),
  commonMistakes: z
    .array(
      z.object({
        id: z.string().max(100).optional().default("cm"),
        mistake: z.string().max(2000),
        whyItIsWrong: z.string().max(4000).optional().default(""),
        correctApproach: z.string().max(4000).optional().default(""),
      })
    )
    .max(20)
    .optional()
    .default([]),
  keyPoints: z.array(z.string().max(2000)).max(20).optional().default([]),
  keyTakeaways: z.array(z.string().max(2000)).max(20).optional().default([]),
  quiz: z
    .array(
      z.object({
        question: z.string().max(2000),
        options: z.array(z.string().max(1000)).max(6).optional().default([]),
        answer: z.string().max(1000).optional().default(""),
      })
    )
    .max(20)
    .optional()
    .default([]),
  practice: z
    .array(
      z.object({
        id: z.string().max(100).optional().default("pr"),
        question: z.string().max(2000),
        type: z
          .enum(["multiple_choice", "true_false", "short_answer", "numeric"])
          .optional()
          .default("multiple_choice"),
        difficulty: z
          .enum(["easy", "medium", "hard"])
          .optional()
          .default("medium"),
        options: z.array(z.string().max(1000)).max(6).optional(),
        correctAnswer: z.string().max(1000),
        explanation: z.string().max(4000).optional().default(""),
        hint: z.string().max(2000).optional(),
      })
    )
    .max(20)
    .optional()
    .default([]),
  masteryCheck: z
    .array(
      z.object({
        id: z.string().max(100).optional().default("mc"),
        question: z.string().max(2000),
        type: z
          .enum(["multiple_choice", "true_false", "short_answer", "numeric"])
          .optional()
          .default("multiple_choice"),
        difficulty: z
          .enum(["easy", "medium", "hard"])
          .optional()
          .default("hard"),
        options: z.array(z.string().max(1000)).max(6).optional(),
        correctAnswer: z.string().max(1000),
        explanation: z.string().max(4000).optional().default(""),
        hint: z.string().max(2000).optional(),
      })
    )
    .max(20)
    .optional()
    .default([]),
  homework: z.array(z.string().max(2000)).max(20).optional().default([]),
  summary: z.string().max(8000).optional().default(""),
  completionMessage: z.string().max(4000).optional().default(""),
  goodbyeMessage: z.string().max(4000).optional().default(""),
  estimatedMinutes: z.coerce.number().finite().positive().max(240).optional().default(12),
});