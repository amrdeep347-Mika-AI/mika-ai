import {
  MikaVisemeFrame,
  MikaVisemeId,
  SILENT_VISEME_FRAME,
} from "../types/teacher";

interface VisemePreset {
  jawOpen: number;
  mouthWidth: number;
  mouthRound: number;
  mouthSmile: number;
}

const VISEME_PRESETS: Record<MikaVisemeId, VisemePreset> = {
  sil: { jawOpen: 0, mouthWidth: 0, mouthRound: 0, mouthSmile: 0.14 },
  AA: { jawOpen: 0.78, mouthWidth: 0.32, mouthRound: 0.15, mouthSmile: 0.1 },
  E: { jawOpen: 0.44, mouthWidth: 0.62, mouthRound: 0.05, mouthSmile: 0.34 },
  I: { jawOpen: 0.28, mouthWidth: 0.72, mouthRound: 0.02, mouthSmile: 0.42 },
  O: { jawOpen: 0.56, mouthWidth: -0.15, mouthRound: 0.82, mouthSmile: 0.04 },
  U: { jawOpen: 0.24, mouthWidth: -0.35, mouthRound: 0.94, mouthSmile: 0.02 },
  MBP: { jawOpen: 0.03, mouthWidth: 0.05, mouthRound: 0.05, mouthSmile: 0.08 },
  FV: { jawOpen: 0.14, mouthWidth: 0.22, mouthRound: 0.04, mouthSmile: 0.14 },
  TH: { jawOpen: 0.22, mouthWidth: 0.28, mouthRound: 0.06, mouthSmile: 0.12 },
  L: { jawOpen: 0.32, mouthWidth: 0.25, mouthRound: 0.08, mouthSmile: 0.16 },
  CH: { jawOpen: 0.22, mouthWidth: 0.12, mouthRound: 0.45, mouthSmile: 0.1 },
  WQ: { jawOpen: 0.18, mouthWidth: -0.28, mouthRound: 0.88, mouthSmile: 0.04 },
};

const DEVANAGARI_MAP: Record<string, MikaVisemeId> = {
  // Independent vowels
  अ: "AA", आ: "AA", इ: "I", ई: "I", उ: "U", ऊ: "U", ऋ: "I", ए: "E", ऐ: "E", ओ: "O", औ: "O",
  // Vowel matras
  "ा": "AA", "ि": "I", "ी": "I", "ु": "U", "ू": "U", "ृ": "I", "े": "E", "ै": "E", "ो": "O", "ौ": "O",
  "ं": "MBP", "ँ": "AA",
  // Bilabial / labiodental
  प: "MBP", फ: "FV", ब: "MBP", भ: "MBP", म: "MBP", व: "FV",
  // Dental / alveolar / retroflex
  त: "TH", थ: "TH", द: "TH", ध: "TH", न: "L", ट: "TH", ठ: "TH", ड: "L", ढ: "L", ण: "L",
  ल: "L", र: "L", य: "I",
  // Sibilants & affricates
  च: "CH", छ: "CH", ज: "CH", झ: "CH", श: "CH", ष: "CH", स: "CH",
  // Velars & glottals
  क: "AA", ख: "AA", ग: "AA", घ: "AA", ह: "AA",
};

function mapLatinWordToVisemes(word: string): MikaVisemeId[] {
  const lower = word.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!lower) return [];

  const result: MikaVisemeId[] = [];
  let i = 0;

  while (i < lower.length) {
    const pair = lower.slice(i, i + 2);
    if (pair === "oo" || pair === "ou") {
      result.push("U");
      i += 2;
      continue;
    }
    if (pair === "ee" || pair === "ea" || pair === "ie") {
      result.push("I");
      i += 2;
      continue;
    }
    if (pair === "oa" || pair === "ow") {
      result.push("O");
      i += 2;
      continue;
    }
    if (pair === "ai" || pair === "ay" || pair === "ei") {
      result.push("E");
      i += 2;
      continue;
    }
    if (pair === "th" || pair === "dh") {
      result.push("TH");
      i += 2;
      continue;
    }
    if (pair === "sh" || pair === "ch" || pair === "jh") {
      result.push("CH");
      i += 2;
      continue;
    }
    if (pair === "ph") {
      result.push("FV");
      i += 2;
      continue;
    }

    const ch = lower[i];
    if (ch === "a") result.push("AA");
    else if (ch === "e") result.push("E");
    else if (ch === "i" || ch === "y") result.push("I");
    else if (ch === "o") result.push("O");
    else if (ch === "u") result.push("U");
    else if (ch === "m" || ch === "b" || ch === "p") result.push("MBP");
    else if (ch === "f" || ch === "v") result.push("FV");
    else if (ch === "w" || ch === "q") result.push("WQ");
    else if (ch === "l" || ch === "r" || ch === "n") result.push("L");
    else if (ch === "s" || ch === "z" || ch === "j" || ch === "c") result.push("CH");
    else if (ch === "t" || ch === "d") result.push("TH");
    else if (/\d/.test(ch)) result.push("AA");
    else result.push("E");
    i += 1;
  }

  // Collapse identical consecutive visemes except vowels to stay readable
  return result.filter((v, idx) => idx === 0 || v !== result[idx - 1]);
}

function mapDevanagariWordToVisemes(word: string): MikaVisemeId[] {
  const result: MikaVisemeId[] = [];
  for (const ch of word) {
    if (ch === "्") {
      // Virama cancels inherent schwa after a consonant
      continue;
    }
    const mapped = DEVANAGARI_MAP[ch];
    if (mapped) {
      result.push(mapped);
    }
  }
  return result.filter((v, idx) => idx === 0 || v !== result[idx - 1]);
}

