// tb-core.test.mjs — TransBoard, the pure side of 138 Transformations Board (improvement list M19, part 1).
//
//   node Tools/transformations-board/test/tb-core.test.mjs   (npm run test:transformations-board-core)
//
// Part 2 (AI-260) is at the end: rotation about the origin and a chosen center (90°, 180°, 270° either way), dilation
// (whole, fraction and negative factors, about any center), chains of up to six steps with one rule for the whole
// chain, the area × k² readout, more mutants, and an exact checker of its own (BigInt fractions, the textbook formulas
// written out again) over 3,000 seeds, which also reads each rule text back as arithmetic.
//
// Pins the spec's numbers on triangle A(1, 2) B(4, 2) C(1, 5): reflect over the x-axis, the y-axis, y = x and
// y = −x, translate (3, −2), reflect over x = a and y = b, and reflect over the y-axis then translate (1, 0)
// (two applyAll calls; chaining as a feature of the page is part 2); the rule text and the sentence of each;
// the exact rationals (parse, reduce, the sign on the numerator, format as an integer, a terminating decimal or
// a fraction, the minus sign U+2212); area 9/2 by the shoelace formula (the spec's "6" is wrong: legs 3 and 3) and the
// perimeter; and over 3,000 random
// polygons with rational vertices: every reflection and translation keeps every squared side length and the
// area exactly, a reflection reverses the orientation and a translation keeps it, a reflection done twice and
// a translation undone give back the polygon. Rotation and dilation are part 2 and are not in the kit yet.
//
// MUTANTS: the spec's table is a function of the kit (`specFailures(K)`), and each mutant below is the real kit
// with one rule broken the way a slip would break it. The table must catch every one, or a passing run proves
// nothing about that rule.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../tb-core.js');
const K = globalThis.TransBoard;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; } else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const M = '−';

/* ---------- rationals ---------- */
eq(K.rat(6, 4), { n: 3, d: 2 }, '6/4 reduces to 3/2');
eq(K.rat(2, -4), { n: -1, d: 2 }, 'the sign goes on the numerator');
eq(K.rat(0, -7), { n: 0, d: 1 }, 'zero is 0/1, never -0');
eq(Object.is(K.rat(0, -7).n, -0), false, 'no negative zero');
let threw = false; try { K.rat(1, 0); } catch (e) { threw = true; } ok(threw, 'a zero denominator throws');
threw = false; try { K.rat(0.5, 1); } catch (e) { threw = true; } ok(threw, 'a float numerator throws (no floats in a coordinate)');
threw = false; try { K.mul(K.rat(2 ** 40), K.rat(2 ** 40)); } catch (e) { threw = true; } ok(threw, 'a result past the safe integers throws instead of rounding');
eq(K.add(K.rat(1, 3), K.rat(1, 6)), { n: 1, d: 2 }, '1/3 + 1/6 = 1/2');
eq(K.sub(K.rat(1, 2), K.rat(3, 4)), { n: -1, d: 4 }, '1/2 − 3/4 = −1/4');
eq(K.mul(K.rat(-2, 3), K.rat(3, 4)), { n: -1, d: 2 }, '−2/3 × 3/4 = −1/2');
eq([K.cmp(K.rat(1, 3), K.rat(1, 2)), K.cmp(K.rat(2, 4), K.rat(1, 2)), K.cmp(K.rat(-1), K.rat(-2))], [-1, 0, 1], 'cmp');
ok(K.isRat(K.rat(3, 2)) && !K.isRat({ n: 6, d: 4 }) && !K.isRat({ n: 1, d: -2 }) && !K.isRat({ n: 0.5, d: 1 }) && !K.isRat(null) && !K.isRat({ n: 0, d: 5 }), 'isRat accepts only reduced rationals with d > 0');

/* parse: what a teacher types */
const P = s => { const r = K.parse(s); return r && [r.n, r.d]; };
eq(['3', '-2', '+4', '0', '-0'].map(P), [[3, 1], [-2, 1], [4, 1], [0, 1], [0, 1]], 'integers');
eq(['2.5', '-2.5', '.5', '-.25', '0.125', '3.0'].map(P), [[5, 2], [-5, 2], [1, 2], [-1, 4], [1, 8], [3, 1]], 'decimals are exact');
eq(['1/2', '-3/4', '3/-6', '6/4', `${M}3/4`, ' 7 / 2 ', '–1'].map(P), [[1, 2], [-3, 4], [-1, 2], [3, 2], [-3, 4], [7, 2], [-1, 1]], 'fractions, the minus sign and an en dash');
eq(['', 'abc', '1/0', '1.2.3', '--1', '1/2/3', '1e3', '1234567890', null, undefined, '½'].map(P), [null, null, null, null, null, null, null, null, null, null, null], 'junk reads as null');

/* format */
const F = (n, d, s) => K.format(K.rat(n, d), s);
eq([F(3, 1), F(-3, 1), F(0, 1)], ['3', M + '3', '0'], 'integers, with the U+2212 minus');
eq([F(5, 2), F(-5, 2), F(1, 8), F(-3, 4), F(7, 20), F(1, 1000)], ['2.5', M + '2.5', '0.125', M + '0.75', '0.35', '0.001'], 'terminating decimals in the default style');
eq([F(5, 2, 'fraction'), F(-3, 4, 'fraction'), F(4, 1, 'fraction')], ['5/2', M + '3/4', '4'], 'fractions in the fraction style; an integer stays an integer');
eq([F(1, 3), F(-2, 3), F(5, 6), F(1, 7, 'fraction')], ['1/3', M + '2/3', '5/6', '1/7'], 'a denominator that does not terminate is a fraction in either style');
eq([K.speak(K.rat(-2)), K.speak(K.rat(5, 2), 'fraction'), K.speak(K.rat(-1, 3))], ['negative 2', '5 over 2', 'negative 1 over 3'], 'speak');
for (let d = 1; d <= 40; d++) for (let n = -45; n <= 45; n++) {
  const r = K.rat(n, d);
  const back = K.parse(K.format(r)), backF = K.parse(K.format(r, 'fraction'));
  if (!back || !K.eq(back, r) || !backF || !K.eq(backF, r)) { ok(false, `format then parse gives back ${n}/${d} (${K.format(r)})`); }
}
ok(true, 'format then parse gives back every n/d for n −45..45, d 1..40, in both styles');

/* ---------- the spec's triangle ---------- */
const tri = [K.pt(1, 2), K.pt(4, 2), K.pt(1, 5)];
const coords = poly => poly.map(p => [K.format(p.x, 'fraction'), K.format(p.y, 'fraction')]);
const want = list => list.map(([x, y]) => [String(x).replace('-', M), String(y).replace('-', M)]);
const r = (n, d = 1) => K.rat(n, d);

