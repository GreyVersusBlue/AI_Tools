// pl-sample.test.mjs — the pure model of 121 Probability Lab's Sampling tab (WM08), in Node.
//
//   node Tools/probability-lab/test/pl-sample.test.mjs   (npm run test:probability-lab-sample)
//
// Pins: population() clamps the size to 100-10,000 and keeps red / size exact (30% of 1,000 = 300 red; 30% of
// 1,001 = 300 red = 29.97%); sample() never returns more red than the bag has or than n, never fewer than the
// n - (not-red marbles) that must be red, and takes a whole bag exactly (n = size: red count is the bag's);
// the mean of 10,000 seeded sample proportions is within 0.5 points of the population percent (several
// populations); the counts follow the EXACT hypergeometric distribution (computed here with BigInt binomials,
// independent of the module), within 4.5 standard errors at every count; the variance is smaller than the
// with-replacement one by the finite-population factor (size - n) / (size - 1); the same seed gives the same
// samples and another seed different ones; estimate() / bins() / fmt() on known lists. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/rng.js', 'Tools/probability-lab/pl-sample.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
const S = ctx.ProbSample, Rng = ctx.Rng;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ---- population ----
eq(S.population({ size: 1000, pct: 30 }), { size: 1000, red: 300, pct: 30 }, '30% of 1,000 is 300 red');
const odd = S.population({ size: 1001, pct: 30 });
eq([odd.size, odd.red], [1001, 300], '30% of 1,001 rounds to 300 red');
ok(Math.abs(odd.pct - 300 / 1001 * 100) < 1e-12, 'and its percent is exactly red / size');
eq(S.population({ size: 5, pct: 50 }).size, 100, 'size clamps up to 100');
eq(S.population({ size: 99999, pct: 50 }).size, 10000, 'size clamps down to 10,000');
eq(S.population({ size: 'x', pct: 'y' }), { size: 1000, red: 500, pct: 50 }, 'junk falls back to 1,000 and 50%');
eq([S.population({ size: 500, pct: -20 }).red, S.population({ size: 500, pct: 400 }).red], [0, 500], 'a percent clamps to 0-100');
for (let i = 0; i < 20; i++) {
  const p = S.pick(1000, Rng.make(i));
  ok(p.pct >= 5 && p.pct <= 95 && p.red === p.pct * 10, `pick(seed ${i}) is a whole percent 5-95 (${p.pct})`);
}
eq(S.pick(1000, Rng.make(7)), S.pick(1000, Rng.make(7)), 'pick is deterministic by seed');

// ---- sample never impossible ----
let bad = 0;
for (const [size, red] of [[100, 0], [100, 100], [100, 1], [100, 99], [150, 45], [1000, 300], [10000, 5000], [10000, 3]]) {
  const pop = { size, red, pct: red / size * 100 };
  const rng = Rng.make(size + red);
  for (const n of [5, 25, 99, 100]) for (let i = 0; i < 300; i++) {
    const r = S.sample(pop, n, rng);
    if (!Number.isInteger(r) || r > red || r > n || r < 0 || n - r > size - red) bad++;
  }
}
eq(bad, 0, 'sample never returns more red than exist or than n, nor fewer than it must');
eq(S.sample({ size: 100, red: 37, pct: 37 }, 100, Rng.make(1)), 37, 'a sample of the whole bag has all 37 red');
eq(S.sample({ size: 1000, red: 0, pct: 0 }, 50, Rng.make(1)), 0, 'no red in the bag: none in the sample');
eq(S.sample({ size: 1000, red: 1000, pct: 100 }, 50, Rng.make(1)), 50, 'all red: all red');
eq(S.sample({ size: 1000, red: 300, pct: 30 }, 1000, Rng.make(1)) <= 100, true, 'n is capped at 100');

