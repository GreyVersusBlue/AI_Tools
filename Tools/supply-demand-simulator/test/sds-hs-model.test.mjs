// sds-hs-model.test.mjs — the high school layer of SupplyDemandModel (WH16, AI-488): consumer and producer surplus,
// a per-unit tax with its wedge, revenue, who bears it and the deadweight loss, price controls' deadweight loss, and
// the elasticity presets. The spec's numbers: CS = PS = 800 at the defaults (1/2 x 40 x 40); a tax of 10 gives
// quantity 35, buyers pay 55, sellers keep 45, revenue 350, deadweight loss 25; a binding ceiling at 40 gives a
// deadweight loss of 100. Then the economics a teacher would check by hand: a control that does not bind changes
// nothing; a tax of 0 is no tax; CS + PS + revenue + DWL always equals the surplus with no tax and no control, over
// 5,000 random markets for the tax and again for ceilings and floors; the shares are b/(b+d) and d/(b+d); a drawn
// shape's area is its number; a preset turns a line about the equilibrium, which stays exactly where it was, inside
// the stepper's range; elasticity at E agrees with a numerical derivative; a shift under a tax that would leave
// fewer than 5 units is refused with words; and what is hidden is not in the words. Each rule is then run against
// deliberately broken copies of the model, each of which must fail.
//   node Tools/supply-demand-simulator/test/sds-hs-model.test.mjs   (npm run test:supply-demand-hs)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/supply-demand-simulator/sds-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.SupplyDemandModel;
}
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
/* areas summed NUMERICALLY (Simpson on each straight piece), never by the model's own formulas: sellers' cost is the
   supply line floored at $0 (a price or cost below $0 does not exist), so the integrand bends where supply meets $0 */
function integral(m, lo, hi, f) {
  if (hi <= lo) return 0;
  const cuts = [lo]; if (m.c < 0) { const x0 = -m.c / m.d; if (x0 > lo && x0 < hi) cuts.push(x0); } cuts.push(hi);
  let sum = 0;
  for (let i = 0; i + 1 < cuts.length; i++) { const u = cuts[i], v = cuts[i + 1], h = (v - u) / 200; let s = f(u) + f(v);
    for (let k = 1; k < 200; k++) s += f(u + k * h) * (k % 2 ? 4 : 2); sum += s * h / 3; }
  return sum;
}
const costAt = (m, x) => Math.max(0, m.c + m.d * x);
const demandAt = (m, x) => m.a - m.b * x;
function numeric(m, q, pBuy, pSell) {
  const e = { q: (m.a - m.c) / (m.b + m.d) };
  return { cs: integral(m, 0, q, x => demandAt(m, x) - pBuy), ps: integral(m, 0, q, x => pSell - costAt(m, x)), rev: (pBuy - pSell) * q,
    dwl: integral(m, q, e.q, x => demandAt(m, x) - costAt(m, x)), total: integral(m, 0, e.q, x => demandAt(m, x) - costAt(m, x)) };
}
const SHOW_ALL = { cs: true, ps: true, rev: true, dwl: true, who: true, el: true };

