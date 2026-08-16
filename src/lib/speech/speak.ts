let currentUtterance: SpeechSynthesisUtterance | null = null;

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onBoundary?: (event: SpeechSynthesisEvent) => void;
}

export async function speak(text: string, callbacks: SpeechCallbacks = {}) {
  return new Promise<void>((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    currentUtterance = utterance;
    utterance.rate = 0.95;
    utterance.pitch = 1.1;
    utterance.volume = 1;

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
  if (typeof window !== "undefined") window.speechSynthesis.cancel();
  currentUtterance = null;
}
