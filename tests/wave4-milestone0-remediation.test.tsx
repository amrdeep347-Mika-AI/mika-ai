import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  formatStudentDateTime,
  formatStudentDayMonthYear,
  formatStudentFullDate,
  formatStudentShortDayMonth,
} from "../src/lib/time/studentCalendar";
import {
  enqueuePendingSyncEvent,
  readDeviceLearningState,
} from "../src/lib/dashboard/learningTracker";
import { flushPendingLearningEvents } from "../src/lib/dashboard/cloudSyncClient";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

const MIDNIGHT_CROSSOVER_ISO = "2026-12-20T19:00:00Z"; // Dec 20 19:00 UTC == Dec 21 00:30 AM IST!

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

async function renderUnderCurrentTz(): Promise<string> {
  const { WelcomeCommandHero } = await import(
    "../src/components/dashboard/WelcomeCommandHero"
  );
  const { ContinueAndRecommendations } = await import(
    "../src/components/dashboard/ContinueAndRecommendations"
  );
  const { RecentActivityFeed } = await import(
    "../src/components/dashboard/RecentActivityFeed"
  );
  const { PracticeAndTestsSection } = await import(
    "../src/components/dashboard/PracticeAndTestsSection"
  );
  const { DashboardCommandCenter } = await import(
    "../src/components/dashboard/DashboardCommandCenter"
  );

  const continueTarget = {
    source: "last-completed-next" as const,
    classNumber: 10,
    boardSlug: "cbse",
    subjectName: "Science",
    subjectSlug: "science",
    chapterName: "Electricity",
    chapterSlug: "electricity-11",
    topicName: "Ohm's Law",
    topicSlug: "ohms-law",
    stepIndex: null,
    totalSteps: null,
    progressPct: 0,
    lastActivityAt: MIDNIGHT_CROSSOVER_ISO,
    lastCompletedTitle: "Electric Current",
    href: "/boards/cbse/classes/10/subjects/science/chapters/electricity-11?topic=ohms-law",
  };

  const progress = [
    {
      id: "p-tz-1",
      class_id: "10",
      subject_id: "Science",
      chapter_id: "Electricity",
      topic_id: "electric-current",
      lesson_title: "Electric Current",
      score: 5,
      total_questions: 5,
      xp: 30,
      coins: 10,
      completed_at: MIDNIGHT_CROSSOVER_ISO,
    },
  ];

  const subjects = [
    {
      id: "s-sci",
      name: "Science",
      slug: "science",
      chapters: [
        {
          id: "ch-elec",
          chapterNumber: 11,
          name: "Electricity",
          slug: "electricity-11",
          topics: [
            { id: "t1", name: "Electric Current", slug: "electric-current", topicOrder: 1 },
            { id: "t2", name: "Ohm's Law", slug: "ohms-law", topicOrder: 2 },
          ],
        },
      ],
    },
  ];

  const heroHtml = renderToStaticMarkup(
    React.createElement(WelcomeCommandHero, {
      displayName: "Aarav",
      initials: "AA",
      boardLabel: "CBSE",
      classNumber: 10,
      academicSession: "2025-26",
      streakDays: 1,
      totalStudySeconds: 300,
      overallProgressPct: 50,
      completedTopicsCount: 1,
      totalTopicsCount: 2,
      dailyCompletedCount: 1,
      dailyGoalTopics: 1,
      timeZone: "Asia/Kolkata",
      referenceDateIso: MIDNIGHT_CROSSOVER_ISO,
      cloudSyncStatus: "local_only",
      continueTarget,
      notifications: [],
      onDismissNotification: () => {},
      showNotifications: false,
      onToggleNotifications: () => {},
      onSelectSection: () => {},
    })
  );

  const contHtml = renderToStaticMarkup(
    React.createElement(ContinueAndRecommendations, {
      continueTarget,
      recommendations: [],
      timeZone: "Asia/Kolkata",
      onExploreCurriculum: () => {},
    })
  );

  const feedHtml = renderToStaticMarkup(
    React.createElement(RecentActivityFeed, {
      items: [
        {
          id: "a1",
          kind: "lesson_completed",
          title: "Completed Electric Current",
          subtitle: "Science • Electricity • 5/5 (100%)",
          timestamp: MIDNIGHT_CROSSOVER_ISO,
          badgeText: "+30 XP",
        },
      ],
      timeZone: "Asia/Kolkata",
    })
  );

  const practiceHtml = renderToStaticMarkup(
    React.createElement(PracticeAndTestsSection, {
      boardSlug: "cbse",
      classNumber: 10,
      subjects,
      subjectPerformance: [],
      progress,
      timeZone: "Asia/Kolkata",
    })
  );

  const centerHtml = renderToStaticMarkup(
    React.createElement(DashboardCommandCenter, {
      initialData: {
        user: { id: "u-tz", email: "tz@mikaai.in", avatarUrl: null, fullName: "Aarav" },
        profile: {
          id: "u-tz",
          first_name: "Aarav",
          last_name: "",
          phone: "",
          board: "CBSE",
          class_number: 10,
          teaching_language: "English",
          timezone: "Asia/Kolkata",
          daily_revision_cap: 4,
        },
        progress,
        learningEvents: [],
        learningGoals: [],
        cloudSyncStatus: "local_only",
        studentTimeZone: "Asia/Kolkata",
        dailyRevisionCap: 4,
        serverRenderedAtIso: MIDNIGHT_CROSSOVER_ISO,
        academicSession: "2025-26",
        enrolledClassNumber: 10,
        boardSlug: "cbse",
        subjects,
        availableClassNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      },
    })
  );

  return [heroHtml, contHtml, feedHtml, practiceHtml, centerHtml].join("\n---SEP---\n");
}

