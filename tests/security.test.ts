import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";

// Ensure dummy server secrets exist for offline unit testing without modifying .env.local
process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "service-role-test-key";
process.env.GEMINI_API_KEY ||= "gemini-test-key";
process.env.DEMO_SESSION_SECRET ||= "demo-signing-test-secret";

import {
  checkRateLimit,
  clearRateLimitStoreForTests,
  rateLimitExceededResponse,
} from "../src/lib/security/rateLimit";
import {
  readJsonBodyWithLimit,
  sanitizePromptInput,
} from "../src/lib/security/request";
import {
  decodeDemoSession,
  encodeDemoSession,
  MAX_DEMO_TOPICS,
} from "../src/lib/security/demoSession";

interface ProgressRow {
  id: string;
  student_id: string;
  lesson_title: string;
  score: number;
  total_questions: number;
  xp: number;
  coins: number;
  completed_at: string;
}

interface MockAuthState {
  userId: string | null;
  progressRows: ProgressRow[];
  insertedRows: Record<string, unknown>[];
}

function runMockedProgressQuery(state: MockAuthState) {
  return {
    from(table: string) {
      assert.equal(table, "student_progress");
      return {
        select() {
          let filteredStudentId: string | null = null;
          const chain = {
            eq(col: string, val: string) {
              if (col === "student_id") {
                filteredStudentId = val;
              }
              return chain;
            },
            order() {
              const rows = state.progressRows.filter(
                (r) => r.student_id === filteredStudentId
              );
              return Promise.resolve({ data: rows, error: null });
            },
          };
          return chain;
        },
        insert(payload: Record<string, unknown>) {
          state.insertedRows.push(payload);
          return Promise.resolve({ error: null });
        },
        update() {
          return {
            eq() {
              return {
                eq() {
                  return Promise.resolve({ error: null });
                },
              };
            },
          };
        },
      };
    },
  };
}

async function testSecurityPrimitives() {
  // 1. Rate limiter
  clearRateLimitStoreForTests();
  for (let i = 0; i < 3; i += 1) {
    const res = checkRateLimit("test:user-1", { limit: 3, windowMs: 60_000 });
    assert.equal(res.allowed, true);
  }
  const blocked = checkRateLimit("test:user-1", { limit: 3, windowMs: 60_000 });
  assert.equal(blocked.allowed, false);
  const resp429 = rateLimitExceededResponse(blocked);
  assert.equal(resp429.status, 429);
  assert.ok(resp429.headers.get("Retry-After"));

  // 2. Request size limits & malformed JSON
  const oversized = new Request("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify({ data: "x".repeat(2048) }),
  });
  const oversizedRes = await readJsonBodyWithLimit(oversized, 512);
  assert.equal(oversizedRes.ok, false);
  if (!oversizedRes.ok) {
    assert.equal(oversizedRes.status, 413);
  }

  const badJson = new Request("http://localhost/api/test", {
    method: "POST",
    body: "{not-json",
  });
  const badJsonRes = await readJsonBodyWithLimit(badJson, 512);
  assert.equal(badJsonRes.ok, false);
  if (!badJsonRes.ok) {
    assert.equal(badJsonRes.status, 400);
  }

  // 3. Prompt sanitization
  assert.equal(sanitizePromptInput("  hello\u0000world \n "), "helloworld");

  // 4. Signed demo session integrity
  const token = encodeDemoSession({
    topics: ["math:ch1:t1", "math:ch1:t2", "math:ch1:t3"],
    iat: Date.now(),
    exp: Date.now() + 60_000,
  });
  const decoded = decodeDemoSession(token);
  assert.ok(decoded);
  assert.equal(decoded.topics.length, MAX_DEMO_TOPICS);

  const tampered = `${token.slice(0, -4)}AAAA`;
  assert.equal(decodeDemoSession(tampered), null);

  const expired = encodeDemoSession({
    topics: ["math:ch1:t1"],
    iat: Date.now() - 120_000,
    exp: Date.now() - 1_000,
  });
  assert.equal(decodeDemoSession(expired), null);

  console.log("PASS: Security primitives (rate limit, size limits, HMAC demo session)");
}

