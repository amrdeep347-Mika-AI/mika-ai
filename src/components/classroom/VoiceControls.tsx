"use client";

import { useEffect, useRef, useState } from "react";

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResultEvent {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultItem>>;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

interface Props {
  onTranscript: (text: string) => void;
}

export default function VoiceControls({ onTranscript }: Props) {
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const speechWindow = window as SpeechWindow;
    const SpeechRecognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      const timer = window.setTimeout(() => setSupported(false), 0);
      return () => window.clearTimeout(timer);
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();

      if (text) {
        onTranscript(text);
      }
    };

    recognition.onerror = (event) => {
      console.log("Speech Error:", event.error);
      setListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
    };
  }, [onTranscript]);

  async function startListening() {
    if (!recognitionRef.current || listening) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      stream.getTracks().forEach((track) => track.stop());

      recognitionRef.current.start();
    } catch (err) {
      console.error("❌ Microphone error:", err);
    }
  }

  if (!supported) {
    return (
      <div className="rounded-xl bg-red-100 p-4 text-red-700">
        Your browser doesn&apos;t support Speech Recognition.
        Please use Google Chrome or Microsoft Edge.
      </div>
    );
  }

  return (
    <button
      onClick={startListening}
      disabled={listening}
      className={`rounded-xl px-6 py-3 font-semibold text-white transition ${
        listening
          ? "bg-red-600 animate-pulse"
          : "bg-green-600 hover:bg-green-700"
      }`}
    >
      {listening ? "🎙 Listening..." : "🎤 Speak to Mika"}
    </button>
  );
}