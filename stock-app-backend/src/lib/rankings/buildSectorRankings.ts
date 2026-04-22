import { QuoteSnapshot } from '../api/quoteSnapshot';
import { RankingProxyDefinition } from './staticMarketStructure';

export type SectorRanking = {
  name: string;
  score: number;
  changePercent: number;
  breadthPercent: number;
  industryGroups: string[];
  leaders: string[];
  stockCount: number;
};

function roundTo(value: number, decimals = 1) {
  const multiplier = 10 ** decimals;
  return Math.round(value * multiplier) / multiplier;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalizePerformance(changePercent: number) {
  return clamp(50 + changePercent * 6, 0, 100);
}

function deriveBreadthPercent(changePercent: number) {
  return clamp(50 + changePercent * 9, 12, 88);
}

function deriveTrendStability(changePercent: number) {
  if (Math.abs(changePercent) <= 0.4) return 78;
  if (Math.abs(changePercent) <= 1.2) return 72;
  if (Math.abs(changePercent) <= 2.5) return 65;
  return 58;
}

export function buildSectorRanking(
  definition: RankingProxyDefinition,
  quote: QuoteSnapshot
): SectorRanking {
  const performanceScore = normalizePerformance(quote.changePercent);
  const breadthPercent = deriveBreadthPercent(quote.changePercent);
  const leaderStrength = normalizePerformance(quote.changePercent * 1.15);
  const stabilityScore = deriveTrendStability(quote.changePercent);
  const score =
    performanceScore * 0.4 +
    breadthPercent * 0.3 +
    leaderStrength * 0.2 +
    stabilityScore * 0.1;

  return {
    name: definition.name,
    score: roundTo(score),
    changePercent: roundTo(quote.changePercent, 2),
    breadthPercent: roundTo(breadthPercent),
    industryGroups: definition.industryGroups,
    leaders: definition.leaders,
    stockCount: definition.stockCount,
  };
}
