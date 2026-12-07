// tb-core.test.mjs — TransBoard, the pure side of 138 Transformations Board (improvement list M19, part 1).
//
//   node Tools/transformations-board/test/tb-core.test.mjs   (npm run test:transformations-board-core)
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

console.log(failed ? `FAIL: ${passed} passed, ${failed} failed` : `OK: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