const TABLE = [
  ['reflect over the x-axis', { kind: 'reflect', axis: 'x' }, [[1, -2], [4, -2], [1, -5]], `(x, y) → (x, ${M}y)`, 'Reflection over the x-axis'],
  ['reflect over the y-axis', { kind: 'reflect', axis: 'y' }, [[-1, 2], [-4, 2], [-1, 5]], `(x, y) → (${M}x, y)`, 'Reflection over the y-axis'],
  ['reflect over y = x', { kind: 'reflect', axis: 'y=x' }, [[2, 1], [2, 4], [5, 1]], '(x, y) → (y, x)', 'Reflection over the line y = x'],
  ['reflect over y = −x', { kind: 'reflect', axis: 'y=-x' }, [[-2, -1], [-2, -4], [-5, -1]], `(x, y) → (${M}y, ${M}x)`, `Reflection over the line y = ${M}x`],
  ['translate (3, −2)', { kind: 'translate', dx: r(3), dy: r(-2) }, [[4, 0], [7, 0], [4, 3]], `(x, y) → (x + 3, y ${M} 2)`, 'Translation 3 units right and 2 units down'],
  ['reflect over x = 3', { kind: 'reflect', axis: 'x=a', value: r(3) }, [[5, 2], [2, 2], [5, 5]], `(x, y) → (6 ${M} x, y)`, 'Reflection over the line x = 3'],
  ['reflect over x = −2', { kind: 'reflect', axis: 'x=a', value: r(-2) }, [[-5, 2], [-8, 2], [-5, 5]], `(x, y) → (${M}4 ${M} x, y)`, `Reflection over the line x = ${M}2`],
  ['reflect over x = 0 (the y-axis)', { kind: 'reflect', axis: 'x=a', value: r(0) }, [[-1, 2], [-4, 2], [-1, 5]], `(x, y) → (${M}x, y)`, 'Reflection over the line x = 0'],
  ['reflect over y = 1', { kind: 'reflect', axis: 'y=b', value: r(1) }, [[1, 0], [4, 0], [1, -3]], `(x, y) → (x, 2 ${M} y)`, 'Reflection over the line y = 1'],
  ['reflect over y = −1/2', { kind: 'reflect', axis: 'y=b', value: r(-1, 2) }, [[1, -3], [4, -3], [1, -6]], `(x, y) → (x, ${M}1 ${M} y)`, `Reflection over the line y = ${M}0.5`],
  ['reflect over x = 1/4: exact halves', { kind: 'reflect', axis: 'x=a', value: r(1, 4) }, [['-1/2', 2], ['-7/2', 2], ['-1/2', 5]], `(x, y) → (0.5 ${M} x, y)`, 'Reflection over the line x = 0.25'],
  ['translate (−1/2, 0)', { kind: 'translate', dx: r(-1, 2), dy: r(0) }, [['1/2', 2], ['7/2', 2], ['1/2', 5]], `(x, y) → (x ${M} 0.5, y)`, 'Translation 0.5 units left'],
  ['translate (0, 1)', { kind: 'translate', dx: r(0), dy: r(1) }, [[1, 3], [4, 3], [1, 6]], '(x, y) → (x, y + 1)', 'Translation 1 unit up'],
  ['translate (0, 0)', { kind: 'translate', dx: r(0), dy: r(0) }, [[1, 2], [4, 2], [1, 5]], '(x, y) → (x, y)', 'Translation by (0, 0), which moves nothing'],
];

function specFailures(T) {
  const bad = [];
  const tri = [T.pt(1, 2), T.pt(4, 2), T.pt(1, 5)];
  for (const [name, op, pts, rule, sentence] of TABLE) {
    let got;
    try { got = coords(T.applyAll(op, tri)); } catch (e) { bad.push(name + ': threw ' + e.message); continue; }
    if (JSON.stringify(got) !== JSON.stringify(want(pts))) bad.push(`${name}: ${JSON.stringify(got)} not ${JSON.stringify(want(pts))}`);
    let rt; try { rt = T.ruleText(op); } catch (e) { rt = 'threw'; }
    if (rt !== rule) bad.push(`${name}: rule ${JSON.stringify(rt)} not ${JSON.stringify(rule)}`);
    let w; try { w = T.words(op); } catch (e) { w = 'threw'; }
    if (w !== sentence) bad.push(`${name}: words ${JSON.stringify(w)} not ${JSON.stringify(sentence)}`);
  }
  /* reflect over the y-axis, then translate (1, 0) → (0, 2), (−3, 2), (0, 5) */
  try {
    const two = T.applyAll({ kind: 'translate', dx: T.rat(1), dy: T.rat(0) }, T.applyAll({ kind: 'reflect', axis: 'y' }, tri));
    if (JSON.stringify(coords(two)) !== JSON.stringify(want([[0, 2], [-3, 2], [0, 5]]))) bad.push('y-axis then (1, 0): ' + JSON.stringify(coords(two)));
  } catch (e) { bad.push('y-axis then (1, 0) threw'); }
  try {
    const a = T.area(tri);
    if (!(a.n === 9 && a.d === 2)) bad.push('area of the triangle is ' + JSON.stringify(a));
    const sq = T.sideSquares(tri).map(q => [q.n, q.d]);
    if (JSON.stringify(sq) !== JSON.stringify([[9, 1], [18, 1], [9, 1]])) bad.push('side squares ' + JSON.stringify(sq));
    if (Math.abs(T.perimeter(tri) - (6 + Math.sqrt(18))) > 1e-12) bad.push('perimeter ' + T.perimeter(tri));
    if (T.orientation(tri) !== 1) bad.push('ABC is counter-clockwise');
    if (T.orientation(T.applyAll({ kind: 'reflect', axis: 'x' }, tri)) !== -1) bad.push('a reflection reverses the orientation');
    if (T.pointText(T.primed(0), T.reflect(tri[0], 'y=-x')) !== `A′(${M}2, ${M}1)`) bad.push('pointText ' + T.pointText(T.primed(0), T.reflect(tri[0], 'y=-x')));
    if (T.format(T.rat(-5, 2)) !== M + '2.5' || T.format(T.rat(-5, 2), 'fraction') !== M + '5/2' || T.format(T.rat(1, 3)) !== '1/3') bad.push('format');
    const q = T.parse('-3/6'); if (!q || q.n !== -1 || q.d !== 2) bad.push('parse −3/6');
  } catch (e) { bad.push('measures threw ' + e.message); }
  return bad;
}

