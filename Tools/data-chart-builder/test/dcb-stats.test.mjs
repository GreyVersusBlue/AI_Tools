// dcb-stats.test.mjs — 038's one-variable statistics (improvement list M16): quartiles, IQR, MAD, the
// automatic bin width, the bins of a histogram, the frequency table and the dot plot's stacks, held to
// data sets worked by hand (odd and even n, ties, one value), then to 2,000 random sets for the bin
// rule, and then each property against a broken copy of the module, which must fail it.
//
//   node Tools/data-chart-builder/test/dcb-stats.test.mjs   (npm run test:chart-histogram-core)
// Pure Node, no browser, no port. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(HERE, '..', 'dcb-stats.js'), 'utf8');
const load = src => { const w = {}; vm.runInNewContext(src, { window: w, Math, Number, String, isFinite, Object, Array, parseInt }, { filename: 'dcb-stats.js' }); return w.DcbStats; };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const sort = a => a.slice().sort((x, y) => x - y);

/* A seeded generator, so a failure names a set that can be run again. */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function check(S) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const q = (vals) => S.quartiles(sort(vals));

  // hand-worked quartiles (exclusive median of halves)
  let r = q([2, 3, 3, 5, 7, 8, 9]);             // odd n, a tie: halves 2 3 3 | 7 8 9
  ok(r.q1 === 3 && r.median === 5 && r.q3 === 8, 'odd n: ' + JSON.stringify(r));
  ok(S.iqr(sort([2, 3, 3, 5, 7, 8, 9])) === 5, 'odd n IQR 5');
  r = q([1, 2, 3, 4, 5, 6, 7, 8]);               // even n: halves 1-4 | 5-8
  ok(r.q1 === 2.5 && r.median === 4.5 && r.q3 === 6.5, 'even n: ' + JSON.stringify(r));
  ok(S.iqr(sort([1, 2, 3, 4, 5, 6, 7, 8])) === 4, 'even n IQR 4');
  r = q([12, 15, 9, 14, 15]);                    // 9 12 [14] 15 15
  ok(r.q1 === 10.5 && r.median === 14 && r.q3 === 15, 'unsorted input, ties at the top: ' + JSON.stringify(r));
  ok(S.iqr(sort([12, 15, 9, 14, 15])) === 4.5, 'IQR 4.5');
  ok(S.mean([12, 15, 9, 14, 15]) === 13, 'mean 13');
  ok(near(S.mad([12, 15, 9, 14, 15]), 2), 'MAD 2: (1+2+4+1+2)/5, got ' + S.mad([12, 15, 9, 14, 15]));
  ok(near(S.mad([2, 4, 6, 8]), 2), 'MAD of 2 4 6 8 is 2');
  ok(near(S.mad([2, 4, 4, 4, 5, 5, 7, 9]), 1.5), 'MAD of 2 4 4 4 5 5 7 9 is 12/8 = 1.5');
  r = q([7]);                                    // one value
  ok(r.q1 === 7 && r.median === 7 && r.q3 === 7, 'one value: ' + JSON.stringify(r));
  ok(S.iqr([7]) === 0 && S.mad([7]) === 0, 'one value: IQR 0, MAD 0');
  r = q([4, 4]);
  ok(r.q1 === 4 && r.q3 === 4 && r.median === 4, 'two equal values');
  r = q([1, 3]);
  ok(r.q1 === 1 && r.q3 === 3 && r.median === 2, 'n = 2: the halves are one value each');
  r = q([2, 4, 4, 4, 5, 5, 7, 9]);
  ok(r.q1 === 4 && r.q3 === 6, 'the stats suite\'s set: Q1 4, Q3 6');

  // bins: the spec's set, width 3, start 0
  let b = S.bins([2, 3, 3, 5, 7, 8, 9], { width: 3, start: 0 });
  ok(b.bins && JSON.stringify(b.bins.map(x => [x.lo, x.hi, x.count])) === JSON.stringify([[0, 3, 1], [3, 6, 3], [6, 9, 2], [9, 12, 1]]),
    'width 3 start 0: ' + JSON.stringify(b.bins));
  ok(b.bins && b.bins.reduce((a, x) => a + x.count, 0) === 7, 'counts sum to n');
  ok(b.bins && b.bins[3].count === 1, 'the value 9, on an edge, is in the last (higher) bin');
  // the start defaults to floor(min / width) x width
  b = S.bins([2, 3, 3, 5, 7, 8, 9], { width: 3 });
  ok(b.start === 0 && b.bins.length === 4, 'default start floor(2/3)*3 = 0: ' + b.start);
  b = S.bins([12, 15, 9, 14, 15], { width: 2 });
  ok(b.start === 8 && b.bins.length === 4 && b.bins.map(x => x.count).join() === '1,0,1,3', 'start 8, [8,10) 1 [10,12) 0 [12,14) 1 [14,16) 3: ' + JSON.stringify(b.bins));
  // a start above the smallest value moves down by whole widths
  b = S.bins([2, 3, 3, 5, 7, 8, 9], { width: 3, start: 4 });
  ok(b.start === 1 && b.startMoved && b.bins.reduce((a, x) => a + x.count, 0) === 7, 'start 4 moved to 1: ' + JSON.stringify(b));
  b = S.bins([2, 3, 3, 5, 7, 8, 9], { width: 3, start: -1 });
  ok(b.start === -1 && !b.startMoved && b.bins[0].lo === -1, 'a start below min is kept');
  // decimals: the width 0.1 edges are exact and 0.3 is in [0.3, 0.4)
  b = S.bins([0.1, 0.2, 0.3, 0.3, 0.7], { width: 0.1, start: 0 });
  ok(b.edges && b.edges[3] === 0.3 && b.bins[3].count === 2 && b.bins[2].count === 1, 'width 0.1: 0.3 is in [0.3, 0.4): ' + JSON.stringify(b.bins));
  ok(b.bins[b.bins.length - 1].lo === 0.7 && b.bins[b.bins.length - 1].count === 1, 'the max 0.7 has its own last bin');
  // all values equal: one bin of width 1
  b = S.bins([5, 5, 5], {});
  ok(b.width === 1 && b.bins.length === 1 && b.bins[0].lo === 5 && b.bins[0].count === 3, 'all equal: [5,6) 3: ' + JSON.stringify(b));
  // errors
  ok(S.bins([1, 2], { width: 0 }).error, 'width 0 refused');
  ok(S.bins([1, 2], { width: -2 }).error, 'negative width refused');
  ok(S.bins([0, 1000], { width: 1 }).error, 'more than MAX_BINS bins refused');
  ok(S.bins([], {}).error, 'no values refused');
  ok(S.bins([0, 1, 2], { width: 1e-20 }).error, 'a width of 1e-20 is refused at once (it used to hang)');

  // autoWidth
  ok(S.autoWidth([2, 3, 3, 5, 7, 8, 9]) === 5, 'autoWidth 2..9, n = 7: raw 7/3 -> 5, got ' + S.autoWidth([2, 3, 3, 5, 7, 8, 9]));
  ok(S.autoWidth([2, 3, 4, 5, 6, 7, 8, 9]) === 5, 'autoWidth 2..9, n = 8 -> 5');
  ok(S.autoWidth([0, 100]) === 50, 'autoWidth 0,100: raw 100/2 = 50 -> 50, got ' + S.autoWidth([0, 100]));
  ok(S.autoWidth([0, 0.7, 0.1, 0.2]) === 0.5, 'autoWidth 0..0.7, n = 4: raw 0.35 -> 0.5, got ' + S.autoWidth([0, 0.7, 0.1, 0.2]));
  ok(S.autoWidth([0, 2, 1, 1, 1]) === 1, 'autoWidth raw 2/3 -> 1');
  ok(S.autoWidth([4, 4]) === 1, 'autoWidth of equal values is 1');
  ok(S.autoWidth([0, 20, 5, 5]) === 10, 'autoWidth raw exactly 10 -> 10, got ' + S.autoWidth([0, 20, 5, 5]));

  // frequency table
  const ft = S.freqTable(S.bins([2, 3, 3, 5, 7, 8, 9], { width: 3, start: 0 }));
  ok(ft.rows.map(x => x.label).join('|') === '0 ≤ x < 3|3 ≤ x < 6|6 ≤ x < 9|9 ≤ x < 12', 'interval labels: ' + ft.rows.map(x => x.label).join('|'));
  ok(ft.rows.map(x => x.rel).join() === '14.3,42.9,28.6,14.3', 'relative frequency % to one decimal: ' + ft.rows.map(x => x.rel).join());
  ok(ft.total.count === 7 && ft.total.rel === 100, 'total row 7, 100%');

  // dot plot stacks
  let d = S.dotStacks([3, 1, 3, 2, 3, 1]);
  ok(d.decimals === 0 && JSON.stringify(d.stacks) === JSON.stringify([{ value: 1, count: 2 }, { value: 2, count: 1 }, { value: 3, count: 3 }]) && d.dots === 6, 'stacks of whole values: ' + JSON.stringify(d));
  d = S.dotStacks([1.24, 1.21, 2, 1.5]);
  ok(d.decimals === 1 && d.stacks.map(x => x.value + ':' + x.count).join() === '1.2:2,1.5:1,2:1', 'rounded to one decimal, equal ones stack: ' + JSON.stringify(d.stacks));

  // 2,000 random sets: every value in exactly one bin, counts sum to n, the max inside the last bin
  const R = rng(20261206);
  let randomBad = 0, firstBad = '';
  for (let t = 0; t < 2000; t++) {
    const n = 1 + Math.floor(R() * 40);
    const dec = Math.floor(R() * 3);
    const f = Math.pow(10, dec);
    const vals = [];
    for (let i = 0; i < n; i++) vals.push(Math.round((R() * 200 - 50) * f) / f);
    const widthChoice = R() < 0.5 ? undefined : [0.1, 0.5, 1, 2, 2.5, 5, 10, 20][Math.floor(R() * 8)];
    const startChoice = R() < 0.6 ? undefined : Math.round((R() * 100 - 60) * 10) / 10;
    const out = S.bins(vals, { width: widthChoice, start: startChoice });
    if (out.error) { if (!/bins/.test(out.error)) { randomBad++; firstBad = firstBad || JSON.stringify({ vals, widthChoice, startChoice, out }); } continue; }
    let sum = 0, every = true;
    out.bins.forEach(x => { sum += x.count; });
    for (const v of vals) {
      const homes = out.bins.filter(x => v >= x.lo && v < x.hi).length;
      if (homes !== 1) every = false;
    }
    const contiguous = out.bins.every((x, i) => i === 0 || x.lo === out.bins[i - 1].hi);
    const countsMatch = out.bins.every(x => x.count === vals.filter(v => v >= x.lo && v < x.hi).length);
    if (sum !== n || !every || !contiguous || !countsMatch) { randomBad++; firstBad = firstBad || JSON.stringify({ vals, widthChoice, startChoice, bins: out.bins }); }
  }
  ok(randomBad === 0, randomBad + ' of 2,000 random sets broke the bin rule; first: ' + firstBad);
  return bad;
}

