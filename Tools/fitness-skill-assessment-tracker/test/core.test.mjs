// core.test.mjs — 060's pure half (Tools/fitness-skill-assessment-tracker/fsat-core.js, wishlist WG19).
//
//   node Tools/fitness-skill-assessment-tracker/test/core.test.mjs
//
// What it holds: a v1 save migrates to the class "My class" with its results as the
// pre-test and nothing else changed (a golden); growth is positive for an improvement
// on a count event (post - pre) AND on a time event (pre - post); a blank on either side
// is no growth, not zero; bands read in both directions (a mile is a slowest time, a
// push-up count a lowest score); a value under every cut-off has no band; the
// "improved by at least" and "reached a band" lists 042 fills its batch box from; the
// chart's counts. Then mutants of the module are run against the same checks and each
// must fail at least one.
//
// Every name is invented. Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = readFileSync(path.join(SITE, 'Tools/fitness-skill-assessment-tracker/fsat-core.js'), 'utf8');

function load(src) {
  const ctx = { Math, JSON, Object, Array, String, Number, isFinite, isNaN, parseInt, parseFloat, globalThis: null };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.FsatCore;
}

const J = v => JSON.stringify(v);

function checks(F, ok, eq) {
  let n = 0;
  const id = () => 'id' + (++n);

  /* migrate: a v1 sheet is one class, results become the pre-test, ids and keys untouched */
  const v1 = {
    roster: ['Marisol Ruiz', 'Beckett Hale'],
    events: [{ id: 'e1', name: 'Mile Run', type: 'time' }, { id: 'e2', name: 'Push-ups', type: 'count' }],
    results: { 'Marisol Ruiz|e1': '9:58', 'Beckett Hale|e1': '10:02', 'Marisol Ruiz|e2': '22' }
  };
  const m = F.migrate(JSON.parse(J(v1)), id);
  eq(J(m), J({
    v: 2, current: 'My class',
    classes: { 'My class': { roster: v1.roster, events: v1.events, results: v1.results, post: {} } }
  }), 'migrate: a v1 sheet becomes the class "My class", golden');
  eq(J(F.migrate(JSON.parse(J(m)), id)), J(m), 'migrate: a v2 document is left as it is');
  const bad = F.migrate('junk', id);
  ok(bad.v === 2 && Object.keys(bad.classes).length === 1 && bad.classes['My class'].events.length === 3, 'migrate: junk is a fresh document with the three built-in events');
  eq(F.migrate({ roster: [], events: [], results: {} }, id).classes['My class'].events.length, 3, 'migrate: a v1 sheet with no events gets the three built-ins, as load() always did');
  const two = F.normalize({ v: 2, current: 'Gone', classes: { A: { roster: ['x', 'x', ' y '] }, B: {} } }, id);
  eq(two.current, 'A', 'normalize: a current class that is not there falls back to the first');
  eq(J(two.classes.A.roster), J(['x', 'y']), 'normalize: roster names are trimmed and unique');

  /* parsing and time text, moved in unchanged */
  eq(F.parseTime('9:58'), 598, 'parseTime mm:ss');
  eq(F.parseTime('10:02'), 602, 'parseTime 10:02 is more than 9:58 as a duration');
  eq(F.parseTime('75.5'), 75.5, 'parseTime plain seconds');
  eq(F.parseTime(''), null, 'parseTime blank');
  eq(F.parseTime('abc'), null, 'parseTime junk');
  eq(F.formatTime(598), '9:58', 'formatTime');
  eq(F.formatTime(605), '10:05', 'formatTime pads seconds');
  ok(F.better('count', 20, 15) && !F.better('count', 15, 20), 'better: a count is better higher');
  ok(F.better('time', 598, 602) && !F.better('time', 602, 598), 'better: a time is better lower');
  ok(!F.better('count', 15, 15) && !F.better('count', null, 15), 'better: a tie and a blank are not better');

  /* growth: positive is improvement for both kinds */
  eq(F.growth('count', '15', '18'), 3, 'growth count: post - pre');
  eq(F.growth('count', '18', '15'), -3, 'growth count: a drop is negative');
  eq(F.growth('time', '10:02', '9:50'), 12, 'growth time: 12 s faster is +12');
  eq(F.growth('time', '9:50', '10:02'), -12, 'growth time: slower is negative');
  eq(F.growth('count', '', '15'), null, 'growth: a blank pre is no growth');
  eq(F.growth('time', '9:50', ''), null, 'growth: a blank post is no growth');
  eq(F.growth('count', 'abc', '5'), null, 'growth: an unreadable pre is no growth');
  eq(F.growth('count', '0', '5'), 5, 'growth: a pre of 0 counts');
  eq(F.growth('count', '5', '5'), 0, 'growth: no change is 0, not null');
  eq(F.formatGrowth('count', 3), '+3', 'formatGrowth count up');
  eq(F.formatGrowth('count', -2), '-2', 'formatGrowth count down');
  eq(F.formatGrowth('count', 0), '0', 'formatGrowth count none');
  eq(F.formatGrowth('time', 12), '0:12 faster', 'formatGrowth time faster');
  eq(F.formatGrowth('time', -12), '0:12 slower', 'formatGrowth time slower');
  eq(F.formatGrowth('time', 0), 'no change', 'formatGrowth time none');
  eq(F.formatGrowth('count', null), '', 'formatGrowth blank');

  /* bands: count is a lowest score, time a slowest time; kept lowest quality first */
  const push = { id: 'p', name: 'Push-ups', type: 'count', bands: F.cleanBands('count', [{ label: 'Exceeds', min: 20 }, { label: 'Developing', min: 0 }, { label: 'Meets', min: 10 }]) };
  eq(J(push.bands.map(b => b.label)), J(['Developing', 'Meets', 'Exceeds']), 'cleanBands count: sorted by cut-off, lowest first');
  eq(F.bandOf(push, '22'), 'Exceeds', 'bandOf count: over the top cut-off');
  eq(F.bandOf(push, '20'), 'Exceeds', 'bandOf count: exactly the cut-off earns it');
  eq(F.bandOf(push, '19'), 'Meets', 'bandOf count: one under is the band below');
  eq(F.bandOf(push, '0'), 'Developing', 'bandOf count: 0 reaches a cut-off of 0');
  eq(F.bandOf(push, ''), null, 'bandOf: a blank has no band');
  eq(F.bandOf({ type: 'count' }, '12'), null, 'bandOf: no bands, no band');
  const mile = { id: 'm', name: 'Mile Run', type: 'time', bands: F.cleanBands('time', [{ label: 'Developing', min: '15:00' }, { label: 'Exceeds', min: '9:30' }, { label: 'Meets', min: '12:00' }]) };
  eq(J(mile.bands.map(b => b.label)), J(['Developing', 'Meets', 'Exceeds']), 'cleanBands time: slowest cut-off first');
  eq(mile.bands[0].min, 900, 'cleanBands time: a typed mm:ss cut-off is seconds');
  eq(F.bandOf(mile, '9:00'), 'Exceeds', 'bandOf time: a fast mile is the top band');
  eq(F.bandOf(mile, '9:30'), 'Exceeds', 'bandOf time: exactly the cut-off earns it');
  eq(F.bandOf(mile, '9:31'), 'Meets', 'bandOf time: a second over is the band below');
  eq(F.bandOf(mile, '14:59'), 'Developing', 'bandOf time: slow but inside the last cut-off');
  eq(F.bandOf(mile, '16:00'), '', 'bandOf time: slower than every cut-off has no band');
  eq(F.cleanBands('count', [1, 2, 3, 4, 5].map(i => ({ label: 'B' + i, min: i }))).length, 4, 'cleanBands: at most four');
  eq(F.cleanBands('count', [{ label: 'A', min: 1 }, { label: 'a', min: 2 }, { label: '', min: 3 }, { label: 'C', min: 'x' }]).length, 1, 'cleanBands: a repeated label, a blank label and a junk cut-off are dropped');

  /* examples */
  eq(F.exampleFor('Mile Run - Fall').key, 'Mile run', 'exampleFor: mile');
  eq(F.exampleFor('PACER (laps)').key, 'PACER', 'exampleFor: pacer');
  eq(F.exampleFor('Pushups').key, 'Push-ups', 'exampleFor: pushups');
  eq(F.exampleFor('Curl ups').key, 'Curl-ups', 'exampleFor: curl ups');
  eq(F.exampleFor('Sit and Reach').key, 'Sit-and-reach', 'exampleFor: sit and reach');
  eq(F.exampleFor('Sit-ups'), null, 'exampleFor: sit-ups has no example');
  F.EXAMPLES.forEach(e => {
    const bands = F.cleanBands(e.type, e.bands);
    eq(bands.length, e.bands.length, 'example ' + e.key + ': every band survives cleanBands');
    ok(e.bands.length === 3, 'example ' + e.key + ': three bands');
  });

  /* the class reads: pre, post, growth, bands */
  const cls = {
    roster: ['Ana Reyes', 'Ben Okafor', 'Cai Lindqvist', 'Dee Marsh', 'Eli Park'],
    events: [push, mile],
    results: {
      'Ana Reyes|p': '8', 'Ben Okafor|p': '12', 'Cai Lindqvist|p': '19', 'Dee Marsh|p': '', 'Eli Park|p': '25',
      'Ana Reyes|m': '13:10', 'Ben Okafor|m': '11:00', 'Cai Lindqvist|m': '9:40'
    },
    post: {
      'Ana Reyes|p': '14', 'Ben Okafor|p': '12', 'Cai Lindqvist|p': '22', 'Dee Marsh|p': '9',
      'Ana Reyes|m': '12:05', 'Ben Okafor|m': '11:30', 'Cai Lindqvist|m': '9:20'
    }
  };
  eq(J(F.growthRows(cls, 'p')), J([{ name: 'Ana Reyes', total: 6 }, { name: 'Ben Okafor', total: 0 }, { name: 'Cai Lindqvist', total: 3 }]), 'growthRows: only students with both results (Dee has no pre, Eli no post)');
  eq(J(F.atLeastGrowth(cls, 'p', 3)), J([{ name: 'Ana Reyes', total: 6 }, { name: 'Cai Lindqvist', total: 3 }]), 'atLeastGrowth: 3 or more, best first, a tie at the limit counts');
  eq(F.atLeastGrowth(cls, 'p', 7).length, 0, 'atLeastGrowth: nobody improved by 7');
  eq(J(F.atLeastGrowth(cls, 'm', 60)), J([{ name: 'Ana Reyes', total: 65 }]), 'atLeastGrowth time: 65 s faster clears 60, 20 s faster does not, Ben got slower');
  eq(F.atLeastGrowth(cls, 'zz', 1).length, 0, 'atLeastGrowth: an unknown event');
  eq(F.atLeastGrowth(cls, 'p', 'x').length, 0, 'atLeastGrowth: a junk limit');
  eq(J(F.inBand(cls, 'p', 'Meets').map(r => r.name)), J(['Ana Reyes', 'Ben Okafor']), 'inBand: the newest result decides (Ana 8 -> 14 is Meets, Cai 19 -> 22 is Exceeds)');
  eq(J(F.reachedBand(cls, 'p', 'Meets').map(r => r.name)), J(['Ana Reyes', 'Ben Okafor', 'Cai Lindqvist', 'Eli Park']), 'reachedBand: Meets or better; Eli has only a pre of 25');
  eq(J(F.reachedBand(cls, 'm', 'Exceeds').map(r => r.name)), J(['Cai Lindqvist']), 'reachedBand time: only the 9:20 mile is under 9:30');
  eq(F.reachedBand(cls, 'p', 'Nope').length, 0, 'reachedBand: a band the event does not have');
  eq(F.latestRaw(cls, 'Ana Reyes', 'p'), '14', 'latestRaw: post wins');
  eq(F.latestRaw(cls, 'Eli Park', 'p'), '25', 'latestRaw: pre when there is no post');

  /* the chart's counts: with bands, the bands; without, five equal ranges over pre and post together */
  const d = F.distribution(cls, 'p');
  eq(J(d.categories), J(['Developing', 'Meets', 'Exceeds']), 'distribution: slots are the bands');
  eq(J(d.pre), J([1, 2, 1]), 'distribution: pre counts (8 Developing, 12 and 19 Meets, 25 Exceeds)');
  eq(J(d.post), J([1, 2, 1]), 'distribution: post counts');
  eq(d.nPre + ',' + d.nPost, '4,4', 'distribution: how many results are in each');
  const plain = F.distribution({ roster: ['a', 'b', 'c'], events: [{ id: 'x', name: 'X', type: 'count' }], results: { 'a|x': '10', 'b|x': '20', 'c|x': '30' }, post: {} }, 'x');
  eq(plain.categories.length, 5, 'distribution: five ranges with no bands');
  eq(J(plain.pre), J([1, 0, 1, 0, 1]), 'distribution: the top value lands in the last range');
  eq(J(plain.post), J([0, 0, 0, 0, 0]), 'distribution: no post, no counts');
  const same = F.distribution({ roster: ['a'], events: [{ id: 'x', name: 'X', type: 'count' }], results: { 'a|x': '7' }, post: {} }, 'x');
  eq(J(same.categories), J(['7']), 'distribution: one value is one slot');
  eq(F.distribution(cls, 'nope').categories.length, 0, 'distribution: an unknown event is empty');
  eq(F.distribution({ roster: ['a'], events: [{ id: 'x', name: 'X', type: 'count' }], results: {}, post: {} }, 'x').categories.length, 0, 'distribution: no results is empty');
}

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('FsatCore — migrate, growth, bands, the lists 042 fills from');
checks(load(SRC), ok, eq);

