import { z } from 'zod';
import type { VerifiedAnalysisItem } from '../types/analysis';
import type {
  ClarificationAnswer,
  ClarificationQuestion,
  ClarificationSummaryCounts,
  ClarificationTopic,
} from '../types/clarification';
import { normaliseWithIndexMap } from './normalise.ts';
import { findVerifiedQuoteRange } from './verifier.ts';

export const CLARIFICATION_EMPTY_MESSAGE =
  'No clarification questions are needed yet. The request already contains enough verified detail, or there are no specific gaps to ask about.';

export const HUMAN_NOTE_TRUST_LABEL =
  "Provided by you — not verified against the client's request.";

export const ClarificationQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  linked_item_id: z.string().min(1).max(64),
  question: z.string().min(5).max(360),
  why_it_matters: z.string().min(5).max(360),
  priority: z.enum(['High', 'Medium', 'Low']),
  suggested_topic: z.enum([
    'pages',
    'features',
    'content',
    'design',
    'technical',
    'timeline',
    'budget',
    'success',
    'scope',
  ]),
});

export const ClarificationResponseSchema = z.object({
  questions: z.array(ClarificationQuestionSchema).max(7),
});

export function getEligibleGapItems(items: VerifiedAnalysisItem[]): VerifiedAnalysisItem[] {
  return items.filter(
    (item) =>
      item.category === 'Missing' ||
      item.category === 'Unclear' ||
      item.category === 'Conflict' ||
      item.category === 'Risk'
  );
}

/**
 * Validates AI-generated clarification questions deterministically:
 * - Every question MUST link to an existing Missing, Unclear, Conflict, or Risk item.
 * - Never exceeds 7 questions.
 * - Deduplicates repeated question text.
 */
export function validateClarificationQuestions(
  rawPayload: unknown,
  analysisItems: VerifiedAnalysisItem[]
): { ok: true; questions: ClarificationQuestion[] } | { ok: false; reason: string } {
  const parsed = ClarificationResponseSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      ok: false,
      reason: 'Clarification questions returned an unexpected format. Please retry.',
    };
  }

  const eligibleMap = new Map(getEligibleGapItems(analysisItems).map((item) => [item.id, item]));
  const seenQuestions = new Set<string>();
  const valid: ClarificationQuestion[] = [];

  for (const q of parsed.data.questions) {
    if (!eligibleMap.has(q.linked_item_id)) {
      continue;
    }
    const cleanQ = q.question.trim();
    const key = cleanQ.toLowerCase();
    if (!cleanQ || seenQuestions.has(key)) continue;
    seenQuestions.add(key);

    valid.push({
      id: q.id.trim(),
      linked_item_id: q.linked_item_id.trim(),
      question: cleanQ,
      why_it_matters: q.why_it_matters.trim(),
      priority: q.priority,
      suggested_topic: q.suggested_topic,
    });

    if (valid.length >= 7) break;
  }

  return { ok: true, questions: valid };
}

/**
 * Infers a suggested topic from a gap item when building deterministic fallback
 * questions (used for unit checks or non-AI gap summaries).
 */
export function inferTopicFromItem(item: VerifiedAnalysisItem): ClarificationTopic {
  const text = `${item.title} ${item.interpretation}`.toLowerCase();
  if (/\b(budget|cost|price|fee|spend|rupee|dollar)\b/.test(text)) return 'budget';
  if (/\b(timeline|deadline|launch|date|schedule|week|month)\b/.test(text)) return 'timeline';
  if (/\b(page|structure|navigation|sitemap|section)\b/.test(text)) return 'pages';
  if (/\b(design|logo|brand|colour|color|style|reference)\b/.test(text)) return 'design';
  if (/\b(content|copy|photo|image|text|asset|video)\b/.test(text)) return 'content';
  if (/\b(hosting|domain|cms|seo|analytics|mobile|speed|performance|maintenance|platform)\b/.test(text)) return 'technical';
  if (/\b(success|goal|outcome|kpi|metric|objective|cta|call to action)\b/.test(text)) return 'success';
  if (/\b(feature|booking|enquiry|whatsapp|payment|map|crm|integration|form)\b/.test(text)) return 'features';
  return 'scope';
}

