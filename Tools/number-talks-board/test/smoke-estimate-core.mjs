// smoke-estimate-core.mjs — 024's two pure scripts for the third mode (M10):
// nt-estimate.js (the dot picture) and nt-wodb.js (the twelve sets).
//
//   node Tools/number-talks-board/test/smoke-estimate-core.mjs
//
// No browser. The picture is held for 2,000 seeds across every count from 20
// to 250. Each WODB reason is held to a predicate that must be true of its own
// card and of none of the other three, so "the only ..." stays true.
//
// Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
function load(name, source = read(name)) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(source, ctx, { filename: name });
  return ctx;
}

console.log('Number Talks — estimation picture and Which One Doesn\'t Belong sets');

/* ── the picture ─────────────────────────────────────────────────────── */
const estSource = read('nt-estimate.js');
ok(!/Math\.random\s*\(/.test(estSource), 'nt-estimate.js never calls Math.random');
const { NtEstimate: E } = load('nt-estimate.js', estSource);

/** The first thing wrong with the picture for (count, seed), or null. */
function fault(Est, count, seed) {
  const p = Est.generate({ count, seed });
  if (p.count !== count || p.dots.length !== count) return `${p.dots.length} dots, want ${count}`;
  if (!(p.r > 0)) return 'radius ' + p.r;
  for (const d of p.dots) {
    if (!(d.x >= 0 && d.x <= 100 && d.y >= 0 && d.y <= 100)) return `centre outside the box (${d.x}, ${d.y})`;
    if (d.x - p.r < 0 || d.x + p.r > 100 || d.y - p.r < 0 || d.y + p.r > 100) return 'a dot is cut by the edge';
  }
  const byX = p.dots.slice().sort((a, b) => a.x - b.x);
  for (let i = 0; i < byX.length; i++) {
    for (let j = i + 1; j < byX.length && byX[j].x - byX[i].x <= 2 * p.r; j++) {
      if (Math.hypot(byX[j].x - byX[i].x, byX[j].y - byX[i].y) <= 2 * p.r) return 'two dots touch';
    }
  }
  return null;
}

const firstFault = Est => {
  for (let seed = 0; seed < 2000; seed++) {
    const count = 20 + (seed % 231); // every count 20..250, several times each
    const f = fault(Est, count, seed);
    if (f) return `count ${count}, seed ${seed}: ${f}`;
  }
  return null;
};
const found = firstFault(E);
ok(found === null, '2,000 seeds: exactly count dots, inside 0-100, no two closer than 2r' + (found ? ' — ' + found : ''));
for (const count of [20, 250]) {
  let bad = null;
  for (let seed = 5000; seed < 5400 && !bad; seed++) bad = fault(E, count, seed);
  ok(bad === null, `400 more seeds at count ${count}` + (bad ? ' — ' + bad : ''));
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok(same(E.generate({ count: 77, seed: 123 }), E.generate({ count: 77, seed: 123 })), 'same seed, same dots');
ok(!same(E.generate({ count: 77, seed: 123 }), E.generate({ count: 77, seed: 124 })), 'another seed, other dots');
ok(E.generate({ count: 5, seed: 1 }).count === 20 && E.generate({ count: 999, seed: 1 }).count === 250, 'the count is held to 20-250');
ok(E.clampCount(NaN) === 20 && E.clampCount(60.4) === 60, 'a count that is not a number becomes 20');
for (const [size, [lo, hi]] of Object.entries({ small: [20, 50], medium: [51, 120], large: [121, 250] })) {
  ok(E.countFor(size, 0) === lo && E.countFor(size, 0.999999) === hi, `${size} runs ${lo} to ${hi}`);
}

/* The checks above must be able to fail. */
for (const [from, to, what] of [
  ['0.27 * Math.min', '0.4 * Math.min', 'dots big enough to touch'],
  ['random() * 0.4 - 0.2', 'random() * 1.4 - 0.7', 'jitter past the cell'],
  ['k + Math.floor(random() * (cells.length - k))', 'Math.floor(random() * cells.length)', 'a cell used twice'],
  ['k < count;', 'k < count - 1;', 'one dot short'],
]) {
  ok(estSource.includes(from), `mutant "${what}" still applies`);
  const { NtEstimate: M } = load('nt-estimate.js', estSource.replace(from, to));
  ok(firstFault(M) !== null, `mutant caught: ${what}`);
}

/* ── the sets ────────────────────────────────────────────────────────── */
const { NtWodb: W } = load('nt-wodb.js');

const num = s => Number(s.replace('−', '-'));
const isSquare = n => Number.isInteger(Math.sqrt(n));
const isPrime = n => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every(d => n % d);
const value = s => s.endsWith('%') ? num(s.slice(0, -1)) / 100 : s.includes('/') ? s.split('/')[0] / s.split('/')[1] : num(s);
const places = s => (s.split('.')[1] || '').length;
const list = s => s.split(', ').map(Number);
const point = s => s.slice(1, -1).split(', ').map(num);
/* y = mx + b as [m, b] */
const line = s => {
  const m = s.replace(/−/g, '-').replace(/ /g, '').match(/^y=(-?\d*)x([+-]\d+)?$/);
  return [m[1] === '' ? 1 : m[1] === '-' ? -1 : Number(m[1]), Number(m[2] || 0)];
};
/* the linear expressions of set 4, at x */
const at = (s, x) => Function('x', 'return ' + s.replace(/(\d)([x(])/g, '$1*$2'))(x);
const shapes = {
  square:    { sides4: true,  right4: true,  parallel2: true },
  rectangle: { sides4: false, right4: true,  parallel2: true },
  rhombus:   { sides4: true,  right4: false, parallel2: true },
  trapezoid: { sides4: false, right4: false, parallel2: false },
};
const measures = {
  perimeter:     { addsSides: true,  units: 'length', circleOnly: false },
  area:          { addsSides: false, units: 'square', circleOnly: false },
  volume:        { addsSides: false, units: 'cubic',  circleOnly: false },
  circumference: { addsSides: false, units: 'length', circleOnly: true },
};

/* For each set: one predicate per card. `all` is the four items. */
const TRUE_FOR = [
  [s => Number.isInteger(Math.log2(num(s))), s => num(s) % 2 === 1, s => [...s].reduce((a, d) => a + Number(d), 0) === 9, s => !isSquare(num(s))],
  [s => /^\d+\/\d+$/.test(s) && Math.abs(s.split('/')[1] - s.split('/')[0]) === 1, s => s.includes('.'), s => s.includes('%'), s => value(s) === 0.7],
  [s => s.includes('(−') && s.includes('²'), s => ({ '(−3)²': 9, '−3²': -9, '3²': 9, '(−3)(−3)': 9 })[s] === -9, s => !s.includes('−'), s => s.includes(')(')],
  [s => { const terms = s.includes('(') ? [s] : s.split(' + '); const c = terms.map(t => /^(\d+)x$/.exec(t)).find(Boolean); return terms.length === 2 && !!c && c[1] % 2 === 0; }, s => s.includes('('), s => (s.replace(/\([^)]*\)/g, '').match(/(^|\+ )\d?x/g) || []).length > 1, s => at(s, 10) !== 26],
  [s => line(s)[0] + line(s)[1] === 3, s => line(s)[1] < 0, s => line(s)[0] < 0, s => line(s)[1] === 0],
  [s => shapes[s].sides4 && shapes[s].right4, s => shapes[s].right4 && !shapes[s].sides4, s => shapes[s].sides4 && !shapes[s].right4, s => !shapes[s].parallel2],
  [s => places(s) === 1, s => num(s) === 1 / 4, s => places(s) === 3, s => !Number.isInteger(1 / num(s))],
  [(s, all) => Math.abs(num(s)) === Math.max(...all.map(a => Math.abs(num(a)))), s => num(s) < 0 && Math.abs(num(s)) % 2 === 1, s => isPrime(num(s)) && num(s) % 2 === 0, (s, all) => num(s) === Math.max(...all.map(num))],
  [s => { const [a, b, c] = list(s); return b - a === 2 && c - b === 2; }, s => list(s)[1] === 4, s => list(s)[2] - list(s)[0] === 8, s => { const [a, b, c] = list(s); return b - a === 1 && c - b === 1; }],
  [s => num(s) % 8 === 0, s => isSquare(num(s)), s => num(s) % 2 === 0 && isPrime(num(s) / 2), s => Number.isInteger(Math.cbrt(num(s)))],
  [s => point(s)[1] === 2 * point(s)[0] + 1, s => point(s)[0] > point(s)[1], s => point(s).some(v => v < 0), s => point(s)[0] === point(s)[1]],
  [s => measures[s].addsSides, s => measures[s].units === 'square', s => measures[s].units === 'cubic', s => measures[s].circleOnly],
];

ok(W.SETS.length === 12 && TRUE_FOR.length === 12, 'twelve sets, each with predicates');
W.SETS.forEach((set, n) => {
  const strings = a => Array.isArray(a) && a.length === 4 && new Set(a).size === 4 && a.every(s => typeof s === 'string' && s.trim() && !/&\w+;/.test(s));
  if (!ok(strings(set.items) && strings(set.reasons), `set ${n + 1}: four different items and four different reasons`)) return;
  TRUE_FOR[n].forEach((is, i) => {
    const hits = set.items.filter(item => is(item, set.items));
    ok(hits.length === 1 && hits[0] === set.items[i], `set ${n + 1}, "${set.reasons[i]}": true of ${set.items[i]} only (got ${hits.join(' | ') || 'none'})`);
  });
});
ok(W.SETS[8].items.every(s => list(s).reduce((a, v) => a + v, 0) === 15), 'set 9: all four lists have mean 5');
ok(['2(x + 3)', 'x + x + 6', '2x + 6'].every(s => [0, 1, 7].every(x => at(s, x) === 2 * x + 6)), 'set 4: the other three are equivalent');

let seedN = 1;
const rand = () => (seedN = (seedN * 48271) % 2147483647) / 2147483647;
let repeats = 0, last = -1;
const seen = new Set();
for (let i = 0; i < 2000; i++) {
  const next = W.nextIndex(last, rand);
  if (next === last || !(next >= 0 && next < 12)) repeats++;
  seen.add(next); last = next;
}
ok(repeats === 0, 'Next never draws the set just shown');
ok(seen.size === 12, 'and reaches all twelve');
let stuck = 0;
for (let i = 0; i < 500; i++) {
  const before = [0, 1, 2, 3];
  const after = W.reorder(before, rand);
  if (after.join() === before.join() || after.slice().sort().join() !== '0,1,2,3' || before.join() !== '0,1,2,3') stuck++;
}
ok(stuck === 0, 'Shuffle always gives another order of the same four');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
