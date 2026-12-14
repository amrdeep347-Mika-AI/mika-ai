import { NextResponse } from "next/server";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __mikaRateLimitStore?: Map<string, number[]>;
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
  };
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
      },
    }
  );
}

export function clearRateLimitStoreForTests() {
  store.clear();
}
