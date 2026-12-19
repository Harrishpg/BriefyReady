import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReadiness, computeReadinessScore, READINESS_FORMULA_TEXT } from './readiness';
import type { VerifiedAnalysisItem } from '../types/analysis';

test('computeReadinessScore implements exact formula and ignores Risk', () => {
  // Bakery-like: C=1, U=1, M=5, K=0 -> 100*(1 + 0.5)/7 = 21.43 -> 21
  assert.equal(
    computeReadinessScore({ Confirmed: 1, Unclear: 1, Missing: 5, Conflict: 0, Risk: 3 }),
    21
  );

  // Conflict penalty: C=0, U=1, M=2, K=1 -> 100*(0.5)/(0+1+2+2) = 10
  assert.equal(
    computeReadinessScore({ Confirmed: 0, Unclear: 1, Missing: 2, Conflict: 1, Risk: 2 }),
    10
  );

  // Empty input -> 0 (no division by zero)
  assert.equal(
    computeReadinessScore({ Confirmed: 0, Unclear: 0, Missing: 0, Conflict: 0, Risk: 0 }),
    0
  );

  // Perfect brief -> 100
  assert.equal(
    computeReadinessScore({ Confirmed: 8, Unclear: 0, Missing: 0, Conflict: 0, Risk: 1 }),
    100
  );
});

test('calculateReadiness counts Risk separately and ignores unverified Confirmed items', () => {
  const items: VerifiedAnalysisItem[] = [
    {
      id: 'c1',
      category: 'Confirmed',
      originalCategory: 'Confirmed',
      title: 'Verified confirmed',
      quote: 'website',
      quote_secondary: null,
      interpretation: 'Verified.',
      why_it_matters: 'Core.',
      confidence: 'High',
      verificationStatus: 'verified',
      rejectionReason: null,
      primaryRange: { start: 0, end: 7 },
      secondaryRange: null,
    },
    {
      id: 'c-bad',
      category: 'Confirmed',
      originalCategory: 'Confirmed',
      title: 'Unverified confirmed edge case',
      quote: 'fake',
      quote_secondary: null,
      interpretation: 'Should count as Unclear.',
      why_it_matters: 'Trust contract.',
      confidence: 'Low',
      verificationStatus: 'rejected',
      rejectionReason: 'Missing quote match',
      primaryRange: null,
      secondaryRange: null,
    },
    {
      id: 'r1',
      category: 'Risk',
      originalCategory: 'Risk',
      title: 'Tight deadline risk',
      quote: 'tomorrow',
      quote_secondary: null,
      interpretation: 'Very tight.',
      why_it_matters: 'Schedule risk.',
      confidence: 'High',
      verificationStatus: 'verified',
      rejectionReason: null,
      primaryRange: { start: 8, end: 16 },
      secondaryRange: null,
    },
  ];

  const summary = calculateReadiness(items);
  assert.equal(summary.counts.Confirmed, 1);
  assert.equal(summary.counts.Unclear, 1);
  assert.equal(summary.counts.Risk, 1);
  assert.equal(summary.score, 75); // 100 * (1 + 0.5) / 2 = 75
  assert.equal(summary.formula, READINESS_FORMULA_TEXT);
});
