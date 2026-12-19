// dcb-twoway-stem.test.mjs — 038's two-way table, stem-and-leaf plot and Pearson r (wishlist WM09),
// each checked against an independent computation:
//   - twoWay on a fixed 3 x 2 set, with ties, blanks, mixed case and numeric labels;
//   - relFreq: every set that should add to 100 adds to exactly 100.0 (tenths in integers), each percent is
//     within 0.1 of the exact fraction (done in BigInt), and exact fractions come out exact;
//   - stemLeaf: the fixed sets [47, 52, 58, 61, 61, 73] and a decimal set, empty stems kept, negatives,
//     rounding, the unit choice, and a round trip (stems and leaves rebuild the rounded values);
//   - pearson: +1 and -1 on exact lines, a hand value, n < 3, zero variance, ties, negatives, decimals,
//     r squared equals ChartFit's linear R squared to 1e-9, and r agrees with an exact BigInt r squared;
//   - each rule against a broken copy of the module, which must fail it.
//
//   node Tools/data-chart-builder/test/dcb-twoway-stem.test.mjs   (npm run test:chart-twoway-core)
// Pure Node, no browser, no port. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
const SRC = read('dcb-stats.js');
const loadStats = src => { const w = {}; vm.runInNewContext(src, { window: w, Math, Number, String, isFinite, Object, Array, parseInt }, { filename: 'dcb-stats.js' }); return w.DcbStats; };
const loadFit = () => { const w = {}; vm.runInNewContext(read('dcb-fit.js'), { window: w, Math, Number, String, isFinite, Object, Array, parseInt }, { filename: 'dcb-fit.js' }); return w.ChartFit; };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* Exact r squared of integer points by BigInt: sxy^2 / (sxx * syy) with n-scaled sums. */
function exactR2(pts) {
  const n = BigInt(pts.length);
  let sx = 0n, sy = 0n, sxx = 0n, syy = 0n, sxy = 0n;
  for (const p of pts) { const x = BigInt(p.x), y = BigInt(p.y); sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
  const cov = n * sxy - sx * sy, vx = n * sxx - sx * sx, vy = n * syy - sy * sy;
  if (vx === 0n || vy === 0n) return null;
  const scale = 10n ** 18n;
  return { r2: Number(cov * cov * scale / (vx * vy)) / 1e18, sign: cov > 0n ? 1 : cov < 0n ? -1 : 0 };
}

function check(S, fit) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

  /* ── twoWay: a fixed 3 x 2 set ── */
  const data = [
    ['6', 'Bus'], ['6', 'Bus'], ['6', 'Walk'], ['7', 'Walk'], ['7', 'Walk'], ['7', 'Walk'], ['7', 'Bus'],
    ['8', 'Walk'], ['8', 'Walk'], ['8', 'Walk'], ['8', 'Walk'], ['8', 'Bus']
  ];
  let t = S.twoWay(data, 0, 1);
  eq(t.rowsLabels, ['6', '7', '8'], 'row labels in number order');
  eq(t.colLabels, ['Bus', 'Walk'], 'column labels in first-seen order');
  eq(t.counts, [[2, 1], [1, 3], [1, 4]], '3 x 2 counts');
  eq(t.rowTotals, [3, 4, 5], 'row totals');
  eq(t.colTotals, [4, 8], 'column totals');
  ok(t.total === 12 && t.skipped === 0, 'total 12, none skipped');
  eq(S.twoWay(data.slice().reverse(), 0, 1).counts.map(r => r.reduce((a, b) => a + b, 0)), [3, 4, 5], 'rows of the reversed data come out in number order too');

  t = S.twoWay([['Yes ', ' no'], ['yes', 'No'], ['YES', ''], ['', 'a'], ['No', 'NO'], ['b']], 0, 1);
  eq(t.rowsLabels, ['Yes', 'No'], 'case and spaces folded, first spelling kept');
  eq(t.colLabels, ['no'], 'column label first spelling');
  eq(t.counts, [[2], [1]], 'folded counts');
  ok(t.skipped === 3 && t.total === 3, 'blank and short rows skipped: ' + t.skipped + '/' + t.total);
  t = S.twoWay([], 0, 1);
  ok(t.total === 0 && t.rowsLabels.length === 0 && t.counts.length === 0, 'empty input');
  t = S.twoWay([['x', 'y']], 0, 1);
  eq(t.counts, [[1]], 'one observation');
  t = S.twoWay([['10', 'a'], ['9', 'a'], ['-2', 'b'], ['1.5', 'b']], 0, 1);
  eq(t.rowsLabels, ['-2', '1.5', '9', '10'], 'numeric labels sort as numbers, negatives and decimals included');

  /* ── relFreq ── */
  t = S.twoWay(data, 0, 1);
  let rf = S.relFreq(t, 'row');
  eq(rf.cells, [[66.7, 33.3], [25, 75], [20, 80]], 'row percents of the fixed set');
  eq(rf.rowTotals, [100, 100, 100], 'row-percent view: each row total 100');
  eq(rf.colTotals, [33.3, 66.7], 'row-percent view: column totals over the grand total');
  rf = S.relFreq(t, 'col');
  eq(rf.cells, [[50, 12.5], [25, 37.5], [25, 50]], 'column percents');
  eq(rf.colTotals, [100, 100], 'column-percent view: each column total 100');
  eq(rf.rowTotals, [25, 33.3, 41.7], 'column-percent view: row totals over the grand total (adds to 100.0)');
  rf = S.relFreq(t, 'total');
  eq(rf.cells, [[16.7, 8.4], [8.3, 25], [8.3, 33.3]], 'total percents (largest remainder: 8 and four 4s over, the leftover two tenths go to the 8 and the first 4; adds to 100.0)');
  ok(rf.total === 100, 'grand total 100');
  eq(S.relFreq(t, 'nonsense').by, 'total', 'an unknown mode is total');

  /* thirds: 100 = 33.4 + 33.3 + 33.3, never 99.9 */
  const th = S.twoWay([['a', 'x'], ['a', 'y'], ['a', 'z']], 0, 1);
  rf = S.relFreq(th, 'row');
  eq(rf.cells[0], [33.4, 33.3, 33.3], 'thirds');
  /* a tie in the remainders goes to the earlier cell */
  const fourteen = S.twoWay([['a', 'x'], ['a', 'x'], ['a', 'y'], ['a', 'y'], ['a', 'y'], ['a', 'z'], ['a', 'z']], 0, 1);
  eq(S.relFreq(fourteen, 'row').cells[0], [28.6, 42.8, 28.6], 'sevenths: 2/7 3/7 2/7, the leftover tenth to the first of the largest remainders');
  eq(S.relFreq(S.twoWay([], 0, 1), 'row').cells, [], 'no data, no percents');
  const withEmptyRow = { rowsLabels: ['a', 'b'], colLabels: ['x', 'y'], counts: [[0, 0], [1, 1]], rowTotals: [0, 2], colTotals: [1, 1], total: 2, skipped: 0 };
  eq(S.relFreq(withEmptyRow, 'row').cells, [[0, 0], [50, 50]], 'an empty row stays 0, 0');
  eq(S.relFreq(withEmptyRow, 'row').rowTotals, [0, 100], 'and its total is 0, not 100');

  /* random tables: sums exact, each within 0.1 of the exact fraction (BigInt) */
  const R = rng(20261218);
  let randomFail = '';
  for (let trial = 0; trial < 400 && !randomFail; trial++) {
    const nr = 1 + Math.floor(R() * 5), nc = 1 + Math.floor(R() * 5);
    const rows = [];
    const cellN = Array.from({ length: nr }, () => Array.from({ length: nc }, () => (R() < 0.2 ? 0 : Math.floor(R() * 40))));
    cellN.forEach((r, i) => r.forEach((c, j) => { for (let k = 0; k < c; k++) rows.push(['r' + i, 'c' + j]); }));
    const tt = S.twoWay(rows, 0, 1);
    if (!tt.total) continue;
    for (const by of ['row', 'col', 'total']) {
      const f = S.relFreq(tt, by);
      const sumTenths = a => a.reduce((x, y) => x + Math.round(y * 10), 0);
      const exactOf = (c, base) => Number(BigInt(c) * 1000n * 1000000n / BigInt(base)) / 1e6 / 10;
      const within = (got, c, base) => base === 0 ? got === 0 : Math.abs(got - exactOf(c, base)) < 0.1 + 1e-9;
      const nr2 = tt.rowsLabels.length, nc2 = tt.colLabels.length;
      if (by === 'row') {
        for (let i = 0; i < nr2; i++) { if (sumTenths(f.cells[i]) !== 1000) randomFail = 'row ' + i + ' sum, ' + JSON.stringify(tt.counts); f.cells[i].forEach((v, j) => { if (!within(v, tt.counts[i][j], tt.rowTotals[i])) randomFail = 'row cell off ' + JSON.stringify(tt.counts); }); }
        if (sumTenths(f.colTotals) !== 1000) randomFail = 'row view: column margin sum';
      } else if (by === 'col') {
        for (let j = 0; j < nc2; j++) { const col = f.cells.map(r => r[j]); if (sumTenths(col) !== 1000) randomFail = 'col ' + j + ' sum'; col.forEach((v, i) => { if (!within(v, tt.counts[i][j], tt.colTotals[j])) randomFail = 'col cell off'; }); }
        if (sumTenths(f.rowTotals) !== 1000) randomFail = 'col view: row margin sum';
      } else {
        if (sumTenths(f.cells.flat()) !== 1000) randomFail = 'total sum';
        f.cells.forEach((r, i) => r.forEach((v, j) => { if (!within(v, tt.counts[i][j], tt.total)) randomFail = 'total cell off'; }));
        if (sumTenths(f.rowTotals) !== 1000 || sumTenths(f.colTotals) !== 1000) randomFail = 'total view margins';
      }
    }
  }
  ok(!randomFail, 'random tables: ' + randomFail);

  /* largest row-percent difference */
  let d = S.largestRowDiff(t);
  ok(d && d.diff === 46.7 && d.col === 0 && d.rowHi === 0 && d.rowLo === 2 && d.hi === 66.7 && d.lo === 20, 'largest row diff of the fixed set (46.7 in both columns, the first column wins the tie): ' + JSON.stringify(d));
  ok(S.largestRowDiff(S.twoWay([['a', 'x'], ['a', 'y']], 0, 1)) === null, 'one row: nothing to compare');
  ok(S.largestRowDiff(withEmptyRow) === null, 'a row with no observations is not compared');
  d = S.largestRowDiff(S.twoWay([['a', 'x'], ['b', 'x']], 0, 1));
  ok(d && d.diff === 0, 'identical rows: a difference of 0');

  /* ── stemLeaf ── */
  let s = S.stemLeaf([47, 52, 58, 61, 61, 73]);
  eq(s.rows.map(r => [r.stem, r.leaves]), [['4', [7]], ['5', [2, 8]], ['6', [1, 1]], ['7', [3]]], 'the fixed set');
  ok(s.key === '4 | 7 means 47' && s.unit === 1 && s.rounded === false && s.n === 6, 'key and unit: ' + s.key + ' ' + s.unit);
  s = S.stemLeaf([73, 47, 61, 52, 61, 58]);
  eq(s.rows.map(r => r.leaves), [[7], [2, 8], [1, 1], [3]], 'unsorted input, ties kept');
  s = S.stemLeaf([12, 14, 38, 40]);
  eq(s.rows.map(r => [r.stem, r.leaves.length]), [['1', 2], ['2', 0], ['3', 1], ['4', 1]], 'an empty stem is kept');
  s = S.stemLeaf([1.2, 1.5, 2.7, 2.7, 4.0]);
  ok(s.unit === 0.1 && s.key === '4 | 7 means 4.7', 'decimals: leaf unit 0.1, key ' + s.key);
  eq(s.rows.map(r => [r.stem, r.leaves]), [['1', [2, 5]], ['2', [7, 7]], ['3', []], ['4', [0]]], 'decimal set');
  s = S.stemLeaf([5, 7, 9]);
  eq(s.rows.map(r => [r.stem, r.leaves]), [['0', [5, 7, 9]]], 'single digits: one stem, 0');
  s = S.stemLeaf([100, 105, 119, 120]);
  eq(s.rows.map(r => [r.stem, r.leaves.join('')]), [['10', '05'], ['11', '9'], ['12', '0']], 'three-digit values: stems 10, 11, 12');
  s = S.stemLeaf([310, 420, 2510, 3900]);
  ok(s.unit === 10 && s.key === '4 | 7 means 470', 'a wide spread moves the leaf unit to 10: ' + s.unit + ' ' + s.key);
  ok(s.rows.length <= 40, 'at most 40 stems when automatic: ' + s.rows.length);
  s = S.stemLeaf([5, 5, 5]);
  eq(s.rows.map(r => [r.stem, r.leaves]), [['0', [5, 5, 5]]], 'all equal');
  s = S.stemLeaf([42]);
  eq(s.rows.map(r => [r.stem, r.leaves]), [['4', [2]]], 'n = 1');
  ok(S.stemLeaf([]).error && S.stemLeaf([NaN]).error, 'no values is an error');
  s = S.stemLeaf([-47, -52, 3, 18]);
  eq(s.rows.map(r => r.stem), ['-5', '-4', '-3', '-2', '-1', '-0', '0', '1'], 'negative stems run down through -0 to 0');
  eq(s.rows[0].leaves, [2], '-52 is stem -5, leaf 2');
  ok(/-4 \| 7 means -47/.test(s.key), 'the key names a negative: ' + s.key);
  s = S.stemLeaf([-1.4, -1.1, -0.3, 0.3, 0.8]);
  eq(s.rows.map(r => [r.stem, r.leaves]), [['-1', [4, 1]], ['-0', [3]], ['0', [3, 8]]], 'negative decimals: larger leaf first so the rows read upward');
  s = S.stemLeaf([-0.04, 0.2]);
  eq(s.rows.map(r => [r.stem, r.leaves]), [['0', [0, 2]]], 'a negative that rounds to 0 is 0');
  ok(s.rounded === true, 'and says it rounded');
  s = S.stemLeaf([12.34, 15.67], 0.1);
  ok(s.rounded === true && JSON.stringify(s.rows.map(r => r.leaves)) === JSON.stringify([[3], [], [], [], [], [7]].slice(0, 0).concat(s.rows.map(r => r.leaves))), 'two-decimal data at unit 0.1 rounds: ' + s.rounded);
  eq(s.rows.map(r => [r.stem, r.leaves]).filter(r => r[1].length), [['12', [3]], ['15', [7]]], '12.34 -> 12 | 3 and 15.67 -> 15 | 7');
  s = S.stemLeaf([12.34, 15.67], 0.01);
  ok(s.key === '4 | 7 means 0.47' && s.rows[0].stem === '123', 'unit 0.01: stems are hundredths-tens: ' + s.key + ' ' + s.rows[0].stem);
  ok(S.stemLeaf([1, 2000000], 1).error, 'a leaf unit that makes over 1,000 stems is refused');

  /* round trip on random sets: stems and leaves rebuild the rounded values */
  let tripFail = '';
  for (let trial = 0; trial < 300 && !tripFail; trial++) {
    const n = 1 + Math.floor(R() * 40);
    const dec = Math.floor(R() * 3);
    const vals = Array.from({ length: n }, () => { const v = (R() - 0.3) * Math.pow(10, 1 + Math.floor(R() * 4)); return Number(v.toFixed(dec)); });
    const r = S.stemLeaf(vals);
    if (r.error) { tripFail = 'error ' + r.error; break; }
    const back = [];
    r.rows.forEach(row => row.leaves.forEach(l => { const q = Math.abs(Number(row.stem)) * 10 + l; back.push((row.neg ? -1 : 1) * Math.round(q * 1e6) / 1e6 * r.unit); }));
    const want = vals.map(v => { const q = Math.round(Math.abs(v) / r.unit + 1e-9); return (v < 0 && q > 0 ? -1 : 1) * q * r.unit; });
    const norm = a => a.map(x => Math.round(x * 1e6) / 1e6).sort((x, y) => x - y);
    if (JSON.stringify(norm(back)) !== JSON.stringify(norm(want))) tripFail = 'round trip ' + JSON.stringify(vals) + ' unit ' + r.unit;
    if (r.rows.length > 40) tripFail = 'too many stems ' + r.rows.length;
    /* reading the rows top to bottom never goes down */
    const flat = [];
    r.rows.forEach(row => row.leaves.forEach(l => flat.push((row.neg ? -1 : 1) * (Math.abs(Number(row.stem)) * 10 + l))));
    for (let i = 1; i < flat.length; i++) if (flat[i] < flat[i - 1]) tripFail = 'out of order ' + JSON.stringify(vals);
  }
  ok(!tripFail, 'random sets: ' + tripFail);

  /* back to back */
  let b = S.stemLeafBack([47, 52, 58, 61], [41, 49, 55, 80]);
  eq(b.rows.map(r => [r.stem, r.leavesA, r.leavesB]), [['4', [7], [1, 9]], ['5', [2, 8], [5]], ['6', [1], []], ['7', [], []], ['8', [], [0]]], 'back to back shares its stems and keeps empty ones');
  ok(b.nA === 4 && b.nB === 4 && b.key === '4 | 7 means 47', 'back to back counts and key');
  b = S.stemLeafBack([1.5, 2.5], [10, 30]);
  ok(b.unit === 0.1 || b.unit === 1, 'shared unit from both columns: ' + b.unit);
  b = S.stemLeafBack([], [5, 6]);
  eq(b.rows.map(r => [r.leavesA, r.leavesB]), [[[], [5, 6]]], 'one side empty still draws');
  ok(S.stemLeafBack([], []).error, 'both empty is an error');

  /* ── pearson ── */
  let p = S.pearson([1, 2, 3, 4, 5].map(x => ({ x, y: 2 * x + 1 })));
  ok(p.ok && near(p.r, 1, 1e-12) && near(p.r2, 1, 1e-12), 'exact line, slope 2: r = 1');
  p = S.pearson([1, 2, 3, 4].map(x => ({ x, y: -0.5 * x + 7 })));
  ok(p.ok && near(p.r, -1, 1e-12), 'exact line, slope -0.5: r = -1');
  p = S.pearson([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 5 }, { x: 4, y: 4 }, { x: 5, y: 5 }]);
  /* hand: mx 3, my 4; dx -2 -1 0 1 2; dy -2 0 1 0 1; sxy 4+0+0+0+2 = 6; sxx 10; syy 4+0+1+0+1 = 6; r = 6 / sqrt(60) */
  ok(p.ok && near(p.r, 6 / Math.sqrt(60), 1e-12), 'hand value 6/sqrt(60) = 0.7746: ' + p.r);
  ok(near(S.describeR(p.r).r, p.r) && S.describeR(p.r).text === 'r = 0.77, a strong positive correlation', 'worded: ' + S.describeR(p.r).text);
  p = S.pearson([{ x: 1, y: 1 }, { x: 2, y: 2 }]);
  ok(!p.ok && /3 points/.test(p.why) && p.n === 2, 'n = 2 refused');
  ok(!S.pearson([]).ok && !S.pearson([{ x: 1, y: 1 }]).ok && !S.pearson(null).ok, 'n = 0 and 1 refused, null too');
  p = S.pearson([{ x: 1, y: 3 }, { x: 1, y: 4 }, { x: 1, y: 9 }]);
  ok(!p.ok && /x/.test(p.why), 'every x the same');
  p = S.pearson([{ x: 1, y: 3 }, { x: 2, y: 3 }, { x: 5, y: 3 }]);
  ok(!p.ok && /y/.test(p.why), 'every y the same');
  p = S.pearson([{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 3 }]);
  ok(p.ok && near(p.r, 1, 1e-12), 'tied (repeated) points on a line');
  p = S.pearson([{ x: -3, y: 9 }, { x: -1, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 1 }, { x: 3, y: 9 }]);
  ok(p.ok && near(p.r, 0, 1e-12), 'a parabola symmetric about 0 has r = 0 (and the word has no direction): ' + p.r);
  ok(S.describeR(0).direction === '' && S.describeR(0).text === 'r = 0, a weak correlation', 'r = 0 worded: ' + S.describeR(0).text);
  p = S.pearson([{ x: 0.1, y: 0.2 }, { x: 0.2, y: 0.4 }, { x: 0.3, y: 0.6 }]);
  ok(p.ok && near(p.r, 1, 1e-12), 'decimals on a line');
  p = S.pearson([{ x: 1e6 + 1, y: 2 }, { x: 1e6 + 2, y: 4 }, { x: 1e6 + 3, y: 6 }]);
  ok(p.ok && near(p.r, 1, 1e-9), 'large offsets stay accurate (two-pass)');
  p = S.pearson([{ x: 1, y: 2 }, { x: NaN, y: 5 }, { x: 2, y: 4 }, { x: 3, y: 6 }]);
  ok(p.ok && p.n === 3, 'a non-number point is left out');
  ok(S.describeR(0.7).strength === 'strong' && S.describeR(0.69).strength === 'moderate' && S.describeR(-0.7).strength === 'strong', 'threshold 0.7');
  ok(S.describeR(0.4).strength === 'moderate' && S.describeR(0.39).strength === 'weak' && S.describeR(-0.4).strength === 'moderate', 'threshold 0.4');
  ok(S.describeR(-0.87).text === 'r = -0.87, a strong negative correlation', 'negative worded: ' + S.describeR(-0.87).text);
  ok(S.describeR(0.696).text === 'r = 0.696, a moderate positive correlation', '0.696 does not print as 0.70 beside "moderate": ' + S.describeR(0.696).text);
  ok(!/caus/i.test(S.describeR(0.9).text), 'no causation wording');

  let rFail = '';
  const R2 = rng(77);
  for (let trial = 0; trial < 300 && !rFail; trial++) {
    const n = 3 + Math.floor(R2() * 20);
    const pts = Array.from({ length: n }, () => ({ x: Math.floor(R2() * 41) - 20, y: Math.floor(R2() * 41) - 20 }));
    const ex = exactR2(pts), got = S.pearson(pts);
    if (!ex) { if (got.ok) rFail = 'zero variance accepted'; continue; }
    if (!got.ok) { rFail = 'refused ' + JSON.stringify(pts); break; }
    if (!near(got.r2, ex.r2, 1e-9) || Math.sign(got.r) !== ex.sign) rFail = 'r^2 off exact: ' + got.r2 + ' vs ' + ex.r2;
    if (fit) {
      const f = fit.fit('linear', pts);
      if (!f || !near(got.r * got.r, f.r2, 1e-9)) rFail = 'r^2 differs from the linear fit R^2: ' + got.r * got.r + ' vs ' + (f && f.r2);
    }
  }
  ok(!rFail, 'random points: ' + rFail);
  if (fit) {
    const pts = [{ x: 1, y: 2.5 }, { x: 2, y: 3.1 }, { x: 3, y: 5.4 }, { x: 4, y: 4.8 }, { x: 6, y: 8.2 }];
    const f = fit.fit('linear', pts), g = S.pearson(pts);
    ok(near(g.r * g.r, f.r2, 1e-9), 'decimal points: r^2 equals the linear fit R^2 to 1e-9');
  }
  return bad;
}

