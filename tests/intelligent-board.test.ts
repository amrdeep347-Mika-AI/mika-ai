import assert from "node:assert/strict";
import type { LessonExample, TeachingStep } from "../src/lib/ai/types";
import {
  buildArcSvgPath,
  clamp01,
  computeSpeechSyncProgress,
  evaluateSceneAtProgress,
  getPrimitiveTipPoint,
  resolveHighlightBoxRect,
  sampleLine,
  samplePolyline,
} from "../src/lib/whiteboard/geometryMath";
import {
  compileExampleToVisualScene,
  compileStepToVisualScene,
} from "../src/lib/whiteboard/lessonVisualCompiler";

function makeStep(overrides: Partial<TeachingStep>): TeachingStep {
  return {
    title: "Test Step",
    teacherSpeech: "Let us draw and solve together.",
    boardInstruction: "Draw the figure step by step.",
    boardContent: "Square",
    animation: "draw",
    duration: 20,
    question: "What shape is this?",
    options: ["Square", "Triangle", "Circle", "Rectangle"],
    correctAnswer: "Square",
    celebration: "Great job!",
    ...overrides,
  };
}

function main() {
  // 1. Verify progressive line interpolation & polyline vertex traversal
  const midPt = sampleLine(100, 100, 300, 100, 0.5);
  assert.equal(midPt.x, 200);
  assert.equal(midPt.y, 100);

  const sqPoly = samplePolyline(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
    true,
    0.5
  );
  assert.equal(Math.round(sqPoly.tip.x), 100);
  assert.equal(Math.round(sqPoly.tip.y), 100);
  assert.equal(sqPoly.totalLength, 400);

  const circleArc = buildArcSvgPath(200, 200, 80, -90, 270, 0.5);
  assert.ok(circleArc.d.includes("A 80 80"), "Expected circular SVG arc path");
  assert.ok(Math.abs(circleArc.tip.x - 200) < 0.5, "Expected 180-deg circle tip x");
  assert.ok(Math.abs(circleArc.tip.y - 280) < 0.5, "Expected 180-deg circle tip y");

  // 2. Square scene compilation: 4 separate sides, 90-degree corners, equal-sides highlight
  const squareScene = compileStepToVisualScene({
    subjectName: "Mathematics",
    chapterName: "Perimeter and Area",
    topicName: "6.1 Perimeter",
    stepIndex: 4,
    language: "English",
    step: makeStep({
      title: "Perimeter of a Square",
      teacherSpeech:
        "All four sides of a square are equal. So perimeter equals 4 times side.",
      boardInstruction:
        "Draw a square. Label each side 'Side'. Write 'Perimeter = 4 × Side'.",
      boardContent:
        "Square:\nSide\nPerimeter = Side + Side + Side + Side\nPerimeter = 4 × Side",
    }),
  });

  assert.equal(squareScene.category, "geometry");
  assert.equal(squareScene.interactiveShapeKind, "square");
  const sqSides = squareScene.items.filter((i) => i.id.startsWith("sq-side-"));
  assert.equal(sqSides.length, 4, "Square must draw 4 individual progressive sides");
  assert.ok(
    sqSides.every(
      (s) => s.primitive.kind === "line" && s.primitive.tickCount === 1
    ),
    "Equal sides of square must carry equal-length tick marks"
  );
  const equalHighlight = squareScene.items.find(
    (i) => i.id === "sq-equal-highlight"
  );
  assert.ok(
    equalHighlight && equalHighlight.startAt > sqSides[3].startAt,
    "Equal-sides highlight must occur after drawing sides"
  );

  // Confirm progressive states: early frame only shows first side & active stylus marker
  const earlySq = evaluateSceneAtProgress(squareScene, 0.08, true);
  assert.ok(earlySq.marker.visible, "Stylus marker must be visible while drawing");
  const earlyVisibleSides = earlySq.visibleItems.filter(
    (v) => v.item.id.startsWith("sq-side-") && v.localProgress > 0
  );
  assert.equal(
    earlyVisibleSides.length,
    1,
    "At 8% progress only the first side should have started drawing"
  );

  // 3. Triangle compilation: 3 sides, vertices, and angle arcs
  const triScene = compileStepToVisualScene({
    subjectName: "Mathematics",
    chapterName: "Perimeter and Area",
    topicName: "Area of a Triangle",
    stepIndex: 1,
    language: "English",
    step: makeStep({
      title: "Triangle Sides and Angles",
      boardInstruction: "Draw a triangle with sides 3 cm, 4 cm, and 5 cm.",
      boardContent: "Triangle ABC\nSides: 3 cm, 4 cm, 5 cm\nPerimeter = 3 + 4 + 5 = 12 cm",
    }),
  });
  assert.equal(triScene.interactiveShapeKind, "triangle");
  assert.ok(triScene.items.some((i) => i.id === "tri-base-bc"));
  assert.ok(triScene.items.some((i) => i.id === "tri-vertex-a"));
  assert.ok(triScene.items.some((i) => i.id === "tri-angle-a"));

  // Confirm answer line is hidden until explanation completes (~0.75+)
  const midTri = evaluateSceneAtProgress(triScene, 0.55, false);
  const ansItemMid = midTri.visibleItems.find(
    (v) => v.item.primitive.kind === "text" && v.item.primitive.isAnswer
  );
  assert.equal(
    ansItemMid?.localProgress ?? 0,
    0,
    "Final calculation answer must remain hidden until final explanation segment"
  );
  const endTri = evaluateSceneAtProgress(triScene, 0.99, false);
  const ansItemEnd = endTri.visibleItems.find(
    (v) => v.item.primitive.kind === "text" && v.item.primitive.isAnswer
  );
  assert.equal(
    clamp01(ansItemEnd?.localProgress ?? 0),
    1,
    "Final answer must be completely revealed once timeline completes"
  );

  // 4. Worked example progressive compilation (Triangular Park example)
  const triExample: LessonExample = {
    id: "example-3",
    title: "Perimeter of a Triangular Park",
    question: "A park is shaped like a triangle with sides 15 m, 20 m, and 25 m.",
    solutionSteps: ["Add the lengths: 15 m + 20 m + 25 m."],
    finalAnswer: "60 meters",
    explanation: "Sum of all three sides gives the perimeter.",
  };
  const exScene = compileExampleToVisualScene(
    triExample,
    "Mathematics",
    "Perimeter and Area",
    "Hindi"
  );
  assert.equal(exScene.interactiveShapeKind, "triangle");
  assert.equal(exScene.language, "Hindi");
  assert.ok(
    exScene.items.some(
      (i) => i.primitive.kind === "text" && i.primitive.text.includes("गणना")
    ),
    "Hindi language compilation should surface Hindi labels cleanly"
  );

  // 5. Dual-clock speech sync telemetry (boundary vs timeline fallback vs pause freeze)
  const boundarySync = computeSpeechSyncProgress({
    speechLines: ["First draw the top side.", "Now highlight all four equal sides."],
    speechLineIndex: 0,
    speechWordIndex: 2,
    elapsedLineMs: 900,
    durationSec: 12,
    playbackRate: 1,
    isSpeaking: true,
    isPaused: false,
    voiceEnabled: true,
    hasBoundaryEvents: true,
  });
  assert.equal(boundarySync.syncSource, "speech-boundary");
  assert.ok(
    boundarySync.overallProgress > 0.1 && boundarySync.overallProgress < 0.55,
    "Line 0 progress must stay bounded strictly before Line 1 starts"
  );

  const timelineFallback = computeSpeechSyncProgress({
    speechLines: ["पहली भुजा खींचें।", "चारों भुजाएँ बराबर हैं।"],
    speechLineIndex: 1,
    speechWordIndex: 0,
    elapsedLineMs: 1200,
    durationSec: 12,
    playbackRate: 1,
    isSpeaking: true,
    isPaused: false,
    voiceEnabled: true,
    hasBoundaryEvents: false,
  });
  assert.equal(timelineFallback.syncSource, "speech-timeline");
  assert.ok(
    timelineFallback.overallProgress > 0.45 && timelineFallback.overallProgress < 0.99,
    "Line 1 timeline fallback should advance monotonically inside Line 1"
  );

  // 6. Science & Geography accurate programmatic diagrams (no emoji replacement)
  const circuitScene = compileStepToVisualScene({
    subjectName: "Science",
    chapterName: "Electricity and Circuits",
    topicName: "Electric Circuit",
    stepIndex: 0,
    language: "English",
    step: makeStep({
      title: "Closed Electric Circuit",
      boardInstruction: "Draw a closed circuit with battery and bulb.",
      boardContent: "Battery -> Switch -> Bulb",
    }),
  });
  assert.equal(circuitScene.category, "science");
  assert.ok(circuitScene.items.some((i) => i.id === "cir-current-arrow"));

  // 7. Verify pixel-accurate pen tracking on measured text boxes & perimeter highlightBox + non-overlapping calc lines
  const hlTipQuarter = getPrimitiveTipPoint(
    {
      id: "hl-test",
      startAt: 0,
      endAt: 1,
      primitive: { kind: "highlightBox", x: 100, y: 100, width: 200, height: 100, stroke: "#fff" },
    },
    0.5
  );
  assert.equal(Math.round(hlTipQuarter.x), 300);
  assert.equal(Math.round(hlTipQuarter.y), 200);

  const textTipExact = getPrimitiveTipPoint(
    {
      id: "txt-hindi",
      startAt: 0,
      endAt: 1,
      primitive: { kind: "text", x: 400, y: 180, text: "परिमाप = 4 × भुजा", color: "#fff" },
    },
    0.5,
    { "txt-hindi": { x: 320, y: 162, width: 160, height: 22 } }
  );
  assert.equal(textTipExact.x, 400, "Measured text tip must match half of exact SVG bbox width");

  const calcLine0 = triScene.items.find((i) => i.id === "calc-line-0");
  const calcHl0 = triScene.items.find((i) => i.id === "calc-op-hl-0");
  if (calcLine0 && calcHl0) {
    assert.ok(
      calcHl0.startAt >= calcLine0.endAt - 0.001,
      "Highlight box must run sequentially after equation line finishes writing"
    );
  }

  // 8. Verify centered algebraic highlights & long lines stay inside 800x440 SVG bounds
  const centeredScene = compileStepToVisualScene({
    subjectName: "Mathematics",
    chapterName: "Patterns in Mathematics",
    topicName: "1.1 What is Mathematics?",
    stepIndex: 5,
    language: "English",
    step: makeStep({
      title: "Embracing the Language of Universe",
      boardInstruction: "Write: Mathematics = Language of the Universe",
      boardContent:
        "Universe + Rules = Mathematics\nEvery pattern in nature can be expressed clearly without overflowing the screen",
    }),
  });
  const centeredHl = centeredScene.items.find((i) => i.id === "calc-op-hl-0");
  assert.ok(centeredHl && centeredHl.primitive.kind === "highlightBox");
  const centeredRect = resolveHighlightBoxRect(centeredHl.primitive, {
    "calc-line-0": { x: 245, y: 145, width: 310, height: 22 },
  });
  assert.ok(
    Math.abs((centeredRect.x + centeredRect.width / 2) - 400) <= 2,
    `Highlight box must center around x=400, got ${centeredRect.x}..${centeredRect.x + centeredRect.width}`
  );
  for (const item of centeredScene.items) {
    if (item.primitive.kind === "text") {
      assert.ok(item.primitive.y <= 425, `Text y=${item.primitive.y} exceeded board height`);
    }
  }

  console.log("ALL INTELLIGENT TEACHING BOARD TESTS PASSED");
}

main();
