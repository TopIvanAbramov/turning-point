import { useEffect, useMemo, useRef, useState } from 'react';
import { Info, Search, X } from 'lucide-react';
import { CATEGORY_BY_ID } from '../lib/categories';
import { eventDateLabel } from '../lib/dates';
import { searchEvents } from '../lib/search';
import type { HistoricalEvent } from '../types';

interface TopBarProps {
  events: HistoricalEvent[];
  totalEvents: number;
  onPickEvent: (event: HistoricalEvent) => void;
  onOpenAbout: () => void;
  onSearchActivity: () => void;
}

export function TopBar({
  events,
  totalEvents,
  onPickEvent,
  onOpenAbout,
  onSearchActivity,
}: TopBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const results = useMemo(() => searchEvents(events, query), [events, query]);
  const showPanel = open && query.trim().length >= 2;
  const optionId = (index: number) => `search-option-${index}`;

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const typing = target?.closest('input, textarea, select, [contenteditable="true"]');
      if (typing) return;
      if (document.querySelector('dialog[open]')) return;
      if (event.key === '/') {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pick = (event: HistoricalEvent) => {
    onPickEvent(event);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!showPanel) setOpen(true);
      if (results.length) setActiveIndex((index) => (index + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length) setActiveIndex((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      if (showPanel && results[activeIndex]) {
        event.preventDefault();
        pick(results[activeIndex].event);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <header className="topbar">
      <a className="brand" href="/" title="Turning Point, home">
        <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <circle cx="16" cy="16" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <ellipse
            cx="16"
            cy="16"
            rx="4.2"
            ry="10.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path d="M5.5 16h21" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="24.8" cy="8.2" r="2.5" fill="var(--color-accent)" />
        </svg>
        <span className="brand__text">
          <span className="brand__name">Turning Point</span>
          <span className="brand__tagline">World history atlas, year 0 to 2026</span>
        </span>
      </a>

      <div
        className="topbar__search"
        ref={wrapRef}
        onBlur={(event) => {
          if (!wrapRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
        }}
      >
        <div className="search">
          <Search className="search__icon" size={16} strokeWidth={2} aria-hidden="true" />
          <input
            ref={inputRef}
            className="search__input"
            type="search"
            role="combobox"
            aria-label="Search events, people and places"
            aria-expanded={showPanel}
            aria-controls="event-search-results"
            aria-autocomplete="list"
            aria-activedescendant={showPanel && results[activeIndex] ? optionId(activeIndex) : undefined}
            placeholder="Search events, people, places"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              onSearchActivity();
              setQuery(event.target.value);
              setOpen(event.target.value.trim().length >= 2);
            }}
            onFocus={() => {
              onSearchActivity();
              if (query.trim().length >= 2) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
          />
          {query ? (
            <button
              type="button"
              className="search__clear"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                setOpen(false);
                inputRef.current?.focus();
              }}
            >
              <X size={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : (
            <kbd className="search__kbd" aria-hidden="true">
              /
            </kbd>
          )}
        </div>

        {showPanel && (
          <div className="search-panel">
            {results.length > 0 ? (
              <ul className="search-panel__list" id="event-search-results" role="listbox" aria-label="Search results">
                {results.map(({ event, reason }, index) => (
                  <li
                    key={event.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`search-result${index === activeIndex ? ' is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(mouseEvent) => mouseEvent.preventDefault()}
                    onClick={() => pick(event)}
                  >
                    <span className="search-result__meta">
                      <i style={{ background: `var(--cat-${event.category})` }} aria-hidden="true" />
                      {CATEGORY_BY_ID[event.category].fullLabel}
                      <span>{eventDateLabel(event)}</span>
                    </span>
                    <span className="search-result__title">{event.title}</span>
                    <span className="search-result__place">{event.place}</span>
                    {reason && <span className="search-result__why">{reason}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="search-panel__empty" id="event-search-results" role="status">
                No recorded event matches “{query.trim()}”. Try a place, a person or a theme.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="topbar__actions">
        <span className="topbar__stat">{totalEvents} events</span>
        <button
          type="button"
          className="button button--quiet topbar__about"
          aria-label="About the atlas"
          onClick={onOpenAbout}
        >
          <Info size={16} strokeWidth={2} aria-hidden="true" />
          <span>About the atlas</span>
        </button>
      </div>
    </header>
  );
}
