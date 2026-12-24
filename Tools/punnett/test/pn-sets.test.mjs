// pn-sets.test.mjs — the three sets beyond one-letter dominance in PunnettModel (WS10, AI-492):
// roan cattle (codominance), ABO blood type (multiple alleles), X-linked color vision.
//   node Tools/punnett/test/pn-sets.test.mjs   (npm run test:punnett-sets)
// Pure Node, no browser, no port. Each rule is also run against a deliberately broken copy of the model,
// which must fail it. The older sets' outputs are held by pn-model.test.mjs and by the page suites.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/punnett/pn-model.js'), 'utf8');
const GROUPING = fs.readFileSync(path.join(site, '_shared/grouping.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(GROUPING, ctx);
  vm.runInContext(src, ctx);
  return { M: ctx.PunnettModel, G: ctx.Grouping };
}
const J = v => JSON.stringify(v);
const sorted = o => J(Object.keys(o).sort().reduce((a, k) => (a[k] = o[k], a), {}));

/* ── the oracle, written apart from the model: an allele pair is two letters, a child is one from each ── */
function oracleKids(g1, g2) {
  const out = [];
  for (const a of g1) for (const b of g2) out.push([a, b]);
  return out;
}
/* ABO from the textbook rule, not from the model's code: A and B each show whenever present, i shows only alone */
function abo(a, b) {
  const has = x => a === x || b === x;
  return has('A') && has('B') ? 'type AB' : has('A') ? 'type A' : has('B') ? 'type B' : 'type O';
}
const ABO_GENOTYPES = ['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii'];
const ABO_TYPE = { AA: 'type A', Ai: 'type A', BB: 'type B', Bi: 'type B', AB: 'type AB', ii: 'type O' };
/* the chart every biology class draws: which blood types two parents of given types can have (all genotypes pooled) */
const ABO_CHART = {
  'type A|type A': ['type A', 'type O'], 'type A|type B': ['type A', 'type B', 'type AB', 'type O'], 'type A|type AB': ['type A', 'type B', 'type AB'],
  'type A|type O': ['type A', 'type O'], 'type B|type B': ['type B', 'type O'], 'type B|type AB': ['type A', 'type B', 'type AB'],
  'type B|type O': ['type B', 'type O'], 'type AB|type AB': ['type A', 'type B', 'type AB'], 'type AB|type O': ['type A', 'type B'],
  'type O|type O': ['type O']
};

function check({ M, G }) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(J(a) === J(b), `${m}: got ${J(a)}, want ${J(b)}`);
  const eqo = (a, b, m) => ok(sorted(a) === sorted(b), `${m}: got ${sorted(a)}, want ${sorted(b)}`);

  /* the sets and their kinds */
  eq(M.SETS.map(x => x.id).slice(5, 8), ['roan', 'abo', 'xlinked'], 'roan, ABO and x-linked follow the five older sets');
  eq(['shape', 'snap', 'two', 'roan', 'abo', 'xlinked'].map(M.kindOf), ['mendel', 'mendel', 'mendel', 'codominant', 'multiple', 'xlinked'], 'kindOf');

  /* roan: codominance. Both alleles show; the heterozygote is its own coat, not a blend of the two */
  eq(M.genotypes('roan'), ['RR', 'RW', 'WW'], 'roan has three genotypes');
  eq(['RR', 'RW', 'WW'].map(g => M.phenotype(g, 'roan')), ['red', 'roan', 'white'], 'roan phenotypes');
  eq(M.phenotypeOrder('roan'), ['red', 'roan', 'white'], 'roan phenotype order');
  eqo(M.cross('RW', 'RW', 'roan').genotypes, { RR: 1, RW: 2, WW: 1 }, 'roan x roan genotypes');
  eqo(M.cross('RW', 'RW', 'roan').phenotypes, { red: 1, roan: 2, white: 1 }, 'roan x roan: 1 red : 2 roan : 1 white');
  eq(M.ratio(M.cross('RW', 'RW', 'roan').phenotypes, M.phenotypeOrder('roan')), '1 red : 2 roan : 1 white', 'roan ratio text');
  eqo(M.cross('RR', 'WW', 'roan').phenotypes, { roan: 4 }, 'red x white: all roan (not pink, not red)');
  eqo(M.cross('RW', 'WW', 'roan').phenotypes, { roan: 2, white: 2 }, 'roan x white: half roan, half white');
  eqo(M.cross('RR', 'RW', 'roan').genotypes, { RR: 2, RW: 2 }, 'red x roan: half RR, half RW');
  eq(M.cross('RW', 'WW', 'roan').grid, [['RW', 'WW'], ['RW', 'WW']], 'the roan grid has parent 1 on top and writes R before W');
  eq(M.cross('WW', 'RR', 'roan').grid, [['RW', 'RW'], ['RW', 'RW']], 'W with R is written RW, whichever way round');
  /* every one of the nine ordered pairs against the oracle */
  const ROAN = ['RR', 'RW', 'WW'];
  for (const a of ROAN) for (const b of ROAN) {
    const kids = oracleKids(a, b).map(([x, y]) => (x <= y ? x + y : y + x));
    const want = {}; kids.forEach(k => { want[k] = (want[k] || 0) + 1; });
    eqo(M.cross(a, b, 'roan').genotypes, want, `roan ${a} x ${b}`);
  }

  /* ABO: six genotypes, four types, A and B codominant and both over i; every one of the 36 ordered pairs */
  eq(M.genotypes('abo'), ABO_GENOTYPES, 'six ABO genotypes');
  eq(ABO_GENOTYPES.map(g => M.phenotype(g, 'abo')), ABO_GENOTYPES.map(g => ABO_TYPE[g]), 'each genotype gives its type');
  eq(M.phenotypeOrder('abo'), ['type A', 'type B', 'type AB', 'type O'], 'four types');
  eq(M.genotypeOrder('abo'), ABO_GENOTYPES, 'ABO genotype order groups each type');
  let pairs = 0;
  const pooled = {};
  for (const a of ABO_GENOTYPES) for (const b of ABO_GENOTYPES) {
    pairs++;
    const c = M.cross(a, b, 'abo');
    const want = {}, wantPh = {};
    oracleKids(a, b).forEach(([x, y]) => {
      const g = ['A', 'B', 'i'].indexOf(x) <= ['A', 'B', 'i'].indexOf(y) ? x + y : y + x;
      want[g] = (want[g] || 0) + 1;
      const ph = abo(x, y); wantPh[ph] = (wantPh[ph] || 0) + 1;
    });
    eqo(c.genotypes, want, `ABO ${a} x ${b} genotypes`);
    eqo(c.phenotypes, wantPh, `ABO ${a} x ${b} phenotypes`);
    eq(c.total, 4, `ABO ${a} x ${b} has 4 boxes`);
    const key = [ABO_TYPE[a], ABO_TYPE[b]].sort((p, q) => ['type A', 'type B', 'type AB', 'type O'].indexOf(p) - ['type A', 'type B', 'type AB', 'type O'].indexOf(q)).join('|');
    pooled[key] = pooled[key] || new Set();
    Object.keys(c.phenotypes).forEach(p => pooled[key].add(p));
  }
  eq(pairs, 36, 'thirty-six ordered pairs were checked');
  Object.keys(ABO_CHART).forEach(k => {
    const got = [...(pooled[k] || [])].sort(), want = ABO_CHART[k].slice().sort();
    eq(got, want, `the textbook chart for ${k}`);
  });
  eq(Object.keys(pooled).length, 10, 'ten parent-type pairs in the chart');
  eqo(M.cross('AB', 'ii', 'abo').phenotypes, { 'type A': 2, 'type B': 2 }, 'AB x O gives A and B, 1:1');
  eq(M.ratio(M.cross('AB', 'ii', 'abo').phenotypes, M.phenotypeOrder('abo')), '1 type A : 1 type B', 'AB x O ratio text');
  eqo(M.cross('Ai', 'Bi', 'abo').phenotypes, { 'type A': 1, 'type B': 1, 'type AB': 1, 'type O': 1 }, 'Ai x Bi gives all four types');
  eqo(M.cross('AB', 'AB', 'abo').phenotypes, { 'type A': 1, 'type B': 1, 'type AB': 2 }, 'AB x AB: 1 A : 1 B : 2 AB');
  eqo(M.cross('ii', 'ii', 'abo').phenotypes, { 'type O': 4 }, 'O x O: only O');
  eq(M.cross('AB', 'ii', 'abo').grid, [['Ai', 'Bi'], ['Ai', 'Bi']], 'the ABO grid writes A, B, then i');
  eq(M.cross('iA', 'Bi', 'abo').top, ['i', 'A'], 'edge keeps the order it is given (the page only offers tidy genotypes)');

  /* parse: only the set's own alleles, tidied */
  eq(M.parse('WR', 'roan'), 'RW', 'parse tidies WR');
  eq(M.parse('RA', 'roan'), null, 'parse refuses an allele of another set');
  eq(M.parse('iA', 'abo'), 'Ai', 'parse tidies iA');
  eq(M.parse('Bi', 'abo'), 'Bi', 'parse keeps Bi');
  eq(M.parse('AAi', 'abo'), null, 'parse refuses three alleles');
  eq(M.parse('Rr', 'abo'), null, 'parse refuses another set’s letters');
  eq(M.parse('Rr', 'shape'), 'Rr', 'the one-letter sets parse as before');

  /* the words and the pieces for drawing */
  eq(M.parts('RW', 'roan'), [{ base: 'C', sup: 'R' }, { base: 'C', sup: 'W' }], 'roan C^R C^W');
  eq(M.parts('Ai', 'abo'), [{ base: 'I', sup: 'A' }, { base: 'i', sup: '' }], 'ABO I^A i');
  eq(M.spoken('RW', 'roan'), 'C R, C W', 'roan is spoken C R, C W');
  eq(M.spoken('AB', 'abo'), 'I A, I B', 'AB is spoken I A, I B');
  eq(M.spoken('ii', 'abo'), 'i, i', 'ii is spoken i, i');
  eq(M.describe('RW', 'roan'), 'roan', 'describe roan');
  eq(M.describe('AB', 'abo', 'parent'), 'type AB', 'describe AB');

  /* draw: the same seed gives the same offspring; the draw follows the cross */
  eq(M.draw('AB', 'ii', 12, G.rng(7), 'abo'), M.draw('AB', 'ii', 12, G.rng(7), 'abo'), 'ABO draws are seeded');
  ok(M.draw('AB', 'ii', 300, G.rng(3), 'abo').every(g => g === 'Ai' || g === 'Bi'), 'AB x ii draws only Ai and Bi');
  const many = M.draw('RW', 'RW', 20000, G.rng(2026), 'roan');
  const roan = many.filter(g => g === 'RW').length / many.length;
  ok(Math.abs(roan - 0.5) <= 0.015, 'over 20,000 draws of roan x roan the roan share is 0.5 +/- 0.015 (got ' + roan.toFixed(4) + ')');
  ok(many.every(g => ROAN.includes(g)), 'roan draws are tidy genotypes');
  eq(M.draw('Rr', 'Rr', 5, G.rng(9)), M.draw('Rr', 'Rr', 5, G.rng(9), 'shape'), 'a one-letter set draws the same with or without its set named');
  /* X-linked color vision: mother (parent 1) X X, father (parent 2) X Y. A son has ONE allele (never a carrier);
     a daughter with one b is a carrier with typical vision. All six parent pairs against the oracle. */
  eq(M.genotypes('xlinked', 1), ['BB', 'Bb', 'bb'], 'a mother is BB, Bb or bb');
  eq(M.genotypes('xlinked', 2), ['BY', 'bY'], 'a father is BY or bY');
  eq(['BB', 'Bb', 'bb', 'BY', 'bY'].map(g => M.phenotype(g, 'xlinked')), ['typical vision', 'typical vision', 'color vision deficiency', 'typical vision', 'color vision deficiency'], 'x-linked phenotypes: Bb is typical');
  eq(['BB', 'Bb', 'bb', 'BY', 'bY'].map(g => M.sexOf(g, 'xlinked')), ['female', 'female', 'female', 'male', 'male'], 'sex of a genotype');
  eq(['BB', 'Bb', 'bb', 'BY', 'bY'].map(g => M.carrier(g, 'xlinked')), [false, true, false, false, false], 'only Bb is a carrier: a son never is');
  eq(['BB', 'Bb', 'bb', 'BY', 'bY'].map(g => M.describe(g, 'xlinked')), ['typical vision', 'typical vision, carrier', 'color vision deficiency', 'typical vision', 'color vision deficiency'], 'describe, no sex');
  eq(['BB', 'Bb', 'bb', 'BY', 'bY'].map(g => M.describe(g, 'xlinked', 'child')), ['daughter, typical vision', 'daughter, typical vision, carrier', 'daughter, color vision deficiency', 'son, typical vision', 'son, color vision deficiency'], 'describe a child');
  eq(M.describe('Bb', 'xlinked', 'parent'), 'mother, typical vision, carrier', 'describe a mother');
  eq(M.describe('bY', 'xlinked', 'parent'), 'father, color vision deficiency', 'describe a father');
  const MOTHERS = ['BB', 'Bb', 'bb'], FATHERS = ['BY', 'bY'];
  let xp = 0;
  for (const m of MOTHERS) for (const f of FATHERS) {
    xp++;
    const c = M.cross(m, f, 'xlinked');
    /* the oracle: a mother gives one of her two X; a father gives his X (to a daughter) or his Y (to a son) */
    const dau = {}, son = {};
    for (const mx of m) {
      const fx = f[0];
      const g = mx === fx ? mx + fx : 'Bb';                  // two X alleles, capital first
      dau[g] = (dau[g] || 0) + 1;
      const s2 = mx + 'Y'; son[s2] = (son[s2] || 0) + 1;     // the father's Y, the mother's X
    }
    eqo(c.bySex.daughters.genotypes, dau, `${m} x ${f}: daughters`);
    eqo(c.bySex.sons.genotypes, son, `${m} x ${f}: sons`);
    ok(Object.keys(c.bySex.sons.genotypes).every(g => g.length === 2 && g[1] === 'Y'), `${m} x ${f}: every son has one X allele and the Y`);
    ok(Object.keys(c.bySex.daughters.genotypes).every(g => g.indexOf('Y') < 0), `${m} x ${f}: no daughter has a Y`);
    eq([c.bySex.daughters.total, c.bySex.sons.total, c.total], [2, 2, 4], `${m} x ${f}: 2 daughters, 2 sons, 4 in all`);
    eq(Object.keys(c.bySex.sons.classes).filter(k => /carrier/.test(k)), [], `${m} x ${f}: no son is called a carrier`);
  }
  eq(xp, 6, 'six parent pairs');
  /* the ratios the spec names */
  const cm = M.cross('Bb', 'BY', 'xlinked');
  eqo(cm.bySex.daughters.phenotypes, { 'typical vision': 2 }, 'carrier mother x typical father: no daughter has color vision deficiency');
  eqo(cm.bySex.sons.phenotypes, { 'typical vision': 1, 'color vision deficiency': 1 }, 'carrier mother x typical father: half the sons');
  eqo(cm.bySex.daughters.classes, { 'typical vision': 1, 'typical vision, carrier': 1 }, 'half the daughters are carriers');
  eq(M.ratio(cm.bySex.daughters.classes, M.classOrder('xlinked', 'daughters')), '1 typical vision : 1 typical vision, carrier', 'daughters ratio text');
  eq(M.ratio(cm.bySex.sons.classes, M.classOrder('xlinked', 'sons')), '1 typical vision : 1 color vision deficiency', 'sons ratio text');
  eq(M.ratio(cm.phenotypes, M.phenotypeOrder('xlinked')), '3 typical vision : 1 color vision deficiency', 'all children ratio text');
  const fa = M.cross('BB', 'bY', 'xlinked');
  eqo(fa.bySex.daughters.classes, { 'typical vision, carrier': 2 }, 'typical mother x affected father: every daughter a carrier');
  eqo(fa.bySex.sons.phenotypes, { 'typical vision': 2 }, 'and no son has it');
  const ma = M.cross('bb', 'BY', 'xlinked');
  eqo(ma.bySex.sons.phenotypes, { 'color vision deficiency': 2 }, 'mother with deficiency x typical father: every son');
  eqo(ma.bySex.daughters.classes, { 'typical vision, carrier': 2 }, 'and every daughter a carrier');
  const bo = M.cross('Bb', 'bY', 'xlinked');
  eqo(bo.bySex.daughters.classes, { 'typical vision, carrier': 1, 'color vision deficiency': 1 }, 'carrier x affected: half the daughters');
  eqo(bo.phenotypes, { 'typical vision': 2, 'color vision deficiency': 2 }, 'carrier mother x father with deficiency: 1 : 1 in all children');
  eq(M.cross('Bb', 'BY', 'xlinked').grid, [['BB', 'Bb'], ['BY', 'bY']], 'the x-linked grid: X from the father in the first row, his Y in the second');
  eq(M.cross('Bb', 'BY', 'xlinked').left, ['B', 'Y'], 'the father edge is X, Y');
  eq(M.cross('Bb', 'bY', 'xlinked').top, ['B', 'b'], 'the mother edge is X, X');
  /* parse: role matters */
  eq(M.parse('bB', 'xlinked', 1), 'Bb', 'a mother bB is tidied to Bb');
  eq(M.parse('Yb', 'xlinked', 2), 'bY', 'a father Yb is tidied to bY');
  eq(M.parse('BY', 'xlinked', 1), null, 'a mother cannot be BY');
  eq(M.parse('Bb', 'xlinked', 2), null, 'a father cannot be Bb');
  eq(M.parse('YY', 'xlinked', 2), null, 'nor YY');
  eq(M.parse('BY', 'xlinked'), 'BY', 'with no role either is allowed');
  eq(M.parts('Bb', 'xlinked'), [{ base: 'X', sup: 'B' }, { base: 'X', sup: 'b' }], 'X^B X^b');
  eq(M.parts('bY', 'xlinked'), [{ base: 'X', sup: 'b' }, { base: 'Y', sup: '' }], 'X^b Y');
  eq(M.spoken('Bb', 'xlinked'), 'X capital B, X lowercase b', 'X^B X^b is spoken in full');
  eq(M.spoken('BY', 'xlinked'), 'X capital B, Y', 'X^B Y is spoken');
  /* draws: a son's genotype always ends in Y; offspring are about half sons */
  const kids = M.draw('Bb', 'BY', 8000, G.rng(77), 'xlinked');
  const sons = kids.filter(g => g.endsWith('Y'));
  ok(Math.abs(sons.length / kids.length - 0.5) <= 0.02, 'about half the children are sons (got ' + (sons.length / kids.length).toFixed(3) + ')');
  ok(sons.every(g => g === 'BY' || g === 'bY'), 'every son is BY or bY');
  ok(Math.abs(sons.filter(g => g === 'bY').length / sons.length - 0.5) <= 0.03, 'half the sons of a carrier mother have it');
  ok(kids.filter(g => !g.endsWith('Y')).every(g => g === 'BB' || g === 'Bb'), 'no daughter of a carrier x typical cross has two b');
  /* the pedigree's rules */
  eq(M.possibleChildren('Bb', 'BY', 'xlinked').map(x => x.g + ':' + x.k + '/' + x.n), ['BB:1/4', 'Bb:1/4', 'BY:1/4', 'bY:1/4'], 'children the cross can give');
  eq(M.possibleChildren('AB', 'ii', 'abo').map(x => x.g + ':' + x.k), ['Ai:2', 'Bi:2'], 'ABO children the cross can give');
  eq(M.partnerChoices('Bb', 'xlinked'), ['BY', 'bY'], 'a daughter’s partner is a man');
  eq(M.partnerChoices('bY', 'xlinked'), ['BB', 'Bb', 'bb'], 'a son’s partner is a woman');
  eq(M.partnerChoices('RW', 'roan'), ['RR', 'RW', 'WW'], 'a roan calf’s partner can be any coat');
  eq(M.mate('bY', 'Bb', 'xlinked'), ['Bb', 'bY'], 'a pair is written mother first');
  eq(M.mate('AB', 'ii', 'abo'), ['AB', 'ii'], 'other sets keep the order');
  eq(['BB', 'Bb', 'bb', 'BY', 'bY'].map(g => M.pedSymbol(g, 'xlinked')), [{ fill: 'none', word: 'typical' }, { fill: 'half', word: 'carrier' }, { fill: 'full', word: 'affected' }, { fill: 'none', word: 'typical' }, { fill: 'full', word: 'affected' }], 'pedigree shading: empty, half (carrier), full');
  eq(['RR', 'RW', 'WW'].map(g => M.pedSymbol(g, 'roan').fill), ['none', 'full', 'none'], 'roan: shaded when both colors show');
  eq(['AA', 'AB', 'ii'].map(g => M.pedSymbol(g, 'abo').fill), ['none', 'full', 'none'], 'ABO: shaded when both alleles show (type AB)');

  return bad;
}

