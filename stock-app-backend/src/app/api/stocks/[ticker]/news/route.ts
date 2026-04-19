import { NextResponse } from 'next/server';
import { getStockSummary } from '../../../../../services/stocks.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params;
    const summary = await getStockSummary(ticker);
    return NextResponse.json(summary.news);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}