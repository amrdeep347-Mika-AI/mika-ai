"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";

import { demoLesson } from "@/lib/classroom/demoLesson";
import type { Lesson } from "@/lib/ai/types";

import MikaAvatar from "@/components/classroom/MikaAvatar";
import Whiteboard from "@/components/classroom/Whiteboard";
import QuestionCard from "@/components/classroom/QuestionCard";
import NextButton from "@/components/classroom/NextButton";
import LessonComplete from "@/components/classroom/LessonComplete";
import AskMika from "@/components/classroom/AskMika";
import VoiceControls from "@/components/classroom/VoiceControls";
import ClassroomHeader from "@/components/classroom/ClassroomHeader";

import { WhiteboardCommand } from "@/lib/whiteboard/types";
import { runActions } from "@/lib/classroom/actionQueue";
import { speak, stopSpeaking } from "@/lib/speech/speak";
import {
  ClassroomBrain,
  createBrain,
} from "@/lib/classroom/brain";

interface Props {
  classId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  mode?: "demo" | "live";
}

export default function MikaClassroom({
  classId,
  subjectId,
  chapterId,
  topicId,
  mode = "live",
}: Props) {
  // ======================================================
  // LESSON STATE
  // ======================================================

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentStep, setCurrentStep] = useState(0);

  // ======================================================
  // ANSWER / PROGRESS STATE
  // ======================================================

  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [lessonCompleted, setLessonCompleted] = useState(false);

  const [score, setScore] = useState(0);
  const [xp, setXp] = useState(0);
  const [coins, setCoins] = useState(0);

  // ======================================================
  // WHITEBOARD
  // ======================================================

  const [commands, setCommands] = useState<WhiteboardCommand[]>([]);
  const commandsRef = useRef<WhiteboardCommand[]>([]);

  // ======================================================
  // MIKA / AI STATE
  // ======================================================

  const [studentQuestion, setStudentQuestion] = useState("");

  const [messages, setMessages] = useState<
    {
      role: "student" | "mika";
      text: string;
    }[]
  >([]);

  const [brain, setBrain] = useState<ClassroomBrain | null>(null);

  const [chatLoading, setChatLoading] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);

  const [pose, setPose] = useState<
    | "idle"
    | "talking"
    | "thinking"
    | "pointing"
    | "writing"
    | "celebrating"
    | "waving"
  >("idle");

  // ======================================================
  // VOICE / SUBTITLE STATE
  // ======================================================

  const [isMuted, setIsMuted] = useState(false);
  const [subtitleIndex, setSubtitleIndex] = useState(0);

  // ======================================================
  // FULLSCREEN
  // ======================================================

  const classroomRef = useRef<HTMLElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  // ======================================================
  // LOAD / RESET LESSON
  // ======================================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoading(true);
      setLesson(null);

      setMessages([]);
      setCommands([]);
      commandsRef.current = [];

      setCurrentStep(0);

      setSelectedAnswer("");
      setShowResult(false);
      setLessonCompleted(false);

      setScore(0);
      setXp(0);
      setCoins(0);

      setSubtitleIndex(0);
      setIsSpeaking(false);
      setPose("idle");

      stopSpeaking();

      void loadLesson();
    }, 0);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, subjectId, chapterId, topicId, mode]);

  // ======================================================
  // FULLSCREEN
  // ======================================================

  async function toggleFullscreen() {
    if (typeof document === "undefined") {
      return;
    }

    try {
      if (!document.fullscreenElement) {
        await classroomRef.current?.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
    }
  }

  useEffect(() => {
    function handleFullscreenChange() {
      setFullscreen(Boolean(document.fullscreenElement));
    }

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
  // STEP CHANGE
  // ======================================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSubtitleIndex(0);
      setIsSpeaking(false);
      setPose("idle");

      stopSpeaking();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [currentStep]);

  // ======================================================
  // LOAD LESSON
  // ======================================================

  async function loadLesson() {
    if (mode === "demo") {
      setLesson(demoLesson);
      setBrain(createBrain(demoLesson.title));
      setLoading(false);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    try {
      const response = await fetch("/api/lesson", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          className: classId,
          subject: subjectId,
          chapter: chapterId,
          topic: topicId,
        }),
      });

      const data = await response.json();

      console.log("LESSON RESPONSE:", data);

      if (!response.ok) {
        console.error("Lesson API Error:", data);
        setLesson(null);
        return;
      }

      if (
        !data?.teachingSteps ||
        !Array.isArray(data.teachingSteps) ||
        data.teachingSteps.length === 0
      ) {
        console.error("Invalid lesson:", data);
        setLesson(null);
        return;
      }

      setLesson(data);
      setBrain(createBrain(data.title));

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (error) {
      console.error("Failed to load lesson:", error);
      setLesson(null);
    } finally {
      setLoading(false);
    }
  }

  // ======================================================
  // NEXT STEP
  // ======================================================

  async function nextStep() {
    if (!lesson) {
      return;
    }

    stopSpeaking();

    if (currentStep < lesson.teachingSteps.length - 1) {
      setCurrentStep((previous) => previous + 1);

      setCommands([]);
      commandsRef.current = [];

      setShowResult(false);
      setSelectedAnswer("");
    } else {
      await saveProgress();
      setLessonCompleted(true);
      setPose("celebrating");
    }
  }

  // ======================================================
  // ASK MIKA
  // ======================================================

  async function askMika() {
    await askQuestion(studentQuestion);
    setStudentQuestion("");
  }

  async function askQuestion(question: string) {
    if (!lesson || !question.trim()) {
      return;
    }

    const updatedBrain: ClassroomBrain = brain
      ? {
          ...brain,
          currentStep,
          messages: [
            ...brain.messages,
            {
              role: "student",
              text: question,
            },
          ],
        }
      : {
          ...createBrain(lesson.title),
          currentStep,
          messages: [
            {
              role: "student",
              text: question,
            },
          ],
        };

    setBrain(updatedBrain);
    setChatLoading(true);
    setPose("thinking");

    try {
      const response = await fetch("/api/classroom-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          className: classId,
          subject: subjectId,
          chapter: chapterId,
          topic: topicId,
          lessonSpeech:
            lesson.teachingSteps[currentStep]?.teacherSpeech ?? "",
          studentQuestion: question,
          brain: updatedBrain,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("Classroom chat error:", data);
        return;
      }

      // Add student's message.
      setMessages((previous) => [
        ...previous,
        {
          role: "student",
          text: question,
        },
      ]);

      await runActions(data.actions ?? [], {
        speak: async (text) => {
          console.log("Mika says:", text);

          if (isMuted) {
            return;
          }

          await speak(text, {
            onStart: () => {
              setIsSpeaking(true);
              setPose("talking");
              setSubtitleIndex(0);
            },

            onBoundary: (event) => {
              setSubtitleIndex(event.charIndex ?? 0);
            },

            onEnd: () => {
              setIsSpeaking(false);
              setPose("idle");
              setSubtitleIndex(text.length);
            },
          });
        },

        draw: async (commandsToDraw) => {
          const { animateDrawing } = await import(
            "@/lib/whiteboard/animate"
          );

          const { placeCommand } = await import(
            "@/lib/whiteboard/layout"
          );

          const placedCommands = commandsToDraw.map(placeCommand);

          await animateDrawing(
            commandsRef.current,
            placedCommands,
            (visible) => {
              commandsRef.current = visible;
              setCommands(visible);
            }
          );
        },

        erase: async () => {
          const { resetLayout } = await import(
            "@/lib/whiteboard/layout"
          );

          resetLayout();

          commandsRef.current = [];
          setCommands([]);
        },

        wait: async (duration) => {
          await new Promise<void>((resolve) => {
            setTimeout(resolve, duration);
          });
        },

        animation: async (name) => {
          console.log("Animation:", name);

          if (name === "thinking") {
            setPose("thinking");
          } else if (name === "pointing") {
            setPose("pointing");
          } else if (name === "writing") {
            setPose("writing");
          } else if (name === "celebrating") {
            setPose("celebrating");
          } else {
            setPose("idle");
          }
        },

        question: async (text) => {
          setMessages((previous) => [
            ...previous,
            {
              role: "mika",
              text,
            },
          ]);
        },
      });

      const mikaMessages = (data.actions ?? [])
        .filter(
          (action: { type?: string; text?: string }) =>
            action.type === "speak"
        )
        .map((action: { type?: string; text?: string }) => ({
          role: "mika" as const,
          text: action.text ?? "",
        }));

      setMessages((previous) => [
        ...previous,
        ...mikaMessages,
      ]);

      setBrain((previous) =>
        previous
          ? {
              ...previous,
              messages: [
                ...previous.messages,
                ...mikaMessages,
              ],
            }
          : previous
      );
    } catch (error) {
      console.error("Ask Mika error:", error);
      setPose("idle");
    } finally {
      setChatLoading(false);
    }
  }

  // ======================================================
  // CHECK ANSWER
  // ======================================================

  function checkAnswer(option: string) {
    if (showResult) {
      return;
    }

    setSelectedAnswer(option);
    setShowResult(true);

    if (option === step?.correctAnswer) {
      setScore((previous) => previous + 1);
      setXp((previous) => previous + 10);
      setCoins((previous) => previous + 5);

      setPose("celebrating");
    } else {
      setPose("thinking");
    }
  }

  // ======================================================
  // SAVE PROGRESS
  // ======================================================

  async function saveProgress() {
    if (mode === "demo") {
      return;
    }

    try {
      const response = await fetch("/api/progress", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          class_id: classId,
          subject_id: subjectId,
          chapter_id: chapterId,
          topic_id: topicId,

          lesson_title: lesson?.title ?? "",

          score,

          total_questions:
            lesson?.teachingSteps.length ?? 0,

          xp,
          coins,
        }),
      });

      if (!response.ok) {
        return;
      }

      const result = await response.json();

      console.log("Progress saved:", result);
    } catch (error) {
      console.error("Failed to save progress:", error);
    }
  }

  // ======================================================
  // REPLAY SPEECH
  // ======================================================

  function replaySpeech() {
    if (!step || isMuted) {
      return;
    }

    const text = step.teacherSpeech ?? "";

    if (!text.trim()) {
      return;
    }

    stopSpeaking();

    setSubtitleIndex(0);
    setIsSpeaking(true);
    setPose("talking");

    void speak(text, {
      onStart: () => {
        setIsSpeaking(true);
        setPose("talking");
        setSubtitleIndex(0);
      },

      onBoundary: (event) => {
        setSubtitleIndex(event.charIndex ?? 0);
      },

      onEnd: () => {
        setIsSpeaking(false);
        setPose("idle");
        setSubtitleIndex(text.length);
      },
    });
  }

  // ======================================================
  // LOADING
  // ======================================================

  if (loading) {
    return (
      <main className="min-h-screen bg-[#040816] px-6 py-20 text-white">
        <div className="mx-auto max-w-6xl text-center">
          <div className="animate-bounce text-7xl">
            🤖
          </div>

          <h1 className="mt-6 text-3xl font-bold">
            Mika is preparing
          </h1>

          <p className="mt-3 text-xl font-semibold text-cyan-300">
            {topicId?.replaceAll("-", " ") ||
              "Welcome Lesson"}
          </p>

          <p className="mt-3 text-slate-400">
            Checking your previous progress and generating
            the best lesson.
          </p>
        </div>
      </main>
    );
  }

  // ======================================================
  // LESSON ERROR
  // ======================================================

  if (!lesson) {
    return (
      <main className="min-h-screen bg-[#040816] px-6 py-20 text-white">
        <div className="mx-auto max-w-6xl text-center">
          <h1 className="text-3xl font-bold">
            Failed to load lesson.
          </h1>

          <p className="mt-4 text-slate-400">
            Please try again in a few moments.
          </p>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadLesson();
            }}
            className="mt-8 rounded-xl bg-cyan-400 px-5 py-3 font-bold text-slate-950 transition hover:bg-cyan-300"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  // ======================================================
  // CURRENT STEP
  // ======================================================

  const step = lesson.teachingSteps?.[currentStep];

  if (!step) {
    return (
      <main className="min-h-screen bg-[#040816] px-6 py-20 text-white">
        <div className="mx-auto max-w-6xl text-center">
          <h1 className="text-3xl font-bold text-red-400">
            Lesson could not be loaded
          </h1>

          <p className="mt-4 text-slate-400">
            Please try again in a few moments.
          </p>
        </div>
      </main>
    );
  }

  // ======================================================
  // SUBTITLE
  // ======================================================

  const speechText = step.teacherSpeech ?? "";

  const safeSubtitleIndex = Math.min(
    Math.max(0, subtitleIndex),
    speechText.length
  );

  const visibleSubtitle = speechText.slice(
    0,
    safeSubtitleIndex
  );

  const remainingSubtitle = speechText.slice(
    safeSubtitleIndex
  );

  // ======================================================
  // CLASSROOM
  // ======================================================

  return (
    <main
      ref={classroomRef}
      className={`min-h-screen bg-[#040816] text-white ${
        fullscreen ? "overflow-auto" : ""
      }`}
    >
      {/* ==================================================
          HEADER
      ================================================== */}

      <ClassroomHeader
        title={lesson.title}
        current={currentStep + 1}
        total={lesson.teachingSteps.length}
        xp={xp}
        coins={coins}
        fullscreen={fullscreen}
        onFullscreen={toggleFullscreen}
      />

      {/* ==================================================
          MAIN CLASSROOM
      ================================================== */}

      <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 lg:py-7">
        <div className="grid gap-5 lg:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.65fr)]">
          {/* ==================================================
              MIKA
          ================================================== */}

          <section className="relative overflow-hidden rounded-3xl border border-cyan-400/10 bg-[#081321]/90 p-4 shadow-2xl shadow-cyan-950/20 sm:p-6">
            <div className="pointer-events-none absolute -left-20 top-10 h-56 w-56 rounded-full bg-cyan-400/10 blur-[100px]" />

            <div className="relative z-10 flex min-h-[360px] items-center justify-center sm:min-h-[460px]">
              <MikaAvatar
                speech={step.teacherSpeech}
                isSpeaking={isSpeaking}
                pose={pose}
              />
            </div>

            <div className="relative z-10 mt-2 rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-[0.25em] text-cyan-300">
                  Professor Mika
                </span>

                <span className="text-[10px] text-slate-500">
                  {isSpeaking ? "Speaking" : "Ready"}
                </span>
              </div>

              <p className="min-h-10 text-sm leading-6 text-slate-300">
                <span className="text-cyan-200">
                  {visibleSubtitle}
                </span>
                {remainingSubtitle}
              </p>
            </div>
          </section>

          {/* ==================================================
              WHITEBOARD
          ================================================== */}

          <section className="rounded-3xl border border-cyan-400/10 bg-[#081321]/90 p-4 shadow-2xl shadow-cyan-950/20 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-cyan-300">
                  Mika&apos;s Whiteboard
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Watch the concept appear as Mika teaches.
                </p>
              </div>

              <button
                type="button"
                onClick={replaySpeech}
                className="flex h-9 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-semibold text-slate-300 transition hover:border-cyan-300/30 hover:text-cyan-300"
                aria-label="Replay Mika"
              >
                <RotateCcw size={14} />
                Replay
              </button>
            </div>

            <div className="min-h-[360px] overflow-hidden rounded-2xl border border-white/10 bg-white">
              <Whiteboard
                instruction={step.boardInstruction}
                animation={step.animation}
                commands={commands}
              />
            </div>
          </section>
        </div>

        {/* ==================================================
            LIVE SUBTITLES
        ================================================== */}

        <div className="mt-5 rounded-3xl border border-cyan-400/10 bg-[#081321]/90 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-cyan-300">
                Live subtitles
              </p>

              <p className="mt-2 text-base font-semibold leading-7 text-slate-200 sm:text-lg">
                <span className="text-cyan-300">
                  {visibleSubtitle}
                </span>
                {remainingSubtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsMuted((value) => {
                  const nextValue = !value;

                  if (nextValue) {
                    stopSpeaking();
                    setIsSpeaking(false);
                    setPose("idle");
                  }

                  return nextValue;
                });
              }}
              className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-xs font-bold text-slate-300 transition hover:border-cyan-300/30 hover:text-cyan-300"
            >
              {isMuted ? (
                <VolumeX size={15} />
              ) : (
                <Volume2 size={15} />
              )}

              {isMuted ? "Voice off" : "Voice on"}
            </button>
          </div>
        </div>

        {/* ==================================================
            ASK MIKA
        ================================================== */}

        <div className="mt-5">
          <AskMika
            question={studentQuestion}
            loading={chatLoading}
            onChange={setStudentQuestion}
            onAsk={askMika}
          />

          <div className="mt-3">
            <VoiceControls
              onTranscript={async (text) => {
                setStudentQuestion(text);
                await askQuestion(text);
                setStudentQuestion("");
              }}
            />
          </div>
        </div>

        {/* ==================================================
            CLASSROOM CONVERSATION
        ================================================== */}

        {messages.length > 0 && (
          <div className="mt-5 rounded-3xl border border-cyan-400/10 bg-[#081321]/90 p-4 shadow-xl sm:p-6">
            <h2 className="mb-4 text-lg font-black text-white">
              Classroom conversation
            </h2>

            <div className="space-y-4">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={
                    message.role === "student"
                      ? "text-right"
                      : "text-left"
                  }
                >
                  <div
                    className={`inline-block max-w-xl rounded-2xl px-4 py-3 text-sm ${
                      message.role === "student"
                        ? "bg-cyan-400 text-slate-950"
                        : "border border-white/10 bg-white/[0.04] text-slate-200"
                    }`}
                  >
                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wider opacity-60">
                      {message.role === "student"
                        ? "You"
                        : "Mika"}
                    </div>

                    <div className="whitespace-pre-wrap">
                      {message.text}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================
            QUESTION / COMPLETION
        ================================================== */}

        <div className="mt-5 rounded-3xl border border-cyan-400/10 bg-[#081321]/90 p-4 sm:p-6">
          <QuestionCard
            question={step.question}
            options={step.options}
            correctAnswer={step.correctAnswer}
            celebration={step.celebration}
            selectedAnswer={selectedAnswer}
            showResult={showResult}
            onAnswer={checkAnswer}
          />

          {showResult && !lessonCompleted && (
            <NextButton
              isLastStep={
                currentStep ===
                lesson.teachingSteps.length - 1
              }
              onClick={nextStep}
            />
          )}

          {lessonCompleted && (
            <LessonComplete
              title={lesson.title}
              score={score}
              totalQuestions={lesson.teachingSteps.length}
              xp={xp}
              coins={coins}
            />
          )}
        </div>
      </div>
    </main>
  );
}