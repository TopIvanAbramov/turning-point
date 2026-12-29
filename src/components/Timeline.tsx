import { useMemo, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import { MAX_YEAR, MIN_YEAR } from '../lib/dates';
import type { DecadeBucket } from '../lib/scene';

interface TimelineProps {
  year: number;
  buckets: DecadeBucket[];
  isPlaying: boolean;
  onTogglePlay: () => void;
  onScrub: (year: number) => void;
  onToday: () => void;
  disabled?: boolean;
}

const TICKS: { year: number; compactHidden?: boolean }[] = [
  { year: 0 },
  { year: 400 },
  { year: 800 },
  { year: 1200 },
  { year: 1600 },
  { year: 2026 },
];

const STACK_ORDER = [
  'war',
  'revolution',
  'disaster',
  'epidemic',
  'migration',
  'exploration',
  'science',
  'company',
  'city',
];

export function Timeline({
  year,
  buckets,
  isPlaying,
  onTogglePlay,
  onScrub,
  onToday,
  disabled = false,
}: TimelineProps) {
  const maxTotal = useMemo(
    () => Math.max(1, ...buckets.map((bucket) => bucket.total)),
    [buckets]
  );
  const ratio = (year - MIN_YEAR) / (MAX_YEAR - MIN_YEAR);
  const activeDecade = Math.floor(year / 10) * 10;

  const chart = useMemo(() => {
    const step = 1000 / buckets.length;
    const barWidth = step * 0.68;
    const rects: { key: string; x: number; y: number; width: number; height: number; fill: string; opacity: number }[] = [];
    buckets.forEach((bucket, index) => {
      const x = index * step + (step - barWidth) / 2;
      let y = 100;
      // Square-root scaling keeps sparse early centuries legible while the stack stays under 92 units.
      const totalHeight = bucket.total > 0 ? Math.sqrt(bucket.total / maxTotal) * 92 : 0;
      const unit = bucket.total > 0 ? totalHeight / bucket.total : 0;
      for (const category of STACK_ORDER) {
        const count = bucket.segments.find((segment) => segment.category === category)?.count ?? 0;
        if (!count) continue;
        const height = count * unit;
        y -= height;
        rects.push({
          key: `${bucket.decade}-${category}`,
          x,
          y,
          width: barWidth,
          height: Math.max(1.2, height),
          fill: `var(--cat-${category})`,
          opacity: bucket.decade === activeDecade ? 0.98 : 0.68,
        });
      }
    });
    return { rects, step, highlightX: ((activeDecade - Math.floor(MIN_YEAR / 10) * 10) / 10) * step };
  }, [buckets, maxTotal, activeDecade]);

  const style = { '--p': ratio, '--active-decade-x': chart.highlightX } as CSSProperties;

  return (
    <section className="timeline" aria-label="Timeline" style={style}>
      <div className="timeline__head">
        <button
          type="button"
          className="play-button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause timeline' : 'Play timeline through years with events'}
          disabled={disabled}
        >
          {isPlaying ? (
            <Pause size={18} strokeWidth={2.2} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={18} strokeWidth={2.2} fill="currentColor" aria-hidden="true" />
          )}
        </button>
        <div className="timeline__reading">
          <span className="timeline__year">{year}</span>
          <span className="timeline__of">of {MAX_YEAR}</span>
        </div>
        <p className="timeline__note" aria-live="off">
          {isPlaying
            ? 'Stepping through years when events begin or end.'
            : 'Drag the bar to travel through time.'}
        </p>
        <button
          type="button"
          className="button button--quiet timeline__today"
          onClick={onToday}
          disabled={year === MAX_YEAR}
        >
          Go to today
        </button>
      </div>

      <div className="timeline__track">
        <div className="timeline__histogram" aria-hidden="true">
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" focusable="false">
            <rect
              className="timeline__decade"
              x={chart.highlightX}
              y="0"
              width={chart.step}
              height="100"
            />
            {chart.rects.map((rect) => (
              <rect
                key={rect.key}
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                fill={rect.fill}
                opacity={rect.opacity}
              />
            ))}
            <line className="timeline__baseline" x1="0" y1="99.5" x2="1000" y2="99.5" />
          </svg>
        </div>
        <div className="timeline__cursor" aria-hidden="true" />
        <input
          className="timeline__range"
          type="range"
          min={MIN_YEAR}
          max={MAX_YEAR}
          step={1}
          value={year}
          onChange={(event) => onScrub(Number(event.target.value))}
          aria-label="Year"
          aria-valuetext={String(year)}
        />
        <div className="timeline__ticks" aria-hidden="true">
          {TICKS.map((tick, index) => {
            const tickRatio = (tick.year - MIN_YEAR) / (MAX_YEAR - MIN_YEAR);
            return (
              <span
                key={tick.year}
                className={`timeline__tick${index === 0 ? ' timeline__tick--first' : ''}${
                  index === TICKS.length - 1 ? ' timeline__tick--last' : ''
                }${tick.compactHidden ? ' timeline__tick--compact-hidden' : ''}`}
                style={{ '--t': tickRatio } as CSSProperties}
              >
                {tick.year}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
