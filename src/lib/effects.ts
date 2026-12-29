import type { HistoricalEvent, MarkerGroup } from '../types';

export type EventEffect = 'fire' | 'missile' | 'plague' | null;

// Air raids, air strikes and missile exchanges get the falling-projectile effect.
const MISSILE_EVENT_IDS = new Set([
  'attack-on-pearl-harbor',
  'battle-of-britain',
  'atomic-bombings-hiroshima-nagasaki',
  'ghouta-chemical-attack',
  'gaza-war-2014',
  'saudi-intervention-yemen',
  'gaza-war',
  'israel-iran-twelve-day-war',
  'israel-hezbollah-war-2024',
  'us-captures-maduro-2026',
  'iran-war-2026',
]);

const AIR_STRIKE_PATTERN =
  /\b(air ?strike|airstrike|air raid|missile strike|missile attack|missile exchange|drone strike|cruise missile|ballistic missile|bombing raid)\b/i;

/** Which animated effect belongs at an event's place: battle fire, air strike, or plague skull. */
export function eventEffect(event: HistoricalEvent): EventEffect {
  if (event.category === 'epidemic') return 'plague';
  if (event.category !== 'war') return null;
  if (MISSILE_EVENT_IDS.has(event.id)) return 'missile';
  if (AIR_STRIKE_PATTERN.test(`${event.title} ${event.summary}`)) return 'missile';
  return 'fire';
}

/** War effects take priority at a shared place; otherwise an epidemic brings the plague badge. */
export function markerEffect(marker: MarkerGroup): EventEffect {
  if (marker.top.category === 'war') return eventEffect(marker.top);
  const warEvent = marker.events.find((event) => event.category === 'war');
  if (warEvent) return eventEffect(warEvent);
  if (marker.top.category === 'epidemic') return 'plague';
  if (marker.events.some((event) => event.category === 'epidemic')) return 'plague';
  return null;
}
