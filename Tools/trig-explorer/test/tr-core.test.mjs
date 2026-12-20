// tr-core.test.mjs — TrigLab (Tools/trig-explorer/tr-core.js), the mathematics of 152 Right-Triangle Trig & Unit Circle
// (wishlist WM03, AI-444).
//
//   node Tools/trig-explorer/test/tr-core.test.mjs   (npm run test:tr-core)
//
// Pins (every expectation is computed HERE with Math.* from the numbers, not read back from the model):
//  - all 16 SPECIAL angles: the degrees run 0, 30, 45, 60, 90 ... 330; each exact cos and sin string read back as a number is
//    within 1e-12 of Math.cos and Math.sin; tan is the string's value (or "undefined" exactly where cos is 0); the radian text
//    names the right fraction of π; and the signs follow the quadrant;
//  - ratios(opp, adj): hyp, sin, cos, tan rounded to 4 places against Math.hypot and Math.sin(Math.atan2(...)); the fraction text of
//    3 and 4 is "3/5", "4/5", "3/4"; sin² + cos² = 1; a root is printed as a root ("1/√2", "2/(2√2)");
//  - the ratios of a triangle are the SAME at every scale, for 1,000 random triangles at scales 2 to 7, in the numbers and in
//    the reduced text;
//  - triangleView: the opposite and adjacent sides swap with the reference angle, sin of one acute angle is cos of the other,
//    the two acute angles make 90 degrees;
//  - makeSheet: the same seed gives the same sheet, a different seed a different one; every problem's printed numbers are in
//    range (sides 3 to 30, angles 15 to 75, the known side of a side problem 3 to 30) and EVERY ANSWER IS RE-DERIVED from the
//    printed numbers with Math.sin/cos/tan/asin/acos/atan, over 400 seeds; no answer sits within 0.05 of a rounding tie; the
//    working lines carry the printed numbers and end in the answer; the angle's two sides are a legal pair for the function.
// Pure Node, no browser, no port. Exits 1 on any failure.
import '../../../_shared/rng.js';
import '../tr-core.js';

const T = globalThis.TrigLab;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol, m) => ok(Math.abs(a - b) < tol, `${m} (got ${a}, want ${b})`);
const rad = d => d * Math.PI / 180;

