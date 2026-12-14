import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAiUsageSnapshot } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const configChecks = {
    supabasePublic: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseAdmin: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    geminiServer: Boolean(process.env.GEMINI_API_KEY),
  };

  let dbConnected = false;
  if (supabaseUrl && supabaseAnonKey) {
    try {
      const client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error } = await client.from("boards").select("id").limit(1);
      dbConnected = !error;
    } catch {
      dbConnected = false;
    }
  }

  const ok =
    configChecks.supabasePublic &&
    configChecks.supabaseAdmin &&
    configChecks.geminiServer &&
    dbConnected;

  const aiTelemetry = getAiUsageSnapshot();

  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      checks: {
        ...configChecks,
        databaseRead: dbConnected,
      },
      aiTelemetry: {
        requestsTotal: aiTelemetry.requestsTotal,
        requestsFailed: aiTelemetry.requestsFailed,
        cacheHits: aiTelemetry.cacheHits,
      },
    },
    { status: ok ? 200 : 503 }
  );
}
