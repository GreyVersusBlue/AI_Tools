// pb-model.test.mjs — PlatesModel (Tools/plate-boundaries/pb-model.js), 127 Plate Boundaries (S12, AI-198).
// The spec's "Done when": km(2.5, 10) = 250; km(5, 100) = 5000; km(7, 1) = 70; arcDistance(35) = 142.8 +/- 0.1;
// arcDistance(45) = 100; arcDistance(60) = 57.7 +/- 0.1; arcDistance(20) = 274.7 +/- 0.1;
// slabDepth(142.8, 35) = 100 +/- 0.2; maxReach(35) = 999.7 +/- 0.5; depths 50, 150 and 500 are shallow,
// intermediate and deep. Then the rest of the rules (the slab, the arc's start, the collision, the
// divergent crust age, the transform offset, the landform lists, the words), and each rule run against a
// deliberately broken copy of the file, which must fail it.
//   node Tools/plate-boundaries/test/pb-model.test.mjs   (npm run test:plate-boundaries)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/plate-boundaries/pb-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.PlatesModel;
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(P) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // distance: 1 cm a year is 10 km per million years
  eq([P.km(2.5, 10), P.km(5, 100), P.km(7, 1)], [250, 5000, 70], 'km(2.5, 10), km(5, 100), km(7, 1)');
  eq(P.km(0.5, 0), 0, 'no time, no distance');

  // the arc and the slab
  ok(near(P.arcDistance(35), 142.8, 0.1), 'arcDistance(35) = 142.8: ' + P.arcDistance(35));
  ok(near(P.arcDistance(45), 100, 1e-9), 'arcDistance(45) = 100: ' + P.arcDistance(45));
  ok(near(P.arcDistance(60), 57.7, 0.1), 'arcDistance(60) = 57.7: ' + P.arcDistance(60));
  ok(near(P.arcDistance(20), 274.7, 0.1), 'arcDistance(20) = 274.7: ' + P.arcDistance(20));
  ok(near(P.slabDepth(142.8, 35), 100, 0.2), 'slabDepth(142.8, 35) = 100: ' + P.slabDepth(142.8, 35));
  ok(near(P.slabDepth(P.arcDistance(50), 50), 100, 1e-9), 'the arc is where the slab is 100 km down at any dip');
  ok(near(P.maxReach(35), 999.7, 0.5), 'maxReach(35) = 999.7: ' + P.maxReach(35));
  ok(near(P.slabDepth(P.maxReach(25), 25), 700, 1e-9), 'the slab is 700 km down at its maximum reach');
  eq([P.depthBand(50), P.depthBand(150), P.depthBand(500)], ['shallow', 'intermediate', 'deep'], 'depth bands 50, 150, 500');
  eq([P.depthBand(0), P.depthBand(70), P.depthBand(70.1), P.depthBand(300), P.depthBand(300.1), P.depthBand(700)],
    ['shallow', 'shallow', 'intermediate', 'intermediate', 'deep', 'deep'], 'depth band edges at 70 and 300 km');
  ok(P.arcDistance(20) > P.arcDistance(35) && P.arcDistance(35) > P.arcDistance(60), 'a shallower dive puts the arc farther back');

  // the slab's length and tip
  const tip = P.slabTip('oc-conv', 7, 5, 35);          // 350 km along the dip
  ok(near(tip.length, 350, 1e-9) && near(tip.x, 350 * Math.cos(35 * Math.PI / 180), 1e-9) && near(tip.depth, 350 * Math.sin(35 * Math.PI / 180), 1e-9),
    'the slab tip at 5 Myr: ' + JSON.stringify(tip));
  ok(near(P.slabTip('oc-conv', 10, 50, 35).depth, 700, 1e-6), 'the slab is drawn no deeper than 700 km: ' + P.slabTip('oc-conv', 10, 50, 35).depth);
  ok(near(P.slabLength('cc-conv', 4.5, 50, 35), 800, 1e-9), 'a collision slab is the ocean strip, 800 km');
  ok(P.slabLength('oc-conv', 7, 0, 35) === 0, 'no slab at time zero');

  // when the volcanoes come
  ok(near(P.arcStartMyr(7, 35), 3.0, 0.1), 'arc volcanoes at about 3 Myr (7 cm/yr, 35 degrees): ' + P.arcStartMyr(7, 35));
  ok(P.arcStartMyr(2, 35) > P.arcStartMyr(7, 35), 'a slower plate takes longer to reach 100 km');
  ok(P.arcStartMyr(7, 20) > P.arcStartMyr(7, 60), 'a shallow dive takes longer to reach 100 km down');
  eq([P.arcPresent('oc-conv', 7, 2.9, 35), P.arcPresent('oc-conv', 7, 3, 35), P.arcPresent('oc-conv', 7, 30, 35)], [false, true, true], 'the arc appears at its start time');
  eq([P.arcPresent('o-div', 2.5, 30, 35), P.arcPresent('transform', 3.5, 30, 35)], [false, false], 'no arc at a divergent or a transform boundary');
  ok(P.arcGrowth(7, 2.9, 35) === 0 && P.arcGrowth(7, 30, 35) === 1, 'the arc grows from nothing to full');

  // the collision
  ok(near(P.collisionStartMyr(4.5), 17.78, 0.01), 'India meets Eurasia after 17.8 Myr: ' + P.collisionStartMyr(4.5));
  eq([P.collided(4.5, 17), P.collided(4.5, 18), P.gapKm(4.5, 10)], [false, true, 350], 'collided before and after; 350 km of ocean left at 10 Myr');
  eq(P.gapKm(4.5, 40), 0, 'the gap never goes negative');
  ok(P.mountainKm(4.5, 17) === 0 && P.mountainKm(4.5, 50) > 6 && P.mountainKm(4.5, 100) === 8, 'mountains rise only after the collision, to 8 km');
  ok(near(P.crustKm(4.5, 0), 35, 1e-9) && near(P.crustKm(4.5, 100), 70, 1e-9), 'the crust thickens from 35 km to 70 km');
  eq(P.arcPresent('cc-conv', 4.5, 30, 35), false, 'the arc is gone once the continents meet');
  eq(P.arcPresent('cc-conv', 4.5, 10, 35), true, 'the arc is there while the ocean is closing');

  // divergence and transform
  ok(near(P.newCrustKm(2.5, 10), 250, 1e-9), 'new crust at 2.5 cm/yr, 10 Myr: 250 km in all');
  ok(near(P.crustAgeAt(125, 2.5), 10, 1e-9), 'crust 125 km from the axis at a full rate of 2.5 is 10 Myr old: each side moves at half the rate');
  ok(near(P.distAtAge(10, 2.5), 125, 1e-9), 'distAtAge undoes crustAgeAt');
  ok(near(P.offsetKm(3.5, 10), 350, 1e-9), 'transform offset: 3.5 cm/yr for 10 Myr is 350 km');
  ok(P.riftDepth(0) === 0 && P.riftDepth(30) === 1, 'the rift valley deepens from nothing to full');
  ok(near(P.trenchDepthKm('oc-conv', 30), 8, 1e-9) && near(P.trenchDepthKm('oo-conv', 30), 10, 1e-9) && P.trenchDepthKm('oc-conv', 0) === 0 && P.trenchDepthKm('o-div', 30) === 0,
    'the trench is 8 km (ocean-continent) or 10 km (ocean-ocean) deep and only at convergent boundaries');

  // the six boundaries and their real rates
  eq(P.BOUNDARIES.map(b => [b.id, b.rate]), [['oc-conv', 7], ['oo-conv', 8], ['cc-conv', 4.5], ['o-div', 2.5], ['c-div', 0.7], ['transform', 3.5]], 'six boundaries at their rates');
  ok(P.BOUNDARIES.every(b => b.rate >= P.RATE.min && b.rate <= P.RATE.max && b.example && b.rateNote && b.does && b.label), 'every boundary has a rate in range, a note, an example and a sentence');
  ok(P.RATE.min === 0.5 && P.RATE.max === 10 && P.TIME.max === 50 && P.DIP.min === 20 && P.DIP.max === 70 && P.DIP.value === 35, 'the ranges');
  ok(P.isSubduction('cc-conv') && !P.isSubduction('transform') && P.isBoundary('o-div') && !P.isBoundary('x') && !P.isBoundary('toString'), 'isSubduction and isBoundary');

  // what is present at 30 Myr at each boundary's own rate
  const ids = (id, t, dip) => P.landforms(id, t, P.boundary(id).rate, dip || 35).map(l => l.id);
  eq(ids('oc-conv', 30), ['trench', 'slab', 'arc', 'quakes'], 'ocean-continent at 30 Myr');
  eq(ids('oo-conv', 30), ['trench', 'slab', 'arc', 'quakes'], 'ocean-ocean at 30 Myr');
  eq(ids('cc-conv', 30), ['mountains', 'root', 'quakes'], 'continent-continent at 30 Myr');
  eq(ids('cc-conv', 10), ['trench', 'slab', 'arc', 'closing', 'quakes'], 'continent-continent at 10 Myr: still closing');
  eq(ids('o-div', 30), ['ridge', 'rift', 'newcrust', 'quakes'], 'ocean divergent at 30 Myr');
  eq(ids('c-div', 30), ['rift', 'faults', 'volcanoes', 'quakes'], 'continental rift at 30 Myr');
  eq(ids('transform', 30), ['fault', 'offset', 'quakes'], 'transform at 30 Myr');
  eq(ids('oc-conv', 0), [], 'nothing at time zero');
  eq(ids('oc-conv', 2), ['trench', 'slab', 'quakes'], 'no volcanoes at 2 Myr');
  ok(P.landforms('oo-conv', 30, 8, 35).find(l => l.id === 'arc').label === 'Island arc' && P.landforms('oc-conv', 30, 7, 35).find(l => l.id === 'arc').label === 'Volcanic arc', 'island arc against volcanic arc');
  ok(!ids('transform', 30).includes('volcanoes') && !ids('cc-conv', 30).includes('volcanoes'), 'no volcanoes at a transform or a collision');

  // the quake sample
  const q = P.quakeSample(100), q2 = P.quakeSample(100);
  eq(q, q2, 'the quake sample is the same every time');
  ok(q.every(p => p.u >= 0 && p.u < 1 && p.v >= 0 && p.v < 1), 'sample points inside 0 to 1');
  ok(q.filter(p => p.u < 0.25).length > q.filter(p => p.u >= 0.75).length, 'thicker at the shallow end');
  ok(new Set(q.map(p => p.u.toFixed(6))).size === 100, 'no two points alike');

  // the words
  const s30 = P.sentence('oc-conv', 30, 7, 35);
  ok(/2,100 km/.test(s30) && /142\.8 km from the trench/.test(s30) && /volcanic arc/.test(s30), 'the ocean-continent sentence: ' + s30);
  ok(/volcanoes start once the sinking plate is about 100 km down, at about 3 million years/.test(P.sentence('oc-conv', 1, 7, 35)), 'before the arc: ' + P.sentence('oc-conv', 1, 7, 35));
  ok(/island/.test(P.sentence('oo-conv', 30, 8, 35)), 'the ocean-ocean sentence says island');
  ok(/mountains rise/.test(P.sentence('cc-conv', 30, 4.5, 35)) && /still being pulled down/.test(P.sentence('cc-conv', 10, 4.5, 35)), 'the collision sentences');
  ok(/1,250 km/.test(P.sentence('o-div', 50, 2.5, 35)), 'the divergent sentence: ' + P.sentence('o-div', 50, 2.5, 35));
  ok(/1,050 km/.test(P.sentence('transform', 30, 3.5, 35)) && /almost no volcanoes/.test(P.sentence('transform', 30, 3.5, 35)), 'the transform sentence');
  ok(/Time zero/.test(P.sentence('oc-conv', 0, 7, 35)), 'time zero sentence');
  ok(P.pace(0.7) === 'Slower than fingernails grow.' && P.pace(4) === 'About as fast as fingernails grow.' && P.pace(8) === 'A little faster than fingernails grow.' && P.pace(10) === '', 'the fingernail line by rate');
  ok(P.fingernail(9.5) && !P.fingernail(10), 'the fingernail line only under 10 cm a year');
  ok(/1 million years/.test(P.sentence('transform', 1, 3.5, 35)), 'always million years');
  const said = P.BOUNDARIES.map(b => P.sentence(b.id, 30, b.rate, 35) + b.example + b.does).join(' ');
  ok(!/hot ?spot|plume/i.test(said), 'no hot spot in any sentence (the spec says do not)');
  ok(!/(continental crust|continent) (is |are )?(subduct|sinks? )/i.test(said), 'no sentence has continental crust subducting');
  return bad;
}

