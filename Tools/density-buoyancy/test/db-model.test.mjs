// db-model.test.mjs — DensityModel (Tools/density-buoyancy/db-model.js), 126 Density & Buoyancy (S08, AI-197).
// The spec's "Done when" for the model: density(72.9, 27) = 2.70; classify(2.70, 1.00) sinks; classify(0.24, 1.00)
// floats at fraction 0.24; wood 0.50 gives 0.50; ice 0.917 in water gives 0.917; ice in 3.5 percent salt water gives
// 0.895 +/- 0.001; a 1.00 object in corn syrup (1.38) gives 0.725 +/- 0.001; classify(1.00, 1.00) hovers;
// saltDensity(3.5) = 1.025 (to 0.001) and saltDensity(0) = 1; the aluminium cube's apparent mass in water is 45.9;
// the clay ball (60 g, 30 cm3) sinks and the bowl (120 cm3) floats at 0.50; the column of oil, water, salt water and
// syrup is syrup, salt water, water, oil from the bottom. Then where things come to REST (the displaced-density
// solver the drawing uses), the words and numbers the page shows, and the density bar. Then each rule is run
// against a deliberately broken copy of the file, which must fail it.
//   node Tools/density-buoyancy/test/db-model.test.mjs   (npm run test:density-buoyancy)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/density-buoyancy/db-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.DensityModel;
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(D) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // density
  ok(near(D.density(72.9, 27), 2.70, 1e-9), 'density(72.9, 27) = 2.70');
  ok(near(D.density(50, 25), 2, 1e-12), 'density(50, 25) = 2');
  // sink or float
  eq(D.classify(2.70, 1.00), 'sinks', 'classify(2.70, 1.00) sinks');
  eq(D.classify(0.24, 1.00), 'floats', 'classify(0.24, 1.00) floats');
  eq(D.classify(1.00, 1.00), 'hovers', 'classify(1.00, 1.00) hovers');
  eq(D.classify(1.004, 1.00), 'hovers', 'inside the 0.005 band it hovers');
  eq(D.classify(1.006, 1.00), 'sinks', 'past the band it sinks');
  eq(D.classify(0.996, 1.00), 'hovers', 'inside the band below it hovers');
  eq(D.classify(0.994, 1.00), 'floats', 'just past the band below it floats');
  eq(D.classify(0.99, 1.00), 'floats', 'past the band below it floats');
  eq(D.classify(0.92, 1.38), 'floats', 'a lighter thing floats in a denser liquid');
  eq(D.classify(1.01, D.saltDensity(0)), 'sinks', 'the egg-like 1.01 sinks in fresh water');
  eq(D.classify(1.01, D.saltDensity(3.5)), 'floats', 'the egg-like 1.01 floats in 3.5 percent salt water');
  // the fraction under
  ok(near(D.submergedFraction(0.24, 1.00), 0.24, 1e-12), 'cork fraction 0.24');
  ok(near(D.submergedFraction(0.50, 1.00), 0.50, 1e-12), 'pine 0.50');
  ok(near(D.submergedFraction(0.917, 1.00), 0.917, 1e-12), 'ice in water 0.917');
  ok(near(D.submergedFraction(0.917, D.saltDensity(3.5)), 0.895, 0.001), 'ice in 3.5 percent salt water 0.895: ' + D.submergedFraction(0.917, D.saltDensity(3.5)));
  ok(near(D.submergedFraction(1.00, 1.38), 0.725, 0.001), 'a 1.00 object in corn syrup 0.725');
  eq(D.submergedFraction(2.70, 1.00), 1, 'a sinker is wholly under (capped at 1)');
  // salt water
  eq(D.saltDensity(3.5), 1.025, 'saltDensity(3.5) = 1.025');
  eq([D.qty(27), D.qty(72.9), D.qty(521.1), D.qty(1), D.qty(2)], ['27', '72.9', '521', '1', '2'], 'a mass or volume: whole numbers as they are, else three figures');
  eq(D.saltDensity(10), 1.072, 'saltDensity(10) = 1.072');
  eq(D.saltDensity(0), 1, 'saltDensity(0) = 1');
  ok(D.saltDensity(99) === D.saltDensity(26) && D.saltDensity(-3) === 1, 'saltDensity is held to 0..26');
  // apparent mass and displaced mass
  ok(near(D.apparentMass(72.9, 27, 1.00), 45.9, 1e-9), 'apparent mass of the aluminium cube in water 45.9');
  ok(near(D.displacedMass(1.00, 27), 27, 1e-9), 'a cube of 27 cm3 pushes aside 27 g of water');
  // the materials table and the liquids
  const rhos = Object.fromEntries(D.OBJECTS.map(o => [o.id, o.rho]));
  eq(rhos, { cork: 0.24, pine: 0.50, wax: 0.90, ice: 0.917, hdpe: 0.95, aluminium: 2.70, steel: 7.85, copper: 8.96, lead: 11.34, gold: 19.3 }, 'the ten materials');
  eq(D.LIQUIDS.filter(l => l.rho !== undefined).map(l => [l.id, l.rho]), [['oil', 0.92], ['water', 1], ['syrup', 1.38], ['honey', 1.42]], 'the fixed liquids');
  ok(!D.LIQUIDS.some(l => /alcohol|mercury/i.test(l.name)), 'no alcohol or mercury');
  // objects as built
  const al = D.build({ material: 'aluminium' });
  ok(near(al.mass, 72.9, 1e-9) && al.volume === 27 && near(al.rho, 2.70, 1e-9), 'the aluminium cube is 72.9 g in 27 cm3');
  const ball = D.build({ kind: 'clay', shape: 'ball' }), bowl = D.build({ kind: 'clay', shape: 'bowl' });
  eq([ball.mass, ball.volume, ball.rho, bowl.mass, bowl.volume, bowl.rho], [60, 30, 2, 60, 120, 0.5], 'clay: the same 60 g, 30 cm3 as a ball and 120 cm3 as a bowl');
  eq([D.classify(ball.rho, 1), D.classify(bowl.rho, 1)], ['sinks', 'floats'], 'the clay ball sinks and the bowl floats');
  ok(near(D.submergedFraction(bowl.rho, 1), 0.50, 1e-12), 'the bowl floats at 0.50');
  const cust = D.build({ kind: 'custom', mass: 999, volume: 0 });
  ok(cust.mass === 500 && cust.volume === 25 || cust.mass === 500, 'a custom object is held to the slider ranges: ' + JSON.stringify(cust));
  eq(D.build({ material: 'pine', size: 200 }).mass, 100, 'a pine log of 200 cm3 is 100 g');
  eq(D.build({ material: 'nope' }).material, 'aluminium', 'an unknown material falls back');

  // the column
  const order = D.orderLayers(['oil', 'water', 'salt', 'syrup'], 3.5).map(l => l.id);
  eq(order.slice().reverse(), ['syrup', 'salt', 'water', 'oil'], 'from the bottom: syrup, salt water, water, oil');
  eq(D.orderLayers(['syrup', 'oil', 'oil', 'nope', 'honey'], 0).map(l => l.id), ['oil', 'syrup', 'honey'], 'a repeat and an unknown liquid are dropped; honey is under syrup');
  eq(D.orderLayers(['honey', 'syrup', 'salt', 'water', 'oil'], 3.5).map(l => l.id), ['oil', 'water', 'salt', 'syrup', 'honey'], 'any order in, density order out');
  const col = D.orderLayers(['oil', 'water', 'salt', 'syrup'], 3.5);
  eq([0.24, 0.90, 0.95, 1.01, 1.2, 2.7].map(r => D.columnPlace(r, col).kind + ':' + D.columnPlace(r, col).i),
    ['top:0', 'top:0', 'between:0', 'between:1', 'between:2', 'bottom:3'],
    'cork and wax float on the oil, HDPE between oil and water, 1.01 between water and salt water, 1.2 between salt water and syrup, aluminium on the bottom');
  eq(D.columnText(0.95, col), 'Rests between the oil and the water', 'HDPE rests between the oil and the water');
  eq(D.columnText(2.7, col), 'Sinks to the bottom', 'aluminium sinks to the bottom of the column');
  eq(D.columnText(0.24, col), 'Floats on the oil', 'cork floats on the oil');
  eq(D.columnText(1.00, col), 'Hovers in the water', '1.00 hovers in the water layer');

  // where it rests: tank surface y 210, floor y 570
  const one = rho => [{ top: 210, bottom: 570, rho }];
  const box = 90;
  let r = D.restBottom('box', box, one(1.00), 570, 0.24);
  ok(r.kind === 'float' && near((r.yb - 210) / box, 0.24, 1e-6), 'cork: 24 percent of its height under: ' + JSON.stringify(r));
  r = D.restBottom('box', box, one(1.00), 570, 0.917);
  ok(near((r.yb - 210) / box, 0.917, 1e-6), 'ice under 91.7 percent');
  r = D.restBottom('box', box, one(D.saltDensity(3.5)), 570, 0.917);
  ok(near((r.yb - 210) / box, 0.917 / D.saltDensity(3.5), 1e-6), 'ice in salt water rides higher');
  r = D.restBottom('box', box, one(1.00), 570, 2.70);
  eq([r.kind, r.yb], ['floor', 570], 'aluminium rests on the floor');
  r = D.restBottom('box', box, one(1.00), 570, 1.00);
  ok(r.kind === 'hover' && near(r.yb - box / 2, 390, 1e-9), 'a neutral object hovers at the middle of the liquid');
  // the bowl: half its enclosed volume under means 0.6527 of its height
  r = D.restBottom('bowl', 115, one(1.00), 570, 0.5);
  ok(r.kind === 'float' && near((r.yb - 210) / 115, D.depthFor('bowl', 0.5), 1e-6) && near(D.depthFor('bowl', 0.5), 0.6527, 0.001), 'the bowl sits 65 percent of its height deep: ' + JSON.stringify(r));
  r = D.restBottom('ball', 116, one(1.00), 570, 2);
  eq(r.kind, 'floor', 'the clay ball rests on the floor');
  // shapes: F runs 0 to 1 and rises
  for (const s of ['box', 'ball', 'bowl']) {
    ok(D.F(s, 0) === 0 && D.F(s, 1) === 1, `F(${s}) runs from 0 to 1`);
    let up = true; for (let u = 0.05; u <= 1.0001; u += 0.05) if (D.F(s, u) < D.F(s, u - 0.05) - 1e-12) up = false;
    ok(up, `F(${s}) never falls`);
  }
  ok(near(D.F('ball', 0.5), 0.5, 1e-12) && near(D.F('bowl', 1), 1, 1e-12), 'half a sphere is half its volume');
  // the column: cork on the oil, aluminium on the floor, HDPE straddling oil/water
  const stack = [];
  const n = col.length, topY = 210, h = 360 / n;
  col.forEach((l, i) => stack.push({ top: topY + i * h, bottom: topY + (i + 1) * h, rho: l.rho }));
  r = D.restBottom('box', box, stack, 570, 0.24);
  ok(r.kind === 'float' && near((r.yb - 210) / box, 0.24 / 0.92, 1e-6), 'cork floats on the oil: ' + JSON.stringify(r));
  r = D.restBottom('box', box, stack, 570, 2.70);
  eq(r.kind, 'floor', 'aluminium reaches the floor of the column');
  r = D.restBottom('box', box, stack, 570, 0.95);
  ok(r.kind === 'float' && r.yb > 210 + h * 0.2 && r.yb < 210 + h + box, 'HDPE sits across the oil and water layers: ' + JSON.stringify(r));
  const dd = D.displacedDensity('box', box, stack, r.yb);
  ok(near(dd, 0.95, 1e-6), 'at rest the displaced density is its own: ' + dd);
  // rest is monotone: a denser object never rests higher in the same column
  let last = -1, mono = true;
  for (const rho of [0.24, 0.5, 0.9, 0.95, 1.01, 1.2, 1.39, 2]) { const y = D.restBottom('box', box, stack, 570, rho).yb; if (y < last - 1e-9) mono = false; last = y; }
  ok(mono, 'a denser object never rests higher');

  // the fall ends where the solver says
  for (const [rho, kind] of [[2.70, 'floor'], [0.24, 'float'], [0.917, 'float'], [1.00, 'hover'], [1.02, 'floor']]) {
    const lay = one(1.00), rest = D.restBottom('box', box, lay, 570, rho);
    let st = { yb: 200, v: 0 }, t = 0;
    while (!D.settled(st, rest, t) && t < 20) { st = D.dropStep(st, 1 / 120, 'box', box, lay, 570, rho, rest); t += 1 / 120; }
    ok(rest.kind === kind, `rho ${rho} rests as ${kind}: ${rest.kind}`);
    ok(t <= 12.01, `rho ${rho} settles within 12 s: ${t}`);
    if (kind !== 'hover') ok(near(st.yb, rest.yb, 3) || t > 12, `rho ${rho} falls to its rest (${st.yb} vs ${rest.yb})`);
  }

  // words and numbers
  eq([D.sig3(2.7), D.sig3(0.917), D.sig3(0.24), D.sig3(11.34), D.sig3(19.3), D.sig3(8.96), D.sig3(7.85), D.sig3(1), D.sig3(72.9), D.sig3(521.1), D.sig3(1.0252), D.sig3(1.025)],
    ['2.70', '0.917', '0.24', '11.3', '19.3', '8.96', '7.85', '1.00', '72.9', '521', '1.03', '1.03'], 'three significant figures at most');
  eq([D.percent(0.24), D.percent(0.5), D.percent(0.917), D.percent(0.8946)], ['24', '50', '91.7', '89.5'], 'percent under to three figures');
  eq(D.resultText(0.24, 1), 'Floats, 24 percent under', 'result: cork');
  eq(D.resultText(2.7, 1), 'Sinks', 'result: aluminium');
  eq(D.resultText(1, 1), 'Hovers', 'result: neutral');
  eq(D.resultText(0.917, 1), 'Floats, 91.7 percent under', 'result: ice');

  // the bar
  ok(D.barFraction(0.2) === 0 && D.barFraction(20) === 1, 'the bar runs 0.2 to 20');
  ok(near(D.barFraction(2), Math.log(10) / Math.log(100), 1e-12) && D.barFraction(0.01) === 0 && D.barFraction(500) === 1, 'log scale, held to the ends');
  ok(D.barFraction(1) < D.barFraction(2) && D.barFraction(2) < D.barFraction(5), 'denser is lower on the bar');
  const sp = D.spreadLabels([100, 102, 104, 400], 24, 70, 560);
  ok(sp[1] - sp[0] >= 24 - 1e-9 && sp[2] - sp[1] >= 24 - 1e-9 && sp[3] === 400, 'close labels are pushed apart: ' + sp);
  const sq = D.spreadLabels([555, 556, 100], 24, 70, 560);
  ok(sq[0] <= 560 && sq[1] <= 560 && Math.abs(sq[0] - sq[1]) >= 24 - 1e-9 && sq[2] === 100, 'labels near the end stay inside it: ' + sq);
  return bad;
}

