// smoke-plane-ineq-core.mjs — 012's plane worksheets, part 2 (M11, AI-258): Inequality, System of lines and
// System of inequalities, each with its answer key. No browser, like smoke-plane-worksheets-core.mjs.
//
//   node Tools/graph-paper-generator/test/smoke-plane-ineq-core.mjs
//
// Every answer is checked against exact arithmetic written here (BigInt fractions), not against the renderer's
// own numbers:
//   1. the parser: the forms a teacher types, both minus signs, "<=" and ">=", fractions, "y" on either side,
//      and that a lone equation, a curve or a mixed pair is not a plane problem (the expression path keeps it);
//   2. for 600 generated problems of each kind on three ranges: the generator's limits, and the key as drawn:
//      the shaded polygon is exactly the solution set inside the plane (its area equals the exact area of the
//      plane cut by the half-planes, and exact sample points inside it satisfy every inequality while points
//      outside it fail one), each boundary is dashed exactly when its sign is strict and lies on its line, and a
//      system's marked point is the exact intersection, a lattice point, labelled with its coordinates;
//   3. the student sheet shows none of the answer; typed systems with no single solution say so on the key;
//   4. the same seed gives the same problems;
//   5. carried from part 1's review: every one of the ten transformation rules comes up about one time in ten,
//      and on uneven ranges no key label of any plane type leaves its grid or touches a dot, an axis number or
//      another label, on any of the sixteen plane sizes a sheet can print.
//
// GPG_RENDER=<path> reads another copy of the renderer (the break-on-purpose runs use it).
// Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; if (fails.length < 40) console.log('  FAIL ' + label); fails.push(label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Graph Paper — plane worksheets part 2 (inequality, system, system of inequalities) with keys');

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(process.env.GPG_RENDER || path.join(here, '..', 'gpg-render.js'), 'utf8');
const sandbox = {};
new Function('global', src + '\n;return global;')(sandbox);
const R = sandbox.GraphPaperRender;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const num = s => parseFloat(String(s));
const attrs = (tag) => { const o = {}; tag.replace(/([\w-]+)="([^"]*)"/g, (m, k, v) => { o[k] = v; }); return o; };
const tagsOf = (svg, name) => (svg.match(new RegExp('<' + name + '\\b[^>]*>', 'g')) || []).map(attrs);
const textsOf = (svg) => {
  const out = []; const re = /<text\b([^>]*)>([^<]*)<\/text>/g; let m;
  while ((m = re.exec(svg))) out.push(Object.assign(attrs(m[1]), { text: m[2].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>') }));
  return out;
};
const PLOT = '#c43a2f';

/* ── exact fractions ──────────────────────────────────────────────────── */
const babs = v => (v < 0n ? -v : v);
const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a || 1n; };
class Q {
  constructor(n, d = 1n) { n = BigInt(n); d = BigInt(d); if (d < 0n) { n = -n; d = -d; } const g = bgcd(n, d); this.n = n / g; this.d = d / g; }
  add(o) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return new Q(this.n * o.n, this.d * o.d); }
  div(o) { return new Q(this.n * o.d, this.d * o.n); }
  sign() { return this.n > 0n ? 1 : this.n < 0n ? -1 : 0; }
  cmp(o) { return this.sub(o).sign(); }
  val() { return Number(this.n) / Number(this.d); }
  str() { return this.d === 1n ? String(this.n) : `${this.n}/${this.d}`; }
}
const q = (n, d) => new Q(n, d);
// a double, exactly, as a fraction (every finite double is a binary fraction)
function qOfDouble(x) {
  if (!isFinite(x)) throw new Error('not finite');
  let d = 1n;
  while (!Number.isInteger(x)) { x *= 2; d *= 2n; }
  return new Q(BigInt(x), d);
}

/* ── an independent reader of the generated text ──────────────────────── */
// "y > -2x - 1", "y ≤ 3", "x ≥ 2", "y = x + 4" -> { op, vertical, m: Q, b: Q } | { op, vertical: true, c: Q }
function readRel(t) {
  let m;
  if ((m = /^x (<|>|≤|≥|=) (-?\d+)$/.exec(t))) return { op: m[1], vertical: true, c: q(m[2]) };
  if ((m = /^y (<|>|≤|≥|=) (-?)(\d*)x(?: ([+-]) (\d+))?$/.exec(t))) {
    const k = BigInt(m[3] || '1') * (m[2] ? -1n : 1n);
    const b = m[4] ? BigInt(m[5]) * (m[4] === '-' ? -1n : 1n) : 0n;
    return { op: m[1], vertical: false, m: q(k), b: q(b) };
  }
  if ((m = /^y (<|>|≤|≥|=) (-?\d+)$/.exec(t))) return { op: m[1], vertical: false, m: q(0), b: q(m[2]) };
  return null;
}
// the signed value whose sign the relation tests: y - (m x + b), or x - c
const lhs = (rel, x, y) => (rel.vertical ? x.sub(rel.c) : y.sub(rel.m.mul(x).add(rel.b)));
const sat = (rel, x, y) => {
  const s = lhs(rel, x, y).sign();
  return { '<': s < 0, '>': s > 0, '≤': s <= 0, '≥': s >= 0, '=': s === 0 }[rel.op];
};
// closed half-plane, exactly: keep the side the relation allows (boundary included)
function clipExact(poly, rel) {
  const want = (rel.op === '<' || rel.op === '≤') ? -1 : 1;
  const f = p => lhs(rel, p[0], p[1]).mul(q(want));
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i], prev = poly[(i + poly.length - 1) % poly.length];
    const fc = f(cur), fp = f(prev);
    const cut = () => { const t = fp.div(fp.sub(fc)); return [prev[0].add(cur[0].sub(prev[0]).mul(t)), prev[1].add(cur[1].sub(prev[1]).mul(t))]; };
    if (fc.sign() >= 0) { if (fp.sign() < 0) out.push(cut()); out.push(cur); } else if (fp.sign() >= 0) out.push(cut());
  }
  return out;
}
const areaExact = poly => {
  let s = q(0);
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s = s.add(a[0].mul(b[1]).sub(b[0].mul(a[1]))); }
  return s.sign() < 0 ? q(0).sub(s).div(q(2)) : s.div(q(2));
};
const areaF = poly => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
// is (x, y) inside the polygon by more than eps (positive), outside by more than eps (negative), or near its edge (0)
function insideBy(poly, x, y, eps) {
  let inside = false, dmin = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    const dx = xj - xi, dy = yj - yi, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / L)) : 0;
    dmin = Math.min(dmin, Math.hypot(x - (xi + t * dx), y - (yi + t * dy)));
  }
  if (dmin <= eps) return 0;
  return inside ? 1 : -1;
}

