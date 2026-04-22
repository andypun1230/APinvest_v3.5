type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightLoaders = new Map<string, Promise<unknown>>();

function deleteExpiredEntries() {
  const now = Date.now();

  for (const [key, entry] of responseCache.entries()) {
    if (entry.expiresAt <= now) {
      responseCache.delete(key);
    }
  }
}

export function getCachedData<T>(cacheKey: string): T | null {
  deleteExpiredEntries();

  const entry = responseCache.get(cacheKey);
  if (!entry) {
    return null;
  }

  return entry.value as T;
}

export function setCachedData<T>(cacheKey: string, value: T, ttlMs: number): T {
  responseCache.set(cacheKey, {
    value,
    expiresAt: Date.now() + ttlMs,
  });

  return value;
}

/*
 * Shared in-memory cache used for overview, rankings, and stock summaries.
 * It also deduplicates the in-flight work so repeat requests do not rebuild
 * the same expensive response in parallel.
 */
export async function getOrCreateCachedData<T>(
  cacheKey: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const cached = getCachedData<T>(cacheKey);
  if (cached) {
    return cached;
  }

  const existingLoader = inFlightLoaders.get(cacheKey);
  if (existingLoader) {
    return (await existingLoader) as T;
  }

  const loadPromise = (async () => {
    try {
      const value = await loader();
      return setCachedData(cacheKey, value, ttlMs);
    } finally {
      inFlightLoaders.delete(cacheKey);
    }
  })();

  inFlightLoaders.set(cacheKey, loadPromise);
  return (await loadPromise) as T;
}
