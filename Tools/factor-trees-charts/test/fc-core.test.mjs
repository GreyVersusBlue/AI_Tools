// fc-core.test.mjs — NumberKit, the pure core of 101 Factor Trees & Number Charts (M25), in Node.
//
//   node Tools/factor-trees-charts/test/fc-core.test.mjs   (npm run test:factor-trees-charts-core)
//
// Pins the spec's values: 84 = 2² × 3 × 7; 97 is prime; 1,024 = 2¹⁰; 36 and 48 have GCF 12 and LCM 144
// (12 × 144 = 1,728 = 36 × 48); 12 and 18 have GCF 6 and LCM 36; the sieve to 100 leaves 25 primes
// (2, 3, 5, … 97) and crosses out 75 numbers (1 and 74 composites); the multiples of 7 up to 100 are 14
// numbers (7 … 98). Then 5,000 seeded random n: every tree's leaves are prime and multiply back to n
// (the smallest-prime tree and a tree from random splits); 5,000 random pairs: gcf × lcm = a × b, the gcf
// divides both and Euclid's last divisor is the gcf. No float appears anywhere. Then mutants: each change
// below to a copy of the source must make at least one check fail.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fc-core.js');
const SRC = fs.readFileSync(FILE, 'utf8');

function load(src) { const ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.NumberKit; }
// A tiny seeded rng for the test only (mulberry32).
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const isPrimeRef = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };

