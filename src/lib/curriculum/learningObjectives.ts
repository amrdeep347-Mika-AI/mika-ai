import {
  getSubjectMetadata,
  SubjectVisualCategory,
} from "./cbseStreamMatrix";

export type CurriculumDifficulty = "foundation" | "intermediate" | "advanced";

export interface BilingualTerm {
  en: string;
  hi: string;
  note?: string;
}

export interface LearningObjectiveRecord {
  objectiveEn: string;
  objectiveHi: string;
  keyConcepts: string[];
  definitions: string[];
  prerequisites: string[];
  bilingualTerms: BilingualTerm[];
  difficulty: CurriculumDifficulty;
  academicSession: string;
}

const DOMAIN_GLOSSARIES: Record<SubjectVisualCategory, BilingualTerm[]> = {
  mathematics: [
    { en: "Equation", hi: "समीकरण (Sameekaran)" },
    { en: "Variable", hi: "चर (Char)" },
    { en: "Ratio & Proportion", hi: "अनुपात और समानुपात" },
    { en: "Theorem / Proof", hi: "प्रमेय / उपपत्ति" },
    { en: "Area & Perimeter", hi: "क्षेत्रफल और परिमाप" },
  ],
  science: [
    { en: "Observation & Experiment", hi: "अवलोकन और प्रयोग" },
    { en: "Hypothesis", hi: "परिकल्पना (Parikalpana)" },
    { en: "Matter & Energy", hi: "पदार्थ और ऊर्जा" },
    { en: "Force & Motion", hi: "बल और गति" },
    { en: "Chemical Reaction", hi: "रासायनिक अभिक्रिया" },
  ],
  biology: [
    { en: "Cell & Organelle", hi: "कोशिका और कोशिकांग" },
    { en: "Photosynthesis", hi: "प्रकाश संश्लेषण" },
    { en: "Heredity & Genetics", hi: "आनुवंशिकता" },
    { en: "Homeostasis", hi: "समस्थापन" },
    { en: "Biodiversity", hi: "जैव विविधता" },
  ],
  social: [
    { en: "Constitution", hi: "संविधान (Samvidhan)" },
    { en: "Democracy", hi: "लोकतंत्र (Loktantra)" },
    { en: "Civilisation", hi: "सभ्यता (Sabhyata)" },
    { en: "Sustainable Development", hi: "सतत विकास" },
    { en: "Resources & Climate", hi: "संसाधन और जलवायु" },
  ],
  commerce: [
    { en: "Asset & Liability", hi: "संपत्ति और दायित्व" },
    { en: "Demand & Supply", hi: "माँग और पूर्ति" },
    { en: "Balance Sheet", hi: "तुलन पत्र (Balance Sheet)" },
    { en: "Depreciation", hi: "मूल्यह्रास (Hraas)" },
    { en: "Fiscal Policy", hi: "राजकोषीय नीति" },
  ],
  computing: [
    { en: "Algorithm", hi: "कलन विधि (Algorithm)" },
    { en: "Data Structure", hi: "डेटा संरचना" },
    { en: "Database & SQL Query", hi: "डेटाबेस और SQL क्वेरी" },
    { en: "Iteration / Loop", hi: "पुनरावृत्ति (Loop)" },
    { en: "Network Protocol", hi: "नेटवर्क प्रोटोकॉल" },
  ],
  language: [
    { en: "Comprehension", hi: "बोध / पठन कौशल" },
    { en: "Grammar & Syntax", hi: "व्याकरण और वाक्य रचना" },
    { en: "Metaphor / Imagery", hi: "रूपक / बिंब" },
    { en: "Prose & Poetry", hi: "गद्य और काव्य" },
    { en: "Critical Appreciation", hi: "साहित्यिक समीक्षा" },
  ],
  elective: [
    { en: "Case Study", hi: "प्रकरण अध्ययन" },
    { en: "Behavioral Pattern", hi: "व्यवहार पैटर्न" },
    { en: "Research Method", hi: "अनुसंधान विधि" },
    { en: "Well-being & Fitness", hi: "स्वास्थ्य और फिटनेस" },
  ],
};

