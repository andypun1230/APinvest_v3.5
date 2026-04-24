import { CURATED_SECTORS } from '../data/discover-taxonomy';
import {
  getCachedBasicStockSummary,
  getCachedStockSummary,
} from '../lib/api/marketOverviewCache';
import {
  DETAIL_NEWS_TIMEOUT_MS,
  DETAIL_PERFORMANCE_TIMEOUT_MS,
  DETAIL_PROFILE_TIMEOUT_MS,
  DETAIL_SEARCH_TIMEOUT_MS,
  QUOTE_FALLBACK_TIMEOUT_MS,
  QUOTE_PRIMARY_TIMEOUT_MS,
} from '../lib/api/quoteProviderConfig';
import { fetchQuoteSnapshot } from '../lib/api/quoteSnapshot';
import { sanitizeAiText } from '../lib/ai/sanitize-ai-text';
import { buildStockWhyItMatters, WhyItMattersBlock } from '../lib/explanations/why-it-matters';
import { finnhubRequest } from '../lib/finnhub';
import openai from '../lib/openai';
import { fetchYahooChart } from '../lib/providers/yahoo';
import { getCachedSnapshot, upsertCachedSnapshot } from '../lib/cache';
import { sanitizeCompanyName } from '../lib/company-name';
import {
  buildCompanyDescription,
  buildQuickTakeaway,
} from '../lib/explanations/detail-copy';
import { AppLanguage, getAiLanguageInstruction, isTraditionalChinese, normalizeAppLanguage } from '../lib/i18n/app-language';
import { buildDisplayNewsHeadlines, DisplayNewsHeadline } from '../lib/i18n/news-headlines';
import { explainStockPrompt, whyMovedPrompt } from '../prompts';

export interface StockSummary {
  ticker: string;
  name: string;
  logoUrl?: string;
  price: number;
  changePercent: number;
  dailyChangePercent: number;
  monthlyChangePercent: number | null;
  yearlyChangePercent: number | null;
  sector: string;
  industry: string;
  companyDescription: string;
  quickTakeaway: string;
  story: string;
  trend: string;
  strength: number;
  risk: number;
  momentum: string;
  whyMoved: string;
  whyItMattersBlock: WhyItMattersBlock;
  similarStocks: { ticker: string; reason: string }[];
  news: StockNewsItem[];
  isCurated: boolean;
  limitedData: boolean;
}

export interface BasicStockSummary {
  ticker: string;
  name: string;
  logoUrl?: string;
  price: number;
  changePercent: number;
  dailyChangePercent: number;
  monthlyChangePercent: number | null;
  yearlyChangePercent: number | null;
  sector: string;
  industry: string;
  companyDescription: string;
  quickTakeaway: string;
  trend: string;
  strength: number;
  risk: number;
  momentum: string;
  whyItMattersBlock: WhyItMattersBlock;
  isCurated: boolean;
  limitedData: boolean;
}

export type SimilarStockItem = { ticker: string; reason: string };
export type StockNewsItem = DisplayNewsHeadline;

type LocalStockContext = {
  sectorName: string | null;
  industryLabel: string | null;
  themeNames: string[];
  industryGroups: string[];
  similarStocks: SimilarStockItem[];
};

function withLanguageInstruction(prompt: string, language?: string | null) {
  return `${prompt.trim()}\n\nLanguage:\n- ${getAiLanguageInstruction(language)}`;
}

export async function searchStocks(query: string) {
  if (!query) return [];

  try {
    const data = await finnhubRequest(
      'search',
      { q: query },
      {
        timeoutMs: DETAIL_SEARCH_TIMEOUT_MS,
        retries: 0,
      }
    );

    return (data.result || []).map((item: any) => ({
      ticker: item.symbol,
      name: sanitizeCompanyName(item.description, item.symbol) || item.symbol,
      type: item.type,
    }));
  } catch (error) {
    console.error('searchStocks error:', error);
    return [];
  }
}

function getMomentumLabel(changePercent: number) {
  if (changePercent >= 2) return 'strong';
  if (changePercent >= 0) return 'mixed';
  return 'weak';
}

function getTrendLabel(changePercent: number) {
  if (changePercent >= 1.5) return 'strong';
  if (changePercent >= -1) return 'mixed';
  return 'weak';
}

