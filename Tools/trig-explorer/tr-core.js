/* tr-core.js — the mathematics of 152 Right-Triangle Trig & Unit Circle (wishlist WM03, AI-444).
   `window.TrigLab` (globalThis in Node). Pure: no DOM, no storage, no clock. Held by
   Tools/trig-explorer/test/tr-core.test.mjs (npm run test:tr-core).

   THE TRIANGLE (mode 1). The right angle is at C. The legs are a = BC and b = AC, the hypotenuse c = AB. Which leg is
   "opposite" and which "adjacent" depends on the REFERENCE angle: at A the opposite side is a (BC) and the adjacent
   side b (AC); at B they swap. The hypotenuse is always the longest side, across from the right angle.
       sin = opposite / hypotenuse     cos = adjacent / hypotenuse     tan = opposite / adjacent
   The page draws a SHAPE (two whole-number legs) times a whole-number SCALE, so the sides are whole numbers (the
   hypotenuse a whole number or a square root) and a ratio read off the sides is the same at every scale.
   ratios(opp, adj) gives the hypotenuse, sin, cos and tan as numbers rounded to 4 places, and each ratio as the text
   of the SIDES it is made of ("3/5", "1/√2"); a square root is printed as a root, never as a long decimal pretending
   to be exact.

   THE UNIT CIRCLE (mode 2). SPECIAL has the 16 angles 0, 30, 45, 60, 90 ... 330 degrees with the radian text and the
   exact cos, sin and tan as TEXT ("√3/2", "−1/2", "undefined" for tan at 90 and 270). Those strings are typed in,
   not computed: the test reads each one back as a number and holds it against Math.cos and Math.sin to 1e-12.

   THE WORKSHEET (mode 3). makeSheet({ seed, count, kind }) gives `count` problems from a seed (the same seed gives the
   same sheet): "side" = find a side from an angle and one side (sin, cos or tan, sides 3 to 30, angle 15 to 75
   degrees, answer to one decimal); "angle" = find an angle from two sides (an inverse function, to the nearest
   degree); "mix" = both, alternating. A problem whose answer lies within 0.05 of a rounding tie is thrown away, so the
   printed answer is the same on any calculator. Every problem carries the numbers it prints, its answer and the working
   the key prints, and the test re-derives each answer from the printed numbers alone. */
