import {
  DEFAULT_MIKA_AVATAR_STATE,
  type MikaAvatarCommand,
  type MikaAvatarController,
  type MikaAvatarState,
  type MikaAvatarStateData,
  type MikaEmotion,
  type MikaGesture,
  type MikaLookTarget,
} from "@/avatar/types/avatar";

/**
 * =========================================================
 * MIKA AVATAR CONTROLLER
 * =========================================================
 *
 * Central state manager for Mika.
 *
 * Responsibilities:
 *
 * - Classroom
 * - AI Engine
 * - Voice Engine
 * - Animation Engine
 * - 3D Avatar
 *
 * The controller does NOT render the 3D model.
 *
 * It provides one consistent API that every Mika system
 * can use.
 *
 * Teaching flow:
 *
 * Generate Lesson
 *      ↓
 * startTeaching()
 *      ↓
 * Mika looks at board
 *      ↓
 * Mika explains
 *      ↓
 * Voice Engine speaks
 *      ↓
 * Animation Engine animates
 *      ↓
 * stopTeaching()
 *
 * =========================================================
 */

type MikaAvatarListener = (
  state: MikaAvatarStateData
) => void;

type MikaAvatarEventListener = (
  event: CustomMikaAvatarEvent
) => void;

/**
 * =========================================================
 * CUSTOM MIKA EVENTS
 * =========================================================
 */

export type CustomMikaAvatarEvent =
  | {
      type: "state_changed";
      state: MikaAvatarState;
    }
  | {
      type: "emotion_changed";
      emotion: MikaEmotion;
    }
  | {
      type: "gesture_changed";
      gesture: MikaGesture;
    }
  | {
      type: "look_target_changed";
      target: MikaLookTarget;
    }
  | {
      type: "speech_started";
      text: string;
    }
  | {
      type: "speech_paused";
    }
  | {
      type: "speech_resumed";
    }
  | {
      type: "speech_finished";
    }
  | {
      type: "listening_started";
    }
  | {
      type: "listening_finished";
    }
  | {
      type: "teaching_started";
    }
  | {
      type: "teaching_finished";
    }
  | {
      type: "celebration_started";
    }
  | {
      type: "stopped";
    };

/**
 * =========================================================
 * AVATAR CONTROLLER
 * =========================================================
 */

