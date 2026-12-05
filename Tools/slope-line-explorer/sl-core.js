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
    return {
      half: s.half === true,
      form: FORMS.indexOf(s.form) === -1 ? FORMS[0] : s.form,
      start: clampInt(s.start, START.min, START.max, START.dflt)
    };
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
    normalizeSettings: normalizeSettings, snap: snap
  };
})(typeof window !== 'undefined' ? window : globalThis);
