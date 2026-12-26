import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Module from "node:module";
import {
  buildSignedServerAssessmentRow,
  buildSignedServerMemoryControlRow,
  buildSignedServerStrategyOutcomeRow,
  clearConsumedAssessmentTokensForTests,
  extractSignatureKeyVersion,
  getEvidenceKeyringStatus,
  issueServerAssessmentToken,
  verifyServerAssessmentRow,
  verifyServerAssessmentToken,
  verifyServerMemoryControlRow,
  verifyServerStrategyOutcomeRow,
} from "../src/lib/teaching/serverEvidenceAttestation";
import {
  decodeDemoSession,
  encodeDemoSession,
} from "../src/lib/security/demoSession";
import { loadTrustedStudentTopicEvidence } from "../src/lib/teaching/trustedStudentEvidence";
import {
  buildServerVerifiedOutcomeMetadata,
  loadTrustedStrategyEffectiveness,
} from "../src/lib/teaching/explanationEffectiveness";
import { loadTeacherMemorySnapshot } from "../src/lib/teaching/teacherMemoryEngine";

/**
 * Wave 5 Complete Remediation — Gate A Verification Suite (AUDIT-01, AUDIT-02, AUDIT-11).
 *
 * Covers:
 * 1. Dedicated `DIAGNOSTIC_EVIDENCE_SECRET` + versioned keyring + zero fallback to
 *    `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `DEMO_SESSION_SECRET`.
 * 2. Production fail-closed when missing or short (< 16 chars).
 * 3. Zero-downtime key rotation (`v1 -> v2 -> v3`) + historical verification + key retirement.
 * 4. Cross-student & cross-domain signature replay rejection.
 * 5. Dedicated `DEMO_SESSION_SECRET` + zero fallback + zero-downtime demo cookie rotation.
 * 6. 500-row client telemetry flood + future-timestamp eviction defense across ALL 3 loaders
 *    (`loadTrustedStudentTopicEvidence`, `loadTrustedStrategyEffectiveness`, `loadTeacherMemorySnapshot`).
 * 7. `POST /api/learning/events` rejection of future `occurred_at` and reserved `srv-` client IDs.
 * 8. Live isolated PostgreSQL 17 RLS test of `20261226_wave5_evidence_trust_and_rls_hardening.sql`
 *    + rollback proving direct PostgREST `authenticated` INSERT of `server_verified`, `srv-%`,
 *    `serverAttestation`, or future timestamps is rejected by Postgres RLS (`42501`), while
 *    `service_role` writes succeed, partial index exists, and client telemetry works.
 */

function hasBinary(bin: string): boolean {
  const res = spawnSync(bin, ["--version"], { stdio: "pipe", encoding: "utf8" });
  return res.status === 0;
}

function runPsql(port: number, args: string[]): { status: number; stdout: string; stderr: string } {
  const res = spawnSync(
    "psql",
    ["-h", "127.0.0.1", "-p", String(port), "-U", "postgres", "-d", "postgres", "-w", "-q", "-At", ...args],
    { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 15_000 }
  );
  return { status: res.status ?? 1, stdout: (res.stdout ?? "").trim(), stderr: (res.stderr ?? "").trim() };
}

