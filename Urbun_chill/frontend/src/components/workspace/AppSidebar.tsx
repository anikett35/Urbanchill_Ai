'use client';

import {
  Activity,
  BarChart3,
  Building,
  FileDown,
  GitCompare,
  Globe2,
  Leaf,
  Loader2,
  Map as MapIcon,
  MessageSquare,
  Sliders,
  Thermometer,
  TriangleAlert,
  Wind,
  X,
} from 'lucide-react';
import Link from 'next/link';
import Logo from '@/components/brand/Logo';

export type WorkspaceView = 'map' | 'analytics' | 'simulation' | 'comparison' | 'mlops' | 'air_quality';

const VIEWS: { id: WorkspaceView; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Heat map', icon: MapIcon },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'simulation', label: 'Cooling simulator', icon: Sliders },
  { id: 'air_quality', label: 'Air quality', icon: Wind },
  { id: 'comparison', label: 'Compare cities', icon: GitCompare },
];

const LAYERS = [
  { id: 'lst', label: 'Ground heat', icon: Thermometer },
  { id: 'ndvi', label: 'Greenery', icon: Leaf },
  { id: 'land_use', label: 'Buildings and roads', icon: Building },
  { id: 'heat_risk', label: 'High-risk areas', icon: TriangleAlert },
  { id: 'no2', label: 'Nitrogen dioxide', icon: Wind },
];

interface AppSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  activeLayers: Record<string, boolean>;
  onToggleLayer: (id: string) => void;
  onOpenAssistant: () => void;
  onExportPdf: () => void;
  isExporting: boolean;
  onReturnToGlobe: () => void;
  dataQualityScore?: number;
}

const ITEM = 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors';
const IDLE = 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-750 dark:hover:text-white';

export default function AppSidebar({
  isOpen,
  onClose,
  activeView,
  onSelectView,
  activeLayers,
  onToggleLayer,
  onOpenAssistant,
  onExportPdf,
  isExporting,
  onReturnToGlobe,
  dataQualityScore,
}: AppSidebarProps) {
  const go = (view: WorkspaceView) => {
    onSelectView(view);
    if (window.innerWidth < 1024) onClose();
  };

  const viewButton = ({ id, label, icon: Icon }: (typeof VIEWS)[number]) => (
    <button
      key={id}
      onClick={() => go(id)}
      aria-current={activeView === id ? 'page' : undefined}
      className={`${ITEM} ${activeView === id ? 'bg-primary text-white' : IDLE}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {label}
    </button>
  );

  return (
    <>
      {isOpen && <button className="fixed inset-0 z-40 bg-gray-950/60 lg:hidden" onClick={onClose} aria-label="Close menu" />}
      <aside
        aria-label="Workspace"
        className={`fixed inset-y-0 left-0 z-50 flex w-60 shrink-0 flex-col border-r border-border bg-card lg:static lg:z-auto ${
          isOpen ? '' : '-translate-x-full lg:hidden'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Link href="/" aria-label="UrbanChill home" className="text-gray-900 dark:text-white">
            <Logo />
          </Link>
          <button onClick={onClose} className="btn btn-ghost btn-icon lg:hidden" aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scrollbar-none flex-1 space-y-6 overflow-y-auto p-3">
          <nav className="space-y-0.5" aria-label="Views">
            {VIEWS.map(viewButton)}
          </nav>

          {activeView === 'map' && (
            <fieldset>
              <legend className="mb-1.5 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Map layers</legend>
              {LAYERS.map(({ id, label, icon: Icon }) => (
                <label key={id} className={`${ITEM} ${IDLE} cursor-pointer`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{label}</span>
                  <input type="checkbox" role="switch" checked={!!activeLayers[id]} onChange={() => onToggleLayer(id)} className="peer sr-only" />
                  <span
                    aria-hidden="true"
                    className="relative h-4 w-7 shrink-0 rounded-full bg-gray-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-3 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-mild dark:bg-gray-600"
                  />
                </label>
              ))}
            </fieldset>
          )}
        </div>

        <div className="shrink-0 space-y-0.5 border-t border-border p-3">
          <button onClick={onExportPdf} disabled={isExporting} className={`${ITEM} ${IDLE} disabled:opacity-60`}>
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            {isExporting ? 'Preparing report' : 'Download PDF report'}
          </button>
          <button onClick={onOpenAssistant} className={`${ITEM} ${IDLE}`}>
            <MessageSquare className="h-4 w-4" />
            Ask the assistant
          </button>
          {viewButton({ id: 'mlops', label: 'Model health', icon: Activity })}
          <button onClick={onReturnToGlobe} className={`${ITEM} ${IDLE}`}>
            <Globe2 className="h-4 w-4" />
            Back to globe
          </button>
          {dataQualityScore !== undefined && (
            <p className="px-3 pt-2 text-xs text-gray-500 dark:text-gray-400">Input data quality: {dataQualityScore} of 100</p>
          )}
        </div>
      </aside>
    </>
  );
}
