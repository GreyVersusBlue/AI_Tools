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
vm.runInContext(fs.readFileSync(path.join(DIR, 'pt-contexts.js'), 'utf8'), ctx);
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
    const kinds = P.OLD_KINDS.filter(() => meta() < 0.6);
    const sheet = P.makeSheet({ seed, count, kinds });
    if (sheet.problems.length !== count) countBad++;
    const want = kinds.length ? kinds : P.DEFAULT_KINDS;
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
eq(P.normalizeOpts({ count: 99, kinds: ['nope'], seed: -4 }), { count: 16, kinds: P.OLD_KINDS.slice(), seed: 1 }, 'normalizeOpts clamps the count, falls back to the four original kinds (not the newer ones) and a seed of 1');
eq(P.normalizeSettings({ locked: true, seed: 42, count: 8, kinds: ['leg-tenth'] }), { locked: true, seed: 42, count: 8, kinds: ['leg-tenth'] }, 'normalizeSettings keeps good settings');
eq([P.pages(6), P.pages(12), P.pages(13), P.pages(16)], [[[0, 6]], [[0, 12]], [[0, 7], [7, 13]], [[0, 8], [8, 16]]], 'pages(): up to 12 on one page, more split evenly over two');
eq(P.ask({ unknown: 'c', kind: 'hyp-tenth' }), 'Find the hypotenuse c. Round to the nearest tenth.', 'the prompt for a tenths hypotenuse');
eq(P.ask({ unknown: 'b', kind: 'leg-triple' }), 'Find the leg b.', 'the prompt for a whole leg');


// =====================================================================================================
// WM16 (AI-468): the kinds added after the first four: converse, distance, special
// =====================================================================================================
import crypto from 'node:crypto';
console.log('098 PythTri: converse, distance, special triangles; the first four kinds unchanged');

// ---- the first four kinds make byte-identical sheets to what they made before the new kinds ----
{
  // The digest was taken from main's pt-core.js (v1025) before this change. The change was also checked against
  // main's file directly over 500 seeds × every size 6..16 × all 15 mixes of the four kinds (88,000 sheets, none
  // different); the suite keeps 120 seeds of it, as a hash, to stay quick.
  const h = crypto.createHash('sha256');
  let n = 0;
  for (let seed = 1; seed <= 120; seed++) for (let count = 6; count <= 16; count++) for (let m = 1; m < 16; m++) {
    const kinds = P.OLD_KINDS.filter((k, i) => m & (1 << i));
    h.update(JSON.stringify(P.makeSheet({ seed, count, kinds }))); n++;
  }
  for (let seed = 1; seed <= 120; seed++) { h.update(JSON.stringify(P.makeSheet({ seed }))); h.update(JSON.stringify(P.makeSheet({ seed, count: 12, kinds: [] }))); n += 2; }
  eq(n, 20040, 'the byte-identity check ran over 20,040 sheets');
  eq(h.digest('hex'), '95c7d9a7fe5ef19449e1ba8969641a0bbd7f53acb37dffaad60a38402ea26525', 'old kinds alone: 120 seeds at every size and kind mix, and the defaults, give the sheets main gave (sha-256 of all of them)');
  eq(P.KINDS.slice(0, 4), P.OLD_KINDS, 'the new kinds are appended after the four old ones');
  eq(P.KINDS.slice(4), ['converse', 'distance', 'context', 'special'], 'then converse, distance, context, special');
  eq(P.normalizeSettings({ locked: true, seed: 9, count: 8, kinds: ['converse', 'leg-tenth'] }).kinds, ['leg-tenth', 'converse'], 'saved kinds keep the order of KINDS, old first');
  eq(P.normalizeSettings({}).kinds, P.OLD_KINDS, 'settings with no kinds still mean the four old kinds');
  eq(P.rules(P.OLD_KINDS), 'Use a² + b² = c². The legs are a and b; c is the hypotenuse, across from the right angle. The pictures are drawn to scale.', 'the rule line of an old-kinds sheet is unchanged');
  eq([P.isTall(P.OLD_KINDS), P.isTall(['hyp-tenth', 'special'])], [false, true], 'only a sheet with a new kind uses the taller cards');
  eq([P.pages(12), P.pages(7, 9), P.pages(12, 9), P.pages(16, 9)], [[[0, 12]], [[0, 7]], [[0, 6], [6, 12]], [[0, 8], [8, 16]]], 'pages(): old sheets unchanged; the tall layout holds nine');
}

