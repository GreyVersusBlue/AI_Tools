/* pl-core.js — the model of 121 Probability Lab (M17, AI-191). Publishes ProbLab on window
   (globalThis in Node). Pure: no DOM, no storage; every draw takes an `rng` (a function
   returning floats in [0, 1): Math.random, or Rng.make(seed) from _shared/rng.js).

     ProbLab.devices()               the five devices, each { kind, name, option? }
     ProbLab.normalize(device)       a device record with its option clamped to what is allowed
     ProbLab.outcomes(device)        [{ label, noun, num, den }]: exact theoretical probabilities as
                                     integer ratios (spinner 1/n, die 1/s, coin 1/2, two dice
                                     count/36, cards count/52); the numerators sum to the denominator
     ProbLab.draw(device, rng, deck) one trial: { index, detail } (detail is what the page shows:
                                     the sector, the face, the two dice, the card); WM06: with a deck
                                     (a bag or cards NOT put back) it also has { refilled, left }
     ProbLab.deck(device)            WM06: the array a no-put-back run draws from (card numbers 0-51, or
                                     one colour index per marble); null when the device puts things back
     ProbLab.WSPINNER_DEFAULT, BAG_DEFAULT   the sections / colours a new custom device starts with
     ProbLab.trial(device, rng)      the outcome index of one trial
     ProbLab.run(device, n, rng, deck)  counts per outcome after n trials (n whole, 0 or more)
     ProbLab.add(counts, more)       counts added outcome by outcome (trials accumulate)
     ProbLab.summary(counts, outs)   { n, rows: [{ label, noun, count, observed, expected, diff }] },
                                     each a percent to one decimal (observed is null at n = 0);
                                     diff is observed minus expected in percentage points
     ProbLab.sentence(summary, device)  "After 1,000 trials: 49.6% heads against 50% expected."
     ProbLab.pct(num, den)           a percent to one decimal, as a number
     ProbLab.fmtPct(v)               50 -> "50", 12.5 -> "12.5"
     ProbLab.fmtInt(n)               1000 -> "1,000"
     ProbLab.CARD_RANKS, CARD_SUITS  the deck, for the page's card face

   A card is drawn WITH replacement from a full 52-card deck: card c (0-51) is rank c % 13
   (A, 2-10, J, Q, K) of suit floor(c / 13) (hearts, diamonds, clubs, spades). The two dice
   are two independent fair d6 and the outcome is their sum.

   WM06 adds two devices. 'wspinner' { sections: [{ label, parts }] } is a custom spinner: 2-8 sections,
   a section's chance is its parts over all parts (parts 1-12). 'bag' { colours: [{ label, count }],
   replace } is a bag of marbles: 2-6 colours, counts 0-100, 100 marbles at most, at least two colours
   present. 'cards' gains replace (true unless exactly false). Put back (replace) draws are one rng() each,
   exactly as before; the five old devices' seeded runs do not change. NOT put back: the run owns a deck
   (ProbLab.deck), each draw takes one item out at a random place, and when the deck is empty the next draw
   refills it first and says so (refilled: true). */
