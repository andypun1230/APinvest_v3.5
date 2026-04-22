import { NextResponse } from 'next/server';
import { isTraditionalChinese, normalizeAppLanguage } from '../../../../lib/i18n/app-language';
import { getDiscoverDashboard } from '../../../../services/discover.service';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const language = normalizeAppLanguage(searchParams.get('language'));
  try {
    const dashboard = await getDiscoverDashboard(language);
    return NextResponse.json(dashboard);
  } catch (error: any) {
    return NextResponse.json(
      {
        topThemes: [],
        trendingNow: [],
        beginnerPicks: [],
        categories: [],
        partial: true,
        updatedAt: new Date().toISOString(),
        error:
          error?.message ||
          (isTraditionalChinese(language) ? '暫時無法載入發掘儀表板' : 'Unable to load discover dashboard'),
      },
      { status: 200 }
    );
  }
}