// ---- converse ----
{
  const ROT = (t) => t.slice().sort((x, y) => x - y);
  const family = (sides) => { const t = ROT(sides); let g = t[0]; for (const x of t) { let a = g, b = x; while (b) { [a, b] = [b, a % b]; } g = a; } return t.map(x => x / g).join('-'); };
  let wrongAnswer = 0, notTriangle = 0, badWork = 0, shapeBad = 0, units = 0, dupes = 0, countBad = 0;
  const meta = P.makeRng(468);
  const yesAt = [], total = [], fam = {}, mixed = { n: 0, notAscending: 0 };
  let yesN = 0, noN = 0, cPlus1 = 0, sheetsAllYes = 0, sheetsAllNo = 0;
  for (let i = 0; i < 2000; i++) {
    const seed = 1 + Math.floor(meta() * 999999);
    const count = 6 + Math.floor(meta() * 11);
    const sheet = P.makeSheet({ seed, count, kinds: ['converse'] });
    if (sheet.problems.length !== count) countBad++;
    const keys = sheet.problems.map(p => p.key);
    if (new Set(keys).size !== keys.length) dupes++;
    let y = 0;
    sheet.problems.forEach((p, pos) => {
      const t = ROT(p.sides);
      const truth = t[0] * t[0] + t[1] * t[1] === t[2] * t[2];
      if (p.right !== truth || p.answer !== (truth ? 'Yes' : 'No') || p.keyAnswer !== p.answer) wrongAnswer++;
      if (!(t[0] > 0 && t[0] + t[1] > t[2])) notTriangle++;
      if (p.sides.length !== 3 || p.sides.some(x => !Number.isInteger(x) || x < 1)) shapeBad++;
      if (!P.UNITS.includes(p.unit)) units++;
      // the work shows the squares of the two shorter sides and of the longest, and the verdict
      const want = `${t[0]}² + ${t[1]}² = ${t[0] * t[0]} + ${t[1] * t[1]} = ${t[0] * t[0] + t[1] * t[1]}`;
      if (!p.work.startsWith(want) || !p.work.includes(`${t[2]}² = ${t[2] * t[2]}`) || p.work.endsWith(truth ? 'so it is a right triangle' : 'so it is not a right triangle') === false) badWork++;
      yesAt[pos] = (yesAt[pos] || 0) + (truth ? 1 : 0); total[pos] = (total[pos] || 0) + 1;
      if (truth) { yesN++; y++; fam[family(p.sides)] = (fam[family(p.sides)] || 0) + 1; } else noN++;
      mixed.n++; if (p.sides.join() !== ROT(p.sides).join()) mixed.notAscending++;
    });
    if (y === count) sheetsAllYes++; if (y === 0) sheetsAllNo++;
  }
  eq(countBad, 0, 'converse: 2,000 sheets hold the count asked for');
  eq(wrongAnswer, 0, 'converse: the answer is right for every problem of 2,000 sheets (recomputed from the sides printed)');
  eq(notTriangle, 0, 'converse: every set of sides makes a real triangle (near-misses too)');
  eq(shapeBad, 0, 'converse: three whole-number sides each');
  eq(badWork, 0, 'converse: the key shows the two smaller squares added, the longest squared and the verdict');
  eq(units, 0, 'converse: units from the list');
  eq(dupes, 0, 'converse: no set of sides twice on a sheet');
  const frac = yesN / (yesN + noN);
  ok(frac > 0.48 && frac < 0.52, `converse: yes is about half of all problems (${(frac * 100).toFixed(1)}%)`);
  const worst = yesAt.map((v, k) => Math.abs(v / total[k] - 0.5)).reduce((a, b) => Math.max(a, b), 0);
  ok(worst < 0.07, `converse: yes is about even at every position on the sheet (worst position off by ${(worst * 100).toFixed(1)} points)`);
  ok(sheetsAllYes + sheetsAllNo < 20, `converse: a sheet is hardly ever all yes or all no (${sheetsAllYes + sheetsAllNo} of 2,000)`);
  const famCount = Object.keys(fam).length, famMax = Math.max(...Object.values(fam)) / yesN;
  ok(famCount >= 9, `converse: the yes triples come from ${famCount} triple families`);
  ok(famMax < 0.2, `converse: no triple family is more than a fifth of the yes problems (largest ${(famMax * 100).toFixed(1)}%)`);
  ok(fam['3-4-5'] < yesN * 0.2, 'converse: 3-4-5 is not the usual yes');
  ok(mixed.notAscending / mixed.n > 0.3 && mixed.notAscending / mixed.n < 0.7, `converse: the sides are printed out of order in about half of the problems (${(100 * mixed.notAscending / mixed.n).toFixed(0)}%)`);
  // the near-misses: which side was changed, by how much, and not always c + 1
  const rng = P.makeRng(99);
  const sizes = new Set(), sideChanged = [0, 0, 0], amounts = new Map();
  let bad = 0;
  for (let i = 0; i < 4000; i++) {
    const p = P.makeProblem('converse', rng, { yes: false });
    const t = ROT(p.sides), best = P.isRight3(p.sides);
    if (best) bad++;
    // the nearest triple of the same family: find the triple (any family, any scale) that differs in one place
    let found = null;
    for (let a = 1; a <= 70 && !found; a++) for (let b = a; b <= 70 && !found; b++) {
      const c = Math.round(Math.sqrt(a * a + b * b));
      if (c * c !== a * a + b * b || c > 70) continue;
      const tri = [a, b, c];
      // the changed side may not stay the longest: compare as multisets with one side replaced
      for (let drop = 0; drop < 3; drop++) {
        const rest = tri.filter((_, j) => j !== drop), mine = t.slice();
        for (let m = 0; m < 3; m++) {
          const left = mine.filter((_, j) => j !== m);
          if (left[0] === rest[0] && left[1] === rest[1] && mine[m] !== tri[drop] && Math.abs(mine[m] - tri[drop]) <= 4) found = { drop, amount: mine[m] - tri[drop], tri };
        }
      }
    }
    if (!found) { bad++; continue; }
    // "c" is the hypotenuse of the triple it came from
    sideChanged[found.drop]++;
    amounts.set(found.amount, (amounts.get(found.amount) || 0) + 1);
    if (found.drop === 2 && found.amount === 1) cPlus1++;
    sizes.add(found.tri.join('-'));
  }
  eq(bad, 0, 'converse: every no-problem is a right triple with exactly one side moved by 1 to 4');
  ok(sideChanged.every(n => n > 4000 * 0.2), `converse: a, b and c are each the side changed in over a fifth of near-misses (${sideChanged.join(', ')})`);
  ok([...amounts.keys()].length >= 6, `converse: the amount changed takes at least six values (${[...amounts.keys()].sort().join(' ')})`);
  ok(cPlus1 < 4000 * 0.12, `converse: "c + 1" is not the usual near-miss (${cPlus1} of 4,000)`);
}

