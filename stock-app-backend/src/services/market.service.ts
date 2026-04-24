import { getOrCreateCachedData } from '../lib/api/dataCache';
import { fetchQuotesLimited } from '../lib/api/fetchQuotesLimited';
import { fetchQuoteSafe } from '../lib/api/fetchQuoteSafe';
import {
  getCachedHomeOverview,
  getCachedHomeSummary,
  getCachedSectorRankings,
  getCachedThemeRankings,
  HOME_OVERVIEW_TTL_MS,
} from '../lib/api/marketOverviewCache';
import {
  DETAIL_NEWS_TIMEOUT_MS,
  QUOTE_FALLBACK_TIMEOUT_MS,
  QUOTE_PRIMARY_TIMEOUT_MS,
} from '../lib/api/quoteProviderConfig';
import { finnhubRequest } from '../lib/finnhub';
import { buildSectorRanking, SectorRanking } from '../lib/rankings/buildSectorRankings';
import { buildThemeRanking, ThemeRanking } from '../lib/rankings/buildThemeRankings';
import {
  DISCOVER_CATEGORY_ORDER,
  INDEX_DEFINITIONS,
  SECTOR_DEFINITIONS,
  THEME_DEFINITIONS,
} from '../lib/rankings/staticMarketStructure';
import { buildDisplayNewsHeadlines, DisplayNewsHeadline } from '../lib/i18n/news-headlines';

type IndexMovement = {
  name: string;
  ticker: string;
  price: number;
  changePercent: number;
  inverseColor?: boolean;
};

type NewsHeadline = {
  headline: string;
  source: string;
  url: string;
  datetime: number | string | null;
};

type RankingSnapshot<T> = {
  items: T[];
  failedSymbols: string[];
  partial: boolean;
  updatedAt: string;
};

export interface MarketOverview {
  marketPulse: string;
  hotSectors: string[];
  featuredStocks: { ticker: string; reason: string }[];
  indexMovements: IndexMovement[];
  sectorRankings: SectorRanking[];
  topThemes: ThemeRanking[];
  newsHeadlines: DisplayNewsHeadline[];
  partial: boolean;
  updatedAt: string;
}

export interface MarketSummary {
  marketPulse: string;
  indexMovements: IndexMovement[];
  partial: boolean;
  updatedAt: string;
}

function average(values: number[]) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function deriveMarketPulse(indexMovements: IndexMovement[]) {
  const coreIndexAverage = average(
    indexMovements.filter((item) => item.name !== 'VIX').map((item) => item.changePercent)
  );
  const vixMovement = indexMovements.find((item) => item.name === 'VIX');
  const vixPrice = vixMovement?.price ?? 0;
  const vixChange = vixMovement?.changePercent ?? 0;

  if (coreIndexAverage >= 0.45 && vixChange <= 1.5 && vixPrice > 0 && vixPrice < 20) {
    return 'Safe';
  }

  if (coreIndexAverage <= -0.7 || vixChange >= 4 || vixPrice >= 25) {
    return 'Bad';
  }

  return 'Cautious';
}

async function fetchCachedHomeNews() {
  return getOrCreateCachedData('home-overview-news', HOME_OVERVIEW_TTL_MS, async () => {
    const from = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
      .toISOString()
      .substring(0, 10);
    const to = new Date().toISOString().substring(0, 10);

    try {
      const news = await finnhubRequest(
        'company-news',
        {
          symbol: 'SPY',
          from,
          to,
        },
        {
          timeoutMs: DETAIL_NEWS_TIMEOUT_MS,
          retries: 0,
        }
      );

      return (news || []).slice(0, 5).map((item: any) => ({
        headline: item.headline,
        source: item.source,
        url: item.url,
        datetime: item.datetime ?? null,
      })) as NewsHeadline[];
    } catch (error) {
      return [] as NewsHeadline[];
    }
  });
}

async function fetchCriticalIndexMovements() {
  const failedSymbols = new Set<string>();

  const { results } = await fetchQuotesLimited({
    tickers: INDEX_DEFINITIONS.map((item) => item.ticker),
    concurrency: 2,
    label: 'home critical quote',
    fetcher: async (ticker) => {
      const result = await fetchQuoteSafe(ticker, {
        allowFallback: true,
        timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
        retries: 0,
        fallbackTimeoutMs: QUOTE_FALLBACK_TIMEOUT_MS,
        fallbackRetries: 0,
        routeLabel: 'market-overview',
      });

      if (!result.data) {
        failedSymbols.add(result.symbol);
      }

      return result.data;
    },
  });

  const quotesByTicker = new Map(results.map((quote) => [quote.ticker, quote]));

  return {
    items: INDEX_DEFINITIONS.map((definition) => {
      const quote = quotesByTicker.get(definition.ticker);

      return {
        name: definition.name,
        ticker: definition.ticker,
        price: quote?.price ?? 0,
        changePercent: quote?.changePercent ?? 0,
        inverseColor: definition.inverseColor,
      };
    }),
    failedSymbols: Array.from(failedSymbols),
    partial: failedSymbols.size > 0,
  };
}

