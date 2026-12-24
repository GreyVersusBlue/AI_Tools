// deg-rotation.test.mjs — pure-logic checks for deg-rotation.js (E02 part 1): the no-repeat rotation
// 055's projector and worksheets draw from. No browser, no clock, no Math.random.
//
//   node Tools/daily-editing-warmup-generator/test/deg-rotation.test.mjs   (npm run test:editing-rotation)
//   DEG_MODULE=<path> node ...   runs the same checks on a broken copy (how the mutants are shown)
//
// Exits 1 on any failure. Every id here is invented.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.DEG_MODULE || path.join(dir, '..', 'deg-rotation.js');
const shim = {};
shim.globalThis = shim;
// DegRotation is a wrapper over _shared/no-repeat.js (WE12): load the shared rule first (this prologue is the only line changed).
for (const f of [path.join(dir, '..', '..', '..', '_shared', 'no-repeat.js'), file]) {
  new Function('globalThis', fs.readFileSync(f, 'utf8').replace(/\}\)\(typeof window[^\n]*\);?\s*$/, '})(globalThis);'))(shim);
}
const R = shim.DegRotation;
if (!R) { console.error('DegRotation did not load'); process.exit(1); }

let failures = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }

// A small seeded rng (mulberry32) so a failure replays.
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ids = n => Array.from({ length: n }, (_, i) => 'b' + i);
const POOL = ids(40);

// ---- clean: never throws, keeps only what is a state
eq(R.clean(undefined), { ids: [], cycles: 0 }, 'nothing stored reads as an empty state');
eq(R.clean('junk'), { ids: [], cycles: 0 }, 'a string is not a state');
eq(R.clean({ ids: 'b1', cycles: 'x' }), { ids: [], cycles: 0 }, 'ids that are not a list, cycles that are not a number');
eq(R.clean({ ids: ['b1', 'b1', 7, '', null, 'b2'], cycles: 2.9 }), { ids: ['b1', 'b2'], cycles: 2 }, 'repeats and non-ids dropped; cycles floored');
eq(R.clean({ ids: ['b1'], cycles: -3 }).cycles, 0, 'a negative cycle count reads as 0');
eq(R.clean({ ids: ['b1', 'gone', 'b2'], cycles: 1 }, ['b1', 'b2']).ids, ['b1', 'b2'], 'ids no sentence has any more are dropped when the known ids are given');
ok(R.clean({ ids: Array.from({ length: R.MAX_IDS + 50 }, (_, i) => 'x' + i) }).ids.length === R.MAX_IDS, 'a stored list is capped');
{ const s = { ids: ['b1'], cycles: 1 }; R.clean(s).ids.push('b9'); eq(s.ids, ['b1'], 'clean works on a copy'); }

// ---- next: the first unseen without an rng (the tool's old order), a random unseen with one
{
  const n = R.next(POOL, []);
  eq(n.id, 'b0', 'with nothing seen and no rng the first sentence comes up, the tool’s old order');
  eq(n.cycleDone, false, 'a fresh pool is not the end of a cycle');
  eq(R.next(POOL, ['b0', 'b1']).id, 'b2', 'seen sentences are skipped');
  eq(R.next([], ['b0']).id, null, 'an empty pool gives no sentence');
  eq(R.next(['x', 'x', 'y'], ['x']).id, 'y', 'a repeat in the pool changes nothing');
  eq(R.next(POOL, ['b0']).seen, ['b0'], 'next does not mark the sentence it hands back (it is on show, not yet seen)');
}

