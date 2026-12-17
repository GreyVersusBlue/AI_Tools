// gl-core.test.mjs — GeoLab, the pure side of 150 Geoboard & Area/Volume Lab (wishlist WM04 part 1, AI-396; part 2, nets, AI-400).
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
// diamond and a 3-4-5 triangle. VOLUME (part 3, AI-403): iso pins 6 points; for every size 1..10 the cube count is l*w*h and the layers on
// give l*w*s; the visible cubes are found independently; the faces drawn are the visible ones, never overlap and tile the outline; the
// seeded count-the-cubes sheet repeats for the same seed, differs across seeds, keeps sizes where a cube prints a quarter inch or more. NETS (part 2): for each of the six solids, on 25-40 sets of sizes each, every face's area
// summed (exactly, as a whole part plus a coefficient of π or a root) equals the textbook surface-area formula worked out
// separately AND a floating-point formula written here; each face's area equals its drawn shape's area by the shoelace
// (so a triangular face has its true slant height) or πr²; the net closes up (foldCheck: every edge has its partner in the
// reverse direction, equal length, V - E + F = 2) and no two faces overlap; the cylinder is a rectangle 2πr wide with two
// circles touching it; π and roots are never shown as exact decimals ("48π ≈ 150.80"); bad inputs are refused with a
// reason; fixed texts for each solid. MUTANTS: each is the real kit with one rule broken, and the suite must fail it.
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
// NETS: part 2
const SQ3 = Math.sqrt(3), PI = Math.PI;
const NET_SIZES = {
  prism: R => ({ l: ri(1, 20), w: ri(1, 20), h: ri(1, 20) }),
  cube: R => ({ s: ri(1, 20) }),
  triprism: R => ({ a: ri(1, 20), b: ri(1, 20), L: ri(1, 20) }),
  sqpyr: R => { const s = ri(1, 20); return { s, sl: ri(Math.floor(s / 2) + 1, 20) }; },
  tripyr: R => { const s = ri(1, 20), lo = Math.ceil(s / (2 * SQ3)) + 1; return { s, sl: ri(Math.min(lo, 20), 20) }; },
  cyl: R => ({ r: ri(1, 20), h: ri(1, 20) }),
};
const floatSurface = (k, d) => ({
  prism: () => 2 * (d.l * d.w + d.l * d.h + d.w * d.h),
  cube: () => 6 * d.s * d.s,
  triprism: () => d.a * d.b + d.L * (d.a + d.b + Math.hypot(d.a, d.b)),
  sqpyr: () => d.s * d.s + 2 * d.s * d.sl,
  tripyr: () => SQ3 / 4 * d.s * d.s + 1.5 * d.s * d.sl,
  cyl: () => 2 * PI * d.r * d.r + 2 * PI * d.r * d.h,
}[k]());
const shoelace = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
/* two convex polygons overlap in area? (separating axis, with a tolerance so a shared edge is not an overlap) */
function overlap(P, Qp) {
  for (const poly of [P, Qp]) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], nx = b[1] - a[1], ny = a[0] - b[0], len = Math.hypot(nx, ny);
    const proj = pts => pts.map(p => (p[0] * nx + p[1] * ny) / len);
    const A = proj(P), B = proj(Qp);
    if (Math.max(...A) <= Math.min(...B) + 1e-7 || Math.max(...B) <= Math.min(...A) + 1e-7) return false;
  }
  return true;
}
function netChecks(K, quiet, per) {
  let bad = 0;
  const e = (c, m) => { if (!c) { bad++; if (!quiet) console.log('  FAIL ' + m); } };
  for (const kind of K.NET_ORDER) {
    const list = [K.NETS[kind].def];
    for (let i = 0; i < (per || 30); i++) list.push(NET_SIZES[kind](R));
    for (const d of list) {
      const tag = kind + ' ' + JSON.stringify(d), a = K.netAreas(kind, d), lay = K.netLayout(kind, d);
      if (!(a.ok && lay.ok)) { e(false, tag + ': refused: ' + a.reason); continue; }
      e(a.consistent, tag + ': the faces add up exactly to the surface-area formula');
      e(Math.abs(a.totalValue - floatSurface(kind, d)) < 1e-9 * Math.max(1, a.totalValue), tag + ': ' + a.totalValue + ' is the surface area ' + floatSurface(kind, d));
      e(Math.abs(a.faces.reduce((t, f) => t + f.value, 0) - floatSurface(kind, d)) < 1e-9 * Math.max(1, a.totalValue), tag + ': the faces\' numbers add to it');
      e(a.result === a.totalShow, tag + ': the formula\'s result and the faces\' total read the same: ' + a.result + ' / ' + a.totalShow);
      // each face's area is its drawn shape's area
      lay.faces.forEach((f, i) => {
        const fa = a.faces[i], want = f.shape === 'circle' ? PI * f.r * f.r : shoelace(f.pts);
        e(f.id === fa.id && Math.abs(want - fa.value) < 1e-9 * Math.max(1, want), tag + ': face ' + f.id + ' area ' + fa.value + ' vs its drawn shape ' + want);
        e(!!fa.short && f.short === fa.short, tag + ': face ' + f.id + ' has its short name');
        e(f.label === fa.text, tag + ': face ' + f.id + ' label is its exact area');
        // no approximation passed off as exact
        e(!/\d\.\d{3,}/.test(fa.text) && !/\d\.\d{3,}/.test(f.label), tag + ': ' + fa.text + ' has no long decimal');
        e((fa.show.includes('≈')) === (/[π√]/.test(fa.text)), tag + ': ' + fa.show + ': a decimal sits beside exactly the exact forms with π or a root');
      });
      if (kind !== 'cyl') {
        const fc = K.foldCheck(lay);
        e(fc.ok, tag + ': folds into the solid: ' + fc.problems.join('; '));
        const VEF = { prism: [8, 12, 6], cube: [8, 12, 6], triprism: [6, 9, 5], sqpyr: [5, 8, 5], tripyr: [4, 6, 4] }[kind];
        e(JSON.stringify([fc.V, fc.E, fc.F]) === JSON.stringify(VEF), tag + ': V, E, F = ' + [fc.V, fc.E, fc.F]);
        e(lay.folds.length === lay.faces.length - 1, tag + ': ' + lay.folds.length + ' folds for ' + lay.faces.length + ' faces (a net is a tree: one fewer fold than faces)');
        e(lay.faces.every(f => f.labels && f.labels.length === f.pts.length) && lay.folds.every(fo => lay.faces.filter(f => f.pts.some(p => Math.hypot(p[0] - fo[0][0], p[1] - fo[0][1]) < 1e-7) && f.pts.some(p => Math.hypot(p[0] - fo[1][0], p[1] - fo[1][1]) < 1e-7)).length === 2), tag + ': every fold lies between exactly two faces');
        for (let i = 0; i < lay.faces.length; i++) for (let j = i + 1; j < lay.faces.length; j++) e(!overlap(lay.faces[i].pts, lay.faces[j].pts), tag + ': faces ' + lay.faces[i].id + ' and ' + lay.faces[j].id + ' overlap');
      }
      // everything inside the stated width and height
      const xs = [], ys = [];
      lay.faces.forEach(f => { if (f.shape === 'circle') { xs.push(f.cx - f.r, f.cx + f.r); ys.push(f.cy - f.r, f.cy + f.r); } else f.pts.forEach(p => { xs.push(p[0]); ys.push(p[1]); }); });
      e(Math.abs(Math.min(...xs)) < 1e-7 && Math.abs(Math.min(...ys)) < 1e-7, tag + ': the net starts at 0, 0');
      e(Math.abs(Math.max(...xs) - lay.width) < 1e-7 && Math.abs(Math.max(...ys) - lay.height) < 1e-7, tag + ': width and height are the net\'s');
    }
  }
  // the cylinder: a rectangle as wide as the circle round, two circles touching its top and bottom
  for (const d of [{ r: 3, h: 5 }, { r: 1, h: 1 }, { r: 20, h: 20 }, { r: 7, h: 2 }]) {
    const lay = K.netLayout('cyl', d), [t, c, b] = lay.faces;
    e(t.shape === 'circle' && b.shape === 'circle' && c.shape === 'poly', 'cyl: two circles and a rectangle');
    const x0 = Math.min(...c.pts.map(p => p[0])), x1 = Math.max(...c.pts.map(p => p[0])), y0 = Math.min(...c.pts.map(p => p[1])), y1 = Math.max(...c.pts.map(p => p[1]));
    e(Math.abs((x1 - x0) - 2 * PI * d.r) < 1e-9 && Math.abs((y1 - y0) - d.h) < 1e-9, 'cyl ' + JSON.stringify(d) + ': the rectangle is 2πr by h');
    e(Math.abs(t.cy + t.r - y0) < 1e-9 && Math.abs(b.cy - b.r - y1) < 1e-9, 'cyl: the circles touch the rectangle\'s top and bottom edges');
    e(Math.abs(t.cx - (x0 + x1) / 2) < 1e-9 && Math.abs(b.cx - (x0 + x1) / 2) < 1e-9, 'cyl: the circles are over the middle of the rectangle');
  }
  // fixed texts
  const T = (kind, d, want, m) => { const a = K.netAreas(kind, d); e(a.ok && JSON.stringify(want(a)) === JSON.stringify(m[1]), kind + ' ' + JSON.stringify(d) + ': ' + m[0] + ' (got ' + JSON.stringify(a.ok ? want(a) : a.reason) + ')'); };
  T('cyl', { r: 3, h: 5 }, a => a.totalShow, ['the cylinder is 48π ≈ 150.80, never 150.8 as exact', '48π ≈ 150.80']);
  T('cyl', { r: 3, h: 5 }, a => a.faces.map(f => f.show), ['its faces: two circles of 9π ≈ 28.27 and a rectangle of 30π ≈ 94.25', ['9π ≈ 28.27', '30π ≈ 94.25', '9π ≈ 28.27']]);
  T('cyl', { r: 3, h: 5 }, a => a.substituted, ['and the formula with the numbers in', 'S = 2π × 3 × (3 + 5)']);
  T('cyl', { r: 1, h: 1 }, a => a.totalShow, ['r = 1, h = 1: 4π ≈ 12.57', '4π ≈ 12.57']);
  T('prism', { l: 6, w: 4, h: 5 }, a => [a.totalShow, a.sumText, a.substituted], ['a 6 by 4 by 5 box is 148', ['148', '24 + 30 + 20 + 30 + 20 + 24 = 148', 'S = 2(6 × 4 + 6 × 5 + 4 × 5)']]);
  T('prism', { l: 6, w: 4, h: 5 }, a => a.groups.map(g => [g.name, g.count, g.show, g.subtotalShow]), ['and its faces come in three pairs', [['top and bottom', 2, '24', '48'], ['front and back', 2, '30', '60'], ['left and right', 2, '20', '40']]]);
  T('cube', { s: 5 }, a => [a.totalShow, a.substituted], ['a cube of 5 is 150', ['150', 'S = 6 × 5²']]);
  T('triprism', { a: 3, b: 4, L: 6 }, a => [a.totalShow, a.faces.map(f => f.text)], ['the 3-4-5 triangular prism of length 6 is 84: sides 18, 24, 30 and two triangles of 6', ['84', ['18', '24', '30', '6', '6']]]);
  T('triprism', { a: 1, b: 1, L: 2 }, a => [a.totalShow, a.faces[2].show, a.substituted], ['legs 1 and 1 make a hypotenuse √2: the long side is 2√2 ≈ 2.83, the total 5 + 2√2 ≈ 7.83', ['5 + 2√2 ≈ 7.83', '2√2 ≈ 2.83', 'S = 1 × 1 + 2 × (1 + 1 + √2)']]);
  T('sqpyr', { s: 6, sl: 5 }, a => [a.totalShow, a.sumText, a.substituted], ['a square pyramid with base 6 and slant 5 is 96', ['96', '36 + 15 + 15 + 15 + 15 = 96', 'S = 6² + 2 × 6 × 5']]);
  T('tripyr', { s: 6, sl: 5 }, a => [a.totalShow, a.faces[0].show], ['a triangular pyramid with base 6 and slant 5: 45 + 9√3 ≈ 60.59, its base 9√3 ≈ 15.59', ['45 + 9√3 ≈ 60.59', '9√3 ≈ 15.59']]);
  T('tripyr', { s: 5, sl: 4 }, a => [a.faces[0].text, a.totalShow], ['an odd base edge gives a fraction of √3: 25√3/4', ['25√3/4', '30 + 25√3/4 ≈ 40.83']]);
  // bad input
  const R_ = (kind, d, m) => { const a = K.netAreas(kind, d); e(a.ok === false && typeof a.reason === 'string' && a.reason.length > 10, m + ' is refused with a reason'); };
  R_('prism', { l: 0, w: 4, h: 5 }, 'a side of 0'); R_('prism', { l: 21, w: 4, h: 5 }, 'a side of 21'); R_('prism', { l: 2.5, w: 4, h: 5 }, 'a side of 2.5');
  R_('prism', { l: 6, w: 4 }, 'a missing side'); R_('cube', { s: '' }, 'an empty box'); R_('cube', { s: 'x' }, 'a word'); R_('cyl', { r: -1, h: 3 }, 'a negative radius');
  R_('sqpyr', { s: 6, sl: 3 }, 'a slant height of exactly half the base'); R_('sqpyr', { s: 6, sl: 2 }, 'a slant height under half the base');
  R_('tripyr', { s: 6, sl: 1 }, 'a triangular pyramid with slant 1 on base 6'); R_('nothing', {}, 'an unknown solid');
  e(K.netAreas('sqpyr', { s: 6, sl: 4 }).ok, 'a slant height of 4 on a base of 6 is allowed (height ' + Math.sqrt(16 - 9).toFixed(2) + ')');
  e(K.netAreas('tripyr', { s: 6, sl: 2 }).ok, 'a slant height of 2 on a base of 6 is allowed (the middle of the base is 1.73 from a side)');
  e(K.netAreas('cube', { s: '5' }).ok, 'a number typed as text is read');
  return bad;
}
eq(netChecks(G, false, 40), 0, 'netChecks: no failures on the real kit');
{
  const d = G.netAreas('prism', G.NETS.prism.def);
  eq(G.NET_ORDER, ['prism', 'cube', 'triprism', 'sqpyr', 'tripyr', 'cyl'], 'the six solids, in the order the tab lists them');
  ok(G.NET_ORDER.every(k => G.NETS[k].inputs.length >= 1 && G.NETS[k].name && G.NETS[k].formula), 'each has a name, inputs and a formula');
  eq(d.formula, 'S = 2(lw + lh + wh)', 'the prism\'s formula text');
  // a face-area label never reads as an approximation passed off as exact: π has to appear beside any decimal
  const cyl = G.netAreas('cyl', { r: 3, h: 5 });
  ok(cyl.faces.every(f => f.text.includes('π') && !f.text.includes('.')), 'a cylinder\'s exact labels are multiples of π with no decimal');
}

