export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { NextResponse } from 'next/server';
import {
  buildDebugRouteResponse,
  debugQuoteRequest,
  logDebugRouteSummary,
} from '../../../../lib/api/debugQuoteRequest';
import { fetchQuotesLimited } from '../../../../lib/api/fetchQuotesLimited';
import { getDebugRequestConfig } from '../../../../lib/api/isDebugMode';
import {
  fetchQuoteSnapshotDetailed,
  QuoteSnapshot,
} from '../../../../lib/api/quoteSnapshot';
import {
  QUOTE_CACHE_TTL_MS,
  QUOTE_FALLBACK_TIMEOUT_MS,
  QUOTE_PRIMARY_TIMEOUT_MS,
} from '../../../../lib/api/quoteProviderConfig';

type MarketListSection = 'marketOverview' | 'sectorQuotes';
type MarketListSymbol = {
  ticker: string;
  name: string;
  section: MarketListSection;
  priority: 'critical' | 'secondary' | 'optional';
};

type MarketListQuote = {
  ticker: string;
  name: string;
  price: number;
  changePercent: number;
};

type MarketListResponse = {
  marketOverview: MarketListQuote[];
  sectorQuotes: MarketListQuote[];
  failedSymbols: string[];
  partial: boolean;
};

const ROUTE_CACHE_TTL_MS = QUOTE_CACHE_TTL_MS;
const MARKET_LIST_TIME_BUDGET_MS = 5000;

const MARKET_LIST_SYMBOLS: MarketListSymbol[] = [
  { ticker: 'SPY', name: 'S&P 500', section: 'marketOverview', priority: 'critical' },
  { ticker: 'QQQ', name: 'Nasdaq 100', section: 'marketOverview', priority: 'critical' },
  { ticker: 'DIA', name: 'Dow Jones', section: 'marketOverview', priority: 'critical' },
  { ticker: '^VIX', name: 'VIX', section: 'marketOverview', priority: 'critical' },
  { ticker: 'XLK', name: 'Technology', section: 'sectorQuotes', priority: 'secondary' },
  { ticker: 'XLV', name: 'Healthcare', section: 'sectorQuotes', priority: 'secondary' },
  { ticker: 'XLF', name: 'Financials', section: 'sectorQuotes', priority: 'secondary' },
  { ticker: 'XLE', name: 'Energy', section: 'sectorQuotes', priority: 'secondary' },
];

function prioritizeMarketList() {
  return {
    critical: MARKET_LIST_SYMBOLS.filter((symbol) => symbol.priority === 'critical'),
    secondary: MARKET_LIST_SYMBOLS.filter((symbol) => symbol.priority === 'secondary'),
    optional: MARKET_LIST_SYMBOLS.filter((symbol) => symbol.priority === 'optional'),
  };
}

function buildMarketListQuote(
  symbol: MarketListSymbol,
  snapshot: QuoteSnapshot | null
): MarketListQuote | null {
  if (!snapshot) {
    return null;
  }

  return {
    ticker: symbol.ticker,
    name: symbol.name,
    price: snapshot.price,
    changePercent: snapshot.changePercent,
  };
}

function buildPartialMarketListResponse({
  marketOverview,
  sectorQuotes,
  failedSymbols,
  partial,
}: MarketListResponse): MarketListResponse {
  return {
    marketOverview,
    sectorQuotes,
    failedSymbols,
    partial,
  };
}

/*
 * keep original route behavior
 * The route still fetches critical symbols first and secondary symbols later,
 * but now each quote uses the shared cache-first parallel provider pipeline.
 */
async function fetchQuoteSafe(
  symbol: MarketListSymbol,
  options: {
    allowFallback: boolean;
  }
) {
  const normalizedTicker = symbol.ticker.toUpperCase();
  const result = await fetchQuoteSnapshotDetailed(normalizedTicker, {
    ttlMs: ROUTE_CACHE_TTL_MS,
    allowFallback: options.allowFallback,
    timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
    retries: 0,
    fallbackTimeoutMs: QUOTE_FALLBACK_TIMEOUT_MS,
    fallbackRetries: 0,
    routeLabel: 'market-list',
    parallelProviders: false,
  });

  if (!result.quote) {
    return {
      symbol: normalizedTicker,
      data: null,
      error:
        result.bothFailedErrors.join('; ') ||
        result.providerDiagnostics.primary.error ||
        'Quote returned no data',
    };
  }

  return {
    symbol: normalizedTicker,
    data: buildMarketListQuote(symbol, result.quote),
    error: null,
  };
}