// ---- the property: no repeat until the pool is empty, then a new cycle
for (const seed of [1, 2, 3, 7, 99]) {
  const rng = rngFrom(seed);
  let seen = [];
  const shown = [];
  for (let i = 0; i < POOL.length; i++) {
    const n = R.next(POOL, seen, rng);
    ok(!n.cycleDone, `seed ${seed}: no cycle ends before the pool is used (step ${i})`);
    ok(!shown.includes(n.id), `seed ${seed}: ${n.id} was not shown twice in one cycle`);
    shown.push(n.id);
    seen = R.mark({ ids: n.seen, cycles: 0 }, n.id).ids;
  }
  eq([...shown].sort(), [...POOL].sort(), `seed ${seed}: one cycle shows every sentence exactly once`);
  const wrap = R.next(POOL, seen, rng);
  ok(wrap.cycleDone, `seed ${seed}: the 41st ask starts a new cycle`);
  eq(wrap.seen, [], `seed ${seed}: and the pool's seen list is cleared`);
  ok(POOL.includes(wrap.id), `seed ${seed}: with a sentence from the pool`);
}
{
  // the rng is used: different seeds give different first picks somewhere in 10 seeds
  const firsts = new Set();
  for (let s = 1; s <= 10; s++) firsts.add(R.next(POOL, [], rngFrom(s)).id);
  ok(firsts.size > 1, 'the rng chooses (ten seeds do not all give the same first sentence)');
  ok(R.next(POOL, [], () => 0.9999999).id === 'b39' && R.next(POOL, [], () => 0).id === 'b0', 'an rng at both ends stays inside the pool');
  ok(R.next(POOL, [], () => 1).id === 'b39' && R.next(POOL, [], () => NaN).id === 'b0', 'an rng that returns 1 or NaN does not run off the list');
}

// ---- a filter change starts from that pool's unseen set, and leaves the rest alone
{
  const homophones = ['b0', 'b2', 'b8', 'b9', 'b11'];
  let st = { ids: ['b0', 'b1', 'b2', 'b3'], cycles: 0 };
  eq(R.unseen(homophones, st.ids), ['b8', 'b9', 'b11'], 'a smaller pool shows only its own unseen sentences');
  eq(R.progress(homophones, st), { seen: 2, total: 5, cycle: 1 }, 'progress counts the pool, not the whole bank');
  eq(R.progress(POOL, st), { seen: 4, total: 40, cycle: 1 }, 'and the whole bank counts the same four');
  // finish the small pool
  let o = R.order(homophones, st);
  eq(o.order, ['b8', 'b9', 'b11'], 'the order walks the unseen sentences in pool order');
  ok(!o.cycleDone, 'it is not a new cycle yet');
  for (const id of o.order) st = R.mark(st, id);
  o = R.order(homophones, st);
  ok(o.cycleDone, 'with the small pool all seen, the next order starts a cycle');
  eq(o.state.cycles, 1, 'the cycle count rose by one');
  eq(o.order, homophones, 'the new cycle holds the whole pool again');
  eq(o.state.ids, ['b1', 'b3'], 'only the pool’s sentences were cleared; b1 and b3 (other filters) stay seen');
  eq(R.progress(POOL, o.state), { seen: 2, total: 40, cycle: 2 }, 'the whole bank still remembers its other two');
}

// ---- order: shuffle stays inside the unseen set
{
  const st = { ids: ['b3', 'b5'], cycles: 0 };
  const o = R.order(ids(8), st, rngFrom(5));
  eq([...o.order].sort(), ['b0', 'b1', 'b2', 'b4', 'b6', 'b7'], 'a shuffled order holds exactly the unseen sentences');
  ok(!o.order.includes('b3') && !o.order.includes('b5'), 'and never a seen one');
  ok(o.order.join() !== ['b0', 'b1', 'b2', 'b4', 'b6', 'b7'].join() || rngFrom(5)() < 0.001, 'and it is shuffled');
  eq(R.order([], st).order, [], 'an empty pool has an empty order');
  eq(R.order([], st).state, st, 'and changes nothing');
  eq(R.order(ids(8), st).order, ['b0', 'b1', 'b2', 'b4', 'b6', 'b7'], 'with no rng the order is the pool’s own');
}

// ---- mark and restart
{
  eq(R.mark({ ids: ['b1'], cycles: 1 }, 'b1'), { ids: ['b1'], cycles: 1 }, 'marking twice adds once');
  eq(R.mark({ ids: ['b1'], cycles: 1 }, 'b2'), { ids: ['b1', 'b2'], cycles: 1 }, 'marking adds');
  eq(R.mark({ ids: [], cycles: 0 }, null), { ids: [], cycles: 0 }, 'a missing id marks nothing');
  eq(R.restart(['b1', 'b2'], { ids: ['b1', 'b2', 'b9'], cycles: 3 }), { ids: ['b9'], cycles: 3 }, 'Start the cycle over clears the pool, keeps the others and the cycle count');
}

