// ss-model.test.mjs — ScaleModel (Tools/solar-system-scale/ss-model.js), 128 Solar System Scale (S14, AI-199).
// The spec's "Done when", with S = 24.0 cm: distances in metres Mercury 9.98, Venus 18.64, Earth 25.78, Mars 39.29,
// Jupiter 134.1, Saturn 245.9, Uranus 494.7, Neptune 775.2 (+/- 0.1); diameters in cm Earth 0.2196, Jupiter 2.409,
// Neptune 0.849, Mercury 0.0841; the Moon at 6.62 cm; Kepler P^2/a^3 within 0.5 percent of 1; orbital speeds within
// 2 percent of 47.4, 35.0, 29.8, 24.1, 13.1, 9.7, 6.8, 5.4 km/s; compressedRadius(30.07) = 270; 775.2 m at a 0.75 m
// pace is 1,034 paces +/- 1. Then the grapefruit, the words for lengths, the label spreader, and two mutants.
//   node Tools/solar-system-scale/test/ss-model.test.mjs   (npm run test:solar-scale)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/solar-system-scale/ss-model.js'), 'utf8');
const CONTENT = fs.readFileSync(path.join(site, 'Tools/solar-system-scale/ss-content.js'), 'utf8');

function load(mutate, file = SRC, name = 'ScaleModel') {
  let src = file;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx[name];
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const S = 24;

  const dist = { mercury: 9.98, venus: 18.64, earth: 25.78, mars: 39.29, jupiter: 134.1, saturn: 245.9, uranus: 494.7, neptune: 775.2 };
  for (const [id, m] of Object.entries(dist)) ok(near(M.distanceM(id, S), m, 0.1), `${id} is ${m} m (got ${M.distanceM(id, S)})`);
  const dia = { earth: 0.2196, jupiter: 2.409, neptune: 0.849, mercury: 0.0841 };
  for (const [id, cm] of Object.entries(dia)) ok(near(M.diameterCm(id, S), cm, 0.001), `${id} is ${cm} cm across (got ${M.diameterCm(id, S)})`);
  ok(near(M.moonModel(S).distanceCm, 6.62, 0.01), 'the Moon is 6.62 cm from Earth');
  ok(near(M.moonModel(S).diameterCm, 0.0599, 0.001), 'the Moon is 0.6 mm across');
  ok(near(M.mPerAU(S), 25.78, 0.01), '1 AU is 25.78 m');
  ok(near(M.sunsAcrossToEarth(), 107.4, 0.1) && near(M.earthsAcrossSun(), 109.3, 0.1), 'Earth is 107 Sun-widths away; the Sun is 109 Earths across');

  // grapefruit: Earth 1.0 mm, 11.8 m
  eq(M.lineFor('earth', 11), 'Earth: 1.0 mm, 11.8 m away', 'grapefruit Earth line');
  eq(M.lineFor('earth', 24), 'Earth: 2.2 mm, 25.8 m away', 'basketball Earth line');

  M.IDS.forEach(id => ok(near(M.keplerRatio(id), 1, 0.005), `Kepler P^2/a^3 for ${id} within 0.5% (got ${M.keplerRatio(id)})`));
  const v = [47.4, 35.0, 29.8, 24.1, 13.1, 9.7, 6.8, 5.4];
  M.IDS.forEach((id, i) => ok(near(M.orbitSpeed(id) / v[i], 1, 0.02), `${id} speed within 2% of ${v[i]} (got ${M.orbitSpeed(id)})`));

  eq(M.compressedRadius(30.07), 270, 'compressedRadius(30.07) = 270');
  ok(near(M.compressedRadius(1), 49.24, 0.01) && near(M.compressedRadius(0.387), 30.63, 0.01), 'compressedRadius(1) = 49.2 px: square-root spacing');
  ok(near(M.scaleRadius(30.07, false), 270.63, 0.01) && M.scaleRadius(1.524, false) < 14 && M.scaleRadius(2, true) === 270, 'scale layout: 9 px per AU, Mars within 14 px, 2 AU zoom is 270 px');
  ok(near(M.paces(775.2, 0.75), 1034, 1), '775.2 m at 0.75 m is 1,034 paces');

  // words
  eq([M.sizeText(0.2196), M.sizeText(2.409), M.sizeText(0.0599), M.sizeText(0.0841), M.sizeText(24), M.sizeText(200)], ['2.2 mm', '2.4 cm', '0.60 mm', '0.84 mm', '24.0 cm', '2.00 m'], 'sizeText');
  eq([M.distanceText(25.78), M.distanceText(0.0662), M.distanceText(775.2), M.distanceText(6460)], ['25.8 m', '6.6 cm', '775.2 m', '6.46 km'], 'distanceText');
  eq([M.pacesText(1033.6), M.pacesText(1)], ['1,034 paces', '1 pace'], 'pacesText');

  // orbits: a planet is back where it began after one period; Mercury is 4.15 laps when Earth does one
  ok(near(M.angleAt('earth', 1), M.angleAt('earth', 0), 1e-9) && near(M.angleAt('mercury', 0.2408), M.angleAt('mercury', 0), 1e-9), 'one period later a planet is where it began');
  ok(M.IDS.every(id => { const a = M.angleAt(id, 3.7); return a >= 0 && a < 360; }), 'angles stay in 0..360');
  ok(near(M.planet('earth').start, 150, 0) && M.PLANETS.length === 8, 'eight planets, no Pluto');
  ok(!M.PLANETS.some(p => /pluto/i.test(p.name)), 'Pluto is not in the eight');

  // sizes on the readable view
  ok(M.IDS.every(id => M.enlargedRadius(id) >= 3.5) && near(M.trueRadiusRaw('earth'), 20 * 12742 / 1392700, 1e-12) && M.trueRadius('earth') === 1.5, 'true radii: Earth is under a pixel and is drawn 1.5 px');

  // weight and jumping (NASA Planetary Fact Sheet values)
  const gs = { mercury: 3.70, venus: 8.87, earth: 9.81, mars: 3.71, jupiter: 24.79, saturn: 10.44, uranus: 8.87, neptune: 11.15 };
  for (const [id, g] of Object.entries(gs)) eq(M.planet(id).g, g, `${id} g is ${g}`);
  eq(M.MOON_G, 1.62, 'the Moon g is 1.62');
  eq(M.EARTH_G, 9.81, 'Earth g is 9.81');
  ok(near(M.weight(50, 9.81), 490.5, 1e-9) && near(M.weight(50, M.planet('jupiter').g), 1239.5, 1e-9), '50 kg weighs 490.5 N on Earth, 1239.5 N on Jupiter');
  ok(near(M.scaleKg(50, 9.81), 50, 1e-9) && near(M.scaleKg(50, M.planet('jupiter').g), 126.35, 0.01) && near(M.scaleKg(50, M.MOON_G), 8.257, 0.001), 'a scale reads 50 kg on Earth, 126.4 kg on Jupiter, 8.3 kg on the Moon');
  ok(near(M.jump(0.5, 9.81), 0.5, 1e-12) && near(M.jump(0.5, M.MOON_G), 3.0278, 0.001) && near(M.jump(0.5, M.planet('jupiter').g), 0.1979, 0.001), 'a 0.5 m Earth jump is 3.03 m on the Moon, 0.20 m on Jupiter');
  ok(M.weight(0, 9.81) === 0 && M.jump(0, 1.62) === 0, 'nothing weighs nothing and does not jump');

  // the label spreader: nothing overlaps, order kept
  const boxes = [0, 1, 2, 3, 4].map(i => ({ x: 100, y: 50 + i * 4, w: 80, h: 24 }));
  const out = M.spreadLabels(boxes);
  let clash = false;
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const a = out[i], b = out[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) clash = true;
  }
  ok(!clash, 'spreadLabels leaves no two labels overlapping');
  eq(out.map(o => o.x), boxes.map(b => b.x), 'spreadLabels keeps every x');
  ok(out.every((o, i) => o.y >= boxes[i].y), 'spreadLabels only moves labels down');
  return bad;
}

