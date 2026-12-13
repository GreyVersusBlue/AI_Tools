// msd-logic.test.mjs — 117 Map Scale & Distance Generator's arithmetic (H17, AI-174).
// The spec's "Done when" for the pure half: the bar maths against 046's `metersPerMapPixel`, and
// every pair the tool can ask about against the great-circle distance, within 10%; the key's
// numbers match the questions'. Then: the frame's two scales agree along the middle line, the
// bounds are 046's, the cities are the gazetteer's (and the four added ones are pinned), each
// kind of answer is recomputed here independently (distance and its accept range, the "which two"
// uniqueness, the "closer" order by page and by globe, the eight-point direction), seeds are
// deterministic, and the stored-document cleaner.
//   node Tools/map-scale-distance/test/msd-logic.test.mjs   (npm run test:map-scale)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as L from '../msd-logic.js';
import { metersPerMapPixel, fromLatLon } from '../../blank-map-generator/bmg-latlong.js';
import { BASE_MAP_PRESETS } from '../../blank-map-generator/bmg-vector.js';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const bad = [];
let n = 0;
const ok = (c, m) => { n++; if (!c) bad.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m + ': got ' + a + ', want ' + b + ' within ' + tol);

/* An independent great-circle distance (spherical law of cosines, not haversine), so the 10%
   check below does not lean on the module's own formula. */
function globeKm(a, b) {
  const r = d => d * Math.PI / 180;
  const c = Math.sin(r(a.lat)) * Math.sin(r(b.lat)) + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.cos(r(b.lon - a.lon));
  return 6371 * Math.acos(Math.max(-1, Math.min(1, c)));
}

/* 1. bounds are 046's presets */
for (const k of L.MAP_KEYS) {
  const p = BASE_MAP_PRESETS.find(x => x.key === k);
  ok(!!p, k + ' is one of 046\'s presets');
  if (p) eq(L.MAPS[k].bounds, p.bounds, k + ' bounds equal 046\'s');
  ok(fs.existsSync(path.join(site, 'Tools/blank-map-generator/data', L.MAPS[k].file)), k + ': its data file ships');
}

/* 2. cities: inside the crop, at least six, gazetteer values where the gazetteer has them */
const gaz = fs.readFileSync(path.join(site, 'Tools/timeline-builder/tlb-places.js'), 'utf8');
const ADDED = { Dakar: [14.69, -17.44], 'Addis Ababa': [9.03, 38.74], Casablanca: [33.59, -7.61], Kinshasa: [-4.33, 15.31] };
for (const k of L.MAP_KEYS) {
  const m = L.MAPS[k];
  ok(m.cities.length >= 6, k + ' has at least six cities');
  eq(new Set(m.cities.map(c => c.name)).size, m.cities.length, k + ' city names are unique');
  for (const c of m.cities) {
    ok(c.lat < m.bounds.north && c.lat > m.bounds.south && c.lon > m.bounds.west && c.lon < m.bounds.east, k + ': ' + c.name + ' is inside the map');
    if (ADDED[c.name]) { eq([c.lat, c.lon], ADDED[c.name], c.name + ' (added, two sources)'); continue; }
    const esc = c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hit = gaz.match(new RegExp("name: '" + esc + "(?:, [^']*)?', lat: (-?[\\d.]+), lon: (-?[\\d.]+)"));
    ok(!!hit, c.name + ' is in the gazetteer');
    if (hit) eq([c.lat, c.lon], [+hit[1], +hit[2]], c.name + ' coordinates are the gazetteer\'s');
  }
}
eq(L.MAPS.africa.cities.length, 9, 'Africa: the five gazetteer cities and the four added');

