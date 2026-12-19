import type { ReactNode } from 'react';
import { HelpCircle, LogOut } from 'lucide-react';
import type { AppStep } from '../types/analysis';
import { Stepper } from './Stepper';

interface LayoutProps {
  activeStep: AppStep;
  hasAnalysis: boolean;
  modelName: string;
  userDisplayName: string | null;
  userEmail: string | null;
  onSelectStep: (step: AppStep) => void;
  onOpenHowItWorks: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function Layout({
  activeStep,
  hasAnalysis,
  modelName,
  userDisplayName,
  userEmail,
  onSelectStep,
  onOpenHowItWorks,
  onSignOut,
  children,
}: LayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      {/* Zone 1–3 Clean Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={() => onSelectStep('workspace')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-blue-700 transition-colors"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            BriefReady 4.1
          </button>

          <p className="hidden md:block text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
            AI proposes. Code verifies. Human decides.
          </p>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenHowItWorks}
              className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">How this works</span>
              <span className="sm:hidden">Guide</span>
            </button>

            <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
              {(userDisplayName || userEmail) && (
                <span
                  title={userEmail ?? userDisplayName ?? undefined}
                  className="hidden lg:inline max-w-[160px] truncate text-xs font-medium text-slate-600"
                >
                  {userDisplayName || userEmail}
                </span>
              )}
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </header>
      <div className="accent-rule" aria-hidden="true" />

      {/* Persistent 4-step progress indicator */}
      <Stepper
        activeStep={activeStep}
        hasAnalysis={hasAnalysis}
        onSelectStep={onSelectStep}
      />

      {/* Main Content */}
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>

      {/* Footer with exact model name and session-only notice */}
      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Session-only. No database. Human review required before scope is final.</p>
          <p className="font-mono text-slate-700">
            Model: <span className="font-medium text-slate-900">{modelName}</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
