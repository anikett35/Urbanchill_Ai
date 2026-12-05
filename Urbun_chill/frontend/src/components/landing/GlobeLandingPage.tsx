'use client';

import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import LandingOverlay from './LandingOverlay';
import UrbanWorkspace from '@/components/workspace/UrbanWorkspace';
import AppLoader from '@/components/brand/AppLoader';
import { ErrorNote } from '@/components/ui/kit';
import { fetchCityAnalysis } from '@/lib/apiClient';
import type { AppState, CityResult, AnalyzeResult } from '@/lib/globeConfig';

// ── Lazy-load GlobeCanvas (heavy Three.js — SSR must be off) ─────────────────
const GlobeCanvas = dynamic(() => import('./GlobeCanvas'), {
  ssr: false,
  loading: () => <AppLoader label="Loading the globe" />,
});

export default function GlobeLandingPage() {
  const [appState, setAppState] = useState<AppState>('idle_rotating');
  const [flyTarget, setFlyTarget] = useState<CityResult | null>(null);
  const [analyzeData, setAnalyzeData] = useState<AnalyzeResult | null>(null);
  const [pauseRotation, setPauseRotation] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Called when the user picks a city (search, quick-preset chip, or globe-click) */
  const handleCitySelected = useCallback(
    async (city: CityResult) => {
      setError(null);
      setAnalyzeData(null); // never show the previous place's numbers
      setFlyTarget(city);
      setAppState('flying'); // → overlay fades out immediately, fly begins
    },
    []
  );

  /** Called by GlobeCanvas when the camera fly-to animation completes */
  const handleArrived = useCallback(async () => {
    if (!flyTarget) return;

    setAppState('arrived'); // → workspace begins sliding in
    // Small gap so workspace animation leads the data fetch
    await new Promise((r) => setTimeout(r, 120));
    setAppState('analyzing'); // → skeleton loaders visible

    try {
      const result = await fetchCityAnalysis(flyTarget);
      setAnalyzeData(result);
      setAppState('workspace_ready');
    } catch (err) {
      console.error('[UrbanChill] Analysis fetch error:', err);
      const reason = err instanceof Error && err.message !== 'Failed to fetch' ? err.message : 'The analysis service is not responding.';
      setError(`Could not analyse ${flyTarget.name}. ${reason}`);
      setAppState('idle_rotating');
      setFlyTarget(null);
      setAnalyzeData(null);
    }
  }, [flyTarget]);

  /** Reset to landing */
  const handleReset = useCallback(() => {
    setAppState('idle_rotating');
    setFlyTarget(null);
    setAnalyzeData(null);
    setPauseRotation(false);
  }, []);

  const isWorkspaceVisible =
    appState === 'arrived' ||
    appState === 'analyzing' ||
    appState === 'workspace_ready';

  const isOverlayVisible = appState === 'idle_rotating';

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ background: '#071318' }}
    >
      {error && (
        <div className="fixed inset-x-3 top-3 z-50 mx-auto max-w-xl rounded-2xl bg-card shadow-2xl">
          <ErrorNote message={error} />
        </div>
      )}
      {/* ── Globe canvas — ALWAYS MOUNTED, never unmounted ── */}
      <GlobeCanvas
        appState={appState}
        flyTarget={flyTarget}
        onCitySelected={handleCitySelected}
        onArrived={handleArrived}
        pauseRotation={pauseRotation}
      />

      {/* ── Landing overlay (hero card with title + search + quick chips) ── */}
      <LandingOverlay
        visible={isOverlayVisible}
        onCitySelected={handleCitySelected}
      />

      {appState === 'flying' && flyTarget && (
        <p role="status" className="panel fixed bottom-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap px-5 py-2.5 font-semibold text-gray-900 shadow-2xl dark:text-white">
          Flying to {flyTarget.name}
        </p>
      )}

      {/* ── Urban Workspace (3-panel shell with persistent top strip) ── */}
      {isWorkspaceVisible && flyTarget && (
        <UrbanWorkspace
          appState={appState}
          city={flyTarget}
          analyzeData={analyzeData}
          onReset={handleReset}
          onCitySelected={handleCitySelected}
        />
      )}
    </div>
  );
}