const realBad = specFailures(K);
eq(realBad, [], 'the spec table on the real kit');
for (const [name, op, pts] of TABLE) eq(coords(K.applyAll(op, tri)), want(pts), name);
/* the spec says area 6; the triangle is right-angled at A with legs 3 and 3, so it is 9/2 (AI-232 note) */
eq(K.area(tri), { n: 9, d: 2 }, 'area of A(1, 2) B(4, 2) C(1, 5) is 9/2 (legs 3 and 3), not the spec\'s 6');
eq(K.format(K.area(tri)), '4.5', 'and shows as 4.5');
eq(K.perimeter(tri).toFixed(2), '10.24', 'perimeter 3 + 3 + √18 = 10.24');
eq([K.label(0), K.label(9), K.primed(2)], ['A', 'J', 'C′'], 'labels A to J, primed with U+2032');
eq(K.pointText('A', tri[0]), 'A(1, 2)', 'pointText');
ok(K.validOp({ kind: 'reflect', axis: 'x' }) && K.validOp({ kind: 'reflect', axis: 'x=a', value: r(2) }) && K.validOp({ kind: 'translate', dx: r(1), dy: r(-1, 2) }), 'validOp accepts each kind');
ok(!K.validOp({ kind: 'reflect', axis: 'x=a' }) && !K.validOp({ kind: 'reflect', axis: 'z' }) && !K.validOp({ kind: 'translate', dx: 1, dy: 2 }) && !K.validOp({ kind: 'rotate' }) && !K.validOp(null), 'validOp refuses a missing value, an unknown line, plain numbers and an unknown kind');

/* ---------- mutants: each must be caught by the spec table ---------- */
/* a mutant's applyAll goes through its own apply, so a broken rule reaches the polygon */
const swap = (fn) => { const m = Object.assign({}, K, fn(K)); m.applyAll = (op, poly) => poly.map(p => m.apply(op, p)); return m; };
const MUTANTS = {
  'y = x and y = −x swapped': swap(T => ({ reflect: (p, a, v) => T.reflect(p, a === 'y=x' ? 'y=-x' : a === 'y=-x' ? 'y=x' : a, v), apply: function (op, p) { return op.kind === 'reflect' ? this.reflect(p, op.axis, op.value) : T.apply(op, p); } })),
  'y = −x as (−y, x)': swap(T => { const reflect = (p, a, v) => a === 'y=-x' ? { x: T.neg(p.y), y: p.x } : T.reflect(p, a, v); return { reflect, apply: (op, p) => op.kind === 'reflect' ? reflect(p, op.axis, op.value) : T.apply(op, p) }; }),
  'x = a as a − x': swap(T => { const reflect = (p, a, v) => a === 'x=a' ? { x: T.sub(v, p.x), y: p.y } : T.reflect(p, a, v); return { reflect, apply: (op, p) => op.kind === 'reflect' ? reflect(p, op.axis, op.value) : T.apply(op, p) }; }),
  'y = b as 2b + y': swap(T => { const reflect = (p, a, v) => a === 'y=b' ? { x: p.x, y: T.add(T.mul(T.rat(2), v), p.y) } : T.reflect(p, a, v); return { reflect, apply: (op, p) => op.kind === 'reflect' ? reflect(p, op.axis, op.value) : T.apply(op, p) }; }),
  'translate with dy flipped': swap(T => { const translate = (p, dx, dy) => T.translate(p, dx, T.neg(dy)); return { translate, apply: (op, p) => op.kind === 'translate' ? translate(p, op.dx, op.dy) : T.apply(op, p) }; }),
  'translate with dx and dy swapped': swap(T => { const translate = (p, dx, dy) => T.translate(p, dy, dx); return { translate, apply: (op, p) => op.kind === 'translate' ? translate(p, op.dx, op.dy) : T.apply(op, p) }; }),
  'the rule for x = a without the 2': swap(T => ({ ruleText: (op, s) => op.axis === 'x=a' ? `(x, y) → (${T.format(op.value, s)} ${M} x, y)` : T.ruleText(op, s) })),
  'the rule for a translation with a hyphen for minus': swap(T => ({ ruleText: (op, s) => T.ruleText(op, s).replace(M, '-') })),
  'the sentence says left for a positive dx': swap(T => ({ words: (op, s) => op.kind === 'translate' ? T.words(op, s).replace('right', 'left') : T.words(op, s) })),
  'area without the half': swap(T => ({ area: poly => { const s = T.signedArea2(poly); return s.n < 0 ? T.neg(s) : s; } })),
  'area without the absolute value (a clockwise polygon goes negative)': swap(T => ({ area: poly => T.mul(T.signedArea2(poly), T.rat(1, 2)), orientation: () => 1 })),
  'perimeter that skips the closing side': swap(T => ({ perimeter: poly => T.sideSquares(poly).slice(0, -1).reduce((s, q) => s + Math.sqrt(T.toNumber(q)), 0) })),
  'format that drops the minus': swap(T => ({ format: (q, s) => T.format(q, s).replace(M, '') })),
  'format that always shows a fraction': swap(T => ({ format: q => T.format(q, 'fraction') })),
  'format that rounds a third to a decimal': swap(T => ({ format: (q, s) => q.d === 3 ? (q.n / q.d).toFixed(2) : T.format(q, s) })),
  'parse that ignores the sign of a fraction': swap(T => ({ parse: s => { const q = T.parse(s); return q && T.rat(Math.abs(q.n), q.d); } })),
};
for (const [name, mk] of Object.entries(MUTANTS)) {
  const bad = specFailures(mk);
  ok(bad.length > 0, `mutant caught: ${name}`);
}

/* ---------- property checks over 3,000 random polygons ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rng = mulberry32(138);
const int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const rr = () => K.rat(int(-60, 60), int(1, 6));
const randomOp = () => {
  const kind = rng() < 0.6 ? 'reflect' : 'translate';
  if (kind === 'translate') return { kind, dx: rr(), dy: rr() };
  const axis = K.AXES[int(0, 5)];
  return axis === 'x=a' || axis === 'y=b' ? { kind, axis, value: rr() } : { kind, axis };
};
const sameList = (a, b) => a.length === b.length && a.every((q, i) => K.eq(q, b[i]));
const samePoly = (a, b) => a.length === b.length && a.every((q, i) => K.ptEq(q, b[i]));
let bad = { sides: 0, area: 0, orient: 0, twice: 0, undo: 0, kept: 0 }, ops = { reflect: 0, translate: 0 }, zeroArea = 0;
const N = 3000;
for (let i = 0; i < N; i++) {
  const n = int(3, 8), poly = [];
  for (let j = 0; j < n; j++) poly.push(K.pt(rr(), rr()));
  const op = randomOp(); ops[op.kind]++;
  const img = K.applyAll(op, poly);
  if (!sameList(K.sideSquares(poly), K.sideSquares(img))) bad.sides++;
  if (!K.eq(K.area(poly), K.area(img))) bad.area++;
  const o = K.orientation(poly), oi = K.orientation(img);
  if (o === 0) zeroArea++;
  if (op.kind === 'reflect' ? oi !== -o : oi !== o) bad.orient++;
  if (op.kind === 'reflect') { if (!samePoly(K.applyAll(op, img), poly)) bad.twice++; }
  else if (!samePoly(K.applyAll({ kind: 'translate', dx: K.neg(op.dx), dy: K.neg(op.dy) }, img), poly)) bad.undo++;
  if (!img.every(p => K.isRat(p.x) && K.isRat(p.y))) bad.kept++;
}
eq(bad, { sides: 0, area: 0, orient: 0, twice: 0, undo: 0, kept: 0 }, `${N} random polygons: sides and area kept exactly, orientation reversed by a reflection and kept by a translation, a reflection twice and a translation undone give the polygon back, every image vertex an exact rational`);
ok(ops.reflect > 1500 && ops.translate > 1000, `both kinds were drawn (${ops.reflect} reflections, ${ops.translate} translations)`);
ok(zeroArea < N / 100, `almost every random polygon had area (${zeroArea} did not)`);
/* the property checks catch a broken rule too */
{
  let sidesBroken = 0;
  for (let i = 0; i < 200; i++) {
    const poly = [K.pt(rr(), rr()), K.pt(rr(), rr()), K.pt(rr(), rr())];
    const op = { kind: 'reflect', axis: 'y=-x' };
    const mm = MUTANTS['y = −x as (−y, x)'];
    const img = poly.map(p => mm.apply(op, p));
    if (K.orientation(img) !== -K.orientation(poly) && K.orientation(poly) !== 0) sidesBroken++;
  }
  ok(sidesBroken > 150, `the orientation property catches (−y, x) passed off as a reflection (it is a rotation): ${sidesBroken} of 200`);
}