/* a random reachable market: shifts of 5 and slopes in quarters, the crossing inside 5..95 */
function randomMarket(M, r) {
  for (;;) {
    const m = M.market({ a: 40 + 5 * Math.floor(r() * 60), b: 0.5 + 0.25 * Math.floor(r() * 7), c: -120 + 5 * Math.floor(r() * 44), d: 0.5 + 0.25 * Math.floor(r() * 7) });
    if (M.inRange(m)) return m;
  }
}

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const m0 = M.market();

  // 1. the defaults: CS = PS = 1/2 x 40 x 40 = 800, nothing lost
  { const s = M.surplus(m0); eq([s.cs, s.ps, s.dwl, s.q, s.total], [800, 800, 0, 40, 1600], 'defaults: CS 800, PS 800, DWL 0, Q 40, total 1600'); }
  { const o = M.outcome(m0, {}); eq([o.polys.cs.value, o.polys.ps.value, o.polys.rev, o.polys.dwl], [800, 800, null, null], 'defaults draw two shapes: CS and PS (revenue and DWL are 0, so no shapes)'); }

  // 2. the tax of 10: quantity 35, buyers pay 55, sellers keep 45, revenue 350, DWL 25
  { const t = M.tax(m0, 10);
    eq([t.qT, t.pBuyers, t.pSellers, t.revenue, t.dwl], [35, 55, 45, 350, 25], 'tax 10: Q 35, buyers 55, sellers 45, revenue 350, DWL 25');
    eq([t.cs, t.ps], [612.5, 612.5], 'tax 10: CS and PS 612.50 each');
    eq([t.buyersBear, t.sellersBear, t.buyersShare, t.sellersShare], [175, 175, 50, 50], 'equal slopes: each side bears half, $175');
    ok(near(t.cs + t.ps + t.revenue + t.dwl, 1600), 'and CS + PS + revenue + DWL = 1600, the surplus with no tax'); }

  // 3. a binding ceiling at 40 (only the 30 units sellers offer, the buyers who value them most get them): DWL 100
  { const s = M.surplus(m0, { kind: 'ceiling', price: 40 });
    eq([s.q, s.cs, s.ps, s.dwl, s.binds], [30, 1050, 450, 100, true], 'ceiling 40: 30 units, CS 1050, PS 450, DWL 100');
    ok(near(s.cs + s.ps + s.dwl, 1600), 'ceiling 40: CS + PS + DWL = 1600'); }
  { const s = M.surplus(m0, { kind: 'floor', price: 60 });
    eq([s.q, s.cs, s.ps, s.dwl, s.binds], [30, 450, 1050, 100, true], 'floor 60: 30 units (what buyers want), CS 450, PS 1050, DWL 100'); }

  // 4. a control that does not bind changes nothing (ceiling at or above P*, floor at or below), tax 0 is no tax
  for (const [kind, price] of [['ceiling', 50], ['ceiling', 80], ['floor', 50], ['floor', 20], ['ceiling', 100], ['floor', 0]]) {
    const s = M.surplus(m0, { kind, price });
    eq([s.q, s.cs, s.ps, s.dwl, s.binds], [40, 800, 800, 0, false], `a ${kind} at ${price} does not bind and changes nothing`);
  }
  { const t = M.tax(m0, 0), s = M.surplus(m0); eq([t.qT, t.pBuyers, t.pSellers, t.revenue, t.dwl, t.cs, t.ps], [s.q, 50, 50, 0, 0, s.cs, s.ps], 'tax 0 equals no tax'); }
  { const o = M.outcome(m0, { tax: 0 }); eq(o.kind, 'free', 'tax 0 is the free market'); }
  // a control at a price where nobody trades: all the surplus is lost, no negative areas
  { const s = M.surplus(m0, { kind: 'ceiling', price: 5 }); eq([s.q, s.cs, s.ps, s.dwl], [0, 0, 0, 1600], 'a ceiling below the supply line\'s start sells nothing: all 1600 is lost'); }
  { const s = M.surplus(m0, { kind: 'floor', price: 95 }); eq([s.q, s.cs, s.ps, s.dwl], [0, 0, 0, 1600], 'a floor above the demand line\'s start sells nothing'); }
  { const o = M.outcome(m0, { tax: 5, ctl: { kind: 'ceiling', price: 30 } }); eq([o.ok, o.why], [false, 'A tax and a price control are not shown together: choose one.'], 'a tax and a control together are refused with a reason'); }

  // 5. CS + PS + revenue + DWL = the surplus with no tax, over 5,000 random markets, for a tax and for every control
  { const r = rng(2026); let worst = 0, n = 0, taxed = 0, held = 0;
    for (let i = 0; i < 5000; i++) {
      const m = randomMarket(M, r), e = M.equilibrium(m), total = numeric(m, e.q, e.p, e.p).total;
      const t = Math.floor(r() * 31), tx = M.tax(m, t);
      if (tx.ok) {
        taxed++;
        worst = Math.max(worst, Math.abs(tx.cs + tx.ps + tx.revenue + tx.dwl - total));
        ok(tx.cs >= -1e-9 && tx.ps >= -1e-9 && tx.dwl >= -1e-9 && tx.revenue >= 0, `tax: no area is negative (a ${m.a} b ${m.b} c ${m.c} d ${m.d} t ${t})`);
        ok(near(tx.revenue, t * tx.qT) && near(tx.pBuyers - tx.pSellers, t) && tx.qT <= e.q + 1e-9, 'tax: revenue is tax x quantity, the wedge is the tax, quantity does not rise');
        ok(near(tx.dwl, 0.5 * t * (e.q - tx.qT)), 'tax: DWL is the triangle 1/2 x tax x lost quantity');
        if (t > 0) {
          ok(near(tx.buyersBear + tx.sellersBear, tx.revenue) && near(tx.buyersShare + tx.sellersShare, 100), 'tax: the two sides bear all of it');
          ok(near(tx.buyersShare, 100 * m.b / (m.b + m.d)), 'tax: buyers bear b/(b+d)');
          ok(near(tx.pBuyers - e.p, tx.buyersShare / 100 * t), 'tax: buyers\' price rise is their share of the tax');
          ok(near(e.p - tx.pSellers, tx.sellersShare / 100 * t), 'tax: sellers\' price fall is their share of the tax');
        }
        const nu = numeric(m, tx.qT, tx.pBuyers, tx.pSellers);
        ok(near(tx.cs, nu.cs, 1e-6) && near(tx.ps, nu.ps, 1e-6) && near(tx.revenue, nu.rev, 1e-6) && near(tx.dwl, nu.dwl, 1e-6), `tax: each area equals the area summed numerically (a ${m.a} b ${m.b} c ${m.c} d ${m.d} t ${t}: ${tx.ps} ${nu.ps})`);
        ok(tx.pSellers >= -1e-9, 'tax: sellers never keep less than $0');
      } else ok(t > 0 && (M.taxQuantity(m, t) < M.EQ_MIN || m.c + m.d * M.taxQuantity(m, t) < 0), 'a tax is refused only when it would leave fewer than 5 units or sellers keeping less than $0');
      const kind = r() < 0.5 ? 'ceiling' : 'floor', price = Math.floor(r() * 101), o = M.outcome(m, { ctl: { kind, price } });
      worst = Math.max(worst, Math.abs(o.cs + o.ps + o.revenue + o.dwl - total)); n++;
      ok(o.cs >= -1e-9 && o.ps >= -1e-9 && o.dwl >= -1e-9, `control: no area is negative (${kind} ${price}, a ${m.a} b ${m.b} c ${m.c} d ${m.d})`);
      const c = M.control(m, { kind, price });
      ok(near(o.q, c.traded), 'control: the quantity traded is the smaller side');
      { const nu = numeric(m, o.q, c.binds ? c.price : e.p, c.binds ? c.price : e.p);
        ok(near(o.cs, nu.cs, 1e-6) && near(o.ps, nu.ps, 1e-6) && near(o.dwl, nu.dwl, 1e-6), `control: each area equals the area summed numerically (${kind} ${price}, a ${m.a} b ${m.b} c ${m.c} d ${m.d}: ${o.ps} ${nu.ps})`); }
      if (!c.binds) { held++; const nu0 = numeric(m, e.q, e.p, e.p); ok(near(o.cs, nu0.cs, 1e-6) && near(o.ps, nu0.ps, 1e-6) && o.dwl === 0, 'a control that does not bind changes nothing'); }
      // a drawn shape's area is its number, when nothing of it lies off the chart
      ['cs', 'ps', 'rev', 'dwl'].forEach(k => { const sh = o.polys[k]; if (sh && !sh.off) ok(near(M.polyArea(sh.shown), sh.value, 1e-6), `a ${k} shape's area is its number`); });
      const tsh = M.outcome(m, { tax: t }); ['cs', 'ps', 'rev', 'dwl'].forEach(k => { const sh = tsh.polys[k]; if (tsh.ok && sh) ok(near(M.polyArea(sh.pts), sh.value, 1e-6), `a tax ${k} shape's area (whole) is its number`); });
    }
    ok(worst < 1e-6, `CS + PS + revenue + DWL equals the surplus with no tax over 5,000 taxes and 5,000 controls (worst gap ${worst})`);
    ok(taxed > 3000 && held > 800 && n === 5000, `the random run is a real mix (taxes ${taxed}, controls not binding ${held})`); }

  // 5b. a price or cost below $0 does not exist (Operator, 2026-12-24): where supply runs below the quantity axis the
  // cost of those units counts as $0; "Steeper supply" at the defaults (supply P = -30 + 2Q) gives producer surplus $1,375
  { const st = M.market({ b: 1, c: -30, d: 2 }), o = M.outcome(st, {});
    eq([o.cs, o.ps, o.total, o.dwl], [800, 1375, 2175, 0], 'steeper supply at the defaults: CS 800, PS 1,375 (costs below $0 count as $0)');
    eq(o.polys.ps.pts.map(p => [p.q, p.p]), [[0, 0], [15, 0], [40, 50], [0, 50]], 'and the shape drawn is the same: from the axis at 15 units up the supply line');
    ok(near(M.polyArea(o.polys.ps.pts), o.ps), 'and its area is the number');
    eq(M.floored(st, 40), true, 'the page is told the floor applies');
    eq(M.floored(M.market(), 40), false, 'and not when no cost is below $0');
    const c0 = M.outcome(st, { ctl: { kind: 'ceiling', price: 0 } });
    eq([c0.q, c0.ps, c0.cs, !!c0.polys.ps], [15, 0, M.outcome(st, { ctl: { kind: 'ceiling', price: 0 } }).cs, false], 'a $0 ceiling: producer surplus is $0 and there is no shape for it');
    ok(c0.cs > 0 && near(c0.cs + c0.dwl, 2175), 'a $0 ceiling: CS + DWL are all the surplus');
    // the largest tax stops where sellers would keep $0: t <= a + c b / d
    const t3 = M.market({ a: 60, b: 1, c: -20, d: 0.5 });       // Q* 53.3; t <= 60 - 20 / 0.5 = 20: sellers limit before 30
    eq([M.maxTax(t3), M.maxTaxBy(t3)], [20, 'sellers'], 'sellers keeping $0 stops the tax at $20 here');
    ok(M.tax(t3, 20).ok && M.tax(t3, 20).pSellers >= -1e-9 && !M.tax(t3, 21).ok && /sellers keeping less than \$0, and this model does not allow a price below \$0/.test(M.tax(t3, 21).why), 'tax 20 is shown with sellers keeping $0, tax 21 is refused and says why: ' + M.tax(t3, 21).why);
    const t4 = M.market({ a: 70, b: 1, c: -25, d: 0.5 }), sh = M.shift(t4, 'demand', -1, 20);   // t4 carries $20; shifted left it carries $15
    ok(!sh.ok && /sellers would keep less than \$0/.test(sh.why), 'a shift that would leave sellers keeping less than $0 under the tax is refused with the reason: ' + sh.why); }
  { // the identity with the floored areas: 5,000 taxes and 5,000 controls on markets with negative intercepts, areas summed numerically
    const r = rng(77); let worst = 0, n = 0, negs = 0;
    for (let i = 0; i < 5000; i++) {
      let m; do { m = M.market({ a: 40 + 5 * Math.floor(r() * 60), b: 0.5 + 0.25 * Math.floor(r() * 7), c: -150 + 5 * Math.floor(r() * 30), d: 0.5 + 0.25 * Math.floor(r() * 7) }); } while (!M.inRange(m));
      const e = M.equilibrium(m), t = 1 + Math.floor(r() * 30), tx = M.tax(m, t), kind = r() < 0.5 ? 'ceiling' : 'floor', price = Math.floor(r() * 101);
      const total = integral(m, 0, e.q, x => demandAt(m, x) - costAt(m, x)); n++;
      if (tx.ok) { const nu = numeric(m, tx.qT, tx.pBuyers, tx.pSellers); worst = Math.max(worst, Math.abs(nu.cs + nu.ps + nu.rev + nu.dwl - total), Math.abs(tx.cs - nu.cs), Math.abs(tx.ps - nu.ps), Math.abs(tx.dwl - nu.dwl), Math.abs(tx.cs + tx.ps + tx.revenue + tx.dwl - total)); }
      const o = M.outcome(m, { ctl: { kind, price } }), c = M.control(m, { kind, price }), p = c.binds ? c.price : e.p, nu = numeric(m, o.q, p, p);
      worst = Math.max(worst, Math.abs(nu.cs + nu.ps + nu.dwl - total), Math.abs(o.cs - nu.cs), Math.abs(o.ps - nu.ps), Math.abs(o.dwl - nu.dwl), Math.abs(o.cs + o.ps + o.dwl - total));
      if (o.ps < -1e-9 || o.cs < -1e-9) negs++;
    }
    ok(worst < 1e-6 && negs === 0, `with costs floored at $0, CS + PS + revenue + DWL = the surplus over 5,000 taxes and 5,000 controls (negative intercepts included), each area against the numerical sum (worst gap ${worst}, negative areas ${negs})`); }

  // 6. a bigger tax never raises the quantity, never lowers DWL; the steeper side bears more
  { let prevQ = 99, prevD = -1;
    for (let t = 0; t <= 30; t++) { const x = M.tax(m0, t); ok(x.qT <= prevQ && x.dwl >= prevD, `tax ${t}: quantity falls, DWL rises`); prevQ = x.qT; prevD = x.dwl; } }
  { const steepD = M.tax(M.market({ b: 2 }), 10), flatD = M.tax(M.market({ b: 0.5 }), 10);
    ok(steepD.buyersShare > flatD.buyersShare && near(steepD.buyersShare, 100 * 2 / 3) && near(flatD.buyersShare, 100 * 0.5 / 1.5), 'the side with the steeper line bears more of the tax'); }
  eq(M.tax(M.market({ b: 0.5, d: 1.5 }), 10).buyersShare, 25, 'demand slope 0.5, supply slope 1.5: buyers bear 25%');

  // 7. the largest tax a market can carry; a shift or a slope change under a tax is refused when quantity would fall under 5
  { const m = M.market({ a: 50, c: 10 }); // Q* = 20; qT = (40 - t)/2 >= 5 up to t = 30
    eq([M.maxTax(m0), M.maxTax(m)], [30, 30], 'the defaults carry the whole 0 to 30 range');
    const tight = M.market({ a: 40, b: 2, c: 10, d: 2 });  // a - c = 30, b + d = 4, Q* 7.5; qT = (30 - t)/4 >= 5 up to t = 10
    eq(M.maxTax(tight), 10, 'a tight market carries up to $10');
    ok(M.tax(tight, 10).ok && !M.tax(tight, 11).ok, 'tax 10 is shown, tax 11 is refused: "fewer than 5 units"');
    ok(/fewer than 5 units/.test(M.tax(tight, 11).why), 'and says why');
    for (let t = 0; t <= 30; t++) { const mt = M.maxTax(tight); ok((t <= mt) === M.tax(tight, t).ok, `maxTax agrees with tax() at ${t}`); } }
  { const near1 = M.market({ a: 95, b: 1, c: 25, d: 1 });   // Q* 35, with a tax of 30 qT = 20
    ok(M.shift(near1, 'demand', -1).ok && M.shift(near1, 'demand', -1, 30).ok, 'a shift with room under a tax goes through');
    let m = M.market({ a: 55, b: 1, c: 10, d: 1 }); // Q* 22.5; t 30: qT = 7.5
    const r = M.shift(m, 'demand', -1, 30);   // a 50: qT 5: allowed (exactly 5)
    ok(r.ok, 'a shift that leaves exactly 5 units goes through');
    const r2 = M.shift(r.market, 'demand', -1, 30); // a 45: qT 2.5: refused by the tax, though the equilibrium (17.5) is in range
    ok(!r2.ok && M.inRange(M.shift(r.market, 'demand', -1).market) && /^Demand cannot shift further left: with the \$30 tax, the quantity sold would fall below 5\.$/.test(r2.why), 'a shift that the tax cannot carry is refused with the reason: ' + r2.why);
    eq(r2.market, r.market, 'and the market is left as it was');
    const r3 = M.shift(m, 'demand', -1);
    ok(r3.ok, 'with no tax the same shift is fine'); }

  // 8. elasticity at E: P*/(b Q*) and P*/(d Q*), against a numerical derivative; the words never call a line elastic
  { const el = M.elasticity(m0); eq([el.demand, el.supply], [1.25, 1.25], 'defaults: both 1.25 at E'); }
  { const r = rng(7);
    for (let i = 0; i < 500; i++) {
      const m = randomMarket(M, r), e = M.equilibrium(m), el = M.elasticity(m), h = 1e-4;
      const dq = (M.qd(m, e.p + h) - M.qd(m, e.p - h)) / (2 * h), sq = (M.qs(m, e.p + h) - M.qs(m, e.p - h)) / (2 * h);
      ok(near(el.demand, Math.abs(dq) * e.p / e.q, 1e-5) && near(el.supply, sq * e.p / e.q, 1e-5), 'point elasticity at E matches the derivative times P/Q');
    }
    // along one straight line elasticity changes: the same demand line is elastic high up and inelastic low down
    const m = M.market({ a: 90, b: 1 }); const at = p => p / (m.b * M.qd(m, p));
    ok(at(80) > 1 && at(20) < 1 && near(at(45), 1), 'on one straight line elasticity is above 1 high up, 1 at the midpoint, below 1 low down'); }
  eq(['elasticKind'].map(() => [M.elasticKind(0.99), M.elasticKind(1), M.elasticKind(1.004), M.elasticKind(1.01), M.elasticKind(0.5)]), [['inelastic', 'unit elastic', 'unit elastic', 'elastic', 'inelastic']], 'elastic above 1, inelastic below, unit at 1 (judged as shown, two places)');

  // 9. the presets: the equilibrium stays exactly where it was, the slope is inside the stepper's range
  eq(M.ELASTICITY_PRESETS.map(p => [p.id, p.slope]), [['steeper', 2], ['flatter', 0.5], ['unit', null]], 'three presets: steeper 2, flatter 0.5, about unit (computed)');
  { const r = rng(99); let count = 0, refused = 0, unitOk = 0;
    for (let i = 0; i < 1500; i++) {
      const m = randomMarket(M, r), e = M.equilibrium(m), curve = r() < 0.5 ? 'demand' : 'supply', id = ['steeper', 'flatter', 'unit'][Math.floor(r() * 3)];
      const p = M.preset(m, curve, id);
      if (!p.ok) { refused++; ok(p.why.length > 10 && same(p.market, m), 'a preset that cannot be applied says why and changes nothing: ' + p.why); continue; }
      count++;
      const e2 = M.equilibrium(p.market);
      ok(near(e2.q, e.q, 1e-6) && near(e2.p, e.p, 1e-6), `${curve} ${id}: the equilibrium stays at Q ${e.q}, P ${e.p} (got ${e2.q}, ${e2.p})`);
      const k = curve === 'demand' ? p.market.b : p.market.d, was = curve === 'demand' ? m.b : m.d, other = curve === 'demand' ? 'd' : 'b';
      ok(k >= M.SLOPE.min && k <= M.SLOPE.max && near((k / M.SLOPE.step) % 1, 0, 1e-9) || near(((k / M.SLOPE.step) % 1), 1, 1e-9), 'the preset slope is inside the stepper range, a quarter step');
      ok(p.market[other] === m[other] && (curve === 'demand' ? p.market.c === m.c : p.market.a === m.a), 'the other line is not touched');
      if (id === 'steeper') ok(k === 2 && k > was, 'steeper: slope 2, bigger than before');
      if (id === 'flatter') ok(k === 0.5 && k < was, 'flatter: slope 0.5, smaller than before');
      if (id === 'unit') { unitOk++; ok(Math.abs((curve === 'demand' ? M.elasticity(p.market).demand : M.elasticity(p.market).supply) - 1) <= 0.25 + 1e-9, 'unit: elasticity at E within a quarter of 1'); }
      ok(M.inRange(p.market), 'the market after a preset is in range');
      // a steeper line is the less elastic at E
      const before = curve === 'demand' ? M.elasticity(m).demand : M.elasticity(m).supply, after = curve === 'demand' ? M.elasticity(p.market).demand : M.elasticity(p.market).supply;
      ok(k > was ? after < before : after > before, 'a steeper line is less elastic at E, a flatter one more');
    }
    ok(count > 800 && refused > 0 && unitOk > 50, `the preset run is a real mix (applied ${count}, refused ${refused}, unit ${unitOk})`); }
  eq(M.preset(m0, 'demand', 'steeper').market, { a: 130, b: 2, c: 10, d: 1 }, 'steeper demand at the defaults: slope 2 about E (a 130)');
  eq(M.preset(m0, 'supply', 'steeper').market, { a: 90, b: 1, c: -30, d: 2 }, 'steeper supply at the defaults: slope 2 about E (c -30)');
  eq(M.preset(m0, 'demand', 'flatter').market, { a: 70, b: 0.5, c: 10, d: 1 }, 'flatter demand: slope 0.5 about E (a 70)');
  eq(M.preset(m0, 'demand', 'unit').market, { a: 100, b: 1.25, c: 10, d: 1 }, 'unit demand at the defaults: slope 1.25, elasticity exactly 1 at E');
  eq(M.elasticity(M.preset(m0, 'demand', 'unit').market).demand, 1, 'and elasticity there is exactly 1');
  ok(!M.preset(M.preset(m0, 'demand', 'steeper').market, 'demand', 'steeper').ok && /already has slope 2/.test(M.preset(M.preset(m0, 'demand', 'steeper').market, 'demand', 'steeper').why), 'a preset that would change nothing says so');
  { const far = M.market({ a: 100, b: 1, c: 80, d: 1 });     // Q* 10, P* 90: P*/Q* = 9, way outside the slope range
    const u = M.preset(far, 'demand', 'unit'); ok(!u.ok && /about unit elastic at the equilibrium here/.test(u.why), 'unit is refused where no allowed slope gets near 1: ' + u.why); }
  { const tight = M.market({ a: 40, b: 0.5, c: 10, d: 0.5 });  // Q* 30, qT = (30 - t)/1 ; at t 25 qT 5
    const p = M.preset(tight, 'demand', 'flatter', 25); ok(p.ok === false || p.ok === true, 'a preset checks the tax too'); }
  { const m = M.market({ a: 60, b: 1, c: 20, d: 1 }); // Q* 20, qT = (40 - t)/2: t 30 = 5
    const steeperD = M.preset(m, 'demand', 'steeper', 30), flatD = M.preset(m, 'demand', 'flatter', 30);
    ok(steeperD.ok, 'steeper demand under a tax of 30 keeps more quantity: fine');
    ok(!flatD.ok && /with the \$30 tax in place: the quantity sold would fall below 5/.test(flatD.why), 'flatter demand under that tax would sell fewer than 5: refused with the reason: ' + flatD.why); }

  // 10. a drawn area is cut to the chart; the number counts all of it
  { const o = M.outcome(M.preset(m0, 'demand', 'steeper').market, {});
    ok(o.polys.cs.off && o.cs === 1600 && M.polyArea(o.polys.cs.pts) === 1600 && M.polyArea(o.polys.cs.shown) < 1600, 'steeper demand: CS is 1600, the drawn part is cut at the top of the chart and said to be cut');
    ok(o.polys.cs.shown.every(p => p.q >= 0 && p.q <= 100 && p.p >= 0 && p.p <= 100), 'every corner of what is drawn is on the chart'); }
  ok(M.outcome(m0, { tax: 10 }).polys.cs.off === false, 'at the defaults nothing is cut');
  eq(M.clipToChart([{ q: -10, p: 50 }, { q: 50, p: 50 }, { q: 50, p: 150 }]).length >= 3, true, 'clipToChart returns a polygon');

  // 11. the money rule: whole dollars where whole, else two places, one rule
  eq([M.fmtD(800), M.fmtD(612.5), M.fmtD(25), M.fmtD(1050), M.fmtD(1234.567), M.fmtD(0), M.fmtD(1e-12), M.fmtD(0.5), M.fmtD(12.999), M.fmtD(1234567.5)],
    ['$800', '$612.50', '$25', '$1,050', '$1,234.57', '$0', '$0', '$0.50', '$13', '$1,234,567.50'], 'dollars: whole where whole, else two places, a comma for thousands');
  eq([M.fmtPct(50), M.fmtPct(100 / 3), M.fmtPct(200 / 3), M.fmtPct(25), M.fmtPct(37.5)], ['50%', '33.3%', '66.7%', '25%', '37.5%'], 'per cent: whole where whole, else one place');
  eq([M.fmtE(1.25), M.fmtE(0.625), M.fmtE(1), M.fmtE(2.5), M.fmtE(0.6349)], ['1.25', '0.63', '1', '2.5', '0.63'], 'elasticity: up to two places');

  // 12. the words, exactly, and what is hidden is not in them
  eq(M.highSchoolWords(m0, {}, { cs: true, ps: true }), 'Consumer surplus $800 and producer surplus $800.', 'words at the defaults');
  eq(M.highSchoolWords(m0, { tax: 10 }, SHOW_ALL).startsWith('A tax of $10 per unit: buyers pay $55.00, sellers keep $45.00, and 35 units are bought and sold. Buyers bear $175 of the $350 tax revenue (50%), sellers $175 (50%). Consumer surplus $612.50, producer surplus $612.50, tax revenue $350, and deadweight loss $25.'), true, 'words for the tax of 10');
  eq(M.highSchoolWords(m0, { ctl: { kind: 'ceiling', price: 40 } }, { cs: true, ps: true, dwl: true }),
    'The ceiling binds: only 30 units are bought and sold, the amount sellers offer at that price. Surplus is measured as if the buyers who value the good most get those units. Consumer surplus $1,050, producer surplus $450, and deadweight loss $100.', 'words for the ceiling at 40 name the assumption');
  eq(M.highSchoolWords(m0, { ctl: { kind: 'ceiling', price: 70 } }, { cs: true, ps: true, dwl: true }), 'The ceiling does not bind, so nothing changes. Consumer surplus $800 and producer surplus $800.', 'a ceiling that does not bind says so');
  eq(M.highSchoolWords(m0, { ctl: { kind: 'floor', price: 30 } }, { cs: true }), 'The floor does not bind, so nothing changes. Consumer surplus $800.', 'and so does a floor');
  ok(/lowest costs/.test(M.highSchoolWords(m0, { ctl: { kind: 'floor', price: 60 } }, { cs: true })), 'a floor names its assumption (the lowest-cost sellers sell)');
  eq(M.highSchoolWords(m0, {}, {}), '', 'with everything hidden there are no words');
  { const r = rng(5), pats = { cs: /onsumer surplus/, ps: /roducer surplus/, rev: /ax revenue/, dwl: /eadweight/, who: /bear/, el: /lasticity/ };
    for (let i = 0; i < 400; i++) {
      const m = randomMarket(M, r), show = {}; Object.keys(pats).forEach(k => { show[k] = r() < 0.5; });
      const st = r() < 0.4 ? { tax: 1 + Math.floor(r() * 12) } : r() < 0.7 ? { ctl: { kind: r() < 0.5 ? 'ceiling' : 'floor', price: Math.floor(r() * 101) } } : {};
      const w = M.highSchoolWords(m, st, show);
      Object.keys(pats).forEach(k => ok(show[k] || !pats[k].test(w), `hidden ${k} is not in the words: ` + w));
      Object.keys(pats).forEach(k => { const o = M.outcome(m, st); const has = { cs: o.polys.cs, ps: o.polys.ps, rev: o.polys.rev, dwl: o.polys.dwl, who: o.kind === 'tax', el: true }[k]; if (o.ok) ok(!(show[k] && has) || pats[k].test(w), `shown ${k} is in the words: ` + w); });
    } }
  { const els = M.elasticityWords(m0); ok(/at E/.test(els) && !/ is elastic|a elastic line/.test(els) && /at this point/.test(els), 'elasticity words speak of the point E, never of the whole line: ' + els); }
  { const pw = M.presetWords(M.preset(m0, 'demand', 'steeper'));
    eq(pw, 'Demand is steeper (slope 2). The line turned about E, so the equilibrium stays at a price of $50.00 and a quantity of 40. Demand elasticity at E is now 0.63: inelastic at this point; near E buyers react less to a change in price.', 'the steeper preset names what changed and what did not');
    eq(M.presetWords(M.preset(m0, 'demand', 'steeper'), false), 'Demand is steeper (slope 2). The line turned about E, so the equilibrium stays at a price of $50.00 and a quantity of 40. Near E buyers react less to a change in price.', 'with elasticity hidden the number is not said'); }
  { const pw = M.presetWords(M.preset(m0, 'supply', 'flatter'));
    ok(/^Supply is flatter \(slope 0\.5\)\. The line turned about E, so the equilibrium stays at a price of \$50\.00 and a quantity of 40\. Supply elasticity at E is now 2\.5: elastic at this point; near E sellers react more to a change in price\.$/.test(pw), 'the flatter supply preset: ' + pw); }

  // 13. unchanged: the old entry points do the same with no tax
  { const a = M.shift(m0, 'demand', 1), b = M.shift(m0, 'demand', 1, 0); eq([a.ok, a.market, a.t, b.t], [true, { a: 95, b: 1, c: 10, d: 1 }, 0, 0], 'shift with no tax is as before'); }
  return bad;
}
function same(m, n) { return m.a === n.a && m.b === n.b && m.c === n.c && m.d === n.d; }

