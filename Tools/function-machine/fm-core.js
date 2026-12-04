/* fm-core.js — the rules, the numbers and the graph's scale of 099 Function Machine (M22).
   `window.FuncMachine`, pure: no DOM, no storage, and no Math.random (every
   choice takes an rng, which `rng(seed)` makes from a rule number).

   A rule is { kind, a, b }:
     level 1  one step     add  x + a      sub  x − a      mul  ax           a 2-9
     level 2  two steps    lin  ax + b     linm ax − b                       a 2-5, b 1-9
     level 3  squares      sq   x²         sqp  x² + b     sqm  x² − b       b 1-9
                           asq  ax²                                          a 2-3
     level 4  division     divp x ÷ a + b                                    a 2-5, b 1-9
   evaluate() is exact for integers and halves and otherwise rounds to four
   places, so a decimal input never shows a floating-point tail.

   Plain global script, like the rest of the site's per-tool modules. */
(function (global) {
  'use strict';

  var MINUS = '−';
  var LEVELS = [
    { n: 1, label: 'Level 1: one step (add, subtract or multiply)' },
    { n: 2, label: 'Level 2: two steps (multiply, then add or subtract)' },
    { n: 3, label: 'Level 3: squares (square, then add, subtract or multiply)' },
    { n: 4, label: 'Level 4: divide, then add' },
  ];
  var KINDS = {
    1: ['add', 'sub', 'mul'],
    2: ['lin', 'linm'],
    3: ['sq', 'sqp', 'sqm', 'asq'],
    4: ['divp'],
  };
  var LEVEL_OF = {};
  Object.keys(KINDS).forEach(function (l) { KINDS[l].forEach(function (k) { LEVEL_OF[k] = +l; }); });
  var INPUT_MIN = -99, INPUT_MAX = 99, MAX_ROWS = 10;

  /* mulberry32: a small seeded generator, the same numbers on every browser. */
  function rng(seed) {
    var s = (Number(seed) >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function int(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }

  function round4(v) {
    var r = Math.round(v * 10000) / 10000;
    return r === 0 ? 0 : r;   // no −0
  }

  function evaluate(rule, x) {
    var a = rule.a, b = rule.b, v;
    switch (rule.kind) {
      case 'add': v = x + a; break;
      case 'sub': v = x - a; break;
      case 'mul': v = a * x; break;
      case 'lin': v = a * x + b; break;
      case 'linm': v = a * x - b; break;
      case 'sq': v = x * x; break;
      case 'sqp': v = x * x + b; break;
      case 'sqm': v = x * x - b; break;
      case 'asq': v = a * x * x; break;
      case 'divp': v = x / a + b; break;
      default: throw new Error('unknown rule kind ' + rule.kind);
    }
    return round4(v);
  }

  /* "y = 3x + 2", with a real minus sign, a real times-free coefficient and a real ÷. */
  function rhs(rule) {
    var a = rule.a, b = rule.b;
    switch (rule.kind) {
      case 'add': return 'x + ' + a;
      case 'sub': return 'x ' + MINUS + ' ' + a;
      case 'mul': return a + 'x';
      case 'lin': return a + 'x + ' + b;
      case 'linm': return a + 'x ' + MINUS + ' ' + b;
      case 'sq': return 'x²';
      case 'sqp': return 'x² + ' + b;
      case 'sqm': return 'x² ' + MINUS + ' ' + b;
      case 'asq': return a + 'x²';
      case 'divp': return 'x ÷ ' + a + ' + ' + b;
    }
    throw new Error('unknown rule kind ' + rule.kind);
  }
  function text(rule) { return 'y = ' + rhs(rule); }

  /* What a screen reader says: "y equals 3 times x, then plus 2" (a second step gets "then",
     so 3x² is never heard as (3x)² and x ÷ 4 + 2 never as x ÷ (4 + 2)). */
  function spoken(rule) {
    var s = text(rule).replace('y =', 'y equals').replace(/(\d)x/g, '$1 times x').replace('x²', 'x squared');
    var step = /times|squared/.test(s) || rule.kind === 'divp' ? ', then ' : ' ';
    return s.replace(' ÷ ', ' divided by ').replace(' + ', step + 'plus ').replace(' ' + MINUS + ' ', step + 'minus ');
  }

  function makeRule(level, r) {
    var kinds = KINDS[level];
    if (!kinds) throw new Error('level must be 1 to 4');
    var kind = kinds[int(r, 0, kinds.length - 1)];
    var rule = { kind: kind, a: 0, b: 0 };
    switch (kind) {
      case 'add': case 'sub': case 'mul': rule.a = int(r, 2, 9); break;
      case 'lin': case 'linm': rule.a = int(r, 2, 5); rule.b = int(r, 1, 9); break;
      case 'sq': break;
      case 'sqp': case 'sqm': rule.b = int(r, 1, 9); break;
      case 'asq': rule.a = int(r, 2, 3); break;
      case 'divp': rule.a = int(r, 2, 5); rule.b = int(r, 1, 9); break;
    }
    return rule;
  }
  function ruleFor(level, seed) { return makeRule(level, rng(seed)); }

  /* The order inputs are offered in: small and positive first, then zero, ten and the negatives. */
  var ORDER = [1, 2, 3, 5, 0, 4, 10, 6, -1, 7, 8, -2, 9, -3, -4, -5];
  function candidates(rule) {
    if (rule.kind !== 'divp') return ORDER.slice();
    var a = rule.a, out = [];
    [1, 2, 3, 0, 5, 4, 10, -1, 6, 8, 7, -2, 9].forEach(function (k) { out.push(k * a); });
    return out;
  }

  /* n inputs, none already in `used`, whose outputs differ from each other and from the
     outputs of `used` whenever the candidates allow it (a square rule gives 2 and −2 the
     same output, so it is offered the positive one first). */
  function suggestInputs(rule, n, used) {
    used = (used || []).map(Number);
    var outs = used.map(function (x) { return evaluate(rule, x); });
    var picks = [], spare = [];
    candidates(rule).forEach(function (x) {
      if (picks.length >= n || used.indexOf(x) !== -1) return;
      var y = evaluate(rule, x);
      if (outs.indexOf(y) === -1) { picks.push(x); outs.push(y); } else spare.push(x);
    });
    while (picks.length < n && spare.length) picks.push(spare.shift());
    return picks;
  }

  /* A typed input: a number from −99 to 99 with at most two decimal places. */
  function parseInput(raw) {
    var s = String(raw == null ? '' : raw).trim().replace(/[−–]/g, '-');
    if (!s) return { error: 'Type a number to feed the machine.' };
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return { error: '“' + String(raw).trim() + '” is not a number.' };
    var dec = s.indexOf('.') === -1 ? '' : s.split('.')[1];
    if (dec.length > 2) return { error: 'Use at most two decimal places.' };
    var x = Number(s);
    if (x < INPUT_MIN || x > INPUT_MAX) return { error: 'Use a number from ' + MINUS + '99 to 99.' };
    return { value: x === 0 ? 0 : x };
  }

  /* A number as the page and the sheet write it: a real minus sign, no trailing zeros. */
  function format(v) {
    var s = String(round4(v));
    if (/e/i.test(s)) s = round4(v).toFixed(4).replace(/\.?0+$/, '');
    return s.charAt(0) === '-' ? MINUS + s.slice(1) : s;
  }

  /* ---- the graph's scale ---- */
  function niceStep(span, target) {
    var raw = span / (target || 10);
    var p = Math.pow(10, Math.floor(Math.log10(raw)));
    var m = raw / p;
    var step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
    return Math.max(1, step * p);
  }
  function axis(values) {
    var dmin = Math.min.apply(null, values), dmax = Math.max.apply(null, values);
    var lo = Math.min(0, dmin), hi = Math.max(0, dmax);
    if (hi - lo < 4) hi = lo + 4;
    var step = niceStep(hi - lo);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    if (dmax >= hi) hi += step;               // a dot never sits on the top or right edge
    if (dmin < 0 && dmin <= lo) lo -= step;   // nor on the bottom or left one, unless it is zero
    var ticks = [];
    for (var t = lo; t <= hi + 1e-9; t += step) ticks.push(round4(t));
    return { min: lo, max: hi, step: step, ticks: ticks };
  }
  /* Both axes for a table of { x, y }: every point on the plane and off its far edges, zero always on it,
     whole-number steps of 1, 2 or 5 times a power of ten. */
  function bounds(points) {
    var xs = points.map(function (p) { return p.x; }), ys = points.map(function (p) { return p.y; });
    if (!xs.length) { xs = [0]; ys = [0]; }
    return { x: axis(xs), y: axis(ys) };
  }
  /* The rule drawn across the x axis: [x, y] pairs, `steps` + 1 of them. */
  function curve(rule, xMin, xMax, steps) {
    steps = steps || 120;
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var x = xMin + (xMax - xMin) * i / steps;
      pts.push([x, evaluate(rule, x)]);
    }
    return pts;
  }

  global.FuncMachine = {
    LEVELS: LEVELS, KINDS: KINDS, MAX_ROWS: MAX_ROWS, INPUT_MIN: INPUT_MIN, INPUT_MAX: INPUT_MAX,
    rng: rng, makeRule: makeRule, ruleFor: ruleFor, levelOf: function (rule) { return LEVEL_OF[rule.kind]; },
    evaluate: evaluate, text: text, spoken: spoken, suggestInputs: suggestInputs,
    parseInput: parseInput, format: format, bounds: bounds, curve: curve,
  };
})(typeof window !== 'undefined' ? window : globalThis);
