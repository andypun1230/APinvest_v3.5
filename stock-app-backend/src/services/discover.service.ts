import { supabaseAdmin } from '../lib/supabase';
import { finnhubRequest } from '../lib/finnhub';
import { discoverStockExplanations } from './ai.service';
import { generateSingleDiscoverExplanation } from './ai.service';

export interface DiscoverRequest {
  risk: 'low' | 'medium' | 'high';
  theme: string;
  industryGroups: string[];
  excludeTickers?: string[];
}

export interface DiscoverResult {
  ticker: string;
  name: string;
  reason: string;
  explanation: string;
  price?: number;
  changePercent?: number;
}

type StockRow = {
  ticker: string;
  name: string;
  sector: string;
  industry: string;
  theme_tags: string[];
  industry_groups: string[];
  market_cap_bucket: string;
  risk_bucket: string;
};

function riskMatchScore(stockRisk: string, userRisk: string) {
  if (stockRisk === userRisk) return 3;
  if (userRisk === 'medium' && (stockRisk === 'low' || stockRisk === 'high')) return 2;
  if (userRisk === 'high' && stockRisk === 'medium') return 2;
  if (userRisk === 'low' && stockRisk === 'medium') return 2;
  return 1;
}

function industryMatchScore(stockGroups: string[], selectedGroups: string[]) {
  if (!selectedGroups.length) return 1;
  const matches = stockGroups.filter((g) => selectedGroups.includes(g)).length;
  return matches;
}

export async function discoverStocks({
  risk,
  theme,
  industryGroups,
  excludeTickers = [],
}: DiscoverRequest): Promise<DiscoverResult[]> {
  const { data, error } = await supabaseAdmin
    .from('stocks_master')
    .select('*')
    .contains('theme_tags', [theme])
    .eq('is_active', true);

  if (error) throw error;

  const candidates = (data || []) as StockRow[];
  const filteredCandidates = candidates.filter(
    (stock) => !excludeTickers.includes(stock.ticker)
  );

  const scored = filteredCandidates
    .map((stock) => {
      const score =
        riskMatchScore(stock.risk_bucket, risk) * 10 +
        industryMatchScore(stock.industry_groups || [], industryGroups) * 5;

      return { stock, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  const enriched: DiscoverResult[] = [];

  for (const item of scored) {
    try {
      const quote = await finnhubRequest('quote', { symbol: item.stock.ticker });

      enriched.push({
        ticker: item.stock.ticker,
        name: item.stock.name,
        reason: `${item.stock.industry} · ${item.stock.risk_bucket} risk profile`,
        explanation: '',
        price: quote.c,
        changePercent: quote.dp,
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

  const finalResults = [];

for (const stock of enriched.slice(0, 5)) {
  let explanation = stock.reason;

  try {
    explanation = await generateSingleDiscoverExplanation({
      ticker: stock.ticker,
      name: stock.name,
      reason: stock.reason,
      risk,
      theme,
      industryGroups,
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