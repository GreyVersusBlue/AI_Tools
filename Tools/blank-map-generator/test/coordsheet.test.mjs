// coordsheet.test.mjs — bmg-coordsheet.js on its own (improvement list H02), pure Node, no port.
//
// On the world, lower-48 and Middle East base maps, read from the vendored Natural Earth files the
// page draws: six points come back, each on land (pointInRings over the same region index
// click-to-shade builds), inside the shown area and off its edges, no two within 12% of its width,
// rounded to whole degrees (world, lower 48) or half degrees (Middle East, 39 degrees wide). Every key
// coordinate round-trips: the dot's pixel position, turned back into latitude and longitude with
// toLatLon, is the key's answer within 0.01 degree, and the answer text parses back to the same
// numbers. A Mercator calibration round-trips too. The same seed gives the same points; versions
// 2 to 4 give other points. No region index, an uncalibrated map or an empty area gives none.
// Then each MUTANT re-imports the module with one deliberate defect and the suite must notice.
//
//   node Tools/blank-map-generator/test/coordsheet.test.mjs   (npm run test:blank-map-coordsheet)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '..');
const SRC = fs.readFileSync(path.join(dir, 'bmg-coordsheet.js'), 'utf8');

// Node's fetch cannot read file: URLs; the vector module only needs res.ok and res.json().
globalThis.fetch = async u => {
  const text = fs.readFileSync(new URL(u), 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(text) };
};
const V = await import('../bmg-vector.js');
const { buildRegionIndex, pointInRings } = await import('../bmg-hittest.js');
const L = await import('../bmg-latlong.js');

const MAPS = {};
for (const key of ['world', 'usa-48', 'middle-east']) {
  const preset = V.findPreset(key);
  const size = V.pixelSizeFor(preset.bounds);
  const geo = await V.loadDividedGeoJson(preset);
  const b = preset.bounds;
  MAPS[key] = {
    calibration: { north: b.north, south: b.south, west: b.west, east: b.east, projection: 'equirectangular' },
    size, entries: buildRegionIndex(geo, b, size.width, size.height),
  };
}