// ---- distance ----
{
  const parseExact = (txt) => {            // "3√17" -> {k:3, r:17}; "√65" -> {k:1, r:65}; "13" -> {k:13, r:1}
    const m = /^(\d+)?(?:√(\d+))?$/.exec(txt);
    if (!m) return null;
    return m[2] ? { k: m[1] ? +m[1] : 1, r: +m[2], hadK: !!m[1] } : { k: +m[1], r: 1 };
  };
  const squareFree = (n) => { for (let f = 2; f * f <= n; f++) if (n % (f * f) === 0) return false; return true; };
  let bad = 0, badText = 0, badWork = 0, range = 0, flat = 0, whole = 0, irr = 0, dupes = 0;
  const meta = P.makeRng(4680);
  for (let i = 0; i < 2000; i++) {
    const seed = 1 + Math.floor(meta() * 999999);
    const sheet = P.makeSheet({ seed, count: 6 + Math.floor(meta() * 11), kinds: ['distance'] });
    if (new Set(sheet.problems.map(p => p.key)).size !== sheet.problems.length) dupes++;
    for (const p of sheet.problems) {
      const [x1, y1] = p.P, [x2, y2] = p.Q;
      if ([x1, y1, x2, y2].some(v => !Number.isInteger(v) || v < -8 || v > 8)) range++;
      if (x1 === x2 || y1 === y2) flat++;
      const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1), d = Math.sqrt(dx * dx + dy * dy);
      if (p.dx !== dx || p.dy !== dy || Math.abs(p.answer - d) > 0.05 + 1e-9 || p.answer !== Math.floor(d * 10 + 0.5 + 1e-9) / 10) bad++;
      // key text: "PQ = 3√17 ≈ 12.4 units" or "PQ = 13 units"
      const m = /^PQ = (.+?)(?: ≈ (\d+\.\d))? units$/.exec(p.keyAnswer);
      if (!m) { badText++; continue; }
      const ex = parseExact(m[1]);
      if (!ex) { badText++; continue; }
      if (ex.r === 1) { whole++; if (ex.k !== d || m[2] !== undefined || !p.exact) badText++; }
      else {
        irr++;
        if (!squareFree(ex.r) || ex.r === 1 || (ex.hadK && ex.k === 1) || Math.abs(ex.k * ex.k * ex.r - (dx * dx + dy * dy)) > 1e-9) badText++;
        if (m[2] !== d.toFixed(1) && Math.abs(+m[2] - d) > 0.05 + 1e-9) badText++;
        if (p.exact) badText++;
      }
      if (!p.work.includes(`run ${dx}, rise ${dy}`) || !p.work.includes(`${dx}² + ${dy}² = ${dx * dx + dy * dy}`)) badWork++;
      if (p.unit !== 'units') badText++;
    }
  }
  eq([bad, badText, badWork, range, flat, dupes], [0, 0, 0, 0, 0, 0], 'distance: 2,000 sheets: points in −8..8, a run and a rise, d = √(dx² + dy²), the tenth rounded half-up, exact form simplified (no √1, no 1√, a square-free radicand), the work line shows both squares');
  ok(whole > 100 && irr > whole, `distance: both whole and radical answers turn up (${whole} whole, ${irr} radical)`);

  // the drawing, for every possible pair of points
  let pairs = 0, fallback = 0, edge = 0, outside = 0, tickHit = 0, overlapBad = 0, segBad = 0, dotBad = 0, digitsInLabel = 0, noLabel = 0, tickRead = 0;
  const ov = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  for (let x1 = -8; x1 <= 8; x1++) for (let y1 = -8; y1 <= 8; y1++) for (let x2 = -8; x2 <= 8; x2++) for (let y2 = -8; y2 <= 8; y2++) {
    if (x1 === x2 || y1 === y2) continue;
    pairs++;
    const L = P.distanceLayout({ P: [x1, y1], Q: [x2, y2] }, 220, 140);
    if (L.fallback) fallback++;
    const f = L.frame;
    const labels = L.texts.filter(t => t.role === 'point'), ticks = L.texts.filter(t => t.role === 'tick');
    if (labels.length !== 2 || labels.map(t => t.s).join() !== 'P,Q') noLabel++;
    if (labels.some(t => /\d/.test(t.s))) digitsInLabel++;
    // a point is at least a whole unit inside the frame
    for (const [x, y] of L.points) if (x - f[0] < L.k - 0.01 || f[2] - x < L.k - 0.01 || y - f[1] < L.k - 0.01 || f[3] - y < L.k - 0.01) edge++;
    for (const t of labels) {
      if (!(t.box[0] >= f[0] && t.box[2] <= f[2] && t.box[1] >= f[1] && t.box[3] <= f[3])) outside++;
      if (segHit(t.box, L.seg)) segBad++;
      for (const [x, y, r] of L.points) if (nearBox(t.box, x, y, r)) dotBad++;
    }
    if (ov(labels[0].box, labels[1].box)) overlapBad++;
    // tick numbers sit outside the frame, are inside the picture, and never touch a point label or one another
    for (const t of ticks) {
      if (ov(t.box, f)) tickHit++;
      if (t.box[0] < 0 || t.box[1] < 0 || t.box[2] > 220 || t.box[3] > 140) outside++;
      for (const l of labels) if (ov(t.box, l.box)) tickHit++;
    }
    for (let a = 0; a < ticks.length; a++) for (let b = a + 1; b < ticks.length; b++) if (ov(ticks[a].box, ticks[b].box)) tickHit++;
    // enough numbers to read the scale: at least two on each axis
    if (ticks.filter(t => t.box[1] >= f[3]).length < 2 || ticks.filter(t => t.box[2] <= f[0]).length < 2) tickRead++;
  }
  eq(pairs, 16 * 16 * 17 * 17, 'distance drawing: every pair of points with a run and a rise was drawn');
  eq([fallback, noLabel, digitsInLabel, edge, outside, tickHit, overlapBad, segBad, dotBad, tickRead], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], `distance drawing: all ${pairs} pairs of points: two labelled points (P and Q, no numbers), never on the grid's edge, labels inside the frame, on no point, the segment, each other or a tick number, the scale readable`);
}
function segHit(box, seg) {
  const [x1, y1, x2, y2] = seg, n = 400;
  for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; if (x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]) return true; }
  return false;
}
function nearBox(box, cx, cy, r) { const nx = Math.max(box[0], Math.min(cx, box[2])), ny = Math.max(box[1], Math.min(cy, box[3])); return Math.hypot(nx - cx, ny - cy) < r; }

