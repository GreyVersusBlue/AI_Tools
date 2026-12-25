// pn-model.test.mjs — PunnettModel (Tools/punnett/pn-model.js), 103 Punnett Square Lab (S03, AI-126).
// The spec's "Done when" for the model: gametes('Rr') = ['R','r']; gametes('RrYy') has 4 distinct;
// cross('Rr','Rr').genotypes = {RR:1,Rr:2,rr:1} with phenotypes round 3 : wrinkled 1; cross('RrYy','RrYy')
// has 16 cells and phenotypes 9:3:3:1; cross('Rr','rr') = {Rr:2,rr:2}; cross('RR','rr') = {Rr:4};
// snapdragon Rr x Rr gives 1 red : 2 pink : 1 white; draw with the same seed twice is identical, and over
// 20,000 draws of Rr x Rr the rr share is 0.25 +/- 0.01. Then each rule is run against a deliberately
// broken copy of the file, which must fail it.
//   node Tools/punnett/test/pn-model.test.mjs   (npm run test:punnett)
// Pure Node, no browser, no port. Exits 1 on any failure.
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

function check({ M, G }) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(J(a) === J(b), `${m}: got ${J(a)}, want ${J(b)}`);
  const eqo = (a, b, m) => ok(sorted(a) === sorted(b), `${m}: got ${sorted(a)}, want ${sorted(b)}`);

  /* gametes */
  eq(M.gametes('Rr'), ['R', 'r'], "gametes('Rr')");
  eq(M.gametes('RR'), ['R'], "gametes('RR') is one kind");
  eq(M.gametes('RrYy'), ['RY', 'Ry', 'rY', 'ry'], "gametes('RrYy')");
  eq(new Set(M.gametes('RrYy')).size, 4, "gametes('RrYy') has 4 distinct");
  eq(M.gametes('RRYy'), ['RY', 'Ry'], "gametes('RRYy')");
  eq(M.gametes('rryy'), ['ry'], "gametes('rryy')");
  eq(M.edge('RR'), ['R', 'R'], 'a square edge keeps repeats');
  eq(M.edge('RrYy').length, 4, 'a two-gene edge has 4');

  /* children are written capital first */
  eq(M.child('r', 'R'), 'Rr', 'r + R is Rr');
  eq(M.child('ry', 'RY'), 'RrYy', 'ry + RY is RrYy');
  eq(M.child('rY', 'Ry'), 'RrYy', 'rY + Ry is RrYy');

  /* one trait */
  const a = M.cross('Rr', 'Rr');
  eqo(a.genotypes, { RR: 1, Rr: 2, rr: 1 }, "cross('Rr','Rr').genotypes");
  eqo(a.phenotypes, { round: 3, wrinkled: 1 }, "cross('Rr','Rr').phenotypes");
  eq(a.total, 4, 'a one-trait square has 4 cells');
  eq(a.grid, [['RR', 'Rr'], ['Rr', 'rr']], 'the grid: parent 1 on top, parent 2 down the left');
  eqo(M.cross('Rr', 'rr').genotypes, { Rr: 2, rr: 2 }, "cross('Rr','rr')");
  eq(M.cross('Rr', 'rr').grid, [['Rr', 'rr'], ['Rr', 'rr']], "cross('Rr','rr').grid: a row per left gamete");
  eqo(M.cross('RR', 'rr').genotypes, { Rr: 4 }, "cross('RR','rr')");
  eqo(M.cross('RR', 'rr').phenotypes, { round: 4 }, 'RR x rr: all round');
  eqo(M.cross('Yy', 'Yy').phenotypes, { yellow: 3, green: 1 }, 'seed color Yy x Yy');
  eqo(M.cross('Pp', 'pp').phenotypes, { purple: 2, white: 2 }, 'flower color Pp x pp');
  eq(M.ratio(a.genotypes, M.genotypeOrder('shape')), '1 RR : 2 Rr : 1 rr', 'the genotype ratio text');
  eq(M.ratio(a.phenotypes, M.phenotypeOrder('shape')), '3 round : 1 wrinkled', 'the phenotype ratio text');
  eq(M.ratio(M.cross('RR', 'rr').genotypes, M.genotypeOrder('shape')), 'all Rr', 'one kind alone reads all');

  /* incomplete dominance */
  const s = M.cross('Rr', 'Rr', 'snap');
  eqo(s.phenotypes, { red: 1, pink: 2, white: 1 }, 'snapdragon Rr x Rr');
  eq(M.ratio(s.phenotypes, M.phenotypeOrder('snap')), '1 red : 2 pink : 1 white', 'snapdragon ratio text');
  eqo(M.cross('RR', 'rr', 'snap').phenotypes, { pink: 4 }, 'snapdragon red x white: all pink');
  eq(M.phenotype('Rr', 'snap'), 'pink', 'Rr snapdragon is pink');
  eq(M.phenotype('Rr', 'shape'), 'round', 'Rr pea is round');

  /* two traits */
  const d = M.cross('RrYy', 'RrYy');
  eq(d.total, 16, 'a dihybrid square has 16 cells');
  eq(d.grid.length + 'x' + d.grid[0].length, '4x4', 'and is 4 by 4');
  eqo(d.phenotypes, { 'round, yellow': 9, 'round, green': 3, 'wrinkled, yellow': 3, 'wrinkled, green': 1 }, 'dihybrid 9:3:3:1');
  eq(M.ratio(d.phenotypes, M.phenotypeOrder('two')), '9 round, yellow : 3 round, green : 3 wrinkled, yellow : 1 wrinkled, green', 'dihybrid ratio text');
  eq(Object.keys(d.genotypes).length, 9, 'dihybrid: 9 genotypes');
  eq(M.ratio(d.genotypes, M.genotypeOrder('two')), '1 RRYY : 2 RRYy : 1 RRyy : 2 RrYY : 4 RrYy : 2 Rryy : 1 rrYY : 2 rrYy : 1 rryy', 'dihybrid genotype ratio');
  const tc = M.cross('RrYy', 'rryy');
  eqo(tc.phenotypes, { 'round, yellow': 4, 'round, green': 4, 'wrinkled, yellow': 4, 'wrinkled, green': 4 }, 'dihybrid test cross 1:1:1:1');
  eq(M.ratio(tc.phenotypes, M.phenotypeOrder('two')), '1 round, yellow : 1 round, green : 1 wrinkled, yellow : 1 wrinkled, green', 'test cross ratio text');

  /* parse */
  eq(M.parse('rR', 'shape'), 'Rr', 'parse tidies rR');
  eq(M.parse('yYRr', 'two'), null, 'parse refuses genes in the wrong order');
  eq(M.parse('RrYy', 'shape'), null, 'parse refuses a length that does not fit');
  eq(M.parse('Rx', 'shape'), null, 'parse refuses a stray letter');
  eq(M.parse('RryY', 'two'), 'RrYy', 'parse tidies a two-gene genotype');
  eq(M.parse('Pp', 'flower'), 'Pp', 'parse flower');

  /* draw: seeded, reproducible, and near the ratio over many */
  const one = M.draw('Rr', 'Rr', 20, G.rng(12345)), two = M.draw('Rr', 'Rr', 20, G.rng(12345));
  eq(one, two, 'draw with the same seed twice is identical');
  eq(one.length, 20, 'draw gives n offspring');
  ok(J(M.draw('Rr', 'Rr', 20, G.rng(54321))) !== J(one), 'another seed gives another draw');
  ok(one.every(c => ['RR', 'Rr', 'rr'].includes(c)), 'every drawn child is a tidy genotype');
  const many = M.draw('Rr', 'Rr', 20000, G.rng(2026));
  const rr = many.filter(c => c === 'rr').length / many.length;
  ok(Math.abs(rr - 0.25) <= 0.01, 'over 20,000 draws of Rr x Rr the rr share is 0.25 +/- 0.01 (got ' + rr.toFixed(4) + ')');
  const rrR = many.filter(c => c === 'Rr').length / many.length;
  ok(Math.abs(rrR - 0.5) <= 0.015, 'and the Rr share is 0.5 +/- 0.015 (got ' + rrR.toFixed(4) + ')');
  ok(M.draw('RR', 'rr', 200, G.rng(7)).every(c => c === 'Rr'), 'RR x rr draws only Rr');
  const dd = M.tally(M.draw('RrYy', 'RrYy', 16000, G.rng(99)), 'two').phenotypes;
  ok(Math.abs(dd['wrinkled, green'] / 16000 - 1 / 16) <= 0.01, 'dihybrid draws: wrinkled, green near 1/16 (got ' + (dd['wrinkled, green'] / 16000).toFixed(4) + ')');
  ok(Math.abs(dd['round, yellow'] / 16000 - 9 / 16) <= 0.015, 'dihybrid draws: round, yellow near 9/16');

  /* orders */
  eq(M.genotypeOrder('shape'), ['RR', 'Rr', 'rr'], 'genotype order');
  eq(M.phenotypeOrder('snap'), ['red', 'pink', 'white'], 'snapdragon phenotype order');
  eq(M.SETS.map(x => x.id).slice(0, 5), ['shape', 'colour', 'flower', 'snap', 'two'], 'the five older trait sets come first, unchanged (the newer sets are held by pn-sets.test.mjs)');
  return bad;
}

