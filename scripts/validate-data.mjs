import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'src/data');
const files = fs
  .readdirSync(dataDir)
  .filter((f) => /^events-\d{4}-\d{4}\.json$/.test(f))
  .sort();

const countries = JSON.parse(fs.readFileSync(path.join(dataDir, 'countries.json'), 'utf8'));
const validIso = new Set(countries.map((c) => c.iso3));
const CATEGORIES = ['war', 'revolution', 'science', 'exploration', 'epidemic', 'disaster', 'migration'];
const errors = [];
const warnings = [];
const seenIds = new Map();
let all = [];
let total = 0;

const real = (v) => typeof v === 'string' && v.trim().length > 0;
const isInt = (v) => Number.isInteger(v);
const hasNonAsciiDash = (v) => /[\u2013\u2014]/.test(v);

for (const file of files) {
  const range = file.match(/events-(\d{4})-(\d{4})/);
  const lo = Number(range[1]);
  const hi = Number(range[2]);
  let rows;
  try {
    rows = JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
  } catch (err) {
    errors.push(`${file}: invalid JSON (${err.message})`);
    continue;
  }
  if (!Array.isArray(rows)) {
    errors.push(`${file}: top level must be an array`);
    continue;
  }
  total += rows.length;
  const catCount = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  const years = new Set();
  rows.forEach((e, i) => {
    const where = `${file}[${i}] ${e?.id ?? '(no id)'}`;
    const req = ['id', 'title', 'category', 'year', 'place', 'lat', 'lng', 'iso3', 'importance', 'summary', 'details', 'whyItMattered', 'people', 'source'];
    for (const k of req) if (!(k in (e ?? {}))) errors.push(`${where}: missing ${k}`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id ?? '')) errors.push(`${where}: bad id slug`);
    if (seenIds.has(e.id)) errors.push(`${where}: duplicate id (also in ${seenIds.get(e.id)})`);
    seenIds.set(e.id, file);
    if (!CATEGORIES.includes(e.category)) errors.push(`${where}: bad category ${e.category}`);
    else catCount[e.category]++;
    if (!isInt(e.year) || e.year < lo || e.year > hi) errors.push(`${where}: year ${e.year} outside ${lo}-${hi}`);
    years.add(e.year);
    if (!Number.isFinite(e.lat) || e.lat < -90 || e.lat > 90) errors.push(`${where}: bad lat ${e.lat}`);
    if (!Number.isFinite(e.lng) || e.lng < -180 || e.lng > 180) errors.push(`${where}: bad lng ${e.lng}`);
    if (!isInt(e.importance) || e.importance < 1 || e.importance > 3) errors.push(`${where}: bad importance ${e.importance}`);
    if (!Array.isArray(e.iso3) || e.iso3.length < 1 || e.iso3.length > 14) errors.push(`${where}: iso3 must have 1-14 entries`);
    else for (const code of e.iso3) if (!validIso.has(code)) errors.push(`${where}: unknown iso3 ${code}`);
    if (!real(e.title) || e.title.length > 72) errors.push(`${where}: title length ${e.title?.length}`);
    if (!real(e.summary) || e.summary.length > 170) errors.push(`${where}: summary length ${e.summary?.length}`);
    if (!real(e.details) || e.details.length < 120 || e.details.length > 380) errors.push(`${where}: details length ${e.details?.length}`);
    if (!real(e.whyItMattered) || e.whyItMattered.length > 200) errors.push(`${where}: whyItMattered length ${e.whyItMattered?.length}`);
    if (!real(e.place) || e.place.length > 44) errors.push(`${where}: place length ${e.place?.length}`);
    if (!Array.isArray(e.people)) errors.push(`${where}: people is not array`);
    if (!real(e.source) || !/^https?:\/\//.test(e.source)) errors.push(`${where}: bad source`);
    if ('endYear' in e) {
      if (!isInt(e.endYear) || e.endYear < e.year || e.endYear > 2026) errors.push(`${where}: bad endYear ${e.endYear}`);
    }
    if ('month' in e && (!isInt(e.month) || e.month < 1 || e.month > 12)) errors.push(`${where}: bad month ${e.month}`);
    if ('day' in e && (!isInt(e.day) || e.day < 1 || e.day > 31)) errors.push(`${where}: bad day ${e.day}`);
    for (const k of ['title', 'summary', 'details', 'whyItMattered', 'place']) {
      if (typeof e[k] === 'string' && hasNonAsciiDash(e[k])) warnings.push(`${where}: ${k} contains en/em dash`);
    }
    all.push({ ...e, _file: file });
  });
  const span = hi - lo + 1;
  const missing = [];
  for (let y = lo; y <= hi; y++) if (!years.has(y)) missing.push(y);
  console.log(`${file}: ${rows.length} events, ${years.size}/${span} years covered, gaps: ${missing.length}${missing.length ? ' -> ' + missing.join(',') : ''}`);
  console.log('  categories:', Object.entries(catCount).map(([k, v]) => `${k}:${v}`).join('  '));
}

const eraCounts = {};
for (const e of all) {
  const k = e.category;
  eraCounts[k] = (eraCounts[k] ?? 0) + 1;
}
const imp = [1, 2, 3].map((n) => all.filter((e) => e.importance === n).length);
console.log(`TOTAL ${total} events | categories ${JSON.stringify(eraCounts)} | importance 1/2/3 = ${imp.join('/')}`);
if (warnings.length) console.log(`WARNINGS ${warnings.length}:\n` + warnings.slice(0, 30).map((w) => '  ' + w).join('\n'));
if (errors.length) {
  console.error(`ERRORS ${errors.length}:\n` + errors.slice(0, 80).map((e) => '  ' + e).join('\n'));
  process.exitCode = 1;
} else {
  console.log('Validation passed.');
}
