import assert from "node:assert/strict";
import type { TeachingStep } from "../src/lib/ai/types";
import {
  BOARD_MAX_ZOOM,
  BOARD_MIN_ZOOM,
  addAnnotationItem,
  adjustBoardZoom,
  clearAnnotations,
  clientPointToBoardLogical,
  compositeAnnotationFrame,
  createInitialAnnotationHistory,
  redoAnnotation,
  renderBoardAnnotationsCanvas,
  renderCommittedAnnotationsCache,
  resetBoardZoom,
  undoAnnotation,
  type BoardAnnotationItem,
} from "../src/lib/whiteboard/boardAnnotationEngine";
import { planVisualTeachingStrategy } from "../src/lib/whiteboard/visualTeachingIntelligence";
import { compileStepToVisualScene } from "../src/lib/whiteboard/lessonVisualCompiler";
import {
  INTERACTIVE_SIMULATION_CATALOG,
  advanceSimulationChallengeTracker,
  createSimulationChallengeTracker,
  evaluateSimulationState,
  getDefaultSimulationParams,
  getElementInfo,
  resolveInteractiveSimulationId,
  type InteractiveSimulationId,
} from "../src/lib/simulations/simulationCatalog";
import { analyzeSpeechCueForSync } from "../src/avatar/engine/speechAnimationSync";
import { resolveTeacherBehavior } from "../src/avatar/engine/lessonBehavior";
import {
  getBrowserSpeechCapabilities,
  inspectBrowserSpeechVoices,
  resolveSpeechLangForLessonLanguage,
} from "../src/lib/speech/speak";
import { buildStepParticipationActivity } from "../src/lib/classroom/participationEngine";
import {
  LESSON_TIMELINE_PHASES,
  createLessonContinuitySnapshot,
  deriveLessonTimelineState,
  getNextTimelinePhase,
  restoreLessonContinuitySnapshot,
} from "../src/lib/classroom/lessonTimelineOrchestrator";
import {
  getShowcaseLessonForLanguage,
  SHOWCASE_SAMPLE_LESSONS,
} from "../src/lib/curriculum/showcaseSampleLessons";

function makeStep(overrides: Partial<TeachingStep>): TeachingStep {
  return {
    title: "Test Step",
    teacherSpeech: "Let us learn together.",
    boardInstruction: "Write key points on the board.",
    boardContent: "Key concept",
    animation: "draw",
    duration: 12,
    question: "Which choice is correct?",
    options: ["Choice A", "Choice B", "Choice C", "Choice D"],
    correctAnswer: "Choice A",
    celebration: "Well done!",
    ...overrides,
  };
}

function testBoardAnnotationsAndZoom() {
  let state = createInitialAnnotationHistory();
  assert.equal(state.items.length, 0);
  assert.equal(state.zoomScale, 1);

  state = addAnnotationItem(state, {
    id: "a1",
    tool: "freehand",
    color: "#22d3ee",
    strokeWidth: 3,
    points: [
      { x: 10, y: 10 },
      { x: 40, y: 40 },
    ],
  });
  state = addAnnotationItem(state, {
    id: "a2",
    tool: "square",
    color: "#facc15",
    strokeWidth: 3,
    start: { x: 100, y: 100 },
    end: { x: 200, y: 200 },
  });
  state = addAnnotationItem(state, {
    id: "a3",
    tool: "label",
    color: "#34d399",
    position: { x: 150, y: 80 },
    text: "Side = 5 cm",
  });
  assert.equal(state.items.length, 3);

  // Undo & Redo
  state = undoAnnotation(state);
  assert.equal(state.items.length, 2);
  assert.equal(state.redoStack.length, 1);

  state = redoAnnotation(state);
  assert.equal(state.items.length, 3);
  assert.equal(state.redoStack.length, 0);

  // New draw clears redoStack
  state = undoAnnotation(state);
  state = addAnnotationItem(state, {
    id: "a4",
    tool: "triangle",
    color: "#fb7185",
    strokeWidth: 3,
    start: { x: 50, y: 50 },
    end: { x: 150, y: 150 },
  });
  assert.equal(state.redoStack.length, 0);
  assert.equal(state.items.length, 3);

  // Clear
  state = clearAnnotations(state);
  assert.equal(state.items.length, 0);

  // Zoom clamping & reset
  state = adjustBoardZoom(state, 1.5);
  assert.equal(state.zoomScale, BOARD_MAX_ZOOM);
  state = adjustBoardZoom(state, -3);
  assert.equal(state.zoomScale, BOARD_MIN_ZOOM);
  state = resetBoardZoom(state);
  assert.equal(state.zoomScale, 1);

  // Logical coordinate mapping
  const pt = clientPointToBoardLogical(250, 110, {
    left: 50,
    top: 10,
    width: 400,
    height: 200,
  });
  assert.equal(pt.x, 400);
  assert.equal(pt.y, 220);
}

