import { useEffect, useRef, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES } from '../lib/categories';

interface AboutDialogProps {
  open: boolean;
  totalEvents: number;
  onClose: () => void;
}

export function AboutDialog({ open, totalEvents, onClose }: AboutDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="about"
      aria-labelledby="about-title"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="about__sheet">
        <header className="about__head">
          <div>
            <h2 id="about-title">About this atlas</h2>
            <p className="about__standfirst">
              {totalEvents} turning points from year 0 to 2026, plotted where they happened and kept
              alive for as long as they lasted.
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close about panel">
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <div className="about__body" tabIndex={0} aria-label="Atlas notes and credits">
          <section>
            <h3>Reading the globe</h3>
            <p>
              Drag the globe to rotate it, and scroll or pinch to zoom. Country borders are drawn
              across the planet. Countries connected to active events are raised, filled and
              outlined in their theme colour; hover any country for its name and click a highlighted
              country to open its leading event. Each active place gets a marker and a city label
              with its country; labels that cannot fit without overlap step aside, and hovering any
              marker shows its full headline. Click a marker to open its details, turn the globe
              toward it and keep its card in view.
            </p>
            <p>
              Rings mark landmark entries. A country can carry several active events, but it shows
              only one colour at a time, chosen by significance and then by theme. When the year or
              theme changes, the globe turns toward the centre of the active events; Recenter returns
              it to the opening view.
            </p>
          </section>

          <section>
            <h3>Human toll and results</h3>
            <p>
              For wars, revolutions, epidemics, disasters and migrations, event rows list the best
              available estimate of deaths, people affected and people displaced. Opening an event
              shows the full figures, the result or aftermath, and a note when estimates are
              contested. Company and city entries carry a Legacy line instead of toll cards. Figures
              are ranges or approximations, not precise counts, and are never added together across
              overlapping events.
            </p>
            <p>
              Battle markers burn with flickering flames and rising embers, while air raids and
              missile strikes show a falling projectile with an impact ring. Epidemic markers carry a
              small drifting skull-and-crossbones badge, and moving dashed arcs trace refugee and
              migration routes where a direction is known. With reduced motion enabled, flames and
              missiles are hidden, plague badges stay still and routes appear as still lines. Hovering
              any marker shows its leading human-toll figure.
            </p>
          </section>

          <section>
            <h3>Nine lenses</h3>
            <ul className="about__categories">
              {CATEGORIES.map((category) => (
                <li key={category.id}>
                  <span
                    className="about__swatch"
                    style={{ '--chip-color': `var(--cat-${category.id})` } as CSSProperties}
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{category.fullLabel}</strong>
                    <span>{category.blurb}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3>Dates, borders and place</h3>
            <p>
              Long events stay active for every year from their start to their end, so a war begun in
              1939 appears on every timeline stop through 1945. The stacked bars under the timeline
              count events by the decade they begin, coloured by theme, so they will not always match
              the active-event count. Modern borders are a reference frame, not a claim about historic
              states: highlighting Germany for a 1648 treaty means the territory of present-day
              Germany.
            </p>
            <p>
              Worldwide events are pinned to a representative place, and space missions are pinned
              to their Earth launch site. Dates before 1600 are often approximate: they are given to
              the year, or the month where sources agree, and the day is omitted when it is not
              secure. The timeline begins at year 0 as a symbolic start for the Common Era; there was
              no historical year 0 in the traditional calendar, so entries anchored there describe
              conditions around the turn of the era.
            </p>
          </section>

          <section>
            <h3>What the record leaves out</h3>
            <p>
              This is a curated list, not a complete chronology. Everyday life, local history and
              slow change appear only where they meet a dated turning point. Each entry links to an
              encyclopedia article or a news report for the full narrative; where a linked account
              and this summary differ, follow the linked source. Many entries, especially from the
              ancient and medieval worlds, add verified “Interesting facts” beneath the main account.
              Entries for the current year are current as of December 2026.
            </p>
          </section>

          <section>
            <h3>Keyboard and playback</h3>
            <dl className="about__keys">
              <div>
                <dt>
                  <kbd>Space</kbd>
                </dt>
                <dd>Play or pause the timeline, stepping through years when events begin or end.</dd>
              </div>
              <div>
                <dt>
                  <kbd>←</kbd> <kbd>→</kbd>
                </dt>
                <dd>Step one year back or forward.</dd>
              </div>
              <div>
                <dt>
                  <kbd>/</kbd>
                </dt>
                <dd>Search events, people and places.</dd>
              </div>
              <div>
                <dt>Arrow keys</dt>
                <dd>Rotate the globe while it has focus. Plus and minus zoom; Home resets the view.</dd>
              </div>
              <div>
                <dt>
                  <kbd>Esc</kbd>
                </dt>
                <dd>Close this panel or the search results.</dd>
              </div>
            </dl>
          </section>

          <section>
            <h3>Credits</h3>
            <p>
              Earth imagery: NASA Blue Marble, distributed for three-globe. Country outlines:
              Natural Earth, via world-atlas. Typefaces: Host Grotesk and Atkinson Hyperlegible
              Mono, both under the SIL Open Font License. Event summaries are original; each entry
              links to its source.
            </p>
          </section>
        </div>
      </div>
    </dialog>
  );
}
