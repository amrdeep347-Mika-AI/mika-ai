import { createServerClient } from "@supabase/ssr";
import { createClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component where setting cookies is a no-op;
            // proxy.ts handles refreshing session cookies on responses.
          }
        },
      },
    }
  );
}

function createSupabaseBearerClient(accessToken: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    }
  );
}

/**
 * Verifies the active user server-side against Supabase Auth.
 * Supports both HTTP-only SSR cookies and optional Bearer token headers.
 */
export async function getAuthenticatedUser(request?: Request): Promise<{
  user: User | null;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}> {
  const authHeader = request?.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const bearerSupabase = createSupabaseBearerClient(token);
      const { data, error } = await bearerSupabase.auth.getUser(token);
      if (!error && data.user) {
        return { user: data.user, supabase: bearerSupabase };
      }
      return { user: null, supabase: bearerSupabase };
    }
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return { user: null, supabase };
  }

  return { user: data.user, supabase };
}