async function testRouteAuthorizationAndOwnership() {
  clearRateLimitStoreForTests();

  const mockState: MockAuthState = {
    userId: null,
    progressRows: [
      {
        id: "1",
        student_id: "student-a",
        lesson_title: "Whole Numbers",
        score: 5,
        total_questions: 5,
        xp: 50,
        coins: 25,
        completed_at: "2026-12-10T00:00:00Z",
      },
      {
        id: "2",
        student_id: "student-b",
        lesson_title: "Fractions",
        score: 3,
        total_questions: 5,
        xp: 30,
        coins: 15,
        completed_at: "2026-12-11T00:00:00Z",
      },
    ],
    insertedRows: [],
  };

  const moduleAny = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const originalLoad = moduleAny._load;

  let demoSessionTopics: string[] | null = null;
  let lessonGenCalls = 0;

  moduleAny._load = function patchedLoad(
    request: string,
    parent: unknown,
    isMain: boolean
  ) {
    if (request === "@/lib/supabase/server") {
      return {
        async getAuthenticatedUser() {
          return {
            user: mockState.userId ? { id: mockState.userId } : null,
            supabase: runMockedProgressQuery(mockState),
          };
        },
        async createSupabaseServerClient() {
          return runMockedProgressQuery(mockState);
        },
      };
    }

    if (request === "@/lib/security/demoSession") {
      return {
        MAX_DEMO_TOPICS: 3,
        readDemoSessionFromCookies: async () =>
          demoSessionTopics
            ? {
                topics: demoSessionTopics,
                iat: Date.now(),
                exp: Date.now() + 60_000,
              }
            : null,
      };
    }

    if (request === "@/lib/ai/gemini") {
      return {
        getGeminiClient() {
          return {
            models: {
              generateContent: async () => ({
                text: JSON.stringify({
                  answer: "A triangle has 3 sides.",
                  drawing: { type: "triangle" },
                  boardInstruction: "Draw triangle",
                  animation: "draw",
                  continueLesson: true,
                }),
              }),
            },
          };
        },
      };
    }

    if (request === "@/lib/cache/lessonCache") {
      return {
        async getLesson(params: { topic: string }) {
          lessonGenCalls += 1;
          return { title: params.topic, teachingSteps: [] };
        },
      };
    }

    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const progressRoute = await import("../app/api/progress/route");
    const lessonRoute = await import("../app/api/lesson/route");
    const chatRoute = await import("../app/api/chat/route");
    const classroomChatRoute = await import("../app/api/classroom-chat/route");

    // A. Unauthenticated requests must be rejected with 401
    mockState.userId = null;

    const unauthGetProgress = await progressRoute.GET(
      new Request("http://localhost/api/progress")
    );
    assert.equal(unauthGetProgress.status, 401);

    const unauthPostProgress = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_title: "Hack",
          score: 5,
          total_questions: 5,
          xp: 50,
          coins: 25,
        }),
      })
    );
    assert.equal(unauthPostProgress.status, 401);

    const unauthLesson = await lessonRoute.POST(
      new Request("http://localhost/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classNumber: 6,
          subject: "Mathematics",
          chapter: "Patterns in Mathematics",
          topic: "Number Sequences",
        }),
      }) as never
    );
    assert.equal(unauthLesson.status, 401);

    const unauthChat = await chatRoute.POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "What is a triangle?",
          className: "Class 6",
          subject: "Math",
          chapter: "Shapes",
          topic: "Triangles",
        }),
      }) as never
    );
    assert.equal(unauthChat.status, 401);

    const unauthClassroomChat = await classroomChatRoute.POST(
      new Request("http://localhost/api/classroom-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: "Class 6",
          subject: "Math",
          chapter: "Shapes",
          topic: "Triangles",
          studentQuestion: "Explain triangles",
        }),
      }) as never
    );
    assert.equal(unauthClassroomChat.status, 401);

    // B. Student A cannot read Student B's progress
    mockState.userId = "student-a";
    const studentAGet = await progressRoute.GET(
      new Request("http://localhost/api/progress")
    );
    assert.equal(studentAGet.status, 200);
    const studentAData = (await studentAGet.json()) as ProgressRow[];
    assert.equal(studentAData.length, 1);
    assert.equal(studentAData[0]?.student_id, "student-a");
    assert.equal(studentAData[0]?.lesson_title, "Whole Numbers");

    // C. Student A cannot spoof student_id = "student-b" on POST
    const spoofedPost = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: "student-b",
          lesson_title: "Decimals",
          score: 4,
          total_questions: 5,
          xp: 40,
          coins: 20,
        }),
      })
    );
    assert.equal(spoofedPost.status, 201);
    assert.equal(mockState.insertedRows.length, 1);
    assert.equal(mockState.insertedRows[0]?.student_id, "student-a");

    // D. Invalid progress payload (score > total_questions) rejected with 400
    const invalidScorePost = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_title: "Decimals",
          score: 10,
          total_questions: 5,
          xp: 40,
          coins: 20,
        }),
      })
    );
    assert.equal(invalidScorePost.status, 400);

    // E. Invalid chat payload rejected with 400 when authenticated
    const invalidChat = await chatRoute.POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "",
          className: "Class 6",
        }),
      }) as never
    );
    assert.equal(invalidChat.status, 400);

    // F. Gemini /api/chat rate limit enforced (20/min -> 21st returns 429)
    clearRateLimitStoreForTests();
    mockState.userId = "student-rate-test";
    for (let i = 0; i < 20; i += 1) {
      const okChat = await chatRoute.POST(
        new Request("http://localhost/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: "What is a triangle?",
            className: "Class 6",
            subject: "Math",
            chapter: "Shapes",
            topic: "Triangles",
          }),
        }) as never
      );
      assert.equal(okChat.status, 200);
    }
    const rateLimitedChat = await chatRoute.POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "One more question",
          className: "Class 6",
          subject: "Math",
          chapter: "Shapes",
          topic: "Triangles",
        }),
      }) as never
    );
    assert.equal(rateLimitedChat.status, 429);

    // G. /api/lesson demo-session enforcement + authenticated rate limit (15/min)
    clearRateLimitStoreForTests();
    mockState.userId = null;
    demoSessionTopics = ["math:ch1:topic-1"];

    const validDemoLesson = await lessonRoute.POST(
      new Request("http://localhost/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classNumber: 6,
          subject: "Mathematics",
          chapter: "Patterns",
          topic: "Topic 1",
          demo: true,
          topicKey: "math:ch1:topic-1",
        }),
      }) as never
    );
    assert.equal(validDemoLesson.status, 200);
    assert.equal(lessonGenCalls, 1);

    const validClass12DemoLesson = await lessonRoute.POST(
      new Request("http://localhost/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classNumber: 12,
          subject: "Physics",
          chapter: "Electric Charges",
          topic: "Coulomb Law",
          demo: true,
          topicKey: "math:ch1:topic-1",
        }),
      }) as never
    );
    assert.equal(validClass12DemoLesson.status, 200);
    assert.equal(lessonGenCalls, 2);

    const unauthorizedTopicDemo = await lessonRoute.POST(
      new Request("http://localhost/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classNumber: 6,
          subject: "Mathematics",
          chapter: "Patterns",
          topic: "Topic 2",
          demo: true,
          topicKey: "math:ch1:topic-2",
        }),
      }) as never
    );
    assert.equal(unauthorizedTopicDemo.status, 401);

    mockState.userId = "student-lesson-rate";
    for (let i = 0; i < 15; i += 1) {
      const okLesson = await lessonRoute.POST(
        new Request("http://localhost/api/lesson", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            className: "Class 6",
            subject: "Mathematics",
            chapter: "Patterns",
            topic: "Topic 1",
          }),
        }) as never
      );
      assert.equal(okLesson.status, 200);
    }
    const rateLimitedLesson = await lessonRoute.POST(
      new Request("http://localhost/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: "Class 6",
          subject: "Mathematics",
          chapter: "Patterns",
          topic: "Topic 1",
        }),
      }) as never
    );
    assert.equal(rateLimitedLesson.status, 429);

    console.log(
      "PASS: Auth enforcement, cross-tenant isolation, anti-spoofing, Zod validation, and Gemini route rate limits"
    );
  } finally {
    moduleAny._load = originalLoad;
  }
}