const RANGES = [
  { name: 'default −10..10', o: { quadrants: 'four', xMin: -10, xMax: 10, yMin: -10, yMax: 10 } },
  { name: '−6..6', o: { quadrants: 'four', xMin: -6, xMax: 6, yMin: -6, yMax: 6 } },
  { name: 'first quadrant 0..10', o: { quadrants: 'first', xMin: -10, xMax: 10, yMin: -10, yMax: 10 } }
];
const PLANE = { interval: 1, labelEvery: 5 };
const lo = o => ({ x: o.quadrants === 'first' ? 0 : o.xMin, y: o.quadrants === 'first' ? 0 : o.yMin });

/* ── 1. the parser ────────────────────────────────────────────────────── */
console.log('1. parser');
{
  const P = (t, type = 'custom') => R.parseWorksheetProblem(type, t);
  const a = P('y > 2x − 1'), b = P('y>2x-1');
  eq(a && a.kind, 'inequality', '"y > 2x − 1" is an inequality');
  eq(a && a.caption, ['Graph: y > 2x - 1', 'Shade the solutions.'], 'its caption, a typed "−" printed as "-" like the axis numbers');
  eq(b && b.caption, a && a.caption, '"−" and "-", spaces or none, read and print the same');
  eq(P('y <= -x + 3').caption[0], 'Graph: y ≤ -x + 3', '"<=" is printed "≤"');
  eq(P('y >= 3').caption[0], 'Graph: y ≥ 3', '">=" is printed "≥"');
  const rel = t => { const r = R.parseRelation(t); return r && [r.op, r.vertical, r.vertical ? r.c : r.m, r.vertical ? null : r.b].map(v => (v && v.n !== undefined ? `${v.n}/${v.d}` : v)); };
  eq(rel('2y > 4x − 2'), ['>', false, '2/1', '-1/1'], '"2y > 4x − 2" is y > 2x − 1');
  eq(rel('-y < x'), ['>', false, '-1/1', '0/1'], '"-y < x" turns its sign over: y > −x');
  eq(rel('1/2x - 3 < y'), ['>', false, '1/2', '-3/1'], '"y" on the right, and a fraction coefficient');
  eq(rel('y ≥ (1/2)x + 0.5'), ['≥', false, '1/2', '1/2'], '"(1/2)x" and a decimal');
  eq(rel('x ≥ 2'), ['≥', true, '2/1', null], '"x ≥ 2" is a vertical boundary');
  eq(rel('-x > 2'), ['<', true, '-2/1', null], '"-x > 2" is x < −2');
  eq(rel('3 > x'), ['<', true, '3/1', null], '"3 > x" is x < 3');
  eq(P('Graph: y < 4').kind, 'inequality', 'a leading "Graph:" is read past');
  for (const t of ['y = 2x + 3', 'y = x^2 - 4', 'f(x) = 2x', '2(x + 1)', 'x(x+2)', 'y > x^2', 'y > 2x - 1 and y = x', 'y > x and y < 1 and x > 0',
    '0 < 1', 'y > 2xx', 'y > 2 3x', 'y >> x', 'y > x +', '']) {
    eq(P(t), null, `"${t}" is not a part 2 plane problem (the expression path keeps it)`);
  }
  const s = P('y = 2x − 1 and y = −x + 5');
  eq(s && s.kind, 'system', 'two equations joined by "and" are a system');
  eq(s && s.caption, ['Graph: y = 2x - 1 and y = -x + 5', 'Mark and name the solution.'], 'the system caption');
  const pt = s && s.keyMarks.find(m => m.kind === 'point');
  eq(pt && [pt.x, pt.y, pt.coordText], [2, 3, '(2, 3)'], 'its key marks (2, 3)');
  const frac = P('y = x and y = -2x + 1');
  eq(frac.keyMarks.find(m => m.kind === 'point').coordText, '(1/3, 1/3)', 'a typed system with a fractional solution names it exactly');
  const par = P('y = x and y = x + 1');
  ok(par && !par.keyMarks.some(m => m.kind === 'point'), 'parallel lines: no point on the key');
  eq(par && par.keyCaption && par.keyCaption[1], 'Parallel lines: no solution.', 'and the key says so');
  eq(par && par.caption[1], 'Mark and name the solution.', 'while the student caption gives nothing away');
  eq(P('y = 2x + 2 and 2y = 4x + 4').keyCaption[1], 'The same line: every point on it is a solution.', 'the same line twice');
  eq(P('x = 2 and x = 3').keyCaption[1], 'Parallel lines: no solution.', 'two vertical lines');
  const v = P('x = 2 and y = -x + 1');
  eq(v.keyMarks.find(m => m.kind === 'point').coordText, '(2, -1)', 'a vertical and a slanted line cross where they should');
  eq(P('y > x and y < x - 2').keyCaption[1], 'No solution: the two regions do not overlap.', 'two inequalities with no overlap say so on the key');
  eq(P('y > x and y < x + 2').keyCaption, undefined, 'a parallel pair that does overlap shades its strip and needs no note');
  {
    const off = R.renderWorksheet({ orientation: 'portrait', copies: 1, problems: ['y = x and y = -x + 30'], problemType: 'system', showAnswer: true, quadrants: 'four', xMin: -10, xMax: 10, yMin: -10, yMax: 10, interval: 1, labelEvery: 5 });
    ok(textsOf(off.svg).some(x => x.text === 'Solution: (15, 15), off this plane.'), 'a typed system crossing off the plane names its solution in the key caption');
    const offS = R.renderWorksheet({ orientation: 'portrait', copies: 1, problems: ['y = x and y = -x + 30'], problemType: 'system', showAnswer: false, quadrants: 'four', xMin: -10, xMax: 10, yMin: -10, yMax: 10, interval: 1, labelEvery: 5 });
    ok(!textsOf(offS.svg).some(x => /15/.test(x.text) && !/^1\)/.test(x.text)), 'and the student sheet does not');
  }
  const si = P('y > 2x − 1 and y ≤ −x + 5');
  eq(si && si.kind, 'system-ineq', 'two inequalities joined by "and" are a system of inequalities');
  eq(si && si.caption, ['Graph: y > 2x - 1 and y ≤ -x + 5', 'Shade the solutions to both.'], 'its caption');
  eq(si.keyMarks.filter(m => m.kind === 'line').map(m => m.dashed), [true, false], 'its boundaries: the strict one dashed, the other solid');
}

