// datapacks.test.mjs — 046's built-in choropleth data packs (bmg-datapacks.js; wishlist WH08, AI-391).
// Pure Node, no port, no browser.
//
// What it holds:
//   - nine packs, the US four first and then the world five, with unique keys, a source, an "as of", a unit
//     and a preset whose dataset is the pack's;
//   - every pack parses with buildChoropleth on its preset's own data file and leaves nothing unmatched,
//     unreadable or doubled (every name is a feature in world-countries-110m.json or us-states-10m.json);
//   - at least 150 rows for a world pack, and every one of the 50 states in a US pack;
//   - values in plausible ranges (life expectancy 45-90, the two percentages 0-100, median age 25-55,
//     statehood 1787-1959, density and population and GDP per person positive);
//   - the electoral-votes pack equals 115's ecm-data.js APPORTIONMENTS['2020'] state by state (51 rows,
//     538 votes), and the statehood pack has the 50 states once each with the years every textbook gives
//     for a handful of anchors;
//   - packTitle() is "<label> (<source>, <asOf>)".
// Then each MUTANT breaks one copy and the suite must notice.
//
//   node Tools/blank-map-generator/test/datapacks.test.mjs   (npm run test:blank-map-datapacks)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_PACKS, findPack, packTitle } from '../bmg-datapacks.js';
import { buildChoropleth, parseDataRows } from '../bmg-choropleth.js';
import { BASE_MAP_PRESETS } from '../bmg-vector.js';
import { STATES, APPORTIONMENTS } from '../../electoral-college-map/ecm-data.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(fs.readFileSync(path.join(here, '..', 'data', f), 'utf8'));
const NAMES = {
  world: load('world-countries-110m.json').features.map(f => f.properties.name),
  us: load('us-states-10m.json').features.map(f => f.properties.name),
};

const RANGES = {
  'us-density': [0.5, 15000],
  'us-median-age': [25, 55],
  'us-electoral-votes': [3, 60],
  'us-statehood': [1787, 1959],
  'world-population': [1000, 2e9],
  'world-gdp-per-person': [100, 300000],
  'world-life-expectancy': [45, 90],
  'world-urban': [0, 100],
  'world-internet': [0, 100],
};
const ANCHORS = { Delaware: 1787, 'Rhode Island': 1790, Vermont: 1791, Ohio: 1803, California: 1850,
  'West Virginia': 1863, Utah: 1896, Oklahoma: 1907, Arizona: 1912, Alaska: 1959, Hawaii: 1959 };

