/**
 * Shared canonical domain contracts for Wave 4 student learning events and goals.
 * Used identically by client state, server loaders, API routes, and Postgres schema.
 */

export type LearningEventType =
  | "quiz_attempt"
  | "spaced_review"
  | "mistake_recorded"
  | "mistake_resolved"
  | "study_session"
  | "strategy_feedback";

export interface StudentLearningEvent {
  id?: string;
  student_id?: string;
  client_event_id?: string | null;
  concept_key: string;
  class_number: number;
  subject_slug: string;
  chapter_slug: string;
  topic_slug: string;
  event_type: LearningEventType;
  score?: number | null;
  total_questions?: number | null;
  accuracy_pct?: number | null;
  had_high_confidence_miss?: boolean;
  duration_seconds?: number | null;
  metadata?: Record<string, unknown>;
  occurred_at: string;
  created_at?: string;
}

export type LearningGoalType =
  | "daily_topics"
  | "weekly_days"
  | "weekly_topics"
  | "chapter_mastery"
  | "subject_target"
  | "personal_milestone";

export type LearningGoalStatus = "active" | "completed" | "archived";

export interface StudentLearningGoalRecord {
  id: string;
  student_id?: string;
  goal_type: LearningGoalType;
  title: string;
  target_value: number;
  class_number?: number | null;
  subject_slug?: string | null;
  chapter_slug?: string | null;
  milestone_rule_key?: string | null;
  target_date?: string | null;
  status: LearningGoalStatus;
  created_at: string;
  updated_at?: string;
  completed_at?: string | null;
}

export type CloudSyncStatus = "synced" | "local_only" | "syncing";