/* 3. the frame and the bar */
const KM_PER_DEG = Math.PI / 180 * 6371;
for (const k of L.MAP_KEYS) {
  const f = L.frameFor(L.MAPS[k].bounds);
  near(f.kmPerUnit, metersPerMapPixel(f.calibration, f.width, f.height, f.height / 2) / 1000, 1e-9, k + ': km per unit is metersPerMapPixel at the middle row');
  near(f.midLat, (L.MAPS[k].bounds.north + L.MAPS[k].bounds.south) / 2, 1e-9, k + ': the middle row is the middle latitude');
  near(L.latAt(f, f.height / 2), f.midLat, 1e-9, k + ': toLatLon agrees');
  const nsKmPerUnit = Math.abs(L.MAPS[k].bounds.north - L.MAPS[k].bounds.south) / f.height * KM_PER_DEG;
  near(nsKmPerUnit, f.kmPerUnit, 1e-9, k + ': north-south and east-west scales agree along the middle');
  const c = L.MAPS[k].cities[0];
  eq(L.place(f, c), fromLatLon(f.calibration, f.width, f.height, c.lat, c.lon), k + ': place() is fromLatLon');
  for (const u of ['mi', 'km']) {
    const b = L.scaleBar(f, u);
    ok(!!b, k + ' ' + u + ': a bar');
    near(b.widthUnits * f.kmPerUnit * L.UNITS[u].perKm, b.value, 1e-6, k + ' ' + u + ': the bar is as long as its number says');
    const lead = b.value / Math.pow(10, Math.floor(Math.log10(b.value)));
    ok([1, 2, 5].includes(Math.round(lead * 1e9) / 1e9), k + ' ' + u + ': the bar is a 1-2-5 step (' + b.value + ')');
    ok(b.widthUnits > f.width * 0.15 && b.widthUnits <= f.width * 0.45 + 1e-9, k + ' ' + u + ': the bar is a usable length');
    eq(b.ticks.length, b.parts + 1, k + ' ' + u + ': ticks');
    eq(b.ticks[b.parts].value, b.value, k + ' ' + u + ': the last tick is the bar\'s number');
  }
}

/* 4. haversine sanity against known distances (rounded published figures) */
const city = (k, name) => L.MAPS[k].cities.find(c => c.name === name);
near(L.haversineKm(40.71, -74.01, 34.05, -118.24), 3936, 15, 'New York City to Los Angeles is about 3,940 km');
near(L.haversineKm(51.51, -0.13, 48.86, 2.35), 344, 4, 'London to Paris is about 344 km');
near(L.haversineKm(30.04, 31.24, -33.92, 18.42), 7230, 30, 'Cairo to Cape Town is about 7,230 km');
near(L.haversineKm(city('usa-48', 'Chicago').lat, city('usa-48', 'Chicago').lon, city('usa-48', 'Chicago').lat, city('usa-48', 'Chicago').lon), 0, 1e-9, 'a city to itself is 0');

/* 5. every pair the tool may ask about is within 10% of the globe, on every map */
let askable = 0;
for (const k of L.MAP_KEYS) {
  const f = L.frameFor(L.MAPS[k].bounds);
  for (const p of L.allPairs(f, L.MAPS[k].cities)) {
    const a = L.MAPS[k].cities[p.i], b = L.MAPS[k].cities[p.j];
    const pa = L.place(f, a), pb = L.place(f, b);
    const page = Math.hypot(pb.x - pa.x, pb.y - pa.y) * f.kmPerUnit;
    const g = globeKm(a, b);
    near(p.pageKm, page, 1e-6, k + ' ' + a.name + '-' + b.name + ': page distance');
    near(p.globeKm, g, 0.01, k + ' ' + a.name + '-' + b.name + ': globe distance');
    eq(p.ok, Math.abs(page - g) / g <= 0.10, k + ' ' + a.name + '-' + b.name + ': askable exactly when within 10%');
    if (p.ok) askable++;
  }
}
ok(askable >= 100, 'plenty of askable pairs across the three maps (' + askable + ')');