function check(packs) {
  const fails = [];
  const fail = m => fails.push(m);
  if (packs.length !== 9) fail(`expected 9 packs, found ${packs.length}`);
  const order = packs.map(p => p.dataset).join(',');
  if (order !== 'us,us,us,us,world,world,world,world,world') fail(`order is ${order}, not the US four then the world five`);
  if (new Set(packs.map(p => p.key)).size !== packs.length) fail('duplicate pack keys');
  for (const p of packs) {
    for (const f of ['key', 'label', 'source', 'asOf', 'unit', 'text']) {
      if (typeof p[f] !== 'string' || !p[f].trim()) fail(`${p.key}: no ${f}`);
    }
    const preset = BASE_MAP_PRESETS.find(b => b.key === p.preset);
    if (!preset || preset.dataset !== p.dataset) { fail(`${p.key}: preset ${p.preset} is not a ${p.dataset} map`); continue; }
    const built = buildChoropleth({ text: p.text, regionNames: NAMES[p.dataset] });
    if (!built.ok) fail(`${p.key}: did not shade`);
    if (built.unmatched.length) fail(`${p.key}: unmatched ${built.unmatched.join(', ')}`);
    if (built.unreadable.length) fail(`${p.key}: unreadable ${built.unreadable.join(' | ')}`);
    if (!built.headerSkipped) fail(`${p.key}: no header row`);
    const { rows } = parseDataRows(p.text);
    if (new Set(rows.map(r => r.name)).size !== rows.length) fail(`${p.key}: a name appears twice`);
    if (built.matchedCount !== rows.length) fail(`${p.key}: ${rows.length} rows but ${built.matchedCount} places shaded`);
    const min = p.dataset === 'world' ? 150 : 50;
    if (rows.length < min) fail(`${p.key}: ${rows.length} rows, fewer than ${min}`);
    if (p.dataset === 'us') {
      const have = new Set(rows.map(r => r.name));
      const lacking = STATES.filter(s => s.abbr !== 'DC' && !have.has(s.name)).map(s => s.name);
      if (lacking.length) fail(`${p.key}: no row for ${lacking.join(', ')}`);
    }
    const [lo, hi] = RANGES[p.key] || [NaN, NaN];
    const out = rows.filter(r => !(r.value >= lo && r.value <= hi));
    if (out.length) fail(`${p.key}: out of ${lo}-${hi}: ${out.slice(0, 4).map(r => `${r.name} ${r.value}`).join(', ')}`);
    if (packTitle(p) !== `${p.label} (${p.source}, ${p.asOf})`) fail(`${p.key}: title is "${packTitle(p)}"`);
  }
  const ev = packs.find(p => p.key === 'us-electoral-votes');
  if (ev) {
    const rows = parseDataRows(ev.text).rows;
    const want = APPORTIONMENTS['2020'].votes;
    if (rows.length !== STATES.length) fail(`electoral votes: ${rows.length} rows, want ${STATES.length}`);
    for (const s of STATES) {
      const r = rows.find(x => x.name === s.name);
      if (!r || r.value !== want[s.abbr]) fail(`electoral votes: ${s.name} is ${r && r.value}, ecm-data says ${want[s.abbr]}`);
    }
    const total = rows.reduce((a, r) => a + r.value, 0);
    if (total !== 538) fail(`electoral votes total ${total}, not 538`);
  }
  const sh = packs.find(p => p.key === 'us-statehood');
  if (sh) {
    const rows = parseDataRows(sh.text).rows;
    const states = STATES.filter(s => s.abbr !== 'DC').map(s => s.name).sort();
    if (rows.map(r => r.name).sort().join('|') !== states.join('|')) fail('statehood: not exactly the 50 states');
    for (const [name, year] of Object.entries(ANCHORS)) {
      const r = rows.find(x => x.name === name);
      if (!r || r.value !== year) fail(`statehood: ${name} is ${r && r.value}, want ${year}`);
    }
  }
  return fails;
}

let failed = 0;
const real = check(DATA_PACKS);
if (real.length) { failed++; real.forEach(m => console.log(`FAIL ${m}`)); } else console.log('PASS all nine packs');
if (findPack('world-urban') !== DATA_PACKS[7] || findPack('nope') !== null) { failed++; console.log('FAIL findPack'); }

const copy = () => DATA_PACKS.map(p => ({ ...p }));
const with_ = (key, fn) => { const c = copy(); const p = c.find(x => x.key === key); fn(p); return c; };
const MUTANTS = [
  ['a world row spelled differently', () => with_('world-population', p => { p.text = p.text.replace('\nKazakhstan,', '\nKazakstan,'); })],
  ['a pack missing its source', () => with_('world-urban', p => { p.source = ''; })],
  ['an electoral vote retyped wrong', () => with_('us-electoral-votes', p => { p.text = p.text.replace('Texas, 40', 'Texas, 38'); })],
  ['life expectancy out of range', () => with_('world-life-expectancy', p => { p.text = p.text.replace(/\nJapan, [\d.]+/, '\nJapan, 95'); })],
  ['a percentage over 100', () => with_('world-internet', p => { p.text = p.text.replace(/\nIceland, \d+/, '\nIceland, 120'); })],
  ['a statehood year moved', () => with_('us-statehood', p => { p.text = p.text.replace('Ohio, 1803', 'Ohio, 1802'); })],
  ['a state left out', () => with_('us-median-age', p => { p.text = p.text.split('\n').filter(l => !l.startsWith('Utah,')).join('\n'); })],
  ['a world pack cut short', () => with_('world-gdp-per-person', p => { p.text = p.text.split('\n').slice(0, 120).join('\n'); })],
  ['a pack on the wrong preset', () => with_('us-density', p => { p.preset = 'world'; })],
  ['world packs listed first', () => { const c = copy(); return [...c.slice(4), ...c.slice(0, 4)]; }],
  ['a pack dropped', () => copy().slice(0, 8)],
];
for (const [name, make] of MUTANTS) {
  const fails = check(make());
  if (fails.length) console.log(`PASS mutant caught: ${name} (${fails[0]})`);
  else { failed++; console.log(`FAIL mutant not caught: ${name}`); }
}
if (failed) { console.log(`${failed} failure(s)`); process.exit(1); }
console.log('datapacks: all checks passed');
