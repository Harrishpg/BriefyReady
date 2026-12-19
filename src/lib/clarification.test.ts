import test from 'node:test';
import assert from 'node:assert/strict';
import type { VerifiedAnalysisItem } from '../types/analysis';
import type { ClarificationQuestion } from '../types/clarification';
import {
  HUMAN_NOTE_TRUST_LABEL,
  computeClarificationSummary,
  evaluateClarificationAnswer,
  mergeAnalysisWithClarifications,
  validateClarificationQuestions,
} from './clarification';
import { buildProjectBrief } from './brief-builder';

const BASE_ITEMS: VerifiedAnalysisItem[] = [
  {
    id: 'c1',
    category: 'Confirmed',
    originalCategory: 'Confirmed',
    title: 'Bakery website',
    quote: "website for the my uncle's bakery",
    quote_secondary: null,
    interpretation: "The client wants a website for their uncle's bakery.",
    why_it_matters: 'Confirms core deliverable.',
    confidence: 'High',
    verificationStatus: 'verified',
    rejectionReason: null,
    primaryRange: { start: 7, end: 40 },
    secondaryRange: null,
  },
  {
    id: 'm1',
    category: 'Missing',
    originalCategory: 'Missing',
    title: 'Budget range',
    quote: null,
    quote_secondary: null,
    interpretation: 'No budget mentioned.',
    why_it_matters: 'Needed to quote realistically.',
    confidence: 'High',
    verificationStatus: 'not_required',
    rejectionReason: null,
    primaryRange: null,
    secondaryRange: null,
  },
  {
    id: 'k1',
    category: 'Conflict',
    originalCategory: 'Conflict',
    title: 'Quality vs cost',
    quote: 'cheap',
    quote_secondary: 'premium',
    interpretation: 'Budget and quality expectations conflict.',
    why_it_matters: 'Requires priority trade-off.',
    confidence: 'High',
    verificationStatus: 'verified',
    rejectionReason: null,
    primaryRange: { start: 0, end: 5 },
    secondaryRange: { start: 10, end: 17 },
  },
];

test('validateClarificationQuestions drops questions linked to Confirmed or nonexistent items', () => {
  const result = validateClarificationQuestions(
    {
      questions: [
        {
          id: 'cq1',
          linked_item_id: 'c1',
          question: 'Confirm bakery website?',
          why_it_matters: 'Should be filtered out.',
          priority: 'Low',
          suggested_topic: 'scope',
        },
        {
          id: 'cq2',
          linked_item_id: 'does_not_exist',
          question: 'Orphan question?',
          why_it_matters: 'Should be filtered out.',
          priority: 'High',
          suggested_topic: 'budget',
        },
        {
          id: 'cq3',
          linked_item_id: 'm1',
          question: 'What approximate budget range are you planning for?',
          why_it_matters: 'Prevents quoting guesswork.',
          priority: 'High',
          suggested_topic: 'budget',
        },
      ],
    },
    BASE_ITEMS
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.questions.length, 1);
    assert.equal(result.questions[0].linked_item_id, 'm1');
  }
});

test('human note without client quote never becomes Confirmed or fills brief sections', () => {
  const q: ClarificationQuestion = {
    id: 'cq1',
    linked_item_id: 'm1',
    question: 'What approximate budget range are you planning for?',
    why_it_matters: 'Needed to scope realistic options.',
    priority: 'High',
    suggested_topic: 'budget',
  };

  const res = evaluateClarificationAnswer({
    originalRequest: "i need website for the my uncle's bakery",
    question: q,
    linkedItem: BASE_ITEMS[1],
    answerText: 'Probably around 50,000 INR',
    clientQuoteRaw: '   ',
    clarifiedSequenceNumber: 1,
  });

  assert.equal(res.answer.source, 'human_note');
  assert.equal(res.answer.verification_status, 'no_quote');
  assert.equal(res.newConfirmedItem, null);

  const merged = mergeAnalysisWithClarifications(
    BASE_ITEMS,
    [res.answer],
    "i need website for the my uncle's bakery"
  );
  const brief = buildProjectBrief(merged, [res.answer], [q]);
  const budgetSec = brief.sections.find((s) => s.key === 'budget');
  assert.equal(budgetSec?.content, 'To be confirmed');
  assert.equal(brief.counts.filled + brief.counts.toBeConfirmed, 12);
  assert.ok(brief.clarificationNotes && brief.clarificationNotes.length === 1);
  assert.ok(brief.outstandingDecisions.some((d) => d.category === 'Human note' && d.sourceLabel === HUMAN_NOTE_TRUST_LABEL));
});