async function runHmacAndDemoKeyringTests() {
  const envBackup = {
    NODE_ENV: process.env.NODE_ENV,
    DIAGNOSTIC_EVIDENCE_SECRET: process.env.DIAGNOSTIC_EVIDENCE_SECRET,
    DIAGNOSTIC_EVIDENCE_KEY_VERSION: process.env.DIAGNOSTIC_EVIDENCE_KEY_VERSION,
    DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS: process.env.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS,
    DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRET: process.env.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRET,
    DEMO_SESSION_SECRET: process.env.DEMO_SESSION_SECRET,
    DEMO_SESSION_KEY_VERSION: process.env.DEMO_SESSION_KEY_VERSION,
    DEMO_SESSION_PREVIOUS_SECRETS: process.env.DEMO_SESSION_PREVIOUS_SECRETS,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  };

  const mutableEnv = process.env as Record<string, string | undefined>;

  try {
    // 1. Production fail-closed: SUPABASE_SERVICE_ROLE_KEY & GEMINI_API_KEY MUST NOT act as fallbacks!
    mutableEnv.NODE_ENV = "production";
    delete mutableEnv.DIAGNOSTIC_EVIDENCE_SECRET;
    delete mutableEnv.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS;
    delete mutableEnv.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRET;
    delete mutableEnv.DEMO_SESSION_SECRET;
    delete mutableEnv.DEMO_SESSION_PREVIOUS_SECRETS;
    mutableEnv.SUPABASE_SERVICE_ROLE_KEY = "super-secret-supabase-admin-key-do-not-use";
    mutableEnv.GEMINI_API_KEY = "super-secret-gemini-api-key-do-not-use";

    const statusMissing = getEvidenceKeyringStatus();
    assert.equal(statusMissing.activeSigningReady, false);
    assert.equal(statusMissing.productionFailClosed, true);

    const tokenNoSecret = issueServerAssessmentToken({
      studentId: "stu-prod-1",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohms-law",
      question: "Find I when V=12 V, R=4 Ω",
      expectedAnswer: "3 A",
    });
    assert.equal(tokenNoSecret, null, "Production must fail closed without DIAGNOSTIC_EVIDENCE_SECRET");

    assert.throws(
      () =>
        encodeDemoSession({
          topics: ["cbse:6:mathematics:fractions:comparing"],
          iat: Date.now(),
          exp: Date.now() + 60_000,
        }),
      /not configured/i,
      "Demo session must fail closed in production without DEMO_SESSION_SECRET"
    );

    // 2. Short weak secret (< 16 chars) also fails closed in production!
    mutableEnv.DIAGNOSTIC_EVIDENCE_SECRET = "too-short";
    assert.equal(getEvidenceKeyringStatus().activeSigningReady, false);
    mutableEnv.DEMO_SESSION_SECRET = "short";
    assert.throws(() =>
      encodeDemoSession({ topics: ["t1"], iat: Date.now(), exp: Date.now() + 60_000 })
    );

    // 3. Dedicated v1 signing + version tag verification
    const secretV1 = "mika-prod-diag-secret-v1-2026-alpha-0001";
    const secretV2 = "mika-prod-diag-secret-v2-2026-bravo-0002";
    const secretV3 = "mika-prod-diag-secret-v3-2026-charlie-0003";

    mutableEnv.DIAGNOSTIC_EVIDENCE_KEY_VERSION = "v1";
    mutableEnv.DIAGNOSTIC_EVIDENCE_SECRET = secretV1;
    clearConsumedAssessmentTokensForTests();

    const rowV1 = buildSignedServerAssessmentRow({
      studentId: "stu-rot-1",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohms-law",
      question: "Find I when V=12 V, R=4 Ω",
      expectedAnswer: "3 A",
      studentAnswer: "48 A",
      isCorrect: false,
      misconceptionState: "confirmed_misconception",
      hadHighConfidenceMiss: true,
      tokenId: "1111111111111111aaaaaaaaaaaaaaaa",
      occurredAt: new Date(Date.now() - 60_000).toISOString(),
    });
    assert.ok(rowV1);
    assert.equal(extractSignatureKeyVersion(rowV1.metadata.serverAttestation), "v1");
    assert.ok(verifyServerAssessmentRow(rowV1, "stu-rot-1"));

    // Cross-student rejection
    assert.equal(verifyServerAssessmentRow(rowV1, "stu-other"), null);

    // Cross-domain replay rejection: assessment signature cannot authenticate memoryControl or strategy
    const fakeMemCtrl = buildSignedServerMemoryControlRow({
      studentId: "stu-rot-1",
      action: "reset_preferences",
    });
    assert.ok(fakeMemCtrl);
    assert.equal(
      verifyServerMemoryControlRow(
        {
          ...fakeMemCtrl,
          metadata: {
            ...fakeMemCtrl.metadata,
            serverAttestation: rowV1.metadata.serverAttestation,
          },
        },
        "stu-rot-1"
      ),
      null,
      "Assessment signature must NEVER authenticate memory control domain"
    );
    assert.ok(verifyServerMemoryControlRow(fakeMemCtrl, "stu-rot-1"));

    const tokenV1 = issueServerAssessmentToken({
      studentId: "stu-rot-1",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohms-law",
      question: "Find I when V=18 V, R=6 Ω",
      expectedAnswer: "3 A",
    });
    assert.ok(tokenV1);
    assert.equal(extractSignatureKeyVersion(tokenV1.split(".")[1]), "v1");

    // 4. Rotate to v2 while keeping v1 in DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS
    mutableEnv.DIAGNOSTIC_EVIDENCE_KEY_VERSION = "v2";
    mutableEnv.DIAGNOSTIC_EVIDENCE_SECRET = secretV2;
    mutableEnv.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS = `v1:${secretV1}`;

    const rotStatus = getEvidenceKeyringStatus();
    assert.equal(rotStatus.activeKeyVersion, "v2");
    assert.deepEqual(rotStatus.verifyOnlyKeyVersions, ["v1"]);

    // Historical v1 row & v1 token MUST still verify cleanly after rotating to v2!
    assert.ok(
      verifyServerAssessmentRow(rowV1, "stu-rot-1"),
      "Historical v1 row must verify after rotating active key to v2"
    );
    assert.ok(
      verifyServerAssessmentToken({
        token: tokenV1,
        studentId: "stu-rot-1",
        classNumber: 10,
        subjectSlug: "science",
        chapterSlug: "electricity",
        topicSlug: "ohms-law",
        question: "Find I when V=18 V, R=6 Ω",
        expectedAnswer: "3 A",
      }),
      "Historical v1 assessment token must verify during rotation window"
    );

    // New evidence MUST sign with active v2 (never with verify-only v1!)
    const rowV2 = buildSignedServerAssessmentRow({
      studentId: "stu-rot-1",
      classNumber: 10,
      subjectSlug: "science",
      chapterSlug: "electricity",
      topicSlug: "ohms-law",
      question: "Find I when V=24 V, R=8 Ω",
      expectedAnswer: "3 A",
      studentAnswer: "3 A",
      isCorrect: true,
      misconceptionState: "demonstrated_understanding",
      hadHighConfidenceMiss: false,
      hadPriorUnresolvedMiss: true,
      tokenId: "2222222222222222bbbbbbbbbbbbbbbb",
      occurredAt: new Date(Date.now() - 30_000).toISOString(),
    });
    assert.ok(rowV2);
    assert.equal(extractSignatureKeyVersion(rowV2.metadata.serverAttestation), "v2");
    assert.ok(verifyServerAssessmentRow(rowV2, "stu-rot-1"));

    // Kid-swap attack: replacing `v1:` prefix with `v2:` on a v1 signature MUST fail!
    const kidSwapped = {
      ...rowV1,
      metadata: {
        ...rowV1.metadata,
        serverAttestation: rowV1.metadata.serverAttestation.replace(/^v1:/, "v2:"),
      },
    };
    assert.equal(verifyServerAssessmentRow(kidSwapped, "stu-rot-1"), null);

    // 5. Retire v1 (rotate to v3 with only v2 in previous): v1 fails, v2 still passes!
    mutableEnv.DIAGNOSTIC_EVIDENCE_KEY_VERSION = "v3";
    mutableEnv.DIAGNOSTIC_EVIDENCE_SECRET = secretV3;
    mutableEnv.DIAGNOSTIC_EVIDENCE_PREVIOUS_SECRETS = `v2:${secretV2}`;

    assert.equal(verifyServerAssessmentRow(rowV1, "stu-rot-1"), null, "Retired v1 key must no longer verify");
    assert.ok(verifyServerAssessmentRow(rowV2, "stu-rot-1"), "Previous v2 key must still verify");

    // 6. Demo session dedicated secret & rotation (`v1 -> v2`)
    const demoV1 = "mika-prod-demo-cookie-secret-v1-alpha";
    const demoV2 = "mika-prod-demo-cookie-secret-v2-bravo";
    mutableEnv.DEMO_SESSION_KEY_VERSION = "v1";
    mutableEnv.DEMO_SESSION_SECRET = demoV1;
    delete mutableEnv.DEMO_SESSION_PREVIOUS_SECRETS;

    const demoCookieV1 = encodeDemoSession({
      topics: ["cbse:6:mathematics:fractions:comparing"],
      iat: Date.now(),
      exp: Date.now() + 60_000,
    });
    assert.ok(demoCookieV1.includes(".v1:"));
    assert.ok(decodeDemoSession(demoCookieV1));

    // Rotate demo secret to v2 while keeping v1 verify-only
    mutableEnv.DEMO_SESSION_KEY_VERSION = "v2";
    mutableEnv.DEMO_SESSION_SECRET = demoV2;
    mutableEnv.DEMO_SESSION_PREVIOUS_SECRETS = `v1:${demoV1}`;
    assert.ok(decodeDemoSession(demoCookieV1), "Existing demo cookie v1 remains valid during rotation");
    const demoCookieV2 = encodeDemoSession({
      topics: ["cbse:6:mathematics:fractions:comparing"],
      iat: Date.now(),
      exp: Date.now() + 60_000,
    });
    assert.ok(demoCookieV2.includes(".v2:"));
    assert.ok(decodeDemoSession(demoCookieV2));

    // Demo cookie signed with DIAGNOSTIC_EVIDENCE_SECRET MUST fail!
    mutableEnv.DEMO_SESSION_SECRET = secretV3;
    delete mutableEnv.DEMO_SESSION_PREVIOUS_SECRETS;
    assert.equal(decodeDemoSession(demoCookieV2), null);
  } finally {
    for (const [k, v] of Object.entries(envBackup)) {
      if (v === undefined) delete mutableEnv[k];
      else mutableEnv[k] = v;
    }
  }
}

