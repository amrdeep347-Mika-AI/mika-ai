/**
 * Official CBSE Curriculum Metadata, Subject Codes & Senior Secondary Stream Combinations.
 * Reference: https://cbseacademic.nic.in/ & https://ncert.nic.in/
 */

export type CbseStage =
  | "Foundational"
  | "Preparatory"
  | "Middle"
  | "Secondary"
  | "Senior Secondary";

export type CbseStreamId = "all" | "science" | "commerce" | "humanities" | "languages";

export type SubjectVisualCategory =
  | "mathematics"
  | "science"
  | "biology"
  | "social"
  | "commerce"
  | "computing"
  | "language"
  | "elective";

export interface AcademicSessionMeta {
  code: "2025-26" | "2026-27";
  label: string;
  isDefault: boolean;
  note: string;
}

export const CBSE_ACADEMIC_SESSIONS: AcademicSessionMeta[] = [
  {
    code: "2025-26",
    label: "Session 2025–26 (Current Active Rationalised & NCF-SE)",
    isDefault: true,
    note: "Active CBSE curriculum combining NCF-SE textbooks (Classes 1–8) and Rationalised NCERT textbooks (Classes 9–12).",
  },
  {
    code: "2026-27",
    label: "Session 2026–27 (Continued NCF-SE Alignment)",
    isDefault: false,
    note: "Aligned with CBSE Scheme of Studies and ongoing NCERT NCF-SE rollout.",
  },
];

export interface SubjectBilingualMeta {
  nameHi: string;
  subjectCode?: string;
  streams: CbseStreamId[];
  category: SubjectVisualCategory;
  curriculumRole: "compulsory" | "language" | "core_elective" | "elective";
}

/**
 * Exact verified CBSE subject codes and bilingual labels keyed by canonical subject slug.
 * Note: Senior Secondary (11-12) codes follow official CBSE Academic Curriculum Scheme of Studies.
 */
