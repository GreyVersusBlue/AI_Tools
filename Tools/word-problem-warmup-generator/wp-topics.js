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

   Topics: ratio, percent, proportion (M05 part 1); geometry (area and volume),
   mean, fractions (fractions and decimals) (part 2). Part 2's exceptions to
   "whole numbers and money": a circle uses 3.14 for π and answers in hundredths
   with trailing zeros trimmed (78.5), worked in integer hundredths; a fraction
   sum answers in lowest terms, as a mixed number at 1 or more ("1 1/5"); a list
   of five values has a whole-number mean. Retries are bounded, with a fixed
   fallback, so no rng can loop for ever. */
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
  /* A whole number with thousands commas: 1200 -> "1,200". */
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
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

  /* ---------- part 2 contexts (area and volume, mean, fractions and decimals) ----------
     Each narrows the spec's range to what is believable for the thing, never widens it. */
  var RECTS = [   /* the spec's l 6-20, w 3-12, w < l */
    { thing: 'vegetable garden', does: 'plants', unit: 'feet', l: [8, 20], w: [3, 12] },
    { thing: 'poster', does: 'hangs', unit: 'inches', l: [12, 20], w: [8, 12] },
    { thing: 'patio', does: 'builds', unit: 'meters', l: [6, 12], w: [3, 8] },
    { thing: 'photo', does: 'frames', unit: 'centimeters', l: [10, 20], w: [6, 12] }
  ];
  var TRIANGLES = [   /* the spec's b even 6-20, h 3-15 */
    { thing: 'sail', does: 'sews', unit: 'feet', b: [6, 12], h: [8, 15] },
    { thing: 'pennant', does: 'cuts out', unit: 'inches', b: [6, 12], h: [10, 15] },
    { thing: 'flower bed', does: 'plants', unit: 'feet', b: [6, 20], h: [3, 12] }
  ];
  var BOXES = [   /* the spec's 3-12 by 2-9 by 2-9 */
    { thing: 'storage box', does: 'fills', unit: 'inches', l: [8, 12], w: [5, 9], h: [4, 9] },
    { thing: 'jewelry box', does: 'decorates', unit: 'centimeters', l: [6, 12], w: [4, 9], h: [2, 6] },
    { thing: 'raised planter', does: 'builds', unit: 'feet', l: [3, 8], w: [2, 4], h: [2, 3] }
  ];
  var SIDES = [   /* the spec's l 4-15, w 3-12; here w < l as well */
    { thing: 'rug', unit: 'feet', l: [6, 12] },
    { thing: 'vegetable garden', unit: 'feet', l: [8, 15] },
    { thing: 'photo', unit: 'centimeters', l: [10, 15] }
  ];
  var CIRCLES = [   /* the spec's r in 2, 3, 4, 5, 10 */
    { thing: 'garden', does: 'plants', unit: 'feet', r: [2, 3, 4, 5, 10] },
    { thing: 'rug', does: 'buys', unit: 'feet', r: [2, 3, 4] },
    { thing: 'pond', does: 'digs', unit: 'meters', r: [2, 3, 4, 5] },
    { thing: 'clock face', does: 'paints', unit: 'inches', r: [4, 5, 10] }
  ];
  var MEANS = [   /* mean ranges inside the spec's 8-40 (five values) and 5-30 (total) */
    { unit: 'points', m: [8, 20],
      five: function (n, list) { return n + ' scored ' + list + ' points in five basketball games. What is the mean number of points per game?'; },
      sum: function (n, m, k) { return n + ' scored a mean of ' + m + ' points per game over ' + k + ' games. How many points did ' + n + ' score in all?'; } },
    { unit: 'pages', m: [10, 40],
      five: function (n, list) { return n + ' read ' + list + ' pages on five days. What is the mean number of pages read per day?'; },
      sum: function (n, m, k) { return n + ' read a mean of ' + m + ' pages a day for ' + k + ' days. How many pages did ' + n + ' read in all?'; } },
    { unit: 'minutes', m: [15, 40],
      five: function (n, list) { return n + ' practiced piano for ' + list + ' minutes on five days. What is the mean number of minutes per day?'; },
      sum: function (n, m, k) { return n + ' practiced piano for a mean of ' + m + ' minutes a day for ' + k + ' days. How many minutes did ' + n + ' practice in all?'; } }
  ];
  var FRAC_ADD = [   /* the spec's d in 4, 5, 6, 8, 10, 12, split by what is measured that way */
    { d: [4, 5, 8, 10], one: 'mile', many: 'miles',
      text: function (n, a, b) { return n + ' walks ' + a + ' mile to the library, then ' + b + ' mile to the park. How far does ' + n + ' walk in all?'; } },
    { d: [4, 8], one: 'cup', many: 'cups',
      text: function (n, a, b) { return n + '’s recipe uses ' + a + ' cup of white sugar and ' + b + ' cup of brown sugar. How much sugar does the recipe use in all?'; } },
    { d: [6, 12], one: 'hour', many: 'hours',
      text: function (n, a, b) { return n + ' spends ' + a + ' hour on math homework and ' + b + ' hour on reading. How much time does ' + n + ' spend in all?'; } }
  ];
  /* Prices in cents, each inside the spec's 350-1950 and believable for the thing. */
  var PRICED = {
    'a book': [599, 1499], 'a poster': [350, 899], 'a T-shirt': [899, 1950], 'a hat': [699, 1599],
    'a sandwich': [450, 899], 'a smoothie': [350, 699], 'a puzzle': [699, 1599], 'a board game': [1299, 1950],
    'lunch': [550, 1199], 'a phone case': [899, 1950]
  };
  var BUY_TWO = [['a book', 'a poster'], ['a T-shirt', 'a hat'], ['a sandwich', 'a smoothie'], ['a puzzle', 'a board game']];
  var BUY_ONE = ['a book', 'a T-shirt', 'lunch', 'a puzzle', 'a phone case'];
  /* The school store's own goods for "price times quantity", each from the spec's
     price list (25-175 cents) at prices that suit it; the page's items are not sold there. */
  var STORE = [
    { many: 'pencils', c: [25, 35, 45] }, { many: 'erasers', c: [25, 35, 45, 60] },
    { many: 'folders', c: [60, 75, 85, 95] }, { many: 'highlighters', c: [75, 85, 95, 125] },
    { many: 'notebooks', c: [125, 150, 175] }, { many: 'pens', c: [45, 60, 75] }
  ];

  function drawRect(rng, name) {
    var r = pick(rng, RECTS), l = randInt(rng, r.l[0], r.l[1]);
    return { name: name, r: r, l: l, w: randInt(rng, r.w[0], Math.min(r.w[1], l - 1)) };
  }
  function drawCircle(rng, name) {
    var c = pick(rng, CIRCLES);
    return { name: name, c: c, r: pick(rng, c.r) };
  }
  /* A price for the thing, in cents, inside the spec's $3.50-$19.50 and not
     whole dollars; one redraw at most, then a cent off. */
  function priceCents(rng, thing) {
    var r = PRICED[thing], c = randInt(rng, r[0], r[1]);
    if (c % 100 === 0) c = randInt(rng, r[0], r[1]);
    return c % 100 === 0 ? c - 1 : c;
  }
  /* Hundredths (an integer) to the shortest decimal: 7850 -> "78.5", 31400 -> "314". */
  function hundredths(h) {
    var w = Math.floor(h / 100), f = h % 100;
    if (!f) return String(w);
    return w + '.' + (f % 10 ? (f < 10 ? '0' : '') + f : String(f / 10));
  }
  /* A reduced fraction as a student writes it: 3/5, 1, "1 1/5". */
  function fracText(n, d) {
    if (n % d === 0) return String(n / d);
    var w = Math.floor(n / d), r = n % d;
    return (w ? w + ' ' : '') + r + '/' + d;
  }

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
          /* j inside the spec's 1-6, from 3: a team dinner is $60 to $120. */
          var j = randInt(rng, 3, 6), pct = pick(rng, [10, 15, 20, 25]);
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
          var what = x.s === 12 ? { thing: 'dollhouse', real: 'A real bedroom wall', part: 'that wall in the dollhouse', unit: 'inches', dim: 'long' }
            : x.s === 24 ? { thing: 'model pickup truck', real: 'The real truck', part: 'the model truck', unit: 'inches', dim: 'long' }
            : { thing: 'model sailboat', real: 'The real sailboat’s mast', part: 'the mast on the model', unit: 'centimeters', dim: 'tall' };
          return { text: x.name + ' builds a ' + what.thing + ' at a scale of 1 : ' + x.s + '. ' + what.real + ' is ' + commas(real) + ' ' + what.unit + ' ' + what.dim + '. How ' + what.dim + ' is ' + what.part + '?',
            answer: x.m + ' ' + what.unit, value: x.m, work: commas(real) + ' ÷ ' + x.s + ' = ' + x.m, nums: [1, x.s, real] };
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
    ],

    geometry: [
      { id: 'rect-area', label: 'Rectangle area',
        draw: function (rng, name) { return drawRect(rng, name); },
        build: function (x) {
          var a = x.l * x.w;
          return { text: x.name + ' ' + x.r.does + ' a rectangular ' + x.r.thing + ' that is ' + x.l + ' ' + x.r.unit + ' long and ' + x.w + ' ' + x.r.unit + ' wide. What is the area of the ' + x.r.thing + '?',
            answer: a + ' square ' + x.r.unit, value: a, work: x.l + ' × ' + x.w + ' = ' + a, nums: [x.l, x.w] };
        } },
      { id: 'rect-perimeter', label: 'Rectangle perimeter',
        draw: function (rng, name) { return drawRect(rng, name); },
        build: function (x) {
          var half = x.l + x.w, p = 2 * half;
          return { text: x.name + ' ' + x.r.does + ' a rectangular ' + x.r.thing + ' that is ' + x.l + ' ' + x.r.unit + ' long and ' + x.w + ' ' + x.r.unit + ' wide. What is the perimeter of the ' + x.r.thing + '?',
            answer: p + ' ' + x.r.unit, value: p, work: x.l + ' + ' + x.w + ' = ' + half + ', then 2 × ' + half + ' = ' + p, nums: [x.l, x.w] };
        } },
      { id: 'triangle-area', label: 'Triangle area',
        draw: function (rng, name) {
          var t = pick(rng, TRIANGLES);
          return { name: name, t: t, b: 2 * randInt(rng, t.b[0] / 2, t.b[1] / 2), h: randInt(rng, t.h[0], t.h[1]) };
        },
        build: function (x) {
          var bh = x.b * x.h, a = bh / 2;
          return { text: x.name + ' ' + x.t.does + ' a triangular ' + x.t.thing + ' with a base of ' + x.b + ' ' + x.t.unit + ' and a height of ' + x.h + ' ' + x.t.unit + '. What is the area of the ' + x.t.thing + '?',
            answer: a + ' square ' + x.t.unit, value: a, work: x.b + ' × ' + x.h + ' = ' + bh + ', then ' + bh + ' ÷ 2 = ' + a, nums: [x.b, x.h] };
        } },
      { id: 'box-volume', label: 'Box volume',
        draw: function (rng, name) {
          var b = pick(rng, BOXES), l = randInt(rng, b.l[0], b.l[1]), w = randInt(rng, b.w[0], Math.min(b.w[1], l)), h = randInt(rng, b.h[0], b.h[1]);
          return { name: name, b: b, l: l, w: w, h: h };
        },
        build: function (x) {
          var v = x.l * x.w * x.h;
          return { text: x.name + ' ' + x.b.does + ' a ' + x.b.thing + ' that is ' + x.l + ' ' + x.b.unit + ' long, ' + x.w + ' ' + x.b.unit + ' wide and ' + x.h + ' ' + x.b.unit + ' tall. What is the volume of the ' + x.b.thing + '?',
            answer: v + ' cubic ' + x.b.unit, value: v, work: x.l + ' × ' + x.w + ' × ' + x.h + ' = ' + v, nums: [x.l, x.w, x.h] };
        } },
      { id: 'missing-side', label: 'Missing side',
        draw: function (rng, name) {
          var r = pick(rng, SIDES), l = randInt(rng, r.l[0], r.l[1]);
          return { name: name, r: r, l: l, w: randInt(rng, 3, Math.min(12, l - 1)) };
        },
        build: function (x) {
          var a = x.l * x.w;
          return { text: x.name + '’s rectangular ' + x.r.thing + ' has an area of ' + a + ' square ' + x.r.unit + '. It is ' + x.l + ' ' + x.r.unit + ' long. How wide is the ' + x.r.thing + '?',
            answer: x.w + ' ' + x.r.unit, value: x.w, work: a + ' ÷ ' + x.l + ' = ' + x.w, nums: [a, x.l] };
        } },
      { id: 'circle-area', label: 'Circle area',
        draw: function (rng, name) { return drawCircle(rng, name); },
        build: function (x) {
          var sq = x.r * x.r, a = 314 * sq;   /* hundredths */
          return { text: x.name + ' ' + x.c.does + ' a circular ' + x.c.thing + ' with a radius of ' + x.r + ' ' + x.c.unit + '. Use 3.14 for π. What is the area of the ' + x.c.thing + '?',
            answer: hundredths(a) + ' square ' + x.c.unit, value: a / 100,
            work: x.r + ' × ' + x.r + ' = ' + sq + ', then 3.14 × ' + sq + ' = ' + hundredths(a), nums: [x.r, 3.14] };
        } },
      { id: 'circle-circumference', label: 'Circle circumference',
        draw: function (rng, name) { return drawCircle(rng, name); },
        build: function (x) {
          var d = 2 * x.r, c = 314 * d;   /* hundredths */
          return { text: x.name + ' ' + x.c.does + ' a circular ' + x.c.thing + ' with a radius of ' + x.r + ' ' + x.c.unit + '. Use 3.14 for π. What is the circumference of the ' + x.c.thing + '?',
            answer: hundredths(c) + ' ' + x.c.unit, value: c / 100,
            work: '2 × ' + x.r + ' = ' + d + ', then 3.14 × ' + d + ' = ' + hundredths(c), nums: [x.r, 3.14] };
        } }
    ],

    mean: [
      { id: 'mean-five', label: 'Mean of five',
        draw: function (rng, name) {
          var c = pick(rng, MEANS), m = randInt(rng, c.m[0], c.m[1]), devs = null, i, tries;
          /* Four deviations in -6..6 and a fifth that balances them, at most 8
             away; every value at least 2 and not all the same. Bounded retry. */
          for (tries = 0; tries < 40 && !devs; tries++) {
            var d = [], sum = 0;
            for (i = 0; i < 4; i++) { d.push(randInt(rng, -6, 6)); sum += d[i]; }
            d.push(-sum);
            var good = Math.abs(sum) <= 8 && d.some(function (v) { return v !== 0; }) &&
              d.every(function (v) { return m + v >= 2; });
            if (good) devs = d;
          }
          if (!devs) devs = [3, -2, 0, 1, -2];
          var vals = devs.map(function (v) { return m + v; });
          for (i = vals.length - 1; i > 0; i--) { var j = randInt(rng, 0, i), t = vals[i]; vals[i] = vals[j]; vals[j] = t; }
          return { name: name, c: c, values: vals };
        },
        build: function (x) {
          var sum = x.values.reduce(function (a, b) { return a + b; }, 0), m = sum / x.values.length;
          var list = x.values.slice(0, -1).join(', ') + ' and ' + x.values[x.values.length - 1];
          return { text: x.c.five(x.name, list), answer: m + ' ' + x.c.unit, value: m,
            work: x.values.join(' + ') + ' = ' + sum + ', then ' + sum + ' ÷ ' + x.values.length + ' = ' + m, nums: x.values.slice() };
        } },
      { id: 'missing-score', label: 'Missing test score',
        draw: function (rng, name) {
          var m = randInt(rng, 70, 92), s = null, tries;
          /* Three scores in m-12..min(100, m+8); the fourth they leave must be
             50-100. Bounded retry, then three scores the fourth equals m for. */
          for (tries = 0; tries < 40 && !s; tries++) {
            var t = [0, 0, 0].map(function () { return randInt(rng, m - 12, Math.min(100, m + 8)); });
            var f = 4 * m - t[0] - t[1] - t[2];
            if (f >= 50 && f <= 100) s = t;
          }
          if (!s) s = [m - 2, m + 1, m + 1];
          return { name: name, mean: m, scores: s };
        },
        build: function (x) {
          var total = 4 * x.mean, have = x.scores[0] + x.scores[1] + x.scores[2], need = total - have;
          return { text: x.name + '’s first three test scores are ' + x.scores[0] + ', ' + x.scores[1] + ' and ' + x.scores[2] + '. What score does ' + x.name + ' need on the fourth test to have a mean score of ' + x.mean + '?',
            answer: String(need), value: need,
            work: x.mean + ' × 4 = ' + total + ', then ' + x.scores.join(' + ') + ' = ' + have + ', then ' + total + ' − ' + have + ' = ' + need,
            nums: [x.scores[0], x.scores[1], x.scores[2], x.mean] };
        } },
      { id: 'sum-from-mean', label: 'Total from the mean',
        draw: function (rng, name) {
          var c = pick(rng, MEANS);
          return { name: name, c: c, n: randInt(rng, 4, 9), mean: randInt(rng, Math.max(5, c.m[0]), Math.min(30, c.m[1])) };
        },
        build: function (x) {
          var t = x.mean * x.n;
          return { text: x.c.sum(x.name, x.mean, x.n), answer: t + ' ' + x.c.unit, value: t,
            work: x.mean + ' × ' + x.n + ' = ' + t, nums: [x.mean, x.n] };
        } }
    ],

    fractions: [
      { id: 'fraction-of', label: 'Fraction of a number',
        draw: function (rng, name, item, ctx) {
          var d = pick(rng, [2, 3, 4, 5, 6, 8, 10]), n;
          do { n = randInt(rng, 1, d - 1); } while (gcd(n, d) !== 1);
          /* k inside the spec's 2-12; an item nobody has 100 of stays at 48 or fewer. */
          var kMax = FEW.indexOf(item) >= 0 ? Math.max(2, Math.min(12, Math.floor(48 / d))) : 12;
          return { name: name, name2: otherName(rng, ctx.names, name), item: item, d: d, n: n, k: randInt(rng, 2, kMax) };
        },
        build: function (x) {
          var total = x.d * x.k, part = x.n * x.k;
          return { text: x.name + ' has ' + total + ' ' + x.item + ' and gives ' + x.n + '/' + x.d + ' of them to ' + x.name2 + '. How many ' + x.item + ' does ' + x.name + ' give to ' + x.name2 + '?',
            answer: part + ' ' + x.item, value: part,
            work: total + ' ÷ ' + x.d + ' = ' + x.k + ', then ' + x.k + ' × ' + x.n + ' = ' + part, nums: [total, x.n, x.d] };
        } },
      { id: 'fraction-add', label: 'Add like fractions',
        draw: function (rng, name) {
          var c = pick(rng, FRAC_ADD), d = pick(rng, c.d), a, b;
          do { a = randInt(rng, 1, d - 1); } while (gcd(a, d) !== 1);
          do { b = randInt(rng, 1, d - 1); } while (gcd(b, d) !== 1);
          return { name: name, c: c, d: d, a: a, b: b };
        },
        build: function (x) {
          var s = x.a + x.b, g = gcd(s, x.d), rn = s / g, rd = x.d / g;
          var work = x.a + '/' + x.d + ' + ' + x.b + '/' + x.d + ' = ' + s + '/' + x.d;
          if (g > 1 && rd > 1) work += ' = ' + rn + '/' + rd;
          var shown = fracText(rn, rd);
          if (shown !== work.slice(work.lastIndexOf('= ') + 2)) work += ' = ' + shown;
          var unit = rn === rd ? x.c.one : rn > rd ? x.c.many : x.c.one;
          return { text: x.c.text(x.name, x.a + '/' + x.d, x.b + '/' + x.d), answer: shown + ' ' + unit, value: s / x.d, work: work,
            nums: [x.a, x.d, x.b, x.d] };
        } },
      { id: 'money-sum', label: 'Add money',
        draw: function (rng, name) {
          var pair = pick(rng, BUY_TWO);
          return { name: name, pair: pair, aC: priceCents(rng, pair[0]), bC: priceCents(rng, pair[1]) };
        },
        build: function (x) {
          var t = x.aC + x.bC;
          return { text: x.name + ' buys ' + x.pair[0] + ' for ' + money(x.aC) + ' and ' + x.pair[1] + ' for ' + money(x.bC) + '. How much does ' + x.name + ' spend in all?',
            answer: money(t), value: t / 100, work: money(x.aC) + ' + ' + money(x.bC) + ' = ' + money(t), nums: [x.aC / 100, x.bC / 100] };
        } },
      { id: 'money-change', label: 'Change from $20',
        draw: function (rng, name) {
          var thing = pick(rng, BUY_ONE);
          return { name: name, thing: thing, priceC: priceCents(rng, thing) };
        },
        build: function (x) {
          var ch = 2000 - x.priceC;
          return { text: x.name + ' buys ' + x.thing + ' for ' + money(x.priceC) + ' and pays with a $20 bill. How much change does ' + x.name + ' get?',
            answer: money(ch), value: ch / 100, work: '$20 − ' + money(x.priceC) + ' = ' + money(ch), nums: [x.priceC / 100, 20] };
        } },
      { id: 'price-times', label: 'Price times quantity',
        draw: function (rng, name) {
          var g = pick(rng, STORE);
          return { name: name, item: g.many, eachC: pick(rng, g.c), q: randInt(rng, 3, 12) };
        },
        build: function (x) {
          var t = x.eachC * x.q;
          return { text: 'At the school store, ' + x.item + ' cost ' + money(x.eachC) + ' each. ' + x.name + ' buys ' + x.q + ' ' + x.item + '. How much does ' + x.name + ' spend?',
            answer: money(t), value: t / 100, work: money(x.eachC) + ' × ' + x.q + ' = ' + money(t), nums: [x.eachC / 100, x.q] };
        } }
    ]
  };

  var TOPICS = [
    { id: 'ratio', label: 'Ratios and unit rates' },
    { id: 'percent', label: 'Percent (discount, tax, tip, change)' },
    { id: 'proportion', label: 'Proportions and scale' },
    { id: 'geometry', label: 'Area and volume' },
    { id: 'mean', label: 'Mean' },
    { id: 'fractions', label: 'Fractions and decimals' }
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

  /* "Mixed topics": which topic each problem of a sheet comes from. The first
     draw picks where in the band's list the sheet starts, then the list goes
     round and round, so a sheet of six covers six topics once each and a
     sheet of three still differs by seed. One draw, taken before any problem's
     own draws, and only on a mixed sheet, so no other sheet moves. */
  function mixedOrder(ids, rng, count) {
    var start = randInt(rng, 0, ids.length - 1), out = [];
    for (var i = 0; i < count; i++) out.push(ids[(start + i) % ids.length]);
    return out;
  }

  global.WpTopics = {
    mixedOrder: mixedOrder,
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
