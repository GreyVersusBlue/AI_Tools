// ns-model.test.mjs — SelectionModel (Tools/natural-selection/ns-model.js), 146 Natural Selection (S10 part 1,
// AI-244: the moths). The spec's "Done when" for the moth model: survival(1) = dark 0.8, light 0.4; survival(0) =
// 0.4, 0.8; survival(0.5) equal; nextFreq(0.5, 0.8, 0.4) = 0.6667 then again 0.8; nextFreq(p, 0.6, 0.6) = p; s = 0
// from p = 0.5 gives 0.3333; the same seed gives the same run; N = 20000 with chance events on, one generation from
// p = 0.5 at s = 1 lands at 0.667 +/- 0.01. (The finch numbers come with part 2.) Also what the picture is built
// from: the drawn counts, the taken counts, moths never overlapping, no moth changing colour between phases. Then the
// spec's mutants (swap sD and sL; drop the refill) and more, each of which must fail.
//   node Tools/natural-selection/test/ns-model.test.mjs   (npm run test:natural-selection)
// Pure Node, no browser, no port. The chance events draw from the site's own Grouping.rng, as the page does.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/natural-selection/ns-model.js'), 'utf8');
const GROUPING = fs.readFileSync(path.join(site, '_shared/grouping.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(GROUPING, ctx);
  vm.runInContext(src, ctx);
  return { M: ctx.SelectionModel, G: ctx.Grouping };
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check({ M, G }) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // the spec's ranges
  eq([M.LIMITS.soot.min, M.LIMITS.soot.max, M.LIMITS.soot.step, M.LIMITS.soot.value], [0, 100, 5, 0], 'bark 0..100 step 5, default 0');
  eq([M.LIMITS.start.min, M.LIMITS.start.max, M.LIMITS.start.step, M.LIMITS.start.value], [10, 90, 5, 10], 'starting dark 10..90 step 5, default 10');
  eq([M.LIMITS.size.min, M.LIMITS.size.max, M.LIMITS.size.step, M.LIMITS.size.value], [20, 500, 10, 200], 'population 20..500 step 10, default 200');
  eq(M.PHASES, ['predation', 'survivors', 'reproduction'], 'three phases in order');

  // 1. survival
  const s1 = M.survival(1), s0 = M.survival(0), sh = M.survival(0.5);
  ok(near(s1.dark, 0.8, 1e-12) && near(s1.light, 0.4, 1e-12), `survival(1) = dark 0.8, light 0.4 (got ${s1.dark}, ${s1.light})`);
  ok(near(s0.dark, 0.4, 1e-12) && near(s0.light, 0.8, 1e-12), `survival(0) = dark 0.4, light 0.8 (got ${s0.dark}, ${s0.light})`);
  ok(near(sh.dark, sh.light, 1e-12) && near(sh.dark, 0.6, 1e-12), `survival(0.5) equal, 0.6 (got ${sh.dark}, ${sh.light})`);
  for (let k = 0; k <= 20; k++) {
    const s = k / 20, v = M.survival(s);
    ok(near(v.dark, 0.4 + 0.4 * s, 1e-12) && near(v.light, 0.8 - 0.4 * s, 1e-12), `survival(${s}) on the spec's lines`);
    ok((s > 0.5) === (v.dark > v.light + 1e-12), `dark survives more often only on bark sootier than half (s ${s})`);
  }

  // 2. nextFreq
  const n1 = M.nextFreq(0.5, 0.8, 0.4);
  ok(near(n1, 0.6667, 0.0001), `nextFreq(0.5, 0.8, 0.4) = 0.6667 (got ${n1})`);
  const n2 = M.nextFreq(n1, 0.8, 0.4);
  ok(near(n2, 0.8, 0.0001), `then again 0.8 (got ${n2})`);
  for (const p of [0, 0.1, 0.25, 0.5, 0.9, 1]) ok(near(M.nextFreq(p, 0.6, 0.6), p, 1e-12), `nextFreq(${p}, 0.6, 0.6) = ${p}`);
  const z = M.generation(0.5, 200, 0, false).p;
  ok(near(z, 0.3333, 0.0001), `s = 0, p = 0.5 gives 0.3333 (got ${z})`);
  const f = M.generation(0.5, 200, 1, false).p;
  ok(near(f, 0.6667, 0.0001), `s = 1, p = 0.5 gives 0.6667 with chance events off (got ${f})`);
  // with chance events off the share is exactly p', for any N
  for (const N of [20, 200, 500]) ok(near(M.generation(0.1, N, 1, false).p, M.nextFreq(0.1, 0.8, 0.4), 1e-12), `chance off: exactly p' at N ${N}`);

  // 3. chance events: Binomial(N, p') from a seeded Grouping.rng
  const runA = M.run({ p0: 0.3, N: 200, soot: 0.8, randomness: true, generations: 30, rng: G.rng(12345) });
  const runB = M.run({ p0: 0.3, N: 200, soot: 0.8, randomness: true, generations: 30, rng: G.rng(12345) });
  const runC = M.run({ p0: 0.3, N: 200, soot: 0.8, randomness: true, generations: 30, rng: G.rng(54321) });
  eq(runA, runB, 'the same seed gives the same run');
  ok(JSON.stringify(runA) !== JSON.stringify(runC), 'another seed gives another run');
  for (const p of runA) ok(Math.round(p * 200) === p * 200 || near(Math.round(p * 200), p * 200, 1e-9), `with chance on, each generation is a whole number of moths (${p})`);
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const g = M.generation(0.5, 20000, 1, true, G.rng(seed));
    ok(near(g.p, 0.667, 0.01), `N 20000, one generation from 0.5 at s = 1 lands at 0.667 +/- 0.01 (seed ${seed}: ${g.p})`);
    ok(g.N === 20000, 'the young refill the population to N');
  }
  // the binomial itself: mean n p over many draws
  { const r = G.rng(99); let sum = 0; for (let i = 0; i < 400; i++) sum += M.binomial(100, 0.3, r); ok(near(sum / 400, 30, 1), `binomial(100, 0.3) averages 30 (got ${sum / 400})`); }
  eq([M.binomial(50, 0, G.rng(1)), M.binomial(50, 1, G.rng(1))], [0, 50], 'binomial at 0 and 1');

  // 4. a run with chance off: sooty bark raises dark from 10% above 50% within 15 generations; clean bark lowers it
  const soot = M.run({ p0: 0.1, N: 200, soot: 1, randomness: false, generations: 15 });
  ok(soot.findIndex(p => p > 0.5) === 4, `s = 1 from 10% passes 50% at generation 4 (18.2, 30.8, 47.1, 64.0), within the spec's 15 (${soot.map(M.pct1).join(', ')})`);
  for (let i = 1; i < soot.length; i++) ok(soot[i] > soot[i - 1], `sooty bark: dark rises every generation (gen ${i})`);
  const clean = M.run({ p0: 0.9, N: 200, soot: 0, randomness: false, generations: 10 });
  for (let i = 1; i < clean.length; i++) ok(clean[i] < clean[i - 1], `clean bark: dark falls every generation (gen ${i})`);
  const flat = M.run({ p0: 0.4, N: 200, soot: 0.5, randomness: false, generations: 10 });
  for (const p of flat) ok(near(p, 0.4, 1e-12), 'half-sooty bark, chance off: nothing changes');

  // 5. the picture
  for (const [p, N, shown, dark] of [[0.1, 200, 200, 20], [0.1, 500, 200, 20], [0.5, 20, 20, 10], [0.0526, 200, 200, 11], [0.33, 30, 30, 10]]) {
    const c = M.shownCounts(p, N);
    eq([c.shown, c.dark, c.light], [shown, dark, shown - dark], `drawn counts at p ${p}, N ${N}`);
    ok(near(c.each, N / shown, 1e-12), `each drawn moth stands for N / shown (N ${N})`);
  }
  for (const seed of [1, 2, 3]) {
    const pos = M.place(200, 540, 510, G.rng(seed));
    ok(pos.length === 200, 'place puts 200 moths');
    let overlap = 0, outside = 0;
    for (let i = 0; i < pos.length; i++) {
      const a = pos[i];
      if (a.x - 17 < 0 || a.x + 17 > 540 || a.y - 13 < 0 || a.y + 13 > 510) outside++;
      for (let j = i + 1; j < pos.length; j++) { const b = pos[j]; if (Math.abs(a.x - b.x) < 34 && Math.abs(a.y - b.y) < 26) overlap++; }
    }
    ok(overlap === 0, `no two moths overlap (seed ${seed}: ${overlap})`);
    ok(outside === 0, `every moth is on the bark (seed ${seed}: ${outside})`);
  }
  const pop = M.population(0.1, 200, 540, 510, G.rng(7));
  eq([pop.length, pop.filter(m => m.dark).length], [200, 20], 'a drawn generation of 200 at 10% has 20 dark moths');
  const t = M.taken(pop, 0, G.rng(8));
  eq([t.dark, t.light, t.takenDark, t.takenLight], [20, 180, 12, 36], 'on clean bark the birds take 12 of 20 dark (1 - 0.4) and 36 of 180 light (1 - 0.8)');
  eq(t.moths.filter(m => m.taken && m.dark).length, 12, 'twelve dark moths are marked taken');
  eq(t.moths.filter(m => m.taken && !m.dark).length, 36, 'thirty-six light moths are marked taken');
  ok(t.moths.every((m, i) => m.dark === pop[i].dark && m.x === pop[i].x && m.y === pop[i].y), 'predation changes no moth: same colours, same places');
  const surv = t.moths.filter(m => !m.taken), sd = surv.filter(m => m.dark).length;
  ok(near(sd / surv.length, M.nextFreq(0.1, 0.4, 0.8), 0.001), `the survivors drawn are p' dark (${sd}/${surv.length})`);
  const t1 = M.taken(M.population(0.1, 200, 540, 510, G.rng(7)), 1, G.rng(8));
  eq([t1.takenDark, t1.takenLight], [4, 108], 'on sooty bark the birds take 4 of 20 dark (1 - 0.8) and 108 of 180 light (1 - 0.4)');
  eq(JSON.stringify(M.population(0.3, 200, 540, 510, G.rng(5))), JSON.stringify(M.population(0.3, 200, 540, 510, G.rng(5))), 'the same seed draws the same picture');

  // 6. words
  eq(M.genWords(4, 0.32), 'Generation 4: 32.0 percent dark.', 'the generation sentence');
  eq([M.pct1(0.05263), M.pct1(0.6667), M.pct1(1)], ['5.3', '66.7', '100.0'], 'percent to one decimal');
  eq([M.sootWords(0), M.sootWords(0.35), M.sootWords(1)], ['Clean (0% soot)', '35% soot', 'Sooty (100% soot)'], 'bark words');
  eq(M.predationWords(t), 'Predation: birds took 12 of the 20 dark moths and 36 of the 180 light moths shown.', 'predation sentence');
  eq(M.survivorWords(t), 'Survivors: 8 dark and 144 light moths are left to breed.', 'survivors sentence');
  eq(M.reproductionWords(1, 0.0526), 'Reproduction: the survivors’ young are generation 1, 5.3 percent dark.', 'reproduction sentence');
  eq(M.advantageWords(0.5), 'Dark and light moths survive equally often on this bark.', 'no advantage at half soot');
  eq(M.advantageWords(1), 'Dark moths are harder for the birds to see on this bark, so they survive more often.', 'dark advantage on sooty bark');
  eq(M.advantageWords(0), 'Light moths are harder for the birds to see on this bark, so they survive more often.', 'light advantage on clean bark');
  eq([M.fixedWords(0), M.fixedWords(1), M.fixedWords(0.5)], ['Every moth is now light. With no dark moths left to have dark young, the mix can no longer change.', 'Every moth is now dark. With no light moths left to have light young, the mix can no longer change.', ''], 'the fixed sentences');
  // no sentence says a moth changes, chooses, needs or tries
  const said = [M.predationWords(t), M.survivorWords(t), M.reproductionWords(1, 0.05), M.advantageWords(0), M.advantageWords(1), M.advantageWords(0.5), M.genWords(1, 0.5), M.fixedWords(0), M.fixedWords(1)].join(' ');
  ok(!/\b(adapt|choose|chose|need|want|try|tries|turn|become|better|fitter)\w*/i.test(said), 'no sentence says a moth adapts, chooses, needs, tries, turns or is better');
  return bad;
}