export const SUBJECT_METADATA_BY_SLUG: Record<string, SubjectBilingualMeta> = {
  "mathematics": {
    nameHi: "गणित",
    subjectCode: "041 (IX–XII)",
    streams: ["all", "science", "commerce"],
    category: "mathematics",
    curriculumRole: "core_elective",
  },
  "mathematics-joyful-nep-2023": {
    nameHi: "आनंदमय गणित (NEP)",
    streams: ["all"],
    category: "mathematics",
    curriculumRole: "compulsory",
  },
  "applied-mathematics": {
    nameHi: "अनुप्रयुक्त गणित",
    subjectCode: "241",
    streams: ["commerce", "humanities"],
    category: "mathematics",
    curriculumRole: "elective",
  },
  "science": {
    nameHi: "विज्ञान",
    subjectCode: "086 (IX–X)",
    streams: ["all"],
    category: "science",
    curriculumRole: "compulsory",
  },
  "environmental-studies": {
    nameHi: "पर्यावरण अध्ययन (हमारा अद्भुत संसार)",
    streams: ["all"],
    category: "science",
    curriculumRole: "compulsory",
  },
  "physics": {
    nameHi: "भौतिक विज्ञान",
    subjectCode: "042",
    streams: ["science"],
    category: "science",
    curriculumRole: "core_elective",
  },
  "chemistry": {
    nameHi: "रसायन विज्ञान",
    subjectCode: "043",
    streams: ["science"],
    category: "science",
    curriculumRole: "core_elective",
  },
  "biology": {
    nameHi: "जीव विज्ञान",
    subjectCode: "044",
    streams: ["science"],
    category: "biology",
    curriculumRole: "core_elective",
  },
  "computer-science": {
    nameHi: "कंप्यूटर विज्ञान",
    subjectCode: "083",
    streams: ["science", "commerce"],
    category: "computing",
    curriculumRole: "elective",
  },
  "informatics-practices": {
    nameHi: "सूचना विज्ञान प्रथाएँ (IP)",
    subjectCode: "065",
    streams: ["science", "commerce", "humanities"],
    category: "computing",
    curriculumRole: "elective",
  },
  "social-science": {
    nameHi: "सामाजिक विज्ञान",
    subjectCode: "087 (IX–X)",
    streams: ["all"],
    category: "social",
    curriculumRole: "compulsory",
  },
  "history": {
    nameHi: "इतिहास",
    subjectCode: "027",
    streams: ["humanities"],
    category: "social",
    curriculumRole: "core_elective",
  },
  "geography": {
    nameHi: "भूगोल",
    subjectCode: "029",
    streams: ["humanities", "science"],
    category: "social",
    curriculumRole: "core_elective",
  },
  "political-science": {
    nameHi: "राजनीति विज्ञान",
    subjectCode: "028",
    streams: ["humanities"],
    category: "social",
    curriculumRole: "core_elective",
  },
  "economics": {
    nameHi: "अर्थशास्त्र",
    subjectCode: "030",
    streams: ["commerce", "humanities", "science"],
    category: "commerce",
    curriculumRole: "core_elective",
  },
  "business-studies": {
    nameHi: "व्यवसाय अध्ययन",
    subjectCode: "054",
    streams: ["commerce"],
    category: "commerce",
    curriculumRole: "core_elective",
  },
  "accountancy": {
    nameHi: "लेखाशास्त्र",
    subjectCode: "055",
    streams: ["commerce"],
    category: "commerce",
    curriculumRole: "core_elective",
  },
  "psychology": {
    nameHi: "मनोविज्ञान",
    subjectCode: "037",
    streams: ["humanities", "science"],
    category: "elective",
    curriculumRole: "elective",
  },
  "sociology": {
    nameHi: "समाजशास्त्र",
    subjectCode: "039",
    streams: ["humanities"],
    category: "social",
    curriculumRole: "elective",
  },
  "english": {
    nameHi: "अंग्रेज़ी",
    subjectCode: "184 (IX–X)",
    streams: ["languages", "all"],
    category: "language",
    curriculumRole: "language",
  },
  "english-core": {
    nameHi: "अंग्रेज़ी (कोर)",
    subjectCode: "301",
    streams: ["languages", "science", "commerce", "humanities"],
    category: "language",
    curriculumRole: "language",
  },
  "hindi": {
    nameHi: "हिंदी",
    streams: ["languages", "all"],
    category: "language",
    curriculumRole: "language",
  },
  "hindi-course-a": {
    nameHi: "हिंदी पाठ्यक्रम 'अ'",
    subjectCode: "002",
    streams: ["languages", "all"],
    category: "language",
    curriculumRole: "language",
  },
  "hindi-course-b": {
    nameHi: "हिंदी पाठ्यक्रम 'ब'",
    subjectCode: "085",
    streams: ["languages", "all"],
    category: "language",
    curriculumRole: "language",
  },
  "hindi-core": {
    nameHi: "हिंदी (आधार / कोर)",
    subjectCode: "302",
    streams: ["languages", "science", "commerce", "humanities"],
    category: "language",
    curriculumRole: "language",
  },
  "sanskrit": {
    nameHi: "संस्कृत",
    subjectCode: "122 (IX–X)",
    streams: ["languages", "all"],
    category: "language",
    curriculumRole: "language",
  },
  "physical-education": {
    nameHi: "शारीरिक शिक्षा",
    subjectCode: "048",
    streams: ["science", "commerce", "humanities"],
    category: "elective",
    curriculumRole: "elective",
  },
};

export interface StreamPreset {
  id: string;
  label: string;
  stream: CbseStreamId;
  description: string;
  recommendedSlugs: string[];
}

export const CBSE_SENIOR_STREAM_PRESETS: StreamPreset[] = [
  {
    id: "science-pcm",
    label: "Science (PCM + CS)",
    stream: "science",
    description: "Engineering & Analytical pathway: English Core, Physics, Chemistry, Mathematics, Computer Science.",
    recommendedSlugs: ["english-core", "physics", "chemistry", "mathematics", "computer-science"],
  },
  {
    id: "science-pcb",
    label: "Science (PCB + Psychology/Math)",
    stream: "science",
    description: "Medical & Life Sciences pathway: English Core, Physics, Chemistry, Biology, Psychology.",
    recommendedSlugs: ["english-core", "physics", "chemistry", "biology", "psychology"],
  },
  {
    id: "commerce-math",
    label: "Commerce (with Math / Applied Math)",
    stream: "commerce",
    description: "Finance, Economics & Management: English Core, Accountancy, Business Studies, Economics, Applied Mathematics.",
    recommendedSlugs: ["english-core", "accountancy", "business-studies", "economics", "applied-mathematics"],
  },
  {
    id: "humanities-core",
    label: "Humanities & Social Sciences",
    stream: "humanities",
    description: "Liberal Arts, Law & Civil Services pathway: English Core, History, Political Science, Geography, Economics.",
    recommendedSlugs: ["english-core", "history", "political-science", "geography", "economics"],
  },
  {
    id: "flexible-interdisciplinary",
    label: "Flexible Interdisciplinary (NEP)",
    stream: "all",
    description: "Custom cross-stream CBSE mix: English Core, Economics, Mathematics, Informatics Practices, Psychology.",
    recommendedSlugs: ["english-core", "economics", "mathematics", "informatics-practices", "psychology"],
  },
];

