// fw-model.test.mjs — WebModel (Tools/food-web/fw-model.js) and the Ocean preset (fw-webs.js), 141 Food Web (S09, AI-235).
// The spec's "Done when" for the model: Ocean levels {phytoplankton 1, zooplankton 2, krill 2, herring 3, squid 3, blue whale 3,
// tuna 4, seal 4, orca 5}; removing krill gives rounds that end with blue whale collapse, herring, squid, tuna, seal and orca
// decrease, phytoplankton and zooplankton increase, in 3 rounds; removing the producer (phytoplankton) collapses zooplankton
// and krill in round 1; removing nothing is all stable; the pyramid at 10 percent from 10,000 is 10,000 / 1,000 / 100 / 10 / 1;
// a web with a cycle or a missing id is refused by validate. Then each round of the krill ripple in full, the round sentences,
// every single removal settling, the hedged wording, and the preset's own shape. Then the spec's two mutants (let increases
// propagate; drop the 0.5 weight) and more, each run against a broken copy of the file, which must fail.
// Part 2 (AI-263): the Pond and Forest webs, link for link and level for level as the spec lists them; an independent
// re-implementation of the spec's ripple rules (ORACLE, below) agreeing with WebModel.ripple on every removal of one, two
// or three species from each preset and on 400 seeded random webs; the "which ate it" wording for an increase; and the
// pyramid and its text checked EXACTLY, with integers, at every slider position (1,000 to 100,000 by 1,000; 5 to 20
// percent) for five levels.
// Part 3 (AI-286): WebModel.LIMITS.levels, 5: a random web taller than that is refused by validate, with the reason.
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
  eq(plain(W.list()), [{ id: 'ocean', name: 'Ocean' }, { id: 'pond', name: 'Pond' }, { id: 'forest', name: 'Forest' }], 'the three webs, Ocean first');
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
      'Phytoplankton may increase: krill, which ate it, is gone.',
      'Herring may decrease: it may lose much of its food, because krill is gone.',
      'Squid may decrease: it may lose much of its food, because krill is gone.',
      'Blue whale may disappear: its only food, krill, is gone.'
    ],
    [
      'Zooplankton may increase: herring and squid, which eat it, may decrease.',
      'Tuna may decrease: it may lose much of its food, because herring and squid may decrease.',
      'Seal may decrease: it may lose much of its food, because herring and squid may decrease.'
    ],
    ['Orca may decrease: it may lose much of its food, because seal and tuna may decrease.']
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
    eq(M.sentences(w, r)[0][0], 'Rabbit may decrease a little: it may lose a little of its food, because grass is gone.', 'the slight sentence');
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

  /* ── part 2: the Pond and Forest webs, as the spec lists them ── */
  const pond = W.get('pond'), forest = W.get('forest');
  const links = w => plain(Object.fromEntries(w.species.map(s => [s.id, s.eats.slice().sort()])));
  eq(links(pond), {
    algae: [], pondweed: [], 'water-flea': ['algae'], snail: ['algae', 'pondweed'], tadpole: ['algae', 'pondweed'],
    minnow: ['water-flea'], 'dragonfly-nymph': ['tadpole', 'water-flea'], frog: ['dragonfly-nymph', 'snail'],
    bass: ['dragonfly-nymph', 'minnow', 'tadpole'], heron: ['bass', 'frog', 'minnow']
  }, 'Pond\'s links are the spec\'s');
  eq(links(forest), {
    oak: [], grass: [], 'berry-bush': [], caterpillar: ['oak'], rabbit: ['berry-bush', 'grass'], deer: ['berry-bush', 'grass', 'oak'],
    mouse: ['berry-bush', 'caterpillar', 'oak'], songbird: ['berry-bush', 'caterpillar'], snake: ['mouse'],
    fox: ['berry-bush', 'mouse', 'rabbit', 'songbird'], hawk: ['mouse', 'rabbit', 'snake', 'songbird']
  }, 'Forest\'s links are the spec\'s');
  eq(plain(M.levels(pond)), { algae: 1, pondweed: 1, 'water-flea': 2, snail: 2, tadpole: 2, minnow: 3, 'dragonfly-nymph': 3, frog: 4, bass: 4, heron: 5 }, 'Pond levels');
  eq(plain(M.levels(forest)), { oak: 1, grass: 1, 'berry-bush': 1, caterpillar: 2, rabbit: 2, deer: 2, mouse: 3, songbird: 3, snake: 4, fox: 4, hawk: 5 }, 'Forest levels');
  eq(pond.species.map(s => s.name), ['Algae', 'Pondweed', 'Water flea', 'Snail', 'Tadpole', 'Minnow', 'Dragonfly nymph', 'Frog', 'Bass', 'Heron'], 'Pond names, in level order');
  eq(forest.species.map(s => s.name), ['Oak', 'Grass', 'Berry bush', 'Caterpillar', 'Rabbit', 'Deer', 'Mouse', 'Songbird', 'Snake', 'Fox', 'Hawk'], 'Forest names, in level order');
  for (const w of [pond, forest]) {
    ok(M.validate(w) !== null, `${w.name} passes validate: ` + M.problems(w).join('; '));
    ok(w.species.every(s => (s.kind === 'producer') === !s.eats.length), `${w.name}: a producer is exactly a species that eats nothing`);
    ok(w.species.every(s => ctx.WebIcons.names().includes(s.icon)), `${w.name}: every species has a drawing`);
    ok(!w.species.some(s => /human|person|people|dog|cat\b|pet/i.test(s.name)), `${w.name}: no human or pet is a node`);
    ok(w.species.every(s => s.name.length <= M.LIMITS.name), `${w.name}: names within the limit`);
    ok(typeof w.note === 'string' && w.note.length > 0, `${w.name} has a note`);
  }
  {
    const h = M.ripple(forest, ['hawk']);
    eq(h.final.snake, 'increase', 'Forest: hawks removed, the snake may increase (the predict answer)');
    eq(M.sentences(forest, h)[0].find(x => x.startsWith('Snake')), 'Snake may increase: hawk, which ate it, is gone.', 'and says why in the "which ate it" words');
    const two = { name: 't', species: [
      { id: 'a', name: 'Alga', kind: 'producer', eats: [] }, { id: 'b', name: 'Bug', kind: 'consumer', eats: ['a'] },
      { id: 'c', name: 'Carp', kind: 'consumer', eats: ['a'] }, { id: 'd', name: 'Duck', kind: 'consumer', eats: ['b'] }] };
    eq(M.reason(two, { a: 'stable', b: 'removed', c: 'removed', d: 'stable' }, 'a', 'increase'), 'bug and carp, which ate it, are gone', 'two eaters gone: "which ate it, are gone"');
    eq(M.reason(two, { a: 'stable', b: 'collapse', c: 'decrease', d: 'stable' }, 'a', 'increase'), 'bug, which eats it, may disappear; carp, which eats it, may decrease', 'one eater going, one decreasing');
    eq(M.reason(two, { a: 'stable', b: 'decrease', c: 'decrease', d: 'stable' }, 'a', 'increase'), 'bug and carp, which eat it, may decrease', 'two decreasing: "which eat it"');
    eq(M.reason(two, { a: 'stable', b: 'slight', c: 'decrease', d: 'stable' }, 'a', 'increase'), 'carp, which eats it, may decrease; bug, which eats it, may decrease a little', 'a slight eater is "may decrease a little", not "may decrease"');
    const three = { name: 'z', species: [
      { id: 'a', name: 'Alga', kind: 'producer', eats: [] }, { id: 'b', name: 'Bug', kind: 'consumer', eats: ['a'] },
      { id: 'c', name: 'Clam', kind: 'consumer', eats: ['a'] }, { id: 'e', name: 'Eel', kind: 'consumer', eats: ['a'] },
      { id: 'f', name: 'Fly', kind: 'consumer', eats: ['a'] }, { id: 'p', name: 'Pike', kind: 'consumer', eats: ['b', 'c', 'e', 'f'] }] };
    eq(M.reason(three, { a: 'stable', b: 'removed', c: 'collapse', e: 'decrease', f: 'decrease', p: 'stable' }, 'p', 'decrease'),
      'it may lose much of its food, because bug is gone, clam may disappear, and eel and fly may decrease', 'three kinds of loss are joined with commas, so the "and"s cannot run together');
  }

  /* ── ORACLE: the spec's ripple rules written again from the spec, independently, compared everywhere ── */
  function oracle(web, removed) {
    const Wt = { removed: 1, collapse: 1, decrease: 0.5, slight: 0.25 };
    const avg = (ids, st) => ids.length ? ids.reduce((a, x) => a + (Wt[st[x]] || 0), 0) / ids.length : 0;
    const eatersOf = id => web.species.filter(s => s.eats.includes(id)).map(s => s.id);
    let st = Object.fromEntries(web.species.map(s => [s.id, removed.includes(s.id) ? 'removed' : 'stable']));
    const rounds = [];
    for (let guard = 0; guard < 100; guard++) {
      const nx = {};
      for (const s of web.species) {
        if (removed.includes(s.id)) { nx[s.id] = 'removed'; continue; }
        const prey = s.kind === 'producer' ? 0 : avg(s.eats, st), pred = avg(eatersOf(s.id), st);
        nx[s.id] = prey >= 1 ? 'collapse' : prey >= 0.5 ? 'decrease' : prey > 0 ? 'slight' : pred > 0 ? 'increase' : 'stable';
      }
      if (web.species.every(s => nx[s.id] === st[s.id])) break;
      rounds.push(nx); st = nx;
    }
    return rounds;
  }
  const subsets = (ids, max) => {
    const out = [];
    const go = (start, cur) => { if (cur.length) out.push(cur.slice()); if (cur.length === max) return; for (let i = start; i < ids.length; i++) { cur.push(ids[i]); go(i + 1, cur); cur.pop(); } };
    go(0, []); return out;
  };
  let compared = 0;
  for (const w of [ocean, pond, forest]) {
    const ids = w.species.map(s => s.id), nLevels = M.byLevel(w).length;
    for (const rem of subsets(ids, 3)) {
      const got = M.ripple(w, rem), want = oracle(w, rem);
      compared++;
      if (JSON.stringify(plain(got.rounds.map(r => r.statuses))) !== JSON.stringify(want)) { bad.push(`${w.name} without ${rem.join(', ')}: the ripple differs from the oracle`); continue; }
      ok(got.rounds.length <= nLevels, `${w.name} without ${rem.join(', ')}: settles within ${nLevels} rounds (${got.rounds.length})`);
      const sn = M.sentences(w, got);
      ok(sn.every((x, i) => x.length === got.rounds[i].changed.length && x.every(t => / may | removed/.test(t) && !/undefined|NaN/.test(t))), `${w.name} without ${rem.join(', ')}: one hedged sentence per change`);
    }
  }
  /* 400 seeded random webs: up to 24 species, links only to earlier species (so acyclic) */
  let seed = 20261210, tooTall = 0;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let t = 0; t < 400; t++) {
    const n = 2 + Math.floor(rnd() * 23), sp = [];
    for (let i = 0; i < n; i++) {
      const prod = i === 0 || rnd() < 0.2;
      const eats = prod ? [] : [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => 's' + Math.floor(rnd() * i)))];
      sp.push({ id: 's' + i, name: 'S' + i, kind: prod ? 'producer' : 'consumer', eats });
    }
    const w = { name: 'r' + t, species: sp };
    /* part 3 (AI-286): a web more than 5 levels tall is refused (WebModel.LIMITS.levels); the ripple is still held on every one */
    const tall = Math.max(...Object.values(M.levels(w))) > M.LIMITS.levels;
    if (tall) { tooTall++; ok(M.validate(w) === null && M.problems(w).some(p => /more than 5 levels/.test(p)), `random web ${t}, more than 5 levels tall, is refused with that reason`); }
    else ok(M.validate(w) !== null, `random web ${t} is valid`);
    const rem = sp.filter(() => rnd() < 0.15).map(s => s.id);
    compared++;
    if (JSON.stringify(plain(M.ripple(w, rem).rounds.map(r => r.statuses))) !== JSON.stringify(oracle(w, rem))) bad.push(`random web ${t}: the ripple differs from the oracle`);
  }
  ok(compared > 900, 'the oracle was compared on ' + compared + ' cases');
  ok(tooTall > 20 && tooTall < 380, 'and both sides of the level limit were seen: ' + tooTall + ' of 400 webs too tall');

  /* ── the pyramid, EXACTLY: integers only. Level k = E1 x pct^(k-1) / 100^(k-1); its text is that rational in decimal ── */
  {
    const exact = (E1, pct, k) => {
      const num = BigInt(E1) * BigInt(pct) ** BigInt(k - 1), den = 100n ** BigInt(k - 1);
      const whole = num / den, rem = num % den;
      let f = '';
      if (rem) { const digits = 2 * (k - 1); f = '.' + (rem * 10n ** BigInt(digits) / den).toString().padStart(digits, '0').replace(/0+$/, ''); }
      return whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + f;
    };
    let wrong = [], n = 0;
    for (let E1 = 1000; E1 <= 100000; E1 += 1000) for (let pct = 5; pct <= 20; pct++) {
      const got = M.pyramid(E1, pct, 5);
      for (let k = 1; k <= 5; k++) {
        n++;
        const want = exact(E1, pct, k);
        if (M.kcal(got[k - 1]) !== want) wrong.push(`${E1} at ${pct}% level ${k}: ${M.kcal(got[k - 1])} not ${want}`);
        if (Math.abs(got[k - 1] - Number(want.replace(/,/g, ''))) > 1e-12 * Math.max(1, got[k - 1])) wrong.push(`${E1} at ${pct}% level ${k}: value ${got[k - 1]}`);
      }
    }
    eq(wrong.slice(0, 5), [], `the pyramid and its text are exact at all ${n} slider positions and levels`);
    eq([10000, 1000, 100, 10, 1].map(M.kcal), ['10,000', '1,000', '100', '10', '1'], 'kcal text at the defaults');
    eq(M.pyramid(1000, 5, 5).map(M.kcal), ['1,000', '50', '2.5', '0.125', '0.00625'], 'kcal text at the smallest setting');
    eq(M.pyramid(100000, 20, 5).map(M.kcal), ['100,000', '20,000', '4,000', '800', '160'], 'kcal text at the largest setting');
    eq(M.pyramid(10000, 10, 3)[2], 100, 'the predict question: 10,000 kcal at 10 percent leaves 100 at the third level');
  }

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
  ['pyramid in floating point', s => s.replace('var e = E1 * Math.pow(pct, k - 1) / Math.pow(100, k - 1);\n      out.push(Math.round(e * 1e8) / 1e8);', 'out.push(E1 * Math.pow(pct / 100, k - 1));')],
  ['the "which ate it" words lost', s => s.replace("(past ? 'ate' : (n ? 'eat' : 'eats'))", "'eats'")],
  ['the slight eaters lumped with the decreasing ones', s => s.replace("return st === 'decrease'; });\n      var g4", "return st === 'decrease' || st === 'slight'; });\n      var g4")],
  ['kcal text rounds to 2 places', s => s.replace('frac = Math.round((x - whole) * 1e8);', 'frac = Math.round((x - whole) * 100) * 1e6;')],
  ['the pyramid rounds to 1e4', s => s.replace('out.push(Math.round(e * 1e8) / 1e8);', 'out.push(Math.round(e * 1e4) / 1e4);')],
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