/* ── 2. generated problems against the exact checker ─────────────────── */
console.log('2. generated problems and their keys, exactly');
const N = 600;
for (const { name: rname, o } of RANGES) {
  const L = lo(o);
  const rect = [[q(L.x), q(L.y)], [q(o.xMax), q(L.y)], [q(o.xMax), q(o.yMax)], [q(L.x), q(o.yMax)]];
  const rectArea = (o.xMax - L.x) * (o.yMax - L.y);
  const rng = mulberry32(rname.length * 104729 + 7);
  const bad = { form: 0, lim: 0, dash: 0, onLine: 0, area: 0, inside: 0, outside: 0, near: 0, point: 0, label: 0, student: 0 };
  const seen = { vertical: 0, horizontal: 0, ops: new Set(), slopes: new Set() };
  const showBad = (k, t, why) => { bad[k]++; if (bad[k] <= 2) console.log(`    ${rname} ${k}: ${t} — ${why}`); };
  for (const type of ['inequality', 'system', 'system-ineq']) {
    for (let i = 0; i < N; i++) {
      const t = R.generateProblem(type, o, rng);
      const pieces = t.split(' and ');
      const rels = pieces.map(readRel);
      if (rels.some(r => !r) || pieces.length !== (type === 'inequality' ? 1 : 2)) { showBad('form', t, 'not in the generated form'); continue; }
      if (type === 'system' ? rels.some(r => r.op !== '=') : rels.some(r => r.op === '=')) { showBad('form', t, 'wrong signs'); continue; }
      // the generator's limits
      for (const r of rels) {
        seen.ops.add(r.op);
        if (r.vertical) {
          seen.vertical++;
          if (type !== 'inequality' || r.c.cmp(q(L.x)) <= 0 || r.c.cmp(q(o.xMax)) >= 0 || babs(r.c.n) > 5n) showBad('lim', t, 'vertical boundary out of its limits');
        } else {
          if (r.m.sign() === 0) seen.horizontal++;
          seen.slopes.add(r.m.str());
          if (r.m.d !== 1n || babs(r.m.n) > 3n || r.b.d !== 1n) showBad('lim', t, 'slope or intercept not a whole number in range');
          if (type === 'inequality' && babs(r.b.n) > 5n) showBad('lim', t, 'intercept past ±5');
          if (type !== 'inequality' && (r.m.sign() === 0 || babs(r.b.n) > 8n)) showBad('lim', t, 'system slope 0 or intercept past ±8');
        }
      }
      const parsed = R.parseWorksheetProblem(type, t);
      const ws = R.renderWorksheet(Object.assign({ orientation: 'portrait', copies: 1, problems: [t], problemType: type, showAnswer: true }, o, PLANE));
      const stu = R.renderWorksheet(Object.assign({ orientation: 'portrait', copies: 1, problems: [t], problemType: type, showAnswer: false }, o, PLANE));
      const cell = ws.cells[0];
      const F = R.planeFrame(Object.assign({}, o, PLANE), cell.plane.x, cell.plane.y, cell.plane.w, cell.plane.h);
      const fromX = X => (X - F.gridBox.x) / F.scale + F.xMin, fromY = Y => F.yMax - (Y - F.gridBox.y) / F.scale;
      // the student sheet: no shading, no boundary, no answer point
      if (tagsOf(stu.svg, 'polygon').length || /gpg-boundary/.test(stu.svg) || tagsOf(stu.svg, 'circle').length ||
          textsOf(stu.svg).some(x => x.class === 'gpg-mark')) showBad('student', t, 'the student sheet shows part of the answer');
      // each boundary: drawn once, on its line, dashed exactly when strict
      const lines = tagsOf(ws.svg, 'line').filter(l => l.class === 'gpg-boundary');
      if (lines.length !== rels.length) { showBad('onLine', t, `${lines.length} boundaries drawn`); continue; }
      rels.forEach((r, k) => {
        const l = lines[k];
        const strict = r.op === '<' || r.op === '>';
        if (!!l['stroke-dasharray'] !== strict || l.stroke !== PLOT) showBad('dash', t, `boundary ${k + 1} dashed=${!!l['stroke-dasharray']} for "${r.op}"`);
        for (const [X, Y] of [[num(l.x1), num(l.y1)], [num(l.x2), num(l.y2)]]) {
          const x = fromX(X), y = fromY(Y);
          const off = r.vertical ? Math.abs(x - r.c.val()) : Math.abs(y - (r.m.val() * x + r.b.val()));
          const onEdge = Math.min(Math.abs(x - L.x), Math.abs(x - o.xMax), Math.abs(y - L.y), Math.abs(y - o.yMax));
          if (off > 2e-3 || onEdge > 2e-3) showBad('onLine', t, `boundary ${k + 1} end (${x.toFixed(4)}, ${y.toFixed(4)}) is not on its line at the plane's edge`);
        }
        // and its length inside the plane is at least 4 units
        const len = Math.hypot(fromX(num(l.x2)) - fromX(num(l.x1)), fromY(num(l.y2)) - fromY(num(l.y1)));
        if (len < 4 - 1e-3) showBad('lim', t, `boundary ${k + 1} crosses only ${len.toFixed(2)} units of the plane`);
      });
      if (type === 'system') {
        // the exact intersection, a lattice point strictly inside, marked and named
        const [r1, r2] = rels;
        const x = r2.b.sub(r1.b).div(r1.m.sub(r2.m)), y = r1.m.mul(x).add(r1.b);
        if (x.d !== 1n || y.d !== 1n || !sat(r1, x, y) || !sat(r2, x, y) || x.cmp(q(L.x)) <= 0 || x.cmp(q(o.xMax)) >= 0 || y.cmp(q(L.y)) <= 0 || y.cmp(q(o.yMax)) >= 0) {
          showBad('point', t, `intersection (${x.str()}, ${y.str()}) is not a lattice point strictly inside`); continue;
        }
        const dots = tagsOf(ws.svg, 'circle');
        if (dots.length !== 1 || Math.abs(num(dots[0].cx) - F.toSvgX(x.val())) > 1e-4 || Math.abs(num(dots[0].cy) - F.toSvgY(y.val())) > 1e-4 || dots[0].fill !== PLOT) {
          showBad('point', t, 'the dot is not at the intersection');
        }
        const labels = textsOf(ws.svg).filter(z => z.class === 'gpg-mark').map(z => z.text);
        if (labels.join('|') !== `(${x.str()}, ${y.str()})`) showBad('label', t, `label ${labels.join('|')}`);
        if (tagsOf(ws.svg, 'polygon').length) showBad('area', t, 'a system of equations shades something');
        continue;
      }
      // the shaded region: exactly the plane cut by every half-plane
      const shades = tagsOf(ws.svg, 'polygon').filter(p => p.fill === '#888');
      if (shades.length !== 1) { showBad('area', t, `${shades.length} shaded polygons`); continue; }
      const svgPoly = shades[0].points.trim().split(/\s+/).map(pr => pr.split(',').map(Number)).map(([X, Y]) => [fromX(X), fromY(Y)]);
      let exact = rect;
      for (const r of rels) exact = clipExact(exact, r);
      const wantArea = areaExact(exact).val();
      // the renderer's own float polygon, clipped to the plane as marksSvg clips it
      const shadeMark = parsed.keyMarks.find(m => m.kind === 'shade');
      const fPoly = R.clipPolygonToRect(shadeMark.pts, L.x, o.xMax, L.y, o.yMax);
      if (Math.abs(areaF(fPoly) - wantArea) > 1e-6 || Math.abs(areaF(svgPoly) - wantArea) > 0.02) {
        showBad('area', t, `shaded area ${areaF(fPoly)} (drawn ${areaF(svgPoly).toFixed(3)}) vs exact ${wantArea}`);
      }
      if (wantArea <= 0 || wantArea >= rectArea) showBad('area', t, `the solution set covers ${wantArea} of ${rectArea}: nothing to tell apart`);
      // exact sample points: inside the drawn region they satisfy every inequality, outside it they fail one
      for (let s = 0; s < 60; s++) {
        const x = q(BigInt(Math.floor(rng() * (o.xMax - L.x) * 64)) + BigInt(L.x * 64), 64n);
        const y = q(BigInt(Math.floor(rng() * (o.yMax - L.y) * 64)) + BigInt(L.y * 64), 64n);
        const where = insideBy(fPoly, x.val(), y.val(), 1e-9);
        const all = rels.every(r => sat(r, x, y));
        if (where > 0 && !all) showBad('inside', t, `(${x.str()}, ${y.str()}) is shaded but fails`);
        if (where < 0 && all) showBad('outside', t, `(${x.str()}, ${y.str()}) is not shaded but satisfies`);
      }
      // just either side of each boundary, at its midpoint inside the plane: 1/1000 of a unit off the line
      rels.forEach((r, k) => {
        const l = lines[k];
        const mx = (fromX(num(l.x1)) + fromX(num(l.x2))) / 2, my = (fromY(num(l.y1)) + fromY(num(l.y2))) / 2;
        // the point of the line nearest the drawn midpoint, exactly
        const px = r.vertical ? r.c : qOfDouble(Math.round(mx * 64) / 64);
        const py = r.vertical ? qOfDouble(Math.round(my * 64) / 64) : r.m.mul(px).add(r.b);
        const e = q(1, 1000);
        for (const sgn of [1, -1]) {
          const x = r.vertical ? px.add(e.mul(q(sgn))) : px, y = r.vertical ? py : py.add(e.mul(q(sgn)));
          if (x.cmp(q(L.x)) <= 0 || x.cmp(q(o.xMax)) >= 0 || y.cmp(q(L.y)) <= 0 || y.cmp(q(o.yMax)) >= 0) continue;
          const where = insideBy(fPoly, x.val(), y.val(), 1e-7);
          const all = rels.every(rr => sat(rr, x, y));
          if ((where > 0 && !all) || (where < 0 && all)) showBad('near', t, `just off boundary ${k + 1}: (${x.val().toFixed(4)}, ${y.val().toFixed(4)}) shaded=${where > 0} solution=${all}`);
        }
      });
    }
  }
  eq(bad, { form: 0, lim: 0, dash: 0, onLine: 0, area: 0, inside: 0, outside: 0, near: 0, point: 0, label: 0, student: 0 },
    `${rname}: ${N} of each kind — in form, within the generator's limits, and every key exactly right`);
  eq([...seen.ops].sort(), ['<', '=', '>', '≤', '≥'].sort(), `${rname}: every sign comes up`);
  if (o.xMax === 10 && o.quadrants === 'four') {
    ok(seen.vertical > N / 8 * 0.6 && seen.vertical < N / 8 * 1.4, `${rname}: about one inequality in eight has a vertical boundary (${seen.vertical} of ${N})`);
    ok(seen.horizontal > N / 8 * 0.6 && seen.horizontal < N / 8 * 1.4, `${rname}: about one in eight a horizontal one (${seen.horizontal} of ${N})`);
    eq([...seen.slopes].map(Number).sort((a, b) => a - b), [-3, -2, -1, 0, 1, 2, 3], `${rname}: every slope from −3 to 3 comes up`);
  }
}

