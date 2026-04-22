import { NextResponse } from 'next/server';
import { CURATED_SECTORS, getCuratedSectorBySlug } from '../../../../data/discover-taxonomy';
import {
  buildSectorExplanationLocalized,
  buildThemeExplanationLocalized,
} from '../../../../lib/i18n/discover-copy';
import { isTraditionalChinese, normalizeAppLanguage } from '../../../../lib/i18n/app-language';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ theme: string }> }
) {
  const { searchParams } = new URL(request.url);
  const language = normalizeAppLanguage(searchParams.get('language'));
  try {
    const { theme } = await params;
    const decodedTheme = decodeURIComponent(theme);
    const key = decodedTheme.toLowerCase().trim();
    const curatedSector = getCuratedSectorBySlug(key);
    const curatedThemeMatch = CURATED_SECTORS.flatMap((sector) =>
      sector.themes.map((themeItem) => ({
        sector,
        theme: themeItem,
      }))
    ).find(
      ({ theme: themeItem }) =>
        themeItem.slug === key || themeItem.name.toLowerCase() === key
    );

    if (curatedSector) {
      const sectorTickers = Array.from(
        new Set(
          curatedSector.themes.flatMap((themeItem) =>
            themeItem.stocks.map((stock) => stock.ticker)
          )
        )
      );

      return NextResponse.json({
        theme: curatedSector.name,
        stocks: sectorTickers,
        industryGroups: curatedSector.industryGroups,
        explanation: buildSectorExplanationLocalized(
          curatedSector.name,
          curatedSector.themes.length,
          sectorTickers.length,
          curatedSector.industryGroups,
          language
        ),
      });
    }

    if (curatedThemeMatch) {
      return NextResponse.json({
        theme: curatedThemeMatch.theme.name,
        stocks: curatedThemeMatch.theme.stocks.map((stock) => stock.ticker),
        industryGroups: curatedThemeMatch.theme.industryGroups,
        explanation: buildThemeExplanationLocalized(
          curatedThemeMatch.sector.name,
          curatedThemeMatch.theme.name,
          curatedThemeMatch.theme.industryGroups,
          language
        ),
      });
    }

    return NextResponse.json(
      {
        theme: decodedTheme,
        stocks: [],
        industryGroups: [],
        explanation: isTraditionalChinese(language)
          ? `${decodedTheme} 把與相似市場主線相關的股票歸納在一起。`
          : `${decodedTheme} groups together stocks connected by a similar market narrative.`,
      },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        theme: isTraditionalChinese(language) ? '未知主題' : 'Unknown theme',
        stocks: [],
        industryGroups: [],
        explanation: isTraditionalChinese(language)
          ? '主題資料暫時無法使用。'
          : 'Theme data is temporarily unavailable.',
        error: error?.message || 'Theme lookup failed',
      },
      { status: 200 }
    );
  }
}
