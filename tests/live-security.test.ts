import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";

const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForServer(timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/login`, { redirect: "manual" });
      if (res.status === 200) return;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Timed out waiting for Next.js server on port " + PORT);
}

async function runLiveChecks() {
  // 1. Proxy protects /dashboard and /onboarding
  const dashRes = await fetch(`${BASE_URL}/dashboard`, { redirect: "manual" });
  assert.equal(dashRes.status, 307);
  const dashLocation = dashRes.headers.get("location") ?? "";
  assert.ok(
    dashLocation.includes("/login") && dashLocation.includes("redirect=%2Fdashboard"),
    `Expected redirect to /login?redirect=%2Fdashboard, got ${dashLocation}`
  );
  assert.equal(dashRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(dashRes.headers.get("x-frame-options"), "DENY");

  const onboardRes = await fetch(`${BASE_URL}/onboarding`, { redirect: "manual" });
  assert.equal(onboardRes.status, 307);
  const onboardLocation = onboardRes.headers.get("location") ?? "";
  assert.ok(onboardLocation.includes("/login"));

  // 2. Public pages remain accessible
  const homeRes = await fetch(`${BASE_URL}/`, { redirect: "manual" });
  assert.equal(homeRes.status, 200);
  const tryMikaRes = await fetch(`${BASE_URL}/try-mika`, { redirect: "manual" });
  assert.equal(tryMikaRes.status, 200);

  // 3. Unauthenticated API calls are rejected with 401
  const progGet = await fetch(`${BASE_URL}/api/progress`);
  assert.equal(progGet.status, 401);

  const progPost = await fetch(`${BASE_URL}/api/progress`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lesson_title: "Test",
      score: 1,
      total_questions: 1,
      xp: 10,
      coins: 5,
    }),
  });
  assert.equal(progPost.status, 401);

  const lessonPost = await fetch(`${BASE_URL}/api/lesson`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      classNumber: 6,
      subject: "Mathematics",
      chapter: "Patterns",
      topic: "Sequences",
    }),
  });
  assert.equal(lessonPost.status, 401);

  const chatPost = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: "Hello",
      className: "Class 6",
      subject: "Math",
      chapter: "Ch1",
      topic: "T1",
    }),
  });
  assert.equal(chatPost.status, 401);

  const classChatPost = await fetch(`${BASE_URL}/api/classroom-chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      className: "Class 6",
      subject: "Math",
      chapter: "Ch1",
      topic: "T1",
      studentQuestion: "Hello",
    }),
  });
  assert.equal(classChatPost.status, 401);

  // 4. Oversized payload returns 413
  const bigRes = await fetch(`${BASE_URL}/api/lesson`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ padding: "a".repeat(20_000) }),
  });
  assert.equal(bigRes.status, 413);

  // 5. Server-signed demo cookie enforces 3-topic max
  let cookieHeader = "";
  for (let i = 1; i <= 3; i += 1) {
    const demoRes = await fetch(`${BASE_URL}/api/demo/session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      body: JSON.stringify({ topicKey: `math:ch1:topic-${i}` }),
    });
    assert.equal(demoRes.status, 200);
    const setCookie = demoRes.headers.get("set-cookie");
    if (!setCookie) {
      throw new Error("Expected set-cookie header from /api/demo/session");
    }
    assert.ok(setCookie.includes("mika_demo_session="));
    assert.ok(setCookie.toLowerCase().includes("httponly"));
    cookieHeader = setCookie.split(";")[0] ?? "";
  }

  const demoFourth = await fetch(`${BASE_URL}/api/demo/session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({ topicKey: "math:ch1:topic-4" }),
  });
  assert.equal(demoFourth.status, 403);

  // 6. Authorized Classes 1-12 demo works, while unauthorized topicKey or invalid class is rejected
  const allowedClass5Demo = await fetch(`${BASE_URL}/api/lesson`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      classNumber: 5,
      subject: "Mathematics",
      chapter: "Ch1",
      topic: "Topic 1",
      demo: true,
      topicKey: "math:ch1:topic-1",
    }),
  });
  assert.equal(allowedClass5Demo.status, 200);

  const unauthorizedTopicDemo = await fetch(`${BASE_URL}/api/lesson`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      classNumber: 5,
      subject: "Mathematics",
      chapter: "Ch1",
      topic: "Topic 4",
      demo: true,
      topicKey: "math:ch1:topic-4",
    }),
  });
  assert.equal(unauthorizedTopicDemo.status, 401);

  const invalidClassDemo = await fetch(`${BASE_URL}/api/lesson`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      classNumber: 13,
      subject: "Mathematics",
      chapter: "Ch1",
      topic: "Topic 1",
      demo: true,
      topicKey: "math:ch1:topic-1",
    }),
  });
  assert.equal(invalidClassDemo.status, 400);

  console.log("ALL LIVE HTTP SECURITY CHECKS PASSED");
}

async function main() {
  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    stdio: "pipe",
    env: {
      ...process.env,
      // Provide dedicated ephemeral test secrets to the isolated `next start`
      // process (AUDIT-01 forbids production fallback to SUPABASE_SERVICE_ROLE_KEY).
      DEMO_SESSION_SECRET:
        process.env.DEMO_SESSION_SECRET ||
        "live-security-ephemeral-demo-secret-32ch!",
      DIAGNOSTIC_EVIDENCE_SECRET:
        process.env.DIAGNOSTIC_EVIDENCE_SECRET ||
        "live-security-ephemeral-evid-secret-32ch!",
    },
  });

  try {
    await waitForServer();
    await runLiveChecks();
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
