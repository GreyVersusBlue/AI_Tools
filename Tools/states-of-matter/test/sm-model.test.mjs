// sm-model.test.mjs — StatesModel (Tools/states-of-matter/sm-model.js), 139 States of Matter (S04, AI-233).
// The spec's "Done when" for the model, for 1 g of water: stateAt(0).T = -20; stateAt(20.9).T = -10; stateAt(41.8) is
// 0 C, solid, fMelt 0; stateAt(208.8) is 0 C melting with fMelt 0.5; stateAt(375.8) is 0 C liquid; stateAt(584.8).T = 50;
// stateAt(793.8).T = 100; stateAt(1923.8) is 100 C with fBoil 0.5; stateAt(3094).T = 120; the boiling plateau is
// 2260/334 = 6.77 +/- 0.01 times the melting plateau; a negative Q clamps with the note; a mystery substance melting at
// 60 and boiling at 140 has its plateaus at exactly those temperatures. Then the heater, the next change of state, the
// curve's corners, Kelvin, the speed ratio and the words. Then each rule is run against a deliberately broken copy of
// the file (the spec's two mutants and more), which must fail it.
//   node Tools/states-of-matter/test/sm-model.test.mjs   (npm run test:states-of-matter)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/states-of-matter/sm-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.StatesModel;
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const W = M.water();
  const at = q => M.stateAt(q, W);
  const T = q => at(q).T;

  // the constants, as the spec gives them
  eq([W.cS, W.cL, W.cG, W.Lf, W.Lv, W.Tm, W.Tb], [2.09, 4.18, 2.01, 334, 2260, 0, 100], 'water: 2.09, 4.18, 2.01 J/g per C, 334 and 2260 J/g, 0 and 100 C');
  eq(M.PMAX, 100, 'the heater is 100 J/s at full power');
  const b = M.breakpoints(W);
  eq([b.Q1, b.Q2, b.Q3, b.Q4, b.QMAX], [41.8, 375.8, 793.8, 3053.8, 3094], 'water breakpoints 41.8, 375.8, 793.8, 3053.8, 3094.0');
  eq([b.T0, b.Tend], [-20, 120], 'water runs from -20 C to 120 C');

  // the spec's points
  ok(near(T(0), -20, 1e-9), 'stateAt(0).T = -20');
  ok(near(T(20.9), -10, 1e-9), 'stateAt(20.9).T = -10');
  { const s = at(41.8); ok(near(s.T, 0, 1e-9) && s.phase === 'solid' && s.fMelt === 0, 'stateAt(41.8) is 0 C, solid, fMelt 0: ' + JSON.stringify(s)); }
  { const s = at(208.8); ok(near(s.T, 0, 1e-9) && s.phase === 'melting' && near(s.fMelt, 0.5, 1e-9) && s.fBoil === 0, 'stateAt(208.8) is 0 C melting, fMelt 0.5: ' + JSON.stringify(s)); }
  { const s = at(375.8); ok(near(s.T, 0, 1e-9) && s.phase === 'liquid' && s.fMelt === 1, 'stateAt(375.8) is 0 C liquid: ' + JSON.stringify(s)); }
  ok(near(T(584.8), 50, 1e-9), 'stateAt(584.8).T = 50');
  { const s = at(793.8); ok(near(s.T, 100, 1e-9) && s.phase === 'liquid' && s.fBoil === 0, 'stateAt(793.8) is 100 C, still liquid: ' + JSON.stringify(s)); }
  { const s = at(1923.8); ok(near(s.T, 100, 1e-9) && s.phase === 'boiling' && near(s.fBoil, 0.5, 1e-9) && s.fMelt === 1, 'stateAt(1923.8) is 100 C boiling, fBoil 0.5: ' + JSON.stringify(s)); }
  { const s = at(3053.8); ok(s.phase === 'gas' && s.fBoil === 1 && near(s.T, 100, 1e-9), 'stateAt(3053.8) is gas at 100 C: ' + JSON.stringify(s)); }
  { const s = at(3094); ok(near(s.T, 120, 1e-9) && s.phase === 'gas' && s.limit === null, 'stateAt(3094).T = 120, gas, no limit note at the end itself: ' + JSON.stringify(s)); }
  ok(near(T(459.4), 20, 1e-9), 'stateAt(459.4).T = 20 (375.8 + 4.18 x 20; the spec\'s preset says 460.0, which is 20.1 C)');
  ok(near(T(3073.9), 110, 1e-9), 'stateAt(3073.9).T = 110 (steam warms at 1/2.01 C per J)');

  // the presets (AI-278): each one's T and phase are what the model gives at its Q, and its words say the same numbers
  eq(M.PRESETS.map(p => p.id), ['ice', 'melting', 'liquid', 'boiling', 'steam', 'mystery', 'cooling'], 'the seven presets, in the spec\'s order');
  M.PRESETS.forEach(p => {
    const sub = p.substance === 'mystery' ? M.mystery(60, 140) : W, s = M.stateAt(p.Q, sub);
    ok(s.limit === null && s.Q === p.Q, `preset ${p.id}: Q ${p.Q} is on the curve, not clamped`);
    ok(s.phase === p.phase, `preset ${p.id}: the model's state at Q ${p.Q} is ${p.phase} (got ${s.phase})`);
    if (p.T !== null) ok(near(s.T, p.T, 1e-9), `preset ${p.id}: the model's temperature at Q ${p.Q} is ${p.T} C (got ${s.T})`);
    /* (the mystery preset's "20 °C below" is a difference, not a temperature; it has none of its own) */
    const temps = p.T === null ? [] : (p.label + ' ' + p.say).match(/−?\d+(?=\s°C)/g) || [];
    temps.forEach(t => ok(Number(t.replace('−', '-')) === p.T || (p.id === 'melting' && t === '0') || (p.id === 'boiling' && t === '100'), `preset ${p.id}: "${t} °C" in its words is its temperature`));
    const joules = (p.say.match(/[\d.]+(?= J per gram)/g) || []).map(Number);
    joules.forEach(j => ok(j === p.Q, `preset ${p.id}: "${j} J per gram" in its words is its Q`));
    ok(M.presetById(p.id) === p, `presetById(${p.id})`);
  });
  ok(near(M.presetById('melting').Q, (b.Q1 + b.Q2) / 2, 1e-9) && near(M.stateAt(208.8, W).fMelt, 0.5, 1e-9), 'Melting is the middle of the melting plateau, half melted');
  ok(near(M.presetById('boiling').Q, (b.Q3 + b.Q4) / 2, 1e-9) && near(M.stateAt(1923.8, W).fBoil, 0.5, 1e-9), 'Boiling is the middle of the boiling plateau, half boiled');
  ok(M.presetById('liquid').Q === M.qForTemp(20, W), 'Liquid water at 20 C is qForTemp(20) = 459.4');
  ok(M.presetById('steam').Q === b.QMAX && M.presetById('cooling').Q === b.QMAX && M.presetById('cooling').heater === -50, 'Steam and Cooling steam start at the end of the curve; cooling with the heater at -50 percent');
  ok(M.presetById('ice').Q === 0 && M.presetById('mystery').Q === 0, 'Ice and the mystery substance start at the start');
  ok(M.presetById('nope') === null, 'presetById of an unknown id is null');

  // the plateaus
  const meltLen = b.Q2 - b.Q1, boilLen = b.Q4 - b.Q3;
  ok(near(boilLen / meltLen, 6.77, 0.01), 'boiling plateau / melting plateau = 2260/334 = 6.77 +/- 0.01 (got ' + (boilLen / meltLen).toFixed(4) + ')');
  ok(near(meltLen, 334, 1e-9) && near(boilLen, 2260, 1e-9), 'the plateaus are Lf and Lv long');
  // flat means flat: every Q on a plateau gives exactly the plateau temperature; off one, T rises with Q
  let flat = true, rising = true, prev = -Infinity;
  for (let q = 0; q <= 3094; q += 0.7) {
    const s = at(q);
    if ((s.phase === 'melting' && s.T !== 0) || (s.phase === 'boiling' && s.T !== 100)) flat = false;
    if (s.T < prev - 1e-9) rising = false;
    prev = s.T;
  }
  ok(flat, 'every Q on the melting plateau is 0 C and on the boiling plateau 100 C');
  ok(rising, 'temperature never falls as energy is added');
  // fractions move only on their own plateau, 0 to 1
  ok(near(at(41.8 + 334 * 0.25).fMelt, 0.25, 1e-9) && near(at(793.8 + 2260 * 0.8).fBoil, 0.8, 1e-9), 'fMelt and fBoil are the share of the plateau crossed');
  ok(at(30).fMelt === 0 && at(30).fBoil === 0 && at(500).fMelt === 1 && at(500).fBoil === 0, 'fMelt 0 before melting, 1 after; fBoil 0 before boiling');

  // the clamp and its note
  { const s = at(-50); ok(s.Q === 0 && near(s.T, -20, 1e-9) && s.phase === 'solid' && s.limit === 'cold', 'negative Q clamps to 0 with the note: ' + JSON.stringify(s)); }
  { const s = at(5000); ok(s.Q === 3094 && near(s.T, 120, 1e-9) && s.limit === 'hot', 'Q past 3094 clamps with the note: ' + JSON.stringify(s)); }
  eq(at(10).limit, null, 'no note inside the range');
  eq(M.clampQ(-3, W), 0, 'clampQ(-3) = 0');
  eq(M.clampQ(4000, W), 3094, 'clampQ(4000) = 3094');
  eq(M.clampQ('x', W), 0, 'clampQ of nonsense is 0');

  // the mystery substance
  const X = M.mystery(60, 140);
  const xb = M.breakpoints(X);
  eq([X.cS, X.cL, X.cG, X.Lf, X.Lv], [2, 2, 2, 200, 1000], 'mystery: all specific heats 2.0, Lf 200, Lv 1000');
  eq([xb.T0, xb.Q1, xb.Q2, xb.Q3, xb.Q4, xb.QMAX, xb.Tend], [40, 40, 240, 400, 1400, 1440, 160], 'mystery 60/140 breakpoints');
  ok(M.stateAt((xb.Q1 + xb.Q2) / 2, X).T === 60 && M.stateAt((xb.Q1 + xb.Q2) / 2, X).phase === 'melting', 'mystery 60/140 melts at exactly 60 C');
  ok(M.stateAt((xb.Q3 + xb.Q4) / 2, X).T === 140 && M.stateAt((xb.Q3 + xb.Q4) / 2, X).phase === 'boiling', 'mystery 60/140 boils at exactly 140 C');
  let xflat = true;
  for (let q = 0; q <= xb.QMAX; q += 1.3) {
    const s = M.stateAt(q, X);
    if ((s.phase === 'melting' && s.T !== 60) || (s.phase === 'boiling' && s.T !== 140)) xflat = false;
  }
  ok(xflat, 'every mystery plateau point is at 60 or 140 C');
  eq([M.mystery(5, 12).Tm, M.mystery(5, 12).Tb], [10, 30], 'mystery: melting held to 10, boiling to at least 20 above it');
  eq([M.mystery(200, 900).Tm, M.mystery(200, 900).Tb], [150, 300], 'mystery: melting held to 150, boiling to 300');
  eq([M.mystery(64, 147).Tm, M.mystery(64, 147).Tb], [60, 150], 'mystery: snapped to steps of 10');
  eq([M.mystery(NaN, 'x').Tm, M.mystery(NaN, 'x').Tb], [60, 140], 'mystery: nonsense gives the defaults');
  eq(M.mystery(150, 150).Tb, 170, 'mystery: boiling at least 20 above melting even at the top');

  // the mystery substance's margins (AI-297): not a fixed 20, so the start and the end do not name the points
  { const Y = M.mystery(60, 140, 10, 30), yb = M.breakpoints(Y);
    eq([Y.below, Y.above, yb.T0, yb.Tend, yb.Q1, yb.Q2, yb.Q3, yb.Q4, yb.QMAX], [10, 30, 50, 170, 20, 220, 380, 1380, 1440], 'mystery 60/140 with margins 10 and 30: starts at 50 C, ends at 170 C');
    ok(M.stateAt((yb.Q1 + yb.Q2) / 2, Y).T === 60 && M.stateAt((yb.Q3 + yb.Q4) / 2, Y).T === 140, 'and still melts at 60 and boils at 140'); }
  eq([M.mystery(60, 140).below, M.mystery(60, 140).above], [20, 20], 'mystery without margins (an old link): 20 and 20');
  eq([M.mystery(60, 140, 3, 99).below, M.mystery(60, 140, 3, 99).above, M.mystery(60, 140, 17, 'x').below, M.mystery(60, 140, 17, 'x').above], [10, 30, 15, 20], 'margins held to 10..30, snapped to 5, nonsense 20');
  eq([M.mystery(150, 300, 30, 30).above, M.mystery(150, 290, 30, 30).above, M.breakpoints(M.mystery(150, 300, 30, 30)).Tend], [30, 30, 330], 'the margin above is never capped (AI-326): at a boiling point of 300 the curve may end at 330 C');
  eq([M.mystery(150, 300, 20, 20).above, M.mystery(150, 300, 10, 15).above], [20, 15], 'an old link\'s margin, made under the old cap, opens as it was');
  eq(M.MYSTERY_RANGES.margin.top, 330, 'the highest end any curve reaches is 300 + 30');
  eq(M.breakpoints(W).T0, -20, 'water still starts at -20 C');
  { const seen = new Set(), ends = new Set(); let inRange = true;
    for (let i = 0; i < 400; i++) {
      const tb = 30 + 10 * (i % 28), r = M.randomMargins(tb);
      seen.add(r.below); ends.add(r.above);
      if (r.below < 10 || r.below > 30 || r.above < 10 || r.above > 30 || r.below % 5 || r.above % 5) inRange = false;
    }
    ok(inRange, 'randomMargins: every pick 10 to 30 in steps of 5');
    eq([[...seen].sort((a, b) => a - b), [...ends].sort((a, b) => a - b)], [[10, 15, 20, 25, 30], [10, 15, 20, 25, 30]], 'and every margin comes up');
    eq([M.randomMargins(140, () => 0), M.randomMargins(140, () => 0.9999), M.randomMargins(300, () => 0.9999)], [{ below: 10, above: 10 }, { below: 30, above: 30 }, { below: 30, above: 30 }], 'randomMargins reads its rand(): lowest, highest, and the highest at a boiling point of 300 too (AI-326)'); }
  /* AI-326: draws over every mystery substance the sliders can make (all 315 melting/boiling pairs, 26 draws each, 8,190 in all,
     a seeded rand): both margins 10 to 30 in steps of 5 for every pair, each of the five coming up evenly, the same
     whatever the boiling point; the start and end always inside the axes; so what the class sees, the start and end
     temperatures, leaves every hidden point the same five possibilities wherever it is not at the range's edge */
  { let seed = 326, draws = 0, badRange = 0, outside = 0;
    const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   /* mulberry32 */
    const R = M.MYSTERY_RANGES, aboveBy = {}, belowBy = {}, endsBy = {};
    for (let tm = R.melt.min; tm <= R.melt.max; tm += R.melt.step) for (let tb = tm + R.boil.gap; tb <= R.boil.max; tb += R.boil.step) {
      for (let k = 0; k < 26; k++) {
        const g = M.randomMargins(tb, rand), sub = M.mystery(tm, tb, g.below, g.above), b = M.breakpoints(sub);
        draws++;
        if (sub.below !== g.below || sub.above !== g.above || [g.below, g.above].some(v => v < 10 || v > 30 || v % 5)) badRange++;
        if (b.T0 < -20 || b.Tend > R.margin.top || b.Tend - tb !== g.above || tm - b.T0 !== g.below) outside++;
        (aboveBy[tb] = aboveBy[tb] || {})[g.above] = (aboveBy[tb][g.above] || 0) + 1;
        (belowBy[tm] = belowBy[tm] || {})[g.below] = (belowBy[tm][g.below] || 0) + 1;
        (endsBy[b.Tend] = endsBy[b.Tend] || new Set()).add(tb);
      }
    }
    ok(draws >= 8000, `the margin sweep made ${draws} draws`);
    eq([badRange, outside], [0, 0], 'every draw: both margins 10 to 30 in steps of 5, kept by mystery(), the curve from -20 C at the lowest to 330 C at the highest');
    const uneven = [];
    for (const [by, what] of [[aboveBy, 'boiling point'], [belowBy, 'melting point']]) for (const [t, counts] of Object.entries(by)) {
      const n = Object.values(counts).reduce((a, b) => a + b, 0), vals = [10, 15, 20, 25, 30].map(v => counts[v] || 0);
      if (vals.some(c => c === 0)) uneven.push(`${what} ${t}: a margin never came up (${vals})`);
      else if (n >= 200 && vals.some(c => Math.abs(c / n - 0.2) > 0.08)) uneven.push(`${what} ${t}: margins uneven (${vals})`);
    }
    eq(uneven, [], 'for every boiling point (300 included) and every melting point, each of the five margins comes up, evenly');
    const told = Object.entries(endsBy).filter(([e, tbs]) => +e - 30 >= 30 + 20 && +e - 10 <= 300 && tbs.size < (+e % 10 ? 2 : 3)).map(([e, tbs]) => e + ': ' + [...tbs]);
    eq(told, [], 'an end temperature away from the range\'s edges is reached from three boiling points (two when it ends in 5): it never names one');
  }

  // the heater
  eq(M.heat(0, 1, 1, W), 100, 'full heater for 1 s adds 100 J');
  eq(M.heat(100, -0.5, 2, W), 0, 'half-power cooling for 2 s removes 100 J');
  eq(M.heat(3090, 1, 1, W), 3094, 'the heater stops at the end');
  eq(M.heat(10, -1, 1, W), 0, 'and at the start');
  eq(M.heat(10, 5, 1, W), 110, 'P is held to 1');
  let q = 0, n = 0;
  while (q < 3094 && n < 1e6) { q = M.heat(q, 1, 1 / 120, W); n++; }
  ok(n >= 3712 && n <= 3714, 'a full heating run at 100 J/s takes 30.9 s of sim time (' + n + ' steps of 1/120 s)');

  // the next change of state
  eq(M.nextChange(0, 1, W), 41.8, 'from the start, heating: the melting point');
  eq(M.nextChange(41.8, 1, W), 375.8, 'at the melting point: the end of melting');
  eq(M.nextChange(500, 1, W), 793.8, 'from liquid: the boiling point');
  eq(M.nextChange(2000, 1, W), 3053.8, 'from boiling: the end of boiling');
  eq(M.nextChange(3060, 1, W), 3094, 'from gas: the end');
  eq(M.nextChange(3094, 1, W), null, 'at the end: nothing');
  eq(M.nextChange(3094, -1, W), 3053.8, 'cooling from the end: condensing starts');
  eq(M.nextChange(500, -1, W), 375.8, 'cooling from liquid: freezing starts');
  eq(M.nextChange(0, -1, W), null, 'cooling at the start: nothing');

  // temperature to energy
  eq(M.qForTemp(-20, W), 0, 'qForTemp(-20) = 0');
  eq(M.qForTemp(0, W), 41.8, 'qForTemp(0) = 41.8 (the start of melting)');
  eq(M.qForTemp(20, W), 459.4, 'qForTemp(20) = 459.4');
  eq(M.qForTemp(100, W), 793.8, 'qForTemp(100) = 793.8 (the start of boiling)');
  eq(M.qForTemp(120, W), 3094, 'qForTemp(120) = 3094');
  eq(M.qForTemp(130, W), null, 'qForTemp outside the run is null');
  for (const t of [-15, -3, 7, 55, 99, 101, 117]) ok(near(T(M.qForTemp(t, W)), t, 1e-6), `stateAt(qForTemp(${t})).T = ${t}`);

  // the curve's corners
  eq(M.curve(W).map(p => [p.Q, p.T]), [[0, -20], [41.8, 0], [375.8, 0], [793.8, 100], [3053.8, 100], [3094, 120]], 'the whole curve: six corners');
  eq(M.curve(W, 200).map(p => [p.Q, p.T]), [[0, -20], [41.8, 0], [200, 0]], 'the curve drawn so far ends at the cursor');
  eq(M.curve(W, 0).map(p => [p.Q, p.T]), [[0, -20]], 'nothing added: one point');

  // Kelvin, speed, words, ticks
  eq(M.kelvin(-20), 253.15, 'kelvin(-20) = 253.15');
  eq(M.kelvin(100), 373.15, 'kelvin(100) = 373.15');
  ok(near(M.speedRatio(0), 1, 1e-12), 'speedRatio(0) = 1');
  ok(near(M.speedRatio(100), Math.sqrt(373.15 / 273.15), 1e-12), 'speedRatio(100) = sqrt(373.15/273.15) = 1.169');
  ok(near(M.speedRatio(-20), 0.9627, 1e-4), 'speedRatio(-20) = 0.963');
  eq(['solid', 'melting', 'liquid', 'boiling', 'gas'].map(p => M.phaseName(p, 1)), ['Solid', 'Melting', 'Liquid', 'Boiling', 'Gas'], 'phase names, heating');
  eq(['solid', 'melting', 'liquid', 'boiling', 'gas'].map(p => M.phaseName(p, -1)), ['Solid', 'Freezing', 'Liquid', 'Condensing', 'Gas'], 'phase names, cooling');
  eq([M.niceStep(140, 8), M.niceStep(3094, 7), M.niceStep(1440, 7), M.niceStep(320, 8)], [20, 500, 500, 50], 'nice axis steps');
  eq([M.fmt1(-20), M.fmt1(0), M.fmt1(-0.04), M.fmt1(253.15), M.fmt1(99.96)], ['−20.0', '0.0', '0.0', '253.2', '100.0'], 'one decimal with a true minus sign, no -0.0');

  // THE SUBSTANCE PACK (WS14, AI-372): water first and unchanged, then five real ones. The table here is a second, independent
  // copy of the numbers (per gram: Tm, Tb in C; cS, cL, cG in J/g/C; Lf, Lv in J/g; the margin under Tm and over Tb), so a number
  // that drifts in the model fails; each corner is worked out from it here, and the model's breakpoints must agree.
  const PACK = {
    water:    [0, 100, 2.09, 4.18, 2.01, 334, 2260, 20, 20],
    ethanol:  [-114, 78, 0.97, 2.44, 1.6, 108, 841, 20, 20],
    nitrogen: [-210, -196, 1.6, 2.04, 1.04, 25.7, 199, 20, 20],
    mercury:  [-38.8, 356.7, 0.14, 0.14, 0.104, 11.4, 295, 20, 20],
    lead:     [327.5, 1749, 0.14, 0.14, 0.1, 23, 866, 100, 100],
    iron:     [1538, 2862, 0.7, 0.82, 0.45, 247, 6090, 200, 200]
  };
  eq(M.SUBSTANCES.map(x => x.id), Object.keys(PACK), 'the pack: water first, then ethanol, nitrogen, mercury, lead, iron');
  ok(!M.SUBSTANCES.some(x => /wax|paraffin/i.test(x.id + x.name)), 'no paraffin wax in the pack');
  ok(Object.isFrozen(M.SUBSTANCES) && Object.isFrozen(M.SUBSTANCES[1]), 'the pack is frozen');
  const rnd = v => Math.round(v * 1e6) / 1e6;
  for (const id of Object.keys(PACK)) {
    const [Tm, Tb, cS, cL, cG, Lf, Lv, lo, hi] = PACK[id];
    const S = M.substance(id);
    ok(!!S, id + ': found');
    if (!S) continue;
    eq([S.Tm, S.Tb, S.cS, S.cL, S.cG, S.Lf, S.Lv], [Tm, Tb, cS, cL, cG, Lf, Lv], id + ': constants');
    ok(id === 'water' || (typeof S.source === 'string' && S.source.length > 40 && S.name && S.solid && S.liquid && S.gas), id + ': a name, three state names and a source');
    const T0 = Tm - lo, Te = Tb + hi;
    const Q1 = rnd(cS * (Tm - T0)), Q2 = rnd(Q1 + Lf), Q3 = rnd(Q2 + cL * (Tb - Tm)), Q4 = rnd(Q3 + Lv), QMAX = rnd(Q4 + cG * (Te - Tb));
    const b = M.breakpoints(S);
    eq([b.Q0, b.Q1, b.Q2, b.Q3, b.Q4, b.QMAX], [0, Q1, Q2, Q3, Q4, QMAX], id + ': Q1 to Q4 and QMAX');
    eq([b.T0, b.Tend], [T0, Te], id + ': the curve runs from ' + T0 + ' to ' + Te);
    const st = q => M.stateAt(q, S);
    eq([st(0).T, st(0).phase], [rnd(T0), 'solid'], id + ': starts at its start temperature');
    eq([st(Q1).T, st(Q1).phase], [Tm, 'solid'], id + ': Q1 is its melting point, still solid');
    eq([st((Q1 + Q2) / 2).T, st((Q1 + Q2) / 2).phase, st((Q1 + Q2) / 2).fMelt], [Tm, 'melting', 0.5], id + ': flat at its melting point, half melted halfway');
    eq([st(Q2).T, st(Q2).phase], [Tm, 'liquid'], id + ': Q2 is liquid at its melting point');
    eq([st(Q3).T, st(Q3).phase], [Tb, 'liquid'], id + ': Q3 is liquid at its boiling point');
    eq([st((Q3 + Q4) / 2).T, st((Q3 + Q4) / 2).phase, st((Q3 + Q4) / 2).fBoil], [Tb, 'boiling', 0.5], id + ': flat at its boiling point, half boiled halfway');
    eq([st(Q4).T, st(Q4).phase], [Tb, 'gas'], id + ': Q4 is gas at its boiling point');
    eq([st(QMAX).T, st(QMAX).phase], [rnd(Te), 'gas'], id + ': QMAX is its end temperature');
    ok(near(M.qForTemp(Tm + 1, S), Q2 + cL, 1e-6), id + ': qForTemp reads its liquid one degree above melting');
    ok(near((Lv) / (Lf), b.Q4 - b.Q3 > 0 ? (b.Q4 - b.Q3) / (b.Q2 - b.Q1) : 0, 1e-6), id + ': the boiling plateau is Lv/Lf times the melting one');
    const c = M.curve(S);
    eq(c.map(p => p.Q), [0, Q1, Q2, Q3, Q4, QMAX], id + ': the whole curve has six corners');
  }
  eq(M.substance('water'), M.water(), 'water out of the pack is water() exactly');
  eq([M.substance('nope'), M.substance(undefined)], [null, null], 'an unknown id is null');
  // the shared axis
  const W2 = M.water(), E2 = M.substance('ethanol'), N2 = M.substance('nitrogen'), I2 = M.substance('iron'), L2 = M.substance('lead'), Hg = M.substance('mercury');
  eq(M.axisFor(W2), { T0: -20, Tend: 120, QMAX: 3094 }, 'with nothing to compare the axis is the substance\'s own');
  eq(M.axisFor(W2, E2), { T0: -134, Tend: 120, QMAX: 3094 }, 'water with ethanol: the lowest start, the highest end, the larger energy');
  eq(M.axisFor(E2, W2), M.axisFor(W2, E2), 'the shared axis does not depend on the order');
  eq(M.axisFor(W2, I2), { T0: -20, Tend: 3062, QMAX: M.breakpoints(I2).QMAX }, 'water with iron: iron sets the top and the energy');
  eq(M.axisFor(N2, W2), { T0: -230, Tend: 120, QMAX: 3094 }, 'nitrogen with water');
  for (const sub of [W2, E2, N2, Hg, L2, I2]) for (const other of [W2, E2, N2, Hg, L2, I2]) {
    const a = M.axisFor(sub, other), ba = M.breakpoints(sub), bb = M.breakpoints(other);
    ok(a.T0 <= ba.T0 && a.T0 <= bb.T0 && a.Tend >= ba.Tend && a.Tend >= bb.Tend && a.QMAX >= ba.QMAX && a.QMAX >= bb.QMAX, 'the shared axis holds both curves: ' + sub.id + ' and ' + other.id);
  }
  // the ratio rule: a pair whose temperature ranges differ by more than 20 times is refused with the spec's sentence
  eq(M.COMPARE_RATIO, 20, 'the ratio is 20');
  eq([M.tempSpan(W2), M.tempSpan(N2), M.tempSpan(I2)], [140, 54, 1724], 'the temperature ranges: water 140, nitrogen 54, iron 1724');
  const refused = [], allowed = [];
  const ids = Object.keys(PACK);
  for (const a of ids) for (const bId of ids) if (a !== bId) (M.compareCheck(M.substance(a), M.substance(bId)).ok ? allowed : refused).push(a + '/' + bId);
  eq(refused.sort(), ['iron/nitrogen', 'lead/nitrogen', 'nitrogen/iron', 'nitrogen/lead'], 'only nitrogen with lead or iron is refused (ratios 31.9 and 30.0)');
  eq(M.compareCheck(N2, I2).say, 'Pick a substance closer in temperature.', 'the refusal says so in the spec\'s words');
  ok(M.compareCheck(W2, I2).ok && near(M.compareCheck(W2, I2).ratio, 12.314286, 1e-6), 'water with iron is allowed (12.3 times)');
  ok(!M.compareCheck(W2, W2).ok && M.compareCheck(W2, W2).say === 'Pick a different substance to compare with.', 'a substance with itself is refused');
  ok(M.compareCheck(W2, E2).ok && M.compareCheck(W2, E2).say === '', 'water with ethanol: allowed, nothing to say');
  return bad;
}

