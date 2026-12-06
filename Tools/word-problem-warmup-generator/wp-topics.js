/* wp-topics.js — 081's topic word problems for grades 6-8 (improvement list
   M05). A plain script that publishes one global, `WpTopics`, so the page can
   call it and a pure-Node suite can import it, the same shape as wp-twostep.js.

   Nothing here touches the page, storage or Math.random: a problem is a pure
   function of the rng the page hands in, so the same seed gives the same sheet
   and a suite can draw thousands of them.

   A problem is { text, answer, value, work, op: 'topic', topic, kind, nums }.
     answer  the display string, with its unit: "$9 per pound", "25%", "84 miles".
     value   the answer as a number (dollars for money), for a suite to check.
     work    the key line, "$36 ÷ 4 = $9", the steps written out. The page's
             answerText() shows "answer (work)" as it does for two-step.
     nums    the numbers the story gives, in the order they appear in the text.
   There is no `eq`: the page's "Show the equation" option (M06) applies to
   whole-number problems, and a topic problem's key already shows the working.

   make(topic, rng, ctx) draws, in this order: the kind, a name, an item, then
   the kind's own draws (a second name or a context first where it has one, then
   its numbers). `ctx = { names, items }` is the page's own NAMES and ITEMS, so
   the lists are not copied a third time. Every kind builds from the answer up,
   so every answer is exact: all counts are whole and at least 2 (no singular
   noun), and money is whole cents, worked in cents and never in floats.

   Topics in this file (M05 part 1): ratio, percent, proportion. Part 2 adds
   area and volume, mean, fractions and decimals here, as more TOPICS entries. */
