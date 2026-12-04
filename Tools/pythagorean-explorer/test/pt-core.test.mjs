// pt-core.test.mjs — PythTri, the pure rules of 098 Pythagorean & Triangle Explorer (M21), in Node.
//
//   node Tools/pythagorean-explorer/test/pt-core.test.mjs   (npm run test:pythagorean-explorer-core)
//
// Pins: hypotenuse(6, 8) is exactly 10 and (5, 12) exactly 13; (1, 1) is √2 ≈ 1.4; (4, 6) is
// "√52 = 2√13 ≈ 7.2"; leg(13, 5) is 12 and leg refuses c ≤ b; angles for legs 3 and 4 are 36.9, 53.1
// and 90.0, and over 20,000 random triangles the shown angles always add to exactly 180.0 and each is
// within 0.1 of the true angle; triples() is the four primitives with c ≤ 25 and their multiples with
// c ≤ 50; the readout line; 5,000 random worksheets: every key answer recomputes from the numbers drawn,
// the triple kinds are whole, the tenth kinds are not whole and are the true root rounded half-up to
// one decimal, the work line ends in the answer, a sheet holds the count asked for with each kind
// asked for, no triangle twice (unless the ten whole-number triangles run out), and the same seed gives the same sheet.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'pt-core.js'), 'utf8'), ctx);
const P = ctx.PythTri;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pick = o => ({ root: o.root, exact: o.exact, text: o.text });

console.log('098 PythTri: hypotenuse, leg, angles, triples, worksheets');

eq(pick(P.hypotenuse(6, 8)), { root: 10, exact: true, text: '10' }, 'hypotenuse(6, 8) is exactly 10');
eq(pick(P.hypotenuse(5, 12)), { root: 13, exact: true, text: '13' }, 'hypotenuse(5, 12) is exactly 13');
eq(pick(P.hypotenuse(1, 1)), { root: 1.4, exact: false, text: '√2 ≈ 1.4' }, 'hypotenuse(1, 1) is √2 ≈ 1.4');
eq(pick(P.hypotenuse(4, 6)), { root: 7.2, exact: false, text: '√52 = 2√13 ≈ 7.2' }, 'hypotenuse(4, 6) is √52 = 2√13 ≈ 7.2');
eq(pick(P.hypotenuse(2, 4)), { root: 4.5, exact: false, text: '√20 = 2√5 ≈ 4.5' }, 'hypotenuse(2, 4) is √20 = 2√5 ≈ 4.5');
eq(pick(P.hypotenuse(0.9, 1.2)), { root: 1.5, exact: true, text: '1.5' }, 'tenths: hypotenuse(0.9, 1.2) is exactly 1.5');
eq(pick(P.hypotenuse(2.5, 3)), { root: 3.9, exact: false, text: '√15.25 ≈ 3.9' }, 'tenths: hypotenuse(2.5, 3) is √15.25 ≈ 3.9');
eq(P.hypotenuse(6, 8).squared, 100, 'squared is a² + b²');
eq(pick(P.leg(13, 5)), { root: 12, exact: true, text: '12' }, 'leg(13, 5) is exactly 12');
eq(pick(P.leg(10, 4)), { root: 9.2, exact: false, text: '√84 = 2√21 ≈ 9.2' }, 'leg(10, 4) is √84 = 2√21 ≈ 9.2');
eq([P.leg(5, 5), P.leg(4, 5), P.leg(5, 0)], [null, null, null], 'leg refuses c ≤ b and b ≤ 0');
eq(P.simplifyRadical(72), { outside: 6, inside: 2 }, '√72 = 6√2');
eq([P.round1(0.25), P.round1(0.35), P.round1(2.449), P.round1(7.211)], [0.3, 0.4, 2.4, 7.2], 'round1 is half-up');

