// ms-pick.test.mjs — the no-repeat rule of 132 Mentor Sentence of the Day (E22), pure Node.
//
//   node Tools/mentor-sentence/test/ms-pick.test.mjs   (npm run test:mentor-pick)
//
// Pins MsPick.forDate: n picks over n days from a pool of n are all distinct, then a new cycle
// starts (cycles + 1) and its first pick is not the last one shown; the same date returns the
// same id with nothing changed; a changed filter draws from that filter's unseen set, and ids
// outside a pool survive its new cycle; an empty pool or a bad date gives null; the inputs are
// never changed; a bad rng value is clamped. Also restart(), usedIn(), cleanSeen(), cleanState()
// and today(). And the month calendar's plan (session 2): upcoming() lists the next unseen ids for
// a run of dates, today's choice first, never one twice in a cycle, a new cycle only once the pool
// is used, interleaved by craft, without changing its inputs (the calendar stores nothing), and it
// agrees with forDate's rule; schoolDates() lists weekdays or the days a test allows. Seeded rng (a pure suite may seed). Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
// MsPick is a wrapper over _shared/no-repeat.js (WE12): the shared rule loads first (this prologue is the only change).
vm.runInContext(fs.readFileSync(path.join(here, '..', '..', '..', '_shared', 'no-repeat.js'), 'utf8'), ctx);
for (const f of ['ms-bank.js', 'ms-pick.js']) vm.runInContext(fs.readFileSync(path.join(here, '..', f), 'utf8'), ctx);
const P = ctx.MsPick, B = ctx.MsBank;
// The pool the page offers by default, Grades 6–8 (''): the 80 rows these picks were pinned on before
// WE09 appended the grades 9–10 and 11–12 bands (AI-382), so every seeded draw below is unchanged.
const MID = ctx.MsBank.ROWS.filter(r => r.grade <= 8);

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function day(i) { const d = new Date(Date.UTC(2026, 8, 1 + i)); return d.toISOString().slice(0, 10); }

// a full cycle over the whole bank, for several seeds
for (const seed of [1, 7, 42, 2026]) {
  const pool = MID.map(r => r.id), rng = seeded(seed);
  let seen = null, state = null; const got = [];
  for (let i = 0; i < pool.length; i++) {
    const r = P.forDate(pool, seen, day(i), rng, state);
    got.push(r.id); seen = r.seen; state = r.state;
    if (i === 0) eq([r.picked, r.restarted], [true, false], `seed ${seed}: a first pick is a pick, not a restart`);
  }
  eq(new Set(got).size, pool.length, `seed ${seed}: 80 picks over 80 days are all distinct`);
  eq(seen.cycles, 0, `seed ${seed}: still the first cycle`);
  const next = P.forDate(pool, seen, day(80), rng, state);
  eq([next.restarted, next.seen.cycles, next.seen.ids.length], [true, 1, 1], `seed ${seed}: day 81 starts a new cycle with one id used`);
  ok(next.id !== got[got.length - 1], `seed ${seed}: the new cycle does not open with the sentence shown last`);
  // a second cycle is also all distinct
  let s2 = next.seen, st2 = next.state; const got2 = [next.id];
  for (let i = 1; i < pool.length; i++) { const r = P.forDate(pool, s2, day(80 + i), rng, st2); got2.push(r.id); s2 = r.seen; st2 = r.state; }
  eq(new Set(got2).size, pool.length, `seed ${seed}: the second cycle's 80 picks are all distinct too`);
}

// same date returns the same id, nothing changed
{
  const pool = ['a', 'b', 'c'];
  const r1 = P.forDate(pool, null, '2026-12-06', seeded(3), null);
  const seenCopy = JSON.stringify(r1.seen), stateCopy = JSON.stringify(r1.state);
  for (let i = 0; i < 5; i++) {
    const r = P.forDate(pool, r1.seen, '2026-12-06', seeded(100 + i), r1.state);
    eq([r.id, r.picked, r.restarted], [r1.id, false, false], `same date, visit ${i + 2}: the same id, not a new pick`);
    eq(r.seen.ids, r1.seen.ids, 'and the seen list is unchanged');
  }
  eq([JSON.stringify(r1.seen), JSON.stringify(r1.state)], [seenCopy, stateCopy], 'the inputs are never changed');
  const r2 = P.forDate(pool, r1.seen, '2026-12-07', seeded(3), r1.state);
  ok(r2.picked && r2.id !== r1.id, 'the next date picks a different, unused id');
}

