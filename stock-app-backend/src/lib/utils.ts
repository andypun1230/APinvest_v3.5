/*
 * A collection of simple helper functions used throughout the services.
 */

// Compute a basic trend/strength score given boolean flags.  The rules are
// intentionally straightforward: each positive signal adds one point.  The
// caller can decide thresholds for strong, mixed, and weak categories.
export function computeStrengthScore(options: {
  priceAboveMA20: boolean;
  priceAboveMA50: boolean;
  volumePositive: boolean;
  newsPositive: boolean;
}): number {
  let score = 0;
  if (options.priceAboveMA20) score += 1;
  if (options.priceAboveMA50) score += 1;
  if (options.volumePositive) score += 1;
  if (options.newsPositive) score += 1;
  return score;
}

export function scoreToCategory(score: number): string {
  if (score >= 3) return 'strong';
  if (score === 2) return 'mixed';
  return 'weak';
}