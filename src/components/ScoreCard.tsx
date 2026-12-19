import type { ReadinessSummary } from '../types/analysis';

interface ScoreCardProps {
  readiness: ReadinessSummary;
}

export function ScoreCard({ readiness }: ScoreCardProps) {
  const { score, counts, formula } = readiness;

  const scoreLabel =
    score >= 90
      ? 'Complete verified scope'
      : score >= 70
        ? 'Ready for quoting'
        : score >= 40
          ? 'Partial scope — clarify gaps'
          : 'Early draft — major details missing';

  const scoreColor =
    score >= 90
      ? 'text-evidence-confirmed'
      : score >= 70
        ? 'text-teal-700'
        : score >= 40
          ? 'text-status-warning'
          : 'text-status-danger';

  const barColor =
    score >= 90
      ? 'bg-evidence-confirmed'
      : score >= 70
        ? 'bg-teal-700'
        : score >= 40
          ? 'bg-status-warning'
          : 'bg-status-danger';

  return (
    <section
      aria-label="Quote Readiness summary"
      className="rounded-2xl border border-border-default bg-surface-page p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-sm font-semibold text-ink-primary">Quote Readiness Score</h2>
            <span className="text-xs text-ink-muted" aria-hidden="true">·</span>
            <span className={`text-xs font-medium ${scoreColor}`}>{scoreLabel}</span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className={`text-4xl font-bold tracking-tight tabular-nums ${scoreColor}`} style={{ fontFamily: 'var(--font-display)' }}>
              {score}
            </span>
            <span className="text-sm font-medium text-ink-muted tabular-nums">/ 100</span>
          </div>

          <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${Math.max(2, score)}%` }}
            />
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5 lg:shrink-0 border-t border-border-default pt-4 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
          <div>
            <dt className="text-xs text-ink-secondary">Confirmed</dt>
            <dd className="mt-1 text-2xl font-bold text-evidence-confirmed tabular-nums">{counts.Confirmed}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">Unclear</dt>
            <dd className="mt-1 text-2xl font-bold text-evidence-unclear tabular-nums">{counts.Unclear}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">Missing</dt>
            <dd className="mt-1 text-2xl font-bold text-evidence-missing tabular-nums">{counts.Missing}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">Conflict</dt>
            <dd className="mt-1 text-2xl font-bold text-evidence-conflict tabular-nums">{counts.Conflict}</dd>
          </div>
          <div className="col-span-2 sm:col-span-1 border-t border-border-default pt-2 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
            <dt className="text-xs text-ink-secondary">Risk (separate)</dt>
            <dd className="mt-1 text-2xl font-bold text-evidence-risk tabular-nums">{counts.Risk}</dd>
          </div>
        </dl>
      </div>

      <p className="mt-4 border-t border-slate-100 pt-3 overflow-x-auto whitespace-nowrap font-mono text-xs text-slate-600">
        {formula}
      </p>
    </section>
  );
}
