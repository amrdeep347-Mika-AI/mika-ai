import type {
  MikaEmotion,
  MikaGesture,
  MikaLookTarget,
} from "./avatar";

export type MikaTeacherState =
  | "idle"
  | "greeting"
  | "listening"
  | "thinking"
  | "explaining"
  | "emphasizing"
  | "asking_question"
  | "encouraging"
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

export interface MikaTeacherBehavior {
  state: MikaTeacherState;
  emotion: MikaEmotion;
  gesture: MikaGesture;
  lookTarget: MikaLookTarget;
  subjectMood: MikaSubjectMood;
  pace: MikaTeachingPace;
  statusLabel: string;
}

export interface MikaLessonContext {
  subject?: string;
  chapter?: string;
  topic?: string;
  stepTitle?: string;
  stepAnimation?: string;
  boardInstruction?: string;
  speechText?: string;
  stepIndex?: number;
  totalSteps?: number;
  isLoading?: boolean;
  isPaused?: boolean;
  isSpeaking?: boolean;
  isIntroStep?: boolean;
  isQuestionScreen?: boolean;
  isLessonComplete?: boolean;
  answerOutcome?: "correct" | "incorrect" | null;
  askStatus?: "idle" | "typing" | "loading" | "answering";
  language?: "English" | "Hindi" | "Hinglish";
}
