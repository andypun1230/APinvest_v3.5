export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { NextResponse } from 'next/server';
import { getMarketSummary } from '../../../../services/market.service';

export async function GET() {
  try {
    const summary = await getMarketSummary();
    return NextResponse.json(summary);
  } catch (error: any) {
    return NextResponse.json(
      {
        marketPulse: 'Cautious',
        indexMovements: [],
        partial: true,
        updatedAt: new Date().toISOString(),
        error: error?.message || 'Market summary unavailable',
      },
      { status: 200 }
    );
  }
}
