import { SectorRanking } from './buildSectorRankings';
import { ThemeDefinition } from './staticMarketStructure';
import { buildRankedThemeExplanationLocalized } from '../i18n/discover-copy';

export type ThemeRanking = {
  name: string;
  slug: string;
  sectorName: string;
  sectorSlug: string;
  score: number;
  changePercent: number;
  breadthPercent: number;
  industryGroups: string[];
  leaders: string[];
  stockCount: number;
  explanation: string;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function roundTo(value: number, decimals = 1) {
  const multiplier = 10 ** decimals;
  return Math.round(value * multiplier) / multiplier;
}

export function buildThemeRanking(
  definition: ThemeDefinition,
  sectorRanking: SectorRanking,
  language: string = 'English'
): ThemeRanking {
  const stockCountBoost = clamp((definition.stockCount - 3) * 2.5, 0, 10);
  const changePercent = roundTo(
    sectorRanking.changePercent + definition.scoreBoost * 0.08 + definition.trendBoost * 0.05,
    2
  );
  const breadthPercent = roundTo(
    clamp(sectorRanking.breadthPercent + definition.scoreBoost * 0.7, 20, 92)
  );
  const score = roundTo(
    sectorRanking.score * 0.58 +
      breadthPercent * 0.16 +
      definition.scoreBoost * 3 +
      definition.trendBoost * 1.6 +
      stockCountBoost
  );

  return {
    name: definition.name,
    slug: definition.slug,
    sectorName: definition.sectorName,
    sectorSlug: definition.sectorSlug,
    score,
    changePercent,
    breadthPercent,
    industryGroups: definition.industryGroups,
    leaders: definition.leaders,
    stockCount: definition.stockCount,
    explanation: buildRankedThemeExplanationLocalized(
      definition.name,
      definition.sectorName,
      definition.leaders,
      definition.industryGroups,
      language
    ),
  };
}