// ---- pick: five distinct for a week, unseen first, a cycle begun mid-pick
for (const seed of [1, 4, 8, 15, 16, 23, 42]) {
  const rng = rngFrom(seed);
  let st = R.clean(null);
  const all = [];
  for (let week = 0; week < 8; week++) {
    const p = R.pick(POOL, st, 5, rng);
    eq(new Set(p.ids).size, 5, `seed ${seed} week ${week}: five different sentences`);
    ok(p.ids.every(id => POOL.includes(id)), `seed ${seed} week ${week}: all from the pool`);
    all.push(...p.ids);
    st = p.state;
  }
  // 8 weeks x 5 = 40 = the pool: every sentence exactly once, cycle not yet begun
  eq([...all].sort(), [...POOL].sort(), `seed ${seed}: eight weeks of five use the forty sentences exactly once each`);
  eq(st.cycles, 0, `seed ${seed}: and no new cycle has begun`);
  const p9 = R.pick(POOL, st, 5, rng);
  ok(p9.cycleDone && p9.state.cycles === 1, `seed ${seed}: week nine begins cycle two`);
  eq(new Set(p9.ids).size, 5, `seed ${seed}: with five different sentences`);
}
{
  // a cycle that begins part-way through a pick keeps this pick's own ids out of the redraw
  const pool = ids(7);
  const st = { ids: ['b0', 'b1', 'b2', 'b3', 'b4'], cycles: 0 };
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const p = R.pick(pool, st, 5, rngFrom(seed));
    eq(new Set(p.ids).size, 5, `seed ${seed}: five different sentences across the cycle boundary`);
    ok(p.ids.includes('b5') && p.ids.includes('b6'), `seed ${seed}: the two unseen ones come first`);
    ok(p.cycleDone && p.state.cycles === 1, `seed ${seed}: the boundary began a cycle`);
    ok(!p.state.ids.includes('b0') || p.ids.includes('b0'), `seed ${seed}: the cleared sentences are seen again only if this pick took them`);
  }
  eq(R.pick(pool, st, 5).ids.slice(0, 2), ['b5', 'b6'], 'with no rng the unseen come first in pool order');
  eq(R.pick(ids(3), R.clean(null), 5).ids.length, 3, 'a pick is capped at the pool');
  eq(R.pick([], R.clean(null), 5).ids, [], 'an empty pool picks nothing');
  eq(R.pick(ids(9), R.clean(null), 0).ids, [], 'asking for none picks none');
}

// ---- progress and label
eq(R.label(R.progress(POOL, { ids: ids(12), cycles: 1 })), 'Seen 12 of 40 · cycle 2', 'the line the projector shows');
eq(R.label(R.progress([], R.clean(null))), '', 'no pool, no line');
eq(R.progress(POOL, R.clean(null)), { seen: 0, total: 40, cycle: 1 }, 'a fresh bank is cycle 1, nothing seen');
eq(R.progress(['b1', 'b1', 'b2'], { ids: ['b1'], cycles: 0 }), { seen: 1, total: 2, cycle: 1 }, 'a repeat in the pool counts once');

// ---- each list counts its own cycles (AI-299)
{
  const all = ['b1', 'b2', 'b3'], hom = ['b2'];
  const w = R.order(all, { ids: all, cycles: 0 }, null);
  eq(w.state, { ids: [], cycles: 1 }, 'the whole bank wrapping counts in cycles, with no by');
  eq(R.progress(hom, w.state, 'homophones|').cycle, 1, 'a filtered list that never ran out is still on cycle 1');
  const h = R.order(hom, { ids: ['b2'], cycles: 1 }, null, 'homophones|');
  eq(h.state, { ids: [], cycles: 1, by: { 'homophones|': 1 } }, 'a filtered list wrapping counts under its own name');
  eq([R.progress(all, h.state).cycle, R.progress(hom, h.state, 'homophones|').cycle], [2, 2], 'and neither count moves the other');
  eq(R.mark(h.state, 'b3').by, { 'homophones|': 1 }, 'mark keeps the counts');
  eq(R.restart(all, h.state).by, { 'homophones|': 1 }, 'restart keeps them');
  eq(R.pick(hom, { ids: ['b2'], cycles: 0 }, 1, null, 'homophones|').state.by, { 'homophones|': 1 }, 'pick counts the list it wrapped');
  eq(R.clean({ ids: [], cycles: 0, by: { a: 'x', b: -1, '': 3 } }), { ids: [], cycles: 0 }, 'junk counts are dropped');
}

console.log(`${checks - failures} of ${checks} checks passed`);
if (failures) { console.error(failures + ' failed'); process.exit(1); }