// ---- angles ----
const right = P.angles([0, 4], [3, 0], [0, 0]);
eq(right, [36.9, 53.1, 90], 'legs 3 and 4: A = 36.9, B = 53.1, C = 90.0');
eq(P.angleSum(right), '36.9 + 53.1 + 90.0 = 180.0', 'the sum line');
eq(P.angles([0, 0], [1, 1], [2, 2]), null, 'a flat triangle has no angles');
eq(P.angles([0, 0], [0, 0], [2, 2]), null, 'two corners in one place has no angles');
{
  const rng = P.makeRng(12345);
  let bad = 0, far = 0;
  const angleAt = (p, q, r) => Math.atan2(Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])), (q[0] - p[0]) * (r[0] - p[0]) + (q[1] - p[1]) * (r[1] - p[1])) * 180 / Math.PI;
  for (let i = 0; i < 20000; i++) {
    const pt = () => [Math.round(rng() * 200) / 10, Math.round(rng() * 200) / 10];
    const p1 = pt(), p2 = pt(), p3 = pt();
    const a = P.angles(p1, p2, p3);
    if (!a) continue;
    const tenths = a.reduce((s, x) => s + Math.round(x * 10), 0);
    if (tenths !== 1800 || a.some(x => Math.abs(x * 10 - Math.round(x * 10)) > 1e-9)) bad++;
    const truth = [angleAt(p1, p2, p3), angleAt(p2, p3, p1), angleAt(p3, p1, p2)];
    if (a.some((x, j) => Math.abs(x - truth[j]) > 0.1 + 1e-9)) far++;
  }
  eq(bad, 0, '20,000 random triangles: the shown angles are tenths and add to exactly 180.0');
  eq(far, 0, '20,000 random triangles: every shown angle is within 0.1 of the true one');
}

// ---- triples ----
{
  const t = P.triples();
  ok(t.every(x => x.a * x.a + x.b * x.b === x.c * x.c && x.c <= 50), 'every triple is a Pythagorean triple with c ≤ 50');
  eq([...new Set(t.map(x => x.primitive.join('-')))].sort(), ['3-4-5', '5-12-13', '7-24-25', '8-15-17'], 'the four primitives with c ≤ 25');
  eq(t.length, 10 + 3 + 2 + 2, '3-4-5 ×1..10, 5-12-13 ×1..3, 8-15-17 ×1..2, 7-24-25 ×1..2');
}

// ---- readout ----
eq(P.readout(3, 4).line, 'a² + b² = c²: 9 + 16 = 25, so c = 5', 'the readout at 3, 4');
eq(P.readout(5, 12).line, 'a² + b² = c²: 25 + 144 = 169, so c = 13', 'the readout at 5, 12');
eq(P.readout(4, 6).line, 'a² + b² = c²: 16 + 36 = 52, so c = √52 = 2√13 ≈ 7.2', 'the readout at 4, 6');
eq([P.clampLeg(3.4, true), P.clampLeg(3.44, false), P.clampLeg(0, true), P.clampLeg(99, false)], [3, 3.4, 1, 24], 'clampLeg snaps and keeps 1 to 24');

