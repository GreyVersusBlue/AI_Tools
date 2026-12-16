// gl-core.test.mjs — GeoLab, the pure side of 150 Geoboard & Area/Volume Lab (wishlist WM04 part 1, AI-396).
//
//   node Tools/geoboard-lab/test/gl-core.test.mjs   (npm run test:geoboard-core)
//
// Pins: the shoelace area equals Pick's I + B/2 - 1 (pegs counted one by one) on 2,000 random simple lattice polygons;
// the perimeter text of 11 fixed shapes (a whole number, a root, a whole number plus roots, two different roots);
// simple() rejects a bow tie, a band that touches itself, a repeated peg, pegs all in a line, two pegs, and a side that
// doubles back, and agrees with an independent segment checker on 3,000 random closed chains; canAdd() refuses what would
// cross or touch an open band; decompose() on fixed shapes (the 3-4-5 triangle, an L, a T, a plus, a house, a
// parallelogram, a trapezoid, a slanted triangle) and on random ones: the signed pieces add up to the band, and, cell
// by cell with exact fractions, the pieces cover exactly what the band covers; rectilinear (histogram) bands always split
// into rectangles alone; countCells() sums to the exact area on the random bands and gives the whole/half counts of a
// diamond and a 3-4-5 triangle. MUTANTS: each is the real kit with one rule broken, and the suite must fail it.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../gl-core.js');
const G = globalThis.GeoLab;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// a seeded generator (mulberry32): the suite never uses Math.random
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(150);
const ri = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));

// ---- an independent "do these two segments share a point" (parametric, whole numbers, no cross-product signs) ----
function segMeet(p, q, r, s) {
  const d1x = q[0] - p[0], d1y = q[1] - p[1], d2x = s[0] - r[0], d2y = s[1] - r[1];
  const den = d1x * d2y - d1y * d2x;
  if (den !== 0) {
    const tn = (r[0] - p[0]) * d2y - (r[1] - p[1]) * d2x, un = (r[0] - p[0]) * d1y - (r[1] - p[1]) * d1x;
    const lo = den > 0 ? [0, den] : [den, 0];
    return tn >= lo[0] && tn <= lo[1] && un >= lo[0] && un <= lo[1];
  }
  // parallel: they meet only if on one line and their shadows on it overlap
  if ((r[0] - p[0]) * d1y - (r[1] - p[1]) * d1x !== 0) return false;
  const k = (d1x !== 0 || d2x !== 0) ? 0 : 1;
  const a0 = Math.min(p[k], q[k]), a1 = Math.max(p[k], q[k]), b0 = Math.min(r[k], s[k]), b1 = Math.max(r[k], s[k]);
  return a0 <= b1 && b0 <= a1;
}
function indepSimple(poly) {
  const n = poly.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (poly[i][0] === poly[j][0] && poly[i][1] === poly[j][1]) return false;
  let area = 0;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area === 0) return false;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = poly[i], b = poly[(i + 1) % n], c = poly[j], d = poly[(j + 1) % n];
    if (j === i + 1 || (i === 0 && j === n - 1)) {
      // next-door sides share one peg; they may not also overlap along a line (a fold back)
      const shared = j === i + 1 ? b : a, o1 = j === i + 1 ? a : b, o2 = j === i + 1 ? d : c;
      const dx1 = shared[0] - o1[0], dy1 = shared[1] - o1[1], dx2 = o2[0] - shared[0], dy2 = o2[1] - shared[1];
      if (dx1 * dy2 - dy1 * dx2 === 0 && dx1 * dx2 + dy1 * dy2 < 0) return false;
    } else if (segMeet(a, b, c, d)) return false;
  }
  return true;
}
// a random simple lattice polygon: random distinct pegs in a random order, untangled by 2-opt (reversing the stretch
// between two meeting sides) until nothing meets; null if it will not untangle
function randomPoly(maxG) {
  const g = ri(3, maxG), k = ri(3, 9), pts = [], seen = new Set();
  let tries = 0;
  while (pts.length < k && tries++ < 200) { const p = [ri(0, g), ri(0, g)], key = p.join(','); if (!seen.has(key)) { seen.add(key); pts.push(p); } }
  if (pts.length < 3) return null;
  for (let i = pts.length - 1; i > 0; i--) { const j = ri(0, i); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  for (let round = 0; round < 60; round++) {
    let moved = false;
    const n = pts.length;
    for (let i = 0; i < n && !moved; i++) for (let j = i + 2; j < n && !moved; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segMeet(pts[i], pts[i + 1], pts[j], pts[(j + 1) % n])) {
        const seg = pts.slice(i + 1, j + 1).reverse(); pts.splice(i + 1, j - i, ...seg); moved = true;
      }
    }
    if (!moved) break;
  }
  return indepSimple(pts) ? pts : null;
}
// a rectilinear polygon from a histogram: columns of heights h[0..w-1] (all >= 1), outline walked once
function histogram(w) {
  const h = Array.from({ length: w }, () => ri(1, 6)), pts = [[0, 0], [w, 0]];
  for (let i = w - 1; i >= 0; i--) { pts.push([i + 1, h[i]]); pts.push([i, h[i]]); }
  const out = [];
  pts.forEach(p => { if (!out.length || out[out.length - 1][0] !== p[0] || out[out.length - 1][1] !== p[1]) out.push(p); });
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
}

