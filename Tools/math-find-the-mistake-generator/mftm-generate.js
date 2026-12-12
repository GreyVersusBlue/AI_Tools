/* mftm-generate.js — Math "Find the Mistake" (066): generated mistakes (M08).

   A plain script that sets one global, MftmGen. Pure: no DOM, no storage, and
   no Math.random. Every number comes from the rng the caller passes (a
   function returning [0, 1)), so one seed always makes the same problems.
   The page keeps what it makes in memory only; nothing here is ever saved,
   shared or exported. The suite test/mftm-generate.test.mjs loads this file
   in a vm and checks every kind over thousands of seeds.

   API
     MftmGen.TYPES            [{ id, label, category }] the menu, in order
     MftmGen.KINDS            { kindId: { type, misconception, category } }
     MftmGen.generate(type, rng)       one problem of a random kind of that type
     MftmGen.generateKind(kind, rng)   one problem of exactly that kind
     MftmGen.make(type, count, seed)   `count` problems; type 'mix' takes the
                                       types in turn ("One of each"); no two
                                       share a stem while enough different
                                       ones exist (`.repeats` counts the rest); ids are 'g<seed>-<n>'
     MftmGen.rng(seed)                 the mulberry32 the page uses

   A problem is { problem, work, fix, explain, category, band: 'middle',
   misconception, kind, generated: true }, the shape of a built-in in
   mftm-bank.js: HTML with character entities (&minus; &times;) and '\n'
   between lines, only numbers interpolated. `work` holds exactly one error,
   the one `misconception` names; `fix` is the correct work and its last line
   ends with the right answer. All arithmetic is on integers.

   M08 was planned in two parts (sign and distributive; fractions and percent);
   AI-228 built both. Money and decimals appear only in the percent stems and
   steps, written from whole numbers (decimal()), never from a float. */
