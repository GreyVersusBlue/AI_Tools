// pn-sets.test.mjs — the three sets beyond one-letter dominance in PunnettModel (WS10, AI-492):
// roan cattle (codominance), ABO blood type (multiple alleles).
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
  eq(M.SETS.map(x => x.id).slice(5, 7), ['roan', 'abo'], 'roan and ABO follow the five older sets');
  eq(['shape', 'snap', 'two', 'roan', 'abo'].map(M.kindOf), ['mendel', 'mendel', 'mendel', 'codominant', 'multiple'], 'kindOf');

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
