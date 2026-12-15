import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveTeacherBehavior } from "../src/avatar/engine/lessonBehavior";
import {
  SpeechLipSyncDriver,
  wordToVisemeSequence,
} from "../src/avatar/engine/visemeSync";
import { computeTeacherPoseTargets } from "../src/avatar/components/teacherPoseTargets";
import type { MikaTeacherState } from "../src/avatar/types/teacher";
import {
  findLessonStepVideo,
  normalizeCurriculumToken,
  normalizeSpeechForVideoMatch,
  resolveCueAtTime,
  type LessonStepVideoEntry,
} from "../src/lib/avatar/lessonVideos";
import lessonVideoData from "../src/lib/avatar/lessonVideoData.json";

function main() {
  // 1. Verify all 11 required semantic avatar states are reachable from real classroom events
  const observedStates = new Set<MikaTeacherState>();

  const idle = resolveTeacherBehavior({});
  observedStates.add(idle.state);
  assert.equal(idle.state, "idle");

  const greeting = resolveTeacherBehavior({
    isIntroStep: true,
    subject: "Mathematics",
    speechText: "Welcome! Today we will learn shapes.",
  });
  observedStates.add(greeting.state);
  assert.equal(greeting.state, "greeting");
  assert.equal(greeting.gesture, "wave");

  const listening = resolveTeacherBehavior({
    subject: "Mathematics",
    askStatus: "typing",
  });
  observedStates.add(listening.state);
  assert.equal(listening.state, "listening");
  assert.equal(listening.lookTarget, "student");

  const thinking = resolveTeacherBehavior({
    subject: "Mathematics",
    askStatus: "loading",
  });
  observedStates.add(thinking.state);
  assert.equal(thinking.state, "thinking");
  assert.equal(thinking.gesture, "thinking");

  const explainingMath = resolveTeacherBehavior({
    subject: "Mathematics",
    topic: "Fractions",
    boardInstruction: "Show 1/2 fraction bar on board",
    speechText: "A fraction represents equal parts of a whole.",
    isSpeaking: true,
    stepIndex: 1,
  });
  observedStates.add(explainingMath.state);
  assert.equal(explainingMath.state, "explaining");
  assert.equal(explainingMath.subjectMood, "mathematics");

  const emphasizing = resolveTeacherBehavior({
    subject: "Mathematics",
    speechText: "Remember this key formula carefully before solving.",
    isSpeaking: true,
    stepIndex: 2,
  });
  observedStates.add(emphasizing.state);
  assert.equal(emphasizing.state, "emphasizing");
  assert.equal(emphasizing.pace, "calm");

  const asking = resolveTeacherBehavior({
    subject: "Science",
    speechText: "What happens when water boils at 100 degrees?",
    isSpeaking: true,
    stepIndex: 2,
  });
  observedStates.add(asking.state);
  assert.equal(asking.state, "asking_question");
  assert.equal(asking.lookTarget, "student");
  assert.equal(asking.emotion, "curious");

  const quizScreen = resolveTeacherBehavior({
    subject: "Mathematics",
    isQuestionScreen: true,
  });
  assert.equal(quizScreen.state, "asking_question");

  const encouraging = resolveTeacherBehavior({
    subject: "Mathematics",
    answerOutcome: "incorrect",
  });
  observedStates.add(encouraging.state);
  assert.equal(encouraging.state, "encouraging");
  assert.equal(encouraging.emotion, "encouraging");

  const celebrating = resolveTeacherBehavior({
    subject: "Mathematics",
    answerOutcome: "correct",
  });
  observedStates.add(celebrating.state);
  assert.equal(celebrating.state, "celebrating");
  assert.equal(celebrating.gesture, "celebrate");

  const speakingReply = resolveTeacherBehavior({
    subject: "English",
    askStatus: "answering",
    isSpeaking: true,
    speechText: "Sure, let me clarify that part for you.",
  });
  observedStates.add(speakingReply.state);
  assert.equal(speakingReply.state, "speaking");

  const complete = resolveTeacherBehavior({
    subject: "Mathematics",
    isLessonComplete: true,
  });
  observedStates.add(complete.state);
  assert.equal(complete.state, "lesson_complete");

  assert.equal(
    observedStates.size,
    11,
    `Expected all 11 semantic teacher states to be reachable, got ${observedStates.size}`
  );

  // 2. Science vs Mathematics expressive behavior differentiation + Hindi detection
  const scienceBehavior = resolveTeacherBehavior({
    subject: "Science",
    topic: "Light and Shadows",
    speechText: "Look at how light travels in a straight beam!",
    isSpeaking: true,
    stepIndex: 1,
  });
  assert.equal(scienceBehavior.subjectMood, "science");
  assert.equal(scienceBehavior.emotion, "excited");
  assert.equal(scienceBehavior.pace, "energetic");

  const hindiQuestion = resolveTeacherBehavior({
    subject: "Mathematics",
    speechText: "क्या आप बता सकते हैं कि गोला कैसा दिखता है?",
    isSpeaking: true,
    stepIndex: 1,
  });
  assert.equal(hindiQuestion.state, "asking_question");
  assert.equal(hindiQuestion.lookTarget, "student");

  // 3. Viseme synchronization tests (English + Hindi + zero fake motion when silent/paused)
  const enSeq = wordToVisemeSequence("mama");
  assert.ok(enSeq.includes("MBP") && enSeq.includes("AA"));

  const hiSeq = wordToVisemeSequence("नमस्ते");
  assert.ok(hiSeq.length > 0, "Expected Devanagari Hindi text to map to visemes");

  const driver = new SpeechLipSyncDriver();
  assert.equal(driver.isActive(), false);
  assert.equal(driver.sample(1000).jawOpen, 0, "Mouth must stay closed before speech starts");

  driver.start("Hello world, look at this circle.", 1.0, 1000);
  assert.equal(driver.isActive(), true);
  driver.onBoundary(0, 1005);
  const firstFrame = driver.sample(1080);
  assert.equal(firstFrame.isActive, true);
  assert.ok(firstFrame.jawOpen > 0, "Expected active jaw movement during spoken word");

  driver.onBoundary(13, 1500); // "look"
  const oFrame = driver.sample(1580);
  assert.equal(oFrame.isActive, true);

  driver.pause();
  assert.equal(driver.isActive(), false);
  assert.equal(driver.sample(1600).jawOpen, 0, "Mouth must stop moving when paused");

  driver.resume(1700);
  assert.equal(driver.isActive(), true);

  driver.stop();
  assert.equal(driver.isActive(), false);
  assert.equal(driver.sample(1800).jawOpen, 0, "Mouth must close immediately when speech stops");

  // 4. Pose target differentiation across key states
  const mathPose = computeTeacherPoseTargets(explainingMath, true, 1.2);
  const sciencePose = computeTeacherPoseTargets(scienceBehavior, true, 1.2);
  const askPose = computeTeacherPoseTargets(asking, false, 1.2);
  assert.notEqual(mathPose.rForearmY, sciencePose.rForearmY);
  assert.ok(Math.abs(askPose.headRoll) > 0.05, "Asking pose should have inquisitive head tilt");

  // 5. Custom CC0 MPFB2 rigged GLB teacher model & attribution checks
  const modelPath = path.join(process.cwd(), "public", "avatars", "mika-teacher.glb");
  const creditsPath = path.join(process.cwd(), "public", "avatars", "CREDITS.md");
  assert.ok(fs.existsSync(modelPath), "Missing public/avatars/mika-teacher.glb");
  assert.ok(fs.existsSync(creditsPath), "Missing public/avatars/CREDITS.md attribution");
  const creditsText = fs.readFileSync(creditsPath, "utf8");
  assert.ok(creditsText.includes("CC0"), "Expected CC0 attribution in CREDITS.md");

  const glbBuf = fs.readFileSync(modelPath);
  assert.equal(glbBuf.slice(0, 4).toString("ascii"), "glTF");
  assert.ok(glbBuf.length < 5 * 1024 * 1024, `Expected compressed GLB under 5 MB, got ${glbBuf.length}`);
  const jsonLen = glbBuf.readUInt32LE(12);
  const gltfJson = JSON.parse(glbBuf.slice(20, 20 + jsonLen).toString("utf8"));
  const nodes: Array<{ name: string; mesh?: number }> = gltfJson.nodes ?? [];
  const nodeNames = new Set(nodes.map((n) => n.name));
  assert.ok(nodeNames.has("Human_export"), "Expected Human_export facial/body node in mika-teacher.glb");
  assert.ok(nodeNames.has("Human.crudelabcoatopen_export"), "Expected white teacher coat node");
  assert.ok(nodeNames.has("Human.m_opticals01_export"), "Expected optical glasses node");
  assert.ok(nodeNames.has("MikaCoreGlow_export"), "Expected cyan AI collar core node");
  const faceNode = nodes.find((n) => n.name === "Human_export");
  assert.ok(faceNode && typeof faceNode.mesh === "number", "Expected mesh index on Human_export");
  const faceMesh = gltfJson.meshes?.[faceNode.mesh];
  const morphCount = faceMesh?.primitives?.[0]?.targets?.length ?? 0;
  assert.equal(morphCount, 66, "Expected 66 ARKit + Oculus viseme blendshapes on Human_export");

  // 6. Futuristic rig, living facial sprite atlas & hybrid video manifest checks
  assert.equal(normalizeCurriculumToken("Shapes and Space"), "shapes-and-space");
  assert.equal(normalizeCurriculumToken("Identifying Shapes"), "identifying-shapes");
  assert.equal(normalizeSpeechForVideoMatch("  Hello   World! "), "hello world!");

  const futuristicRef = path.join(process.cwd(), "public", "avatars", "mika-futuristic-ref.jpg");
  const futuristicBg = path.join(process.cwd(), "public", "avatars", "mika-futuristic-bg.jpg");
  const rigJsonPath = path.join(process.cwd(), "public", "avatars", "mika-futuristic-rig", "rig.json");
  const atlasJsonPath = path.join(process.cwd(), "public", "avatars", "mika-futuristic-atlas", "atlas.json");
  assert.ok(fs.existsSync(futuristicRef), "Missing public/avatars/mika-futuristic-ref.jpg");
  assert.ok(fs.existsSync(futuristicBg), "Missing public/avatars/mika-futuristic-bg.jpg");
  assert.ok(fs.existsSync(rigJsonPath), "Missing mika-futuristic-rig/rig.json");
  assert.ok(fs.existsSync(atlasJsonPath), "Missing mika-futuristic-atlas/atlas.json");

  const rigJson = JSON.parse(fs.readFileSync(rigJsonPath, "utf8")) as {
    bgImageUrl: string;
    layers: Record<string, { url: string }>;
  };
  assert.equal(rigJson.bgImageUrl, "/avatars/mika-futuristic-bg.jpg");
  for (const layer of Object.values(rigJson.layers)) {
    const layerFile = path.join(process.cwd(), "public", layer.url.replace(/^\/+/, ""));
    assert.ok(fs.existsSync(layerFile), `Missing rig layer: ${layerFile}`);
  }

  const atlasJson = JSON.parse(fs.readFileSync(atlasJsonPath, "utf8")) as {
    baseImageUrl: string;
    sprites: Record<string, string>;
  };
  assert.equal(atlasJson.baseImageUrl, "/avatars/mika-futuristic-ref.jpg");
  for (const spriteUrl of Object.values(atlasJson.sprites)) {
    const spriteFile = path.join(process.cwd(), "public", spriteUrl.replace(/^\/+/, ""));
    assert.ok(fs.existsSync(spriteFile), `Missing sprite patch: ${spriteFile}`);
  }
  assert.ok(creditsText.includes("Apache License 2.0"), "Expected Apache-2.0 credits in CREDITS.md");

  const videoEntries =
    (lessonVideoData as { entries?: LessonStepVideoEntry[] }).entries ?? [];
  assert.ok(videoEntries.length >= 1, "Expected at least Step 0 registered in lessonVideoData.json");
  for (const entry of videoEntries) {
    assert.equal(entry.posterUrl, "/avatars/mika-futuristic-ref.jpg");
    const mp4Path = path.join(process.cwd(), "public", entry.videoUrl.replace(/^\/+/, ""));
    assert.ok(fs.existsSync(mp4Path), `Missing pre-rendered lesson MP4: ${mp4Path}`);
    assert.ok(fs.statSync(mp4Path).size > 50_000, `Unexpectedly tiny MP4: ${mp4Path}`);
    assert.ok(entry.lines.length >= 1, `Expected line cues on ${entry.id}`);
  }

  const firstEntry = videoEntries[0];
  const matched = findLessonStepVideo({
    classNumber: firstEntry.classNumber,
    subject: "Mathematics",
    chapter: "Shapes and Space",
    topic: "Identifying Shapes",
    stepIndex: firstEntry.stepIndex,
    language: "English",
    teacherSpeech: `  ${firstEntry.lines.map((l) => l.text).join("   ")} `,
  });
  assert.ok(matched && matched.id === firstEntry.id, "Expected display-name + whitespace-tolerant match");

  const mismatchedSpeech = findLessonStepVideo({
    classNumber: firstEntry.classNumber,
    subject: "Mathematics",
    chapter: "Shapes and Space",
    topic: "Identifying Shapes",
    stepIndex: firstEntry.stepIndex,
    language: "English",
    teacherSpeech: "Completely different dynamically generated AI response",
  });
  assert.equal(mismatchedSpeech, null, "Must never play pre-rendered video when speech text differs");

  const midCue = resolveCueAtTime(firstEntry, 0.01);
  assert.equal(midCue.lineIndex, 0);
  assert.equal(midCue.wordIndex, 0);

  console.log("ALL AVATAR TEACHER BEHAVIOR & VISEME SYNC TESTS PASSED");
}

main();
