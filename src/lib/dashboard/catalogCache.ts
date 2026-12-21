import type { DashboardSubjectNode } from "./analytics";

interface CacheEntry {
  expiresAt: number;
  subjects: DashboardSubjectNode[];
}

const DEFAULT_TTL_MS = 60 * 60 * 1000; // 60 minutes for static public NCERT catalog
const MAX_ENTRIES = 24;

const globalForCatalogCache = globalThis as typeof globalThis & {
  __mikaCurriculumCatalogCache?: Map<string, CacheEntry>;
};

const cacheStore: Map<string, CacheEntry> =
  globalForCatalogCache.__mikaCurriculumCatalogCache ?? new Map<string, CacheEntry>();

if (!globalForCatalogCache.__mikaCurriculumCatalogCache) {
  globalForCatalogCache.__mikaCurriculumCatalogCache = cacheStore;
}

function makeCacheKey(boardSlug: string, classNumber: number): string {
  return `${boardSlug.trim().toLowerCase()}:class:${classNumber}`;
}

/**
 * Bounded server-side TTL cache for public read-only curriculum catalog trees
 * (boards -> classes -> subjects -> chapters -> topics). Never stores
 * user-specific or authenticated private data.
 */
export async function getOrLoadCachedClassCurriculum(
  boardSlug: string,
  classNumber: number,
  loader: () => Promise<DashboardSubjectNode[]>,
  ttlMs: number = DEFAULT_TTL_MS
): Promise<{ subjects: DashboardSubjectNode[]; cacheHit: boolean }> {
  const key = makeCacheKey(boardSlug, classNumber);
  const now = Date.now();
  const existing = cacheStore.get(key);

  if (existing && existing.expiresAt > now) {
    return { subjects: existing.subjects, cacheHit: true };
  }

  const subjects = await loader();
  // Only cache non-empty verified catalog responses so transient DB errors don't stick
  if (subjects.length > 0) {
    if (cacheStore.size >= MAX_ENTRIES) {
      const oldestKey = cacheStore.keys().next().value;
      if (oldestKey) cacheStore.delete(oldestKey);
    }
    cacheStore.set(key, {
      expiresAt: now + ttlMs,
      subjects,
    });
  }

  return { subjects, cacheHit: false };
}

export function clearCurriculumCatalogCacheForTests(): void {
  cacheStore.clear();
}
