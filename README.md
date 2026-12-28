# Turning Point

An interactive atlas of world history from 1600 to 2026. A floating Earth sits beside a scrubbable timeline: drag through time and the globe updates with the wars, revolutions, discoveries, epidemics, disasters, migrations, companies and cities active in that year. The right-hand panel lists every active entry and opens into a fuller account.

Built with React, TypeScript, Vite, `globe.gl` and `three-globe`.

## What it does

- **Floating, interactive Earth** built with `globe.gl`. Drag to rotate, scroll or pinch to zoom, click a marker to open its event, or use the arrow keys when the globe has focus. Auto-rotation can be paused, and Recenter returns to the opening view.
- **Scrubbable timeline** under the globe. Drag the bar, click anywhere on the track, step with the arrow keys, or press play to move through only the years that contain recorded events for the active theme. The stacked histogram shows how many events begin in each decade, coloured by theme.
- **3D political map.** Every country outline is drawn on the globe at all times. Present-day countries connected to active events are raised, filled and outlined in the colour of their leading event. Hover any country for its name, or a highlighted country for its active-event count and leading event; click a highlighted country to open that event.
- **Named city pins.** Each active event gets a marker at its place, sized by significance, with a compact label showing the city or place and its country. A collision-aware layout keeps labels readable, hiding only those that cannot fit without overlapping; hovering any marker shows its full headline and leading toll figure, and clicking opens it. Landmark entries carry ripple rings. Space missions are pinned to their Earth launch site.
- **Human toll and results.** For wars, revolutions, epidemics, disasters and migrations, event rows list the best available estimates of deaths, people affected and people displaced. Opening an event shows the full toll cards, a dedicated Result or Aftermath block, a note when estimates are contested, and the sources. Treaties and conferences show their result without invented casualty numbers. Figures are ranges or approximations and are never summed across overlapping events.
- **Founding companies and cities.** Two extra lenses follow the founding and reinvention of institutions: chartered giants such as the East India Company and the VOC, banks and industrial firms, and the technology companies of today, alongside cities from New York and Saint Petersburg to Shenzhen, NEOM and Nusantara. Each carries a Legacy line explaining what it became.
- **Animated conflict and migration layers.** Active war markers carry flickering flames and rising embers. Migration events with known routes draw moving dashed arcs from origin to destination across the globe. Under `prefers-reduced-motion`, embers are hidden and routes become still solid lines.
- **Event panel with detail.** The giant year readout, active-event count, theme filters and event rows all update with the timeline. Selecting a row or marker opens its description, human toll and result, a short "Why it mattered" note, date, place, key figures and a link to the full source.
- **Search** across titles, summaries, places, people, themes and years. Start typing or press `/`.
- **Shareable state.** Year, active theme and open event are kept in the URL (`?year=1944&cat=war&event=...`), so any view can be linked or reloaded.
- **About panel** with reading notes, category definitions, date and border conventions, keyboard shortcuts and credits.

## Dataset

The atlas currently contains **712 curated events** across nine themes. Every entry was checked against an encyclopedia article or a reputable news report; each links to its source.

| Theme | Events | What it covers |
| --- | ---: | --- |
| War and conflict | 200 | Wars, invasions, major battles, atrocities, peace treaties and major attacks |
| Revolution and independence | 146 | Revolutions, uprisings, independence, coups, constitutions and political ruptures |
| Science and technology | 94 | Discoveries, inventions, medicine, computing and technology |
| Disaster | 61 | Earthquakes, eruptions, floods, fires, storms, industrial accidents and financial crashes |
| Mass migration | 46 | Refugee crises, forced transfers, deportations and great migrations |
| Epidemic and famine | 43 | Pandemics, epidemics and mass famines |
| Exploration and discovery | 36 | Voyages, geographic firsts, polar reaches and space milestones |
| Companies and trade | 53 | Chartered companies, banks, industrial firms and the technology giants they became |
| Cities and foundations | 33 | The founding, planning and reinvention of cities that shaped the modern world |

Events are split into seven period files in `src/data/`:

| File | Years | Events |
| --- | --- | ---: |
| `events-1600-1750.json` | 1600 to 1750 | 94 |
| `events-1751-1850.json` | 1751 to 1850 | 110 |
| `events-1851-1913.json` | 1851 to 1913 | 112 |
| `events-1914-1945.json` | 1914 to 1945 | 102 |
| `events-1946-1991.json` | 1946 to 1991 | 111 |
| `events-1992-2014.json` | 1992 to 2014 | 100 |
| `events-2015-2026.json` | 2015 to 2026 | 83 |

### How the data works

Each event follows this schema:

```json
{
  "id": "kebab-case-unique-id",
  "title": "Short headline",
  "category": "war | revolution | science | exploration | epidemic | disaster | migration | company | city",
  "year": 1969,
  "month": 7,
  "day": 20,
  "endYear": 1975,
  "place": "Cape Canaveral, USA",
  "lat": 28.5729,
  "lng": -80.649,
  "iso3": ["USA"],
  "importance": 2,
  "summary": "One-sentence headline.",
  "details": "Two or three sentences of context and consequence.",
  "whyItMattered": "One sentence on the lasting legacy.",
  "people": ["Key figure"],
  "source": "https://en.wikipedia.org/wiki/..."
}
```

