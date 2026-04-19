import { NextResponse } from 'next/server';
import { finnhubRequest } from '../../../../../lib/finnhub';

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
      data = await finnhubRequest('stock/candle', {
        symbol: ticker.toUpperCase(),
        resolution,
        from,
        to,
      });
    } catch (err) {
      console.warn(`Candle fetch failed for ${ticker}:`, err);
      return NextResponse.json({ closes: [], timestamps: [] });
    }

    if (!data || data.s !== 'ok' || !Array.isArray(data.c)) {
      return NextResponse.json({ closes: [], timestamps: [] });
    }

    return NextResponse.json({
      closes: data.c,
      timestamps: Array.isArray(data.t) ? data.t : [],
    });
  } catch (e: any) {
    console.warn('Candles route failed:', e);
    return NextResponse.json({ closes: [], timestamps: [] });
  }
}