// smoke-estimate-core.mjs — 024's two pure scripts for the third mode (M10):
// nt-estimate.js (the dot picture) and nt-wodb.js (the twelve sets).
//
//   node Tools/number-talks-board/test/smoke-estimate-core.mjs
//
// No browser. The picture is held for 2,000 seeds across every count from 20
// to 250. Each WODB reason is held to a predicate that must be true of its own
// card and of none of the other three, so "the only ..." stays true.
//
// Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
function load(name, source = read(name)) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(source, ctx, { filename: name });
  return ctx;
}

console.log('Number Talks — estimation picture and Which One Doesn\'t Belong sets');

/* ── the picture ─────────────────────────────────────────────────────── */
const estSource = read('nt-estimate.js');
ok(!/Math\.random\s*\(/.test(estSource), 'nt-estimate.js never calls Math.random');
const { NtEstimate: E } = load('nt-estimate.js', estSource);

/** The first thing wrong with the picture for (count, seed), or null. */
function fault(Est, count, seed) {
  const p = Est.generate({ count, seed });
  if (p.count !== count || p.dots.length !== count) return `${p.dots.length} dots, want ${count}`;
  if (!(p.r > 0)) return 'radius ' + p.r;
  for (const d of p.dots) {
    if (!(d.x >= 0 && d.x <= 100 && d.y >= 0 && d.y <= 100)) return `centre outside the box (${d.x}, ${d.y})`;
    if (d.x - p.r < 0 || d.x + p.r > 100 || d.y - p.r < 0 || d.y + p.r > 100) return 'a dot is cut by the edge';
  }
  const byX = p.dots.slice().sort((a, b) => a.x - b.x);
  for (let i = 0; i < byX.length; i++) {
    for (let j = i + 1; j < byX.length && byX[j].x - byX[i].x <= 2 * p.r; j++) {
      if (Math.hypot(byX[j].x - byX[i].x, byX[j].y - byX[i].y) <= 2 * p.r) return 'two dots touch';
    }
  }
  return null;
}

const firstFault = Est => {
  for (let seed = 0; seed < 2000; seed++) {
    const count = 20 + (seed % 231); // every count 20..250, several times each
    const f = fault(Est, count, seed);
    if (f) return `count ${count}, seed ${seed}: ${f}`;
  }
  return null;
};
const found = firstFault(E);
ok(found === null, '2,000 seeds: exactly count dots, inside 0-100, no two closer than 2r' + (found ? ' — ' + found : ''));
for (const count of [20, 250]) {
  let bad = null;
  for (let seed = 5000; seed < 5400 && !bad; seed++) bad = fault(E, count, seed);
  ok(bad === null, `400 more seeds at count ${count}` + (bad ? ' — ' + bad : ''));
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok(same(E.generate({ count: 77, seed: 123 }), E.generate({ count: 77, seed: 123 })), 'same seed, same dots');
ok(!same(E.generate({ count: 77, seed: 123 }), E.generate({ count: 77, seed: 124 })), 'another seed, other dots');
ok(E.generate({ count: 5, seed: 1 }).count === 20 && E.generate({ count: 999, seed: 1 }).count === 250, 'the count is held to 20-250');
ok(E.clampCount(NaN) === 20 && E.clampCount(60.4) === 60, 'a count that is not a number becomes 20');
for (const [size, [lo, hi]] of Object.entries({ small: [20, 50], medium: [51, 120], large: [121, 250] })) {
  ok(E.countFor(size, 0) === lo && E.countFor(size, 0.999999) === hi, `${size} runs ${lo} to ${hi}`);
}

/* The checks above must be able to fail. */
for (const [from, to, what] of [
  ['0.27 * Math.min', '0.4 * Math.min', 'dots big enough to touch'],
  ['random() * 0.4 - 0.2', 'random() * 1.4 - 0.7', 'jitter past the cell'],
  ['k + Math.floor(random() * (cells.length - k))', 'Math.floor(random() * cells.length)', 'a cell used twice'],
  ['k < count;', 'k < count - 1;', 'one dot short'],
]) {
  ok(estSource.includes(from), `mutant "${what}" still applies`);
  const { NtEstimate: M } = load('nt-estimate.js', estSource.replace(from, to));
  ok(firstFault(M) !== null, `mutant caught: ${what}`);
}

/* ── the sets ────────────────────────────────────────────────────────── */
const { NtWodb: W } = load('nt-wodb.js');
const { NtWodbDraw: D } = load('nt-wodb-draw.js');

const num = s => Number(s.replace('−', '-'));
const isSquare = n => Number.isInteger(Math.sqrt(n));
const isPrime = n => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every(d => n % d);
const value = s => s.endsWith('%') ? num(s.slice(0, -1)) / 100 : s.includes('/') ? s.split('/')[0] / s.split('/')[1] : num(s);
const places = s => (s.split('.')[1] || '').length;
const list = s => s.split(', ').map(Number);
const point = s => s.slice(1, -1).split(', ').map(num);
/* y = mx + b as [m, b] */
const line = s => {
  const m = s.replace(/−/g, '-').replace(/ /g, '').match(/^y=(-?\d*)x([+-]\d+)?$/);
  return [m[1] === '' ? 1 : m[1] === '-' ? -1 : Number(m[1]), Number(m[2] || 0)];
};
/* the linear expressions of set 4, at x */
const at = (s, x) => Function('x', 'return ' + s.replace(/(\d)([x(])/g, '$1*$2'))(x);
const shapes = {
  square:    { sides4: true,  right4: true,  parallel2: true },
  rectangle: { sides4: false, right4: true,  parallel2: true },
  rhombus:   { sides4: true,  right4: false, parallel2: true },
  trapezoid: { sides4: false, right4: false, parallel2: false },
};
/* ── Algebra 1 and Geometry sets (WM24) ── */
const minus = s => s.replace(/−/g, '-');
const SUP = { '⁰': 0, '⁵': 5, '⁷': 7 };
/* a function item such as 'y = x² − 2' or 'y = 2^x' as a JS function of x */
const fn = s => Function('x', 'return ' + minus(s).replace(/^y = /, '').replace('|x|', 'Math.abs(x)').replace(/²/g, '**2').replace(/\^/g, '**').replace(/(\d)x/g, '$1*x'));
const second = f => [-3, -2, -1, 0, 1, 2, 3].map(f).map((v, i, a) => i > 1 ? v - 2 * a[i - 1] + a[i - 2] : null).slice(2);
const isLinearFn = s => second(fn(s)).every(d => d === 0);
const isParabolaFn = s => { const d = second(fn(s)); return d.every(v => v === d[0]) && d[0] !== 0; };
/* a line item: { m } or { vertical: true } */
const lineKind = s => {
  const t = minus(s);
  if (/^x = -?\d+$/.test(t)) return { vertical: true };
  const h = /^y = (-?\d+)$/.exec(t);
  if (h) return { m: 0 };
  const m = /^y = (-?)(\d*)x$/.exec(t);
  return { m: (m[1] ? -1 : 1) * (m[2] === '' ? 1 : Number(m[2])) };
};
/* a standard-form item 'ax + by = c' as [a, b, c], else null */
const standard = s => { const m = /^(-?\d*)x ([+-]) (\d*)y = (\d+)$/.exec(minus(s)); return m ? [Number(m[1] || 1), (m[2] === '-' ? -1 : 1) * Number(m[3] || 1), Number(m[4])] : null; };
const slopeOf = s => { const e = standard(s); if (e) return -e[0] / e[1]; let m = /^y = (-?\d*)x/.exec(minus(s)); if (m) return Number(m[1] === '' ? 1 : m[1] === '-' ? -1 : m[1]); m = /^x = (\d+)y/.exec(minus(s)); return 1 / Number(m[1]); };
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
/* the exponent of x in 'x² · x³', 'x⁷ ÷ x²', '(x²)³', 'x⁵ · x⁰' */
const pow = c => c === '²' ? 2 : c === '³' ? 3 : SUP[c];
const exponent = s => {
  let m = /^x(.) · x(.)$/.exec(s); if (m) return pow(m[1]) + pow(m[2]);
  m = /^x(.) ÷ x(.)$/.exec(s); if (m) return pow(m[1]) - pow(m[2]);
  m = /^\(x(.)\)(.)$/.exec(s); if (m) return pow(m[1]) * pow(m[2]);
  throw new Error('exponent item ' + s);
};
/* '(x+3)(x−3)' or '(x+3)²' as the quadratic [a, b, c] */
const quad = s => {
  const t = minus(s).replace('²', '*(x+0)').replace(/\)\(/g, ')*(');
  const f = Function('x', 'return ' + (/\)\*\(x\+0\)/.test(t) ? t.replace('*(x+0)', '*' + t.slice(0, t.indexOf(')') + 1)) : t));
  const c = f(0), a = (f(1) + f(-1)) / 2 - c;
  return [a, (f(1) - f(-1)) / 2, c];
};
const roots = ([a, b, c]) => { const d = b * b - 4 * a * c; return d < 0 ? [] : [...new Set([(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)])].sort((x, y) => x - y); };
/* 'x² = 16', '2x² = 18': the solutions of ax² = c */
const sq = s => { const m = /^(\d*)x² = (-?\d+)$/.exec(minus(s)); const q = Number(m[2]) / Number(m[1] || 1); return q < 0 ? [] : [...new Set([Math.sqrt(q), -Math.sqrt(q)])]; };
const quads = {
  parallelogram: { bisect: true,  perp: false, cong: false, sides4: false },
  kite:          { bisect: false, perp: true,  cong: false, sides4: false },
  rectangle:     { bisect: true,  perp: false, cong: true,  sides4: false },
  rhombus:       { bisect: true,  perp: true,  cong: false, sides4: true },
};
const sides = s => s.split(', ').map(Number);
const valid3 = v => v.length === 3 && v[0] + v[1] > v[2] && v[0] + v[2] > v[1] && v[1] + v[2] > v[0];
const equalSides = v => v.filter((x, i) => v.indexOf(x) !== i).length; // 0 scalene, 1 isosceles only, 2 equilateral
const sortedSq = v => v.map(x => x * x).sort((a, b) => a - b);
const right3 = v => { const q = sortedSq(v); return q[0] + q[1] === q[2]; };
const obtuse3 = v => { const q = sortedSq(v); return q[0] + q[1] < q[2]; };
const angles = s => s.split(',').map(a => parseInt(a, 10));
const motions = {
  reflection:  { flips: true,  param: 'line',         fixed: true,  resizes: false },
  rotation:    { flips: false, param: 'angle',        fixed: true,  resizes: false },
  translation: { flips: false, param: 'vector',       fixed: false, resizes: false },
  dilation:    { flips: false, param: 'scale factor', fixed: true,  resizes: true },
};
const solids = {
  cube:     { polyhedron: true,  circularBases: 0, vertices: 8, flat: 6 },
  cylinder: { polyhedron: false, circularBases: 2, vertices: 0, flat: 2 },
  cone:     { polyhedron: false, circularBases: 1, vertices: 1, flat: 1 },
  sphere:   { polyhedron: false, circularBases: 0, vertices: 0, flat: 0 },
};
/* ── picture sets (WM24): every fact is read from the drawing spec ── */
const picOf = n => s => W.SETS[n].pics[W.SETS[n].items.indexOf(s)];
const sideLens = pts => pts.map((p, i) => Math.hypot(pts[(i + 1) % pts.length][0] - p[0], pts[(i + 1) % pts.length][1] - p[1]));
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol * Math.max(Math.abs(a), Math.abs(b), 1e-9);
const turn = (pts, i) => { const n = pts.length, a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); };
/* interior angle at vertex i, in degrees (a reflex vertex reads over 180) */
const interior = (pts, i) => {
  const n = pts.length, p = pts[i], a = pts[(i + 1) % n], b = pts[(i + n - 1) % n];
  const deg = Math.acos(((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (Math.hypot(a[0] - p[0], a[1] - p[1]) * Math.hypot(b[0] - p[0], b[1] - p[1]))) * 180 / Math.PI;
  const area = pts.reduce((t, q, k) => t + (q[0] * pts[(k + 1) % n][1] - pts[(k + 1) % n][0] * q[1]), 0);
  return turn(pts, i) * area < 0 ? 360 - deg : deg;
};
const parallelSides = (pts, i, j) => {
  const d = k => [pts[(k + 1) % pts.length][0] - pts[k][0], pts[(k + 1) % pts.length][1] - pts[k][1]];
  const [u, v] = [d(i), d(j)];
  return Math.abs(u[0] * v[1] - u[1] * v[0]) / (Math.hypot(...u) * Math.hypot(...v)) < 0.01;
};
const parallelPairs = pts => { let c = 0; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (parallelSides(pts, i, j)) c++; return c; };
const rightCount = pts => pts.filter((_, i) => near(interior(pts, i), 90, 0.005)).length;
const allEqualSides = pts => sideLens(pts).every(l => near(l, sideLens(pts)[0]));
const equalPairsMax = pts => { const l = sideLens(pts); return Math.max(...l.map(a => l.filter(b => near(a, b)).length)); };
const yAt = (g, x) => g.fn === 'line' ? g.m * x + g.b : g.a * (x - g.h) ** 2 + g.k;
const total = row => row.parts.reduce((a, b) => a + b, 0);
const measures = {
  perimeter:     { addsSides: true,  units: 'length', circleOnly: false },
  area:          { addsSides: false, units: 'square', circleOnly: false },
  volume:        { addsSides: false, units: 'cubic',  circleOnly: false },
  circumference: { addsSides: false, units: 'length', circleOnly: true },
};

/* For each set: one predicate per card. `all` is the four items. */
const TRUE_FOR = [
  [s => Number.isInteger(Math.log2(num(s))), s => num(s) % 2 === 1, s => [...s].reduce((a, d) => a + Number(d), 0) === 9, s => !isSquare(num(s))],
  [s => /^\d+\/\d+$/.test(s) && Math.abs(s.split('/')[1] - s.split('/')[0]) === 1, s => s.includes('.'), s => s.includes('%'), s => value(s) === 0.7],
  [s => s.includes('(−') && s.includes('²'), s => ({ '(−3)²': 9, '−3²': -9, '3²': 9, '(−3)(−3)': 9 })[s] === -9, s => !s.includes('−'), s => s.includes(')(')],
  [s => { const terms = s.includes('(') ? [s] : s.split(' + '); const c = terms.map(t => /^(\d+)x$/.exec(t)).find(Boolean); return terms.length === 2 && !!c && c[1] % 2 === 0; }, s => s.includes('('), s => (s.replace(/\([^)]*\)/g, '').match(/(^|\+ )\d?x/g) || []).length > 1, s => at(s, 10) !== 26],
  [s => line(s)[0] + line(s)[1] === 3, s => line(s)[1] < 0, s => line(s)[0] < 0, s => line(s)[1] === 0],
  [s => shapes[s].sides4 && shapes[s].right4, s => shapes[s].right4 && !shapes[s].sides4, s => shapes[s].sides4 && !shapes[s].right4, s => !shapes[s].parallel2],
  [s => places(s) === 1, s => num(s) === 1 / 4, s => places(s) === 3, s => !Number.isInteger(1 / num(s))],
  [(s, all) => Math.abs(num(s)) === Math.max(...all.map(a => Math.abs(num(a)))), s => num(s) < 0 && Math.abs(num(s)) % 2 === 1, s => isPrime(num(s)) && num(s) % 2 === 0, (s, all) => num(s) === Math.max(...all.map(num))],
  [s => { const [a, b, c] = list(s); return b - a === 2 && c - b === 2; }, s => list(s)[1] === 4, s => list(s)[2] - list(s)[0] === 8, s => { const [a, b, c] = list(s); return b - a === 1 && c - b === 1; }],
  [s => num(s) % 8 === 0, s => isSquare(num(s)), s => num(s) % 2 === 0 && isPrime(num(s) / 2), s => Number.isInteger(Math.cbrt(num(s)))],
  [s => point(s)[1] === 2 * point(s)[0] + 1, s => point(s)[0] > point(s)[1], s => point(s).some(v => v < 0), s => point(s)[0] === point(s)[1]],
  [s => measures[s].addsSides, s => measures[s].units === 'square', s => measures[s].units === 'cubic', s => measures[s].circleOnly],
  /* 13-18: Algebra 1 */
  [isLinearFn, isParabolaFn, s => s.includes('^x'), s => s.includes('|')],
  [s => lineKind(s).m > 0, s => lineKind(s).m < 0, s => lineKind(s).m === 0, s => !!lineKind(s).vertical],
  [s => /^y = /.test(s), s => slopeOf(s) < 0, s => /^x = /.test(s), s => { const e = standard(s); if (!e) return false; const g = gcd(gcd(e[0], e[1]), e[2]); return g > 1 && e.map(v => v / g).join() === '1,-1,4'; }],
  [s => /^x. · x.$/.test(s) && pow(s[1]) > 0 && pow(s[6]) > 0, s => s.includes('÷'), s => exponent(s) === 6, s => s.includes('⁰')],
  [s => roots(quad(s)).length === 1, s => quad(s)[1] === 0, s => roots(quad(s)).join() === '-3,-2', s => quad(s)[1] < 0],
  [s => sq(s).join() === '4,-4', s => sq(s).length === 0, s => sq(s).length === 1, s => sq(s).join() === '3,-3'],
  /* 19-24: Geometry */
  [s => !quads[s].perp && !quads[s].cong, s => !quads[s].bisect, s => quads[s].cong, s => quads[s].sides4],
  [s => right3(sides(s)), s => equalSides(sides(s)) === 2, s => equalSides(sides(s)) === 1, s => obtuse3(sides(s))],
  [s => angles(s).includes(90), s => new Set(angles(s)).size === 1, s => angles(s).some(a => a > 90), s => new Set(angles(s)).size === 3],
  [s => motions[s].flips, s => motions[s].param === 'angle', s => !motions[s].fixed, s => motions[s].resizes],
  [s => solids[s].polyhedron, s => solids[s].circularBases === 2, s => solids[s].vertices === 1, s => solids[s].flat === 0],
  [s => !s.includes('A'), s => s.includes('SAS'), s => s.split('A').length - 1 === 2, s => s === 'SSA'],
  /* 25-36: pictures */
  ...[
    [p => rightCount(p.points) >= 1, p => allEqualSides(p.points), p => equalPairsMax(p.points) === 2, p => p.points.some((_, i) => interior(p.points, i) > 90 + 0.5)],
    [p => rightCount(p.points) === 4, p => p.points.length === 4 && allEqualSides(p.points), p => parallelPairs(p.points) === 0, p => parallelPairs(p.points) === 1],
    [p => p.points.length === 5 && allEqualSides(p.points), p => p.points.length === 6, p => p.points.some((_, i) => interior(p.points, i) > 180), p => p.points.length === 4],
    [p => p.m > 1, p => p.m < 0, p => p.m === 0, p => yAt(p, 0) === 0],
    [p => p.h === 0 && p.k === 0, p => p.a < 0, p => p.h > 0 && p.k < 0, p => -p.k / p.a < 0],
    [p => p.fn === 'line' && p.b < 0, p => p.fn === 'line' && p.m < 0, p => yAt(p, 0) === 0, p => p.fn !== 'line'],
    [p => p.points[0].at < 0, p => p.points[0].at === 0, p => !Number.isInteger(p.points[0].at), p => Math.abs(p.points[0].at) > 3],
    [p => p.ray.dir < 0, p => p.ray.open, p => p.ray.from < 0, p => p.ray.from > 3],
    [p => p.points[0].at === -p.points[1].at, p => p.points.every(q => q.at < 0), p => p.points.some(q => q.at === 0), p => Math.abs(p.points[0].at - p.points[1].at) === 1],
    [p => p.rows[0].shade / total(p.rows[0]) > 0.5, p => p.rows[0].shade * 2 === total(p.rows[0]), p => p.rows[0].parts.length === 3, p => p.rows[0].shade === 2],
    [p => total(p.rows[0]) === total(p.rows[1]), p => Math.max(...p.rows.map(total)) === 3 * Math.min(...p.rows.map(total)), p => p.rows.map(total).reduce((a, b) => a + b) === 5, p => p.rows.map(total).includes(5)],
    [p => p.rows[0].parts.length === 2 && Math.abs(p.rows[0].parts[0] - p.rows[0].parts[1]) === 2, p => p.rows[0].parts.length === 2 && p.rows[0].parts[0] === p.rows[0].parts[1], p => p.rows[0].parts.length === 3, p => Math.max(...p.rows[0].parts) === 7],
  ].map((preds, k) => preds.map(is => (s) => is(picOf(24 + k)(s)))),
];

ok(W.SETS.length === TRUE_FOR.length, `${W.SETS.length} sets, each with predicates`);
ok(W.SETS.length === 36, 'twelve kept, twelve text sets, twelve picture sets');
W.SETS.forEach((set, n) => {
  const strings = a => Array.isArray(a) && a.length === 4 && new Set(a).size === 4 && a.every(s => typeof s === 'string' && s.trim() && !/&\w+;/.test(s));
  if (!ok(strings(set.items) && strings(set.reasons), `set ${n + 1}: four different items and four different reasons`)) return;
  TRUE_FOR[n].forEach((is, i) => {
    const hits = set.items.filter(item => is(item, set.items));
    ok(hits.length === 1 && hits[0] === set.items[i], `set ${n + 1}, "${set.reasons[i]}": true of ${set.items[i]} only (got ${hits.join(' | ') || 'none'})`);
  });
});
/* the first twelve are unchanged: grades 6-8, in their order */
ok(W.SETS.slice(0, 12).map(x => x.items[0]).join('|') === '16|3/4|(−3)²|2x + 6|y = 2x + 1|square|0.5|−8|3, 5, 7|24|(2, 5)|perimeter', 'the first twelve sets keep their order');
ok(W.SETS.slice(0, 12).every(x => W.bandOf(x) === '68'), 'and are grades 6-8');
/* the facts the new sets lean on */
ok(['y = 3x − 2', 'y = x² − 2', 'y = 2^x', 'y = |x|'].map(isLinearFn).join() === 'true,false,false,false', 'set 13: only the first is linear');
ok(W.SETS[14].items.map(s => standard(s) ? 1 : 0).join('') === '0101', 'set 15: two standard-form items');
ok(W.SETS[15].items.map(exponent).join() === '5,5,6,5', 'set 16: three simplify to x⁵, one to x⁶');
ok(W.SETS[16].items.map(s => quad(s).join(' ')).join() === '1 6 9,1 0 -9,1 5 6,1 -5 6', 'set 17: the expansions');
ok(W.SETS[19].items.every(s => valid3(sides(s))), 'set 20: all four are triangles');
ok(W.SETS[20].items.every(s => angles(s).reduce((a, v) => a + v, 0) === 180), 'set 21: all four angle sums are 180');
/* picture sets: shape of the spec, the marks tell the truth, nothing leaves the box */
const picSets = W.SETS.slice(24);
ok(picSets.length === 12 && ['poly', 'graph', 'numline', 'tape'].every(kind => picSets.filter(x => x.pics[0].kind === kind).length === 3), 'twelve picture sets, three of each kind');
ok(picSets.every(x => x.pics.length === 4 && x.pics.every(p => p.kind === x.pics[0].kind) && x.items.every(t => /^[A-Za-z]/.test(t))), 'four drawings of one kind per set, each with alt text');
for (const [n, set] of picSets.entries()) {
  for (const [i, spec] of set.pics.entries()) {
    const where = `picture set ${25 + n} card ${i + 1}`;
    const sh = D.shapes(spec);
    ok(sh.items.length > 0 && JSON.stringify(sh).indexOf('NaN') === -1 && !/null|Infinity/.test(JSON.stringify(sh)), `${where}: draws without a bad number`);
    if (spec.kind === 'poly') {
      const pts = spec.points, L = sideLens(pts), ticks = spec.ticks || [], right = spec.right || [];
      ok(pts.every(q => q[0] >= 8 && q[0] <= 92 && q[1] >= 8 && q[1] <= 92), `${where}: inside the box`);
      ok(L.every((a, x) => L.every((b, y) => !(ticks[x] > 0 && ticks[y] > 0) || (ticks[x] === ticks[y]) === near(a, b))), `${where}: sides with equal tick marks are equal, others are not`);
      ok(L.every((a, x) => !(L.some((b, y) => y !== x && near(a, b))) || ticks[x] > 0), `${where}: every equal side is ticked`);
      ok(pts.every((_, v) => near(interior(pts, v), 90, 0.005) === right.includes(v)), `${where}: right-angle marks are exactly the right angles`);
      const ar = spec.arrows || [];
      ok(ar.every(a => ar.every(b => (a[1] === b[1]) === parallelSides(pts, a[0], b[0]))), `${where}: arrow marks match parallel sides`);
      if (n === 1 && right.length !== 4) ok(pts.every((_, a) => pts.every((__, b) => a >= b || !parallelSides(pts, a, b) || (ar.some(x => x[0] === a) && ar.some(y => y[0] === b && y[1] === ar.find(x => x[0] === a)[1])))), `${where}: every parallel pair is marked`);
    }
    if (spec.kind === 'tape') {
      ok(spec.rows.every(r => r.parts.every(u => Number.isInteger(u) && u > 0)) && (spec.total === undefined || Number(spec.total) === total(spec.rows[0])), `${where}: whole units, and the label is the total`);
    }
  }
}
ok(W.SETS[8].items.every(s => list(s).reduce((a, v) => a + v, 0) === 15), 'set 9: all four lists have mean 5');
ok(['2(x + 3)', 'x + x + 6', '2x + 6'].every(s => [0, 1, 7].every(x => at(s, x) === 2 * x + 6)), 'set 4: the other three are equivalent');

let seedN = 1;
const rand = () => (seedN = (seedN * 48271) % 2147483647) / 2147483647;
let repeats = 0, last = -1;
for (const band of [undefined, '68', 'alg1', 'geo', 'nonsense']) {
  const want = W.SETS.map((x, i) => i).filter(i => W.bandOf(W.SETS[i]) === (band === 'alg1' || band === 'geo' ? band : '68'));
  const seen = new Set();
  repeats = 0; last = -1;
  for (let i = 0; i < 2000; i++) {
    const next = W.nextIndex(last, rand, band);
    if (next === last || !want.includes(next)) repeats++;
    seen.add(next); last = next;
  }
  ok(repeats === 0, `Next (${band}) never draws the set just shown nor one from another level`);
  ok(seen.size === want.length && want.length >= 6, `and reaches all ${want.length} sets of the level`);
}
ok(W.nextIndex(0, rand, 'alg1') >= 12, 'a set from another level as the last one does not matter');
ok(W.BANDS.map(b => b.key).join() === '68,alg1,geo' && W.indexesFor('68').length === 21 && W.indexesFor('alg1').length === 8 && W.indexesFor('geo').length === 7, 'three levels: 21, 8 and 7 sets');
let stuck = 0;
for (let i = 0; i < 500; i++) {
  const before = [0, 1, 2, 3];
  const after = W.reorder(before, rand);
  if (after.join() === before.join() || after.slice().sort().join() !== '0,1,2,3' || before.join() !== '0,1,2,3') stuck++;
}
ok(stuck === 0, 'Shuffle always gives another order of the same four');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
