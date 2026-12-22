/* fg-core.js — the mathematics of 156 Function Families Grapher (wishlist WM01, AI-455).
   `window.FuncGrapher` (globalThis in Node). Pure: no DOM, no storage, no clock. Held by
   Tools/function-grapher/test/fg-core.test.mjs (npm run test:fg-core).

   A FUNCTION is { family, a, h, k }: y = a · f(x − h) + k, where f is the family's parent (x, x², |x|, √x, x³, 2^x).
   normalize() puts a on quarters from −5 to 5 and never 0 (a = 0 is a flat line, no longer the family), and h and k on
   halves from −10 to 10.

   EXACT NUMBERS. Every a, h and k is a whole number of quarters or halves, so for an x on halves each value of the
   linear, quadratic, absolute-value and cubic families is a whole number of 32nds, and a double holds that with no
   rounding at all: those are printed in full ("0.0625"). Anything else (a square root that does not come out, a power
   of 2 with a half in it, more than five decimal places or nine characters) is printed with "≈". valueText() is the one place that
   decides. A quadratic's roots can be thirds, so they are worked out as fractions of whole numbers and printed as a
   decimal when it ends and as a fraction ("7/6") when it does not.

       normalize(o)            a clean { family, a, h, k }
       evaluate(p, x)          the value, or null where the function is undefined (√ left of h)
       sample(p, x0, x1, n, limit)   the curve as pieces, each a list of { x, y }; a piece ends exactly where the curve
                               leaves ±limit (50 unless told), starts exactly at √'s endpoint and has the corner of
                               |x| as a point of its own
       equationParts(p)        [{ t, sup? }], for a page that can raise an exponent
       equationText(p)         the same as one string: "y = −2(x − 3)² + 1", "y = 2^(x − 1) + 3"
       standard(p), factored(p)      the other two forms of a quadratic; slopeIntercept(p) of a line
       features(p)             vertex, axis, roots, endpoint, inflection point, asymptote, y-intercept, domain, range
       table(p, start)         7 rows, x going up by 1

   THE CHALLENGE AND THE SHEET (these two need _shared/rng.js loaded first; the rest does not).
       challenge(seed)         a hidden target { family, a, h, k }: the same seed gives the same one, never a parent
       matches(p, target)      true when the two are the SAME GRAPH. Not the same as equal a, h and k: y = 2(x − 1) + 3
                               is y = 2x + 1, and 2·2^x is 2^(x + 1), and a class that draws the target has matched it
       near(p, target, half)   true for a near miss: the same family, not a match, and each drawn curve within `half`
                               units of the other all along it (the page's band is 2 · half wide). It says nothing of
                               which number is off
       sheet(seed, count)      4 or 6 graphs, each from a different family
   A target is chosen to be read off the grid: h and k are whole numbers from −6 to 6, a is one of a few simple values,
   a line has h = 0 (its h cannot be seen), and an exponential with h ≠ 0 has a = 1 or −1. */
