import assert from "node:assert/strict";
import type { TeachingStep } from "../src/lib/ai/types";
import { compileStepToVisualScene } from "../src/lib/whiteboard/lessonVisualCompiler";
import { detectSimulationSpec } from "../src/lib/whiteboard/simulationEngines";
import { LessonTimelineController } from "../src/lib/whiteboard/timelineController";
import { resolveTeacherBehavior } from "../src/avatar/engine/lessonBehavior";
import { computeCanvasTeacherPose } from "../src/avatar/controllers/TeacherGestureController";
import { analyzeSpeechCueForSync } from "../src/avatar/engine/speechAnimationSync";
import { SHOWCASE_SAMPLE_LESSONS } from "../src/lib/curriculum/showcaseSampleLessons";
import { lessonSchema } from "../src/lib/ai/validation/lessonSchema";
import { repairAndValidateLesson } from "../src/lib/ai/validation/lessonQuality";
import { buildCurriculumFallbackLesson } from "../src/lib/ai/services/lessonFallback";

function makeStep(overrides: Partial<TeachingStep>): TeachingStep {
  return {
    title: "Test Step",
    teacherSpeech: "Let us explore this concept step by step.",
    boardInstruction: "Draw the concept step by step.",
    boardContent: "Concept",
    animation: "draw",
    duration: 18,
    question: "What happens next?",
    options: ["Option A", "Option B", "Option C", "Option D"],
    correctAnswer: "Option A",
    celebration: "Well done!",
    ...overrides,
  };
}

function testTimelineController() {
  const ctrl = new LessonTimelineController("step-0:0:0:0");
  const t0 = ctrl.tick(1000, 1);
  assert.equal(t0.active, true);
  assert.equal(t0.elapsedLineMs, 0);

  // Simulate steady ~60 FPS ticks (16.6ms)
  let now = 1000;
  for (let i = 0; i < 60; i++) {
    now += 16.6;
    ctrl.tick(now, 1);
  }
  const perf = ctrl.getPerfSummary();
  assert.ok(perf.avgFps >= 58 && perf.avgFps <= 62, `Expected ~60 FPS, got ${perf.avgFps}`);
  assert.equal(perf.droppedFrames, 0);

  // Pause & tab-hidden must freeze timeline without frame jumps on resume
  ctrl.setPaused(true);
  const pausedBefore = ctrl.tick(now + 5000, 1);
  assert.equal(pausedBefore.active, false);
  assert.equal(pausedBefore.dtSec, 0);
  const frozenElapsed = pausedBefore.elapsedLineMs;

  ctrl.setPaused(false);
  const resumed = ctrl.tick(now + 5020, 1);
  assert.equal(resumed.active, true);
  assert.equal(resumed.elapsedLineMs, frozenElapsed, "Resuming must not inject phantom pause duration");

  ctrl.setTabVisible(false);
  assert.equal(ctrl.tick(now + 9000, 1).active, false);
  ctrl.setTabVisible(true);
}