export class AvatarController
  implements MikaAvatarController
{
  /**
   * Current Mika state.
   */
  private state: MikaAvatarStateData = {
    ...DEFAULT_MIKA_AVATAR_STATE,
  };

  /**
   * State listeners.
   */
  private listeners =
    new Set<MikaAvatarListener>();

  /**
   * Event listeners.
   */
  private eventListeners =
    new Set<MikaAvatarEventListener>();

  /**
   * Current speech text.
   */
  private currentSpeech = "";

  /**
   * Used to cancel the current speech session.
   */
  private speechCancelled = false;

  /**
   * =======================================================
   * STATE
   * =======================================================
   */

  getState(): MikaAvatarStateData {
    return {
      ...this.state,
    };
  }

  setState(
    state: MikaAvatarState
  ): void {
    if (this.state.state === state) {
      return;
    }

    this.state = {
      ...this.state,
      state,
      isThinking:
        state === "thinking",
      isPaused:
        state === "paused",
    };

    this.emit();

    this.emitEvent({
      type: "state_changed",
      state,
    });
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
    void intensity;
    this.state = {
      ...this.state,
      emotion,
    };

    this.emit();

    this.emitEvent({
      type: "emotion_changed",
      emotion,
    });
  }

  /**
   * =======================================================
   * GESTURE
   * =======================================================
   */

  setGesture(
    gesture: MikaGesture
  ): void {
    this.state = {
      ...this.state,
      gesture,
    };

    this.emit();

    this.emitEvent({
      type: "gesture_changed",
      gesture,
    });
  }

  /**
   * =======================================================
   * LOOK AT
   * =======================================================
   */

  lookAt(
    target: MikaLookTarget
  ): void {
    this.state = {
      ...this.state,
      lookTarget: target,
    };

    this.emit();

    this.emitEvent({
      type: "look_target_changed",
      target,
    });
  }

  /**
   * =======================================================
   * START TEACHING
   * =======================================================
   *
   * This is the important new method.
   *
   * When the user clicks "Generate Lesson":
   *
   * 1. Mika enters explaining mode
   * 2. Mika looks at the board
   * 3. Mika uses the explanation gesture
   * 4. Mika becomes encouraging
   * 5. The 3D component can react to this state
   *
   * Later AnimationEngine will use these values to perform
   * the actual physical movement.
   */

  startTeaching(): void {
    this.speechCancelled = false;

    this.state = {
      ...this.state,

      state: "explaining",

      emotion: "encouraging",

      gesture: "pointToBoard",

      lookTarget: "board",

      isSpeaking: false,

      isListening: false,

      isPaused: false,

      isThinking: false,
    };

    this.emit();

    this.emitEvent({
      type: "state_changed",
      state: "explaining",
    });

    this.emitEvent({
      type: "teaching_started",
    });
  }

  /**
   * =======================================================
   * STOP TEACHING
   * =======================================================
   *
   * Ends the teaching session and returns Mika to idle.
   */

  stopTeaching(): void {
    this.currentSpeech = "";
    this.speechCancelled = true;

    this.state = {
      ...this.state,

      state: "idle",

      emotion: "neutral",

      gesture: "none",

      lookTarget: "student",

      isSpeaking: false,

      isListening: false,

      isPaused: false,

      isThinking: false,
    };

    this.emit();

    this.emitEvent({
      type: "state_changed",
      state: "idle",
    });

    this.emitEvent({
      type: "teaching_finished",
    });
  }

  /**
   * =======================================================
   * SPEAK
   * =======================================================
   *
   * VoiceEngine will eventually own the real TTS.
   *
   * This controller only manages Mika's speaking state.
   */

  async speak(
    text: string
  ): Promise<void> {
    if (!text.trim()) {
      return;
    }

    this.speechCancelled = false;

    this.currentSpeech = text;

    this.state = {
      ...this.state,

      state: "speaking",

      emotion: "encouraging",

      isSpeaking: true,

      isListening: false,

      isPaused: false,

      isThinking: false,
    };

    this.emit();

    this.emitEvent({
      type: "speech_started",
      text,
    });

    /*
     * Actual TTS will be handled by VoiceEngine.
     *
     * For now we only update avatar state.
     */

    return Promise.resolve();
  }

  /**
   * =======================================================
   * PAUSE SPEECH
   * =======================================================
   */

  pauseSpeech(): void {
    if (!this.state.isSpeaking) {
      return;
    }

    this.state = {
      ...this.state,

      state: "paused",

      isSpeaking: false,

      isPaused: true,
    };

    this.emit();

    this.emitEvent({
      type: "speech_paused",
    });
  }

  /**
   * =======================================================
   * RESUME SPEECH
   * =======================================================
   */

  resumeSpeech(): void {
    if (!this.currentSpeech) {
      return;
    }

    if (!this.state.isPaused) {
      return;
    }

    this.state = {
      ...this.state,

      state: "speaking",

      isSpeaking: true,

      isPaused: false,

      isListening: false,
    };

    this.emit();

    this.emitEvent({
      type: "speech_resumed",
    });
  }

  /**
   * =======================================================
   * STOP SPEECH
   * =======================================================
   */

  stopSpeech(): void {
    this.speechCancelled = true;

    this.currentSpeech = "";

    this.state = {
      ...this.state,

      state: "idle",

      isSpeaking: false,

      isPaused: false,
    };

    this.emit();

    this.emitEvent({
      type: "speech_finished",
    });

    this.emitEvent({
      type: "stopped",
    });
  }

  /**
   * =======================================================
   * LISTENING
   * =======================================================
   *
   * When the student speaks:
   *
   * Mika stops teaching
   * Mika looks toward the student
   * Mika listens
   */

  startListening(): void {
    this.state = {
      ...this.state,

      state: "listening",

      emotion: "curious",

      gesture: "none",

      lookTarget: "student",

      isSpeaking: false,

      isListening: true,

      isPaused: false,

      isThinking: false,
    };

    this.emit();

    this.emitEvent({
      type: "listening_started",
    });
  }

  /**
   * =======================================================
   * STOP LISTENING
   * =======================================================
   */

  stopListening(): void {
    if (!this.state.isListening) {
      return;
    }

    this.state = {
      ...this.state,

      isListening: false,

      state: "thinking",

      emotion: "thinking",

      gesture: "thinking",

      isThinking: true,
    };

    this.emit();

    this.emitEvent({
      type: "listening_finished",
    });
  }

  /**
   * =======================================================
   * THINKING
   * =======================================================
   */

  startThinking(): void {
    this.state = {
      ...this.state,

      state: "thinking",

      emotion: "thinking",

      gesture: "thinking",

      lookTarget: "student",

      isThinking: true,

      isSpeaking: false,

      isListening: false,

      isPaused: false,
    };

    this.emit();

    this.emitEvent({
      type: "state_changed",
      state: "thinking",
    });
  }

  /**
   * =======================================================
   * EXPLAINING
   * =======================================================
   */

  startExplaining(): void {
    this.state = {
      ...this.state,

      state: "explaining",

      emotion: "encouraging",

      gesture: "pointToBoard",

      lookTarget: "board",

      isThinking: false,

      isListening: false,

      isPaused: false,
    };

    this.emit();

    this.emitEvent({
      type: "state_changed",
      state: "explaining",
    });
  }

  /**
   * =======================================================
   * CELEBRATE
   * =======================================================
   */

  celebrate(): void {
    this.state = {
      ...this.state,

      state: "celebrating",

      emotion: "celebrating",

      gesture: "celebrate",

      lookTarget: "student",

      isSpeaking: false,

      isListening: false,

      isPaused: false,

      isThinking: false,
    };

    this.emit();

    this.emitEvent({
      type: "celebration_started",
    });
  }

  /**
   * =======================================================
   * COMMAND HANDLER
   * =======================================================
   */

  execute(
    command: MikaAvatarCommand
  ): void {
    switch (command.type) {
      case "speak":
        void this.speak(command.text);
        break;

      case "pause":
        this.pauseSpeech();
        break;

      case "resume":
        this.resumeSpeech();
        break;

      case "listen":
        this.startListening();
        break;

      case "think":
        this.startThinking();
        break;

      case "explain":
        this.startExplaining();
        break;

      case "celebrate":
        this.celebrate();
        break;

      case "stop":
        this.stopSpeech();
        break;

      case "look":
        this.lookAt(command.target);
        break;

      case "gesture":
        this.setGesture(command.gesture);
        break;

      case "emotion":
        this.setEmotion(
          command.emotion,
          command.intensity
        );
        break;

      default:
        break;
    }
  }

  /**
   * =======================================================
   * SUBSCRIBE TO STATE
   * =======================================================
   */

  subscribe(
    listener: MikaAvatarListener
  ): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * =======================================================
   * SUBSCRIBE TO EVENTS
   * =======================================================
   */

  onEvent(
    listener: MikaAvatarEventListener
  ): () => void {
    this.eventListeners.add(listener);

    return () => {
      this.eventListeners.delete(listener);
    };
  }

  /**
   * =======================================================
   * INTERNAL STATE EMITTER
   * =======================================================
   */

  private emit(): void {
    const snapshot = this.getState();

    this.listeners.forEach(
      (listener) => {
        try {
          listener(snapshot);
        } catch (error) {
          console.error(
            "Mika avatar listener error:",
            error
          );
        }
      }
    );
  }

  /**
   * =======================================================
   * INTERNAL EVENT EMITTER
   * =======================================================
   */

  private emitEvent(
    event: CustomMikaAvatarEvent
  ): void {
    this.eventListeners.forEach(
      (listener) => {
        try {
          listener(event);
        } catch (error) {
          console.error(
            "Mika avatar event listener error:",
            error
          );
        }
      }
    );
  }
}

/**
 * =========================================================
 * SINGLE MIKA CONTROLLER
 * =========================================================
 *
 * One shared controller for the application.
 *
 * Later:
 *
 * Classroom
 * AnimationEngine
 * VoiceEngine
 * AIEngine
 * Mika3D
 *
 * can all communicate through this instance.
 *
 * =========================================================
 */

export const mikaAvatarController =
  new AvatarController();