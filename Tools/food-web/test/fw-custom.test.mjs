// fw-custom.test.mjs — CustomWeb (Tools/food-web/fw-custom.js), the teacher's own web on 141 Food Web (S09 part 3, AI-286).
//
//   node Tools/food-web/test/fw-custom.test.mjs   (npm run test:food-web-custom)
//
// What it holds: the palette of 24 (seven producers, seventeen animals, each with a drawing, no person or pet); every edit
// (add, food, delete, name, replace) and each refusal; that the food offered never makes a loop, however the web was built;
// that a web is never more than 5 levels tall; the stored shape and its round trip; and THE TWO-TAB RULE: an edit is applied
// to what is on disk, so a tab that is out of date cannot delete a species the other tab added or undo its food.
// Then the checker the Operator asked for: WebModel's ripple and pyramid on webs a teacher could build (loops refused,
// species nothing eats, many producers, one producer feeding everything), against an independent copy of the spec's rules,
// on 300 seeded random webs built only through CustomWeb.apply. Then mutants of fw-custom.js, each of which must fail.
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
const SRC = read('Tools/food-web/fw-custom.js');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read('_shared/list-sentence.js'), ctx);
  vm.runInContext(read('Tools/food-web/fw-model.js'), ctx);
  vm.runInContext(read('Tools/food-web/fw-webs.js'), ctx);
  vm.runInContext(read('Tools/food-web/fw-icons.js'), ctx);
  vm.runInContext(src, ctx);
  return ctx;
}
const plain = o => JSON.parse(JSON.stringify(o));

