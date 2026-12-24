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

   THE HIGH SCHOOL LAYER (WH16, AI-488; every number here is exact in this model and held by the suite). Areas are
   in dollars: a width in units times a height in dollars per unit. With no tax and no control the market sells Q*
   at P*:
       consumer surplus  = the area under demand and above the price buyers pay, up to the quantity traded
                         = (1/2) b Q*^2 at the equilibrium (a triangle)
       producer surplus  = the area above supply and below the price sellers keep, up to the quantity traded
                         = (1/2) d Q*^2 at the equilibrium
   so the defaults give 800 and 800. At any quantity Q traded, buyers pay pBuy and sellers keep pSell:
       CS = a Q - b Q^2 / 2 - pBuy Q     PS = pSell Q - c Q - d Q^2 / 2     tax revenue = (pBuy - pSell) Q
       DWL (deadweight loss) = (1/2) (pd(Q) - ps(Q)) (Q* - Q): the triangle of trades that would have helped both
                         sides and did not happen. CS + PS + revenue + DWL is always (1/2)(b + d) Q*^2, the surplus
                         with no tax and no control, which is what the suite holds over thousands of random markets.
   A BINDING CEILING sells only what sellers offer at that price, Q = qs(ceiling), and a BINDING FLOOR only what buyers
   want, Q = qd(floor); a control that does not bind changes nothing. The surplus is measured with the usual
   assumption, said on the page: with a ceiling the buyers who value the good most are the ones who get it, with a
   floor the sellers with the lowest costs are the ones who sell (and nobody buys the extra: no government purchase).
   A TAX is a per-unit amount t collected on each unit sold (who writes the cheque does not matter): the quantity falls
   to qT = (a - c - t) / (b + d), buyers pay pd(qT), sellers keep ps(qT), and the two differ by t. Buyers bear the
   share b / (b + d) of it and sellers d / (b + d): the steeper line bears more. A tax is refused, like a shift, when
   it would put qT below 5 (EQ_MIN), and it is not offered with a price control (a tax and a binding control together
   is a different, larger model than this chart holds).
   ELASTICITY. On a straight line elasticity changes from point to point, so the page only ever speaks of it at the
   equilibrium (POINT elasticity there): demand P* / (b Q*), supply P* / (d Q*); a value above 1 is elastic at that
   point, below 1 inelastic, 1 unit elastic. The presets turn a line about the equilibrium (a steeper or flatter
   slope with the equilibrium where it was, so one thing changes at a time); none of them calls a whole line elastic.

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
  var TAX = { min: 0, max: 30, step: 1 };     /* the per-unit tax, in dollars (WH16) */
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
  function shift(m, curve, dir, t) {
    var n = market(m), sign = dir > 0 ? 1 : -1;
    if (curve === 'demand') n.a = m.a + sign * SHIFT;
    else if (curve === 'supply') n.c = m.c - sign * SHIFT;
    else throw new Error('shift: curve must be demand or supply');
    return result(m, n, { kind: 'shift', curve: curve, dir: sign }, t);
  }
  /* slope(m, 'demand' | 'supply', value): the line turns about where it meets the price axis */
  function slope(m, curve, value, t) {
    var n = market(m), v = round(Math.min(SLOPE.max, Math.max(SLOPE.min, value)), 2);
    if (curve === 'demand') n.b = v; else if (curve === 'supply') n.d = v;
    else throw new Error('slope: curve must be demand or supply');
    var old = curve === 'demand' ? m.b : m.d;
    return result(m, n, { kind: 'slope', curve: curve, dir: v > old ? 1 : v < old ? -1 : 0 }, t);
  }
  /* t (WH16): a tax in force; a market whose quantity under it would fall below EQ_MIN is refused too */
  function result(m, n, info, t) {
    var ok = inRange(n) && taxRoom(n, t);
    info.ok = ok;
    info.t = t > 0 ? t : 0;
    info.market = ok ? n : market(m);
    info.from = equilibrium(m);
    info.to = equilibrium(info.market);
    info.lim = taxLimit(n, t);
    if (!ok) info.why = blockedWhy(info, inRange(n));
    return info;
  }
  /* qT = (a - c - t) / (b + d): the quantity sold under a per-unit tax t */
  function taxQuantity(m, t) { return (m.a - m.c - (t > 0 ? t : 0)) / (m.b + m.d); }
  /* what stops a tax of t: 'units' when fewer than EQ_MIN would be sold, 'sellers' when sellers would keep less than $0
     (a price below $0 does not exist), '' when the market can carry it. Units first when both. */
  function taxLimit(m, t) {
    if (!(t > 0)) return '';
    if (taxQuantity(m, t) < EQ_MIN - EPS) return 'units';
    if (m.c + m.d * taxQuantity(m, t) < -EPS) return 'sellers';
    return '';
  }
  function taxRoom(m, t) { return taxLimit(m, t) === ''; }
  /* the largest whole-dollar tax (0 to 30) this market can carry, 0 when it cannot carry even $1.
     Units: qT = (a - c - t) / (b + d) >= EQ_MIN. Sellers keep c + d qT >= 0, which is t <= a + c b / d. */
  function maxTax(m) {
    var byUnits = Math.floor((m.a - m.c) - EQ_MIN * (m.b + m.d) + EPS), bySellers = Math.floor(m.a + m.c * m.b / m.d + EPS);
    return Math.max(TAX.min, Math.min(TAX.max, byUnits, bySellers));
  }
  /* what stops the next dollar after the largest tax: 'units', 'sellers', or '' when the range's top (30) does */
  function maxTaxBy(m) {
    var mt = maxTax(m);
    return mt >= TAX.max ? '' : taxLimit(m, mt + 1);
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

  /* ── the high school layer (WH16, AI-488): surplus, tax, deadweight loss, elasticity ── */

  /* the equilibrium's elasticities (point elasticity at E): demand P* over (b Q*), supply P* over (d Q*) */
  function elasticity(m) {
    var e = equilibrium(m);
    return { q: e.q, p: e.p, demand: e.p / (m.b * e.q), supply: e.p / (m.d * e.q) };
  }
  /* "elastic" above 1, "inelastic" below, "unit elastic" at 1, judged on the number as shown (two places) */
  function elasticKind(v) { var r = round(v, 2); return r > 1 ? 'elastic' : r < 1 ? 'inelastic' : 'unit elastic'; }

  function dedupePts(pts) {
    var out = [];
    pts.forEach(function (pt) {
      var last = out[out.length - 1];
      if (!last || Math.abs(last.q - pt.q) > 1e-9 || Math.abs(last.p - pt.p) > 1e-9) out.push(pt);
    });
    if (out.length > 1 && Math.abs(out[0].q - out[out.length - 1].q) < 1e-9 && Math.abs(out[0].p - out[out.length - 1].p) < 1e-9) out.pop();
    return out;
  }
  function polyArea(pts) {
    var s = 0;
    for (var i = 0; i < pts.length; i++) { var u = pts[i], v = pts[(i + 1) % pts.length]; s += u.q * v.p - v.q * u.p; }
    return Math.abs(s) / 2;
  }
  /* a polygon cut to the chart's box (Sutherland-Hodgman against the four sides): what the page can draw. */
  function clipToChart(pts) {
    var sides = [
      function (pt) { return pt.q >= 0; }, function (pt) { return pt.q <= CHART; },
      function (pt) { return pt.p >= 0; }, function (pt) { return pt.p <= CHART; }
    ];
    var edge = [
      function (u, v) { var k = (0 - u.q) / (v.q - u.q); return { q: 0, p: u.p + k * (v.p - u.p) }; },
      function (u, v) { var k = (CHART - u.q) / (v.q - u.q); return { q: CHART, p: u.p + k * (v.p - u.p) }; },
      function (u, v) { var k = (0 - u.p) / (v.p - u.p); return { q: u.q + k * (v.q - u.q), p: 0 }; },
      function (u, v) { var k = (CHART - u.p) / (v.p - u.p); return { q: u.q + k * (v.q - u.q), p: CHART }; }
    ];
    var out = pts.slice();
    for (var s = 0; s < 4 && out.length; s++) {
      var inp = out; out = [];
      for (var i = 0; i < inp.length; i++) {
        var cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
        var ci = sides[s](cur), pi = sides[s](prev);
        if (ci) { if (!pi) out.push(edge[s](prev, cur)); out.push(cur); }
        else if (pi) out.push(edge[s](prev, cur));
      }
    }
    return dedupePts(out);
  }

  /* ── sellers' costs never go below $0 (decision, 2026-12-24): a price or cost below $0 does not exist, so where the
     supply line runs below the quantity axis (a negative intercept c) the cost of those units counts as $0 ── */
  function cost(m, x) { return Math.max(0, ps(m, x)); }
  /* the quantity where the supply line meets the quantity axis (0 when it starts at or above it) */
  function zeroAt(m) { return m.c < 0 ? -m.c / m.d : 0; }
  /* the sellers' total cost of units 0 to q: the area under the supply line floored at $0 */
  function costArea(m, q) {
    var x0 = zeroAt(m);
    if (q <= x0) return 0;
    return m.c >= 0 ? m.c * q + m.d * q * q / 2 : m.d * (q - x0) * (q - x0) / 2;
  }
  /* the area between demand and the floored supply from quantity lo to hi: the surplus those units make */
  function area(m, lo, hi) {
    return m.a * (hi - lo) - m.b * (hi * hi - lo * lo) / 2 - (costArea(m, hi) - costArea(m, lo));
  }
  /* true when the floor at $0 changes producer surplus (some unit sold would have cost less than $0) */
  function floored(m, q) { return m.c < 0 && q > 1e-9; }

  /* outcome(m, { tax, ctl }): what the market does and who gets what.
       { ok, why, kind: 'free' | 'tax' | 'ceiling' | 'floor', binds, q, pBuy, pSell, tax, eq,
         cs, ps, revenue, dwl, total, buyersBear, sellersBear, buyersShare, sellersShare,
         polys: { cs, ps, rev, dwl } each { pts, shown, value, off } }
     pts are the whole shape in chart units, shown the same cut to the chart (what is drawn), off true when the cut
     lost some of it (a line meets the price axis above 100 or below 0), and value is the whole area either way.
     A shape of area 0 is null. */
  function outcome(m, st) {
    st = st || {};
    var t = st.tax > 0 ? Math.min(TAX.max, Math.max(TAX.min, round(+st.tax, 0))) : 0;
    var ctl = st.ctl && (st.ctl.kind === 'ceiling' || st.ctl.kind === 'floor') ? st.ctl : { kind: 'none', price: null };
    var e = equilibrium(m);
    var out = { ok: true, why: '', kind: 'free', binds: false, q: e.q, pBuy: e.p, pSell: e.p, tax: 0, eq: e,
      cs: 0, ps: 0, revenue: 0, dwl: 0, total: area(m, 0, e.q),
      buyersBear: 0, sellersBear: 0, buyersShare: 0, sellersShare: 0, polys: { cs: null, ps: null, rev: null, dwl: null } };
    if (t > 0 && ctl.kind !== 'none') {
      out.ok = false; out.why = 'A tax and a price control are not shown together: choose one.';
      return out;
    }
    if (t > 0) {
      var qT = taxQuantity(m, t);
      var lim = taxLimit(m, t);
      if (lim) { out.ok = false; out.why = lim === 'sellers' ? 'A tax of ' + fmtD(t) + ' would leave sellers keeping less than $0, and this model does not allow a price below $0. The largest tax this market can carry is ' + fmtD(maxTax(m)) + '.'
        : 'A tax of ' + fmtD(t) + ' would leave fewer than ' + EQ_MIN + ' units sold, which this chart cannot show. The largest tax this market can carry is ' + fmtD(maxTax(m)) + '.'; return out; }
      out.kind = 'tax'; out.tax = t; out.q = qT; out.pBuy = pd(m, qT); out.pSell = ps(m, qT);
      out.buyersShare = 100 * m.b / (m.b + m.d); out.sellersShare = 100 - out.buyersShare;
      out.buyersBear = t * qT * m.b / (m.b + m.d); out.sellersBear = t * qT * m.d / (m.b + m.d);
    } else if (ctl.kind !== 'none') {
      var c = control(m, ctl);
      out.kind = ctl.kind; out.binds = c.binds;
      if (c.binds) { out.q = c.traded; out.pBuy = c.price; out.pSell = c.price; }
    }
    var q = out.q;
    out.cs = m.a * q - m.b * q * q / 2 - out.pBuy * q;
    out.ps = out.pSell * q - costArea(m, q);
    out.revenue = (out.pBuy - out.pSell) * q;
    out.dwl = area(m, q, e.q);
    out.floored = floored(m, q);
    if (Math.abs(out.cs) < 1e-9) out.cs = 0;
    if (Math.abs(out.ps) < 1e-9) out.ps = 0;
    if (Math.abs(out.dwl) < 1e-9) out.dwl = 0;
    function shape(raw, value) {
      var pts = dedupePts(raw);
      if (value <= 1e-9 || pts.length < 3) return null;
      var shown = clipToChart(pts), whole = polyArea(pts), seen = shown.length >= 3 ? polyArea(shown) : 0;
      return { pts: pts, shown: shown.length >= 3 ? shown : [], value: value, off: seen < whole - 1e-6 };
    }
    /* the supply line as sellers' costs, never below $0: from (lo, cost) along the line to (hi, cost), through the
       point where it meets the quantity axis when that lies between */
    function costLine(lo, hi) {
      var pts = [{ q: lo, p: cost(m, lo) }], x0 = zeroAt(m);
      if (x0 > lo + 1e-9 && x0 < hi - 1e-9) pts.push({ q: x0, p: 0 });
      pts.push({ q: hi, p: cost(m, hi) });
      return pts;
    }
    out.polys.cs = shape([{ q: 0, p: out.pBuy }, { q: 0, p: m.a }, { q: q, p: pd(m, q) }, { q: q, p: out.pBuy }], out.cs);
    out.polys.ps = shape(costLine(0, q).concat([{ q: q, p: out.pSell }, { q: 0, p: out.pSell }]), out.ps);
    out.polys.rev = shape([{ q: 0, p: out.pSell }, { q: 0, p: out.pBuy }, { q: q, p: out.pBuy }, { q: q, p: out.pSell }], out.revenue);
    out.polys.dwl = shape([{ q: q, p: pd(m, q) }].concat(costLine(q, e.q)), out.dwl);
    return out;
  }
  /* the spec's two entry points: surplus(m, ctl?) -> { cs, ps, dwl } and tax(m, t) -> { qT, pBuyers, ... } */
  function surplus(m, ctl) {
    var o = outcome(m, { ctl: ctl });
    return { cs: o.cs, ps: o.ps, dwl: o.dwl, q: o.q, total: o.total, binds: o.binds, kind: o.kind };
  }
  function tax(m, t) {
    var o = outcome(m, { tax: t });
    return { ok: o.ok, why: o.why, t: o.tax, qT: o.q, pBuyers: o.pBuy, pSellers: o.pSell, revenue: o.revenue, dwl: o.dwl, cs: o.cs, ps: o.ps,
      total: o.total, buyersBear: o.buyersBear, sellersBear: o.sellersBear, buyersShare: o.buyersShare, sellersShare: o.sellersShare };
  }

  /* ── the elasticity presets: turn one line about the equilibrium, so the equilibrium stays where it is ── */
  var ELASTICITY_PRESETS = [
    { id: 'steeper', slope: SLOPE.max, label: 'Steeper' },
    { id: 'flatter', slope: SLOPE.min, label: 'Flatter' },
    { id: 'unit', slope: null, label: 'About 1 at E' }
  ];
  /* the slope (a quarter step, inside the stepper's range) that makes elasticity at E nearest 1, and whether that is
     near enough (within a quarter of 1) to be called about 1 */
  function unitSlope(m, curve) {
    var e = equilibrium(m), ideal = e.p / e.q;
    var v = Math.min(SLOPE.max, Math.max(SLOPE.min, round(Math.round(ideal / SLOPE.step) * SLOPE.step, 2)));
    var eps = e.p / (v * e.q);
    return { slope: v, elasticity: eps, ok: Math.abs(eps - 1) <= 0.25 + EPS };
  }
  function presetSlope(m, curve, id) {
    for (var i = 0; i < ELASTICITY_PRESETS.length; i++) {
      var p = ELASTICITY_PRESETS[i];
      if (p.id === id) return p.slope === null ? unitSlope(m, curve) : { slope: p.slope, elasticity: equilibrium(m).p / (p.slope * equilibrium(m).q), ok: true };
    }
    throw new Error('preset: unknown preset ' + id);
  }
  /* preset(m, 'demand' | 'supply', id, t?): { ok, why, market, slope, curve, id, from, to, before, after }.
     The market comes back with the same equilibrium; a preset that would change nothing is not ok. */
  function preset(m, curve, id, t) {
    if (curve !== 'demand' && curve !== 'supply') throw new Error('preset: curve must be demand or supply');
    var info = { kind: 'preset', curve: curve, id: id, ok: false, why: '', market: market(m), slope: null, t: t > 0 ? t : 0 };
    var e = equilibrium(m), want = presetSlope(m, curve, id), old = curve === 'demand' ? m.b : m.d;
    info.slope = want.slope; info.from = e; info.to = e; info.before = elasticity(m);
    info.after = info.before;
    if (!want.ok) { info.why = name(curve) + ' cannot be made about unit elastic at the equilibrium here: that would take a slope of ' + fmtSlope(e.p / e.q) + ', outside ' + SLOPE.min + ' to ' + SLOPE.max + '.'; return info; }
    if (Math.abs(want.slope - old) < EPS) { info.why = name(curve) + ' already has slope ' + fmtSlope(old) + '.'; return info; }
    var n = market(m);
    if (curve === 'demand') { n.b = want.slope; n.a = round(e.p + want.slope * e.q, 6); }
    else { n.d = want.slope; n.c = round(e.p - want.slope * e.q, 6); }
    if (!inRange(n) || !taxRoom(n, t)) { info.why = name(curve) + ' cannot be made ' + (want.slope > old ? 'steeper' : 'flatter') + ' with the ' + fmtD(t) + ' tax in place: ' + (taxLimit(n, t) === 'sellers' ? 'sellers would keep less than $0' : 'the quantity sold would fall below ' + EQ_MIN) + '. Lower the tax first.'; return info; }
    info.ok = true; info.market = n; info.after = elasticity(n); info.dir = want.slope > old ? 1 : -1;
    return info;
  }
  function fmtSlope(v) { return String(round(v, 2)); }
  function fmtPct(v) { var r = round(v, 1); return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + '%'; }
  function fmtE(v) { return String(round(v, 2)); }
  /* dollars: whole where whole, else two places, thousands with a comma ($1,050, $612.50) */
  function fmtD(v) {
    var r = round(v, 2);
    if (Object.is(r, -0)) r = 0;
    var s = Math.abs(r % 1) < 1e-9 ? Math.abs(r).toFixed(0) : Math.abs(r).toFixed(2);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (r < 0 ? '-$' : '$') + parts.join('.');
  }

  /* ── the high school words; what is hidden is not in them ──
     show: { cs, ps, rev, dwl, who, el } (true or false for each); an area of 0 has no words. */
  function elasticityWords(m, taxed) {
    var el = elasticity(m);
    function one(label, v, what) {
      var k = elasticKind(v);
      return label + ' elasticity at E' + (taxed && label === 'Demand' ? ' (the equilibrium without the tax)' : '') + ' is ' + fmtE(v) + ' (' + k + ' at this point): a 1% rise in price ' + what + ' by about ' + fmtE(v) + '%.';
    }
    return one('Demand', el.demand, 'lowers the quantity demanded') + ' ' + one('Supply', el.supply, 'raises the quantity supplied');
  }
  function surplusWords(o, show) {
    var bits = [];
    if (show.cs && o.polys.cs) bits.push('consumer surplus ' + fmtD(o.cs));
    if (show.ps && o.polys.ps) bits.push('producer surplus ' + fmtD(o.ps));
    if (show.rev && o.polys.rev) bits.push('tax revenue ' + fmtD(o.revenue));
    if (show.dwl && o.polys.dwl) bits.push('deadweight loss ' + fmtD(o.dwl));
    if (!bits.length) return '';
    var list = bits.length === 1 ? bits[0] : bits.length === 2 ? bits[0] + ' and ' + bits[1]
      : bits.slice(0, -1).join(', ') + ', and ' + bits[bits.length - 1];
    return list.charAt(0).toUpperCase() + list.slice(1) + '.';
  }
  /* who bears the tax; with the revenue hidden the two shares in dollars would give it away (they add up to it), so only per cents */
  function whoWords(o, showRev) {
    if (showRev === false) return 'Buyers bear ' + fmtPct(o.buyersShare) + ' of the tax, sellers ' + fmtPct(o.sellersShare) + '.';
    return 'Buyers bear ' + fmtD(o.buyersBear) + ' of the ' + fmtD(o.revenue) + ' tax revenue (' + fmtPct(o.buyersShare) + '), sellers ' + fmtD(o.sellersBear) + ' (' + fmtPct(o.sellersShare) + ').';
  }
  /* why one side bears more: the steeper line at E (the less elastic side) takes the larger share, b / (b + d) for buyers */
  function whyWords(m) {
    if (Math.abs(m.b - m.d) < EPS) return 'Demand and supply are equally steep, so buyers and sellers share the tax equally.';
    return 'The side whose line is steeper, and so less elastic at E where both lines meet, bears more of the tax: here ' + (m.b > m.d ? 'demand is steeper, so buyers' : 'supply is steeper, so sellers') + ' bear more.';
  }
  function whyShort(m) {
    if (Math.abs(m.b - m.d) < EPS) return 'Equally steep, so the tax is shared equally.';
    return (m.b > m.d ? 'Demand' : 'Supply') + ' is steeper, so less elastic at E; ' + (m.b > m.d ? 'buyers' : 'sellers') + ' bear more.';
  }
  /* the one sentence for costs below $0 (only said when it applies) */
  function floorWords() { return 'Where the supply line runs below $0, this model counts the cost of those units as $0 in producer surplus.'; }
  function highSchoolWords(m, st, show) {
    show = show || {};
    var o = outcome(m, st), out = [];
    if (!o.ok) return o.why;
    if (o.kind === 'tax') {
      out.push('A tax of ' + fmtD(o.tax) + ' per unit: buyers pay ' + fmtP(o.pBuy) + ', sellers keep ' + fmtP(o.pSell) + ', and ' + fmtQ(o.q) + ' units are bought and sold.');
      if (show.who) out.push(whoWords(o, !!show.rev && !!o.polys.rev));
    } else if (o.kind !== 'free' && !o.binds) {
      out.push('The ' + (o.kind === 'ceiling' ? 'ceiling' : 'floor') + ' does not bind, so nothing changes.');
    } else if (o.binds) {
      if (o.q <= 1e-9) out.push('The ' + o.kind + ' binds: at that price ' + (o.kind === 'ceiling' ? 'sellers offer nothing' : 'buyers want nothing') + ', so no units are bought and sold' + (show.dwl ? ' and all the surplus is lost.' : '.'));
      else out.push('The ' + o.kind + ' binds: only ' + fmtQ(o.q) + ' units are bought and sold, ' + (o.kind === 'ceiling'
        ? 'the amount sellers offer at that price. Surplus is measured as if the buyers who value the good most get those units.'
        : 'the amount buyers want at that price. Surplus is measured as if the sellers with the lowest costs do the selling, and nobody (not the government either) buys the unsold units.'));
    }
    var s = surplusWords(o, show);
    if (s) out.push(s);
    if (show.el) out.push(elasticityWords(m, o.kind === 'tax'));
    return out.join(' ');
  }
  /* the sentence a preset announces: it names what changed and what did not; the elasticity number only when it may be said */
  function presetWords(info, showEl) {
    if (!info.ok) return info.why;
    var el = elasticity(info.market), v = info.curve === 'demand' ? el.demand : el.supply;
    var who = info.curve === 'demand' ? 'buyers' : 'sellers';
    return name(info.curve) + ' is ' + (info.dir > 0 ? 'steeper' : 'flatter') + ' (slope ' + fmtSlope(info.slope) + '). The line turned about E, so the equilibrium stays at a price of ' +
      fmtP(info.to.p) + ' and a quantity of ' + fmtQ(info.to.q) + '. ' +
      (showEl === false ? 'Near' : name(info.curve) + ' elasticity at E is now ' + fmtE(v) + ': ' + (info.id === 'unit' && Math.abs(v - 1) > 1e-9 ? 'close to unit elastic' : elasticKind(v)) + ' at this point; near') +
      ' E ' + who + ' react ' + (info.dir > 0 ? 'less' : 'more') + ' to a change in price.';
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
  function blockedWhy(info, chartOk) {
    if (chartOk === true && info.t > 0) {
      return (info.kind === 'shift' ? name(info.curve) + ' cannot shift further ' + (info.dir > 0 ? 'right' : 'left')
        : name(info.curve) + ' cannot get any ' + (info.dir > 0 ? 'steeper' : 'flatter') + ' here') +
        ': with the ' + fmtD(info.t) + ' tax, ' + (info.lim === 'sellers' ? 'sellers would keep less than $0, and this model does not allow a price below $0.' : 'the quantity sold would fall below ' + EQ_MIN + '.');
    }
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
    scenarioWhatWords: scenarioWhatWords, trendWord: trendWord,
    TAX: TAX, taxQuantity: taxQuantity, taxRoom: taxRoom, taxLimit: taxLimit, maxTax: maxTax, maxTaxBy: maxTaxBy, costArea: costArea, floored: floored, elasticity: elasticity, elasticKind: elasticKind,
    outcome: outcome, surplus: surplus, tax: tax, clipToChart: clipToChart, polyArea: polyArea,
    ELASTICITY_PRESETS: ELASTICITY_PRESETS, unitSlope: unitSlope, preset: preset, presetWords: presetWords,
    fmtD: fmtD, fmtPct: fmtPct, fmtE: fmtE, fmtSlope: fmtSlope, elasticityWords: elasticityWords, surplusWords: surplusWords,
    whoWords: whoWords, whyWords: whyWords, whyShort: whyShort, floorWords: floorWords, highSchoolWords: highSchoolWords
  };
})(typeof window !== 'undefined' ? window : globalThis);
