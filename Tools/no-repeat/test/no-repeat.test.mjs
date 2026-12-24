// no-repeat.test.mjs — _shared/no-repeat.js (NoRepeat), the one no-repeat rule behind 055, 132, 133, 135 and 162 (WE12 part A). Pure Node.
//
//   node Tools/no-repeat/test/no-repeat.test.mjs   (npm run test:no-repeat)
//
// 1. The two rules it replaced keep their own suites, and they run here unchanged: deg-rotation.test.mjs (637
//    checks on DegRotation) and ms-pick.test.mjs (90 on MsPick), as child processes, both must exit 0. Every one of
//    their cases is therefore also a case of NoRepeat (the wrappers hold nothing of their own).
// 2. What the two profiles read differently (deg_seen_v1 and ms_seen_v1 keep their stored shapes, byte for byte).
// 3. What is new: forDate in the 'deg' profile with a filter's own cycle count, plan() (the forecast the week print
//    uses), the seeded draw being the same twice, nothing changed in what a caller passes in.
// Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '_shared', 'no-repeat.js'), 'utf8'), ctx);
const NR = ctx.NoRepeat;
if (!NR || typeof NR.bind !== 'function') { console.error('NoRepeat did not load'); process.exit(1); }
const DEG = NR.bind('deg'), MS = NR.bind('ms');

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const day = i => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
const ids = n => Array.from({ length: n }, (_, i) => 'b' + i);

// ---- 1. the two original suites, unchanged, still green over the shared rule
for (const [f, label] of [['Tools/daily-editing-warmup-generator/test/deg-rotation.test.mjs', 'deg-rotation.test.mjs'], ['Tools/mentor-sentence/test/ms-pick.test.mjs', 'ms-pick.test.mjs']]) {
  let code = 0;
  try { execFileSync(process.execPath, [path.join(root, f)], { encoding: 'utf8' }); } catch (e) { code = e.status || 1; }
  ok(code === 0, `${label} passes on the wrappers (exit ${code})`);
}

// ---- 2. the two profiles
eq(DEG.clean({ ids: ['a', '', 'a', 'b'], cycles: '3' }), { ids: ['a', 'b'], cycles: 3 }, "deg: an empty id is dropped and a numeric string counts");
eq(MS.clean({ ids: ['a', '', 'a', 'b'], cycles: '3' }), { ids: ['a', '', 'b'], cycles: 0 }, "ms: an empty id stays and a numeric string does not count");
eq(DEG.clean({ ids: [], cycles: 1e9 }).cycles, 99999, 'deg: the count is capped');
eq(MS.clean({ ids: [], cycles: 1e9 }).cycles, 1e9, 'ms: the count is not capped (as 132 always read it)');
eq(DEG.clean({ ids: ['a'], cycles: 1, by: { '|6': 2, '': 5, bad: 'x' } }), { ids: ['a'], cycles: 1, by: { '|6': 2 } }, 'deg keeps a filtered list’s count and drops junk');
eq(MS.clean({ ids: ['a'], cycles: 1, by: { '|6': 2 } }), { ids: ['a'], cycles: 1 }, 'ms has no per-list count');
eq(NR.clean({ ids: ['a'], cycles: 1 }), { ids: ['a'], cycles: 1 }, 'NoRepeat itself reads the deg shape');
eq(Object.keys(NR.bind('anything')).sort(), Object.keys(DEG).sort(), 'an unknown profile is the deg one');
ok(DEG.MAX_IDS === 5000 && NR.MAX_IDS === 5000, 'MAX_IDS is 5000');

// ---- 3. forDate in the deg profile: a filter counts its own cycles
{
  const pool = ids(5);
  let seen = null, state = null; const got = [];
  for (let i = 0; i < 5; i++) { const r = DEG.forDate(pool, seen, day(i), seeded(10 + i), state, { list: '|6' }); got.push(r.id); seen = r.seen; state = r.state; }
  eq(new Set(got).size, 5, 'five picks from a pool of five are all distinct');
  eq(seen, { ids: got, cycles: 0 }, 'and the whole-list cycle count is untouched');
  const r6 = DEG.forDate(pool, seen, day(5), seeded(1), state, { list: '|6' });
  eq([r6.restarted, r6.seen.cycles, r6.seen.by], [true, 0, { '|6': 1 }], 'a used-up filtered pool counts its own cycle under by[list]');
  ok(r6.id !== got[4], 'and does not open with the id shown last');
  const rAll = DEG.forDate(pool, seen, day(5), seeded(1), state, {});
  eq([rAll.restarted, rAll.seen.cycles, rAll.seen.by], [true, 1, undefined], 'the unfiltered list counts in cycles');
  const sub = DEG.forDate(['b0', 'b1'], { ids: ['b0', 'b1', 'z9'], cycles: 0 }, day(0), seeded(2), null, { list: 'x' });
  ok(sub.restarted && sub.seen.ids.includes('z9') && sub.seen.ids.length === 2, 'a new cycle of one pool leaves other ids seen');
  // the same date with the id still in the pool changes nothing, in both profiles
  for (const R of [DEG, MS]) {
    const a = R.forDate(pool, null, day(0), seeded(3), null, { list: '' });
    const b = R.forDate(pool, a.seen, day(0), seeded(99), a.state, { list: '' });
    eq([b.id, b.picked, b.restarted], [a.id, false, false], 'the same date: the same id, not a new pick');
    eq(b.seen, a.seen, 'and the seen record is as it was');
  }
}

