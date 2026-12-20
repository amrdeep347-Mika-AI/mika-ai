# Mika AI — Wave 3 Implementation Plan: Interactive Intelligent Classroom

**Date:** 2026-12-20  
**Repository:** `D:\mika-ai`  
**Production Domain:** `https://mikaai.in` (`mika-ai-boy3`)  
**Baseline Commit:** `4ee76ca` (`main` — Wave 1 & Wave 2 live)  
**Scope:** Local architecture upgrade across Stages 1–8. Zero production DB migrations, zero DNS/billing changes (`BILLING_ENABLED=false`), and zero Git commit/push/deploy without explicit founder approval.

---

## 1. Repository Architecture Audit

### Reusable Foundations Already Built (Preserve & Extend — Do Not Duplicate)
| Subsystem | Existing Files | Current Strengths | Wave 3 Gaps to Close |
|---|---|---|---|
| **Teaching Board & Geometry** | `src/lib/whiteboard/sceneTypes.ts`, `geometryMath.ts`, `lessonVisualCompiler.ts`, `canvasBoardRenderer.ts`, `richSceneRenderer.ts`, `timelineController.ts`, `IntelligentTeachingBoard.tsx` | Unified 60 FPS Canvas2D rAF loop (zero per-frame React state updates), IntersectionObserver + `visibilitychange` auto-pause, progressive stroke/chalk/stylus rendering, measured FPS telemetry (`data-measured-fps`), GPU `scaleX` progress bar, pause/resume/replay/speed/fullscreen. | No interactive student/teacher overlay layer for freehand drawing, shape stamps (line/circle/square/triangle), labels/highlights/annotations, undo/redo, clear, manual zoom (`0.85x–1.5x`), or answer-driven board highlight pulse. |
| **Visual Selection & Simulations** | `src/lib/whiteboard/simulationEngines.ts` (18 modes), `InteractiveLearningCanvas.tsx` | 18 animated Canvas2D visual engines (`square-draw`, `angle-rotate`, `fraction-split`, `multiplication-array`, `number-transform`, `graph-plot`, `circuit-current`, `electrostatics-field`, `motion-kinematics`, `heart-pump`, `matter-phases`, `planetary-orbit`, `plant-photosynthesis`, `cell-diagram`, `chemistry-reaction`, `geography-climate`, `history-timeline`, `english-sentence`). | Passive watch-only animations without interactive sliders/toggles; missing explicit Visual Teaching Intelligence planner that avoids gratuitous animations on simple definitions; missing dedicated interactive labs for Algebra, Area & Perimeter, Probability, Magnetism, Light Optics, Waves, Periodic Table, and Food Chains. |
| **Teacher Avatar & Voice** | `src/avatar/engine/lessonBehavior.ts`, `speechAnimationSync.ts`, `TeacherGestureController.ts`, `TeacherExpressionController.ts`, `MikaClassroomLive.tsx`, `src/lib/speech/speak.ts` | 15 teacher states, 3D/Portrait dual rig, viseme lip-sync, `en-IN`/`hi-IN` Web Speech API voice selection, `onBoundary` word sync. | Coarse 2-cue speech analyzer (`pointing`, `counting`); lacks fine semantic gesture cues (angles, formulas, circuits, questions, praise), Hinglish voice guidance, live caption toggle + capability notice, and complete reduced-motion guard. |
| **Classroom & Wave 1/2 Intelligence** | `app/boards/.../chapters/[chapterSlug]/page.tsx`, `FuturisticHudBar.tsx`, `FuturisticAskMika.tsx`, `FuturisticQuizPanel.tsx`, `WorkedExamplesAndPractice.tsx`, `src/lib/intelligence/*`, `src/lib/ai/adaptiveTutor.ts` | 9-strategy adaptive Ask Mika, diagnostic quiz with confidence & NCERT common mistakes, 4-state knowledge profile, adaptive `scaffold`/`standard`/`challenge` practice pacing, NCERT prerequisite links, Next Best Activity. | Only static 4-option Quick Check per step (no Predict / Match / Complete Equation / Spot the Mistake / Adjust Simulation participation); no explicit 7-phase Lesson Timeline orchestrator (`INTRODUCTION → EXPLANATION → VISUAL DEMONSTRATION → STUDENT INTERACTION → QUICK CHECK → PRACTICE → RECAP`); missing optional student reasoning capture during classroom misconception repair. |
| **Verified Showcase Lessons** | `src/lib/curriculum/showcaseSampleLessons.ts` | Verified bilingual EN/HI lessons for Class 6 Fractions, Class 10 Electricity, and Class 12 Electric Charges & Fields. | Missing verified Class 6 Lines & Angles showcase sample required for deterministic end-to-end Wave 3 QA. |

---

## 2. Controlled Stage-by-Stage Plan

