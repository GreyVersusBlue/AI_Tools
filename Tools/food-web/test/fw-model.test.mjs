// fw-model.test.mjs — WebModel (Tools/food-web/fw-model.js) and the Ocean preset (fw-webs.js), 141 Food Web (S09, AI-235).
// The spec's "Done when" for the model: Ocean levels {phytoplankton 1, zooplankton 2, krill 2, herring 3, squid 3, blue whale 3,
// tuna 4, seal 4, orca 5}; removing krill gives rounds that end with blue whale collapse, herring, squid, tuna, seal and orca
// decrease, phytoplankton and zooplankton increase, in 3 rounds; removing the producer (phytoplankton) collapses zooplankton
// and krill in round 1; removing nothing is all stable; the pyramid at 10 percent from 10,000 is 10,000 / 1,000 / 100 / 10 / 1;
// a web with a cycle or a missing id is refused by validate. Then each round of the krill ripple in full, the round sentences,
// every single removal settling, the hedged wording, and the preset's own shape. Then the spec's two mutants (let increases
// propagate; drop the 0.5 weight) and more, each run against a broken copy of the file, which must fail.
//   node Tools/food-web/test/fw-model.test.mjs   (npm run test:food-web)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
const SRC = read('Tools/food-web/fw-model.js');
const LIST = read('_shared/list-sentence.js');
const WEBS = read('Tools/food-web/fw-webs.js');
const ICONS = read('Tools/food-web/fw-icons.js');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(LIST, ctx);
  vm.runInContext(src, ctx);
  vm.runInContext(WEBS, ctx);
  vm.runInContext(ICONS, ctx);
  return ctx;
}
const plain = o => JSON.parse(JSON.stringify(o));

