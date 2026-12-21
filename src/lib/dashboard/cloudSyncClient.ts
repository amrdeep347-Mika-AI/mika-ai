"use client";

import {
  enqueuePendingSyncEvent,
  readDeviceLearningState,
  removeSyncedPendingEvents,
} from "./learningTracker";
import type {
  CloudSyncStatus,
  StudentLearningEvent,
} from "@/lib/intelligence/learningEvents";

function createClientEventId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

/**
 * Best-effort cloud persistence for a single learning event.
 * Falls back cleanly to the local pending queue when offline or pre-migration.
 */
export async function syncLearningEventToCloud(
  userId: string,
  event: Omit<StudentLearningEvent, "client_event_id"> & {
    client_event_id?: string;
  }
): Promise<{ status: CloudSyncStatus; persisted: boolean }> {
  if (!userId) return { status: "local_only", persisted: false };

  const enriched: StudentLearningEvent = {
    ...event,
    client_event_id: event.client_event_id ?? createClientEventId(event.event_type),
  };

  try {
    const res = await fetch("/api/learning/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: enriched }),
    });

    if (res.status === 201) {
      return { status: "synced", persisted: true };
    }
    if (res.status === 202) {
      // Pre-migration local_only mode — keep cleanly in local queue for future backfill
      enqueuePendingSyncEvent(userId, enriched);
      return { status: "local_only", persisted: false };
    }
    enqueuePendingSyncEvent(userId, enriched);
    return { status: "local_only", persisted: false };
  } catch {
    enqueuePendingSyncEvent(userId, enriched);
    return { status: "local_only", persisted: false };
  }
}

/**
 * Flushes up to 25 queued offline/local learning events idempotently via
 * `(student_id, client_event_id)`. Safe to call on dashboard mount.
 */
export async function flushPendingLearningEvents(
  userId: string
): Promise<{ syncedCount: number; status: CloudSyncStatus }> {
  if (!userId) return { syncedCount: 0, status: "local_only" };
  const state = readDeviceLearningState(userId);
  const pending = state.pendingSyncEvents ?? [];
  if (pending.length === 0) {
    return { syncedCount: 0, status: "synced" };
  }

  const batch = pending.slice(0, 25);
  try {
    const res = await fetch("/api/learning/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events: batch }),
    });
    if (res.status === 201) {
      const json = (await res.json()) as {
        syncedCount?: number;
        syncedClientIds?: string[];
      };
      if (Array.isArray(json.syncedClientIds) && json.syncedClientIds.length > 0) {
        removeSyncedPendingEvents(userId, json.syncedClientIds);
      }
      return { syncedCount: json.syncedCount ?? batch.length, status: "synced" };
    }
    return { syncedCount: 0, status: "local_only" };
  } catch {
    return { syncedCount: 0, status: "local_only" };
  }
}
