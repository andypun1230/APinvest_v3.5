import { NextResponse } from 'next/server';
import { getMarketOverview } from '../../../services/market.service';

export async function GET() {
  try {
    const overview = await getMarketOverview();
    return NextResponse.json(overview);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}