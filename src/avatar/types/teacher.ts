import type {
  MikaEmotion,
  MikaGesture,
  MikaLookTarget,
} from "./avatar";

export type MikaTeacherState =
  | "idle"
  | "paused"
  | "greeting"
  | "listening"
  | "thinking"
  | "explaining"
  | "pointing"
  | "demonstrating"
  | "emphasizing"
  | "asking_question"
  | "encouraging"
  | "correcting"
  | "celebrating"
  | "speaking"
  | "lesson_complete";

export type MikaSubjectMood =
  | "mathematics"
  | "science"
  | "language"
  | "general";

export type MikaTeachingPace = "calm" | "normal" | "energetic";

export type MikaVisemeId =
  | "sil"
  | "AA"
  | "E"
  | "I"
  | "O"
  | "U"
  | "MBP"
  | "FV"
  | "TH"
  | "L"
  | "CH"
  | "WQ";

export interface MikaVisemeFrame {
  viseme: MikaVisemeId;
  jawOpen: number;
  mouthWidth: number;
  mouthRound: number;
  mouthSmile: number;
  isActive: boolean;
}

export const SILENT_VISEME_FRAME: MikaVisemeFrame = {
  viseme: "sil",
  jawOpen: 0,
  mouthWidth: 0,
  mouthRound: 0,
  mouthSmile: 0.14,
  isActive: false,
};

export interface TeacherExpressionProfile {
  eyebrowLift: number; // -1 (knit/thinking) .. +1 (curious/raised)
  eyebrowAsymmetry: number;
  eyeGazeX: number; // -1 (left) .. 0 (student) .. +1 (right toward board)
  eyeGazeY: number; // -1 (down) .. +1 (up thinking)
  smileStrength: number; // 0 .. 1
  warmthAura: number; // 0 .. 1
  blinkIntervalMs: number;
}

export interface MikaTeacherBehavior {
  state: MikaTeacherState;
  emotion: MikaEmotion;
  gesture: MikaGesture;
  lookTarget: MikaLookTarget;
  subjectMood: MikaSubjectMood;
  pace: MikaTeachingPace;
  statusLabel: string;
  countingBeat?: number;
  boardFocus?: { x: number; y: number } | null;
  expression?: TeacherExpressionProfile;
}

export interface MikaLessonContext {
  subject?: string;
  chapter?: string;
  topic?: string;
  stepTitle?: string;
  stepAnimation?: string;
  boardInstruction?: string;
  boardCaption?: string;
  boardProgress?: number;
  boardFocus?: { x: number; y: number } | null;
  speechText?: string;
  speechLineIndex?: number;
  stepIndex?: number;
  totalSteps?: number;
  isLoading?: boolean;
  isPaused?: boolean;
  isSpeaking?: boolean;
  isIntroStep?: boolean;
  isQuestionScreen?: boolean;
  isLessonComplete?: boolean;
  isCorrectiveFeedback?: boolean;
  answerOutcome?: "correct" | "incorrect" | null;
  askStatus?: "idle" | "typing" | "loading" | "answering";
  language?: "English" | "Hindi" | "Hinglish";
}
