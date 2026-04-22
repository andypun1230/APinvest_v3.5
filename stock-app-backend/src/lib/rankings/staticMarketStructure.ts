import { CURATED_SECTORS } from '../../data/discover-taxonomy';

export type RankingProxyDefinition = {
  name: string;
  ticker: string;
  leaders: string[];
  stockCount: number;
  industryGroups: string[];
  inverseColor?: boolean;
};

export type ThemeDefinition = {
  name: string;
  slug: string;
  sectorName: string;
  sectorSlug: string;
  industryGroups: string[];
  leaders: string[];
  stockCount: number;
  scoreBoost: number;
  trendBoost: number;
};

function unique<T>(items: T[]) {
  return Array.from(new Set(items));
}

const SECTOR_PROXY_MAP: Record<string, { ticker: string; leaders: string[] }> = {
  'Information Technology': { ticker: 'XLK', leaders: ['MSFT', 'AAPL'] },
  Semiconductors: { ticker: 'SOXX', leaders: ['NVDA', 'ASML'] },
  'Communication Services': { ticker: 'XLC', leaders: ['META', 'GOOGL'] },
  'Consumer Discretionary': { ticker: 'XLY', leaders: ['AMZN', 'TSLA'] },
  'Consumer Staples': { ticker: 'XLP', leaders: ['KO', 'PG'] },
  Healthcare: { ticker: 'XLV', leaders: ['LLY', 'JNJ'] },
  Financials: { ticker: 'XLF', leaders: ['JPM', 'GS'] },
  Industrials: { ticker: 'XLI', leaders: ['LMT', 'ETN'] },
  Energy: { ticker: 'XLE', leaders: ['XOM', 'CVX'] },
  'Real Estate & Utilities': { ticker: 'XLRE', leaders: ['PLD', 'NEE'] },
};

const THEME_SCORE_BOOSTS: Record<string, number> = {
  'ai-cloud': 9,
  'ai-chips': 9,
  cybersecurity: 7,
  'big-tech-platforms': 7,
  'biotech-innovation': 6,
  'electric-vehicles': 5,
  'clean-energy': 5,
  'fintech-payments': 6,
};

const THEME_TREND_BOOSTS: Record<string, number> = {
  'ai-cloud': 7,
  'ai-chips': 8,
  'nuclear-power': 8,
  'clean-energy': 6,
  'biotech-innovation': 6,
  'defense-aerospace': 5,
  'electric-vehicles': 5,
  'digital-advertising': 5,
};

export const INDEX_DEFINITIONS: RankingProxyDefinition[] = [
  { name: 'S&P 500', ticker: 'SPY', leaders: ['AAPL', 'MSFT'], stockCount: 500, industryGroups: [] },
  { name: 'Nasdaq 100', ticker: 'QQQ', leaders: ['NVDA', 'MSFT'], stockCount: 100, industryGroups: [] },
  { name: 'Dow Jones', ticker: 'DIA', leaders: ['GS', 'UNH'], stockCount: 30, industryGroups: [] },
  { name: 'VIX', ticker: '^VIX', leaders: ['VIX'], stockCount: 1, industryGroups: [], inverseColor: true },
];

export const SECTOR_DEFINITIONS: RankingProxyDefinition[] = CURATED_SECTORS.map((sector) => {
  const proxy = SECTOR_PROXY_MAP[sector.name];
  const uniqueStocks = unique(
    sector.themes.flatMap((theme) => theme.stocks.map((stock) => stock.ticker))
  );

  return {
    name: sector.name,
    ticker: proxy?.ticker || uniqueStocks[0],
    leaders: proxy?.leaders || uniqueStocks.slice(0, 2),
    stockCount: uniqueStocks.length,
    industryGroups: sector.industryGroups,
  };
});

export const THEME_DEFINITIONS: ThemeDefinition[] = CURATED_SECTORS.flatMap((sector) =>
  sector.themes.map((theme) => ({
    name: theme.name,
    slug: theme.slug,
    sectorName: sector.name,
    sectorSlug: sector.slug,
    industryGroups: theme.industryGroups,
    leaders: theme.stocks.slice(0, 3).map((stock) => stock.ticker),
    stockCount: theme.stocks.length,
    scoreBoost: THEME_SCORE_BOOSTS[theme.slug] || 0,
    trendBoost: THEME_TREND_BOOSTS[theme.slug] || 0,
  }))
);

export const DISCOVER_CATEGORY_ORDER: { name: string; sectorSlugs: string[] }[] = [
  {
    name: 'Technology',
    sectorSlugs: ['information-technology', 'semiconductors', 'communication-services'],
  },
  {
    name: 'Healthcare',
    sectorSlugs: ['healthcare'],
  },
  {
    name: 'Energy',
    sectorSlugs: ['energy'],
  },
  {
    name: 'Consumer',
    sectorSlugs: ['consumer-discretionary', 'consumer-staples'],
  },
  {
    name: 'Financials',
    sectorSlugs: ['financials'],
  },
  {
    name: 'Industrials',
    sectorSlugs: ['industrials'],
  },
  {
    name: 'Real Assets & Utilities',
    sectorSlugs: ['real-estate-utilities'],
  },
];

export const BEGINNER_PICK_SLUGS = [
  'ai-cloud',
  'big-tech-platforms',
  'e-commerce',
  'food-beverage',
  'pharmaceuticals',
  'banks',
];