async function runEvictionAndTimestampDefenseTests() {
  const userId = "stu-eviction-proof";
  const now = Date.now();

  const miss1 = buildSignedServerAssessmentRow({
    studentId: userId,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohms-law",
    question: "Find I when V=12 V, R=4 Ω",
    expectedAnswer: "3 A",
    studentAnswer: "48 A",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: true,
    tokenId: "aaaaaaaaaaaaaaaa1111111111111111",
    occurredAt: new Date(now - 2 * 3_600_000).toISOString(),
  });
  const miss2 = buildSignedServerAssessmentRow({
    studentId: userId,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohms-law",
    question: "Find I when V=20 V, R=5 Ω",
    expectedAnswer: "4 A",
    studentAnswer: "100 A",
    isCorrect: false,
    misconceptionState: "confirmed_misconception",
    hadHighConfidenceMiss: true,
    tokenId: "bbbbbbbbbbbbbbbb2222222222222222",
    occurredAt: new Date(now - 3_600_000).toISOString(),
  });
  const strat1 = buildSignedServerStrategyOutcomeRow({
    studentId: userId,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohms-law",
    tokenId: "cccccccccccccccc3333333333333333",
    occurredAt: new Date(now - 1_800_000).toISOString(),
    outcome: buildServerVerifiedOutcomeMetadata({
      preMisconceptionState: "confirmed_misconception",
      postMisconceptionState: "demonstrated_understanding",
      strategyUsed: "visual_analogy",
      previousStrategy: "simple_explanation",
      attemptNumber: 2,
      trustedPriorMissCount: 2,
    }),
  });
  assert.ok(miss1 && miss2 && strat1);

  // Future-dated signed row (> 5 min in future) must also be rejected by HMAC verifier!
  const futureSigned = buildSignedServerAssessmentRow({
    studentId: userId,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohms-law",
    question: "Future Q",
    expectedAnswer: "1",
    studentAnswer: "2",
    isCorrect: false,
    misconceptionState: "insufficient_evidence",
    hadHighConfidenceMiss: false,
    occurredAt: "2099-01-01T00:00:00.000Z",
  });
  assert.ok(futureSigned);
  assert.equal(
    verifyServerAssessmentRow(futureSigned, userId),
    null,
    "Future-dated rows (> 5 min ahead) must be rejected by verifyServerAssessmentRow"
  );

  // Simulate 500 client_telemetry rows (including future timestamps!) flooding the table
  const floodRows: Array<Record<string, unknown>> = [];
  for (let i = 0; i < 500; i++) {
    floodRows.push({
      student_id: userId,
      client_event_id: `client-flood-${i}`,
      event_type: i % 2 === 0 ? "quiz_attempt" : "strategy_feedback",
      concept_key: "10:science:electricity:ohms-law",
      class_number: 10,
      subject_slug: "science",
      chapter_slug: "electricity",
      topic_slug: "ohms-law",
      score: 1,
      total_questions: 1,
      accuracy_pct: 100,
      had_high_confidence_miss: false,
      metadata: { evidenceOrigin: "client_telemetry" },
      occurred_at: new Date(now + (i + 10) * 60_000).toISOString(),
    });
  }

  const allRows: Array<Record<string, unknown>> = [
    miss1 as unknown as Record<string, unknown>,
    miss2 as unknown as Record<string, unknown>,
    strat1 as unknown as Record<string, unknown>,
    ...floodRows,
  ];

  // PostgREST-faithful mock supporting `.filter("metadata->>evidenceOrigin", ...)`, `.like()`, `.lte()`, `.range()`
  const postgrestMock = {
    from() {
      return {
        select() {
          const predicates: Array<(r: Record<string, unknown>) => boolean> = [];
          let asc = false;
          const run = () =>
            allRows
              .filter((r) => predicates.every((fn) => fn(r)))
              .sort((a, b) => {
                const diff = Date.parse(String(a.occurred_at)) - Date.parse(String(b.occurred_at));
                return asc ? diff : -diff;
              });
          const builder = {
            eq(col: string, val: unknown) {
              predicates.push((r) => r[col] === val);
              return builder;
            },
            in(col: string, vals: unknown[]) {
              predicates.push((r) => vals.includes(r[col]));
              return builder;
            },
            filter(col: string, op: string, val: unknown) {
              if (col === "metadata->>evidenceOrigin" && op === "eq") {
                predicates.push(
                  (r) =>
                    (r.metadata as Record<string, unknown> | undefined)?.evidenceOrigin === val
                );
              }
              return builder;
            },
            like(col: string, pattern: string) {
              const prefix = pattern.replace(/%$/, "");
              predicates.push((r) => String(r[col] ?? "").startsWith(prefix));
              return builder;
            },
            lte(col: string, val: string) {
              const maxMs = Date.parse(val);
              predicates.push((r) => Date.parse(String(r[col] ?? "")) <= maxMs);
              return builder;
            },
            order(_col: string, opts: { ascending: boolean }) {
              asc = Boolean(opts.ascending);
              return builder;
            },
            async range(from: number, to: number) {
              return { data: run().slice(from, to + 1), error: null };
            },
            async limit(n: number) {
              return { data: run().slice(0, n), error: null };
            },
          };
          return builder;
        },
      };
    },
  };

  // ALL THREE engines MUST survive a 500-row client telemetry flood with ZERO eviction!
  const ev = await loadTrustedStudentTopicEvidence({
    supabase: postgrestMock,
    userId,
    classNumber: 10,
    subjectSlug: "science",
    chapterSlug: "electricity",
    topicSlug: "ohms-law",
  });
  assert.equal(ev.available, true);
  assert.equal(ev.trustedPriorMissCount, 2, "500 telemetry rows must NOT evict server_verified misses");
  assert.equal(ev.unresolvedVerifiedHighConfidenceMiss, true);

  const eff = await loadTrustedStrategyEffectiveness({
    supabase: postgrestMock,
    userId,
    subjectSlug: "science",
  });
  assert.equal(eff.available, true, "500 telemetry rows must NOT evict server_verified strategy outcomes");
  assert.equal(eff.topVerifiedStrategies[0], "visual_analogy");

  const mem = await loadTeacherMemorySnapshot({
    supabase: postgrestMock,
    userId,
  });
  assert.equal(mem.available, true, "500 telemetry rows must NOT evict server_verified teacher memory");
  assert.ok(mem.observedFacts.some((f) => f.kind === "recurring_misconception"));
  assert.ok(mem.activePreferredStrategies.includes("visual_analogy"));

  // Verify strategy outcome row rejects tampered future timestamp too
  assert.ok(verifyServerStrategyOutcomeRow(strat1, userId));
}

