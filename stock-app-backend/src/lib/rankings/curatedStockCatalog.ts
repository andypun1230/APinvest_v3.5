import { CURATED_SECTORS } from '../../data/discover-taxonomy';
import { getCachedSearchCatalog } from '../api/marketOverviewCache';
import { sanitizeCompanyName } from '../company-name';

export type CuratedStockCatalogEntry = {
  ticker: string;
  sectorNames: string[];
  themeNames: string[];
  industryGroups: string[];
};

type StockNameRow = {
  ticker: string;
  name: string | null;
};

export function buildCuratedStockCatalog() {
  const stockMap = new Map<string, CuratedStockCatalogEntry>();

  CURATED_SECTORS.forEach((sector) => {
    sector.themes.forEach((theme) => {
      theme.stocks.forEach((stock) => {
        const existing = stockMap.get(stock.ticker) || {
          ticker: stock.ticker,
          sectorNames: [],
          themeNames: [],
          industryGroups: [],
        };

        existing.sectorNames = Array.from(new Set([...existing.sectorNames, sector.name]));
        existing.themeNames = Array.from(new Set([...existing.themeNames, theme.name]));
        existing.industryGroups = Array.from(
          new Set([...existing.industryGroups, ...stock.industryGroups, ...theme.industryGroups])
        );

        stockMap.set(stock.ticker, existing);
      });
    });
  });

  return Array.from(stockMap.values());
}

async function loadTickerNamesFromSupabase(tickers: string[]) {
  try {
    const { supabaseAdmin } = await import('../supabase');
    const { data, error } = await supabaseAdmin
      .from('stocks_master')
      .select('ticker, name')
      .in('ticker', tickers)
      .eq('is_active', true);

    if (error) {
      throw error;
    }

    return new Map(
      ((data || []) as StockNameRow[]).map((row) => [
        row.ticker,
        sanitizeCompanyName(row.name, row.ticker) || row.ticker,
      ])
    );
  } catch (error) {
    // Search and Discover should keep working even when database naming data
    // is temporarily unavailable, so we fall back to ticker-only labels.
    console.warn('Ticker name lookup fell back to local symbols:', error);
    return null;
  }
}

export async function getCachedTickerNameMap() {
  const stockCatalog = buildCuratedStockCatalog();
  const fallbackMap = new Map(stockCatalog.map((item) => [item.ticker, item.ticker]));

  return getCachedSearchCatalog(async () => {
    const supabaseNames = await loadTickerNamesFromSupabase(
      stockCatalog.map((item) => item.ticker)
    );

    if (!supabaseNames) {
      return fallbackMap;
    }

    const merged = new Map(fallbackMap);
    supabaseNames.forEach((name, ticker) => {
      merged.set(ticker, name);
    });

    return merged;
  });
}
