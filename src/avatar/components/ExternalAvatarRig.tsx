"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { enhanceMikaPbrMaterial } from "../engine/pbrMaterials";
import type {
  MikaTeacherBehavior,
  MikaVisemeFrame,
  MikaVisemeId,
} from "../types/teacher";

interface ExternalAvatarRigProps {
  modelUrl: string;
  animationsUrl?: string;
  behavior: MikaTeacherBehavior;
  visemeRef: React.MutableRefObject<MikaVisemeFrame>;
  isSpeaking: boolean;
  isPaused?: boolean;
  onLoaded?: () => void;
  onErrorFallback: () => void;
}

interface MorphMeshEntry {
  mesh: THREE.Mesh;
  dict: Record<string, number>;
  influences: number[];
}

interface SkeletalBoneEntry {
  node: THREE.Object3D;
  restQuat: THREE.Quaternion;
  euler: { x: number; y: number; z: number };
}

interface RigRuntime {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  activeClip: string | null;
  hasBip01: boolean;
  head?: THREE.Object3D;
  spine?: THREE.Object3D;
  bones: Record<string, SkeletalBoneEntry>;
  collarCoreMat?: THREE.MeshStandardMaterial;
  morphMeshes: MorphMeshEntry[];
  disposables: Array<{ dispose: () => void }>;
  headTurn: number;
  headTilt: number;
  headNod: number;
}

const VISEME_TO_TARGETS: Record<MikaVisemeId, string[]> = {
  sil: ["AA_VI_00_Sil"],
  MBP: ["AA_VI_01_PP", "viseme_PP"],
  FV: ["AA_VI_02_FF", "viseme_FF"],
  TH: ["AA_VI_03_TH", "viseme_TH"],
  L: ["AA_VI_08_nn", "AA_VI_04_DD", "viseme_DD", "viseme_nn"],
  CH: ["AA_VI_06_CH", "AA_VI_07_SS", "viseme_CH", "viseme_SS"],
  AA: ["AA_VI_10_aa", "viseme_aa", "aa"],
  E: ["AA_VI_11_E", "viseme_E"],
  I: ["AA_VI_12_I", "viseme_I"],
  O: ["AA_VI_13_O", "viseme_O"],
  U: ["AA_VI_14_U", "viseme_U"],
  WQ: ["AA_VI_14_U", "AA_VI_13_O", "viseme_U"],
};

const ALL_VISEME_MORPHS = Array.from(
  new Set(Object.values(VISEME_TO_TARGETS).flat())
);

function findBone(root: THREE.Object3D, patterns: RegExp[]): THREE.Object3D | undefined {
  let matched: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (matched) return;
    if (patterns.some((re) => re.test(obj.name))) {
      matched = obj;
    }
  });
  return matched;
}

function applyMorph(
  mesh: THREE.Mesh,
  names: string[],
  target: number,
  speed: number,
  dt: number
) {
  const dict = mesh.morphTargetDictionary;
  const influences = mesh.morphTargetInfluences;
  if (!dict || !influences) return;
  for (const name of names) {
    const idx = dict[name];
    if (idx !== undefined) {
      influences[idx] = THREE.MathUtils.damp(influences[idx] ?? 0, target, speed, dt);
    }
  }
}

function selectClipName(
  actions: Record<string, THREE.AnimationAction>,
  behavior: MikaTeacherBehavior,
  isSpeaking: boolean,
  isPaused: boolean
): string | null {
  const pick = (...candidates: string[]) =>
    candidates.find((c) => Boolean(actions[c])) ?? null;

  if (isPaused) {
    return pick("idle_breathe", "idle");
  }

  switch (behavior.state) {
    case "greeting":
      return pick("wave", "talk", "idle_breathe");
    case "listening":
      return pick("listen", "idle_breathe", "idle");
    case "thinking":
    case "asking_question":
      return pick("listen", "idle_breathe", "idle");
    case "explaining":
    case "emphasizing":
    case "speaking":
    case "celebrating":
    case "encouraging":
      return isSpeaking
        ? pick("talk", "listen", "idle_breathe")
        : pick("listen", "idle_breathe", "talk");
    case "lesson_complete":
      return pick("wave", "idle_breathe", "idle");
    default:
      return pick("idle_breathe", "idle", "listen");
  }
}

const _parentWorldQuat = new THREE.Quaternion();
const _worldDeltaQuat = new THREE.Quaternion();
const _worldDeltaEuler = new THREE.Euler(0, 0, 0, "XYZ");
const _localDeltaQuat = new THREE.Quaternion();

function dampWorldBoneRotation(
  entry: SkeletalBoneEntry | undefined,
  targetX: number,
  targetY: number,
  targetZ: number,
  lambda: number,
  dt: number
) {
  if (!entry || !entry.node.parent) return;
  entry.euler.x = THREE.MathUtils.damp(entry.euler.x, targetX, lambda, dt);
  entry.euler.y = THREE.MathUtils.damp(entry.euler.y, targetY, lambda, dt);
  entry.euler.z = THREE.MathUtils.damp(entry.euler.z, targetZ, lambda, dt);

  entry.node.parent.getWorldQuaternion(_parentWorldQuat);
  _worldDeltaEuler.set(entry.euler.x, entry.euler.y, entry.euler.z, "XYZ");
  _worldDeltaQuat.setFromEuler(_worldDeltaEuler);
  _localDeltaQuat
    .copy(_parentWorldQuat)
    .invert()
    .multiply(_worldDeltaQuat)
    .multiply(_parentWorldQuat);
  entry.node.quaternion.copy(_localDeltaQuat).multiply(entry.restQuat);
}

