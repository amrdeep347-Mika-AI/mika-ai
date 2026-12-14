import assert from "node:assert/strict";
import Module from "node:module";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test-key";

function makeMockJwt(sub: string): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" })
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub,
      aud: "authenticated",
      role: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

const TOKEN_A = makeMockJwt("student-a");
const TOKEN_B = makeMockJwt("student-b");
const INVALID_TOKEN = "invalid.jwt.token";

const USERS_BY_TOKEN = new Map<string, { id: string; email: string }>([
  [TOKEN_A, { id: "student-a", email: "a@example.com" }],
  [TOKEN_B, { id: "student-b", email: "b@example.com" }],
]);

interface StoredProgress {
  id: string;
  student_id: string;
  lesson_title: string;
  score: number;
  total_questions: number;
  xp: number;
  coins: number;
  completed_at: string;
}

async function run() {
  const dbRows: StoredProgress[] = [
    {
      id: "row-a-1",
      student_id: "student-a",
      lesson_title: "Whole Numbers",
      score: 5,
      total_questions: 5,
      xp: 50,
      coins: 25,
      completed_at: "2026-12-10T00:00:00Z",
    },
    {
      id: "row-b-1",
      student_id: "student-b",
      lesson_title: "Fractions",
      score: 3,
      total_questions: 5,
      xp: 30,
      coins: 15,
      completed_at: "2026-12-11T00:00:00Z",
    },
  ];

  let activeCookies: Array<{ name: string; value: string }> = [];
  const observedPostgrestAuthHeaders: Array<{
    method: string;
    authorization: string | null;
  }> = [];

  const moduleAny = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const originalLoad = moduleAny._load;
  const originalFetch = globalThis.fetch;

  moduleAny._load = function patchedLoad(
    request: string,
    parent: unknown,
    isMain: boolean
  ) {
    if (request === "next/headers") {
      return {
        async cookies() {
          return {
            getAll() {
              return activeCookies;
            },
            set() {},
          };
        },
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    );
    const method = (
      init?.method ??
      (input instanceof Request ? input.method : "GET")
    ).toUpperCase();
    const authHeader = headers.get("authorization");
    const bearer = authHeader?.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : null;

    if (url.includes("/auth/v1/user")) {
      const user = bearer ? USERS_BY_TOKEN.get(bearer) : undefined;
      if (!user) {
        return new Response(
          JSON.stringify({ message: "Invalid JWT", error_code: "bad_jwt" }),
          { status: 401, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          id: user.id,
          aud: "authenticated",
          role: "authenticated",
          email: user.email,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (url.includes("/rest/v1/student_progress")) {
      observedPostgrestAuthHeaders.push({
        method,
        authorization: authHeader,
      });

      // Simulate PostgreSQL RLS on public.student_progress:
      // auth.uid() resolves ONLY when PostgREST receives a valid user JWT!
      const rlsUser = bearer ? USERS_BY_TOKEN.get(bearer) ?? null : null;

      if (method === "GET") {
        // Under RLS, anon/missing JWT returns 0 rows even if query filters match
        const visible = rlsUser
          ? dbRows.filter((row) => row.student_id === rlsUser.id)
          : [];
        return new Response(JSON.stringify(visible), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (method === "POST") {
        const rawBody =
          typeof init?.body === "string"
            ? init.body
            : input instanceof Request
              ? await input.text()
              : "{}";
        const payload = JSON.parse(rawBody) as Partial<StoredProgress>;

        if (!rlsUser || payload.student_id !== rlsUser.id) {
          return new Response(
            JSON.stringify({
              code: "42501",
              message:
                'new row violates row-level security policy for table "student_progress"',
            }),
            { status: 403, headers: { "Content-Type": "application/json" } }
          );
        }

        const inserted: StoredProgress = {
          id: `row-${dbRows.length + 1}`,
          student_id: payload.student_id,
          lesson_title: payload.lesson_title ?? "",
          score: payload.score ?? 0,
          total_questions: payload.total_questions ?? 0,
          xp: payload.xp ?? 0,
          coins: payload.coins ?? 0,
          completed_at: new Date().toISOString(),
        };
        dbRows.push(inserted);
        return new Response(JSON.stringify([inserted]), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (method === "PATCH") {
        const rawBody =
          typeof init?.body === "string"
            ? init.body
            : input instanceof Request
              ? await input.text()
              : "{}";
        const payload = JSON.parse(rawBody) as Partial<StoredProgress>;
        if (!rlsUser) {
          return new Response(JSON.stringify({ message: "Forbidden" }), {
            status: 403,
            headers: { "Content-Type": "application/json" },
          });
        }
        const idMatch = url.match(/id=eq\.([^&]+)/);
        const targetId = idMatch ? decodeURIComponent(idMatch[1]) : null;
        const row = dbRows.find(
          (r) => r.id === targetId && r.student_id === rlsUser.id
        );
        if (row) {
          if (typeof payload.score === "number") row.score = payload.score;
          if (typeof payload.total_questions === "number")
            row.total_questions = payload.total_questions;
        }
        return new Response(JSON.stringify(row ? [row] : []), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    throw new Error(`Unexpected fetch in progress-auth.test.ts: ${method} ${url}`);
  };

  try {
    const progressRoute = await import("../app/api/progress/route");
    const { clearRateLimitStoreForTests } = await import(
      "../src/lib/security/rateLimit"
    );
    clearRateLimitStoreForTests();

    const makeCookieSession = (token: string, userId: string) => [
      {
        name: "sb-example-auth-token",
        value: JSON.stringify({
          access_token: token,
          refresh_token: "refresh-token",
          token_type: "bearer",
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id: userId, email: `${userId}@example.com` },
        }),
      },
    ];

    // 1. No cookie + no Bearer token -> 401 on GET and POST
    activeCookies = [];
    const noAuthGet = await progressRoute.GET(
      new Request("http://localhost/api/progress")
    );
    assert.equal(noAuthGet.status, 401);

    const noAuthPost = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_title: "No Auth",
          score: 1,
          total_questions: 1,
          xp: 10,
          coins: 5,
        }),
      })
    );
    assert.equal(noAuthPost.status, 401);

    // 2. Invalid Bearer token rejected with 401 (even if cookies exist)
    activeCookies = makeCookieSession(TOKEN_A, "student-a");
    const badBearerGet = await progressRoute.GET(
      new Request("http://localhost/api/progress", {
        headers: { Authorization: `Bearer ${INVALID_TOKEN}` },
      })
    );
    assert.equal(badBearerGet.status, 401);

    const badBearerPost = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${INVALID_TOKEN}`,
        },
        body: JSON.stringify({
          lesson_title: "Bad Bearer",
          score: 1,
          total_questions: 1,
          xp: 10,
          coins: 5,
        }),
      })
    );
    assert.equal(badBearerPost.status, 401);

    // 3. Cookie-based SSR GET & POST continue working with RLS JWT attached
    activeCookies = makeCookieSession(TOKEN_A, "student-a");
    const cookieGet = await progressRoute.GET(
      new Request("http://localhost/api/progress")
    );
    assert.equal(cookieGet.status, 200);
    const cookieRows = (await cookieGet.json()) as StoredProgress[];
    assert.equal(cookieRows.length, 1);
    assert.equal(cookieRows[0]?.student_id, "student-a");

    const cookiePost = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_title: "Cookie Lesson",
          score: 4,
          total_questions: 5,
          xp: 40,
          coins: 20,
        }),
      })
    );
    assert.equal(cookiePost.status, 201);

    // 4. Bearer-only GET (no cookies!) attaches Bearer JWT to PostgREST and returns Student A's rows
    activeCookies = [];
    observedPostgrestAuthHeaders.length = 0;

    const bearerGetA = await progressRoute.GET(
      new Request("http://localhost/api/progress", {
        headers: { Authorization: `Bearer ${TOKEN_A}` },
      })
    );
    assert.equal(bearerGetA.status, 200);
    const bearerRowsA = (await bearerGetA.json()) as StoredProgress[];
    assert.equal(bearerRowsA.length, 2);
    assert.ok(bearerRowsA.every((r) => r.student_id === "student-a"));
    assert.equal(
      observedPostgrestAuthHeaders[0]?.authorization,
      `Bearer ${TOKEN_A}`
    );

    // 5. Bearer-only POST (no cookies!) attaches Bearer JWT to PostgREST and inserts Student A's row
    const bearerPostA = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${TOKEN_A}`,
        },
        body: JSON.stringify({
          student_id: "student-b", // spoof attempt must be stripped & replaced with user.id
          lesson_title: "Bearer Lesson",
          score: 5,
          total_questions: 5,
          xp: 50,
          coins: 25,
        }),
      })
    );
    assert.equal(bearerPostA.status, 201);
    assert.ok(
      observedPostgrestAuthHeaders.every(
        (h) => h.authorization === `Bearer ${TOKEN_A}`
      )
    );
    assert.equal(dbRows[dbRows.length - 1]?.student_id, "student-a");
    assert.equal(dbRows[dbRows.length - 1]?.lesson_title, "Bearer Lesson");

    // 5b. Repeat completion on same topic must NOT award duplicate XP or add duplicate row
    const bearerRepeatA = await progressRoute.POST(
      new Request("http://localhost/api/progress", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${TOKEN_A}`,
        },
        body: JSON.stringify({
          lesson_title: "bearer lesson",
          score: 5,
          total_questions: 5,
          xp: 50,
          coins: 25,
        }),
      })
    );
    assert.equal(bearerRepeatA.status, 200);
    const repeatJson = (await bearerRepeatA.json()) as {
      duplicatePrevented: boolean;
      xpAwarded: number;
      coinsAwarded: number;
    };
    assert.equal(repeatJson.duplicatePrevented, true);
    assert.equal(repeatJson.xpAwarded, 0);
    assert.equal(repeatJson.coinsAwarded, 0);

    // 6. Cross-user isolation: Student B's Bearer token sees ONLY Student B's rows
    const bearerGetB = await progressRoute.GET(
      new Request("http://localhost/api/progress", {
        headers: { Authorization: `Bearer ${TOKEN_B}` },
      })
    );
    assert.equal(bearerGetB.status, 200);
    const bearerRowsB = (await bearerGetB.json()) as StoredProgress[];
    assert.equal(bearerRowsB.length, 1);
    assert.equal(bearerRowsB[0]?.student_id, "student-b");
    assert.equal(bearerRowsB[0]?.lesson_title, "Fractions");
    assert.equal(
      observedPostgrestAuthHeaders.at(-1)?.authorization,
      `Bearer ${TOKEN_B}`
    );

    console.log(
      "PASS: /api/progress SSR cookie and Bearer-only auth attach user JWT to PostgREST and enforce isolation"
    );
  } finally {
    moduleAny._load = originalLoad;
    globalThis.fetch = originalFetch;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