const S = load(SRC);
let failed = 0;
const bad = check(S);
bad.forEach(m => { console.log('  FAIL ' + m); failed++; });
console.log('dcb-stats: ' + (bad.length ? bad.length + ' failed' : 'all hand-worked sets and 2,000 random sets pass'));

/* Mutants: each is a plausible slip, and the checks above must catch every one. */
const MUTANTS = [
  ['inclusive quartiles (the middle value kept)', SRC.replace('var upperHalf = n % 2 ? sorted.slice(mid + 1) : sorted.slice(mid);', 'var upperHalf = sorted.slice(mid); lowerHalf = n % 2 ? sorted.slice(0, mid + 1) : lowerHalf;')],
  ['MAD about the median', SRC.replace('var m = mean(values), s = 0;', 'var m = medianOf(values.slice().sort(function (a, b) { return a - b; })), s = 0;')],
  ['MAD divided by n - 1', SRC.replace('return s / values.length;\n  }\n\n  /* Digits', 'return s / (values.length - 1 || 1);\n  }\n\n  /* Digits')],
  ['right-closed bins (a value on an edge goes lower)', SRC.replace('while (k + 1 < nb && v >= edges[k + 1]) k++;\n      while (k > 0 && v < edges[k]) k--;', 'while (k + 1 < nb && v > edges[k + 1]) k++;\n      while (k > 0 && v <= edges[k]) k--;')],
  ['floor alone, no edge comparison', SRC.replace('while (k + 1 < nb && v >= edges[k + 1]) k++;\n      while (k > 0 && v < edges[k]) k--;', '')],
  ['one bin short (the max dropped)', SRC.replace('while (max >= edge(nb)) nb++;', 'nb = Math.max(1, nb - (max === edge(nb - 1) ? 1 : 0));')],
  ['autoWidth rounds down', SRC.replace('if (w >= raw * (1 - 1e-12)) return w;', 'if (w * 2 >= raw) return w;')],
  ['start not moved', SRC.replace('if (start > min) {', 'if (false) {')],
  ['dot plot does not round', SRC.replace('var r = roundTo(v, dec);', 'var r = v;')],
];
for (const [name, src] of MUTANTS) {
  if (src === SRC) { console.log('  FAIL mutant did not apply: ' + name); failed++; continue; }
  let caught;
  try { caught = check(load(src)).length > 0; } catch (e) { caught = true; }
  if (!caught) { console.log('  FAIL mutant survived: ' + name); failed++; }
}
console.log(MUTANTS.length + ' mutants tried');
if (failed) { console.log(failed + ' failed'); process.exit(1); }
console.log('dcb-stats.test: OK');