// ---- special right triangles ----
{
  // 20 fixed cases: variant, given number -> the exact forms of the three sides (roles) as printed
  const E = (v, n) => { const r = P.specialRoles(v, n); return Object.fromEntries(Object.entries(r.roles).map(([k, q]) => [k, P.quadExact(q)])); };
  eq(E('45-leg', 7), { leg: '7', leg2: '7', hyp: '7√2' }, '45-45-90, leg 7: other leg 7, hypotenuse 7√2');
  eq(E('45-leg', 12), { leg: '12', leg2: '12', hyp: '12√2' }, '45-45-90, leg 12: hypotenuse 12√2');
  eq(E('45-hyp', 7), { leg: '7√2/2', leg2: '7√2/2', hyp: '7' }, '45-45-90, hypotenuse 7: legs 7√2/2 (rationalised)');
  eq(E('45-hyp', 10), { leg: '5√2', leg2: '5√2', hyp: '10' }, '45-45-90, hypotenuse 10: legs 5√2');
  eq(E('45-hyp', 3), { leg: '3√2/2', leg2: '3√2/2', hyp: '3' }, '45-45-90, hypotenuse 3: legs 3√2/2');
  eq(E('45-hyp', 2), { leg: '√2', leg2: '√2', hyp: '2' }, '45-45-90, hypotenuse 2: legs √2 (no 1√2)');
  eq(E('45-hyp-rad', 8), { leg: '8', leg2: '8', hyp: '8√2' }, '45-45-90, hypotenuse 8√2: legs 8');
  eq(E('45-hyp-rad', 5), { leg: '5', leg2: '5', hyp: '5√2' }, '45-45-90, hypotenuse 5√2: legs 5');
  eq(E('30-short', 5), { short: '5', long: '5√3', hyp: '10' }, '30-60-90, short leg 5: long leg 5√3, hypotenuse 10');
  eq(E('30-short', 9), { short: '9', long: '9√3', hyp: '18' }, '30-60-90, short leg 9: 9√3 and 18');
  eq(E('30-long-rad', 4), { short: '4', long: '4√3', hyp: '8' }, '30-60-90, long leg 4√3: short leg 4, hypotenuse 8');
  eq(E('30-long-rad', 7), { short: '7', long: '7√3', hyp: '14' }, '30-60-90, long leg 7√3: short 7, hypotenuse 14');
  eq(E('30-long', 10), { short: '10√3/3', long: '10', hyp: '20√3/3' }, '30-60-90, long leg 10: short leg 10√3/3, hypotenuse 20√3/3 (rationalised)');
  eq(E('30-long', 6), { short: '2√3', long: '6', hyp: '4√3' }, '30-60-90, long leg 6: short leg 2√3, hypotenuse 4√3 (reduced)');
  eq(E('30-long', 3), { short: '√3', long: '3', hyp: '2√3' }, '30-60-90, long leg 3: short √3, hypotenuse 2√3');
  eq(E('30-long', 7), { short: '7√3/3', long: '7', hyp: '14√3/3' }, '30-60-90, long leg 7: 7√3/3 and 14√3/3');
  eq(E('30-long', 2), { short: '2√3/3', long: '2', hyp: '4√3/3' }, '30-60-90, long leg 2: 2√3/3 and 4√3/3');
  eq(E('30-hyp', 6), { short: '6', long: '6√3', hyp: '12' }, '30-60-90 (hypotenuse 12): short leg 6, long leg 6√3');
  eq(E('30-hyp', 11), { short: '11', long: '11√3', hyp: '22' }, '30-60-90 (hypotenuse 22): short leg 11, long leg 11√3');
  eq(P.quadText(P.quad(7, 2, 2)), '7√2/2 ≈ 4.9', 'quadText: exact form first, then ≈ the tenth');
  eq(P.quadText(P.quad(10, 3, 3)), '10√3/3 ≈ 5.8', 'quadText: 10√3/3 ≈ 5.8');
  eq(P.quadText(P.quad(5, 1, 3)), '5√3 ≈ 8.7', 'quadText: 5√3 ≈ 8.7');
  eq(P.quadText(P.quad(12, 1, 1)), '12', 'quadText: a whole number stands alone');

  // 6,000 generated problems: every number recomputed from the shape, the angles and the text
  const val = (txt) => { const m = /^(\d+)?(?:√(\d+))?(?:\/(\d+))?$/.exec(txt); if (!m || (!m[1] && !m[2])) return NaN; return (m[1] ? +m[1] : 1) * (m[2] ? Math.sqrt(+m[2]) : 1) / (m[3] ? +m[3] : 1); };
  let n = 0, shapeBad = 0, textBad = 0, angleBad = 0, askBad = 0, formBad = 0, layoutBad = 0, workBad = 0, unitBad = 0;
  const seen = new Set(), variants = {}, givenPos = {}, orient = {};
  for (let seed = 1; seed <= 6000; seed++) {
    const p = P.makeProblem('special', P.makeRng(seed));
    n++;
    variants[p.variant] = (variants[p.variant] || 0) + 1; givenPos[p.given] = (givenPos[p.given] || 0) + 1;
    const { a, b, c } = p.shape;
    // a right triangle: a² + b² = c², and the angle opposite a is the one printed at A (and b at B)
    if (Math.abs(a * a + b * b - c * c) > 1e-9) shapeBad++;
    if (Math.abs(Math.asin(a / c) * 180 / Math.PI - p.angle.a) > 1e-6 || Math.abs(Math.asin(b / c) * 180 / Math.PI - p.angle.b) > 1e-6 || p.angle.c !== 90) angleBad++;
    if (p.family === 45 ? !(Math.abs(a - b) < 1e-9 && p.angle.a === 45 && p.angle.b === 45) : !(p.angle.a + p.angle.b === 90 && [30, 60].includes(p.angle.a))) angleBad++;
    // the printed values agree with the shape: ratio of each shown side to the given side
    const givenTxt = p.texts[p.given].replace(' ' + p.unit, ''), gv = val(givenTxt);
    if (!(gv > 0) || Math.abs(gv - p.shape[p.given]) > 1e-9) textBad++;
    const unknowns = ['a', 'b', 'c'].filter(k => k !== p.given);
    if (p.answers.length !== 2 || p.answers.map(x => x.label).join() !== 'x,y') textBad++;
    for (const an of p.answers) {
      const w = val(an.exact);
      if (!(Math.abs(w - p.shape[an.pos]) < 1e-9) || Math.abs(an.value - w) > 1e-9) textBad++;
      if (p.texts[an.pos] !== an.label || !unknowns.includes(an.pos)) textBad++;
      // exact form: no √1, no 1√, no radical in a denominator, a square-free radicand, a reduced fraction
      if (/√1(?!\d)|(^|[^\d])1√|\/√/.test(an.exact)) formBad++;
      const mm = /^(\d+)?(?:√(\d+))?(?:\/(\d+))?$/.exec(an.exact);
      if (!mm) formBad++;
      else {
        const r = mm[2] ? +mm[2] : 1, k = mm[1] ? +mm[1] : 1, d = mm[3] ? +mm[3] : 1;
        for (let f = 2; f * f <= r; f++) if (r % (f * f) === 0) formBad++;
        const g = (x, y) => y ? g(y, x % y) : x;
        if (g(k, d) !== 1) formBad++;
      }
      // the tenth in the text is the exact value rounded half-up, shown with ≈ only when it is a rounding
      const t = an.text, irrational = /√/.test(an.exact);
      if (irrational ? t !== `${an.exact} ≈ ${(Math.floor(w * 10 + 0.5 + 1e-9) / 10).toFixed(1)}` : !(t === an.exact || t === `${an.exact} = ${w}`)) textBad++;
    }
    // the sides sit in the ratios of the family
    const rs = [a, b, c].sort((x, y) => x - y);
    const want = p.family === 45 ? [1, 1, Math.SQRT2] : [1, Math.sqrt(3), 2];
    if (!rs.every((x, i) => Math.abs(x / rs[0] - want[i]) < 1e-9)) shapeBad++;
    // the question names the given side and the angle opposite it
    const oppo = p.angle[p.given];
    if (!p.ask.includes(`${oppo}° angle`) || !p.ask.includes(givenTxt + ' ' + p.unit) || !p.ask.includes(p.family === 45 ? '45°-45°-90°' : '30°-60°-90°')) askBad++;
    if (p.keyAnswer !== p.answers.map(x => `${x.label} = ${x.text} ${p.unit}`).join('; ')) workBad++;
    if (!p.work || /undefined|NaN/.test(p.work + p.ask + p.keyAnswer)) workBad++;
    if (!P.UNITS.includes(p.unit)) unitBad++;
    const key = JSON.stringify([p.variant, p.n, p.given, p.texts, p.angle]);
    if (!seen.has(key)) {
      seen.add(key);
      const L = P.specialLayout(p, 220, 140);
      if (!L.ok) layoutBad++;
      // the figure is true to shape: its three vertices make the same triangle
      const pts = L.shapes[0].pts, dd = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);
      const e = [dd(pts[1], pts[2]), dd(pts[2], pts[0]), dd(pts[0], pts[1])];   // a (bottom), b (left), c (slope)
      if (Math.abs(e[0] / e[2] - a / c) > 0.01 || Math.abs(e[1] / e[2] - b / c) > 0.01) layoutBad++;
      for (const t of L.texts) if (t.fs < 12) layoutBad++;
    }
    orient[p.angle.a + ':' + p.angle.b] = 1;
  }
  eq([shapeBad, textBad, angleBad, askBad, formBad, workBad, unitBad], [0, 0, 0, 0, 0, 0, 0], `special: ${n} problems: true shape, true angles, exact forms in lowest terms with the radical out of the denominator, the tenth rounded half-up, the question names the given side and its opposite angle`);
  eq(layoutBad, 0, `special: ${seen.size} different drawings fit: no label on a side or on another label, inside the picture, drawn true to shape, text 12 or larger`);
  ok(Object.keys(variants).length === 7 && Object.values(variants).every(v => v > 6000 / 7 * 0.8), 'special: all seven variants turn up about equally often');
  ok(Object.keys(givenPos).length === 3 && Object.keys(orient).length === 3, 'special: the given side is a, b or c, and both orientations of the 30-60-90 occur');
}


