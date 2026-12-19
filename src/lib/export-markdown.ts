import type { ReadinessSummary, RejectedEvidenceEntry, VerifiedAnalysisItem } from '../types/analysis';
import type { GeneratedBrief } from '../types/brief';
import type { ClientQuestion } from '../types/question';
import type { PresetEvaluationResult } from './presets';

export interface ExportDocumentData {
  requestText: string;
  items: VerifiedAnalysisItem[];
  rejected: RejectedEvidenceEntry[];
  readiness: ReadinessSummary;
  brief: GeneratedBrief;
  questions: ClientQuestion[];
  languageNote: string | null;
  modelName: string;
  freelancerPhone?: string;
}

export function buildFullMarkdownReport(data: ExportDocumentData): string {
  const dateStr = new Date().toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const lines: string[] = [];
  lines.push('# BriefReady 4.1 — Project Scope & Analysis');
  lines.push('');
  lines.push(`**Generated:** ${dateStr}`);
  lines.push(`**Model:** ${data.modelName}`);
  if (data.freelancerPhone?.trim()) {
    lines.push(`**Freelancer Contact:** ${data.freelancerPhone.trim()}`);
  }
  lines.push(`**Quote Readiness Score:** ${data.readiness.score} / 100`);
  lines.push(`**Formula:** \`${data.readiness.formula}\``);
  lines.push('');

  if (data.languageNote) {
    lines.push(`> **Language Note:** ${data.languageNote}`);
    lines.push('');
  }

  lines.push('## Original Client Request');
  lines.push('');
  lines.push('```text');
  lines.push(data.requestText);
  lines.push('```');
  lines.push('');

  lines.push('## Analysis Summary');
  lines.push('');
  lines.push('| Category | Count |');
  lines.push('| --- | ---: |');
  lines.push(`| Confirmed | ${data.readiness.counts.Confirmed} |`);
  lines.push(`| Unclear | ${data.readiness.counts.Unclear} |`);
  lines.push(`| Missing | ${data.readiness.counts.Missing} |`);
  lines.push(`| Conflict | ${data.readiness.counts.Conflict} |`);
  lines.push(`| Risk (separate) | ${data.readiness.counts.Risk} |`);
  lines.push('');

  const categories: Array<VerifiedAnalysisItem['category']> = [
    'Confirmed',
    'Unclear',
    'Missing',
    'Conflict',
    'Risk',
  ];

  for (const cat of categories) {
    const group = data.items.filter((i) => i.category === cat);
    if (group.length === 0) continue;
    lines.push(`### ${cat} (${group.length})`);
    lines.push('');
    for (const item of group) {
      const verifyTag =
        item.verificationStatus === 'verified' && item.primaryRange
          ? `Quote verified — chars ${item.primaryRange.start}–${item.primaryRange.end}`
          : item.verificationStatus === 'rejected'
            ? 'Evidence rejected'
            : 'No quote required';
      lines.push(`- **${item.title}** (${item.confidence} confidence · ${verifyTag})`);
      if (item.quote) {
        lines.push(`  - Quote: "${item.quote}"`);
      }
      if (item.quote_secondary) {
        lines.push(`  - Opposing quote: "${item.quote_secondary}"`);
      }
      lines.push(`  - Interpretation: ${item.interpretation}`);
      lines.push(`  - Why it matters: ${item.why_it_matters}`);
    }
    lines.push('');
  }

  if (data.rejected.length > 0) {
    lines.push('### Rejected by Verifier (Downgraded to Unclear)');
    lines.push('');
    for (const entry of data.rejected) {
      lines.push(`- **${entry.title}** (originally ${entry.originalCategory}): ${entry.reason}`);
      lines.push(`  - Original AI claim: ${entry.originalClaim}`);
    }
    lines.push('');
  }

  lines.push('## 12-Section Project Brief');
  lines.push('');
  lines.push(
    `**${data.brief.counts.filled} of ${data.brief.counts.total} sections filled from verified quotes.** (${data.brief.counts.toBeConfirmed} To be confirmed)`
  );
  lines.push('');

  for (const section of data.brief.sections) {
    lines.push(`### ${section.number}. ${section.title}`);
    lines.push('');
    lines.push(section.content);
    if (section.evidenceIds.length > 0) {
      lines.push('');
      lines.push(`*Verified evidence IDs: ${section.evidenceIds.join(', ')}*`);
    }
    lines.push('');
  }

  if (data.brief.outstandingDecisions.length > 0) {
    lines.push('### Outstanding Decisions');
    lines.push('');
    for (const dec of data.brief.outstandingDecisions) {
      const suffix = dec.sourceLabel ? ` *(${dec.sourceLabel})*` : '';
      lines.push(`- **[${dec.category}]** ${dec.title} — ${dec.whyItMatters}${suffix}`);
    }
    lines.push('');
  }

  if (data.brief.clarificationNotes && data.brief.clarificationNotes.length > 0) {
    lines.push('### Clarification Notes (Not Verified)');
    lines.push('');
    lines.push("*Provided by you — not verified against the client's request.*");
    lines.push('');
    for (const note of data.brief.clarificationNotes) {
      const status =
        note.verificationStatus === 'rejected'
          ? `Evidence rejected: ${note.rejectionReason ?? 'Quote did not match.'}`
          : 'Human note';
      lines.push(`- **${note.linkedItemId}** (${status}): ${note.noteText}`);
    }
    lines.push('');
  }

  lines.push('## Prioritised Client Questions');
  lines.push('');
  if (data.questions.length === 0) {
    lines.push('No unresolved client questions generated.');
  } else {
    for (const q of data.questions) {
      lines.push(`- **[${q.priority}]** ${q.text} *(Linked: ${q.linkedCategory} · ${q.linkedItemId})*`);
    }
  }
  lines.push('');
  lines.push('---');
  lines.push(
    `AI proposes. Code verifies. Human decides. Session-only. No database. Human review required before scope is final. (Model: ${data.modelName})`
  );

  return lines.join('\n');
}

