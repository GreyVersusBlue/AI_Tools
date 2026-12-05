// rng.test.mjs — _shared/rng.js (G04 step 1), in pure Node.
//
//   node Tools/rng/test/rng.test.mjs        (npm run test:rng)
//
// Rng replaced the makeRng / randInt / pick that 026 (mdg-generate.js and
// mdg-selfcheck.js), 061 and 081 each kept. A reprinted sheet has to be the same
// sheet, so this holds the shared file to the old code, frozen below exactly as
// it was, instead of to itself:
//   - Rng.make and Rng.mulberry32 draw the same floats as BOTH old spellings of
//     the generator (the makeRng `|0` one and the mulberry32 `>>>0` one still in
//     046, 062, 086 and four modules) over 2,000 seeds x 1,000 draws: 0, 1, 2^31,
//     2^32-1, 2^32, negatives, fractions, and a spread of others;
//   - make(null) and make(undefined) are Math.random itself, and make(0) is seeded;
//   - Rng.int and Rng.pick give what the old randInt and both old picks gave
//     (026's `arr[Math.floor(rng() * arr.length)]` and 061/081's
//     `arr[randInt(rng, 0, arr.length - 1)]`), drawing one number each.
// Exits 1 on any failure.
import '../../../_shared/rng.js';

const Rng = globalThis.Rng;
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; if (failed <= 30) console.log('  FAIL ' + l); return false; };

/* ---- the old code, frozen (do not "tidy" these: they are the reference) ---- */
// 026 mdg-generate.js / mdg-selfcheck.js, 061, 081 (identical in all four)
function oldMakeRng(seed) {
  if (seed == null) return Math.random;
  var state = seed >>> 0;
  return function () {
    state |= 0; state = (state + 0x6D2B79F5) | 0;
    var t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 046, 062, 086, tlb-worksheet.js, teams.js, cffb-worksheets.js, vfg-printables.js
function oldMulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function oldRandInt(rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; }
function oldPick026(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function oldPick061(rng, arr) { return arr[oldRandInt(rng, 0, arr.length - 1)]; }

/* ---- the API ---- */
console.log('API');
ok(Rng && typeof Rng.make === 'function' && typeof Rng.mulberry32 === 'function'
  && typeof Rng.int === 'function' && typeof Rng.pick === 'function', 'Rng has make, mulberry32, int, pick');
ok(Object.keys(Rng).sort().join() === 'int,make,mulberry32,pick', 'and nothing else');
ok(Rng.make(null) === Math.random, 'make(null) is Math.random itself');
ok(Rng.make(undefined) === Math.random, 'make(undefined) is Math.random itself');
ok(Rng.make() === Math.random, 'make() is Math.random itself');
ok(Rng.make(0) !== Math.random && Rng.make(0)() === oldMakeRng(0)(), 'make(0) is seeded, not unseeded');

/* ---- 2,000 seeds x 1,000 draws ---- */
console.log('Draws');
const seeds = [0, 1, 2, 2 ** 31 - 1, 2 ** 31, 2 ** 31 + 1, 2 ** 32 - 1, 2 ** 32, 2 ** 32 + 5, 2 ** 53 - 1,
  -1, -2, -(2 ** 31), -(2 ** 31) - 1, -(2 ** 32), -123456789, 0.5, 1.5, -0.5, -1.75, 123.999, 1e-9,
  20261205, 0x6D2B79F5, -0x6D2B79F5];
/* the rest: a deterministic spread over the whole 32-bit range and beyond, ints and fractions */
for (let i = 0; seeds.length < 2000; i++) {
  const u = Math.imul(i + 1, 2654435761) >>> 0;
  switch (i % 4) {
    case 0: seeds.push(u); break;
    case 1: seeds.push(-u); break;
    case 2: seeds.push(u + (i % 97) / 97); break;
    default: seeds.push(i * 7919); break;
  }
}
ok(seeds.length === 2000, '2,000 seeds');
let drawsBad = 0, firstBad = null, total = 0, inRange = true;
for (const s of seeds) {
  const a = oldMakeRng(s), b = oldMulberry32(s), c = Rng.make(s), d = Rng.mulberry32(s);
  for (let k = 0; k < 1000; k++) {
    const va = a(), vb = b(), vc = c(), vd = d();
    total++;
    if (!(va === vb && va === vc && va === vd)) { drawsBad++; if (!firstBad) firstBad = { s, k, va, vb, vc, vd }; }
    if (!(vc >= 0 && vc < 1)) inRange = false;
  }
}
ok(total === 2000000, '2,000,000 draws compared');
ok(drawsBad === 0, 'the old makeRng, the old mulberry32, Rng.make and Rng.mulberry32 draw identical floats'
  + (firstBad ? ' (first difference: ' + JSON.stringify(firstBad) + ')' : ''));
ok(inRange, 'every draw is in [0, 1)');

/* a few pinned values, so the reference above cannot drift with the implementation */
const pin = Rng.make(42);
const firstThree = [pin(), pin(), pin()];
ok(JSON.stringify(firstThree) === JSON.stringify([0.6011037519201636, 0.44829055899754167, 0.8524657934904099]),
  'seed 42 starts 0.6011037519201636, 0.44829055899754167, 0.8524657934904099 (got ' + JSON.stringify(firstThree) + ')');

/* ---- int and pick ---- */
console.log('int and pick');
const ranges = [[0, 0], [1, 6], [0, 9], [-5, 5], [2, 100], [10, 10], [-100, -3], [0, 2 ** 31]];
const arrays = [['a'], ['a', 'b'], [1, 2, 3, 4, 5, 6, 7], Array.from({ length: 19 }, (_, i) => i + 2), [], [undefined, null, 0]];
let intBad = 0, pickBad = 0, drawCountBad = 0;
for (const s of seeds.slice(0, 300)) {
  for (const [lo, hi] of ranges) {
    const r1 = oldMakeRng(s), r2 = Rng.make(s);
    for (let k = 0; k < 50; k++) if (oldRandInt(r1, lo, hi) !== Rng.int(r2, lo, hi)) intBad++;
  }
  for (const arr of arrays) {
    const r1 = oldMakeRng(s), r2 = oldMakeRng(s), r3 = Rng.make(s);
    for (let k = 0; k < 50; k++) {
      const p1 = oldPick026(r1, arr), p2 = oldPick061(r2, arr), p3 = Rng.pick(r3, arr);
      if (!(Object.is(p1, p3) && Object.is(p2, p3))) pickBad++;
    }
    /* each pick draws exactly one number: the streams are still in step */
    const after1 = r1(), after2 = r2(), after3 = r3();
    if (after1 !== after3 || after2 !== after3) drawCountBad++;
  }
}
ok(intBad === 0, 'Rng.int gives what the old randInt gave over 300 seeds x 8 ranges x 50 draws');
ok(pickBad === 0, 'Rng.pick gives what both old picks gave (026 and 061/081), including an empty list');
ok(drawCountBad === 0, 'each pick draws one number, so the stream stays in step with the old code');
let lo = Infinity, hi = -Infinity;
const r = Rng.make(7);
for (let k = 0; k < 20000; k++) { const v = Rng.int(r, 3, 8); lo = Math.min(lo, v); hi = Math.max(hi, v); }
ok(lo === 3 && hi === 8, 'Rng.int(rng, 3, 8) reaches both ends and nothing outside them');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
