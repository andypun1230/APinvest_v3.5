import { CURATED_SECTORS } from '../data/discover-taxonomy';
import {
  buildCuratedStockCatalog,
  getCachedTickerNameMap,
} from '../lib/rankings/curatedStockCatalog';
import { sanitizeCompanyName } from '../lib/company-name';
import {
  buildSectorExplanationLocalized,
  buildThemeExplanationLocalized,
} from '../lib/i18n/discover-copy';
import { searchStocks } from './stocks.service';

export type SearchStockResult = {
  type: 'stock';
  ticker: string;
  name: string;
  sectorName: string;
  themeNames: string[];
  industryGroups: string[];
  isCurated?: boolean;
  limitedData?: boolean;
};

export type SearchThemeResult = {
  type: 'theme';
  name: string;
  slug: string;
  sectorName: string;
  industryGroups: string[];
  explanation: string;
};

export type SearchSectorResult = {
  type: 'sector';
  name: string;
  slug: string;
  themeCount: number;
  stockCount: number;
  explanation: string;
};

export type SearchResponse = {
  stocks: SearchStockResult[];
  themes: SearchThemeResult[];
  sectors: SearchSectorResult[];
};

type ScoredSearchStockResult = SearchStockResult & { score: number };

function normalizeTicker(value: string) {
  return String(value || '').trim().toUpperCase();
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreText(query: string, value: string) {
  if (!query || !value) return 0;

  const normalizedQuery = normalize(query);
  const normalizedValue = normalize(value);

  if (!normalizedQuery || !normalizedValue) return 0;
  if (normalizedValue === normalizedQuery) return 120;
  if (normalizedValue.startsWith(normalizedQuery)) return 95;
  if (normalizedValue.includes(` ${normalizedQuery}`)) return 82;
  if (normalizedValue.includes(normalizedQuery)) return 68;

  return 0;
}

function looksLikeTicker(query: string) {
  const normalized = normalizeTicker(query);
  return /^[A-Z][A-Z0-9.-]{0,9}$/.test(normalized);
}

function isBetterStockResult(
  candidate: ScoredSearchStockResult,
  current?: ScoredSearchStockResult
) {
  if (!current) {
    return true;
  }

  if (candidate.isCurated && !current.isCurated) {
    return true;
  }

  if (candidate.isCurated !== current.isCurated) {
    return false;
  }

  if (!candidate.limitedData && current.limitedData) {
    return true;
  }

  if (candidate.limitedData !== current.limitedData) {
    return false;
  }

  const candidateRichness =
    (candidate.themeNames?.length || 0) + (candidate.industryGroups?.length || 0);
  const currentRichness =
    (current.themeNames?.length || 0) + (current.industryGroups?.length || 0);

  if (candidateRichness !== currentRichness) {
    return candidateRichness > currentRichness;
  }

  return candidate.score > current.score;
}

function dedupeStockResults<T extends ScoredSearchStockResult>(items: T[]) {
  const byTicker = new Map<string, T>();

  items.forEach((item) => {
    const ticker = normalizeTicker(item.ticker);
    if (!ticker) {
      return;
    }

    const normalizedItem = { ...item, ticker } as T;
    const existing = byTicker.get(ticker);

    if (isBetterStockResult(normalizedItem, existing)) {
      byTicker.set(ticker, normalizedItem);
    }
  });

  return Array.from(byTicker.values());
}

async function getCachedStockNames() {
  return getCachedTickerNameMap();
}

async function buildFallbackStockResults(
  query: string,
  existingTickers: Set<string>,
  stockCatalog: ReturnType<typeof buildCuratedStockCatalog>,
  limit: number
) {
  if (!looksLikeTicker(query)) {
    return [];
  }

  const requestedTicker = normalizeTicker(query);
  const providerResults = await searchStocks(query);
  const catalogByTicker = new Map(stockCatalog.map((item) => [item.ticker, item]));

  const results = (providerResults || [])
    .filter((item: any) => item?.ticker)
    .map((item: any) => {
      const ticker = normalizeTicker(item.ticker);
      const local = catalogByTicker.get(ticker);

      return {
        type: 'stock' as const,
        ticker,
        name: sanitizeCompanyName(item.name, ticker) || ticker,
        sectorName: local?.sectorNames?.[0] || '',
        themeNames: local?.themeNames || [],
        industryGroups: local?.industryGroups || [],
        isCurated: Boolean(local),
        limitedData: !local,
        score:
          scoreText(query, ticker) * 8 +
          scoreText(query, sanitizeCompanyName(item.name, ticker) || '') * 6,
      };
    })
    .filter(
      (item) =>
        item.score > 0 &&
        item.ticker === requestedTicker &&
        !existingTickers.has(item.ticker)
    )
    .sort((a, b) => b.score - a.score);

  return dedupeStockResults(results)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export async function searchCatalog(query: string, language: string = 'English'): Promise<SearchResponse> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return {
      stocks: [],
      themes: [],
      sectors: [],
    };
  }

  const stockCatalog = buildCuratedStockCatalog();
  const namesByTicker = await getCachedStockNames();

  const sectors = CURATED_SECTORS.map((sector) => {
    const uniqueStocks = Array.from(
      new Set(sector.themes.flatMap((theme) => theme.stocks.map((stock) => stock.ticker)))
    );
    const score =
      scoreText(trimmedQuery, sector.name) * 5 +
      Math.max(...sector.themes.map((theme) => scoreText(trimmedQuery, theme.name)), 0) * 2 +
      Math.max(...sector.industryGroups.map((group) => scoreText(trimmedQuery, group)), 0);

    return {
      type: 'sector' as const,
      name: sector.name,
      slug: sector.slug,
      themeCount: sector.themes.length,
      stockCount: uniqueStocks.length,
      explanation: buildSectorExplanationLocalized(
        sector.name,
        sector.themes.length,
        uniqueStocks.length,
        sector.industryGroups,
        language
      ),
      score,
    };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(({ score, ...item }) => item);

  const themes = CURATED_SECTORS.flatMap((sector) =>
    sector.themes.map((theme) => {
      const score =
        scoreText(trimmedQuery, theme.name) * 5 +
        scoreText(trimmedQuery, sector.name) * 2 +
        Math.max(...theme.industryGroups.map((group) => scoreText(trimmedQuery, group)), 0) * 2;

      return {
        type: 'theme' as const,
        name: theme.name,
        slug: theme.slug,
        sectorName: sector.name,
        industryGroups: theme.industryGroups,
        explanation: buildThemeExplanationLocalized(
          sector.name,
          theme.name,
          theme.industryGroups,
          language
        ),
        score,
      };
    })
  )
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ score, ...item }) => item);

  const curatedStocks = stockCatalog.map((stock) => {
    const stockName = sanitizeCompanyName(namesByTicker.get(stock.ticker), stock.ticker) || stock.ticker;
    const score =
      scoreText(trimmedQuery, stock.ticker) * 6 +
      scoreText(trimmedQuery, stockName) * 4 +
      Math.max(...stock.sectorNames.map((name) => scoreText(trimmedQuery, name)), 0) * 2 +
      Math.max(...stock.themeNames.map((name) => scoreText(trimmedQuery, name)), 0) * 2 +
      Math.max(...stock.industryGroups.map((group) => scoreText(trimmedQuery, group)), 0);

    return {
      type: 'stock' as const,
      ticker: stock.ticker,
      name: stockName,
      sectorName: stock.sectorNames[0] || 'Unknown',
      themeNames: stock.themeNames,
      industryGroups: stock.industryGroups,
      isCurated: true,
      limitedData: false,
      score,
    };
  });

  const stockMap = new Map<string, (typeof curatedStocks)[number]>();

  curatedStocks.forEach((item) => {
    const ticker = normalizeTicker(item.ticker);
    const existing = stockMap.get(ticker);

    if (isBetterStockResult(item, existing)) {
      stockMap.set(ticker, { ...item, ticker });
    }
  });

  const stocks = Array.from(stockMap.values())
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const fallbackStocks =
    stocks.length >= 5
      ? []
      : await buildFallbackStockResults(
          trimmedQuery,
          new Set(stocks.map((item) => item.ticker)),
          stockCatalog,
          5 - stocks.length
        );

  const mergedStocks = dedupeStockResults([...stocks, ...fallbackStocks])
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ score, ...item }) => item);

  return {
    stocks: mergedStocks,
    themes,
    sectors,
  };
}