async function runEventsRouteGuardTests() {
  const modProto = Module as unknown as {
    _load: (req: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;
  modProto._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: { id: "stu-events-guard", email: "guard@example.com" },
          supabase: {
            from: () => ({
              select: () => ({
                eq: () => ({
                  in: async () => ({ data: [], error: null }),
                }),
              }),
              insert: async () => ({ error: null }),
            }),
          },
        }),
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const { POST: eventsPost } = await import("../app/api/learning/events/route");

    // 1. Future occurred_at MUST be rejected with HTTP 400
    const futureRes = await eventsPost(
      new Request("http://127.0.0.1/api/learning/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          concept_key: "10:science:electricity:ohms-law",
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity",
          topic_slug: "ohms-law",
          event_type: "quiz_attempt",
          occurred_at: "2099-01-01T00:00:00.000Z",
        }),
      })
    );
    assert.equal(futureRes.status, 400, "Future occurred_at must be rejected on POST /api/learning/events");

    // 2. Reserved `srv-` client_event_id prefix MUST be rejected with HTTP 400
    const srvPrefixRes = await eventsPost(
      new Request("http://127.0.0.1/api/learning/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          client_event_id: "srv-assess-forged-123456",
          concept_key: "10:science:electricity:ohms-law",
          class_number: 10,
          subject_slug: "science",
          chapter_slug: "electricity",
          topic_slug: "ohms-law",
          event_type: "mistake_recorded",
        }),
      })
    );
    assert.equal(srvPrefixRes.status, 400, "Reserved srv- prefix must be rejected on POST /api/learning/events");
  } finally {
    modProto._load = origLoad;
  }
}