function testClientBundleSecretIsolation() {
  const root = process.cwd();
  const dirsToScan = [path.join(root, "app"), path.join(root, "src")];
  const forbiddenInClient = [
    "SUPABASE_SERVICE_ROLE_KEY",
    "GEMINI_API_KEY",
    "supabase-admin",
    "lib/ai/gemini",
    "lib/security/demoSession",
  ];

  function walk(dir: string): string[] {
    const results: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...walk(fullPath));
      } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
        results.push(fullPath);
      }
    }
    return results;
  }

  for (const dir of dirsToScan) {
    for (const filePath of walk(dir)) {
      const content = fs.readFileSync(filePath, "utf8");
      const trimmed = content.trimStart();
      const isClient =
        trimmed.startsWith('"use client"') || trimmed.startsWith("'use client'");
      if (!isClient) continue;

      for (const token of forbiddenInClient) {
        assert.equal(
          content.includes(token),
          false,
          `Client component ${filePath} must not reference ${token}`
        );
      }
    }
  }

  // Also scan compiled static browser chunks if .next/static exists
  const staticDir = path.join(root, ".next", "static");
  if (fs.existsSync(staticDir)) {
    const envPath = path.join(root, ".env.local");
    const secretValues: string[] = [];

    if (fs.existsSync(envPath)) {
      for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
        const match = line.match(/^(SUPABASE_SERVICE_ROLE_KEY|GEMINI_API_KEY)=(.+)$/);
        if (match?.[2]) {
          const val = match[2].trim().replace(/^["']|["']$/g, "");
          if (val.length >= 12) {
            secretValues.push(val);
          }
        }
      }
    }

    function walkStatic(dir: string): string[] {
      const files: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...walkStatic(full));
        } else if (entry.name.endsWith(".js") || entry.name.endsWith(".css")) {
          files.push(full);
        }
      }
      return files;
    }

    for (const staticFile of walkStatic(staticDir)) {
      const chunk = fs.readFileSync(staticFile, "utf8");
      assert.equal(
        chunk.includes("SUPABASE_SERVICE_ROLE_KEY"),
        false,
        `Static bundle ${staticFile} leaked SUPABASE_SERVICE_ROLE_KEY`
      );
      assert.equal(
        chunk.includes("GEMINI_API_KEY"),
        false,
        `Static bundle ${staticFile} leaked GEMINI_API_KEY`
      );
      for (const secret of secretValues) {
        assert.equal(
          chunk.includes(secret),
          false,
          `Static bundle ${staticFile} contains a server secret value!`
        );
      }
    }
  }

  console.log("PASS: No server secrets or admin modules exposed to client bundles");
}

