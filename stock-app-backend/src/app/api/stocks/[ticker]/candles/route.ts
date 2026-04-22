export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { NextResponse } from 'next/server';
import {
  DETAIL_CANDLES_FALLBACK_TIMEOUT_MS,
  DETAIL_CANDLES_PRIMARY_TIMEOUT_MS,
} from '../../../../../lib/api/quoteProviderConfig';
import { finnhubRequest } from '../../../../../lib/finnhub';
import { fetchYahooChart } from '../../../../../lib/providers/yahoo';

function mapResolutionToYahooInterval(resolution: string, days: number) {
  if (resolution === 'W') return '1wk';
  if (resolution === 'M') return '1mo';
  if (['1', '5', '15', '30', '60'].includes(resolution)) {
    return days <= 7 ? '1h' : '1d';
  }
  return days <= 7 ? '1h' : '1d';
}

async function fetchYahooCandles(ticker: string, from: number, to: number, resolution: string, days: number) {
  const interval = mapResolutionToYahooInterval(resolution, days);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    ticker
  )}?period1=${from}&period2=${to}&interval=${interval}`;

  // provider-layer cleanup
  // direct axios usage via the shared Yahoo helper, preserving route behavior.
  const response = await fetchYahooChart(url, {
    timeoutMs: DETAIL_CANDLES_FALLBACK_TIMEOUT_MS,
    retries: 0,
  });

  const payload = response.data;
  const result = payload?.chart?.result?.[0];
  const timestamps = Array.isArray(result?.timestamp) ? result.timestamp : [];
  const closes = Array.isArray(result?.indicators?.quote?.[0]?.close)
    ? result.indicators.quote[0].close.filter((value: unknown) => typeof value === 'number')
    : [];

  return {
    closes,
    timestamps,
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params;
    const { searchParams } = new URL(request.url);

    const resolution = searchParams.get('resolution') || 'D';
    const days = Number(searchParams.get('days') || '30');

    const to = Math.floor(Date.now() / 1000);
    const from = to - days * 24 * 60 * 60;

    let data: any;

    try {
      data = await finnhubRequest(
        'stock/candle',
        {
          symbol: ticker.toUpperCase(),
          resolution,
          from,
          to,
        },
        {
          timeoutMs: DETAIL_CANDLES_PRIMARY_TIMEOUT_MS,
          retries: 0,
        }
      );
    } catch (err) {
      console.warn(`Candle fetch failed for ${ticker}:`, err);

      try {
        const yahooData = await fetchYahooCandles(
          ticker.toUpperCase(),
          from,
          to,
          resolution,
          days
        );
        return NextResponse.json(yahooData);
      } catch (fallbackError) {
        console.warn(`Yahoo candle fallback failed for ${ticker}:`, fallbackError);
        return NextResponse.json({ closes: [], timestamps: [], partial: true });
      }
    }

    if (!data || data.s !== 'ok' || !Array.isArray(data.c)) {
      try {
        const yahooData = await fetchYahooCandles(
          ticker.toUpperCase(),
          from,
          to,
          resolution,
          days
        );
        return NextResponse.json(yahooData);
      } catch (fallbackError) {
        console.warn(`Yahoo candle fallback failed for ${ticker}:`, fallbackError);
        return NextResponse.json({ closes: [], timestamps: [], partial: true });
      }
    }

    return NextResponse.json({
      closes: data.c,
      timestamps: Array.isArray(data.t) ? data.t : [],
    });
  } catch (e: any) {
    console.warn('Candles route failed:', e);
    return NextResponse.json({ closes: [], timestamps: [], partial: true });
  }
}
