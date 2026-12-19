// koppen.test.mjs - the Koppen classifier on 129 Climograph & Population Pyramid Builder (WH20, AI-437).
//
//   node Tools/climograph-pyramid-builder/test/koppen.test.mjs   (npm run test:koppen)
//
// Three layers, so a wrong rule cannot hide behind itself:
//  1. HAND-WORKED stations: 40 invented 12-month climates, each with the class worked out by hand (the working is the
//     comment on its line), covering every group, the boundaries (18 C, 0 C, 10 C, 22 C, -38 C, 60 mm, the dry limit
//     itself, 70% of the rain, the Am / Aw line), the three dry-limit rules, and a Southern Hemisphere pair. Plus the nine
//     real samples the page ships, each against its published classification.
//  2. An INDEPENDENT second implementation, written below from the Wikipedia / Peel et al. wording in a different shape
//     (month lists and sorted copies, millimetre thresholds as 20 x MAT + k, no shared code with cpb-koppen.js). It must
//     agree with the module on every hand-worked station and on 30,000 seeded random climates in both hemispheres.
//  3. Plumbing: F and inches give the same code as C and mm (boundaries included), bad input is refused, the 30 codes all
//     have a name, every step has its three parts, and a mutant that moves the C/D line to 3 C must fail.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
function load(mutate) {
  const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['Tools/climograph-pyramid-builder/cpb-koppen.js', 'Tools/climograph-pyramid-builder/cpb-samples.js']) {
    let src = read(f);
    if (mutate && f.endsWith('cpb-koppen.js')) { const m = mutate(src); if (m === src) throw new Error('mutant changed nothing'); src = m; }
    vm.runInContext(src, ctx);
  }
  return ctx;
}
const ctx = load();
const K = ctx.CpbKoppen, S = ctx.CpbSamples;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ---------- the independent implementation (nothing shared with cpb-koppen.js) ----------
function reference(t, p, south) {
  const rd = v => Math.round(v * 1e6) / 1e6;
  t = t.map(rd); p = p.map(rd);
  const N = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const warmHalf = south ? [9, 10, 11, 0, 1, 2] : [3, 4, 5, 6, 7, 8];
  const coolHalf = N.filter(i => !warmHalf.includes(i));
  const tAsc = [...t].sort((a, b) => a - b);
  const Tcold = tAsc[0], Thot = tAsc[11];
  const MAT = rd(t.reduce((a, b) => a + b, 0) / 12);
  const MAP = rd(p.reduce((a, b) => a + b, 0));
  const rainIn = idx => idx.reduce((a, i) => a + p[i], 0);
  const dryIn = idx => Math.min(...idx.map(i => p[i]));
  const wetIn = idx => Math.max(...idx.map(i => p[i]));
  // Wikipedia's mm form of the B test: the limit is 20 x MAT + 0 / 280 / 140; desert below half of it
  let add = 140;
  if (MAP > 0 && rainIn(coolHalf) >= 0.7 * MAP) add = 0; else if (MAP > 0 && rainIn(warmHalf) >= 0.7 * MAP) add = 280;
  const lim = rd(20 * MAT + add);
  if (MAP < lim) return (MAP < lim / 2 ? 'BW' : 'BS') + (MAT >= 18 ? 'h' : 'k');
  if (Tcold >= 18) {
    const dry = Math.min(...p);
    if (dry >= 60) return 'Af';
    return dry >= 100 - MAP / 25 ? 'Am' : 'Aw';
  }
  if (Thot < 10) return Thot > 0 ? 'ET' : 'EF';
  const first = Tcold > 0 ? 'C' : 'D';
  const summerDry = dryIn(warmHalf), winterDry = dryIn(coolHalf), summerWet = wetIn(warmHalf), winterWet = wetIn(coolHalf);
  let second = 'f';
  const sOk = summerDry < 40 && summerDry < winterWet / 3, wOk = winterDry < summerWet / 10;
  if (sOk && wOk) second = rainIn(warmHalf) > rainIn(coolHalf) ? 'w' : 's'; else if (sOk) second = 's'; else if (wOk) second = 'w';
  const months10 = t.filter(x => x >= 10).length;
  let third;
  if (Thot >= 22) third = 'a';
  else if (months10 >= 4) third = 'b';
  else third = (first === 'D' && Tcold < -38) ? 'd' : 'c';
  return first + second + third;
}

