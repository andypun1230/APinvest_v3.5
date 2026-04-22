import { NextResponse } from 'next/server';
import { getStockSummary } from '../../../../../services/stocks.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params;
    const summary = await getStockSummary(ticker);
    const { trend, strength, risk, momentum } = summary;
    return NextResponse.json({ trend, strength, risk, momentum });
  } catch (e: any) {
    console.warn('Stock score route fell back to neutral defaults:', e);
    return NextResponse.json({
      trend: 'mixed',
      strength: 1,
      risk: 2,
      momentum: 'mixed',
      partial: true,
    });
  }
}