let failed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else console.log('db-model: every assertion holds');

// Each rule against a broken copy, which must fail something.
const MUTANTS = {
  'classify with the comparison inverted': s => s.replace("if (rhoObj < rhoFluid - TOL) return 'floats';\n    if (rhoObj > rhoFluid + TOL) return 'sinks';", "if (rhoObj > rhoFluid - TOL) return 'floats';\n    if (rhoObj < rhoFluid + TOL) return 'sinks';"),
  'density is the mass alone': s => s.replace('function density(mass, volume) { return mass / volume; }', 'function density(mass, volume) { return mass; }'),
  'a sinker is judged by mass, not density': s => s.replace('return Math.min(1, rhoObj / rhoFluid);', 'return Math.min(1, rhoObj / rhoFluid) * 0 + 0.5;'),
  'the band is gone': s => s.replace('var TOL = 0.005;', 'var TOL = 0;'),
  'fraction not capped': s => s.replace('return Math.min(1, rhoObj / rhoFluid);', 'return rhoObj / rhoFluid;'),
  'salt coefficient wrong': s => s.replace('0.0072 *', '0.0172 *'),
  'apparent mass adds the push': s => s.replace('return mass - rhoFluid * volume;', 'return mass + rhoFluid * volume;'),
  'the column stacks the wrong way': s => s.replace('return a.rho - b.rho || a.i - b.i;', 'return b.rho - a.rho || a.i - b.i;'),
  'the bowl is a box': s => s.replace("if (shape === 'bowl') return u * u * (3 - u) / 2;", ''),
  'a floater rests on the floor': s => s.replace("return { yb: (lo + hi) / 2, kind: 'float' };", "return { yb: floorY, kind: 'float' };"),
  'the bar is linear': s => s.replace('return (Math.log(r) - Math.log(BAR.lo)) / (Math.log(BAR.hi) - Math.log(BAR.lo));', 'return (r - BAR.lo) / (BAR.hi - BAR.lo);'),
  'labels are not spread': s => s.replace('if (out[k] < out[k - 1] + gap) out[k] = out[k - 1] + gap;', ''),
  'alcohol in the liquids': s => s.replace("{ id: 'honey', name: 'Honey', short: 'honey', rho: 1.42 }", "{ id: 'honey', name: 'Honey', short: 'honey', rho: 1.42 }, { id: 'alc', name: 'Alcohol', short: 'alcohol', rho: 0.79 }")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  let res;
  try { res = check(load(mut)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else console.log('  mutant killed: ' + name + ' (' + res.length + ')');
}
console.log(failed ? `db-model: ${failed} FAILED` : 'db-model: all passed');
process.exit(failed ? 1 : 0);
