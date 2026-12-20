import type { Lesson } from "@/lib/ai/types";
import type { LessonLanguage } from "@/lib/curriculum/normalize";

export interface ShowcaseSampleMeta {
  id:
    | "class6-fractions"
    | "class6-lines-and-angles"
    | "class10-electricity"
    | "class12-electrostatics";
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  routePath: string;
  tagline: string;
  lesson: Lesson;
  hindiLesson: Lesson;
  hinglishLesson: Lesson;
}

const FRACTIONS_EN: Lesson = {
  title: "Fractional Units and Equal Shares",
  welcomeMessage:
    "Welcome to Class 6 Mathematics! Today we will visualize fractions using 3D slices and see why equal parts matter.",
  lessonHook:
    "If a pizza is cut into 4 unequal pieces and you take 3, did you really get three-fourths? Let us test it visually!",
  learningObjective:
    "Understand a fraction as equal parts of a whole, identify numerator and denominator, and compare simple fractions visually.",
  difficulty: "Middle Stage • Interactive",
  classNumber: 6,
  subject: "Mathematics",
  bookName: "NCERT Ganita Prakash Class 6",
  chapter: "Fractions",
  topic: "7.1 Fractional Units and Equal Shares",
  introduction:
    "Whenever we share a roti, chocolate bar, or pizza fairly, every piece must be the exact same size. Fractions give us a precise mathematical way to name and compare those equal shares.",
  introductionDetails: {
    title: "Equal Shares Form Fractional Units",
    content:
      "Dividing one whole into d equal parts creates fractional units of size 1/d. Taking n such units gives the fraction n/d.",
  },
  teachingSteps: [
    {
      title: "Why Equal Parts Matter",
      boardInstruction: "Divide a bar into 4 equal parts and shade 1/4.",
      boardContent: "1 Whole = 4 × (1/4) equal parts\nEach slice = 1/4",
      teacherSpeech:
        "Look at the 3D fraction pie on our board. Notice how every slice is cut into the exact same size so the sharing stays completely fair.",
      animation: "draw",
      duration: 8,
      question: "For 1/4 to represent one-fourth of a cake, the 4 pieces must be:",
      options: [
        "Equal in size",
        "Any four random shapes",
        "Different thicknesses",
        "Cut unevenly",
      ],
      correctAnswer: "Equal in size",
      celebration: "Exactly right! Equal parts are the foundation of every fraction.",
    },
    {
      title: "Naming Three-Fourths (3/4)",
      boardInstruction: "Shade 3 equal slices out of 4 in the 3D fraction wheel.",
      boardContent: "Numerator = 3 (shaded parts)\nDenominator = 4 (total equal parts)\nFraction = 3/4",
      teacherSpeech:
        "Count with me: step 1, step 2, three equal slices lift up out of four total parts, giving us the fraction 3/4.",
      animation: "highlight",
      duration: 9,
      question: "In the fraction 3/4, what does the top number 3 represent?",
      options: [
        "Number of shaded equal parts taken",
        "Total parts in the whole",
        "Remainder left over",
        "Number of wholes",
      ],
      correctAnswer: "Number of shaded equal parts taken",
      celebration: "Great! The numerator counts the chosen equal parts.",
    },
    {
      title: "Role of the Denominator",
      boardInstruction: "Compare 1/2 against 1/6 equal divisions on the fraction bar.",
      boardContent: "Larger denominator -> Smaller slice size\n1/2 > 1/4 > 1/6",
      teacherSpeech:
        "Look at what happens when more friends share one whole pizza: splitting into 6 equal parts makes each 1/6 slice smaller than 1/2.",
      animation: "circle",
      duration: 8,
      question: "Which fractional unit represents a larger piece of the same cake?",
      options: ["1/2", "1/4", "1/6", "1/8"],
      correctAnswer: "1/2",
      celebration: "Spot on! Fewer equal splits mean larger individual slices.",
    },
    {
      title: "Equivalent Fractions (1/2 = 2/4 = 3/6)",
      boardInstruction: "Highlight half of the 3D fraction bar split into 4 slices: 2/4.",
      boardContent: "2/4 = 1/2 (50% of whole)\nMultiply top & bottom by same number",
      teacherSpeech:
        "Notice how taking 2 slices out of 4 covers the exact same half of the pizza as 1 slice out of 2!",
      animation: "highlight",
      duration: 8,
      question: "Which fraction covers the exact same portion of a whole as 1/2?",
      options: ["2/4", "1/4", "3/4", "2/6"],
      correctAnswer: "2/4",
      celebration: "Yes! 2/4 and 1/2 represent the same amount of the whole.",
    },
    {
      title: "Complementary Fraction (Making 1 Whole)",
      boardInstruction: "Write: 3/4 + 1/4 = 4/4 = 1 Whole.",
      boardContent: "Shaded = 3/4\nRemaining = 1/4\nTotal = 4/4 = 1",
      teacherSpeech:
        "When 3 out of 4 slices are taken, how many fourths remain on the plate? Just 1/4, and adding them brings back 1 whole!",
      animation: "arrow",
      duration: 8,
      question: "If 3/4 of a chocolate bar is eaten, what fraction remains?",
      options: ["1/4", "2/4", "3/4", "1/3"],
      correctAnswer: "1/4",
      celebration: "Correct! Together 3/4 + 1/4 completes 4/4 = 1 whole.",
    },
    {
      title: "Common Trap to Avoid",
      boardInstruction: "Contrast 3/4 vs comparing unlike denominators directly.",
      boardContent: "Correct: Same equal whole required\nAvoid: Adding denominators directly",
      teacherSpeech:
        "Remember carefully: when adding 1/4 + 2/4, add only the numerators to get 3/4 — never add the denominators to make 3/8!",
      animation: "highlight",
      duration: 8,
      question: "What is 1/4 + 2/4 equal to?",
      options: ["3/4", "3/8", "2/8", "1/2"],
      correctAnswer: "3/4",
      celebration: "Mastery unlocked! You avoided the classic denominator trap.",
    },
  ],
  explanation: [
    {
      id: "c6-exp-1",
      title: "Fractional Units (1/d)",
      explanation: "Each equal piece formed by dividing a whole into d parts is one fractional unit 1/d.",
      teachingMode: "visual",
    },
    {
      id: "c6-exp-2",
      title: "Numerator and Denominator",
      explanation: "The denominator shows total equal partitions; the numerator counts selected units.",
      teachingMode: "explain",
    },
    {
      id: "c6-exp-3",
      title: "Equivalent Fractions",
      explanation: "Splitting every existing slice equally multiplies both numerator and denominator by the same factor.",
      teachingMode: "analogy",
    },
  ],
  examples: [
    "Cutting an orange into 4 equal quarters gives each friend 1/4.",
    "Reading 15 minutes of a 60-minute hour equals 15/60 = 1/4 of an hour.",
    "Shading 3 boxes out of 4 equal chocolate squares shows 3/4.",
    "Two 1/4 slices of a circular pie together equal 2/4 = 1/2.",
    "Pouring 300 mL into a 1000 mL beaker fills 3/10 of the beaker.",
  ],
  detailedExamples: [
    {
      id: "c6-ex-1",
      title: "Sharing 3 Rotis Among 4 Friends",
      question: "Three identical rotis are shared equally among 4 friends. How much does each receive?",
      solutionSteps: [
        "Split each roti into 4 equal quarter pieces (4 × 3 = 12 quarters).",
        "Give 3 quarter pieces to each of the 4 friends.",
      ],
      finalAnswer: "3/4 of a roti per friend",
      explanation: "3 wholes divided by 4 equals 3 fractional units of size 1/4 each.",
    },
    {
      id: "c6-ex-2",
      title: "Finding an Equivalent Fraction for 2/3",
      question: "Write an equivalent fraction of 2/3 with denominator 6.",
      solutionSteps: [
        "Notice 3 × 2 = 6, so each third splits into 2 smaller sixths.",
        "Multiply numerator 2 × 2 = 4.",
      ],
      finalAnswer: "4/6",
      explanation: "Doubling both parts preserves the exact shaded proportion.",
    },
    {
      id: "c6-ex-3",
      title: "Remaining Fraction After Spending Time",
      question: "A student completes 5/8 of homework before dinner. How much stays left?",
      solutionSteps: [
        "Write 1 whole homework task as 8/8.",
        "Subtract completed parts: 8/8 - 5/8 = 3/8.",
      ],
      finalAnswer: "3/8 remaining",
      explanation: "Same denominator subtraction subtracts numerators cleanly.",
    },
  ],
  commonMistakes: [
    {
      id: "c6-cm-1",
      mistake: "Counting unequal pieces as equal fractions",
      whyItIsWrong: "If one piece is twice as big as another, counting 1 of 3 pieces does not equal 1/3.",
      correctApproach: "Verify every subdivision has equal area or length first.",
    },
    {
      id: "c6-cm-2",
      mistake: "Assuming larger denominator means larger fraction (1/6 > 1/4)",
      whyItIsWrong: "A larger denominator slices the same whole into smaller portions.",
      correctApproach: "Compare slice sizes visually: 1/4 is strictly larger than 1/6.",
    },
    {
      id: "c6-cm-3",
      mistake: "Adding denominators when adding like fractions (1/4 + 2/4 = 3/8)",
      whyItIsWrong: "The slice size (fourths) does not double when combining pieces.",
      correctApproach: "Keep denominator 4 fixed and add numerators: (1 + 2)/4 = 3/4.",
    },
  ],
  summary:
    "Fractions measure equal parts of a whole using a numerator over denominator, obey inverse slice scaling with denominator size, and retain equal value under proportional splitting.",
  keyPoints: [
    "Every part in a fraction must be equal in size.",
    "Denominator (bottom) = total equal parts per whole.",
    "Numerator (top) = number of shaded or chosen parts.",
    "Increasing the denominator makes each 1/d unit smaller.",
    "2/4 and 1/2 represent identical portions of the same whole.",
  ],
  keyTakeaways: [
    "Check for equal partitions before writing a fraction.",
    "Use 3D pie or bar splits to compare fractions quickly.",
    "Subtract numerator from denominator to find the leftover share.",
    "Multiply numerator and denominator by the same number for equivalents.",
    "Never add denominators when combining like fractions.",
  ],
  quiz: [
    {
      question: "Which fraction matches 3 shaded slices out of 4 equal slices?",
      options: ["3/4", "1/4", "4/3", "3/3"],
      answer: "3/4",
    },
    {
      question: "In 5/8, the number 8 is called the:",
      options: ["Denominator", "Numerator", "Quotient", "Remainder"],
      answer: "Denominator",
    },
    {
      question: "Which fractional unit is largest for the same whole?",
      options: ["1/3", "1/5", "1/8", "1/10"],
      answer: "1/3",
    },
    {
      question: "What is 2/5 + 1/5?",
      options: ["3/5", "3/10", "2/10", "1/5"],
      answer: "3/5",
    },
    {
      question: "Which fraction is equivalent to 1/2?",
      options: ["3/6", "2/5", "3/4", "1/4"],
      answer: "3/6",
    },
  ],
  practice: [
    {
      id: "c6-pr-1",
      type: "multiple_choice",
      difficulty: "easy",
      question: "If a ribbon is cut into 5 equal strips and you take 2 strips, your share is:",
      options: ["2/5", "5/2", "3/5", "1/5"],
      correctAnswer: "2/5",
      explanation: "2 equal parts selected out of 5 total equal strips.",
    },
    {
      id: "c6-pr-2",
      type: "multiple_choice",
      difficulty: "medium",
      question: "How many 1/8 slices are needed to equal 1/2 of a pizza?",
      options: ["4 slices", "2 slices", "6 slices", "8 slices"],
      correctAnswer: "4 slices",
      explanation: "4/8 simplifies to 1/2.",
    },
    {
      id: "c6-pr-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "Subtract 2/7 from 1 whole:",
      options: ["5/7", "2/7", "7/5", "1/7"],
      correctAnswer: "5/7",
      explanation: "7/7 - 2/7 = 5/7.",
    },
  ],
  masteryCheck: [
    {
      id: "c6-mc-1",
      type: "multiple_choice",
      difficulty: "medium",
      question: "Why is 1/2 of a tiny biscuit smaller than 1/2 of a family pizza?",
      options: [
        "Because the whole sizes are different",
        "Because denominators changed",
        "Because 2 is odd",
        "Because fractions only work for pizza",
      ],
      correctAnswer: "Because the whole sizes are different",
      explanation: "Fractions always depend on the size of the reference whole.",
    },
    {
      id: "c6-mc-2",
      type: "multiple_choice",
      difficulty: "hard",
      question: "Arrange in descending order: 1/2, 1/5, 1/3",
      options: ["1/2, 1/3, 1/5", "1/5, 1/3, 1/2", "1/3, 1/2, 1/5", "1/2, 1/5, 1/3"],
      correctAnswer: "1/2, 1/3, 1/5",
      explanation: "Smaller denominator gives larger unit piece.",
    },
    {
      id: "c6-mc-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "Which fraction sits halfway between 0 and 1/2 on a number line?",
      options: ["1/4", "1/3", "3/4", "2/3"],
      correctAnswer: "1/4",
      explanation: "Half of 1/2 equals 1/4.",
    },
  ],
  homework: [
    "Fold a rectangular strip of paper into halves, fourths, and eighths to compare equivalent creases.",
    "List 3 fractions seen in daily life (clock quarters, measuring cups, sharing snacks).",
    "Solve 5 fraction comparison pairs using visual bars.",
  ],
  completionMessage: "Bravo! You mastered Class 6 Fractions with 3D visual intuition!",
  goodbyeMessage: "Keep exploring equivalent fractions and mixed numbers next!",
  estimatedMinutes: 10,
};

