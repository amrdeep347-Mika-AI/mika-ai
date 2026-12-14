"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type {
  MikaTeacherBehavior,
  MikaVisemeFrame,
} from "../types/teacher";
import { computeTeacherPoseTargets } from "./teacherPoseTargets";

interface MikaTeacherModelProps {
  behavior: MikaTeacherBehavior;
  visemeRef: React.MutableRefObject<MikaVisemeFrame>;
  isSpeaking: boolean;
  isPaused?: boolean;
}

/**
 * Articulated, stylized-realistic 3D Female AI Teacher matching Mika AI's
 * educator design: sculpted female facial contours, glasses, top-bun dark hair
 * with framing bangs, white lab/teacher coat over navy inner outfit, and
 * subtle glowing cyan collar/cuff accents.
 */
export default function MikaTeacherModel({
  behavior,
  visemeRef,
  isSpeaking,
  isPaused = false,
}: MikaTeacherModelProps) {
  // Skeleton hierarchy refs
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const chestBreathRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  // Face & expression refs
  const leftEyeGroupRef = useRef<THREE.Group>(null);
  const rightEyeGroupRef = useRef<THREE.Group>(null);
  const leftUpperLidRef = useRef<THREE.Mesh>(null);
  const rightUpperLidRef = useRef<THREE.Mesh>(null);
  const leftBrowRef = useRef<THREE.Mesh>(null);
  const rightBrowRef = useRef<THREE.Mesh>(null);

  // Lip-sync & jaw refs
  const jawRef = useRef<THREE.Group>(null);
  const upperLipRef = useRef<THREE.Mesh>(null);
  const lowerLipRef = useRef<THREE.Mesh>(null);
  const mouthCavityRef = useRef<THREE.Mesh>(null);

  // Articulated arm & hand refs
  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);

  // Tech core glow ref
  const collarCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Natural blink scheduler
  const blinkTimer = useRef({ nextAt: 2.2, closingUntil: 0, doubleScheduled: false });

  // Sculpted reusable geometries & materials (zero per-frame allocations)
  const assets = useMemo(() => {
    // Oval female head & jawline contour via LatheGeometry
    const headProfile = [
      new THREE.Vector2(0.001, -0.112), // chin tip
      new THREE.Vector2(0.036, -0.104), // lower chin
      new THREE.Vector2(0.064, -0.075), // jawline
      new THREE.Vector2(0.084, -0.025), // cheek lower
      new THREE.Vector2(0.091, 0.018),  // cheekbones
      new THREE.Vector2(0.089, 0.058),  // temples
      new THREE.Vector2(0.074, 0.094),  // upper forehead
      new THREE.Vector2(0.042, 0.116),  // crown
      new THREE.Vector2(0.001, 0.123),  // apex
    ];
    const headGeo = new THREE.LatheGeometry(headProfile, 36);
    headGeo.scale(0.92, 1.0, 1.03);

    const coatProfile = [
      new THREE.Vector2(0.185, -0.22), // mid-thigh coat hem
      new THREE.Vector2(0.165, -0.06), // lower hip flare
      new THREE.Vector2(0.138, 0.10),  // upper hip
      new THREE.Vector2(0.106, 0.24),  // tapered waist
      new THREE.Vector2(0.128, 0.36),  // chest
      new THREE.Vector2(0.140, 0.45),  // shoulder line
      new THREE.Vector2(0.065, 0.495), // neck collar base
    ];
    // Open front coat wrap leaving crisp tailored opening around +Z
    const coatTorsoGeo = new THREE.LatheGeometry(
      coatProfile,
      36,
      0.34,
      Math.PI * 2 - 0.68
    );
    coatTorsoGeo.scale(1.18, 1.0, 0.72);

    const skinMat = new THREE.MeshPhysicalMaterial({
      color: "#efc2ad",
      roughness: 0.56,
      metalness: 0.0,
      sheen: 0.38,
      sheenColor: new THREE.Color("#ffd7c2"),
      sheenRoughness: 0.72,
      clearcoat: 0.04,
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: "#241713",
      roughness: 0.62,
      metalness: 0.08,
    });

    const coatMat = new THREE.MeshPhysicalMaterial({
      color: "#f2f5fb",
      roughness: 0.64,
      metalness: 0.04,
      sheen: 0.25,
      sheenColor: new THREE.Color("#ffffff"),
      sheenRoughness: 0.8,
      side: THREE.DoubleSide,
    });

    const navyMat = new THREE.MeshStandardMaterial({
      color: "#142952",
      roughness: 0.58,
      metalness: 0.08,
    });

    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: "#334155",
      roughness: 0.24,
      metalness: 0.78,
    });

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: "#e0f2fe",
      transparent: true,
      opacity: 0.16,
      roughness: 0.05,
      metalness: 0.05,
      clearcoat: 0.9,
    });

    const lipMat = new THREE.MeshStandardMaterial({
      color: "#b9645d",
      roughness: 0.42,
      metalness: 0.04,
    });

    const scleraMat = new THREE.MeshStandardMaterial({
      color: "#fbfcfd",
      roughness: 0.25,
    });

    const irisMat = new THREE.MeshStandardMaterial({
      color: "#3d2214",
      roughness: 0.2,
      metalness: 0.05,
    });

    const cyanAccentMat = new THREE.MeshStandardMaterial({
      color: "#38bdf8",
      emissive: "#22d3ee",
      emissiveIntensity: 1.3,
      roughness: 0.25,
    });

    return {
      headGeo,
      coatTorsoGeo,
      skinMat,
      hairMat,
      coatMat,
      navyMat,
      darkFrameMat,
      lensMat,
      lipMat,
      scleraMat,
      irisMat,
      cyanAccentMat,
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const pose = computeTeacherPoseTargets(behavior, isSpeaking, t);

    // Subtle living weight shift & breathing
    if (rootRef.current) {
      const swayX = isPaused ? 0 : Math.sin(t * 0.45) * 0.012;
      rootRef.current.position.x = THREE.MathUtils.damp(rootRef.current.position.x, swayX, 3, dt);
    }

    if (torsoRef.current) {
      torsoRef.current.rotation.x = THREE.MathUtils.damp(torsoRef.current.rotation.x, pose.torsoPitch, 4.5, dt);
      torsoRef.current.rotation.y = THREE.MathUtils.damp(torsoRef.current.rotation.y, pose.torsoYaw, 4.5, dt);
      torsoRef.current.rotation.z = THREE.MathUtils.damp(torsoRef.current.rotation.z, pose.torsoRoll, 4.5, dt);
    }

    if (chestBreathRef.current) {
      const breathScale = 1 + Math.sin(t * 1.45) * 0.012;
      chestBreathRef.current.scale.set(1, 1, breathScale);
    }

    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.damp(headRef.current.rotation.x, pose.headPitch, 6, dt);
      headRef.current.rotation.y = THREE.MathUtils.damp(headRef.current.rotation.y, pose.headYaw, 6, dt);
      headRef.current.rotation.z = THREE.MathUtils.damp(headRef.current.rotation.z, pose.headRoll, 5.5, dt);
    }

    // Eye gaze & natural blinking
    if (!isPaused && t >= blinkTimer.current.nextAt) {
      blinkTimer.current.closingUntil = t + 0.13;
      if (!blinkTimer.current.doubleScheduled && Math.random() < 0.2) {
        blinkTimer.current.doubleScheduled = true;
        blinkTimer.current.nextAt = t + 0.28;
      } else {
        blinkTimer.current.doubleScheduled = false;
        blinkTimer.current.nextAt = t + 3.1 + Math.random() * 2.5;
      }
    }
    const isBlinking = t <= blinkTimer.current.closingUntil;
    const targetLidScaleY = isBlinking ? 1.0 : 0.14;

    if (leftUpperLidRef.current && rightUpperLidRef.current) {
      leftUpperLidRef.current.scale.y = THREE.MathUtils.damp(
        leftUpperLidRef.current.scale.y,
        targetLidScaleY,
        28,
        dt
      );
      rightUpperLidRef.current.scale.y = THREE.MathUtils.damp(
        rightUpperLidRef.current.scale.y,
        targetLidScaleY,
        28,
        dt
      );
    }

    if (leftEyeGroupRef.current && rightEyeGroupRef.current) {
      leftEyeGroupRef.current.rotation.y = THREE.MathUtils.damp(
        leftEyeGroupRef.current.rotation.y,
        pose.eyeYaw,
        9,
        dt
      );
      rightEyeGroupRef.current.rotation.y = THREE.MathUtils.damp(
        rightEyeGroupRef.current.rotation.y,
        pose.eyeYaw,
        9,
        dt
      );
      leftEyeGroupRef.current.rotation.x = THREE.MathUtils.damp(
        leftEyeGroupRef.current.rotation.x,
        pose.eyePitch,
        9,
        dt
      );
      rightEyeGroupRef.current.rotation.x = THREE.MathUtils.damp(
        rightEyeGroupRef.current.rotation.x,
        pose.eyePitch,
        9,
        dt
      );
    }

    // Expressive eyebrows
    if (leftBrowRef.current && rightBrowRef.current) {
      leftBrowRef.current.position.y = THREE.MathUtils.damp(
        leftBrowRef.current.position.y,
        0.036 + pose.browLift + pose.browAsymmetry,
        8,
        dt
      );
      rightBrowRef.current.position.y = THREE.MathUtils.damp(
        rightBrowRef.current.position.y,
        0.036 + pose.browLift - pose.browAsymmetry * 0.4,
        8,
        dt
      );
    }

    // Real viseme-driven mouth & jaw (zeros out immediately when not speaking)
    const v = visemeRef.current;
    const jawTargetY = v.isActive ? -v.jawOpen * 0.018 : 0;
    const lipWidthScale = v.isActive
      ? 1 + v.mouthWidth * 0.24 - v.mouthRound * 0.28
      : 1 + pose.smileBoost * 0.16;
    const smileCornerLift = v.isActive ? v.mouthSmile * 0.008 : pose.smileBoost * 0.007;

    if (jawRef.current) {
      jawRef.current.position.y = THREE.MathUtils.damp(jawRef.current.position.y, jawTargetY, 20, dt);
    }
    if (upperLipRef.current && lowerLipRef.current && mouthCavityRef.current) {
      upperLipRef.current.scale.x = THREE.MathUtils.damp(upperLipRef.current.scale.x, lipWidthScale, 18, dt);
      lowerLipRef.current.scale.x = THREE.MathUtils.damp(lowerLipRef.current.scale.x, lipWidthScale, 18, dt);
      upperLipRef.current.position.y = THREE.MathUtils.damp(
        upperLipRef.current.position.y,
        -0.049 + smileCornerLift * 0.3,
        18,
        dt
      );
      mouthCavityRef.current.scale.set(
        THREE.MathUtils.damp(mouthCavityRef.current.scale.x, lipWidthScale * 0.92, 18, dt),
        THREE.MathUtils.damp(
          mouthCavityRef.current.scale.y,
          v.isActive ? Math.max(0.1, v.jawOpen * 1.45) : 0.08,
          20,
          dt
        ),
        1
      );
      mouthCavityRef.current.visible = v.isActive && v.jawOpen > 0.05;
    }

    // Articulated arms & elbows
    if (rightShoulderRef.current && rightElbowRef.current) {
      rightShoulderRef.current.rotation.x = THREE.MathUtils.damp(
        rightShoulderRef.current.rotation.x,
        pose.rShoulderX,
        6,
        dt
      );
      rightShoulderRef.current.rotation.z = THREE.MathUtils.damp(
        rightShoulderRef.current.rotation.z,
        pose.rShoulderZ,
        6,
        dt
      );
      rightElbowRef.current.rotation.x = THREE.MathUtils.damp(
        rightElbowRef.current.rotation.x,
        pose.rElbowX,
        6.5,
        dt
      );
      rightElbowRef.current.rotation.y = THREE.MathUtils.damp(
        rightElbowRef.current.rotation.y,
        pose.rForearmY,
        6.5,
        dt
      );
    }

    if (leftShoulderRef.current && leftElbowRef.current) {
      leftShoulderRef.current.rotation.x = THREE.MathUtils.damp(
        leftShoulderRef.current.rotation.x,
        pose.lShoulderX,
        6,
        dt
      );
      leftShoulderRef.current.rotation.z = THREE.MathUtils.damp(
        leftShoulderRef.current.rotation.z,
        pose.lShoulderZ,
        6,
        dt
      );
      leftElbowRef.current.rotation.x = THREE.MathUtils.damp(
        leftElbowRef.current.rotation.x,
        pose.lElbowX,
        6.5,
        dt
      );
      leftElbowRef.current.rotation.y = THREE.MathUtils.damp(
        leftElbowRef.current.rotation.y,
        pose.lForearmY,
        6.5,
        dt
      );
    }

    // Subtle collar core pulse
    if (collarCoreMatRef.current) {
      collarCoreMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        collarCoreMatRef.current.emissiveIntensity,
        pose.coreIntensity,
        6,
        dt
      );
    }
  });

  return (
    <group ref={rootRef} position={[0, 0, 0]}>
      {/* ===================================================
          LOWER BODY (TAILORED NAVY TROUSERS & SHOES)
      =================================================== */}
      <group position={[0, 0, 0]}>
        <mesh position={[-0.078, 0.44, 0]} material={assets.navyMat} castShadow>
          <cylinderGeometry args={[0.068, 0.052, 0.84, 18]} />
        </mesh>
        <mesh position={[0.078, 0.44, 0]} material={assets.navyMat} castShadow>
          <cylinderGeometry args={[0.068, 0.052, 0.84, 18]} />
        </mesh>
        {/* Subtle knee tech highlights */}
        <mesh position={[-0.078, 0.46, 0.055]} material={assets.cyanAccentMat}>
          <sphereGeometry args={[0.011, 12, 12]} />
        </mesh>
        <mesh position={[0.078, 0.46, 0.055]} material={assets.cyanAccentMat}>
          <sphereGeometry args={[0.011, 12, 12]} />
        </mesh>
        {/* Sneakers */}
        <mesh position={[-0.078, 0.035, 0.03]} material={assets.coatMat}>
          <boxGeometry args={[0.09, 0.065, 0.16]} />
        </mesh>
        <mesh position={[0.078, 0.035, 0.03]} material={assets.coatMat}>
          <boxGeometry args={[0.09, 0.065, 0.16]} />
        </mesh>
      </group>

      {/* ===================================================
          UPPER BODY TORSO (WHITE LAB COAT + NAVY INNER)
      =================================================== */}
      <group ref={torsoRef} position={[0, 0.92, 0]}>
        <group ref={chestBreathRef}>
          {/* Tailored White Coat Shell */}
          <mesh geometry={assets.coatTorsoGeo} material={assets.coatMat} castShadow receiveShadow />

          {/* Fitted Navy Inner Blouse + Trousers Visible Inside Open Coat */}
          <mesh position={[0, 0.13, 0.004]} scale={[0.98, 1.0, 0.65]} material={assets.navyMat}>
            <cylinderGeometry args={[0.104, 0.122, 0.68, 24]} />
          </mesh>
          <mesh position={[0, 0.095, 0.004]} scale={[1.14, 1, 0.72]} material={assets.darkFrameMat}>
            <cylinderGeometry args={[0.105, 0.108, 0.032, 24]} />
          </mesh>
          {/* Metallic Belt Buckle */}
          <mesh position={[0, 0.095, 0.08]} material={assets.darkFrameMat}>
            <boxGeometry args={[0.036, 0.028, 0.012]} />
          </mesh>

          {/* Crisp White Coat Collar Lapels */}
          <mesh position={[-0.068, 0.34, 0.086]} rotation={[0.08, 0.28, -0.22]} material={assets.coatMat}>
            <boxGeometry args={[0.044, 0.26, 0.014]} />
          </mesh>
          <mesh position={[0.068, 0.34, 0.086]} rotation={[0.08, -0.28, 0.22]} material={assets.coatMat}>
            <boxGeometry args={[0.044, 0.26, 0.014]} />
          </mesh>

          {/* MIKA AI Left Chest Badge */}
          <mesh position={[0.096, 0.37, 0.092]} rotation={[0, -0.22, 0]} material={assets.navyMat}>
            <boxGeometry args={[0.052, 0.018, 0.008]} />
          </mesh>
          <mesh position={[0.096, 0.379, 0.094]} rotation={[0, -0.22, 0]} material={assets.cyanAccentMat}>
            <boxGeometry args={[0.052, 0.003, 0.008]} />
          </mesh>

          {/* Futuristic Glowing Cyan Neck/Collar Core (Clearly visible above shirt collar) */}
          <group position={[0, 0.455, 0.084]}>
            <mesh rotation={[Math.PI / 2 - 0.15, 0, 0]} material={assets.darkFrameMat}>
              <torusGeometry args={[0.023, 0.0055, 12, 24]} />
            </mesh>
            <mesh position={[0, 0, 0.006]}>
              <sphereGeometry args={[0.017, 16, 16]} />
              <meshStandardMaterial
                ref={collarCoreMatRef}
                color="#67e8f9"
                emissive="#22d3ee"
                emissiveIntensity={1.55}
                roughness={0.18}
              />
            </mesh>
          </group>
        </group>

        {/* =================================================
            NECK & SCULPTED FEMALE HEAD
        ================================================= */}
        <mesh position={[0, 0.54, 0.005]} material={assets.skinMat}>
          <cylinderGeometry args={[0.034, 0.041, 0.12, 20]} />
        </mesh>

        {/* Sleek High-Tech Navy Collar Band */}
        <mesh position={[0, 0.498, 0.005]} material={assets.navyMat}>
          <cylinderGeometry args={[0.041, 0.046, 0.036, 22]} />
        </mesh>

        <group ref={headRef} position={[0, 0.675, 0.012]}>
          {/* Face & Cranial Mesh */}
          <mesh geometry={assets.headGeo} material={assets.skinMat} castShadow />

          {/* Subtle Nose Bridge & Tip */}
          <mesh position={[0, -0.008, 0.088]} rotation={[-0.22, 0, 0]} material={assets.skinMat}>
            <coneGeometry args={[0.011, 0.034, 12]} />
          </mesh>

          {/* Ears */}
          <mesh position={[-0.084, 0.002, -0.004]} scale={[0.5, 1, 0.7]} material={assets.skinMat}>
            <sphereGeometry args={[0.018, 12, 12]} />
          </mesh>
          <mesh position={[0.084, 0.002, -0.004]} scale={[0.5, 1, 0.7]} material={assets.skinMat}>
            <sphereGeometry args={[0.018, 12, 12]} />
          </mesh>

          {/* Eyes (Left & Right) */}
          {[-0.031, 0.031].map((eyeX, idx) => (
            <group
              key={eyeX}
              ref={idx === 0 ? leftEyeGroupRef : rightEyeGroupRef}
              position={[eyeX, 0.014, 0.075]}
            >
              {/* Sclera */}
              <mesh scale={[1.15, 0.85, 0.7]} material={assets.scleraMat}>
                <sphereGeometry args={[0.0145, 16, 16]} />
              </mesh>
              {/* Iris */}
              <mesh position={[0, 0, 0.008]} scale={[1, 1, 0.45]} material={assets.irisMat}>
                <sphereGeometry args={[0.0082, 16, 16]} />
              </mesh>
              {/* Pupil */}
              <mesh position={[0, 0, 0.0105]}>
                <sphereGeometry args={[0.0042, 12, 12]} />
                <meshBasicMaterial color="#090706" />
              </mesh>
              {/* Catchlight */}
              <mesh position={[0.0032, 0.0032, 0.0118]}>
                <sphereGeometry args={[0.0018, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
              {/* Upper Eyelid (blink animated) */}
              <mesh
                ref={idx === 0 ? leftUpperLidRef : rightUpperLidRef}
                position={[0, 0.009, 0.006]}
                scale={[1.25, 0.14, 0.85]}
                material={assets.skinMat}
              >
                <sphereGeometry args={[0.0155, 14, 14]} />
              </mesh>
            </group>
          ))}

          {/* Eyebrows */}
          <mesh
            ref={leftBrowRef}
            position={[-0.032, 0.036, 0.083]}
            rotation={[0, -0.18, 0.08]}
            material={assets.hairMat}
          >
            <boxGeometry args={[0.028, 0.0045, 0.006]} />
          </mesh>
          <mesh
            ref={rightBrowRef}
            position={[0.032, 0.036, 0.083]}
            rotation={[0, 0.18, -0.08]}
            material={assets.hairMat}
          >
            <boxGeometry args={[0.028, 0.0045, 0.006]} />
          </mesh>

          {/* Wire-Rim Glasses (Reference Image 1 Signature Look) */}
          <group position={[0, 0.013, 0.092]}>
            <mesh position={[-0.032, 0, 0]} material={assets.darkFrameMat}>
              <torusGeometry args={[0.021, 0.0022, 10, 28]} />
            </mesh>
            <mesh position={[0.032, 0, 0]} material={assets.darkFrameMat}>
              <torusGeometry args={[0.021, 0.0022, 10, 28]} />
            </mesh>
            <mesh position={[-0.032, 0, 0.001]} material={assets.lensMat}>
              <circleGeometry args={[0.0195, 24]} />
            </mesh>
            <mesh position={[0.032, 0, 0.001]} material={assets.lensMat}>
              <circleGeometry args={[0.0195, 24]} />
            </mesh>
            {/* Bridge */}
            <mesh position={[0, 0.003, 0]} rotation={[0, 0, Math.PI / 2]} material={assets.darkFrameMat}>
              <cylinderGeometry args={[0.0018, 0.0018, 0.022, 8]} />
            </mesh>
            {/* Side temples */}
            <mesh position={[-0.056, 0.002, -0.044]} rotation={[Math.PI / 2, 0, 0.14]} material={assets.darkFrameMat}>
              <cylinderGeometry args={[0.0016, 0.0016, 0.09, 8]} />
            </mesh>
            <mesh position={[0.056, 0.002, -0.044]} rotation={[Math.PI / 2, 0, -0.14]} material={assets.darkFrameMat}>
              <cylinderGeometry args={[0.0016, 0.0016, 0.09, 8]} />
            </mesh>
          </group>

          {/* Articulated Lips & Speech-Synchronized Jaw */}
          <mesh
            ref={upperLipRef}
            position={[0, -0.049, 0.081]}
            scale={[1, 0.42, 0.55]}
            material={assets.lipMat}
          >
            <sphereGeometry args={[0.019, 16, 12]} />
          </mesh>

          <mesh
            ref={mouthCavityRef}
            position={[0, -0.055, 0.077]}
            visible={false}
          >
            <sphereGeometry args={[0.015, 14, 10]} />
            <meshBasicMaterial color="#3c1419" />
          </mesh>

          <group ref={jawRef}>
            <mesh
              ref={lowerLipRef}
              position={[0, -0.056, 0.08]}
              scale={[1, 0.45, 0.55]}
              material={assets.lipMat}
            >
              <sphereGeometry args={[0.018, 16, 12]} />
            </mesh>
          </group>

          {/* Hair Crown, Side-Swept Framing Bangs & High Bun (No eye overlap!) */}
          <group>
            {/* Back & crown hair cap */}
            <mesh position={[0, 0.028, -0.02]} scale={[0.98, 1.05, 1.06]} material={assets.hairMat}>
              <sphereGeometry args={[0.094, 24, 24]} />
            </mesh>
            {/* Left framing bang (swept cleanly above left brow) */}
            <mesh position={[-0.044, 0.074, 0.05]} rotation={[0.35, -0.35, 0.52]} scale={[1.25, 0.55, 0.75]} material={assets.hairMat}>
              <sphereGeometry args={[0.044, 18, 16]} />
            </mesh>
            {/* Right framing bang (swept cleanly above right brow) */}
            <mesh position={[0.044, 0.074, 0.05]} rotation={[0.35, 0.35, -0.52]} scale={[1.25, 0.55, 0.75]} material={assets.hairMat}>
              <sphereGeometry args={[0.044, 18, 16]} />
            </mesh>
            {/* High Chignon Bun */}
            <mesh position={[0, 0.135, -0.036]} scale={[1.05, 0.85, 1.0]} material={assets.hairMat} castShadow>
              <sphereGeometry args={[0.046, 20, 20]} />
            </mesh>
            <mesh position={[0, 0.112, -0.028]} rotation={[Math.PI / 2 - 0.35, 0, 0]} material={assets.navyMat}>
              <torusGeometry args={[0.036, 0.0055, 10, 22]} />
            </mesh>
          </group>
        </group>

        {/* =================================================
            RIGHT ARM & HAND (GESTURE / POINTING / WAVE)
        ================================================= */}
        <group ref={rightShoulderRef} position={[-0.152, 0.425, 0]}>
          {/* Seamless Deltoid Shoulder Joint */}
          <mesh position={[0.006, 0.002, 0]} scale={[1.05, 1.0, 0.92]} material={assets.coatMat} castShadow>
            <sphereGeometry args={[0.047, 18, 16]} />
          </mesh>
          {/* White 3/4 sleeve upper arm */}
          <mesh position={[0, -0.115, 0]} material={assets.coatMat} castShadow>
            <cylinderGeometry args={[0.044, 0.037, 0.23, 16]} />
          </mesh>
          {/* Sleeve cuff trim */}
          <mesh position={[0, -0.225, 0]} material={assets.navyMat}>
            <cylinderGeometry args={[0.039, 0.039, 0.016, 16]} />
          </mesh>

          <group ref={rightElbowRef} position={[0, -0.235, 0]}>
            {/* Sleek forearm with subtle cyan tech accent */}
            <mesh position={[0, -0.1, 0]} material={assets.skinMat} castShadow>
              <cylinderGeometry args={[0.031, 0.024, 0.2, 16]} />
            </mesh>
            <mesh position={[0, -0.07, 0]} material={assets.darkFrameMat}>
              <cylinderGeometry args={[0.033, 0.031, 0.045, 16]} />
            </mesh>
            <mesh position={[0, -0.07, 0.028]} material={assets.cyanAccentMat}>
              <boxGeometry args={[0.014, 0.024, 0.008]} />
            </mesh>

            {/* Articulated Sculpted Hand Silhouette (Palm + Thumb + Tapered Fingers) */}
            <group position={[0, -0.215, 0]}>
              <mesh scale={[0.92, 1.18, 0.56]} material={assets.skinMat}>
                <sphereGeometry args={[0.024, 16, 14]} />
              </mesh>
              <mesh position={[0.022, 0.004, 0.01]} rotation={[0.2, 0, -0.55]} material={assets.skinMat}>
                <capsuleGeometry args={[0.007, 0.022, 6, 10]} />
              </mesh>
              {[-0.013, -0.004, 0.005, 0.013].map((fx, fi) => (
                <mesh
                  key={fi}
                  position={[fx, -0.036, 0.003]}
                  scale={[1, fi === 1 || fi === 2 ? 1.05 : 0.9, 1]}
                  material={assets.skinMat}
                >
                  <capsuleGeometry args={[0.005, 0.026, 6, 10]} />
                </mesh>
              ))}
            </group>
          </group>
        </group>

        {/* =================================================
            LEFT ARM & HAND
        ================================================= */}
        <group ref={leftShoulderRef} position={[0.152, 0.425, 0]}>
          {/* Seamless Deltoid Shoulder Joint */}
          <mesh position={[-0.006, 0.002, 0]} scale={[1.05, 1.0, 0.92]} material={assets.coatMat} castShadow>
            <sphereGeometry args={[0.047, 18, 16]} />
          </mesh>
          <mesh position={[0, -0.115, 0]} material={assets.coatMat} castShadow>
            <cylinderGeometry args={[0.044, 0.037, 0.23, 16]} />
          </mesh>
          <mesh position={[0, -0.225, 0]} material={assets.navyMat}>
            <cylinderGeometry args={[0.039, 0.039, 0.016, 16]} />
          </mesh>

          <group ref={leftElbowRef} position={[0, -0.235, 0]}>
            <mesh position={[0, -0.1, 0]} material={assets.skinMat} castShadow>
              <cylinderGeometry args={[0.031, 0.024, 0.2, 16]} />
            </mesh>
            <mesh position={[0, -0.07, 0]} material={assets.darkFrameMat}>
              <cylinderGeometry args={[0.033, 0.031, 0.045, 16]} />
            </mesh>
            <mesh position={[0, -0.07, 0.028]} material={assets.cyanAccentMat}>
              <boxGeometry args={[0.014, 0.024, 0.008]} />
            </mesh>

            {/* Articulated Sculpted Hand Silhouette (Palm + Thumb + Tapered Fingers) */}
            <group position={[0, -0.215, 0]}>
              <mesh scale={[0.92, 1.18, 0.56]} material={assets.skinMat}>
                <sphereGeometry args={[0.024, 16, 14]} />
              </mesh>
              <mesh position={[-0.022, 0.004, 0.01]} rotation={[0.2, 0, 0.55]} material={assets.skinMat}>
                <capsuleGeometry args={[0.007, 0.022, 6, 10]} />
              </mesh>
              {[-0.013, -0.005, 0.004, 0.013].map((fx, fi) => (
                <mesh
                  key={fi}
                  position={[fx, -0.036, 0.003]}
                  scale={[1, fi === 1 || fi === 2 ? 1.05 : 0.9, 1]}
                  material={assets.skinMat}
                >
                  <capsuleGeometry args={[0.005, 0.026, 6, 10]} />
                </mesh>
              ))}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