function check(ctx) {
  const M = ctx.WebModel, W = ctx.FoodWebs;
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const ocean = W.get('ocean');
  const name = id => ocean.species.find(s => s.id === id).name;
  const pick = (st, ids) => Object.fromEntries(ids.map(id => [id, st[id]]));
  const ALL = ocean.species.map(s => s.id);

  /* ── the preset ── */
  eq(plain(W.list()), [{ id: 'ocean', name: 'Ocean' }], 'part 1 has the Ocean web');
  eq(W.get('nope'), null, 'an unknown web is null');
  ok(M.validate(ocean) !== null, 'the Ocean preset passes validate: ' + M.problems(ocean).join('; '));
  eq(ALL, ['phytoplankton', 'zooplankton', 'krill', 'herring', 'squid', 'blue-whale', 'tuna', 'seal', 'orca'], 'Ocean has the spec\'s nine species, in level order');
  eq(plain(Object.fromEntries(ocean.species.map(s => [s.id, s.eats.slice().sort()]))), {
    phytoplankton: [], zooplankton: ['phytoplankton'], krill: ['phytoplankton'], herring: ['krill', 'zooplankton'],
    squid: ['krill', 'zooplankton'], 'blue-whale': ['krill'], tuna: ['herring', 'squid'], seal: ['herring', 'squid'], orca: ['seal', 'tuna']
  }, 'Ocean\'s links are the spec\'s, each a food the eater really eats');
  ok(ocean.species.every(s => (s.kind === 'producer') === (s.id === 'phytoplankton')), 'phytoplankton is the one producer');
  ok(ocean.species.every(s => ctx.WebIcons.names().includes(s.icon)), 'every Ocean species has a drawing');
  ok(!ocean.species.some(s => /human|person|people|dog|cat|pet/i.test(s.name)), 'no human or pet is a node');
  W.get('ocean').species[0].name = 'changed';
  eq(W.get('ocean').species[0].name, 'Phytoplankton', 'get() hands out a copy');

  /* ── levels ── */
  eq(plain(M.levels(ocean)), { phytoplankton: 1, zooplankton: 2, krill: 2, herring: 3, squid: 3, 'blue-whale': 3, tuna: 4, seal: 4, orca: 5 }, 'Ocean levels');
  eq(plain(M.byLevel(ocean)), [['phytoplankton'], ['zooplankton', 'krill'], ['herring', 'squid', 'blue-whale'], ['tuna', 'seal'], ['orca']], 'byLevel: the lanes, in web order');
  eq(plain(M.eatersOf(ocean, 'krill')), ['herring', 'squid', 'blue-whale'], 'krill is eaten by herring, squid and the blue whale');
  eq(plain(M.eatersOf(ocean, 'orca')), [], 'nothing in the web eats the orca');
  {
    const skip = { name: 's', species: [
      { id: 'a', name: 'A', kind: 'producer', eats: [] }, { id: 'b', name: 'B', kind: 'consumer', eats: ['a'] },
      { id: 'c', name: 'C', kind: 'consumer', eats: ['b'] }, { id: 'd', name: 'D', kind: 'consumer', eats: ['a', 'c'] }] };
    eq(plain(M.levels(skip)), { a: 1, b: 2, c: 3, d: 4 }, 'level is one more than the HIGHEST level it eats, not the lowest');
  }

  /* ── the ripple: remove krill ── */
  const k = M.ripple(ocean, ['krill']);
  eq(k.rounds.length, 3, 'removing krill takes 3 rounds');
  eq(plain(k.final), {
    phytoplankton: 'increase', zooplankton: 'increase', krill: 'removed', herring: 'decrease', squid: 'decrease',
    'blue-whale': 'collapse', tuna: 'decrease', seal: 'decrease', orca: 'decrease'
  }, 'krill gone: blue whale may disappear; herring, squid, tuna, seal and orca may decrease; phytoplankton and zooplankton may increase');
  eq(plain(k.rounds.map(r => r.changed)), [['phytoplankton', 'herring', 'squid', 'blue-whale'], ['zooplankton', 'tuna', 'seal'], ['orca']], 'the three rounds change these species, in turn');
  eq(plain(pick(k.rounds[0].statuses, ['zooplankton', 'tuna', 'seal', 'orca'])), { zooplankton: 'stable', tuna: 'stable', seal: 'stable', orca: 'stable' }, 'round 1 looks only at the removal itself');
  eq(k.rounds[1].statuses.orca, 'stable', 'the orca changes only in round 3, once its food has changed');
  eq(plain(k.start), Object.fromEntries(ALL.map(id => [id, id === 'krill' ? 'removed' : 'stable'])), 'the start is the removal and nothing else');

  const sk = M.sentences(ocean, k);
  eq(plain(sk), [
    [
      'Phytoplankton may increase: fewer animals may be eating it (krill).',
      'Herring may decrease: it may lose much of its food: krill is gone.',
      'Squid may decrease: it may lose much of its food: krill is gone.',
      'Blue whale may disappear: its only food, krill, is gone.'
    ],
    [
      'Zooplankton may increase: fewer animals may be eating it (herring and squid).',
      'Tuna may decrease: it may lose much of its food: herring and squid may decrease.',
      'Seal may decrease: it may lose much of its food: herring and squid may decrease.'
    ],
    ['Orca may decrease: it may lose much of its food: seal and tuna may decrease.']
  ], 'the round sentences for krill');
  ok(sk.flat().every(s => /\bmay\b/.test(s)), 'every ripple sentence is hedged with "may"');
  ok(!sk.flat().some(s => /\d/.test(s)), 'no ripple sentence gives a population number');

  /* ── the producer ── */
  const p = M.ripple(ocean, ['phytoplankton']);
  eq(plain(pick(p.rounds[0].statuses, ['zooplankton', 'krill'])), { zooplankton: 'collapse', krill: 'collapse' }, 'phytoplankton gone: zooplankton and krill may disappear in round 1');
  eq(plain(p.rounds[0].changed), ['zooplankton', 'krill'], 'and nothing else changes in round 1');
  eq(plain(p.final), {
    phytoplankton: 'removed', zooplankton: 'collapse', krill: 'collapse', herring: 'collapse', squid: 'collapse',
    'blue-whale': 'collapse', tuna: 'collapse', seal: 'collapse', orca: 'collapse'
  }, 'with its only producer gone, the whole web may disappear');
  eq(p.rounds.length, 4, 'one level a round: 4 rounds');
  eq(M.sentences(ocean, p)[0][0], 'Zooplankton may disappear: its only food, phytoplankton, is gone.', 'its first sentence');
  eq(M.sentences(ocean, p)[1][0], 'Herring may disappear: all of its food (zooplankton and krill) is gone or may disappear.', 'a species with two foods, both going');

  /* ── nothing removed; a top predator; the blue whale ── */
  const none = M.ripple(ocean, []);
  eq(none.rounds.length, 0, 'removing nothing: no rounds');
  ok(Object.values(none.final).every(s => s === 'stable'), 'removing nothing is all stable');
  const orca = M.ripple(ocean, ['orca']);
  eq(plain(orca.final), Object.assign(Object.fromEntries(ALL.map(id => [id, 'stable'])), { orca: 'removed', seal: 'increase', tuna: 'increase' }), 'orca gone: seal and tuna may increase, and that goes no further');
  eq(orca.rounds.length, 1, 'in 1 round');
  const whale = M.ripple(ocean, ['blue-whale']);
  eq(plain(whale.final), Object.assign(Object.fromEntries(ALL.map(id => [id, 'stable'])), { 'blue-whale': 'removed', krill: 'increase' }), 'blue whale gone: krill may increase, and the increase does not spread to herring or squid');

  /* ── a slight decrease, and a down status beats an increase ── */
  {
    const w = { name: 't', species: [
      { id: 'g', name: 'Grass', kind: 'producer', eats: [] }, { id: 'h', name: 'Herb', kind: 'producer', eats: [] },
      { id: 'b', name: 'Bush', kind: 'producer', eats: [] }, { id: 'f', name: 'Fern', kind: 'producer', eats: [] },
      { id: 'r', name: 'Rabbit', kind: 'consumer', eats: ['g', 'h', 'b', 'f'] }, { id: 'm', name: 'Mouse', kind: 'consumer', eats: ['g', 'h'] },
      { id: 'x', name: 'Fox', kind: 'consumer', eats: ['r', 'm'] }] };
    const r = M.ripple(w, ['g']);
    eq(r.rounds[0].statuses.r, 'slight', 'losing one food of four (0.25) is a slight decrease');
    eq(r.rounds[0].statuses.m, 'decrease', 'losing one food of two (0.5) is a decrease');
    eq(r.rounds[1].statuses.x, 'slight', 'a fox whose foods are at 0.25 and 0.5 (mean 0.375) decreases slightly');
    eq(r.rounds[0].statuses.h, 'stable', 'the herb: nothing that eats it is down yet in round 1');
    eq(r.rounds[1].statuses.h, 'increase', 'then the rabbit and mouse eat less of it: it may increase');
    eq(M.sentences(w, r)[0][0], 'Rabbit may decrease a little: a small part of its food is affected: grass is gone.', 'the slight sentence');
    const hawk = { name: 'h', species: w.species.concat([{ id: 'k', name: 'Hawk', kind: 'consumer', eats: ['r'] }]) };
    eq(M.ripple(hawk, ['g']).rounds[1].statuses.k, 'slight', 'a hawk eating only a slightly decreasing rabbit decreases slightly too (0.25 carries)');
    const five = { name: 'f', species: [
      { id: 'p1', name: 'P1', kind: 'producer', eats: [] }, { id: 'p2', name: 'P2', kind: 'producer', eats: [] },
      { id: 'p3', name: 'P3', kind: 'producer', eats: [] }, { id: 'p4', name: 'P4', kind: 'producer', eats: [] },
      { id: 'p5', name: 'P5', kind: 'producer', eats: [] }, { id: 'p6', name: 'P6', kind: 'producer', eats: [] },
      { id: 'h5', name: 'H5', kind: 'consumer', eats: ['p5', 'p6'] },
      { id: 'top', name: 'Top', kind: 'consumer', eats: ['p1', 'p2', 'p3', 'p4', 'h5'] }] };
    eq(M.ripple(five, ['p1', 'p2', 'p3', 'p4', 'p5']).rounds[1].statuses.top, 'decrease', 'four foods gone and the fifth decreasing (mean 0.9) is a decrease, not a collapse');
    const both = { name: 'u', species: [
      { id: 'a', name: 'Alga', kind: 'producer', eats: [] }, { id: 'c', name: 'Clam', kind: 'consumer', eats: ['a'] },
      { id: 'o', name: 'Otter', kind: 'consumer', eats: ['c'] }] };
    const rb = M.ripple(both, ['a', 'o']);
    eq(rb.rounds[0].statuses.c, 'collapse', 'a clam losing its food AND its predator: the loss wins over the increase');
  }

  /* ── the words ── */
  eq(['removed', 'collapse', 'decrease', 'slight', 'increase', 'stable'].map(M.statusWords), ['removed', 'may disappear', 'may decrease', 'may decrease a little', 'may increase', ''], 'status words, all hedged');

  /* ── every single removal settles, and only removed species are removed ── */
  for (const id of ALL) {
    const r = M.ripple(ocean, [id]);
    ok(r.rounds.length <= 5, `removing ${name(id)} settles within the 5 levels (${r.rounds.length})`);
    ok(Object.entries(r.final).every(([s, st]) => (st === 'removed') === (s === id)), `removing ${name(id)}: only it is removed`);
    const again = M.ripple(ocean, [id]);
    eq(plain(again), plain(r), `removing ${name(id)} gives the same ripple twice`);
    const sn = M.sentences(ocean, r);
    eq(sn.map(x => x.length), r.rounds.map(x => x.changed.length), `removing ${name(id)}: one sentence per change`);
  }

  /* ── the pyramid ── */
  eq(plain(M.pyramid(10000, 10, 5)), [10000, 1000, 100, 10, 1], 'pyramid at 10 percent from 10,000');
  eq(plain(M.pyramid(10000, 20, 3)), [10000, 2000, 400], 'pyramid at 20 percent');
  eq(plain(M.pyramid(1000, 5, 3)), [1000, 50, 2.5], 'pyramid at 5 percent from 1,000');

  /* ── validate ── */
  const cyc = { name: 'c', species: [
    { id: 'a', name: 'A', kind: 'producer', eats: [] }, { id: 'b', name: 'B', kind: 'consumer', eats: ['a', 'c'] },
    { id: 'c', name: 'C', kind: 'consumer', eats: ['b'] }] };
  eq(M.validate(cyc), null, 'a web with a cycle is refused');
  ok(M.problems(cyc).some(s => /cycle/.test(s)), 'and the reason names the cycle: ' + M.problems(cyc).join('; '));
  const miss = { name: 'm', species: [{ id: 'a', name: 'A', kind: 'producer', eats: [] }, { id: 'b', name: 'B', kind: 'consumer', eats: ['zz'] }] };
  eq(M.validate(miss), null, 'a web eating a missing id is refused');
  ok(M.problems(miss).some(s => /not in the web/.test(s)), 'and says so');
  const many = { name: 'big', species: Array.from({ length: 25 }, (_, i) => i ? { id: 's' + i, name: 'S' + i, kind: 'consumer', eats: ['s0'] } : { id: 's0', name: 'S0', kind: 'producer', eats: [] }) };
  eq(M.validate(many), null, 'more than 24 species is refused');
  eq(M.validate(Object.assign({}, many, { species: many.species.slice(0, 24) })) !== null, true, '24 species is fine');
  const refuse = [
    ['a name over 30 characters', { name: 'n', species: [{ id: 'a', name: 'x'.repeat(31), kind: 'producer', eats: [] }] }],
    ['a duplicate id', { name: 'n', species: [{ id: 'a', name: 'A', kind: 'producer', eats: [] }, { id: 'a', name: 'B', kind: 'producer', eats: [] }] }],
    ['a species eating itself', { name: 'n', species: [{ id: 'a', name: 'A', kind: 'producer', eats: [] }, { id: 'b', name: 'B', kind: 'consumer', eats: ['b'] }] }],
    ['a producer that eats', { name: 'n', species: [{ id: 'a', name: 'A', kind: 'producer', eats: [] }, { id: 'b', name: 'B', kind: 'producer', eats: ['a'] }] }],
    ['a consumer that eats nothing', { name: 'n', species: [{ id: 'a', name: 'A', kind: 'consumer', eats: [] }] }],
    ['a bad kind', { name: 'n', species: [{ id: 'a', name: 'A', kind: 'rock', eats: [] }] }],
    ['a bad id', { name: 'n', species: [{ id: '<b>', name: 'A', kind: 'producer', eats: [] }] }],
    ['no species', { name: 'n', species: [] }],
    ['no name', { species: [{ id: 'a', name: 'A', kind: 'producer', eats: [] }] }],
    ['not an object', 'web'], ['null', null], ['an array', []]
  ];
  for (const [what, v] of refuse) eq(M.validate(v), null, `validate refuses ${what}`);
  const clean = M.validate({ name: '  Mine ', extra: 1, species: [{ id: 'a', name: ' Grass ', kind: 'producer', eats: [], level: 9, html: '<b>' }, { id: 'b', name: 'Cow', kind: 'consumer', eats: ['a'] }] });
  eq(plain(clean), { name: 'Mine', species: [{ id: 'a', name: 'Grass', kind: 'producer', eats: [] }, { id: 'b', name: 'Cow', kind: 'consumer', eats: ['a'] }] }, 'validate keeps only the known fields, trimmed (a level is recomputed, never trusted)');
  return bad;
}

