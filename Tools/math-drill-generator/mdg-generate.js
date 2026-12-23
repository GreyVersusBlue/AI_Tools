/* Math Fact Drill Sheet Generator — problem generation.
   Pure functions, no DOM, so the actual math (answer correctness, no
   negative subtraction results, clean division, no duplicate problems on
   one sheet) can be unit-tested directly in Node before any UI touches it. */
(function (global) {
  'use strict';

  var SYMBOL = { add: '+', subtract: '−', multiply: '×', divide: '÷' };

  /* ---------- problem display ----------
     The four arithmetic operations are all `a symbol b = ?`, so the renderer
     could read the numbers straight off the problem. The types added later —
     fractions, percents, order of operations — are not that shape: a fraction
     has no single numeric operand, "20% of 45" has no operator symbol, and an
     order-of-operations problem is one expression rather than two operands.
     Rather than teach the renderer five special cases, every problem may
     carry `aText` / `bText` / `answerText` (and `expr` for a whole-expression
     problem), which the renderer prefers when present. `vertical: false` marks
     the ones that must not be stacked into a column-addition layout. */

  /* The seeded generator is _shared/rng.js (loaded before this file): same seed + same
     settings = same problems, and no seed means Math.random, the prior behavior. */
  var makeRng = Rng.make, randInt = Rng.int, pick = Rng.pick;

  /** One problem for a specific concrete operation (never 'mixed' itself). */
  function makeProblem(op, range1, range2, rng, typeOpts) {
    rng = rng || Math.random;
    typeOpts = typeOpts || {};
    var a, b, answer;
    if (op === 'add') {
      a = randInt(rng, range1.min, range1.max);
      b = randInt(rng, range2.min, range2.max);
      answer = a + b;
    } else if (op === 'subtract') {
      // Keep results non-negative: generate the larger value first as the
      // minuend, drawing both from the union of both configured ranges so
      // "operand2 range" still constrains how big the subtracted amount is.
      var hi = randInt(rng, Math.max(range1.min, range2.min), Math.max(range1.max, range2.max));
      var lo = randInt(rng, range2.min, Math.min(range2.max, hi));
      a = hi; b = lo;
      answer = a - b;
    } else if (op === 'multiply') {
      a = randInt(rng, range1.min, range1.max);
      b = randInt(rng, range2.min, range2.max);
      answer = a * b;
    } else if (op === 'divide') {
      // Build from the answer up so division always comes out even.
      var divisor = randInt(rng, Math.max(1, range2.min), Math.max(1, range2.max));
      var quotient = randInt(rng, range1.min, range1.max);
      a = divisor * quotient;
      b = divisor;
      answer = quotient;
    } else if (op === 'integer') {
      return makeIntegerProblem(range1, range2, rng);
    } else if (op === 'decimal') {
      return makeDecimalProblem(range1, range2, rng);
    } else if (op === 'fraction') {
      return makeFractionProblem(rng);
    } else if (op === 'percent') {
      return makePercentProblem(rng);
    } else if (op === 'ooo') {
      return makeOrderOfOpsProblem(rng);
    } else if (op === 'fracmuldiv') {
      return makeFractionMulDivProblem(rng, typeOpts);
    } else if (op === 'exponent') {
      return makeExponentProblem(range1, range2, rng, typeOpts);
    } else if (op === 'equation') {
      return makeEquationProblem(range1, range2, rng, typeOpts);
    } else if (op === 'twostep') {
      return makeTwoStepProblem(range1, range2, rng);
    } else if (op === 'distribute') {
      return makeDistributeProblem(range1, range2, rng);
    } else if (op === 'evaluate') {
      return makeEvaluateProblem(range1, range2, rng);
    } else if (op === 'intdiv') {
      return makeIntDivProblem(range1, range2, rng);
    } else if (op === 'scinot') {
      return makeSciNotProblem(rng);
    } else if (op === 'unitrate') {
      return makeUnitRateProblem(range1, range2, rng);
    } else if (op === 'sqrt') {
      return makeSqrtProblem(range1, rng);
    } else if (op === 'liketerms') {
      return makeLikeTermsProblem(rng, typeOpts);
    } else if (op === 'multistep') {
      return makeMultiStepProblem(rng, typeOpts);
    } else if (op === 'ineq') {
      return makeInequalityProblem(rng, typeOpts);
    } else if (op === 'fnotation') {
      return makeFunctionNotationProblem(rng, typeOpts);
    } else if (op === 'binomials') {
      return makeBinomialProblem(rng, typeOpts);
    } else if (op === 'factor') {
      return makeFactorProblem(rng, typeOpts);
    } else if (op === 'exprules') {
      return makeExponentRulesProblem(rng, typeOpts);
    } else if (op === 'slope2pt') {
      return makeSlopeProblem(rng, typeOpts);
    } else {
      throw new Error('Unknown operation: ' + op);
    }
    return { a: a, b: b, op: op, symbol: SYMBOL[op], answer: answer };
  }

  function problemKey(p) {
    if (p.dedupe) return p.dedupe;
    if (p.expr) return p.expr;
    return (p.aText != null ? p.aText : p.a) + p.op + (p.bText != null ? p.bText : p.b);
  }

  /* ---------- helpers for the non-integer types ---------- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = b; b = a % b; a = t; } return a || 1; }

  /** A reduced fraction as the string a teacher would write on a key:
      whole numbers plain, improper fractions as mixed numbers. */
  function fractionText(num, den) {
    if (num === 0) return '0';
    var g = gcd(num, den);
    num /= g; den /= g;
    if (den === 1) return String(num);
    var whole = Math.trunc(num / den);
    var rem = Math.abs(num % den);
    if (whole === 0) return num + '/' + den;
    return whole + ' ' + rem + '/' + den;
  }

  /** Round to `places` decimals and drop a trailing ".0" so an answer that
      happens to land on a whole number prints as one. */
  function decimalText(value, places) {
    var f = Math.pow(10, places);
    var v = Math.round(value * f) / f;
    return String(v);
  }

  var FRACTION_DENOMS = [2, 3, 4, 5, 6, 8, 10, 12];
  var PERCENTS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80];

  /** Signed whole numbers. Negative operands are parenthesised on the right
      of the operator, the way they are written on a worksheet: 5 − (−3). */
  function makeIntegerProblem(range1, range2, rng) {
    var op = pick(rng, ['add', 'subtract', 'multiply']);
    var mag1 = randInt(rng, Math.max(1, range1.min), Math.max(1, range1.max));
    var mag2 = randInt(rng, Math.max(1, range2.min), Math.max(1, range2.max));
    var a = rng() < 0.5 ? -mag1 : mag1;
    var b = rng() < 0.5 ? -mag2 : mag2;
    var answer = op === 'add' ? a + b : op === 'subtract' ? a - b : a * b;
    return {
      a: a, b: b, op: op, symbol: SYMBOL[op], answer: answer,
      aText: String(a), bText: b < 0 ? '(' + b + ')' : String(b), answerText: String(answer),
      vertical: false
    };
  }

  /** One-decimal-place operands. Add and subtract keep one place; multiply
      pairs a decimal with a whole number so the answer stays at one place
      rather than drifting to two. Everything is computed in tenths and
      divided at the end, so no answer arrives with float noise on it. */
  function makeDecimalProblem(range1, range2, rng) {
    var op = pick(rng, ['add', 'subtract', 'multiply']);
    var aT = randInt(rng, Math.max(1, range1.min) * 10, Math.max(1, range1.max) * 10);
    var a = aT / 10, b, answerT;
    if (op === 'multiply') {
      b = randInt(rng, Math.max(2, range2.min), Math.max(2, range2.max));
      answerT = aT * b;
    } else {
      var bT = randInt(rng, Math.max(1, range2.min) * 10, Math.max(1, range2.max) * 10);
      if (op === 'subtract' && bT > aT) { var swap = aT; aT = bT; bT = swap; a = aT / 10; }
      b = bT / 10;
      answerT = op === 'add' ? aT + bT : aT - bT;
    }
    var answer = answerT / 10;
    return {
      a: a, b: b, op: op, symbol: SYMBOL[op], answer: answer,
      aText: decimalText(a, 1), bText: op === 'multiply' ? String(b) : decimalText(b, 1),
      answerText: decimalText(answer, 1), vertical: false
    };
  }

  /** Proper fractions, added or subtracted, answer reduced. Subtraction is
      ordered so the result is never negative — the same rule the whole-number
      subtraction above follows. */
  function makeFractionProblem(rng) {
    var op = rng() < 0.5 ? 'add' : 'subtract';
    var d1 = pick(rng, FRACTION_DENOMS), d2 = pick(rng, FRACTION_DENOMS);
    var n1 = randInt(rng, 1, d1 - 1), n2 = randInt(rng, 1, d2 - 1);
    var lhs = n1 * d2, rhs = n2 * d1, den = d1 * d2;
    if (op === 'subtract' && rhs > lhs) {
      var tn = n1, td = d1; n1 = n2; d1 = d2; n2 = tn; d2 = td;
      lhs = n1 * d2; rhs = n2 * d1;
    }
    var num = op === 'add' ? lhs + rhs : lhs - rhs;
    return {
      a: n1 / d1, b: n2 / d2, op: op, symbol: SYMBOL[op], answer: num / den,
      aText: n1 + '/' + d1, bText: n2 + '/' + d2, answerText: fractionText(num, den),
      vertical: false
    };
  }

  /** "20% of 60". The base is a multiple of 20 so every percent on the list
      lands on a whole number — a fluency drill should be about the percent,
      not about long division. */
  function makePercentProblem(rng) {
    var pct = pick(rng, PERCENTS);
    var base = randInt(rng, 1, 10) * 20;
    var answer = pct * base / 100;
    return {
      a: pct, b: base, op: 'percent', symbol: 'of', answer: answer,
      aText: pct + '%', bText: String(base), answerText: String(answer),
      vertical: false
    };
  }

  /** Three-term expressions where the order matters: a + b × c, (a + b) × c,
      a × b − c, a + b ÷ c. Numbers are kept small and the division case is
      built from its quotient, so every answer is a whole number and the
      problem is about precedence rather than arithmetic. */
  function makeOrderOfOpsProblem(rng) {
    var shape = pick(rng, ['mulThenAdd', 'parenAdd', 'mulThenSub', 'divThenAdd']);
    var a, b, c, expr, answer;
    if (shape === 'mulThenAdd') {
      a = randInt(rng, 1, 12); b = randInt(rng, 2, 9); c = randInt(rng, 2, 9);
      expr = a + ' + ' + b + ' × ' + c; answer = a + b * c;
    } else if (shape === 'parenAdd') {
      a = randInt(rng, 1, 9); b = randInt(rng, 1, 9); c = randInt(rng, 2, 9);
      expr = '(' + a + ' + ' + b + ') × ' + c; answer = (a + b) * c;
    } else if (shape === 'mulThenSub') {
      b = randInt(rng, 2, 9); c = randInt(rng, 2, 9);
      /* Drawn from below the product, not from a fixed 1-12: 2 × 2 − 9 is a
         negative answer on a sheet whose other four types are non-negative. */
      a = randInt(rng, 1, Math.min(12, b * c));
      expr = b + ' × ' + c + ' − ' + a; answer = b * c - a;
    } else {
      c = randInt(rng, 2, 9);
      var q = randInt(rng, 2, 9);
      b = c * q;
      a = randInt(rng, 1, 12);
      expr = a + ' + ' + b + ' ÷ ' + c; answer = a + q;
    }
    return {
      a: a, b: b, op: 'ooo', symbol: '', answer: answer,
      expr: expr, answerText: String(answer), vertical: false
    };
  }

  /* ---------- fraction multiplication and division ----------
     Operands are held as exact integer pairs (n over d), never as floats, so
     the product or quotient is reduced by gcd on integers and the answer text
     comes from the same fractionText() the addition drill uses: whole numbers
     plain, improper results as mixed numbers. */

  /** One operand: { n, d, text }, n/d its exact value (improper when mixed). */
  function fractionOperand(rng, kind) {
    if (kind === 'whole') {
      var w = randInt(rng, 2, 9);
      return { n: w, d: 1, text: String(w) };
    }
    /* Operands are in lowest terms (4/8 would be a reduction exercise of its
       own), so the numerator is redrawn until it shares no factor with d. */
    var d = pick(rng, FRACTION_DENOMS), n;
    do { n = randInt(rng, 1, d - 1); } while (gcd(n, d) !== 1);
    if (kind === 'mixed') {
      var whole = randInt(rng, 1, 3);
      return { n: whole * d + n, d: d, text: whole + ' ' + n + '/' + d };
    }
    return { n: n, d: d, text: n + '/' + d };
  }

  /** opts.fracOp 'both' | 'multiply' | 'divide'; opts.fracMixed lets an operand
      be a mixed number; opts.fracWhole lets one (never both) be a whole-number
      factor. Every operand is at least 1/12 and never zero, so a divisor is
      never zero. */
  function makeFractionMulDivProblem(rng, opts) {
    var op = opts.fracOp === 'multiply' ? 'multiply'
      : opts.fracOp === 'divide' ? 'divide'
      : (rng() < 0.5 ? 'multiply' : 'divide');
    var kinds = ['proper', 'proper'];
    if (opts.fracMixed === true) {
      if (rng() < 0.5) kinds[0] = 'mixed';
      if (rng() < 0.5) kinds[1] = 'mixed';
    }
    if (opts.fracWhole === true && rng() < 0.4) kinds[rng() < 0.5 ? 0 : 1] = 'whole';
    var x = fractionOperand(rng, kinds[0]), y = fractionOperand(rng, kinds[1]);
    var num = op === 'multiply' ? x.n * y.n : x.n * y.d;
    var den = op === 'multiply' ? x.d * y.d : x.d * y.n;
    return {
      a: x.n / x.d, b: y.n / y.d, op: op, symbol: SYMBOL[op], answer: num / den,
      aText: x.text, bText: y.text, answerText: fractionText(num, den),
      vertical: false, wrap: true
    };
  }

  /* ---------- exponents ----------
     The largest answer a sheet will print. A teacher's bounds that would go
     past it lose the exponents (then the bases) that do not fit. */
  var MAX_POWER_RESULT = 1000000;

  function toInt(v, fallback) {
    var n = parseInt(v, 10);
    return isFinite(n) ? n : fallback;
  }

  /** b to the e as an exact integer, or -1 if it is past MAX_POWER_RESULT. */
  function powerWithinCap(b, e) {
    var r = 1;
    for (var i = 0; i < e; i++) { r *= b; if (r > MAX_POWER_RESULT) return -1; }
    return r;
  }

  function powerSpeech(b, e) {
    return b + (e === 2 ? ' squared' : e === 3 ? ' cubed' : ' to the power of ' + e);
  }

  /** Base from the operand 1 range, exponent from the operand 2 range.
      opts.expPreset 'custom' | 'squares' (exponent 2) | 'cubes' (exponent 3) |
      'tens' (base 10, exponent from the range). Exponents under 2 only appear
      when opts.expAllowLow is true (then 0 and 1 join the range). */
  function makeExponentProblem(range1, range2, rng, opts) {
    var preset = opts.expPreset === 'squares' || opts.expPreset === 'cubes' || opts.expPreset === 'tens' ? opts.expPreset : 'custom';
    var bLo = Math.max(1, toInt(range1.min, 2)), bHi = Math.min(999, Math.max(bLo, toInt(range1.max, bLo)));
    var eLo = Math.max(0, toInt(range2.min, 2)), eHi = Math.min(999, Math.max(eLo, toInt(range2.max, eLo)));
    var allowLow = opts.expAllowLow === true;
    if (preset === 'tens') { bLo = 10; bHi = 10; }
    var exps = [], e;
    if (preset === 'squares') exps = [2];
    else if (preset === 'cubes') exps = [3];
    else {
      for (e = eLo; e <= eHi; e++) if (e >= 2) exps.push(e);
      if (allowLow) exps = [0, 1].concat(exps.filter(function (v) { return v >= 2; }));
    }
    /* An exponent range wholly under 2, with the low powers not asked for, has
       nothing left: the sheet uses squares rather than going under 2. */
    if (!exps.length) exps = [2];
    var fitting = exps.filter(function (v) { return powerWithinCap(bLo, v) > 0; });
    if (!fitting.length) {
      /* Nothing in the teacher's bounds fits under the cap: keep the smallest
         exponent and lower the base instead of printing a huge answer. */
      fitting = [exps[0]];
      bLo = 1;
    }
    e = pick(rng, fitting);
    var hi = bHi;
    while (hi > bLo && powerWithinCap(hi, e) < 0) hi--;
    var b = randInt(rng, bLo, hi);
    var answer = powerWithinCap(b, e);
    return {
      a: b, b: e, op: 'exponent', symbol: '^', answer: answer,
      expr: b + '^' + e, html: b + '<sup>' + e + '</sup>', speak: powerSpeech(b, e),
      answerText: String(answer), vertical: false, wrap: true
    };
  }

  /* ---------- one-step equations ----------
     The unknown is isolated in one step. Built from the answer up, so a
     solution is a whole number unless the teacher asks for fractions (and then
     only in a x = b, where a does not divide b). Operand 1 range: the size of
     x (for x ÷ a, of the number on the right). Operand 2 range: the size of
     the number a in the equation (at least 2 for a x and x ÷ a). */
  function makeEquationProblem(range1, range2, rng, opts) {
    var forms = opts.eqForms === 'addsub' ? ['add', 'sub']
      : opts.eqForms === 'muldiv' ? ['mul', 'div'] : ['add', 'sub', 'mul', 'div'];
    var form = pick(rng, forms);
    var negatives = opts.eqNegatives === true, fractions = opts.eqFractions === true;
    var small = form === 'add' || form === 'sub';
    var xLo = Math.max(1, toInt(range1.min, 1)), xHi = Math.max(xLo, toInt(range1.max, xLo));
    var aLo = Math.max(small ? 1 : 2, toInt(range2.min, 1)), aHi = Math.max(aLo, toInt(range2.max, aLo));
    var neg = negatives && rng() < 0.5;
    var sign = neg ? -1 : 1;
    var x, a, b, expr, answerText;
    if (form === 'add') {
      x = sign * randInt(rng, xLo, xHi); a = randInt(rng, aLo, aHi); b = x + a;
      expr = 'x + ' + a + ' = ' + b;
    } else if (form === 'sub') {
      if (negatives) {
        x = sign * randInt(rng, xLo, xHi); a = randInt(rng, aLo, aHi);
      } else {
        /* b stays positive: a is drawn below the top of x's range, x above a. */
        a = randInt(rng, aLo, Math.max(aLo, Math.min(aHi, xHi - 1)));
        x = randInt(rng, Math.max(xLo, a + 1), Math.max(xHi, a + 1));
      }
      b = x - a;
      expr = 'x − ' + a + ' = ' + b;
    } else if (form === 'mul') {
      a = randInt(rng, aLo, aHi);
      if (fractions && rng() < 0.5) {
        var q = randInt(rng, 0, xHi - 1), r = randInt(rng, 1, a - 1);
        b = sign * (a * q + r);
        answerText = fractionText(b, a); x = b / a;
      } else {
        x = sign * randInt(rng, xLo, xHi); b = a * x;
      }
      expr = a + 'x = ' + b;
    } else {
      a = randInt(rng, aLo, aHi);
      b = sign * randInt(rng, xLo, xHi); x = a * b;
      expr = 'x ÷ ' + a + ' = ' + b;
    }
    if (answerText == null) answerText = String(x);
    return {
      a: a, b: b, op: 'equation', form: form, symbol: '', answer: x,
      expr: expr, line: expr + '  x = _____',
      answerText: answerText, keyText: 'x = ' + answerText, vertical: false, wrap: true
    };
  }

  /* ---------- grades 6-8: seven more types (2026-12-04, M03) ----------
     Every one is built from the answer up, so the answer is exact and whole
     (or, for scientific notation, a string made from digits, never a float).
     A range that comes in below a type's floor is raised to it. */
  function rangeOf(range, lo, fallLo, fallHi) {
    var a = Math.max(lo, toInt(range && range.min, fallLo));
    var b = Math.max(a, toInt(range && range.max, fallHi));
    return { lo: a, hi: b };
  }

  /** Two-step equations: ax + b = c, ax − b = c, x ÷ a + b = c, x ÷ a − b = c.
      x is positive and c stays positive. Operand 1: the size of x (for x ÷ a,
      of the quotient x/a, at least 2). Operand 2: a, at least 2. b is 1-20. */
  function makeTwoStepProblem(range1, range2, rng) {
    var form = pick(rng, ['mul+', 'mul-', 'div+', 'div-']);
    var xr = rangeOf(range1, 1, 1, 12), ar = rangeOf(range2, 2, 2, 9);
    var a = randInt(rng, ar.lo, ar.hi), x, b, c, expr;
    if (form === 'mul+' || form === 'mul-') {
      x = randInt(rng, xr.lo, xr.hi);
      if (form === 'mul+') {
        b = randInt(rng, 1, 20); c = a * x + b;
        expr = a + 'x + ' + b + ' = ' + c;
      } else {
        b = randInt(rng, 1, Math.min(20, a * x - 1)); c = a * x - b;
        expr = a + 'x − ' + b + ' = ' + c;
      }
    } else {
      var q = randInt(rng, Math.max(2, xr.lo), Math.max(2, xr.hi));
      x = a * q;
      if (form === 'div+') {
        b = randInt(rng, 1, 20); c = q + b;
        expr = 'x ÷ ' + a + ' + ' + b + ' = ' + c;
      } else {
        b = randInt(rng, 1, Math.min(20, q - 1)); c = q - b;
        expr = 'x ÷ ' + a + ' − ' + b + ' = ' + c;
      }
    }
    return {
      a: a, b: b, op: 'twostep', form: form, symbol: '', answer: x,
      expr: expr, line: expr + '  x = _____',
      answerText: String(x), keyText: 'x = ' + x, vertical: false, wrap: true
    };
  }

  /** "bx", with a coefficient of 1 written as plain x. */
  function termX(coef) { return (coef === 1 ? '' : String(coef)) + 'x'; }

  /** Distributive property: Expand a(bx ± c). Operand 1: a (2 or more).
      Operand 2: c (1 or more). b is 1-5. */
  function makeDistributeProblem(range1, range2, rng) {
    var ar = rangeOf(range1, 2, 2, 9), cr = rangeOf(range2, 1, 1, 12);
    var a = randInt(rng, ar.lo, ar.hi);
    var bx = randInt(rng, 1, 5);
    var c = randInt(rng, cr.lo, cr.hi);
    var plus = rng() < 0.5;
    var sym = plus ? ' + ' : ' − ';
    var expr = a + '(' + termX(bx) + sym + c + ')';
    var answerText = termX(a * bx) + sym + (a * c);
    return {
      a: a, b: c, op: 'distribute', symbol: '', answer: answerText,
      expr: expr, line: 'Expand: ' + expr + ' = _____',
      answerText: answerText, vertical: false, wrap: true
    };
  }

  /** Evaluating expressions: ax + b, ax − b, ax² + b (x 2-6), ax + by.
      Operand 1: x. Operand 2: a (2 or more). b and y are 1-9; the result is
      always positive. */
  function makeEvaluateProblem(range1, range2, rng) {
    var form = pick(rng, ['plus', 'minus', 'square', 'twovar']);
    var xr = rangeOf(range1, 1, 1, 9), ar = rangeOf(range2, 2, 2, 9);
    var a = randInt(rng, ar.lo, ar.hi), x, b, y, value, expr, given;
    if (form === 'square') {
      /* x² for x = 1 teaches nothing, so 2-6 unless the range allows only 1. */
      var hi = Math.min(6, xr.hi);
      x = randInt(rng, Math.min(Math.max(2, xr.lo), hi), hi);
    } else {
      x = randInt(rng, xr.lo, xr.hi);
    }
    if (form === 'plus') {
      b = randInt(rng, 1, 9); value = a * x + b; expr = a + 'x + ' + b;
    } else if (form === 'minus') {
      b = randInt(rng, 1, Math.min(9, a * x - 1)); value = a * x - b; expr = a + 'x − ' + b;
    } else if (form === 'square') {
      b = randInt(rng, 1, 9); value = a * x * x + b; expr = a + 'x² + ' + b;
    } else {
      b = randInt(rng, 1, 9); y = randInt(rng, 1, 9);
      value = a * x + b * y; expr = a + 'x + ' + termY(b);
    }
    given = 'x = ' + x + (form === 'twovar' ? ', y = ' + y : '');
    return {
      a: a, b: b, op: 'evaluate', form: form, symbol: '', answer: value,
      expr: expr + ' | ' + given, line: 'Evaluate ' + expr + ' for ' + given + ':  _____',
      answerText: String(value), vertical: false, wrap: true
    };
  }
  function termY(coef) { return (coef === 1 ? '' : String(coef)) + 'y'; }

  /** Integer division: dividend ÷ divisor with either sign, always exact.
      Operand 1: the size of the quotient. Operand 2: the size of the divisor.
      Both at least 2. A negative divisor is parenthesised, as the integer
      drill writes a negative right-hand operand. Not 'divide', so isTrivial
      and the stacked layout never treat it as a fact. */
  function makeIntDivProblem(range1, range2, rng) {
    var qr = rangeOf(range1, 2, 2, 12), dr = rangeOf(range2, 2, 2, 12);
    var q = randInt(rng, qr.lo, qr.hi), d = randInt(rng, dr.lo, dr.hi);
    if (rng() < 0.5) q = -q;
    if (rng() < 0.5) d = -d;
    var n = d * q;
    return {
      a: n, b: d, op: 'intdiv', symbol: '÷', answer: q,
      aText: String(n), bText: d < 0 ? '(' + d + ')' : String(d), answerText: String(q),
      vertical: false
    };
  }

  var SUPERSCRIPT = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function superscript(n) {
    return String(n).split('').map(function (ch) { return SUPERSCRIPT[ch]; }).join('');
  }
  /** Thousands separators on a whole-number digit string. */
  function withCommas(digits) { return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /** Scientific notation, both ways. The mantissa is mt/10 for mt in 10-99
      (".0" dropped); the exponent is 1-8, or -1 to -6 one time in three. The
      standard form is built from mt's digits as a string, never a float. */
  function makeSciNotProblem(rng) {
    var mt = randInt(rng, 10, 99);
    var n = rng() < 1 / 3 ? -randInt(rng, 1, 6) : randInt(rng, 1, 8);
    var toSci = rng() < 0.5;
    var mant = mt % 10 === 0 ? String(mt / 10) : Math.floor(mt / 10) + '.' + (mt % 10);
    var sci = mant + ' × 10' + superscript(n);
    var std;
    if (n >= 1) {
      std = withCommas(String(mt) + new Array(n).join('0'));
    } else {
      std = ('0.' + new Array(-n).join('0') + String(mt)).replace(/0+$/, '');
    }
    var shown = toSci ? std : sci, answerText = toSci ? sci : std;
    return {
      a: mt, b: n, op: 'scinot', form: toSci ? 'toSci' : 'toStd', symbol: '', answer: answerText,
      expr: (toSci ? 'sci:' : 'std:') + shown,
      line: (toSci ? 'Write in scientific notation: ' : 'Write in standard form: ') + shown + '  _____',
      answerText: answerText, vertical: false, wrap: true
    };
  }

  /* Unit-rate contexts: dollars for some number of a thing, or `what` in/at/for
     some number of units. Rates of 2-12 are believable for each. */
  var RATE_CONTEXTS = [
    { money: true, unit: 'pound', units: 'pounds' },
    { money: true, unit: 'ticket', units: 'tickets' },
    { money: true, unit: 'notebook', units: 'notebooks' },
    { what: 'miles', unit: 'hour', units: 'hours', verb: 'in' },
    { what: 'pages', unit: 'day', units: 'days', verb: 'in' },
    { what: 'points', unit: 'game', units: 'games', verb: 'in' },
    { what: 'students', unit: 'table', units: 'tables', verb: 'at' },
    { what: 'pencils', unit: 'pack', units: 'packs', verb: 'in' }
  ];

  /** Unit rate (half) and proportions (half). Unit rate: operand 1 is the
      rate, operand 2 the quantity (both 2 or more). Proportion: n/d = x/D
      with D = d·m, x = n·m; the unknown is the top or the bottom. */
  function makeUnitRateProblem(range1, range2, rng) {
    if (rng() < 0.5) {
      var ctx = pick(rng, RATE_CONTEXTS);
      var ur = rangeOf(range1, 2, 2, 12), kr = rangeOf(range2, 2, 2, 12);
      var u = randInt(rng, ur.lo, ur.hi), k = randInt(rng, kr.lo, kr.hi);
      var total = u * k, line, keyText;
      if (ctx.money) {
        line = '$' + total + ' for ' + k + ' ' + ctx.units + ' = $_____ per ' + ctx.unit;
        keyText = '$' + u;
      } else {
        line = total + ' ' + ctx.what + ' ' + ctx.verb + ' ' + k + ' ' + ctx.units + ' = _____ ' + ctx.what + ' per ' + ctx.unit;
        keyText = String(u);
      }
      return {
        a: total, b: k, op: 'unitrate', form: 'rate', symbol: '', answer: u,
        expr: line, line: line,
        answerText: String(u), keyText: keyText, vertical: false, wrap: true
      };
    }
    var d = randInt(rng, 2, 12), n = randInt(rng, 1, 11), m = randInt(rng, 2, 9);
    if (n === d) n = d - 1;
    var top = rng() < 0.5, D = d * m, X = n * m, x, expr;
    if (top) { expr = n + '/' + d + ' = x/' + D; x = X; } else { expr = n + '/' + d + ' = ' + X + '/x'; x = D; }
    return {
      a: n, b: d, op: 'unitrate', form: top ? 'top' : 'bottom', symbol: '', answer: x,
      expr: expr, line: expr + '  x = _____',
      answerText: String(x), keyText: 'x = ' + x, vertical: false, wrap: true
    };
  }

  /** Square roots: two in three exact (√144), one in three between two whole
      numbers (√50 is between 7 and 8). Operand 1: the root, 1 or more. */
  function makeSqrtProblem(range1, rng) {
    var rr = rangeOf(range1, 1, 1, 15);
    var r = randInt(rng, rr.lo, rr.hi);
    if (rng() < 2 / 3) {
      return {
        a: r * r, b: 2, op: 'sqrt', form: 'exact', symbol: '√', answer: r,
        expr: '√' + (r * r), line: '√' + (r * r) + ' = _____',
        answerText: String(r), vertical: false, wrap: true
      };
    }
    var n = randInt(rng, r * r + 1, (r + 1) * (r + 1) - 1);
    var answerText = r + ' and ' + (r + 1);
    return {
      a: n, b: 2, op: 'sqrt', form: 'between', symbol: '√', answer: answerText,
      expr: 'between √' + n, line: 'Between which two whole numbers is √' + n + '?  _____ and _____',
      answerText: answerText, vertical: false, wrap: true
    };
  }

  /* ---------- algebra templates (WM17, 2026-12-23) ----------
     Eight extra choices after Square Roots: combining like terms, multi-step
     equations, one-variable inequalities, function notation, multiplying
     binomials, factoring trinomials, exponent rules and slope from two points.
     Each is built from the answer up, so the key is exact, and each prints the
     form of answer it wants in its own prompt (a real minus sign everywhere, no
     "1x", "0x", "+ -" or "+ 0"). They draw from a per-sheet plan: generateProblems
     deals each category (sign, size, direction, form) out in shuffled blocks, so
     a 30-problem sheet is even from top to bottom and no pattern repeats every
     second line. They ignore the operand ranges, like the fraction types. */

  var MINUS = '−';
  /** A signed whole number with a real minus sign. */
  function sn(n) { return n < 0 ? MINUS + (-n) : String(n); }
  /** A random whole number in lo..hi that is not 0. */
  function nzInt(rng, lo, hi) { var v = 0; while (v === 0) v = randInt(rng, lo, hi); return v; }
  /** Terms { c, v } (v is '', 'x' or 'x²'): "2x − 5". A coefficient of 0 is left out, a
      coefficient of 1 is not written next to a variable, the minus is a real minus. */
  function polyText(terms) {
    var s = '';
    terms.forEach(function (t) {
      if (!t.c) return;
      var mag = Math.abs(t.c), body = (mag === 1 && t.v) ? t.v : mag + t.v;
      s += s ? (t.c < 0 ? ' ' + MINUS + ' ' : ' + ') + body : (t.c < 0 ? MINUS : '') + body;
    });
    return s;
  }
  var INEQ_FLIP = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' };
  var INEQ_DIRS = ['<', '>', '≤', '≥'];

  /* How many categories each dimension of each type's sheet plan has. */
  var ALG_DIMS = {
    liketerms: { shape: 4, sa: 2, sb: 2, big: 2 },
    multistep: { form: 2, xs: 2, an: 2 },
    ineq: { kind: 8, dir: 4, rs: 2 },
    binomials: { form: 3, sg: 4 },
    factor: { kind: 8 },
    exprules: { kind: 9 },
    fnotation: { kind: 5 },
    slope2pt: { kind: 10 }
  };
  function algPlan(op, count, rng) {
    var dims = ALG_DIMS[op], plan = {};
    Object.keys(dims).forEach(function (d) {
      /* Each dimension is its own shuffle, never tied to another and never forced to alternate:
         a block holds every category equally often (twice each for two to four categories, so a run
         of two or three is allowed) and the blocks are shuffled whole. */
      var n = dims[d], out = [], per = n <= 4 ? 2 : 1;
      while (out.length < count) {
        var block = [];
        for (var r = 0; r < per; r++) for (var i = 0; i < n; i++) block.push(i);
        out = out.concat(shuffleWithRng(block, rng));
      }
      plan[d] = out.slice(0, count);
    });
    return plan;
  }
  /** Draw candidates until one has the categories the sheet plan asks for in this slot
      (`draw(rng, want)` returns { p: problem, feat: { dim: category } }). */
  function planned(ctx, op, rng, draw) {
    var want = {}, d;
    if (ctx && ctx.plan && ctx.plan[op]) for (d in ctx.plan[op]) want[d] = ctx.plan[op][d][ctx.slot];
    var c = null;
    for (var t = 0; t < 400; t++) {
      c = draw(rng, want);
      var good = true;
      for (d in want) if (c.feat[d] !== undefined && c.feat[d] !== want[d]) { good = false; break; }
      if (good) break;
    }
    c.p.feat = c.feat;
    /* wrong answers for the self-check mazes: never empty, never the answer itself, never twice */
    var seenD = {}; seenD[c.p.answerText] = true;
    c.p.decoys = (c.p.decoys || []).filter(function (v) { v = String(v); if (!v || seenD[v]) return false; seenD[v] = true; return true; });
    return c.p;
  }
  function wantOr(want, dim, rng, n) { return want[dim] !== undefined ? want[dim] : randInt(rng, 0, n - 1); }
  /** The problem object the page and the self-check formats read. */
  function algProblem(op, form, expr, line, answerText, keyText, a, b, short) {
    return {
      a: a, b: b, op: op, form: form, symbol: '', answer: answerText,
      expr: expr, line: line, answerText: answerText, keyText: keyText, vertical: false, wrap: true, across: true,
      /* `line` is the whole prompt, ready to read on its own. When the sheet carries the same
         directions for every problem (`directions`, printed once above the problems), the page
         prints only `short`, so a long instruction is not repeated thirty times. */
      short: short, directions: ALG_DIRECTIONS[op]
    };
  }
  /** The prompt as pieces, so the page never breaks a line inside an expression or a point and moves the
      blank, whole, to the next line when it does not fit: [kind, text], kind 't' (may break), 'x' (never
      breaks) or 'b' (the blank with what leads into it, never breaks). Joined, the pieces are `short`
      (or `line` when there is no `short`). */
  function pT(s) { return ['t', s]; }
  function pX(s) { return ['x', s]; }
  function pB(s) { return ['b', s]; }
  var ALG_DIRECTIONS = {
    liketerms: 'Simplify each expression. Write the x term first, then the number (ax + b).',
    multistep: 'Solve each equation for x. Every answer is an integer.',
    ineq: 'Solve each inequality. Write the answer as an inequality with x first (the sign and the number).',
    binomials: 'Multiply. Write each product in standard form (the x\u00b2 term, then the x term, then the number).',
    factor: 'Factor each expression into two binomials. Either order is fine; write a repeated factor twice.',
    exprules: 'Simplify each expression. Use positive exponents only, and write x\u00b9 as x.',
    fnotation: '',
    slope2pt: 'Find the slope of the line through each pair of points. Give an integer or a fraction in lowest terms (no mixed numbers).'
  };

  /** Combining like terms: "Simplify (x term first): 4x + 3 − 2x + 7" → "2x + 10". 3-4 terms with
      coefficients of 1-9 either sign; both the x term and the constant of the answer are not 0. */
  var LT_SHAPES = [['x', 'c', 'x', 'c'], ['x', 'x', 'c'], ['x', 'c', 'c'], ['x', 'x', 'x', 'c']];
  function makeLikeTermsProblem(rng, ctx) {
    return planned(ctx, 'liketerms', rng, function (r, want) {
      var shape = wantOr(want, 'shape', r, 4);
      var kinds, A, B, terms;
      do {
        kinds = shuffleWithRng(LT_SHAPES[shape], r);
        terms = kinds.map(function (k) { return { c: nzInt(r, -9, 9), v: k === 'x' ? 'x' : '' }; });
        A = 0; B = 0;
        terms.forEach(function (t) { if (t.v) A += t.c; else B += t.c; });
      } while (A === 0 || B === 0);
      var expr = polyText(terms), ans = polyText([{ c: A, v: 'x' }, { c: B, v: '' }]);
      var p = algProblem('liketerms', 'shape' + shape, expr, 'Simplify (x term first): ' + expr + ' = _____', ans, ans, A, B, expr + ' = _____');
      p.parts = [pX(expr), pT(' '), pB('= _____')];
      p.decoys = [polyText([{ c: A, v: 'x' }, { c: -B, v: '' }]), polyText([{ c: -A, v: 'x' }, { c: B, v: '' }]), polyText([{ c: A + B, v: 'x' }])];
      return { p: p, feat: { shape: shape, sa: A < 0 ? 1 : 0, sb: B < 0 ? 1 : 0, big: Math.max(Math.abs(A), Math.abs(B)) >= 10 ? 1 : 0 } };
    });
  }

  /** Multi-step equations: a(x + b) + c = d, or ax + b = cx + d with a ≠ c. x is a whole number
      from −12 to 12 (not 0), and the answer is always a whole number. */
  function makeMultiStepProblem(rng, ctx) {
    return planned(ctx, 'multistep', rng, function (r, want) {
      var form = wantOr(want, 'form', r, 2), xs = wantOr(want, 'xs', r, 2);
      var an = wantOr(want, 'an', r, 2);
      var x = randInt(r, 1, 12);
      if (xs) x = -x;
      var expr, a, b, c, d;
      if (form === 0) {
        do {
          a = randInt(r, 2, 9); if (an) a = -a;
          b = nzInt(r, -9, 9); c = nzInt(r, -12, 12);
        } while (x + b === 0);
        d = a * (x + b) + c;
        expr = (a < 0 ? MINUS : '') + Math.abs(a) + '(' + polyText([{ c: 1, v: 'x' }, { c: b, v: '' }]) + ') ' + (c < 0 ? MINUS : '+') + ' ' + Math.abs(c) + ' = ' + sn(d);
      } else {
        do {
          a = nzInt(r, 1, 9); if (an) a = -a;
          c = nzInt(r, -9, 9); b = nzInt(r, -12, 12);
          d = (a - c) * x + b;
        } while (a === c || d === 0 || Math.abs(d) > 120);
        expr = polyText([{ c: a, v: 'x' }, { c: b, v: '' }]) + ' = ' + polyText([{ c: c, v: 'x' }, { c: d, v: '' }]);
      }
      var p = algProblem('multistep', 'form' + form, expr, 'Solve: ' + expr + '   x = _____', sn(x), 'x = ' + sn(x), a, b, expr + '   x = _____');
      p.parts = [pX(expr), pT('   '), pB('x = _____')];
      p.decoys = [sn(-x), sn(x + 1), sn(x - 1)];
      return { p: p, feat: { form: form, xs: x < 0 ? 1 : 0, an: a < 0 ? 1 : 0 } };
    });
  }

  /** One-variable inequalities, one and two steps, built from the boundary r so the answer is
      exact: the printed sign is flipped exactly when the coefficient is negative. Key "x < −3". */
  var INEQ_KINDS = ['add', 'mulP', 'mulN', 'twoP', 'twoN', 'twoP', 'twoN', 'mulN'];
  function makeInequalityProblem(rng, ctx) {
    return planned(ctx, 'ineq', rng, function (r, want) {
      var kind = wantOr(want, 'kind', r, 8), form = INEQ_KINDS[kind];
      var dir = INEQ_DIRS[wantOr(want, 'dir', r, 4)], rs = wantOr(want, 'rs', r, 2);
      var rt = nzInt(r, 1, 12); if (rs) rt = -rt;
      var a = 1, b = 0, c, left;
      if (form === 'add') { b = nzInt(r, -12, 12); }
      else if (form === 'mulP') { a = randInt(r, 2, 9); }
      else if (form === 'mulN') { a = -randInt(r, 2, 9); }
      else if (form === 'twoP') { a = randInt(r, 2, 9); b = nzInt(r, -12, 12); }
      else { a = -randInt(r, 2, 9); b = nzInt(r, -12, 12); }
      c = a * rt + b;
      var printed = a < 0 ? INEQ_FLIP[dir] : dir;
      var terms = [{ c: a, v: 'x' }, { c: b, v: '' }];
      if (b && r() < 1 / 3) terms.reverse();
      left = polyText(terms);
      var expr = left + ' ' + printed + ' ' + sn(c);
      var ans = 'x ' + dir + ' ' + sn(rt);
      var p = algProblem('ineq', form, expr, 'Solve: ' + expr + '   x _____', ans, ans, a, b, expr + '   x _____');
      p.parts = [pX(expr), pT('   '), pB('x _____')];
      p.decoys = ['x ' + INEQ_FLIP[dir] + ' ' + sn(rt), 'x ' + dir + ' ' + sn(-rt), 'x ' + INEQ_FLIP[dir] + ' ' + sn(-rt)];
      return { p: p, feat: { kind: kind, dir: INEQ_DIRS.indexOf(dir), rs: rt < 0 ? 1 : 0 } };
    });
  }

  /** Function notation: f(x) = ax + b or ax² + c, "f(3) = _____", or (linear only) "f(x) = 11, x = _____". */
  function makeFunctionNotationProblem(rng, ctx) {
    return planned(ctx, 'fnotation', rng, function (r, want) {
      var kind = wantOr(want, 'kind', r, 5), p, a, b, k, fx;
      if (kind === 3 || kind === 4) {
        a = nzInt(r, -5, 5); b = nzInt(r, -20, 20);
        k = kind === 4 ? -nzInt(r, 1, 6) : nzInt(r, 1, 6);
        fx = polyText([{ c: a, v: 'x²' }, { c: b, v: '' }]);
        var val = a * k * k + b;
        p = algProblem('fnotation', 'quad', 'f(x) = ' + fx + ' | ' + sn(k), 'If f(x) = ' + fx + ', then f(' + sn(k) + ') = _____', sn(val), 'f(' + sn(k) + ') = ' + sn(val), a, b);
        p.parts = [pT('If '), pX('f(x) = ' + fx), pT(', then '), pB('f(' + sn(k) + ') = _____')];
        p.decoys = [sn(-val), sn(a * k + b), sn(val + 1)];
      } else {
        a = nzInt(r, -9, 9); b = nzInt(r, -12, 12);
        fx = polyText([{ c: a, v: 'x' }, { c: b, v: '' }]);
        if (kind === 2) {
          k = nzInt(r, -12, 12);
          var v = a * k + b;
          p = algProblem('fnotation', 'solve', 'f(x) = ' + fx + ' | f(x) = ' + sn(v), 'For f(x) = ' + fx + ', find x when f(x) = ' + sn(v) + ':  x = _____', sn(k), 'x = ' + sn(k), a, b);
          p.parts = [pT('For '), pX('f(x) = ' + fx), pT(', find x when '), pX('f(x) = ' + sn(v)), pT(':  '), pB('x = _____')];
          p.decoys = [sn(-k), sn(k + 1), sn(k - 1)];
        } else {
          k = kind === 1 ? -nzInt(r, 1, 9) : nzInt(r, 1, 9);
          var out = a * k + b;
          p = algProblem('fnotation', 'lin', 'f(x) = ' + fx + ' | ' + sn(k), 'If f(x) = ' + fx + ', then f(' + sn(k) + ') = _____', sn(out), 'f(' + sn(k) + ') = ' + sn(out), a, b);
          p.parts = [pT('If '), pX('f(x) = ' + fx), pT(', then '), pB('f(' + sn(k) + ') = _____')];
          p.decoys = [sn(-out), sn(a * k - b), sn(out + 1)];
        }
      }
      return { p: p, feat: { kind: kind } };
    });
  }

  /** Multiplying binomials: (ax + b)(cx + d), a and c 1-3, b and d not 0 (−9 to 9). The key is the
      product in standard form, ax² + bx + c with an x-term of 0 left out. */
  function makeBinomialProblem(rng, ctx) {
    return planned(ctx, 'binomials', rng, function (r, want) {
      var form = wantOr(want, 'form', r, 3), sg = wantOr(want, 'sg', r, 4);
      var a = 1, c = 1;
      if (form === 1) { if (r() < 0.5) a = randInt(r, 2, 3); else c = randInt(r, 2, 3); }
      else if (form === 2) { a = randInt(r, 2, 3); c = randInt(r, 2, 3); }
      var b = randInt(r, 1, 9), d = randInt(r, 1, 9);
      if (sg & 1) b = -b;
      if (sg & 2) d = -d;
      var f1 = '(' + polyText([{ c: a, v: 'x' }, { c: b, v: '' }]) + ')', f2 = '(' + polyText([{ c: c, v: 'x' }, { c: d, v: '' }]) + ')';
      var swap = r() < 0.5;
      var expr = swap ? f2 + f1 : f1 + f2;
      var ans = polyText([{ c: a * c, v: 'x²' }, { c: a * d + b * c, v: 'x' }, { c: b * d, v: '' }]);
      var p = algProblem('binomials', 'form' + form, expr, 'Multiply (standard form): ' + expr + ' = _____', ans, ans, a * c, b * d, expr + ' = _____');
      p.parts = [pX(expr), pT(' '), pB('= _____')];
      p.dedupe = 'bin:' + (f1 < f2 ? f1 + f2 : f2 + f1);
      p.decoys = [polyText([{ c: a * c, v: 'x²' }, { c: b * d, v: '' }]), polyText([{ c: a * c, v: 'x²' }, { c: a * d + b * c, v: 'x' }, { c: -b * d, v: '' }]),
        polyText([{ c: a * c, v: 'x²' }, { c: -(a * d + b * c), v: 'x' }, { c: b * d, v: '' }])];
      return { p: p, feat: { form: form, sg: sg } };
    });
  }

  /** "(x + 2)" for the factor with root −2; "(x − 5)" for root 5. */
  function factorText(root) { return '(x ' + (root > 0 ? MINUS : '+') + ' ' + Math.abs(root) + ')'; }
  /** Factoring trinomials: x² + bx + c with whole-number roots from −9 to 9 (not 0), a = 1. The key
      writes the factor with the smaller number first, both factors out even for a perfect square. */
  function makeFactorProblem(rng, ctx) {
    return planned(ctx, 'factor', rng, function (r, want) {
      var kind = wantOr(want, 'kind', r, 8), r1, r2;
      if (kind <= 1) { r1 = randInt(r, 1, 9); r2 = randInt(r, 1, 9); }
      else if (kind <= 3) { r1 = -randInt(r, 1, 9); r2 = -randInt(r, 1, 9); }
      else if (kind <= 5) { r1 = randInt(r, 1, 9); r2 = -randInt(r, 1, 9); }
      else if (kind === 6) { r1 = nzInt(r, -9, 9); r2 = r1; }
      else { r1 = randInt(r, 1, 9); r2 = -r1; }
      if (kind !== 6 && kind !== 7 && r1 === r2) r2 = r2 > 0 ? (r2 === 9 ? 8 : r2 + 1) : (r2 === -9 ? -8 : r2 - 1);
      var b = -(r1 + r2), c = r1 * r2;
      var shown = polyText([{ c: 1, v: 'x²' }, { c: b, v: 'x' }, { c: c, v: '' }]);
      var lo = Math.max(r1, r2), hi = Math.min(r1, r2); // factor (x + k): the smaller k first, k = −root
      var ans = factorText(lo) + factorText(hi);
      var p = algProblem('factor', kind === 6 ? 'square' : kind === 7 ? 'diff' : 'trinomial', shown, 'Factor into two binomials (either order; write a repeated factor twice): ' + shown + ' = _____', ans, ans, b, c, shown + ' = _____');
      p.parts = [pX(shown), pT(' '), pB('= _____')];
      /* wrong factor pairs only: the right roots in the other order are the same answer */
      p.decoys = [[-lo, -hi], [lo, -hi], [-lo, hi], [lo + 1, hi], [lo, hi - 1]].filter(function (q) {
        return !(Math.max(q[0], q[1]) === lo && Math.min(q[0], q[1]) === hi);
      }).map(function (q) { return factorText(Math.max(q[0], q[1])) + factorText(Math.min(q[0], q[1])); });
      return { p: p, feat: { kind: kind } };
    });
  }

  /** x raised to an exponent, written with Unicode superscripts ("x" alone for 1). */
  function xPow(n) { return n === 1 ? 'x' : 'x' + superscript(n); }
  /** The answer of x^n written with positive exponents only. */
  function posPowerText(n) { return n === 0 ? '1' : n > 0 ? xPow(n) : '1/' + xPow(-n); }
  /** Exponent rules: product, quotient and power rules, with zero and negative exponents about one
      problem in three. Every answer has positive exponents only; "Assume x is not 0." is printed once. */
  function makeExponentRulesProblem(rng, ctx) {
    return planned(ctx, 'exprules', rng, function (r, want) {
      var kind = wantOr(want, 'kind', r, 9), expr, n, a, b;
      if (kind <= 1) { a = randInt(r, 2, 9); b = randInt(r, 2, 9); n = a + b; expr = xPow(a) + ' · ' + xPow(b); }
      else if (kind <= 3) { b = randInt(r, 2, 8); a = randInt(r, b + 1, 12); n = a - b; expr = xPow(a) + ' ÷ ' + xPow(b); }
      else if (kind <= 5) { a = randInt(r, 2, 5); b = randInt(r, 2, 5); n = a * b; expr = '(' + xPow(a) + ')' + superscript(b); }
      else if (kind === 6) {
        var z = randInt(r, 0, 2);
        a = randInt(r, 2, 9); n = 0;
        expr = z === 0 ? 'x⁰' : z === 1 ? '(' + xPow(a) + ')⁰' : xPow(a) + ' ÷ ' + xPow(a);
      }
      else if (kind === 7) { a = randInt(r, 1, 9); n = -a; expr = 'x' + superscript(-a); }
      else {
        if (r() < 0.5) { a = randInt(r, 2, 9); b = randInt(r, a + 1, 12); n = a - b; expr = xPow(a) + ' ÷ ' + xPow(b); }
        else { a = randInt(r, 2, 9); b = randInt(r, 1, 9); n = b - a; if (n === 0) { b++; n++; } expr = 'x' + superscript(-a) + ' · ' + xPow(b); }
      }
      var ans = posPowerText(n);
      var p = algProblem('exprules', kind <= 1 ? 'product' : kind <= 3 ? 'quotient' : kind <= 5 ? 'power' : kind === 6 ? 'zero' : kind === 7 ? 'negative' : 'mixedneg',
        expr, 'Simplify (positive exponents only): ' + expr + ' = _____', ans, ans, a, b, expr + ' = _____');
      p.parts = [pX(expr), pT(' '), pB('= _____')];
      p.note = 'Assume x is not 0.';
      if (kind <= 1) p.dedupe = 'prod:' + Math.min(a, b) + ',' + Math.max(a, b);
      p.decoys = [n === 0 ? 'x' : posPowerText(-n), posPowerText(n + 1), posPowerText(n - 1 === 0 ? 2 : n - 1)];
      return { p: p, feat: { kind: kind } };
    });
  }

  /** The reduced slope dy/dx as text: a whole number, or "−3/4" (never a mixed number). */
  function slopeText(dy, dx) {
    var g = gcd(dy, dx), n = dy / g, d = dx / g;
    if (d < 0) { n = -n; d = -d; }
    return d === 1 ? sn(n) : sn(n) + '/' + d;
  }
  var SLOPE_KINDS = ['int+', 'int-', 'frac+', 'frac-', 'int+', 'int-', 'frac+', 'frac-', 'frac+', 'zero'];
  /** Slope from two points in −9..9 with x₁ ≠ x₂: a whole number, or a fraction in simplest form; a
      slope of 0 turns up one problem in ten. A slope is never undefined. */
  function makeSlopeProblem(rng, ctx) {
    return planned(ctx, 'slope2pt', rng, function (r, want) {
      var kind = wantOr(want, 'kind', r, 10), k = SLOPE_KINDS[kind], x1, y1, x2, y2, dx, dy, tries = 0;
      do {
        x1 = randInt(r, -9, 9); y1 = randInt(r, -9, 9); x2 = randInt(r, -9, 9); y2 = randInt(r, -9, 9);
        if (k === 'zero') y2 = y1;
        dx = x2 - x1; dy = y2 - y1; tries++;
      } while (tries < 500 && !(dx !== 0 && (k === 'zero' ? dy === 0
        : dy !== 0 && ((dy < 0) !== (dx < 0)) === (k.charAt(k.length - 1) === '-') && ((dy % dx === 0) === (k.charAt(0) === 'i')))));
      var ans = k === 'zero' ? '0' : slopeText(dy, dx);
      var pt1 = '(' + sn(x1) + ', ' + sn(y1) + ')', pt2 = '(' + sn(x2) + ', ' + sn(y2) + ')';
      var expr = 'slope ' + pt1 + ' ' + pt2;
      var p = algProblem('slope2pt', k === 'zero' ? 'zero' : k.charAt(0) === 'i' ? 'whole' : 'fraction', expr,
        'Slope of the line through ' + pt1 + ' and ' + pt2 + ', as an integer or a fraction in lowest terms (no mixed numbers): m = _____', ans, 'm = ' + ans, dx, dy,
        pt1 + ' and ' + pt2 + ':  m = _____');
      p.parts = [pX(pt1), pT(' and '), pX(pt2), pT(':  '), pB('m = _____')];
      p.dedupe = 'slope:' + (pt1 < pt2 ? pt1 + pt2 : pt2 + pt1);
      var neg = ans === '0' ? '1' : ans.charAt(0) === MINUS ? ans.slice(1) : MINUS + ans;
      p.decoys = [neg, ans === '0' ? '2' : dx === 0 ? '1' : slopeText(dx, dy || 1), slopeText(dy + 1, dx)];
      return { p: p, feat: { kind: kind } };
    });
  }

  /** Trivial facts a fluency drill usually wants filtered out: anything
      involving ×0/×1, ÷1, or +0 — the answer equals one of the operands so
      there's nothing to actually recall. Subtraction-to-zero (a - a) is left
      alone since "does it hit zero" is itself a fact worth drilling. */
  function isTrivial(p) {
    if (p.op === 'multiply') return p.a === 0 || p.a === 1 || p.b === 0 || p.b === 1;
    if (p.op === 'divide') return p.b === 1 || p.a === p.b;
    if (p.op === 'add') return p.a === 0 || p.b === 0;
    if (p.op === 'exponent') return p.a === 1 || p.b <= 1;
    return false;
  }

  /**
   * Generate `count` problems for a template, avoiding exact duplicates
   * within the sheet where practical. Falls back to allowing a repeat
   * rather than looping forever if the operand ranges are too small to
   * produce `count` distinct problems.
   *
   * options.seed — numeric seed for reproducible output (same template +
   *   count + seed always yields the same sheet).
   * options.avoidTrivial — skip ×0/×1/÷1/+0-style facts where practical.
   * options.typeOptions — the settings the fraction multiply/divide, exponent
   *   and equation types read (fracOp, fracMixed, fracWhole, expPreset,
   *   expAllowLow, eqForms, eqNegatives, eqFractions); the older types ignore
   *   it, and a missing or unknown value means the default.
   */
  function generateProblems(template, count, options) {
    options = options || {};
    var rng = makeRng(options.seed);
    var avoidTrivial = !!options.avoidTrivial;
    var typeOptions = options.typeOptions || {};
    var problems = [];
    var seen = {};
    var maxAttemptsPerProblem = ALG_DIMS[template.operation] ? 200 : 40;
    /* The algebra types deal their categories out from a plan made once per sheet (see algPlan),
       and prefer an answer the sheet does not already have. The older types never reach this. */
    var algOp = ALG_DIMS[template.operation] ? template.operation : null;
    var algPlans = null, seenAns = {};
    if (algOp) { algPlans = {}; algPlans[algOp] = algPlan(algOp, count, rng); }

    for (var i = 0; i < count; i++) {
      if (algOp) typeOptions = { slot: i, plan: algPlans };
      var problem = null;
      for (var attempt = 0; attempt < maxAttemptsPerProblem; attempt++) {
        var op = template.operation === 'mixed'
          ? pick(rng, ['add', 'subtract', 'multiply', 'divide'])
          : template.operation;
        if (algOp && attempt === 25) typeOptions = {};
        var candidate = makeProblem(op, template.operand1, template.operand2, rng, typeOptions);
        if (avoidTrivial && isTrivial(candidate)) continue;
        var key = problemKey(candidate);
        if (algOp && attempt < 10 && seenAns[String(candidate.answerText)]) continue;
        if (!seen[key]) { problem = candidate; seen[key] = true; break; }
      }
      if (!problem) {
        // Range exhausted for practical dedup/triviality purposes — accept whatever comes next.
        var op2 = template.operation === 'mixed'
          ? pick(rng, ['add', 'subtract', 'multiply', 'divide'])
          : template.operation;
        problem = makeProblem(op2, template.operand1, template.operand2, rng, typeOptions);
      }
      if (algOp) seenAns[String(problem.answerText)] = true;
      problems.push(problem);
    }
    return problems;
  }

  /** Fisher-Yates shuffle driven by a supplied RNG, so it's reproducible
      when the RNG is seeded. Returns a new array; never mutates `arr`. */
  function shuffleWithRng(arr, rng) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  /**
   * The anti-copying quiz pattern: take ONE already-generated problem list
   * and produce `count` versions containing the exact same problems, just
   * reordered — distinct from generateProblems() making distinct versions
   * with different random problems. A neighbor's "#1" is a different
   * problem in a different position, but every version shares the same
   * problem/answer set, so the whole room is still graded uniformly.
   *
   * Version 0 keeps the original order (so "Version A" matches what was
   * already previewed); later versions are independently reshuffled from a
   * seeded RNG so the whole set of versions stays reproducible together.
   */
  function reorderVersions(problems, count, seed) {
    var rng = makeRng(seed);
    var versions = [];
    for (var i = 0; i < count; i++) {
      versions.push(i === 0 ? problems.slice() : shuffleWithRng(problems, rng));
    }
    return versions;
  }

  global.MathDrillGenerate = {
    generateProblems: generateProblems, makeProblem: makeProblem, SYMBOL: SYMBOL,
    makeRng: makeRng, isTrivial: isTrivial, fractionText: fractionText,
    shuffleWithRng: shuffleWithRng, reorderVersions: reorderVersions,
    MAX_POWER_RESULT: MAX_POWER_RESULT
  };
})(typeof window !== 'undefined' ? window : global);
