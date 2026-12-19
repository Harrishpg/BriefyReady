import type { VerifiedAnalysisItem } from '../types/analysis';
import type { ClientQuestion, QuestionPriority, QuestionSourceCategory } from '../types/question';
import { normaliseText } from './normalise';

const PRIORITY_ORDER: Record<QuestionPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function determinePriority(item: VerifiedAnalysisItem): QuestionPriority {
  if (item.category === 'Conflict') {
    return 'High';
  }

  const text = `${item.title} ${item.interpretation} ${item.why_it_matters}`.toLowerCase();

  // High: missing platform, core deliverable, deadline, budget, approval path, must-have feature
  if (
    /\b(platform|deliverable|core|must-have|deadline|timeline|launch|budget|cost|price|payment|approval|contact|owner|decision maker|scope|ecommerce|e-commerce|ordering|booking|pages?|features?|functionality)\b/i.test(
      text
    )
  ) {
    return 'High';
  }

  // Medium: audience, content ownership, design preference, integrations, hosting, revisions
  if (
    /\b(audience|customers?|users?|content|copy|photos?|images?|design|style|brand|integration|hosting|domain|revision|maintenance|seo|analytics|language|translation|accessibility|cms|handover)\b/i.test(
      text
    )
  ) {
    return 'Medium';
  }

  // Low: nice-to-have, future enhancements, optional branding details
  if (
    /\b(nice-to-have|future|optional|social media|newsletter|blog|phase 2|later|extra|bonus|icon|favicon)\b/i.test(
      text
    )
  ) {
    return 'Low';
  }

  return item.category === 'Missing' ? 'High' : 'Medium';
}

function buildQuestionText(item: VerifiedAnalysisItem): string {
  const titleClean = item.title.replace(/[.?!]+$/, '').trim();
  const lower = titleClean.toLowerCase();

  if (item.category === 'Conflict') {
    if (item.quote && item.quote_secondary) {
      return `How would you like to balance "${item.quote}" and "${item.quote_secondary}" so we can recommend realistic options?`;
    }
    return `Could you clarify which priority should come first regarding ${lower}?`;
  }

  // Tailor polite, jargon-free phrasing under 30 words
  if (/budget|cost|price|pricing/.test(lower)) {
    return 'What approximate budget range do you have in mind for this project?';
  }
  if (/timeline|deadline|launch|schedule|date/.test(lower)) {
    return 'When would you ideally like this project to go live, and is that date fixed?';
  }
  if (/audience|customer|user/.test(lower)) {
    return 'Who are the main people you want to reach with this project?';
  }
  if (/content|copy|photo|image|text|menu/.test(lower)) {
    return 'Will you provide the text and photos, or should we plan time to create them?';
  }
  if (/design|style|brand|look|color|colour/.test(lower)) {
    return 'Do you have any existing branding or example sites whose look and feel you like?';
  }
  if (/domain|hosting/.test(lower)) {
    return 'Do you already own a domain name and hosting, or should we include setup?';
  }
  if (/feature|functionality|ordering|booking|payment|ecommerce|shop/.test(lower)) {
    return 'Which key features must be included at launch (for example, contact form, ordering, or online payments)?';
  }
  if (/goal|objective|success|purpose/.test(lower)) {
    return 'What main result would make this project a success for you?';
  }
  if (/contact|approval|decision|stakeholder/.test(lower)) {
    return 'Who will be our main point of contact for feedback and final approval?';
  }
  if (/revision|feedback|round/.test(lower)) {
    return 'How many rounds of review and updates would you like included before launch?';
  }
  if (/platform|tech|cms/.test(lower)) {
    return 'Do you prefer to edit updates yourself later, or would you like us to manage them?';
  }

  if (item.category === 'Unclear' && item.quote) {
    return `Could you share a bit more detail on what you mean by "${item.quote}"?`;
  }

  return `Could you share more details about ${lower}?`;
}

/**
 * Generates deduplicated, prioritised client questions from Missing, Unclear,
 * and Conflict items only (never from Confirmed items).
 */
export function generateClientQuestions(items: VerifiedAnalysisItem[]): ClientQuestion[] {
  const eligible = items.filter(
    (item): item is VerifiedAnalysisItem & { category: QuestionSourceCategory } =>
      item.category === 'Missing' || item.category === 'Unclear' || item.category === 'Conflict'
  );

  const seenIntents = new Set<string>();
  const questions: ClientQuestion[] = [];

  for (let i = 0; i < eligible.length; i++) {
    const item = eligible[i];
    const text = buildQuestionText(item);
    const intentKey = `${item.category}:${normaliseText(text)}`;

    if (seenIntents.has(intentKey)) {
      continue;
    }
    seenIntents.add(intentKey);

    questions.push({
      id: `q-${item.id}`,
      priority: determinePriority(item),
      text,
      linkedItemId: item.id,
      linkedCategory: item.category,
      linkedTitle: item.title,
    });
  }

  return questions.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

export function formatQuestionsAsEmail(
  questions: ClientQuestion[],
  projectHint?: string,
  freelancerPhone?: string
): string {
  const high = questions.filter((q) => q.priority === 'High');
  const medium = questions.filter((q) => q.priority === 'Medium');
  const low = questions.filter((q) => q.priority === 'Low');
  const cleanPhone = freelancerPhone?.trim();

  const lines: string[] = [];
  lines.push(`Subject: Quick questions to finalise your ${projectHint || 'project'} scope`);
  lines.push('');
  lines.push('Hi there,');
  lines.push('');
  lines.push(
    'Thanks for sharing your request! To give you an accurate quote and clear plan without guessing, could you confirm a few quick details below?'
  );

  if (high.length > 0) {
    lines.push('');
    lines.push('Essential to get started (High priority):');
    high.forEach((q, idx) => lines.push(`${idx + 1}. ${q.text}`));
  }

  if (medium.length > 0) {
    lines.push('');
    lines.push('Helpful for planning & quality (Medium priority):');
    medium.forEach((q, idx) => lines.push(`${idx + 1}. ${q.text}`));
  }

  if (low.length > 0) {
    lines.push('');
    lines.push('Optional details (Low priority):');
    low.forEach((q, idx) => lines.push(`${idx + 1}. ${q.text}`));
  }

  lines.push('');
  lines.push(
    'A short reply to the points above is completely fine — once confirmed, I will send over a clear project brief, timeline, and quote.'
  );
  lines.push('');
  lines.push('Best regards,');
  lines.push('[Your Name]');
  if (cleanPhone) {
    lines.push(`Contact: ${cleanPhone}`);
  }

  return lines.join('\n');
}
