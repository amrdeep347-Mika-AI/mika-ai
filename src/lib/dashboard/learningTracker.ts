import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type {
  QuizConfidenceLevel,
  TopicReviewLogEntry,
} from "./spacedRepetition";

export interface SavedMistakeItem {
  id: string;
  boardSlug: string;
  classNumber: number;
  subjectName: string;
  subjectSlug: string;
  chapterName: string;
  chapterSlug: string;
  topicSlug: string;
  topicName: string;
  question: string;
  options: string[];
  studentAnswer: string;
  correctAnswer: string;
  confidence?: QuizConfidenceLevel;
  explanationHint?: string;
  recordedAt: string;
  timesMissed: number;
}

export interface ActiveLessonCheckpoint {
  boardSlug: string;
  classNumber: number;
  subjectSlug: string;
  subjectName: string;
  chapterSlug: string;
  chapterName: string;
  topicSlug: string;
  topicName: string;
  stepIndex: number;
  totalSteps: number;
  language: LessonLanguage;
  updatedAt: string;
}

export interface StudentDeviceLearningState {
  lastSession: ActiveLessonCheckpoint | null;
  inProgressByTopic: Record<string, ActiveLessonCheckpoint>;
  totalStudySeconds: number;
  dailyGoalTopics: number;
  dismissedNotificationIds: string[];
  mistakeBank: SavedMistakeItem[];
  reviewLogs: Record<string, TopicReviewLogEntry>;
}

const DEFAULT_STATE: StudentDeviceLearningState = {
  lastSession: null,
  inProgressByTopic: {},
  totalStudySeconds: 0,
  dailyGoalTopics: 1,
  dismissedNotificationIds: [],
  mistakeBank: [],
  reviewLogs: {},
};

function storageKey(userId: string): string {
  const safeId = (userId || "guest").replace(/[^a-zA-Z0-9_-]/g, "");
  return `mika_learning_tracker_v1_${safeId || "guest"}`;
}

export function buildTopicCheckpointKey(params: {
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  topicSlug: string;
}): string {
  return `${params.classNumber}:${params.subjectSlug.toLowerCase()}:${params.chapterSlug.toLowerCase()}:${params.topicSlug.toLowerCase()}`;
}

