// ppf-model.test.mjs — PpfModel, PpfPresets and PpfSheet (Tools/trade-ppf/ppf-model.js, ppf-presets.js, ppf-sheet.js),
// 164 Trade & Opportunity Cost (PPF) (WH19, AI-490). The spec's "Done when" for the model, over 5,000 random models:
// the costs are reciprocal; absolute advantage is more output PER WORKER (never the larger total) and can be equal;
// comparative advantage is the lower cost, one country can hold the absolute advantage in both goods but never the
// comparative advantage in both, equal costs give 'neither'; the rate must lie between the two costs: strictly inside
// both gain, at an end the country whose own cost equals the rate gains nothing and the other gets all of it, outside
// is refused with words that name the country that would do better alone; after a trade no consumption is negative,
// what one country exports the other imports, the world totals add up, with the rate strictly inside and any amount
// above 0 each point is STRICTLY outside its own frontier, "more of both" is claimed only when it is true, an amount
// above what the seller has made is refused; no sentence makes a claim the numbers do not; the four trade presets
// each have a default that leaves both countries with more of both goods, the fifth has equal costs, the first agrees
// with TRADE_BASICS in 050; the custom numbers (0, blanks, decimals, the same name twice, long names, one country far
// larger); the chart scales; the worksheet's key matches the model. Then each rule is run against deliberately broken
// copies of the model, each of which must fail.
//   node Tools/trade-ppf/test/ppf-model.test.mjs   (npm run test:trade-ppf-model)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, 'Tools/trade-ppf', f), 'utf8');
const SRC = read('ppf-model.js'), PRE = read('ppf-presets.js'), SHEET = read('ppf-sheet.js');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx); vm.runInContext(PRE, ctx); vm.runInContext(SHEET, ctx);
  return { M: ctx.PpfModel, P: ctx.PpfPresets, S: ctx.PpfSheet };
}

