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
const CATEGORIES = ['war', 'revolution', 'science', 'exploration', 'epidemic', 'disaster', 'migration', 'company', 'city'];
const IMPACT_CATEGORIES = new Set(['war', 'revolution', 'epidemic', 'disaster', 'migration', 'company', 'city']);
const OPTIONAL_IMPACT_CATEGORIES = new Set(['science', 'exploration']);
const RESULT_REQUIRED = new Set(['war', 'revolution', 'company', 'city']);
const errors = [];
const warnings = [];
const seenIds = new Map();
const all = [];
let total = 0;
let impactTotal = 0;
let impactWithDeaths = 0;
let impactWithFlows = 0;

const real = (v) => typeof v === 'string' && v.trim().length > 0;
const isInt = (v) => Number.isInteger(v);
const hasNonAsciiDash = (v) => /[\u2013\u2014]/.test(v);

function validateFlows(flows, where) {
  if (flows === null || flows === undefined) return 0;
  if (!Array.isArray(flows)) {
    errors.push(`${where}: flows must be an array`);
    return 0;
  }
  if (flows.length < 1 || flows.length > 6) errors.push(`${where}: flows length ${flows.length}`);
  let ok = 0;
  flows.forEach((flow, i) => {
    const at = `${where}.flows[${i}]`;
    for (const side of ['from', 'to']) {
      const pair = flow?.[side];
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((n) => Number.isFinite(n))) {
        errors.push(`${at}: ${side} must be [lat, lng]`);
        continue;
      }
      if (Math.abs(pair[0]) > 90 || Math.abs(pair[1]) > 180) errors.push(`${at}: ${side} out of range`);
    }
    if (flow?.label !== undefined && (!real(flow.label) || flow.label.length > 70)) {
      errors.push(`${at}: bad label`);
    }
    if (flow?.from?.[0] === flow?.to?.[0] && flow?.from?.[1] === flow?.to?.[1]) {
      errors.push(`${at}: start and end are identical`);
    }
    ok += 1;
  });
  return ok;
}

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
  const rowById = new Map();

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
    if ('facts' in e) {
      if (!Array.isArray(e.facts) || e.facts.length < 1 || e.facts.length > 4) {
        errors.push(`${where}: facts must be an array of 1-4 strings`);
      } else {
        e.facts.forEach((fact, index) => {
          if (!real(fact) || fact.length > 260) errors.push(`${where}: fact[${index}] length ${fact?.length}`);
          if (typeof fact === 'string' && hasNonAsciiDash(fact)) warnings.push(`${where}: fact[${index}] contains en/em dash`);
        });
      }
    }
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
    rowById.set(e.id, e);
  });

  // Human-impact and outcome enrichment for the same period.
  const impactFile = file.replace(/^events-/, 'impact-');
  const impactPath = path.join(dataDir, impactFile);
  let impact = {};
  if (!fs.existsSync(impactPath)) {
    errors.push(`${impactFile}: missing impact file`);
  } else {
    try {
      impact = JSON.parse(fs.readFileSync(impactPath, 'utf8'));
      if (!impact || typeof impact !== 'object' || Array.isArray(impact)) {
        errors.push(`${impactFile}: top level must be an object keyed by event id`);
        impact = {};
      }
    } catch (err) {
      errors.push(`${impactFile}: invalid JSON (${err.message})`);
    }
  }

  const impactIds = Object.keys(impact);
  impactTotal += impactIds.length;
  let periodDeaths = 0;
  let periodFlows = 0;
  for (const id of impactIds) {
    const row = rowById.get(id);
    const where = `${impactFile} ${id}`;
    if (!row) {
      errors.push(`${where}: id not found in ${file}`);
      continue;
    }
    if (!IMPACT_CATEGORIES.has(row.category) && !OPTIONAL_IMPACT_CATEGORIES.has(row.category)) {
      errors.push(`${where}: unknown category ${row.category} for impact entry`);
    }
    const entry = impact[id];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`${where}: entry must be an object`);
      continue;
    }
    const allowed = new Set(['deaths', 'affected', 'displaced', 'result', 'note', 'flows']);
    for (const key of Object.keys(entry)) if (!allowed.has(key)) errors.push(`${where}: unknown key ${key}`);
    for (const key of ['deaths', 'affected', 'displaced']) {
      const value = entry[key];
      if (value === null || value === undefined) continue;
      if (!real(value)) errors.push(`${where}: ${key} must be a non-empty string or null`);
      else {
        if (value.length > 110) errors.push(`${where}: ${key} length ${value.length}`);
        if (hasNonAsciiDash(value)) warnings.push(`${where}: ${key} contains en/em dash`);
        if (key === 'deaths') periodDeaths += 1;
      }
    }
    for (const key of ['result', 'note']) {
      const value = entry[key];
      if (value === null || value === undefined) continue;
      if (!real(value)) errors.push(`${where}: ${key} must be a non-empty string or null`);
      else {
        const max = key === 'result' ? 200 : 180;
        if (value.length > max) errors.push(`${where}: ${key} length ${value.length}`);
        if (hasNonAsciiDash(value)) warnings.push(`${where}: ${key} contains en/em dash`);
      }
    }
    const hasMetric = ['deaths', 'affected', 'displaced'].some((key) => real(entry[key]));
    if (RESULT_REQUIRED.has(row.category) && !real(entry.result)) {
      errors.push(`${where}: ${row.category} entry needs a result or legacy line`);
    }
    // Treaties, conferences and declarations filed under war can be result-only; epidemics,
    // disasters and migrations must carry at least one human-toll figure.
    if (['epidemic', 'disaster', 'migration'].includes(row.category) && !hasMetric) {
      errors.push(`${where}: needs at least one of deaths, affected or displaced`);
    }
    if (entry.flows !== null && entry.flows !== undefined) {
      if (row.category !== 'migration') errors.push(`${where}: flows are only allowed on migration events`);
      else periodFlows += validateFlows(entry.flows, where);
    }
  }
  if (periodDeaths > 0) impactWithDeaths += 1;

  // Every relevant event needs an impact entry.
  const relevant = rows.filter((row) => IMPACT_CATEGORIES.has(row.category));
  const missingImpact = relevant.filter((row) => !(row.id in impact));
  for (const row of relevant) {
    if (!(row.id in impact)) errors.push(`${impactFile}: missing entry for ${row.id} (${row.category})`);
  }
  impactWithFlows += periodFlows;

  const span = hi - lo + 1;
  const missingYears = [];
  for (let y = lo; y <= hi; y++) if (!years.has(y)) missingYears.push(y);
  console.log(`${file}: ${rows.length} events, ${years.size}/${span} years covered, gaps: ${missingYears.length}${missingYears.length ? ' -> ' + missingYears.join(',') : ''}`);
  console.log('  categories:', Object.entries(catCount).map(([k, v]) => `${k}:${v}`).join('  '));
  console.log(`  ${impactFile}: ${impactIds.length}/${relevant.length} relevant events enriched, ${periodDeaths} death figures, ${periodFlows} migration flows${missingImpact.length ? `, missing: ${missingImpact.map((r) => r.id).join(', ')}` : ''}`);
}

const eraCounts = {};
for (const e of all) eraCounts[e.category] = (eraCounts[e.category] ?? 0) + 1;
const imp = [1, 2, 3].map((n) => all.filter((e) => e.importance === n).length);
console.log(`TOTAL ${total} events | categories ${JSON.stringify(eraCounts)} | importance 1/2/3 = ${imp.join('/')}`);
console.log(`IMPACT ${impactTotal} entries across ${files.length} files | period files with death figures: ${impactWithDeaths}/${files.length} | migration flow routes: ${impactWithFlows}`);
if (warnings.length) console.log(`WARNINGS ${warnings.length}:\n` + warnings.slice(0, 30).map((w) => '  ' + w).join('\n'));
if (errors.length) {
  console.error(`ERRORS ${errors.length}:\n` + errors.slice(0, 80).map((e) => '  ' + e).join('\n'));
  process.exitCode = 1;
} else {
  console.log('Validation passed.');
}
