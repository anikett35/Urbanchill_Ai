'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

import AppSidebar, { type WorkspaceView } from './AppSidebar';
import AppHeader from './AppHeader';
import AnalyticsView from './AnalyticsView';
import InteractiveMapViewer from './InteractiveMapViewer';
import TimeSliderBar from './TimeSliderBar';
import SimulationView from './SimulationView';
import CityComparisonView from './CityComparisonView';
import MlopsDashboardView from './MlopsDashboardView';
import VoiceAgentWidget from './VoiceAgentWidget';
import AirQualityDashboard from './AirQualityDashboard';
import { ErrorNote } from '@/components/ui/kit';
import { downloadPdfReport, type SimulationResult } from '@/lib/apiClient';
import type { AppState, CityResult, AnalyzeResult } from '@/lib/globeConfig';

interface UrbanWorkspaceProps {
  appState: AppState;
  city: CityResult;
  analyzeData: AnalyzeResult | null;
  onReset: () => void;
  onCitySelected: (city: CityResult) => void;
}

export default function UrbanWorkspace({ appState, city, analyzeData, onReset, onCitySelected }: UrbanWorkspaceProps) {
  const isLoading = appState === 'arrived' || appState === 'analyzing';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState<WorkspaceView>('map');
  const [activeLayers, setActiveLayers] = useState<Record<string, boolean>>({
    lst: true,
    ndvi: false,
    heat_risk: true,
    land_use: false,
    no2: false,
  });
  const layerOpacities = { lst: 80, ndvi: 80, heat_risk: 80, land_use: 60, no2: 75 };

  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [isTimeSliderActive, setIsTimeSliderActive] = useState(false);
  const [pinnedScenario, setPinnedScenario] = useState<SimulationResult | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Open the sidebar by default only where there is room for it.
  useEffect(() => {
    setIsSidebarOpen(window.innerWidth >= 1024);
  }, []);

  const handleExportPdf = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      await downloadPdfReport(city.name, analyzeData);
    } catch (err) {
      console.error('Report export failed:', err);
      setExportError('Could not create the PDF report.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex overflow-hidden bg-background" aria-label="UrbanChill workspace">
      <AppSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activeView={activeView}
        onSelectView={setActiveView}
        activeLayers={activeLayers}
        onToggleLayer={(id) => setActiveLayers((s) => ({ ...s, [id]: !s[id] }))}
        onOpenAssistant={() => setIsAssistantOpen(true)}
        onExportPdf={handleExportPdf}
        isExporting={isExporting}
        onReturnToGlobe={onReset}
        dataQualityScore={analyzeData?.dataQuality?.score}
      />

      <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <AppHeader
          city={city}
          onCitySelected={onCitySelected}
          isLoading={isLoading}
          onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
        />

        {exportError && (
          <div className="p-3">
            <ErrorNote message={exportError} onRetry={handleExportPdf} />
          </div>
        )}

        <main className="relative flex min-h-0 flex-1 overflow-hidden">
          {activeView === 'map' && (
            <div className="relative h-full flex-1 overflow-hidden">
              <InteractiveMapViewer
                city={city}
                appState={appState}
                activeLayers={activeLayers}
                layerOpacities={layerOpacities}
                selectedYear={selectedYear}
                isTimeSliderActive={isTimeSliderActive}
                onToggleTimeSlider={() => setIsTimeSliderActive((v) => !v)}
              />

              {pinnedScenario && (
                <div className="panel absolute left-1/2 top-20 z-20 flex w-max max-w-[92%] -translate-x-1/2 items-center gap-3 py-2 pl-4 pr-2 shadow-xl">
                  <p className="text-[13px] text-gray-800 dark:text-gray-100">
                    Pinned scenario: ground heat {pinnedScenario.before_vs_after.lst.before}°C to{' '}
                    <strong>{pinnedScenario.before_vs_after.lst.after}°C</strong>
                  </p>
                  <button onClick={() => setPinnedScenario(null)} className="btn btn-ghost btn-icon h-7 w-7" aria-label="Remove pinned scenario">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {isTimeSliderActive && (
                <div className="absolute bottom-5 left-1/2 z-30 max-w-[94%] -translate-x-1/2">
                  <TimeSliderBar
                    currentYear={selectedYear}
                    onYearChange={setSelectedYear}
                    cityName={city.name}
                    onClose={() => setIsTimeSliderActive(false)}
                  />
                </div>
              )}
            </div>
          )}

          {activeView === 'analytics' && (
            <AnalyticsView
              cityName={city.name}
              data={analyzeData}
              isLoading={isLoading}
              onOpenSimulation={() => setActiveView('simulation')}
              onExportPdf={handleExportPdf}
              isExporting={isExporting}
            />
          )}

          {activeView === 'simulation' && (
            <SimulationView
              cityName={city.name}
              onApplySimulation={(result) => {
                setPinnedScenario(result);
                setActiveView('map');
              }}
            />
          )}

          {activeView === 'comparison' && <CityComparisonView currentCityName={city.name} />}

          {activeView === 'mlops' && <MlopsDashboardView />}

          {activeView === 'air_quality' && <AirQualityDashboard cityName={city.name} lat={city.lat} lon={city.lon} />}
        </main>
      </div>

      <VoiceAgentWidget
        city={city}
        analyzeResult={analyzeData}
        isOpenExternal={isAssistantOpen}
        onToggleExternal={() => setIsAssistantOpen((v) => !v)}
      />
    </div>
  );
}
