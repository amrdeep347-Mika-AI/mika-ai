import { NextRequest, NextResponse } from "next/server";
import { processSandboxBillingWebhook } from "@/lib/billing/webhook";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/security/rateLimit";
import { getClientIp } from "@/lib/security/request";

const MAX_WEBHOOK_BYTES = 64 * 1024;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`billing:webhook:${ip}`, {
    limit: 60,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate);
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "Webhook payload too large." },
      { status: 413 }
    );
  }

  const signature =
    request.headers.get("x-mika-signature") ??
    request.headers.get("x-razorpay-signature") ??
    request.headers.get("stripe-signature");

  const result = await processSandboxBillingWebhook({
    rawBody,
    signatureHeader: signature,
    secret: process.env.BILLING_WEBHOOK_SECRET,
  });

  return NextResponse.json(result.body, { status: result.status });
}