function attachEducatorAccessories(
  root: THREE.Group,
  headBone?: THREE.Object3D,
  spineBone?: THREE.Object3D
): {
  collarCoreMat?: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  let collarCoreMat: THREE.MeshStandardMaterial | undefined;

  // Reuse built-in Blender-crafted glasses & glowing cyan collar core when present
  const builtInCore = root.getObjectByName("MikaCoreGlow_export") as THREE.Mesh | undefined;
  const builtInGlasses =
    root.getObjectByName("Humanm_opticals01_export") ??
    root.getObjectByName("Human.m_opticals01_export");
  if (builtInCore || builtInGlasses) {
    const coreMat = builtInCore?.material;
    if (coreMat && !Array.isArray(coreMat) && "emissiveIntensity" in coreMat) {
      collarCoreMat = coreMat as THREE.MeshStandardMaterial;
    }
    return { collarCoreMat, disposables };
  }

  root.updateMatrixWorld(true);
  const lEye = findBone(root, [/leye$/i, /lefteye$/i]);
  const rEye = findBone(root, [/reye$/i, /righteye$/i]);

  // Attach thin brushed-titanium educator glasses aligned in Bip01_Head space (+X up, +Y forward, +/-Z width)
  if (headBone && lEye && rEye) {
    const lPos = headBone.worldToLocal(lEye.getWorldPosition(new THREE.Vector3()));
    const rPos = headBone.worldToLocal(rEye.getWorldPosition(new THREE.Vector3()));
    const isBipHead = Math.abs(lPos.z - rPos.z) > Math.abs(lPos.x - rPos.x);

    const frameMat = new THREE.MeshStandardMaterial({
      color: "#475569",
      metalness: 0.85,
      roughness: 0.22,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: "#e0f2fe",
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 0.9,
    });
    const rimGeo = new THREE.TorusGeometry(0.0175, 0.0011, 10, 28);
    const lensGeo = new THREE.CircleGeometry(0.0165, 24);
    const bridgeGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 0.022, 8);
    const templeGeo = new THREE.CylinderGeometry(0.0011, 0.0011, 0.09, 8);
    disposables.push(frameMat, lensMat, rimGeo, lensGeo, bridgeGeo, templeGeo);

    const glassesGroup = new THREE.Group();
    glassesGroup.name = "mika_educator_glasses";

    if (isBipHead) {
      // Rocketbox Bip01_Head coordinates (+X=up, +Y=forward, +/-Z=left/right)
      for (const pos of [lPos, rPos]) {
        const lensHolder = new THREE.Group();
        lensHolder.position.set(pos.x - 0.002, pos.y + 0.021, pos.z);
        lensHolder.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        lensHolder.scale.set(1.16, 0.86, 1);

        const rimMesh = new THREE.Mesh(rimGeo, frameMat);
        const lensMesh = new THREE.Mesh(lensGeo, lensMat);
        lensHolder.add(rimMesh, lensMesh);
        glassesGroup.add(lensHolder);

        const temple = new THREE.Mesh(templeGeo, frameMat);
        temple.position.set(
          pos.x + 0.001,
          pos.y - 0.022,
          pos.z + Math.sign(pos.z) * 0.019
        );
        glassesGroup.add(temple);
      }
      const bridge = new THREE.Mesh(bridgeGeo, frameMat);
      bridge.position.set(lPos.x + 0.001, lPos.y + 0.022, 0);
      bridge.rotation.x = Math.PI / 2;
      glassesGroup.add(bridge);
    } else {
      // Standard Y-up Z-forward head coordinates (custom Mixamo/VRM rig)
      for (const pos of [lPos, rPos]) {
        const lensHolder = new THREE.Group();
        lensHolder.position.set(pos.x, pos.y - 0.002, pos.z + 0.021);
        lensHolder.scale.set(1.16, 0.86, 1);
        lensHolder.add(new THREE.Mesh(rimGeo, frameMat), new THREE.Mesh(lensGeo, lensMat));
        glassesGroup.add(lensHolder);
      }
      const bridge = new THREE.Mesh(bridgeGeo, frameMat);
      bridge.position.set(0, lPos.y + 0.001, lPos.z + 0.022);
      bridge.rotation.z = Math.PI / 2;
      glassesGroup.add(bridge);
    }

    headBone.add(glassesGroup);
  }

  // Subtle holographic cyan collar AI emblem attached to upper chest spine bone
  if (spineBone) {
    const housingGeo = new THREE.TorusGeometry(0.0115, 0.0022, 10, 24);
    const coreGeo = new THREE.SphereGeometry(0.0085, 14, 14);
    const housingMat = new THREE.MeshStandardMaterial({
      color: "#0f172a",
      metalness: 0.85,
      roughness: 0.25,
    });
    collarCoreMat = new THREE.MeshStandardMaterial({
      color: "#67e8f9",
      emissive: "#22d3ee",
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    disposables.push(housingGeo, coreGeo, housingMat, collarCoreMat);

    const pendant = new THREE.Group();
    pendant.name = "mika_collar_core";
    const isBipSpine = /Bip01/i.test(spineBone.name);
    if (isBipSpine) {
      pendant.position.set(0.142, 0.088, 0);
      pendant.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    } else {
      pendant.position.set(0, 0.14, 0.082);
    }
    pendant.add(
      new THREE.Mesh(housingGeo, housingMat),
      new THREE.Mesh(coreGeo, collarCoreMat)
    );
    spineBone.add(pendant);
  }

  return { collarCoreMat, disposables };
}

function poseFingerChain(
  bones: Record<string, SkeletalBoneEntry>,
  side: "Left" | "Right",
  curls: { thumb: number; index: number; middle: number; ring: number; pinky: number },
  lambda: number,
  dt: number
) {
  const sign = side === "Left" ? -1 : 1;
  const fingers: Array<{ key: keyof typeof curls; name: string }> = [
    { key: "index", name: "Index" },
    { key: "middle", name: "Middle" },
    { key: "ring", name: "Ring" },
    { key: "pinky", name: "Pinky" },
  ];
  for (const f of fingers) {
    const c = curls[f.key];
    for (let seg = 1; seg <= 3; seg++) {
      const b = bones[`${side}Hand${f.name}${seg}`];
      if (b) {
        dampWorldBoneRotation(b, c * 0.65, 0, c * 0.38 * sign, lambda, dt);
      }
    }
  }
  const t1 = bones[`${side}HandThumb1`];
  const t2 = bones[`${side}HandThumb2`];
  if (t1) dampWorldBoneRotation(t1, curls.thumb * 0.4, 0, curls.thumb * 0.3 * sign, lambda, dt);
  if (t2) dampWorldBoneRotation(t2, curls.thumb * 0.45, 0, 0, lambda, dt);
}

function organic3DWave(t: number, f1: number, f2: number, phase = 0): number {
  return Math.sin(t * f1 + phase) * 0.62 + Math.sin(t * f2 + phase * 1.37) * 0.38;
}

function animateRigFrame(
  rig: RigRuntime,
  behavior: MikaTeacherBehavior,
  viseme: MikaVisemeFrame,
  isSpeaking: boolean,
  isPaused: boolean,
  t: number,
  dt: number,
  blinkState: { nextAt: number; closingUntil: number; doubleScheduled: boolean }
) {
  const pausedFlag = isPaused || behavior.state === "paused";

  // 1. Advance MoCap animations when present, or drive smooth full-skeleton teacher choreography
  if (rig.mixer) {
    const targetClip = selectClipName(rig.actions, behavior, isSpeaking, pausedFlag);
    if (targetClip && targetClip !== rig.activeClip && rig.actions[targetClip]) {
      const nextAction = rig.actions[targetClip];
      const prevAction = rig.activeClip ? rig.actions[rig.activeClip] : null;
      nextAction.reset();
      nextAction.setEffectiveWeight(1);
      nextAction.setEffectiveTimeScale(
        behavior.pace === "energetic" ? 1.05 : behavior.pace === "calm" ? 0.78 : 0.92
      );
      nextAction.play();
      if (prevAction && prevAction !== nextAction) {
        prevAction.crossFadeTo(nextAction, 0.35, true);
      }
      rig.activeClip = targetClip;
    }

    rig.mixer.update(pausedFlag ? Math.min(dt, 0.03) : dt);
  } else {
    const speed =
      behavior.pace === "energetic" ? 1.25 : behavior.pace === "calm" ? 0.78 : 1.0;
    const breath = pausedFlag ? 0 : organic3DWave(t, 1.37, 2.09);
    const sway = pausedFlag ? 0 : organic3DWave(t, 0.49, 0.89) * 0.022;
    const waveA = pausedFlag ? 0 : organic3DWave(t, 2.1 * speed, 3.3 * speed);
    const waveB = pausedFlag ? 0 : organic3DWave(t, 1.65 * speed, 2.55 * speed, 0.9);
    const lookBoard = behavior.lookTarget === "board" || behavior.state === "pointing";

    // Grounded full-body posture targets (hips + spine + head + shoulders + arms + wrists + fingers)
    let hipsY = 0;
    let hipsYaw = sway * 1.1;
    let lLegPitch = -sway * 0.6;
    let rLegPitch = sway * 0.6;

    let spineX = 0.015 + breath * 0.014;
    let spineY = lookBoard ? 0.16 : sway;
    const spineZ = sway * 0.45;
    let neckY = lookBoard ? 0.09 : organic3DWave(t, 0.4, 0.7) * 0.018;
    let headX = breath * 0.012;
    let headY = lookBoard ? 0.22 : organic3DWave(t, 0.48, 0.82) * 0.04;
    let headZ = organic3DWave(t, 0.58, 0.97) * 0.018;

    let lShoulderZ = -0.02;
    let rShoulderZ = 0.02;

    let lArmX = 0.05;
    let lArmY = 0;
    let lArmZ = -0.58;
    let lForeX = -0.28 - breath * 0.02;
    let lForeY = -0.14;
    let lForeZ = 0.08;
    const lHandY = 0;
    let lHandZ = 0;

    let rArmX = 0.05;
    let rArmY = 0;
    let rArmZ = 0.58;
    let rForeX = -0.28 - breath * 0.02;
    let rForeY = 0.14;
    let rForeZ = -0.08;
    let rHandY = 0;
    const rHandZ = 0;

    let leftFingers = { thumb: 0.18, index: 0.22, middle: 0.28, ring: 0.34, pinky: 0.38 };
    let rightFingers = { thumb: 0.18, index: 0.22, middle: 0.28, ring: 0.34, pinky: 0.38 };

    if (!pausedFlag) {
      switch (behavior.state) {
        case "greeting":
        case "lesson_complete":
          hipsYaw = 0.04;
          headX = -0.02 + Math.sin(t * 2.0) * 0.025;
          headZ = 0.045;
          lShoulderZ = -0.06;
          lArmX = -0.45;
          lArmY = 0.12;
          lArmZ = -0.42;
          lForeX = -1.05;
          lForeY = -0.25;
          lForeZ = 0.18 + Math.sin(t * 4.8) * 0.16;
          rArmX = -0.35;
          rArmZ = 0.48;
          rForeX = -0.82;
          leftFingers = { thumb: 0.05, index: 0.06, middle: 0.07, ring: 0.08, pinky: 0.08 };
          rightFingers = { thumb: 0.05, index: 0.08, middle: 0.1, ring: 0.12, pinky: 0.14 };
          break;

        case "pointing": {
          // Track exact spatial Y focus of the active board stroke/formula with shoulder, elbow, head, and eyes
          const focusY = Math.max(0.1, Math.min(0.95, behavior.boardFocus?.y ?? 0.48));
          const focusPitch = (0.48 - focusY) * 0.42;
          hipsYaw = 0.14;
          hipsY = Math.sin(t * 1.4) * 0.015;
          lLegPitch = -0.04;
          rLegPitch = 0.04;
          spineX = 0.025;
          spineY = 0.24;
          neckY = 0.11;
          headX = -0.04 - focusPitch * 0.38;
          headY = 0.27;
          lShoulderZ = -0.09;
          lArmX = -0.38 - focusPitch * 0.45;
          lArmY = 0.2;
          lArmZ = -0.22;
          lForeX = -0.42 - focusPitch * 0.25 + Math.sin(t * 2.1) * 0.045;
          lForeY = -0.18;
          lForeZ = 0.06;
          lHandZ = -0.1;
          // Distinct pointing hand silhouette: index extended straight, others relaxed curled
          leftFingers = { thumb: 0.45, index: 0.03, middle: 0.94, ring: 0.98, pinky: 1.02 };
          rArmX = -0.18;
          rArmZ = 0.44;
          rForeX = -0.68;
          rForeY = 0.22;
          break;
        }

        case "demonstrating": {
          // Counting fingers or interactive visual demonstration facing board + camera alternately
          hipsYaw = 0.08;
          spineY = 0.14;
          headY = 0.16 + waveB * 0.05;
          lShoulderZ = -0.06;
          lArmX = -0.34;
          lArmZ = -0.36;
          lForeX = -0.84 + waveA * 0.1;
          rArmX = -0.34;
          rArmZ = 0.42;
          rForeX = -0.86 + waveB * 0.12;
          rHandY = 0.25;
          const countIdx = (behavior.countingBeat ?? 1) % 3;
          rightFingers =
            countIdx === 1
              ? { thumb: 0.4, index: 0.05, middle: 0.9, ring: 0.95, pinky: 1.0 }
              : countIdx === 2
                ? { thumb: 0.4, index: 0.05, middle: 0.06, ring: 0.95, pinky: 1.0 }
                : { thumb: 0.08, index: 0.05, middle: 0.06, ring: 0.08, pinky: 0.95 };
          leftFingers = { thumb: 0.12, index: 0.15, middle: 0.2, ring: 0.25, pinky: 0.28 };
          break;
        }

        case "listening":
          spineX = 0.04;
          spineY = 0;
          headY = 0;
          headX = 0.02 + Math.sin(t * 1.8) * 0.022;
          headZ = -0.055;
          lArmX = -0.12;
          lForeX = -0.52;
          lForeY = -0.24;
          lForeZ = 0.14;
          rArmX = -0.12;
          rForeX = -0.52;
          rForeY = 0.24;
          rForeZ = -0.14;
          break;

        case "thinking":
          spineY = 0.04;
          headX = -0.035;
          headY = -0.08;
          headZ = -0.07;
          rShoulderZ = 0.06;
          rArmX = -0.36;
          rArmY = 0.12;
          rArmZ = 0.48;
          rForeX = -1.16;
          rForeY = 0.26;
          rForeZ = -0.22;
          lArmX = -0.08;
          lForeX = -0.45;
          lForeY = -0.2;
          rightFingers = { thumb: 0.22, index: 0.15, middle: 0.35, ring: 0.55, pinky: 0.65 };
          break;

        case "asking_question":
          // Face student directly (spineY=0, headY=0), inquisitive tilt + open palms
          hipsYaw = 0;
          spineX = 0.035;
          spineY = 0;
          neckY = 0;
          headX = 0.025;
          headY = 0;
          headZ = -0.082;
          rShoulderZ = 0.05;
          rArmX = -0.3;
          rArmY = 0.14;
          rArmZ = 0.44;
          rForeX = -0.9 + waveA * 0.07;
          rForeY = 0.32;
          rForeZ = -0.24;
          lArmX = -0.24;
          lArmZ = -0.44;
          lForeX = -0.78 + waveB * 0.06;
          lForeY = -0.28;
          rightFingers = { thumb: 0.05, index: 0.08, middle: 0.1, ring: 0.12, pinky: 0.14 };
          leftFingers = { thumb: 0.05, index: 0.08, middle: 0.1, ring: 0.12, pinky: 0.14 };
          break;

        case "emphasizing":
          spineX = 0.038;
          headX = Math.sin(t * 2.8) * 0.045;
          rArmX = -0.3;
          rArmY = 0.14;
          rArmZ = 0.44;
          rForeX = -0.88 + waveA * 0.12;
          rForeY = 0.26;
          rForeZ = -0.2;
          lArmX = -0.26;
          lArmZ = -0.34;
          lForeX = -0.66 + waveB * 0.1;
          lForeY = -0.24;
          lForeZ = 0.16;
          break;

        case "explaining":
        case "speaking":
          if (isSpeaking || behavior.lookTarget === "board") {
            hipsYaw = lookBoard ? 0.08 : sway;
            if (behavior.subjectMood === "science") {
              rArmX = -0.3 + waveA * 0.04;
              rArmY = 0.14;
              rArmZ = 0.44;
              rForeX = -0.92 + waveA * 0.14;
              rForeY = 0.28;
              rForeZ = -0.24 + waveB * 0.06;
              lShoulderZ = lookBoard ? -0.06 : -0.02;
              lArmX = -0.28 + waveB * 0.05;
              lArmY = -0.12;
              lArmZ = lookBoard ? -0.32 : -0.44;
              lForeX = -0.78 - waveA * 0.12;
              lForeY = -0.26;
              lForeZ = 0.22;
            } else if (behavior.subjectMood === "mathematics") {
              rArmX = -0.34;
              rArmY = 0.14;
              rArmZ = 0.46;
              rForeX = -0.94 + waveA * 0.1;
              rForeY = 0.26;
              rForeZ = -0.24;
              lShoulderZ = -0.05;
              lArmX = lookBoard ? -0.24 : 0.02;
              lArmZ = lookBoard ? -0.3 : -0.36;
              lForeX = -0.58 + waveB * 0.08;
              lForeY = -0.22;
              lForeZ = 0.14;
            } else {
              rArmX = -0.28;
              rArmY = 0.14;
              rArmZ = 0.46;
              rForeX = -0.88 + waveA * 0.1;
              rForeY = 0.25;
              rForeZ = -0.22;
              lArmX = -0.08;
              lForeX = -0.48 + waveB * 0.06;
              lForeY = -0.22;
              lForeZ = 0.14;
            }
            headX = 0.015 + Math.sin(t * 2.4 * speed) * 0.022;
          }
          break;

        case "correcting":
        case "encouraging":
          hipsYaw = 0;
          spineY = 0;
          headY = 0;
          spineX = 0.04;
          headX = Math.sin(t * 2.0) * 0.032;
          headZ = 0.035;
          rArmX = -0.24;
          rArmZ = 0.46;
          rForeX = -0.8 + waveA * 0.06;
          rForeY = 0.28;
          rForeZ = -0.2;
          lArmX = -0.22;
          lArmZ = -0.46;
          lForeX = -0.76 + waveB * 0.06;
          lForeY = -0.28;
          rightFingers = { thumb: 0.05, index: 0.08, middle: 0.1, ring: 0.12, pinky: 0.14 };
          leftFingers = { thumb: 0.05, index: 0.08, middle: 0.1, ring: 0.12, pinky: 0.14 };
          break;

        case "celebrating":
          hipsYaw = 0;
          spineY = 0;
          headY = 0;
          spineX = -0.02;
          headX = -0.03 + Math.sin(t * 4.0) * 0.035;
          lShoulderZ = -0.06;
          rShoulderZ = 0.06;
          lArmX = -0.5;
          lArmY = 0.08;
          lArmZ = -0.42;
          lForeX = -1.14;
          lForeY = -0.18;
          lForeZ = 0.18 + Math.sin(t * 4.6) * 0.1;
          rArmX = -0.5;
          rArmY = -0.08;
          rArmZ = 0.42;
          rForeX = -1.14;
          rForeY = 0.18;
          rForeZ = -0.18 - Math.sin(t * 4.6) * 0.1;
          leftFingers = { thumb: 0.05, index: 0.05, middle: 0.06, ring: 0.07, pinky: 0.08 };
          rightFingers = { thumb: 0.05, index: 0.05, middle: 0.06, ring: 0.07, pinky: 0.08 };
          break;

        default:
          break;
      }
    }

    dampWorldBoneRotation(rig.bones.Hips, 0, hipsYaw, hipsY, 3.8, dt);
    dampWorldBoneRotation(rig.bones.LeftUpLeg, lLegPitch, 0, 0, 3.8, dt);
    dampWorldBoneRotation(rig.bones.RightUpLeg, rLegPitch, 0, 0, 3.8, dt);
    dampWorldBoneRotation(rig.bones.Spine2, spineX, spineY, spineZ, 4.5, dt);
    dampWorldBoneRotation(rig.bones.Neck, headX * 0.35, neckY, headZ * 0.3, 5, dt);
    dampWorldBoneRotation(rig.bones.Head, headX * 0.65, headY, headZ * 0.7, 5.5, dt);
    dampWorldBoneRotation(rig.bones.LeftShoulder, 0, 0, lShoulderZ, 4.5, dt);
    dampWorldBoneRotation(rig.bones.RightShoulder, 0, 0, rShoulderZ, 4.5, dt);
    dampWorldBoneRotation(rig.bones.LeftArm, lArmX, lArmY, lArmZ, 5, dt);
    dampWorldBoneRotation(rig.bones.LeftForeArm, lForeX, lForeY, lForeZ, 5.5, dt);
    dampWorldBoneRotation(rig.bones.LeftHand, 0, lHandY, lHandZ, 6, dt);
    dampWorldBoneRotation(rig.bones.RightArm, rArmX, rArmY, rArmZ, 5, dt);
    dampWorldBoneRotation(rig.bones.RightForeArm, rForeX, rForeY, rForeZ, 5.5, dt);
    dampWorldBoneRotation(rig.bones.RightHand, 0, rHandY, rHandZ, 6, dt);

    poseFingerChain(rig.bones, "Left", leftFingers, 7, dt);
    poseFingerChain(rig.bones, "Right", rightFingers, 7, dt);

    const eyeYaw = lookBoard ? 0.12 : Math.sin(t * 0.75) * 0.015;
    dampWorldBoneRotation(rig.bones.LeftEye, 0, eyeYaw, 0, 8, dt);
    dampWorldBoneRotation(rig.bones.RightEye, 0, eyeYaw, 0, 8, dt);
  }

  // 2. Additive head orientation & nod layered gently on top of human MoCap clip (Rocketbox only)
  if (rig.mixer && rig.head) {
    const targetTurn =
      behavior.lookTarget === "board" ? 0.14 : Math.sin(t * 0.42) * 0.025;
    const targetTilt =
      behavior.state === "asking_question" || behavior.state === "thinking"
        ? -0.075
        : behavior.state === "listening"
          ? -0.045
          : Math.sin(t * 0.6) * 0.012;
    const targetNod =
      behavior.state === "emphasizing"
        ? Math.sin(t * 3.1) * 0.055
        : behavior.state === "celebrating"
          ? Math.sin(t * 4.2) * 0.045
          : 0;

    rig.headTurn = THREE.MathUtils.damp(rig.headTurn, targetTurn, 5, dt);
    rig.headTilt = THREE.MathUtils.damp(rig.headTilt, targetTilt, 5, dt);
    rig.headNod = THREE.MathUtils.damp(rig.headNod, targetNod, 6, dt);

    const isBipHead = /Bip01/i.test(rig.head.name);
    if (isBipHead) {
      // Bip01_Head axes: +X is head up (yaw), +Y is forward (roll tilt), +Z is pitch nod
      rig.head.rotateX(rig.headTurn);
      rig.head.rotateY(rig.headTilt);
      rig.head.rotateZ(rig.headNod);
    } else {
      rig.head.rotateY(rig.headTurn);
      rig.head.rotateZ(rig.headTilt);
      rig.head.rotateX(rig.headNod);
    }
  }

  // 3. Natural single & occasional double blinking
  if (!isPaused && t >= blinkState.nextAt) {
    blinkState.closingUntil = t + 0.135;
    if (!blinkState.doubleScheduled && Math.random() < 0.2) {
      blinkState.doubleScheduled = true;
      blinkState.nextAt = t + 0.29;
    } else {
      blinkState.doubleScheduled = false;
      blinkState.nextAt = t + 3.0 + Math.random() * 2.4;
    }
  }
  const blinkVal = t <= blinkState.closingUntil ? 0.96 : 0;

  // 4. Semantic facial expression weights (warm approachable educator smile, curious, supportive)
  const smileVal =
    behavior.emotion === "celebrating" || behavior.state === "lesson_complete"
      ? 0.56
      : behavior.state === "greeting"
        ? 0.44
        : behavior.emotion === "encouraging" || behavior.emotion === "happy"
          ? 0.34
          : 0.26;

  const browInnerVal =
    behavior.state === "asking_question" || behavior.state === "thinking"
      ? 0.42
      : behavior.emotion === "encouraging"
        ? 0.24
        : 0.06;

  const gazeRight = behavior.lookTarget === "board" ? 0.24 : 0;
  const activeLipSync = isSpeaking && !isPaused && viseme.isActive;
  const activeVisemeTargets = activeLipSync ? VISEME_TO_TARGETS[viseme.viseme] : [];
  const visemeWeight = rig.hasBip01 ? 0.78 : 0.52;
  const jawScale = rig.hasBip01 ? 0.48 : 0.14;
  const funnelScale = rig.hasBip01 ? 0.55 : 0.34;

  for (const item of rig.morphMeshes) {
    // Clear inactive visemes cleanly and drive only active speech viseme
    for (const vName of ALL_VISEME_MORPHS) {
      const targetWeight = activeVisemeTargets.includes(vName) ? visemeWeight : 0;
      applyMorph(item.mesh, [vName], targetWeight, 18, dt);
    }

    applyMorph(
      item.mesh,
      ["AK_25_JawOpen", "jawOpen", "mouthOpen"],
      activeLipSync ? viseme.jawOpen * jawScale : 0,
      18,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_32_MouthFunnel", "mouthFunnel"],
      activeLipSync ? viseme.mouthRound * funnelScale : 0,
      16,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_38_MouthPucker", "mouthPucker"],
      activeLipSync && (viseme.viseme === "U" || viseme.viseme === "WQ") ? funnelScale : 0,
      16,
      dt
    );

    applyMorph(
      item.mesh,
      ["AK_44_MouthSmileLeft", "mouthSmileLeft"],
      smileVal,
      7,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_45_MouthSmileRight", "mouthSmileRight"],
      smileVal,
      7,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_07_CheekSquintLeft", "cheekSquintLeft"],
      smileVal * 0.5,
      7,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_08_CheekSquintRight", "cheekSquintRight"],
      smileVal * 0.5,
      7,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_09_EyeBlinkLeft", "eyeBlinkLeft"],
      blinkVal,
      26,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_10_EyeBlinkRight", "eyeBlinkRight"],
      blinkVal,
      26,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_03_BrowInnerUp", "browInnerUp"],
      browInnerVal,
      7,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_15_EyeLookOutLeft", "eyeLookOutLeft"],
      gazeRight,
      8,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_14_EyeLookInRight", "eyeLookInRight"],
      gazeRight,
      8,
      dt
    );
  }

  // 5. Subtle cyan collar pendant glow pulse
  if (rig.collarCoreMat) {
    const glowTarget = isPaused
      ? 0.9
      : isSpeaking
        ? 1.85 + Math.sin(t * 4) * 0.25
        : behavior.state === "thinking"
          ? 2.1 + Math.sin(t * 3) * 0.35
          : 1.35 + Math.sin(t * 1.6) * 0.15;
    rig.collarCoreMat.emissiveIntensity = THREE.MathUtils.damp(
      rig.collarCoreMat.emissiveIntensity,
      glowTarget,
      6,
      dt
    );
  }
}

/**
 * Primary realistic digital human educator rig controller.
 * Lazy-loads the MIT-licensed rigged GLB teacher model + female MoCap clips,
 * driving all 11 semantic teaching states, natural eye blinking, expressions,
 * and genuine speech-synced viseme/jaw morph targets.
 */
export default function ExternalAvatarRig({
  modelUrl,
  animationsUrl,
  behavior,
  visemeRef,
  isSpeaking,
  isPaused = false,
  onLoaded,
  onErrorFallback,
}: ExternalAvatarRigProps) {
  const rigRef = useRef<RigRuntime | null>(null);
  const [sceneRoot, setSceneRoot] = useState<THREE.Group | null>(null);
  const blinkState = useRef({ nextAt: 2.3, closingUntil: 0, doubleScheduled: false });
  const onLoadedRef = useRef(onLoaded);
  const onErrorRef = useRef(onErrorFallback);

  useEffect(() => {
    onLoadedRef.current = onLoaded;
    onErrorRef.current = onErrorFallback;
  }, [onLoaded, onErrorFallback]);

  const notifyLoaded = useCallback(() => {
    onLoadedRef.current?.();
  }, []);

  const notifyFailed = useCallback(() => {
    onErrorRef.current();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let runtimeToDispose: RigRuntime | null = null;

    async function loadRig() {
      try {
        const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] =
          await Promise.all([
            import("three/examples/jsm/loaders/GLTFLoader.js"),
            import("three/examples/jsm/loaders/DRACOLoader.js"),
            import("three/examples/jsm/libs/meshopt_decoder.module.js"),
          ]);

        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const draco = new DRACOLoader();
        draco.setDecoderPath(
          "https://www.gstatic.com/draco/versioned/decoders/1.5.7/"
        );
        loader.setDRACOLoader(draco);

        const [avatarGltf, animGltf] = await Promise.all([
          loader.loadAsync(modelUrl),
          animationsUrl
            ? loader.loadAsync(animationsUrl).catch(() => null)
            : Promise.resolve(null),
        ]);
        draco.dispose();

        if (cancelled) return;

        const morphMeshes: MorphMeshEntry[] = [];
        avatarGltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;

          const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
          if (mat?.name === "f153_stetoskop") {
            mesh.visible = false;
            return;
          }

          // Prevent self-shadow acne while enhancing tailored blazer fabric & warm skin PBR materials
          mesh.castShadow = true;
          mesh.receiveShadow = false;
          if (mat) {
            enhanceMikaPbrMaterial(mat);
          }

          if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
            morphMeshes.push({
              mesh,
              dict: mesh.morphTargetDictionary,
              influences: mesh.morphTargetInfluences,
            });
          }
        });

        const headBone = findBone(avatarGltf.scene, [/head$/i, /mixamorig:?head/i]);
        const spineBone = findBone(avatarGltf.scene, [/spine2$/i, /chest$/i, /spine1$/i]);
        const hasBip01 = Boolean(findBone(avatarGltf.scene, [/^Bip01/i]));

        const skeletalNames = [
          "Hips",
          "LeftUpLeg",
          "RightUpLeg",
          "Spine",
          "Spine1",
          "Spine2",
          "Neck",
          "Head",
          "LeftShoulder",
          "LeftArm",
          "LeftForeArm",
          "LeftHand",
          "LeftHandThumb1",
          "LeftHandThumb2",
          "LeftHandIndex1",
          "LeftHandIndex2",
          "LeftHandIndex3",
          "LeftHandMiddle1",
          "LeftHandMiddle2",
          "LeftHandMiddle3",
          "LeftHandRing1",
          "LeftHandRing2",
          "LeftHandRing3",
          "LeftHandPinky1",
          "LeftHandPinky2",
          "LeftHandPinky3",
          "RightShoulder",
          "RightArm",
          "RightForeArm",
          "RightHand",
          "RightHandThumb1",
          "RightHandThumb2",
          "RightHandIndex1",
          "RightHandIndex2",
          "RightHandIndex3",
          "RightHandMiddle1",
          "RightHandMiddle2",
          "RightHandMiddle3",
          "RightHandRing1",
          "RightHandRing2",
          "RightHandRing3",
          "RightHandPinky1",
          "RightHandPinky2",
          "RightHandPinky3",
          "LeftEye",
          "RightEye",
        ];
        const bones: Record<string, SkeletalBoneEntry> = {};
        for (const bName of skeletalNames) {
          const found = findBone(avatarGltf.scene, [new RegExp(`^(mixamorig:?)?${bName}$`, "i")]);
          if (found) {
            bones[bName] = {
              node: found,
              restQuat: found.quaternion.clone(),
              euler: { x: 0, y: 0, z: 0 },
            };
          }
        }

        const accessories = attachEducatorAccessories(
          avatarGltf.scene,
          headBone,
          spineBone
        );

        const clips = hasBip01
          ? [...(animGltf?.animations ?? []), ...(avatarGltf.animations ?? [])]
          : [...(avatarGltf.animations ?? [])];
        const mixer = clips.length > 0 ? new THREE.AnimationMixer(avatarGltf.scene) : null;
        const actions: Record<string, THREE.AnimationAction> = {};
        if (mixer) {
          for (const clip of clips) {
            actions[clip.name] = mixer.clipAction(clip);
          }
          const initial = actions.idle_breathe ?? actions.idle ?? Object.values(actions)[0];
          if (initial) {
            initial.play();
          }
        }

        const runtime: RigRuntime = {
          scene: avatarGltf.scene,
          mixer,
          actions,
          activeClip: actions.idle_breathe
            ? "idle_breathe"
            : actions.idle
              ? "idle"
              : Object.keys(actions)[0] ?? null,
          hasBip01,
          head: headBone,
          spine: spineBone,
          bones,
          collarCoreMat: accessories.collarCoreMat,
          morphMeshes,
          disposables: accessories.disposables,
          headTurn: 0,
          headTilt: 0,
          headNod: 0,
        };

        if (!hasBip01) {
          dampWorldBoneRotation(bones.LeftArm, 0.06, 0, -0.6, 100, 1);
          dampWorldBoneRotation(bones.LeftForeArm, -0.26, -0.14, 0.08, 100, 1);
          dampWorldBoneRotation(bones.RightArm, 0.06, 0, 0.6, 100, 1);
          dampWorldBoneRotation(bones.RightForeArm, -0.26, 0.14, -0.08, 100, 1);
        }

        runtimeToDispose = runtime;
        rigRef.current = runtime;
        setSceneRoot(avatarGltf.scene);
        notifyLoaded();
      } catch {
        if (!cancelled) notifyFailed();
      }
    }

    void loadRig();
    return () => {
      cancelled = true;
      if (runtimeToDispose) {
        runtimeToDispose.mixer?.stopAllAction();
        for (const item of runtimeToDispose.disposables) {
          item.dispose();
        }
        rigRef.current = null;
      }
    };
  }, [modelUrl, animationsUrl, notifyLoaded, notifyFailed]);

  useFrame((state, delta) => {
    const rig = rigRef.current;
    if (!rig) return;
    animateRigFrame(
      rig,
      behavior,
      visemeRef.current,
      isSpeaking,
      isPaused,
      state.clock.getElapsedTime(),
      Math.min(delta, 0.05),
      blinkState.current
    );
  });

  if (!sceneRoot) return null;
  return <primitive object={sceneRoot} position={[0, 0, 0]} />;
}
