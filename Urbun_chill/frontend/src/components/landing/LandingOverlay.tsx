'use client';

import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import type { CityResult } from '@/lib/globeConfig';
import HierarchicalLocationSelector from '@/components/landing/HierarchicalLocationSelector';
import Logo from '@/components/brand/Logo';

interface LandingOverlayProps {
  visible: boolean;
  onCitySelected: (city: CityResult) => void;
}

export default function LandingOverlay({ visible, onCitySelected }: LandingOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="landing-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="pointer-events-none fixed inset-0 z-10 flex items-end justify-center p-3 sm:items-center sm:justify-start sm:p-8"
        >
          <section
            aria-label="Choose a place"
            className="panel scrollbar-none pointer-events-auto max-h-full w-full max-w-md overflow-y-auto p-6 shadow-2xl"
          >
            <Link href="/" className="text-gray-900 dark:text-white" aria-label="UrbanChill home">
              <Logo />
            </Link>
            <h1 className="display mt-6 text-[26px]">Where do you want to look?</h1>
            <p className="mb-5 mt-2 text-gray-500 dark:text-gray-400">
              Search a place, pick one below, or click anywhere on the globe.
            </p>
            <HierarchicalLocationSelector onLocationSelected={onCitySelected} />
          </section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
