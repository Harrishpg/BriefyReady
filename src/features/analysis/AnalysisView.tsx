import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Languages,
  Info,
} from 'lucide-react';
import type {
  AnalysisCategory,
  ReadinessSummary,
  RejectedEvidenceEntry,
  VerifiedAnalysisItem,
} from '../../types/analysis';
import { ScoreCard } from '../../components/ScoreCard';
import { QuoteHighlight } from '../../components/QuoteHighlight';
import { EvidenceCard } from '../../components/EvidenceCard';
import { LoadingState } from '../../components/LoadingState';
import { EmptyState } from '../../components/EmptyState';

interface AnalysisViewProps {
  requestText: string;
  items: VerifiedAnalysisItem[];
  rejected: RejectedEvidenceEntry[];
  readiness: ReadinessSummary;
  languageNote: string | null;
  emptyNotice: string | null;
  stillRejectedAfterRetry: boolean;
  isLoading: boolean;
  loadingMessage: string;
  onUpdateItem: (updated: VerifiedAnalysisItem) => void;
  onBackToWorkspace: () => void;
  onGoToBrief: () => void;
}

const ORDERED_CATEGORIES: AnalysisCategory[] = [
  'Confirmed',
  'Unclear',
  'Missing',
  'Conflict',
  'Risk',
];

const CATEGORY_DESCRIPTIONS: Record<AnalysisCategory, string> = {
  Confirmed: 'Explicitly stated in the request and verified verbatim.',
  Unclear: 'Ambiguous wording or unverified claims downgraded for human review.',
  Missing: 'Key project details absent from the request.',
  Conflict: 'Direct contradictions quoting both opposing sides.',
  Risk: 'Quoted phrases signaling scope, schedule, or expectation risk (excluded from Readiness score).',
};

export function AnalysisView({
  requestText,
  items,
  rejected,
  readiness,
  languageNote,
  emptyNotice,
  stillRejectedAfterRetry,
  isLoading,
  loadingMessage,
  onUpdateItem,
  onBackToWorkspace,
  onGoToBrief,
}: AnalysisViewProps) {
  const [activeItemId, setActiveItemId] = useState<string | null>(null);

  const highlights = useMemo(() => {
    const list: Array<{
      itemId: string;
      title: string;
      range: { start: number; end: number };
      secondaryRange: { start: number; end: number } | null;
    }> = [];

    for (const cat of ORDERED_CATEGORIES) {
      for (const item of items) {
        if (item.category === cat && item.verificationStatus === 'verified' && item.primaryRange) {
          list.push({
            itemId: item.id,
            title: item.title,
            range: item.primaryRange,
            secondaryRange: item.secondaryRange,
          });
        }
      }
    }
    return list;
  }, [items]);

  if (isLoading) {
    return <LoadingState message={loadingMessage} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Requirement analysis
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review verified quotes, resolve downgraded items, and edit interpretations before moving to the brief.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onBackToWorkspace}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Workspace</span>
          </button>
          <button
            type="button"
            onClick={onGoToBrief}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            <span>Project Brief</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mixed language note */}
      {languageNote && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm text-teal-900"
        >
          <Languages className="mt-0.5 h-4.5 w-4.5 shrink-0 text-teal-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Language preservation note</p>
            <p className="mt-0.5 text-teal-800 leading-relaxed">{languageNote}</p>
          </div>
        </div>
      )}

      {/* Non-blocking notice after retry */}
      {stillRejectedAfterRetry && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-sm text-amber-900"
        >
          <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="leading-relaxed">
            One automatic correction retry was run, but some quotes still could not be verified verbatim. Those items have been safely downgraded to <strong>Unclear</strong> for your review.
          </p>
        </div>
      )}

      {/* Quote Readiness Score Card */}
      <ScoreCard readiness={readiness} />

      {/* Rejected by verifier panel */}
      {rejected.length > 0 && (
        <section
          aria-labelledby="rejected-verifier-heading"
          className="rounded-xl border border-red-200 bg-red-50/50 p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-700 shrink-0" aria-hidden="true" />
            <h2 id="rejected-verifier-heading" className="text-base font-semibold text-red-900">
              Rejected by verifier ({rejected.length})
            </h2>
          </div>
          <p className="text-sm text-red-800">
            The following AI-proposed items failed deterministic substring verification and were downgraded to <strong>Unclear</strong>. None were silently removed.
          </p>
          <ul className="divide-y divide-red-200/70 rounded-lg border border-red-200 bg-white">
            {rejected.map((entry) => (
              <li key={entry.itemId} className="p-4 space-y-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{entry.title}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-xs text-red-700 font-medium">
                    Originally {entry.originalCategory} → Downgraded to Unclear
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  <span className="font-semibold">AI&rsquo;s original claim:</span> {entry.originalClaim}
                </p>
                <p className="text-xs text-red-800">
                  <span className="font-semibold">Rejection reason:</span> {entry.reason}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Friendly empty/gibberish message */}
      {emptyNotice && (
        <EmptyState
          title="No clear project request found"
          description={emptyNotice}
          actionLabel="Edit request in Workspace"
          onAction={onBackToWorkspace}
        />
      )}

      {/* Two-column layout: left original request, right grouped cards */}
      {!emptyNotice && (
        <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_1.45fr] lg:items-start">
          <QuoteHighlight
            requestText={requestText}
            highlights={highlights}
            activeItemId={activeItemId}
            onSelectItem={(id) => setActiveItemId(id)}
          />

          <div className="space-y-8">
            {ORDERED_CATEGORIES.map((category) => {
              const groupItems = items.filter((i) => i.category === category);
              if (groupItems.length === 0) {
                return null;
              }
              return (
                <section key={category} aria-labelledby={`cat-heading-${category}`} className="space-y-3">
                  <div className="border-b border-slate-200 pb-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2
                        id={`cat-heading-${category}`}
                        className="text-lg font-semibold text-slate-900"
                      >
                        {category}{' '}
                        <span className="ml-1 font-mono text-sm font-normal text-slate-500 tabular-nums">
                          ({groupItems.length})
                        </span>
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{CATEGORY_DESCRIPTIONS[category]}</p>
                  </div>

                  <div className="space-y-3">
                    {groupItems.map((item) => (
                      <EvidenceCard
                        key={item.id}
                        item={item}
                        isActive={activeItemId === item.id}
                        onHighlight={(id) => setActiveItemId(id)}
                        onUpdate={onUpdateItem}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom step footer */}
      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBackToWorkspace}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Workspace</span>
        </button>
        <button
          type="button"
          onClick={onGoToBrief}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] bg-brand-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 active:bg-brand-900 transition-colors cursor-pointer"
        >
          <span>Continue to Clarification Studio</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
