import Link from 'next/link';
import { GitCompare, Map as MapIcon, Sliders, Wind } from 'lucide-react';
import MarketingHeader from './MarketingHeader';
import MarketingFooter from './MarketingFooter';
import CityReading from './CityReading';

const TOOLS = [
  {
    icon: MapIcon,
    name: 'Heat map',
    text: 'Search a city, taluka or neighbourhood. See estimated ground heat, greenery and risk sector by sector, and click any sector for what is driving it.',
  },
  {
    icon: Sliders,
    name: 'Cooling simulator',
    text: 'Set targets for tree canopy, reflective roofs, parks and water. See the modelled temperature drop and which measure contributes most.',
  },
  {
    icon: Wind,
    name: 'Air quality',
    text: 'Check nitrogen dioxide across a grid of the city, the likely sources in each cell, and how the model compares with past periods.',
  },
  {
    icon: GitCompare,
    name: 'City comparison',
    text: 'Put two cities side by side on temperature, tree cover, building density and risk. Export a PDF report for the one you are working on.',
  },
];

const SOURCES = [
  ['Air temperature and humidity', 'Reanalysis', 'Open-Meteo weather reanalysis for the coordinates you pick.'],
  ['Ground surface temperature', 'Estimate', 'Derived from soil temperature, sunlight and building density. It is not a satellite thermal measurement.'],
  ['Greenery index', 'Estimate', 'Derived from mapped green space and humidity. It is not computed from satellite imagery bands.'],
  ['Heat risk level', 'Model', 'A random forest classifier trained on a synthetic benchmark. Use it to rank areas, then verify on the ground.'],
  ['Nitrogen dioxide', 'Reanalysis', 'Copernicus atmosphere (CAMS) values served by Open-Meteo.'],
];

export default function MarketingLandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingHeader />
      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:py-24">
          <div>
            <h1 className="display text-[40px] sm:text-6xl">Find your city&rsquo;s hottest streets, and test what cools them.</h1>
            <p className="mt-6 max-w-[52ch] text-base text-gray-600 dark:text-gray-300">
              UrbanChill turns weather and map data into a neighbourhood heat picture that planners can act on: where risk is highest, why, and how much trees or cool roofs would help.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/globe" className="btn btn-primary btn-lg">Open the map</Link>
              <a href="#data" className="btn btn-secondary btn-lg">How the numbers are made</a>
            </div>
          </div>
          <CityReading />
        </section>

        <section id="tools" className="border-t border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
            <h2 className="display text-3xl">What you can do</h2>
            <ul className="mt-8 divide-y divide-border border-y border-border">
              {TOOLS.map(({ icon: Icon, name, text }) => (
                <li key={name} className="grid gap-2 py-6 sm:grid-cols-[16rem_1fr] sm:gap-8">
                  <h3 className="flex items-center gap-3 text-base">
                    <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                    {name}
                  </h3>
                  <p className="max-w-[68ch] text-[15px] text-gray-600 dark:text-gray-300">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="data" className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
            <h2 className="display text-3xl">Know what is measured and what is estimated</h2>
            <p className="mt-3 max-w-[62ch] text-[15px] text-gray-600 dark:text-gray-300">
              Planning decisions need honest inputs. This is where each figure comes from.
            </p>
            <div className="panel mt-8 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead className="text-xs text-gray-500 dark:text-gray-400">
                  <tr className="border-b border-border">
                    <th className="px-5 py-3 font-semibold">Figure</th>
                    <th className="px-5 py-3 font-semibold">Kind</th>
                    <th className="px-5 py-3 font-semibold">Source and limits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {SOURCES.map(([figure, kind, note]) => (
                    <tr key={figure}>
                      <td className="px-5 py-4 font-semibold text-gray-900 dark:text-white">{figure}</td>
                      <td className="px-5 py-4 text-gray-700 dark:text-gray-200">{kind}</td>
                      <td className="px-5 py-4 text-gray-600 dark:text-gray-300">{note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
