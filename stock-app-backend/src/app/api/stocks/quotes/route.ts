import { NextResponse } from 'next/server';
import { fetchQuotesLimited } from '../../../../lib/api/fetchQuotesLimited';
import { fetchQuoteSnapshot } from '../../../../lib/api/quoteSnapshot';
import { QUOTE_PRIMARY_TIMEOUT_MS } from '../../../../lib/api/quoteProviderConfig';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tickersParam = searchParams.get('tickers') || '';

    const tickers = tickersParam
      .split(',')
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 30);

    if (tickers.length === 0) {
      return NextResponse.json([]);
    }

    const { results: quotes, failedTickers } = await fetchQuotesLimited({
      tickers,
      fetcher: (ticker) =>
        fetchQuoteSnapshot(ticker, {
          allowFallback: false,
          timeoutMs: QUOTE_PRIMARY_TIMEOUT_MS,
          retries: 0,
          routeLabel: 'watchlist-quotes',
        }),
      concurrency: 3,
      label: 'watchlist quote',
    });

    const results = [
      ...quotes,
      ...failedTickers.map((ticker) => ({
        ticker,
        price: 0,
        changePercent: 0,
      })),
    ];

    return NextResponse.json(results);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
