// label-sets.test.mjs — 046's built-in label sets against the map data they are placed on (H01,
// AI-135). Pure Node, no port, no browser.
//
// What it holds: every set's shape (unique keys, valid place lists, no name twice in a set, lat/lon
// in range, the counts below); the seven original sets still first, in their order, with their
// counts (a saved project may name a key); each new set's base map exists and its hint names that
// map by its label; and the content against the vendored geometry:
//   - a country anchor falls inside that country's feature in world-countries-110m.json
//     (pointInRings from _shared/geo-project.js), through ALIAS for the data's short names;
//     a country the data does not have is on NOT_IN_DATA with the reason, and must still be absent;
//   - a sea or gulf anchor is on no land (world-land-110m.json);
//   - every place lands inside its base map's bounds, except the ones named in OFF_MAP (which the
//     hint has to name too);
//   - a state capital is inside its state (us-states-10m.json), one per state;
//   - a Census region or division anchor is inside a state of that region or division, and the
//     nine divisions cover the fifty states and DC once each, nested in the four regions;
//   - a river that is a state line has its anchor on that line (both states within 0.06°), an
//     inland one is inside its state, and a Great Lake anchor is on no state.
// Then each MUTANT breaks one copy of the data and the suite must notice.
//
//   node Tools/blank-map-generator/test/label-sets.test.mjs   (npm run test:blank-map-label-sets)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILT_IN_LABEL_SETS, isValidPlaceList } from '../bmg-label-sets.js';
import { BASE_MAP_PRESETS } from '../bmg-vector.js';
import { featureRings, pointInRings } from '../../../_shared/geo-project.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(fs.readFileSync(path.join(here, '..', 'data', f), 'utf8'));
const WORLD = load('world-countries-110m.json');
const LAND = load('world-land-110m.json');
const US = load('us-states-10m.json');

// Rings in plain lon/lat, the shape pointInRings() reads ({x, y}).
const ringsOf = f => featureRings(f).map(r => r.map(([x, y]) => ({ x, y })));
const byName = geo => new Map(geo.features.map(f => [f.properties.name, ringsOf(f)]));
const COUNTRY = byName(WORLD);
const STATE = byName(US);
const LAND_RINGS = LAND.features.map(ringsOf);
const onLand = (lat, lon) => LAND_RINGS.some(r => pointInRings(r, lon, lat));
const inState = (name, lat, lon) => pointInRings(STATE.get(name), lon, lat);
const inAnyState = (lat, lon) => [...STATE.values()].some(r => pointInRings(r, lon, lat));

const ORIGINAL = [['continents-oceans', 12], ['thirteen-colonies', 13], ['us-states', 50], ['europe-countries', 41],
  ['africa-countries', 54], ['south-america-countries', 13], ['world-physical', 20]];

// key -> [count, base map preset key]
const NEW = {
  'asia-countries': [48, 'asia'],
  'north-america-countries': [23, 'north-america'],
  'middle-east-countries': [22, 'middle-east'],
  'latin-america-caribbean': [33, 'latin-america'],
  'oceania-countries': [14, 'oceania'],
  'us-state-capitals': [50, 'usa-50'],
  'us-census-regions': [4, 'usa-48'],
  'us-census-divisions': [9, 'usa-48'],
  'us-rivers-lakes': [22, 'usa-48'],
  'world-rivers-lakes': [24, 'world'],
};
const COUNTRY_SETS = ['asia-countries', 'north-america-countries', 'middle-east-countries', 'latin-america-caribbean', 'oceania-countries'];

