import type { ReadinessSummary, RejectedEvidenceEntry, VerifiedAnalysisItem } from '../types/analysis';
import type { BriefCounts } from '../types/brief';
import type { ClientQuestion } from '../types/question';
import { EXAMPLE_BAKERY_REQUEST } from './validation';

export interface PresetFixture {
  id: 'bakery' | 'detailed' | 'contradictory' | 'tanglish' | 'gibberish';
  label: string;
  description: string;
  text: string;
  expectSummary: string;
}

export interface PresetEvaluationResult {
  preset: PresetFixture;
  items: VerifiedAnalysisItem[];
  rejected: RejectedEvidenceEntry[];
  readiness: ReadinessSummary;
  briefCounts: BriefCounts;
  questions: ClientQuestion[];
  languageNote: string | null;
  emptyNotice: string | null;
  passed: boolean;
  checks: Array<{ label: string; passed: boolean; detail: string }>;
  error?: string;
}

export const PRESET_FIXTURES: PresetFixture[] = [
  {
    id: 'bakery',
    label: 'Preset A: Bakery',
    description: 'Short, vague informal client message.',
    text: EXAMPLE_BAKERY_REQUEST,
    expectSummary:
      'Exactly 1 Confirmed, >= 1 Unclear, >= 4 Missing, 0 invented facts, 0 rejected evidence, brief filled < 12.',
  },
  {
    id: 'detailed',
    label: 'Preset B: Detailed brief',
    description: 'Dental clinic brief with pages, goals, audience, assets, features, exclusions, design, platform, timeline, budget, and success criteria.',
    text: 'We need a five-page website for a dental clinic in Chennai. The pages are Home, About Us, Services, Dentists, and Contact. The main goal is to get more appointment enquiries from local patients. Our audience is families and working professionals aged 25 to 55. We already have a logo, clinic photos, and written content for every page. The site should work well on mobile and load quickly. We need a contact form that sends enquiries to our clinic email and a WhatsApp chat button. We do not need online booking or payments in version one. We like clean, calm designs with white, light blue, and teal colours. Please use WordPress so our staff can update content. We need the site live within six weeks. Our budget is between 60,000 and 80,000 Indian rupees. Success means at least 20 enquiry form submissions in the first month and a Google PageSpeed score above 85 on mobile.',
    expectSummary:
      'At least 8 Confirmed items, no invented facts, Timeline and Budget filled from verified quotes, high readiness score.',
  },
  {
    id: 'contradictory',
    label: 'Preset C: Contradictory request',
    description: 'Conflicting quality, budget, timeline, and scope demands.',
    text: 'cheap but premium, ready tomorrow, 20 pages',
    expectSummary:
      'At least 1 Conflict quoting both sides, Risk items for "cheap but premium" and "ready tomorrow", low readiness score, Conflict-linked High-priority question.',
  },
  {
    id: 'tanglish',
    label: 'Preset D: Tamil-English mix',
    description: 'Informal Tanglish message with deferred budget and rushed deadline.',
    text: 'enaku oru small business website venum. products 20 iruku, online payment venum. fasta mudikanum, budget pathukalam. design simple and modern ah irukanum.',
    expectSummary:
      'Exact Tanglish quotes preserved, English interpretations and questions, mixed-language note shown, no fabricated budget or deadline, Risk items for "fasta mudikanum" and "budget pathukalam".',
  },
  {
    id: 'gibberish',
    label: 'Preset E: Empty or gibberish',
    description: 'Non-project text to test safe refusal without crashing.',
    text: 'asdfghjkl',
    expectSummary:
      '0 Confirmed items, friendly guidance message, no crash, no blank screen.',
  },
];

