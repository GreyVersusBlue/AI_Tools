/* tb-core.js — TransBoard, the pure side of 138 Transformations Board (improvement list M19, AI-232).

   No DOM, no storage, no Math.random. Everything the page shows as a number comes from here.

   NUMBERS ARE EXACT. A coordinate is a rational { n, d }: integers, reduced, d > 0, never a float.
   rat(n, d) makes one (and throws on a zero denominator or a non-integer), parse() reads what a
   teacher types ("3", "-2.5", "1/2", "−3/4"), and format() shows one as an integer, a terminating
   decimal (style 'decimal', the default: 5/2 shows 2.5) or a fraction (style 'fraction': 5/2), and
   a denominator that does not terminate (1/3) is a fraction in either style. The minus sign shown is
   U+2212. Arithmetic stays in safe integers for anything the board can hold (-10 to 10, steps a
   teacher types); a result past Number.MAX_SAFE_INTEGER throws instead of rounding.

   A point is { x, y } of rationals; a polygon is an array of points in order.

   Transformations (part 1: reflection and translation; rotation, dilation and chaining are part 2):
     { kind: 'reflect', axis: 'x' }          over the x-axis        (x, y) → (x, −y)
     { kind: 'reflect', axis: 'y' }          over the y-axis        (x, y) → (−x, y)
     { kind: 'reflect', axis: 'y=x' }        over y = x             (x, y) → (y, x)
     { kind: 'reflect', axis: 'y=-x' }       over y = −x            (x, y) → (−y, −x)
     { kind: 'reflect', axis: 'x=a', value } over the line x = a    (x, y) → (2a − x, y)
     { kind: 'reflect', axis: 'y=b', value } over the line y = b    (x, y) → (x, 2b − y)
     { kind: 'translate', dx, dy }                                  (x, y) → (x + dx, y + dy)
   apply(op, p) moves one point, applyAll(op, poly) a polygon; ruleText(op) is the rule
   "(x, y) → (−y, −x)" and words(op) the sentence "Reflection over the line y = −x".

   Measures: area(poly) by the shoelace formula, exact (a rational); signedArea2 for orientation
   (a reflection reverses it, a translation keeps it); sideSquares(poly) the exact squared side
   lengths; perimeter(poly) a float, which the page shows to 2 decimals.

   Exports (global `TransBoard`): rat, R, isRat, parse, format, speak, add, sub, neg, mul, eq, cmp,
   toNumber, isInteger, pt, ptEq, AXES, reflect, translate, apply, applyAll, ruleText, words,
   validOp, area, signedArea2, sideSquares, perimeter, orientation, label, primed, pointText,
   MAX_VERTICES, LIMIT. */
(function (root) {
  'use strict';

  var LIMIT = 10;                 /* the board runs from -LIMIT to LIMIT on both axes */
  var MAX_VERTICES = 10;          /* A to J */
  var MINUS = '−';
  var LETTERS = 'ABCDEFGHIJ';
  var AXES = ['x', 'y', 'y=x', 'y=-x', 'x=a', 'y=b'];

  /* ---------- rationals ---------- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function safe(v) {
    if (!Number.isSafeInteger(v)) throw new RangeError('TransBoard: a number left the exact range');
    return v;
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
  function add(a, b) { return rat(safe(a.n * b.d + b.n * a.d), safe(a.d * b.d)); }
  function neg(a) { return rat(-a.n, a.d); }
  function sub(a, b) { return add(a, neg(b)); }
  function mul(a, b) { return rat(safe(a.n * b.n), safe(a.d * b.d)); }
  function eq(a, b) { return a.n === b.n && a.d === b.d; }
  function cmp(a, b) { var l = a.n * b.d, r = b.n * a.d; return l < r ? -1 : l > r ? 1 : 0; }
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
      var k = 1, scale = 10;
      while (scale % d !== 0) { k++; scale *= 10; }
      var digits = String(n * (scale / d));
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

  function validOp(op) {
    if (!op || typeof op !== 'object') return false;
    if (op.kind === 'reflect') {
      if (AXES.indexOf(op.axis) < 0) return false;
      return (op.axis !== 'x=a' && op.axis !== 'y=b') || isRat(op.value);
    }
    if (op.kind === 'translate') return isRat(op.dx) && isRat(op.dy);
    return false;
  }
  function apply(op, p) {
    if (op.kind === 'reflect') return reflect(p, op.axis, op.value);
    if (op.kind === 'translate') return translate(p, op.dx, op.dy);
    throw new RangeError('TransBoard.apply: unknown transformation');
  }
  function applyAll(op, poly) { return poly.map(function (p) { return apply(op, p); }); }

  /* "x + 3", "x − 1/2", "x" */
  function plus(v, r, style) {
    if (r.n === 0) return v;
    return v + (r.n > 0 ? ' + ' : ' ' + MINUS + ' ') + format(r.n > 0 ? r : neg(r), style);
  }
  /* "6 − x", "−x", "−4 − x" */
  function minusFrom(c, v, style) {
    if (c.n === 0) return MINUS + v;
    return format(c, style) + ' ' + MINUS + ' ' + v;
  }
  function ruleText(op, style) {
    var to;
    if (op.kind === 'reflect') {
      switch (op.axis) {
        case 'x': to = 'x, ' + MINUS + 'y'; break;
        case 'y': to = MINUS + 'x, y'; break;
        case 'y=x': to = 'y, x'; break;
        case 'y=-x': to = MINUS + 'y, ' + MINUS + 'x'; break;
        case 'x=a': to = minusFrom(mul(TWO, op.value), 'x', style) + ', y'; break;
        case 'y=b': to = 'x, ' + minusFrom(mul(TWO, op.value), 'y', style); break;
      }
    } else if (op.kind === 'translate') {
      to = plus('x', op.dx, style) + ', ' + plus('y', op.dy, style);
    }
    return '(x, y) → (' + to + ')';
  }

  function units(r, style) {
    var a = r.n < 0 ? neg(r) : r;
    return format(a, style) + (eq(a, rat(1)) ? ' unit' : ' units');
  }
  function words(op, style) {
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

  /* ---------- names ---------- */
  function label(i) { return LETTERS.charAt(i); }
  function primed(i) { return LETTERS.charAt(i) + '′'; }
  function pointText(name, p, style) { return name + '(' + format(p.x, style) + ', ' + format(p.y, style) + ')'; }

  root.TransBoard = {
    LIMIT: LIMIT, MAX_VERTICES: MAX_VERTICES, AXES: AXES, MINUS: MINUS,
    rat: rat, R: rat, isRat: isRat, parse: parse, format: format, speak: speak,
    add: add, sub: sub, neg: neg, mul: mul, eq: eq, cmp: cmp, toNumber: toNumber, isInteger: isInteger,
    pt: pt, ptEq: ptEq,
    reflect: reflect, translate: translate, apply: apply, applyAll: applyAll, validOp: validOp,
    ruleText: ruleText, words: words,
    area: area, signedArea2: signedArea2, sideSquares: sideSquares, perimeter: perimeter, orientation: orientation,
    label: label, primed: primed, pointText: pointText
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
