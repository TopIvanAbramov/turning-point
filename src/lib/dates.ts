import type { HistoricalEvent } from '../types';

export const MIN_YEAR = 0;
export const MAX_YEAR = 2026;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function eventEndYear(event: HistoricalEvent): number {
  return event.endYear ?? event.year;
}

export function isEventActive(event: HistoricalEvent, year: number): boolean {
  return year >= event.year && year <= eventEndYear(event);
}

export function isOngoing(event: HistoricalEvent): boolean {
  return Boolean(event.endYear && event.endYear >= MAX_YEAR);
}

/** Human date for a single point in time, e.g. "28 June 1914". */
export function eventStartLabel(event: HistoricalEvent): string {
  const { day, month, year } = event;
  if (month && day) return `${day} ${MONTHS[month - 1]} ${year}`;
  if (month) return `${MONTHS[month - 1]} ${year}`;
  return String(year);
}

/** Date or range label for event rows and callouts. */
export function eventDateLabel(event: HistoricalEvent): string {
  const end = eventEndYear(event);
  if (end > event.year) {
    return `${event.year} to ${end >= MAX_YEAR ? 'now' : end}`;
  }
  return eventStartLabel(event);
}

/** Compact sortable key within an active year. */
export function eventSortKey(event: HistoricalEvent): number {
  const month = event.month ?? 1;
  const day = event.day ?? 1;
  return month * 100 + day;
}

export function centuryLabel(year: number): string {
  if (year <= 0) return '1st century BCE';
  const century = Math.floor((year - 1) / 100) + 1;
  return `${century}${ordinalSuffix(century)} century`;
}

function ordinalSuffix(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return 'th';
  switch (n % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

export function clampYear(year: number): number {
  return Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.round(year)));
}

export function yearInRange(year: number): boolean {
  return Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR;
}
