import type { Lesson } from "@/lib/ai/types";

export const demoLesson: Lesson = {
  /* =========================================================
     BASIC INFORMATION
  ========================================================= */

  title: "Welcome to Mika AI",

  welcomeMessage:
    "Welcome to Mika AI! I'm Professor Mika, and today we're going to solve an equation together.",

  lessonHook:
    "Imagine you have a mystery number. If we multiply it by 2 and then add 3, we get 11. Can we discover the mystery number?",

  learningObjective:
    "Learn how to solve a basic linear equation step by step.",

  difficulty: "easy",

  /* =========================================================
     CURRICULUM INFORMATION
  ========================================================= */

  classNumber: 6,

  subject: "Mathematics",

  bookName: "Mathematics",

  chapter: "Algebra",

  topic: "Basic Linear Equations",

  /* =========================================================
     INTRODUCTION
  ========================================================= */

  introduction:
    "Professor Mika will teach you how to solve a basic linear equation step by step.",

  introductionDetails: {
    title: "Meet the Mystery Number",

    content:
      "An equation is like a balanced scale. Whatever we do to one side, we must also do to the other side.",
  },

  /* =========================================================
     TEACHING STEPS
  ========================================================= */

  teachingSteps: [
    {
      title: "Meet the Mystery Number",

      teacherSpeech:
        "Hello! I'm Professor Mika. Welcome to the future of learning. Today we have a mystery number hiding behind the letter x.",

      boardInstruction:
        "Draw the equation and circle x as the mystery number.",

      boardContent:
        "2x + 3 = 11\nx = mystery number",

      animation: "draw",

      duration: 15,

      question:
        "What does x represent in our equation?",

      options: [
        "A mystery number",
        "The number 3",
        "The number 11",
        "The number 2",
      ],

      correctAnswer: "A mystery number",

      celebration:
        "Excellent! You found what our mystery number represents.",
    },

    {
      title: "Remove the Extra 3",

      teacherSpeech:
        "Our equation says 2x plus 3 equals 11. To get closer to x, we first need to remove the extra 3.",

      boardInstruction:
        "Subtract 3 from both sides of the equation.",

      boardContent:
        "2x + 3 = 11\n2x + 3 - 3 = 11 - 3\n2x = 8",

      animation: "erase",

      duration: 20,

      question:
        "What do we get when we subtract 3 from 11?",

      options: [
        "5",
        "6",
        "8",
        "14",
      ],

      correctAnswer: "8",

      celebration:
        "Great thinking! We have successfully removed the 3.",
    },

    {
      title: "Keep the Equation Balanced",

      teacherSpeech:
        "Remember, an equation is balanced. If we subtract 3 from one side, we must subtract 3 from the other side too.",

      boardInstruction:
        "Draw arrows showing that the same operation happens on both sides.",

      boardContent:
        "2x + 3 = 11\n↓ -3       ↓ -3\n2x = 8",

      animation: "arrow",

      duration: 20,

      question:
        "Why do we subtract 3 from both sides?",

      options: [
        "To keep the equation balanced",
        "To make x bigger",
        "To change the question",
        "Because 3 is always special",
      ],

      correctAnswer: "To keep the equation balanced",

      celebration:
        "Exactly! You understand the most important rule of equations.",
    },

    {
      title: "Now We Have 2x = 8",

      teacherSpeech:
        "Fantastic! Now the extra 3 is gone, and we have 2x equals 8. That means two groups of x together make 8.",

      boardInstruction:
        "Circle 2x and write it as two groups of x.",

      boardContent:
        "2x = 8\nx + x = 8",

      animation: "circle",

      duration: 20,

      question:
        "How many x groups do we have in 2x?",

      options: [
        "1",
        "2",
        "3",
        "8",
      ],

      correctAnswer: "2",

      celebration:
        "Correct! Two groups of x make 2x.",
    },

    {
      title: "Divide Both Sides",

      teacherSpeech:
        "We have two equal groups of x making 8. So we can divide both sides by 2 to find one group of x.",

      boardInstruction:
        "Divide both sides of the equation by 2.",

      boardContent:
        "2x = 8\n2x ÷ 2 = 8 ÷ 2\nx = 4",

      animation: "draw",

      duration: 25,

      question:
        "What is 8 divided by 2?",

      options: [
        "2",
        "3",
        "4",
        "6",
      ],

      correctAnswer: "4",

      celebration:
        "Excellent! We found the mystery number: x equals 4!",
    },

    {
      title: "Check Our Answer",

      teacherSpeech:
        "Great work! But excellent mathematicians always check their answers. Let's put x equals 4 back into our original equation.",

      boardInstruction:
        "Replace x with 4 in the original equation.",

      boardContent:
        "2x + 3 = 11\n2(4) + 3 = 11\n8 + 3 = 11\n11 = 11",

      animation: "highlight",

      duration: 25,

      question:
        "Does 8 plus 3 equal 11?",

      options: [
        "Yes",
        "No",
        "Only sometimes",
        "There is not enough information",
      ],

      correctAnswer: "Yes",

      celebration:
        "Perfect! The answer checks out. That's how mathematicians make sure their work is correct.",
    },

    {
      title: "Final Challenge",

      teacherSpeech:
        "You've learned the whole process. First remove the extra number, then undo the multiplication, and finally check your answer.",

      boardInstruction:
        "Write the three-step strategy on the board.",

      boardContent:
        "2x + 3 = 11\n\n1. Remove +3\n2. Divide by 2\n3. Check\n\nx = 4",

      animation: "circle",

      duration: 25,

      question:
        "What is the value of x in 2x + 3 = 11?",

      options: [
        "2",
        "4",
        "6",
        "8",
      ],

      correctAnswer: "4",

      celebration:
        "Amazing! You solved the complete equation and checked your answer.",
    },
  ],

  /* =========================================================
     EXPLANATION
  ========================================================= */

  explanation: [
    {
      id: "equation-balance",

      title: "Equations Stay Balanced",

      explanation:
        "An equation has two equal sides. Any operation performed on one side must also be performed on the other side.",

      teachingMode: "visual",
    },

    {
      id: "remove-constant",

      title: "Remove the Constant",

      explanation:
        "We undo addition or subtraction first so that the term containing x becomes easier to work with.",

      teachingMode: "step_by_step",
    },

    {
      id: "undo-multiplication",

      title: "Undo Multiplication",

      explanation:
        "After removing the constant, divide both sides by the coefficient of x to find the value of x.",

      teachingMode: "explain",
    },
  ],

  /* =========================================================
     EXAMPLES
  ========================================================= */

  examples: [
    "2x + 3 = 11",

    "x + 5 = 12",

    "3x = 15",

    "4x + 2 = 18",

    "5x - 3 = 22",
  ],

  /* =========================================================
     DETAILED EXAMPLES
  ========================================================= */

  detailedExamples: [
    {
      id: "example-1",

      title: "Simple Equation",

      question: "Solve x + 5 = 12.",

      solutionSteps: [
        "Subtract 5 from both sides.",
        "x + 5 - 5 = 12 - 5.",
        "x = 7.",
        "Check: 7 + 5 = 12.",
      ],

      finalAnswer: "x = 7",

      explanation:
        "We remove the added 5 to leave x by itself.",
    },

    {
      id: "example-2",

      title: "Multiplication Equation",

      question: "Solve 3x = 15.",

      solutionSteps: [
        "Divide both sides by 3.",
        "3x ÷ 3 = 15 ÷ 3.",
        "x = 5.",
        "Check: 3 × 5 = 15.",
      ],

      finalAnswer: "x = 5",

      explanation:
        "Division undoes the multiplication by 3.",
    },

    {
      id: "example-3",

      title: "Two-Step Equation",

      question: "Solve 4x + 2 = 18.",

      solutionSteps: [
        "Subtract 2 from both sides.",
        "4x = 16.",
        "Divide both sides by 4.",
        "x = 4.",
        "Check: 4(4) + 2 = 18.",
      ],

      finalAnswer: "x = 4",

      explanation:
        "We undo the addition first and then undo the multiplication.",
    },
  ],

  /* =========================================================
     COMMON MISTAKES
  ========================================================= */

  commonMistakes: [
    {
      id: "mistake-1",

      mistake:
        "Subtracting 3 from only one side of 2x + 3 = 11.",

      whyItIsWrong:
        "Changing only one side destroys the equality between the two sides.",

      correctApproach:
        "Perform the same operation on both sides.",
    },

    {
      id: "mistake-2",

      mistake:
        "Thinking 2x means x + 2.",

      whyItIsWrong:
        "2x means two groups of x, or 2 multiplied by x.",

      correctApproach:
        "Read 2x as 2 × x.",
    },

    {
      id: "mistake-3",

      mistake:
        "Dividing 8 by 3 instead of 2 after reaching 2x = 8.",

      whyItIsWrong:
        "The coefficient attached to x is 2.",

      correctApproach:
        "Divide both sides by the coefficient of x.",
    },
  ],

  /* =========================================================
     KEY POINTS
  ========================================================= */

  keyPoints: [
    "An equation must stay balanced.",
    "Do the same operation to both sides.",
    "Undo addition or subtraction first.",
    "Undo multiplication or division next.",
    "Always check the final answer.",
  ],

  /* =========================================================
     KEY TAKEAWAYS
  ========================================================= */

  keyTakeaways: [
    "Treat x as a mystery number.",
    "Keep both sides of the equation balanced.",
    "Use opposite operations to undo what was done to x.",
    "Simplify step by step.",
    "Check the answer in the original equation.",
  ],

  /* =========================================================
     QUIZ
  ========================================================= */

  quiz: [
    {
      question: "What is x in 2x + 3 = 11?",

      options: [
        "2",
        "4",
        "6",
        "8",
      ],

      answer: "4",
    },

    {
      question: "What should we do first in 2x + 3 = 11?",

      options: [
        "Add 3",
        "Subtract 3",
        "Multiply by 3",
        "Divide by 3",
      ],

      answer: "Subtract 3",
    },

    {
      question: "What equation do we get after subtracting 3 from both sides?",

      options: [
        "2x = 8",
        "2x = 14",
        "x = 8",
        "3x = 11",
      ],

      answer: "2x = 8",
    },

    {
      question: "What should we do to 2x = 8 to find x?",

      options: [
        "Add 2",
        "Subtract 2",
        "Multiply by 2",
        "Divide by 2",
      ],

      answer: "Divide by 2",
    },

    {
      question: "Which value satisfies 2x + 3 = 11?",

      options: [
        "2",
        "4",
        "5",
        "8",
      ],

      answer: "4",
    },
  ],

  /* =========================================================
     PRACTICE
  ========================================================= */

  practice: [
    {
      id: "practice-1",

      question: "Solve x + 5 = 12.",

      type: "multiple_choice",

      difficulty: "easy",

      options: [
        "5",
        "6",
        "7",
        "8",
      ],

      correctAnswer: "7",

      explanation:
        "Subtract 5 from both sides to get x = 7.",

      hint:
        "Think about the opposite of adding 5.",
    },

    {
      id: "practice-2",

      question: "Solve 3x = 15.",

      type: "multiple_choice",

      difficulty: "medium",

      options: [
        "3",
        "5",
        "6",
        "12",
      ],

      correctAnswer: "5",

      explanation:
        "Divide both sides by 3, giving x = 5.",

      hint:
        "What operation undoes multiplication by 3?",
    },

    {
      id: "practice-3",

      question: "Solve 4x + 2 = 18.",

      type: "multiple_choice",

      difficulty: "hard",

      options: [
        "3",
        "4",
        "5",
        "6",
      ],

      correctAnswer: "4",

      explanation:
        "Subtract 2 to get 4x = 16, then divide by 4.",

      hint:
        "Remove the +2 first.",
    },
  ],

  /* =========================================================
     MASTERY CHECK
  ========================================================= */

  masteryCheck: [
    {
      id: "mastery-1",

      question: "Solve 5x + 3 = 23.",

      type: "multiple_choice",

      difficulty: "hard",

      options: [
        "3",
        "4",
        "5",
        "6",
      ],

      correctAnswer: "4",

      explanation:
        "Subtract 3 to get 5x = 20, then divide by 5 to get x = 4.",

      hint:
        "Undo the addition first.",
    },

    {
      id: "mastery-2",

      question:
        "A student says that 2x + 3 = 11 gives x = 8. What did the student forget?",

      type: "multiple_choice",

      difficulty: "hard",

      options: [
        "To subtract 3 first",
        "To add 3 twice",
        "To multiply by 8",
        "Nothing",
      ],

      correctAnswer: "To subtract 3 first",

      explanation:
        "We must remove the added 3 before undoing the multiplication by 2.",

      hint:
        "Look at the extra number added to x.",
    },

    {
      id: "mastery-3",

      question:
        "Which equation is equivalent to 2x + 3 = 11 after the first correct step?",

      type: "multiple_choice",

      difficulty: "hard",

      options: [
        "2x = 8",
        "2x = 14",
        "x = 8",
        "3x = 11",
      ],

      correctAnswer: "2x = 8",

      explanation:
        "Subtracting 3 from both sides gives 2x = 8.",

      hint:
        "Subtract 3 from both sides.",
    },
  ],

  /* =========================================================
     HOMEWORK
  ========================================================= */

  homework: [
    "Solve: 3x + 5 = 20.",

    "Solve: 4x - 3 = 17.",

    "Solve: 5x + 2 = 27.",
  ],

  /* =========================================================
     SUMMARY
  ========================================================= */

  summary:
    "Today you learned how to solve a basic linear equation by keeping both sides balanced, undoing operations step by step, and checking your answer.",

  /* =========================================================
     COMPLETION
  ========================================================= */

  completionMessage:
    "Fantastic work! You solved the equation, understood the balance rule, and checked your answer. Mika is proud of your mathematical thinking!",

  goodbyeMessage:
    "Great job! Keep practicing, keep asking questions, and I'll see you in the next Mika lesson.",

  /* =========================================================
     ESTIMATED TIME
  ========================================================= */

  estimatedMinutes: 15,
};