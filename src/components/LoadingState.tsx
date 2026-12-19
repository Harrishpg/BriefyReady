import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message: string;
}

export function LoadingState({ message }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center"
    >
      <Loader2 className="h-8 w-8 animate-spin text-blue-700" aria-hidden="true" />
      <h2 className="mt-4 text-base font-semibold text-slate-900">Analysing client request</h2>
      <p className="mt-1.5 max-w-md text-sm text-slate-600">{message}</p>
      <div className="mt-8 w-full max-w-lg space-y-3" aria-hidden="true">
        <div className="h-3.5 w-3/4 rounded bg-slate-100 mx-auto" />
        <div className="h-3.5 w-full rounded bg-slate-100" />
        <div className="h-3.5 w-5/6 rounded bg-slate-100 mx-auto" />
      </div>
    </div>
  );
}
