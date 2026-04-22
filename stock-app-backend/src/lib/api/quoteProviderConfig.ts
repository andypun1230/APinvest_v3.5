// timeout tuning
// Keep the provider timing values centralized so the quote pipeline can be
// adjusted without changing route behavior or scattering numbers everywhere.

export const QUOTE_CACHE_TTL_MS = 45 * 1000;
export const STALE_QUOTE_RETENTION_MS = 10 * 60 * 1000;

export const QUOTE_PRIMARY_TIMEOUT_MS = 2500;
export const QUOTE_FALLBACK_TIMEOUT_MS = 2500;

export const DETAIL_SEARCH_TIMEOUT_MS = 5000;
export const DETAIL_PROFILE_TIMEOUT_MS = 6500;
export const DETAIL_NEWS_TIMEOUT_MS = 7000;
export const DETAIL_PERFORMANCE_TIMEOUT_MS = 8000;

export const DETAIL_CANDLES_PRIMARY_TIMEOUT_MS = 5000;
export const DETAIL_CANDLES_FALLBACK_TIMEOUT_MS = 4000;
