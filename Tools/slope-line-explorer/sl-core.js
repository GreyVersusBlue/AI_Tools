/* sl-core.js — the pure rules of 110 Slope & Line Explorer (M26, AI-155).
 *
 * No DOM, no storage. Global `LineKit` (window in a page, globalThis in Node).
 *
 * Every number is an exact rational { n, d }: reduced, d > 0, never a float.
 * The points the page hands in are whole or half units, so plain integers
 * are exact here (the suite checks 3,000 random lines again with BigInt).
 *
 *   rat(n, d), toRat(x)          make a rational (toRat reads 2.5 as 5/2)
 *   add sub mul div neg eq isZero isInt
 *   fmt(r)                       "3/2", "−5/2", "4", "0" (a real minus sign)
 *   dec(r)                       "1.5", "−2.5", "4"; null when the decimal repeats (1/3)
 *   num(r)                       dec(r) when it terminates, else fmt(r): a table cell
 *   line(p1, p2)                 { kind: 'line' | 'vertical' | 'point', slope, intercept, rise, run, x }
 *                                rise and run go from the left point to the right one, so the
 *                                run is never negative and the sign is carried by the rise
 *   slopeIntercept(l)            "y = (3/2)x + 1/2", "y = −2x", "y = 4", "x = 3, slope undefined"
 *   pointSlope(l, p)             "y − 2 = (3/2)(x − 1)"; every number in an equation is a fraction
 *   standard(l)                  { A, B, C, text: "3x − 2y = −1" }, integers, coprime, A > 0
 *                                (B > 0 when A is 0)
 *   equation(l, form, p)         one of the three by name ('slope-intercept' | 'point-slope' | 'standard')
 *   slopeText(l)                 "3/2 = 1.5", "1/3", "0", "undefined"
 *   table(l, xs)                 [{ x, y, text }], y null for a vertical line or a point
 *   makeRng(seed), challenge(seed)   a seeded "what's the rule?": two lattice points, never
 *                                the same, never on one vertical line
 *   normalizeSettings(s)         { half, form, start } with every field clamped
 *
 * Two identical points (kind 'point') make no line: every equation function
 * returns null.
 *
 * Two lines, proportional and shading (WM12, AI-466) add:
 *   relation(l1, l2)             'parallel' | 'perpendicular' | 'same' | 'none'; null if either is not a line
 *   relationText(l1, l2)         "Parallel (both slopes are 2)", "Perpendicular (m₁ × m₂ = −1)", ...
 *   intersect(l1, l2)            { kind: 'point', x, y } | { kind: 'parallel' } | { kind: 'same' }, exact
 *   pointText(x, y)              "(4/3, 11/3)" (reduced fractions, a real minus sign)
 *   proportional(B)              { kind: 'k', k, text } | { kind: 'origin' } | { kind: 'axis' }: y = kx through (0, 0)
 *   inequalityText(l, rel)       "y ≥ 2x + 1", "x ≤ 3": rel is one of RELS
 *   holds(l, p, rel)             does the point p satisfy the inequality? (exact)
 *   testInfo(l, rel)             the test point, both sides of the test, and the sentence that says which side to shade
 *   overlap(l1, r1, l2, r2)      { kind: 'region' | 'line' | 'empty', text } for two shadings
 *   halfPlane(l, rel, lim)       the shaded polygon [[x, y], ...] (floats, for drawing), clipped to the plane
 *   overlapPolygon(...)          the polygon where both shadings agree
 *   polygonArea(poly)
 * normalizeSettings also reads two, prop and shade; each is stored only when true, so a
 * page with all three off keeps (and writes) exactly the three fields it always had.
 */
