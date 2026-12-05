'use client';

import { useState, useEffect } from 'react';
import ObservedModeledBadge from './ObservedModeledBadge';
import { ErrorNote, Meter, Panel } from '@/components/ui/kit';
import { fetchSourceAttribution, type SourceAttributionResult } from '@/lib/apiClient';

interface SourceAttributionPanelProps {
  cityName: string;
  selectedCellId: string | null;
  lat?: number;
  lon?: number;
}

const SOURCES = [
  { key: 'traffic_pct', label: 'Traffic and transport' },
  { key: 'industrial_pct', label: 'Industry and commerce' },
  { key: 'weather_pct', label: 'Weather and dispersion' },
  { key: 'residential_pct', label: 'Homes' },
] as const;

/** Estimated share of NO₂ by source for the selected grid cell. */
export default function SourceAttributionPanel({ cityName, selectedCellId, lat, lon }: SourceAttributionPanelProps) {
  const [data, setData] = useState<SourceAttributionResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!selectedCellId) return;
    let active = true;
    setData(null);
    setFailed(false);
    fetchSourceAttribution(cityName, selectedCellId, lat, lon)
      .then((res) => active && setData(res))
      .catch((err) => {
        console.error('Attribution error:', err);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [cityName, selectedCellId, lat, lon, attempt]);

  return (
    <Panel title="Likely sources" note="Share of NO₂ for the selected cell." aside={<ObservedModeledBadge source="modeled" />}>
      {failed ? (
        <ErrorNote message="Could not estimate sources." onRetry={() => setAttempt((n) => n + 1)} />
      ) : !data ? (
        <div className="h-40 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-750" role="status" aria-label="Estimating sources" />
      ) : (
        <>
          <div className="space-y-4">
            {SOURCES.map(({ key, label }) => (
              <Meter key={key} label={label} value={data[key]} />
            ))}
          </div>
          <details className="mt-4 border-t border-border pt-3">
            <summary className="text-[13px] font-semibold text-gray-900 dark:text-white">How this is estimated</summary>
            <p className="mt-2 text-xs">{data.attribution_method}</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
              {data.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </details>
        </>
      )}
    </Panel>
  );
}
