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
 *   Kinds beyond the first four (AI-468, WM16): 'converse' (is it a right triangle? yes and no from the
 *   seed, balanced), 'distance' (two lattice points on a grid), 'special' (45-45-90 and 30-60-90, exact
 *   answers). The first four kinds make byte-identical sheets to what they made before: new kinds are
 *   appended, a new kind draws from the rng only when it is ticked, and the default kinds are still the first four.
 *   distanceLayout(p, W, H), specialLayout(p, W, H) are pure drawings (shapes and text boxes) the page draws
 *   and the tests measure.
 *
 * The worksheet is seeded: the same seed, count and kinds give the same sheet.
 * makeRng is 081's mulberry32, copied (no _shared/rng.js exists yet).
 */
(function (root) {
  'use strict';

  var OLD_KINDS = ['hyp-triple', 'leg-triple', 'hyp-tenth', 'leg-tenth'];
  var KINDS = OLD_KINDS.concat(['converse', 'distance', 'special']);
  var DEFAULT_KINDS = OLD_KINDS.slice();
  var KIND_LABEL = {
    'hyp-triple': 'Hypotenuse, whole number',
    'leg-triple': 'Leg, whole number',
    'hyp-tenth': 'Hypotenuse, nearest tenth',
    'leg-tenth': 'Leg, nearest tenth',
    'converse': 'Is it a right triangle? (converse)',
    'distance': 'Distance between two points',
    'special': 'Special right triangles (exact answers)'
  };
  function isOld(kind) { return OLD_KINDS.indexOf(kind) !== -1; }
  var UNITS = ['cm', 'm', 'in', 'ft', 'yd', 'units'];
  var COUNT = { min: 6, max: 16, dflt: 12 };
  var PER_PAGE = 12;
  var PER_PAGE_TALL = 9;   // a sheet with any new kind: taller cards, three rows to a page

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
  function makeProblem(kind, rng, hint) {
    var unit = pick(rng, UNITS);
    var a, b, c, unknown, res;
    if (kind === 'converse') return converseProblem(rng, unit, hint && typeof hint.yes === 'boolean' ? hint.yes : undefined);
    if (kind === 'distance') return distanceProblem(rng);
    if (kind === 'special') return specialProblem(rng, unit);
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

  /* ---------- exact values: (n/d)·√r, for the special triangles ---------- */
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function quad(n, d, r) {
    var sr = simplifyRadical(r); n *= sr.outside; r = sr.inside;
    var g = gcd(n, d);
    return { n: n / g, d: d / g, r: r };
  }
  function quadValue(q) { return q.n / q.d * Math.sqrt(q.r); }
  /* "7√2/2", "5√3", "√3/3", "12", "7/2" (a rationalised form: never a √ in a denominator) */
  function quadExact(q) {
    if (q.r === 1) return q.d === 1 ? String(q.n) : q.n + '/' + q.d;
    return (q.n === 1 ? '' : String(q.n)) + '√' + q.r + (q.d === 1 ? '' : '/' + q.d);
  }
  /* The exact form first, then the tenth: "7√2/2 ≈ 4.9", "5√3 ≈ 8.7", "12", "7/2 = 3.5". */
  function quadText(q) {
    var e = quadExact(q);
    if (q.r === 1) return q.d === 1 ? e : e + ' = ' + num(q.n / q.d);
    return e + ' ≈ ' + fmt1(quadValue(q));
  }
  function minus(n) { return n < 0 ? '−' + (-n) : String(n); }

  /* ---------- converse: is it a right triangle? ---------- */
  var CONV_PRIMS = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [12, 35, 37], [9, 40, 41], [28, 45, 53], [11, 60, 61]];
  function isRight3(s) {
    var t = s.slice().sort(function (x, y) { return x - y; });
    return t[0] * t[0] + t[1] * t[1] === t[2] * t[2];
  }
  function isTriangle3(s) {
    var t = s.slice().sort(function (x, y) { return x - y; });
    return t[0] > 0 && t[0] + t[1] > t[2];
  }
  function converseWork(sides) {
    var t = sides.slice().sort(function (x, y) { return x - y; });
    var l = t[0] * t[0] + t[1] * t[1], r = t[2] * t[2];
    var head = t[0] + '² + ' + t[1] + '² = ' + (t[0] * t[0]) + ' + ' + (t[1] * t[1]) + ' = ' + l;
    return l === r
      ? head + ' and ' + t[2] + '² = ' + r + ': equal, so it is a right triangle'
      : head + ' but ' + t[2] + '² = ' + r + ': ' + l + ' ≠ ' + r + ', so it is not a right triangle';
  }
  function converseProblem(rng, unit, yes) {
    if (yes === undefined) yes = rng() < 0.5;
    var prim = pick(rng, CONV_PRIMS), kmax = Math.min(6, Math.floor(65 / prim[2]));
    var k = randInt(rng, 1, kmax);
    var t = [prim[0] * k, prim[1] * k, prim[2] * k], s = t.slice();
    if (!yes) {
      var tries = 0;
      do {
        s = t.slice();
        var side = randInt(rng, 0, 2), amount = pick(rng, [-3, -2, -1, 1, 2, 3]);
        s[side] += amount;
        tries++;
      } while (tries < 100 && (s[0] < 1 || s[1] < 1 || s[2] < 1 || !isTriangle3(s) || isRight3(s)));
    }
    // printed order: small to large half the time, otherwise mixed, so the longest side must be found
    var order = s.slice();
    if (rng() < 0.5) order.sort(function (x, y) { return x - y; });
    else for (var j = 2; j > 0; j--) { var r = randInt(rng, 0, j), tmp = order[j]; order[j] = order[r]; order[r] = tmp; }
    var right = isRight3(s);
    return {
      kind: 'converse', unit: unit, sides: order, right: right, answer: right ? 'Yes' : 'No',
      work: converseWork(s), keyAnswer: right ? 'Yes' : 'No',
      key: s.slice().sort(function (x, y) { return x - y; }).join('-')
    };
  }

  /* ---------- distance between two lattice points ---------- */
  function distanceProblem(rng) {
    var x1, y1, x2, y2;
    do { x1 = randInt(rng, -8, 8); y1 = randInt(rng, -8, 8); x2 = randInt(rng, -8, 8); y2 = randInt(rng, -8, 8); }
    while (x1 === x2 || y1 === y2);
    var dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1), res = hypotenuse(dx, dy), d2 = dx * dx + dy * dy;
    var work = 'run ' + dx + ', rise ' + dy + ': ' + dx + '² + ' + dy + '² = ' + d2 +
      ', d = ' + (res.exact ? '√' + d2 + ' = ' + res.text : res.text);
    var exactPart = res.exact ? res.text : res.text.replace(/ ≈ .*$/, '').replace(/^.* = /, '');
    return {
      kind: 'distance', unit: 'units', P: [x1, y1], Q: [x2, y2], dx: dx, dy: dy,
      answer: res.root, exact: res.exact, work: work,
      keyAnswer: 'PQ = ' + (res.exact ? res.text : exactPart + ' ≈ ' + res.root.toFixed(1)) + ' units',
      key: x1 + ',' + y1 + ',' + x2 + ',' + y2
    };
  }

  /* ---------- special right triangles ---------- */
  // variant: family, which side is given, the range of its number
  var SPECIAL = [
    { id: '45-leg', family: 45, given: 'leg', lo: 2, hi: 12 },
    { id: '45-hyp', family: 45, given: 'hyp', lo: 2, hi: 16 },
    { id: '45-hyp-rad', family: 45, given: 'hyp', lo: 2, hi: 9 },
    { id: '30-short', family: 30, given: 'short', lo: 2, hi: 12 },
    { id: '30-long-rad', family: 30, given: 'long', lo: 2, hi: 9 },
    { id: '30-long', family: 30, given: 'long', lo: 2, hi: 15 },
    { id: '30-hyp', family: 30, given: 'hyp', lo: 2, hi: 12 }   // the hypotenuse is 2n
  ];
  /* The three sides of a special triangle by role, each an exact quad, and the one that is given.
     45-45-90 roles: leg, leg2, hyp. 30-60-90 roles: short, long, hyp. */
  function specialRoles(id, n) {
    switch (id) {
      case '45-leg': return { roles: { leg: quad(n, 1, 1), leg2: quad(n, 1, 1), hyp: quad(n, 1, 2) }, given: 'leg',
        work: 'Legs are equal; hypotenuse = leg × √2 = ' + n + '√2' };
      case '45-hyp': return { roles: { leg: quad(n, 2, 2), leg2: quad(n, 2, 2), hyp: quad(n, 1, 1) }, given: 'hyp',
        work: 'leg = hypotenuse ÷ √2 = ' + n + '/√2 = ' + n + '√2/2' + (n % 2 === 0 ? ' = ' + quadExact(quad(n, 2, 2)) : '') };
      case '45-hyp-rad': return { roles: { leg: quad(n, 1, 1), leg2: quad(n, 1, 1), hyp: quad(n, 1, 2) }, given: 'hyp',
        work: 'leg = hypotenuse ÷ √2 = ' + n + '√2 ÷ √2 = ' + n };
      case '30-short': return { roles: { short: quad(n, 1, 1), long: quad(n, 1, 3), hyp: quad(2 * n, 1, 1) }, given: 'short',
        work: 'long leg = short × √3 = ' + n + '√3; hypotenuse = 2 × short = ' + (2 * n) };
      case '30-long-rad': return { roles: { short: quad(n, 1, 1), long: quad(n, 1, 3), hyp: quad(2 * n, 1, 1) }, given: 'long',
        work: 'short leg = long ÷ √3 = ' + n + '√3 ÷ √3 = ' + n + '; hypotenuse = 2 × short = ' + (2 * n) };
      case '30-long': return { roles: { short: quad(n, 3, 3), long: quad(n, 1, 1), hyp: quad(2 * n, 3, 3) }, given: 'long',
        work: 'short leg = long ÷ √3 = ' + n + '/√3 = ' + quadExact(quad(n, 3, 3)) + '; hypotenuse = 2 × short = ' + quadExact(quad(2 * n, 3, 3)) };
      case '30-hyp': return { roles: { short: quad(n, 1, 1), long: quad(n, 1, 3), hyp: quad(2 * n, 1, 1) }, given: 'hyp',
        work: 'short leg = hypotenuse ÷ 2 = ' + n + '; long leg = short × √3 = ' + n + '√3' };
    }
    return null;
  }
  function specialProblem(rng, unit) {
    var v = pick(rng, SPECIAL), n = randInt(rng, v.lo, v.hi);
    var r = specialRoles(v.id, n), fam = v.family, roles = r.roles;
    // positions: a along the bottom, b up the left side, c the slope
    var posRole = { c: 'hyp' }, flip = rng() < 0.5;
    if (fam === 45) {
      // the given leg is one of the two; the other is the other
      posRole.a = flip ? 'leg' : 'leg2'; posRole.b = flip ? 'leg2' : 'leg';
    } else {
      posRole.a = flip ? 'short' : 'long'; posRole.b = flip ? 'long' : 'short';
    }
    var angle = { a: fam === 45 ? 45 : (posRole.a === 'short' ? 30 : 60), b: fam === 45 ? 45 : (posRole.b === 'short' ? 30 : 60), c: 90 };
    var givenPos = r.given === 'hyp' ? 'c' : (posRole.a === r.given ? 'a' : 'b');
    var texts = { a: null, b: null, c: null }, answers = [], names = ['x', 'y'], ni = 0, shape = {};
    ['a', 'b', 'c'].forEach(function (pos) {
      var q = roles[posRole[pos]];
      shape[pos] = quadValue(q);
      if (pos === givenPos) texts[pos] = quadExact(q) + ' ' + unit;
      else {
        var name = names[ni++];
        texts[pos] = name;
        answers.push({ label: name, pos: pos, exact: quadExact(q), text: quadText(q), value: quadValue(q) });
      }
    });
    // both unknown sides equal (a 45-45-90 with the hypotenuse given): x and y are both asked for
    var givenQ = roles[posRole[givenPos]];
    var shown = answers.map(function (a) { return a.label + ' = ' + a.text + ' ' + unit; });
    var opp = angle[givenPos];
    var phrase = givenPos === 'c' ? 'the hypotenuse, opposite the 90° angle,'
      : (fam === 45 ? 'a leg, opposite a 45° angle,' : 'the side opposite the ' + opp + '° angle');
    var ask = 'In this ' + (fam === 45 ? '45°-45°-90°' : '30°-60°-90°') + ' triangle, ' + phrase + ' is ' + quadExact(givenQ) + ' ' + unit + '. Find x and y exactly (use √, do not round).';
    return {
      kind: 'special', unit: unit, family: fam, variant: v.id, n: n, given: givenPos, texts: texts, angle: angle,
      shape: shape, answers: answers, answer: answers[0].value, exact: false, work: r.work,
      ask: ask, keyAnswer: shown.join('; '), key: v.id + ':' + n
    };
  }

  /* ---------- drawings (pure): shapes and text boxes, for the page to draw and the tests to measure ---------- */
  var FW = 0.7;   // a generous em-width of one character: wide enough for DejaVu Sans Bold
  function tbox(x, y, anchor, fs, s) {
    var w = s.length * fs * FW, x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    return [x0, y - fs * 0.85, x0 + w, y + fs * 0.25];
  }
  function overlap(a, b, pad) { pad = pad || 0; return a[0] < b[2] + pad && b[0] < a[2] + pad && a[1] < b[3] + pad && b[1] < a[3] + pad; }
  function inside(a, r, pad) { pad = pad || 0; return a[0] >= r[0] + pad && a[1] >= r[1] + pad && a[2] <= r[2] - pad && a[3] <= r[3] - pad; }
  /* does the segment come within pad of the box? */
  function segHits(box, x1, y1, x2, y2, pad) {
    var n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (var i = 0; i <= n; i++) {
      var x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n;
      if (x >= box[0] - pad && x <= box[2] + pad && y >= box[1] - pad && y <= box[3] + pad) return true;
    }
    return false;
  }
  function circleHits(box, cx, cy, r) {
    var nx = Math.max(box[0], Math.min(cx, box[2])), ny = Math.max(box[1], Math.min(cy, box[3]));
    return Math.hypot(nx - cx, ny - cy) < r;
  }
  function text(x, y, anchor, fs, s, extra) {
    var t = { t: 'text', x: r2(x), y: r2(y), a: anchor, fs: fs, s: s, box: tbox(x, y, anchor, fs, s) };
    if (extra) for (var k in extra) t[k] = extra[k];
    return t;
  }
  function r2(x) { return Math.round(x * 100) / 100; }

  /* A small coordinate grid with the two points P and Q labelled, no answer on it. The view is the two
     points' box plus one unit all round (so a point is never on the edge), at least 5 units each way;
     the tick numbers sit outside the frame, so no point is ever under one. */
  function distanceLayout(p, W, H) {
    var lay;
    for (var extra = 1; extra <= 3; extra++) { lay = distanceAt(p, W, H, extra); if (!lay.fallback) break; }
    return lay;
  }
  function distanceAt(p, W, H, pad) {
    var fs = 12, tfs = 10, m = { l: 26, r: 8, t: 8, b: 17 };
    function widen(lo, hi) { var e = 5 - (hi - lo); if (e > 0) { lo -= Math.floor(e / 2); hi += Math.ceil(e / 2); } return [lo, hi]; }
    var xr = widen(Math.min(p.P[0], p.Q[0]) - pad, Math.max(p.P[0], p.Q[0]) + pad);
    var yr = widen(Math.min(p.P[1], p.Q[1]) - pad, Math.max(p.P[1], p.Q[1]) + pad);
    var x0 = xr[0], x1 = xr[1], y0 = yr[0], y1 = yr[1];
    var aw = W - m.l - m.r, ah = H - m.t - m.b;
    var k = Math.min(aw / (x1 - x0), ah / (y1 - y0), 24);
    var rw = (x1 - x0) * k, rh = (y1 - y0) * k, left = m.l + (aw - rw) / 2, top = m.t + (ah - rh) / 2;
    function px(x) { return left + (x - x0) * k; }
    function py(y) { return top + (y1 - y) * k; }
    var frame = [left, top, left + rw, top + rh];
    var shapes = [], texts = [], v;
    for (v = x0 + 1; v < x1; v++) shapes.push({ t: 'line', c: v === 0 ? 'ax' : 'gl', x1: r2(px(v)), y1: r2(top), x2: r2(px(v)), y2: r2(top + rh) });
    for (v = y0 + 1; v < y1; v++) shapes.push({ t: 'line', c: v === 0 ? 'ax' : 'gl', x1: r2(left), y1: r2(py(v)), x2: r2(left + rw), y2: r2(py(v)) });
    shapes.push({ t: 'rect', c: 'frame', x: r2(left), y: r2(top), w: r2(rw), h: r2(rh) });
    function stepFor(need) { var st = 1; while (k * st < need) st = st === 1 ? 2 : st === 2 ? 3 : st === 3 ? 5 : st + 5; return st; }
    var longest = Math.max(minus(x0).length, minus(x1).length), step = stepFor(longest * tfs * FW + 1.5), stepY = stepFor(12.5);
    for (v = x0; v <= x1; v++) if (v % step === 0) texts.push(text(px(v), top + rh + tfs + 2, 'middle', tfs, minus(v), { role: 'tick' }));
    var nx = texts.length;
    for (v = y0; v <= y1; v++) if (v % stepY === 0) {
      var yt = text(left - 4, py(v) + tfs * 0.35, 'end', tfs, minus(v), { role: 'tick' }), clash = false;
      for (var q = 0; q < nx; q++) if (overlap(yt.box, texts[q].box, 1)) clash = true;
      if (!clash) texts.push(yt);   // the corner's two numbers never collide: the lower one gives way
    }
    var pts = [{ n: 'P', c: p.P }, { n: 'Q', c: p.Q }].map(function (o) {
      return { n: o.n, x: px(o.c[0]), y: py(o.c[1]), s: o.n };
    });
    var seg = [pts[0].x, pts[0].y, pts[1].x, pts[1].y], R = 3.4;
    var offs = [[6, -5, 'start'], [-6, -5, 'end'], [6, 13, 'start'], [-6, 13, 'end'], [0, -8, 'middle'], [0, 17, 'middle'], [7, 4, 'start'], [-7, 4, 'end']];
    function cands(pt, other) {
      return offs.map(function (o) { return text(pt.x + o[0], pt.y + o[1], o[2], fs, pt.s, { role: 'point', bold: 1 }); }).filter(function (t) {
        return inside(t.box, frame, 1) && !segHits(t.box, seg[0], seg[1], seg[2], seg[3], 1.5) && !circleHits(t.box, other.x, other.y, R + 2) && !circleHits(t.box, pt.x, pt.y, R + 1.5);
      });
    }
    var cp = cands(pts[0], pts[1]), cq = cands(pts[1], pts[0]), chosen = null;
    outer: for (var i = 0; i < cp.length; i++) for (var j = 0; j < cq.length; j++) {
      if (!overlap(cp[i].box, cq[j].box, 2)) { chosen = [cp[i], cq[j]]; break outer; }
    }
    var fallback = !chosen;
    if (!chosen) chosen = [text(pts[0].x + 7, pts[0].y + 4, 'start', fs, pts[0].s, { role: 'point', bold: 1 }), text(pts[1].x - 7, pts[1].y + 4, 'end', fs, pts[1].s, { role: 'point', bold: 1 })];
    shapes.push({ t: 'line', c: 'seg', x1: r2(seg[0]), y1: r2(seg[1]), x2: r2(seg[2]), y2: r2(seg[3]) });
    pts.forEach(function (pt) { shapes.push({ t: 'dot', x: r2(pt.x), y: r2(pt.y), r: R }); });
    texts = texts.concat(chosen);
    return { W: W, H: H, k: k, frame: frame, shapes: shapes, texts: texts, points: pts.map(function (q) { return [q.x, q.y, R]; }), seg: seg, fallback: fallback };
  }

  /* A special right triangle drawn true to shape: right angle at the bottom left, a along the bottom, b up the
     left side, c the slope; the angles at A (opposite a, the top) and B (opposite b, bottom right) labelled,
     the given side with its value and the others as x and y. */
  function specialLayout(p, W, H) {
    var fs = 12, a = p.shape.a, b = p.shape.b;
    var t = p.texts;
    var lw = Math.max(tbox(0, 0, 'end', fs, t.b)[2] - tbox(0, 0, 'end', fs, t.b)[0], 0);
    var padL = lw + 12, padR = 34, padT = 20, padB = 24;
    var kmax = Math.min((W - padL - padR) / a, (H - padT - padB) / b);
    var best = null;
    for (var k = kmax; k > kmax * 0.45; k *= 0.97) {
      var lay = specialAt(p, W, H, k, padL, padR, padT, padB, fs);
      if (lay.ok) { best = lay; break; }
      best = best || lay;
    }
    return best;
  }
  function specialAt(p, W, H, k, padL, padR, padT, padB, fs) {
    var a = p.shape.a, b = p.shape.b, t = p.texts, A = p.angle;
    var w = a * k, h = b * k;
    var x0 = padL + (W - padL - padR - w) / 2, y0 = H - padB - (H - padT - padB - h) / 2;
    var C = [x0, y0], B = [x0 + w, y0], Ap = [x0, y0 - h];
    var shapes = [{ t: 'poly', c: 'side', pts: [Ap, B, C].map(function (q) { return [r2(q[0]), r2(q[1])]; }) }];
    var m = Math.min(10, w * 0.3, h * 0.3);
    shapes.push({ t: 'polyline', c: 'mark', pts: [[x0 + m, y0], [x0 + m, y0 - m], [x0, y0 - m]].map(function (q) { return [r2(q[0]), r2(q[1])]; }) });
    var len = Math.hypot(w, h), nx = h / len, ny = -w / len, mx = x0 + w / 2, my = y0 - h / 2;
    var texts = [
      text(mx, y0 + 16, 'middle', fs, t.a, { role: 'side', bold: p.given === 'a' ? 1 : 0 }),
      text(x0 - 6, my + 4, 'end', fs, t.b, { role: 'side', bold: p.given === 'b' ? 1 : 0 }),
      text(mx + nx * 8, my + ny * 8 + 4, 'start', fs, t.c, { role: 'side', bold: p.given === 'c' ? 1 : 0 }),
      text(Ap[0], Ap[1] - 7, 'middle', fs, A.a + '°', { role: 'angle' }),
      text(B[0] + 6, B[1] - 3, 'start', fs, A.b + '°', { role: 'angle' })
    ];
    var edges = [[Ap, B], [B, C], [C, Ap], [[x0 + m, y0], [x0 + m, y0 - m]], [[x0 + m, y0 - m], [x0, y0 - m]]];
    var ok = true, bounds = [1, 1, W - 1, H - 1], j;
    texts.forEach(function (tx, ti) {
      if (!inside(tx.box, bounds)) ok = false;
      edges.forEach(function (e) { if (segHits(tx.box, e[0][0], e[0][1], e[1][0], e[1][1], 1.5)) ok = false; });
      for (j = ti + 1; j < texts.length; j++) if (overlap(tx.box, texts[j].box, 2)) ok = false;
    });
    return { W: W, H: H, k: k, shapes: shapes, texts: texts, ok: ok, bounds: bounds, edges: edges };
  }

  /* ---------- the printed lines and the rule line, by kind ---------- */
  function answerLines(p) {
    if (p.kind === 'converse') return ['Check: ________________________', 'Right triangle?  Yes / No'];
    if (p.kind === 'distance') return ['PQ = ______________'];
    if (p.kind === 'special') return [p.answers.map(function (a) { return a.label + ' = ________'; }).join('    ')];
    return [p.unknown + ' = ______________'];
  }
  function rules(kinds) {
    var out = 'Use a² + b² = c². The legs are a and b; c is the hypotenuse, across from the right angle.';
    if (kinds.some(function (k) { return k !== 'converse'; })) out += ' The pictures are drawn to scale.';
    return out;
  }
  function isTall(kinds) { return kinds.some(function (k) { return !isOld(k); }); }

  /* Two problems are the same when they are the same triangle, whichever
     leg is drawn along the bottom and whichever side is asked for. */
  function triangleKey(p) {
    var legs = [p.shape.a, p.shape.b].map(function (x) { return Math.round(x * 1000); }).sort(function (x, y) { return x - y; });
    return legs.join('-') + '-' + Math.round(p.shape.c * 1000);
  }
  function sameProblem(p, q) {
    if (isOld(p.kind) && isOld(q.kind)) return triangleKey(p) === triangleKey(q);
    return p.kind === q.kind && p.key === q.key;
  }

  function normalizeOpts(o) {
    o = o || {};
    var count = Math.round(Number(o.count));
    if (!isFinite(count)) count = COUNT.dflt;
    count = Math.max(COUNT.min, Math.min(COUNT.max, count));
    var kinds = Array.isArray(o.kinds) ? KINDS.filter(function (k) { return o.kinds.indexOf(k) !== -1; }) : DEFAULT_KINDS.slice();
    if (!kinds.length) kinds = DEFAULT_KINDS.slice();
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
    // converse: half the slots are yes, half no (an odd one out by the seed), in a seeded order
    var yesNo = [];
    if (o.kinds.indexOf('converse') !== -1) {
      var slots = 0;
      for (var s0 = 0; s0 < o.count; s0++) if (o.kinds[s0 % o.kinds.length] === 'converse') slots++;
      for (var y = 0; y < slots; y++) yesNo.push(y % 2 === 0);
      if (slots % 2 === 1 && rng() < 0.5) yesNo[slots - 1] = false;
      for (var z = yesNo.length - 1; z > 0; z--) { var zr = randInt(rng, 0, z), zt = yesNo[z]; yesNo[z] = yesNo[zr]; yesNo[zr] = zt; }
    }
    for (var i = 0; i < o.count; i++) {
      var kind = o.kinds[i % o.kinds.length], p, tries = 0;
      var hint = kind === 'converse' ? { yes: yesNo.shift() } : undefined;
      do { p = makeProblem(kind, rng, hint); tries++; }
      while (tries < 200 && list.some(function (q) { return sameProblem(p, q); }));
      list.push(p);
    }
    for (var j = list.length - 1; j > 0; j--) {
      var r = randInt(rng, 0, j), tmp = list[j]; list[j] = list[r]; list[r] = tmp;
    }
    return { seed: o.seed, count: o.count, kinds: o.kinds, problems: list };
  }

  /* Worksheet pages: twelve to a page, a longer sheet split evenly. */
  function pages(n, per) {
    per = per || PER_PAGE;
    var count = Math.ceil(n / per), out = [], start = 0;
    for (var i = 0; i < count; i++) {
      var size = Math.ceil((n - start) / (count - i));
      out.push([start, start + size]); start += size;
    }
    return out;
  }

  /* The prompt under a problem's drawing. */
  function ask(p) {
    if (p.kind === 'converse') return 'A triangle has sides ' + p.sides.map(function (x) { return x + ' ' + p.unit; }).join(', ') + '. Is it a right triangle? Show your check.';
    if (p.kind === 'distance') return 'Find the distance between P (' + minus(p.P[0]) + ', ' + minus(p.P[1]) + ') and Q (' + minus(p.Q[0]) + ', ' + minus(p.Q[1]) + '). Give the exact answer, then round to the nearest tenth.';
    if (p.kind === 'special') return p.ask;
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
    KINDS: KINDS, OLD_KINDS: OLD_KINDS, DEFAULT_KINDS: DEFAULT_KINDS, KIND_LABEL: KIND_LABEL, PER_PAGE_TALL: PER_PAGE_TALL,
    SPECIAL: SPECIAL, specialRoles: specialRoles, quad: quad, quadExact: quadExact, quadText: quadText, quadValue: quadValue,
    isRight3: isRight3, isTriangle3: isTriangle3, distanceLayout: distanceLayout, specialLayout: specialLayout,
    answerLines: answerLines, rules: rules, isTall: isTall, minus: minus, UNITS: UNITS, COUNT: COUNT, PER_PAGE: PER_PAGE, LEG: LEG,
    round1: round1, fmt1: fmt1, num: num, simplifyRadical: simplifyRadical,
    hypotenuse: hypotenuse, leg: leg, angles: angles, angleSum: angleSum, triples: triples,
    makeRng: makeRng, makeProblem: makeProblem, makeSheet: makeSheet, normalizeOpts: normalizeOpts,
    pages: pages, ask: ask, clampLeg: clampLeg, readout: readout, normalizeSettings: normalizeSettings
  };
})(typeof window !== 'undefined' ? window : globalThis);
