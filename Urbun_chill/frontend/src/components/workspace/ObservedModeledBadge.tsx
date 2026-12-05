import { Eye, Calculator } from 'lucide-react';

type DataSource = 'observed' | 'modeled';

interface ObservedModeledBadgeProps {
  source: DataSource;
  size?: 'sm' | 'md';
  showIcon?: boolean;
  className?: string;
}

/**
 * Labels a figure as measured data or model output.
 * observed = reanalysis or sensor values; modeled = classification, simulation, attribution.
 */
export default function ObservedModeledBadge({ source, size = 'sm', showIcon = true, className = '' }: ObservedModeledBadgeProps) {
  const isObserved = source === 'observed';
  const Icon = isObserved ? Eye : Calculator;

  return (
    <span
      title={isObserved ? 'Data from sensors or weather reanalysis' : 'Output of a model or simulation'}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border font-semibold text-gray-700 dark:text-gray-200 ${
        isObserved ? 'border-border bg-card' : 'border-dashed border-gray-400 bg-transparent'
      } ${size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'} ${className}`}
    >
      {showIcon && <Icon className="h-3 w-3" aria-hidden="true" />}
      {isObserved ? 'Observed' : 'Modelled'}
    </span>
  );
}
