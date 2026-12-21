import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { readJsonBodyWithLimit } from "@/lib/security/request";

const MAX_EVENTS_BODY_BYTES = 24 * 1024;

const singleEventSchema = z
  .object({
    client_event_id: z.string().trim().min(1).max(160).optional(),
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
    occurred_at: z.string().datetime().optional(),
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

    const rate = checkRateLimit(`learning-events:get:${user.id}`, {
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
      console.error("Failed loading student_learning_events:", error.message);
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
    console.error("Unexpected GET /api/learning/events error:", err);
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

    const rate = checkRateLimit(`learning-events:post:${user.id}`, {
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
      metadata: ev.metadata ?? {},
      occurred_at: ev.occurred_at ?? new Date().toISOString(),
    }));

    const rowsWithClientId = rows.filter((r) => Boolean(r.client_event_id));
    const rowsWithoutClientId = rows.filter((r) => !r.client_event_id);

    if (rowsWithClientId.length > 0) {
      const { error } = await supabase
        .from("student_learning_events")
        .upsert(rowsWithClientId, {
          onConflict: "student_id,client_event_id",
          ignoreDuplicates: true,
        });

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
        console.error("Failed upserting student_learning_events:", error.message);
        return NextResponse.json(
          { success: false, error: "Unable to persist learning events." },
          { status: 500 }
        );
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
        console.error("Failed inserting student_learning_events:", error.message);
        return NextResponse.json(
          { success: false, error: "Unable to persist learning events." },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        persisted: true,
        mode: "synced",
        syncedCount: rows.length,
        syncedClientIds: rowsWithClientId
          .map((r) => r.client_event_id)
          .filter((id): id is string => Boolean(id)),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Unexpected POST /api/learning/events error:", err);
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
