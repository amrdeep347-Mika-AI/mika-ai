import { createClient } from "@supabase/supabase-js";
import type { VerifiableEventRowLike } from "./serverEvidenceAttestation";

const isBrowserRuntime =
  typeof window !== "undefined" &&
  !(typeof process !== "undefined" && typeof process.versions?.node === "string");

if (isBrowserRuntime) {
  throw new Error(
    "Security violation: serverEvidenceClient must only be imported on the server."
  );
}

/**
 * Server-Only Evidence Persistence & Filtered Query Helper (AUDIT-02 & AUDIT-11).
 *
 * Security & Scalability Guarantees:
 * 1. When running against a real Supabase backend (`NEXT_PUBLIC_SUPABASE_URL` +
 *    `SUPABASE_SERVICE_ROLE_KEY`), server-verified evidence writes use a scoped,
 *    non-persisting `service_role` client so RLS can strictly forbid `authenticated`
 *    PostgREST clients from inserting `evidenceOrigin = 'server_verified'` or
 *    `srv-%` rows directly.
 * 2. Every caller MUST authenticate the student first via `getAuthenticatedUser()`
 *    and explicitly bind `student_id = user.id` in the HMAC-signed row.
 * 3. Every read filters `metadata->>evidenceOrigin = 'server_verified'` AND
 *    `occurred_at <= now + 5m` server-side BEFORE `.order()` / `.limit()`, with
 *    pagination support so client telemetry floods can NEVER evict trusted rows.
 */

const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
const PAGE_SIZE = 200;
const MAX_VERIFIED_ROWS_TO_SCAN = 600;

interface SupabaseLikeClient {
  from?: (table: string) => unknown;
  rest?: unknown;
  auth?: { getUser?: unknown };
}

function isRealSupabaseRuntime(fallbackClient: unknown): boolean {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !serviceKey) return false;
  if (url === "https://example.supabase.co" || serviceKey === "service-role-test-key") {
    return false;
  }
  const c = fallbackClient as SupabaseLikeClient | null | undefined;
  // Detect genuine @supabase/supabase-js client vs unit-test mock object
  return Boolean(c && typeof c.rest === "object" && c.rest !== null);
}

/**
 * Returns a server-only `service_role` Supabase client for writing HMAC-signed
 * `server_verified` rows in real Supabase runtimes, or falls back to the
 * injected client in local unit/integration tests.
 */
export function resolveServerEvidenceWriteClient<T>(fallbackSupabase: T): T {
  if (!isRealSupabaseRuntime(fallbackSupabase)) {
    return fallbackSupabase;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  }) as unknown as T;
}

interface FilterableQueryBuilder {
  eq?: (col: string, val: unknown) => FilterableQueryBuilder;
  in?: (col: string, vals: string[]) => FilterableQueryBuilder;
  filter?: (col: string, op: string, val: unknown) => FilterableQueryBuilder;
  contains?: (col: string, val: Record<string, unknown>) => FilterableQueryBuilder;
  like?: (col: string, pattern: string) => FilterableQueryBuilder;
  lte?: (col: string, val: string) => FilterableQueryBuilder;
  order?: (
    col: string,
    opts: { ascending: boolean }
  ) => FilterableQueryBuilder;
  limit?: (n: number) => Promise<{
    data: VerifiableEventRowLike[] | null;
    error: { code?: string; message?: string } | null;
  }>;
  range?: (
    from: number,
    to: number
  ) => Promise<{
    data: VerifiableEventRowLike[] | null;
    error: { code?: string; message?: string } | null;
  }>;
}

/**
 * Queries ONLY `server_verified` learning event rows for `userId` with
 * server-side filtering applied BEFORE ordering and pagination/limits.
 *
 * Eliminates `AUDIT-02` (client telemetry query-window eviction): even if a
 * student inserts thousands of `client_telemetry` rows or future-dated rows,
 * server-side filtering on `metadata->>evidenceOrigin = 'server_verified'`,
 * `client_event_id LIKE 'srv-%'`, and `occurred_at <= now + 5m` ensures
 * genuine server-verified evidence is never displaced from the window.
 */
