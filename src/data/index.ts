import raw0000 from './events-0000-0499.json';
import raw0500 from './events-0500-0999.json';
import raw1000 from './events-1000-1299.json';
import raw1300 from './events-1300-1499.json';
import raw1500 from './events-1500-1599.json';
import raw1600 from './events-1600-1750.json';
import raw1751 from './events-1751-1850.json';
import raw1851 from './events-1851-1913.json';
import raw1914 from './events-1914-1945.json';
import raw1946 from './events-1946-1991.json';
import raw1992 from './events-1992-2014.json';
import raw2015 from './events-2015-2026.json';
import impact0000 from './impact-0000-0499.json';
import impact0500 from './impact-0500-0999.json';
import impact1000 from './impact-1000-1299.json';
import impact1300 from './impact-1300-1499.json';
import impact1500 from './impact-1500-1599.json';
import impact1600 from './impact-1600-1750.json';
import impact1751 from './impact-1751-1850.json';
import impact1851 from './impact-1851-1913.json';
import impact1914 from './impact-1914-1945.json';
import impact1946 from './impact-1946-1991.json';
import impact1992 from './impact-1992-2014.json';
import impact2015 from './impact-2015-2026.json';
import type { EventImpact, HistoricalEvent } from '../types';

const chunks: unknown[] = [
  raw0000,
  raw0500,
  raw1000,
  raw1300,
  raw1500,
  raw1600,
  raw1751,
  raw1851,
  raw1914,
  raw1946,
  raw1992,
  raw2015,
];

const impactChunks: unknown[] = [
  impact0000,
  impact0500,
  impact1000,
  impact1300,
  impact1500,
  impact1600,
  impact1751,
  impact1851,
  impact1914,
  impact1946,
  impact1992,
  impact2015,
];

const IMPACT_BY_ID: Record<string, EventImpact> = Object.assign(
  {},
  ...impactChunks.map((chunk) => chunk as Record<string, EventImpact>)
);

function sortEvents(a: HistoricalEvent, b: HistoricalEvent): number {
  return (
    a.year - b.year ||
    (a.month ?? 1) - (b.month ?? 1) ||
    (a.day ?? 1) - (b.day ?? 1) ||
    a.title.localeCompare(b.title)
  );
}

export const EVENTS: HistoricalEvent[] = chunks
  .flatMap((chunk) => chunk as HistoricalEvent[])
  .filter(Boolean)
  .map((event) => {
    const impact = IMPACT_BY_ID[event.id];
    return impact ? { ...event, impact } : event;
  })
  .sort(sortEvents);

export const EVENT_BY_ID: Record<string, HistoricalEvent> = Object.fromEntries(
  EVENTS.map((event) => [event.id, event])
);

export const DATASET_SIZE = EVENTS.length;
