/**
 * The UrbanChill mark: three isotherms around a heat island, the way a hot
 * neighbourhood reads on a temperature map. Cool at the edge, hot at the core.
 * Keep in sync with app/icon.svg.
 */
export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0c2a31" />
      <path d="M16 4.5C23 4.5 28 9 27.5 15.5C27 22.5 22 27.5 15 27C8.5 26.5 4.5 22.5 5 16.5C5.5 9.5 9.5 4.5 16 4.5Z" fill="none" stroke="#63cfd4" strokeWidth="2" />
      <path d="M18 9.5C22 9.7 23.5 12.5 23 16C22.4 20 19.5 22.3 15.5 21.8C11.8 21.3 10.5 19 11 15.8C11.7 12 14 9.4 18 9.5Z" fill="none" stroke="#e7b23a" strokeWidth="2" />
      <path d="M18.4 13C20.2 13.1 21 14.4 20.6 16C20.2 17.8 18.8 18.6 17 18.3C15.4 18 14.9 16.9 15.2 15.4C15.6 13.8 16.8 12.9 18.4 13Z" fill="#e5602a" />
    </svg>
  );
}

export default function Logo({ size = 30, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="wordmark text-[17px]">UrbanChill</span>
    </span>
  );
}
