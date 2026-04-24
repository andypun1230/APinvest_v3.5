import { NextResponse } from 'next/server';
import {
  fetchQuoteSnapshotDetailed,
} from '../../../../lib/api/quoteSnapshot';
import type { QuoteSnapshot } from '../../../../lib/api/quoteSnapshot';
import { QUOTE_PRIMARY_TIMEOUT_MS } from '../../../../lib/api/quoteProviderConfig';
import { getCachedQuoteState } from '../../../../lib/api/quoteCache';

const WATCHLIST_QUOTE_CACHE_TTL_MS = 300_000;
const MAX_LIVE_FETCHES_PER_REQUEST = 5;

type WatchlistQuoteResponseItem = {
  ticker: string;
  price: number | null;
  changePercent: number | null;
  stale?: boolean;
  error?: string;
};

type PendingQuote = {
  ticker: string;
  staleQuote?: QuoteSnapshot;
};

function toResponseItem(
  quote: QuoteSnapshot,
  options?: { stale?: boolean; error?: string }
): WatchlistQuoteResponseItem {
  return {
    ticker: quote.ticker,
    price: quote.price,
    changePercent: quote.changePercent,
    stale: options?.stale || undefined,
    error: options?.error,
  };
}

function toPendingItem(ticker: string, staleQuote?: QuoteSnapshot): WatchlistQuoteResponseItem {
  if (staleQuote) {
    return toResponseItem(staleQuote, { stale: true, error: 'quote-pending' });
  }

  return {
    ticker,
    price: null,
    changePercent: null,
    stale: true,
    error: 'quote-pending',
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tickersParam = searchParams.get('tickers') || '';

    const tickers = tickersParam
      .split(',')
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 100);

    if (tickers.length === 0) {
      return NextResponse.json([]);
    }

    const uniqueTickers = Array.from(new Set(tickers));
    const responseByTicker = new Map<string, WatchlistQuoteResponseItem>();
    const pendingLiveFetches: PendingQuote[] = [];
    const rateLimitedTickers: string[] = [];

    for (const ticker of uniqueTickers) {
      const cached = getCachedQuoteState<QuoteSnapshot>(`quote:${ticker}`);

      if (cached?.value && !cached.isStale) {
        responseByTicker.set(ticker, toResponseItem(cached.value));
      } else {
        pendingLiveFetches.push({
          ticker,
          staleQuote: cached?.value,
        });
      }
    }

    const liveFetches = pendingLiveFetches.slice(0, MAX_LIVE_FETCHES_PER_REQUEST);
    let stoppedByRateLimit = false;

    for (const pending of liveFetches) {
      if (stoppedByRateLimit) {
        responseByTicker.set(pending.ticker, toPendingItem(pending.ticker, pending.staleQuote));
        continue;
      }

      const result = await fetchQuoteSnapshotDetailed(pending.ticker, {
        ttlMs: WATCHLIST_QUOTE_CACHE_TTL_MS,
        allowFallback: false,
        timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
        retries: 0,
        routeLabel: 'watchlist-quotes',
        parallelProviders: false,
      });

      const hitRateLimit =
        result.providerDiagnostics.primary.status === 429 ||
        result.providerDiagnostics.primary.failureType === 'rate-limit';

      if (hitRateLimit) {
        rateLimitedTickers.push(pending.ticker);
        stoppedByRateLimit = true;
      }

      if (result.quote) {
        responseByTicker.set(
          pending.ticker,
          toResponseItem(result.quote, {
            stale:
              result.usedStaleCache ||
              result.source === 'stale-cache' ||
              (hitRateLimit && result.fromCache),
            error: hitRateLimit ? 'rate-limit' : undefined,
          })
        );
      } else {
        responseByTicker.set(
          pending.ticker,
          hitRateLimit
            ? {
                ...toPendingItem(pending.ticker, pending.staleQuote),
                error: 'rate-limit',
              }
            : toPendingItem(pending.ticker, pending.staleQuote)
        );
      }
    }

    for (const pending of pendingLiveFetches.slice(MAX_LIVE_FETCHES_PER_REQUEST)) {
      responseByTicker.set(pending.ticker, toPendingItem(pending.ticker, pending.staleQuote));
    }

    if (rateLimitedTickers.length) {
      console.warn('[WATCHLIST QUOTES] Finnhub rate limited quote refresh; served cache/partial data.', {
        route: 'watchlist-quotes',
        tickersAffected: rateLimitedTickers.length,
        delayedTickers: Math.max(pendingLiveFetches.length - rateLimitedTickers.length, 0),
        sample: rateLimitedTickers.slice(0, 5),
      });
    }

    const results = tickers.map(
      (ticker) =>
        responseByTicker.get(ticker) || {
          ticker,
          price: null,
          changePercent: null,
          stale: true,
          error: 'quote-pending',
        }
    );

    return NextResponse.json(results);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
