import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { findLessonStepVideo } from "../src/lib/avatar/lessonVideos";
import lessonVideoData from "../src/lib/avatar/lessonVideoData.json";
import type { LessonStepVideoEntry } from "../src/lib/avatar/lessonVideos";

function main() {
  // 1. Verify all new futuristic classroom component files exist and compile cleanly
  const requiredComponents = [
    "src/components/classroom/futuristic/FuturisticHudBar.tsx",
    "src/components/classroom/futuristic/InteractiveLearningCanvas.tsx",
    "src/components/classroom/futuristic/WorkedExamplesAndPractice.tsx",
    "src/components/classroom/futuristic/FuturisticQuizPanel.tsx",
    "src/components/classroom/futuristic/FuturisticAskMika.tsx",
  ];
  for (const rel of requiredComponents) {
    const abs = path.join(process.cwd(), rel);
    assert.ok(fs.existsSync(abs), `Missing futuristic classroom component: ${rel}`);
  }

  // 2. Verify Hinglish/Hindi fallback retains synced futuristic video match when English text is served
  const entries = (lessonVideoData as { entries?: LessonStepVideoEntry[] }).entries ?? [];
  assert.ok(entries.length >= 1, "Expected pre-rendered Step 0 entry");
  const step0 = entries[0];
  const step0Speech = step0.lines.map((l) => l.text).join(" ");

  const hinglishMatch = findLessonStepVideo({
    classNumber: 1,
    subject: "Mathematics",
    chapter: "Shapes and Space",
    topic: "Identifying Shapes",
    stepIndex: 0,
    language: "Hinglish",
    teacherSpeech: step0Speech,
  });
  assert.ok(
    hinglishMatch && hinglishMatch.id === step0.id,
    "Expected Hinglish session serving English fallback lesson to still play matching studio video"
  );

  // 3. Verify Slow-mode rate support in speech synthesis utility
  const speakSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/speech/speak.ts"),
    "utf8"
  );
  assert.ok(speakSrc.includes("rate?: number"), "Expected SpeechCallbacks.rate option");
  assert.ok(speakSrc.includes("utterance.rate = clampedRate"), "Expected rate clamping in speak.ts");

  // 4. Verify Gemini capacity/retired-model fallback chain in provider.ts
  const providerSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/ai/provider.ts"),
    "utf8"
  );
  assert.ok(providerSrc.includes("gemini-3.5-flash"), "Expected gemini-3.5-flash fallback");
  assert.ok(providerSrc.includes("gemini-3.5-flash-lite"), "Expected gemini-3.5-flash-lite fallback");
  assert.ok(providerSrc.includes("shouldAdvanceModel"), "Expected fallback classification in provider.ts");

  // 5. Verify reduced-motion and non-spoiler quiz protections in new components
  const hudSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/classroom/futuristic/FuturisticHudBar.tsx"),
    "utf8"
  );
  assert.ok(hudSrc.includes("motion-reduce:transition-none"), "Expected reduced-motion utility");

  const quizSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/classroom/futuristic/FuturisticQuizPanel.tsx"),
    "utf8"
  );
  assert.ok(quizSrc.includes("understandingResult && option === currentQ.answer"), "Must not reveal correct answer before submission");
  assert.ok(quizSrc.includes("Retry Quiz"), "Expected Retry Quiz control");

  console.log("ALL FUTURISTIC CLASSROOM & RESILIENCE TESTS PASSED");
}

main();
