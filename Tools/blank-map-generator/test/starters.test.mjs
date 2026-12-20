// starters.test.mjs — 046's starter projects (bmg-starters.js) against the map data they are built from (H03,
// AI-208). Pure Node, no port, no browser.
//
// What it holds:
//   - twelve starters (the Silk Road close-up since AI-318, four time lines since WH07); the three P15 ones first, with their names, presets and label sets unchanged (a suite reads
//     them, and a teacher knows them by name);
//   - every name a starter shades is a feature in its base map's own data file (world-countries-110m.json or
//     us-states-10m.json) — the rule that keeps "no new map data" true: a starter shades only what is there;
//   - no region is shaded twice in one map (or one time slice), and every colour and pattern is one 046 offers;
//   - every label, numbered place and line point is inside its base map's bounds, and sits in the country or state
//     it belongs to (PLACED_IN), through pointInRings over the same data (within COAST_TOL at a coast);
//   - the four historical starters open widescreen, say "today's" borders in their note, and keep key captions to
//     CAPTION_MAX characters (the key's caption box; the note carries the rest);
//   - the Louisiana Purchase starter's two slices are 1783 and 1803, in that order;
//   - WH07: the four time lines (US statehood, the Union and the Confederacy 1861, African independence, EU growth) are held
//     to dates written HERE, independently of bmg-starters.js: each slice's blue and gold groups must be exactly the
//     states or countries admitted/independent/joined by that year (and the slice names' counts must add up), so a wrong
//     date in the data cannot pass by being wrong the same way twice. At most 12 slices each, years rising.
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
const US_STATEHOOD = 'US statehood, 1787 to 1959', UNION = 'The Union and the Confederacy, 1861',
  AFRICA = 'African independence, 1950 to 2011', EU = 'Growth of the European Union, 1957 to 2020';
const HISTORICAL = ['Louisiana Purchase', 'Roman Empire', 'Silk Road', 'Silk Road (route close-up)', 'River Valley Civilizations',
  US_STATEHOOD, UNION, AFRICA, EU];
const MAX_SLICES = 12;

// Dates, written independently of the data file (Devon's rule for the history starters: every date checked).
// US: the year each state was admitted (or, for the 13, ratified; Maine and West Virginia are shaded from the start with the
// states they were part of, so they carry their own years here and are exempt from "admitted since").
const ADMITTED = { Delaware: 1787, Pennsylvania: 1787, 'New Jersey': 1787, Georgia: 1788, Connecticut: 1788, Massachusetts: 1788,
  Maryland: 1788, 'South Carolina': 1788, 'New Hampshire': 1788, Virginia: 1788, 'New York': 1788, 'North Carolina': 1789,
  'Rhode Island': 1790, Vermont: 1791, Kentucky: 1792, Tennessee: 1796, Ohio: 1803, Louisiana: 1812, Indiana: 1816, Mississippi: 1817,
  Illinois: 1818, Alabama: 1819, Maine: 1820, Missouri: 1821, Arkansas: 1836, Michigan: 1837, Florida: 1845, Texas: 1845, Iowa: 1846,
  Wisconsin: 1848, California: 1850, Minnesota: 1858, Oregon: 1859, Kansas: 1861, 'West Virginia': 1863, Nevada: 1864, Nebraska: 1867,
  Colorado: 1876, 'North Dakota': 1889, 'South Dakota': 1889, Montana: 1889, Washington: 1889, Idaho: 1890, Wyoming: 1890, Utah: 1896,
  Oklahoma: 1907, 'New Mexico': 1912, Arizona: 1912, Alaska: 1959, Hawaii: 1959 };
