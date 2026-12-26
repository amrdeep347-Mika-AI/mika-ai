/**
 * Wave 5 Complete Remediation — Gate E Verification Suite (AUDIT-09 & AUDIT-10)
 *
 * Verifies:
 *  1. AUDIT-09: `parseJson` and `provider.ts` NEVER log raw Gemini output,
 *     student prompts, quiz answers, PII, JWTs, HMAC signatures, or API keys.
 *  2. AUDIT-10: Distributed rate limiting enforces shared limits across
 *     independent serverless instances, enforces shared Gemini provider budgets
 *     for authenticated users and demo IPs, and degrades gracefully to in-memory
 *     fallback during limiter outage without causing 500 errors.
 *  3. AUDIT-10 SQL + Rollback: Live isolated PostgreSQL 17 verification of
 *     `20261226_wave5_distributed_rate_limiting.sql` + `.rollback.sql`, proving
 *     atomic shared window enforcement under `service_role` and strict denial
 *     for `anon` and `authenticated`.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { parseJson } from "../src/lib/ai/utils/parseJson";
import { generateStructuredGeminiJson } from "../src/lib/ai/provider";
import { sanitizeErrorMessageForLog } from "../src/lib/security/logSanitizer";
import {
  checkDistributedRateLimit,
  checkGeminiProviderBudget,
  clearRateLimitStoreForTests,
  rateLimitExceededResponse,
  type DistributedRateLimitStore,
} from "../src/lib/security/rateLimit";

function runPsql(port: number, args: string[]) {
  return spawnSync("psql", ["-h", "127.0.0.1", "-p", String(port), "-U", "postgres", ...args], {
    stdio: "pipe",
    encoding: "utf8",
    timeout: 30_000,
  });
}

function createSharedDistributedStore(): DistributedRateLimitStore {
  const buckets = new Map<string, { windowStartMs: number; count: number }>();
  return {
    async check(bucketKey: string, limit: number, windowSeconds: number) {
      const now = Date.now();
      const windowMs = windowSeconds * 1000;
      const prev = buckets.get(bucketKey);
      if (!prev || now - prev.windowStartMs >= windowMs) {
        buckets.set(bucketKey, { windowStartMs: now, count: 1 });
        return {
          allowed: 1 <= limit,
          remaining: Math.max(0, limit - 1),
          resetAtMs: now + windowMs,
        };
      }
      prev.count += 1;
      return {
        allowed: prev.count <= limit,
        remaining: Math.max(0, limit - prev.count),
        resetAtMs: prev.windowStartMs + windowMs,
      };
    },
  };
}

async function runLoggingPrivacyTests() {
  // 1A. Static guard: parseJson.ts must NEVER log raw `text`
  const parseJsonSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/ai/utils/parseJson.ts"),
    "utf8"
  );
  assert.equal(
    /console\.(?:error|warn|log)\(\s*text\s*\)/.test(parseJsonSrc),
    false,
    "AUDIT-09: parseJson.ts MUST NOT execute console.error(text)"
  );

  // 1B. Captured runtime console output on malformed Gemini JSON containing secrets/PII/answers
  const captured: string[] = [];
  const origError = console.error;
  const origWarn = console.warn;
  console.error = (...args: unknown[]) => {
    captured.push(args.map((a) => String(a)).join(" "));
  };
  console.warn = (...args: unknown[]) => {
    captured.push(args.map((a) => String(a)).join(" "));
  };

  try {
    const toxicPayload =
      '{"answer":"SECRET_QUIZ_ANSWER_42","student":"aarav.private@example.com","phone":"+91 98765 43210","key":"AIzaSySuperSecretFakeKey1234567890abc"';
    let threw = false;
    try {
      parseJson(toxicPayload);
    } catch (e) {
      threw = true;
      assert.equal(
        e instanceof Error ? e.message : "",
        "Invalid JSON returned by Gemini."
      );
    }
    assert.equal(threw, true);

    const joinedParseLogs = captured.join("\n");
    assert.ok(
      joinedParseLogs.includes("GEMINI_JSON_PARSE_FAILED"),
      "Parse failure must emit structured diagnostic code"
    );
    assert.equal(joinedParseLogs.includes("SECRET_QUIZ_ANSWER_42"), false);
    assert.equal(joinedParseLogs.includes("aarav.private@example.com"), false);
    assert.equal(joinedParseLogs.includes("98765 43210"), false);
    assert.equal(joinedParseLogs.includes("AIzaSySuperSecretFakeKey"), false);

    // 1C. Provider error logging sanitizes secrets/PII/JSON
    captured.length = 0;
    let providerFailed = false;
    try {
      await generateStructuredGeminiJson({
        taskName: "gate_e_privacy_check",
        prompt: "test",
        schema: z.object({ ok: z.boolean() }),
        retries: 0,
        timeoutMs: 3_000,
        totalBudgetMs: 4_000,
        client: {
          models: {
            generateContent: async () => {
              throw new Error(
                'API_KEY_INVALID for AIzaSyLeakedTestKey9876543210xyz Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123def456 {"secretQuiz":"HIDDEN_ANS"}'
              );
            },
          },
        },
      });
    } catch {
      providerFailed = true;
    }
    assert.equal(providerFailed, true);
    const providerLogs = captured.join("\n");
    assert.equal(providerLogs.includes("AIzaSyLeakedTestKey"), false);
    assert.equal(providerLogs.includes("eyJhbGciOiJIUzI1NiJ9"), false);
    assert.equal(providerLogs.includes("HIDDEN_ANS"), false);
  } finally {
    console.error = origError;
    console.warn = origWarn;
  }

  // 1D. Direct sanitizer checks
  const cleaned = sanitizeErrorMessageForLog(
    new Error(
      'Failed for user@school.edu +91 98765-43210 sig=v1:abcdefghijklmnopqrstuvwxyz0123456789 {"raw":"secret"}'
    )
  );
  assert.equal(cleaned.includes("user@school.edu"), false);
  assert.equal(cleaned.includes("98765"), false);
  assert.equal(cleaned.includes("abcdefghijklmnopqrstuvwxyz"), false);
  assert.equal(cleaned.includes("secret"), false);
}

async function runDistributedRateLimitTests() {
  clearRateLimitStoreForTests();
  const sharedBackend = createSharedDistributedStore();

  // Simulate Instance A (cold RAM) + Instance B (cold RAM) sharing ONE distributed backend
  const r1 = await checkDistributedRateLimit(
    "chat:demo:203.0.113.10",
    { limit: 3, windowMs: 60_000 },
    sharedBackend
  );
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 2);
  assert.equal(r1.backend, "distributed_custom");

  // Wipe process-local RAM to simulate a completely separate serverless lambda instance!
  clearRateLimitStoreForTests();
  const r2 = await checkDistributedRateLimit(
    "chat:demo:203.0.113.10",
    { limit: 3, windowMs: 60_000 },
    sharedBackend
  );
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 1);

  clearRateLimitStoreForTests();
  const r3 = await checkDistributedRateLimit(
    "chat:demo:203.0.113.10",
    { limit: 3, windowMs: 60_000 },
    sharedBackend
  );
  assert.equal(r3.allowed, true);
  assert.equal(r3.remaining, 0);

  // 4th request from yet another cold instance MUST be denied across instances!
  clearRateLimitStoreForTests();
  const r4 = await checkDistributedRateLimit(
    "chat:demo:203.0.113.10",
    { limit: 3, windowMs: 60_000 },
    sharedBackend
  );
  assert.equal(r4.allowed, false, "4th request across cold serverless instances MUST be blocked");
  assert.equal(r4.remaining, 0);
  const res429 = rateLimitExceededResponse(r4);
  assert.equal(res429.status, 429);
  assert.equal(res429.headers.get("X-RateLimit-Backend"), "distributed_custom");

  // Shared Gemini Provider Budget: demo IP capped at 15/hr across instances
  for (let i = 0; i < 15; i++) {
    const ok = await checkGeminiProviderBudget({
      ip: "198.51.100.5",
      overrideStore: sharedBackend,
    });
    assert.equal(ok.allowed, true, `Demo budget call ${i + 1}/15 should pass`);
  }
  const overDemo = await checkGeminiProviderBudget({
    ip: "198.51.100.5",
    overrideStore: sharedBackend,
  });
  assert.equal(overDemo.allowed, false, "16th demo Gemini call must be blocked by provider budget");

  // Authenticated user has separate higher budget (60/hr)
  const authBudget = await checkGeminiProviderBudget({
    userId: "student-budget-1",
    overrideStore: sharedBackend,
  });
  assert.equal(authBudget.allowed, true);
  assert.equal(authBudget.limit, 60);

  // Graceful fallback when distributed store throws (must NOT crash student requests with 500)
  clearRateLimitStoreForTests();
  const failingStore: DistributedRateLimitStore = {
    async check() {
      throw new Error("Simulated Postgres connection timeout");
    },
  };
  const origWarn = console.warn;
  console.warn = () => {};
  try {
    const fb1 = await checkDistributedRateLimit(
      "fallback:test:1",
      { limit: 2, windowMs: 60_000 },
      failingStore
    );
    assert.equal(fb1.allowed, true);
    assert.equal(fb1.backend, "memory_fallback");
    const fb2 = await checkDistributedRateLimit(
      "fallback:test:1",
      { limit: 2, windowMs: 60_000 },
      failingStore
    );
    assert.equal(fb2.allowed, true);
    const fb3 = await checkDistributedRateLimit(
      "fallback:test:1",
      { limit: 2, windowMs: 60_000 },
      failingStore
    );
    assert.equal(fb3.allowed, false, "Memory fallback must still enforce rate limit locally");
  } finally {
    console.warn = origWarn;
  }
}

async function runLivePostgresRateLimitMigrationTest() {
  const whichInitdb = spawnSync("initdb", ["--version"], { stdio: "pipe", encoding: "utf8" });
  if (whichInitdb.status !== 0) {
    throw new Error("Local PostgreSQL initdb is required for Gate E SQL verification.");
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mika-gate-e-pg-"));
  const pgData = path.join(tmpRoot, "data");
  const pgLog = path.join(tmpRoot, "pg.log");
  const tmpSql = path.join(tmpRoot, "run.sql");
  const port = 55489;
  let started = false;

  const migPath = path.join(
    process.cwd(),
    "supabase/migrations/20261226_wave5_distributed_rate_limiting.sql"
  );
  const rollbackPath = path.join(
    process.cwd(),
    "supabase/migrations/20261226_wave5_distributed_rate_limiting.rollback.sql"
  );

  const execSql = (sql: string) => {
    fs.writeFileSync(tmpSql, sql, "utf8");
    return runPsql(port, ["-v", "ON_ERROR_STOP=1", "-f", tmpSql]);
  };

  try {
    const init = spawnSync(
      "initdb",
      ["-D", pgData, "-U", "postgres", "--auth=trust", "--encoding=UTF8", "--no-locale"],
      { stdio: "pipe", encoding: "utf8", timeout: 45_000 }
    );
    assert.equal(init.status, 0, init.stderr);

    const start = spawnSync(
      "pg_ctl",
      ["-D", pgData, "-l", pgLog, "-o", `-h 127.0.0.1 -p ${port}`, "-w", "start"],
      { stdio: "pipe", encoding: "utf8", timeout: 30_000 }
    );
    assert.equal(start.status, 0, start.stderr);
    started = true;

    const bootstrap = execSql(`
      CREATE ROLE anon NOLOGIN;
      CREATE ROLE authenticated NOLOGIN;
      CREATE ROLE service_role NOLOGIN BYPASSRLS;
    `);
    assert.equal(bootstrap.status, 0, bootstrap.stderr);

    // Apply migration twice to confirm strict idempotency
    for (const f of [migPath, migPath]) {
      const r = runPsql(port, ["-v", "ON_ERROR_STOP=1", "-f", f]);
      assert.equal(r.status, 0, `Migration failed: ${r.stderr}`);
    }

    // Security check 1: anon CANNOT execute RPC or read/write api_rate_limits
    const anonRpc = execSql(`
      BEGIN;
      SET LOCAL ROLE anon;
      SELECT * FROM public.check_distributed_rate_limit('demo:ip:1', 5, 60);
      COMMIT;
    `);
    assert.notEqual(anonRpc.status, 0, "anon MUST be denied EXECUTE on check_distributed_rate_limit");

    // Security check 2: authenticated CANNOT execute RPC or tamper with api_rate_limits
    const authRpc = execSql(`
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT * FROM public.check_distributed_rate_limit('chat:user:1', 5, 60);
      COMMIT;
    `);
    assert.notEqual(
      authRpc.status,
      0,
      "authenticated MUST be denied EXECUTE on check_distributed_rate_limit"
    );

    const authTable = execSql(`
      BEGIN;
      SET LOCAL ROLE authenticated;
      DELETE FROM public.api_rate_limits;
      COMMIT;
    `);
    assert.notEqual(authTable.status, 0, "authenticated MUST have zero access to api_rate_limits");

    // Functional check: service_role atomically enforces limit=3 across 4 consecutive calls
    const srChecks = execSql(`
      SET ROLE service_role;
      SELECT allowed, remaining, current_count FROM public.check_distributed_rate_limit('chat:demo:203.0.113.7', 3, 60);
      SELECT allowed, remaining, current_count FROM public.check_distributed_rate_limit('chat:demo:203.0.113.7', 3, 60);
      SELECT allowed, remaining, current_count FROM public.check_distributed_rate_limit('chat:demo:203.0.113.7', 3, 60);
      SELECT allowed, remaining, current_count FROM public.check_distributed_rate_limit('chat:demo:203.0.113.7', 3, 60);
    `);
    assert.equal(srChecks.status, 0, srChecks.stderr);
    const out = srChecks.stdout;
    assert.ok(out.includes("t       |         2 |             1"), `Expected hit 1 allowed:\n${out}`);
    assert.ok(out.includes("t       |         1 |             2"), `Expected hit 2 allowed:\n${out}`);
    assert.ok(out.includes("t       |         0 |             3"), `Expected hit 3 allowed:\n${out}`);
    assert.ok(out.includes("f       |         0 |             4"), `Expected hit 4 denied:\n${out}`);

    // Rollback check: cleanly removes function & table
    const rb = runPsql(port, ["-v", "ON_ERROR_STOP=1", "-f", rollbackPath]);
    assert.equal(rb.status, 0, `Rollback failed: ${rb.stderr}`);
    const checkGone = execSql(`SELECT to_regclass('public.api_rate_limits') IS NULL AS gone;`);
    assert.equal(checkGone.status, 0, checkGone.stderr);
    assert.ok(checkGone.stdout.includes("t"), "Rollback must drop public.api_rate_limits cleanly");
  } finally {
    if (started) {
      spawnSync("pg_ctl", ["-D", pgData, "-m", "immediate", "stop"], {
        stdio: "pipe",
        timeout: 15_000,
      });
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

async function main() {
  await runLoggingPrivacyTests();
  await runDistributedRateLimitTests();
  await runLivePostgresRateLimitMigrationTest();
  console.log(
    "PASS: tests/wave5-remediation-gate-e-logging-ratelimit.test.ts (AUDIT-09 log privacy + AUDIT-10 multi-instance distributed rate limiting + live PG17 RPC/rollback)"
  );
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-remediation-gate-e-logging-ratelimit.test.ts", err);
  process.exit(1);
});
