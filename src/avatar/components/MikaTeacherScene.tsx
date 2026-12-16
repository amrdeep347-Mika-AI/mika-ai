"use client";

import {
  Component,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { LessonTimelineController } from "@/lib/whiteboard/timelineController";

import MikaTeacherModel from "./MikaTeacherModel";
import ExternalAvatarRig from "./ExternalAvatarRig";
import MikaAvatarFallback from "./MikaAvatarFallback";
import type {
  MikaTeacherBehavior,
  MikaVisemeFrame,
} from "../types/teacher";
import { SILENT_VISEME_FRAME } from "../types/teacher";
import type { SpeechLipSyncDriver } from "../engine/visemeSync";

export interface MikaTeacherSceneProps {
  behavior: MikaTeacherBehavior;
  lipSyncDriver?: SpeechLipSyncDriver | null;
  viseme?: MikaVisemeFrame;
  isSpeaking?: boolean;
  isPaused?: boolean;
  autoWalk?: boolean;
  modelUrl?: string;
  animationsUrl?: string;
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StudioEnvironmentRig({
  isPaused,
  onPerfSample,
}: {
  isPaused: boolean;
  onPerfSample: (fps: number) => void;
}) {
  const { gl } = useThree();
  const [envTexture, setEnvTexture] = useState<THREE.Texture | null>(null);
  const ctrlRef = useRef<LessonTimelineController | null>(null);
  const lastReportRef = useRef(0);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const rt = pmrem.fromScene(env, 0.04);
    const timer = window.setTimeout(() => {
      setEnvTexture(rt.texture);
    }, 0);

    return () => {
      window.clearTimeout(timer);
      rt.dispose();
      env.dispose();
      pmrem.dispose();
    };
  }, [gl]);

  useFrame(() => {
    if (!ctrlRef.current) {
      ctrlRef.current = new LessonTimelineController("3d-teacher");
    }
    const ctrl = ctrlRef.current;
    ctrl.setPaused(isPaused);
    const now = performance.now();
    ctrl.tick(now, 1);
    if (now - lastReportRef.current >= 900) {
      lastReportRef.current = now;
      onPerfSample(ctrl.getPerfSummary().avgFps);
    }
  });

  if (!envTexture) return null;
  return <primitive object={envTexture} attach="environment" />;
}

function StageDriver({
  behavior,
  lipSyncDriver,
  externalViseme,
  isSpeaking,
  isPaused,
  autoWalk,
  modelUrl,
  animationsUrl,
  onExternalModelLoaded,
  onExternalModelFailed,
  useExternalModel,
}: {
  behavior: MikaTeacherBehavior;
  lipSyncDriver?: SpeechLipSyncDriver | null;
  externalViseme?: MikaVisemeFrame;
  isSpeaking: boolean;
  isPaused: boolean;
  autoWalk: boolean;
  modelUrl?: string;
  animationsUrl?: string;
  useExternalModel: boolean;
  onExternalModelLoaded: () => void;
  onExternalModelFailed: () => void;
}) {
  const stageGroupRef = useRef<THREE.Group>(null);
  const visemeRef = useRef<MikaVisemeFrame>(SILENT_VISEME_FRAME);
  const walkProgressRef = useRef(autoWalk ? 0 : 1);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Subtle centered settle-in entrance (never clipped off the left portrait edge)
    if (stageGroupRef.current && walkProgressRef.current < 1) {
      walkProgressRef.current = Math.min(1, walkProgressRef.current + dt * 2.2);
      const eased = 1 - Math.pow(1 - walkProgressRef.current, 3);
      stageGroupRef.current.position.x = -0.07 * (1 - eased);
      stageGroupRef.current.position.z = -0.14 * (1 - eased);
    }

    // Update live speech-synced viseme frame strictly from real audio playback
    if (!isSpeaking || isPaused) {
      visemeRef.current = SILENT_VISEME_FRAME;
    } else if (lipSyncDriver && lipSyncDriver.isActive()) {
      visemeRef.current = lipSyncDriver.sample(performance.now());
    } else if (externalViseme && externalViseme.isActive) {
      visemeRef.current = externalViseme;
    } else {
      visemeRef.current = SILENT_VISEME_FRAME;
    }
  });

  return (
    <group ref={stageGroupRef} position={[autoWalk ? -0.07 : 0, 0, autoWalk ? -0.14 : 0]}>
      {useExternalModel && modelUrl ? (
        <ExternalAvatarRig
          modelUrl={modelUrl}
          animationsUrl={animationsUrl}
          behavior={behavior}
          visemeRef={visemeRef}
          isSpeaking={isSpeaking && !isPaused}
          isPaused={isPaused}
          onLoaded={onExternalModelLoaded}
          onErrorFallback={onExternalModelFailed}
        />
      ) : (
        <MikaTeacherModel
          behavior={behavior}
          visemeRef={visemeRef}
          isSpeaking={isSpeaking}
          isPaused={isPaused}
        />
      )}
    </group>
  );
}

