export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getCachedSearchMarketList } from '../../../../lib/api/marketOverviewCache';
import {
  buildCuratedStockCatalog,
  getCachedTickerNameMap,
} from '../../../../lib/rankings/curatedStockCatalog';
import { fetchQuotesLimited } from '../../../../lib/api/fetchQuotesLimited';
import {
  fetchQuoteSnapshotDetailed,
  QuoteSnapshot,
} from '../../../../lib/api/quoteSnapshot';
import {
  QUOTE_CACHE_TTL_MS,
  QUOTE_FALLBACK_TIMEOUT_MS,
  QUOTE_PRIMARY_TIMEOUT_MS,
} from '../../../../lib/api/quoteProviderConfig';
import { sanitizeCompanyName } from '../../../../lib/company-name';
import {
  buildDebugRouteResponse,
  debugQuoteRequest,
  logDebugRouteSummary,
} from '../../../../lib/api/debugQuoteRequest';
import { getDebugRequestConfig } from '../../../../lib/api/isDebugMode';

type SearchMarketItem = {
  ticker: string;
  companyName: string;
  price: number;
  changePercent: number;
};

type SearchMarketListResponse = {
  mostActive: SearchMarketItem[];
  biggestMovers: SearchMarketItem[];
  failedSymbols: string[];
  partial: boolean;
};

type CuratedEntry = ReturnType<typeof buildCuratedStockCatalog>[number];

const ROUTE_CACHE_TTL_MS = QUOTE_CACHE_TTL_MS;
const SEARCH_MARKET_TIME_BUDGET_MS = 6500;
const SEARCH_MARKET_LIMIT = 6;
const SEARCH_MARKET_CANDIDATE_LIMIT = 72;

function isValidQuote(quote: QuoteSnapshot | null) {
  return (
    !!quote &&
    typeof quote.price === 'number' &&
    Number.isFinite(quote.price) &&
    quote.price > 2 &&
    typeof quote.changePercent === 'number' &&
    Number.isFinite(quote.changePercent)
  );
}

function toSearchMarketItem(
  entry: CuratedEntry,
  quote: QuoteSnapshot,
  namesByTicker: Map<string, string>
): SearchMarketItem {
  return {
    ticker: entry.ticker,
    companyName: sanitizeCompanyName(namesByTicker.get(entry.ticker), entry.ticker) || entry.ticker,
    price: quote.price,
    changePercent: quote.changePercent,
  };
}

function isUsefulForBeginners(item: SearchMarketItem) {
  return (
    /^[A-Z.\-]+$/.test(item.ticker) &&
    item.companyName.trim().length > 0 &&
    item.price > 2 &&
    Math.abs(item.changePercent) <= 25
  );
}

function getRelevanceScore(entry: CuratedEntry) {
  const themeScore = Math.min(entry.themeNames.length, 4) * 3;
  const sectorScore = Math.min(entry.sectorNames.length, 2) * 2;
  const industryScore = Math.min(entry.industryGroups.length, 4);
  return themeScore + sectorScore + industryScore;
}

function pickCandidateUniverse(catalog: CuratedEntry[]) {
  return [...catalog]
    .sort((a, b) => {
      const relevanceDelta = getRelevanceScore(b) - getRelevanceScore(a);
      if (relevanceDelta !== 0) {
        return relevanceDelta;
      }

      const themeDelta = b.themeNames.length - a.themeNames.length;
      if (themeDelta !== 0) {
        return themeDelta;
      }

      return a.ticker.localeCompare(b.ticker);
    })
    .slice(0, SEARCH_MARKET_CANDIDATE_LIMIT);
}

function pickMostActive(items: Array<SearchMarketItem & { activityScore: number }>) {
  return items
    .filter((item) => Math.abs(item.changePercent) >= 0.2)
    .sort((a, b) => {
      if (b.activityScore !== a.activityScore) {
        return b.activityScore - a.activityScore;
      }

      return Math.abs(b.changePercent) - Math.abs(a.changePercent);
    })
    .slice(0, SEARCH_MARKET_LIMIT)
    .map(({ activityScore, ...item }) => item);
}

