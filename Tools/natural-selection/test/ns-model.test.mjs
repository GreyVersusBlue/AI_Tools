// ns-model.test.mjs — SelectionModel (Tools/natural-selection/ns-model.js), 146 Natural Selection (S10 part 1,
// AI-244: the moths). The spec's "Done when" for the moth model: survival(1) = dark 0.8, light 0.4; survival(0) =
// 0.4, 0.8; survival(0.5) equal; nextFreq(0.5, 0.8, 0.4) = 0.6667 then again 0.8; nextFreq(p, 0.6, 0.6) = p; s = 0
// from p = 0.5 gives 0.3333; the same seed gives the same run; N = 20000 with chance events on, one generation from
// p = 0.5 at s = 1 lands at 0.667 +/- 0.01. Also what the picture is built from: the drawn counts, the taken counts,
// moths never overlapping, no moth changing colour between phases.
// THE FINCHES (part 2, AI-275): best beak 7 + 5 H; w(b) = exp(-(b - best)^2 / 4.5); from N(9, 1) with best 11 the
// survivors' mean is 9.615 +/- 0.03 (exact (9 * 2.25 + 11 * 1) / 3.25, also checked by numerical integration) and with
// best 9 it stays 9.00 +/- 0.03; the young refill the population to N; the founders are N(9, 1); each child is a
// survivor's beak + N(0, v); the histogram counts every bird once. Then a checker over many seeds and settings, for both
// examples: shares and counts sum right, selection pushes the trait the stated way at every setting, and drift with no
// selection stays within bounds and has no lean. Then the spec's mutants (swap sD and sL; drop the refill, for the
// moths and the finches) and more, each of which must fail.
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

