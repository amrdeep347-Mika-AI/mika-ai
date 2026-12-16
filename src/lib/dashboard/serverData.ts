import { getAuthenticatedUser } from "@/lib/supabase/server";
import type { StudentProfile } from "@/lib/db/students";
import type { StudentProgressRecord } from "@/lib/db/progress";
import { normalizeLessonLanguage } from "@/lib/curriculum/normalize";
import { CBSE_ACADEMIC_SESSIONS } from "@/lib/curriculum/cbseStreamMatrix";
import type {
  DashboardChapterNode,
  DashboardSubjectNode,
  DashboardTopicNode,
} from "./analytics";

export interface DashboardServerPayload {
  user: {
    id: string;
    email: string;
    avatarUrl: string | null;
    fullName: string | null;
  };
  profile: StudentProfile | null;
  progress: StudentProgressRecord[];
  academicSession: string;
  enrolledClassNumber: number;
  boardSlug: string;
  subjects: DashboardSubjectNode[];
  availableClassNumbers: number[];
}

type SupabaseClientType = Awaited<ReturnType<typeof getAuthenticatedUser>>["supabase"];

interface DbTopicRow {
  id: string;
  name: string;
  slug: string;
  name_hi?: string | null;
  topic_order?: number | null;
  difficulty?: string | null;
}

interface DbChapterRow {
  id: string;
  chapter_number?: number | null;
  name: string;
  slug?: string | null;
  name_hi?: string | null;
  description?: string | null;
  topics?: DbTopicRow[] | null;
}

interface DbSubjectRow {
  id: string;
  name: string;
  slug: string;
  name_hi?: string | null;
  subject_code?: string | null;
  category?: string | null;
  streams?: string[] | null;
  is_active?: boolean | null;
  chapters?: DbChapterRow[] | null;
}

export async function fetchClassCurriculumFromDb(
  supabase: SupabaseClientType,
  boardSlug: string,
  classNumber: number
): Promise<DashboardSubjectNode[]> {
  const { data: boardRow } = await supabase
    .from("boards")
    .select("id, slug")
    .eq("slug", boardSlug.toLowerCase())
    .maybeSingle();

  const boardId = boardRow?.id;
  const classQuery = supabase
    .from("classes")
    .select("id, class_number")
    .eq("class_number", classNumber);

  const { data: classRow } = boardId
    ? await classQuery.eq("board_id", boardId).maybeSingle()
    : await classQuery.limit(1).maybeSingle();

  if (!classRow?.id) {
    return [];
  }

  const { data: subjectRows, error } = await supabase
    .from("subjects")
    .select(
      `
        id,
        name,
        slug,
        name_hi,
        subject_code,
        category,
        streams,
        is_active,
        chapters (
          id,
          chapter_number,
          name,
          slug,
          name_hi,
          description,
          topics (
            id,
            name,
            slug,
            name_hi,
            topic_order,
            difficulty
          )
        )
      `
    )
    .eq("class_id", classRow.id)
    .order("name", { ascending: true });

  if (error || !Array.isArray(subjectRows)) {
    return [];
  }

  return (subjectRows as DbSubjectRow[])
    .filter((s) => s.is_active !== false)
    .map((subj) => {
      const chapters: DashboardChapterNode[] = (subj.chapters ?? [])
        .map((ch) => {
          const topics: DashboardTopicNode[] = (ch.topics ?? [])
            .map((t, idx) => ({
              id: t.id,
              name: t.name,
              slug: t.slug,
              nameHi: t.name_hi ?? null,
              topicOrder: Number(t.topic_order ?? idx + 1),
              difficulty: t.difficulty ?? null,
            }))
            .sort((a, b) => a.topicOrder - b.topicOrder || a.name.localeCompare(b.name));

          return {
            id: ch.id,
            chapterNumber: ch.chapter_number ?? null,
            name: ch.name,
            slug: ch.slug || ch.id,
            nameHi: ch.name_hi ?? null,
            description: ch.description ?? null,
            topics,
          };
        })
        .sort(
          (a, b) =>
            Number(a.chapterNumber ?? 999) - Number(b.chapterNumber ?? 999) ||
            a.name.localeCompare(b.name)
        );

      return {
        id: subj.id,
        name: subj.name,
        slug: subj.slug,
        nameHi: subj.name_hi ?? null,
        subjectCode: subj.subject_code ?? null,
        category: subj.category ?? null,
        streams: Array.isArray(subj.streams) ? subj.streams : [],
        chapters,
      };
    });
}

export async function loadDashboardServerData(): Promise<DashboardServerPayload | null> {
  const { user, supabase } = await getAuthenticatedUser();
  if (!user) {
    return null;
  }

  const [profileRes, progressRes, sessionRes, classesRes] = await Promise.all([
    supabase
      .from("student_profiles")
      .select("id, first_name, last_name, phone, board, class_number, teaching_language")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("student_progress")
      .select(
        "id, student_id, class_id, subject_id, chapter_id, topic_id, lesson_title, score, total_questions, xp, coins, completed_at"
      )
      .eq("student_id", user.id)
      .order("completed_at", { ascending: false }),
    supabase
      .from("academic_sessions")
      .select("code, is_default, is_active")
      .eq("is_active", true)
      .order("is_default", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("classes")
      .select("class_number")
      .order("class_number", { ascending: true }),
  ]);

  const rawProfile = profileRes.data;
  const profile: StudentProfile | null = rawProfile
    ? {
        id: rawProfile.id,
        first_name: rawProfile.first_name ?? "",
        last_name: rawProfile.last_name ?? "",
        phone: rawProfile.phone ?? "",
        board: rawProfile.board ?? "CBSE",
        class_number: Number(rawProfile.class_number ?? 6),
        teaching_language: normalizeLessonLanguage(rawProfile.teaching_language),
      }
    : null;

  const progress = Array.isArray(progressRes.data)
    ? (progressRes.data as StudentProgressRecord[])
    : [];

  const enrolledClassNumber =
    profile?.class_number && profile.class_number >= 1 && profile.class_number <= 12
      ? profile.class_number
      : 6;

  const boardSlug = (profile?.board || "CBSE").toLowerCase() === "cbse" ? "cbse" : "cbse";
  const subjects = await fetchClassCurriculumFromDb(
    supabase,
    boardSlug,
    enrolledClassNumber
  );

  const defaultSession =
    sessionRes.data?.code ||
    CBSE_ACADEMIC_SESSIONS.find((s) => s.isDefault)?.code ||
    "2025-26";

  const availableClassNumbers = Array.from(
    new Set(
      (classesRes.data ?? [])
        .map((c: { class_number?: number | null }) => Number(c.class_number))
        .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 12)
    )
  ).sort((a, b) => a - b);

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const avatarUrl =
    typeof metadata.avatar_url === "string"
      ? metadata.avatar_url
      : typeof metadata.picture === "string"
        ? metadata.picture
        : null;
  const fullName =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : null;

  return {
    user: {
      id: user.id,
      email: user.email ?? "",
      avatarUrl,
      fullName,
    },
    profile,
    progress,
    academicSession: defaultSession,
    enrolledClassNumber,
    boardSlug,
    subjects,
    availableClassNumbers:
      availableClassNumbers.length > 0
        ? availableClassNumbers
        : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  };
}