// ---------------------------------------------------------------------------------------------------------------
// PART 3 (AI-403): the Volume tab. iso pins 6 points; the cube count is l*w*h for every size 1..10 and every number of layers
// shown; the faces drawn are exactly the visible ones, do not overlap, and tile the silhouette; the seeded sheet repeats.
const C3 = Math.sqrt(3) / 2;
const near = (a, b) => Math.abs(a - b) < 1e-9;
function pip(poly, x, y) { let inn = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inn = !inn; } return inn; }
function shoe(poly) { let t = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; t += a[0] * b[1] - b[0] * a[1]; } return Math.abs(t) / 2; }
function volChecks(K, quiet) {
  let bad = 0;
  const e = (c, m) => { if (!c) { bad++; if (!quiet) console.log('  FAIL ' + m); } };
  // the projection, six points worked by hand: x runs to the lower right, y to the lower left, z up (the page's y is down)
  const pins = [[[0, 0, 0], [0, 0]], [[1, 0, 0], [C3, 0.5]], [[0, 1, 0], [-C3, 0.5]], [[0, 0, 1], [0, -1]], [[1, 1, 1], [0, 0]], [[2, 3, 4], [-C3, -1.5]]];
  pins.forEach(([p, w]) => { const r = K.iso(...p); e(near(r[0], w[0]) && near(r[1], w[1]), 'iso' + JSON.stringify(p) + ' = ' + JSON.stringify(r) + ', want ' + JSON.stringify(w)); });
  // a unit cube's three visible faces are rhombi of the same area (an isometric drawing), edges all one length
  const cf = K.isoFaces(1, 1, 1, 1);
  e(cf.length === 3 && ['top', 'left', 'right'].every(k => cf.some(f => f.kind === k)), 'a unit cube shows a top, a left and a right face');
  cf.forEach(f => { e(near(shoe(f.pts), C3), 'a unit face has area ' + C3.toFixed(4) + ', got ' + shoe(f.pts)); for (let i = 0; i < 4; i++) { const a = f.pts[i], b = f.pts[(i + 1) % 4]; e(near(Math.hypot(a[0] - b[0], a[1] - b[1]), f.kind === 'top' ? 1 : 1), 'every edge of a face is 1 long'); } });
  // every size, every number of layers
  for (let l = 1; l <= K.VOL_MAX; l++) for (let w = 1; w <= K.VOL_MAX; w++) for (let h = 1; h <= K.VOL_MAX; h++) {
    const full = K.volumeInfo(l, w, h);
    e(full.ok && full.count === l * w * h && full.total === l * w * h && full.layerCount === l * w, `volume ${l} x ${w} x ${h} counts ${l * w * h}, got ${full.count}`);
    e(full.worked === `${l} × ${w} × ${h} = ${l * w * h}`, 'the worked line: ' + full.worked);
    if (l <= 4 && w <= 4 && h <= 4) for (let s = 1; s <= h; s++) {
      const i = K.volumeInfo(l, w, h, s);
      e(i.count === l * w * s && i.total === l * w * h, `${l} x ${w} x ${h} with ${s} layers on: ${i.count}`);
      // visible cubes, found independently: a cube is seen if the place in front, right or above it is empty
      let seen = 0; const have = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < l && y < w && z < s;
      for (let x = 0; x < l; x++) for (let y = 0; y < w; y++) for (let z = 0; z < s; z++) if (!have(x + 1, y, z) || !have(x, y + 1, z) || !have(x, y, z + 1)) seen++;
      e(i.visible === seen && i.hidden === i.count - seen && i.hidden === (l - 1) * (w - 1) * (s - 1), `${l} x ${w} x ${h}/${s}: ${seen} seen, ${i.hidden} hidden`);
    }
  }
  // the faces: the visible ones only, none on top of another, together exactly the silhouette
  for (let l = 1; l <= 6; l++) for (let w = 1; w <= 6; w += (l > 3 ? 2 : 1)) for (let h = 1; h <= 5; h++) for (let s = 1; s <= h; s += (h > 3 ? 2 : 1)) {
    const fs = K.isoFaces(l, w, h, s), tag = `${l}x${w}x${h}/${s}`;
    const kinds = { top: 0, left: 0, right: 0 }; fs.forEach(f => { kinds[f.kind]++; });
    e(kinds.top === l * w && kinds.left === l * s && kinds.right === w * s, `${tag}: ${kinds.top} top, ${kinds.left} left, ${kinds.right} right faces`);
    const hex = [K.iso(0, 0, s), K.iso(l, 0, s), K.iso(l, 0, 0), K.iso(l, w, 0), K.iso(0, w, 0), K.iso(0, w, s)];
    e(near(fs.reduce((t, f) => t + shoe(f.pts), 0), shoe(hex)), `${tag}: the faces add up to the outline's area`);
    const cen = fs.map(f => [f.pts.reduce((t, p) => t + p[0], 0) / 4, f.pts.reduce((t, p) => t + p[1], 0) / 4]);
    let over = 0; fs.forEach((f, a) => fs.forEach((g, b) => { if (a !== b && pip(g.pts, cen[a][0], cen[a][1])) over++; }));
    e(over === 0, `${tag}: no face's middle lies inside another face`);
    e(cen.every(c => pip(hex, c[0], c[1])), `${tag}: every face is inside the outline`);
    // all three kinds of face turn the same way round (a mirrored face would be a wrong winding, invisible when filled)
    const sg = f => { let t = 0; for (let i = 0; i < 4; i++) { const a = f.pts[i], b = f.pts[(i + 1) % 4]; t += a[0] * b[1] - b[0] * a[1]; } return Math.sign(t); };
    e(new Set(fs.map(sg)).size === 1, tag + ': every face is wound the same way');
    // shading is by direction: all the top faces share one height, a left face's lower edge slopes down to the right, a right face's down to the left
    fs.forEach(f => {
      if (f.kind === 'top') e(near(f.pts[0][1], f.pts[0][1]) && near(f.pts[0][0] - f.pts[1][0], -C3), tag + ': a top face edge runs along x');
      if (f.kind === 'left') e(f.pts[3][0] > f.pts[0][0] && f.pts[3][1] > f.pts[0][1], tag + ': a left face slopes down to the right');
      if (f.kind === 'right') e(f.pts[1][0] < f.pts[0][0] && f.pts[1][1] > f.pts[0][1], tag + ': a right face slopes down to the left');
    });
  }
  const b = K.isoBounds(3, 4, 2);
  e(near(b.width, 7 * C3) && near(b.height, 5.5) && near(b.minX, -4 * C3) && near(b.maxX, 3 * C3) && b.minY === -2 && b.maxY === 3.5, 'isoBounds of 3 x 4 x 2: ' + JSON.stringify(b));
  // refusals
  [[0, 1, 1], [1, 11, 1], [1, 1, 2.5], [-1, 2, 2], [NaN, 1, 1], ['3', 4, 2], [1, 1, 1, 0], [1, 1, 2, 3], [1, 1, 2, 1.5]].forEach(a => {
    const r = K.volumeInfo(...a); e(r.ok === false && typeof r.reason === 'string' && r.reason.length > 10, 'refused: ' + JSON.stringify(a));
  });
  e(K.volumeInfo(1, 1, 1).hidden === 0 && K.volumeInfo(1, 1, 1).count === 1 && K.volumeInfo(10, 10, 10).total === 1000, 'one cube, and the biggest box');
  // the sheet
  const seen = new Set(), vols = new Set(); let minK = 9;
  const N = quiet ? 400 : 3000;
  for (let sd = 0; sd < N; sd++) {
    const a = K.sheet(sd), c = K.sheet(sd);
    e(JSON.stringify(a) === JSON.stringify(c), `seed ${sd}: the same seed gives the same sheet`);
    e(a.ok && a.seed === sd && a.prisms.length === 6, `seed ${sd}: six prisms`);
    const key = JSON.stringify(a.prisms.map(q => [q.l, q.w, q.h])); seen.add(key);
    const vs = new Set(a.prisms.map(q => q.l * q.w * q.h));
    e(vs.size === 6, `seed ${sd}: six different volumes`);
    a.prisms.forEach(q => {
      e(q.l >= 2 && q.l <= 5 && q.w >= 2 && q.w <= 5 && q.h >= 2 && q.h <= 3, `seed ${sd}: sizes in range ${q.text}`);
      e(q.count === q.l * q.w * q.h && q.layer === q.l * q.w && q.text === `${q.l} × ${q.w} × ${q.h} = ${q.count}`, `seed ${sd}: count and text of ${q.text}`);
      e(q.count >= 8 && q.count <= 75, `seed ${sd}: ${q.count} cubes is countable`);
      minK = Math.min(minK, K.fitScale(q.l, q.w, q.h, 3.4 * 0.96, 2.2 * 0.94)); vols.add(q.count);
    });
  }
  e(minK >= 0.25, `a cube edge prints at least a quarter inch on every sheet (smallest ${minK.toFixed(3)} in)`);
  e(seen.size > N * 0.95, `different seeds give different sheets (${seen.size} of ${N})`);
  e(vols.size >= 10, `${vols.size} different counts across the sheets`);
  const s1 = K.sheet(12345), s2 = K.sheet(12346);
  e(JSON.stringify(s1) !== JSON.stringify(s2), 'seeds 12345 and 12346 differ');
  e(K.sheet(0).ok && K.sheet(999999).ok, 'the ends of the seed range work');
  [-1, 1000000, 1.5, NaN, '5', undefined, null].forEach(v => e(K.sheet(v).ok === false, 'refused sheet number ' + String(v)));
  return bad;
}
eq(volChecks(G, false), 0, 'volChecks: no failures on the real kit');
{
  // fixed values: seed 7's sheet is pinned so a change to the generator is a decision, not an accident
  eq(G.sheet(7).prisms.map(q => q.text), ['2 × 2 × 3 = 12', '4 × 4 × 2 = 32', '3 × 2 × 3 = 18', '4 × 3 × 2 = 24', '5 × 4 × 2 = 40', '3 × 3 × 3 = 27'], 'seed 7 prints these six boxes');
  eq(G.volumeInfo(3, 4, 2).worked, '3 × 4 × 2 = 24', '3 x 4 x 2 is 24');
  const i = G.volumeInfo(3, 4, 2, 1); eq([i.count, i.total, i.visible, i.hidden], [12, 24, 12, 0], 'one layer of 3 x 4 x 2: 12 of 24, none hidden');
  const j = G.volumeInfo(3, 4, 2); eq([j.count, j.visible, j.hidden], [24, 18, 6], 'all of 3 x 4 x 2: 24, 18 seen, 6 hidden');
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
  'a triangular side face forgets its half': K => { const o = G.netAreas; K.netAreas = (k, d) => { const r = o(k, d); if (r.ok) r.faces.filter(f => /^side face|top triangle|bottom triangle/.test(f.name)).forEach(f => { f.value *= 2; }); return r; }; },
  'the net total drops a face': K => { const o = G.netAreas; K.netAreas = (k, d) => { const r = o(k, d); if (r.ok) { r.consistent = false; r.totalValue -= r.faces[0].value; } return r; }; },
  'pi is passed off as 3.14': K => { const o = G.netAreas; K.netAreas = (k, d) => { const r = o(k, d); if (r.ok) r.faces.forEach(f => { f.text = f.text.replace(/(\d+)π/, (m, n) => String(+n * 3.14159265)); }); return r; }; },
  'a net face is mirrored': K => { const o = G.netLayout; K.netLayout = (k, d) => { const r = o(k, d); if (r.ok && r.faces[1].labels) { r.faces[1].labels = r.faces[1].labels.slice().reverse(); r.faces[1].pts = r.faces[1].pts.slice().reverse(); } return r; }; },
  'a pyramid uses its slant as its drawn height wrongly': K => { const o = G.netLayout; K.netLayout = (k, d) => { const r = o(k, d); if (r.ok && (k === 'sqpyr' || k === 'tripyr')) r.faces[1].pts[2][1] -= 0.5; return r; }; },
  'a net edge is the wrong length': K => { const o = G.netLayout; K.netLayout = (k, d) => { const r = o(k, d); if (r.ok && k === 'triprism') r.faces[3].pts[2][0] += 0.5; return r; }; },
  'two net faces overlap': K => { const o = G.netLayout; K.netLayout = (k, d) => { const r = o(k, d); if (r.ok && k === 'prism') r.faces[5].pts = r.faces[5].pts.map(p => [p[0], p[1] - d.w - 1]); return r; }; },
  'the cylinder rectangle is 2r wide': K => { const o = G.netLayout; K.netLayout = (k, d) => { const r = o(k, d); if (r.ok && k === 'cyl') r.faces[1].pts = r.faces[1].pts.map(p => [p[0] / Math.PI, p[1]]); return r; }; },
  'iso mirrors x and y': K => { K.iso = (x, y, z) => [(x + y) * C3, (x + y) / 2 - z]; },
  'a layer is lost from the count': K => { const o = G.volumeInfo; K.volumeInfo = (l, w, h, s) => { const r = o(l, w, h, s); if (r.ok) r.count -= r.layerCount; return r; }; },
  'hidden cubes are left out of the total': K => { const o = G.volumeInfo; K.volumeInfo = (l, w, h, s) => { const r = o(l, w, h, s); if (r.ok) { r.total = r.visible; r.count = r.visible; } return r; }; },
  'interior faces are drawn': K => { const o = G.isoFaces; K.isoFaces = (l, w, h, s) => o(l, w, h, s).concat(o(Math.max(1, l - 1), Math.max(1, w - 1), Math.max(1, h - 1), 1).map(f => ({ ...f }))); },
  'a face is dropped': K => { const o = G.isoFaces; K.isoFaces = (l, w, h, s) => o(l, w, h, s).slice(1); },
  'the sheet ignores its seed': K => { K.sheet = () => G.sheet(1); },
  'the sheet may repeat a volume': K => { const o = G.sheet; K.sheet = sd => { const r = o(sd); if (r.ok) { r.prisms[1] = { ...r.prisms[0] }; } return r; }; },
  'the sheet draws boxes too tall to count': K => { const o = G.sheet; K.sheet = sd => { const r = o(sd); if (r.ok) r.prisms[0] = { l: 5, w: 5, h: 9, count: 225, layer: 25, text: '5 × 5 × 9 = 225' }; return r; }; },
  'a bad seed is accepted': K => { K.sheet = sd => G.sheet(Math.abs(Math.floor(Number(sd) || 0)) % 1000000); },
  'decompose drops the last piece': K => { const o = G.decompose; K.decompose = p => { const d = o(p); if (d.ok && d.pieces.length > 1) d.pieces.pop(); return d; }; },
};
Object.keys(mutants).forEach(name => {
  const K = Object.assign({}, G);
  mutants[name](K);
  const bad = checks(K, true) + decomposeChecks(K, true, 120).bad + netChecks(K, true, 6) + volChecks(K, true);
  ok(bad > 0, 'MUTANT caught: ' + name);
});

console.log(`gl-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