/* 6. the questions, many seeds, every map, both units */
const STYLE_SEEN = {};
for (const k of L.MAP_KEYS) {
  for (const u of ['mi', 'km']) {
    for (let seed = 1; seed <= 120; seed++) {
      const count = 4 + (seed % 9);
      const r = L.makeQuestions({ map: k, seed, count, unit: u });
      const tag = k + ' ' + u + ' seed ' + seed;
      const f = r.frame;
      eq(r.cities.map(c => c.letter), L.LETTERS, tag + ': six cities lettered A-F');
      ok(r.cities.every(c => L.MAPS[k].cities.some(x => x.name === c.name)), tag + ': cities from the map\'s list');
      ok(L.allPairs(f, r.cities).every(p => p.units >= L.MIN_GAP), tag + ': no two cities on top of each other');
      eq(r.questions.length, count, tag + ': ' + count + ' questions');
      eq(r.questions.map(q => q.n), r.questions.map((_, i) => i + 1), tag + ': numbered 1..n');
      eq(L.keyLines(r.questions).map(l => +l.split('.')[0]), r.questions.map(q => q.n), tag + ': the key\'s numbers are the questions\'');
      const seenDist = new Set();
      const perPair = {};
      for (const q of r.questions) {
        const ms = [q.pair].concat(q.third != null ? [[q.pair[1], q.third]] : []);
        for (const m of ms) { const s = m.slice().sort().join('-'); perPair[s] = (perPair[s] || 0) + 1; }
      }
      ok(Object.values(perPair).every(c => c <= 2), tag + ': no pair of cities is measured in more than two questions');
      for (const q of r.questions) {
        STYLE_SEEN[q.style] = (STYLE_SEEN[q.style] || 0) + 1;
        const [a, b] = q.pair.map(i => r.cities[i]);
        const pa = L.place(f, a), pb = L.place(f, b);
        const pageKm = Math.hypot(pb.x - pa.x, pb.y - pa.y) * f.kmPerUnit;
        const gk = globeKm(a, b);
        ok(Math.abs(pageKm - gk) / gk <= 0.10, tag + ' q' + q.n + ': the pair is within 10% of the globe');
        const pageU = pageKm * L.UNITS[u].perKm;
        ok(q.text.includes(a.letter) || q.style === 'pair', tag + ' q' + q.n + ': the question names its letters');
        if (q.style === 'distance' || q.style === 'pair') {
          const sig = q.pair.slice().sort().join('-');
          ok(!seenDist.has(sig), tag + ' q' + q.n + ': no pair asked twice by distance');
          seenDist.add(sig);
        }
        if (q.style === 'distance') {
          eq(q.text, 'How far is it from ' + a.letter + ' to ' + b.letter + '?', tag + ' q' + q.n + ': text');
          ok(Math.abs(q.value - pageU) <= (pageU < 200 ? 2.5 : pageU < 1000 ? 5 : 25) + 1e-9, tag + ' q' + q.n + ': the answer is the ruler distance, rounded');
          const step = q.value < 500 ? 5 : 10;
          const gU = L.roundAnswer(gk * L.UNITS[u].perKm);
          ok(q.detail.endsWith('along the globe about ' + L.fmt(gU) + ' ' + L.UNITS[u].label + '.'), tag + ' q' + q.n + ': the detail prints the globe distance the range covers');
          ok(q.accept.low <= q.value * 0.9 + 1e-9 && q.accept.high >= q.value * 1.1 - 1e-9, tag + ' q' + q.n + ': accept covers 10% either side');
          ok(q.accept.low <= gU && q.accept.high >= gU, tag + ' q' + q.n + ': accept covers the distance along the globe (' + gU + ')');
          ok(q.accept.low > Math.min(q.value * 0.9, gU) - step && q.accept.high < Math.max(q.value * 1.1, gU) + step, tag + ' q' + q.n + ': and no more than that, to the next step');
          ok(q.answer.includes(L.fmt(q.value)) && q.answer.includes(L.fmt(q.accept.low)) && q.answer.includes(L.fmt(q.accept.high)) && q.answer.includes(L.UNITS[u].label), tag + ' q' + q.n + ': the key text carries the number, the range and the unit');
        } else if (q.style === 'pair') {
          eq(q.answer, a.letter + ' and ' + b.letter, tag + ' q' + q.n + ': answer');
          ok(Math.abs(pageU - q.value) / q.value <= 0.05, tag + ' q' + q.n + ': the pair is within 5% of the asked distance');
          const others = L.allPairs(f, r.cities).filter(p => !(p.i === q.pair[0] && p.j === q.pair[1]));
          ok(others.every(p => Math.abs(p.pageKm * L.UNITS[u].perKm - q.value) / q.value > 0.2), tag + ' q' + q.n + ': no other pair is within 20% of it');
          ok(others.every(p => Math.abs(p.pageKm - pageKm) / pageKm > 0.2), tag + ' q' + q.n + ': nor within 20% of the answer pair\'s own length');
        } else if (q.style === 'closer') {
          const c = r.cities[q.third];
          const pc = L.place(f, c);
          const farKm = Math.hypot(pb.x - pc.x, pb.y - pc.y) * f.kmPerUnit;
          ok(farKm >= pageKm * 1.25, tag + ' q' + q.n + ': the nearer city is clearly nearer on the page');
          ok(globeKm(c, b) > gk, tag + ' q' + q.n + ': and on the globe');
          eq(q.answer, a.letter, tag + ' q' + q.n + ': the answer is the nearer city');
          ok(q.text.startsWith('Is ' + b.letter + ' closer to ') && q.text.includes(a.letter) && q.text.includes(c.letter), tag + ' q' + q.n + ': text');
        } else if (q.style === 'bearing') {
          const deg = (Math.atan2(pb.x - pa.x, pa.y - pb.y) * 180 / Math.PI + 360) % 360;
          const pt = L.COMPASS[Math.round(deg / 45) % 8];
          eq(q.answer, pt + ' (' + L.COMPASS_WORDS[pt] + ')', tag + ' q' + q.n + ': the eight-point direction on the page');
          const off = Math.abs((deg % 45) - 22.5);
          ok(off >= 8, tag + ' q' + q.n + ': at least 8 degrees from the next point');
          ok(q.text.startsWith('In what direction is ' + b.letter + ' from ' + a.letter + '?'), tag + ' q' + q.n + ': text');
          // A teacher with a string on a globe: the shortest route starts and ends on the same point.
          const rr = d => d * Math.PI / 180;
          const brg = (p1, p2) => (Math.atan2(Math.sin(rr(p2.lon - p1.lon)) * Math.cos(rr(p2.lat)),
            Math.cos(rr(p1.lat)) * Math.sin(rr(p2.lat)) - Math.sin(rr(p1.lat)) * Math.cos(rr(p2.lat)) * Math.cos(rr(p2.lon - p1.lon))) * 180 / Math.PI + 360) % 360;
          eq([L.COMPASS[Math.round(brg(a, b) / 45) % 8], L.COMPASS[Math.round(((brg(b, a) + 180) % 360) / 45) % 8]], [pt, pt], tag + ' q' + q.n + ': the globe agrees at the start and the end');
        }
      }
    }
  }
}
for (const s of L.STYLES) ok((STYLE_SEEN[s] || 0) > 100, 'every kind of question is asked (' + s + ': ' + STYLE_SEEN[s] + ')');

