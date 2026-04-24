export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import {
  DETAIL_CANDLES_FALLBACK_TIMEOUT_MS,
  DETAIL_CANDLES_PRIMARY_TIMEOUT_MS,
} from '../../../../../lib/api/quoteProviderConfig';
import { finnhubRequest } from '../../../../../lib/finnhub';
import { fetchYahooChart } from '../../../../../lib/providers/yahoo';

type SupportedRange = '1D' | '1W' | '1M' | '1Y';

type ChartPoint = {
  date: string;
  close: number;
};

type StockChartResponse = {
  ticker: string;
  range: SupportedRange;
  points: ChartPoint[];
  partial?: boolean;
};

function getRangeConfig(range: string | null): {
  range: SupportedRange;
  resolution: string;
  days: number;
  yahooInterval: string;
} {
  switch ((range || '').toUpperCase()) {
    case '1D':
      return { range: '1D', resolution: '60', days: 1, yahooInterval: '15m' };
    case '1W':
      return { range: '1W', resolution: '60', days: 7, yahooInterval: '1h' };
    case '1Y':
      return { range: '1Y', resolution: 'W', days: 365, yahooInterval: '1wk' };
    case '1M':
    default:
      return { range: '1M', resolution: 'D', days: 30, yahooInterval: '1d' };
  }
}

function buildPointsFromSeries(
  timestamps: unknown,
  closes: unknown
): ChartPoint[] {
  if (!Array.isArray(timestamps) || !Array.isArray(closes)) {
    return [];
  }

  const maxLength = Math.min(timestamps.length, closes.length);
  const points: ChartPoint[] = [];

  for (let index = 0; index < maxLength; index += 1) {
    const timestamp = timestamps[index];
    const close = closes[index];

    if (typeof timestamp !== 'number' || typeof close !== 'number' || Number.isNaN(close)) {
      continue;
    }

    points.push({
      date: new Date(timestamp * 1000).toISOString(),
      close: Math.round(close * 100) / 100,
    });
  }

  return points;
}

async function fetchYahooPoints(
  ticker: string,
  from: number,
  to: number,
  interval: string
) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    ticker
  )}?period1=${from}&period2=${to}&interval=${interval}`;

  const response = await fetchYahooChart(url, {
    timeoutMs: DETAIL_CANDLES_FALLBACK_TIMEOUT_MS,
    retries: 0,
  });

  const payload = response.data;
  const result = payload?.chart?.result?.[0];

  return buildPointsFromSeries(
    result?.timestamp,
    result?.indicators?.quote?.[0]?.close
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params;
    const symbol = ticker.toUpperCase();
    const { searchParams } = new URL(request.url);
    const config = getRangeConfig(searchParams.get('range'));

    const to = Math.floor(Date.now() / 1000);
    const from = to - config.days * 24 * 60 * 60;

    try {
      const data = await finnhubRequest(
        'stock/candle',
        {
          symbol,
          resolution: config.resolution,
          from,
          to,
        },
        {
          timeoutMs: DETAIL_CANDLES_PRIMARY_TIMEOUT_MS,
          retries: 0,
        }
      );

      const points =
        data?.s === 'ok'
          ? buildPointsFromSeries(data?.t, data?.c)
          : [];

      if (points.length > 0) {
        return NextResponse.json<StockChartResponse>({
          ticker: symbol,
          range: config.range,
          points,
        });
      }
    } catch (primaryError) {
      console.warn(`Primary chart fetch failed for ${symbol}:`, primaryError);
    }

    try {
      const points = await fetchYahooPoints(symbol, from, to, config.yahooInterval);
      return NextResponse.json<StockChartResponse>({
        ticker: symbol,
        range: config.range,
        points,
        partial: points.length === 0,
      });
    } catch (fallbackError) {
      console.warn(`Yahoo chart fallback failed for ${symbol}:`, fallbackError);
      return NextResponse.json<StockChartResponse>({
        ticker: symbol,
        range: config.range,
        points: [],
        partial: true,
      });
    }
  } catch (error) {
    console.warn('Stock chart route failed:', error);
    return NextResponse.json<StockChartResponse>({
      ticker: 'UNKNOWN',
      range: '1W',
      points: [],
      partial: true,
    });
  }
}
