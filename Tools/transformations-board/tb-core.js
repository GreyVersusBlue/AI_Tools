/* tb-core.js — TransBoard, the pure side of 138 Transformations Board (improvement list M19, AI-232).

   No DOM, no storage, no Math.random. Everything the page shows as a number comes from here.

   NUMBERS ARE EXACT. A coordinate is a rational { n, d }: integers, reduced, d > 0, never a float.
   rat(n, d) makes one (and throws on a zero denominator or a non-integer), parse() reads what a
   teacher types ("3", "-2.5", "1/2", "−3/4"), and format() shows one as an integer, a terminating
   decimal (style 'decimal', the default: 5/2 shows 2.5) or a fraction (style 'fraction': 5/2), and
   a denominator that does not terminate (1/3) is a fraction in either style. The minus sign shown is
   U+2212. Arithmetic reduces before it multiplies (a + b over the least common denominator, a × b with
   the cross factors taken out first), and a step that would still pass Number.MAX_SAFE_INTEGER on the
   way is done again in BigInt, so a result is exact whenever its reduced numerator and denominator are
   safe integers (AI-270: multiplying the denominators first threw on a chain of five 1/7 dilations).
   A reduced result past the safe integers throws a RangeError with `tooBig: true` (isTooBig(e) tests
   for it) instead of rounding; the page refuses the step that would need one and says why.

   A point is { x, y } of rationals; a polygon is an array of points in order.

   Transformations (part 1, AI-232: reflection and translation; part 2, AI-260: rotation, dilation, chains):
     { kind: 'reflect', axis: 'x' }          over the x-axis        (x, y) → (x, −y)
     { kind: 'reflect', axis: 'y' }          over the y-axis        (x, y) → (−x, y)
     { kind: 'reflect', axis: 'y=x' }        over y = x             (x, y) → (y, x)
     { kind: 'reflect', axis: 'y=-x' }       over y = −x            (x, y) → (−y, −x)
     { kind: 'reflect', axis: 'x=a', value } over the line x = a    (x, y) → (2a − x, y)
     { kind: 'reflect', axis: 'y=b', value } over the line y = b    (x, y) → (x, 2b − y)
     { kind: 'translate', dx, dy }                                  (x, y) → (x + dx, y + dy)
     { kind: 'rotate', deg, dir, centre }    deg 90, 180 or 270; dir 'ccw' or 'cw'; centre a point
                                             90° ccw about C: (cx − (y − cy), cy + (x − cx))
     { kind: 'dilate', k, centre }           k a non-zero rational   C + k(P − C)
   apply(op, p) moves one point, applyAll(op, poly) a polygon; ruleText(op) is the rule
   "(x, y) → (−y, −x)" and words(op) the sentence "Reflection over the line y = −x".

   CHAINS (part 2): a chain is a list of up to MAX_STEPS operations, each applied to the image of the one
   before. stages(ops, poly) is [poly, image 1, image 2, …], compose(ops, poly) the last of them.
   affine(op) writes any one operation as x′ = a·x + b·y + e, y′ = c·x + d·y + f (exact), and
   chainAffine(ops) the whole chain as one such map, which ruleText() also takes ({ kind: 'chain', ops }),
   so a chain has one rule, "(x, y) → (−x + 1, y)". Every operation here sends x′ to a multiple of x or
   of y plus a number, so the rule never needs two letters in one coordinate (the writer handles them
   anyway). ruleText writes every rule from affine(): a negative letter term with a number puts the
   number first ("6 − x"), as part 1's rules did; a coefficient shows as 2x, 0.5x, or x/3 when it does not
   end as a decimal (and x/2 in the fraction style).

   similarity(op) is the scale factor's effect for a dilation ({ k, area: k², text: "area × 4" }) and null
   for a move that keeps the size; chainScale(ops) multiplies the dilations of a chain (|k| for lengths,
   k² for area). keepsOrientation(ops) is false when the chain has an odd number of reflections.

   Measures: area(poly) by the shoelace formula, exact (a rational); signedArea2 for orientation
   (a reflection reverses it, a translation keeps it); sideSquares(poly) the exact squared side
   lengths; perimeter(poly) a float, which the page shows to 2 decimals.

   CHALLENGE (WM14): FIGURES, challenge(seed, { similar }) → { seed, similar, name, figure, ops (hidden),
   target }, matches(poly, target) (labelled vertices equal, exact), kindOf(ops) ('congruent' | 'similar'),
   relation(figure, target) by the sides, check(ops, ch) → { image, hits, landed, relation, kind }.

   Exports (global `TransBoard`): rat, R, isRat, isTooBig, parse, format, speak, add, sub, neg, mul, eq, cmp,
   toNumber, isInteger, pt, ptEq, AXES, reflect, translate, rotate, dilate, apply, applyAll, stages,
   compose, affine, chainAffine, applyAffine, ruleText, words, validOp, similarity, chainScale,
   keepsOrientation, area, signedArea2, sideSquares, perimeter, orientation, fits, label, primed, pointText,
   MAX_VERTICES, MAX_STEPS, ANGLES, LIMIT. */