const arr = (...x) => x;
const same = (n, v) => Array(n).fill(v);
// [label, temp(C), precip(mm), hemisphere, expected code, the working]
const HAND = [
  ['Af plain', same(12, 26), same(12, 200), 'north', 'Af', 'Tmin 26 >= 18; MAT 26, limit 20x26+140 = 660 < MAP 2400, not dry; driest 200 >= 60'],
  ['Am', same(12, 27), [30, 30, 30, 300, 300, 300, 300, 300, 300, 300, 300, 300], 'north', 'Am', 'MAP 2790; driest 30 < 60; 100 - 2790/25 = -11.6; 30 >= -11.6'],
  ['Aw', same(12, 27), [10, 10, 10, 150, 150, 150, 150, 150, 150, 150, 150, 10], 'north', 'Aw', 'Dec-Mar 10 mm, Apr-Nov 150: MAP 1240; 72% falls Apr-Sep so limit 20x27+280 = 820 < 1240; driest 10 < 60; 100-49.6 = 50.4 > 10'],
  ['Am at the line', same(12, 25), [40, 100, ...same(10, 136)], 'north', 'Am', 'MAP 1500, driest 40 = 100 - 1500/25 = 40 exactly: >= so Am'],
  ['Af at 60 mm', same(12, 25), [60, ...same(11, 100)], 'north', 'Af', 'driest exactly 60 mm is Af (60 or more)'],
  ['Am just under 60 mm', same(12, 25), [55, ...same(11, 100)], 'north', 'Am', 'driest 55 < 60 so not Af; MAP 1155, 100 - 46.2 = 53.8 <= 55 so Am'],
  ['no rain at all', same(12, 30), same(12, 0), 'north', 'BWh', 'MAP 0 < half of any limit: desert; hot (the 70% shares of nothing are undefined, so the middle rule is used)'],
  ['A at 18.0 C', [18, ...same(11, 24)], same(12, 150), 'north', 'Af', 'coldest month exactly 18 is still A'],
  ['C at 17.9 C', [17.9, ...same(11, 24)], same(12, 150), 'north', 'Cfa', 'coldest 17.9 < 18 so C; warmest 24 >= 22 a; even rain f'],
  ['BWh', arr(15, 17, 20, 24, 29, 33, 35, 34, 31, 26, 20, 16), same(12, 5), 'north', 'BWh', 'MAT 25, even rain so limit 20x25+140 = 640, half 320; MAP 60 < 320 desert; MAT >= 18 h'],
  ['BWk', arr(-5, -2, 3, 9, 15, 20, 23, 22, 16, 9, 2, -3), same(12, 8), 'north', 'BWk', 'MAT 9.08, limit 321.7, half 160.8; MAP 96 < 160.8 desert; MAT < 18 k'],
  ['BSh', same(12, 24), same(12, 30), 'north', 'BSh', 'limit 20x24+140 = 620, half 310; MAP 360 between: steppe; h'],
  ['BSk', arr(-5, -2, 3, 9, 15, 20, 23, 22, 16, 9, 2, -3), same(12, 20), 'north', 'BSk', 'limit 321.7, half 160.8; MAP 240 between: steppe; k'],
  ['MAP equals the limit', same(12, 20), same(12, 45), 'north', 'Aw', 'limit 20x20+140 = 540 = MAP 540: not under it, so not B; tropical; driest 45 < 60; 100-21.6 = 78.4 > 45 Aw'],
  ['MAP just under the limit', same(12, 20), same(12, 44.9), 'north', 'BSh', 'MAP 538.8 < 540, above half 270: BSh'],
  ['B before A (Dubai-like)', same(12, 30), same(12, 5), 'north', 'BWh', 'always hot, but MAP 60 < half of 740: desert beats tropical'],
  ['winter-rain limit', arr(8, 9, 11, 14, 18, 22, 25, 26, 23, 18, 13, 9), [55, 55, 55, 2, 2, 2, 2, 2, 2, 55, 55, 55], 'north', 'Csa', 'MAT 16.33; 96% in Oct-Mar so limit 20xMAT = 326.7 < MAP 342 so NOT dry (the all-purpose +140 would say dry); C; driest summer 2 < 40 and < 55/3: s; warmest 26 a'],
  ['summer-rain limit', arr(-2, 0, 5, 11, 17, 22, 25, 24, 18, 11, 4, -1), [5, 5, 5, 60, 60, 60, 60, 60, 60, 5, 5, 5], 'north', 'BSk', 'MAT 11.17; 92% in Apr-Sep so limit 20xMAT+280 = 503 > MAP 390: dry; half 252 < 390 steppe; k'],
  ['dry cold winter-rain', arr(8, 9, 11, 14, 18, 22, 25, 26, 23, 18, 13, 9), [26, 26, 26, 1, 1, 1, 1, 1, 1, 26, 26, 26], 'north', 'BWk', 'MAP 162; 96% in winter so limit 326.7, half 163.3; 162 < 163.3 so desert; MAT 16.3 < 18 k'],
  ['Csb', arr(9, 10, 11, 13, 16, 18, 21, 21, 18, 14, 11, 9), [100, 100, 100, 40, 30, 10, 5, 5, 30, 100, 100, 100], 'north', 'Csb', 'Tmin 9 C; Tmax 21 < 22; 10+ in 10 months so b; driest summer 5 < 40 and < 100/3 so s'],
  ['Csc', arr(1, 1, 2, 4, 6, 9, 11, 11, 9, 6, 3, 1), [100, 100, 100, 10, 10, 10, 10, 10, 10, 100, 100, 100], 'north', 'Csc', 'Tmin 1 > 0 so C; only Jul and Aug reach 10 so c; summer 10 mm dry so s'],
  ['Cfa', arr(5, 6, 10, 15, 20, 25, 27, 27, 23, 17, 11, 6), same(12, 80), 'north', 'Cfa', 'MAT 16, limit 460 < 960; Tmin 5; 27 >= 22 a; even rain f'],
  ['Cfb', arr(3, 4, 6, 9, 12, 15, 17, 17, 14, 10, 6, 4), same(12, 70), 'north', 'Cfb', 'Tmax 17 < 22; six months >= 10 (May-Oct, Oct is exactly 10) so b'],
  ['Cfc', arr(2, 2, 3, 5, 7, 9, 11, 11, 9, 6, 3, 2), same(12, 100), 'north', 'Cfc', 'Tmin 2 > 0 C; only Jul and Aug >= 10: c'],
  ['Cwa', arr(12, 14, 18, 22, 26, 28, 28, 28, 26, 22, 17, 13), [5, 10, 25, 60, 120, 200, 250, 250, 120, 40, 15, 5], 'north', 'Cwa', 'MAP 1100; 91% in summer, limit 20x21.17+280 = 703 < 1100 not dry; summer driest 60 >= 40 not s; winter driest 5 < 250/10 = 25: w; 28 a'],
  ['Cwb', arr(8, 10, 13, 17, 19, 20, 20, 20, 19, 16, 12, 9), [5, 5, 20, 150, 150, 150, 150, 150, 150, 40, 5, 5], 'north', 'Cwb', 'Tmax 20 < 22; many months >= 10 so b; winter driest 5 < 15 w; summer driest 150 not s'],
  ['Cwc', arr(3, 4, 5, 6, 8, 9, 10, 10, 9, 7, 5, 4), [3, 3, 3, 100, 100, 100, 100, 100, 100, 3, 3, 3], 'north', 'Cwc', 'Jul and Aug are exactly 10 so they count: 2 months so c; Tmin 3 > 0 C; winter 3 < 10 w'],
  ['Dfa', arr(-10, -7, 0, 8, 15, 21, 24, 22, 17, 9, 0, -7), same(12, 60), 'north', 'Dfa', 'Tmin -10 <= 0 D; 24 >= 22 a; even rain f'],
  ['D at exactly 0 C', arr(0, 2, 5, 9, 15, 21, 24, 22, 17, 9, 3, 1), same(12, 60), 'north', 'Dfa', 'coldest month exactly 0 is D, not C'],
  ['C at 0.1 C', arr(0.1, 2, 5, 9, 15, 21, 24, 22, 17, 9, 3, 1), same(12, 60), 'north', 'Cfa', 'coldest 0.1 > 0 so C'],
  ['Dfb', arr(-12, -10, -4, 4, 11, 16, 19, 18, 12, 5, -2, -9), same(12, 50), 'north', 'Dfb', 'Tmax 19 < 22; May-Sep (5 months) >= 10 so b'],
  ['Dfc', arr(-20, -16, -8, 0, 7, 13, 16, 13, 7, 0, -9, -17), same(12, 40), 'north', 'Dfc', 'three months >= 10 so c; Tmin -20 > -38'],
  ['Dfd below -38', arr(-38.1, -36, -25, -8, 5, 12, 15, 11, 3, -9, -28, -35), same(12, 20), 'north', 'Dfd', 'three warm months c, Tmin -38.1 is below -38 so d'],
  ['Dfc at -38 exactly', arr(-38, -36, -25, -8, 5, 12, 15, 11, 3, -9, -28, -35), same(12, 20), 'north', 'Dfc', 'Tmin exactly -38 is not below it, so c'],
  ['Dfc at -37.9', arr(-37.9, -36, -25, -8, 5, 12, 15, 11, 3, -9, -28, -35), same(12, 20), 'north', 'Dfc', 'Tmin -37.9 is above -38 so c'],
  ['Dwa', arr(-8, -5, 3, 12, 19, 24, 27, 25, 19, 11, 2, -5), [5, 5, 15, 80, 100, 150, 200, 200, 100, 30, 5, 5], 'north', 'Dwa', 'D; 27 a; winter driest 5 < 200/10 = 20 so w; summer driest 80 not s; MAP 895 > limit 487'],
  ['Dwb', arr(-15, -12, -4, 5, 12, 17, 20, 18, 12, 4, -5, -13), [4, 4, 4, 100, 100, 100, 100, 100, 100, 4, 4, 4], 'north', 'Dwb', 'D; Tmax 20; May-Sep 5 months >= 10 so b; winter 4 < 10 so w'],
  ['Dsb', arr(-3, -1, 3, 7, 12, 16, 19, 19, 14, 8, 3, -1), [80, 80, 80, 50, 30, 8, 5, 8, 30, 80, 80, 80], 'north', 'Dsb', 'Tmin -3 D; Tmax 19; five months >= 10 b; driest summer 5 < 40 and < 80/3 s'],
  ['ET', arr(-20, -22, -18, -10, -2, 3, 6, 5, 0, -8, -15, -19), same(12, 10), 'north', 'ET', 'warmest 6 < 10 so E; >= 0 so ET; limit is below zero so never dry'],
  ['EF at warmest 0 C', arr(-20, -22, -18, -10, -5, -2, 0, -1, -3, -8, -15, -19), same(12, 10), 'north', 'EF', 'warmest exactly 0 is EF (Peel: ET needs a month above 0)'],
  ['EF', arr(-25, -26, -22, -15, -8, -3, -1, -2, -8, -14, -20, -24), same(12, 20), 'north', 'EF', 'warmest -1 < 0 so EF'],
  ['D when warmest is exactly 10', arr(-15, -14, -10, -4, 3, 9, 10, 9, 2, -5, -10, -14), same(12, 30), 'north', 'Dfc', 'warmest exactly 10 is not polar; one month >= 10 so c'],
  ['south: Mediterranean', arr(21, 21, 20, 17, 15, 13, 12, 13, 14, 16, 18, 20), [10, 10, 15, 80, 80, 80, 80, 80, 80, 20, 15, 10], 'south', 'Csb', 'southern summer is Oct-Mar (Oct 20, Nov 15, Dec 10, Jan 10, Feb 10, Mar 15): driest summer 10 < 40 and < 80/3: s; Tmax 21, 12 months >= 10: b; 86% falls Apr-Sep (winter) so limit 333 < 560'],
  ['south data read as north', arr(21, 21, 20, 17, 15, 13, 12, 13, 14, 16, 18, 20), [10, 10, 15, 80, 80, 80, 80, 80, 80, 20, 15, 10], 'north', 'BSk', 'the same numbers with Apr-Sep as summer: 86% in summer so limit 20x16.67+280 = 613 > MAP 560 dry; half 307 < 560 steppe; k'],
  ['south: Aw', same(12, 27), [150, 150, 150, 30, 5, 5, 5, 5, 20, 150, 150, 150], 'south', 'Aw', 'wet Oct-Mar (southern summer); driest 5 < 60; MAP 970, 100 - 38.8 = 61.2 > 5; limit 820 < 970 not dry']
];
for (const [label, t, p, hemi, want, why] of HAND) {
  ok(t.length === 12 && p.length === 12, `${label}: 12 + 12 numbers`);
  const r = K.classify({ temp: t, precip: p, tempUnit: 'C', precipUnit: 'mm', hemisphere: hemi });
  ok(r.ok && r.code === want, `${label}: ${want} expected (${why}); module gave ${r.code}`);
  ok(reference(t, p, hemi === 'south') === want, `${label}: the independent implementation also gives ${want}; it gave ${reference(t, p, hemi === 'south')}`);
}
// ---------- the real samples the page ships ----------
const PUBLISHED = { phoenix: 'BWh', seattle: 'Csb', miami: 'Am', mumbai: 'Am', sydney: 'Cfa', hilo: 'Af', sacramento: 'Csa', minneapolis: 'Dfa', utqiagvik: 'ET' };
eq(S.CLIMOGRAPHS.map(c => c.id), Object.keys(PUBLISHED), 'the nine climograph samples, in this order');
for (const c of S.CLIMOGRAPHS) {
  const r = K.classify({ temp: c.temp, precip: c.precip, tempUnit: c.tempUnit, precipUnit: c.precipUnit, hemisphere: c.hemisphere });
  eq(r.code, PUBLISHED[c.id], `${c.id}: the published Koppen class`);
  const tC = c.tempUnit === 'F' ? c.temp.map(v => (v - 32) * 5 / 9) : c.temp, pM = c.precipUnit === 'in' ? c.precip.map(v => v * 25.4) : c.precip;
  eq(reference(tC, pM, c.hemisphere === 'south'), PUBLISHED[c.id], `${c.id}: the independent implementation agrees`);
  ok(c.temp.length === 12 && c.precip.length === 12 && c.temp.every(Number.isFinite) && c.precip.every(v => Number.isFinite(v) && v >= 0), `${c.id}: 12 months, finite, no negative rain`);
}
// Miami's walk: the spec's worked sentence (driest month 46 mm, under 60, so Am)
{
  const m = S.climograph('miami');
  const r = K.classify({ temp: m.temp, precip: m.precip, tempUnit: 'F', precipUnit: 'in', hemisphere: 'north' });
  ok(r.steps.some(s => /Driest month: Jan 46 mm/.test(s.value)), 'Miami: the walk names the driest month, January, 46 mm: ' + JSON.stringify(r.steps.map(s => s.value)));
  ok(r.notes.some(n => /converted/.test(n)), 'Miami: a note says the numbers were converted');
}