const LINES_AND_ANGLES_EN: Lesson = {
  title: "Lines, Rays, Angles and Protractor Measurement",
  welcomeMessage:
    "Welcome to Class 6 Mathematics! Today we will construct points, rays, and rotating angles step by step.",
  lessonHook:
    "When a door opens slightly versus halfway to a wall corner, what stays the same and what grows larger? The angle of turn!",
  learningObjective:
    "Distinguish point, line segment, ray, and line; classify acute, right, obtuse, and straight angles; and measure angles accurately in degrees.",
  difficulty: "Middle Stage • Interactive",
  classNumber: 6,
  subject: "Mathematics",
  bookName: "NCERT Ganita Prakash Class 6",
  chapter: "Lines and Angles",
  topic: "2.5 Comparing and Measuring Angles",
  introduction:
    "Every corner of a notebook, scissor blade, and clock hand forms an angle where two rays meet at a common vertex. Measuring that opening in degrees lets us classify and construct exact geometric figures.",
  introductionDetails: {
    title: "Two Rays Meeting at a Vertex Form an Angle",
    content:
      "The amount of turn between two rays sharing a vertex determines an angle's measure in degrees (°), independent of ray arm lengths.",
  },
  teachingSteps: [
    {
      title: "Point, Line Segment, Ray and Line",
      boardInstruction: "Draw a point O and two rays extending outward to form an angle.",
      boardContent: "Point = exact location\nRay = 1 fixed endpoint, extends endlessly\nAngle = 2 rays meeting at vertex O",
      teacherSpeech:
        "Look at this angle on the board: two rays start from the exact same vertex point O and open outward to create a measurable turn.",
      animation: "draw",
      duration: 8,
      question: "What do we call the common point where the two arms of an angle meet?",
      options: ["Vertex", "Parallel line", "Perimeter", "Diameter"],
      correctAnswer: "Vertex",
      celebration: "Spot on! The meeting point of the two rays is called the vertex.",
    },
    {
      title: "Right Angle (90°) — The Square Corner",
      boardInstruction: "Rotate the ray to 90° and mark the perpendicular right-angle corner.",
      boardContent: "Right Angle = 90°\nQuarter turn of a full 360° circle",
      teacherSpeech:
        "Look at this 90 degree right angle! Just like the square corner of a textbook page, a quarter turn creates an exact 90 degree perpendicular corner.",
      animation: "highlight",
      duration: 8,
      question: "How many degrees make one exact Right Angle?",
      options: ["90°", "45°", "180°", "360°"],
      correctAnswer: "90°",
      celebration: "Exactly right! A quarter turn equals 90 degrees.",
    },
    {
      title: "Acute Angles (< 90°)",
      boardInstruction: "Show a 55° angle opening narrower than a 90° right angle.",
      boardContent: "Acute Angle: 0° < θ < 90°\nExample: 55° is sharper than a right corner",
      teacherSpeech:
        "Notice how a 55 degree angle is narrower than a right angle. Any angle greater than 0 degrees and strictly less than 90 degrees is called an acute angle.",
      animation: "draw",
      duration: 8,
      question: "Which of these measurements is an Acute Angle?",
      options: ["55°", "90°", "125°", "180°"],
      correctAnswer: "55°",
      celebration: "Great! 55° is strictly less than 90°, so it is acute.",
    },
    {
      title: "Obtuse Angles (91° to 179°)",
      boardInstruction: "Rotate ray past 90° to 125° to demonstrate an obtuse opening.",
      boardContent: "Obtuse Angle: 90° < θ < 180°\nExample: 125° is wider than a right corner",
      teacherSpeech:
        "Now rotate past 90 degrees to 125 degrees. When an angle opens wider than a right angle but stays less than a straight line, we call it an obtuse angle.",
      animation: "highlight",
      duration: 8,
      question: "A 125° angle is classified as:",
      options: ["Obtuse angle", "Acute angle", "Right angle", "Straight angle"],
      correctAnswer: "Obtuse angle",
      celebration: "Well done! 125° lies between 90° and 180°.",
    },
    {
      title: "Straight Angle (180°) & Supplementary Pairs",
      boardInstruction: "Align both rays in opposite directions to form a 180° straight angle.",
      boardContent: "Straight Angle = 180° = 2 × 90°\nSupplementary pair sum = 180°",
      teacherSpeech:
        "When the ray rotates half a full turn, both rays form a straight line measuring 180 degrees — equal to two right angles combined!",
      animation: "arrow",
      duration: 8,
      question: "If two angles form a straight line (180°) and one angle is 60°, what is the other?",
      options: ["120°", "30°", "90°", "60°"],
      correctAnswer: "120°",
      celebration: "Correct! 60° + 120° = 180° forms a straight angle.",
    },
    {
      title: "Avoiding the Ray-Length Trap",
      boardInstruction: "Highlight that extending ray arms does NOT change angle size.",
      boardContent: "Angle depends ONLY on amount of turn\nLonger arms ≠ Larger angle",
      teacherSpeech:
        "Remember carefully: drawing longer arms on a 45 degree angle never makes it bigger than 45 degrees! Only the opening turn between rays determines the angle.",
      animation: "highlight",
      duration: 8,
      question: "If you draw the two arms of a 40° angle twice as long, the angle becomes:",
      options: ["Still 40°", "80°", "20°", "90°"],
      correctAnswer: "Still 40°",
      celebration: "Mastery achieved! Arm length never changes an angle's measure.",
    },
  ],
  explanation: [
    {
      id: "c6-ang-exp-1",
      title: "Vertex and Arms of an Angle",
      explanation: "Two rays sharing one endpoint (vertex) enclose an angle measured in degrees.",
      teachingMode: "visual",
    },
    {
      id: "c6-ang-exp-2",
      title: "Acute, Right, Obtuse and Straight",
      explanation: "Angles classify cleanly against 90° (right) and 180° (straight) benchmarks.",
      teachingMode: "explain",
    },
    {
      id: "c6-ang-exp-3",
      title: "Independence of Arm Length",
      explanation: "Extending or shortening the drawn rays preserves the exact degree of rotation.",
      teachingMode: "analogy",
    },
  ],
  examples: [
    "Clock hands at 3:00 form an exact 90° right angle.",
    "Clock hands at 6:00 form a 180° straight angle.",
    "Slightly opened scissors blades form an acute angle like 35°.",
    "A reclined laptop lid opened past upright forms an obtuse angle like 120°.",
    "Corners of a rectangular door frame are 90° perpendicular angles.",
  ],
  detailedExamples: [
    {
      id: "c6-ang-ex-1",
      title: "Classifying Angles Around a Clock Face",
      question: "Classify the smaller angle formed by clock hands at 2:00, 3:00, and 4:00.",
      solutionSteps: [
        "Each hour mark spans 360° ÷ 12 = 30°.",
        "At 2:00: 2 × 30° = 60° (Acute); at 3:00: 90° (Right); at 4:00: 120° (Obtuse).",
      ],
      finalAnswer: "60° Acute, 90° Right, 120° Obtuse",
      explanation: "Benchmarking each angle against 90° immediately identifies its class.",
    },
    {
      id: "c6-ang-ex-2",
      title: "Finding a Supplementary Angle",
      question: "Two rays on a straight line split 180° into 115° and x. Find x.",
      solutionSteps: [
        "Angles on a straight line sum to 180°.",
        "Subtract: x = 180° − 115° = 65°.",
      ],
      finalAnswer: "65°",
      explanation: "115° and 65° are supplementary angles totaling one straight angle.",
    },
    {
      id: "c6-ang-ex-3",
      title: "Complementary Pair Inside a Right Angle",
      question: "A 90° right corner is divided into 35° and y. Find the remaining angle y.",
      solutionSteps: [
        "Complementary angles inside a right corner add up to 90°.",
        "Subtract: y = 90° − 35° = 55°.",
      ],
      finalAnswer: "55°",
      explanation: "35° and 55° combine to form one exact 90° right angle.",
    },
  ],
  commonMistakes: [
    {
      id: "c6-ang-cm-1",
      mistake: "Thinking an angle with longer drawn rays has a larger degree measure",
      whyItIsWrong: "Rays extend indefinitely; degree measure counts only the rotation between arms.",
      correctApproach: "Measure the opening arc at the vertex, ignoring drawn line length.",
    },
    {
      id: "c6-ang-cm-2",
      mistake: "Reading the wrong outer/inner protractor scale (e.g., reading 130° for a sharp 50° angle)",
      whyItIsWrong: "Protractors carry dual 0°–180° scales starting from both left and right baselines.",
      correctApproach: "First check whether the angle is narrower (< 90°) or wider (> 90°) than a right corner.",
    },
    {
      id: "c6-ang-cm-3",
      mistake: "Confusing a line segment (2 fixed endpoints) with a ray (1 fixed endpoint)",
      whyItIsWrong: "A line segment stops at both ends, while a ray extends infinitely in one direction.",
      correctApproach: "Check arrow tips: 0 arrows = line segment, 1 arrow = ray, 2 arrows = line.",
    },
  ],
  summary:
    "Angles measure the turn between two rays meeting at a vertex, classify as acute (< 90°), right (90°), obtuse (90°–180°), or straight (180°), and never depend on ray length.",
  keyPoints: [
    "An angle is formed by two rays sharing a common vertex.",
    "Right angle = 90°, Straight angle = 180°, Full turn = 360°.",
    "Acute angles are strictly less than 90°; obtuse angles lie between 90° and 180°.",
    "Drawing longer arms does not change the size of an angle.",
    "Always verify acute vs obtuse before reading a protractor scale.",
  ],
  keyTakeaways: [
    "Compare any angle against a 90° square corner first.",
    "Two right angles combine into one 180° straight angle.",
    "Degree measure depends solely on rotation, never on arm length.",
    "Use the interactive protractor slider to test acute, right, and obtuse turns.",
    "Distinguish line segments (2 endpoints), rays (1 endpoint), and lines (endless both ways).",
  ],
  quiz: [
    {
      question: "An angle measuring 90° is called a:",
      options: ["Right angle", "Acute angle", "Obtuse angle", "Reflex angle"],
      answer: "Right angle",
    },
    {
      question: "Which of these is an Obtuse angle?",
      options: ["135°", "45°", "90°", "180°"],
      answer: "135°",
    },
    {
      question: "How many right angles equal one straight angle (180°)?",
      options: ["2", "1", "3", "4"],
      answer: "2",
    },
    {
      question: "What happens to a 60° angle if you extend both rays by 5 cm?",
      options: ["It stays 60°", "It becomes 65°", "It doubles to 120°", "It becomes 90°"],
      answer: "It stays 60°",
    },
    {
      question: "The common endpoint of two rays forming an angle is called the:",
      options: ["Vertex", "Chord", "Radius", "Edge"],
      answer: "Vertex",
    },
  ],
  practice: [
    {
      id: "c6-ang-pr-1",
      type: "multiple_choice",
      difficulty: "easy",
      question: "Classify an angle of 35°:",
      options: ["Acute angle", "Right angle", "Obtuse angle", "Straight angle"],
      correctAnswer: "Acute angle",
      explanation: "35° is greater than 0° and less than 90°.",
    },
    {
      id: "c6-ang-pr-2",
      type: "multiple_choice",
      difficulty: "medium",
      question: "What is the supplement of a 70° angle on a straight line?",
      options: ["110°", "20°", "90°", "120°"],
      correctAnswer: "110°",
      explanation: "180° − 70° = 110°.",
    },
    {
      id: "c6-ang-pr-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "What is the smaller angle between clock hands at 4:00?",
      options: ["120°", "90°", "60°", "150°"],
      correctAnswer: "120°",
      explanation: "4 hour spaces × 30° per hour = 120° (obtuse).",
    },
  ],
  masteryCheck: [
    {
      id: "c6-ang-mc-1",
      type: "multiple_choice",
      difficulty: "medium",
      question: "A student measures an acute angle on a protractor and writes 140°. What mistake occurred?",
      options: [
        "Read the opposite scale instead of starting from 0° on the baseline ray",
        "Used too short a pencil",
        "Right angles equal 140°",
        "Acute angles are always over 100°",
      ],
      correctAnswer: "Read the opposite scale instead of starting from 0° on the baseline ray",
      explanation: "An acute angle must be < 90°, so 180° − 140° = 40° was the real reading.",
    },
    {
      id: "c6-ang-mc-2",
      type: "multiple_choice",
      difficulty: "hard",
      question: "How many degrees are in 3 right angles?",
      options: ["270°", "180°", "360°", "90°"],
      correctAnswer: "270°",
      explanation: "3 × 90° = 270°.",
    },
    {
      id: "c6-ang-mc-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "Two rays share a vertex and point in exact opposite directions. What angle do they form?",
      options: ["180° straight angle", "90° right angle", "45° acute angle", "360° full turn"],
      correctAnswer: "180° straight angle",
      explanation: "Opposite rays form a straight line measuring 180°.",
    },
  ],
  homework: [
    "Spot 2 acute, 2 right, and 2 obtuse angles in objects around your home.",
    "Use the interactive protractor lab to measure 45°, 90°, 120°, and 180°.",
    "Draw one line segment, one ray, and one 90° corner in your notebook and label the vertex.",
  ],
  completionMessage: "Well done! You mastered Lines, Rays, and Angles visually!",
  goodbyeMessage: "Next up, explore triangles and perpendicular constructions!",
  estimatedMinutes: 10,
};

