import { finnhubRequestDetailed } from '../finnhub';
import { fetchYahooChart } from '../providers/yahoo';
import {
  getCachedQuote,
  getCachedQuoteState,
  getOrCreateQuoteRequest,
  setCachedQuote,
} from './quoteCache';
import {
  QUOTE_CACHE_TTL_MS,
  QUOTE_FALLBACK_TIMEOUT_MS,
  QUOTE_PRIMARY_TIMEOUT_MS,
} from './quoteProviderConfig';
import { EXTERNAL_API_TRANSPORT } from '../http/externalApiClient';

export type QuoteSnapshot = {
  ticker: string;
  price: number;
  changePercent: number;
};

export type QuoteFailureType =
  | 'timeout'
  | 'rate-limit'
  | 'network/socket error'
  | 'empty response'
  | 'unknown error';

export type RateLimitHeaders = {
  limit?: string | null;
  remaining?: string | null;
  reset?: string | null;
  retryAfter?: string | null;
};

export type QuoteProviderDiagnostic = {
  provider: 'finnhub' | 'yahoo';
  endpoint: string;
  transport?: string;
  success: boolean;
  status?: number;
  durationMs: number;
  startedAt: string;
  endedAt: string;
  fromCache: boolean;
  error?: string;
  failureType?: QuoteFailureType;
  headers?: RateLimitHeaders;
};

export type QuoteSnapshotDetailedResult = {
  quote: QuoteSnapshot | null;
  source: 'cache' | 'live' | 'stale-cache';
  partial: boolean;
  fromCache: boolean;
  usedStaleCache: boolean;
  parallelMode: boolean;
  winner: 'finnhub' | 'yahoo' | null;
  providerDiagnostics: {
    primary: QuoteProviderDiagnostic;
    fallback?: QuoteProviderDiagnostic;
  };
  rateLimitHeaders: RateLimitHeaders;
  bothFailedErrors: string[];
};

type FetchQuoteSnapshotOptions = {
  ttlMs?: number;
  allowFallback?: boolean;
  timeoutMs?: number;
  retries?: number;
  fallbackTimeoutMs?: number;
  fallbackRetries?: number;
  routeLabel?: string;
  parallelProviders?: boolean;
};
export type { FetchQuoteSnapshotOptions };

type DirectQuoteFetchOptions = {
  timeoutMs?: number;
  retries?: number;
};

type ProviderResult = {
  quote: QuoteSnapshot | null;
  diagnostic: QuoteProviderDiagnostic;
};

function buildQuoteSnapshot(
  ticker: string,
  price: unknown,
  changePercent: unknown
): QuoteSnapshot | null {
  if (typeof price !== 'number' || Number.isNaN(price)) {
    return null;
  }

  return {
    ticker: ticker.toUpperCase(),
    price,
    changePercent:
      typeof changePercent === 'number' && !Number.isNaN(changePercent) ? changePercent : 0,
  };
}

function extractRateLimitHeaders(headers?: Headers): RateLimitHeaders {
  if (!headers) {
    return {};
  }

  return {
    limit: headers.get('x-ratelimit-limit'),
    remaining: headers.get('x-ratelimit-remaining'),
    reset: headers.get('x-ratelimit-reset'),
    retryAfter: headers.get('retry-after'),
  };
}

function classifyFailure(error: unknown, status?: number): QuoteFailureType {
  if (status === 429) {
    return 'rate-limit';
  }

  const message = String((error as any)?.message || error || '').toLowerCase();

  if (message.includes('timed out') || message.includes('abort')) {
    return 'timeout';
  }

  if (
    message.includes('socket') ||
    message.includes('econnreset') ||
    message.includes('und_err_socket') ||
    message.includes('fetch failed') ||
    message.includes('network')
  ) {
    return 'network/socket error';
  }

  if (message.includes('empty response') || message.includes('no data')) {
    return 'empty response';
  }

  return 'unknown error';
}