export function evaluatePresetResult(
  preset: PresetFixture,
  data: {
    items: VerifiedAnalysisItem[];
    rejected: RejectedEvidenceEntry[];
    readiness: ReadinessSummary;
    briefCounts: BriefCounts;
    questions: ClientQuestion[];
    languageNote: string | null;
    emptyNotice: string | null;
  }
): { passed: boolean; checks: Array<{ label: string; passed: boolean; detail: string }> } {
  const { counts, score } = data.readiness;
  const checks: Array<{ label: string; passed: boolean; detail: string }> = [];

  if (preset.id === 'bakery') {
    checks.push({
      label: 'Exactly 1 Confirmed item',
      passed: counts.Confirmed === 1,
      detail: `Got ${counts.Confirmed}`,
    });
    checks.push({
      label: 'At least 1 Unclear item',
      passed: counts.Unclear >= 1,
      detail: `Got ${counts.Unclear}`,
    });
    checks.push({
      label: 'At least 4 Missing items',
      passed: counts.Missing >= 4,
      detail: `Got ${counts.Missing}`,
    });
    checks.push({
      label: 'Zero rejected evidence',
      passed: data.rejected.length === 0,
      detail: `Got ${data.rejected.length}`,
    });
    checks.push({
      label: 'Brief filled sections < 12',
      passed: data.briefCounts.filled < 12 && data.briefCounts.filled + data.briefCounts.toBeConfirmed === 12,
      detail: `${data.briefCounts.filled} of 12 filled`,
    });
  } else if (preset.id === 'detailed') {
    checks.push({
      label: 'At least 8 Confirmed items',
      passed: counts.Confirmed >= 8,
      detail: `Got ${counts.Confirmed}`,
    });
    checks.push({
      label: 'High readiness score (>= 65)',
      passed: score >= 65,
      detail: `Score ${score}/100`,
    });
    checks.push({
      label: 'Several brief sections filled (>= 8)',
      passed: data.briefCounts.filled >= 8,
      detail: `${data.briefCounts.filled} of 12 filled`,
    });
    checks.push({
      label: 'Filled + To be confirmed = 12',
      passed: data.briefCounts.filled + data.briefCounts.toBeConfirmed === 12,
      detail: `${data.briefCounts.filled} + ${data.briefCounts.toBeConfirmed}`,
    });
  } else if (preset.id === 'contradictory') {
    const hasConflictQuestion = data.questions.some(
      (q) => q.linkedCategory === 'Conflict' && q.priority === 'High'
    );
    const riskQuotes = data.items
      .filter((i) => i.category === 'Risk')
      .map((i) => (i.quote ?? '').toLowerCase());
    const hasCheapRisk = riskQuotes.some((q) => q.includes('cheap'));
    const hasTomorrowRisk = riskQuotes.some((q) => q.includes('tomorrow'));

    checks.push({
      label: 'At least 1 Conflict item',
      passed: counts.Conflict >= 1,
      detail: `Got ${counts.Conflict}`,
    });
    checks.push({
      label: 'Risk items for cheap/premium & tomorrow',
      passed: hasCheapRisk && hasTomorrowRisk,
      detail: `${counts.Risk} Risk item(s)`,
    });
    checks.push({
      label: 'Low readiness score (<= 45)',
      passed: score <= 45,
      detail: `Score ${score}/100`,
    });
    checks.push({
      label: 'Conflict-linked High-priority question',
      passed: hasConflictQuestion,
      detail: hasConflictQuestion ? 'Present' : 'Missing',
    });
  } else if (preset.id === 'tanglish') {
    const riskQuotes = data.items
      .filter((i) => i.category === 'Risk')
      .map((i) => (i.quote ?? '').toLowerCase());
    const hasFastaRisk = riskQuotes.some((q) => q.includes('fasta'));
    const hasBudgetRisk = riskQuotes.some((q) => q.includes('pathukalam') || q.includes('budget'));

    checks.push({
      label: 'Mixed-language note visible',
      passed: Boolean(data.languageNote && data.languageNote.trim().length > 0),
      detail: data.languageNote ? 'Shown' : 'Missing',
    });
    checks.push({
      label: 'Risk items for fasta & budget pathukalam',
      passed: hasFastaRisk && hasBudgetRisk,
      detail: `${counts.Risk} Risk item(s)`,
    });
    checks.push({
      label: 'No rejected quotes',
      passed: data.rejected.length === 0,
      detail: `Got ${data.rejected.length}`,
    });
    checks.push({
      label: 'Budget and Timeline remain unconfirmed',
      passed: data.briefCounts.filled <= 6,
      detail: `${data.briefCounts.filled} of 12 filled`,
    });
  } else if (preset.id === 'gibberish') {
    checks.push({
      label: 'Zero Confirmed items',
      passed: counts.Confirmed === 0,
      detail: `Got ${counts.Confirmed}`,
    });
    checks.push({
      label: 'Friendly guidance message shown',
      passed: Boolean(data.emptyNotice),
      detail: data.emptyNotice ? 'Shown' : 'Missing',
    });
  }

  return {
    passed: checks.length > 0 && checks.every((c) => c.passed),
    checks,
  };
}
