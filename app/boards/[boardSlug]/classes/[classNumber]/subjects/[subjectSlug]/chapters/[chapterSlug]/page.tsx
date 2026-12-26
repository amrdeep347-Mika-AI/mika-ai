"use client";

import Mika3D from "@/avatar/components/Mika3D";
import MikaClassroomLive from "@/avatar/components/MikaClassroomLive";
import { MikaVideoPresenter } from "@/avatar/components/MikaVideoPresenter";
import { SpeechLipSyncDriver } from "@/avatar/engine/visemeSync";
import type { MikaLessonContext } from "@/avatar/types/teacher";
import { findLessonStepVideo } from "@/lib/avatar/lessonVideos";
import {
  findShowcaseSampleForChapter,
  getShowcaseLessonForLanguage,
  SHOWCASE_SAMPLE_LESSONS,
  type ShowcaseSampleMeta,
} from "@/lib/curriculum/showcaseSampleLessons";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  getBrowserSpeechCapabilities,
  pauseSpeaking,
  resolveSpeechLangForLessonLanguage,
  resumeSpeaking,
  speak,
  stopSpeaking,
} from "@/lib/speech/speak";
import type { BoardHighlightSignal } from "@/lib/whiteboard/boardAnnotationEngine";
import { buildStepParticipationActivity } from "@/lib/classroom/participationEngine";
import {
  createLessonContinuitySnapshot,
  deriveLessonTimelineState,
  restoreLessonContinuitySnapshot,
  type LessonContinuitySnapshot,
} from "@/lib/classroom/lessonTimelineOrchestrator";
import { buildTopicCheckpointKey } from "@/lib/dashboard/learningTracker";
import { detectConfusionSignal } from "@/lib/ai/adaptiveTutor";
import { StudentParticipationCard } from "@/components/classroom/interactive/StudentParticipationCard";
import {
  addRecordedStudySeconds,
  clearTopicCheckpoint,
  getPreferredStrategies,
  readDeviceLearningState,
  recordConfidenceOutcomes,
  recordLessonCheckpoint,
  recordSavedMistakes,
  recordStrategyOutcome,
  recordTopicSpacedReview,
} from "@/lib/dashboard/learningTracker";
import { syncLearningEventToCloud } from "@/lib/dashboard/cloudSyncClient";
import type { TeachingStrategy } from "@/lib/ai/adaptiveTutor";
import type { TeachingDecision } from "@/lib/teaching/schemas";
import type {
  AdaptiveExplanationPlan,
  DialogueContextInput,
} from "@/lib/teaching/adaptiveExplanationSchemas";
import type { MisconceptionDiagnosisResult } from "@/lib/teaching/misconceptionSchemas";
import type { InteractiveDemoPlan } from "@/lib/teaching/interactiveTeachingSchemas";
import type { StudentUnderstandingReport } from "@/lib/teaching/verificationSchemas";
import type { TeacherMemorySnapshot } from "@/lib/teaching/teacherMemorySchemas";
import { readBrowserHardwareProfile } from "@/lib/whiteboard/performanceBudget";
import type { QuizServerVerificationSummary } from "@/components/classroom/futuristic/FuturisticQuizPanel";
import type { InteractiveSimulationId } from "@/lib/simulations/simulationCatalog";
import type { QuizConfidenceLevel } from "@/lib/dashboard/spacedRepetition";
import { evaluateAdaptiveAdjustment } from "@/lib/intelligence/adaptiveEngine";
import { resolvePrerequisitesForChapter } from "@/lib/intelligence/prerequisiteGraph";

import {
  FuturisticHudBar,
  type ClassroomJourneyStage,
} from "@/components/classroom/futuristic/FuturisticHudBar";
import { InteractiveLearningCanvas } from "@/components/classroom/futuristic/InteractiveLearningCanvas";
import {
  PracticeLab,
  WorkedExamplesLab,
} from "@/components/classroom/futuristic/WorkedExamplesAndPractice";
import { FuturisticQuizPanel } from "@/components/classroom/futuristic/FuturisticQuizPanel";
import {
  FuturisticAskMika,
  type AskMikaChatMessage,
} from "@/components/classroom/futuristic/FuturisticAskMika";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Loader2,
  Sparkles,
  Pause,
  Play,
  GraduationCap,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Gauge,
  Lightbulb,
} from "lucide-react";

import { supabase } from "@/lib/supabase";
import {
  findCatalogChapter,
  findCatalogSubject,
  getClassroomCurriculumContext,
} from "@/lib/curriculum/curriculumLookup";
import {
  compareNaturalTopicOrder,
  LessonLanguage,
  normalizeLessonLanguage,
} from "@/lib/curriculum/normalize";

import type {
  Lesson,
  TeachingStep,
} from "@/lib/ai/types";

interface Board {
  id: string;
  name: string;
  slug: string;
}

interface ClassRecord {
  id: string;
  board_id: string;
  class_number: number;
  name: string;
  slug: string;
}

interface Subject {
  id: string;
  name: string;
  slug: string;
}

interface Chapter {
  id: string;
  subject_id: string | null;
  chapter_number: number | null;
  name: string;
  slug: string | null;
  description: string | null;
}

interface Topic {
  id: string;
  chapter_id: string;
  name: string;
  slug: string;
  created_at: string | null;
}

