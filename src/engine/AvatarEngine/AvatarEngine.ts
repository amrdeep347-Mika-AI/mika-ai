"use client";

import {
  mikaAvatarController,
  type CustomMikaAvatarEvent,
} from "./AvatarController";

import type {
  MikaAvatarCommand,
  MikaAvatarStateData,
  MikaEmotion,
  MikaGesture,
  MikaLookTarget,
  MikaAvatarState,
} from "@/avatar/types/avatar";

/**
 * =========================================================
 * MIKA AVATAR ENGINE
 * =========================================================
 *
 * Main bridge between:
 *
 * Classroom
 *     ↓
 * AvatarEngine
 *     ↓
 * AvatarController
 *     ↓
 * Mika3D
 *
 * Later this engine will also coordinate:
 *
 * AnimationEngine
 * VoiceEngine
 * CameraEngine
 *
 * For now we keep the first version simple and stable.
 * =========================================================
 */

export class AvatarEngine {
  private controller = mikaAvatarController;

  /**
   * =======================================================
   * STATE
   * =======================================================
   */

  getState(): MikaAvatarStateData {
    return this.controller.getState();
  }

  /**
   * =======================================================
   * STATE CONTROL
   * =======================================================
   */

  setState(state: MikaAvatarState): void {
    this.controller.setState(state);
  }

  /**
   * =======================================================
   * TEACHING
   * =======================================================
   *
   * Called when the user clicks:
   *
   * "Generate Lesson"
   *
   * Mika enters teaching mode.
   */

  startTeaching(): void {
    this.controller.startTeaching();
  }

  /**
   * Stop the current teaching session.
   */

  stopTeaching(): void {
    this.controller.stopTeaching();
  }

  /**
   * =======================================================
   * THINKING
   * =======================================================
   */

  think(): void {
    this.controller.startThinking();
  }

  /**
   * =======================================================
   * EXPLAIN
   * =======================================================
   */

  explain(): void {
    this.controller.startExplaining();
  }

  /**
   * =======================================================
   * SPEECH
   * =======================================================
   */

  async speak(text: string): Promise<void> {
    await this.controller.speak(text);
  }

  pauseSpeech(): void {
    this.controller.pauseSpeech();
  }

  resumeSpeech(): void {
    this.controller.resumeSpeech();
  }

  stopSpeech(): void {
    this.controller.stopSpeech();
  }

  /**
   * =======================================================
   * LISTENING
   * =======================================================
   */

  startListening(): void {
    this.controller.startListening();
  }

  stopListening(): void {
    this.controller.stopListening();
  }

  /**
   * =======================================================
   * EMOTION
   * =======================================================
   */

  setEmotion(
    emotion: MikaEmotion,
    intensity = 1
  ): void {
    this.controller.setEmotion(
      emotion,
      intensity
    );
  }

  /**
   * =======================================================
   * GESTURE
   * =======================================================
   */

  setGesture(
    gesture: MikaGesture
  ): void {
    this.controller.setGesture(gesture);
  }

  /**
   * =======================================================
   * LOOK TARGET
   * =======================================================
   */

  lookAt(
    target: MikaLookTarget
  ): void {
    this.controller.lookAt(target);
  }

  /**
   * =======================================================
   * CELEBRATE
   * =======================================================
   */

  celebrate(): void {
    this.controller.celebrate();
  }

  /**
   * =======================================================
   * COMMAND
   * =======================================================
   */

  execute(
    command: MikaAvatarCommand
  ): void {
    this.controller.execute(command);
  }

  /**
   * =======================================================
   * STATE SUBSCRIPTION
   * =======================================================
   *
   * Mika3D and Classroom can subscribe to Mika changes.
   */

  subscribe(
    listener: (
      state: MikaAvatarStateData
    ) => void
  ): () => void {
    return this.controller.subscribe(
      listener
    );
  }

  /**
   * =======================================================
   * EVENT SUBSCRIPTION
   * =======================================================
   */

  onEvent(
    listener: (
      event: CustomMikaAvatarEvent
    ) => void
  ): () => void {
    return this.controller.onEvent(
      listener
    );
  }
}

/**
 * =========================================================
 * SINGLE AVATAR ENGINE
 * =========================================================
 *
 * The entire application should normally use this instance.
 *
 * Example:
 *
 * avatarEngine.startTeaching();
 *
 * avatarEngine.lookAt("board");
 *
 * avatarEngine.speak("Today we will learn...");
 *
 * =========================================================
 */

export const avatarEngine =
  new AvatarEngine();