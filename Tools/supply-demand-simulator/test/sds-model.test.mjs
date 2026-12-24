// sds-model.test.mjs — SupplyDemandModel (Tools/supply-demand-simulator/sds-model.js), 145 Supply & Demand
// Simulator (H15 part 1, AI-239). The spec's "Done when" for the model: the equilibrium formula against a table of
// cases; a shift of demand moves a, of supply c, in steps of 5, and each kind of shift moves price and quantity the
// way the textbook says (demand right: both up; demand left: both down; supply right: price down, quantity up;
// supply left: price up, quantity down); clamping never lets Q* or P* leave 5..95, over every reachable market and
// a long random walk; a binding ceiling gives a shortage of Qd - Qs and a binding floor a surplus of Qs - Qd, a
// control that does not bind gives neither; the words. PART 2 (AI-267), THE 20 SCENARIO CARDS
// (sds-scenarios.js): 16 one-line cards (4 of each shift), 2 "both", 2 controls, every field well formed and every
// `why` one sentence; a GENERATED test applies each of the 16 one-line cards through applyScenario, from the defaults
// and from every reachable market at three pairs of slopes and at 1 to 4 steps, and the price and quantity move
// exactly as the card says; for the 2 "both" cards only the change the model fixes is asserted, and the one the card
// calls "either" is shown to go both ways as the sizes of the two shifts change (so "either" is never a guess); the
// 2 controls give a shortage (ceiling) or a surplus (floor) of the right sign, and the price paid and the amount
// sold move as the card says; the choices and answers; the key's words. Then each rule is run against deliberately
// broken copies of the files, each of which must fail.
//   node Tools/supply-demand-simulator/test/sds-model.test.mjs   (npm run test:supply-demand)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/supply-demand-simulator/sds-model.js'), 'utf8');
const CARDS_SRC = fs.readFileSync(path.join(site, 'Tools/supply-demand-simulator/sds-scenarios.js'), 'utf8');

/* load(mutate) mutates the model; load(null, mutateCards) the cards. The model is returned with the cards on it
   as M.__cards, so check() sees both. */
