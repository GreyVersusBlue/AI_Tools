// labelset-quiz.test.mjs — 062's questions from a saved 046 label set (H10 step 4).
// A checker of this file's own reads the coordinate back out of each question's words,
// finds the places of the set that show there, and holds the answer and the wrong
// choices to them: over every set 046 ships (a teacher's saved set has the same shape),
// seeded random sets and the awkward ones. Mutants show the checker can fail. Also what
// read() makes of a missing, empty, damaged or foreign workspace.
//
//   node Tools/geography-bee-quiz-generator/test/labelset-quiz.test.mjs   (npm run test:geo-bee-labelset)
// Pure Node, no browser, no port. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { BUILT_IN_LABEL_SETS } from '../../blank-map-generator/bmg-label-sets.js';
import { formatLatLon } from '../../blank-map-generator/bmg-latlong.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, '..', 'gbq-labelset.js'), 'utf8');

function load(src) {
  const window = {};
  vm.runInNewContext(src, { window });
  return window.GeographyBeeLabelSet;
}
// Values cross a vm realm; compare and keep them as this realm's plain data.
const plain = v => JSON.parse(JSON.stringify(v));

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return; } failed++; console.log('  FAIL ' + label); };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const COORD = '([0-9]+\\.[0-9])°( [NS])?, ([0-9]+\\.[0-9])°( [EW])?';
const SHORT = new RegExp('^Which place is at about ' + COORD + '\\?$');
const MC = new RegExp('^Which of these is the label at \\(' + COORD + '\\)\\?$');

/** Does a stored number show as these digits and this side? */
const shows = (n, digits, side, plus) => Math.abs(n).toFixed(1) === digits &&
  (side === undefined ? digits === '0.0' || (plus === 'E' && digits === '180.0') : (n < 0) === (side.trim() !== plus));

/** Every way the questions made from `places` could be wrong, as messages. */
const beside = (a, b) => Math.abs(a.lat - b.lat) < 0.5 && Math.min(Math.abs(a.lon - b.lon), 360 - Math.abs(a.lon - b.lon)) < 0.5;

const tooClose = (a, b) => Math.abs(a.lat - b.lat) < 0.1 && Math.min(Math.abs(a.lon - b.lon), 360 - Math.abs(a.lon - b.lon)) < 0.1;

function check(places, made, name) {
  const out = [];
  const want = (cond, msg) => { if (!cond) out.push(name + ': ' + msg); };
  const low = s => s.toLowerCase();
  const asked = new Set();
  const spots = new Set();
  made.items.forEach(item => {
    const m = SHORT.exec(item.q);
    if (!m) { out.push(name + ': unreadable question ' + item.q); return; }
    const at = places.filter(p => shows(p.lat, m[1], m[2], 'N') && shows(p.lon, m[3], m[4], 'E'));
    want(at.length > 0, item.q + ' names no place of the set');
    want(at.every(p => low(p.name) === low(item.a)), item.q + ' answer ' + item.a + ' is not the one name there (' + at.map(p => p.name) + ')');
    want(!spots.has(item.q), item.q + ' is asked twice');
    spots.add(item.q);
    at.forEach(p => asked.add(p));
    want(!places.some(p => low(p.name) !== low(item.a) && at.some(q => low(q.name) === low(item.a) && tooClose(p, q) &&
      !made.clashed.includes(q.name))), item.q + ' another name sits too close to ' + item.a + ' to tell apart');
    const others = item.distractors || [];
    want(!!item.mcQ === others.length > 0, item.q + ' multiple-choice wording without choices, or the other way round');
    if (item.mcQ) {
      const n = MC.exec(item.mcQ);
      want(n && n.slice(1).join() === m.slice(1).join(), item.q + ' the two wordings name different coordinates');
    }
    want(new Set(others.map(low)).size === others.length, item.q + ' a wrong choice is offered twice');
    others.forEach(other => {
      want(low(other) !== low(item.a), item.q + ' the answer is among the wrong choices');
      const where = places.filter(p => low(p.name) === low(other));
      want(where.length > 0, item.q + ' wrong choice ' + other + ' is not in the set');
      want(!where.some(p => at.length && beside(p, at[0])), item.q + ' wrong choice ' + other + ' sits beside the answer');
    });
    // No fewer wrong choices than the set can honestly give.
    const far = new Set(places.filter(p => low(p.name) !== low(item.a)).map(p => low(p.name)));
    places.forEach(p => { if (at.length && beside(p, at[0])) far.delete(low(p.name)); });
    want(others.length >= Math.min(3, far.size), item.q + ' has ' + others.length + ' wrong choices, the set has ' + far.size);
  });
  places.forEach(p => want(asked.has(p) || made.clashed.includes(p.name), p.name + ' is neither asked nor reported'));
  // A reported clash is a real one: another name is within a tenth of a degree.
  made.clashed.forEach(n => {
    want(places.filter(p => p.name === n).some(p => places.some(q => low(q.name) !== low(p.name) && tooClose(p, q))),
      n + ' was left out for a clash it does not have');
  });
  return out;
}

