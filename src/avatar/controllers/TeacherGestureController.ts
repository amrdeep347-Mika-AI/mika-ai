import type { MikaTeacherBehavior } from "../types/teacher";

export interface TeacherCanvasPoseChannels {
  bx: number;
  by: number;
  headDeg: number;
  torsoDeg: number;
  armLeftDeg: number;
  armRightDeg: number;
  legLeftDeg: number;
  legRightDeg: number;
  legLeftY: number;
  legRightY: number;
  eyebrowOffsetPx: number;
  eyeGazePx: number;
  eyeGazePy: number;
  smileGlow: number;
}

/**
 * Multi-harmonic organic modulation blending incommensurate frequencies
 * so idle breathing and teacher gestures avoid mechanical pendulum loops.
 */
function organicHarmonic(t: number, f1: number, f2: number, phase = 0): number {
  return (
    Math.sin(t * f1 + phase) * 0.62 +
    Math.sin(t * f2 + phase * 1.37) * 0.38
  );
}

/**
 * Computes purposeful 2D rig pose targets aligned with semantic teacher states,
 * board visual cues, counting cadences, and live speech energy.
 */
export function computeCanvasTeacherPose(
  behavior: MikaTeacherBehavior,
  isSpeaking: boolean,
  isPaused: boolean,
  autoWalk: boolean,
  tSec: number,
  walkElapsedSec: number,
  speechEnergy: number
): TeacherCanvasPoseChannels {
  const expr = behavior.expression;
  const eyebrowOffsetPx = (expr?.eyebrowLift ?? 0.1) * 3.2;
  const eyeGazePx = (expr?.eyeGazeX ?? 0) * 3.1;
  const eyeGazePy = -(expr?.eyeGazeY ?? 0) * 2.1;
  const smileGlow = expr?.smileStrength ?? 0.3;

  if (isPaused || behavior.state === "paused") {
    return {
      bx: 0,
      by: 0,
      headDeg: 0,
      torsoDeg: 0,
      armLeftDeg: 0,
      armRightDeg: 0,
      legLeftDeg: 0,
      legRightDeg: 0,
      legLeftY: 0,
      legRightY: 0,
      eyebrowOffsetPx: 0,
      eyeGazePx: 0,
      eyeGazePy: 0,
      smileGlow: 0.12,
    };
  }

  // Smooth walk-in stride onto the glowing floor octagon (1.5s entrance)
  const walkDur = 1.5;
  const walkT = autoWalk ? Math.min(1, walkElapsedSec / walkDur) : 1;
  const walkEase = 1 - Math.pow(1 - walkT, 3);
  const walkRemaining = 1 - walkEase;
  const walkCycle = walkElapsedSec * Math.PI * 3.4;

  let bx = -44 * walkRemaining;
  let by = -Math.abs(organicHarmonic(tSec, 1.37, 2.09)) * 2.2;
  let legLeftDeg = 0;
  let legRightDeg = 0;
  let legLeftY = 0;
  let legRightY = 0;

  if (walkRemaining > 0.02) {
    const stride = Math.sin(walkCycle) * walkRemaining;
    by -= Math.abs(Math.sin(walkCycle)) * 4.5 * walkRemaining;
    legLeftDeg = Math.max(-1.5, stride * 3.6);
    legRightDeg = Math.min(1.5, stride * 3.0);
    legLeftY = -Math.max(0, Math.sin(walkCycle)) * 13 * walkRemaining;
    legRightY = -Math.max(0, -Math.sin(walkCycle)) * 13 * walkRemaining;
  } else if (autoWalk) {
    const pacePhase = tSec * 0.47;
    const shift = organicHarmonic(pacePhase, 1.0, 1.61) * 7.5;
    const stepWave = Math.cos(pacePhase);
    bx += shift;
    legLeftDeg = Math.max(-1.2, stepWave * 1.4);
    legRightDeg = Math.min(1.2, stepWave * 1.4);
    legLeftY = -Math.max(0, stepWave) * 3.0;
    legRightY = -Math.max(0, -stepWave) * 3.0;
  }

  let headDeg = organicHarmonic(tSec, 1.13, 1.91) * 1.2;
  let torsoDeg = organicHarmonic(tSec, 0.71, 1.29) * 0.55;
  let armLeftDeg = 2 + organicHarmonic(tSec, 1.37, 2.23) * 2.4;
  let armRightDeg = -3 - organicHarmonic(tSec, 1.19, 2.03, 0.9) * 2.4;

  const boardTurnBias = behavior.lookTarget === "board" ? 3.2 : 0;

  switch (behavior.state) {
    case "greeting":
      headDeg = 1.5 + organicHarmonic(tSec, 2.4, 3.9) * 2.8;
      torsoDeg = 0.6;
      armLeftDeg = 14 + organicHarmonic(tSec, 3.8, 5.2) * 7.5;
      armRightDeg = -11 - organicHarmonic(tSec, 2.3, 3.7) * 4.5;
      break;

    case "pointing":
      // Lean & glance smoothly toward the right-side animated teaching board
      headDeg = 4.2 + organicHarmonic(tSec, 1.8, 2.9) * 1.4;
      torsoDeg = 1.8;
      armLeftDeg = 6 + speechEnergy * 3.5;
      armRightDeg = -22 - speechEnergy * 6 - Math.sin(tSec * 2.2) * 2.5;
      break;

    case "demonstrating": {
      const countWave =
        behavior.countingBeat !== undefined
          ? Math.sin(tSec * 4.4) * (4 + speechEnergy * 4)
          : organicHarmonic(tSec, 2.7, 4.1) * 5;
      headDeg = boardTurnBias * 0.8 + organicHarmonic(tSec, 2.1, 3.4) * 2.1;
      torsoDeg = 1.1;
      armLeftDeg = 11 + countWave;
      armRightDeg = -18 - countWave * 0.85;
      break;
    }

    case "celebrating":
    case "lesson_complete":
      by -= Math.abs(Math.sin(tSec * 4.0)) * 4.2;
      headDeg = organicHarmonic(tSec, 3.2, 4.7) * 3.2;
      armLeftDeg = 18 + Math.sin(tSec * 4.8) * 5;
      armRightDeg = -23 - Math.sin(tSec * 4.8) * 5;
      break;

    case "asking_question":
      headDeg = 4.0 + organicHarmonic(tSec, 1.2, 1.9) * 1.2;
      torsoDeg = 0.5;
      armLeftDeg = 11 + organicHarmonic(tSec, 1.8, 2.7) * 3.5;
      armRightDeg = -9 - organicHarmonic(tSec, 1.4, 2.3) * 2.2;
      break;

    case "listening":
      headDeg = 3.2 + organicHarmonic(tSec, 1.1, 1.8) * 0.9;
      armLeftDeg = 4 + organicHarmonic(tSec, 1.1, 1.7) * 1.4;
      armRightDeg = -4;
      break;

    case "thinking":
      headDeg = -3.8 + organicHarmonic(tSec, 0.95, 1.6) * 1.1;
      armLeftDeg = 15 + organicHarmonic(tSec, 1.3, 2.1) * 2.2;
      armRightDeg = -4;
      break;

    case "correcting":
    case "encouraging":
      headDeg = 2.4 + organicHarmonic(tSec, 2.1, 3.2) * 2.2;
      torsoDeg = 0.4;
      armLeftDeg = 12 + organicHarmonic(tSec, 2.1, 3.1) * 4.8;
      armRightDeg = -14 - organicHarmonic(tSec, 1.9, 2.8) * 4.2;
      break;

    case "emphasizing":
      headDeg =
        boardTurnBias * 0.65 + organicHarmonic(tSec, 2.4, 3.8) * 2.5;
      torsoDeg = behavior.lookTarget === "board" ? 1.2 : 0.4;
      armLeftDeg = 12 + organicHarmonic(tSec, 2.3, 3.5) * 5.8 + speechEnergy * 5;
      armRightDeg =
        -17 - organicHarmonic(tSec, 2.0, 3.1, 0.8) * 5.2 - speechEnergy * 4;
      break;

    case "explaining":
    case "speaking":
      headDeg =
        boardTurnBias +
        organicHarmonic(tSec, 1.9, 3.1) * 2.2 +
        (isSpeaking ? Math.sin(tSec * 4.4) * (1.1 + speechEnergy * 1.4) : 0);
      torsoDeg =
        (behavior.lookTarget === "board" ? 1.1 : 0) +
        organicHarmonic(tSec, 1.0, 1.65) * 0.65;
      armLeftDeg =
        8 + organicHarmonic(tSec, 2.6, 4.1) * 7.2 + (isSpeaking ? speechEnergy * 6 : 0);
      armRightDeg =
        -11 -
        (behavior.lookTarget === "board" ? 7 : 0) -
        organicHarmonic(tSec, 2.1, 3.3, 1.0) * 6.2 -
        (isSpeaking ? speechEnergy * 5 : 0);
      break;

    default:
      armLeftDeg = 2 + organicHarmonic(tSec, 1.25, 1.97) * 2.0;
      armRightDeg = -3 - organicHarmonic(tSec, 1.15, 1.83) * 1.8;
      break;
  }

  return {
    bx,
    by,
    headDeg,
    torsoDeg,
    armLeftDeg,
    armRightDeg,
    legLeftDeg,
    legRightDeg,
    legLeftY,
    legRightY,
    eyebrowOffsetPx,
    eyeGazePx,
    eyeGazePy,
    smileGlow,
  };
}
