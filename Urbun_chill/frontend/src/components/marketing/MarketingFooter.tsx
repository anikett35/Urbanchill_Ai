import Link from 'next/link';
import Logo from '@/components/brand/Logo';

export default function MarketingFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-gray-500 dark:text-gray-400 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div>
          <Link href="/" className="text-gray-900 dark:text-white"><Logo size={26} /></Link>
          <p className="mt-3 max-w-[48ch] text-xs">
            Weather from Open-Meteo and OpenWeather. Maps and street geometry from Mapbox and OpenStreetMap.
          </p>
        </div>
        <p className="text-xs">&copy; {new Date().getFullYear()} UrbanChill</p>
      </div>
    </footer>
  );
}