let failed = 0;
const fit = loadFit();
const bad = check(loadStats(SRC), fit);
bad.forEach(m => console.log('  FAIL ' + m));
failed += bad.length;

/* Each rule against a broken copy: the check above must fail it. */
const breaks = [
  ['largest remainder replaced by plain rounding', "for (var k = 0; k < 1000 - used; k++) q[order[k % order.length]]++;", ""],
  ['case no longer folded', "function labelKey(s) { return String(s).trim().toLowerCase(); }", "function labelKey(s) { return String(s).trim(); }"],
  ['numeric labels no longer sorted', "if (allNum) list.sort", "if (false) list.sort"],
  ['blank cells counted', "if (a === '' || b === '') { skipped++; return; }", ""],
  ['empty stems dropped', "var rows = stems.map(function (st) {", "var rows = stems.filter(function (st) { return lists.some(function (l) { return l.some(function (v) { var c = cutOf(v, u); return c.neg === st.neg && c.stem === st.stem; }); }); }).map(function (st) {"],
  ['leaves left unsorted', "return out.sort(function (a, b) { return st.neg ? b - a : a - b; });", "return out;"],
  ['negative sign lost', "neg: v < 0 && q > 0,", "neg: false,"],
  ['pearson allows n = 2', "if (n < 3)", "if (n < 2)"],
  ['pearson divides by n - 1 twice', "var r = sxy / Math.sqrt(sxx * syy);", "var r = sxy / Math.sqrt(sxx * syy) * (n - 1) / n;"],
  ['strong threshold moved', "a >= 0.7 ? 'strong'", "a >= 0.75 ? 'strong'"]
];
for (const [name, from, to] of breaks) {
  if (!SRC.includes(from)) { console.log('  FAIL break "' + name + '" does not apply to dcb-stats.js'); failed++; continue; }
  let caught;
  try { caught = check(loadStats(SRC.replace(from, to)), fit).length > 0; } catch (e) { caught = true; }
  if (!caught) { console.log('  FAIL the check passes with: ' + name); failed++; }
}

console.log(failed ? failed + ' failed' : 'dcb-twoway-stem: all passed (' + (breaks.length) + ' broken copies refused)');
process.exit(failed ? 1 : 0);
