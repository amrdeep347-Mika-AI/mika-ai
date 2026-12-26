import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { sanitizeErrorMessageForLog } from "@/lib/security/logSanitizer";
import { readJsonBodyWithLimit } from "@/lib/security/request";
import { sanitizeClientEventMetadata } from "@/lib/teaching/serverEvidenceAttestation";

const MAX_EVENTS_BODY_BYTES = 24 * 1024;
const MAX_FUTURE_OCCURRED_AT_SKEW_MS = 5 * 60 * 1000;
const MIN_ALLOWED_OCCURRED_AT_MS = Date.parse("2020-01-01T00:00:00.000Z");

const singleEventSchema = z
  .object({
    client_event_id: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine((id) => !id.toLowerCase().startsWith("srv-"), {
        message: "client_event_id cannot use the reserved srv- server prefix.",
      })
      .optional(),
    concept_key: z.string().trim().min(3).max(300),
    class_number: z.number().int().min(1).max(12),
    subject_slug: z.string().trim().min(1).max(120),
    chapter_slug: z.string().trim().min(1).max(160),
    topic_slug: z.string().trim().min(1).max(160),
    event_type: z.enum([
      "quiz_attempt",
      "spaced_review",
      "mistake_recorded",
      "mistake_resolved",
      "study_session",
      "strategy_feedback",
    ]),
    score: z.number().int().min(0).max(500).nullable().optional(),
    total_questions: z.number().int().min(0).max(500).nullable().optional(),
    accuracy_pct: z.number().int().min(0).max(100).nullable().optional(),
    had_high_confidence_miss: z.boolean().optional(),
    duration_seconds: z.number().int().min(1).max(7200).nullable().optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    occurred_at: z
      .string()
      .datetime()
      .refine(
        (ts) => {
          const ms = Date.parse(ts);
          return (
            Number.isFinite(ms) &&
            ms >= MIN_ALLOWED_OCCURRED_AT_MS &&
            ms <= Date.now() + MAX_FUTURE_OCCURRED_AT_SKEW_MS
          );
        },
        {
          message: "occurred_at must be a valid non-future timestamp.",
        }
      )
      .optional(),
  })
  .strict()
  .refine(
    (ev) =>
      ev.score === undefined ||
      ev.score === null ||
      ev.total_questions === undefined ||
      ev.total_questions === null ||
      ev.score <= ev.total_questions,
    {
      message: "score cannot exceed total_questions.",
      path: ["score"],
    }
  );

const postEventsBodySchema = z.union([
  z.object({ events: z.array(singleEventSchema).min(1).max(25) }).strict(),
  z.object({ event: singleEventSchema }).strict(),
  singleEventSchema,
]);

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("student_learning_events") &&
      (msg.includes("does not exist") || msg.includes("could not find the table"))
  );
}

function stripOwnershipFields(obj: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...obj };
  delete copy.student_id;
  delete copy.user_id;
  delete copy.id;
  delete copy.created_at;
  return copy;
}