let failed = 0;
const real = check(load());
real.forEach(m => console.log('  FAIL ' + m));
failed += real.length;
console.log(`fw-model: real file ${real.length ? real.length + ' FAILED' : 'passes'}`);

const MUTANTS = [
  ['increases propagate (spec mutant 1)', s => s.replace("if (mean(eaters, prev) > 0) return 'increase';",
    "if (mean(eaters, prev) > 0 || s.eats.some(function (x) { return prev[x] === 'increase'; })) return 'increase';")],
  ['the 0.5 weight dropped (spec mutant 2)', s => s.replace('decrease: 0.5, slight', 'decrease: 0, slight')],
  ['an increase carries a weight', s => s.replace('slight: 0.25 };', "slight: 0.25, increase: 0.25 };")],
  ['the 0.5 threshold is strict', s => s.replace('if (preyLoss >= 0.5) return', 'if (preyLoss > 0.5) return')],
  ['collapse at less than all food', s => s.replace('if (preyLoss >= 1) return', 'if (preyLoss >= 0.9) return')],
  ['the predator check comes first', s => s.replace("    if (preyLoss >= 1) return 'collapse';", "    if (mean(eaters, prev) > 0 && preyLoss < 1) return 'increase';\n    if (preyLoss >= 1) return 'collapse';")],
  ['a round reads its own changes', s => s.replace("nextStatus(s, prev, eaters[s.id]);", "nextStatus(s, Object.assign(prev, next), eaters[s.id]);")],
  ['level from the lowest prey', s => s.replace('hi = Math.max(hi, lv(p, seen));', 'hi = hi ? Math.min(hi, lv(p, seen)) : lv(p, seen);')],
  ['the weight of slight dropped', s => s.replace('slight: 0.25 };', 'slight: 0 };')],
  ['no cycle check', s => s.replace("if (seen[id]) throw new Error('the web has a cycle through \"' + id + '\"');", "if (seen[id]) return 1;")],
  ['the missing-id check gone', s => s.replace("if (typeof p !== 'string' || !seen[p]) why.push", "if (false) why.push")],
  ['the species limit off by one', s => s.replace('v.species.length > LIMITS.species', 'v.species.length > LIMITS.species + 1')],
  ['pyramid in floating point', s => s.replace('var e = E1 * Math.pow(pct, k - 1) / Math.pow(100, k - 1);\n      out.push(Math.round(e * 1e6) / 1e6);', 'out.push(E1 * Math.pow(pct / 100, k - 1));')],
  ['a removal word without may', s => s.replace("collapse: 'may disappear'", "collapse: 'disappears'")]
];
let caught = 0;
for (const [label, fn] of MUTANTS) {
  let res;
  try { res = check(load(fn)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length) caught++;
  else { failed++; console.log(`  FAIL mutant not caught: ${label}`); }
}
console.log(`fw-model: ${caught} of ${MUTANTS.length} mutants caught`);
console.log(failed ? `fw-model: ${failed} FAILED` : 'fw-model: all passed');
process.exit(failed ? 1 : 0);