async function fetchMarketListGroup(
  symbols: MarketListSymbol[],
  options: {
    allowFallback: boolean;
    concurrency: number;
    label: string;
  }
) {
  const symbolsByTicker = new Map(
    symbols.map((symbol) => [symbol.ticker.toUpperCase(), symbol])
  );
  const errorBySymbol = new Map<string, string>();

  const { results, failedTickers } = await fetchQuotesLimited({
    tickers: symbols.map((symbol) => symbol.ticker),
    concurrency: options.concurrency,
    label: options.label,
    fetcher: async (ticker) => {
      const symbol = symbolsByTicker.get(ticker);

      if (!symbol) {
        errorBySymbol.set(ticker, 'Missing symbol definition');
        return null;
      }

      const result = await fetchQuoteSafe(symbol, {
        allowFallback: options.allowFallback,
      });

      if (!result.data && result.error) {
        errorBySymbol.set(result.symbol, result.error);
      }

      return result.data;
    },
  });

  return {
    quotes: results,
    failedSymbols: failedTickers,
    errorBySymbol,
  };
}

function mergeQuotesInRequestedOrder(
  symbols: MarketListSymbol[],
  primaryQuotes: MarketListQuote[],
  fallbackQuotes: MarketListQuote[] = []
) {
  const quoteByTicker = new Map<string, MarketListQuote>();

  [...primaryQuotes, ...fallbackQuotes].forEach((quote) => {
    quoteByTicker.set(quote.ticker.toUpperCase(), quote);
  });

  return symbols
    .map((symbol) => quoteByTicker.get(symbol.ticker.toUpperCase()) || null)
    .filter((quote): quote is MarketListQuote => Boolean(quote));
}

export async function GET(request: Request) {
  const startedAt = Date.now();
  const failedSymbols = new Set<string>();
  const debugConfig = getDebugRequestConfig(request, 'SPY');

  // DEBUG MODE ONLY
  if (debugConfig.enabled) {
    const debugResult = await debugQuoteRequest({
      route: 'market-list',
      symbol: debugConfig.symbol,
      ttlMs: ROUTE_CACHE_TTL_MS,
    });
    const data = buildPartialMarketListResponse({
      marketOverview: debugResult.quote
        ? [
            {
              ticker: debugResult.quote.ticker,
              name: debugConfig.symbol,
              price: debugResult.quote.price,
              changePercent: debugResult.quote.changePercent,
            },
          ]
        : [],
      sectorQuotes: [],
      failedSymbols: debugResult.quote ? [] : [debugConfig.symbol],
      partial: debugResult.partial,
    });
    const timingMs = Date.now() - startedAt;

    logDebugRouteSummary({
      route: 'market-list',
      symbol: debugConfig.symbol,
      source: debugResult.source,
      partial: debugResult.partial,
      timingMs,
      parallelMode: debugResult.parallelMode,
      winner: debugResult.winner,
      usedStaleCache: debugResult.usedStaleCache,
      bothProvidersFailed: debugResult.bothProvidersFailed,
    });

    return NextResponse.json(
      buildDebugRouteResponse({
        route: 'market-list',
        symbol: debugConfig.symbol,
        source: debugResult.source,
        partial: debugResult.partial,
        timingMs,
        providerDiagnostics: debugResult.providerDiagnostics,
        rateLimitHeaders: debugResult.rateLimitHeaders,
        parallelMode: debugResult.parallelMode,
        winner: debugResult.winner,
        usedStaleCache: debugResult.usedStaleCache,
        bothProvidersFailed: debugResult.bothProvidersFailed,
        bothFailedErrors: debugResult.bothFailedErrors,
        data,
      })
    );
  }

  try {
    const { critical, secondary } = prioritizeMarketList();

    const criticalQuotes = await fetchMarketListGroup(critical, {
      allowFallback: true,
      concurrency: 2,
      label: 'market list critical quote',
    });
    criticalQuotes.failedSymbols.forEach((ticker) => failedSymbols.add(ticker));
    const marketOverview = mergeQuotesInRequestedOrder(critical, criticalQuotes.quotes);

    const elapsedMs = Date.now() - startedAt;
    const shouldFetchSecondary =
      elapsedMs < MARKET_LIST_TIME_BUDGET_MS && marketOverview.length >= 2;

    let sectorQuotes: MarketListQuote[] = [];

    if (shouldFetchSecondary) {
      const secondaryQuotes = await fetchMarketListGroup(secondary, {
        allowFallback: false,
        concurrency: 2,
        label: 'market list sector quote',
      });

      secondaryQuotes.failedSymbols.forEach((ticker) => failedSymbols.add(ticker));
      sectorQuotes = mergeQuotesInRequestedOrder(secondary, secondaryQuotes.quotes);
    }

    return NextResponse.json(
      buildPartialMarketListResponse({
        marketOverview,
        sectorQuotes,
        failedSymbols: Array.from(failedSymbols),
        partial:
          failedSymbols.size > 0 ||
          !shouldFetchSecondary ||
          marketOverview.length < critical.length,
      })
    );
  } catch (error) {
    console.warn('Market list route fell back to partial empty response:', error);

    return NextResponse.json(
      buildPartialMarketListResponse({
        marketOverview: [],
        sectorQuotes: [],
        failedSymbols: Array.from(failedSymbols),
        partial: true,
      })
    );
  }
}
