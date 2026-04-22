import { fetchQuoteSnapshot } from '../lib/api/quoteSnapshot';
import { QUOTE_PRIMARY_TIMEOUT_MS } from '../lib/api/quoteProviderConfig';
import { getCachedTickerNameMap } from '../lib/rankings/curatedStockCatalog';
import { generateSingleDiscoverExplanation } from './ai.service';
import { AppLanguage, normalizeAppLanguage } from '../lib/i18n/app-language';
import {
  CURATED_SECTORS,
  CuratedSector,
  CuratedTheme,
  getCuratedSectorBySlug,
  getCuratedThemeBySlug,
} from '../data/discover-taxonomy';
import {
  getDiscoverCategoryOrder,
  getThemeRankingSnapshot,
  getTopSectorRankings,
} from './market.service';
import { buildRankedThemeExplanationLocalized } from '../lib/i18n/discover-copy';

export interface DiscoverRequest {
  risk: 'low' | 'medium' | 'high';
  sector?: string | null;
  theme?: string | null;
  industryGroups: string[];
  excludeTickers?: string[];
  language?: AppLanguage | string | null;
}

export interface DiscoverResult {
  ticker: string;
  name: string;
  reason: string;
  explanation: string;
  price?: number;
  changePercent?: number;
}

export interface RankedDiscoverTheme {
  name: string;
  slug: string;
  sectorName: string;
  sectorSlug: string;
  industryGroups: string[];
  leaders: string[];
  stockCount: number;
  averageChangePercent: number;
  breadthPercent: number;
  score: number;
  explanation: string;
}

export interface DiscoverCategoryGroup {
  name: string;
  themes: RankedDiscoverTheme[];
}

export interface DiscoverDashboard {
  topThemes: RankedDiscoverTheme[];
  trendingNow: RankedDiscoverTheme[];
  beginnerPicks: RankedDiscoverTheme[];
  categories: DiscoverCategoryGroup[];
  partial: boolean;
  updatedAt: string;
}

type CuratedCandidate = {
  ticker: string;
  name: string;
  sector: string;
  industry: string;
  industry_groups: string[];
  risk_bucket: string;
};

const BEGINNER_PICK_SLUGS = [
  'ai-cloud',
  'big-tech-platforms',
  'e-commerce',
  'food-beverage',
  'pharmaceuticals',
  'banks',
];

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function roundTo(value: number, decimals = 1) {
  const multiplier = 10 ** decimals;
  return Math.round(value * multiplier) / multiplier;
}

function buildThemeExplanation(
  themeName: string,
  sectorName: string,
  leaders: string[],
  industryGroups: string[],
  language: string = 'English'
) {
  return buildRankedThemeExplanationLocalized(
    themeName,
    sectorName,
    leaders,
    industryGroups,
    language
  );
}

export async function getDiscoverDashboard(language: string = 'English'): Promise<DiscoverDashboard> {
  const [themeSnapshot, sectorSnapshot] = await Promise.all([
    getThemeRankingSnapshot(language),
    getTopSectorRankings(),
  ]);

  const rankedThemes: RankedDiscoverTheme[] = themeSnapshot.items.map((theme) => ({
    name: theme.name,
    slug: theme.slug,
    sectorName: theme.sectorName,
    sectorSlug: theme.sectorSlug,
    industryGroups: theme.industryGroups,
    leaders: theme.leaders,
    stockCount: theme.stockCount,
    averageChangePercent: theme.changePercent,
    breadthPercent: theme.breadthPercent,
    score: theme.score,
    explanation: theme.explanation,
  }));

  const topThemes = rankedThemes.slice(0, Math.min(6, Math.max(4, rankedThemes.length)));
  const topThemeSlugs = new Set(topThemes.map((theme) => theme.slug));
  const trendingNow = rankedThemes
    .filter((theme) => !topThemeSlugs.has(theme.slug))
    .slice(0, 5);
  const beginnerPicks = BEGINNER_PICK_SLUGS.map((slug) =>
    rankedThemes.find((theme) => theme.slug === slug)
  ).filter((theme): theme is NonNullable<typeof theme> => Boolean(theme));

  const categories = getDiscoverCategoryOrder()
    .map((category) => {
      const themes = category.sectorSlugs.flatMap((sectorSlug) => {
        const sector = CURATED_SECTORS.find((item) => item.slug === sectorSlug);

        if (!sector) {
          return [];
        }

        return sector.themes.map((theme) => {
          const rankedMatch = rankedThemes.find((item) => item.slug === theme.slug);

          if (rankedMatch) {
            return rankedMatch;
          }

          return {
            name: theme.name,
            slug: theme.slug,
            sectorName: sector.name,
            sectorSlug: sector.slug,
            industryGroups: theme.industryGroups,
            leaders: theme.stocks.slice(0, 2).map((stock) => stock.ticker),
            stockCount: theme.stocks.length,
            averageChangePercent: 0,
            breadthPercent: 0,
            score: 0,
            explanation: buildThemeExplanation(
              theme.name,
              sector.name,
              theme.stocks.slice(0, 2).map((stock) => stock.ticker),
              theme.industryGroups,
              language
            ),
          };
        });
      });

      return {
        name: category.name,
        themes,
      };
    })
    .filter((category) => category.themes.length > 0);

  return {
    topThemes,
    trendingNow,
    beginnerPicks,
    categories,
    partial: themeSnapshot.partial || sectorSnapshot.partial,
    updatedAt: themeSnapshot.updatedAt,
  };
}

function riskMatchScore(stockRisk: string, userRisk: string) {
  if (stockRisk === userRisk) return 3;
  if (userRisk === 'medium' && (stockRisk === 'low' || stockRisk === 'high')) return 2;
  if (userRisk === 'high' && stockRisk === 'medium') return 2;
  if (userRisk === 'low' && stockRisk === 'medium') return 2;
  return 1;
}