export default function ChapterTopicsPage() {
  const router = useRouter();
  const params = useParams();

  // ======================================================
  // GENERIC ROUTE PARAMETERS
  // ======================================================

  const boardSlug = String(params.boardSlug ?? "");
  const classNumber = String(params.classNumber ?? "");
  const subjectSlug = String(params.subjectSlug ?? "");
  const chapterSlug = String(params.chapterSlug ?? "");

  // ======================================================
  // CURRICULUM DATA
  // ======================================================

  const [board, setBoard] =
    useState<Board | null>(null);

  const [classData, setClassData] =
    useState<ClassRecord | null>(null);

  const [subjectData, setSubjectData] =
    useState<Subject | null>(null);

  const [chapter, setChapter] =
    useState<Chapter | null>(null);

  const [topics, setTopics] =
    useState<Topic[]>([]);

  const [selectedTopicId, setSelectedTopicId] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  // ======================================================
  // DEMO MODE
  // ======================================================

  const [demoMode, setDemoMode] =
    useState(false);

  const [demoTopicSlug, setDemoTopicSlug] =
    useState<string | null>(null);

  const demoCompletionRecorded =
    useRef(false);

  // ======================================================
  // CLASSROOM REFS
  // ======================================================

  const classroomRef =
    useRef<HTMLDivElement | null>(null);

  const speechRunRef =
    useRef(0);

  // ======================================================
  // LESSON STATE
  // ======================================================

  const [lesson, setLesson] =
    useState<Lesson | null>(null);

  const [lessonLoading, setLessonLoading] =
    useState(false);

  const [lessonError, setLessonError] =
    useState("");

  const [mikaVisible, setMikaVisible] =
    useState(false);

  const [currentStep, setCurrentStep] =
    useState(0);

  // ======================================================
  // SPEECH STATE
  // ======================================================

  const [speechLineIndex, setSpeechLineIndex] =
    useState(0);

  const [speechFinished, setSpeechFinished] =
    useState(false);

  const [speechWordIndex, setSpeechWordIndex] =
    useState(0);

  const [speechReplayKey, setSpeechReplayKey] =
    useState(0);

  const [voiceEnabled, setVoiceEnabled] =
    useState(true);

  const [isSpeaking, setIsSpeaking] =
    useState(false);

  const [boardFocus, setBoardFocus] =
    useState<{ x: number; y: number } | null>(null);

  const [boardHighlightSignal, setBoardHighlightSignal] =
    useState<BoardHighlightSignal | null>(null);

  const [stepInteractedMap, setStepInteractedMap] =
    useState<Record<number, boolean>>({});

  const [showCaptions, setShowCaptions] =
    useState(true);

  // Wave 2/3 remediation: explicit confusion requests per step (never strategy rotation counts)
  const [confusionRequestsByStep, setConfusionRequestsByStep] = useState<
    Record<string, number>
  >({});

  // Optional student reasoning capture for in-step Quick Check mistakes
  const [stepCheckReasoning, setStepCheckReasoning] = useState<
    Record<number, string>
  >({});

  // Lifted simulation parameters & continuity snapshot for language switch / Ask Mika preservation
  const [simulationParamsBySim, setSimulationParamsBySim] = useState<
    Record<string, Record<string, number>>
  >({});
  const continuitySnapshotRef = useRef<LessonContinuitySnapshot | null>(null);

  const [showSidebarInLesson, setShowSidebarInLesson] =
    useState(false);

  const [isPaused, setIsPaused] =
    useState(false);

  const isPausedRef = useRef(false);
  const pendingNextLineRef = useRef(false);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const [isFullscreen, setIsFullscreen] =
    useState(false);

  // ======================================================
  // UNDERSTANDING CHECK
  // ======================================================

  const [showUnderstandingCheck, setShowUnderstandingCheck] =
    useState(false);

  const [understandingAnswer, setUnderstandingAnswer] =
    useState<string | null>(null);

  const [understandingResult, setUnderstandingResult] =
    useState(false);

  const [lessonComplete, setLessonComplete] =
    useState(false);

  const [language, setLanguage] = useState<LessonLanguage>("English");

  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizConfidence, setQuizConfidence] = useState<
    Record<number, QuizConfidenceLevel>
  >({});

  const [progressSaveStatus, setProgressSaveStatus] = useState<
    "idle" | "saving" | "saved" | "unauthenticated" | "error"
  >("idle");

  const [earnedReward, setEarnedReward] = useState<{
    score: number;
    total: number;
    xp: number;
    coins: number;
    duplicatePrevented?: boolean;
  } | null>(null);

  const [askInput, setAskInput] = useState("");
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState("");
  const [askMessages, setAskMessages] = useState<AskMikaChatMessage[]>([]);
  const [triedStrategiesByStep, setTriedStrategiesByStep] = useState<
    Record<string, TeachingStrategy[]>
  >({});
  const [failedStrategiesByStep, setFailedStrategiesByStep] = useState<
    Record<string, TeachingStrategy[]>
  >({});
  const [dialogueContextByStep, setDialogueContextByStep] = useState<
    Record<string, DialogueContextInput>
  >({});
  const [mikaRecommendedSim, setMikaRecommendedSim] = useState<{
    stepKey: string;
    id: InteractiveSimulationId;
    title: string;
    prompt: string;
  } | null>(null);
  const [mikaGuidedDemo, setMikaGuidedDemo] = useState<{
    stepKey: string;
    plan: InteractiveDemoPlan;
    stepIndex: number;
  } | null>(null);
  // Key by language-independent topic/chapter identity + step index so mid-lesson language
  // switching (English <-> Hindi <-> Hinglish) preserves tried/failed strategies & launched labs.
  const currentStepStrategyKey = `${selectedTopicId ?? chapterSlug ?? "lesson"}:${currentStep}`;
  const activeMikaRecommendedSim =
    mikaRecommendedSim && mikaRecommendedSim.stepKey === currentStepStrategyKey
      ? mikaRecommendedSim
      : null;
  const activeMikaGuidedDemo =
    mikaGuidedDemo && mikaGuidedDemo.stepKey === currentStepStrategyKey
      ? mikaGuidedDemo
      : null;
  const triedStrategies = triedStrategiesByStep[currentStepStrategyKey] ?? [];
  const failedStrategies = failedStrategiesByStep[currentStepStrategyKey] ?? [];
  const [consecutiveCorrectChecks, setConsecutiveCorrectChecks] = useState(0);
  const [wrongChecksInSession, setWrongChecksInSession] = useState(0);
  const [lastQuizAccuracyPct, setLastQuizAccuracyPct] = useState<number | null>(null);
  // AUDIT-03: Retain server-issued follow-up assessment tokens strictly in React memory
  // (NEVER persisted in browser storage) and track server-side quiz verification state.
  const quizFollowUpTokensRef = useRef<Record<number, string>>({});
  const quizVerifyInFlightRef = useRef(false);
  const [quizServerVerification, setQuizServerVerification] =
    useState<QuizServerVerificationSummary>({ status: "idle" });
  const [askSpeakingActive, setAskSpeakingActive] = useState(false);
  const [lipSyncDriver] = useState(() => new SpeechLipSyncDriver());
  const [failedVideoIds, setFailedVideoIds] = useState<Record<string, true>>({});

  // ======================================================
  // FUTURISTIC CLASSROOM STATE
  // ======================================================

  const [slowMode, setSlowMode] = useState(false);
  const [boardSpeed, setBoardSpeed] = useState<number>(1);
  const [hasBoundaryEvents, setHasBoundaryEvents] = useState(false);
  const [translatingLanguage, setTranslatingLanguage] = useState<LessonLanguage | null>(null);
  const [avatarEngineMode, setAvatarEngineMode] = useState<"3d" | "studio">("3d");
  const [requestedShowcaseId, setRequestedShowcaseId] = useState<
    ShowcaseSampleMeta["id"] | null
  >(null);
  const [activeShowcaseId, setActiveShowcaseId] = useState<
    ShowcaseSampleMeta["id"] | null
  >(null);
  const lessonByLangRef = useRef<Record<string, Partial<Record<LessonLanguage, Lesson>>>>({});
  const langSwitchRunRef = useRef(0);
  const [stepCheckAnswers, setStepCheckAnswers] = useState<Record<number, string>>({});
  const [stepCheckSubmitted, setStepCheckSubmitted] = useState<Record<number, boolean>>({});
  const [classroomTab, setClassroomTab] = useState<
    "concept" | "examples" | "practice"
  >("concept");
  const [requestedTab, setRequestedTab] = useState<
    "examples" | "practice" | "quiz" | null
  >(null);
  const [requestedResumeStep, setRequestedResumeStep] = useState<number | null>(
    null
  );
  const [activeStudentId, setActiveStudentId] = useState<string>("guest");
  const [topicsMobileOpen, setTopicsMobileOpen] = useState(false);
  const [bonusXp, setBonusXp] = useState(0);
  const [exploredSteps, setExploredSteps] = useState<Record<string, true>>({});
  const [mikaBanner, setMikaBanner] = useState<string | null>(null);
  const [studentStats, setStudentStats] = useState<{
    xp: number;
    coins: number;
    streakDays: number;
    completedTopics: string[];
  }>({
    xp: 0,
    coins: 0,
    streakDays: 1,
    completedTopics: [],
  });

  // ======================================================
  // DEMO & PREFERENCE INITIALIZATION
  // ======================================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams(window.location.search);

      setDemoMode(query.get("demo") === "1");
      setDemoTopicSlug(query.get("topic"));
      const rawStep = query.get("resumeStep");
      if (rawStep !== null && /^\d+$/.test(rawStep)) {
        setRequestedResumeStep(Number(rawStep));
      }
      const rawTab = query.get("tab");
      if (rawTab === "examples" || rawTab === "practice" || rawTab === "quiz") {
        setRequestedTab(rawTab);
      }
      const sc = query.get("showcase");
      if (sc && sc in SHOWCASE_SAMPLE_LESSONS) {
        setRequestedShowcaseId(sc as ShowcaseSampleMeta["id"]);
      }

      try {
        const saved = JSON.parse(
          localStorage.getItem("mika_learning_preferences") ?? "{}"
        ) as { language?: string };
        if (saved.language) {
          setLanguage(normalizeLessonLanguage(saved.language));
        }
      } catch {
        // ignore invalid localStorage JSON
      }

      try {
        const usedIds = JSON.parse(
          localStorage.getItem("mika_demo_used_topic_ids") ?? "[]"
        ) as string[];
        const today = new Date().toISOString().slice(0, 10);
        const storedStreak = JSON.parse(
          localStorage.getItem("mika_learning_streak") ?? "{}"
        ) as { lastDate?: string; days?: number };
        let streakDays = Math.max(1, Number(storedStreak.days ?? 1));
        if (storedStreak.lastDate && storedStreak.lastDate !== today) {
          const prevTime = Date.parse(storedStreak.lastDate);
          const nowTime = Date.parse(today);
          const diffDays = Math.round((nowTime - prevTime) / 86_400_000);
          streakDays = diffDays === 1 ? streakDays + 1 : 1;
        }
        localStorage.setItem(
          "mika_learning_streak",
          JSON.stringify({ lastDate: today, days: streakDays })
        );
        setStudentStats((prev) => ({
          ...prev,
          streakDays,
          completedTopics: Array.from(
            new Set([...prev.completedTopics, ...(Array.isArray(usedIds) ? usedIds : [])])
          ),
        }));
      } catch {
        // ignore localStorage errors
      }
    }, 0);

    let cancelled = false;
    async function loadStudentStats() {
      if (demoMode) return;
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
        if (user?.id && !cancelled) {
          setActiveStudentId(user.id);
        }
        const res = await fetch("/api/progress", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const rows = (await res.json().catch(() => null)) as Array<{
          topic_id?: string | null;
          xp?: number | null;
          coins?: number | null;
          completed_at?: string | null;
        }> | null;
        if (!Array.isArray(rows) || cancelled) return;
        const totalXp = rows.reduce((s, r) => s + Number(r.xp ?? 0), 0);
        const totalCoins = rows.reduce((s, r) => s + Number(r.coins ?? 0), 0);
        const completed = rows
          .map((r) => r.topic_id)
          .filter((id): id is string => Boolean(id));
        const uniqueDates = Array.from(
          new Set(
            rows
              .map((r) => (r.completed_at ?? "").slice(0, 10))
              .filter(Boolean)
          )
        );
        setStudentStats((prev) => ({
          xp: totalXp,
          coins: totalCoins,
          streakDays: Math.max(prev.streakDays, uniqueDates.length || 1),
          completedTopics: Array.from(
            new Set([...prev.completedTopics, ...completed])
          ),
        }));
      } catch {
        // silently ignore offline/unauthenticated progress fetch
      }
    }
    void loadStudentStats();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [demoMode]);

  // ======================================================
  // LOAD CURRICULUM
  // ======================================================

  async function loadChapterAndTopics() {
    try {
      setLoading(true);
      setError("");

      // ==================================================
      // 1. FIND BOARD
      // ==================================================

      const {
        data: loadedBoard,
        error: boardError,
      } = await supabase
        .from("boards")
        .select(
          "id, name, slug"
        )
        .eq(
          "slug",
          boardSlug
        )
        .single();

      if (boardError) {
        throw boardError;
      }

      if (!loadedBoard) {
        throw new Error(
          "Board was not found."
        );
      }

      // ==================================================
      // 2. FIND CLASS
      // ==================================================

      const parsedClassNumber =
        Number(classNumber);

      if (
        !Number.isFinite(
          parsedClassNumber
        )
      ) {
        throw new Error(
          "Invalid class number."
        );
      }

      const {
        data: loadedClass,
        error: classError,
      } = await supabase
        .from("classes")
        .select(
          "id, board_id, class_number, name, slug"
        )
        .eq(
          "board_id",
          loadedBoard.id
        )
        .eq(
          "class_number",
          parsedClassNumber
        )
        .single();

      if (classError) {
        throw classError;
      }

      if (!loadedClass) {
        throw new Error(
          `Class ${classNumber} was not found.`
        );
      }

      // ==================================================
      // 3. FIND SUBJECT (WITH VERIFIED CBSE CATALOG FALLBACK)
      // ==================================================

      const catalogSubject =
        boardSlug.toLowerCase() === "cbse"
          ? findCatalogSubject(parsedClassNumber, subjectSlug)
          : null;

      const {
        data: loadedSubjectDb,
        error: subjectError,
      } = await supabase
        .from("subjects")
        .select(
          "id, name, slug"
        )
        .eq(
          "class_id",
          loadedClass.id
        )
        .eq(
          "slug",
          subjectSlug
        )
        .eq(
          "is_active",
          true
        )
        .maybeSingle();

      if (subjectError) {
        throw subjectError;
      }

      const loadedSubject: Subject | null =
        loadedSubjectDb ??
        (catalogSubject && catalogSubject.verificationStatus === "VERIFIED"
          ? {
              id: `catalog-${parsedClassNumber}-${catalogSubject.slug}`,
              name: catalogSubject.name,
              slug: catalogSubject.slug,
            }
          : null);

      if (!loadedSubject) {
        throw new Error(
          "Subject was not found."
        );
      }

      // ==================================================
      // 4. FIND CHAPTER (WITH VERIFIED CBSE CATALOG FALLBACK)
      // ==================================================

      const catalogChapter =
        boardSlug.toLowerCase() === "cbse"
          ? findCatalogChapter(parsedClassNumber, subjectSlug, chapterSlug)
          : null;

      const {
        data: loadedChapterDb,
        error: chapterError,
      } = loadedSubjectDb
        ? await supabase
            .from("chapters")
            .select(
              `
                id,
                subject_id,
                chapter_number,
                name,
                slug,
                description
              `
            )
            .eq(
              "subject_id",
              loadedSubjectDb.id
            )
            .eq(
              "slug",
              chapterSlug
            )
            .maybeSingle()
        : { data: null, error: null };

      if (chapterError) {
        throw chapterError;
      }

      const loadedChapter: Chapter | null =
        loadedChapterDb ??
        (catalogChapter && catalogChapter.verificationStatus === "VERIFIED"
          ? {
              id: `catalog-${parsedClassNumber}-${loadedSubject.slug}-${catalogChapter.slug}`,
              subject_id: loadedSubject.id,
              chapter_number: catalogChapter.chapterNumber,
              name: catalogChapter.name,
              slug: catalogChapter.slug,
              description: catalogChapter.description,
            }
          : null);

      if (!loadedChapter) {
        throw new Error(
          "Chapter was not found."
        );
      }

      // ==================================================
      // 5. FIND TOPICS (WITH VERIFIED CBSE CATALOG FALLBACK)
      // ==================================================

      const {
        data: topicDataDb,
        error: topicError,
      } = loadedChapterDb
        ? await supabase
            .from("topics")
            .select(
              `
                id,
                chapter_id,
                name,
                slug,
                created_at
              `
            )
            .eq(
              "chapter_id",
              loadedChapterDb.id
            )
            .order(
              "created_at",
              {
                ascending: true,
              }
            )
        : { data: [], error: null };

      if (topicError) {
        throw topicError;
      }

      const rawTopics: Topic[] =
        (topicDataDb && topicDataDb.length > 0
          ? topicDataDb
          : catalogChapter && catalogChapter.verificationStatus === "VERIFIED"
            ? catalogChapter.topics
                .filter((t) => t.verificationStatus === "VERIFIED")
                .map((t) => ({
                  id: `catalog-${parsedClassNumber}-${loadedSubject.slug}-${catalogChapter.slug}-${t.slug}`,
                  chapter_id: loadedChapter.id,
                  name: t.name,
                  slug: t.slug,
                  created_at: null,
                }))
            : []) as Topic[];

      const loadedTopics = rawTopics.slice().sort((a, b) =>
        compareNaturalTopicOrder(a.name ?? "", b.name ?? "")
      );

      // ==================================================
      // SAVE DATA
      // ==================================================

      setBoard(
        loadedBoard
      );

      setClassData(
        loadedClass
      );

      setSubjectData(
        loadedSubject
      );

      setChapter(
        loadedChapter
      );

      setTopics(
        loadedTopics
      );

      // ==================================================
      // SELECT FIRST / DEMO TOPIC
      // ==================================================

      if (
        loadedTopics.length > 0
      ) {
        const queryTopicSlug =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("topic")
            : null;
        const targetSlug = demoTopicSlug || queryTopicSlug;
        const requestedTopic = targetSlug
          ? loadedTopics.find(
              (topic) => topic.slug === targetSlug
            )
          : null;

        setSelectedTopicId(
          requestedTopic?.id ??
            loadedTopics[0].id
        );
      } else {
        setSelectedTopicId(
          null
        );
      }
    } catch (err) {
      console.error(
        "Error loading chapter topics:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load this chapter. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (
      !boardSlug ||
      !classNumber ||
      !subjectSlug ||
      !chapterSlug
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void loadChapterAndTopics();
    }, 0);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    boardSlug,
    classNumber,
    subjectSlug,
    chapterSlug,
    demoMode,
    demoTopicSlug,
  ]);

  // ======================================================
  // SELECTED TOPIC
  // ======================================================

  const selectedTopic =
    useMemo(
      () =>
        topics.find(
          (topic) =>
            topic.id ===
            selectedTopicId
        ) ?? null,
      [
        topics,
        selectedTopicId,
      ]
    );

  const curriculumContext = useMemo(() => {
    if (!classData || !subjectData || !chapter) return null;
    return getClassroomCurriculumContext({
      classNumber: classData.class_number,
      subject: subjectData.name,
      chapter: chapter.name,
      topic: selectedTopic?.name || chapter.name,
    });
  }, [classData, subjectData, chapter, selectedTopic]);

  const chapterPrerequisites = useMemo(() => {
    if (!classData || !subjectData || !chapter) return [];
    return resolvePrerequisitesForChapter({
      classNumber: classData.class_number,
      subjectSlug: subjectData.slug,
      chapterSlug: chapter.slug || chapter.id,
      chapterName: chapter.name,
      boardSlug: board?.slug || "cbse",
    });
  }, [classData, subjectData, chapter, board?.slug]);

  const explicitConfusionCount =
    confusionRequestsByStep[currentStepStrategyKey] ?? 0;

  const adaptiveDecision = useMemo(() => {
    const devState =
      typeof window !== "undefined"
        ? readDeviceLearningState(activeStudentId)
        : null;
    const conceptKey =
      classData && subjectData && chapter && selectedTopic
        ? buildTopicCheckpointKey({
            classNumber: classData.class_number,
            subjectSlug: subjectData.slug,
            chapterSlug: chapter.slug || chapter.id,
            topicSlug: selectedTopic.slug,
          })
        : null;
    const repeatedOnTopic =
      devState && conceptKey
        ? devState.mistakeBank
            .filter(
              (m) =>
                buildTopicCheckpointKey({
                  classNumber: m.classNumber,
                  subjectSlug: m.subjectSlug,
                  chapterSlug: m.chapterSlug,
                  topicSlug: m.topicSlug,
                }) === conceptKey
            )
            .reduce((max, m) => Math.max(max, m.timesMissed), 0)
        : 0;
    const preferredStrategies = devState ? getPreferredStrategies(devState) : [];

    return evaluateAdaptiveAdjustment({
      consecutiveCorrectChecks,
      wrongChecksInSession,
      confusionRequestsInStep: explicitConfusionCount,
      recentQuizAccuracyPct: lastQuizAccuracyPct,
      repeatedMistakeCountOnTopic: repeatedOnTopic,
      preferredStrategies,
    });
  }, [
    activeStudentId,
    classData,
    subjectData,
    chapter,
    selectedTopic,
    consecutiveCorrectChecks,
    wrongChecksInSession,
    explicitConfusionCount,
    lastQuizAccuracyPct,
  ]);

  // ======================================================
  // RESET CLASSROOM
  // ======================================================

  function resetClassroomState() {
    stopSpeaking();

    speechRunRef.current += 1;
    langSwitchRunRef.current += 1;
    demoCompletionRecorded.current = false;

    setIsSpeaking(false);
    setTranslatingLanguage(null);

    setLesson(null);

    setLessonError("");

    setCurrentStep(0);

    setSpeechLineIndex(0);

    setSpeechFinished(false);

    setSpeechWordIndex(0);

    setIsPaused(false);

    setShowUnderstandingCheck(
      false
    );

    setUnderstandingAnswer(
      null
    );

    setUnderstandingResult(
      false
    );

    setLessonComplete(
      false
    );

    setMikaVisible(
      false
    );

    setQuizAnswers({});
    setQuizConfidence({});
    setStepCheckAnswers({});
    setStepCheckSubmitted({});
    setActiveShowcaseId(null);
    setProgressSaveStatus("idle");
    setEarnedReward(null);
    setClassroomTab("concept");
    setMikaBanner(null);
    setAskMessages([]);
    setTriedStrategiesByStep({});
    setFailedStrategiesByStep({});
    setDialogueContextByStep({});
    setConfusionRequestsByStep({});
    setStepCheckReasoning({});
    setSimulationParamsBySim({});
    continuitySnapshotRef.current = null;
    setConsecutiveCorrectChecks(0);
    setWrongChecksInSession(0);
    setLastQuizAccuracyPct(null);
    quizFollowUpTokensRef.current = {};
    quizVerifyInFlightRef.current = false;
    setQuizServerVerification({ status: "idle" });
    setAskError("");
    setAskInput("");
    setAskSpeakingActive(false);
    stopSpeaking();
    lipSyncDriver.stop();
  }

  const currentTopicIndex = useMemo(
    () => topics.findIndex((t) => t.id === selectedTopicId),
    [topics, selectedTopicId]
  );

  const prevTopic =
    currentTopicIndex > 0 ? topics[currentTopicIndex - 1] : null;

  const nextTopic =
    currentTopicIndex >= 0 && currentTopicIndex < topics.length - 1
      ? topics[currentTopicIndex + 1]
      : null;

  function splitSpeechLines(speechText: string | undefined): string[] {
    if (!speechText) return [];
    return speechText
      .split(/(?<=[.!?।])\s+/)
      .map((l) => l.trim())
      .filter(Boolean);
  }

  function applySeamlessTranslatedLesson(
    nextLesson: Lesson,
    targetLang: LessonLanguage,
    savedStep: number,
    savedLineIndex: number
  ) {
    const snapshot = continuitySnapshotRef.current;
    const restored = snapshot
      ? restoreLessonContinuitySnapshot(
          snapshot,
          nextLesson.teachingSteps?.length ?? 1
        )
      : null;
    const safeStepIndex = restored
      ? restored.stepIndex
      : nextLesson.teachingSteps?.length
        ? Math.min(savedStep, nextLesson.teachingSteps.length - 1)
        : 0;
    const targetStepLines = splitSpeechLines(
      nextLesson.teachingSteps?.[safeStepIndex]?.teacherSpeech
    );
    const safeLineIndex =
      targetStepLines.length > 0
        ? Math.min(savedLineIndex, targetStepLines.length - 1)
        : 0;

    setLesson(nextLesson);
    setCurrentStep(safeStepIndex);
    if (restored) {
      setClassroomTab(restored.classroomTab);
      setSimulationParamsBySim(restored.simulationParamsBySim);
    }
    setSpeechLineIndex(safeLineIndex);
    setSpeechWordIndex(0);
    setSpeechFinished(false);
    setHasBoundaryEvents(false);
    if (voiceEnabled && !isPausedRef.current) {
      setSpeechReplayKey((k) => k + 1);
    }
    const langDisplay =
      targetLang === "Hindi" ? "हिंदी" : targetLang === "Hinglish" ? "Hinglish" : "English";
    setMikaBanner(`Continuing smoothly in ${langDisplay} from Step ${safeStepIndex + 1}.`);
  }

  async function translateActiveLessonSeamlessly(
    nextLang: LessonLanguage,
    prevLang: LessonLanguage,
    activeLesson: Lesson,
    savedStep: number,
    savedLineIndex: number
  ) {
    if (!selectedTopic || !chapter || !subjectData || !classData) return;

    const topicCache = lessonByLangRef.current[selectedTopic.id] ?? {};
    if (topicCache[nextLang]) {
      applySeamlessTranslatedLesson(
        topicCache[nextLang]!,
        nextLang,
        savedStep,
        savedLineIndex
      );
      return;
    }

    const switchId = ++langSwitchRunRef.current;
    const activeTopicId = selectedTopic.id;
    const topicKey = `${subjectData.slug}:${chapter.slug || chapter.id}:${selectedTopic.slug}`;
    setTranslatingLanguage(nextLang);

    try {
      const response = await fetch("/api/lesson/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classNumber: classData.class_number,
          subject: subjectData.name,
          subjectSlug: subjectData.slug,
          chapter: chapter.name,
          chapterSlug: chapter.slug || undefined,
          topic: selectedTopic.name,
          topicSlug: selectedTopic.slug,
          demo: demoMode,
          topicKey: demoMode ? topicKey : undefined,
          targetLanguage: nextLang,
          sourceLesson: activeLesson,
        }),
      });

      if (langSwitchRunRef.current !== switchId || selectedTopicId !== activeTopicId) {
        return;
      }

      const payload = (await response.json().catch(() => null)) as {
        lesson?: Lesson;
        error?: string;
      } | null;

      if (!response.ok || !payload?.lesson?.teachingSteps?.length) {
        throw new Error(payload?.error || "Unable to switch language right now.");
      }

      lessonByLangRef.current[activeTopicId] = {
        ...(lessonByLangRef.current[activeTopicId] ?? {}),
        [prevLang]: activeLesson,
        [nextLang]: payload.lesson,
      };

      applySeamlessTranslatedLesson(
        payload.lesson,
        nextLang,
        savedStep,
        savedLineIndex
      );
    } catch {
      if (langSwitchRunRef.current === switchId) {
        setLanguage(prevLang);
        setMikaBanner(
          `Could not switch to ${nextLang} right now — continuing cleanly in ${prevLang}.`
        );
      }
    } finally {
      if (langSwitchRunRef.current === switchId) {
        setTranslatingLanguage(null);
      }
    }
  }

  const chapterShowcase = useMemo(() => {
    if (!classData || !chapter) return null;
    return findShowcaseSampleForChapter(
      classData.class_number,
      chapter.slug || chapter.name
    );
  }, [classData, chapter]);

  function startShowcaseSample(sample: ShowcaseSampleMeta, targetLang: LessonLanguage = language) {
    const initialLesson = getShowcaseLessonForLanguage(sample, targetLang);
    if (selectedTopic) {
      lessonByLangRef.current[selectedTopic.id] = {
        English: sample.lesson,
        Hindi: sample.hindiLesson,
        Hinglish: sample.hinglishLesson,
      };
    }
    setActiveShowcaseId(sample.id);
    setLessonError("");
    setLessonLoading(false);
    setLesson(initialLesson);
    setMikaVisible(true);
    setCurrentStep(0);
    setSpeechLineIndex(0);
    setSpeechWordIndex(0);
    setSpeechFinished(false);
    setIsPaused(false);
    setShowUnderstandingCheck(false);
    setLessonComplete(false);
    setQuizAnswers({});
    setStepCheckAnswers({});
    setStepCheckSubmitted({});
    setMikaBanner(`Studio 3D Sample Active • ${sample.subject}: ${sample.chapter}`);
  }

  useEffect(() => {
    if (!requestedShowcaseId || !selectedTopic || mikaVisible || lesson) return;
    const sample = SHOWCASE_SAMPLE_LESSONS[requestedShowcaseId];
    if (!sample) return;
    const timer = window.setTimeout(() => {
      startShowcaseSample(sample, language);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedShowcaseId, selectedTopic, mikaVisible, lesson]);

  function changeTeachingLanguage(nextLang: LessonLanguage) {
    const prevLang = language;
    if (nextLang === prevLang) return;

    stopSpeaking();
    lipSyncDriver.stop();
    speechRunRef.current += 1;
    setIsSpeaking(false);
    setAskSpeakingActive(false);

    setLanguage(nextLang);
    try {
      const existing = JSON.parse(
        localStorage.getItem("mika_learning_preferences") ?? "{}"
      ) as Record<string, unknown>;
      localStorage.setItem(
        "mika_learning_preferences",
        JSON.stringify({ ...existing, language: nextLang })
      );
    } catch {
      // ignore localStorage failure
    }

    if (mikaVisible && lesson && !lessonLoading) {
      continuitySnapshotRef.current = createLessonContinuitySnapshot({
        topicId: selectedTopic?.id ?? "topic",
        stepIndex: currentStep,
        language: nextLang,
        classroomTab,
        adaptiveMode: adaptiveDecision.mode,
        isPaused: isPausedRef.current,
        askMikaOpen: askMessages.length > 0,
        simulationParamsBySim,
      });
      if (activeShowcaseId) {
        const sample = SHOWCASE_SAMPLE_LESSONS[activeShowcaseId];
        const target = getShowcaseLessonForLanguage(sample, nextLang);
        applySeamlessTranslatedLesson(
          target,
          nextLang,
          currentStep,
          speechLineIndex
        );
        return;
      }
      void translateActiveLessonSeamlessly(
        nextLang,
        prevLang,
        lesson,
        currentStep,
        speechLineIndex
      );
    }
  }

  function jumpToAdjacentTopic(target: Topic | null) {
    if (!target) return;
    resetClassroomState();
    setSelectedTopicId(target.id);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("topic", target.slug);
      window.history.replaceState({}, "", url.toString());
    }
  }

  // ======================================================
  // SELECT TOPIC
  // ======================================================

  function handleTopicSelect(
    topicId: string
  ) {
    resetClassroomState();

    const chosen = topics.find((t) => t.id === topicId);
    setSelectedTopicId(
      (current) => {
        const nextId = current === topicId ? null : topicId;
        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          if (nextId && chosen) {
            url.searchParams.set("topic", chosen.slug);
          } else {
            url.searchParams.delete("topic");
          }
          window.history.replaceState({}, "", url.toString());
        }
        return nextId;
      }
    );
  }

  // ======================================================
  // DEMO COMPLETION
  // ======================================================

  useEffect(() => {
    if (
      !demoMode ||
      !lessonComplete ||
      demoCompletionRecorded.current
    ) {
      return;
    }

    const countKey =
      "mika_demo_completed_topics";

    const usedKey =
      "mika_demo_used_topic_ids";

    const count =
      Number(
        localStorage.getItem(
          countKey
        ) ?? "0"
      );

    let used: string[] = [];

    try {
      used =
        JSON.parse(
          localStorage.getItem(
            usedKey
          ) ?? "[]"
        ) as string[];
    } catch {
      used = [];
    }

    if (
      selectedTopic &&
      !used.includes(
        selectedTopic.id
      )
    ) {
      const nextCount =
        Math.min(
          count + 1,
          3
        );

      localStorage.setItem(
        countKey,
        String(nextCount)
      );

      localStorage.setItem(
        usedKey,
        JSON.stringify([
          ...used,
          selectedTopic.id,
        ])
      );
    }

    demoCompletionRecorded.current =
      true;
  }, [
    demoMode,
    lessonComplete,
    selectedTopic,
  ]);

  // ======================================================
  // START MIKA LESSON
  // ======================================================

  async function startLearning() {
    await loadTopicLesson(language, false);
  }

  async function loadTopicLesson(
    targetLanguage: LessonLanguage,
    preserveStep: boolean
  ) {
    const savedStepIndex = preserveStep ? currentStep : 0;
    stopSpeaking();

    speechRunRef.current += 1;

    setIsSpeaking(false);
    setHasBoundaryEvents(false);

    if (
      !selectedTopic ||
      !chapter ||
      !board ||
      !classData ||
      !subjectData
    ) {
      return;
    }

    // ==================================================
    // DEMO LIMIT
    // ==================================================

    if (demoMode) {
      const count =
        Number(
          localStorage.getItem(
            "mika_demo_completed_topics"
          ) ?? "0"
        );

      let used: string[] = [];

      try {
        used =
          JSON.parse(
            localStorage.getItem(
              "mika_demo_used_topic_ids"
            ) ?? "[]"
          ) as string[];
      } catch {
        used = [];
      }

      if (count >= 3) {
        router.push(
          "/login?reason=demo-complete"
        );

        return;
      }

      if (
        used.includes(
          selectedTopic.id
        )
      ) {
        setLessonError(
          "You have already completed this free topic. Choose another topic from the demo picker."
        );

        return;
      }
    }

    try {
      setLessonLoading(
        true
      );

      setLessonError("");

      setLesson(null);

      setMikaVisible(
        true
      );

      setCurrentStep(
        preserveStep ? savedStepIndex : 0
      );

      setSpeechLineIndex(
        0
      );

      setSpeechFinished(
        false
      );

      setSpeechWordIndex(
        0
      );

      setIsPaused(
        false
      );

      setShowUnderstandingCheck(
        false
      );

      setUnderstandingAnswer(
        null
      );

      setUnderstandingResult(
        false
      );

      setLessonComplete(
        false
      );

      const topicKey = `${subjectData.slug}:${chapter.slug || chapter.id}:${selectedTopic.slug}`;

      if (demoMode) {
        const demoRes = await fetch("/api/demo/session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ topicKey }),
        });

        if (!demoRes.ok) {
          const demoErr = await demoRes.json().catch(() => null);
          if (demoRes.status === 403) {
            router.push("/login?reason=demo-complete");
            return;
          }
          throw new Error(
            demoErr?.error || "Unable to start free demo lesson."
          );
        }
      }

      // ==================================================
      // CALL GENERIC LESSON API
      // ==================================================

      const response =
        await fetch(
          "/api/lesson",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            body: JSON.stringify({
              board:
                board.name,

              boardSlug:
                board.slug,

              className:
                classData.name,

              classNumber:
                classData.class_number,

              subject:
                subjectData.name,

              subjectSlug:
                subjectData.slug,

              chapter:
                chapter.name,

              chapterSlug:
                chapter.slug || undefined,

              topic:
                selectedTopic.name,

              topicSlug:
                selectedTopic.slug,

              demo: demoMode,

              topicKey: demoMode ? topicKey : undefined,

              language: targetLanguage,
            }),
          }
        );

      const rawBody = await response.text();
      let data: (Lesson & { error?: string }) | null = null;
      if (rawBody) {
        try {
          data = JSON.parse(rawBody) as Lesson & { error?: string };
        } catch {
          data = null;
        }
      }

      if (!response.ok || !data || !Array.isArray(data.teachingSteps)) {
        if (response.status === 401) {
          throw new Error(
            "Please sign in to start this lesson, or try a free lesson from Try Mika Free."
          );
        }
        throw new Error(
          data?.error ||
            "Lesson service is temporarily busy. Please tap Try Again in a moment."
        );
      }

      const nextLesson = data as Lesson;
      lessonByLangRef.current[selectedTopic.id] = {
        ...(lessonByLangRef.current[selectedTopic.id] ?? {}),
        [targetLanguage]: nextLesson,
      };
      if (preserveStep && nextLesson.teachingSteps?.length) {
        setCurrentStep(
          Math.min(savedStepIndex, nextLesson.teachingSteps.length - 1)
        );
      } else if (typeof window !== "undefined") {
        if (
          requestedResumeStep !== null &&
          requestedResumeStep >= 0 &&
          requestedResumeStep < (nextLesson.teachingSteps?.length ?? 0)
        ) {
          setCurrentStep(requestedResumeStep);
          setRequestedResumeStep(null);
        } else {
          // Restore previously visited step on accidental reload when available
          try {
            const savedPos = Number(
              sessionStorage.getItem(`mika_step_${chapter.slug}_${selectedTopic.slug}`)
            );
            if (
              Number.isInteger(savedPos) &&
              savedPos > 0 &&
              savedPos < nextLesson.teachingSteps.length
            ) {
              setCurrentStep(savedPos);
            }
          } catch {
            // ignore sessionStorage error
          }
        }
        if (requestedTab === "quiz") {
          setShowUnderstandingCheck(true);
          setRequestedTab(null);
        } else if (
          requestedTab === "examples" &&
          ((nextLesson.detailedExamples?.length ?? 0) > 0 ||
            (nextLesson.examples?.length ?? 0) > 0)
        ) {
          setClassroomTab("examples");
          setRequestedTab(null);
        } else if (
          requestedTab === "practice" &&
          (nextLesson.practice?.length ?? 0) > 0
        ) {
          setClassroomTab("practice");
          setRequestedTab(null);
        }
      }
      setLesson(nextLesson);
    } catch (err) {
      console.warn(
        "Mika lesson load warning:",
        err instanceof Error ? err.message : err
      );

      setLessonError(
        err instanceof Error
          ? err.message
          : "Unable to start the lesson."
      );
    } finally {
      setLessonLoading(
        false
      );
    }
  }

  // ======================================================
  // CURRENT TEACHING STEP
  // ======================================================

  const currentTeachingStep:
    TeachingStep | null =
    lesson?.teachingSteps?.[
      currentStep
    ] ?? null;

  const totalSteps =
    lesson?.teachingSteps
      ?.length ?? 0;

  const isLastTeachingStep =
    totalSteps > 0 &&
    currentStep ===
      totalSteps - 1;

  // ======================================================
  // FINAL UNDERSTANDING QUESTION
  // ======================================================

  const understandingStep:
    TeachingStep | null =
    lesson?.teachingSteps
      ?.slice()
      .reverse()
      .find(
        (step) =>
          Boolean(
            step.question
          )
      ) ?? null;

  // ======================================================
  // SPEECH LINES
  // ======================================================

  const speechLines =
    currentTeachingStep
      ?.teacherSpeech
      ? currentTeachingStep.teacherSpeech
          .split(
            /(?<=[.!?।])\s+/
          )
          .map(
            (line) =>
              line.trim()
          )
          .filter(Boolean)
      : [];

  const currentSpeechLine =
    speechLines[
      speechLineIndex
    ] ??
    currentTeachingStep
      ?.teacherSpeech ??
    "";

  const speechTokens =
    currentSpeechLine.split(
      /(\s+)/
    );

  const matchedStepVideo = useMemo(
    () =>
      findLessonStepVideo({
        classNumber: classData?.class_number ?? Number(classNumber),
        subject: subjectData?.slug ?? subjectData?.name ?? subjectSlug,
        chapter: chapter?.slug ?? chapter?.name ?? chapterSlug,
        topic: selectedTopic?.slug ?? selectedTopic?.name,
        stepIndex: currentStep,
        language,
        teacherSpeech: currentTeachingStep?.teacherSpeech,
      }),
    [
      classData?.class_number,
      classNumber,
      subjectData?.slug,
      subjectData?.name,
      subjectSlug,
      chapter?.slug,
      chapter?.name,
      chapterSlug,
      selectedTopic?.slug,
      selectedTopic?.name,
      currentStep,
      language,
      currentTeachingStep?.teacherSpeech,
    ]
  );

  const stepHasStudioVideo = Boolean(
    matchedStepVideo && !failedVideoIds[matchedStepVideo.id]
  );

  const showStudioVideoStage = Boolean(
    stepHasStudioVideo &&
      !showUnderstandingCheck &&
      !lessonComplete &&
      !askLoading &&
      askInput.trim().length === 0 &&
      !askSpeakingActive
  );

  // ======================================================
  // FULLSCREEN
  // ======================================================

  async function toggleFullscreen() {
    if (
      typeof document ===
      "undefined"
    ) {
      return;
    }

    try {
      if (
        !document.fullscreenElement
      ) {
        await classroomRef.current?.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch (err) {
      console.error(
        "Fullscreen error:",
        err
      );
    }
  }

  useEffect(() => {
    const handleFullscreenChange =
      () => {
        setIsFullscreen(
          Boolean(
            document.fullscreenElement
          )
        );
      };

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  // ======================================================
  // CLEANUP SPEECH
  // ======================================================

  useEffect(() => {
    return () => {
      stopSpeaking();
      lipSyncDriver.stop();

      speechRunRef.current += 1;
    };
  }, [lipSyncDriver]);

  // ======================================================
  // MIKA SPEECH
  // ======================================================

  useEffect(() => {
    if (
      stepHasStudioVideo ||
      !lesson ||
      !currentTeachingStep ||
      !voiceEnabled ||
      showUnderstandingCheck ||
      lessonComplete ||
      speechLines.length === 0
    ) {
      return;
    }

    const runId =
      ++speechRunRef.current;

    const line =
      currentSpeechLine;

    if (!line) {
      return;
    }

    const startTimer = window.setTimeout(() => {
      if (speechRunRef.current !== runId) {
        return;
      }

      setSpeechFinished(false);
      setSpeechWordIndex(0);
      setHasBoundaryEvents(false);
      setIsSpeaking(false);

      void speak(
        line,
        {
          lang: resolveSpeechLangForLessonLanguage(language, line),
          rate: slowMode ? 0.76 : boardSpeed >= 1.2 ? 1.15 : 0.96,
          onStart: () => {
            if (speechRunRef.current === runId) {
              lipSyncDriver.start(line, slowMode ? 0.76 : 0.96);
              setIsSpeaking(true);
            }
          },
          onPause: () => {
            if (speechRunRef.current === runId) {
              lipSyncDriver.pause();
            }
          },
          onResume: () => {
            if (speechRunRef.current === runId) {
              lipSyncDriver.resume();
            }
          },
          onBoundary: (
            event
          ) => {
            if (
              speechRunRef.current !==
              runId ||
              isPausedRef.current
            ) {
              return;
            }

            const charIndex =
              event.charIndex ??
              0;

            setHasBoundaryEvents(true);
            lipSyncDriver.onBoundary(charIndex);

            const before =
              line.slice(
                0,
                charIndex
              );

            const wordIndex =
              before.trim()
                ? before
                    .trim()
                    .split(
                      /\s+/
                    ).length - 1
                : 0;

            setSpeechWordIndex(
              Math.max(
                0,
                wordIndex
              )
            );
          },

          onEnd: () => {
            if (
              speechRunRef.current !==
              runId
            ) {
              return;
            }

            if (isPausedRef.current) {
              pendingNextLineRef.current = true;
              return;
            }

            lipSyncDriver.stop();
            setIsSpeaking(
              false
            );

            setSpeechWordIndex(
              Math.max(
                0,
                line
                  .trim()
                  .split(
                    /\s+/
                  ).length - 1
              )
            );

            if (
              speechLineIndex >=
              speechLines.length - 1
            ) {
              setSpeechFinished(
                true
              );

              return;
            }

            window.setTimeout(
              () => {
                if (
                  speechRunRef.current !==
                    runId ||
                  isPausedRef.current
                ) {
                  if (isPausedRef.current && speechRunRef.current === runId) {
                    pendingNextLineRef.current = true;
                  }
                  return;
                }

                setSpeechLineIndex(
                  (index) =>
                    index + 1
                );

                setSpeechWordIndex(
                  0
                );
              },
              250
            );
          },
        }
      );
    }, 0);

    return () => {
      window.clearTimeout(startTimer);

      speechRunRef.current +=
        1;

      stopSpeaking();
      lipSyncDriver.stop();

      setIsSpeaking(
        false
      );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    lesson,
    stepHasStudioVideo,
    currentTeachingStep,
    currentSpeechLine,
    speechLineIndex,
    speechLines.length,
    voiceEnabled,
    slowMode,
    boardSpeed,
    speechReplayKey,
    showUnderstandingCheck,
    lessonComplete,
  ]);

  // ======================================================
  // PAUSE / RESUME
  // ======================================================

  useEffect(() => {
    if (
      typeof window ===
      "undefined"
    ) {
      return;
    }

    if (!isSpeaking) {
      return;
    }

    if (isPaused) {
      pauseSpeaking();
      lipSyncDriver.pause();
    } else {
      if (pendingNextLineRef.current) {
        pendingNextLineRef.current = false;
        setSpeechLineIndex((index) => index + 1);
        setSpeechWordIndex(0);
        setHasBoundaryEvents(false);
      } else {
        resumeSpeaking();
        lipSyncDriver.resume();
      }
    }
  }, [
    isPaused,
    isSpeaking,
    lipSyncDriver,
  ]);

  // ======================================================
  // VOICE TOGGLE
  // ======================================================

  function toggleVoice() {
    if (
      voiceEnabled
    ) {
      stopSpeaking();
      lipSyncDriver.stop();
      setAskSpeakingActive(false);

      speechRunRef.current +=
        1;

      setIsSpeaking(
        false
      );

      setVoiceEnabled(
        false
      );

      return;
    }

    setVoiceEnabled(
      true
    );
  }

  // ======================================================
  // REPLAY SPEECH
  // ======================================================

  function replaySpeech() {
    if (!currentSpeechLine) {
      return;
    }

    stopSpeaking();
    lipSyncDriver.stop();

    speechRunRef.current +=
      1;

    setSpeechLineIndex(0);
    setSpeechWordIndex(0);
    setHasBoundaryEvents(false);
    setSpeechFinished(false);
    setIsPaused(false);
    setSpeechReplayKey((key) => key + 1);
    setMikaBanner("Repeating this step cleanly from the start!");
  }

  function toggleSlowMode() {
    setSlowMode((prev) => {
      const next = !prev;
      setBoardSpeed(next ? 0.75 : 1);
      setMikaBanner(
        next
          ? "Slow Explanation Mode (0.75x) is ON — take your time!"
          : "Normal Explanation Speed restored."
      );
      return next;
    });
  }

  function handleBoardSpeedChange(nextSpeed: number) {
    setBoardSpeed(nextSpeed);
    setSlowMode(nextSpeed < 0.9);
  }

  function awardExplorationXp(amount: number, reason: string, stepKey?: string) {
    if (stepKey) {
      if (exploredSteps[stepKey]) {
        setMikaBanner(reason);
        return;
      }
      setExploredSteps((prev) => ({ ...prev, [stepKey]: true }));
    }
    setBonusXp((prev) => prev + amount);
    setMikaBanner(`${reason} (+${amount} XP)`);
  }

  // ======================================================
  // NEXT STEP
  // ======================================================

  function nextStep() {
    if (!lesson) {
      return;
    }

    stopSpeaking();
    lipSyncDriver.stop();
    setAskSpeakingActive(false);
    setIsSpeaking(false);

    const total =
      lesson.teachingSteps
        ?.length ?? 0;

    if (total === 0) {
      setLessonComplete(
        true
      );

      return;
    }

    if (
      currentStep <
      total - 1
    ) {
      setCurrentStep(
        (step) =>
          step + 1
      );

      setSpeechLineIndex(
        0
      );

      setSpeechWordIndex(
        0
      );

      setSpeechFinished(
        false
      );

      setIsPaused(
        false
      );

      return;
    }

    setShowUnderstandingCheck(
      true
    );

    setUnderstandingAnswer(
      null
    );

    setUnderstandingResult(
      false
    );
  }

  // ======================================================
  // AUTOMATIC TEACHING PROGRESSION
  // ======================================================

  const stepEnteredAtRef = useRef<number>(0);

  useEffect(() => {
    stepEnteredAtRef.current = Date.now();
  }, [lesson?.title, currentStep]);

  // Safe keyboard ergonomics (ignored while typing inside inputs)
  useEffect(() => {
    if (!lesson || !mikaVisible) return;
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!e.altKey) return;
      if (e.key === "ArrowRight" && !showUnderstandingCheck && !lessonComplete) {
        e.preventDefault();
        nextStep();
      } else if (
        e.key === "ArrowLeft" &&
        !showUnderstandingCheck &&
        !lessonComplete &&
        currentStep > 0
      ) {
        e.preventDefault();
        stopSpeaking();
        lipSyncDriver.stop();
        setIsSpeaking(false);
        setCurrentStep((s) => Math.max(0, s - 1));
        setSpeechLineIndex(0);
        setSpeechWordIndex(0);
        setSpeechFinished(false);
      } else if (e.key.toLowerCase() === "p" && !showUnderstandingCheck && !lessonComplete) {
        e.preventDefault();
        setIsPaused((prev) => {
          const next = !prev;
          if (next) pauseSpeaking();
          else resumeSpeaking();
          return next;
        });
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson, mikaVisible, currentStep, showUnderstandingCheck, lessonComplete]);

  useEffect(() => {
    if (
      !lesson ||
      !currentTeachingStep ||
      !speechFinished ||
      !voiceEnabled ||
      isPaused ||
      showUnderstandingCheck ||
      lessonComplete
    ) {
      return;
    }

    // Never rush past the visual board drawing if browser TTS ends early or lacks voices
    const stepLineCount = Math.max(1, speechLines.length);
    const minVisualDwellMs = Math.max(6500, stepLineCount * 2200);
    const elapsedMs = stepEnteredAtRef.current > 0 ? Date.now() - stepEnteredAtRef.current : 0;
    const delayMs = Math.max(650, minVisualDwellMs - elapsedMs);

    const timer =
      window.setTimeout(
        () => {
          if (
            isLastTeachingStep
          ) {
            setShowUnderstandingCheck(
              true
            );

            setUnderstandingAnswer(
              null
            );

            setUnderstandingResult(
              false
            );

            return;
          }

          setCurrentStep(
            (step) =>
              step + 1
          );

          setSpeechLineIndex(
            0
          );

          setSpeechWordIndex(
            0
          );

          setSpeechFinished(
            false
          );
        },
        delayMs
      );

    return () =>
      window.clearTimeout(
        timer
      );
  }, [
    lesson,
    currentTeachingStep,
    speechFinished,
    speechLines.length,
    voiceEnabled,
    isPaused,
    showUnderstandingCheck,
    lessonComplete,
    isLastTeachingStep,
  ]);

  // ======================================================
  // PERSIST PROGRESS & ASK MIKA
  // ======================================================

  useEffect(() => {
    if (!chapter?.slug || !selectedTopic?.slug || !lesson) return;
    try {
      sessionStorage.setItem(
        `mika_step_${chapter.slug}_${selectedTopic.slug}`,
        String(currentStep)
      );
    } catch {
      // ignore sessionStorage errors
    }
    if (!demoMode && !lessonComplete && classData && subjectData) {
      recordLessonCheckpoint(activeStudentId, {
        boardSlug: board?.slug || "cbse",
        classNumber: classData.class_number,
        subjectSlug: subjectData.slug,
        subjectName: subjectData.name,
        chapterSlug: chapter.slug || chapter.id,
        chapterName: chapter.name,
        topicSlug: selectedTopic.slug,
        topicName: selectedTopic.name,
        stepIndex: currentStep,
        totalSteps: lesson.teachingSteps?.length || 1,
        language,
      });
    }
  }, [
    chapter?.slug,
    chapter?.id,
    chapter?.name,
    selectedTopic?.slug,
    selectedTopic?.name,
    lesson,
    currentStep,
    demoMode,
    lessonComplete,
    classData,
    subjectData,
    board?.slug,
    activeStudentId,
    language,
  ]);

  useEffect(() => {
    if (demoMode || !lesson || lessonLoading || isPaused || lessonComplete) {
      return;
    }
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      addRecordedStudySeconds(activeStudentId, 5, {
        subjectSlug: subjectData?.slug,
      });
    }, 5000);
    return () => window.clearInterval(interval);
  }, [demoMode, lesson, lessonLoading, isPaused, lessonComplete, activeStudentId, subjectData?.slug]);

  async function persistStudentProgress(score: number, totalQuestions: number) {
    if (progressSaveStatus === "saving") return;

    const safeTotal = Math.max(1, totalQuestions);
    const safeScore = Math.min(Math.max(0, score), safeTotal);
    const xp = Math.max(10, safeScore * 15 + 10);
    const coins = Math.max(5, safeScore * 5 + 5);
    setEarnedReward({ score: safeScore, total: safeTotal, xp, coins });

    if (demoMode || !selectedTopic || !chapter || !subjectData || !classData) {
      return;
    }

    setProgressSaveStatus("saving");
    try {
      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: String(classData.class_number),
          subject_id: subjectData.name,
          chapter_id: chapter.name,
          topic_id: selectedTopic.slug,
          lesson_title: selectedTopic.name,
          score: safeScore,
          total_questions: safeTotal,
          xp,
          coins,
        }),
      });

      if (res.status === 401) {
        setProgressSaveStatus("unauthenticated");
        return;
      }

      if (!res.ok) {
        setProgressSaveStatus("error");
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        duplicatePrevented?: boolean;
        xpAwarded?: number;
        coinsAwarded?: number;
      } | null;

      if (payload?.duplicatePrevented) {
        setEarnedReward({
          score: safeScore,
          total: safeTotal,
          xp: payload.xpAwarded ?? 0,
          coins: payload.coinsAwarded ?? 0,
          duplicatePrevented: true,
        });
      }

      setProgressSaveStatus("saved");
      if (classData && subjectData && chapter && selectedTopic) {
        clearTopicCheckpoint(activeStudentId, {
          classNumber: classData.class_number,
          subjectSlug: subjectData.slug,
          chapterSlug: chapter.slug || chapter.id,
          topicSlug: selectedTopic.slug,
        });
      }
      setStudentStats((prev) => ({
        xp: prev.xp + (payload?.xpAwarded ?? (payload?.duplicatePrevented ? 0 : xp)),
        coins: prev.coins + (payload?.coinsAwarded ?? (payload?.duplicatePrevented ? 0 : coins)),
        streakDays: prev.streakDays,
        completedTopics: selectedTopic
          ? Array.from(new Set([...prev.completedTopics, selectedTopic.slug, selectedTopic.id]))
          : prev.completedTopics,
      }));
    } catch {
      setProgressSaveStatus("error");
    }
  }

  async function sendAskMikaPrompt(
    rawQuestion: string,
    options?: {
      strategy?: TeachingStrategy;
      explicitConfusion?: boolean;
      extraFailedStrategy?: TeachingStrategy;
      misconceptionContext?: {
        question: string;
        studentAnswer: string;
        correctAnswer: string;
        isCorrect?: boolean;
        confidence?: QuizConfidenceLevel;
        studentReasoning?: string;
        assessmentToken?: string;
      };
    }
  ) {
    const question = rawQuestion.trim();
    if (!question || !selectedTopic || !chapter || !subjectData || !classData) {
      return;
    }

    if (options?.explicitConfusion || detectConfusionSignal(question)) {
      setConfusionRequestsByStep((prev) => ({
        ...prev,
        [currentStepStrategyKey]: (prev[currentStepStrategyKey] ?? 0) + 1,
      }));
    }

    continuitySnapshotRef.current = createLessonContinuitySnapshot({
      topicId: selectedTopic.id,
      stepIndex: currentStep,
      language,
      classroomTab,
      adaptiveMode: adaptiveDecision.mode,
      isPaused: isPausedRef.current,
      askMikaOpen: true,
      simulationParamsBySim,
    });

    setAskError("");
    setAskLoading(true);
    setAskInput("");
    const priorHistory = askMessages
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));
    setAskMessages((prev) => [...prev, { role: "student", text: question }]);

    const topicKey = `${subjectData.slug}:${chapter.slug || chapter.id}:${selectedTopic.slug}`;
    const devState =
      typeof window !== "undefined"
        ? readDeviceLearningState(activeStudentId)
        : null;
    const preferredStrategies = devState ? getPreferredStrategies(devState) : [];
    const conceptKey = buildTopicCheckpointKey({
      classNumber: classData.class_number,
      subjectSlug: subjectData.slug,
      chapterSlug: chapter.slug || chapter.id,
      topicSlug: selectedTopic.slug,
    });
    const topicMistakeCount = devState
      ? devState.mistakeBank
          .filter(
            (m) =>
              buildTopicCheckpointKey({
                classNumber: m.classNumber,
                subjectSlug: m.subjectSlug,
                chapterSlug: m.chapterSlug,
                topicSlug: m.topicSlug,
              }) === conceptKey
          )
          .reduce((sum, m) => sum + (m.timesMissed ?? 1), 0)
      : 0;
    const effectiveFailedStrategies = Array.from(
      new Set([
        ...failedStrategies,
        ...(options?.extraFailedStrategy ? [options.extraFailedStrategy] : []),
      ])
    );
    const prerequisiteHints = chapterPrerequisites.map(
      (p) => `Class ${p.classNumber} ${p.conceptLabel} (${p.chapterName}): ${p.pedagogicalBasis}`
    );
    const activeDialogueContext = dialogueContextByStep[currentStepStrategyKey];
    const outgoingDialogueContext: DialogueContextInput = {
      languageIndependentKey: currentStepStrategyKey,
      currentStage: activeDialogueContext?.currentStage,
      activeStrategy: activeDialogueContext?.activeStrategy,
      attemptCountOnConcept: activeDialogueContext?.attemptCountOnConcept ?? 0,
      preservedReasoning:
        options?.misconceptionContext?.studentReasoning ||
        activeDialogueContext?.preservedReasoning,
      previousLanguage: activeDialogueContext?.previousLanguage,
    };

    const hwProfile = readBrowserHardwareProfile();
    const devicePerformancePayload = {
      prefersReducedMotion: hwProfile.prefersReducedMotion,
      ...(hwProfile.hardwareConcurrency !== null
        ? { hardwareConcurrency: hwProfile.hardwareConcurrency }
        : {}),
      ...(hwProfile.deviceMemoryGb !== null
        ? { deviceMemoryGb: hwProfile.deviceMemoryGb }
        : {}),
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          className: classData.name,
          classNumber: classData.class_number,
          boardSlug: board?.slug || "cbse",
          subject: subjectData.name,
          subjectSlug: subjectData.slug,
          chapter: chapter.name,
          chapterSlug: chapter.slug || chapter.id,
          topic: selectedTopic.name,
          learningObjective:
            (language === "Hindi"
              ? curriculumContext?.objectives?.objectiveHi
              : curriculumContext?.objectives?.objectiveEn) || undefined,
          language,
          demo: demoMode,
          topicKey: demoMode ? topicKey : undefined,
          strategy: options?.strategy,
          triedStrategies,
          failedStrategies:
            effectiveFailedStrategies.length > 0
              ? effectiveFailedStrategies
              : undefined,
          preferredStrategies: preferredStrategies.length > 0 ? preferredStrategies : undefined,
          prerequisiteHints: prerequisiteHints.length > 0 ? prerequisiteHints : undefined,
          recentMistakesCount: topicMistakeCount > 0 ? topicMistakeCount : undefined,
          recentAccuracyPct: lastQuizAccuracyPct ?? undefined,
          activeSimulationId: activeMikaRecommendedSim?.id ?? undefined,
          devicePerformance: devicePerformancePayload,
          dialogueContext: outgoingDialogueContext,
          history: priorHistory,
          lessonContext: currentTeachingStep
            ? {
                stepIndex: currentStep,
                stepTitle: currentTeachingStep.title,
                stepSpeech: currentTeachingStep.teacherSpeech,
                boardContent: currentTeachingStep.boardContent,
                commonMistakes: (lesson?.commonMistakes ?? [])
                  .slice(0, 3)
                  .map((m) => ({
                    mistake: m.mistake,
                    whyItIsWrong: m.whyItIsWrong,
                    correctApproach: m.correctApproach,
                  })),
              }
            : undefined,
          misconceptionContext: options?.misconceptionContext,
        }),
      });

      if (res.status === 401) {
        setAskError("Sign in to ask Professor Mika live follow-up questions.");
        return;
      }

      const data = (await res.json()) as {
        answer?: string;
        error?: string;
        strategyUsed?: TeachingStrategy;
        strategyLabel?: string;
        responseSource?: "gemini" | "cache" | "deterministic_fallback";
        teachingDecision?: TeachingDecision;
        adaptiveExplanationPlan?: AdaptiveExplanationPlan;
        misconceptionDiagnosis?: MisconceptionDiagnosisResult | null;
        interactiveDemoPlan?: InteractiveDemoPlan | null;
        verificationReport?: StudentUnderstandingReport | null;
        teacherMemorySnapshot?: TeacherMemorySnapshot | null;
        microCheck?: { question: string; hint?: string };
        misconceptionAnalysis?: AskMikaChatMessage["misconceptionAnalysis"];
      };
      if (!res.ok) {
        setAskError(data.error || "Unable to reach Professor Mika right now.");
        return;
      }

      const replyText =
        data.answer || "Let's review this concept together!";
      if (data.strategyUsed) {
        const usedStrategy = data.strategyUsed;
        setTriedStrategiesByStep((prev) => {
          const existing = prev[currentStepStrategyKey] ?? [];
          if (existing.includes(usedStrategy)) return prev;
          return {
            ...prev,
            [currentStepStrategyKey]: [...existing, usedStrategy],
          };
        });
      }
      if (data.adaptiveExplanationPlan) {
        const dPlan = data.adaptiveExplanationPlan.dialoguePlan;
        const chosenStrategy =
          data.adaptiveExplanationPlan.strategySelection.selectedAdaptiveStrategy;
        setDialogueContextByStep((prev) => ({
          ...prev,
          [currentStepStrategyKey]: {
            languageIndependentKey: dPlan.languageIndependentKey,
            currentStage: dPlan.nextExpectedStage,
            activeStrategy: chosenStrategy,
            attemptCountOnConcept: dPlan.dialogueTurnNumber,
            preservedReasoning: dPlan.preservedStudentReasoning ?? undefined,
            previousLanguage: language,
          },
        }));
      }
      if (data.strategyLabel) {
        setMikaBanner(
          data.teachingDecision?.strategySwitchReason
            ? `Mika adapted • ${data.strategyLabel}`
            : `Mika switched approach • ${data.strategyLabel}`
        );
      }
      setAskMessages((prev) => [
        ...prev,
        {
          role: "mika",
          text: replyText,
          strategyUsed: data.strategyUsed,
          strategyLabel: data.strategyLabel,
          responseSource: data.responseSource,
          teachingDecision: data.teachingDecision,
          adaptiveExplanationPlan: data.adaptiveExplanationPlan,
          misconceptionDiagnosis: data.misconceptionDiagnosis ?? null,
          interactiveDemoPlan: data.interactiveDemoPlan ?? null,
          verificationReport: data.verificationReport ?? null,
          teacherMemorySnapshot: data.teacherMemorySnapshot ?? null,
          microCheck: data.microCheck,
          misconceptionAnalysis: data.misconceptionAnalysis,
        },
      ]);

      if (voiceEnabled && !isPaused) {
        const replyRunId = ++speechRunRef.current;
        stopSpeaking();
        lipSyncDriver.stop();
        setAskSpeakingActive(true);
        void speak(replyText, {
          lang: language === "Hindi" ? "hi-IN" : "en-IN",
          rate: slowMode ? 0.76 : 0.96,
          onStart: () => {
            if (speechRunRef.current === replyRunId) {
              lipSyncDriver.start(replyText, slowMode ? 0.76 : 0.96);
              setIsSpeaking(true);
            }
          },
          onBoundary: (ev) => {
            if (speechRunRef.current === replyRunId) {
              lipSyncDriver.onBoundary(ev.charIndex ?? 0);
            }
          },
          onEnd: () => {
            if (speechRunRef.current === replyRunId) {
              lipSyncDriver.stop();
              setIsSpeaking(false);
              setAskSpeakingActive(false);
            }
          },
        });
      }
    } catch {
      setAskError("Network error while asking Professor Mika.");
    } finally {
      setAskLoading(false);
    }
  }

  function applyGuidedDemoStep(plan: InteractiveDemoPlan, rawStepIndex: number) {
    if (!plan.synchronizedSteps.length) return;
    const stepIndex = Math.min(
      Math.max(0, rawStepIndex),
      plan.synchronizedSteps.length - 1
    );
    const step = plan.synchronizedSteps[stepIndex];
    setMikaGuidedDemo({
      stepKey: currentStepStrategyKey,
      plan,
      stepIndex,
    });
    setShowUnderstandingCheck(false);
    setClassroomTab("concept");
    if (plan.simulationId) {
      const simId = plan.simulationId as InteractiveSimulationId;
      setMikaRecommendedSim({
        stepKey: currentStepStrategyKey,
        id: simId,
        title: plan.simulationTitle ?? simId,
        prompt: step.spokenCaptionCue,
      });
      if (step.simulationControlPatch && Object.keys(step.simulationControlPatch).length > 0) {
        setSimulationParamsBySim((prev) => ({
          ...prev,
          [simId]: {
            ...(prev[simId] ?? {}),
            ...step.simulationControlPatch,
          },
        }));
      }
    }
    setBoardHighlightSignal({
      kind: "focus",
      label: `Demo Step ${step.stepIndex + 1}: ${step.highlightTarget}`,
      nonce: Date.now(),
    });
    setMikaBanner(step.spokenCaptionCue);
  }

  function handleAskMikaSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendAskMikaPrompt(askInput);
  }

  // ======================================================
  // UNDERSTANDING CHECK
  // ======================================================

  const activeQuizQuestions = useMemo(() => {
    if (lesson?.quiz && lesson.quiz.length > 0) {
      return lesson.quiz;
    }
    if (understandingStep?.question && understandingStep?.options?.length) {
      return [
        {
          question: understandingStep.question,
          options: understandingStep.options,
          answer: understandingStep.correctAnswer,
          assessmentToken: understandingStep.assessmentToken,
        },
      ];
    }
    return [];
  }, [lesson, understandingStep]);

  const quizAnswerOutcome = useMemo<"correct" | "incorrect" | null>(() => {
    if (!understandingResult) return null;
    if (activeQuizQuestions.length > 0) {
      const allCorrect = activeQuizQuestions.every(
        (q, idx) => quizAnswers[idx] === q.answer
      );
      return allCorrect ? "correct" : "incorrect";
    }
    if (understandingStep?.correctAnswer) {
      return understandingAnswer === understandingStep.correctAnswer
        ? "correct"
        : "incorrect";
    }
    return null;
  }, [
    understandingResult,
    activeQuizQuestions,
    quizAnswers,
    understandingStep,
    understandingAnswer,
  ]);

  const quickCheckOutcome: "correct" | "incorrect" | null =
    stepCheckSubmitted[currentStep] && currentTeachingStep
      ? stepCheckAnswers[currentStep] === currentTeachingStep.correctAnswer
        ? "correct"
        : "incorrect"
      : null;

  const mikaLessonContext = useMemo<MikaLessonContext>(
    () => ({
      subject: subjectData?.name,
      chapter: chapter?.name,
      topic: selectedTopic?.name,
      stepTitle: currentTeachingStep?.title,
      stepAnimation: currentTeachingStep?.animation,
      boardInstruction: currentTeachingStep?.boardInstruction,
      boardFocus,
      boardProgress:
        !lessonComplete && !showUnderstandingCheck && !isPaused
          ? Math.min(
              0.92,
              (speechLineIndex + 0.45) / Math.max(1, speechLines.length)
            )
          : undefined,
      speechText: askSpeakingActive
        ? askMessages[askMessages.length - 1]?.text
        : currentSpeechLine,
      speechLineIndex,
      stepIndex: currentStep,
      totalSteps,
      isLoading: lessonLoading,
      isPaused,
      isSpeaking,
      isIntroStep: currentStep === 0 && !showUnderstandingCheck && !lessonComplete,
      isQuestionScreen: showUnderstandingCheck && !understandingResult,
      isLessonComplete: lessonComplete,
      isCorrectiveFeedback: quickCheckOutcome === "incorrect",
      answerOutcome: quizAnswerOutcome ?? quickCheckOutcome,
      askStatus: askLoading
        ? "loading"
        : askInput.trim().length > 0
          ? "typing"
          : askSpeakingActive
            ? "answering"
            : "idle",
      language,
    }),
    [
      subjectData?.name,
      chapter?.name,
      selectedTopic?.name,
      currentTeachingStep?.title,
      currentTeachingStep?.animation,
      currentTeachingStep?.boardInstruction,
      boardFocus,
      lessonComplete,
      showUnderstandingCheck,
      isPaused,
      speechLineIndex,
      speechLines.length,
      askSpeakingActive,
      askMessages,
      currentSpeechLine,
      currentStep,
      totalSteps,
      lessonLoading,
      isSpeaking,
      understandingResult,
      quickCheckOutcome,
      quizAnswerOutcome,
      askLoading,
      askInput,
      language,
    ]
  );

  const allQuizAnswered =
    activeQuizQuestions.length > 0 &&
    activeQuizQuestions.every((_, idx) => Boolean(quizAnswers[idx]));

  function checkUnderstanding(reasoningByQuestion?: Record<number, string>) {
    if (!allQuizAnswered && (!understandingStep || !understandingAnswer)) {
      return;
    }

    setUnderstandingResult(true);

    // AUDIT-03: For authenticated students, submit server-issued `assessmentToken`s
    // to PUT /api/quiz for authoritative grading & HMAC-signed evidence persistence.
    if (
      demoMode ||
      !selectedTopic ||
      !chapter ||
      !subjectData ||
      !classData ||
      quizVerifyInFlightRef.current
    ) {
      return;
    }

    const attestedSubmissions = activeQuizQuestions
      .map((q, idx) => ({
        idx,
        question: q.question,
        expectedAnswer: q.answer,
        studentAnswer: quizAnswers[idx] ?? "",
        studentReasoning: (reasoningByQuestion?.[idx] ?? "").trim() || undefined,
        confidence: quizConfidence[idx],
        assessmentToken: quizFollowUpTokensRef.current[idx] ?? q.assessmentToken,
      }))
      .filter((item) => Boolean(item.studentAnswer && item.assessmentToken));

    if (attestedSubmissions.length === 0) {
      return;
    }

    quizVerifyInFlightRef.current = true;
    setQuizServerVerification({ status: "verifying" });

    void (async () => {
      try {
        const res = await fetch("/api/quiz", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            classNumber: classData.class_number,
            subject: subjectData.name,
            subjectSlug: subjectData.slug,
            chapter: chapter.name,
            chapterSlug: chapter.slug || chapter.id,
            topic: selectedTopic.name,
            topicSlug: selectedTopic.slug,
            language,
            submissions: attestedSubmissions.map((s) => ({
              question: s.question,
              expectedAnswer: s.expectedAnswer,
              studentAnswer: s.studentAnswer,
              studentReasoning: s.studentReasoning,
              confidence: s.confidence,
              assessmentToken: s.assessmentToken!,
            })),
          }),
        });

        if (res.status === 401) {
          setQuizServerVerification({
            status: "unauthenticated",
            message: "Session expired — sign in again to record verified mastery.",
          });
          return;
        }

        if (!res.ok) {
          setQuizServerVerification({
            status: "error",
            message: "Server verification unavailable right now — review with Mika below.",
          });
          return;
        }

        const payload = (await res.json()) as {
          verifiedPersistedCount?: number;
          results?: Array<{
            index: number;
            tokenExpired?: boolean;
            tokenValid?: boolean;
            deduplicated?: boolean;
            followUpToken?: string | null;
          }>;
          masteryAudit?: { verifiedMasteryState?: string };
        };

        let anyExpired = false;
        const nextFollowUps: Record<number, string> = {
          ...quizFollowUpTokensRef.current,
        };
        for (const item of payload.results ?? []) {
          const originalIdx = attestedSubmissions[item.index]?.idx;
          if (item.tokenExpired) anyExpired = true;
          if (typeof originalIdx === "number" && item.followUpToken) {
            nextFollowUps[originalIdx] = item.followUpToken;
          }
        }
        quizFollowUpTokensRef.current = nextFollowUps;

        if (anyExpired) {
          setQuizServerVerification({
            status: "expired",
            message:
              "This quiz token expired — click Retry Quiz to refresh a fresh verified check.",
          });
        } else {
          setQuizServerVerification({
            status: "verified",
            verifiedPersistedCount: payload.verifiedPersistedCount ?? 0,
            verifiedMasteryState:
              payload.masteryAudit?.verifiedMasteryState ?? null,
          });
        }
      } catch {
        setQuizServerVerification({
          status: "error",
          message: "Network issue during verification — you can retry safely without double-counting.",
        });
      } finally {
        quizVerifyInFlightRef.current = false;
      }
    })();
  }

  // ======================================================
  // FINISH LESSON
  // ======================================================

  function finishUnderstandingCheck() {
    if (!allQuizAnswered && (!understandingStep || !understandingAnswer)) {
      return;
    }

    stopSpeaking();
    lipSyncDriver.stop();

    speechRunRef.current +=
      1;

    setIsSpeaking(
      false
    );

    setLessonComplete(
      true
    );

    setShowUnderstandingCheck(
      false
    );

    const total = Math.max(1, activeQuizQuestions.length);
    const score =
      activeQuizQuestions.length > 0
        ? activeQuizQuestions.reduce(
            (sum, q, idx) => sum + (quizAnswers[idx] === q.answer ? 1 : 0),
            0
          )
        : understandingAnswer === understandingStep?.correctAnswer
          ? 1
          : 0;

    if (!demoMode && selectedTopic && chapter && subjectData && classData) {
      const accuracyPct = Math.round((score / total) * 100);
      setLastQuizAccuracyPct(accuracyPct);
      const missedItems = activeQuizQuestions
        .map((q, idx) => ({ q, idx, ans: quizAnswers[idx] }))
        .filter((item) => item.ans && item.ans !== item.q.answer);

      const calibratedOutcomes = activeQuizQuestions
        .map((q, idx) => {
          const conf = quizConfidence[idx];
          const ans = quizAnswers[idx];
          if (!conf || !ans) return null;
          return { confidence: conf, correct: ans === q.answer };
        })
        .filter(
          (item): item is { confidence: QuizConfidenceLevel; correct: boolean } =>
            Boolean(item)
        );
      if (calibratedOutcomes.length > 0) {
        recordConfidenceOutcomes(activeStudentId, calibratedOutcomes);
      }

      const hadHighConfidenceMiss = missedItems.some(
        (item) => quizConfidence[item.idx] === "confident"
      );

      if (missedItems.length > 0) {
        const firstMistakeTip = lesson?.commonMistakes?.[0]?.correctApproach;
        recordSavedMistakes(
          activeStudentId,
          missedItems.map((item) => ({
            boardSlug: board?.slug || "cbse",
            classNumber: classData.class_number,
            subjectName: subjectData.name,
            subjectSlug: subjectData.slug,
            chapterName: chapter.name,
            chapterSlug: chapter.slug || chapter.id,
            topicSlug: selectedTopic.slug,
            topicName: selectedTopic.name,
            question: item.q.question,
            options: item.q.options,
            studentAnswer: item.ans,
            correctAnswer: item.q.answer,
            confidence: quizConfidence[item.idx],
            explanationHint: firstMistakeTip,
          }))
        );
      }

      const canonicalTopicKey = buildTopicCheckpointKey({
        classNumber: classData.class_number,
        subjectSlug: subjectData.slug,
        chapterSlug: chapter.slug || chapter.id,
        topicSlug: selectedTopic.slug,
      });

      recordTopicSpacedReview(activeStudentId, {
        topicKey: canonicalTopicKey,
        classNumber: classData.class_number,
        subjectSlug: subjectData.slug,
        chapterSlug: chapter.slug || chapter.id,
        topicSlug: selectedTopic.slug,
        accuracyPct,
        hadHighConfidenceMiss,
      });

      const isRevisionSession =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("source") === "revision";

      void syncLearningEventToCloud(activeStudentId, {
        concept_key: canonicalTopicKey,
        class_number: classData.class_number,
        subject_slug: subjectData.slug,
        chapter_slug: chapter.slug || chapter.id,
        topic_slug: selectedTopic.slug,
        event_type: isRevisionSession ? "spaced_review" : "quiz_attempt",
        score,
        total_questions: total,
        accuracy_pct: accuracyPct,
        had_high_confidence_miss: hadHighConfidenceMiss,
        occurred_at: new Date().toISOString(),
      });
    }

    void persistStudentProgress(score, total);
  }

  // ======================================================
  // RESTART LESSON
  // ======================================================

  function restartLesson() {
    stopSpeaking();
    lipSyncDriver.stop();

    speechRunRef.current +=
      1;

    setIsSpeaking(
      false
    );

    setCurrentStep(
      0
    );

    setSpeechLineIndex(
      0
    );

    setSpeechWordIndex(
      0
    );

    setSpeechFinished(
      false
    );

    setIsPaused(
      false
    );

    setShowUnderstandingCheck(
      false
    );

    setUnderstandingAnswer(
      null
    );

    setUnderstandingResult(
      false
    );

    setLessonComplete(
      false
    );

    setQuizAnswers({});
    setQuizConfidence({});
    setProgressSaveStatus("idle");
    setEarnedReward(null);
    setClassroomTab("concept");
    setMikaBanner("Welcome back! Let's review this topic step by step.");
  }

  // ======================================================
  // LOADING
  // ======================================================

  if (loading) {
    return (
      <main className="min-h-screen bg-[#06152b] text-white">
        <div className="flex min-h-screen items-center justify-center">
          <div className="flex flex-col items-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10">
              <Loader2
                size={22}
                className="animate-spin text-cyan-300"
              />
            </div>

            <p className="text-sm font-medium text-slate-300">
              Loading chapter...
            </p>

            <p className="mt-1 text-[10px] text-slate-600">
              Fetching topics from database
            </p>
          </div>
        </div>
      </main>
    );
  }

  // ======================================================
  // ERROR
  // ======================================================

  if (
    error ||
    !board ||
    !classData ||
    !subjectData ||
    !chapter
  ) {
    return (
      <main className="min-h-screen bg-[#06152b] text-white">
        <div className="flex min-h-screen items-center justify-center px-5">
          <div className="text-center">
            <h1 className="text-lg font-bold">
              Unable to load chapter
            </h1>

            <p className="mt-2 text-xs leading-5 text-slate-400">
              {error ||
                "The requested chapter could not be found."}
            </p>

            <button
              type="button"
              onClick={() =>
                router.push(
                  `/boards/${boardSlug}/classes/${classNumber}/subjects/${subjectSlug}`
                )
              }
              className="mt-5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-300"
            >
              Back to Chapters
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ======================================================
  // DEMO COUNT
  // ======================================================

  const demoCompletedCount =
    typeof window !==
    "undefined"
      ? Number(
          localStorage.getItem(
            "mika_demo_completed_topics"
          ) ?? "0"
        )
      : 0;

  const completedInChapterCount = topics.filter(
    (t) =>
      studentStats.completedTopics.includes(t.slug) ||
      studentStats.completedTopics.includes(t.id)
  ).length;

  const hasExamples = Boolean(
    lesson &&
      ((lesson.detailedExamples?.length ?? 0) > 0 ||
        (lesson.examples?.length ?? 0) > 0)
  );
  const hasPractice = Boolean(
    lesson &&
      ((lesson.practice?.length ?? 0) > 0 ||
        (lesson.masteryCheck?.length ?? 0) > 0)
  );

  const currentJourneyStage: ClassroomJourneyStage = lessonComplete
    ? "complete"
    : showUnderstandingCheck
      ? "quiz"
      : !lesson
        ? "welcome"
        : classroomTab === "examples"
          ? "examples"
          : classroomTab === "practice"
            ? "practice"
            : "concept";

  const wave3Timeline = deriveLessonTimelineState({
    lessonLoaded: Boolean(lesson),
    classroomTab,
    showUnderstandingCheck,
    lessonComplete,
    currentStep,
    boardProgress:
      speechLines.length > 0
        ? Math.min(1, (speechLineIndex + (speechFinished ? 1 : 0.45)) / speechLines.length)
        : 0.5,
    hasVisualOrSim: Boolean(currentTeachingStep?.boardInstruction),
    hasInteractedInStep: Boolean(stepInteractedMap[currentStep]),
    hasAnsweredStepCheck: Boolean(stepCheckSubmitted[currentStep]),
  });

  const currentParticipationActivity =
    lesson && currentTeachingStep
      ? buildStepParticipationActivity({
          lesson,
          step: currentTeachingStep,
          stepIndex: currentStep,
        })
      : null;

  const speechCapabilitiesNote =
    typeof window !== "undefined"
      ? getBrowserSpeechCapabilities().disclaimer
      : "";

  function handleSelectJourneyStage(stage: ClassroomJourneyStage) {
    if (!lesson) return;
    if (stage === "quiz") {
      stopSpeaking();
      lipSyncDriver.stop();
      setIsSpeaking(false);
      setLessonComplete(false);
      setShowUnderstandingCheck(true);
      setMikaBanner("Take your time — you've got this!");
      return;
    }
    if (stage === "examples" && hasExamples) {
      stopSpeaking();
      lipSyncDriver.stop();
      setIsSpeaking(false);
      setShowUnderstandingCheck(false);
      setLessonComplete(false);
      setClassroomTab("examples");
      setMikaBanner("Explore each worked solution step by step!");
      return;
    }
    if (stage === "practice" && hasPractice) {
      stopSpeaking();
      lipSyncDriver.stop();
      setIsSpeaking(false);
      setShowUnderstandingCheck(false);
      setLessonComplete(false);
      setClassroomTab("practice");
      setMikaBanner("Test yourself with guided hints — mistakes help you learn!");
      return;
    }
    if (stage === "concept") {
      setShowUnderstandingCheck(false);
      setLessonComplete(false);
      setClassroomTab("concept");
    }
  }

  const effectiveBanner =
    mikaBanner ??
    (lessonComplete
      ? "Amazing effort! Mika is proud of how you completed this topic!"
      : showUnderstandingCheck && understandingResult
        ? quizAnswerOutcome === "correct"
          ? "Fantastic job! Every answer matched — click Finish Topic to claim your XP!"
          : "Great effort! Review any highlighted explanation or retry for a higher score!"
        : lesson?.welcomeMessage && currentStep === 0 && !showUnderstandingCheck
          ? lesson.welcomeMessage
          : null);

  // ======================================================
  // MAIN
  // ======================================================

  return (
    <main className="min-h-screen bg-[#06152b] text-white">

      {/* ==================================================
          BACKGROUND GLOW
      ================================================== */}

      <div className="pointer-events-none fixed inset-0 overflow-hidden">

        <div className="absolute left-[8%] top-[5%] h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[130px]" />

        <div className="absolute right-[-100px] top-[20%] h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[130px]" />

        <div className="absolute bottom-[-150px] left-[35%] h-[350px] w-[350px] rounded-full bg-indigo-600/10 blur-[130px]" />

      </div>

      {/* ==================================================
          CONTAINER
      ================================================== */}

      <div className="relative z-10 mx-auto w-full max-w-[1700px] px-3 py-3 sm:px-4 lg:px-5">

        {/* ==================================================
            DEMO BAR
        ================================================== */}

        {demoMode && (
          <div className="mb-3 flex flex-col gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">

            <div>
              <span className="font-black text-emerald-300">
                Mika Free Experience
              </span>

              <span className="ml-2 text-slate-400">
                Complete this topic to use one of your 3 free lessons. No
                account required.
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/try-mika"
                )
              }
              className="font-bold text-cyan-300 hover:text-cyan-200"
            >
              Change topic
            </button>

          </div>
        )}

        {/* ==================================================
            BREADCRUMB & BACK NAVIGATION
        ================================================== */}

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
          >
            <Link href="/" className="transition hover:text-cyan-300">
              Home
            </Link>
            <span>/</span>
            <Link href="/boards" className="transition hover:text-cyan-300">
              Boards
            </Link>
            <span>/</span>
            <Link
              href={`/boards/${boardSlug}/classes/${classNumber}`}
              className="transition hover:text-cyan-300"
            >
              {classData.name}
            </Link>
            <span>/</span>
            <Link
              href={`/boards/${boardSlug}/classes/${classNumber}/subjects/${subjectSlug}`}
              className="transition hover:text-cyan-300"
            >
              {subjectData.name}
            </Link>
            <span>/</span>
            <span className="font-semibold text-cyan-200">{chapter.name}</span>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/boards/${boardSlug}/classes/${classNumber}/subjects/${subjectSlug}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/30 hover:text-cyan-300"
            >
              <ArrowLeft size={14} />
              Back to Chapters
            </button>
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/30 hover:text-cyan-300"
            >
              Dashboard
            </Link>
          </div>
        </div>

        {/* ==================================================
            CHAPTER HEADER
        ================================================== */}

        <div className="mb-3 rounded-2xl border border-cyan-400/10 bg-[#101d39]/70 p-3 backdrop-blur-xl">

          <div className="flex items-start gap-4">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-lg font-black text-cyan-300">
              {chapter.chapter_number ??
                "•"}
            </div>

            <div className="min-w-0">

              <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
                {board.name} •{" "}
                {classData.name} •{" "}
                {subjectData.name}
              </p>

              <h1 className="text-lg font-black tracking-tight">
                {chapter.name}
              </h1>

              {chapter.description && (
                <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-400">
                  {chapter.description}
                </p>
              )}

              {curriculumContext && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full border border-cyan-400/25 bg-cyan-400/10 px-2.5 py-0.5 font-semibold text-cyan-200">
                    {curriculumContext.bookName}
                  </span>
                  {curriculumContext.subjectCode && (
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-slate-300">
                      CBSE Code {curriculumContext.subjectCode}
                    </span>
                  )}
                  <span className="rounded-full border border-indigo-400/25 bg-indigo-400/10 px-2.5 py-0.5 text-indigo-200">
                    {curriculumContext.stage} • {curriculumContext.objectives.difficulty}
                  </span>
                  {curriculumContext.objectives.bilingualTerms.slice(0, 3).map((term) => (
                    <span
                      key={term.en}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-slate-300"
                    >
                      {term.en} • <span className="text-cyan-200/90">{term.hi}</span>
                    </span>
                  ))}
                </div>
              )}

              {curriculumContext && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                  <span className="font-semibold text-cyan-300">Objective:</span>{" "}
                  {language === "Hindi"
                    ? curriculumContext.objectives.objectiveHi
                    : curriculumContext.objectives.objectiveEn}
                </p>
              )}

            </div>

          </div>

        </div>

        {/* ==================================================
            MAIN GRID (Full-Stage Classroom when Lesson Active)
        ================================================== */}

        <div
          className={`grid items-start gap-4 ${
            mikaVisible && lesson && !showSidebarInLesson
              ? "grid-cols-1"
              : "lg:grid-cols-[240px_minmax(0,1fr)]"
          }`}
        >

          {/* ==================================================
              TOPICS (Collapsible Drawer during Live Lesson)
          ================================================== */}

          <section
            className={`min-w-0 ${
              mikaVisible && lesson && !showSidebarInLesson ? "hidden" : "block"
            }`}
          >

            <div className="mb-2 flex items-center justify-between gap-2">

              <div className="flex items-center gap-2">

                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
                  <BookOpen size={16} />
                </div>

                <div>

                  <h2 className="text-base font-bold">
                    Topics
                  </h2>

                  <p className="text-[10px] text-slate-400">
                    {completedInChapterCount}/{topics.length} completed
                  </p>

                </div>

              </div>

              <button
                type="button"
                onClick={() => setTopicsMobileOpen((o) => !o)}
                aria-expanded={topicsMobileOpen}
                className="inline-flex items-center gap-1 rounded-xl border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 lg:hidden"
              >
                {topicsMobileOpen ? "Hide Topics" : "Switch Topic"}
                {topicsMobileOpen ? (
                  <ChevronDown size={13} />
                ) : (
                  <ChevronRight size={13} />
                )}
              </button>

            </div>

            <div
              className={`overflow-hidden rounded-2xl border border-white/10 bg-[#101d39]/80 backdrop-blur-xl ${
                topicsMobileOpen ? "block" : "hidden lg:block"
              }`}
            >

              {topics.length > 0 ? (

                <div className="max-h-[420px] overflow-y-auto lg:max-h-[580px]">

                  {topics.map(
                    (
                      topic,
                      index
                    ) => {

                      const isSelected =
                        selectedTopicId ===
                        topic.id;
                      const isDone =
                        studentStats.completedTopics.includes(topic.slug) ||
                        studentStats.completedTopics.includes(topic.id);

                      return (
                        <div
                          key={
                            topic.id
                          }
                          className="border-b border-white/5 last:border-b-0"
                        >

                          <button
                            type="button"
                            onClick={() => {
                              handleTopicSelect(topic.id);
                              setTopicsMobileOpen(false);
                            }}
                            className={`group flex w-full items-center gap-3 px-3 py-3 text-left transition ${
                              isSelected
                                ? "bg-cyan-400/10"
                                : "hover:bg-white/[0.03]"
                            }`}
                          >

                            <div className="shrink-0 text-slate-500">

                              {isSelected ? (
                                <ChevronDown
                                  size={15}
                                  className="text-cyan-300"
                                />
                              ) : (
                                <ChevronRight
                                  size={15}
                                />
                              )}

                            </div>

                            <div
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-black ${
                                isDone
                                  ? "bg-emerald-400/20 text-emerald-300"
                                  : isSelected
                                    ? "bg-cyan-400 text-slate-950"
                                    : "bg-white/5 text-slate-400"
                              }`}
                            >
                              {isDone ? (
                                <CheckCircle2 size={14} />
                              ) : (
                                index + 1
                              )}
                            </div>

                            <div className="min-w-0 flex-1">

                              <p
                                className={`text-xs font-bold leading-5 ${
                                  isSelected
                                    ? "text-cyan-200"
                                    : "text-slate-200"
                                }`}
                              >
                                {topic.name}
                              </p>

                            </div>

                          </button>

                          {isSelected && (
                            <div className="bg-cyan-400/[0.03] px-3 pb-3 pl-[4.2rem]">

                              <div className="flex items-center gap-2 text-[10px] font-semibold text-cyan-300">

                                <Sparkles
                                  size={12}
                                />

                                Ready to learn with Mika

                              </div>

                            </div>
                          )}

                        </div>
                      );
                    }
                  )}

                </div>

              ) : (

                <div className="p-8 text-center">

                  <BookOpen
                    size={28}
                    className="mx-auto text-slate-600"
                  />

                  <h2 className="mt-3 text-sm font-bold">
                    No topics found
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Topics for this chapter have not been added yet.
                  </p>

                </div>

              )}

            </div>

          </section>

          {/* ==================================================
              MIKA CLASSROOM
          ================================================== */}

          <section className="min-w-0">

            <div className="mb-2 flex items-center gap-2">

              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-400/10 text-indigo-300">
                <Sparkles size={16} />
              </div>

              <div>

                <h2 className="text-base font-bold">
                  Mika Classroom
                </h2>

                <p className="text-[10px] text-slate-500">
                  {board.name} •{" "}
                  {classData.name} •{" "}
                  {subjectData.name}
                </p>

              </div>

            </div>

            {/* ==================================================
                CLASSROOM CARD
            ================================================== */}

            <div
              ref={
                classroomRef
              }
              className={`relative overflow-hidden rounded-2xl border border-cyan-400/10 bg-[#06152b] shadow-2xl backdrop-blur-2xl ${
                isFullscreen
                  ? "min-h-screen h-screen overflow-y-auto rounded-none border-0"
                  : ""
              }`}
            >

              {/* GLOW */}

              <div className="pointer-events-none absolute right-[-100px] top-[-100px] h-64 w-64 rounded-full bg-cyan-400/10 blur-[100px]" />

              <div className="pointer-events-none absolute bottom-[-100px] left-[-80px] h-56 w-56 rounded-full bg-indigo-500/10 blur-[100px]" />

              <div className="relative z-10">

                {/* ==================================================
                    MIKA HEADER
                ================================================== */}

                <div className="flex min-h-[78px] flex-col gap-2 border-b border-white/5 px-5 py-3 sm:flex-row sm:items-center">

                  <div className="flex shrink-0 items-center gap-3">

                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/20 to-indigo-400/20 ring-1 ring-cyan-300/10">

                      <GraduationCap
                        size={22}
                        className="text-cyan-300"
                      />

                    </div>

                    <div>

                      <p className="text-sm font-black">
                        Professor Mika
                      </p>

                      <p className="text-[10px] text-cyan-300">
                        AI Teacher
                      </p>

                    </div>

                  </div>

                  {lesson &&
                    !lessonComplete &&
                    !showUnderstandingCheck &&
                    currentTeachingStep && (

                      <div className="min-w-0 flex-1 border-t border-white/5 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">

                        <p className="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-300">
                          {
                            currentTeachingStep.title
                          }
                        </p>

                        <h2 className="mt-0.5 text-base font-black leading-tight tracking-tight text-white sm:text-lg">
                          {
                            lesson.title
                          }
                        </h2>

                      </div>

                  )}

                  {lesson && (

                    <div className="flex items-center gap-1.5 self-start sm:ml-auto sm:self-auto">
                      {mikaVisible && (
                        <button
                          type="button"
                          onClick={() => setShowSidebarInLesson((s) => !s)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[10px] font-bold text-slate-200 transition hover:border-cyan-300/25 hover:text-white"
                        >
                          <BookOpen size={11} />
                          <span>{showSidebarInLesson ? "Hide Topics" : `Topics (${topics.length})`}</span>
                        </button>
                      )}
                      {translatingLanguage && (
                        <span
                          aria-live="polite"
                          className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-1 text-[9px] font-bold text-amber-200"
                        >
                          <Loader2 size={10} className="animate-spin" />
                          Continuing in {translatingLanguage === "Hindi" ? "हिंदी" : translatingLanguage}...
                        </span>
                      )}
                      <div className="rounded-full border border-cyan-400/10 bg-cyan-400/5 px-3 py-1 text-[9px] font-semibold text-cyan-300">
                        {showUnderstandingCheck
                          ? "Understanding Check"
                          : lessonComplete
                          ? "Complete"
                          : `Step ${
                              currentStep +
                              1
                            } / ${totalSteps}`}
                      </div>
                    </div>

                  )}

                  {lesson &&
                    !lessonComplete && (

                      <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">

                        <div
                          role="group"
                          aria-label="Teaching language"
                          className="mr-1 inline-flex rounded-lg border border-white/10 bg-white/[0.04] p-0.5 text-[10px] font-bold"
                        >
                          {(
                            [
                              ["English", "EN"],
                              ["Hindi", "हिंदी"],
                              ["Hinglish", "Hinglish"],
                            ] as const
                          ).map(([langValue, label]) => (
                            <button
                              key={langValue}
                              type="button"
                              onClick={() => changeTeachingLanguage(langValue)}
                              className={`rounded-md px-2 py-1 transition ${
                                language === langValue
                                  ? "bg-cyan-400 text-slate-950"
                                  : "text-slate-300 hover:text-white"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={
                            replaySpeech
                          }
                          disabled={!currentSpeechLine}
                          aria-label="Repeat explanation"
                          title="Repeat this step from start"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[10px] font-bold text-slate-200 transition hover:border-cyan-300/25 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <RotateCcw
                            size={12}
                          />
                          <span className="hidden sm:inline">Repeat</span>
                        </button>

                        <button
                          type="button"
                          onClick={restartLesson}
                          disabled={!lesson}
                          aria-label="Restart lesson"
                          title="Restart lesson from Step 1"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[10px] font-bold text-slate-200 transition hover:border-cyan-300/25 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <RotateCcw size={12} />
                          <span className="hidden md:inline">Restart</span>
                        </button>

                        <button
                          type="button"
                          onClick={toggleSlowMode}
                          aria-pressed={slowMode}
                          aria-label={
                            slowMode
                              ? "Disable slow explanation"
                              : "Slow explanation 0.75x"
                          }
                          title="Toggle slow 0.75x explanation speed"
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[10px] font-bold transition ${
                            slowMode
                              ? "border-amber-300/40 bg-amber-400/20 text-amber-200"
                              : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/25 hover:text-white"
                          }`}
                        >
                          <Gauge size={12} />
                          <span>{slowMode ? "0.75x Slow" : "1x"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={
                            toggleVoice
                          }
                          aria-label={
                            voiceEnabled
                              ? "Mute Mika"
                              : "Turn on Mika voice"
                          }
                          title={
                            voiceEnabled
                              ? "Mute Mika"
                              : "Turn on Mika voice"
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                            voiceEnabled
                              ? "border-cyan-300/20 bg-cyan-400/10 text-cyan-200"
                              : "border-white/10 bg-white/[0.04] text-slate-400"
                          }`}
                        >
                          {voiceEnabled ? (
                            <Volume2
                              size={13}
                            />
                          ) : (
                            <VolumeX
                              size={13}
                            />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={
                            toggleFullscreen
                          }
                          aria-label={
                            isFullscreen
                              ? "Exit fullscreen"
                              : "Enter fullscreen"
                          }
                          title={
                            isFullscreen
                              ? "Exit fullscreen"
                              : "Enter fullscreen"
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-cyan-300/20 hover:bg-white/[0.08] hover:text-white"
                        >
                          {isFullscreen ? (
                            <Minimize2
                              size={13}
                            />
                          ) : (
                            <Maximize2
                              size={13}
                            />
                          )}
                        </button>

                      </div>

                  )}

                </div>

                {/* ==================================================
                    FUTURISTIC HUD + LESSON JOURNEY STEPPER
                ================================================== */}

                <div className="px-4 pt-3">
                  <FuturisticHudBar
                    completedTopicCount={completedInChapterCount}
                    totalTopicsCount={topics.length}
                    xp={studentStats.xp + bonusXp}
                    coins={studentStats.coins}
                    streakDays={studentStats.streakDays}
                    lessonLoaded={Boolean(lesson)}
                    hasExamples={hasExamples}
                    hasPractice={hasPractice}
                    currentStage={currentJourneyStage}
                    currentStep={currentStep}
                    totalSteps={totalSteps}
                    activeTimelinePhase={wave3Timeline.activePhase}
                    mikaPromptBanner={effectiveBanner}
                    onSelectStage={handleSelectJourneyStage}
                  />
                </div>

                {/* ==================================================
                    READY STATE (WELCOME TO MIKA'S FUTURISTIC LAB)
                ================================================== */}

                {!mikaVisible && (

                  <div className="p-4">

                    {selectedTopic ? (
                      <div className="grid items-stretch gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
                        <div className="relative mx-auto aspect-[3/4] w-full max-w-[310px] overflow-hidden rounded-3xl border border-cyan-300/15 bg-[#07111f] shadow-[0_0_40px_rgba(34,211,238,0.1)] lg:mx-0 lg:aspect-auto lg:h-full lg:min-h-[430px] lg:max-w-none">
                          <div className="relative h-full w-full">
                            <div className="absolute right-3 top-3 z-40 inline-flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/75 p-0.5 text-[10px] font-bold backdrop-blur-md">
                              <button
                                type="button"
                                data-testid="welcome-avatar-mode-3d"
                                onClick={() => setAvatarEngineMode("3d")}
                                className={`rounded-full px-2.5 py-1 transition ${
                                  avatarEngineMode === "3d"
                                    ? "bg-cyan-400 text-slate-950"
                                    : "text-slate-300 hover:text-white"
                                }`}
                              >
                                3D Teacher
                              </button>
                              <button
                                type="button"
                                data-testid="welcome-avatar-mode-studio"
                                onClick={() => setAvatarEngineMode("studio")}
                                className={`rounded-full px-2.5 py-1 transition ${
                                  avatarEngineMode === "studio"
                                    ? "bg-cyan-400 text-slate-950"
                                    : "text-slate-300 hover:text-white"
                                }`}
                              >
                                Portrait Rig
                              </button>
                            </div>
                            {avatarEngineMode === "3d" ? (
                              <Mika3D
                                autoWalk={true}
                                lessonContext={{
                                  subject: subjectData?.name,
                                  chapter: chapter?.name,
                                  topic: selectedTopic.name,
                                  isIntroStep: true,
                                  language,
                                }}
                                lipSyncDriver={lipSyncDriver}
                                isSpeaking={false}
                                isPaused={false}
                              />
                            ) : (
                              <MikaClassroomLive
                                autoWalk={true}
                                lessonContext={{
                                  subject: subjectData?.name,
                                  chapter: chapter?.name,
                                  topic: selectedTopic.name,
                                  isIntroStep: true,
                                  language,
                                }}
                                lipSyncDriver={lipSyncDriver}
                                isSpeaking={false}
                                isPaused={false}
                              />
                            )}
                          </div>
                        </div>

                        <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#0b1f3d]/85 to-[#08152b]/95 p-6 text-left backdrop-blur-xl">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-cyan-200">
                            <Sparkles size={11} />
                            Welcome to Mika&apos;s Class
                          </span>

                          <h3 className="mt-3 text-2xl font-black tracking-tight text-white">
                            {selectedTopic.name}
                          </h3>

                          <p className="mt-2.5 max-w-xl text-sm leading-6 text-slate-300">
                            Hi! I&apos;m <span className="font-bold text-cyan-200">Mika</span>, your personal AI teacher. Today we&apos;ll learn{" "}
                            <span className="font-semibold text-white">{selectedTopic.name}</span>{" "}
                            through visual interactive labs, real examples, practice hints, and a quick quiz challenge!
                          </p>

                          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-300">
                            <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                              Visual Concept Lab
                            </span>
                            <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                              Hindi / English / Hinglish
                            </span>
                            <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                              Earn XP &amp; Coins
                            </span>
                          </div>

                          <div className="mt-6 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={startLearning}
                              disabled={lessonLoading}
                              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3 text-sm font-black text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.3)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {lessonLoading ? "Preparing Lesson..." : "Start Learning with Mika"}
                              <ArrowRight size={16} />
                            </button>
                            {chapterShowcase && (
                              <button
                                type="button"
                                data-testid="launch-showcase-sample-btn"
                                onClick={() => startShowcaseSample(chapterShowcase, language)}
                                className="inline-flex items-center gap-2 rounded-2xl border border-cyan-300/35 bg-cyan-400/10 px-5 py-3 text-xs font-black text-cyan-200 transition hover:bg-cyan-400/20"
                              >
                                <Sparkles size={14} />
                                Experience 3D Visual Sample (Instant)
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex min-h-[260px] flex-col items-center justify-center px-6 text-center">
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5">
                          <BookOpen size={26} className="text-slate-500" />
                        </div>
                        <h3 className="text-lg font-black">
                          Choose a topic
                        </h3>
                        <p className="mt-2 max-w-sm text-xs leading-5 text-slate-400">
                          Select a topic from the list and Mika will welcome you into the futuristic classroom.
                        </p>
                      </div>
                    )}

                  </div>

                )}

                {/* ==================================================
                    ACTIVE MIKA CLASSROOM
                ================================================== */}

                {mikaVisible && (
                  <>

                    {/* ==================================================
                        LOADING
                    ================================================== */}

                    {lessonLoading && (

                      <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">

                        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10">

                          <Loader2
                            size={28}
                            className="animate-spin text-cyan-300"
                          />

                        </div>

                        <p className="text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
                          Mika is preparing your lesson
                        </p>

                        <h3 className="mt-2 text-xl font-black">
                          {
                            selectedTopic?.name
                          }
                        </h3>

                        <p className="mt-3 max-w-md text-xs leading-5 text-slate-400">
                          Preparing a lesson for{" "}
                          {board.name},{" "}
                          {classData.name},{" "}
                          {subjectData.name}.
                        </p>

                      </div>

                    )}

                    {/* ==================================================
                        ERROR
                    ================================================== */}

                    {!lessonLoading &&
                      lessonError && (

                        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">

                          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-400/10">

                            <XCircle
                              size={28}
                              className="text-red-300"
                            />

                          </div>

                          <p className="text-[10px] font-semibold uppercase tracking-widest text-red-300">
                            Lesson could not start
                          </p>

                          <p className="mt-3 max-w-md text-xs leading-5 text-slate-400">
                            {
                              lessonError
                            }
                          </p>

                          <button
                            type="button"
                            onClick={
                              startLearning
                            }
                            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 transition hover:bg-cyan-300"
                          >
                            <RotateCcw
                              size={14}
                            />

                            Try Again
                          </button>

                        </div>

                    )}

                    {/* ==================================================
                        PERSISTENT MIKA 3D + STAGE (TEACHING / QUIZ / COMPLETE)
                    ================================================== */}

                    {!lessonLoading &&
                      !lessonError &&
                      lesson && (

                        <div>

                          <div className="grid items-stretch gap-5 p-4 lg:grid-cols-[345px_minmax(0,1fr)]">

                            {/* ==================================================
                                LIVING MIKA CLASSROOM EDUCATOR STAGE
                            ================================================== */}

                            <div
                              data-testid="mika-avatar-stage"
                              className="relative mx-auto aspect-[3/4] w-full max-w-[330px] sm:max-w-[360px] lg:sticky lg:top-4 lg:mx-0 lg:aspect-auto lg:h-full lg:min-h-[440px] lg:max-h-[min(660px,calc(100vh-2rem))] lg:max-w-none overflow-hidden rounded-3xl border border-cyan-300/10 bg-[#0d1829] shadow-[inset_0_0_80px_rgba(34,211,238,0.04)]"
                            >

                              <div className="relative h-full w-full">
                                <div className="absolute right-3 top-3 z-40 inline-flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/75 p-0.5 text-[10px] font-bold backdrop-blur-md">
                                  <button
                                    type="button"
                                    data-testid="avatar-mode-3d"
                                    onClick={() => setAvatarEngineMode("3d")}
                                    className={`rounded-full px-2.5 py-1 transition ${
                                      avatarEngineMode === "3d"
                                        ? "bg-cyan-400 text-slate-950"
                                        : "text-slate-300 hover:text-white"
                                    }`}
                                  >
                                    3D Teacher
                                  </button>
                                  <button
                                    type="button"
                                    data-testid="avatar-mode-studio"
                                    onClick={() => setAvatarEngineMode("studio")}
                                    className={`rounded-full px-2.5 py-1 transition ${
                                      avatarEngineMode === "studio"
                                        ? "bg-cyan-400 text-slate-950"
                                        : "text-slate-300 hover:text-white"
                                    }`}
                                  >
                                    Portrait Rig
                                  </button>
                                </div>

                                {showStudioVideoStage && matchedStepVideo ? (
                                  <MikaVideoPresenter
                                    entry={matchedStepVideo}
                                    voiceEnabled={voiceEnabled}
                                    isPaused={isPaused}
                                    replayKey={speechReplayKey}
                                    playbackRate={slowMode ? 0.78 : 1}
                                    statusLabel={
                                      selectedTopic?.name
                                        ? `Studio Teacher · ${selectedTopic.name}`
                                        : "Studio AI Teacher"
                                    }
                                    onStart={() => {
                                      setSpeechFinished(false);
                                      setIsSpeaking(true);
                                    }}
                                    onCueProgress={(lineIndex, wordIndex) => {
                                      if (wordIndex > 0) {
                                        setHasBoundaryEvents(true);
                                      }
                                      setSpeechLineIndex(lineIndex);
                                      setSpeechWordIndex(wordIndex);
                                    }}
                                    onEnded={() => {
                                      setIsSpeaking(false);
                                      setSpeechFinished(true);
                                    }}
                                    onFallbackTo3D={() => {
                                      setIsSpeaking(false);
                                      setFailedVideoIds((prev) => ({
                                        ...prev,
                                        [matchedStepVideo.id]: true,
                                      }));
                                    }}
                                  />
                                ) : avatarEngineMode === "3d" ? (
                                  <Mika3D
                                    autoWalk={!isPaused}
                                    lessonContext={mikaLessonContext}
                                    lipSyncDriver={lipSyncDriver}
                                    isSpeaking={isSpeaking}
                                    isPaused={isPaused}
                                  />
                                ) : (
                                  <MikaClassroomLive
                                    autoWalk={!isPaused}
                                    lessonContext={mikaLessonContext}
                                    lipSyncDriver={lipSyncDriver}
                                    isSpeaking={isSpeaking}
                                    isPaused={isPaused}
                                  />
                                )}

                              </div>

                            </div>

                            {/* ==================================================
                                RIGHT PANE: INTERACTIVE CANVAS / LABS / QUIZ / COMPLETE
                            ================================================== */}

                            <div data-testid="right-board-pane" className="min-w-0">

                              {currentTeachingStep &&
                                classroomTab === "concept" &&
                                !showUnderstandingCheck &&
                                !lessonComplete && (

                              <div className="relative min-w-0 space-y-3 text-left">

                                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-1">

                                  <p className="text-sm font-semibold leading-6 text-slate-100">
                                    {
                                      currentTeachingStep.boardInstruction
                                    }
                                  </p>

                                  <div className="flex items-center gap-1.5">
                                    {hasExamples && (
                                      <button
                                        type="button"
                                        onClick={() => handleSelectJourneyStage("examples")}
                                        className="rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-bold text-cyan-100 hover:bg-cyan-400/20"
                                      >
                                        Examples Lab
                                      </button>
                                    )}
                                    {hasPractice && (
                                      <button
                                        type="button"
                                        onClick={() => handleSelectJourneyStage("practice")}
                                        className="rounded-lg border border-emerald-300/25 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold text-emerald-100 hover:bg-emerald-400/20"
                                      >
                                        Practice
                                      </button>
                                    )}
                                  </div>

                                </div>

                                {/* INTERACTIVE SUBJECT-AWARE UNIFIED SMARTBOARD */}

                                <InteractiveLearningCanvas
                                  key={`${selectedTopic?.id ?? "topic"}-${currentStep}`}
                                  subjectName={subjectData?.name}
                                  chapterName={chapter?.name}
                                  topicName={selectedTopic?.name}
                                  step={currentTeachingStep}
                                  stepIndex={currentStep}
                                  totalSteps={totalSteps}
                                  lesson={lesson}
                                  language={language}
                                  speechLines={speechLines}
                                  speechLineIndex={speechLineIndex}
                                  speechWordIndex={speechWordIndex}
                                  isSpeaking={isSpeaking}
                                  isPaused={isPaused}
                                  voiceEnabled={voiceEnabled}
                                  playbackRate={boardSpeed}
                                  replayTrigger={speechReplayKey}
                                  hasBoundaryEvents={hasBoundaryEvents}
                                  onTogglePause={() => setIsPaused((p) => !p)}
                                  onReplayExplanation={replaySpeech}
                                  onSpeedChange={handleBoardSpeedChange}
                                  onFocusPointChange={setBoardFocus}
                                  highlightSignal={boardHighlightSignal}
                                  simulationParamsBySim={simulationParamsBySim}
                                  onSimulationParamsChange={(simId, nextParams) => {
                                    setSimulationParamsBySim((prev) => ({
                                      ...prev,
                                      [simId]: nextParams,
                                    }));
                                  }}
                                  onSimulationChallengeComplete={(simId, summary) => {
                                    setStepInteractedMap((prev) => ({
                                      ...prev,
                                      [currentStep]: true,
                                    }));
                                    setBoardHighlightSignal({
                                      kind: "correct",
                                      label: "Lab Challenge Completed!",
                                      nonce: Date.now(),
                                    });
                                    setConsecutiveCorrectChecks((c) => c + 1);
                                    awardExplorationXp(
                                      10,
                                      summary,
                                      `sim-${simId}-${currentStep}`
                                    );
                                  }}
                                  onExplore={(detail) => {
                                    setStepInteractedMap((prev) => ({
                                      ...prev,
                                      [currentStep]: true,
                                    }));
                                    awardExplorationXp(
                                      5,
                                      `Great discovery: ${detail}!`,
                                      `${selectedTopic?.id ?? "t"}-${currentStep}`
                                    );
                                  }}
                                  overrideSimulationId={activeMikaRecommendedSim?.id ?? null}
                                  overrideSimulationNote={activeMikaRecommendedSim?.prompt ?? null}
                                  onClearSimulationOverride={() => setMikaRecommendedSim(null)}
                                  activeDemoPlan={activeMikaGuidedDemo?.plan ?? null}
                                  activeDemoStepIndex={activeMikaGuidedDemo?.stepIndex ?? 0}
                                  onSelectDemoStep={(idx) => {
                                    if (activeMikaGuidedDemo) {
                                      applyGuidedDemoStep(activeMikaGuidedDemo.plan, idx);
                                    }
                                  }}
                                  onDismissDemoPlan={() => setMikaGuidedDemo(null)}
                                />

                                {/* ==================================================
                                    SUBTITLE & LIVE CAPTIONS BAR
                                ================================================== */}

                                <div className="relative z-10 mt-3 rounded-2xl border border-cyan-300/15 bg-[#07152a]/85 px-4 py-3 backdrop-blur-xl">

                                  <div className="flex items-start justify-between gap-2.5">
                                    <div className="flex min-w-0 flex-1 items-start gap-2.5">

                                    <GraduationCap
                                      size={16}
                                      className="mt-0.5 shrink-0 text-cyan-300"
                                    />

                                    <div className="min-w-0 flex-1">

                                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">

                                        <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">

                                          <span
                                            className={`h-1.5 w-1.5 rounded-full ${
                                              isSpeaking
                                                ? "animate-pulse bg-cyan-300"
                                                : "bg-slate-600"
                                            }`}
                                          />

                                          Professor Mika

                                          <span
                                            data-testid="caption-sync-mode"
                                            className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-semibold normal-case text-slate-300"
                                          >
                                            {!isSpeaking
                                              ? "Captions ready"
                                              : hasBoundaryEvents
                                                ? "Word sync"
                                                : "Sentence sync"}
                                          </span>

                                        </span>

                                        {showCaptions ? (
                                        <p
                                          data-testid="live-captions-text"
                                          data-caption-sync={
                                            !isSpeaking
                                              ? "idle"
                                              : hasBoundaryEvents
                                                ? "word"
                                                : "sentence"
                                          }
                                          aria-live="polite"
                                          className={`text-sm font-medium leading-6 transition-colors ${
                                            isSpeaking && !hasBoundaryEvents
                                              ? "rounded-lg bg-cyan-400/10 px-2 py-0.5 text-cyan-100"
                                              : "text-slate-100"
                                          }`}
                                        >

                                          {isSpeaking && hasBoundaryEvents
                                            ? speechTokens.map(
                                                (
                                                  token,
                                                  index
                                                ) => {
                                                  const isWord =
                                                    !/^\s+$/.test(
                                                      token
                                                    );

                                                  if (
                                                    !isWord
                                                  ) {
                                                    return token;
                                                  }

                                                  const wordIndex =
                                                    speechTokens
                                                      .slice(
                                                        0,
                                                        index
                                                      )
                                                      .filter(
                                                        (
                                                          part
                                                        ) =>
                                                          !/^\s+$/.test(
                                                            part
                                                          )
                                                      )
                                                      .length;

                                                  const active =
                                                    wordIndex ===
                                                    speechWordIndex;

                                                  const spoken =
                                                    wordIndex <
                                                    speechWordIndex;

                                                  return (
                                                    <span
                                                      key={`${speechLineIndex}-${index}`}
                                                      className={
                                                        active
                                                          ? "rounded bg-cyan-300/20 px-0.5 text-cyan-200"
                                                          : spoken
                                                          ? "text-slate-400"
                                                          : "text-slate-100"
                                                      }
                                                    >
                                                      {
                                                        token
                                                      }
                                                    </span>
                                                  );
                                                }
                                              )
                                            : currentSpeechLine}

                                        </p>
                                        ) : (
                                          <p className="text-xs italic text-slate-400">
                                            Captions hidden — click CC to restore live subtitles.
                                          </p>
                                        )}

                                      </div>
                                      {speechCapabilitiesNote && (
                                        <p className="mt-1 text-[10px] text-slate-400">
                                          {speechCapabilitiesNote}
                                        </p>
                                      )}

                                    </div>
                                    </div>
                                    <button
                                      type="button"
                                      data-testid="toggle-captions-btn"
                                      aria-pressed={showCaptions}
                                      onClick={() => setShowCaptions((v) => !v)}
                                      className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-black transition ${
                                        showCaptions
                                          ? "border-cyan-300/35 bg-cyan-400/15 text-cyan-200"
                                          : "border-white/10 bg-white/5 text-slate-400"
                                      }`}
                                      title="Toggle live spoken captions"
                                    >
                                      CC
                                    </button>

                                  </div>

                                </div>

                                {/* WAVE 3 INTERACTIVE STUDENT PARTICIPATION CARD */}
                                {currentParticipationActivity && (
                                  <div className="relative z-10 mt-3">
                                    <StudentParticipationCard
                                      key={`${selectedTopic?.id ?? "topic"}-${currentStep}-${currentParticipationActivity.id}`}
                                      activity={currentParticipationActivity}
                                      askLoading={askLoading}
                                      onOutcome={(res) => {
                                        setStepInteractedMap((prev) => ({
                                          ...prev,
                                          [currentStep]: true,
                                        }));
                                        setBoardHighlightSignal({
                                          kind: res.correct ? "correct" : "incorrect",
                                          label: res.correct
                                            ? "Spot on!"
                                            : "Check highlighted concept",
                                          nonce: Date.now(),
                                        });
                                        if (res.correct) {
                                          setConsecutiveCorrectChecks((c) => c + 1);
                                          awardExplorationXp(
                                            8,
                                            "Awesome interactive participation (+8 XP)!",
                                            `part-${res.activityId}`
                                          );
                                        } else {
                                          setConsecutiveCorrectChecks(0);
                                          setWrongChecksInSession((w) => w + 1);
                                        }
                                      }}
                                      onAskMikaAboutMistake={(ctx) => {
                                        void sendAskMikaPrompt(
                                          language === "Hindi"
                                            ? `गतिविधि "${ctx.question}" में मैंने "${ctx.studentAnswer}" चुना। कृपया सरल उदाहरण से बताएं कि "${ctx.correctAnswer}" सही क्यों है।`
                                            : `In "${ctx.question}", I picked "${ctx.studentAnswer}".${ctx.studentReasoning ? ` My thinking was: "${ctx.studentReasoning}".` : ""} Can you explain why "${ctx.correctAnswer}" is right?`,
                                          { misconceptionContext: ctx }
                                        );
                                      }}
                                    />
                                  </div>
                                )}

                                {/* ==================================================
                                    IN-STEP QUICK UNDERSTANDING CHECK & ADAPTIVE HELP
                                ================================================== */}
                                {currentTeachingStep.question &&
                                  (currentTeachingStep.options?.length ?? 0) > 0 && (
                                    <div className="relative z-10 mt-3 rounded-2xl border border-indigo-300/15 bg-indigo-500/[0.06] p-3.5">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-[10px] font-black uppercase tracking-wider text-indigo-200">
                                          Quick Check (Step {currentStep + 1})
                                        </p>
                                        <button
                                          type="button"
                                          disabled={askLoading}
                                          onClick={() => {
                                            void sendAskMikaPrompt(
                                              language === "Hindi"
                                                ? `कृपया Step ${currentStep + 1} (${currentTeachingStep.title}) को बहुत सरल उदाहरण से समझाइए।`
                                                : `Please explain Step ${currentStep + 1} (${currentTeachingStep.title}) much simpler with an everyday example.`,
                                              { explicitConfusion: true }
                                            );
                                          }}
                                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-bold text-cyan-200 transition hover:bg-cyan-400/20 disabled:opacity-45"
                                        >
                                          <Lightbulb size={11} />
                                          {language === "Hindi" ? "और सरल समझाएं" : "Explain Simpler"}
                                        </button>
                                      </div>

                                      <p className="mt-1.5 text-xs font-bold text-white">
                                        {currentTeachingStep.question}
                                      </p>

                                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        {currentTeachingStep.options.map((opt) => {
                                          const pickedStepAns = stepCheckAnswers[currentStep];
                                          const checked = Boolean(stepCheckSubmitted[currentStep]);
                                          const isChosen = pickedStepAns === opt;
                                          const isRight =
                                            checked && opt === currentTeachingStep.correctAnswer;
                                          const isWrong =
                                            checked &&
                                            isChosen &&
                                            opt !== currentTeachingStep.correctAnswer;

                                          return (
                                            <button
                                              key={opt}
                                              type="button"
                                              onClick={() => {
                                                setStepCheckAnswers((prev) => ({
                                                  ...prev,
                                                  [currentStep]: opt,
                                                }));
                                                setStepCheckSubmitted((prev) => ({
                                                  ...prev,
                                                  [currentStep]: true,
                                                }));
                                                if (opt === currentTeachingStep.correctAnswer) {
                                                  setConsecutiveCorrectChecks((c) => c + 1);
                                                  awardExplorationXp(
                                                    5,
                                                    currentTeachingStep.celebration ||
                                                      "Spot on! You got that right!",
                                                    `step-check-${selectedTopic?.id ?? "t"}-${currentStep}`
                                                  );
                                                } else {
                                                  setConsecutiveCorrectChecks(0);
                                                  setWrongChecksInSession((w) => w + 1);
                                                  setMikaBanner(
                                                    language === "Hindi"
                                                      ? "कोई बात नहीं! नीचे दिए संकेत से दोबारा कोशिश करें या 'और सरल समझाएं' दबाएं।"
                                                      : "Not quite! Try again or click 'Explain Simpler' for a quick hint."
                                                  );
                                                }
                                              }}
                                              className={`rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition ${
                                                isRight
                                                  ? "border-emerald-400 bg-emerald-400/20 text-emerald-100"
                                                  : isWrong
                                                    ? "border-amber-400 bg-amber-400/20 text-amber-100"
                                                    : isChosen
                                                      ? "border-cyan-300 bg-cyan-400/15 text-white"
                                                      : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/35"
                                              }`}
                                            >
                                              {opt}
                                            </button>
                                          );
                                        })}
                                      </div>

                                      {stepCheckSubmitted[currentStep] &&
                                        stepCheckAnswers[currentStep] ===
                                          currentTeachingStep.correctAnswer && (
                                          <p className="mt-2 text-[11px] font-semibold text-emerald-300">
                                            ✓ {currentTeachingStep.celebration || "Great understanding!"}
                                          </p>
                                        )}

                                      {stepCheckSubmitted[currentStep] &&
                                        stepCheckAnswers[currentStep] &&
                                        stepCheckAnswers[currentStep] !==
                                          currentTeachingStep.correctAnswer && (
                                          <div className="mt-2.5 space-y-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2.5 text-[11px] text-amber-100">
                                            <span>
                                              Not quite! Share your thinking (optional) and let Mika explain this a different way.
                                            </span>
                                            <div className="flex flex-col gap-1.5 sm:flex-row">
                                              <input
                                                type="text"
                                                data-testid="step-check-reasoning-input"
                                                maxLength={200}
                                                value={stepCheckReasoning[currentStep] ?? ""}
                                                onChange={(e) =>
                                                  setStepCheckReasoning((prev) => ({
                                                    ...prev,
                                                    [currentStep]: e.target.value,
                                                  }))
                                                }
                                                aria-label="Share your thinking (optional)"
                                                placeholder="Share your thinking (optional)..."
                                                className="flex-1 rounded-lg border border-white/15 bg-slate-950/75 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-400 focus:border-cyan-300 focus:outline-none"
                                              />
                                              <button
                                                type="button"
                                                disabled={askLoading}
                                                onClick={() => {
                                                  const reason = (
                                                    stepCheckReasoning[currentStep] ?? ""
                                                  ).trim();
                                                  void sendAskMikaPrompt(
                                                    language === "Hindi"
                                                      ? `मैंने "${stepCheckAnswers[currentStep]}" चुना था, कृपया समझाएं कि "${currentTeachingStep.correctAnswer}" सही क्यों है।`
                                                      : `I picked "${stepCheckAnswers[currentStep]}".${reason ? ` My thinking was: "${reason}".` : ""} Can you explain why "${currentTeachingStep.correctAnswer}" is right using a different angle?`,
                                                    {
                                                      misconceptionContext: {
                                                        question: currentTeachingStep.question,
                                                        studentAnswer: stepCheckAnswers[currentStep],
                                                        correctAnswer: currentTeachingStep.correctAnswer,
                                                        studentReasoning: reason || undefined,
                                                        assessmentToken: currentTeachingStep.assessmentToken,
                                                      },
                                                    }
                                                  );
                                                }}
                                                className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-cyan-400 px-2.5 py-1.5 text-[10px] font-black text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                                              >
                                                <Lightbulb size={11} />
                                                {language === "Hindi"
                                                  ? "गलती समझाएं"
                                                  : "Why did I miss this?"}
                                              </button>
                                            </div>
                                          </div>
                                        )}

                                      {adaptiveDecision.suggestPrerequisiteCheck &&
                                        chapterPrerequisites.length > 0 && (
                                          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-100">
                                            <span className="font-bold">
                                              Quick NCERT Foundation:
                                            </span>
                                            {chapterPrerequisites.slice(0, 2).map((p) => (
                                              <Link
                                                key={p.id}
                                                href={p.href}
                                                className="inline-flex items-center gap-1 rounded-md border border-cyan-300/35 bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 hover:border-cyan-300"
                                              >
                                                Class {p.classNumber}: {p.conceptLabel} →
                                              </Link>
                                            ))}
                                          </div>
                                        )}
                                    </div>
                                  )}

                              </div>

                              )}

                              {classroomTab === "examples" &&
                                !showUnderstandingCheck &&
                                !lessonComplete && (
                                  <WorkedExamplesLab
                                    lesson={lesson}
                                    language={language}
                                    onGainXp={(amt, msg) =>
                                      awardExplorationXp(amt, msg)
                                    }
                                    onBackToConcept={() =>
                                      handleSelectJourneyStage("concept")
                                    }
                                    onGoToPractice={
                                      hasPractice
                                        ? () => handleSelectJourneyStage("practice")
                                        : undefined
                                    }
                                    onGoToQuiz={() =>
                                      handleSelectJourneyStage("quiz")
                                    }
                                  />
                                )}

                              {classroomTab === "practice" &&
                                !showUnderstandingCheck &&
                                !lessonComplete && (
                                  <PracticeLab
                                    lesson={lesson}
                                    adaptiveDecision={adaptiveDecision}
                                    prerequisites={chapterPrerequisites}
                                    onPracticeResult={(correct) => {
                                      if (correct) {
                                        setConsecutiveCorrectChecks((c) => c + 1);
                                      } else {
                                        setConsecutiveCorrectChecks(0);
                                        setWrongChecksInSession((w) => w + 1);
                                      }
                                    }}
                                    onGainXp={(amt, msg) =>
                                      awardExplorationXp(amt, msg)
                                    }
                                    onBackToConcept={() =>
                                      handleSelectJourneyStage("concept")
                                    }
                                    onGoToQuiz={() =>
                                      handleSelectJourneyStage("quiz")
                                    }
                                  />
                                )}

                              {showUnderstandingCheck && !lessonComplete && (
                                <FuturisticQuizPanel
                                  questions={activeQuizQuestions}
                                  quizAnswers={quizAnswers}
                                  quizConfidence={quizConfidence}
                                  commonMistakes={lesson?.commonMistakes ?? []}
                                  understandingResult={understandingResult}
                                  allQuizAnswered={allQuizAnswered}
                                  explainLoading={askLoading}
                                  serverVerification={quizServerVerification}
                                  onSelectAnswer={(qIndex, option) => {
                                    if (!understandingResult) {
                                      setQuizAnswers((prev) => ({
                                        ...prev,
                                        [qIndex]: option,
                                      }));
                                      if (qIndex === 0) {
                                        setUnderstandingAnswer(option);
                                      }
                                    }
                                  }}
                                  onSelectConfidence={(qIndex, level) => {
                                    if (!understandingResult) {
                                      setQuizConfidence((prev) => ({
                                        ...prev,
                                        [qIndex]: level,
                                      }));
                                    }
                                  }}
                                  onExplainMistake={(ctx) => {
                                    const activeToken =
                                      quizFollowUpTokensRef.current[ctx.questionIndex] ??
                                      ctx.assessmentToken;
                                    // Consume local reference once forwarded so follow-up clicks don't replay stale tokens
                                    if (quizFollowUpTokensRef.current[ctx.questionIndex]) {
                                      delete quizFollowUpTokensRef.current[ctx.questionIndex];
                                    }
                                    void sendAskMikaPrompt(
                                      language === "Hindi"
                                        ? `क्विज़ प्रश्न "${ctx.question}" में मैंने "${ctx.studentAnswer}" चुना। कृपया सरल उदाहरण से बताएं कि "${ctx.correctAnswer}" सही क्यों है।`
                                        : ctx.isCorrect
                                          ? `For the quiz question "${ctx.question}", I answered "${ctx.studentAnswer}".${ctx.studentReasoning ? ` My reasoning is: "${ctx.studentReasoning}".` : ""} Please verify my understanding!`
                                          : `In the quiz question "${ctx.question}", I picked "${ctx.studentAnswer}". Please explain clearly why "${ctx.correctAnswer}" is right!`,
                                      {
                                        misconceptionContext: {
                                          question: ctx.question,
                                          studentAnswer: ctx.studentAnswer,
                                          correctAnswer: ctx.correctAnswer,
                                          isCorrect: ctx.isCorrect,
                                          confidence: ctx.confidence,
                                          studentReasoning: ctx.studentReasoning,
                                          assessmentToken: activeToken,
                                        },
                                      }
                                    );
                                  }}
                                  onCheckAnswers={checkUnderstanding}
                                  onRetryQuiz={() => {
                                    setQuizAnswers({});
                                    setQuizConfidence({});
                                    setUnderstandingAnswer(null);
                                    setUnderstandingResult(false);
                                    quizFollowUpTokensRef.current = {};
                                    setQuizServerVerification({ status: "idle" });
                                    setMikaBanner("Fresh round! Take your time on each question.");
                                  }}
                                  onFinishTopic={() => {
                                    if (activeQuizQuestions.length > 0) {
                                      finishUnderstandingCheck();
                                    } else {
                                      setLessonComplete(true);
                                      setShowUnderstandingCheck(false);
                                      void persistStudentProgress(1, 1);
                                    }
                                  }}
                                  onBackToLesson={() =>
                                    handleSelectJourneyStage("concept")
                                  }
                                />
                              )}

                              {lessonComplete && (
                                <div className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-white/10 bg-white/[0.04] px-6 py-8 text-center backdrop-blur-2xl lg:min-h-[440px]">
                                  <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-400/10">
                                    <CheckCircle2 size={32} className="text-emerald-300" />
                                  </div>
                                  <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                                    Teaching complete
                                  </p>
                                  <h3 className="mt-2 text-xl font-black">Great job! 🎉</h3>
                                  <p className="mt-3 max-w-md text-xs leading-5 text-slate-400">
                                    {lesson.completionMessage ||
                                      lesson.summary ||
                                      "You completed the teaching steps for this topic."}
                                  </p>

                                  {earnedReward && (
                                    <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-[11px] font-bold text-emerald-200">
                                      <span>
                                        Score: {earnedReward.score}/{earnedReward.total}
                                      </span>
                                      {earnedReward.duplicatePrevented ? (
                                        <span>• Already completed (best score saved)</span>
                                      ) : (
                                        <>
                                          <span>• +{earnedReward.xp} XP</span>
                                          <span>• +{earnedReward.coins} Coins</span>
                                        </>
                                      )}
                                      {progressSaveStatus === "saved" && (
                                        <span className="text-cyan-200">• Saved to Dashboard</span>
                                      )}
                                      {progressSaveStatus === "unauthenticated" && (
                                        <span className="text-amber-200">• Sign in to save progress</span>
                                      )}
                                    </div>
                                  )}

                                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                    {prevTopic && (
                                      <button
                                        type="button"
                                        onClick={() => jumpToAdjacentTopic(prevTopic)}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-cyan-400/30"
                                      >
                                        <ArrowLeft size={14} />
                                        Previous Topic
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={restartLesson}
                                      className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 transition hover:bg-cyan-300"
                                    >
                                      <RotateCcw size={14} />
                                      Review Lesson
                                    </button>

                                    {nextTopic && !demoMode && (
                                      <button
                                        type="button"
                                        onClick={() => jumpToAdjacentTopic(nextTopic)}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2.5 text-xs font-black text-white transition hover:scale-[1.02]"
                                      >
                                        Next: {nextTopic.name}
                                        <ArrowRight size={14} />
                                      </button>
                                    )}

                                    {demoMode && (
                                      <button
                                        type="button"
                                        onClick={() => router.push("/try-mika")}
                                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2.5 text-xs font-black text-white transition hover:scale-[1.02]"
                                      >
                                        Try Another Free Topic
                                        <ArrowRight size={14} />
                                      </button>
                                    )}
                                  </div>

                                  {demoMode && demoCompletedCount >= 3 && (
                                    <button
                                      type="button"
                                      onClick={() => router.push("/login?reason=demo-complete")}
                                      className="mt-3 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-xs font-black text-white transition hover:bg-white/10"
                                    >
                                      Create Free Account
                                      <ArrowRight size={14} />
                                    </button>
                                  )}
                                </div>
                              )}

                            </div>

                          </div>

                          {/* ==================================================
                              CONTROLS & PROGRESS (TEACHING PHASE ONLY)
                          ================================================== */}
                          {currentTeachingStep &&
                            classroomTab === "concept" &&
                            !showUnderstandingCheck &&
                            !lessonComplete && (
                            <>

                          <div className="flex items-center justify-center gap-2 px-4 pb-3 pt-2">

                            <button
                              type="button"
                              onClick={() => {

                                if (
                                  currentStep <=
                                  0
                                ) {
                                  return;
                                }

                                stopSpeaking();
                                lipSyncDriver.stop();
                                setAskSpeakingActive(false);
                                setIsSpeaking(false);

                                speechRunRef.current +=
                                  1;

                                setCurrentStep(
                                  (
                                    step
                                  ) =>
                                    step -
                                    1
                                );

                                setSpeechLineIndex(
                                  0
                                );

                                setSpeechWordIndex(
                                  0
                                );

                                setSpeechFinished(
                                  false
                                );

                                setIsPaused(
                                  false
                                );

                              }}
                              disabled={
                                currentStep ===
                                0
                              }
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[10px] font-bold text-slate-300 transition hover:border-cyan-300/20 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                            >
                              <ArrowLeft
                                size={12}
                              />

                              Previous
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setIsPaused(
                                  (
                                    paused
                                  ) =>
                                    !paused
                                )
                              }
                              aria-label={
                                isPaused
                                  ? "Resume lesson"
                                  : "Pause lesson"
                              }
                              title={
                                isPaused
                                  ? "Resume lesson"
                                  : "Pause lesson"
                              }
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                isPaused
                                  ? "border-cyan-300/30 bg-cyan-400/15 text-cyan-200"
                                  : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-cyan-300/20 hover:bg-white/[0.08] hover:text-white"
                              }`}
                            >
                              {isPaused ? (
                                <Play
                                  size={12}
                                />
                              ) : (
                                <Pause
                                  size={12}
                                />
                              )}
                            </button>

                            {!isLastTeachingStep ? (

                              <button
                                type="button"
                                onClick={
                                  nextStep
                                }
                                disabled={
                                  isPaused
                                }
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-cyan-300/20 bg-cyan-400/10 px-3 text-[10px] font-bold text-cyan-200 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-25"
                              >
                                Next

                                <ArrowRight
                                  size={12}
                                />
                              </button>

                            ) : (

                              <button
                                type="button"
                                onClick={
                                  nextStep
                                }
                                disabled={
                                  isPaused
                                }
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-cyan-300/20 bg-cyan-400/10 px-3 text-[10px] font-bold text-cyan-200 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-25"
                              >
                                Understanding Check

                                <ArrowRight
                                  size={12}
                                />
                              </button>

                            )}

                          </div>

                          {/* ==================================================
                              PROGRESS
                          ================================================== */}

                          <div className="px-4 pb-3">

                            <div className="mb-1 flex items-center justify-between">

                              <span className="text-[9px] text-slate-500">
                                Teaching progress
                              </span>

                              <span className="text-[9px] font-bold text-cyan-300">
                                {
                                  currentStep +
                                    1
                                }
                                /
                                {
                                  totalSteps
                                }
                              </span>

                            </div>

                            <div className="h-1.5 overflow-hidden rounded-full bg-white/5">

                              <div
                                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-400 transition-all duration-500"
                                style={{
                                  width: `${
                                    ((currentStep +
                                      1) /
                                      Math.max(
                                        totalSteps,
                                        1
                                      )) *
                                    100
                                  }%`,
                                }}
                              />

                            </div>

                          </div>

                            </>
                          )}

                        </div>

                    )}

                  </>
                )}

                {/* ==================================================
                    KEY TAKEAWAYS & ASK MIKA FOLLOW-UP
                ================================================== */}

                {lesson && (
                  <div className="grid gap-4 border-t border-white/5 px-5 py-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-black uppercase tracking-widest text-cyan-300">
                          Key Takeaways
                        </p>
                        <div className="flex items-center gap-2 text-[10px]">
                          {prevTopic && (
                            <button
                              type="button"
                              onClick={() => jumpToAdjacentTopic(prevTopic)}
                              className="rounded-lg border border-white/10 px-2 py-1 text-slate-300 hover:text-white"
                            >
                              ← Prev Topic
                            </button>
                          )}
                          {nextTopic && !demoMode && (
                            <button
                              type="button"
                              onClick={() => jumpToAdjacentTopic(nextTopic)}
                              className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 px-2 py-1 text-cyan-200 hover:bg-cyan-400/20"
                            >
                              Next Topic →
                            </button>
                          )}
                        </div>
                      </div>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-5 text-slate-300">
                        {(lesson.keyPoints ?? []).slice(0, 4).map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <FuturisticAskMika
                      messages={askMessages}
                      inputValue={askInput}
                      loading={askLoading}
                      error={askError}
                      triedStrategiesCount={triedStrategies.length}
                      onChangeInput={setAskInput}
                      onSubmit={(e) => handleAskMikaSubmit(e)}
                      onQuickPrompt={(promptText, strategy) => {
                        void sendAskMikaPrompt(promptText, { strategy });
                      }}
                      onLaunchSimulation={(simId, title, prompt) => {
                        setMikaRecommendedSim({
                          stepKey: currentStepStrategyKey,
                          id: simId,
                          title,
                          prompt,
                        });
                        setShowUnderstandingCheck(false);
                        setClassroomTab("concept");
                        setBoardHighlightSignal({
                          kind: "focus",
                          label: `Interactive Lab • ${title}`,
                          nonce: Date.now(),
                        });
                        setMikaBanner(`Mika opened ${title} on your board!`);
                        classroomRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      onApplyDemoStep={(plan, stepIndex) => {
                        applyGuidedDemoStep(plan, stepIndex);
                        classroomRef.current?.scrollIntoView({
                          behavior:
                            typeof window !== "undefined" &&
                            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
                              ? "auto"
                              : "smooth",
                          block: "start",
                        });
                      }}
                      onRateStrategy={(strategy, helpful) => {
                        recordStrategyOutcome(activeStudentId, strategy, helpful);
                        if (!helpful) {
                          setFailedStrategiesByStep((prev) => {
                            const existing = prev[currentStepStrategyKey] ?? [];
                            if (existing.includes(strategy)) return prev;
                            return {
                              ...prev,
                              [currentStepStrategyKey]: [...existing, strategy],
                            };
                          });
                        }
                        if (
                          !demoMode &&
                          activeStudentId !== "guest" &&
                          classData &&
                          subjectData &&
                          chapter &&
                          selectedTopic
                        ) {
                          const conceptKey = buildTopicCheckpointKey({
                            classNumber: classData.class_number,
                            subjectSlug: subjectData.slug,
                            chapterSlug: chapter.slug || chapter.id,
                            topicSlug: selectedTopic.slug,
                          });
                          void syncLearningEventToCloud(activeStudentId, {
                            client_event_id: `strat-${conceptKey}-${strategy}-${Date.now()}`,
                            concept_key: conceptKey,
                            class_number: classData.class_number,
                            subject_slug: subjectData.slug,
                            chapter_slug: chapter.slug || chapter.id,
                            topic_slug: selectedTopic.slug,
                            event_type: "strategy_feedback",
                            occurred_at: new Date().toISOString(),
                            metadata: { strategy, helpful },
                          });
                        }
                        if (helpful) {
                          setMikaBanner(
                            "Got it! Mika will prioritize this explanation style for you."
                          );
                        }
                      }}
                      onTryAnotherWay={() => {
                        const lastMikaStrategy = [...askMessages]
                          .reverse()
                          .find((m) => m.role === "mika" && m.strategyUsed)
                          ?.strategyUsed;
                        if (lastMikaStrategy) {
                          setFailedStrategiesByStep((prev) => {
                            const existing = prev[currentStepStrategyKey] ?? [];
                            if (existing.includes(lastMikaStrategy)) return prev;
                            return {
                              ...prev,
                              [currentStepStrategyKey]: [...existing, lastMikaStrategy],
                            };
                          });
                        }
                        void sendAskMikaPrompt(
                          language === "Hindi"
                            ? `मैं अभी भी "${currentTeachingStep?.title || selectedTopic?.name || "इस विषय"}" को लेकर थोड़ा उलझन में हूँ। कृपया किसी बिल्कुल नए तरीके से समझाएं।`
                            : language === "Hinglish"
                              ? `Mujhe abhi bhi "${currentTeachingStep?.title || selectedTopic?.name || "is topic"}" mein thoda confusion hai. Please kisi bilkul naye tareeke se samjhaiye.`
                              : `I am still confused about "${currentTeachingStep?.title || selectedTopic?.name || "this step"}". Please explain it using a completely different way.`,
                          {
                            explicitConfusion: true,
                            extraFailedStrategy: lastMikaStrategy,
                          }
                        );
                      }}
                    />
                  </div>
                )}

                {/* ==================================================
                    CLASSROOM FOOTER
                ================================================== */}

                <div className="border-t border-white/5 px-5 py-2 text-center">

                  <p className="text-[9px] text-slate-600">
                    Learn • Practice • Master
                  </p>

                </div>

              </div>

            </div>

          </section>

        </div>

        {/* ==================================================
            PAGE FOOTER
        ================================================== */}

        <div className="mt-5 text-center">

          <p className="text-[10px] text-slate-600">
            One topic at a time. One step closer. 🚀
          </p>

        </div>

      </div>

    </main>
  );
}