/* =====================================================================================================
   PART 2 (AI-260): rotation about the origin and about a chosen center, dilation (fractions too), chains.
   ===================================================================================================== */
const O = K.pt(0, 0);
const rot = (deg, dir, c = O) => ({ kind: 'rotate', deg, dir, centre: c });
const dil = (k, c = O) => ({ kind: 'dilate', k, centre: c });
const TABLE2 = [
  ['rotate 90° counterclockwise', rot(90, 'ccw'), [[-2, 1], [-2, 4], [-5, 1]], `(x, y) → (${M}y, x)`, 'Rotation 90° counterclockwise about the origin'],
  ['rotate 180°', rot(180, 'ccw'), [[-1, -2], [-4, -2], [-1, -5]], `(x, y) → (${M}x, ${M}y)`, 'Rotation 180° about the origin'],
  ['rotate 180° clockwise (the same)', rot(180, 'cw'), [[-1, -2], [-4, -2], [-1, -5]], `(x, y) → (${M}x, ${M}y)`, 'Rotation 180° about the origin'],
  ['rotate 90° clockwise', rot(90, 'cw'), [[2, -1], [2, -4], [5, -1]], `(x, y) → (y, ${M}x)`, 'Rotation 90° clockwise about the origin'],
  ['rotate 270° counterclockwise', rot(270, 'ccw'), [[2, -1], [2, -4], [5, -1]], `(x, y) → (y, ${M}x)`, 'Rotation 270° counterclockwise about the origin'],
  ['rotate 270° clockwise', rot(270, 'cw'), [[-2, 1], [-2, 4], [-5, 1]], `(x, y) → (${M}y, x)`, 'Rotation 270° clockwise about the origin'],
  ['rotate 90° counterclockwise about (1, 1)', rot(90, 'ccw', K.pt(1, 1)), [[0, 1], [0, 4], [-3, 1]], `(x, y) → (2 ${M} y, x)`, 'Rotation 90° counterclockwise about the point (1, 1)'],
  ['rotate 90° clockwise about (1, 1)', rot(90, 'cw', K.pt(1, 1)), [[2, 1], [2, -2], [5, 1]], `(x, y) → (y, 2 ${M} x)`, 'Rotation 90° clockwise about the point (1, 1)'],
  ['rotate 180° about (−2, 3)', rot(180, 'ccw', K.pt(-2, 3)), [[-5, 4], [-8, 4], [-5, 1]], `(x, y) → (${M}4 ${M} x, 6 ${M} y)`, `Rotation 180° about the point (${M}2, 3)`],
  ['rotate 90° counterclockwise about (4, 2) (B stays)', rot(90, 'ccw', K.pt(4, 2)), [[4, -1], [4, 2], [1, -1]], `(x, y) → (6 ${M} y, x ${M} 2)`, 'Rotation 90° counterclockwise about the point (4, 2)'],
  ['dilate 2 about the origin', dil(r(2)), [[2, 4], [8, 4], [2, 10]], '(x, y) → (2x, 2y)', 'Dilation by a scale factor of 2 centered at the origin (an enlargement)'],
  ['dilate 3 about the origin', dil(r(3)), [[3, 6], [12, 6], [3, 15]], '(x, y) → (3x, 3y)', 'Dilation by a scale factor of 3 centered at the origin (an enlargement)'],
  ['dilate 1/2 about (1, 2)', dil(r(1, 2), K.pt(1, 2)), [[1, 2], ['5/2', 2], [1, '7/2']], '(x, y) → (0.5x + 0.5, 0.5y + 1)', 'Dilation by a scale factor of 0.5 centered at the point (1, 2) (a reduction)'],
  ['dilate 1/2 about the origin: odd vertices go to halves', dil(r(1, 2)), [['1/2', 1], [2, 1], ['1/2', '5/2']], '(x, y) → (0.5x, 0.5y)', 'Dilation by a scale factor of 0.5 centered at the origin (a reduction)'],
  ['dilate 1/3 about the origin: thirds', dil(r(1, 3)), [['1/3', '2/3'], ['4/3', '2/3'], ['1/3', '5/3']], '(x, y) → (x/3, y/3)', 'Dilation by a scale factor of 1/3 centered at the origin (a reduction)'],
  ['dilate 3/2 about (1, 5)', dil(r(3, 2), K.pt(1, 5)), [[1, '1/2'], ['11/2', '1/2'], [1, 5]], `(x, y) → (1.5x ${M} 0.5, 1.5y ${M} 2.5)`, 'Dilation by a scale factor of 1.5 centered at the point (1, 5) (an enlargement)'],
  ['dilate −1 about the origin (a half-turn)', dil(r(-1)), [[-1, -2], [-4, -2], [-1, -5]], `(x, y) → (${M}x, ${M}y)`, `Dilation by a scale factor of ${M}1 centered at the origin (the same size, turned 180° about the center)`],
  ['dilate 1 (nothing moves)', dil(r(1)), [[1, 2], [4, 2], [1, 5]], '(x, y) → (x, y)', 'Dilation by a scale factor of 1 centered at the origin (the same size)'],
];
const CHAINS = [
  ['reflect over the y-axis, then translate (1, 0)', [{ kind: 'reflect', axis: 'y' }, { kind: 'translate', dx: r(1), dy: r(0) }], [[0, 2], [-3, 2], [0, 5]], `(x, y) → (1 ${M} x, y)`],
  ['rotate 90° counterclockwise, then reflect over the x-axis (= reflect over y = −x)', [rot(90, 'ccw'), { kind: 'reflect', axis: 'x' }], [[-2, -1], [-2, -4], [-5, -1]], `(x, y) → (${M}y, ${M}x)`],
  ['dilate 2, then translate (−1, 3), then rotate 180° about (0, 1)', [dil(r(2)), { kind: 'translate', dx: r(-1), dy: r(3) }, rot(180, 'ccw', K.pt(0, 1))], [[-1, -5], [-7, -5], [-1, -11]], `(x, y) → (1 ${M} 2x, ${M}1 ${M} 2y)`],
  ['dilate 1/2 then dilate 2 about the same point give the polygon back', [dil(r(1, 2), K.pt(3, -1)), dil(r(2), K.pt(3, -1))], [[1, 2], [4, 2], [1, 5]], '(x, y) → (x, y)'],
];
function specFailures2(T) {
  const bad = [];
  const tri = [T.pt(1, 2), T.pt(4, 2), T.pt(1, 5)];
  for (const [name, op, pts, rule, sentence] of TABLE2) {
    let got;
    try { got = coords(T.applyAll(op, tri)); } catch (e) { bad.push(name + ': threw ' + e.message); continue; }
    if (JSON.stringify(got) !== JSON.stringify(want(pts))) bad.push(`${name}: ${JSON.stringify(got)} not ${JSON.stringify(want(pts))}`);
    let rt; try { rt = T.ruleText(op); } catch (e) { rt = 'threw'; }
    if (rt !== rule) bad.push(`${name}: rule ${JSON.stringify(rt)} not ${JSON.stringify(rule)}`);
    let w; try { w = T.words(op); } catch (e) { w = 'threw'; }
    if (w !== sentence) bad.push(`${name}: words ${JSON.stringify(w)} not ${JSON.stringify(sentence)}`);
  }
  for (const [name, ops, pts, rule] of CHAINS) {
    try {
      const got = coords(T.compose(ops, tri));
      if (JSON.stringify(got) !== JSON.stringify(want(pts))) bad.push(`${name}: ${JSON.stringify(got)}`);
      const st = T.stages(ops, tri);
      if (st.length !== ops.length + 1 || JSON.stringify(coords(st[st.length - 1])) !== JSON.stringify(want(pts)) || st[0] !== tri) bad.push(`${name}: stages`);
      const rt = T.ruleText({ kind: 'chain', ops });
      if (rt !== rule) bad.push(`${name}: chain rule ${JSON.stringify(rt)} not ${JSON.stringify(rule)}`);
    } catch (e) { bad.push(name + ': threw ' + e.message); }
  }
  try {
    /* the dilation's area: 4.5 → 18 (the spec's "6 → 24" is the wrong area, see part 1) */
    const big = T.applyAll(dil(T.rat(2)), tri);
    if (T.format(T.area(big)) !== '18') bad.push('dilate 2: area ' + T.format(T.area(big)));
    const sim = T.similarity(dil(T.rat(2)));
    if (!sim || sim.text !== 'area × 4' || !T.eq(sim.area, T.rat(4))) bad.push('similarity of a dilation by 2');
    const half = T.similarity(dil(T.rat(-1, 2)));
    if (!half || half.text !== 'area × 0.25' || !T.eq(half.abs, T.rat(1, 2))) bad.push('similarity of a dilation by −1/2');
    if (T.similarity(rot(90, 'ccw')) !== null) bad.push('a rotation keeps the size');
    const cs = T.chainScale([dil(T.rat(2)), rot(90, 'cw'), dil(T.rat(-3, 2))]);
    if (!T.eq(cs.abs, T.rat(3)) || !T.eq(cs.area, T.rat(9))) bad.push('chainScale 2 × 3/2 = 3, area 9');
    if (T.keepsOrientation([{ kind: 'reflect', axis: 'x' }, rot(90, 'ccw')]) !== false || T.keepsOrientation([{ kind: 'reflect', axis: 'x' }, { kind: 'reflect', axis: 'y' }, dil(T.rat(-2))]) !== true) bad.push('keepsOrientation');
    if (T.primed(0) !== 'A′' || T.primed(1, 2) !== 'B″' || T.primed(2, 3) !== 'C‴' || T.primed(0, 4) !== 'A⁗' || T.primed(0, 6) !== 'A′′′′′′') bad.push('primes');
  } catch (e) { bad.push('part 2 measures threw ' + e.message); }
  return bad;
}
eq(specFailures2(K), [], 'part 2: the spec table on the real kit');
for (const [name, op, pts] of TABLE2) eq(coords(K.applyAll(op, tri)), want(pts), name);
eq(K.area(K.applyAll(dil(r(2)), tri)), { n: 18, d: 1 }, 'dilate by 2: area 9/2 → 18, ×4 (the spec\'s 6 → 24 starts from the wrong area)');
eq(K.applyAll(dil(r(1, 2), K.pt(1, 2)), tri).map(p => K.format(p.x, 'fraction') + ',' + K.format(p.y, 'fraction')), ['1,2', '5/2,2', '1,7/2'], 'dilate 1/2 about (1, 2) is exact: 5/2 and 7/2, never 2.4999');
eq(K.ruleText(dil(r(1, 2), K.pt(1, 2)), 'fraction'), '(x, y) → (x/2 + 1/2, y/2 + 1)', 'a fraction factor in the fraction style is x/2');
eq(K.ruleText(dil(r(-2, 3), K.pt(1, 1))), `(x, y) → (5/3 ${M} 2x/3, 5/3 ${M} 2y/3)`, 'a negative fraction that does not end: number first, 2x/3');
ok(K.validOp(rot(90, 'cw', K.pt(1, 1))) && K.validOp(dil(r(-1, 2), K.pt(0, 3))), 'validOp accepts a rotation and a dilation');
ok(!K.validOp(rot(45, 'ccw')) && !K.validOp(rot(90, 'left')) && !K.validOp({ kind: 'rotate', deg: 90, dir: 'ccw' }) && !K.validOp(dil(r(0))) &&
  !K.validOp({ kind: 'dilate', k: 2, centre: O }) && !K.validOp({ kind: 'dilate', k: r(2), centre: { x: 1, y: 2 } }), 'validOp refuses 45°, a bad direction, no center, a zero factor, a plain number and a float center');
