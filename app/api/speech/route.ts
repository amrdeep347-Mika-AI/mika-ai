import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { readJsonBodyWithLimit } from "@/lib/security/request";

const MAX_SPEECH_BODY_BYTES = 8 * 1024;

const speechRequestSchema = z
  .object({
    text: z.string().trim().min(1).max(3000),
    language: z.enum(["English", "Hindi", "Hinglish"]).default("English"),
  })
  .strict();

export async function POST(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const rate = checkRateLimit(`speech:user:${user.id}`, {
    limit: 40,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate);
  }

  const bodyResult = await readJsonBodyWithLimit(request, MAX_SPEECH_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status }
    );
  }

  const parsed = speechRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid speech payload." },
      { status: 400 }
    );
  }

  const hasDevanagari = /[\u0900-\u097F]/.test(parsed.data.text);
  const bcp47Lang =
    parsed.data.language === "Hindi" || hasDevanagari ? "hi-IN" : "en-IN";

  const chunks = parsed.data.text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return NextResponse.json({
    mode: "web-speech",
    lang: bcp47Lang,
    chunks,
  });
}