let passed = 0, failed = 0;
const main = check(load());
if (main.length) { failed++; console.log('FAIL the model:\n  ' + main.join('\n  ')); }
else { passed++; console.log('  the model holds'); }

const MUTANTS = {
  // the spec's two
  'sD and sL swapped': s => s.replace("return { dark: 0.4 + 0.4 * s, light: 0.8 - 0.4 * s };", "return { dark: 0.8 - 0.4 * s, light: 0.4 + 0.4 * s };"),
  'no refill (the young are only the survivors)': s => s.replace("return { sD: sv.dark, sL: sv.light, pSurvivors: pNext, dark: dark, p: dark / N, N: N };",
    "var left = Math.round(N * (p * sv.dark + (1 - p) * sv.light)); dark = randomness ? binomial(left, pNext, rng) : pNext * left; return { sD: sv.dark, sL: sv.light, pSurvivors: pNext, dark: dark, p: dark / N, N: left };"),
  // more
  'survival slope 0.3': s => s.replace('0.4 + 0.4 * s, light: 0.8 - 0.4 * s', '0.45 + 0.3 * s, light: 0.75 - 0.3 * s'),
  'nextFreq without the light term': s => s.replace('return d / (d + l);', 'return d / (d + p * sL);'),
  'next share is just p sD': s => s.replace('return d / (d + l);', 'return d;'),
  'chance on but no draw': s => s.replace('var dark = randomness ? binomial(N, pNext, rng) : pNext * N;', 'var dark = pNext * N;'),
  'chance draws from the old share': s => s.replace('var dark = randomness ? binomial(N, pNext, rng) : pNext * N;', 'var dark = randomness ? binomial(N, p, rng) : pNext * N;'),
  'binomial off by one': s => s.replace('for (var i = 0; i < n; i++) if (rng() < p) k++;', 'for (var i = 0; i <= n; i++) if (rng() < p) k++;'),
  'birds take the survival share': s => s.replace('var nD = Math.round(dark.length * (1 - sv.dark)), nL = Math.round(light.length * (1 - sv.light));',
    'var nD = Math.round(dark.length * sv.dark), nL = Math.round(light.length * sv.light);'),
  'predation repaints a moth': s => s.replace('dark: m.dark, taken: !!hit[i]', 'dark: hit[i] ? !m.dark : m.dark, taken: !!hit[i]'),
  'drawn counts not capped at 200': s => s.replace('var shown = Math.min(N, SHOWN);', 'var shown = N;'),
  'moths may overlap': s => s.replace('var jx = Math.max(0, cell.w - cell.mothW), jy = Math.max(0, cell.h - cell.mothH);', 'var jx = cell.w, jy = cell.h;'),
  'footprint ignores the tilt': s => s.replace('mothW: 34, mothH: 26', 'mothW: 30, mothH: 20'),
  'percent to no decimals': s => s.replace('return (Math.round(p * 1000) / 10).toFixed(1);', 'return String(Math.round(p * 100));'),
  'dark advantage on clean bark': s => s.replace("(sv.dark > sv.light ? 'Dark' : 'Light')", "(sv.dark > sv.light ? 'Light' : 'Dark')"),
  'phases out of order': s => s.replace("var PHASES = ['predation', 'survivors', 'reproduction'];", "var PHASES = ['survivors', 'predation', 'reproduction'];")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(failed ? `ns-model: ${passed} passed, ${failed} FAILED` : `ns-model: ${passed} passed (${Object.keys(MUTANTS).length} mutants killed)`);
process.exit(failed ? 1 : 0);
