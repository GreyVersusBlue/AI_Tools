// import.test.mjs — 060's "Fill from PE Stations", the pure half
// (Tools/fitness-skill-assessment-tracker/fsat-import.js, wishlist WG18).
//
//   node Tools/fitness-skill-assessment-tracker/test/import.test.mjs
//
// What it holds: which 021 units are offered (scored stations only); a scored
// station's unit decides time or count; an existing event is matched by name and
// keeps its type; students match the roster ignoring case and spacing and are
// written with the roster's spelling; unmatched names, unreadable values, blanks,
// unchanged scores and replaced scores are each counted apart; a plan changes
// nothing; apply writes exactly the plan (pre or post) and touches no other cell,
// event or class field; the 021 value is never changed. Every name is invented.
// Exits 1 on any failure.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
await import(pathToFileURL(path.join(here, '..', 'fsat-core.js')).href);
await import(pathToFileURL(path.join(here, '..', 'fsat-import.js')).href);
const F = globalThis.FsatCore, I = globalThis.FsatImport;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const UNIT = {
  name: 'Fitness Day',
  stations: [
    { id: 'st1', name: 'Curl-Ups', scored: true, scoreUnit: 'reps', isRest: false },
    { id: 'st2', name: 'Shuttle Run', scored: true, scoreUnit: 'seconds', isRest: false },
    { id: 'st3', name: 'Water', scored: false, scoreUnit: '', isRest: true },
    { id: 'st4', name: 'Skipping', scored: false, scoreUnit: '', isRest: false },
    { id: 'st5', name: 'Rest / Record', scored: true, scoreUnit: 'x', isRest: true },
  ],
  scores: {
    st1: { 'Ana Lopez': '20', 'ben  cole': '31', 'Cy Dunn': '', 'Zed Nobody': '9', 'Dee Park': 'lots' },
    st2: { 'Ana Lopez': '12.5', 'Ben Cole': '1:05', 'Dee Park': '9' },
    st3: { 'Ana Lopez': '99' },
  },
};
const STORE = { current: 'Fitness Day', projects: { 'Fitness Day': UNIT, 'No scores here': { name: 'No scores here', stations: [{ id: 'a', name: 'Dribble', scored: false }], scores: {} }, 'Empty scored': { stations: [{ id: 'b', name: 'Jump', scored: true, scoreUnit: 'cm' }], scores: {} } } };
const RAW = JSON.stringify(STORE);

const mkClass = () => ({
  roster: ['Ana Lopez', 'Ben Cole', 'Cy Dunn', 'Dee Park', 'Eli Ross'],
  events: [{ id: 'e1', name: 'Push-ups', type: 'count' }, { id: 'e2', name: 'curl-ups', type: 'count' }],
  results: { 'Ana Lopez|e2': '15', 'Ben Cole|e2': '31', 'Eli Ross|e1': '7' },
  post: {},
});
const snap = (x) => JSON.stringify(x);

console.log('units');
eq(I.units(RAW), [{ name: 'Empty scored', stations: 1, scores: 0 }, { name: 'Fitness Day', stations: 2, scores: 7 }], 'units with a scored station, by name; a unit with none is not offered');
eq(I.units(STORE).length, 2, 'an object works as well as a string');
eq(I.units('not json'), [], 'junk: none');
eq(I.units(null), [], 'nothing: none');
eq(I.units('{"projects":5}'), [], 'projects not an object: none');
eq(I.unitOf(RAW, 'Fitness Day').stations.length, 5, 'unitOf finds it');
eq(I.unitOf(RAW, 'Nope'), null, 'unitOf of a missing unit');

console.log('type');
for (const [u, t] of [['seconds', 'time'], ['Seconds', 'time'], [' time ', 'time'], ['sec', 'time'], ['reps', 'count'], ['inches', 'count'], ['', 'count'], ['minutes', 'count'], ['laps', 'count']]) eq(I.typeOfUnit(u), t, `unit "${u}" is a ${t} event`);