### Stage 2 — Intelligent Teaching Board (Interactive Annotation & Drawing Layer)
- Create `src/lib/whiteboard/boardAnnotationEngine.ts`: pure immutable state reducer for real-time freehand strokes, lines, circles, squares, triangles, highlighter bands, and text labels/annotations with full **Undo / Redo**, **Clear**, **Zoom (`0.85x–1.5x`)**, and canvas exportable render pass.
- Extend `src/components/classroom/futuristic/IntelligentTeachingBoard.tsx`:
  - Mount a lightweight synchronized pointer/touch interactive overlay `<canvas>` over the 60 FPS teaching board (active only when the student/teacher enables Draw/Annotate mode so passive viewing retains 0 extra overhead).
  - Add accessible toolbar: Tool picker (`Freehand`, `Line`, `Circle`, `Square`, `Triangle`, `Highlight`, `Label`), color swatches, `Undo`, `Redo`, `Clear`, `Zoom - / Reset / +`, and `Replay`.
  - Support `highlightSignal` prop (e.g., `"correct"` / `"incorrect"` / focus region pulse) so answering a question highlights the relevant board region live.
  - Keep all high-frequency pointer drawing in refs + direct Canvas2D draws (zero React re-renders per pointermove; React state commits only on `pointerup` / undo / redo / clear).

### Stage 3 — Visual Teaching Intelligence Engine
- Create `src/lib/whiteboard/visualTeachingIntelligence.ts`:
  - Classifies any lesson step into the optimal pedagogical modality:
    - `scientific-simulation`
    - `mathematical-visualisation`
    - `graph`
    - `diagram`
    - `animation`
    - `comparison`
    - `timeline`
    - `labelled-illustration`
    - `concise-explanation` *(explicitly suppresses unnecessary animation for simple definitions or pure vocabulary statements!)*
  - Returns `modality`, `shouldAnimate`, `rationale`, `ncertAlignmentNote`, `recommendedInteractiveLabId`, and `suggestedBoardHighlight`.
  - Integrates seamlessly with `compileStepToVisualScene()` in `src/lib/whiteboard/lessonVisualCompiler.ts` while preserving 100% compatibility with all existing tests (`intelligent-board.test.ts` and `animation-and-simulation.test.ts`).

### Stage 4 — Reusable Interactive Simulations Framework
- Create `src/lib/simulations/simulationCatalog.ts`:
  - Declarative, typed registry covering all 21 priority NCERT STEM simulation domains across:
    - **Mathematics (7):** Fractions, Geometry Shapes, Angles (`15°–180°` protractor), Area & Perimeter, Algebra Balance (`ax + b = c`), Coordinate Graphs (`y = mx + c`), Probability (spinner / dice / marble trials).
    - **Physics (6):** Motion & Kinematics (`u, a, t → v, s`), Force & Acceleration (`F = ma`), Electricity & Ohm's Law (`V = I × R`), Magnetism (bar magnet polarity & field lines), Light Reflection & Refraction (`θ_i = θ_r`, Snell's law), Waves (frequency, amplitude, wavelength `v = fλ`).
    - **Chemistry (4):** Atomic Structure (shells `2, 8, 8`, atomic number Z), Chemical Reactions (stoichiometric balancing & conservation of mass), Molecular Structures (H₂O, CO₂, CH₄, NaCl bonding), Periodic Table (groups, periods, valence trend explorer).
    - **Biology (4):** Cell Structure (interactive organelle inspector: plant vs animal), Human Body Systems (heart BPM & oxygenated/deoxygenated circulation), Photosynthesis (sunlight, CO₂, water → glucose + O₂ rate), Food Chains (producer → primary → secondary → tertiary energy 10% pyramid).
  - Maps cleanly onto the existing 18 `SimulationKind` modes and resolves the best interactive simulation for any topic.
- Create `src/components/classroom/interactive/InteractiveSimulationLab.tsx` (lazy-loaded via `next/dynamic`):
  - Renders accessible controls (labeled range sliders, toggles, preset buttons), live responsive SVG/Canvas cause-and-effect visualizer, computed NCERT formula readout, guided micro-challenge, and immediate educational feedback.
  - Emits `onInteractionResult({ simulationId, challengeCompleted, summary })` so simulation exploration feeds Wave 2 engagement/adaptive signals.

### Stage 5 — Mika Teacher & Voice Synchronisation
- Upgrade `src/avatar/engine/speechAnimationSync.ts` & `src/avatar/engine/lessonBehavior.ts`:
  - Expand semantic speech cue analysis to distinguish: `point_angle`, `point_diagram`, `point_equation`, `questioning`, `emphasis`, `praise`, `counting` (English, Hindi, and Hinglish).
  - Return a normalized `suggestedFocusTarget` when a specific region is referenced so Mika glances/points naturally without jittery excess motion.
