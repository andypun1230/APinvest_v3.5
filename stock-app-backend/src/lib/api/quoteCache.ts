import {
  QUOTE_CACHE_TTL_MS,
  STALE_QUOTE_RETENTION_MS,
} from './quoteProviderConfig';

const DEFAULT_QUOTE_TTL_MS = QUOTE_CACHE_TTL_MS;
const MAX_CACHE_SIZE = 250;

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
  staleExpiresAt: number;
};

const quoteCache = new Map<string, CacheEntry<unknown>>();
const inFlightQuoteRequests = new Map<string, Promise<unknown>>();

function clearExpiredEntries() {
  const now = Date.now();

  for (const [key, entry] of quoteCache.entries()) {
    if (entry.staleExpiresAt <= now) {
      quoteCache.delete(key);
    }
  }
}

function trimCacheIfNeeded() {
  if (quoteCache.size <= MAX_CACHE_SIZE) {
    return;
  }

  const oldestKeys = [...quoteCache.entries()]
    .sort((a, b) => a[1].expiresAt - b[1].expiresAt)
    .slice(0, quoteCache.size - MAX_CACHE_SIZE)
    .map(([key]) => key);

  oldestKeys.forEach((key) => quoteCache.delete(key));
}

export function getCachedQuoteState<T>(cacheKey: string) {
  clearExpiredEntries();

  const entry = quoteCache.get(cacheKey);
  if (!entry) {
    return null;
  }

  return {
    value: entry.value as T,
    expiresAt: entry.expiresAt,
    isStale: entry.expiresAt <= Date.now(),
  };
}

export function getCachedQuote<T>(cacheKey: string): T | null {
  const state = getCachedQuoteState<T>(cacheKey);

  if (!state || state.isStale) {
    return null;
  }

  return state.value;
}

export function setCachedQuote<T>(
  cacheKey: string,
  value: T,
  ttlMs = DEFAULT_QUOTE_TTL_MS
): T {
  quoteCache.set(cacheKey, {
    value,
    expiresAt: Date.now() + ttlMs,
    staleExpiresAt: Date.now() + ttlMs + STALE_QUOTE_RETENTION_MS,
  });
  trimCacheIfNeeded();
  return value;
}

/*
 * Reuse the same promise when several screens ask for the same symbol at once.
 * This keeps duplicate requests from piling up during tab switches or refreshes.
 */
export async function getOrCreateCachedQuote<T>(
  cacheKey: string,
  loader: () => Promise<T | null>,
  ttlMs = DEFAULT_QUOTE_TTL_MS
): Promise<T | null> {
  const cached = getCachedQuote<T>(cacheKey);
  if (cached) {
    return cached;
  }

  const existingPromise = inFlightQuoteRequests.get(cacheKey);
  if (existingPromise) {
    return (await existingPromise) as T | null;
  }

  const requestPromise = (async () => {
    try {
      const freshValue = await loader();
      if (freshValue) {
        setCachedQuote(cacheKey, freshValue, ttlMs);
      }
      return freshValue;
    } finally {
      inFlightQuoteRequests.delete(cacheKey);
    }
  })();

  inFlightQuoteRequests.set(cacheKey, requestPromise);

  return (await requestPromise) as T | null;
}

export async function getOrCreateQuoteRequest<T>(
  cacheKey: string,
  loader: () => Promise<T>
): Promise<T> {
  const existingPromise = inFlightQuoteRequests.get(cacheKey);
  if (existingPromise) {
    return (await existingPromise) as T;
  }

  const requestPromise = (async () => {
    try {
      return await loader();
    } finally {
      inFlightQuoteRequests.delete(cacheKey);
    }
  })();

  inFlightQuoteRequests.set(cacheKey, requestPromise);
  return (await requestPromise) as T;
}
