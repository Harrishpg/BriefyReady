import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Loader2,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import type { AnalysisCategory, AppError, VerifiedAnalysisItem } from '../../types/analysis';
import type {
  ClarificationAnswer,
  ClarificationQuestion,
} from '../../types/clarification';
import {
  CLARIFICATION_EMPTY_MESSAGE,
  HUMAN_NOTE_TRUST_LABEL,
  computeClarificationSummary,
  formatVerificationRangeLabel,
  getEligibleGapItems,
} from '../../lib/clarification';
import { EmptyState } from '../../components/EmptyState';

interface ClarificationViewProps {
  items: VerifiedAnalysisItem[];
  questions: ClarificationQuestion[];
  answersByQuestionId: Record<string, ClarificationAnswer>;
  isLoading: boolean;
  error: AppError | null;
  hasRegeneratedOnce: boolean;
  onGenerate: (mode: 'initial' | 'regenerate_unanswered') => void;
  onSaveAnswer: (params: {
    question: ClarificationQuestion;
    answerText: string;
    clientQuoteRaw: string;
  }) => void;
  onMarkUnknown: (question: ClarificationQuestion) => void;
  onSkipQuestion: (question: ClarificationQuestion) => void;
  onBackToAnalysis: () => void;
  onGoToBrief: () => void;
}

const GAP_BADGE_MAP: Record<
  Exclude<AnalysisCategory, 'Confirmed'>,
  { icon: typeof HelpCircle; className: string; label: string }
> = {
  Unclear: {
    icon: HelpCircle,
    className: 'bg-evidence-unclear-soft text-evidence-unclear border border-evidence-unclear-border',
    label: 'Unclear',
  },
  Missing: {
    icon: PlusCircle,
    className: 'bg-evidence-missing-soft text-evidence-missing border border-evidence-missing-border',
    label: 'Missing',
  },
  Conflict: {
    icon: AlertTriangle,
    className: 'bg-evidence-conflict-soft text-evidence-conflict border border-evidence-conflict-border',
    label: 'Conflict',
  },
  Risk: {
    icon: ShieldAlert,
    className: 'bg-evidence-risk-soft text-evidence-risk border border-evidence-risk-border',
    label: 'Risk',
  },
};

