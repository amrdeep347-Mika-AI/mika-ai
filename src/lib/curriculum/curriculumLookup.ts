import {
  CBSE_ACADEMIC_SESSIONS,
  CbseStage,
  getSubjectMetadata,
  SubjectBilingualMeta,
} from "./cbseStreamMatrix";
import {
  buildTopicLearningObjective,
  LearningObjectiveRecord,
} from "./learningObjectives";
import {
  NcertChapterEntry,
  NcertClassEntry,
  NcertSubjectEntry,
  VERIFIED_NCERT_CATALOG,
} from "./ncertCatalog";
import { normalizeCurriculumKey } from "./normalize";

export interface CatalogClassSummary {
  classNumber: number;
  stage: CbseStage;
  verifiedSubjectCount: number;
  verifiedChapterCount: number;
  verifiedTopicCount: number;
}

export function getCatalogClassEntry(classNumber: number): NcertClassEntry | null {
  return VERIFIED_NCERT_CATALOG.find((c) => c.classNumber === classNumber) ?? null;
}

export function getCatalogClassSummaries(): CatalogClassSummary[] {
  return VERIFIED_NCERT_CATALOG.map((cls) => {
    const verifiedSubjs = cls.subjects.filter(
      (s) => s.verificationStatus === "VERIFIED"
    );
    const verifiedChapters = verifiedSubjs.flatMap((s) =>
      s.chapters.filter((c) => c.verificationStatus === "VERIFIED")
    );
    const verifiedTopics = verifiedChapters.reduce(
      (acc, c) =>
        acc + c.topics.filter((t) => t.verificationStatus === "VERIFIED").length,
      0
    );
    return {
      classNumber: cls.classNumber,
      stage: cls.stage,
      verifiedSubjectCount: verifiedSubjs.length,
      verifiedChapterCount: verifiedChapters.length,
      verifiedTopicCount: verifiedTopics,
    };
  });
}

export function findCatalogSubject(
  classNumber: number,
  subjectSlugOrName: string
): (NcertSubjectEntry & { meta: SubjectBilingualMeta }) | null {
  const cls = getCatalogClassEntry(classNumber);
  if (!cls) return null;

  const targetKey = normalizeCurriculumKey(subjectSlugOrName);
  const direct =
    cls.subjects.find(
      (s) =>
        normalizeCurriculumKey(s.slug) === targetKey ||
        normalizeCurriculumKey(s.name) === targetKey
    ) ?? null;

  // Handle legacy Class 1 "mathematics" mapping gently to Math-Magic vs NEP Joyful Math
  if (!direct && targetKey === "mathematics" && classNumber === 1) {
    const nep = cls.subjects.find((s) => s.slug === "mathematics-joyful-nep-2023");
    if (nep) {
      return {
        ...nep,
        name: "Mathematics",
        bookName: "Math-Magic (Legacy) / Joyful Mathematics (NEP 2023)",
        meta: getSubjectMetadata("mathematics", "Mathematics", classNumber),
      };
    }
  }

  if (!direct) return null;
  return {
    ...direct,
    meta: getSubjectMetadata(direct.slug, direct.name, classNumber),
  };
}

export function findCatalogChapter(
  classNumber: number,
  subjectSlugOrName: string,
  chapterSlugOrName: string
): NcertChapterEntry | null {
  const subj = findCatalogSubject(classNumber, subjectSlugOrName);
  if (!subj) return null;

  const targetKey = normalizeCurriculumKey(chapterSlugOrName);
  return (
    subj.chapters.find(
      (c) =>
        normalizeCurriculumKey(c.slug) === targetKey ||
        normalizeCurriculumKey(c.name) === targetKey
    ) ?? null
  );
}

export function getClassroomCurriculumContext(params: {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  academicSession?: string;
}): {
  bookName: string;
  edition: string;
  sourceUrl: string;
  subjectCode?: string;
  nameHi: string;
  category: SubjectBilingualMeta["category"];
  stage: CbseStage;
  academicSession: string;
  chapterTopics: string[];
  topicPosition: { index: number; total: number } | null;
  objectives: LearningObjectiveRecord;
} {
  const { classNumber, subject, chapter, topic, academicSession } = params;
  const cls = getCatalogClassEntry(classNumber);
  const subj = findCatalogSubject(classNumber, subject);
  const ch = findCatalogChapter(classNumber, subject, chapter);
  const meta = subj?.meta ?? getSubjectMetadata(subject, subject, classNumber);
  const activeSession =
    academicSession ||
    CBSE_ACADEMIC_SESSIONS.find((s) => s.isDefault)?.code ||
    "2025-26";

  const bookName = subj?.bookName || subject;
  const edition = ch?.edition || subj?.edition || "CBSE / NCERT Syllabus";
  const sourceUrl = ch?.sourceUrl || subj?.sourceUrl || "https://ncert.nic.in/";

  const chapterTopics = (ch?.topics ?? []).map((t) => t.name);
  const matchedIdx = ch?.topics.findIndex(
    (t) =>
      normalizeCurriculumKey(t.slug) === normalizeCurriculumKey(topic) ||
      normalizeCurriculumKey(t.name) === normalizeCurriculumKey(topic)
  ) ?? -1;
  const topicPosition =
    matchedIdx >= 0 && chapterTopics.length > 0
      ? { index: matchedIdx + 1, total: chapterTopics.length }
      : null;

  const objectives = buildTopicLearningObjective({
    classNumber,
    subjectName: subj?.name || subject,
    subjectSlug: subj?.slug || subject,
    bookName,
    chapterName: ch?.name || chapter,
    topicName: topic,
    academicSession: activeSession,
  });

  return {
    bookName,
    edition,
    sourceUrl,
    subjectCode: meta.subjectCode,
    nameHi: meta.nameHi,
    category: meta.category,
    stage: cls?.stage ?? (classNumber <= 5 ? "Preparatory" : classNumber <= 8 ? "Middle" : classNumber <= 10 ? "Secondary" : "Senior Secondary"),
    academicSession: activeSession,
    chapterTopics,
    topicPosition,
    objectives,
  };
}
