'use client';

import { useState } from 'react';
import { FileDown, Loader2, MessageSquare, Sliders } from 'lucide-react';
import type { AnalyzeResult } from '@/lib/globeConfig';
import HeatAlertBroadcastModal from '@/components/workspace/HeatAlertBroadcastModal';
import { Figure, Loading, Meter, Page, Panel, RISK_COLOR, RiskTag, ThermalScale } from '@/components/ui/kit';

interface AnalyticsViewProps {
  cityName: string;
  data: AnalyzeResult | null;
  isLoading: boolean;
  onOpenSimulation: () => void;
  onExportPdf: () => void;
  isExporting: boolean;
}

const RISK_ORDER = ['Low', 'Moderate', 'High', 'Critical'];

export default function AnalyticsView({ cityName, data, isLoading, onOpenSimulation, onExportPdf, isExporting }: AnalyticsViewProps) {
  const [isAlertOpen, setIsAlertOpen] = useState(false);

  if (isLoading || !data) {
    return (
      <Page title={`${cityName} analysis`}>
        <Loading label={`Reading weather and map data for ${cityName}`} />
      </Page>
    );
  }

  const week = data.weeklyForecast ?? [];
  const weekLow = Math.min(...week.map((d) => d.minTemp));
  const weekHigh = Math.max(...week.map((d) => d.maxTemp));
  const weekSpan = Math.max(1, weekHigh - weekLow);
  const zones = [...(data.topHeatZones ?? [])].sort((a, b) => b.temp - a.temp);

  return (
    <Page
      title={`${cityName} analysis`}
      description={data.weatherCondition ? `Current weather: ${data.weatherCondition}.` : undefined}
      actions={
        <>
          <button onClick={() => setIsAlertOpen(true)} className="btn btn-secondary">
            <MessageSquare className="h-4 w-4" />
            Draft heat alert
          </button>
          <button onClick={onExportPdf} disabled={isExporting} className="btn btn-secondary">
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Download report
          </button>
          <button onClick={onOpenSimulation} className="btn btn-primary">
            <Sliders className="h-4 w-4" />
            Test cooling measures
          </button>
        </>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Temperature right now" note="Ground surface temperature is an estimate, not a satellite measurement.">
          <div className="pt-4">
            <ThermalScale surface={data.lst} air={data.ambientTemp} />
          </div>
        </Panel>

        <Panel title="Heat risk" aside={<RiskTag level={data.heatRisk} />}>
          {data.probabilities ? (
            <div className="space-y-3">
              {RISK_ORDER.map((level) => (
                <Meter key={level} label={level} value={(data.probabilities?.[level] ?? 0) * 100} color={RISK_COLOR[level]} />
              ))}
              <p className="text-xs text-gray-500 dark:text-gray-400">How likely the model considers each level.</p>
            </div>
          ) : (
            <p>Model probabilities are not available for this place.</p>
          )}
        </Panel>
      </div>

      <Panel title="Conditions">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          <Figure label="Greenery index" value={data.ndvi.toFixed(2)} note="Higher means more vegetation" />
          {data.greenCover !== undefined && <Figure label="Green cover" value={`${Math.round(data.greenCover * 100)}%`} />}
          {data.buildingDensity !== undefined && <Figure label="Built-up area" value={`${Math.round(data.buildingDensity * 100)}%`} />}
          {data.roadDensity !== undefined && <Figure label="Road density" value={data.roadDensity.toFixed(1)} note="km per km²" />}
          <Figure label="Humidity" value={`${data.humidity}%`} />
          <Figure label="UV index" value={data.uvIndex} />
          <Figure label="Air quality" value={data.airQualityLabel ?? "n/a"} note="OpenWeather category" />
          {data.pm2_5 !== undefined && <Figure label="PM2.5" value={data.pm2_5.toFixed(0)} note="µg/m³" />}
        </dl>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="What is driving the heat">
          {data.primaryRiskFactors?.length ? (
            <ul className="divide-y divide-border">
              {data.primaryRiskFactors.map((factor) => (
                <li key={factor} className="py-2.5 text-gray-700 dark:text-gray-200">{factor}</li>
              ))}
            </ul>
          ) : (
            <p>No dominant factors were reported.</p>
          )}
          <div className="mt-4 space-y-4 border-t border-border pt-4">
            {data.heatHazardIndex !== undefined && <Meter label="Physical heat hazard" value={data.heatHazardIndex * 100} />}
            {data.vulnerabilityIndex !== undefined && (
              <Meter label="Population exposure" value={data.vulnerabilityIndex * 100} note="Estimated from how densely the area is built. Not census data." />
            )}
          </div>
        </Panel>

        <Panel title="Recommended measures">
          <ol className="list-decimal space-y-3 pl-5 text-gray-700 marker:font-semibold marker:text-gray-400 dark:text-gray-200">
            {(data.recommendations ?? []).map((rec) => (
              <li key={rec} className="pl-1.5">{rec}</li>
            ))}
          </ol>
        </Panel>
      </div>

      <Panel title="Hottest zones" note="Estimated, ranked by ground temperature.">
        {zones.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[13px]">
              <thead className="text-xs text-gray-500 dark:text-gray-400">
                <tr className="border-b border-border">
                  <th className="pb-2 font-semibold">Zone</th>
                  <th className="pb-2 text-right font-semibold">Ground</th>
                  <th className="pb-2 text-right font-semibold">Greenery</th>
                  <th className="pb-2 text-right font-semibold">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {zones.map((z) => (
                  <tr key={z.name}>
                    <td className="py-3 font-semibold text-gray-900 dark:text-white">{z.name}</td>
                    <td className="py-3 text-right text-gray-900 dark:text-white">{z.temp.toFixed(1)}°C</td>
                    <td className="py-3 text-right">{z.ndvi?.toFixed(2) ?? 'n/a'}</td>
                    <td className="py-3 text-right"><RiskTag level={z.risk} suffix="" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No zones were returned for this place.</p>
        )}
      </Panel>

      <Panel title="Next seven days" note="Daily low to high air temperature, °C.">
        {week.length ? (
          <ul className="grid gap-2">
            {week.map((d, i) => (
              <li key={`${d.day}-${i}`} className="grid grid-cols-[3.5rem_2.5rem_1fr_2.5rem] items-center gap-3 text-[13px]">
                <span className="font-semibold text-gray-900 dark:text-white">{d.day}</span>
                <span className="text-right">{Math.round(d.minTemp)}°</span>
                <span className="relative h-2.5 rounded-full bg-gray-100 dark:bg-gray-750">
                  <span
                    className="heat-ramp absolute inset-0 rounded-full"
                    style={{
                      clipPath: `inset(0 ${((weekHigh - d.maxTemp) / weekSpan) * 100}% 0 ${((d.minTemp - weekLow) / weekSpan) * 100}% round 999px)`,
                    }}
                  />
                </span>
                <span className="font-semibold text-gray-900 dark:text-white">{Math.round(d.maxTemp)}°</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No forecast is available.</p>
        )}
      </Panel>

      {data.dataQuality?.factors?.length ? (
        <details className="panel p-5">
          <summary className="text-[15px] font-semibold text-gray-900 dark:text-white">
            Input data quality: {data.dataQuality.score} of 100
          </summary>
          <ul className="mt-4 divide-y divide-border">
            {data.dataQuality.factors.map((f) => (
              <li key={f.source} className="py-3">
                <p className="font-semibold text-gray-900 dark:text-white">{f.name}</p>
                <p className="text-xs">{f.details}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <HeatAlertBroadcastModal
        isOpen={isAlertOpen}
        onClose={() => setIsAlertOpen(false)}
        cityName={cityName}
        currentTemp={data.lst}
        heatRisk={data.heatRisk}
      />
    </Page>
  );
}