let failed = 0;
const real = check(load());
real.forEach(m => console.log('  FAIL ' + m));
failed += real.length;
console.log(real.length ? '' : 'PunnettModel: every assertion passed');

/* mutants: each must be caught */
const MUTANTS = [
  ['tidyPair keeps the order it was given', s => s.replace("return a !== a.toUpperCase() && b === b.toUpperCase() ? b + a : a + b;", 'return a + b;')],
  ['gametes keeps repeats', s => s.replace('if (!seen[x]) { seen[x] = true; out.push(x); }', 'out.push(x);')],
  ['edge drops the second allele', s => s.replace('next.push(prefix + p[0]); next.push(prefix + p[1]);', 'next.push(prefix + p[0]);')],
  ['the grid is transposed', s => s.replace('var grid = left.map(function (l) { return top.map(function (t) { return child(t, l); }); });', 'var grid = top.map(function (t) { return left.map(function (l) { return child(t, l); }); });')],
  ['dominance reversed', s => s.replace('return caps > 0 ? t.dom : t.rec;', 'return caps > 1 ? t.dom : t.rec;')],
  ['incomplete treated as complete', s => s.replace("if (t.kind === 'incomplete') return", "if (false) return")],
  ['pink is red', s => s.replace('caps === 1 ? t.mid', 'caps === 1 ? t.dom')],
  ['draw always takes the first gamete of parent 2', s => s.replace('y = b[Math.floor(rng() * b.length)]', 'y = b[0]')],
  ['draw is off by one', s => s.replace('for (var i = 0; i < n; i++)', 'for (var i = 0; i <= n; i++)')],
  ['ratio not reduced', s => s.replace('return (counts[k] / g)', 'return (counts[k])')],
  ['ratio keeps zeros', s => s.replace('.filter(function (k) { return counts[k] > 0; })', '')],
  ['parse lets any letter through', s => s.replace("if (p[j] !== L && p[j] !== L.toLowerCase()) return null;", '')],
  ['guessSet reads RY as shape', s => s.replace("if (letters === 'RY') return 'two';", '')],
  ['one kind reads as 1', s => s.replace("if (keys.length === 1) return 'all ' + keys[0];", '')],
  ['phenotype order puts recessive first', s => s.replace('[t.dom, t.rec], next', '[t.rec, t.dom], next')],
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
console.log('pn-model.test: all green');
