import { supabase } from './supabase';

/*
 * A simple cache layer backed by the cached_stock_snapshots table.  This
 * function tries to fetch the cached record for a ticker and returns it if
 * it is recent enough; otherwise it returns null so that the caller can
 * refresh the data from the external provider.  The refresh logic (fetch
 * and upsert) should live in the services layer.
 */

export interface CachedSnapshot {
  ticker: string;
  quote_json: any;
  profile_json: any;
  news_json: any;
  updated_at: string;
}

// Maximum age of a cache entry in milliseconds (e.g. 10 minutes)
const MAX_CACHE_AGE_MS = 10 * 60 * 1000;

export async function getCachedSnapshot(ticker: string): Promise<CachedSnapshot | null> {
  const { data, error } = await supabase
    .from<CachedSnapshot>('cached_stock_snapshots')
    .select('*')
    .eq('ticker', ticker)
    .single();
  if (error) {
    // Not found or other error, treat as cache miss
    return null;
  }
  const updated = new Date(data.updated_at).getTime();
  if (Date.now() - updated > MAX_CACHE_AGE_MS) {
    return null;
  }
  return data;
}

export async function upsertCachedSnapshot(ticker: string, quote: any, profile: any, news: any) {
  await supabase.from('cached_stock_snapshots').upsert({
    ticker,
    quote_json: quote,
    profile_json: profile,
    news_json: news,
    updated_at: new Date().toISOString(),
  });
}