// The set's name -> the data's feature name, where they differ.
const ALIAS = {
  'Dominican Republic': 'Dominican Rep.',
  'Solomon Islands': 'Solomon Is.',
  'United States': 'United States of America',
};
// Too small for the 1:110m data (no feature at all). The label still goes to its coordinates.
const NOT_IN_DATA = {
  Bahrain: 'island country, under the 110m size cut', Maldives: 'atolls', Singapore: 'city-state, under the size cut',
  'Antigua and Barbuda': 'small islands', Barbados: 'small island', Dominica: 'small island', Grenada: 'small island',
  'Saint Kitts and Nevis': 'small islands', 'Saint Lucia': 'small island', 'Saint Vincent and the Grenadines': 'small islands',
  Kiribati: 'atolls', 'Marshall Islands': 'atolls', Micronesia: 'small islands', Nauru: 'small island', Palau: 'small islands',
  Samoa: 'small islands', Tonga: 'small islands', Tuvalu: 'atolls',
};
const WATERS = new Set(['Red Sea', 'Persian Gulf', 'Mediterranean Sea', 'Arabian Sea', 'Gulf of Aden', 'Black Sea']);
// Places a set's own base map cannot show; "Skip places outside this map" drops them, and the hint says which.
const OFF_MAP = { 'oceania-countries': ['Kiribati', 'Marshall Islands', 'Micronesia', 'Palau', 'Samoa', 'Tonga'] };

const CAPITAL_OF = {
  Montgomery: 'Alabama', Juneau: 'Alaska', Phoenix: 'Arizona', 'Little Rock': 'Arkansas', Sacramento: 'California',
  Denver: 'Colorado', Hartford: 'Connecticut', Dover: 'Delaware', Tallahassee: 'Florida', Atlanta: 'Georgia',
  Honolulu: 'Hawaii', Boise: 'Idaho', Springfield: 'Illinois', Indianapolis: 'Indiana', 'Des Moines': 'Iowa',
  Topeka: 'Kansas', Frankfort: 'Kentucky', 'Baton Rouge': 'Louisiana', Augusta: 'Maine', Annapolis: 'Maryland',
  Boston: 'Massachusetts', Lansing: 'Michigan', 'Saint Paul': 'Minnesota', Jackson: 'Mississippi',
  'Jefferson City': 'Missouri', Helena: 'Montana', Lincoln: 'Nebraska', 'Carson City': 'Nevada', Concord: 'New Hampshire',
  Trenton: 'New Jersey', 'Santa Fe': 'New Mexico', Albany: 'New York', Raleigh: 'North Carolina', Bismarck: 'North Dakota',
  Columbus: 'Ohio', 'Oklahoma City': 'Oklahoma', Salem: 'Oregon', Harrisburg: 'Pennsylvania', Providence: 'Rhode Island',
  Columbia: 'South Carolina', Pierre: 'South Dakota', Nashville: 'Tennessee', Austin: 'Texas', 'Salt Lake City': 'Utah',
  Montpelier: 'Vermont', Richmond: 'Virginia', Olympia: 'Washington', Charleston: 'West Virginia', Madison: 'Wisconsin',
  Cheyenne: 'Wyoming',
};

// The Census Bureau's divisions and the region each sits in.
const DIVISIONS = {
  'New England': ['Northeast', ['Connecticut', 'Maine', 'Massachusetts', 'New Hampshire', 'Rhode Island', 'Vermont']],
  'Middle Atlantic': ['Northeast', ['New Jersey', 'New York', 'Pennsylvania']],
  'East North Central': ['Midwest', ['Illinois', 'Indiana', 'Michigan', 'Ohio', 'Wisconsin']],
  'West North Central': ['Midwest', ['Iowa', 'Kansas', 'Minnesota', 'Missouri', 'Nebraska', 'North Dakota', 'South Dakota']],
  'South Atlantic': ['South', ['Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Maryland', 'North Carolina', 'South Carolina', 'Virginia', 'West Virginia']],
  'East South Central': ['South', ['Alabama', 'Kentucky', 'Mississippi', 'Tennessee']],
  'West South Central': ['South', ['Arkansas', 'Louisiana', 'Oklahoma', 'Texas']],
  Mountain: ['West', ['Arizona', 'Colorado', 'Idaho', 'Montana', 'Nevada', 'New Mexico', 'Utah', 'Wyoming']],
  Pacific: ['West', ['Alaska', 'California', 'Hawaii', 'Oregon', 'Washington']],
};