(function (root) {
  'use strict';

  var M = '&minus;';
  var X = '&times;';
  var D = '&divide;';

  function rng(seed) {
    var state = (Number(seed) >>> 0);
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** An integer in [lo, hi], both ends included. */
  function int(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }

  /** A signed integer as the bank writes it: &minus;5, 0, 12. */
  function num(n) { return n < 0 ? M + (-n) : String(n); }

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }

  /** p/q reduced; a whole number when q divides p. q > 0. */
  function frac(p, q) {
    var g = gcd(p, q) || 1;
    p /= g; q /= g;
    return q === 1 ? num(p) : (p < 0 ? M + (-p) : p) + '/' + q;
  }

  /** p over q as it is written in a step: just p when q is 1 (never "5/1"). q > 0. */
  function over(p, q) { return q === 1 ? String(p) : p + '/' + q; }

  function lcm(a, b) { return a / gcd(a, b) * b; }

  /** p/q reduced, as a mixed number when it is 1 or more: 5/6, 1 1/2, 2. p, q > 0. */
  function mixed(p, q) {
    var g = gcd(p, q); p /= g; q /= g;
    if (q === 1) return String(p);
    if (p < q) return p + '/' + q;
    return Math.floor(p / q) + ' ' + (p % q) + '/' + q;
  }

  /** A whole number over a power of ten, written as a decimal: (15, 100) -> 0.15. */
  function decimal(n, scale) {
    var whole = Math.floor(n / scale), rest = n % scale;
    if (!rest) return String(whole);
    var digits = String(scale).length - 1;
    var r = String(rest);
    while (r.length < digits) r = '0' + r;
    return whole + '.' + r.replace(/0+$/, '');
  }

  /** "= a\n= b" steps after a first part, a step equal to the one before left out. */
  function chain(first, steps) {
    var out = first, prev = null;
    steps.forEach(function (t, i) {
      if (t === prev) return;
      out += (i === 0 ? ' = ' : '\n= ') + t;
      prev = t;
    });
    return out;
  }

  /** A proper fraction in lowest terms with a denominator from 2 to 9. */
  function proper(r) {
    for (;;) {
      var d = int(r, 2, 9), n = int(r, 1, d - 1);
      if (gcd(n, d) === 1) return [n, d];
    }
  }

  function pick(r, list) { return list[Math.floor(r() * list.length)]; }

  /** k·x as an algebra term: x, &minus;x, 3x, &minus;3x. */
  function term(k) { return k === 1 ? 'x' : k === -1 ? M + 'x' : num(k) + 'x'; }

  var KINDS = {
    /* ---- sign errors ---- */
    'sub-neg': {
      type: 'sign', misconception: 'Subtracted a negative like a positive',
      make: function (r) {
        var a = int(r, 2, 20), b = int(r, 2, 12);
        var stem = a + ' ' + M + ' (' + M + b + ')';
        return {
          problem: 'Evaluate: ' + stem,
          work: stem + ' = ' + a + ' ' + M + ' ' + b + '\n= ' + num(a - b),
          fix: stem + ' = ' + a + ' + ' + b + '\n= ' + num(a + b),
          explain: 'Subtracting a negative is the same as adding its opposite, so ' + M + ' (' + M + b + ') becomes + ' + b +
            '. The work dropped the second minus sign and took ' + b + ' away instead.'
        };
      }
    },
    'add-unlike': {
      type: 'sign', misconception: 'Added unlike signs as if both were negative',
      make: function (r) {
        var a = int(r, 3, 15), b = int(r, 2, a - 1);
        var stem = M + a + ' + ' + b;
        return {
          problem: 'Evaluate: ' + stem,
          work: stem + ' = ' + num(-(a + b)),
          fix: stem + ' = ' + M + '(' + a + ' ' + M + ' ' + b + ')\n= ' + num(b - a),
          explain: 'The signs are different, so subtract the sizes: ' + a + ' ' + M + ' ' + b + ' = ' + (a - b) +
            ', and keep the sign of the number with the larger size (' + M + a + '). Adding the sizes only works when both numbers have the same sign.'
        };
      }
    },
    'neg-times-neg': {
      type: 'sign', misconception: 'Negative times negative kept the minus',
      make: function (r) {
        var a = int(r, 2, 12), b = int(r, 2, 12);
        var stem = '(' + M + a + ')(' + M + b + ')';
        return {
          problem: 'Multiply: ' + stem,
          work: stem + ' = ' + num(-a * b),
          fix: stem + ' = ' + num(a * b),
          explain: 'A negative times a negative is positive: ' + a + ' ' + X + ' ' + b + ' = ' + (a * b) +
            ', and the two negative signs make the product positive.'
        };
      }
    },
    'neg-minus-pos': {
      type: 'sign', misconception: 'Turned subtracting a positive into adding',
      make: function (r) {
        var a = int(r, 2, 15), b = int(r, 2, 15);
        var stem = M + a + ' ' + M + ' ' + b;
        return {
          problem: 'Evaluate: ' + stem,
          work: stem + ' = ' + M + a + ' + ' + b + '\n= ' + num(b - a),
          fix: stem + ' = ' + M + '(' + a + ' + ' + b + ')\n= ' + num(-(a + b)),
          explain: 'Subtracting ' + b + ' moves ' + b + ' further below zero: start at ' + M + a + ', go down ' + b +
            ', and you land on ' + num(-(a + b)) + '. The work changed the subtraction into adding ' + b + '.'
        };
      }
    },

    /* ---- distributive property ---- */
    'forgot-second': {
      type: 'distribute', misconception: 'Distributed to only the first term',
      make: function (r) {
        var a = int(r, 2, 9), b = int(r, 1, 5), c = int(r, 2, 9);
        var stem = a + '(' + term(b) + ' + ' + c + ')';
        return {
          problem: 'Simplify: ' + stem,
          work: stem + ' = ' + term(a * b) + ' + ' + c,
          fix: stem + ' = ' + a + ' ' + X + ' ' + term(b) + ' + ' + a + ' ' + X + ' ' + c + '\n= ' + term(a * b) + ' + ' + (a * c),
          explain: 'The ' + a + ' multiplies every term inside the parentheses, so the ' + c + ' becomes ' +
            a + ' ' + X + ' ' + c + ' = ' + (a * c) + ', not ' + c + '.'
        };
      }
    },
    'sign-lost': {
      type: 'distribute', misconception: 'Lost the sign change on the second term',
      make: function (r) {
        var a = int(r, 2, 6), c = int(r, 2, 9);
        var stem = M + a + '(x ' + M + ' ' + c + ')';
        return {
          problem: 'Simplify: ' + stem,
          work: stem + ' = ' + term(-a) + ' ' + M + ' ' + (a * c),
          fix: stem + ' = (' + M + a + ') ' + X + ' x + (' + M + a + ') ' + X + ' (' + M + c + ')\n= ' + term(-a) + ' + ' + (a * c),
          explain: 'The ' + M + a + ' multiplies the ' + M + c + ' too, and a negative times a negative is positive: (' +
            M + a + ')(' + M + c + ') = ' + (a * c) + ', so the last term is + ' + (a * c) + '.'
        };
      }
    },
    'solve-forgot': {
      type: 'distribute', category: 'two-step-equations', misconception: 'Distributed to only the first term',
      make: function (r) {
        var x = int(r, 1, 9), a = int(r, 2, 6), c = int(r, 1, 9);
        var d = a * (x + c);
        var lhs = a + '(x + ' + c + ')';
        return {
          problem: 'Solve: ' + lhs + ' = ' + d,
          work: term(a) + ' + ' + c + ' = ' + d + '\n' + term(a) + ' = ' + (d - c) + '\nx = ' + frac(d - c, a),
          fix: term(a) + ' + ' + (a * c) + ' = ' + d + '\n' + term(a) + ' = ' + (d - a * c) + '\nx = ' + x,
          explain: 'The ' + a + ' multiplies both terms in the parentheses, so ' + lhs + ' is ' + term(a) + ' + ' + (a * c) +
            '. Check: ' + a + '(' + x + ' + ' + c + ') = ' + a + ' ' + X + ' ' + (x + c) + ' = ' + d + '.'
        };
      }
    },

    /* ---- fractions (M08 part 2) ---- */
    'add-tops-bottoms': {
      type: 'fractions', misconception: 'Added the tops and the bottoms',
      make: function (r) {
        var f, g;
        do { f = proper(r); g = proper(r); } while (f[1] === g[1]);
        var a = f[0], b = f[1], c = g[0], d = g[1], L = lcm(b, d);
        var A = a * L / b, C = c * L / d;
        var stem = a + '/' + b + ' + ' + c + '/' + d;
        var big = a * d > c * b ? a + '/' + b : c + '/' + d;
        return {
          problem: 'Add: ' + stem,
          work: chain(stem, ['(' + a + ' + ' + c + ')/(' + b + ' + ' + d + ')', (a + c) + '/' + (b + d), mixed(a + c, b + d)]),
          fix: chain(stem, [A + '/' + L + ' + ' + C + '/' + L, (A + C) + '/' + L, mixed(A + C, L)]),
          explain: 'Fractions need a common denominator before adding: rewrite both over ' + L + ', then add the numerators. ' +
            'The sum must be more than ' + big + ' on its own, and ' + mixed(a + c, b + d) + ' is less.'
        };
      }
    },
    'sub-tops-bottoms': {
      type: 'fractions', misconception: 'Subtracted the tops and the bottoms',
      make: function (r) {
        var a, b, c, d;
        for (;;) {
          var f = proper(r), g = proper(r);
          a = f[0]; b = f[1]; c = g[0]; d = g[1];
          // a > c and b > d keep the mistaken (a - c)/(b - d) a positive fraction;
          // a/b > c/d keeps the answer positive; and the two must differ.
          if (a > c && b > d && a * d > c * b && (a - c) * b * d !== (a * d - c * b) * (b - d)) break;
        }
        var L = lcm(b, d), A = a * L / b, C = c * L / d;
        var stem = a + '/' + b + ' ' + M + ' ' + c + '/' + d;
        return {
          problem: 'Subtract: ' + stem,
          work: chain(stem, ['(' + a + ' ' + M + ' ' + c + ')/(' + b + ' ' + M + ' ' + d + ')', over(a - c, b - d), mixed(a - c, b - d)]),
          fix: chain(stem, [A + '/' + L + ' ' + M + ' ' + C + '/' + L, (A - C) + '/' + L, mixed(A - C, L)]),
          explain: 'Rewrite both fractions over a common denominator, ' + L + ', then subtract the numerators. ' +
            'The answer must be less than ' + a + '/' + b + ', so ' + mixed(a - c, b - d) + ' cannot be right.'
        };
      }
    },
    'div-no-flip': {
      type: 'fractions', misconception: 'Multiplied without flipping the second fraction',
      make: function (r) {
        var f, g;
        do { f = proper(r); g = proper(r); } while (f[0] === g[0] && f[1] === g[1]); // a/b ÷ a/b is 1: too easy to spot
        var a = f[0], b = f[1], c = g[0], d = g[1];
        var stem = a + '/' + b + ' ' + D + ' ' + c + '/' + d;
        return {
          problem: 'Divide: ' + stem,
          work: chain(stem, [a + '/' + b + ' ' + X + ' ' + c + '/' + d, (a * c) + '/' + (b * d), mixed(a * c, b * d)]),
          fix: chain(stem, [a + '/' + b + ' ' + X + ' ' + over(d, c), (a * d) + '/' + (b * c), mixed(a * d, b * c)]),
          explain: 'Dividing by a fraction means multiplying by its reciprocal: ' + D + ' ' + c + '/' + d + ' becomes ' +
            X + ' ' + over(d, c) + '. The work multiplied by ' + c + '/' + d + ' without flipping it.'
        };
      }
    },
    'mult-common-denominator': {
      type: 'fractions', misconception: 'Kept a common denominator when multiplying',
      make: function (r) {
        var f, g;
        do { f = proper(r); g = proper(r); } while (f[1] === g[1]);
        var a = f[0], b = f[1], c = g[0], d = g[1], L = lcm(b, d);
        var A = a * L / b, C = c * L / d;
        var stem = a + '/' + b + ' ' + X + ' ' + c + '/' + d;
        return {
          problem: 'Multiply: ' + stem,
          work: chain(stem, [A + '/' + L + ' ' + X + ' ' + C + '/' + L, (A * C) + '/' + L, mixed(A * C, L)]),
          fix: chain(stem, ['(' + a + ' ' + X + ' ' + c + ')/(' + b + ' ' + X + ' ' + d + ')', (a * c) + '/' + (b * d), mixed(a * c, b * d)]),
          explain: 'Multiplying fractions needs no common denominator: multiply the numerators and multiply the denominators. ' +
            'Rewriting over ' + L + ' was allowed, but then the denominators multiply too (' + L + ' ' + X + ' ' + L + '), and the work kept ' + L + '.'
        };
      }
    },

    /* ---- percent (M08 part 2) ---- */
    'decimal-slip': {
      type: 'percent', misconception: 'Moved the decimal point one place, not two',
      make: function (r) {
        var p = pick(r, [5, 15, 25, 35, 45, 75]), N = 20 * int(r, 1, 10);
        return {
          problem: 'Find ' + p + '% of ' + N,
          work: p + '% = ' + decimal(p, 10) + '\n' + decimal(p, 10) + ' ' + X + ' ' + N + ' = ' + decimal(p * N, 10),
          fix: p + '% = ' + decimal(p, 100) + '\n' + decimal(p, 100) + ' ' + X + ' ' + N + ' = ' + decimal(p * N, 100),
          explain: p + '% means ' + p + ' hundredths, so ' + p + '% = ' + decimal(p, 100) +
            ': the decimal point moves two places to the left, not one.'
        };
      }
    },
    'stopped-at-discount': {
      type: 'percent', misconception: 'Gave the discount as the sale price',
      make: function (r) {
        var thing, price, pct;
        do {
          thing = pick(r, ['jacket', 'backpack', 'board game', 'pair of headphones']);
          price = 20 * int(r, 1, 10);
          pct = pick(r, [10, 15, 20, 25, 30, 40, 50]);
        } while (pct === 50); // at 50% off the discount and the sale price are the same number
        var off = price * pct / 100;
        var first = 'Discount: ' + pct + '% of $' + price + ' = ' + decimal(pct, 100) + ' ' + X + ' $' + price + ' = $' + off;
        return {
          problem: 'A $' + price + ' ' + thing + ' is ' + pct + '% off. What is the sale price?',
          work: first + '\nSale price: $' + off,
          fix: first + '\nSale price: $' + price + ' ' + M + ' $' + off + ' = $' + (price - off),
          explain: '$' + off + ' is the discount, the amount taken off. The sale price is what is left: $' +
            price + ' ' + M + ' $' + off + ' = $' + (price - off) + '.'
        };
      }
    },
    'added-percent': {
      type: 'percent', misconception: 'Added the percent as a plain number',
      make: function (r) {
        var N, p;
        do { N = 20 * int(r, 1, 10); p = pick(r, [10, 20, 25, 50]); } while (N === 100); // from 100, adding p is right
        var up = N * p / 100;
        return {
          problem: 'Increase ' + N + ' by ' + p + '%',
          work: 'New amount: ' + N + ' + ' + p + ' = ' + (N + p),
          fix: 'Increase: ' + p + '% of ' + N + ' = ' + decimal(p, 100) + ' ' + X + ' ' + N + ' = ' + up +
            '\nNew amount: ' + N + ' + ' + up + ' = ' + (N + up),
          explain: p + '% of ' + N + ' is ' + decimal(p, 100) + ' ' + X + ' ' + N + ' = ' + up + ', so the increase is ' + up +
            ', not ' + p + '. Adding the percent itself only works when the starting amount is 100.'
        };
      }
    },
    'wrong-base': {
      type: 'percent', misconception: 'Divided by the new amount instead of the old',
      make: function (r) {
        var j = int(r, 1, 10), oldV = 20 * j, newV = 25 * j, ch = 5 * j;
        var first = 'Change: $' + newV + ' ' + M + ' $' + oldV + ' = $' + ch;
        return {
          problem: 'A price rose from $' + oldV + ' to $' + newV + '. By what percent did it increase?',
          work: first + '\nPercent: ' + ch + ' ' + D + ' ' + newV + ' = 0.2 = 20%',
          fix: first + '\nPercent: ' + ch + ' ' + D + ' ' + oldV + ' = 0.25 = 25%',
          explain: 'A percent change is measured from the starting amount: divide the change by the old price, $' + oldV +
            ', not the new one.'
        };
      }
    }
  };

  var TYPES = [
    { id: 'sign', label: 'Sign errors', category: 'negative-numbers' },
    { id: 'distribute', label: 'Distributive property', category: 'expressions' },
    { id: 'fractions', label: 'Fraction operations', category: 'fractions' },
    { id: 'percent', label: 'Percent', category: 'percents' }
  ];
  var TYPE_BY_ID = {};
  TYPES.forEach(function (t) { TYPE_BY_ID[t.id] = t; });

  function kindsOf(type) {
    return Object.keys(KINDS).filter(function (k) { return KINDS[k].type === type; });
  }

  function generateKind(kind, r) {
    var k = KINDS[kind];
    if (!k) throw new Error('MftmGen: no kind "' + kind + '"');
    var p = k.make(r);
    return {
      problem: p.problem, work: p.work, fix: p.fix, explain: p.explain,
      category: k.category || TYPE_BY_ID[k.type].category,
      band: 'middle', misconception: k.misconception, kind: kind, generated: true
    };
  }

  function generate(type, r) {
    var kinds = kindsOf(type);
    if (!kinds.length) throw new Error('MftmGen: no type "' + type + '"');
    return generateKind(kinds[Math.floor(r() * kinds.length)], r);
  }

  /** `count` problems from one seed. 'mix' takes the types in turn. A stem
      already made in this batch is drawn again (at most TRIES times, 300, which
      is plenty for every kind but wrong-base's ten stems), so a set never shows
      the same problem twice while there are enough different ones. When the
      pool runs out the repeat is kept and counted: the returned array's
      `repeats` is how many problems share a stem with an earlier one, and a
      page tells the teacher so instead of showing the same problem twice. */
  var TRIES = 300;
  function make(type, count, seed) {
    var r = rng(seed);
    var n = Math.max(0, Math.floor(Number(count) || 0));
    var out = [], seen = {};
    out.repeats = 0;
    for (var i = 0; i < n; i++) {
      var t = type === 'mix' ? TYPES[i % TYPES.length].id : type;
      var p = null;
      for (var tries = 0; tries < TRIES; tries++) {
        p = generate(t, r);
        if (!seen[p.problem]) break;
      }
      if (seen[p.problem]) out.repeats++;
      seen[p.problem] = true;
      p.id = 'g' + (Number(seed) >>> 0) + '-' + (i + 1);
      out.push(p);
    }
    return out;
  }

  root.MftmGen = { TYPES: TYPES, KINDS: KINDS, kindsOf: kindsOf, generate: generate, generateKind: generateKind, make: make, rng: rng };
})(typeof window !== 'undefined' ? window : globalThis);
