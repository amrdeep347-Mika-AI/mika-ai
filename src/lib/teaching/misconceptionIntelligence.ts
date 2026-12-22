import type { LessonLanguage } from "@/lib/curriculum/normalize";
import {
  detectExplicitArithmeticSlip,
  normalizeReasoningForAnalysis,
  resolveAuthoritativeCorrectness,
} from "./diagnosticReasoning";
import {
  normEvidenceSlug,
  verifyServerAssessmentRow,
  type ServerAssessmentEvidencePayload,
  type VerifiableEventRowLike,
} from "./serverEvidenceAttestation";
import type {
  AnswerEvaluationInput,
  DiagnosticAssessment,
  TeachingDecision,
  TeachingEvidenceItem,
} from "./schemas";
import type { AdaptiveStrategyName } from "./adaptiveExplanationSchemas";
import {
  findTopicRelevantMisconceptionEntry,
  getLocalizedText,
  matchMisconceptionByReasoning,
  type MisconceptionCatalogEntry,
} from "./misconceptionCatalog";
import {
  misconceptionDiagnosisResultSchema,
  recurrenceReportSchema,
  type CorrectionStage,
  type EarliestBrokenStep,
  type MisconceptionDiagnosisResult,
  type RecurrenceReport,
  type RecurrenceUrgency,
  type RootCauseCategory,
} from "./misconceptionSchemas";

/**
 * Wave 5.3 — Misconception Intelligence Engine.
 *
 * Strictly reuses Wave 5.1's authoritative grading (`resolveAuthoritativeCorrectness`),
 * conservative 5-state diagnosis (`DiagnosticAssessment`), and W5-06 cryptographic
 * server evidence verification (`verifyServerAssessmentRow`).
 *
 * Core Pedagogical & Security Invariants:
 * 1. NEVER classifies a single unreasoned wrong answer (even confident!) as a
 *    confirmed `conceptual_misunderstanding` — preserves `insufficient_evidence`.
 * 2. Distinguishes all 10 root-cause categories using verifiable linguistic,
 *    mathematical, unit, catalog, and trusted server-history signals.
 * 3. Self-reported understanding ("Yes, I understand", "Samajh aa gaya", "हाँ समझ गया")
 *    NEVER resolves a misconception — requires server-verified `demonstrated_understanding`.
 * 4. Recurrence detection consumes ONLY HMAC-verified `server_verified` assessment
 *    records and ignores ALL client telemetry, unsigned rows, and cross-student rows.
 */

// =============================================================================
// 1. TRILINGUAL SIGNAL DETECTORS (EN / DEVANAGARI HI / HINGLISH)
// =============================================================================

