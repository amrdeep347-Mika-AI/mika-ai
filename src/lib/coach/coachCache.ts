export interface CachedCoachNarrative {
  greeting: string;
  todayFocusSummary: string;
  strengthSpotlight: string;
  growthAreaCoaching: string;
  planAdjustmentNote: string;
}

interface CachedBriefingEntry {
  expiresAt: number;
  narrative: CachedCoachNarrative;
}

const BRIEFING_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours per (user, date, lang, fingerprint)
const MAX_CACHED_BRIEFINGS = 400;

const globalForCoachCache = globalThis as typeof globalThis & {
  __mikaCoachBriefingCache?: Map<string, CachedBriefingEntry>;
};

const briefingCache: Map<string, CachedBriefingEntry> =
  globalForCoachCache.__mikaCoachBriefingCache ?? new Map();

if (!globalForCoachCache.__mikaCoachBriefingCache) {
  globalForCoachCache.__mikaCoachBriefingCache = briefingCache;
}

export function getCachedCoachBriefing(
  cacheKey: string
): CachedCoachNarrative | null {
  const cached = briefingCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.narrative;
  }
  return null;
}

export function setCachedCoachBriefing(
  cacheKey: string,
  narrative: CachedCoachNarrative
): void {
  if (briefingCache.size >= MAX_CACHED_BRIEFINGS) {
    const oldest = briefingCache.keys().next().value;
    if (oldest) briefingCache.delete(oldest);
  }
  briefingCache.set(cacheKey, {
    expiresAt: Date.now() + BRIEFING_CACHE_TTL_MS,
    narrative,
  });
}

export function clearCoachBriefingCacheForTests(): void {
  briefingCache.clear();
}