const S = load(SRC);
ok(S.WORKSPACE_KEY === 'bmg_workspace_v1', 'the key is 046’s workspace');
const store = fs.readFileSync(path.join(here, '..', '..', 'blank-map-generator', 'bmg-store.js'), 'utf8');
ok(store.includes('const WORKSPACE_KEY = "bmg_workspace_v1"'), '046 still keeps its workspace there');
ok(store.includes('set.places = places.map(p => ({ name: p.name, lat: p.lat, lon: p.lon }))'), '046 still saves a place as name, lat, lon');
ok(!/localStorage|setItem|removeItem|createStore\(\)(?!,)/.test(SRC.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), 'the module touches no storage');

function rng(seed) { let a = seed; return () => (a = (a * 48271) % 2147483647) / 2147483647; }
/** A crowded random set: few names and a small area, so clashes, repeats and neighbours happen. */
function randomSet(seed) {
  const r = rng(seed);
  const lat0 = r() * 170 - 85, lon0 = seed % 5 === 0 ? 179.5 : r() * 358 - 179;
  const spread = seed % 2 ? 0.3 : 4;
  const wrap = x => ((x + 540) % 360) - 180;
  return Array.from({ length: 1 + Math.floor(r() * 12) }, () => ({
    name: ['Ur', 'ur', 'Kish', 'Uruk', 'Lagash', 'Eridu', 'Susa', 'Mari', 'constructor', '__proto__'][Math.floor(r() * 10)],
    lat: Math.max(-90, Math.min(90, Math.round((lat0 + r() * spread) * 1e4) / 1e4)),
    lon: Math.round(wrap(lon0 + r() * spread) * 1e4) / 1e4,
  }));
}
const AWKWARD = [
  [{ name: 'Null Island', lat: 0, lon: 0 }, { name: 'Date Line', lat: -0.04, lon: 180 }, { name: 'Other side', lat: 12, lon: -180 }],
  [{ name: 'West', lat: 10, lon: -179.9 }, { name: 'East', lat: 10, lon: 179.9 }, { name: 'Far', lat: 10, lon: 0 }],
  [{ name: 'Only', lat: 40.25, lon: -74.05 }],
  [{ name: 'A', lat: 1, lon: 1 }, { name: 'B', lat: 1.01, lon: 1.01 }],
  [{ name: 'Paris', lat: 48.85, lon: 2.35 }, { name: 'Paris', lat: 48.86, lon: 2.34 }, { name: 'Lutetia', lat: 48.86, lon: 2.34 }, { name: 'Lyon', lat: 45.76, lon: 4.84 }],
  [{ name: 'Manhattan', lat: 40.78, lon: -73.97 }, { name: 'Jersey City', lat: 40.72, lon: -74.05 }],
  [{ name: 'Twice', lat: 5, lon: 5 }, { name: 'Twice', lat: 5, lon: 5 }, { name: 'Twice', lat: 30, lon: 30 }],
];
const every = [
  ...BUILT_IN_LABEL_SETS.map(s => [s.name, s.places]),
  ...Array.from({ length: 600 }, (_, i) => ['random ' + (i + 1), randomSet(i + 1)]),
  ...AWKWARD.map((p, i) => ['awkward ' + (i + 1), p]),
];
let questions = 0, wrong = [];
every.forEach(([name, places]) => {
  const made = plain(S.build({ name, places }));
  questions += made.items.length;
  wrong = wrong.concat(check(places, made, name));
});
ok(wrong.length === 0, `${every.length} sets, ${questions} questions checked: ${wrong.length} faults\n    ${wrong.slice(0, 8).join('\n    ')}`);
console.log(`  checked ${questions} questions from ${every.length} sets`);

