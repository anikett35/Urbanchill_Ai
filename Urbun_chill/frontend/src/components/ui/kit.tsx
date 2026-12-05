'use client';

/** Shared building blocks so every screen speaks the same visual language. */
import type { ReactNode } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

export const RISK_COLOR: Record<string, string> = {
  Good: '#2f8558',
  Low: '#2e86ab',
  Moderate: '#d9a21b',
  High: '#e0621f',
  Critical: '#b4232f',
};

export function RiskTag({ level, suffix = ' risk' }: { level: string; suffix?: string }) {
  const color = RISK_COLOR[level] ?? '#566d74';
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold text-gray-900 dark:text-gray-100"
      style={{ backgroundColor: `${color}26` }}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {level}
      {suffix}
    </span>
  );
}

export function Page({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex-1 min-w-0 h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-8 sm:py-8">
        <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className="display text-2xl sm:text-[28px]">{title}</h1>
            {description && <p className="mt-2 max-w-[64ch] text-gray-500 dark:text-gray-400">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
        <div className="space-y-5">{children}</div>
      </div>
    </div>
  );
}

export function Panel({
  title,
  note,
  aside,
  children,
  className = '',
}: {
  title?: string;
  note?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel p-5 ${className}`}>
      {(title || aside) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-[15px]">{title}</h2>}
            {note && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{note}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** A labelled figure in a definition list. */
export function Figure({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="display mt-1 text-2xl text-gray-900 dark:text-white">{value}</dd>
      {note && <dd className="mt-1 text-xs text-gray-500 dark:text-gray-400">{note}</dd>}
    </div>
  );
}

export function Meter({ label, value, color, note }: { label: string; value: number; color?: string; note?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-gray-700 dark:text-gray-200">{label}</span>
        <span className="font-semibold text-gray-900 dark:text-white">{Math.round(value)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-750">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%`, ...(color ? { backgroundColor: color } : {}) }} />
      </div>
      {note && <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{note}</p>}
    </div>
  );
}

/**
 * The signature element: air and ground temperature on one heat scale, so the
 * gap the city itself creates is visible at a glance.
 */
export function ThermalScale({ air, surface }: { air?: number | null; surface: number }) {
  const hasAir = typeof air === 'number';
  const values = hasAir ? [surface, air] : [surface];
  const min = Math.floor(Math.min(15, ...values) / 5) * 5;
  const max = Math.ceil(Math.max(50, ...values) / 5) * 5;
  const pos = (v: number) => Math.max(9, Math.min(91, ((v - min) / (max - min)) * 100));
  const gap = hasAir ? surface - air : null;

  return (
    <div role="img" aria-label={`Ground surface ${surface.toFixed(1)} degrees${hasAir ? `, air ${air.toFixed(1)} degrees` : ''}`}>
      <div className="relative h-16">
        <div className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${pos(surface)}%` }}>
          <span className="display whitespace-nowrap text-2xl text-gray-900 dark:text-white">{surface.toFixed(1)}°</span>
          <span className="whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">Ground surface</span>
          <span className="mt-1 h-2.5 w-0.5 bg-gray-900 dark:bg-white" />
        </div>
      </div>
      <div className="heat-ramp h-3 rounded-sm" />
      <div className="relative h-16">
        {hasAir && (
          <div className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${pos(air)}%` }}>
            <span className="h-2.5 w-0.5 bg-gray-900 dark:bg-white" />
            <span className="display mt-1 whitespace-nowrap text-2xl text-gray-900 dark:text-white">{air.toFixed(1)}°</span>
            <span className="whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">Air</span>
          </div>
        )}
      </div>
      <div className="flex justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
        <span>{min}°C</span>
        {gap !== null && (
          <span className="text-center text-gray-700 dark:text-gray-200">
            Ground is <strong>{Math.abs(gap).toFixed(1)}°C {gap >= 0 ? 'hotter' : 'cooler'}</strong> than the air
          </span>
        )}
        <span>{max}°C</span>
      </div>
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="panel flex items-center justify-center gap-3 p-12 text-gray-500 dark:text-gray-400" role="status">
      <Loader2 className="h-4 w-4 animate-spin text-primary" />
      {label}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-error/40 bg-error-subtle p-4" role="alert">
      <AlertCircle className="h-4 w-4 shrink-0 text-error" />
      <p className="min-w-0 flex-1 text-gray-800 dark:text-gray-100">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn btn-secondary">
          Try again
        </button>
      )}
    </div>
  );
}
