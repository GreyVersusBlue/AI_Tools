/* pt-core.js — the pure rules of 098 Pythagorean & Triangle Explorer (M21, AI-121).
 *
 * No DOM, no storage. Global `PythTri` (window in a page, globalThis in Node).
 *
 * Naming: the right angle is at C, so the legs are a (BC, opposite A) and b
 * (CA, opposite B) and the hypotenuse is c (AB, opposite C), which is the
 * a² + b² = c² that a seventh-grade textbook writes. Lengths are whole units
 * or tenths; every rounding is half-up to one decimal.
 *
 *   hypotenuse(a, b)  { squared, root, exact, text }   text: "5", "√2 ≈ 1.4", "√52 = 2√13 ≈ 7.2"
 *   leg(c, b)         the same for a missing leg; null unless c > b > 0
 *   angles(p1, p2, p3) the three angles in degrees, one decimal, summing to exactly 180.0
 *   triples()         primitive triples with c ≤ 25 and their multiples with c ≤ 50
 *   makeProblem(kind, rng), makeSheet({ seed, count, kinds }), makeRng(seed)
 *
 * The worksheet is seeded: the same seed, count and kinds give the same sheet.
 * makeRng is 081's mulberry32, copied (no _shared/rng.js exists yet).
 */
(function (root) {
  'use strict';

  var KINDS = ['hyp-triple', 'leg-triple', 'hyp-tenth', 'leg-tenth'];
  var KIND_LABEL = {
    'hyp-triple': 'Hypotenuse, whole number',
    'leg-triple': 'Leg, whole number',
    'hyp-tenth': 'Hypotenuse, nearest tenth',
    'leg-tenth': 'Leg, nearest tenth'
  };
  var UNITS = ['cm', 'm', 'in', 'ft', 'yd', 'units'];
  var COUNT = { min: 6, max: 16, dflt: 12 };
  var PER_PAGE = 12;

  /* Round half-up to one decimal. A square root that is not a whole tenth is
     irrational, so it is never exactly on a .x5 boundary; the 1e-9 only
     guards a value such as 2.25 * 10 that floats as 22.4999. */
  function round1(x) { return Math.floor(x * 10 + 0.5 + 1e-9) / 10; }
  function fmt1(x) { return round1(x).toFixed(1); }

  /* A length or an area for the page: whole numbers bare, others to at most
     two decimals with trailing zeros off ("6.25", "2.5"). */
  function num(x) {
    var r = Math.round(x * 100) / 100;
    if (Object.is(r, -0)) r = 0;
    return String(r);
  }

  /* √n for a whole n: the largest square factor out front. */
  function simplifyRadical(n) {
    var outside = 1, inside = n;
    for (var f = 2; f * f <= inside; f++) {
      while (inside % (f * f) === 0) { inside /= f * f; outside *= f; }
    }
    return { outside: outside, inside: inside };
  }

  /* The root of a sum of squares. `squared` comes from lengths in tenths, so
     squared * 100 is a whole number; the root is exact when that number is a
     perfect square (2.25 has root 1.5). */
  function rootOf(squared) {
    var hundredths = Math.round(squared * 100);
    var s = Math.round(Math.sqrt(hundredths));
    if (s * s === hundredths) {
      var r = s / 10;
      return { squared: hundredths / 100, root: r, exact: true, text: num(r) };
    }
    var sq = hundredths / 100;
    var root = round1(Math.sqrt(sq));
    var text;
    if (hundredths % 100 === 0) {
      var n = hundredths / 100, sr = simplifyRadical(n);
      text = '√' + n + (sr.outside > 1 ? ' = ' + sr.outside + '√' + sr.inside : '') + ' ≈ ' + root.toFixed(1);
    } else {
      text = '√' + num(sq) + ' ≈ ' + root.toFixed(1);
    }
    return { squared: sq, root: root, exact: false, text: text };
  }

  function hypotenuse(a, b) { return rootOf(a * a + b * b); }

  function leg(c, b) {
    if (!(c > b && b > 0)) return null;
    return rootOf(c * c - b * b);
  }

  /* The angle at p between the rays to q and r, in degrees. */
  function angleAt(p, q, r) {
    var ux = q[0] - p[0], uy = q[1] - p[1], vx = r[0] - p[0], vy = r[1] - p[1];
    return Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) * 180 / Math.PI;
  }

  function area2(p1, p2, p3) {
    return (p2[0] - p1[0]) * (p3[1] - p1[1]) - (p2[1] - p1[1]) * (p3[0] - p1[0]);
  }

  /* The angles at p1, p2, p3, in that order. The two smaller are rounded to
     one decimal and the largest is 180 minus their sum, so what is shown
     always adds to 180.0. null for a flat or repeated-corner triangle. */
  function angles(p1, p2, p3) {
    if (Math.abs(area2(p1, p2, p3)) < 1e-9) return null;
    var raw = [angleAt(p1, p2, p3), angleAt(p2, p3, p1), angleAt(p3, p1, p2)];
    var big = 0;
    for (var i = 1; i < 3; i++) if (raw[i] > raw[big]) big = i;
    var out = [0, 0, 0], sum = 0;
    for (var j = 0; j < 3; j++) if (j !== big) { out[j] = round1(raw[j]); sum += out[j] * 10; }
    out[big] = (1800 - Math.round(sum)) / 10;
    return out;
  }

  /* "36.9 + 53.1 + 90.0 = 180.0" */
  function angleSum(list) {
    var tenths = list.reduce(function (s, x) { return s + Math.round(x * 10); }, 0);
    return list.map(function (x) { return x.toFixed(1); }).join(' + ') + ' = ' + (tenths / 10).toFixed(1);
  }

  var PRIMITIVE = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]];

  function triples() {
    var out = [];
    PRIMITIVE.forEach(function (t) {
      for (var k = 1; k * t[2] <= 50; k++) out.push({ a: t[0] * k, b: t[1] * k, c: t[2] * k, k: k, primitive: t });
    });
    return out.sort(function (x, y) { return x.c - y.c || x.a - y.a; });
  }

  /* ---------- the seeded worksheet ---------- */
  function makeRng(seed) {
    var state = seed >>> 0;
    return function () {
      state |= 0; state = (state + 0x6D2B79F5) | 0;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randInt(rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; }
  function pick(rng, arr) { return arr[randInt(rng, 0, arr.length - 1)]; }

  function isSquare(n) { var s = Math.round(Math.sqrt(n)); return s * s === n; }

  /* The work line for the key. */
  function hypWork(a, b, h) {
    return a + '² + ' + b + '² = ' + (a * a + b * b) + ', c = ' + h.text;
  }
  function legWork(c, b, l, name) {
    return c + '² − ' + b + '² = ' + (c * c - b * b) + ', ' + name + ' = ' + l.text;
  }

  /* One problem. a and b are the legs, c the hypotenuse; `unknown` names the
     side shown as "?", and `answer` is its length (a number, whole for the
     triple kinds, to the nearest tenth otherwise). */
  function makeProblem(kind, rng) {
    var unit = pick(rng, UNITS);
    var a, b, c, unknown, res;
    if (kind === 'hyp-triple' || kind === 'leg-triple') {
      var options = [];
      PRIMITIVE.forEach(function (t) { for (var k = 1; k <= 3 && k * t[2] <= 50; k++) options.push([t[0] * k, t[1] * k, t[2] * k]); });
      var t = pick(rng, options);
      if (rng() < 0.5) { a = t[0]; b = t[1]; } else { a = t[1]; b = t[0]; }
      c = t[2];
      unknown = kind === 'hyp-triple' ? 'c' : (rng() < 0.5 ? 'a' : 'b');
    } else if (kind === 'hyp-tenth') {
      do { a = randInt(rng, 1, 12); b = randInt(rng, 1, 12); } while (isSquare(a * a + b * b));
      c = Math.sqrt(a * a + b * b);
      unknown = 'c';
    } else if (kind === 'leg-tenth') {
      var known;
      do { c = randInt(rng, 5, 15); known = randInt(rng, 1, c - 1); } while (isSquare(c * c - known * known));
      unknown = rng() < 0.5 ? 'a' : 'b';
      if (unknown === 'a') { b = known; a = Math.sqrt(c * c - b * b); } else { a = known; b = Math.sqrt(c * c - a * a); }
    } else {
      throw new Error('PythTri.makeProblem: unknown kind ' + kind);
    }
    var work;
    if (unknown === 'c') { res = hypotenuse(a, b); work = hypWork(a, b, res); }
    else if (unknown === 'a') { res = leg(c, b); work = legWork(c, b, res, 'a'); }
    else { res = leg(c, a); work = legWork(c, a, res, 'b'); }
    var shown = { a: unknown === 'a' ? null : a, b: unknown === 'b' ? null : b, c: unknown === 'c' ? null : c };
    return {
      kind: kind, unit: unit, unknown: unknown, sides: shown,
      answer: res.root, exact: res.exact, work: work,
      // the drawing's proportions: the true lengths, the unknown included
      shape: { a: a, b: b, c: c }
    };
  }

  /* Two problems are the same when they are the same triangle, whichever
     leg is drawn along the bottom and whichever side is asked for. */
  function triangleKey(p) {
    var legs = [p.shape.a, p.shape.b].map(function (x) { return Math.round(x * 1000); }).sort(function (x, y) { return x - y; });
    return legs.join('-') + '-' + Math.round(p.shape.c * 1000);
  }
  function sameProblem(p, q) { return triangleKey(p) === triangleKey(q); }

  function normalizeOpts(o) {
    o = o || {};
    var count = Math.round(Number(o.count));
    if (!isFinite(count)) count = COUNT.dflt;
    count = Math.max(COUNT.min, Math.min(COUNT.max, count));
    var kinds = Array.isArray(o.kinds) ? KINDS.filter(function (k) { return o.kinds.indexOf(k) !== -1; }) : KINDS.slice();
    if (!kinds.length) kinds = KINDS.slice();
    var seed = Math.floor(Number(o.seed));
    if (!isFinite(seed) || seed < 1) seed = 1;
    if (seed > 999999) seed = seed % 999999 + 1;
    return { count: count, kinds: kinds, seed: seed };
  }

  /* A sheet: the kinds taken in turn so each appears as evenly as the count
     allows, then shuffled. A triangle already on the sheet is drawn again,
     up to 200 times: only the whole-number kinds can run out, since they
     share ten triangles, and a sheet asking for more of them repeats some. */
  function makeSheet(opts) {
    var o = normalizeOpts(opts);
    var rng = makeRng(o.seed);
    var list = [];
    for (var i = 0; i < o.count; i++) {
      var kind = o.kinds[i % o.kinds.length], p, tries = 0;
      do { p = makeProblem(kind, rng); tries++; }
      while (tries < 200 && list.some(function (q) { return sameProblem(p, q); }));
      list.push(p);
    }
    for (var j = list.length - 1; j > 0; j--) {
      var r = randInt(rng, 0, j), tmp = list[j]; list[j] = list[r]; list[r] = tmp;
    }
    return { seed: o.seed, count: o.count, kinds: o.kinds, problems: list };
  }

  /* Worksheet pages: twelve to a page, a longer sheet split evenly. */
  function pages(n) {
    var count = Math.ceil(n / PER_PAGE), out = [], start = 0;
    for (var i = 0; i < count; i++) {
      var size = Math.ceil((n - start) / (count - i));
      out.push([start, start + size]); start += size;
    }
    return out;
  }

  /* The prompt under a problem's drawing. */
  function ask(p) {
    var side = p.unknown === 'c' ? 'the hypotenuse c' : 'the leg ' + p.unknown;
    return 'Find ' + side + '.' + (p.kind.indexOf('tenth') !== -1 ? ' Round to the nearest tenth.' : '');
  }

  /* ---------- the explore triangle ---------- */
  var LEG = { min: 1, max: 24 };
  function clampLeg(v, snap) {
    var step = snap ? 1 : 0.1;
    var r = Math.round(v / step) * step;
    r = Math.round(r * 10) / 10;
    return Math.max(LEG.min, Math.min(LEG.max, r));
  }

  /* "a² + b² = c²: 9 + 16 = 25, so c = 5" */
  function readout(a, b) {
    var h = hypotenuse(a, b);
    return {
      a2: num(a * a), b2: num(b * b), c2: num(h.squared), c: h,
      line: 'a² + b² = c²: ' + num(a * a) + ' + ' + num(b * b) + ' = ' + num(h.squared) + ', so c = ' + h.text
    };
  }

  function normalizeSettings(s) {
    s = s && typeof s === 'object' ? s : {};
    var o = normalizeOpts(s);
    return { locked: s.locked === true, seed: o.seed, count: o.count, kinds: o.kinds };
  }

  root.PythTri = {
    KINDS: KINDS, KIND_LABEL: KIND_LABEL, UNITS: UNITS, COUNT: COUNT, PER_PAGE: PER_PAGE, LEG: LEG,
    round1: round1, fmt1: fmt1, num: num, simplifyRadical: simplifyRadical,
    hypotenuse: hypotenuse, leg: leg, angles: angles, angleSum: angleSum, triples: triples,
    makeRng: makeRng, makeProblem: makeProblem, makeSheet: makeSheet, normalizeOpts: normalizeOpts,
    pages: pages, ask: ask, clampLeg: clampLeg, readout: readout, normalizeSettings: normalizeSettings
  };
})(typeof window !== 'undefined' ? window : globalThis);