export function ClarificationView({
  items,
  questions,
  answersByQuestionId,
  isLoading,
  error,
  hasRegeneratedOnce,
  onGenerate,
  onSaveAnswer,
  onMarkUnknown,
  onSkipQuestion,
  onBackToAnalysis,
  onGoToBrief,
}: ClarificationViewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [draftAnswer, setDraftAnswer] = useState('');
  const [draftQuote, setDraftQuote] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const saveButtonRef = useRef<HTMLButtonElement | null>(null);
  const unknownButtonRef = useRef<HTMLButtonElement | null>(null);
  const skipButtonRef = useRef<HTMLButtonElement | null>(null);
  const retryButtonRef = useRef<HTMLButtonElement | null>(null);

  const eligibleGaps = getEligibleGapItems(items);
  const safeIndex = questions.length > 0 ? Math.min(activeIndex, questions.length - 1) : 0;
  const activeQuestion = questions[safeIndex] ?? null;
  const activeAnswer = activeQuestion ? answersByQuestionId[activeQuestion.id] : undefined;
  const linkedItem = activeQuestion
    ? items.find((i) => i.id === activeQuestion.linked_item_id)
    : undefined;

  const summary = computeClarificationSummary(questions, answersByQuestionId);
  const hasUnanswered = summary.unanswered > 0;
  const progressPct =
    questions.length > 0 ? Math.round(((safeIndex + 1) / questions.length) * 100) : 0;

  useEffect(() => {
    if (!activeQuestion) return;
    const saved = answersByQuestionId[activeQuestion.id];
    if (saved) {
      setDraftAnswer(saved.source === 'skipped' ? '' : saved.answer);
      setDraftQuote(saved.client_quote ?? '');
    } else {
      setDraftAnswer('');
      setDraftQuote('');
    }
    setAnswerError(null);
    setStatusMessage(null);
  }, [activeQuestion?.id]);

  // Keep draft aligned if saved answer changes via "I don't know" / "Skip"
  const handleSave = () => {
    if (!activeQuestion) return;
    if (draftAnswer.trim().length === 0 && draftQuote.trim().length === 0) {
      setAnswerError('Enter an answer or paste the client’s exact words before saving.');
      return;
    }
    setAnswerError(null);
    onSaveAnswer({
      question: activeQuestion,
      answerText: draftAnswer,
      clientQuoteRaw: draftQuote,
    });
    setStatusMessage(
      draftQuote.trim().length > 0
        ? 'Answer saved and quote checked against the original request.'
        : 'Saved as a human note — not verified against the client’s request.'
    );
    saveButtonRef.current?.focus();
  };

  const handleUnknown = () => {
    if (!activeQuestion) return;
    setAnswerError(null);
    onMarkUnknown(activeQuestion);
    setDraftAnswer("Not known yet — needs client confirmation.");
    setDraftQuote('');
    setStatusMessage('Marked as unknown — saved as a human note.');
    unknownButtonRef.current?.focus();
  };

  const handleSkip = () => {
    if (!activeQuestion) return;
    setAnswerError(null);
    onSkipQuestion(activeQuestion);
    setDraftAnswer('');
    setDraftQuote('');
    setStatusMessage('Question skipped. It remains visible as unresolved.');
    skipButtonRef.current?.focus();
  };

  const gapMeta =
    linkedItem && linkedItem.category !== 'Confirmed'
      ? GAP_BADGE_MAP[linkedItem.category]
      : GAP_BADGE_MAP.Missing;
  const GapIcon = gapMeta.icon;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Clarification Studio
          </h1>
          <p className="text-sm text-ink-secondary">
            Answer focused follow-up questions one at a time. Paste exact client words to verify them as Confirmed evidence, or keep your input as a clearly labelled human note.
          </p>
        </div>

        {questions.length > 0 && hasUnanswered && !hasRegeneratedOnce && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onGenerate('regenerate_unanswered')}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-brand-200 bg-surface-page px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 transition-colors cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Regenerate unanswered</span>
          </button>
        )}
      </div>

      {/* Live region for screen readers announcing new question or save status */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {activeQuestion
          ? `Question ${safeIndex + 1} of ${questions.length}: ${activeQuestion.question}`
          : ''}
      </div>

      {/* Loading state */}
      {isLoading && (
        <section
          aria-live="polite"
          className="rounded-2xl border border-border-default bg-surface-page p-10 text-center space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
        >
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-700" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink-primary">
            Preparing focused clarification questions...
          </h2>
          <p className="text-sm text-ink-secondary">
            Linking each question strictly to an existing Missing, Unclear, Conflict, or Risk item.
          </p>
        </section>
      )}

      {/* Error state (keeps all saved answers) */}
      {!isLoading && error && (
        <section
          role="alert"
          className="rounded-2xl border border-status-danger-border bg-status-danger-soft p-5 sm:p-6 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-status-danger" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-status-danger">{error.title}</h2>
              <p className="text-sm text-ink-body">{error.message}</p>
              <p className="text-xs text-ink-secondary">
                All previously saved clarification answers have been kept safe.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              ref={retryButtonRef}
              type="button"
              onClick={() => onGenerate(questions.length > 0 ? 'regenerate_unanswered' : 'initial')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] bg-status-danger px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        </section>
      )}

      {/* Empty state when no usable gaps exist */}
      {!isLoading && eligibleGaps.length === 0 && (
        <EmptyState
          title="No clarification questions needed"
          description={CLARIFICATION_EMPTY_MESSAGE}
          actionLabel="Continue to Project Brief"
          onAction={onGoToBrief}
        />
      )}

      {/* Prompt to generate when gaps exist but no questions loaded yet and no error */}
      {!isLoading && !error && eligibleGaps.length > 0 && questions.length === 0 && (
        <section className="rounded-2xl border border-border-default bg-surface-subtle p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-lg font-semibold text-ink-primary">
              Ready to clarify {eligibleGaps.length} open {eligibleGaps.length === 1 ? 'gap' : 'gaps'}
            </h2>
            <p className="text-sm text-ink-secondary">
              Generate 3 to 7 focused, assumption-free website questions linked strictly to your analysis items.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGenerate('initial')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 active:bg-brand-900 transition-colors cursor-pointer"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Generate clarification questions</span>
          </button>
        </section>
      )}

      {/* Active question flow */}
      {!isLoading && activeQuestion && (
        <div className="space-y-5">
          {/* Progress header with text + bar */}
          <div className="rounded-2xl border border-border-default bg-surface-subtle px-5 py-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="font-semibold text-ink-primary tabular-nums">
                Question {safeIndex + 1} of {questions.length}
              </p>
              <p className="text-xs font-medium text-ink-secondary tabular-nums">
                {summary.verifiedQuotes} verified · {summary.humanNotes} human notes · {summary.skipped} skipped · {summary.unanswered} remaining
              </p>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
              role="progressbar"
              aria-valuenow={safeIndex + 1}
              aria-valuemin={1}
              aria-valuemax={questions.length}
              aria-label={`Question ${safeIndex + 1} of ${questions.length}`}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #1d4ed8 0%, #0f766e 100%)',
                }}
              />
            </div>

            {/* Quick question selector strip */}
            <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Jump to question">
              {questions.map((q, idx) => {
                const ans = answersByQuestionId[q.id];
                const isCurrent = idx === safeIndex;
                const labelSuffix =
                  ans?.source === 'verified_client_quote'
                    ? ' (verified quote)'
                    : ans?.source === 'skipped'
                      ? ' (skipped)'
                      : ans
                        ? ' (human note)'
                        : ' (unanswered)';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-current={isCurrent ? 'true' : undefined}
                    aria-label={`Go to question ${idx + 1}${labelSuffix}`}
                    className={`flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg px-2 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-brand-700 text-white'
                        : ans?.source === 'verified_client_quote'
                          ? 'bg-evidence-confirmed-soft text-evidence-confirmed border border-evidence-confirmed-border'
                          : ans?.source === 'skipped'
                            ? 'bg-surface-muted text-ink-muted border border-border-default'
                            : ans
                              ? 'bg-status-warning-soft text-status-warning border border-status-warning-border'
                              : 'bg-surface-page text-ink-secondary border border-border-default hover:bg-brand-50'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Single-question card */}
          <article className="rounded-2xl border border-border-default bg-surface-page p-5 sm:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.06)] space-y-5">
            {/* Linked gap header */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-semibold ${gapMeta.className}`}>
                <GapIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{gapMeta.label} gap</span>
              </span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="font-medium text-ink-primary">
                {linkedItem?.title ?? activeQuestion.linked_item_id}
              </span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="font-mono text-ink-muted">ID: {activeQuestion.linked_item_id}</span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="capitalize text-ink-secondary">Topic: {activeQuestion.suggested_topic}</span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="font-medium text-ink-secondary">{activeQuestion.priority} priority</span>
            </div>

            {/* Question prompt & rationale */}
            <div className="space-y-2">
              <h2 className="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
                {activeQuestion.question}
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                <span className="font-semibold text-ink-primary">Why this matters:</span>{' '}
                {activeQuestion.why_it_matters}
              </p>
            </div>

            {/* Existing answer status banner */}
            {activeAnswer && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-xl border px-4 py-3 text-sm space-y-1 ${
                  activeAnswer.verification_status === 'verified'
                    ? 'border-evidence-confirmed-border bg-evidence-confirmed-soft text-evidence-confirmed'
                    : activeAnswer.verification_status === 'rejected'
                      ? 'border-status-danger-border bg-status-danger-soft text-status-danger'
                      : activeAnswer.source === 'skipped'
                        ? 'border-border-default bg-surface-subtle text-ink-secondary'
                        : 'border-status-warning-border bg-status-warning-soft text-status-warning'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {activeAnswer.verification_status === 'verified' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : activeAnswer.verification_status === 'rejected' ? (
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : activeAnswer.source === 'skipped' ? (
                    <SkipForward className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {activeAnswer.verification_status === 'verified'
                      ? formatVerificationRangeLabel(activeAnswer)
                      : activeAnswer.verification_status === 'rejected'
                        ? 'Evidence rejected'
                        : activeAnswer.source === 'skipped'
                          ? 'Skipped — remains unresolved'
                          : 'Human note — not verified'}
                  </span>
                </div>
                {activeAnswer.verification_status === 'rejected' && activeAnswer.rejection_reason && (
                  <p className="text-xs leading-relaxed text-ink-body">
                    {activeAnswer.rejection_reason} The original gap remains unresolved.
                  </p>
                )}
                {activeAnswer.source === 'human_note' && activeAnswer.verification_status === 'no_quote' && (
                  <p className="text-xs text-ink-body">{HUMAN_NOTE_TRUST_LABEL}</p>
                )}
                {activeAnswer.verification_status === 'verified' && activeAnswer.clarified_item_id && (
                  <p className="text-xs text-ink-body">
                    Added as Confirmed evidence (<span className="font-mono">{activeAnswer.clarified_item_id}</span>) to support the Project Brief.
                    {linkedItem?.category === 'Conflict' && ' Original Conflict item remains preserved for human review.'}
                  </p>
                )}
              </div>
            )}

            {/* Answer textarea */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="clarify-answer-input"
                  className="block text-sm font-medium text-ink-primary"
                >
                  Your answer or note
                </label>
                <textarea
                  id="clarify-answer-input"
                  rows={4}
                  value={draftAnswer}
                  onChange={(e) => {
                    setDraftAnswer(e.target.value);
                    if (answerError) setAnswerError(null);
                  }}
                  placeholder="Write what you know or note what still needs to be confirmed with the client..."
                  className="mt-1.5 w-full rounded-[10px] border border-border-strong bg-surface-page px-3.5 py-2.5 text-sm leading-relaxed text-ink-primary placeholder:text-ink-disabled focus:border-brand-600 focus:ring-3 focus:ring-brand-100 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="clarify-quote-input"
                  className="block text-sm font-medium text-ink-primary"
                >
                  Paste the client&rsquo;s exact words, if available.
                </label>
                <p id="clarify-quote-hint" className="mt-0.5 text-xs text-ink-muted">
                  Optional. Exact wording is checked verbatim against the original client request before it can fill a Confirmed brief section.
                </p>
                <input
                  id="clarify-quote-input"
                  type="text"
                  value={draftQuote}
                  onChange={(e) => {
                    setDraftQuote(e.target.value);
                    if (answerError) setAnswerError(null);
                  }}
                  aria-describedby="clarify-quote-hint"
                  placeholder="Exact quote from the client's message (optional)"
                  className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-border-strong bg-surface-page px-3.5 py-2 text-sm text-ink-primary placeholder:text-ink-disabled focus:border-brand-600 focus:ring-3 focus:ring-brand-100 focus:outline-none"
                />
              </div>

              {answerError && (
                <p role="alert" className="text-xs font-medium text-status-danger">
                  {answerError}
                </p>
              )}

              {statusMessage && !activeAnswer && (
                <p role="status" aria-live="polite" className="text-xs font-medium text-teal-700">
                  {statusMessage}
                </p>
              )}
            </div>

            {/* Three required actions (never auto-advances) */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                ref={saveButtonRef}
                type="button"
                onClick={handleSave}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 active:bg-brand-900 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{activeAnswer ? 'Update answer' : 'Save answer'}</span>
              </button>

              <button
                ref={unknownButtonRef}
                type="button"
                onClick={handleUnknown}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-brand-200 bg-surface-page px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-brand-50 transition-colors cursor-pointer"
              >
                <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>I don&rsquo;t know</span>
              </button>

              <button
                ref={skipButtonRef}
                type="button"
                onClick={handleSkip}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] px-4 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted transition-colors cursor-pointer"
              >
                <SkipForward className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Skip question</span>
              </button>
            </div>

            {/* Previous / Next navigation */}
            <div className="flex items-center justify-between border-t border-border-default pt-4">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface-page px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-subtle disabled:bg-border-default disabled:text-ink-disabled disabled:border-border-default disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                disabled={safeIndex >= questions.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-brand-200 bg-surface-page px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 disabled:bg-border-default disabled:text-ink-disabled disabled:border-border-default disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Completion summary */}
          <section
            aria-labelledby="clarification-summary-heading"
            className="rounded-2xl border border-border-default bg-surface-subtle p-5 sm:p-6 space-y-3"
          >
            <h2 id="clarification-summary-heading" className="text-sm font-semibold text-ink-primary">
              Clarification summary
            </h2>
            <ul className="grid gap-3 sm:grid-cols-3 text-sm">
              <li className="rounded-xl border border-evidence-confirmed-border bg-evidence-confirmed-soft px-4 py-3 font-medium text-evidence-confirmed tabular-nums">
                {summary.verifiedQuotes} answered with verified client quotes
              </li>
              <li className="rounded-xl border border-status-warning-border bg-status-warning-soft px-4 py-3 font-medium text-status-warning tabular-nums">
                {summary.humanNotes} human notes added
              </li>
              <li className="rounded-xl border border-border-default bg-surface-page px-4 py-3 font-medium text-ink-secondary tabular-nums">
                {summary.skipped} questions skipped
              </li>
            </ul>
          </section>
        </div>
      )}

      {/* Bottom step footer */}
      <div className="flex flex-col-reverse gap-3 border-t border-border-default pt-6 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBackToAnalysis}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-border-strong bg-surface-page px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-subtle transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Analysis</span>
        </button>

        <button
          type="button"
          onClick={onGoToBrief}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
        >
          <span>Continue to Project Brief</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