function checks(K, report) {
  let passed = 0, failed = 0;
  const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (report) console.log('  FAIL ' + m); return false; };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const J = x => JSON.parse(JSON.stringify(x));   // out of the vm's realm
  try {
    // ---- the spec's factorisations ----
    eq(J(K.factorize(84)), [[2, 2], [3, 1], [7, 1]], 'factorize(84)');
    eq(K.power(K.factorize(84)), '2² × 3 × 7', '84 written as 2² × 3 × 7');
    eq(K.spoken(K.factorize(84)), '2 squared times 3 times 7', 'and spoken');
    eq(J(K.factorize(97)), [[97, 1]], '97 is its own factorisation');
    ok(K.isPrime(97) && !K.isPrime(1) && !K.isPrime(91) && K.isPrime(2) && !K.isPrime(4), 'isPrime: 97 and 2 yes; 1, 91 and 4 no');
    eq(K.power(K.factorize(1024)), '2¹⁰', '1,024 = 2¹⁰ (a two-digit exponent)');
    eq(K.spoken(K.factorize(1024)), '2 to the 10th power', 'spoken: 2 to the 10th power');
    eq(K.power(K.factorize(10000)), '2⁴ × 5⁴', '10,000 = 2⁴ × 5⁴');
    eq(K.power(K.factorize(9973)), '9,973', 'the largest prime under 10,000');
    eq(K.power(K.factorize(72)), '2³ × 3²', '72 = 2³ × 3²');
    eq(K.spoken(K.factorize(72)), '2 cubed times 3 squared', 'spoken with cubed');

    // ---- the range ----
    for (const bad of [1, 0, 10001, 2.5, -4, NaN]) {
      let threw = false; try { K.factorize(bad); } catch (e) { threw = true; }
      ok(threw, `factorize(${bad}) refuses`);
    }
    eq(['84', ' 1,024 ', '10000', '2'].map(s => K.parse(s).value), [84, 1024, 10000, 2], 'parse reads whole numbers, commas allowed');
    ok(['', '1', '0', '10001', '2.5', '-4', 'abc', '1e3'].every(s => K.parse(s).error), 'parse refuses each of these with a reason');
    eq(K.parse('10001').error, 'Use a number from 2 to 10,000.', 'the range message');

    // ---- divisor pairs and splits ----
    eq(J(K.pairs(84)), [[1, 84], [2, 42], [3, 28], [4, 21], [6, 14], [7, 12]], 'pairs(84), a ≤ b');
    eq(J(K.pairs(36)), [[1, 36], [2, 18], [3, 12], [4, 9], [6, 6]], 'pairs(36) includes 6 × 6 once');
    eq(J(K.splits(84)).length, 5, 'splits(84) leaves out 1 × 84');
    eq(J(K.splits(13)), [], 'a prime has no splits');

    // ---- trees ----
    const t84 = K.tree(84, 'smallest');
    eq(J(K.leaves(t84)), [2, 2, 3, 7], 'the smallest-prime tree of 84 has leaves 2, 2, 3, 7');
    eq(J(K.splitList(t84)), [[84, 2, 42], [42, 2, 21], [21, 3, 7]], 'and splits 84 → 2 × 42 → 2 × 21 → 3 × 7');
    const built = K.tree(84, (n, list) => ({ 84: [7, 12], 12: [3, 4], 4: [2, 2] })[n] || list[0]);
    eq(J(K.splitList(built)), [[84, 7, 12], [12, 3, 4], [4, 2, 2]], 'the build path 84 → 7 × 12 → 3 × 4 → 2 × 2');
    eq(K.leaves(built).slice().sort((a, b) => a - b), [2, 2, 3, 7], 'ends at the same primes');
    let threw = false; try { K.tree(84, () => [5, 17]); } catch (e) { threw = true; }
    ok(threw, 'a pair that is not a divisor pair is refused');
    eq(J(K.tree(97, 'smallest')), { n: 97, prime: true, kids: null }, 'a prime is a single circled leaf');

    // ---- 5,000 random n ----
    const r = rng(101);
    let leafOk = true, randomOk = true, factorOk = true;
    for (let i = 0; i < 5000; i++) {
      const n = 2 + Math.floor(r() * 9999);
      const lv = K.leaves(K.tree(n, 'smallest'));
      if (!(lv.every(isPrimeRef) && lv.reduce((a, b) => a * b, 1) === n)) { leafOk = false; if (report) console.log('    smallest tree', n, lv); break; }
      const lv2 = K.leaves(K.tree(n, (m, list) => list[Math.floor(r() * list.length)]));
      if (!(lv2.every(isPrimeRef) && lv2.reduce((a, b) => a * b, 1) === n)) { randomOk = false; break; }
      const f = K.factorize(n);
      if (!(f.every(([p, e]) => isPrimeRef(p) && e >= 1 && Number.isInteger(e)) && K.valueOf(f) === n && f.every((x, j) => j === 0 || f[j - 1][0] < x[0]))) { factorOk = false; break; }
    }
    ok(leafOk, '5,000 random n: the smallest-prime tree\'s leaves are prime and multiply back to n');
    ok(randomOk, '5,000 random n: a tree from random splits does too');
    ok(factorOk, '5,000 random n: factorize gives increasing primes that multiply back to n');

    // ---- GCF and LCM ----
    eq([K.gcf(36, 48), K.lcm(36, 48)], [12, 144], '36 and 48: GCF 12, LCM 144');
    eq([K.gcf(36, 48) * K.lcm(36, 48), 36 * 48], [1728, 1728], '12 × 144 = 1,728 = 36 × 48');
    eq([K.gcf(12, 18), K.lcm(12, 18)], [6, 36], '12 and 18: GCF 6, LCM 36');
    eq([K.gcf(7, 9), K.lcm(7, 9)], [1, 63], 'no shared prime: GCF 1, LCM the product');
    eq([K.gcf(15, 15), K.lcm(15, 15)], [15, 15], 'a number with itself');
    const c = K.compare(36, 48);
    eq(J(c.primes), [{ p: 2, a: 2, b: 4, shared: true, gcf: 2, lcm: 4 }, { p: 3, a: 2, b: 1, shared: true, gcf: 1, lcm: 2 }], 'the side-by-side table for 36 and 48');
    eq([K.power(c.gcfFactors), K.power(c.lcmFactors)], ['2² × 3', '2⁴ × 3²'], 'GCF = 2² × 3 and LCM = 2⁴ × 3²');
    const c2 = K.compare(10, 21);
    eq([J(c2.primes).map(x => x.shared), K.power(c2.gcfFactors)], [[false, false, false, false], '1'], '10 and 21 share nothing, so the GCF is written 1');
    eq(J(K.euclid(36, 48)), [{ a: 48, b: 36, q: 1, r: 12 }, { a: 36, b: 12, q: 3, r: 0 }], 'Euclid on 36 and 48');
    const r2 = rng(202);
    let gl = true;
    for (let i = 0; i < 5000; i++) {
      const a = 2 + Math.floor(r2() * 9999), b = 2 + Math.floor(r2() * 9999);
      const g = K.gcf(a, b), l = K.lcm(a, b), steps = K.euclid(a, b);
      if (!(g * l === a * b && a % g === 0 && b % g === 0 && l % a === 0 && l % b === 0 && steps[steps.length - 1].b === g && steps[steps.length - 1].r === 0)) { gl = false; if (report) console.log('    pair', a, b, g, l); break; }
    }
    ok(gl, '5,000 random pairs: gcf × lcm = a × b, gcf divides both, Euclid ends at the gcf');

    // ---- the sieve ----
    const steps = K.sieveSteps(100);
    eq(J(steps.map(s => s.kind + (s.p ? s.p : ''))), ['one', 'circle2', 'cross2', 'circle3', 'cross3', 'circle5', 'cross5', 'circle7', 'cross7', 'rest'], 'the steps to 100 in order');
    eq([steps[2].nums[0], steps[4].nums[0], steps[6].nums[0], steps[8].nums[0]], [4, 9, 25, 49], 'each prime\'s crossing starts at its square');
    eq(J(steps[4].all).slice(0, 4), [9, 12, 15, 18], 'the 3s go 9, 12, 15, 18 …');
    eq(J(steps[4].nums).slice(0, 4), [9, 15, 21, 27], '… and newly cross 9, 15, 21, 27 (12 and 18 were already out)');
    const end = K.sieveState(100, steps.length);
    eq([end.circled.length, end.crossed.length, end.done], [25, 75, 3 === 3], 'the finished sieve: 25 primes circled, 75 crossed out');
    eq(J(end.circled), J(K.primesUpTo(100)), 'the circled numbers are the primes to 100');
    eq([end.circled[0], end.circled[1], end.circled[2], end.circled[24]], [2, 3, 5, 97], '2, 3, 5 … 97');
    eq([end.crossed[0], end.crossed.filter(n => n > 1).length], [1, 74], 'the crossed: 1, and 74 composites');
    ok(end.circled.every(isPrimeRef) && end.crossed.every(n => !isPrimeRef(n)), 'nothing circled is composite, nothing crossed is prime');
    const half = K.sieveState(100, 5);
    eq([half.circled, half.crossed.length, half.done], [[2, 3], 1 + 49 + 16, false], 'after five steps: 2 and 3 circled, 1, the evens and the odd multiples of 3 from 9 crossed');
    eq(K.sieveState(100, 0).crossed.length, 0, 'step 0 is the clean chart');
    const to49 = K.sieveState(49, 99);
    ok(!to49.circled.includes(49) && to49.crossed.includes(49), 'to 49: 49 (7 × 7) is crossed out, not circled');
    eq(K.sieveSteps(10).length, 6, 'to 10 there are six steps (1, the 2s and 3s, the rest)');

    // ---- multiples ----
    const m7 = K.multiples(7, 100);
    eq([m7.length, m7[0], m7[13]], [14, 7, 98], 'the multiples of 7 to 100: 14 numbers, 7 … 98');
    eq(K.multiples(12, 100).length, 8, 'the multiples of 12 to 100: 8');
    eq(J(K.multiples(5, 20)), [5, 10, 15, 20], 'the limit is included');

    // ---- formatting ----
    eq([K.comma(1728), K.comma(10000), K.comma(999), K.comma(1000000)], ['1,728', '10,000', '999', '1,000,000'], 'commas');

    ok(!/\d\.\d/.test(SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'no decimal literal in the core');
    ok(!/Math\.random/.test(SRC), 'no Math.random in the core');
  } catch (e) {
    failed++; if (report) console.log('  FAIL threw: ' + (e && e.stack || e));
  }
  return { passed, failed };
}