test('verified client quote creates clarified_1 Confirmed item and preserves Conflict items intact', () => {
  const original = 'We need a simple site for our bakery within six weeks.';
  const q: ClarificationQuestion = {
    id: 'cq-t',
    linked_item_id: 'k1',
    question: 'How would you like to prioritise cost versus quality?',
    why_it_matters: 'Sets scope trade-offs.',
    priority: 'High',
    suggested_topic: 'timeline',
  };

  const res = evaluateClarificationAnswer({
    originalRequest: original,
    question: q,
    linkedItem: BASE_ITEMS[2],
    answerText: 'Target launch window is six weeks.',
    clientQuoteRaw: 'within six weeks',
    clarifiedSequenceNumber: 1,
  });

  assert.equal(res.answer.source, 'verified_client_quote');
  assert.equal(res.answer.verification_status, 'verified');
  assert.equal(res.newConfirmedItem?.id, 'clarified_1');
  assert.ok(res.answer.verified_range !== null);

  const merged = mergeAnalysisWithClarifications(BASE_ITEMS, [res.answer], original);
  // Original Conflict item k1 must STILL be present untouched
  assert.ok(merged.some((i) => i.id === 'k1' && i.category === 'Conflict'));
  assert.ok(merged.some((i) => i.id === 'clarified_1' && i.category === 'Confirmed'));
});

test('failed client quote is marked rejected and never becomes Confirmed', () => {
  const q: ClarificationQuestion = {
    id: 'cq-bad',
    linked_item_id: 'm1',
    question: 'What approximate budget range are you planning for?',
    why_it_matters: 'Helps scope realistic options.',
    priority: 'High',
    suggested_topic: 'budget',
  };

  const res = evaluateClarificationAnswer({
    originalRequest: "i need website for the my uncle's bakery",
    question: q,
    linkedItem: BASE_ITEMS[1],
    answerText: 'Client wants it under 20k',
    clientQuoteRaw: 'budget is 20,000 rupees',
    clarifiedSequenceNumber: 1,
  });

  assert.equal(res.answer.verification_status, 'rejected');
  assert.equal(res.answer.source, 'human_note');
  assert.equal(res.newConfirmedItem, null);
  assert.ok(res.answer.rejection_reason?.includes('could not be matched verbatim'));
});

test('computeClarificationSummary tallies verified, human notes, skipped, and unanswered accurately', () => {
  const qs: ClarificationQuestion[] = [
    { id: 'q1', linked_item_id: 'm1', question: 'Q1?', why_it_matters: 'W1', priority: 'High', suggested_topic: 'budget' },
    { id: 'q2', linked_item_id: 'm1', question: 'Q2?', why_it_matters: 'W2', priority: 'Medium', suggested_topic: 'pages' },
    { id: 'q3', linked_item_id: 'm1', question: 'Q3?', why_it_matters: 'W3', priority: 'Low', suggested_topic: 'scope' },
    { id: 'q4', linked_item_id: 'm1', question: 'Q4?', why_it_matters: 'W4', priority: 'Low', suggested_topic: 'design' },
  ];

  const summary = computeClarificationSummary(qs, {
    q1: {
      id: 'ans-q1',
      question_id: 'q1',
      linked_item_id: 'm1',
      answer: 'Exact quote',
      client_quote: 'bakery',
      verification_status: 'verified',
      source: 'verified_client_quote',
      created_at: '2026-12-19T00:00:00Z',
    },
    q2: {
      id: 'ans-q2',
      question_id: 'q2',
      linked_item_id: 'm1',
      answer: 'My guess',
      client_quote: null,
      verification_status: 'no_quote',
      source: 'human_note',
      created_at: '2026-12-19T00:00:00Z',
    },
    q3: {
      id: 'ans-q3',
      question_id: 'q3',
      linked_item_id: 'm1',
      answer: 'Skipped',
      client_quote: null,
      verification_status: 'no_quote',
      source: 'skipped',
      created_at: '2026-12-19T00:00:00Z',
    },
  });

  assert.deepEqual(summary, {
    total: 4,
    verifiedQuotes: 1,
    humanNotes: 1,
    skipped: 1,
    unanswered: 1,
  });
});
