import { NextRequest, NextResponse } from "next/server";
import { BILLING_ENABLED, getStudentEntitlements, PlanTierId } from "@/lib/billing/plans";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/security/rateLimit";

export async function GET(request: NextRequest) {
  const { user, supabase } = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rate = checkRateLimit(`billing:sub:${user.id}`, {
    limit: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate);
  }

  // Graceful read: returns free entitlements if Phase 3 billing schema isn't applied yet.
  const { data, error } = await supabase
    .from("subscriptions")
    .select("plan_tier, status, current_period_end, cancel_at_period_end")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({
      billingEnabled: BILLING_ENABLED,
      subscription: null,
      entitlements: getStudentEntitlements("free", "inactive"),
    });
  }

  const tier = (data?.plan_tier as PlanTierId | undefined) ?? "free";
  const status = data?.status ?? "inactive";

  return NextResponse.json({
    billingEnabled: BILLING_ENABLED,
    subscription: data ?? null,
    entitlements: getStudentEntitlements(tier, status),
  });
}
