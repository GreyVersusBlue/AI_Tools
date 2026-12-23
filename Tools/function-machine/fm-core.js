/* fm-core.js — the rules, the numbers and the graph's scale of 099 Function Machine (M22).
   `window.FuncMachine`, pure: no DOM, no storage, and no Math.random (every
   choice takes an rng, which `rng(seed)` makes from a rule number).

   A rule is { kind, a, b }:
     level 1  one step     add  x + a      sub  x − a      mul  ax           a 2-9
     level 2  two steps    lin  ax + b     linm ax − b                       a 2-5, b 1-9
     level 3  squares      sq   x²         sqp  x² + b     sqm  x² − b       b 1-9
                           asq  ax²                                          a 2-3
     level 4  division     divp x ÷ a + b                                    a 2-5, b 1-9
     level 5  exponential  pow2 2^x   pow3 3^x   apow2 a · 2^x (a 3 or 5)   pow2p 2^x + b (b 1-9)
                           inputs are the whole numbers 0 to 6 only (the table never holds more than 7 rows)
   evaluate() is exact for integers and halves and otherwise rounds to four
   places, so a decimal input never shows a floating-point tail.

   WM15 (AI-471) adds, without touching the seeded rules of levels 1 to 4 (golden-old-rules.json
   pins 1,000 rule numbers a level against main): level 5; inverse() and inverseSteps() for the
   one-to-one rules (levels 1, 2 and 4) and backProblem() / backSet() for "Work backwards";
   makePair() and compose() for "Two machines" (both from levels 1 and 2); linePoints() for
   "Graph it" in 110. In all of them a number is drawn from the same rng() stream, never Math.random.

   Plain global script, like the rest of the site's per-tool modules. */
