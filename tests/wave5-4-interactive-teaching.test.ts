import assert from "node:assert/strict";
import Module from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { INTERACTIVE_SIMULATION_CATALOG } from "../src/lib/simulations/simulationCatalog";
import { LessonTimelineController } from "../src/lib/whiteboard/timelineController";
import { resolvePerformanceBudget } from "../src/lib/whiteboard/performanceBudget";
import {
  buildInteractiveTeachingPromptBlock,
} from "../src/lib/teaching/interactiveTeachingEngine";
import {
  buildAdaptiveExplanationPlan,
  buildAdaptiveExplanationPromptBlock,
} from "../src/lib/teaching/adaptiveExplanationEngine";
import {
  buildTeachingCacheIdentity,
  clearTeachingResponseCacheForTests,
} from "../src/lib/teaching/teachingCache";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import { FuturisticAskMika } from "../src/components/classroom/futuristic/FuturisticAskMika";
import type { InteractiveDemoPlan } from "../src/lib/teaching/interactiveTeachingSchemas";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();

  // ===========================================================================
  // 1. PERFORMANCE BUDGET & ACCESSIBILITY (TIMELINE CONTROLLER + REDUCED MOTION)
  // ===========================================================================
  // 1A. `prefers-reduced-motion: reduce` ALWAYS wins even on high-end 60 FPS hardware
  const rmPolicy = resolvePerformanceBudget({
    prefersReducedMotion: true,
    avgFps: 60,
    p95FrameMs: 16,
    sampleCount: 40,
    hardwareConcurrency: 16,
    deviceMemoryGb: 32,
  });
  assert.equal(rmPolicy.tier, "reduced_motion_static");
  assert.equal(rmPolicy.targetFps, 0);
  assert.equal(rmPolicy.progressiveStrokeDraw, false);
  assert.equal(rmPolicy.enableTransitions, false);
  assert.equal(rmPolicy.staticInteractivePanels, true);
  assert.equal(rmPolicy.maxParticles, 0);

  // 1B. Healthy 60 FPS timeline telemetry -> full_60fps
  const healthyTimeline = new LessonTimelineController("step-60");
  let t = 1000;
  for (let i = 0; i < 30; i++) {
    healthyTimeline.tick(t);
    t += 16.6;
  }
  const healthyPolicy = resolvePerformanceBudget({
    perfSummary: healthyTimeline.getPerfSummary(),
    hardwareConcurrency: 8,
    deviceMemoryGb: 16,
  });
  assert.equal(healthyPolicy.tier, "full_60fps");
  assert.equal(healthyPolicy.targetFps, 60);
  assert.equal(healthyPolicy.progressiveStrokeDraw, true);

  // 1C. Sluggish 30 FPS timeline telemetry -> balanced_30fps
  const sluggishTimeline = new LessonTimelineController("step-30");
  t = 1000;
  for (let i = 0; i < 30; i++) {
    sluggishTimeline.tick(t);
    t += 34; // ~29.4 FPS, > 28ms dropped frames
  }
  const balancedPolicy = resolvePerformanceBudget({
    perfSummary: sluggishTimeline.getPerfSummary(),
  });
  assert.equal(balancedPolicy.tier, "balanced_30fps");
  assert.equal(balancedPolicy.targetFps, 30);
  assert.equal(balancedPolicy.steppedKeyframes, true);
  assert.equal(balancedPolicy.maxParticles, 8);

  // 1D. Hysteresis prevents flickering back to 60fps at marginal 48 FPS
  const hysteresisHold = resolvePerformanceBudget({
    previousTier: "balanced_30fps",
    avgFps: 48,
    p95FrameMs: 22,
    sampleCount: 30,
  });
  assert.equal(hysteresisHold.tier, "balanced_30fps");

  const hysteresisUpgrade = resolvePerformanceBudget({
    previousTier: "balanced_30fps",
    avgFps: 58,
    p95FrameMs: 17,
    sampleCount: 30,
  });
  assert.equal(hysteresisUpgrade.tier, "full_60fps");

  // 1E. Severe sustained FPS collapse (< 18 FPS) -> reduced_motion_static
  const severeCollapse = resolvePerformanceBudget({
    avgFps: 12,
    p95FrameMs: 90,
    droppedFrames: 25,
    sampleCount: 25,
  });
  assert.equal(severeCollapse.tier, "reduced_motion_static");

  // 1F. Low-power hardware hints (<= 2 cores or <= 4 GB RAM) -> balanced_30fps
  assert.equal(
    resolvePerformanceBudget({ hardwareConcurrency: 2 }).tier,
    "balanced_30fps"
  );
  assert.equal(
    resolvePerformanceBudget({ deviceMemoryGb: 4 }).tier,
    "balanced_30fps"
  );

  // ===========================================================================
  // 2. DECORATIVE ANIMATION SUPPRESSION ON PURE DEFINITIONS
  // ===========================================================================
  const pureDef = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "General",
    chapter: "Vocabulary",
    topic: "Definition of Glossary Term",
    question: "Give me the simple meaning of this word.",
    language: "English",
    lessonContext: { stepTitle: "Definition: Key Term" },
    requestedAdaptiveStrategy: "simple_explanation",
  });
  assert.equal(pureDef.interactiveDemoPlan.visualNeeded, false);
  assert.equal(pureDef.interactiveDemoPlan.decorativeSuppressed, true);
  assert.equal(pureDef.interactiveDemoPlan.simulationId, null);
  assert.equal(pureDef.interactiveDemoPlan.primaryInteraction, null);
  assert.equal(pureDef.interactiveDemoPlan.synchronizedSteps[0].boardAction, "static_note");
  assert.equal(pureDef.interactiveDemoPlan.synchronizedSteps[0].durationHintMs, 0);
  assert.equal(pureDef.interactiveDemoPlan.fallback.structuredFormat, "concise_chalk_note");

  // ===========================================================================
  // 3. VERIFIED SIMULATION CONTROL BINDING & CLAMPING ACROSS NCERT LABS
  // ===========================================================================
  const labCases = [
    {
      classNumber: 6,
      subject: "Mathematics",
      chapter: "Fractions",
      topic: "Comparing Fractions",
      question: "Show why 1/2 is larger than 1/4 visually",
      expectedSim: "math-fractions",
    },
    {
      classNumber: 10,
      subject: "Science",
      chapter: "Electricity",
      topic: "Ohm's Law",
      question: "Show how resistance changes current in a circuit",
      expectedSim: "physics-electricity",
    },
    {
      classNumber: 6,
      subject: "Mathematics",
      chapter: "Lines and Angles",
      topic: "Right Angles",
      question: "Show acute, right, and obtuse angles",
      expectedSim: "math-angles",
    },
    {
      classNumber: 8,
      subject: "Mathematics",
      chapter: "Linear Equations",
      topic: "Algebra Balance",
      question: "Show balancing both sides of 2x + 4 = 14",
      expectedSim: "math-algebra",
    },
    {
      classNumber: 9,
      subject: "Science",
      chapter: "Structure of the Atom",
      topic: "Bohr Shells 2n²",
      question: "Show K, L, M electron shells visually",
      expectedSim: "chemistry-atomic",
    },
  ] as const;

  for (const tc of labCases) {
    const out = buildAdaptiveExplanationPlan({
      className: `Class ${tc.classNumber}`,
      classNumber: tc.classNumber,
      subject: tc.subject,
      chapter: tc.chapter,
      topic: tc.topic,
      question: tc.question,
      language: "English",
    });
    const demo = out.interactiveDemoPlan;
    assert.equal(demo.simulationId, tc.expectedSim);
    assert.ok(demo.simulationId && demo.simulationId in INTERACTIVE_SIMULATION_CATALOG);
    const spec = INTERACTIVE_SIMULATION_CATALOG[demo.simulationId!];
    const validKeys = new Set(spec.controls.map((c) => c.key));

    // Verify all linkedControlKeys & simulationControlPatches exist and stay within [min, max]
    assert.ok(demo.primaryInteraction);
    for (const k of demo.primaryInteraction.linkedControlKeys) {
      assert.ok(validKeys.has(k), `Invalid control key ${k} for ${tc.expectedSim}`);
    }
    const patchSteps = demo.synchronizedSteps.filter((s) => s.simulationControlPatch !== null);
    assert.equal(patchSteps.length, 2, `Expected baseline + mutated control steps for ${tc.expectedSim}`);
    for (const ps of patchSteps) {
      for (const [k, val] of Object.entries(ps.simulationControlPatch!)) {
        const ctrl = spec.controls.find((c) => c.key === k);
        assert.ok(ctrl, `Patch key ${k} not in ${tc.expectedSim}`);
        assert.ok(val >= ctrl.min && val <= ctrl.max, `Patch value ${val} out of bounds [${ctrl.min}, ${ctrl.max}]`);
      }
    }
    assert.notDeepEqual(
      patchSteps[0].simulationControlPatch,
      patchSteps[1].simulationControlPatch,
      `Demonstrated change patch must differ from baseline for ${tc.expectedSim}`
    );
  }

  // ===========================================================================
  // 4. ALL 6 MEANINGFUL STUDENT INTERACTION MODES VERIFIED DETERMINISTICALLY
  // ===========================================================================
  // 4.1 manipulate_variable (Ohm's law formula misconception with verified lab)
  const modeManipulate = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    chapter: "Electricity",
    topic: "Ohm's Law",
    question: "Why did I miss?",
    language: "English",
    answerEvaluation: {
      question: "Find current when V=12 V and R=4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      studentReasoning: "I multiplied voltage and resistance to find current.",
    },
  });
  assert.equal(modeManipulate.interactiveDemoPlan.primaryInteraction?.mode, "manipulate_variable");

  // 4.2 predict_next (guided_discovery on verified lab)
  const modePredict = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    chapter: "Electricity",
    topic: "Ohm's Law",
    question: "Give me a hint so I can discover Ohm's law myself",
    language: "English",
    requestedAdaptiveStrategy: "guided_discovery",
  });
  assert.equal(modePredict.interactiveDemoPlan.primaryInteraction?.mode, "predict_next");

  // 4.3 spot_mistake (calculation_error on area)
  const modeSpot = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    chapter: "Mensuration",
    topic: "Area of Rectangle",
    question: "Check my working",
    language: "English",
    answerEvaluation: {
      question: "Find area of 6 cm by 4 cm rectangle.",
      studentAnswer: "22 cm²",
      correctAnswer: "24 cm²",
      studentReasoning: "Area = length × width. Then 6 × 4 = 22.",
    },
  });
  assert.equal(modeSpot.interactiveDemoPlan.primaryInteraction?.mode, "spot_mistake");

  // 4.4 complete_missing_step (worked_example on non-simulation topic)
  const modeComplete = buildAdaptiveExplanationPlan({
    className: "Class 5",
    classNumber: 5,
    subject: "Mathematics",
    chapter: "Decimals",
    topic: "Comparing Decimals",
    question: "Walk me through a worked example comparing 0.5 and 0.25",
    language: "English",
    requestedAdaptiveStrategy: "worked_example",
  });
  assert.equal(modeComplete.interactiveDemoPlan.primaryInteraction?.mode, "complete_missing_step");

  // 4.5 construct_or_classify (math-angles lab or unit reading error)
  const modeConstruct = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    chapter: "Lines and Angles",
    topic: "Right Angles",
    question: "Show me how to classify right and acute angles",
    language: "English",
  });
  assert.equal(modeConstruct.interactiveDemoPlan.primaryInteraction?.mode, "construct_or_classify");

  // 4.6 explain_observation (demonstrated_understanding transfer check)
  const modeExplain = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    chapter: "Electricity",
    topic: "Ohm's Law",
    question: "Check my Ohm's law working",
    language: "English",
    answerEvaluation: {
      question: "Find current when V=12 V and R=4 Ω.",
      studentAnswer: "3 A",
      correctAnswer: "3 A",
      studentReasoning: "Using Ohm's law I = V / R, so 12 / 4 = 3 A.",
      confidence: "confident",
    },
  });
  assert.equal(modeExplain.interactiveDemoPlan.primaryInteraction?.mode, "explain_observation");

  // ===========================================================================
  // 5. NON-INTERACTIVE DOMAIN FALLBACKS & UNSUPPORTED SIMULATION REJECTION
  // ===========================================================================
  const historyTimeline = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Social Science",
    chapter: "Nationalism in India",
    topic: "Timeline of 1919–1930 Movements",
    question: "Walk me through the chronological timeline of major movements from 1919 to 1930.",
    language: "English",
  });
  assert.equal(historyTimeline.interactiveDemoPlan.simulationId, null);
  assert.equal(historyTimeline.interactiveDemoPlan.fallback.active, true);
  assert.equal(historyTimeline.interactiveDemoPlan.fallback.structuredFormat, "chronological_timeline");
  assert.equal(historyTimeline.interactiveDemoPlan.synchronizedSteps[0].boardAction, "display_timeline");

  const unsupportedSim = buildAdaptiveExplanationPlan({
    className: "Class 8",
    classNumber: 8,
    subject: "English",
    chapter: "Grammar",
    topic: "Subject-Verb Agreement",
    question: "Compare singular and plural head subjects",
    language: "English",
    rawRequestedSimulationId: "fake-quantum-grammar-sim-9000",
  });
  assert.equal(unsupportedSim.interactiveDemoPlan.simulationId, null);
  assert.equal(unsupportedSim.interactiveDemoPlan.fallback.active, true);
  assert.equal(unsupportedSim.interactiveDemoPlan.fallback.structuredFormat, "comparison_table");
  assert.ok(unsupportedSim.interactiveDemoPlan.fallback.reason.includes("fake-quantum-grammar-sim-9000"));

  // ===========================================================================
  // 6. REDUCED-MOTION PRESERVES INTERACTIVE CONTROLS & SETS 0ms DURATIONS
  // ===========================================================================
  const reducedMotionLab = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    chapter: "Fractions",
    topic: "Comparing Fractions",
    question: "Explain why 1/2 > 1/4",
    language: "Hindi",
    devicePerformance: { prefersReducedMotion: true },
  });
  assert.equal(reducedMotionLab.interactiveDemoPlan.performanceTier, "reduced_motion_static");
  assert.equal(reducedMotionLab.interactiveDemoPlan.animationPolicy.staticInteractivePanels, true);
  assert.equal(reducedMotionLab.interactiveDemoPlan.animationPolicy.progressiveStrokeDraw, false);
  assert.equal(reducedMotionLab.interactiveDemoPlan.simulationId, "math-fractions");
  assert.ok(reducedMotionLab.interactiveDemoPlan.primaryInteraction);
  assert.ok(
    reducedMotionLab.interactiveDemoPlan.synchronizedSteps.every((s) => s.durationHintMs === 0),
    "Every synchronized step durationHintMs must be 0 under reduced_motion_static"
  );
  assert.ok(
    /[\u0900-\u097F]/.test(reducedMotionLab.interactiveDemoPlan.primaryInteraction.prompt),
    "Hindi interactive prompt must render Devanagari"
  );

  // Prompt block & Cache identity differentiation across performance tiers
  const promptWith54 = buildAdaptiveExplanationPromptBlock(
    reducedMotionLab.adaptivePlan,
    reducedMotionLab.misconceptionDiagnosis,
    reducedMotionLab.interactiveDemoPlan
  );
  assert.ok(promptWith54.includes("Wave 5.4 Interactive Teaching Engine"));
  assert.ok(promptWith54.includes("reduced_motion_static"));

  const fullFpsLab = buildAdaptiveExplanationPlan({
    className: "Class 6",
    classNumber: 6,
    subject: "Mathematics",
    chapter: "Fractions",
    topic: "Comparing Fractions",
    question: "Explain why 1/2 > 1/4",
    language: "Hindi",
    devicePerformance: { prefersReducedMotion: false, avgFps: 60, sampleCount: 30 },
  });
  const cacheIdRm = buildTeachingCacheIdentity({
    accountScope: "user:tier-test",
    input: {
      className: "Class 6",
      subject: "Mathematics",
      chapter: "Fractions",
      topic: "Comparing Fractions",
      language: "Hindi",
      question: "Explain why 1/2 > 1/4",
    },
    decision: reducedMotionLab.decision,
    adaptivePlan: reducedMotionLab.adaptivePlan,
    misconceptionDiagnosis: reducedMotionLab.misconceptionDiagnosis,
    interactiveDemoPlan: reducedMotionLab.interactiveDemoPlan,
  });
  const cacheIdFull = buildTeachingCacheIdentity({
    accountScope: "user:tier-test",
    input: {
      className: "Class 6",
      subject: "Mathematics",
      chapter: "Fractions",
      topic: "Comparing Fractions",
      language: "Hindi",
      question: "Explain why 1/2 > 1/4",
    },
    decision: fullFpsLab.decision,
    adaptivePlan: fullFpsLab.adaptivePlan,
    misconceptionDiagnosis: fullFpsLab.misconceptionDiagnosis,
    interactiveDemoPlan: fullFpsLab.interactiveDemoPlan,
  });
  assert.notEqual(
    cacheIdRm.key,
    cacheIdFull.key,
    "Teaching cache key must differentiate reduced_motion_static vs full_60fps interactive plans"
  );

  // ===========================================================================
  // 7. LIVE /api/chat ROUTE INTEGRATION & FuturisticAskMika SSR VERIFICATION
  // ===========================================================================
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  modProto._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: { id: "w54-student-1", email: "w54@mikaai.test" },
          supabase: {
            from() {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        in() {
                          return {
                            order() {
                              return {
                                limit: async () => ({ data: [], error: null }),
                              };
                            },
                          };
                        },
                      };
                    },
                  };
                },
              };
            },
          },
        }),
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => ({
          answer: "Watch the fraction slices shrink as we split 1 whole into more equal parts.",
          drawing: { type: "none" },
          boardInstruction: "Compare 1/2 and 1/4",
          animation: "none",
          continueLesson: true,
          microCheck: {
            question: "If you cut a bar into 6 pieces instead of 3, does each piece get larger or smaller?",
            hint: "More shares from one whole means smaller pieces.",
          },
        }),
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const chatRoute = await import("../app/api/chat/route");
    const res = await chatRoute.POST(
      new Request("http://127.0.0.1/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Show why 1/2 is bigger than 1/4",
          className: "Class 6",
          classNumber: 6,
          subject: "Mathematics",
          subjectSlug: "mathematics",
          chapter: "Fractions",
          chapterSlug: "fractions",
          topic: "Comparing Fractions",
          language: "English",
          devicePerformance: {
            prefersReducedMotion: true,
            hardwareConcurrency: 4,
          },
        }),
      }) as never
    );
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      interactiveDemoPlan?: InteractiveDemoPlan;
    };
    assert.equal(json.interactiveDemoPlan?.version, "5.4");
    assert.equal(json.interactiveDemoPlan?.performanceTier, "reduced_motion_static");
    assert.equal(json.interactiveDemoPlan?.simulationId, "math-fractions");

    // SSR check of FuturisticAskMika rendering the Wave 5.4 interactive demo card cleanly
    const html = renderToStaticMarkup(
      React.createElement(FuturisticAskMika, {
        messages: [
          {
            role: "mika",
            text: "Let's test this visually on the board!",
            strategyUsed: "visual_analogy",
            strategyLabel: "Visual Analogy",
            interactiveDemoPlan: json.interactiveDemoPlan ?? null,
          },
        ],
        inputValue: "",
        loading: false,
        error: "",
        onChangeInput: () => {},
        onSubmit: () => {},
        onQuickPrompt: () => {},
      })
    );
    assert.ok(html.includes("mika-interactive-demo-card"));
    assert.ok(html.includes("Reduced-motion static"));

    // Prompt block check for suppressed definition
    const suppressedBlock = buildInteractiveTeachingPromptBlock(pureDef.interactiveDemoPlan);
    assert.ok(suppressedBlock.includes("Decorative Animations Suppressed"));
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave5-4-interactive-teaching.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-4-interactive-teaching.test.ts", err);
  process.exit(1);
});
