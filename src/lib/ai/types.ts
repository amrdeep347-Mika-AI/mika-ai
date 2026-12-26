/* =========================================================
   TEACHING STEP
========================================================= */

export interface TeachingStep {
  title: string;

  teacherSpeech: string;

  boardInstruction: string;

  boardContent: string;

  animation:
    | "draw"
    | "highlight"
    | "fade"
    | "circle"
    | "arrow"
    | "erase";

  duration: number;

  question: string;

  options: string[];

  correctAnswer: string;

  celebration: string;

  assessmentToken?: string;
}

/* =========================================================
   QUIZ QUESTION
========================================================= */

export interface QuizQuestion {
  question: string;

  options: string[];

  answer: string;

  assessmentToken?: string;
}

/* =========================================================
   LESSON EXAMPLE
========================================================= */

export interface LessonExample {
  id: string;

  title: string;

  question: string;

  solutionSteps: string[];

  finalAnswer: string;

  explanation: string;
}

/* =========================================================
   COMMON MISTAKE
========================================================= */

export interface CommonMistake {
  id: string;

  mistake: string;

  whyItIsWrong: string;

  correctApproach: string;
}

/* =========================================================
   PRACTICE QUESTION
========================================================= */

export interface PracticeQuestion {
  id: string;

  question: string;

  type:
    | "multiple_choice"
    | "true_false"
    | "short_answer"
    | "numeric";

  difficulty:
    | "easy"
    | "medium"
    | "hard";

  options?: string[];

  correctAnswer: string;

  explanation: string;

  hint?: string;
}

/* =========================================================
   LESSON INTRODUCTION
========================================================= */

export interface LessonIntroduction {
  title: string;

  content: string;
}

/* =========================================================
   LESSON EXPLANATION SECTION
========================================================= */

export interface LessonSection {
  id: string;

  title: string;

  explanation: string;

  teachingMode?:
    | "explain"
    | "analogy"
    | "visual"
    | "story"
    | "step_by_step"
    | "real_world";
}

/* =========================================================
   MIKA LESSON
========================================================= */

export interface Lesson {
  /* -------------------------------------------------------
     BASIC INFORMATION
  ------------------------------------------------------- */

  title: string;

  welcomeMessage: string;

  lessonHook: string;

  learningObjective: string;

  difficulty: string;

  /* -------------------------------------------------------
     CURRICULUM INFORMATION
  ------------------------------------------------------- */

  classNumber: number;

  subject: string;

  bookName: string;

  chapter: string;

  topic: string;

  /* -------------------------------------------------------
     LESSON INTRODUCTION
  ------------------------------------------------------- */

  introduction: string;

  introductionDetails: LessonIntroduction;

  /* -------------------------------------------------------
     TEACHING STEPS
  ------------------------------------------------------- */

  teachingSteps: TeachingStep[];

  /* -------------------------------------------------------
     EXPLANATION
  ------------------------------------------------------- */

  explanation: LessonSection[];

  /* -------------------------------------------------------
     EXAMPLES
  ------------------------------------------------------- */

  examples: string[];

  detailedExamples: LessonExample[];

  /* -------------------------------------------------------
     COMMON MISTAKES
  ------------------------------------------------------- */

  commonMistakes: CommonMistake[];

  /* -------------------------------------------------------
     KEY POINTS
  ------------------------------------------------------- */

  keyPoints: string[];

  keyTakeaways: string[];

  /* -------------------------------------------------------
     QUIZ
  ------------------------------------------------------- */

  quiz: QuizQuestion[];

  /* -------------------------------------------------------
     PRACTICE
  ------------------------------------------------------- */

  practice: PracticeQuestion[];

  /* -------------------------------------------------------
     MASTERY CHECK
  ------------------------------------------------------- */

  masteryCheck: PracticeQuestion[];

  /* -------------------------------------------------------
     HOMEWORK
  ------------------------------------------------------- */

  homework: string[];

  /* -------------------------------------------------------
     SUMMARY
  ------------------------------------------------------- */

  summary: string;

  /* -------------------------------------------------------
     COMPLETION
  ------------------------------------------------------- */

  completionMessage: string;

  goodbyeMessage: string;

  /* -------------------------------------------------------
     ESTIMATED TIME
  ------------------------------------------------------- */

  estimatedMinutes: number;
}