(function (global) {
  'use strict';

  var MINUS = '−';
  var LEVELS = [
    { n: 1, label: 'Level 1: one step (add, subtract or multiply)' },
    { n: 2, label: 'Level 2: two steps (multiply, then add or subtract)' },
    { n: 3, label: 'Level 3: squares (square, then add, subtract or multiply)' },
    { n: 4, label: 'Level 4: divide, then add' },
    { n: 5, label: 'Level 5: exponential (powers of 2 and 3, inputs 0 to 6)' },
  ];
  var KINDS = {
    1: ['add', 'sub', 'mul'],
    2: ['lin', 'linm'],
    3: ['sq', 'sqp', 'sqm', 'asq'],
    4: ['divp'],
    5: ['pow2', 'pow3', 'apow2', 'pow2p'],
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
      case 'pow2': v = Math.pow(2, x); break;
      case 'pow3': v = Math.pow(3, x); break;
      case 'apow2': v = a * Math.pow(2, x); break;
      case 'pow2p': v = Math.pow(2, x) + b; break;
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
      case 'pow2': return '2^x';
      case 'pow3': return '3^x';
      case 'apow2': return a + ' · 2^x';
      case 'pow2p': return '2^x + ' + b;
    }
    throw new Error('unknown rule kind ' + rule.kind);
  }
  function text(rule) { return 'y = ' + rhs(rule); }

  /* What a screen reader says: "y equals 3 times x, then plus 2" (a second step gets "then",
     so 3x² is never heard as (3x)² and x ÷ 4 + 2 never as x ÷ (4 + 2)). */
  function spoken(rule) {
    switch (rule.kind) {
      case 'pow2': return 'y equals 2 to the power x';
      case 'pow3': return 'y equals 3 to the power x';
      case 'apow2': return 'y equals ' + rule.a + ' times 2 to the power x';
      case 'pow2p': return 'y equals 2 to the power x, then plus ' + rule.b;
    }
    var s = text(rule).replace('y =', 'y equals').replace(/(\d)x/g, '$1 times x').replace('x²', 'x squared');
    var step = /times|squared/.test(s) || rule.kind === 'divp' ? ', then ' : ' ';
    return s.replace(' ÷ ', ' divided by ').replace(' + ', step + 'plus ').replace(' ' + MINUS + ' ', step + 'minus ');
  }

  function makeRule(level, r) {
    var kinds = KINDS[level];
    if (!kinds) throw new Error('level must be 1 to 5');
    var kind = kinds[int(r, 0, kinds.length - 1)];
    var rule = { kind: kind, a: 0, b: 0 };
    switch (kind) {
      case 'add': case 'sub': case 'mul': rule.a = int(r, 2, 9); break;
      case 'lin': case 'linm': rule.a = int(r, 2, 5); rule.b = int(r, 1, 9); break;
      case 'sq': break;
      case 'sqp': case 'sqm': rule.b = int(r, 1, 9); break;
      case 'asq': rule.a = int(r, 2, 3); break;
      case 'divp': rule.a = int(r, 2, 5); rule.b = int(r, 1, 9); break;
      case 'pow2': case 'pow3': break;
      case 'apow2': rule.a = 3 + 2 * int(r, 0, 1); break;      // 3 or 5, never 2 or 4: those are powers of 2 and fold into the base
      case 'pow2p': rule.b = int(r, 1, 9); break;
    }
    return rule;
  }
  function ruleFor(level, seed) { return makeRule(level, rng(seed)); }

  /* The order inputs are offered in: small and positive first, then zero, ten and the negatives. */
  var ORDER = [1, 2, 3, 5, 0, 4, 10, 6, -1, 7, 8, -2, 9, -3, -4, -5];
  function candidates(rule) {
    if (LEVEL_OF[rule.kind] === 5) return [1, 2, 3, 0, 4, 5, 6];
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

  /* The most rows a table can hold: ten, or the seven whole numbers 0 to 6 at level 5. */
  function maxRows(rule) { return rule && LEVEL_OF[rule.kind] === 5 ? 7 : MAX_ROWS; }

  /* A typed input: a number from −99 to 99 with at most two decimal places; given a level 5
     rule, a whole number from 0 to 6 (no negative or fractional input to a power). */
  function parseInput(raw, rule) {
    var s = String(raw == null ? '' : raw).trim().replace(/[−–]/g, '-');
    if (!s) return { error: 'Type a number to feed the machine.' };
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return { error: '“' + String(raw).trim() + '” is not a number.' };
    var dec = s.indexOf('.') === -1 ? '' : s.split('.')[1];
    if (dec.length > 2) return { error: 'Use at most two decimal places.' };
    var x = Number(s);
    if (rule && LEVEL_OF[rule.kind] === 5 && (!Number.isInteger(x) || x < 0 || x > 6)) return { error: 'This machine takes the whole numbers 0 to 6.' };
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


  /* ---- work backwards (levels 1, 2 and 4: the one-to-one rules) ---- */
  var BACK = { add: 1, sub: 1, mul: 1, lin: 1, linm: 1, divp: 1 };
  function invertible(rule) { return !!BACK[rule.kind]; }
  /* The steps that undo a rule, last step first. `word` is how the teacher says it, `text` the sum. */
  function inverseSteps(rule, y) {
    var a = rule.a, b = rule.b, plan;
    switch (rule.kind) {
      case 'add': plan = [['−', a]]; break;
      case 'sub': plan = [['+', a]]; break;
      case 'mul': plan = [['÷', a]]; break;
      case 'lin': plan = [['−', b], ['÷', a]]; break;
      case 'linm': plan = [['+', b], ['÷', a]]; break;
      case 'divp': plan = [['−', b], ['×', a]]; break;
      default: throw new Error('work backwards needs a one-to-one rule');
    }
    var WORD = { '+': 'add ', '−': 'subtract ', '×': 'multiply by ', '÷': 'divide by ' };
    var v = y, out = [];
    plan.forEach(function (p) {
      var w = v;
      switch (p[0]) {
        case '+': v = w + p[1]; break;
        case '−': v = w - p[1]; break;
        case '×': v = w * p[1]; break;
        case '÷': v = w / p[1]; break;
      }
      v = round4(v);
      out.push({ word: WORD[p[0]] + p[1], text: format(w) + ' ' + p[0] + ' ' + p[1] + ' = ' + format(v), value: v });
    });
    return out;
  }
  /* The rule's own steps in the order the machine does them: "multiply by 3", "add 2". */
  function forwardWords(rule) {
    var a = rule.a, b = rule.b;
    switch (rule.kind) {
      case 'add': return ['add ' + a];
      case 'sub': return ['subtract ' + a];
      case 'mul': return ['multiply by ' + a];
      case 'lin': return ['multiply by ' + a, 'add ' + b];
      case 'linm': return ['multiply by ' + a, 'subtract ' + b];
      case 'divp': return ['divide by ' + a, 'add ' + b];
    }
    throw new Error('work backwards needs a one-to-one rule');
  }
  /* inverse(rule) is the function that takes an output back to its one input, or null for a rule
     that is not one-to-one (squares, exponentials). */
  function inverse(rule) {
    if (!invertible(rule)) return null;
    return function (y) {
      var steps = inverseSteps(rule, y);
      return steps[steps.length - 1].value;
    };
  }
  /* One problem: the rule of rule number `seed` (the same rule Guess the rule gives), and an input
     whose output the class is shown. The input is a whole number from −9 to 15 (not 0 or 1), a
     multiple of a for level 4 (so every output is whole), and now and then a half where the output
     stays whole or the rule only adds or subtracts. */
  function backProblem(level, seed) {
    if (level !== 1 && level !== 2 && level !== 4) throw new Error('work backwards is for levels 1, 2 and 4');
    var r = rng(seed), rule = makeRule(level, r), x;
    if (rule.kind === 'divp') {
      do { x = int(r, -5, 9); } while (x === 0);
      x *= rule.a;
    } else {
      do { x = int(r, -9, 15); } while (x === 0 || x === 1);
      var half = rule.kind === 'add' || rule.kind === 'sub' || rule.a % 2 === 0;
      if (half && r() < 0.2) x = int(r, -5, 9) + 0.5;
    }
    return { level: level, seed: seed, rule: rule, x: x, y: evaluate(rule, x) };
  }
  function backSet(level, seed, n) {
    var list = [];
    for (var i = 0; i < n; i++) list.push(backProblem(level, seed + i));
    return list;
  }

  /* ---- two machines (levels 1 and 2): x goes through machine 1, then machine 2 ---- */
  function linearOf(rule) {
    switch (rule.kind) {
      case 'add': return { m: 1, c: rule.a };
      case 'sub': return { m: 1, c: -rule.a };
      case 'mul': return { m: rule.a, c: 0 };
      case 'lin': return { m: rule.a, c: rule.b };
      case 'linm': return { m: rule.a, c: -rule.b };
    }
    return null;
  }
  /* "y = 2x + 6" from the slope and the intercept: no "1x", "+ 0" or "+ -3". */
  function linText(m, c) {
    var s = 'y = ' + (m === 1 ? '' : m) + 'x';
    if (c > 0) s += ' + ' + c;
    else if (c < 0) s += ' ' + MINUS + ' ' + (-c);
    return s;
  }
  /* Machine 1, then machine 2. text is the two put together ("y = 2(x + 3)"), simple the same
     simplified ("y = 2x + 6"); same is true when they are already one text. */
  function compose(r1, r2) {
    var l1 = linearOf(r1), l2 = linearOf(r2);
    if (!l1 || !l2) throw new Error('two machines take rules from levels 1 and 2');
    var m = l2.m * l1.m, c = l2.m * l1.c + l2.c;
    var inner = rhs(r1), a = r2.a, b = r2.b, t;
    switch (r2.kind) {
      case 'add': t = inner + ' + ' + a; break;
      case 'sub': t = inner + ' ' + MINUS + ' ' + a; break;
      case 'mul': t = a + '(' + inner + ')'; break;
      case 'lin': t = a + '(' + inner + ') + ' + b; break;
      case 'linm': t = a + '(' + inner + ') ' + MINUS + ' ' + b; break;
    }
    var simple = linText(m, c);
    return { m: m, c: c, text: 'y = ' + t, simple: simple, same: simple === 'y = ' + t,
      rule: { kind: 'lin', a: m, b: c }, identity: m === 1 && c === 0 };
  }
  /* What a screen reader says for a composed text: "y equals 2 times the quantity x plus 3 end quantity". */
  function speakExpr(t) {
    return String(t).replace('y =', 'y equals').replace(/(\d)\(/g, '$1 times the quantity ').replace(/\)/g, ' end quantity')
      .replace(/(\d)x/g, '$1 times x').replace(/ \+ /g, ' plus ').replace(new RegExp(' ' + MINUS + ' ', 'g'), ' minus ');
  }
  /* The pair for a rule number. Level 1: two one-step machines; level 2: one two-step machine and one
     one-step machine, in either order. Three pairs in four are a multiplier and an adder, which never
     give the same answer in the other order; the rest are drawn freely (and may). A pair that cancels
     to y = x is never drawn. */
  function makePair(level, seed) {
    if (level !== 1 && level !== 2) throw new Error('two machines take levels 1 and 2');
    var r = rng(seed), pair;
    for (var tries = 0; tries < 60; tries++) {
      var first, second;
      if (level === 1) {
        if (r() < 0.75) {
          var mul = { kind: 'mul', a: int(r, 2, 9), b: 0 };
          var add = { kind: r() < 0.5 ? 'add' : 'sub', a: int(r, 2, 9), b: 0 };
          if (r() < 0.5) { first = mul; second = add; } else { first = add; second = mul; }
        } else { first = makeRule(1, r); second = makeRule(1, r); }
      } else {
        var two = makeRule(2, r), one = makeRule(1, r);
        if (r() < 0.5) { first = two; second = one; } else { first = one; second = two; }
      }
      pair = { r1: first, r2: second };
      if (!compose(first, second).identity) return pair;
    }
    return { r1: { kind: 'mul', a: 2, b: 0 }, r2: { kind: 'add', a: 3, b: 0 } };
  }
  /* The same two machines the other way round: do they give the same rule? */
  function swapMatters(pair) {
    var p = compose(pair.r1, pair.r2), q = compose(pair.r2, pair.r1);
    return p.m !== q.m || p.c !== q.c;
  }

  /* ---- "Graph it in Slope & Line Explorer": two points of a straight rule on 110's plane ---- */
  /* f is the rule as a function; `xs` the inputs the class used. Two points, both coordinates from
     −10 to 10, the class's own inputs first. Whole-number points when there are two of them; otherwise
     (a steep line: 6x + 1 has none) points on the half units, which 110 can hold; null when there are
     not two even then (the page says so). */
  function linePoints(f, xs) {
    var order = [0, 1, 2, 3, -1, 4, 5, -2, 6, -3, 7, -4, 8, -5, 9, -6, 10, -7, -8, -9, -10];
    function pick(step) {
      var seen = {}, pts = [];
      (xs || []).concat(order).concat(step === 1 ? [] : order.map(function (v) { return v + 0.5; }).concat(order.map(function (v) { return v - 0.5; }))).forEach(function (x) {
        if (pts.length >= 2 || seen[x] || Math.abs(x) > 10 || Math.round(x / step) * step !== x) return;
        seen[x] = 1;
        var y = f(x);
        if (Math.round(y / step) * step === y && Math.abs(y) <= 10) pts.push([x, y]);
      });
      return pts.length < 2 ? null : pts.sort(function (p, q) { return p[0] - q[0]; });
    }
    return pick(1) || pick(0.5);
  }
  function isLinear(rule) { return !!BACK[rule.kind]; }

  global.FuncMachine = {
    LEVELS: LEVELS, KINDS: KINDS, MAX_ROWS: MAX_ROWS, INPUT_MIN: INPUT_MIN, INPUT_MAX: INPUT_MAX,
    rng: rng, makeRule: makeRule, ruleFor: ruleFor, levelOf: function (rule) { return LEVEL_OF[rule.kind]; },
    evaluate: evaluate, text: text, spoken: spoken, suggestInputs: suggestInputs,
    parseInput: parseInput, format: format, bounds: bounds, curve: curve, maxRows: maxRows,
    invertible: invertible, inverse: inverse, inverseSteps: inverseSteps, forwardWords: forwardWords,
    backProblem: backProblem, backSet: backSet,
    linearOf: linearOf, linText: linText, compose: compose, speakExpr: speakExpr, makePair: makePair, swapMatters: swapMatters,
    linePoints: linePoints, isLinear: isLinear,
  };
})(typeof window !== 'undefined' ? window : globalThis);
