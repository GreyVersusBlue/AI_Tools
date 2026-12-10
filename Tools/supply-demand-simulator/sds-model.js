/* sds-model.js — the economics of 145 Supply & Demand Simulator (improvement list H15, AI-239).
   `window.SupplyDemandModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/supply-demand-simulator/test/sds-model.test.mjs (npm run test:supply-demand).

   THE MODEL (linear, spec H15 item 2). One market, drawn on a chart 0 to 100 on both axes:
       demand   P = a - b Q        (slopes down: the higher the price, the less people buy)
       supply   P = c + d Q        (slopes up: the higher the price, the more sellers offer)
   defaults a 90, b 1, c 10, d 1. Where they cross is the equilibrium (the market price and quantity):
       Q* = (a - c) / (b + d)      P* = a - b Q*
   so the defaults give Q* 40, P* 50.

   A SHIFT moves a whole line sideways, in steps of 5 on the price axis:
       demand right (an increase in demand)   a + 5        demand left   a - 5
       supply right (an increase in supply)   c - 5        supply left   c + 5
   (supply moving right is the line moving DOWN: at every price sellers offer more.) A shift, or a slope change
   (the Advanced steppers), is refused when it would put Q* or P* outside 5 to 95, so the equilibrium can never
   leave the chart; the refusal leaves the market as it was and says why.

   QUANTITY AT A PRICE. Quantity demanded at P is (a - P) / b and quantity supplied (P - c) / d, never below 0
   (at a price above where demand meets the price axis nobody buys; below where supply meets it nobody sells).

   A PRICE CONTROL is one horizontal line at a price set by law:
       a ceiling (a highest legal price) BINDS when it is below P*: buyers want more than sellers offer,
           shortage = quantity demanded - quantity supplied, at the ceiling price;
       a floor (a lowest legal price) BINDS when it is above P*: sellers offer more than buyers want,
           surplus = quantity supplied - quantity demanded, at the floor price.
   A ceiling at or above P*, or a floor at or below it, does not bind: the market price is legal, so the market
   stays at its equilibrium. While a control binds, the quantity bought and sold is the smaller of the two (no
   one can be made to buy, or to sell, more than they want). The control's price runs 0 to 100 in steps of 1.

   Numbers are shown with fmtQ (quantity, up to one decimal place: 42.5, 40) and fmtP (price in dollars, two
   places: $52.50). With the default slopes every equilibrium is a multiple of 2.5; with the Advanced slopes it
   can be any number, and the words round it.

   THE SCENARIO CARDS (part 2, AI-267). The 20 cards are data in sds-scenarios.js; applyScenario(m, card) is what
   the page's Reveal does to the market, and the suite holds every card's stated price and quantity change to it. */