const polys = [];
for (let guard = 0; polys.length < 2000 && guard < 60000; guard++) { const p = randomPoly(10); if (p) polys.push(p); }

// ---------------------------------------------------------------------------------------------------------------
// The checks are functions of the kit, so each mutant can be run through them.
function cellFractions(K, poly) {
  const out = {};
  K.countCells(poly).cells.forEach(c => { out[c.x + ',' + c.y] = c.n / c.d; });
  return out;
}
function piecePoly(p) { return p.kind === 'rect' ? [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1]] : p.pts; }
function sameCover(K, poly, d) {
  const want = cellFractions(K, poly), got = {};
  d.pieces.forEach(p => { const f = cellFractions(K, piecePoly(p)); Object.keys(f).forEach(k => { got[k] = (got[k] || 0) + p.sign * f[k]; }); });
  for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) if (Math.abs((want[k] || 0) - (got[k] || 0)) > 1e-9) return false;
  return true;
}

function checks(K, quiet) {
  let bad = 0;
  const e = (c, m) => { if (!c) { bad++; if (!quiet) console.log('  FAIL ' + m); } };
  const sq = [[0,0],[1,0],[1,1],[0,1]], tri345 = [[0,0],[4,0],[0,3]], L = [[0,0],[3,0],[3,1],[1,1],[1,3],[0,3]];
  // area and Pick on fixed shapes
  e(K.area2(tri345) === 12 && K.pick(tri345).twice === 12 && K.pick(tri345).B === 8 && K.pick(tri345).I === 3, '3-4-5 triangle: twice area 12, B = 8, I = 3');
  e(K.area2(L) === 10 && K.pick(L).twice === 10, 'L shape: area 5');
  e(K.area2(sq.slice().reverse()) === 2, 'the direction of the turn does not change the area');
  e(K.pickText(K.pick(tri345)) === 'A = I + B/2 − 1 = 3 + 8/2 − 1 = 6', 'Pick text for the 3-4-5 triangle');
  e(K.fmtArea(9) === '4.5' && K.fmtArea(12) === '6', 'fmtArea');
  // eleven perimeters
  const P = [
    [sq, '4'], [tri345, '12'], [[[0,0],[2,0],[2,3],[0,3]], '10'], [L, '12'],
    [[[1,0],[2,1],[1,2],[0,1]], '4√2'],
    [[[0,0],[2,0],[0,2]], '4 + 2√2'],
    [[[0,0],[3,1],[1,3]], '2√2 + 2√10'],
    [[[0,0],[4,0],[5,2],[1,2]], '8 + 2√5'],
    [[[0,0],[2,0],[1,1]], '2 + 2√2'],
    [[[0,0],[2,1],[1,2]], '√2 + 2√5'],
    [[[0,0],[7,1],[0,1]], '8 + 5√2'],
  ];
  P.forEach(([poly, want]) => e(K.perimeter(poly).text === want, `perimeter text ${JSON.stringify(poly)}: got ${K.perimeter(poly).text}, want ${want}`));
  e(Math.abs(K.perimeter([[0,0],[4,0],[5,2],[1,2]]).value - (8 + 2 * Math.sqrt(5))) < 1e-9, 'perimeter value is the sum of the side lengths');
  e(K.sideText(8) === '2√2' && K.sideText(5) === '√5' && K.sideText(25) === '5' && K.sideText(72) === '6√2' && K.sideText(1) === '1', 'sideText');
  // simple
  const rej = [
    [[[0,0],[2,2],[2,0],[0,2]], 'cross'], [[[0,0],[3,0],[3,3],[1,0],[0,3]], 'touch'], [[[0,0],[1,0],[0,0]], 'repeat'],
    [[[0,0],[1,1],[2,2]], 'flat'], [[[0,0],[2,0]], 'few'], [[[0,0],[3,0],[1,0],[1,2]], 'back'], [[[0,0],[4,0],[4,4],[2,0],[0,4]], 'touch'],
  ];
  rej.forEach(([poly, why]) => { const r = K.simple(poly); e(!r.ok && r.reason === why, `simple(${JSON.stringify(poly)}) rejects as ${why}, got ${JSON.stringify(r)}`); });
  [sq, tri345, L, [[0,0],[4,0],[5,2],[1,2]], [[0,0],[2,0],[4,0],[4,3],[0,3]]].forEach(poly => e(K.simple(poly).ok, `simple accepts ${JSON.stringify(poly)}`));
  // canAdd on an open band
  e(K.canAdd([[0,0],[2,2],[2,0]], [0,2]).reason === 'cross', 'canAdd refuses a side that crosses an earlier one');
  e(K.canAdd([[0,0],[2,0]], [0,0]).reason === 'repeat', 'canAdd refuses a peg already used');
  e(K.canAdd([[0,0],[3,0]], [1,0]).ok === false, 'canAdd refuses doubling back');
  e(K.canAdd([[0,0],[3,0],[3,3]], [0,3]).ok === true, 'canAdd accepts the fourth corner of a square');
  e(K.canAdd([[0,0],[4,0],[4,4],[2,2]], [2,0]).ok === false, 'canAdd refuses a side that would cross the first');
  // Pick against the shoelace, on the 2,000 random bands (fewer for a mutant, to keep the run short)
  const lim = quiet ? 300 : polys.length;
  for (let i = 0; i < lim; i++) if (K.pick(polys[i]).twice !== K.area2(polys[i])) { e(false, 'Pick differs from the shoelace on ' + JSON.stringify(polys[i])); break; }
  return bad;
}

