import { useEffect, useRef } from 'react';
import { X, ShieldCheck, Cpu, UserCheck } from 'lucide-react';

interface TrustPanelProps {
  open: boolean;
  onClose: () => void;
}

export function TrustPanel({ open, onClose }: TrustPanelProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-this-works-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="how-this-works-title" className="text-lg font-semibold text-slate-900">
            How BriefReady works
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close How this works panel"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-6 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">
            Built for clarity and honesty: <strong className="font-semibold text-slate-900">AI proposes. Code verifies. Human decides.</strong>
          </p>

          <ol className="space-y-4">
            <li className="flex items-start gap-4">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Cpu className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. AI proposes structured requirements
                </h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  Gemini reads your pasted client message as untrusted data and proposes categories, exact verbatim quotes, plain-English interpretations, and questions.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-4">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  2. Deterministic code verifies every quote and score
                </h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  Plain TypeScript checks every quote against the normalised original text, calculates exact character ranges, downgrades unverified claims to Unclear, computes the Readiness score, and counts the 12 brief sections.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-4">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <UserCheck className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  3. You review, edit, and decide
                </h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  Edit any requirement card, brief section, or client question before sending. Missing details always stay marked &ldquo;To be confirmed&rdquo; so you never quote on assumptions.
                </p>
              </div>
            </li>
          </ol>

          <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
            Session-only processing: your client message stays in this browser session and is never stored in a database. Original Tamil or Tanglish quotes remain verbatim while interpretations are written in English.
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
