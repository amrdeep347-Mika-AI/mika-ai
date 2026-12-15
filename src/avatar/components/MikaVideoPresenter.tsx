"use client";

import { useEffect, useRef, useState } from "react";
import type { LessonStepVideoEntry } from "@/lib/avatar/lessonVideos";
import { resolveCueAtTime } from "@/lib/avatar/lessonVideos";

interface MikaVideoPresenterProps {
  entry: LessonStepVideoEntry;
  voiceEnabled: boolean;
  isPaused: boolean;
  replayKey: number;
  playbackRate?: number;
  statusLabel?: string;
  onStart?: () => void;
  onCueProgress?: (lineIndex: number, wordIndex: number) => void;
  onEnded?: () => void;
  onFallbackTo3D?: () => void;
}

/**
 * Renders pre-rendered photorealistic talking-head teacher video synced with lesson subtitles and controls.
 */
export function MikaVideoPresenter({
  entry,
  voiceEnabled,
  isPaused,
  replayKey,
  playbackRate = 1,
  statusLabel,
  onStart,
  onCueProgress,
  onEnded,
  onFallbackTo3D,
}: MikaVideoPresenterProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastCueRef = useRef<string>("");
  const activeClipKeyRef = useRef<string>("");
  const [needsInteraction, setNeedsInteraction] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);

  const callbacksRef = useRef({
    onStart,
    onCueProgress,
    onEnded,
    onFallbackTo3D,
  });

  useEffect(() => {
    callbacksRef.current = {
      onStart,
      onCueProgress,
      onEnded,
      onFallbackTo3D,
    };
  }, [onStart, onCueProgress, onEnded, onFallbackTo3D]);

  // Unified playback controller: seeks to 0 only on clip/replay changes, preserving position across pause/resume.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const clipKey = `${entry.id}:${entry.videoUrl}:${replayKey}`;
    const isNewClipOrReplay = activeClipKeyRef.current !== clipKey;

    if (isNewClipOrReplay) {
      activeClipKeyRef.current = clipKey;
      lastCueRef.current = "";
      try {
        video.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
    }

    const uiSyncTimer = window.setTimeout(() => {
      if (isNewClipOrReplay) {
        setNeedsInteraction(false);
        setVideoReady(video.readyState >= 2);
        setIsPlayingVideo(false);
      }
    }, 0);

    video.muted = !voiceEnabled;
    video.playbackRate = Math.min(1.5, Math.max(0.6, playbackRate));

    if (!voiceEnabled || isPaused) {
      video.pause();
      if (!voiceEnabled) {
        try {
          video.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata loads
        }
      }
      return () => {
        window.clearTimeout(uiSyncTimer);
      };
    }

    if (video.ended && !isNewClipOrReplay) {
      return () => {
        window.clearTimeout(uiSyncTimer);
      };
    }

    void video
      .play()
      .then(() => {
        setNeedsInteraction(false);
      })
      .catch(() => {
        // Browser autoplay policy blocked unmuted playback before a user gesture.
        setNeedsInteraction(true);
      });

    return () => {
      window.clearTimeout(uiSyncTimer);
    };
  }, [entry.id, entry.videoUrl, replayKey, voiceEnabled, isPaused, playbackRate]);

  // High-frequency subtitle cue synchronization locked to video.currentTime.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    let cancelled = false;

    const syncCue = () => {
      if (cancelled || !videoRef.current) {
        return;
      }

      const cue = resolveCueAtTime(entry, videoRef.current.currentTime);
      const cueKey = `${cue.lineIndex}:${cue.wordIndex}`;
      if (cueKey !== lastCueRef.current) {
        lastCueRef.current = cueKey;
        callbacksRef.current.onCueProgress?.(cue.lineIndex, cue.wordIndex);
      }

      if (!videoRef.current.paused && !videoRef.current.ended) {
        rafRef.current = window.requestAnimationFrame(syncCue);
      }
    };

    const handlePlay = () => {
      setIsPlayingVideo(true);
      setNeedsInteraction(false);
      callbacksRef.current.onStart?.();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(syncCue);
    };

    const handlePause = () => {
      setIsPlayingVideo(false);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const handleEnded = () => {
      setIsPlayingVideo(false);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const lastLine = entry.lines[entry.lines.length - 1];
      const lastWord =
        lastLine?.words[lastLine.words.length - 1]?.wordIndex ?? 0;
      if (lastLine) {
        callbacksRef.current.onCueProgress?.(lastLine.lineIndex, lastWord);
      }
      callbacksRef.current.onEnded?.();
    };

    const handleLoadedData = () => {
      setVideoReady(true);
    };

    const handleError = () => {
      setIsPlayingVideo(false);
      callbacksRef.current.onFallbackTo3D?.();
    };

    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("loadeddata", handleLoadedData);
    video.addEventListener("error", handleError);

    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("loadeddata", handleLoadedData);
      video.removeEventListener("error", handleError);
    };
  }, [entry]);

  async function handleManualPlayClick() {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    try {
      video.muted = !voiceEnabled;
      await video.play();
      setNeedsInteraction(false);
    } catch {
      callbacksRef.current.onFallbackTo3D?.();
    }
  }

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_50%_20%,rgba(34,211,238,0.16),rgba(7,12,26,0.96)_72%)]"
      data-avatar-mode="photoreal-video"
      data-avatar-ready={videoReady ? "true" : "false"}
      data-avatar-state={isPaused ? "paused" : isPlayingVideo ? "speaking" : "idle"}
      data-speaking={isPlayingVideo && !isPaused ? "true" : "false"}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={entry.posterUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-45 blur-md"
      />
      <video
        ref={videoRef}
        key={entry.id}
        src={entry.videoUrl}
        poster={entry.posterUrl}
        playsInline
        preload="auto"
        aria-label="Mika AI studio human teacher lesson video"
        className="relative z-10 h-full w-full object-contain object-center"
      />

      {/* Subtle studio vignette to blend presenter seamlessly with dark classroom card */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/20" />

      {/* Honest status badge */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-cyan-300/25 bg-slate-950/75 px-3 py-1 text-xs font-medium text-cyan-100 backdrop-blur-md">
        <span
          className={`h-2 w-2 rounded-full ${
            isPlayingVideo && !isPaused
              ? "animate-pulse bg-emerald-400"
              : "bg-cyan-300"
          }`}
        />
        <span>{statusLabel ?? "Studio AI Teacher"}</span>
      </div>

      {needsInteraction && voiceEnabled && !isPaused && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px]">
          <button
            type="button"
            onClick={handleManualPlayClick}
            className="rounded-full border border-cyan-300/40 bg-slate-900/90 px-4 py-2 text-xs font-semibold text-cyan-100 shadow-lg transition hover:border-cyan-200 hover:bg-slate-800"
          >
            Tap to start Mika&apos;s lesson video
          </button>
        </div>
      )}
    </div>
  );
}
