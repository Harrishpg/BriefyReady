import type { VerifiedAnalysisItem } from '../types/analysis';
import type { BriefCounts, BriefSection, ClarificationNoteEntry, GeneratedBrief, OutstandingDecision } from '../types/brief';
import type { ClarificationAnswer, ClarificationQuestion } from '../types/clarification';
import { HUMAN_NOTE_TRUST_LABEL } from './clarification';

export const TO_BE_CONFIRMED = 'To be confirmed';

export const BRIEF_SECTION_DEFS: Array<Pick<BriefSection, 'number' | 'key' | 'title'>> = [
  { number: 1, key: 'overview', title: 'Project overview' },
  { number: 2, key: 'goals', title: 'Goals' },
  { number: 3, key: 'audience', title: 'Target audience' },
  { number: 4, key: 'deliverables', title: 'Deliverables' },
  { number: 5, key: 'features', title: 'Features' },
  { number: 6, key: 'content', title: 'Content' },
  { number: 7, key: 'design', title: 'Design preferences' },
  { number: 8, key: 'technical', title: 'Technical requirements' },
  { number: 9, key: 'timeline', title: 'Timeline' },
  { number: 10, key: 'budget', title: 'Budget' },
  { number: 11, key: 'success', title: 'Success criteria' },
  { number: 12, key: 'risks', title: 'Risks and assumptions' },
];

const TIMELINE_RE =
  /\b(deadline|timeline|launch|launch date|live within|by\s+\w+\s+\d+|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+(?:days?|weeks?|months?|years?)|weeks?|months?|days?|tomorrow|next week|q[1-4]\b|20\d{2}|january|february|march|april|may|june|july|august|september|october|november|december|schedule|due|finish by|ready by|deliver by|turnaround|urgent|asap)\b/i;