/* ── 3. student and key sheets at every layout ───────────────────────── */
console.log('3. sheets at every layout');
{
  const rng = mulberry32(99);
  let bad = 0, sheets = 0;
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const copies of [1, 2, 4, 6]) for (const orientation of ['portrait', 'landscape']) for (const type of ['inequality', 'system', 'system-ineq']) {
    for (let s = 0; s < 10; s++) {
      const problems = Array.from({ length: copies }, () => R.generateProblem(type, RANGES[0].o, rng));
      const header = s % 2 ? { title: 'Inequalities', showName: true, showDate: true } : null;
      const key = R.renderWorksheet(Object.assign({ orientation, copies, problems, problemType: type, showAnswer: true, header }, RANGES[0].o, PLANE));
      sheets++;
      if (key.plottedCount !== copies) { bad++; console.log(`    ${type} x${copies}: plottedCount ${key.plottedCount}`); }
      key.cells.forEach((cell, ci) => {
        const labels = [], axis = [];
        const marks = R.parseWorksheetProblem(type, problems[ci]).keyMarks;
        const o = Object.assign({}, RANGES[0].o, PLANE, { marks, markLabelsOut: labels, axisBoxesOut: axis });
        R.onePlaneSvg(o, cell.plane.x, cell.plane.y, cell.plane.w, cell.plane.h);
        const F = R.planeFrame(o, cell.plane.x, cell.plane.y, cell.plane.w, cell.plane.h), g = F.gridBox;
        labels.forEach(l => {
          const b = l.box;
          if (b.x < g.x - 1e-6 || b.y < g.y - 1e-6 || b.x + b.w > g.x + g.w + 1e-6 || b.y + b.h > g.y + g.h + 1e-6 || axis.some(a => over(b, a))) {
            bad++; console.log(`    ${type} x${copies} ${orientation}: "${l.text}" leaves its grid or sits on an axis number`);
          }
        });
      });
    }
  }
  eq(bad, 0, `${sheets} key sheets: every plane plotted, every label inside its grid and off the axis numbers`);
}