export function wordToVisemeSequence(word: string): MikaVisemeId[] {
  if (/[\u0900-\u097F]/.test(word)) {
    const seq = mapDevanagariWordToVisemes(word);
    return seq.length > 0 ? seq : ["AA"];
  }
  const seq = mapLatinWordToVisemes(word);
  return seq.length > 0 ? seq : [];
}

export function buildVisemeFrame(
  viseme: MikaVisemeId,
  isActive: boolean,
  amplitudeScale = 1
): MikaVisemeFrame {
  if (!isActive || viseme === "sil") {
    return SILENT_VISEME_FRAME;
  }
  const preset = VISEME_PRESETS[viseme];
  return {
    viseme,
    jawOpen: Math.min(1, preset.jawOpen * amplitudeScale),
    mouthWidth: preset.mouthWidth,
    mouthRound: preset.mouthRound,
    mouthSmile: preset.mouthSmile,
    isActive: true,
  };
}

interface WordSpan {
  startChar: number;
  endChar: number;
  word: string;
  visemes: MikaVisemeId[];
  durationMs: number;
}

/**
 * Synchronizes phoneme/viseme frames directly to actual SpeechSynthesisUtterance
 * playback lifecycle events (`onStart`, `onBoundary`, `onPause`, `onResume`, `onEnd`).
 * Never generates fake mouth movement when audio is stopped, paused, or muted.
 */
export class SpeechLipSyncDriver {
  private spans: WordSpan[] = [];
  private activeSpanIndex = 0;
  private spanStartedAtMs = 0;
  private startedAtMs = 0;
  private pausedAtMs = 0;
  private totalDurationMs = 0;
  private speaking = false;
  private paused = false;
  private receivedBoundary = false;

  start(text: string, rate = 0.95, nowMs = performance.now()): void {
    this.spans = [];
    const regex = /\S+/g;
    let match: RegExpExecArray | null;
    const msPerChar = 64 / Math.max(0.5, rate);

    while ((match = regex.exec(text)) !== null) {
      const word = match[0];
      const visemes = wordToVisemeSequence(word);
      if (visemes.length === 0) continue;
      const pauseAfter = /[,;:]$/.test(word)
        ? 110
        : /[.!?।]$/.test(word)
          ? 180
          : 40;
      const durationMs = Math.max(150, word.length * msPerChar + pauseAfter);
      this.spans.push({
        startChar: match.index,
        endChar: match.index + word.length,
        word,
        visemes,
        durationMs,
      });
    }

    this.activeSpanIndex = 0;
    this.spanStartedAtMs = nowMs;
    this.startedAtMs = nowMs;
    this.pausedAtMs = 0;
    this.totalDurationMs = this.spans.reduce((sum, s) => sum + s.durationMs, 0);
    this.speaking = this.spans.length > 0;
    this.paused = false;
    this.receivedBoundary = false;
  }

  onBoundary(charIndex: number, nowMs = performance.now()): void {
    if (!this.speaking || this.spans.length === 0) return;
    this.receivedBoundary = true;
    const idx = this.spans.findIndex(
      (s) => charIndex >= s.startChar && charIndex < s.endChar
    );
    const matched =
      idx >= 0
        ? idx
        : this.spans.findIndex((s) => s.startChar >= charIndex);

    if (matched >= 0) {
      this.activeSpanIndex = matched;
      this.spanStartedAtMs = nowMs;
    }
  }

  pause(nowMs = performance.now()): void {
    if (!this.paused) {
      this.paused = true;
      this.pausedAtMs = nowMs;
    }
  }

  resume(nowMs = performance.now()): void {
    if (this.speaking && this.paused) {
      const pauseDelta = this.pausedAtMs > 0 ? Math.max(0, nowMs - this.pausedAtMs) : 0;
      this.startedAtMs += pauseDelta;
      this.spanStartedAtMs += pauseDelta;
      this.pausedAtMs = 0;
      this.paused = false;
    }
  }

  stop(): void {
    this.speaking = false;
    this.paused = false;
    this.spans = [];
    this.activeSpanIndex = 0;
  }

  isActive(): boolean {
    return this.speaking && !this.paused;
  }

  sample(nowMs = performance.now()): MikaVisemeFrame {
    if (!this.speaking || this.paused || this.spans.length === 0) {
      return SILENT_VISEME_FRAME;
    }

    if (this.receivedBoundary) {
      const span = this.spans[this.activeSpanIndex];
      if (!span) return SILENT_VISEME_FRAME;
      const elapsed = Math.max(0, nowMs - this.spanStartedAtMs);
      // After a word finishes and before the next boundary arrives, settle cleanly near rest
      if (elapsed >= span.durationMs) {
        return buildVisemeFrame("sil", false);
      }
      const stepIdx = Math.min(
        span.visemes.length - 1,
        Math.floor((elapsed / span.durationMs) * span.visemes.length)
      );
      return buildVisemeFrame(span.visemes[stepIdx], true, 0.95);
    }

    // Platform voices without per-word onboundary still stay strictly bounded by start..end
    const elapsedTotal = Math.max(0, nowMs - this.startedAtMs);
    if (elapsedTotal >= this.totalDurationMs) {
      return SILENT_VISEME_FRAME;
    }

    let cursor = 0;
    for (const span of this.spans) {
      if (elapsedTotal < cursor + span.durationMs) {
        const localElapsed = elapsedTotal - cursor;
        const stepIdx = Math.min(
          span.visemes.length - 1,
          Math.floor((localElapsed / span.durationMs) * span.visemes.length)
        );
        return buildVisemeFrame(span.visemes[stepIdx], true, 0.9);
      }
      cursor += span.durationMs;
    }

    return SILENT_VISEME_FRAME;
  }
}