// ---------- 30,000 seeded random climates against the independent implementation ----------
{
  let seed = 20261218;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const seen = new Set(); let bad = 0, n = 0;
  for (let k = 0; k < 30000; k++) {
    const base = -45 + rnd() * 85, amp = rnd() * 28, shift = rnd() < .5 ? 0 : 6;
    const t = [], p = [];
    const wet = rnd() * 3, dryness = rnd();
    const peak = rnd() * 12;
    for (let m = 0; m < 12; m++) {
      t.push(Math.round((base + amp * Math.sin(((m + shift) / 12) * 2 * Math.PI - 2)) * 10) / 10);
      const season = 0.15 + 0.85 * Math.max(0, Math.cos(((m - peak) / 12) * 2 * Math.PI));
      p.push(Math.round(Math.max(0, (rnd() * 40 + 3) * wet * (dryness < .35 ? season * 3 : dryness < .7 ? 1 : (1 - season) * 2 + .1) * (rnd() < .5 ? 1 : 4)) * 10) / 10);
    }
    for (const hemi of ['north', 'south']) {
      const a = K.classify({ temp: t, precip: p, hemisphere: hemi }).code, b = reference(t, p, hemi === 'south');
      n++; seen.add(a);
      if (a !== b) { bad++; if (bad < 4) console.log('  mismatch', hemi, a, b, JSON.stringify([t, p])); }
    }
  }
  ok(bad === 0, `random climates: ${n} classifications, ${bad} disagreements with the independent implementation`);
  ok(seen.size >= 22, `the random climates reached ${seen.size} of the 30 codes (at least 22 needed to mean anything): ${[...seen].sort().join(' ')}`);
}