threw = false; try { K.dilate(K.pt(1, 1), K.rat(0), O); } catch (e) { threw = true; } ok(threw, 'a dilation by 0 throws');
threw = false; try { K.rotate(K.pt(1, 1), 45, 'ccw', O); } catch (e) { threw = true; } ok(threw, 'a rotation by 45° throws');

/* ---------- part 2 mutants ---------- */
const swap2 = (fn) => {
  const m = Object.assign({}, K, fn(K));
  if (!fn(K).apply) m.apply = (op, p) => op.kind === 'rotate' ? m.rotate(p, op.deg, op.dir, op.centre) : op.kind === 'dilate' ? m.dilate(p, op.k, op.centre) : K.apply(op, p);
  m.applyAll = (op, poly) => poly.map(p => m.apply(op, p));
  if (!fn(K).stages) m.stages = (ops, poly) => { const out = [poly]; ops.forEach(op => out.push(m.applyAll(op, out[out.length - 1]))); return out; };
  if (!fn(K).compose) m.compose = (ops, poly) => { const s = m.stages(ops, poly); return s[s.length - 1]; };
  return m;
};
const MUTANTS2 = {
  '90° counterclockwise turns clockwise': swap2(T => ({ rotate: (p, d, dir, c) => T.rotate(p, d, dir === 'ccw' ? 'cw' : 'ccw', c) })),
  'a rotation ignores its center': swap2(T => ({ rotate: (p, d, dir) => T.rotate(p, d, dir, T.pt(0, 0)) })),
  'the center\'s x and y mixed up in a rotation': swap2(T => ({ rotate: (p, d, dir, c) => T.rotate(p, d, dir, { x: c.y, y: c.x }) })),
  '90° about C as (cx − (y − cy), cy + (x − cy))': swap2(T => ({ rotate: (p, d, dir, c) => d === 90 && dir === 'ccw' ? { x: T.sub(c.x, T.sub(p.y, c.y)), y: T.add(c.y, T.sub(p.x, c.y)) } : T.rotate(p, d, dir, c) })),
  '270° taken as 90°': swap2(T => ({ rotate: (p, d, dir, c) => T.rotate(p, d === 270 ? 90 : d, dir, c) })),
  'a dilation ignores its center': swap2(T => ({ dilate: (p, k) => T.dilate(p, k, T.pt(0, 0)) })),
  'a dilation as C + kP': swap2(T => ({ dilate: (p, k, c) => ({ x: T.add(c.x, T.mul(k, p.x)), y: T.add(c.y, T.mul(k, p.y)) }) })),
  'a dilation by 1/k': swap2(T => ({ dilate: (p, k, c) => T.dilate(p, T.rat(k.d * Math.sign(k.n), Math.abs(k.n)), c) })),
  'a chain applied last step first': swap2(T => ({ stages: (ops, poly) => T.stages(ops.slice().reverse(), poly) })),
  'the chain rule composed the wrong way round': swap2(T => ({ ruleText: (op, s) => op.kind === 'chain' ? T.ruleText({ kind: 'chain', ops: op.ops.slice().reverse() }, s) : T.ruleText(op, s) })),
  'the rule of a rotation about a center leaves the center out': swap2(T => ({ ruleText: (op, s) => op.kind === 'rotate' ? T.ruleText(Object.assign({}, op, { centre: T.pt(0, 0) }), s) : T.ruleText(op, s) })),
  'the rule of a dilation drops the number part': swap2(T => ({ ruleText: (op, s) => op.kind === 'dilate' ? T.ruleText(Object.assign({}, op, { centre: T.pt(0, 0) }), s) : T.ruleText(op, s) })),
  'the sentence says clockwise for counterclockwise': swap2(T => ({ words: (op, s) => T.words(op, s).replace('counterclockwise', 'clockwise') })),
  'the sentence of a dilation calls 0.5 an enlargement': swap2(T => ({ words: (op, s) => T.words(op, s).replace('a reduction', 'an enlargement') })),
  'similarity says area × k': swap2(T => ({ similarity: op => { const q = T.similarity(op); return q && Object.assign({}, q, { area: q.k, text: 'area × ' + T.format(q.k) }); } })),
  'chainScale forgets the absolute value': swap2(T => ({ chainScale: ops => { let k = T.rat(1); ops.forEach(o => { if (o.kind === 'dilate') k = T.mul(k, o.k); }); return { abs: k, area: T.mul(k, k) }; } })),
  'a double prime written as two primes': swap2(T => ({ primed: (i, n) => n === 2 ? T.label(i) + '′′' : T.primed(i, n) })),
};
for (const [name, mk] of Object.entries(MUTANTS2)) ok(specFailures2(mk).length > 0, `part 2 mutant caught: ${name}`);

