'use client';

import { useEffect, useRef, useState } from 'react';
import ObservedModeledBadge from './ObservedModeledBadge';
import { ErrorNote, Figure, Panel } from '@/components/ui/kit';
import {
  simulatePollutionReduction,
  type PollutionScenario,
  type PollutionSimResult,
} from '@/lib/apiClient';

interface PollutionSimulatorProps {
  cityName: string;
  lat?: number;
  lon?: number;
}

type ActionKey = 'traffic_restriction_pct' | 'industrial_control_pct' | 'green_buffer_pct' | 'vehicle_emission_standard_pct';

const ACTIONS: { key: ActionKey; label: string; hint: string; max: number }[] = [
  { key: 'traffic_restriction_pct', label: 'Restrict traffic', hint: 'Fewer vehicles on the busiest roads.', max: 50 },
  { key: 'industrial_control_pct', label: 'Control industry', hint: 'Cleaner or fewer industrial emissions.', max: 50 },
  { key: 'green_buffer_pct', label: 'Add green buffers', hint: 'Trees and planting along roads.', max: 50 },
  { key: 'vehicle_emission_standard_pct', label: 'Tighten vehicle standards', hint: 'Cleaner vehicles over time.', max: 50 },
];

const DEFAULTS: Record<ActionKey, number> = {
  traffic_restriction_pct: 20,
  industrial_control_pct: 15,
  green_buffer_pct: 10,
  vehicle_emission_standard_pct: 15,
};
const ZERO: Record<ActionKey, number> = { traffic_restriction_pct: 0, industrial_control_pct: 0, green_buffer_pct: 0, vehicle_emission_standard_pct: 0 };

/** Projects NO₂ change for chosen interventions. Modelled, not measured. */
export default function PollutionSimulator({ cityName, lat, lon }: PollutionSimulatorProps) {
  const [actions, setActions] = useState<Record<ActionKey, number>>(DEFAULTS);
  const [result, setResult] = useState<PollutionSimResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<'sliders' | 'scenarios' | 'cells'>('sliders');
  const [attempt, setAttempt] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let active = true;
    setIsCalculating(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      simulatePollutionReduction(cityName, actions, lat, lon)
        .then((res) => {
          if (!active) return;
          setResult(res);
          setFailed(false);
        })
        .catch((err) => {
          console.error('Pollution simulation error:', err);
          if (active) setFailed(true);
        })
        .finally(() => active && setIsCalculating(false));
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer.current);
    };
  }, [cityName, actions, lat, lon, attempt]);

  const agg = result?.city_aggregate;
  const applyScenario = (sc: PollutionScenario) => {
    setActions({
      traffic_restriction_pct: sc.actions.traffic_restriction_pct ?? 0,
      industrial_control_pct: sc.actions.industrial_control_pct ?? 0,
      green_buffer_pct: sc.actions.green_buffer_pct ?? 0,
      vehicle_emission_standard_pct: sc.actions.vehicle_emission_standard_pct ?? 0,
    });
    setTab('sliders');
  };

  return (
    <Panel
      title="Reduce pollution"
      note={`Projected NO₂ for ${cityName} if you apply these measures.`}
      aside={<ObservedModeledBadge source="modeled" />}
    >
      {failed ? (
        <ErrorNote message="Could not run the simulation." onRetry={() => setAttempt((n) => n + 1)} />
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-4 border-b border-border pb-5">
            <Figure label="Current average" value={agg ? agg.avg_baseline_no2.toFixed(1) : '…'} note="µg/m³" />
            <Figure label="Projected" value={agg ? agg.avg_projected_no2.toFixed(1) : '…'} note="µg/m³" />
            <Figure
              label="Change"
              value={agg ? `${agg.avg_delta_pct > 0 ? '+' : ''}${agg.avg_delta_pct.toFixed(1)}%` : '…'}
              note={isCalculating ? 'Updating' : 'Average across cells'}
            />
          </dl>

          <div className="mt-4 flex gap-1 border-b border-border" role="tablist">
            {(
              [
                ['sliders', 'Measures'],
                ['scenarios', 'Presets'],
                ['cells', 'By cell'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`-mb-px border-b-2 px-3 pb-2.5 text-[13px] font-semibold ${
                  tab === id ? 'border-primary text-gray-900 dark:text-white' : 'border-transparent hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'sliders' && (
            <div className="mt-5 space-y-5">
              {ACTIONS.map(({ key, label, hint, max }) => (
                <div key={key}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <label htmlFor={`pollution-${key}`} className="text-[13px] font-semibold text-gray-900 dark:text-white">
                      {label}
                    </label>
                    <span className="text-[13px] font-semibold tabular-nums text-gray-900 dark:text-white">{actions[key]}%</span>
                  </div>
                  <input
                    id={`pollution-${key}`}
                    type="range"
                    min={0}
                    max={max}
                    step={5}
                    value={actions[key]}
                    onChange={(e) => setActions((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                    className="range"
                  />
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
                </div>
              ))}
              <button onClick={() => setActions(ZERO)} className="btn btn-secondary">
                Reset measures
              </button>
            </div>
          )}

          {tab === 'scenarios' && (
            <ul className="mt-5 divide-y divide-border">
              {result?.scenario_comparison.map((sc) => (
                <li key={sc.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-white">{sc.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{sc.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums text-success">−{sc.est_no2_reduction_pct.toFixed(1)}%</span>
                    {sc.id !== 'custom' && (
                      <button onClick={() => applyScenario(sc)} className="btn btn-secondary h-8">
                        Use
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {tab === 'cells' && (
            <div className="mt-5">
              {isCalculating && !result ? (
                <p role="status" className="text-sm">Computing…</p>
              ) : (
                <>
                  <ul className="divide-y divide-border">
                    {result?.cell_results.slice(0, 10).map((c) => (
                      <li key={c.cell_id} className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
                        <span className="font-semibold text-gray-900 dark:text-white">{c.cell_id}</span>
                        <span className="tabular-nums">
                          {c.baseline_no2} → {c.projected_no2} µg/m³
                        </span>
                        <span className={`w-14 text-right font-semibold tabular-nums ${c.delta < 0 ? 'text-success' : 'text-error'}`}>
                          {c.delta > 0 ? '+' : ''}
                          {c.delta.toFixed(1)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {result && result.cell_results.length > 10 && (
                    <p className="mt-3 text-xs">Showing 10 of {result.cell_results.length} cells.</p>
                  )}
                </>
              )}
            </div>
          )}

          <p className="mt-5 border-t border-border pt-4 text-xs">
            {result?.scientific_disclaimer.model_notice ?? 'Modelled projection. Assumes uniform intervention across the city.'}
          </p>
        </>
      )}
    </Panel>
  );
}
