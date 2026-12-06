// starters.test.mjs — 046's starter projects (bmg-starters.js) against the map data they are built from (H03,
// AI-208). Pure Node, no port, no browser.
//
// What it holds:
//   - seven starters; the three P15 ones first, with their names, presets and label sets unchanged (a suite reads
//     them, and a teacher knows them by name);
//   - every name a starter shades is a feature in its base map's own data file (world-countries-110m.json or
//     us-states-10m.json) — the rule that keeps "no new map data" true: a starter shades only what is there;
//   - no region is shaded twice in one map (or one time slice), and every colour and pattern is one 046 offers;
//   - every label, numbered place and line point is inside its base map's bounds, and sits in the country or state
//     it belongs to (PLACED_IN), through pointInRings over the same data (within COAST_TOL at a coast);
//   - the four historical starters open widescreen, say "today's" borders in their note, and keep key captions to
//     CAPTION_MAX characters (the key's caption box; the note carries the rest);
//   - the Louisiana Purchase starter's two slices are 1783 and 1803, in that order.
// Then each MUTANT breaks one copy and the suite must notice.
//
//   node Tools/blank-map-generator/test/starters.test.mjs   (npm run test:blank-map-starters)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STARTER_PROJECTS } from '../bmg-starters.js';
import { BASE_MAP_PRESETS } from '../bmg-vector.js';
import { BUILT_IN_LABEL_SETS } from '../bmg-label-sets.js';
import { PALETTE } from '../bmg-colors.js';
import { REGION_PATTERNS } from '../bmg-regions.js';
import { featureRings, pointInRings } from '../../../_shared/geo-project.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(fs.readFileSync(path.join(here, '..', 'data', f), 'utf8'));
const ringsOf = f => featureRings(f).map(r => r.map(([x, y]) => ({ x, y })));
const byName = geo => new Map(geo.features.map(f => [f.properties.name, ringsOf(f)]));
const DATA = { world: byName(load('world-countries-110m.json')), us: byName(load('us-states-10m.json')) };

const CAPTION_MAX = 22;
// The 1:110m outlines are coarse at a coast: Istanbul and Carthage fall just offshore. A place counts as inside a
// feature when it, or one of eight points COAST_TOL degrees round it, is.
const COAST_TOL = 0.3;
const near = (rings, lat, lon) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
  .some(([a, b]) => pointInRings(rings, lon + b * COAST_TOL, lat + a * COAST_TOL));
const ORIGINAL = [
  ['Europe — countries', 'europe', 'europe-countries'],
  ['United States — states', 'usa-48', 'us-states'],
  ['World — physical features', 'world', 'world-physical'],
];
const HISTORICAL = ['Louisiana Purchase', 'Roman Empire', 'Silk Road', 'River Valley Civilizations'];

// Each place's text -> the feature it must fall inside. A river label may sit on the state line, so it names both.
const PLACED_IN = {
  'Mississippi River': ['Arkansas', 'Mississippi'],
  'Spanish Louisiana': ['Nebraska'],
  'Louisiana Purchase, 1803': ['Wyoming'],
  'New Orleans': ['Louisiana'],
  'St. Louis': ['Missouri'],
  'Washington, D.C.': ['District of Columbia', 'Maryland', 'Virginia'],
  Rome: ['Italy'],
  'Byzantium (Istanbul)': ['Turkey'],
  Alexandria: ['Egypt'],
  Carthage: ['Tunisia'],
  'Londinium (London)': ['United Kingdom'],
  'Chang’an': ['China'],
  Dunhuang: ['China'],
  Kashgar: ['China'],
  Samarkand: ['Uzbekistan'],
  Merv: ['Turkmenistan'],
  Baghdad: ['Iraq'],
  Antioch: ['Turkey'],
  'Mesopotamia, about 3500 BCE': ['Iraq'],
  'Egypt, about 3100 BCE': ['Egypt'],
  'Indus Valley, about 2600 BCE': ['Pakistan'],
  'Shang China, about 1600 BCE': ['China'],
};

const COLORS = new Set(PALETTE.map(c => c.key));
const PATTERNS = new Set(REGION_PATTERNS.map(p => p.key));
const clone = () => JSON.parse(JSON.stringify(STARTER_PROJECTS));