// ---- word contexts ----
{
  const C = ctx.PythContexts.list;
  ok(C.length >= 12, `contexts: ${C.length} templates (12 or more)`);
  eq(new Set(C.map(t => t.id)).size, C.length, 'contexts: every template has its own id');
  const UNITS_OK = ['ft', 'm', 'in', 'yd', 'mi', 'cm', 'km'];
  let textBad = 0, shapeBad = 0;
  const allText = [];
  for (const t of C) {
    const roles = t.equal ? ['a', 'c'] : ['a', 'b', 'c'];
    if (!UNITS_OK.includes(t.unit)) shapeBad++;
    for (const r of roles) {
      if (!t.facts[r] || !t.ask[r] || !t.names[r] || !t.range[r] || t.range[r][0] < 1 || t.range[r][0] > t.range[r][1]) shapeBad++;
      if (!t.facts[r].includes('{' + r + '}') || !t.facts[r].includes(' ' + t.unit)) textBad++;
      allText.push(t.facts[r], t.ask[r]);
    }
    allText.push(t.setup);
    if (!t.unknowns.length || t.unknowns.some(u => !roles.includes(u))) shapeBad++;
    if (!/^[A-Z]/.test(t.setup) || !/[.?]$/.test(t.setup)) textBad++;
    for (const r of roles) if (/\d/.test(t.facts[r].replace(/\{[abc]\}/g, '')) || /\d/.test(t.ask[r])) textBad++;
    for (const q of t.ratio) if (!(q.lo > 0 && q.lo < q.hi)) shapeBad++;
  }
  eq([shapeBad, textBad], [0, 0], 'contexts: every template has its units, facts, questions, names and ranges for every side it uses, no stray digits');
  // no person's name and no brand: every capital that does not start a sentence is TV, and a short list of names is refused
  const words = [];
  for (const sentence of allText) sentence.replace(/\{[abc]\}/g, '').split(/(?<=[.?]) /).forEach(x => x.split(/\s+/).slice(1).forEach(w => words.push(w.replace(/[.,?]/g, ''))));
  const caps = [...new Set(words.filter(w => /^[A-Z]/.test(w)))];
  eq(caps, ['TV'], 'contexts: the only capitalised word inside a sentence is TV (no names of people, places or brands)');
  ok(!/\b(Ford|Sony|Samsung|Apple|Nike|Toyota|Disney|Babe|Ruth|Sam|Maria|John|Jose|Amy|Louisville|Walmart)\b/i.test(allText.join(' ')), 'contexts: none of a list of names and brands');

  // problems: every side recomputed from the numbers printed, in range, at a sensible slope
  const meta = P.makeRng(4681);
  let wrong = 0, range = 0, ratio = 0, unitBad = 0, textBad2 = 0, keyBad = 0, noLoad = 0;
  const unknownsSeen = {}, tplSeen = {}, wholeN = { whole: 0, round: 0 };
  for (let i = 0; i < 6000; i++) {
    const p = P.makeProblem('context', P.makeRng(1 + Math.floor(meta() * 999999)));
    const t = C.find(x => x.id === p.tpl);
    if (!t) { noLoad++; continue; }
    unknownsSeen[t.id + p.unknown] = 1; tplSeen[t.id] = (tplSeen[t.id] || 0) + 1;
    const g = p.given, roles = t.equal ? ['a', 'c'] : ['a', 'b', 'c'];
    // the sides, from the given numbers alone
    const v = { ...g };
    if (t.equal) { v.b = v.a; }
    if (p.unknown === 'c') v.c = Math.hypot(v.a, v.b);
    else if (t.equal) { v.a = v.b = v.c / Math.SQRT2; }
    else if (p.unknown === 'a') v.a = Math.sqrt(v.c ** 2 - v.b ** 2);
    else v.b = Math.sqrt(v.c ** 2 - v.a ** 2);
    if (Math.abs(v.a * v.a + v.b * v.b - v.c * v.c) > 1e-6 || !(v.c > v.a - 1e-9) || !(v.c > v.b - 1e-9)) wrong++;
    const truth = v[p.unknown], tenth = Math.floor(truth * 10 + 0.5 + 1e-9) / 10;
    if (Math.abs(p.answer - tenth) > 1e-9 || (p.exact !== (Math.abs(truth - Math.round(truth)) < 1e-9))) wrong++;
    if (p.exact) wholeN.whole++; else wholeN.round++;
    for (const r of roles) if (v[r] < t.range[r][0] - 1e-9 || v[r] > t.range[r][1] + 1e-9) range++;
    for (const q of t.ratio) { const x = v[q.n] / v[q.d]; if (x < q.lo - 1e-9 || x > q.hi + 1e-9) ratio++; }
    if (p.unit !== t.unit) unitBad++;
    // the question prints each given number with its unit, names the asked side, and carries no leftover marks
    for (const r of roles) if (r !== p.unknown && !p.ask.includes(`${g[r]} ${t.unit}`)) textBad2++;
    if (!p.ask.includes(t.ask[p.unknown]) || /[{}]|undefined|NaN/.test(p.ask + p.work + p.keyAnswer)) textBad2++;
    if (Object.values(g).some(x => !Number.isInteger(x) || x < 1)) textBad2++;
    const want = t.names[p.unknown] + ' ' + (p.exact ? '=' : '≈') + ' ' + (p.exact ? String(Math.round(truth)) : tenth.toFixed(1)) + ' ' + t.unit;
    if (p.keyAnswer !== want) { keyBad++; if (keyBad < 3) console.log('   key', p.keyAnswer, '|', want, truth); }
  }
  eq([noLoad, wrong, range, ratio, unitBad, textBad2, keyBad], [0, 0, 0, 0, 0, 0, 0], 'contexts: 6,000 problems: every side recomputes from the printed numbers, stays in its sensible range and at a sensible slope, the units and question are the template\'s, the key says = for a whole answer and ≈ with the tenth otherwise');
  const wantPairs = C.reduce((n, t) => n + t.unknowns.length, 0);
  eq(Object.keys(unknownsSeen).length, wantPairs, `contexts: every side a template may ask for (${wantPairs} of them) turns up`);
  ok(Object.keys(tplSeen).length === C.length && Math.min(...Object.values(tplSeen)) > 6000 / C.length * 0.6, 'contexts: every template turns up about equally often');
  ok(wholeN.whole > 300 && wholeN.round > wholeN.whole, `contexts: whole-number and rounded answers both turn up (${wholeN.whole} whole, ${wholeN.round} rounded)`);
  // three sets of numbers for every template and every side it asks for, checked by hand in the report
  let sheetsBad = 0, sameTpl = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const sh = P.makeSheet({ seed, count: 12, kinds: ['context'] });
    const ids = sh.problems.map(p => p.tpl);
    if (new Set(ids).size !== ids.length) sameTpl++;
    if (sh.problems.length !== 12) sheetsBad++;
  }
  eq([sheetsBad, sameTpl], [0, 0], 'contexts: a sheet of 12 never repeats a template');
}