const ELECTRICITY_EN: Lesson = {
  title: "Electric Current, Potential Difference & Ohm's Law",
  welcomeMessage:
    "Welcome to Class 10 Science Physics Lab! Let us turn on a live DC circuit and watch current flow step by step.",
  lessonHook:
    "When you flip a wall switch, why does the bulb light up almost instantly across wires that are meters long?",
  learningObjective:
    "Relate electric charge, current I = Q/t, potential difference V, and Ohm's law V = IR through animated circuit models.",
  difficulty: "Secondary • CBSE Board Level",
  classNumber: 10,
  subject: "Science",
  bookName: "NCERT Science Class 10",
  chapter: "Electricity",
  topic: "11.1 Electric Current and Circuit",
  introduction:
    "Electricity powers lights, motors, and smartphones using closed conducting loops. When a battery maintains electrical pressure (voltage) across a closed switch, free electrons drift steadily and heat the tungsten filament inside a bulb.",
  introductionDetails: {
    title: "Closed Loop Required for Steady Current",
    content:
      "Electric current I is the rate of flow of electric charge Q per unit time t (1 Ampere = 1 Coulomb / 1 Second).",
  },
  teachingSteps: [
    {
      title: "Parts of a Closed DC Circuit",
      boardInstruction: "Draw battery, switch, glowing bulb, and ammeter in series circuit.",
      boardContent: "Battery (V) -> Closed Switch -> Bulb (R) -> Ammeter (A)",
      teacherSpeech:
        "Look at our laboratory bench circuit on the board: watch the knife switch swing shut so charges gain a continuous path from the cell.",
      animation: "draw",
      duration: 8,
      question: "What happens when the circuit switch opens?",
      options: [
        "Current stops immediately across the loop",
        "Bulb glows twice as bright",
        "Battery voltage doubles",
        "Resistance becomes zero",
      ],
      correctAnswer: "Current stops immediately across the loop",
      celebration: "Exact! Current flows only along an unbroken closed path.",
    },
    {
      title: "Defining Electric Current (I = Q / t)",
      boardInstruction: "Draw circuit diagram and calculate I = 12 C / 6 s = 2 A.",
      boardContent: "I = Q / t\nIf Q = 12 C and t = 6 s -> I = 2 A",
      teacherSpeech:
        "Notice the blue current beads flowing past the ammeter. Step 1: divide total charge in coulombs by time in seconds to measure current in Amperes.",
      animation: "highlight",
      duration: 9,
      question: "What is the SI unit of electric current?",
      options: ["Ampere (A)", "Volt (V)", "Ohm (Omega)", "Coulomb (C)"],
      correctAnswer: "Ampere (A)",
      celebration: "Spot on! 1 Ampere means 1 Coulomb flows every second.",
    },
    {
      title: "Potential Difference & Battery Push",
      boardInstruction: "Connect 6V battery and label work W = V × Q across circuit.",
      boardContent: "V = W / Q (Volt = Joule / Coulomb)\n6V pushes 6 J per Coulomb",
      teacherSpeech:
        "Why do charges keep moving? Because chemical reactions inside the battery build a potential difference V measured in Volts.",
      animation: "arrow",
      duration: 8,
      question: "Which instrument measures potential difference across a resistor?",
      options: [
        "Voltmeter connected in parallel",
        "Ammeter connected in series",
        "Galvanometer disconnected",
        "Barometer in vacuum",
      ],
      correctAnswer: "Voltmeter connected in parallel",
      celebration: "Yes! Potential difference is always measured across two terminals in parallel.",
    },
    {
      title: "Ohm's Law: V = I × R",
      boardInstruction: "Draw circuit with resistor R = 4 Ohm and 6V cell showing I = 1.5 A.",
      boardContent: "Ohm's Law: V = I × R\nI = V / R = 6 V / 4 Ohm = 1.5 A",
      teacherSpeech:
        "Observe the ammeter needle deflecting cleanly! Doubling circuit resistance halves the current when battery voltage stays constant.",
      animation: "highlight",
      duration: 9,
      question: "Using V = I × R, what is the current when V = 12 V and R = 4 Ohm?",
      options: ["3 A", "48 A", "0.33 A", "8 A"],
      correctAnswer: "3 A",
      celebration: "Great calculation! 12 V divided by 4 Ohm yields 3 A.",
    },
    {
      title: "Direction of Electrons vs Conventional Current",
      boardInstruction: "Show electron flow from - to + vs conventional current + to -.",
      boardContent: "Electrons (e-): (-) -> (+)\nConventional I: (+) -> (-)",
      teacherSpeech:
        "Remember carefully for board exams: negatively charged electrons drift from negative to positive, opposite to conventional current arrows!",
      animation: "circle",
      duration: 8,
      question: "By convention, electric current direction is taken from:",
      options: [
        "Positive terminal to negative terminal",
        "Negative terminal to positive terminal",
        "Earth to sky only",
        "Bulb filament outward equally",
      ],
      correctAnswer: "Positive terminal to negative terminal",
      celebration: "Correct! Conventional current traces + to -, opposite to electrons.",
    },
    {
      title: "Heating in a Tungsten Filament Bulb",
      boardInstruction: "Write heating rule H = I^2 R t explaining filament glow.",
      boardContent: "Power P = V × I = I^2 R\nHigh resistance + collisions -> bright light",
      teacherSpeech:
        "Look closely at the bulb filament glowing warm gold: moving electrons collide with tungsten ions, converting electrical energy into heat and light!",
      animation: "highlight",
      duration: 8,
      question: "Why does the bulb filament glow brightly while copper wires stay cool?",
      options: [
        "Filament has much higher resistance than thick copper wire",
        "Copper carries zero current",
        "Bulb filament has zero voltage",
        "Electrons stop inside copper",
      ],
      correctAnswer: "Filament has much higher resistance than thick copper wire",
      celebration: "Board-exam ready! High resistance concentrates Joule heating in the filament.",
    },
  ],
  explanation: [
    {
      id: "c10-exp-1",
      title: "Electric Current (I = Q/t)",
      explanation: "Steady current equals rate of charge flow; 1 A = 1 C/s.",
      teachingMode: "step_by_step",
    },
    {
      id: "c10-exp-2",
      title: "Potential Difference & Voltage",
      explanation: "Work done moving unit positive charge between two points is voltage V = W/Q.",
      teachingMode: "analogy",
    },
    {
      id: "c10-exp-3",
      title: "Ohm's Law & Resistance",
      explanation: "At constant temperature, V is directly proportional to I (V = IR).",
      teachingMode: "visual",
    },
  ],
  examples: [
    "A 0.5 A filament lamp running for 600 s passes Q = 0.5 × 600 = 300 C.",
    "A 6 V battery across a 4 Ohm resistor drives 1.5 A measured on a series ammeter.",
    "Doubling wire length doubles electrical resistance R.",
    "Two 6 Ohm resistors in series give total resistance 12 Ohm.",
    "Household parallel wiring keeps every appliance at full 220 V supply.",
  ],
  detailedExamples: [
    {
      id: "c10-ex-1",
      title: "Calculating Charge Flow from Current",
      question: "A current of 0.5 A flows through an electric bulb filament for 10 minutes. Find electric charge Q.",
      solutionSteps: [
        "Convert time to SI units: t = 10 × 60 = 600 s.",
        "Apply Q = I × t = 0.5 × 600 = 300 C.",
      ],
      finalAnswer: "300 Coulombs (C)",
      explanation: "Always convert minutes into seconds before using Q = I × t.",
    },
    {
      id: "c10-ex-2",
      title: "Resistance from Voltage & Current",
      question: "An electric heater draws 4 A from a 220 V line. Find its coil resistance.",
      solutionSteps: [
        "Apply Ohm's Law R = V / I.",
        "Substitute R = 220 / 4 = 55 Ohm.",
      ],
      finalAnswer: "55 Ohm",
      explanation: "Direct Ohm's law ratio determines coil resistance.",
    },
    {
      id: "c10-ex-3",
      title: "Work Done Across Potential Difference",
      question: "How much work moves 2 C of charge across two points at potential difference 12 V?",
      solutionSteps: [
        "Use definition V = W / Q -> W = V × Q.",
        "Calculate W = 12 × 2 = 24 J.",
      ],
      finalAnswer: "24 Joules (J)",
      explanation: "Each Coulomb receives 12 Joules across a 12 V drop.",
    },
  ],
  commonMistakes: [
    {
      id: "c10-cm-1",
      mistake: "Plugging minutes instead of seconds into Q = I × t",
      whyItIsWrong: "1 Ampere equals 1 Coulomb per SECOND, not per minute.",
      correctApproach: "Convert time strictly into seconds first.",
    },
    {
      id: "c10-cm-2",
      mistake: "Connecting an ammeter in parallel or voltmeter in series",
      whyItIsWrong: "Low-resistance ammeters short-circuit in parallel; high-resistance voltmeters block current in series.",
      correctApproach: "Ammeter goes in SERIES; Voltmeter goes in PARALLEL.",
    },
    {
      id: "c10-cm-3",
      mistake: "Assuming resistance R depends on voltage V or current I",
      whyItIsWrong: "For an ohmic conductor at fixed temperature, R = V/I stays constant.",
      correctApproach: "Resistance depends on length, area, material resistivity, and temperature.",
    },
  ],
  summary:
    "Closed circuits convert battery potential V into charge flow I = Q/t governed by Ohm's law V = IR, tracked by series ammeters and parallel voltmeters.",
  keyPoints: [
    "I = Q / t (1 Ampere = 1 C / s).",
    "V = W / Q (1 Volt = 1 J / C).",
    "Ohm's Law: V = I × R at constant temperature.",
    "Electrons drift - to + while conventional current flows + to -.",
    "Ammeter connects in series; voltmeter connects in parallel.",
  ],
  keyTakeaways: [
    "Always convert time to seconds before computing Q = I × t.",
    "Check circuit switch closure before expecting steady current.",
    "Lower resistance draws more current at fixed voltage.",
    "Tungsten bulb glow illustrates Joule heating H = I^2 R t.",
    "Ohm's law applies cleanly to metallic conductors at steady temperature.",
  ],
  quiz: [
    {
      question: "1 Coulomb of charge equals the charge on approximately how many electrons?",
      options: ["6 × 10^18", "1.6 × 10^-19", "9 × 10^9", "3 × 10^8"],
      answer: "6 × 10^18",
    },
    {
      question: "How must an ammeter always be connected in a circuit?",
      options: ["In series", "In parallel", "Across open air", "Only across battery"],
      answer: "In series",
    },
    {
      question: "If voltage doubles across a constant resistor, current will:",
      options: ["Double", "Halve", "Stay zero", "Quadruple"],
      answer: "Double",
    },
    {
      question: "SI unit of electrical resistance is:",
      options: ["Ohm", "Watt", "Joule", "Volt"],
      answer: "Ohm",
    },
    {
      question: "How much current flows if 10 C passes a cross-section in 2 s?",
      options: ["5 A", "20 A", "8 A", "0.2 A"],
      answer: "5 A",
    },
  ],
  practice: [
    {
      id: "c10-pr-1",
      type: "multiple_choice",
      difficulty: "easy",
      question: "Find current when 30 C passes in 15 s:",
      options: ["2 A", "45 A", "0.5 A", "15 A"],
      correctAnswer: "2 A",
      explanation: "I = Q / t = 30 / 15 = 2 A.",
    },
    {
      id: "c10-pr-2",
      type: "multiple_choice",
      difficulty: "medium",
      question: "What resistance allows 0.5 A at 12 V supply?",
      options: ["24 Ohm", "6 Ohm", "12.5 Ohm", "0.04 Ohm"],
      correctAnswer: "24 Ohm",
      explanation: "R = V / I = 12 / 0.5 = 24 Ohm.",
    },
    {
      id: "c10-pr-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "If a wire is stretched to double its length keeping volume fixed, resistance:",
      options: ["Becomes 4 times", "Doubles", "Halves", "Stays equal"],
      correctAnswer: "Becomes 4 times",
      explanation: "R proportional to L/A; L -> 2L and A -> A/2 multiplies R by 4.",
    },
  ],
  masteryCheck: [
    {
      id: "c10-mc-1",
      type: "multiple_choice",
      difficulty: "medium",
      question: "What does a steep straight V-vs-I graph indicate?",
      options: [
        "Higher ohmic resistance (slope = R)",
        "Non-ohmic capacitor",
        "Zero battery voltage",
        "Broken open switch",
      ],
      correctAnswer: "Higher ohmic resistance (slope = R)",
      explanation: "Slope dV/dI directly equals electrical resistance R.",
    },
    {
      id: "c10-mc-2",
      type: "multiple_choice",
      difficulty: "hard",
      question: "When switch closes in a DC circuit with 12V & two 6 Ohm series resistors, total current is:",
      options: ["1 A", "2 A", "4 A", "0.5 A"],
      correctAnswer: "1 A",
      explanation: "R_total = 6 + 6 = 12 Ohm -> I = 12/12 = 1 A.",
    },
    {
      id: "c10-mc-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "Why does electrical heating increase fourfold if current doubles?",
      options: [
        "Because heat H = I^2 R t scales with I squared",
        "Because voltage disappears",
        "Because charge becomes positive",
        "Because switch slows electrons",
      ],
      correctAnswer: "Because heat H = I^2 R t scales with I squared",
      explanation: "(2I)^2 = 4 I^2.",
    },
  ],
  homework: [
    "Draw a neat labeled circuit diagram with cell, plug key, resistor, ammeter, and parallel voltmeter.",
    "Solve 3 NCERT Ohm's law numericals converting milliamperes to Amperes.",
    "Compare why household circuits use parallel connections instead of series.",
  ],
  completionMessage: "Outstanding work mastering Class 10 Electricity & Ohm's Law!",
  goodbyeMessage: "Next lab: Series & Parallel Resistor Networks!",
  estimatedMinutes: 12,
};

