import { supabase } from "@/lib/supabase";
import { LessonLanguage, normalizeLessonLanguage } from "@/lib/curriculum/normalize";

export interface StudentProfile {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  board: string;
  class_number: number;
  teaching_language: LessonLanguage;
}

export interface StudentProfileUpdate {
  first_name?: string;
  last_name?: string;
  phone?: string;
  board?: string;
  class_number?: number;
  teaching_language?: LessonLanguage;
}

export async function getMyStudentProfile(): Promise<StudentProfile | null> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data, error } = await supabase
    .from("student_profiles")
    .select("id, first_name, last_name, phone, board, class_number, teaching_language")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    first_name: data.first_name ?? "",
    last_name: data.last_name ?? "",
    phone: data.phone ?? "",
    board: data.board ?? "CBSE",
    class_number: Number(data.class_number ?? 6),
    teaching_language: normalizeLessonLanguage(data.teaching_language),
  };
}

export async function saveMyStudentProfile(
  updates: StudentProfileUpdate
): Promise<{ ok: boolean; error?: string }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Not authenticated." };
  }

  const payload = {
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

  const { error } = await supabase
    .from("student_profiles")
    .upsert(payload, { onConflict: "id" });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
