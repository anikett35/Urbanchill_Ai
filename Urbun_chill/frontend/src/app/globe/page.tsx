'use client';

import dynamic from 'next/dynamic';
import AppLoader from '@/components/brand/AppLoader';

// Three.js needs the browser DOM, so this page loads on the client only.
const GlobeLandingPage = dynamic(() => import('@/components/landing/GlobeLandingPage'), {
  ssr: false,
  loading: () => <AppLoader label="Loading UrbanChill" />,
});

export default function GlobePage() {
  return <GlobeLandingPage />;
}