function decomposeChecks(K, quiet, limit) {
  let bad = 0;
  const e = (c, m) => { if (!c) { bad++; if (!quiet) console.log('  FAIL ' + m); } };
  const fixed = {
    tri345: [[0,0],[4,0],[0,3]], L: [[0,0],[3,0],[3,1],[1,1],[1,3],[0,3]],
    T: [[0,3],[4,3],[4,2],[3,2],[3,0],[1,0],[1,2],[0,2]],
    plus: [[1,0],[2,0],[2,1],[3,1],[3,2],[2,2],[2,3],[1,3],[1,2],[0,2],[0,1],[1,1]],
    house: [[0,0],[4,0],[4,3],[2,5],[0,3]], parallelogram: [[0,0],[4,0],[5,2],[1,2]], trapezoid: [[0,0],[6,0],[4,3],[1,3]],
    slanted: [[0,0],[3,1],[1,3]], diamond: [[0,2],[2,0],[4,2],[2,4]], square: [[0,0],[3,0],[3,3],[0,3]]
  };
  Object.keys(fixed).forEach(name => {
    const poly = fixed[name], d = K.decompose(poly);
    e(d.ok, name + ' decomposes (' + (d.reason || '') + ')');
    if (!d.ok) return;
    e(d.total2 === K.area2(poly), name + ': the pieces add to the band (' + d.total2 + ' vs ' + K.area2(poly) + ')');
    e(sameCover(K, poly, d), name + ': the pieces cover exactly what the band covers');
  });
  const want = { tri345: ['½ × 3 × 4 = 6'], square: ['3 × 3 = 9'], L: ['1 × 3 = 3', '2 × 1 = 2'] };
  Object.keys(want).forEach(n => { const d = K.decompose(fixed[n]); e(d.ok && JSON.stringify(d.pieces.map(p => p.formula)) === JSON.stringify(want[n]), n + ' formulas ' + (d.pieces && JSON.stringify(d.pieces.map(p => p.formula)))); });
  const slanted = K.decompose(fixed.slanted);
  e(slanted.ok && slanted.mode === 'enclose' && slanted.pieces[0].kind === 'rect' && slanted.pieces.slice(1).every(p => p.sign === -1 && p.right), 'a slanted triangle is its box minus three right triangles');
  const house = K.decompose(fixed.house);
  e(house.ok && house.pieces.length === 2 && house.pieces[0].formula === '4 \u00D7 3 = 12' && house.pieces[1].formula === '\u00BD \u00D7 4 \u00D7 2 = 4', 'the house is a 4 by 3 rectangle and a roof triangle (base 4, height 2)');
  const para = K.decompose(fixed.parallelogram);
  e(para.ok && para.pieces.every(p => p.kind === 'rect' || p.right) && para.pieces.length === 3, 'the parallelogram is a rectangle and two right triangles');
  const rt = K.decompose([[0,0],[2,2],[0,4]]);
  e(rt.ok && rt.pieces.every(p => p.kind !== 'tri' || p.right === (p.pts.some((v, i) => { const a = p.pts[(i + 1) % 3], b = p.pts[(i + 2) % 3]; return (a[0] - v[0]) * (b[0] - v[0]) + (a[1] - v[1]) * (b[1] - v[1]) === 0; }))), 'a triangle is called right exactly when it has a right angle');
  e(rt.ok && rt.pieces.some(p => p.right), 'the right angle at (2, 2) is found');
  e(!K.decompose([[0,0],[2,2],[2,0],[0,2]]).ok, 'a self-crossing band does not decompose');
  // rectilinear bands: rectangles only, however many
  for (let i = 0; i < (quiet ? 40 : 150); i++) {
    const poly = histogram(ri(1, 6)), d = K.decompose(poly);
    e(d.ok && d.mode === 'add' && d.pieces.every(p => p.kind === 'rect') && d.total2 === K.area2(poly), 'histogram band ' + JSON.stringify(poly) + ' splits into rectangles');
    if (i < 60) e(d.ok && sameCover(K, poly, d), 'histogram band ' + JSON.stringify(poly) + ' covered exactly');
  }
  // random bands: whenever it decomposes, the signed pieces add up and cover exactly
  let done = 0, okCount = 0;
  const modes = { add: 0, enclose: 0 };
  for (const poly of polys.slice(0, limit)) {
    const d = K.decompose(poly);
    done++;
    if (d.ok) {
      okCount++; modes[d.mode]++;
      e(d.total2 === K.area2(poly), 'random band ' + JSON.stringify(poly) + ': pieces add to the band');
      if (done <= (quiet ? 120 : 500)) e(sameCover(K, poly, d), 'random band ' + JSON.stringify(poly) + ': pieces cover exactly');
    } else e(typeof d.reason === 'string' && d.reason.length > 0, 'a refusal says why');
  }
  return { bad, okCount, done, modes };
}