function logQuoteProviderResult(
  routeLabel: string,
  symbol: string,
  diagnostic: QuoteProviderDiagnostic,
  options: {
    parallelMode: boolean;
    winner?: 'finnhub' | 'yahoo' | null;
    resultSource?: 'cache' | 'live' | 'stale-cache';
  }
) {
  console.log('[QUOTE PIPELINE]', {
    route: routeLabel,
    symbol,
    provider: diagnostic.provider,
    endpoint: diagnostic.endpoint,
    transport: diagnostic.transport,
    durationMs: diagnostic.durationMs,
    fromCache: diagnostic.fromCache,
    resultSource: options.resultSource || 'live',
    parallelMode: options.parallelMode,
    winner: options.winner || null,
    success: diagnostic.success,
    status: diagnostic.status,
    headers: diagnostic.headers,
    failureType: diagnostic.failureType,
    error: diagnostic.error,
  });
}

function buildNoDataDiagnostic(
  provider: 'finnhub' | 'yahoo',
  endpoint: string,
  startedAt: string,
  durationMs: number,
  status?: number,
  headers?: RateLimitHeaders
): QuoteProviderDiagnostic {
  return {
    provider,
    endpoint,
    transport: EXTERNAL_API_TRANSPORT,
    success: false,
    status,
    durationMs,
    startedAt,
    endedAt: new Date().toISOString(),
    fromCache: false,
    error: `${provider} quote returned no data`,
    failureType: 'empty response',
    headers,
  };
}

async function fetchFinnhubQuoteDetailed(
  ticker: string,
  options: DirectQuoteFetchOptions = {}
): Promise<ProviderResult> {
  const { timeoutMs = QUOTE_PRIMARY_TIMEOUT_MS, retries = 0 } = options;
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();

  try {
    const response = await finnhubRequestDetailed(
      'quote',
      { symbol: ticker },
      { timeoutMs, retries }
    );
    const durationMs = Date.now() - startedMs;
    const headers = extractRateLimitHeaders(new Headers(response.headers));
    const payload = response.data;
    const quote = buildQuoteSnapshot(ticker, payload?.c, payload?.dp);

    if (!quote) {
      return {
        quote: null,
        diagnostic: buildNoDataDiagnostic(
          'finnhub',
          'quote',
          startedAt,
          durationMs,
          response.status,
          headers
        ),
      };
    }

    return {
      quote,
      diagnostic: {
        provider: 'finnhub',
        endpoint: 'quote',
        transport: EXTERNAL_API_TRANSPORT,
        success: true,
        status: response.status,
        durationMs,
        startedAt,
        endedAt: new Date().toISOString(),
        fromCache: false,
        headers,
      },
    };
  } catch (error) {
    return {
      quote: null,
      diagnostic: {
        provider: 'finnhub',
        endpoint: 'quote',
        transport: EXTERNAL_API_TRANSPORT,
        success: false,
        durationMs: Date.now() - startedMs,
        startedAt,
        endedAt: new Date().toISOString(),
        fromCache: false,
        error: String((error as any)?.message || 'Finnhub quote request failed'),
        failureType: classifyFailure(error),
        headers: {},
      },
    };
  }
}

