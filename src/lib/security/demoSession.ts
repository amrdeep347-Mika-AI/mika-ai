import crypto from "node:crypto";
import { cookies } from "next/headers";

const isBrowserRuntime =
  typeof window !== "undefined" &&
  !(typeof process !== "undefined" && typeof process.versions?.node === "string");

if (isBrowserRuntime) {
  throw new Error("demoSession must only be used on the server.");
}

export const DEMO_COOKIE_NAME = "mika_demo_session";
export const MAX_DEMO_TOPICS = 3;

const MIN_PRODUCTION_SECRET_LENGTH = 16;
const KEY_VERSION_RE = /^[a-zA-Z0-9_-]{1,24}$/;
const DEMO_DOMAIN = "mika-demo-cookie-v2";

export interface DemoSessionPayload {
  topics: string[];
  iat: number;
  exp: number;
}

interface DemoKeyEntry {
  kid: string;
  rawSecret: string;
  derivedKey: string;
  legacyDerivedKey: string;
  verifyOnly: boolean;
}

const globalForDemoKey = globalThis as typeof globalThis & {
  __mikaDemoSessionEphemeralKey?: string;
};

function sanitizeKeyVersion(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? "").trim();
  return KEY_VERSION_RE.test(cleaned) ? cleaned : fallback;
}

function deriveDemoKey(kid: string, rawSecret: string): string {
  return crypto
    .createHash("sha256")
    .update(`${DEMO_DOMAIN}:${kid}:${rawSecret}`, "utf8")
    .digest("hex");
}

function deriveLegacyDemoKey(rawSecret: string): string {
  return crypto
    .createHash("sha256")
    .update(`mika-demo-cookie:${rawSecret}`, "utf8")
    .digest("hex");
}

function parsePreviousDemoSecrets(): DemoKeyEntry[] {
  const entries: DemoKeyEntry[] = [];
  const rawList = (process.env.DEMO_SESSION_PREVIOUS_SECRETS ?? "").trim();
  if (rawList) {
    if (rawList.startsWith("{")) {
      try {
        const parsed = JSON.parse(rawList) as Record<string, unknown>;
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "string" && v.trim().length >= MIN_PRODUCTION_SECRET_LENGTH) {
            const kid = sanitizeKeyVersion(k, "prev");
            entries.push({
              kid,
              rawSecret: v.trim(),
              derivedKey: deriveDemoKey(kid, v.trim()),
              legacyDerivedKey: deriveLegacyDemoKey(v.trim()),
              verifyOnly: true,
            });
          }
        }
      } catch {
        // Ignore malformed JSON previous secrets safely (fail-closed for unknown keys)
      }
    } else {
      for (const pair of rawList.split(",")) {
        const trimmed = pair.trim();
        if (!trimmed) continue;
        const sepIdx = trimmed.indexOf(":");
        if (sepIdx <= 0) continue;
        const kid = sanitizeKeyVersion(trimmed.slice(0, sepIdx), "");
        const secret = trimmed.slice(sepIdx + 1).trim();
        if (kid && secret.length >= MIN_PRODUCTION_SECRET_LENGTH) {
          entries.push({
            kid,
            rawSecret: secret,
            derivedKey: deriveDemoKey(kid, secret),
            legacyDerivedKey: deriveLegacyDemoKey(secret),
            verifyOnly: true,
          });
        }
      }
    }
  }

  const singlePrev = (process.env.DEMO_SESSION_PREVIOUS_SECRET ?? "").trim();
  if (singlePrev.length >= MIN_PRODUCTION_SECRET_LENGTH) {
    const kid = sanitizeKeyVersion(process.env.DEMO_SESSION_PREVIOUS_KEY_VERSION, "v0");
    if (!entries.some((e) => e.kid === kid)) {
      entries.push({
        kid,
        rawSecret: singlePrev,
        derivedKey: deriveDemoKey(kid, singlePrev),
        legacyDerivedKey: deriveLegacyDemoKey(singlePrev),
        verifyOnly: true,
      });
    }
  }

  return entries;
}

/**
 * Resolves the dedicated demo-session keyring.
 *
 * Security Invariants (AUDIT-01):
 * - NEVER falls back to `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or
 *   `DIAGNOSTIC_EVIDENCE_SECRET`.
 * - In `NODE_ENV === "production"`, fails closed if `DEMO_SESSION_SECRET` is
 *   absent or shorter than 16 characters.
 * - Supports zero-downtime key rotation via `DEMO_SESSION_KEY_VERSION` +
 *   verify-only `DEMO_SESSION_PREVIOUS_SECRETS` / `DEMO_SESSION_PREVIOUS_SECRET`.
 */