const ELECTROSTATICS_EN: Lesson = {
  title: "Coulomb's Law, Electric Field & Dipole Flux",
  welcomeMessage:
    "Welcome to Class 12 Physics! Let us explore electrostatic fields between point charges with 3D field visualization.",
  lessonHook:
    "How does one charge feel a force from another across completely empty space without touching it?",
  learningObjective:
    "Apply Coulomb's inverse-square law in scalar and vector forms and visualize electric field lines and force scaling.",
  difficulty: "Senior Secondary • CBSE Board Rigor",
  classNumber: 12,
  subject: "Physics",
  bookName: "NCERT Physics Class 12 Part I",
  chapter: "Electric Charges and Fields",
  topic: "Coulomb's Law & Electric Field",
  introduction:
    "Every electric charge shapes the space around it with an electric field E. When a second point charge enters that field, Coulomb's inverse-square law predicts the exact magnitude and direction of the interaction.",
  introductionDetails: {
    title: "Field Mediated Electrostatic Interaction",
    content:
      "Force F = (1 / 4 pi epsilon0) × |q1 q2| / r^2 acts strictly along the line joining stationary point charges.",
  },
  teachingSteps: [
    {
      title: "Nature of Point Charge Interaction",
      boardInstruction: "Draw point charges +q1 and -q2 separated by distance r.",
      boardContent: "Like charges repel • Unlike charges attract\nF acts along joining line r",
      teacherSpeech:
        "Look at the dipole scene beside our board: notice how positive and negative charges bend invisible field lines smoothly from +q1 to -q2.",
      animation: "draw",
      duration: 9,
      question: "Along which direction does Coulomb's electrostatic force act?",
      options: [
        "Along the straight line joining the two point charges",
        "Perpendicular to the separating line",
        "Tangential to circular orbit",
        "Strictly vertically downward",
      ],
      correctAnswer: "Along the straight line joining the two point charges",
      celebration: "Exact! Electrostatic force is strictly a central force.",
    },
    {
      title: "Inverse-Square Law (F ∝ 1/r²)",
      boardInstruction: "Write F = k |q1 q2| / r^2 with yellow force vectors.",
      boardContent: "F = k |q1 q2| / r^2\nk = 9 × 10^9 N m^2 C^-2 (in vacuum)",
      teacherSpeech:
        "Step 1: watch those yellow force arrows shrink sharply whenever separation r grows. Doubling distance cuts force to one-fourth!",
      animation: "highlight",
      duration: 9,
      question: "If separation between two fixed charges triples, force becomes:",
      options: ["F / 9", "F / 3", "3 F", "9 F"],
      correctAnswer: "F / 9",
      celebration: "Spot on! Inverse square means (1/3)^2 = 1/9.",
    },
    {
      title: "Permittivity & Medium Effect",
      boardInstruction: "Compare F_air vs F_medium = F_air / K using epsilon = K epsilon0.",
      boardContent: "F_medium = F_vacuum / K\nWater (K ≈ 80) greatly weakens force",
      teacherSpeech:
        "Notice what happens when charges sit in water instead of air: polarized water molecules partially screen the field by dielectric constant K.",
      animation: "circle",
      duration: 8,
      question: "Inserting a dielectric slab (K = 5) between two fixed charges changes force to:",
      options: ["F / 5", "5 F", "F / 25", "Unchanged"],
      correctAnswer: "F / 5",
      celebration: "Yes! Relative permittivity reduces pair force by factor K.",
    },
    {
      title: "Vector Form & Newton's Third Law",
      boardInstruction: "Draw F12 = -F21 along unit vector r12_hat.",
      boardContent: "F_21 = (k q1 q2 / r^2) r_hat_12\nF_12 = -F_21",
      teacherSpeech:
        "Notice how even unequal charges like +1 uC and +10 uC push on each other with equal magnitude and opposite directions!",
      animation: "arrow",
      duration: 8,
      question: "A 1 uC and 5 uC charge sit 1 m apart. Ratio of forces on 1 uC vs 5 uC is:",
      options: ["1 : 1", "1 : 5", "5 : 1", "1 : 25"],
      correctAnswer: "1 : 1",
      celebration: "Classic board question mastered! Action-reaction magnitudes always match.",
    },
    {
      title: "Electric Field & Dipole Field Lines",
      boardInstruction: "Trace positive test charge probe along E = F / q0 from +q1 to -q2.",
      boardContent: "E = lim (q0->0) F / q0\nField lines start on +, end on -, never cross",
      teacherSpeech:
        "Look closely at the test charge bead moving along those curved field arcs: tangent at every point reveals exact electric field direction E.",
      animation: "highlight",
      duration: 9,
      question: "Why can two electric field lines never intersect each other?",
      options: [
        "At an intersection E would point in two directions simultaneously",
        "Because charges vanish at intersections",
        "Because fields carry zero direction",
        "Because permittivity becomes infinite",
      ],
      correctAnswer: "At an intersection E would point in two directions simultaneously",
      celebration: "Clear conceptual proof — electric field at a point has a unique direction!",
    },
    {
      title: "Superposition Principle & Limitations",
      boardInstruction: "Sum F_net = F_12 + F_13 + ... vectorially.",
      boardContent: "F_net = Sigma F_i (vector sum)\nValid for stationary point charges",
      teacherSpeech:
        "Remember this crucial CBSE point: Coulomb's law assumes stationary point charges, and multiple forces always add vectorially via superposition!",
      animation: "highlight",
      duration: 8,
      question: "Adding a third charge q3 near q1 and q2 changes the individual pair force F12 by:",
      options: [
        "Zero — F12 remains unchanged while net force on q1 updates",
        "Halving F12",
        "Reversing F12",
        "Cancelling k",
      ],
      correctAnswer: "Zero — F12 remains unchanged while net force on q1 updates",
      celebration: "Mastery unlocked! Ready for Senior Secondary board problems.",
    },
  ],
  explanation: [
    {
      id: "c12-exp-1",
      title: "Coulomb's Law in Vacuum & Media",
      explanation: "F = k|q1q2|/(K r^2) incorporates medium screening through dielectric constant K.",
      teachingMode: "step_by_step",
    },
    {
      id: "c12-exp-2",
      title: "Vector Form & Central Action-Reaction",
      explanation: "Force aligns along the displacement vector and strictly satisfies F12 = -F21.",
      teachingMode: "visual",
    },
    {
      id: "c12-exp-3",
      title: "Electric Field Visualization",
      explanation: "Electric field lines originate cleanly at positive charge and terminate on negative charge with density proportional to |E|.",
      teachingMode: "explain",
    },
  ],
  examples: [
    "Two 1 uC charges separated by 1 m in vacuum repel with 9 × 10^-3 N.",
    "Immersion in distilled water (K ≈ 80) reduces the force by 80 times.",
    "Force between +2 uC and +6 uC exerts identical magnitude on both particles.",
    "Null point between +q and +4q lies at L/3 from smaller charge +q.",
    "Tangent at any point on an electric field curve gives net field vector E.",
  ],
  detailedExamples: [
    {
      id: "c12-ex-1",
      title: "Electrostatic Force Between Microcoulomb Charges",
      question: "Find the force between +2 uC and -3 uC placed 30 cm apart in air.",
      solutionSteps: [
        "Convert to SI: q1 = 2×10^-6 C, q2 = 3×10^-6 C, r = 0.30 m.",
        "Compute F = 9×10^9 × (6×10^-12) / 0.09 = 0.6 N (attractive).",
      ],
      finalAnswer: "0.6 N attractive",
      explanation: "Microcoulombs and centimeters must always convert to SI first.",
    },
    {
      id: "c12-ex-2",
      title: "Equilibrium Null Point Between Like Charges",
      question: "Where between +q and +4q separated by distance L is net force zero on a test charge?",
      solutionSteps: [
        "Let x be distance from +q: k q q0 / x^2 = k (4q) q0 / (L - x)^2.",
        "Take positive root: 1/x = 2/(L - x) -> L - x = 2x -> x = L/3 from +q.",
      ],
      finalAnswer: "x = L/3 from +q",
      explanation: "Equilibrium lies closer to the smaller magnitude charge.",
    },
    {
      id: "c12-ex-3",
      title: "Dipole Field Magnitude Ratio",
      question: "At equal large distance r >> a, compare axial field E_axial vs equatorial E_eq of an electric dipole.",
      solutionSteps: [
        "Recall E_axial ≈ 2 k p / r^3 along dipole moment p.",
        "Recall E_eq ≈ k p / r^3 opposite to p, giving ratio 2 : 1.",
      ],
      finalAnswer: "E_axial : E_eq = 2 : 1",
      explanation: "Both fall as 1/r^3 in the far-field dipole limit.",
    },
  ],
  commonMistakes: [
    {
      id: "c12-cm-1",
      mistake: "Forgetting to square r or leaving r in centimeters",
      whyItIsWrong: "1 cm = 10^-2 m creates a 10^-4 factor when squared.",
      correctApproach: "Convert cm -> m and uC -> C before multiplying.",
    },
    {
      id: "c12-cm-2",
      mistake: "Thinking the larger charge experiences stronger force",
      whyItIsWrong: "Force depends on product |q1 q2| symmetrically.",
      correctApproach: "Magnitudes F12 and F21 are always equal; acceleration differs if masses differ.",
    },
    {
      id: "c12-cm-3",
      mistake: "Treating electric field lines as closed loops like magnetic fields",
      whyItIsWrong: "Electrostatic fields are conservative and start/end strictly on charges.",
      correctApproach: "Remember electrostatic E lines never form closed loops.",
    },
  ],
  summary:
    "Coulomb's inverse-square law, dielectric permittivity, vector superposition, and non-crossing electric field lines form the foundation of Class 12 electrostatics.",
  keyPoints: [
    "F = (1 / 4 pi epsilon0 K) |q1 q2| / r^2.",
    "SI unit of epsilon0 is C^2 N^-1 m^-2.",
    "Action-reaction symmetry ensures F12 = -F21 always.",
    "Superposition adds individual force vectors without altering pairs.",
    "Electrostatic field lines start on + and terminate on - without crossing.",
  ],
  keyTakeaways: [
    "Always convert r to meters and charges to Coulombs.",
    "Remember inverse-square scaling immediately cuts force 4x on doubling r.",
    "Dielectric medium weakens electrostatic force by factor K.",
    "Null point between like charges always sits nearer the smaller charge.",
    "Check vector symmetry before computing components.",
  ],
  quiz: [
    {
      question: "Value of Coulomb constant k in vacuum is approximately:",
      options: ["9 × 10^9 N m^2 C^-2", "8.85 × 10^-12", "6.67 × 10^-11", "1.6 × 10^-19"],
      answer: "9 × 10^9 N m^2 C^-2",
    },
    {
      question: "When distance halves, electrostatic force:",
      options: ["Becomes 4 times", "Becomes 2 times", "Halves", "Becomes 1/4"],
      answer: "Becomes 4 times",
    },
    {
      question: "Dielectric constant of a pure metal conductor is:",
      options: ["Infinity", "Zero", "One", "Minus one"],
      answer: "Infinity",
    },
    {
      question: "Electrostatic field lines inside a charged spherical shell cavity are:",
      options: ["Zero everywhere inside", "Infinite at center", "Circular loops", "Always downward"],
      answer: "Zero everywhere inside",
    },
    {
      question: "Ratio of forces exerted by +2 uC on +8 uC and vice versa is:",
      options: ["1 : 1", "1 : 4", "4 : 1", "1 : 16"],
      answer: "1 : 1",
    },
  ],
  practice: [
    {
      id: "c12-pr-1",
      type: "multiple_choice",
      difficulty: "easy",
      question: "SI unit of electric field E is:",
      options: ["N/C or V/m", "N m^2/C^2", "Joule", "Coulomb"],
      correctAnswer: "N/C or V/m",
      explanation: "E = F/q gives Newton per Coulomb.",
    },
    {
      id: "c12-pr-2",
      type: "multiple_choice",
      difficulty: "medium",
      question: "Two equal charges feel force F in vacuum. In oil (K=2) at same distance, force is:",
      options: ["F / 2", "2 F", "F / 4", "F"],
      correctAnswer: "F / 2",
      explanation: "F_med = F_vacuum / K.",
    },
    {
      id: "c12-pr-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "At distance d between +q and +9q, equilibrium sits from +q at:",
      options: ["d / 4", "d / 3", "d / 2", "3d / 4"],
      correctAnswer: "d / 4",
      explanation: "1/x = 3/(d - x) -> d = 4x.",
    },
  ],
  masteryCheck: [
    {
      id: "c12-mc-1",
      type: "multiple_choice",
      difficulty: "medium",
      question: "Why must test charge q0 tend to zero in defining electric field E?",
      options: [
        "So q0 does not disturb source charge distribution",
        "To maximize q0 mass",
        "To make permittivity zero",
        "To turn field into magnetic flux",
      ],
      correctAnswer: "So q0 does not disturb source charge distribution",
      explanation: "A vanishing test charge probes without distorting source charges.",
    },
    {
      id: "c12-mc-2",
      type: "multiple_choice",
      difficulty: "hard",
      question: "Which property differentiates electrostatic field lines from magnetic field lines?",
      options: [
        "Electrostatic lines do not form closed loops",
        "Electrostatic lines always cross",
        "Magnetic lines end cleanly at charges",
        "Neither carries direction",
      ],
      correctAnswer: "Electrostatic lines do not form closed loops",
      explanation: "Electrostatic fields are conservative.",
    },
    {
      id: "c12-mc-3",
      type: "multiple_choice",
      difficulty: "hard",
      question: "Work done carrying a test charge around any closed path in a static electric field is:",
      options: ["Zero", "k q / r", "Infinite", "Always positive"],
      correctAnswer: "Zero",
      explanation: "Conservative vector fields have zero closed-loop line integral.",
    },
  ],
  homework: [
    "Derive vector Coulomb force equations for like and unlike point charge pairs.",
    "Sketch field lines cleanly for a dipole (+q, -q) and two equal positive charges (+q, +q).",
    "Solve 3 NCERT equilibrium null-point numericals converting microcoulombs to SI units.",
  ],
  completionMessage: "Excellent work mastering Class 12 Electrostatics & Electric Fields!",
  goodbyeMessage: "Next topic: Gauss's Law & Symmetric Charge Flux!",
  estimatedMinutes: 14,
};

