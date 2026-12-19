import type { CategoryCounts, ReadinessSummary, VerifiedAnalysisItem } from '../types/analysis';

export const READINESS_FORMULA_TEXT =
  'Readiness = clamp(round(100 × (C + 0.5U) / max(1, C + U + M + 2K)), 0, 100)';

export function computeCategoryCounts(items: VerifiedAnalysisItem[]): CategoryCounts {
  const counts: CategoryCounts = {
    Confirmed: 0,
    Unclear: 0,
    Missing: 0,
    Conflict: 0,
    Risk: 0,
  };

  for (const item of items) {
    if (item.category === 'Confirmed') {
      // Only verified Confirmed items count as Confirmed.
      if (item.verificationStatus === 'verified') {
        counts.Confirmed++;
      } else {
        counts.Unclear++;
      }
    } else if (item.category === 'Unclear') {
      counts.Unclear++;
    } else if (item.category === 'Missing') {
      counts.Missing++;
    } else if (item.category === 'Conflict') {
      counts.Conflict++;
    } else if (item.category === 'Risk') {
      counts.Risk++;
    }
  }

  return counts;
}

/**
 * Deterministic Quote Readiness Score calculator.
 * Risk count is tracked separately and never enters the score formula.
 */
export function computeReadinessScore(counts: CategoryCounts): number {
  const C = counts.Confirmed;
  const U = counts.Unclear;
  const M = counts.Missing;
  const K = counts.Conflict;

  const numerator = C + 0.5 * U;
  const denominator = Math.max(1, C + U + M + 2 * K);
  const raw = Math.round((100 * numerator) / denominator);
  return Math.max(0, Math.min(100, raw));
}

export function calculateReadiness(items: VerifiedAnalysisItem[]): ReadinessSummary {
  const counts = computeCategoryCounts(items);
  return {
    score: computeReadinessScore(counts),
    counts,
    formula: READINESS_FORMULA_TEXT,
  };
}