function check({ M, G }, full) {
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
  // 7. THE FINCHES
  eq([M.FINCH.hardness.min, M.FINCH.hardness.max, M.FINCH.hardness.step, M.FINCH.hardness.value], [0, 100, 5, 40], 'seed hardness 0..100 step 5, default 40');
  eq([M.FINCH.vary.min, M.FINCH.vary.max, M.FINCH.vary.step, M.FINCH.vary.value], [0.1, 0.6, 0.1, 0.3], 'parent-child difference 0.1..0.6 step 0.1, default 0.3');
  eq([M.FINCH.size.min, M.FINCH.size.max, M.FINCH.size.step, M.FINCH.size.value], [20, 500, 10, 200], 'finch population 20..500 step 10, default 200');
  eq([M.FINCH.mean, M.FINCH.sd, M.FINCH.width], [9, 1, 1.5], 'founders N(9.0, 1.0); survival width 1.5 mm');
  eq([0, 0.4, 0.8, 1].map(M.bestBeak), [7, 9, 11, 12], 'best beak 7 + 5 H: 7, 9 (default, no selection), 11, 12 mm');
  ok(near(M.beakSurvival(9, 9), 1, 1e-12) && near(M.beakSurvival(10.5, 9), Math.exp(-0.5), 1e-12) && near(M.beakSurvival(6, 9), Math.exp(-2), 1e-12), 'w(b) = exp(-(b - best)^2 / (2 * 1.5^2))');
  ok(near(M.beakSurvival(8, 9), M.beakSurvival(10, 9), 1e-12), 'w is symmetric about the best beak');
  // the spec's numbers, over a large population
  for (const seed of full ? [1, 2, 3] : [1]) {
    const r = G.rng('finch' + seed), b = M.founders(100000, r);
    ok(near(M.mean(b), 9, 0.01), `founders' mean 9.0 (seed ${seed}: ${M.mean(b)})`);
    const mb = M.mean(b), sd = Math.sqrt(M.mean(b.map(x => (x - mb) ** 2)));
    ok(near(sd, 1, 0.01), `founders' sd 1.0 (seed ${seed}: ${sd})`);
    const hard = M.starve(b, 0.8, r), even = M.starve(b, 0.4, r);
    ok(near(M.mean(hard.survivors), 9.615, 0.03), `best beak 11: the survivors' mean is 9.615 +/- 0.03 (seed ${seed}: ${M.mean(hard.survivors)})`);
    ok(near(M.mean(even.survivors), 9.0, 0.03), `best beak 9: the survivors' mean stays 9.00 +/- 0.03 (seed ${seed}: ${M.mean(even.survivors)})`);
    ok(near(hard.survivors.length / b.length, Math.sqrt(2.25 / 3.25) * Math.exp(-4 / 6.5), 0.005), `best beak 11: the share that survives is sqrt(2.25/3.25) e^(-4/6.5) = 0.449 (seed ${seed}: ${hard.survivors.length / b.length})`);
    ok(hard.alive.length === b.length && hard.died + hard.survivors.length === b.length, 'starve: alive and died account for every bird');
    const young = M.breed(hard.survivors, 100000, 0.3, r);
    ok(young.length === 100000, 'the young refill the population to N');
    ok(near(M.mean(young), M.mean(hard.survivors), 0.01), `the young's mean is the survivors' mean (${M.mean(young)} vs ${M.mean(hard.survivors)})`);
    const ms = M.mean(hard.survivors), my = M.mean(young);
    const sv = M.mean(hard.survivors.map(x => (x - ms) ** 2)), yv = M.mean(young.map(x => (x - my) ** 2));
    ok(near(yv, sv + 0.09, 0.02), `the young's variance is the survivors' plus v^2 = 0.09 (${yv} vs ${sv} + 0.09)`);
  }
  { // the exact survivors' mean by integration: integral b phi(b) w(b) / integral phi(b) w(b)
    let num = 0, den = 0;
    for (let b = 1; b <= 17; b += 0.0005) { const f = Math.exp(-((b - 9) ** 2) / 2) * M.beakSurvival(b, 11); num += b * f; den += f; }
    ok(near(num / den, (9 * 2.25 + 11 * 1) / 3.25, 1e-6), `by integration the survivors' mean is (9 * 2.25 + 11) / 3.25 = 9.61538 (got ${num / den})`);
  }
  for (const N of [20, 200, 500]) {
    const g = M.finchGeneration(M.founders(N, G.rng(N)), 0.6, 0.3, G.rng(N + 1));
    ok(g.N === N && g.beaks.length === N, `one generation refills to N = ${N}`);
  }
  eq(M.breed([], 50, 0.3, G.rng(1)), [], 'no survivors, no young');
  ok(M.breed([10], 30, 0.3, G.rng(2)).every(x => Math.abs(x - 10) < 0.3 * 5), 'every young bird is near its parent');
  { const b = M.founders(500, G.rng(3)), h = M.histogram(b); eq([h.length, h.reduce((a, c) => a + c, 0)], [20, 500], 'the histogram: twenty 0.5 mm bars from 5 to 15 mm holding every bird'); }
  eq(M.histogram([5, 5.49, 5.5, 14.99, 15, 3, 20]), [3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3], 'bars are [lo, lo + 0.5); a beak past either end goes in the end bar');
  { const b = [8, 9, 10, 11], al = [true, false, true, false]; eq(M.histogram(b, al).reduce((a, c) => a + c, 0), 2, 'the survivors-only histogram counts only the living'); }
  eq(JSON.stringify(M.finchRun({ N: 200, hardness: 0.8, vary: 0.3, generations: 12, rng: G.rng(77) })), JSON.stringify(M.finchRun({ N: 200, hardness: 0.8, vary: 0.3, generations: 12, rng: G.rng(77) })), 'finches: the same seed gives the same run');
  ok(JSON.stringify(M.finchRun({ N: 200, hardness: 0.8, vary: 0.3, generations: 12, rng: G.rng(77) })) !== JSON.stringify(M.finchRun({ N: 200, hardness: 0.8, vary: 0.3, generations: 12, rng: G.rng(78) })), 'finches: another seed gives another run');
  { const r = M.finchRun({ N: 20, hardness: 1, vary: 0.3, generations: 3, rng: () => 0.999999, beaks: [3, 3, 3] }); eq(r.length, 1, 'a run where no finch survives stops'); }

  // 8. THE CHECKER: many seeds and settings, both examples (on the real model only: it is the slow part)
  if (full) for (const N of [20, 200, 500]) for (const H of [0, 0.2, 0.4, 0.6, 1]) for (const seed of [1, 2, 3, 4]) {
    const r = G.rng(`chk${N}:${H}:${seed}`);
    let b = M.founders(N, r);
    for (let g = 0; g < 4; g++) {
      const st = M.starve(b, H, r), h = M.histogram(b), hs = M.histogram(b, st.alive);
      if (h.reduce((a, c) => a + c, 0) !== N || hs.reduce((a, c) => a + c, 0) !== st.survivors.length || st.died + st.survivors.length !== N) { bad.push(`finch counts do not sum (N ${N}, H ${H}, seed ${seed}, gen ${g})`); break; }
      if (!st.survivors.length) break;
      b = M.breed(st.survivors, N, 0.3, r);
      if (b.length !== N) { bad.push(`finch refill not N (N ${N})`); break; }
    }
  }
  if (full) for (const H of [0, 0.1, 0.2, 0.3, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
    let way = 0, total = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const r = M.finchRun({ N: 200, hardness: H, vary: 0.3, generations: 10, rng: G.rng(`way${H}:${seed}`) });
      if (r.length === 11) { total++; if ((H > 0.4) === (r[10] > 9)) way++; }
    }
    ok(total >= 28 && way === total, `hardness ${H}: the mean beak moves ${H > 0.4 ? 'deeper' : 'shallower'} in every run of 10 generations (${way}/${total})`);
  }
  if (full) for (const N of [20, 200, 500]) {
    let worst = 0, lean = 0;
    for (let seed = 1; seed <= 200; seed++) { const r = M.finchRun({ N, hardness: 0.4, vary: 0.3, generations: 10, rng: G.rng(`drift${N}:${seed}`) }); worst = Math.max(worst, Math.abs(r[10] - 9)); lean += (r[10] - 9) / 200; }
    const bound = N === 20 ? 1.2 : N === 200 ? 0.5 : 0.35;
    ok(worst < bound, `finches, no selection (best 9 mm), N ${N}: the mean drifts less than ${bound} mm in 10 generations over 200 seeds (worst ${worst.toFixed(3)})`);
    ok(Math.abs(lean) < 0.05, `and leans neither way (average ${lean.toFixed(4)})`);
  }
  if (full) for (const s of [0, 0.25, 0.5, 0.75, 1]) for (const p0 of [0.1, 0.5, 0.9]) for (const N of [20, 200]) {
    const r = M.run({ p0, N, soot: s, randomness: true, generations: 6, rng: G.rng(`m${s}:${p0}:${N}`) });
    if (!r.every(p => p >= 0 && p <= 1 && near(p * N, Math.round(p * N), 1e-9))) bad.push(`moths: a share outside 0..1 or not whole moths (s ${s}, p0 ${p0}, N ${N})`);
    const t = M.taken(M.population(p0, N, 540, 510, G.rng(1)), s, G.rng(2));
    if (t.dark + t.light !== Math.min(N, 200)) bad.push(`moths: drawn dark + light is not the drawn count (N ${N})`);
  }
  for (const s of full ? [0, 0.2, 0.4, 0.6, 0.8, 1] : [0, 1]) {
    let way = 0;
    for (let seed = 1; seed <= 30; seed++) { const r = M.run({ p0: 0.5, N: 200, soot: s, randomness: true, generations: 10, rng: G.rng(`mway${s}:${seed}`) }); if ((s > 0.5) === (r[10] > 0.5)) way++; }
    ok(way === 30, `bark ${s}: the dark share moves ${s > 0.5 ? 'up' : 'down'} in every run of 10 generations (${way}/30)`);
  }
  if (full) for (const N of [20, 200, 500]) {
    let worst = 0, lean = 0;
    for (let seed = 1; seed <= 200; seed++) { const r = M.run({ p0: 0.5, N, soot: 0.5, randomness: true, generations: 10, rng: G.rng(`mdrift${N}:${seed}`) }); worst = Math.max(worst, Math.abs(r[10] - 0.5)); lean += (r[10] - 0.5) / 200; }
    const bound = N === 20 ? 0.5 + 1e-9 : N === 200 ? 0.4 : 0.25, sd = Math.sqrt(0.25 * (1 - Math.pow(1 - 1 / N, 10)));
    ok(worst <= bound, `moths, no selection, N ${N}: the dark share drifts at most ${bound} in 10 generations (worst ${worst.toFixed(3)})`);
    ok(Math.abs(lean) < 3 * sd / Math.sqrt(200), `and leans neither way (average ${lean.toFixed(4)}, 3 standard errors ${(3 * sd / Math.sqrt(200)).toFixed(4)})`);
  }

  // finch words
  eq(M.finchGenWords(4, 9.615), 'Generation 4: mean beak depth 9.62 mm.', 'the finch generation sentence (2 decimals)');
  eq([M.hardnessWords(0), M.hardnessWords(0.4), M.hardnessWords(1)], ['Soft (0% hard)', '40% hard', 'Hard (100% hard)'], 'hardness words');
  eq(M.starveWords(61, 200), 'Starvation: 61 of the 200 finches did not get enough food from these seeds and died.', 'starvation sentence');
  eq([M.finchSurvivorWords(139, 9.2), M.finchSurvivorWords(1, 9.2), M.finchSurvivorWords(0, NaN)], ['Survivors: 139 finches are left to breed. Their mean beak depth is 9.20 mm.', 'Survivors: 1 finch is left to breed. Their mean beak depth is 9.20 mm.', 'Survivors: no finch is left to breed.'], 'survivor sentences');
  eq(M.finchReproductionWords(1, 9.21), 'Reproduction: the survivors’ young are generation 1, mean beak depth 9.21 mm.', 'finch reproduction sentence');
  eq(M.finchAdvantageWords(0.8), 'On these seeds, finches with beaks near 11.0 mm get the most food, so they survive more often.', 'finch advantage sentence');
  eq(M.FINCH_PHASE_NAMES, { predation: 'Starvation', survivors: 'Survivors', reproduction: 'Reproduction' }, 'finch phase names');

  // no sentence says a moth changes, chooses, needs or tries
  const said = [M.predationWords(t), M.survivorWords(t), M.reproductionWords(1, 0.05), M.advantageWords(0), M.advantageWords(1), M.advantageWords(0.5), M.genWords(1, 0.5), M.fixedWords(0), M.fixedWords(1),
    M.finchGenWords(1, 9), M.starveWords(3, 20), M.finchSurvivorWords(17, 9), M.finchReproductionWords(1, 9), M.finchAdvantageWords(0), M.finchAdvantageWords(1), M.GONE_WORDS].join(' ');
  ok(!/\b(adapt|choose|chose|need|want|try|tries|turn|become|better|fitter)\w*/i.test(said), 'no sentence says a moth or finch adapts, chooses, needs, tries, turns or is better');
  return bad;
}