// a changed filter uses that filter's unseen set
{
  const all = MID.map(r => r.id);
  const app = MID.filter(r => r.craft === 'appositive').map(r => r.id);
  const g6 = MID.filter(r => r.grade === 6).map(r => r.id);
  let seen = null, state = null; const rng = seeded(9);
  for (let i = 0; i < 5; i++) { const r = P.forDate(app, seen, day(i), rng, state); seen = r.seen; state = r.state; }
  eq(P.usedIn(app, seen), 5, 'five appositive days used five appositives');
  const sameDayOther = P.forDate(g6, seen, day(4), rng, state);
  ok(app.indexOf(state.id) !== -1 && g6.indexOf(state.id) === -1 ? sameDayOther.picked : true, 'today’s id outside the new filter means a new pick from it');
  ok(g6.indexOf(sameDayOther.id) !== -1, 'the pick comes from the new filter');
  ok(seen.ids.indexOf(sameDayOther.id) === -1, 'and is one that filter has not used');
  // finish the appositive pool: 3 more, then a new cycle that keeps other ids seen
  seen = sameDayOther.seen; state = sameDayOther.state;
  const before = new Set(seen.ids);
  const appLeft = app.filter(id => !before.has(id));
  for (let i = 0; i < appLeft.length; i++) { const r = P.forDate(app, seen, day(10 + i), rng, state); ok(appLeft.includes(r.id), 'the appositive pool uses its unseen ids first: ' + r.id); seen = r.seen; state = r.state; }
  const r = P.forDate(app, seen, day(20), rng, state);
  eq(r.restarted, true, 'the appositive pool, used up, starts a new cycle');
  ok(r.seen.ids.includes(sameDayOther.id), 'and the grade-6 id used under the other filter stays seen');
  eq(r.seen.ids.filter(id => app.includes(id)), [r.id], 'only the new pick is seen in the restarted pool');
  ok(all.length === 80, 'the bank is untouched');
}

// edges
eq(P.forDate([], null, '2026-12-06', Math.random, null), null, 'an empty pool gives null');
eq(P.forDate(['a'], null, 'Dec 6', Math.random, null), null, 'a bad date gives null');
{
  const one = P.forDate(['a'], { ids: ['a'], cycles: 2 }, '2026-12-06', () => 0.5, { date: '2026-12-05', id: 'a' });
  eq([one.id, one.restarted, one.seen.cycles], ['a', true, 3], 'a pool of one restarts onto its only id');
  eq(P.forDate(['a', 'b'], null, '2026-12-06', () => 1, null).id, 'a', 'an rng of 1 is clamped, not out of range');
  eq(P.forDate(['a', 'b'], null, '2026-12-06', () => NaN, null).id, 'a', 'a NaN rng is clamped');
}
eq(P.cleanSeen({ ids: ['a', 'a', 3, 'b'], cycles: -2 }), { ids: ['a', 'b'], cycles: 0 }, 'cleanSeen drops repeats, non-strings and a bad count');
eq(P.cleanSeen('junk'), { ids: [], cycles: 0 }, 'cleanSeen of junk is empty');
eq(P.cleanState({ date: '2026-12-06', id: 'm3' }), { date: '2026-12-06', id: 'm3' }, 'cleanState keeps a good state');
eq(P.cleanState({ date: 'today', id: 'm3' }), null, 'cleanState drops a bad date');
eq(P.restart({ ids: ['a', 'b'], cycles: 1 }), { ids: [], cycles: 2 }, 'restart empties the cycle and counts it');
eq(P.usedIn(['a', 'b', 'c'], { ids: ['b', 'z'] }), 1, 'usedIn counts only the pool’s ids');
eq(P.today(new Date(2026, 0, 5, 23, 59)), '2026-01-05', 'today() is the local date, zero-padded');

