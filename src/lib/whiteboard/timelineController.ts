export interface TimelinePerfSummary {
  sampleCount: number;
  avgFps: number;
  p95FrameMs: number;
  maxFrameMs: number;
  droppedFrames: number;
}

export interface TimelineTickState {
  elapsedLineMs: number;
  totalAnimationSec: number;
  dtSec: number;
  active: boolean;
}

/**
 * Pure monotonic timeline & performance telemetry controller for both
 * Mika's animated whiteboard and avatar rig. Freezes cleanly when paused,
 * offscreen, or when the browser tab loses visibility so resuming never jumps.
 */
export class LessonTimelineController {
  private syncKey = "";
  private elapsedLineMs = 0;
  private totalAnimationSec = 0;
  private paused = false;
  private visible = true;
  private inView = true;
  private lastNow = 0;

  // Fixed-size ring buffer to avoid per-frame GC allocations
  private readonly frameDeltas = new Float32Array(180);
  private frameWriteIdx = 0;
  private sampleCount = 0;
  private droppedFrames = 0;

  constructor(initialKey = "") {
    this.syncKey = initialKey;
  }

  public setSyncKey(nextKey: string): boolean {
    if (this.syncKey === nextKey) return false;
    this.syncKey = nextKey;
    this.elapsedLineMs = 0;
    this.lastNow = 0;
    return true;
  }

  public reset(): void {
    this.elapsedLineMs = 0;
    this.totalAnimationSec = 0;
    this.lastNow = 0;
    this.sampleCount = 0;
    this.frameWriteIdx = 0;
    this.droppedFrames = 0;
  }

  public resetLineClock(): void {
    this.elapsedLineMs = 0;
    this.lastNow = 0;
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.lastNow = 0;
  }

  public setTabVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.lastNow = 0;
  }

  public setInView(inView: boolean): void {
    if (this.inView === inView) return;
    this.inView = inView;
    this.lastNow = 0;
  }

  public isRunning(): boolean {
    return !this.paused && this.visible && this.inView;
  }

  public tick(nowMs: number, speedMultiplier = 1): TimelineTickState {
    if (!this.isRunning()) {
      this.lastNow = 0;
      return {
        elapsedLineMs: this.elapsedLineMs,
        totalAnimationSec: this.totalAnimationSec,
        dtSec: 0,
        active: false,
      };
    }

    if (this.lastNow <= 0) {
      this.lastNow = nowMs;
      return {
        elapsedLineMs: this.elapsedLineMs,
        totalAnimationSec: this.totalAnimationSec,
        dtSec: 0,
        active: true,
      };
    }

    const rawDeltaMs = Math.max(0, nowMs - this.lastNow);
    this.lastNow = nowMs;

    if (rawDeltaMs > 0.5 && rawDeltaMs < 250) {
      this.frameDeltas[this.frameWriteIdx] = rawDeltaMs;
      this.frameWriteIdx = (this.frameWriteIdx + 1) % this.frameDeltas.length;
      if (this.sampleCount < this.frameDeltas.length) {
        this.sampleCount += 1;
      }
      if (rawDeltaMs > 28) {
        this.droppedFrames += 1;
      }
    }

    // Clamp simulation step to 50ms so tab wakeups never warp animations
    const clampedMs = Math.min(50, rawDeltaMs);
    const dtSec = clampedMs * 0.001;
    this.elapsedLineMs += clampedMs;
    this.totalAnimationSec += dtSec * Math.max(0.25, speedMultiplier);

    return {
      elapsedLineMs: this.elapsedLineMs,
      totalAnimationSec: this.totalAnimationSec,
      dtSec,
      active: true,
    };
  }

  public getPerfSummary(): TimelinePerfSummary {
    if (this.sampleCount === 0) {
      return {
        sampleCount: 0,
        avgFps: 0,
        p95FrameMs: 0,
        maxFrameMs: 0,
        droppedFrames: 0,
      };
    }

    const activeSamples = Array.from(this.frameDeltas.slice(0, this.sampleCount)).sort(
      (a, b) => a - b
    );
    let sum = 0;
    let maxFrameMs = 0;
    for (let i = 0; i < activeSamples.length; i++) {
      sum += activeSamples[i];
      if (activeSamples[i] > maxFrameMs) maxFrameMs = activeSamples[i];
    }
    const avgDelta = sum / activeSamples.length;
    const p95Idx = Math.min(
      activeSamples.length - 1,
      Math.floor(activeSamples.length * 0.95)
    );

    return {
      sampleCount: this.sampleCount,
      avgFps: avgDelta > 0 ? Math.round((1000 / avgDelta) * 10) / 10 : 0,
      p95FrameMs: Math.round(activeSamples[p95Idx] * 10) / 10,
      maxFrameMs: Math.round(maxFrameMs * 10) / 10,
      droppedFrames: this.droppedFrames,
    };
  }
}
