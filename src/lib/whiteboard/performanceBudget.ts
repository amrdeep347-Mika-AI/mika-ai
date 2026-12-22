import type { TimelinePerfSummary } from "./timelineController";

/**
 * Wave 5.4 — Whiteboard & Interactive Classroom Performance Budget Controller.
 *
 * Reuses Wave 3 `LessonTimelineController.getPerfSummary()` telemetry plus
 * `prefers-reduced-motion` accessibility preference and device hardware hints
 * to select smoothly among 3 rendering tiers with hysteresis (preventing flicker):
 *   - `full_60fps`: smooth progressive stroke animations + live simulation physics.
 *   - `balanced_30fps`: stepped keyframe drawing + throttled redraws on weaker laptops/mobile.
 *   - `reduced_motion_static`: crisp static interactive panels with zero motion sickness
 *     and zero CPU spikes (ALWAYS honored when `prefersReducedMotion === true`).
 */

export type DevicePerformanceTier =
  | "full_60fps"
  | "balanced_30fps"
  | "reduced_motion_static";

export interface PerformanceBudgetInput {
  prefersReducedMotion?: boolean;
  perfSummary?: TimelinePerfSummary | null;
  avgFps?: number | null;
  p95FrameMs?: number | null;
  droppedFrames?: number | null;
  sampleCount?: number | null;
  hardwareConcurrency?: number | null;
  deviceMemoryGb?: number | null;
  previousTier?: DevicePerformanceTier | null;
}

export interface AnimationPolicySpec {
  tier: DevicePerformanceTier;
  targetFps: 60 | 30 | 0;
  drawIntervalMs: 16 | 33 | 0;
  progressiveStrokeDraw: boolean;
  enableTransitions: boolean;
  steppedKeyframes: boolean;
  staticInteractivePanels: boolean;
  maxParticles: number;
  degradationReason: string | null;
}

/**
 * Deterministically resolves the optimal performance & accessibility rendering
 * tier from `LessonTimelineController` telemetry, `prefers-reduced-motion`, and
 * device capability hints.
 */
export function resolvePerformanceBudget(
  input: PerformanceBudgetInput = {}
): AnimationPolicySpec {
  // 1. Accessibility invariant: `prefers-reduced-motion: reduce` ALWAYS wins
  if (input.prefersReducedMotion === true) {
    return {
      tier: "reduced_motion_static",
      targetFps: 0,
      drawIntervalMs: 0,
      progressiveStrokeDraw: false,
      enableTransitions: false,
      steppedKeyframes: false,
      staticInteractivePanels: true,
      maxParticles: 0,
      degradationReason:
        "Honored user prefers-reduced-motion accessibility preference with static interactive panels.",
    };
  }

  const sampleCount =
    input.perfSummary?.sampleCount ??
    (typeof input.sampleCount === "number" ? input.sampleCount : 0);
  const avgFps =
    input.perfSummary && input.perfSummary.sampleCount > 0
      ? input.perfSummary.avgFps
      : typeof input.avgFps === "number"
        ? input.avgFps
        : null;
  const p95FrameMs =
    input.perfSummary && input.perfSummary.sampleCount > 0
      ? input.perfSummary.p95FrameMs
      : typeof input.p95FrameMs === "number"
        ? input.p95FrameMs
        : null;
  const droppedFrames =
    input.perfSummary && input.perfSummary.sampleCount > 0
      ? input.perfSummary.droppedFrames
      : typeof input.droppedFrames === "number"
        ? input.droppedFrames
        : 0;

  const hasReliableTelemetry =
    sampleCount >= 12 || (sampleCount === 0 && avgFps !== null && avgFps > 0);

  // 2. Severe sustained frame-rate collapse (< 18 FPS) -> graceful static interactive fallback
  if (
    hasReliableTelemetry &&
    avgFps !== null &&
    avgFps > 0 &&
    avgFps < 18
  ) {
    return {
      tier: "reduced_motion_static",
      targetFps: 0,
      drawIntervalMs: 0,
      progressiveStrokeDraw: false,
      enableTransitions: false,
      steppedKeyframes: false,
      staticInteractivePanels: true,
      maxParticles: 0,
      degradationReason: `Measured low frame rate (${avgFps} FPS); switched to static interactive panels to keep controls crisp and responsive.`,
    };
  }

  // 3. Low-power hardware hints (<= 2 CPU cores or <= 4 GB RAM)
  const isLowPowerHardware =
    (typeof input.hardwareConcurrency === "number" &&
      input.hardwareConcurrency > 0 &&
      input.hardwareConcurrency <= 2) ||
    (typeof input.deviceMemoryGb === "number" &&
      input.deviceMemoryGb > 0 &&
      input.deviceMemoryGb <= 4);

  // 4. Moderate frame-rate pressure or hysteresis retention from balanced_30fps
  const telemetryUnderPressure =
    hasReliableTelemetry &&
    ((avgFps !== null && avgFps > 0 && avgFps < 42) ||
      (p95FrameMs !== null && p95FrameMs > 30) ||
      droppedFrames >= 6);

  const shouldStayBalancedByHysteresis =
    input.previousTier === "balanced_30fps" &&
    hasReliableTelemetry &&
    ((avgFps !== null && avgFps < 52) ||
      (p95FrameMs !== null && p95FrameMs > 20));

  if (isLowPowerHardware || telemetryUnderPressure || shouldStayBalancedByHysteresis) {
    return {
      tier: "balanced_30fps",
      targetFps: 30,
      drawIntervalMs: 33,
      progressiveStrokeDraw: true,
      enableTransitions: true,
      steppedKeyframes: true,
      staticInteractivePanels: false,
      maxParticles: 8,
      degradationReason: isLowPowerHardware
        ? "Constrained device hardware detected; enabled balanced 30 FPS stepped-keyframe rendering."
        : `Frame-time pressure detected (avg ${avgFps ?? "?"} FPS, p95 ${p95FrameMs ?? "?"} ms); enabled balanced 30 FPS rendering.`,
    };
  }

  // 5. Full smooth 60 FPS desktop/modern-device rendering
  return {
    tier: "full_60fps",
    targetFps: 60,
    drawIntervalMs: 16,
    progressiveStrokeDraw: true,
    enableTransitions: true,
    steppedKeyframes: false,
    staticInteractivePanels: false,
    maxParticles: 24,
    degradationReason: null,
  };
}

/**
 * SSR-safe reader for browser reduced-motion preference and hardware hints.
 */
export function readBrowserHardwareProfile(): {
  prefersReducedMotion: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
} {
  if (typeof window === "undefined") {
    return {
      prefersReducedMotion: false,
      hardwareConcurrency: null,
      deviceMemoryGb: null,
    };
  }

  let prefersReducedMotion = false;
  try {
    if (typeof window.matchMedia === "function") {
      prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }
  } catch {
    prefersReducedMotion = false;
  }

  const nav =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { deviceMemory?: number })
      : null;

  return {
    prefersReducedMotion,
    hardwareConcurrency:
      typeof nav?.hardwareConcurrency === "number"
        ? nav.hardwareConcurrency
        : null,
    deviceMemoryGb:
      typeof nav?.deviceMemory === "number" ? nav.deviceMemory : null,
  };
}
