import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Isolated PostgreSQL 17 RLS Verification for Local Defense-in-Depth Migration:
 *   - supabase/migrations/20261223_wave5_server_verified_evidence_rls.sql
 *   - supabase/migrations/20261223_wave5_server_verified_evidence_rls.rollback.sql
 *
 * Verifies:
 * 1. Static safety & idempotency of migration and rollback SQL.
 * 2. Live PostgreSQL 17 execution:
 *    - Authenticated user CAN insert/select own rows and delete own `client_telemetry` rows.
 *    - Authenticated user CANNOT DELETE own `evidenceOrigin = 'server_verified'` rows via RLS!
 *    - Cross-tenant RLS isolation remains strictly enforced (`studentB` cannot read/delete `studentA`).
 *    - Rollback cleanly restores original Wave 4 delete policy.
 */

function hasBinary(bin: string): boolean {
  const res = spawnSync(bin, ["--version"], { stdio: "pipe", encoding: "utf8" });
  return res.status === 0;
}

function runPsqlFile(port: number, filePath: string): string {
  const res = spawnSync(
    "psql",
    [
      "-h",
      "127.0.0.1",
      "-p",
      String(port),
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-w",
      "-q",
      "-v",
      "ON_ERROR_STOP=1",
      "-At",
      "-f",
      filePath,
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
      timeout: 15_000,
    }
  );
  if (res.status !== 0) {
    throw new Error(`psql failed (${res.status}): ${res.stderr || res.stdout}`);
  }
  return (res.stdout ?? "").trim();
}

function runPsqlText(port: number, tmpSqlFile: string, sql: string): string {
  fs.writeFileSync(tmpSqlFile, sql, "utf8");
  return runPsqlFile(port, tmpSqlFile);
}