function pickBiggestMovers(items: SearchMarketItem[]) {
  return items
    .filter((item) => Math.abs(item.changePercent) >= 0.8)
    .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
    .slice(0, SEARCH_MARKET_LIMIT);
}

async function fetchSearchMarketUniverse() {
  const startedAt = Date.now();
  const fullCatalog = buildCuratedStockCatalog();
  const catalog = pickCandidateUniverse(fullCatalog);
  const namesByTicker = await getCachedTickerNameMap();
  const failedSymbols = new Set<string>();

  const { results } = await fetchQuotesLimited({
    tickers: catalog.map((entry) => entry.ticker),
    concurrency: 8,
    label: 'search market quote',
    fetcher: async (ticker) => {
      const result = await fetchQuoteSnapshotDetailed(ticker, {
        ttlMs: ROUTE_CACHE_TTL_MS,
        allowFallback: true,
        timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
        retries: 0,
        fallbackTimeoutMs: QUOTE_FALLBACK_TIMEOUT_MS,
        fallbackRetries: 0,
        routeLabel: 'market-list',
        parallelProviders: false,
      });

      if (!isValidQuote(result.quote)) {
        failedSymbols.add(ticker);
        return null;
      }

      return result.quote;
    },
  });

  const quoteByTicker = new Map(results.map((quote) => [quote.ticker.toUpperCase(), quote]));
  const filteredItems = catalog
    .map((entry) => {
      const quote = quoteByTicker.get(entry.ticker.toUpperCase());
      if (!quote) {
        return null;
      }

      const item = toSearchMarketItem(entry, quote, namesByTicker);
      if (!isUsefulForBeginners(item)) {
        return null;
      }

      const relevanceScore = getRelevanceScore(entry);

      return {
        ...item,
        activityScore: relevanceScore * 2 + Math.min(Math.abs(item.changePercent), 8),
      };
    })
    .filter((item): item is SearchMarketItem & { activityScore: number } => Boolean(item));

  const mostActive = pickMostActive(filteredItems);
  const biggestMovers = pickBiggestMovers(filteredItems);
  const partial =
    failedSymbols.size > 0 ||
    Date.now() - startedAt >= SEARCH_MARKET_TIME_BUDGET_MS ||
    mostActive.length < 3 ||
    biggestMovers.length < 3;

  return {
    mostActive,
    biggestMovers,
    failedSymbols: Array.from(failedSymbols),
    partial,
  };
}

export async function GET(request: Request) {
  const debugConfig = getDebugRequestConfig(request, 'AAPL');

  if (debugConfig.enabled) {
    const debugResult = await debugQuoteRequest({
      route: 'market-list',
      symbol: debugConfig.symbol,
      ttlMs: ROUTE_CACHE_TTL_MS,
    });

    logDebugRouteSummary({
      route: 'market-list',
      symbol: debugConfig.symbol,
      source: debugResult.source,
      partial: debugResult.partial,
      timingMs: 0,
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
        timingMs: 0,
        providerDiagnostics: debugResult.providerDiagnostics,
        rateLimitHeaders: debugResult.rateLimitHeaders,
        parallelMode: debugResult.parallelMode,
        winner: debugResult.winner,
        usedStaleCache: debugResult.usedStaleCache,
        bothProvidersFailed: debugResult.bothProvidersFailed,
        bothFailedErrors: debugResult.bothFailedErrors,
        data: {
          mostActive: debugResult.quote
            ? [
                {
                  ticker: debugResult.quote.ticker,
                  companyName: debugConfig.symbol,
                  price: debugResult.quote.price,
                  changePercent: debugResult.quote.changePercent,
                },
              ]
            : [],
          biggestMovers: [],
          failedSymbols: debugResult.quote ? [] : [debugConfig.symbol],
          partial: debugResult.partial,
        },
      })
    );
  }

  try {
    const data = await getCachedSearchMarketList(fetchSearchMarketUniverse);
    return NextResponse.json(data as SearchMarketListResponse);
  } catch (error) {
    console.warn('Search market list route fell back to empty response:', error);
    return NextResponse.json({
      mostActive: [],
      biggestMovers: [],
      failedSymbols: [],
      partial: true,
    } satisfies SearchMarketListResponse);
  }
}
