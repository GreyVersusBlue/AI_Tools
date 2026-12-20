/* wp-hs.js — 081's grades 9-12 (Algebra 1) word problems (wishlist WM18). A
   plain script that publishes one global, `WpHigh`, so the page can call it and
   a pure-Node suite can import it: the same shape as wp-topics.js's `WpTopics`.

   Nothing here touches the page, storage or Math.random: a problem is a pure
   function of the rng the page hands in, so the same seed gives the same sheet
   and a suite can draw thousands of them.

   A problem is { text, answer, value, work, op: 'topic', topic, kind, nums }:
     answer  the display string, with its unit: "6 months", "$220", "12 and 13".
     value   the answer as a number (dollars for money, the smaller integer for
             a pair), for a suite to check.
     work    the key line, the steps written out.
     nums    the numbers the story gives, in the order they appear in the text,
             and the only digits in the text.
   There is no `eq`: a topic problem's key already shows its working.

   make(topic, rng, ctx) draws, in this order: the kind, a name, an item, then
   the kind's own draws. `ctx = { names, items }` is the page's own NAMES and
   ITEMS (this module uses the names; no kind here needs the items). Every kind
   builds from the answer up, so every answer is exact: the meeting point of
   two plans, the time two travellers meet, the first of a run of consecutive
   integers are all whole numbers chosen first, and the story's numbers follow
   from them. The one place an answer needs rounding is "growth-compare"
   (compound interest): it is rounded to the nearest cent, the question says so
   and so does the key, and a draw whose exact value sits on a half cent is
   thrown away. Retries are bounded, with a fixed fallback, so no rng can loop
   for ever.

   Topics: linear (a starting amount plus a rate), plans (two costs that meet),
   drt (distance, rate and time), consecutive (consecutive integers), growth
   (percent growth, depreciation, simple and compound interest, half-life). */
