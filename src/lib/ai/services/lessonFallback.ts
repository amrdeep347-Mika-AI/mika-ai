import { getClassroomCurriculumContext } from "@/lib/curriculum/curriculumLookup";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { Lesson, TeachingStep } from "../types";
import { repairAndValidateLesson } from "../validation/lessonQuality";

/**
 * Generates an accurate, interactive NCERT/CBSE-grounded lesson from verified
 * catalog metadata when live Gemini inference experiences temporary overload (503/timeout).
 * This fallback is returned directly without polluting the persistent Supabase cache.
 */
export function buildCurriculumFallbackLesson(params: {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  language?: LessonLanguage;
}): Lesson {
  const language: LessonLanguage = params.language ?? "English";
  const ctx = getClassroomCurriculumContext({
    classNumber: params.classNumber,
    subject: params.subject,
    chapter: params.chapter,
    topic: params.topic,
  });

  const isHindi = language === "Hindi";
  const isHinglish = language === "Hinglish";
  const terms = ctx.objectives.bilingualTerms.slice(0, 4);
  const keyConcepts =
    ctx.objectives.keyConcepts.length >= 2
      ? ctx.objectives.keyConcepts
      : [
          `Core principle of ${params.topic}`,
          `Applications in ${params.chapter}`,
          `Standard NCERT exam problem-solving method`,
        ];
  const definitions =
    ctx.objectives.definitions.length > 0
      ? ctx.objectives.definitions
      : [`${params.topic}: Key conceptual building block inside Class ${params.classNumber} ${params.subject} (${params.chapter}).`];
  const prereqs =
    ctx.objectives.prerequisites.length > 0
      ? ctx.objectives.prerequisites
      : [`Foundational ${params.subject} concepts from earlier chapters.`];

  const objectiveLine = isHindi ? ctx.objectives.objectiveHi : ctx.objectives.objectiveEn;
  const term1 = terms[0] ? `${terms[0].en} (${terms[0].hi})` : params.topic;
  const term2 = terms[1] ? `${terms[1].en} (${terms[1].hi})` : keyConcepts[0];

  const t = (en: string, hi: string, hinglish: string) =>
    isHindi ? hi : isHinglish ? hinglish : en;

  const teachingSteps: TeachingStep[] = [
    {
      title: t(
        `Why ${params.topic} Matters`,
        `${params.topic} का महत्व`,
        `${params.topic} Kyon Zaroori Hai`
      ),
      boardInstruction: t(
        `Introduce ${params.topic} within ${params.chapter} (Class ${params.classNumber} ${params.subject}).`,
        `${params.chapter} (कक्षा ${params.classNumber} ${params.subject}) में ${params.topic} का परिचय लिखें।`,
        `${params.chapter} mein ${params.topic} ka concept board par likhein.`
      ),
      boardContent: `Topic: ${params.topic}\nChapter: ${params.chapter}\nObjective: ${objectiveLine.slice(0, 96)}`,
      teacherSpeech: t(
        `Welcome to Class ${params.classNumber} ${params.subject}! Today we explore ${params.topic} from ${params.chapter}. ${ctx.objectives.objectiveEn}`,
        `कक्षा ${params.classNumber} ${params.subject} में स्वागत है! आज हम ${params.chapter} का विषय ${params.topic} समझेंगे। ${ctx.objectives.objectiveHi}`,
        `Class ${params.classNumber} ${params.subject} mein swagat hai! Aaj hum ${params.chapter} ka important topic ${params.topic} step by step samjhenge.`
      ),
      animation: "highlight",
      duration: 9,
      question: t(
        `Which chapter includes the topic "${params.topic}"?`,
        `"${params.topic}" किस अध्याय का भाग है?`,
        `"${params.topic}" kis chapter ka part hai?`
      ),
      options: [params.chapter, "Unrelated Unit", "Revision Only", "Optional Appendix"],
      correctAnswer: params.chapter,
      celebration: t(
        `Great start! Let us build each concept step by step.`,
        `बहुत बढ़िया शुरुआत! आइए हर अवधारणा क्रम से समझें।`,
        `Bahut badhiya start! Ab har concept step by step dekhte hain.`
      ),
    },
    {
      title: t(
        `Core Definition & Terminology`,
        `मुख्य परिभाषा और शब्दावली`,
        `Core Definition & Key Terms`
      ),
      boardInstruction: t(
        `Highlight core terminology: ${term1} and ${term2}.`,
        `मुख्य शब्दावली लिखें: ${term1} और ${term2}।`,
        `Board par main terms highlight karein: ${term1} aur ${term2}.`
      ),
      boardContent: `${definitions[0].slice(0, 110)}\nKey Terms: ${term1} • ${term2}`,
      teacherSpeech: t(
        `Look closely at the board notes. Before solving numericals, clearly grasp ${definitions[0]} Notice the key vocabulary: ${term1}.`,
        `बोर्ड पर ध्यान दें। प्रश्न हल करने से पहले ${definitions[0]} और प्रमुख शब्दावली ${term1} को स्पष्ट रूप से समझें।`,
        `Board notes dekhiye. Questions solve karne se pehle ${definitions[0]} aur key term ${term1} ko achhe se pakadna zaroori hai.`
      ),
      animation: "draw",
      duration: 9,
      question: t(
        `What should you master first before attempting problems on ${params.topic}?`,
        `${params.topic} के प्रश्न हल करने से पहले क्या समझना सबसे आवश्यक है?`,
        `${params.topic} ke numericals se pehle kya clear hona chahiye?`
      ),
      options: [
        "Core definitions, units, and physical/conceptual meaning",
        "Memorizing answers blindly without units",
        "Skipping prerequisites",
        "Guessing values randomly",
      ],
      correctAnswer: "Core definitions, units, and physical/conceptual meaning",
      celebration: t(
        "Exactly! Clear definitions make every derivation easy.",
        "बिल्कुल सही! स्पष्ट परिभाषा से हर प्रश्न आसान हो जाता है।",
        "Bilkul sahi! Clear definitions se har calculation aasaan hoti hai."
      ),
    },
    {
      title: t(
        `Conceptual Visual & Principle`,
        `अवधारणा चित्र और सिद्धांत`,
        `Visual Model & Key Principle`
      ),
      boardInstruction: t(
        `Draw the conceptual diagram and core principle for ${params.topic}.`,
        `${params.topic} का मुख्य आरेख और सिद्धांत बोर्ड पर दर्शाएँ।`,
        `${params.topic} ka visual model aur main rule draw karein.`
      ),
      boardContent: `Principle: ${keyConcepts[0]}\n${keyConcepts[1] ?? `Linked to ${prereqs[0]}`}`,
      teacherSpeech: t(
        `Notice how ${keyConcepts[0]} connects directly to what you already know: ${prereqs[0]}. Watch the visual model on the left while reading each note step on the right.`,
        `देखें कि ${keyConcepts[0]} किस प्रकार आपके पूर्व ज्ञान (${prereqs[0]}) से जुड़ता है। बाईं ओर के चित्र को दाईं ओर के चरणों से मिलाएँ।`,
        `Dekhiye kaise ${keyConcepts[0]} aapke previous concepts se judta hai. Left side ka visual aur right side ki equations saath-saath follow karein.`
      ),
      animation: "draw",
      duration: 10,
      question: t(
        `Which idea is a central focus of ${params.topic}?`,
        `${params.topic} का मुख्य बिंदु कौन-सा है?`,
        `${params.topic} ka main concept kya hai?`
      ),
      options: [
        keyConcepts[0],
        "Ignoring CBSE syllabus rules",
        "Unverified assumptions",
        "Random approximations",
      ],
      correctAnswer: keyConcepts[0],
      celebration: t(
        "Spot on! Connecting visuals with principles builds lasting mastery.",
        "बिल्कुल ठीक! चित्र और सिद्धांत को जोड़कर समझ स्थायी बनती है।",
        "Spot on! Visual aur concept ko link karna best method hai."
      ),
    },
    {
      title: t(
        `Exam Strategy & Common Trap`,
        `परीक्षा रणनीति और सामान्य त्रुटियाँ`,
        `Exam Strategy & Common Mistake`
      ),
      boardInstruction: t(
        `Compare standard NCERT formulation vs common mistakes in ${params.topic}.`,
        `${params.topic} में मानक NCERT विधि बनाम सामान्य त्रुटियाँ दर्शाएँ।`,
        `${params.topic} ki right approach aur common mistake contrast karein.`
      ),
      boardContent: `Focus: Verify units, signs & step notation\nCheck: Relate result back to ${ctx.bookName}`,
      teacherSpeech: t(
        `In CBSE exams for ${ctx.bookName}, students often lose marks by skipping sign conventions, SI units, or intermediate reasoning steps. Always write each step cleanly.`,
        `${ctx.bookName} की परीक्षाओं में छात्र अक्सर चिह्न, SI मात्रक या बीच के चरण छोड़ने पर अंक खो देते हैं। प्रत्येक चरण स्पष्ट लिखें।`,
        `CBSE board aur school exams mein students aksar sign convention ya units miss karte hain. Har step neat likhein aur final unit check karein.`
      ),
      animation: "highlight",
      duration: 9,
      question: t(
        `What helps avoid common exam mistakes in ${params.topic}?`,
        `${params.topic} में सामान्य त्रुटियों से बचने का सही तरीका क्या है?`,
        `${params.topic} mein marks bachane ka best way kya hai?`
      ),
      options: [
        "Checking units, sign conventions, and step-by-step reasoning",
        "Omitting intermediate steps",
        "Dropping SI units in answers",
        "Mixing up formulas",
      ],
      correctAnswer: "Checking units, sign conventions, and step-by-step reasoning",
      celebration: t(
        "Well done! Accuracy in steps and units secures full marks.",
        "शाबाश! सही चरण और मात्रक पूरे अंक दिलाते हैं।",
        "Shabaash! Sahi steps aur units se full marks milte hain."
      ),
    },
    {
      title: t(
        `Quick Summary & Synthesis`,
        `सारांश और मुख्य बिंदु`,
        `Summary & Readiness Check`
      ),
      boardInstruction: t(
        `Summarize key takeaways for ${params.topic}.`,
        `${params.topic} के मुख्य निष्कर्ष संक्षेप में लिखें।`,
        `${params.topic} ke key points summarize karein.`
      ),
      boardContent: `Key Summary: ${params.topic}\n${keyConcepts.slice(0, 2).join(" • ")}`,
      teacherSpeech: t(
        `Let us recap ${params.topic}: remember ${keyConcepts[0]}, keep your units consistent, and apply these steps in the Practice and Understanding Check next.`,
        `आइए दोहराएँ: ${params.topic} में ${keyConcepts[0]} को याद रखें, मात्रकों की जाँच करें, और अब अभ्यास प्रश्नों को हल करें।`,
        `Chaliye recap karte hain: ${params.topic} mein ${keyConcepts[0]} yaad rakhein aur ab Practice aur Quiz solve karein!`
      ),
      animation: "highlight",
      duration: 8,
      question: t(
        `You are ready for the check on ${params.topic}. What comes next?`,
        `${params.topic} दोहराने के बाद अगला चरण क्या है?`,
        `${params.topic} revise karne ke baad next step kya hai?`
      ),
      options: [
        "Apply concepts in Worked Examples, Practice & Quiz",
        "Stop checking units",
        "Ignore worked examples",
        "Skip chapter summary",
      ],
      correctAnswer: "Apply concepts in Worked Examples, Practice & Quiz",
      celebration: t(
        "Excellent! Let us test your mastery in the interactive check.",
        "उत्कृष्ट! आइए अब समझ परीक्षण से अपनी तैयारी जांचें।",
        "Excellent! Ab Understanding Check mein apni mastery test karte hain."
      ),
    },
    {
      title: t(
        `Connecting Concepts to ${params.chapter}`,
        `${params.chapter} से अवधारणा का संबंध`,
        `${params.topic} & Exam Connections`
      ),
      boardInstruction: t(
        `Connect ${params.topic} with real NCERT applications in ${params.chapter}.`,
        `${params.topic} को ${params.chapter} के अनुप्रयोगों से जोड़ें।`,
        `${params.topic} ke NCERT exam applications link karein.`
      ),
      boardContent: `${keyConcepts[1] ?? keyConcepts[0]}\nSyllabus Link: ${ctx.chapterTopics.slice(0, 2).join(" → ") || params.topic}`,
      teacherSpeech: t(
        `Finally, see how ${params.topic} links across ${params.chapter}: ${keyConcepts[1] ?? keyConcepts[0]}. Keep practising with the interactive labs below!`,
        `अंत में देखें कि ${params.topic} किस तरह पूरे अध्याय ${params.chapter} से जुड़ता है। नीचे अभ्यास जारी रखें!`,
        `Last step: dekhiye ${params.topic} poore ${params.chapter} se kaise connect hota hai. Ab Worked Examples aur Practice zaroor try karein!`
      ),
      animation: "arrow",
      duration: 8,
      question: t(
        `Which textbook source anchors this topic for Class ${params.classNumber} ${params.subject}?`,
        `कक्षा ${params.classNumber} ${params.subject} के लिए यह विषय किस पुस्तक पर आधारित है?`,
        `Class ${params.classNumber} ${params.subject} ke liye yeh topic kis NCERT book par based hai?`
      ),
      options: [
        ctx.bookName,
        "Unrelated Fiction Book",
        "Unverified Notes Only",
        "Non-Academic Pamphlet",
      ],
      correctAnswer: ctx.bookName,
      celebration: t(
        "Mastery step finished! Ready for examples and quiz.",
        "बहुत अच्छे! अब आप अभ्यास और प्रश्नोत्तरी के लिए तैयार हैं।",
        "Mastery step complete! Ab aap Examples aur Quiz ke liye ready hain."
      ),
    },
  ];

  const draft: Lesson = {
    title: params.topic,
    welcomeMessage: t(
      `Welcome! Today Mika will guide you through ${params.topic} from ${ctx.bookName}.`,
      `स्वागत है! आज मीका आपको ${ctx.bookName} से ${params.topic} सरलता से समझाएँगी।`,
      `Welcome! Aaj Mika aapko ${ctx.bookName} ka topic ${params.topic} step by step padhayegi.`
    ),
    lessonHook: t(
      `How does ${params.topic} explain real-world patterns studied in Class ${params.classNumber} ${params.subject}?`,
      `कक्षा ${params.classNumber} ${params.subject} में ${params.topic} वास्तविक उदाहरणों को कैसे समझाता है?`,
      `Class ${params.classNumber} ${params.subject} mein ${params.topic} real-life situations mein kaise kaam karta hai?`
    ),
    learningObjective: objectiveLine,
    difficulty:
      ctx.objectives.difficulty === "foundation"
        ? "Foundation Stage • NCERT"
        : ctx.objectives.difficulty === "intermediate"
          ? "Secondary • NCERT"
          : "Senior Secondary • NCERT",
    classNumber: params.classNumber,
    subject: params.subject,
    bookName: ctx.bookName,
    chapter: params.chapter,
    topic: params.topic,
    introduction: objectiveLine,
    introductionDetails: {
      title: `${params.chapter} — ${params.topic}`,
      content: `${definitions[0]} Prerequisites: ${prereqs.join("; ")}`,
    },
    teachingSteps,
    explanation: keyConcepts.slice(0, 3).map((concept, idx) => ({
      id: `fallback-exp-${idx + 1}`,
      title: `Concept ${idx + 1}: ${concept.slice(0, 64)}`,
      explanation: `${concept}. ${definitions[idx % definitions.length]}`,
      teachingMode: idx % 2 === 0 ? "visual" : "explain",
    })),
    keyPoints: [
      objectiveLine,
      keyConcepts[0],
      keyConcepts[1] ?? definitions[0],
      keyConcepts[2] ?? prereqs[0],
      `Verified NCERT reference: ${ctx.bookName} (${params.chapter})`,
    ],
    keyTakeaways: [
      `Core Concept: ${keyConcepts[0]}`,
      `Definition: ${definitions[0].slice(0, 120)}`,
      `Prerequisite Check: ${prereqs[0]}`,
      `Vocabulary: ${term1}`,
      `Exam Check: Verify signs, SI units, and logical reasoning in ${params.topic}`,
    ],
    examples: [
      `Concept in action: ${keyConcepts[0]}`,
      `Terminology pairing: ${term1} ↔ ${term2}`,
      `Textbook application inside ${ctx.bookName}`,
      `Step-by-step reasoning check using SI notation`,
      `Linking ${params.topic} to adjacent topics in ${params.chapter}`,
    ],
    commonMistakes: [
      {
        id: "fallback-err-1",
        mistake: `Skipping SI units, signs, or definitions while applying ${params.topic}`,
        whyItIsWrong: "Missing units or signs reverses reasoning and loses exam marks.",
        correctApproach: "Write the governing rule, substitute values with units, and verify sign/meaning.",
      },
      {
        id: "fallback-err-2",
        mistake: `Confusing ${term1} with unrelated quantities in ${params.chapter}`,
        whyItIsWrong: "Mixing distinct concepts leads to wrong formula selection or arguments.",
        correctApproach: "State exact textbook definitions before substituting values or solving.",
      },
      {
        id: "fallback-err-3",
        mistake: `Memorizing steps without checking why ${keyConcepts[0]} holds`,
        whyItIsWrong: "Application and assertion-reason CBSE questions require conceptual reasoning.",
        correctApproach: "Relate each calculation or claim back to the core physical/mathematical definition.",
      },
    ],
    summary: t(
      `In ${params.topic} (${ctx.bookName}), focus on ${keyConcepts[0]}, accurate definitions, and clean step-by-step verification.`,
      `${params.topic} (${ctx.bookName}) में मुख्य अवधारणा (${keyConcepts[0]}), सटीक परिभाषा और क्रमबद्ध हल सबसे महत्वपूर्ण हैं।`,
      `${params.topic} (${ctx.bookName}) mein ${keyConcepts[0]}, clear definition aur step-by-step verification sabse zaroori hai.`
    ),
    detailedExamples: [
      {
        id: "fallback-ex-1",
        title: `Guided Check: ${params.topic}`,
        question: `Explain the core relationship and proper units/notation used in ${params.topic}.`,
        solutionSteps: [
          `Identify given quantities or definitions in ${params.topic}.`,
          `Apply the core rule (${keyConcepts[0]}) cleanly step by step.`,
          `Verify physical meaning, signs, and SI units.`,
        ],
        finalAnswer: keyConcepts[0],
        explanation: definitions[0],
      },
      {
        id: "fallback-ex-2",
        title: `Terminology Application: ${term1}`,
        question: `How does ${term1} connect with ${params.chapter} in ${ctx.bookName}?`,
        solutionSteps: [
          `Recall prerequisite: ${prereqs[0]}.`,
          `Link ${term1} directly to ${keyConcepts[1] ?? keyConcepts[0]}.`,
          `Check how boundary conditions or units affect the result.`,
        ],
        finalAnswer: `${term1} supports ${keyConcepts[1] ?? keyConcepts[0]}`,
        explanation: ctx.objectives.objectiveEn,
      },
      {
        id: "fallback-ex-3",
        title: `CBSE Exam Reasoning Frame`,
        question: `Outline a complete 3-mark answer structure for a question on ${params.topic}.`,
        solutionSteps: [
          `Write the exact statement / governing definition from ${ctx.bookName}.`,
          `Show key intermediate mathematical or logical derivation clearly.`,
          `Highlight final conclusion with correct units and direction/condition.`,
        ],
        finalAnswer: "Clear statement + justified derivation + verified units/conclusion",
        explanation: `Structured presentation secures full CBSE board evaluation credit.`,
      },
    ],
    practice: [
      {
        id: "fallback-prac-1",
        type: "multiple_choice",
        question: `Which foundational concept must be clear before applying ${params.topic}?`,
        options: [
          prereqs[0],
          "Guessing formulas without units",
          "Skipping problem statements",
          "Ignoring definitions",
        ],
        correctAnswer: prereqs[0],
        hint: `Review the introduction prerequisites for ${params.chapter}.`,
        explanation: `Strong mastery of ${prereqs[0]} supports ${params.topic}.`,
        difficulty: "easy",
      },
      {
        id: "fallback-prac-2",
        type: "multiple_choice",
        question: `Which statement best aligns with ${ctx.bookName} for ${params.topic}?`,
        options: [
          keyConcepts[0],
          "Ignoring chapter terminology",
          "Dropping step justification",
          "Mixing unrelated rules",
        ],
        correctAnswer: keyConcepts[0],
        hint: `Recall the key concept taught in Step 3.`,
        explanation: `${keyConcepts[0]} is central to ${params.topic}.`,
        difficulty: "medium",
      },
      {
        id: "fallback-prac-3",
        type: "multiple_choice",
        question: `To solve board-level problems on ${params.topic}, which habit prevents avoidable errors?`,
        options: [
          "Verifying definitions, sign conventions, and SI units at every step",
          "Dropping units from final answers",
          "Assuming unrelated conditions hold",
          "Memorizing numbers instead of method",
        ],
        correctAnswer: "Verifying definitions, sign conventions, and SI units at every step",
        hint: "Think about the exam strategy covered in Step 4.",
        explanation: "Dimensional and sign checks eliminate most routine errors.",
        difficulty: "hard",
      },
    ],
    masteryCheck: [
      {
        id: "fallback-mastery-1",
        type: "multiple_choice",
        question: `Which NCERT concept anchor defines the study of ${params.topic}?`,
        options: [
          keyConcepts[0],
          "Unverified shortcuts",
          "Random guesswork",
          "Unrelated syllabus topic",
        ],
        correctAnswer: keyConcepts[0],
        explanation: `${keyConcepts[0]} anchors ${params.topic}.`,
        difficulty: "easy",
      },
      {
        id: "fallback-mastery-2",
        type: "multiple_choice",
        question: `How does ${params.topic} connect with ${params.chapter}?`,
        options: [
          objectiveLine,
          "It replaces earlier fundamentals completely without connection",
          "It avoids structured notation",
          "It skips real-world interpretation",
        ],
        correctAnswer: objectiveLine,
        explanation: `${params.topic} directly fulfills ${objectiveLine}.`,
        difficulty: "medium",
      },
      {
        id: "fallback-mastery-3",
        type: "multiple_choice",
        question: `What secures full conceptual credit when solving problems on ${params.topic}?`,
        options: [
          "Correct principle, units, and step-by-step verification",
          "Guessing final numerical values",
          "Omitting definitions",
          "Skipping verification",
        ],
        correctAnswer: "Correct principle, units, and step-by-step verification",
        explanation: `Applying ${keyConcepts[0]} accurately with proper units earns full credit.`,
        difficulty: "hard",
      },
    ],
    homework: [
      `Write one concise summary explaining ${params.topic} in your own words with definitions from ${ctx.bookName}.`,
      `Solve 2 textbook exercise questions from ${params.chapter} showing every intermediate unit check.`,
      `List key vocabulary (${term1} and ${term2}) alongside one real-world application.`,
    ],
    quiz: teachingSteps.slice(0, 5).map((st) => ({
      question: st.question,
      options: st.options,
      answer: st.correctAnswer,
    })),
    completionMessage: t(
      `Well done! You completed ${params.topic} with Professor Mika.`,
      `शाबाश! आपने प्रोफेसर मीका के साथ ${params.topic} पूरा कर लिया।`,
      `Shabaash! Aapne Mika ke saath ${params.topic} complete kar liya!`
    ),
    goodbyeMessage: t(
      "Keep exploring — next topic awaits whenever you are ready!",
      "सीखते रहें — अगला विषय आपका इंतज़ार कर रहा है!",
      "Seekhte rahiye — next topic aapke liye ready hai!"
    ),
    estimatedMinutes: 10,
  };

  return repairAndValidateLesson(draft, {
    classNumber: params.classNumber,
    subject: params.subject,
    topic: params.topic,
    language,
  }).lesson;
}
