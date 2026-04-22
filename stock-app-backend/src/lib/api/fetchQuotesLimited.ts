type FetchQuotesLimitedOptions<T> = {
  tickers: string[];
  fetcher: (ticker: string) => Promise<T | null>;
  concurrency?: number;
  label?: string;
};

type FetchQuotesLimitedResult<T> = {
  results: T[];
  failedTickers: string[];
};

/*
 * Small worker pool used for quote requests.
 * It keeps the app from opening too many sockets at once while still returning
 * partial data when a few symbols fail.
 */
export async function fetchQuotesLimited<T extends { ticker: string }>(
  options: FetchQuotesLimitedOptions<T>
): Promise<FetchQuotesLimitedResult<T>> {
  const {
    tickers,
    fetcher,
    concurrency = 4,
    label = 'quote',
  } = options;

  const uniqueTickers = Array.from(
    new Set(tickers.map((ticker) => ticker.trim().toUpperCase()).filter(Boolean))
  );

  if (!uniqueTickers.length) {
    return {
      results: [],
      failedTickers: [],
    };
  }

  const orderedResults: (T | null)[] = new Array(uniqueTickers.length).fill(null);
  const failedTickers: string[] = [];
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < uniqueTickers.length) {
      const currentIndex = nextIndex;
      const ticker = uniqueTickers[currentIndex];
      nextIndex += 1;

      try {
        const quote = await fetcher(ticker);
        if (quote) {
          orderedResults[currentIndex] = quote;
        } else {
          failedTickers.push(ticker);
        }
      } catch (error) {
        console.warn(`Failed to fetch ${label} for ${ticker}:`, error);
        failedTickers.push(ticker);
      }
    }
  }

  const workerCount = Math.min(Math.max(concurrency, 1), uniqueTickers.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return {
    results: orderedResults.filter((item): item is T => Boolean(item)),
    failedTickers,
  };
}
