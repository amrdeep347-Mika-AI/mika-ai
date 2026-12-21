import type { LessonLanguage } from "@/lib/curriculum/normalize";
import type { TeachingStrategy } from "@/lib/ai/adaptiveTutor";
import {
  DEFAULT_STUDENT_TIMEZONE,
  getStudentTodayKey,
  normalizeStudentTimeZone,
} from "@/lib/time/studentCalendar";
import type {
  StudentLearningEvent,
  StudentLearningGoalRecord,
} from "@/lib/intelligence/learningEvents";
import {
  computeAdaptiveEaseMultiplier,
  type QuizConfidenceLevel,
  type TopicReviewLogEntry,
} from "./spacedRepetition";

export interface StrategyFeedbackStats {
  helpfulCount: number;
  unhelpfulCount: number;
  lastUsedAt: string;
}

export interface ConfidenceCalibrationSummary {
  confidentCorrect: number;
  confidentWrong: number;
  unsureCorrect: number;
  unsureWrong: number;
  somewhatCorrect: number;
  somewhatWrong: number;
}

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
  studySecondsByDay?: Record<string, number>;
  studySecondsBySubject?: Record<string, number>;
  dailyGoalTopics: number;
  dailyRevisionCap?: number;
  timeZone?: string;
  localGoals?: StudentLearningGoalRecord[];
  pendingSyncEvents?: StudentLearningEvent[];
  dismissedNotificationIds: string[];
  mistakeBank: SavedMistakeItem[];
  reviewLogs: Record<string, TopicReviewLogEntry>;
  strategyStats: Partial<Record<TeachingStrategy, StrategyFeedbackStats>>;
  confidenceCalibration: ConfidenceCalibrationSummary;
}

const DEFAULT_CALIBRATION: ConfidenceCalibrationSummary = {
  confidentCorrect: 0,
  confidentWrong: 0,
  unsureCorrect: 0,
  unsureWrong: 0,
  somewhatCorrect: 0,
  somewhatWrong: 0,
};