// ---------- units, refusals, names, steps ----------
{
  let diffs = 0, boundary = 0;
  const all = HAND.map(h => [h[1], h[2], h[3]]).concat(S.CLIMOGRAPHS.map(c => [c.tempUnit === 'F' ? c.temp.map(v => (v - 32) * 5 / 9) : c.temp, c.precipUnit === 'in' ? c.precip.map(v => v * 25.4) : c.precip, c.hemisphere]));
  for (const [t, p, h] of all) {
    const a = K.classify({ temp: t, precip: p, tempUnit: 'C', precipUnit: 'mm', hemisphere: h });
    const b = K.classify({ temp: t.map(v => v * 9 / 5 + 32), precip: p.map(v => v / 25.4), tempUnit: 'F', precipUnit: 'in', hemisphere: h });
    const c2 = K.classify({ temp: t.map(v => v * 9 / 5 + 32), precip: p, tempUnit: 'F', precipUnit: 'mm', hemisphere: h });
    if (a.code !== b.code || a.code !== c2.code) { diffs++; console.log('  unit difference', a.code, b.code, c2.code, JSON.stringify(t)); }
    boundary++;
  }
  ok(diffs === 0, `${boundary} stations give the same code in C/mm, F/in and F/mm (${diffs} differ), boundary stations included`);
  const r = K.classify({ temp: same(12, 64.4).map((v, i) => i ? 75.2 : v), precip: same(12, 5.9), tempUnit: 'F', precipUnit: 'in' });
  eq(r.code, 'Af', '64.4 F is exactly 18 C, so tropical; 5.9 in per month is 149.9 mm');
}
{
  const bad = [
    [{ temp: same(11, 10), precip: same(12, 10) }, '11 temperatures'], [{ temp: same(12, 10), precip: same(13, 10) }, '13 precipitation'],
    [{ temp: same(12, NaN), precip: same(12, 10) }, 'NaN'], [{ temp: same(12, 10), precip: same(12, -1) }, 'negative rain'],
    [{ temp: same(12, '10'), precip: same(12, 10) }, 'strings'], [{}, 'nothing'], [undefined, 'undefined']
  ];
  for (const [inp, what] of bad) { const r = K.classify(inp); ok(r.ok === false && typeof r.why === 'string' && r.why.length > 10, `refused: ${what}`); }
  eq(K.CODES.length, 30, 'exactly the standard 30 codes');
  ok(K.CODES.every(c => typeof K.NAMES[c] === 'string' && K.NAMES[c].length > 3), 'every code has a name');
  eq(Object.keys(K.NAMES).sort(), [...K.CODES].sort(), 'no name without a code');
  const seenCodes = new Set(HAND.map(h => h[4]));
  ok(seenCodes.size >= 20, `the hand-worked list covers ${seenCodes.size} different codes`);
  eq(HAND.length >= 30, true, `${HAND.length} hand-worked stations (30 needed)`);
}
{
  for (const [label, t, p, h] of HAND) {
    const r = K.classify({ temp: t, precip: p, hemisphere: h });
    ok(r.steps.length >= 2 && r.steps.length <= 6, `${label}: ${r.steps.length} steps`);
    ok(r.steps.every(s => ['test', 'value', 'result'].every(k => typeof s[k] === 'string' && s[k].length > 3)), `${label}: every step has test, value and result`);
    ok(!/NaN|undefined|Infinity/.test(JSON.stringify(r)), `${label}: no NaN or undefined in the text`);
    ok(r.steps[r.steps.length - 1].result.includes(r.code.slice(-1)) || /group/.test(r.steps[r.steps.length - 1].result) || /[a-z]\b/.test(r.steps[r.steps.length - 1].result), `${label}: the last step says something`);
  }
  // summer is said on screen, and flips in the south
  ok(K.classify({ temp: same(12, 20), precip: same(12, 50), hemisphere: 'north' }).notes.some(n => /April to September/.test(n)), 'north: summer is April to September');
  ok(K.classify({ temp: same(12, 20), precip: same(12, 50), hemisphere: 'south' }).notes.some(n => /October to March/.test(n)), 'south: summer is October to March');
  ok(K.classify({ temp: same(12, 20), precip: same(12, 50) }).notes.some(n => /0 °C/.test(n)), 'the 0 C line between C and D is said on screen');
}

