import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { fetchClassCurriculumFromDb } from "@/lib/dashboard/serverData";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rateLimit";

export async function GET(request: Request) {
  try {
    const { user, supabase } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`dashboard:curriculum:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate);
    }

    const url = new URL(request.url);
    const rawClass = Number(url.searchParams.get("classNumber") ?? "6");
    if (!Number.isInteger(rawClass) || rawClass < 1 || rawClass > 12) {
      return NextResponse.json({ error: "Invalid classNumber" }, { status: 400 });
    }

    const subjects = await fetchClassCurriculumFromDb(supabase, "cbse", rawClass);
    return NextResponse.json({ classNumber: rawClass, subjects });
  } catch (err) {
    console.warn("Dashboard curriculum lookup warning:", err);
    return NextResponse.json(
      { error: "Unable to load curriculum." },
      { status: 500 }
    );
  }
}
