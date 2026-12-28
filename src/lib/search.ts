import { CATEGORY_BY_ID } from './categories';
import type { HistoricalEvent } from '../types';

export interface SearchHit {
  event: HistoricalEvent;
  score: number;
  /** Why a result matched when the headline alone does not say it. */
  reason?: string;
}

const haystacks = new WeakMap<HistoricalEvent, string>();

function haystack(event: HistoricalEvent): string {
  let value = haystacks.get(event);
  if (!value) {
    value = [
      event.title,
      event.summary,
      event.place,
      event.whyItMattered,
      event.people.join(' '),
      CATEGORY_BY_ID[event.category].fullLabel,
      String(event.year),
    ]
      .join(' ')
      .toLowerCase();
    haystacks.set(event, value);
  }
  return value;
}

export function searchEvents(events: HistoricalEvent[], query: string, limit = 8): SearchHit[] {
  const cleaned = query.trim().toLowerCase();
  if (cleaned.length < 2) return [];
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const hits: SearchHit[] = [];

  for (const event of events) {
    const text = haystack(event);
    if (!tokens.every((token) => text.includes(token))) continue;

    const allTokensIn = (field: string) => tokens.every((token) => field.includes(token));
    const title = event.title.toLowerCase();
    const summary = event.summary.toLowerCase();
    const why = event.whyItMattered.toLowerCase();
    const place = event.place.toLowerCase();
    const category = CATEGORY_BY_ID[event.category].fullLabel.toLowerCase();
    const matchedPeople = event.people.filter((person) => {
      const name = person.toLowerCase();
      return name.includes(cleaned) || allTokensIn(name);
    });

    let score = event.importance;
    if (title === cleaned) score += 30;
    else if (title.startsWith(cleaned)) score += 16;
    else if (title.includes(cleaned)) score += 10;
    if (matchedPeople.length > 0) score += 8;
    if (place.includes(cleaned)) score += 6;
    if (summary.includes(cleaned)) score += 4;
    if (why.includes(cleaned)) score += 2;
    if (String(event.year) === cleaned) score += 6;

    let reason: string | undefined;
    if (!allTokensIn(title)) {
      if (matchedPeople.length > 0) {
        reason = `Key figure: ${matchedPeople.join(', ')}`;
      } else if (allTokensIn(place)) {
        reason = `Place: ${event.place}`;
      } else if (allTokensIn(summary)) {
        reason = 'In the summary';
      } else if (allTokensIn(why)) {
        reason = 'In why it mattered';
      } else if (allTokensIn(category)) {
        reason = `Theme: ${CATEGORY_BY_ID[event.category].fullLabel}`;
      } else if (String(event.year) === cleaned) {
        reason = `Year ${event.year}`;
      }
    }

    hits.push({ event, score, reason });
  }

  return hits
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.event.year - a.event.year ||
        a.event.title.localeCompare(b.event.title)
    )
    .slice(0, limit);
}