(function (root) {
  'use strict';

  var DIE_SIDES = [4, 6, 8, 12];
  var CARD_SUITS = [
    { name: 'Hearts', symbol: '♥', red: true },
    { name: 'Diamonds', symbol: '♦', red: true },
    { name: 'Clubs', symbol: '♣', red: false },
    { name: 'Spades', symbol: '♠', red: false }
  ];
  var CARD_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var CARD_BY = ['suit', 'colour', 'face'];

  function devices() {
    return [
      { kind: 'spinner', name: 'Spinner', option: { key: 'sectors', label: 'Equal sections', min: 2, max: 12, def: 4 } },
      { kind: 'die', name: 'One die', option: { key: 'sides', label: 'Sides', values: DIE_SIDES.slice(), def: 6 } },
      { kind: 'coin', name: 'Coin' },
      { kind: 'twodice', name: 'Two dice (sum)' },
      { kind: 'cards', name: 'Card draw', option: { key: 'by', label: 'Look at', values: CARD_BY.slice(), def: 'suit' } },
      { kind: 'wspinner', name: 'Custom spinner' },
      { kind: 'bag', name: 'Bag of marbles' },
      { kind: 'compound', name: 'Two stages (tree and grid)' }
    ];
  }

  var WSPINNER_DEFAULT = [{ label: 'Red', parts: 3 }, { label: 'Blue', parts: 1 }];
  var BAG_DEFAULT = [{ label: 'Red', count: 6 }, { label: 'Blue', count: 4 }];
  var WS_MAX = 8, BAG_MAX = 6, LABEL_MAX = 20, BAG_TOTAL_MAX = 100;

  function cloneRows(rows) { return rows.map(function (r) { var o = {}; for (var k in r) o[k] = r[k]; return o; }); }

  /* labels: trimmed text of 1-20 characters, a blank one named for its place, a repeat made different */
  function cleanLabels(rows, noun) {
    var seen = {};
    rows.forEach(function (r, i) {
      var base = String(r.label === undefined || r.label === null ? '' : r.label).replace(/\s+/g, ' ').trim().slice(0, LABEL_MAX).trim();
      if (!base) base = noun + ' ' + (i + 1);
      var name = base, n = 2;
      while (seen[name.toLowerCase()]) {
        var tail = ' ' + n++;
        name = base.slice(0, LABEL_MAX - tail.length).trim() + tail;
      }
      seen[name.toLowerCase()] = true;
      r.label = name;
    });
    return rows;
  }

  function normSections(raw) {
    if (!Array.isArray(raw) || raw.length < 2) return cloneRows(WSPINNER_DEFAULT);
    var rows = raw.slice(0, WS_MAX).map(function (r) {
      r = r && typeof r === 'object' ? r : {};
      return { label: r.label, parts: wholeIn(r.parts, 1, 12, 1) };
    });
    return cleanLabels(rows, 'Section');
  }

  function normColours(raw) {
    if (!Array.isArray(raw) || raw.length < 2) return cloneRows(BAG_DEFAULT);
    var rows = raw.slice(0, BAG_MAX).map(function (r) {
      r = r && typeof r === 'object' ? r : {};
      return { label: r.label, count: wholeIn(r.count, 0, BAG_TOTAL_MAX, 0) };
    });
    cleanLabels(rows, 'Colour');
    var present = rows.filter(function (r) { return r.count > 0; }).length;
    for (var i = 0; i < rows.length && present < 2; i++) if (rows[i].count === 0) { rows[i].count = 1; present++; }
    var total = rows.reduce(function (a, r) { return a + r.count; }, 0);
    while (total > BAG_TOTAL_MAX) {                       // take from the biggest pile, never emptying one
      var big = 0;
      rows.forEach(function (r, j) { if (r.count > rows[big].count) big = j; });
      var cut = Math.min(total - BAG_TOTAL_MAX, rows[big].count - 1);
      rows[big].count -= cut; total -= cut;
    }
    return rows;
  }

  function wholeIn(v, min, max, def) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
  }

  var STAGE_KINDS = ['coin', 'die', 'spinner', 'wspinner', 'bag'];
  function normStage(s) {
    s = s && typeof s === 'object' ? s : {};
    var n = normalize(STAGE_KINDS.indexOf(s.kind) >= 0 ? s : { kind: 'coin' });
    if (n.kind === 'bag') n.replace = true;           // a stage is one draw; whether the second keeps the first out is the compound's `without`
    return n;
  }

  function normalize(d) {
    d = d && typeof d === 'object' ? d : {};
    var kind = ['spinner', 'die', 'coin', 'twodice', 'cards', 'wspinner', 'bag', 'compound'].indexOf(d.kind) >= 0 ? d.kind : 'coin';
    if (kind === 'compound') {
      var f = normStage(d.first), sc = normStage(d.second), without = d.without === true && f.kind === 'bag' && sc.kind === 'bag';
      if (without) sc = normStage(f);                  // the same bag, one marble out
      var cd = { kind: kind, first: f, second: sc };
      if (without) cd.without = true;                  // written only when on
      return cd;
    }
    if (kind === 'wspinner') return { kind: kind, sections: normSections(d.sections) };
    if (kind === 'bag') return { kind: kind, colours: normColours(d.colours), replace: d.replace !== false };
    if (kind === 'spinner') return { kind: kind, sectors: wholeIn(d.sectors, 2, 12, 4) };
    if (kind === 'die') return { kind: kind, sides: DIE_SIDES.indexOf(Number(d.sides)) >= 0 ? Number(d.sides) : 6 };
    if (kind === 'cards') {
      var c = { kind: kind, by: CARD_BY.indexOf(d.by) >= 0 ? d.by : 'suit' };
      if (d.replace === false) c.replace = false;        // only the new setting is written: the old shape is unchanged
      return c;
    }
    return { kind: kind };
  }

  function outcomes(device) {
    var d = normalize(device), out = [], i;
    if (d.kind === 'compound') {
      var ps = pairs(d), oa = outcomes(d.first), ob = outcomes(d.second);
      ps.forEach(function (p) {
        var lab = oa[p.a].label + ', ' + ob[p.b].label;
        out.push({ label: lab, noun: 'of trials that were ' + lab, num: p.num, den: p.den });
      });
      return out;
    }
    if (d.kind === 'spinner') {
      for (i = 1; i <= d.sectors; i++) out.push({ label: String(i), noun: 'of spins landing on ' + i, num: 1, den: d.sectors });
    } else if (d.kind === 'die') {
      for (i = 1; i <= d.sides; i++) out.push({ label: String(i), noun: 'of rolls landing on ' + i, num: 1, den: d.sides });
    } else if (d.kind === 'wspinner') {
      var wt = d.sections.reduce(function (a, x) { return a + x.parts; }, 0);
      d.sections.forEach(function (x) { out.push({ label: x.label, noun: 'of spins landing on ' + x.label, num: x.parts, den: wt }); });
    } else if (d.kind === 'bag') {
      var bt = d.colours.reduce(function (a, x) { return a + x.count; }, 0);
      d.colours.forEach(function (x) { out.push({ label: x.label, noun: 'of draws that were ' + x.label, num: x.count, den: bt }); });
    } else if (d.kind === 'coin') {
      out.push({ label: 'Heads', noun: 'heads', num: 1, den: 2 }, { label: 'Tails', noun: 'tails', num: 1, den: 2 });
    } else if (d.kind === 'twodice') {
      for (i = 2; i <= 12; i++) out.push({ label: String(i), noun: 'of rolls with a sum of ' + i, num: 6 - Math.abs(7 - i), den: 36 });
    } else if (d.by === 'suit') {
      CARD_SUITS.forEach(function (s) { out.push({ label: s.name, noun: s.name.toLowerCase(), num: 13, den: 52 }); });
    } else if (d.by === 'colour') {
      out.push({ label: 'Red', noun: 'red cards', num: 26, den: 52 }, { label: 'Black', noun: 'black cards', num: 26, den: 52 });
    } else {
      out.push({ label: 'Face card', noun: 'face cards (J, Q, K)', num: 12, den: 52 }, { label: 'Other card', noun: 'other cards', num: 40, den: 52 });
    }
    return out;
  }

  /* ---- WM07: two stages. A cell is a pair (a, b), numbered a * (second stage's outcomes) + b, and every pair is
     counted over ONE denominator: with put-back the product of the stages' totals; drawing twice from a bag
     without replacement N * (N - 1), the second factor having one marble fewer of the first's colour. */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function frac(num, den) { var g = gcd(num, den) || 1; return { num: num / g, den: den / g }; }
  function weightsOf(stage) { return outcomes(stage).map(function (o) { return o.num; }); }
  function sumOf(w) { return w.reduce(function (a, b) { return a + b; }, 0); }

  function pairs(device) {
    var d = normalize(device);
    if (d.kind !== 'compound') return [];
    var A = weightsOf(d.first), B = weightsOf(d.second), ta = sumOf(A), tb = sumOf(B), out = [], a, b;
    var den = d.without ? ta * (ta - 1) : ta * tb;
    for (a = 0; a < A.length; a++) for (b = 0; b < B.length; b++) {
      var second = d.without ? Math.max(0, B[b] - (a === b ? 1 : 0)) : B[b];
      out.push({ a: a, b: b, num: A[a] * second, den: den });
    }
    return out;
  }

  /* the tree: each first-stage outcome with its probability and, under it, the second stage's CONDITIONAL
     probabilities (one marble fewer when drawing without replacement); `cell` is the pair's index */
  function tree(device) {
    var d = normalize(device);
    if (d.kind !== 'compound') return [];
    var oa = outcomes(d.first), ob = outcomes(d.second), A = oa.map(function (o) { return o.num; }), B = ob.map(function (o) { return o.num; });
    var ta = sumOf(A), tb = sumOf(B);
    return oa.map(function (o, a) {
      return {
        label: o.label, num: o.num, den: o.den,
        kids: ob.map(function (q, b) {
          var cnt = d.without ? Math.max(0, B[b] - (a === b ? 1 : 0)) : B[b];
          return { label: q.label, num: cnt, den: d.without ? ta - 1 : tb, cell: a * ob.length + b };
        })
      };
    });
  }

  /* an event is a list of cells; its exact probability: { num, den } reduced, and sum / of as added up (6 of 36) */
  function eventProb(device, cells) {
    var ps = pairs(device), seen = {}, sum = 0, of = ps.length ? ps[0].den : 1;
    (cells || []).forEach(function (c) {
      c = Math.floor(Number(c));
      if (!seen[c] && c >= 0 && c < ps.length) { seen[c] = true; sum += ps[c].num; }
    });
    var r = frac(sum, of);
    return { num: r.num, den: r.den, sum: sum, of: of };
  }

  function isNumeric(stage) { return stage.kind === 'die' || stage.kind === 'spinner'; }

  /* ready-made events for a pairing: [{ id, name, cells }] */
  function events(device) {
    var d = normalize(device), out = [];
    if (d.kind !== 'compound') return out;
    var oa = outcomes(d.first), ob = outcomes(d.second), nb = ob.length, a, b;
    function add(id, name, test) {
      var cells = [];
      for (var x = 0; x < oa.length; x++) for (var y = 0; y < nb; y++) if (test(x, y)) cells.push(x * nb + y);
      if (cells.length && cells.length < oa.length * nb) out.push({ id: id, name: name, cells: cells });
    }
    var na = isNumeric(d.first), nn = isNumeric(d.second);
    var both = d.first.kind === 'bag' && d.second.kind === 'bag';
    for (a = 0; a < oa.length; a++) (function (x) { add('first:' + x, 'First is ' + oa[x].label, function (i) { return i === x; }); })(a);
    for (b = 0; b < nb; b++) (function (y) { add('second:' + y, 'Second is ' + ob[y].label, function (i, j) { return j === y; }); })(b);
    if (!na && nn) {
      add('even2', 'The number is even', function (i, j) { return Number(ob[j].label) % 2 === 0; });
      for (a = 0; a < oa.length; a++) (function (x) {
        add('even2:' + x, oa[x].label + ' and an even number', function (i, j) { return i === x && Number(ob[j].label) % 2 === 0; });
        add('odd2:' + x, oa[x].label + ' and an odd number', function (i, j) { return i === x && Number(ob[j].label) % 2 === 1; });
      })(a);
    }
    if (na && !nn) {
      for (b = 0; b < nb; b++) (function (y) {
        add('even1:' + y, 'An even number and ' + ob[y].label, function (i, j) { return j === y && Number(oa[i].label) % 2 === 0; });
        add('odd1:' + y, 'An odd number and ' + ob[y].label, function (i, j) { return j === y && Number(oa[i].label) % 2 === 1; });
      })(b);
    }
    if (na && nn) {
      var lo = 2, hi = oa.length + nb;
      for (var sm = lo; sm <= hi; sm++) (function (S) { add('sum:' + S, 'Sum is ' + S, function (i, j) { return Number(oa[i].label) + Number(ob[j].label) === S; }); })(sm);
      add('same', 'Both the same', function (i, j) { return oa[i].label === ob[j].label; });
      add('botheven', 'Both even', function (i, j) { return Number(oa[i].label) % 2 === 0 && Number(ob[j].label) % 2 === 0; });
      add('bothodd', 'Both odd', function (i, j) { return Number(oa[i].label) % 2 === 1 && Number(ob[j].label) % 2 === 1; });
    }
    if (both) {
      for (a = 0; a < oa.length; a++) (function (x) {
        add('both:' + x, 'Both ' + oa[x].label, function (i, j) { return i === x && j === x; });
        add('atleast:' + x, 'At least one ' + oa[x].label, function (i, j) { return i === x || j === x; });
      })(a);
      add('same', 'Both the same colour', function (i, j) { return i === j; });
      add('diff', 'Two different colours', function (i, j) { return i !== j; });
    } else if (!na && !nn) {
      add('same', 'Both the same', function (i, j) { return oa[i].label === ob[j].label; });
    }
    return out;
  }

  /* what the page shows of an event after a run: counts are per pair */
  function eventSummary(counts, device, cells) {
    var n = counts.reduce(function (a, b) { return a + b; }, 0), seen = {}, c = 0;
    (cells || []).forEach(function (x) { x = Math.floor(Number(x)); if (!seen[x] && x >= 0 && x < counts.length) { seen[x] = true; c += counts[x]; } });
    var ex = eventProb(device, cells);
    return { n: n, count: c, observed: n ? round1(100 * c / n) : null, expected: round1(100 * ex.sum / ex.of), prob: ex };
  }

  function face(rng, sides) { return Math.floor(rng() * sides) + 1; }

  /* the card as the page shows it, and the outcome it counts for */
  function cardResult(d, card) {
    var rank = card % 13, suit = Math.floor(card / 13);
    var idx = d.by === 'suit' ? suit : d.by === 'colour' ? (CARD_SUITS[suit].red ? 0 : 1) : (rank >= 10 ? 0 : 1);
    return { index: idx, detail: { rank: CARD_RANKS[rank], suit: CARD_SUITS[suit].name, symbol: CARD_SUITS[suit].symbol, red: CARD_SUITS[suit].red } };
  }

  /* one pick from whole weights, by one rng() call: x = floor(rng() * total), then walk the piles */
  function weighted(weights, rng) {
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var x = Math.min(total - 1, Math.floor(rng() * total)), i = 0;
    while (x >= weights[i]) { x -= weights[i]; i++; }
    return i;
  }

  function fillDeck(d, deck) {
    deck.length = 0;
    var i, j;
    if (d.kind === 'cards') for (i = 0; i < 52; i++) deck.push(i);
    else d.colours.forEach(function (c, ci) { for (j = 0; j < c.count; j++) deck.push(ci); });
    return deck;
  }

  /* the deck a run without put-back draws from; null for a device that always puts back */
  function deck(device) {
    var d = normalize(device);
    if ((d.kind !== 'cards' && d.kind !== 'bag') || d.replace !== false) return null;
    return fillDeck(d, []);
  }

  function draw(device, rng, dk) {
    var d = normalize(device);
    if (d.kind === 'compound') {                       // two rng() calls: the first stage, then the second (one marble fewer if not put back)
      var A = weightsOf(d.first), B = weightsOf(d.second), ca = weighted(A, rng);
      if (d.without) { B = B.slice(); B[ca]--; }
      var cb = weighted(B, rng), oa = outcomes(d.first), ob = outcomes(d.second);
      return { index: ca * ob.length + cb, a: ca, b: cb, detail: { first: oa[ca].label, second: ob[cb].label } };
    }
    if (d.kind === 'wspinner') {
      var wi = weighted(d.sections.map(function (x) { return x.parts; }), rng);
      return { index: wi, detail: { sector: wi + 1, label: d.sections[wi].label } };
    }
    if ((d.kind === 'cards' || d.kind === 'bag') && d.replace === false) {
      if (!Array.isArray(dk)) throw new Error('A draw without replacement needs its deck (ProbLab.deck)');
      var refilled = false;
      if (!dk.length) { fillDeck(d, dk); refilled = true; }
      var item = dk.splice(Math.floor(rng() * dk.length), 1)[0];
      var res = d.kind === 'cards' ? cardResult(d, item) : { index: item, detail: { label: d.colours[item].label } };
      res.refilled = refilled; res.left = dk.length;
      return res;
    }
    if (d.kind === 'bag') {
      var bi = weighted(d.colours.map(function (x) { return x.count; }), rng);
      return { index: bi, detail: { label: d.colours[bi].label } };
    }
    if (d.kind === 'spinner') { var s = face(rng, d.sectors); return { index: s - 1, detail: { sector: s } }; }
    if (d.kind === 'die') { var f = face(rng, d.sides); return { index: f - 1, detail: { face: f } }; }
    if (d.kind === 'coin') { var c = Math.floor(rng() * 2); return { index: c, detail: { side: c ? 'Tails' : 'Heads' } }; }
    if (d.kind === 'twodice') {
      var a = face(rng, 6), b = face(rng, 6);
      return { index: a + b - 2, detail: { dice: [a, b], sum: a + b } };
    }
    return cardResult(d, Math.floor(rng() * 52));
  }

  function trial(device, rng, dk) { return draw(device, rng, dk).index; }

  function run(device, n, rng, dk) {
    var counts = outcomes(device).map(function () { return 0; });
    var k = Math.max(0, Math.floor(Number(n) || 0));
    if (!Array.isArray(dk)) dk = deck(device);
    for (var i = 0; i < k; i++) counts[draw(device, rng, dk).index]++;
    return counts;
  }

  function add(counts, more) {
    return counts.map(function (c, i) { return c + (more[i] || 0); });
  }

  function round1(v) { return Math.round(v * 10) / 10; }
  function pct(num, den) { return den ? round1(100 * num / den) : 0; }

  function summary(counts, outs) {
    var n = counts.reduce(function (a, b) { return a + b; }, 0);
    return {
      n: n,
      rows: outs.map(function (o, i) {
        var exact = 100 * o.num / o.den;
        var obs = n ? 100 * counts[i] / n : null;
        return {
          label: o.label, noun: o.noun, count: counts[i] || 0,
          observed: obs === null ? null : round1(obs),
          expected: round1(exact),
          diff: obs === null ? null : round1(round1(obs) - round1(exact))
        };
      })
    };
  }

  function fmtPct(v) { return (Math.round(v * 10) / 10).toFixed(Math.round(v * 10) % 10 === 0 ? 0 : 1); }
  function fmtInt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* The outcome the sentence is about: heads, a sum of 7, the first card outcome; on a spinner or
     one die (every outcome alike) the one furthest from its expected share, first on a tie. */
  function focusIndex(sum, device) {
    var d = normalize(device);
    if (d.kind === 'twodice') return 5;
    if (d.kind === 'coin' || d.kind === 'cards') return 0;
    var best = 0;
    sum.rows.forEach(function (r, i) { if (Math.abs(r.diff) > Math.abs(sum.rows[best].diff)) best = i; });
    return best;
  }

  function sentence(sum, device) {
    if (!sum.n) return 'No trials yet. Press a Run button.';
    var r = sum.rows[focusIndex(sum, device)];
    var d = normalize(device);
    var lead = 'After ' + fmtInt(sum.n) + ' trial' + (sum.n === 1 ? '' : 's') + ': ';
    var body = fmtPct(r.observed) + '% ' + r.noun + ' against ' + fmtPct(r.expected) + '% expected';
    if (d.kind === 'spinner' || d.kind === 'die' || d.kind === 'wspinner' || d.kind === 'bag') body += ' (the furthest from expected, ' + fmtPct(Math.abs(r.diff)) + ' percentage point' + (Math.abs(r.diff) === 1 ? '' : 's') + ' away)';
    return lead + body + '.';
  }

  root.ProbLab = {
    devices: devices, normalize: normalize, outcomes: outcomes, draw: draw, trial: trial, run: run, add: add,
    deck: deck, pairs: pairs, tree: tree, eventProb: eventProb, events: events, eventSummary: eventSummary, frac: frac,
    WSPINNER_DEFAULT: WSPINNER_DEFAULT, BAG_DEFAULT: BAG_DEFAULT,
    summary: summary, sentence: sentence, pct: pct, fmtPct: fmtPct, fmtInt: fmtInt,
    CARD_RANKS: CARD_RANKS, CARD_SUITS: CARD_SUITS, DIE_SIDES: DIE_SIDES
  };
})(typeof window !== 'undefined' ? window : globalThis);
