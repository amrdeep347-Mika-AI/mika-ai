import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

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
  const migrationPath = path.resolve(
    process.cwd(),
    "supabase/migrations/20261222_wave4_learning_journey.sql"
  );
  const rollbackPath = path.resolve(
    process.cwd(),
    "supabase/migrations/20261222_wave4_learning_journey.rollback.sql"
  );

  assert.ok(fs.existsSync(migrationPath), "Wave 4 migration SQL file must exist");
  assert.ok(fs.existsSync(rollbackPath), "Wave 4 rollback SQL file must exist");

  const migrationSql = fs.readFileSync(migrationPath, "utf8");
  const rollbackSql = fs.readFileSync(rollbackPath, "utf8");

  // Static SQL safety assertions (run in every environment, including CI without PG)
  assert.ok(migrationSql.includes("ENABLE ROW LEVEL SECURITY"));
  assert.ok(migrationSql.includes("(select auth.uid()) = student_id"));
  assert.ok(
    migrationSql.includes(
      "REVOKE ALL ON public.student_learning_events, public.student_learning_goals"
    )
  );
  assert.ok(
    !migrationSql.toUpperCase().includes("GRANT TRUNCATE"),
    "Migration must never grant TRUNCATE"
  );
  assert.ok(rollbackSql.includes("DROP TABLE IF EXISTS public.student_learning_events"));
  assert.ok(rollbackSql.includes("DROP TABLE IF EXISTS public.student_learning_goals"));
  assert.ok(
    !rollbackSql.includes("DROP TABLE IF EXISTS public.student_progress"),
    "Rollback must NEVER drop existing student_progress table"
  );
  assert.ok(
    !rollbackSql.includes("DROP TABLE IF EXISTS public.student_profiles"),
    "Rollback must NEVER drop existing student_profiles table"
  );

  // Full live isolated PostgreSQL 17 execution when local PG binaries are installed
  if (!hasBinary("initdb") || !hasBinary("pg_ctl") || !hasBinary("psql")) {
    console.log(
      "PASS (static SQL checks; local PostgreSQL binaries not installed): tests/wave4-migration-rls.test.ts"
    );
    return;
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mika-w4-pg-"));
  const clusterDir = path.join(tmpRoot, "data");
  const logFile = path.join(tmpRoot, "pg.log");
  const tmpSqlFile = path.join(tmpRoot, "step.sql");
  const port = 54341;
  let started = false;

  try {
    const init = spawnSync(
      "initdb",
      ["-D", clusterDir, "-U", "postgres", "-A", "trust", "--encoding=UTF8", "--no-locale"],
      { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 30_000 }
    );
    assert.equal(init.status, 0, `initdb failed: ${init.stderr}`);

    // Use stdio: 'ignore' on pg_ctl so spawned postgres.exe never holds parent pipes open on Windows!
    const start = spawnSync(
      "pg_ctl",
      [
        "-D",
        clusterDir,
        "-l",
        logFile,
        "-w",
        "-t",
        "15",
        "-o",
        `-p ${port} -c listen_addresses=127.0.0.1`,
        "start",
      ],
      { stdio: "ignore", timeout: 25_000 }
    );
    if (start.status !== 0) {
      const logTail = fs.existsSync(logFile) ? fs.readFileSync(logFile, "utf8") : "";
      throw new Error(`pg_ctl start failed (${start.status}): ${logTail}`);
    }
    started = true;

    // 1. Seed Supabase-compatible roles, auth stub & pre-existing student rows
    runPsqlText(
      port,
      tmpSqlFile,
      `
      CREATE ROLE anon NOLOGIN;
      CREATE ROLE authenticated NOLOGIN;
      CREATE ROLE service_role NOLOGIN BYPASSRLS;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

      INSERT INTO auth.users (id) VALUES
        ('11111111-1111-1111-1111-111111111111'),
        ('22222222-2222-2222-2222-222222222222');

      CREATE TABLE public.student_profiles (
        id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
        first_name text NOT NULL DEFAULT '',
        last_name text NOT NULL DEFAULT '',
        board text NOT NULL DEFAULT 'CBSE',
        class_number integer NOT NULL DEFAULT 6
      );
      INSERT INTO public.student_profiles (id, first_name, class_number)
      VALUES ('11111111-1111-1111-1111-111111111111', 'Aarav', 10);

      CREATE TABLE public.student_progress (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
        lesson_title text NOT NULL,
        score integer NOT NULL DEFAULT 0,
        total_questions integer NOT NULL DEFAULT 0
      );
      INSERT INTO public.student_progress (student_id, lesson_title, score, total_questions)
      VALUES ('11111111-1111-1111-1111-111111111111', 'Ohm''s Law', 8, 10);
      `
    );

    // 2. Apply migration (1st time) & re-apply (idempotency check)
    runPsqlFile(port, migrationPath);
    runPsqlFile(port, migrationPath);

    // 3. Verify pre-existing profile preserved with safe defaults
    const profileOut = runPsqlText(
      port,
      tmpSqlFile,
      `SELECT first_name || ',' || timezone || ',' || daily_revision_cap FROM public.student_profiles;`
    );
    assert.equal(profileOut, "Aarav,Asia/Kolkata,4");

    // 4. Verify RLS cross-student isolation under `authenticated` role
    runPsqlText(
      port,
      tmpSqlFile,
      `
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
      INSERT INTO public.student_learning_events (
        student_id, client_event_id, concept_key, class_number,
        subject_slug, chapter_slug, topic_slug, event_type,
        score, total_questions, accuracy_pct
      ) VALUES (
        '11111111-1111-1111-1111-111111111111', 'sync-evt-1',
        '10:science:electricity:ohms-law', 10,
        'science', 'electricity', 'ohms-law', 'quiz_attempt',
        8, 10, 80
      );
      INSERT INTO public.student_learning_goals (
        student_id, goal_type, title, target_value
      ) VALUES (
        '11111111-1111-1111-1111-111111111111', 'daily_topics',
        'Complete 2 verified topics daily', 2
      );
      COMMIT;
      `
    );

    const userBSee = runPsqlText(
      port,
      tmpSqlFile,
      `
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
      SELECT (SELECT count(*) FROM public.student_learning_events) + (SELECT count(*) FROM public.student_learning_goals);
      COMMIT;
      `
    )
      .split(/\r?\n/)
      .pop();
    assert.equal(userBSee, "0", "User B must see 0 of User A's events & goals");

    // Verify cross-student INSERT spoofing is blocked by RLS WITH CHECK
    let spoofRejected = false;
    try {
      runPsqlText(
        port,
        tmpSqlFile,
        `
        BEGIN;
        SET LOCAL ROLE authenticated;
        SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
        INSERT INTO public.student_learning_goals (student_id, goal_type, title, target_value)
        VALUES ('11111111-1111-1111-1111-111111111111', 'daily_topics', 'Spoof', 1);
        COMMIT;
        `
      );
    } catch {
      spoofRejected = true;
    }
    assert.equal(spoofRejected, true, "RLS WITH CHECK must block cross-student INSERT");

    // 5. Verify Phase 2B least-privilege grants
    const privOut = runPsqlText(
      port,
      tmpSqlFile,
      `
      SELECT
        has_table_privilege('anon', 'public.student_learning_events', 'SELECT') || ',' ||
        has_table_privilege('anon', 'public.student_learning_goals', 'SELECT') || ',' ||
        has_table_privilege('authenticated', 'public.student_learning_events', 'TRUNCATE') || ',' ||
        has_table_privilege('authenticated', 'public.student_learning_goals', 'TRUNCATE') || ',' ||
        has_table_privilege('authenticated', 'public.student_learning_events', 'UPDATE') || ',' ||
        has_table_privilege('authenticated', 'public.student_learning_goals', 'UPDATE');
      `
    );
    assert.equal(
      privOut,
      "false,false,false,false,false,true",
      "Least-privilege grants must hold (anon=none, TRUNCATE=false, events UPDATE=false, goals UPDATE=true)"
    );

    // 6. Rollback & verify pre-existing tables/rows preserved
    runPsqlFile(port, rollbackPath);
    const postRb = runPsqlText(
      port,
      tmpSqlFile,
      `
      SELECT
        (to_regclass('public.student_learning_events') IS NULL)::text || ',' ||
        (to_regclass('public.student_learning_goals') IS NULL)::text || ',' ||
        (SELECT count(*) FROM public.student_profiles)::text || ',' ||
        (SELECT count(*) FROM public.student_progress)::text;
      `
    );
    assert.equal(postRb, "true,true,1,1", "Rollback must drop new tables while preserving existing rows");

    // 7. Re-apply cleanly after rollback (full round-trip)
    runPsqlFile(port, migrationPath);

    console.log("PASS (isolated PostgreSQL 17 + RLS + rollback verified): tests/wave4-migration-rls.test.ts");
  } finally {
    if (started) {
      spawnSync("pg_ctl", ["-D", clusterDir, "-m", "fast", "stop"], {
        stdio: "ignore",
        timeout: 15_000,
      });
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("FAIL: tests/wave4-migration-rls.test.ts", err);
  process.exit(1);
});
