/* fc-core.js — NumberKit, the pure core of 101 Factor Trees & Number Charts (M25, AI-124, 2026-12-03).
 *
 * Whole numbers only (no floats anywhere: every value is an integer and every division is exact).
 * Nothing here touches the DOM or storage; the page draws what these return.
 *
 *   NumberKit.MIN, MAX               2 and 10,000: the numbers the factor tree and GCF/LCM accept
 *   NumberKit.parse(text)            { value } or { error } for a number box (commas allowed)
 *   NumberKit.isPrime(n)
 *   NumberKit.factorize(n)           [[p, e], ...] by trial division, primes in order (n from 2 to 10,000)
 *   NumberKit.pairs(n)               the divisor pairs [a, b] with a <= b, 1 x n first
 *   NumberKit.splits(n)              the pairs a factor tree may use (a >= 2); none for a prime
 *   NumberKit.tree(n, policy)        a binary factor tree { n, prime, kids: [left, right] | null };
 *                                    policy 'smallest' splits off the smallest prime, or a function
 *                                    (n, splits) => [a, b] chooses the pair at each composite
 *   NumberKit.leaves(node)           the tree's leaves, left to right (numbers)
 *   NumberKit.splitList(node)        [[n, a, b], ...] in the order a reader would follow (pre-order)
 *   NumberKit.gcf(a, b), lcm(a, b)   from exponent maps (smallest and largest exponents)
 *   NumberKit.compare(a, b)          the side-by-side table: primes, each number's exponents, the GCF's
 *                                    and LCM's exponents, and both values
 *   NumberKit.euclid(a, b)           [{ a, b, q, r }, ...] until r is 0
 *   NumberKit.power(factors)         "2² × 3 × 7" (Unicode superscripts, exponent 1 left off)
 *   NumberKit.spoken(factors)        "2 squared times 3 times 7" ("2 to the 10th power"), for reading aloud
 *   NumberKit.sieveSteps(limit)      the ordered steps: cross out 1; then for each prime p up to the
 *                                    square root of limit, circle p and cross out its multiples from p²;
 *                                    then circle every number left
 *   NumberKit.sieveState(limit, k)   the chart after the first k steps: { crossed, circled } (sorted arrays)
 *   NumberKit.multiples(n, limit)    n, 2n, ... up to limit
 *   NumberKit.primesUpTo(limit)
 *   NumberKit.comma(n)               1728 -> "1,728"
 */