/* ── 4. seeds ─────────────────────────────────────────────────────────── */
console.log('4. seeds');
for (const type of ['inequality', 'system', 'system-ineq']) {
  const a = [], b = [];
  const r1 = mulberry32(42), r2 = mulberry32(42);
  for (let i = 0; i < 20; i++) { a.push(R.generateProblem(type, RANGES[0].o, r1)); b.push(R.generateProblem(type, RANGES[0].o, r2)); }
  eq(a, b, `${type}: the same seed gives the same twenty problems`);
  ok(new Set(a).size > 15, `${type}: and they differ from one another`);
  ok(typeof R.generateProblem(type, RANGES[0].o) === 'string', `${type}: Math.random is the default`);
}
eq(Array.from(R.PLANE_TYPES), ['points', 'name', 'transform', 'inequality', 'system', 'system-ineq'], 'PLANE_TYPES lists the six plane worksheets');

/* ── 5. carried from part 1's review ─────────────────────────────────── */
console.log('5. transformation rule frequency, and labels on uneven ranges');
{
  const rng = mulberry32(5150);
  const counts = {};
  for (let i = 0; i < 2000; i++) {
    const k = R.generateProblem('transform', RANGES[0].o, rng).split('; ')[1].replace(/^translate .*/, 'translate');
    counts[k] = (counts[k] || 0) + 1;
  }
  eq(Object.keys(counts).length, 10, 'all ten rules come up on the default range');
  for (const [k, c] of Object.entries(counts)) ok(c >= 140 && c <= 260, `"${k}" comes up about one time in ten (${c} of 2,000)`);
}
{
  const UNEVEN = [
    { quadrants: 'four', xMin: -10, xMax: 10, yMin: -4, yMax: 6 },
    { quadrants: 'four', xMin: -3, xMax: 12, yMin: -2, yMax: 12 },
    { quadrants: 'four', xMin: -12, xMax: 4, yMin: -8, yMax: 8 },
    { quadrants: 'first', xMin: -10, xMax: 12, yMin: -10, yMax: 8 }
  ];
  const rng = mulberry32(31337);
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const geos = [];
  for (const copies of [1, 2, 4, 6]) for (const orientation of ['portrait', 'landscape']) for (const header of [null, { title: 'T' }]) {
    geos.push(R.renderWorksheet({ orientation, copies, problems: ['A(1, 1)'], problemType: 'points', header, quadrants: 'four', xMin: -1, xMax: 1, yMin: -1, yMax: 1, interval: 1, labelEvery: 5 }).cells[0].plane);
  }
  let bad = 0, labelled = 0;
  for (const range of UNEVEN) for (const type of ['points', 'name', 'transform', 'system']) {
    for (let s = 0; s < 12; s++) {
      const t = R.generateProblem(type, range, rng);
      const p = R.parseWorksheetProblem(type, t);
      for (const marks of [p.keyMarks, p.studentMarks]) for (const pr of geos) {
        const labels = [], axis = [];
        const o = Object.assign({}, range, PLANE, { marks, markLabelsOut: labels, axisBoxesOut: axis });
        R.onePlaneSvg(o, pr.x, pr.y, pr.w, pr.h);
        const F = R.planeFrame(o, pr.x, pr.y, pr.w, pr.h), g = F.gridBox;
        const dotR = (pr.w < 4 ? 0.1 : 0.14) < 0.12 ? 0.04 : 0.05;
        const dots = marks.filter(m => m.kind === 'point' && m.x >= F.xMin && m.x <= F.xMax && m.y >= F.yMin && m.y <= F.yMax)
          .map(m => ({ x: F.toSvgX(m.x) - dotR, y: F.toSvgY(m.y) - dotR, w: 2 * dotR, h: 2 * dotR }));
        labels.forEach((l, i) => {
          labelled++;
          const b = l.box;
          const inside = b.x >= g.x - 1e-6 && b.y >= g.y - 1e-6 && b.x + b.w <= g.x + g.w + 1e-6 && b.y + b.h <= g.y + g.h + 1e-6;
          const hit = labels.some((m, j) => j !== i && over(b, m.box)) || axis.some(a => over(b, a)) || dots.some(d => over(b, d));
          if (!inside || hit) { bad++; if (bad <= 4) console.log(`    ${type} ${JSON.stringify(range)} ${pr.w.toFixed(2)}x${pr.h.toFixed(2)}: "${l.text}" ${inside ? 'touches a dot, an axis number or a label' : 'leaves its grid'} — ${t}`); }
        });
      }
    }
  }
  eq(bad, 0, `uneven ranges: ${labelled} labels on 16 plane sizes, every one inside its grid and clear of every dot, axis number and label`);
}

