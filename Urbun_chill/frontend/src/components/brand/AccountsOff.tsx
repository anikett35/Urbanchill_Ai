import Link from 'next/link';
import Logo from './Logo';

export default function AccountsOff({ title }: { title: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="panel w-full max-w-md p-8">
        <Link href="/" className="text-gray-900 dark:text-white"><Logo /></Link>
        <h1 className="display mt-8 text-2xl">{title}</h1>
        <p className="mt-3 text-gray-600 dark:text-gray-300">
          Accounts are not available yet. Every tool works without one, so you can go straight to the map.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/globe" className="btn btn-primary btn-lg">Open the map</Link>
          <Link href="/" className="btn btn-secondary btn-lg">Back to home</Link>
        </div>
      </div>
    </main>
  );
}