function load(mutate, mutateCards) {
  let src = SRC, csrc = CARDS_SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  if (mutateCards) { const o = mutateCards(csrc); if (o === csrc) throw new Error('mutant changed nothing'); csrc = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  vm.runInContext(csrc, ctx);
  const M = ctx.SupplyDemandModel;
  M.__cards = JSON.parse(JSON.stringify(ctx.SupplyDemandScenarios.CARDS));
  return M;
}
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

/* a small seeded rng, for the random walk only (a pure suite may seed) */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // the constants, as the spec gives them
  eq([M.DEFAULTS.a, M.DEFAULTS.b, M.DEFAULTS.c, M.DEFAULTS.d], [90, 1, 10, 1], 'defaults a 90, b 1, c 10, d 1');
  eq([M.SHIFT, M.EQ_MIN, M.EQ_MAX, M.CHART], [5, 5, 95, 100], 'shift 5; equilibrium kept in 5..95; chart 0..100');

  // 1. the equilibrium formula against a table: Q* = (a - c)/(b + d), P* = a - b Q*
  const TABLE = [
    // a, b, c, d, Q*, P*
    [90, 1, 10, 1, 40, 50],
    [95, 1, 10, 1, 42.5, 52.5],
    [85, 1, 10, 1, 37.5, 47.5],
    [90, 1, 5, 1, 42.5, 47.5],
    [90, 1, 15, 1, 37.5, 52.5],
    [100, 2, 10, 1, 30, 40],
    [90, 0.5, 10, 1.5, 40, 70],
    [60, 1, 0, 0.5, 40, 20],
    [80, 1.5, 20, 0.5, 30, 35],
    [90, 1, -20, 1, 55, 35]
  ];
  for (const [a, b, c, d, q, p] of TABLE) {
    const e = M.equilibrium({ a, b, c, d });
    ok(near(e.q, q) && near(e.p, p), `equilibrium of a ${a}, b ${b}, c ${c}, d ${d} is Q ${q}, P ${p} (got ${e.q}, ${e.p})`);
    ok(near(M.pd({ a, b, c, d }, e.q), M.ps({ a, b, c, d }, e.q)), `and there both lines give the same price (a ${a})`);
    ok(near(M.qd({ a, b, c, d }, e.p), e.q) && near(M.qs({ a, b, c, d }, e.p), e.q), `and at P* quantity demanded = quantity supplied = Q* (a ${a})`);
  }
  eq(M.equilibrium(M.market()), { q: 40, p: 50 }, 'the defaults give Q* 40, P* 50');

  // 2. a shift changes a (demand) or c (supply) by 5, and moves price and quantity the textbook way
  const m0 = M.market();
  const DIRS = [
    ['demand', 1, { a: 95, c: 10 }, 'up', 'up'],
    ['demand', -1, { a: 85, c: 10 }, 'down', 'down'],
    ['supply', 1, { a: 90, c: 5 }, 'down', 'up'],
    ['supply', -1, { a: 90, c: 15 }, 'up', 'down']
  ];
  const sgn = (v) => v > 1e-9 ? 'up' : v < -1e-9 ? 'down' : 'same';
  for (const [curve, dir, want, pDir, qDir] of DIRS) {
    const r = M.shift(m0, curve, dir);
    ok(r.ok, `${curve} ${dir > 0 ? 'right' : 'left'} from the defaults is allowed`);
    eq([r.market.a, r.market.b, r.market.c, r.market.d], [want.a, 1, want.c, 1], `${curve} ${dir > 0 ? 'right' : 'left'} sets a ${want.a}, c ${want.c}`);
    eq([sgn(r.to.p - r.from.p), sgn(r.to.q - r.from.q)], [pDir, qDir], `${curve} ${dir > 0 ? 'right' : 'left'}: price ${pDir}, quantity ${qDir}`);
    eq([r.from.p, r.from.q], [50, 40], `${curve}: from is the old equilibrium`);
    eq(m0, { a: 90, b: 1, c: 10, d: 1 }, 'a shift never changes the market it was given');
  }
  // and from many other markets too (every direction rule, not just at the defaults)
  for (let a = 20; a <= 180; a += 5) for (let c = -80; c <= 90; c += 5) for (const [b, d] of [[1, 1], [0.5, 2], [2, 0.75]]) {
    const m = { a, b, c, d };
    if (!M.inRange(m)) continue;
    for (const [curve, dir, , pDir, qDir] of DIRS) {
      const r = M.shift(m, curve, dir);
      if (!r.ok) continue;
      if (sgn(r.to.p - r.from.p) !== pDir || sgn(r.to.q - r.from.q) !== qDir) { bad.push(`${curve} ${dir} at a ${a} c ${c} b ${b} d ${d}: price ${sgn(r.to.p - r.from.p)}, quantity ${sgn(r.to.q - r.from.q)}`); break; }
      // a horizontal shift: at every price, quantity demanded (or supplied) moves the same way as the shift
      const f = curve === 'demand' ? M.qd : M.qs, P = (r.from.p + r.to.p) / 2;
      if (f(r.market, P) !== 0 && sgn(f(r.market, P) - f(m, P)) !== (dir > 0 ? 'up' : 'down')) { bad.push(`${curve} ${dir}: quantity at ${P} did not move ${dir > 0 ? 'right' : 'left'}`); break; }
    }
  }

  // 3. clamping: Q* and P* never leave 5..95
  {
    // walking one way runs into the wall and stops there
    for (const [curve, dir] of [['demand', 1], ['demand', -1], ['supply', 1], ['supply', -1]]) {
      let m = M.market(), steps = 0, last;
      for (let i = 0; i < 100; i++) { last = M.shift(m, curve, dir); if (!last.ok) break; m = last.market; steps++; }
      const e = M.equilibrium(m);
      ok(steps > 0 && steps < 100, `${curve} ${dir > 0 ? 'right' : 'left'} stops after ${steps} shifts`);
      ok(e.q >= 5 && e.q <= 95 && e.p >= 5 && e.p <= 95, `${curve} ${dir > 0 ? 'right' : 'left'} stopped inside 5..95 (Q ${e.q}, P ${e.p})`);
      ok(!last.ok && last.market.a === m.a && last.market.c === m.c, `the refused shift leaves the market as it was (${curve} ${dir})`);
      ok(/cannot shift further (right|left): the equilibrium would leave the chart\.$/.test(last.why), `and says why: ${last.why}`);
      const n = M.equilibrium({ ...m, a: curve === 'demand' ? m.a + 5 * dir : m.a, c: curve === 'supply' ? m.c - 5 * dir : m.c });
      ok(n.q < 5 || n.q > 95 || n.p < 5 || n.p > 95, `the refused step really would have left 5..95 (${curve} ${dir}: Q ${n.q}, P ${n.p})`);
    }
    eq([0, 1, 2, 3, 4, 5, 6, 7].map(i => { let m = M.market(); for (let k = 0; k < i; k++) m = M.shift(m, 'demand', 1).market; return M.equilibrium(m).p; }), [50, 52.5, 55, 57.5, 60, 62.5, 65, 67.5], 'demand right, one step at a time: price 50, 52.5, 55 ...');
    // a long random walk of shifts and slope changes
    const r = rng(145);
    let m = M.market(), worst = null, refused = 0;
    for (let i = 0; i < 20000; i++) {
      const pick = r();
      let res;
      if (pick < 0.8) res = M.shift(m, r() < 0.5 ? 'demand' : 'supply', r() < 0.5 ? 1 : -1);
      else res = M.slope(m, r() < 0.5 ? 'demand' : 'supply', 0.5 + Math.floor(r() * 7) * 0.25);
      if (!res.ok) refused++;
      m = res.market;
      const e = M.equilibrium(m);
      if (e.q < 5 - 1e-9 || e.q > 95 + 1e-9 || e.p < 5 - 1e-9 || e.p > 95 + 1e-9) { worst = [i, m, e]; break; }
      if (Math.abs(m.a / 5 - Math.round(m.a / 5)) > 1e-9 || Math.abs(m.c / 5 - Math.round(m.c / 5)) > 1e-9) { worst = [i, 'off the 5 grid', m]; break; }
    }
    eq(worst, null, '20000 random shifts and slope changes never leave 5..95 and keep a and c on steps of 5');
    ok(refused > 100, 'and the walk did run into the walls (' + refused + ' refusals)');
  }
  // a line never leaves the chart on the side the equilibrium is on: each has a visible segment through E
  for (let a = 20; a <= 180; a += 5) for (let c = -80; c <= 90; c += 5) {
    const m = { a, b: 1, c, d: 1 };
    if (!M.inRange(m)) continue;
    const e = M.equilibrium(m);
    for (const curve of ['demand', 'supply']) {
      const s = M.segment(m, curve);
      if (!s || !(s[0].q <= e.q + 1e-9 && s[1].q >= e.q - 1e-9) || s.some(pt => pt.q < 0 || pt.q > 100 || pt.p < 0 || pt.p > 100)) { bad.push(`${curve} segment at a ${a} c ${c}: ${JSON.stringify(s)}`); break; }
    }
  }
  eq(M.segment(M.market(), 'demand'), [{ q: 0, p: 90 }, { q: 90, p: 0 }], 'the default demand line runs from (0, 90) to (90, 0)');
  eq(M.segment(M.market(), 'supply'), [{ q: 0, p: 10 }, { q: 90, p: 100 }], 'the default supply line runs from (0, 10) to (90, 100)');

  // 4. slopes
  {
    const s = M.slope(m0, 'demand', 2);
    ok(s.ok && s.market.b === 2 && s.market.a === 90, 'demand slope 2 keeps a, sets b');
    eq([s.to.q, s.to.p], [80 / 3, 90 - 160 / 3], 'and the equilibrium follows the formula');
    eq(M.announce(s), 'Demand is steeper. Price $36.67, quantity 26.7.', 'steeper is announced');
    eq(M.announce(M.slope(m0, 'supply', 0.5)), 'Supply is flatter. Price $36.67, quantity 53.3.', 'flatter is announced');
    eq(M.slope(m0, 'supply', 9).market.d, 2, 'a slope is held to 0.5..2');
    eq(M.slope(m0, 'supply', 0.1).market.d, 0.5, 'a slope is held to 0.5..2 (low side)');
  }

  // 5. price controls
  {
    const base = M.market();          // P* 50, Q* 40
    const c30 = M.control(base, { kind: 'ceiling', price: 30 });
    eq([c30.binds, c30.gapKind, c30.qd, c30.qs, c30.gap, c30.traded], [true, 'shortage', 60, 20, 40, 20], 'a ceiling at $30: binds; Qd 60, Qs 20, shortage 40, 20 traded');
    eq(M.gapWords(c30), 'Shortage of 40', '"Shortage of 40"');
    eq(M.controlWords(c30), 'Price ceiling $30.00. It is below the market price of $50.00, so it binds. Quantity demanded 60, quantity supplied 20: shortage of 40.', 'the ceiling\'s sentence');
    const f70 = M.control(base, { kind: 'floor', price: 70 });
    eq([f70.binds, f70.gapKind, f70.qd, f70.qs, f70.gap, f70.traded], [true, 'surplus', 20, 60, 40, 20], 'a floor at $70: binds; Qd 20, Qs 60, surplus 40, 20 traded');
    eq(M.gapWords(f70), 'Surplus of 40', '"Surplus of 40"');
    const c60 = M.control(base, { kind: 'ceiling', price: 60 });
    eq([c60.binds, c60.gap, c60.gapKind, c60.traded], [false, 0, null, 40], 'a ceiling above P* does not bind');
    eq(M.controlWords(c60), 'Price ceiling $60.00. It is at or above the market price of $50.00, so it does not bind.', 'and says so');
    const f40 = M.control(base, { kind: 'floor', price: 40 });
    eq([f40.binds, f40.gap], [false, 0], 'a floor below P* does not bind');
    eq(M.controlWords(f40), 'Price floor $40.00. It is at or below the market price of $50.00, so it does not bind.', 'and says so');
    eq([M.control(base, { kind: 'ceiling', price: 50 }).binds, M.control(base, { kind: 'floor', price: 50 }).binds], [false, false], 'a control exactly at P* does not bind');
    eq(M.control(base, { kind: 'ceiling', price: 5 }).qs, 0, 'quantity supplied is never below 0 (ceiling under where supply meets the axis)');
    eq(M.control(base, { kind: 'ceiling', price: 5 }).gap, 85, 'shortage at $5 = 85 - 0');
    eq(M.control(base, { kind: 'floor', price: 95 }).qd, 0, 'quantity demanded is never below 0 (floor above where demand meets the axis)');
    eq(M.control(base, { kind: 'floor', price: 95 }).gap, 85, 'surplus at $95 = 85 - 0');
    eq(M.control(base, { kind: 'ceiling', price: 140 }).price, 100, 'a control price is held to 0..100');
    eq(M.control(base, { kind: 'none', price: 30 }).binds, false, 'no control binds nothing');
    eq(M.controlWords(M.control(base, null)), 'No price control.', 'no control says so');
    // signs over every reachable market and every price
    let worst = null;
    for (let a = 20; a <= 180 && !worst; a += 5) for (let c = -80; c <= 90 && !worst; c += 5) {
      const m = { a, b: 1, c, d: 1 };
      if (!M.inRange(m)) continue;
      const e = M.equilibrium(m);
      for (let p = 0; p <= 100; p++) {
        const ce = M.control(m, { kind: 'ceiling', price: p }), fl = M.control(m, { kind: 'floor', price: p });
        if (ce.binds !== (p < e.p) || fl.binds !== (p > e.p)) { worst = `binds wrong at a ${a} c ${c} p ${p}`; break; }
        if (ce.binds && !(ce.gap > 0 && near(ce.gap, M.qd(m, p) - M.qs(m, p)))) { worst = `shortage wrong at a ${a} c ${c} p ${p}: ${ce.gap}`; break; }
        if (fl.binds && !(fl.gap > 0 && near(fl.gap, M.qs(m, p) - M.qd(m, p)))) { worst = `surplus wrong at a ${a} c ${c} p ${p}: ${fl.gap}`; break; }
        if (!ce.binds && ce.gap !== 0) { worst = `a ceiling that does not bind has a gap at a ${a} c ${c} p ${p}`; break; }
      }
    }
    eq(worst, null, 'every binding ceiling has a shortage Qd - Qs > 0 and every binding floor a surplus Qs - Qd > 0, over every reachable market and price');
  }

  // 6. the words
  eq(M.announce(M.shift(m0, 'demand', 1)), 'Demand shifted right. Price $52.50, quantity 42.5.', 'demand right is announced');
  eq(M.announce(M.shift(m0, 'demand', -1)), 'Demand shifted left. Price $47.50, quantity 37.5.', 'demand left is announced');
  eq(M.announce(M.shift(m0, 'supply', 1)), 'Supply shifted right. Price $47.50, quantity 42.5.', 'supply right is announced');
  eq(M.announce(M.shift(m0, 'supply', -1)), 'Supply shifted left. Price $52.50, quantity 37.5.', 'supply left is announced');
  eq([M.fmtQ(40), M.fmtQ(42.5), M.fmtQ(26.666), M.fmtQ(-0.01), M.fmtP(50), M.fmtP(36.666), M.fmtP(0)], ['40', '42.5', '26.7', '0', '$50.00', '$36.67', '$0.00'], 'number formats');
  eq([M.controlName('ceiling'), M.controlName('floor'), M.controlName('none')], ['Price ceiling', 'Price floor', 'No price control'], 'control names');

  // ── part 2: the 20 scenario cards ──
  const CARDS = M.__cards;
  eq(CARDS.length, 20, 'twenty cards');
  eq(new Set(CARDS.map(c => c.id)).size, CARDS.length, 'every card id is different');
  const kinds = {};
  CARDS.forEach(c => { const k = c.curve === 'demand' || c.curve === 'supply' ? c.curve + '-' + c.direction : c.curve; kinds[k] = (kinds[k] || 0) + 1; });
  eq(kinds, { 'demand-right': 4, 'demand-left': 4, 'supply-left': 4, 'supply-right': 4, both: 2, control: 2 }, '4 cards of each shift, 2 "both", 2 controls');
  const TREND = { 'demand-right': ['up', 'up'], 'demand-left': ['down', 'down'], 'supply-right': ['down', 'up'], 'supply-left': ['up', 'down'] };
  CARDS.forEach((c, i) => {
    const tag = `card ${i + 1} (${c.id})`;
    ok(typeof c.text === 'string' && c.text.length > 10 && /[.]$/.test(c.text), tag + ': the card has words ending in a full stop');
    ok(typeof c.market === 'string' && c.market.length > 2 && c.market.length <= 24, tag + ': the market is named in a few words');
    ok(typeof c.why === 'string' && /^[A-Z]/.test(c.why) && /\.$/.test(c.why) && (c.why.match(/[.!?](\s|$)/g) || []).length === 1, tag + ': the why is one sentence: ' + c.why);
    ok(!/[<>&]/.test(c.text + c.why + c.market), tag + ': no markup characters in the words');
    if (c.curve === 'demand' || c.curve === 'supply') {
      ok(c.direction === 'right' || c.direction === 'left', tag + ': a one-line card shifts right or left');
      eq([c.price, c.quantity], TREND[c.curve + '-' + c.direction], tag + ': the textbook price and quantity change for that shift');
    } else if (c.curve === 'both') {
      ok(['right', 'left'].includes(c.direction.demand) && ['right', 'left'].includes(c.direction.supply), tag + ': both lines have a direction');
      ok((c.price === 'either') !== (c.quantity === 'either'), tag + ': exactly one of price and quantity is "either"');
      ok(c.steps.demand !== c.steps.supply && c.steps.demand >= 1 && c.steps.supply >= 1, tag + ': the picture shifts the two lines by different amounts');
    } else if (c.curve === 'control') {
      ok((c.direction === 'ceiling' && c.offset < 0 && c.gap === 'shortage') || (c.direction === 'floor' && c.offset > 0 && c.gap === 'surplus'), tag + ': a ceiling below the price makes a shortage, a floor above it a surplus');
    } else ok(false, tag + ': an unknown kind ' + c.curve);
  });
  // (m0, the default market, is the one above)
  // the spec's generated test: every one-line card, from the defaults and from every reachable market, at 1 to 4 steps
  const MARKETS = [];
  for (const [b, d] of [[1, 1], [2, 0.5], [0.5, 1.75]]) for (let a = 20; a <= 180; a += 5) for (let c = -80; c <= 90; c += 5) { const m = { a, b, c, d }; if (M.inRange(m)) MARKETS.push(m); }
  ok(MARKETS.length > 500, 'many reachable markets to try: ' + MARKETS.length);
  let tried = 0;
  CARDS.filter(c => c.curve === 'demand' || c.curve === 'supply').forEach(c => {
    const r = M.applyScenario(m0, c);
    ok(r.ok, c.id + ': applies from the defaults');
    eq([r.price, r.quantity], [c.price, c.quantity], c.id + ': from the defaults the price and quantity move as the card says');
    eq(r.market[c.curve === 'demand' ? 'a' : 'c'] - m0[c.curve === 'demand' ? 'a' : 'c'], (c.curve === 'demand' ? 1 : -1) * (c.direction === 'right' ? 1 : -1) * M.SCENARIO_STEPS * M.SHIFT, c.id + ': the card shifts its line SCENARIO_STEPS steps');
    eq(r.market[c.curve === 'demand' ? 'c' : 'a'], m0[c.curve === 'demand' ? 'c' : 'a'], c.id + ': and leaves the other line alone');
    eq(r.ctl.kind, 'none', c.id + ': a one-line card sets no price control');
    let wrong = 0;
    for (const m of MARKETS) for (let k = 1; k <= 4; k++) {
      const x = M.applyScenario(m, c, k);
      if (!x.ok) { if (!same(x.market, m)) wrong++; continue; }
      tried++;
      if (x.price !== c.price || x.quantity !== c.quantity) wrong++;
    }
    eq(wrong, 0, c.id + ': from every reachable market at 1 to 4 steps the change is the card\'s (or the card is refused and nothing moves)');
  });
  ok(tried > 20000, 'the one-line cards were applied ' + tried + ' times');
  CARDS.filter(c => c.curve === 'both').forEach(c => {
    const fixed = c.price === 'either' ? 'quantity' : 'price', open = fixed === 'price' ? 'quantity' : 'price';
    const r = M.applyScenario(m0, c);
    ok(r.ok, c.id + ': applies from the defaults');
    eq(r[fixed], c[fixed], c.id + ': the ' + fixed + ' moves as the card says');
    eq(r.ctl.kind, 'none', c.id + ': sets no price control');
    const seen = new Set();
    let wrong = 0;
    for (const m of MARKETS) for (let dk = 1; dk <= 3; dk++) for (let sk = 1; sk <= 3; sk++) {
      const x = M.applyScenario(m, c, { demand: dk, supply: sk });
      if (!x.ok) continue;
      if (x[fixed] !== c[fixed]) wrong++;
      seen.add(x[open]);
    }
    eq(wrong, 0, c.id + ': the ' + fixed + ' moves as the card says for every size of the two shifts');
    ok(seen.has('up') && seen.has('down'), c.id + ': the ' + open + ' goes up for some sizes and down for others, so "either" is right: ' + [...seen]);
    const swapped = M.applyScenario(m0, c, { demand: c.steps.supply, supply: c.steps.demand });
    ok(swapped[open] !== r[open] && swapped[open] !== 'same' && r[open] !== 'same', c.id + ': with the sizes swapped the ' + open + ' goes the other way');
    const words = M.scenarioResultWords(c, r);
    ok(words.includes('would have ' + (swapped[open] === 'up' ? 'risen' : 'fallen')), c.id + ': the reveal says what the swap would do: ' + words);
  });
  CARDS.filter(c => c.curve === 'control').forEach(c => {
    let wrong = 0;
    for (const m of MARKETS) {
      const x = M.applyScenario(m, c), e = M.equilibrium(m);
      const want = Math.min(100, Math.max(0, Math.round(e.p + c.offset)));
      if (x.ctl.kind !== c.direction || x.ctl.price !== want) { wrong++; continue; }
      if (!same(x.market, m)) wrong++;
      if (!x.control.binds) { if (want > 0 && want < 100) wrong++; continue; }
      if (x.gap !== c.gap || !(x.control.gap > 0)) wrong++;
      if (c.gap === 'shortage' && !(x.control.qd > x.control.qs)) wrong++;
      if (c.gap === 'surplus' && !(x.control.qs > x.control.qd)) wrong++;
      if (x.price !== c.price || x.quantity !== c.quantity) wrong++;
    }
    eq(wrong, 0, c.id + ': over every reachable market the law binds with a ' + c.gap + ' of the right sign, and the price paid and amount sold move as the card says');
    const r = M.applyScenario(m0, c);
    eq([r.ctl.kind, r.ctl.price, M.fmtQ(r.control.gap), r.gap], [c.direction, 50 + c.offset, '30', c.gap], c.id + ': at the defaults the law is $15 from $50 and the gap is 30');
  });
  // the choices and the answer
  CARDS.forEach(c => {
    const ch = M.scenarioChoices(c), ans = M.scenarioAnswer(c);
    ok(ch.some(x => x.id === ans), c.id + ': the answer is one of its choices: ' + ans);
    ok(new Set(ch.map(x => x.label)).size === ch.length && ch.length >= 3, c.id + ': three or more different choices');
    const r = M.applyScenario(m0, c), label = (ch.find(x => x.id === ans) || { label: '' }).label;
    if (c.curve === 'demand' || c.curve === 'supply') {
      eq(label, (c.curve === 'demand' ? 'Demand' : 'Supply') + ' shifts ' + c.direction, c.id + ': the right choice names the shift');
      ok(M.scenarioResultWords(c, r).includes('price ' + (r.price === 'up' ? 'rises' : 'falls')) && M.scenarioResultWords(c, r).includes('quantity ' + (r.quantity === 'up' ? 'rises' : 'falls')), c.id + ': the reveal says which way price and quantity went');
    }
    if (c.curve === 'control') ok(label === (c.gap === 'shortage' ? 'A shortage' : 'A surplus'), c.id + ': the right choice is the gap');
  });
  eq(M.scenarioChoices(CARDS.find(c => c.curve === 'both')).map(x => x.id), ['up-up', 'either-up', 'up-either', 'down-down'], 'the "both" choices');
  eq(M.scenarioAnswer(CARDS.find(c => c.id === 'school-notebooks')), 'either-up', 'notebooks: quantity rises, price either way');
  eq(M.scenarioAnswer(CARDS.find(c => c.id === 'lemonade-heat-frost')), 'up-either', 'lemonade: price rises, quantity either way');
  // the reveal's words, from the defaults
  eq(M.scenarioResultWords(CARDS[0], M.applyScenario(m0, CARDS[0])), 'In the picture the price rises from $50.00 to $55.00 and the quantity rises from 40 to 45.', 'a one-line card\'s result words');
  eq(M.scenarioResultWords(CARDS[8], M.applyScenario(m0, CARDS[8])), 'In the picture the price rises from $50.00 to $55.00 and the quantity falls from 40 to 35.', 'supply left\'s result words');
  eq(M.scenarioResultWords(CARDS[18], M.applyScenario(m0, CARDS[18])), 'In the picture the ceiling is $35.00: quantity demanded 55, quantity supplied 25, a shortage of 30, and only 25 are bought and sold.', 'the ceiling\'s result words');
  eq(M.scenarioResultWords(CARDS[16], M.applyScenario(m0, CARDS[16])), 'In the picture the price rises from $50.00 to $52.50 and the quantity rises from 40 to 47.5. Here demand shifted further than supply; had supply shifted further, the price would have fallen.', 'the notebooks\' result words');
  // a card the market has no room for is refused whole
  { const edge = { a: 185, b: 1, c: 0, d: 1 }; const x = M.applyScenario(edge, CARDS[0]); ok(M.inRange(edge) && !x.ok && same(x.market, edge), 'a card with no room is refused and nothing moves'); }
  // the key's words
  eq(CARDS.map(c => M.scenarioWhatWords(c)).filter((w, i, a) => a.indexOf(w) === i), ['Demand shifts right', 'Demand shifts left', 'Supply shifts left', 'Supply shifts right', 'Demand shifts right and supply shifts right', 'Demand shifts right and supply shifts left', 'A price ceiling below the market price: a shortage', 'A price floor above the market price: a surplus'], 'the key\'s "what happens" words');
  eq(['up', 'down', 'either', 'same'].map(M.trendWord), ['Rises', 'Falls', 'Could rise or fall', 'Stays the same'], 'the key\'s price and quantity words');
  return bad;
}
function same(m, n) { return m.a === n.a && m.b === n.b && m.c === n.c && m.d === n.d; }

