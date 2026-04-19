import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase';
import { finnhubRequest } from '../../../../lib/finnhub';

type StockRow = {
  ticker: string;
  name: string;
};

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('stocks_master')
      .select('ticker, name')
      .eq('is_active', true)
      .limit(15);

    if (error) throw error;

    const rows = (data || []) as StockRow[];

    const enriched: {
      ticker: string;
      name: string;
      price: number;
      changePercent: number;
      volumeScore: number;
    }[] = [];

    for (const row of rows) {
      try {
        const quote = await finnhubRequest('quote', { symbol: row.ticker });

        enriched.push({
          ticker: row.ticker,
          name: row.name,
          price: quote.c ?? 0,
          changePercent: quote.dp ?? 0,
          volumeScore: Math.abs(quote.d ?? 0),
        });
      } catch {
        // skip failed quote fetch
      }
    }

    const topGainers = [...enriched]
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, 5);

    const mostActive = [...enriched]
      .sort((a, b) => b.volumeScore - a.volumeScore)
      .slice(0, 5);

    return NextResponse.json({
      topGainers,
      mostActive,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}