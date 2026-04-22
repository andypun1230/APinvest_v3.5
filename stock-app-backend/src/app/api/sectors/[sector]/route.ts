import { NextResponse } from 'next/server';
import { CURATED_SECTORS } from '../../../../data/discover-taxonomy';
import {
  buildSectorExplanationLocalized,
  buildThemeExplanationLocalized,
} from '../../../../lib/i18n/discover-copy';
import { isTraditionalChinese, normalizeAppLanguage } from '../../../../lib/i18n/app-language';

function normalize(value: string) {
  return value.toLowerCase().trim();
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sector: string }> }
) {
  const { searchParams } = new URL(request.url);
  const language = normalizeAppLanguage(searchParams.get('language'));
  try {
    const { sector } = await params;
    const decodedSector = decodeURIComponent(sector);
    const key = normalize(decodedSector);

    const curatedSector = CURATED_SECTORS.find(
      (item) => item.slug === key || normalize(item.name) === key
    );

    if (!curatedSector) {
      return NextResponse.json(
        {
          sector: decodedSector,
          slug: key,
          explanation: isTraditionalChinese(language) ? '找不到此板塊。' : 'Sector not found',
          industryGroups: [],
          themes: [],
          stocks: [],
        },
        { status: 200 }
      );
    }

    const sectorTickers = Array.from(
      new Set(curatedSector.themes.flatMap((theme) => theme.stocks.map((stock) => stock.ticker)))
    );

    return NextResponse.json({
      sector: curatedSector.name,
      slug: curatedSector.slug,
      explanation: buildSectorExplanationLocalized(
        curatedSector.name,
        curatedSector.themes.length,
        sectorTickers.length,
        curatedSector.industryGroups,
        language
      ),
      industryGroups: curatedSector.industryGroups,
      themes: curatedSector.themes.map((theme) => ({
        name: theme.name,
        slug: theme.slug,
        industryGroups: theme.industryGroups,
        stockCount: theme.stocks.length,
        explanation: buildThemeExplanationLocalized(
          curatedSector.name,
          theme.name,
          theme.industryGroups,
          language
        ),
      })),
      stocks: sectorTickers,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        sector: isTraditionalChinese(language) ? '未知板塊' : 'Unknown sector',
        slug: 'unknown-sector',
        explanation: isTraditionalChinese(language)
          ? '板塊資料暫時無法使用。'
          : 'Sector data is temporarily unavailable.',
        industryGroups: [],
        themes: [],
        stocks: [],
        error: error?.message || 'Sector lookup failed',
      },
      { status: 200 }
    );
  }
}
