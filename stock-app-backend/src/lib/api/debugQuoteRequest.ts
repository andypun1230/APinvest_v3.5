import {
  fetchQuoteSnapshotDetailed,
  QuoteSnapshotDetailedResult,
  RateLimitHeaders,
} from './quoteSnapshot';
import {
  QUOTE_CACHE_TTL_MS,
  QUOTE_FALLBACK_TIMEOUT_MS,
  QUOTE_PRIMARY_TIMEOUT_MS,
} from './quoteProviderConfig';

export type DebugProviderDiagnostics = QuoteSnapshotDetailedResult['providerDiagnostics'];

export type DebugQuoteResponse = {
  symbol: string;
  source: 'live' | 'cache' | 'mixed';
  partial: boolean;
  quote: QuoteSnapshotDetailedResult['quote'];
  providerDiagnostics: DebugProviderDiagnostics;
  rateLimitHeaders: RateLimitHeaders;
  parallelMode: boolean;
  winner: 'finnhub' | 'yahoo' | null;
  usedStaleCache: boolean;
  bothProvidersFailed: boolean;
  bothFailedErrors: string[];
};

// DEBUG MODE ONLY
// Reuse the shared quote pipeline so diagnosis reflects the same live/cache
// behavior as the real routes, with only the response wrapper changed.
export async function debugQuoteRequest(options: {
  route: string;
  symbol: string;
  timeoutMs?: number;
  fallbackTimeoutMs?: number;
  ttlMs?: number;
}) {
  const result = await fetchQuoteSnapshotDetailed(options.symbol, {
    allowFallback: true,
    timeoutMs: options.timeoutMs ?? QUOTE_PRIMARY_TIMEOUT_MS,
    retries: 0,
    fallbackTimeoutMs: options.fallbackTimeoutMs ?? QUOTE_FALLBACK_TIMEOUT_MS,
    fallbackRetries: 0,
    ttlMs: options.ttlMs ?? QUOTE_CACHE_TTL_MS,
    routeLabel: options.route,
    parallelProviders: true,
  });

  return {
    symbol: options.symbol,
    source:
      result.source === 'stale-cache'
        ? 'cache'
        : result.parallelMode && result.winner === 'yahoo'
        ? 'mixed'
        : result.source,
    partial: result.partial,
    quote: result.quote,
    providerDiagnostics: result.providerDiagnostics,
    rateLimitHeaders: result.rateLimitHeaders,
    parallelMode: result.parallelMode,
    winner: result.winner,
    usedStaleCache: result.usedStaleCache,
    bothProvidersFailed: result.bothFailedErrors.length > 0,
    bothFailedErrors: result.bothFailedErrors,
  } as DebugQuoteResponse;
}

export function buildDebugRouteResponse<T>(options: {
  route: string;
  symbol: string;
  source: 'live' | 'cache' | 'mixed';
  partial: boolean;
  timingMs: number;
  providerDiagnostics: DebugProviderDiagnostics;
  rateLimitHeaders: RateLimitHeaders;
  parallelMode: boolean;
  winner: 'finnhub' | 'yahoo' | null;
  usedStaleCache: boolean;
  bothProvidersFailed: boolean;
  bothFailedErrors: string[];
  data: T;
}) {
  return {
    debug: true,
    symbol: options.symbol,
    route: options.route,
    source: options.source,
    partial: options.partial,
    timingMs: options.timingMs,
    parallelMode: options.parallelMode,
    winner: options.winner,
    usedStaleCache: options.usedStaleCache,
    bothProvidersFailed: options.bothProvidersFailed,
    bothFailedErrors: options.bothFailedErrors,
    providerDiagnostics: options.providerDiagnostics,
    rateLimitHeaders: options.rateLimitHeaders,
    data: options.data,
  };
}

export function logDebugRouteSummary(options: {
  route: string;
  symbol: string;
  source: 'live' | 'cache' | 'mixed';
  partial: boolean;
  timingMs: number;
  parallelMode: boolean;
  winner: 'finnhub' | 'yahoo' | null;
  usedStaleCache: boolean;
  bothProvidersFailed: boolean;
}) {
  console.log('[DEBUG MODE ONLY] Route diagnostic summary', {
    route: options.route,
    symbol: options.symbol,
    source: options.source,
    partial: options.partial,
    timingMs: options.timingMs,
    parallelMode: options.parallelMode,
    winner: options.winner,
    usedStaleCache: options.usedStaleCache,
    bothProvidersFailed: options.bothProvidersFailed,
  });
}
