import { NextResponse } from 'next/server';
import { finnhubRequest } from '../../../../lib/finnhub';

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

    const results = [];

    for (const ticker of tickers) {
      try {
        const quote = await finnhubRequest('quote', { symbol: ticker });

        results.push({
          ticker,
          price: typeof quote?.c === 'number' ? quote.c : 0,
          changePercent: typeof quote?.dp === 'number' ? quote.dp : 0,
        });
      } catch (e) {
        results.push({
          ticker,
          price: 0,
          changePercent: 0,
        });
      }
    }

    return NextResponse.json(results);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}