async function fetchYahooQuoteDetailed(
  ticker: string,
  options: DirectQuoteFetchOptions = {}
): Promise<ProviderResult> {
  const { timeoutMs = QUOTE_FALLBACK_TIMEOUT_MS, retries = 0 } = options;
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();

  try {
    const response = await fetchYahooChart(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        ticker
      )}?interval=1d&range=5d`,
      {
        timeoutMs,
        retries,
      }
    );
    const durationMs = Date.now() - startedMs;
    const data = response.data;
    const result = data?.chart?.result?.[0];
    const closes = (result?.indicators?.quote?.[0]?.close || []).filter(
      (value: unknown) => typeof value === 'number'
    ) as number[];

    const latestPrice =
      typeof result?.meta?.regularMarketPrice === 'number'
        ? result.meta.regularMarketPrice
        : closes[closes.length - 1];
    const previousClose =
      typeof result?.meta?.previousClose === 'number'
        ? result.meta.previousClose
        : closes.length > 1
        ? closes[closes.length - 2]
        : null;

    if (
      typeof latestPrice !== 'number' ||
      typeof previousClose !== 'number' ||
      previousClose <= 0
    ) {
      return {
        quote: null,
        diagnostic: buildNoDataDiagnostic('yahoo', 'chart', startedAt, durationMs, response.status),
      };
    }

    return {
      quote: buildQuoteSnapshot(
        ticker,
        latestPrice,
        ((latestPrice - previousClose) / previousClose) * 100
      ),
      diagnostic: {
        provider: 'yahoo',
        endpoint: 'chart',
        transport: EXTERNAL_API_TRANSPORT,
        success: true,
        status: response.status,
        durationMs,
        startedAt,
        endedAt: new Date().toISOString(),
        fromCache: false,
      },
    };
  } catch (error) {
    return {
      quote: null,
      diagnostic: {
        provider: 'yahoo',
        endpoint: 'chart',
        transport: EXTERNAL_API_TRANSPORT,
        success: false,
        durationMs: Date.now() - startedMs,
        startedAt,
        endedAt: new Date().toISOString(),
        fromCache: false,
        error: String((error as any)?.message || 'Yahoo quote request failed'),
        failureType: classifyFailure(error),
      },
    };
  }
}

export async function fetchFallbackQuoteSnapshot(
  ticker: string,
  options: DirectQuoteFetchOptions = {}
): Promise<QuoteSnapshot | null> {
  const result = await fetchYahooQuoteDetailed(ticker, options);
  return result.quote;
}

export async function fetchPrimaryQuoteSnapshot(
  ticker: string,
  options: DirectQuoteFetchOptions = {}
): Promise<QuoteSnapshot | null> {
  const result = await fetchFinnhubQuoteDetailed(ticker, options);
  return result.quote;
}

function buildCacheDiagnostic(symbol: string): QuoteSnapshotDetailedResult {
  const now = new Date().toISOString();
  return {
    quote: getCachedQuote<QuoteSnapshot>(`quote:${symbol}`),
    source: 'cache',
    partial: false,
    fromCache: true,
    usedStaleCache: false,
    parallelMode: false,
    winner: null,
    providerDiagnostics: {
      primary: {
        provider: 'finnhub',
        endpoint: 'quote',
        transport: EXTERNAL_API_TRANSPORT,
        success: true,
        durationMs: 0,
        startedAt: now,
        endedAt: now,
        fromCache: true,
      },
    },
    rateLimitHeaders: {},
    bothFailedErrors: [],
  };
}

function buildQuoteDiagnosticResult(options: {
  quote: QuoteSnapshot | null;
  source: 'cache' | 'live' | 'stale-cache';
  partial: boolean;
  fromCache: boolean;
  usedStaleCache: boolean;
  parallelMode: boolean;
  winner: 'finnhub' | 'yahoo' | null;
  primary: QuoteProviderDiagnostic;
  fallback?: QuoteProviderDiagnostic;
  bothFailedErrors?: string[];
}) {
  return {
    quote: options.quote,
    source: options.source,
    partial: options.partial,
    fromCache: options.fromCache,
    usedStaleCache: options.usedStaleCache,
    parallelMode: options.parallelMode,
    winner: options.winner,
    providerDiagnostics: {
      primary: options.primary,
      fallback: options.fallback,
    },
    rateLimitHeaders: options.primary.headers || {},
    bothFailedErrors: options.bothFailedErrors || [],
  };
}

// parallel provider fix
// Keep original route behavior while replacing the sequential fallback for
// quote snapshots with a cache-first, parallel-provider race.
export async function fetchQuoteSnapshotDetailed(
  ticker: string,
  options: FetchQuoteSnapshotOptions = {}
): Promise<QuoteSnapshotDetailedResult> {
  const normalizedTicker = ticker.trim().toUpperCase();
  const {
    ttlMs = QUOTE_CACHE_TTL_MS,
    allowFallback = false,
    timeoutMs = QUOTE_PRIMARY_TIMEOUT_MS,
    retries = 0,
    fallbackTimeoutMs = QUOTE_FALLBACK_TIMEOUT_MS,
    fallbackRetries = 0,
    routeLabel = 'quote-snapshot',
    parallelProviders = true,
  } = options;

  if (!normalizedTicker) {
    const now = new Date().toISOString();
    return buildQuoteDiagnosticResult({
      quote: null,
      source: 'live',
      partial: true,
      fromCache: false,
      usedStaleCache: false,
      parallelMode: false,
      winner: null,
      primary: {
        provider: 'finnhub',
        endpoint: 'quote',
        transport: EXTERNAL_API_TRANSPORT,
        success: false,
        durationMs: 0,
        startedAt: now,
        endedAt: now,
        fromCache: false,
        error: 'Missing ticker',
        failureType: 'unknown error',
      },
      bothFailedErrors: ['Missing ticker'],
    });
  }

  const freshCachedQuote = getCachedQuote<QuoteSnapshot>(`quote:${normalizedTicker}`);
  if (freshCachedQuote) {
    const cacheResult = buildCacheDiagnostic(normalizedTicker);
    logQuoteProviderResult(routeLabel, normalizedTicker, cacheResult.providerDiagnostics.primary, {
      parallelMode: false,
      resultSource: 'cache',
    });
    return cacheResult;
  }

  return getOrCreateQuoteRequest(`quote-request:${normalizedTicker}`, async () => {
    const staleCache = getCachedQuoteState<QuoteSnapshot>(`quote:${normalizedTicker}`);
    const useFallback = allowFallback || normalizedTicker === '^VIX';
    const useParallelProviders =
      parallelProviders && useFallback && normalizedTicker !== '^VIX';

    const primaryTask = fetchFinnhubQuoteDetailed(normalizedTicker, {
      timeoutMs,
      retries,
    }).then((result) => {
      logQuoteProviderResult(routeLabel, normalizedTicker, result.diagnostic, {
        parallelMode: useParallelProviders,
      });
      return result;
    });

    let fallbackTask: Promise<ProviderResult> | null = null;
    const createFallbackTask = () => {
      if (!useFallback && normalizedTicker !== '^VIX') {
        return null;
      }

      if (!fallbackTask) {
        fallbackTask = fetchYahooQuoteDetailed(normalizedTicker, {
          timeoutMs: fallbackTimeoutMs,
          retries: fallbackRetries,
        }).then((result) => {
          logQuoteProviderResult(routeLabel, normalizedTicker, result.diagnostic, {
            parallelMode: useParallelProviders,
          });
          return result;
        });
      }

      return fallbackTask;
    };

    if (normalizedTicker === '^VIX') {
      const yahooOnly = await createFallbackTask();

      if (yahooOnly?.quote) {
        setCachedQuote(`quote:${normalizedTicker}`, yahooOnly.quote, ttlMs);
        return buildQuoteDiagnosticResult({
          quote: yahooOnly.quote,
          source: 'live',
          partial: false,
          fromCache: false,
          usedStaleCache: false,
          parallelMode: false,
          winner: 'yahoo',
          primary: {
            provider: 'finnhub',
            endpoint: 'quote',
            transport: EXTERNAL_API_TRANSPORT,
            success: false,
            durationMs: 0,
            startedAt: yahooOnly.diagnostic.startedAt,
            endedAt: yahooOnly.diagnostic.startedAt,
            fromCache: false,
            error: 'VIX uses Yahoo as the quote source',
            failureType: 'unknown error',
          },
          fallback: yahooOnly.diagnostic,
        });
      }

      if (staleCache?.value) {
        console.warn(`[QUOTE PIPELINE] ${routeLabel} returned stale cache for ${normalizedTicker}`);
        return buildQuoteDiagnosticResult({
          quote: staleCache.value,
          source: 'stale-cache',
          partial: true,
          fromCache: true,
          usedStaleCache: true,
          parallelMode: false,
          winner: null,
          primary: {
            provider: 'finnhub',
            endpoint: 'quote',
            transport: EXTERNAL_API_TRANSPORT,
            success: false,
            durationMs: 0,
            startedAt: yahooOnly?.diagnostic.startedAt || new Date().toISOString(),
            endedAt: new Date().toISOString(),
            fromCache: false,
            error: 'VIX uses Yahoo as the quote source',
            failureType: 'unknown error',
          },
          fallback: yahooOnly?.diagnostic,
          bothFailedErrors: [yahooOnly?.diagnostic.error || 'Yahoo quote failed'],
        });
      }

      return buildQuoteDiagnosticResult({
        quote: null,
        source: 'live',
        partial: true,
        fromCache: false,
        usedStaleCache: false,
        parallelMode: false,
        winner: null,
        primary: {
          provider: 'finnhub',
          endpoint: 'quote',
          success: false,
          durationMs: 0,
          startedAt: yahooOnly?.diagnostic.startedAt || new Date().toISOString(),
          endedAt: new Date().toISOString(),
          fromCache: false,
          error: 'VIX uses Yahoo as the quote source',
          failureType: 'unknown error',
        },
        fallback: yahooOnly?.diagnostic,
        bothFailedErrors: [yahooOnly?.diagnostic.error || 'Yahoo quote failed'],
      });
    }

    if (useParallelProviders) {
      const parallelFallbackTask = createFallbackTask();

      if (!parallelFallbackTask) {
        return buildQuoteDiagnosticResult({
          quote: null,
          source: 'live',
          partial: true,
          fromCache: false,
          usedStaleCache: false,
          parallelMode: true,
          winner: null,
          primary: {
            provider: 'finnhub',
            endpoint: 'quote',
            transport: EXTERNAL_API_TRANSPORT,
            success: false,
            durationMs: 0,
            startedAt: new Date().toISOString(),
            endedAt: new Date().toISOString(),
            fromCache: false,
            error: 'Fallback provider unavailable',
            failureType: 'unknown error',
          },
          bothFailedErrors: ['Fallback provider unavailable'],
        });
      }

      try {
        const winner = await Promise.any([
          primaryTask.then((result) => {
            if (result.quote) {
              return { ...result, winner: 'finnhub' as const };
            }
            throw result;
          }),
          parallelFallbackTask.then((result) => {
            if (result.quote) {
              return { ...result, winner: 'yahoo' as const };
            }
            throw result;
          }),
        ]);

        setCachedQuote(`quote:${normalizedTicker}`, winner.quote, ttlMs);

        return buildQuoteDiagnosticResult({
          quote: winner.quote,
          source: 'live',
          partial: false,
          fromCache: false,
          usedStaleCache: false,
          parallelMode: true,
          winner: winner.winner,
              primary:
                winner.winner === 'finnhub'
                  ? winner.diagnostic
                  : {
                      provider: 'finnhub',
                      endpoint: 'quote',
                      transport: EXTERNAL_API_TRANSPORT,
                      success: false,
                  durationMs: 0,
                  startedAt: winner.diagnostic.startedAt,
                  endedAt: winner.diagnostic.startedAt,
                  fromCache: false,
                  error: 'Primary provider was still in flight when Yahoo won',
                  failureType: 'unknown error',
                },
              fallback:
                winner.winner === 'yahoo'
                  ? winner.diagnostic
                  : {
                      provider: 'yahoo',
                      endpoint: 'chart',
                      transport: EXTERNAL_API_TRANSPORT,
                      success: false,
                  durationMs: 0,
                  startedAt: winner.diagnostic.startedAt,
                  endedAt: winner.diagnostic.startedAt,
                  fromCache: false,
                  error: 'Fallback provider was still in flight when Finnhub won',
                  failureType: 'unknown error',
                },
        });
      } catch (aggregateError: any) {
        const failures = (aggregateError?.errors || []) as ProviderResult[];
        const primaryFailure =
          failures.find((result) => result?.diagnostic?.provider === 'finnhub') ||
          (await primaryTask);
        const fallbackFailure =
          failures.find((result) => result?.diagnostic?.provider === 'yahoo') ||
          (await parallelFallbackTask);
        const bothFailedErrors = [primaryFailure, fallbackFailure]
          .filter(Boolean)
          .map(
            (result) =>
              result.diagnostic.error ||
              result.diagnostic.failureType ||
              `${result.diagnostic.provider} failed`
          );

        console.warn(`[QUOTE PIPELINE] ${routeLabel} both providers failed for ${normalizedTicker}`, {
          symbol: normalizedTicker,
          route: routeLabel,
          parallelMode: true,
          failures: bothFailedErrors,
        });

        if (staleCache?.value) {
          return buildQuoteDiagnosticResult({
            quote: staleCache.value,
            source: 'stale-cache',
            partial: true,
            fromCache: true,
            usedStaleCache: true,
            parallelMode: true,
            winner: null,
            primary: primaryFailure.diagnostic,
            fallback: fallbackFailure?.diagnostic,
            bothFailedErrors,
          });
        }

        return buildQuoteDiagnosticResult({
          quote: null,
          source: 'live',
          partial: true,
          fromCache: false,
          usedStaleCache: false,
          parallelMode: true,
          winner: null,
          primary: primaryFailure.diagnostic,
          fallback: fallbackFailure?.diagnostic,
          bothFailedErrors,
        });
      }
    }

    const primary = await primaryTask;

    if (primary.quote) {
      setCachedQuote(`quote:${normalizedTicker}`, primary.quote, ttlMs);
      return buildQuoteDiagnosticResult({
        quote: primary.quote,
        source: 'live',
        partial: false,
        fromCache: false,
        usedStaleCache: false,
        parallelMode: false,
        winner: 'finnhub',
        primary: primary.diagnostic,
      });
    }

    if (useFallback) {
      const fallback = await createFallbackTask();

      if (!fallback) {
        return buildQuoteDiagnosticResult({
          quote: null,
          source: 'live',
          partial: true,
          fromCache: false,
          usedStaleCache: false,
          parallelMode: false,
          winner: null,
          primary: primary.diagnostic,
          bothFailedErrors: [
            primary.diagnostic.error ||
              primary.diagnostic.failureType ||
              'Primary quote failed',
            'Fallback provider unavailable',
          ],
        });
      }

      if (fallback.quote) {
        setCachedQuote(`quote:${normalizedTicker}`, fallback.quote, ttlMs);
        return buildQuoteDiagnosticResult({
          quote: fallback.quote,
          source: 'live',
          partial: false,
          fromCache: false,
          usedStaleCache: false,
          parallelMode: false,
          winner: 'yahoo',
          primary: primary.diagnostic,
          fallback: fallback.diagnostic,
        });
      }

      const bothFailedErrors = [primary.diagnostic, fallback.diagnostic]
        .map((diagnostic) => diagnostic.error || diagnostic.failureType || `${diagnostic.provider} failed`);

      if (staleCache?.value) {
        return buildQuoteDiagnosticResult({
          quote: staleCache.value,
          source: 'stale-cache',
          partial: true,
          fromCache: true,
          usedStaleCache: true,
          parallelMode: false,
          winner: null,
          primary: primary.diagnostic,
          fallback: fallback.diagnostic,
          bothFailedErrors,
        });
      }

      return buildQuoteDiagnosticResult({
        quote: null,
        source: 'live',
        partial: true,
        fromCache: false,
        usedStaleCache: false,
        parallelMode: false,
        winner: null,
        primary: primary.diagnostic,
        fallback: fallback.diagnostic,
        bothFailedErrors,
      });
    }

    if (staleCache?.value) {
      return buildQuoteDiagnosticResult({
        quote: staleCache.value,
        source: 'stale-cache',
        partial: true,
        fromCache: true,
        usedStaleCache: true,
        parallelMode: false,
        winner: null,
        primary: primary.diagnostic,
        bothFailedErrors: [primary.diagnostic.error || primary.diagnostic.failureType || 'Primary quote failed'],
      });
    }

    return buildQuoteDiagnosticResult({
      quote: null,
      source: 'live',
      partial: true,
      fromCache: false,
      usedStaleCache: false,
      parallelMode: false,
      winner: null,
      primary: primary.diagnostic,
      bothFailedErrors: [primary.diagnostic.error || primary.diagnostic.failureType || 'Primary quote failed'],
    });
  });
}

/*
 * Keep original route behavior.
 * Callers still receive a QuoteSnapshot or null, but the shared loader now
 * prefers cache, can fall back to stale cache, and races providers in parallel.
 */
export async function fetchQuoteSnapshot(
  ticker: string,
  options: FetchQuoteSnapshotOptions = {}
): Promise<QuoteSnapshot | null> {
  const result = await fetchQuoteSnapshotDetailed(ticker, options);
  return result.quote;
}
