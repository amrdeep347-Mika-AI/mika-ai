/**
 * Privacy-safe error log sanitizer (`AUDIT-09`).
 *
 * Strips API keys, JWTs, HMAC signatures, emails, phone numbers, and raw JSON
 * payloads so student prompts, quiz answers, Gemini responses, and secrets can
 * never leak into server or Vercel runtime logs.
 */

const SECRET_PATTERNS: readonly RegExp[] = [
  /AIza[0-9A-Za-z_-]{20,}/g,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  /\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{12,}/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi,
  /\b[a-zA-Z0-9_-]{2,24}:[A-Za-z0-9_-]{32,}\b/g,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  /(?:\+?\d[\d\s\-()]{7,}\d)/g,
];

export function sanitizeErrorMessageForLog(
  error: unknown,
  maxLen = 140
): string {
  const raw =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === "string"
        ? error
        : "Unknown error";

  // Drop embedded JSON objects/arrays that could hold Gemini output or student input
  let cleaned = raw
    .replace(/\{[\s\S]*\}/g, "[redacted-json]")
    .replace(/\[[\s\S]{24,}\]/g, "[redacted-array]")
    .replace(/[\r\n\t]+/g, " ");

  for (const pattern of SECRET_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[redacted]");
  }

  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();
  if (!cleaned) return "Unknown error";
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}
