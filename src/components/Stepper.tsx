import { Check, FlaskConical } from 'lucide-react';
import type { AppStep } from '../types/analysis';

interface StepperProps {
  activeStep: AppStep;
  hasAnalysis: boolean;
  onSelectStep: (step: AppStep) => void;
}

const STEPS: Array<{ id: Exclude<AppStep, 'test-suite'>; number: number; label: string; shortLabel: string }> = [
  { id: 'workspace', number: 1, label: 'Workspace', shortLabel: 'Request' },
  { id: 'analysis', number: 2, label: 'Analysis', shortLabel: 'Analysis' },
  { id: 'clarification', number: 3, label: 'Clarification', shortLabel: 'Clarify' },
  { id: 'brief', number: 4, label: 'Project Brief', shortLabel: 'Brief' },
  { id: 'questions', number: 5, label: 'Questions', shortLabel: 'Questions' },
];

export function Stepper({ activeStep, hasAnalysis, onSelectStep }: StepperProps) {
  const activeIndex = STEPS.findIndex((s) => s.id === activeStep);

  return (
    <div className="border-b border-border-default bg-surface-subtle">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <nav aria-label="Workflow steps" className="flex items-center gap-1 overflow-x-auto py-2">
          {STEPS.map((step, idx) => {
            const isActive = activeStep === step.id;
            const isComplete = hasAnalysis && activeIndex > idx;
            const isDisabled = step.id !== 'workspace' && !hasAnalysis;

            return (
              <div key={step.id} className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  disabled={isDisabled}
                  aria-current={isActive ? 'step' : undefined}
                  className={`flex min-h-[44px] items-center gap-2 rounded-[10px] px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-surface-page text-brand-700 border border-brand-200 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                      : isDisabled
                        ? 'text-ink-disabled cursor-not-allowed'
                        : 'text-ink-secondary hover:bg-surface-page hover:text-ink-primary cursor-pointer'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      isActive
                        ? 'bg-brand-700 text-white'
                        : isComplete
                          ? 'bg-teal-100 text-teal-700'
                          : isDisabled
                            ? 'bg-surface-muted text-ink-disabled'
                            : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {isComplete ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step.number}
                  </span>
                  <span className="hidden sm:inline">{step.label}</span>
                  <span className="sm:hidden">{step.shortLabel}</span>
                </button>
                {idx < STEPS.length - 1 && (
                  <span aria-hidden="true" className="mx-1 h-px w-3 bg-border-strong sm:w-4 shrink-0" />
                )}
              </div>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => onSelectStep('test-suite')}
          aria-current={activeStep === 'test-suite' ? 'page' : undefined}
          className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeStep === 'test-suite'
              ? 'bg-teal-50 text-teal-800 border border-teal-200'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
          }`}
        >
          <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Test Suite</span>
        </button>
      </div>
    </div>
  );
}
