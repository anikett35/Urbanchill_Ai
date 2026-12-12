'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Search, Loader2, MapPin, X } from 'lucide-react';
import { useCityGeocode } from '@/hooks/useCityGeocode';
import { useDebounce } from '@/hooks/useDebounce';
import type { CityResult } from '@/lib/globeConfig';

interface CitySearchBarProps {
  onCitySelected: (city: CityResult) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  isAnalyzing?: boolean;
}

export default function CitySearchBar({
  onCitySelected,
  onFocus,
  onBlur,
  placeholder = 'Search for a place',
  autoFocus = false,
  isAnalyzing = false,
}: CitySearchBarProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debouncedQuery = useDebounce(query, 260);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { results, isLoading, search, clearResults } = useCityGeocode();

  // Fire search when debounced query changes
  useEffect(() => {
    search(debouncedQuery);
    setActiveIndex(-1);
  }, [debouncedQuery, search]);

  // Open dropdown when results arrive
  useEffect(() => {
    if (results.length > 0) setIsOpen(true);
  }, [results]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = useCallback(
    (city: CityResult) => {
      setQuery(city.name);
      setIsOpen(false);
      clearResults();
      onCitySelected(city);
    },
    [onCitySelected, clearResults]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!isOpen || results.length === 0) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setActiveIndex((i) => Math.min(i + 1, results.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setActiveIndex((i) => Math.max(i - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (activeIndex >= 0 && results[activeIndex]) {
            handleSelect(results[activeIndex]);
          }
          break;
        case 'Escape':
          setIsOpen(false);
          inputRef.current?.blur();
          break;
      }
    },
    [isOpen, results, activeIndex, handleSelect]
  );

  const handleClear = () => {
    setQuery('');
    clearResults();
    setIsOpen(false);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="pointer-events-auto relative w-full">
      <span className="pointer-events-none absolute left-3.5 top-3">
        {isLoading || isAnalyzing ? (
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
        ) : (
          <Search className="h-4 w-4 text-gray-400" />
        )}
      </span>
      <input
        ref={inputRef}
        id="city-search-input"
        type="text"
        role="combobox"
        aria-label="Search for a place"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-autocomplete="list"
        aria-controls="city-search-results"
        aria-activedescendant={activeIndex >= 0 ? `city-option-${activeIndex}` : undefined}
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (e.target.value === '') {
            clearResults();
            setIsOpen(false);
          }
        }}
        onFocus={() => {
          if (results.length > 0) setIsOpen(true);
          onFocus?.();
        }}
        onBlur={onBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="field pl-10 pr-9"
        autoComplete="off"
        spellCheck={false}
      />
      {query && (
        <button onClick={handleClear} className="absolute right-2 top-2 rounded-md p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white" aria-label="Clear search">
          <X className="h-4 w-4" />
        </button>
      )}

      {query.trim().length >= 2 && debouncedQuery === query && !isLoading && results.length === 0 && (
        <p role="status" className="mt-1.5 px-1 text-xs text-error">
          No place found for &quot;{query.trim()}&quot;. Try a city, taluka or neighbourhood name.
        </p>
      )}

      {isOpen && results.length > 0 && (
        <ul
          ref={listRef}
          id="city-search-results"
          role="listbox"
          aria-label="Place suggestions"
          className="absolute left-0 top-full z-50 mt-1.5 max-h-80 w-full min-w-[280px] overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-2xl"
        >
          {results.map((city, i) => (
            <li
              key={`${city.lat}-${city.lon}`}
              id={`city-option-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              onMouseDown={() => handleSelect(city)}
              onMouseEnter={() => setActiveIndex(i)}
              className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2 ${i === activeIndex ? 'bg-gray-100 dark:bg-gray-750' : ''}`}
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-gray-900 dark:text-white">{city.name}</span>
                <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{city.displayName}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
