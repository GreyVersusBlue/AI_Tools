/* pl-core.js — the model of 121 Probability Lab (M17, AI-191). Publishes ProbLab on window
   (globalThis in Node). Pure: no DOM, no storage; every draw takes an `rng` (a function
   returning floats in [0, 1): Math.random, or Rng.make(seed) from _shared/rng.js).

     ProbLab.devices()               the five devices, each { kind, name, option? }
     ProbLab.normalize(device)       a device record with its option clamped to what is allowed
     ProbLab.outcomes(device)        [{ label, noun, num, den }]: exact theoretical probabilities as
                                     integer ratios (spinner 1/n, die 1/s, coin 1/2, two dice
                                     count/36, cards count/52); the numerators sum to the denominator
     ProbLab.draw(device, rng)       one trial: { index, detail } (detail is what the page shows:
                                     the sector, the face, the two dice, the card)
     ProbLab.trial(device, rng)      the outcome index of one trial
     ProbLab.run(device, n, rng)     counts per outcome after n trials (n whole, 0 or more)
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
   are two independent fair d6 and the outcome is their sum. */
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
      { kind: 'cards', name: 'Card draw', option: { key: 'by', label: 'Look at', values: CARD_BY.slice(), def: 'suit' } }
    ];
  }

  function wholeIn(v, min, max, def) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
  }

  function normalize(d) {
    d = d && typeof d === 'object' ? d : {};
    var kind = ['spinner', 'die', 'coin', 'twodice', 'cards'].indexOf(d.kind) >= 0 ? d.kind : 'coin';
    if (kind === 'spinner') return { kind: kind, sectors: wholeIn(d.sectors, 2, 12, 4) };
    if (kind === 'die') return { kind: kind, sides: DIE_SIDES.indexOf(Number(d.sides)) >= 0 ? Number(d.sides) : 6 };
    if (kind === 'cards') return { kind: kind, by: CARD_BY.indexOf(d.by) >= 0 ? d.by : 'suit' };
    return { kind: kind };
  }

  function outcomes(device) {
    var d = normalize(device), out = [], i;
    if (d.kind === 'spinner') {
      for (i = 1; i <= d.sectors; i++) out.push({ label: String(i), noun: 'of spins landing on ' + i, num: 1, den: d.sectors });
    } else if (d.kind === 'die') {
      for (i = 1; i <= d.sides; i++) out.push({ label: String(i), noun: 'of rolls landing on ' + i, num: 1, den: d.sides });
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

  function face(rng, sides) { return Math.floor(rng() * sides) + 1; }

  function draw(device, rng) {
    var d = normalize(device);
    if (d.kind === 'spinner') { var s = face(rng, d.sectors); return { index: s - 1, detail: { sector: s } }; }
    if (d.kind === 'die') { var f = face(rng, d.sides); return { index: f - 1, detail: { face: f } }; }
    if (d.kind === 'coin') { var c = Math.floor(rng() * 2); return { index: c, detail: { side: c ? 'Tails' : 'Heads' } }; }
    if (d.kind === 'twodice') {
      var a = face(rng, 6), b = face(rng, 6);
      return { index: a + b - 2, detail: { dice: [a, b], sum: a + b } };
    }
    var card = Math.floor(rng() * 52), rank = card % 13, suit = Math.floor(card / 13);
    var idx = d.by === 'suit' ? suit : d.by === 'colour' ? (CARD_SUITS[suit].red ? 0 : 1) : (rank >= 10 ? 0 : 1);
    return { index: idx, detail: { rank: CARD_RANKS[rank], suit: CARD_SUITS[suit].name, symbol: CARD_SUITS[suit].symbol, red: CARD_SUITS[suit].red } };
  }

  function trial(device, rng) { return draw(device, rng).index; }

  function run(device, n, rng) {
    var counts = outcomes(device).map(function () { return 0; });
    var k = Math.max(0, Math.floor(Number(n) || 0));
    for (var i = 0; i < k; i++) counts[draw(device, rng).index]++;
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
    if (d.kind === 'spinner' || d.kind === 'die') body += ' (the furthest from expected, ' + fmtPct(Math.abs(r.diff)) + ' percentage point' + (Math.abs(r.diff) === 1 ? '' : 's') + ' away)';
    return lead + body + '.';
  }

  root.ProbLab = {
    devices: devices, normalize: normalize, outcomes: outcomes, draw: draw, trial: trial, run: run, add: add,
    summary: summary, sentence: sentence, pct: pct, fmtPct: fmtPct, fmtInt: fmtInt,
    CARD_RANKS: CARD_RANKS, CARD_SUITS: CARD_SUITS, DIE_SIDES: DIE_SIDES
  };
})(typeof window !== 'undefined' ? window : globalThis);