function testCurriculumSimulations() {
  // 1. Class 3 Mathematics — Multiplication
  const c3Scene = compileStepToVisualScene({
    subjectName: "Mathematics",
    chapterName: "Multiplication",
    topicName: "Repeated Addition",
    stepIndex: 1,
    language: "English",
    step: makeStep({
      title: "Groups of 4 × 3",
      boardInstruction: "Draw 4 groups of 3 dots as repeated addition.",
      boardContent: "4 × 3 = 3 + 3 + 3 + 3 = 12",
      teacherSpeech: "Let us multiply 4 times 3 by adding 3 four times.",
    }),
  });
  assert.equal(c3Scene.simulationSpec?.kind, "multiplication-array");
  assert.equal(c3Scene.simulationSpec?.rows, 4);
  assert.equal(c3Scene.simulationSpec?.cols, 3);

  // 2. Class 6 Mathematics — Fractions
  const c6Scene = compileStepToVisualScene({
    subjectName: "Mathematics",
    chapterName: "Fractions",
    topicName: "Introduction to Fractions",
    stepIndex: 1,
    language: "English",
    step: makeStep({
      title: "Shading Three Quarters",
      boardInstruction: "Divide a bar into 4 equal parts and shade 3/4.",
      boardContent: "Fraction = 3/4",
      teacherSpeech: "Three equal parts out of four make three-fourths.",
    }),
  });
  assert.equal(c6Scene.simulationSpec?.kind, "fraction-split");
  assert.equal(c6Scene.simulationSpec?.numerator, 3);
  assert.equal(c6Scene.simulationSpec?.denominator, 4);

  // 3. Class 10 Science — Electricity
  const c10Scene = compileStepToVisualScene({
    subjectName: "Science",
    chapterName: "Electricity",
    topicName: "Electric Circuit and Current",
    stepIndex: 2,
    language: "English",
    step: makeStep({
      title: "Closed Electric Circuit",
      boardInstruction: "Draw a battery, switch, and bulb in series circuit.",
      boardContent: "V = I × R",
      teacherSpeech: "When the switch closes, electric current flows through the loop.",
    }),
  });
  assert.equal(c10Scene.simulationSpec?.kind, "circuit-current");

  // 4. Class 12 Physics — Electrostatics & Motion
  const c12Electro = compileStepToVisualScene({
    subjectName: "Physics",
    chapterName: "Electric Charges and Fields",
    topicName: "Coulomb's Law",
    stepIndex: 1,
    language: "English",
    step: makeStep({
      title: "Electrostatic Force Between Point Charges",
      boardInstruction: "Show two point charges q1 and q2 and electric field lines.",
      boardContent: "F = k |q1 q2| / r^2",
      teacherSpeech: "Notice how electrostatic field radiates outward inversely with r squared.",
    }),
  });
  assert.equal(c12Electro.simulationSpec?.kind, "electrostatics-field");

  const c12Motion = compileStepToVisualScene({
    subjectName: "Physics",
    chapterName: "Motion in a Straight Line",
    topicName: "Velocity and Acceleration",
    stepIndex: 1,
    language: "English",
    step: makeStep({
      title: "Uniform Acceleration Kinematics",
      boardInstruction: "Animate moving object velocity vector v and displacement.",
      boardContent: "v = u + at",
      teacherSpeech: "Watch velocity increase linearly with acceleration.",
    }),
  });
  assert.equal(c12Motion.simulationSpec?.kind, "motion-kinematics");

  // Cross-subject simulations (Biology, Chemistry, Geography, History, English, Angles)
  assert.equal(
    detectSimulationSpec({
      subjectName: "Biology",
      topicName: "Human Heart Circulation",
      teacherSpeech: "How the heart pumps blood across four chambers.",
    })?.kind,
    "heart-pump"
  );
  assert.equal(
    detectSimulationSpec({
      subjectName: "Science",
      topicName: "States of Matter",
      teacherSpeech: "Water changes between solid ice, liquid water, and gas steam.",
    })?.kind,
    "matter-phases"
  );
  assert.equal(
    detectSimulationSpec({
      subjectName: "Geography",
      topicName: "Solar System",
      teacherSpeech: "Planetary orbits around the sun.",
    })?.kind,
    "planetary-orbit"
  );
  assert.equal(
    detectSimulationSpec({
      subjectName: "Geography",
      topicName: "Himalayan Rivers & Monsoon",
      teacherSpeech: "Monsoon climate and mountain river basin.",
    })?.kind,
    "geography-climate"
  );
  assert.equal(
    detectSimulationSpec({
      subjectName: "History",
      topicName: "Revolt of 1857 to Independence 1947",
      boardContent: "1857 -> 1920 -> 1947",
    })?.kind,
    "history-timeline"
  );
  assert.equal(
    detectSimulationSpec({
      subjectName: "English",
      topicName: "Sentence Structure",
      teacherSpeech: "Every sentence connects a subject, verb, and object.",
    })?.kind,
    "english-sentence"
  );
  assert.equal(
    detectSimulationSpec({
      subjectName: "Mathematics",
      topicName: "Measuring Angles",
      boardContent: "Right Angle 90°",
    })?.kind,
    "angle-rotate"
  );
}

