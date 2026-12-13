/* ecs-engine.js — the arithmetic of 134 Budget / Economy Classroom Simulation (H23, AI-209).

   Pure functions over EcsData (ecs-data.js, loaded first): no DOM, no storage, no clock, no
   Math.random. The page, the printed key and ecs-engine.test.mjs all call these, so a number on a
   card, in the key and in the on-screen ledger is worked out in one place.

     makeHouseholds(n, seed)    n numbered households (1..32), one archetype each, the twelve in a
                                seeded order and cycling when n is above 12. Same n and seed, same list.
     drawEvents(seed, rounds)   `rounds` different event ids from a seeded shuffle of the sixteen.
     dealEvents(n, seed, rounds) one drawEvents() per household, each from its own seed.
     income(arch)               money in each month: take-home pay plus the Child Tax Credit (AI-324).
     amounts(arch)              the numbers a household card prints: money in, fixed total, left over,
                                8% of housing, 10% of food, a week of pay, the repair bill.
     eventValue(arch, id, opts) what one event does in one month: { amount (signed: + is money in),
                                wantsOff, freeWant, extraPct }.
     wantsCost(ids, eventId)    the price of the wants bought, after a sale or a free class.
     ledgerRow(arch, prev, c)   one month: start, pay, fixed, event, wants, save, balance, savings
                                before and after interest, and `short` if the balance or the savings
                                went below zero.
     run(arch, choices)         the four months, each row from the one before.

   MONEY. Whole dollars. A percentage is rounded to the nearest dollar (Math.round); the data keeps
   housing a multiple of 25 and food a multiple of 10 so the event cards never need it, and interest
   is the one place it does. The balance is the money left in hand at the end of the month; "save"
   moves money into savings (a negative save takes it out); interest is 2% of the savings after that
   move (4% in a savings-bonus month).
*/
(function (root) {
  'use strict';
  var D = root.EcsData;
  var MAX_HOUSEHOLDS = 32;

  /* mulberry32: a small seeded generator, so a seed always gives the same deal. */
  function rng(seed) {
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(list, seed) {
    var out = list.slice(), r = rng(seed);
    for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  }
  function clampInt(v, lo, hi, dflt) {
    var n = Math.floor(Number(v));
    if (!isFinite(n)) return dflt;
    return Math.max(lo, Math.min(hi, n));
  }
  function cleanSeed(seed) { return clampInt(seed, 1, 2147483646, 1); }   /* the page asks for 1..999999; a household's own seed runs higher */

  function makeHouseholds(n, seed) {
    n = clampInt(n, 1, MAX_HOUSEHOLDS, 24);
    var order = shuffled(D.ARCHETYPES.map(function (a) { return a.id; }), cleanSeed(seed));
    var out = [];
    for (var i = 0; i < n; i++) out.push({ number: i + 1, archetype: order[i % order.length] });
    return out;
  }

  function drawEvents(seed, rounds) {
    rounds = clampInt(rounds, 0, D.EVENTS.length, D.MONTHS);
    return shuffled(D.EVENTS.map(function (e) { return e.id; }), cleanSeed(seed)).slice(0, rounds);
  }
  /* household h's own seed: the deal for household 3 does not depend on how many households there are */
  function householdSeed(seed, number) { return ((cleanSeed(seed) * 7919 + number * 104729) % 2147483646) + 1; }
  function dealEvents(n, seed, rounds) {
    return makeHouseholds(n, seed).map(function (h) { return drawEvents(householdSeed(seed, h.number), rounds); });
  }

  function pct(value, p) { return Math.round(value * p / 100); }
  function fixedTotal(arch) {
    return D.COST_KEYS.reduce(function (s, k) { return s + arch.costs[k]; }, 0);
  }
  /* the Child Tax Credit is money in, not pay: a week without pay is a quarter of `net` only */
  function income(arch) { return arch.net + (arch.credit || 0); }
  function amounts(arch) {
    var fixed = fixedTotal(arch), money = income(arch);
    var rent = D.event('rent').effect, food = D.event('food').effect, repair = D.event('repair').effect;
    return {
      fixed: fixed,
      credit: arch.credit || 0,
      income: money,
      left: money - fixed,
      share: fixed / money,
      rent: pct(arch.costs.housing, rent.pct),
      food: pct(arch.costs.food, food.pct),
      week: Math.round(arch.net * D.event('jobloss').effect.fraction),
      repair: arch.car ? repair.car : repair.noCar,
      goalTotal: D.START_SAVINGS + arch.target
    };
  }

  /* opts: { insured, gave }. An unknown or empty id is no event. */
  function eventValue(arch, id, opts) {
    opts = opts || {};
    var out = { amount: 0, wantsOff: 0, freeWant: false, extraPct: 0 };
    var ev = id ? D.event(id) : null;
    if (!ev) return out;
    var f = ev.effect;
    if (f.kind === 'cost') {
      if (ev.id === 'repair') out.amount = -(arch.car ? f.car : f.noCar);
      else if (ev.id === 'medical') out.amount = -(opts.insured ? f.insured : f.amount);
      else out.amount = -f.amount;
    } else if (f.kind === 'income') out.amount = f.amount;
    else if (f.kind === 'pct') out.amount = -pct(arch.costs[f.of], f.pct);
    else if (f.kind === 'payCut') out.amount = -Math.round(arch.net * f.fraction);
    else if (f.kind === 'optional') out.amount = opts.gave ? -f.amount : 0;
    else if (f.kind === 'wants') out.wantsOff = f.off;
    else if (f.kind === 'freeWant') out.freeWant = true;
    else if (f.kind === 'interest') out.extraPct = f.extraPct;
    return out;
  }
  /* A two-month card (the rent rise) drawn last month costs again this month. */
  function carryValue(arch, prevId) {
    var ev = prevId ? D.event(prevId) : null;
    if (!ev || ev.effect.kind !== 'pct' || !(ev.effect.months > 1)) return 0;
    return -pct(arch.costs[ev.effect.of], ev.effect.pct);
  }

  /* ids: the want ids bought (repeats allowed). */
  function wantsCost(ids, eventId) {
    var prices = (ids || []).map(function (id) { var w = D.want(id); return w ? w.price : 0; });
    var total = prices.reduce(function (s, p) { return s + p; }, 0);
    var ev = eventId ? D.event(eventId) : null;
    if (ev && ev.effect.kind === 'wants') total = total - pct(total, ev.effect.off);
    if (ev && ev.effect.kind === 'freeWant' && prices.length) total -= Math.max.apply(null, prices);
    return total;
  }

  function num(v) { var n = Math.round(Number(v)); return isFinite(n) ? n : 0; }

  /* prev: { balance, savings } at the end of last month (month 1: 0 and START_SAVINGS).
     c: { event, prevEvent, insured, gave, wants, save } — wants is what was paid, after any discount. */
  function ledgerRow(arch, prev, c) {
    prev = prev || { balance: 0, savings: D.START_SAVINGS };
    c = c || {};
    var ev = eventValue(arch, c.event, c);
    var fixed = fixedTotal(arch) + (c.insured ? D.INSURANCE.cost : 0);
    var event = ev.amount + carryValue(arch, c.prevEvent);
    var wants = Math.max(0, num(c.wants));
    var save = num(c.save);
    var start = num(prev.balance), pay = income(arch);   // take-home pay and the Child Tax Credit
    var balance = start + pay - fixed + event - wants - save;
    var savingsStart = num(prev.savings);
    var moved = savingsStart + save;
    var interest = moved > 0 ? pct(moved, D.INTEREST_PCT + ev.extraPct) : 0;
    return {
      start: start, pay: pay, fixed: fixed, event: event, wants: wants, save: save, balance: balance,
      savingsStart: savingsStart, interest: interest, savings: moved + interest,
      short: balance < 0 || moved < 0
    };
  }

  /* choices: up to four { event, insured, gave, wants, save }; prevEvent is filled in here. */
  function run(arch, choices) {
    var prev = { balance: 0, savings: D.START_SAVINGS }, rows = [];
    (choices || []).forEach(function (c, i) {
      var row = ledgerRow(arch, prev, Object.assign({}, c, { prevEvent: i ? (choices[i - 1] || {}).event : '' }));
      rows.push(row);
      prev = { balance: row.balance, savings: row.savings };
    });
    return rows;
  }

  root.EcsEngine = {
    MAX_HOUSEHOLDS: MAX_HOUSEHOLDS,
    rng: rng, shuffled: shuffled, cleanSeed: cleanSeed, clampInt: clampInt,
    makeHouseholds: makeHouseholds, drawEvents: drawEvents, dealEvents: dealEvents, householdSeed: householdSeed,
    fixedTotal: fixedTotal, income: income, amounts: amounts, eventValue: eventValue, carryValue: carryValue,
    wantsCost: wantsCost, ledgerRow: ledgerRow, run: run
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