const GUESS_REASONING_RE =
  /\b(guess(?:ed|ing)?|random(?:ly)?|lucky|tukka|fluke|idk|don'?t know|no idea|not sure why|andaza|pata nahi|pata nhi|just picked|randomly picked|blind guess)\b|(?:तुक्का|अंदाज़|अंदाजा|पता नहीं|मालूम नहीं|ऐसे ही चुन)/i;

const LANGUAGE_DIFFICULTY_RE =
  /(?:\b(?:what\s+does\s+.{1,40}\s+mean|meaning\s+of|don'?t\s+understand\s+(?:the\s+)?(?:word|term|question|english|hindi|language|wording)|confus(?:ed|ing)\s+(?:word|term|meaning|vocabulary|wording)|translate|in\s+(?:hindi|english|hinglish)\s+please)\b|(?:का\s*मतलब\s*क्या|अर्थ\s*क्या|शब्द\s*समझ\s*नहीं|प्रश्न\s*(?:की\s*भाषा\s*)?समझ\s*नहीं|हिंदी\s*में\s*बताइए)|\b(?:ka\s+matlab\s+kya|meaning\s+kya\s+hai|word\s+samajh\s+nahi|question\s+(?:ki\s+language\s+)?samajh\s+nahi|hindi\s+mein\s+samjhao|english\s+word\s+confusing)\b)/i;

const READING_MISREAD_RE =
  /(?:\b(?:misread|read\s+(?:it|the\s+question)\s+wrong|thought\s+it\s+asked\s+for|found\s+(?:area|perimeter|voltage|resistance)\s+instead\s+of|answered\s+for\s+the\s+wrong|didn'?t\s+notice\s+(?:the\s+)?(?:not|unit|except))\b|(?:गलत\s*पढ़\s*लिया|सवाल\s*गलत\s*पढ़ा|इकाई\s*ध्यान\s*नहीं|क्षेत्रफल\s*समझ\s*लिया|परिमाप\s*समझ\s*लिया)|\b(?:galat\s+padh\s+liya|question\s+galat\s+padha|unit\s+dhyan\s+nahi|area\s+samajh\s+liya|perimeter\s+samajh\s+liya)\b)/i;

const PROCEDURAL_ORDER_RE =
  /(?:\b(?:wrong\s+order|forgot\s+to\s+(?:flip|change|invert)\s+(?:the\s+)?sign|only\s+(?:subtracted|added|divided|multiplied)\s+(?:on|from)\s+one\s+side|divided\s+before\s+(?:subtracting|adding)|skipped\s+(?:a\s+)?step|didn'?t\s+(?:regroup|borrow|carry)|bodmas|pemdas|order\s+of\s+operations)\b|(?:चिह्न\s*बदलना\s*भूल|केवल\s*एक\s*पक्ष\s*में|पहले\s*भाग\s*कर\s*दिया|हासिल\s*भूल|उधार\s*लेना\s*भूल|क्रम\s*गलत)|\b(?:sign\s+(?:change|flip)\s+karna\s+bhool|ek\s+side\s+se\s+(?:minus|divide)|pehle\s+divide\s+kar\s+diya|carry\s+bhool|borrow\s+bhool|step\s+miss\s+ho\s+gaya)\b)/i;

const CARELESS_SLIP_RE =
  /(?:\b(?:typo|silly\s+mistake|by\s+mistake|accidentally|slipped|clicked\s+wrong|copied\s+wrong|pressed\s+wrong|careless)\b|(?:जल्दी\s*में\s*(?:गलती|चूक)|गलती\s*से\s*(?:लिख|चुन|दब)|टाइपिंग\s*गलती)|\b(?:jaldi\s+mein\s+galat|galti\s+se\s+(?:likh|click|choose)|silly\s+mistake|typo)\b)/i;

const SELF_REPORTED_UNDERSTANDING_RE =
  /^(?:(?:yes|yeah|yep|ok|okay|sure|haan|han|ji|जी|हाँ|हां)[,!\s]*)?(?:(?:i\s+)?(?:understand|understood|got\s+it|get\s+it|make(?:s)?\s+sense|it'?s?\s+clear|all\s+clear|clear\s+now|now\s+i\s+(?:know|understand))|(?:samajh\s+(?:aa\s+)?gaya|samajh\s+gayi|samajh\s+aa\s+gayi|clear\s+hai|ab\s+clear\s+hai|ab\s+samajh\s+gaya|theek\s+hai\s+samajh\s+gaya)|(?:समझ\s*(?:आ\s*)?गया|समझ\s*(?:आ\s*)?गई|अब\s*समझ\s*(?:आ\s*)?गया|स्पष्ट\s*है|क्लियर\s*है))(?:[,!\s.]*(?:now|thanks|thank\s+you|mika|teacher|next|move\s+on|clear\s+hai|aage\s+badho|आगे\s*बढ़ो)){0,4}[.!\s]*$/i;

export function isUnverifiedSelfReportedUnderstanding(text: string): boolean {
  const norm = normalizeReasoningForAnalysis(text);
  if (!norm) return false;
  return SELF_REPORTED_UNDERSTANDING_RE.test(norm);
}

// =============================================================================
// 2. QUANTITY & UNIT-FAMILY MISMATCH INSPECTOR (FOR READING/INTERPRETATION)
// =============================================================================

interface SimpleParsedQuantity {
  value: number;
  unitFamily: string;
  rawUnit: string;
}

function parseValueAndUnit(text: string): SimpleParsedQuantity | null {
  const norm = normalizeReasoningForAnalysis(text)
    .replace(/−/g, "-")
    .replace(/^[a-zA-Z]\s*=\s*/, "")
    .trim();
  const match = norm.match(
    /^(-?\d+(?:\.\d+)?)\s*(°|%|sq\.?\s*cm|square\s*cm|sq\.?\s*m|square\s*m|sq\s*units|square\s*units|cm²|cm2|m²|m2|m\/s²|m\/s2|m\/s|km\/h|ampere?s?|amps?|volts?|ohms?|degrees?|deg|newtons?|joules?|watts?|hertz|cm|mm|km|kg|sec|ω|a|v|m|g|s|n|w|j)?$/i
  );
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const rawUnit = (match[2] ?? "").trim().toLowerCase();
  let unitFamily = "";
  if (rawUnit) {
    if (/^(a|amp|amps|ampere|amperes)$/.test(rawUnit)) unitFamily = "current_A";
    else if (/^(v|volt|volts)$/.test(rawUnit)) unitFamily = "voltage_V";
    else if (/^(ω|ohm|ohms)$/.test(rawUnit)) unitFamily = "resistance_Ohm";
    else if (/^(cm²|cm2|sq\.?\s*cm|square\s*cm|m²|m2|sq\.?\s*m|square\s*m|sq\s*units|square\s*units)$/.test(rawUnit)) unitFamily = "area_sq";
    else if (/^(cm|mm|km|m)$/.test(rawUnit)) unitFamily = "length_1d";
    else if (/^(°|deg|degree|degrees)$/.test(rawUnit)) unitFamily = "angle_deg";
    else if (/^(m\/s²|m\/s2)$/.test(rawUnit)) unitFamily = "accel";
    else if (/^(m\/s|km\/h)$/.test(rawUnit)) unitFamily = "speed";
    else if (/^(n|newton|newtons)$/.test(rawUnit)) unitFamily = "force_N";
    else if (/^(j|joule|joules)$/.test(rawUnit)) unitFamily = "energy_J";
    else if (/^(w|watt|watts)$/.test(rawUnit)) unitFamily = "power_W";
    else unitFamily = rawUnit;
  }
  return { value, unitFamily, rawUnit };
}

function detectUnitMismatchWithRightNumber(
  studentAnswer: string,
  correctAnswer: string
): { value: number; studentUnit: string; expectedUnit: string } | null {
  const s = parseValueAndUnit(studentAnswer);
  const c = parseValueAndUnit(correctAnswer);
  if (!s || !c) return null;
  if (Math.abs(s.value - c.value) >= 1e-6) return null;
  if (s.unitFamily && c.unitFamily && s.unitFamily !== c.unitFamily) {
    return { value: s.value, studentUnit: s.rawUnit, expectedUnit: c.rawUnit };
  }
  return null;
}

const SIMPLE_ARITH_RE =
  /(-?\d+(?:\.\d+)?)\s*([+\-−×x*÷/])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)/g;

function detectWrongOperationOnGivens(params: {
  reasoning: string;
  question: string;
  studentAnswer: string;
  correctAnswer: string;
}): string | null {
  const s = parseValueAndUnit(params.studentAnswer);
  const c = parseValueAndUnit(params.correctAnswer);
  if (!s || !c || Math.abs(s.value - c.value) < 1e-6) return null;

  const qNums = new Set(
    (normalizeReasoningForAnalysis(params.question).match(/\b\d+(?:\.\d+)?\b/g) ?? []).map(Number)
  );
  const normR = normalizeReasoningForAnalysis(params.reasoning);
  SIMPLE_ARITH_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SIMPLE_ARITH_RE.exec(normR)) !== null) {
    const a = Number(match[1]);
    const op = match[2];
    const b = Number(match[3]);
    const claimed = Number(match[4]);
    let actual: number | null = null;
    if (op === "+") actual = a + b;
    else if (op === "-" || op === "−") actual = a - b;
    else if (op === "*" || op === "×" || op.toLowerCase() === "x") actual = a * b;
    else if ((op === "/" || op === "÷") && b !== 0) actual = a / b;

    if (
      actual !== null &&
      Math.abs(actual - claimed) < 1e-6 &&
      Math.abs(actual - s.value) < 1e-6 &&
      Math.abs(actual - c.value) >= 1e-6 &&
      (qNums.size === 0 || qNums.has(a) || qNums.has(b))
    ) {
      return `${a} ${op} ${b} = ${claimed}`;
    }
  }
  return null;
}

// =============================================================================
// 3. EARLIEST BROKEN STEP PINPOINTER
// =============================================================================

function splitReasoningSteps(reasoning: string): string[] {
  const norm = normalizeReasoningForAnalysis(reasoning);
  if (!norm) return [];
  return norm
    .split(/(?:\n+|;+|(?:\s*->\s*|\s*→\s*)|(?:\.\s+)|(?:\b(?:then|so|therefore|phir|isliye)\b)|(?:इसलिए|फिर))/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3)
    .slice(0, 8);
}

function pinpointEarliestBrokenStep(params: {
  rootCause: RootCauseCategory | null;
  reasoning: string;
  language: LessonLanguage;
  arithmeticSlip: string | null;
  wrongOpStep: string | null;
  unitMismatch: { value: number; studentUnit: string; expectedUnit: string } | null;
  matchedEntry: MisconceptionCatalogEntry | null;
  preservedCorrectParts: string[];
}): EarliestBrokenStep {
  const {
    rootCause,
    reasoning,
    language,
    arithmeticSlip,
    wrongOpStep,
    unitMismatch,
    matchedEntry,
    preservedCorrectParts,
  } = params;

  const steps = splitReasoningSteps(reasoning);

  if (rootCause === null) {
    return {
      stepNumber: 1,
      detectedFlaw: null,
      whyItFails:
        language === "Hindi"
          ? "कोई त्रुटि नहीं — छात्र ने सही नियम और तर्क सिद्ध किया है।"
          : language === "Hinglish"
            ? "Koi error nahi — student ne exact rule aur reasoning verify kar diya hai."
            : "No broken step — student verified the underlying concept cleanly.",
      preservedValidStep: preservedCorrectParts[0] ?? null,
    };
  }

  // Locate earliest step matching arithmetic slip, wrong operation, or catalog pattern
  let brokenIdx = -1;
  let detectedFlaw: string | null = null;

  if (arithmeticSlip) {
    brokenIdx = steps.findIndex((s) => Boolean(detectExplicitArithmeticSlip(s)));
    detectedFlaw = `Arithmetic step "${arithmeticSlip}"`;
  } else if (wrongOpStep) {
    brokenIdx = steps.findIndex((s) => s.includes(wrongOpStep.split("=")[0].trim()));
    detectedFlaw = `Applied wrong operation "${wrongOpStep}"`;
  } else if (unitMismatch) {
    brokenIdx = Math.max(0, steps.length - 1);
    detectedFlaw = `Right number (${unitMismatch.value}) with mismatched unit "${unitMismatch.studentUnit}" instead of "${unitMismatch.expectedUnit}"`;
  } else if (matchedEntry) {
    brokenIdx = steps.findIndex((s) =>
      matchedEntry.incorrectReasoningPatterns.some((re) => re.test(s))
    );
    detectedFlaw =
      brokenIdx >= 0
        ? steps[brokenIdx].slice(0, 200)
        : matchedEntry.commonMisconception;
  } else if (rootCause === "procedural_error") {
    brokenIdx = steps.findIndex((s) => PROCEDURAL_ORDER_RE.test(s));
    detectedFlaw =
      brokenIdx >= 0
        ? steps[brokenIdx].slice(0, 200)
        : "Order-of-operations or sign-transformation step broke down.";
  } else if (rootCause === "reading_interpretation_error") {
    detectedFlaw = "Question target quantity or wording was misread.";
  } else if (rootCause === "language_comprehension_difficulty") {
    detectedFlaw = "Key subject term or question wording needs plain-language clarification.";
  } else if (rootCause === "guessing") {
    detectedFlaw = "Answer was chosen by guessing rather than applying a rule.";
  } else if (rootCause === "incorrect_prerequisite") {
    detectedFlaw = "Foundational prerequisite concept broke down before the target step.";
  } else if (rootCause === "careless_mistake") {
    detectedFlaw = "Minor isolated execution slip with sound core method.";
  } else if (rootCause === "conceptual_misunderstanding") {
    detectedFlaw = "Underlying conceptual rule contradicts the NCERT model.";
  } else {
    detectedFlaw = null;
  }

  const stepNumber = brokenIdx >= 0 ? brokenIdx + 1 : 1;
  const preservedValidStep =
    brokenIdx > 0
      ? steps[0].slice(0, 200)
      : preservedCorrectParts[0] ?? null;

  const whyItFails = buildWhyItFailsText({
    rootCause,
    language,
    arithmeticSlip,
    wrongOpStep,
    unitMismatch,
    matchedEntry,
  });

  return {
    stepNumber,
    detectedFlaw,
    whyItFails,
    preservedValidStep,
  };
}

function buildWhyItFailsText(params: {
  rootCause: RootCauseCategory;
  language: LessonLanguage;
  arithmeticSlip: string | null;
  wrongOpStep: string | null;
  unitMismatch: { value: number; studentUnit: string; expectedUnit: string } | null;
  matchedEntry: MisconceptionCatalogEntry | null;
}): string {
  const { rootCause, language, arithmeticSlip, wrongOpStep, unitMismatch, matchedEntry } =
    params;

  if (matchedEntry) {
    return getLocalizedText(matchedEntry.counterexample, language);
  }

  if (rootCause === "calculation_error" && arithmeticSlip) {
    return language === "Hindi"
      ? `आपका नियम सही था, लेकिन केवल इस गणना-कदम में चूक हुई: ${arithmeticSlip}।`
      : language === "Hinglish"
        ? `Aapka method sahi tha, par sirf is calculation step mein slip hua: ${arithmeticSlip}.`
        : `Your setup was on track, but only this arithmetic step broke: ${arithmeticSlip}.`;
  }

  if (rootCause === "reading_interpretation_error" && unitMismatch) {
    return language === "Hindi"
      ? `आपने सही संख्या (${unitMismatch.value}) निकाली, लेकिन इकाई "${unitMismatch.studentUnit}" लिखी जबकि प्रश्न "${unitMismatch.expectedUnit}" पूछ रहा है।`
      : language === "Hinglish"
        ? `Aapne number (${unitMismatch.value}) bilkul sahi nikala, par unit "${unitMismatch.studentUnit}" likh di jabki question "${unitMismatch.expectedUnit}" poochh raha hai.`
        : `You computed the exact number (${unitMismatch.value}), but paired it with "${unitMismatch.studentUnit}" instead of the requested "${unitMismatch.expectedUnit}".`;
  }

  if (rootCause === "misapplied_formula" && wrongOpStep) {
    return language === "Hindi"
      ? `कदम "${wrongOpStep}" की गणना तो ठीक है, लेकिन इस प्रश्न के लिए गलत संक्रिया/सूत्र चुना गया है।`
      : language === "Hinglish"
        ? `Step "${wrongOpStep}" ki calculation sahi hai, par is question ke liye galat formula/operation choose ho gaya hai.`
        : `The arithmetic in "${wrongOpStep}" is valid, but it applies the wrong operation/formula for what this problem asks.`;
  }

  if (rootCause === "language_comprehension_difficulty") {
    return language === "Hindi"
      ? "मुख्य शब्दावली का सरल अर्थ स्पष्ट होते ही प्रश्न का नियम तुरंत समझ आ जाएगा।"
      : language === "Hinglish"
        ? "Key term ka simple meaning clear hote hi question ka rule turant samajh aa jayega."
        : "Clarifying the exact meaning of the key term unlocks the rest of the problem.";
  }

  if (rootCause === "guessing") {
    return language === "Hindi"
      ? "अंदाज़े से उत्तर चुनने पर सही नियम पक्का नहीं होता — एक छोटे कदम से खुद जाँचें।"
      : language === "Hinglish"
        ? "Guess karne se core rule clear nahi hota — ek chhote step se khud verify karte hain."
        : "Guessing bypasses the underlying rule — let's build the answer from one concrete step.";
  }

  if (rootCause === "incorrect_prerequisite") {
    return language === "Hindi"
      ? "इस प्रश्न का पिछला आधारभूत नियम थोड़ा धुँधला है; उसे 1 मिनट दोहराते ही यह कदम आसान हो जाएगा।"
      : language === "Hinglish"
        ? "Is topic ka foundational prerequisite rule thoda weak hai; use 1 minute refresh karte hi yeh step clear ho jayega."
        : "A foundational prerequisite rule underneath this topic needs a quick refresh first.";
  }

  if (rootCause === "procedural_error") {
    return language === "Hindi"
      ? "अवधारणा सही दिशा में है, लेकिन हल करने के चरणों का क्रम या चिह्न-परिवर्तन बीच में बदल गया।"
      : language === "Hinglish"
        ? "Concept sahi track par hai, par solve karne ka step order ya sign-change beech mein slip ho gaya."
        : "The core idea is nearby, but the multi-step transformation order or sign handling broke mid-way.";
  }

  if (rootCause === "careless_mistake") {
    return language === "Hindi"
      ? "यह केवल जल्दी में हुई एक छोटी चूक लगती है — एक बार अपना अंतिम कदम दोबारा जाँच लें।"
      : language === "Hinglish"
        ? "Yeh sirf jaldi mein hua ek isolated slip lagta hai — bas apna last step ek baar re-check kijiye."
        : "This looks like an isolated execution slip rather than a conceptual gap — re-check your final step.";
  }

  if (rootCause === "conceptual_misunderstanding") {
    return language === "Hindi"
      ? "यहाँ प्रयुक्त नियम मुख्य वैज्ञानिक/गणितीय सिद्धांत से मेल नहीं खा रहा है।"
      : language === "Hinglish"
        ? "Yahan use kiya gaya rule core NCERT concept ke saath match nahi kar raha."
        : "The mental model used here conflicts with the governing NCERT concept.";
  }

  return language === "Hindi"
    ? "सटीक कारण जानने से पहले हमें आपका एक सोच-कदम सुनना ज़रूरी है।"
    : language === "Hinglish"
      ? "Exact root cause decide karne se pehle aapka ek reasoning step sunna zaroori hai."
      : "More reasoning evidence is needed before assuming a misconception — share one step of your thinking.";
}

// =============================================================================
// 4. SERVER-VERIFIED RECURRENCE DETECTION (W5-06 CRYPTOGRAPHIC BOUNDARY ONLY)
// =============================================================================

const SESSION_GAP_MS = 30 * 60 * 1000; // 30 minutes separates distinct study sessions

export function countDistinctSessionsFromTimestamps(timestampsMs: number[]): number {
  const valid = timestampsMs.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  let sessions = 1;
  for (let i = 1; i < valid.length; i++) {
    const prevDate = new Date(valid[i - 1]).toISOString().slice(0, 10);
    const currDate = new Date(valid[i]).toISOString().slice(0, 10);
    if (currDate !== prevDate || valid[i] - valid[i - 1] >= SESSION_GAP_MS) {
      sessions += 1;
    }
  }
  return sessions;
}

/**
 * Pure, deterministic recurrence detector operating STRICTLY on cryptographically
 * attested `server_verified` assessment rows verified via `verifyServerAssessmentRow`.
 *
 * Client telemetry rows, forged rows, unsigned rows, and cross-student rows are
 * rejected and counted in `ignoredUnverifiedEventsCount`.
 */
export function detectVerifiedMisconceptionRecurrence(params: {
  rows: ReadonlyArray<VerifiableEventRowLike>;
  userId: string;
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
  misconceptionId?: string | null;
  prerequisiteFocus?: string | null;
}): RecurrenceReport {
  const safeClass = Math.max(1, Math.min(12, Math.round(params.classNumber)));
  const sSlug = normEvidenceSlug(params.subjectSlug) || "general";
  const cSlug = normEvidenceSlug(params.chapterSlug) || "chapter";
  const tSlug = normEvidenceSlug(params.topicSlug) || "topic";
  const conceptKey = `${safeClass}:${sSlug}:${cSlug}:${tSlug}`;

  const seenClientEventIds = new Set<string>();
  const seenTokenIds = new Set<string>();
  const verifiedMatching: ServerAssessmentEvidencePayload[] = [];
  let ignoredUnverifiedEventsCount = 0;

  for (const row of params.rows) {
    const verified = verifyServerAssessmentRow(row, params.userId);
    if (!verified) {
      ignoredUnverifiedEventsCount += 1;
      continue;
    }
    if (seenClientEventIds.has(verified.clientEventId)) continue;
    if (verified.tokenId && seenTokenIds.has(verified.tokenId)) continue;
    seenClientEventIds.add(verified.clientEventId);
    if (verified.tokenId) seenTokenIds.add(verified.tokenId);

    if (
      verified.subjectSlug === sSlug &&
      verified.chapterSlug === cSlug &&
      (verified.topicSlug === tSlug ||
        verified.conceptKey.toLowerCase() === conceptKey.toLowerCase())
    ) {
      verifiedMatching.push(verified);
    }
  }

  let latestResolvedMs = 0;
  for (const ev of verifiedMatching) {
    if (ev.outcomeKind === "verified_mistake_resolved") {
      const ms = Date.parse(ev.occurredAt) || 0;
      if (ms > latestResolvedMs) latestResolvedMs = ms;
    }
  }

  const unresolvedMisses = verifiedMatching.filter((ev) => {
    if (ev.outcomeKind !== "verified_assessment_miss") return false;
    const ms = Date.parse(ev.occurredAt) || 0;
    return latestResolvedMs === 0 || ms > latestResolvedMs;
  });

  const verifiedRecurrenceCount = unresolvedMisses.length;
  const distinctSessionsCount = countDistinctSessionsFromTimestamps(
    unresolvedMisses.map((ev) => Date.parse(ev.occurredAt) || 0)
  );
  const hadHighConfidenceMiss = unresolvedMisses.some((ev) => ev.hadHighConfidenceMiss);
  const isRecurring = verifiedRecurrenceCount >= 2;
  const escalateToPrerequisiteRevision = isRecurring;

  const recommendedRevisionUrgency: RecurrenceUrgency =
    verifiedRecurrenceCount >= 2 || hadHighConfidenceMiss
      ? "critical"
      : verifiedRecurrenceCount === 1
        ? "high"
        : "none";

  return recurrenceReportSchema.parse({
    conceptKey,
    misconceptionId: params.misconceptionId ?? null,
    verifiedRecurrenceCount,
    distinctSessionsCount,
    isRecurring,
    escalateToPrerequisiteRevision,
    prerequisiteFocus: escalateToPrerequisiteRevision
      ? params.prerequisiteFocus ?? null
      : null,
    recommendedRevisionUrgency,
    ignoredUnverifiedEventsCount,
  });
}

// =============================================================================
// 5. MAIN WAVE 5.3 MISCONCEPTION INTELLIGENCE ORCHESTRATOR
// =============================================================================

export interface DiagnoseMisconceptionInput {
  classNumber: number;
  subject: string;
  subjectSlug?: string;
  chapter: string;
  chapterSlug?: string;
  topic: string;
  topicSlug?: string;
  question: string;
  language: LessonLanguage;
  decision: TeachingDecision;
  diagnostic: DiagnosticAssessment | null;
  answerEvaluation?: AnswerEvaluationInput | null;
  /** Authoritative prior unresolved miss count from W5-06 server-verified records ONLY. */
  trustedPriorMissCount?: number | null;
  /** Authoritative distinct sessions across those unresolved verified misses. */
  trustedDistinctMissSessions?: number | null;
  /** Authoritative recent verified accuracy from server-verified records ONLY. */
  trustedRecentAccuracyPct?: number | null;
  /** Number of unverified client events ignored by the trusted loader. */
  ignoredUnverifiedEventsCount?: number;
}

function defaultCorrectiveStrategyForRootCause(
  rootCause: RootCauseCategory | null,
  matchedEntry: MisconceptionCatalogEntry | null
): AdaptiveStrategyName {
  if (matchedEntry) return matchedEntry.correctiveStrategy;
  switch (rootCause) {
    case "conceptual_misunderstanding":
      return "concept_comparison";
    case "incorrect_prerequisite":
      return "step_by_step_scaffolding";
    case "misapplied_formula":
      return "worked_example";
    case "procedural_error":
      return "step_by_step_scaffolding";
    case "calculation_error":
      return "worked_example";
    case "reading_interpretation_error":
      return "concept_comparison";
    case "language_comprehension_difficulty":
      return "simple_explanation";
    case "careless_mistake":
      return "guided_discovery";
    case "guessing":
      return "visual_analogy";
    case "insufficient_evidence":
      return "guided_discovery";
    case null:
      return "guided_discovery";
  }
}

function buildGenericIndependentRetryPrompt(params: {
  language: LessonLanguage;
  topic: string;
  rootCause: RootCauseCategory | null;
}): string | null {
  const { language, topic, rootCause } = params;
  if (rootCause === null) return null;

  if (language === "Hindi") {
    return rootCause === "language_comprehension_difficulty"
      ? `अब अपने आसान शब्दों में "${topic}" का एक छोटा उदाहरण बनाकर दिखाएँ।`
      : `अब बिना सहायता के "${topic}" पर एक नया प्रश्न हल करें और अपना एक नियम-कदम साथ लिखें।`;
  }
  if (language === "Hinglish") {
    return rootCause === "language_comprehension_difficulty"
      ? `Ab apne simple words mein "${topic}" ka ek chhota example bana kar dikhaiye.`
      : `Ab bina hint ke "${topic}" par ek fresh question solve kijiye aur apna ek reasoning step saath likhiye.`;
  }
  return rootCause === "language_comprehension_difficulty"
    ? `Now explain "${topic}" in one plain sentence with a tiny example of your own.`
    : `Now try a fresh question on "${topic}" independently and share the single rule or step that justifies your answer.`;
}

function buildResolutionRule(language: LessonLanguage): string {
  if (language === "Hindi") {
    return "केवल 'हाँ समझ गया' कहने से भ्रम समाप्त नहीं माना जाता — नए प्रश्न पर सही उत्तर और सटीक तर्क सत्यापित होने पर ही समाधान दर्ज होता है।";
  }
  if (language === "Hinglish") {
    return "Sirf 'Haan samajh aa gaya' kehne se misconception resolved nahi hota — fresh question par verified answer aur reasoning dikhane par hi resolve hota hai.";
  }
  return "Claiming 'Yes, I understand' never resolves a misconception — only server-verified demonstrated understanding on an independent check resolves it.";
}

/**
 * Classifies the exact root cause across all 10 Wave 5.3 categories, pinpoints
 * the earliest broken reasoning step, selects an NCERT counterexample &
 * independent retry prompt, and computes server-verified recurrence metadata.
 */
export function diagnoseMisconception(
  input: DiagnoseMisconceptionInput
): MisconceptionDiagnosisResult {
  const safeClass = Math.max(1, Math.min(12, Math.round(input.classNumber)));
  const sSlug = normEvidenceSlug(input.subjectSlug || input.subject) || "general";
  const cSlug = normEvidenceSlug(input.chapterSlug || input.chapter) || "chapter";
  const tSlug = normEvidenceSlug(input.topicSlug || input.topic) || "topic";
  const conceptKey = `${safeClass}:${sSlug}:${cSlug}:${tSlug}`;

  const safeTrustedPrior =
    typeof input.trustedPriorMissCount === "number" &&
    Number.isFinite(input.trustedPriorMissCount)
      ? Math.max(0, Math.floor(input.trustedPriorMissCount))
      : 0;
  const safeDistinctSessions =
    typeof input.trustedDistinctMissSessions === "number" &&
    Number.isFinite(input.trustedDistinctMissSessions)
      ? Math.max(0, Math.floor(input.trustedDistinctMissSessions))
      : safeTrustedPrior > 0
        ? 1
        : 0;
  const ignoredUnverifiedEventsCount = Math.max(
    0,
    Math.floor(input.ignoredUnverifiedEventsCount ?? 0)
  );

  const rawReasoning = (input.answerEvaluation?.studentReasoning ?? "").trim();
  const normalizedReasoning = normalizeReasoningForAnalysis(rawReasoning);
  const normalizedQuestion = normalizeReasoningForAnalysis(input.question);
  const combinedStudentText = normalizedReasoning || normalizedQuestion;

  const evalCorrectness = input.answerEvaluation
    ? resolveAuthoritativeCorrectness(input.answerEvaluation)
    : null;
  const isAuthoritativelyWrong = evalCorrectness ? !evalCorrectness.isCorrect : false;

  const selfReportInReasoning = isUnverifiedSelfReportedUnderstanding(rawReasoning);
  const selfReportInQuestion = isUnverifiedSelfReportedUnderstanding(input.question);
  const selfReportedUnderstandingRejected =
    input.decision.misconceptionState !== "demonstrated_understanding" &&
    (selfReportInReasoning ||
      (selfReportInQuestion &&
        (safeTrustedPrior > 0 || Boolean(input.answerEvaluation))));

  const evidence: TeachingEvidenceItem[] = [
    ...(input.diagnostic?.evidence ?? input.decision.evidence).slice(0, 6),
  ];

  if (selfReportedUnderstandingRejected) {
    evidence.push({
      signal: "self_reported_understanding_not_proof",
      weight: "cautionary",
      detail:
        "Student claimed understanding without verified working or reasoning; independent verification remains required.",
    });
  }

  // Match curated NCERT misconception library ONLY on actual flawed reasoning
  const reasoningMatchedEntry =
    input.decision.misconceptionState !== "demonstrated_understanding"
      ? matchMisconceptionByReasoning({
          normalizedReasoning: combinedStudentText,
          question: input.answerEvaluation?.question ?? input.question,
          subject: input.subject,
          chapter: input.chapter,
          topic: input.topic,
          classNumber: safeClass,
        })
      : null;

  // Topic-relevant catalog entry (used ONLY for scaffolding when recurrence or
  // confirmed/likely diagnosis is ALREADY established — never fabricates a flaw!)
  const topicRelevantEntry =
    reasoningMatchedEntry ??
    (safeTrustedPrior >= 2 ||
    input.decision.misconceptionState === "confirmed_misconception" ||
    input.decision.misconceptionState === "likely_misconception"
      ? findTopicRelevantMisconceptionEntry({
          subject: input.subject,
          chapter: input.chapter,
          topic: input.topic,
          question: input.answerEvaluation?.question ?? input.question,
          classNumber: safeClass,
        })
      : null);

  const arithmeticSlip =
    normalizedReasoning.length >= 3
      ? detectExplicitArithmeticSlip(normalizedReasoning)
      : null;
  const unitMismatch =
    input.answerEvaluation && isAuthoritativelyWrong
      ? detectUnitMismatchWithRightNumber(
          input.answerEvaluation.studentAnswer,
          input.answerEvaluation.correctAnswer
        )
      : null;
  const wrongOpStep =
    input.answerEvaluation && isAuthoritativelyWrong && normalizedReasoning.length >= 3
      ? detectWrongOperationOnGivens({
          reasoning: normalizedReasoning,
          question: input.answerEvaluation.question,
          studentAnswer: input.answerEvaluation.studentAnswer,
          correctAnswer: input.answerEvaluation.correctAnswer,
        })
      : null;

  // =========================================================================
  // 10-CATEGORY ROOT-CAUSE CLASSIFICATION (STRICT CONSERVATIVE HIERARCHY)
  // =========================================================================
  let rootCauseCategory: RootCauseCategory | null = "insufficient_evidence";
  let confidence: "low" | "moderate" | "high" = input.decision.diagnosisConfidence;
  let hasActiveMisconception = true;
  let stage: CorrectionStage = "probe_missing_evidence";

  // Case 0: Server-verified demonstrated understanding -> resolved, NO active error!
  if (input.decision.misconceptionState === "demonstrated_understanding") {
    rootCauseCategory = null;
    confidence = "high";
    hasActiveMisconception = false;
    stage = "resolved_verified";
    evidence.push({
      signal: "verified_understanding_resolves_error",
      weight: "strong",
      detail:
        "Server-verified demonstrated understanding confirms concept grasp with no active misconception.",
    });
  }
  // Case 1: Explicit guessing
  else if (
    (normalizedReasoning.length > 0 && GUESS_REASONING_RE.test(normalizedReasoning)) ||
    (!input.answerEvaluation && GUESS_REASONING_RE.test(normalizedQuestion))
  ) {
    rootCauseCategory = "guessing";
    confidence = "high";
    stage = "probe_missing_evidence";
    evidence.push({
      signal: "explicit_guessing_detected",
      weight: "strong",
      detail: "Student explicitly stated they guessed without applying a conceptual rule.",
    });
  }
  // Case 2: Explicit language / vocabulary comprehension difficulty (no conceptual rejection)
  else if (
    LANGUAGE_DIFFICULTY_RE.test(combinedStudentText) &&
    !reasoningMatchedEntry
  ) {
    rootCauseCategory = "language_comprehension_difficulty";
    confidence = "moderate";
    stage = "guided_correction";
    evidence.push({
      signal: "language_or_vocabulary_barrier",
      weight: "strong",
      detail: "Student signaled unfamiliar vocabulary or question wording rather than rejecting the concept.",
    });
  }
  // Case 3: Explicit calculation error with sound conceptual setup
  else if (
    arithmeticSlip &&
    !reasoningMatchedEntry &&
    !wrongOpStep
  ) {
    rootCauseCategory = "calculation_error";
    confidence = "high";
    stage = "pinpoint_earliest_step";
    evidence.push({
      signal: "explicit_calculation_error",
      weight: "strong",
      detail: `Detected arithmetic error (${arithmeticSlip}) inside otherwise sound approach.`,
    });
  }
  // Case 4: Reading / interpretation / unit-family mismatch
  else if (
    unitMismatch ||
    (normalizedReasoning.length > 0 && READING_MISREAD_RE.test(normalizedReasoning)) ||
    reasoningMatchedEntry?.defaultRootCause === "reading_interpretation_error"
  ) {
    rootCauseCategory = "reading_interpretation_error";
    confidence = unitMismatch || reasoningMatchedEntry ? "high" : "moderate";
    stage = "pinpoint_earliest_step";
    evidence.push({
      signal: unitMismatch ? "unit_family_mismatch" : "reading_interpretation_slip",
      weight: "strong",
      detail: unitMismatch
        ? `Numeric value (${unitMismatch.value}) is right, but unit "${unitMismatch.studentUnit}" mismatches expected "${unitMismatch.expectedUnit}".`
        : "Student misread the requested target quantity or reference feature.",
    });
  }
  // Case 5: Curated NCERT Misconception Library direct match (EN / HI / Hinglish)
  else if (reasoningMatchedEntry) {
    rootCauseCategory = reasoningMatchedEntry.defaultRootCause;
    confidence = "high";
    stage = "counterexample_and_demo";
    evidence.push({
      signal: `ncert_misconception_match:${reasoningMatchedEntry.id}`,
      weight: "strong",
      detail: `Reasoning matched NCERT misconception "${reasoningMatchedEntry.concept}" (${reasoningMatchedEntry.ncertSourceRef}).`,
    });
  }
  // Case 6: Dynamic formula misapplication (valid arithmetic with wrong operation on givens)
  else if (wrongOpStep) {
    rootCauseCategory = "misapplied_formula";
    confidence = "high";
    stage = "counterexample_and_demo";
    evidence.push({
      signal: "wrong_operation_applied_to_givens",
      weight: "strong",
      detail: `Student executed valid arithmetic "${wrongOpStep}" using the wrong operation/formula for this question.`,
    });
  }
  // Case 7: Explicit multi-step procedural error (order of operations, sign flip, regrouping)
  else if (
    normalizedReasoning.length > 0 &&
    PROCEDURAL_ORDER_RE.test(normalizedReasoning)
  ) {
    rootCauseCategory = "procedural_error";
    confidence = "moderate";
    stage = "pinpoint_earliest_step";
    evidence.push({
      signal: "procedural_step_breakdown",
      weight: "strong",
      detail: "Student reasoning indicates a step-ordering, sign-transposition, or regrouping breakdown.",
    });
  }
  // Case 8: Verified Prerequisite Gap (STRICTLY gated by trusted server evidence!)
  else if (
    input.decision.requiresPrerequisiteRevision &&
    (safeTrustedPrior >= 2 ||
      input.decision.misconceptionState === "confirmed_misconception")
  ) {
    rootCauseCategory = "incorrect_prerequisite";
    confidence = safeTrustedPrior >= 2 ? "high" : "moderate";
    stage = "counterexample_and_demo";
    evidence.push({
      signal: "verified_prerequisite_gap",
      weight: "strong",
      detail: `Prerequisite foundation gap backed by ${safeTrustedPrior} server-verified prior miss(es).`,
    });
  }
  // Case 9: Confirmed/likely conceptual misconception from NCERT trap or verified repeated misses
  else if (
    input.decision.misconceptionState === "confirmed_misconception" ||
    Boolean(input.diagnostic?.matchedNcertMistakeText) ||
    (input.decision.misconceptionState === "likely_misconception" &&
      safeTrustedPrior >= 2)
  ) {
    rootCauseCategory = "conceptual_misunderstanding";
    confidence =
      input.decision.misconceptionState === "confirmed_misconception"
        ? "high"
        : "moderate";
    stage = "counterexample_and_demo";
    evidence.push({
      signal: "conceptual_misunderstanding_confirmed",
      weight: "strong",
      detail:
        input.diagnostic?.matchedNcertMistakeText ??
        `Recurring verified struggle (${safeTrustedPrior} trusted misses) indicates a conceptual gap.`,
    });
  }
  // Case 10: Isolated careless mistake (ONLY when zero prior verified misses!)
  else if (
    safeTrustedPrior === 0 &&
    (input.decision.misconceptionState === "possible_careless_error" ||
      (normalizedReasoning.length > 0 && CARELESS_SLIP_RE.test(normalizedReasoning)) ||
      (isAuthoritativelyWrong &&
        typeof input.trustedRecentAccuracyPct === "number" &&
        input.trustedRecentAccuracyPct >= 80 &&
        (input.diagnostic?.preservedCorrectParts.length ?? 0) > 0))
  ) {
    rootCauseCategory = "careless_mistake";
    confidence = "moderate";
    stage = "pinpoint_earliest_step";
    evidence.push({
      signal: "isolated_careless_slip",
      weight: "supporting",
      detail: "Isolated slip with zero prior verified topic misses; avoid over-diagnosing as conceptual.",
    });
  }
  // Case 11: Safe Conservative Default — Insufficient Evidence
  else {
    rootCauseCategory = "insufficient_evidence";
    confidence = "low";
    hasActiveMisconception =
      Boolean(input.answerEvaluation) ||
      safeTrustedPrior > 0 ||
      selfReportedUnderstandingRejected;
    stage = selfReportedUnderstandingRejected
      ? "independent_retry_required"
      : "probe_missing_evidence";
  }

  // If student claimed "Yes, I understand" without verified proof, keep stage at
  // independent_retry_required so Mika always demands fresh proof before resolution.
  if (selfReportedUnderstandingRejected && !isAuthoritativelyWrong) {
    stage = "independent_retry_required";
  }

  // Pinpoint earliest broken reasoning step
  const pinpointedStep = pinpointEarliestBrokenStep({
    rootCause: rootCauseCategory,
    reasoning: rawReasoning,
    language: input.language,
    arithmeticSlip,
    wrongOpStep,
    unitMismatch,
    matchedEntry: reasoningMatchedEntry,
    preservedCorrectParts: input.decision.preservedCorrectParts,
  });

  // Build corrective strategy & localized counterexample / retry prompt
  const effectiveEntry = reasoningMatchedEntry ?? topicRelevantEntry;
  const correctiveStrategy = defaultCorrectiveStrategyForRootCause(
    rootCauseCategory,
    effectiveEntry
  );

  const counterexample =
    rootCauseCategory === null
      ? null
      : effectiveEntry &&
          (rootCauseCategory === "conceptual_misunderstanding" ||
            rootCauseCategory === "misapplied_formula" ||
            rootCauseCategory === "procedural_error" ||
            rootCauseCategory === "reading_interpretation_error" ||
            rootCauseCategory === "incorrect_prerequisite")
        ? getLocalizedText(effectiveEntry.counterexample, input.language)
        : null;

  const independentRetryPrompt =
    rootCauseCategory === null
      ? null
      : effectiveEntry
        ? getLocalizedText(effectiveEntry.independentRetryPrompt, input.language)
        : buildGenericIndependentRetryPrompt({
            language: input.language,
            topic: input.topic,
            rootCause: rootCauseCategory,
          });

  // Compute server-verified recurrence report from trusted counters ONLY
  const effectiveVerifiedRecurrenceCount =
    input.decision.misconceptionState === "demonstrated_understanding"
      ? 0
      : safeTrustedPrior;
  const isRecurring = effectiveVerifiedRecurrenceCount >= 2;
  const recommendedRevisionUrgency: RecurrenceUrgency =
    effectiveVerifiedRecurrenceCount >= 2
      ? "critical"
      : effectiveVerifiedRecurrenceCount === 1
        ? "high"
        : "none";

  const recurrence: RecurrenceReport = recurrenceReportSchema.parse({
    conceptKey,
    misconceptionId: effectiveEntry?.id ?? null,
    verifiedRecurrenceCount: effectiveVerifiedRecurrenceCount,
    distinctSessionsCount:
      effectiveVerifiedRecurrenceCount > 0 ? safeDistinctSessions : 0,
    isRecurring,
    escalateToPrerequisiteRevision: isRecurring,
    prerequisiteFocus: isRecurring
      ? effectiveEntry?.prerequisiteConcept ??
        input.decision.prerequisiteTarget?.conceptLabel ??
        null
      : null,
    recommendedRevisionUrgency,
    ignoredUnverifiedEventsCount,
  });

  return misconceptionDiagnosisResultSchema.parse({
    version: "5.3",
    hasActiveMisconception,
    rootCauseCategory,
    confidence,
    alignedWave51State: input.decision.misconceptionState,
    matchedMisconceptionId: effectiveEntry?.id ?? null,
    matchedConcept: effectiveEntry?.concept ?? null,
    selfReportedUnderstandingRejected,
    evidence: evidence.slice(0, 12),
    correctionPlan: {
      stage,
      pinpointedStep,
      counterexample,
      correctConceptualModel:
        rootCauseCategory === null
          ? null
          : effectiveEntry?.correctConceptualModel ?? null,
      correctiveStrategy,
      recommendedSimulationId:
        rootCauseCategory === null
          ? null
          : effectiveEntry?.recommendedSimulationId ?? null,
      independentRetryPrompt,
      selfReportCannotResolve: true,
      resolutionRule: buildResolutionRule(input.language),
    },
    recurrence,
    language: input.language,
  });
}

/**
 * Formats Wave 5.3 Misconception Intelligence directives for Gemini prompt injection
 * inside `buildAdaptiveExplanationPromptBlock()`.
 */
export function buildMisconceptionPromptBlock(
  diagnosis: MisconceptionDiagnosisResult
): string {
  if (!diagnosis.hasActiveMisconception && diagnosis.rootCauseCategory === null) {
    return `
Wave 5.3 Misconception Intelligence:
- Status: Verified understanding — no active misconception detected. Reinforce the exact rule concisely and offer a gentle transfer challenge.`;
  }

  const { correctionPlan, recurrence } = diagnosis;
  return `
Wave 5.3 Misconception Intelligence (MUST FOLLOW STRICTLY):
- Root-Cause Category: ${diagnosis.rootCauseCategory ?? "insufficient_evidence"} (confidence: ${diagnosis.confidence}, aligned Wave 5.1 state: ${diagnosis.alignedWave51State})${
    diagnosis.matchedConcept ? ` — NCERT Concept: "${diagnosis.matchedConcept}"` : ""
  }
- Correction Stage: ${correctionPlan.stage}
- Earliest Broken Step (#${correctionPlan.pinpointedStep.stepNumber}): ${
    correctionPlan.pinpointedStep.detectedFlaw ?? "Not yet revealed — ask ONE focused diagnostic step."
  }
  * Preserved Valid Thinking: ${correctionPlan.pinpointedStep.preservedValidStep ?? "Affirm the student's effort warmly."}
  * Why That Step Fails: ${correctionPlan.pinpointedStep.whyItFails}
${
  correctionPlan.counterexample
    ? `- Concrete Counterexample (USE THIS TO DISPROVE THE TRAP): ${correctionPlan.counterexample}\n`
    : ""
}${
    correctionPlan.correctConceptualModel
      ? `- NCERT Correct Conceptual Model: ${correctionPlan.correctConceptualModel}\n`
      : ""
  }${
    correctionPlan.independentRetryPrompt
      ? `- Independent Retry Check (DO NOT skip; require fresh independent reasoning): ${correctionPlan.independentRetryPrompt}\n`
      : ""
  }- Resolution Guard: ${correctionPlan.resolutionRule}${
    diagnosis.selfReportedUnderstandingRejected
      ? " [Student claimed understanding without proof — politely ask them to prove it on the fresh retry!]"
      : ""
  }${
    recurrence.isRecurring
      ? `\n- Verified Recurrence Alert: ${recurrence.verifiedRecurrenceCount} server-verified misses across ${recurrence.distinctSessionsCount} session(s). Escalate prerequisite foundation${recurrence.prerequisiteFocus ? ` (${recurrence.prerequisiteFocus})` : ""} and schedule critical revision.`
      : ""
  }
`;
}
