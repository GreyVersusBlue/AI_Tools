/* ar-core.js — the mathematics of 159 Angle Relationships Explorer (wishlist WM02, AI-459).
   `window.AngleRel` (globalThis in Node). Pure: no DOM, no storage, no clock. Held by
   Tools/angle-relationships/test/ar-core.test.mjs (npm run test:ar-core).

   THE PICTURE AND THE NUMBERING. Two parallel lines, the top one and the bottom one, are cut by a transversal. Its
   direction is THETA degrees counter-clockwise from the right-pointing line (whole degrees, 20 to 160). Where the
   transversal crosses the TOP line four angles are numbered clockwise from the upper left, the way a US textbook does,
   and the BOTTOM crossing is numbered the same way, 5 to 8:

           1 | 2              1 upper left,  2 upper right,  3 lower right,  4 lower left   (top crossing)
          ---+---             5 upper left,  6 upper right,  7 lower right,  8 lower left   (bottom crossing)
           4 | 3
           5 | 6
          ---+---             So 1 and 5 sit in the same place at their crossings, as do 2 and 6, 3 and 7, 4 and 8:
           8 | 7              those are the CORRESPONDING pairs.

   The upper right angle (2) measures THETA, so with THETA acute the transversal leans right going up. The angles are
   then 1 = 180 - THETA, 2 = THETA, 3 = 180 - THETA, 4 = THETA, and 5 to 8 repeat them. At 90 every angle is 90 and every
   relation still reads correctly (equal AND adding to 180); the names and the rules come from PAIRS, never from the numbers.

   THE SIX PAIR KINDS (PAIRS) and exactly their members: corresponding 4 pairs (1,5 2,6 3,7 4,8), alternate interior 2
   (3,5 4,6), alternate exterior 2 (1,7 2,8), same-side interior 2 (3,6 4,5), vertical 4 (1,3 2,4 5,7 6,8), linear pair 8
   (the four neighbours at each crossing: 1,2 2,3 3,4 1,4 5,6 6,7 7,8 5,8). The rule of a kind is 'equal' or
   'supplementary' (adds to 180). Same-side EXTERIOR is not one of the six and relation() answers null for it.

   THE WORKSHEET. makeSheet({ seed, count }) builds each problem FROM THE ANSWER UP: x is a whole number, every angle is
   a linear expression ax + b with a 1 to 9 and b -30 to 40, every angle is 1 to 179, and the two expressions are never
   the same. Kinds: the six pair kinds (a pair's two angles set equal or summing to 180 by its rule), complementary (sum 90),
   supplementary (sum 180), the three angles of a triangle (sum 180) and an exterior angle (equal to the sum of the two
   remote interior angles). Each problem carries the expressions it prints, x, the angle measures and the working the
   key prints; the test re-derives every key from the printed expressions alone. */