(function (root) {
  'use strict';

  var DEFAULTS = { a: 90, b: 1, c: 10, d: 1 };
  var SHIFT = 5;                     /* a shift moves a line 5 on the price axis */
  var EQ_MIN = 5, EQ_MAX = 95;       /* where Q* and P* must stay */
  var CHART = 100;                   /* both axes run 0 to 100 */
  var SLOPE = { min: 0.5, max: 2, step: 0.25 };
  var CONTROL = { min: 0, max: 100, step: 1 };
  var EPS = 1e-9;

  function round(v, places) { var k = Math.pow(10, places); return Math.round(v * k + (v >= 0 ? EPS : -EPS)) / k; }

  /* a market: { a, b, c, d } with b, d > 0 */
  function market(m) {
    m = m || {};
    return {
      a: m.a === undefined ? DEFAULTS.a : +m.a, b: m.b === undefined ? DEFAULTS.b : +m.b,
      c: m.c === undefined ? DEFAULTS.c : +m.c, d: m.d === undefined ? DEFAULTS.d : +m.d
    };
  }
  function equilibrium(m) {
    var q = (m.a - m.c) / (m.b + m.d);
    return { q: q, p: m.a - m.b * q };
  }
  function inRange(m) {
    if (!(m.b > 0) || !(m.d > 0)) return false;
    var e = equilibrium(m);
    return e.q >= EQ_MIN - EPS && e.q <= EQ_MAX + EPS && e.p >= EQ_MIN - EPS && e.p <= EQ_MAX + EPS;
  }
  function qd(m, p) { return Math.max(0, (m.a - p) / m.b); }
  function qs(m, p) { return Math.max(0, (p - m.c) / m.d); }
  /* the price on each line at a quantity (may be off the chart) */
  function pd(m, q) { return m.a - m.b * q; }
  function ps(m, q) { return m.c + m.d * q; }

  /* shift(m, 'demand' | 'supply', +1 right | -1 left): { ok, market, from, to, curve, dir, why } */
  function shift(m, curve, dir) {
    var n = market(m), sign = dir > 0 ? 1 : -1;
    if (curve === 'demand') n.a = m.a + sign * SHIFT;
    else if (curve === 'supply') n.c = m.c - sign * SHIFT;
    else throw new Error('shift: curve must be demand or supply');
    return result(m, n, { kind: 'shift', curve: curve, dir: sign });
  }
  /* slope(m, 'demand' | 'supply', value): the line turns about where it meets the price axis */
  function slope(m, curve, value) {
    var n = market(m), v = round(Math.min(SLOPE.max, Math.max(SLOPE.min, value)), 2);
    if (curve === 'demand') n.b = v; else if (curve === 'supply') n.d = v;
    else throw new Error('slope: curve must be demand or supply');
    var old = curve === 'demand' ? m.b : m.d;
    return result(m, n, { kind: 'slope', curve: curve, dir: v > old ? 1 : v < old ? -1 : 0 });
  }
  function result(m, n, info) {
    var ok = inRange(n);
    info.ok = ok;
    info.market = ok ? n : market(m);
    info.from = equilibrium(m);
    info.to = equilibrium(info.market);
    if (!ok) info.why = blockedWhy(info);
    return info;
  }

  /* the price control: { kind: 'none' | 'ceiling' | 'floor', price } */
  function control(m, ctl) {
    var e = equilibrium(m);
    var out = { kind: 'none', price: null, binds: false, qd: null, qs: null, gap: 0, gapKind: null, traded: e.q, eq: e };
    if (!ctl || (ctl.kind !== 'ceiling' && ctl.kind !== 'floor')) return out;
    var p = Math.min(CONTROL.max, Math.max(CONTROL.min, round(+ctl.price, 0)));
    out.kind = ctl.kind; out.price = p;
    out.qd = qd(m, p); out.qs = qs(m, p);
    out.binds = ctl.kind === 'ceiling' ? p < e.p - EPS : p > e.p + EPS;
    if (out.binds) {
      out.gapKind = ctl.kind === 'ceiling' ? 'shortage' : 'surplus';
      out.gap = ctl.kind === 'ceiling' ? out.qd - out.qs : out.qs - out.qd;
      out.traded = Math.min(out.qd, out.qs);
    }
    return out;
  }

  /* where each line crosses the chart's box, as two points [{q, p}, {q, p}] (top-left end first), or null */
  function segment(m, curve) {
    var pts = [], f = curve === 'demand' ? function (q) { return pd(m, q); } : function (q) { return ps(m, q); };
    var k = curve === 'demand' ? -m.b : m.d, p0 = f(0);
    function add(q, p) {
      if (q < -EPS || q > CHART + EPS || p < -EPS || p > CHART + EPS) return;
      q = Math.min(CHART, Math.max(0, q)); p = Math.min(CHART, Math.max(0, p));
      if (!pts.some(function (o) { return Math.abs(o.q - q) < 1e-6 && Math.abs(o.p - p) < 1e-6; })) pts.push({ q: q, p: p });
    }
    add(0, p0); add(CHART, f(CHART));
    add((0 - p0) / k, 0); add((CHART - p0) / k, CHART);
    if (pts.length < 2) return null;
    pts.sort(function (u, v) { return u.q - v.q; });
    return [pts[0], pts[pts.length - 1]];
  }

  /* ── the scenario cards (part 2, AI-267; the cards are data in sds-scenarios.js) ──
     applyScenario(m, card) is what Reveal does: a one-line card shifts its line SCENARIO_STEPS steps; a 'both' card
     shifts each line card.steps[curve] steps; a 'control' card leaves the lines and puts a ceiling or floor
     card.offset dollars from the market price (rounded to a whole dollar, as the control's own stepper is). Every
     step goes through shift(), so a card the market has no room for is refused (ok false) and nothing is half done.
     The price "after" is the price paid (the control's price when it binds) and the quantity the amount bought and
     sold, so a card's price and quantity read the same for a shift and for a control. */
  var SCENARIO_STEPS = 2;
  function trend(from, to) { return to > from + EPS ? 'up' : to < from - EPS ? 'down' : 'same'; }
  function scenarioShifts(card, steps) {
    if (card.curve === 'demand' || card.curve === 'supply') {
      return [{ curve: card.curve, dir: card.direction === 'right' ? 1 : -1, steps: steps === undefined ? SCENARIO_STEPS : steps }];
    }
    if (card.curve === 'both') {
      var st = steps || card.steps;
      return ['demand', 'supply'].map(function (c) { return { curve: c, dir: card.direction[c] === 'right' ? 1 : -1, steps: st[c] }; });
    }
    return [];
  }
  /* applyScenario(m, card, steps?): steps overrides the picture's sizes ({ demand, supply } for 'both', a number
     for one line); the suite uses it to try every size. */
  function applyScenario(m, card, steps) {
    var cur = market(m), ok = true;
    scenarioShifts(card, steps).forEach(function (s) {
      for (var i = 0; i < s.steps && ok; i++) {
        var r = shift(cur, s.curve, s.dir);
        if (!r.ok) ok = false; else cur = r.market;
      }
    });
    if (!ok) cur = market(m);
    var e0 = equilibrium(m), e1 = equilibrium(cur);
    var ctl = { kind: 'none', price: null };
    if (card.curve === 'control') {
      ctl = { kind: card.direction, price: Math.min(CONTROL.max, Math.max(CONTROL.min, round(e1.p + card.offset, 0))) };
    }
    var c = control(cur, ctl);
    var to = { p: c.binds ? c.price : e1.p, q: c.traded };
    return { ok: ok, card: card.id, fromMarket: market(m), market: cur, ctl: ctl, control: c, from: { p: e0.p, q: e0.q }, to: to,
      price: trend(e0.p, to.p), quantity: trend(e0.q, to.q), gap: c.binds ? c.gapKind : null };
  }
  /* the prediction's choices and the right one, from the card's own fields */
  var SHIFT_CHOICES = [
    { id: 'demand-right', label: 'Demand shifts right' },
    { id: 'demand-left', label: 'Demand shifts left' },
    { id: 'supply-right', label: 'Supply shifts right' },
    { id: 'supply-left', label: 'Supply shifts left' }
  ];
  var BOTH_CHOICES = [
    { id: 'up-up', label: 'Price and quantity both rise' },
    { id: 'either-up', label: 'Quantity rises; price could rise or fall' },
    { id: 'up-either', label: 'Price rises; quantity could rise or fall' },
    { id: 'down-down', label: 'Price and quantity both fall' }
  ];
  var CONTROL_CHOICES = [
    { id: 'shortage', label: 'A shortage' },
    { id: 'surplus', label: 'A surplus' },
    { id: 'none', label: 'No change: the law has no effect' }
  ];
  function scenarioChoices(card) {
    return (card.curve === 'both' ? BOTH_CHOICES : card.curve === 'control' ? CONTROL_CHOICES : SHIFT_CHOICES)
      .map(function (c) { return { id: c.id, label: c.label }; });
  }
  function scenarioAnswer(card) {
    if (card.curve === 'both') return card.price + '-' + card.quantity;
    if (card.curve === 'control') return card.gap;
    return card.curve + '-' + card.direction;
  }
  /* "rises from $50.00 to $55.00" */
  function moveWords(from, to, fmt) {
    var t = trend(from, to);
    if (t === 'same') return 'stays at ' + fmt(to);
    return (t === 'up' ? 'rises' : 'falls') + ' from ' + fmt(from) + ' to ' + fmt(to);
  }
  /* the answer key's words: "Demand shifts right", "Rises" */
  function scenarioWhatWords(card) {
    if (card.curve === 'both') return 'Demand shifts ' + card.direction.demand + ' and supply shifts ' + card.direction.supply;
    if (card.curve === 'control') return (card.direction === 'ceiling' ? 'A price ceiling below the market price' : 'A price floor above the market price') + ': a ' + card.gap;
    return name(card.curve) + ' shifts ' + card.direction;
  }
  function trendWord(t) { return t === 'up' ? 'Rises' : t === 'down' ? 'Falls' : t === 'either' ? 'Could rise or fall' : 'Stays the same'; }
  /* what the picture shows after Reveal, in one or two sentences */
  function scenarioResultWords(card, res) {
    var said = 'In the picture the price ' + moveWords(res.from.p, res.to.p, fmtP) + ' and the quantity ' +
      moveWords(res.from.q, res.to.q, fmtQ) + '.';
    if (card.curve === 'both') {
      var st = card.steps, big = st.demand > st.supply ? 'demand' : 'supply', small = big === 'demand' ? 'supply' : 'demand';
      var which = card.price === 'either' ? 'price' : 'quantity';
      var swapped = applyScenario(res.fromMarket, card, { demand: st.supply, supply: st.demand });
      said += ' Here ' + big + ' shifted further than ' + small + '; had ' + small + ' shifted further, the ' + which +
        ' would have ' + (swapped[which] === 'up' ? 'risen' : swapped[which] === 'down' ? 'fallen' : 'stayed the same') + '.';
    }
    if (card.curve === 'control') {
      var c = res.control;
      said = 'In the picture the ' + (c.kind === 'ceiling' ? 'ceiling' : 'floor') + ' is ' + fmtP(c.price) +
        ': quantity demanded ' + fmtQ(c.qd) + ', quantity supplied ' + fmtQ(c.qs) + ', a ' + c.gapKind + ' of ' + fmtQ(c.gap) +
        ', and only ' + fmtQ(c.traded) + ' are bought and sold.';
    }
    return said;
  }

  /* ── words ── */
  function fmtQ(v) {
    var r = round(v, 1);
    if (Object.is(r, -0)) r = 0;
    return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1));
  }
  function fmtP(v) { var r = round(v, 2); if (Object.is(r, -0)) r = 0; return '$' + r.toFixed(2); }
  function name(curve) { return curve === 'demand' ? 'Demand' : 'Supply'; }
  function eqWords(e) { return 'Price ' + fmtP(e.p) + ', quantity ' + fmtQ(e.q) + '.'; }
  function changeWords(info) {
    if (info.kind === 'shift') return name(info.curve) + ' shifted ' + (info.dir > 0 ? 'right' : 'left') + '.';
    if (info.dir === 0) return name(info.curve) + ' did not change.';
    return name(info.curve) + ' is ' + (info.dir > 0 ? 'steeper' : 'flatter') + '.';
  }
  function blockedWhy(info) {
    var what = info.kind === 'shift' ? name(info.curve) + ' cannot shift further ' + (info.dir > 0 ? 'right' : 'left')
      : name(info.curve) + ' cannot get any ' + (info.dir > 0 ? 'steeper' : 'flatter') + ' here';
    return what + ': the equilibrium would leave the chart.';
  }
  /* "Demand shifted right. Price $52.50, quantity 42.5." */
  function announce(info) { return info.ok ? changeWords(info) + ' ' + eqWords(info.to) : info.why; }
  function controlName(kind) { return kind === 'ceiling' ? 'Price ceiling' : kind === 'floor' ? 'Price floor' : 'No price control'; }
  function gapWords(c) {
    if (!c.binds) return '';
    return (c.gapKind === 'shortage' ? 'Shortage of ' : 'Surplus of ') + fmtQ(c.gap);
  }
  /* "Price ceiling $30.00. It is below the market price, so it binds: shortage of 40." */
  function controlWords(c) {
    if (c.kind === 'none') return 'No price control.';
    var head = controlName(c.kind) + ' ' + fmtP(c.price) + '. ';
    if (!c.binds) {
      return head + (c.kind === 'ceiling' ? 'It is at or above' : 'It is at or below') +
        ' the market price of ' + fmtP(c.eq.p) + ', so it does not bind.';
    }
    return head + 'It is ' + (c.kind === 'ceiling' ? 'below' : 'above') + ' the market price of ' + fmtP(c.eq.p) +
      ', so it binds. Quantity demanded ' + fmtQ(c.qd) + ', quantity supplied ' + fmtQ(c.qs) + ': ' +
      gapWords(c).charAt(0).toLowerCase() + gapWords(c).slice(1) + '.';
  }

  root.SupplyDemandModel = {
    DEFAULTS: DEFAULTS, SHIFT: SHIFT, EQ_MIN: EQ_MIN, EQ_MAX: EQ_MAX, CHART: CHART, SLOPE: SLOPE, CONTROL: CONTROL,
    market: market, equilibrium: equilibrium, inRange: inRange, qd: qd, qs: qs, pd: pd, ps: ps,
    shift: shift, slope: slope, control: control, segment: segment,
    fmtQ: fmtQ, fmtP: fmtP, eqWords: eqWords, changeWords: changeWords, announce: announce,
    controlName: controlName, gapWords: gapWords, controlWords: controlWords,
    SCENARIO_STEPS: SCENARIO_STEPS, trend: trend, scenarioShifts: scenarioShifts, applyScenario: applyScenario,
    scenarioChoices: scenarioChoices, scenarioAnswer: scenarioAnswer, scenarioResultWords: scenarioResultWords,
    scenarioWhatWords: scenarioWhatWords, trendWord: trendWord
  };
})(typeof window !== 'undefined' ? window : globalThis);