// ---------- mutants must fail ----------
{
  const mutants = {
    'C/D line moved to 3 C': s => s.replace('var c = cold.v > 0;', 'var c = cold.v > 3;'),
    'Af line moved to 50 mm': s => s.replace('if (driest.v >= 60) {', 'if (driest.v >= 50) {'),
    'summer taken as Oct-Mar in the north': s => s.replace('var summerIdx = south ? [9, 10, 11, 0, 1, 2] : [3, 4, 5, 6, 7, 8];', 'var summerIdx = south ? [3, 4, 5, 6, 7, 8] : [9, 10, 11, 0, 1, 2];'),
    'B tested after A': s => s.replace('var isB = MAP < limit;', 'var isB = MAP < limit && cold.v < 18;'),
    'dry limit ignores the 70% rule': s => s.replace('if (winterShare >= 0.7)', 'if (false)').replace('else if (summerShare >= 0.7)', 'else if (false)')
  };
  for (const [name, mut] of Object.entries(mutants)) {
    const c2 = load(mut);
    let differs = 0;
    for (const [, t, p, h, want] of HAND) if (c2.CpbKoppen.classify({ temp: t, precip: p, hemisphere: h }).code !== want) differs++;
    for (const c of c2.CpbSamples.CLIMOGRAPHS) if (c2.CpbKoppen.classify({ temp: c.temp, precip: c.precip, tempUnit: c.tempUnit, precipUnit: c.precipUnit, hemisphere: c.hemisphere }).code !== PUBLISHED[c.id]) differs++;
    ok(differs > 0, `mutant "${name}" is caught (${differs} stations differ)`);
  }
}

console.log(failed ? `\nkoppen.test: ${failed} FAILED, ${passed} passed` : `koppen.test: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