function testVisualTeachingIntelligence() {
  // 1. Simple definition must NOT force gratuitous animations
  const defPlan = planVisualTeachingStrategy({
    subjectName: "Civics",
    chapterName: "Democracy",
    topicName: "Meaning of Democracy",
    stepTitle: "Definition: Meaning of Democracy",
    boardInstruction: "Write the concise definition of democracy.",
    boardContent: "Democracy: Government by the people.",
    teacherSpeech: "Democracy means rule by elected representatives of the people.",
  });
  assert.equal(defPlan.modality, "concise-explanation");
  assert.equal(defPlan.shouldAnimate, false);
  assert.equal(defPlan.recommendedSimulationId, null);

  const defScene = compileStepToVisualScene({
    subjectName: "Civics",
    chapterName: "Democracy",
    topicName: "Meaning of Democracy",
    stepIndex: 0,
    step: makeStep({
      title: "Definition: Meaning of Democracy",
      boardInstruction: "Write the concise definition of democracy.",
      boardContent: "Democracy = rule by the people",
      teacherSpeech: "Democracy means rule by elected representatives.",
    }),
  });
  assert.equal(defScene.visualPlan?.modality, "concise-explanation");
  assert.equal(defScene.simulationSpec, undefined);

  // 2. Scientific Simulation for Class 10 Electricity & Class 12 Electrostatics
  const elecPlan = planVisualTeachingStrategy({
    subjectName: "Science",
    chapterName: "Electricity",
    topicName: "Ohm's Law",
    stepTitle: "Electric Current and Resistance",
    boardContent: "V = I × R",
  });
  assert.equal(elecPlan.modality, "scientific-simulation");
  assert.equal(elecPlan.shouldAnimate, true);
  assert.equal(elecPlan.recommendedSimulationId, "physics-electricity");

  const coulombPlan = planVisualTeachingStrategy({
    subjectName: "Physics",
    chapterName: "Electric Charges and Fields",
    topicName: "Coulomb's Law",
    stepTitle: "Inverse-Square Law",
    boardContent: "F = k |q1 q2| / r^2",
  });
  assert.equal(coulombPlan.modality, "scientific-simulation");
  assert.equal(coulombPlan.recommendedSimulationId, "physics-electrostatics");

  // 3. Mathematical Visualisation for Fractions & Angles
  const fracPlan = planVisualTeachingStrategy({
    subjectName: "Mathematics",
    chapterName: "Fractions",
    topicName: "Equal Parts",
    boardContent: "3/4",
  });
  assert.equal(fracPlan.modality, "mathematical-visualisation");
  assert.equal(fracPlan.recommendedSimulationId, "math-fractions");

  const anglePlan = planVisualTeachingStrategy({
    subjectName: "Mathematics",
    chapterName: "Lines and Angles",
    topicName: "Measuring Angles",
    boardContent: "Right Angle = 90°",
  });
  assert.equal(anglePlan.modality, "mathematical-visualisation");
  assert.equal(anglePlan.recommendedSimulationId, "math-angles");

  // 4. Graph, Timeline, Labelled Illustration, Comparison
  assert.equal(
    planVisualTeachingStrategy({
      subjectName: "Mathematics",
      topicName: "Coordinate Graphs",
      boardContent: "y = 2x + 1",
    }).modality,
    "graph"
  );
  assert.equal(
    planVisualTeachingStrategy({
      subjectName: "History",
      topicName: "Indian Independence Timeline",
      boardContent: "1857 -> 1920 -> 1947",
    }).modality,
    "timeline"
  );
  assert.equal(
    planVisualTeachingStrategy({
      subjectName: "Biology",
      topicName: "Plant Cell Structure",
      boardContent: "Cell wall, chloroplast, nucleus organelles",
    }).modality,
    "labelled-illustration"
  );
  assert.equal(
    planVisualTeachingStrategy({
      subjectName: "Economics",
      stepTitle: "Compare Organized vs Unorganized Sector",
      boardInstruction: "Contrast the two sectors side by side",
      boardContent: "Organized vs Unorganized",
    }).modality,
    "comparison"
  );
}