function resolveDifficulty(classNumber: number): CurriculumDifficulty {
  if (classNumber <= 5) return "foundation";
  if (classNumber <= 10) return "intermediate";
  return "advanced";
}

function resolvePrerequisites(classNumber: number, subjectName: string): string[] {
  if (classNumber <= 2) {
    return [`Basic everyday counting, listening, and observation skills for ${subjectName}`];
  }
  if (classNumber <= 5) {
    return [`Class ${classNumber - 1} foundational ${subjectName} concepts`];
  }
  if (classNumber <= 8) {
    return [`Class ${classNumber - 1} ${subjectName} fundamentals and problem solving`];
  }
  if (classNumber <= 10) {
    return [`Middle stage (Classes 6–8) ${subjectName} concepts and NCERT exercises`];
  }
  return [`Secondary (Classes 9–10) conceptual mastery relevant to ${subjectName}`];
}

/**
 * Generates deterministic, structured curriculum learning objectives, key concepts,
 * definitions, prerequisites, and bilingual English/Hindi terminology grounded in
 * the official CBSE / NCERT chapter & topic metadata (without claiming AI copy
 * is official NCERT text).
 */
export function buildTopicLearningObjective(params: {
  classNumber: number;
  subjectName: string;
  subjectSlug: string;
  bookName: string;
  chapterName: string;
  topicName: string;
  academicSession?: string;
}): LearningObjectiveRecord {
  const {
    classNumber,
    subjectName,
    subjectSlug,
    bookName,
    chapterName,
    topicName,
    academicSession = "2025-26",
  } = params;

  const meta = getSubjectMetadata(subjectSlug, subjectName, classNumber);
  const difficulty = resolveDifficulty(classNumber);
  const terms = DOMAIN_GLOSSARIES[meta.category] ?? DOMAIN_GLOSSARIES.elective;
  const cleanTopic = topicName.replace(/^\d+(?:\.\d+)*\s+/, "").trim() || topicName;

  const objectiveEn =
    classNumber <= 5
      ? `Understand "${cleanTopic}" from Class ${classNumber} ${subjectName} (${bookName} — ${chapterName}) through visual examples and guided activities.`
      : classNumber <= 10
        ? `Master the core principles, reasoning steps, and real-world applications of "${cleanTopic}" in Class ${classNumber} ${subjectName} (${chapterName}).`
        : `Analyze theory, formal definitions, problem-solving models, and CBSE exam applications for "${cleanTopic}" in Class ${classNumber} ${subjectName} (${chapterName}).`;

  const objectiveHi = `कक्षा ${classNumber} ${meta.nameHi} (${bookName} — ${chapterName}) के अंतर्गत "${cleanTopic}" की मुख्य अवधारणा, उदाहरण और अभ्यास को सरल रूप में समझना।`;

  const keyConcepts = [
    `Core idea & scope of ${cleanTopic}`,
    `Textbook alignment: ${bookName} (${chapterName})`,
    meta.category === "mathematics" || meta.category === "computing"
      ? `Step-by-step problem solving and common edge-case checks`
      : meta.category === "language"
        ? `Theme, vocabulary usage, grammar, and expression in ${cleanTopic}`
        : `Cause-and-effect understanding and NCERT conceptual application`,
  ];

  const definitions = [
    `${cleanTopic}: Core CBSE Class ${classNumber} ${subjectName} curriculum topic under ${chapterName}.`,
    `${meta.nameHi}: हिंदी एवं अंग्रेज़ी द्विभाषी शब्दावली के साथ स्पष्ट अवधारणा।`,
  ];

  return {
    objectiveEn,
    objectiveHi,
    keyConcepts,
    definitions,
    prerequisites: resolvePrerequisites(classNumber, subjectName),
    bilingualTerms: terms.slice(0, 4),
    difficulty,
    academicSession,
  };
}
