import assert from "node:assert/strict";
import crypto from "node:crypto";
import Module from "node:module";
import {
  computeAchievements,
  computeLearningStreak,
  computeSubjectBreakdown,
  findExistingTopicCompletion,
  StudentProgressRecord,
} from "../src/lib/db/progress";
import { BILLING_ENABLED, getPlanConcept, getStudentEntitlements } from "../src/lib/billing/plans";
import { verifyHmacWebhookSignature } from "../src/lib/billing/webhook";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "service-role-test-key";
process.env.GEMINI_API_KEY ||= "gemini-test-key";

async function main() {
  // 1. Progress calculations (streaks, subject breakdown, achievements)
  const refDate = new Date("2026-12-13T12:00:00Z");
  const sampleRecords: StudentProgressRecord[] = [
    {
      id: "1",
      subject_id: "Mathematics",
      lesson_title: "Identifying Shapes",
      score: 3,
      total_questions: 3,
      xp: 55,
      coins: 20,
      completed_at: "2026-12-13T09:00:00Z",
    },
    {
      id: "2",
      subject_id: "Mathematics",
      lesson_title: "Inside and Outside",
      score: 2,
      total_questions: 3,
      xp: 40,
      coins: 15,
      completed_at: "2026-12-12T18:00:00Z",
    },
    {
      id: "3",
      subject_id: "Science",
      lesson_title: "Food Sources",
      score: 4,
      total_questions: 5,
      xp: 70,
      coins: 25,
      completed_at: "2026-12-11T10:00:00Z",
    },
  ];

  const streak = computeLearningStreak(sampleRecords, refDate);
  assert.equal(streak, 3, "Expected 3-day consecutive streak");
  assert.equal(computeLearningStreak([], refDate), 0);

  const breakdown = computeSubjectBreakdown(sampleRecords);
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].subject, "Mathematics");
  assert.equal(breakdown[0].lessonsCompleted, 2);
  assert.equal(breakdown[0].totalXp, 95);
  assert.equal(breakdown[1].subject, "Science");
  assert.equal(breakdown[1].averageAccuracy, 80);

  const badges = computeAchievements(sampleRecords, streak);
  assert.equal(badges.find((b) => b.id === "first-step")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "quiz-ace")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "streak-3")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "scholar-5")?.unlocked, true);

  // 1b. Duplicate XP/completion lookup check
  assert.ok(
    findExistingTopicCompletion(sampleRecords, {
      subject_id: "Mathematics",
      lesson_title: "  identifying shapes ",
    }),
    "Expected case/whitespace match for existing topic completion"
  );
  assert.equal(
    findExistingTopicCompletion(sampleRecords, {
      subject_id: "Mathematics",
      lesson_title: "New Topic",
    }),
    null
  );

  // 2. Billing architecture stays disabled until explicit approval & entitlements work
  assert.equal(BILLING_ENABLED, false);
  assert.equal(getPlanConcept("free").demoTopicLimit, 3);
  const ent = getStudentEntitlements("student_premium", "active");
  assert.equal(ent.effectiveTier, "free", "Must stay on free entitlements while BILLING_ENABLED=false");

  // 3. Constant-time webhook signature verification & disabled-by-default sandbox webhook
  const secret = "whsec_test_secret_123456";
  const body = JSON.stringify({
    provider: "stripe",
    eventId: "evt_sandbox_001",
    eventType: "checkout.session.completed",
    planTier: "student_premium",
    status: "active",
  });
  const sig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
  assert.equal(
    verifyHmacWebhookSignature({ rawBody: body, signatureHeader: `sha256=${sig}`, secret }).valid,
    true
  );
  assert.equal(
    verifyHmacWebhookSignature({ rawBody: body, signatureHeader: "sha256=deadbeef", secret }).valid,
    false
  );

  const { processSandboxBillingWebhook } = await import("../src/lib/billing/webhook");
  const disabledResult = await processSandboxBillingWebhook({
    rawBody: body,
    signatureHeader: `sha256=${sig}`,
    secret,
    billingEnabled: false,
  });
  assert.equal(disabledResult.status, 503);

  const sandboxValid = await processSandboxBillingWebhook({
    rawBody: body,
    signatureHeader: `sha256=${sig}`,
    secret,
    billingEnabled: true,
  });
  assert.equal(sandboxValid.status, 200);
  assert.equal((sandboxValid.body as { sandboxMode?: boolean }).sandboxMode, true);

  const sandboxBadSig = await processSandboxBillingWebhook({
    rawBody: body,
    signatureHeader: "sha256=deadbeef",
    secret,
    billingEnabled: true,
  });
  assert.equal(sandboxBadSig.status, 401);

  // 4. Route-level unauthenticated rejection for newly implemented routes
  const moduleAny = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const originalLoad = moduleAny._load;
  moduleAny._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({ user: null, supabase: null }),
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const { POST: quizPost } = await import("../app/api/quiz/route");
    const { POST: homeworkPost } = await import("../app/api/homework/route");
    const { POST: speechPost } = await import("../app/api/speech/route");
    const { GET: subGet } = await import("../app/api/billing/subscription/route");

    const unauthReq = () =>
      new Request("http://localhost/api/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

    const qRes = await quizPost(unauthReq() as never);
    assert.equal(qRes.status, 401);
    const hRes = await homeworkPost(unauthReq() as never);
    assert.equal(hRes.status, 401);
    const sRes = await speechPost(unauthReq() as never);
    assert.equal(sRes.status, 401);
    const subRes = await subGet(
      new Request("http://localhost/api/billing/subscription") as never
    );
    assert.equal(subRes.status, 401);
  } finally {
    moduleAny._load = originalLoad;
  }

  // 5. Gemini provider fallback advances past 503 capacity and 404 retired models
  const { generateStructuredGeminiJson } = await import("../src/lib/ai/provider");
  const { z } = await import("zod");
  const triedModels: string[] = [];
  const res = await generateStructuredGeminiJson({
    taskName: "test-fallback",
    prompt: "test",
    schema: z.object({ ok: z.boolean() }),
    client: {
      models: {
        generateContent: async ({ model }) => {
          triedModels.push(model);
          if (model === "gemini-2.5-flash") {
            throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
          }
          if (model === "gemini-3.5-flash") {
            throw new Error(
              '{"error":{"code":404,"status":"NOT_FOUND","message":"This model is no longer available"}}'
            );
          }
          return {
            text: JSON.stringify({ ok: true }),
            usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
          };
        },
      },
    },
  });
  assert.equal(res.ok, true);
  assert.deepEqual(triedModels, [
    "gemini-2.5-flash",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
  ]);

  const authAttempts: string[] = [];
  await assert.rejects(
    () =>
      generateStructuredGeminiJson({
        taskName: "test-fatal-auth",
        prompt: "test",
        schema: z.object({ ok: z.boolean() }),
        client: {
          models: {
            generateContent: async ({ model }) => {
              authAttempts.push(model);
              throw new Error("API_KEY_INVALID");
            },
          },
        },
      }),
    /API_KEY_INVALID/
  );
  assert.deepEqual(authAttempts, ["gemini-2.5-flash"]);

  console.log("ALL STARTUP QA UNIT CHECKS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
