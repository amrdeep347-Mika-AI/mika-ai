import assert from "node:assert/strict";
import Module from "node:module";
import {
  clearCurriculumCatalogCacheForTests,
  getOrLoadCachedClassCurriculum,
} from "../src/lib/dashboard/catalogCache";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

async function main() {
  clearRateLimitStoreForTests();
  clearCurriculumCatalogCacheForTests();

  // ------------------------------------------------------------------
  // 1. Server Catalog Cache Unit Test (Zero duplicate DB loads on hit)
  // ------------------------------------------------------------------
  let loadCalls = 0;
  const loader = async () => {
    loadCalls += 1;
    return [
      {
        id: "s1",
        name: "Mathematics",
        slug: "mathematics",
        chapters: [],
      },
    ];
  };

  const first = await getOrLoadCachedClassCurriculum("cbse", 10, loader, 60_000);
  const second = await getOrLoadCachedClassCurriculum("cbse", 10, loader, 60_000);
  assert.equal(first.cacheHit, false);
  assert.equal(second.cacheHit, true);
  assert.equal(loadCalls, 1, "Second request must hit cached public catalog");

  // ------------------------------------------------------------------
  // 2. API Security, Ownership, Idempotency & Graceful Fallback Tests
  // ------------------------------------------------------------------
  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  let mockUser: { id: string; email: string } | null = null;
  let simulateMissingTable = false;
  let simulateConcurrentRaceClientId: string | null = null;
  let activeGoalsCount = 0;
  const insertedEvents: Array<Record<string, unknown>> = [];
  const insertedGoals: Array<Record<string, unknown>> = [];

  const mockSupabase = {
    from: (table: string) => {
      if (table === "student_learning_events") {
        return {
          select: () => ({
            eq: (_col: string, studentVal: unknown) => ({
              in: async (_inCol: string, ids: string[]) =>
                simulateMissingTable
                  ? {
                      data: null,
                      error: {
                        code: "42P01",
                        message:
                          'relation "public.student_learning_events" does not exist',
                      },
                    }
                  : {
                      data: insertedEvents
                        .filter(
                          (e) =>
                            e.student_id === studentVal &&
                            typeof e.client_event_id === "string" &&
                            ids.includes(e.client_event_id) &&
                            e.client_event_id !== simulateConcurrentRaceClientId
                        )
                        .map((e) => ({ client_event_id: e.client_event_id })),
                      error: null,
                    },
              gte: () => ({
                order: () => ({
                  limit: async () =>
                    simulateMissingTable
                      ? {
                          data: null,
                          error: {
                            code: "42P01",
                            message:
                              'relation "public.student_learning_events" does not exist',
                          },
                        }
                      : { data: insertedEvents, error: null },
                }),
              }),
            }),
          }),
          upsert: async () => ({
            error: {
              code: "42P10",
              message:
                "there is no unique or exclusion constraint matching the ON CONFLICT specification",
            },
          }),
          insert: async (rows: Array<Record<string, unknown>>) => {
            if (simulateMissingTable) {
              return {
                error: {
                  code: "42P01",
                  message:
                    'relation "public.student_learning_events" does not exist',
                },
              };
            }
            for (const row of rows) {
              if (row.client_event_id) {
                const dup = insertedEvents.some(
                  (e) =>
                    e.student_id === row.student_id &&
                    e.client_event_id === row.client_event_id
                );
                if (dup) {
                  return {
                    error: {
                      code: "23505",
                      message:
                        'duplicate key value violates unique constraint "idx_student_learning_events_student_client_id"',
                    },
                  };
                }
              }
            }
            insertedEvents.push(...rows);
            return { error: null };
          },
        };
      }

      if (table === "student_learning_goals") {
        return {
          select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
            if (opts?.head) {
              return {
                eq: () => ({
                  eq: async () =>
                    simulateMissingTable
                      ? {
                          count: null,
                          error: {
                            code: "42P01",
                            message:
                              'relation "public.student_learning_goals" does not exist',
                          },
                        }
                      : { count: activeGoalsCount, error: null },
                }),
              };
            }
            return {
              eq: () => ({
                neq: () => ({
                  order: () => ({
                    limit: async () =>
                      simulateMissingTable
                        ? {
                            data: null,
                            error: {
                              code: "42P01",
                              message:
                                'relation "public.student_learning_goals" does not exist',
                            },
                          }
                        : { data: insertedGoals, error: null },
                  }),
                }),
              }),
            };
          },
          insert: (row: Record<string, unknown>) => ({
            select: () => ({
              single: async () => {
                if (simulateMissingTable) {
                  return {
                    data: null,
                    error: {
                      code: "42P01",
                      message:
                        'relation "public.student_learning_goals" does not exist',
                    },
                  };
                }
                const saved = {
                  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                  ...row,
                  created_at: new Date().toISOString(),
                };
                insertedGoals.push(saved);
                activeGoalsCount += 1;
                return { data: saved, error: null };
              },
            }),
          }),
          update: () => ({
            eq: () => ({
              eq: () => ({
                select: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                      status: "completed",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
          delete: () => ({
            eq: () => ({
              eq: async () => ({ error: null }),
            }),
          }),
        };
      }

      return {};
    },
  };

  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: mockUser,
          supabase: mockSupabase,
        }),
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const eventsRoute = await import("../app/api/learning/events/route");
    const goalsRoute = await import("../app/api/learning/goals/route");

    // 2A. Unauthenticated requests MUST return 401
    assert.equal(
      (await eventsRoute.GET(new Request("http://127.0.0.1/api/learning/events"))).status,
      401
    );
    assert.equal(
      (
        await eventsRoute.POST(
          new Request("http://127.0.0.1/api/learning/events", {
            method: "POST",
            body: "{}",
          })
        )
      ).status,
      401
    );
    assert.equal(
      (await goalsRoute.GET(new Request("http://127.0.0.1/api/learning/goals"))).status,
      401
    );
    assert.equal(
      (
        await goalsRoute.POST(
          new Request("http://127.0.0.1/api/learning/goals", {
            method: "POST",
            body: "{}",
          })
        )
      ).status,
      401
    );

    // 2B. Authenticated event POST strips spoofed student_id & deduplicates client_event_id
    mockUser = { id: "real-student-uuid", email: "student@mikaai.in" };
    const spoofedPayload = {
      events: [
        {
          student_id: "attacker-spoofed-id",
          client_event_id: "sync-evt-1",
          concept_key: "10:science:electricity:ohms-law",
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity",
          topic_slug: "ohms-law",
          event_type: "spaced_review",
          score: 9,
          total_questions: 10,
        },
      ],
    };
    const evRes1 = await eventsRoute.POST(
      new Request("http://127.0.0.1/api/learning/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(spoofedPayload),
      })
    );
    assert.equal(evRes1.status, 201);
    assert.equal(insertedEvents.length, 1);
    assert.equal(
      insertedEvents[0].student_id,
      "real-student-uuid",
      "Server MUST overwrite/strip client-supplied student_id"
    );
    assert.equal(insertedEvents[0].accuracy_pct, 90);

    // Replay same client_event_id -> idempotent, zero duplicate rows
    const evRes2 = await eventsRoute.POST(
      new Request("http://127.0.0.1/api/learning/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(spoofedPayload),
      })
    );
    assert.equal(evRes2.status, 201);
    assert.equal(insertedEvents.length, 1, "Idempotent replay must not duplicate rows");

    // Concurrent race recovery (23505) + in-batch deduplication:
    // sync-evt-1 is hidden from SELECT to simulate concurrent insert, alongside a brand-new sync-evt-2 (duplicated in batch)
    simulateConcurrentRaceClientId = "sync-evt-1";
    const raceRes = await eventsRoute.POST(
      new Request("http://127.0.0.1/api/learning/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events: [
            {
              client_event_id: "sync-evt-1",
              concept_key: "10:science:electricity:ohms-law",
              class_number: 10,
              subject_slug: "science",
              chapter_slug: "electricity",
              topic_slug: "ohms-law",
              event_type: "spaced_review",
              score: 9,
              total_questions: 10,
            },
            {
              client_event_id: "sync-evt-2",
              concept_key: "10:science:electricity:resistance",
              class_number: 10,
              subject_slug: "science",
              chapter_slug: "electricity",
              topic_slug: "resistance",
              event_type: "study_session",
              duration_seconds: 120,
            },
            {
              client_event_id: "sync-evt-2",
              concept_key: "10:science:electricity:resistance",
              class_number: 10,
              subject_slug: "science",
              chapter_slug: "electricity",
              topic_slug: "resistance",
              event_type: "study_session",
              duration_seconds: 120,
            },
          ],
        }),
      })
    );
    simulateConcurrentRaceClientId = null;
    assert.equal(raceRes.status, 201);
    assert.equal(
      insertedEvents.length,
      2,
      "23505 fallback must skip duplicate sync-evt-1 and still persist new sync-evt-2 once"
    );

    // Invalid score > total_questions -> 400
    const badScoreRes = await eventsRoute.POST(
      new Request("http://127.0.0.1/api/learning/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          concept_key: "10:science:electricity:ohms-law",
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity",
          topic_slug: "ohms-law",
          event_type: "quiz_attempt",
          score: 12,
          total_questions: 10,
        }),
      })
    );
    assert.equal(badScoreRes.status, 400);

    // 2C. Authenticated goal creation strips student_id & enforces max 12 cap
    const goalCreateRes = await goalsRoute.POST(
      new Request("http://127.0.0.1/api/learning/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: "spoofed-other-user",
          goal_type: "chapter_mastery",
          title: "Master Electricity",
          target_value: 85,
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity",
        }),
      })
    );
    assert.equal(goalCreateRes.status, 201);
    assert.equal(insertedGoals[0].student_id, "real-student-uuid");

    activeGoalsCount = 12;
    const capRes = await goalsRoute.POST(
      new Request("http://127.0.0.1/api/learning/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal_type: "daily_topics",
          title: "Too many goals",
          target_value: 2,
        }),
      })
    );
    assert.equal(capRes.status, 400, "Must reject creating > 12 active goals");

    // Invalid DELETE UUID -> 400
    const badDelRes = await goalsRoute.DELETE(
      new Request("http://127.0.0.1/api/learning/goals?id=not-a-uuid", {
        method: "DELETE",
      })
    );
    assert.equal(badDelRes.status, 400);

    // 2D. Graceful pre-migration local_only fallback when tables don't exist yet
    simulateMissingTable = true;
    const fallbackGetEv = await eventsRoute.GET(
      new Request("http://127.0.0.1/api/learning/events")
    );
    assert.equal(fallbackGetEv.status, 200);
    const fbJson = (await fallbackGetEv.json()) as { mode: string; events: unknown[] };
    assert.equal(fbJson.mode, "local_only");
    assert.equal(fbJson.events.length, 0);

    const fallbackPostGoal = await goalsRoute.POST(
      new Request("http://127.0.0.1/api/learning/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal_type: "daily_topics",
          title: "Daily goal local fallback",
          target_value: 2,
        }),
      })
    );
    assert.equal(fallbackPostGoal.status, 202);
  } finally {
    modProto._load = origLoad;
  }

  console.log("PASS: tests/wave4-learning-apis-security.test.ts");
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-learning-apis-security.test.ts", err);
  process.exit(1);
});