// ---- the grid view's layout ----
{
  const ov = (a, b, pad = 0) => a[0] < b[2] + pad && b[0] < a[2] + pad && a[1] < b[3] + pad && b[1] < a[3] + pad;
  const segBox = (box, x1, y1, x2, y2, pad) => { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2) + 2; for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; if (x >= box[0] - pad && x <= box[2] + pad && y >= box[1] - pad && y <= box[3] + pad) return true; } return false; };
  const dBoxSeg = (box, x1, y1, x2, y2) => { let best = Infinity; const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) + 2; for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; const dx = Math.max(box[0] - x, 0, x - box[2]), dy = Math.max(box[1] - y, 0, y - box[3]); best = Math.min(best, Math.hypot(dx, dy)); } return best; };
  const bad = { inside: 0, overlap: 0, onLine: 0, near: 0, tick: 0, size: 0, handle: 0, nearest: 0, count: 0 };
  let layouts = 0;
  for (const [W, H] of [[840, 533], [580, 568], [1160, 666], [1480, 799]]) {
    for (let a = 1; a <= 24; a++) for (let b = 1; b <= 24; b++) {
      const L = P.gridLayout(a, b, W, H);
      layouts++;
      const [rx0, ry0, rx1, ry1] = L.rect, s = L.s;
      const edges = [[L.A, L.B], [L.B, L.C], [L.C, L.A]];
      const [la, lb, lc] = L.labels;
      if (L.labels.length !== 3 || [la, lb, lc].map(t => t.s).join('|') !== `a = ${a}|b = ${b}|c ${P.hypotenuse(a, b).exact ? '=' : '≈'} ${P.num(P.hypotenuse(a, b).root)}`) bad.count++;
      for (const t of [...L.labels, ...L.ticks]) {
        if (t.fs < 24) bad.size++;
        if (t.box[0] < 0 || t.box[1] < 0 || t.box[2] > W || t.box[3] > H) bad.inside++;
      }
      for (const t of L.labels) {
        if (t.box[0] < rx0 || t.box[1] < ry0 || t.box[2] > rx1 || t.box[3] > ry1) bad.inside++;
        // never on the triangle's sides, the axes, the unit ticks or a tick number
        for (const [p, q] of edges) if (segBox(t.box, p[0], p[1], q[0], q[1], 2)) bad.onLine++;
        if (segBox(t.box, rx0, L.C[1], rx1, L.C[1], 2) || segBox(t.box, L.C[0], ry0, L.C[0], ry1, 2)) bad.onLine++;
        for (const k of L.legTicks) if (segBox(t.box, k[0], k[1], k[2], k[3], 1)) bad.onLine++;
        for (const k of L.ticks) if (ov(t.box, k.box, 2)) bad.tick++;
        for (const [hx, hy] of [L.B, L.A, L.C]) { const dx = Math.max(t.box[0] - hx, 0, hx - t.box[2]), dy = Math.max(t.box[1] - hy, 0, hy - t.box[3]); if (Math.hypot(dx, dy) < P.GV.handle) bad.handle++; }
      }
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (ov(L.labels[i].box, L.labels[j].box, 4)) bad.overlap++;
      for (let i = 0; i < L.ticks.length; i++) for (let j = i + 1; j < L.ticks.length; j++) if (ov(L.ticks[i].box, L.ticks[j].box, 2)) bad.tick++;
      // tick numbers sit outside the frame
      for (const k of L.ticks) if (ov(k.box, [rx0 + 1, ry0 + 1, rx1 - 1, ry1 - 1])) bad.tick++;
      // beside what each names: within 1.5 units of its own side, and that side the nearest of the three
      const own = { a: [L.C, L.B], b: [L.C, L.A], c: [L.A, L.B] };
      for (const t of L.labels) {
        const d = {}; for (const k of ['a', 'b', 'c']) d[k] = dBoxSeg(t.box, own[k][0][0], own[k][0][1], own[k][1][0], own[k][1][1]);
        if (d[t.id] > 1.5 * s) bad.near++;
        if (['a', 'b', 'c'].some(k => k !== t.id && d[k] < d[t.id] - 1e-6)) bad.nearest++;
      }
      // the triangle and its handles lie inside the frame
      for (const q of [L.A, L.B, L.C]) if (q[0] - 14 < rx0 || q[0] + 14 > rx1 || q[1] - 14 < ry0 || q[1] + 14 > ry1) bad.inside++;
    }
  }
  eq(bad, { inside: 0, overlap: 0, onLine: 0, near: 0, tick: 0, size: 0, handle: 0, nearest: 0, count: 0 }, `grid view: all ${layouts} layouts (every whole triangle a, b = 1..24 on four stage sizes: 1280x720, 1024x768, 1600x900 and 1920x1080): every label 24 px or more, inside the frame, on no side, axis, unit tick, tick number, handle or other label, within 1.5 units of its own side and nearest to that side`);
  const L1 = P.gridLayout(3, 4, 840, 533);
  eq([L1.labels.map(t => t.s), L1.legTicks.length], [['a = 3', 'b = 4', 'c = 5'], 2 + 3], 'grid view: 3-4-5 reads a = 3, b = 4, c = 5 with a tick at each whole unit of each leg');
  eq(P.gridLayout(5, 6, 840, 533).labels[2].s, 'c ≈ 7.8', 'grid view: a rounded hypotenuse says ≈');
  const F = P.gridLayout(3, 4, 840, 533), D = P.gridLayout(9, 12, 840, 533, { s: F.s, ox: F.ox, oy: F.oy });
  eq([D.s, D.ox, D.oy], [F.s, F.ox, F.oy], 'grid view: a frozen scale and origin hold while a corner is dragged');
}