/* ── 6. AI-302: a System of lines key's label stays off the lines ───────── */
console.log('6. a system key\'s solution label keeps off the two lines');
{
  const RANGES = [
    { quadrants: 'four', xMin: -10, xMax: 10, yMin: -10, yMax: 10 }, { quadrants: 'four', xMin: -6, xMax: 12, yMin: -4, yMax: 10 },
    { quadrants: 'four', xMin: -12, xMax: 5, yMin: -8, yMax: 9 }, { quadrants: 'first', xMin: 0, xMax: 10, yMin: 0, yMax: 10 }
  ];
  let n = 0, onLine = 0;
  RANGES.forEach((rs, ri) => {
    const opts = Object.assign({ interval: 1, labelEvery: 5 }, rs), rng = mulberry32(11 + ri);
    for (let i = 0; i < 150; i++) {
      const p = R.parseWorksheetProblem('custom', R.generateProblem('system', opts, rng));
      if (!p) continue;
      const labs = [];
      R.onePlaneSvg(Object.assign({}, opts, { marks: p.keyMarks, markLabelsOut: labs }), 0.5, 0.5, 6, 6);
      const F = R.planeFrame(opts, 0.5, 0.5, 6, 6); n++;
      let hit = false;
      for (const l of labs) for (const m of p.keyMarks) {
        if (m.kind !== 'line' || !isFinite(m.a)) continue;
        const seg = R.clipLineToRect(m.a, m.b, m.c, F.xMin, F.xMax, F.yMin, F.yMax);
        if (!seg) continue;
        for (let k = 0; k <= 200; k++) {
          const x = F.toSvgX(seg[0][0] + (seg[1][0] - seg[0][0]) * k / 200), y = F.toSvgY(seg[0][1] + (seg[1][1] - seg[0][1]) * k / 200);
          if (x > l.box.x && x < l.box.x + l.box.w && y > l.box.y && y < l.box.y + l.box.h) hit = true;
        }
      }
      if (hit) onLine++;
    }
  });
  // before AI-302 about a third (36%) of the keys had the label on a line; the outer ring of spots took that to about 1%
  ok(n >= 500 && onLine / n <= 0.04, `${onLine} of ${n} system keys have the solution label on a line (4% or fewer; it was 36%)`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.slice(0, 40).join('\n')); process.exit(1); }
