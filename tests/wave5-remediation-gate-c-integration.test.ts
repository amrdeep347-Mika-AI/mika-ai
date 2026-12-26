/**
 * Wave 5 Complete Remediation — Gate C Verification Suite (AUDIT-05)
 *
 * Verifies full reconnection of Waves 5.3, 5.4, 5.5, and 5.6 into live student
 * surfaces:
 *  1. Classroom Ask Mika UI renders misconceptionDiagnosis (preserving uncertainty),
 *     verificationReport (verified vs unverified practice), teacherMemorySnapshot
 *     (link to /dashboard?section=profile), and synchronized demo step buttons.
 *  2. Live Whiteboard / Canvas integrates `resolvePerformanceBudget()`, renders
 *     synchronized guided demo steps + `simulationControlPatch` + structured board
 *     fallback, and classroom page applies `simulationControlPatch` to lab state.
 *  3. `/api/learning/memory` (GET / PATCH / DELETE) provides strictly authenticated,
 *     student-isolated memory inspection, preference dismiss/restore, and safe
 *     reset without weakening anti-DELETE RLS.
 *  4. Dashboard Revision Planner consumes `verifiedRecurringConcepts` from
 *     server-verified `teacherMemorySnapshot`, and Profile Settings renders the
 *     fact-vs-preference inspection & reset controls.
 *  5. Study Coach (`POST /api/coach`) loads server-authoritative teacher memory,
 *     separates verified facts from client telemetry in prompts & deterministic
 *     briefings, and keys cache by memory fingerprint.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import { clearCoachBriefingCacheForTests } from "../src/lib/coach/coachCache";
import {
  buildSignedServerAssessmentRow,
  buildSignedServerStrategyOutcomeRow,
} from "../src/lib/teaching/serverEvidenceAttestation";
import { buildServerVerifiedOutcomeMetadata } from "../src/lib/teaching/explanationEffectiveness";
import { buildTeacherMemorySnapshotFromRows } from "../src/lib/teaching/teacherMemoryEngine";
import { buildAdaptiveExplanationPlan } from "../src/lib/teaching/adaptiveExplanationEngine";
import { buildSmartRevisionPlan } from "../src/lib/intelligence/revisionPlanner";
import { FuturisticAskMika } from "../src/components/classroom/futuristic/FuturisticAskMika";
import { InteractiveLearningCanvas } from "../src/components/classroom/futuristic/InteractiveLearningCanvas";
import { ProfileSettingsPanel } from "../src/components/dashboard/ProfileSettingsPanel";
import type { Lesson } from "../src/lib/ai/types";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";
process.env.DIAGNOSTIC_EVIDENCE_SECRET ||= "gate-c-test-evidence-secret-32-chars!!";
process.env.DIAGNOSTIC_EVIDENCE_KEY_VERSION ||= "v-gatec";

interface StoredRow {
  student_id: string;
  event_type: string;
  class_number: number | null;
  subject_slug: string | null;
  chapter_slug: string | null;
  topic_slug: string | null;
  occurred_at: string;
  client_event_id: string | null;
  metadata: Record<string, unknown>;
}

function createMemorySupabase(store: StoredRow[]) {
  return {
    from(table: string) {
      assert.equal(table, "student_learning_events");
      let rows = [...store];
      const chain: Record<string, unknown> = {
        select() {
          return chain;
        },
        eq(col: string, val: unknown) {
          rows = rows.filter(
            (r) => (r as unknown as Record<string, unknown>)[col] === val
          );
          return chain;
        },
        in(col: string, vals: unknown[]) {
          const set = new Set(vals);
          rows = rows.filter((r) =>
            set.has((r as unknown as Record<string, unknown>)[col])
          );
          return chain;
        },
        filter(col: string, op: string, val: unknown) {
          if (col === "metadata->>evidenceOrigin" && op === "eq") {
            rows = rows.filter((r) => r.metadata?.evidenceOrigin === val);
          }
          return chain;
        },
        like(col: string, pattern: string) {
          const prefix = pattern.replace(/%$/, "");
          rows = rows.filter((r) => {
            const v = (r as unknown as Record<string, unknown>)[col];
            return typeof v === "string" && v.startsWith(prefix);
          });
          return chain;
        },
        lte(col: string, val: string) {
          rows = rows.filter((r) => {
            const v = (r as unknown as Record<string, unknown>)[col];
            return typeof v === "string" && v <= val;
          });
          return chain;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          const asc = opts?.ascending ?? true;
          rows.sort((a, b) => {
            const av = String((a as unknown as Record<string, unknown>)[col] ?? "");
            const bv = String((b as unknown as Record<string, unknown>)[col] ?? "");
            return asc ? av.localeCompare(bv) : bv.localeCompare(av);
          });
          return chain;
        },
        range(from: number, to: number) {
          return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
        },
        limit(n: number) {
          return Promise.resolve({ data: rows.slice(0, n), error: null });
        },
        insert(payload: StoredRow | StoredRow[]) {
          const items = Array.isArray(payload) ? payload : [payload];
          store.push(...items);
          return Promise.resolve({ error: null });
        },
      };
      return chain;
    },
  };
}

function seedVerifiedRowsForStudent(studentId: string): StoredRow[] {
  const now = Date.now();
  const rows: StoredRow[] = [];

  // 2 unresolved high-confidence misses on Ohm's Law -> recurring_misconception
  for (let i = 1; i <= 2; i++) {
    const r = buildSignedServerAssessmentRow({
      studentId,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      question: `Ohm law check #${i}: find I when V = ${12 * i} V and R = 4 Ω.`,
      expectedAnswer: `${3 * i} A`,
      studentAnswer: `${48 * i} A`,
      isCorrect: false,
      misconceptionState: i === 2 ? "confirmed_misconception" : "likely_misconception",
      hadHighConfidenceMiss: true,
      occurredAt: new Date(now - (4 - i) * 3_600_000).toISOString(),
      tokenId: `tok-gatec-miss-${studentId}-000${i}`,
    });
    if (r) rows.push(r as unknown as StoredRow);
  }

  // 2 verified spaced successes on Fractions -> verified_strength
  for (let i = 1; i <= 2; i++) {
    const r = buildSignedServerAssessmentRow({
      studentId,
      classNumber: 10,
      subjectSlug: "mathematics",
      chapterSlug: "real-numbers",
      topicSlug: "euclid-division",
      question: `Real numbers check #${i}: find HCF of ${12 * i} and ${18 * i}.`,
      expectedAnswer: `${6 * i}`,
      studentAnswer: `${6 * i}`,
      isCorrect: true,
      misconceptionState: "demonstrated_understanding",
      hadHighConfidenceMiss: false,
      occurredAt: new Date(now - (3 - i) * 86_400_000).toISOString(),
      tokenId: `tok-gatec-str-${studentId}-000${i}`,
    });
    if (r) rows.push(r as unknown as StoredRow);
  }

  // 2 verified strategy recoveries with visual_analogy -> active inferred preference ("visual_first")
  for (let i = 1; i <= 2; i++) {
    const sr = buildSignedServerStrategyOutcomeRow({
      studentId,
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity-11",
      topicSlug: "ohm-s-law",
      tokenId: `tok-gatec-strat-${studentId}-000${i}`,
      occurredAt: new Date(now - (3 - i) * 1_800_000).toISOString(),
      outcome: buildServerVerifiedOutcomeMetadata({
        preMisconceptionState: "likely_misconception",
        postMisconceptionState: "demonstrated_understanding",
        strategyUsed: "visual_analogy",
        previousStrategy: "simple_explanation",
        attemptNumber: i + 1,
        trustedPriorMissCount: 1,
      }),
    });
    if (sr) rows.push(sr as unknown as StoredRow);
  }

  return rows;
}

async function main() {
  clearRateLimitStoreForTests();
  clearCoachBriefingCacheForTests();

  const studentA = "student-gatec-alpha";
  const studentB = "student-gatec-beta";
  const sharedStore: StoredRow[] = [
    ...seedVerifiedRowsForStudent(studentA),
    ...seedVerifiedRowsForStudent(studentB),
  ];

  // =========================================================================
  // 1. Classroom Ask Mika UI Rendering (Misconception, Verification, Memory,
  //    and Synchronized Guided Demo Steps — ZERO raw JSON)
  // =========================================================================
  const snapshotA = buildTeacherMemorySnapshotFromRows({
    rows: sharedStore.filter((r) => r.student_id === studentA),
    userId: studentA,
  });
  assert.equal(snapshotA.available, true);
  assert.ok(snapshotA.observedFacts.length >= 2);
  assert.ok(snapshotA.inferredPreferences.some((p) => p.status === "active"));

  const fullPlan = buildAdaptiveExplanationPlan({
    className: "Class 10",
    classNumber: 10,
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity-11",
    topic: "Ohm's Law",
    question: "I understand now, I multiplied V and R to get 48 A.",
    language: "English",
    answerEvaluation: {
      question: "Using Ohm's law, find current when V = 12 V and R = 4 Ω.",
      studentAnswer: "48 A",
      correctAnswer: "3 A",
      studentReasoning: "I multiplied 12 and 4 to get 48 A.",
      confidence: "confident",
    },
    trustedPriorMissCount: 2,
    trustedUnresolvedHighConfidenceMiss: true,
    teacherMemorySnapshot: snapshotA,
    assessmentTokenVerified: false, // unattested practice turn!
  });

  const askHtml = renderToStaticMarkup(
    React.createElement(FuturisticAskMika, {
      messages: [
        {
          role: "mika",
          text: "Let us test Ohm's law on the interactive circuit board together.",
          strategyUsed: fullPlan.decision.selectedStrategy,
          strategyLabel: "Visual Analogy",
          teachingDecision: fullPlan.decision,
          adaptiveExplanationPlan: fullPlan.adaptivePlan,
          misconceptionDiagnosis: fullPlan.misconceptionDiagnosis,
          interactiveDemoPlan: fullPlan.interactiveDemoPlan,
          verificationReport: fullPlan.verificationReport,
          teacherMemorySnapshot: snapshotA,
        },
      ],
      inputValue: "",
      loading: false,
      error: "",
      onChangeInput: () => {},
      onSubmit: () => {},
      onQuickPrompt: () => {},
      onApplyDemoStep: () => {},
      onLaunchSimulation: () => {},
    })
  );

  assert.ok(
    askHtml.includes('data-testid="mika-misconception-card"'),
    "Ask Mika must render Wave 5.3 misconception card"
  );
  assert.ok(
    askHtml.includes('data-testid="mika-verification-report-card"'),
    "Ask Mika must render Wave 5.5 verification report card"
  );
  assert.ok(
    askHtml.includes("Practice only (unverified turn)"),
    "Unattested turn must clearly label itself as practice-only, never verified mastery"
  );
  assert.ok(
    askHtml.includes('data-testid="mika-teacher-memory-chip"'),
    "Ask Mika must render Wave 5.6 teacher memory indicator chip"
  );
  assert.ok(
    askHtml.includes("/dashboard?section=profile"),
    "Teacher memory chip must link directly to /dashboard?section=profile inspect/reset controls"
  );
  assert.ok(
    askHtml.includes('data-testid="mika-sync-step-btn-0"'),
    "Ask Mika must render clickable synchronized guided demo step buttons"
  );
  assert.ok(
    !askHtml.includes('"observedFacts"'),
    "Ask Mika must NEVER dump raw JSON to the student UI"
  );

  // =========================================================================
  // 2. Live Renderer Performance Budget + Guided Demo Strip & Board Fallback
  // =========================================================================
  const boardSrc = fs.readFileSync(
    path.join(
      process.cwd(),
      "src/components/classroom/futuristic/IntelligentTeachingBoard.tsx"
    ),
    "utf8"
  );
  assert.ok(
    boardSrc.includes("resolvePerformanceBudget") &&
      boardSrc.includes("readBrowserHardwareProfile") &&
      boardSrc.includes("dataset.performanceTier"),
    "IntelligentTeachingBoard must wire resolvePerformanceBudget() into live RAF loop"
  );

  const pageSrc = fs.readFileSync(
    path.join(
      process.cwd(),
      "app/boards/[boardSlug]/classes/[classNumber]/subjects/[subjectSlug]/chapters/[chapterSlug]/page.tsx"
    ),
    "utf8"
  );
  assert.ok(
    pageSrc.includes("applyGuidedDemoStep") &&
      pageSrc.includes("simulationControlPatch") &&
      pageSrc.includes("onApplyDemoStep"),
    "Classroom page must wire synchronizedSteps and simulationControlPatch into live board/lab state"
  );

  // Render InteractiveLearningCanvas with STEM simulation demo AND non-STEM structured fallback
  const dummyLesson = {
    title: "Ohm's Law",
    keyPoints: ["V = I × R"],
    teachingSteps: [
      {
        title: "Ohm's Law",
        teacherSpeech: "V = I × R",
        boardInstruction: "Observe V = I × R",
        boardContent: "V = I × R",
        animation: "draw",
        duration: 10,
        question: "",
        options: [],
        correctAnswer: "",
        celebration: "",
      },
    ],
    quiz: [],
  } as unknown as Lesson;

  const stemCanvasHtml = renderToStaticMarkup(
    React.createElement(InteractiveLearningCanvas, {
      subjectName: "Science",
      chapterName: "Electricity",
      topicName: "Ohm's Law",
      step: dummyLesson.teachingSteps[0],
      stepIndex: 0,
      totalSteps: 1,
      lesson: dummyLesson,
      activeDemoPlan: fullPlan.interactiveDemoPlan,
      activeDemoStepIndex: 0,
      onSelectDemoStep: () => {},
      onDismissDemoPlan: () => {},
    })
  );
  assert.ok(
    stemCanvasHtml.includes('data-testid="mika-guided-demo-strip"'),
    "InteractiveLearningCanvas must render Mika's Guided Visual Demo strip"
  );

  const nonStemPlan = buildAdaptiveExplanationPlan({
    className: "Class 8",
    classNumber: 8,
    subject: "History",
    subjectSlug: "history",
    chapter: "The Making of the National Movement",
    chapterSlug: "national-movement",
    topic: "Non-Cooperation Movement",
    question: "Explain the timeline of the Non-Cooperation Movement.",
    language: "English",
  });
  const nonStemCanvasHtml = renderToStaticMarkup(
    React.createElement(InteractiveLearningCanvas, {
      subjectName: "History",
      chapterName: "The Making of the National Movement",
      topicName: "Non-Cooperation Movement",
      step: dummyLesson.teachingSteps[0],
      stepIndex: 0,
      totalSteps: 1,
      lesson: dummyLesson,
      activeDemoPlan: nonStemPlan.interactiveDemoPlan,
      activeDemoStepIndex: 0,
      onSelectDemoStep: () => {},
    })
  );
  assert.ok(
    nonStemCanvasHtml.includes('data-testid="mika-structured-board-fallback"'),
    "Non-STEM guided demo without a simulation must display the structured board fallback"
  );

  // =========================================================================
  // 3. Dashboard Revision Planner + Profile Settings Memory Controls
  // =========================================================================
  const revisionPlan = buildSmartRevisionPlan({
    classNumber: 10,
    boardSlug: "cbse",
    subjects: [
      {
        id: "subj-sci",
        name: "Science",
        slug: "science",
        chapters: [
          {
            id: "ch-elec",
            chapterNumber: 11,
            name: "Electricity",
            slug: "electricity-11",
            topics: [
              {
                id: "top-ohm",
                name: "Ohm's Law",
                slug: "ohm-s-law",
                topicOrder: 1,
              },
            ],
          },
        ],
      },
    ],
    progress: [
      {
        id: "prog-ohm-1",
        student_id: studentA,
        class_id: "10",
        subject_id: "science",
        chapter_id: "electricity-11",
        topic_id: "ohm-s-law",
        lesson_title: "Ohm's Law",
        score: 2,
        total_questions: 3,
        xp: 40,
        coins: 10,
        completed_at: new Date(Date.now() - 86_400_000).toISOString(),
      },
    ],
    verifiedRecurringConcepts: snapshotA.observedFacts
      .filter((f) => f.kind === "recurring_misconception" || f.unresolvedMissCount >= 2)
      .map((f) => ({
        conceptKey: f.conceptKey,
        verifiedRecurrenceCount: Math.max(2, f.unresolvedMissCount),
        misconceptionId: f.id,
      })),
  });
  assert.equal(
    revisionPlan.dailyQueue[0]?.priorityBadge,
    "Critical Trap",
    "Verified recurring misconception from teacherMemorySnapshot must elevate Revision Planner item to Critical Trap"
  );

  // DashboardCommandCenter wires verifiedRecurringConcepts + serverData has zero service-role key
  const cmdSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/dashboard/DashboardCommandCenter.tsx"),
    "utf8"
  );
  assert.ok(
    cmdSrc.includes("verifiedRecurringConcepts") && cmdSrc.includes("teacherMemory"),
    "DashboardCommandCenter must pass verifiedRecurringConcepts from teacherMemory to buildSmartRevisionPlan"
  );
  const serverDataSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/dashboard/serverData.ts"),
    "utf8"
  );
  assert.ok(
    serverDataSrc.includes("loadTeacherMemorySnapshot") &&
      !serverDataSrc.includes("SUPABASE_SERVICE_ROLE_KEY"),
    "serverData.ts must load teacherMemorySnapshot via authenticated SELECT without referencing SUPABASE_SERVICE_ROLE_KEY"
  );

  // ProfileSettingsPanel SSR renders memory inspection & reset controls cleanly
  // Mock next/navigation useRouter for SSR test of ProfileSettingsPanel
  const modProto = Module as unknown as {
    _load: (req: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  let mockUser: { id: string; email?: string } | null = null;
  let lastCoachPrompt = "";
  let coachGeminiMode: "ok" | "error" = "ok";

  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "next/navigation") {
      return {
        useRouter: () => ({ push: () => {}, refresh: () => {} }),
      };
    }
    if (request === "@/lib/supabase/server" || request.endsWith("/lib/supabase/server")) {
      return {
        getAuthenticatedUser: async () => ({
          user: mockUser,
          supabase: createMemorySupabase(sharedStore),
        }),
      };
    }
    if (
      request === "@/lib/teaching/serverEvidenceClient" ||
      request.endsWith("/lib/teaching/serverEvidenceClient")
    ) {
      const actual = origLoad.call(this, request, parent, isMain) as Record<string, unknown>;
      return {
        ...actual,
        resolveServerEvidenceWriteClient: (fallback: unknown) => fallback,
      };
    }
    if (request === "@/lib/ai/provider" || request.endsWith("/lib/ai/provider")) {
      return {
        generateStructuredGeminiJson: async ({ prompt }: { prompt: string }) => {
          lastCoachPrompt = prompt;
          if (coachGeminiMode === "error") {
            throw new Error("Simulated coach Gemini outage");
          }
          return {
            greeting: "Hi Aarav, welcome back to your Class 10 CBSE plan.",
            todayFocusSummary: "Start by resolving your recurring Ohm's Law trap before new topics.",
            strengthSpotlight: "Server-verified strength in Real Numbers.",
            growthAreaCoaching: "Confirmed recurring difficulty in Ohm's Law — focus on I = V / R.",
            planAdjustmentNote: "Using visual analogies tentatively based on past recoveries.",
          };
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    // Re-import ProfileSettingsPanel? Already imported above — wait, ProfileSettingsPanel calls useRouter inside render!
    // Re-require freshly with mocked next/navigation for SSR verification:
    const profileModPath = require.resolve(
      "../src/components/dashboard/ProfileSettingsPanel"
    );
    delete require.cache[profileModPath];
    const { ProfileSettingsPanel: FreshProfilePanel } = (await import(
      "../src/components/dashboard/ProfileSettingsPanel"
    )) as { ProfileSettingsPanel: typeof ProfileSettingsPanel };

    const profileHtml = renderToStaticMarkup(
      React.createElement(FreshProfilePanel, {
        email: "aarav@example.com",
        academicSession: "2025-26",
        profile: null,
        availableClassNumbers: [6, 10],
        dailyGoalTopics: 2,
        teacherMemory: snapshotA,
        onUpdateDailyGoal: () => {},
        onProfileSaved: () => {},
      })
    );
    assert.ok(
      profileHtml.includes('data-testid="teacher-memory-management-card"'),
      "ProfileSettingsPanel must render Mika's Teaching Memory management card"
    );
    assert.ok(
      profileHtml.includes('data-testid="memory-observed-fact-item"'),
      "ProfileSettingsPanel must display Observed Verified Learning Facts"
    );
    assert.ok(
      profileHtml.includes('data-testid="memory-inferred-pref-item"'),
      "ProfileSettingsPanel must display Tentative Inferred Teaching Preferences"
    );
    assert.ok(
      profileHtml.includes('data-testid="memory-reset-preferences-btn"') &&
        profileHtml.includes('data-testid="memory-reset-all-btn"'),
      "ProfileSettingsPanel must expose preference reset and full memory reset controls"
    );

    // =========================================================================
    // 4. /api/learning/memory (GET, PATCH dismiss/restore, DELETE reset, Auth,
    //    and Cross-Student Isolation)
    // =========================================================================
    const memoryRoute = await import("../app/api/learning/memory/route");
    const coachRoute = await import("../app/api/coach/route");
    const { NextRequest } = await import("next/server");

    // Unauthenticated blocked on GET / PATCH / DELETE
    mockUser = null;
    assert.equal(
      (await memoryRoute.GET(new NextRequest("http://localhost/api/learning/memory"))).status,
      401
    );
    assert.equal(
      (
        await memoryRoute.PATCH(
          new NextRequest("http://localhost/api/learning/memory", {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              action: "dismiss_preference",
              preferenceKey: "visual_first",
            }),
          })
        )
      ).status,
      401
    );
    assert.equal(
      (
        await memoryRoute.DELETE(
          new NextRequest("http://localhost/api/learning/memory", {
            method: "DELETE",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ scope: "preferences" }),
          })
        )
      ).status,
      401
    );

    // Authenticated Student A inspects own memory
    mockUser = { id: studentA, email: "alpha@example.com" };
    const getA = await memoryRoute.GET(
      new NextRequest("http://localhost/api/learning/memory")
    );
    assert.equal(getA.status, 200);
    const getAJson = (await getA.json()) as {
      success: boolean;
      snapshot: typeof snapshotA;
    };
    assert.equal(getAJson.success, true);
    assert.equal(getAJson.snapshot.available, true);
    assert.ok(getAJson.snapshot.activePreferredStrategies.includes("visual_analogy"));

    // Student A dismisses visual_first preference
    const patchDismiss = await memoryRoute.PATCH(
      new NextRequest("http://localhost/api/learning/memory", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "dismiss_preference",
          preferenceKey: "visual_first",
          classNumber: 10,
        }),
      })
    );
    assert.equal(patchDismiss.status, 200);
    const dismissJson = (await patchDismiss.json()) as {
      snapshot: typeof snapshotA;
    };
    assert.equal(
      dismissJson.snapshot.activePreferredStrategies.includes("visual_analogy"),
      false,
      "Dismissing visual_first must remove visual_analogy from activePreferredStrategies"
    );

    // Student A restores visual_first preference
    const patchRestore = await memoryRoute.PATCH(
      new NextRequest("http://localhost/api/learning/memory", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "restore_preference",
          preferenceKey: "visual_first",
          classNumber: 10,
        }),
      })
    );
    assert.equal(patchRestore.status, 200);
    const restoreJson = (await patchRestore.json()) as {
      snapshot: typeof snapshotA;
    };
    assert.equal(
      restoreJson.snapshot.activePreferredStrategies.includes("visual_analogy"),
      true,
      "Restoring visual_first must re-enable visual_analogy"
    );

    // Student A resets preferences only -> observedFacts preserved, inferredPreferences cleared
    const delPrefs = await memoryRoute.DELETE(
      new NextRequest("http://localhost/api/learning/memory", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scope: "preferences", classNumber: 10 }),
      })
    );
    assert.equal(delPrefs.status, 200);
    const delPrefsJson = (await delPrefs.json()) as { snapshot: typeof snapshotA };
    assert.equal(
      delPrefsJson.snapshot.inferredPreferences.length,
      0,
      "scope:'preferences' must clear inferred preferences"
    );
    assert.ok(
      delPrefsJson.snapshot.observedFacts.length >= 2,
      "scope:'preferences' must keep observed verified facts intact"
    );

    // =========================================================================
    // 5. Study Coach Server-Verified Memory Integration (POST /api/coach)
    // =========================================================================
    // Test with Student B (who still has full verified strengths + recurring traps + active preferences!)
    mockUser = { id: studentB, email: "beta@example.com" };
    const sampleFactSheet = {
      firstName: "Aarav",
      classNumber: 10,
      boardLabel: "CBSE",
      timeZone: "Asia/Kolkata",
      studentDateKey: "2026-12-26",
      totalStudiedTopics: 1,
      masteredCount: 1, // client telemetry claims mastered!
      demonstratedCount: 0,
      needsSupportCount: 0,
      overallAccuracyPct: 100,
      currentStreakDays: 3,
      activeDaysLast7: 3,
      dueRevisionsCount: 1,
      forgottenRiskCount: 0,
      highConfidenceTrapCount: 0,
      topStrengthLabel: "Client-only claim",
      topStrengthEvidence: "Client telemetry",
      topWeaknessLabel: null,
      topWeaknessEvidence: null,
      primaryActionTitle: "Ohm's Law",
      primaryActionReason: "Continue",
      dailyGoalSummary: "1/2 today",
      improvementDeltaPct: null,
      revisionGainPct: null,
      preferredStrategyLabel: null,
    };

    coachGeminiMode = "ok";
    const coachRes = await coachRoute.POST(
      new NextRequest("http://localhost/api/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "briefing",
          language: "English",
          profileFingerprint: "fp-gatec-0001",
          factSheet: sampleFactSheet,
        }),
      })
    );
    assert.equal(coachRes.status, 200);
    const coachJson = (await coachRes.json()) as {
      success: boolean;
      source: string;
      verifiedMemorySummary: {
        hasVerifiedMemory: boolean;
        verifiedStrengths: string[];
        confirmedRecurringDifficulties: string[];
        tentativePreferredStrategies: string[];
      };
    };
    assert.equal(coachJson.success, true);
    assert.equal(coachJson.verifiedMemorySummary.hasVerifiedMemory, true);
    assert.ok(
      coachJson.verifiedMemorySummary.confirmedRecurringDifficulties.length >= 1,
      "Coach must surface server-verified recurring difficulties from Teacher Memory"
    );
    assert.ok(
      lastCoachPrompt.includes("<server_verified_memory>") &&
        lastCoachPrompt.includes("ohm-s-law"),
      "Coach prompt must inject <server_verified_memory> separated from client <fact_sheet>"
    );

    // Deterministic fallback also prioritizes server-verified recurring difficulty over client claim!
    coachGeminiMode = "error";
    clearCoachBriefingCacheForTests();
    const coachFallback = await coachRoute.POST(
      new NextRequest("http://localhost/api/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "briefing",
          language: "English",
          profileFingerprint: "fp-gatec-0002",
          factSheet: sampleFactSheet,
        }),
      })
    );
    assert.equal(coachFallback.status, 200);
    const fbJson = (await coachFallback.json()) as {
      source: string;
      narrative: { growthAreaCoaching: string; strengthSpotlight: string };
    };
    assert.equal(fbJson.source, "deterministic_fallback");
    assert.ok(
      fbJson.narrative.growthAreaCoaching.includes("Confirmed recurring difficulty"),
      "Deterministic coach fallback must cite server-verified recurring difficulties"
    );

    // Cross-student isolation check: Student A resets ALL memory -> Student A empty, Student B untouched!
    mockUser = { id: studentA, email: "alpha@example.com" };
    const delAllA = await memoryRoute.DELETE(
      new NextRequest("http://localhost/api/learning/memory", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scope: "all", classNumber: 10 }),
      })
    );
    assert.equal(delAllA.status, 200);
    const delAllAJson = (await delAllA.json()) as { snapshot: typeof snapshotA };
    assert.equal(
      delAllAJson.snapshot.available,
      false,
      "scope:'all' must cleanly reset Student A's retained memory"
    );

    mockUser = { id: studentB, email: "beta@example.com" };
    const getB = await memoryRoute.GET(
      new NextRequest("http://localhost/api/learning/memory")
    );
    const getBJson = (await getB.json()) as { snapshot: typeof snapshotA };
    assert.equal(
      getBJson.snapshot.available,
      true,
      "Student A's memory reset MUST NEVER affect Student B's verified memory"
    );
    assert.ok(getBJson.snapshot.observedFacts.length >= 2);
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave5-remediation-gate-c-integration.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-remediation-gate-c-integration.test.ts", err);
  process.exit(1);
});
