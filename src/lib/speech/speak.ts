export interface SpeechCallbacks {
  lang?: "en-IN" | "hi-IN";
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onBoundary?: (event: SpeechSynthesisEvent) => void;
}

const PREFERRED_FEMALE_VOICE_HINTS = [
  "neerja",
  "swara",
  "heera",
  "kalpana",
  "lekha",
  "aria",
  "jenny",
  "samantha",
  "google हिन्दी",
  "google hindi",
  "google uk english female",
  "natural",
  "female",
];

let activeUtteranceToken = 0;

export function detectSpeechLanguage(
  text: string,
  requested?: "en-IN" | "hi-IN"
): "en-IN" | "hi-IN" {
  // Always honor Devanagari characters if present; otherwise honor requested language
  if (/[\u0900-\u097F]/.test(text)) {
    return "hi-IN";
  }
  return requested ?? "en-IN";
}

export function pickPreferredVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: "en-IN" | "hi-IN"
): SpeechSynthesisVoice | undefined {
  const exactLang = voices.filter(
    (v) => v.lang.toLowerCase() === targetLang.toLowerCase()
  );
  const langPrefix = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(targetLang.split("-")[0])
  );
  const pool = exactLang.length > 0 ? exactLang : langPrefix;

  for (const hint of PREFERRED_FEMALE_VOICE_HINTS) {
    const match = pool.find((v) => v.name.toLowerCase().includes(hint));
    if (match) return match;
  }

  return pool[0];
}

export function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

async function resolveVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSynthesisAvailable()) {
    return [];
  }
  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) return immediate;

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener("voiceschanged", finish, { once: true });
    window.setTimeout(finish, 250);
  });
}

export async function speak(text: string, callbacks: SpeechCallbacks = {}) {
  if (!isSpeechSynthesisAvailable() || !text.trim()) {
    return;
  }

  const token = ++activeUtteranceToken;
  const voices = await resolveVoices();

  if (token !== activeUtteranceToken) {
    return;
  }

  return new Promise<void>((resolve) => {
    const targetLang = detectSpeechLanguage(text, callbacks.lang);
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    const clampedRate =
      typeof callbacks.rate === "number" && Number.isFinite(callbacks.rate)
        ? Math.min(1.4, Math.max(0.55, callbacks.rate))
        : 0.95;
    utterance.rate = clampedRate;
    utterance.pitch = 1.06;
    utterance.volume = 1;

    const matchedVoice = pickPreferredVoice(voices, targetLang);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (token === activeUtteranceToken) {
        callbacks.onEnd?.();
      }
      resolve();
    };

    utterance.onstart = () => {
      if (token === activeUtteranceToken) {
        callbacks.onStart?.();
      }
    };
    utterance.onboundary = (event) => {
      if (token === activeUtteranceToken) {
        callbacks.onBoundary?.(event);
      }
    };
    utterance.onpause = () => {
      if (token === activeUtteranceToken) {
        callbacks.onPause?.();
      }
    };
    utterance.onresume = () => {
      if (token === activeUtteranceToken) {
        callbacks.onResume?.();
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    window.speechSynthesis.speak(utterance);
  });
}

export function pauseSpeaking() {
  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    window.speechSynthesis.pause();
  }
}

export function resumeSpeaking() {
  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    window.speechSynthesis.resume();
  }
}

export function stopSpeaking() {
  activeUtteranceToken += 1;
  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    window.speechSynthesis.cancel();
  }
}