// River -> the two states whose shared line it is ('(Mexico)' = the outside of the US data), or one state it runs through.
const RIVER_LINE = {
  'Mississippi River': ['Arkansas', 'Mississippi'], 'Missouri River': ['Iowa', 'Nebraska'], 'Ohio River': ['Indiana', 'Kentucky'],
  'Colorado River': ['California', 'Arizona'], 'Columbia River': ['Oregon', 'Washington'], 'Rio Grande': ['Texas', '(Mexico)'],
  'Snake River': ['Idaho', 'Oregon'], 'Potomac River': ['Maryland', 'Virginia'], 'Red River': ['Oklahoma', 'Texas'],
};
const RIVER_IN = { 'Arkansas River': 'Arkansas', 'Hudson River': 'New York', 'Tennessee River': 'Alabama' };
const GREAT_LAKES = ['Lake Superior', 'Lake Michigan', 'Lake Huron', 'Lake Erie', 'Lake Ontario'];
const LAKE_IN = { 'Great Salt Lake': 'Utah', 'Lake Okeechobee': 'Florida', 'Lake Tahoe': 'California', 'Lake Champlain': 'Vermont', 'Lake of the Woods': 'Minnesota' };

/** Every problem with `sets`, as sentences. An empty list is a pass. */
function check(sets) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const keys = sets.map(s => s.key);
  ok(new Set(keys).size === keys.length, 'keys are unique');
  ORIGINAL.forEach(([key, n], i) => {
    ok(sets[i] && sets[i].key === key, `set ${i} is still ${key}`);
    ok(sets[i] && sets[i].places.length === n, `${key} still has ${n} places`);
  });
  ok(sets.length === ORIGINAL.length + Object.keys(NEW).length, `${ORIGINAL.length + Object.keys(NEW).length} sets in all`);
  Object.keys(NEW).forEach((key, i) => ok(keys[ORIGINAL.length + i] === key, `new set ${i} is ${key}, appended in order`));

  for (const s of sets) {
    ok(typeof s.name === 'string' && s.name.trim() && typeof s.hint === 'string' && s.hint.trim(), `${s.key}: has a name and a hint`);
    ok(isValidPlaceList(s.places), `${s.key}: isValidPlaceList`);
    const names = s.places.map(p => p.name);
    ok(new Set(names).size === names.length, `${s.key}: no name twice`);
    for (const p of s.places) ok(p.lat >= -90 && p.lat <= 90 && p.lon >= -180 && p.lon <= 180, `${s.key}: ${p.name} lat/lon in range`);
  }

  const find = key => sets.find(s => s.key === key);
  for (const [key, [n, base]] of Object.entries(NEW)) {
    const s = find(key);
    if (!s) { bad.push(`${key}: missing`); continue; }
    ok(s.places.length === n, `${key}: ${n} places (has ${s.places.length})`);
    const preset = BASE_MAP_PRESETS.find(p => p.key === base);
    ok(!!preset, `${key}: base map ${base} exists`);
    if (!preset) continue;
    ok(s.hint.includes(`${preset.label} base map`), `${key}: hint names the "${preset.label}" base map`);
    const b = preset.bounds, off = OFF_MAP[key] || [];
    for (const p of s.places) {
      const inside = p.lat <= b.north && p.lat >= b.south && p.lon >= b.west && p.lon <= b.east;
      ok(inside !== off.includes(p.name), `${key}: ${p.name} ${off.includes(p.name) ? 'is off' : 'is on'} the ${base} map`);
    }
    for (const name of off) ok(s.hint.includes(name), `${key}: hint names ${name}, which its map leaves off`);
  }

  for (const key of COUNTRY_SETS) {
    const s = find(key);
    if (!s) continue;
    for (const p of s.places) {
      if (WATERS.has(p.name)) { ok(!onLand(p.lat, p.lon), `${key}: ${p.name} is on the water`); continue; }
      const feature = ALIAS[p.name] || p.name;
      if (NOT_IN_DATA[p.name]) {
        ok(!COUNTRY.has(feature), `${key}: ${p.name} is on NOT_IN_DATA but the data has it now`);
        ok(s.hint.includes(p.name.replace(/^the /, '')) || s.hint.includes(`the ${p.name}`), `${key}: hint names ${p.name}, which the data cannot draw`);
        continue;
      }
      ok(COUNTRY.has(feature), `${key}: ${p.name} resolves to a feature (add an ALIAS or NOT_IN_DATA line)`);
      if (COUNTRY.has(feature)) ok(pointInRings(COUNTRY.get(feature), p.lon, p.lat), `${key}: ${p.name}'s anchor is inside ${feature}`);
    }
  }
  for (const key of ['asia-countries', 'middle-east-countries']) {
    const s = find(key);
    if (s) ok(/Natural Earth/.test(s.hint) && /disputed/.test(s.hint), `${key}: the hint says borders follow Natural Earth and some are disputed`);
  }

  const caps = find('us-state-capitals');
  if (caps) {
    const states = new Set();
    for (const p of caps.places) {
      const st = CAPITAL_OF[p.name];
      ok(!!st, `capitals: ${p.name} is on CAPITAL_OF`);
      if (!st) continue;
      states.add(st);
      ok(inState(st, p.lat, p.lon), `capitals: ${p.name} is inside ${st}`);
    }
    ok(states.size === 50, `capitals: fifty different states (${states.size})`);
  }

  const covered = new Map();
  for (const [, members] of Object.values(DIVISIONS)) for (const st of members) covered.set(st, (covered.get(st) || 0) + 1);
  const fifty = new Set(Object.values(CAPITAL_OF));
  ok(covered.size === 51 && [...covered.values()].every(n => n === 1) && [...fifty].every(st => covered.has(st)) && covered.has('District of Columbia'),
    'divisions: the fifty states and DC, once each');
  const regs = find('us-census-regions'), divs = find('us-census-divisions');
  if (divs) for (const p of divs.places) {
    const d = DIVISIONS[p.name];
    ok(!!d, `divisions: ${p.name} is a Census division`);
    if (d) ok(d[1].some(st => STATE.has(st) && inState(st, p.lat, p.lon)), `divisions: ${p.name}'s anchor is in one of its states`);
  }
  if (regs) {
    ok(regs.places.map(p => p.name).sort().join() === 'Midwest,Northeast,South,West', 'regions: the four regions');
    for (const p of regs.places) {
      const members = Object.values(DIVISIONS).filter(([r]) => r === p.name).flatMap(([, m]) => m);
      ok(members.some(st => STATE.has(st) && inState(st, p.lat, p.lon)), `regions: ${p.name}'s anchor is in one of its states`);
    }
    ok(/Delaware, Maryland and Washington, D\.C\. count as the South/.test(regs.hint), 'regions: the hint says where DE, MD and DC go');
  }

  const rivers = find('us-rivers-lakes');
  if (rivers) {
    const R = 0.06;
    const near = (st, lat, lon) => [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R], [R, R], [-R, -R], [R, -R], [-R, R]]
      .some(([a, b]) => st === '(Mexico)' ? !inAnyState(lat + a, lon + b) : inState(st, lat + a, lon + b));
    for (const p of rivers.places) {
      if (RIVER_LINE[p.name]) {
        const [a, b] = RIVER_LINE[p.name];
        ok(near(a, p.lat, p.lon) && near(b, p.lat, p.lon), `rivers: ${p.name}'s anchor is on the ${a}/${b} line`);
      } else if (RIVER_IN[p.name]) ok(inState(RIVER_IN[p.name], p.lat, p.lon), `rivers: ${p.name} is inside ${RIVER_IN[p.name]}`);
      else if (GREAT_LAKES.includes(p.name)) ok(!inAnyState(p.lat, p.lon), `rivers: ${p.name}'s anchor is on open water`);
      else if (LAKE_IN[p.name]) ok(inState(LAKE_IN[p.name], p.lat, p.lon), `rivers: ${p.name} is inside ${LAKE_IN[p.name]}`);
      else bad.push(`rivers: ${p.name} has no check`);
    }
  }
  const world = find('world-rivers-lakes');
  if (world) {
    const caspian = world.places.find(p => p.name === 'Caspian Sea');
    ok(caspian && !onLand(caspian.lat, caspian.lon), 'world: the Caspian Sea anchor is on its water');
    const gbl = world.places.find(p => p.name === 'Great Bear Lake');
    ok(gbl && !onLand(gbl.lat, gbl.lon), 'world: the Great Bear Lake anchor is on its water');
  }
  return bad;
}