function check(list) {
  const errs = [];
  const bad = m => errs.push(m);
  if (list.length !== 7) bad(`seven starters, got ${list.length}`);
  ORIGINAL.forEach(([name, preset, labelSet], i) => {
    const s = list[i] || {};
    if (s.name !== name || s.preset !== preset || s.labelSet !== labelSet) bad(`starter ${i} is still "${name}" on ${preset} with ${labelSet}`);
  });
  const names = list.map(s => s.name);
  if (new Set(names).size !== names.length) bad('two starters share a name');
  HISTORICAL.forEach(n => { if (!names.includes(n)) bad(`no "${n}" starter`); });

  for (const sp of list) {
    const preset = BASE_MAP_PRESETS.find(p => p.key === sp.preset);
    if (!preset) { bad(`${sp.name}: no base map "${sp.preset}"`); continue; }
    if (sp.labelSet && !BUILT_IN_LABEL_SETS.some(set => set.key === sp.labelSet)) bad(`${sp.name}: no label set "${sp.labelSet}"`);
    const features = DATA[preset.dataset];
    const b = preset.bounds;
    const inBounds = (lat, lon) => lat <= b.north && lat >= b.south && lon >= b.west && lon <= b.east;
    const parts = sp.slices || [sp];
    if (sp.slices && (sp.shade || sp.labels || sp.lines || sp.numbered)) bad(`${sp.name}: a starter with slices keeps its layers inside them`);
    for (const part of parts) {
      const where = sp.name + (sp.slices ? ` / ${part.name}` : '');
      const shaded = new Set();
      for (const g of part.shade || []) {
        if (!COLORS.has(g.color)) bad(`${where}: colour "${g.color}" is not one 046 offers`);
        if (!PATTERNS.has(g.pattern)) bad(`${where}: pattern "${g.pattern}" is not one 046 offers`);
        if (!g.names || !g.names.length) bad(`${where}: an empty shading group`);
        if (HISTORICAL.includes(sp.name) && !(g.caption && g.caption.length <= CAPTION_MAX)) bad(`${where}: caption "${g.caption}" missing or over ${CAPTION_MAX} characters`);
        for (const n of g.names || []) {
          if (!features.has(n)) bad(`${where}: "${n}" is not a region in the ${preset.dataset} data`);
          if (shaded.has(n)) bad(`${where}: "${n}" is shaded twice`);
          shaded.add(n);
        }
      }
      const keys = (part.shade || []).map(g => g.color + '::' + g.pattern);
      if (new Set(keys).size !== keys.length) bad(`${where}: two shading groups share a key row`);
      const places = [...(part.labels || []), ...(part.numbered || [])];
      for (const [text, lat, lon] of places) {
        if (!inBounds(lat, lon)) bad(`${where}: "${text}" (${lat}, ${lon}) is off the ${preset.key} map`);
        const want = PLACED_IN[text];
        if (!want) { bad(`${where}: "${text}" has no PLACED_IN entry`); continue; }
        if (!want.some(f => features.has(f) && near(features.get(f), lat, lon))) bad(`${where}: "${text}" (${lat}, ${lon}) is not inside ${want.join(' or ')}`);
      }
      for (const ln of part.lines || []) {
        if (!COLORS.has(ln.color)) bad(`${where}: line colour "${ln.color}"`);
        if (!(ln.points && ln.points.length >= 2)) bad(`${where}: a line needs two points`);
        for (const [lat, lon] of ln.points || []) if (!inBounds(lat, lon)) bad(`${where}: line point (${lat}, ${lon}) is off the map`);
        if (!(ln.caption && ln.caption.length <= CAPTION_MAX)) bad(`${where}: line caption "${ln.caption}"`);
      }
      for (const [text] of part.numbered || []) if (text.length > CAPTION_MAX) bad(`${where}: numbered caption "${text}" over ${CAPTION_MAX}`);
    }
    if (HISTORICAL.includes(sp.name)) {
      if (sp.page !== 'widescreen') bad(`${sp.name}: opens widescreen`);
      if (!/today’s/i.test(sp.note || '')) bad(`${sp.name}: its note says these are today’s borders`);
      if (!sp.blurb) bad(`${sp.name}: a blurb for the button`);
    }
  }
  // Silk Road's line runs through each numbered city, in order.
  const silk = list.find(s => s.name === 'Silk Road');
  if (silk) {
    const pts = (silk.lines && silk.lines[0] && silk.lines[0].points) || [];
    const cities = (silk.numbered || []).map(([, lat, lon]) => [lat, lon]);
    if (JSON.stringify(pts) !== JSON.stringify(cities)) bad('Silk Road: the route runs through the numbered cities in order');
  }
  const lp = list.find(s => s.name === 'Louisiana Purchase');
  if (lp && JSON.stringify((lp.slices || []).map(s => s.year)) !== '[1783,1803]') bad('Louisiana Purchase: slices 1783 then 1803');
  return errs;
}

let failed = 0;
const real = check(clone());
real.forEach(e => { console.log('FAIL: ' + e); failed++; });
console.log(`${real.length ? real.length + ' problem(s)' : 'clean'}: ${STARTER_PROJECTS.length} starters`);

const find = (s, name) => s.find(x => x.name === name);
const MUTANTS = {
  'a misspelt country': s => { find(s, 'Roman Empire').shade[0].names[0] = 'Itlay'; },
  'a state that is not in the data': s => { find(s, 'Louisiana Purchase').slices[1].shade[2].names.push('Louisiana Territory'); },
  'a region shaded twice in one slice': s => { find(s, 'Louisiana Purchase').slices[0].shade[1].names.push('Ohio'); },
  'a city in the wrong country': s => { const c = find(s, 'Roman Empire').labels.find(l => l[0] === 'Carthage'); c[2] = 3.0; },
  'latitude and longitude swapped': s => { const c = find(s, 'Silk Road').numbered.find(l => l[0] === 'Merv'); [c[1], c[2]] = [c[2], c[1]]; },
  'a place off its map': s => { find(s, 'River Valley Civilizations').labels[1][2] = 20.0; },
  'a colour 046 does not offer': s => { find(s, 'River Valley Civilizations').shade[0].color = 'pink'; },
  'a caption too long for the key': s => { find(s, 'Roman Empire').shade[1].caption = 'Only partly inside the empire at its height'; },
  'an original starter renamed': s => { s[1].name = 'USA — states'; },
  'a starter dropped': s => { s.splice(4, 1); },
  'the route out of step with its cities': s => { find(s, 'Silk Road').lines[0].points.reverse(); },
  'slices out of order': s => { find(s, 'Louisiana Purchase').slices.reverse(); },
  'the today’s-borders note dropped': s => { find(s, 'Roman Empire').note = 'The empire about AD 117.'; },
};
for (const [name, mutate] of Object.entries(MUTANTS)) {
  const s = clone();
  mutate(s);
  if (!check(s).length) { console.log('FAIL: mutant survived: ' + name); failed++; }
}
console.log(`${Object.keys(MUTANTS).length} mutants, ${failed ? 'see failures above' : 'all caught'}`);
if (failed) { console.log(`${failed} failure(s)`); process.exit(1); }
console.log('PASS starters');
