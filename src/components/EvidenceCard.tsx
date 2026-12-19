import { useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  PlusCircle,
  AlertTriangle,
  ShieldAlert,
  Pencil,
  Check,
  X,
  Crosshair,
} from 'lucide-react';
import type { AnalysisCategory, ConfidenceLevel, VerifiedAnalysisItem } from '../types/analysis';

interface EvidenceCardProps {
  item: VerifiedAnalysisItem;
  isActive: boolean;
  onHighlight: (itemId: string) => void;
  onUpdate: (updated: VerifiedAnalysisItem) => void;
}

const CATEGORY_META: Record<
  AnalysisCategory,
  { icon: typeof CheckCircle2; badgeClass: string; label: string; surfaceTint: string }
> = {
  Confirmed: {
    icon: CheckCircle2,
    badgeClass: 'bg-evidence-confirmed-soft text-evidence-confirmed border border-evidence-confirmed-border',
    label: 'Confirmed',
    surfaceTint: 'border-border-default',
  },
  Unclear: {
    icon: HelpCircle,
    badgeClass: 'bg-evidence-unclear-soft text-evidence-unclear border border-evidence-unclear-border',
    label: 'Unclear',
    surfaceTint: 'border-border-default',
  },
  Missing: {
    icon: PlusCircle,
    badgeClass: 'bg-evidence-missing-soft text-evidence-missing border border-evidence-missing-border',
    label: 'Missing',
    surfaceTint: 'border-border-default',
  },
  Conflict: {
    icon: AlertTriangle,
    badgeClass: 'bg-evidence-conflict-soft text-evidence-conflict border border-evidence-conflict-border',
    label: 'Conflict',
    surfaceTint: 'border-evidence-conflict-border',
  },
  Risk: {
    icon: ShieldAlert,
    badgeClass: 'bg-evidence-risk-soft text-evidence-risk border border-evidence-risk-border',
    label: 'Risk',
    surfaceTint: 'border-evidence-risk-border',
  },
};

export function EvidenceCard({ item, isActive, onHighlight, onUpdate }: EvidenceCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);
  const [draftInterpretation, setDraftInterpretation] = useState(item.interpretation);
  const [draftWhy, setDraftWhy] = useState(item.why_it_matters);
  const [draftConfidence, setDraftConfidence] = useState<ConfidenceLevel>(item.confidence);

  const meta = CATEGORY_META[item.category];
  const Icon = meta.icon;
  const canHighlight = item.verificationStatus === 'verified' && item.primaryRange !== null;

  const verificationLabel =
    item.verificationStatus === 'verified' && item.primaryRange
      ? item.secondaryRange
        ? `Quote verified — chars ${item.primaryRange.start}–${item.primaryRange.end} & ${item.secondaryRange.start}–${item.secondaryRange.end}`
        : `Quote verified — chars ${item.primaryRange.start}–${item.primaryRange.end}`
      : item.verificationStatus === 'rejected'
        ? 'Evidence rejected'
        : 'No quote required';

  const handleSave = () => {
    const cleanTitle = draftTitle.trim() || item.title;
    const cleanInterp = draftInterpretation.trim() || item.interpretation;
    const cleanWhy = draftWhy.trim() || item.why_it_matters;
    onUpdate({
      ...item,
      title: cleanTitle,
      interpretation: cleanInterp,
      why_it_matters: cleanWhy,
      confidence: draftConfidence,
      userEdited: true,
    });
    setEditing(false);
  };

  const handleCancel = () => {
    setDraftTitle(item.title);
    setDraftInterpretation(item.interpretation);
    setDraftWhy(item.why_it_matters);
    setDraftConfidence(item.confidence);
    setEditing(false);
  };

  return (
    <article
      className={`rounded-xl border bg-white p-4 sm:p-5 transition-colors ${
        isActive
          ? 'border-blue-700 ring-2 ring-blue-700/20'
          : meta.surfaceTint
      }`}
    >
      {/* Category badge (icon + label) and verification metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-semibold ${meta.badgeClass}`}>
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{meta.label}</span>
          </span>
          <span aria-hidden="true" className="text-border-strong">·</span>
          <span className="text-ink-secondary">{item.confidence} confidence</span>
          <span aria-hidden="true" className="text-border-strong">·</span>
          <span
            className={`font-mono ${
              item.verificationStatus === 'verified'
                ? 'rounded bg-evidence-confirmed-soft border border-evidence-confirmed-border px-1.5 py-0.5 text-evidence-confirmed font-medium'
                : item.verificationStatus === 'rejected'
                  ? 'rounded bg-status-danger-soft border border-status-danger-border px-1.5 py-0.5 text-status-danger font-medium'
                  : 'text-ink-muted'
            }`}
          >
            {verificationLabel}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {canHighlight && !editing && (
            <button
              type="button"
              onClick={() => onHighlight(item.id)}
              aria-label={`Locate quote for ${item.title}`}
              className="flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Locate</span>
            </button>
          )}
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${item.title}`}
              className="flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Edit</span>
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor={`edit-title-${item.id}`} className="block text-xs font-medium text-slate-700">
              Title
            </label>
            <input
              id={`edit-title-${item.id}`}
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
            />
          </div>
          <div>
            <label htmlFor={`edit-interp-${item.id}`} className="block text-xs font-medium text-slate-700">
              Interpretation
            </label>
            <textarea
              id={`edit-interp-${item.id}`}
              rows={2}
              value={draftInterpretation}
              onChange={(e) => setDraftInterpretation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
            />
          </div>
          <div>
            <label htmlFor={`edit-why-${item.id}`} className="block text-xs font-medium text-slate-700">
              Why it matters
            </label>
            <textarea
              id={`edit-why-${item.id}`}
              rows={2}
              value={draftWhy}
              onChange={(e) => setDraftWhy(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
            />
          </div>
          <div>
            <label htmlFor={`edit-conf-${item.id}`} className="block text-xs font-medium text-slate-700">
              Confidence
            </label>
            <select
              id={`edit-conf-${item.id}`}
              value={draftConfidence}
              onChange={(e) => setDraftConfidence(e.target.value as ConfidenceLevel)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Save changes
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2.5">
          {canHighlight ? (
            <button
              type="button"
              onClick={() => onHighlight(item.id)}
              className="text-left text-base font-semibold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {item.title}
              {item.userEdited && <span className="ml-2 text-xs font-normal text-slate-500">(Edited)</span>}
            </button>
          ) : (
            <h4 className="text-base font-semibold text-slate-900">
              {item.title}
              {item.userEdited && <span className="ml-2 text-xs font-normal text-slate-500">(Edited)</span>}
            </h4>
          )}

          {item.quote && (
            <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800">
              <span className="text-xs font-medium text-slate-500">Exact quote: </span>
              <span className="italic">&ldquo;{item.quote}&rdquo;</span>
              {item.quote_secondary && (
                <div className="mt-1.5">
                  <span className="text-xs font-medium text-slate-500">Opposing quote: </span>
                  <span className="italic">&ldquo;{item.quote_secondary}&rdquo;</span>
                </div>
              )}
            </div>
          )}

          <p className="text-sm leading-relaxed text-slate-700">{item.interpretation}</p>

          <p className="text-xs leading-relaxed text-slate-600">
            <span className="font-semibold text-slate-700">Why it matters:</span> {item.why_it_matters}
          </p>

          {item.verificationStatus === 'rejected' && item.rejectionReason && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
              <span className="font-semibold">Downgraded from {item.originalCategory} to Unclear:</span> {item.rejectionReason}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
