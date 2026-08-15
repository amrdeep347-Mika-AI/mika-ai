/* =========================================================
   MIKA AVATAR TYPES

   Common language used by:

   - AvatarEngine
   - AnimationEngine
   - VoiceEngine
   - AIEngine
   - Classroom
   - Mika3D
   - MovementController
   - Future real 3D Mika model
========================================================= */


/* =========================================================
   MIKA AVATAR STATES
========================================================= */

export type MikaAvatarState =
  | "idle"
  | "walking"
  | "thinking"
  | "speaking"
  | "listening"
  | "teaching"
  | "explaining"
  | "pointing"
  | "writing"
  | "happy"
  | "confused"
  | "celebrating"
  | "paused"
  | "stopped"
  | "transitioning";


/* =========================================================
   MIKA EMOTIONS
========================================================= */

export type MikaEmotion =
  | "neutral"
  | "happy"
  | "excited"
  | "encouraging"
  | "curious"
  | "thinking"
  | "confused"
  | "surprised"
  | "proud"
  | "celebrating"
  | "concerned";


/* =========================================================
   MIKA GESTURES
========================================================= */

export type MikaGesture =
  | "none"
  | "wave"
  | "point"
  | "pointToBoard"
  | "pointToStudent"
  | "explain"
  | "thinking"
  | "nod"
  | "shakeHead"
  | "clap"
  | "celebrate"
  | "raiseHand"
  | "openHands"
  | "thumbsUp"
  | "writeOnBoard";


/* =========================================================
   MIKA LOOK TARGET
========================================================= */

export type MikaLookTarget =
  | "student"
  | "board"
  | "camera"
  | "center"
  | "none";


/* =========================================================
   MIKA AVATAR STATE DATA
========================================================= */

export interface MikaAvatarStateData {
  state: MikaAvatarState;

  emotion: MikaEmotion;

  gesture: MikaGesture;

  lookTarget: MikaLookTarget;

  isSpeaking: boolean;

  isListening: boolean;

  isPaused: boolean;

  isThinking: boolean;

  isWalking: boolean;

  isTeaching: boolean;
}


/* =========================================================
   MIKA SPEECH STATE
========================================================= */

export interface MikaSpeechState {
  text: string;

  isSpeaking: boolean;

  isPaused: boolean;

  progress: number;

  currentWord?: string;

  startedAt?: number;

  endedAt?: number;
}


/* =========================================================
   MIKA LIP SYNC
========================================================= */

export interface MikaLipSyncState {
  isActive: boolean;

  currentViseme?: string;

  intensity: number;

  timestamp: number;
}


/* =========================================================
   MIKA FACIAL EXPRESSION
========================================================= */

export interface MikaFacialExpression {
  emotion: MikaEmotion;

  intensity: number;

  duration?: number;
}


/* =========================================================
   MIKA MOVEMENT
========================================================= */

export interface MikaMovement {
  gesture: MikaGesture;

  duration: number;

  intensity?: number;

  loop?: boolean;
}


/* =========================================================
   MIKA LOOK CONTROL
========================================================= */

export interface MikaLookState {
  target: MikaLookTarget;

  smoothness: number;

  enabled: boolean;
}


/* =========================================================
   MIKA AVATAR COMMANDS
========================================================= */

export type MikaAvatarCommand =
  | {
      type: "speak";
      text: string;
    }

  | {
      type: "pause";
    }

  | {
      type: "resume";
    }

  | {
      type: "listen";
    }

  | {
      type: "think";
    }

  | {
      type: "teach";
    }

  | {
      type: "explain";
    }

  | {
      type: "point";
      target: "board" | "student";
    }

  | {
      type: "write";
    }

  | {
      type: "celebrate";
    }

  | {
      type: "stop";
    }

  | {
      type: "look";
      target: MikaLookTarget;
    }

  | {
      type: "gesture";
      gesture: MikaGesture;
    }

  | {
      type: "emotion";
      emotion: MikaEmotion;
      intensity?: number;
    };


/* =========================================================
   MIKA AVATAR CONFIGURATION
========================================================= */

export interface MikaAvatarConfig {
  modelPath: string;

  enableLipSync: boolean;

  enableFacialExpressions: boolean;

  enableEyeTracking: boolean;

  enableGestures: boolean;

  enableIdleAnimation: boolean;

  enableTalkingAnimation: boolean;

  enableLookAt: boolean;
}


/* =========================================================
   MIKA AVATAR EVENTS
========================================================= */

export type MikaAvatarEvent =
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
      type: "gesture_started";
      gesture: MikaGesture;
    }

  | {
      type: "gesture_finished";
      gesture: MikaGesture;
    }

  | {
      type: "emotion_changed";
      emotion: MikaEmotion;
    }

  | {
      type: "state_changed";
      state: MikaAvatarState;
    }

  | {
      type: "movement_started";
    }

  | {
      type: "movement_finished";
    }

  | {
      type: "teaching_started";
    }

  | {
      type: "teaching_finished";
    }

  | {
      type: "student_attention";
      attentive: boolean;
    };


/* =========================================================
   MIKA AVATAR CONTROLLER
========================================================= */

export interface MikaAvatarController {
  getState(): MikaAvatarStateData;

  setState(state: MikaAvatarState): void;

  setEmotion(
    emotion: MikaEmotion,
    intensity?: number
  ): void;

  setGesture(
    gesture: MikaGesture
  ): void;

  lookAt(
    target: MikaLookTarget
  ): void;

  speak(
    text: string
  ): Promise<void>;

  pauseSpeech(): void;

  resumeSpeech(): void;

  stopSpeech(): void;

  startListening(): void;

  stopListening(): void;

  startTeaching(): void;

  stopTeaching(): void;

  celebrate(): void;
}


/* =========================================================
   DEFAULT MIKA STATE
========================================================= */

export const DEFAULT_MIKA_AVATAR_STATE: MikaAvatarStateData = {
  state: "idle",

  emotion: "neutral",

  gesture: "none",

  lookTarget: "student",

  isSpeaking: false,

  isListening: false,

  isPaused: false,

  isThinking: false,

  isWalking: false,

  isTeaching: false,
};


/* =========================================================
   DEFAULT MIKA CONFIGURATION
========================================================= */

export const DEFAULT_MIKA_AVATAR_CONFIG: MikaAvatarConfig = {
  /*
   * Keep the model path configurable.
   *
   * When we get the final Mika GLB model,
   * this path can be changed without touching
   * the rest of the avatar system.
   */

  modelPath: "/models/mika/mika.glb",

  enableLipSync: true,

  enableFacialExpressions: true,

  enableEyeTracking: true,

  enableGestures: true,

  enableIdleAnimation: true,

  enableTalkingAnimation: true,

  enableLookAt: true,
};