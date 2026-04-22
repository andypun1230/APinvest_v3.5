import { fetchQuoteSnapshot, FetchQuoteSnapshotOptions, QuoteSnapshot } from './quoteSnapshot';

export type QuoteResult<T = QuoteSnapshot> = {
  symbol: string;
  data: T | null;
  error: string | null;
};

/*
 * Small wrapper for quote requests that never throws.
 * Route handlers can use this to keep returning partial results when a provider
 * times out or only some symbols succeed.
 */
export async function fetchQuoteSafe(
  symbol: string,
  options: FetchQuoteSnapshotOptions = {}
): Promise<QuoteResult> {
  const normalizedSymbol = symbol.trim().toUpperCase();

  try {
    const quote = await fetchQuoteSnapshot(normalizedSymbol, options);

    if (!quote) {
      return {
        symbol: normalizedSymbol,
        data: null,
        error: 'Quote returned no data',
      };
    }

    return {
      symbol: normalizedSymbol,
      data: quote,
      error: null,
    };
  } catch (error) {
    return {
      symbol: normalizedSymbol,
      data: null,
      error: String((error as any)?.message || 'Quote request failed'),
    };
  }
}
