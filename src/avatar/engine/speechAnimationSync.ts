export interface SpeechCueAnalysis {
  isPointingCue: boolean;
  isCountingCue: boolean;
  countingIndex?: number;
}

const POINTING_CUE_RE =
  /\b(look at|notice|draw|on the board|watch this|first side|second side|circuit|diagram|graph|arrow|curve|see here)\b|देखो|बोर्ड पर|आरेख|यहाँ/i;

const COUNTING_CUE_RE =
  /\b(step \d|first|second|third|one|two|three|four|repeated addition|groups of|times|multiply)\b|पहला|दूसरा|तीसरा|गुणा/i;

/**
 * Extracts real-time teaching script cues from spoken text + live board instruction
 * so avatar gaze, gestures, and board animations stay tightly synchronized.
 */
export function analyzeSpeechCueForSync(
  speechText = "",
  boardInstruction = "",
  boardCaption = "",
  speechLineIndex = 0
): SpeechCueAnalysis {
  const combined = `${speechText} ${boardCaption}`.trim();
  const isPointingCue =
    POINTING_CUE_RE.test(combined) ||
    /draw|highlight|trace|sketch/i.test(boardInstruction);
  const isCountingCue = COUNTING_CUE_RE.test(`${speechText} ${boardInstruction}`);
  return {
    isPointingCue,
    isCountingCue,
    countingIndex: isCountingCue ? speechLineIndex + 1 : undefined,
  };
}
