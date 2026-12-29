import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { CATEGORIES, CATEGORY_BY_ID } from '../lib/categories';
import { eventDateLabel, isOngoing, MAX_YEAR, MIN_YEAR } from '../lib/dates';
import {
  impactMetrics,
  impactNote,
  impactResult,
  impactResultLabel,
  impactRowMetrics,
} from '../lib/impact';
import { nearestEventYears } from '../lib/scene';
import type { CategoryId, HistoricalEvent } from '../types';

type Filter = 'all' | CategoryId;

interface EventPanelProps {
  year: number;
  filter: Filter;
  allEvents: HistoricalEvent[];
  allActive: HistoricalEvent[];
  visibleEvents: HistoricalEvent[];
  counts: Record<CategoryId, number>;
  selectedId: string | null;
  reducedMotion: boolean;
  onFilterChange: (filter: Filter) => void;
  onSelectEvent: (event: HistoricalEvent) => void;
  onJumpToYear: (year: number) => void;
}

function sourceHost(source: string): string {
  try {
    return new URL(source).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

function countPhrase(count: number, label: string): string {
  return `${count} ${label} ${count === 1 ? 'event' : 'events'}`;
}

export function EventPanel({
  year,
  filter,
  allEvents,
  allActive,
  visibleEvents,
  counts,
  selectedId,
  reducedMotion,
  onFilterChange,
  onSelectEvent,
  onJumpToYear,
}: EventPanelProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  const nearestYears = useMemo(
    () => (allActive.length > 0 ? {} : nearestEventYears(allEvents, year)),
    [allActive.length, allEvents, year]
  );

  useEffect(() => {
    if (!selectedId && listRef.current) listRef.current.scrollTop = 0;
  }, [year, filter, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    // Small screens scroll the page to the opened row from App; only the desktop list scrolls here.
    if (!window.matchMedia('(min-width: 1080px)').matches) return;
    const frame = requestAnimationFrame(() => {
      const row = listRef.current?.querySelector<HTMLElement>(`[data-event-id="${selectedId}"]`);
      row?.scrollIntoView({
        block: 'nearest',
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, reducedMotion]);

  const landmarkCount = allActive.filter((event) => event.importance === 3).length;
  const summary = (() => {
    if (allActive.length === 0) return 'No recorded events are active in this year.';
    if (filter === 'all') {
      return landmarkCount > 0
        ? `${countPhrase(allActive.length, 'active')}. ${landmarkCount} ${
            landmarkCount === 1 ? 'is a landmark' : 'are landmarks'
          }.`
        : `${countPhrase(allActive.length, 'active')}.`;
    }
    const meta = CATEGORY_BY_ID[filter];
    const filteredCount = counts[filter];
    return `${countPhrase(filteredCount, 'active')} in ${meta.fullLabel.toLowerCase()}. ${countPhrase(
      allActive.length,
      'active'
    )} across all themes.`;
  })();

  return (
    <aside
      className="panel"
      id="events-panel"
      aria-label="Events in the selected year"
      tabIndex={-1}
    >
      <header className="panel__head">
        <div className="panel__year-row">
          <h1 className="panel__year" aria-label={`Year ${year}`}>
            {year}
          </h1>
          <div className="panel__head-side">
            <p className="panel__summary">{summary}</p>
          </div>
        </div>
      </header>

      <div className="filters" role="group" aria-label="Filter events by theme">
        <button
          type="button"
          className={`filter-chip${filter === 'all' ? ' is-active' : ''}`}
          aria-pressed={filter === 'all'}
          style={{ '--chip-color': 'var(--color-ink-2)' } as CSSProperties}
          onClick={() => onFilterChange('all')}
        >
          <i aria-hidden="true" />
          All
          <span className="filter-chip__count">{allActive.length}</span>
        </button>
        {CATEGORIES.map((category) => (
          <button
            key={category.id}
            type="button"
            className={`filter-chip${filter === category.id ? ' is-active' : ''}`}
            aria-pressed={filter === category.id}
            style={{ '--chip-color': `var(--cat-${category.id})` } as CSSProperties}
            onClick={() => onFilterChange(category.id)}
          >
            <i aria-hidden="true" />
            {category.label}
            <span className="filter-chip__count">{counts[category.id]}</span>
          </button>
        ))}
      </div>

      <div className="event-scroll" ref={listRef}>
        {visibleEvents.length > 0 ? (
          <ol className="event-list">
            {visibleEvents.map((event) => {
              const isOpen = selectedId === event.id;
              const meta = CATEGORY_BY_ID[event.category];
              const detailsId = `event-details-${event.id}`;
              const ongoing = isOngoing(event);
              const rowMetrics = impactRowMetrics(event);
              const metrics = impactMetrics(event);
              const result = impactResult(event);
              const note = impactNote(event);
              const resultLabel = impactResultLabel(event);
              const facts = Array.isArray(event.facts) ? event.facts.filter(Boolean) : [];
              return (
                <li
                  key={event.id}
                  className={`event-item${isOpen ? ' is-open' : ''}`}
                  data-event-id={event.id}
                  style={{ '--event-color': `var(--cat-${event.category})` } as CSSProperties}
                >
                  <button
                    type="button"
                    className="event-row"
                    aria-expanded={isOpen}
                    aria-controls={detailsId}
                    onClick={() => onSelectEvent(event)}
                  >
                    <span className="event-row__top">
                      <span className="event-row__meta">
                        <i className="event-row__tick" aria-hidden="true" />
                        <span className="event-row__cat">{meta.fullLabel}</span>
                        <span className="event-row__date">{eventDateLabel(event)}</span>
                        {event.importance === 3 && <span className="event-row__flag">Landmark</span>}
                        {ongoing && <span className="event-row__flag event-row__flag--live">Ongoing</span>}
                      </span>
                      <ChevronDown
                        className="event-row__chevron"
                        size={18}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="event-row__title">{event.title}</span>
                    <span className="event-row__summary">{event.summary}</span>
                    {rowMetrics.length > 0 && (
                      <span className="event-row__impact">
                        {rowMetrics.map((metric) => (
                          <span key={metric.key}>
                            <b>{metric.label}</b> {metric.value}
                          </span>
                        ))}
                      </span>
                    )}
                  </button>

                  {isOpen && (
                    <div
                      className="event-details"
                      id={detailsId}
                      role="region"
                      aria-label={`${event.title} details`}
                    >
                      <p className="event-details__text">{event.details}</p>
                      {(metrics.length > 0 || result || note) && (
                        <section className="event-impact" aria-label="Human toll and result">
                          {metrics.length > 0 && (
                            <div className="event-impact__group">
                              <span className="event-details__label">Human toll</span>
                              <dl className="event-impact__metrics">
                                {metrics.map((metric) => (
                                  <div key={metric.key}>
                                    <dt>{metric.label}</dt>
                                    <dd>{metric.value}</dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}
                          {result && (
                            <div className="event-result">
                              <span className="event-details__label">{resultLabel}</span>
                              <p>{result}</p>
                            </div>
                          )}
                          {note && <p className="event-impact__note">{note}</p>}
                        </section>
                      )}
                      <div className="event-details__legacy">
                        <span className="event-details__label">Why it mattered</span>
                        <p>{event.whyItMattered}</p>
                      </div>
                      {facts.length > 0 && (
                        <div className="event-fun-facts">
                          <span className="event-details__label">Interesting facts</span>
                          <ul>
                            {facts.map((fact, index) => (
                              <li key={index}>{fact}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <dl className="event-facts">
                        <div>
                          <dt>When</dt>
                          <dd>{eventDateLabel(event)}</dd>
                        </div>
                        <div>
                          <dt>Where</dt>
                          <dd>{event.place}</dd>
                        </div>
                        {event.people.length > 0 && (
                          <div>
                            <dt>Key figures</dt>
                            <dd>{event.people.join(', ')}</dd>
                          </div>
                        )}
                      </dl>
                      <a
                        className="event-details__link"
                        href={event.source}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        <span>
                          Read the full account
                          <span className="visually-hidden"> (opens in a new tab)</span>
                        </span>
                        <span className="event-details__source">{sourceHost(event.source)}</span>
                        <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        ) : allActive.length === 0 ? (
          <div className="panel-empty">
            <h2>No turning point recorded for {year}</h2>
            <p>
              The record is sparse in places, especially before 1600. Press play to step through
              the years that do have entries, or jump to a neighbouring one.
            </p>
            <div className="panel-empty__actions">
              {nearestYears.before !== undefined && (
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => onJumpToYear(nearestYears.before as number)}
                >
                  Go to {nearestYears.before}
                </button>
              )}
              {nearestYears.after !== undefined && (
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => onJumpToYear(nearestYears.after as number)}
                >
                  Go to {nearestYears.after}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="panel-empty">
            <h2>
              No{' '}
              {filter === 'company'
                ? 'company'
                : filter === 'city'
                  ? 'city'
                  : CATEGORY_BY_ID[filter as CategoryId].label.toLowerCase()}{' '}
              events active in {year}
            </h2>
            <p>
              {year} has {countPhrase(allActive.length, 'active')} in other themes. Clear the filter
              to see them, or keep this theme selected and press play to reach the next year that has
              one.
            </p>
            <div className="panel-empty__actions">
              <button type="button" className="button button--quiet" onClick={() => onFilterChange('all')}>
                Show all events in {year}
              </button>
            </div>
          </div>
        )}
        <p className="panel__footnote">
          Entries run from {MIN_YEAR} to {MAX_YEAR} and use present-day country borders for the globe.
        </p>
      </div>
    </aside>
  );
}