const THE_13 = Object.keys(ADMITTED).filter(n => ADMITTED[n] <= 1790 && n !== 'Maine');
// Africa: the year each country of the 110m data became independent (Libya 24 Dec 1951; Eritrea 1993; South Sudan 2011; Namibia 1990;
// Zimbabwe 1980; Guinea-Bissau declared 1973, recognised 1974). Somaliland is shaded with Somalia (1960). W. Sahara has none.
const INDEPENDENT = { Egypt: 1922, Ethiopia: 1941, Liberia: 1847, 'South Africa': 1910, Libya: 1951, Sudan: 1956, Morocco: 1956, Tunisia: 1956,
  Ghana: 1957, Guinea: 1958, Cameroon: 1960, Togo: 1960, Madagascar: 1960, 'Dem. Rep. Congo': 1960, Somalia: 1960, Somaliland: 1960,
  Benin: 1960, Niger: 1960, 'Burkina Faso': 1960, 'Côte d\'Ivoire': 1960, Chad: 1960, 'Central African Rep.': 1960, Congo: 1960, Gabon: 1960,
  Senegal: 1960, Mali: 1960, Nigeria: 1960, Mauritania: 1960, 'Sierra Leone': 1961, Tanzania: 1961, Algeria: 1962, Burundi: 1962,
  Rwanda: 1962, Uganda: 1962, Kenya: 1963, Malawi: 1964, Zambia: 1964, Gambia: 1965, Botswana: 1966, Lesotho: 1966, 'Eq. Guinea': 1968,
  eSwatini: 1968, 'Guinea-Bissau': 1974, Mozambique: 1975, Angola: 1975, Djibouti: 1977, Zimbabwe: 1980, Namibia: 1990, Eritrea: 1993,
  'S. Sudan': 2011 };
// EU: the year each country of the 110m data joined (Malta, 2004, is not in the data; N. Cyprus never; UK 1973, left 2020).
const JOINED = { Belgium: 1957, France: 1957, Germany: 1957, Italy: 1957, Luxembourg: 1957, Netherlands: 1957, Denmark: 1973, Ireland: 1973,
  'United Kingdom': 1973, Greece: 1981, Spain: 1986, Portugal: 1986, Austria: 1995, Finland: 1995, Sweden: 1995, Cyprus: 2004, Czechia: 2004,
  Estonia: 2004, Hungary: 2004, Latvia: 2004, Lithuania: 2004, Poland: 2004, Slovakia: 2004, Slovenia: 2004, Bulgaria: 2007, Romania: 2007,
  Croatia: 2013 };
const UK_LEFT = 2020;
const CLOSE = 'Silk Road (route close-up)';

