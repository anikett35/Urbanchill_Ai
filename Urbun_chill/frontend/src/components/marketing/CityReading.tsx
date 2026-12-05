'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchCityAnalysis } from '@/lib/apiClient';
import type { AnalyzeResult, CityResult } from '@/lib/globeConfig';
import { ErrorNote, RiskTag, ThermalScale } from '@/components/ui/kit';

const CITIES: CityResult[] = [
  { name: 'Pune', lat: 18.5204, lon: 73.8567, displayName: 'Pune, India' },
  { name: 'Mumbai', lat: 19.076, lon: 72.8777, displayName: 'Mumbai, India' },
  { name: 'Delhi', lat: 28.7041, lon: 77.1025, displayName: 'Delhi, India' },
  { name: 'Phoenix', lat: 33.4484, lon: -112.074, displayName: 'Phoenix, USA' },
];

/** A real reading from the analysis service, not a mock-up. */
export default function CityReading() {
  const [city, setCity] = useState(CITIES[0]);
  const [results, setResults] = useState<Record<string, AnalyzeResult>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const data = results[city.name];

  const load = useCallback((target: CityResult) => {
    setFailed(null);
    fetchCityAnalysis(target)
      .then((res) => setResults((all) => ({ ...all, [target.name]: res })))
      .catch(() => setFailed(target.name));
  }, []);

  useEffect(() => {
    if (!results[city.name]) load(city);
  }, [city, results, load]);

  return (
    <div className="panel p-5 shadow-xl sm:p-7">
      <div className="mb-6 flex flex-wrap gap-1" role="group" aria-label="City">
        {CITIES.map((c) => (
          <button
            key={c.name}
            onClick={() => setCity(c)}
            aria-pressed={c.name === city.name}
            className={`btn ${c.name === city.name ? 'btn-primary' : 'btn-ghost'}`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {data ? (
        <>
          <ThermalScale surface={data.lst} air={data.ambientTemp} />
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <RiskTag level={data.heatRisk} suffix=" heat risk" />
            <Link href="/globe" className="text-[13px] font-semibold text-primary underline underline-offset-4">
              See which neighbourhoods drive it
            </Link>
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Read just now. Air temperature is weather reanalysis; ground temperature is estimated from it and the built-up area.
          </p>
        </>
      ) : failed === city.name ? (
        <ErrorNote message={`Could not read ${city.name}. Check that the analysis service is running.`} onRetry={() => load(city)} />
      ) : (
        <div className="h-56 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-750" role="status" aria-label={`Reading ${city.name}`} />
      )}
    </div>
  );
}
