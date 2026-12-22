import type { CommonMistake } from "@/lib/ai/types";
import type { LessonLanguage } from "@/lib/curriculum/normalize";
import { findDiscriminativeNcertMistake } from "@/lib/intelligence/adaptiveEngine";
import type { MisconceptionDiagnosticHint } from "@/lib/ai/adaptiveTutor";
import {
  diagnosticAssessmentSchema,
  type AnswerEvaluationInput,
  type DiagnosticAssessment,
  type MisconceptionState,
  type TeachingEvidenceItem,
} from "./schemas";

// =============================================================================
// 1. LANGUAGE-AWARE NORMALIZATION (ENGLISH, DEVANAGARI HINDI, ROMANIZED HINGLISH)
// =============================================================================

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

/**
 * Normalizes Unicode NFC and converts Devanagari numerals (०-९) into ASCII digits
 * so equations, fractions, and numeric comparisons work identically across scripts.
 */
export function normalizeReasoningForAnalysis(text: string): string {
  const nfc = text.normalize("NFC");
  let out = "";
  for (let i = 0; i < nfc.length; i++) {
    const idx = DEVANAGARI_DIGITS.indexOf(nfc[i]);
    out += idx >= 0 ? String(idx) : nfc[i];
  }
  return out.replace(/\s+/g, " ").trim();
}

const FORMULA_AND_NUMBER_RE =
  /(?:[A-Za-z]\s*=\s*[A-Za-z0-9²³+\-*/·×().\s]{1,22})|(?:\b\d+\s*\/\s*\d+\b)|(?:\b\d+(?:\.\d+)?\s*(?:°|%|cm²|m²|Ω|(?:sq\s*units|cm|mm|km|kg|g|m\/s²|m\/s|kJ|Hz|V|A|N|W|J)\b))|(?:\b\d+x\s*[+\-]\s*\d+\s*=\s*\d+\b)/gi;

/**
 * Extracts formulas, fractions, equations, and numerical values with units so
 * diagnostic prompts and language switches preserve exact educational accuracy.
 */
export function extractPreservedFormulasAndNumbers(text: string): string[] {
  const normalized = normalizeReasoningForAnalysis(text);
  const matches = normalized.match(FORMULA_AND_NUMBER_RE) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (cleaned.length >= 2 && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
    }
    if (out.length >= 8) break;
  }
  return out;
}

// =============================================================================
// 2. NON-INFORMATIVE REASONING FILTERS (W5-02 + W5-03 TRILINGUAL)
// =============================================================================