// ---------------------------------------------------------------------------------------------------------------
eq(polys.length, 2000, 'generated 2,000 random simple lattice polygons');
eq(checks(G, false), 0, 'the fixed checks pass on the real kit');

// ---- 2,000 random simple polygons: shoelace == Pick (pegs counted one by one) ----
{
  let pickBad = 0, simpleBad = 0, boundBad = 0;
  polys.forEach(p => {
    const pk = G.pick(p);
    if (pk.twice !== G.area2(p)) pickBad++;
    if (pk.B !== pk.boundarySum) boundBad++;
    if (!G.simple(p).ok) simpleBad++;
  });
  eq(pickBad, 0, 'Pick\'s 2I + B - 2 equals the shoelace twice-area on every random polygon');
  eq(boundBad, 0, 'B counted peg by peg equals the sum of gcds along the sides');
  eq(simpleBad, 0, 'simple() accepts every polygon the independent checker accepts');
  ok(polys.some(p => G.pick(p).I > 3) && polys.some(p => !G.isConvex(p)), 'the random set holds large and concave bands');
  // simple() against the independent checker on random closed chains (most are tangled)
  let agreeBad = 0, rejected = 0;
  for (let i = 0; i < 3000; i++) {
    const k = ri(3, 8), g = ri(2, 8), pts = [];
    for (let j = 0; j < k; j++) pts.push([ri(0, g), ri(0, g)]);
    const a = G.simple(pts).ok, b = indepSimple(pts);
    if (a !== b) { agreeBad++; if (agreeBad < 4) console.log('  disagree on ' + JSON.stringify(pts) + ': simple ' + a + ', independent ' + b); }
    if (!b) rejected++;
  }
  eq(agreeBad, 0, 'simple() and the independent checker agree on 3,000 random chains');
  ok(rejected > 500, 'many of those chains were tangled (' + rejected + ')');
}

