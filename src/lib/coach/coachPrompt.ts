import { z } from "zod";
import { sanitizePromptInput } from "@/lib/security/request";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type {
  CoachFactSheet,
  VerifiedCoachMemorySummary,
} from "./deterministicCoach";

export const coachFactSheetSchema = z
  .object({
    firstName: z.string().trim().min(1).max(40),
    classNumber: z.number().int().min(1).max(12),
    boardLabel: z.string().trim().min(2).max(20),
    timeZone: z.string().trim().min(2).max(60),
    studentDateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    totalStudiedTopics: z.number().int().min(0).max(5000),
    masteredCount: z.number().int().min(0).max(5000),
    demonstratedCount: z.number().int().min(0).max(5000),
    needsSupportCount: z.number().int().min(0).max(5000),
    overallAccuracyPct: z.number().int().min(0).max(100).nullable(),
    currentStreakDays: z.number().int().min(0).max(3650),
    activeDaysLast7: z.number().int().min(0).max(7),
    dueRevisionsCount: z.number().int().min(0).max(500),
    forgottenRiskCount: z.number().int().min(0).max(500),
    highConfidenceTrapCount: z.number().int().min(0).max(500),
    topStrengthLabel: z.string().max(200).nullable(),
    topStrengthEvidence: z.string().max(320).nullable(),
    topWeaknessLabel: z.string().max(200).nullable(),
    topWeaknessEvidence: z.string().max(320).nullable(),
    primaryActionTitle: z.string().max(220).nullable(),
    primaryActionReason: z.string().max(400).nullable(),
    dailyGoalSummary: z.string().max(240),
    improvementDeltaPct: z.number().int().min(-100).max(100).nullable(),
    revisionGainPct: z.number().int().min(-100).max(100).nullable(),
    preferredStrategyLabel: z.string().max(80).nullable().optional(),
  })
  .strict();

export const coachApiRequestSchema = z
  .object({
    mode: z.enum(["briefing", "question"]),
    language: z.enum(["English", "Hindi", "Hinglish"]).default("English"),
    profileFingerprint: z.string().trim().min(4).max(40),
    question: z.string().trim().min(2).max(600).optional(),
    factSheet: coachFactSheetSchema,
  })
  .strict();

export const geminiCoachNarrativeSchema = z.object({
  greeting: z.string().min(5).max(220),
  todayFocusSummary: z.string().min(10).max(420),
  strengthSpotlight: z.string().min(10).max(340),
  growthAreaCoaching: z.string().min(10).max(340),
  planAdjustmentNote: z.string().min(10).max(340),
  coachAnswer: z.string().max(700).optional(),
});

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /(?:\+?\d[\d\s\-()]{7,}\d)/g;

export function stripAccidentalPii(text: string): string {
  return text.replace(EMAIL_RE, "[redacted]").replace(PHONE_RE, "[redacted]");
}

function cleanField(value: string, maxLen: number): string {
  return stripAccidentalPii(sanitizePromptInput(value)).slice(0, maxLen);
}

export function buildStudyCoachPrompt(params: {
  factSheet: CoachFactSheet;
  language: LessonLanguage;
  mode: "briefing" | "question";
  question?: string;
  verifiedMemory?: VerifiedCoachMemorySummary | null;
}): string {
  const { factSheet, language, mode, question, verifiedMemory } = params;

  const safeFactSheet: CoachFactSheet = {
    ...factSheet,
    firstName: cleanField(factSheet.firstName, 32),
    topStrengthLabel: factSheet.topStrengthLabel
      ? cleanField(factSheet.topStrengthLabel, 180)
      : null,
    topStrengthEvidence: factSheet.topStrengthEvidence
      ? cleanField(factSheet.topStrengthEvidence, 260)
      : null,
    topWeaknessLabel: factSheet.topWeaknessLabel
      ? cleanField(factSheet.topWeaknessLabel, 180)
      : null,
    topWeaknessEvidence: factSheet.topWeaknessEvidence
      ? cleanField(factSheet.topWeaknessEvidence, 260)
      : null,
    primaryActionTitle: factSheet.primaryActionTitle
      ? cleanField(factSheet.primaryActionTitle, 200)
      : null,
    primaryActionReason: factSheet.primaryActionReason
      ? cleanField(factSheet.primaryActionReason, 320)
      : null,
    dailyGoalSummary: cleanField(factSheet.dailyGoalSummary, 220),
  };

  const languageDirective =
    language === "Hindi"
      ? "Write every response field naturally in clear, encouraging Devanagari Hindi suitable for an Indian CBSE student."
      : language === "Hinglish"
        ? "Write every response field naturally in friendly, clear Hinglish (Romanized Hindi mixed naturally with English academic terms) suitable for an Indian CBSE student."
        : "Write every response field in warm, clear, concise Indian English suitable for a CBSE student.";

  const safeQuestion = question ? cleanField(question, 550) : "";

  return [
    "You are Professor Mika, a calm, trustworthy AI Study Coach for an Indian CBSE student.",
    languageDirective,
    "STRICT HONESTY & EVIDENCE SEPARATION RULES:",
    "1. Cite ONLY numbers, topics, and facts present in <server_verified_memory> or <fact_sheet> below.",
    "2. Treat <server_verified_memory> as AUTHORITATIVE observed assessment facts; treat <fact_sheet> as client-side activity summary and NEVER call client-only claims 'server-verified mastery' if <server_verified_memory> shows zero verified strengths or active recurring difficulties.",
    "3. Treat tentativePreferredStrategies in <server_verified_memory> strictly as tentative preferences, never permanent labels.",
    "4. If totalStudiedTopics is 0 and observedFactCount is 0, honestly welcome the student as a beginner instead of giving fake praise.",
    "5. Keep every field concise (1-2 sentences), calm, specific, and motivating without hype or artificial XP language.",
    "6. Output ONLY valid JSON matching the exact schema keys: greeting, todayFocusSummary, strengthSpotlight, growthAreaCoaching, planAdjustmentNote" +
      (mode === "question" ? ", coachAnswer" : "") +
      ".",
    "",
    "<server_verified_memory>",
    JSON.stringify(
      verifiedMemory ?? {
        hasVerifiedMemory: false,
        observedFactCount: 0,
        verifiedStrengths: [],
        confirmedRecurringDifficulties: [],
        verifiedWeaknesses: [],
        tentativePreferredStrategies: [],
      }
    ),
    "</server_verified_memory>",
    "",
    "<fact_sheet>",
    JSON.stringify(safeFactSheet),
    "</fact_sheet>",
    mode === "question" && safeQuestion
      ? `\n<student_planning_question>\n${safeQuestion}\n</student_planning_question>\nAnswer the student's planning question directly in coachAnswer using their verified fact sheet.`
      : "\nGenerate the student's daily proactive study briefing.",
  ].join("\n");
}