function renderChildInTz(tz: string): string {
  const res = spawnSync(
    process.execPath,
    [
      path.resolve(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs"),
      path.resolve(process.cwd(), "tests", "wave4-milestone0-remediation.test.tsx"),
      "--render-child",
    ],
    {
      env: { ...process.env, TZ: tz },
      encoding: "utf8",
      timeout: 20_000,
    }
  );
  assert.equal(res.status, 0, `Child render in TZ=${tz} failed: ${res.stderr}`);
  return res.stdout;
}

async function main() {
  if (process.argv.includes("--render-child")) {
    const out = await renderUnderCurrentTz();
    process.stdout.write(out);
    return;
  }

  // -------------------------------------------------------------------------
  // 1. Cross-Timezone SSR / Client Hydration Byte-for-Byte Equality Check
  // -------------------------------------------------------------------------
  assert.equal(
    formatStudentFullDate(MIDNIGHT_CROSSOVER_ISO, "Asia/Kolkata"),
    "Monday, 21 Dec 2026"
  );
  assert.equal(
    formatStudentDateTime(MIDNIGHT_CROSSOVER_ISO, "Asia/Kolkata"),
    "21 Dec, 12:30 am"
  );
  assert.equal(
    formatStudentShortDayMonth(MIDNIGHT_CROSSOVER_ISO, "Asia/Kolkata"),
    "21 Dec"
  );
  assert.equal(
    formatStudentDayMonthYear(MIDNIGHT_CROSSOVER_ISO, "Asia/Kolkata"),
    "21 Dec 2026"
  );

  const htmlUtc = renderChildInTz("UTC");
  const htmlIst = renderChildInTz("Asia/Kolkata");
  const htmlNy = renderChildInTz("America/New_York");

  assert.equal(
    htmlUtc,
    htmlIst,
    "UTC SSR output and Asia/Kolkata browser output MUST match byte-for-byte (zero React #418)"
  );
  assert.equal(
    htmlUtc,
    htmlNy,
    "UTC SSR output and America/New_York browser output MUST match byte-for-byte"
  );
  assert.ok(htmlUtc.includes("Monday, 21 Dec 2026"));
  assert.ok(htmlUtc.includes("21 Dec, 12:30 am"));

  // Confirm ZERO suppressHydrationWarning workarounds were used
  for (const rel of [
    "src/components/dashboard/WelcomeCommandHero.tsx",
    "src/components/dashboard/ContinueAndRecommendations.tsx",
    "src/components/dashboard/RecentActivityFeed.tsx",
    "src/components/dashboard/PracticeAndTestsSection.tsx",
    "src/components/dashboard/DashboardCommandCenter.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.ok(
      !src.includes("suppressHydrationWarning"),
      `${rel} must NOT rely on suppressHydrationWarning workaround`
    );
  }

  // -------------------------------------------------------------------------
  // 2. Cloud Sync Gating & Pending Queue Preservation
  // -------------------------------------------------------------------------
  const dashSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/dashboard/DashboardCommandCenter.tsx"),
    "utf8"
  );
  assert.ok(
    dashSrc.includes('if (initialData.cloudSyncStatus === "synced")'),
    "DashboardCommandCenter must gate flushPendingLearningEvents behind initialData.cloudSyncStatus === 'synced'"
  );

  installMockLocalStorage();
  const syncUser = "student-sync-gate";
  enqueuePendingSyncEvent(syncUser, {
    client_event_id: "evt-pending-1",
    concept_key: "10:science:electricity-11:ohms-law",
    class_number: 10,
    subject_slug: "science",
    chapter_slug: "electricity-11",
    topic_slug: "ohms-law",
    event_type: "quiz_attempt",
    score: 4,
    total_questions: 5,
    accuracy_pct: 80,
    occurred_at: MIDNIGHT_CROSSOVER_ISO,
  });
  assert.equal(readDeviceLearningState(syncUser).pendingSyncEvents?.length, 1);

  const origFetch = globalThis.fetch;
  try {
    // Pre-migration 202 local_only -> pending event MUST remain preserved
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ success: true, persisted: false, mode: "local_only", syncedCount: 0 }),
        { status: 202, headers: { "Content-Type": "application/json" } }
      )) as typeof fetch;

    const preRes = await flushPendingLearningEvents(syncUser);
    assert.equal(preRes.status, "local_only");
    assert.equal(preRes.syncedCount, 0);
    assert.equal(
      readDeviceLearningState(syncUser).pendingSyncEvents?.length,
      1,
      "Pending events MUST be preserved during local_only fallback"
    );

    // Post-migration 201 synced -> pending event flushes cleanly and clears queue
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          persisted: true,
          mode: "synced",
          syncedCount: 1,
          syncedClientIds: ["evt-pending-1"],
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )) as typeof fetch;

    const postRes = await flushPendingLearningEvents(syncUser);
    assert.equal(postRes.status, "synced");
    assert.equal(postRes.syncedCount, 1);
    assert.equal(
      readDeviceLearningState(syncUser).pendingSyncEvents?.length,
      0,
      "Synced events must clear from local pending queue after 201 response"
    );
  } finally {
    globalThis.fetch = origFetch;
  }

  // -------------------------------------------------------------------------
  // 3. saveMyStudentProfile Post-Migration Sync & Pre-Migration Fallback
  // -------------------------------------------------------------------------
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  let simulatePreMigrationMissingCols = false;
  const upsertCalls: Array<Record<string, unknown>> = [];

  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase") {
      return {
        supabase: {
          auth: {
            getUser: async () => ({
              data: { user: { id: "user-prof-1" } },
              error: null,
            }),
          },
          from: () => ({
            upsert: async (payload: Record<string, unknown>) => {
              upsertCalls.push(payload);
              if (
                simulatePreMigrationMissingCols &&
                ("timezone" in payload || "daily_revision_cap" in payload)
              ) {
                return {
                  error: {
                    code: "42703",
                    message: 'column "timezone" of relation "student_profiles" does not exist',
                  },
                };
              }
              return { error: null };
            },
          }),
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const studentsMod = await import("../src/lib/db/students");

    // 3A. Post-migration: saves timezone + daily_revision_cap in single upsert
    simulatePreMigrationMissingCols = false;
    upsertCalls.length = 0;
    const syncedRes = await studentsMod.saveMyStudentProfile({
      first_name: "Aarav",
      timezone: "Asia/Kolkata",
      daily_revision_cap: 6,
    });
    assert.equal(syncedRes.ok, true);
    assert.equal(syncedRes.preferencesSynced, true);
    assert.equal(upsertCalls.length, 1);
    assert.equal(upsertCalls[0].timezone, "Asia/Kolkata");
    assert.equal(upsertCalls[0].daily_revision_cap, 6);

    // 3B. Pre-migration: 42703 automatically falls back to core profile columns
    simulatePreMigrationMissingCols = true;
    upsertCalls.length = 0;
    const preMigRes = await studentsMod.saveMyStudentProfile({
      first_name: "Aarav",
      class_number: 10,
      timezone: "Asia/Kolkata",
      daily_revision_cap: 6,
    });
    assert.equal(preMigRes.ok, true);
    assert.equal(preMigRes.preferencesSynced, false);
    assert.equal(upsertCalls.length, 2, "Must retry once with core columns only");
    assert.equal("timezone" in upsertCalls[1], false);
    assert.equal(upsertCalls[1].first_name, "Aarav");

    // 3C. Pre-migration preference-only update succeeds cleanly with preferencesSynced=false
    upsertCalls.length = 0;
    const prefOnlyRes = await studentsMod.saveStudentLearningPreferences({
      timezone: "Asia/Dubai",
      daily_revision_cap: 3,
    });
    assert.equal(prefOnlyRes.ok, true);
    assert.equal(prefOnlyRes.preferencesSynced, false);
    assert.equal(upsertCalls.length, 1);
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave4-milestone0-remediation.test.tsx");
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-milestone0-remediation.test.tsx", err);
  process.exit(1);
});
