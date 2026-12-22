/* global FuncGrapher */
// fg-core.test.mjs — the mathematics of 156 Function Families Grapher (wishlist WM01, AI-455). Pure.
//
//   node Tools/function-grapher/test/fg-core.test.mjs   (npm run test:fg-core)
//
// Expectations are typed in by hand or worked out here another way (whole-number arithmetic with BigInt, or reading the
// printed equation back and evaluating it), never read from the model. Exits 1 on any failure.
import '../../../_shared/rng.js';
import '../fg-core.js';

const F = FuncGrapher;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (failed < 40) console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const P = (family, a, h, k) => F.normalize({ family, a, h, k });
const IDS = ['linear', 'quadratic', 'abs', 'sqrt', 'cubic', 'exp'];
eq(F.FAMILIES.map(f => f.id), IDS, 'the six families');

// ---- evaluate: 9 hand values for each family ----
const HAND = {
  // y = 2(x − 1) + 3
  linear: [[2, 1, 3], [[-4, -7], [-3, -5], [-2, -3], [-1, -1], [0, 1], [1, 3], [2, 5], [3, 7], [4.5, 10]]],
  // y = −0.5(x − 2)² + 4
  quadratic: [[-0.5, 2, 4], [[-4, -14], [-2, -4], [-1, -0.5], [0, 2], [1, 3.5], [2, 4], [3, 3.5], [4, 2], [6, -4]]],
  // y = 1.5|x + 2| − 3
  abs: [[1.5, -2, -3], [[-6, 3], [-5, 1.5], [-4, 0], [-3, -1.5], [-2, -3], [-1, -1.5], [0, 0], [1, 1.5], [2, 3]]],
  // y = 2√(x + 1) − 3
  sqrt: [[2, -1, -3], [[-3, null], [-2, null], [-1.5, null], [-1, -3], [0, -1], [3, 1], [8, 3], [15, 5], [1.25, 0]]],
  // y = 0.25(x − 1)³ + 2
  cubic: [[0.25, 1, 2], [[-5, -52], [-3, -14], [-2, -4.75], [-1, 0], [0, 1.75], [1, 2], [2, 2.25], [3, 4], [5, 18]]],
  // y = 3·2^(x − 1) − 2
  exp: [[3, 1, -2], [[-3, -1.8125], [-2, -1.625], [-1, -1.25], [0, -0.5], [1, 1], [2, 4], [3, 10], [4, 22], [5, 46]]]
};
for (const id of IDS) {
  const [[a, h, k], pts] = HAND[id];
  eq(pts.length, 9, id + ': nine points');
  for (const [x, y] of pts) eq(F.evaluate(P(id, a, h, k), x), y, `${id} at x = ${x}`);
}

// ---- equationText: fixed cases ----
const EQ = [
  ['quadratic', -2, 3, 1, 'y = −2(x − 3)² + 1'], ['quadratic', 1, 0, 0, 'y = x²'], ['quadratic', -1, 0, -4, 'y = −x² − 4'],
  ['quadratic', 1, -0.5, 0, 'y = (x + 0.5)²'], ['quadratic', 0.25, 0, 2.5, 'y = 0.25x² + 2.5'],
  ['abs', 1, -4, -2, 'y = |x + 4| − 2'], ['abs', -1, 0, 0, 'y = −|x|'], ['abs', 1.75, 2, 0, 'y = 1.75|x − 2|'],
  ['exp', 1, 1, 3, 'y = 2^(x − 1) + 3'], ['exp', 1, 0, 0, 'y = 2^x'], ['exp', -1, 0, 1, 'y = −2^x + 1'], ['exp', 3, 0, 0, 'y = 3·2^x'], ['exp', -0.5, -2, -1, 'y = −0.5·2^(x + 2) − 1'],
  ['sqrt', 1, 0, 0, 'y = √x'], ['sqrt', 2, 3, -1, 'y = 2√(x − 3) − 1'], ['sqrt', -1, -1, 0, 'y = −√(x + 1)'],
  ['cubic', 1, 0, 0, 'y = x³'], ['cubic', -0.25, 2, -2, 'y = −0.25(x − 2)³ − 2'],
  ['linear', 1, 0, 0, 'y = x'], ['linear', -1, 0, 2, 'y = −x + 2'], ['linear', 2, 3, 1, 'y = 2(x − 3) + 1'], ['linear', 1, 3, 0, 'y = x − 3'], ['linear', 1, 3, 1, 'y = (x − 3) + 1'], ['linear', -1, 3, 0, 'y = −(x − 3)']
];
for (const [f, a, h, k, want] of EQ) eq(F.equationText(P(f, a, h, k)), want, `${f} ${a} ${h} ${k}`);