(function (global) {
  'use strict';

  function randInt(rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; }
  function pick(rng, arr) { return arr[randInt(rng, 0, arr.length - 1)]; }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function otherName(rng, names, name) { return pick(rng, names.filter(function (n) { return n !== name; })); }

  /* Money in whole cents to "$9", "$9.50" or "$1,250". */
  function money(cents) {
    var d = Math.floor(cents / 100), c = cents % 100;
    var ds = String(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return '$' + ds + (c ? '.' + (c < 10 ? '0' : '') + c : '');
  }
  /* A percent as the decimal a student multiplies by: 15 -> "0.15", 50 -> "0.5". */
  function dec(pct) { return String(pct / 100); }

  /* ---------- contexts ---------- */
  /* Each context narrows the spec's range (never widens it) so that both ends
     are believable; the second-model content check asked for these. */
  var GOODS = [   /* sold by a unit: u dollars a unit, k units bought, asked up to mMax */
    { one: 'pound', many: 'pounds', of: ' of grapes', u: [2, 6], k: [3, 6], mMax: 10 },
    { one: 'pound', many: 'pounds', of: ' of cheese', u: [4, 12], k: [3, 6], mMax: 10 },
    { one: 'bag', many: 'bags', of: ' of potting soil', u: [3, 10], k: [3, 12], mMax: 24 },
    { one: 'notebook', many: 'notebooks', of: '', u: [2, 6], k: [3, 12], mMax: 24 },
    { one: 'ticket', many: 'tickets', of: ' to the science museum', u: [8, 12], k: [3, 12], mMax: 24 }
  ];
  var BOATS = [   /* steady speed in miles per hour, inside the spec's 6-18 */
    { boat: 'tour boat', s: [6, 12] },
    { boat: 'water taxi', s: [8, 15] },
    { boat: 'fishing boat', s: [8, 18] },
    { boat: 'ferry', s: [12, 18] }
  ];
  var RECIPES = [   /* first : second; pairs, when given, are the only ratios allowed */
    { dish: 'trail mix', a: 'oats', b: 'raisins' },
    { dish: 'party punch', a: 'apple juice', b: 'sparkling water' },
    { dish: 'pancake batter', a: 'flour', b: 'milk', pairs: [[3, 2], [4, 3], [2, 3], [3, 4], [5, 4]] }
  ];
  var SALE = ['jacket', 'pair of sneakers', 'skateboard', 'winter coat', 'pair of headphones'];
  var TAXED = [   /* price range in dollars, inside the spec's 10-200 */
    { thing: 'lamp', lo: 20, hi: 60 },
    { thing: 'desk chair', lo: 40, hi: 150 },
    { thing: 'bookshelf', lo: 40, hi: 150 },
    { thing: 'printer', lo: 50, hi: 200 },
    { thing: 'microwave', lo: 50, hi: 200 }
  ];
  var MACHINES = [
    { who: 'A packing machine', does: 'fills', do: 'fill', what: 'boxes' },
    { who: 'A button machine', does: 'makes', do: 'make', what: 'buttons' },
    { who: 'A labeling machine', does: 'labels', do: 'label', what: 'jars' }
  ];
  /* Items a student would not have hundreds of (percent change keeps them to 20-60). */
  var FEW = ['granola bars', 'pencils', 'bracelets', 'comic books'];
  /* How a store sells an item, for "scale a cost"; anything else is a pack. */
  var SOLD_IN = { 'seashells': ['bag', 'bags'], 'comic books': ['set', 'sets'], 'granola bars': ['box', 'boxes'] };

  /* ---------- kinds ----------
     Each kind: draw(rng, name, item, ctx) -> the kind's inputs, and
     build(inputs) -> { text, answer, value, work, nums }. `build` is pure, so the
     suite's spot checks can hand it exact numbers. */
  var KINDS = {
    ratio: [
      { id: 'unit-price', label: 'Unit price',
        draw: function (rng, name) {
          var g = pick(rng, GOODS), k = randInt(rng, g.k[0], g.k[1]), u = randInt(rng, g.u[0], g.u[1]);
          return { name: name, g: g, k: k, totalCents: k * u * 100 };
        },
        build: function (x) {
          var unitC = x.totalCents / x.k;
          return { text: x.name + ' pays ' + money(x.totalCents) + ' for ' + x.k + ' ' + x.g.many + x.g.of + '. What is the price per ' + x.g.one + '?',
            answer: money(unitC) + ' per ' + x.g.one, value: unitC / 100,
            work: money(x.totalCents) + ' ÷ ' + x.k + ' = ' + money(unitC), nums: [x.totalCents / 100, x.k] };
        } },
      { id: 'rate-price', label: 'Price at that rate',
        draw: function (rng, name) {
          var g = pick(rng, GOODS), k = randInt(rng, g.k[0], g.k[1]), u = randInt(rng, g.u[0], g.u[1]), m = randInt(rng, k + 1, Math.min(k + 12, g.mMax));
          return { name: name, g: g, k: k, totalCents: k * u * 100, m: m };
        },
        build: function (x) {
          var unitC = x.totalCents / x.k, ansC = unitC * x.m;
          return { text: x.name + ' pays ' + money(x.totalCents) + ' for ' + x.k + ' ' + x.g.many + x.g.of + '. At the same price, how much would ' + x.m + ' ' + x.g.many + ' cost?',
            answer: money(ansC), value: ansC / 100,
            work: money(x.totalCents) + ' ÷ ' + x.k + ' = ' + money(unitC) + ' per ' + x.g.one + ', then ' + money(unitC) + ' × ' + x.m + ' = ' + money(ansC),
            nums: [x.totalCents / 100, x.k, x.m] };
        } },
      { id: 'speed', label: 'Speed',
        draw: function (rng, name) {
          var b = pick(rng, BOATS), t = randInt(rng, 2, 6), s = randInt(rng, b.s[0], b.s[1]);
          return { name: name, boat: b.boat, t: t, d: t * s };
        },
        build: function (x) {
          var s = x.d / x.t;
          return { text: x.name + ' rides a ' + x.boat + ' that travels ' + x.d + ' miles in ' + x.t + ' hours at a steady speed. What is the boat’s speed in miles per hour?',
            answer: s + ' miles per hour', value: s, work: x.d + ' ÷ ' + x.t + ' = ' + s, nums: [x.d, x.t] };
        } },
      { id: 'speed-distance', label: 'Distance at that speed',
        draw: function (rng, name) {
          var b = pick(rng, BOATS), t = randInt(rng, 2, 6), s = randInt(rng, b.s[0], b.s[1]), T = randInt(rng, t + 1, 9);
          return { name: name, boat: b.boat, t: t, d: t * s, T: T };
        },
        build: function (x) {
          var s = x.d / x.t, D = s * x.T;
          return { text: x.name + ' rides a ' + x.boat + ' that travels ' + x.d + ' miles in ' + x.t + ' hours at a steady speed. At that speed, how far does the boat travel in ' + x.T + ' hours?',
            answer: D + ' miles', value: D,
            work: x.d + ' ÷ ' + x.t + ' = ' + s + ' miles per hour, then ' + s + ' × ' + x.T + ' = ' + D, nums: [x.d, x.t, x.T] };
        } },
      { id: 'recipe', label: 'Recipe',
        draw: function (rng, name) {
          var r = pick(rng, RECIPES), a, b;
          if (r.pairs) { var pr = pick(rng, r.pairs); a = pr[0]; b = pr[1]; }
          else do { a = randInt(rng, 2, 7); b = randInt(rng, 2, 5); } while (gcd(a, b) !== 1);
          return { name: name, r: r, a: a, b: b, k: randInt(rng, 2, 4) };
        },
        build: function (x) {
          var used = x.k * x.b, need = x.k * x.a;
          return { text: 'A recipe for ' + x.r.dish + ' uses ' + x.a + ' cups of ' + x.r.a + ' for every ' + x.b + ' cups of ' + x.r.b + '. ' + x.name + ' uses ' + used + ' cups of ' + x.r.b + '. How many cups of ' + x.r.a + ' does ' + x.name + ' need?',
            answer: need + ' cups of ' + x.r.a, value: need,
            work: used + ' ÷ ' + x.b + ' = ' + x.k + ', then ' + x.a + ' × ' + x.k + ' = ' + need, nums: [x.a, x.b, used] };
        } },
      { id: 'ratio-parts', label: 'Share in a ratio',
        draw: function (rng, name, item, ctx) {
          var name2 = otherName(rng, ctx.names, name), a, b;
          do { a = randInt(rng, 1, 6); b = randInt(rng, 1, 6); } while (a === b || gcd(a, b) !== 1 || Math.abs(a - b) > 4);
          return { name: name, name2: name2, item: item, a: a, b: b, k: randInt(rng, 2, 5) };
        },
        build: function (x) {
          var total = x.k * (x.a + x.b), part = x.k * x.b;
          return { text: x.name + ' and ' + x.name2 + ' split ' + total + ' ' + x.item + ' in the ratio ' + x.a + ' : ' + x.b + ' (' + x.name + ' to ' + x.name2 + '). How many ' + x.item + ' does ' + x.name2 + ' get?',
            answer: part + ' ' + x.item, value: part,
            work: x.a + ' + ' + x.b + ' = ' + (x.a + x.b) + ' parts, ' + total + ' ÷ ' + (x.a + x.b) + ' = ' + x.k + ' in each part, then ' + x.k + ' × ' + x.b + ' = ' + part,
            nums: [total, x.a, x.b] };
        } }
    ],

    percent: [
      { id: 'discount', label: 'Sale price',
        draw: function (rng, name) {
          var thing = pick(rng, SALE), j = randInt(rng, 2, 10), pct = pick(rng, [10, 15, 20, 25, 30, 40, 50]);
          return { name: name, thing: thing, priceC: 20 * j * 100, pct: pct };
        },
        build: function (x) {
          var offC = x.priceC * x.pct / 100, saleC = x.priceC - offC;
          return { text: 'A ' + x.thing + ' costs ' + money(x.priceC) + '. It goes on sale for ' + x.pct + '% off. What is the sale price?',
            answer: money(saleC), value: saleC / 100,
            work: dec(x.pct) + ' × ' + money(x.priceC) + ' = ' + money(offC) + ' off, then ' + money(x.priceC) + ' − ' + money(offC) + ' = ' + money(saleC),
            nums: [x.priceC / 100, x.pct] };
        } },
      { id: 'tax', label: 'Sales tax',
        draw: function (rng, name) {
          var t = pick(rng, TAXED), rate = pick(rng, [5, 8, 10]);
          var step = rate === 5 ? 20 : rate === 8 ? 25 : 10;
          var price = step * randInt(rng, Math.ceil(t.lo / step), Math.floor(t.hi / step));
          return { name: name, thing: t.thing, rate: rate, priceC: price * 100 };
        },
        build: function (x) {
          var taxC = x.priceC * x.rate / 100, totC = x.priceC + taxC;
          return { text: x.name + ' buys a ' + x.thing + ' priced at ' + money(x.priceC) + '. The sales tax is ' + x.rate + '%. What is the total cost with tax?',
            answer: money(totC), value: totC / 100,
            work: dec(x.rate) + ' × ' + money(x.priceC) + ' = ' + money(taxC) + ' tax, then ' + money(x.priceC) + ' + ' + money(taxC) + ' = ' + money(totC),
            nums: [x.priceC / 100, x.rate] };
        } },
      { id: 'tip', label: 'Tip',
        draw: function (rng, name) {
          var j = randInt(rng, 2, 6), pct = pick(rng, [10, 15, 20, 25]);
          return { name: name, billC: 20 * j * 100, pct: pct };
        },
        build: function (x) {
          var tipC = x.billC * x.pct / 100;
          return { text: 'The bill for ' + x.name + '’s team dinner at a restaurant is ' + money(x.billC) + '. The team leaves a ' + x.pct + '% tip. How much is the tip?',
            answer: money(tipC), value: tipC / 100,
            work: dec(x.pct) + ' × ' + money(x.billC) + ' = ' + money(tipC), nums: [x.billC / 100, x.pct] };
        } },
      { id: 'pct-change', label: 'Percent change',
        draw: function (rng, name, item) {
          var j = randInt(rng, 1, FEW.indexOf(item) >= 0 ? 3 : 10), pct = pick(rng, [10, 20, 25, 50]), up = rng() < 0.5;
          return { name: name, item: item, old: 20 * j, pct: pct, up: up };
        },
        build: function (x) {
          var change = x.old * x.pct / 100, now = x.up ? x.old + change : x.old - change;
          var word = x.up ? 'increase' : 'decrease';
          var text = 'At the start of the month, ' + x.name + ' had ' + x.old + ' ' + x.item + '. At the end of the month, ' + x.name + ' has ' + now + ' ' + x.item +
            '. By what percent did the number of ' + x.item + ' ' + word + '?';
          return { text: text, answer: x.pct + '% ' + word, value: x.pct,
            work: (x.up ? now + ' − ' + x.old : x.old + ' − ' + now) + ' = ' + change + ', then ' + change + ' ÷ ' + x.old + ' = ' + dec(x.pct) + ' = ' + x.pct + '%',
            nums: [x.old, now] };
        } },
      { id: 'find-whole', label: 'Find the whole',
        draw: function (rng, name) {
          var pct = pick(rng, [10, 20, 25, 50, 75]), book = rng() < 0.5, j = randInt(rng, book ? 6 : 2, 10);
          return { name: name, pct: pct, whole: 20 * j, book: book };
        },
        build: function (x) {
          var part = x.whole * x.pct / 100;
          var text = x.book
            ? x.name + ' has read ' + part + ' pages of a book. That is ' + x.pct + '% of the book. How many pages long is the book?'
            : x.name + ' has saved ' + money(part * 100) + ' toward a pair of headphones. That is ' + x.pct + '% of the price. What do the headphones cost?';
          var p = x.book ? String(part) : money(part * 100), w = x.book ? String(x.whole) : money(x.whole * 100);
          return { text: text, answer: x.book ? x.whole + ' pages' : w, value: x.whole,
            work: p + ' ÷ ' + dec(x.pct) + ' = ' + w, nums: [part, x.pct] };
        } }
    ],

    proportion: [
      { id: 'map', label: 'Map scale',
        draw: function (rng, name) {
          return { name: name, s: pick(rng, [5, 10, 20, 25, 50]), d: randInt(rng, 2, 9) };
        },
        build: function (x) {
          var real = x.d * x.s;
          return { text: 'On ' + x.name + '’s map, 1 inch stands for ' + x.s + ' miles. Two towns are ' + x.d + ' inches apart on the map. How far apart are the towns really?',
            answer: real + ' miles', value: real, work: x.d + ' × ' + x.s + ' = ' + real, nums: [1, x.s, x.d] };
        } },
      { id: 'unit-cost', label: 'Scale a cost',
        draw: function (rng, name, item) {
          var a = randInt(rng, 3, 6), u = randInt(rng, 2, 9), b;
          do { b = randInt(rng, 2, 12); } while (b === a);
          return { name: name, item: item, a: a, costC: a * u * 100, b: b };
        },
        build: function (x) {
          var eachC = x.costC / x.a, ansC = eachC * x.b, c = SOLD_IN[x.item] || ['pack', 'packs'];
          return { text: 'At a store, ' + x.a + ' ' + c[1] + ' of ' + x.item + ' cost ' + money(x.costC) + '. How much would ' + x.name + ' pay for ' + x.b + ' ' + c[1] + '?',
            answer: money(ansC), value: ansC / 100,
            work: money(x.costC) + ' ÷ ' + x.a + ' = ' + money(eachC) + ' a ' + c[0] + ', then ' + money(eachC) + ' × ' + x.b + ' = ' + money(ansC),
            nums: [x.a, x.costC / 100, x.b] };
        } },
      { id: 'scale-model', label: 'Scale model',
        draw: function (rng, name) {
          var s = pick(rng, [12, 24, 50, 100]);
          /* m stays inside the spec's 2-12, narrowed per scale so the real
             length is believable: an 8-12 ft wall, a 16-20 ft truck, a 5-12 m mast. */
          var m = s === 12 ? randInt(rng, 8, 12) : s === 24 ? randInt(rng, 8, 10) : s === 50 ? randInt(rng, 10, 12) : randInt(rng, 6, 12);
          return { name: name, s: s, m: m };
        },
        build: function (x) {
          var real = x.s * x.m;
          var what = x.s === 12 ? { thing: 'dollhouse', real: 'A real bedroom wall', part: 'that wall in the dollhouse', unit: 'inches' }
            : x.s === 24 ? { thing: 'model pickup truck', real: 'The real truck', part: 'the model truck', unit: 'inches' }
            : { thing: 'model sailboat', real: 'The real sailboat’s mast', part: 'the mast on the model', unit: 'centimeters' };
          return { text: x.name + ' builds a ' + what.thing + ' at a scale of 1 : ' + x.s + '. ' + what.real + ' is ' + real + ' ' + what.unit + ' long. How long is ' + what.part + '?',
            answer: x.m + ' ' + what.unit, value: x.m, work: real + ' ÷ ' + x.s + ' = ' + x.m, nums: [1, x.s, real] };
        } },
      { id: 'machine-rate', label: 'Machine rate',
        draw: function (rng, name) {
          var mc = pick(rng, MACHINES), a = randInt(rng, 4, 15), b = randInt(rng, 2, 6), k = randInt(rng, 2, 9), askTime = rng() < 0.5;
          return { name: name, mc: mc, a: a, b: b, k: k, askTime: askTime };
        },
        build: function (x) {
          var n = x.a * x.k, t = x.b * x.k;
          var lead = x.mc.who + ' ' + x.mc.does + ' ' + x.a + ' ' + x.mc.what + ' every ' + x.b + ' minutes. ';
          if (x.askTime) {
            return { text: lead + 'At that rate, how many minutes does it take to ' + x.mc.do + ' ' + n + ' ' + x.mc.what + '?',
              answer: t + ' minutes', value: t,
              work: n + ' ÷ ' + x.a + ' = ' + x.k + ', then ' + x.k + ' × ' + x.b + ' = ' + t, nums: [x.a, x.b, n] };
          }
          return { text: lead + 'At that rate, how many ' + x.mc.what + ' does it ' + x.mc.do + ' in ' + t + ' minutes?',
            answer: n + ' ' + x.mc.what, value: n,
            work: t + ' ÷ ' + x.b + ' = ' + x.k + ', then ' + x.k + ' × ' + x.a + ' = ' + n, nums: [x.a, x.b, t] };
        } }
    ]
  };

  var TOPICS = [
    { id: 'ratio', label: 'Ratios and unit rates' },
    { id: 'percent', label: 'Percent (discount, tax, tip, change)' },
    { id: 'proportion', label: 'Proportions and scale' }
  ];

  function isTopic(id) { return TOPICS.some(function (t) { return t.id === id; }); }

  /* Topics are the upper band's, like two-step: grades 3-5, or a topic this
     build does not know, make whole-number problems. */
  function effectiveTopic(band, topic) {
    return band === 'middle' && isTopic(topic) ? topic : 'arithmetic';
  }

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

  global.WpTopics = {
    TOPICS: TOPICS.map(function (t) { return { id: t.id, label: t.label }; }),
    KINDS: Object.keys(KINDS).reduce(function (o, t) {
      o[t] = KINDS[t].map(function (k) { return { id: k.id, label: k.label }; });
      return o;
    }, {}),
    isTopic: isTopic,
    effectiveTopic: effectiveTopic,
    make: make,
    build: build,
    money: money
  };
})(typeof window !== 'undefined' ? window : globalThis);
