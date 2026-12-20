import type {
  MikaLessonContext,
  MikaSubjectMood,
  MikaTeacherBehavior,
} from "../types/teacher";
import { resolveTeacherExpression } from "../controllers/TeacherExpressionController";
import { analyzeSpeechCueForSync } from "./speechAnimationSync";

const MATH_KEYWORDS =
  /\b(math|mathematics|algebra|geometry|fraction|number|equation|triangle|shape|circle|angle|formula|multiply|divide|subtract|add|ratio|decimal|percent|area|perimeter|integer|mensuration)\b|गणित|भिन्न|संख्या|आकार|कोण|समीकरण/i;

const SCIENCE_KEYWORDS =
  /\b(science|physics|chemistry|biology|experiment|force|energy|motion|atom|molecule|cell|plant|light|magnet|gravity|electric|matter|reaction|solar|water|discovery)\b|विज्ञान|प्रयोग|ऊर्जा|बल|प्रकाश|कोशिका/i;

const LANGUAGE_KEYWORDS =
  /\b(english|hindi|sanskrit|grammar|poem|story|verb|noun|sentence|reading|vocabulary|pronunciation)\b|हिंदी|व्याकरण|कविता|कहानी/i;

const QUESTION_KEYWORDS =
  /\?|^\s*(what|why|how|which|where|when|who|can you|do you|try to|think about|guess)\b|बताओ|क्या|क्यों|कैसे|कौन|समझाइए/i;

const DIFFICULT_CONCEPT_KEYWORDS =
  /\b(carefully|important|notice|remember|tricky|key rule|step by step|formula|theorem|proof|concept|observe closely|pay attention|crucial)\b|ध्यान|महत्वपूर्ण|याद रख|नियम|सूत्र/i;