(function (root) {
  'use strict';

  var MIN = 2, MAX = 10000;
  var SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
  var TIMES = '×';

  function isWhole(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }
  function inRange(n) { return isWhole(n) && n >= MIN && n <= MAX; }
  function need(n, what) { if (!inRange(n)) throw new RangeError((what || 'n') + ' must be a whole number from ' + MIN + ' to ' + comma(MAX)); }

  function comma(n) {
    var s = String(Math.abs(n)), out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (n < 0 ? '−' : '') + s + out;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim().replace(/,/g, '');
    if (t === '') return { error: 'Type a whole number from ' + MIN + ' to ' + comma(MAX) + '.' };
    if (!/^\d+$/.test(t)) return { error: 'Use a whole number from ' + MIN + ' to ' + comma(MAX) + ', with no decimal point or sign.' };
    var n = Number(t);
    if (n < MIN || n > MAX) return { error: 'Use a number from ' + MIN + ' to ' + comma(MAX) + '.' };
    return { value: n };
  }

  function isPrime(n) {
    if (!isWhole(n) || n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (var d = 3; d * d <= n; d += 2) if (n % d === 0) return false;
    return true;
  }

  function factorize(n) {
    need(n);
    var out = [], m = n;
    for (var p = 2; p * p <= m; p++) {
      if (m % p === 0) {
        var e = 0;
        while (m % p === 0) { m = m / p; e++; }
        out.push([p, e]);
      }
    }
    if (m > 1) out.push([m, 1]);
    return out;
  }

  function pairs(n) {
    need(n);
    var out = [];
    for (var a = 1; a * a <= n; a++) if (n % a === 0) out.push([a, n / a]);
    return out;
  }
  function splits(n) { return pairs(n).filter(function (p) { return p[0] >= 2; }); }

  function tree(n, policy) {
    need(n);
    var choose = typeof policy === 'function' ? policy : function (m, list) {
      var p = factorize(m)[0][0];
      return list.filter(function (s) { return s[0] === p; })[0];
    };
    function grow(m) {
      var list = m >= 2 ? splits(m) : [];
      if (!list.length) return { n: m, prime: true, kids: null };
      var pick = choose(m, list);
      var ok = pick && list.some(function (s) { return s[0] === pick[0] && s[1] === pick[1]; });
      if (!ok) throw new Error('the policy chose a pair that is not a divisor pair of ' + m);
      return { n: m, prime: false, kids: [grow(pick[0]), grow(pick[1])] };
    }
    return grow(n);
  }

  function leaves(node) {
    if (!node.kids) return [node.n];
    return leaves(node.kids[0]).concat(leaves(node.kids[1]));
  }
  function splitList(node) {
    if (!node.kids) return [];
    return [[node.n, node.kids[0].n, node.kids[1].n]].concat(splitList(node.kids[0]), splitList(node.kids[1]));
  }

  /* Exponent maps: { p: e }. */
  function expMap(n) {
    var m = {};
    factorize(n).forEach(function (f) { m[f[0]] = f[1]; });
    return m;
  }
  function fromMap(m) {
    return Object.keys(m).map(Number).sort(function (x, y) { return x - y; })
      .filter(function (p) { return m[p] > 0; })
      .map(function (p) { return [p, m[p]]; });
  }
  function valueOf(factors) {
    return factors.reduce(function (v, f) { for (var i = 0; i < f[1]; i++) v *= f[0]; return v; }, 1);
  }

  function compare(a, b) {
    need(a, 'the first number'); need(b, 'the second number');
    var ma = expMap(a), mb = expMap(b);
    var primes = Object.keys(ma).concat(Object.keys(mb)).map(Number)
      .filter(function (p, i, all) { return all.indexOf(p) === i; })
      .sort(function (x, y) { return x - y; });
    var rows = primes.map(function (p) {
      var ea = ma[p] || 0, eb = mb[p] || 0;
      return { p: p, a: ea, b: eb, shared: ea > 0 && eb > 0, gcf: Math.min(ea, eb), lcm: Math.max(ea, eb) };
    });
    var g = {}, l = {};
    rows.forEach(function (r) { g[r.p] = r.gcf; l[r.p] = r.lcm; });
    var gf = fromMap(g), lf = fromMap(l);
    return {
      a: a, b: b, primes: rows,
      aFactors: fromMap(ma), bFactors: fromMap(mb),
      gcfFactors: gf, lcmFactors: lf,
      gcf: valueOf(gf), lcm: valueOf(lf)
    };
  }
  function gcf(a, b) { return compare(a, b).gcf; }
  function lcm(a, b) { return compare(a, b).lcm; }

  function euclid(a, b) {
    need(a, 'the first number'); need(b, 'the second number');
    var x = Math.max(a, b), y = Math.min(a, b), out = [];
    while (y > 0) {
      var q = Math.floor(x / y), r = x - q * y;
      out.push({ a: x, b: y, q: q, r: r });
      x = y; y = r;
    }
    return out;
  }

  function sup(e) { return String(e).split('').map(function (d) { return SUP[Number(d)]; }).join(''); }
  function power(factors) {
    if (!factors.length) return '1';
    return factors.map(function (f) { return comma(f[0]) + (f[1] > 1 ? sup(f[1]) : ''); }).join(' ' + TIMES + ' ');
  }
  function spoken(factors) {
    if (!factors.length) return '1';
    return factors.map(function (f) {
      var p = comma(f[0]), e = f[1];
      if (e === 1) return p;
      if (e === 2) return p + ' squared';
      if (e === 3) return p + ' cubed';
      return p + ' to the ' + e + 'th power';
    }).join(' times ');
  }

  function sieveSteps(limit) {
    if (!isWhole(limit) || limit < 2 || limit > 1000) throw new RangeError('limit must be a whole number from 2 to 1,000');
    var crossed = {}, steps = [{ kind: 'one', nums: [1] }];
    crossed[1] = true;
    for (var p = 2; p * p <= limit; p++) {
      if (crossed[p]) continue;
      steps.push({ kind: 'circle', p: p, nums: [p] });
      var all = [], fresh = [];
      for (var m = p * p; m <= limit; m += p) {
        all.push(m);
        if (!crossed[m]) { crossed[m] = true; fresh.push(m); }
      }
      steps.push({ kind: 'cross', p: p, nums: fresh, all: all });
    }
    var rest = [];
    for (var k = 2; k <= limit; k++) {
      if (!crossed[k]) rest.push(k);
    }
    var circledAlready = steps.filter(function (s) { return s.kind === 'circle'; }).map(function (s) { return s.p; });
    steps.push({ kind: 'rest', nums: rest.filter(function (k) { return circledAlready.indexOf(k) === -1; }) });
    return steps;
  }
  function sieveState(limit, k) {
    var steps = sieveSteps(limit), crossed = [], circled = [];
    steps.slice(0, Math.max(0, Math.min(k, steps.length))).forEach(function (s) {
      if (s.kind === 'one' || s.kind === 'cross') crossed = crossed.concat(s.nums);
      else circled = circled.concat(s.nums);
    });
    var num = function (x, y) { return x - y; };
    return { crossed: crossed.sort(num), circled: circled.sort(num), steps: steps.length, done: k >= steps.length };
  }

  function multiples(n, limit) {
    if (!isWhole(n) || n < 1 || !isWhole(limit)) throw new RangeError('multiples needs whole numbers');
    var out = [];
    for (var m = n; m <= limit; m += n) out.push(m);
    return out;
  }
  function primesUpTo(limit) {
    var out = [];
    for (var k = 2; k <= limit; k++) if (isPrime(k)) out.push(k);
    return out;
  }

  root.NumberKit = {
    MIN: MIN, MAX: MAX, TIMES: TIMES,
    parse: parse, isPrime: isPrime, factorize: factorize, pairs: pairs, splits: splits,
    tree: tree, leaves: leaves, splitList: splitList,
    compare: compare, gcf: gcf, lcm: lcm, euclid: euclid,
    power: power, spoken: spoken, valueOf: valueOf,
    sieveSteps: sieveSteps, sieveState: sieveState, multiples: multiples, primesUpTo: primesUpTo,
    comma: comma
  };
})(typeof window !== 'undefined' ? window : globalThis);
