import assert from "node:assert/strict";
import Module from "node:module";
import {
  buildCoachFactSheet,
  buildDeterministicCoachBriefing,
  buildDeterministicStudyBlocksAndWeek,
} from "../src/lib/coach/deterministicCoach";
import { buildStudyCoachPrompt } from "../src/lib/coach/coachPrompt";
import { readDeviceLearningState } from "../src/lib/dashboard/learningTracker";
import { buildSubjectAnalytics, type DashboardSubjectNode } from "../src/lib/dashboard/analytics";
import { buildUnifiedLearningProfile } from "../src/lib/intelligence/unifiedProfile";
import { buildSmartRevisionPlan } from "../src/lib/intelligence/revisionPlanner";
import { buildPersonalisedLearningPath } from "../src/lib/intelligence/learningPath";
import { evaluateLearningGoals } from "../src/lib/intelligence/goalsEngine";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import { clearCoachBriefingCacheForTests } from "../src/lib/coach/coachCache";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

function installMockLocalStorage() {
  const store = new Map<string, string>();
  (globalThis as unknown as { window: Record<string, unknown> }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
}

const SUBJECTS: DashboardSubjectNode[] = [
  {
    id: "subj-sci",
    name: "Science",
    slug: "science",
    chapters: [
      {
        id: "ch-1",
        chapterNumber: 1,
        name: "Chemical Reactions",
        slug: "chemical-reactions",
        topics: [
          { id: "t-1", name: "Balancing Equations", slug: "balancing-equations", topicOrder: 1 },
        ],
      },
    ],
  },
];

async function main() {
  installMockLocalStorage();
  clearRateLimitStoreForTests();
  const refDate = new Date("2026-12-21T06:00:00Z");

  // ------------------------------------------------------------------
  // 1. Honest Beginner Briefing in English, Hindi, Hinglish + PII Redaction
  // ------------------------------------------------------------------
  const devState = readDeviceLearningState("student-coach-new");
  const profile = buildUnifiedLearningProfile({
    studentId: "student-coach-new",
    firstName: "Aarav",
    classNumber: 10,
    subjects: SUBJECTS,
    progress: [],
    deviceState: devState,
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });
  const revPlan = buildSmartRevisionPlan({
    progress: [],
    subjects: SUBJECTS,
    classNumber: 10,
    timeZone: "Asia/Kolkata",
    referenceDate: refDate,
  });
  const { subjectsPerformance } = buildSubjectAnalytics({
    classNumber: 10,
    subjects: SUBJECTS,
    progress: [],
    inProgressByTopic: devState.inProgressByTopic,
  });
  const path = buildPersonalisedLearningPath({
    profile,
    revisionPlan: revPlan,
    subjects: SUBJECTS,
    subjectsPerformance,
    continueTarget: null,
  });
  const goals = evaluateLearningGoals({
    profile,
    progress: [],
    referenceDate: refDate,
  });

  const factSheet = buildCoachFactSheet({
    profile,
    revisionPlan: revPlan,
    learningPath: path,
    goalsOverview: goals,
    referenceDate: refDate,
  });
  const { todayBlocks, weeklyPlan } = buildDeterministicStudyBlocksAndWeek({
    factSheet,
    revisionPlan: revPlan,
    learningPath: path,
  });

  assert.equal(weeklyPlan.length, 7, "Study Coach must produce a 7-day plan");
  assert.ok(todayBlocks.length >= 1, "Fresh student receives at least 1 Day-1 study block");

  const enBrief = buildDeterministicCoachBriefing({
    factSheet,
    language: "English",
    todayBlocks,
    weeklyPlan,
  });
  const hiBrief = buildDeterministicCoachBriefing({
    factSheet,
    language: "Hindi",
    todayBlocks,
    weeklyPlan,
  });
  const hgBrief = buildDeterministicCoachBriefing({
    factSheet,
    language: "Hinglish",
    todayBlocks,
    weeklyPlan,
  });

  assert.ok(enBrief.strengthSpotlight.includes("No verified strengths recorded yet"));
  assert.ok(/[\u0900-\u097F]/.test(hiBrief.greeting), "Hindi coach must output Devanagari");
  assert.ok(hgBrief.greeting.includes("Namaste"), "Hinglish coach must output Romanized Hinglish");

  // PII redaction check
  const prompt = buildStudyCoachPrompt({
    factSheet: {
      ...factSheet,
      firstName: "Aarav",
      dailyGoalSummary: "Contact aarav@example.com or +91 9876543210",
    },
    language: "English",
    mode: "question",
    question: "My email is secret@school.edu and phone 9876543210, how to study?",
  });
  assert.ok(!prompt.includes("aarav@example.com"), "Prompt must redact email");
  assert.ok(!prompt.includes("secret@school.edu"), "Prompt must redact student question email");
  assert.ok(!prompt.includes("9876543210"), "Prompt must redact phone numbers");

  // ------------------------------------------------------------------
  // 2. /api/coach Security, Cache Hit & Deterministic Fallback
  // ------------------------------------------------------------------
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  let mockUser: { id: string; email: string } | null = null;
  let geminiCalls = 0;
  let failGemini = false;

  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({ user: mockUser, supabase: {} }),
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => {
          geminiCalls += 1;
          if (failGemini) {
            throw new Error("Simulated Gemini 503 outage");
          }
          return {
            greeting: "Hi Aarav! Ready for a calm Class 10 session.",
            todayFocusSummary: "Start with Balancing Equations for 10 focused minutes.",
            strengthSpotlight: "No verified quizzes yet — your first quiz sets your baseline.",
            growthAreaCoaching: "Take your first quick check to uncover any tricky areas.",
            planAdjustmentNote: "Starting gently with 1 topic per day to build momentum.",
          };
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const coachRoute = await import("../app/api/coach/route");
    clearCoachBriefingCacheForTests();

    // Unauthenticated -> 401
    const unauth = await coachRoute.POST(
      new Request("http://127.0.0.1/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "briefing",
          language: "English",
          profileFingerprint: profile.profileFingerprint,
          factSheet,
        }),
      })
    );
    assert.equal(unauth.status, 401);

    // Authenticated briefing -> calls Gemini once, second identical call hits cache (0 extra Gemini calls!)
    mockUser = { id: "coach-student-1", email: "coach@mikaai.in" };
    const reqBody = JSON.stringify({
      mode: "briefing",
      language: "English",
      profileFingerprint: profile.profileFingerprint,
      factSheet,
    });

    const firstRes = await coachRoute.POST(
      new Request("http://127.0.0.1/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: reqBody,
      })
    );
    assert.equal(firstRes.status, 200);
    const firstJson = (await firstRes.json()) as { source: string };
    assert.equal(firstJson.source, "gemini");
    assert.equal(geminiCalls, 1);

    const secondRes = await coachRoute.POST(
      new Request("http://127.0.0.1/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: reqBody,
      })
    );
    assert.equal(secondRes.status, 200);
    const secondJson = (await secondRes.json()) as { source: string };
    assert.equal(secondJson.source, "cache");
    assert.equal(geminiCalls, 1, "Cache hit MUST NOT trigger a second Gemini call");

    // Simulated Gemini failure -> clean 200 deterministic_fallback
    failGemini = true;
    const qaRes = await coachRoute.POST(
      new Request("http://127.0.0.1/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "question",
          language: "Hinglish",
          profileFingerprint: profile.profileFingerprint,
          question: "Exam ke liye revision kaise plan karun?",
          factSheet,
        }),
      })
    );
    assert.equal(qaRes.status, 200);
    const qaJson = (await qaRes.json()) as {
      source: string;
      narrative: { coachAnswer?: string };
    };
    assert.equal(qaJson.source, "deterministic_fallback");
    assert.ok(
      (qaJson.narrative.coachAnswer ?? "").length > 20,
      "Fallback Q&A must return a grounded Hinglish coaching answer"
    );
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave4-ai-study-coach.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-ai-study-coach.test.ts", err);
  process.exit(1);
});
