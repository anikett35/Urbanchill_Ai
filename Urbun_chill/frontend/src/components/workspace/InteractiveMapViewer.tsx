'use client';

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  Building,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Globe2,
  Layers,
  MapPin,
  Maximize2,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
  Rotate3d,
  Route,
  TriangleAlert,
  X,
} from 'lucide-react';

import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

import type { CityResult, AppState, HeatRisk } from '@/lib/globeConfig';
import {
  API_BASE,
  fetchHistoricalTimeline,
  fetchAirQuality,
  fetchAirQualityHotspots,
  type TimelineYear,
  type AirQualityResult,
  type HotspotResult
} from '@/lib/apiClient';
import HeatAlertBroadcastModal from '@/components/workspace/HeatAlertBroadcastModal';
import AirQualityLayer from '@/components/workspace/AirQualityLayer';
import { RISK_COLOR, RiskTag } from '@/components/ui/kit';
import { useTheme } from '@/lib/themeContext';

interface InteractiveMapViewerProps {
  city: CityResult;
  appState: AppState;
  activeLayers: Record<string, boolean>;
  layerOpacities: Record<string, number>;
  selectedYear?: number;
  isTimeSliderActive?: boolean;
  onToggleTimeSlider?: () => void;
}

interface SectorProperties {
  id: string;
  name: string;
  category: string;
  lst: number;
  ndvi: number;
  building_density: number;
  green_cover: number;
  population_density: number;
  heat_risk: HeatRisk;
  lat: number;
  lon: number;
  primary_factors: string[];
  heat_hazard_index?: number;
  vulnerability_index?: number;
  data_quality_score?: number;
}

// Public Mapbox GL token loaded exclusively via NEXT_PUBLIC_MAPBOX_TOKEN environment variable.
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

export type VizPreset = 'canopy' | 'buildings' | 'roads' | 'dual_sensors';