/* 7. determinism and options */
eq(L.makeQuestions({ map: 'europe', seed: 42, count: 8, unit: 'km' }).questions, L.makeQuestions({ map: 'europe', seed: 42, count: 8, unit: 'km' }).questions, 'one seed, one worksheet');
ok(JSON.stringify(L.makeQuestions({ map: 'europe', seed: 42 }).cities) !== JSON.stringify(L.makeQuestions({ map: 'europe', seed: 43 }).cities)
  || JSON.stringify(L.makeQuestions({ map: 'europe', seed: 42 }).questions) !== JSON.stringify(L.makeQuestions({ map: 'europe', seed: 43 }).questions), 'another seed, another worksheet');
for (const s of L.STYLES) {
  const r = L.makeQuestions({ map: 'usa-48', seed: 9, count: 5, unit: 'mi', styles: [s] });
  ok(r.questions.length > 0 && r.questions.every(q => q.style === s), 'only ' + s + ' when only it is ticked');
}
eq(L.makeQuestions({ map: 'nowhere', seed: 3, count: 99 }).map, 'usa-48', 'an unknown map falls back to usa-48');
eq(L.makeQuestions({ map: 'africa', seed: 3, count: 99 }).questions.length, 12, 'at most twelve questions');

/* 8. the note and the cleaner */
ok(L.scaleNote(L.frameFor(L.MAPS['usa-48'].bounds)).includes('accurate along the middle of the map (about 37° N)'), 'the USA note names 37° N');
ok(L.scaleNote(L.frameFor(L.MAPS.africa.bounds)).includes('(about 1° N)'), 'the Africa note names 1° N');
eq(L.cleanDoc({ map: 'europe', unit: 'km', count: 10, seed: 5, styles: ['bearing', 'x'], names: false }, 'W'),
  { name: 'W', map: 'europe', unit: 'km', count: 10, seed: 5, styles: ['bearing'], names: false }, 'cleanDoc keeps good fields');
