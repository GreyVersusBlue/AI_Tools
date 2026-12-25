/* ppf-model.js — the economics of 164 Trade & Opportunity Cost (PPF) (wishlist WH19, AI-490).
   `window.PpfModel` (and `module.exports` in Node). Pure: no DOM, no storage, no clock, no floating point in any
   comparison. Held by Tools/trade-ppf/test/ppf-model.test.mjs (npm run test:trade-ppf-model).

   THE MODEL. Two made-up countries and two goods, A and B (the page's first and second good). A country has
   `workers`, and one worker makes `perWorker.a` of A or `perWorker.b` of B (a whole worker's effort on one good).
   Every number is a whole number. The frontier is a straight line (a simplification: the cost of one good in the
   other is constant), from (maxA, 0) to (0, maxB), where maxA = workers x perWorker.a and maxB = workers x
   perWorker.b.

   EXACT FRACTIONS. A fraction is { n, d } with d > 0, always reduced. Nothing is compared as a float.

   OPPORTUNITY COST. The cost of 1 A is the B given up: perWorker.b / perWorker.a. The cost of 1 B is the reciprocal,
   perWorker.a / perWorker.b.

   ABSOLUTE ADVANTAGE is MORE OUTPUT PER WORKER of a good (never the larger country's total); it can be equal
   ('neither'). COMPARATIVE ADVANTAGE is the LOWER opportunity cost of a good. A country can hold the absolute
   advantage in both goods, but never the comparative advantage in both: the cost of A in B and of B in A are
   reciprocals, so the country with the lower cost of A has the higher cost of B. Equal costs: neither country has
   a comparative advantage, and there is no gain from trade.

   THE RATE is written "q of A for p of B" (whole numbers, q and p at least 1), that is p/q of B for each A. Let E be
   the country with the comparative advantage in A (the lower cost of A, lo) and I the other (the higher cost, hi).
   E sells A and buys B; I sells B and buys A. A rate strictly between lo and hi: both countries gain. A rate AT an
   end: the country whose own cost equals the rate gains nothing and the other gets all of the gain. A rate outside:
   refused, with words that name the country that would do better alone.

   SPECIALIZE AND TRADE. Each country makes only the good it has the comparative advantage in (E all A, I all B).
   The starting point with no trade is each country's consumption on its own frontier with half its workers' effort
   on each good: (maxA / 2, maxB / 2). A trade is a number of LOTS of the rate: each lot is q of A to I and p of B
   to E. A lot count is offered only up to what the seller has made (lots x q <= E's A, lots x p <= I's B), so no
   consumption is ever negative. After k lots:  E has (maxA_E - kq, kp)   I has (kq, maxB_I - kp).
   With the rate strictly inside the range and k > 0, each point lies STRICTLY OUTSIDE its country's own frontier
   (a fact of the algebra, tested). Whether a country also has more of BOTH goods than at the starting point is a
   different question (it depends on the amount and on how much the countries differ in size); the model works
   it out exactly and the words say it only when it is true. World totals before (the two starts added) and after
   (the two consumption points added) are returned; what one country exports the other imports.

   Every sentence the page and the worksheet say is made here. */