- `month`, `day` and `endYear` are optional. `endYear` makes an event active for every year from `year` to `endYear`; that is how wars, pandemics and refugee crises persist while scrubbing.
- `importance` runs from 1 (notable) to 3 (landmark). Landmark rows get a flag, larger markers and ripple rings; all rows can be opened for detail.
- `iso3` lists present-day ISO 3166-1 alpha-3 country codes connected to the event. These drive the highlighted countries on the globe.
- Human-impact and outcome data live beside the event files in seven `impact-YYYY-YYYY.json` files keyed by event id. Every war, revolution, epidemic, disaster, migration, company and city event has an entry; the atlas currently carries **582 enriched events**, with death figures in every period and **114 migration flow routes**. An entry looks like this:

```json
{
  "russia-invasion-ukraine-2022": {
    "deaths": "Tens of thousands of soldiers and over 10,000 civilians",
    "affected": "Over 100,000 wounded; millions deprived of power, water and homes",
    "displaced": "About 10 million displaced inside and outside Ukraine",
    "result": "Unresolved; ongoing as of 2026",
    "note": "Casualty figures are contested and incomplete."
  },
  "ukraine-refugee-crisis": {
    "displaced": "5.7 million refugees; about 8 million internally displaced in 2022",
    "result": "Revived mass refugee protection in Europe and strained housing, schools and asylum systems.",
    "flows": [
      { "from": [50.45, 30.52], "to": [52.23, 21.01], "label": "Kyiv to Warsaw" }
    ]
  }
}
```

- `deaths`, `affected` and `displaced` are display strings, not machine totals, because estimates are ranges, overlap, or count different things. `result` is required for every war, revolution, company and city entry; it displays as Result, Aftermath or Legacy depending on the theme. `flows` is used only on migration entries and draws the dashed route arcs.
- **Caveats:** this is a selective record of turning points, not a complete chronology. Modern borders are used as a reference frame, not as a claim about historic states. Worldwide events are pinned to a representative place; space missions are pinned to their launch site. Dates before 1750 are given to the year or month where sources disagree on the day. Entries for 2026 reflect reporting available in December 2026. Human-toll estimates are contested for many events; use the linked sources and cited notes before quoting a figure as exact.

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173>.

```bash
npm run build      # type-check and produce dist/
npm run preview    # serve the production build on port 4173
```

## Project layout

```text
src/
  App.tsx                  timeline, filter, playback, search and URL state
  components/
    GlobeScene.tsx         globe.gl scene, political borders, markers, rings, war fire, migration arcs and city labels
    Starfield.tsx          seeded star field behind the globe
    Timeline.tsx           scrubbable timeline and stacked decade histogram
    EventPanel.tsx         year, filters, impact rows, toll and result blocks, details and empty states
    TopBar.tsx             brand, search combobox and About trigger
    AboutDialog.tsx        native dialog with reading notes and credits
  data/
    events-*.json          the seven period datasets (712 events)
    impact-*.json          human-toll figures, outcomes, legacies and migration flows (582 entries)
    countries.json         ISO codes, names and centroids
  lib/
    categories.ts          theme metadata
    color.ts               OKLCH token to sRGB conversion for WebGL
    dates.ts               date labels, range checks and active-event logic
    geo.ts                 Natural Earth country outlines and ISO mapping
    impact.ts              human-toll, result and migration-flow accessors
    scene.ts               marker grouping, country highlights, coverage, view centre
    search.ts              weighted event search
  styles/
    tokens.css             fonts, colour, spacing, theme tokens
    base.css               shared reset and accessibility base
    app.css                app screen layout, states and responsive rules
public/
  data/countries-110m.topo.json
  textures/earth-blue-marble.jpg, earth-topology.png
  fonts/host-grotesk-var.woff2, atkinson-mono-var.woff2
scripts/
  validate-data.mjs        schema, range, category and duplicate checks
  clean-data.mjs           typography cleanup and space-launch coordinate fixes
  build-countries.mjs      rebuilds countries.json from world-countries
  screenshot.mjs           viewport screenshots at five sizes
  interaction-test.mjs     end-to-end interaction smoke test
  a11y-test.mjs            axe-core WCAG 2.2 A/AA audit across key states
```

## Checks

```bash
npm run validate:data   # validates all seven period files
npm run build           # TypeScript + production build
npm run test:ui         # requires the dev server on port 5173
npm run test:a11y       # WCAG 2.2 A/AA audit with axe-core on desktop and mobile states
npm run shots           # screenshots at 1440, 1280, 1920, 820 and 390 widths
```

`scripts/interaction-test.mjs` drives the real page in headless Chrome: it opens an event, filters by theme, drags the timeline, searches, opens the About dialog, starts playback and uses keyboard shortcuts. It expects Chrome at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` unless `CHROME_PATH` is set. `npm run validate:data` also checks that every war, revolution, epidemic, disaster and migration event has an impact entry, that every war and revolution entry has a result, and that migration flows are valid coordinates.

## Credits

- Globe rendering: [`globe.gl`](https://github.com/vasturiano/globe.gl) and `three-globe`, built on Three.js.
- Earth imagery: NASA Blue Marble, distributed in the three-globe examples; topology and water maps from the same source.
- Country outlines: Natural Earth 1:110m, via `world-atlas`.
- Country codes and names: `world-countries`.
- Typefaces: Host Grotesk and Atkinson Hyperlegible Mono, both under the SIL Open Font License.
- Icons: `lucide-react`.
- Event summaries are original writing. Each event links to its source article or report; follow those links for full narratives, figures and further reading.