(function (root) {
  'use strict';

  var MINUS = '−';
  var THETA_MIN = 20, THETA_MAX = 160;
  var DEG = '°';

  function clampInt(v, lo, hi, d) {
    if (typeof v !== 'number' || !isFinite(v)) return d;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }
  function normalizeTheta(t) { return clampInt(t, THETA_MIN, THETA_MAX, 60); }

  /* the eight angles for a transversal at theta: { 1: .., ..., 8: .. } */
  function angles(theta) {
    var t = normalizeTheta(theta), s = 180 - t;
    return { 1: s, 2: t, 3: s, 4: t, 5: s, 6: t, 7: s, 8: t };
  }

  /* where each angle lies, for drawing: the crossing it is at ('top' or 'bottom') and the two rays that bound it, as
     directions in degrees counter-clockwise from the right-pointing line (y up): it runs from `from` up to `to`, so
     to - from is the angle's measure and (from + to) / 2 is the direction of its bisector. */
  function span(i, theta) {
    var t = normalizeTheta(theta), k = ((i - 1) % 4) + 1;
    var s = k === 1 ? { from: t, to: 180 } : k === 2 ? { from: 0, to: t } : k === 3 ? { from: t - 180, to: 0 } : { from: 180, to: 180 + t };
    return { at: i <= 4 ? 'top' : 'bottom', from: s.from, to: s.to, mid: (s.from + s.to) / 2 };
  }

  var PAIRS = [
    { id: 'corresponding', name: 'Corresponding angles', rule: 'equal', pairs: [[1, 5], [2, 6], [3, 7], [4, 8]] },
    { id: 'alternate-interior', name: 'Alternate interior angles', rule: 'equal', pairs: [[3, 5], [4, 6]] },
    { id: 'alternate-exterior', name: 'Alternate exterior angles', rule: 'equal', pairs: [[1, 7], [2, 8]] },
    { id: 'same-side-interior', name: 'Same-side interior angles', rule: 'supplementary', pairs: [[3, 6], [4, 5]] },
    { id: 'vertical', name: 'Vertical angles', rule: 'equal', pairs: [[1, 3], [2, 4], [5, 7], [6, 8]] },
    { id: 'linear-pair', name: 'Linear pair', rule: 'supplementary', pairs: [[1, 2], [2, 3], [3, 4], [1, 4], [5, 6], [6, 7], [7, 8], [5, 8]] }
  ];
  var KIND_IDS = PAIRS.map(function (p) { return p.id; });
  function kindOf(id) { for (var i = 0; i < PAIRS.length; i++) if (PAIRS[i].id === id) return PAIRS[i]; return null; }
  function pairsOf(id) { var k = kindOf(id); return k ? k.pairs.map(function (p) { return p.slice(); }) : []; }
  function nameOf(id) { var k = kindOf(id); return k ? k.name : ''; }
  function ruleOf(id) { var k = kindOf(id); return k ? k.rule : null; }
  /* the rule as words, for the stage and the readout */
  function ruleWords(id) { var r = ruleOf(id); return r === 'equal' ? 'equal' : r === 'supplementary' ? 'add to 180' + DEG : ''; }

  /* the kind two angles make, or null: relation(3, 5) is 'alternate-interior', and relation(5, 3) is the same. */
  function relation(i, j) {
    if (i === j) return null;
    for (var a = 0; a < PAIRS.length; a++) {
      var ps = PAIRS[a].pairs;
      for (var b = 0; b < ps.length; b++) if ((ps[b][0] === i && ps[b][1] === j) || (ps[b][0] === j && ps[b][1] === i)) return PAIRS[a].id;
    }
    return null;
  }

  /* what the stage says under a lit pair: whether the fact needs the lines to be parallel */
  var PARALLEL = { 'corresponding': true, 'alternate-interior': true, 'alternate-exterior': true, 'same-side-interior': true, 'vertical': false, 'linear-pair': false };
  function needsParallel(id) { return PARALLEL[id] === true; }
  function parallelWords(id) {
    var k = kindOf(id); if (!k) return '';
    var low = k.name.toLowerCase(), fact = k.rule === 'equal' ? low + ' are equal' : low + ' add to 180' + DEG;
    if (id === 'linear-pair') fact = 'a linear pair adds to 180' + DEG;
    return needsParallel(id) ? 'Parallel lines: ' + fact : 'Parallel or not: ' + fact;
  }
  /* one pair as words for a stage caption or a readout: "∠3 = ∠5: 135° = 135°" or "∠3 + ∠6 = 180°: 135° + 45° = 180°" */
  function pairWords(id, pair, theta) {
    var m = angles(theta), i = pair[0], j = pair[1];
    if (ruleOf(id) === 'equal') return '∠' + i + ' = ∠' + j + ': ' + m[i] + DEG + ' = ' + m[j] + DEG;
    return '∠' + i + ' + ∠' + j + ' = 180' + DEG + ': ' + m[i] + DEG + ' + ' + m[j] + DEG + ' = ' + (m[i] + m[j]) + DEG;
  }

  /* ── the other two tabs ── */
  var ADD_MIN = 5;   /* neither angle is under 5 degrees: a thinner wedge cannot be labelled on the stage */
  function complement(x) { return 90 - x; }
  function supplement(x) { return 180 - x; }
  function normalizeAdd(o) {
    o = o || {};
    var kind = o.kind === 'supplementary' ? 'supplementary' : 'complementary';
    return { kind: kind, x: clampInt(o.x, ADD_MIN, (kind === 'complementary' ? 90 : 180) - ADD_MIN, kind === 'complementary' ? 35 : 70) };
  }
  function addView(o) {
    var n = normalizeAdd(o), total = n.kind === 'complementary' ? 90 : 180;
    return { kind: n.kind, x: n.x, y: total - n.x, total: total,
      words: n.x + DEG + ' + ' + (total - n.x) + DEG + ' = ' + total + DEG };
  }

  /* a triangle from its angles at A and B (each 20 to 140, and A + B at most 160, so C is at least 20) */
  var TRI_MIN = 20, TRI_MAX = 140, TRI_SUM_MAX = 160;
  function normalizeTriangle(o, changed) {
    o = o || {};
    var A = clampInt(o.A, TRI_MIN, TRI_MAX, 50), B = clampInt(o.B, TRI_MIN, TRI_MAX, 60);
    if (changed === 'B') B = Math.min(B, TRI_SUM_MAX - A);
    else A = Math.min(A, TRI_SUM_MAX - B);
    A = Math.max(TRI_MIN, A); B = Math.max(TRI_MIN, B);
    var at = o.exterior === 'A' || o.exterior === 'C' ? o.exterior : 'B';
    return { A: A, B: B, exterior: at };
  }
  /* the exterior angle at a vertex: the side from the NEXT vertex (A -> B -> C -> A) is extended past it. exterior = 180 - the
     interior angle there = the sum of the other two (the remote interior angles). */
  var NEXT = { A: 'B', B: 'C', C: 'A' }, PREV = { A: 'C', B: 'A', C: 'B' };
  function triangleView(o, changed) {
    var n = normalizeTriangle(o, changed), ang = { A: n.A, B: n.B, C: 180 - n.A - n.B };
    var v = n.exterior, remote = [PREV[v], NEXT[v]];
    return { A: ang.A, B: ang.B, C: ang.C, exterior: v, remote: remote, ext: 180 - ang[v], extFrom: PREV[v],
      sum: ang.A + ang.B + ang.C,
      sumWords: ang.A + DEG + ' + ' + ang.B + DEG + ' + ' + ang.C + DEG + ' = 180' + DEG,
      extWords: (180 - ang[v]) + DEG + ' = ' + ang[remote[0]] + DEG + ' + ' + ang[remote[1]] + DEG };
  }

  /* ── the worksheet ── */
  function num(n) { return n < 0 ? MINUS + (-n) : String(n); }
  function exprText(e) {
    var ax = e.a === 1 ? 'x' : e.a + 'x';
    if (e.b === 0) return ax;
    return ax + (e.b < 0 ? ' ' + MINUS + ' ' + (-e.b) : ' + ' + e.b);
  }
  /* an expression inside a sum: bracketed when it has a number added to it, so "(2x − 15) + (4x − 15) = 90" cannot be misread */
  function inSum(e) { return e.b === 0 ? exprText(e) : '(' + exprText(e) + ')'; }
  function coefText(k) { return k === 1 ? 'x' : k === -1 ? MINUS + 'x' : num(k) + 'x'; }
  function exprAt(e, x) { return e.a * x + e.b; }
  function degText(e) { return '(' + exprText(e) + ')' + DEG; }

  function makeRng(seed) {
    var R = root.Rng;
    if (!R) throw new Error('AngleRel.makeSheet needs _shared/rng.js loaded first');
    return R.make(seed);
  }
  var KINDS = ['corresponding', 'alternate-interior', 'alternate-exterior', 'same-side-interior', 'vertical', 'linear-pair',
    'complementary', 'supplementary', 'triangle', 'exterior'];
  /* the angle the figure is drawn at for a pair problem (never 90, never a measure the key gives): the drawing is not to scale */
  var DRAW_THETAS = [50, 55, 60, 65, 70, 110, 115, 120, 125, 130];

  function pickExpr(rng, R, x, value, avoid) {
    /* an expression a x + b that equals `value` at x, with a 1 to 9 and b -30 to 40, tried in a seeded order; null if none */
    var as = [], a;
    for (a = 1; a <= 9; a++) as.push(a);
    for (var i = as.length - 1; i > 0; i--) { var j = R.int(rng, 0, i), t = as[i]; as[i] = as[j]; as[j] = t; }
    for (i = 0; i < as.length; i++) {
      var b = value - as[i] * x;
      if (b >= -30 && b <= 40 && !(avoid && avoid.a === as[i] && avoid.b === b)) return { a: as[i], b: b };
    }
    return null;
  }

  function oneProblem(rng, kind) {
    var R = root.Rng, tries = 0;
    for (;;) {
      if (++tries > 4000) throw new Error('AngleRel.makeSheet: no problem found for ' + kind);
      var x = R.int(rng, 2, 30), p = null, e1, e2, e3, v;
      if (kindOf(kind)) {
        var k = kindOf(kind), equal = k.rule === 'equal';
        e1 = pickExpr(rng, R, x, R.int(rng, 10, 170), null); if (!e1) continue;
        v = exprAt(e1, x);
        if (v === 90) continue;
        var v2 = equal ? v : 180 - v;
        e2 = pickExpr(rng, R, x, v2, e1); if (!e2) continue;
        if (equal && e1.a === e2.a) continue;
        p = { kind: kind, rel: equal ? 'equal' : 'sum', total: equal ? 0 : 180, exprs: [e1, e2], x: x,
          pair: k.pairs[R.int(rng, 0, k.pairs.length - 1)], drawTheta: DRAW_THETAS[R.int(rng, 0, DRAW_THETAS.length - 1)] };
      } else if (kind === 'complementary' || kind === 'supplementary') {
        var total = kind === 'complementary' ? 90 : 180;
        e1 = pickExpr(rng, R, x, R.int(rng, 5, total - 5), null); if (!e1) continue;
        v = exprAt(e1, x);
        e2 = pickExpr(rng, R, x, total - v, e1); if (!e2) continue;
        p = { kind: kind, rel: 'sum', total: total, exprs: [e1, e2], x: x };
      } else if (kind === 'triangle') {
        var A = R.int(rng, 20, 100), B = R.int(rng, 20, 140 - A), C = 180 - A - B;
        if (A === B || B === C || A === C) continue;
        e1 = pickExpr(rng, R, x, A, null); e2 = e1 && pickExpr(rng, R, x, B, null); e3 = e2 && pickExpr(rng, R, x, C, null);
        if (!e3) continue;
        p = { kind: kind, rel: 'sum', total: 180, exprs: [e1, e2, e3], x: x };
      } else {
        var r1 = R.int(rng, 15, 80), r2 = R.int(rng, 15, 80);
        if (r1 === r2 || r1 + r2 > 165) continue;
        e1 = pickExpr(rng, R, x, r1, null); e2 = e1 && pickExpr(rng, R, x, r2, null); e3 = e2 && pickExpr(rng, R, x, r1 + r2, null);
        if (!e3 || e3.a === e1.a + e2.a) continue;   /* the key must be able to solve for x */
        p = { kind: kind, rel: 'exterior', total: 0, exprs: [e1, e2, e3], x: x };   /* exprs[0], exprs[1] are the remote interior angles; exprs[2] the exterior angle */
      }
      p.values = p.exprs.map(function (e) { return exprAt(e, x); });
      return p;
    }
  }

  var KIND_WORDS = { 'corresponding': 'corresponding angles', 'alternate-interior': 'alternate interior angles', 'alternate-exterior': 'alternate exterior angles',
    'same-side-interior': 'same-side interior angles', 'vertical': 'vertical angles', 'linear-pair': 'a linear pair' };

  function sentenceOf(p) {
    var ex = p.exprs.map(function (e) { return degText(e).replace(/ /g, '\u00a0').replace(')' + DEG, ')\u2060' + DEG); }), k = p.kind;   /* no space inside an expression breaks a line */   /* a word joiner keeps the degree sign with its bracket at a line end */
    if (kindOf(k)) return 'Two parallel lines are cut by a transversal. The two marked angles are ' + KIND_WORDS[k] + ' and measure ' + ex[0] + ' and ' + ex[1] + '. Find x and the measure of each angle.';
    if (k === 'complementary') return 'Two complementary angles measure ' + ex[0] + ' and ' + ex[1] + '. Find x and the measure of each angle.';
    if (k === 'supplementary') return 'Two supplementary angles measure ' + ex[0] + ' and ' + ex[1] + '. Find x and the measure of each angle.';
    if (k === 'triangle') return 'The angles of a triangle measure ' + ex[0] + ', ' + ex[1] + ' and ' + ex[2] + '. Find x and the measure of each angle.';
    return 'An exterior angle of a triangle measures ' + ex[2] + '. Its two remote interior angles measure ' + ex[0] + ' and ' + ex[1] + '. Find x and the measure of each angle.';
  }

  /* the equation the key writes, from the printed expressions: left side = right side, then the two sides' totals */
  function equationOf(p) {
    var ex = p.exprs.map(exprText), br = p.exprs.map(inSum);
    if (p.rel === 'equal') return ex[0] + ' = ' + ex[1];
    if (p.kind === 'triangle') return br[0] + ' + ' + br[1] + ' + ' + br[2] + ' = 180';
    if (p.rel === 'exterior') return ex[2] + ' = ' + br[0] + ' + ' + br[1];
    return br[0] + ' + ' + br[1] + ' = ' + p.total;
  }
  /* collect it to one line, k x = c, with k and c read from the printed expressions */
  function collect(p) {
    var e = p.exprs, k, c;
    if (p.rel === 'equal') { k = e[0].a - e[1].a; c = e[1].b - e[0].b; }
    else if (p.kind === 'triangle') { k = e[0].a + e[1].a + e[2].a; c = 180 - e[0].b - e[1].b - e[2].b; }
    else if (p.rel === 'exterior') { k = e[2].a - e[0].a - e[1].a; c = e[0].b + e[1].b - e[2].b; }
    else { k = e[0].a + e[1].a; c = p.total - e[0].b - e[1].b; }
    return { k: k, c: c };
  }
  function workingOf(p) {
    var col = collect(p), lines = [];
    lines.push(p.rel === 'equal' ? (kindOf(p.kind) ? KIND_WORDS[p.kind].charAt(0).toUpperCase() + KIND_WORDS[p.kind].slice(1) + ' are equal: ' : 'Equal: ') + equationOf(p)
      : p.rel === 'exterior' ? 'An exterior angle equals the sum of the two remote interior angles: ' + equationOf(p)
      : p.kind === 'triangle' ? 'The angles of a triangle add to 180: ' + equationOf(p)
      : (p.kind === 'complementary' ? 'Complementary angles add to 90: ' : p.kind === 'supplementary' ? 'Supplementary angles add to 180: ' : p.kind === 'linear-pair' ? 'A linear pair adds to 180: ' : KIND_WORDS[p.kind].charAt(0).toUpperCase() + KIND_WORDS[p.kind].slice(1) + ' add to 180: ') + equationOf(p));
    lines.push(col.k === 1 ? 'x = ' + num(col.c) : coefText(col.k) + ' = ' + num(col.c) + ', so x = ' + p.x);
    var parts = p.exprs.map(function (e, i) { return (e.a === 1 ? String(p.x) : e.a + '(' + p.x + ')') + (e.b === 0 ? '' : e.b < 0 ? ' ' + MINUS + ' ' + (-e.b) : ' + ' + e.b) + ' = ' + p.values[i] + DEG; });
    lines.push(parts.join('; '));
    return lines;
  }
  function answerOf(p) {
    var v = p.values.map(function (q) { return q + DEG; });
    if (p.rel === 'exterior') return 'x = ' + p.x + '; remote interior angles ' + v[0] + ' and ' + v[1] + '; exterior angle ' + v[2];
    if (p.kind === 'triangle') return 'x = ' + p.x + '; angles ' + v[0] + ', ' + v[1] + ' and ' + v[2];
    return 'x = ' + p.x + '; angles ' + v.join(' and ');
  }

  function makeSheet(opts) {
    opts = opts || {};
    var seed = clampInt(opts.seed, 1, 9999, 2026), count = clampInt(opts.count, 1, 12, 8);
    var kinds = KINDS;
    if (opts.kinds === 'pairs') kinds = KINDS.slice(0, 6);
    else if (opts.kinds === 'other') kinds = KINDS.slice(6);
    var rng = makeRng(seed), problems = [];
    /* the kinds in a seeded shuffled order, repeating once they are used up, so a sheet of ten shows every kind */
    var order = [];
    while (order.length < count) {
      var bag = kinds.slice();
      for (var i = bag.length - 1; i > 0; i--) { var j = root.Rng.int(rng, 0, i), t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
      order = order.concat(bag);
    }
    for (var n = 0; n < count; n++) {
      var p = oneProblem(rng, order[n]);
      p.n = n + 1;
      p.sentence = sentenceOf(p);
      p.equation = equationOf(p);
      p.working = workingOf(p);
      p.answerText = answerOf(p);
      problems.push(p);
    }
    return { seed: seed, count: count, kinds: opts.kinds === 'pairs' || opts.kinds === 'other' ? opts.kinds : 'all', problems: problems };
  }

  root.AngleRel = {
    MINUS: MINUS, DEG: DEG, THETA_MIN: THETA_MIN, THETA_MAX: THETA_MAX, TRI_MIN: TRI_MIN, TRI_MAX: TRI_MAX, ADD_MIN: ADD_MIN, TRI_SUM_MAX: TRI_SUM_MAX,
    PAIRS: PAIRS, KIND_IDS: KIND_IDS, KINDS: KINDS, KIND_WORDS: KIND_WORDS, DRAW_THETAS: DRAW_THETAS,
    normalizeTheta: normalizeTheta, angles: angles, span: span, pairsOf: pairsOf, nameOf: nameOf, ruleOf: ruleOf, ruleWords: ruleWords,
    relation: relation, pairWords: pairWords, needsParallel: needsParallel, parallelWords: parallelWords,
    complement: complement, supplement: supplement, normalizeAdd: normalizeAdd, addView: addView,
    normalizeTriangle: normalizeTriangle, triangleView: triangleView, NEXT: NEXT, PREV: PREV,
    exprText: exprText, coefText: coefText, exprAt: exprAt, degText: degText, num: num, equationOf: equationOf, collect: collect,
    makeSheet: makeSheet
  };
})(typeof window !== 'undefined' ? window : globalThis);