(function (root) {
  'use strict';

  var MINUS = '−';
  var LIMIT = 10;                     // the plane runs from −10 to 10
  var FORMS = ['slope-intercept', 'point-slope', 'standard'];
  var FORM_LABEL = { 'slope-intercept': 'Slope-intercept', 'point-slope': 'Point-slope', 'standard': 'Standard' };
  var START = { min: -10, max: 6, dflt: -2 };   // the table shows five x values from its start

  /* ---------- rationals ---------- */
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = a % b; a = b; b = t; }
    return a;
  }
  function rat(n, d) {
    if (d === undefined) d = 1;
    if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new Error('LineKit.rat: whole numbers, d not 0');
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    return { n: n / g + 0, d: d / g };   // + 0 turns −0 into 0
  }
  /* A number the page holds (a whole or a terminating decimal) as an exact rational. */
  function toRat(x) {
    if (x && typeof x === 'object' && 'n' in x) return rat(x.n, x.d);
    if (typeof x !== 'number' || !isFinite(x)) throw new Error('LineKit.toRat: a finite number');
    var p = 1;
    for (var k = 0; k < 7; k++) {
      var v = Math.round(x * p);
      if (Math.abs(x * p - v) < 1e-9) return rat(v, p);
      p *= 10;
    }
    throw new Error('LineKit.toRat: more than six decimal places');
  }
  function add(a, b) { return rat(a.n * b.d + b.n * a.d, a.d * b.d); }
  function neg(a) { return rat(-a.n, a.d); }
  function sub(a, b) { return add(a, neg(b)); }
  function mul(a, b) { return rat(a.n * b.n, a.d * b.d); }
  function div(a, b) {
    if (b.n === 0) throw new Error('LineKit.div: by zero');
    return rat(a.n * b.d, a.d * b.n);
  }
  function eq(a, b) { return a.n === b.n && a.d === b.d; }
  function isZero(a) { return a.n === 0; }
  function isInt(a) { return a.d === 1; }

  function fmt(r) {
    var s = Math.abs(r.n) + (r.d === 1 ? '' : '/' + r.d);
    return (r.n < 0 ? MINUS : '') + s;
  }
  /* The decimal, exactly, when the denominator is made of 2s and 5s only. */
  function dec(r) {
    var d = r.d, twos = 0, fives = 0;
    while (d % 2 === 0) { d /= 2; twos++; }
    while (d % 5 === 0) { d /= 5; fives++; }
    if (d !== 1) return null;
    var places = Math.max(twos, fives);
    var scaled = Math.abs(r.n) * Math.pow(10, places) / r.d;   // a whole number
    var s = String(scaled);
    if (places > 0) {
      while (s.length <= places) s = '0' + s;
      s = s.slice(0, s.length - places) + '.' + s.slice(s.length - places);
    }
    return (r.n < 0 ? MINUS : '') + s;
  }
  function num(r) { var d = dec(r); return d === null ? fmt(r) : d; }

  /* ---------- the line through two points ---------- */
  function pt(p) { return [toRat(p[0]), toRat(p[1])]; }

  function line(p1, p2) {
    var a = pt(p1), b = pt(p2);
    var left = a, right = b;
    if (a[0].n * b[0].d > b[0].n * a[0].d) { left = b; right = a; }
    var run = sub(right[0], left[0]), rise = sub(right[1], left[1]);
    if (isZero(run)) {
      // a vertical line (or one point): rise from the lower point up
      var lo = a, hi = b;
      if (a[1].n * b[1].d > b[1].n * a[1].d) { lo = b; hi = a; }
      rise = sub(hi[1], lo[1]);
      if (isZero(rise)) return { kind: 'point', slope: null, intercept: null, rise: rat(0), run: rat(0), x: a[0], points: [a, b] };
      return { kind: 'vertical', slope: null, intercept: null, rise: rise, run: rat(0), x: a[0], points: [a, b] };
    }
    var slope = div(rise, run);
    var intercept = sub(left[1], mul(slope, left[0]));
    return { kind: 'line', slope: slope, intercept: intercept, rise: rise, run: run, x: null, points: [a, b] };
  }

  /* "(3/2)x", "2x", "x", "−x", "−(3/2)x"; a coefficient of 0 gives "". */
  function coefTimes(m, v) {
    if (isZero(m)) return '';
    var sign = m.n < 0 ? MINUS : '', a = rat(Math.abs(m.n), m.d);
    if (eq(a, rat(1))) return sign + v;
    return sign + (isInt(a) ? fmt(a) : '(' + fmt(a) + ')') + v;
  }
  /* " + 1/2", " − 1/2", or "" for 0: a term after the first. */
  function plusTerm(r) {
    if (isZero(r)) return '';
    return (r.n < 0 ? ' ' + MINUS + ' ' : ' + ') + fmt(rat(Math.abs(r.n), r.d));
  }

  function slopeIntercept(l) {
    if (!l || l.kind === 'point') return null;
    if (l.kind === 'vertical') return 'x = ' + fmt(l.x) + ', slope undefined';
    var mx = coefTimes(l.slope, 'x');
    if (!mx) return 'y = ' + fmt(l.intercept);
    return 'y = ' + mx + plusTerm(l.intercept);
  }

  /* "y − 2", "y + 2", "y": the variable less a coordinate. */
  function shifted(v, c) {
    if (isZero(c)) return v;
    return v + (c.n < 0 ? ' + ' : ' ' + MINUS + ' ') + fmt(rat(Math.abs(c.n), c.d));
  }
  function pointSlope(l, p) {
    if (!l || l.kind === 'point') return null;
    var q = p ? pt(p) : l.points[0];
    if (l.kind === 'vertical') return 'x = ' + fmt(l.x) + ' (the slope is undefined, so there is no point-slope form)';
    var left = shifted('y', q[1]);
    var inner = shifted('x', q[0]);
    var m = l.slope, right;
    if (isZero(m)) right = inner === 'x' ? '0' : '0(' + inner + ')';
    else if (inner === 'x') right = coefTimes(m, 'x');
    else {
      var a = rat(Math.abs(m.n), m.d), sign = m.n < 0 ? MINUS : '';
      if (eq(a, rat(1))) right = sign ? sign + '(' + inner + ')' : inner;
      else right = sign + (isInt(a) ? fmt(a) : '(' + fmt(a) + ')') + '(' + inner + ')';
    }
    return left + ' = ' + right;
  }

  function lcm(a, b) { return a / gcd(a, b) * b; }
  function standard(l) {
    if (!l || l.kind === 'point') return null;
    // rise·x − run·y = rise·x1 − run·y1, through the first point
    var q = l.points[0];
    var A = l.rise, B = neg(l.run), C = sub(mul(l.rise, q[0]), mul(l.run, q[1]));
    var L = lcm(lcm(A.d, B.d), C.d);
    var a = A.n * (L / A.d), b = B.n * (L / B.d), c = C.n * (L / C.d);
    var g = gcd(gcd(a, b), c) || 1;
    a /= g; b /= g; c /= g;
    if (a < 0 || (a === 0 && b < 0)) { a = -a; b = -b; c = -c; }
    a += 0; b += 0; c += 0;
    var text;
    if (a === 0) text = coefTimes(rat(b), 'y');
    else {
      text = coefTimes(rat(a), 'x');
      if (b !== 0) text += (b < 0 ? ' ' + MINUS + ' ' : ' + ') + coefTimes(rat(Math.abs(b)), 'y');
    }
    return { A: a, B: b, C: c, text: text + ' = ' + fmt(rat(c)) };
  }

  function equation(l, form, p) {
    if (form === 'point-slope') return pointSlope(l, p);
    if (form === 'standard') { var s = standard(l); return s && s.text; }
    return slopeIntercept(l);
  }

  function slopeText(l) {
    if (!l || l.kind === 'point') return null;
    if (l.kind === 'vertical') return 'undefined';
    var f = fmt(l.slope), d = dec(l.slope);
    return d === null || d === f ? f : f + ' = ' + d;
  }

  function table(l, xs) {
    return xs.map(function (x) {
      var xr = toRat(x);
      if (!l || l.kind !== 'line') return { x: xr, y: null, text: '' };
      var y = add(mul(l.slope, xr), l.intercept);
      return { x: xr, y: y, text: num(y) };
    });
  }


  /* ---------- two lines (WM12) ---------- */
  var SUB = { 1: '₁', 2: '₂' };
  function isLine(l) { return !!l && (l.kind === 'line' || l.kind === 'vertical'); }
  /* What two lines are to each other. Vertical lines have no slope, so they are handled first. */
  function relation(l1, l2) {
    if (!isLine(l1) || !isLine(l2)) return null;
    if (l1.kind === 'vertical' && l2.kind === 'vertical') return eq(l1.x, l2.x) ? 'same' : 'parallel';
    if (l1.kind === 'vertical' || l2.kind === 'vertical') {
      var other = l1.kind === 'vertical' ? l2 : l1;
      return isZero(other.slope) ? 'perpendicular' : 'none';
    }
    if (eq(l1.slope, l2.slope)) return eq(l1.intercept, l2.intercept) ? 'same' : 'parallel';
    return eq(mul(l1.slope, l2.slope), rat(-1)) ? 'perpendicular' : 'none';
  }
  function relationText(l1, l2) {
    var r = relation(l1, l2);
    if (r === null) return null;
    if (r === 'same') return 'The same line';
    if (r === 'parallel') {
      return l1.kind === 'vertical' ? 'Parallel (both lines are vertical)' : 'Parallel (both slopes are ' + fmt(l1.slope) + ')';
    }
    if (r === 'perpendicular') {
      if (l1.kind === 'vertical' || l2.kind === 'vertical') return 'Perpendicular (one line is vertical and the other horizontal, so m' + SUB[1] + ' × m' + SUB[2] + ' does not exist)';
      return 'Perpendicular (m' + SUB[1] + ' × m' + SUB[2] + ' = ' + MINUS + '1)';
    }
    return 'Neither parallel nor perpendicular';
  }
  function pointText(x, y) { return '(' + fmt(x) + ', ' + fmt(y) + ')'; }
  /* Where two lines meet, exactly. */
  function intersect(l1, l2) {
    if (!isLine(l1) || !isLine(l2)) return null;
    var r = relation(l1, l2);
    if (r === 'same') return { kind: 'same' };
    if (r === 'parallel') return { kind: 'parallel' };
    var x, y;
    if (l1.kind === 'vertical') { x = l1.x; y = add(mul(l2.slope, x), l2.intercept); }
    else if (l2.kind === 'vertical') { x = l2.x; y = add(mul(l1.slope, x), l1.intercept); }
    else {
      x = div(sub(l2.intercept, l1.intercept), sub(l1.slope, l2.slope));
      y = add(mul(l1.slope, x), l1.intercept);
    }
    return { kind: 'point', x: x, y: y, text: pointText(x, y) };
  }
  /* Is the intersection on the plane, and if not, which way is it off? */
  function offPlane(x, y, lim) {
    lim = lim === undefined ? LIMIT : lim;
    var out = [];
    if (x.n > lim * x.d) out.push('x = ' + fmt(x) + ' is right of ' + lim);
    else if (x.n < -lim * x.d) out.push('x = ' + fmt(x) + ' is left of ' + MINUS + lim);
    if (y.n > lim * y.d) out.push('y = ' + fmt(y) + ' is above ' + lim);
    else if (y.n < -lim * y.d) out.push('y = ' + fmt(y) + ' is below ' + MINUS + lim);
    return out;
  }

  /* ---------- proportional: y = kx through the origin ---------- */
  /* B is the second point; A is the origin. */
  function proportional(b) {
    var x = toRat(b[0]), y = toRat(b[1]);
    if (isZero(x) && isZero(y)) return { kind: 'origin' };
    if (isZero(x)) return { kind: 'axis', y: y };
    var k = div(y, x);
    function wrap(v) { var s = num(v); return v.n < 0 ? '(' + s + ')' : s; }
    return { kind: 'k', k: k, text: 'k = y ÷ x = ' + wrap(y) + ' ÷ ' + wrap(x) + ' = ' + fmt(k) };
  }

  /* ---------- inequalities and shading ---------- */
  var RELS = ['≥', '>', '≤', '<'];
  var REL_WORD = { '≥': 'greater than or equal to', '>': 'greater than', '≤': 'less than or equal to', '<': 'less than' };
  function normalizeRel(r) { return RELS.indexOf(r) === -1 ? RELS[0] : r; }
  function isStrict(rel) { return rel === '>' || rel === '<'; }
  function upSide(rel) { return rel === '≥' || rel === '>'; }   // above a line, right of a vertical one

  function inequalityText(l, rel) {
    if (!isLine(l)) return null;
    rel = normalizeRel(rel);
    if (l.kind === 'vertical') return 'x ' + rel + ' ' + fmt(l.x);
    var mx = coefTimes(l.slope, 'x');
    return 'y ' + rel + ' ' + (mx ? mx + plusTerm(l.intercept) : fmt(l.intercept));
  }
  /* The boundary's own value at the point: y on a line, x on a vertical one. */
  function boundaryAt(l, p) { return l.kind === 'vertical' ? l.x : add(mul(l.slope, p[0]), l.intercept); }
  function holds(l, p, rel) {
    if (!isLine(l)) return null;
    rel = normalizeRel(rel);
    var q = pt(p), have = l.kind === 'vertical' ? q[0] : q[1], want = boundaryAt(l, q);
    var c = have.n * want.d - want.n * have.d;      // sign of have − want (denominators are positive)
    if (c === 0) return !isStrict(rel);
    return upSide(rel) ? c > 0 : c < 0;
  }
  var TEST_POINTS = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [-1, 0], [0, -1], [2, 1], [1, 2], [-1, -1]];
  function testInfo(l, rel) {
    if (!isLine(l)) return null;
    rel = normalizeRel(rel);
    var p = null;
    for (var i = 0; i < TEST_POINTS.length && !p; i++) {
      var q = pt(TEST_POINTS[i]);
      var d = l.kind === 'vertical' ? sub(q[0], l.x) : sub(q[1], boundaryAt(l, q));
      if (!isZero(d)) p = TEST_POINTS[i];
    }
    var q2 = pt(p), lhs = l.kind === 'vertical' ? q2[0] : q2[1], rhs = boundaryAt(l, q2);
    var yes = holds(l, p, rel);
    var name = '(' + fmt(q2[0]) + ', ' + fmt(q2[1]) + ')';
    return {
      p: p, lhs: lhs, rhs: rhs, holds: yes,
      text: 'Test ' + name + ': is ' + fmt(lhs) + ' ' + rel + ' ' + fmt(rhs) + '? ' +
        (yes ? 'Yes, so shade the side with ' : 'No, so shade the side without ') + name + '.'
    };
  }
  function sideWord(l, rel) {
    rel = normalizeRel(rel);
    if (l.kind === 'vertical') return upSide(rel) ? 'right' : 'left';
    return upSide(rel) ? 'above' : 'below';
  }

  /* Two shadings. Parallel boundaries decide it by comparing the two offsets; any other pair of
     lines always overlaps in a wedge (it may lie off the plane). */
  function overlap(l1, r1, l2, r2) {
    if (!isLine(l1) || !isLine(l2)) return null;
    r1 = normalizeRel(r1); r2 = normalizeRel(r2);
    var rl = relation(l1, l2);
    if (rl !== 'parallel' && rl !== 'same') return { kind: 'region', text: 'The solution is the part where both shadings overlap.' };
    var c1 = l1.kind === 'vertical' ? l1.x : l1.intercept, c2 = l2.kind === 'vertical' ? l2.x : l2.intercept;
    var s1 = upSide(r1), s2 = upSide(r2);
    var cmp = c1.n * c2.d - c2.n * c1.d;            // sign of c1 − c2
    if (s1 === s2) return { kind: 'region', text: 'The solution is the half of the plane that both shadings share.' };
    // opposite directions: the lower one is the "up" side
    var lowC = s1 ? cmp : -cmp;                      // < 0: the up-boundary is below the down-boundary: a strip
    if (lowC < 0) return { kind: 'region', text: 'The solution is the strip between the two parallel lines.' };
    if (lowC > 0) return { kind: 'empty', text: 'No solution: the shadings never overlap.' };
    // the same boundary: only the line itself, and only if both include it
    if (!isStrict(r1) && !isStrict(r2)) return { kind: 'line', text: 'The solution is only the line itself.' };
    return { kind: 'empty', text: 'No solution: the shadings never overlap.' };
  }

  /* A convex polygon cut by f(x, y) >= 0 (Sutherland-Hodgman). Floats: for drawing only. */
  function clip(poly, f) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a[0], a[1]), fb = f(b[0], b[1]);
      if (fa >= 0) out.push(a);
      if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) {
        var t = fa / (fa - fb);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    return out;
  }
  function inside(l, rel) {
    var s = upSide(normalizeRel(rel)) ? 1 : -1;
    if (l.kind === 'vertical') { var vx = l.x.n / l.x.d; return function (x) { return s * (x - vx); }; }
    var m = l.slope.n / l.slope.d, b = l.intercept.n / l.intercept.d;
    return function (x, y) { return s * (y - (m * x + b)); };
  }
  function planeSquare(lim) { return [[-lim, -lim], [lim, -lim], [lim, lim], [-lim, lim]]; }
  function halfPlane(l, rel, lim) {
    if (!isLine(l)) return [];
    return clip(planeSquare(lim === undefined ? LIMIT : lim), inside(l, rel));
  }
  function overlapPolygon(l1, r1, l2, r2, lim) {
    if (!isLine(l1) || !isLine(l2)) return [];
    return clip(halfPlane(l1, r1, lim), inside(l2, r2));
  }
  function polygonArea(poly) {
    var a = 0;
    for (var i = 0; i < poly.length; i++) { var p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(a) / 2;
  }

  /* ---------- the seeded challenge ---------- */
  /* mulberry32, as 081 and 098 have it (_shared/rng.js has not landed). */
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var SEED = { min: 1, max: 999999 };
  function normalizeSeed(v) {
    var n = Math.round(Number(v));
    if (!isFinite(n) || n < SEED.min) return SEED.min;
    return Math.min(SEED.max, n);
  }
  /* Two lattice points from −8 to 8, not on one vertical line: a rule y = mx + b to find. */
  function challenge(seed) {
    var rng = makeRng(normalizeSeed(seed));
    function pick() { return Math.floor(rng() * 17) - 8; }
    var A = [pick(), pick()], B;
    var guard = 0;
    do { B = [pick(), pick()]; guard++; } while (B[0] === A[0] && guard < 100);
    if (B[0] === A[0]) B[0] = A[0] === 8 ? 7 : A[0] + 1;
    return { seed: normalizeSeed(seed), A: A, B: B };
  }

  /* ---------- settings ---------- */
  function clampInt(v, lo, hi, dflt) {
    var n = Math.round(Number(v));
    if (v === null || v === '' || !isFinite(n)) return dflt;
    return Math.max(lo, Math.min(hi, n));
  }
  function normalizeSettings(s) {
    s = s && typeof s === 'object' ? s : {};
    var out = {
      half: s.half === true,
      form: FORMS.indexOf(s.form) === -1 ? FORMS[0] : s.form,
      start: clampInt(s.start, START.min, START.max, START.dflt)
    };
    // the three switches of WM12: kept only when on, so a page with them off saves what it always saved
    if (s.two === true) out.two = true;
    if (s.prop === true) out.prop = true;
    if (s.shade === true) out.shade = true;
    return out;
  }
  /* A point kept on the plane and on the grid: whole units, or halves. */
  function snap(v, half) {
    var step = half ? 0.5 : 1;
    var r = Math.round(v / step) * step;
    return Math.max(-LIMIT, Math.min(LIMIT, r)) + 0;
  }

  root.LineKit = {
    MINUS: MINUS, LIMIT: LIMIT, FORMS: FORMS, FORM_LABEL: FORM_LABEL, START: START, SEED: SEED,
    rat: rat, toRat: toRat, add: add, sub: sub, mul: mul, div: div, neg: neg, eq: eq, isZero: isZero, isInt: isInt,
    fmt: fmt, dec: dec, num: num,
    line: line, slopeIntercept: slopeIntercept, pointSlope: pointSlope, standard: standard, equation: equation,
    slopeText: slopeText, table: table,
    makeRng: makeRng, normalizeSeed: normalizeSeed, challenge: challenge,
    normalizeSettings: normalizeSettings, snap: snap,
    RELS: RELS, REL_WORD: REL_WORD, normalizeRel: normalizeRel, isStrict: isStrict, upSide: upSide, sideWord: sideWord,
    relation: relation, relationText: relationText, intersect: intersect, pointText: pointText, offPlane: offPlane,
    proportional: proportional, inequalityText: inequalityText, holds: holds, testInfo: testInfo, overlap: overlap,
    halfPlane: halfPlane, overlapPolygon: overlapPolygon, polygonArea: polygonArea
  };
})(typeof window !== 'undefined' ? window : globalThis);