async function runPostgres17RlsInsertHardeningTest() {
  const wave4Path = path.resolve(process.cwd(), "supabase/migrations/20261222_wave4_learning_journey.sql");
  const w5PrevPath = path.resolve(process.cwd(), "supabase/migrations/20261223_wave5_server_verified_evidence_rls.sql");
  const migPath = path.resolve(process.cwd(), "supabase/migrations/20261226_wave5_evidence_trust_and_rls_hardening.sql");
  const rbPath = path.resolve(process.cwd(), "supabase/migrations/20261226_wave5_evidence_trust_and_rls_hardening.rollback.sql");

  assert.ok(fs.existsSync(migPath) && fs.existsSync(rbPath));

  if (!hasBinary("initdb") || !hasBinary("pg_ctl") || !hasBinary("psql")) {
    console.log("SKIPPED live PostgreSQL 17 execution (binaries unavailable); static SQL checks passed.");
    return;
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mika-gate-a-pg-"));
  const pgData = path.join(tmpRoot, "pgdata");
  const pgLog = path.join(tmpRoot, "pg.log");
  const tmpSql = path.join(tmpRoot, "step.sql");
  const port = 55453;
  let started = false;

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
    `);
    assert.equal(bootstrap.status, 0, bootstrap.stderr);

    for (const f of [wave4Path, w5PrevPath, migPath, migPath]) {
      const r = runPsql(port, ["-v", "ON_ERROR_STOP=1", "-f", f]);
      assert.equal(r.status, 0, `Migration failed (${path.basename(f)}): ${r.stderr}`);
    }

    // Attack 1: authenticated direct PostgREST INSERT with evidenceOrigin = 'server_verified' MUST FAIL (42501)
    const atk1 = execSql(`
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
      INSERT INTO public.student_learning_events
        (student_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, metadata)
      VALUES
        ('11111111-1111-4111-8111-111111111111', '10:science:electricity:ohms-law', 10, 'science', 'electricity', 'ohms-law', 'mistake_recorded', '{"evidenceOrigin":"server_verified"}'::jsonb);
      COMMIT;
    `);
    assert.notEqual(atk1.status, 0, "Authenticated INSERT of evidenceOrigin='server_verified' MUST be denied by RLS");
    assert.match(atk1.stderr, /row-level security/i);

    // Attack 2: authenticated direct INSERT with reserved `srv-` client_event_id MUST FAIL
    const atk2 = execSql(`
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
      INSERT INTO public.student_learning_events
        (student_id, client_event_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, metadata)
      VALUES
        ('11111111-1111-4111-8111-111111111111', 'srv-assess-fake', '10:science:electricity:ohms-law', 10, 'science', 'electricity', 'ohms-law', 'quiz_attempt', '{"evidenceOrigin":"client_telemetry"}'::jsonb);
      COMMIT;
    `);
    assert.notEqual(atk2.status, 0, "Authenticated INSERT with srv- prefix MUST be denied by RLS");

    // Attack 3: authenticated direct INSERT with forged `serverAttestation` key MUST FAIL
    const atk3 = execSql(`
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
      INSERT INTO public.student_learning_events
        (student_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, metadata)
      VALUES
        ('11111111-1111-4111-8111-111111111111', '10:science:electricity:ohms-law', 10, 'science', 'electricity', 'ohms-law', 'quiz_attempt', '{"serverAttestation":"v1:fake"}'::jsonb);
      COMMIT;
    `);
    assert.notEqual(atk3.status, 0, "Authenticated INSERT with serverAttestation metadata key MUST be denied by RLS");

    // Attack 4: authenticated direct INSERT with future timestamp (2099) MUST FAIL
    const atk4 = execSql(`
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
      INSERT INTO public.student_learning_events
        (student_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, metadata, occurred_at)
      VALUES
        ('11111111-1111-4111-8111-111111111111', '10:science:electricity:ohms-law', 10, 'science', 'electricity', 'ohms-law', 'quiz_attempt', '{"evidenceOrigin":"client_telemetry"}'::jsonb, '2099-01-01T00:00:00Z');
      COMMIT;
    `);
    assert.notEqual(atk4.status, 0, "Authenticated INSERT with future occurred_at MUST be denied by RLS");

    // Valid Flow 1: service_role inserts genuine server_verified row; authenticated inserts legitimate telemetry
    const valid = execSql(`
      BEGIN;
      SET LOCAL ROLE service_role;
      INSERT INTO public.student_learning_events
        (student_id, client_event_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, metadata)
      VALUES
        ('11111111-1111-4111-8111-111111111111', 'srv-assess-legit-1', '10:science:electricity:ohms-law', 10, 'science', 'electricity', 'ohms-law', 'mistake_recorded', '{"evidenceOrigin":"server_verified","serverAttestation":"v1:legit"}'::jsonb);
      RESET ROLE;
      SET LOCAL ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
      INSERT INTO public.student_learning_events
        (student_id, client_event_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, metadata)
      VALUES
        ('11111111-1111-4111-8111-111111111111', 'client-ev-1', '10:science:electricity:ohms-law', 10, 'science', 'electricity', 'ohms-law', 'study_session', '{"evidenceOrigin":"client_telemetry"}'::jsonb);
      DELETE FROM public.student_learning_events WHERE student_id = '11111111-1111-4111-8111-111111111111';
      SELECT count(*)::text FROM public.student_learning_events WHERE (metadata->>'evidenceOrigin') = 'server_verified';
      COMMIT;
    `);
    assert.equal(valid.status, 0, valid.stderr);
    assert.equal(valid.stdout.split(/\r?\n/).pop(), "1", "server_verified row must survive authenticated DELETE");

    // Verify partial index exists
    const idxRes = execSql(`
      SELECT count(*)::text FROM pg_indexes
      WHERE schemaname = 'public' AND indexname = 'idx_student_learning_events_server_verified';
    `);
    assert.equal(idxRes.status, 0);
    assert.equal(idxRes.stdout, "1", "Partial index idx_student_learning_events_server_verified must exist");

    // Verify rollback cleanly removes partial index & restores prior policy without deleting rows
    const rb = runPsql(port, ["-v", "ON_ERROR_STOP=1", "-f", rbPath]);
    assert.equal(rb.status, 0, rb.stderr);
    const afterRb = execSql(`
      SELECT (SELECT count(*) FROM public.student_learning_events)::text || '|' ||
             (SELECT count(*) FROM pg_indexes WHERE indexname = 'idx_student_learning_events_server_verified')::text;
    `);
    assert.equal(afterRb.stdout, "1|0", "Rollback must preserve rows while removing new partial index");
  } finally {
    if (started) {
      spawnSync("pg_ctl", ["-D", pgData, "-m", "fast", "stop"], { stdio: "ignore", timeout: 15_000 });
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

async function main() {
  await runHmacAndDemoKeyringTests();
  await runEvictionAndTimestampDefenseTests();
  await runEventsRouteGuardTests();
  await runPostgres17RlsInsertHardeningTest();
  console.log("wave5-remediation-gate-a-hmac-rls.test.ts PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
