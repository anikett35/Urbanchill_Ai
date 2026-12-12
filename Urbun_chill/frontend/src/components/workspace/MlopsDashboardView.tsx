'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { getMlopsStatus, triggerRetrain, type MlopsStatus } from '@/lib/apiClient';
import { ErrorNote, Figure, Loading, Meter, Page, Panel, RISK_COLOR } from '@/components/ui/kit';

const FEATURE_LABELS: Record<string, string> = {
  lst: 'Ground temperature',
  ndvi: 'Greenery index',
  building_density: 'Building density',
  road_density: 'Road density',
  population_density: 'Population density',
  green_cover: 'Green cover',
  dist_water_body: 'Distance to water',
};

const DRIFT: Record<string, { label: string; color: string }> = {
  STABLE: { label: 'Stable', color: RISK_COLOR.Good },
  MODERATE_WARNING: { label: 'Shifting', color: RISK_COLOR.Moderate },
  DRIFT_ALERT: { label: 'Drifted', color: RISK_COLOR.Critical },
  PROXY_SCALE: { label: 'Proxy scale', color: '#566d74' },
};

function DriftTag({ status }: { status: string }) {
  const drift = DRIFT[status] ?? { label: status.replace(/_/g, ' ').toLowerCase(), color: '#566d74' };
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold text-gray-900 dark:text-gray-100"
      style={{ backgroundColor: `${drift.color}26` }}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: drift.color }} />
      {drift.label}
    </span>
  );
}

export default function MlopsDashboardView() {
  const [status, setStatus] = useState<MlopsStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrain, setRetrain] = useState<'idle' | 'confirm' | 'running' | 'done'>('idle');

  const load = useCallback(() => {
    setError(null);
    return getMlopsStatus()
      .then(setStatus)
      .catch((err) => {
        console.error('Model status error:', err);
        setError('Could not load the model status.');
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRetrain = async () => {
    setRetrain('running');
    setError(null);
    try {
      await triggerRetrain();
      await load();
      setRetrain('done');
    } catch (err) {
      console.error('Retrain error:', err);
      setError('Retraining failed. The previous model is still reported below.');
      setRetrain('idle');
    }
  };

  const drift = status?.recent_drift_analysis;

  return (
    <Page
      title="Model health"
      description="How the heat risk model performs, and whether recent inputs still look like what it learned from."
      actions={
        retrain === 'confirm' ? (
          <>
            <span className="text-[13px] text-gray-700 dark:text-gray-200">This replaces the current model.</span>
            <button onClick={handleRetrain} className="btn btn-primary">Retrain now</button>
            <button onClick={() => setRetrain('idle')} className="btn btn-secondary">Cancel</button>
          </>
        ) : (
          <button onClick={() => setRetrain('confirm')} disabled={retrain === 'running' || !status} className="btn btn-secondary">
            {retrain === 'running' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {retrain === 'running' ? 'Retraining' : 'Retrain model'}
          </button>
        )
      }
    >
      {error && <ErrorNote message={error} onRetry={load} />}
      {retrain === 'done' && <p role="status" className="rounded-2xl bg-success-subtle p-4 text-gray-900 dark:text-white">Model retrained. The figures below are up to date.</p>}

      {!status ? (
        !error && <Loading label="Loading model status" />
      ) : (
        <>
          {status.scientific_notice && (
            <p className="rounded-2xl bg-warning-subtle p-4 text-gray-800 dark:text-gray-100">{status.scientific_notice}</p>
          )}

          <Panel
            title={status.model_version}
            note={`${status.algorithm}. Trained ${new Date(status.trained_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}${status.dataset_version ? ` on ${status.dataset_version}` : ''}.`}
            aside={<DriftTag status={status.drift_status} />}
          >
            <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              <Figure label="Accuracy on test data" value={`${(status.accuracy * 100).toFixed(1)}%`} />
              <Figure label="Macro F1" value={`${(status.f1_macro * 100).toFixed(1)}%`} />
              <Figure label="Cross-validated F1" value={<span className="text-lg">{status.cv_5fold_macro_f1 ?? 'n/a'}</span>} note="5 folds" />
              <Figure label="Analyses logged" value={status.total_inferences_logged} />
            </dl>
            {status.calibration_status && <p className="mt-4 border-t border-border pt-3 text-xs">{status.calibration_status}</p>}
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="What the model weighs">
              <div className="space-y-3.5">
                {Object.entries(status.feature_importances)
                  .sort(([, a], [, b]) => b - a)
                  .map(([feature, weight]) => (
                    <Meter key={feature} label={FEATURE_LABELS[feature] ?? feature} value={weight * 100} />
                  ))}
              </div>
            </Panel>

            {drift && (
              <Panel title="Input drift" note={`Last ${drift.sample_count} analyses against training data. ${drift.psi_interpretation}.`}>
                <ul className="divide-y divide-border">
                  {Object.entries(drift.feature_drifts).map(([feature, f]) => (
                    <li key={feature} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 dark:text-white">{FEATURE_LABELS[feature] ?? feature}</p>
                        <p className="text-xs">Training mean {f.baseline_mean.toLocaleString()}, recent {f.current_mean.toLocaleString()}</p>
                      </div>
                      <DriftTag status={f.status} />
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>

          {!!status.benchmark_comparison?.length && (
            <Panel title="Compared with other models">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-right text-[13px]">
                  <thead className="text-xs">
                    <tr className="border-b border-border">
                      <th className="pb-2 text-left font-semibold">Model</th>
                      <th className="pb-2 font-semibold">Accuracy</th>
                      <th className="pb-2 font-semibold">Macro F1</th>
                      <th className="pb-2 font-semibold">Cross-validated F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-gray-900 dark:text-white">
                    {status.benchmark_comparison.map((m) => (
                      <tr key={m.model_name}>
                        <th scope="row" className="py-2.5 text-left font-medium">{m.model_name}</th>
                        <td>{(m.accuracy * 100).toFixed(1)}%</td>
                        <td>{(m.macro_f1 * 100).toFixed(1)}%</td>
                        <td>{(m.cv_5fold_macro_f1_mean * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}
    </Page>
  );
}