export async function GET(request: Request) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const rate = await checkDistributedRateLimit(`learning-events:get:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const url = new URL(request.url);
    const daysParam = Number(url.searchParams.get("days") ?? "180");
    const limitParam = Number(url.searchParams.get("limit") ?? "500");
    const safeDays = Number.isFinite(daysParam)
      ? Math.max(1, Math.min(365, Math.round(daysParam)))
      : 180;
    const safeLimit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(500, Math.round(limitParam)))
      : 500;

    const cutoffIso = new Date(Date.now() - safeDays * 86_400_000).toISOString();

    const { data, error } = await supabase
      .from("student_learning_events")
      .select(
        "id, student_id, client_event_id, concept_key, class_number, subject_slug, chapter_slug, topic_slug, event_type, score, total_questions, accuracy_pct, had_high_confidence_miss, duration_seconds, metadata, occurred_at, created_at"
      )
      .eq("student_id", user.id)
      .gte("occurred_at", cutoffIso)
      .order("occurred_at", { ascending: false })
      .limit(safeLimit);

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({
          success: true,
          mode: "local_only",
          events: [],
        });
      }
      console.error(
        "Failed loading student_learning_events:",
        sanitizeErrorMessageForLog(error.message)
      );
      return NextResponse.json(
        { success: false, error: "Unable to load learning history." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      mode: "synced",
      events: data ?? [],
    });
  } catch (err) {
    console.error("Unexpected GET /api/learning/events error:", sanitizeErrorMessageForLog(err));
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const rate = await checkDistributedRateLimit(`learning-events:post:${user.id}`, {
      limit: 40,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const bodyResult = await readJsonBodyWithLimit<Record<string, unknown>>(
      request,
      MAX_EVENTS_BODY_BYTES
    );
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    // Strip client-supplied ownership fields across single or batch envelopes
    let sanitizedBody: Record<string, unknown>;
    if (Array.isArray(bodyResult.data.events)) {
      sanitizedBody = {
        events: bodyResult.data.events.map((ev) =>
          ev && typeof ev === "object"
            ? stripOwnershipFields(ev as Record<string, unknown>)
            : ev
        ),
      };
    } else if (
      bodyResult.data.event &&
      typeof bodyResult.data.event === "object"
    ) {
      sanitizedBody = {
        event: stripOwnershipFields(
          bodyResult.data.event as Record<string, unknown>
        ),
      };
    } else {
      sanitizedBody = stripOwnershipFields(bodyResult.data);
    }

    const parsed = postEventsBodySchema.safeParse(sanitizedBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid learning event payload.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const list =
      "events" in parsed.data
        ? parsed.data.events
        : "event" in parsed.data
          ? [parsed.data.event]
          : [parsed.data];

    const rows = list.map((ev) => ({
      student_id: user.id,
      client_event_id: ev.client_event_id ?? null,
      concept_key: ev.concept_key.toLowerCase(),
      class_number: ev.class_number,
      subject_slug: ev.subject_slug.toLowerCase(),
      chapter_slug: ev.chapter_slug.toLowerCase(),
      topic_slug: ev.topic_slug.toLowerCase(),
      event_type: ev.event_type,
      score: ev.score ?? null,
      total_questions: ev.total_questions ?? null,
      accuracy_pct:
        ev.accuracy_pct ??
        (ev.total_questions && ev.total_questions > 0 && typeof ev.score === "number"
          ? Math.round((ev.score / ev.total_questions) * 100)
          : null),
      had_high_confidence_miss: Boolean(ev.had_high_confidence_miss),
      duration_seconds: ev.duration_seconds ?? null,
      // W5-06 trust boundary: strip all reserved server-attestation keys and tag
      // unconditionally as `client_telemetry` so client submissions can NEVER
      // manufacture or erase server-verified diagnostic evidence.
      metadata: sanitizeClientEventMetadata(ev.metadata),
      occurred_at: ev.occurred_at ?? new Date().toISOString(),
    }));

    const rowsWithClientIdRaw = rows.filter((r) => Boolean(r.client_event_id));
    const rowsWithoutClientId = rows.filter((r) => !r.client_event_id);

    // Deduplicate identical client_event_id entries within the same request batch
    const seenBatchClientIds = new Set<string>();
    const rowsWithClientId = rowsWithClientIdRaw.filter((row) => {
      const cid = row.client_event_id;
      if (!cid || seenBatchClientIds.has(cid)) return false;
      seenBatchClientIds.add(cid);
      return true;
    });

    const batchClientIds = rowsWithClientId
      .map((r) => r.client_event_id)
      .filter((id): id is string => Boolean(id));

    let insertedCount = 0;

    if (rowsWithClientId.length > 0) {
      // Note: idx_student_learning_events_student_client_id is a partial unique index
      // (WHERE client_event_id IS NOT NULL), which PostgREST ON CONFLICT cannot target
      // directly. Use idempotent SELECT + INSERT with 23505 concurrent-race recovery.
      const { data: existingRows, error: lookupError } = await supabase
        .from("student_learning_events")
        .select("client_event_id")
        .eq("student_id", user.id)
        .in("client_event_id", batchClientIds);

      if (lookupError) {
        if (isMissingRelationError(lookupError)) {
          return NextResponse.json(
            {
              success: true,
              persisted: false,
              mode: "local_only",
              syncedCount: 0,
            },
            { status: 202 }
          );
        }
        console.error(
          "Failed checking existing student_learning_events:",
          lookupError.message
        );
        return NextResponse.json(
          { success: false, error: "Unable to persist learning events." },
          { status: 500 }
        );
      }

      const existingIds = new Set(
        (existingRows ?? [])
          .map((r) => r.client_event_id)
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      );
      const pendingNewRows = rowsWithClientId.filter(
        (r) => !r.client_event_id || !existingIds.has(r.client_event_id)
      );

      if (pendingNewRows.length > 0) {
        const { error: insertError } = await supabase
          .from("student_learning_events")
          .insert(pendingNewRows);

        if (insertError) {
          if (isMissingRelationError(insertError)) {
            return NextResponse.json(
              {
                success: true,
                persisted: false,
                mode: "local_only",
                syncedCount: 0,
              },
              { status: 202 }
            );
          }

          if (insertError.code === "23505") {
            // Concurrent request inserted one of these client_event_ids between SELECT and INSERT.
            // Retry row-by-row so non-duplicate rows in the batch still persist cleanly.
            for (const row of pendingNewRows) {
              const { error: rowErr } = await supabase
                .from("student_learning_events")
                .insert([row]);
              if (!rowErr) {
                insertedCount += 1;
              } else if (rowErr.code !== "23505") {
                console.error(
                  "Failed inserting student_learning_events row after 23505 fallback:",
                  rowErr.message
                );
                return NextResponse.json(
                  { success: false, error: "Unable to persist learning events." },
                  { status: 500 }
                );
              }
            }
          } else {
            console.error(
              "Failed inserting student_learning_events:",
              insertError.message
            );
            return NextResponse.json(
              { success: false, error: "Unable to persist learning events." },
              { status: 500 }
            );
          }
        } else {
          insertedCount += pendingNewRows.length;
        }
      }
    }

    if (rowsWithoutClientId.length > 0) {
      const { error } = await supabase
        .from("student_learning_events")
        .insert(rowsWithoutClientId);

      if (error) {
        if (isMissingRelationError(error)) {
          return NextResponse.json(
            {
              success: true,
              persisted: false,
              mode: "local_only",
              syncedCount: 0,
            },
            { status: 202 }
          );
        }
        console.error(
          "Failed inserting student_learning_events:",
          sanitizeErrorMessageForLog(error.message)
        );
        return NextResponse.json(
          { success: false, error: "Unable to persist learning events." },
          { status: 500 }
        );
      }
      insertedCount += rowsWithoutClientId.length;
    }

    return NextResponse.json(
      {
        success: true,
        persisted: true,
        mode: "synced",
        syncedCount: rowsWithClientId.length + rowsWithoutClientId.length,
        insertedCount,
        syncedClientIds: batchClientIds,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Unexpected POST /api/learning/events error:", sanitizeErrorMessageForLog(err));
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
