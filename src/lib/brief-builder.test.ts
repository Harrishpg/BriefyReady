import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProjectBrief, countBriefSections, TO_BE_CONFIRMED } from './brief-builder';
import type { VerifiedAnalysisItem } from '../types/analysis';

function makeItem(overrides: Partial<VerifiedAnalysisItem>): VerifiedAnalysisItem {
  return {
    id: 'item-1',
    category: 'Confirmed',
    originalCategory: 'Confirmed',
    title: 'Sample item',
    quote: 'sample quote',
    quote_secondary: null,
    interpretation: 'Sample interpretation.',
    why_it_matters: 'Sample reason.',
    confidence: 'High',
    verificationStatus: 'verified',
    rejectionReason: null,
    primaryRange: { start: 0, end: 12 },
    secondaryRange: null,
    ...overrides,
  };
}

test('empty analysis always yields exactly 12 sections all To be confirmed', () => {
  const brief = buildProjectBrief([]);
  assert.equal(brief.sections.length, 12);
  assert.equal(brief.counts.total, 12);
  assert.equal(brief.counts.filled, 0);
  assert.equal(brief.counts.toBeConfirmed, 12);
  assert.ok(brief.sections.every((s) => s.content === TO_BE_CONFIRMED && s.evidenceIds.length === 0));
});

test('bakery example fills fewer than 12 sections and leaves Budget and Timeline To be confirmed', () => {
  const items: VerifiedAnalysisItem[] = [
    makeItem({
      id: 'c1',
      title: 'Website deliverable',
      quote: "website for the my uncle's bakery",
      interpretation: 'The client wants a website for their uncle’s bakery.',
    }),
    makeItem({
      id: 'u1',
      category: 'Unclear',
      originalCategory: 'Unclear',
      title: 'Purpose of website',
      quote: 'website',
      interpretation: 'Unclear whether informational or e-commerce.',
      verificationStatus: 'verified',
    }),
    makeItem({
      id: 'm1',
      category: 'Missing',
      originalCategory: 'Missing',
      title: 'Budget',
      quote: null,
      interpretation: 'No budget stated.',
      verificationStatus: 'not_required',
      primaryRange: null,
    }),
    makeItem({
      id: 'm2',
      category: 'Missing',
      originalCategory: 'Missing',
      title: 'Timeline',
      quote: null,
      interpretation: 'No timeline stated.',
      verificationStatus: 'not_required',
      primaryRange: null,
    }),
  ];

  const brief = buildProjectBrief(items);
  assert.equal(brief.sections.length, 12);
  assert.equal(brief.counts.filled + brief.counts.toBeConfirmed, 12);
  assert.ok(brief.counts.filled >= 1 && brief.counts.filled < 12);

  const timeline = brief.sections.find((s) => s.key === 'timeline')!;
  const budget = brief.sections.find((s) => s.key === 'budget')!;
  const audience = brief.sections.find((s) => s.key === 'audience')!;
  assert.equal(timeline.content, TO_BE_CONFIRMED);
  assert.equal(budget.content, TO_BE_CONFIRMED);
  assert.equal(audience.content, TO_BE_CONFIRMED);

  // Outstanding decisions contain Unclear and Missing items
  assert.equal(brief.outstandingDecisions.length, 3);
});

test('rejected Confirmed item never fills any brief section', () => {
  const items: VerifiedAnalysisItem[] = [
    makeItem({
      id: 'bad-1',
      category: 'Confirmed',
      title: 'Hallucinated budget',
      quote: '$5,000 budget',
      interpretation: 'Budget is $5,000.',
      verificationStatus: 'rejected',
      rejectionReason: 'Not found in request',
      primaryRange: null,
    }),
  ];
  const brief = buildProjectBrief(items);
  assert.equal(brief.counts.filled, 0);
  assert.equal(brief.counts.toBeConfirmed, 12);
});

test('countBriefSections always satisfies filled + toBeConfirmed === 12', () => {
  const brief = buildProjectBrief([
    makeItem({
      id: 'c1',
      title: 'Budget stated',
      quote: 'budget of $4,500 USD',
      interpretation: 'Total budget is $4,500 USD.',
    }),
    makeItem({
      id: 'c2',
      title: 'Target launch date',
      quote: 'Target launch date is June 15, 2027',
      interpretation: 'Target launch is June 15, 2027.',
    }),
  ]);
  const counts = countBriefSections(brief.sections);
  assert.equal(counts.total, 12);
  assert.equal(counts.filled + counts.toBeConfirmed, 12);
  assert.notEqual(brief.sections.find((s) => s.key === 'budget')!.content, TO_BE_CONFIRMED);
  assert.notEqual(brief.sections.find((s) => s.key === 'timeline')!.content, TO_BE_CONFIRMED);
});

test('Conflict on budget prevents Budget section from being filled', () => {
  const brief = buildProjectBrief([
    makeItem({
      id: 'c1',
      title: 'Budget stated',
      quote: 'budget of $2,000',
      interpretation: 'Budget is $2,000.',
    }),
    makeItem({
      id: 'k1',
      category: 'Conflict',
      originalCategory: 'Conflict',
      title: 'Budget conflict',
      quote: 'cheap',
      quote_secondary: 'premium',
      interpretation: 'Cheap contradicts premium.',
      secondaryRange: { start: 10, end: 17 },
    }),
  ]);
  assert.equal(brief.sections.find((s) => s.key === 'budget')!.content, TO_BE_CONFIRMED);
});

test('spelled-out six weeks and Indian rupees fill Timeline and Budget, while Tanglish deferred phrases stay To be confirmed', () => {
  const detailedBrief = buildProjectBrief([
    makeItem({
      id: 't1',
      title: 'Six week timeline',
      quote: 'We need the site live within six weeks.',
      interpretation: 'Launch target is within six weeks.',
    }),
    makeItem({
      id: 'b1',
      title: 'Budget range',
      quote: 'Our budget is between 60,000 and 80,000 Indian rupees.',
      interpretation: 'Budget is 60,000–80,000 INR.',
    }),
  ]);
  assert.notEqual(detailedBrief.sections.find((s) => s.key === 'timeline')!.content, TO_BE_CONFIRMED);
  assert.notEqual(detailedBrief.sections.find((s) => s.key === 'budget')!.content, TO_BE_CONFIRMED);

  const tanglishBrief = buildProjectBrief([
    makeItem({
      id: 'ta1',
      title: 'Fast timeline',
      quote: 'fasta mudikanum',
      interpretation: 'Client wants it finished quickly.',
    }),
    makeItem({
      id: 'ta2',
      title: 'Deferred budget',
      quote: 'budget pathukalam',
      interpretation: 'Budget will be discussed later.',
    }),
  ]);
  assert.equal(tanglishBrief.sections.find((s) => s.key === 'timeline')!.content, TO_BE_CONFIRMED);
  assert.equal(tanglishBrief.sections.find((s) => s.key === 'budget')!.content, TO_BE_CONFIRMED);
});