export interface EvaluateClarificationAnswerResult {
  answer: ClarificationAnswer;
  newConfirmedItem: VerifiedAnalysisItem | null;
}

/**
 * Deterministically evaluates a user's clarification answer:
 * - No client quote -> human_note (never Confirmed)
 * - Exact client quote verified against originalRequest -> verified_client_quote + new Confirmed item `clarified_<n>`
 * - Failed client quote -> rejected (keeps original gap unresolved, never Confirmed)
 * - Never overwrites Conflict items.
 */
export function evaluateClarificationAnswer(params: {
  originalRequest: string;
  question: ClarificationQuestion;
  linkedItem: VerifiedAnalysisItem | undefined;
  answerText: string;
  clientQuoteRaw: string;
  clarifiedSequenceNumber: number;
  nowIso?: string;
}): EvaluateClarificationAnswerResult {
  const {
    originalRequest,
    question,
    linkedItem,
    answerText,
    clientQuoteRaw,
    clarifiedSequenceNumber,
    nowIso = new Date().toISOString(),
  } = params;

  const trimmedAnswer = answerText.trim();
  const trimmedQuote = clientQuoteRaw.trim();
  const answerId = `ans-${question.id}`;

  if (trimmedQuote.length === 0) {
    return {
      answer: {
        id: answerId,
        question_id: question.id,
        linked_item_id: question.linked_item_id,
        answer: trimmedAnswer,
        client_quote: null,
        verification_status: 'no_quote',
        source: 'human_note',
        created_at: nowIso,
        rejection_reason: null,
        verified_range: null,
        clarified_item_id: null,
      },
      newConfirmedItem: null,
    };
  }

  const normReq = normaliseWithIndexMap(originalRequest);
  const range = findVerifiedQuoteRange(originalRequest, normReq, trimmedQuote);

  if (!range) {
    return {
      answer: {
        id: answerId,
        question_id: question.id,
        linked_item_id: question.linked_item_id,
        answer: trimmedAnswer,
        client_quote: trimmedQuote,
        verification_status: 'rejected',
        source: 'human_note',
        created_at: nowIso,
        rejection_reason: `The quote "${trimmedQuote}" could not be matched verbatim in the original client request after normalisation.`,
        verified_range: null,
        clarified_item_id: null,
      },
      newConfirmedItem: null,
    };
  }

  const clarifiedId = `clarified_${clarifiedSequenceNumber}`;
  const displayInterpretation =
    trimmedAnswer.length > 0
      ? trimmedAnswer
      : `Client explicitly stated: "${trimmedQuote}" (clarifies ${linkedItem?.title ?? question.suggested_topic}).`;

  const newConfirmedItem: VerifiedAnalysisItem = {
    id: clarifiedId,
    category: 'Confirmed',
    originalCategory: 'Confirmed',
    title: linkedItem ? `Clarified: ${linkedItem.title}` : `Clarified ${question.suggested_topic}`,
    quote: trimmedQuote,
    quote_secondary: null,
    interpretation: displayInterpretation,
    why_it_matters: question.why_it_matters,
    confidence: 'High',
    verificationStatus: 'verified',
    rejectionReason: null,
    primaryRange: range,
    secondaryRange: null,
    userEdited: false,
  };

  return {
    answer: {
      id: answerId,
      question_id: question.id,
      linked_item_id: question.linked_item_id,
      answer: trimmedAnswer || trimmedQuote,
      client_quote: trimmedQuote,
      verification_status: 'verified',
      source: 'verified_client_quote',
      created_at: nowIso,
      rejection_reason: null,
      verified_range: range,
      clarified_item_id: clarifiedId,
    },
    newConfirmedItem,
  };
}