async function testLessonRepositoryIntegrity() {
  interface MockLessonRow {
    class: number | null;
    subject: string;
    chapter: string;
    topic: string;
    is_active: boolean;
    lesson_json: { title: string };
  }

  const lessonRows: MockLessonRow[] = [
    {
      class: 1,
      subject: "mathematics",
      chapter: "shapes-and-space",
      topic: "inside-and-outside",
      is_active: false,
      lesson_json: { title: "Archived Old Lesson" },
    },
    {
      class: 1,
      subject: "mathematics",
      chapter: "shapes-and-space",
      topic: "inside-and-outside",
      is_active: true,
      lesson_json: { title: "Canonical Active Class 1 Lesson" },
    },
  ];

  let simulateConflict23505 = false;
  let simulateMissingIsActive42703 = false;

  const moduleAny = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const originalLoad = moduleAny._load;

  moduleAny._load = function patchedLoad(
    request: string,
    parent: unknown,
    isMain: boolean
  ) {
    if (request === "@/lib/supabase-admin") {
      return {
        supabaseAdmin: {
          from(table: string) {
            assert.equal(table, "lessons");
            return {
              select() {
                const filters: Record<string, unknown> = {};
                const chain = {
                  eq(col: string, val: unknown) {
                    filters[col] = val;
                    return chain;
                  },
                  order() {
                    return chain;
                  },
                  limit() {
                    return chain;
                  },
                  maybeSingle() {
                    if (
                      simulateMissingIsActive42703 &&
                      Object.prototype.hasOwnProperty.call(filters, "is_active")
                    ) {
                      return Promise.resolve({
                        data: null,
                        error: { code: "42703", message: "column lessons.is_active does not exist" },
                      });
                    }
                    const found =
                      lessonRows.find(
                        (r) =>
                          r.class === filters.class &&
                          r.subject === filters.subject &&
                          r.chapter === filters.chapter &&
                          r.topic === filters.topic &&
                          (filters.is_active === undefined || r.is_active === filters.is_active)
                      ) ?? null;
                    return Promise.resolve({ data: found, error: null });
                  },
                };
                return chain;
              },
              insert(payload: Record<string, unknown>) {
                return {
                  select() {
                    if (simulateConflict23505) {
                      return Promise.resolve({
                        data: null,
                        error: { code: "23505", message: "duplicate key value violates unique constraint" },
                      });
                    }
                    const inserted: MockLessonRow = {
                      class: Number(payload.class),
                      subject: String(payload.subject),
                      chapter: String(payload.chapter),
                      topic: String(payload.topic),
                      is_active: true,
                      lesson_json: payload.lesson_json as { title: string },
                    };
                    lessonRows.push(inserted);
                    return Promise.resolve({ data: [inserted], error: null });
                  },
                };
              },
              upsert() {
                throw new Error("upsert must not be called against partial unique index");
              },
            };
          },
        },
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const lessonsDb = await import("../src/lib/db/lessons");

    // 1. Only active canonical Class 1 lesson is returned (never archived copy)
    const activeLesson = await lessonsDb.getStoredLesson(
      1,
      "mathematics",
      "shapes-and-space",
      "inside-and-outside"
    );
    assert.ok(activeLesson);
    assert.equal(activeLesson.title, "Canonical Active Class 1 Lesson");

    // 2. If only an archived row exists for a topic, getStoredLesson returns null
    lessonRows.push({
      class: 1,
      subject: "mathematics",
      chapter: "shapes-and-space",
      topic: "archived-only",
      is_active: false,
      lesson_json: { title: "Should Never Return" },
    });
    const archivedOnly = await lessonsDb.getStoredLesson(
      1,
      "mathematics",
      "shapes-and-space",
      "archived-only"
    );
    assert.equal(archivedOnly, null);

    // 3. Pre-migration fallback on 42703 works cleanly
    simulateMissingIsActive42703 = true;
    const preMigration = await lessonsDb.getStoredLesson(
      1,
      "mathematics",
      "shapes-and-space",
      "inside-and-outside"
    );
    assert.ok(preMigration);
    simulateMissingIsActive42703 = false;

    // 4. Concurrent 23505 unique conflict on saveLesson returns existing active lesson cleanly
    simulateConflict23505 = true;
    const conflictResult = await lessonsDb.saveLesson(
      1,
      "mathematics",
      "shapes-and-space",
      "inside-and-outside",
      { title: "Duplicate Race" } as never
    );
    assert.equal(Array.isArray(conflictResult), true);
    assert.equal((conflictResult?.[0] as { title?: string })?.title, "Canonical Active Class 1 Lesson");

    console.log(
      "PASS: Lesson repository filters is_active=true, excludes archived rows, and handles 23505 safely"
    );
  } finally {
    moduleAny._load = originalLoad;
  }
}

async function main() {
  await testSecurityPrimitives();
  await testRouteAuthorizationAndOwnership();
  await testLessonRepositoryIntegrity();
  testClientBundleSecretIsolation();
  console.log("ALL PHASE 2 SECURITY CHECKS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