export default function InteractiveMapViewer({
  city,
  appState,
  activeLayers,
  layerOpacities,
  selectedYear = 2026,
  isTimeSliderActive = false,
  onToggleTimeSlider,
}: InteractiveMapViewerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);

  const { mode } = useTheme();
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('streets');
  const [liveFailed, setLiveFailed] = useState(false);
  const [activeSector, setActiveSector] = useState<SectorProperties | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [pitch3D, setPitch3D] = useState(50);
  const [rawLiveGeoJSON, setRawLiveGeoJSON] = useState<GeoJSON.FeatureCollection<GeoJSON.Polygon, SectorProperties> | null>(null);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [isLegendCollapsed, setIsLegendCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);
  const [vizPreset, setVizPreset] = useState<VizPreset>('canopy');
  const [isLiveRefreshing, setIsLiveRefreshing] = useState(false);
  const [liveMetadata, setLiveMetadata] = useState<{
    ambient_temp?: number;
    apparent_temp?: number;
    skin_temp?: number;
    humidity?: number;
    direct_radiation?: number;
    weather_condition?: string;
    generated_at?: string;
  } | null>(null);
  const [showSensorBeacons, setShowSensorBeacons] = useState(true);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  const [timelineData, setTimelineData] = useState<TimelineYear[]>([]);

  // Air Quality Layer State (ENR-01)
  const [airQualityData, setAirQualityData] = useState<AirQualityResult | null>(null);
  const [hotspotData, setHotspotData] = useState<HotspotResult | null>(null);
  const [isAQLoading, setIsAQLoading] = useState(false);

  useEffect(() => {
    if (!activeLayers['no2']) return;
    setIsAQLoading(true);
    Promise.all([
      fetchAirQuality(city.name, city.lat, city.lon),
      fetchAirQualityHotspots(city.name, city.lat, city.lon, 40),
    ])
      .then(([aq, hotspots]) => {
        setAirQualityData(aq);
        setHotspotData(hotspots);
      })
      .catch(console.error)
      .finally(() => setIsAQLoading(false));
  }, [activeLayers['no2'], city.name, city.lat, city.lon]);

  // Fetch verified historical model timeline for the selected city
  useEffect(() => {
    let active = true;
    async function loadTimeline() {
      try {
        const data = await fetchHistoricalTimeline(city.name);
        if (active && Array.isArray(data) && data.length > 0) {
          setTimelineData(data);
        }
      } catch (e) {
        // Fallback to model slope
      }
    }
    loadTimeline();
    return () => { active = false; };
  }, [city.name]);

  // Dynamically compute annual anomaly deltas anchored to live reanalysis
  const { yearDelta, ndviDelta, bDensDelta } = useMemo(() => {
    const base2026 = timelineData.find((t) => t.year === 2026);
    const currentYearData = timelineData.find((t) => t.year === selectedYear);
    if (base2026 && currentYearData) {
      return {
        yearDelta: Number((currentYearData.avg_lst - base2026.avg_lst).toFixed(2)),
        ndviDelta: Number((currentYearData.avg_ndvi - base2026.avg_ndvi).toFixed(2)),
        bDensDelta: Number(((currentYearData.built_up_percent - base2026.built_up_percent) / 100).toFixed(2)),
      };
    }
    // IPCC urban warming slope (+0.32°C/year)
    const dy = (selectedYear - 2026) * 0.32;
    return {
      yearDelta: Number(dy.toFixed(2)),
      ndviDelta: Number((-dy * 0.03).toFixed(2)),
      bDensDelta: Number((dy * 0.025).toFixed(2)),
    };
  }, [timelineData, selectedYear]);

  // Real-time live GIS fetcher connected to backend reanalysis
  const refreshLiveGIS = useCallback(async () => {
    setIsLiveRefreshing(true);
    setLiveFailed(false);
    try {
      let url = `${API_BASE}/layers/${encodeURIComponent(city.name)}/all?lat=${city.lat}&lon=${city.lon}`;
      if (
        city.bbox &&
        city.bbox.length === 4 &&
        city.bbox[1] > city.bbox[0] &&
        city.bbox[3] > city.bbox[2]
      ) {
        url += `&min_lat=${city.bbox[0]}&max_lat=${city.bbox[1]}&min_lon=${city.bbox[2]}&max_lon=${city.bbox[3]}`;
      }
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Layer request failed (${res.status})`);
      {
        const data = await res.json();
        if (data.geojson && Array.isArray(data.geojson.features)) {
          setRawLiveGeoJSON(data.geojson);
          if (data.geojson.metadata) {
            setLiveMetadata(data.geojson.metadata);
          }
        }
      }
    } catch (err) {
      console.error('Map layers error:', err);
      setLiveFailed(true);
    } finally {
      setIsLiveRefreshing(false);
    }
  }, [city.name, city.lat, city.lon, city.bbox]);

  useEffect(() => {
    refreshLiveGIS();
  }, [refreshLiveGIS]);

  // Instantly apply yearDelta (2018-2026 animation) in memory with 60fps responsiveness
  const displayedGeoJSON = useMemo(() => {
    const baseSource: GeoJSON.FeatureCollection<GeoJSON.Polygon, SectorProperties> =
      rawLiveGeoJSON ?? { type: 'FeatureCollection', features: [] };
    if (!baseSource || !Array.isArray(baseSource.features)) return baseSource;

    let minLST = Infinity;
    let maxLST = -Infinity;
    baseSource.features.forEach((f: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const val = Number(f.properties.lst ?? 30.0);
      if (val < minLST) minLST = val;
      if (val > maxLST) maxLST = val;
    });

    const lstRange = maxLST - minLST > 1.2 ? maxLST - minLST : 6.0;

    const features = baseSource.features.map((f: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const origLST = Number(f.properties.lst ?? 30.0);
      const adjLST = Number((origLST + yearDelta).toFixed(1));

      const origNDVI = Number(f.properties.ndvi ?? 0.25);
      const adjNDVI = Number(Math.max(0.05, Math.min(0.85, origNDVI + ndviDelta)).toFixed(2));

      const origBDens = Number(f.properties.building_density ?? 0.5);
      const adjBDens = Number(Math.max(0.05, Math.min(0.95, origBDens + bDensDelta)).toFixed(2));

      const origGCover = Number(f.properties.green_cover ?? 0.2);
      const adjGCover = Number(Math.max(0.05, Math.min(0.85, origGCover + ndviDelta * 0.9)).toFixed(2));

      // Dynamic normalized heat intensity anchored to city baseline:
      // When scrubbing backwards in time, temperatures cool down and normHeat drops across the map!
      const normHeat = Math.max(0.0, Math.min(1.0, (adjLST - minLST) / lstRange));

      // Realistic historical risk tier based on adjusted temperature and intensity
      let risk: HeatRisk = 'Low';
      if (normHeat >= 0.80 || adjLST >= 40.0) risk = 'Critical';
      else if (normHeat >= 0.55 || adjLST >= 36.5) risk = 'High';
      else if (normHeat >= 0.30 || adjLST >= 32.5) risk = 'Moderate';
      else risk = 'Low';

      return {
        ...f,
        properties: {
          ...f.properties,
          lst: adjLST,
          ndvi: adjNDVI,
          building_density: adjBDens,
          green_cover: adjGCover,
          heat_intensity: Number(normHeat.toFixed(2)),
          heat_risk: risk,
        },
      };
    });

    return {
      type: 'FeatureCollection' as const,
      features,
    };
  }, [rawLiveGeoJSON, yearDelta, ndviDelta, bDensDelta]);

  const { minTemp, maxTemp } = useMemo(() => {
    if (!displayedGeoJSON?.features || displayedGeoJSON.features.length === 0) {
      return { minTemp: 28, maxTemp: 42 };
    }
    let min = 999;
    let max = -999;
    displayedGeoJSON.features.forEach((f: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const t = f.properties.lst;
      if (t < min) min = t;
      if (t > max) max = t;
    });
    return { minTemp: Number(min.toFixed(1)), maxTemp: Number(max.toFixed(1)) };
  }, [displayedGeoJSON]);

  // Keep inspector modal in sync when scrubbing the year
  useEffect(() => {
    if (activeSector && displayedGeoJSON?.features) {
      const updated = displayedGeoJSON.features.find(
        (f: any) => f.properties.id === activeSector.id // eslint-disable-line @typescript-eslint/no-explicit-any
      );
      if (updated) {
        setActiveSector(updated.properties);
      }
    }
  }, [yearDelta, displayedGeoJSON]);

  // Initialize Mapbox map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const styleUri =
      mapStyle === 'satellite'
        ? 'mapbox://styles/mapbox/satellite-streets-v12'
        : mode === 'dark'
        ? 'mapbox://styles/mapbox/dark-v11'
        : 'mapbox://styles/mapbox/light-v11';

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: styleUri,
      center: [city.lon, city.lat],
      zoom: 12.2,
      pitch: pitch3D,
      bearing: -15,
      attributionControl: false,
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    map.on('load', () => {
      setIsMapLoaded(true);

      // Add 3D terrain and sky if available
      try {
        map.addSource('mapbox-dem', {
          type: 'raster-dem',
          url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
          tileSize: 512,
          maxzoom: 14,
        });
        map.setTerrain({ source: 'mapbox-dem', exaggeration: 1.4 });
      } catch (err) {
        // terrain optional
      }

      // Add GeoJSON Thermal Sectors Source
      const initialData = displayedGeoJSON;
      map.addSource('thermal-sectors', {
        type: 'geojson',
        data: initialData,
      });

      // Layer 1: Ground Surface Heat (LST) Soft Ambient Wash (Subtle, never opaque cardboard tiles)
      map.addLayer({
        id: 'thermal-sectors-fill',
        type: 'fill',
        source: 'thermal-sectors',
        paint: {
          'fill-color': [
            'interpolate',
            ['linear'],
            ['get', 'heat_intensity'],
            0.0, '#2e86ab',
            0.25, '#6fa88a',
            0.5, '#d9a21b',
            0.74, '#e0621f',
            1.0, '#b4232f',
          ],
          'fill-opacity': activeLayers['lst'] ? 0.5 : 0,
        },
      });

      // Layer 2: Greenery & Canopy (NDVI) Vegetation Proxy
      const ndviOpacity = activeLayers['ndvi'] ? ((layerOpacities['ndvi'] ?? 80) / 100) * 0.55 : 0;
      map.addLayer({
        id: 'canopy-ndvi-fill',
        type: 'fill',
        source: 'thermal-sectors',
        paint: {
          'fill-color': [
            'interpolate',
            ['linear'],
            ['get', 'ndvi'],
            0.08, 'rgba(253, 224, 71, 0.20)',
            0.18, '#86efac',
            0.32, '#22c55e',
            0.50, '#15803d',
          ],
          'fill-opacity': ndviOpacity,
        },
      });

      // Layer 3: Built Massing & Urban Morphology Density
      const landUseOpacity = activeLayers['land_use'] ? ((layerOpacities['land_use'] ?? 60) / 100) * 0.50 : 0;
      map.addLayer({
        id: 'landuse-morphology-fill',
        type: 'fill',
        source: 'thermal-sectors',
        paint: {
          'fill-color': [
            'interpolate',
            ['linear'],
            ['get', 'building_density'],
            0.15, '#94a3b8',
            0.45, '#64748b',
            0.70, '#6366f1',
            0.90, '#4338ca',
          ],
          'fill-opacity': landUseOpacity,
        },
      });

      // Layer 4: Priority Heat Risk Hazard Overlay
      map.addLayer({
        id: 'heat-risk-highlight',
        type: 'fill',
        source: 'thermal-sectors',
        paint: {
          'fill-color': [
            'match',
            ['get', 'heat_risk'],
            'Critical', '#b4232f',
            'High', '#e0621f',
            'rgba(0,0,0,0)',
          ],
          'fill-opacity': activeLayers['heat_risk']
            ? [
                'match',
                ['get', 'heat_risk'],
                'Critical', 0.35,
                'High', 0.20,
                0,
              ]
            : 0,
        },
      });

      // Layer 5: Soft Sector Perimeter Hairline (Super subtle reference, NEVER thick harsh fence)
      map.addLayer({
        id: 'thermal-sectors-line',
        type: 'line',
        source: 'thermal-sectors',
        paint: {
          'line-color': '#ffffff',
          'line-width': 1,
          'line-opacity': 0.7,
        },
      });

      // Layer 6: Dynamic Active Sector Highlight Outline (Only selected neighborhood glows)
      map.addLayer({
        id: 'thermal-sector-active-outline',
        type: 'line',
        source: 'thermal-sectors',
        filter: ['==', 'id', ''],
        paint: {
          'line-color': '#0f252b',
          'line-width': 3,
          'line-opacity': 1,
        },
      });

      // 3D Thermal Buildings Extrusion (Matching Digital Twin Reference Images 2 & 4)
      try {
        if (map.getSource('composite') && !map.getLayer('3d-buildings-extrusion')) {
          map.addLayer({
            id: '3d-buildings-extrusion',
            source: 'composite',
            'source-layer': 'building',
            filter: ['==', 'extrude', 'true'],
            type: 'fill-extrusion',
            minzoom: 12.0,
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['get', 'height'],
                0, '#10b981',   // Ground low-rise structures (emerald green)
                12, '#84cc16',  // Low residential (lime)
                28, '#f59e0b',  // Mid-rise commercial (amber)
                50, '#ea580c',  // High-rise core (orange)
                85, '#ef4444'   // Skyscrapers & dense towers (crimson red)
              ],
              'fill-extrusion-height': [
                'interpolate',
                ['linear'],
                ['zoom'],
                12.0, 0,
                14.0, ['get', 'height']
              ],
              'fill-extrusion-base': ['get', 'min_height'],
              'fill-extrusion-opacity': vizPreset === 'buildings' ? 0.95 : (activeLayers['land_use'] ? 0.85 : 0.65),
              'fill-extrusion-vertical-gradient': true,
            },
          });
        }
      } catch (err) {
        // Non-blocking if vector style doesn't expose composite building layer
      }

      // Thermal Arterial Corridors & Road Heat Radiance (Matching Digital Twin Reference Image 3)
      try {
        if (map.getSource('composite')) {
          if (!map.getLayer('thermal-roads-glow')) {
            map.addLayer({
              id: 'thermal-roads-glow',
              source: 'composite',
              'source-layer': 'road',
              filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'street'],
              type: 'line',
              paint: {
                'line-color': [
                  'match',
                  ['get', 'class'],
                  ['motorway', 'trunk'], '#ff2a00',
                  ['primary'], '#ff6b00',
                  ['secondary'], '#f59e0b',
                  '#fbbf24'
                ],
                'line-width': [
                  'interpolate', ['linear'], ['zoom'],
                  10, 1.2,
                  13, 3.8,
                  16, 8.0
                ],
                'line-blur': 2.2,
                'line-opacity': vizPreset === 'roads' ? 0.95 : 0.50,
              },
            });
          }

          if (!map.getLayer('thermal-roads-core')) {
            map.addLayer({
              id: 'thermal-roads-core',
              source: 'composite',
              'source-layer': 'road',
              filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary'],
              type: 'line',
              paint: {
                'line-color': '#fff7c2',
                'line-width': [
                  'interpolate', ['linear'], ['zoom'],
                  10, 0.6,
                  13, 1.5,
                  16, 3.0
                ],
                'line-opacity': vizPreset === 'roads' ? 0.95 : 0.60,
              },
            });
          }
        }
      } catch (err) {
        // Non-blocking
      }

      // Universal Sector Hover & Click Inspectors across all active fill layers
      const interactiveLayers = [
        'thermal-sectors-fill',
        'canopy-ndvi-fill',
        'landuse-morphology-fill',
        'heat-risk-highlight',
      ];

      interactiveLayers.forEach((layerId) => {
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = '';
        });
        map.on('click', layerId, (e) => {
          if (!e.features || !e.features[0]) return;
          const props = e.features[0].properties as SectorProperties;
          if (props) {
            setActiveSector({
              ...props,
              primary_factors: Array.isArray(props.primary_factors)
                ? props.primary_factors
                : typeof props.primary_factors === 'string'
                ? JSON.parse(props.primary_factors)
                : [],
            });
          }
        });
      });
    });

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      setIsMapLoaded(false);
    };
  }, [mapStyle, mode]); // re-init when the basemap or theme changes

  // Update center or fitBounds when city changes
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    if (
      city.bbox &&
      city.bbox.length === 4 &&
      city.bbox[1] > city.bbox[0] &&
      city.bbox[3] > city.bbox[2]
    ) {
      map.fitBounds(
        [
          [city.bbox[2], city.bbox[0]],
          [city.bbox[3], city.bbox[1]],
        ],
        {
          padding: 60,
          duration: 1800,
          pitch: pitch3D,
          maxZoom: 15.5,
        }
      );
    } else {
      map.flyTo({
        center: [city.lon, city.lat],
        zoom: 12.4,
        pitch: pitch3D,
        bearing: -15,
        duration: 2200,
        essential: true,
      });
    }
  }, [city.lat, city.lon, city.bbox, pitch3D]);

  // Update GeoJSON source data when city, live data, or year changes
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;
    const source = mapRef.current.getSource('thermal-sectors') as mapboxgl.GeoJSONSource;
    if (source && displayedGeoJSON) {
      source.setData(displayedGeoJSON);
    }
  }, [displayedGeoJSON, isMapLoaded]);

  // Highlight active selected sector outline dynamically
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;
    const map = mapRef.current;
    if (map.getLayer('thermal-sector-active-outline')) {
      map.setFilter('thermal-sector-active-outline', [
        '==',
        'id',
        activeSector ? activeSector.id : '',
      ]);
    }
  }, [activeSector, isMapLoaded]);

  // Update layer opacities dynamically without reloading map
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;
    const map = mapRef.current;

    // 1. Soft Sector Fill (Subtle background wash)
    if (map.getLayer('thermal-sectors-fill')) {
      map.setPaintProperty(
        'thermal-sectors-fill',
        'fill-opacity',
        activeLayers['lst'] ? (vizPreset === 'roads' ? 0.1 : vizPreset === 'buildings' ? 0.25 : 0.5) : 0
      );
    }

    // 2. Greenery & Canopy (NDVI)
    const ndviOpacity = activeLayers['ndvi'] ? ((layerOpacities['ndvi'] ?? 80) / 100) * 0.55 : 0;
    if (map.getLayer('canopy-ndvi-fill')) {
      map.setPaintProperty('canopy-ndvi-fill', 'fill-opacity', ndviOpacity);
    }

    // 3. Buildings & Roads (Land Use Morphology)
    const landUseOpacity = activeLayers['land_use'] ? ((layerOpacities['land_use'] ?? 60) / 100) * 0.50 : 0;
    if (map.getLayer('landuse-morphology-fill')) {
      map.setPaintProperty('landuse-morphology-fill', 'fill-opacity', landUseOpacity);
    }
    if (map.getLayer('3d-buildings-extrusion')) {
      map.setPaintProperty(
        '3d-buildings-extrusion',
        'fill-extrusion-opacity',
        vizPreset === 'buildings' ? 0.95 : (activeLayers['land_use'] ? 0.80 : 0.40)
      );
    }

    // Thermal Road Radiance
    if (map.getLayer('thermal-roads-glow')) {
      map.setPaintProperty(
        'thermal-roads-glow',
        'line-opacity',
        vizPreset === 'roads' ? 0.95 : (activeLayers['land_use'] ? 0.50 : 0.15)
      );
    }
    if (map.getLayer('thermal-roads-core')) {
      map.setPaintProperty(
        'thermal-roads-core',
        'line-opacity',
        vizPreset === 'roads' ? 0.95 : (activeLayers['land_use'] ? 0.60 : 0.20)
      );
    }

    // 4. Priority Heat Risk Hazard Overlay
    if (map.getLayer('heat-risk-highlight')) {
      map.setPaintProperty(
        'heat-risk-highlight',
        'fill-opacity',
        activeLayers['heat_risk']
          ? [
              'match',
              ['get', 'heat_risk'],
              'Critical', 0.35,
              'High', 0.20,
              0,
            ]
          : 0
      );
    }
  }, [activeLayers, layerOpacities, isMapLoaded, vizPreset]);

  // Update real-time 3D sensor pin beacons on the map (Only active in Dual-Zone Sensors mode)
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;
    const map = mapRef.current;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Only display sensor pin beacons in Dual-Zone Sensors mode to keep the map neat & clean
    if (vizPreset !== 'dual_sensors' || !displayedGeoJSON?.features || displayedGeoJSON.features.length === 0) {
      return;
    }

    const features = displayedGeoJSON.features;
    const coolest = features.reduce((min, f) => (f.properties.lst < min.properties.lst ? f : min), features[0]);
    const hottest = features.reduce((max, f) => (f.properties.lst > max.properties.lst ? f : max), features[0]);
    const transit = features.reduce((max, f) => (f.properties.building_density > max.properties.building_density ? f : max), features[0]);

    const beaconList = [
      { feature: coolest, label: 'Coolest', dotBg: 'bg-heat-low' },
      { feature: hottest, label: 'Hottest', dotBg: 'bg-heat-critical' },
      ...(transit.properties.id !== hottest.properties.id && transit.properties.id !== coolest.properties.id
        ? [{ feature: transit, label: 'Most built-up', dotBg: 'bg-heat-moderate' }]
        : []),
    ];

    beaconList.forEach(({ feature, label, dotBg }) => {
      const el = document.createElement('div');
      el.className = 'flex flex-col items-center cursor-pointer select-none';
      el.innerHTML = `
        <span class="h-3.5 w-3.5 rounded-full ${dotBg} border-2 border-white shadow-lg"></span>
        <span class="mt-1 whitespace-nowrap rounded-md bg-gray-950 px-2 py-0.5 text-xs text-white shadow-lg"><strong>${feature.properties.lst}°C</strong> ${label}</span>
      `;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setActiveSector(feature.properties);
        map.easeTo({
          center: [feature.properties.lon, feature.properties.lat],
          zoom: 14.5,
          duration: 800,
        });
      });

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([feature.properties.lon, feature.properties.lat])
        .addTo(map);

      markersRef.current.push(marker);
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
    };
  }, [isMapLoaded, displayedGeoJSON, vizPreset]);

  // Handle Preset Mode switching matching the 4 reference image styles
  const handleSelectPreset = (preset: VizPreset) => {
    setVizPreset(preset);
    if (!mapRef.current) return;
    const map = mapRef.current;

    if (preset === 'canopy') {
      setPitch3D(48);
      map.easeTo({
        center: [city.lon, city.lat],
        zoom: 12.6,
        pitch: 48,
        bearing: -15,
        duration: 1200,
      });
    } else if (preset === 'buildings') {
      setPitch3D(62);
      map.easeTo({
        center: [city.lon, city.lat],
        zoom: 15.2,
        pitch: 62,
        bearing: -32,
        duration: 1400,
      });
    } else if (preset === 'roads') {
      setMapStyle('streets');
      setPitch3D(35);
      map.easeTo({
        center: [city.lon, city.lat],
        zoom: 13.0,
        pitch: 35,
        bearing: -5,
        duration: 1200,
      });
    } else if (preset === 'dual_sensors') {
      setPitch3D(45);
      setShowSensorBeacons(true);
      map.easeTo({
        center: [city.lon, city.lat],
        zoom: 12.8,
        pitch: 45,
        bearing: 0,
        duration: 1200,
      });
    }
  };

  // Controls Handlers
  const handleZoomIn = () => mapRef.current?.zoomIn({ duration: 300 });
  const handleZoomOut = () => mapRef.current?.zoomOut({ duration: 300 });
  const handleResetBearing = () => mapRef.current?.resetNorthPitch({ duration: 800 });
  const handleToggle3D = () => {
    const nextPitch = pitch3D === 0 ? 55 : 0;
    setPitch3D(nextPitch);
    mapRef.current?.easeTo({ pitch: nextPitch, duration: 800 });
  };
  const handleFitBounds = () => {
    if (
      city.bbox &&
      city.bbox.length === 4 &&
      city.bbox[1] > city.bbox[0] &&
      city.bbox[3] > city.bbox[2]
    ) {
      mapRef.current?.fitBounds(
        [
          [city.bbox[2], city.bbox[0]],
          [city.bbox[3], city.bbox[1]],
        ],
        {
          padding: 60,
          duration: 1200,
          pitch: pitch3D,
          maxZoom: 15.5,
        }
      );
    } else {
      mapRef.current?.flyTo({
        center: [city.lon, city.lat],
        zoom: 12.2,
        pitch: pitch3D,
        duration: 1200,
      });
    }
  };

  const floating = 'panel pointer-events-auto shadow-lg';
  const VIEW_MODES: { id: VizPreset; label: string; icon: typeof MapPin }[] = [
    { id: 'canopy', label: 'Surface', icon: Layers },
    { id: 'buildings', label: 'Buildings', icon: Building },
    { id: 'roads', label: 'Roads', icon: Route },
    { id: 'dual_sensors', label: 'Extremes', icon: MapPin },
  ];
  const legends = [
    activeLayers['lst'] && rawLiveGeoJSON && { id: 'lst', label: 'Ground heat', ramp: 'heat-ramp', from: `${minTemp}°C`, to: `${maxTemp}°C` },
    activeLayers['ndvi'] && { id: 'ndvi', label: 'Greenery index', ramp: 'bg-gradient-to-r from-lime-200 to-emerald-800', from: 'Sparse', to: 'Dense' },
    activeLayers['land_use'] && { id: 'land_use', label: 'Built-up density', ramp: 'bg-gradient-to-r from-slate-300 to-indigo-700', from: 'Low', to: 'High' },
  ].filter(Boolean) as { id: string; label: string; ramp: string; from: string; to: string }[];
  const sectorCount = displayedGeoJSON.features.length;

  return (
    <div className="relative h-full w-full min-w-0 flex-1 overflow-hidden bg-gray-100 dark:bg-gray-950" aria-label="City heat map">
      <div ref={mapContainerRef} className="absolute inset-0 h-full w-full" />

      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        <div className={`${floating} flex items-center gap-4 py-1.5 pl-4 pr-1.5`}>
          {liveMetadata?.ambient_temp !== undefined && (
            <p className="text-xs">Air <strong className="display ml-1 text-base text-gray-900 dark:text-white">{liveMetadata.ambient_temp}°C</strong></p>
          )}
          {liveMetadata?.skin_temp !== undefined && (
            <p className="text-xs">Surface <strong className="display ml-1 text-base text-gray-900 dark:text-white">{liveMetadata.skin_temp}°C</strong></p>
          )}
          {liveMetadata?.ambient_temp === undefined && <p className="text-xs">{isLiveRefreshing ? 'Loading readings' : 'No readings'}</p>}
          <button onClick={refreshLiveGIS} disabled={isLiveRefreshing} className="btn btn-ghost btn-icon h-8 w-8" aria-label="Refresh readings" title="Refresh readings">
            <RefreshCw className={`h-4 w-4 ${isLiveRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <div className={`${floating} flex gap-0.5 p-1`} role="group" aria-label="Map view">
            {VIEW_MODES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => handleSelectPreset(id)}
                aria-pressed={vizPreset === id}
                title={label}
                className={`btn h-8 px-2.5 ${vizPreset === id ? 'btn-primary' : 'btn-ghost'}`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden xl:inline">{label}</span>
              </button>
            ))}
          </div>
          <div className={`${floating} flex gap-0.5 p-1`}>
            <button onClick={() => setMapStyle((v) => (v === 'satellite' ? 'streets' : 'satellite'))} aria-pressed={mapStyle === 'satellite'} className={`btn h-8 px-2.5 ${mapStyle === 'satellite' ? 'btn-primary' : 'btn-ghost'}`} title="Satellite imagery">
              <Globe2 className="h-4 w-4" />
              <span className="hidden xl:inline">Satellite</span>
            </button>
            <button onClick={() => setIsAlertModalOpen(true)} className="btn btn-ghost h-8 px-2.5" title="Draft heat alert">
              <MessageSquare className="h-4 w-4" />
              <span className="hidden xl:inline">Heat alert</span>
            </button>
          </div>
        </div>
      </div>

      {(liveFailed || (isLiveRefreshing && sectorCount === 0)) && (
        <div className={`${floating} absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 whitespace-nowrap px-4 py-3`} role="status">
          {isLiveRefreshing ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin text-primary" />
              Loading heat layers
            </>
          ) : (
            <>
              <TriangleAlert className="h-4 w-4 text-error" />
              Heat layers did not load.
              <button onClick={refreshLiveGIS} className="btn btn-secondary h-8">Try again</button>
            </>
          )}
        </div>
      )}

      <div className={`${floating} absolute right-3 top-[4.25rem] z-20 flex flex-col p-1 max-md:top-28`}>
        {[
          { label: 'Zoom in', icon: Plus, onClick: handleZoomIn },
          { label: 'Zoom out', icon: Minus, onClick: handleZoomOut },
          { label: pitch3D === 0 ? 'Tilt the map' : 'Flatten the map', icon: Rotate3d, onClick: handleToggle3D },
          { label: 'Point north', icon: Compass, onClick: handleResetBearing },
          { label: 'Recentre', icon: Maximize2, onClick: handleFitBounds },
        ].map(({ label, icon: Icon, onClick }) => (
          <button key={label} onClick={onClick} aria-label={label} title={label} className="btn btn-ghost btn-icon h-8 w-8">
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>

      {!isTimeSliderActive && (
        <div className={`${floating} absolute bottom-8 right-3 z-20 w-44 max-w-[45vw] p-3 sm:w-60 sm:max-w-[70vw]`}>
          <button onClick={() => setIsLegendCollapsed((v) => !v)} aria-expanded={!isLegendCollapsed} className="flex w-full items-center justify-between text-[13px] font-semibold text-gray-900 dark:text-white">
            Legend
            {isLegendCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {!isLegendCollapsed && (
            <div className="mt-3 space-y-3">
              {legends.map((l) => (
                <div key={l.id}>
                  <p className="mb-1 text-xs text-gray-700 dark:text-gray-200">{l.label}</p>
                  <div className={`h-2 rounded-sm ${l.ramp}`} />
                  <div className="mt-0.5 flex justify-between text-[11px]">
                    <span>{l.from}</span>
                    <span>{l.to}</span>
                  </div>
                </div>
              ))}
              {activeLayers['heat_risk'] && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                  {(['Low', 'Moderate', 'High', 'Critical'] as const).map((level) => (
                    <span key={level} className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: RISK_COLOR[level] }} />
                      {level}
                    </span>
                  ))}
                </div>
              )}
              {legends.length === 0 && !activeLayers['heat_risk'] && <p className="text-xs">Turn on a layer in the side menu.</p>}
              {sectorCount > 0 && <p className="border-t border-border pt-2 text-[11px]">{sectorCount} sectors. Click one for details.</p>}
            </div>
          )}
        </div>
      )}

      {!isTimeSliderActive && onToggleTimeSlider && (
        <button onClick={onToggleTimeSlider} className={`${floating} btn btn-secondary absolute bottom-8 left-3 z-20`}>
          <Clock className="h-4 w-4 text-primary" />
          Trends 2018 to 2026
        </button>
      )}

      {activeSector && (
        <section aria-label={activeSector.name} className={`${floating} absolute bottom-20 left-3 z-30 max-h-[calc(100%-10rem)] w-80 max-w-[calc(100%-1.5rem)] overflow-y-auto p-4 shadow-2xl`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px]">{activeSector.name}</h2>
              <div className="mt-1.5"><RiskTag level={activeSector.heat_risk} suffix={selectedYear < 2026 ? ' risk, modelled' : ' risk'} /></div>
            </div>
            <button onClick={() => setActiveSector(null)} className="btn btn-ghost btn-icon h-8 w-8" aria-label="Close sector details">
              <X className="h-4 w-4" />
            </button>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
            {[
              ['Ground heat', `${activeSector.lst}°C`],
              ['Greenery index', activeSector.ndvi],
              ['Building cover', `${Math.round(activeSector.building_density * 100)}%`],
              ['Heat hazard', activeSector.heat_hazard_index === undefined ? 'n/a' : `${Math.round(activeSector.heat_hazard_index * 100)}%`],
              ['Population exposure', activeSector.vulnerability_index === undefined ? 'n/a' : `${Math.round(activeSector.vulnerability_index * 100)}%`],
              ['Data quality', activeSector.data_quality_score === undefined ? 'n/a' : `${activeSector.data_quality_score} of 100`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs">{label}</dt>
                <dd className="display text-lg text-gray-900 dark:text-white">{value}</dd>
              </div>
            ))}
          </dl>
          {activeSector.primary_factors.length > 0 && (
            <>
              <h3 className="mt-4 border-t border-border pt-3 text-[13px]">Why it is hot</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-gray-700 dark:text-gray-200">
                {activeSector.primary_factors.map((factor) => (
                  <li key={factor}>{factor}</li>
                ))}
              </ul>
            </>
          )}
          <button onClick={() => setIsAlertModalOpen(true)} className="btn btn-primary mt-4 w-full">
            <MessageSquare className="h-4 w-4" />
            Draft alert for this sector
          </button>
        </section>
      )}

      <AirQualityLayer
        map={mapRef.current}
        isMapLoaded={isMapLoaded}
        isVisible={!!activeLayers['no2']}
        opacity={layerOpacities['no2'] ?? 80}
        airQualityData={airQualityData}
        hotspotData={hotspotData}
        isLoading={isAQLoading}
      />

      <HeatAlertBroadcastModal
        isOpen={isAlertModalOpen}
        onClose={() => setIsAlertModalOpen(false)}
        city={city}
        sectorName={activeSector?.name}
        currentTemp={activeSector?.lst ?? liveMetadata?.skin_temp ?? maxTemp}
        heatRisk={activeSector?.heat_risk ?? 'High'}
      />
    </div>
  );
}
