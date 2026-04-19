import { NextResponse } from 'next/server';
import { discoverStocks } from '../../../services/discover.service';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const risk = body.risk || 'medium';
    const theme = body.theme || 'ai';
    const industryGroups = Array.isArray(body.industryGroups)
      ? body.industryGroups
      : [];

      const excludeTickers = Array.isArray(body.excludeTickers)
      ? body.excludeTickers
      : [];

      const results = await discoverStocks({
        risk,
        theme,
        industryGroups,
        excludeTickers,
      });

    return NextResponse.json(results);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}