let failed = 0;
const base = check(load());
if (base.length) { failed++; console.log('FAIL (the real file):'); base.forEach(b => console.log('  ' + b)); } else console.log('ok   the real ScaleModel passes every rule');

const mutants = {
  'diameter used as radius': s => s.replace('function diameterCm(id, S) { return modelCm(need(id).d, S); }', 'function diameterCm(id, S) { return modelCm(need(id).d / 2, S); }'),
  'km taken as miles': s => s.replace('var AU_KM = 149597871;', 'var AU_KM = 149597871 * 0.621371;'),
  'speed from the wrong period': s => s.replace('(p.P * YEAR_S)', '(p.P * 365 * 86400 * 2)'),
  'compression not a square root': s => s.replace('COMPRESS_PX * Math.sqrt(a / NEPTUNE_AU)', 'COMPRESS_PX * (a / NEPTUNE_AU)'),
  'Neptune period wrong': s => s.replace('P: 164.8', 'P: 148.8'),
  'Jupiter g typed as Saturn\'s': s => s.replace('g: 24.79', 'g: 10.44'),
  'Moon g as Earth\'s sixth taken twice': s => s.replace('MOON_G = 1.62', 'MOON_G = 0.27'),
  'jump multiplied by g': s => s.replace('h0 * EARTH_G / g', 'h0 * g / EARTH_G'),
  'weight divided by g': s => s.replace('return kg * g; }', 'return kg / g; }'),
  'scale reading in newtons': s => s.replace('kg * g / EARTH_G', 'kg * g'),
  'labels not spread': s => s.replace('it.y = hit.y + hit.h + 1;', 'break;'),
  'Pluto added': s => s.replace("{ id: 'neptune'", "{ id: 'pluto', name: 'Pluto', a: 39.5, d: 2376, P: 248, start: 10 }, { id: 'neptune'")
};
for (const [name, mut] of Object.entries(mutants)) {
  const r = check(load(mut));
  if (!r.length) { failed++; console.log(`FAIL mutant survived: ${name}`); } else console.log(`ok   mutant "${name}" fails ${r.length} rule(s)`);
}

// the content file: every predict has three choices and one answer that is a choice; the numbers in the words match the model
const C = load(null, CONTENT, 'ScaleContent');
const M = load();
const cbad = [];
C.PREDICTS.forEach(p => {
  if (p.choices.length !== 3 || !p.choices.some(c => c.id === p.answer)) cbad.push(`${p.id}: three choices and the answer among them`);
  if (!p.explain || p.explain.length < 40) cbad.push(`${p.id}: has an explanation`);
});
if (!/2\.2 mm/.test(C.PREDICTS[0].explain) || !/25\.8 m/.test(C.PREDICTS[1].explain)) cbad.push('the explanations quote 2.2 mm and 25.8 m');
if (M.sizeText(M.diameterCm('earth', 24)) !== '2.2 mm' || M.distanceText(M.distanceM('earth', 24)) !== '25.8 m') cbad.push('the model gives the quoted numbers');
if (!/48 km\/s/.test(C.PREDICTS[2].explain) || Math.round(M.orbitSpeed('mercury')) !== 48) cbad.push('Mercury is about 48 km/s in the words; the circle gives 48');
if (cbad.length) { failed++; console.log('FAIL (content):'); cbad.forEach(b => console.log('  ' + b)); } else console.log('ok   the content agrees with the model');

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
