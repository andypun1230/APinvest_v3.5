import { NextResponse } from 'next/server';
import { discoverStocks } from '../../../services/discover.service';
import { normalizeAppLanguage } from '../../../lib/i18n/app-language';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const risk = body.risk || 'medium';
    const sector = body.sector || null;
    const theme = body.theme || null;
    const industryGroups = Array.isArray(body.industryGroups)
      ? body.industryGroups
      : [];
    const excludeTickers = Array.isArray(body.excludeTickers)
      ? body.excludeTickers
      : [];
    const language = normalizeAppLanguage(body?.language);

    const results = await discoverStocks({
      risk,
      sector,
      theme,
      industryGroups,
      excludeTickers,
      language,
    });

    return NextResponse.json(results);
  } catch (e: any) {
    console.warn('Discover suggestions fell back to an empty response:', e);
    return NextResponse.json([]);
  }
}