// ---- 4. plan: the forecast is the draw run ahead, and stores nothing
{
  const pool = ids(12);
  const rngOf = date => seeded(date.split('-').join('') | 0);
  const dates = Array.from({ length: 5 }, (_, i) => day(i));
  const seen = { ids: ['b1', 'b4'], cycles: 2 };
  const before = JSON.stringify(seen);
  const plan = DEG.plan(pool, seen, dates, rngOf, null);
  eq(JSON.stringify(seen), before, 'plan changes nothing it is given');
  eq(plan.map(p => p.date), dates, 'one entry per date, in order');
  eq(new Set(plan.map(p => p.id)).size, 5, 'five days, five different sentences');
  ok(plan.every(p => !seen.ids.includes(p.id)), 'none of them is already seen');
  // the draw really made day by day gives the same five
  let s = seen, st = null; const real = [];
  for (const d of dates) { const r = DEG.forDate(pool, s, d, rngOf(d), st); real.push(r.id); s = r.seen; st = r.state; }
  eq(plan.map(p => p.id), real, 'the forecast is exactly the draws made one after the other');
  eq(DEG.plan(pool, seen, dates, rngOf, null).map(p => p.id), plan.map(p => p.id), 'and asking again gives the same forecast');
  // today's stored choice leads
  const lead = DEG.plan(pool, { ids: ['b7'], cycles: 0 }, dates, rngOf, { date: dates[0], id: 'b7' });
  eq([lead[0].id, lead[0].today], ['b7', true], 'today’s stored id is the first date’s and is not drawn again');
  ok(lead.slice(1).every(p => p.id !== 'b7'), 'and is not planned again');
  // a pool that runs out wraps, never opening a cycle with the id before it
  const small = ['a', 'b', 'c'];
  for (let k = 0; k < 40; k++) {
    const p = DEG.plan(small, null, Array.from({ length: 9 }, (_, i) => day(i)), d => seeded(k * 31 + d.length + (d.charCodeAt(9) || 0) + d.charCodeAt(8) * 7), null);
    for (let i = 1; i < 9; i++) if (p[i].restarted) ok(p[i].id !== p[i - 1].id, `seed ${k}: a new cycle does not open with the id before it`);
    for (let c = 0; c < 3; c++) eq(new Set(p.slice(3 * c, 3 * c + 3).map(x => x.id)).size, 3, `seed ${k}: cycle ${c + 1} has no repeat`);
  }
  eq(DEG.plan([], null, dates, rngOf, null), [], 'an empty pool plans nothing');
  eq(DEG.plan(pool, null, 'junk', rngOf, null), [], 'dates that are not a list plan nothing');
}

// ---- 5. the helpers that moved with the rule
eq(NR.today(new Date(2026, 0, 5, 23, 59)), '2026-01-05', 'today() is the local date');
eq(NR.schoolDates('2026-12-04', '2026-12-09'), ['2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09'], 'schoolDates: Monday to Friday');
eq(MS.startOver({ ids: ['a'], cycles: 1 }), { ids: [], cycles: 2 }, 'startOver empties the cycle and counts it');
eq(MS.cleanState({ date: '2026-12-06', id: 'm3' }), { date: '2026-12-06', id: 'm3' }, 'cleanState keeps a good state');


// ---- 6. two tabs, one record: merge(stored, mine, base)
{
  const base = { ids: ['a', 'b'], cycles: 0 };
  eq(DEG.merge(base, { ids: ['a', 'b', 'c'], cycles: 0 }, base), { ids: ['a', 'b', 'c'], cycles: 0 }, 'one tab (stored is what this tab read): exactly what it wants to write');
  eq(DEG.merge({ ids: ['a', 'b', 'x'], cycles: 0 }, { ids: ['a', 'b', 'c'], cycles: 0 }, base), { ids: ['a', 'b', 'x', 'c'], cycles: 0 }, 'another tab marked x meanwhile: both marks stay');
  eq(DEG.merge({ ids: ['a', 'b', 'x'], cycles: 0 }, { ids: [], cycles: 0 }, base), { ids: ['x'], cycles: 0 }, 'this tab started the cycle over: its removals apply, the other tab\'s mark stays');
  eq(DEG.merge({ ids: ['x'], cycles: 1 }, { ids: ['a', 'b', 'c'], cycles: 0 }, base), { ids: ['x'], cycles: 1 }, 'a cycle that has moved on wins over a stale copy');
  eq(DEG.merge({ ids: ['a', 'b'], cycles: 0 }, { ids: ['c'], cycles: 1 }, base), { ids: ['c'], cycles: 1 }, 'and this tab\'s newer cycle wins over the stored one');
  eq(DEG.merge({ ids: ['a'], cycles: 0, by: { 'ew|6': 1 } }, { ids: ['a', 'b'], cycles: 0 }, { ids: ['a'], cycles: 0 }), { ids: ['a'], cycles: 0, by: { 'ew|6': 1 } }, 'a filtered list that moved on counts as moved on');
  eq(MS.merge({ ids: ['m1', 'm9'], cycles: 0 }, { ids: ['m1', 'm2'], cycles: 0 }, { ids: ['m1'], cycles: 0 }), { ids: ['m1', 'm9', 'm2'], cycles: 0 }, 'the ms profile merges too');
  eq(DEG.merge('junk', { ids: ['a'], cycles: 0 }, null), { ids: ['a'], cycles: 0 }, 'damaged stored values never throw');
}

console.log(`\nno-repeat: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