// ---- decompose ----
const dc = decomposeChecks(G, false, 2000);
eq(dc.bad, 0, 'decompose checks pass on the real kit');
ok(dc.okCount >= 0.5 * dc.done, 'at least half the random bands decompose (' + dc.okCount + ' of ' + dc.done + '; add ' + dc.modes.add + ', enclose ' + dc.modes.enclose + ')');
ok(dc.modes.enclose > 20, 'the enclose mode is used (' + dc.modes.enclose + ')');
console.log('  decompose: ' + dc.okCount + ' of ' + dc.done + ' random bands split (add ' + dc.modes.add + ', enclose ' + dc.modes.enclose + ')');

// ---- countCells ----
{
  const diamond = G.countCells([[1,0],[2,1],[1,2],[0,1]]);
  eq([diamond.full, diamond.half, diamond.other], [0, 4, 0], 'a diamond is four half squares');
  const t = G.countCells([[0,0],[4,0],[0,3]]);
  eq([t.full, t.half], [3, 0], 'the 3-4-5 triangle covers 3 whole squares');
  eq(t.total, { n: 6, d: 1 }, 'and 6 in all');
  const sq3 = G.countCells([[0,0],[3,0],[3,3],[0,3]]);
  eq([sq3.full, sq3.half, sq3.other, sq3.total.n], [9, 0, 0, 9], 'a 3 by 3 square is 9 whole squares');
  const tri = G.countCells([[0,0],[2,0],[0,2]]);
  eq([tri.full, tri.half, tri.other], [1, 2, 0], 'the right isosceles triangle with legs 2: one whole and two half squares');
  let sumBad = 0, cellBad = 0;
  polys.slice(0, 400).forEach(p => {
    const c = G.countCells(p), a2 = G.area2(p);
    if (!(c.total.n * 2 === a2 * c.total.d)) sumBad++;
    c.cells.forEach(k => { if (!(k.n > 0 && k.n <= k.d)) cellBad++; });
  });
  eq(sumBad, 0, 'the covered parts of the squares add up to exactly the area on 400 random bands');
  eq(cellBad, 0, 'every covered part is between 0 and 1');
}

// ---------------------------------------------------------------------------------------------------------------
// MUTANTS: the kit with one rule broken. checks() and decomposeChecks() must fail every one of them.
const mutants = {
  'area ignores the closing side': K => { K.area2 = poly => { let s = 0; for (let i = 0; i < poly.length - 1; i++) s += poly[i][0] * poly[i + 1][1] - poly[i + 1][0] * poly[i][1]; return Math.abs(s); }; },
  'Pick drops the minus one': K => { const o = G.pick; K.pick = p => { const r = o(p); r.twice += 2; return r; }; },
  'Pick text says B instead of B/2': K => { K.pickText = p => 'A = I + B − 1 = ' + p.I + ' + ' + p.B + ' − 1'; },
  'perimeter does not simplify roots': K => { const o = G.perimeter; K.perimeter = p => { const r = o(p); r.text = r.text.replace('2√2', '√8'); return r; }; },
  'perimeter puts the roots first': K => { const o = G.perimeter; K.perimeter = p => { const r = o(p); r.text = r.text.split(' + ').reverse().join(' + '); return r; }; },
  'simple lets a bow tie through': K => { K.simple = () => ({ ok: true }); },
  'simple lets a touching band through': K => { const o = G.simple; K.simple = p => { const r = o(p); return r.reason === 'touch' ? { ok: true } : r; }; },
  'canAdd allows a used peg': K => { K.canAdd = () => ({ ok: true }); },
  'a triangle piece is not halved': K => { const o = G.decompose; K.decompose = p => { const d = o(p); d.pieces.forEach(x => { if (x.kind === 'tri') x.a2 *= 2; }); d.total2 = d.pieces.reduce((t, x) => t + x.sign * x.a2, 0); return d; }; },
  'enclose adds the corners': K => { const o = G.decompose; K.decompose = p => { const d = o(p); if (d.mode === 'enclose') d.pieces.forEach(x => { x.sign = 1; }); return d; }; },
  'decompose drops the last piece': K => { const o = G.decompose; K.decompose = p => { const d = o(p); if (d.ok && d.pieces.length > 1) d.pieces.pop(); return d; }; },
};
Object.keys(mutants).forEach(name => {
  const K = Object.assign({}, G);
  mutants[name](K);
  const bad = checks(K, true) + decomposeChecks(K, true, 120).bad;
  ok(bad > 0, 'MUTANT caught: ' + name);
});

console.log(`gl-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