/* Mutants: each must make at least one check fail. */
const MUTANTS = [
  ['time growth the wrong way round', "return round1(type === 'time' ? a - b : b - a);", "return round1(type === 'time' ? b - a : b - a);"],
  ['count growth the wrong way round', "return round1(type === 'time' ? a - b : b - a);", "return round1(type === 'time' ? a - b : a - b);"],
  ['an unreadable count is 0', "var n = parseFloat(raw);\n    return isNaN(n) ? null : n;\n  }\n  /** True when", "var n = parseFloat(raw) || 0;\n    return n;\n  }\n  /** True when"],
  ['time band counted as a lowest score', "if (event.type === 'time' ? v <= b.min : v >= b.min) best = b.label;", 'if (v >= b.min) best = b.label;'],
  ['count band counted as a slowest time', "if (event.type === 'time' ? v <= b.min : v >= b.min) best = b.label;", 'if (v <= b.min) best = b.label;'],
  ['bands not sorted for time', 'return type === \'time\' ? b.min - a.min : a.min - b.min;', 'return a.min - b.min;'],
  ['better ignores type', "return type === 'time' ? a < b : a > b;", 'return a > b;'],
  ['a tie at the limit does not count', 'return r.total >= n; })', 'return r.total > n; })'],
  ['post does not win', "if (p != null && String(p).trim() !== '') return p;", ''],
  ['reachedBand is exact', 'return b && bandIndex(ev, b) >= idx ?', 'return b && bandIndex(ev, b) === idx ?'],
  ['v1 results dropped by migrate', 'results: old.results, post: {}', 'results: {}, post: {}'],
  ['more than four bands', 'if (out.length >= MAX_BANDS ||', 'if (out.length >= 99 ||'],
];
let killed = 0;
for (const [label, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { ok(false, `mutant "${label}": its text is no longer in fsat-core.js`); continue; }
  let fl = 0;
  try { checks(load(SRC.replace(from, to)), c => { if (!c) fl++; return c; }, (a, b) => { if (a !== b) fl++; return a === b; }); } catch { fl++; }
  if (ok(fl > 0, `mutant "${label}" is caught`)) killed++;
}
console.log(`  ${killed} of ${MUTANTS.length} mutants caught`);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