console.log('101 NumberKit: factorize, trees, GCF and LCM, the sieve, multiples');
const real = checks(load(SRC), true);

const MUTANTS = [
  ['trial division stops early', 'for (var p = 2; p * p <= m; p++) {', 'for (var p = 2; p * p < m; p++) {'],
  ['leftover prime dropped', 'if (m > 1) out.push([m, 1]);', ''],
  ['exponent off by one', 'while (m % p === 0) { m = m / p; e++; }', 'while (m % p === 0) { m = m / p; e++; } e = Math.max(1, e - 1);'],
  ['pairs miss the square', 'for (var a = 1; a * a <= n; a++)', 'for (var a = 1; a * a < n; a++)'],
  ['splits keep 1 × n', 'return p[0] >= 2;', 'return p[0] >= 1;'],
  ['bad pairs accepted', "if (!ok) throw new Error('the policy chose a pair that is not a divisor pair of ' + m);", ''],
  ['gcf takes the largest', 'gcf: Math.min(ea, eb)', 'gcf: Math.max(ea, eb)'],
  ['lcm takes the smallest', 'lcm: Math.max(ea, eb)', 'lcm: Math.min(ea, eb)'],
  ['exponent 1 written', "(f[1] > 1 ? sup(f[1]) : '')", 'sup(f[1])'],
  ['two-digit exponent garbled', "return String(e).split('').map(function (d) { return SUP[Number(d)]; }).join('');", 'return SUP[e % 10];'],
  ['sieve crosses from 2p', 'for (var m = p * p; m <= limit; m += p) {', 'for (var m = 2 * p; m <= limit; m += p) {'],
  ['sieve keeps 1', "var crossed = {}, steps = [{ kind: 'one', nums: [1] }];", "var crossed = {}, steps = [{ kind: 'one', nums: [] }];"],
  ['sieve stops below the root', 'for (var p = 2; p * p <= limit; p++) {', 'for (var p = 2; p * p < limit; p++) {'],
  ['multiples miss the limit', 'for (var m = n; m <= limit; m += n) out.push(m);', 'for (var m = n; m < limit; m += n) out.push(m);'],
  ['isPrime says 2 is not', 'if (n % 2 === 0) return n === 2;', 'if (n % 2 === 0) return false;'],
  ['range to 10,001', 'var MIN = 2, MAX = 10000;', 'var MIN = 2, MAX = 10001;'],
  ['euclid swaps', 'var x = Math.max(a, b), y = Math.min(a, b), out = [];', 'var x = a, y = b, out = [];'],
];
let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { real.failed++; console.log(`  FAIL mutant "${name}": its text is not in the source`); continue; }
  let rr;
  try { rr = checks(load(SRC.replace(from, to)), false); } catch (e) { rr = { failed: 1 }; }
  if (rr.failed) caught++; else { real.failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`  ${caught} of ${MUTANTS.length} mutants caught`);
console.log(`${real.passed} passed, ${real.failed} failed`);
process.exit(real.failed ? 1 : 0);
