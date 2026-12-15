import lessonVideoData from "./lessonVideoData.json";
import type { LessonLanguage } from "@/lib/curriculum/normalize";

export interface LessonVideoWordCue {
  wordIndex: number;
  startSec: number;
  endSec: number;
}

export interface LessonVideoLineCue {
  lineIndex: number;
  text: string;
  startSec: number;
  endSec: number;
  words: LessonVideoWordCue[];
}

export interface LessonStepVideoEntry {
  id: string;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  stepIndex: number;
  language: LessonLanguage;
  videoUrl: string;
  posterUrl: string;
  durationSec: number;
  normalizedSpeech: string;
  lines: LessonVideoLineCue[];
}

interface LessonVideoManifestFile {
  version: number;
  entries: LessonStepVideoEntry[];
}

const manifest = lessonVideoData as LessonVideoManifestFile;

/**
 * Normalizes curriculum identifiers (slug or display label) so lesson lookups match cleanly.
 */
export function normalizeCurriculumToken(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Normalizes teacher speech so minor whitespace or newline differences still match pre-rendered clips.
 */
export function normalizeSpeechForVideoMatch(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export interface LessonVideoLookupParams {
  classNumber?: number | null;
  subject?: string | null;
  chapter?: string | null;
  topic?: string | null;
  stepIndex: number;
  language: LessonLanguage;
  teacherSpeech?: string | null;
}

/**
 * Finds an exact pre-rendered human talking-head video matching the curriculum node, language, step, and speech.
 */
export function findLessonStepVideo(
  params: LessonVideoLookupParams
): LessonStepVideoEntry | null {
  if (!params.classNumber || !params.teacherSpeech) {
    return null;
  }

  const subjectToken = normalizeCurriculumToken(params.subject);
  const chapterToken = normalizeCurriculumToken(params.chapter);
  const topicToken = normalizeCurriculumToken(params.topic);
  const normalizedSpeech = normalizeSpeechForVideoMatch(params.teacherSpeech);

  if (!subjectToken || !chapterToken || !topicToken || !normalizedSpeech) {
    return null;
  }

  for (const entry of manifest.entries) {
    if (
      entry.classNumber === params.classNumber &&
      entry.subjectSlug === subjectToken &&
      entry.chapterSlug === chapterToken &&
      entry.topicSlug === topicToken &&
      entry.stepIndex === params.stepIndex &&
      (entry.language === params.language || entry.language === "English") &&
      entry.normalizedSpeech === normalizedSpeech
    ) {
      return entry;
    }
  }

  return null;
}

/**
 * Resolves the active subtitle sentence and word index for a given playback timestamp.
 */
export function resolveCueAtTime(
  entry: LessonStepVideoEntry,
  currentTimeSec: number
): { lineIndex: number; wordIndex: number } {
  if (entry.lines.length === 0) {
    return { lineIndex: 0, wordIndex: 0 };
  }

  const t = Math.max(0, currentTimeSec);
  let matchedLine = entry.lines[0];

  for (const line of entry.lines) {
    if (t >= line.startSec) {
      matchedLine = line;
    }
    if (t >= line.startSec && t <= line.endSec) {
      matchedLine = line;
      break;
    }
  }

  let matchedWordIndex = 0;
  for (const word of matchedLine.words) {
    if (t >= word.startSec) {
      matchedWordIndex = word.wordIndex;
    }
    if (t >= word.startSec && t <= word.endSec) {
      matchedWordIndex = word.wordIndex;
      break;
    }
  }

  return {
    lineIndex: matchedLine.lineIndex,
    wordIndex: matchedWordIndex,
  };
}
