import Link from 'next/link';
import Logo from '@/components/brand/Logo';

export default function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" aria-label="UrbanChill home" className="text-gray-900 dark:text-white">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main">
          <a href="#tools" className="btn btn-ghost hidden sm:inline-flex">Tools</a>
          <a href="#data" className="btn btn-ghost hidden sm:inline-flex">Data and limits</a>
          <Link href="/globe" className="btn btn-primary">Open the map</Link>
        </nav>
      </div>
    </header>
  );
}
