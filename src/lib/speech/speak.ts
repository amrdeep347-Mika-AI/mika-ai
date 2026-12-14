export interface SpeechCallbacks {
  lang?: "en-IN" | "hi-IN";
  onStart?: () => void;
  onEnd?: () => void;
  onBoundary?: (event: SpeechSynthesisEvent) => void;
}

function detectSpeechLanguage(
  text: string,
  requested?: "en-IN" | "hi-IN"
): "en-IN" | "hi-IN" {
  if (requested) return requested;
  // Detect Devanagari script characters for Hindi speech automatically
  return /[\u0900-\u097F]/.test(text) ? "hi-IN" : "en-IN";
}

export async function speak(text: string, callbacks: SpeechCallbacks = {}) {
  return new Promise<void>((resolve) => {
    if (
      typeof window === "undefined" ||
      typeof window.speechSynthesis === "undefined" ||
      !text.trim()
    ) {
      resolve();
      return;
    }

    const targetLang = detectSpeechLanguage(text, callbacks.lang);
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(targetLang.split("-")[0])
      );
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => callbacks.onStart?.();
    utterance.onboundary = (event) => callbacks.onBoundary?.(event);
    utterance.onend = () => {
      callbacks.onEnd?.();
      resolve();
    };
    utterance.onerror = () => {
      callbacks.onEnd?.();
      resolve();
    };

    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    window.speechSynthesis.cancel();
  }
}
