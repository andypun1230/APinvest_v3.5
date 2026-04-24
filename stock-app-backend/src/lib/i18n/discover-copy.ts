import {
  buildRankedThemeExplanation,
  buildSectorAreaDescription,
  buildThemeIdeaDescription,
} from '../explanations/detail-copy';

export function buildThemeExplanationLocalized(
  sectorName: string,
  themeName: string,
  industryGroups: string[],
  language?: string | null
) {
  return buildThemeIdeaDescription(themeName, sectorName, industryGroups, language);
}

export function buildSectorExplanationLocalized(
  sectorName: string,
  _themeCount: number,
  _stockCount: number,
  industryGroups: string[],
  language?: string | null
) {
  return buildSectorAreaDescription(sectorName, industryGroups, language);
}

export function buildRankedThemeExplanationLocalized(
  themeName: string,
  sectorName: string,
  leaders: string[],
  groups: string[],
  language?: string | null
) {
  return buildRankedThemeExplanation(
    {
      themeName,
      sectorName,
      leaders,
      industryGroups: groups,
    },
    language
  );
}