// ---- every printed form of every function, read back and evaluated ----
// The reader knows ordinary notation only. BAD is what a printed equation must never contain.
const BAD = /[+−]\s*[+−]|(^|[^\d./])1x|(^|[^\d.])1[(√·]|= −?1\||[+−] 0($|[^.\d])|NaN|undefined|Infinity|-|e|\^\(x\)/;
function read(text) {
  let s = text.replace(/^y = /, '').replace(/\^\(/g, '**(').replace(/\^x/g, '**x').replace(/−/g, '-').replace(/²/g, '**2').replace(/³/g, '**3').replace(/·/g, '*');
  s = s.replace(/\|([^|]*)\|/g, 'Math.abs($1)').replace(/√\(/g, 'Math.sqrt(').replace(/√x/g, 'Math.sqrt(x)');
  s = s.replace(/(\d)(?=x|\(|M)/g, '$1*').replace(/x\(/g, 'x*(').replace(/\)\(/g, ')*(');
  s = s.replace(/^-/, '-1*');                       // −x² is −(x²), and JavaScript will not take -x**2
  return new Function('x', 'return ' + s);
}
let forms = 0;
const STEP_A = []; for (let i = -20; i <= 20; i++) if (i) STEP_A.push(i / 4);
const HALVES = []; for (let i = -20; i <= 20; i++) HALVES.push(i / 2);
for (const f of IDS) for (const a of STEP_A) for (const h of HALVES) for (const k of [-10, -7.5, -1, -0.5, 0, 0.5, 1, 3, 10]) {
  const p = P(f, a, h, k), t = F.equationText(p), fn = read(t);
  let good = !BAD.test(t);
  for (const x of [-3.5, -1, 0, 0.5, 2, 9]) {
    const y = F.evaluate(p, x), z = fn(x);
    if (y === null ? !Number.isNaN(z) : Math.abs(y - z) > 1e-9 * Math.max(1, Math.abs(y))) good = false;
  }
  if (!ok(good, 'read back: ' + t)) break;
  forms++;
}
ok(forms === 6 * 40 * 41 * 9, 'every equation was read back: ' + forms);

// ---- quadratics: all 40 x 41 x 41 of them, against BigInt arithmetic ----
const sqrtBig = n => { let r = BigInt(Math.floor(Math.sqrt(Number(n)))); while (r * r > n) r--; while ((r + 1n) * (r + 1n) <= n) r++; return r * r === n ? r : null; };
const parseNum = t => { const s = t.replace(/−/g, '-'), m = s.split('/'); return m.length === 2 ? Number(m[0]) / Number(m[1]) : Number(s); };
const counts = { two: 0, approx: 0, none: 0, double: 0 };
for (const a of STEP_A) for (const h of HALVES) for (const k of HALVES) {
  const p = P('quadratic', a, h, k), st = F.standard(p), fe = F.features(p), tag = `a ${a} h ${h} k ${k}`;
  // in sixteenths: 16a, 16b, 16c as whole numbers
  const Q = BigInt(a * 4), H = BigInt(h * 2), K = BigInt(k * 2), A = 4n * Q, B = -4n * Q * H, C = Q * H * H + 8n * K;
  if (BigInt(st.a * 16) !== A || BigInt(st.b * 16) !== B || BigInt(st.c * 16) !== C) ok(false, 'standard form ' + tag);
  const fs = read(st.text);
  if (BAD.test(st.text) || [-2, 0, 1, 3.5].some(x => fs(x) !== F.evaluate(p, x))) ok(false, 'standard text ' + tag + ' ' + st.text);
  if (fe.vertex.x !== h || fe.vertex.y !== k || fe.axis.x !== h || fe.yInt.y !== Number(C) / 16) ok(false, 'features ' + tag);
  const D = B * B - 4n * A * C, r = fe.roots, fac = F.factored(p);
  if (D < 0n) { counts.none++; if (r.kind !== 'none' || fac !== null) ok(false, 'no real roots ' + tag); continue; }
  const s = sqrtBig(D);
  if (D === 0n) counts.double++; else if (s !== null) counts.two++; else counts.approx++;
  if (r.exact !== (s !== null) || r.values.length !== (D === 0n ? 1 : 2)) { ok(false, 'root kind ' + tag); continue; }
  if (r.values.length === 2 && !(r.values[0] < r.values[1])) ok(false, 'root order ' + tag);
  if (s !== null) {
    r.fracs.forEach((q, i) => {
      const n = BigInt(q.n), d = BigInt(q.d);
      if (A * n * n + B * n * d + C * d * d !== 0n || d <= 0n) ok(false, 'exact root ' + tag);
      if (Math.abs(parseNum(r.texts[i]) - q.n / q.d) > 1e-15 || r.texts[i].includes('≈')) ok(false, 'root text ' + tag + ' ' + r.texts[i]);
    });
    const ff = read(fac);
    if (BAD.test(fac) || [-2, 0, 1, 3.5].some(x => Math.abs(ff(x) - F.evaluate(p, x)) > 1e-9 * Math.max(1, Math.abs(ff(x))))) ok(false, 'factored ' + tag + ' ' + fac);
    if (Math.abs(a) !== 1 && !fac.startsWith('y = ' + F.plain(a))) ok(false, 'factored keeps a: ' + fac);
  } else {
    if (fac !== null || !r.texts.every(t => t.startsWith('≈ '))) ok(false, 'irrational ' + tag);
    r.texts.forEach((t, i) => { const v = parseNum(t.slice(2)); if (v === 0 || Math.abs(v - r.values[i]) > 0.005001) ok(false, 'approx root ' + tag + ' ' + t); });
  }
}
ok(counts.two + counts.approx + counts.none + counts.double === 40 * 41 * 41 && counts.two > 1000 && counts.approx > 1000, 'every quadratic was checked: ' + JSON.stringify(counts));

// the spec's three, and thirds
{
  const q = P('quadratic', 1, 2.5, -0.25);          // x² − 5x + 6 has k = −0.25, which is not on a half
  eq(q.k, 0, 'k is on halves: −0.25 rounds to 0');
  const on = { family: 'quadratic', a: 1, h: 2.5, k: -0.25 };
  eq(F.standard(on).text, 'y = x² − 5x + 6', 'x² − 5x + 6: standard form');
  eq(F.features(on).vertex.text, '(2.5, −0.25)', 'x² − 5x + 6: vertex');
  const r = F.roots(on); eq([r.exact, r.texts], [true, ['2', '3']], 'x² − 5x + 6: roots');
  eq(F.factored(on), 'y = (x − 2)(x − 3)', 'x² − 5x + 6: factored');
}
eq(F.features(P('quadratic', 1, 1, 2)).roots.kind, 'none', '(x − 1)² + 2 has no real roots');
eq([F.features(P('quadratic', 2, -1, -8)).roots.texts, F.factored(P('quadratic', 2, -1, -8)), F.standard(P('quadratic', 2, -1, -8)).text], [['−3', '1'], 'y = 2(x + 3)(x − 1)', 'y = 2x² + 4x − 6'], '2(x + 1)² − 8');
eq([F.roots(P('quadratic', 2.25, 0.5, -1)).texts, F.factored(P('quadratic', 2.25, 0.5, -1))], [['−1/6', '7/6'], 'y = 2.25(x + 1/6)(x − 7/6)'], 'roots in sixths are fractions');
eq(F.factored(P('quadratic', -1, 2, 4)), 'y = −x(x − 4)', 'a root at 0');
eq(F.factored(P('quadratic', 2, -2, -8)), 'y = 2x(x + 4)', 'a root at 0, on the right');
eq(F.factored(P('quadratic', -3, 1.5, 0)), 'y = −3(x − 1.5)²', 'a double root');
eq(F.factored(P('quadratic', 2, 0, 0)), 'y = 2x²', 'a double root at 0');
eq(F.roots(P('quadratic', 1, 0, -2)).texts, ['≈ −1.41', '≈ 1.41'], '√2 to two places');

// ---- the other families' features ----
{
  const s = F.features(P('sqrt', -2, 3, 1));
  eq([s.endpoint.text, s.domain, s.range, s.yInt], ['(3, 1)', 'x ≥ 3', 'y ≤ 1', null], '−2√(x − 3) + 1');
  eq(F.features(P('sqrt', 1, -4, -2)).yInt.text, '(0, 0)', '√(x + 4) − 2 meets the y-axis at 0');
  eq(F.features(P('sqrt', 1, -2, 0)).yInt.text, '(0, ≈ 1.41)', '√(x + 2)');
  const e = F.features(P('exp', -3, 0, 5));
  eq([e.asymptote.text, e.domain, e.range, e.yInt.text], ['y = 5', 'all real numbers', 'y < 5', '(0, 2)'], '−3·2^x + 5');
  eq(F.features(P('exp', 1, 1, -4)).range, 'y > −4', '2^(x − 1) − 4');
  const v = F.features(P('abs', 2, -1.5, -3));
  eq([v.vertex.text, v.axis.text, v.range, v.yInt.text, v.roots], ['(−1.5, −3)', 'x = −1.5', 'y ≥ −3', '(0, 0)', undefined], '2|x + 1.5| − 3');
  const c = F.features(P('cubic', -0.25, 0.5, 2));
  eq([c.inflection.text, c.domain, c.range, c.yInt.text], ['(0.5, 2)', 'all real numbers', 'all real numbers', '(0, 2.03125)'], '−0.25(x − 0.5)³ + 2');
  const l = P('linear', 0.25, 3, 1);
  eq([F.features(l).slope.text, F.slopeIntercept(l).text, F.features(l).yInt.text], ['0.25', 'y = 0.25x + 0.25', '(0, 0.25)'], '0.25(x − 3) + 1');
  eq(F.slopeIntercept(P('linear', -1, -2, 2)).text, 'y = −x', 'a line through the origin');
  // a flips the graph, never its axis
  for (const id of ['quadratic', 'abs']) eq([F.features(P(id, 2, 3, 1)).axis, F.features(P(id, -2, 3, 1)).axis], [{ x: 3, text: 'x = 3' }, { x: 3, text: 'x = 3' }], id + ': −a keeps the axis');
}

// ---- normalize ----
eq(F.normalize({ family: 'nope', a: 99, h: -99, k: 'x' }), { family: 'quadratic', a: 5, h: -10, k: 0 }, 'junk is clamped');
eq([0, -0, 0.1, -0.1, 0.13, NaN].map(a => F.normalize({ a }).a), [0.25, 0.25, 0.25, -0.25, 0.25, 1], 'a is never 0');
eq(F.normalize({ family: 'exp', a: 1.3, h: 1.3, k: -1.2 }), { family: 'exp', a: 1.25, h: 1.5, k: -1 }, 'on the steps');
ok(!Object.is(F.normalize({ h: -0.1 }).h, -0), 'no negative zero');

// ---- the curve ----
let curves = 0;
for (const f of IDS) for (const a of STEP_A) for (const h of [-10, -7.5, -3, 0, 0.5, 4, 9.5, 10]) for (const k of [-10, -9.5, -2, 0, 3.5, 10]) for (const limit of [10, 50]) {
  const p = P(f, a, h, k), pieces = F.sample(p, -10, 10, 400, limit), tag = `${F.equationText(p)} to ±${limit}`;
  let good = true;
  pieces.forEach(q => q.forEach((pt, i) => {
    const y = F.evaluate(p, pt.x);
    if (pt.x < -10 || pt.x > 10 || Math.abs(pt.y) > limit || y === null || Math.abs(y - pt.y) > 1e-6) good = false;
    // no spike and no jump: a step is short on the plane
    if (i && (!(pt.x > q[i - 1].x) || pt.x - q[i - 1].x > 0.12 || Math.abs(pt.y - q[i - 1].y) > (limit === 10 ? 2 : 8))) good = false;
  }));
  // each end is an edge of the window or √'s endpoint
  pieces.forEach(q => [q[0], q[q.length - 1]].forEach(e => {
    if (!(Math.abs(e.x) === 10 || Math.abs(e.y) === limit || (f === 'sqrt' && e.x === h && e.y === k))) good = false;
  }));
  // nothing visible is left out: every x whose value is inside is covered by a piece
  for (let x = -9.95; x < 10; x += 0.37) {
    const y = F.evaluate(p, x);
    if (y !== null && Math.abs(y) < limit && !pieces.some(q => q[0].x <= x && x <= q[q.length - 1].x)) good = false;
  }
  if (f === 'sqrt' && h < 10 && Math.abs(k) < limit && !(pieces[0][0].x === h && pieces[0][0].y === k)) good = false;
  if (f === 'abs' && h > -10 && h < 10 && Math.abs(k) < limit && !pieces.some(q => q.some(pt => pt.x === h && pt.y === k))) good = false;
  if (!ok(good, 'the curve of ' + tag)) break;
  curves++;
}
ok(curves === 6 * 40 * 8 * 6 * 2, 'every curve: ' + curves);
eq(F.sample(P('quadratic', 1, 0, 0), -10, 10).length, 1, 'the default limit is 50');
eq(F.sample(P('quadratic', 1, 0, 0), -10, 10)[0][0].y, 50, 'and the piece starts on it');

// ---- the table ----
eq(F.table(P('sqrt', 1, 2, 0)).map(r => r.xText + ':' + r.yText), ['−1:undefined', '0:undefined', '1:undefined', '2:0', '3:1', '4:≈ 1.41', '5:≈ 1.73'], 'centred on h, undefined left of the endpoint');
eq(F.table(P('quadratic', 0.25, 0.5, 0)).map(r => r.xText + ':' + r.yText), ['−2.5:2.25', '−1.5:1', '−0.5:0.25', '0.5:0', '1.5:0.25', '2.5:1', '3.5:2.25'], 'half steps are exact');
eq(F.table(P('cubic', 1, 0, 0), 1).map(r => r.yText), ['1', '8', '27', '64', '125', '216', '343'], 'a start of one\'s own');
eq(F.table(P('linear', 1, 0, 0), 99)[0].x, 7, 'the start is held to the range');
eq(F.valueText(2 ** -13), '≈ 0.0001', 'a small value is not 0.00');
eq([F.valueText(-0.001953125), F.valueText(5242880), F.valueText(-3620.38671968), F.valueText(null)], ['≈ −0.002', '5242880', '≈ −3620', 'undefined'], 'other values');
eq([-214.34375, 2847.65625, 475.1875].map(F.valueText), ['−214.34375', '≈ 2848', '475.1875'], 'nine characters are printed in full, ten are rounded');
let cells = 0;
for (const f of IDS) for (const a of STEP_A) for (const h of HALVES) for (const s of [-13, h - 3, 0.5, 7]) for (const r of F.table(P(f, a, h, -10), s)) {
  const good = /^(undefined|(≈ )?−?\d+(\.\d+)?)$/.test(r.yText) && (r.y === null) === (r.yText === 'undefined') && r.yText !== '−0' && (r.y === null || r.yText.includes('≈') || parseNum(r.yText) === r.y);
  if (!ok(good, `table cell ${f} ${a} ${h} at ${r.x}: ${r.yText}`)) break;
  cells++;
}
ok(cells === 6 * 40 * 41 * 4 * 7, 'every table cell: ' + cells);

// ---- the same graph ----
// Two functions are one graph exactly when they agree at more places than the family has numbers: 9 of them here.
const SPOTS = [-9, -4.5, -2, -0.5, 0, 1, 3.5, 6, 10];
const same = (p, q) => p.family === q.family && SPOTS.every(x => { const u = F.evaluate(p, x), v = F.evaluate(q, x); return u === null || v === null ? u === v : Math.abs(u - v) <= 1e-9 * Math.max(1, Math.abs(u)); });
eq([[P('linear', 2, 1, 3), P('linear', 2, 0, 1)], [P('exp', 2, 0, 1), P('exp', 1, -1, 1)], [P('exp', 1, 0.5, 0), P('exp', 1, 0, 0)], [P('exp', 1, 1, 0), P('exp', -1, 1, 0)], [P('quadratic', 1, 1, 0), P('quadratic', 1, -1, 0)], [P('quadratic', 1, 0, 0), P('abs', 1, 0, 0)]].map(([p, q]) => F.matches(p, q)), [true, true, false, false, false, false], 'matches is about the graph');
let pairs = 0, hits = 0;
for (const f of IDS) {
  const some = []; for (const a of [-3, -1, -0.5, 0.5, 1, 2, 4]) for (const h of [-3, -1, 0, 0.5, 1, 2]) for (const k of [-4, 0, 1, 2.5]) some.push(P(f, a, h, k));
  for (const p of some) for (const q of some) { pairs++; if (F.matches(p, q)) hits++; if (F.matches(p, q) !== same(p, q)) ok(false, `matches ${F.equationText(p)} and ${F.equationText(q)}`); }
}
ok(pairs === 6 * 168 * 168 && hits > 6 * 168, `matches agrees with the values on ${pairs} pairs (${hits} are one graph)`);

// ---- a near miss: hand cases at half a band of 7.5 / 27 of a unit ----
const HALF = 7.5 / 27;
eq([
  F.near(P('linear', 0.5, 0.5, 0), P('linear', 0.5, 0, 0), HALF),          // 0.25 out up and down, 0.22 across
  F.near(P('linear', 0.5, 1, 0), P('linear', 0.5, 0, 0), HALF),            // 0.45 across
  F.near(P('quadratic', 1.75, 0, 0), P('quadratic', 2, 0, 0), HALF),       // widest at the edge: 2.39 against 2.24
  F.near(P('quadratic', 0.5, 0, 0), P('quadratic', 0.75, 0, 0), HALF),     // 4.47 against 3.65
  F.near(P('quadratic', 2, 0, 0.5), P('quadratic', 2, 0, 0), HALF),        // the vertex is half a unit out
  F.near(P('quadratic', 2, 0, 0), P('quadratic', 2, 0, 0), HALF),          // a match is no near miss
  F.near(P('linear', 2, 1, 3), P('linear', 2, 0, 1), HALF),                // nor is the same graph with other numbers
  F.near(P('abs', 1, 0, 0), P('quadratic', 1, 0, 0), HALF),                // another family
  F.near(P('quadratic', 1, 0, 10), P('quadratic', 1, 0, 0), HALF)          // nothing drawn
], [true, false, true, false, false, false, false, false, false], 'near misses');

// ---- the challenge and the sheet ----
const fine = p => {
  const n = F.normalize(p), parent = P(p.family, 1, 0, 0);
  // two places to read it off the grid: a whole x with a value on halves, both on the plane
  let seen = 0; for (let x = -10; x <= 10; x++) { const y = F.evaluate(p, x); if (y !== null && Math.abs(y) <= 10 && Number.isInteger(y * 2)) seen++; }
  return JSON.stringify(n) === JSON.stringify(p) && !same(p, parent) && !F.matches(p, parent) && seen >= 2 && Math.abs(p.h) <= 6 && Math.abs(p.k) <= 6;
};
const fams = {}; let distinct = new Set();
for (let s = 1; s <= 1000; s++) {
  const t = F.challenge(s);
  if (JSON.stringify(t) !== JSON.stringify(F.challenge(s)) || !fine(t)) ok(false, 'challenge ' + s + ': ' + F.equationText(t));
  fams[t.family] = (fams[t.family] || 0) + 1; distinct.add(JSON.stringify(t));
}
ok(IDS.every(f => fams[f] > 100) && distinct.size > 500, 'a thousand targets: every family, never a parent, the same seed the same one ' + JSON.stringify(fams) + ' ' + distinct.size);
for (let s = 1; s <= 1000; s++) for (const n of [4, 6]) {
  const g = F.sheet(s, n);
  if (g.length !== n || new Set(g.map(p => p.family)).size !== n || !g.every(fine) || JSON.stringify(g) !== JSON.stringify(F.sheet(s, n))) ok(false, `sheet ${s} of ${n}`);
}
ok(true, 'a thousand sheets of 4 and of 6');
eq([F.seedOf(0), F.seedOf(12345), F.seedOf(NaN), F.seedOf(7.4)], [1, 9999, 1, 7], 'a sheet number is held to 1 to 9999');

console.log(failed ? `fg-core: ${failed} FAILED, ${passed} passed` : `fg-core: all ${passed} passed`);
process.exit(failed ? 1 : 0);
