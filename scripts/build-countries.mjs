import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const countries = require('world-countries');

const EXTRA = [
  { cca3: 'XKX', ccn3: 'XKX', name: { common: 'Kosovo' }, latlng: [42.6, 20.9] },
];

const rows = [...countries, ...EXTRA]
  .filter((c) => c.cca3 && c.ccn3)
  .map((c) => ({
    iso3: c.cca3,
    numeric: c.ccn3,
    name: c.name.common,
    lat: Number(c.latlng?.[0]?.toFixed(2) ?? 0),
    lng: Number(c.latlng?.[1]?.toFixed(2) ?? 0),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

fs.writeFileSync(
  new URL('../src/data/countries.json', import.meta.url),
  JSON.stringify(rows, null, 0) + '\n'
);
console.log(`Wrote ${rows.length} countries.`);
