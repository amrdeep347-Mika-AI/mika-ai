import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  findExistingTopicCompletion,
  StudentProgressRecord,
} from "@/lib/db/progress";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { readJsonBodyWithLimit } from "@/lib/security/request";

const MAX_PROGRESS_BODY_BYTES = 16 * 1024;

const progressCreateSchema = z
  .object({
    class_id: z.string().trim().min(1).max(120).optional(),
    subject_id: z.string().trim().min(1).max(120).optional(),
    chapter_id: z.string().trim().min(1).max(120).optional(),
    topic_id: z.string().trim().min(1).max(120).optional(),
    lesson_title: z.string().trim().min(1).max(200),
    score: z.number().int().min(0).max(200),
    total_questions: z.number().int().min(0).max(200),
    xp: z.number().int().min(0).max(1000),
    coins: z.number().int().min(0).max(1000),
  })
  .strict()
  .refine((data) => data.score <= data.total_questions, {
    message: "Score cannot exceed total_questions.",
    path: ["score"],
  });

export async function GET(request: Request) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const rate = checkRateLimit(`progress:get:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const { data, error } = await supabase
      .from("student_progress")
      .select(
        "id, student_id, class_id, subject_id, chapter_id, topic_id, lesson_title, score, total_questions, xp, coins, completed_at"
      )
      .eq("student_id", user.id)
      .order("completed_at", { ascending: false });

    if (error) {
      console.error("Failed to load student_progress:", error.message);
      return NextResponse.json(
        { success: false, error: "Unable to load progress." },
        { status: 500 }
      );
    }

    return NextResponse.json(data ?? []);
  } catch (err) {
    console.error("Unexpected GET /api/progress error:", err);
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
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const rate = checkRateLimit(`progress:post:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const bodyResult = await readJsonBodyWithLimit<Record<string, unknown>>(
      request,
      MAX_PROGRESS_BODY_BYTES
    );

    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    // Strip client-supplied ownership/audit fields before strict validation
    const raw = { ...bodyResult.data };
    delete raw.student_id;
    delete raw.user_id;
    delete raw.id;
    delete raw.completed_at;

    const parsed = progressCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid progress payload.",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 }
      );
    }

    let lookupQuery = supabase
      .from("student_progress")
      .select(
        "id, student_id, class_id, subject_id, chapter_id, topic_id, lesson_title, score, total_questions, xp, coins, completed_at"
      )
      .eq("student_id", user.id);

    if (parsed.data.class_id) {
      lookupQuery = lookupQuery.eq("class_id", parsed.data.class_id);
    }

    const { data: existingRows, error: lookupError } = await lookupQuery.order(
      "completed_at",
      { ascending: false }
    );

    if (lookupError) {
      console.error("Failed checking duplicate student_progress:", lookupError.message);
      return NextResponse.json(
        { success: false, error: "Unable to verify existing progress." },
        { status: 500 }
      );
    }

    const existing = findExistingTopicCompletion(
      (existingRows ?? []) as StudentProgressRecord[],
      parsed.data
    );

    if (existing) {
      const nextScore = Math.max(parsed.data.score, Number(existing.score || 0));
      const nextTotal = Math.max(
        parsed.data.total_questions,
        Number(existing.total_questions || 0)
      );

      if (
        nextScore > Number(existing.score || 0) ||
        nextTotal > Number(existing.total_questions || 0)
      ) {
        const { error: updateError } = await supabase
          .from("student_progress")
          .update({
            score: nextScore,
            total_questions: nextTotal,
          })
          .eq("id", existing.id)
          .eq("student_id", user.id);

        if (updateError) {
          console.error("Failed updating best score:", updateError.message);
          return NextResponse.json(
            { success: false, error: "Unable to update best score." },
            { status: 500 }
          );
        }
      }

      return NextResponse.json(
        {
          success: true,
          alreadyCompleted: true,
          duplicatePrevented: true,
          xpAwarded: 0,
          coinsAwarded: 0,
        },
        { status: 200 }
      );
    }

    const insertPayload = {
      ...parsed.data,
      student_id: user.id,
    };

    const { error } = await supabase
      .from("student_progress")
      .insert(insertPayload);

    if (error) {
      console.error("Failed to insert student_progress:", error.message);
      return NextResponse.json(
        { success: false, error: "Unable to save progress." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        alreadyCompleted: false,
        duplicatePrevented: false,
        xpAwarded: parsed.data.xp,
        coinsAwarded: parsed.data.coins,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Unexpected POST /api/progress error:", err);
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
