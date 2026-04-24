export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { NextResponse } from 'next/server';
import { getHomeNewsHeadlines } from '../../../../services/market.service';
import { normalizeAppLanguage } from '../../../../lib/i18n/app-language';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const language = normalizeAppLanguage(searchParams.get('language'));
    const newsHeadlines = await getHomeNewsHeadlines(language);
    return NextResponse.json({
      items: newsHeadlines,
      partial: false,
      updatedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        items: [],
        partial: true,
        updatedAt: new Date().toISOString(),
        error: error?.message || 'Home news unavailable',
      },
      { status: 200 }
    );
  }
}