async function main() {
  const wave4Path = path.resolve(
    process.cwd(),
    "supabase/migrations/20261222_wave4_learning_journey.sql"
  );
  const migrationPath = path.resolve(
    process.cwd(),
    "supabase/migrations/20261223_wave5_server_verified_evidence_rls.sql"
  );
  const rollbackPath = path.resolve(
    process.cwd(),
    "supabase/migrations/20261223_wave5_server_verified_evidence_rls.rollback.sql"
  );

  assert.ok(fs.existsSync(wave4Path));
  assert.ok(fs.existsSync(migrationPath));
  assert.ok(fs.existsSync(rollbackPath));

  const migSql = fs.readFileSync(migrationPath, "utf8");
  const rbSql = fs.readFileSync(rollbackPath, "utf8");
  assert.ok(migSql.includes("BEGIN;") && migSql.includes("COMMIT;"));
  assert.ok(migSql.includes("COALESCE(metadata->>'evidenceOrigin', '') <> 'server_verified'"));
  assert.ok(rbSql.includes("BEGIN;") && rbSql.includes("COMMIT;"));
  assert.ok(rbSql.includes("student_learning_events_delete_own"));

  if (!hasBinary("initdb") || !hasBinary("pg_ctl") || !hasBinary("psql")) {
    console.log(
      "SKIPPED live PostgreSQL execution (initdb/pg_ctl/psql not on PATH); static SQL checks passed."
    );
    return;
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mika-w506-pg-"));
  const pgData = path.join(tmpRoot, "pgdata");
  const pgLog = path.join(tmpRoot, "pg.log");
  const tmpSql = path.join(tmpRoot, "step.sql");
  const port = 55449;
  let started = false;

  try {
    const init = spawnSync(
      "initdb",
      ["-D", pgData, "-U", "postgres", "--auth=trust", "--encoding=UTF8", "--no-locale"],
      { stdio: "pipe", encoding: "utf8", timeout: 45_000 }
    );
    assert.equal(init.status, 0, `initdb failed: ${init.stderr || init.stdout}`);

    const start = spawnSync(
      "pg_ctl",
      ["-D", pgData, "-l", pgLog, "-o", `-h 127.0.0.1 -p ${port}`, "-w", "start"],
      { stdio: "pipe", encoding: "utf8", timeout: 30_000 }
    );
    assert.equal(start.status, 0, `pg_ctl start failed (${start.status}): ${start.stderr || start.stdout}`);
    started = true;

    // Minimal Supabase auth + Phase 2 stub
    runPsqlText(
      port,
      tmpSql,
      `
      CREATE EXTENSION IF NOT EXISTS pgcrypto;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE ROLE anon NOLOGIN;
      CREATE ROLE authenticated NOLOGIN;
      CREATE ROLE service_role NOLOGIN BYPASSRLS;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      CREATE TABLE public.student_profiles (id uuid PRIMARY KEY REFERENCES auth.users(id));
      CREATE TABLE public.student_progress (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES auth.users(id));
      INSERT INTO auth.users (id) VALUES
        ('11111111-1111-4111-8111-111111111111'),
        ('22222222-2222-4222-8222-222222222222');
      `
    );

    // Apply Wave 4 base migration + Wave 5 W5-06 RLS hardening (twice to verify idempotency)
    runPsqlFile(port, wave4Path);
    runPsqlFile(port, migrationPath);
    runPsqlFile(port, migrationPath);

    // Insert 1 client_telemetry row and 1 server_verified row as Student A inside an explicit transaction
    // so SET LOCAL ROLE authenticated stays active with real RLS enforcement!
    const rlsCheck = runPsqlText(
      port,
      tmpSql,
      `
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

      INSERT INTO public.student_learning_events
        (student_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, metadata)
      VALUES
        ('11111111-1111-4111-8111-111111111111', '10:science:electricity:ohm-s-law', 10, 'science', 'electricity', 'ohm-s-law', 'mistake_recorded', '{"evidenceOrigin":"client_telemetry"}'::jsonb),
        ('11111111-1111-4111-8111-111111111111', '10:science:electricity:ohm-s-law', 10, 'science', 'electricity', 'ohm-s-law', 'mistake_recorded', '{"evidenceOrigin":"server_verified"}'::jsonb);

      -- Authenticated Student A tries to DELETE all their rows via direct PostgREST JWT!
      DELETE FROM public.student_learning_events WHERE student_id = '11111111-1111-4111-8111-111111111111';

      SELECT
        count(*) FILTER (WHERE metadata->>'evidenceOrigin' = 'client_telemetry')::text || '|' ||
        count(*) FILTER (WHERE metadata->>'evidenceOrigin' = 'server_verified')::text
      FROM public.student_learning_events;
      COMMIT;
      `
    );
    const rlsLine = rlsCheck.split(/\r?\n/).filter(Boolean).pop();
    assert.equal(
      rlsLine,
      "0|1",
      `Authenticated DELETE must remove client_telemetry (0 left) while preserving server_verified (1 left); got ${rlsLine}`
    );

    // Cross-tenant check: Student B sees 0 rows under real RLS
    const crossTenant = runPsqlText(
      port,
      tmpSql,
      `
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
      SELECT count(*)::text FROM public.student_learning_events;
      COMMIT;
      `
    );
    assert.equal(crossTenant.split(/\r?\n/).filter(Boolean).pop(), "0");

    // Verify rollback cleanly restores original Wave 4 delete policy (Student A can now delete own row again)
    runPsqlFile(port, rollbackPath);
    const afterRollback = runPsqlText(
      port,
      tmpSql,
      `
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
      DELETE FROM public.student_learning_events WHERE student_id = '11111111-1111-4111-8111-111111111111';
      SELECT count(*)::text FROM public.student_learning_events;
      COMMIT;
      `
    );
    assert.equal(afterRollback.split(/\r?\n/).filter(Boolean).pop(), "0");

    console.log("PASS (isolated PostgreSQL 17 + W5-06 RLS + rollback verified): tests/wave5-w506-rls-migration.test.ts");
  } finally {
    if (started) {
      spawnSync("pg_ctl", ["-D", pgData, "-m", "fast", "-w", "stop"], {
        stdio: "ignore",
        timeout: 15_000,
      });
    }
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {
      // ignore transient Windows file lock on temp cleanup after pg_ctl stop
    }
  }
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-w506-rls-migration.test.ts", err);
  process.exit(1);
});
