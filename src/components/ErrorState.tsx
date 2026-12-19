import { AlertCircle, RotateCcw } from 'lucide-react';
import type { AppError } from '../types/analysis';

interface ErrorStateProps {
  error: AppError;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function ErrorState({ error, onRetry, onDismiss }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50/70 p-5"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
        <div className="flex-1 space-y-2">
          <h3 className="text-sm font-semibold text-red-900">{error.title}</h3>
          <p className="text-sm text-red-800 leading-relaxed">{error.message}</p>
          <p className="text-xs text-red-700">Your original request text has been kept safely in the workspace.</p>
          {(error.retryable && onRetry) || onDismiss ? (
            <div className="flex flex-wrap gap-2 pt-2">
              {error.retryable && onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Retry
                </button>
              )}
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="min-h-[44px] rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-800 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