function industryMatchScore(stockGroups: string[], selectedGroups: string[]) {
  if (!selectedGroups.length) return 1;
  const matches = stockGroups.filter((group) => selectedGroups.includes(group)).length;
  return matches;
}

function normalizeValue(value: string) {
  return value.trim().toLowerCase();
}

function inferRiskBucket(
  sectorName: string,
  themeName: string,
  industryGroups: string[]
): 'low' | 'medium' | 'high' {
  const joined = `${sectorName} ${themeName} ${industryGroups.join(' ')}`.toLowerCase();

  if (
    joined.includes('biotech') ||
    joined.includes('ai chips') ||
    joined.includes('electric vehicles') ||
    joined.includes('social media')
  ) {
    return 'high';
  }

  if (
    joined.includes('consumer staples') ||
    joined.includes('banks') ||
    joined.includes('reit') ||
    joined.includes('utilities')
  ) {
    return 'low';
  }

  return 'medium';
}

function findCuratedThemeMatch(themeValue: string | null | undefined) {
  if (!themeValue) {
    return null;
  }

  const normalizedTheme = normalizeValue(themeValue);

  for (const sector of CURATED_SECTORS) {
    const theme = sector.themes.find(
      (item) =>
        item.slug === themeValue ||
        normalizeValue(item.name) === normalizedTheme
    );

    if (theme) {
      return { sector, theme };
    }
  }

  return null;
}

function buildCandidatesFromThemes(
  sector: CuratedSector,
  themes: CuratedTheme[],
  namesByTicker: Map<string, string>,
  excludeTickers: string[]
) {
  const candidates = new Map<string, CuratedCandidate>();

  themes.forEach((theme) => {
    theme.stocks.forEach((stock) => {
      if (excludeTickers.includes(stock.ticker)) {
        return;
      }

      const existing = candidates.get(stock.ticker);
      const industryGroups = stock.industryGroups.length ? stock.industryGroups : theme.industryGroups;

      if (existing) {
        existing.industry_groups = Array.from(
          new Set([...existing.industry_groups, ...industryGroups])
        );
        return;
      }

      candidates.set(stock.ticker, {
        ticker: stock.ticker,
        name: namesByTicker.get(stock.ticker) || stock.ticker,
        sector: sector.name,
        industry: industryGroups[0] || theme.name || sector.name,
        industry_groups: industryGroups,
        risk_bucket: inferRiskBucket(sector.name, theme.name, industryGroups),
      });
    });
  });

  return Array.from(candidates.values());
}

export async function discoverStocks({
  risk,
  sector,
  theme,
  industryGroups,
  excludeTickers = [],
  language = 'English',
}: DiscoverRequest): Promise<DiscoverResult[]> {
  const normalizedLanguage = normalizeAppLanguage(language);
  const namesByTicker = await getCachedTickerNameMap();
  const curatedSector = sector ? getCuratedSectorBySlug(sector) : null;
  const curatedTheme =
    curatedSector && theme ? getCuratedThemeBySlug(curatedSector.slug, theme) : null;
  const globalThemeMatch = !curatedTheme ? findCuratedThemeMatch(theme) : null;

  let filteredCandidates: CuratedCandidate[] = [];

  if (curatedSector) {
    const themesToUse = curatedTheme ? [curatedTheme] : curatedSector.themes;
    filteredCandidates = buildCandidatesFromThemes(
      curatedSector,
      themesToUse,
      namesByTicker,
      excludeTickers
    );
  } else if (globalThemeMatch) {
    filteredCandidates = buildCandidatesFromThemes(
      globalThemeMatch.sector,
      [globalThemeMatch.theme],
      namesByTicker,
      excludeTickers
    );
  } else {
    filteredCandidates = CURATED_SECTORS.flatMap((sectorItem) =>
      buildCandidatesFromThemes(sectorItem, sectorItem.themes, namesByTicker, excludeTickers)
    );
  }

  if (industryGroups.length) {
    filteredCandidates = filteredCandidates.filter((stock) =>
      stock.industry_groups.some((group) => industryGroups.includes(group))
    );
  }

  const scored = filteredCandidates
    .map((stock) => {
      const score =
        riskMatchScore(stock.risk_bucket, risk) * 10 +
        industryMatchScore(stock.industry_groups || [], industryGroups) * 5;

      return { stock, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const enriched: DiscoverResult[] = [];

  for (const item of scored) {
    try {
      const quote = await fetchQuoteSnapshot(item.stock.ticker, {
        allowFallback: false,
        timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
        retries: 0,
        routeLabel: 'discover-suggestions',
      });

      enriched.push({
        ticker: item.stock.ticker,
        name: item.stock.name,
        reason: `${item.stock.industry} · ${item.stock.risk_bucket} risk profile`,
        explanation: '',
        price: quote?.price,
        changePercent: quote?.changePercent,
      });
    } catch {
      enriched.push({
        ticker: item.stock.ticker,
        name: item.stock.name,
        reason: `${item.stock.industry} · ${item.stock.risk_bucket} risk profile`,
        explanation: '',
      });
    }
  }

  const finalResults: DiscoverResult[] = [];

  for (const stock of enriched.slice(0, 3)) {
    let explanation = stock.reason;

    try {
      explanation = await generateSingleDiscoverExplanation({
        ticker: stock.ticker,
        name: stock.name,
        reason: stock.reason,
        risk,
        theme: curatedTheme?.name || curatedSector?.name || theme || 'General',
        industryGroups,
        language: normalizedLanguage,
      });
    } catch {
      // fallback to reason
    }

    finalResults.push({
      ...stock,
      explanation,
    });
  }

  return finalResults;
}