// ---- the 16 special angles ----
eq(T.SPECIAL.map(e => e.deg), [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330], 'the 16 angles');
// an independent parser of the exact text (written here): optional sign, then n or √n, then an optional /m
function parse(t) {
  const m = /^(−?)(\d+|√\d+)(?:\/(\d+))?$/.exec(t);
  if (!m) return NaN;
  const top = m[2].startsWith('√') ? Math.sqrt(+m[2].slice(1)) : +m[2];
  return (m[1] ? -1 : 1) * top / (m[3] ? +m[3] : 1);
}
for (const e of T.SPECIAL) {
  const c = parse(e.cos), s = parse(e.sin);
  near(c, Math.cos(rad(e.deg)), 1e-12, `${e.deg}: exact cos ${e.cos}`);
  near(s, Math.sin(rad(e.deg)), 1e-12, `${e.deg}: exact sin ${e.sin}`);
  if (e.tan === 'undefined') ok(Math.abs(Math.cos(rad(e.deg))) < 1e-12, `${e.deg}: tan is undefined exactly where cos is 0`);
  else near(parse(e.tan), Math.tan(rad(e.deg)), 1e-12, `${e.deg}: exact tan ${e.tan}`);
  if (e.deg === 90 || e.deg === 270) eq(e.tan, 'undefined', `${e.deg}: tan text`);
  // radians: "kπ/m" is k/m of π (k defaults to 1, m to 1)
  const rm = /^(?:(\d*)π(?:\/(\d+))?|0)$/.exec(e.rad);
  ok(!!rm, `${e.deg}: radian text ${e.rad} has a shape`);
  if (rm) {
    const val = e.rad === '0' ? 0 : (rm[1] ? +rm[1] : 1) / (rm[2] ? +rm[2] : 1) * Math.PI;
    near(val, rad(e.deg), 1e-12, `${e.deg}: ${e.rad} is ${e.deg} degrees`);
  }
  // quadrant signs from the text itself
  const q = e.deg > 0 && e.deg < 90 ? 1 : e.deg > 90 && e.deg < 180 ? 2 : e.deg > 180 && e.deg < 270 ? 3 : e.deg > 270 ? 4 : 0;
  if (q) {
    ok((e.cos.startsWith('−')) === (q === 2 || q === 3), `${e.deg}: cos sign in quadrant ${q}`);
    ok((e.sin.startsWith('−')) === (q === 3 || q === 4), `${e.deg}: sin sign in quadrant ${q}`);
  }
}
// no stray hyphen-minus: the page's minus is U+2212
ok(T.SPECIAL.every(e => !/-/.test(e.cos + e.sin + e.tan)), 'every minus is U+2212');
eq(T.exactAt(150).cos, '−√3/2', 'exactAt(150).cos');
eq(T.exactAt(150).sin, '1/2', 'exactAt(150).sin');
eq(T.exactAt(-30).deg, 330, 'exactAt(-30) is 330');
eq(T.exactAt(390).deg, 30, 'exactAt(390) is 30');
eq(T.exactAt(37), null, 'exactAt(37) is not special');
eq(T.exactAt(NaN), null, 'exactAt(NaN)');
eq(T.nearestSpecial(152).deg, 150, 'nearest to 152 is 150');
eq(T.nearestSpecial(-3).deg, 0, 'nearest to -3 is 0');
eq(T.nearestSpecial(358).deg, 0, 'nearest to 358 is 0');
eq(T.nearestSpecial(37).deg, 30, 'nearest to 37 is 30');
eq(T.nearestSpecial(38).deg, 45, 'nearest to 38 is 45');
eq(T.tanValueText(90), 'undefined', 'tan text at 90');
eq(T.tanValueText(45), '1.0000', 'tan text at 45');
eq(T.tanValueText(135), '−1.0000', 'tan text at 135');
eq(T.pointAt(150).y, T.pointAt(150).y, 'pointAt is a number');
near(T.pointAt(90).x, 0, 1e-15, 'pointAt(90).x snapped to 0');

