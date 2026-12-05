'use client';

import { useState } from 'react';
import { Menu, Moon, Sun, X, ListTree } from 'lucide-react';
import CitySearchBar from '@/components/landing/CitySearchBar';
import HierarchicalLocationSelector from '@/components/landing/HierarchicalLocationSelector';
import type { CityResult } from '@/lib/globeConfig';
import { useTheme } from '@/lib/themeContext';

interface AppHeaderProps {
  city: CityResult;
  onCitySelected: (city: CityResult) => void;
  isLoading: boolean;
  onToggleSidebar: () => void;
}

export default function AppHeader({ city, onCitySelected, isLoading, onToggleSidebar }: AppHeaderProps) {
  const { mode, toggleTheme } = useTheme();
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  return (
    <>
      <header className="z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card px-3 sm:px-5 print:hidden">
        <button onClick={onToggleSidebar} className="btn btn-ghost btn-icon" aria-label="Toggle menu">
          <Menu className="h-4 w-4" />
        </button>

        <div className="mr-auto hidden min-w-0 md:block">
          <p className="display truncate text-lg text-gray-900 dark:text-white">{city.name}</p>
          <p className="truncate text-xs text-gray-500 dark:text-gray-400">
            {Math.abs(city.lat).toFixed(3)}° {city.lat >= 0 ? 'N' : 'S'}, {Math.abs(city.lon).toFixed(3)}° {city.lon >= 0 ? 'E' : 'W'}
          </p>
        </div>

        <div className="min-w-0 flex-1 md:max-w-sm">
          <CitySearchBar onCitySelected={onCitySelected} isAnalyzing={isLoading} placeholder="Search another place" />
        </div>

        <button onClick={() => setIsPickerOpen(true)} className="btn btn-secondary" title="Browse by region">
          <ListTree className="h-4 w-4" />
          <span className="hidden xl:inline">Regions</span>
        </button>
        <button
          onClick={toggleTheme}
          className="btn btn-ghost btn-icon"
          aria-label={mode === 'dark' ? 'Use light theme' : 'Use dark theme'}
          title={mode === 'dark' ? 'Use light theme' : 'Use dark theme'}
        >
          {mode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      {isPickerOpen && (
        <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Choose a place">
          <div className="panel max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base">Choose a place</h2>
              <button onClick={() => setIsPickerOpen(false)} className="btn btn-ghost btn-icon" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <HierarchicalLocationSelector
              onLocationSelected={(place) => {
                onCitySelected(place);
                setIsPickerOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