let failed = 0;
const real = check(load());
real.forEach(m => console.log('  FAIL ' + m));
failed += real.length;
console.log(real.length ? '' : 'PunnettModel (newer sets): every assertion passed');

const MUTANTS = [
  ['roan heterozygote reads as red', s => s.replace("return g === 'RR' ? 'red' : g === 'WW' ? 'white' : 'roan';", "return g === 'WW' ? 'white' : 'red';")],
  ['roan heterozygote reads as pink', s => s.replace("g === 'WW' ? 'white' : 'roan';", "g === 'WW' ? 'white' : 'pink';")],
  ['AB is read as A', s => s.replace("return a && b ? 'type AB' : a ? 'type A'", "return a ? 'type A'")],
  ['i is dominant', s => s.replace("a && b ? 'type AB' : a ? 'type A' : b ? 'type B' : 'type O'", "g.indexOf('i') >= 0 ? 'type O' : a && b ? 'type AB' : a ? 'type A' : 'type B'")],
  ['B is read as A', s => s.replace("b ? 'type B' : 'type O'", "b ? 'type A' : 'type O'")],
  ['alleles are written in the order given', s => s.replace("return rankOf(setId, a) <= rankOf(setId, b) ? a + b : b + a;", 'return a + b;')],
  ['the ABO order puts i before B', s => s.replace("var ALLELES = { codominant: ['R', 'W'], multiple: ['A', 'B', 'i']", "var ALLELES = { codominant: ['R', 'W'], multiple: ['A', 'i', 'B']")],
  ['draw ignores the newer set', s => s.replace("out.push(newer ? childFor(x, y, setId) : child(x, y));", 'out.push(child(x, y));')],
  ['parse lets a stranger allele through', s => s.replace("if (rankOf(setId, g[q]) < 0) return null;", '')],
  ['the cross of a newer set uses the old rule', s => s.replace("if (kindOf(setId) !== 'mendel') return crossNew(g1, g2, setId);", '')],
  ['the genotype order scatters the types', s => s.replace("return ['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii'];", "return ['AA', 'BB', 'AB', 'Ai', 'Bi', 'ii'];")],
  ['a son can be a carrier', s => s.replace("function carrier(g, setId) { return kindOf(setId) === 'xlinked' && g === 'Bb'; }", "function carrier(g, setId) { return kindOf(setId) === 'xlinked' && g.indexOf('b') >= 0 && g !== 'bb'; }")],
  ['a carrier has the deficiency', s => s.replace("return g.indexOf('b') >= 0 && (g.indexOf('Y') >= 0 || g === 'bb') ? 'color vision deficiency'", "return g.indexOf('b') >= 0 ? 'color vision deficiency'")],
  ['the father’s Y goes to a daughter', s => s.replace("return sexOf(c, setId) === 'female'; });", "return sexOf(c, setId) === 'male'; });")],
  ['a mother may be BY', s => s.replace("if (role === 1 && male) return null;", '')],
  ['the shading is on the carrier', s => s.replace("return carrier(g, setId) ? { fill: 'half', word: 'carrier' }", "return carrier(g, setId) ? { fill: 'full', word: 'carrier' }")],
  ['the partner of a daughter is a woman', s => s.replace("sexOf(child, setId) === 'female' ? 2 : 1", "sexOf(child, setId) === 'female' ? 1 : 2")],
  ['the x-linked cross uses plain pairing', s => s.replace("if (b === 'Y') return a + 'Y';", "if (b === 'Y') return 'Y' + a;")],
  ['the sup is dropped from the pieces', s => s.replace("if (k === 'codominant') return { base: 'C', sup: a };", "if (k === 'codominant') return { base: 'C', sup: '' };")],
  ['spoken runs the alleles together', s => s.replace("return out.join(', ');", "return out.join(' ');")],
];
let caught = 0;
for (const [name, mut] of MUTANTS) {
  let res;
  try { res = check(load(mut)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length) caught++;
  else { failed++; console.log('  FAIL mutant not caught: ' + name); }
}
console.log(`mutants: ${caught} of ${MUTANTS.length} caught`);
if (failed) { console.log(`${failed} failure(s)`); process.exit(1); }
console.log('pn-sets.test: all green');