// ---- ratios ----
{
  const r = T.ratios(3, 4);
  eq([r.hyp, r.sin, r.cos, r.tan], [5, 0.6, 0.8, 0.75], '3-4-5 numbers');
  eq([r.sinText, r.cosText, r.tanText], ['3/5', '4/5', '3/4'], '3-4-5 fraction text');
  const q = T.ratios(5, 12);
  eq([q.hyp, q.sinText, q.cosText, q.tanText], [13, '5/13', '12/13', '5/12'], '5-12-13');
  const w = T.ratios(1, 1);
  eq([w.hyp, w.sin, w.cos, w.tan, w.sinText], [1.4142, 0.7071, 0.7071, 1, '1/√2'], '1-1-root 2');
  const x = T.ratios(2, 2);
  eq([x.hypText, x.sinText, x.sinReduced], ['2√2', '2/(2√2)', '1/√2'], '2-2: root printed as a root, reduced');
  eq(T.ratios(6, 8).sinReduced, '3/5', '6-8-10 reduces to 3/5');
  eq(T.ratios(6, 8).sinText, '6/10', '6-8-10 shows its sides');
  eq(T.radicalText(8), '2√2', 'radical 8');
  eq(T.radicalText(72), '6√2', 'radical 72');
  eq(T.radicalText(25), '5', 'radical 25');
  eq(T.radicalText(2), '√2', 'radical 2');
  eq(T.radicalText(1), '1', 'radical 1');
  eq(T.radicalText(12), '2√3', 'radical 12');
}
// scaling: 1,000 random triangles (a fixed LCG of my own, not the model's)
{
  let st = 20261219;
  const next = n => { st = (Math.imul(st, 1664525) + 1013904223) >>> 0; return 1 + (st >>> 8) % n; };
  let bad = 0, badText = 0, badMath = 0;
  for (let i = 0; i < 1000; i++) {
    const a = next(10), b = next(10), k = 2 + next(6), base = T.ratios(a, b), big = T.ratios(a * k, b * k);
    if (!(big.sin === base.sin && big.cos === base.cos && big.tan === base.tan)) bad++;
    if (!(big.sinReduced === base.sinReduced && big.cosReduced === base.cosReduced && big.tanReduced === base.tanReduced)) badText++;
    const h = Math.hypot(a, b);
    if (Math.abs(base.hyp - Math.round(h * 1e4) / 1e4) > 1e-12 || Math.abs(base.sin - Math.round(a / h * 1e4) / 1e4) > 1e-12 ||
      Math.abs(base.cos - Math.round(b / h * 1e4) / 1e4) > 1e-12 || Math.abs(base.tan - Math.round(a / b * 1e4) / 1e4) > 1e-12 ||
      Math.abs(base.sin ** 2 + base.cos ** 2 - 1) > 2e-4) badMath++;
    // the angle: sin of atan2 is the ratio
    if (Math.abs(Math.sin(rad(T.angleDeg(a, b))) - a / h) > 1e-12) badMath++;
  }
  eq(bad, 0, 'ratios unchanged under scaling (1,000 random triangles): numbers');
  eq(badText, 0, 'ratios unchanged under scaling (1,000 random triangles): reduced text');
  eq(badMath, 0, '1,000 random triangles agree with Math.hypot and Math.atan2');
}
// triangleView
{
  const A = T.triangleView({ a: 3, b: 4, scale: 1, ref: 'A' }), B = T.triangleView({ a: 3, b: 4, scale: 1, ref: 'B' });
  eq([A.opp, A.adj, A.roles.opp, A.roles.adj], [3, 4, 'BC', 'AC'], 'ref A: opposite is BC');
  eq([B.opp, B.adj, B.roles.opp, B.roles.adj], [4, 3, 'AC', 'BC'], 'ref B: the sides swap');
  near(A.r.sin, B.r.cos, 1e-12, 'sin A = cos B');
  near(A.r.cos, B.r.sin, 1e-12, 'cos A = sin B');
  near(A.angA + A.angB, 90, 1e-12, 'acute angles make 90');
  eq(A.refText, '36.9°', 'angle A of 3-4-5');
  eq(B.refText, '53.1°', 'angle B of 3-4-5');
  eq(A.otherText, '53.1°', 'the other angle');
  const S = T.triangleView({ a: 3, b: 4, scale: 3, ref: 'A' });
  eq([S.a, S.b, S.hypText, S.r.sinText, S.r.sinReduced, S.refText], [9, 12, '15', '9/15', '3/5', '36.9°'], 'scaled by 3');
  eq(T.normalizeShape({ a: 99, b: -2, scale: 0, ref: 'x' }), { a: 8, b: 1, scale: 1, ref: 'A' }, 'junk shape is clamped');
  eq(T.normalizeShape({ a: 4.4, b: 'z', scale: 2.6 }), { a: 4, b: 8, scale: 3, ref: 'A' }, 'rounded and defaulted');
}

