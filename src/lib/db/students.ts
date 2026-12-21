import { supabase } from "@/lib/supabase";
import { LessonLanguage, normalizeLessonLanguage } from "@/lib/curriculum/normalize";
import {
  DEFAULT_STUDENT_TIMEZONE,
  normalizeStudentTimeZone,
} from "@/lib/time/studentCalendar";

export interface StudentProfile {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  board: string;
  class_number: number;
  teaching_language: LessonLanguage;
  timezone?: string;
  daily_revision_cap?: number;
}

export interface StudentProfileUpdate {
  first_name?: string;
  last_name?: string;
  phone?: string;
  board?: string;
  class_number?: number;
  teaching_language?: LessonLanguage;
  timezone?: string;
  daily_revision_cap?: number;
}

export interface SaveStudentProfileResult {
  ok: boolean;
  error?: string;
  /** True when Wave 4 preference columns (timezone, daily_revision_cap) were persisted to Supabase. */
  preferencesSynced?: boolean;
}

function isMissingWave4ColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    ((msg.includes("timezone") || msg.includes("daily_revision_cap")) &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

function clampRevisionCap(value: number): number {
  if (!Number.isFinite(value)) return 4;
  return Math.max(2, Math.min(8, Math.round(value)));
}

export async function getMyStudentProfile(): Promise<StudentProfile | null> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const [coreRes, prefsRes] = await Promise.all([
    supabase
      .from("student_profiles")
      .select("id, first_name, last_name, phone, board, class_number, teaching_language")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("student_profiles")
      .select("timezone, daily_revision_cap")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (coreRes.error || !coreRes.data) {
    return null;
  }

  const data = coreRes.data;
  const prefs = !prefsRes.error && prefsRes.data
    ? (prefsRes.data as { timezone?: string | null; daily_revision_cap?: number | null })
    : null;

  return {
    id: data.id,
    first_name: data.first_name ?? "",
    last_name: data.last_name ?? "",
    phone: data.phone ?? "",
    board: data.board ?? "CBSE",
    class_number: Number(data.class_number ?? 6),
    teaching_language: normalizeLessonLanguage(data.teaching_language),
    timezone: normalizeStudentTimeZone(prefs?.timezone, DEFAULT_STUDENT_TIMEZONE),
    daily_revision_cap:
      prefs?.daily_revision_cap !== null && prefs?.daily_revision_cap !== undefined
        ? clampRevisionCap(Number(prefs.daily_revision_cap))
        : 4,
  };
}

/**
 * Saves student profile fields to Supabase `student_profiles`.
 * When Wave 4 preference columns (`timezone`, `daily_revision_cap`) are provided,
 * persists them directly post-migration and automatically falls back to core
 * profile columns if the Wave 4 migration has not been applied yet (42703/PGRST204),
 * preserving seamless localStorage fallback without failing the profile save.
 */
export async function saveMyStudentProfile(
  updates: StudentProfileUpdate
): Promise<SaveStudentProfileResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Not authenticated." };
  }

  const corePayload: Record<string, unknown> = {
    id: user.id,
    ...(updates.first_name !== undefined ? { first_name: updates.first_name } : {}),
    ...(updates.last_name !== undefined ? { last_name: updates.last_name } : {}),
    ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
    ...(updates.board !== undefined ? { board: updates.board } : {}),
    ...(updates.class_number !== undefined ? { class_number: updates.class_number } : {}),
    ...(updates.teaching_language !== undefined
      ? { teaching_language: updates.teaching_language }
      : {}),
    updated_at: new Date().toISOString(),
  };

  const wave4Prefs: Record<string, unknown> = {};
  if (updates.timezone !== undefined) {
    wave4Prefs.timezone = normalizeStudentTimeZone(
      updates.timezone,
      DEFAULT_STUDENT_TIMEZONE
    );
  }
  if (updates.daily_revision_cap !== undefined) {
    wave4Prefs.daily_revision_cap = clampRevisionCap(updates.daily_revision_cap);
  }

  const hasWave4Prefs = Object.keys(wave4Prefs).length > 0;
  const fullPayload = hasWave4Prefs ? { ...corePayload, ...wave4Prefs } : corePayload;

  const { error } = await supabase
    .from("student_profiles")
    .upsert(fullPayload, { onConflict: "id" });

  if (!error) {
    return { ok: true, preferencesSynced: hasWave4Prefs };
  }

  // Pre-migration graceful fallback: retry core profile fields only
  if (hasWave4Prefs && isMissingWave4ColumnError(error)) {
    const coreOnlyKeys = Object.keys(corePayload).filter(
      (k) => k !== "id" && k !== "updated_at"
    );
    if (coreOnlyKeys.length === 0) {
      // Caller only updated timezone/daily_revision_cap before migration; localStorage holds it safely
      return { ok: true, preferencesSynced: false };
    }
    const { error: fallbackError } = await supabase
      .from("student_profiles")
      .upsert(corePayload, { onConflict: "id" });
    if (fallbackError) {
      return { ok: false, error: fallbackError.message, preferencesSynced: false };
    }
    return { ok: true, preferencesSynced: false };
  }

  return { ok: false, error: error.message, preferencesSynced: false };
}

/**
 * Lightweight preference sync helper used when changing timezone or
 * daily_revision_cap in Profile & Settings. Safely no-ops on pre-migration
 * schemas while keeping localStorage authoritative as fallback.
 */
export async function saveStudentLearningPreferences(prefs: {
  timezone?: string;
  daily_revision_cap?: number;
}): Promise<SaveStudentProfileResult> {
  return saveMyStudentProfile(prefs);
}