// Each place's text -> the feature it must fall inside. A river label may sit on the state line, so it names both.
const PLACED_IN = {
  'Mississippi River': ['Arkansas', 'Mississippi'],
  'Spanish Louisiana': ['Nebraska'],
  'Louisiana Purchase, 1803': ['Wyoming'],
  'New Orleans': ['Louisiana'],
  'St. Louis': ['Missouri'],
  'Washington, D.C.': ['District of Columbia', 'Maryland', 'Virginia'],
  'UK left in 2020': ['United Kingdom'],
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

/** The groups of a slice as name sets: 'old' (blue solid), 'new' (gold solid), 'hatch' (blue hatched); anything else is 'other'. */
function groupsOf(slice) {
  const g = { old: new Set(), new: new Set(), hatch: new Set(), other: [] };
  for (const grp of slice.shade || []) {
    const key = grp.color === 'blue' && grp.pattern === 'solid' ? 'old' : grp.color === 'gold' && grp.pattern === 'solid' ? 'new'
      : grp.color === 'blue' && grp.pattern === 'hatch' ? 'hatch' : 'other';
    if (key === 'other') g.other.push(grp); else grp.names.forEach(n => g[key].add(n));
  }
  return g;
}
const sameSet = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
const minus = (a, b) => new Set([...a].filter(x => !b.has(x)));

/** A cumulative time line held to a year table: slice i's blue group is what was in at slice i-1, its gold group what came
    in since. `always` are shaded from the first slice (Maine, West Virginia); `gone(name, year)` drops a name (the UK). */
function checkCumulative(list, name, table, { always = [], gone = () => false, word, extra }) {
  const errs = [], bad = m => errs.push(`${name}: ${m}`);
  const sp = list.find(s => s.name === name);
  if (!sp) return [`${name}: no such starter`];
  const sl = sp.slices || [];
  if (sl.length > MAX_SLICES) bad(`more than ${MAX_SLICES} slices (${sl.length})`);
  const years = sl.map(s => s.year);
  if (years.some((y, i) => i && !(y > years[i - 1]))) bad(`slice years must rise: ${years}`);
  const inBy = y => new Set([...Object.keys(table).filter(n => table[n] <= y && !gone(n, y)), ...always]);
  sl.forEach((s, i) => {
    const g = groupsOf(s);
    const want = inBy(s.year);
    const wantOld = i === 0 ? want : new Set([...inBy(sl[i - 1].year)].filter(n => want.has(n)));
    const wantNew = minus(want, wantOld);
    if (g.other.length || g.hatch.size) bad(`${s.year}: only the blue and gold pair`);
    if (!sameSet(g.old, wantOld)) bad(`${s.year}: blue is missing ${[...minus(wantOld, g.old)]} and has extra ${[...minus(g.old, wantOld)]}`);
    if (!sameSet(g.new, wantNew)) bad(`${s.year}: gold is missing ${[...minus(wantNew, g.new)]} and has extra ${[...minus(g.new, wantNew)]}`);
    if (g.new.size && !s.shade.some(x => x.color === 'gold' && x.caption.startsWith(word))) bad(`${s.year}: the gold row's caption begins "${word}"`);
    if (extra) extra(s, i, g, bad);
  });
  return errs;
}

function checkTimeLines(list) {
  const errs = [], bad = m => errs.push(m);
  // US statehood: Maine and West Virginia are blue from 1790 (outside the table's "admitted since"); the 1959 slice is all 50.
  const ys = ((list.find(s => s.name === US_STATEHOOD) || {}).slices || []).map(s => s.year);
  errs.push(...checkCumulative(list, US_STATEHOOD, ADMITTED, {
    word: 'Joined', always: ['Maine', 'West Virginia'],
    extra(s, i, g, b) {
      const m = /^\d{4}: (\d+) states$/.exec(s.name);
      if (!m) { b(`slice name "${s.name}" is "year: N states"`); return; }
      const inUnion = Object.keys(ADMITTED).filter(x => ADMITTED[x] <= s.year).length;
      if (+m[1] !== inUnion) b(`"${s.name}" but ${inUnion} states had been admitted by ${s.year}`);
      if (!g.old.has('Maine') || !g.old.has('West Virginia')) b(`${s.year}: Maine and West Virginia are blue throughout`);
      const from = i ? ys[i - 1] + 1 : 0, span = from && (Math.floor(from / 100) === Math.floor(s.year / 100) ? `${from}–${String(s.year).slice(2)}` : `${from}–${s.year}`);
      if (i && !s.shade.some(x => x.caption === `Joined ${span}`)) b(`${s.year}: a gold caption "Joined ${span}"`);
    },
  }));
  // The 13 ratified by 1790; Maine (1820) and West Virginia (1863) are in the table with their own years but start blue,
  // so the table check above would otherwise ask for them in gold: they are `always`, and so appear in `want` from slice 0.
  const us = list.find(s => s.name === US_STATEHOOD);
  if (us && us.slices.length) {
    const last = us.slices[us.slices.length - 1], all = groupsOf(last);
    if (last.year !== 1959 || all.old.size + all.new.size !== 50 || !sameSet(new Set([...all.old, ...all.new]), new Set(Object.keys(ADMITTED)))) bad(`${US_STATEHOOD}: the 1959 slice shades the 50 states exactly`);
    if (us.preset !== 'usa-50') bad(`${US_STATEHOOD}: on the 50-state map`);
    if (us.slices[0].year !== 1790 || !sameSet(groupsOf(us.slices[0]).old, new Set([...THE_13, 'Maine', 'West Virginia']))) bad(`${US_STATEHOOD}: the first slice is the 13 with Maine and West Virginia`);
    if (!/Maine/.test(us.note) || !/West Virginia/.test(us.note) || !/1820/.test(us.note) || !/1863/.test(us.note)) bad(`${US_STATEHOOD}: its note says why Maine and West Virginia are shaded from the start`);
  }
  // Africa: the country table; W. Sahara never; the note names what the data lacks.
  errs.push(...checkCumulative(list, AFRICA, INDEPENDENT, {
    word: 'New, ',
    extra(s, i, g, b) { if (g.old.has('W. Sahara') || g.new.has('W. Sahara')) b(`W. Sahara is never shaded`); },
  }));
  const af = list.find(s => s.name === AFRICA);
  if (af) {
    if (af.preset !== 'africa') bad(`${AFRICA}: on the Africa map`);
    if (JSON.stringify(af.slices.map(s => s.year)) !== '[1950,1960,1970,1980,1990,2011]') bad(`${AFRICA}: slices 1950, 1960, 1970, 1980, 1990, 2011`);
    for (const w of ['Cabo Verde', 'Comoros', 'Mauritius', 'São Tomé and Príncipe', 'Seychelles', 'Western Sahara', 'Somaliland', 'Libya', 'Guinea-Bissau']) if (!af.note.includes(w)) bad(`${AFRICA}: its note names ${w}`);
    if (!sameSet(groupsOf(af.slices[0]).old, new Set(['Egypt', 'Ethiopia', 'Liberia', 'South Africa']))) bad(`${AFRICA}: 1950 is Egypt, Ethiopia, Liberia and South Africa`);
  }
  // EU: the UK is in from 1973 and unshaded in 2020, with a label that says why.
  errs.push(...checkCumulative(list, EU, JOINED, {
    word: 'Joined', gone: (n, y) => n === 'United Kingdom' && y >= UK_LEFT,
    extra(s, i, g, b) {
      const uk = g.old.has('United Kingdom') || g.new.has('United Kingdom');
      if (uk !== (s.year >= 1973 && s.year < UK_LEFT)) b(`the UK's shading in ${s.year}`);
      if (s.year >= UK_LEFT && !(s.labels || []).some(l => l[0] === 'UK left in 2020')) b(`${s.year}: the UK is labelled as having left`);
    },
  }));
  const eu = list.find(s => s.name === EU);
  if (eu) {
    if (eu.preset !== 'europe') bad(`${EU}: on the Europe map`);
    if (JSON.stringify(eu.slices.map(s => s.year)) !== '[1957,1973,1981,1986,1995,2004,2007,2013,2020]') bad(`${EU}: slices 1957, 1973, 1981, 1986, 1995, 2004, 2007, 2013, 2020`);
    for (const w of ['Malta', 'N. Cyprus', 'Germany', '1993']) if (!eu.note.includes(w)) bad(`${EU}: its note names ${w}`);
  }
  // Union and Confederacy: 7 then 11 seceded (the order of secession), 4 border slave states, Kansas and West Virginia with the Union.
  const un = list.find(s => s.name === UNION);
  if (!un) bad(`${UNION}: no such starter`);
  else {
    const FEB = ['South Carolina', 'Mississippi', 'Florida', 'Alabama', 'Georgia', 'Louisiana', 'Texas'];
    const JUN = [...FEB, 'Virginia', 'Arkansas', 'North Carolina', 'Tennessee'];
    const BORDER = ['Delaware', 'Maryland', 'Kentucky', 'Missouri'];
    const NOT_STATES = ['Nevada', 'Nebraska', 'Colorado', 'Washington', 'Utah', 'North Dakota', 'South Dakota', 'Montana', 'Idaho', 'Wyoming', 'New Mexico', 'Arizona', 'Oklahoma', 'Alaska', 'Hawaii', 'District of Columbia'];
    if (un.preset !== 'usa-48') bad(`${UNION}: on the lower-48 map`);
    if (JSON.stringify((un.slices || []).map(s => s.year)) !== '[1861,1861]') bad(`${UNION}: two slices, both 1861`);
    (un.slices || []).forEach((s, i) => {
      const g = groupsOf(s), conf = new Set(i ? JUN : FEB);
      if (g.other.length) bad(`${UNION}: ${s.name}: only blue, gold and hatched blue`);
      if (!sameSet(g.new, conf)) bad(`${UNION}: ${s.name}: the Confederacy is ${[...conf]}`);
      if (!sameSet(g.hatch, new Set(BORDER))) bad(`${UNION}: ${s.name}: the border slave states are ${BORDER}`);
      if (!g.old.has('Kansas') || !g.old.has('West Virginia')) bad(`${UNION}: ${s.name}: Kansas and West Virginia are with the Union`);
      if ([...g.old, ...g.new, ...g.hatch].some(n => NOT_STATES.includes(n))) bad(`${UNION}: ${s.name}: territories and the District of Columbia are unshaded`);
      const everyone = new Set([...g.old, ...g.new, ...g.hatch]);
      if (everyone.size !== g.old.size + g.new.size + g.hatch.size) bad(`${UNION}: ${s.name}: a state in two groups`);
      // the blue group is every state of 1861 that is neither Confederate nor border
      const states1861 = Object.keys(ADMITTED).filter(n => ADMITTED[n] <= 1861 && !conf.has(n) && !BORDER.includes(n));
      if (!sameSet(g.old, new Set([...states1861, 'West Virginia']))) bad(`${UNION}: ${s.name}: the Union group is the other states of 1861 and West Virginia`);
    });
    if (!/West Virginia/.test(un.note) || !/1863/.test(un.note) || !/Kansas/.test(un.note)) bad(`${UNION}: its note says West Virginia (1863) and Kansas`);
  }
  return errs;
}

function check(list) {
  const errs = [];
  const bad = m => errs.push(m);
  if (list.length !== 12) bad(`twelve starters, got ${list.length}`);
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
  // Silk Road's line runs through each numbered city, in order; so does the close-up's (AI-318).
  for (const silk of list.filter(s => s.name === 'Silk Road' || s.name === CLOSE)) {
    const pts = (silk.lines && silk.lines[0] && silk.lines[0].points) || [];
    const cities = ((silk.name === CLOSE ? silk.labels : silk.numbered) || []).map(([, lat, lon]) => [lat, lon]);
    if (JSON.stringify(pts) !== JSON.stringify(cities)) bad(`${silk.name}: the route runs through the numbered cities in order`);
  }
  // AI-318: the close-up is the Silk Road starter's route, cities and caveats on its own crop, with the route centred
  // and the key in the top-right corner; the Silk Road starter itself is unchanged and keeps its own preset.
  const silk = list.find(s => s.name === 'Silk Road'), close = list.find(s => s.name === CLOSE);
  if (silk && close) {
    if (silk.preset !== 'silk-road') bad('Silk Road: still on the silk-road preset');
    if (silk.keyCorner) bad('Silk Road: its key still opens where it always did');
    if (close.preset !== 'silk-road-route') bad(`${CLOSE}: on the silk-road-route preset`);
    if (close.keyCorner !== 'top-right') bad(`${CLOSE}: its key opens top right`);
    if (JSON.stringify(close.lines) !== JSON.stringify(silk.lines)) bad(`${CLOSE}: the same route as Silk Road`);
    if (JSON.stringify(close.labels) !== JSON.stringify(silk.numbered) || close.numbered) bad(`${CLOSE}: Silk Road's seven cities, named on the map as labels`);
    if (!close.note || !close.note.endsWith(silk.note.replace(/^Today’s countries; /, '')) || !/63° N/.test(close.note) || !/top right/.test(close.note) || !/named on the map/.test(close.note)) bad(`${CLOSE}: its note says how it differs, then carries Silk Road's caveats`);
    const b = (BASE_MAP_PRESETS.find(p => p.key === close.preset) || {}).bounds;
    const lats = close.lines[0].points.map(p => p[0]), lons = close.lines[0].points.map(p => p[1]);
    const mid = (a) => (Math.min(...a) + Math.max(...a)) / 2;
    if (!b || Math.abs(mid(lats) - (b.north + b.south) / 2) > 1.5 || Math.abs(mid(lons) - (b.west + b.east) / 2) > 1.5) bad(`${CLOSE}: the route is centred on its map`);
  } else bad('both Silk Road starters are there');
  errs.push(...checkTimeLines(list));
  const lp = list.find(s => s.name === 'Louisiana Purchase');
  if (lp && JSON.stringify((lp.slices || []).map(s => s.year)) !== '[1783,1803]') bad('Louisiana Purchase: slices 1783 then 1803');
  return errs;
}

let failed = 0;
const real = check(clone());
real.forEach(e => { console.log('FAIL: ' + e); failed++; });
console.log(`${real.length ? real.length + ' problem(s)' : 'clean'}: ${STARTER_PROJECTS.length} starters`);
// AI-318: the Silk Road preset keeps its bounds (a saved project's labels are placed in their units); the close-up is
// its own preset, north edge 63.
const bounds = k => JSON.stringify((BASE_MAP_PRESETS.find(p => p.key === k) || {}).bounds);
if (bounds('silk-road') !== JSON.stringify({ north: 76, south: 24, west: 30, east: 118 })) { console.log('FAIL: the silk-road preset\'s bounds changed: ' + bounds('silk-road')); failed++; }
if (bounds('silk-road-route') !== JSON.stringify({ north: 63, south: 10, west: 26, east: 119 })) { console.log('FAIL: the silk-road-route preset: ' + bounds('silk-road-route')); failed++; }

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
  'the close-up\'s city moved': s => { find(s, CLOSE).labels[3][1] = 39.6; find(s, CLOSE).lines[0].points[3][0] = 39.6; },
  'the close-up\'s cities back in a numbered key': s => { const c = find(s, CLOSE); c.numbered = c.labels; delete c.labels; },
  'the close-up on the old crop': s => { find(s, CLOSE).preset = 'silk-road'; },
  'the close-up\'s key back in the corner it covers': s => { delete find(s, CLOSE).keyCorner; },
  'the close-up\'s note says nothing of the crop': s => { find(s, CLOSE).note = find(s, 'Silk Road').note; },
  'the Silk Road starter moved to the close-up crop': s => { find(s, 'Silk Road').preset = 'silk-road-route'; },
  'slices out of order': s => { find(s, 'Louisiana Purchase').slices.reverse(); },
  'a state admitted a stretch early': s => { const us = find(s, US_STATEHOOD); us.slices[3].shade[1].names.push('Florida'); us.slices[3].shade[0].names.push('Florida'); },
  'Colorado moved to the wrong slice': s => { const us = find(s, US_STATEHOOD); us.slices[6].shade[1].names = []; us.slices[7].shade[1].names.push('Colorado'); },
  'a slice name with the wrong count': s => { find(s, US_STATEHOOD).slices[4].name = '1850: 30 states'; },
  'the 1959 slice short of Hawaii': s => { find(s, US_STATEHOOD).slices[11].shade[1].names.pop(); },
  'Maine moved out of the 13': s => { const f = find(s, US_STATEHOOD).slices[0].shade[0].names; f.splice(f.indexOf('Maine'), 1); },
  'more than twelve slices': s => { const u = find(s, US_STATEHOOD); u.slices.push({ ...u.slices[11], year: 1960, name: '1960' }); },
  'a statehood year repeated': s => { find(s, US_STATEHOOD).slices[2].year = 1800; },
  'Tennessee a Union state in June 1861': s => { const j = find(s, UNION).slices[1]; j.shade[1].names.pop(); j.shade[0].names.push('Tennessee'); },
  'a border state left out': s => { find(s, UNION).slices[0].shade[2].names.pop(); },
  'Nevada shaded in 1861': s => { find(s, UNION).slices[1].shade[0].names.push('Nevada'); },
  'Kansas dropped from the Union': s => { const u = find(s, UNION).slices[0].shade[0].names; u.splice(u.indexOf('Kansas'), 1); },
  'Zimbabwe independent in 1970': s => { const a = find(s, AFRICA); a.slices[3].shade[1].names = a.slices[3].shade[1].names.filter(n => n !== 'Zimbabwe'); a.slices[2].shade[1].names.push('Zimbabwe'); },
  'Libya in the 1950 slice': s => { find(s, AFRICA).slices[0].shade[0].names.push('Libya'); },
  'W. Sahara shaded': s => { find(s, AFRICA).slices[5].shade[1].names.push('W. Sahara'); },
  'Eritrea in 1990': s => { const a = find(s, AFRICA); a.slices[5].shade[1].names = ['S. Sudan']; a.slices[4].shade[1].names.push('Eritrea'); },
  'Somaliland left out': s => { const g = find(s, AFRICA).slices[1].shade[1]; g.names = g.names.filter(n => n !== 'Somaliland'); },
  'Africa note forgets the missing five': s => { find(s, AFRICA).note = find(s, AFRICA).note.replace('Seychelles', 'Seychelle'); },
  'Croatia joins in 2007': s => { const e = find(s, EU); e.slices[6].shade[1].names.push('Croatia'); e.slices[7].shade[1].names = []; },
  'the UK still shaded in 2020': s => { const e = find(s, EU); e.slices[8].shade[0].names.push('United Kingdom'); },
  'the UK never labelled as gone': s => { delete find(s, EU).slices[8].labels; },
  'Poland joins in 2007': s => { const e = find(s, EU); e.slices[5].shade[1].names = e.slices[5].shade[1].names.filter(n => n !== 'Poland'); e.slices[6].shade[1].names.push('Poland'); },
  'the EU starter on the world map': s => { find(s, EU).preset = 'world'; },
  'an EU gold caption that does not say joined': s => { find(s, EU).slices[3].shade[1].caption = 'New in 1986'; },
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