function getDemoKeyring(): { active: DemoKeyEntry | null; all: DemoKeyEntry[] } {
  const isProd = process.env.NODE_ENV === "production";
  const rawActive = (process.env.DEMO_SESSION_SECRET ?? "").trim();
  const activeKid = sanitizeKeyVersion(process.env.DEMO_SESSION_KEY_VERSION, "v1");
  const previous = parsePreviousDemoSecrets();

  let active: DemoKeyEntry | null = null;

  if (rawActive.length >= MIN_PRODUCTION_SECRET_LENGTH) {
    active = {
      kid: activeKid,
      rawSecret: rawActive,
      derivedKey: deriveDemoKey(activeKid, rawActive),
      legacyDerivedKey: deriveLegacyDemoKey(rawActive),
      verifyOnly: false,
    };
  } else if (!isProd && rawActive.length === 0) {
    if (!globalForDemoKey.__mikaDemoSessionEphemeralKey) {
      globalForDemoKey.__mikaDemoSessionEphemeralKey = crypto
        .randomBytes(32)
        .toString("hex");
    }
    const eph = globalForDemoKey.__mikaDemoSessionEphemeralKey;
    active = {
      kid: activeKid,
      rawSecret: eph,
      derivedKey: deriveDemoKey(activeKid, eph),
      legacyDerivedKey: deriveLegacyDemoKey(eph),
      verifyOnly: false,
    };
  }

  const all: DemoKeyEntry[] = [];
  if (active) all.push(active);
  for (const prev of previous) {
    if (!active || prev.kid !== active.kid) {
      all.push(prev);
    }
  }

  return { active, all };
}

function timingSafeEqualsUtf8(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, "utf8");
  const b = Buffer.from(bStr, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signPayloadWithKey(entry: DemoKeyEntry, encodedPayload: string): string {
  const sig = crypto
    .createHmac("sha256", entry.derivedKey)
    .update(`${DEMO_DOMAIN}:${entry.kid}:${encodedPayload}`, "utf8")
    .digest("base64url");
  return `${entry.kid}:${sig}`;
}

export function encodeDemoSession(payload: DemoSessionPayload): string {
  const { active } = getDemoKeyring();
  if (!active) {
    throw new Error("Demo session signing secret is not configured.");
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayloadWithKey(active, encoded);
  return `${encoded}.${sig}`;
}

export function decodeDemoSession(token: string | undefined): DemoSessionPayload | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const { all } = getDemoKeyring();
  if (all.length === 0) return null;

  let signatureValid = false;
  const colonIdx = signature.indexOf(":");

  if (colonIdx > 0) {
    const kid = signature.slice(0, colonIdx);
    const mac = signature.slice(colonIdx + 1);
    if (kid && mac && KEY_VERSION_RE.test(kid)) {
      const keyEntry = all.find((k) => k.kid === kid);
      if (keyEntry) {
        const expected = crypto
          .createHmac("sha256", keyEntry.derivedKey)
          .update(`${DEMO_DOMAIN}:${keyEntry.kid}:${encoded}`, "utf8")
          .digest("base64url");
        signatureValid = timingSafeEqualsUtf8(mac, expected);
      }
    }
  } else {
    // Compatibility for pre-versioned demo cookies signed strictly with a configured
    // DEMO_SESSION_SECRET / DEMO_SESSION_PREVIOUS_SECRETS key (NEVER service-role key).
    for (const keyEntry of all) {
      const legacyExpected = crypto
        .createHmac("sha256", keyEntry.legacyDerivedKey)
        .update(encoded, "utf8")
        .digest("base64url");
      if (timingSafeEqualsUtf8(signature, legacyExpected)) {
        signatureValid = true;
        break;
      }
    }
  }

  if (!signatureValid) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<DemoSessionPayload>;

    if (
      !Array.isArray(parsed.topics) ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (Date.now() > parsed.exp) {
      return null;
    }

    return {
      topics: parsed.topics.filter((item): item is string => typeof item === "string"),
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function readDemoSessionFromCookies(): Promise<DemoSessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEMO_COOKIE_NAME)?.value;
  return decodeDemoSession(raw);
}
