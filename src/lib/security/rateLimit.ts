import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sanitizeErrorMessageForLog } from "./logSanitizer";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export type RateLimitBackend =
  | "memory"
  | "distributed_supabase"
  | "distributed_custom"
  | "memory_fallback";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  backend?: RateLimitBackend;
}

export interface DistributedRateLimitStore {
  check(
    bucketKey: string,
    limit: number,
    windowSeconds: number
  ): Promise<{
    allowed: boolean;
    remaining: number;
    resetAtMs: number;
  }>;
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __mikaRateLimitStore?: Map<string, number[]>;
  __mikaDistributedRateLimitStore?: DistributedRateLimitStore | null;
  __mikaRateLimitAdminClient?: ReturnType<typeof createClient> | null;
};

const store: Map<string, number[]> =
  globalForRateLimit.__mikaRateLimitStore ?? new Map<string, number[]>();

if (!globalForRateLimit.__mikaRateLimitStore) {
  globalForRateLimit.__mikaRateLimitStore = store;
}

function pruneStore(now: number, maxWindowMs: number) {
  if (store.size < 500) return;

  for (const [key, timestamps] of store.entries()) {
    const fresh = timestamps.filter((ts) => now - ts < maxWindowMs);
    if (fresh.length === 0) {
      store.delete(key);
    } else {
      store.set(key, fresh);
    }
  }
}

export function checkRateLimit(
  key: string,
  { limit, windowMs }: RateLimitOptions
): RateLimitResult {
  const now = Date.now();
  pruneStore(now, windowMs);

  const existing = store.get(key) ?? [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

    store.set(key, active);

    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
      backend: "memory",
    };
  }

  const updated = [...active, now];
  store.set(key, updated);

  const oldest = updated[0] ?? now;
  const resetAt = oldest + windowMs;

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - updated.length),
    resetAt,
    retryAfterSeconds: 0,
    backend: "memory",
  };
}

function getSupabaseRateLimitAdminClient(): ReturnType<typeof createClient> | null {
  if (typeof window !== "undefined") return null;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !serviceKey) return null;
  // Never attempt outbound network calls against unit-test placeholder URLs
  if (
    url.includes("example.supabase.co") ||
    url.includes("localhost") ||
    url.includes("127.0.0.1") ||
    serviceKey.startsWith("test-")
  ) {
    return null;
  }

  if (!globalForRateLimit.__mikaRateLimitAdminClient) {
    globalForRateLimit.__mikaRateLimitAdminClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return globalForRateLimit.__mikaRateLimitAdminClient;
}

/**
 * Allows tests to inject a shared cross-instance rate-limit store simulating
 * multiple independent Vercel serverless instances sharing one backend.
 */
export function setDistributedRateLimitStoreForTests(
  customStore: DistributedRateLimitStore | null
): void {
  globalForRateLimit.__mikaDistributedRateLimitStore = customStore;
}

/**
 * AUDIT-10 — Distributed serverless-safe rate limiter backed by Supabase
 * PostgreSQL atomic RPC `public.check_distributed_rate_limit` (zero extra paid
 * subscription), with graceful fallback to process-local memory when the
 * distributed backend is unavailable or pre-migration.
 */
export async function checkDistributedRateLimit(
  key: string,
  { limit, windowMs }: RateLimitOptions,
  overrideStore?: DistributedRateLimitStore | null
): Promise<RateLimitResult> {
  const safeKey = key.trim().slice(0, 240);
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const customStore =
    overrideStore !== undefined
      ? overrideStore
      : globalForRateLimit.__mikaDistributedRateLimitStore ?? null;

  if (customStore) {
    try {
      const res = await customStore.check(safeKey, limit, windowSeconds);
      const now = Date.now();
      const retryAfterSeconds = res.allowed
        ? 0
        : Math.max(1, Math.ceil((res.resetAtMs - now) / 1000));
      return {
        allowed: res.allowed,
        limit,
        remaining: Math.max(0, res.remaining),
        resetAt: res.resetAtMs,
        retryAfterSeconds,
        backend: "distributed_custom",
      };
    } catch (err) {
      console.warn(
        `[RateLimit] Distributed custom store unavailable, falling back to memory: ${sanitizeErrorMessageForLog(err)}`
      );
      const fb = checkRateLimit(safeKey, { limit, windowMs });
      return { ...fb, backend: "memory_fallback" };
    }
  }

  const adminClient = getSupabaseRateLimitAdminClient();
  if (adminClient) {
    try {
      const rpcClient = adminClient as unknown as {
        rpc: (
          fn: string,
          args: Record<string, unknown>
        ) => Promise<{
          data:
            | Array<{
                allowed?: boolean;
                remaining?: number;
                reset_at?: string;
              }>
            | {
                allowed?: boolean;
                remaining?: number;
                reset_at?: string;
              }
            | null;
          error: { code?: string; message?: string } | null;
        }>;
      };
      const { data, error } = await rpcClient.rpc(
        "check_distributed_rate_limit",
        {
          p_bucket_key: safeKey,
          p_limit: limit,
          p_window_seconds: windowSeconds,
        }
      );

      if (!error && data) {
        const row = Array.isArray(data) ? data[0] : data;
        if (row && typeof row.allowed === "boolean") {
          const now = Date.now();
          const resetAt =
            typeof row.reset_at === "string" && Number.isFinite(Date.parse(row.reset_at))
              ? Date.parse(row.reset_at)
              : now + windowMs;
          const retryAfterSeconds = row.allowed
            ? 0
            : Math.max(1, Math.ceil((resetAt - now) / 1000));
          return {
            allowed: row.allowed,
            limit,
            remaining: Math.max(0, Number(row.remaining ?? 0)),
            resetAt,
            retryAfterSeconds,
            backend: "distributed_supabase",
          };
        }
      }
      if (error) {
        console.warn(
          `[RateLimit] Distributed RPC fallback (code=${error.code ?? "unknown"}): ${sanitizeErrorMessageForLog(error.message ?? "rpc error")}`
        );
      }
    } catch (err) {
      console.warn(
        `[RateLimit] Distributed RPC unreachable, falling back to memory: ${sanitizeErrorMessageForLog(err)}`
      );
    }
  }

  const fb = checkRateLimit(safeKey, { limit, windowMs });
  return { ...fb, backend: "memory_fallback" };
}

/**
 * Shared Gemini provider call budget guard (AUDIT-10): prevents runaway
 * multi-instance Gemini spend for both authenticated users and demo IPs.
 */
export async function checkGeminiProviderBudget(params: {
  userId?: string | null;
  ip?: string | null;
  overrideStore?: DistributedRateLimitStore | null;
}): Promise<RateLimitResult> {
  if (params.userId) {
    return checkDistributedRateLimit(
      `gemini:budget:user:${params.userId}`,
      { limit: 60, windowMs: 60 * 60_000 },
      params.overrideStore
    );
  }
  const safeIp = (params.ip ?? "unknown").trim() || "unknown";
  return checkDistributedRateLimit(
    `gemini:budget:demo:${safeIp}`,
    { limit: 15, windowMs: 60 * 60_000 },
    params.overrideStore
  );
}

export function rateLimitExceededResponse(result: RateLimitResult) {
  return NextResponse.json(
    {
      error: "Too many requests. Please slow down and try again shortly.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
        ...(result.backend ? { "X-RateLimit-Backend": result.backend } : {}),
      },
    }
  );
}

export function clearRateLimitStoreForTests() {
  store.clear();
  globalForRateLimit.__mikaDistributedRateLimitStore = null;
}