export async function queryServerVerifiedLearningEvents(params: {
  supabase: unknown;
  userId: string;
  eventTypes: string[];
  subjectSlug?: string;
  chapterSlug?: string;
  topicSlug?: string;
  columns?: string;
  maxRows?: number;
  nowMs?: number;
}): Promise<VerifiableEventRowLike[]> {
  const client = params.supabase as SupabaseLikeClient | null | undefined;
  if (!params.userId || !client || typeof client.from !== "function") {
    return [];
  }

  const columns =
    params.columns ??
    "student_id, client_event_id, event_type, concept_key, class_number, subject_slug, chapter_slug, topic_slug, score, total_questions, accuracy_pct, had_high_confidence_miss, metadata, occurred_at";
  const maxRows = Math.max(
    1,
    Math.min(MAX_VERIFIED_ROWS_TO_SCAN, params.maxRows ?? 400)
  );
  const maxAllowedIso = new Date(
    (params.nowMs ?? Date.now()) + MAX_FUTURE_SKEW_MS
  ).toISOString();

  const buildBaseQuery = (): FilterableQueryBuilder | null => {
    const table = client.from!("student_learning_events") as {
      select?: (cols: string) => FilterableQueryBuilder;
    };
    if (typeof table?.select !== "function") return null;

    let q: FilterableQueryBuilder = table.select(columns);
    if (typeof q.eq === "function") {
      q = q.eq("student_id", params.userId);
    }
    if (typeof q.in === "function" && params.eventTypes.length > 0) {
      q = q.in("event_type", params.eventTypes);
    }
    // Apply server-side `evidenceOrigin = server_verified` filter BEFORE ordering/limit
    if (typeof q.filter === "function") {
      q = q.filter("metadata->>evidenceOrigin", "eq", "server_verified");
    } else if (typeof q.contains === "function") {
      q = q.contains("metadata", { evidenceOrigin: "server_verified" });
    }
    // Enforce server-minted `srv-%` client_event_id prefix on PostgREST queries
    if (typeof q.like === "function") {
      q = q.like("client_event_id", "srv-%");
    }
    // Block future-dated timestamp ordering manipulation server-side
    if (typeof q.lte === "function") {
      q = q.lte("occurred_at", maxAllowedIso);
    }
    if (params.subjectSlug && typeof q.eq === "function") {
      q = q.eq("subject_slug", params.subjectSlug);
    }
    if (params.chapterSlug && typeof q.eq === "function") {
      q = q.eq("chapter_slug", params.chapterSlug);
    }
    if (params.topicSlug && typeof q.eq === "function") {
      q = q.eq("topic_slug", params.topicSlug);
    }
    if (typeof q.order === "function") {
      q = q.order("occurred_at", { ascending: false });
    }
    return q;
  };

  try {
    const firstQuery = buildBaseQuery();
    if (!firstQuery) return [];

    // Use deterministic pagination via `.range()` when available (real Supabase & PostgREST-faithful mocks)
    if (typeof firstQuery.range === "function") {
      const collected: VerifiableEventRowLike[] = [];
      let offset = 0;
      while (offset < maxRows) {
        const pageEnd = Math.min(offset + PAGE_SIZE - 1, maxRows - 1);
        const pageQuery = offset === 0 ? firstQuery : buildBaseQuery();
        if (!pageQuery || typeof pageQuery.range !== "function") break;
        const { data, error } = await pageQuery.range(offset, pageEnd);
        if (error || !Array.isArray(data) || data.length === 0) break;
        collected.push(...data);
        if (data.length < pageEnd - offset + 1) break;
        offset += data.length;
      }
      return collected;
    }

    if (typeof firstQuery.limit === "function") {
      const { data, error } = await firstQuery.limit(maxRows);
      if (error || !Array.isArray(data)) return [];
      return data;
    }

    return [];
  } catch {
    return [];
  }
}