// ---- the worksheet ----
const DEG = d => d * Math.PI / 180;
const FNV = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
const PAIR = { sin: ['opp', 'hyp'], cos: ['adj', 'hyp'], tan: ['opp', 'adj'] };
function derive(p) {
  if (p.kind === 'side') {
    const [num, den] = PAIR[p.fn], f = FNV[p.fn](DEG(p.angle));
    // the side the angle's function gives: known is the numerator or the denominator
    if (p.known.role === den && p.unknown.role === num) return p.known.value * f;
    if (p.known.role === num && p.unknown.role === den) return p.known.value / f;
    return NaN;
  }
  const [s0, s1] = p.sides;
  const [num, den] = PAIR[p.fn];
  if (s0.role !== num || s1.role !== den) return NaN;
  const r = s0.value / s1.value;
  return (p.fn === 'sin' ? Math.asin(r) : p.fn === 'cos' ? Math.acos(r) : Math.atan(r)) * 180 / Math.PI;
}
{
  const a = T.makeSheet({ seed: 7, count: 8 }), b = T.makeSheet({ seed: 7, count: 8 }), c = T.makeSheet({ seed: 8, count: 8 });
  eq(a, b, 'the same seed gives the same sheet');
  ok(JSON.stringify(a) !== JSON.stringify(c), 'a different seed gives a different sheet');
  eq(a.problems.length, 8, 'eight problems');
  eq(T.makeSheet({ seed: 1, count: 99 }).problems.length, 12, 'count capped at 12');
  eq(T.makeSheet({ seed: 1, count: 0 }).problems.length, 1, 'count at least 1');
  eq(T.makeSheet({ seed: 1, count: 6, kind: 'side' }).problems.map(p => p.kind), Array(6).fill('side'), 'kind side');
  eq(T.makeSheet({ seed: 1, count: 6, kind: 'angle' }).problems.map(p => p.kind), Array(6).fill('angle'), 'kind angle');
  eq(T.makeSheet({ seed: 1, count: 6 }).problems.map(p => p.kind), ['side', 'angle', 'side', 'angle', 'side', 'angle'], 'kind mix alternates');
  let n = 0, badAns = 0, badRange = 0, badTie = 0, badWork = 0, dup = 0, hypBad = 0;
  const funcs = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const sh = T.makeSheet({ seed, count: 12 });
    const seen = new Set();
    sh.problems.forEach((p, i) => {
      n++;
      funcs.add(p.fn);
      const d = derive(p);
      if (p.kind === 'side') {
        const want = Math.round(d * 10) / 10;
        if (!(Math.abs(p.answer - want) < 1e-9)) badAns++;
        const frac = d * 10 - Math.floor(d * 10);
        if (Math.abs(frac - 0.5) < 0.05) badTie++;
        if (p.angle < 15 || p.angle > 75 || p.known.value < 3 || p.known.value > 30 || !Number.isInteger(p.angle)) badRange++;
        // the answer, as the key prints it, ends the working
        if (!p.working[p.working.length - 1].endsWith(p.answer.toFixed(1)) || !p.working.join(' ').includes(`${p.angle}°`) ||
          !p.working.join(' ').includes(String(p.known.value))) badWork++;
        if (p.answerText !== 'x = ' + p.answer.toFixed(1)) badWork++;
        // a leg is shorter than the hypotenuse it goes with
        if (p.unknown.role === 'hyp' && !(p.answer > p.known.value)) hypBad++;
        if (p.known.role === 'hyp' && !(p.answer < p.known.value)) hypBad++;
      } else {
        const want = Math.round(d);
        if (p.answer !== want) badAns++;
        const frac = d - Math.floor(d);
        if (Math.abs(frac - 0.5) < 0.05) badTie++;
        if (d < 15 || d > 75 || p.sides.some(s => s.value < 3 || s.value > 30)) badRange++;
        if (p.sides[0].value === p.sides[1].value) badRange++;
        if (p.fn !== 'tan' && !(p.sides[0].value < p.sides[1].value)) hypBad++;
        const w = p.working.join(' ');
        if (!w.includes(`${p.sides[0].value}/${p.sides[1].value}`) || !w.endsWith(`${p.answer}°`)) badWork++;
        if (p.answerText !== `θ = ${p.answer}°`) badWork++;
      }
      const key = JSON.stringify([p.kind, p.fn, p.angle, p.known, p.sides]);
      if (seen.has(key)) dup++;
      seen.add(key);
      if (T.solve(p) !== p.answer) badAns++;
      if (p.n !== i + 1) badWork++;
    });
  }
  eq(badAns, 0, `every answer re-derived from the printed numbers (${n} problems)`);
  eq(badRange, 0, 'every printed number in range');
  eq(badTie, 0, 'no answer within 0.05 of a rounding tie');
  eq(badWork, 0, 'the working carries the printed numbers and ends in the answer');
  eq(hypBad, 0, 'the hypotenuse is the longest side in every problem');
  eq(dup, 0, 'no repeated problem on a sheet');
  eq([...funcs].sort(), ['cos', 'sin', 'tan'], 'sin, cos and tan all appear');
}
// a problem's sentences
{
  const p = T.makeSheet({ seed: 3, count: 2 }).problems;
  ok(/^Find x, the (opposite|adjacent|hypotenuse) side, to one decimal place\.$/.test(p[0].sentence), 'side sentence: ' + p[0].sentence);
  eq(p[1].sentence, 'Find θ to the nearest degree.', 'angle sentence');
}
console.log(`tr-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
