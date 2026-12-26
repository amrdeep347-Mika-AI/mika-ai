import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEMO_COOKIE_NAME,
  MAX_DEMO_TOPICS,
  encodeDemoSession,
  readDemoSessionFromCookies,
} from "@/lib/security/demoSession";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { sanitizeErrorMessageForLog } from "@/lib/security/logSanitizer";
import {
  getClientIp,
  readJsonBodyWithLimit,
} from "@/lib/security/request";

const MAX_BODY_BYTES = 4 * 1024;
const DEMO_TTL_MS = 24 * 60 * 60 * 1000;

const demoSessionRequestSchema = z
  .object({
    topicKey: z.string().trim().min(1).max(300),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkDistributedRateLimit(`demo:session:${ip}`, {
      limit: 15,
      windowMs: 15 * 60_000,
    });

    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const bodyResult = await readJsonBodyWithLimit(request, MAX_BODY_BYTES);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = demoSessionRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid demo topic request." },
        { status: 400 }
      );
    }

    const { topicKey } = parsed.data;
    const existing = await readDemoSessionFromCookies();
    const existingTopics = existing?.topics ?? [];

    if (
      existingTopics.length >= MAX_DEMO_TOPICS &&
      !existingTopics.includes(topicKey)
    ) {
      return NextResponse.json(
        {
          error:
            "Free demo limit reached. Please create a free account to continue.",
        },
        { status: 403 }
      );
    }

    const nextTopics = existingTopics.includes(topicKey)
      ? existingTopics
      : [...existingTopics, topicKey];

    const now = Date.now();
    const token = encodeDemoSession({
      topics: nextTopics,
      iat: existing?.iat ?? now,
      exp: now + DEMO_TTL_MS,
    });

    const response = NextResponse.json({
      ok: true,
      usedCount: nextTopics.length,
      remaining: Math.max(0, MAX_DEMO_TOPICS - nextTopics.length),
    });

    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttps =
      forwardedProto?.split(",")[0]?.trim() === "https" ||
      new URL(request.url).protocol === "https:";

    response.cookies.set(DEMO_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: Math.floor(DEMO_TTL_MS / 1000),
    });

    return response;
  } catch (err) {
    console.error("Unexpected POST /api/demo/session error:", sanitizeErrorMessageForLog(err));
    return NextResponse.json(
      { error: "Unable to start demo session." },
      { status: 500 }
    );
  }
}