export function buildBriefCopyText(brief: GeneratedBrief, freelancerPhone?: string): string {
  const lines: string[] = [];
  lines.push('Project Brief — BriefReady 4.1');
  if (freelancerPhone?.trim()) {
    lines.push(`Freelancer Contact: ${freelancerPhone.trim()}`);
  }
  lines.push(
    `${brief.counts.filled} of ${brief.counts.total} sections filled from verified quotes.`
  );
  lines.push('');
  for (const section of brief.sections) {
    lines.push(`${section.number}. ${section.title}`);
    lines.push(section.content);
    if (section.evidenceIds.length > 0) {
      lines.push(`Evidence: ${section.evidenceIds.join(', ')}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

export function buildTestSuiteMarkdownReport(
  results: PresetEvaluationResult[],
  modelName: string
): string {
  const dateStr = new Date().toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const lines: string[] = [];
  lines.push('# BriefReady 4.1 — Test Suite Report');
  lines.push('');
  lines.push(`**Generated:** ${dateStr}`);
  lines.push(`**Model:** ${modelName}`);
  lines.push('');
  lines.push('| Preset | Confirmed | Unclear | Missing | Conflict | Evidence rejected | Readiness score | Sections filled | Status |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |');

  for (const r of results) {
    const status = r.error ? 'ERROR' : r.passed ? 'PASS' : 'REVIEW';
    lines.push(
      `| ${r.preset.label} | ${r.readiness.counts.Confirmed} | ${r.readiness.counts.Unclear} | ${r.readiness.counts.Missing} | ${r.readiness.counts.Conflict} | ${r.rejected.length} | ${r.readiness.score}/100 | ${r.briefCounts.filled}/12 | ${status} |`
    );
  }
  lines.push('');

  for (const r of results) {
    lines.push(`## ${r.preset.label}`);
    lines.push('');
    lines.push('**Preset request:**');
    lines.push('```text');
    lines.push(r.preset.text || '(empty)');
    lines.push('```');
    lines.push('');
    lines.push(`**Overall status:** ${r.error ? `Error — ${r.error}` : r.passed ? 'PASS' : 'REVIEW'}`);
    lines.push(`**Readiness score:** ${r.readiness.score}/100`);
    lines.push(`**Sections filled:** ${r.briefCounts.filled} of 12 (${r.briefCounts.toBeConfirmed} To be confirmed)`);
    lines.push('');
    lines.push('**Counts:**');
    lines.push(
      `- Confirmed: ${r.readiness.counts.Confirmed} | Unclear: ${r.readiness.counts.Unclear} | Missing: ${r.readiness.counts.Missing} | Conflict: ${r.readiness.counts.Conflict} | Risk: ${r.readiness.counts.Risk}`
    );
    lines.push('');
    lines.push('**Expected outcome checks:**');
    for (const c of r.checks) {
      lines.push(`- [${c.passed ? 'x' : ' '}] ${c.label} — ${c.detail}`);
    }
    if (r.rejected.length > 0) {
      lines.push('');
      lines.push('**Rejected evidence details:**');
      for (const rej of r.rejected) {
        lines.push(`- ${rej.title} (${rej.originalCategory}): ${rej.reason}`);
      }
    }
    lines.push('');
  }

  lines.push('---');
  lines.push(
    `AI proposes. Code verifies. Human decides. Session-only. No database. Human review required before scope is final. (Model: ${modelName})`
  );

  return lines.join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