function run(C) {
  const fails = [];
  const ok = (c, l) => { if (!c) fails.push(l); };
  const land = (entries, x, y) => entries.some(e => pointInRings(e.rings, x, y));

  for (const [key, m] of Object.entries(MAPS)) {
    const wantStep = key === 'middle-east' ? 0.5 : 1;
    for (const version of [1, 2, 3, 4]) {
      const seed = C.seedFrom('vector:' + key, version);
      const pts = C.pickPoints(m.calibration, m.size, 6, seed, { entries: m.entries });
      ok(pts.length === 6, `${key} v${version}: six points (got ${pts.length})`);
      ok(pts.map(p => p.letter).join('') === 'ABCDEF'.slice(0, pts.length), `${key} v${version}: lettered A to F`);
      for (let i = 1; i < pts.length; i++) ok((pts[i].y > pts[i - 1].y) || (pts[i].y === pts[i - 1].y && pts[i].x >= pts[i - 1].x), `${key} v${version}: letters in reading order`);
      const w = m.size.width, h = m.size.height;
      pts.forEach(p => {
        ok(land(m.entries, p.x, p.y), `${key} v${version} ${p.letter}: on land`);
        ok(Math.abs(p.lat) <= 70, `${key} v${version} ${p.letter}: not in the polar regions (${p.lat})`);
        ok(typeof p.place === 'string' && p.place.length > 0, `${key} v${version} ${p.letter}: names the place under it`);
        ok(p.x >= 0.05 * w && p.x <= 0.95 * w && p.y >= 0.05 * h && p.y <= 0.95 * h, `${key} v${version} ${p.letter}: off the map's edges`);
        ok(Number.isInteger(p.lat / wantStep) && Number.isInteger(p.lon / wantStep), `${key} v${version} ${p.letter}: rounded to ${wantStep} degree (${p.lat}, ${p.lon})`);
        // the round trip: from the dot back to the key
        const back = L.toLatLon(m.calibration, w, h, p.x, p.y);
        ok(Math.abs(back.lat - p.lat) < 0.01 && Math.abs(back.lon - p.lon) < 0.01, `${key} v${version} ${p.letter}: toLatLon of the dot is the key (${back.lat}, ${back.lon} vs ${p.lat}, ${p.lon})`);
        const there = L.fromLatLon(m.calibration, w, h, p.lat, p.lon);
        ok(Math.abs(there.x - p.x) < 1e-6 && Math.abs(there.y - p.y) < 1e-6, `${key} v${version} ${p.letter}: the dot is fromLatLon of the key`);
        const parsed = C.parseAnswer(C.answerText(p));
        ok(parsed && parsed.lat === p.lat && parsed.lon === p.lon, `${key} v${version} ${p.letter}: answer text "${C.answerText(p)}" reads back as the key`);
      });
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        ok(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) >= 0.12 * w, `${key} v${version}: ${pts[i].letter} and ${pts[j].letter} at least 12% of the width apart`);
      }
      const again = C.pickPoints(m.calibration, m.size, 6, seed, { entries: m.entries });
      ok(JSON.stringify(again) === JSON.stringify(pts), `${key} v${version}: the same seed gives the same points`);
    }
    const sets = [1, 2, 3, 4].map(v => JSON.stringify(C.pickPoints(m.calibration, m.size, 6, C.seedFrom('vector:' + key, v), { entries: m.entries }).map(p => [p.lat, p.lon])));
    ok(new Set(sets).size === 4, `${key}: four versions, four different sets of points`);
  }

  // a shown area: every point inside it
  const us = MAPS['usa-48'];
  const area = { x0: us.size.width * 0.5, y0: 0, x1: us.size.width, y1: us.size.height };
  const east = C.pickPoints(us.calibration, us.size, 6, 7, { entries: us.entries, area });
  ok(east.length >= 3, `usa-48 east half: points found (${east.length})`);
  ok(east.every(p => p.x >= area.x0 && p.x <= area.x1), 'usa-48 east half: every point inside the shown area');
  ok(east.every(p => p.lon >= -96), 'usa-48 east half: every longitude east of the middle');

  // a rectangle to keep out of (the compass corner): without it a point lands there, with it none does
  const avoid = [{ x0: us.size.width * 0.5, y0: 0, x1: us.size.width, y1: us.size.height * 0.6 }];
  const inside = p => p.x >= avoid[0].x0 && p.x <= avoid[0].x1 && p.y >= avoid[0].y0 && p.y <= avoid[0].y1;
  ok(C.pickPoints(us.calibration, us.size, 6, 11, { entries: us.entries }).some(inside), 'usa-48 seed 11: a point in the north-east when nothing is avoided');
  const kept = C.pickPoints(us.calibration, us.size, 6, 11, { entries: us.entries, avoid });
  ok(kept.length >= 4 && !kept.some(inside), `usa-48: no point inside an avoided rectangle (${kept.length} points)`);

  // Mercator: the key is still exact
  const merc = { ...MAPS.world.calibration, north: 80, south: -60, projection: 'mercator' };
  const mpts = C.pickPoints(merc, MAPS.world.size, 6, 3, { entries: MAPS.world.entries });
  ok(mpts.length > 0, 'mercator: points found');
  mpts.forEach(p => {
    const back = L.toLatLon(merc, MAPS.world.size.width, MAPS.world.size.height, p.x, p.y);
    ok(Math.abs(back.lat - p.lat) < 0.01 && Math.abs(back.lon - p.lon) < 0.01, `mercator ${p.letter}: round trip within 0.01 degree`);
  });

  // nothing to stand on
  ok(C.pickPoints(MAPS.world.calibration, MAPS.world.size, 6, 1, {}).length === 0, 'no region index: no points');
  ok(C.pickPoints(null, MAPS.world.size, 6, 1, { entries: MAPS.world.entries }).length === 0, 'uncalibrated: no points');
  ok(C.pickPoints(MAPS.world.calibration, MAPS.world.size, 6, 1, { entries: MAPS.world.entries, area: { x0: 10, y0: 10, x1: 10, y1: 50 } }).length === 0, 'an empty area: no points');
  ok(C.pickPoints(MAPS.world.calibration, MAPS.world.size, 9, 1, { entries: MAPS.world.entries }).length === 6, 'never more than six');

  // the answer text
  ok(C.answerText({ lat: 40, lon: -90 }) === '40° N, 90° W', 'answerText 40 N 90 W');
  ok(C.answerText({ lat: -33.5, lon: 151 }) === '33.5° S, 151° E', 'answerText half degrees and the southern hemisphere');
  ok(C.answerText({ lat: 0, lon: 0 }) === '0°, 0°', 'answerText on the equator and prime meridian');
  ok(JSON.stringify(C.answerParts({ lat: 12, lon: -5.5 })) === JSON.stringify({ lat: '12° N', lon: '5.5° W' }), 'answerParts splits latitude and longitude');
  ok(C.roundStep(41) === 1 && C.roundStep(40) === 0.5 && C.roundStep(-58.5) === 1, 'roundStep: whole degrees past 40 degrees wide');
  ok(C.defaultInstructions(1) === 'Write the latitude and longitude of each lettered point to the nearest degree.', 'instructions: the spec\'s sentence');
  ok(/nearest half degree/.test(C.defaultInstructions(0.5)), 'instructions: half degrees on a narrow map');
  ok(C.stepForArea(MAPS['middle-east'].calibration, MAPS['middle-east'].size) === 0.5 && C.stepForArea(MAPS.world.calibration, MAPS.world.size) === 1, 'stepForArea follows the shown span');
  return fails;
}