(function (root) {
  'use strict';

  var MINUS = '−';
  var FN = ['sin', 'cos', 'tan'];
  var ROLES = ['opposite', 'adjacent', 'hypotenuse'];
  /* which two sides each function relates: [numerator, denominator] */
  var PAIR = { sin: ['opp', 'hyp'], cos: ['adj', 'hyp'], tan: ['opp', 'adj'] };
  var ROLE_WORD = { opp: 'opposite', adj: 'adjacent', hyp: 'hypotenuse' };
  var SIDE_MIN = 3, SIDE_MAX = 30, ANG_MIN = 15, ANG_MAX = 75;
  var LEG_MIN = 1, LEG_MAX = 8, SCALE_MIN = 1, SCALE_MAX = 5;

  function round4(x) { var r = Math.round(x * 1e4) / 1e4; return r === 0 ? 0 : r; }
  function round1(x) { var r = Math.round(x * 10) / 10; return r === 0 ? 0 : r; }
  function fix4(x) { return round4(x).toFixed(4); }
  function toDeg(r) { return r * 180 / Math.PI; }
  function toRad(d) { return d * Math.PI / 180; }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function isInt(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }

  /* √n for a whole number n: { k, m } with √n = k√m and m free of square factors (m = 1: a whole number k) */
  function radical(n) {
    var k = 1, m = n;
    for (var f = 2; f * f <= m; f++) {
      while (m % (f * f) === 0) { m /= f * f; k *= f; }
    }
    return { k: k, m: m };
  }
  function radicalText(n) {
    var r = radical(n);
    if (r.m === 1) return String(r.k);
    return (r.k === 1 ? '' : String(r.k)) + '√' + r.m;
  }
  /* the hypotenuse of legs a and b as text: "5", "√2", "2√2" */
  function hypText(a, b) { return radicalText(a * a + b * b); }
  function hypWhole(a, b) { return radical(a * a + b * b).m === 1; }
  function paren(t) { return /^\d+√/.test(t) ? '(' + t + ')' : t; }

  /* ratios(opp, adj): the hypotenuse, sin, cos, tan of the angle whose opposite side is opp and adjacent side adj */
  function ratios(opp, adj) {
    var h2 = opp * opp + adj * adj, hyp = Math.sqrt(h2), ht = radicalText(h2);
    return {
      opp: opp, adj: adj,
      hyp: round4(hyp), hypText: ht,
      sin: round4(opp / hyp), cos: round4(adj / hyp), tan: round4(opp / adj),
      sinText: opp + '/' + paren(ht), cosText: adj + '/' + paren(ht), tanText: opp + '/' + adj,
      /* the same three ratios with the common factor taken out, so a scaled triangle shows the shape it came from */
      sinReduced: reduce(opp, h2, ht), cosReduced: reduce(adj, h2, ht), tanReduced: (function () { var g = gcd(opp, adj); return (opp / g) + '/' + (adj / g); })()
    };
  }
  /* n / √h2 with the factor n and the root's coefficient share divided out: 6/10 -> 3/5, 2/(2√2) -> 1/√2 */
  function reduce(n, h2, ht) {
    var r = radical(h2), g = gcd(n, r.k), nn = n / g, kk = r.k / g;
    var den = r.m === 1 ? String(kk) : (kk === 1 ? '' : String(kk)) + '√' + r.m;
    return nn + '/' + paren(den);
  }
  /* the angle (degrees, unrounded) whose opposite side is opp and adjacent side adj */
  function angleDeg(opp, adj) { return toDeg(Math.atan2(opp, adj)); }

  /* triangleView({ a, b, scale, ref }): one triangle as the page shows it. a = BC and b = AC are the shape's legs
     (1 to 8), scale 1 to 5, ref 'A' or 'B'. */
  function clampInt(v, lo, hi, d) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
  function normalizeShape(s) {
    s = s || {};
    return {
      a: clampInt(s.a, LEG_MIN, LEG_MAX, 6), b: clampInt(s.b, LEG_MIN, LEG_MAX, 8),
      scale: clampInt(s.scale, SCALE_MIN, SCALE_MAX, 1), ref: s.ref === 'B' ? 'B' : 'A'
    };
  }
  function triangleView(shape) {
    var s = normalizeShape(shape), a = s.a * s.scale, b = s.b * s.scale;
    var atA = s.ref === 'A';
    var opp = atA ? a : b, adj = atA ? b : a;
    var r = ratios(opp, adj);
    var angA = angleDeg(a, b), angB = angleDeg(b, a);
    var ref = atA ? angA : angB;
    return {
      shape: s, a: a, b: b, opp: opp, adj: adj, hypText: r.hypText, hyp: r.hyp, hypIsWhole: hypWhole(a, b),
      /* the three sides by what they are called from the reference angle, and the letters of the sides */
      roles: atA ? { opp: 'BC', adj: 'AC', hyp: 'AB' } : { opp: 'AC', adj: 'BC', hyp: 'AB' },
      r: r, angA: angA, angB: angB, refDeg: ref, refText: round1(ref).toFixed(1) + '°', otherText: round1(90 - ref).toFixed(1) + '°'
    };
  }

  /* ── the 16 special angles ── */
  var SPECIAL = [
    { deg: 0,   rad: '0',     cos: '1',      sin: '0',      tan: '0' },
    { deg: 30,  rad: 'π/6',   cos: '√3/2',   sin: '1/2',    tan: '√3/3' },
    { deg: 45,  rad: 'π/4',   cos: '√2/2',   sin: '√2/2',   tan: '1' },
    { deg: 60,  rad: 'π/3',   cos: '1/2',    sin: '√3/2',   tan: '√3' },
    { deg: 90,  rad: 'π/2',   cos: '0',      sin: '1',      tan: 'undefined' },
    { deg: 120, rad: '2π/3',  cos: MINUS + '1/2',    sin: '√3/2',            tan: MINUS + '√3' },
    { deg: 135, rad: '3π/4',  cos: MINUS + '√2/2',   sin: '√2/2',            tan: MINUS + '1' },
    { deg: 150, rad: '5π/6',  cos: MINUS + '√3/2',   sin: '1/2',             tan: MINUS + '√3/3' },
    { deg: 180, rad: 'π',     cos: MINUS + '1',      sin: '0',               tan: '0' },
    { deg: 210, rad: '7π/6',  cos: MINUS + '√3/2',   sin: MINUS + '1/2',     tan: '√3/3' },
    { deg: 225, rad: '5π/4',  cos: MINUS + '√2/2',   sin: MINUS + '√2/2',    tan: '1' },
    { deg: 240, rad: '4π/3',  cos: MINUS + '1/2',    sin: MINUS + '√3/2',    tan: '√3' },
    { deg: 270, rad: '3π/2',  cos: '0',              sin: MINUS + '1',       tan: 'undefined' },
    { deg: 300, rad: '5π/3',  cos: '1/2',            sin: MINUS + '√3/2',    tan: MINUS + '√3' },
    { deg: 315, rad: '7π/4',  cos: '√2/2',           sin: MINUS + '√2/2',    tan: MINUS + '1' },
    { deg: 330, rad: '11π/6', cos: '√3/2',           sin: MINUS + '1/2',     tan: MINUS + '√3/3' }
  ];
  function normDeg(d) { d = d % 360; return d < 0 ? d + 360 : d; }
  /* exactAt(deg): the SPECIAL entry for an angle that is a multiple of 30 or 45 degrees (any whole number of turns), else null */
  function exactAt(deg) {
    if (typeof deg !== 'number' || !isFinite(deg)) return null;
    var d = normDeg(deg);
    for (var i = 0; i < SPECIAL.length; i++) if (SPECIAL[i].deg === d) return SPECIAL[i];
    return null;
  }
  /* an exact string ("−√3/2", "1/2", "0", "√3") read back as a number: for the test, and for the drawing's coordinates
     (NaN for "undefined") */
  function exactValue(t) {
    var m = /^([−-]?)(?:(\d+)|√(\d+))(?:\/(\d+))?$/.exec(String(t));
    if (!m) return NaN;
    var num = m[2] !== undefined ? Number(m[2]) : Math.sqrt(Number(m[3]));
    var den = m[4] !== undefined ? Number(m[4]) : 1;
    return (m[1] ? -1 : 1) * num / den;
  }
  /* the special angle nearest to deg (ties to whichever comes first in the list), for snapping a dragged point */
  function nearestSpecial(deg) {
    var d = normDeg(deg), best = SPECIAL[0], bd = 1e9;
    for (var i = 0; i < SPECIAL.length; i++) {
      var gap = Math.min(Math.abs(d - SPECIAL[i].deg), 360 - Math.abs(d - SPECIAL[i].deg));
      if (gap < bd - 1e-9) { bd = gap; best = SPECIAL[i]; }
    }
    return best;
  }
  /* where the point is at an angle: the circle's own cos and sin as numbers (for drawing only), and the text of an
     angle that is not special, to 4 places */
  function pointAt(deg) {
    var c = Math.cos(toRad(deg)), s = Math.sin(toRad(deg));
    return { x: Math.abs(c) < 1e-12 ? 0 : c, y: Math.abs(s) < 1e-12 ? 0 : s };
  }
  function signed4(x) { var r = round4(x); return (r < 0 ? MINUS : '') + Math.abs(r).toFixed(4); }
  function tanValueText(deg) {
    var d = normDeg(deg);
    if (Math.abs(Math.cos(toRad(d))) < 1e-9) return 'undefined';
    return signed4(Math.tan(toRad(d)));
  }
  /* radians to 3 places for any angle (a free drag) */
  function radText(deg) { return (Math.round(toRad(deg) * 1000) / 1000).toFixed(3); }

  /* ── the worksheet ── */
  function rngOf(seed) {
    var R = root.Rng;
    if (!R) throw new Error('TrigLab.makeSheet needs _shared/rng.js loaded first');
    return R.mulberry32(seed);
  }
  function ri(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function fnValue(fn, deg) { var r = toRad(deg); return fn === 'sin' ? Math.sin(r) : fn === 'cos' ? Math.cos(r) : Math.tan(r); }
  function nearTie(x, scale, slack) { var f = x * scale - Math.floor(x * scale); return Math.abs(f - 0.5) < slack; }

  /* one find-a-side problem from the draws: the function, the angle, which side is known, and its length */
  function sideProblem(rng) {
    for (var tries = 0; tries < 400; tries++) {
      var fn = FN[ri(rng, 0, 2)], angle = ri(rng, ANG_MIN, ANG_MAX), pair = PAIR[fn];
      var knownIsDen = rng() < 0.5, value = ri(rng, SIDE_MIN, SIDE_MAX);
      var known = knownIsDen ? pair[1] : pair[0], unknown = knownIsDen ? pair[0] : pair[1];
      var f = fnValue(fn, angle);
      /* a known denominator gives x = value x f; a known numerator gives x = value / f */
      var exact = knownIsDen ? value * f : value / f;
      if (nearTie(exact, 10, 0.05)) continue;
      if (exact < 2 || exact > 120) continue;
      return {
        kind: 'side', fn: fn, angle: angle, known: { role: known, value: value }, unknown: { role: unknown },
        answer: round1(exact), unrounded: exact
      };
    }
    throw new Error('no side problem');
  }
  /* one find-an-angle problem: the function and two sides (a leg and the hypotenuse, or both legs) */
  function angleProblem(rng) {
    for (var tries = 0; tries < 800; tries++) {
      var fn = FN[ri(rng, 0, 2)], pair = PAIR[fn];
      var n = ri(rng, SIDE_MIN, SIDE_MAX), d = ri(rng, SIDE_MIN, SIDE_MAX);
      var ratio = n / d, deg;
      if (fn === 'tan') deg = toDeg(Math.atan(ratio));
      else {
        if (ratio >= 1) continue;
        deg = toDeg(fn === 'sin' ? Math.asin(ratio) : Math.acos(ratio));
      }
      if (deg < ANG_MIN || deg > ANG_MAX) continue;
      if (nearTie(deg, 1, 0.05)) continue;
      /* a ratio that is a whole number of times the other (6 and 3) is a fine problem; two equal sides are not */
      if (n === d) continue;
      return {
        kind: 'angle', fn: fn, sides: [{ role: pair[0], value: n }, { role: pair[1], value: d }],
        answer: Math.round(deg), unrounded: deg
      };
    }
    throw new Error('no angle problem');
  }
  function sideWorking(p) {
    var f = p.fn, deg = p.angle, pair = PAIR[f];
    var rel = f + ' ' + deg + '° = ' + pair[0] + '/' + pair[1];
    var knownIsDen = p.known.role === pair[1];
    var eq = knownIsDen ? f + ' ' + deg + '° = x/' + p.known.value : f + ' ' + deg + '° = ' + p.known.value + '/x';
    var solve = knownIsDen ? 'x = ' + p.known.value + ' × ' + f + ' ' + deg + '°' : 'x = ' + p.known.value + ' ÷ ' + f + ' ' + deg + '°';
    return [rel, eq, solve + ' = ' + p.answer.toFixed(1)];
  }
  function angleWorking(p) {
    var f = p.fn, pair = PAIR[f], n = p.sides[0].value, d = p.sides[1].value;
    var inv = f + '⁻¹';
    return [f + ' θ = ' + pair[0] + '/' + pair[1] + ' = ' + n + '/' + d, 'θ = ' + inv + '(' + n + '/' + d + ') = ' + p.answer + '°'];
  }
  function sideSentence(p) {
    return 'Find x, the ' + ROLE_WORD[p.unknown.role] + ' side, to one decimal place.';
  }
  function angleSentence() { return 'Find θ to the nearest degree.'; }

  function makeSheet(opts) {
    opts = opts || {};
    var seed = isInt(opts.seed) ? opts.seed >>> 0 : 1;
    var count = clampInt(opts.count, 1, 12, 8);
    var kind = opts.kind === 'side' || opts.kind === 'angle' ? opts.kind : 'mix';
    var rng = rngOf(seed), problems = [], seen = {};
    for (var i = 0; i < count; i++) {
      var p, guard = 0;
      do {
        p = (kind === 'side' || (kind === 'mix' && i % 2 === 0)) ? sideProblem(rng) : angleProblem(rng);
        p.id = JSON.stringify([p.kind, p.fn, p.angle, p.known, p.sides, p.unknown]);
        guard++;
      } while (seen[p.id] && guard < 50);
      seen[p.id] = true;
      p.n = i + 1;
      p.flip = rng() < 0.5;
      p.atTop = rng() < 0.5;
      p.sentence = p.kind === 'side' ? sideSentence(p) : angleSentence(p);
      p.working = p.kind === 'side' ? sideWorking(p) : angleWorking(p);
      p.answerText = p.kind === 'side' ? 'x = ' + p.answer.toFixed(1) : 'θ = ' + p.answer + '°';
      delete p.id;
      problems.push(p);
    }
    return { seed: seed, count: count, kind: kind, problems: problems };
  }
  /* what a problem's answer comes to from the numbers it prints (the test's check, and the page's "Check" of itself) */
  function solve(p) {
    if (p.kind === 'side') {
      var pair = PAIR[p.fn], f = fnValue(p.fn, p.angle);
      return round1(p.known.role === pair[1] ? p.known.value * f : p.known.value / f);
    }
    var n = p.sides[0].value, d = p.sides[1].value, r = n / d;
    return Math.round(toDeg(p.fn === 'sin' ? Math.asin(r) : p.fn === 'cos' ? Math.acos(r) : Math.atan(r)));
  }

  root.TrigLab = {
    MINUS: MINUS, FN: FN, ROLES: ROLES, ROLE_WORD: ROLE_WORD, PAIR: PAIR,
    LEG_MIN: LEG_MIN, LEG_MAX: LEG_MAX, SCALE_MIN: SCALE_MIN, SCALE_MAX: SCALE_MAX, SIDE_MIN: SIDE_MIN, SIDE_MAX: SIDE_MAX,
    ANG_MIN: ANG_MIN, ANG_MAX: ANG_MAX,
    round4: round4, round1: round1, fix4: fix4, toDeg: toDeg, toRad: toRad, gcd: gcd,
    radical: radical, radicalText: radicalText, hypText: hypText, hypWhole: hypWhole,
    ratios: ratios, angleDeg: angleDeg, normalizeShape: normalizeShape, triangleView: triangleView,
    SPECIAL: SPECIAL, normDeg: normDeg, exactAt: exactAt, exactValue: exactValue, nearestSpecial: nearestSpecial,
    pointAt: pointAt, signed4: signed4, tanValueText: tanValueText, radText: radText,
    makeSheet: makeSheet, solve: solve
  };
})(typeof window !== 'undefined' ? window : globalThis);
