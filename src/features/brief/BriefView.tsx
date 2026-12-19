import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  Download,
  FileDown,
  RotateCcw,
  Pencil,
  Phone,
  X,
  AlertCircle,
} from 'lucide-react';
import type { ReadinessSummary, RejectedEvidenceEntry, VerifiedAnalysisItem } from '../../types/analysis';
import type { BriefSection, GeneratedBrief } from '../../types/brief';
import type { ClientQuestion } from '../../types/question';
import { TO_BE_CONFIRMED } from '../../lib/brief-builder';
import {
  buildBriefCopyText,
  buildFullMarkdownReport,
  triggerFileDownload,
} from '../../lib/export-markdown';
import { exportBriefPdf } from '../../lib/export-pdf';
import { ConfirmDialog } from '../../components/ConfirmDialog';

interface BriefViewProps {
  requestText: string;
  items: VerifiedAnalysisItem[];
  rejected: RejectedEvidenceEntry[];
  readiness: ReadinessSummary;
  brief: GeneratedBrief;
  questions: ClientQuestion[];
  languageNote: string | null;
  modelName: string;
  freelancerPhone: string;
  onChangeFreelancerPhone: (phone: string) => void;
  onUpdateSection: (key: BriefSection['key'], newContent: string) => void;
  onResetBrief: () => void;
  onBackToAnalysis: () => void;
  onGoToQuestions: () => void;
}