let failed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else console.log('  pb-model: every rule holds');

// each rule against a deliberately broken copy
const MUTANTS = [
  ['km without the 10', s => s.replace('return rate * 10 * myr;', 'return rate * myr;')],
  ['arcDistance with sin', s => s.replace('ARC_DEPTH_KM / Math.tan(dip * RAD); }\n  function maxReach', 'ARC_DEPTH_KM / Math.sin(dip * RAD); }\n  function maxReach')],
  ['slabDepth with sin', s => s.replace('return xKm * Math.tan(dip * RAD);', 'return xKm * Math.sin(dip * RAD);')],
  ['maxReach to 600', s => s.replace('var ARC_DEPTH_KM = 100, MAX_DEPTH_KM = 700', 'var ARC_DEPTH_KM = 100, MAX_DEPTH_KM = 600')],
  ['bands closed at the wrong edge', s => s.replace("depthKm <= SHALLOW_KM ? 'shallow' : depthKm <= INTERMEDIATE_KM ? 'intermediate' : 'deep'", "depthKm < 50 ? 'shallow' : depthKm <= INTERMEDIATE_KM ? 'intermediate' : 'deep'")],
  ['no lag before the arc', s => s.replace('ARC_LAG_MYR = 0.5', 'ARC_LAG_MYR = 0')],
  ['crust age at the full rate', s => s.replace('distKm / (rate * 5)', 'distKm / (rate * 10)')],
  ['the arc survives a collision', s => s.replace("if (id === 'cc-conv' && collided(rate, myr)) return false;", '')],
  ['the collision slab is not capped', s => s.replace("if (id === 'cc-conv') s = Math.min(s, GAP_KM);", '')],
  ['volcanoes at a transform', s => s.replace("out.push({ id: 'fault', label: 'Transform fault' }", "out.push({ id: 'volcanoes', label: 'Volcanoes' }, { id: 'fault', label: 'Transform fault' }")],
  ['a random quake sample', s => s.replace('var u = (0.5 + (i + 1) * 0.7548776662466927) % 1;', 'var u = Math.random();')],
  ['the slab is not stopped at 700 km', s => s.replace('return Math.min(s, slabMax(dip));', 'return s;')]
];
for (const [name, mut] of MUTANTS) {
  const r = check(load(mut));
  if (!r.length) { failed++; console.log('  FAIL mutant not caught: ' + name); }
  else console.log('  mutant caught: ' + name);
}
if (failed) { console.log(`\n${failed} failure(s)`); process.exit(1); }
console.log('\nPlatesModel: all rules hold and every mutant is caught');
