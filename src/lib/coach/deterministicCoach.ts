import type { LessonLanguage } from "@/lib/curriculum/normalize";
import { getStrategyLabel } from "@/lib/ai/adaptiveTutor";
import {
  addDaysToDateKey,
  formatDateKeyWeekday,
  getStudentTodayKey,
} from "@/lib/time/studentCalendar";
import type { UnifiedLearningProfile } from "@/lib/intelligence/unifiedProfile";
import type { SmartRevisionPlan } from "@/lib/intelligence/revisionPlanner";
import type { PersonalisedLearningPath } from "@/lib/intelligence/learningPath";
import type { LearningGoalsOverview } from "@/lib/intelligence/goalsEngine";
import type { TeacherMemorySnapshot } from "@/lib/teaching/teacherMemorySchemas";

/**
 * Server-authoritative summary derived strictly from Wave 5.6 HMAC-verified
 * Teacher Memory — explicitly separated from client-submitted `CoachFactSheet`
 * telemetry so Study Coach never mistakes client progress claims for verified
 * mastery evidence (AUDIT-05).
 */
export interface VerifiedCoachMemorySummary {
  hasVerifiedMemory: boolean;
  observedFactCount: number;
  verifiedStrengths: string[];
  confirmedRecurringDifficulties: string[];
  verifiedWeaknesses: string[];
  tentativePreferredStrategies: string[];
  memoryFingerprint: string;
}

export function summarizeTeacherMemoryForCoach(
  snapshot: TeacherMemorySnapshot | null | undefined
): VerifiedCoachMemorySummary {
  if (!snapshot || !snapshot.available) {
    return {
      hasVerifiedMemory: false,
      observedFactCount: 0,
      verifiedStrengths: [],
      confirmedRecurringDifficulties: [],
      verifiedWeaknesses: [],
      tentativePreferredStrategies: [],
      memoryFingerprint: snapshot?.memoryFingerprint ?? "empty",
    };
  }

  const verifiedStrengths = snapshot.observedFacts
    .filter((f) => f.kind === "verified_strength")
    .slice(0, 3)
    .map((f) => f.summary);
  const confirmedRecurringDifficulties = snapshot.observedFacts
    .filter(
      (f) =>
        f.kind === "recurring_misconception" ||
        f.kind === "revision_due_trap" ||
        f.kind === "verified_prerequisite_gap"
    )
    .slice(0, 3)
    .map((f) => f.summary);
  const verifiedWeaknesses = snapshot.observedFacts
    .filter((f) => f.kind === "verified_weakness")
    .slice(0, 3)
    .map((f) => f.summary);
  const tentativePreferredStrategies = snapshot.inferredPreferences
    .filter((p) => p.status === "active")
    .slice(0, 3)
    .map((p) => `${p.mappedStrategy.replace(/_/g, " ")} (${Math.round(p.confidence * 100)}% tentative)`);

  return {
    hasVerifiedMemory:
      snapshot.observedFacts.length > 0 || tentativePreferredStrategies.length > 0,
    observedFactCount: snapshot.observedFacts.length,
    verifiedStrengths,
    confirmedRecurringDifficulties,
    verifiedWeaknesses,
    tentativePreferredStrategies,
    memoryFingerprint: snapshot.memoryFingerprint,
  };
}

/**
 * Strictly PII-minimized fact sheet passed to both deterministic templates
 * and optional Gemini synthesis. NEVER contains email, phone, last name, or UUID.
 */
export interface CoachFactSheet {
  firstName: string;
  classNumber: number;
  boardLabel: string;
  timeZone: string;
  studentDateKey: string;
  totalStudiedTopics: number;
  masteredCount: number;
  demonstratedCount: number;
  needsSupportCount: number;
  overallAccuracyPct: number | null;
  currentStreakDays: number;
  activeDaysLast7: number;
  dueRevisionsCount: number;
  forgottenRiskCount: number;
  highConfidenceTrapCount: number;
  topStrengthLabel: string | null;
  topStrengthEvidence: string | null;
  topWeaknessLabel: string | null;
  topWeaknessEvidence: string | null;
  primaryActionTitle: string | null;
  primaryActionReason: string | null;
  dailyGoalSummary: string;
  improvementDeltaPct: number | null;
  revisionGainPct: number | null;
  /** Optional Wave 5.1 bridge: student's proven helpful teaching strategy label. */
  preferredStrategyLabel?: string | null;
}