(function (root) {
  'use strict';

  var LIMIT = 10;                 /* the board runs from -LIMIT to LIMIT on both axes */
  var MAX_VERTICES = 10;          /* A to J */
  var MAX_STEPS = 6;              /* the longest chain */
  var ANGLES = [90, 180, 270];
  var MINUS = '−';
  var LETTERS = 'ABCDEFGHIJ';
  var AXES = ['x', 'y', 'y=x', 'y=-x', 'x=a', 'y=b'];

  /* ---------- rationals ---------- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function tooBig() {
    var e = new RangeError('TransBoard: a number left the exact range');
    e.tooBig = true;
    return e;
  }
  function isTooBig(e) { return !!e && e.tooBig === true; }
  function safe(v) {
    if (!Number.isSafeInteger(v)) throw tooBig();
    return v;
  }
  var S = Number.isSafeInteger;
  /* the BigInt path: n / d reduced, back to safe integers, or tooBig */
  function bgcd(a, b) { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) { var t = a % b; a = b; b = t; } return a; }
  function fromBig(n, d) {
    if (d < 0n) { n = -n; d = -d; }
    var g = bgcd(n, d) || 1n;
    n /= g; d /= g;
    var lim = BigInt(Number.MAX_SAFE_INTEGER);
    if (n > lim || -n > lim || d > lim) throw tooBig();
    return { n: Number(n) + 0, d: Number(d) };
  }
  function rat(n, d) {
    if (d === undefined) d = 1;
    if (!Number.isInteger(n) || !Number.isInteger(d)) throw new TypeError('TransBoard.rat: integers only');
    if (d === 0) throw new RangeError('TransBoard.rat: zero denominator');
    safe(n); safe(d);
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    return { n: n / g + 0, d: d / g };          /* + 0 turns -0 into 0 */
  }
  function isRat(r) {
    if (!r || typeof r !== 'object' || !Number.isSafeInteger(r.n) || !Number.isSafeInteger(r.d) || r.d <= 0) return false;
    return r.n === 0 ? r.d === 1 : gcd(r.n, r.d) === 1;
  }
  /* over the least common denominator: a.n·(b.d/g) + b.n·(a.d/g) over a.d·(b.d/g). A product of two safe
     integers that is itself safe is exact in a double, and one that is not fails S(), so S() is the guard. */
  function add(a, b) {
    var g = gcd(a.d, b.d), ad = a.d / g, bd = b.d / g;
    var l = a.n * bd, r = b.n * ad, n = l + r, d = a.d * bd;
    if (S(l) && S(r) && S(n) && S(d)) return rat(n, d);
    return fromBig(BigInt(a.n) * BigInt(bd) + BigInt(b.n) * BigInt(ad), BigInt(a.d) * BigInt(bd));
  }
  function neg(a) { return rat(-a.n, a.d); }
  function sub(a, b) { return add(a, neg(b)); }
  /* the cross factors out first: (a.n/g1)(b.n/g2) over (a.d/g2)(b.d/g1) is already reduced */
  function mul(a, b) {
    var g1 = gcd(a.n, b.d) || 1, g2 = gcd(b.n, a.d) || 1;
    var n = (a.n / g1) * (b.n / g2), d = (a.d / g2) * (b.d / g1);
    if (S(n) && S(d)) return rat(n, d);
    return fromBig(BigInt(a.n / g1) * BigInt(b.n / g2), BigInt(a.d / g2) * BigInt(b.d / g1));
  }
  function eq(a, b) { return a.n === b.n && a.d === b.d; }
  function cmp(a, b) {
    var l = a.n * b.d, r = b.n * a.d;
    if (!S(l) || !S(r)) { var L2 = BigInt(a.n) * BigInt(b.d), R2 = BigInt(b.n) * BigInt(a.d); return L2 < R2 ? -1 : L2 > R2 ? 1 : 0; }
    return l < r ? -1 : l > r ? 1 : 0;
  }
  function toNumber(a) { return a.n / a.d; }
  function isInteger(a) { return a.d === 1; }
  var TWO = rat(2);

  /* What a teacher types: "3", "-2.5", ".5", "1/2", "-3/4", with U+2212 or a hyphen. Null if not a
     number, or longer than nine digits a part (nothing on this board needs more). */
  function parse(s) {
    if (typeof s === 'number') return Number.isInteger(s) ? rat(s) : parse(String(s));
    if (typeof s !== 'string') return null;
    var t = s.trim().replace(/[−–]/g, '-').replace(/\s+/g, '');
    var m;
    if ((m = /^([-+]?)(\d{1,9})$/.exec(t))) return rat((m[1] === '-' ? -1 : 1) * Number(m[2]));
    if ((m = /^([-+]?)(\d{0,9})\.(\d{1,6})$/.exec(t))) {
      var whole = m[2] === '' ? 0 : Number(m[2]), frac = Number(m[3]), d = Math.pow(10, m[3].length);
      return rat((m[1] === '-' ? -1 : 1) * (whole * d + frac), d);
    }
    if ((m = /^([-+]?)(\d{1,9})\/([-+]?)(\d{1,9})$/.exec(t))) {
      if (Number(m[4]) === 0) return null;
      var sign = (m[1] === '-' ? -1 : 1) * (m[3] === '-' ? -1 : 1);
      return rat(sign * Number(m[2]), Number(m[4]));
    }
    return null;
  }

  /* 2s and 5s only: the decimal ends */
  function terminates(d) { while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5; return d === 1; }
  function format(r, style) {
    var sign = r.n < 0 ? MINUS : '', n = Math.abs(r.n), d = r.d;
    if (d === 1) return sign + n;
    if (style !== 'fraction' && terminates(d)) {
      /* in BigInt: 10^k for a denominator such as 2^40 is past what a double holds exactly */
      var k = 1, scale = 10n, bd = BigInt(d);
      while (scale % bd !== 0n) { k++; scale *= 10n; }
      var digits = String(BigInt(n) * (scale / bd));
      while (digits.length <= k) digits = '0' + digits;
      return sign + digits.slice(0, digits.length - k) + '.' + digits.slice(digits.length - k);
    }
    return sign + n + '/' + d;
  }
  /* the same, for a screen reader: "negative 2", "5 over 2" */
  function speak(r, style) {
    return format(r, style).replace(MINUS, 'negative ').replace('/', ' over ');
  }

  /* ---------- points ---------- */
  function pt(x, y) { return { x: typeof x === 'object' ? x : rat(x), y: typeof y === 'object' ? y : rat(y) }; }
  function ptEq(p, q) { return eq(p.x, q.x) && eq(p.y, q.y); }

  /* ---------- transformations ---------- */
  function reflect(p, axis, value) {
    switch (axis) {
      case 'x': return { x: p.x, y: neg(p.y) };
      case 'y': return { x: neg(p.x), y: p.y };
      case 'y=x': return { x: p.y, y: p.x };
      case 'y=-x': return { x: neg(p.y), y: neg(p.x) };
      case 'x=a': return { x: sub(mul(TWO, value), p.x), y: p.y };
      case 'y=b': return { x: p.x, y: sub(mul(TWO, value), p.y) };
    }
    throw new RangeError('TransBoard.reflect: unknown line ' + axis);
  }
  function translate(p, dx, dy) { return { x: add(p.x, dx), y: add(p.y, dy) }; }
  /* the counter-clockwise angle: 90° clockwise is 270° counter-clockwise */
  function ccwOf(deg, dir) { return dir === 'cw' ? (360 - deg) % 360 : deg; }
  function rotate(p, deg, dir, c) {
    var u = sub(p.x, c.x), v = sub(p.y, c.y);
    switch (ccwOf(deg, dir)) {
      case 90: return { x: sub(c.x, v), y: add(c.y, u) };
      case 180: return { x: sub(c.x, u), y: sub(c.y, v) };
      case 270: return { x: add(c.x, v), y: sub(c.y, u) };
    }
    throw new RangeError('TransBoard.rotate: 90, 180 or 270 degrees only');
  }
  function dilate(p, k, c) {
    if (k.n === 0) throw new RangeError('TransBoard.dilate: the scale factor cannot be 0');
    return { x: add(c.x, mul(k, sub(p.x, c.x))), y: add(c.y, mul(k, sub(p.y, c.y))) };
  }

  function validOp(op) {
    if (!op || typeof op !== 'object') return false;
    if (op.kind === 'reflect') {
      if (AXES.indexOf(op.axis) < 0) return false;
      return (op.axis !== 'x=a' && op.axis !== 'y=b') || isRat(op.value);
    }
    if (op.kind === 'translate') return isRat(op.dx) && isRat(op.dy);
    if (op.kind === 'rotate') return ANGLES.indexOf(op.deg) >= 0 && (op.dir === 'ccw' || op.dir === 'cw') && isPt(op.centre);
    if (op.kind === 'dilate') return isRat(op.k) && op.k.n !== 0 && isPt(op.centre);
    return false;
  }
  function isPt(p) { return !!p && typeof p === 'object' && isRat(p.x) && isRat(p.y); }
  function apply(op, p) {
    if (op.kind === 'reflect') return reflect(p, op.axis, op.value);
    if (op.kind === 'translate') return translate(p, op.dx, op.dy);
    if (op.kind === 'rotate') return rotate(p, op.deg, op.dir, op.centre);
    if (op.kind === 'dilate') return dilate(p, op.k, op.centre);
    throw new RangeError('TransBoard.apply: unknown transformation');
  }
  function applyAll(op, poly) { return poly.map(function (p) { return apply(op, p); }); }
  /* [poly, image of step 1, image of step 2, …] */
  function stages(ops, poly) {
    var out = [poly];
    ops.forEach(function (op) { out.push(applyAll(op, out[out.length - 1])); });
    return out;
  }
  function compose(ops, poly) { var s = stages(ops, poly); return s[s.length - 1]; }

  /* ---------- the same moves as maps x′ = a·x + b·y + e, y′ = c·x + d·y + f ---------- */
  var Z = rat(0), ONE = rat(1);
  function A(a, b, c, d, e, f) { return { a: a, b: b, c: c, d: d, e: e, f: f }; }
  var IDENTITY = A(ONE, Z, Z, ONE, Z, Z);
  function affine(op) {
    if (op.kind === 'chain') return chainAffine(op.ops);
    if (op.kind === 'translate') return A(ONE, Z, Z, ONE, op.dx, op.dy);
    if (op.kind === 'reflect') {
      switch (op.axis) {
        case 'x': return A(ONE, Z, Z, neg(ONE), Z, Z);
        case 'y': return A(neg(ONE), Z, Z, ONE, Z, Z);
        case 'y=x': return A(Z, ONE, ONE, Z, Z, Z);
        case 'y=-x': return A(Z, neg(ONE), neg(ONE), Z, Z, Z);
        case 'x=a': return A(neg(ONE), Z, Z, ONE, mul(TWO, op.value), Z);
        case 'y=b': return A(ONE, Z, Z, neg(ONE), Z, mul(TWO, op.value));
      }
    }
    var c = op.centre, m;
    if (op.kind === 'rotate') {
      switch (ccwOf(op.deg, op.dir)) {
        case 90: m = [Z, neg(ONE), ONE, Z]; break;
        case 180: m = [neg(ONE), Z, Z, neg(ONE)]; break;
        case 270: m = [Z, ONE, neg(ONE), Z]; break;
        default: throw new RangeError('TransBoard.affine: 90, 180 or 270 degrees only');
      }
    } else if (op.kind === 'dilate') {
      m = [op.k, Z, Z, op.k];
    } else throw new RangeError('TransBoard.affine: unknown transformation');
    /* about C: P′ = C + M(P − C), so the number part is C − M·C */
    return A(m[0], m[1], m[2], m[3],
      sub(c.x, add(mul(m[0], c.x), mul(m[1], c.y))),
      sub(c.y, add(mul(m[2], c.x), mul(m[3], c.y))));
  }
  /* first p then q: q(p(P)) */
  function then(p, q) {
    return A(add(mul(q.a, p.a), mul(q.b, p.c)), add(mul(q.a, p.b), mul(q.b, p.d)),
      add(mul(q.c, p.a), mul(q.d, p.c)), add(mul(q.c, p.b), mul(q.d, p.d)),
      add(add(mul(q.a, p.e), mul(q.b, p.f)), q.e), add(add(mul(q.c, p.e), mul(q.d, p.f)), q.f));
  }
  function chainAffine(ops) { return ops.reduce(function (m, op) { return then(m, affine(op)); }, IDENTITY); }
  function applyAffine(m, p) {
    return { x: add(add(mul(m.a, p.x), mul(m.b, p.y)), m.e), y: add(add(mul(m.c, p.x), mul(m.d, p.y)), m.f) };
  }

  /* a positive coefficient on a letter: "x", "2x", "0.5x", "x/3", "2x/3" (no sign) */
  function term(k, v, style) {
    if (eq(k, ONE)) return v;
    var t = format(k, style);
    if (t.indexOf('/') < 0) return t + v;
    return (k.n === 1 ? '' : k.n) + v + '/' + k.d;
  }
  /* one coordinate of a rule, a·x + b·y + e: "x + 3", "6 − x", "2 − y", "−x", "x/2 + 0.5", "0" */
  function side(kx, ky, e, style) {
    var parts = [];
    if (kx.n !== 0) parts.push({ neg: kx.n < 0, t: term(kx.n < 0 ? neg(kx) : kx, 'x', style) });
    if (ky.n !== 0) parts.push({ neg: ky.n < 0, t: term(ky.n < 0 ? neg(ky) : ky, 'y', style) });
    if (!parts.length) return format(e, style);
    var num = function (r) { return format(r.n < 0 ? neg(r) : r, style); };
    /* a single letter with a minus and a number: the number first, "6 − x", "−4 − x" */
    if (parts.length === 1 && parts[0].neg && e.n !== 0) return format(e, style) + ' ' + MINUS + ' ' + parts[0].t;
    var out = parts.map(function (q, i) { return i === 0 ? (q.neg ? MINUS : '') + q.t : (q.neg ? ' ' + MINUS + ' ' : ' + ') + q.t; }).join('');
    if (e.n !== 0) out += (e.n > 0 ? ' + ' : ' ' + MINUS + ' ') + num(e);
    return out;
  }
  function ruleText(op, style) {
    var m = affine(op);
    return '(x, y) → (' + side(m.a, m.b, m.e, style) + ', ' + side(m.c, m.d, m.f, style) + ')';
  }

  function units(r, style) {
    var a = r.n < 0 ? neg(r) : r;
    return format(a, style) + (eq(a, rat(1)) ? ' unit' : ' units');
  }
  function about(c, style) {
    return c.x.n === 0 && c.y.n === 0 ? 'the origin' : 'the point (' + format(c.x, style) + ', ' + format(c.y, style) + ')';
  }
  function words(op, style) {
    if (op.kind === 'rotate') {
      return 'Rotation ' + op.deg + '°' + (op.deg === 180 ? '' : op.dir === 'cw' ? ' clockwise' : ' counterclockwise') + ' about ' + about(op.centre, style);
    }
    if (op.kind === 'dilate') {
      var a = op.k.n < 0 ? neg(op.k) : op.k, c = cmp(a, ONE);
      var size = c > 0 ? 'an enlargement' : c < 0 ? 'a reduction' : 'the same size';
      /* a negative factor is the dilation by |k| and a half-turn about the same center */
      return 'Dilation by a scale factor of ' + format(op.k, style) + ' centered at ' + about(op.centre, style) +
        ' (' + size + (op.k.n < 0 ? ', turned 180° about the center' : '') + ')';
    }
    if (op.kind === 'reflect') {
      switch (op.axis) {
        case 'x': return 'Reflection over the x-axis';
        case 'y': return 'Reflection over the y-axis';
        case 'y=x': return 'Reflection over the line y = x';
        case 'y=-x': return 'Reflection over the line y = ' + MINUS + 'x';
        case 'x=a': return 'Reflection over the line x = ' + format(op.value, style);
        case 'y=b': return 'Reflection over the line y = ' + format(op.value, style);
      }
    }
    if (op.kind === 'translate') {
      var parts = [];
      if (op.dx.n !== 0) parts.push(units(op.dx, style) + (op.dx.n > 0 ? ' right' : ' left'));
      if (op.dy.n !== 0) parts.push(units(op.dy, style) + (op.dy.n > 0 ? ' up' : ' down'));
      return parts.length ? 'Translation ' + parts.join(' and ') : 'Translation by (0, 0), which moves nothing';
    }
    return '';
  }

  /* ---------- size ---------- */
  function similarity(op) {
    if (!op || op.kind !== 'dilate') return null;
    var k2 = mul(op.k, op.k);
    return { k: op.k, abs: op.k.n < 0 ? neg(op.k) : op.k, area: k2, text: 'area × ' + format(k2) };
  }
  /* lengths × abs, area × area, over a whole chain */
  function chainScale(ops) {
    var k = ONE;
    ops.forEach(function (op) { if (op.kind === 'dilate') k = mul(k, op.k.n < 0 ? neg(op.k) : op.k); });
    return { abs: k, area: mul(k, k) };
  }
  function keepsOrientation(ops) {
    return ops.filter(function (op) { return op.kind === 'reflect'; }).length % 2 === 0;
  }

  /* ---------- measures ---------- */
  function signedArea2(poly) {
    var s = rat(0);
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length];
      s = add(s, sub(mul(p.x, q.y), mul(q.x, p.y)));
    }
    return s;
  }
  function area(poly) {
    var s = signedArea2(poly);
    return mul(s.n < 0 ? neg(s) : s, rat(1, 2));
  }
  /* 1 counter-clockwise, -1 clockwise, 0 no area */
  function orientation(poly) { var s = signedArea2(poly); return s.n > 0 ? 1 : s.n < 0 ? -1 : 0; }
  function sideSquares(poly) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length], dx = sub(q.x, p.x), dy = sub(q.y, p.y);
      out.push(add(mul(dx, dx), mul(dy, dy)));
    }
    return out;
  }
  function perimeter(poly) {
    return sideSquares(poly).reduce(function (s, r) { return s + Math.sqrt(toNumber(r)); }, 0);
  }

  /* ---------- can the page show it exactly? ---------- */
  /* Everything the page works out for a polygon and a chain: every stage, each stage's area and squared
     sides, each step's map and the chain's, and the chain's scale. True when all of it is exact; false when
     some number would pass the safe integers (the page then refuses the step or the move and says so).
     Any other error is a bug and is thrown. */
  function fits(ops, poly) {
    try {
      stages(ops, poly).forEach(function (st) { signedArea2(st); sideSquares(st); });
      ops.forEach(function (op) { affine(op); });
      chainAffine(ops);
      chainScale(ops);
      return true;
    } catch (e) {
      if (isTooBig(e)) return false;
      throw e;
    }
  }

  /* ---------- the "Map A onto B" challenge (wishlist WM14) ---------- */
  /* A fixed list of figures, every vertex a whole number inside the board. challenge(seed, { similar }) picks one
     and a hidden chain of one to three moves from a seeded generator (mulberry32, so the same seed is the same
     challenge on every machine) and keeps only chains whose every stage has whole-number vertices on the board
     and whose image is not the figure itself. With { similar: true } exactly one of the moves is a dilation
     (2, 3 or 1/2); without it there is none. The target is the figure's image, vertex for vertex. */
  var FIGURES = [
    { name: 'triangle', pts: [[1, 1], [4, 1], [1, 3]] },
    { name: 'triangle', pts: [[-2, 1], [2, 1], [0, 4]] },
    { name: 'triangle', pts: [[0, 0], [4, 1], [1, 3]] },
    { name: 'triangle', pts: [[-1, -2], [3, -1], [0, 2]] },
    { name: 'trapezoid', pts: [[1, 1], [5, 1], [4, 3], [2, 3]] },
    { name: 'parallelogram', pts: [[0, 0], [3, 0], [4, 2], [1, 2]] },
    { name: 'quadrilateral', pts: [[0, 0], [2, -1], [4, 1], [1, 2]] },
    { name: 'L-shape', pts: [[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3]] },
    /* every vertex the same kind of odd or even, so a dilation by 1/2 can land on whole numbers */
    { name: 'triangle', pts: [[1, 1], [5, 1], [3, 5]] },
    { name: 'rectangle', pts: [[0, 0], [4, 0], [4, 2], [0, 2]] }
  ];
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function figurePoly(f) { return f.pts.map(function (q) { return pt(q[0], q[1]); }); }
  function onGrid(poly) {
    return poly.every(function (p) { return isInteger(p.x) && isInteger(p.y) && Math.abs(p.x.n) <= LIMIT && Math.abs(p.y.n) <= LIMIT; });
  }
  function samePoly(a, b) {
    return a.length === b.length && a.every(function (p, i) { return ptEq(p, b[i]); });
  }
  /* the labelled vertices of poly are exactly those of target: A on A′, B on B′ (a shape that lands in the right
     place with its letters in the wrong order does not match) */
  function matches(poly, target) { return !!poly && !!target && samePoly(poly, target); }
  function kindOf(ops) {
    return ops.some(function (op) { return op.kind === 'dilate' && Math.abs(op.k.n) !== op.k.d; }) ? 'similar' : 'congruent';
  }
  /* the figure and the target by their sides, whatever moves were used: 'congruent' (every side the same),
     'similar' (every side in one ratio) or null */
  function relation(fig, target) {
    var a = sideSquares(fig), b = sideSquares(target), i, same = true, ratio = null, prop = true;
    if (a.length !== b.length) return null;
    for (i = 0; i < a.length; i++) {
      if (!eq(a[i], b[i])) same = false;
      var q = a[i].n === 0 ? null : mul(b[i], rat(a[i].d, a[i].n));
      if (!q) { prop = false; break; }
      if (ratio === null) ratio = q; else if (!eq(ratio, q)) prop = false;
    }
    return same ? 'congruent' : prop ? 'similar' : null;
  }
  function randomOp(rng, dilate) {
    function int(lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
    function nonzero(lo, hi) { var v = 0; while (v === 0) v = int(lo, hi); return v; }
    function centre() { return rng() < 0.55 ? pt(0, 0) : pt(int(-4, 4), int(-4, 4)); }
    if (dilate) {
      var ks = [rat(2), rat(3), rat(1, 2)];
      return { kind: 'dilate', k: ks[int(0, 2)], centre: centre() };
    }
    var r = rng();
    if (r < 0.34) {
      var ax = ['x', 'y', 'y=x', 'y=-x', 'x=a', 'y=b'][int(0, 5)];
      var op = { kind: 'reflect', axis: ax };
      if (ax === 'x=a' || ax === 'y=b') op.value = rat(nonzero(-4, 4));
      return op;
    }
    if (r < 0.67) {
      var dx = int(-8, 8), dy = int(-8, 8);
      if (dx === 0 && dy === 0) dx = 3;
      return { kind: 'translate', dx: rat(dx), dy: rat(dy) };
    }
    var deg = [90, 180, 270][int(0, 2)];
    return { kind: 'rotate', deg: deg, dir: deg === 180 || rng() < 0.5 ? 'ccw' : 'cw', centre: centre() };
  }
  function challenge(seed, opts) {
    var similar = !!(opts && opts.similar);
    var s = Math.floor(Number(seed));
    if (!isFinite(s)) s = 1;
    s = s >>> 0;
    var rng = mulberry32(s);
    var figure = FIGURES[Math.floor(rng() * FIGURES.length)];
    var fig = figurePoly(figure);
    for (var tries = 0; tries < 400; tries++) {
      var n = 1 + Math.floor(rng() * 3);
      if (similar && n < 2 && rng() < 0.5) n = 2;
      var dil = similar ? Math.floor(rng() * n) : -1;
      var ops = [];
      for (var i = 0; i < n; i++) ops.push(randomOp(rng, i === dil));
      if (!stages(ops, fig).every(onGrid)) continue;
      var target = compose(ops, fig);
      if (samePoly(target, fig)) continue;
      return { seed: s, similar: similar, name: figure.name, figure: fig, ops: ops, target: target };
    }
    /* never reached in practice (the tests walk thousands of seeds both ways); a plain move keeps the contract */
    var fb = similar ? [{ kind: 'dilate', k: rat(2), centre: pt(0, 0) }] : [{ kind: 'translate', dx: rat(2), dy: rat(1) }];
    return { seed: s, similar: similar, name: figure.name, figure: fig, ops: fb, target: compose(fb, fig) };
  }
  /* how a student's chain stands against a challenge: the image, which vertices are on their targets, and, when all
     are, what the figure and the target are to each other */
  function check(ops, ch) {
    var img = compose(ops, ch.figure);
    var hits = img.map(function (p, i) { return ptEq(p, ch.target[i]); });
    var all = hits.every(Boolean);
    return { image: img, hits: hits, landed: all, relation: all ? relation(ch.figure, ch.target) : null, kind: all ? kindOf(ops) : null };
  }

  /* ---------- names ---------- */
  function label(i) { return LETTERS.charAt(i); }
  /* A′, A″, A‴, A⁗, then A′′′′′ …: the image after that many steps */
  var PRIMES = ['', '′', '″', '‴', '⁗'];
  function primed(i, steps) {
    steps = steps === undefined ? 1 : steps;
    return LETTERS.charAt(i) + (steps < PRIMES.length ? PRIMES[steps] : new Array(steps + 1).join('′'));
  }
  function pointText(name, p, style) { return name + '(' + format(p.x, style) + ', ' + format(p.y, style) + ')'; }

  root.TransBoard = {
    LIMIT: LIMIT, MAX_VERTICES: MAX_VERTICES, MAX_STEPS: MAX_STEPS, ANGLES: ANGLES, AXES: AXES, MINUS: MINUS,
    rat: rat, R: rat, isRat: isRat, isTooBig: isTooBig, parse: parse, format: format, speak: speak,
    add: add, sub: sub, neg: neg, mul: mul, eq: eq, cmp: cmp, toNumber: toNumber, isInteger: isInteger,
    pt: pt, ptEq: ptEq,
    reflect: reflect, translate: translate, rotate: rotate, dilate: dilate, apply: apply, applyAll: applyAll, validOp: validOp,
    stages: stages, compose: compose, affine: affine, chainAffine: chainAffine, applyAffine: applyAffine,
    ruleText: ruleText, words: words, similarity: similarity, chainScale: chainScale, keepsOrientation: keepsOrientation,
    area: area, signedArea2: signedArea2, sideSquares: sideSquares, perimeter: perimeter, orientation: orientation, fits: fits,
    label: label, primed: primed, pointText: pointText,
    FIGURES: FIGURES, challenge: challenge, matches: matches, kindOf: kindOf, relation: relation, check: check
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