function getRiskScore(industry: string) {
  const text = (industry || '').toLowerCase();

  if (
    text.includes('biotech') ||
    text.includes('quantum') ||
    text.includes('crypto') ||
    text.includes('automobiles')
  ) return 3;

  if (
    text.includes('semiconductor') ||
    text.includes('software') ||
    text.includes('defense') ||
    text.includes('cloud')
  ) return 2;

  return 1;
}

function getStrengthScore(changePercent: number) {
  if (changePercent >= 3) return 4;
  if (changePercent >= 1) return 3;
  if (changePercent >= 0) return 2;
  return 1;
}

function roundPercent(value: number | null) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return null;
  }

  return Math.round(value * 100) / 100;
}

function findLocalStockContext(symbol: string): LocalStockContext {
  const matches = CURATED_SECTORS.flatMap((sector) =>
    sector.themes.flatMap((theme) =>
      theme.stocks
        .filter((stock) => stock.ticker === symbol)
        .map((stock) => ({
          sectorName: sector.name,
          themeName: theme.name,
          industryGroups: stock.industryGroups.length ? stock.industryGroups : theme.industryGroups,
          relatedTickers: theme.stocks.map((themeStock) => themeStock.ticker),
        }))
    )
  );

  if (!matches.length) {
    return {
      sectorName: null,
      industryLabel: null,
      themeNames: [],
      industryGroups: [],
      similarStocks: [],
    };
  }

  const firstMatch = matches[0];
  const similarTickers = Array.from(
    new Set(matches.flatMap((match) => match.relatedTickers.filter((ticker) => ticker !== symbol)))
  ).slice(0, 3);

  return {
    sectorName: firstMatch.sectorName,
    industryLabel: firstMatch.industryGroups[0] || firstMatch.themeName,
    themeNames: Array.from(new Set(matches.map((match) => match.themeName))),
    industryGroups: Array.from(
      new Set(matches.flatMap((match) => match.industryGroups.filter(Boolean)))
    ),
    similarStocks: similarTickers.map((ticker) => ({
      ticker,
      reason: `Related to ${firstMatch.themeName}`,
    })),
  };
}

export function getSimilarStocksForSymbol(symbol: string) {
  return findLocalStockContext(symbol.toUpperCase()).similarStocks;
}

function buildWhyMovedFallback(symbol: string, language?: string | null) {
  return isTraditionalChinese(language)
    ? `${symbol} 暫時沒有明顯的新消息，短線仍要看板塊和市場情緒。`
    : `${symbol} has no clear fresh catalyst right now, so sector and market sentiment still matter most.`;
}

