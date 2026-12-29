import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import Globe, { type GlobeInstance } from 'globe.gl';
import { AmbientLight, Color, DirectionalLight, MeshPhongMaterial, PerspectiveCamera } from 'three';
import { Bone, Rocket, Skull } from 'lucide-react';
import { Starfield } from './Starfield';
import { CATEGORY_BY_ID } from '../lib/categories';
import { categoryColor, tokenRgba } from '../lib/color';
import { eventDateLabel } from '../lib/dates';
import { markerEffect } from '../lib/effects';
import { countryName, loadCountryFeatures } from '../lib/geo';
import { impactMetrics, migrationFlows } from '../lib/impact';
import {
  buildHighlights,
  buildMarkers,
  type CountryHighlight,
  type ViewCenter,
} from '../lib/scene';
import type { GeoFeature, HistoricalEvent, MarkerGroup } from '../types';

const HOME_POV = { lat: 24, lng: 14, altitude: 2.75 };
const CENTER_ALTITUDE = 2.65;
const FOCUS_ALTITUDE = 2.08;

interface GlobeSceneProps {
  events: HistoricalEvent[];
  selectedEvent: HistoricalEvent | null;
  autoRotate: boolean;
  reducedMotion: boolean;
  resetSignal: number;
  viewCenter: ViewCenter | null;
  viewKey: string;
  onSelectMarker: (event: HistoricalEvent) => void;
}