let failed = 0;
const real = check(BUILT_IN_LABEL_SETS);
for (const m of real) { console.log('FAIL: ' + m); failed++; }
if (!real.length) console.log(`ok: ${BUILT_IN_LABEL_SETS.length} sets, ${BUILT_IN_LABEL_SETS.reduce((n, s) => n + s.places.length, 0)} places, all checks pass`);

// ---- mutants: one deliberate defect each; check() must report it ----
const clone = () => BUILT_IN_LABEL_SETS.map(s => ({ ...s, places: s.places.map(p => ({ ...p })) }));
const at = (sets, key, name) => sets.find(s => s.key === key).places.find(p => p.name === name);
const MUTANTS = {
  'a capital moved into the next state': s => { at(s, 'us-state-capitals', 'Montpelier').lon = -73.6; },
  'two capitals swapped': s => {
    const a = at(s, 'us-state-capitals', 'Boise'), b = at(s, 'us-state-capitals', 'Helena'); [a.lat, b.lat, a.lon, b.lon] = [b.lat, a.lat, b.lon, a.lon];
  },
  'a country anchor in its neighbour': s => { at(s, 'asia-countries', 'Laos').lon = 100.5; },
  'a country name the data does not know': s => { at(s, 'latin-america-caribbean', 'Haiti').name = 'Hayti'; },
  'a sea anchored on land': s => { at(s, 'middle-east-countries', 'Black Sea').lat = 41.0; },
  'a place off its own map': s => { at(s, 'middle-east-countries', 'Arabian Sea').lon = 64.0; },
  'a duplicate name': s => { at(s, 'oceania-countries', 'Vanuatu').name = 'Fiji'; },
  'a set dropped': s => { s.splice(s.findIndex(x => x.key === 'us-census-regions'), 1); },
  'two sets reordered': s => { const i = s.findIndex(x => x.key === 'europe-countries'); [s[i], s[i + 1]] = [s[i + 1], s[i]]; },
  'a river off its state line': s => { at(s, 'us-rivers-lakes', 'Red River').lat = 34.3; },
  'a Great Lake anchored on the shore': s => { at(s, 'us-rivers-lakes', 'Lake Erie').lat = 41.4; },
  'a division anchored in another division': s => { at(s, 'us-census-divisions', 'Mountain').lon = -100.0; },
  'a hint that forgets the skipped places': s => { const o = s.find(x => x.key === 'oceania-countries'); o.hint = o.hint.replace('Palau', 'Guam'); },
  'a hint without the disputed-borders sentence': s => { const o = s.find(x => x.key === 'middle-east-countries'); o.hint = o.hint.replace('disputed', 'shown'); },
  'a hint naming the wrong base map': s => { const o = s.find(x => x.key === 'asia-countries'); o.hint = o.hint.replace('Asia base map', 'World base map'); },
};
for (const [name, mutate] of Object.entries(MUTANTS)) {
  const s = clone();
  mutate(s);
  const caught = check(s).length > 0;
  if (!caught) { console.log('FAIL: mutant survived: ' + name); failed++; }
}
console.log(`${Object.keys(MUTANTS).length} mutants, ${failed ? 'see failures above' : 'all caught'}`);
if (failed) { console.log(`${failed} failure(s)`); process.exit(1); }
console.log('PASS label-sets');
