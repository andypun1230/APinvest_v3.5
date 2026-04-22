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
    console.warn('Stock news route fell back to an empty response:', e);
    return NextResponse.json([]);
  }
}