// ---- upcoming(): the calendar's plan ----------------------------------------------------
{
  const pool = MID.map(r => r.id);
  const craftOf = id => MID.find(r => r.id === id).craft;
  const dates = Array.from({ length: 23 }, (_, i) => day(i));
  const seen = { ids: pool.slice(0, 5), cycles: 2 };
  const seenCopy = JSON.stringify(seen);
  const plan = P.upcoming(pool, seen, dates, null, craftOf);
  eq(plan.length, 23, 'one plan entry per date');
  eq(plan.map(p => p.date), dates, 'in date order');
  ok(plan.every(p => !seen.ids.includes(p.id)), 'every planned id is unseen');
  eq(new Set(plan.map(p => p.id)).size, 23, 'and none twice');
  eq(JSON.stringify(seen), seenCopy, 'upcoming changes nothing it is given (the calendar stores nothing)');
  eq(plan.slice(0, 10).map(p => craftOf(p.id)), B.CRAFTS.map(c => c.key), 'interleaved by craft: one of each craft in turn');
  eq(P.upcoming(pool, seen, dates.slice(0, 3), null).map(p => p.id), pool.slice(5, 8), 'without groupOf, the pool order');
  // today's choice first
  const st = { date: day(0), id: 'm3' };
  const withToday = P.upcoming(pool, { ids: ['m3'], cycles: 0 }, dates, st, craftOf);
  eq([withToday[0].id, withToday[0].today], ['m3', true], 'today’s chosen sentence is the first date’s');
  ok(withToday.slice(1).every(p => p.id !== 'm3' && !p.today), 'and is not planned again');
  const notToday = P.upcoming(pool, { ids: ['m3'], cycles: 0 }, dates.slice(1), st, craftOf);
  ok(notToday.every(p => p.id !== 'm3' && !p.today), 'a plan starting tomorrow does not count today’s as a date');
  const outOfPool = P.upcoming(['a', 'b'], null, ['2026-12-07'], { date: '2026-12-07', id: 'm3' });
  eq(outOfPool.map(p => [p.id, p.today]), [['a', false]], 'today’s id outside the pool is not planned');
  // a small pool wraps into a new cycle, flagged, and does not repeat the last one at the seam
  const small = ['a', 'b', 'c'];
  const wrap = P.upcoming(small, { ids: ['a'] }, ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'].map((_, i) => day(i)), null);
  eq(wrap.map(p => p.id), ['b', 'c', 'a', 'b', 'c', 'a', 'b', 'c'], 'two unseen, then whole cycles of the pool');
  eq(wrap.map(p => p.restarted), [false, false, true, false, false, true, false, false], 'each new cycle is marked where it starts');
  const seam = P.upcoming(['a', 'b'], { ids: ['b'] }, [day(0), day(1), day(2)], null);
  eq(seam.map(p => p.id), ['a', 'b', 'a'], 'a new cycle never opens with the id planned last');
  for (const k of [1, 2, 3]) {
    const pl = P.upcoming(small, null, Array.from({ length: 3 * k }, (_, i) => day(i)), null);
    for (let c = 0; c < k; c++) eq(new Set(pl.slice(3 * c, 3 * c + 3).map(p => p.id)).size, 3, `cycle ${c + 1} of ${k}: no repeat inside it`);
  }
  eq(P.upcoming([], null, dates, null), [], 'an empty pool plans nothing');
  eq(P.upcoming(['a'], null, 'junk', null), [], 'dates that are not a list plan nothing');
  eq(P.upcoming(['a'], null, [day(0), day(1)], null).map(p => p.id), ['a', 'a'], 'a pool of one plans its only id');
  // the plan follows the same rule as forDate: a real cycle over the planned days never repeats either
  const fd = []; let s = seen, sta = null;
  for (let i = 0; i < 75; i++) { const r = P.forDate(pool, s, day(i), seeded(5 + i), sta); fd.push(r.id); s = r.seen; sta = r.state; }
  const pl75 = P.upcoming(pool, seen, Array.from({ length: 75 }, (_, i) => day(i)), null, craftOf).map(p => p.id);
  eq(new Set(pl75).size, 75, 'seventy-five planned days use all 75 unseen ids');
  eq([...new Set(pl75)].sort(), [...new Set(fd)].sort(), 'the same set of ids the real draw uses over those days, in another order');
}

// ---- schoolDates() ---------------------------------------------------------------------
eq(P.schoolDates('2026-12-04', '2026-12-09'), ['2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09'], 'Monday to Friday, both ends counted');
eq(P.schoolDates('2026-12-01', '2026-12-31').length, 23, 'December 2026 has 23 weekdays');
eq(P.schoolDates('2026-12-19', '2026-12-25', iso => iso !== '2026-12-24' && iso !== '2026-12-25'), ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'], 'a test of its own decides which days count, weekends included if it says so');
eq(P.schoolDates('2027-02-27', '2027-03-02'), ['2027-03-01', '2027-03-02'], 'across a month end, in UTC days with no clock read');
eq(P.schoolDates('2026-12-09', '2026-12-01'), [], 'an end before the start gives nothing');
eq(P.schoolDates('Dec 1', '2026-12-31'), [], 'a bad date gives nothing');

console.log(`\nms-pick: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
