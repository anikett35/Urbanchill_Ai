'use client';

import { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';

import ObservedModeledBadge from './ObservedModeledBadge';
import SourceAttributionPanel from './SourceAttributionPanel';
import HistoricalValidationChart from './HistoricalValidationChart';
import PollutionSimulator from './PollutionSimulator';
import { ErrorNote, Figure, Loading, Page, Panel, RISK_COLOR, RiskTag } from '@/components/ui/kit';
import { fetchAirQuality, fetchAirQualityHotspots, type AirQualityResult, type HotspotResult } from '@/lib/apiClient';

interface AirQualityDashboardProps {
  cityName: string;
  lat?: number;
  lon?: number;
}

const PANELS = [
  { id: 'grid', label: 'Grid and sources' },
  { id: 'validation', label: 'Past periods' },
  { id: 'simulation', label: 'Reduce pollution' },
] as const;

type PanelId = (typeof PANELS)[number]['id'];

export default function AirQualityDashboard({ cityName, lat, lon }: AirQualityDashboardProps) {
  const [aqData, setAqData] = useState<AirQualityResult | null>(null);
  const [hotspots, setHotspots] = useState<HotspotResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<PanelId>('grid');
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [aq, hs] = await Promise.all([fetchAirQuality(cityName, lat, lon), fetchAirQualityHotspots(cityName, lat, lon, 40)]);
      setAqData(aq);
      setHotspots(hs);
      // Start on the most polluted cell, the one a planner will care about first.
      const worst = [...aq.grid].sort((a, b) => b.no2_value - a.no2_value)[0];
      if (worst) setSelectedCellId(worst.cell_id);
    } catch (e) {
      console.error('Air quality error:', e);
      setError(`Could not load air quality for ${cityName}.`);
    } finally {
      setIsLoading(false);
    }
  }, [cityName, lat, lon]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Lay cells out as they sit on the ground: north at the top, west on the left.
  const cells = aqData ? [...aqData.grid].sort((a, b) => b.lat - a.lat || a.lon - b.lon) : [];
  const columns = aqData ? new Set(aqData.grid.map((c) => c.lon)).size : 5;
  const selected = aqData?.grid.find((c) => c.cell_id === selectedCellId);

  return (
    <Page
      title="Air quality"
      description={`Nitrogen dioxide (NO₂) across ${cityName}, its likely sources, and what would lower it.`}
      actions={
        <button onClick={loadData} disabled={isLoading} className="btn btn-secondary">
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      }
    >
      {error && <ErrorNote message={error} onRetry={loadData} />}

      {!aqData ? (
        !error && <Loading label={`Reading air quality for ${cityName}`} />
      ) : (
        <>
          <Panel title={`Readings for ${aqData.date}`} note={aqData.data_source} aside={<RiskTag level={aqData.city_risk_level} suffix=" (NO₂)" />}>
            <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
              <Figure label="City average NO₂" value={aqData.avg_no2.toFixed(1)} note="µg/m³" />
              <Figure label="Cells above 40 µg/m³" value={hotspots ? hotspots.hotspot_count : 'n/a'} note={hotspots ? `of ${hotspots.total_cells_analyzed} cells` : undefined} />
              <Figure label="Highest cell" value={Math.max(...aqData.grid.map((c) => c.no2_value)).toFixed(1)} note="µg/m³" />
            </dl>
          </Panel>

          <div className="flex flex-wrap gap-1 border-b border-border" role="tablist">
            {PANELS.map(({ id, label }) => (
              <button
                key={id}
                role="tab"
                aria-selected={activePanel === id}
                onClick={() => setActivePanel(id)}
                className={`-mb-px whitespace-nowrap border-b-2 px-3 pb-2.5 text-[13px] font-semibold ${
                  activePanel === id ? 'border-primary text-gray-900 dark:text-white' : 'border-transparent hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activePanel === 'grid' && (
            <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
              <Panel
                title="NO₂ grid"
                note="North is up. Choose a cell to see its sources."
                aside={
                  <span className="flex gap-1.5">
                    <ObservedModeledBadge source="observed" />
                    <ObservedModeledBadge source="modeled" />
                  </span>
                }
              >
                <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                  {cells.map((cell) => {
                    const level = aqData.risk_classification[cell.cell_id]?.level ?? 'Moderate';
                    const isSelected = cell.cell_id === selectedCellId;
                    return (
                      <button
                        key={cell.cell_id}
                        onClick={() => setSelectedCellId(cell.cell_id)}
                        aria-pressed={isSelected}
                        aria-label={`Cell ${cell.cell_id}: ${cell.no2_value} micrograms per cubic metre, ${level}`}
                        title={`${level}, ${cell.lat.toFixed(3)}, ${cell.lon.toFixed(3)}`}
                        className={`display aspect-square rounded-md text-sm text-gray-900 dark:text-white ${
                          isSelected ? 'ring-2 ring-gray-900 dark:ring-white' : ''
                        }`}
                        style={{ backgroundColor: `${RISK_COLOR[level]}40` }}
                      >
                        {cell.no2_value}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs">
                  Values are NO₂ in µg/m³. Colour shows the modelled risk level.
                  {selected && ` Selected: ${selected.no2_value} µg/m³, ${aqData.risk_classification[selected.cell_id]?.level ?? 'unclassified'}.`}
                </p>
              </Panel>

              <SourceAttributionPanel cityName={cityName} selectedCellId={selectedCellId} lat={lat} lon={lon} />
            </div>
          )}

          {activePanel === 'validation' && (
            <div className="max-w-2xl">
              <HistoricalValidationChart cityName={cityName} lat={lat} lon={lon} currentNo2={aqData.avg_no2} />
            </div>
          )}

          {activePanel === 'simulation' && <PollutionSimulator cityName={cityName} lat={lat} lon={lon} />}

          {aqData.assumptions.length > 0 && (
            <details className="panel p-5">
              <summary className="text-[15px] font-semibold text-gray-900 dark:text-white">Assumptions behind these numbers</summary>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                {aqData.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </Page>
  );
}