(function (root) {
  'use strict';

  var MINUS = '−';
  var A_MAX = 5, A_STEP = 0.25, HK_MAX = 10, HK_STEP = 0.5;
  var ROWS = 7, START_MIN = -13, START_MAX = 7;

  var FAMILIES = [
    { id: 'linear', label: 'Linear', f: function (u) { return u; } },
    { id: 'quadratic', label: 'Quadratic', f: function (u) { return u * u; } },
    { id: 'abs', label: 'Absolute value', f: Math.abs },
    { id: 'sqrt', label: 'Square root', f: function (u) { return u < 0 ? null : Math.sqrt(u); } },
    { id: 'cubic', label: 'Cubic', f: function (u) { return u * u * u; } },
    { id: 'exp', label: 'Exponential (base 2)', f: function (u) { return Math.pow(2, u); } }
  ];
  function family(id) {
    for (var i = 0; i < FAMILIES.length; i++) if (FAMILIES[i].id === id) return FAMILIES[i];
    return null;
  }

  /* ── numbers as text ── */
  function plain(v) {
    /* a finished decimal: never an exponent, never "-0", a real minus sign */
    var s = Math.abs(v) < 1e-6 && v !== 0 ? Math.abs(v).toFixed(12).replace(/0+$/, '') : String(Math.abs(v));
    return (v < 0 ? MINUS : '') + s;
  }
  function isExact(v) { return Number(v.toFixed(5)) === v && String(Math.abs(v)).length <= 9; }
  /* two places; a value those would call 0.00 when it is not keeps its first figure; past a thousand, whole numbers */
  function approx(v) {
    var m = Math.abs(v), s;
    if (m >= 1000) s = m.toFixed(0);
    else if (m < 0.005) s = plain(Number(m.toPrecision(1)));
    else s = m.toFixed(2);
    return '≈ ' + (v < 0 ? MINUS : '') + s;
  }
  function valueText(v) {
    if (v === null || v === undefined || !isFinite(v)) return 'undefined';
    return isExact(v) ? plain(v) : approx(v);
  }
  function pointText(x, y) { return '(' + valueText(x) + ', ' + valueText(y) + ')'; }

  /* ── the function ── */
  function onStep(v, step, max, dflt) {
    if (typeof v !== 'number' || !isFinite(v)) return dflt;
    var r = Math.round(Math.max(-max, Math.min(max, v)) / step) * step;
    return r === 0 ? 0 : r;
  }
  function normalize(o) {
    o = o || {};
    var a = onStep(o.a, A_STEP, A_MAX, 1);
    if (a === 0) a = o.a < 0 ? -A_STEP : A_STEP;
    return { family: family(o.family) ? o.family : 'quadratic', a: a, h: onStep(o.h, HK_STEP, HK_MAX, 0), k: onStep(o.k, HK_STEP, HK_MAX, 0) };
  }
  function parentOf(id) { return normalize({ family: id, a: 1, h: 0, k: 0 }); }
  function evaluate(p, x) {
    var v = family(p.family).f(x - p.h);
    if (v === null) return null;
    var y = p.a * v + p.k;
    return y === 0 ? 0 : y;
  }

  /* ── the curve ── */
  function sample(p, x0, x1, n, limit) {
    n = n || 400; limit = limit || 50;
    var xs = [], i;
    if (p.family === 'sqrt') {
      /* even steps of √(x − h): the curve rises straight up from its endpoint, and even steps of x would cut that corner */
      if (x1 < p.h) return [];
      var u0 = Math.sqrt(Math.max(0, x0 - p.h)), u1 = Math.sqrt(x1 - p.h);
      for (i = 0; i <= n; i++) { var u = u0 + (u1 - u0) * i / n; xs.push(i === 0 ? Math.max(x0, p.h) : i === n ? x1 : p.h + u * u); }
    } else {
      for (i = 0; i <= n; i++) xs.push(x0 + (x1 - x0) * i / n);
      if (p.h > x0 && p.h < x1 && xs.indexOf(p.h) < 0) { xs.push(p.h); xs.sort(function (m, q) { return m - q; }); }
    }
    var inside = function (y) { return Math.abs(y) <= limit; };
    function crossing(xIn, xOut) {
      for (var j = 0; j < 60; j++) { var m = (xIn + xOut) / 2; if (inside(evaluate(p, m))) xIn = m; else xOut = m; }
      return { x: xIn, y: evaluate(p, xOut) > 0 ? limit : -limit };
    }
    var pieces = [], cur = null, prev = null;
    xs.forEach(function (x) {
      var y = evaluate(p, x), now = inside(y);
      if (now) {
        if (!cur) {
          cur = []; pieces.push(cur);
          if (prev !== null) { var c0 = crossing(x, prev); if (c0.x < x) cur.push(c0); else y = c0.y; }
        }
        cur.push({ x: x, y: y });
      } else if (cur) {
        /* a point already on the edge is its own crossing */
        var c1 = crossing(prev, x); if (c1.x > prev) cur.push(c1); else cur[cur.length - 1].y = c1.y;
        cur = null;
      }
      prev = x;
    });
    return pieces.filter(function (q) { return q[0].x < q[q.length - 1].x; });
  }

  /* ── equations ── */
  function coef(a) { return a === 1 ? '' : a === -1 ? MINUS : plain(a); }
  function tail(v) { return v === 0 ? '' : v > 0 ? ' + ' + plain(v) : ' ' + MINUS + ' ' + plain(-v); }
  function shifted(h) { return 'x' + tail(-h); }
  function equationParts(p) {
    var a = p.a, c = coef(a), u = shifted(p.h), moved = p.h !== 0, k = tail(p.k);
    switch (p.family) {
      case 'linear': return [{ t: 'y = ' + (!moved ? c + 'x' : a === 1 && p.k === 0 ? u : c + '(' + u + ')') + k }];
      case 'quadratic': return [{ t: 'y = ' + c + (moved ? '(' + u + ')' : 'x') + '²' + k }];
      case 'cubic': return [{ t: 'y = ' + c + (moved ? '(' + u + ')' : 'x') + '³' + k }];
      case 'abs': return [{ t: 'y = ' + c + '|' + u + '|' + k }];
      case 'sqrt': return [{ t: 'y = ' + c + '√' + (moved ? '(' + u + ')' : 'x') + k }];
      default: {
        /* −2^x is −(2^x), so a = −1 needs no more than the sign; any other a needs the dot (3·2^x, never 32^x) */
        var out = [{ t: 'y = ' + c + (Math.abs(a) === 1 ? '' : '·') + '2' }, { t: u, sup: true }];
        if (k) out.push({ t: k });
        return out;
      }
    }
  }
  function partsText(parts) {
    return parts.map(function (q) { return !q.sup ? q.t : q.t.length > 1 ? '^(' + q.t + ')' : '^' + q.t; }).join('');
  }
  function equationText(p) { return partsText(equationParts(p)); }

  /* y = a·x² + b·x + c, with every number exact: b is a whole number of quarters, c of sixteenths */
  function standard(p) {
    if (p.family !== 'quadratic') return null;
    var b = -2 * p.a * p.h, c = p.a * p.h * p.h + p.k;
    b = b === 0 ? 0 : b; c = c === 0 ? 0 : c;
    var mid = b === 0 ? '' : ' ' + (b < 0 ? MINUS : '+') + ' ' + coef(Math.abs(b)) + 'x';
    return { a: p.a, b: b, c: c, text: 'y = ' + coef(p.a) + 'x²' + mid + tail(c) };
  }
  function slopeIntercept(p) {
    if (p.family !== 'linear') return null;
    var b = p.k - p.a * p.h; b = b === 0 ? 0 : b;
    return { m: p.a, b: b, text: 'y = ' + coef(p.a) + 'x' + tail(b) };
  }

  /* ── a quadratic's roots: h ± √(−k/a), as fractions of whole numbers ── */
  function gcd(m, n) { m = Math.abs(m); n = Math.abs(n); while (n) { var t = m % n; m = n; n = t; } return m || 1; }
  function frac(n, d) { var g = gcd(n, d); return { n: n / g, d: d / g }; }
  function whole(n) { var r = Math.round(Math.sqrt(n)); return r * r === n ? r : -1; }
  function fracText(q) {
    var v = q.n / q.d;
    return isExact(v) ? plain(v) : (q.n < 0 ? MINUS : '') + Math.abs(q.n) + '/' + q.d;
  }
  function roots(p) {
    var Q = Math.round(p.a * 4), H = Math.round(p.h * 2), K = Math.round(p.k * 4);   /* k in quarters too, so x² − 5x + 6 (k = −0.25) comes out */
    if (K === 0) return { kind: 'double', exact: true, values: [p.h], fracs: [frac(H, 2)], texts: [plain(p.h)] };
    var r = Q < 0 ? frac(K, -Q) : frac(-K, Q);     /* −k/a = −(K/4)/(Q/4) */
    if (r.n < 0) return { kind: 'none', exact: true, values: [], fracs: [], texts: [] };
    var sn = whole(r.n), sd = whole(r.d);
    if (sn > 0 && sd > 0) {
      var fr = [frac(H * sd - 2 * sn, 2 * sd), frac(H * sd + 2 * sn, 2 * sd)];
      return { kind: 'two', exact: true, fracs: fr, values: fr.map(function (q) { return q.n / q.d; }), texts: fr.map(fracText) };
    }
    var s = Math.sqrt(r.n / r.d), vs = [p.h - s, p.h + s];
    return { kind: 'two', exact: false, fracs: null, values: vs, texts: vs.map(approx) };
  }
  /* the factored form keeps the leading a; null when there are no real roots or they are not rational */
  function factored(p) {
    if (p.family !== 'quadratic') return null;
    var r = roots(p);
    if (r.kind === 'none' || !r.exact) return null;
    var fac = r.fracs.map(function (q) { return q.n === 0 ? 'x' : '(x ' + (q.n > 0 ? MINUS : '+') + ' ' + fracText({ n: Math.abs(q.n), d: q.d }) + ')'; });
    /* a bare x reads better in front: 2x(x − 4), and −x(x + 4) */
    if (fac.length === 2 && fac[1] === 'x') fac.reverse();
    return 'y = ' + coef(p.a) + (r.kind === 'double' ? fac[0] + '²' : fac.join(''));
  }

  /* ── what to point at ── */
  function features(p) {
    var y0 = evaluate(p, 0), F = { yInt: y0 === null ? null : { x: 0, y: y0, text: pointText(0, y0) }, domain: 'all real numbers', range: 'all real numbers' };
    var at = { x: p.h, y: p.k, text: pointText(p.h, p.k) }, k = plain(p.k);
    if (p.family === 'quadratic' || p.family === 'abs') { F.vertex = at; F.axis = { x: p.h, text: 'x = ' + plain(p.h) }; }
    if (p.family === 'quadratic') F.roots = roots(p);
    if (p.family === 'sqrt') { F.endpoint = at; F.domain = 'x ≥ ' + plain(p.h); }
    if (p.family === 'cubic') F.inflection = at;
    if (p.family === 'linear') F.slope = { value: p.a, text: plain(p.a) };
    if (p.family === 'exp') { F.asymptote = { y: p.k, text: 'y = ' + k }; F.range = 'y ' + (p.a > 0 ? '> ' : '< ') + k; }
    else if (p.family !== 'linear' && p.family !== 'cubic') F.range = 'y ' + (p.a > 0 ? '≥ ' : '≤ ') + k;
    return F;
  }

  /* ── the table: 7 rows, x going up by 1 from `start` (h − 3 centres it on h) ── */
  function tableStart(v) { return onStepBetween(v, START_MIN, START_MAX); }
  function onStepBetween(v, lo, hi) { var r = Math.round(Math.max(lo, Math.min(hi, v)) / HK_STEP) * HK_STEP; return r === 0 ? 0 : r; }
  function table(p, start) {
    var s = tableStart(typeof start === 'number' && isFinite(start) ? start : p.h - 3), rows = [];
    for (var i = 0; i < ROWS; i++) { var x = s + i, y = evaluate(p, x); rows.push({ x: x, y: y, xText: plain(x), yText: valueText(y) }); }
    return rows;
  }

  /* ── the challenge and the sheet ── */
  var SEED_MAX = 9999, REACH = 6;
  var TARGET_A = { linear: [0.5, 1, 2, 3], quadratic: [0.5, 1, 2], abs: [0.5, 1, 2, 3], sqrt: [1, 2, 3], cubic: [0.5, 1, 2] };
  function matches(p, q) {
    if (!p || !q || p.family !== q.family) return false;
    if (p.family === 'linear') return p.a === q.a && p.k - p.a * p.h === q.k - q.a * q.h;
    /* a·2^(x − h) = (a·2^(−h))·2^x; a power of 2 with a half in it is irrational, so a tie to 1e-12 is an equality */
    if (p.family === 'exp') return p.k === q.k && p.a * q.a > 0 && Math.abs(p.a * Math.pow(2, q.h - p.h) / q.a - 1) < 1e-12;
    return p.a === q.a && p.h === q.h && p.k === q.k;
  }
  /* the distance from a point to a drawn curve, as pieces of short straight steps */
  function distance(pt, pieces) {
    var best = Infinity;
    pieces.forEach(function (q) {
      for (var i = 1; i < q.length; i++) {
        var u = q[i - 1], dx = q[i].x - u.x, dy = q[i].y - u.y;
        var s = Math.max(0, Math.min(1, ((pt.x - u.x) * dx + (pt.y - u.y) * dy) / (dx * dx + dy * dy)));
        best = Math.min(best, Math.hypot(pt.x - u.x - s * dx, pt.y - u.y - s * dy));
      }
    });
    return best;
  }
  function near(p, q, half) {
    if (!p || !q || p.family !== q.family || matches(p, q)) return false;
    var a = sample(p, -10, 10, 300, 10), b = sample(q, -10, 10, 300, 10);
    function along(from, to) { return from.length > 0 && from.every(function (piece) { return piece.every(function (pt) { return distance(pt, to) <= half; }); }); }
    return along(a, b) && along(b, a);
  }
  function target(rng, id) {
    var R = root.Rng, parent = parentOf(id), p;
    do {
      var sign = rng() < 0.5 ? -1 : 1, h = R.int(rng, -REACH, REACH), k = R.int(rng, -REACH, REACH), a;
      if (id === 'exp') { a = R.pick(rng, [1, 1, 3]); if (a === 3) h = 0; }
      else a = R.pick(rng, TARGET_A[id]);
      if (id === 'linear') h = 0;
      p = normalize({ family: id, a: sign * a, h: h, k: k });
    } while (matches(p, parent));
    return p;
  }
  function seedOf(v) { return typeof v === 'number' && isFinite(v) ? Math.max(1, Math.min(SEED_MAX, Math.round(v))) : 1; }
  function challenge(seed) {
    var rng = root.Rng.make(seedOf(seed));
    return target(rng, root.Rng.pick(rng, FAMILIES).id);
  }
  function sheet(seed, count) {
    /* its own run of seeds, so graph 1 of sheet 12 does not give away target 12 */
    var rng = root.Rng.make(100000 + seedOf(seed)), ids = FAMILIES.map(function (f) { return f.id; });
    for (var i = ids.length - 1; i > 0; i--) { var j = root.Rng.int(rng, 0, i), t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    return ids.slice(0, count === 4 ? 4 : 6).map(function (id) { return target(rng, id); });
  }

  root.FuncGrapher = {
    MINUS: MINUS, FAMILIES: FAMILIES, A_MAX: A_MAX, A_STEP: A_STEP, HK_MAX: HK_MAX, HK_STEP: HK_STEP, ROWS: ROWS, START_MIN: START_MIN, START_MAX: START_MAX,
    family: family, normalize: normalize, parentOf: parentOf, evaluate: evaluate, sample: sample,
    valueText: valueText, pointText: pointText, plain: plain,
    equationParts: equationParts, partsText: partsText, equationText: equationText, standard: standard, factored: factored, slopeIntercept: slopeIntercept,
    roots: roots, features: features, table: table, tableStart: tableStart,
    SEED_MAX: SEED_MAX, seedOf: seedOf, matches: matches, near: near, challenge: challenge, sheet: sheet
  };
})(typeof window !== 'undefined' ? window : globalThis);
