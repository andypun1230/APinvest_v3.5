import { getOrCreateCachedData } from './dataCache';

export const HOME_OVERVIEW_TTL_MS = 3 * 60 * 1000;
export const HOME_SUMMARY_TTL_MS = 3 * 60 * 1000;
export const SECTOR_RANKINGS_TTL_MS = 10 * 60 * 1000;
export const THEME_RANKINGS_TTL_MS = 10 * 60 * 1000;
export const STOCK_SUMMARY_TTL_MS = 45 * 1000;
export const BASIC_STOCK_SUMMARY_TTL_MS = 45 * 1000;
export const SEARCH_CATALOG_TTL_MS = 15 * 60 * 1000;
export const SEARCH_MARKET_LIST_TTL_MS = 90 * 1000;

export function getCachedHomeOverview<T>(loader: () => Promise<T>) {
  return getOrCreateCachedData('home-overview', HOME_OVERVIEW_TTL_MS, loader);
}

export function getCachedHomeSummary<T>(loader: () => Promise<T>) {
  return getOrCreateCachedData('home-summary', HOME_SUMMARY_TTL_MS, loader);
}

export function getCachedSectorRankings<T>(loader: () => Promise<T>) {
  return getOrCreateCachedData('sector-rankings', SECTOR_RANKINGS_TTL_MS, loader);
}

export function getCachedThemeRankings<T>(loader: () => Promise<T>) {
  return getOrCreateCachedData('theme-rankings', THEME_RANKINGS_TTL_MS, loader);
}

export function getCachedStockSummary<T>(
  ticker: string,
  language: string,
  loader: () => Promise<T>
) {
  return getOrCreateCachedData(
    `stock-summary:${ticker.toUpperCase()}:${language}`,
    STOCK_SUMMARY_TTL_MS,
    loader
  );
}

export function getCachedBasicStockSummary<T>(
  ticker: string,
  language: string,
  loader: () => Promise<T>
) {
  return getOrCreateCachedData(
    `basic-stock-summary:${ticker.toUpperCase()}:${language}`,
    BASIC_STOCK_SUMMARY_TTL_MS,
    loader
  );
}

export function getCachedSearchCatalog<T>(loader: () => Promise<T>) {
  return getOrCreateCachedData('search-catalog', SEARCH_CATALOG_TTL_MS, loader);
}

export function getCachedSearchMarketList<T>(loader: () => Promise<T>) {
  return getOrCreateCachedData('search-market-list', SEARCH_MARKET_LIST_TTL_MS, loader);
}
