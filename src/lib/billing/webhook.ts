import crypto from "node:crypto";
import { z } from "zod";
import { BILLING_ENABLED } from "./plans";

export interface WebhookVerificationResult {
  valid: boolean;
  reason?: string;
}

export const billingWebhookEventSchema = z.object({
  provider: z.enum(["stripe", "razorpay"]),
  eventId: z.string().trim().min(1).max(200),
  eventType: z.string().trim().min(1).max(120),
  userId: z.string().uuid().optional(),
  planTier: z.enum(["free", "student_premium", "family", "school"]).optional(),
  status: z.enum(["inactive", "trialing", "active", "past_due", "canceled"]).optional(),
});

/**
 * Verifies an HMAC-SHA256 webhook signature header in constant time.
 * Intended for payment gateway webhooks once billing is explicitly activated.
 */
export function verifyHmacWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null | undefined;
  secret: string | undefined;
}): WebhookVerificationResult {
  if (!params.secret) {
    return { valid: false, reason: "Webhook secret not configured." };
  }
  if (!params.signatureHeader) {
    return { valid: false, reason: "Missing signature header." };
  }

  const normalizedSig = params.signatureHeader.replace(/^sha256=/i, "").trim();
  const expected = crypto
    .createHmac("sha256", params.secret)
    .update(params.rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(normalizedSig, "hex");
  const b = Buffer.from(expected, "hex");

  if (a.length === 0 || a.length !== b.length) {
    return { valid: false, reason: "Signature length mismatch." };
  }

  const valid = crypto.timingSafeEqual(a, b);
  return valid ? { valid: true } : { valid: false, reason: "Invalid signature." };
}

export async function processSandboxBillingWebhook(params: {
  rawBody: string;
  signatureHeader: string | null;
  secret: string | undefined;
  billingEnabled?: boolean;
}) {
  const enabled = params.billingEnabled ?? BILLING_ENABLED;
  if (!enabled) {
    return {
      status: 503,
      body: {
        accepted: false,
        error: "Billing is currently disabled pending owner authorization.",
      },
    };
  }

  const sigCheck = verifyHmacWebhookSignature({
    rawBody: params.rawBody,
    signatureHeader: params.signatureHeader,
    secret: params.secret,
  });

  if (!sigCheck.valid) {
    return {
      status: 401,
      body: { accepted: false, error: sigCheck.reason || "Invalid signature." },
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(params.rawBody);
  } catch {
    return {
      status: 400,
      body: { accepted: false, error: "Malformed JSON webhook body." },
    };
  }

  const validated = billingWebhookEventSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      status: 400,
      body: { accepted: false, error: "Invalid webhook event payload." },
    };
  }

  return {
    status: 200,
    body: {
      accepted: true,
      sandboxMode: true,
      eventId: validated.data.eventId,
      eventType: validated.data.eventType,
    },
  };
}
