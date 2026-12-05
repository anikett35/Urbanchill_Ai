'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { compareTwoCities, type ComparisonResult } from '@/lib/apiClient';
import { ErrorNote, Loading, Page, Panel, RiskTag } from '@/components/ui/kit';

interface CityComparisonViewProps {
  currentCityName: string;
}

const COMPARISON_CITIES = ['Pune', 'Mumbai', 'Hyderabad', 'Delhi', 'Bangalore', 'Phoenix', 'Dubai', 'Singapore'];

type City = ComparisonResult['city_a'];

/** `better` says which direction is the favourable one; undefined means neither is. */
const ROWS: { label: string; get: (c: City) => number | undefined; unit: string; digits: number; better?: 'lower' | 'higher' }[] = [
  { label: 'Ground temperature', get: (c) => c.avg_lst, unit: '°C', digits: 1, better: 'lower' },
  { label: 'Air temperature', get: (c) => c.ambient_temp, unit: '°C', digits: 1, better: 'lower' },
  { label: 'Heat hazard (0 to 1)', get: (c) => c.heat_hazard_index, unit: '', digits: 2, better: 'lower' },
  { label: 'Population exposure (0 to 1)', get: (c) => c.vulnerability_index, unit: '', digits: 2, better: 'lower' },
  { label: 'Greenery index', get: (c) => c.ndvi, unit: '', digits: 2, better: 'higher' },
  { label: 'Green cover', get: (c) => c.green_cover_percent, unit: '%', digits: 0, better: 'higher' },
  { label: 'Built-up area', get: (c) => c.building_density_percent, unit: '%', digits: 0, better: 'lower' },
  { label: 'Estimated people per km²', get: (c) => c.population_density, unit: '', digits: 0 },
];

export default function CityComparisonView({ currentCityName }: CityComparisonViewProps) {
  const options = COMPARISON_CITIES.includes(currentCityName) ? COMPARISON_CITIES : [currentCityName, ...COMPARISON_CITIES];
  const [cityA, setCityA] = useState(currentCityName);
  const [cityB, setCityB] = useState(currentCityName.toLowerCase() === 'pune' ? 'Mumbai' : 'Pune');
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const load = useCallback(() => {
    const id = ++latestRequest.current;
    setError(null);
    setComparison(null);
    compareTwoCities(cityA, cityB)
      .then((res) => id === latestRequest.current && setComparison(res))
      .catch((err) => {
        console.error('Comparison error:', err);
        if (id === latestRequest.current) setError(`Could not compare ${cityA} and ${cityB}.`);
      });
  }, [cityA, cityB]);

  useEffect(load, [load]);

  const format = (value: number | undefined, digits: number, unit: string) =>
    value === undefined ? 'n/a' : `${value.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })}${unit}`;

  const picker = (label: string, value: string, onChange: (v: string) => void) => (
    <label className="min-w-0 flex-1">
      <span className="mb-1 block text-xs">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="field">
        {options.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
    </label>
  );

  return (
    <Page title="Compare cities" description="Two places side by side. The better value in each row is marked.">
      <div className="flex items-end gap-3">
        {picker('First city', cityA, setCityA)}
        <button
          onClick={() => {
            setCityA(cityB);
            setCityB(cityA);
          }}
          className="btn btn-secondary btn-icon h-10 w-10"
          aria-label="Swap cities"
          title="Swap cities"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>
        {picker('Second city', cityB, setCityB)}
      </div>

      {error ? (
        <ErrorNote message={error} onRetry={load} />
      ) : !comparison ? (
        <Loading label={`Comparing ${cityA} and ${cityB}`} />
      ) : (
        <>
          {comparison.diurnal_confounding_warning && (
            <p className="rounded-2xl bg-warning-subtle p-4 text-gray-800 dark:text-gray-100">{comparison.diurnal_confounding_warning}</p>
          )}

          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[520px] text-[13px]">
              <thead>
                <tr className="border-b border-border align-top">
                  <th className="px-5 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400">Measure</th>
                  {[comparison.city_a, comparison.city_b].map((c, i) => (
                    <th key={i} className="px-5 py-4 text-right">
                      <span className="display block text-xl text-gray-900 dark:text-white">{c.name}</span>
                      <span className="mt-1.5 inline-block"><RiskTag level={c.heat_risk} /></span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ROWS.map((row) => {
                  const a = row.get(comparison.city_a);
                  const b = row.get(comparison.city_b);
                  const winner =
                    row.better && a !== undefined && b !== undefined && a !== b ? ((row.better === 'lower' ? a < b : a > b) ? 'a' : 'b') : null;
                  const cell = (value: number | undefined, isWinner: boolean) => (
                    <td className="px-5 py-3 text-right">
                      <span className={`inline-block rounded-md px-2 py-1 ${isWinner ? 'bg-success-subtle font-bold text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-200'}`}>
                        {format(value, row.digits, row.unit)}
                        {isWinner && <span className="sr-only"> (better)</span>}
                      </span>
                    </td>
                  );
                  return (
                    <tr key={row.label}>
                      <th scope="row" className="px-5 py-3 text-left font-medium text-gray-700 dark:text-gray-200">{row.label}</th>
                      {cell(a, winner === 'a')}
                      {cell(b, winner === 'b')}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Panel title="Summary" note={comparison.data_provenance_note}>
            <p className="max-w-[75ch] text-gray-700 dark:text-gray-200">{comparison.comparative_summary}</p>
          </Panel>
        </>
      )}
    </Page>
  );
}