console.log('plan');
const cls = mkClass(); const before = snap(cls);
const p = I.plan(UNIT, cls, F, 'pre');
eq(snap(cls), before, 'a plan changes nothing');
eq(p.events.map((e) => [e.name, e.type, e.eventId, e.isNew]), [['curl-ups', 'count', 'e2', false], ['Shuttle Run', 'time', null, true]], 'curl-ups matches by name (any case) and keeps its event; the shuttle run is new, a time event');
eq(p.writes.map((w) => [w.student, w.event, w.value, w.replaces]), [
  ['Ana Lopez', 'curl-ups', '20', '15'],
  ['Ana Lopez', 'Shuttle Run', '12.5', null],
  ['Ben Cole', 'Shuttle Run', '1:05', null],
  ['Dee Park', 'Shuttle Run', '9', null],
], 'Ana replaces 15 with 20; Ben\'s 31 already matches so it is not a write; Dee\'s 9 is a shuttle time');
eq(p.same, 1, 'one score already matched');
eq(p.replaces, 1, 'one score would replace a different one');
eq(p.unmatched, ['Zed Nobody'], 'a name not in the roster is listed, not written');
eq(p.unreadable, [{ student: 'Dee Park', event: 'curl-ups', value: 'lots' }], 'a count that is not a number is listed, not written');
eq(p.noRoster, false, 'the class has a roster');
ok(!p.writes.some((w) => w.student === 'Cy Dunn'), 'a blank score is skipped');
ok(!p.events.some((e) => e.name === 'Water' || e.name === 'Skipping' || e.name === 'Rest / Record'), 'rest and unscored stations are not events');
eq(I.plan(UNIT, { roster: [], events: [], results: {}, post: {} }, F, 'pre').noRoster, true, 'an empty roster is flagged');

eq(p.writes.length, 4, 'four writes: Ana x2, Ben x1, Dee\'s shuttle time');

console.log('apply');
let n = 0;
const idFn = () => 'new' + (++n);
const target = mkClass();
const res = I.apply(target, p, F, idFn);
eq(res, { eventsAdded: 1, written: p.writes.length }, 'apply reports what it did');
eq(target.events.map((e) => e.id + ':' + e.type), ['e1:count', 'e2:count', 'new1:time'], 'one event added, none changed');
eq(target.results['Ana Lopez|e2'], '20', 'the replaced score is written');
eq(target.results['Ana Lopez|new1'], '12.5', 'the new event gets its score');
eq(target.results['Ben Cole|new1'], '1:05', 'a mm:ss time is kept as typed');
eq(target.results['Ben Cole|e2'], '31', 'a matching score is untouched');
eq(target.results['Eli Ross|e1'], '7', 'a cell the plan does not name is untouched');
eq(target.post, {}, 'the post-test is untouched by a pre-test fill');
ok(!Object.keys(target.results).some((k) => k.startsWith('Zed')), 'no unmatched name was written');
eq(Object.keys(target).sort(), ['events', 'post', 'results', 'roster'], 'no new field on the class');
eq(target.roster, mkClass().roster, 'the roster is unchanged');

console.log('post-test');
const t2 = mkClass();
const pp = I.plan(UNIT, t2, F, 'post');
eq(pp.which, 'post', 'plan says it is the post-test');
eq(pp.replaces, 0, 'nothing in the post-test to replace');
I.apply(t2, pp, F, idFn);
eq(t2.results, mkClass().results, 'a post-test fill leaves the pre-test alone');
eq(t2.post['Ana Lopez|e2'], '20', 'the score lands in the post-test');
eq(F.normalize({ v: 2, current: 'c', classes: { c: t2 } }, idFn).classes.c.post['Ben Cole|e2'], '31', 'the class still passes FsatCore.normalize');

console.log('edges');
const dup = { stations: [{ id: 'a', name: 'Sit Ups', scored: true, scoreUnit: 'reps' }, { id: 'b', name: ' sit  ups ', scored: true, scoreUnit: 'reps' }], scores: { a: { 'Ana Lopez': '5' }, b: { 'Ana Lopez': '9' } } };
const pd = I.plan(dup, mkClass(), F, 'pre');
eq([pd.events.length, pd.skippedStations.length, pd.writes[0].value], [1, 1, '5'], 'two stations with one name: the first is used, the second is listed');
eq(I.plan(null, mkClass(), F, 'pre').writes, [], 'no unit: nothing');
eq(I.plan(UNIT, null, F, 'pre').writes, [], 'no class: nothing');
const long = { stations: [{ id: 'a', name: 'x'.repeat(200), scored: true, scoreUnit: 'reps' }], scores: {} };
eq(I.plan(long, mkClass(), F, 'pre').events[0].name.length, 80, 'a long station name is clipped to 80 like 060 does');
eq(snap(STORE), RAW, 'the 021 value was never changed');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
