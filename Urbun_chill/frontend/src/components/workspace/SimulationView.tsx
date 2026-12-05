'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Droplets, Layers, Loader2, Pin, RotateCcw, Sun, TreePine } from 'lucide-react';
import { simulateCooling, type SimulationResult } from '@/lib/apiClient';
import { ErrorNote, Loading, Page, Panel, RiskTag } from '@/components/ui/kit';

interface SimulationViewProps {
  cityName: string;
  onApplySimulation?: (result: SimulationResult) => void;
}

type Plan = { trees: number; roofs: number; parks: number; water: number };

const DEFAULT_PLAN: Plan = { trees: 15, roofs: 30, parks: 2, water: 5 };

const PRESETS: { name: string; plan: Plan }[] = [
  { name: 'Tree planting', plan: { trees: 35, roofs: 15, parks: 5, water: 5 } },
  { name: 'Cool roofs', plan: { trees: 10, roofs: 65, parks: 2, water: 0 } },
  { name: 'Parks and water', plan: { trees: 25, roofs: 40, parks: 6, water: 15 } },
  { name: 'Everything at once', plan: { trees: 50, roofs: 80, parks: 10, water: 25 } },
];

const CONTROLS: { key: keyof Plan; label: string; help: string; max: number; unit: (v: number) => string; icon: typeof Sun }[] = [
  { key: 'trees', label: 'Tree canopy', help: 'Extra shade along streets and open land.', max: 50, unit: (v) => `+${v}%`, icon: TreePine },
  { key: 'roofs', label: 'Reflective roofs', help: 'Share of roofs given a light, reflective coating.', max: 100, unit: (v) => `${v}%`, icon: Sun },
  { key: 'parks', label: 'New neighbourhood parks', help: 'Green space that breaks up built blocks.', max: 12, unit: (v) => `${v}`, icon: Layers },
  { key: 'water', label: 'Water bodies', help: 'Expanded ponds and water edges.', max: 25, unit: (v) => `+${v}%`, icon: Droplets },
];