let passed = 0, failed = 0;
const main = check(load(), true);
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
  'phases out of order': s => s.replace("var PHASES = ['predation', 'survivors', 'reproduction'];", "var PHASES = ['survivors', 'predation', 'reproduction'];"),
  // the finches: the spec's (drop the refill) and more
  'finches: no refill (the young are one per survivor)': s => s.replace('for (var i = 0; i < N; i++) {\n      var parent', 'for (var i = 0; i < survivors.length; i++) {\n      var parent'),
  'finches: best beak 7 + 4 H': s => s.replace('return 7 + 5 * clamp', 'return 7 + 4 * clamp'),
  'finches: survival width 1.0': s => s.replace('mean: 9.0, sd: 1.0, width: 1.5', 'mean: 9.0, sd: 1.0, width: 1.0'),
  'finches: founders N(9, 1.5)': s => s.replace('mean: 9.0, sd: 1.0, width: 1.5', 'mean: 9.0, sd: 1.5, width: 1.5'),
  'finches: young are copies (v ignored)': s => s.replace('out.push(parent + v * normal(rng));', 'out.push(parent);'),
  'finches: parents from the whole population': s => s.replace('var young = breed(st.survivors, beaks.length, v, rng);', 'var young = breed(beaks, beaks.length, v, rng);'),
  'finches: survival is 1 - w': s => s.replace('var live = rng() < beakSurvival(beaks[i], bopt);', 'var live = rng() >= beakSurvival(beaks[i], bopt);'),
  'finches: normal without the sqrt': s => s.replace('return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);', 'return -2 * Math.log(u) * Math.cos(2 * Math.PI * v);'),
  'finches: histogram bars shifted': s => s.replace('out[clamp(Math.floor((beaks[i] - B.lo) / B.width), 0, n - 1)]++;', 'out[clamp(Math.round((beaks[i] - B.lo) / B.width), 0, n - 1)]++;'),
  'finches: survivors-only histogram counts the dead': s => s.replace('if (alive && !alive[i]) continue;', ''),
  'finches: words in 1 decimal': s => s.replace("function finchGenWords(gen, m) { return 'Generation ' + gen + ': mean beak depth ' + mm2(m)", "function finchGenWords(gen, m) { return 'Generation ' + gen + ': mean beak depth ' + mm1(m)")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(failed ? `ns-model: ${passed} passed, ${failed} FAILED` : `ns-model: ${passed} passed (${Object.keys(MUTANTS).length} mutants killed)`);
process.exit(failed ? 1 : 0);
