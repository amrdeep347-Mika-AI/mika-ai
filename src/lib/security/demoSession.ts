import crypto from "node:crypto";
import { cookies } from "next/headers";

if (typeof window !== "undefined") {
  throw new Error("demoSession must only be used on the server.");
}

export const DEMO_COOKIE_NAME = "mika_demo_session";
export const MAX_DEMO_TOPICS = 3;

export interface DemoSessionPayload {
  topics: string[];
  iat: number;
  exp: number;
}

function getSigningSecret(): string {
  const baseSecret =
    process.env.DEMO_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.GEMINI_API_KEY;

  if (!baseSecret) {
    throw new Error("Missing server secret for demo session signing.");
  }

  return crypto
    .createHash("sha256")
    .update(`mika-demo-cookie:${baseSecret}`)
    .digest("hex");
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function encodeDemoSession(payload: DemoSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function decodeDemoSession(token: string | undefined): DemoSessionPayload | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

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