(function (global) {
  'use strict';

  function randInt(rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; }
  function pick(rng, arr) { return arr[randInt(rng, 0, arr.length - 1)]; }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function lcm(a, b) { return a / gcd(a, b) * b; }
  function otherName(rng, names, name) { return pick(rng, names.filter(function (n) { return n !== name; })); }

  /* Money in whole cents to "$9", "$9.50" or "$1,250". */
  function money(cents) {
    var d = Math.floor(cents / 100), c = cents % 100;
    var ds = String(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return '$' + ds + (c ? '.' + (c < 10 ? '0' : '') + c : '');
  }
  /* Whole dollars: money(d * 100). */
  function usd(d) { return money(d * 100); }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  /* A percent as the decimal a student multiplies by: 125 -> "1.25", 85 -> "0.85". */
  function dec(pct) { return String(pct / 100); }
  /* "a $40 fee", "an $18 fee": the article follows how the amount is spoken. */
  function fee(d) { var s = String(d); return (/^8/.test(s) || d === 11 || d === 18 ? 'an ' : 'a ') + usd(d); }
  /* A coefficient of 1 is not written: "d", not "1d". */
  function co(k) { return k === 1 ? '' : String(k); }
  var SUP = { 2: '²', 3: '³', 4: '⁴', 5: '⁵' };

  /* ---------- linear models ---------- */
  var BILLS = [   /* a starting amount A plus r for each of g */
    { A: [15, 40], r: [2, 8], g: [3, 12],
      text: function (x) { return x.name + '’s phone plan costs ' + usd(x.A) + ' a month plus ' + usd(x.r) + ' for each gigabyte of data. This month ' + x.name + ' used ' + x.g + ' gigabytes. What is ' + x.name + '’s bill for the month?'; } },
    { A: [3, 6], r: [2, 4], g: [5, 15],
      text: function (x) { return 'A taxi charges ' + fee(x.A) + ' flat fee plus ' + usd(x.r) + ' for each mile. How much does a ride of ' + x.g + ' miles cost?'; } },
    { A: [40, 80], r: [35, 65], g: [2, 6],
      text: function (x) { return 'A plumber charges ' + fee(x.A) + ' service fee plus ' + usd(x.r) + ' for each hour of work. How much does a job that takes ' + x.g + ' hours cost?'; } }
  ];
  var SAVERS = [
    function (x) { return x.name + ' has ' + usd(x.S) + ' in a savings jar and adds ' + usd(x.d) + ' every week. After how many weeks will the jar have ' + usd(x.T) + '?'; },
    function (x) { return x.name + ' is saving for a bike and has ' + usd(x.S) + ' already. Each week ' + x.name + ' earns ' + usd(x.d) + ' mowing lawns and saves all of it. After how many weeks will ' + x.name + ' have ' + usd(x.T) + ' in all?'; }
  ];
  var FALLERS = [   /* start = r t + left, an amount that drops by r each unit of time */
    { left: [4, 14], r: [2, 3], t: [3, 8], unit: ' centimeters',
      text: function (x) { return 'A candle is ' + x.H + ' centimeters tall when it is lit. It burns down ' + x.r + ' centimeters every hour. How tall is the candle after ' + x.t + ' hours?'; } },
    { left: [6, 20], r: [2, 4], t: [3, 8], unit: ' gallons',
      text: function (x) { return 'A fish tank has ' + x.H + ' gallons of water in it. While it is being cleaned, the water is pumped out at a steady ' + x.r + ' gallons per minute. How many gallons are left after ' + x.t + ' minutes?'; } },
    { left: [10, 40], r: [4, 12], t: [3, 8], money: true,
      text: function (x) { return x.name + ' has a gift card with ' + usd(x.H) + ' on it and spends ' + usd(x.r) + ' from it every week on snacks. How much is left on the card after ' + x.t + ' weeks?'; } }
  ];
  var RATERS = [   /* two readings of a steady change: value1 after u1, value2 after u2 */
    { base: [5, 30], r: [4, 10], u1: [2, 5], gap: [2, 6], per: ' gallons per minute',
      text: function (x) { return 'A wading pool already had some water in it when a hose was turned on. The pool has ' + x.v1 + ' gallons after ' + x.u1 + ' minutes of filling and ' + x.v2 + ' gallons after ' + x.u2 + ' minutes. The water flows in at a steady rate. How many gallons flow in each minute?'; } },
    { base: [10, 40], r: [4, 12], u1: [2, 5], gap: [2, 5], per: ' centimeters per week',
      text: function (x) { return 'A sunflower is ' + x.v1 + ' centimeters tall ' + x.u1 + ' weeks after it was transplanted and ' + x.v2 + ' centimeters tall ' + x.u2 + ' weeks after it was transplanted. It grows at a steady rate. How many centimeters does it grow each week?'; } },
    { base: [2, 6], r: [2, 4], u1: [3, 8], gap: [2, 6], money: true,
      text: function (x) { return 'A taxi charges a flat fee plus the same amount for each mile. A ride of ' + x.u1 + ' miles costs ' + usd(x.v1) + ' and a ride of ' + x.u2 + ' miles costs ' + usd(x.v2) + '. How much does the taxi charge for each mile?'; } }
  ];

  /* ---------- comparing two plans ---------- */
  /* Plan A has the larger starting fee and the smaller rate, so the two costs
     meet at x: a = b + (q − p) x. Whole dollars throughout. */
  var PLANS = [
    { places: 'gyms', many: 'months', names: ['Gym A', 'Gym B'], p: [20, 40], dq: [5, 15], b: [10, 40], x: [3, 10], mMax: 24,
      intro: function (x) { return 'Gym A charges ' + fee(x.a) + ' joining fee plus ' + usd(x.p) + ' a month. Gym B charges ' + fee(x.b) + ' joining fee plus ' + usd(x.q) + ' a month.'; },
      use: function (name, m) { return name + ' plans to be a member for ' + m + ' months.'; } },
    { places: 'rental shops', many: 'hours', names: ['Rental shop A', 'Rental shop B'], p: [6, 12], dq: [2, 6], b: [4, 15], x: [2, 6], mMax: 8,
      intro: function (x) { return 'Rental shop A charges ' + fee(x.a) + ' fee plus ' + usd(x.p) + ' an hour to rent a kayak. Rental shop B charges ' + fee(x.b) + ' fee plus ' + usd(x.q) + ' an hour.'; },
      use: function (name, m) { return name + ' wants to rent a kayak for ' + m + ' hours.'; } },
    { places: 'print shops', many: 'posters', names: ['Print shop A', 'Print shop B'], p: [2, 6], dq: [1, 3], b: [5, 20], x: [5, 15], mMax: 30,
      intro: function (x) { return 'Print shop A charges ' + fee(x.a) + ' setup fee plus ' + usd(x.p) + ' for each poster. Print shop B charges ' + fee(x.b) + ' setup fee plus ' + usd(x.q) + ' for each poster.'; },
      use: function (name, m) { return name + ' needs ' + m + ' posters printed.'; } }
  ];
  function planInputs(rng, c) {
    var p = randInt(rng, c.p[0], c.p[1]), dq = randInt(rng, c.dq[0], c.dq[1]), b = randInt(rng, c.b[0], c.b[1]), x = randInt(rng, c.x[0], c.x[1]);
    return { c: c, p: p, q: p + dq, b: b, a: b + dq * x, dq: dq, x: x };
  }
  function planEquation(v) {
    return usd(v.a) + ' + ' + usd(v.p) + 'n = ' + usd(v.b) + ' + ' + usd(v.q) + 'n, so ' +
      (v.dq === 1 ? 'n = ' + v.x : usd(v.a - v.b) + ' = ' + usd(v.dq) + 'n and n = ' + v.x);
  }

  /* ---------- distance, rate and time ---------- */
  var APART = [
    { what: 'planes', place: 'airport', r: [350, 550], t: [2, 5], fly: 'fly', flies: 'flies' },
    { what: 'trains', place: 'station', r: [40, 90], t: [2, 5], fly: 'travel', flies: 'travels' }
  ];
  /* A car leaves h hours after a truck and catches it t hours later: the truck's
     r1 times (h + t) equals the car's (r1 + d) times t, so t = r1 h / d. Every
     whole combination with t from 2 to 6 and the car at most 70 is listed once, here, so a draw is
     a single pick. */
  var CHASES = (function () {
    var out = [];
    for (var r1 = 30; r1 <= 60; r1 += 5) for (var h = 1; h <= 3; h++) for (var d = 5; d <= 30; d += 5) {
      var t = r1 * h / d;
      if (t === Math.floor(t) && t >= 2 && t <= 6 && r1 + d <= 75) out.push({ r1: r1, h: h, d: d, t: t });
    }
    return out;
  })();
  /* The head start in words: "an hour" (not "1 hours"), else the number. */
  function later(h) { return h === 1 ? 'an hour' : h + ' hours'; }
  var CHASE_CTX = [
    function (x, r2) { return 'A truck leaves a depot and drives down a highway at ' + x.r1 + ' miles per hour. A car leaves the same depot ' + later(x.h) + ' later and follows at ' + r2 + ' miles per hour. How many hours after the car leaves does it catch the truck?'; },
    function (x, r2) { return 'A delivery van leaves a warehouse and heads north on a highway at ' + x.r1 + ' miles per hour. A sedan leaves the same warehouse ' + later(x.h) + ' later and follows the same road at ' + r2 + ' miles per hour. How many hours after the sedan leaves does it catch the van?'; },
    function (x, r2) { return x.name + ' leaves the city and drives toward the coast at ' + x.r1 + ' miles per hour. ' + x.name2 + ' leaves the same city ' + later(x.h) + ' later, takes the same road and drives at ' + r2 + ' miles per hour. How many hours after ' + x.name2 + ' leaves does ' + x.name2 + ' catch up to ' + x.name + '?'; },
    function (x, r2) { return 'A bus leaves a station and drives along a highway at ' + x.r1 + ' miles per hour. ' + x.name + ' leaves the same station ' + later(x.h) + ' later in a car and drives at ' + r2 + ' miles per hour. How many hours after ' + x.name + ' leaves does the car catch the bus?'; }
  ];
  /* A round trip of D miles (60 to 300 in tens) at two speeds (30 to 70 in
     fives) that both divide D, so each leg is a whole number of hours, and the
     driving is at most 8 hours in all. */
  var ROUNDS = (function () {
    var out = [];
    for (var D = 60; D <= 300; D += 10) {
      var sp = [];
      for (var s = 30; s <= 70; s += 5) if (D % s === 0) sp.push(s);
      sp.forEach(function (r1) { sp.forEach(function (r2) { if (r1 !== r2 && D / r1 + D / r2 <= 8) out.push({ D: D, r1: r1, r2: r2 }); }); });
    }
    return out;
  })();
  var PLACES = ['a lake', 'the beach', 'a campground', 'a state park', 'the mountains', 'a ski resort'];

  /* ---------- consecutive integers ---------- */
  /* ---------- growth and decay ---------- */
  var GROWERS = [
    { r: [5, 10], t: [2, 3], round: 100, unit: ' people',
      text: function (x) { return 'The population of a town is ' + commas(x.P) + ' people. It grows by ' + x.r + '% each year. If this keeps up, how many people will live in the town after ' + x.t + ' years?'; } },
    { r: [10, 20, 25], t: [2, 3], round: 100, unit: ' followers',
      text: function (x) { return 'A band’s page has ' + commas(x.P) + ' followers. The number of followers grows by ' + x.r + '% each month. How many followers will the page have after ' + x.t + ' months?'; } }
  ];
  var DEPRECIATORS = [
    { thing: 'laptop', V: [500, 1500], r: [20, 25, 30], t: [2, 3], round: 50 },
    { thing: 'phone', V: [400, 1200], r: [20, 25, 30, 40], t: [2, 3], round: 50 },
    { thing: 'car', V: [18000, 40000], r: [10, 15, 20, 25], t: [2, 3], round: 500 }
  ];
  var HALVES = [
    { M: [160, 320], h: [4, 5, 6], n: [2, 3, 4], unit: ' milligrams',
      text: function (x) { return x.name + ' drinks a large coffee with ' + x.M + ' milligrams of caffeine. The amount of caffeine in the body is cut in half every ' + x.h + ' hours. How many milligrams are left after ' + x.T + ' hours?'; } },
    { M: [200, 800], h: [2, 3, 4], n: [2, 3, 4], unit: ' milligrams',
      text: function (x) { return 'A patient takes a dose of ' + x.M + ' milligrams of a medicine. The amount in the blood is cut in half every ' + x.h + ' hours. How many milligrams are left after ' + x.T + ' hours?'; } },
    { M: [40, 320], h: [2, 3, 4, 5, 6, 8], n: [2, 3, 4], unit: ' grams',
      text: function (x) { return 'A lab sample has ' + x.M + ' grams of a radioactive isotope with a half-life of ' + x.h + ' days. How many grams of the isotope are left after ' + x.T + ' days?'; } }
  ];

  /* Money in cents after t yearly steps of (100 + pct)/100, or null when a step
     would not come out in whole units (a count of people, or a cent). */
  function stepChain(start, pct, t) {
    var out = [start], v = start;
    for (var i = 0; i < t; i++) {
      var w = v * (100 + pct);
      if (w % 100 !== 0) return null;
      v = w / 100; out.push(v);
    }
    return out;
  }
  /* A start value, a multiple of `round`, that stays whole for t steps of pct. */
  function exactStart(rng, pct, t, lo, hi, round) {
    var step = 100 / gcd(100 + pct, 100);
    var unit = lcm(Math.pow(step, t), round);
    var jMin = Math.max(1, Math.ceil(lo / unit)), jMax = Math.max(jMin, Math.floor(hi / unit));
    return unit * randInt(rng, jMin, jMax);
  }
  function chainWork(chain, mult, fmt) {
    var parts = [];
    for (var i = 0; i < chain.length - 1; i++) parts.push(fmt(chain[i]) + ' × ' + mult + ' = ' + fmt(chain[i + 1]));
    return parts.join(', then ');
  }

  /* The same balance when the bank rounds to the cent every year, for a draw
     where both ways give one answer (so a student who rounds each year is not
     marked wrong). */
  function yearlyCents(pC, r, t) {
    var v = pC;
    for (var i = 0; i < t; i++) {
      var num = v * (100 + r), q = Math.floor(num / 100), rem = num - q * 100;
      v = rem * 2 >= 100 ? q + 1 : q;
    }
    return v;
  }
  /* Compound balance in cents, rounded half up, or null on a half-cent tie. */
  function compoundCents(pC, r, t) {
    var num = pC * Math.pow(100 + r, t), den = Math.pow(100, t);
    var q = Math.floor(num / den), rem = num - q * den;
    if (rem * 2 === den) return null;
    return rem * 2 > den ? q + 1 : q;
  }

  /* ---------- kinds ----------
     Each kind: draw(rng, name, item, ctx) -> the kind's inputs, and
     build(inputs) -> { text, answer, value, work, nums }. `build` is pure, so a
     suite's spot checks can hand it exact numbers. */
  function agrees(P, r, t) { var c = compoundCents(P * 100, r, t); return c !== null && c === yearlyCents(P * 100, r, t); }
  var KINDS = {
    linear: [
      { id: 'linear-value', label: 'Starting amount plus a rate',
        draw: function (rng, name) {
          var c = pick(rng, BILLS);
          return { name: name, c: c, A: randInt(rng, c.A[0], c.A[1]), r: randInt(rng, c.r[0], c.r[1]), g: randInt(rng, c.g[0], c.g[1]) };
        },
        build: function (x) {
          var total = x.r * x.g + x.A;
          return { text: x.c.text(x), answer: usd(total), value: total,
            work: usd(x.r) + ' × ' + x.g + ' + ' + usd(x.A) + ' = ' + usd(x.r * x.g) + ' + ' + usd(x.A) + ' = ' + usd(total),
            nums: [x.A, x.r, x.g] };
        } },
      { id: 'linear-solve', label: 'How long to reach a goal',
        draw: function (rng, name) {
          var S = randInt(rng, 20, 150), d = randInt(rng, 5, 25), w = randInt(rng, 4, 16);
          return { name: name, fn: pick(rng, SAVERS), S: S, d: d, w: w, T: S + d * w };
        },
        build: function (x) {
          return { text: x.fn(x), answer: x.w + ' weeks', value: x.w,
            work: '(' + usd(x.T) + ' − ' + usd(x.S) + ') ÷ ' + usd(x.d) + ' = ' + usd(x.T - x.S) + ' ÷ ' + usd(x.d) + ' = ' + x.w,
            nums: [x.S, x.d, x.T] };
        } },
      { id: 'linear-falling', label: 'Something that goes down at a steady rate',
        draw: function (rng, name) {
          var c = pick(rng, FALLERS), r = randInt(rng, c.r[0], c.r[1]), t = randInt(rng, c.t[0], c.t[1]), left = randInt(rng, c.left[0], c.left[1]);
          return { name: name, c: c, r: r, t: t, left: left, H: r * t + left };
        },
        build: function (x) {
          var f = x.c.money ? usd : String;
          return { text: x.c.text(x), answer: f(x.left) + (x.c.unit || ''), value: x.left,
            work: f(x.H) + ' − ' + f(x.r) + ' × ' + x.t + ' = ' + f(x.H) + ' − ' + f(x.r * x.t) + ' = ' + f(x.left),
            nums: [x.H, x.r, x.t] };
        } },
      { id: 'linear-rate', label: 'Find the rate from two readings',
        draw: function (rng) {
          var c = pick(rng, RATERS), r = randInt(rng, c.r[0], c.r[1]), base = randInt(rng, c.base[0], c.base[1]);
          var u1 = randInt(rng, c.u1[0], c.u1[1]), gap = randInt(rng, c.gap[0], c.gap[1]);
          return { c: c, r: r, u1: u1, u2: u1 + gap, v1: base + r * u1, v2: base + r * (u1 + gap) };
        },
        build: function (x) {
          var f = x.c.money ? usd : String;
          return { text: x.c.text(x), answer: x.c.money ? usd(x.r) + ' per mile' : x.r + x.c.per, value: x.r,
            work: '(' + f(x.v2) + ' − ' + f(x.v1) + ') ÷ (' + x.u2 + ' − ' + x.u1 + ') = ' + f(x.v2 - x.v1) + ' ÷ ' + (x.u2 - x.u1) + ' = ' + f(x.r),
            nums: x.c.money ? [x.u1, x.v1, x.u2, x.v2] : [x.v1, x.u1, x.v2, x.u2] };
        } }
    ],

    plans: [
      { id: 'plans-equal', label: 'When do two plans cost the same',
        draw: function (rng) { return planInputs(rng, pick(rng, PLANS)); },
        build: function (v) {
          return { text: v.c.intro(v) + ' For how many ' + v.c.many + ' is the total cost the same at both ' + v.c.places + '?',
            answer: v.x + ' ' + v.c.many, value: v.x,
            work: 'With n ' + v.c.many + ': ' + planEquation(v), nums: [v.a, v.p, v.b, v.q] };
        } },
      { id: 'plans-cost', label: 'What is the cost where two plans meet',
        draw: function (rng) { return planInputs(rng, pick(rng, PLANS)); },
        build: function (v) {
          var cost = v.b + v.q * v.x;
          return { text: v.c.intro(v) + ' The total cost is the same at both ' + v.c.places + ' for a certain number of ' + v.c.many + '. What is that total cost?',
            answer: usd(cost), value: cost,
            work: 'With n ' + v.c.many + ': ' + planEquation(v) + ', so the cost is ' + usd(v.a) + ' + ' + usd(v.p) + ' × ' + v.x + ' = ' + usd(cost), nums: [v.a, v.p, v.b, v.q] };
        } },
      { id: 'plans-pick', label: 'Which plan is cheaper for a given amount',
        draw: function (rng, name) {
          var v = planInputs(rng, pick(rng, PLANS)), m;
          do { m = randInt(rng, 2, v.c.mMax); } while (m === v.x);
          v.m = m; v.name = name;
          return v;
        },
        build: function (v) {
          var costA = v.a + v.p * v.m, costB = v.b + v.q * v.m, d = Math.abs(costA - costB);
          var cheaper = costA < costB ? v.c.names[0] : v.c.names[1];
          return { text: v.c.intro(v) + ' ' + v.c.use(v.name, v.m) + ' Which is cheaper, and by how much?',
            answer: cheaper + ' is cheaper by ' + usd(d), value: d,
            work: v.c.names[0] + ': ' + usd(v.a) + ' + ' + usd(v.p) + ' × ' + v.m + ' = ' + usd(costA) + '; ' + v.c.names[1] + ': ' + usd(v.b) + ' + ' + usd(v.q) + ' × ' + v.m + ' = ' + usd(costB) + '; the difference is ' + usd(d),
            nums: [v.a, v.p, v.b, v.q, v.m] };
        } },
      { id: 'plans-savings', label: 'When do two savers have the same amount',
        draw: function (rng, name, item, ctx) {
          var p = randInt(rng, 5, 15), dq = randInt(rng, 3, 10), b = randInt(rng, 10, 60), x = randInt(rng, 3, 12);
          return { name: name, name2: otherName(rng, ctx.names, name), p: p, q: p + dq, b: b, a: b + dq * x, dq: dq, x: x };
        },
        build: function (v) {
          return { text: v.name + ' has ' + usd(v.a) + ' and saves ' + usd(v.p) + ' each week. ' + v.name2 + ' has ' + usd(v.b) + ' and saves ' + usd(v.q) + ' each week. After how many weeks will they have the same amount?',
            answer: v.x + ' weeks', value: v.x,
            work: 'With n weeks: ' + planEquation(v), nums: [v.a, v.p, v.b, v.q] };
        } }
    ],

    drt: [
      { id: 'drt-meet', label: 'Two travellers meet',
        draw: function (rng, name, item, ctx) {
          var r1 = randInt(rng, 8, 14), r2 = randInt(rng, 8, 14), t = randInt(rng, 2, 4);
          return { name: name, name2: otherName(rng, ctx.names, name), r1: r1, r2: r2, t: t, D: (r1 + r2) * t };
        },
        build: function (x) {
          return { text: x.name + ' and ' + x.name2 + ' start at the two ends of a straight bike trail ' + x.D + ' miles long. They leave at the same time and ride toward each other, ' + x.name + ' at ' + x.r1 + ' miles per hour and ' + x.name2 + ' at ' + x.r2 + ' miles per hour. After how many hours do they meet?',
            answer: x.t + ' hours', value: x.t,
            work: x.D + ' ÷ (' + x.r1 + ' + ' + x.r2 + ') = ' + x.D + ' ÷ ' + (x.r1 + x.r2) + ' = ' + x.t, nums: [x.D, x.r1, x.r2] };
        } },
      { id: 'drt-chase', label: 'Catching up after a head start',
        draw: function (rng, name, item, ctx) {
          var c = pick(rng, CHASES), f = randInt(rng, 0, CHASE_CTX.length - 1);
          return { f: f, name: name, name2: otherName(rng, ctx.names, name), r1: c.r1, h: c.h, d: c.d, t: c.t };
        },
        build: function (x) {
          var r2 = x.r1 + x.d, f = CHASE_CTX[x.f || 0];
          return { text: f({ r1: x.r1, h: x.h, name: x.name || 'Maya', name2: x.name2 || 'Ethan' }, r2),
            answer: x.t + ' hours', value: x.t,
            work: 'The first driver is ' + x.r1 + ' × ' + x.h + ' = ' + (x.r1 * x.h) + ' miles ahead, and the second gains ' + r2 + ' − ' + x.r1 + ' = ' + x.d + ' miles each hour, so ' + (x.r1 * x.h) + ' ÷ ' + x.d + ' = ' + x.t,
            nums: x.h === 1 ? [x.r1, r2] : [x.r1, x.h, r2] };
        } },
      { id: 'drt-round', label: 'A round trip at two speeds',
        draw: function (rng, name) { var c = pick(rng, ROUNDS); return { name: name, place: pick(rng, PLACES), D: c.D, r1: c.r1, r2: c.r2 }; },
        build: function (x) {
          var L = lcm(x.r1, x.r2), a = L / x.r1, b = L / x.r2, T = x.D / x.r1 + x.D / x.r2;
          return { text: x.name + ' drives from home to ' + (x.place || 'a lake') + ' at ' + x.r1 + ' miles per hour and drives back the same way at ' + x.r2 + ' miles per hour. The driving takes ' + T + ' hours in all. How many miles is it from home to ' + (x.place ? x.place.replace(/^a /, 'the ') : 'the lake') + '?',
            answer: x.D + ' miles', value: x.D,
            work: 'd ÷ ' + x.r1 + ' + d ÷ ' + x.r2 + ' = ' + T + '. Multiply by ' + L + ': ' + co(a) + 'd + ' + co(b) + 'd = ' + (T * L) + ', so ' + (a + b) + 'd = ' + (T * L) + ' and d = ' + x.D + ' miles',
            nums: [x.r1, x.r2, T] };
        } },
      { id: 'drt-apart', label: 'Opposite directions, find a speed',
        draw: function (rng) {
          var c = pick(rng, APART), r1 = randInt(rng, c.r[0] / 10, c.r[1] / 10) * 10, r2 = randInt(rng, c.r[0] / 10, c.r[1] / 10) * 10, t = randInt(rng, c.t[0], c.t[1]);
          return { c: c, r1: r1, r2: r2, t: t, D: (r1 + r2) * t };
        },
        build: function (x) {
          var c = x.c, S = x.D / x.t;
          return { text: 'Two ' + c.what + ' leave the same ' + c.place + ' at the same time and ' + c.fly + ' in opposite directions. One ' + c.flies + ' at ' + commas(x.r1) + ' miles per hour. After ' + x.t + ' hours the ' + c.what + ' are ' + commas(x.D) + ' miles apart. How fast does the other ' + c.what.slice(0, -1) + ' go, in miles per hour?',
            answer: commas(x.r2) + ' miles per hour', value: x.r2,
            work: commas(x.D) + ' ÷ ' + x.t + ' = ' + commas(S) + ' miles per hour together, then ' + commas(S) + ' − ' + commas(x.r1) + ' = ' + commas(x.r2),
            nums: [x.r1, x.t, x.D] };
        } }
    ],

    consecutive: [
      { id: 'consec-pages', label: 'Facing pages',
        draw: function (rng, name) { return { name: name, n: 2 * randInt(rng, 10, 150) }; },
        build: function (x) {
          var S = 2 * x.n + 1;
          return { text: x.name + ' opens a book to two facing pages. The page numbers are consecutive integers, and they add up to ' + S + '. What is the smaller page number?',
            answer: 'page ' + x.n, value: x.n,
            work: 'n + (n + 1) = ' + S + ', so 2n + 1 = ' + S + ', 2n = ' + (S - 1) + ' and n = ' + x.n, nums: [S] };
        } },
      { id: 'consec-three', label: 'Three in a row',
        draw: function (rng) { return { n: randInt(rng, 100, 398) }; },
        build: function (x) {
          var S = 3 * x.n + 3;
          return { text: 'Three lockers side by side have consecutive numbers. Their numbers add up to ' + S + '. What is the greatest of the three locker numbers?',
            answer: 'locker ' + (x.n + 2), value: x.n + 2,
            work: 'n + (n + 1) + (n + 2) = ' + S + ', so 3n + 3 = ' + S + ', 3n = ' + (S - 3) + ' and n = ' + x.n + '. The greatest is n + 2 = ' + (x.n + 2), nums: [S] };
        } },
      { id: 'consec-houses', label: 'Next-door houses',
        draw: function (rng) {
          var odd = randInt(rng, 0, 1), k = randInt(rng, 50, 199);
          return { odd: odd === 1, n: 2 * k + (odd === 1 ? 1 : 0) };
        },
        build: function (x) {
          var S = 2 * x.n + 2;
          return { text: 'Two neighboring houses on one side of Maple Street have consecutive ' + (x.odd ? 'odd' : 'even') + ' house numbers. The two numbers add up to ' + S + '. What is the larger house number?',
            answer: 'house ' + (x.n + 2), value: x.n + 2,
            work: 'n + (n + 2) = ' + S + ', so 2n + 2 = ' + S + ', 2n = ' + (S - 2) + ' and n = ' + x.n + '. The larger is n + 2 = ' + (x.n + 2), nums: [S] };
        } },
      { id: 'consec-product', label: 'Product of two in a row',
        draw: function (rng, name) { return { name: name, n: randInt(rng, 5, 25) }; },
        build: function (x) {
          var P = x.n * (x.n + 1);
          return { text: x.name + ' is thinking of two consecutive positive integers. Their product is ' + P + '. What are the two integers?',
            answer: x.n + ' and ' + (x.n + 1), value: x.n,
            work: 'n(n + 1) = ' + P + ', so n² + n − ' + P + ' = 0 and (n − ' + x.n + ')(n + ' + (x.n + 1) + ') = 0. Only n = ' + x.n + ' is positive, so the integers are ' + x.n + ' and ' + (x.n + 1), nums: [P] };
        } }
    ],

    growth: [
      { id: 'growth-percent', label: 'Percent growth',
        draw: function (rng) {
          var c = pick(rng, GROWERS), r = pick(rng, c.r), t = pick(rng, c.t);
          return { c: c, r: r, t: t, P: exactStart(rng, r, t, 800, 30000, c.round) };
        },
        build: function (x) {
          var chain = stepChain(x.P, x.r, x.t), end = chain[chain.length - 1];
          return { text: x.c.text(x), answer: commas(end) + x.c.unit, value: end,
            work: chainWork(chain, dec(100 + x.r), commas), nums: [x.P, x.r, x.t] };
        } },
      { id: 'growth-depreciation', label: 'Depreciation',
        draw: function (rng) {
          var c = pick(rng, DEPRECIATORS), r = pick(rng, c.r), t = pick(rng, c.t);
          var cents = exactStart(rng, -r, t, c.V[0] * 100, c.V[1] * 100, lcm(100, c.round * 100));
          return { c: c, r: r, t: t, V: cents / 100 };
        },
        build: function (x) {
          var chain = stepChain(x.V * 100, -x.r, x.t), end = chain[chain.length - 1];
          return { text: 'A new ' + x.c.thing + ' is worth ' + usd(x.V) + '. Its value drops by ' + x.r + '% every year. What is it worth after ' + x.t + ' years?',
            answer: money(end), value: end / 100,
            work: chainWork(chain, dec(100 - x.r), money), nums: [x.V, x.r, x.t] };
        } },
      { id: 'growth-compare', label: 'Simple versus compound interest',
        draw: function (rng, name) {
          var P, r, t, i = 0;
          do {
            P = pick(rng, [500, 1000, 1500, 2000, 2500, 3000, 5000]); r = pick(rng, [4, 5, 6, 8, 10]); t = randInt(rng, 3, 5); i++;
          } while (!agrees(P, r, t) && i < 80);
          if (!agrees(P, r, t)) { P = 2000; r = 5; t = 3; }
          return { name: name, P: P, r: r, t: t };
        },
        build: function (x) {
          var simpleI = x.P * x.r * x.t / 100, simpleTotal = x.P + simpleI;   /* whole dollars */
          var comp = compoundCents(x.P * 100, x.r, x.t), diff = comp - simpleTotal * 100;
          return { text: x.name + ' puts ' + usd(x.P) + ' into each of two accounts that pay ' + x.r + '% interest a year. Account A pays simple interest, figured on the original amount only. Account B pays compound interest, which is added to the balance each year. After ' + x.t + ' years, how much more is in account B than in account A? Round only the final balance of account B to the nearest cent.',
            answer: money(diff), value: diff / 100,
            work: 'A: ' + usd(x.P) + ' × ' + dec(x.r) + ' × ' + x.t + ' = ' + usd(simpleI) + ' interest, so ' + usd(simpleTotal) + '. B: ' + usd(x.P) + ' × ' + dec(100 + x.r) + SUP[x.t] + ' ≈ ' + money(comp) + ' (rounded to the nearest cent). B − A = ' + money(comp) + ' − ' + usd(simpleTotal) + ' = ' + money(diff),
            nums: [x.P, x.r, x.t] };
        } },
      { id: 'growth-halflife', label: 'Half-life',
        draw: function (rng, name) {
          var c = pick(rng, HALVES), h = pick(rng, c.h), n = pick(rng, c.n), p = Math.pow(2, n);
          var mLo = Math.ceil(c.M[0] / p), mHi = Math.floor(c.M[1] / p);
          return { name: name, c: c, h: h, n: n, m: randInt(rng, mLo, Math.max(mLo, mHi)) };
        },
        build: function (x) {
          var M = x.m * Math.pow(2, x.n), T = x.h * x.n, steps = [M], v = M;
          for (var i = 0; i < x.n; i++) { v = v / 2; steps.push(v); }
          return { text: x.c.text({ name: x.name, M: M, h: x.h, T: T }), answer: x.m + x.c.unit, value: x.m,
            work: T + ' ÷ ' + x.h + ' = ' + x.n + ' half-lives, so ' + steps.join(' → ') + ' (halving each time)',
            nums: [M, x.h, T] };
        } }
    ]
  };

  var TOPICS = [
    { id: 'linear', label: 'Linear models' },
    { id: 'plans', label: 'Comparing two plans' },
    { id: 'drt', label: 'Distance, rate and time' },
    { id: 'consecutive', label: 'Consecutive integers' },
    { id: 'growth', label: 'Growth and decay' }
  ];

  function isTopic(id) { return TOPICS.some(function (t) { return t.id === id; }); }

  function finish(topic, k, built) {
    return { text: built.text, answer: built.answer, value: built.value, work: built.work,
      op: 'topic', topic: topic, kind: k.id, nums: built.nums };
  }

  /* One problem. Draws: the kind, a name, an item, then the kind's own. */
  function make(topic, rng, ctx) {
    var k = pick(rng, KINDS[topic]);
    var name = pick(rng, ctx.names), item = pick(rng, ctx.items);
    return finish(topic, k, k.build(k.draw(rng, name, item, ctx)));
  }

  /* For spot checks: build one kind from exact inputs, no rng. */
  function build(topic, kindId, inputs) {
    var k = KINDS[topic].filter(function (q) { return q.id === kindId; })[0];
    return finish(topic, k, k.build(inputs));
  }

  global.WpHigh = {
    TOPICS: TOPICS.map(function (t) { return { id: t.id, label: t.label }; }),
    KINDS: Object.keys(KINDS).reduce(function (o, t) {
      o[t] = KINDS[t].map(function (k) { return { id: k.id, label: k.label }; });
      return o;
    }, {}),
    isTopic: isTopic,
    make: make,
    build: build,
    money: money
  };
})(typeof window !== 'undefined' ? window : globalThis);