const GUESS_RE =
  /\b(guess(?:ed|ing)?|random(?:ly)?|lucky|tukka|fluke|idk|don'?t know|no idea|not sure why|andaza|pata nahi|pata nhi|just picked|randomly picked|blind guess)\b|(?:तुक्का|अंदाज़|अंदाजा|पता नहीं|मालूम नहीं|ऐसे ही चुन)/i;

const ROTE_OR_MEMORY_ONLY_RE =
  /\b(remember(?:ed)?\s+it|memoriz\w*|memorised|ratta|by heart|teacher (?:said|told)|book said|saw it before|yaad tha|yaad kiya|ratta mara|sir ne bataya|ma'?am ne bataya)\b|(?:याद था|याद किया|रट लिया|रट्टा|किताब में पढ़ा था|टीचर ने बताया था)/i;

const VAGUE_META_ONLY_RE =
  /^(?:(?:i\s+)?(?:just\s+)?(?:thought about it|thought so|solved it|calculated it|worked it out|checked it|knew it|felt right|it makes sense|seems right|looks right|did it in my head|because it is right|because it'?s correct|it is the answer|maine socha|soch kar kiya|soch ke kiya|bas laga sahi hai|mujhe laga sahi hai|sahi lag raha tha)|(?:मैंने सोचा|सोचकर किया|सोच के किया|बस लगा सही है|मुझे सही लगा|हल किया|गणना की))[.!?\s]*$/i;

const FORMULA_NAME_ONLY_RE =
  /^(?:(?:because\s+)?(?:i\s+)?(?:just\s+)?(?:used|applied|followed|by|using|from)\s+(?:the\s+)?(?:formula|rule|equation|law|theorem|method|ohm'?s law|pythagoras theorem|area formula|perimeter formula|newton'?s law)|(?:because\s+)?(?:ohm'?s law|the formula|the rule|formula)\s+is\s+[A-Za-z]{1,6}\s*=\s*[A-Za-z0-9·×*/+\-()\s]{1,14}|(?:because|by|using|from)?\s*[A-Za-z]{1,6}\s*=\s*[A-Za-z·×*/+\-()\s]{1,14}|(?:formula|rule|method)\s+(?:lagaya|use kiya|se kiya|se nikala)|(?:maine\s+)?(?:formula|rule)\s+(?:lagaya|use kiya)|(?:मैंने\s+)?(?:सूत्र|फॉर्मूला|नियम)\s*(?:लगाया|से किया|उपयोग किया))[.!?\s]*$/i;

// =============================================================================
// 3. TRILINGUAL CONCEPTUAL MISCONCEPTION & PROCEDURAL SLIP PATTERNS (W5-03)
// =============================================================================

const FLAWED_REASONING_PATTERNS: ReadonlyArray<{
  id: string;
  pattern: RegExp;
  label: string;
}> = [
  {
    id: "fraction_bigger_denominator",
    pattern:
      /(?:\b(?:bigger|larger|greater)\s+denominator\s+(?:means|is|makes|gives)\s+(?:a\s+)?(?:bigger|larger|greater)\b|\b(?:4|6|8|10)\s*(?:is|>)\s*(?:bigger|larger|greater)\s+than\s+(?:2|3|4|5)\s*(?:so|therefore|hence)\s*(?:1\/(?:4|6|8|10)|it is (?:bigger|larger))\b|(?:बड़ा\s*हर|हर\s*बड़ा).*(?:बड़ा\s*(?:भिन्न|हिस्सा|टुकड़ा)|ज़्यादा\s*बड़ा)|(?:4|6|8|10).*(?:2|3|4|5)\s*से\s*बड़ा.*(?:1\/(?:4|6|8|10)|बड़ा\s*(?:भिन्न|हिस्सा|टुकड़ा))|\b(?:bada\s+denominator|denominator\s+bada|har\s+bada).*(?:bada\s+(?:fraction|hissa|tukda|slice)|zyada\s+bada)\b|\b(?:4|6|8|10).*(?:2|3|4|5)\s+se\s+bada.*(?:1\/(?:4|6|8|10)|bada\s+(?:fraction|hissa|tukda))\b)/i,
    label: "confusing a larger denominator with a larger fraction piece",
  },
  {
    id: "fraction_add_denominators",
    pattern:
      /(?:\badd(?:ed|ing)?\s+(?:both\s+)?(?:the\s+)?denominators?\b|\bdenominator\s*\+\s*denominator\b|(?:दोनों\s*हर(?:ों)?|नीचे\s*वाले\s*(?:अंक|नंबर|हर))\s*(?:को\s*)?जोड़|\b(?:dono\s+denominators?|niche\s+wale\s+(?:number|har))\s*(?:ko\s*)?(?:jod|add)\b)/i,
    label: "adding denominators directly instead of using equal-sized parts",
  },
  {
    id: "electricity_current_consumed",
    pattern:
      /(?:\bcurrent\s+(?:is\s+|gets\s+)?(?:used up|consumed|finishes|runs out)\b|(?:विद्युत\s*धारा|धारा|करंट).*(?:खर्च|खत्म|समाप्त)\s*हो\s*जात|\bcurrent\s+.*(?:khatam|kharch|consume|use up)\s+ho\s+jat\w*\b)/i,
    label: "assuming electric current is consumed as it passes through a circuit",
  },
  {
    id: "electricity_ohms_law_multiply_v_r",
    pattern:
      /(?:\b(?:multiplied|multiply)\s+(?:voltage|v)\s+(?:and|by|with)\s+(?:resistance|r)\s+(?:to\s+find|for)\s+(?:current|i)\b|\bi\s*=\s*v\s*[×*x]\s*r\b|(?:धारा|करंट)\s*(?:निकालने\s*के\s*लिए|के\s*लिए).*(?:वोल्टेज|विभवांतर).*(?:प्रतिरोध).*गुणा|\b(?:current|i)\s+(?:ke\s+liye|nikalne\s+ke\s+liye).*(?:voltage|v).*(?:resistance|r).*(?:multiply|guna)\b)/i,
    label: "multiplying voltage and resistance instead of dividing I = V / R",
  },
  {
    id: "perimeter_area_swap",
    pattern:
      /(?:\bperimeter\s*=\s*(?:l\s*[×*x]\s*w|length\s*[×*x]\s*width|length\s+times\s+width)\b|\b(?:multiply|multiplied)\s+length\s+and\s+width\s+for\s+perimeter\b|(?:परिमाप).*(?:लंबाई).*(?:चौड़ाई).*गुणा|(?:परिमाप\s*के\s*लिए).*गुणा|\bperimeter\s+(?:ke\s+liye|ka\s+formula).*(?:length.*width.*(?:multiply|guna)|l\s*[×*x]\s*w)\b)/i,
    label: "using the area formula (L × W) instead of summing boundary sides for perimeter",
  },
  {
    id: "gravity_heavier_falls_faster",
    pattern:
      /(?:\bheavier\s+(?:objects?\s+)?fall(?:s)?\s+faster\b|(?:भारी\s*(?:वस्तु|चीज़|पिंड)).*(?:तेज़|जल्दी)\s*गिर|\b(?:bhari\s+(?:cheez|object|vastu)).*(?:tez|jaldi)\s+gir\w*\b)/i,
    label: "assuming heavier objects inherently accelerate faster under gravity alone",
  },
  {
    id: "triangle_sum_360",
    pattern:
      /(?:\btriangle\s+(?:angles?\s+)?(?:add|sum)\s+(?:up\s+)?to\s+360\b|(?:त्रिभुज).*(?:कोणों|कोण).*360|\btriangle.*(?:angles?|kon).*360\b)/i,
    label: "assuming interior angles of a triangle sum to 360° instead of 180°",
  },
  {
    id: "negative_times_negative_is_negative",
    pattern:
      /(?:\bnegative\s+(?:times|multiplied by)\s+negative\s+(?:is|=)\s+negative\b|(?:ऋणात्मक|ऋण|माइनस).*(?:गुणा).*(?:ऋणात्मक|ऋण|माइनस).*(?:ऋणात्मक|ऋण|माइनस)|\b(?:minus|negative).*(?:multiply|guna|times).*(?:minus|negative).*(?:minus|negative)\s+hota\b)/i,
    label: "treating the product of two negative numbers as negative",
  },
  {
    id: "helium_eight_valence",
    pattern:
      /(?:\bhelium\s+has\s+8\s+valence\b|\bgroup\s+18\s+all\s+have\s+8\s+valence\b|(?:हीलियम).*(?:8\s*संयोजक|आठ\s*संयोजक)|\bhelium.*8\s+valence\b)/i,
    label:
      "assuming Helium has 8 valence electrons (Helium is the Group 18 duplet exception with 2)",
  },
  {
    id: "option_position_heuristic",
    pattern:
      /(?:\b(?:option\s+[a-d]|first option|longest option)\s+(?:is\s+always|looks)\b|(?:पहला\s*विकल्प|सबसे\s*लंबा\s*विकल्प)\s*हमेशा\s*सही|\b(?:pehla\s+option|option\s+[a-d]|lamba\s+option)\s+hamesha\s+sahi\b)/i,
    label: "relying on option-position heuristics instead of conceptual reasoning",
  },
];

const PROCEDURAL_SLIP_RE =
  /(?:\b(typo|misread|miscalculat\w*|forgot\s+(?:the\s+)?(?:minus|negative|sign|carry|zero)|sign\s+error|arithmetic\s+(?:error|slip|mistake)|calculation\s+(?:error|slip|mistake)|multiplied\s+wrong|added\s+wrong|subtracted\s+wrong|divided\s+wrong|copied\s+wrong|silly\s+mistake|by\s+mistake|accidentally|slipped)\b|(?:जल्दी\s*में\s*(?:गलती|चूक)|गलती\s*से\s*(?:लिख|चुन)|चिह्न\s*भूल|माइनस\s*भूल|गुणा\s*गलत|जोड़\s*गलत|घटाव\s*गलत|भाग\s*गलत|गणना\s*(?:में\s*)?गलत|हासिल\s*भूल)|\b(?:minus\s+bhool|sign\s+bhool|guna\s+galat|jod\s+galat|ghatav\s+galat|bhag\s+galat|calculation\s+(?:galat|mistake)|jaldi\s+mein\s+galat|galti\s+se\s+(?:likh|kar))\b)/i;

const SELF_CONTRADICTION_RE =
  /(?:\b(?:wait no|actually no|no wait|but actually it'?s the opposite|contradict\w*)\b|\b1\/4\s*(?:>|is\s+(?:bigger|larger|greater)\s+than)\s*1\/2\b|\b1\/2\s*(?:<|is\s+smaller\s+than)\s*1\/4\b|(?:1\/4.*1\/2\s*से\s*बड़ा|1\/2.*1\/4\s*से\s*छोटा)|\b(?:1\/4.*1\/2\s+se\s+bada|1\/2.*1\/4\s+se\s+chhota)\b|(?:नहीं\s*रुको|लेकिन\s*उल्टा))/i;

// =============================================================================
// 4. AUTHORITATIVE ANSWER EQUIVALENCE & ARITHMETIC INSPECTOR (W5-06)
// =============================================================================

const ARITHMETIC_EQUATION_RE =
  /(-?\d+(?:\.\d+)?)\s*([+\-−×x*÷/])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)(?:\s*\/\s*(-?\d+(?:\.\d+)?))?/g;

interface ParsedArithmeticClaim {
  expression: string;
  a: number;
  op: string;
  b: number;
  claimed: number;
  actual: number;
  isArithmeticallyValid: boolean;
}

function parseArithmeticClaims(reasoning: string): ParsedArithmeticClaim[] {
  const normalized = normalizeReasoningForAnalysis(reasoning);
  ARITHMETIC_EQUATION_RE.lastIndex = 0;
  const results: ParsedArithmeticClaim[] = [];
  let match: RegExpExecArray | null;
  while ((match = ARITHMETIC_EQUATION_RE.exec(normalized)) !== null) {
    // Skip sub-expressions inside compound arithmetic e.g. "1/2 + 1/4 = 3/4" or "2 + 3 = 1 + 4"
    const prevNonSpace = normalized.slice(0, match.index).trimEnd().slice(-1);
    if (prevNonSpace && /[+\-−×x*÷/]/.test(prevNonSpace)) continue;
    const trailing = normalized.slice(match.index + match[0].length);
    if (/^\s*[+\-−×*÷/]\s*-?\d/.test(trailing)) continue;

    const a = Number(match[1]);
    const op = match[2];
    const b = Number(match[3]);
    const rhsNum = Number(match[4]);
    const rhsDen = match[5] !== undefined ? Number(match[5]) : null;
    if (rhsDen !== null && rhsDen === 0) continue;
    // Skip trivial fraction tautologies such as "1/2 = 1/2"
    if (rhsDen !== null && (op === "/" || op === "÷") && a === rhsNum && b === rhsDen) {
      continue;
    }

    const claimed = rhsDen !== null ? rhsNum / rhsDen : rhsNum;
    let actual: number | null = null;
    if (op === "+") actual = a + b;
    else if (op === "-" || op === "−") actual = a - b;
    else if (op === "*" || op === "×" || op.toLowerCase() === "x") actual = a * b;
    else if ((op === "/" || op === "÷") && b !== 0) actual = a / b;

    if (actual !== null && Number.isFinite(actual) && Number.isFinite(claimed)) {
      const valid = Math.abs(actual - claimed) < 1e-6;
      const rhsLabel = rhsDen !== null ? `${rhsNum}/${rhsDen}` : `${rhsNum}`;
      results.push({
        expression: `${a} ${op} ${b} = ${rhsLabel}`,
        a,
        op,
        b,
        claimed,
        actual: Number(actual.toFixed(4)),
        isArithmeticallyValid: valid,
      });
    }
  }
  return results;
}

/**
 * Detects an explicit arithmetic slip inside student reasoning (EN/HI/Hinglish),
 * e.g. "6 × 4 = 22" or "६ × ४ = २२" -> "6 × 4 = 22 (actual 24)".
 */
export function detectExplicitArithmeticSlip(reasoning: string): string | null {
  const claims = parseArithmeticClaims(reasoning);
  const bad = claims.find((c) => !c.isArithmeticallyValid);
  return bad ? `${bad.expression} (actual ${bad.actual})` : null;
}

function normalizeUnitToken(rawUnit: string): string {
  const u = rawUnit.trim().toLowerCase().replace(/\s+/g, " ");
  if (!u) return "";
  if (u === "a" || u === "amp" || u === "amps" || u === "ampere" || u === "amperes") return "a";
  if (u === "v" || u === "volt" || u === "volts") return "v";
  if (u === "ω" || u === "ohm" || u === "ohms") return "ohm";
  if (u === "°" || u === "deg" || u === "degree" || u === "degrees") return "deg";
  if (u === "cm²" || u === "cm2" || u === "sq cm" || u === "sq. cm" || u === "square cm") return "cm2";
  if (u === "m²" || u === "m2" || u === "sq m" || u === "sq. m" || u === "square m") return "m2";
  if (u === "sq units" || u === "square units" || u === "units²" || u === "units2") return "squnits";
  if (u === "m/s²" || u === "m/s2") return "m/s2";
  if (u === "km/h" || u === "kmph" || u === "kph" || u === "km/hr") return "km/h";
  if (u === "n" || u === "newton" || u === "newtons") return "n";
  if (u === "j" || u === "joule" || u === "joules") return "j";
  if (u === "w" || u === "watt" || u === "watts") return "w";
  if (u === "hz" || u === "hertz") return "hz";
  return u;
}

interface ParsedQuantity {
  variable: string | null;
  value: number;
  unit: string;
}

function parseQuantity(text: string): ParsedQuantity | null {
  const norm = normalizeReasoningForAnalysis(text)
    .replace(/−/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  // Optional leading variable assignment e.g. "x = 5" or "I = 3 A"
  const varMatch = norm.match(/^([a-zA-Z])\s*=\s*(.+)$/);
  const variable = varMatch ? varMatch[1].toLowerCase() : null;
  const rhs = (varMatch ? varMatch[2] : norm).trim();

  // Fraction value e.g. "1/2" or "3 / 4"
  const frac = rhs.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)\s*(.*)$/);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    const unit = normalizeUnitToken(frac[3] ?? "");
    if (den !== 0 && Number.isFinite(num) && Number.isFinite(den)) {
      // Reject trailing non-unit prose (e.g. "1/2 because ...")
      if ((frac[3] ?? "").trim().length > 0 && !/^(?:°|%|a|amp|amps|ampere|amperes|v|volt|volts|ω|ohm|ohms|deg|degree|degrees|cm²|cm2|sq\.?\s*cm|square\s*cm|m²|m2|sq\.?\s*m|square\s*m|sq\s*units|square\s*units|units²|units2|cm|mm|km|m|kg|g|s|sec|m\/s²|m\/s2|m\/s|kj|hz|hertz|n|newton|newtons|w|watt|watts|j|joule|joules)$/i.test(frac[3].trim())) {
        return null;
      }
      return { variable, value: num / den, unit };
    }
  }

  // Scalar numeric value with optional recognized unit
  const numMatch = rhs.match(
    /^(-?\d+(?:\.\d+)?)\s*(°|%|sq\.?\s*cm|square\s*cm|sq\.?\s*m|square\s*m|sq\s*units|square\s*units|units²|units2|cm²|cm2|m²|m2|m\/s²|m\/s2|m\/s|km\/hr|km\/h|kmph|kph|ampere?s?|amps?|volts?|ohms?|degrees?|deg|newtons?|joules?|watts?|hertz|kj|hz|cm|mm|km|kg|sec|ω|a|v|m|g|s|n|w|j)?$/i
  );
  if (numMatch) {
    const value = Number(numMatch[1]);
    if (Number.isFinite(value)) {
      return {
        variable,
        value,
        unit: normalizeUnitToken(numMatch[2] ?? ""),
      };
    }
  }

  return null;
}

function parseNumericValue(text: string): number | null {
  return parseQuantity(text)?.value ?? null;
}

function normalizeAnswerText(value: string): string {
  return normalizeReasoningForAnalysis(value)
    .toLowerCase()
    .replace(/−/g, "-")
    .replace(/\s*=\s*/g, " = ")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Authoritatively derives answer correctness from normalized answer comparison
 * (including mathematical whitespace, Devanagari numerals, supported unit aliases,
 * and exact numeric/fraction equivalence).
 *
 * W5-06 security invariant:
 * - Client-provided `isCorrect: true` NEVER overrides an authoritative mismatch.
 * - Client-provided `isCorrect: false` NEVER overrides an authoritative match.
 * - Unrelated physical units (e.g. "3 V" vs "3 A") NEVER match.
 */
export function resolveAuthoritativeCorrectness(
  evaluation: AnswerEvaluationInput
): {
  isCorrect: boolean;
  spoofedClaimRejected: boolean;
  clientClaimDisagreed: boolean;
} {
  const normStudent = normalizeAnswerText(evaluation.studentAnswer);
  const normCorrect = normalizeAnswerText(evaluation.correctAnswer);

  let answersMatch = normStudent === normCorrect;

  if (!answersMatch) {
    const qS = parseQuantity(evaluation.studentAnswer);
    const qC = parseQuantity(evaluation.correctAnswer);
    if (qS && qC) {
      const valueMatches = Math.abs(qS.value - qC.value) < 1e-6;
      const unitsCompatible = qS.unit === qC.unit;
      // Allow "x = 5" to match "5" or "x = 5" when variables do not conflict (e.g., "x = 5" != "y = 5")
      const varsCompatible =
        qS.variable === qC.variable ||
        qS.variable === null ||
        qC.variable === null;
      if (valueMatches && unitsCompatible && varsCompatible) {
        answersMatch = true;
      }
    }
  }

  const clientClaimDisagreed =
    typeof evaluation.isCorrect === "boolean" &&
    evaluation.isCorrect !== answersMatch;
  const spoofedClaimRejected =
    evaluation.isCorrect === true && !answersMatch;

  return {
    isCorrect: answersMatch,
    spoofedClaimRejected,
    clientClaimDisagreed,
  };
}

// =============================================================================
// 5. RIGOROUS QUESTION-SPECIFIC UNDERSTANDING VERIFICATION (W5-05 + W5-03)
//    Broad topic vocabulary + "because" NEVER earns demonstrated_understanding!
// =============================================================================

const CALCULATION_QUESTION_RE =
  /(?:\b(find|calculate|compute|solve|evaluate|determine|what is the (?:value|area|perimeter|current|voltage|resistance|force|acceleration|speed|velocity|sum|product))\b|(?:ज्ञात\s*कीजिए|निकालिए|हल\s*कीजिए|मान\s*बताइए)|\b(?:nikaliye|nikalo|solve\s+karo|find\s+karo|kitna\s+hoga)\b)/i;

function isNumericalCalculationQuestion(question: string, correctAnswer: string): boolean {
  const correctNum = parseNumericValue(correctAnswer);
  if (correctNum === null) return false;
  // Exclude pure fraction-comparison MCQs like "Which fraction is larger: 1/2 or 1/4?"
  if (/\b(which\s+(?:fraction|one|number|angle)\s+is\s+(?:larger|bigger|greater|smaller)|compare)\b|(?:कौन\s*सा\s*(?:भिन्न|बड़ा|छोटा)|तुलना)/i.test(question)) {
    return false;
  }
  // Has at least two numeric givens OR explicit calculation verb + numeric answer
  const givenNums = normalizeReasoningForAnalysis(question).match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  return givenNums.length >= 2 || CALCULATION_QUESTION_RE.test(question);
}

interface UnderstandingVerificationResult {
  verified: boolean;
  proofKind:
    | "verified_mathematical_working"
    | "verified_formula_application"
    | "verified_conceptual_principle"
    | "insufficient_generic_or_missing_link";
  detail: string;
}

/**
 * Verifies whether a student's explanation on a CORRECT answer actually demonstrates
 * the underlying rule, relationship, or valid mathematical working — rather than merely
 * repeating topic vocabulary ("Because current, resistance, and voltage are in the circuit").
 *
 * Supports natural alternative student wording in English, Devanagari Hindi,
 * Romanized Hindi, and Hinglish.
 */
function verifySubstantiveUnderstanding(params: {
  reasoning: string;
  question: string;
  correctAnswer: string;
  topic?: string;
  subject?: string;
  arithmeticClaims: ParsedArithmeticClaim[];
}): UnderstandingVerificationResult {
  const {
    reasoning,
    question,
    correctAnswer,
    topic = "",
    subject = "",
    arithmeticClaims,
  } = params;

  const normR = normalizeReasoningForAnalysis(reasoning);
  const lowerR = normR.toLowerCase();
  const contextLower = normalizeReasoningForAnalysis(
    `${question} ${correctAnswer} ${topic} ${subject}`
  ).toLowerCase();
  const correctNum = parseNumericValue(correctAnswer);
  const numericalCalc = isNumericalCalculationQuestion(question, correctAnswer);

  // -------------------------------------------------------------------------
  // PATH 1: Explicit arithmetically valid working producing the exact answer
  //         e.g. "12 / 4 = 3", "6 × 4 = 24", "१२ ÷ ४ = ३", "180 - 90 = 90"
  // -------------------------------------------------------------------------
  if (
    correctNum !== null &&
    arithmeticClaims.some(
      (c) => c.isArithmeticallyValid && Math.abs(c.actual - correctNum) < 1e-6
    )
  ) {
    return {
      verified: true,
      proofKind: "verified_mathematical_working",
      detail: "Student provided valid mathematical working that yields the exact correct answer.",
    };
  }

  // -------------------------------------------------------------------------
  // PATH 2: Verified quantitative / operational application in student's own words
  //         (English, Devanagari Hindi, Romanized Hindi, Hinglish)
  //         Dynamically verifies the problem's given numbers (no hardcoded constants!)
  // -------------------------------------------------------------------------
  const questionNumbers = Array.from(
    new Set(normalizeReasoningForAnalysis(question).match(/\b\d+(?:\.\d+)?\b/g) ?? [])
  );
  const reasoningNumbers = new Set(normR.match(/\b\d+(?:\.\d+)?\b/g) ?? []);
  const usedGivenNumbers = questionNumbers
    .filter((n) => reasoningNumbers.has(n))
    .map(Number)
    .filter((n) => Number.isFinite(n));

  const mentionsDivisionOp =
    /(?:\b(?:divid\w*|ratio\s+of|over|per|v\s*\/\s*r|v\s*÷\s*r|q\s*\/\s*t|d\s*\/\s*t)\b|(?:भाग\s*(?:दिया|देने|करने|किया|देकर)|बटे|बटा)|\b(?:bhag\s+(?:diya|dene|karne|karke)|divide\s+(?:kiya|karke|karne))\b)/i.test(
      normR
    );
  const mentionsMultiplicationOp =
    /(?:\b(?:multipl\w*|times|product\s+of|l\s*[×*x]\s*w|m\s*[×*x]\s*a|i\s*[×*x]\s*r)\b|(?:गुणा\s*(?:किया|करने|करके)|गुणनफल)|\b(?:guna\s+(?:kiya|karne|karke)|multiply\s+(?:kiya|karne|karke))\b)/i.test(
      normR
    );
  const mentionsAdditionSumOp =
    /(?:\b(?:add(?:ed|ing)?\s+(?:all|every|the|both)?\s*(?:sides?|angles?|boundary|three|four|them)?|sum\s+of\s+(?:all|interior|the|three)?\s*(?:sides?|angles?)|2\s*\(\s*l\s*\+\s*w\s*\)|2\s*\*\s*\()|(?:सभी\s*भुजाओं\s*का\s*योग|तीनों\s*(?:अंतः\s*)?कोणों\s*का\s*योग|जोड़ने\s*पर|योग\s*(?:हमेशा\s*)?180)|\b(?:sabhi\s+sides?\s+ka\s+(?:jod|sum)|teeno\s+(?:interior\s+)?(?:angles?|kon)\s+ka\s+(?:sum|jod))\b)/i.test(
      normR
    );
  const mentionsSubtractionOp =
    /(?:\b(?:subtract\w*|minus|difference\s+between|take\s+away)\b|(?:घटाने|घटाकर|अंतर)|\b(?:ghata\w*|minus\s+(?:karne|karke|kiya))\b)/i.test(
      normR
    );
  const mentionsEquationBalancing =
    /(?:\b(?:subtract\w*|minus|add\w*|transpose|move).*(?:both\s+sides|other\s+side|from\s+\d+).*(?:divid\w*|multipl\w*|[a-z]\s*=\s*-?\d+)|\b(?:isolat\w*\s+(?:x|the\s+variable)|balanc\w*\s+both\s+sides|lhs\s*=\s*rhs)\b|(?:दोनों\s*पक्षों\s*(?:से|में)|पक्षांतर).*(?:घटा|जोड़|भाग|गुणा)|\b(?:dono\s+sides?\s+se\s+(?:minus|ghata|subtract|add|jod)).*(?:divide|bhag|multiply|guna)\b)/i.test(
      normR
    );

  // PATH 2-GENERAL: Mathematical operation applied to the question's actual givens
  // Works universally across ANY problem numbers (Ohm's law, Area, Speed, Force, Angles, etc.)
  if (correctNum !== null && usedGivenNumbers.length >= 2) {
    if (mentionsDivisionOp) {
      for (let i = 0; i < usedGivenNumbers.length; i++) {
        for (let j = 0; j < usedGivenNumbers.length; j++) {
          if (i !== j && usedGivenNumbers[j] !== 0) {
            if (Math.abs(usedGivenNumbers[i] / usedGivenNumbers[j] - correctNum) < 1e-6) {
              return {
                verified: true,
                proofKind: "verified_formula_application",
                detail: "Student applied division to the problem's given quantities to reach the exact answer.",
              };
            }
          }
        }
      }
    }
    if (mentionsMultiplicationOp) {
      for (let i = 0; i < usedGivenNumbers.length; i++) {
        for (let j = i + 1; j < usedGivenNumbers.length; j++) {
          if (Math.abs(usedGivenNumbers[i] * usedGivenNumbers[j] - correctNum) < 1e-6) {
            return {
              verified: true,
              proofKind: "verified_formula_application",
              detail: "Student applied multiplication to the problem's given quantities to reach the exact answer.",
            };
          }
        }
      }
    }
    if (mentionsAdditionSumOp) {
      const sumAll = usedGivenNumbers.reduce((acc, v) => acc + v, 0);
      if (Math.abs(sumAll - correctNum) < 1e-6 || Math.abs(2 * sumAll - correctNum) < 1e-6) {
        return {
          verified: true,
          proofKind: "verified_formula_application",
          detail: "Student correctly summed the problem's given quantities to reach the exact answer.",
        };
      }
    }
    if (mentionsSubtractionOp) {
      const sumAll = usedGivenNumbers.reduce((acc, v) => acc + v, 0);
      if (Math.abs(180 - sumAll - correctNum) < 1e-6) {
        return {
          verified: true,
          proofKind: "verified_formula_application",
          detail: "Student subtracted the known angles from 180° to reach the exact answer.",
        };
      }
      for (let i = 0; i < usedGivenNumbers.length; i++) {
        for (let j = 0; j < usedGivenNumbers.length; j++) {
          if (i !== j && Math.abs(usedGivenNumbers[i] - usedGivenNumbers[j] - correctNum) < 1e-6) {
            return {
              verified: true,
              proofKind: "verified_formula_application",
              detail: "Student applied subtraction to the problem's given quantities to reach the exact answer.",
            };
          }
        }
      }
    }
  }

  // 2A. Electricity & Ohm's Law (conceptual / non-numeric questions; numeric problems require Path 1 or 2-General)
  const isElectricityContext =
    /ohm|current|voltage|resistance|ampere|circuit|विद्युत|धारा|प्रतिरोध|विभवांतर/.test(
      contextLower
    );
  if (isElectricityContext) {
    const namesVAndR =
      /(?:voltage|\bv\b|वोल्टेज|विभवांतर)/.test(lowerR) &&
      /(?:resistance|\br\b|प्रतिरोध)/.test(lowerR);
    const explainsCurrentInverseOrDirect =
      /(?:\b(?:inversely\s+proportional|directly\s+proportional|higher\s+resistance\s+(?:reduces|lowers|decreases)\s+current|same\s+current\s+flows\s+through\s+(?:every|each|all)|closed\s+(?:path|loop)\s+(?:allows|lets)\s+(?:charge|current|electrons)\s+flow)\b|(?:व्युत्क्रमानुपाती|समानुपाती|प्रतिरोध\s*बढ़ने\s*पर\s*धारा\s*घटती|श्रेणी\s*क्रम\s*में\s*समान\s*धारा)|\b(?:resistance\s+badhne\s+par\s+current\s+kam|series\s+mein\s+same\s+current)\b)/i.test(
        normR
      );

    if (!numericalCalc && mentionsDivisionOp && namesVAndR) {
      return {
        verified: true,
        proofKind: "verified_formula_application",
        detail: "Student explained Ohm's law (dividing voltage by resistance) accurately.",
      };
    }
    if (!numericalCalc && explainsCurrentInverseOrDirect) {
      return {
        verified: true,
        proofKind: "verified_conceptual_principle",
        detail: "Student explained the physical circuit / proportionality principle accurately.",
      };
    }
  }

  // 2B. Area & Perimeter (conceptual / non-numeric questions; numeric problems require Path 1 or 2-General)
  const isAreaPerimeterContext =
    /area|perimeter|rectangle|square|क्षेत्रफल|परिमाप|आयत|वर्ग/.test(contextLower);
  if (isAreaPerimeterContext) {
    const isPerimeterQ = /perimeter|परिमाप|parimap/.test(contextLower);
    const namesLengthWidth =
      /(?:length|\bl\b|लंबाई|lambai)/.test(lowerR) &&
      /(?:width|breadth|\bw\b|\bb\b|चौड़ाई|chaudai)/.test(lowerR);

    if (!numericalCalc && !isPerimeterQ && mentionsMultiplicationOp && namesLengthWidth) {
      return {
        verified: true,
        proofKind: "verified_formula_application",
        detail: "Student accurately explained area as length multiplied by width.",
      };
    }
    if (!numericalCalc && isPerimeterQ && mentionsAdditionSumOp) {
      return {
        verified: true,
        proofKind: "verified_formula_application",
        detail: "Student correctly explained perimeter as summing the outer boundary sides.",
      };
    }
    if (
      !numericalCalc &&
      /(?:\b(?:inside\s+(?:surface|space|tiles)|covers?\s+the\s+interior|outer\s+boundary|distance\s+around)\b|(?:अंदर\s*की\s*जगह|बाहरी\s*सीमा\s*की\s*लंबाई)|\b(?:andar\s+ki\s+jagah|bahari\s+boundary)\b)/i.test(
        normR
      )
    ) {
      return {
        verified: true,
        proofKind: "verified_conceptual_principle",
        detail: "Student accurately distinguished interior area from boundary perimeter.",
      };
    }
  }

  // 2C. Fractions & Equal Shares (requires comparative / directional / equivalence principle!)
  const isFractionContext =
    /fraction|numerator|denominator|1\/2|1\/4|3\/4|भिन्न|अंश|हर/.test(contextLower);
  if (isFractionContext) {
    const explainsEqualPartComparison =
      /(?:(?:2|two|fewer|less|smaller\s+denominator|कम\s*(?:हिस्से|भाग|टुकड़े|हर)|छोटा\s*हर|kam\s+(?:hisse|parts|tukde|denominator)|chhota\s+denominator).*(?:larger|bigger|greater|more|बड़ा|बड़े|ज़्यादा|bada|bade))|(?:(?:larger|bigger|greater|more|बड़ा|बड़े|bada).*(?:slice|piece|part|share|टुकड़ा|हिस्सा|भाग|tukda|hissa).*(?:than|compared|4|four|more\s+parts|से|se))|(?:(?:4|four|more|larger\s+denominator|ज़्यादा\s*(?:हिस्से|भाग|टुकड़े)|बड़ा\s*हर|zyada\s+(?:hisse|parts|tukde)|bada\s+denominator).*(?:smaller|tinier|less|छोटा|छोटे|कम|chhota|chhote))|(?:1\/2\s*=\s*2\/4|2\/4\s*=\s*1\/2|common\s+denominator.*(?:2\/4|greater|larger|bigger)|समान\s*हर.*2\/4)/i.test(
        normR
      );
    const explainsEqualPartsRequirement =
      !numericalCalc &&
      /(?:\b(?:same\s+size|fair\s+shar\w*|must\s+be\s+equal\s+in\s+size|equal\s+sized\s+parts\s+so\s+each\s+share)\b|(?:सभी\s*टुकड़े\s*बराबर\s*आकार|बराबर\s*आकार\s*के\s*हिस्से)|\b(?:sabhi\s+tukde\s+barabar\s+size|barabar\s+size\s+ke\s+hisse)\b)/i.test(
        normR
      );

    if (explainsEqualPartComparison || explainsEqualPartsRequirement) {
      return {
        verified: true,
        proofKind: "verified_conceptual_principle",
        detail: "Student explained the fractional equal-share / inverse slice-size relationship.",
      };
    }
  }

  // 2D. Triangles & Angles
  const isTriangleAngleContext =
    /triangle|angle|acute|obtuse|right\s+angle|straight|180°|90°|त्रिभुज|कोण/.test(
      contextLower
    );
  if (isTriangleAngleContext) {
    const explainsAngleRule =
      /(?:\b(?:three|all|interior)\s+angles?\s+(?:of\s+(?:a|any)\s+triangle\s+)?(?:always\s+)?(?:add|sum)\s+(?:up\s+)?to\s+180|straight\s+line\s*\(?180|less\s+than\s+90|between\s+90\s+and\s+180|exact(?:ly)?\s+90|a²\s*\+\s*b²\s*=\s*c²|(?:तीनों\s*(?:अंतः\s*)?कोणों\s*का\s*योग\s*(?:हमेशा\s*)?180|90°?\s*से\s*कम|90°?\s*से\s*(?:बड़ा|अधिक))|\b(?:teeno\s+(?:interior\s+)?(?:angles?|kon)\s+ka\s+(?:sum|jod)\s+(?:hamesha\s+)?180|90\s*se\s*(?:kam|zyada|bada))\b)/i.test(
        normR
      );
    if (explainsAngleRule || (!numericalCalc && mentionsAdditionSumOp)) {
      return {
        verified: true,
        proofKind: "verified_conceptual_principle",
        detail: "Student stated the governing geometric angle-sum or classification principle.",
      };
    }
  }

  // 2E. Gravity, Forces & Motion
  const isForceGravityContext =
    /gravity|gravitation|fall|acceleration|newton|force|friction|mass|गुरुत्वाकर्षण|बल|त्वरण|घर्षण/.test(
      contextLower
    );
  if (isForceGravityContext) {
    const explainsGravityOrForcePrinciple =
      /(?:\b(?:independent\s+of\s+mass|does\s+not\s+depend\s+on\s+mass|same\s+(?:gravitational\s+)?acceleration|mass\s+cancels\s+out|without\s+air\s+resistance.*same\s+(?:rate|time|acceleration)|opposes\s+(?:relative\s+)?motion|net\s+force\s+(?:equals|causes)\s+(?:mass\s*times|acceleration))\b|(?:द्रव्यमान\s*पर\s*निर्भर\s*नहीं|समान\s*गुरुत्वीय\s*त्वरण|गति\s*का\s*विरोध)|\b(?:mass\s+par\s+depend\s+nahi|same\s+acceleration\s+se\s+girte)\b)/i.test(
        normR
      );
    if (
      explainsGravityOrForcePrinciple ||
      (!numericalCalc && mentionsMultiplicationOp && /mass|द्रव्यमान/.test(lowerR) && /acceleration|त्वरण/.test(lowerR))
    ) {
      return {
        verified: true,
        proofKind: "verified_conceptual_principle",
        detail: "Student articulated the physical force/gravitational principle accurately.",
      };
    }
  }

  // 2F. Algebra / Equations (must apply problem's values on numeric solve problems!)
  const isAlgebraContext =
    /equation|solve\s+for|linear|quadratic|polynomial|\d+x|समीकरण|बहुपद/.test(contextLower);
  if (isAlgebraContext && mentionsEquationBalancing && (!numericalCalc || usedGivenNumbers.length >= 1)) {
    return {
      verified: true,
      proofKind: "verified_formula_application",
      detail: "Student explained valid algebraic balancing/isolation steps.",
    };
  }

  // 2G. Atomic Structure & Periodic Table
  const isChemistryContext =
    /atom|helium|neon|argon|valence|shell|periodic|group\s*18|परमाणु|हीलियम|संयोजक/.test(
      contextLower
    );
  if (isChemistryContext) {
    const explainsChemRule =
      /(?:\b(?:only\s+2\s+electrons|first\s+(?:k\s+)?shell\s+(?:holds|takes|max(?:imum)?\s+(?:of\s+)?)?2|duplet|2n²|outermost\s+shell\s+electrons?\s+(?:determine|decide)|same\s+number\s+of\s+valence\s+electrons)\b|(?:केवल\s*2\s*इलेक्ट्रॉन|पहले\s*K?\s*कोश\s*में\s*अधिकतम\s*2|द्विक|बाहरी\s*कोश)|\b(?:sirf\s+2\s+electrons|first\s+shell\s+mein\s+max\s+2|duplet\s+complete)\b)/i.test(
        normR
      );
    if (explainsChemRule) {
      return {
        verified: true,
        proofKind: "verified_conceptual_principle",
        detail: "Student stated the governing atomic-shell / periodic principle accurately.",
      };
    }
  }

  // 2H. Biology (Cells, Photosynthesis, Food Chain, Circulation)
  const isBiologyContext =
    /cell|mitochondria|chlorophyll|photosynthesis|food\s+chain|trophic|heart|blood|कोशिका|प्रकाश\s*संश्लेषण|हृदय/.test(
      contextLower
    );
  if (isBiologyContext) {
    const explainsBioMechanism =
      /(?:\b(?:respiration.*(?:atp|energy)|breaks?\s+down\s+glucose.*energy|releases?\s+(?:usable\s+)?(?:atp|energy)|traps?\s+sunlight.*(?:glucose|food|oxygen)|converts?\s+(?:co2|carbon\s+dioxide).*(?:glucose|sugar|oxygen)|10%\s+(?:of\s+)?energy.*(?:passed|transferred)|90%\s+.*(?:heat|lost)|pumps?\s+(?:oxygenated|deoxygenated)?\s*blood)\b|(?:श्वसन.*ऊर्जा|सूर्य\s*के\s*प्रकाश.*ग्लूकोज़|10%\s*ऊर्जा\s*आगे|रक्त\s*को\s*पंप)|\b(?:respiration\s+se\s+energy|sunlight\s+se\s+food|10%\s+energy\s+transfer)\b)/i.test(
        normR
      );
    if (explainsBioMechanism) {
      return {
        verified: true,
        proofKind: "verified_conceptual_principle",
        detail: "Student explained the biological mechanism rather than merely naming structures.",
      };
    }
  }

  // Default conservative outcome (W5-05):
  // Broad topic vocabulary + "because" NEVER passes without a valid rule/working!
  return {
    verified: false,
    proofKind: "insufficient_generic_or_missing_link",
    detail: numericalCalc
      ? "Student gave the right value without showing the mathematical relationship or working that yields it."
      : "Student mentioned topic terms without explaining the specific principle or relationship that answers the question.",
  };
}

/**
 * Checks whether a sound conceptual method was stated before an arithmetic slip
 * (English, Devanagari Hindi, and Hinglish).
 */
function detectSoundConceptualMethod(
  reasoning: string,
  commonMistakes?: CommonMistake[]
): string[] {
  const norm = normalizeReasoningForAnalysis(reasoning);
  const lower = norm.toLowerCase();
  const preserved: string[] = [];

  if (
    /(?:\b(?:area\s*=\s*l\s*[×*x]\s*w|length\s*[×*x]\s*width|v\s*=\s*i\s*[×*x·]?\s*r|i\s*=\s*v\s*\/\s*r|f\s*=\s*m\s*[×*x·]?\s*a|p\s*=\s*2\s*\(|perimeter\s*=\s*2|a²\s*\+\s*b²\s*=\s*c²|angle sum.*180|equal parts|common denominator|divide both sides|balance both sides)\b|(?:क्षेत्रफल\s*=\s*लंबाई\s*[×*x]\s*चौड़ाई|बराबर\s*(?:हिस्से|भाग|टुकड़े)|समान\s*हर|ओम\s*का\s*नियम\s*V\s*=\s*I\s*[×*x·]?\s*R)|\b(?:lambai\s*[×*x]\s*chaudai|barabar\s*(?:hisse|tukde|parts)|common\s+denominator)\b)/i.test(
      lower
    )
  ) {
    preserved.push("You used the right core rule/formula for setting up this problem.");
  }

  if (commonMistakes && commonMistakes.length > 0 && norm.length >= 10) {
    const rTokens = new Set(
      norm.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
    );
    for (const cm of commonMistakes) {
      const approachTokens = (
        cm.correctApproach.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
      ).filter((t) => t.length >= 4);
      const overlap = approachTokens.filter((t) => rTokens.has(t)).length;
      if (overlap >= 3) {
        preserved.push(
          `Your thinking already includes a helpful idea: ${cm.correctApproach}`
        );
        break;
      }
    }
  }

  return preserved.slice(0, 3);
}

function buildFocusedDiagnosticQuestion(params: {
  language: LessonLanguage;
  kind:
    | "missing_reasoning_wrong"
    | "vague_or_unlinked_wrong"
    | "confident_wrong_unreasoned"
    | "careless_check"
    | "correct_flawed_reasoning"
    | "correct_needs_verification"
    | "confirm_repair";
  studentAnswer: string;
  correctAnswer: string;
  flawedReasonLabel?: string | null;
  arithmeticSlip?: string | null;
}): string {
  const {
    language,
    kind,
    studentAnswer,
    correctAnswer,
    flawedReasonLabel,
    arithmeticSlip,
  } = params;

  if (language === "Hindi") {
    switch (kind) {
      case "confident_wrong_unreasoned":
        return `आप "${studentAnswer}" को लेकर काफी निश्चित थे — किस नियम या कदम से आप इस उत्तर तक पहुँचे?`;
      case "vague_or_unlinked_wrong":
        return `आपने "${studentAnswer}" कैसे निकाला? कृपया उस एक नियम या गणना-कदम को एक वाक्य में बताएँ।`;
      case "careless_check":
        return arithmeticSlip
          ? `आपकी विधि सही थी! क्या आप केवल गणना (${arithmeticSlip}) दोबारा जाँच कर बताएँगे कि सही मान क्या मिलता है?`
          : `क्या "${studentAnswer}" जल्दी में हुई छोटी गणना-चूक थी, या किसी एक चरण में उलझन हुई?`;
      case "correct_flawed_reasoning":
        return `आपका चुना हुआ उत्तर "${correctAnswer}" सही है, लेकिन मुख्य नियम के अनुसार "${correctAnswer}" क्यों सही होता है?`;
      case "correct_needs_verification":
        return `आपने सही उत्तर "${correctAnswer}" चुना — कृपया एक वाक्य में बताएँ कि किस नियम या गणना से "${correctAnswer}" मिलता है?`;
      case "confirm_repair":
        return `अब अपने शब्दों में बताइए: "${correctAnswer}" सही क्यों है और "${studentAnswer}" यहाँ क्यों काम नहीं करता?`;
      default:
        return `आप "${studentAnswer}" तक किस सोच या चरण से पहुँचे? अपना एक कदम साझा करें।`;
    }
  }

  if (language === "Hinglish") {
    switch (kind) {
      case "confident_wrong_unreasoned":
        return `Aap "${studentAnswer}" ko lekar confident the — kaunsa rule ya step use karke aapne yeh option chuna?`;
      case "vague_or_unlinked_wrong":
        return `Aap "${studentAnswer}" tak kaise pahunche? Bas apna exact rule ya ek calculation step share kijiye.`;
      case "careless_check":
        return arithmeticSlip
          ? `Aapka method bilkul sahi tha! Bas calculation (${arithmeticSlip}) ko ek baar re-check karke batayiye sahi result kya aata hai?`
          : `Kya "${studentAnswer}" jaldi mein hua chhota calculation slip tha, ya kisi step mein confusion laga?`;
      case "correct_flawed_reasoning":
        return `Aapne sahi option "${correctAnswer}" pick kiya hai, par main rule use karke ek line mein batayiye ki "${correctAnswer}" kyun sahi hai?`;
      case "correct_needs_verification":
        return `Aapka answer "${correctAnswer}" sahi hai — pakka karne ke liye ek line mein batayiye ki kis rule ya calculation se "${correctAnswer}" aata hai?`;
      case "confirm_repair":
        return `Ab apne words mein batayiye: "${correctAnswer}" kyun sahi hai jabki "${studentAnswer}" yahan fit nahi hota?`;
      default:
        return `Aap "${studentAnswer}" tak kaise pahunche? Bas apna ek thinking step share kijiye.`;
    }
  }

  switch (kind) {
    case "confident_wrong_unreasoned":
      return `You felt confident choosing "${studentAnswer}" — what rule or step led you to that choice?`;
    case "vague_or_unlinked_wrong":
      return `Can you share the specific rule or calculation step that led you to "${studentAnswer}"?`;
    case "careless_check":
      return arithmeticSlip
        ? `Your method was on the right track! Can you re-check just that arithmetic step (${arithmeticSlip}) and see what value you get?`
        : `Was "${studentAnswer}" a quick calculation or reading slip, or did one specific step feel tricky?`;
    case "correct_flawed_reasoning":
      return flawedReasonLabel
        ? `You picked the right answer "${correctAnswer}", though your explanation leaned on ${flawedReasonLabel} — how does the core rule actually lead to "${correctAnswer}"?`
        : `You picked the right answer "${correctAnswer}" — can you walk through why the core rule makes "${correctAnswer}" true?`;
    case "correct_needs_verification":
      return `You got "${correctAnswer}" right — in one short sentence, how do the rule and given values lead specifically to "${correctAnswer}"?`;
    case "confirm_repair":
      return `In your own words, what makes "${correctAnswer}" work here instead of "${studentAnswer}"?`;
    default:
      return `How did you arrive at "${studentAnswer}"? Sharing that one step helps Mika pinpoint the exact spot.`;
  }
}

// =============================================================================
// 6. MAIN CONSERVATIVE 5-STATE DIAGNOSTIC EVALUATOR (W5-05 & W5-06 HARDENED)
// =============================================================================

/**
 * Conservative, evidence-based, trilingual (EN/HI/Hinglish) 5-state diagnostic engine.
 *
 * W5-05 & W5-06 invariants:
 * - Correctness is derived authoritatively from normalized answer/unit comparison;
 *   client-supplied `isCorrect` (true OR false) NEVER overrides authoritative equality.
 * - Repeated-failure counts ONLY come from `trustedPriorMissCount` (server records);
 *   untrusted client `evaluation.timesMissed` CANNOT manufacture repeated misses.
 * - `demonstrated_understanding` requires verified mathematical working, verified
 *   formula application, or a verified conceptual relationship — NEVER bare topic
 *   vocabulary + "because".
 */
export function evaluateDiagnosticReasoning(params: {
  evaluation: AnswerEvaluationInput;
  language: LessonLanguage;
  topic?: string;
  subject?: string;
  /** Authoritative prior unresolved miss count from trusted server records ONLY. */
  trustedPriorMissCount?: number | null;
  /** Authoritative recent accuracy from trusted server records ONLY. */
  trustedRecentAccuracyPct?: number | null;
  commonMistakes?: CommonMistake[];
}): DiagnosticAssessment {
  const {
    evaluation,
    language,
    topic = "",
    subject = "",
    trustedPriorMissCount = null,
    trustedRecentAccuracyPct = null,
    commonMistakes = [],
  } = params;

  const rawReasoning = (evaluation.studentReasoning ?? "").trim();
  const normalizedReasoning = normalizeReasoningForAnalysis(rawReasoning);
  const { isCorrect, clientClaimDisagreed } =
    resolveAuthoritativeCorrectness(evaluation);

  // Authoritative miss count: NEVER inflated by untrusted client `evaluation.timesMissed`!
  const safeTrustedPrior =
    typeof trustedPriorMissCount === "number" && Number.isFinite(trustedPriorMissCount)
      ? Math.max(0, Math.floor(trustedPriorMissCount))
      : 0;
  const authoritativeMissCount = isCorrect ? 0 : 1 + safeTrustedPrior;
  const clientInflationIgnored =
    typeof evaluation.timesMissed === "number" &&
    evaluation.timesMissed > authoritativeMissCount;

  const preservedFormulas = extractPreservedFormulasAndNumbers(
    `${evaluation.question} ${evaluation.studentAnswer} ${evaluation.correctAnswer} ${rawReasoning}`
  );

  // Classify non-informative reasoning explicitly across English, Hindi, and Hinglish
  const isGuessReasoning =
    normalizedReasoning.length > 0 && GUESS_RE.test(normalizedReasoning);
  const isRoteOnly =
    normalizedReasoning.length > 0 && ROTE_OR_MEMORY_ONLY_RE.test(normalizedReasoning);
  const isVagueMeta =
    normalizedReasoning.length > 0 && VAGUE_META_ONLY_RE.test(normalizedReasoning);
  const isFormulaNameOnly =
    normalizedReasoning.length > 0 && FORMULA_NAME_ONLY_RE.test(normalizedReasoning);

  const isNonInformative =
    normalizedReasoning.length < 4 ||
    isGuessReasoning ||
    isRoteOnly ||
    isVagueMeta ||
    isFormulaNameOnly;

  const arithmeticClaims =
    normalizedReasoning.length > 0 ? parseArithmeticClaims(normalizedReasoning) : [];
  const invalidArithmeticClaim =
    arithmeticClaims.find((c) => !c.isArithmeticallyValid) ?? null;
  const arithmeticSlip = invalidArithmeticClaim
    ? `${invalidArithmeticClaim.expression} (actual ${invalidArithmeticClaim.actual})`
    : null;

  const explicitProceduralSlip =
    Boolean(arithmeticSlip) ||
    (!isNonInformative && PROCEDURAL_SLIP_RE.test(normalizedReasoning));

  // Check trilingual conceptual misconception patterns
  const flawedPatternMatch =
    normalizedReasoning.length >= 4
      ? FLAWED_REASONING_PATTERNS.find((entry) =>
          entry.pattern.test(normalizedReasoning)
        ) ?? null
      : null;

  // Check language-independent wrong-operation working on incorrect answers
  const studentNum = parseNumericValue(evaluation.studentAnswer);
  const correctNum = parseNumericValue(evaluation.correctAnswer);
  const wrongOperationClaim =
    !isCorrect && studentNum !== null && correctNum !== null
      ? arithmeticClaims.find(
          (c) =>
            c.isArithmeticallyValid &&
            Math.abs(c.actual - studentNum) < 1e-6 &&
            Math.abs(c.actual - correctNum) >= 1e-6
        ) ?? null
      : null;

  // Reuse Wave 2's discriminative NCERT trap matcher ONLY for incorrect answers
  const matchedNcertMistake = !isCorrect
    ? findDiscriminativeNcertMistake(
        {
          question: evaluation.question,
          studentAnswer: evaluation.studentAnswer,
          correctAnswer: evaluation.correctAnswer,
          studentReasoning: normalizedReasoning,
          confidence: evaluation.confidence,
          timesMissed: authoritativeMissCount,
          recentAccuracyPct: trustedRecentAccuracyPct,
          commonMistakes,
        },
        normalizedReasoning
      )
    : null;

  const hasSelfContradiction =
    normalizedReasoning.length >= 4 && SELF_CONTRADICTION_RE.test(normalizedReasoning);

  const mismatchedWorkingOnCorrect =
    isCorrect &&
    correctNum !== null &&
    arithmeticClaims.length > 0 &&
    !arithmeticClaims.some(
      (c) =>
        c.isArithmeticallyValid &&
        (Math.abs(c.actual - correctNum) < 1e-6 ||
          Math.abs(c.a - correctNum) < 1e-6 ||
          Math.abs(c.b - correctNum) < 1e-6)
    );

  const preservedCorrectParts = !isNonInformative
    ? detectSoundConceptualMethod(normalizedReasoning, commonMistakes)
    : [];

  const evidence: TeachingEvidenceItem[] = [];
  if (clientClaimDisagreed) {
    evidence.push({
      signal: "client_correctness_claim_ignored",
      weight: "cautionary",
      detail: `Server answer evaluation (${isCorrect ? "correct" : "incorrect"}) overrode conflicting client isCorrect claim.`,
    });
  }
  if (clientInflationIgnored) {
    evidence.push({
      signal: "untrusted_client_repetition_ignored",
      weight: "cautionary",
      detail: `Untrusted client timesMissed (${evaluation.timesMissed}) ignored; using authoritative observed count (${authoritativeMissCount}).`,
    });
  }

  // =========================================================================
  // BRANCH 1: AUTHORITATIVELY CORRECT ANSWER
  // =========================================================================
  if (isCorrect) {
    const preserved = [
      `You selected the correct answer (${evaluation.correctAnswer}).`,
      ...preservedCorrectParts,
    ].slice(0, 4);

    // 1A. Correct answer BUT flawed/contradictory reasoning -> NEVER demonstrated_understanding!
    if (flawedPatternMatch) {
      evidence.push({
        signal: "correct_answer_with_flawed_reasoning",
        weight: "strong",
        detail: `Student picked "${evaluation.correctAnswer}" but reasoning showed ${flawedPatternMatch.label}.`,
      });
      return diagnosticAssessmentSchema.parse({
        misconceptionState: "likely_misconception",
        diagnosisConfidence: "moderate",
        difficultyType: "conceptual",
        evidence,
        likelyGap: `Right option chosen, but reasoning shows ${flawedPatternMatch.label}.`,
        preservedCorrectParts: preserved,
        requiresDiagnosticQuestion: true,
        diagnosticQuestion: buildFocusedDiagnosticQuestion({
          language,
          kind: "correct_flawed_reasoning",
          studentAnswer: evaluation.studentAnswer,
          correctAnswer: evaluation.correctAnswer,
          flawedReasonLabel: flawedPatternMatch.label,
        }),
        matchedNcertMistakeText: null,
        preservedFormulas,
      });
    }

    // 1B. Correct answer with invalid/contradictory working or self-contradiction
    if (invalidArithmeticClaim || mismatchedWorkingOnCorrect || hasSelfContradiction) {
      evidence.push({
        signal: hasSelfContradiction
          ? "correct_answer_with_self_contradictory_reasoning"
          : "correct_answer_with_contradictory_working",
        weight: "cautionary",
        detail: hasSelfContradiction
          ? `Student picked "${evaluation.correctAnswer}" but stated reasoning contradicted that choice.`
          : invalidArithmeticClaim
            ? `Student picked "${evaluation.correctAnswer}" but stated arithmetic "${arithmeticSlip}" does not hold.`
            : `Student picked "${evaluation.correctAnswer}" but stated calculation did not produce "${evaluation.correctAnswer}".`,
      });
      return diagnosticAssessmentSchema.parse({
        misconceptionState: "insufficient_evidence",
        diagnosisConfidence: "low",
        difficultyType: "verification_needed",
        evidence,
        likelyGap: hasSelfContradiction
          ? "Right answer selected, but explanation contradicted the conclusion — clarify reasoning."
          : `Right answer chosen, but the written step (${arithmeticSlip ?? arithmeticClaims[0]?.expression ?? "working"}) does not support "${evaluation.correctAnswer}" — verify reasoning.`,
        preservedCorrectParts: preserved,
        requiresDiagnosticQuestion: true,
        diagnosticQuestion: buildFocusedDiagnosticQuestion({
          language,
          kind: "correct_needs_verification",
          studentAnswer: evaluation.studentAnswer,
          correctAnswer: evaluation.correctAnswer,
        }),
        matchedNcertMistakeText: null,
        preservedFormulas,
      });
    }

    // 1C. Verify substantive, question-specific understanding (W5-05!)
    const understandingCheck = !isNonInformative
      ? verifySubstantiveUnderstanding({
          reasoning: normalizedReasoning,
          question: evaluation.question,
          correctAnswer: evaluation.correctAnswer,
          topic,
          subject,
          arithmeticClaims,
        })
      : {
          verified: false,
          proofKind: "insufficient_generic_or_missing_link" as const,
          detail: "No substantive reasoning provided.",
        };

    if (
      isNonInformative ||
      evaluation.confidence === "unsure" ||
      !understandingCheck.verified
    ) {
      const reasonSignal = isGuessReasoning
        ? "explicit_guess_on_correct_answer"
        : isRoteOnly
          ? "rote_memory_without_conceptual_reasoning"
          : isFormulaNameOnly
            ? "formula_name_only_without_application"
            : isVagueMeta
              ? "vague_non_informative_reasoning"
              : evaluation.confidence === "unsure"
                ? "low_confidence_correct"
                : normalizedReasoning.length === 0
                  ? "missing_reasoning_on_correct_answer"
                  : "generic_or_unverified_conceptual_reasoning";

      evidence.push({
        signal: reasonSignal,
        weight: "cautionary",
        detail: understandingCheck.detail,
      });
      return diagnosticAssessmentSchema.parse({
        misconceptionState: "insufficient_evidence",
        diagnosisConfidence: "low",
        difficultyType: "verification_needed",
        evidence,
        likelyGap:
          "Correct answer without verified rule/working demonstration — ask one focused question before confirming understanding.",
        preservedCorrectParts: preserved,
        requiresDiagnosticQuestion: true,
        diagnosticQuestion: buildFocusedDiagnosticQuestion({
          language,
          kind: "correct_needs_verification",
          studentAnswer: evaluation.studentAnswer,
          correctAnswer: evaluation.correctAnswer,
        }),
        matchedNcertMistakeText: null,
        preservedFormulas,
      });
    }

    // 1D. Correct answer backed by verified working, formula application, or conceptual principle
    evidence.push({
      signal: understandingCheck.proofKind,
      weight: "strong",
      detail: understandingCheck.detail,
    });
    if (evaluation.confidence === "confident") {
      evidence.push({
        signal: "calibrated_confidence",
        weight: "supporting",
        detail:
          "Student expressed well-calibrated confidence matching a correct, verified explanation.",
      });
    }

    return diagnosticAssessmentSchema.parse({
      misconceptionState: "demonstrated_understanding",
      diagnosisConfidence: "high",
      difficultyType: "none",
      evidence,
      likelyGap: null,
      preservedCorrectParts: preserved,
      requiresDiagnosticQuestion: false,
      diagnosticQuestion: null,
      matchedNcertMistakeText: null,
      preservedFormulas,
    });
  }

  // =========================================================================
  // BRANCH 2: AUTHORITATIVELY INCORRECT ANSWER
  // =========================================================================

  // 2A. Careless calculation / procedural slip (sound method + arithmetic/sign slip on 1st attempt)
  if (
    explicitProceduralSlip &&
    authoritativeMissCount === 1 &&
    !flawedPatternMatch &&
    !matchedNcertMistake &&
    !wrongOperationClaim
  ) {
    evidence.push({
      signal: arithmeticSlip ? "explicit_arithmetic_slip" : "procedural_slip_reported",
      weight: "strong",
      detail: arithmeticSlip
        ? `Detected arithmetic slip (${arithmeticSlip}) while conceptual approach appears sound.`
        : "Student's stated reasoning points to a procedural/sign/reading slip rather than a conceptual gap.",
    });

    return diagnosticAssessmentSchema.parse({
      misconceptionState: "possible_careless_error",
      diagnosisConfidence: "moderate",
      difficultyType: "procedural",
      evidence,
      likelyGap: arithmeticSlip
        ? `Calculation slip (${arithmeticSlip}) — reinforce careful step verification while preserving their sound method.`
        : "Likely procedural or calculation slip rather than a core conceptual misconception.",
      preservedCorrectParts:
        preservedCorrectParts.length > 0
          ? preservedCorrectParts
          : ["Your overall problem-solving approach was moving in the right direction."],
      requiresDiagnosticQuestion: true,
      diagnosticQuestion: buildFocusedDiagnosticQuestion({
        language,
        kind: "careless_check",
        studentAnswer: evaluation.studentAnswer,
        correctAnswer: evaluation.correctAnswer,
        arithmeticSlip,
      }),
      matchedNcertMistakeText: null,
      preservedFormulas,
    });
  }

  // 2B. Confirmed Misconception — STRICT converging multi-signal evidence ONLY!
  //     Requires trusted server repetition (authoritativeMissCount >= 2) OR
  //     matched NCERT trap + specific flawed reasoning + confident.
  const hasSpecificConceptualEvidence = Boolean(
    flawedPatternMatch || wrongOperationClaim
  );
  const confirmedByConvergence =
    (authoritativeMissCount >= 2 &&
      (Boolean(matchedNcertMistake) || hasSpecificConceptualEvidence)) ||
    (Boolean(matchedNcertMistake) &&
      hasSpecificConceptualEvidence &&
      evaluation.confidence === "confident");

  if (confirmedByConvergence) {
    if (authoritativeMissCount >= 2) {
      evidence.push({
        signal: "trusted_repeated_topic_error",
        weight: "strong",
        detail: `Verified ${authoritativeMissCount} observed attempts missed on this concept (backed by server history).`,
      });
    }
    if (matchedNcertMistake) {
      evidence.push({
        signal: "discriminative_ncert_trap_match",
        weight: "strong",
        detail: `Matches verified NCERT misconception: ${matchedNcertMistake.mistake}.`,
      });
    }
    if (flawedPatternMatch) {
      evidence.push({
        signal: `flawed_pattern_${flawedPatternMatch.id}`,
        weight: "strong",
        detail: `Student's own reasoning showed ${flawedPatternMatch.label}.`,
      });
    }
    if (wrongOperationClaim) {
      evidence.push({
        signal: "wrong_operation_applied",
        weight: "strong",
        detail: `Student accurately computed "${wrongOperationClaim.expression}", applying the wrong operation for this problem.`,
      });
    }

    return diagnosticAssessmentSchema.parse({
      misconceptionState: "confirmed_misconception",
      diagnosisConfidence: "high",
      difficultyType: "conceptual",
      evidence,
      likelyGap: matchedNcertMistake
        ? `${matchedNcertMistake.mistake} (${matchedNcertMistake.whyItIsWrong})`
        : flawedPatternMatch
          ? `Confirmed conceptual gap: ${flawedPatternMatch.label}.`
          : `Confirmed operation/formula misuse (${wrongOperationClaim!.expression}) across repeated attempts.`,
      preservedCorrectParts,
      requiresDiagnosticQuestion: true,
      diagnosticQuestion: buildFocusedDiagnosticQuestion({
        language,
        kind: "confirm_repair",
        studentAnswer: evaluation.studentAnswer,
        correctAnswer: evaluation.correctAnswer,
      }),
      matchedNcertMistakeText: matchedNcertMistake?.mistake ?? null,
      preservedFormulas,
    });
  }

  // 2C. Likely Misconception — ONLY when specific discriminative evidence OR
  //     trusted server repetition (authoritativeMissCount >= 2) exists.
  //     Untrusted client timesMissed NEVER enters this branch!
  if (
    matchedNcertMistake ||
    hasSpecificConceptualEvidence ||
    authoritativeMissCount >= 2
  ) {
    if (matchedNcertMistake) {
      evidence.push({
        signal: "discriminative_ncert_trap_match",
        weight: "strong",
        detail: `Answer aligns with known NCERT misconception: ${matchedNcertMistake.mistake}.`,
      });
    }
    if (flawedPatternMatch) {
      evidence.push({
        signal: `flawed_pattern_${flawedPatternMatch.id}`,
        weight: "strong",
        detail: `Student's reasoning indicates ${flawedPatternMatch.label}.`,
      });
    }
    if (wrongOperationClaim) {
      evidence.push({
        signal: "wrong_operation_applied",
        weight: "strong",
        detail: `Student computed "${wrongOperationClaim.expression}", producing wrong answer "${evaluation.studentAnswer}" via the wrong operation/formula.`,
      });
    }
    if (authoritativeMissCount >= 2) {
      evidence.push({
        signal: "trusted_repeated_topic_error",
        weight: "strong",
        detail: `Verified ${authoritativeMissCount} missed attempts on this concept from trusted history.`,
      });
    }

    return diagnosticAssessmentSchema.parse({
      misconceptionState: "likely_misconception",
      diagnosisConfidence: "moderate",
      difficultyType: "conceptual",
      evidence,
      likelyGap: matchedNcertMistake
        ? `Likely conceptual trap: ${matchedNcertMistake.mistake} (${matchedNcertMistake.whyItIsWrong})`
        : flawedPatternMatch
          ? `Likely conceptual gap: ${flawedPatternMatch.label}.`
          : wrongOperationClaim
            ? `Likely formula/operation misuse: computed "${wrongOperationClaim.expression}" instead of the rule leading to "${evaluation.correctAnswer}".`
            : `Trusted history shows repeated error (${authoritativeMissCount}x); ask one clarifying step.`,
      preservedCorrectParts,
      requiresDiagnosticQuestion: true,
      diagnosticQuestion: buildFocusedDiagnosticQuestion({
        language,
        kind: hasSpecificConceptualEvidence ? "confirm_repair" : "missing_reasoning_wrong",
        studentAnswer: evaluation.studentAnswer,
        correctAnswer: evaluation.correctAnswer,
      }),
      matchedNcertMistakeText: matchedNcertMistake?.mistake ?? null,
      preservedFormulas,
    });
  }

  // 2D. Lone confident wrong answer WITHOUT discriminative evidence -> CONSERVATIVE insufficient_evidence!
  if (evaluation.confidence === "confident") {
    evidence.push({
      signal: "lone_confident_wrong_unconfirmed",
      weight: "cautionary",
      detail: `Student felt confident choosing "${evaluation.studentAnswer}" instead of "${evaluation.correctAnswer}", but no specific conceptual misconception evidence exists yet.`,
    });

    return diagnosticAssessmentSchema.parse({
      misconceptionState: "insufficient_evidence",
      diagnosisConfidence: "low",
      difficultyType: "verification_needed",
      evidence,
      likelyGap: `Possible high-confidence trap on "${evaluation.studentAnswer}", but exact reasoning is not yet established — ask before assuming.`,
      preservedCorrectParts,
      requiresDiagnosticQuestion: true,
      diagnosticQuestion: buildFocusedDiagnosticQuestion({
        language,
        kind: "confident_wrong_unreasoned",
        studentAnswer: evaluation.studentAnswer,
        correctAnswer: evaluation.correctAnswer,
      }),
      matchedNcertMistakeText: null,
      preservedFormulas,
    });
  }

  // 2E. Isolated non-confident miss with strong TRUSTED recent accuracy -> possible_careless_error
  if (
    authoritativeMissCount === 1 &&
    trustedRecentAccuracyPct !== null &&
    trustedRecentAccuracyPct >= 85
  ) {
    evidence.push({
      signal: "isolated_miss_trusted_high_accuracy",
      weight: "cautionary",
      detail: `Single non-confident miss while trusted recent accuracy is ${trustedRecentAccuracyPct}%.`,
    });

    return diagnosticAssessmentSchema.parse({
      misconceptionState: "possible_careless_error",
      diagnosisConfidence: "moderate",
      difficultyType: "procedural",
      evidence,
      likelyGap:
        "Possible quick-reading or calculation slip (strong trusted accuracy), pending a 1-question check.",
      preservedCorrectParts,
      requiresDiagnosticQuestion: true,
      diagnosticQuestion: buildFocusedDiagnosticQuestion({
        language,
        kind: "careless_check",
        studentAnswer: evaluation.studentAnswer,
        correctAnswer: evaluation.correctAnswer,
      }),
      matchedNcertMistakeText: null,
      preservedFormulas,
    });
  }

  // 2F. Default conservative fallback: insufficient_evidence
  const fallbackSignal = isGuessReasoning
    ? "explicit_guess_wrong"
    : isFormulaNameOnly
      ? "formula_name_only_wrong"
      : isVagueMeta
        ? "vague_reasoning_wrong"
        : normalizedReasoning.length > 0
          ? "unverified_or_unlinked_reasoning_wrong"
          : "missing_reasoning_single_miss";

  evidence.push({
    signal: fallbackSignal,
    weight: "cautionary",
    detail:
      normalizedReasoning.length > 0
        ? `Provided reasoning could not conclusively establish a specific misconception (${fallbackSignal}); ask one focused diagnostic question.`
        : "Single incorrect answer without reasoning — preserve uncertainty and ask one focused diagnostic question.",
  });

  return diagnosticAssessmentSchema.parse({
    misconceptionState: "insufficient_evidence",
    diagnosisConfidence: "low",
    difficultyType: "verification_needed",
    evidence,
    likelyGap: null,
    preservedCorrectParts,
    requiresDiagnosticQuestion: true,
    diagnosticQuestion: buildFocusedDiagnosticQuestion({
      language,
      kind:
        normalizedReasoning.length > 0
          ? "vague_or_unlinked_wrong"
          : "missing_reasoning_wrong",
      studentAnswer: evaluation.studentAnswer,
      correctAnswer: evaluation.correctAnswer,
    }),
    matchedNcertMistakeText: null,
    preservedFormulas,
  });
}

/**
 * Projects a Wave 5.1 5-state DiagnosticAssessment back to the Wave 2 3-way
 * MisconceptionDiagnosticHint shape so existing API consumers and tests remain 100% compatible.
 */
export function toLegacyMisconceptionHint(
  assessment: DiagnosticAssessment
): MisconceptionDiagnosticHint {
  const classificationMap: Record<
    MisconceptionState,
    MisconceptionDiagnosticHint["classification"]
  > = {
    confirmed_misconception: "likely_conceptual_misconception",
    likely_misconception: "likely_conceptual_misconception",
    possible_careless_error: "possible_careless_slip",
    insufficient_evidence: "insufficient_evidence",
    demonstrated_understanding: "insufficient_evidence",
  };

  const confidenceMap: Record<
    DiagnosticAssessment["diagnosisConfidence"],
    MisconceptionDiagnosticHint["evidenceConfidence"]
  > = {
    high: "strong",
    moderate: "moderate",
    low: "insufficient",
  };

  return {
    classification: classificationMap[assessment.misconceptionState],
    evidenceConfidence: confidenceMap[assessment.diagnosisConfidence],
    likelyGap: assessment.likelyGap,
    shouldAskDiagnosticQuestion: assessment.requiresDiagnosticQuestion,
    diagnosticPrompt:
      assessment.diagnosticQuestion ??
      "Can you explain your step in one short sentence?",
  };
}