/* the spec's ripple rules (S09 item 2), written again from the spec, not from fw-model.js */
const W8 = { removed: 1, collapse: 1, decrease: 0.5, slight: 0.25 };
function oracle(web, removed) {
  const gone = new Set(removed), eaters = {};
  web.species.forEach(s => { eaters[s.id] = web.species.filter(e => e.eats.includes(s.id)).map(e => e.id); });
  let prev = Object.fromEntries(web.species.map(s => [s.id, gone.has(s.id) ? 'removed' : 'stable']));
  const rounds = [];
  const mean = (ids, st) => ids.length ? ids.reduce((a, id) => a + (W8[st[id]] || 0), 0) / ids.length : 0;
  for (;;) {
    const next = {};
    for (const s of web.species) {
      if (gone.has(s.id)) { next[s.id] = 'removed'; continue; }
      const prey = s.kind === 'producer' ? 0 : mean(s.eats, prev), pred = mean(eaters[s.id], prev);
      next[s.id] = prey >= 1 ? 'collapse' : prey >= 0.5 ? 'decrease' : prey > 0 ? 'slight' : pred > 0 ? 'increase' : 'stable';
    }
    if (web.species.every(s => next[s.id] === prev[s.id])) break;
    rounds.push(next); prev = next;
    if (rounds.length > web.species.length + 1) throw new Error('the oracle did not settle');
  }
  return rounds;
}
/* a seeded generator (pure-logic suites may seed: CLAUDE.md) */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function check(ctx) {
  const C = ctx.CustomWeb, M = ctx.WebModel;
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const W = r => { ok(!r.error, 'an edit that should work was refused: ' + r.error); return r.web; };
  const ids = w => w.species.map(s => s.id);
  const sp = (w, id) => w.species.find(s => s.id === id);

  /* ── the palette ── */
  const P = plain(C.PALETTE);
  eq(P.length, 24, 'the palette holds 24 organisms');
  eq(P.filter(p => p.kind === 'producer').map(p => p.id), ['grass', 'algae', 'phytoplankton', 'oak', 'berry-bush', 'pondweed', 'kelp'], 'its producers are the spec\'s seven');
  eq(P.filter(p => p.kind === 'consumer').length, 17, 'and seventeen animals');
  eq(new Set(P.map(p => p.id)).size, 24, 'each id once');
  ok(P.every(p => /^[a-z0-9][a-z0-9-]*$/.test(p.id) && p.name.length >= 1 && p.name.length <= M.LIMITS.name), 'ids and names a link can carry');
  ok(P.every(p => ctx.WebIcons.names().includes(p.icon)), 'every organism has a drawing of its own: ' + P.filter(p => !ctx.WebIcons.names().includes(p.icon)).map(p => p.id));
  ok(P.every(p => C.GROUPS.some(g => g.id === p.group)) && C.GROUPS.every(g => P.some(p => p.group === g.id)), 'every organism is in a group, and no group is empty');
  ok(!P.some(p => /\b(human|person|people|dog|cat|kitten|puppy|hamster|goldfish|pet)\b/i.test(p.id + ' ' + p.name)), 'no person and no pet');
  /* a preset's names and drawings are the palette's for the same id, so a species looks the same wherever it is */
  for (const w of ['ocean', 'pond', 'forest']) ctx.FoodWebs.get(w).species.forEach(s => {
    const p = P.find(x => x.id === s.id);
    if (p) ok(p.name === s.name && p.icon === s.icon && p.kind === s.kind, `${s.id}: the palette and the ${w} web agree`);
  });
  eq(C.KEY, 'food-web:custom:v1', 'the key is the spec\'s');
  eq(C.MAX_LEVELS, 5, 'at most 5 levels');

  /* ── building a web ── */
  let w = C.empty();
  eq(plain(w), { name: 'My web', species: [] }, 'an empty web');
  eq(plain(C.foodChoices(w, 'mouse')), [], 'an empty web offers no food');
  ok(/at least one food/.test(C.apply(w, { type: 'add', id: 'mouse', eats: [] }).error), 'an animal with no food is refused');
  w = W(C.apply(w, { type: 'add', id: 'grass' }));
  w = W(C.apply(w, { type: 'add', id: 'oak', eats: ['grass'] }));
  eq(sp(w, 'oak').eats, [], 'a producer eats nothing, whatever it is handed');
  w = W(C.apply(w, { type: 'add', id: 'rabbit', eats: ['grass', 'nope', 'grass'] }));
  eq(sp(w, 'rabbit').eats, ['grass'], 'food not in the web, and food named twice, are dropped');
  eq(plain(sp(w, 'rabbit')), { id: 'rabbit', name: 'Rabbit', kind: 'consumer', eats: ['grass'] }, 'a species takes the palette\'s name and kind');
  ok(/already in the web/.test(C.apply(w, { type: 'add', id: 'rabbit', eats: ['grass'] }).error), 'an organism already in the web is refused');
  ok(/not on the list/.test(C.apply(w, { type: 'add', id: 'person', eats: ['grass'] }).error), 'an organism not on the palette is refused');
  ok(/not on the list/.test(C.apply(w, { type: 'add', id: 'dog', eats: ['rabbit'] }).error), 'so is a pet');
  w = W(C.apply(w, { type: 'add', id: 'caterpillar', eats: ['oak'] }));
  w = W(C.apply(w, { type: 'add', id: 'mouse', eats: ['oak', 'caterpillar'] }));
  w = W(C.apply(w, { type: 'add', id: 'fox', eats: ['mouse', 'rabbit'] }));
  eq(plain(M.levels(w)), { grass: 1, oak: 1, rabbit: 2, caterpillar: 2, mouse: 3, fox: 4 }, 'levels are recomputed as the web grows');
  ok(M.validate(w) !== null, 'every built web passes WebModel.validate');

  /* ── food never makes a loop ── */
  eq(plain(C.foodChoices(w, 'caterpillar', { any: true })), ['grass', 'oak', 'rabbit'], 'with Allow any food, the caterpillar is offered anything but itself, the mouse and the fox (which eat it, directly or through the mouse)');
  eq(plain(C.foodChoices(w, 'fox', { any: true })), ['grass', 'oak', 'rabbit', 'caterpillar', 'mouse'], 'the fox, at the top, is offered everything else');
  eq(plain(C.foodChoices(w, 'hawk', { any: true })), ids(w), 'an organism not yet in the web is offered every species');
  const cyc = C.apply(w, { type: 'eats', id: 'caterpillar', eats: ['fox'] });
  ok(/must eat something/.test(cyc.error), 'food that would make a loop is never kept: the caterpillar cannot eat the fox');
  const mixed = W(C.apply(w, { type: 'eats', id: 'caterpillar', eats: ['oak', 'mouse', 'grass'] }));
  eq(sp(mixed, 'caterpillar').eats, ['oak', 'grass'], 'a loop-making food in a list is dropped and the rest kept');
  ok(/producer/.test(C.apply(w, { type: 'eats', id: 'oak', eats: ['grass'] }).error), 'a producer is given no food');
  ok(/must eat something/.test(C.apply(w, { type: 'eats', id: 'fox', eats: [] }).error), 'an animal cannot be left with no food');
  const fox2 = W(C.apply(w, { type: 'eats', id: 'fox', eats: ['rabbit', 'mouse', 'caterpillar'], any: true }));
  eq(sp(fox2, 'fox').eats, ['rabbit', 'mouse', 'caterpillar'], 'what an animal eats is replaced, in the order ticked');

  /* ── at most 5 levels ── */
  let tall = C.empty();
  [['grass'], ['caterpillar', ['grass']], ['songbird', ['caterpillar']], ['snake', ['songbird']], ['hawk', ['snake']]].forEach(([id, eats]) => { tall = W(C.apply(tall, { type: 'add', id, eats })); });
  eq(Math.max(...Object.values(M.levels(tall))), 5, 'a chain of five is allowed');
  ok(/more than 5 levels/.test(C.apply(tall, { type: 'add', id: 'fox', eats: ['hawk'], any: true }).error), 'a sixth level is refused, with the reason');
  tall = W(C.apply(tall, { type: 'add', id: 'mouse', eats: ['grass'] }));
  ok(/more than 5 levels/.test(C.apply(tall, { type: 'eats', id: 'mouse', eats: ['hawk'], any: true }).error), 'and so is food that would lift a species above level 5');
  ok(/more than 5 levels/.test(C.apply(tall, { type: 'eats', id: 'caterpillar', eats: ['mouse'], any: true }).error), 'or lift the species that eat it above level 5');
  eq(M.problems({ name: 'T', species: [...tall.species, { id: 'fox', name: 'Fox', kind: 'consumer', eats: ['hawk'] }] }).some(p => /levels/.test(p)), true, 'WebModel itself refuses a web 6 levels tall (a link)');

  /* ── deleting ── */
  ok(/only food of caterpillar/.test(C.apply(w, { type: 'delete', id: 'oak' }).error), 'a species that is some animal\'s only food is not deleted, and the animal is named');
  let d = W(C.apply(w, { type: 'delete', id: 'caterpillar' }));
  eq([ids(d).includes('caterpillar'), sp(d, 'mouse').eats], [false, ['oak']], 'deleting takes it out and off every menu that had it');
  eq(plain(W(C.apply(d, { type: 'delete', id: 'caterpillar' }))), plain(d), 'deleting a species that is already gone changes nothing');
  ok(/no longer in the web/.test(C.apply(d, { type: 'eats', id: 'caterpillar', eats: ['oak'] }).error), 'changing the food of a species that is gone is refused');
  let all = w;
  for (const id of ['fox', 'mouse', 'caterpillar', 'rabbit', 'oak', 'grass']) all = W(C.apply(all, { type: 'delete', id }));
  eq(all.species.length, 0, 'every species can be deleted, top down');

  /* ── name, replace, the stored shape ── */
  eq(W(C.apply(w, { type: 'name', name: '  Back field  ' })).name, 'Back field', 'the name is trimmed');
  eq(W(C.apply(w, { type: 'name', name: '' })).name, 'My web', 'an empty name is My web');
  eq(W(C.apply(w, { type: 'name', name: 'x'.repeat(80) })).name.length, 60, 'a name is at most 60 characters');
  eq(plain(W(C.apply(w, { type: 'replace', web: null }))), { name: 'My web', species: [] }, 'Start over empties the web');
  ok(/cannot be opened/.test(C.apply(w, { type: 'replace', web: { name: 'Bad', species: [{ id: 'a', name: 'A', kind: 'consumer', eats: ['b'] }, { id: 'b', name: 'B', kind: 'consumer', eats: ['a'] }] } }).error), 'a web with a loop is never kept');
  const stored = plain(C.toStored(w));
  eq(Object.keys(stored), ['name', 'species'], 'the stored web is { name, species }');
  ok(stored.species.every(s => JSON.stringify(Object.keys(s)) === '["id","name","kind","eats"]'), 'each species is { id, name, kind, eats }: no drawing, no position, nothing else');
  eq(plain(C.fromStored(stored)), plain(w), 'and reads back as it was');
  eq(plain(C.toStored(C.withIcons(w))), stored, 'the web on screen (with its drawings) is stored without them');
  eq(C.toStored(C.empty()), null, 'an untouched empty web is not stored');
  eq(plain(C.toStored({ name: 'Pond study', species: [] })), { name: 'Pond study', species: [] }, 'an empty web keeps a name the teacher typed');
  eq(plain(C.fromStored({ name: 'Pond study', species: [] })), { name: 'Pond study', species: [] }, 'and reads it back');
  for (const junk of [null, 7, 'web', [], { name: 'x' }, { name: 'x', species: [{ id: 'q', name: 'Q', kind: 'consumer', eats: ['zz'] }] }]) eq(plain(C.fromStored(junk)), { name: 'My web', species: [] }, 'what cannot be read is an empty web: ' + JSON.stringify(junk));
  const ic = C.withIcons({ name: 'L', species: [{ id: 'kelp', name: 'Kelp', kind: 'producer', eats: [] }, { id: 'thing', name: 'Thing', kind: 'producer', eats: [] }] });
  eq(ic.species.map(s => s.icon), ['kelp', null], 'a link\'s species gets the palette\'s drawing, or none for an id the palette does not know');

  /* ── plausible diets (AI-326): the checklist offers what an animal really eats; Allow any food offers the rest ── */
  {
    const D = plain(C.DIETS);
    /* AI-332: THE DIET TABLE AS SHIPPED, pinned entry by entry (the order of a list does not matter). A changed entry
       fails here by name: a rabbit that may eat a hawk, a deer a frog, passed every suite before this. Change a diet on
       purpose by changing this table with it, and have the entry checked (CONTENT, fw-custom.js). */
    const PINNED = {
      'grass': [], 'algae': [], 'phytoplankton': [], 'oak': [], 'berry-bush': [], 'pondweed': [], 'kelp': [],
      'zooplankton': ['phytoplankton', 'algae'],
      'krill': ['phytoplankton', 'algae', 'zooplankton'],
      'water-flea': ['algae', 'phytoplankton'],
      'snail': ['algae', 'pondweed', 'grass', 'berry-bush', 'oak'],
      'sea-urchin': ['kelp', 'algae'],
      'caterpillar': ['oak', 'berry-bush', 'grass'],
      'dragonfly-nymph': ['water-flea', 'zooplankton', 'tadpole', 'minnow'],
      'tadpole': ['algae', 'pondweed', 'phytoplankton'],
      'minnow': ['algae', 'zooplankton', 'water-flea', 'dragonfly-nymph'],
      'frog': ['caterpillar', 'snail', 'dragonfly-nymph'],
      'snake': ['frog', 'tadpole', 'minnow', 'mouse', 'songbird'],
      'songbird': ['caterpillar', 'snail', 'berry-bush', 'grass', 'oak'],
      'hawk': ['mouse', 'rabbit', 'snake', 'songbird', 'frog'],
      'rabbit': ['grass', 'berry-bush', 'oak'],
      'deer': ['grass', 'oak', 'berry-bush'],
      'mouse': ['grass', 'oak', 'berry-bush', 'caterpillar'],
      'fox': ['rabbit', 'mouse', 'songbird', 'frog', 'berry-bush']
    };
    for (const id of new Set([...Object.keys(PINNED), ...Object.keys(D)])) {
      eq(D[id] && D[id].slice().sort(), PINNED[id] && PINNED[id].slice().sort(), `diet of ${id} is as pinned`);
    }
    eq(Object.keys(D).sort(), P.map(p => p.id).sort(), 'every organism of the palette has a diet line');
    ok(P.every(p => p.kind === 'producer' ? D[p.id].length === 0 : D[p.id].length > 0), 'producers eat nothing; every animal eats something');
    ok(Object.values(D).every(l => l.every(f => P.some(p => p.id === f)) && new Set(l).size === l.length), 'every food is on the palette, once');
    ok(P.every(p => !D[p.id].includes(p.id)), 'nothing eats itself');
    /* the whole palette can be built with diets alone, in at most 5 levels: every animal has a producer below it */
    let all24 = C.empty();
    const levelsOf = {};
    const left = P.slice();
    for (let pass = 0; pass < 30 && left.length; pass++) for (let i = left.length - 1; i >= 0; i--) {
      const p = left[i], food = D[p.id].filter(f => all24.species.some(s => s.id === f));
      if (p.kind === 'consumer' && food.length < Math.min(1, D[p.id].length)) continue;
      const res = C.apply(all24, { type: 'add', id: p.id, eats: food.slice(0, 1) });
      if (!res.error) { all24 = res.web; left.splice(i, 1); }
    }
    eq(left.map(p => p.id), [], 'the whole palette can be added with diet food only');
    Object.assign(levelsOf, M.levels(all24));
    let farm = C.empty();
    [['grass'], ['kelp'], ['oak'], ['rabbit', ['grass']], ['mouse', ['grass']]].forEach(([id, eats]) => { farm = W(C.apply(farm, { type: 'add', id, eats })); });
    eq(plain(C.foodChoices(farm, 'hawk')), ['rabbit', 'mouse'], 'a hawk is offered the rabbit and the mouse, not grass, kelp or an oak');
    eq(plain(C.foodChoices(farm, 'rabbit')), ['grass', 'oak'], 'a rabbit is offered grass and the oak, not kelp, a mouse or itself');
    eq(plain(C.foodChoices(farm, 'rabbit', { any: true })), ['grass', 'kelp', 'oak', 'mouse'], 'with Allow any food, anything that makes no loop');
    ok(/The hawk does not eat grass\. To give it any food, turn on Allow any food\./.test(C.apply(farm, { type: 'add', id: 'hawk', eats: ['grass'] }).error || ''), 'adding an animal with food off its diet is refused with the reason');
    eq(sp(W(C.apply(farm, { type: 'add', id: 'hawk', eats: ['grass'], any: true })), 'hawk').eats, ['grass'], 'and allowed with Allow any food');
    ok(/The rabbit does not eat kelp/.test(C.apply(farm, { type: 'eats', id: 'rabbit', add: ['kelp'] }).error || ''), 'a tick off the diet is refused with the reason');
    eq(sp(W(C.apply(farm, { type: 'eats', id: 'rabbit', add: ['kelp'], any: true })), 'rabbit').eats, ['grass', 'kelp'], 'and kept with Allow any food');
    /* a web from before the diets (or built with the switch on): its odd food stays, offered and ticked, and is kept through other edits */
    const old = { name: 'Old', species: [{ id: 'kelp', name: 'Kelp', kind: 'producer', eats: [] }, { id: 'grass', name: 'Grass', kind: 'producer', eats: [] }, { id: 'rabbit', name: 'Rabbit', kind: 'consumer', eats: ['kelp'] }] };
    const o1 = W(C.apply(C.empty(), { type: 'replace', web: old }));
    eq(plain(o1), old, 'an old web with a rabbit eating kelp loads exactly as stored');
    eq(plain(C.fromStored(old)), old, 'and reads back from disk unchanged');
    eq(plain(C.foodChoices(o1, 'rabbit')), ['kelp', 'grass'], 'its odd food is still offered (so it shows ticked), with the diet\'s');
    const o2 = W(C.apply(o1, { type: 'eats', id: 'rabbit', add: ['grass'] }));
    eq(sp(o2, 'rabbit').eats, ['kelp', 'grass'], 'a diet tick keeps the odd food, never dropping it');
    eq(sp(W(C.apply(o2, { type: 'eats', id: 'rabbit', eats: ['kelp', 'grass'] })), 'rabbit').eats, ['kelp', 'grass'], 'and so does a whole-list edit');
    ok(/does not eat kelp/.test(C.apply(W(C.apply(o2, { type: 'eats', id: 'rabbit', remove: ['kelp'] })), { type: 'eats', id: 'rabbit', add: ['kelp'] }).error || ''), 'once unticked, the odd food needs the switch again');
  }

  /* ── two tabs: every edit is applied to the disk as it is now ── */
  {
    const d0 = w;                                                        /* both tabs opened on this */
    const a1 = W(C.apply(d0, { type: 'add', id: 'hawk', eats: ['mouse', 'rabbit'] }));   /* tab A adds a hawk; disk = a1 */
    const b1 = W(C.apply(a1, { type: 'add', id: 'deer', eats: ['grass', 'oak'] }));      /* tab B, still showing d0, adds deer */
    eq(['hawk', 'deer'].map(id => ids(b1).includes(id)), [true, true], 'tab B\'s edit keeps the hawk tab A added: both are in the web');
    const a2 = W(C.apply(b1, { type: 'eats', id: 'fox', eats: ['rabbit', 'mouse', 'deer'], any: true }));   /* tab A gives the fox the deer */
    const b2 = W(C.apply(a2, { type: 'eats', id: 'hawk', eats: ['mouse'] }));                     /* tab B edits the hawk */
    eq(sp(b2, 'fox').eats, ['rabbit', 'mouse', 'deer'], 'tab B changing the hawk leaves the food tab A gave the fox');
    const del = C.apply(b2, { type: 'delete', id: 'deer' });
    ok(!del.error && sp(del.web, 'fox').eats.join() === 'rabbit,mouse', 'tab B deleting the deer takes it off the fox\'s food too');
    const gone = C.apply(del.web, { type: 'eats', id: 'deer', eats: ['grass'] });
    ok(!!gone.error, 'and tab A, not yet redrawn, cannot change the deer: it is told it changed in another tab');
    const only = C.apply(W(C.apply(b2, { type: 'eats', id: 'hawk', eats: ['mouse'] })), { type: 'delete', id: 'mouse' });
    ok(/only food of hawk/.test(only.error), 'tab B cannot delete the hawk\'s only food that tab A set');
    /* ticks for the same species, from a tab that missed the other's storage event (ML-85): merged by food */
    const t1 = W(C.apply(b1, { type: 'eats', id: 'fox', add: ['deer'], any: true }));        /* tab A ticks the deer for the fox */
    eq(sp(t1, 'fox').eats, ['rabbit', 'mouse', 'deer'], 'a tick adds that one food to what the disk holds');
    const t2 = W(C.apply(t1, { type: 'eats', id: 'fox', remove: ['mouse'] }));    /* stale tab B, still showing rabbit + mouse, unticks the mouse */
    eq(sp(t2, 'fox').eats, ['rabbit', 'deer'], 'a stale tab\'s untick keeps the food the other tab ticked for that species');
    const t3 = W(C.apply(t2, { type: 'eats', id: 'fox', add: ['mouse'], any: true }));
    eq(sp(t3, 'fox').eats, ['rabbit', 'mouse', 'deer'], 'and ticking it again puts it back, the deer still there');
    eq(sp(W(C.apply(t3, { type: 'eats', id: 'fox', add: ['deer'] })), 'fox').eats, ['rabbit', 'mouse', 'deer'], 'a tick the disk already holds changes nothing');
    ok(/must eat something/.test(C.apply(W(C.apply(w, { type: 'eats', id: 'caterpillar', eats: ['oak'] })), { type: 'eats', id: 'caterpillar', remove: ['oak'] }).error), 'an untick that would leave no food is refused');
    const lostTick = C.apply(del.web, { type: 'eats', id: 'fox', add: ['deer'] });
    ok(/cannot eat deer now: the web was changed in another tab/.test(lostTick.error || ''), 'a tick for food another tab deleted is refused with a sentence, not dropped quietly: ' + lostTick.error);
    ok(/would make a loop/.test(C.apply(w, { type: 'eats', id: 'caterpillar', add: ['fox'] }).error || ''), 'a tick that would make a loop on disk is refused');
  }

  /* ── the checker: the ripple and the pyramid on webs a teacher could build ── */
  {
    /* a species nothing eats and that eats from a producer nothing else uses */
    let iso = C.empty();
    [['grass'], ['algae'], ['rabbit', ['grass']], ['fox', ['rabbit']]].forEach(([id, eats]) => { iso = W(C.apply(iso, { type: 'add', id, eats })); });
    eq(plain(M.ripple(iso, ['algae']).rounds), [], 'taking out a producer nothing eats changes nothing else');
    eq(plain(M.ripple(iso, ['fox']).rounds.map(r => r.statuses)), [{ grass: 'stable', algae: 'stable', rabbit: 'increase', fox: 'removed' }], 'taking out the top animal: what it ate may increase, and the increase spreads no further');
    eq(plain(M.ripple(iso, ['grass']).final), { grass: 'removed', algae: 'stable', rabbit: 'collapse', fox: 'collapse' }, 'taking out the only food at the bottom: the chain above may disappear');
    /* one producer feeding everything, and seven producers */
    let one = C.empty();
    [['phytoplankton'], ['zooplankton', ['phytoplankton']], ['krill', ['phytoplankton']], ['minnow', ['zooplankton', 'krill']]].forEach(([id, eats]) => { one = W(C.apply(one, { type: 'add', id, eats, any: true })); });
    eq(plain(M.ripple(one, ['phytoplankton']).final), { phytoplankton: 'removed', zooplankton: 'collapse', krill: 'collapse', minnow: 'collapse' }, 'one producer under everything: all may disappear');
    let many = C.empty();
    ['grass', 'algae', 'phytoplankton', 'oak', 'berry-bush', 'pondweed', 'kelp'].forEach(id => { many = W(C.apply(many, { type: 'add', id })); });
    many = W(C.apply(many, { type: 'add', id: 'deer', eats: ['grass', 'oak', 'berry-bush'] }));
    eq(plain(M.ripple(many, ['oak']).final.deer), 'slight', 'a third of its food gone: may decrease a little');
    eq(plain(M.ripple(many, ['oak', 'grass']).final.deer), 'decrease', 'two thirds gone: may decrease');
    eq(M.byLevel(many).map(r => r.length), [7, 1], 'seven producers share level 1');
    eq(plain(M.pyramid(10000, 10, M.byLevel(many).length)), [10000, 1000], 'and the pyramid has a bar per level of this web');
    /* 300 random webs built only through apply(), each against the oracle for random removals */
    const r = rng(141286);
    let webs = 0, checked = 0, refusedLoops = 0;
    for (let n = 0; n < 300; n++) {
      let rw = C.empty();
      const order = P.slice().sort(() => r() - 0.5);
      for (const p of order.slice(0, 3 + Math.floor(r() * 21))) {
        const choices = C.foodChoices(rw, p.id);
        const eats = choices.filter(() => r() < 0.35);
        if (p.kind === 'consumer' && !eats.length && choices.length) eats.push(choices[Math.floor(r() * choices.length)]);
        const res = C.apply(rw, { type: 'add', id: p.id, eats });
        if (!res.error) rw = res.web;
      }
      /* now try to give a random animal a random food from anywhere in the web: a loop must never be kept */
      for (let t = 0; t < 6; t++) {
        const an = rw.species.filter(s => s.kind === 'consumer');
        if (!an.length) break;
        const a = an[Math.floor(r() * an.length)], f = rw.species[Math.floor(r() * rw.species.length)];
        const res = C.apply(rw, { type: 'eats', id: a.id, eats: a.eats.concat([f.id]), any: true });
        if (!res.error) {
          if (!res.web.species.find(s => s.id === a.id).eats.includes(f.id)) refusedLoops++;
          rw = res.web;
        }
      }
      if (!rw.species.length) continue;
      webs++;
      ok(M.validate(rw) !== null, `random web ${n}: passes validate (${M.problems(rw).join('; ')})`);
      ok(Math.max(...Object.values(M.levels(rw))) <= 5, `random web ${n}: at most 5 levels`);
      for (let k = 0; k < 4; k++) {
        const rem = rw.species.filter(() => r() < 0.25).map(s => s.id);
        const got = M.ripple(rw, rem).rounds.map(x => x.statuses), want = oracle(rw, rem);
        checked++;
        if (JSON.stringify(plain(got)) !== JSON.stringify(want)) { bad.push(`random web ${n}, removing ${rem}: the ripple differs from the spec's rules`); break; }
        ok(got.length <= M.byLevel(rw).length, `random web ${n}: the ripple settles within its number of levels (${got.length})`);
        const fin = got.length ? got[got.length - 1] : null;
        if (fin) ok(rw.species.every(s => s.kind !== 'producer' || rem.includes(s.id) || ['stable', 'increase'].includes(fin[s.id])), `random web ${n}: a producer never goes down unless taken out`);
      }
    }
    ok(webs >= 250 && checked >= 1000, `the checker ran on ${webs} built webs and ${checked} removals`);
    ok(refusedLoops > 0, `and loop-making food was offered and dropped ${refusedLoops} times, never kept`);
  }
  return bad;
}