// 046's readout and these questions write a coordinate the same way, away from the zero and 180 lines.
const r = rng(7);
let differ = 0;
for (let i = 0; i < 4000; i++) {
  const lat = Math.round((r() * 178 - 89) * 1e4) / 1e4, lon = Math.round((r() * 358 - 179) * 1e4) / 1e4;
  if (Math.abs(lat) < 0.1 || Math.abs(lon) < 0.1) continue;
  if (S.formatPlace(lat, lon) !== formatLatLon(lat, lon)) differ++;
}
eq(differ, 0, 'coordinates are written as 046 writes them');
eq(S.formatPlace(40.7128, -74.006), '40.7° N, 74.0° W', 'New York');
eq(S.formatPlace(-0.04, 180), '0.0°, 180.0°', 'the equator and the 180 line have no side');
eq(S.formatPlace(-33.9, -180), '33.9° S, 180.0°', 'nor does -180');

// read()
const ws = labelSets => JSON.stringify({ __v: 1, activeId: 'x', projects: [], labelSets });
const state = raw => plain(S.read(raw)).state;
eq(state(null), 'none', 'no workspace');
eq(state(''), 'none', 'an empty key');
eq(state(ws([])), 'none', 'a workspace with no sets');
eq(state(JSON.stringify({ __v: 1, activeId: 'x', projects: [] })), 'none', 'a workspace from before label sets');
for (const bad of ['{', 'null', '3', '"x"', JSON.stringify({ __v: 2, labelSets: [] }), JSON.stringify({ __v: 1, labelSets: {} })]) {
  eq(state(bad), 'unreadable', 'unreadable: ' + bad);
}
const read = plain(S.read(ws([null, { name: 5, places: [] }, { name: 'No places' }, {
  name: '  ', places: [null, { name: '', lat: 1, lon: 1 }, { name: 'Text', lat: '1', lon: 1 }, { name: 'High', lat: 91, lon: 0 },
    { name: 'Wide', lat: 0, lon: 181 }, { name: 'None', lat: null, lon: 0 }, { name: '  Two \n lines ', lat: 1, lon: 2, extra: 1 }],
}])));
eq(read.sets, [{ id: 'set-3', name: 'Saved places', places: [{ name: 'Two lines', lat: 1, lon: 2 }], dropped: 6 }], 'only usable places are kept, and the rest counted');

// Mutants: each of these is a bug the checker must see.
const MUTANTS = [
  ['the answer is another place', 'a: answer.name', "a: set.places[0].name"],
  ['the latitude side is flipped', "degrees(lat, 'N', 'S')", "degrees(lat, 'S', 'N')"],
  ['latitude and longitude swapped', "degrees(lat, 'N', 'S') + ', ' + degrees(lon, 'E', 'W')", "degrees(lon, 'N', 'S') + ', ' + degrees(lat, 'E', 'W')"],
  ['clashes are asked anyway', 'if (twoNames) {', 'if (false) {'],
  ['only the same shown coordinate is a clash', 'var SAME_DEGREES = 0.1;', 'var SAME_DEGREES = 0.001;'],
  ['the answer is offered as a wrong choice', "seen['$' + answer.name.toLowerCase()] = true;\n", '\n'],
  ['neighbours are offered', 'if (within2(p, answer, NEAR_DEGREES)) seen', 'if (false) seen'],
  ['choices repeat', 'seen[low] = true;\n        distractors', 'distractors'],
  ['the other wording has another coordinate', "item.mcQ = 'Which of these is the label at (' + key", "item.mcQ = 'Which of these is the label at (' + formatPlace(0, 0)"],
  ['a place is silently dropped', 'Object.keys(at).forEach', 'Object.keys(at).slice(1).forEach'],
];
for (const [label, from, to] of MUTANTS) {
  ok(SRC.includes(from), 'mutant text is still in the source: ' + label);
  let src = SRC.replace(from, to);
  // With the answer no longer marked as seen, the neighbour rule would still hide it.
  if (label === 'the answer is offered as a wrong choice') src = src.replace('if (within2(p, answer, NEAR_DEGREES)) seen', 'if (false) seen');
  const M = load(src);
  const caught = every.some(([name, places]) => check(places, plain(M.build({ name, places })), name).length);
  ok(caught, 'mutant caught: ' + label);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