export function buildSkippedAnswer(question: ClarificationQuestion, nowIso = new Date().toISOString()): ClarificationAnswer {
  return {
    id: `ans-${question.id}`,
    question_id: question.id,
    linked_item_id: question.linked_item_id,
    answer: "I don't know yet — skipped for now.",
    client_quote: null,
    verification_status: 'no_quote',
    source: 'skipped',
    created_at: nowIso,
    rejection_reason: null,
    verified_range: null,
    clarified_item_id: null,
  };
}

export function buildUnknownAnswer(question: ClarificationQuestion, nowIso = new Date().toISOString()): ClarificationAnswer {
  return {
    id: `ans-${question.id}`,
    question_id: question.id,
    linked_item_id: question.linked_item_id,
    answer: "Not known yet — needs client confirmation.",
    client_quote: null,
    verification_status: 'no_quote',
    source: 'human_note',
    created_at: nowIso,
    rejection_reason: null,
    verified_range: null,
    clarified_item_id: null,
  };
}

export function computeClarificationSummary(
  questions: ClarificationQuestion[],
  answersByQuestionId: Record<string, ClarificationAnswer>
): ClarificationSummaryCounts {
  let verifiedQuotes = 0;
  let humanNotes = 0;
  let skipped = 0;
  let unanswered = 0;

  for (const q of questions) {
    const ans = answersByQuestionId[q.id];
    if (!ans) {
      unanswered++;
    } else if (ans.source === 'verified_client_quote' && ans.verification_status === 'verified') {
      verifiedQuotes++;
    } else if (ans.source === 'skipped') {
      skipped++;
    } else {
      humanNotes++;
    }
  }

  return {
    total: questions.length,
    verifiedQuotes,
    humanNotes,
    skipped,
    unanswered,
  };
}

/**
 * Combines base analysis items with any newly verified clarification items (`clarified_<n>`).
 * Original analysis items (including Conflict items) are NEVER overwritten or removed.
 */
export function mergeAnalysisWithClarifications(
  baseItems: VerifiedAnalysisItem[],
  answers: ClarificationAnswer[],
  originalRequest: string
): VerifiedAnalysisItem[] {
  const baseIds = new Set(baseItems.map((i) => i.id));
  const itemMap = new Map(baseItems.map((i) => [i.id, i]));
  const extras: VerifiedAnalysisItem[] = [];
  const normReq = normaliseWithIndexMap(originalRequest);

  let seq = 1;
  for (const ans of answers) {
    if (ans.source !== 'verified_client_quote' || ans.verification_status !== 'verified' || !ans.client_quote) {
      continue;
    }
    const range = ans.verified_range ?? findVerifiedQuoteRange(originalRequest, normReq, ans.client_quote);
    if (!range) continue;

    const id = ans.clarified_item_id && !baseIds.has(ans.clarified_item_id) ? ans.clarified_item_id : `clarified_${seq}`;
    seq++;

    const linked = itemMap.get(ans.linked_item_id);
    extras.push({
      id,
      category: 'Confirmed',
      originalCategory: 'Confirmed',
      title: linked ? `Clarified: ${linked.title}` : 'Clarified requirement',
      quote: ans.client_quote,
      quote_secondary: null,
      interpretation: ans.answer.trim() || `Client stated: "${ans.client_quote}".`,
      why_it_matters: linked?.why_it_matters ?? 'Clarified from verified client wording.',
      confidence: 'High',
      verificationStatus: 'verified',
      rejectionReason: null,
      primaryRange: range,
      secondaryRange: null,
    });
  }

  return [...baseItems, ...extras];
}

export function formatVerificationRangeLabel(ans: ClarificationAnswer): string {
  if (ans.verification_status === 'verified' && ans.verified_range) {
    return `Quote verified — chars ${ans.verified_range.start}–${ans.verified_range.end}.`;
  }
  if (ans.verification_status === 'rejected') {
    return 'Evidence rejected — original gap remains unresolved.';
  }
  return HUMAN_NOTE_TRUST_LABEL;
}
