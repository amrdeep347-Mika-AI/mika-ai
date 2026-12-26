import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { sanitizeErrorMessageForLog } from "@/lib/security/logSanitizer";
import { readJsonBodyWithLimit } from "@/lib/security/request";
import {
  loadTeacherMemorySnapshot,
  recordStudentMemoryControl,
} from "@/lib/teaching/teacherMemoryEngine";
import { teachingPreferenceKeySchema } from "@/lib/teaching/teacherMemorySchemas";

const MAX_MEMORY_CONTROL_BYTES = 4 * 1024;

const patchMemorySchema = z
  .object({
    action: z.enum(["dismiss_preference", "restore_preference"]),
    preferenceKey: teachingPreferenceKeySchema,
    classNumber: z.number().int().min(1).max(12).optional(),
  })
  .strict();

const deleteMemorySchema = z
  .object({
    scope: z.enum(["preferences", "all"]).default("preferences"),
    classNumber: z.number().int().min(1).max(12).optional(),
  })
  .strict();

/**
 * GET /api/learning/memory
 *
 * Returns the authenticated student's own Wave 5.6 Teacher Memory Snapshot
 * (strictly RLS-scoped to `user.id`, separating observed verified facts from
 * tentative inferred teaching preferences; zero raw transcripts or PII).
 */
export async function GET(request: NextRequest) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const rate = await checkDistributedRateLimit(`learning-memory:get:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const snapshot = await loadTeacherMemorySnapshot({
      supabase,
      userId: user.id,
    });

    return NextResponse.json({
      success: true,
      snapshot,
    });
  } catch (error) {
    console.error(
      "GET /api/learning/memory failed:",
      sanitizeErrorMessageForLog(error)
    );
    return NextResponse.json(
      { success: false, error: "Unable to load teaching memory right now." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/learning/memory
 *
 * Allows an authenticated student to dismiss or restore a tentative inferred
 * teaching preference via a server-signed memory control record (preserving
 * immutable audit trails and anti-DELETE RLS protection).
 */
export async function PATCH(request: NextRequest) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const rate = await checkDistributedRateLimit(`learning-memory:mutate:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const bodyResult = await readJsonBodyWithLimit(
      request,
      MAX_MEMORY_CONTROL_BYTES
    );
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = patchMemorySchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid memory control request." },
        { status: 400 }
      );
    }

    const result = await recordStudentMemoryControl({
      supabase,
      userId: user.id,
      classNumber: parsed.data.classNumber,
      action: parsed.data.action,
      preferenceKey: parsed.data.preferenceKey,
    });

    if (!result.recorded) {
      return NextResponse.json(
        {
          success: false,
          error:
            result.reason === "signing_unavailable"
              ? "Memory signing service is not configured."
              : "Unable to save teaching memory update right now.",
          reason: result.reason,
        },
        { status: 503 }
      );
    }

    const snapshot = await loadTeacherMemorySnapshot({
      supabase,
      userId: user.id,
    });

    return NextResponse.json({
      success: true,
      action: parsed.data.action,
      preferenceKey: parsed.data.preferenceKey,
      snapshot,
    });
  } catch (error) {
    console.error(
      "PATCH /api/learning/memory failed:",
      sanitizeErrorMessageForLog(error)
    );
    return NextResponse.json(
      { success: false, error: "Unable to update teaching memory right now." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/learning/memory
 *
 * Allows an authenticated student to safely reset either their inferred
 * teaching preferences (`scope: "preferences"`) or their entire derived
 * teaching memory (`scope: "all"`) via a server-signed reset tombstone without
 * requiring client DELETE permissions on `server_verified` rows.
 */
export async function DELETE(request: NextRequest) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const rate = await checkDistributedRateLimit(`learning-memory:mutate:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    let rawBody: unknown = {};
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_MEMORY_CONTROL_BYTES) {
      return NextResponse.json(
        { success: false, error: "Request body too large." },
        { status: 413 }
      );
    }
    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        return NextResponse.json(
          { success: false, error: "Invalid JSON payload." },
          { status: 400 }
        );
      }
    }

    const parsed = deleteMemorySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid memory reset request." },
        { status: 400 }
      );
    }

    const action =
      parsed.data.scope === "all" ? "reset_all_memory" : "reset_preferences";

    const result = await recordStudentMemoryControl({
      supabase,
      userId: user.id,
      classNumber: parsed.data.classNumber,
      action,
    });

    if (!result.recorded) {
      return NextResponse.json(
        {
          success: false,
          error:
            result.reason === "signing_unavailable"
              ? "Memory signing service is not configured."
              : "Unable to reset teaching memory right now.",
          reason: result.reason,
        },
        { status: 503 }
      );
    }

    const snapshot = await loadTeacherMemorySnapshot({
      supabase,
      userId: user.id,
    });

    return NextResponse.json({
      success: true,
      scope: parsed.data.scope,
      snapshot,
    });
  } catch (error) {
    console.error(
      "DELETE /api/learning/memory failed:",
      sanitizeErrorMessageForLog(error)
    );
    return NextResponse.json(
      { success: false, error: "Unable to reset teaching memory right now." },
      { status: 500 }
    );
  }
}