// ---- sheets with the new kinds ----
{
  const kindSets = [['converse'], ['distance'], ['special'], ['converse', 'distance', 'special'], ['hyp-triple', 'leg-tenth', 'converse', 'special'], P.KINDS];
  let countBad = 0, kindsBad = 0, dupes = 0, seedBad = 0, oldBad = 0, lines = 0;
  const meta = P.makeRng(31337);
  for (let i = 0; i < 1500; i++) {
    const seed = 1 + Math.floor(meta() * 999999), count = 6 + Math.floor(meta() * 11), kinds = kindSets[i % kindSets.length];
    const sheet = P.makeSheet({ seed, count, kinds });
    if (sheet.problems.length !== count) countBad++;
    const got = new Set(sheet.problems.map(p => p.kind));
    if ((count >= kinds.length && !kinds.every(k => got.has(k))) || [...got].some(k => !kinds.includes(k))) kindsBad++;
    const sigs = sheet.problems.map(p => P.OLD_KINDS.includes(p.kind) ? 'o' + [p.shape.a, p.shape.b].sort().join('-') + '-' + p.shape.c : p.kind + p.key);
    const dupSigs = sigs.length - new Set(sigs).size;
    if (dupSigs > (P.OLD_KINDS.includes('hyp-triple') && kinds.includes('hyp-triple') ? Math.max(0, count - 10) : 0)) dupes++;
    if (JSON.stringify(P.makeSheet({ seed, count, kinds })) !== JSON.stringify(sheet)) seedBad++;
    for (const p of sheet.problems) {
      if (P.OLD_KINDS.includes(p.kind)) {
        const truth = p.unknown === 'c' ? Math.hypot(p.shape.a, p.shape.b) : p.unknown === 'a' ? Math.sqrt(p.shape.c ** 2 - p.shape.b ** 2) : Math.sqrt(p.shape.c ** 2 - p.shape.a ** 2);
        if (Math.abs(truth - p.answer) > 0.05 + 1e-9) oldBad++;
      }
      const L = P.answerLines(p);
      if (!L.length || L.some(x => !x || /undefined/.test(x)) || !P.ask(p) || /undefined/.test(P.ask(p))) lines++;
    }
  }
  eq([countBad, kindsBad, dupes, seedBad, oldBad, lines], [0, 0, 0, 0, 0, 0], '1,500 sheets with the new kinds (alone and mixed with old): the count asked for, every kind ticked and no other, no repeated problem, the same seed the same sheet, old problems still right, a prompt and an answer line for each');
  eq(P.KINDS.map(k => !!P.KIND_LABEL[k]), P.KINDS.map(() => true), 'every kind has a label');
}