// ---- worksheets ----
{
  const isWhole = x => Math.abs(x - Math.round(x)) < 1e-9;
  let recompute = 0, wholeBad = 0, tenthBad = 0, workBad = 0, countBad = 0, kindsBad = 0, dupes = 0, ranges = 0, seedBad = 0;
  const meta = P.makeRng(2026);
  for (let i = 0; i < 5000; i++) {
    const seed = 1 + Math.floor(meta() * 999999);
    const count = 6 + Math.floor(meta() * 11);
    const kinds = P.KINDS.filter(() => meta() < 0.6);
    const sheet = P.makeSheet({ seed, count, kinds });
    if (sheet.problems.length !== count) countBad++;
    const want = kinds.length ? kinds : P.KINDS;
    const got = new Set(sheet.problems.map(p => p.kind));
    if (!want.every(k => got.has(k)) || [...got].some(k => !want.includes(k))) kindsBad++;
    const keys = sheet.problems.map(p => [p.shape.a, p.shape.b].map(x => Math.round(x * 1000)).sort((x, y) => x - y).join('-') + '-' + Math.round(p.shape.c * 1000));
    // the whole-number kinds share ten triangles (3-4-5 ×1..3, 5-12-13 ×1..3, 8-15-17 ×1..2, 7-24-25 ×1..2),
    // so a sheet repeats one only once that pool has run out; the tenths kinds never repeat
    const whole = sheet.problems.map((p, j) => p.kind.endsWith('triple') ? keys[j] : null).filter(Boolean);
    const tenth = sheet.problems.map((p, j) => p.kind.endsWith('tenth') ? keys[j] : null).filter(Boolean);
    if (new Set(tenth).size !== tenth.length || whole.length - new Set(whole).size > Math.max(0, whole.length - 10)) dupes++;
    for (const p of sheet.problems) {
      const s = p.sides;
      // recompute the answer from the numbers drawn on the page only
      let truth;
      if (p.unknown === 'c') truth = Math.sqrt(s.a * s.a + s.b * s.b);
      else if (p.unknown === 'a') truth = Math.sqrt(s.c * s.c - s.b * s.b);
      else truth = Math.sqrt(s.c * s.c - s.a * s.a);
      const shownCount = ['a', 'b', 'c'].filter(k => s[k] !== null).length;
      if (shownCount !== 2 || s[p.unknown] !== null) recompute++;
      const halfUp = Math.floor(truth * 10 + 0.5) / 10;
      if (p.kind.endsWith('triple')) {
        if (!p.exact || !isWhole(p.answer) || Math.abs(truth - p.answer) > 1e-9) wholeBad++;
        if (s.c !== null && s.c > 50) ranges++;
      } else {
        if (p.exact || isWhole(truth) || p.answer !== halfUp) tenthBad++;
        if (p.kind === 'hyp-tenth' && !(s.a >= 1 && s.a <= 12 && s.b >= 1 && s.b <= 12)) ranges++;
        if (p.kind === 'leg-tenth' && !(s.c >= 5 && s.c <= 15)) ranges++;
      }
      if (Math.abs(truth - p.answer) > 0.05 + 1e-9) recompute++;
      if (!p.work.endsWith(p.exact ? ' = ' + p.answer : '≈ ' + p.answer.toFixed(1))) workBad++;
      if (!P.UNITS.includes(p.unit)) ranges++;
    }
    if (i % 50 === 0 && JSON.stringify(P.makeSheet({ seed, count, kinds })) !== JSON.stringify(sheet)) seedBad++;
  }
  eq(countBad, 0, '5,000 sheets: each holds the count asked for');
  eq(kindsBad, 0, '5,000 sheets: each holds every kind asked for and no other');
  eq(dupes, 0, '5,000 sheets: no triangle twice on a sheet (legs swapped or another side asked is the same triangle) unless the ten whole-number triangles have run out');
  eq(recompute, 0, '5,000 sheets: two sides drawn, one "?", and every key answer recomputes from the drawn numbers');
  eq(wholeBad, 0, '5,000 sheets: the triple kinds are whole numbers and exact');
  eq(tenthBad, 0, '5,000 sheets: the tenth kinds are not whole, not exact, and rounded half-up to one decimal');
  eq(workBad, 0, '5,000 sheets: the work line ends in the answer');
  eq(ranges, 0, '5,000 sheets: sizes and units in their ranges (c ≤ 50, legs 1 to 12, hypotenuse 5 to 15)');
  eq(seedBad, 0, 'the same seed gives the same sheet');
  ok(JSON.stringify(P.makeSheet({ seed: 1 })) !== JSON.stringify(P.makeSheet({ seed: 2 })), 'a different seed gives a different sheet');
}
eq(P.normalizeOpts({ count: 99, kinds: ['nope'], seed: -4 }), { count: 16, kinds: P.KINDS.slice(), seed: 1 }, 'normalizeOpts clamps the count, falls back to every kind and a seed of 1');
eq(P.normalizeSettings({ locked: true, seed: 42, count: 8, kinds: ['leg-tenth'] }), { locked: true, seed: 42, count: 8, kinds: ['leg-tenth'] }, 'normalizeSettings keeps good settings');
eq([P.pages(6), P.pages(12), P.pages(13), P.pages(16)], [[[0, 6]], [[0, 12]], [[0, 7], [7, 13]], [[0, 8], [8, 16]]], 'pages(): up to 12 on one page, more split evenly over two');
eq(P.ask({ unknown: 'c', kind: 'hyp-tenth' }), 'Find the hypotenuse c. Round to the nearest tenth.', 'the prompt for a tenths hypotenuse');
eq(P.ask({ unknown: 'b', kind: 'leg-triple' }), 'Find the leg b.', 'the prompt for a whole leg');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