let passed = 0, failed = 0;
function mkCheck(sink) {
  return (c, m) => { if (sink) { if (!c && sink.length < 3) sink.push(m); return !!c; } if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
}

/* a small seeded generator so a failure can be repeated */
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const GOODS = { a: { one: 'ton of grain', many: 'tons of grain', short: 'grain', axis: 'Grain' }, b: { one: 'machine', many: 'machines', short: 'machines', axis: 'Machines' } };
function randomSpec(r) {
  const pick = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const small = () => (r() < 0.7 ? pick(1, 12) : pick(1, 100));
  return { goods: GOODS, countries: [
    { name: 'Aurelia', workers: r() < 0.7 ? pick(1, 40) : pick(1, 1000), perWorker: { a: small(), b: small() } },
    { name: 'Brightmoor', workers: r() < 0.7 ? pick(1, 40) : pick(1, 1000), perWorker: { a: small(), b: small() } }] };
}

function runAll(env, report, N) {
  const { M, P, S } = env;
  const PRL = p => P.label(p);
  const ok = mkCheck(report), eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const F = M.F;

  // ---- fractions and the one number rule
  eq(M.fmt(F(10)), '10', 'whole'); eq(M.fmt(F(1, 2)), '0.5', 'half'); eq(M.fmt(F(1, 10)), '0.1', 'tenth'); eq(M.fmt(F(1, 4)), '0.25', 'quarter');
  eq(M.fmt(F(3, 4)), '0.75', 'three quarters'); eq(M.fmt(F(1, 3)), '1/3', 'third stays a fraction'); eq(M.fmt(F(5, 3)), '5/3', 'five thirds'); eq(M.fmt(F(21, 2)), '10.5', 'ten and a half');
  eq(M.fmt(F(1, 20)), '0.05', 'twentieth'); eq(M.fmt(F(0)), '0', 'zero'); eq(M.fmt(F(-3, 2)), '-1.5', 'negative');
  eq(M.fmt(F(6, 4)), '1.5', 'reduced first'); eq(M.cmp(F(1, 3), F(2, 6)), 0, 'equal fractions compare equal');
  eq(M.phrase(GOODS.b, F(1, 10)), '0.1 machine', 'less than one is singular'); eq(M.phrase(GOODS.b, F(1)), '1 machine', 'one'); eq(M.phrase(GOODS.b, F(2)), '2 machines', 'two'); eq(M.phrase(GOODS.b, F(0)), '0 machines', 'zero is plural');

  // ---- the numbers of the model
  const spec0 = P.byId('grain-machines').spec;
  eq(M.opportunityCost(spec0.countries[0]), { a: F(1, 10), b: F(10) }, 'Aurelia costs');
  eq(M.maxOutput(spec0.countries[1]), { a: 40, b: 20 }, 'Brightmoor most');

  const R = rng(20261224);
  let nSmall = 0, nBoth = 0, nEqual = 0, nInside = 0, nEnd = 0, nOut = 0, nMore = 0, nNotMore = 0, nBiggerAbs = 0;
  for (let t = 0; t < N; t++) {
    const spec = randomSpec(R), [c0, c1] = spec.countries;
    // reciprocity
    [c0, c1].forEach((c, i) => {
      const oc = M.opportunityCost(c);
      ok(M.cmp(M.mul(oc.a, oc.b), F(1)) === 0, `costs are reciprocal (model ${t}, country ${i})`);
      ok(M.cmp(oc.a, F(c.perWorker.b, c.perWorker.a)) === 0, `cost of A is b/a (model ${t})`);
    });
    // absolute: per worker, never the total
    const absA = M.absoluteAdvantage(spec, 'a'), absB = M.absoluteAdvantage(spec, 'b');
    ok(absA === (c0.perWorker.a > c1.perWorker.a ? 0 : c1.perWorker.a > c0.perWorker.a ? 1 : 'neither'), `absolute A (model ${t})`);
    ok(absB === (c0.perWorker.b > c1.perWorker.b ? 0 : c1.perWorker.b > c0.perWorker.b ? 1 : 'neither'), `absolute B (model ${t})`);
    if (M.maxOutput(c0).a > M.maxOutput(c1).a && c0.perWorker.a < c1.perWorker.a) nBiggerAbs++;
    // comparative: the lower cost; never in both; equal -> neither
    const ca = M.comparativeAdvantage(spec);
    const x0 = c0.perWorker.b * c1.perWorker.a, x1 = c1.perWorker.b * c0.perWorker.a;   // cost of A: c0 vs c1 as a cross product
    if (x0 === x1) { nEqual++; ok(ca.a === 'neither' && ca.b === 'neither' && ca.equal, `equal costs give neither (model ${t})`); }
    else {
      ok(ca.a === (x0 < x1 ? 0 : 1), `comparative A is the lower cost (model ${t})`);
      ok(ca.b === 1 - ca.a, `comparative B is the other country, never both (model ${t})`);
      ok(ca.a !== ca.b, `never the comparative advantage in both (model ${t})`);
    }
    if (M.betterAtBoth(spec) !== null) nBoth++;
    ok((M.betterAtBoth(spec) === null) === !(absA !== 'neither' && absA === absB), `betterAtBoth (model ${t})`);

    // the range and the rate
    const rg = M.tradeRange(spec);
    ok(rg.exists === !ca.equal, `a range exists unless the costs are equal (model ${t})`);
    if (!rg.exists) {
      const ch = M.checkRate(spec, { p: 1, q: 1 });
      ok(!ch.ok && ch.kind === 'none' && /no gain from trade/.test(ch.words), `equal costs refuse every rate and say no gain (model ${t})`);
      ok(M.afterTrade(spec, { p: 1, q: 1 }, 1).ok === false, `no trade is drawn for equal costs (model ${t})`);
      ok(M.rateOptions(spec).length === 0 && M.defaultTrade(spec) === null, `no rates offered for equal costs (model ${t})`);
      continue;
    }
    if (M.defaultTrade(spec) === null) {
      nSmall++;
      ok(M.validate(spec).some(e => e.field === 'spec' && /too little/.test(e.msg)), `a scenario too small to trade once is refused by validate (model ${t})`);
      ok(M.rateOptions(spec).filter(o => o.kind === 'inside').every(o => M.lotsInfo(spec, o).max === 0), `... and no inside rate allows one lot (model ${t})`);
      continue;
    }
    const lo = rg.lo, hi = rg.hi, e = rg.exporter, i = rg.importer;
    ok(M.cmp(lo, hi) < 0, `lo < hi (model ${t})`);
    ok(e === ca.a, `the exporter of A is the comparative advantage in A (model ${t})`);
    // rates: the ends, just inside, just outside
    const cand = [{ p: lo.n, q: lo.d, want: 'low-end' }, { p: hi.n, q: hi.d, want: 'high-end' }];
    const sm = M.simplestBetween(lo, hi); ok(sm !== null && M.cmp(sm, lo) > 0 && M.cmp(sm, hi) < 0, `the simplest rate is strictly inside (model ${t})`);
    cand.push({ p: sm.n, q: sm.d, want: 'inside' });
    const mid = M.div(M.add(lo, hi), F(2)); cand.push({ p: mid.n, q: mid.d, want: 'inside' });
    const below = M.div(lo, F(2)); cand.push({ p: below.n, q: below.d, want: 'outside-low' });
    const above = M.mul(hi, F(2)); cand.push({ p: above.n, q: above.d, want: 'outside-high' });
    for (const c of cand) {
      const kind = M.rateKind(spec, c);
      ok(kind === c.want, `rate ${c.p}/${c.q} is ${c.want} not ${kind} (model ${t})`);
      const ch = M.checkRate(spec, c);
      if (c.want === 'inside') {
        nInside++;
        ok(ch.ok && /both countries can gain/.test(ch.words), `inside is allowed and says both can gain (model ${t})`);
        for (const lots of [1, Math.max(1, Math.floor(M.lotsInfo(spec, c).max / 2)), M.lotsInfo(spec, c).max]) {
          if (lots < 1 || lots > M.lotsInfo(spec, c).max) continue;
          const res = M.afterTrade(spec, c, lots);
          ok(res.ok, `a trade of ${lots} is allowed (model ${t})`);
          if (!res.ok) continue;
          // strictly outside both frontiers
          ok(res.outside[0] && res.outside[1], `both points strictly outside the frontier, model ${t}, lots ${lots}, rate ${c.p}/${c.q}`);
          ok(res.side[0] === 'outside' && res.side[1] === 'outside', `side is outside (model ${t})`);
          afterChecks(res, spec, c, lots, t, ok);
        }
        // one more than the seller has made is refused
        const K = M.lotsInfo(spec, c).max;
        const over = M.afterTrade(spec, c, K + 1);
        ok(!over.ok && over.kind === 'too-many', `more than the seller made is refused (model ${t})`);
        ok(!M.afterTrade(spec, c, -1).ok && !M.afterTrade(spec, c, 1.5).ok, `a negative or fractional amount is refused (model ${t})`);
      } else if (c.want === 'low-end' || c.want === 'high-end') {
        nEnd++;
        ok(ch.ok && /gains nothing/.test(ch.words), `an end is allowed and says one gains nothing (model ${t})`);
        const named = c.want === 'low-end' ? M.cleanName(spec.countries[e].name) : M.cleanName(spec.countries[i].name);
        ok(ch.words.indexOf(named + ' gains nothing') >= 0, `the end names the right country (model ${t})`);
        const K = M.lotsInfo(spec, c).max;
        for (const lots of [1, K]) {
          if (lots < 1 || lots > K) continue;
          const res = M.afterTrade(spec, c, lots);
          ok(res.ok, `an end trade is allowed (model ${t})`);
          if (!res.ok) continue;
          const none = c.want === 'low-end' ? e : i, all = 1 - none;
          ok(res.side[none] === 'on' && !res.outside[none], `at an end the country whose cost equals the rate is exactly on its frontier (model ${t})`);
          ok(res.side[all] === 'outside' && res.outside[all], `at an end the other country is outside (model ${t})`);
          ok(!res.bothBetter && !res.moreOfBoth[none], `at an end not both better off (model ${t})`);
          ok(/gains nothing/.test(M.gainWords(spec, res)), `the gain words say it (model ${t})`);
          afterChecks(res, spec, c, lots, t, ok);
        }
      } else {
        nOut++;
        ok(!ch.ok && /^Not allowed/.test(ch.words), `outside is refused with words (model ${t})`);
        const better = c.want === 'outside-low' ? e : i;
        ok(ch.better === better, `the refusal names the country that does better alone (model ${t})`);
        ok(ch.words.indexOf(M.cleanName(spec.countries[better].name) + ' does better') >= 0, `the words name it (model ${t})`);
        ok(!M.afterTrade(spec, c, 1).ok, `no trade at a refused rate (model ${t})`);
      }
    }
    // the offered amounts: bothBetter is exactly the set where each has more of both
    const dflt = M.defaultTrade(spec);
    ok(dflt !== null && M.rateKind(spec, dflt.rate) === 'inside', `the default rate is strictly inside (model ${t})`);
    const info = M.lotsInfo(spec, dflt.rate);
    let brute = [];
    for (let k = 1; k <= Math.min(info.max, 60); k++) { const r = M.afterTrade(spec, dflt.rate, k); if (r.ok && r.bothBetter) brute.push(k); }
    if (info.bestLots === null) { ok(brute.length === 0 || info.max > 60, `no amount exists when bestLots is null (model ${t})`); }
    else {
      ok(M.afterTrade(spec, dflt.rate, info.bestLots).bothBetter, `bestLots leaves both with more of both (model ${t})`);
      if (info.max <= 60) ok(brute[0] === info.bothBetter.from && brute[brute.length - 1] === info.bothBetter.to && brute.length === info.bothBetter.to - info.bothBetter.from + 1, `the better-for-both range is exact (model ${t})`);
    }
    if (dflt.bothBetter) nMore++; else nNotMore++;
    // no sentence claims more of both unless true
    if (info.max >= 1) {
      for (const lots of [1, Math.max(1, Math.floor(info.max / 3)), info.max]) {
        if (lots > info.max) continue;
        const res = M.afterTrade(spec, dflt.rate, lots);
        for (let k = 0; k < 2; k++) {
          const w = M.gainWordsFor(spec, res, k);
          const claims = /more of both goods/.test(w);
          ok(claims === res.moreOfBoth[k], `"more of both" is said exactly when true (model ${t}, country ${k}, lots ${lots}): ${w}`);
          ok(/outside its own frontier/.test(w) === res.outside[k], `"outside" exactly when outside (model ${t})`);
          // the numbers in the sentence are the model's
          const ga = res.gain[k].a, gb = res.gain[k].b;
          ok(w.indexOf(M.diffWords(spec.goods.a, ga)) >= 0 && w.indexOf(M.diffWords(spec.goods.b, gb)) >= 0, `the differences in the words are the model's (model ${t})`);
        }
      }
    }
    // the words for advantage name the right country
    const cw = M.comparativeWords(spec, 'a'), cwb = M.comparativeWords(spec, 'b');
    ok(cw.indexOf(M.cleanName(spec.countries[ca.a].name) + ' has the comparative advantage in grain') >= 0, `comparative words A name the right country (model ${t})`);
    ok(cwb.indexOf(M.cleanName(spec.countries[ca.b].name) + ' has the comparative advantage in machines') >= 0, `comparative words B name the right country (model ${t})`);
    for (const g of ['a', 'b']) {
      const w = M.absoluteWords(spec, g), a = M.absoluteAdvantage(spec, g);
      if (a === 'neither') ok(/neither has the absolute advantage/.test(w), `equal per worker says neither (model ${t})`);
      else ok(w.indexOf(M.cleanName(spec.countries[a].name) + ' has the absolute advantage') >= 0 && /Per worker/.test(w), `absolute words name the right country, per worker (model ${t})`);
    }
    const bw = M.bothWords(spec), bb = M.betterAtBoth(spec);
    ok((bw === '') === (bb === null), `the both-goods sentence appears exactly when one country has both (model ${t})`);
    if (bb !== null) ok(bw.indexOf(M.cleanName(spec.countries[bb].name) + ' has the absolute advantage in both goods') >= 0 || /costs are the same/.test(bw), `the both-goods words name the country (model ${t})`);
  }
  ok(nEqual > N / 250 && nBoth > N / 25 && nInside > N && nEnd > N && nOut > N && nMore > N / 50, `the random models cover the cases (equal ${nEqual}, both ${nBoth}, inside ${nInside}, end ${nEnd}, out ${nOut}, both-better ${nMore})`);
  ok(nSmall > N / 1000, `some models are too small to trade (${nSmall})`);
  ok(nBiggerAbs > N / 100, `some models have the larger total and the lower per-worker output (${nBiggerAbs})`);
  ok(nNotMore > N / 500, `some models have no amount that leaves both with more of both (${nNotMore}): the page must not claim it there`);


  // ---- what each step says: nothing of a later step, and no wrong claim
  const specsForSteps = P.PRESETS.map(p => p.spec);
  for (let t = 0; t < Math.min(300, N); t++) specsForSteps.push(randomSpec(R));
  specsForSteps.forEach((spec, idx) => {
    if (M.validate(spec).length) return;
    const d = M.defaultTrade(spec), res = d ? M.afterTrade(spec, d.rate, d.lots) : null;
    const lotsList = d ? [0, d.lots, d.max] : [null];
    lotsList.forEach(lots => {
      const r = d ? M.afterTrade(spec, d.rate, lots) : null;
      const texts = [0, 1, 2, 3, 4, 5].map(st => M.stepText(spec, st, r));
      const all = st => [texts[st].top].concat(texts[st].countries, [texts[st].world]).join(' ');
      for (let st = 0; st <= 5; st++) {
        const w = all(st);
        if (st < 5) ok(!/\bgain/i.test(w), `step ${st} does not say gain (spec ${idx}): ${w}`);
        if (st <= 3) ok(!/\b(sells|buys|rate|lots)\b|between|World, no trade/i.test(w), `step ${st} does not give away the trade (spec ${idx}): ${w}`);
        if (st <= 2) ok(!/specializ|every worker makes|none of the other/i.test(w), `step ${st} does not give away specializing (spec ${idx})`);
        if (st === 0) ok(!/cost|advantage|opportunity/i.test(w), `step 0 does not say cost or advantage (spec ${idx}): ${w}`);
        if (st <= 1) ok(!/advantage|comparative|absolute/i.test(w), `step ${st} does not say advantage (spec ${idx})`);
        if (st <= 4) ok(!/hatched/i.test(w), `step ${st} does not say hatched`);
      }
      const g = all(5);
      if (r && r.ok) {
        ok(/More of both/.test(g) === (r.lots > 0 && (r.moreOfBoth[0] || r.moreOfBoth[1])), `Gains says "More of both" only for a country that has it (spec ${idx})`);
        [0, 1].forEach(k => { const line = texts[5].countries[k]; ok(/More of both/.test(line) === (r.lots > 0 && r.moreOfBoth[k]), `country ${k}'s line (spec ${idx})`); });
        ok(/each country ends outside its own frontier/i.test(texts[5].top) === (r.lots > 0 && r.outside[0] && r.outside[1]), `the Gains headline says "outside" only when both are (spec ${idx})`);
        ok(/with more of both goods/.test(texts[5].top) === (r.lots > 0 && r.bothBetter), `the Gains headline says "more of both" only when true (spec ${idx})`);
        ok(/gains nothing/.test(texts[5].top) === (r.lots > 0 && !(r.outside[0] && r.outside[1])), `the Gains headline says one gains nothing only when true (spec ${idx})`);
        ok(/hatched/.test(texts[5].top) === (r.lots > 0), `hatched is promised only when a trade is drawn (spec ${idx})`);
      } else {
        ok(/no gain from trade/i.test(g) && /no gain is drawn/.test(g), `equal costs: Gains says no gain and draws none (spec ${idx})`);
        ok(texts[4].countries.every(x => x === '') && texts[3].countries.every(x => x === ''), `equal costs: nothing is traded or specialized (spec ${idx})`);
      }
    });
    const dl = M.detailLines(spec, 5, res);
    ok(dl.length >= 12 && dl.every(x => typeof x === 'string' && x.length > 5), `the words list for every step (spec ${idx})`);
    ok(M.detailLines(spec, 2, res).every(x => !/\bgain\b|sells|buys/i.test(x)), `the words list up to Advantage says nothing later (spec ${idx})`);
  });

  // ---- fix pass 1: key question 8 is true at every rate and amount, what full specialization costs the world, the wording
  {
    let seen = { yes: 0, no: 0, less: 0, larger: 0 };
    const specs = P.PRESETS.map(p => p.spec);
    for (let t = 0; t < Math.min(600, N); t++) specs.push(randomSpec(R));
    specs.forEach((spec, idx) => {
      if (M.validate(spec).length) return;
      const rg = M.tradeRange(spec);
      // the sentence about the world making less: said exactly when full specialization leaves the world with less
      const mo = spec.countries.map(M.maxOutput);
      let loses = false;
      if (rg.exists) {
        const sa = mo[rg.exporter].a, sb = mo[rg.importer].b;
        loses = 2 * sa < mo[0].a + mo[1].a || 2 * sb < mo[0].b + mo[1].b;
      }
      ok((M.lossWarning(spec) !== '') === loses, `the world-makes-less sentence exactly when the world makes less (spec ${idx})`);
      if (!rg.exists) return;
      if (loses) seen.larger++;
      ok(!loses || M.lossWarning(spec).includes('(' + M.worldLoses(spec) + ')'), 'and it names the good');
      ok(/world ends up making less/.test(M.stepText(spec, 3, null).top) === loses, `Specialize says it exactly then (spec ${idx})`);
      const opts = M.rateOptions(spec).filter(o => o.kind !== 'outside-low' && o.kind !== 'outside-high');
      opts.forEach(o => {
        const info = M.lotsInfo(spec, o);
        [1, Math.max(1, Math.floor(info.max / 2)), info.max].forEach(lots => {
          if (lots < 1 || lots > info.max) return;
          const res = M.afterTrade(spec, o, lots);
          const top = M.stepText(spec, 5, res).top;
          ok(/world ends up making less/.test(top) === loses, `Gains says the world-makes-less sentence exactly then (spec ${idx})`);
          [0, 1].forEach(k => {
            const less = M.lessOf(spec, res, k);
            const line = M.stepText(spec, 5, res).countries[k];
            ok(/More of both/.test(line) === res.moreOfBoth[k], `"More of both" only where true (spec ${idx})`);
            ok(/Outside its own frontier, but with less/.test(line) === (res.outside[k] && !!less), `"but with less" exactly then (spec ${idx})`);
            ok(!/the gain/.test(line), 'no "the gain" in a country line');
          });
          // whenever a country ends outside its frontier (a shape is hatched) the caption names the shape
          ok(/hatched/.test(top) === (res.outside[0] || res.outside[1]), `a hatched shape is named in the caption (spec ${idx}): ${top}`);
          // the hatched shape is called the gain only when every country in it has no less of either good
          const noLoss = [0, 1].every(k => !M.lessOf(spec, res, k));
          if (res.outside[0] && res.outside[1]) ok(/is the gain\./.test(top) === noLoss, `"the gain" only if both keep at least as much of both goods (spec ${idx}): ${top}`);
          const sh = S.build(spec, o, lots), q8i = sh.questions.findIndex(q => /^Compare each country/.test(q.text)), a8 = sh.key.answers[q8i].text;
          [0, 1].forEach(k => {
            const name = M.cleanName(spec.countries[k].name), less = M.lessOf(spec, res, k);
            const seg = a8.split(/(?=Yes: |No: |[A-Z][^.]* is outside its own frontier, but has )/).find(x => x.indexOf(name) >= 0 && (x.startsWith('Yes: ' + name) || x.startsWith('No: ' + name) || x.startsWith(name + ' is outside')));
            ok(!!seg, `key 8 has a sentence for ${name} (spec ${idx}): ${a8.slice(0, 200)}`);
            if (!seg) return;
            if (res.side[k] === 'on') { ok(seg.startsWith('No: ') && /gains nothing/.test(seg), `key 8: on the frontier is "No ... gains nothing" (spec ${idx})`); seen.no++; }
            else if (less) { ok(/not simply better off/.test(seg) && seg.includes('less of one good (' + less + ')'), `key 8: less of a good is not "better off" (spec ${idx})`); seen.less++; }
            else { ok(seg.startsWith('Yes: ') && /outside its own frontier/.test(seg), `key 8: outside with no less is "Yes" (spec ${idx})`); seen.yes++; }
          });
          ok(!/undefined|NaN| {2}| ,|\.\./.test(a8) && /\.$/.test(a8.trim()), `key 8 is a clean sentence (spec ${idx})`);
          ok(sh.questions[q8i].text.includes('better off'), 'and it answers that question');
        });
      });
    });
    ok(seen.yes > 100 && seen.no > 50 && seen.less > 20 && seen.larger > 10, `the cases of key 8 are all covered (${JSON.stringify(seen)})`);
    ok(!/gains? nothing|both gain|lots?\b/i.test(M.detailLines(P.PRESETS[0].spec, 4, M.afterTrade(P.PRESETS[0].spec, { p: 3, q: 10 }, 3)).join(' ')), 'the words list through Trade has no gain and no "lots"');
    ok(!/effort/.test(M.detailLines(P.PRESETS[0].spec, 5, M.afterTrade(P.PRESETS[0].spec, { p: 3, q: 10 }, 3)).join(' ')), 'half the workers’ time, not effort');
    ok(!/\bat that rate\b/i.test(M.noGainWords(P.PRESETS[4].spec)) && M.noGainWords(P.PRESETS[4].spec).includes('2 loaves of bread for 1 scarf'), 'the equal-costs sentence names the rate');
    P.PRESETS.forEach(p => ok(!/better at both|equal|lower opportunity|comparative|absolute|gain|advantage/i.test(p.blurb + ' ' + PRL(p)), `${p.id}: the blurb and the label say nothing of the point`));
  }
  // ---- fix pass 2: a sentence that is true for countries of equal size, "the same ... as", whole words only
  {
    const two = (c0, c1, a, b) => { const s = JSON.parse(JSON.stringify(P.PRESETS[0].spec)); s.countries[0].workers = c0[0]; s.countries[0].perWorker = { a: c0[1], b: c0[2] }; s.countries[1].workers = c1[0]; s.countries[1].perWorker = { a: c1[1], b: c1[2] }; if (a) Object.assign(s.goods.a, a); if (b) Object.assign(s.goods.b, b); return s; };
    const even = two([10, 2, 4], [10, 4, 5]);
    ok(M.lossWarning(even) !== '', 'countries of equal size can lose world output too');
    const said = [3, 5].map(st => M.stepText(even, st, M.afterTrade(even, M.rateOptions(even).find(o => o.kind === 'inside'), 1)).top).join(' ') + M.detailLines(even, 3, null).join(' ');
    ok(!/larger country|too small to supply/i.test(said) && /one country would go on making some of both/.test(said), 'and nobody is called much larger: ' + said);
    // the claim itself: with ONE country making some of both, the world has no less of either good
    let tried = 0;
    for (let t = 0; t < 400; t++) {
      const sp = randomSpec(R); if (M.validate(sp).length || !M.worldLoses(sp)) continue; tried++;
      const m = sp.countries.map(M.maxOutput), wa = (m[0].a + m[1].a) / 2, wb = (m[0].b + m[1].b) / 2, rg = M.tradeRange(sp), e = m[rg.exporter], i = m[rg.importer];
      const mixE = e.b * (1 - Math.min(1, wa / e.a)) + i.b, mixI = e.a + i.a * (1 - Math.min(1, wb / i.b));
      ok((e.a >= wa && mixE >= wb - 1e-9) || (i.b >= wb && mixI >= wa - 1e-9), 'one country making some of both is enough: ' + JSON.stringify(sp.countries));
    }
    ok(tried > 10, 'on enough scenarios (' + tried + ')');
    const Z = M.F(0), g0 = P.PRESETS[0].spec, sa = g0.goods.a.short, sb = g0.goods.b.short;
    eq(M.vsNoTrade(g0, Z, Z), 'the same ' + sa + ' and the same ' + sb + ' as with no trade', 'both the same');
    eq(M.vsNoTrade(g0, Z, M.F(8)), 'the same ' + sa + ' as with no trade, and 8 more ' + g0.goods.b.many, 'one the same');
    eq(M.vsNoTrade(g0, M.F(-3), Z), 'the same ' + sb + ' as with no trade, and 3 fewer ' + g0.goods.a.many, 'the other the same');
    P.PRESETS.forEach(p => { if (!M.tradeRange(p.spec).exists) return; M.rateOptions(p.spec).filter(o => !/^outside/.test(o.kind)).forEach(o => { const mx = M.lotsInfo(p.spec, o).max; for (let l = 1; l <= mx; l++) { const r = M.afterTrade(p.spec, o, l), w = M.detailLines(p.spec, 5, r).concat(M.stepText(p.spec, 5, r).countries, S.build(p.spec, o, l).key.answers.map(x => x.text)).join(' | '); ok(!/the same [^.|]* than with/.test(w.replace(/as with no trade, and/g, '.')), p.id + ': never "the same ... than": ' + w); } }); });
    const pots = two([10, 6, 2], [10, 3, 6], { one: 'pot', many: 'pots', short: 'pottery' }, { one: 'loaf', many: 'loaves', short: 'bread' });
    const rp = M.afterTrade(pots, M.rateOptions(pots).find(o => o.kind === 'inside'), 1), line = M.stepText(pots, 5, rp, true).countries.join(' ');
    ok(/pottery/.test(line) && !/potteryt|\bpots?\b/.test(line), 'the short line has whole words: ' + line);
    ok(M.stepText(pots, 5, rp, true).world.includes('pottery') && M.stepText(pots, 5, rp, true).world.includes('bread'), 'the world line names its goods beside the short lines');
    ok(!M.stepText(pots, 5, rp, true, true).world.includes('pottery'), 'only the last resort leaves the names out');
    const alike = two([25, 9, 5], [9, 9, 9]), da = M.defaultTrade(alike), ra = M.afterTrade(alike, da.rate, da.lots);
    if (ok(M.lessOf(alike, ra, 0) && M.lessOf(alike, ra, 0) === M.lessOf(alike, ra, 1), 'a trade after which both have less of the same good')) {
      ok(/but both have less of one good \(/.test(M.stepText(alike, 5, ra).top), 'is said once: ' + M.stepText(alike, 5, ra).top);
      ok(!/world ends up/.test(M.stepText(alike, 5, ra, true, true).top) && /world ends up/.test(M.stepText(alike, 3, ra, true, true).top), 'the last resort leaves the world sentence to Specialize');
    }
  }
  // ---- the presets
  const ids = P.PRESETS.map(p => p.id);
  eq(ids.length, 5, 'five presets');
  let sig = new Set();
  P.PRESETS.forEach(p => {
    ok(M.validate(p.spec).length === 0, `${p.id} is a valid scenario`);
    const rg = M.tradeRange(p.spec);
    if (p.id === 'equal-costs') { ok(!rg.exists && M.comparativeAdvantage(p.spec).equal, 'the fifth has equal costs'); return; }
    const d = M.defaultTrade(p.spec);
    ok(d && d.bothBetter && M.rateKind(p.spec, d.rate) === 'inside', `${p.id}: a default rate strictly inside with an amount that leaves both with more of both`);
    const res = M.afterTrade(p.spec, d.rate, d.lots);
    ok(res.ok && res.bothBetter && res.outside[0] && res.outside[1], `${p.id}: the default trade has both better off`);
    ok(d.p === undefined && d.rate.p <= 5 && d.rate.q <= 10, `${p.id}: the default rate is small enough to do in the head`);
    ok(M.rateOptions(p.spec).length >= 3, `${p.id}: the rates offered`);
    const bw = M.betterAtBoth(p.spec);
    sig.add(JSON.stringify([rg.exporter, bw]));
    [0, 1].forEach(k => ok(p.spec.countries[k].workers >= 8, `${p.id}: enough workers to split`));
  });
  ok(sig.size >= 3, `the presets do not share one answer pattern (${sig.size} patterns)`);
  ok(P.PRESETS.filter(p => M.tradeRange(p.spec).exists).some(p => M.tradeRange(p.spec).exporter === 0) && P.PRESETS.filter(p => M.tradeRange(p.spec).exists).some(p => M.tradeRange(p.spec).exporter === 1), 'the country that sells good A is sometimes the first, sometimes the second');
  ok(P.PRESETS.some(p => M.betterAtBoth(p.spec) !== null && M.tradeRange(p.spec).exists), 'one preset has a country better at both goods but still a comparative advantage in one');
  ok(P.PRESETS.some(p => ['a', 'b'].some(g => M.absoluteAdvantage(p.spec, g) === 'neither')), 'one preset shows an equal absolute advantage (neither)');
  // the first preset agrees with 050's TRADE_BASICS
  const crcg = fs.readFileSync(path.join(site, 'Tools/civics-role-card-generator/crcg-templates.js'), 'utf8');
  const m1 = crcg.match(/a worker in Aurelia can grow (\d+) tons of grain or build (\d+) machine/), m2 = crcg.match(/a worker in Brightmoor can grow (\d+) tons of grain or build (\d+) machines/);
  ok(!!m1 && !!m2, 'TRADE_BASICS has the Aurelia and Brightmoor numbers');
  if (m1 && m2) {
    eq([spec0.countries[0].perWorker.a, spec0.countries[0].perWorker.b, spec0.countries[1].perWorker.a, spec0.countries[1].perWorker.b], [+m1[1], +m1[2], +m2[1], +m2[2]], 'the first preset has the numbers of TRADE_BASICS');
    const co = crcg.match(/each machine costs Aurelia (\d+) tons of grain it could have grown, and costs Brightmoor only (\d+) tons/);
    eq([M.fmt(M.opportunityCost(spec0.countries[0]).b), M.fmt(M.opportunityCost(spec0.countries[1]).b)], [co[1], co[2]], 'its machine costs are the ones 050 says');
  }
  // no real countries or opinions in the invented data
  const nameText = JSON.stringify(P.PRESETS.map(p => [p.title, p.blurb, p.spec.countries.map(c => c.name)]));
  ok(!/tariff|quota|should|ought|embargo|free trade|protection/i.test(nameText), 'no trade-policy wording in the presets');
  ok(!/\b(United|America|China|Mexico|Canada|Japan|India|Russia|France|Germany|Brazil|Italy|Spain|Korea|Egypt|Kenya)\b/.test(nameText), 'no real country names');

  // ---- the custom numbers
  const pw = (t, lo, hi) => M.parseWhole(t, lo, hi, 'the number of workers');
  ok(!pw('', 1, 1000).ok && /Enter/.test(pw('', 1, 1000).msg), 'blank is refused with a word');
  ok(!pw('0', 1, 1000).ok && /at least 1/.test(pw('0', 1, 1000).msg), '0 is refused');
  ok(!pw('2.5', 1, 1000).ok && /whole number/.test(pw('2.5', 1, 1000).msg), 'a decimal is refused');
  ok(!pw('2,5', 1, 1000).ok, 'a decimal comma is refused');
  ok(!pw('-3', 1, 1000).ok && !pw('abc', 1, 1000).ok && !pw('1e3', 1, 1000).ok, 'negatives and words are refused');
  ok(!pw('1001', 1, 1000).ok && /1000 or fewer/.test(pw('1001', 1, 1000).msg), 'too many is refused');
  ok(pw(' 12 ', 1, 1000).ok && pw(' 12 ', 1, 1000).value === 12, 'spaces are fine');
  const base = () => JSON.parse(JSON.stringify(P.PRESETS[0].spec));
  let v = base(); v.countries[1].name = ' aurelia '; ok(M.validate(v).some(e => e.field === 'c1name'), 'the same name twice (any case, spaces) is refused');
  v = base(); v.countries[0].name = '   '; ok(M.validate(v).some(e => e.field === 'c0name'), 'a blank name is refused');
  v = base(); v.countries[0].name = 'x'.repeat(25); ok(M.validate(v).some(e => e.field === 'c0name'), 'a name over 24 characters is refused');
  v = base(); v.countries[0].name = 'x'.repeat(24); ok(M.validate(v).length === 0, 'a name of 24 characters is fine');
  v = base(); v.goods.b = { one: 'grain', many: 'grain', short: 'GRAIN', axis: 'grain' }; ok(M.validate(v).some(e => e.field === 'gb'), 'the same good twice is refused');
  v = base(); v.countries[0].perWorker.a = 0; ok(M.validate(v).some(e => e.field === 'c0a'), 'zero output is refused');
  v = base(); v.countries[0].workers = 1.5; ok(M.validate(v).some(e => e.field === 'c0workers'), 'a decimal worker count is refused');
  v = base(); v.countries[1].workers = 1000; v.countries[0].workers = 1;
  ok(M.validate(v).length === 0, 'one country far larger is valid');
  const big = M.chartScales(v, null, false);
  ok(!big.shared && /different scales/.test(big.note), 'one country far larger: the graphs say they differ');
  const same = M.chartScales(P.PRESETS[0].spec, null, false); ok(same.shared && same.note === '', 'similar sizes share a scale');
  // each axis covers what it must hold, with 4 to 8 steps
  for (let t = 0; t < Math.min(800, N); t++) {
    const spec = randomSpec(R); const d = M.defaultTrade(spec); const res = d ? M.afterTrade(spec, d.rate, d.lots) : null;
    const sc = M.chartScales(spec, res, !!res), ex = M.extents(spec, res, !!res);
    [0, 1].forEach(k => {
      ok(sc.scales[k].x.max >= ex[k].a && sc.scales[k].y.max >= ex[k].b, `axes cover the data (model ${t})`);
      ['x', 'y'].forEach(ax => { const s = sc.scales[k][ax]; const n = s.max / s.step; ok(Number.isInteger(n) && n >= 2 && n <= 8, `${n} steps (model ${t})`); });
    });
    ok(sc.shared === (sc.scales[0].x.max === sc.scales[1].x.max && sc.scales[0].y.max === sc.scales[1].y.max) || !sc.shared, 'shared means the same axes');
    ok(sc.shared ? sc.note === '' : /different scales/.test(sc.note), 'a note exactly when the scales differ');
  }

  // ---- the worksheet and its key from the same model
  for (let t = 0; t < Math.min(400, N); t++) {
    const spec = randomSpec(R), d = M.defaultTrade(spec);
    if (M.validate(spec).length) continue;
    const sh = S.build(spec, d ? d.rate : null, d ? d.lots : 0);
    ok(sh.questions.length === sh.key.answers.length, `a key line for every question (model ${t})`);
    ok(sh.equal === !M.tradeRange(spec).exists, `the sheet knows equal costs (model ${t})`);
    sh.table.rows.forEach((row, i) => {
      const c = spec.countries[i], m = M.maxOutput(c), oc = M.opportunityCost(c);
      eq(row.key, [String(m.a), String(m.b), M.fmt(oc.a), M.fmt(oc.b)], `the key's table is the model's (model ${t})`);
      eq(row.given, [M.cleanName(c.name), String(c.workers), String(c.perWorker.a), String(c.perWorker.b)], `the given table (model ${t})`);
    });
    sh.graphs.forEach((g, i) => { const m = M.maxOutput(spec.countries[i]); ok(g.xMax >= m.a && g.yMax >= m.b, `the blank graph reaches the frontier ends (model ${t})`); });
    if (sh.equal) { ok(sh.key.trade === null && !sh.questions.some(q => /rate/.test(q.text)) && sh.key.answers.some(a => /no gain from trade/.test(a.text)), `equal costs: no trade question, the key says no gain (model ${t})`); }
    else {
      const res = M.afterTrade(spec, sh.key.trade.rate, sh.key.trade.lots);
      ok(res.ok, `the sheet's trade is allowed (model ${t})`);
      const all = sh.key.answers.map(a => a.text).join(' ');
      ok(all.indexOf(M.tradeWords(spec, res)) >= 0 && all.indexOf(M.worldWords(spec, res)) >= 0, `the key says what the board says (model ${t})`);
      ok(sh.questions.some(q => q.text.indexOf(M.rateWords(spec, sh.key.trade.rate)) >= 0), `the question states the rate (model ${t})`);
      ok(sh.questions.some(q => /straight line is a simplification/.test(q.text)), `the line is called a simplification (model ${t})`);
      // the question about a refused rate really is refused
      const lr = S.lowRate(spec); ok(M.rateKind(spec, lr) === 'outside-low', `the "would they agree" rate is below the range (model ${t})`);
      ok(M.checkRate(spec, lr).better === M.tradeRange(spec).exporter, `... and the answer names the exporter (model ${t})`);
      // a chosen rate and amount are used when allowed, the default when not
      const bad = S.build(spec, { p: 1, q: 100000 }, 5); eq(bad.key.trade, { rate: d.rate, lots: d.lots }, `a refused rate falls back to the default (model ${t})`);
    }
  }
}

function afterChecks(res, spec, rate, lots, t, ok) {
  const e = res.exporter, i = res.importer;
  const mo = spec.countries.map(c => ({ a: c.workers * c.perWorker.a, b: c.workers * c.perWorker.b }));
  [0, 1].forEach(k => {
    ok(res.after[k].a.n >= 0 && res.after[k].b.n >= 0, `no consumption is negative (model ${t})`);
    ok(res.start[k].a.n * 2 === res.start[k].a.d * mo[k].a || res.start[k].a.d === 2 || res.start[k].a.d === 1, `the start is half the most (model ${t})`);
  });
  ok(res.after[e].a.d === 1 && res.after[e].a.n === mo[e].a - lots * rate.q && res.after[e].b.n === lots * rate.p, `E's consumption (model ${t})`);
  ok(res.after[i].a.n === lots * rate.q && res.after[i].b.n === mo[i].b - lots * rate.p, `I's consumption (model ${t})`);
  // what one exports the other imports
  ok(res.sell === lots * rate.q && res.buy === lots * rate.p, `what is sold and bought (model ${t})`);
  ok(res.special[e].a.n === mo[e].a - 0 && res.special[e].b.n === 0 && res.special[i].a.n === 0 && res.special[i].b.n === mo[i].b, `the specialized points (model ${t})`);
  // conservation: the world has exactly what was made
  ok(res.after[0].a.n + res.after[1].a.n === mo[e].a && res.after[0].b.n + res.after[1].b.n === mo[i].b, `conservation of both goods (model ${t})`);
  ok(res.after[e].a.n + res.sell === res.special[e].a.n && res.after[i].a.n === res.sell, `E's export is I's import of A (model ${t})`);
  ok(res.after[e].b.n === res.buy && res.after[i].b.n + res.buy === res.special[i].b.n, `I's export is E's import of B (model ${t})`);
  // the world totals add up
  const wb = res.world.before, wa = res.world.after;
  ok(wa.a.n === mo[e].a && wa.a.d === 1 && wa.b.n === mo[i].b && wa.b.d === 1, `world after (model ${t})`);
  ok(wb.a.n * 2 === wb.a.d * (mo[0].a + mo[1].a) && wb.b.n * 2 === wb.b.d * (mo[0].b + mo[1].b), `world before is the two starts added (model ${t})`);
}

// afterChecks needs nothing but the result; tell it nothing more
const real = load();
runAll(real, null, 5000);

/* ---- the rules against deliberately broken copies: each must fail */
const mutants = [
  ['absolute advantage by total output', s => s.replace("var x = spec.countries[0].perWorker[good], y = spec.countries[1].perWorker[good];", "var x = spec.countries[0].perWorker[good] * spec.countries[0].workers, y = spec.countries[1].perWorker[good] * spec.countries[1].workers;")],
  ['comparative advantage the higher cost', s => s.replace("return k < 0 ? { a: 0, b: 1, equal: false } : { a: 1, b: 0, equal: false };", "return k > 0 ? { a: 0, b: 1, equal: false } : { a: 1, b: 0, equal: false };")],
  ['an end counts as inside', s => s.replace("if (a === 0) return 'low-end';", "if (a === 0) return 'inside';")],
  ['a rate outside the high end is allowed', s => s.replace("if (b > 0) return 'outside-high';", "if (b > 0) return 'inside';")],
  ['more of both is claimed always', s => s.replace("if (res.lots > 0 && res.moreOfBoth[i]) t.push", "if (res.lots > 0) t.push")],
  ['too many lots allowed', s => s.replace("if (lots > info.max) return", "if (lots > info.max + 1) return")],
  ['conservation broken', s => s.replace("after[i] = { a: F(sell), b: F(m[i].b - buy) };", "after[i] = { a: F(sell), b: F(m[i].b - buy + 1) };")],
  ['the cost of B is not the reciprocal', s => s.replace("b: F(c.perWorker.a, c.perWorker.b) };", "b: F(c.perWorker.a, c.perWorker.b + 1) };")],
  ['the point after trade is not outside', s => s.replace("after[e] = { a: F(m[e].a - sell), b: F(buy) };", "after[e] = { a: F(m[e].a - sell), b: F(buy - 1) };")],
  ['equal costs still allow a rate', s => s.replace("if (!rg.exists) return 'none';", "if (!rg.exists) return 'inside';")]
];

for (const [name, mut] of mutants) {
  const sink = [];
  let env;
  try { env = load(mut); } catch (e) { sink.push('load: ' + e.message); }
  if (env) { try { runAll(env, sink, 250); } catch (e) { sink.push('threw: ' + e.message); } }
  if (!sink.length) { failed++; console.log('  FAIL the broken copy "' + name + '" was not caught'); } else passed++;
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
