import { useState } from 'react';
import {
  Play,
  Download,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import {
  PRESET_FIXTURES,
  evaluatePresetResult,
  type PresetEvaluationResult,
  type PresetFixture,
} from '../../lib/presets';
import { AnalysisApiError, runFullAnalysisPipeline } from '../../lib/gemini';
import { buildTestSuiteMarkdownReport, triggerFileDownload } from '../../lib/export-markdown';

interface TestSuiteViewProps {
  modelName: string;
  results: Record<string, PresetEvaluationResult>;
  onSaveResult: (presetId: string, result: PresetEvaluationResult) => void;
  onModelDetected: (model: string) => void;
  onLoadIntoWorkspace: (text: string) => void;
}

export function TestSuiteView({
  modelName,
  results,
  onSaveResult,
  onModelDetected,
  onLoadIntoWorkspace,
}: TestSuiteViewProps) {
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);

  const runSinglePreset = async (preset: PresetFixture) => {
    setRunningId(preset.id);
    try {
      const output = await runFullAnalysisPipeline(preset.text);
      onModelDetected(output.modelName);
      const evaluation = evaluatePresetResult(preset, {
        items: output.items,
        rejected: output.rejected,
        readiness: output.readiness,
        briefCounts: output.brief.counts,
        questions: output.questions,
        languageNote: output.languageNote,
        emptyNotice: output.emptyNotice,
      });

      onSaveResult(preset.id, {
        preset,
        items: output.items,
        rejected: output.rejected,
        readiness: output.readiness,
        briefCounts: output.brief.counts,
        questions: output.questions,
        languageNote: output.languageNote,
        emptyNotice: output.emptyNotice,
        passed: evaluation.passed,
        checks: evaluation.checks,
      });
    } catch (err) {
      const message =
        err instanceof AnalysisApiError
          ? err.appError.message
          : 'Could not complete preset run.';
      onSaveResult(preset.id, {
        preset,
        items: [],
        rejected: [],
        readiness: {
          score: 0,
          counts: { Confirmed: 0, Unclear: 0, Missing: 0, Conflict: 0, Risk: 0 },
          formula: 'Readiness = clamp(round(100 × (C + 0.5U) / max(1, C + U + M + 2K)), 0, 100)',
        },
        briefCounts: { total: 12, filled: 0, toBeConfirmed: 12 },
        questions: [],
        languageNote: null,
        emptyNotice: null,
        passed: false,
        checks: [],
        error: message,
      });
    } finally {
      setRunningId(null);
    }
  };

  const handleRunAll = async () => {
    setRunningAll(true);
    for (const preset of PRESET_FIXTURES) {
      await runSinglePreset(preset);
    }
    setRunningAll(false);
  };

  const completedResults = PRESET_FIXTURES.map((p) => results[p.id]).filter(
    (r): r is PresetEvaluationResult => Boolean(r)
  );

  const handleDownloadReport = () => {
    const md = buildTestSuiteMarkdownReport(completedResults, modelName);
    triggerFileDownload(md, `briefready-test-report-${new Date().toISOString().slice(0, 10)}.md`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Verification test suite
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Run all five reference client requests through the exact production pipeline and deterministic verifier.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadReport}
            disabled={completedResults.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download test report (Markdown)</span>
          </button>

          <button
            type="button"
            onClick={handleRunAll}
            disabled={runningAll || runningId !== null}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {runningAll ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Running presets...</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Run all 5 presets</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results summary table with exact required columns */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
              <th scope="col" className="px-4 py-3">Preset</th>
              <th scope="col" className="px-3 py-3 text-right">Confirmed</th>
              <th scope="col" className="px-3 py-3 text-right">Unclear</th>
              <th scope="col" className="px-3 py-3 text-right">Missing</th>
              <th scope="col" className="px-3 py-3 text-right">Conflict</th>
              <th scope="col" className="px-3 py-3 text-right">Evidence rejected</th>
              <th scope="col" className="px-3 py-3 text-right">Readiness score</th>
              <th scope="col" className="px-3 py-3 text-right">Sections filled</th>
              <th scope="col" className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {PRESET_FIXTURES.map((preset) => {
              const res = results[preset.id];
              const isRunning = runningId === preset.id;

              return (
                <tr key={preset.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3.5 font-medium text-slate-900">
                    <div>{preset.label}</div>
                    <div className="mt-1 flex items-center gap-3 text-xs font-normal text-slate-500">
                      <button
                        type="button"
                        onClick={() => runSinglePreset(preset)}
                        disabled={runningAll || runningId !== null}
                        className="text-blue-700 hover:underline cursor-pointer disabled:text-slate-400"
                      >
                        {isRunning ? 'Running...' : res ? 'Re-run' : 'Run'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadIntoWorkspace(preset.text)}
                        className="inline-flex items-center gap-0.5 text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                      >
                        <span>Load</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-800">
                    {res ? res.readiness.counts.Confirmed : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-800">
                    {res ? res.readiness.counts.Unclear : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-800">
                    {res ? res.readiness.counts.Missing : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-800">
                    {res ? res.readiness.counts.Conflict : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-800">
                    {res ? res.rejected.length : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-800">
                    {res ? `${res.readiness.score}/100` : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-800">
                    {res ? `${res.briefCounts.filled}/12` : '—'}
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    {isRunning ? (
                      <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Running
                      </span>
                    ) : !res ? (
                      <span className="text-slate-500">Not run</span>
                    ) : res.error ? (
                      <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Error
                      </span>
                    ) : res.passed ? (
                      <span className="inline-flex items-center gap-1 text-teal-800 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Pass
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Review
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Preset fixture details and outcome checks */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Preset details &amp; expected outcomes</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {PRESET_FIXTURES.map((preset) => {
            const res = results[preset.id];
            return (
              <article
                key={preset.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{preset.label}</h3>
                    <p className="text-xs text-slate-600">{preset.description}</p>
                  </div>
                  {res && !res.error && (
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        res.passed ? 'text-teal-800' : 'text-amber-800'
                      }`}
                    >
                      {res.passed ? 'Pass' : 'Review'}
                    </span>
                  )}
                </div>

                <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 leading-relaxed font-mono break-words">
                  &ldquo;{preset.text}&rdquo;
                </p>

                <p className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-700">Expected:</span> {preset.expectSummary}
                </p>

                {res?.error && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{res.error}</p>
                )}

                {res && res.checks.length > 0 && (
                  <ul className="space-y-1 border-t border-slate-100 pt-2.5 text-xs">
                    {res.checks.map((c) => (
                      <li key={c.label} className="flex items-baseline justify-between gap-2">
                        <span className={c.passed ? 'text-teal-800' : 'text-amber-800 font-medium'}>
                          {c.passed ? 'Pass:' : 'Check:'} {c.label}
                        </span>
                        <span className="font-mono text-slate-500 shrink-0">{c.detail}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {res?.languageNote && (
                  <p className="text-xs text-teal-800">
                    <span className="font-semibold">Language note:</span> {res.languageNote}
                  </p>
                )}

                {res?.emptyNotice && (
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Guidance message:</span> {res.emptyNotice}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