// ---- AI-468 fix pass: the converse's near-misses and balance, the ladder and ramp numbers, the key's note ----
{
  const rng = P.makeRng(468);
  let odd = 0, twin = 0, n = 5000;
  for (let i = 0; i < n; i++) {
    const p = P.makeProblem('converse', rng, { yes: false });
    if (p.sides.reduce((a, b) => a + b, 0) % 2) odd++;
    if (new Set(p.sides).size < 3) twin++;
  }
  ok(odd < n * 0.45, `converse: an odd perimeter is not the usual No (${odd} of ${n}; a right triangle's perimeter is always even)`);
  ok(twin < n * 0.04, `converse: a No with two equal sides is rare (${twin} of ${n})`);
  // two converse problems on a sheet: not always one Yes and one No
  const combos = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const sh = P.makeSheet({ seed, count: 6, kinds: ['converse', 'distance', 'special'] });
    combos.add(sh.problems.filter(p => p.kind === 'converse').map(p => p.right ? 'Y' : 'N').sort().join(''));
  }
  ok(combos.has('YY') && combos.has('NN') && combos.has('NY'), `converse: two on a sheet come out YY, NY and NN (${[...combos].sort().join(' ')})`);
  // twelve on a sheet stay balanced
  let unbalanced = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const sh = P.makeSheet({ seed, count: 16, kinds: ['converse'] });
    const y = sh.problems.filter(p => p.right).length;
    if (y !== 8) unbalanced++;
  }
  eq(unbalanced, 0, 'converse: sixteen on a sheet are eight Yes and eight No');
  // the ladder's foot and the ramp have many number sets; no problem ever fails to be made
  const sets = { ladder: {}, 'wheelchair-ramp': {} }, heights = new Set();
  let thrown = 0;
  for (let seed = 1; seed <= 6000; seed++) {
    const r = P.makeRng(seed);
    for (let i = 0; i < 30; i++) {
      let p; try { p = P.makeProblem('context', r); } catch (e) { thrown++; continue; }
      if (sets[p.tpl]) (sets[p.tpl][p.unknown] = sets[p.tpl][p.unknown] || new Set()).add(p.key);
      if (p.tpl === 'wheelchair-ramp') heights.add(p.given.a);
    }
  }
  eq(thrown, 0, 'contexts: 180,000 word problems, none failed to be made');
  ok(sets.ladder.b && sets.ladder.b.size >= 15, `contexts: the ladder's foot is asked for with ${sets.ladder.b && sets.ladder.b.size} different number sets (15 or more)`);
  ok(sets['wheelchair-ramp'].b.size >= 15 && heights.size >= 2, `contexts: the ramp has ${sets['wheelchair-ramp'].b.size} number sets for its reach when that is asked for and ${[...heights].sort().join(', ')} ft for its height`);
  // the key's note says what is true of the kinds on the sheet
  eq(P.keyNote(['hyp-triple', 'leg-tenth']), 'Answers that are not whole are rounded to the nearest tenth.', 'keyNote: an old sheet keeps its sentence');
  ok(!/exactly/.test(P.keyNote(['context'])) && /tenth/.test(P.keyNote(['context'])), 'keyNote: word problems are rounded, not given exactly');
  ok(/exactly/.test(P.keyNote(['distance'])) && !/rounded/.test(P.keyNote(['distance'])), 'keyNote: distances are given exactly, then the tenth');
  ok(/Yes or No/.test(P.keyNote(['converse'])) && !/tenth/.test(P.keyNote(['converse'])), 'keyNote: a converse-only sheet says Yes or No and nothing about tenths');
  ok(/rounded/.test(P.keyNote(['hyp-tenth', 'special'])) && /exactly/.test(P.keyNote(['hyp-tenth', 'special'])), 'keyNote: a mixed sheet says both');
  // every template's text says what a student must know
  const all = ctx.PythContexts.list;
  let same = 0;
  for (let seed = 1; seed <= 3000; seed++) for (const p of P.makeSheet({ seed, count: 9, kinds: ['context'] }).problems) if (!p.equal && Object.values(p.given).some(g => P.fmt1(g) === P.fmt1(p.answer))) same++;
  eq(same, 0, 'contexts: 27,000 problems: the answer never reads the same as a side already given (a 14 ft ramp that "reaches 14.0 ft")');
  const inf = all.find(t => t.id === 'infield');
  ok(/opposite corners/.test(inf.setup) && /home plate/i.test(inf.setup), 'contexts: the infield says home plate and second base are at opposite corners');
  ok(/straight/.test(all.find(t => t.id === 'zip-line').setup) && /straight/.test(all.find(t => t.id === 'slide').setup), 'contexts: the zip line and the slide say they are straight');
  ok(!/how long was the/i.test(all.map(t => Object.values(t.ask).join(' ')).join(' ')), 'contexts: a walk is "how far", not "how long was"');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