export default function MikaTeacherScene({
  behavior,
  lipSyncDriver,
  viseme,
  isSpeaking = false,
  isPaused = false,
  autoWalk = true,
  modelUrl = "/avatars/mika-teacher.glb",
  animationsUrl,
}: MikaTeacherSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [externalFailed, setExternalFailed] = useState(false);
  const [externalLoaded, setExternalLoaded] = useState(false);

  const handlePerfSample = useCallback((fps: number) => {
    if (containerRef.current) {
      containerRef.current.dataset.avatarFps = String(fps);
    }
  }, []);

  const handleModelLoaded = useCallback(() => {
    setExternalLoaded(true);
  }, []);

  const handleModelFailed = useCallback(() => {
    setExternalFailed(true);
    setExternalLoaded(true);
  }, []);

  // Pause WebGL render loop automatically when scrolled offscreen or tab hidden (8 GB laptop battery/GPU friendly)
  useEffect(() => {
    const el = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          setInView(entries.some((e) => e.isIntersecting));
        },
        { threshold: 0.05 }
      );
      observer.observe(el);
    }

    const onVisibility = () => {
      setTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (contextLost) {
    return (
      <MikaAvatarFallback
        behavior={behavior}
        viseme={viseme}
        isSpeaking={isSpeaking}
        reason="webgl-unavailable"
      />
    );
  }

  const renderActive = inView && tabVisible;

  return (
    <div
      ref={containerRef}
      data-avatar-mode="3d-glb"
      data-avatar-ready={modelUrl ? String(externalLoaded && !externalFailed) : "procedural"}
      data-avatar-state={behavior.state}
      data-avatar-look={behavior.lookTarget}
      data-speaking={String(isSpeaking && !isPaused)}
      className="relative h-full w-full overflow-hidden rounded-3xl bg-[#07111f] select-none"
    >
      {/* Studio academy backdrop gives grounded spatial depth behind 3D WebGL teacher */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/avatars/mika-futuristic-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-75 blur-[1.5px]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/25" />

      <SceneErrorBoundary
        fallback={
          <MikaAvatarFallback
            behavior={behavior}
            viseme={viseme}
            isSpeaking={isSpeaking}
            reason="webgl-unavailable"
          />
        }
      >
        <Canvas
          dpr={[1, 1.5]}
          frameloop={renderActive ? "always" : "never"}
          shadows="soft"
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 0.92,
          }}
          camera={{
            position: [0, 1.18, 2.52],
            fov: 31,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            canvas.addEventListener("webglcontextlost", handleLost, {
              once: true,
            });
          }}
          style={{ width: "100%", height: "100%", position: "relative", zIndex: 10 }}
        >
          <StudioEnvironmentRig
            isPaused={isPaused}
            onPerfSample={handlePerfSample}
          />
          {/* Cinematic warm-key + cyan-rim three-point studio lighting */}
          <hemisphereLight args={["#e0f2fe", "#0f172a", 0.5]} />
          <directionalLight
            position={[1.8, 2.8, 2.4]}
            intensity={1.38}
            color="#fff1e6"
            castShadow
            shadow-bias={-0.0005}
            shadow-normalBias={0.04}
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
          />
          <directionalLight
            position={[-2.1, 2.1, -1.5]}
            intensity={1.2}
            color="#38bdf8"
          />
          <pointLight
            position={[0.25, 1.42, 1.45]}
            intensity={0.38}
            color="#fde68a"
            distance={3.5}
          />

          <StageDriver
            behavior={behavior}
            lipSyncDriver={lipSyncDriver}
            externalViseme={viseme}
            isSpeaking={isSpeaking}
            isPaused={isPaused}
            autoWalk={autoWalk}
            modelUrl={modelUrl}
            animationsUrl={animationsUrl}
            useExternalModel={Boolean(modelUrl && !externalFailed)}
            onExternalModelLoaded={handleModelLoaded}
            onExternalModelFailed={handleModelFailed}
          />

          {/* Soft studio floor contact shadow & holographic podium disc */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
            <circleGeometry args={[0.92, 40]} />
            <meshStandardMaterial color="#0b1f3a" roughness={0.55} metalness={0.3} transparent opacity={0.48} />
          </mesh>

          <OrbitControls
            enablePan={false}
            enableZoom={false}
            target={[0, 1.12, 0]}
            minAzimuthAngle={-0.38}
            maxAzimuthAngle={0.38}
            minPolarAngle={Math.PI / 2.35}
            maxPolarAngle={Math.PI / 1.95}
          />
        </Canvas>
      </SceneErrorBoundary>

      {/* Zero blank flash while rigged GLB asset finishes streaming */}
      {modelUrl && !externalLoaded && !externalFailed && (
        <div className="pointer-events-none absolute inset-0 transition-opacity duration-300">
          <MikaAvatarFallback
            behavior={behavior}
            viseme={viseme}
            isSpeaking={isSpeaking}
            reason="loading"
          />
        </div>
      )}

      {/* Non-intrusive live teacher state indicator */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-slate-950/75 px-3 py-1 text-[10px] font-semibold text-cyan-200 backdrop-blur-md">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSpeaking && !isPaused
                ? "animate-pulse bg-cyan-300"
                : behavior.state === "thinking"
                  ? "animate-pulse bg-indigo-300"
                  : behavior.state === "celebrating" ||
                      behavior.state === "lesson_complete"
                    ? "bg-emerald-400"
                    : "bg-cyan-400/70"
            }`}
          />
          <span>{behavior.statusLabel}</span>
        </div>
      </div>
    </div>
  );
}