let failed = 0;
const res = check(load());
res.slice(0, 40).forEach(m => console.log('  FAIL ' + m));
failed += res.length;
console.log(`fw-custom: ${res.length ? res.length + ' failed' : 'all checks passed'}`);

const MUTANTS = [
  ['diets ignored', s => s.replace("(any || inDiet(id, s.id) || has.indexOf(s.id) >= 0)", "true")],
  ['an odd food not kept', s => s.replace("(any || inDiet(id, s.id) || has.indexOf(s.id) >= 0)", "(any || inDiet(id, s.id))")],
  ['add skips the diet', s => s.replace("var odd = op.any ? [] :", "var odd = true ? [] :")],
  ['food offered past direct eaters only', s => s.replace("if (s.eats.indexOf(x) >= 0 && !seen[s.id]) { seen[s.id] = true; todo.push(s.id); }", "if (s.eats.indexOf(x) >= 0 && !seen[s.id] && x === id) { seen[s.id] = true; }")],
  ['a species may eat itself', s => s.replace("return s.id !== id && !above[s.id] &&", "return !above[s.id] &&")],
  ['the only-food check gone', s => s.replace('if (left.length) {', 'if (false) {')],
  ['delete leaves the eats', s => s.replace("web.species.forEach(function (x) { x.eats = x.eats.filter(function (f) { return f !== op.id; }); });", '')],
  ['an animal may have no food', s => s.replace("if (!eats.length) return { error: 'Tick", "if (false) return { error: 'Tick")],
  ['the level check skipped', s => s.replace('var bad = check(web);', 'var bad = null;')],
  ['a pet on the palette', s => s.replace("C('fox', 'Fox', 'fox', 'mammal')", "C('fox', 'Fox', 'fox', 'mammal'),\n    C('dog', 'Dog', 'fox', 'mammal')")],
  ['the stored web keeps the drawing', s => s.replace("return M().validate(web);\n  }\n  function withIcons", "return copy(web);\n  }\n  function withIcons")],
  ['a tick replaces the food on disk', s => s.replace("var keep = s.eats.filter(function (f) { return rem.indexOf(f) < 0; }).concat(add);", "var keep = add.length ? add : s.eats.filter(function (f) { return rem.indexOf(f) < 0; });")],
  ['an untick is ignored', s => s.replace("return rem.indexOf(f) < 0; }).concat(add);", "return true; }).concat(add);")],
  ['a lost tick is dropped quietly', s => s.replace('if (lost.length) {', 'if (false) {')],
  ['a rabbit may eat the hawk (AI-332)', s => s.replace("'rabbit': ['grass', 'berry-bush', 'oak']", "'rabbit': ['grass', 'berry-bush', 'oak', 'hawk']")],
  ['a deer may eat the frog (AI-332)', s => s.replace("'deer': ['grass', 'oak', 'berry-bush']", "'deer': ['grass', 'oak', 'berry-bush', 'frog']")],
  ['a food dropped from the fox (AI-332)', s => s.replace("'fox': ['rabbit', 'mouse', 'songbird', 'frog', 'berry-bush']", "'fox': ['rabbit', 'mouse', 'songbird', 'frog']")],
  ['an edit to a deleted species is applied anyway', s => s.replace("if (!s) return { error: 'That species is no longer in the web", "if (!s) return { web: web, x: 'That species is no longer in the web")]
];
let caught = 0;
for (const [label, fn] of MUTANTS) {
  let r;
  try { r = check(load(fn)); } catch (e) { r = ['threw: ' + e.message]; }
  if (r.length) caught++;
  else { failed++; console.log(`  FAIL mutant not caught: ${label}`); }
}
console.log(`fw-custom: ${caught} of ${MUTANTS.length} mutants caught`);
console.log(failed ? `fw-custom: ${failed} FAILED` : 'fw-custom: all passed');
process.exit(failed ? 1 : 0);
