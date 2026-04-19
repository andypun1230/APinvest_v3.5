import { finnhubRequest } from '../lib/finnhub';
import openai from '../lib/openai';
import { getCachedSnapshot, upsertCachedSnapshot } from '../lib/cache';
import { explainStockPrompt, whyMovedPrompt } from '../prompts';

export interface StockSummary {
  ticker: string;
  name: string;
  price: number;
  changePercent: number;
  sector: string;
  industry: string;
  story: string;
  trend: string;
  strength: number;
  risk: number;
  momentum: string;
  whyMoved: string;
  similarStocks: { ticker: string; reason: string }[];
  news: { headline: string; source: string; datetime: string }[];
}

export async function searchStocks(query: string) {
  if (!query) return [];

  try {
    const data = await finnhubRequest('search', { q: query });

    return (data.result || []).map((item: any) => ({
      ticker: item.symbol,
      name: item.description,
      type: item.type,
    }));
  } catch (e) {
    console.error('searchStocks error:', e);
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

export async function getStockSummary(ticker: string): Promise<StockSummary> {
  const symbol = ticker.toUpperCase();

  let quote: any = {};
  let profile: any = {};
  let news: any[] = [];

  try {
    const cached = await getCachedSnapshot(symbol);

    if (cached) {
      quote = cached.quote_json;
      profile = cached.profile_json;
      news = cached.news_json;
    } else {
      quote = await finnhubRequest('quote', { symbol });
      profile = await finnhubRequest('stock/profile2', { symbol });

      const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .substring(0, 10);
      const to = new Date().toISOString().substring(0, 10);

      news = await finnhubRequest('company-news', { symbol, from, to });

      await upsertCachedSnapshot(symbol, quote, profile, news);
    }
  } catch (e) {
    console.error('Finnhub error:', e);
  }

  const changePercent = typeof quote?.dp === 'number' ? quote.dp : 0;

  const trendCategory = getTrendLabel(changePercent);
  const momentum = getMomentumLabel(changePercent);
  const strengthScore = getStrengthScore(changePercent);
  const riskScore = getRiskScore(profile?.finnhubIndustry || '');

  // ✅ SAFE OPENAI CALL (EXPLAIN)
  let story = 'No explanation available.';
  try {
    const explainResponse = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        { role: 'system', content: explainStockPrompt },
        {
          role: 'user',
          content: `Company: ${profile?.name || symbol}\nIndustry: ${profile?.finnhubIndustry || 'Unknown'}`,
        },
      ],
      max_tokens: 120,
    });

    story =
      explainResponse?.choices?.[0]?.message?.content?.trim() ||
      'No explanation available.';
  } catch (e) {
    console.error('OpenAI explain error:', e);
  }

  // ✅ SAFE OPENAI CALL (WHY MOVED)
  let whyMoved = 'No movement explanation.';
  try {
    const whyResponse = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        { role: 'system', content: whyMovedPrompt },
        {
          role: 'user',
          content: `Symbol: ${symbol}\nRecent news: ${(news || [])
            .slice(0, 3)
            .map((n: any) => n.headline)
            .join('; ')}`,
        },
      ],
      max_tokens: 60,
    });

    whyMoved =
      whyResponse?.choices?.[0]?.message?.content?.trim() ||
      'No movement explanation.';
  } catch (e) {
    console.error('OpenAI whyMoved error:', e);
  }

  // ✅ SAFE PEERS
  let similar: { ticker: string; reason: string }[] = [];
  try {
    const peers = await finnhubRequest('stock/peers', { symbol });

    const uniquePeers = Array.from(
      new Set((peers || []).filter((peer: string) => peer && peer !== symbol))
    );

    similar = uniquePeers.slice(0, 3).map((peer: string) => ({
      ticker: peer,
      reason: 'Peer company',
    }));
  } catch (e) {
    console.error('Peers error:', e);
  }

  return {
    ticker: symbol,
    name: profile?.name || symbol,
    price: quote?.c ?? 0,
    changePercent,
    sector: profile?.finnhubIndustry || 'Unknown',
    industry: profile?.finnhubIndustry || 'Unknown',
    story,
    trend: trendCategory,
    strength: strengthScore,
    risk: riskScore,
    momentum,
    whyMoved,
    similarStocks: similar,
    news: (news || []).slice(0, 5).map((n: any) => ({
      headline: n.headline,
      source: n.source,
      datetime: n.datetime,
    })),
  };
}