export interface CombinationValidationResult {
  valid: boolean;
  selectedCount: number;
  languageCount: number;
  electiveCount: number;
  errors: string[];
  warnings: string[];
}

/**
 * Validates flexible CBSE Senior Secondary (Classes 11 & 12) student subject combinations
 * per CBSE Scheme of Studies:
 * - Minimum 5 subjects (at least 1 Language + 4 Electives/Second Language), optional 6th.
 * - Cannot combine Mathematics (041) and Applied Mathematics (241).
 */
export function validateCbseSeniorCombination(
  selectedSlugs: string[]
): CombinationValidationResult {
  const unique = Array.from(new Set(selectedSlugs.map((s) => s.trim()).filter(Boolean)));
  const errors: string[] = [];
  const warnings: string[] = [];

  const languages = unique.filter((slug) => {
    const meta = SUBJECT_METADATA_BY_SLUG[slug];
    return meta?.curriculumRole === "language" || slug.includes("english") || slug.includes("hindi");
  });

  if (languages.length < 1) {
    errors.push("Select at least 1 compulsory Language (such as English Core 301 or Hindi Core 302).");
  }

  if (unique.length < 5) {
    errors.push(`CBSE requires at least 5 subjects (currently ${unique.length} selected).`);
  }

  if (unique.length > 6) {
    warnings.push("Standard CBSE registration supports 5 main subjects plus a 6th additional subject.");
  }

  if (unique.includes("mathematics") && unique.includes("applied-mathematics")) {
    errors.push("CBSE rules do not permit taking Mathematics (041) and Applied Mathematics (241) together.");
  }

  if (unique.includes("computer-science") && unique.includes("informatics-practices")) {
    warnings.push("Schools typically advise choosing either Computer Science (083) or Informatics Practices (065).");
  }

  return {
    valid: errors.length === 0,
    selectedCount: unique.length,
    languageCount: languages.length,
    electiveCount: unique.length - languages.length,
    errors,
    warnings,
  };
}

export function getSubjectMetadata(
  slug: string,
  name = "",
  classNumber?: number
): SubjectBilingualMeta {
  const normalizedSlug = slug.trim().toLowerCase();
  const base = SUBJECT_METADATA_BY_SLUG[normalizedSlug];
  if (base) {
    let resolvedCode = base.subjectCode;
    if (typeof classNumber === "number" && resolvedCode) {
      if (classNumber < 9) {
        resolvedCode = undefined;
      } else {
        resolvedCode = resolvedCode.replace(/\s*\(IX–X\)|\s*\(IX–XII\)/g, "").trim();
      }
    }
    return {
      ...base,
      subjectCode: resolvedCode,
    };
  }

  const key = `${normalizedSlug} ${name}`.toLowerCase();
  if (key.includes("math") || key.includes("ganita")) {
    return { nameHi: "गणित", streams: ["all"], category: "mathematics", curriculumRole: "compulsory" };
  }
  if (key.includes("bio")) {
    return { nameHi: "जीव विज्ञान", streams: ["science"], category: "biology", curriculumRole: "core_elective" };
  }
  if (key.includes("science") || key.includes("physics") || key.includes("chem")) {
    return { nameHi: "विज्ञान", streams: ["science"], category: "science", curriculumRole: "core_elective" };
  }
  if (key.includes("computer") || key.includes("informatics")) {
    return { nameHi: "कंप्यूटर विज्ञान", streams: ["science", "commerce"], category: "computing", curriculumRole: "elective" };
  }
  if (key.includes("social") || key.includes("history") || key.includes("geography") || key.includes("politic")) {
    return { nameHi: "सामाजिक विज्ञान", streams: ["humanities"], category: "social", curriculumRole: "core_elective" };
  }
  if (key.includes("econ") || key.includes("business") || key.includes("account")) {
    return { nameHi: "वाणिज्य", streams: ["commerce"], category: "commerce", curriculumRole: "core_elective" };
  }
  if (key.includes("hindi")) {
    return { nameHi: "हिंदी", streams: ["languages"], category: "language", curriculumRole: "language" };
  }
  if (key.includes("sanskrit")) {
    return { nameHi: "संस्कृत", streams: ["languages"], category: "language", curriculumRole: "language" };
  }
  if (key.includes("english")) {
    return { nameHi: "अंग्रेज़ी", streams: ["languages"], category: "language", curriculumRole: "language" };
  }

  return {
    nameHi: name || slug,
    streams: ["all"],
    category: "elective",
    curriculumRole: "elective",
  };
}