const EXPLICIT_TIMELINE_QUOTE_RE =
  /((?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+(?:day|week|month|year)s?|by\s+[a-z]+\s+\d+|deadline|launch date|tomorrow|q[1-4]\b|january|february|march|april|may|june|july|august|september|october|november|december|20\d{2})/i;

const BUDGET_RE =
  /(\$|£|€|₹|\b(?:usd|eur|gbp|inr|rs\.?|rupees?|indian rupees|dollars?|pounds?|budget|cost|price|pricing|fee|retainer|spend|funding|quoted?|under\s+\d+|up to\s+\d+|around\s+\d+[kK])\b)/i;

function classifyConfirmedItem(item: VerifiedAnalysisItem): BriefSection['key'][] {
  // Classify strictly on the requirement title and the client's exact verified quote,
  // never on boilerplate phrases like "The client wants..." in the interpretation.
  const quoteText = item.quote ?? '';
  const text = `${item.title} ${quoteText}`.toLowerCase();
  const keys = new Set<BriefSection['key']>();

  // Strict guards for Timeline and Budget — only match explicit verified statements in the quote
  if (
    TIMELINE_RE.test(quoteText) &&
    !/\b(unclear|not specified|no deadline|fast|asap|urgent|fasta|mudikanum)\b/i.test(quoteText) &&
    EXPLICIT_TIMELINE_QUOTE_RE.test(quoteText)
  ) {
    keys.add('timeline');
  }

  if (
    BUDGET_RE.test(quoteText) &&
    !/\b(pathukalam|later|tbd|not fixed|cheap)\b/i.test(quoteText) &&
    /(\d|\$|£|€|₹)/.test(quoteText)
  ) {
    keys.add('budget');
  }

  // Other sections based on explicit confirmed wording
  if (/\b(goal|objective|aim|increase|grow|convert|generate leads|drive sales|reduce|improve|book more|more appointment|enquiries|inquiries|attract|purpose|outcome|so that|to help)\b/i.test(text)) {
    keys.add('goals');
  }
  if (/\b(audience|customers?|users?|visitors?|parents?|students?|buyers?|shoppers?|locals?|local patients?|patients?|families|working professionals?|teams?|seniors?|adults?|runners?|aged\s+\d+|target)\b/i.test(text)) {
    keys.add('audience');
  }
  if (/\b(feature|form|contact form|booking|cart|checkout|search|login|filter|calculator|gallery|menu|map|newsletter|chat|whatsapp|dashboard|portal|upload|payment|online payment|notification|review|calendar|order|ordering|track|tracking|signup|sign up)\b/i.test(text)) {
    keys.add('features');
  }
  if (/\b(content|copy|written content|photos?|clinic photos?|images?|videos?|text|articles?|blog posts?|brand story|assets?|product descriptions?|menu items?|translations?|bios?)\b/i.test(text)) {
    keys.add('content');
  }
  if (/\b(design|style|brand|logo|color|colour|colours|colors|white|teal|light blue|font|typography|minimal|simple|modern|clean|premium|luxury|playful|warm|dark mode|light mode|aesthetic|layout|look and feel|mobile-first|editorial|visual|calm|trustworthy|tones?)\b/i.test(text)) {
    keys.add('design');
  }
  if (/\b(technical|platform|react|next\.?js|wordpress|shopify|webflow|stripe|api|cms|hosting|domain|ssl|seo|analytics|accessibility|wcag|gdpr|database|crm|mailchimp|integration|mobile responsive|responsive|work well on mobile|load quickly|performance|speed|pagespeed|email service)\b/i.test(text)) {
    keys.add('technical');
  }
  if (/\b(success|kpi|metric|measure|conversion rate|completion rate|submissions|pagespeed|target of|within \d+|downloads?|bounce rate|sign-ups|orders per|monthly visits|monthly booked|uptime|lighthouse|rating|first month)\b/i.test(text)) {
    keys.add('success');
  }
  if (/\b(do not need|don't need|out of scope|exclude|exclusion|not included|version one|constraint)\b/i.test(text)) {
    keys.add('risks');
  }
  if (/\b(deliverable|website|web app|mobile app|landing page|microsite|redesign|storefront|ecommerce|e-commerce|five-page|pages?|home|about us|services|dentists|contact|screens?|prototype|wireframe|brand kit)\b/i.test(text)) {
    keys.add('deliverables');
    if (keys.size === 1) {
      keys.add('overview');
    }
  }

  // Fallback for a legitimate verified Confirmed item describing the core request
  if (keys.size === 0) {
    keys.add('overview');
  }

  return Array.from(keys);
}

/**
 * Counts brief sections purely from rendered content so
 * filled + toBeConfirmed ALWAYS equals 12.
 */
export function countBriefSections(sections: BriefSection[]): BriefCounts {
  const total = sections.length;
  let filled = 0;

  for (const section of sections) {
    const trimmed = section.content.trim();
    if (trimmed.length > 0 && trimmed !== TO_BE_CONFIRMED) {
      filled++;
    }
  }

  return {
    total,
    filled,
    toBeConfirmed: total - filled,
  };
}

/**
 * Generates the 12-section Project Brief deterministically from verified
 * Confirmed items only. Unverified, rejected, Unclear, Missing, and Conflict
 * items never fill a section — they appear under Outstanding decisions.
 */
export function buildProjectBrief(
  items: VerifiedAnalysisItem[],
  clarificationAnswers: ClarificationAnswer[] = [],
  clarificationQuestions: ClarificationQuestion[] = []
): GeneratedBrief {
  const verifiedConfirmed = items.filter(
    (item) => item.category === 'Confirmed' && item.verificationStatus === 'verified'
  );
  const conflictItems = items.filter((item) => item.category === 'Conflict');

  const hasBudgetConflict = conflictItems.some((c) =>
    BUDGET_RE.test(`${c.title} ${c.quote ?? ''} ${c.quote_secondary ?? ''} ${c.interpretation}`)
  );
  const hasTimelineConflict = conflictItems.some((c) =>
    TIMELINE_RE.test(`${c.title} ${c.quote ?? ''} ${c.quote_secondary ?? ''} ${c.interpretation}`)
  );

  const buckets = new Map<BriefSection['key'], VerifiedAnalysisItem[]>();
  for (const def of BRIEF_SECTION_DEFS) {
    buckets.set(def.key, []);
  }

  for (const item of verifiedConfirmed) {
    const targets = classifyConfirmedItem(item);
    for (const key of targets) {
      // Never fill Timeline or Budget if contradicted by a Conflict item
      if (key === 'budget' && hasBudgetConflict) continue;
      if (key === 'timeline' && hasTimelineConflict) continue;

      const list = buckets.get(key)!;
      if (!list.some((existing) => existing.id === item.id)) {
        list.push(item);
      }
    }
  }

  const sections: BriefSection[] = BRIEF_SECTION_DEFS.map((def) => {
    const supporting = buckets.get(def.key) ?? [];

    if (supporting.length === 0) {
      return {
        ...def,
        content: TO_BE_CONFIRMED,
        evidenceIds: [],
      };
    }

    const lines = supporting.map((item) => {
      const quotePart = item.quote ? ` (Source: "${item.quote}")` : '';
      return `• ${item.interpretation}${quotePart}`;
    });

    return {
      ...def,
      content: lines.join('\n'),
      evidenceIds: supporting.map((s) => s.id),
    };
  });

  const questionMap = new Map(clarificationQuestions.map((q) => [q.id, q]));
  const humanNoteEntries: ClarificationNoteEntry[] = clarificationAnswers
    .filter((a) => a.source === 'human_note')
    .map((a) => ({
      answerId: a.id,
      questionId: a.question_id,
      linkedItemId: a.linked_item_id,
      questionText: questionMap.get(a.question_id)?.question ?? 'Clarification question',
      noteText: a.answer.trim() || 'Not known yet — needs client confirmation.',
      verificationStatus: a.verification_status === 'rejected' ? 'rejected' : 'no_quote',
      rejectionReason: a.rejection_reason ?? null,
    }));

  const outstandingDecisions: OutstandingDecision[] = [
    ...items
      .filter((item) => item.category !== 'Confirmed')
      .map((item) => ({
        itemId: item.id,
        category: item.category as OutstandingDecision['category'],
        title: item.title,
        whyItMatters: item.why_it_matters,
      })),
    ...humanNoteEntries.map((note) => ({
      itemId: note.answerId,
      category: 'Human note' as const,
      title: note.noteText,
      whyItMatters:
        note.verificationStatus === 'rejected' && note.rejectionReason
          ? `${note.rejectionReason} Linked to item ${note.linkedItemId}.`
          : `Follow-up for item ${note.linkedItemId}: ${note.questionText}`,
      sourceLabel: HUMAN_NOTE_TRUST_LABEL,
    })),
  ];

  return {
    sections,
    counts: countBriefSections(sections),
    outstandingDecisions,
    clarificationNotes: humanNoteEntries,
  };
}
