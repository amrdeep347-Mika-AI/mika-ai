import { supabase } from "./supabase";

export interface SignUpMetadata {
  first_name?: string;
  last_name?: string;
  full_name?: string;
  phone?: string;
}

export async function signUp(
  email: string,
  password: string,
  metadata?: SignUpMetadata
) {
  const emailRedirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback?next=/onboarding`
      : undefined;

  return await supabase.auth.signUp({
    email,
    password,
    options: {
      ...(metadata ? { data: metadata } : {}),
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
    },
  });
}

export async function signIn(email: string, password: string) {
  return await supabase.auth.signInWithPassword({
    email,
    password,
  });
}

export async function signInWithGoogle() {
  return await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
    },
  });
}

export async function signOut() {
  return await supabase.auth.signOut();
}

export async function resetPassword(email: string) {
  return await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
  });
}

export async function getCurrentUser() {
  return await supabase.auth.getUser();
}