- Upgrade `src/lib/speech/speak.ts`:
  - Add Hinglish-aware speech language selection (`en-IN` cadence for Romanized Hindi/English blend, `hi-IN` for Devanagari), explicit `getBrowserSpeechCapabilities()` helper reporting real browser voice availability transparently (never claiming uniform cross-browser voice quality).
- Classroom UI upgrades:
  - Toggleable live synced captions/transcript bar (`aria-live="polite"`) synchronized to the active spoken line, reduced-motion awareness, and honest browser speech status badge.

### Stage 6 — Student Participation Activities
- Create `src/lib/classroom/participationEngine.ts`:
  - Generates step-grounded, curriculum-accurate interactive participation challenges from real `TeachingStep` + `Lesson` data across 6 activity types:
    - `predict_result`
    - `complete_equation`
    - `identify_mistake`
    - `tap_match` (accessible drag/tap-to-match pairs — full mouse, touch, and keyboard support)
    - `choose_diagram`
    - `simulation_goal`
- Create `src/components/classroom/interactive/StudentParticipationCard.tsx`:
  - Embedded smoothly inside the lesson step flow without resetting step progress or breaking audio/board continuity.
  - Includes optional bounded **"Share your thinking (optional)"** input on incorrect attempts so students can pass genuine reasoning to Wave 2's `analyzeStudentMistake()` and Wave 1's Ask Mika tutor.
  - Feeds correct/incorrect signals directly into Wave 2 `adaptiveEngine` (`consecutiveCorrectChecks`, `wrongChecksInSession`).

### Stage 7 — Intelligent Lesson Timeline Orchestrator
- Create `src/lib/classroom/lessonTimelineOrchestrator.ts`:
  - Pure, reusable state/derivation engine modeling the 7 Wave 3 phases:
    1. `INTRODUCTION`
    2. `EXPLANATION`
    3. `VISUAL_DEMONSTRATION`
    4. `STUDENT_INTERACTION`
    5. `QUICK_CHECK`
    6. `PRACTICE`
    7. `RECAP`
  - Preserves exact lesson step, board progress, simulation state, and language choice during Ask Mika queries, language switching (English / Hindi / Hinglish), pause/resume, and adaptive difficulty changes.
- Upgrade `FuturisticHudBar.tsx` and `chapters/[chapterSlug]/page.tsx` to display the synchronized 7-phase Intelligent Lesson Timeline strip seamlessly alongside existing journey controls.

### Stage 8 — Performance, Accessibility, Regression & QA Verification
- Add verified NCERT Class 6 `Lines and Angles` (`class6-lines-and-angles`) bilingual showcase sample in `src/lib/curriculum/showcaseSampleLessons.ts`.
- Author comprehensive `tests/wave3-interactive-classroom.test.ts` covering:
  - Board annotation reducer (freehand, shapes, labels, undo/redo/clear, zoom bounds).
  - Visual Teaching Intelligence (simple definition suppression vs rich STEM visual selection across Math/Physics/Chemistry/Biology).
  - All 21 interactive simulation specs & cause-and-effect physics/math/chem/bio computations.
  - Teacher/speech cue synchronization (EN/HI/Hinglish cues, questioning, emphasis, pointing, praise).
  - Student participation engine (all 6 activity modes + continuity + Wave 2 integration).
  - 7-phase Lesson Timeline orchestrator (transitions, pause/resume, Ask Mika state preservation, language switching).
- Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, ALL 15 automated test suites sequentially, and real headless Chrome desktop (`1280×900`) + mobile (`375×812`) interactive QA across:
  1. Class 6 Mathematics: **Fractions**
  2. Class 6 Mathematics: **Lines and Angles**
  3. Class 10 Science: **Electricity**
  4. Class 12 Physics: **Electric Charges and Fields**
- Measure real browser FPS (`data-measured-fps`, `data-p95-frame-ms`), verify accessibility attributes, zero console errors, zero horizontal overflow, and write `docs/WAVE3_IMPLEMENTATION_REPORT.md`, `docs/WAVE3_QA_REPORT.md`, and update `MIKA_IMPLEMENTATION_LOG.md` & `MIKA_QA_REPORT.md`.

---

## 3. Risks & Mitigations
- **Canvas / rAF Frame Drops:** Keep interactive annotation drawing & simulation sliders decoupled from the 60 FPS board rAF loop; use `next/dynamic` lazy loading for `InteractiveSimulationLab`; honor `prefers-reduced-motion`.
- **Wave 1 / Wave 2 Regressions:** Keep all existing exported signatures in `sceneTypes.ts`, `lessonVisualCompiler.ts`, `simulationEngines.ts`, `lessonBehavior.ts`, `adaptiveTutor.ts`, and `src/lib/intelligence/*` 100% backward compatible.
- **Database / Production Safety:** Zero DB mutations, zero schema migrations, zero secret exposure, `BILLING_ENABLED=false`, and zero commit/push/deploy until explicit user sign-off.
