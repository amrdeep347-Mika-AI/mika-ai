import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { readJsonBodyWithLimit } from "@/lib/security/request";

const MAX_GOAL_BODY_BYTES = 8 * 1024;
const MAX_ACTIVE_GOALS_PER_STUDENT = 12;

const createGoalSchema = z
  .object({
    goal_type: z.enum([
      "daily_topics",
      "weekly_days",
      "weekly_topics",
      "chapter_mastery",
      "subject_target",
      "personal_milestone",
    ]),
    title: z.string().trim().min(2).max(160),
    target_value: z.number().int().min(1).max(1000),
    class_number: z.number().int().min(1).max(12).nullable().optional(),
    subject_slug: z.string().trim().min(1).max(120).nullable().optional(),
    chapter_slug: z.string().trim().min(1).max(160).nullable().optional(),
    milestone_rule_key: z.string().trim().min(1).max(80).nullable().optional(),
    target_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "target_date must be YYYY-MM-DD")
      .nullable()
      .optional(),
  })
  .strict();

const updateGoalSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(2).max(160).optional(),
    target_value: z.number().int().min(1).max(1000).optional(),
    target_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    status: z.enum(["active", "completed", "archived"]).optional(),
  })
  .strict();

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    (msg.includes("student_learning_goals") &&
      (msg.includes("does not exist") || msg.includes("could not find the table")))
  );
}

export async function GET(request: Request) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`learning-goals:get:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    if (!rate.allowed) return rateLimitExceededResponse(rate);

    const { data, error } = await supabase
      .from("student_learning_goals")
      .select(
        "id, student_id, goal_type, title, target_value, class_number, subject_slug, chapter_slug, milestone_rule_key, target_date, status, created_at, updated_at, completed_at"
      )
      .eq("student_id", user.id)
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({ success: true, mode: "local_only", goals: [] });
      }
      console.error("Failed loading student_learning_goals:", error.message);
      return NextResponse.json(
        { success: false, error: "Unable to load goals." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      mode: "synced",
      goals: data ?? [],
    });
  } catch (err) {
    console.error("Unexpected GET /api/learning/goals error:", err);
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

    const rate = checkRateLimit(`learning-goals:write:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rate.allowed) return rateLimitExceededResponse(rate);

    const bodyResult = await readJsonBodyWithLimit<Record<string, unknown>>(
      request,
      MAX_GOAL_BODY_BYTES
    );
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const raw = { ...bodyResult.data };
    delete raw.student_id;
    delete raw.user_id;
    delete raw.id;
    delete raw.status;
    delete raw.created_at;
    delete raw.updated_at;
    delete raw.completed_at;

    const parsed = createGoalSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid learning goal payload.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const { count, error: countError } = await supabase
      .from("student_learning_goals")
      .select("id", { count: "exact", head: true })
      .eq("student_id", user.id)
      .eq("status", "active");

    if (countError) {
      if (isMissingRelationError(countError)) {
        return NextResponse.json(
          { success: true, persisted: false, mode: "local_only", goal: null },
          { status: 202 }
        );
      }
      console.error("Failed checking active goals count:", countError.message);
      return NextResponse.json(
        { success: false, error: "Unable to verify active goals." },
        { status: 500 }
      );
    }

    if ((count ?? 0) >= MAX_ACTIVE_GOALS_PER_STUDENT) {
      return NextResponse.json(
        {
          success: false,
          error: `Maximum of ${MAX_ACTIVE_GOALS_PER_STUDENT} active learning goals reached. Complete or archive an existing goal first.`,
        },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("student_learning_goals")
      .insert({
        student_id: user.id,
        goal_type: parsed.data.goal_type,
        title: parsed.data.title,
        target_value: parsed.data.target_value,
        class_number: parsed.data.class_number ?? null,
        subject_slug: parsed.data.subject_slug?.toLowerCase() ?? null,
        chapter_slug: parsed.data.chapter_slug?.toLowerCase() ?? null,
        milestone_rule_key: parsed.data.milestone_rule_key?.toLowerCase() ?? null,
        target_date: parsed.data.target_date ?? null,
        status: "active",
      })
      .select(
        "id, student_id, goal_type, title, target_value, class_number, subject_slug, chapter_slug, milestone_rule_key, target_date, status, created_at, updated_at, completed_at"
      )
      .single();

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json(
          { success: true, persisted: false, mode: "local_only", goal: null },
          { status: 202 }
        );
      }
      console.error("Failed creating student_learning_goal:", error.message);
      return NextResponse.json(
        { success: false, error: "Unable to save learning goal." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, persisted: true, mode: "synced", goal: data },
      { status: 201 }
    );
  } catch (err) {
    console.error("Unexpected POST /api/learning/goals error:", err);
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`learning-goals:write:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rate.allowed) return rateLimitExceededResponse(rate);

    const bodyResult = await readJsonBodyWithLimit<Record<string, unknown>>(
      request,
      MAX_GOAL_BODY_BYTES
    );
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const raw = { ...bodyResult.data };
    delete raw.student_id;
    delete raw.user_id;

    const parsed = updateGoalSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid goal update payload." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.target_value !== undefined) {
      updates.target_value = parsed.data.target_value;
    }
    if (parsed.data.target_date !== undefined) {
      updates.target_date = parsed.data.target_date;
    }
    if (parsed.data.status !== undefined) {
      updates.status = parsed.data.status;
      updates.completed_at =
        parsed.data.status === "completed" ? new Date().toISOString() : null;
    }

    const { data, error } = await supabase
      .from("student_learning_goals")
      .update(updates)
      .eq("id", parsed.data.id)
      .eq("student_id", user.id)
      .select(
        "id, student_id, goal_type, title, target_value, class_number, subject_slug, chapter_slug, milestone_rule_key, target_date, status, created_at, updated_at, completed_at"
      )
      .maybeSingle();

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json(
          { success: true, persisted: false, mode: "local_only", goal: null },
          { status: 202 }
        );
      }
      console.error("Failed updating goal:", error.message);
      return NextResponse.json(
        { success: false, error: "Unable to update goal." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: "Goal not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      persisted: true,
      mode: "synced",
      goal: data,
    });
  } catch (err) {
    console.error("Unexpected PATCH /api/learning/goals error:", err);
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`learning-goals:write:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rate.allowed) return rateLimitExceededResponse(rate);

    const url = new URL(request.url);
    const id = (url.searchParams.get("id") ?? "").trim();
    const idCheck = z.string().uuid().safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json(
        { success: false, error: "Valid goal id UUID is required." },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("student_learning_goals")
      .delete()
      .eq("id", idCheck.data)
      .eq("student_id", user.id);

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json(
          { success: true, persisted: false, mode: "local_only" },
          { status: 202 }
        );
      }
      console.error("Failed deleting goal:", error.message);
      return NextResponse.json(
        { success: false, error: "Unable to delete goal." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, persisted: true, mode: "synced" });
  } catch (err) {
    console.error("Unexpected DELETE /api/learning/goals error:", err);
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