export function readDeviceLearningState(userId: string): StudentDeviceLearningState {
  if (typeof window === "undefined") return { ...DEFAULT_STATE };
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<StudentDeviceLearningState>;
    return {
      lastSession: parsed.lastSession ?? null,
      inProgressByTopic: parsed.inProgressByTopic ?? {},
      totalStudySeconds:
        typeof parsed.totalStudySeconds === "number" && Number.isFinite(parsed.totalStudySeconds)
          ? Math.max(0, Math.round(parsed.totalStudySeconds))
          : 0,
      dailyGoalTopics:
        typeof parsed.dailyGoalTopics === "number" &&
        parsed.dailyGoalTopics >= 1 &&
        parsed.dailyGoalTopics <= 5
          ? Math.round(parsed.dailyGoalTopics)
          : 1,
      dismissedNotificationIds: Array.isArray(parsed.dismissedNotificationIds)
        ? parsed.dismissedNotificationIds.filter((id): id is string => typeof id === "string")
        : [],
      mistakeBank: Array.isArray(parsed.mistakeBank)
        ? parsed.mistakeBank.filter(
            (m): m is SavedMistakeItem =>
              Boolean(m && typeof m.id === "string" && typeof m.question === "string")
          )
        : [],
      reviewLogs:
        parsed.reviewLogs && typeof parsed.reviewLogs === "object"
          ? (parsed.reviewLogs as Record<string, TopicReviewLogEntry>)
          : {},
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function writeDeviceLearningState(
  userId: string,
  state: StudentDeviceLearningState
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function recordLessonCheckpoint(
  userId: string,
  checkpoint: Omit<ActiveLessonCheckpoint, "updatedAt">
): void {
  const state = readDeviceLearningState(userId);
  const full: ActiveLessonCheckpoint = {
    ...checkpoint,
    updatedAt: new Date().toISOString(),
  };
  const key = buildTopicCheckpointKey(checkpoint);
  state.lastSession = full;
  state.inProgressByTopic[key] = full;
  writeDeviceLearningState(userId, state);
}

export function clearTopicCheckpoint(
  userId: string,
  params: {
    classNumber: number;
    subjectSlug: string;
    chapterSlug: string;
    topicSlug: string;
  }
): void {
  const state = readDeviceLearningState(userId);
  const key = buildTopicCheckpointKey(params);
  delete state.inProgressByTopic[key];
  if (state.lastSession && buildTopicCheckpointKey(state.lastSession) === key) {
    state.lastSession = null;
  }
  writeDeviceLearningState(userId, state);
}

export function addRecordedStudySeconds(userId: string, deltaSeconds: number): void {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
  const state = readDeviceLearningState(userId);
  state.totalStudySeconds = Math.max(0, state.totalStudySeconds + Math.round(deltaSeconds));
  writeDeviceLearningState(userId, state);
}

export function saveDailyGoalTopics(userId: string, topicsPerDay: number): void {
  const safe = Math.max(1, Math.min(5, Math.round(topicsPerDay)));
  const state = readDeviceLearningState(userId);
  state.dailyGoalTopics = safe;
  writeDeviceLearningState(userId, state);
}

export function dismissDashboardNotification(userId: string, notificationId: string): void {
  const state = readDeviceLearningState(userId);
  if (!state.dismissedNotificationIds.includes(notificationId)) {
    state.dismissedNotificationIds = [
      ...state.dismissedNotificationIds,
      notificationId,
    ].slice(-50);
    writeDeviceLearningState(userId, state);
  }
}

export function recordSavedMistakes(
  userId: string,
  mistakes: Array<Omit<SavedMistakeItem, "id" | "recordedAt" | "timesMissed">>
): void {
  if (mistakes.length === 0) return;
  const state = readDeviceLearningState(userId);
  const nowIso = new Date().toISOString();
  const nextBank = [...state.mistakeBank];

  for (const item of mistakes) {
    const id = `${item.classNumber}:${item.subjectSlug}:${item.topicSlug}:${item.question
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 64)}`;
    const existingIdx = nextBank.findIndex((m) => m.id === id);
    if (existingIdx >= 0) {
      const prev = nextBank[existingIdx];
      nextBank[existingIdx] = {
        ...prev,
        studentAnswer: item.studentAnswer,
        confidence: item.confidence ?? prev.confidence,
        explanationHint: item.explanationHint ?? prev.explanationHint,
        recordedAt: nowIso,
        timesMissed: prev.timesMissed + 1,
      };
    } else {
      nextBank.unshift({
        ...item,
        id,
        recordedAt: nowIso,
        timesMissed: 1,
      });
    }
  }

  state.mistakeBank = nextBank.slice(0, 40);
  writeDeviceLearningState(userId, state);
}

export function resolveSavedMistake(userId: string, mistakeId: string): void {
  const state = readDeviceLearningState(userId);
  state.mistakeBank = state.mistakeBank.filter((m) => m.id !== mistakeId);
  writeDeviceLearningState(userId, state);
}

export function recordTopicSpacedReview(
  userId: string,
  params: {
    topicKey: string;
    accuracyPct: number;
    hadHighConfidenceMiss?: boolean;
  }
): void {
  const key = params.topicKey.trim().toLowerCase();
  if (!key) return;
  const state = readDeviceLearningState(userId);
  const prev = state.reviewLogs[key];
  const passed = params.accuracyPct >= 70 && !params.hadHighConfidenceMiss;
  state.reviewLogs[key] = {
    topicKey: key,
    reviewCount: passed ? (prev?.reviewCount ?? 0) + 1 : 0,
    lastReviewedAt: new Date().toISOString(),
    lastAccuracyPct: Math.max(0, Math.min(100, Math.round(params.accuracyPct))),
    hadHighConfidenceMiss: Boolean(params.hadHighConfidenceMiss),
  };
  writeDeviceLearningState(userId, state);
}

export function formatStudyDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) {
    return safe === 0 ? "0m" : `${safe}s`;
  }
  const mins = Math.floor(safe / 60);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs === 0) return `${mins}m`;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}