/* ---------- an exact checker of my own, over many seeds ----------
   BigInt fractions, the textbook formulas written out again here, not the kit's: P′ = C + R(P − C) with R
   the rotation matrix of the counterclockwise angle (cos, sin from a table), P′ = C + k(P − C), and a
   chain as each step on the last image. Every image vertex from the kit must equal it exactly, the
   kit's single map for the chain (chainAffine) must too, and the rule TEXT the kit writes, read back as
   arithmetic, must give the same points. */
const B = (n, d = 1n) => { n = BigInt(n); d = BigInt(d); if (d < 0n) { n = -n; d = -d; } const g = (a, b) => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; }; const k = g(n, d) || 1n; return [n / k, d / k]; };
const bAdd = (a, b) => B(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const bSub = (a, b) => B(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const bMul = (a, b) => B(a[0] * b[0], a[1] * b[1]);
const fromK = q => B(q.n, q.d);
const sameB = (q, b) => BigInt(q.n) === b[0] && BigInt(q.d) === b[1];
const COSSIN = { 90: [0n, 1n], 180: [-1n, 0n], 270: [0n, -1n] };
function refPoint(op, p) {
  const x = p[0], y = p[1];
  if (op.kind === 'translate') return [bAdd(x, fromK(op.dx)), bAdd(y, fromK(op.dy))];
  if (op.kind === 'reflect') {
    const v = op.value && fromK(op.value), two = B(2);
    return { x: [x, B(-y[0], y[1])], y: [B(-x[0], x[1]), y], 'y=x': [y, x], 'y=-x': [B(-y[0], y[1]), B(-x[0], x[1])],
      'x=a': [bSub(bMul(two, v || B(0)), x), y], 'y=b': [x, bSub(bMul(two, v || B(0)), y)] }[op.axis];
  }
  const cx = fromK(op.centre.x), cy = fromK(op.centre.y), u = bSub(x, cx), w = bSub(y, cy);
  if (op.kind === 'rotate') {
    const a = op.dir === 'ccw' ? op.deg : 360 - op.deg, [c, s] = COSSIN[a];
    return [bAdd(cx, bSub(bMul(B(c), u), bMul(B(s), w))), bAdd(cy, bAdd(bMul(B(s), u), bMul(B(c), w)))];
  }
  const k = fromK(op.k);
  return [bAdd(cx, bMul(k, u)), bAdd(cy, bMul(k, w))];
}
/* read the kit's rule text back as arithmetic on (x, y): "(x, y) → (5/3 − 2x/3, y + 1)" */
function ruleFn(text) {
  const m = /^\(x, y\) → \((.*), (.*)\)$/.exec(text);
  if (!m) return null;
  const js = side => side.replace(/−/g, '-').replace(/(\d(?:\.\d+)?)([xy])/g, '$1*$2');
  try { return [new Function('x', 'y', 'return ' + js(m[1])), new Function('x', 'y', 'return ' + js(m[2]))]; } catch (e) { return null; }
}
{
  const rng2 = mulberry32(2602);
  const i2 = (lo, hi) => lo + Math.floor(rng2() * (hi - lo + 1));
  const rq = () => K.rat(i2(-40, 40), i2(1, 6));
  const nz = () => { let n = 0; while (n === 0) n = i2(-6, 6); return K.rat(n, i2(1, 5)); };
  const anyOp = () => {
    const w = rng2();
    if (w < 0.35) return rot(K.ANGLES[i2(0, 2)], rng2() < 0.5 ? 'ccw' : 'cw', rng2() < 0.3 ? O : K.pt(rq(), rq()));
    if (w < 0.7) return dil(nz(), rng2() < 0.3 ? O : K.pt(rq(), rq()));
    if (w < 0.85) { const axis = K.AXES[i2(0, 5)]; return axis === 'x=a' || axis === 'y=b' ? { kind: 'reflect', axis, value: rq() } : { kind: 'reflect', axis }; }
    return { kind: 'translate', dx: rq(), dy: rq() };
  };
  const SEEDS = 3000;
  const tally = { rotate: 0, dilate: 0, chains: 0, steps: 0, rotC: 0, dilFrac: 0, dilNeg: 0 };
  const bad2 = { point: 0, affine: 0, rule: 0, ruleFrac: 0, sides: 0, area: 0, orient: 0, chainArea: 0, chainOrient: 0, inverse: 0, exact: 0 };
  const firstBad = [];
  for (let i = 0; i < SEEDS; i++) {
    const n = i2(3, 7), poly = [];
    for (let j = 0; j < n; j++) poly.push(K.pt(rq(), rq()));
    /* one rotation or dilation, alone */
    const op = rng2() < 0.5 ? rot(K.ANGLES[i2(0, 2)], rng2() < 0.5 ? 'ccw' : 'cw', rng2() < 0.3 ? O : K.pt(rq(), rq())) : dil(nz(), rng2() < 0.3 ? O : K.pt(rq(), rq()));
    tally[op.kind]++;
    if (op.kind === 'rotate' && !(op.centre.x.n === 0 && op.centre.y.n === 0)) tally.rotC++;
    if (op.kind === 'dilate') { if (op.k.d !== 1) tally.dilFrac++; if (op.k.n < 0) tally.dilNeg++; }
    const img = K.applyAll(op, poly);
    if (!img.every((q, j) => { const rp = refPoint(op, [fromK(poly[j].x), fromK(poly[j].y)]); return sameB(q.x, rp[0]) && sameB(q.y, rp[1]); })) { bad2.point++; if (firstBad.length < 3) firstBad.push(K.words(op)); }
    if (!img.every(q => K.isRat(q.x) && K.isRat(q.y))) bad2.exact++;
    const sq = K.sideSquares(poly), sqi = K.sideSquares(img);
    const k2 = op.kind === 'dilate' ? K.mul(op.k, op.k) : K.rat(1);
    if (!sq.every((q, j) => K.eq(K.mul(q, k2), sqi[j]))) bad2.sides++;
    if (!K.eq(K.mul(K.area(poly), k2), K.area(img))) bad2.area++;
    if (K.orientation(img) !== K.orientation(poly)) bad2.orient++;
    /* and back: the opposite turn, the factor 1/k */
    const back = op.kind === 'rotate' ? rot(op.deg, op.dir === 'ccw' ? 'cw' : 'ccw', op.centre) : dil(K.rat(op.k.d * Math.sign(op.k.n), Math.abs(op.k.n)), op.centre);
    if (!samePoly(K.applyAll(back, img), poly)) bad2.inverse++;
    /* the rule text, read back, gives the same image (decimal and fraction styles) */
    for (const st of ['decimal', 'fraction']) {
      const fn = ruleFn(K.ruleText(op, st));
      if (!fn || !poly.every((q, j) => Math.abs(fn[0](K.toNumber(q.x), K.toNumber(q.y)) - K.toNumber(img[j].x)) < 1e-9 && Math.abs(fn[1](K.toNumber(q.x), K.toNumber(q.y)) - K.toNumber(img[j].y)) < 1e-9)) bad2[st === 'decimal' ? 'rule' : 'ruleFrac']++;
    }
    /* a chain of 1 to 6 steps of every kind */
    const ops = []; for (let s = i2(1, K.MAX_STEPS); s > 0; s--) ops.push(anyOp());
    tally.chains++; tally.steps += ops.length;
    let refPoly = poly.map(q => [fromK(q.x), fromK(q.y)]);
    ops.forEach(o => { refPoly = refPoly.map(q => refPoint(o, q)); });
    const fin = K.compose(ops, poly);
    if (!fin.every((q, j) => sameB(q.x, refPoly[j][0]) && sameB(q.y, refPoly[j][1]))) bad2.point++;
    const m = K.chainAffine(ops);
    if (!poly.every((q, j) => { const a = K.applyAffine(m, q); return sameB(a.x, refPoly[j][0]) && sameB(a.y, refPoly[j][1]); })) bad2.affine++;
    const fn = ruleFn(K.ruleText({ kind: 'chain', ops }));
    if (!fn || !poly.every((q, j) => Math.abs(fn[0](K.toNumber(q.x), K.toNumber(q.y)) - K.toNumber(fin[j].x)) < 1e-9 && Math.abs(fn[1](K.toNumber(q.x), K.toNumber(q.y)) - K.toNumber(fin[j].y)) < 1e-9)) bad2.rule++;
    if (!K.eq(K.mul(K.area(poly), K.chainScale(ops).area), K.area(fin))) bad2.chainArea++;
    if (K.orientation(poly) !== 0 && (K.orientation(fin) === K.orientation(poly)) !== K.keepsOrientation(ops)) bad2.chainOrient++;
  }
  eq(bad2, { point: 0, affine: 0, rule: 0, ruleFrac: 0, sides: 0, area: 0, orient: 0, chainArea: 0, chainOrient: 0, inverse: 0, exact: 0 },
    `${SEEDS} seeds: every rotation (about the origin and other centers), dilation (fractions, negatives) and chain of up to 6 matches an exact checker written separately, the chain's single map and its rule text agree, side lengths ×|k| and area ×k², orientation kept by turns and dilations and flipped by each reflection, and each move undone gives the polygon back ${firstBad.join('; ')}`);
  ok(tally.rotate > 1200 && tally.dilate > 1200 && tally.rotC > 700 && tally.dilFrac > 600 && tally.dilNeg > 400 && tally.steps > SEEDS * 3, `the seeds covered each case (${JSON.stringify(tally)})`);
  /* the checker catches a broken kit: run it against one mutant */
  const mm = MUTANTS2['the center\'s x and y mixed up in a rotation'];
  let caught = 0;
  for (let i = 0; i < 200; i++) {
    const c = K.pt(rq(), rq()), p = K.pt(rq(), rq()), op = rot(90, 'ccw', c);
    const a = mm.apply(op, p), rp = refPoint(op, [fromK(p.x), fromK(p.y)]);
    if (!(sameB(a.x, rp[0]) && sameB(a.y, rp[1]))) caught++;
  }
  ok(caught > 180, `the exact checker catches a center with x and y swapped: ${caught} of 200`);
}

/* ---------- AI-270: long chains of fraction dilations (the AI-260 verifier's crash) ----------
   add() used to multiply the denominators before reducing, so the side lengths of the example triangle after
   0.1, 0.1, 0.1, 0.1 and then 1/7, 1/9 or 3/7 threw "a number left the exact range" although every answer
   fits easily. The kit now reduces first and redoes a step in BigInt when it would overflow; only a reduced
   answer past the safe integers is refused (tooBig), and fits() says so before the page adds the step. */
{
  const tri = [K.pt(1, 2), K.pt(4, 2), K.pt(1, 5)];
  const d0 = k => ({ kind: 'dilate', k: K.parse(k), centre: K.pt(0, 0) });
  const refPoly = (ops, poly) => ops.reduce((pp, o) => pp.map(q => refPoint(o, q)), poly.map(q => [fromK(q.x), fromK(q.y)]));
  const refSides = pp => pp.map((q, i) => { const r2 = pp[(i + 1) % pp.length], dx = bSub(r2[0], q[0]), dy = bSub(r2[1], q[1]); return bAdd(bMul(dx, dx), bMul(dy, dy)); });
  const refArea2 = pp => pp.reduce((acc, q, i) => { const r2 = pp[(i + 1) % pp.length]; return bAdd(acc, bSub(bMul(q[0], r2[1]), bMul(r2[0], q[1]))); }, B(0));
  for (const last of ['1/7', '1/9', '3/7']) {
    const ops = ['0.1', '0.1', '0.1', '0.1', last].map(d0);
    let err = null, out = null;
    try {
      const fin = K.compose(ops, tri);
      out = { sides: K.sideSquares(fin), area: K.area(fin), per: K.perimeter(fin), rule: K.ruleText({ kind: 'chain', ops }), fits: K.fits(ops, tri) };
    } catch (e) { err = e.message; }
    ok(err === null, `0.1 four times then ${last}: no throw (${err})`);
    if (out) {
      const rp = refPoly(ops, tri);
      ok(out.sides.every((q, i) => sameB(q, refSides(rp)[i])), `0.1 ×4 then ${last}: the squared sides are exact`);
      const ra = refArea2(rp); ok(sameB(out.area, B(ra[0] < 0n ? -ra[0] : ra[0], ra[1] * 2n)), `0.1 ×4 then ${last}: the area is exact`);
      ok(out.fits === true && Number.isFinite(out.per), `0.1 ×4 then ${last}: fits() and a perimeter`);
    }
  }
  eq(K.format(K.rat(1, 2 ** 40)), '0.0000000000009094947017729282379150390625', 'a terminating decimal with a denominator of 2^40 is written exactly');
  eq(K.add(K.rat(1, 2 ** 30 * 3), K.rat(1, 2 ** 30 * 5)), K.rat(8, 2 ** 30 * 15), 'add over the least common denominator (the product of the two would pass 2^53)');
  eq(K.mul(K.rat(2 ** 30, 7 ** 15), K.rat(7 ** 15, 2 ** 29)), K.rat(2), 'mul takes the cross factors out first');
  eq(K.add(K.rat(9007199254740991, 2), K.rat(-9007199254740989, 2)), K.rat(1), 'an add whose working passes 2^53 is redone in BigInt and stays exact');
  let tb = null; try { K.mul(K.rat(2 ** 40), K.rat(2 ** 40)); } catch (e) { tb = e; }
  ok(tb && K.isTooBig(tb) && !K.isTooBig(new RangeError('x')), 'a reduced result past 2^53 is a tooBig RangeError, and isTooBig tells it from other errors');
  const huge = Array(6).fill(0).map(() => d0('999999/1000000'));
  ok(K.fits(huge, tri) === false, 'fits() is false for six dilations by 0.999999 (denominators of 10^36)');
  ok(K.fits(huge.slice(0, 1), tri) === true, '… and true for one of them (two would square to 10^24 in the side lengths)');

  /* every combination of the quick factors and the verifier's up to six steps about the origin (and up to
     four about (1, 2), with −2/3 too): each chain fits, and every stage's points, squared sides and area match
     the BigInt checker. About 137,000 chains; the sweep is most of this suite's time. */
  const FACTORS = ['1/2', '2', '3', '0.1', '1/7', '1/9', '3/7'];
  const tally = { chains: 0, bad: 0, unfit: 0 }; const firstBad = [];
  for (const [centre, depth, factors] of [[K.pt(0, 0), K.MAX_STEPS, FACTORS], [K.pt(1, 2), 4, FACTORS.concat(['-2/3'])]]) {
    const t0 = Date.now();
    const walk = (ops, poly, ref) => {
      if (ops.length) {
        tally.chains++;
        const s2 = K.sideSquares(poly), rs = refSides(ref), a = K.area(poly), ra = refArea2(ref);
        const good = poly.every((q, j) => sameB(q.x, ref[j][0]) && sameB(q.y, ref[j][1])) && s2.every((q, j) => sameB(q, rs[j])) &&
          sameB(a, B(ra[0] < 0n ? -ra[0] : ra[0], ra[1] * 2n));
        if (!good) { tally.bad++; if (firstBad.length < 3) firstBad.push(ops.map(o => K.format(o.k)).join(' ')); }
        if (ops.length === depth && !K.fits(ops, tri)) tally.unfit++;
        if (ops.length === depth) return;
      }
      for (const f of factors) {
        const op = { kind: 'dilate', k: K.parse(f), centre };
        walk(ops.concat([op]), K.applyAll(op, poly), ref.map(q => refPoint(op, q)));
      }
    };
    walk([], tri, tri.map(q => [fromK(q.x), fromK(q.y)]));
    if (process.env.TB_TIME) console.log('  sweep about', K.format(centre.x), K.format(centre.y), Date.now() - t0, 'ms');
  }
  const want = [1, 2, 3, 4, 5, 6].reduce((acc, n) => acc + FACTORS.length ** n, 0) + [1, 2, 3, 4].reduce((acc, n) => acc + (FACTORS.length + 1) ** n, 0);
  eq({ chains: tally.chains, bad: tally.bad, unfit: tally.unfit }, { chains: want, bad: 0, unfit: 0 },
    `every chain of 1 to 6 dilations by ${FACTORS.join(', ')} about (0, 0), and of 1 to 4 about (1, 2) with −2/3 too, is exact and fits ${firstBad.join('; ')}`);
}

console.log(failed ? `FAIL: ${passed} passed, ${failed} failed` : `OK: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