export interface StudyPlanBlock {
  id: string;
  order: number;
  focusType: "repair" | "revision" | "new_concept" | "mastery_check";
  title: string;
  subjectName: string;
  estimatedMinutes: number;
  reason: string;
  href: string;
}

export interface WeeklyCoachDayPlan {
  dayOffset: number;
  dateKey: string;
  dayLabel: string;
  mode: "repair" | "revision" | "new_concept" | "consolidation";
  focusTitle: string;
  estimatedMinutes: number;
}

export interface CoachBriefingPayload {
  language: LessonLanguage;
  greeting: string;
  todayFocusSummary: string;
  strengthSpotlight: string;
  growthAreaCoaching: string;
  planAdjustmentNote: string;
  todayBlocks: StudyPlanBlock[];
  weeklyPlan: WeeklyCoachDayPlan[];
  coachAnswer?: string;
}

function sanitizeFirstName(name: string | undefined): string {
  const cleaned = (name ?? "")
    .replace(/[<>`"'@\d]/g, "")
    .trim()
    .split(/\s+/)[0]
    ?.slice(0, 32);
  return cleaned || "Student";
}

export function buildCoachFactSheet(params: {
  profile: UnifiedLearningProfile;
  revisionPlan: SmartRevisionPlan;
  learningPath: PersonalisedLearningPath;
  goalsOverview: LearningGoalsOverview;
  referenceDate?: Date;
}): CoachFactSheet {
  const { profile, revisionPlan, learningPath, goalsOverview } = params;
  const studentDateKey = getStudentTodayKey(
    params.referenceDate ?? new Date(),
    profile.timeZone
  );

  const topStr = profile.strengths[0] ?? null;
  const topWeak = profile.weaknesses[0] ?? null;
  const primary = learningPath.primaryAction;

  const formatSignalLabel = (
    sig: { label: string; subjectName: string } | null
  ): string | null => {
    if (!sig) return null;
    if (sig.label.trim().toLowerCase() === sig.subjectName.trim().toLowerCase()) {
      return sig.label;
    }
    return `${sig.label} (${sig.subjectName})`;
  };

  return {
    firstName: sanitizeFirstName(profile.firstName),
    classNumber: profile.classNumber,
    boardLabel: profile.boardSlug.toUpperCase(),
    timeZone: profile.timeZone,
    studentDateKey,
    totalStudiedTopics: profile.knowledge.totalStudiedTopics,
    masteredCount: profile.knowledge.countsByState.mastered,
    demonstratedCount: profile.knowledge.countsByState.demonstrated_understanding,
    needsSupportCount: profile.knowledge.countsByState.completed_unverified,
    overallAccuracyPct: profile.knowledge.overallAssessmentAccuracy,
    currentStreakDays: profile.intelligence.consistency.currentStreakDays,
    activeDaysLast7: profile.intelligence.consistency.activeDaysLast7,
    dueRevisionsCount: revisionPlan.allDueItems.length,
    forgottenRiskCount: revisionPlan.forgottenConcepts.length,
    highConfidenceTrapCount: profile.misconceptionSummary.highConfidenceTrapCount,
    topStrengthLabel: formatSignalLabel(topStr),
    topStrengthEvidence: topStr?.evidenceText ?? null,
    topWeaknessLabel: formatSignalLabel(topWeak),
    topWeaknessEvidence: topWeak?.evidenceText ?? null,
    primaryActionTitle: primary?.title ?? null,
    primaryActionReason: primary?.whyRecommended ?? null,
    dailyGoalSummary: goalsOverview.dailyGoal.statusDetail,
    improvementDeltaPct:
      profile.intelligence.learningImprovement.averageTopicGainPct,
    revisionGainPct: profile.intelligence.revisionEffectiveness.averageGainPct,
    preferredStrategyLabel:
      profile.knowledge.preferredStrategies.length > 0
        ? getStrategyLabel(
            profile.knowledge.preferredStrategies[0],
            profile.teachingLanguage
          )
        : null,
  };
}

/**
 * Generates an achievable, adaptive Today + 7-Day study plan purely deterministically
 * ($0 cost, zero hallucination). Smoothly rebalances missed days without guilt-piling
 * and accelerates high-performing students toward new concepts and challenge exercises.
 */
export function buildDeterministicStudyBlocksAndWeek(params: {
  factSheet: CoachFactSheet;
  revisionPlan: SmartRevisionPlan;
  learningPath: PersonalisedLearningPath;
}): {
  todayBlocks: StudyPlanBlock[];
  weeklyPlan: WeeklyCoachDayPlan[];
} {
  const { factSheet, revisionPlan, learningPath } = params;
  const todayBlocks: StudyPlanBlock[] = [];

  for (const item of learningPath.todayQueue.slice(0, 3)) {
    const focusType: StudyPlanBlock["focusType"] =
      item.kind === "repair_misconception" || item.kind === "practice_weak_area"
        ? "repair"
        : item.kind === "forgotten_rescue" ||
            item.kind === "spaced_revision" ||
            item.kind === "foundation_revision"
          ? "revision"
          : item.kind === "confirm_mastery"
            ? "mastery_check"
            : "new_concept";

    todayBlocks.push({
      id: `blk-${item.id}`,
      order: todayBlocks.length + 1,
      focusType,
      title: item.title,
      subjectName: item.subjectName,
      estimatedMinutes: item.estimatedMinutes,
      reason: item.whyRecommended,
      href: item.href,
    });
  }

  // Build 7-day achievable adaptive schedule (Today = dayOffset 0 .. +6)
  const weeklyPlan: WeeklyCoachDayPlan[] = [];
  const highPerformer =
    factSheet.overallAccuracyPct !== null &&
    factSheet.overallAccuracyPct >= 88 &&
    factSheet.highConfidenceTrapCount === 0;
  const needsCatchup =
    factSheet.activeDaysLast7 <= 1 && factSheet.dueRevisionsCount >= 3;

  for (let offset = 0; offset < 7; offset++) {
    const dateKey = addDaysToDateKey(factSheet.studentDateKey, offset);
    const dayLabel =
      offset === 0
        ? "Today"
        : offset === 1
          ? "Tomorrow"
          : formatDateKeyWeekday(dateKey);

    if (offset === 0) {
      const mins = todayBlocks.reduce((s, b) => s + b.estimatedMinutes, 0) || 12;
      weeklyPlan.push({
        dayOffset: 0,
        dateKey,
        dayLabel,
        mode:
          factSheet.highConfidenceTrapCount > 0 || factSheet.needsSupportCount > 0
            ? "repair"
            : factSheet.dueRevisionsCount > 0
              ? "revision"
              : "new_concept",
        focusTitle:
          todayBlocks[0]?.title ??
          `Start your Class ${factSheet.classNumber} NCERT syllabus`,
        estimatedMinutes: Math.min(30, mins),
      });
      continue;
    }

    const upcomingDay = revisionPlan.upcoming7Days[offset - 1];
    const hasScheduledRevs = upcomingDay && upcomingDay.items.length > 0;

    if (offset === 6) {
      weeklyPlan.push({
        dayOffset: offset,
        dateKey,
        dayLabel,
        mode: "consolidation",
        focusTitle:
          factSheet.totalStudiedTopics > 0
            ? "Weekly recall check & light consolidation"
            : "First weekly recap & quiz confidence check",
        estimatedMinutes: 15,
      });
    } else if (hasScheduledRevs) {
      weeklyPlan.push({
        dayOffset: offset,
        dateKey,
        dayLabel,
        mode: "revision",
        focusTitle: `Spaced review: ${upcomingDay.items[0].topicTitle}${upcomingDay.items.length > 1 ? ` + ${upcomingDay.items.length - 1} more` : ""}`,
        estimatedMinutes: Math.min(20, Math.max(8, upcomingDay.totalMinutes + 5)),
      });
    } else if (needsCatchup && offset <= 2) {
      weeklyPlan.push({
        dayOffset: offset,
        dateKey,
        dayLabel,
        mode: "revision",
        focusTitle: "Gentle catch-up: 2 short spaced reviews (no overload)",
        estimatedMinutes: 10,
      });
    } else {
      const upcomingTopic = learningPath.upcomingTopics[offset % Math.max(1, learningPath.upcomingTopics.length)];
      weeklyPlan.push({
        dayOffset: offset,
        dateKey,
        dayLabel,
        mode: "new_concept",
        focusTitle: upcomingTopic
          ? `${highPerformer ? "Challenge & advance" : "Learn"}: ${upcomingTopic.title.replace(/^Learn\s+/i, "")}`
          : highPerformer
            ? `Advance to next Class ${factSheet.classNumber} chapter + challenge quiz`
            : `1 new Class ${factSheet.classNumber} topic + quick check`,
        estimatedMinutes: highPerformer ? 18 : 15,
      });
    }
  }

  return { todayBlocks, weeklyPlan };
}

/**
 * Deterministic Layer 1 Coaching Briefing in English, Hindi (Devanagari), or Hinglish.
 * Strictly grounded in CoachFactSheet with honest zero-data messaging.
 */
export function buildDeterministicCoachBriefing(params: {
  factSheet: CoachFactSheet;
  language: LessonLanguage;
  todayBlocks: StudyPlanBlock[];
  weeklyPlan: WeeklyCoachDayPlan[];
  question?: string;
  verifiedMemory?: VerifiedCoachMemorySummary | null;
}): CoachBriefingPayload {
  const {
    factSheet: f,
    language,
    todayBlocks,
    weeklyPlan,
    question,
    verifiedMemory,
  } = params;
  const totalTodayMins =
    todayBlocks.reduce((s, b) => s + b.estimatedMinutes, 0) || 12;
  const isFresh =
    f.totalStudiedTopics === 0 && !(verifiedMemory && verifiedMemory.observedFactCount > 0);
  const verifiedStrengthNote = verifiedMemory?.verifiedStrengths[0] ?? null;
  const verifiedRecurringNote =
    verifiedMemory?.confirmedRecurringDifficulties[0] ??
    verifiedMemory?.verifiedWeaknesses[0] ??
    null;
  const verifiedPrefNote = verifiedMemory?.tentativePreferredStrategies[0] ?? null;

  if (language === "Hindi") {
    const greeting = `नमस्ते ${f.firstName}! आज की पढ़ाई की योजना तैयार है (कक्षा ${f.classNumber} ${f.boardLabel})।`;
    const todayFocusSummary = isFresh
      ? `अभी तक कोई विषय पूरा नहीं हुआ है — आज एक आसान ${totalTodayMins} मिनट के पाठ से शुरुआत करते हैं: ${f.primaryActionTitle ?? "पहला अध्याय"}।`
      : f.highConfidenceTrapCount > 0
        ? `आज सबसे पहले ${f.highConfidenceTrapCount} ज़रूरी गलतफहमी दूर करें, फिर ${f.primaryActionTitle ?? "अगले विषय"} पर बढ़ें (~${totalTodayMins} मिनट)।`
        : f.dueRevisionsCount > 0
          ? `आज ${f.dueRevisionsCount} विषय दोहराने के लिए तैयार हैं। छोटा रिविज़न करने से परीक्षा तक याददाश्त मज़बूत रहती है (~${totalTodayMins} मिनट)।`
          : `आपकी गति अच्छी है! आज ${f.primaryActionTitle ?? "अगला नया विषय"} सीखें और क्विज़ से समझ पक्की करें (~${totalTodayMins} मिनट)।`;

    const strengthSpotlight = verifiedStrengthNote
      ? `सर्वर-सत्यापित मज़बूती: ${verifiedStrengthNote}`
      : f.topStrengthLabel
        ? `आपकी मज़बूत पकड़: ${f.topStrengthLabel}। ${f.topStrengthEvidence ?? ""}`.trim()
        : "अभी पर्याप्त क्विज़ डेटा नहीं है — पहला टॉपिक क्विज़ पूरा करते ही आपकी मज़बूती यहाँ दिखेगी।";

    const growthAreaCoaching = verifiedRecurringNote
      ? `सत्यापित पुनरावर्ती कठिनाई: ${verifiedRecurringNote}। अगले अभ्यास में इसे पहले हल करें।`
      : f.topWeaknessLabel
        ? `ध्यान देने योग्य क्षेत्र: ${f.topWeaknessLabel}। छोटे चरणों में अभ्यास करके इसे 80%+ तक ले जाएँ।`
        : isFresh
          ? "कोई कमज़ोर क्षेत्र अभी दर्ज नहीं है। धीरे-धीरे एक-एक टॉपिक समझकर आगे बढ़ें।"
          : "अभी कोई बड़ा कमज़ोर क्षेत्र नहीं है — समय पर स्पेस्ड रिविज़न जारी रखें।";

    const strategyTipHi = verifiedPrefNote
      ? ` (अस्थायी शिक्षण प्राथमिकता: ${verifiedPrefNote} — कठिनाई होने पर मिका तुरंत तरीका बदल देगी।)`
      : f.preferredStrategyLabel
        ? ` मिका आपकी पसंदीदा शिक्षण शैली (${f.preferredStrategyLabel}) को प्राथमिकता देगी।`
        : "";
    const planAdjustmentNote =
      (f.activeDaysLast7 <= 1 && f.dueRevisionsCount >= 3
        ? "पिछले कुछ दिन व्यस्त रहे, इसलिए मैंने रिविज़न को हल्के छोटे ब्लॉक्स में बाँट दिया है ताकि बोझ न लगे।"
        : f.overallAccuracyPct !== null && f.overallAccuracyPct >= 88
          ? `आपकी ${f.overallAccuracyPct}% सटीकता शानदार है — योजना को अगले कठिन अभ्यास की ओर बढ़ाया गया है।`
          : `लगातार छोटे कदम बड़ी सफलता देते हैं (${f.activeDaysLast7}/7 सक्रिय दिन, स्ट्रीक: ${f.currentStreakDays} दिन)।`) +
      strategyTipHi;

    const coachAnswer = question
      ? `आपके प्रश्न के लिए सीधा सुझाव: कक्षा ${f.classNumber} में आज पहले "${f.primaryActionTitle ?? "मुख्य टॉपिक"}" पूरा करें (${totalTodayMins} मिनट)${f.topWeaknessLabel ? `, और ${f.topWeaknessLabel} का 5 मिनट अभ्यास ज़रूर करें` : ""}।`
      : undefined;

    return {
      language,
      greeting,
      todayFocusSummary,
      strengthSpotlight,
      growthAreaCoaching,
      planAdjustmentNote,
      todayBlocks,
      weeklyPlan,
      coachAnswer,
    };
  }

  if (language === "Hinglish") {
    const greeting = `Namaste ${f.firstName}! Class ${f.classNumber} ${f.boardLabel} ke liye aapka aaj ka smart study plan ready hai.`;
    const todayFocusSummary = isFresh
      ? `Abhi aapka learning profile fresh hai — chalo aaj ek simple ${totalTodayMins}-minute lesson se start karte hain: ${f.primaryActionTitle ?? "aapka pehla NCERT topic"}.`
      : f.highConfidenceTrapCount > 0
        ? `Aaj sabse pehle ${f.highConfidenceTrapCount} high-confidence mistake clear karte hain, phir ${f.primaryActionTitle ?? "next topic"} par chalenge (~${totalTodayMins} mins).`
        : f.dueRevisionsCount > 0
          ? `Aaj ${f.dueRevisionsCount} topic spaced revision ke liye due hain. Quick recall check se exam-time memory strong rahegi (~${totalTodayMins} mins).`
          : `Badhiya consistency! Aaj ${f.primaryActionTitle ?? "next syllabus concept"} cover karo aur short quiz se mastery check karo (~${totalTodayMins} mins).`;

    const strengthSpotlight = verifiedStrengthNote
      ? `Server-verified strength: ${verifiedStrengthNote}`
      : f.topStrengthLabel
        ? `Strong area: ${f.topStrengthLabel}. ${f.topStrengthEvidence ?? ""}`.trim()
        : "Abhi verified strength dikhane ke liye quiz data nahi hai — pehla graded check complete karte hi real strengths track hongi.";

    const growthAreaCoaching = verifiedRecurringNote
      ? `Verified recurring difficulty: ${verifiedRecurringNote}. Isse pehle clear karte hain.`
      : f.topWeaknessLabel
        ? `Focus area: ${f.topWeaknessLabel}. Guided step-by-step practice se isse smoothly 80%+ tak le ja sakte ho.`
        : isFresh
          ? "Abhi koi weak area recorded nahi hai — pehla topic shuru karo aur Mika step-by-step track karegi."
          : "Abhi koi major weak spot active nahi hai — scheduled spaced reviews time par karte raho.";

    const strategyTipHinglish = verifiedPrefNote
      ? ` (Tentative learning preference: ${verifiedPrefNote} — agar zaroorat ho toh Mika turant strategy switch karegi.)`
      : f.preferredStrategyLabel
        ? ` Mika aapke favorite teaching style (${f.preferredStrategyLabel}) ko priority degi.`
        : "";
    const planAdjustmentNote =
      (f.activeDaysLast7 <= 1 && f.dueRevisionsCount >= 3
        ? "Break ke baad overload na ho, isliye maine aapka revision plan chhote 10-minute blocks mein rebalance kar diya hai."
        : f.overallAccuracyPct !== null && f.overallAccuracyPct >= 88
          ? `Aapki ${f.overallAccuracyPct}% weighted accuracy strong hai — plan mein next challenge practice unlock ki gayi hai.`
          : `Roz thoda padhna sabse best strategy hai (${f.activeDaysLast7}/7 active days, ${f.currentStreakDays}d streak).`) +
      strategyTipHinglish;

    const coachAnswer = question
      ? `Aapke question ka focused plan: sabse pehle "${f.primaryActionTitle ?? "aaj ka priority topic"}" complete karo (~${totalTodayMins} mins)${f.topWeaknessLabel ? `, aur ${f.topWeaknessLabel} par ek quick 5-minute check lo` : ""}.`
      : undefined;

    return {
      language,
      greeting,
      todayFocusSummary,
      strengthSpotlight,
      growthAreaCoaching,
      planAdjustmentNote,
      todayBlocks,
      weeklyPlan,
      coachAnswer,
    };
  }

  // English default
  const greeting = `Hi ${f.firstName}, here is your focused Class ${f.classNumber} ${f.boardLabel} study briefing.`;
  const todayFocusSummary = isFresh
    ? `You are starting fresh today — begin with one focused ${totalTodayMins}-minute session on ${f.primaryActionTitle ?? "your first NCERT topic"} to build your baseline.`
    : f.highConfidenceTrapCount > 0
      ? `Priority today: resolve ${f.highConfidenceTrapCount} high-confidence misconception${f.highConfidenceTrapCount === 1 ? "" : "s"} first, then continue with ${f.primaryActionTitle ?? "your next topic"} (~${totalTodayMins} min total).`
      : f.dueRevisionsCount > 0
        ? `You have ${f.dueRevisionsCount} topic${f.dueRevisionsCount === 1 ? "" : "s"} ready for spaced review. A short ~${totalTodayMins}-minute session today locks concepts into long-term memory.`
        : `Steady momentum! Focus on ${f.primaryActionTitle ?? "your next unstudied topic"} today and verify understanding with a quick check (~${totalTodayMins} min).`;

  const strengthSpotlight = verifiedStrengthNote
    ? `Server-verified strength: ${verifiedStrengthNote}`
    : f.topStrengthLabel
      ? `Verified strength: ${f.topStrengthLabel}. ${f.topStrengthEvidence ?? ""}`.trim()
      : "No verified strengths recorded yet — complete your first graded quiz check so Mika can measure what you already know well.";

  const growthAreaCoaching = verifiedRecurringNote
    ? `Confirmed recurring difficulty (server-verified): ${verifiedRecurringNote} Prioritize fixing this root gap first.`
    : f.topWeaknessLabel
      ? `Area needing attention: ${f.topWeaknessLabel}. ${f.topWeaknessEvidence ?? "Focused guided practice will raise confidence and accuracy."}`
      : isFresh
        ? "No weak areas recorded yet. Complete one topic check and Mika will pinpoint exact foundations to strengthen."
        : "No active weak areas right now — stay ahead by completing your scheduled spaced reviews on time.";

  const strategyTipEn = verifiedPrefNote
    ? ` Tentative teaching preference observed from past recoveries: ${verifiedPrefNote} (always overridden if you get stuck).`
    : f.preferredStrategyLabel
      ? ` Mika's Teaching Intelligence will prioritize ${f.preferredStrategyLabel}, which has worked well for you.`
      : "";
  const planAdjustmentNote =
    (f.activeDaysLast7 <= 1 && f.dueRevisionsCount >= 3
      ? "Because you had a brief break, I spread your overdue reviews into gentle 10-minute catch-up blocks so restarting feels calm and achievable."
      : f.overallAccuracyPct !== null && f.overallAccuracyPct >= 88
        ? `With ${f.overallAccuracyPct}% weighted accuracy, your 7-day plan reduces repetition and steps up to harder application problems.`
        : `Consistency beats cramming: ${f.activeDaysLast7}/7 active days this week (${f.currentStreakDays}d current streak). ${f.dailyGoalSummary}`) +
    strategyTipEn;

  const coachAnswer = question
    ? `Based on your real progress (${f.totalStudiedTopics} studied topic${f.totalStudiedTopics === 1 ? "" : "s"}${f.overallAccuracyPct !== null ? `, ${f.overallAccuracyPct}% weighted accuracy` : ""}), start with "${f.primaryActionTitle ?? "your top syllabus topic"}" (~${totalTodayMins} min)${f.topWeaknessLabel ? ` and spend 5 minutes reinforcing ${f.topWeaknessLabel}` : ""}.`
    : undefined;

  return {
    language,
    greeting,
    todayFocusSummary,
    strengthSpotlight,
    growthAreaCoaching,
    planAdjustmentNote,
    todayBlocks,
    weeklyPlan,
    coachAnswer,
  };
}
