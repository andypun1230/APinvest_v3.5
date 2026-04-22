import { CURATED_SECTORS } from '../data/discover-taxonomy';
import {
  buildCuratedStockCatalog,
  getCachedTickerNameMap,
} from '../lib/rankings/curatedStockCatalog';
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

async function getCachedStockNames() {
  return getCachedTickerNameMap();
}

async function buildFallbackStockResults(
  query: string,
  existingTickers: Set<string>,
  stockCatalog: ReturnType<typeof buildCuratedStockCatalog>,
  limit: number
) {
  const providerResults = await searchStocks(query);
  const catalogByTicker = new Map(stockCatalog.map((item) => [item.ticker, item]));

  return (providerResults || [])
    .filter((item: any) => item?.ticker)
    .map((item: any) => {
      const ticker = String(item.ticker).toUpperCase();
      const local = catalogByTicker.get(ticker);

      return {
        type: 'stock' as const,
        ticker,
        name: item.name || ticker,
        sectorName: local?.sectorNames?.[0] || 'Unknown',
        themeNames: local?.themeNames || [],
        industryGroups: local?.industryGroups || [],
        score:
          scoreText(query, ticker) * 8 +
          scoreText(query, item.name || '') * 6,
      };
    })
    .filter((item) => item.score > 0 && !existingTickers.has(item.ticker))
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
    const stockName = namesByTicker.get(stock.ticker) || stock.ticker;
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
      score,
    };
  });

  const stockMap = new Map<string, (typeof curatedStocks)[number]>();

  curatedStocks.forEach((item) => {
    const existing = stockMap.get(item.ticker);

    if (!existing || item.score > existing.score) {
      stockMap.set(item.ticker, item);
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

  const mergedStocks = [...stocks, ...fallbackStocks]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ score, ...item }) => item);

  return {
    stocks: mergedStocks,
    themes,
    sectors,
  };
}