(function (root) {
  'use strict';

  var LIMITS = { workersMax: 1000, perWorkerMax: 100, nameMax: 24 };

  /* ------------------------------------------------------------ fractions */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function F(n, d) {
    if (d === undefined) d = 1;
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    return { n: n / g, d: d / g };
  }
  function add(x, y) { return F(x.n * y.d + y.n * x.d, x.d * y.d); }
  function sub(x, y) { return F(x.n * y.d - y.n * x.d, x.d * y.d); }
  function mul(x, y) { return F(x.n * y.n, x.d * y.d); }
  function div(x, y) { return F(x.n * y.d, x.d * y.n); }
  function cmp(x, y) { var l = x.n * y.d, r = y.n * x.d; return l < r ? -1 : l > r ? 1 : 0; }
  function isInt(x) { return x.d === 1; }
  function num(x) { return x.n / x.d; }

  /* THE ONE NUMBER RULE (board, sheet and key): a whole number when it is whole; else a decimal when it is exact in
     two places or fewer (1/2 is 0.5, 1/10 is 0.1, 1/4 is 0.25); else a fraction (1/3). */
  function fmt(x) {
    if (x.d === 1) return String(x.n);
    if (100 % x.d === 0) {
      var cents = x.n * (100 / x.d);
      var sign = cents < 0 ? '-' : '';
      cents = Math.abs(cents);
      var whole = Math.floor(cents / 100), frac = cents % 100;
      var fs = frac < 10 ? '0' + frac : String(frac);
      if (fs.charAt(1) === '0') fs = fs.charAt(0);
      return sign + whole + '.' + fs;
    }
    return x.n + '/' + x.d;
  }

  /* ----------------------------------------------------------- goods, names */
  function plain(name) { return { one: name, many: name, short: name, axis: name }; }
  /* "10 tons of grain", "1 machine", "1/10 machine", "0 machines": singular for a value above 0 up to 1. */
  function phrase(good, f) {
    var one = f.n > 0 && cmp(f, F(1)) <= 0;
    return fmt(f) + ' ' + (one ? good.one : good.many);
  }
  function ph(good, n) { return phrase(good, F(n)); }

  /* ------------------------------------------------------------ checking the numbers */
  /* A whole number typed as text. Returns { ok, value, msg }. */
  function parseWhole(text, min, max, what) {
    var s = String(text === undefined || text === null ? '' : text).trim();
    if (s === '') return { ok: false, value: null, msg: 'Enter ' + what + '.' };
    if (!/^-?\d+$/.test(s)) {
      if (/^-?\d*[.,]\d+$/.test(s)) return { ok: false, value: null, msg: what.charAt(0).toUpperCase() + what.slice(1) + ' must be a whole number, with no decimal point.' };
      return { ok: false, value: null, msg: what.charAt(0).toUpperCase() + what.slice(1) + ' must be a whole number.' };
    }
    var v = parseInt(s, 10);
    if (v < min) return { ok: false, value: v, msg: what.charAt(0).toUpperCase() + what.slice(1) + ' must be at least ' + min + (min === 1 ? ' (0 would leave nothing to graph)' : '') + '.' };
    if (v > max) return { ok: false, value: v, msg: what.charAt(0).toUpperCase() + what.slice(1) + ' must be ' + max + ' or fewer.' };
    return { ok: true, value: v, msg: '' };
  }
  function cleanName(s) { return String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function sameName(x, y) { return cleanName(x).toLowerCase() === cleanName(y).toLowerCase(); }

  /* Checks a whole spec; errors is a list of { field, msg } with the fields
       c0name c1name c0workers c1workers c0a c0b c1a c1b ga gb. */
  function validate(spec) {
    var errs = [];
    function name(field, v, what) {
      var s = cleanName(v);
      if (!s) errs.push({ field: field, msg: 'Give ' + what + ' a name.' });
      else if (s.length > LIMITS.nameMax) errs.push({ field: field, msg: 'The name of ' + what + ' can be at most ' + LIMITS.nameMax + ' characters.' });
    }
    function whole(field, v, lo, hi, what) {
      if (typeof v !== 'number' || v !== Math.floor(v) || !isFinite(v)) { errs.push({ field: field, msg: what + ' must be a whole number.' }); return; }
      if (v < lo) errs.push({ field: field, msg: what + ' must be at least ' + lo + '.' });
      else if (v > hi) errs.push({ field: field, msg: what + ' must be ' + hi + ' or fewer.' });
    }
    if (!spec || !spec.countries || spec.countries.length !== 2 || !spec.goods) return [{ field: 'spec', msg: 'The scenario is incomplete.' }];
    [0, 1].forEach(function (i) {
      var c = spec.countries[i];
      var w = 'country ' + (i + 1);
      name('c' + i + 'name', c.name, w);
      whole('c' + i + 'workers', c.workers, 1, LIMITS.workersMax, 'The number of workers in ' + w);
      whole('c' + i + 'a', c.perWorker && c.perWorker.a, 1, LIMITS.perWorkerMax, 'Output per worker of the first good in ' + w);
      whole('c' + i + 'b', c.perWorker && c.perWorker.b, 1, LIMITS.perWorkerMax, 'Output per worker of the second good in ' + w);
    });
    name('ga', spec.goods.a && spec.goods.a.short, 'the first good');
    name('gb', spec.goods.b && spec.goods.b.short, 'the second good');
    var has = function (f) { return errs.some(function (e) { return e.field === f; }); };
    if (!has('c0name') && !has('c1name') && sameName(spec.countries[0].name, spec.countries[1].name)) errs.push({ field: 'c1name', msg: 'The two countries need different names.' });
    if (!has('ga') && !has('gb') && sameName(spec.goods.a.short, spec.goods.b.short)) errs.push({ field: 'gb', msg: 'The two goods need different names.' });
    if (!errs.length && tradeRange(spec).exists && defaultTrade(spec) === null) errs.push({ field: 'spec', msg: 'These countries make too little to trade even once at a simple rate between their costs. Try more workers or larger numbers.' });
    return errs;
  }

  /* --------------------------------------------------------------- the numbers */
  function maxOutput(c) { return { a: c.workers * c.perWorker.a, b: c.workers * c.perWorker.b }; }
  /* No trade: half the workers' effort on each good, on the country's own frontier. */
  function startPoint(c) { var m = maxOutput(c); return { a: F(m.a, 2), b: F(m.b, 2) }; }
  function opportunityCost(c) {
    return { a: F(c.perWorker.b, c.perWorker.a), b: F(c.perWorker.a, c.perWorker.b) };
  }
  /* B on the frontier at a given A (a fraction), or null beyond maxA. */
  function frontierAt(c, a) {
    var m = maxOutput(c);
    if (a.n < 0 || cmp(a, F(m.a)) > 0) return null;
    return mul(F(m.b), sub(F(1), div(a, F(m.a))));
  }
  /* Where a point sits against the country's own frontier: 'outside' (strictly), 'on', 'inside'. Exact. */
  function sideOfFrontier(c, pt) {
    var m = maxOutput(c);
    var s = add(div(pt.a, F(m.a)), div(pt.b, F(m.b)));
    var k = cmp(s, F(1));
    return k > 0 ? 'outside' : k === 0 ? 'on' : 'inside';
  }

  /* 0 or 1 for the country, 'neither' when equal. */
  function absoluteAdvantage(spec, good) {
    var x = spec.countries[0].perWorker[good], y = spec.countries[1].perWorker[good];
    return x > y ? 0 : y > x ? 1 : 'neither';
  }
  function comparativeAdvantage(spec) {
    var c0 = opportunityCost(spec.countries[0]).a, c1 = opportunityCost(spec.countries[1]).a;
    var k = cmp(c0, c1);
    if (k === 0) return { a: 'neither', b: 'neither', equal: true };
    return k < 0 ? { a: 0, b: 1, equal: false } : { a: 1, b: 0, equal: false };
  }
  /* Whether one country holds the absolute advantage in both goods (and which). */
  function betterAtBoth(spec) {
    var a = absoluteAdvantage(spec, 'a'), b = absoluteAdvantage(spec, 'b');
    return (a !== 'neither' && a === b) ? a : null;
  }

  /* The rates (B for each A) at which a trade can help: between the two costs of A. */
  function tradeRange(spec) {
    var ca = comparativeAdvantage(spec);
    if (ca.equal) return { exists: false, exporter: null, importer: null, lo: null, hi: null };
    var e = ca.a, i = 1 - e;
    return { exists: true, exporter: e, importer: i, lo: opportunityCost(spec.countries[e]).a, hi: opportunityCost(spec.countries[i]).a };
  }
  function rateFrac(rate) { return F(rate.p, rate.q); }
  function validRate(rate) {
    return !!rate && typeof rate.p === 'number' && typeof rate.q === 'number' && rate.p === Math.floor(rate.p) && rate.q === Math.floor(rate.q) &&
      rate.p >= 1 && rate.q >= 1 && rate.p <= 100000 && rate.q <= 100000;
  }
  function reduceRate(rate) { var g = gcd(rate.p, rate.q); return { p: rate.p / g, q: rate.q / g }; }
  /* Where a rate sits: 'bad', 'none' (equal costs), 'outside-low', 'low-end', 'inside', 'high-end', 'outside-high'. */
  function rateKind(spec, rate) {
    if (!validRate(rate)) return 'bad';
    var rg = tradeRange(spec);
    if (!rg.exists) return 'none';
    var r = rateFrac(rate), a = cmp(r, rg.lo), b = cmp(r, rg.hi);
    if (a < 0) return 'outside-low';
    if (a === 0) return 'low-end';
    if (b > 0) return 'outside-high';
    if (b === 0) return 'high-end';
    return 'inside';
  }

  /* ------------------------------------------------------------ words: the rate */
  function rateWords(spec, rate) {
    return ph(spec.goods.a, rate.q) + ' for ' + ph(spec.goods.b, rate.p);
  }
  function nm(spec, i) { return cleanName(spec.countries[i].name); }

  /* A refusal or a reading of a rate, in words. { ok, kind, words, better } where better is the country that would
     do better alone (or null). */
  function checkRate(spec, rate) {
    var kind = rateKind(spec, rate);
    var A = spec.goods.a, B = spec.goods.b;
    if (kind === 'bad') return { ok: false, kind: kind, words: 'A rate needs whole numbers of at least 1 on both sides, such as 10 for 3.', better: null };
    if (kind === 'none') return { ok: false, kind: kind, words: 'The two countries give up the same amount, so no rate helps either of them: there is no gain from trade.', better: null };
    var rg = tradeRange(spec), e = rg.exporter, i = rg.importer, E = nm(spec, e), I = nm(spec, i);
    var w = rateWords(spec, rate), unit = '1 ' + A.one;
    if (kind === 'outside-low') {
      return { ok: false, kind: kind, better: e, short: 'Not allowed: ' + w + ' is too low. ' + E + ' gives up ' + phrase(B, rg.lo) + ' for each ' + A.one + ' and would get only ' + phrase(B, rateFrac(rate)) + '.', words: 'Not allowed: ' + w + ' is too low (only ' + phrase(B, rateFrac(rate)) + ' for each ' + A.one + ', less than ' + phrase(B, rg.lo) + '). ' + E + ' gives up ' + phrase(B, rg.lo) + ' to make ' + unit + ', so it would not sell ' + A.short + ' for less than that. At this rate ' + E + ' does better making ' + B.short + ' itself.' };
    }
    if (kind === 'outside-high') {
      return { ok: false, kind: kind, better: i, short: 'Not allowed: ' + w + ' is too high. ' + I + ' can make 1 ' + A.one + ' itself for ' + phrase(B, rg.hi) + ' and would pay ' + phrase(B, rateFrac(rate)) + '.', words: 'Not allowed: ' + w + ' is too high (' + phrase(B, rateFrac(rate)) + ' for each ' + A.one + ', more than ' + phrase(B, rg.hi) + '). ' + I + ' can make ' + unit + ' itself by giving up ' + phrase(B, rg.hi) + ', so it would not pay more than that. At this rate ' + I + ' does better making ' + A.short + ' itself.' };
    }
    if (kind === 'low-end') {
      return { ok: true, kind: kind, better: null, words: w + ' is exactly what ' + E + ' gives up to make ' + A.short + ', so ' + E + ' gains nothing and ' + I + ' gets all of the gain.' };
    }
    if (kind === 'high-end') {
      return { ok: true, kind: kind, better: null, words: w + ' is exactly what ' + I + ' gives up to make ' + A.short + ', so ' + I + ' gains nothing and ' + E + ' gets all of the gain.' };
    }
    return { ok: true, kind: kind, better: null, words: w + ' is between the two costs, so both countries can gain.' };
  }

  /* The simplest fraction strictly between lo and hi (the smallest denominator, then the smallest numerator): the
     Stern-Brocot walk, by continued fractions. hi may be null for no upper limit. lo is at least 0. */
  function simplestBetween(lo, hi) {
    var n = Math.floor(lo.n / lo.d);
    if (hi === null || cmp(F(n + 1), hi) < 0) return F(n + 1);
    var fracLo = sub(lo, F(n)), fracHi = sub(hi, F(n));      // 0 <= fracLo < fracHi <= 1
    var inner = simplestBetween(div(F(1), fracHi), fracLo.n === 0 ? null : div(F(1), fracLo));
    return add(F(n), div(F(1), inner));
  }

  /* ------------------------------------------------------- amounts (lots) of a trade */
  /* How many lots can be offered, and which counts leave BOTH countries with more of BOTH goods than at the start. */
  function lotsInfo(spec, rate) {
    var rg = tradeRange(spec);
    if (!rg.exists || !validRate(rate)) return { max: 0, bothBetter: [], bestLots: null };
    var E = spec.countries[rg.exporter], I = spec.countries[rg.importer], me = maxOutput(E), mi = maxOutput(I);
    var K = Math.min(Math.floor(me.a / rate.q), Math.floor(mi.b / rate.p));
    /* E: A left 2kq < maxA_E, B gained 2kp > maxB_E.   I: A gained 2kq > maxA_I, B left 2kp < maxB_I. */
    var L = Math.max(Math.floor(me.b / (2 * rate.p)) + 1, Math.floor(mi.a / (2 * rate.q)) + 1, 1);
    var U = Math.min(Math.ceil(me.a / (2 * rate.q)) - 1, Math.ceil(mi.b / (2 * rate.p)) - 1, K);
    var ks = [];
    if (L <= U) { ks = [L, U]; }
    return { max: K, bothBetter: ks.length ? { from: L, to: U } : null, bestLots: ks.length ? Math.floor((L + U) / 2) : null };
  }

  /* The result of a trade of `lots` lots at `rate`. ok:false with words when the rate or the amount is refused. */
  function afterTrade(spec, rate, lots) {
    var chk = checkRate(spec, rate);
    if (!chk.ok) return { ok: false, words: chk.words, short: chk.short || chk.words, kind: chk.kind, better: chk.better };
    var rg = tradeRange(spec), e = rg.exporter, i = rg.importer;
    var info = lotsInfo(spec, rate);
    if (typeof lots !== 'number' || lots !== Math.floor(lots) || lots < 0) return { ok: false, kind: 'bad-lots', words: 'The number of times must be a whole number, 0 or more.' };
    if (lots > info.max) return { ok: false, kind: 'too-many', words: 'Not allowed: ' + lots + (lots === 1 ? ' time is' : ' times is') + ' more than the countries have made. The most is ' + info.max + '.', max: info.max };
    var C = [spec.countries[0], spec.countries[1]], m = [maxOutput(C[0]), maxOutput(C[1])];
    var sell = lots * rate.q, buy = lots * rate.p;          // E sells `sell` of A and gets `buy` of B
    var start = [startPoint(C[0]), startPoint(C[1])];
    var special = [], after = [];
    special[e] = { a: F(m[e].a), b: F(0) }; special[i] = { a: F(0), b: F(m[i].b) };
    after[e] = { a: F(m[e].a - sell), b: F(buy) };
    after[i] = { a: F(sell), b: F(m[i].b - buy) };
    var gain = [], outside = [], more = [], side = [];
    [0, 1].forEach(function (k) {
      gain[k] = { a: sub(after[k].a, start[k].a), b: sub(after[k].b, start[k].b) };
      side[k] = sideOfFrontier(C[k], after[k]);
      outside[k] = side[k] === 'outside';
      more[k] = gain[k].a.n > 0 && gain[k].b.n > 0;
    });
    var before = { a: add(start[0].a, start[1].a), b: add(start[0].b, start[1].b) };
    var afterW = { a: add(after[0].a, after[1].a), b: add(after[0].b, after[1].b) };
    return {
      ok: true, kind: chk.kind, lots: lots, rate: rate, exporter: e, importer: i, max: info.max,
      sell: sell, buy: buy,                                   // what E exports of A / imports of B
      start: start, special: special, after: after, gain: gain, side: side, outside: outside, moreOfBoth: more,
      world: { before: before, after: afterW, specialized: { a: F(m[e].a), b: F(m[i].b) } },
      bothBetter: lots > 0 && more[0] && more[1]
    };
  }

  /* The rates the page offers: the two ends, the simplest rate strictly inside, and the middle. Sorted low to high. */
  function rateOptions(spec) {
    var rg = tradeRange(spec);
    if (!rg.exists) return [];
    var list = [];
    function put(f, kind) {
      if (!list.some(function (o) { return o.p === f.n && o.q === f.d; })) list.push({ p: f.n, q: f.d, kind: kind });
    }
    put(rg.lo, 'low-end');
    var mid = div(add(rg.lo, rg.hi), F(2));
    var simple = simplestBetween(rg.lo, rg.hi);
    if (simple) put(simple, 'inside');
    if (cmp(mid, rg.lo) > 0 && cmp(mid, rg.hi) < 0) put(mid, 'inside');
    put(rg.hi, 'high-end');
    list.sort(function (x, y) { return cmp(F(x.p, x.q), F(y.p, y.q)); });
    return list;
  }
  /* The rate and amount the page starts with: an inside rate (the middle, then the simplest) for which some amount
     leaves both countries with more of both. Null when the costs are equal. */
  function defaultTrade(spec) {
    var rg = tradeRange(spec);
    if (!rg.exists) return null;
    var inside = rateOptions(spec).filter(function (o) { return o.kind === 'inside'; });
    var mid = div(add(rg.lo, rg.hi), F(2));
    inside.sort(function (x, y) {
      var xm = x.p === mid.n && x.q === mid.d ? 0 : 1, ym = y.p === mid.n && y.q === mid.d ? 0 : 1;
      return xm - ym;
    });
    var k, first = null;
    for (k = 0; k < inside.length; k++) {
      var r = { p: inside[k].p, q: inside[k].q }, info = lotsInfo(spec, r);
      if (info.bestLots !== null) return { rate: r, lots: info.bestLots, bothBetter: true, max: info.max };
      if (first === null && info.max >= 1) first = { rate: r, lots: Math.max(1, Math.ceil(info.max / 2)), bothBetter: false, max: info.max };
    }
    return first;
  }

  /* ------------------------------------------------------------ words: the steps */
  function perWorkerWords(spec, i) {
    var c = spec.countries[i];
    return 'One worker in ' + nm(spec, i) + ' can make ' + ph(spec.goods.a, c.perWorker.a) + ' or ' + ph(spec.goods.b, c.perWorker.b) + '.';
  }
  function frontierWords(spec, i) {
    var c = spec.countries[i], m = maxOutput(c);
    return nm(spec, i) + ' has ' + c.workers + ' ' + (c.workers === 1 ? 'worker' : 'workers') + '. With every worker on ' + spec.goods.a.short + ' it makes ' + ph(spec.goods.a, m.a) +
      '; with every worker on ' + spec.goods.b.short + ', ' + ph(spec.goods.b, m.b) + '. Its frontier joins those two points: the most it can make (any point under the line can be made too).';
  }
  function startWords(spec, i) {
    var s = startPoint(spec.countries[i]);
    return 'With no trade, ' + nm(spec, i) + ' puts half its workers’ time on each good and has ' + phrase(spec.goods.a, s.a) + ' and ' + phrase(spec.goods.b, s.b) + '.';
  }
  function costWords(spec, i) {
    var oc = opportunityCost(spec.countries[i]);
    return 'In ' + nm(spec, i) + ', 1 ' + spec.goods.a.one + ' costs ' + phrase(spec.goods.b, oc.a) + ', and 1 ' + spec.goods.b.one + ' costs ' + phrase(spec.goods.a, oc.b) + '.';
  }
  function absoluteWords(spec, good) {
    var G = spec.goods[good], x = spec.countries[0].perWorker[good], y = spec.countries[1].perWorker[good];
    var r = absoluteAdvantage(spec, good);
    if (r === 'neither') return 'Per worker, both countries make ' + ph(G, x) + ', so neither has the absolute advantage in ' + G.short + '.';
    var hi = Math.max(x, y), lo = Math.min(x, y);
    return 'Per worker, ' + nm(spec, r) + ' makes more ' + G.short + ' (' + hi + ' against ' + lo + '), so ' + nm(spec, r) + ' has the absolute advantage in ' + G.short + '.';
  }
  function absoluteNote() { return 'Absolute advantage compares output per worker, not each country’s total.'; }
  function comparativeWords(spec, good) {
    var ca = comparativeAdvantage(spec), G = spec.goods[good], O = good === 'a' ? spec.goods.b : spec.goods.a;
    if (ca.equal) return 'Both countries give up the same amount to make ' + G.short + ', so neither has the comparative advantage in ' + G.short + '.';
    var w = ca[good], o = 1 - w;
    var cw = opportunityCost(spec.countries[w])[good], co = opportunityCost(spec.countries[o])[good];
    return nm(spec, w) + ' gives up less to make ' + G.short + ' (' + phrase(O, cw) + ' for each ' + G.one + ', against ' + fmt(co) + ' in ' + nm(spec, o) + '), so ' + nm(spec, w) + ' has the comparative advantage in ' + G.short + '.';
  }
  function bothWords(spec) {
    var b = betterAtBoth(spec);
    if (b === null) return '';
    var ca = comparativeAdvantage(spec);
    if (ca.equal) return nm(spec, b) + ' makes more of both goods per worker, but the costs are the same in both countries.';
    return nm(spec, b) + ' has the absolute advantage in both goods, but it has the comparative advantage in only one: ' + spec.goods[ca.a === b ? 'a' : 'b'].short + '.';
  }
  function noGainWords(spec) {
    var c0 = opportunityCost(spec.countries[0]);
    return 'The countries give up the same amount: in both, 1 ' + spec.goods.a.one + ' costs ' + phrase(spec.goods.b, c0.a) + '. No rate helps both countries: at ' + rateWords(spec, { p: c0.a.n, q: c0.a.d }) + ' each gets exactly what it gives up, and at any other rate one country is worse off than on its own and would refuse. So there is no gain from trade: neither country has a reason to specialize or to trade.';
  }
  function rangeWords(spec) {
    var rg = tradeRange(spec);
    if (!rg.exists) return noGainWords(spec);
    var B = spec.goods.b;
    return 'A trade can help both countries only if the rate is between their two costs: more than ' + phrase(B, rg.lo) + ' for each ' + spec.goods.a.one + ' (what ' + nm(spec, rg.exporter) + ' gives up) and less than ' + phrase(B, rg.hi) + ' (what ' + nm(spec, rg.importer) + ' gives up).';
  }
  function specializeWords(spec, i) {
    var rg = tradeRange(spec);
    if (!rg.exists) return '';
    var m = maxOutput(spec.countries[i]);
    if (i === rg.exporter) return nm(spec, i) + ' puts every worker on ' + spec.goods.a.short + ' and makes ' + ph(spec.goods.a, m.a) + ' (and no ' + spec.goods.b.short + ').';
    return nm(spec, i) + ' puts every worker on ' + spec.goods.b.short + ' and makes ' + ph(spec.goods.b, m.b) + ' (and no ' + spec.goods.a.short + ').';
  }
  function tradeWords(spec, res) {
    if (!res.ok) return res.words;
    var e = res.exporter, i = res.importer, A = spec.goods.a, B = spec.goods.b;
    if (res.lots === 0) return 'No trade yet: each country keeps what it made.';
    return nm(spec, e) + ' sells ' + ph(A, res.sell) + ' to ' + nm(spec, i) + ' and gets ' + ph(B, res.buy) + ' back. ' +
      nm(spec, e) + ' now has ' + phrase(A, res.after[e].a) + ' and ' + phrase(B, res.after[e].b) + '; ' + nm(spec, i) + ' has ' + phrase(A, res.after[i].a) + ' and ' + phrase(B, res.after[i].b) + '.';
  }
  function diffWords(good, d) {
    if (d.n === 0) return 'the same ' + good.short;
    if (d.n > 0) return fmt(d) + ' more ' + (cmp(d, F(1)) <= 0 ? good.one : good.many);
    var p = F(-d.n, d.d);
    return fmt(p) + ' fewer ' + (cmp(p, F(1)) <= 0 ? good.one : good.many);
  }
  /* Both goods against no trade, in good English: "the same ... as", "... more than". */
  function vsNoTrade(spec, da, db) {
    var a = diffWords(spec.goods.a, da), b = diffWords(spec.goods.b, db);
    if (da.n === 0 && db.n === 0) return a + ' and ' + b + ' as with no trade';
    if (da.n === 0) return a + ' as with no trade, and ' + b;
    if (db.n === 0) return b + ' as with no trade, and ' + a;
    return a + ' and ' + b + ' than with no trade';
  }
  /* One country's result against its start, with no claim that is not true. */
  /* the goods a country has less of than with no trade, as "cloth" or "grain and machines" */
  function lessOf(spec, res, i) {
    var g = res.gain[i], l = [];
    if (g.a.n < 0) l.push(spec.goods.a.short);
    if (g.b.n < 0) l.push(spec.goods.b.short);
    return l.join(' and ');
  }
  function gainWordsFor(spec, res, i) {
    var g = res.gain[i], name = nm(spec, i), t = [], less = lessOf(spec, res, i);
    t.push(name + ' has ' + vsNoTrade(spec, g.a, g.b) + '.');
    if (res.lots > 0 && res.moreOfBoth[i]) t.push('That is more of both goods.');
    if (res.lots > 0) {
      if (res.outside[i] && !less) t.push('Its point is outside its own frontier: it could not make this on its own.');
      else if (res.outside[i]) t.push('Its point is outside its own frontier, but with less of one good (' + less + '), so it is not simply better off.');
      else if (res.side[i] === 'on') t.push('Its point is on its own frontier: it gains nothing from trade at ' + rateWords(spec, res.rate) + ', because it could make this on its own.');
    }
    return t.join(' ');
  }
  function gainWords(spec, res) {
    if (!res.ok) return res.words;
    if (res.lots === 0) return 'No trade: each country has what it made. Choose how many times to trade to see the gain.';
    return gainWordsFor(spec, res, 0) + ' ' + gainWordsFor(spec, res, 1);
  }
  function worldWords(spec, res) {
    var A = spec.goods.a, B = spec.goods.b, w = res.world;
    return 'With each country specializing, the world (both countries together) makes ' + vsNoTrade(spec, sub(w.after.a, w.before.a), sub(w.after.b, w.before.b)) + '. The trade itself only moves goods between the countries: what ' + nm(spec, res.exporter) + ' sells, ' + nm(spec, res.importer) + ' buys (' + ph(A, res.sell) + '), and the other way (' + ph(B, res.buy) + ').';
  }
  function limitsWords() {
    return 'This model leaves out the cost of moving goods between countries, and who inside a country gains or loses. The straight frontier is a simplification: it assumes the cost of one good in terms of the other stays the same.';
  }

  /* ------------------------------------------------- what each step says (and no more) */
  var STEPS = ['Frontiers', 'Costs', 'Advantage', 'Specialize', 'Trade', 'Gains'];
  function costShort(spec, i) {
    var oc = opportunityCost(spec.countries[i]);
    return '1 ' + spec.goods.a.one + ' costs ' + phrase(spec.goods.b, oc.a) + '. 1 ' + spec.goods.b.one + ' costs ' + phrase(spec.goods.a, oc.b) + '.';
  }
  function advLines(spec, i) {
    var ca = comparativeAdvantage(spec), abs = [], same = [], comp = [];
    ['a', 'b'].forEach(function (g) {
      var r = absoluteAdvantage(spec, g);
      if (r === i) abs.push(spec.goods[g].short);
      else if (r === 'neither') same.push(spec.goods[g].short);
      if (ca[g] === i) comp.push(spec.goods[g].short);
    });
    var a = 'Absolute advantage: ' + (abs.length === 2 ? 'both goods' : abs.length ? abs[0] : 'none') + (same.length ? ' (' + same.join(' and ') + ' equal per worker)' : '') + '.';
    var c = 'Comparative advantage: ' + (ca.equal ? 'none (the costs are equal)' : comp.length ? comp[0] : 'none') + '.';
    return [a, c];
  }
  function worldShort(spec, res) {
    var w = res.world;
    return 'World, no trade \u2192 specialized: ' + spec.goods.a.short + ' ' + fmt(w.before.a) + ' \u2192 ' + fmt(w.after.a) + ', ' + spec.goods.b.short + ' ' + fmt(w.before.b) + ' \u2192 ' + fmt(w.after.b) + '.';
  }
  function tradeShort(spec, res, i) {
    var A = spec.goods.a, B = spec.goods.b;
    if (res.lots === 0) return 'Nothing is traded yet.';
    var a = res.after[i];
    if (i === res.exporter) return 'Sells ' + ph(A, res.sell) + ' and gets ' + ph(B, res.buy) + '. Now has ' + phrase(A, a.a) + ' and ' + phrase(B, a.b) + '.';
    return 'Buys ' + ph(A, res.sell) + ' and pays ' + ph(B, res.buy) + '. Now has ' + phrase(A, a.a) + ' and ' + phrase(B, a.b) + '.';
  }
  function gainShort(spec, res, i) {
    var g = res.gain[i], t = vsNoTrade(spec, g.a, g.b) + '.', less = lessOf(spec, res, i);
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (res.lots > 0 && res.moreOfBoth[i]) t += ' More of both.';
    else if (res.lots > 0 && res.side[i] === 'on') t += ' No gain: on its own frontier.';
    else if (res.lots > 0 && res.outside[i] && less) t += ' Outside its own frontier, but with less of one good (' + less + ').';
    return t;
  }
  /* True whatever the sizes of the countries: with one good short, some mix in ONE country gives the world no less of either. */
  var SOME_OF_BOTH = 'in practice one country would go on making some of both.';
  /* The goods of which full specialization leaves the world less than with no trade ('' when none). */
  function worldLoses(spec) {
    var rg = tradeRange(spec);
    if (!rg.exists) return '';
    var m = [maxOutput(spec.countries[0]), maxOutput(spec.countries[1])];
    var l = [];
    if (cmp(F(m[rg.exporter].a), add(F(m[0].a, 2), F(m[1].a, 2))) < 0) l.push(spec.goods.a.short);
    if (cmp(F(m[rg.importer].b), add(F(m[0].b, 2), F(m[1].b, 2))) < 0) l.push(spec.goods.b.short);
    return l.join(' and ');
  }
  function lossWarning(spec) { var l = worldLoses(spec); return l ? 'Here the world ends up making less of one good (' + l + '), so ' + SOME_OF_BOTH : ''; }
  function worldLossWords(spec) { var l = worldLoses(spec); return l ? 'With full specialization the world makes less of one good (' + l + ') than with no trade, so ' + SOME_OF_BOTH : ''; }

  /* What the board says at a step (0 to 5). `res` is the trade the page has chosen (afterTrade's answer) or null.
     Nothing of a later step is in it: the Frontiers text never says cost, the Specialize text never says rate, and
     the word "gain" appears only at Gains (and in the countries' own lines of the Trade step, never). */
  /* the shorter lines the stage falls back on when a long name or a refusal leaves too little room for the graphs: the
     same facts with the numbers and the short names only */
  function tradeCompact(spec, res, i) {
    if (res.lots === 0) return 'Nothing is traded yet.';
    var a = res.after[i], A = spec.goods.a.short, B = spec.goods.b.short;
    return (i === res.exporter ? 'Sells ' + res.sell + ' ' + A + ', gets ' + res.buy + ' ' + B : 'Buys ' + res.sell + ' ' + A + ', pays ' + res.buy + ' ' + B) + '. Now has ' + fmt(a.a) + ' and ' + fmt(a.b) + '.';
  }
  /* the same line with the goods' short names (the goods are replaced, never pieces of words: "pot" is in "pottery") */
  function gainCompact(spec, res, i) {
    function brief(g) { return { one: g.short, many: g.short, short: g.short }; }
    return gainShort({ countries: spec.countries, goods: { a: brief(spec.goods.a), b: brief(spec.goods.b) } }, res, i);
  }
  /* the last resort, when even the short names leave the graphs too small: the numbers, in the order of the axes */
  function worldCompact(spec, res) {
    var w = res.world;
    return 'World, no trade \u2192 specialized: ' + fmt(w.before.a) + ' \u2192 ' + fmt(w.after.a) + ' and ' + fmt(w.before.b) + ' \u2192 ' + fmt(w.after.b) + '.';
  }
  function stepText(spec, step, res, compact, tightWorld) {
    var rg = tradeRange(spec), equal = !rg.exists, n = [nm(spec, 0), nm(spec, 1)], A = spec.goods.a, B = spec.goods.b;
    var out = { top: '', countries: ['', ''], world: '' };
    if (step === 0) {
      out.top = 'A frontier shows the most a country can make with all its workers; any point on or under the line can be made. The dot is what it has with no trade: half its workers’ time on each good.';
      out.countries = [0, 1].map(function (i) { var c = spec.countries[i]; return n[i] + ': ' + c.workers + ' ' + (c.workers === 1 ? 'worker' : 'workers') + '. One worker makes ' + ph(A, c.perWorker.a) + ' or ' + ph(B, c.perWorker.b) + '.'; });
    } else if (step === 1) {
      out.top = 'Opportunity cost is what a country gives up to make one more of a good. On a straight frontier it is the same everywhere along the line.';
      out.countries = [0, 1].map(function (i) { return costShort(spec, i); });
    } else if (step === 2) {
      out.top = 'Absolute advantage is more output per worker. Comparative advantage is the lower opportunity cost.' + (bothWords(spec) ? ' ' + bothWords(spec) : '');
      out.countries = [0, 1].map(function (i) { return advLines(spec, i).join(' '); });
    } else if (step === 3) {
      if (equal) { out.top = 'The costs are equal, so specializing helps neither country.'; }
      else {
        out.top = 'Each country makes only the good it makes at a lower opportunity cost than the other country, and none of the other.';
        out.countries = [0, 1].map(function (i) { return specializeShort(spec, i, rg); });
        if (lossWarning(spec)) out.top += ' ' + lossWarning(spec);
      }
    } else if (step === 4) {
      if (equal) { out.top = 'No rate helps both countries: at ' + rateWords(spec, { p: opportunityCost(spec.countries[0]).a.n, q: opportunityCost(spec.countries[0]).a.d }) + ', the one rate both would accept, each gets exactly what it gives up.'; }
      else {
        out.top = 'A trade helps both countries only if the rate is between their two costs: more than ' + phrase(B, rg.lo) + ' and less than ' + phrase(B, rg.hi) + ' for each ' + A.one + '.';
        if (res && res.ok) { out.countries = [0, 1].map(function (i) { return compact ? tradeCompact(spec, res, i) : tradeShort(spec, res, i); }); out.world = tightWorld ? worldCompact(spec, res) : worldShort(spec, res); }
      }
    } else {
      if (equal) { out.top = 'There is no gain from trade here, so no gain is drawn. ' + noGainWords(spec).split('. ').slice(0, 1).join('') + '.'; }
      else if (res && res.ok) {
        var both = res.outside[0] && res.outside[1], lose = [lessOf(spec, res, 0), lessOf(spec, res, 1)], rw = rateWords(spec, res.rate);
        if (res.lots === 0) out.top = 'Nothing is traded yet, so there is no gain to show. Go back and choose how much to trade.';
        else if (both && res.bothBetter) out.top = 'Each country ends outside its own frontier with more of both goods. The hatched shape is the gain.';
        else if (both && !lose[0] && !lose[1]) out.top = 'Each country ends outside its own frontier with no less of either good. The hatched shape is the gain.';
        else if (both) out.top = 'Each country ends outside its own frontier, but ' + (lose[0] === lose[1] ? 'both have less of one good (' + lose[0] + ')' : [0, 1].filter(function (k) { return lose[k]; }).map(function (k) { return nm(spec, k) + ' has less of one good (' + lose[k] + ')'; }).join(' and ')) + ' than with no trade. The hatched shape is what trade adds beyond the frontier.';
        else {
          var no = res.outside[0] ? 1 : 0, other = 1 - no;
          out.top = 'At ' + rw + ' ' + nm(spec, no) + ' gains nothing: it is on its own frontier. ' + nm(spec, other) + (lose[other] ? ' ends outside its own frontier, but with less of one good (' + lose[other] + '). The hatched shape is what trade adds beyond the frontier.' : ' gets all of the gain (hatched).');
        }
        /* said at Specialize and in the words list too: here it goes first when the graphs need the room */
        if (res.lots > 0 && !tightWorld && lossWarning(spec)) out.top += ' ' + lossWarning(spec);
        out.countries = [0, 1].map(function (i) { return compact ? gainCompact(spec, res, i) : gainShort(spec, res, i); });
        out.world = tightWorld ? worldCompact(spec, res) : worldShort(spec, res);
      }
    }
    return out;
  }
  function specializeShort(spec, i, rg) {
    var m = maxOutput(spec.countries[i]);
    return i === rg.exporter ? 'Every worker makes ' + spec.goods.a.short + ': ' + ph(spec.goods.a, m.a) + ' and no ' + spec.goods.b.short + '.' : 'Every worker makes ' + spec.goods.b.short + ': ' + ph(spec.goods.b, m.b) + ' and no ' + spec.goods.a.short + '.';
  }
  /* The full sentences for every step up to `step` (for the page's "in words" list). */
  function detailLines(spec, step, res) {
    var L = [];
    var rg = tradeRange(spec);
    if (step >= 0) { L.push(frontierWords(spec, 0), frontierWords(spec, 1), startWords(spec, 0), startWords(spec, 1)); }
    if (step >= 1) { L.push(costWords(spec, 0), costWords(spec, 1)); }
    if (step >= 2) {
      L.push(absoluteWords(spec, 'a'), absoluteWords(spec, 'b'), absoluteNote(), comparativeWords(spec, 'a'), comparativeWords(spec, 'b'));
      if (bothWords(spec)) L.push(bothWords(spec));
    }
    if (step >= 3) {
      if (rg.exists) { L.push(specializeWords(spec, 0), specializeWords(spec, 1)); if (worldLossWords(spec)) L.push(worldLossWords(spec)); }
      else L.push('The costs are equal, so specializing helps neither country.');
    }
    if (step >= 4) {
      L.push(rangeWords(spec));
      if (rg.exists && res && res.ok) { L.push(tradeWords(spec, res), worldWords(spec, res)); }
    }
    if (step >= 5) {
      if (rg.exists && res && res.ok) { L.push(checkRate(spec, res.rate).words, gainWords(spec, res)); if (res.lots > 0 && worldLossWords(spec)) L.push(worldLossWords(spec)); }
      else if (!rg.exists) L.push('There is no gain from trade here, so none is drawn.');
      L.push(limitsWords());
    }
    return L;
  }

  /* ------------------------------------------------------ chart scales */
  /* An axis from 0: a step from 1, 2, 5 times a power of ten and a maximum that covers `v` (4 to 8 steps). */
  function axisFor(v) {
    var need = Math.max(v, 1);
    var p0 = Math.floor(Math.log10(need)) - 1;
    for (var p = p0; p <= p0 + 3; p++) {
      var mults = [1, 2, 5];
      for (var k = 0; k < mults.length; k++) {
        var step = mults[k] * Math.pow(10, p);
        if (step < 1) continue;
        var count = Math.ceil(need / step);
        if (count <= 8) return { max: Math.max(2, count) * step, step: step };
      }
    }
    return { max: Math.ceil(need), step: Math.ceil(need) };
  }
  /* What each country's graph must hold: its frontier, and (when `withTrade`) the trade's points. */
  function extents(spec, res, withTrade) {
    return [0, 1].map(function (k) {
      var m = maxOutput(spec.countries[k]), a = m.a, b = m.b;
      if (withTrade && res && res.ok) { a = Math.max(a, num(res.after[k].a)); b = Math.max(b, num(res.after[k].b)); }
      return { a: a, b: b };
    });
  }
  /* The axes of the two graphs. They share one scale when each country's frontier fills at least 30% of the shared
     axes in both directions; otherwise each has its own and `note` says so. */
  function chartScales(spec, res, withTrade) {
    var ex = extents(spec, res, withTrade);
    var ax = [axisFor(ex[0].a), axisFor(ex[1].a)], ay = [axisFor(ex[0].b), axisFor(ex[1].b)];
    var sx = axisFor(Math.max(ex[0].a, ex[1].a)), sy = axisFor(Math.max(ex[0].b, ex[1].b));
    var fill = Math.min(ex[0].a / sx.max, ex[1].a / sx.max, ex[0].b / sy.max, ex[1].b / sy.max);
    var shared = fill >= 0.3;
    var scales = shared ? [{ x: sx, y: sy }, { x: sx, y: sy }] : [{ x: ax[0], y: ay[0] }, { x: ax[1], y: ay[1] }];
    var note = shared ? '' : 'The two graphs use different scales: read the numbers on each axis.';
    return { shared: shared, scales: scales, note: note };
  }

  root.PpfModel = {
    LIMITS: LIMITS, F: F, add: add, sub: sub, mul: mul, div: div, cmp: cmp, isInt: isInt, num: num, fmt: fmt, gcd: gcd,
    plain: plain, phrase: phrase, cleanName: cleanName, sameName: sameName, parseWhole: parseWhole, validate: validate,
    maxOutput: maxOutput, startPoint: startPoint, opportunityCost: opportunityCost, frontierAt: frontierAt, sideOfFrontier: sideOfFrontier,
    absoluteAdvantage: absoluteAdvantage, comparativeAdvantage: comparativeAdvantage, betterAtBoth: betterAtBoth,
    tradeRange: tradeRange, rateKind: rateKind, validRate: validRate, reduceRate: reduceRate, rateFrac: rateFrac, checkRate: checkRate, rateWords: rateWords,
    simplestBetween: simplestBetween, lotsInfo: lotsInfo, afterTrade: afterTrade, rateOptions: rateOptions, defaultTrade: defaultTrade,
    perWorkerWords: perWorkerWords, frontierWords: frontierWords, startWords: startWords, costWords: costWords,
    absoluteWords: absoluteWords, absoluteNote: absoluteNote, comparativeWords: comparativeWords, bothWords: bothWords,
    noGainWords: noGainWords, rangeWords: rangeWords, specializeWords: specializeWords, tradeWords: tradeWords,
    gainWords: gainWords, gainWordsFor: gainWordsFor, worldWords: worldWords, limitsWords: limitsWords, diffWords: diffWords,
    axisFor: axisFor, extents: extents, chartScales: chartScales,
    STEPS: STEPS, worldLoses: worldLoses, lossWarning: lossWarning, vsNoTrade: vsNoTrade, worldLossWords: worldLossWords, lessOf: lessOf, stepText: stepText, detailLines: detailLines, costShort: costShort, advLines: advLines, worldShort: worldShort, tradeShort: tradeShort, gainShort: gainShort
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PpfModel;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