let passed = 0, failed = 0;
const main = check(load());
if (main.length) { failed++; console.log('FAIL the model:\n  ' + main.join('\n  ')); }
else { passed++; console.log('  the model holds'); }

const MUTANTS = {
  'equilibrium divides by b - d': s => s.replace('(m.a - m.c) / (m.b + m.d)', '(m.a - m.c) / (m.b - m.d + 2)'),
  'P* read off supply wrongly': s => s.replace('p: m.a - m.b * q', 'p: m.a - m.d * q * 1.5'),
  'demand right lowers a': s => s.replace("n.a = m.a + sign * SHIFT", "n.a = m.a - sign * SHIFT"),
  'supply right raises c': s => s.replace("n.c = m.c - sign * SHIFT", "n.c = m.c + sign * SHIFT"),
  'shift of 10': s => s.replace('var SHIFT = 5;', 'var SHIFT = 10;'),
  'no clamping': s => s.replace('var ok = inRange(n) && taxRoom(n, t);', 'var ok = true;'),
  'clamp only Q': s => s.replace('&& e.p >= EQ_MIN - EPS && e.p <= EQ_MAX + EPS', ''),
  'clamp 0..100': s => s.replace('var EQ_MIN = 5, EQ_MAX = 95;', 'var EQ_MIN = 0, EQ_MAX = 100;'),
  'refused shift keeps the new market': s => s.replace('info.market = ok ? n : market(m);', 'info.market = n;'),
  'shortage is Qs - Qd': s => s.replace("out.gap = ctl.kind === 'ceiling' ? out.qd - out.qs : out.qs - out.qd;", "out.gap = Math.abs(out.qs - out.qd) * (ctl.kind === 'ceiling' ? -1 : 1);"),
  'ceiling binds above P*': s => s.replace("out.binds = ctl.kind === 'ceiling' ? p < e.p - EPS : p > e.p + EPS;", "out.binds = ctl.kind === 'ceiling' ? p > e.p + EPS : p > e.p + EPS;"),
  'floor binds below P*': s => s.replace("out.binds = ctl.kind === 'ceiling' ? p < e.p - EPS : p > e.p + EPS;", "out.binds = ctl.kind === 'ceiling' ? p < e.p - EPS : p < e.p - EPS;"),
  'binds at P*': s => s.replace("out.binds = ctl.kind === 'ceiling' ? p < e.p - EPS : p > e.p + EPS;", "out.binds = ctl.kind === 'ceiling' ? p <= e.p + EPS : p >= e.p - EPS;"),
  'quantity may go negative': s => s.replace('function qs(m, p) { return Math.max(0, (p - m.c) / m.d); }', 'function qs(m, p) { return (p - m.c) / m.d; }'),
  'traded is the larger': s => s.replace('out.traded = Math.min(out.qd, out.qs);', 'out.traded = Math.max(out.qd, out.qs);'),
  'supply right announced as left': s => s.replace("(info.dir > 0 ? 'right' : 'left') + '.'", "(info.dir > 0 ? 'left' : 'right') + '.'"),
  'surplus called shortage': s => s.replace("(c.gapKind === 'shortage' ? 'Shortage of ' : 'Surplus of ')", "'Shortage of '"),
  'price shown to one place': s => s.replace("return '$' + r.toFixed(2);", () => "return '$' + r.toFixed(1);"),
  'slope not held': s => s.replace('v = round(Math.min(SLOPE.max, Math.max(SLOPE.min, value)), 2)', 'v = round(value, 2)'),
  'segment clipped to 0..90': s => s.replace('var CHART = 100;', 'var CHART = 90;'),
  // part 2: the scenarios in the model
  'a card shifts one step': s => s.replace('var SCENARIO_STEPS = 2;', 'var SCENARIO_STEPS = 1;'),
  'a card shifts the wrong way': s => s.replace("dir: card.direction === 'right' ? 1 : -1, steps:", "dir: card.direction === 'right' ? -1 : 1, steps:"),
  'a both card ignores supply': s => s.replace("return ['demand', 'supply'].map(", "return ['demand'].map("),
  'a refused card half done': s => s.replace('if (!ok) cur = market(m);', ''),
  'control offset ignored': s => s.replace('round(e1.p + card.offset, 0)', 'round(e1.p - card.offset, 0)'),
  'price after ignores the control': s => s.replace('var to = { p: c.binds ? c.price : e1.p, q: c.traded };', 'var to = { p: e1.p, q: c.traded };'),
  'quantity after is the equilibrium': s => s.replace('var to = { p: c.binds ? c.price : e1.p, q: c.traded };', 'var to = { p: c.binds ? c.price : e1.p, q: e1.q };'),
  'both answer swapped': s => s.replace("if (card.curve === 'both') return card.price + '-' + card.quantity;", "if (card.curve === 'both') return card.quantity + '-' + card.price;"),
  'swap words inverted': s => s.replace("(swapped[which] === 'up' ? 'risen' : swapped[which] === 'down' ? 'fallen'", "(swapped[which] === 'down' ? 'risen' : swapped[which] === 'up' ? 'fallen'")
};
const CARD_MUTANTS = {
  'a demand-right card says price falls': s => s.replace("curve: 'demand', direction: 'right', price: 'up', quantity: 'up',\n      text: 'A heat wave", "curve: 'demand', direction: 'right', price: 'down', quantity: 'up',\n      text: 'A heat wave"),
  'the frost shifts supply right': s => s.replace("{ id: 'frost-oranges', market: 'Oranges', curve: 'supply', direction: 'left'", "{ id: 'frost-oranges', market: 'Oranges', curve: 'supply', direction: 'right'"),
  'notebooks price made certain': s => s.replace("steps: { demand: 2, supply: 1 }, price: 'either', quantity: 'up'", "steps: { demand: 2, supply: 1 }, price: 'up', quantity: 'up'"),
  'lemonade quantity made certain': s => s.replace("steps: { demand: 1, supply: 2 }, price: 'up', quantity: 'either'", "steps: { demand: 1, supply: 2 }, price: 'up', quantity: 'down'"),
  'rent ceiling above the price': s => s.replace("direction: 'ceiling', offset: -15", "direction: 'ceiling', offset: 15"),
  'milk floor gives a shortage': s => s.replace("offset: 15, gap: 'surplus'", "offset: 15, gap: 'shortage'"),
  'a card dropped': s => s.replace(/\n {4}\{ id: 'good-weather-corn'[\s\S]*?\},\n/, '\n'),
  'a why of two sentences': s => s.replace("so demand shifts right.' },\n    { id: 'show-game-console'", "so demand shifts right. Bikes cost money.' },\n    { id: 'show-game-console'"),
  'equal sizes in a both picture': s => s.replace('steps: { demand: 2, supply: 1 }', 'steps: { demand: 1, supply: 1 }')
};
for (const [name, mut] of Object.entries(CARD_MUTANTS)) {
  const res = check(load(null, mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(failed ? `sds-model: ${passed} passed, ${failed} FAILED` : `sds-model: ${passed} passed (${Object.keys(MUTANTS).length + Object.keys(CARD_MUTANTS).length} mutants killed)`);
process.exit(failed ? 1 : 0);