async function fetchYahooPerformanceMetrics(
  symbol: string,
  currentPrice: number,
  dailyChangePercent: number
) {
  try {
    // provider-layer cleanup
    // direct axios usage through the shared Yahoo helper keeps this path simple.
    const response = await fetchYahooChart(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1y`,
      {
        timeoutMs: DETAIL_PERFORMANCE_TIMEOUT_MS,
        retries: 1,
      }
    );

    const data = response.data;
    const result = data?.chart?.result?.[0];
    const closes = (result?.indicators?.quote?.[0]?.close || []).filter(
      (value: unknown) => typeof value === 'number'
    ) as number[];

    const latestClose =
      typeof result?.meta?.regularMarketPrice === 'number'
        ? result.meta.regularMarketPrice
        : typeof currentPrice === 'number' && currentPrice > 0
        ? currentPrice
        : closes[closes.length - 1];

    if (typeof latestClose !== 'number' || !closes.length) {
      return {
        dailyChangePercent: roundPercent(dailyChangePercent) ?? 0,
        monthlyChangePercent: null,
        yearlyChangePercent: null,
      };
    }

    const monthlyBaseIndex = Math.max(closes.length - 22, 0);
    const monthlyBase = closes[monthlyBaseIndex];
    const yearlyBase = closes[0];

    return {
      dailyChangePercent: roundPercent(dailyChangePercent) ?? 0,
      monthlyChangePercent:
        typeof monthlyBase === 'number' && monthlyBase > 0
          ? roundPercent(((latestClose - monthlyBase) / monthlyBase) * 100)
          : null,
      yearlyChangePercent:
        typeof yearlyBase === 'number' && yearlyBase > 0
          ? roundPercent(((latestClose - yearlyBase) / yearlyBase) * 100)
          : null,
    };
  } catch (error) {
    console.error(`Yahoo performance metrics error for ${symbol}:`, error);
    return {
      dailyChangePercent: roundPercent(dailyChangePercent) ?? 0,
      monthlyChangePercent: null,
      yearlyChangePercent: null,
    };
  }
}

async function fetchCachedProfileAndNews(symbol: string) {
  let quote: any = {};
  let profile: any = {};
  let news: any[] = [];

  try {
    const cached = await getCachedSnapshot(symbol);

    if (cached) {
      quote = cached.quote_json || {};
      profile = cached.profile_json || {};
      news = cached.news_json || [];
      return { quote, profile, news };
    }
  } catch (error) {
    console.error('Cached snapshot read error:', error);
  }

  try {
    profile = await finnhubRequest(
      'stock/profile2',
      { symbol },
      {
        timeoutMs: DETAIL_PROFILE_TIMEOUT_MS,
        retries: 0,
      }
    );
  } catch (error) {
    console.error('Profile fetch error:', error);
  }

  try {
    const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .substring(0, 10);
    const to = new Date().toISOString().substring(0, 10);

    news = await finnhubRequest(
      'company-news',
      { symbol, from, to },
      {
        timeoutMs: DETAIL_NEWS_TIMEOUT_MS,
        retries: 0,
      }
    );
  } catch (error) {
    console.error('News fetch error:', error);
  }

  try {
    await upsertCachedSnapshot(symbol, quote, profile, news);
  } catch (error) {
    console.error('Cached snapshot write error:', error);
  }

  return { quote, profile, news };
}

async function buildBasicStockSummary(
  symbol: string,
  language: AppLanguage
): Promise<BasicStockSummary> {
  const localContext = findLocalStockContext(symbol);
  const isCurated = Boolean(localContext.sectorName || localContext.themeNames.length);
  const freshQuote = await fetchQuoteSnapshot(symbol, {
    allowFallback: true,
    timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
    retries: 0,
    fallbackTimeoutMs: QUOTE_FALLBACK_TIMEOUT_MS,
    fallbackRetries: 0,
    routeLabel: 'stock-detail-basic',
  });
  const cachedDetail = await fetchCachedProfileAndNews(symbol);

  const price =
    freshQuote?.price ??
    (typeof cachedDetail.quote?.c === 'number' ? cachedDetail.quote.c : 0);
  const changePercent =
    freshQuote?.changePercent ??
    (typeof cachedDetail.quote?.dp === 'number' ? cachedDetail.quote.dp : 0);
  const industryLabel =
    cachedDetail.profile?.finnhubIndustry || localContext.industryLabel || 'Unknown';
  const sectorLabel = localContext.sectorName || cachedDetail.profile?.finnhubIndustry || 'Unknown';
  const name = sanitizeCompanyName(cachedDetail.profile?.name, symbol) || symbol;

  const trendCategory = getTrendLabel(changePercent);
  const momentum = getMomentumLabel(changePercent);
  const strengthScore = getStrengthScore(changePercent);
  const riskScore = getRiskScore(industryLabel);
  const performanceMetrics = await fetchYahooPerformanceMetrics(
    symbol,
    price,
    changePercent
  );
  const companyDescription = buildCompanyDescription(
    {
      ticker: symbol,
      name,
      sector: sectorLabel,
      industry: industryLabel,
      themeNames: localContext.themeNames,
      industryGroups: localContext.industryGroups,
    },
    language
  );
  const quickTakeaway = buildQuickTakeaway(
    {
      trend: trendCategory,
      momentum,
      strength: strengthScore,
      risk: riskScore,
      changePercent,
    },
    language
  );

  return {
    ticker: symbol,
    name,
    logoUrl: typeof cachedDetail.profile?.logo === 'string' ? cachedDetail.profile.logo : undefined,
    price,
    changePercent,
    dailyChangePercent: performanceMetrics.dailyChangePercent,
    monthlyChangePercent: performanceMetrics.monthlyChangePercent,
    yearlyChangePercent: performanceMetrics.yearlyChangePercent,
    sector: sectorLabel,
    industry: industryLabel,
    companyDescription,
    quickTakeaway,
    trend: trendCategory,
    strength: strengthScore,
    risk: riskScore,
    momentum,
    whyItMattersBlock: buildStockWhyItMatters(
      {
        name,
        sector: sectorLabel,
        industry: industryLabel,
        trend: trendCategory,
        momentum,
        risk: riskScore,
        themeNames: localContext.themeNames,
        industryGroups: localContext.industryGroups,
      },
      language
    ),
    isCurated,
    limitedData: !isCurated,
  };
}

export async function getBasicStockSummary(
  ticker: string,
  language: AppLanguage | string | null = 'English'
): Promise<BasicStockSummary> {
  const symbol = ticker.toUpperCase();
  const normalizedLanguage = normalizeAppLanguage(language);

  return getCachedBasicStockSummary(symbol, normalizedLanguage, () =>
    buildBasicStockSummary(symbol, normalizedLanguage)
  );
}

export async function getStockNews(
  ticker: string,
  language: AppLanguage | string | null = 'English'
): Promise<StockNewsItem[]> {
  const symbol = ticker.toUpperCase();
  const cachedDetail = await fetchCachedProfileAndNews(symbol);

  const newsItems = (cachedDetail.news || []).slice(0, 5).map((item: any) => ({
    headline: item.headline,
    source: item.source,
    datetime: item.datetime,
    url: item.url,
  }));

  return buildDisplayNewsHeadlines(newsItems, language);
}

export async function getStockWhyMoved(
  ticker: string,
  language: AppLanguage | string | null = 'English'
) {
  const symbol = ticker.toUpperCase();
  const normalizedLanguage = normalizeAppLanguage(language);
  const cachedDetail = await fetchCachedProfileAndNews(symbol);

  try {
    const whyResponse = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        { role: 'system', content: withLanguageInstruction(whyMovedPrompt, normalizedLanguage) },
        {
          role: 'user',
          content: `Symbol: ${symbol}\nRecent news: ${(cachedDetail.news || [])
            .slice(0, 3)
            .map((item: any) => item.headline)
            .join('; ')}`,
        },
      ],
      max_tokens: 120,
    });

    return sanitizeAiText(
      whyResponse?.choices?.[0]?.message?.content?.trim() ||
        buildWhyMovedFallback(symbol, normalizedLanguage)
    );
  } catch (error) {
    console.error('OpenAI whyMoved error:', error);
    return buildWhyMovedFallback(symbol, normalizedLanguage);
  }
}

async function buildStockSummary(symbol: string, language: AppLanguage): Promise<StockSummary> {
  const localContext = findLocalStockContext(symbol);
  const basicSummary = await getBasicStockSummary(symbol, language);
  const cachedDetail = await fetchCachedProfileAndNews(symbol);
  const news = await getStockNews(symbol, language);

  let story = isTraditionalChinese(language) ? '暫時未有解釋。' : 'No explanation available.';
  try {
    const explainResponse = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        { role: 'system', content: withLanguageInstruction(explainStockPrompt, language) },
        {
          role: 'user',
          content: `Company: ${cachedDetail.profile?.name || symbol}\nIndustry: ${basicSummary.industry}\nWrite a beginner-friendly explanation in no more than 3 short sentences.`,
        },
      ],
      max_tokens: 100,
    });

    story = sanitizeAiText(
      explainResponse?.choices?.[0]?.message?.content?.trim() ||
        (isTraditionalChinese(language) ? '暫時未有解釋。' : 'No explanation available.')
    );
  } catch (error) {
    console.error('OpenAI explain error:', error);
  }

  const whyMoved = await getStockWhyMoved(symbol, language);

  return {
    ...basicSummary,
    story,
    whyMoved,
    whyItMattersBlock: buildStockWhyItMatters(
      {
        name: basicSummary.name,
        sector: basicSummary.sector,
        industry: basicSummary.industry,
        whyMoved,
        trend: basicSummary.trend,
        momentum: basicSummary.momentum,
        risk: basicSummary.risk,
        themeNames: localContext.themeNames,
        industryGroups: localContext.industryGroups,
      },
      language
    ),
    similarStocks: localContext.similarStocks,
    news,
  };
}

export async function getStockSummary(
  ticker: string,
  language: AppLanguage | string | null = 'English'
): Promise<StockSummary> {
  const symbol = ticker.toUpperCase();
  const normalizedLanguage = normalizeAppLanguage(language);

  return getCachedStockSummary(symbol, normalizedLanguage, () =>
    buildStockSummary(symbol, normalizedLanguage)
  );
}