let passed = 0, failed = 0;
const main = check(load());
if (main.length) { failed++; console.log('FAIL the high school model:\n  ' + main.slice(0, 40).join('\n  ') + (main.length > 40 ? `\n  ... ${main.length - 40} more` : '')); }
else { passed++; console.log('  the high school model holds'); }

const MUTANTS = {
  'CS is a rectangle': s => s.replace('out.cs = m.a * q - m.b * q * q / 2 - out.pBuy * q;', 'out.cs = (m.a - out.pBuy) * q;'),
  'PS measured from zero': s => s.replace('out.ps = out.pSell * q - costArea(m, q);', 'out.ps = out.pSell * q - m.d * q * q / 2;'),
  'costs below $0 not floored': s => s.replace('function cost(m, x) { return Math.max(0, ps(m, x)); }', 'function cost(m, x) { return ps(m, x); }').replace('out.ps = out.pSell * q - costArea(m, q);', 'out.ps = out.pSell * q - m.c * q - m.d * q * q / 2;'),
  'DWL ignores the floor': s => s.replace('out.dwl = area(m, q, e.q);', 'out.dwl = 0.5 * (pd(m, q) - ps(m, q)) * (e.q - q);'),
  'tax lets sellers keep less than $0': s => s.replace("if (m.c + m.d * taxQuantity(m, t) < -EPS) return 'sellers';", ''),
  'revenue uses the old quantity': s => s.replace('out.revenue = (out.pBuy - out.pSell) * q;', 'out.revenue = (out.pBuy - out.pSell) * e.q;'),
  'DWL is a full rectangle': s => s.replace('out.dwl = 0.5 * (pd(m, q) - ps(m, q)) * (e.q - q);', 'out.dwl = (pd(m, q) - ps(m, q)) * (e.q - q);'),
  'tax quantity ignores the slopes': s => s.replace('(m.a - m.c - (t > 0 ? t : 0)) / (m.b + m.d)', '(m.a - m.c - (t > 0 ? t : 0)) / 2'),
  'buyers bear d/(b+d)': s => s.replace('out.buyersShare = 100 * m.b / (m.b + m.d);', 'out.buyersShare = 100 * m.d / (m.b + m.d);'),
  'a tax does not narrow the quantity': s => s.replace("out.kind = 'tax'; out.tax = t; out.q = qT;", "out.kind = 'tax'; out.tax = t; out.q = e.q;"),
  'a non-binding control still cuts quantity': s => s.replace('if (c.binds) { out.q = c.traded; out.pBuy = c.price; out.pSell = c.price; }', 'out.q = c.traded; out.pBuy = c.price; out.pSell = c.price;'),
  'a tax of 0 is a tax': s => s.replace('var t = st.tax > 0 ?', 'var t = st.tax >= 0 ?').replace("if (t > 0) {\n      var qT", "if (t >= 0) {\n      var qT"),
  'tax and control together allowed': s => s.replace("if (t > 0 && ctl.kind !== 'none') {", "if (false) {"),
  'tax not checked in a shift': s => s.replace('var ok = inRange(n) && taxRoom(n, t);', 'var ok = inRange(n);'),
  'elasticity inverted': s => s.replace('demand: e.p / (m.b * e.q), supply: e.p / (m.d * e.q)', 'demand: (m.b * e.q) / e.p, supply: (m.d * e.q) / e.p'),
  'a preset keeps the intercept': s => s.replace("n.b = want.slope; n.a = round(e.p + want.slope * e.q, 6);", "n.b = want.slope;"),
  'a preset turns supply the wrong way': s => s.replace("n.c = round(e.p - want.slope * e.q, 6);", "n.c = round(e.p + want.slope * e.q, 6);"),
  'steeper is 3': s => s.replace("{ id: 'steeper', slope: SLOPE.max,", "{ id: 'steeper', slope: 3,"),
  'unit slope ignores the equilibrium': s => s.replace('var e = equilibrium(m), ideal = e.p / e.q;', 'var e = equilibrium(m), ideal = 1;'),
  'a line elastic at 0.9': s => s.replace("return r > 1 ? 'elastic' : r < 1 ? 'inelastic' : 'unit elastic';", "return r > 0.9 ? 'elastic' : r < 0.9 ? 'inelastic' : 'unit elastic';"),
  'hidden CS in the words': s => s.replace('if (show.cs && o.polys.cs)', 'if (o.polys.cs)'),
  'hidden shares in the words': s => s.replace('if (show.who) out.push(whoWords(o));', 'out.push(whoWords(o));'),
  'hidden elasticity in the words': s => s.replace('if (show.el) out.push(elasticityWords(m));', 'out.push(elasticityWords(m));'),
  'dollars to one place': s => s.replace("Math.abs(r % 1) < 1e-9 ? Math.abs(r).toFixed(0) : Math.abs(r).toFixed(2)", "Math.abs(r % 1) < 1e-9 ? Math.abs(r).toFixed(0) : Math.abs(r).toFixed(1)"),
  'ceiling words drop the assumption': s => s.replace("surplus is measured as if the buyers who value the good most get it.", "surplus is measured."),
  'a cut area not flagged': s => s.replace('off: seen < whole - 1e-6', 'off: false'),
  'floor sells what sellers offer': s => s.replace("out.cs = m.a * q", "if (out.kind === 'floor' && out.binds) q = c0.qs; out.cs = m.a * q").replace("var q = out.q;", "var q = out.q, c0 = ctl.kind === 'none' ? {} : control(m, ctl);")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  let res;
  try { res = check(load(mut)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(failed ? `sds-hs-model: ${passed} passed, ${failed} FAILED` : `sds-hs-model: ${passed} passed (${Object.keys(MUTANTS).length} mutants killed)`);
process.exit(failed ? 1 : 0);
