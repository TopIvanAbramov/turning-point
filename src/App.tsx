import { useCallback, useEffect, useMemo, useState } from 'react';
import { LocateFixed, RotateCw } from 'lucide-react';
import { AboutDialog } from './components/AboutDialog';
import { EventPanel } from './components/EventPanel';
import { GlobeScene } from './components/GlobeScene';
import { Timeline } from './components/Timeline';
import { TopBar } from './components/TopBar';
import { DATASET_SIZE, EVENTS, EVENT_BY_ID } from './data';
import { useReducedMotion } from './hooks/useReducedMotion';
import { CATEGORY_IDS, CATEGORY_BY_ID } from './lib/categories';
import {
  clampYear,
  isEventActive,
  MAX_YEAR,
  MIN_YEAR,
  yearInRange,
} from './lib/dates';
import {
  buildChangeYears,
  buildDecadeBuckets,
  buildHighlights,
  compareEventsForDisplay,
  firstChangeYear,
  nextChangeYear,
  viewCenterFor,
} from './lib/scene';
import type { CategoryId, HistoricalEvent } from './types';

type Filter = 'all' | CategoryId;

const PLAYBACK_MS = 900;

function chooseDefaultYear(): number {
  for (let year = MAX_YEAR; year >= MAX_YEAR - 3; year -= 1) {
    const count = EVENTS.filter((event) => isEventActive(event, year)).length;
    if (count >= 4) return year;
  }
  return MAX_YEAR;
}

function readInitialState(): { year: number; filter: Filter; selectedId: string | null } {
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get('event');
  const event = eventId ? EVENT_BY_ID[eventId] : undefined;
  if (event) return { year: event.year, filter: 'all', selectedId: event.id };

  const yearParam = params.get('year');
  const rawYear = yearParam !== null && yearParam.trim() !== '' ? Number(yearParam) : Number.NaN;
  const rawCat = params.get('cat');
  const filter: Filter =
    rawCat && (CATEGORY_IDS as string[]).includes(rawCat) ? (rawCat as CategoryId) : 'all';
  return {
    year: yearInRange(rawYear) ? rawYear : chooseDefaultYear(),
    filter,
    selectedId: null,
  };
}

const INITIAL = readInitialState();