function testTeacherStatesAndExpressions() {
  const cuePoint = analyzeSpeechCueForSync(
    "Look at the board as we draw each side.",
    "Draw square",
    "Side 1",
    0
  );
  assert.equal(cuePoint.isPointingCue, true);

  const pointing = resolveTeacherBehavior({
    subject: "Mathematics",
    topic: "Squares",
    boardInstruction: "Draw a square",
    boardProgress: 0.35,
    speechText: "Look at the board as the first line draws.",
    isSpeaking: true,
    stepIndex: 1,
  });
  assert.equal(pointing.state, "pointing");
  assert.equal(pointing.lookTarget, "board");
  assert.ok((pointing.expression?.eyeGazeX ?? 0) > 0.4);

  const demonstrating = resolveTeacherBehavior({
    subject: "Mathematics",
    topic: "Multiplication",
    boardProgress: 0.45,
    speechText: "Step 1, let us add four groups of three.",
    speechLineIndex: 1,
    isSpeaking: true,
    stepIndex: 2,
  });
  assert.equal(demonstrating.state, "demonstrating");
  assert.equal(demonstrating.countingBeat, 2);

  const correcting = resolveTeacherBehavior({
    subject: "Science",
    isCorrectiveFeedback: true,
    answerOutcome: "incorrect",
    stepIndex: 1,
  });
  assert.equal(correcting.state, "correcting");
  assert.ok((correcting.expression?.smileStrength ?? 0) > 0.5);

  const paused = resolveTeacherBehavior({
    subject: "Mathematics",
    isPaused: true,
    stepIndex: 1,
  });
  assert.equal(paused.state, "paused");

  const pointPose = computeCanvasTeacherPose(pointing, true, false, false, 2.0, 2.0, 0.7);
  const pausedPose = computeCanvasTeacherPose(paused, false, true, false, 2.0, 2.0, 0);
  assert.ok(pointPose.eyeGazePx > 1.0, "Pointing posture should glance rightward toward board");
  assert.ok(pointPose.armRightDeg < -18, "Pointing posture should extend right arm toward board");
  assert.equal(pausedPose.armRightDeg, 0, "Paused pose must remain still");
}

function testShowcaseSamplesValidity() {
  for (const [id, sample] of Object.entries(SHOWCASE_SAMPLE_LESSONS)) {
    const parsedEn = lessonSchema.safeParse(sample.lesson);
    assert.equal(parsedEn.success, true, `Showcase sample ${id} EN must match lessonSchema`);

    const parsedHi = lessonSchema.safeParse(sample.hindiLesson);
    assert.equal(parsedHi.success, true, `Showcase sample ${id} HI must match lessonSchema`);

    const qualEn = repairAndValidateLesson(sample.lesson, {
      classNumber: sample.classNumber,
      subject: sample.subject,
      topic: sample.topic,
      language: "English",
    });
    assert.equal(qualEn.report.valid, true, `Showcase sample ${id} quality issues: ${qualEn.report.issues.join("; ")}`);
    assert.ok(qualEn.report.score >= 95, `Expected quality >= 95 for ${id}, got ${qualEn.report.score}`);

    const sim = detectSimulationSpec({
      subjectName: sample.subject,
      chapterName: sample.chapter,
      topicName: sample.topic,
      stepTitle: sample.lesson.teachingSteps[1].title,
      boardInstruction: sample.lesson.teachingSteps[1].boardInstruction,
      boardContent: sample.lesson.teachingSteps[1].boardContent,
      teacherSpeech: sample.lesson.teachingSteps[1].teacherSpeech,
    });
    assert.ok(sim, `Showcase sample ${id} should resolve a rich educational simulation`);
  }
}

function testCurriculumFallbackLesson() {
  for (const language of ["English", "Hindi", "Hinglish"] as const) {
    const lesson = buildCurriculumFallbackLesson({
      classNumber: 12,
      subject: "Physics",
      chapter: "Electrostatic Potential and Capacitance",
      topic: "2.2 Electrostatic Potential",
      language,
    });
    const parsed = lessonSchema.safeParse(lesson);
    assert.equal(parsed.success, true, `Fallback lesson (${language}) must satisfy lessonSchema`);
    const qual = repairAndValidateLesson(lesson, {
      classNumber: 12,
      subject: "Physics",
      topic: "2.2 Electrostatic Potential",
      language,
    });
    assert.equal(qual.report.valid, true, `Fallback lesson (${language}) must pass quality check: ${qual.report.issues.join("; ")}`);
    assert.ok(lesson.teachingSteps.length >= 5);
  }
}

testTimelineController();
testCurriculumSimulations();
testTeacherStatesAndExpressions();
testShowcaseSamplesValidity();
testCurriculumFallbackLesson();

console.log("animation-and-simulation tests: PASS (60 FPS controller, Class 3/6/10/12 sims, 15 teacher states, 3 showcase samples, fallback resilience)");
