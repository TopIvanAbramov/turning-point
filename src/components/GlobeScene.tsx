import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeInstance } from 'globe.gl';
import { AmbientLight, Color, DirectionalLight, MeshPhongMaterial, PerspectiveCamera } from 'three';
import { Starfield } from './Starfield';
import { CATEGORY_BY_ID } from '../lib/categories';
import { categoryColor, tokenRgba } from '../lib/color';
import { eventDateLabel } from '../lib/dates';
import { loadCountryFeatures } from '../lib/geo';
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

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function markerTooltip(marker: MarkerGroup): string {
  const meta = CATEGORY_BY_ID[marker.top.category];
  const extra =
    marker.count > 1
      ? `<span class="globe-tip__more">${marker.count} events at this place</span>`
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
      ${extra}
      <span class="globe-tip__hint">Click to open details</span>
    </div>`;
}

function buildPinElement(marker: MarkerGroup): HTMLElement {
  const anchor = document.createElement('div');
  anchor.className = 'globe-pin';
  const card = document.createElement('div');
  card.className = 'globe-pin__card';
  card.style.setProperty('--pin-color', `var(--cat-${marker.top.category})`);

  const kicker = document.createElement('span');
  kicker.className = 'globe-pin__kicker';
  kicker.textContent = CATEGORY_BY_ID[marker.top.category].fullLabel;

  const title = document.createElement('strong');
  title.className = 'globe-pin__title';
  title.textContent = marker.top.title;

  const place = document.createElement('span');
  place.className = 'globe-pin__place';
  place.textContent = `${eventDateLabel(marker.top)}, ${marker.top.place}`;

  card.append(kicker, title, place);
  anchor.append(card);
  return anchor;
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
  const markers = useMemo(
    () => buildMarkers(events, selectedEvent?.id ?? null),
    [events, selectedEvent?.id]
  );
  const selectedMarker = useMemo(
    () => (selectedEvent ? markers.find((marker) => marker.selected) ?? null : null),
    [markers, selectedEvent]
  );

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
          .showPointerCursor((type) => type === 'point')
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
          .htmlLat('lat')
          .htmlLng('lng')
          .htmlAltitude(0.045)
          .htmlTransitionDuration(0)
          .htmlElement((marker) => buildPinElement(marker as MarkerGroup))
          .polygonAltitude(0.008)
          .polygonCapColor(() => 'rgba(0,0,0,0)')
          .polygonSideColor(() => 'rgba(0,0,0,0)')
          .polygonStrokeColor(() => 'rgba(0,0,0,0)')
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

  // Country fills and borders.
  useEffect(() => {
    if (!globe) return;
    const active = features.filter(
      (item): item is GeoFeature & { iso3: string } => Boolean(item.iso3 && highlights.has(item.iso3))
    );
    const selectedIso = new Set(selectedEvent?.iso3 ?? []);
    const selectedCategory = selectedEvent?.category;
    // Countries of the open event take its colour so the fill agrees with the pin and panel row.
    const highlightFor = (feature: GeoFeature): CountryHighlight | undefined => {
      const iso3 = feature.iso3;
      if (!iso3) return undefined;
      if (selectedEvent && selectedCategory && selectedIso.has(iso3)) {
        return { category: selectedCategory, top: selectedEvent, count: highlights.get(iso3)?.count ?? 1 };
      }
      return highlights.get(iso3);
    };

    globe
      .polygonAltitude((feature) => {
        const iso3 = (feature as GeoFeature).iso3;
        return iso3 && selectedIso.has(iso3) ? 0.017 : 0.008;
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
        const info = highlightFor(feature as GeoFeature);
        return info ? categoryColor(info.category, 0.95) : 'rgba(0,0,0,0)';
      })
      .polygonsData(active);
  }, [globe, features, highlights, selectedEvent]);

  // Markers.
  useEffect(() => {
    if (!globe) return;
    globe
      .pointsTransitionDuration(reducedMotion ? 0 : 320)
      .pointRadius((marker) => {
        const item = marker as MarkerGroup;
        if (item.selected) return 1.3;
        if (item.importance === 3) return 0.9;
        if (item.importance === 2) return 0.7;
        return 0.56;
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

  // Ripple rings only under landmark markers and the open event.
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

  // One labelled pin for the open event.
  useEffect(() => {
    if (!globe) return;
    globe.htmlElementsData(selectedMarker ? [selectedMarker] : []);
  }, [globe, selectedMarker]);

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

  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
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
  }, [reducedMotion]);

  const ariaLabel =
    events.length === 0
      ? 'Interactive globe. No events are highlighted for this selection. Use the timeline and event list to explore.'
      : `Interactive globe showing ${events.length} active ${
          events.length === 1 ? 'event' : 'events'
        } across ${highlights.size} highlighted ${
          highlights.size === 1 ? 'country' : 'countries'
        }. Use arrow keys to rotate, plus and minus to zoom.`;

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