export function BriefView({
  requestText,
  items,
  rejected,
  readiness,
  brief,
  questions,
  languageNote,
  modelName,
  freelancerPhone,
  onChangeFreelancerPhone,
  onUpdateSection,
  onResetBrief,
  onBackToAnalysis,
  onGoToQuestions,
}: BriefViewProps) {
  const [editingKey, setEditingKey] = useState<BriefSection['key'] | null>(null);
  const [draftContent, setDraftContent] = useState('');
  const [copied, setCopied] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{ type: 'error' | 'info'; message: string } | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const startEdit = (section: BriefSection) => {
    setEditingKey(section.key);
    setDraftContent(section.content);
  };

  const saveEdit = (key: BriefSection['key']) => {
    const cleaned = draftContent.trim();
    onUpdateSection(key, cleaned.length > 0 ? cleaned : TO_BE_CONFIRMED);
    setEditingKey(null);
  };

  const handleCopyFullBrief = async () => {
    try {
      await navigator.clipboard.writeText(buildBriefCopyText(brief, freelancerPhone));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setExportFeedback({
        type: 'error',
        message: 'Could not access clipboard. Please use Download Markdown instead.',
      });
    }
  };

  const handleDownloadMarkdown = () => {
    setExportFeedback(null);
    const md = buildFullMarkdownReport({
      requestText,
      items,
      rejected,
      readiness,
      brief,
      questions,
      languageNote,
      modelName,
      freelancerPhone,
    });
    triggerFileDownload(md, `briefready-scope-${new Date().toISOString().slice(0, 10)}.md`);
  };

  const handleDownloadPdf = async () => {
    setExportFeedback(null);
    setExportingPdf(true);
    try {
      const result = await exportBriefPdf({
        requestText,
        items,
        rejected,
        readiness,
        brief,
        questions,
        languageNote,
        modelName,
        freelancerPhone,
      });
      if (!result.ok) {
        setExportFeedback({
          type: 'error',
          message: result.error ?? 'PDF export failed. Please use Download Markdown instead.',
        });
      } else if (result.warning) {
        setExportFeedback({ type: 'info', message: result.warning });
      }
    } catch {
      setExportFeedback({
        type: 'error',
        message: 'PDF export encountered an unexpected error. Please try Download Markdown.',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            12-section project brief
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-700 tabular-nums">
            {brief.counts.filled} of {brief.counts.total} sections filled from verified quotes.
            <span className="ml-2 font-normal text-slate-500">
              ({brief.counts.toBeConfirmed} {TO_BE_CONFIRMED})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyFullBrief}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy full brief</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Markdown</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            <span>{exportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {exportFeedback && (
        <div
          role={exportFeedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            exportFeedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{exportFeedback.message}</p>
        </div>
      )}

      {/* Progress summary bar */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-700">
            Code-computed completeness check
          </p>
          <p className="font-mono text-xs text-slate-600 tabular-nums">
            {brief.counts.filled} filled + {brief.counts.toBeConfirmed} {TO_BE_CONFIRMED} = {brief.counts.total} sections
          </p>
        </div>
        <div className="h-2 w-full sm:w-56 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <div
            className="h-full rounded-full bg-teal-700 transition-all duration-300"
            style={{ width: `${(brief.counts.filled / Math.max(1, brief.counts.total)) * 100}%` }}
          />
        </div>
      </div>

      {/* Freelancer contact number (optional) */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <label
            htmlFor="brief-freelancer-phone"
            className="flex items-center gap-1.5 text-sm font-medium text-slate-900"
          >
            <Phone className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Freelancer contact number (optional)</span>
          </label>
          <p id="brief-freelancer-phone-hint" className="text-xs text-slate-500">
            Included when copying or exporting your brief (session-only).
          </p>
        </div>
        <input
          id="brief-freelancer-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={freelancerPhone}
          onChange={(e) => onChangeFreelancerPhone(e.target.value)}
          placeholder="e.g. +91 98765 43210"
          aria-describedby="brief-freelancer-phone-hint"
          className="min-h-[44px] w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700"
        />
      </div>

      {/* 12 Brief Sections */}
      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {brief.sections.map((section) => {
          const isEditing = editingKey === section.key;
          const isConfirmedFilled = section.content.trim() !== TO_BE_CONFIRMED && section.content.trim().length > 0;

          return (
            <section
              key={section.key}
              aria-labelledby={`brief-sec-${section.key}`}
              className="p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2
                    id={`brief-sec-${section.key}`}
                    className="text-base font-semibold text-slate-900"
                  >
                    <span className="mr-2 font-mono text-sm font-normal text-slate-500 tabular-nums">
                      {String(section.number).padStart(2, '0')}.
                    </span>
                    {section.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isConfirmedFilled ? (
                      section.evidenceIds.length > 0 ? (
                        <span className="text-evidence-confirmed font-medium">
                          Verified evidence:{' '}
                          <span className="font-mono">
                            {section.evidenceIds
                              .map((id) => (id.startsWith('clarified_') ? `${id} (clarification quote)` : id))
                              .join(', ')}
                          </span>
                        </span>
                      ) : (
                        <span className="text-blue-800 font-medium">Added manually by reviewer</span>
                      )
                    ) : (
                      <span>Awaiting client confirmation</span>
                    )}
                    {section.userEdited && (
                      <>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                        <span>Edited</span>
                      </>
                    )}
                  </p>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => startEdit(section)}
                    aria-label={`Edit section ${section.number}: ${section.title}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="mt-4 space-y-3">
                  <label htmlFor={`brief-input-${section.key}`} className="sr-only">
                    Content for {section.title}
                  </label>
                  <textarea
                    id={`brief-input-${section.key}`}
                    rows={4}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-blue-700"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => saveEdit(section.key)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Save changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingKey(null)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p
                  className={`mt-3 whitespace-pre-wrap text-sm leading-relaxed ${
                    isConfirmedFilled ? 'text-slate-800' : 'text-slate-500 italic'
                  }`}
                >
                  {section.content}
                </p>
              )}
            </section>
          );
        })}
      </div>

      {/* Outstanding decisions */}
      {brief.outstandingDecisions.length > 0 && (
        <section
          aria-labelledby="outstanding-decisions-heading"
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-3"
        >
          <h2 id="outstanding-decisions-heading" className="text-base font-semibold text-slate-900">
            Outstanding decisions ({brief.outstandingDecisions.length})
          </h2>
          <p className="text-xs text-slate-600">
            Unresolved Unclear, Missing, Conflict, and Risk items kept separate so they are never mixed with confirmed scope.
          </p>
          <ul className="space-y-2.5">
            {brief.outstandingDecisions.map((dec) => (
              <li
                key={dec.itemId}
                className="flex flex-col gap-0.5 text-sm sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2"
              >
                <span className={`font-mono text-xs font-medium shrink-0 ${dec.category === 'Human note' ? 'text-status-warning' : 'text-ink-secondary'}`}>
                  [{dec.category}]
                </span>
                <span className="font-medium text-ink-primary">{dec.title}</span>
                <span aria-hidden="true" className="hidden sm:inline text-border-strong">·</span>
                <span className="text-xs text-ink-secondary">{dec.whyItMatters}</span>
                {dec.sourceLabel && (
                  <span className="w-full text-xs font-medium text-status-warning">
                    {dec.sourceLabel}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Clarification notes (human notes strictly separated from confirmed brief sections) */}
      {brief.clarificationNotes && brief.clarificationNotes.length > 0 && (
        <section
          aria-labelledby="clarification-notes-heading"
          className="rounded-2xl border border-status-warning-border bg-status-warning-soft p-5 sm:p-6 space-y-3"
        >
          <h2 id="clarification-notes-heading" className="text-base font-semibold text-status-warning">
            Clarification notes ({brief.clarificationNotes.length})
          </h2>
          <p className="text-xs text-ink-body">
            Provided by you — not verified against the client&rsquo;s request. These notes are kept separate and never fill Confirmed brief sections.
          </p>
          <ul className="space-y-3">
            {brief.clarificationNotes.map((note) => (
              <li
                key={note.answerId}
                className="rounded-xl border border-status-warning-border bg-surface-page p-4 space-y-1 text-sm"
              >
                <p className="text-xs font-medium text-ink-muted">
                  Linked gap <span className="font-mono">{note.linkedItemId}</span> · {note.questionText}
                </p>
                <p className="font-medium text-ink-primary">{note.noteText}</p>
                <p className="text-xs text-status-warning font-medium">
                  {note.verificationStatus === 'rejected'
                    ? `Evidence rejected — ${note.rejectionReason ?? 'Quote did not match the original request.'}`
                    : "Provided by you — not verified against the client's request."}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Navigation footer */}
      <div className="flex flex-col-reverse gap-3 border-t border-border-default pt-6 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBackToAnalysis}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-border-strong bg-surface-page px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-subtle transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Clarification Studio</span>
        </button>
        <button
          type="button"
          onClick={onGoToQuestions}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
        >
          <span>Continue to Client Questions</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset to generated brief?"
        description="Any manual edits you made to the 12 brief sections will be discarded and replaced by the brief generated from verified quotes."
        confirmLabel="Reset brief"
        destructive
        onConfirm={() => {
          setResetConfirmOpen(false);
          setEditingKey(null);
          onResetBrief();
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}
