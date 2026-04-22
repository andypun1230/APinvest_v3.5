import { isTraditionalChinese } from './app-language';

export function buildThemeExplanationLocalized(
  sectorName: string,
  themeName: string,
  industryGroups: string[],
  language?: string | null
) {
  const groupSummary = industryGroups.slice(0, 3).join(isTraditionalChinese(language) ? '、' : ', ');

  if (isTraditionalChinese(language)) {
    return `${themeName} 屬於 ${sectorName}，主要聚焦於與 ${groupSummary} 相關的股票。`;
  }

  return `${themeName} in ${sectorName} focuses on stocks tied to ${groupSummary}.`;
}

export function buildSectorExplanationLocalized(
  sectorName: string,
  themeCount: number,
  stockCount: number,
  industryGroups: string[],
  language?: string | null
) {
  const groupSummary = industryGroups.slice(0, 3).join(isTraditionalChinese(language) ? '、' : ', ');

  if (isTraditionalChinese(language)) {
    return `${sectorName} 包含 ${themeCount} 個主題和 ${stockCount} 隻精選股票，涵蓋 ${groupSummary}。`;
  }

  return `${sectorName} includes ${themeCount} themes and ${stockCount} curated stocks across ${groupSummary}.`;
}

export function buildRankedThemeExplanationLocalized(
  themeName: string,
  sectorName: string,
  leaders: string[],
  groups: string[],
  language?: string | null
) {
  const leaderSummary = leaders.slice(0, 2).join(', ');
  const groupSummary = groups.slice(0, 2).join(isTraditionalChinese(language) ? '及' : ' and ');

  if (isTraditionalChinese(language)) {
    return `${themeName} 屬於 ${sectorName}，目前主要由 ${leaderSummary} 領先，並集中在 ${groupSummary}。`;
  }

  return `${themeName} sits inside ${sectorName} and is currently led by ${leaderSummary} across ${groupSummary}.`;
}