export default function SimulationView({ cityName, onApplySimulation }: SimulationViewProps) {
  const [plan, setPlan] = useState<Plan>(DEFAULT_PLAN);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  /** Takes the plan as an argument so a preset never runs with the previous slider values. */
  const run = useCallback(
    async (next: Plan) => {
      const id = ++latestRequest.current;
      setIsRunning(true);
      setError(null);
      try {
        const res = await simulateCooling({
          city: cityName,
          interventions: {
            tree_canopy_cover_percent: next.trees,
            cool_roof_adoption_percent: next.roofs,
            urban_parks_count: next.parks,
            water_bodies_expansion_percent: next.water,
          },
        });
        if (id === latestRequest.current) setResult(res);
      } catch (err) {
        console.error('Simulation error:', err);
        if (id === latestRequest.current) setError('The simulation did not run. Check that the analysis service is running.');
      } finally {
        if (id === latestRequest.current) setIsRunning(false);
      }
    },
    [cityName]
  );

  useEffect(() => {
    run(DEFAULT_PLAN);
  }, [run]);

  const choose = (next: Plan) => {
    setPlan(next);
    run(next);
  };

  const outcome = result?.before_vs_after;
  const breakdown = result?.cooling_breakdown;
  const parts = breakdown
    ? [
        ['Tree canopy', breakdown.from_tree_canopy_deg_c],
        ['Reflective roofs', breakdown.from_cool_roofs_deg_c],
        ['Parks', breakdown.from_parks_deg_c],
        ['Water bodies', breakdown.from_water_deg_c],
      ] as const
    : [];
  const largest = Math.max(0.01, ...parts.map(([, v]) => v));

  return (
    <Page
      title="Cooling simulator"
      description={`Set targets for ${cityName} and see the modelled change in ground temperature.`}
      actions={
        <>
          <button onClick={() => choose(DEFAULT_PLAN)} className="btn btn-secondary">
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
          {result && onApplySimulation && (
            <button onClick={() => onApplySimulation(result)} disabled={isRunning} className="btn btn-primary">
              <Pin className="h-4 w-4" />
              Pin to map
            </button>
          )}
        </>
      }
    >
      {error && <ErrorNote message={error} onRetry={() => run(plan)} />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel title="Your plan">
          <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Starting points">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                onClick={() => choose(p.plan)}
                aria-pressed={JSON.stringify(p.plan) === JSON.stringify(plan)}
                className={`btn h-8 ${JSON.stringify(p.plan) === JSON.stringify(plan) ? 'btn-primary' : 'btn-secondary'}`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="space-y-6">
            {CONTROLS.map(({ key, label, help, max, unit, icon: Icon }) => (
              <div key={key}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor={`plan-${key}`} className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
                    <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                    {label}
                  </label>
                  <output className="display text-lg text-gray-900 dark:text-white">{unit(plan[key])}</output>
                </div>
                <input
                  id={`plan-${key}`}
                  type="range"
                  min={0}
                  max={max}
                  value={plan[key]}
                  onChange={(e) => setPlan({ ...plan, [key]: Number(e.target.value) })}
                  onPointerUp={(e) => run({ ...plan, [key]: Number(e.currentTarget.value) })}
                  onKeyUp={(e) => run({ ...plan, [key]: Number(e.currentTarget.value) })}
                  className="range"
                />
                <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{help}</p>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-5">
          {!result && isRunning && <Loading label={`Modelling ${cityName}`} />}

          {result && outcome && breakdown && (
            <div className={`space-y-5 transition-opacity ${isRunning ? 'opacity-50' : ''}`} aria-busy={isRunning}>
              <Panel
                title="Modelled outcome"
                aside={isRunning && <Loader2 className="h-4 w-4 animate-spin text-primary" aria-label="Updating" />}
              >
                <p className="display text-5xl text-gray-900 dark:text-white">{breakdown.total_lst_reduction_deg_c}°C cooler</p>
                <p className="mt-2 text-gray-600 dark:text-gray-300">
                  Ground temperature goes from {outcome.lst.before}°C to {outcome.lst.after}°C.
                </p>
                <dl className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs">Greenery index</dt>
                    <dd className="mt-1 font-semibold text-gray-900 dark:text-white">{outcome.ndvi.before} to {outcome.ndvi.after}</dd>
                  </div>
                  <div>
                    <dt className="text-xs">Green cover</dt>
                    <dd className="mt-1 font-semibold text-gray-900 dark:text-white">{outcome.green_cover_percent.before}% to {outcome.green_cover_percent.after}%</dd>
                  </div>
                  <div>
                    <dt className="text-xs">Heat risk, before and after</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      <RiskTag level={outcome.heat_risk.before} suffix="" />
                      <RiskTag level={outcome.heat_risk.after} suffix="" />
                    </dd>
                  </div>
                </dl>
              </Panel>

              <Panel title="Where the cooling comes from">
                <ul className="space-y-3">
                  {parts.map(([label, value]) => (
                    <li key={label} className="grid grid-cols-[8.5rem_1fr_4rem] items-center gap-3 text-[13px]">
                      <span className="text-gray-700 dark:text-gray-200">{label}</span>
                      <span className="h-2 rounded-full bg-gray-100 dark:bg-gray-750">
                        <span className="block h-full rounded-full bg-heat-low" style={{ width: `${(value / largest) * 100}%` }} />
                      </span>
                      <span className="text-right font-semibold text-gray-900 dark:text-white">{value.toFixed(2)}°C</span>
                    </li>
                  ))}
                </ul>
              </Panel>

              {!!result.scenarios?.length && (
                <Panel title="Against standard scenarios">
                  <ul className="divide-y divide-border">
                    {result.scenarios.map((sc) => (
                      <li key={sc.id} className="flex items-center justify-between gap-4 py-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 dark:text-white">{sc.name}</p>
                          <p className="text-xs">{sc.description}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="display text-base text-gray-900 dark:text-white">{sc.total_reduction_c}°C cooler</p>
                          <RiskTag level={sc.heat_risk_after} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}

              {result.scientific_disclaimer && (
                <p className="max-w-[75ch] text-xs text-gray-500 dark:text-gray-400">
                  {result.scientific_disclaimer.model_notice} {result.scientific_disclaimer.limitations}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