function testInteractiveSimulationsFramework() {
  const allIds = Object.keys(INTERACTIVE_SIMULATION_CATALOG) as InteractiveSimulationId[];
  assert.equal(allIds.length, 22, "Expected 22 curated NCERT STEM simulation labs");

  const domains = new Set(allIds.map((id) => INTERACTIVE_SIMULATION_CATALOG[id].domain));
  assert.deepEqual(
    [...domains].sort(),
    ["biology", "chemistry", "mathematics", "physics"]
  );

  // Mathematics cause-and-effect checks
  assert.equal(
    evaluateSimulationState("math-fractions", { numerator: 2, denominator: 4 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("math-angles", { angle: 90 }).challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("math-angles", { angle: 125 }).metrics[1].value,
    "Obtuse Angle"
  );
  assert.equal(
    evaluateSimulationState("math-area-perimeter", { length: 6, width: 4 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("math-algebra", { x: 5, b: 4, c: 14 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("math-graphs", { m: 2, c: 1 }).challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("math-probability", { favorable: 4, other: 4 })
      .challengeSatisfied,
    true
  );

  // Physics cause-and-effect checks
  const openCircuit = evaluateSimulationState("physics-electricity", {
    switchClosed: 0,
    voltage: 12,
    resistance: 6,
  });
  assert.equal(openCircuit.metrics[0].value, "0.00 A");
  assert.equal(openCircuit.challengeSatisfied, false);

  const closedCircuit = evaluateSimulationState("physics-electricity", {
    switchClosed: 1,
    voltage: 12,
    resistance: 6,
  });
  assert.equal(closedCircuit.metrics[0].value, "2.00 A");
  assert.equal(closedCircuit.challengeSatisfied, true);

  const fAt1 = evaluateSimulationState("physics-electrostatics", {
    q1: 2,
    q2: -2,
    distance: 1,
  });
  const fAt2 = evaluateSimulationState("physics-electrostatics", {
    q1: 2,
    q2: -2,
    distance: 2,
  });
  assert.equal(fAt2.metrics[2].value, "1 / 4");
  assert.ok(fAt1.metrics[1].value.includes("Attractive"));

  assert.equal(
    evaluateSimulationState("physics-light", { incidence: 45, medium: 2 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("physics-waves", { frequency: 4, amplitude: 3 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("physics-force", { appliedForce: 24, friction: 4, mass: 5 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("physics-motion", { u: 4, a: 4, t: 4 }).challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("physics-magnetism", { facingPole: 0, distance: 2 })
      .challengeSatisfied,
    true
  );

  // Chemistry cause-and-effect checks
  assert.equal(
    evaluateSimulationState("chemistry-atomic", { atomicNumber: 6 }).metrics[1].value,
    "2, 4"
  );
  assert.equal(
    evaluateSimulationState("chemistry-reactions", { h2: 2, o2: 1, h2o: 2 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("chemistry-molecules", { moleculeIdx: 2 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("chemistry-periodic", { atomicNumber: 10 })
      .challengeSatisfied,
    true
  );

  // Biology cause-and-effect checks
  assert.equal(
    evaluateSimulationState("biology-cell", { cellType: 0, organelleIdx: 3 })
      .challengeSatisfied,
    true
  );
  assert.equal(
    evaluateSimulationState("biology-human-body", { bpm: 130 }).challengeSatisfied,
    true
  );
  const photoLimited = evaluateSimulationState("biology-photosynthesis", {
    sunlight: 90,
    co2: 20,
    water: 80,
  });
  assert.equal(photoLimited.metrics[0].value, "20%");
  assert.equal(photoLimited.metrics[2].value, "CO₂");

  const foodChain = evaluateSimulationState("biology-food-chain", { producerKj: 10000 });
  assert.equal(foodChain.challengeSatisfied, true);
  assert.equal(foodChain.metrics[3].value, "10 kJ");

  // Topic resolver checks
  assert.equal(
    resolveInteractiveSimulationId({ chapterName: "Magnetism", topicName: "Magnetic Field Lines" }),
    "physics-magnetism"
  );
  assert.equal(
    resolveInteractiveSimulationId({ chapterName: "Our Environment", topicName: "Food Chain 10% Law" }),
    "biology-food-chain"
  );
}

function testTeacherAndVoiceSynchronisation() {
  const angleCue = analyzeSpeechCueForSync(
    "Look at this angle opening from 0 to 90 degrees.",
    "Draw right angle",
    "Right Angle 90°",
    0
  );
  assert.equal(angleCue.isPointingCue, true);
  assert.equal(angleCue.targetVisualFocus, "angle");
  assert.ok(angleCue.suggestedFocusPoint);

  const pointingAngle = resolveTeacherBehavior({
    subject: "Mathematics",
    topic: "Lines and Angles",
    boardInstruction: "Draw right angle",
    boardProgress: 0.4,
    speechText: "Look at this angle opening to 90 degrees.",
    isSpeaking: true,
    stepIndex: 1,
  });
  assert.equal(pointingAngle.state, "pointing");
  assert.equal(pointingAngle.statusLabel, "Pointing to the angle");

  const questioning = resolveTeacherBehavior({
    subject: "Science",
    speechText: "What do you think happens when we double resistance?",
    isSpeaking: true,
    stepIndex: 2,
  });
  assert.equal(questioning.state, "asking_question");
  assert.equal(questioning.lookTarget, "student");

  const celebrating = resolveTeacherBehavior({
    subject: "Mathematics",
    answerOutcome: "correct",
    stepIndex: 2,
  });
  assert.equal(celebrating.state, "celebrating");

  // Voice language resolution (English, Hindi, Hinglish)
  assert.equal(resolveSpeechLangForLessonLanguage("English", "Ohm's Law"), "en-IN");
  assert.equal(resolveSpeechLangForLessonLanguage("Hindi", "ओम का नियम"), "hi-IN");
  assert.equal(
    resolveSpeechLangForLessonLanguage("Hinglish", "Dekho 90 degree right angle hai"),
    "en-IN"
  );
  assert.equal(
    resolveSpeechLangForLessonLanguage("Hinglish", "यह 90° समकोण है"),
    "hi-IN"
  );

  // Honest browser capability report in non-browser Node runtime
  const cap = getBrowserSpeechCapabilities();
  assert.equal(cap.supported, false);
  assert.ok(cap.disclaimer.toLowerCase().includes("captions"));
}

function testParticipationAndTimelineAndShowcaseLessons() {
  // All 4 required QA showcase lessons compile with accurate visuals + interactive labs
  const requiredLessons: Array<{
    id: keyof typeof SHOWCASE_SAMPLE_LESSONS;
    expectedSim: InteractiveSimulationId;
  }> = [
    { id: "class6-fractions", expectedSim: "math-fractions" },
    { id: "class6-lines-and-angles", expectedSim: "math-angles" },
    { id: "class10-electricity", expectedSim: "physics-electricity" },
    { id: "class12-electrostatics", expectedSim: "physics-electrostatics" },
  ];

  for (const req of requiredLessons) {
    const sample = SHOWCASE_SAMPLE_LESSONS[req.id];
    assert.ok(sample, `Missing required showcase sample ${req.id}`);
    const scene = compileStepToVisualScene({
      subjectName: sample.subject,
      chapterName: sample.chapter,
      topicName: sample.topic,
      step: sample.lesson.teachingSteps[1],
      stepIndex: 1,
      language: "English",
    });
    assert.equal(
      scene.visualPlan?.recommendedSimulationId,
      req.expectedSim,
      `Sample ${req.id} should pair with simulation ${req.expectedSim}`
    );

    // Participation activities across steps cover multiple distinct interactive modes
    const kinds = new Set(
      sample.lesson.teachingSteps.map((step, idx) =>
        buildStepParticipationActivity({ lesson: sample.lesson, step, stepIndex: idx }).kind
      )
    );
    assert.ok(
      kinds.size >= 3,
      `Sample ${req.id} should offer at least 3 distinct participation modes across steps, got ${[...kinds].join(",")}`
    );
  }

  // 7-phase Lesson Timeline transitions & continuity snapshot
  assert.equal(LESSON_TIMELINE_PHASES.length, 7);
  assert.equal(
    deriveLessonTimelineState({
      lessonLoaded: false,
      classroomTab: "concept",
      showUnderstandingCheck: false,
      lessonComplete: false,
      currentStep: 0,
      boardProgress: 0,
      hasVisualOrSim: true,
      hasInteractedInStep: false,
      hasAnsweredStepCheck: false,
    }).activePhase,
    "INTRODUCTION"
  );
  assert.equal(
    deriveLessonTimelineState({
      lessonLoaded: true,
      classroomTab: "concept",
      showUnderstandingCheck: false,
      lessonComplete: false,
      currentStep: 1,
      boardProgress: 0.45,
      hasVisualOrSim: true,
      hasInteractedInStep: false,
      hasAnsweredStepCheck: false,
    }).activePhase,
    "VISUAL_DEMONSTRATION"
  );
  assert.equal(
    deriveLessonTimelineState({
      lessonLoaded: true,
      classroomTab: "concept",
      showUnderstandingCheck: false,
      lessonComplete: false,
      currentStep: 1,
      boardProgress: 0.65,
      hasVisualOrSim: true,
      hasInteractedInStep: true,
      hasAnsweredStepCheck: false,
    }).activePhase,
    "STUDENT_INTERACTION"
  );
  assert.equal(
    deriveLessonTimelineState({
      lessonLoaded: true,
      classroomTab: "practice",
      showUnderstandingCheck: false,
      lessonComplete: false,
      currentStep: 1,
      boardProgress: 1,
      hasVisualOrSim: true,
      hasInteractedInStep: true,
      hasAnsweredStepCheck: true,
    }).activePhase,
    "PRACTICE"
  );
  assert.equal(
    deriveLessonTimelineState({
      lessonLoaded: true,
      classroomTab: "concept",
      showUnderstandingCheck: false,
      lessonComplete: true,
      currentStep: 5,
      boardProgress: 1,
      hasVisualOrSim: true,
      hasInteractedInStep: true,
      hasAnsweredStepCheck: true,
    }).activePhase,
    "RECAP"
  );
  assert.equal(getNextTimelinePhase("VISUAL_DEMONSTRATION"), "STUDENT_INTERACTION");

  const snap = createLessonContinuitySnapshot({
    topicId: "topic-angles-1",
    stepIndex: 2,
    language: "Hindi",
    classroomTab: "concept",
    adaptiveMode: "scaffold",
    isPaused: true,
    askMikaOpen: true,
  });
  assert.equal(snap.stepIndex, 2);
  assert.equal(snap.language, "Hindi");
  assert.equal(snap.askMikaOpen, true);
}

function testRemediationSprintWave3Checks() {
  // 1. Magnetism simulation mathematical consistency (B ∝ 1/r³ matches computed relative axial dipole field!)
  const magSpec = INTERACTIVE_SIMULATION_CATALOG["physics-magnetism"];
  assert.ok(magSpec.formulaLabel.includes("1 / r³"));
  const mag1 = evaluateSimulationState("physics-magnetism", { facingPole: 0, distance: 1 });
  const mag2 = evaluateSimulationState("physics-magnetism", { facingPole: 0, distance: 2 });
  const mag4 = evaluateSimulationState("physics-magnetism", { facingPole: 0, distance: 4 });
  assert.equal(mag1.metrics[1].value, "100%");
  assert.equal(mag2.metrics[1].value, "12.5%", "1/2³ = 12.5%, NOT 25% (1/2²)");
  assert.equal(mag4.metrics[1].value, "1.56%", "1/4³ = 1.5625% -> 1.56%");
  assert.ok(mag2.causeAndEffectSummary.toLowerCase().includes("illustrative"));

  // 2. Periodic table rule & Helium Group 18 exception vs Neon and Argon
  const periodicSpec = INTERACTIVE_SIMULATION_CATALOG["chemistry-periodic"];
  assert.ok(!periodicSpec.formulaLabel.includes("Same Group = Same Valence"));
  assert.ok(periodicSpec.formulaLabel.includes("He has 2"));
  const he = getElementInfo(2);
  const ne = getElementInfo(10);
  const ar = getElementInfo(18);
  assert.equal(he.group, 18);
  assert.equal(he.valence, 2);
  assert.equal(he.valency, 0);
  assert.equal(he.isGroup18DupletException, true);
  assert.equal(ne.valence, 8);
  assert.equal(ar.valence, 8);
  const heEval = evaluateSimulationState("chemistry-periodic", { atomicNumber: 2 });
  assert.ok(heEval.causeAndEffectSummary.toLowerCase().includes("exception"));
  assert.equal(heEval.challengeSatisfied, true);
  const neEval = evaluateSimulationState("chemistry-periodic", { atomicNumber: 10 });
  assert.equal(neEval.challengeSatisfied, true);
  const arEval = evaluateSimulationState("chemistry-periodic", { atomicNumber: 18 });
  assert.equal(arEval.challengeSatisfied, true);

  // 3. Atomic shell capacity 2n² (K=2, L=8, M=18) strictly separated from first-18 filling (2, 8, 8)
  const atomicSpec = INTERACTIVE_SIMULATION_CATALOG["chemistry-atomic"];
  assert.ok(atomicSpec.formulaLabel.includes("M=18"));
  assert.ok(atomicSpec.formulaLabel.includes("2, 8, 8"));
  const atomicAr = evaluateSimulationState("chemistry-atomic", { atomicNumber: 18 });
  assert.equal(atomicAr.metrics[1].value, "2, 8, 8");
  assert.equal(atomicAr.metrics[2].value, "K=2, L=8, M=18");
  assert.ok(atomicAr.causeAndEffectSummary.includes("18 electrons"));

  // 4. ALL 22 simulations start unsatisfied on default parameters + transition tracker rules
  const allIds = Object.keys(INTERACTIVE_SIMULATION_CATALOG) as InteractiveSimulationId[];
  for (const id of allIds) {
    const defaults = getDefaultSimulationParams(id);
    const initialEval = evaluateSimulationState(id, defaults);
    assert.equal(
      initialEval.challengeSatisfied,
      false,
      `Simulation ${id} default parameters must NOT pre-satisfy its challenge`
    );
  }
  // Unsatisfied -> Satisfied by student triggers completion ONCE; pre-satisfied or unrelated changes do NOT
  let tr = createSimulationChallengeTracker(false);
  const step1 = advanceSimulationChallengeTracker(tr, false, true);
  assert.equal(step1.newlyCompleted, false);
  tr = step1.next;
  const step2 = advanceSimulationChallengeTracker(tr, true, true);
  assert.equal(step2.newlyCompleted, true);
  tr = step2.next;
  const step3 = advanceSimulationChallengeTracker(tr, true, true);
  assert.equal(step3.newlyCompleted, false, "Already-completed challenge must not re-fire on unrelated tweaks");

  const preSatisfiedTr = createSimulationChallengeTracker(true);
  const unrelatedTweak = advanceSimulationChallengeTracker(preSatisfiedTr, true, true);
  assert.equal(
    unrelatedTweak.newlyCompleted,
    false,
    "Pre-satisfied state tweaked while staying satisfied must NOT fire completion"
  );

  // 5. Speech capability detection strictly distinguishes en-IN from en-US / en-GB
  const usOnly = inspectBrowserSpeechVoices([
    { lang: "en-US", name: "Samantha" },
    { lang: "en-GB", name: "Daniel" },
  ]);
  assert.equal(usOnly.hasIndianEnglish, false, "en-US and en-GB must NOT set hasIndianEnglish=true");
  assert.equal(usOnly.hasEnglish, true);
  assert.equal(usOnly.hasHindi, false);

  const inVoices = inspectBrowserSpeechVoices([
    { lang: "en-IN", name: "Neerja" },
    { lang: "hi-IN", name: "Swara" },
  ]);
  assert.equal(inVoices.hasIndianEnglish, true);
  assert.equal(inVoices.hasEnglish, true);
  assert.equal(inVoices.hasHindi, true);

  // 6. Lesson continuity snapshot & restore preserves simulation params and clamps steps safely
  const snap = createLessonContinuitySnapshot({
    topicId: "t-elec",
    stepIndex: 3,
    language: "Hindi",
    classroomTab: "concept",
    adaptiveMode: "standard",
    isPaused: false,
    askMikaOpen: true,
    simulationParamsBySim: {
      "physics-electricity": { switchClosed: 1, voltage: 18, resistance: 9 },
    },
  });
  const restored = restoreLessonContinuitySnapshot(snap, 6);
  assert.equal(restored.stepIndex, 3);
  assert.equal(restored.simulationParamsBySim["physics-electricity"].voltage, 18);
  const clamped = restoreLessonContinuitySnapshot(snap, 2);
  assert.equal(clamped.stepIndex, 1, "Restored step index must clamp safely to shorter translated lessons");

  // 7. Board annotation cached layer benchmark: 120 dense freehand strokes (6,000 points)
  const denseHistory: BoardAnnotationItem[] = Array.from({ length: 120 }, (_, i) => ({
    id: `stroke-${i}`,
    tool: "freehand",
    color: "#22d3ee",
    strokeWidth: 3,
    points: Array.from({ length: 50 }, (__, j) => ({
      x: (i * 5 + j * 4) % 780,
      y: (i * 3 + j * 3) % 420,
    })),
  }));
  const activeDraft: BoardAnnotationItem = {
    id: "active-draft",
    tool: "freehand",
    color: "#facc15",
    strokeWidth: 3,
    points: Array.from({ length: 12 }, (_, j) => ({ x: 100 + j * 4, y: 120 + j * 2 })),
  };

  let lineToOpsFull = 0;
  let lineToOpsCached = 0;
  let drawImageOpsCached = 0;
  const makeMockCtx = (onLineTo: () => void, onDrawImage?: () => void) =>
    ({
      clearRect() {},
      save() {},
      restore() {},
      scale() {},
      beginPath() {},
      moveTo() {},
      lineTo() {
        onLineTo();
      },
      stroke() {},
      fill() {},
      arc() {},
      fillRect() {},
      strokeRect() {},
      roundRect() {},
      setLineDash() {},
      fillText() {},
      measureText: () => ({ width: 50 }),
      drawImage() {
        onDrawImage?.();
      },
    }) as unknown as CanvasRenderingContext2D;

  const fullCtx = makeMockCtx(() => {
    lineToOpsFull += 1;
  });
  const cacheCtx = makeMockCtx(() => {});
  const visibleCtx = makeMockCtx(
    () => {
      lineToOpsCached += 1;
    },
    () => {
      drawImageOpsCached += 1;
    }
  );

  // Build committed cache ONCE, then simulate 60 pointermove frames
  renderCommittedAnnotationsCache(cacheCtx, 800, 440, denseHistory, null);
  const mockCacheCanvas = {} as unknown as CanvasImageSource;

  const tFullStart = performance.now();
  for (let f = 0; f < 60; f++) {
    renderBoardAnnotationsCanvas(fullCtx, 800, 440, denseHistory, activeDraft, null);
  }
  const fullMs = performance.now() - tFullStart;

  const tCachedStart = performance.now();
  for (let f = 0; f < 60; f++) {
    compositeAnnotationFrame(visibleCtx, 800, 440, mockCacheCanvas, activeDraft);
  }
  const cachedMs = performance.now() - tCachedStart;

  assert.equal(drawImageOpsCached, 60, "Cached composite must blit committed cache once per pointermove");
  assert.ok(
    lineToOpsCached < lineToOpsFull / 100,
    `Expected cached pointermove lineTo ops (${lineToOpsCached}) to be >100x fewer than full redraw (${lineToOpsFull})`
  );
  // 8. Finding #5: Showcase Hinglish content distinctness & EN <-> HI <-> Hinglish switching continuity
  for (const sample of Object.values(SHOWCASE_SAMPLE_LESSONS)) {
    const en = getShowcaseLessonForLanguage(sample, "English");
    const hi = getShowcaseLessonForLanguage(sample, "Hindi");
    const hg = getShowcaseLessonForLanguage(sample, "Hinglish");

    assert.equal(en.teachingSteps.length, hi.teachingSteps.length);
    assert.equal(en.teachingSteps.length, hg.teachingSteps.length);
    assert.notEqual(
      hg.title.trim(),
      en.title.trim(),
      `Showcase ${sample.id} Hinglish title must not silently fall back to English`
    );
    assert.notEqual(
      hg.introduction.trim(),
      en.introduction.trim(),
      `Showcase ${sample.id} Hinglish introduction must be distinct from English`
    );
    assert.ok(
      /[\u0900-\u097F]/.test(hi.teachingSteps[0].teacherSpeech),
      `Showcase ${sample.id} Hindi speech must contain Devanagari`
    );
    assert.ok(
      !/[\u0900-\u097F]/.test(hg.teachingSteps[0].teacherSpeech),
      `Showcase ${sample.id} Hinglish speech must be Roman-script Hinglish`
    );
    for (let i = 0; i < en.teachingSteps.length; i++) {
      assert.notEqual(
        hg.teachingSteps[i].teacherSpeech.trim(),
        en.teachingSteps[i].teacherSpeech.trim(),
        `Showcase ${sample.id} step ${i + 1} Hinglish speech must differ from English`
      );
    }

    // Verify EN -> HI -> Hinglish -> EN continuity preserves step index & simulation parameters
    const simSnap = createLessonContinuitySnapshot({
      topicId: sample.id,
      stepIndex: 2,
      language: "Hinglish",
      classroomTab: "concept",
      adaptiveMode: "standard",
      isPaused: false,
      askMikaOpen: false,
      simulationParamsBySim: {
        "physics-electricity": { switchClosed: 1, voltage: 12, resistance: 6 },
      },
    });
    const restoredHg = restoreLessonContinuitySnapshot(simSnap, hg.teachingSteps.length);
    assert.equal(restoredHg.stepIndex, 2);
    assert.equal(restoredHg.simulationParamsBySim["physics-electricity"].resistance, 6);
  }

  console.log(
    `Annotation 60-frame pointermove benchmark (120 strokes / 6000 pts): full=${fullMs.toFixed(2)}ms (${lineToOpsFull} lineTo ops) vs cached=${cachedMs.toFixed(2)}ms (${lineToOpsCached} lineTo ops + ${drawImageOpsCached} drawImage blits)`
  );
}

testBoardAnnotationsAndZoom();
testVisualTeachingIntelligence();
testInteractiveSimulationsFramework();
testTeacherAndVoiceSynchronisation();
testParticipationAndTimelineAndShowcaseLessons();
testRemediationSprintWave3Checks();

console.log("wave3-interactive-classroom.test.ts PASSED");
