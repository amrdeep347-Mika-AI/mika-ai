export type VisualCueTarget =
  | "angle"
  | "diagram"
  | "equation"
  | "circuit"
  | "graph"
  | "general";

export interface SpeechCueAnalysis {
  isPointingCue: boolean;
  isCountingCue: boolean;
  countingIndex?: number;
  isQuestioningCue: boolean;
  isEmphasisCue: boolean;
  isPraiseCue: boolean;
  targetVisualFocus: VisualCueTarget | null;
  suggestedFocusPoint?: { x: number; y: number };
}

const POINTING_CUE_RE =
  /\b(look at|notice|draw|on the board|watch this|first side|second side|circuit|diagram|graph|arrow|curve|see here|this angle|this side|these charges|this formula|dekho|board par)\b|देखो|बोर्ड पर|आरेख|यहाँ|कोण देखो/i;

const COUNTING_CUE_RE =
  /\b(step \d|first|second|third|one|two|three|four|repeated addition|groups of|times|multiply|pehla|doosra)\b|पहला|दूसरा|तीसरा|गुणा/i;

const QUESTIONING_CUE_RE =
  /\?|\b(what do you think|can you|guess what|try to|predict|which one|how many|kya aap|batao)\b|बताओ|क्या|कैसे/i;

const EMPHASIS_CUE_RE =
  /\b(important|remember|carefully|key rule|crucial|never forget|theorem|law|formula|yaad rakhna|dhyan)\b|ध्यान|महत्वपूर्ण|याद रख|सूत्र/i;

const PRAISE_CUE_RE =
  /\b(well done|excellent|spot on|great job|brilliant|awesome|shabash|bahut badhiya)\b|शाबाश|बहुत बढ़िया/i;

function detectVisualTarget(
  combined: string
): { target: VisualCueTarget; focus: { x: number; y: number } } | null {
  const lower = combined.toLowerCase();
  if (/\bangle\b|\bdegree\b|90°|कोण/.test(lower)) {
    return { target: "angle", focus: { x: 0.28, y: 0.54 } };
  }
  if (/\bcircuit\b|\bcurrent\b|\bvoltage\b|\bresistor\b|\bcharge\b|\bfield\b|परिपथ|आवेश/.test(lower)) {
    return { target: "circuit", focus: { x: 0.27, y: 0.5 } };
  }
  if (/\bgraph\b|\bcurve\b|\bslope\b|\baxis\b|\bplot\b|ग्राफ/.test(lower)) {
    return { target: "graph", focus: { x: 0.3, y: 0.5 } };
  }
  if (/\bequation\b|\bformula\b|=|solve|calculate|समीकरण|सूत्र/.test(lower)) {
    return { target: "equation", focus: { x: 0.72, y: 0.45 } };
  }
  if (/\bdiagram\b|\bshape\b|\bsquare\b|\btriangle\b|\bcircle\b|\bfraction\b|\bcell\b|\bleaf\b|आरेख|चित्र/.test(lower)) {
    return { target: "diagram", focus: { x: 0.26, y: 0.52 } };
  }
  return null;
}

/**
 * Extracts real-time semantic teaching cues from spoken text + live board instruction
 * so avatar gaze, gestures, emphasis, questioning, and board highlights stay tightly
 * synchronized across English, Hindi, and Hinglish without jittery over-animation.
 */
export function analyzeSpeechCueForSync(
  speechText = "",
  boardInstruction = "",
  boardCaption = "",
  speechLineIndex = 0
): SpeechCueAnalysis {
  const combined = `${speechText} ${boardCaption}`.trim();
  const fullContext = `${combined} ${boardInstruction}`.trim();
  const isPointingCue =
    POINTING_CUE_RE.test(combined) ||
    /draw|highlight|trace|sketch/i.test(boardInstruction);
  const isCountingCue = COUNTING_CUE_RE.test(`${speechText} ${boardInstruction}`);
  const isQuestioningCue = QUESTIONING_CUE_RE.test(speechText);
  const isEmphasisCue = EMPHASIS_CUE_RE.test(fullContext);
  const isPraiseCue = PRAISE_CUE_RE.test(speechText);
  const visualMatch = detectVisualTarget(fullContext);

  return {
    isPointingCue,
    isCountingCue,
    countingIndex: isCountingCue ? speechLineIndex + 1 : undefined,
    isQuestioningCue,
    isEmphasisCue,
    isPraiseCue,
    targetVisualFocus: visualMatch?.target ?? (isPointingCue ? "general" : null),
    suggestedFocusPoint: visualMatch?.focus,
  };
}
