import { NextResponse } from 'next/server';
import { CURATED_SECTORS, getCuratedSectorBySlug } from '../../../../data/discover-taxonomy';
import {
  buildSectorWhyItMatters,
  buildThemeWhyItMatters,
} from '../../../../lib/explanations/why-it-matters';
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
      const explanation = buildSectorExplanationLocalized(
        curatedSector.name,
        curatedSector.themes.length,
        sectorTickers.length,
        curatedSector.industryGroups,
        language
      );

      return NextResponse.json({
        theme: curatedSector.name,
        stocks: sectorTickers,
        industryGroups: curatedSector.industryGroups,
        explanation,
        whyItMattersBlock: buildSectorWhyItMatters(
          {
            sector: curatedSector.name,
            industryGroups: curatedSector.industryGroups,
            themes: curatedSector.themes.map((themeItem) => ({ name: themeItem.name })),
            stocks: sectorTickers,
            explanation,
          },
          language
        ),
      });
    }

    if (curatedThemeMatch) {
      const explanation = buildThemeExplanationLocalized(
        curatedThemeMatch.sector.name,
        curatedThemeMatch.theme.name,
        curatedThemeMatch.theme.industryGroups,
        language
      );

      return NextResponse.json({
        theme: curatedThemeMatch.theme.name,
        stocks: curatedThemeMatch.theme.stocks.map((stock) => stock.ticker),
        industryGroups: curatedThemeMatch.theme.industryGroups,
        explanation,
        whyItMattersBlock: buildThemeWhyItMatters(
          {
            theme: curatedThemeMatch.theme.name,
            sectorName: curatedThemeMatch.sector.name,
            industryGroups: curatedThemeMatch.theme.industryGroups,
            stocks: curatedThemeMatch.theme.stocks.map((stock) => stock.ticker),
            explanation,
          },
          language
        ),
      });
    }

    const explanation = isTraditionalChinese(language)
      ? `${decodedTheme} 把與相似市場主線相關的股票歸納在一起。`
      : `${decodedTheme} groups together stocks connected by a similar market narrative.`;

    return NextResponse.json(
      {
        theme: decodedTheme,
        stocks: [],
        industryGroups: [],
        explanation,
        whyItMattersBlock: buildThemeWhyItMatters(
          {
            theme: decodedTheme,
            industryGroups: [],
            stocks: [],
            explanation,
          },
          language
        ),
      },
      { status: 200 }
    );
  } catch (error: any) {
    const explanation = isTraditionalChinese(language)
      ? '主題資料暫時無法使用。'
      : 'Theme data is temporarily unavailable.';

    return NextResponse.json(
      {
        theme: isTraditionalChinese(language) ? '未知主題' : 'Unknown theme',
        stocks: [],
        industryGroups: [],
        explanation,
        whyItMattersBlock: buildThemeWhyItMatters(
          {
            theme: isTraditionalChinese(language) ? '未知主題' : 'Unknown theme',
            industryGroups: [],
            stocks: [],
            explanation,
          },
          language
        ),
        error: error?.message || 'Theme lookup failed',
      },
      { status: 200 }
    );
  }
}
