"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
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

interface RigRuntime {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  activeClip: string | null;
  head?: THREE.Object3D;
  spine?: THREE.Object3D;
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
  // 1. Advance and smoothly crossfade human MoCap animations
  if (rig.mixer) {
    const targetClip = selectClipName(rig.actions, behavior, isSpeaking, isPaused);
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

    // Keep blend transitions responsive even when paused so avatar faces student calmly
    rig.mixer.update(isPaused ? Math.min(dt, 0.03) : dt);
  }

  // 2. Additive head orientation & nod layered gently on top of human MoCap clip
  if (rig.head) {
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

  // 4. Semantic facial expression weights (happy celebration, supportive, curious)
  const smileVal =
    behavior.emotion === "celebrating" || behavior.state === "lesson_complete"
      ? 0.48
      : behavior.state === "greeting"
        ? 0.38
        : behavior.emotion === "encouraging" || behavior.emotion === "happy"
          ? 0.26
          : 0.15;

  const browInnerVal =
    behavior.state === "asking_question" || behavior.state === "thinking"
      ? 0.42
      : behavior.emotion === "encouraging"
        ? 0.25
        : 0.08;

  const gazeRight = behavior.lookTarget === "board" ? 0.24 : 0;
  const activeLipSync = isSpeaking && !isPaused && viseme.isActive;
  const activeVisemeTargets = activeLipSync ? VISEME_TO_TARGETS[viseme.viseme] : [];

  for (const item of rig.morphMeshes) {
    // Clear inactive visemes cleanly and drive only active speech viseme
    for (const vName of ALL_VISEME_MORPHS) {
      const targetWeight = activeVisemeTargets.includes(vName) ? 0.78 : 0;
      applyMorph(item.mesh, [vName], targetWeight, 18, dt);
    }

    applyMorph(
      item.mesh,
      ["AK_25_JawOpen", "jawOpen", "mouthOpen"],
      activeLipSync ? viseme.jawOpen * 0.48 : 0,
      18,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_32_MouthFunnel", "mouthFunnel"],
      activeLipSync ? viseme.mouthRound * 0.55 : 0,
      16,
      dt
    );
    applyMorph(
      item.mesh,
      ["AK_38_MouthPucker", "mouthPucker"],
      activeLipSync && (viseme.viseme === "U" || viseme.viseme === "WQ") ? 0.55 : 0,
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
  animationsUrl = "/avatars/mika-anims-female.glb",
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

          mesh.castShadow = true;
          mesh.receiveShadow = true;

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
        const accessories = attachEducatorAccessories(
          avatarGltf.scene,
          headBone,
          spineBone
        );

        const clips = [
          ...(animGltf?.animations ?? []),
          ...(avatarGltf.animations ?? []),
        ];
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
          head: headBone,
          spine: spineBone,
          collarCoreMat: accessories.collarCoreMat,
          morphMeshes,
          disposables: accessories.disposables,
          headTurn: 0,
          headTilt: 0,
          headNod: 0,
        };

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