export async function getMarketSummary(): Promise<MarketSummary> {
  return getCachedHomeSummary(async () => {
    const indexSnapshot = await fetchCriticalIndexMovements();

    return {
      marketPulse: deriveMarketPulse(indexSnapshot.items),
      indexMovements: indexSnapshot.items,
      partial: indexSnapshot.partial,
      updatedAt: new Date().toISOString(),
    };
  });
}

export async function getHomeNewsHeadlines(language?: string | null) {
  const headlines = await fetchCachedHomeNews();
  return buildDisplayNewsHeadlines(headlines, language);
}

export async function getTopSectorRankings(): Promise<RankingSnapshot<SectorRanking>> {
  return getCachedSectorRankings(async () => {
    const failedSymbols = new Set<string>();

    const { results } = await fetchQuotesLimited({
      tickers: SECTOR_DEFINITIONS.map((item) => item.ticker),
      concurrency: 3,
      label: 'sector ranking quote',
      fetcher: async (ticker) => {
        const result = await fetchQuoteSafe(ticker, {
          allowFallback: false,
          timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
          retries: 0,
          routeLabel: 'top-sectors',
        });

        if (!result.data) {
          failedSymbols.add(result.symbol);
        }

        return result.data;
      },
    });

    const quotesByTicker = new Map(results.map((quote) => [quote.ticker, quote]));
    const items = SECTOR_DEFINITIONS
      .map((definition) => {
        const quote = quotesByTicker.get(definition.ticker);
        return quote ? buildSectorRanking(definition, quote) : null;
      })
      .filter((item): item is SectorRanking => Boolean(item))
      .sort((a, b) => b.score - a.score);

    return {
      items,
      failedSymbols: Array.from(failedSymbols),
      partial: failedSymbols.size > 0,
      updatedAt: new Date().toISOString(),
    };
  });
}

export async function getThemeRankingSnapshot(language: string = 'English'): Promise<RankingSnapshot<ThemeRanking>> {
  return getCachedThemeRankings(async () => {
    const sectorSnapshot = await getTopSectorRankings();
    const sectorByName = new Map(sectorSnapshot.items.map((item) => [item.name, item]));

    const items = THEME_DEFINITIONS
      .map((definition) => {
        const sectorRanking = sectorByName.get(definition.sectorName);
        return sectorRanking ? buildThemeRanking(definition, sectorRanking, language) : null;
      })
      .filter((item): item is ThemeRanking => Boolean(item))
      .sort((a, b) => b.score - a.score);

    return {
      items,
      failedSymbols: sectorSnapshot.failedSymbols,
      partial: sectorSnapshot.partial,
      updatedAt: new Date().toISOString(),
    };
  });
}

export function getDiscoverCategoryOrder() {
  return DISCOVER_CATEGORY_ORDER;
}

export async function getMarketOverview(): Promise<MarketOverview> {
  return getCachedHomeOverview(async () => {
    const [summary, sectorSnapshot, themeSnapshot, newsHeadlines] = await Promise.all([
      getMarketSummary(),
      getTopSectorRankings(),
      getThemeRankingSnapshot(),
      fetchCachedHomeNews(),
    ]);

    const sectorRankings = sectorSnapshot.items.slice(0, 5);
    const topThemes = themeSnapshot.items.slice(0, 5);

    return {
      marketPulse: summary.marketPulse,
      hotSectors: sectorRankings.map((sector) => sector.name),
      featuredStocks: topThemes
        .flatMap((theme) =>
          theme.leaders.map((ticker) => ({
            ticker,
            reason: `${theme.name} leadership`,
          }))
        )
        .slice(0, 3),
      indexMovements: summary.indexMovements,
      sectorRankings,
      topThemes,
      newsHeadlines,
      partial: summary.partial || sectorSnapshot.partial || themeSnapshot.partial,
      updatedAt: new Date().toISOString(),
    };
  });
}