const GREETING_KEYWORDS =
  /\b(welcome|hello|hi |namaste|today we will|let's begin|let us begin|get started|introduce|let's explore|let's discover)\b|नमस्ते|स्वागत|आज हम/i;

export function detectSubjectMood(
  subject = "",
  topic = "",
  speech = ""
): MikaSubjectMood {
  const combined = `${subject} ${topic} ${speech}`;
  if (MATH_KEYWORDS.test(combined)) return "mathematics";
  if (SCIENCE_KEYWORDS.test(combined)) return "science";
  if (LANGUAGE_KEYWORDS.test(combined)) return "language";
  return "general";
}

/**
 * Derives Mika's real-time state, facial expression, gaze target, and gesture
 * from live classroom state, active board timeline, and lesson script cues.
 */
export function resolveTeacherBehavior(
  ctx: MikaLessonContext
): MikaTeacherBehavior {
  const subjectMood = detectSubjectMood(
    ctx.subject,
    ctx.topic,
    ctx.speechText
  );
  const speech = (ctx.speechText ?? "").trim();
  const title = (ctx.stepTitle ?? "").trim();
  const animCue = (ctx.stepAnimation ?? "").trim().toLowerCase();
  const boardCue = (ctx.boardInstruction ?? "").trim();
  const speechSync = analyzeSpeechCueForSync(
    speech,
    boardCue,
    ctx.boardCaption,
    ctx.speechLineIndex ?? 0
  );

  const withExpr = (base: MikaTeacherBehavior): MikaTeacherBehavior => ({
    ...base,
    boardFocus: ctx.boardFocus ?? speechSync.suggestedFocusPoint ?? null,
    expression: resolveTeacherExpression(base.state, base.emotion, base.lookTarget),
  });

  // 1. Highest-priority interactive states (loading, typing, lesson complete, quiz reaction)
  if (ctx.isLoading || ctx.askStatus === "loading") {
    return withExpr({
      state: "thinking",
      emotion: "thinking",
      gesture: "thinking",
      lookTarget: "center",
      subjectMood,
      pace: "calm",
      statusLabel:
        ctx.askStatus === "loading" ? "Thinking about your question" : "Preparing lesson",
    });
  }

  if (ctx.isLessonComplete) {
    return withExpr({
      state: "lesson_complete",
      emotion: "proud",
      gesture: "celebrate",
      lookTarget: "student",
      subjectMood,
      pace: "energetic",
      statusLabel: "Lesson complete",
    });
  }

  if (ctx.answerOutcome === "correct") {
    return withExpr({
      state: "celebrating",
      emotion: "celebrating",
      gesture: "celebrate",
      lookTarget: "student",
      subjectMood,
      pace: "energetic",
      statusLabel: "Great answer!",
    });
  }

  if (ctx.isCorrectiveFeedback) {
    return withExpr({
      state: "correcting",
      emotion: "encouraging",
      gesture: "openHands",
      lookTarget: "student",
      subjectMood,
      pace: "calm",
      statusLabel: "Let's gently correct that",
    });
  }

  if (ctx.answerOutcome === "incorrect") {
    return withExpr({
      state: "encouraging",
      emotion: "encouraging",
      gesture: "openHands",
      lookTarget: "student",
      subjectMood,
      pace: "calm",
      statusLabel: "Let's review together",
    });
  }

  if (ctx.askStatus === "typing") {
    return withExpr({
      state: "listening",
      emotion: "curious",
      gesture: "nod",
      lookTarget: "student",
      subjectMood,
      pace: "calm",
      statusLabel: "Listening to you",
    });
  }

  if (ctx.isQuestionScreen) {
    return withExpr({
      state: "asking_question",
      emotion: "curious",
      gesture: "openHands",
      lookTarget: "student",
      subjectMood,
      pace: "calm",
      statusLabel: "Checking understanding",
    });
  }

  if (ctx.isPaused) {
    return withExpr({
      state: ctx.stepIndex !== undefined ? "paused" : "idle",
      emotion: "neutral",
      gesture: "none",
      lookTarget: "student",
      subjectMood,
      pace: "calm",
      statusLabel: "Paused",
    });
  }

  // 2. Spoken question cue -> pause gesturing toward board and look attentively at student
  if (speech && QUESTION_KEYWORDS.test(speech)) {
    return withExpr({
      state: "asking_question",
      emotion: "curious",
      gesture: "openHands",
      lookTarget: "student",
      subjectMood,
      pace: "calm",
      statusLabel: "Asking you a question",
    });
  }

  // 3. Student Q&A reply
  if (ctx.askStatus === "answering") {
    return withExpr({
      state: ctx.isSpeaking ? "speaking" : "explaining",
      emotion: "happy",
      gesture: "explain",
      lookTarget: "student",
      subjectMood,
      pace: "normal",
      statusLabel: "Answering your doubt",
    });
  }

  // 4. Intro / welcome step
  if (
    ctx.isIntroStep ||
    (ctx.stepIndex === 0 && GREETING_KEYWORDS.test(`${title} ${speech}`))
  ) {
    return withExpr({
      state: "greeting",
      emotion: "happy",
      gesture: "wave",
      lookTarget: "student",
      subjectMood,
      pace: "normal",
      statusLabel: "Welcoming you",
    });
  }

  // 5. Key / difficult concept emphasis
  if (
    DIFFICULT_CONCEPT_KEYWORDS.test(`${title} ${speech} ${boardCue}`) ||
    /highlight|focus|formula|diagram/i.test(animCue)
  ) {
    return withExpr({
      state: "emphasizing",
      emotion: subjectMood === "science" ? "excited" : "thinking",
      gesture: subjectMood === "mathematics" ? "pointToBoard" : "nod",
      lookTarget: boardCue ? "board" : "student",
      subjectMood,
      pace: "calm",
      statusLabel:
        subjectMood === "mathematics"
          ? "Emphasizing key math step"
          : "Highlighting key concept",
    });
  }

  // 6. Live synchronized pointing / demonstrating when active board drawing aligns with speech cue
  const boardDrawingActive =
    ctx.boardProgress !== undefined &&
    ctx.boardProgress > 0.04 &&
    ctx.boardProgress < 0.82;

  if (boardDrawingActive && speechSync.isPointingCue) {
    const targetLabels: Record<string, string> = {
      angle: "Pointing to the angle",
      circuit: "Pointing to the circuit",
      graph: "Pointing to the graph",
      equation: "Pointing to the equation",
      diagram: "Pointing to the diagram",
    };
    const label =
      (speechSync.targetVisualFocus && targetLabels[speechSync.targetVisualFocus]) ||
      "Pointing to the board";
    return withExpr({
      state: "pointing",
      emotion: "happy",
      gesture: "pointToBoard",
      lookTarget: "board",
      subjectMood,
      pace: "normal",
      statusLabel: label,
    });
  }

  if (boardDrawingActive && speechSync.isCountingCue) {
    return withExpr({
      state: "demonstrating",
      emotion: "excited",
      gesture: "explain",
      lookTarget: "board",
      subjectMood,
      pace: "normal",
      countingBeat: speechSync.countingIndex,
      statusLabel: "Demonstrating step by step",
    });
  }

  // 7. Active teaching / speaking adapted to subject
  if (ctx.isSpeaking || speech.length > 0) {
    if (subjectMood === "mathematics") {
      return withExpr({
        state: "explaining",
        emotion: /\d|=|\+|-|×|÷/.test(`${speech} ${boardCue}`) ? "thinking" : "happy",
        gesture: boardCue ? "pointToBoard" : "explain",
        lookTarget: boardCue && !ctx.isSpeaking ? "board" : "student",
        subjectMood,
        pace: "normal",
        countingBeat: speechSync.countingIndex,
        statusLabel: ctx.isSpeaking ? "Explaining Maths" : "Ready on Maths step",
      });
    }

    if (subjectMood === "science") {
      return withExpr({
        state: ctx.isSpeaking ? "explaining" : "speaking",
        emotion: "excited",
        gesture: /board|diagram|draw/i.test(animCue) ? "pointToBoard" : "openHands",
        lookTarget: boardCue ? "board" : "student",
        subjectMood,
        pace: "energetic",
        statusLabel: ctx.isSpeaking ? "Exploring Science" : "Science concept ready",
      });
    }

    return withExpr({
      state: ctx.isSpeaking ? "speaking" : "explaining",
      emotion: "happy",
      gesture: boardCue ? "pointToBoard" : "explain",
      lookTarget: boardCue ? "board" : "student",
      subjectMood,
      pace: "normal",
      statusLabel: ctx.isSpeaking ? "Teaching" : "Ready",
    });
  }

  return withExpr({
    state: "idle",
    emotion: "neutral",
    gesture: "none",
    lookTarget: "student",
    subjectMood,
    pace: "calm",
    statusLabel: "Ready",
  });
}