// ---- exact hypergeometric distribution ----
const C = (n, k) => { if (k < 0 || k > n) return 0n; let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = r * (BigInt(n) - BigInt(k) + i) / i; return r; };
const hyper = (size, red, n, k) => Number(C(red, k) * C(size - red, n - k) * 10n ** 18n / C(size, n)) / 1e18;
for (const [size, red, n] of [[1000, 300, 25], [100, 50, 20], [200, 20, 40], [10000, 4000, 10]]) {
  const N = 100000, rng = Rng.make(size * 3 + n), pop = S.population({ size, pct: red / size * 100 });
  const cnt = new Array(n + 1).fill(0);
  for (let i = 0; i < N; i++) cnt[S.sample(pop, n, rng)]++;
  let worst = 0, sum = 0;
  for (let k = 0; k <= n; k++) {
    const p = hyper(size, red, n, k); sum += p;
    if (p < 1e-4) continue;
    const z = Math.abs(cnt[k] / N - p) / Math.sqrt(p * (1 - p) / N);
    if (z > worst) worst = z;
  }
  ok(Math.abs(sum - 1) < 1e-9, `the exact pmf for ${size}/${red}/${n} sums to 1`);
  ok(worst < 4.5, `${size} marbles, ${red} red, handfuls of ${n}: counts follow the exact hypergeometric (worst z = ${worst.toFixed(2)})`);
}

// ---- mean of 10,000 sample proportions within 0.5 points; variance has the finite-population factor ----
for (const [size, pct, n] of [[1000, 30, 25], [1000, 30, 5], [100, 80, 100], [100, 80, 50], [10000, 12, 40], [500, 55, 100]]) {
  const pop = S.population({ size, pct }), rng = Rng.make(size + pct * 7 + n);
  const ps = []; for (let i = 0; i < 10000; i++) ps.push(S.percent(S.sample(pop, n, rng), n));
  const e = S.estimate(ps);
  ok(Math.abs(e.mean - pop.pct) < 0.5, `${size} marbles at ${pct}%, n = ${n}: mean of 10,000 samples ${e.mean.toFixed(3)} within 0.5 of ${pop.pct}`);
  let v = 0; for (const x of ps) v += (x - e.mean) ** 2; v /= ps.length;
  const q = pop.red / size, exact = 1e4 * q * (1 - q) / n * (size - n) / (size - 1);
  ok(exact === 0 ? v === 0 : Math.abs(v / exact - 1) < 0.08, `${size}/${pct}/${n}: variance ${v.toFixed(2)} matches the exact ${exact.toFixed(2)} (finite-population factor)`);
}

// ---- seeds ----
const run = seed => { const r = Rng.make(seed), p = S.population({ size: 1000, pct: 30 }); return Array.from({ length: 30 }, () => S.sample(p, 25, r)); };
eq(run(5), run(5), 'the same seed gives the same 30 samples');
ok(JSON.stringify(run(5)) !== JSON.stringify(run(6)), 'another seed gives different ones');

// ---- estimate / bins / fmt ----
eq(S.estimate([]), null, 'estimate of nothing is null');
eq(S.estimate([20, 40, 30]), { n: 3, mean: 30, median: 30, min: 20, max: 40 }, 'odd list: median is the middle');
eq(S.estimate([20, 40, 36, 24]), { n: 4, mean: 30, median: 30, min: 20, max: 40 }, 'even list: median is the mean of the two middle');
eq(S.estimate([28, 32, 32, 36]).median, 32, 'median 32');
const b = S.bins([0, 4, 4, 100, 99.6, 14.29, 14.5]);
eq([b.length, b[0], b[4], b[100], b[14], b[15]], [101, 1, 2, 2, 1, 1], 'bins of 1 point: 101 stacks, rounding to the nearest');
eq([S.fmt(30), S.fmt(29.97), S.fmt(12.5), S.fmt(0), S.fmt(33.333)], ['30', '30', '12.5', '0', '33.3'], 'fmt');
eq(S.percent(6, 25), 24, 'percent(6, 25) = 24');

console.log(`pl-sample: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