eq(L.cleanDoc({ map: '<b>', unit: 'ft', count: 40, seed: -2, styles: 'all' }, 'X'),
  { name: 'X', map: 'usa-48', unit: 'mi', count: 8, seed: 1, styles: L.STYLES, names: true }, 'cleanDoc replaces bad fields');
eq(L.acceptRange(410), { low: 365, high: 455 }, 'accept range of 410');
eq(L.acceptRange(150), { low: 135, high: 165 }, 'accept range of 150');
eq(L.acceptRange(3000), { low: 2700, high: 3300 }, 'accept range of 3000 (no float creep)');
eq(L.acceptRange(200), { low: 180, high: 220 }, 'accept range of 200');
eq(L.acceptRange(1260, 1554), { low: 1130, high: 1560 }, 'a globe distance past the range widens it');
const creep = [];
for (let v = 5; v <= 6000; v += 5) { const r = L.acceptRange(v); const s = v < 500 ? 5 : 10;
  if (r.high !== Math.ceil(v * 11 / 10 / s - 1e-9) * s || r.low !== Math.floor(v * 9 / 10 / s + 1e-9) * s) creep.push(v); }
eq(creep, [], 'no accept range from 5 to 6000 is padded by a rounding error');
eq(L.scaleNote(L.frameFor(L.MAPS.africa.bounds)).includes('toward both the top and the bottom edges') && L.scaleNote(L.frameFor(L.MAPS['usa-48'].bounds)).includes('toward the top edge, east-west distances measured with the bar come out too long, and toward the bottom edge too short'), true, 'the note says which edge reads long and which short');
eq([L.roundAnswer(148), L.roundAnswer(413), L.roundAnswer(1563)], [150, 410, 1550], 'rounding: fives, tens, fifties');

/* 9. "Which two cities" is drawn on every map (AI-305: it was rare on Europe in miles; AI-313: 1000
   seeds a set, at least 95%, and the 12-question sheet in both units; before, Europe in miles was 66%) */
for (const key of ['usa-48', 'europe', 'africa']) for (const unit of ['mi', 'km']) {
  let has = 0;
  for (let seed = 1; seed <= 1000; seed++) if (L.makeQuestions({ map: key, seed, count: 12, unit }).questions.some(q => q.style === 'pair')) has++;
  ok(has >= 950, key + ' in ' + unit + ': a worksheet of 12 has a "which two" question in at least 95% of seeds (' + has + ' of 1000)');
}
/* the cities do not depend on the unit, so a sheet switched from miles to kilometers keeps its map */
for (const key of ['usa-48', 'europe', 'africa']) for (const seed of [1, 7, 42, 777]) {
  eq(L.makeQuestions({ map: key, seed, unit: 'mi' }).cities, L.makeQuestions({ map: key, seed, unit: 'km' }).cities, key + ' seed ' + seed + ': the same cities in either unit');
}
/* pairTarget's steps: 5 under 100, 10 under 250, 25 under 500, 50 under 2000, 100 above */
{
  const lone = km => [{ ok: true, pageKm: km }, { ok: true, pageKm: km * 3 }];
  const t = km => { const ps = lone(km); return L.pairTarget(ps[0], ps, 'km'); };
  eq([t(87), t(212), t(412), t(1530), t(2440)], [85, 210, 400, 1550, 2400], 'pairTarget rounds to a step that suits the distance');
  eq(L.pairTarget({ ok: true, pageKm: 1000 }, [{ ok: true, pageKm: 1000 }, { ok: true, pageKm: 1150 }], 'km'), 0, 'pairTarget: another pair within 20% means no question');
}
if (bad.length) {
  console.log(bad.slice(0, 40).map(b => '  FAIL ' + b).join('\n'));
  console.log(`msd-logic: ${bad.length} of ${n} checks failed`);
  process.exit(1);
}
console.log(`msd-logic: ${n} checks passed`);
