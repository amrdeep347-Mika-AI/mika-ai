import type { MikaTeacherBehavior } from "../types/teacher";

export interface TeacherPoseTargets {
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  eyeYaw: number;
  eyePitch: number;
  browLift: number;
  browAsymmetry: number;
  smileBoost: number;
  rShoulderX: number;
  rShoulderZ: number;
  rElbowX: number;
  rForearmY: number;
  lShoulderX: number;
  lShoulderZ: number;
  lElbowX: number;
  lForearmY: number;
  coreIntensity: number;
}

/**
 * Computes damped bone & expression targets from semantic teacher state,
 * subject mood, and real-time clock so transitions stay smooth and natural.
 */
export function computeTeacherPoseTargets(
  behavior: MikaTeacherBehavior,
  isSpeaking: boolean,
  time: number
): TeacherPoseTargets {
  const paceSpeed =
    behavior.pace === "energetic"
      ? 1.3
      : behavior.pace === "calm"
        ? 0.72
        : 1.0;

  const breath = Math.sin(time * 1.45);
  const wave = Math.sin(time * 2.3 * paceSpeed);
  const secondaryWave = Math.cos(time * 1.7 * paceSpeed);

  const lookBoard = behavior.lookTarget === "board";
  const isMath = behavior.subjectMood === "mathematics";
  const isScience = behavior.subjectMood === "science";

  // Default calm educator stance (portrait-ready waist/chest natural posture)
  const pose: TeacherPoseTargets = {
    torsoPitch: 0.015 + breath * 0.012,
    torsoYaw: lookBoard ? 0.14 : Math.sin(time * 0.4) * 0.03,
    torsoRoll: Math.sin(time * 0.55) * 0.015,
    headPitch: breath * 0.018,
    headYaw: lookBoard ? 0.24 : Math.sin(time * 0.5) * 0.05,
    headRoll: Math.sin(time * 0.65) * 0.025,
    eyeYaw: lookBoard ? 0.16 : Math.sin(time * 0.8) * 0.04,
    eyePitch: 0,
    browLift: 0.001,
    browAsymmetry: 0,
    smileBoost: 0.14,
    rShoulderX: -0.12,
    rShoulderZ: -0.05,
    rElbowX: -0.45,
    rForearmY: 0.22,
    lShoulderX: -0.1,
    lShoulderZ: 0.05,
    lElbowX: -0.4,
    lForearmY: -0.2,
    coreIntensity: isSpeaking ? 1.85 : 1.15 + breath * 0.15,
  };

  switch (behavior.state) {
    case "greeting":
      pose.headPitch = -0.03 + Math.sin(time * 2.2) * 0.04;
      pose.headRoll = 0.05;
      pose.browLift = 0.004;
      pose.smileBoost = 0.42;
      pose.rShoulderX = -0.58;
      pose.rShoulderZ = -0.78 + Math.sin(time * 5.2) * 0.18;
      pose.rElbowX = -1.15;
      pose.rForearmY = 0.35;
      pose.lShoulderX = -0.14;
      pose.lElbowX = -0.45;
      pose.coreIntensity = 1.9;
      break;

    case "listening":
      pose.torsoPitch = 0.05;
      pose.headYaw = 0.02;
      pose.headRoll = -0.075;
      pose.headPitch = 0.03 + Math.sin(time * 1.9) * 0.035; // gentle attentive nod
      pose.browLift = 0.003;
      pose.smileBoost = 0.22;
      pose.rShoulderX = -0.22;
      pose.rElbowX = -0.78;
      pose.lShoulderX = -0.22;
      pose.lElbowX = -0.78;
      pose.coreIntensity = 1.45;
      break;

    case "thinking":
      pose.torsoYaw = -0.06;
      pose.headRoll = -0.095;
      pose.headPitch = -0.05;
      pose.headYaw = -0.12 + Math.sin(time * 0.6) * 0.05;
      pose.eyeYaw = -0.12;
      pose.eyePitch = 0.09;
      pose.browLift = 0.002;
      pose.browAsymmetry = 0.003;
      pose.smileBoost = 0.05;
      // Right hand raised thoughtfully near chin/collar
      pose.rShoulderX = -0.42;
      pose.rShoulderZ = -0.12;
      pose.rElbowX = -1.65 + Math.sin(time * 1.1) * 0.04;
      pose.rForearmY = -0.55;
      pose.lShoulderX = -0.18;
      pose.lElbowX = -0.62;
      pose.coreIntensity = 2.05;
      break;

    case "asking_question":
      // Pauses board work, faces student squarely, inquisitive tilt & lifted brow
      pose.torsoYaw = 0;
      pose.torsoPitch = 0.04;
      pose.headYaw = 0;
      pose.headRoll = -0.11;
      pose.headPitch = -0.025;
      pose.eyeYaw = 0;
      pose.browLift = 0.005;
      pose.browAsymmetry = 0.0025;
      pose.smileBoost = 0.2;
      pose.rShoulderX = -0.32;
      pose.rShoulderZ = -0.34;
      pose.rElbowX = -0.92;
      pose.rForearmY = 0.45;
      pose.lShoulderX = -0.24;
      pose.lShoulderZ = 0.28;
      pose.lElbowX = -0.78;
      pose.lForearmY = -0.35;
      pose.coreIntensity = 1.65;
      break;

    case "emphasizing":
      pose.torsoPitch = 0.035;
      pose.torsoYaw = lookBoard ? 0.18 : 0.08;
      pose.headPitch = Math.sin(time * 3.1) * 0.065; // deliberate emphasis nod
      pose.browLift = 0.002;
      pose.smileBoost = 0.16;
      pose.rShoulderX = -0.52;
      pose.rShoulderZ = -0.48;
      pose.rElbowX = -0.88 + Math.sin(time * 2.6) * 0.08;
      pose.rForearmY = 0.22;
      pose.lShoulderX = -0.18;
      pose.lElbowX = -0.65;
      pose.coreIntensity = 2.1;
      break;

    case "encouraging":
      pose.torsoPitch = 0.045;
      pose.headRoll = 0.06;
      pose.headPitch = 0.02 + Math.sin(time * 2.2) * 0.04;
      pose.browLift = 0.0035;
      pose.smileBoost = 0.34;
      pose.rShoulderX = -0.36;
      pose.rShoulderZ = -0.32;
      pose.rElbowX = -0.86 + Math.sin(time * 2.0) * 0.06;
      pose.rForearmY = 0.45;
      pose.lShoulderX = -0.34;
      pose.lShoulderZ = 0.32;
      pose.lElbowX = -0.84 + Math.cos(time * 2.0) * 0.06;
      pose.lForearmY = -0.45;
      pose.coreIntensity = 1.7;
      break;

    case "celebrating":
    case "lesson_complete":
      pose.headPitch = -0.04 + Math.sin(time * 3.6) * 0.06;
      pose.headRoll = Math.sin(time * 2.0) * 0.05;
      pose.browLift = 0.0055;
      pose.smileBoost = 0.5;
      pose.rShoulderX = -0.65;
      pose.rShoulderZ = -0.62 + Math.sin(time * 4.5) * 0.14;
      pose.rElbowX = -1.25;
      pose.rForearmY = 0.35;
      pose.lShoulderX = -0.52;
      pose.lShoulderZ = 0.54 - Math.sin(time * 4.5) * 0.12;
      pose.lElbowX = -1.12;
      pose.lForearmY = -0.35;
      pose.coreIntensity = 2.4;
      break;

    case "explaining":
    case "speaking":
      pose.headPitch = (isSpeaking ? Math.sin(time * 3.2 * paceSpeed) * 0.045 : 0) + breath * 0.015;
      pose.headRoll = Math.sin(time * 1.1 * paceSpeed) * 0.045;
      pose.browLift = isScience ? 0.004 : 0.002;
      pose.smileBoost = isScience ? 0.32 : isMath ? 0.18 : 0.24;

      if (isMath) {
        // Math: structured rhythmic right-hand gesture + board references
        pose.rShoulderX = -0.44 + wave * 0.09;
        pose.rShoulderZ = -0.38 - Math.abs(secondaryWave) * 0.12;
        pose.rElbowX = -0.98 + wave * 0.14;
        pose.rForearmY = 0.18;
        pose.lShoulderX = -0.22;
        pose.lShoulderZ = 0.2;
        pose.lElbowX = -0.7 + secondaryWave * 0.08;
      } else if (isScience) {
        // Science: broader enthusiastic open gestures
        pose.rShoulderX = -0.46 + wave * 0.12;
        pose.rShoulderZ = -0.42 - Math.sin(time * 1.9) * 0.12;
        pose.rElbowX = -0.95 + wave * 0.16;
        pose.rForearmY = 0.38;
        pose.lShoulderX = -0.38 - secondaryWave * 0.1;
        pose.lShoulderZ = 0.36 + Math.cos(time * 1.9) * 0.1;
        pose.lElbowX = -0.88 - secondaryWave * 0.12;
        pose.lForearmY = -0.38;
      } else {
        pose.rShoulderX = -0.38 + wave * 0.08;
        pose.rShoulderZ = -0.32;
        pose.rElbowX = -0.88 + wave * 0.12;
        pose.rForearmY = 0.32;
        pose.lShoulderX = -0.24 + secondaryWave * 0.05;
        pose.lShoulderZ = 0.24;
        pose.lElbowX = -0.74 + secondaryWave * 0.08;
        pose.lForearmY = -0.24;
      }
      pose.coreIntensity = isSpeaking ? 1.95 : 1.35;
      break;

    case "idle":
    default:
      pose.rShoulderX = -0.1 + breath * 0.025;
      pose.rElbowX = -0.34 - breath * 0.02;
      pose.lShoulderX = -0.09 - breath * 0.02;
      pose.lElbowX = -0.32 + breath * 0.02;
      break;
  }

  return pose;
}