export default function App() {
  const reducedMotion = useReducedMotion();
  const [year, setYear] = useState(INITIAL.year);
  const [filter, setFilter] = useState<Filter>(INITIAL.filter);
  const [selectedId, setSelectedId] = useState<string | null>(INITIAL.selectedId);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoRotate, setAutoRotate] = useState(() => !reducedMotion);
  const [resetSignal, setResetSignal] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [playbackStarted, setPlaybackStarted] = useState(false);

  useEffect(() => {
    if (reducedMotion) setAutoRotate(false);
  }, [reducedMotion]);

  const changeYears = useMemo(() => buildChangeYears(EVENTS), []);
  const decades = useMemo(() => buildDecadeBuckets(EVENTS), []);

  const activeEvents = useMemo(() => EVENTS.filter((event) => isEventActive(event, year)), [year]);

  const counts = useMemo(() => {
    const result = Object.fromEntries(CATEGORY_IDS.map((id) => [id, 0])) as Record<CategoryId, number>;
    for (const event of activeEvents) result[event.category] += 1;
    return result;
  }, [activeEvents]);

  const visibleEvents = useMemo(() => {
    const filtered =
      filter === 'all' ? activeEvents : activeEvents.filter((event) => event.category === filter);
    return [...filtered].sort(compareEventsForDisplay);
  }, [activeEvents, filter]);

  const selectedEvent = useMemo(
    () => (selectedId ? visibleEvents.find((event) => event.id === selectedId) ?? null : null),
    [selectedId, visibleEvents]
  );

  const highlightedCountries = useMemo(() => buildHighlights(visibleEvents).size, [visibleEvents]);
  const viewCenter = useMemo(() => viewCenterFor(visibleEvents), [visibleEvents]);

  // A stale selection can survive a filter change. Drop it so the URL and globe agree.
  useEffect(() => {
    if (selectedId && !selectedEvent) setSelectedId(null);
  }, [selectedId, selectedEvent]);

  // Keep the view shareable: year, theme and open event all live in the query string.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('year', String(year));
    if (filter !== 'all') params.set('cat', filter);
    else params.delete('cat');
    if (selectedEvent) params.set('event', selectedEvent.id);
    else params.delete('event');
    const next = `${window.location.pathname}?${params.toString()}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, '', next);
    }
  }, [year, filter, selectedEvent]);

  const changesForFilter = useCallback(
    (which: Filter) => (which === 'all' ? changeYears.all : changeYears.byCategory[which]),
    [changeYears]
  );

  const handleScrub = useCallback((next: number) => {
    setIsPlaying(false);
    setPlaybackStarted(false);
    setSelectedId(null);
    setYear(clampYear(next));
  }, []);

  const handleFilterChange = useCallback(
    (next: Filter) => {
      setIsPlaying(false);
      setPlaybackStarted(false);
      setFilter(next);
    },
    []
  );

  const handleSelectEvent = useCallback((event: HistoricalEvent) => {
    setIsPlaying(false);
    setPlaybackStarted(false);
    setSelectedId((current) => (current === event.id ? null : event.id));
  }, []);

  const handlePickEvent = useCallback(
    (event: HistoricalEvent) => {
      setIsPlaying(false);
      setPlaybackStarted(false);
      setFilter('all');
      setYear(event.year);
      setSelectedId(event.id);
      window.setTimeout(() => {
        if (!window.matchMedia('(max-width: 1079px)').matches) return;
        const row = document.querySelector<HTMLElement>('.event-item.is-open');
        if (!row) return;
        const topbar = document.querySelector<HTMLElement>('.topbar');
        const stickyTopbar =
          window.matchMedia('(max-width: 760px)').matches && topbar
            ? topbar.getBoundingClientRect().height
            : 0;
        const top = row.getBoundingClientRect().top + window.scrollY - stickyTopbar - 12;
        window.scrollTo({
          top: Math.max(0, top),
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      }, 180);
    },
    [reducedMotion]
  );

  const handleJumpToYear = useCallback((next: number) => {
    setIsPlaying(false);
    setPlaybackStarted(false);
    setFilter('all');
    setSelectedId(null);
    setYear(clampYear(next));
  }, []);

  const handleToday = useCallback(() => {
    setIsPlaying(false);
    setPlaybackStarted(false);
    setFilter('all');
    setSelectedId(null);
    setYear(MAX_YEAR);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    const changes = changesForFilter(filter);
    const next = nextChangeYear(changes, year, 1);
    const changesHere = Boolean(changes[year - MIN_YEAR]);
    let startYear = year;
    if (!changesHere) startYear = next ?? firstChangeYear(changes);
    else if (next === null) startYear = firstChangeYear(changes);
    setSelectedId(null);
    setYear(startYear);
    setPlaybackStarted(true);
    setIsPlaying(true);
  }, [changesForFilter, filter, isPlaying, year]);

  const handleRecenter = useCallback(() => {
    setSelectedId(null);
    setResetSignal((value) => value + 1);
  }, []);

  const handleOpenAbout = useCallback(() => {
    setIsPlaying(false);
    setPlaybackStarted(false);
    setAboutOpen(true);
  }, []);

  const handleSearchActivity = useCallback(() => {
    setIsPlaying(false);
    setPlaybackStarted(false);
  }, []);

  // Playback steps through years when an event begins or ends in the active theme.
  useEffect(() => {
    if (!isPlaying || !playbackStarted) return;
    const changes = changesForFilter(filter);
    const timer = window.setTimeout(() => {
      const next = nextChangeYear(changes, year, 1);
      if (next === null) {
        setIsPlaying(false);
        setPlaybackStarted(false);
        return;
      }
      setSelectedId(null);
      setYear(next);
    }, PLAYBACK_MS);
    return () => window.clearTimeout(timer);
  }, [isPlaying, playbackStarted, year, filter, changesForFilter]);

  // Global shortcuts stay out of the way while typing, inside buttons or inside the dialog.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, select, button, a, [contenteditable="true"], [role="combobox"], [data-keys="globe"]'
        )
      ) {
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        handleTogglePlay();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handleScrub(year - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleScrub(year + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleScrub, handleTogglePlay, year]);

  // Keep a polite, low-frequency description of the year for assistive technology.
  const yearAnnouncement = useMemo(() => {
    if (visibleEvents.length === 0) return `Year ${year}. No matching events recorded.`;
    const names = visibleEvents.slice(0, 3).map((event) => event.title);
    return `Year ${year}. ${visibleEvents.length} ${
      visibleEvents.length === 1 ? 'event' : 'events'
    }: ${names.join(', ')}${visibleEvents.length > 3 ? ', and more' : ''}.`;
  }, [visibleEvents, year]);

  return (
    <div className="app">
      <a className="skip-link" href="#events-panel">
        Skip to event list
      </a>
      <TopBar
        events={EVENTS}
        totalEvents={DATASET_SIZE}
        onPickEvent={handlePickEvent}
        onOpenAbout={handleOpenAbout}
        onSearchActivity={handleSearchActivity}
      />

      <main className="workspace">
        <section className="stage" aria-label="Interactive globe and timeline">
          <div className="globe-toolbar">
            <div className="globe-toolbar__readout" aria-hidden="true">
              <span>
                <strong>{visibleEvents.length}</strong> active{' '}
                {visibleEvents.length === 1 ? 'event' : 'events'}
              </span>
              <span className="globe-toolbar__divider" />
              <span>
                <strong>{highlightedCountries}</strong>{' '}
                {highlightedCountries === 1 ? 'country' : 'countries'} highlighted
              </span>
            </div>
            <div className="globe-toolbar__actions">
              <button
                type="button"
                className={`button button--tool${autoRotate ? ' is-pressed' : ''}`}
                aria-pressed={autoRotate}
                aria-label="Auto-rotate the globe"
                onClick={() => setAutoRotate((value) => !value)}
                title="Toggle slow rotation of the globe"
              >
                <RotateCw size={15} strokeWidth={2} aria-hidden="true" />
                <span>Auto-rotate</span>
              </button>
              <button
                type="button"
                className="button button--tool"
                onClick={handleRecenter}
                aria-label="Recenter the globe"
                title="Return the globe to its opening view and close the open event"
              >
                <LocateFixed size={15} strokeWidth={2} aria-hidden="true" />
                <span>Recenter</span>
              </button>
            </div>
          </div>

          <div className="globe-area">
            <GlobeScene
              events={visibleEvents}
              selectedEvent={selectedEvent}
              autoRotate={autoRotate}
              reducedMotion={reducedMotion}
              resetSignal={resetSignal}
              viewCenter={viewCenter}
              viewKey={`${year}:${filter}`}
              onSelectMarker={handleSelectEvent}
            />
          </div>

          <Timeline
            year={year}
            buckets={decades}
            isPlaying={isPlaying}
            onTogglePlay={handleTogglePlay}
            onScrub={handleScrub}
            onToday={handleToday}
          />
        </section>

        <EventPanel
          year={year}
          filter={filter}
          allEvents={EVENTS}
          allActive={activeEvents}
          visibleEvents={visibleEvents}
          counts={counts}
          selectedId={selectedEvent?.id ?? null}
          reducedMotion={reducedMotion}
          onFilterChange={handleFilterChange}
          onSelectEvent={handleSelectEvent}
          onJumpToYear={handleJumpToYear}
        />
      </main>

      <AboutDialog open={aboutOpen} totalEvents={DATASET_SIZE} onClose={() => setAboutOpen(false)} />
      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {isPlaying ? '' : yearAnnouncement}
      </p>
    </div>
  );
}
