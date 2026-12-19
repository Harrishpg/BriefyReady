import { useState } from 'react';
import { ArrowRight, Sparkles, Trash2, ShieldCheck } from 'lucide-react';
import type { AppError } from '../../types/analysis';
import {
  EXAMPLE_BAKERY_REQUEST,
  MAX_REQUEST_CHARS,
  validateRequestInput,
} from '../../lib/validation';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState } from '../../components/ErrorState';

interface WorkspaceViewProps {
  requestText: string;
  error: AppError | null;
  hasExistingAnalysis: boolean;
  onChangeText: (text: string) => void;
  onAnalyse: (text: string) => void;
  onClearAll: () => void;
  onDismissError: () => void;
  onOpenHowItWorks: () => void;
  onGoToAnalysis: () => void;
}

export function WorkspaceView({
  requestText,
  error,
  hasExistingAnalysis,
  onChangeText,
  onAnalyse,
  onClearAll,
  onDismissError,
  onOpenHowItWorks,
  onGoToAnalysis,
}: WorkspaceViewProps) {
  const [inlineValidation, setInlineValidation] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const charCount = requestText.length;
  const isOverLimit = charCount > MAX_REQUEST_CHARS;
  const overage = Math.max(0, charCount - MAX_REQUEST_CHARS);

  const handleTextChange = (value: string) => {
    onChangeText(value);
    if (inlineValidation && value.trim().length > 0 && value.length <= MAX_REQUEST_CHARS) {
      setInlineValidation(null);
    }
    if (error) {
      onDismissError();
    }
  };

  const handleExample = () => {
    onChangeText(EXAMPLE_BAKERY_REQUEST);
    setInlineValidation(null);
    onDismissError();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateRequestInput(requestText);
    if (!check.valid) {
      setInlineValidation(check.message ?? 'Please paste a client request first.');
      return;
    }
    setInlineValidation(null);
    onAnalyse(requestText);
  };

  const handleClearClick = () => {
    if (requestText.length === 0 && !hasExistingAnalysis) {
      setInlineValidation(null);
      return;
    }
    setConfirmClearOpen(true);
  };

  const activeErrorMessage =
    isOverLimit
      ? `${overage.toLocaleString()} ${overage === 1 ? 'character' : 'characters'} over the ${MAX_REQUEST_CHARS.toLocaleString()}-character limit. Please shorten your text to analyse.`
      : inlineValidation;

  return (
    <div className="space-y-8">
      {/* Focused editorial header */}
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-semibold text-teal-700">Clear Scope. Confident Start.</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Turn a messy client message into a verified project brief
        </h1>
        <p className="text-base leading-relaxed text-slate-600">
          Paste any short, informal, or mixed Tamil–English request below. BriefReady verifies every quote against your exact text before it fills a brief section — keeping assumptions out of your quotes.
        </p>
      </section>

      {error && (
        <ErrorState
          error={error}
          onRetry={() => onAnalyse(requestText)}
          onDismiss={onDismissError}
        />
      )}

      {/* Main input workspace */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        noValidate
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="client-request-input"
            className="text-sm font-semibold text-slate-900"
          >
            Client project request
          </label>

          <button
            type="button"
            onClick={handleExample}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>Example Request</span>
          </button>
        </div>

        <div>
          <textarea
            id="client-request-input"
            name="clientRequest"
            rows={9}
            value={requestText}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Paste an email, WhatsApp message, or informal note from your client in English, Tamil, or mixed Tamil–English..."
            aria-invalid={Boolean(activeErrorMessage)}
            aria-describedby={activeErrorMessage ? 'request-validation-msg request-privacy-msg' : 'request-privacy-msg'}
            className={`w-full rounded-lg border bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors ${
              activeErrorMessage
                ? 'border-red-500 focus:border-red-600'
                : 'border-slate-300 focus:border-blue-700'
            }`}
          />

          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p id="request-privacy-msg" className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Your text is processed in this session only and is not stored.</span>
            </p>
            <p
              className={`font-mono text-xs tabular-nums ${
                isOverLimit ? 'font-semibold text-red-700' : 'text-slate-600'
              }`}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()}
            </p>
          </div>

          {activeErrorMessage && (
            <p
              id="request-validation-msg"
              role="alert"
              className="mt-2 text-sm font-medium text-red-700"
            >
              {activeErrorMessage}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleClearClick}
              disabled={requestText.length === 0 && !hasExistingAnalysis}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium transition-colors ${
                requestText.length === 0 && !hasExistingAnalysis
                  ? 'text-slate-400 cursor-not-allowed'
                  : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer'
              }`}
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Clear / Reset</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasExistingAnalysis && (
              <button
                type="button"
                onClick={onGoToAnalysis}
                className="min-h-[44px] rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
              >
                View current analysis
              </button>
            )}
            <button
              type="submit"
              disabled={isOverLimit}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-white transition-colors ${
                isOverLimit
                  ? 'bg-slate-300 cursor-not-allowed'
                  : 'bg-blue-700 hover:bg-blue-800 cursor-pointer'
              }`}
            >
              <span>Analyse Request</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>

      {/* Plain 3-step explanation strip */}
      <section aria-label="Trust contract summary" className="grid gap-6 border-t border-slate-200 pt-8 sm:grid-cols-3">
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-slate-900">1. Evidence-linked analysis</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Every Confirmed requirement must match an exact substring from the original message after normalisation.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-slate-900">2. Honest 12-section brief</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Sections fill strictly from verified quotes. Missing timelines, budgets, or scope remain &ldquo;To be confirmed&rdquo;.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-slate-900">3. Prioritised client questions</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Turn Unclear, Missing, and Conflict items into polite, jargon-free questions ready to copy as an email.
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear workspace?"
        description="This will remove the pasted client request and any generated analysis, brief, and questions from this session."
        confirmLabel="Clear workspace"
        destructive
        onConfirm={() => {
          setConfirmClearOpen(false);
          setInlineValidation(null);
          onClearAll();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