let failed = 0;
const fails = run(await import('../bmg-coordsheet.js'));
fails.forEach(f => console.log('  FAIL ' + f));
failed += fails.length;
console.log(`coordsheet: ${fails.length ? 'FAILED' : 'all checks passed'} on the real module`);

// Mutants: each one a defect the suite has to see.
const MUTANTS = [
  ['no land test', 'function onLand(entries, x, y) {', 'function onLand(entries, x, y) { return { name: "x" };'],
  ['no spacing', 'if (picked.some(p => Math.hypot(p.x - x, p.y - y) < gap)) continue;', ''],
  ['coordinates not rounded', 'const lat = Math.round((latLo + rand() * (latHi - latLo)) / step) * step;', 'const lat = latLo + rand() * (latHi - latLo);'],
  ['key from the unrounded value', 'picked.push({ lat: clean(lat), lon: clean(lon), x, y, place: hit.name });', 'picked.push({ lat: clean(lat) + 1, lon: clean(lon), x, y, place: hit.name });'],
  ['wrong hemisphere letter', '(value > 0 ? "E" : "W")', '(value > 0 ? "W" : "E")'],
  ['polar points allowed', 'if (!polarOk && Math.abs(lat) > POLAR) continue;', ''],
  ['avoid ignored', 'if (avoid.some(r => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)) continue;', ''],
  ['seed ignored', 'const rand = rng(seed);', 'const rand = rng(1);'],
];
const tmp = path.join(dir, `.coordsheet-mutant-${process.pid}.mjs`);
try {
  for (const [name, from, to] of MUTANTS) {
    if (!SRC.includes(from)) { console.log(`  FAIL mutant "${name}": its target text is gone from bmg-coordsheet.js`); failed++; continue; }
    fs.writeFileSync(tmp, SRC.replace(from, to));
    const m = await import(pathToFileURL(tmp).href + `?m=${encodeURIComponent(name)}`);
    const f = run(m);
    if (f.length) console.log(`  mutant caught: ${name} (${f.length} checks)`);
    else { console.log(`  FAIL mutant "${name}" passed every check`); failed++; }
  }
} finally {
  fs.rmSync(tmp, { force: true });
}

console.log(failed ? `\n${failed} failure(s)` : '\ncoordsheet: OK');
process.exit(failed ? 1 : 0);