function createDefaultDeviceLearningState(): StudentDeviceLearningState {
  return {
    lastSession: null,
    inProgressByTopic: {},
    totalStudySeconds: 0,
    studySecondsByDay: {},
    studySecondsBySubject: {},
    dailyGoalTopics: 1,
    dailyRevisionCap: 4,
    timeZone: DEFAULT_STUDENT_TIMEZONE,
    localGoals: [],
    pendingSyncEvents: [],
    dismissedNotificationIds: [],
    mistakeBank: [],
    reviewLogs: {},
    strategyStats: {},
    confidenceCalibration: { ...DEFAULT_CALIBRATION },
  };
}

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
  if (typeof window === "undefined") return createDefaultDeviceLearningState();
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return createDefaultDeviceLearningState();
    const parsed = JSON.parse(raw) as Partial<StudentDeviceLearningState>;
    return {
      lastSession: parsed.lastSession ?? null,
      inProgressByTopic: parsed.inProgressByTopic ?? {},
      totalStudySeconds:
        typeof parsed.totalStudySeconds === "number" && Number.isFinite(parsed.totalStudySeconds)
          ? Math.max(0, Math.round(parsed.totalStudySeconds))
          : 0,
      studySecondsByDay:
        parsed.studySecondsByDay && typeof parsed.studySecondsByDay === "object"
          ? (parsed.studySecondsByDay as Record<string, number>)
          : {},
      studySecondsBySubject:
        parsed.studySecondsBySubject && typeof parsed.studySecondsBySubject === "object"
          ? (parsed.studySecondsBySubject as Record<string, number>)
          : {},
      dailyGoalTopics:
        typeof parsed.dailyGoalTopics === "number" &&
        parsed.dailyGoalTopics >= 1 &&
        parsed.dailyGoalTopics <= 5
          ? Math.round(parsed.dailyGoalTopics)
          : 1,
      dailyRevisionCap:
        typeof parsed.dailyRevisionCap === "number" &&
        parsed.dailyRevisionCap >= 2 &&
        parsed.dailyRevisionCap <= 8
          ? Math.round(parsed.dailyRevisionCap)
          : 4,
      timeZone: normalizeStudentTimeZone(parsed.timeZone, DEFAULT_STUDENT_TIMEZONE),
      localGoals: Array.isArray(parsed.localGoals)
        ? (parsed.localGoals as StudentLearningGoalRecord[]).filter(
            (g) => Boolean(g && typeof g.id === "string" && typeof g.title === "string")
          )
        : [],
      pendingSyncEvents: Array.isArray(parsed.pendingSyncEvents)
        ? (parsed.pendingSyncEvents as StudentLearningEvent[]).slice(-100)
        : [],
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
      strategyStats:
        parsed.strategyStats && typeof parsed.strategyStats === "object"
          ? (parsed.strategyStats as Partial<
              Record<TeachingStrategy, StrategyFeedbackStats>
            >)
          : {},
      confidenceCalibration:
        parsed.confidenceCalibration && typeof parsed.confidenceCalibration === "object"
          ? {
              ...DEFAULT_CALIBRATION,
              ...parsed.confidenceCalibration,
            }
          : { ...DEFAULT_CALIBRATION },
    };
  } catch {
    return createDefaultDeviceLearningState();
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

export function addRecordedStudySeconds(
  userId: string,
  deltaSeconds: number,
  context?: {
    subjectSlug?: string;
    dateKey?: string;
    timeZone?: string;
  }
): void {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
  const rounded = Math.round(deltaSeconds);
  const state = readDeviceLearningState(userId);
  state.totalStudySeconds = Math.max(0, state.totalStudySeconds + rounded);

  const tz = normalizeStudentTimeZone(context?.timeZone ?? state.timeZone);
  const dayKey = context?.dateKey || getStudentTodayKey(new Date(), tz);
  const nextByDay = { ...(state.studySecondsByDay ?? {}) };
  nextByDay[dayKey] = Math.max(0, (nextByDay[dayKey] ?? 0) + rounded);
  // Keep last 90 active study days bounded in localStorage
  const dayEntries = Object.entries(nextByDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-90);
  state.studySecondsByDay = Object.fromEntries(dayEntries);

  const subjKey = (context?.subjectSlug ?? "").trim().toLowerCase();
  if (subjKey) {
    const nextBySubj = { ...(state.studySecondsBySubject ?? {}) };
    nextBySubj[subjKey] = Math.max(0, (nextBySubj[subjKey] ?? 0) + rounded);
    state.studySecondsBySubject = nextBySubj;
  }

  writeDeviceLearningState(userId, state);
}

export function saveDailyRevisionCap(userId: string, cap: number): void {
  const safe = Math.max(2, Math.min(8, Math.round(cap)));
  const state = readDeviceLearningState(userId);
  state.dailyRevisionCap = safe;
  writeDeviceLearningState(userId, state);
}

export function saveStudentTimeZonePreference(userId: string, timeZone: string): void {
  const state = readDeviceLearningState(userId);
  state.timeZone = normalizeStudentTimeZone(timeZone, DEFAULT_STUDENT_TIMEZONE);
  writeDeviceLearningState(userId, state);
}

export function saveLocalLearningGoals(
  userId: string,
  goals: StudentLearningGoalRecord[]
): void {
  const state = readDeviceLearningState(userId);
  state.localGoals = goals.slice(0, 20);
  writeDeviceLearningState(userId, state);
}

export function enqueuePendingSyncEvent(
  userId: string,
  event: StudentLearningEvent
): void {
  const state = readDeviceLearningState(userId);
  const prev = state.pendingSyncEvents ?? [];
  if (
    event.client_event_id &&
    prev.some((item) => item.client_event_id === event.client_event_id)
  ) {
    return;
  }
  state.pendingSyncEvents = [...prev, event].slice(-100);
  writeDeviceLearningState(userId, state);
}

export function removeSyncedPendingEvents(
  userId: string,
  syncedClientIds: string[]
): void {
  if (syncedClientIds.length === 0) return;
  const idSet = new Set(syncedClientIds);
  const state = readDeviceLearningState(userId);
  state.pendingSyncEvents = (state.pendingSyncEvents ?? []).filter(
    (ev) => !ev.client_event_id || !idSet.has(ev.client_event_id)
  );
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
    const id = `${item.classNumber}:${item.subjectSlug.toLowerCase()}:${item.chapterSlug.toLowerCase()}:${item.topicSlug.toLowerCase()}:${item.question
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
  const target = state.mistakeBank.find((m) => m.id === mistakeId) ?? null;
  state.mistakeBank = state.mistakeBank.filter((m) => m.id !== mistakeId);

  // If this cleared the final unresolved high-confidence trap for the concept,
  // clear the active unresolved trap blocker on its review log while preserving history.
  if (target) {
    const conceptKey = buildTopicCheckpointKey({
      classNumber: target.classNumber,
      subjectSlug: target.subjectSlug,
      chapterSlug: target.chapterSlug,
      topicSlug: target.topicSlug,
    });
    const remainingHighConf = state.mistakeBank.some(
      (m) =>
        m.confidence === "confident" &&
        buildTopicCheckpointKey({
          classNumber: m.classNumber,
          subjectSlug: m.subjectSlug,
          chapterSlug: m.chapterSlug,
          topicSlug: m.topicSlug,
        }) === conceptKey
    );
    if (!remainingHighConf) {
      const canonicalLog = state.reviewLogs[conceptKey];
      const legacyCandidate = state.reviewLogs[target.topicSlug.toLowerCase()];
      const log =
        canonicalLog ??
        (legacyCandidate && !legacyCandidate.topicKey.includes(":")
          ? legacyCandidate
          : undefined);
      if (log) {
        log.unresolvedHighConfidenceMiss = false;
        log.hadHighConfidenceMiss = false;
      }
    }
  }

  writeDeviceLearningState(userId, state);
}

export function recordTopicSpacedReview(
  userId: string,
  params: {
    topicKey: string;
    classNumber?: number;
    subjectSlug?: string;
    chapterSlug?: string;
    topicSlug?: string;
    accuracyPct: number;
    hadHighConfidenceMiss?: boolean;
    /** Must be true ONLY when prior high-confidence traps were explicitly re-verified & cleared. */
    resolvedHighConfidenceTraps?: boolean;
  }
): void {
  const canonicalKey =
    params.classNumber && params.subjectSlug && params.chapterSlug && params.topicSlug
      ? buildTopicCheckpointKey({
          classNumber: params.classNumber,
          subjectSlug: params.subjectSlug,
          chapterSlug: params.chapterSlug,
          topicSlug: params.topicSlug,
        })
      : params.topicKey.trim().toLowerCase();
  if (!canonicalKey) return;

  const state = readDeviceLearningState(userId);
  const prev = state.reviewLogs[canonicalKey];
  const nowIso = new Date().toISOString();
  const safeAccuracy = Math.max(0, Math.min(100, Math.round(params.accuracyPct)));
  const newHighConfMiss = Boolean(params.hadHighConfidenceMiss);

  // Check whether any unresolved high-confidence mistake still exists for this concept
  const hasBankHighConfTrap =
    params.classNumber && params.subjectSlug && params.chapterSlug && params.topicSlug
      ? state.mistakeBank.some(
          (m) =>
            m.confidence === "confident" &&
            buildTopicCheckpointKey({
              classNumber: m.classNumber,
              subjectSlug: m.subjectSlug,
              chapterSlug: m.chapterSlug,
              topicSlug: m.topicSlug,
            }) === canonicalKey
        )
      : state.mistakeBank.some(
          (m) =>
            m.confidence === "confident" &&
            (m.topicSlug.toLowerCase() === canonicalKey ||
              buildTopicCheckpointKey({
                classNumber: m.classNumber,
                subjectSlug: m.subjectSlug,
                chapterSlug: m.chapterSlug,
                topicSlug: m.topicSlug,
              }) === canonicalKey)
        );

  const prevUnresolved = Boolean(
    prev?.unresolvedHighConfidenceMiss ?? prev?.hadHighConfidenceMiss
  );
  const unresolvedHighConfidenceMiss = Boolean(
    newHighConfMiss ||
      hasBankHighConfTrap ||
      (prevUnresolved && !params.resolvedHighConfidenceTraps)
  );

  const passed = safeAccuracy >= 70 && !unresolvedHighConfidenceMiss;
  const priorHistory = Array.isArray(prev?.attemptHistory) ? prev.attemptHistory : [];
  const nextHistory = [
    ...priorHistory,
    {
      reviewedAt: nowIso,
      accuracyPct: safeAccuracy,
      hadHighConfidenceMiss: newHighConfMiss,
    },
  ].slice(-20);

  const nextEase = computeAdaptiveEaseMultiplier(
    prev?.easeMultiplier,
    safeAccuracy,
    unresolvedHighConfidenceMiss
  );

  state.reviewLogs[canonicalKey] = {
    topicKey: canonicalKey,
    reviewCount: passed ? (prev?.reviewCount ?? 0) + 1 : 0,
    lastReviewedAt: nowIso,
    lastAccuracyPct: safeAccuracy,
    hadHighConfidenceMiss: unresolvedHighConfidenceMiss,
    unresolvedHighConfidenceMiss,
    easeMultiplier: nextEase,
    attemptHistory: nextHistory,
  };
  writeDeviceLearningState(userId, state);
}

export function recordStrategyOutcome(
  userId: string,
  strategy: TeachingStrategy,
  helpful: boolean
): void {
  const state = readDeviceLearningState(userId);
  const prev = state.strategyStats[strategy] ?? {
    helpfulCount: 0,
    unhelpfulCount: 0,
    lastUsedAt: "",
  };
  state.strategyStats[strategy] = {
    helpfulCount: prev.helpfulCount + (helpful ? 1 : 0),
    unhelpfulCount: prev.unhelpfulCount + (helpful ? 0 : 1),
    lastUsedAt: new Date().toISOString(),
  };
  writeDeviceLearningState(userId, state);
}

export function getPreferredStrategies(
  state: StudentDeviceLearningState
): TeachingStrategy[] {
  const entries = Object.entries(state.strategyStats ?? {}) as Array<
    [TeachingStrategy, StrategyFeedbackStats | undefined]
  >;
  return entries
    .filter(([, stats]) => Boolean(stats && stats.helpfulCount > stats.unhelpfulCount))
    .sort((a, b) => {
      const scoreA = (a[1]?.helpfulCount ?? 0) - (a[1]?.unhelpfulCount ?? 0);
      const scoreB = (b[1]?.helpfulCount ?? 0) - (b[1]?.unhelpfulCount ?? 0);
      return scoreB - scoreA;
    })
    .map(([strategy]) => strategy);
}

export function recordConfidenceOutcomes(
  userId: string,
  outcomes: Array<{ confidence: QuizConfidenceLevel; correct: boolean }>
): void {
  if (outcomes.length === 0) return;
  const state = readDeviceLearningState(userId);
  const cal = { ...DEFAULT_CALIBRATION, ...state.confidenceCalibration };
  for (const o of outcomes) {
    if (o.confidence === "confident") {
      if (o.correct) cal.confidentCorrect += 1;
      else cal.confidentWrong += 1;
    } else if (o.confidence === "unsure") {
      if (o.correct) cal.unsureCorrect += 1;
      else cal.unsureWrong += 1;
    } else {
      if (o.correct) cal.somewhatCorrect += 1;
      else cal.somewhatWrong += 1;
    }
  }
  state.confidenceCalibration = cal;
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