function makeLocalizedOverlay(
  base: Lesson,
  title: string,
  intro: string,
  steps: string[],
  welcomeMessage?: string
): Lesson {
  return {
    ...base,
    title,
    welcomeMessage: welcomeMessage ?? base.welcomeMessage,
    introduction: intro,
    teachingSteps: base.teachingSteps.map((st, idx) => ({
      ...st,
      teacherSpeech: steps[idx] ?? st.teacherSpeech,
    })),
  };
}

export function getShowcaseLessonForLanguage(
  sample: ShowcaseSampleMeta,
  language: LessonLanguage
): Lesson {
  if (language === "Hindi") return sample.hindiLesson;
  if (language === "Hinglish") return sample.hinglishLesson;
  return sample.lesson;
}

export const SHOWCASE_SAMPLE_LESSONS: Record<
  ShowcaseSampleMeta["id"],
  ShowcaseSampleMeta
> = {
  "class6-fractions": {
    id: "class6-fractions",
    classNumber: 6,
    subject: "Mathematics",
    chapter: "Fractions",
    topic: "7.1 Fractional Units and Equal Shares",
    routePath:
      "/boards/cbse/classes/6/subjects/mathematics/chapters/fractions?showcase=class6-fractions",
    tagline: "3D sliced pie visuals, numerator/denominator balance, and equivalent shares",
    lesson: FRACTIONS_EN,
    hindiLesson: makeLocalizedOverlay(
      FRACTIONS_EN,
      "भिन्न इकाइयाँ और समान भाग (3/4)",
      "जब हम रोटी या पिज़्ज़ा बराबर हिस्सों में बाँटते हैं, तो हर हिस्सा एक समान भिन्न इकाई कहलाता है।",
      [
        "बोर्ड पर हमारे 3D भिन्न चक्र को देखिए — हर टुकड़ा बिल्कुल बराबर आकार का होना ज़रूरी है।",
        "मेरे साथ गिनिए: चार बराबर हिस्सों में से तीन हिस्से ऊपर उठे हैं, यानी भिन्न 3/4 बना।",
        "ध्यान दें: जितने ज़्यादा बराबर हिस्से होंगे, हर 1/d टुकड़ा उतना ही छोटा होता जाएगा।",
        "देखिए 4 हिस्सों में से 2 लेने पर ठीक उतना ही आधा हिस्सा मिलता है जितना 1/2 में!",
        "यदि 4 में से 3 हिस्से खा लिए जाएँ तो 1/4 हिस्सा बचता है, जो मिलकर पूरा 1 बनाता है।",
        "परीक्षा के लिए याद रखें: हर समान रहे तो केवल अंश जोड़े जाते हैं — 1/4 + 2/4 = 3/4।",
      ]
    ),
    hinglishLesson: makeLocalizedOverlay(
      FRACTIONS_EN,
      "Fractional Units aur Equal Shares (3/4)",
      "Jab hum roti, chocolate ya pizza ko bilkul barabar hisson mein baantte hain, toh har equal share ek fractional unit ban jaata hai.",
      [
        "Board par humara 3D fraction pie dekho — har slice bilkul equal size ka hona zaroori hai taaki sharing completely fair rahe.",
        "Mere saath count karo: step 1, step 2 — total 4 equal parts mein se 3 shaded slices uthe hain, yaani yeh fraction 3/4 ban gaya.",
        "Dhyan do: jab zyada friends ek hi pizza share karte hain aur 6 equal parts bante hain, toh har 1/6 slice 1/2 se chhota ho jaata hai.",
        "Dekho 4 equal parts mein se 2 slices lena bilkul utna hi half cover karta hai jitna 2 mein se 1 slice — yaani 2/4 = 1/2!",
        "Agar 4 mein se 3 slices le liye jaayein, toh plate mein sirf 1/4 bachta hai, aur 3/4 + 1/4 milkar phir se 1 whole bana dete hain.",
        "Exam ke liye yaad rakhna: denominator same ho toh sirf numerators add karte hain — 1/4 + 2/4 = 3/4, kabhi denominators ko add mat karna!",
      ],
      "Class 6 Maths mein swagat hai! Aaj hum 3D slices ki madad se fractions aur equal parts ko aasaani se samjhenge."
    ),
  },
  "class6-lines-and-angles": {
    id: "class6-lines-and-angles",
    classNumber: 6,
    subject: "Mathematics",
    chapter: "Lines and Angles",
    topic: "2.5 Comparing and Measuring Angles",
    routePath:
      "/boards/cbse/classes/6/subjects/mathematics/chapters/lines-and-angles?showcase=class6-lines-and-angles",
    tagline: "Interactive rotating protractor, acute/right/obtuse classification & ray geometry",
    lesson: LINES_AND_ANGLES_EN,
    hindiLesson: makeLocalizedOverlay(
      LINES_AND_ANGLES_EN,
      "रेखाएँ, किरणें और कोणों का मापन",
      "जब दो किरणें एक ही शीर्ष बिंदु पर मिलती हैं, तो उनके बीच का घुमाव कोण बनाता है जिसे अंश (°) में मापा जाता है।",
      [
        "बोर्ड पर इस कोण को देखिए: दो किरणें एक ही शीर्ष O से निकलकर खुलती हैं।",
        "90° का समकोण एक पूरे वृत्त का ठीक एक-चौथाई घुमाव होता है।",
        "ध्यान दें: 90° से छोटे सभी कोण न्यून कोण (Acute Angle) कहलाते हैं।",
        "90° से बड़ा लेकिन 180° से छोटा कोण अधिक कोण (Obtuse Angle) कहलाता है।",
        "जब दोनों किरणें सीधी रेखा बनाती हैं तो 180° का ऋजु कोण बनता है।",
        "याद रखें: किरणों की लंबाई बढ़ाने से कोण का माप कभी नहीं बदलता!",
      ]
    ),
    hinglishLesson: makeLocalizedOverlay(
      LINES_AND_ANGLES_EN,
      "Lines, Rays aur Angles ka Measurement",
      "Jab do rays ek common vertex O par milti hain, toh unke beech ka turn ek angle banata hai jise hum degrees (°) mein measure karte hain.",
      [
        "Board par is angle ko dekho: do rays ek hi common vertex O se nikal kar khul rahi hain — yahi rotation angle banata hai.",
        "90° ka Right Angle ek full circle ka exact one-quarter turn hota hai, bilkul notebook ke perfect corner jaisa.",
        "Dhyan do: 0° se bada aur 90° se chhota har angle Acute Angle kehlata hai, kyunki iska opening right angle se kam hota hai.",
        "Jab opening 90° se zyada aur 180° se kam ho, toh woh Obtuse Angle ban jaata hai — jaise thoda zyada khula hua laptop.",
        "Jab dono rays bilkul opposite direction mein seedhi line bana lein, toh exact 180° ka Straight Angle banta hai.",
        "Yaad rakhna: rays ki length lambi ya chhoti karne se angle ka degree measure kabhi nahi badalta — sirf rays ke beech ka turn matter karta hai!",
      ],
      "Class 6 Geometry mein swagat hai! Aaj hum interactive protractor se acute, right, obtuse aur straight angles ko live samjhenge."
    ),
  },
  "class10-electricity": {
    id: "class10-electricity",
    classNumber: 10,
    subject: "Science",
    chapter: "Electricity",
    topic: "11.1 Electric Current and Circuit",
    routePath:
      "/boards/cbse/classes/10/subjects/science/chapters/electricity?showcase=class10-electricity",
    tagline: "Interactive lab circuit, switch & tungsten bulb glow, ammeter & Ohm's Law",
    lesson: ELECTRICITY_EN,
    hindiLesson: makeLocalizedOverlay(
      ELECTRICITY_EN,
      "विद्युत धारा, विभवांतर और ओम का नियम",
      "बंद विद्युत परिपथ में बैटरी विभवांतर बनाती है जिससे आवेश बहते हैं और बल्ब का फिलामेंट चमक उठता है।",
      [
        "लैब परिपथ को देखिए — जैसे ही स्विच बंद होता है, सेल से बल्ब तक बंद मार्ग बन जाता है।",
        "धारा I = Q / t होती है, यानी प्रति सेकंड प्रवाहित आवेश को एम्पीयर में मापा जाता है।",
        "बैटरी के अंदर रासायनिक ऊर्जा विभवांतर V बनाती है जो आवेशों को आगे धकेलती है।",
        "एम्मीटर की सुई देखिए! ओम के नियम V = IR के अनुसार प्रतिरोध बढ़ने पर धारा घटती है।",
        "ध्यान दें: इलेक्ट्रॉन ऋण से धन ध्रुव की ओर चलते हैं, जबकि पारंपरिक धारा धन से ऋण की ओर।",
        "टंगस्टन फिलामेंट का उच्च प्रतिरोध विद्युत ऊर्जा को प्रकाश और ऊष्मा में बदल देता है।",
      ]
    ),
    hinglishLesson: makeLocalizedOverlay(
      ELECTRICITY_EN,
      "Electric Current, Potential Difference aur Ohm's Law",
      "Closed electric circuit mein battery potential difference create karti hai jisse charge flow hota hai aur bulb ka tungsten filament glow karne lagta hai.",
      [
        "Board par humara laboratory bench circuit dekho — jaise hi switch close hota hai, battery se bulb aur ammeter tak closed conducting path ban jaata hai aur blue current beads flow hone lagte hain.",
        "Step 1: total charge Q (coulombs mein) ko time t (seconds mein) se divide karo — yahi electric current I = Q / t deta hai, jiska SI unit Ampere (A) hai.",
        "Battery ke andar chemical energy potential difference V banati hai, jo charges ko pure circuit loop mein push karti hai.",
        "Ammeter ki needle dekho! Ohm's Law V = I × R ke hisaab se voltage fixed rakhne par agar resistance R badhega toh current I kam ho jaayega.",
        "Dhyan do: negative electrons minus se plus terminal ki taraf chalte hain, jabki conventional current ki direction hamesha plus se minus maani jaati hai.",
        "Tungsten filament ka high resistance aur high melting point electrical energy ko bright light aur heat mein convert kar deta hai.",
      ],
      "Class 10 Science Electricity lab mein swagat hai! Aaj hum closed circuit, current flow aur Ohm's Law V = IR ko live experiment ke saath samjhenge."
    ),
  },
  "class12-electrostatics": {
    id: "class12-electrostatics",
    classNumber: 12,
    subject: "Physics",
    chapter: "Electric Charges and Fields",
    topic: "Coulomb's Law & Electric Field",
    routePath:
      "/boards/cbse/classes/12/subjects/physics/chapters/electric-charges-and-fields?showcase=class12-electrostatics",
    tagline: "3D shaded dipole charges, Bezier field flux lines, and inverse-square force probe",
    lesson: ELECTROSTATICS_EN,
    hindiLesson: makeLocalizedOverlay(
      ELECTROSTATICS_EN,
      "कूलॉम का नियम और विद्युत क्षेत्र रेखाएँ",
      "स्थिर बिंदु आवेशों के बीच लगने वाला बल दोनों आवेशों को मिलाने वाली रेखा के अनुदिश होता है और दूरी के वर्ग के व्युत्क्रमानुपाती होता है।",
      [
        "द्विध्रुव चित्र देखिए: विद्युत क्षेत्र रेखाएँ +q₁ से निकलकर -q₂ पर समाप्त होती हैं।",
        "पीले बल सदिशों को ध्यान से देखें — दूरी r दोगुनी करने पर बल एक-चौथाई रह जाता है।",
        "पानी जैसे परावैद्युत माध्यम में रखने पर स्थिरवैद्युत बल K गुना कम हो जाता है।",
        "आवेश अलग-अलग हों तब भी न्यूटन के तीसरे नियम से दोनों पर बराबर और विपरीत बल लगता है।",
        "किसी भी क्षेत्र रेखा पर स्पर्शरेखा उस बिंदु पर विद्युत क्षेत्र E की दिशा बताती है।",
        "याद रखें: कूलॉम का नियम स्थिर बिंदु आवेशों के लिए है और अनेक बल सदिश रूप से जुड़ते हैं।",
      ]
    ),
    hinglishLesson: makeLocalizedOverlay(
      ELECTROSTATICS_EN,
      "Coulomb's Law aur Electric Field Lines",
      "Do stationary point charges ke beech ka electrostatic force unhe join karne wali line ke along lagta hai aur distance r ke square ke inversely proportional (1/r²) hota hai.",
      [
        "Board par dipole visual dekho: electric field lines hamesha positive charge +q₁ se originate hoti hain aur negative charge -q₂ par smoothly terminate hoti hain.",
        "Yellow force vectors ko dhyan se dekho — jaise hi aap separation distance r ko double karte hain, Coulomb force F exact one-fourth (1/4) reh jaata hai.",
        "Agar charges ko vacuum ki jagah dielectric medium (jaise water) mein rakha jaaye, toh electrostatic force dielectric constant K ke factor se kam ho jaata hai.",
        "Chahe dono charges ka magnitude alag ho, Newton's Third Law ke mutaabik dono par hamesha equal magnitude aur opposite direction ka force lagta hai.",
        "Kisi bhi electric field line par drawn tangent us point par net electric field vector E ki exact direction batata hai, aur do field lines kabhi intersect nahi karti.",
        "Board exam ke liye yaad rakho: Coulomb's Law stationary point charges par lagta hai, aur multiple charges ke liye net force vector superposition se nikala jaata hai.",
      ],
      "Class 12 Physics Electrostatics mein swagat hai! Aaj hum Coulomb's inverse-square law aur 3D electric dipole field lines ko visually explore karenge."
    ),
  },
};

export function findShowcaseSampleForChapter(
  classNumber: number,
  chapterSlug: string
): ShowcaseSampleMeta | null {
  const slug = chapterSlug.toLowerCase();
  if (classNumber === 6 && slug.includes("fraction")) {
    return SHOWCASE_SAMPLE_LESSONS["class6-fractions"];
  }
  if (classNumber === 6 && (slug.includes("lines-and-angles") || slug.includes("angle"))) {
    return SHOWCASE_SAMPLE_LESSONS["class6-lines-and-angles"];
  }
  if (classNumber === 10 && slug.includes("electric")) {
    return SHOWCASE_SAMPLE_LESSONS["class10-electricity"];
  }
  if (classNumber === 12 && (slug.includes("electric-charges") || slug.includes("electrostatic"))) {
    return SHOWCASE_SAMPLE_LESSONS["class12-electrostatics"];
  }
  return null;
}
