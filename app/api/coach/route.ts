import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { generateStructuredGeminiJson } from "@/lib/ai/provider";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";
import { readJsonBodyWithLimit } from "@/lib/security/request";
import { buildDeterministicCoachBriefing } from "@/lib/coach/deterministicCoach";
import {
  buildStudyCoachPrompt,
  coachApiRequestSchema,
  geminiCoachNarrativeSchema,
} from "@/lib/coach/coachPrompt";
import {
  getCachedCoachBriefing,
  setCachedCoachBriefing,
} from "@/lib/coach/coachCache";

export const maxDuration = 30;

const MAX_COACH_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const bodyResult = await readJsonBodyWithLimit<Record<string, unknown>>(
      request,
      MAX_COACH_BODY_BYTES
    );
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, error: bodyResult.error },
        { status: bodyResult.status }
      );
    }

    const parsed = coachApiRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid coach request payload.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const { mode, language, profileFingerprint, question, factSheet } =
      parsed.data;

    if (mode === "question" && (!question || question.trim().length < 2)) {
      return NextResponse.json(
        { success: false, error: "A coaching question is required." },
        { status: 400 }
      );
    }

    // Serve cached daily briefing immediately with zero Gemini spend
    const cacheKey = `${user.id}:${factSheet.studentDateKey}:${language}:${profileFingerprint}`;
    if (mode === "briefing") {
      const cached = getCachedCoachBriefing(cacheKey);
      if (cached) {
        return NextResponse.json({
          success: true,
          source: "cache",
          language,
          narrative: cached,
        });
      }
    }

    // Rate-limit live Gemini synthesis separately for briefing vs interactive Q&A
    const rate = checkRateLimit(
      `coach:${mode}:${user.id}`,
      mode === "question"
        ? { limit: 10, windowMs: 60 * 60_000 }
        : { limit: 12, windowMs: 60 * 60_000 }
    );
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const deterministic = buildDeterministicCoachBriefing({
      factSheet,
      language,
      todayBlocks: [],
      weeklyPlan: [],
      question,
    });

    try {
      const prompt = buildStudyCoachPrompt({
        factSheet,
        language,
        mode,
        question,
      });

      const aiNarrative = await generateStructuredGeminiJson({
        taskName: mode === "question" ? "wave4_coach_qa" : "wave4_coach_briefing",
        prompt,
        schema: geminiCoachNarrativeSchema,
        model: "gemini-2.5-flash",
        temperature: 0.35,
        timeoutMs: 10_000,
        totalBudgetMs: 18_000,
        retries: 0,
      });

      const cleanNarrative = {
        greeting: aiNarrative.greeting,
        todayFocusSummary: aiNarrative.todayFocusSummary,
        strengthSpotlight: aiNarrative.strengthSpotlight,
        growthAreaCoaching: aiNarrative.growthAreaCoaching,
        planAdjustmentNote: aiNarrative.planAdjustmentNote,
        ...(mode === "question"
          ? { coachAnswer: aiNarrative.coachAnswer || deterministic.coachAnswer }
          : {}),
      };

      if (mode === "briefing") {
        setCachedCoachBriefing(cacheKey, cleanNarrative);
      }

      return NextResponse.json({
        success: true,
        source: "gemini",
        language,
        narrative: cleanNarrative,
      });
    } catch (aiErr) {
      console.warn(
        "[Coach] Gemini synthesis unavailable, returning deterministic coaching:",
        aiErr instanceof Error ? aiErr.message : "unknown"
      );
      return NextResponse.json({
        success: true,
        source: "deterministic_fallback",
        language,
        narrative: {
          greeting: deterministic.greeting,
          todayFocusSummary: deterministic.todayFocusSummary,
          strengthSpotlight: deterministic.strengthSpotlight,
          growthAreaCoaching: deterministic.growthAreaCoaching,
          planAdjustmentNote: deterministic.planAdjustmentNote,
          ...(mode === "question"
            ? { coachAnswer: deterministic.coachAnswer }
            : {}),
        },
      });
    }
  } catch (err) {
    console.error("Unexpected POST /api/coach error:", err);
    return NextResponse.json(
      { success: false, error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
