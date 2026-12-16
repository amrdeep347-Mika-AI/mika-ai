import type { MikaEmotion, MikaLookTarget } from "../types/avatar";
import type { MikaTeacherState, TeacherExpressionProfile } from "../types/teacher";

/**
 * Purpose-driven facial expression controller translating teacher pedagogical state,
 * emotional tone, and gaze direction into smooth eyebrow, gaze, and smile curves.
 */
export function resolveTeacherExpression(
  state: MikaTeacherState,
  emotion: MikaEmotion,
  lookTarget: MikaLookTarget
): TeacherExpressionProfile {
  const baseGazeX =
    lookTarget === "board" ? 0.68 : lookTarget === "center" ? 0 : 0;

  switch (state) {
    case "paused":
      return {
        eyebrowLift: 0,
        eyebrowAsymmetry: 0,
        eyeGazeX: 0,
        eyeGazeY: 0,
        smileStrength: 0.15,
        warmthAura: 0.08,
        blinkIntervalMs: 3800,
      };
    case "greeting":
      return {
        eyebrowLift: 0.45,
        eyebrowAsymmetry: 0,
        eyeGazeX: 0,
        eyeGazeY: 0.05,
        smileStrength: 0.85,
        warmthAura: 0.45,
        blinkIntervalMs: 3200,
      };
    case "pointing":
      return {
        eyebrowLift: 0.28,
        eyebrowAsymmetry: 0.12,
        eyeGazeX: Math.max(0.55, baseGazeX),
        eyeGazeY: 0.04,
        smileStrength: 0.35,
        warmthAura: 0.28,
        blinkIntervalMs: 3600,
      };
    case "demonstrating":
      return {
        eyebrowLift: 0.36,
        eyebrowAsymmetry: 0.08,
        eyeGazeX: 0.42,
        eyeGazeY: 0,
        smileStrength: 0.48,
        warmthAura: 0.36,
        blinkIntervalMs: 3300,
      };
    case "thinking":
      return {
        eyebrowLift: -0.35,
        eyebrowAsymmetry: 0.42,
        eyeGazeX: -0.45,
        eyeGazeY: 0.48,
        smileStrength: 0.08,
        warmthAura: 0.25,
        blinkIntervalMs: 4200,
      };
    case "asking_question":
      return {
        eyebrowLift: 0.62,
        eyebrowAsymmetry: 0.22,
        eyeGazeX: 0,
        eyeGazeY: 0.06,
        smileStrength: 0.42,
        warmthAura: 0.32,
        blinkIntervalMs: 3500,
      };
    case "listening":
      return {
        eyebrowLift: 0.22,
        eyebrowAsymmetry: 0,
        eyeGazeX: 0,
        eyeGazeY: 0.02,
        smileStrength: 0.45,
        warmthAura: 0.35,
        blinkIntervalMs: 3900,
      };
    case "correcting":
    case "encouraging":
      return {
        eyebrowLift: 0.3,
        eyebrowAsymmetry: -0.1,
        eyeGazeX: 0,
        eyeGazeY: 0,
        smileStrength: 0.65,
        warmthAura: 0.55,
        blinkIntervalMs: 3400,
      };
    case "celebrating":
    case "lesson_complete":
      return {
        eyebrowLift: 0.58,
        eyebrowAsymmetry: 0,
        eyeGazeX: 0,
        eyeGazeY: 0.08,
        smileStrength: 0.95,
        warmthAura: 0.85,
        blinkIntervalMs: 2800,
      };
    case "emphasizing":
      return {
        eyebrowLift: 0.42,
        eyebrowAsymmetry: 0.15,
        eyeGazeX: baseGazeX * 0.65,
        eyeGazeY: 0,
        smileStrength: 0.32,
        warmthAura: 0.4,
        blinkIntervalMs: 3500,
      };
    case "explaining":
    case "speaking":
      return {
        eyebrowLift: emotion === "excited" ? 0.4 : 0.2,
        eyebrowAsymmetry: 0.08,
        eyeGazeX: baseGazeX,
        eyeGazeY: 0,
        smileStrength: emotion === "thinking" ? 0.22 : 0.52,
        warmthAura: 0.34,
        blinkIntervalMs: 3400,
      };
    default:
      return {
        eyebrowLift: 0.1,
        eyebrowAsymmetry: 0,
        eyeGazeX: 0,
        eyeGazeY: 0,
        smileStrength: 0.28,
        warmthAura: 0.18,
        blinkIntervalMs: 3700,
      };
  }
}
