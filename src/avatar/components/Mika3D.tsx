"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

import {
  MikaMovementController,
  type MikaMovementState,
} from "../controllers/MikaMovementController";

interface Mika3DProps {
  position?: [number, number, number];

  /**
   * Position where Mika should stand while teaching.
   */
  teachingPosition?: [number, number, number];

  /**
   * Automatically walk Mika to the teaching position.
   */
  autoWalk?: boolean;

  /**
   * How long Mika takes to walk.
   */
  walkDuration?: number;
}

/* =========================================================
   MIKA CHARACTER
========================================================= */

function MikaCharacter({
  state,
}: {
  state: MikaMovementState;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const chestCoreRef = useRef<THREE.Mesh>(null);

  const isWalking =
    state === "entering" ||
    state === "walkingToBoard" ||
    state === "walkingFromBoard";

  const isTeaching = state === "atBoard";

  /*
   * These will later be connected to the real
   * lesson animation system.
   */
  const isThinking = false;
  const isPointing = false;
  const isCelebrating = false;

  /* =======================================================
     SUBTLE IDLE / TEACHING ANIMATION
  ======================================================= */

  useFrame((frameState) => {
    const time = frameState.clock.getElapsedTime();

    if (!groupRef.current) {
      return;
    }

    /*
     * Very subtle floating motion.
     * Mika should feel alive without looking like
     * he is constantly bouncing.
     */
    if (!isWalking) {
      groupRef.current.position.y =
        Math.sin(time * 1.5) * 0.025;
    } else {
      groupRef.current.position.y = 0;
    }

    /* =====================================================
       HEAD MOVEMENT
    ===================================================== */

    if (headRef.current) {
      if (isTeaching) {
        headRef.current.rotation.y =
          Math.sin(time * 0.8) * 0.06;

        headRef.current.rotation.z =
          Math.sin(time * 0.6) * 0.025;
      } else {
        headRef.current.rotation.y =
          Math.sin(time * 0.6) * 0.035;
      }
    }

    /* =====================================================
       ARM MOVEMENT
    ===================================================== */

    if (leftArmRef.current) {
      leftArmRef.current.rotation.z =
        isWalking
          ? Math.sin(time * 6) * 0.15
          : Math.sin(time * 1.2) * 0.015;
    }

    if (rightArmRef.current) {
      if (isPointing) {
        rightArmRef.current.rotation.z =
          -0.65;
      } else {
        rightArmRef.current.rotation.z =
          isWalking
            ? Math.sin(time * 6 + Math.PI) * 0.15
            : Math.sin(time * 1.2 + 1) * 0.015;
      }
    }

    /* =====================================================
       AI CHEST CORE
    ===================================================== */

    if (chestCoreRef.current) {
      const pulse =
        Math.sin(time * 3) * 0.15;

      chestCoreRef.current.scale.set(
        1 + pulse,
        1 + pulse,
        1 + pulse
      );
    }
  });

  const bodyY = isWalking ? 0.95 : 0.92;

  const headY = isThinking
    ? 1.85
    : isCelebrating
      ? 1.9
      : 1.82;

  return (
    <group
      ref={groupRef}
      scale={0.82}
    >
      {/* =================================================
          SHADOW / BASE
      ================================================= */}

      <mesh
        position={[0, 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry
          args={[0.48, 32]}
        />

        <meshStandardMaterial
          color="#0f172a"
          transparent
          opacity={0.28}
        />
      </mesh>

      {/* =================================================
          LEGS
      ================================================= */}

      <mesh
        position={[-0.16, 0.45, 0]}
        castShadow
      >
        <capsuleGeometry
          args={[0.13, 0.5, 6, 12]}
        />

        <meshStandardMaterial
          color="#26354d"
          roughness={0.6}
        />
      </mesh>

      <mesh
        position={[0.16, 0.45, 0]}
        castShadow
      >
        <capsuleGeometry
          args={[0.13, 0.5, 6, 12]}
        />

        <meshStandardMaterial
          color="#26354d"
          roughness={0.6}
        />
      </mesh>

      {/* =================================================
          SHOES
      ================================================= */}

      <mesh
        position={[-0.16, 0.16, 0.08]}
        castShadow
      >
        <sphereGeometry
          args={[0.16, 20, 14]}
        />

        <meshStandardMaterial
          color="#111827"
          roughness={0.4}
          metalness={0.15}
        />
      </mesh>

      <mesh
        position={[0.16, 0.16, 0.08]}
        castShadow
      >
        <sphereGeometry
          args={[0.16, 20, 14]}
        />

        <meshStandardMaterial
          color="#111827"
          roughness={0.4}
          metalness={0.15}
        />
      </mesh>

      {/* =================================================
          BODY
      ================================================= */}

      <mesh
        position={[0, bodyY, 0]}
        castShadow
      >
        <capsuleGeometry
          args={[0.42, 0.78, 10, 20]}
        />

        <meshStandardMaterial
          color="#eef2f7"
          roughness={0.5}
          metalness={0.08}
        />
      </mesh>

      {/* =================================================
          INNER JACKET / CHEST
      ================================================= */}

      <mesh
        position={[0, 1.05, 0.31]}
        castShadow
      >
        <boxGeometry
          args={[0.38, 0.48, 0.08]}
        />

        <meshStandardMaterial
          color="#dbeafe"
          roughness={0.45}
        />
      </mesh>

      {/* =================================================
          CHEST AI CORE
      ================================================= */}

      <mesh
        ref={chestCoreRef}
        position={[0, 1.08, 0.39]}
      >
        <sphereGeometry
          args={[0.095, 24, 24]}
        />

        <meshStandardMaterial
          color="#67e8f9"
          emissive="#22d3ee"
          emissiveIntensity={
            isTeaching ? 4 : 2.5
          }
          roughness={0.25}
          metalness={0.15}
        />
      </mesh>

      {/* =================================================
          LEFT ARM
      ================================================= */}

      <group
        ref={leftArmRef}
        position={[-0.48, 1.02, 0]}
      >
        <mesh
          position={[0, -0.18, 0]}
          rotation={[0, 0, 0]}
          castShadow
        >
          <capsuleGeometry
            args={[0.12, 0.48, 8, 12]}
          />

          <meshStandardMaterial
            color="#eef2f7"
            roughness={0.5}
          />
        </mesh>

        <mesh
          position={[0, -0.48, 0]}
          castShadow
        >
          <sphereGeometry
            args={[0.13, 18, 18]}
          />

          <meshStandardMaterial
            color="#f3c7a6"
            roughness={0.65}
          />
        </mesh>
      </group>

      {/* =================================================
          RIGHT ARM
      ================================================= */}

      <group
        ref={rightArmRef}
        position={[0.48, 1.02, 0]}
      >
        <mesh
          position={[0, -0.18, 0]}
          castShadow
        >
          <capsuleGeometry
            args={[0.12, 0.48, 8, 12]}
          />

          <meshStandardMaterial
            color="#eef2f7"
            roughness={0.5}
          />
        </mesh>

        <mesh
          position={[0, -0.48, 0]}
          castShadow
        >
          <sphereGeometry
            args={[0.13, 18, 18]}
          />

          <meshStandardMaterial
            color="#f3c7a6"
            roughness={0.65}
          />
        </mesh>
      </group>

      {/* =================================================
          NECK
      ================================================= */}

      <mesh
        position={[0, 1.53, 0]}
        castShadow
      >
        <cylinderGeometry
          args={[0.13, 0.15, 0.18, 20]}
        />

        <meshStandardMaterial
          color="#f3c7a6"
          roughness={0.65}
        />
      </mesh>

      {/* =================================================
          HEAD
      ================================================= */}

      <group
        ref={headRef}
        position={[0, headY, 0]}
      >
        <mesh castShadow>
          <sphereGeometry
            args={[0.36, 32, 24]}
          />

          <meshStandardMaterial
            color="#f3c7a6"
            roughness={0.62}
          />
        </mesh>

        {/* =================================================
            HAIR
        ================================================= */}

        <mesh
          position={[0, 0.18, -0.025]}
          castShadow
        >
          <sphereGeometry
            args={[0.375, 32, 18]}
          />

          <meshStandardMaterial
            color="#211915"
            roughness={0.75}
          />
        </mesh>

        {/* =================================================
            HAIR FRONT
        ================================================= */}

        <mesh
          position={[0, 0.13, 0.29]}
          rotation={[0.2, 0, 0]}
          castShadow
        >
          <sphereGeometry
            args={[0.22, 20, 12]}
          />

          <meshStandardMaterial
            color="#211915"
            roughness={0.75}
          />
        </mesh>

        {/* =================================================
            LEFT EYE
        ================================================= */}

        <mesh
          position={[-0.12, -0.03, 0.32]}
        >
          <sphereGeometry
            args={[0.045, 18, 18]}
          />

          <meshStandardMaterial
            color="#111827"
            roughness={0.25}
          />
        </mesh>

        {/* =================================================
            RIGHT EYE
        ================================================= */}

        <mesh
          position={[0.12, -0.03, 0.32]}
        >
          <sphereGeometry
            args={[0.045, 18, 18]}
          />

          <meshStandardMaterial
            color="#111827"
            roughness={0.25}
          />
        </mesh>

        {/* =================================================
            EYE GLOW / AI DETAIL
        ================================================= */}

        <mesh
          position={[-0.12, -0.03, 0.36]}
        >
          <sphereGeometry
            args={[0.012, 12, 12]}
          />

          <meshStandardMaterial
            color="#ffffff"
            emissive="#ffffff"
            emissiveIntensity={1}
          />
        </mesh>

        <mesh
          position={[0.12, -0.03, 0.36]}
        >
          <sphereGeometry
            args={[0.012, 12, 12]}
          />

          <meshStandardMaterial
            color="#ffffff"
            emissive="#ffffff"
            emissiveIntensity={1}
          />
        </mesh>

        {/* =================================================
            NOSE
        ================================================= */}

        <mesh
          position={[0, -0.09, 0.34]}
        >
          <sphereGeometry
            args={[0.055, 16, 12]}
          />

          <meshStandardMaterial
            color="#e6ad8d"
            roughness={0.7}
          />
        </mesh>

        {/* =================================================
            MOUTH
        ================================================= */}

        <mesh
          position={[0, -0.19, 0.325]}
          scale={[1, 0.35, 0.4]}
        >
          <sphereGeometry
            args={[0.07, 18, 12]}
          />

          <meshStandardMaterial
            color="#8f4d48"
            roughness={0.65}
          />
        </mesh>
      </group>

      {/* =================================================
          TEACHING POINTER
      ================================================= */}

      {isPointing && (
        <mesh
          position={[0.72, 1.02, 0]}
          rotation={[0, 0, -Math.PI / 2]}
        >
          <cylinderGeometry
            args={[0.025, 0.025, 0.8, 12]}
          />

          <meshStandardMaterial
            color="#67e8f9"
            emissive="#22d3ee"
            emissiveIntensity={3}
          />
        </mesh>
      )}

      {/* =================================================
          WALKING INDICATOR
      ================================================= */}

      {isWalking && (
        <mesh
          position={[0, 0.09, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry
            args={[0.45, 0.5, 40]}
          />

          <meshStandardMaterial
            color="#67e8f9"
            transparent
            opacity={0.4}
            emissive="#22d3ee"
            emissiveIntensity={2}
          />
        </mesh>
      )}
    </group>
  );
}

/* =========================================================
   MIKA 3D
========================================================= */

export default function Mika3D({
  position = [-1.5, 0, 0],
  teachingPosition = [0, 0, 0],
  autoWalk = true,
  walkDuration = 1800,
}: Mika3DProps) {
  const controllerRef =
    useRef<MikaMovementController | null>(null);

  const [mikaPosition, setMikaPosition] =
    useState<[number, number, number]>(
      position
    );

  const [movementState, setMovementState] =
    useState<MikaMovementState>("idle");

  const posX = position[0];
  const posY = position[1];
  const posZ = position[2];
  const teachX = teachingPosition[0];
  const teachY = teachingPosition[1];
  const teachZ = teachingPosition[2];

  /* =======================================================
     CREATE CONTROLLER
  ======================================================= */

  useEffect(() => {
    const controller =
      new MikaMovementController();

    controller.setPosition({
      x: posX,
      y: posY,
      z: posZ,
    });

    controllerRef.current = controller;

    const timer = window.setTimeout(() => {
      setMikaPosition([posX, posY, posZ]);
      setMovementState("idle");
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.stop();
      controllerRef.current = null;
    };
  }, [posX, posY, posZ]);

  /* =======================================================
     MIKA ENTERS CLASSROOM
  ======================================================= */

  useEffect(() => {
    if (!autoWalk) {
      return;
    }

    const controller =
      controllerRef.current;

    if (!controller) {
      return;
    }

    let cancelled = false;

    const walkIntoClassroom =
      async () => {
        if (cancelled) {
          return;
        }

        setMovementState("entering");

        await controller.moveToPosition(
          {
            x: teachX,
            y: teachY,
            z: teachZ,
          },
          {
            duration: walkDuration,
            easing: "easeInOut",
          }
        );

        if (cancelled) {
          return;
        }

        const finalPosition =
          controller.getPosition();

        setMikaPosition([
          finalPosition.x,
          finalPosition.y,
          finalPosition.z,
        ]);

        setMovementState("atBoard");
      };

    const timer =
      window.setTimeout(
        walkIntoClassroom,
        400
      );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    autoWalk,
    teachX,
    teachY,
    teachZ,
    walkDuration,
  ]);

  /* =======================================================
     UPDATE POSITION WHILE WALKING
  ======================================================= */

  useEffect(() => {
    if (
      movementState !== "entering" &&
      movementState !== "walkingToBoard" &&
      movementState !== "walkingFromBoard"
    ) {
      return;
    }

    const controller =
      controllerRef.current;

    if (!controller) {
      return;
    }

    let animationFrame = 0;

    const updatePosition = () => {
      const current =
        controller.getPosition();

      setMikaPosition([
        current.x,
        current.y,
        current.z,
      ]);

      const currentState =
        controller.getSnapshot().state;

      if (
        currentState === "entering" ||
        currentState === "walkingToBoard" ||
        currentState === "walkingFromBoard"
      ) {
        animationFrame =
          requestAnimationFrame(
            updatePosition
          );
      }
    };

    animationFrame =
      requestAnimationFrame(
        updatePosition
      );

    return () => {
      cancelAnimationFrame(
        animationFrame
      );
    };
  }, [movementState]);

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <Canvas
      camera={{
        position: [0, 1.45, 5],
        fov: 38,
      }}
      shadows
      style={{
        width: "100%",
        height: "100%",
      }}
    >
      {/* =================================================
          LIGHTING
      ================================================= */}

      <ambientLight intensity={1.2} />

      <directionalLight
        position={[3, 5, 4]}
        intensity={2}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />

      <pointLight
        position={[0, 1.5, 1]}
        intensity={0.7}
        distance={4}
      />

      {/* =================================================
          MIKA
      ================================================= */}

      <group position={mikaPosition}>
        <MikaCharacter
          state={movementState}
        />
      </group>

      {/* =================================================
          CLASSROOM FLOOR
      ================================================= */}

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
      >
        <planeGeometry
          args={[8, 8]}
        />

        <shadowMaterial opacity={0.2} />
      </mesh>

      {/* =================================================
          CAMERA CONTROLS
      ================================================= */}

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        target={[0, 1.15, 0]}
        minPolarAngle={
          Math.PI / 2.4
        }
        maxPolarAngle={
          Math.PI / 2.05
        }
      />
    </Canvas>
  );
}