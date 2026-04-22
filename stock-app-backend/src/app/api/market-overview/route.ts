export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { NextResponse } from 'next/server';
import { getMarketOverview } from '../../../services/market.service';

export async function GET() {
  try {
    const overview = await getMarketOverview();
    return NextResponse.json(overview);
  } catch (error: any) {
    return NextResponse.json(
      {
        marketPulse: 'Cautious',
        hotSectors: [],
        featuredStocks: [],
        indexMovements: [],
        sectorRankings: [],
        topThemes: [],
        newsHeadlines: [],
        partial: true,
        updatedAt: new Date().toISOString(),
        error: error?.message || 'Market overview unavailable',
      },
      { status: 200 }
    );
  }
}