let failed = 0, passed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else passed++;
console.log(base.length ? `model: ${base.length} failures` : 'model: every rule holds');

const MUTANTS = {
  'swap L_fusion and L_vaporization': s => s.replace('Lf: 334, Lv: 2260', 'Lf: 2260, Lv: 334'),
  'drop the clamp': s => s.replace("if (q < 0) { q = 0; limit = 'cold'; }\n    else if (q > b.QMAX) { q = b.QMAX; limit = 'hot'; }", ''),
  'melting plateau not flat (T keeps rising)': s => s.replace("phase = 'melting'; T = s.Tm;", "phase = 'melting'; T = s.Tm + (q - b.Q1) / s.Lf;"),
  'ice specific heat used for water': s => s.replace('T = s.Tm + (q - b.Q2) / s.cL;', 'T = s.Tm + (q - b.Q2) / s.cS;'),
  'Q1 exactly counted as melting': s => s.replace('if (q <= b.Q1) {', 'if (q < b.Q1) {'),
  'fBoil measured from the wrong breakpoint': s => s.replace('fBoil = (q - b.Q3) / s.Lv;', 'fBoil = (q - b.Q2) / s.Lv;'),
  'heater ignores PMAX': s => s.replace('p * PMAX *', 'p *'),
  'start at the melting point, not 20 below': s => s.replace('var MARGIN = 20;', 'var MARGIN = 0;'),
  'speed goes as T, not its square root': s => s.replace('return Math.sqrt(Math.max(0, T + 273.15) / 273.15);', 'return Math.max(0, T + 273.15) / 273.15;'),
  'Kelvin offset 273': s => s.replace('return tidy(T + 273.15); }', 'return tidy(T + 273); }'),
  'mystery boiling gap dropped': s => s.replace('m + R.boil.gap', 'R.boil.min'),
  'mystery margins ignored (a fixed 20 again)': s => s.replace('var T0 = s.Tm - (s.below === undefined ? MARGIN : s.below)', 'var T0 = s.Tm - MARGIN'),
  'margin above capped again (AI-297)': s => s.replace('below: snapMargin(below), above: snapMargin(above) };', 'below: snapMargin(below), above: Math.min(snapMargin(above), R.margin.top - 10 - b) };'),
  'randomMargins never picks the top margin': s => s.replace('var n = Math.floor((R.max - R.min) / R.step) + 1;', 'var n = Math.floor((R.max - R.min) / R.step);'),
  'randomMargins above capped by the boiling point': s => s.replace('return { below: pick(), above: pick() };', 'return { below: pick(), above: Math.min(pick(), 320 - Tb) };'),
  'cooling names lost': s => s.replace("(cooling ? 'Freezing' : 'Melting')", "'Melting'"),
  'liquid preset at the spec\'s 460.0': s => s.replace('Q: 459.4, heater: 0', 'Q: 460.0, heater: 0'),
  'melting preset a third melted': s => s.replace('Q: 208.8, heater: 0', 'Q: 153.1, heater: 0'),
  'ethanol latent heat of vaporization wrong': s => s.replace('Lf: 108, Lv: 841', 'Lf: 108, Lv: 481'),
  'iron solid specific heat room-temperature 0.45': s => s.replace('cS: 0.7,', 'cS: 0.45,'),
  'ratio rule 200 not 20': s => s.replace('var COMPARE_RATIO = 20;', 'var COMPARE_RATIO = 200;'),
  'shared axis forgets the other curve': s => s.replace('ax.QMAX = Math.max(ax.QMAX, o.QMAX);', ''),
  'compare refused only one way': s => s.replace('Math.max(sa, sc) / Math.min(sa, sc)', 'sa / sc'),
  'nextChange cools the wrong way': s => s.replace('if (list[i] < q - EPS) return list[i];', 'if (list[i] > q + EPS) return list[i];')
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(`\nstates-of-matter model: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
