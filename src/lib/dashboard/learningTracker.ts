import type { LessonLanguage } from "@/lib/curriculum/normalize";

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
}

const DEFAULT_STATE: StudentDeviceLearningState = {
  lastSession: null,
  inProgressByTopic: {},
  totalStudySeconds: 0,
  dailyGoalTopics: 1,
  dismissedNotificationIds: [],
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
