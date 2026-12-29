import { CATEGORY_BY_ID } from './categories';
import { categoryColor } from './color';
import { eventEndYear, eventSortKey, isEventActive, MAX_YEAR, MIN_YEAR } from './dates';
import type { CategoryId, HistoricalEvent, MarkerGroup } from '../types';

export function compareEventsForDisplay(a: HistoricalEvent, b: HistoricalEvent): number {
  return (
    b.importance - a.importance ||
    CATEGORY_BY_ID[a.category].priority - CATEGORY_BY_ID[b.category].priority ||
    eventSortKey(a) - eventSortKey(b) ||
    a.title.localeCompare(b.title)
  );
}

export function compareEventsForMarker(a: HistoricalEvent, b: HistoricalEvent): number {
  return (
    b.importance - a.importance ||
    CATEGORY_BY_ID[a.category].priority - CATEGORY_BY_ID[b.category].priority ||
    b.year - a.year ||
    eventSortKey(a) - eventSortKey(b) ||
    a.title.localeCompare(b.title)
  );
}

export function buildMarkers(events: HistoricalEvent[], selectedId: string | null): MarkerGroup[] {
  const groups = new Map<string, HistoricalEvent[]>();
  for (const event of events) {
    const key = `${event.lat.toFixed(1)}:${event.lng.toFixed(1)}`;
    const existing = groups.get(key);
    if (existing) existing.push(event);
    else groups.set(key, [event]);
  }

  const markers: MarkerGroup[] = [];
  for (const [key, groupEvents] of groups) {
    groupEvents.sort(compareEventsForMarker);
    const top = groupEvents[0];
    const sumLat = groupEvents.reduce((sum, event) => sum + event.lat, 0);
    const sumLng = groupEvents.reduce((sum, event) => sum + event.lng, 0);
    markers.push({
      key,
      lat: sumLat / groupEvents.length,
      lng: sumLng / groupEvents.length,
      events: groupEvents,
      top,
      count: groupEvents.length,
      importance: top.importance,
      color: categoryColor(top.category),
      selected: selectedId !== null && groupEvents.some((event) => event.id === selectedId),
    });
  }

  return markers.sort(
    (a, b) => b.importance - a.importance || a.lat - b.lat || a.lng - b.lng
  );
}

export interface CountryHighlight {
  category: CategoryId;
  top: HistoricalEvent;
  count: number;
}

/** Assign one colour per highlighted country, led by its most significant active event. */
export function buildHighlights(events: HistoricalEvent[]): Map<string, CountryHighlight> {
  const ordered = [...events].sort(
    (a, b) =>
      b.importance - a.importance ||
      CATEGORY_BY_ID[a.category].priority - CATEGORY_BY_ID[b.category].priority ||
      compareEventsForDisplay(a, b)
  );
  const map = new Map<string, CountryHighlight>();
  for (const event of ordered) {
    for (const iso3 of event.iso3) {
      const existing = map.get(iso3);
      if (existing) existing.count += 1;
      else map.set(iso3, { category: event.category, top: event, count: 1 });
    }
  }
  return map;
}

export interface DecadeBucket {
  decade: number;
  total: number;
  segments: { category: CategoryId; count: number }[];
}

export function buildDecadeBuckets(events: HistoricalEvent[]): DecadeBucket[] {
  const firstDecade = Math.floor(MIN_YEAR / 10) * 10;
  const lastDecade = Math.floor(MAX_YEAR / 10) * 10;
  const buckets: DecadeBucket[] = [];
  const byDecade = new Map<number, Map<CategoryId, number>>();
  for (const event of events) {
    const decade = Math.floor(event.year / 10) * 10;
    const inner = byDecade.get(decade) ?? new Map<CategoryId, number>();
    inner.set(event.category, (inner.get(event.category) ?? 0) + 1);
    byDecade.set(decade, inner);
  }
  for (let decade = firstDecade; decade <= lastDecade; decade += 10) {
    const inner = byDecade.get(decade);
    const segments = inner
      ? [...inner.entries()].map(([category, count]) => ({ category, count }))
      : [];
    buckets.push({
      decade,
      total: segments.reduce((sum, segment) => sum + segment.count, 0),
      segments,
    });
  }
  return buckets;
}

export interface ChangeYears {
  all: Uint8Array;
  byCategory: Record<CategoryId, Uint8Array>;
}

/**
 * Years in which the active record changes: an event begins, or it ends and drops out the next year.
 * Playback steps through these years so long-running events do not force a stop on every single year.
 */
export function buildChangeYears(events: HistoricalEvent[]): ChangeYears {
  const length = MAX_YEAR - MIN_YEAR + 1;
  const all = new Uint8Array(length);
  const byCategory = Object.fromEntries(
    Object.keys(CATEGORY_BY_ID).map((id) => [id, new Uint8Array(length)])
  ) as Record<CategoryId, Uint8Array>;
  for (const event of events) {
    const start = Math.max(MIN_YEAR, event.year);
    all[start - MIN_YEAR] = 1;
    byCategory[event.category][start - MIN_YEAR] = 1;
    const after = eventEndYear(event) + 1;
    if (after >= MIN_YEAR && after <= MAX_YEAR) {
      all[after - MIN_YEAR] = 1;
      byCategory[event.category][after - MIN_YEAR] = 1;
    }
  }
  return { all, byCategory };
}

export function nextChangeYear(
  changes: Uint8Array,
  year: number,
  direction: 1 | -1
): number | null {
  for (let y = year + direction; y >= MIN_YEAR && y <= MAX_YEAR; y += direction) {
    if (changes[y - MIN_YEAR]) return y;
  }
  return null;
}

export function firstChangeYear(changes: Uint8Array): number {
  for (let y = MIN_YEAR; y <= MAX_YEAR; y += 1) {
    if (changes[y - MIN_YEAR]) return y;
  }
  return MIN_YEAR;
}

export function nearestEventYears(events: HistoricalEvent[], year: number): { before?: number; after?: number } {
  let before: number | undefined;
  let after: number | undefined;
  for (const event of events) {
    for (let y = event.year; y <= Math.min(MAX_YEAR, eventEndYear(event)); y += 1) {
      if (y < year && (before === undefined || y > before)) before = y;
      if (y > year && (after === undefined || y < after)) after = y;
    }
  }
  return { before, after };
}

export function activeEventsInYear(events: HistoricalEvent[], year: number): HistoricalEvent[] {
  return events.filter((event) => isEventActive(event, year));
}

export interface ViewCenter {
  lat: number;
  lng: number;
}

/**
 * The visual centre of a set of events on the sphere, weighted by significance.
 * Averaging unit vectors avoids the longitude wrap problem near the date line.
 */
export function viewCenterFor(events: HistoricalEvent[]): ViewCenter | null {
  if (events.length === 0) return null;
  let x = 0;
  let y = 0;
  let z = 0;
  for (const event of events) {
    const weight = event.importance === 3 ? 1.4 : event.importance === 2 ? 1 : 0.75;
    const lat = (event.lat * Math.PI) / 180;
    const lng = (event.lng * Math.PI) / 180;
    x += Math.cos(lat) * Math.cos(lng) * weight;
    y += Math.cos(lat) * Math.sin(lng) * weight;
    z += Math.sin(lat) * weight;
  }
  const horizontal = Math.hypot(x, y);
  if (horizontal < 1e-6 && Math.abs(z) < 1e-6) return null;
  return {
    lat: (Math.atan2(z, horizontal) * 180) / Math.PI,
    lng: (Math.atan2(y, x) * 180) / Math.PI,
  };
}