interface LabelRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface MigrationArc {
  key: string;
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  color: string;
  delay: number;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** "Moscow, Russia" becomes city "Moscow", region "Russia"; a lone place keeps its name. */
function placeParts(place: string): { city: string; region: string } {
  const comma = place.indexOf(',');
  if (comma === -1) return { city: place.trim(), region: '' };
  return {
    city: place.slice(0, comma).trim(),
    region: place.slice(comma + 1).trim(),
  };
}

function markerTooltip(marker: MarkerGroup): string {
  const meta = CATEGORY_BY_ID[marker.top.category];
  const extra =
    marker.count > 1
      ? `<span class="globe-tip__more">${marker.count} events at this place</span>`
      : '';
  const toll = impactMetrics(marker.top)[0];
  const tollLine = toll
    ? `<span class="globe-tip__toll">${escapeHtml(toll.label)}: ${escapeHtml(toll.value)}</span>`
    : '';
  return `
    <div class="globe-tip">
      <span class="globe-tip__meta"><i style="background: var(--cat-${marker.top.category})"></i>${escapeHtml(
        meta.fullLabel
      )}</span>
      <strong class="globe-tip__title">${escapeHtml(marker.top.title)}</strong>
      <span class="globe-tip__meta">${escapeHtml(eventDateLabel(marker.top))}, ${escapeHtml(
        marker.top.place
      )}</span>
      ${tollLine}
      ${extra}
      <span class="globe-tip__hint">Click to open details</span>
    </div>`;
}

function countryTooltip(feature: GeoFeature, info: CountryHighlight | undefined): string {
  const name = feature.iso3 ? countryName(feature.iso3) : feature.properties?.name ?? 'Country';
  if (!info) {
    return `
      <div class="globe-tip">
        <strong class="globe-tip__title">${escapeHtml(name)}</strong>
        <span class="globe-tip__meta">No recorded event active in this year</span>
      </div>`;
  }
  const meta = CATEGORY_BY_ID[info.category];
  const count = info.count;
  return `
    <div class="globe-tip">
      <span class="globe-tip__meta"><i style="background: var(--cat-${info.category})"></i>${escapeHtml(
        meta.fullLabel
      )}</span>
      <strong class="globe-tip__title">${escapeHtml(name)}</strong>
      <span class="globe-tip__meta">${count} active ${count === 1 ? 'event' : 'events'} connected to this country</span>
      <span class="globe-tip__more">Leading event: ${escapeHtml(info.top.title)}</span>
      <span class="globe-tip__hint">Click the country to open the leading event</span>
    </div>`;
}

export function GlobeScene({
  events,
  selectedEvent,
  autoRotate,
  reducedMotion,
  resetSignal,
  viewCenter,
  viewKey,
  onSelectMarker,
}: GlobeSceneProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const labelsRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<GlobeInstance | null>(null);
  const selectRef = useRef(onSelectMarker);
  selectRef.current = onSelectMarker;

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const selectedRef = useRef(selectedEvent);
  selectedRef.current = selectedEvent;
  const viewCenterRef = useRef(viewCenter);
  viewCenterRef.current = viewCenter;

  // Kapsule instances are callable functions; keep the globe inside an object so React
  // never mistakes it for a state-updater function.
  const [globeBox, setGlobeBox] = useState<{ instance: GlobeInstance } | null>(null);
  const globe = globeBox?.instance ?? null;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [features, setFeatures] = useState<GeoFeature[]>([]);

  const highlights = useMemo(() => buildHighlights(events), [events]);
  const highlightsRef = useRef(highlights);
  highlightsRef.current = highlights;
  const markers = useMemo(
    () => buildMarkers(events, selectedEvent?.id ?? null),
    [events, selectedEvent?.id]
  );
  const selectedMarker = useMemo(
    () => (selectedEvent ? markers.find((marker) => marker.selected) ?? null : null),
    [markers, selectedEvent]
  );
  const migrationArcs = useMemo(() => {
    const arcs: MigrationArc[] = [];
    for (const event of events) {
      for (const flow of migrationFlows(event)) {
        arcs.push({
          key: `${event.id}-${arcs.length}`,
          fromLat: flow.from[0],
          fromLng: flow.from[1],
          toLat: flow.to[0],
          toLng: flow.to[1],
          color: categoryColor('migration', 0.96),
          delay: (arcs.length % 8) * 0.16,
        });
      }
    }
    return arcs;
  }, [events]);

  // Country outlines load separately so a missing network request never blocks the globe.
  useEffect(() => {
    let cancelled = false;
    loadCountryFeatures()
      .then((result) => {
        if (!cancelled) setFeatures(result);
      })
      .catch(() => {
        if (!cancelled) setFeatures([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Boot the WebGL scene once its main texture is available.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let globeInstance: GlobeInstance | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const boot = () => {
      if (cancelled || !hostRef.current) return;
      try {
        const instance = new Globe(host, {
          rendererConfig: { antialias: true, alpha: true, powerPreference: 'high-performance' },
          animateIn: false,
        });
        globeInstance = instance;
        globeRef.current = instance;
        const rect = host.getBoundingClientRect();
        instance
          .width(Math.max(1, rect.width))
          .height(Math.max(1, rect.height))
          .backgroundColor('rgba(0,0,0,0)')
          .globeImageUrl('/textures/earth-blue-marble.jpg')
          .bumpImageUrl('/textures/earth-topology.png')
          .showAtmosphere(true)
          .atmosphereColor(tokenRgba('--globe-atmosphere'))
          .atmosphereAltitude(0.18)
          .showPointerCursor((type, data) => {
            if (type === 'point') return true;
            if (type !== 'polygon' || !data) return false;
            const iso3 = (data as GeoFeature).iso3;
            return Boolean(iso3 && highlightsRef.current.has(iso3));
          })
          .pointsMerge(false)
          .pointLat('lat')
          .pointLng('lng')
          .pointResolution(14)
          .pointLabel((marker) => markerTooltip(marker as MarkerGroup))
          .onPointClick((marker) => {
            selectRef.current((marker as MarkerGroup).top);
          })
          .ringsData([])
          .ringLat('lat')
          .ringLng('lng')
          .ringResolution(64)
          .ringAltitude(0.009)
          .ringMaxRadius('maxR')
          .ringPropagationSpeed('speed')
          .ringRepeatPeriod('period')
          .ringColor((ring: object) => (ring as MarkerGroup & { ringColors: string[] }).ringColors)
          .arcsData([])
          .arcStartLat('fromLat')
          .arcStartLng('fromLng')
          .arcEndLat('toLat')
          .arcEndLng('toLng')
          .arcColor('color')
          .arcAltitudeAutoScale(0.85)
          .arcStroke(0.7)
          .arcDashLength(0.42)
          .arcDashGap(1.0)
          .arcDashInitialGap('delay')
          .arcDashAnimateTime(3800)
          .arcsTransitionDuration(0)
          .polygonAltitude(0.004)
          .polygonCapColor(() => 'rgba(0,0,0,0)')
          .polygonSideColor(() => 'rgba(0,0,0,0)')
          .polygonStrokeColor(() => tokenRgba('--globe-border', 0.5))
          .polygonLabel((feature) => countryTooltip(feature as GeoFeature, undefined))
          .onPolygonClick((polygon) => {
            const geo = polygon as GeoFeature;
            const info = geo.iso3 ? highlightsRef.current.get(geo.iso3) : undefined;
            if (info) selectRef.current(info.top);
          })
          .polygonsData([]);

        const camera = instance.camera() as PerspectiveCamera;
        camera.fov = 34;
        camera.updateProjectionMatrix();

        const material = instance.globeMaterial() as MeshPhongMaterial;
        material.shininess = 7;
        material.specular = new Color(tokenRgba('--globe-specular'));
        material.needsUpdate = true;

        const ambient = new AmbientLight(new Color(tokenRgba('--globe-ambient')), 1.35);
        const sun = new DirectionalLight(new Color(tokenRgba('--globe-sun')), 2.2);
        sun.position.set(-150, 80, 150);
        instance.lights([ambient, sun]);

        const controls = instance.controls();
        controls.enableDamping = true;
        controls.dampingFactor = 0.09;
        controls.rotateSpeed = 0.55;
        controls.zoomSpeed = 0.7;
        controls.enablePan = false;
        controls.minDistance = 165;
        controls.maxDistance = 540;
        controls.autoRotateSpeed = 0.34;
        controls.autoRotate = autoRotateRef.current && !selectedRef.current;
        instance.pointOfView(HOME_POV, 0);

        const resize = () => {
          const box = host.getBoundingClientRect();
          if (box.width > 0 && box.height > 0) instance.width(box.width).height(box.height);
        };
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
        resize();
        setGlobeBox({ instance });
        setStatus('ready');
      } catch (error) {
        setStatus('error');
        setErrorMessage(
          error instanceof Error ? error.message : 'WebGL could not start in this browser.'
        );
      }
    };

    setStatus('loading');
    const preload = new Image();
    preload.onload = boot;
    preload.onerror = () => {
      if (!cancelled) {
        setStatus('error');
        setErrorMessage('The Earth texture could not be loaded.');
      }
    };
    preload.src = '/textures/earth-blue-marble.jpg';

    return () => {
      cancelled = true;
      preload.onload = null;
      preload.onerror = null;
      resizeObserver?.disconnect();
      const instance = globeInstance as (GlobeInstance & { _destructor?: () => void }) | null;
      if (instance) {
        try {
          instance._destructor?.();
        } catch {
          // The renderer may already be gone when a tab closes.
        }
      }
      if (globeRef.current === instance) globeRef.current = null;
      setGlobeBox(null);
    };
  }, []);

  // The political map: every country outline stays visible, active countries are raised and filled.
  useEffect(() => {
    if (!globe) return;
    const selectedIso = new Set(selectedEvent?.iso3 ?? []);
    const selectedCategory = selectedEvent?.category;
    // Countries of the open event take its colour so the fill agrees with the pin and panel row.
    const highlightFor = (feature: GeoFeature): CountryHighlight | undefined => {
      const iso3 = feature.iso3;
      if (!iso3) return undefined;
      if (selectedEvent && selectedCategory && selectedIso.has(iso3)) {
        return {
          category: selectedCategory,
          top: selectedEvent,
          count: highlights.get(iso3)?.count ?? 1,
        };
      }
      return highlights.get(iso3);
    };

    globe
      .polygonLabel((feature) => countryTooltip(feature as GeoFeature, highlightFor(feature as GeoFeature)))
      .polygonAltitude((feature) => {
        const geo = feature as GeoFeature;
        const iso3 = geo.iso3;
        if (!iso3 || !highlights.has(iso3)) return 0.004;
        return selectedIso.has(iso3) ? 0.017 : 0.011;
      })
      .polygonCapColor((feature) => {
        const geo = feature as GeoFeature;
        const info = highlightFor(geo);
        if (!info) return 'rgba(0,0,0,0)';
        const isSelected = Boolean(geo.iso3 && selectedIso.has(geo.iso3));
        return categoryColor(info.category, isSelected ? 0.4 : 0.27);
      })
      .polygonSideColor((feature) => {
        const geo = feature as GeoFeature;
        const info = highlightFor(geo);
        if (!info) return 'rgba(0,0,0,0)';
        const isSelected = Boolean(geo.iso3 && selectedIso.has(geo.iso3));
        return categoryColor(info.category, isSelected ? 0.2 : 0.15);
      })
      .polygonStrokeColor((feature) => {
        const geo = feature as GeoFeature;
        const info = highlightFor(geo);
        if (info) return categoryColor(info.category, 0.95);
        return tokenRgba('--globe-border', 0.5);
      })
      .polygonsData(features);
  }, [globe, features, highlights, selectedEvent]);

  // Markers.
  useEffect(() => {
    if (!globe) return;
    globe
      .pointsTransitionDuration(reducedMotion ? 0 : 320)
      .pointRadius((marker) => {
        const item = marker as MarkerGroup;
        if (item.selected) return 1.35;
        if (item.importance === 3) return 0.95;
        if (item.importance === 2) return 0.74;
        return 0.6;
      })
      .pointAltitude((marker) => {
        const item = marker as MarkerGroup;
        if (item.selected) return 0.05;
        if (item.importance === 3) return 0.032;
        if (item.importance === 2) return 0.022;
        return 0.016;
      })
      .pointColor((marker) => (marker as MarkerGroup).color)
      .pointsData(markers);
  }, [globe, markers, reducedMotion]);

  // Migration routes: moving dashes travel from origin to destination (solid and still under reduced motion).
  useEffect(() => {
    if (!globe) return;
    globe
      .arcsTransitionDuration(0)
      .arcDashLength(reducedMotion ? 1 : 0.42)
      .arcDashGap(reducedMotion ? 0 : 1.0)
      .arcDashAnimateTime(reducedMotion ? 0 : 3200)
      .arcsData(migrationArcs);
  }, [globe, migrationArcs, reducedMotion]);

  // Ripple rings under every landmark marker and the open event.
  useEffect(() => {
    if (!globe) return;
    if (reducedMotion) {
      globe.ringsData([]);
      return;
    }
    // No year in the dataset has more than nine landmark marker groups, so every landmark gets a ring.
    const strongest = markers.filter((marker) => marker.importance === 3).slice(0, 10);
    const withSelected = selectedMarker
      ? [selectedMarker, ...strongest.filter((marker) => marker.key !== selectedMarker.key)]
      : strongest;
    const rings = withSelected.slice(0, 11).map((marker) => ({
      ...marker,
      maxR: marker.selected ? 4.4 : marker.importance === 3 ? 3.4 : 2.6,
      speed: marker.selected ? 1.5 : 1.15,
      period: marker.selected ? 1700 : 2600,
      ringColors: [
        categoryColor(marker.top.category, 0),
        categoryColor(marker.top.category, 0.62),
        categoryColor(marker.top.category, 0),
      ],
    }));
    globe.ringsData(rings);
  }, [globe, markers, selectedMarker, reducedMotion]);

  // City labels: one named pin per active place, placed on screen with collision avoidance.
  useEffect(() => {
    const overlay = labelsRef.current;
    if (!globe || !overlay) return;
    const markerByKey = new Map(markers.map((marker) => [marker.key, marker]));
    const controls = globe.controls();
    let frame = 0;

    const layout = () => {
      frame = 0;
      const box = overlay.getBoundingClientRect();
      const width = box.width;
      const height = box.height;
      if (width < 10 || height < 10) return;

      const camera = globe.camera();
      const cameraPosition = camera.position;
      const cameraDistance = Math.hypot(cameraPosition.x, cameraPosition.y, cameraPosition.z) || 1;
      const globeRadius = globe.getGlobeRadius();
      const horizon = globeRadius / cameraDistance + 0.025;
      const placed: LabelRect[] = [];

      const anchors = [...overlay.querySelectorAll<HTMLElement>('.globe-label-anchor')]
        .map((element) => ({ element, marker: markerByKey.get(element.dataset.markerKey ?? '') }))
        .filter((entry): entry is { element: HTMLElement; marker: MarkerGroup } => Boolean(entry.marker))
        .sort(
          (a, b) =>
            Number(b.marker.selected) - Number(a.marker.selected) ||
            b.marker.importance - a.marker.importance ||
            b.marker.count - a.marker.count
        );

      for (const { element, marker } of anchors) {
        // War anchors also hold a fire effect before the label, so select the label explicitly.
        const label = element.querySelector<HTMLElement>('.globe-label, .globe-pin__card');
        if (!label) continue;

        const lat = (marker.lat * Math.PI) / 180;
        const lng = (marker.lng * Math.PI) / 180;
        // Matches three-globe's polar-to-cartesian mapping: x = cos(lat) sin(lng), z = cos(lat) cos(lng).
        const facing =
          (Math.cos(lat) * Math.sin(lng) * cameraPosition.x +
            Math.sin(lat) * cameraPosition.y +
            Math.cos(lat) * Math.cos(lng) * cameraPosition.z) /
          cameraDistance;
        if (facing < horizon) {
          element.style.opacity = '0';
          continue;
        }

        const point = globe.getScreenCoords(marker.lat, marker.lng, 0.045);
        // Position the anchor first so a war marker's flames keep burning even if its label is tucked away.
        element.style.transform = `translate3d(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px, 0)`;
        element.style.opacity = '1';
        const labelWidth = label.offsetWidth;
        const labelHeight = label.offsetHeight;
        if (!labelWidth || !labelHeight) {
          label.style.opacity = '0';
          continue;
        }

        // Try the right side first, then left, above and below, with diagonal fallbacks.
        const gap = marker.selected ? 20 : 13;
        const candidates = marker.selected
          ? [
              { dx: gap, dy: -labelHeight / 2 },
              { dx: -labelWidth - gap, dy: -labelHeight / 2 },
              { dx: -labelWidth / 2, dy: -labelHeight - 14 },
              { dx: -labelWidth / 2, dy: 14 },
              { dx: gap, dy: -labelHeight - 10 },
              { dx: -labelWidth - gap, dy: -labelHeight - 10 },
              { dx: gap, dy: 10 },
              { dx: -labelWidth - gap, dy: 10 },
            ]
          : [
              { dx: gap, dy: -labelHeight / 2 },
              { dx: -labelWidth - gap, dy: -labelHeight / 2 },
              { dx: -labelWidth / 2, dy: -labelHeight - 12 },
              { dx: -labelWidth / 2, dy: 12 },
              { dx: 8, dy: -labelHeight - 8 },
              { dx: 8, dy: 8 },
              { dx: -labelWidth - 8, dy: -labelHeight - 8 },
              { dx: -labelWidth - 8, dy: 8 },
            ];

        const margin = 8;
        const padding = 4;
        let best: { dx: number; dy: number; rect: LabelRect } | null = null;
        let bestScore = Number.POSITIVE_INFINITY;

        for (const candidate of candidates) {
          const left = point.x + candidate.dx;
          const top = point.y + candidate.dy;
          const rect: LabelRect = {
            left,
            top,
            right: left + labelWidth,
            bottom: top + labelHeight,
          };
          const outside =
            Math.max(0, margin - rect.left) +
            Math.max(0, rect.right - (width - margin)) +
            Math.max(0, margin - rect.top) +
            Math.max(0, rect.bottom - (height - margin));
          let overlap = 0;
          for (const other of placed) {
            const overlapX =
              Math.min(rect.right + padding, other.right + padding) -
              Math.max(rect.left - padding, other.left - padding);
            const overlapY =
              Math.min(rect.bottom + padding, other.bottom + padding) -
              Math.max(rect.top - padding, other.top - padding);
            if (overlapX > 0 && overlapY > 0) overlap += overlapX * overlapY;
          }
          const score = outside * 1000 + overlap;
          if (score < bestScore) {
            bestScore = score;
            best = { ...candidate, rect };
          }
          if (score === 0) break;
        }

        if (!best) {
          label.style.opacity = '0';
          continue;
        }

        if (marker.selected) {
          // The open event never disappears; nudge its card back inside the globe area if needed.
          if (best.rect.left < margin) best.dx += margin - best.rect.left;
          if (best.rect.right > width - margin) best.dx -= best.rect.right - (width - margin);
          if (best.rect.top < margin) best.dy += margin - best.rect.top;
          if (best.rect.bottom > height - margin) best.dy -= best.rect.bottom - (height - margin);
          if (best.dx !== candidates[0].dx || best.dy !== candidates[0].dy) {
            best.rect = {
              left: point.x + best.dx,
              top: point.y + best.dy,
              right: point.x + best.dx + labelWidth,
              bottom: point.y + best.dy + labelHeight,
            };
          }
        } else if (bestScore > 0) {
          // A compact label that cannot fit cleanly stays hidden; its 3D marker, flames and hover tip remain.
          label.style.opacity = '0';
          continue;
        }

        label.style.left = `${Math.round(best.dx)}px`;
        label.style.top = `${Math.round(best.dy)}px`;
        label.style.opacity = '1';
        placed.push(best.rect);
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(layout);
    };

    controls.addEventListener('change', schedule);
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(overlay);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      controls.removeEventListener('change', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [globe, markers, selectedEvent]);

  // Automatic rotation yields whenever an event is open.
  useEffect(() => {
    if (!globe) return;
    const controls = globe.controls();
    controls.autoRotate = autoRotate && !selectedEvent;
  }, [globe, autoRotate, selectedEvent]);

  // When the year or theme changes, turn gently toward the centre of the active events.
  useEffect(() => {
    if (!globe) return;
    let resumeTimer = 0;
    const timer = window.setTimeout(() => {
      const center = viewCenterRef.current;
      if (!center || selectedRef.current) return;
      const controls = globe.controls();
      controls.autoRotate = false;
      const duration = reducedMotion ? 0 : 850;
      globe.pointOfView({ lat: center.lat, lng: center.lng, altitude: CENTER_ALTITUDE }, duration);
      resumeTimer = window.setTimeout(
        () => {
          if (!selectedRef.current) controls.autoRotate = autoRotateRef.current;
        },
        duration + 60
      );
    }, 160);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(resumeTimer);
    };
  }, [globe, viewKey, reducedMotion]);

  // Fly to the open event.
  useEffect(() => {
    if (!globe || !selectedEvent) return;
    globe.pointOfView(
      { lat: selectedEvent.lat, lng: selectedEvent.lng, altitude: FOCUS_ALTITUDE },
      reducedMotion ? 0 : 950
    );
  }, [globe, selectedEvent, reducedMotion]);

  // Recenter command from the toolbar.
  useEffect(() => {
    if (!globe || resetSignal === 0) return;
    const controls = globe.controls();
    controls.autoRotate = false;
    const duration = reducedMotion ? 0 : 800;
    globe.pointOfView(HOME_POV, duration);
    const timer = window.setTimeout(() => {
      if (!selectedRef.current) controls.autoRotate = autoRotateRef.current;
    }, duration + 60);
    return () => window.clearTimeout(timer);
  }, [globe, resetSignal, reducedMotion]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const instance = globeRef.current;
      if (!instance) return;
      const current = instance.pointOfView();
      const step = event.shiftKey ? 20 : 8;
      let next: { lat: number; lng: number; altitude: number } | null = null;

      switch (event.key) {
        case 'ArrowLeft':
          next = { ...current, lng: current.lng - step };
          break;
        case 'ArrowRight':
          next = { ...current, lng: current.lng + step };
          break;
        case 'ArrowUp':
          next = { ...current, lat: Math.min(82, current.lat + step) };
          break;
        case 'ArrowDown':
          next = { ...current, lat: Math.max(-82, current.lat - step) };
          break;
        case '+':
        case '=':
          next = { ...current, altitude: Math.max(1.1, current.altitude - 0.22) };
          break;
        case '-':
        case '_':
          next = { ...current, altitude: Math.min(4, current.altitude + 0.22) };
          break;
        case 'Home':
          instance.pointOfView(HOME_POV, reducedMotion ? 0 : 600);
          event.preventDefault();
          return;
        default:
          return;
      }
      if (next) {
        event.preventDefault();
        event.stopPropagation();
        instance.pointOfView(next, reducedMotion ? 0 : 260);
      }
    },
    [reducedMotion]
  );

  const ariaLabel =
    events.length === 0
      ? 'Interactive globe. No events are highlighted for this selection. Use the timeline and event list to explore.'
      : `Interactive globe showing ${events.length} active ${
          events.length === 1 ? 'event' : 'events'
        } across ${highlights.size} highlighted ${
          highlights.size === 1 ? 'country' : 'countries'
        }. Arrow keys rotate the globe; plus and minus zoom; Home resets the view.`;

  return (
    <div className="globe-scene">
      <Starfield />
      <div
        ref={hostRef}
        className="globe-host"
        role="application"
        aria-label={ariaLabel}
        tabIndex={0}
        data-keys="globe"
        onKeyDown={handleKeyDown}
      />
      <div className="globe-labels" ref={labelsRef} aria-hidden="true">
        {markers.map((marker, markerIndex) => {
          const parts = placeParts(marker.top.place);
          const colorStyle = { '--pin-color': `var(--cat-${marker.top.category})` } as CSSProperties;
          const effect = markerEffect(marker);
          const fireStyle = {
            '--fire-scale': marker.selected ? 1.3 : marker.importance === 3 ? 1.14 : 1,
            // Stagger strike animations so several air raids do not all vanish at the same instant.
            '--strike-delay': `-${((markerIndex * 0.53) % 2.4).toFixed(2)}s`,
          } as CSSProperties;
          return (
            <div key={marker.key} className="globe-label-anchor" data-marker-key={marker.key}>
              {effect === 'fire' && (
                <span className="globe-fire" style={fireStyle} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              )}
              {effect === 'missile' && (
                <span className="globe-strike" style={fireStyle} aria-hidden="true">
                  <i className="globe-strike__trail" />
                  <i className="globe-strike__impact" />
                  <Rocket
                    className="globe-strike__missile"
                    size={18}
                    strokeWidth={2.1}
                    fill="var(--fire-trail)"
                  />
                </span>
              )}
              {effect === 'plague' && (
                <span className="globe-plague" aria-hidden="true">
                  <Bone className="globe-plague__bone globe-plague__bone--a" size={20} strokeWidth={2} />
                  <Bone className="globe-plague__bone globe-plague__bone--b" size={20} strokeWidth={2} />
                  <Skull className="globe-plague__skull" size={13} strokeWidth={1.9} />
                </span>
              )}
              {marker.selected ? (
                <div className="globe-pin__card" style={colorStyle}>
                  <span className="globe-pin__kicker">
                    {CATEGORY_BY_ID[marker.top.category].fullLabel}
                  </span>
                  <strong className="globe-pin__title">{marker.top.title}</strong>
                  <span className="globe-pin__place">
                    {eventDateLabel(marker.top)}, {parts.city}
                    {parts.region ? `, ${parts.region}` : ''}
                  </span>
                </div>
              ) : (
                <div className="globe-label" style={colorStyle}>
                  <i aria-hidden="true" />
                  <span className="globe-label__city">{parts.city}</span>
                  {parts.region && <span className="globe-label__region">{parts.region}</span>}
                  {marker.count > 1 && <span className="globe-label__count">{marker.count}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {status === 'loading' && (
        <div className="globe-status" role="status">
          <span className="globe-spinner" aria-hidden="true" />
          <span>Drawing the globe…</span>
        </div>
      )}
      {status === 'error' && (
        <div className="globe-status globe-status--error" role="alert">
          <strong>The globe could not start.</strong>
          <span>{errorMessage} The timeline and event list still work.</span>
        </div>
      )}
      <p className="globe-hint">Drag to rotate. Scroll or pinch to zoom.</p>
    </div>
  );
}
