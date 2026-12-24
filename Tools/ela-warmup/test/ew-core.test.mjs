// ew-core.test.mjs — the rules of 162 ELA Warm-up of the Day (WE12 part B) and 107's line, pure Node.
//
//   node Tools/ela-warmup/test/ew-core.test.mjs   (npm run test:ela-warmup-core)
//
// The four real banks and the real NoRepeat run in a vm over a fake store. Pins: the same date gives the same four
// (after a reload, after the four tools were used in between, with the clock moved back and forward); the next school
// day gives new ones; none comes back until its pool is used up, in every bank; a sentence a tool has seen is never
// drawn and a sentence drawn here is seen there; hidden ids and the teacher's own ids are never drawn and never lost;
// a failed write leaves what was stored as it was and the same four come back; the forecast is the draws run ahead;
// the weekend is skipped; 107's line is the 055 sentence and not its fix. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/grade-bands.js', '_shared/no-repeat.js', 'Tools/daily-editing-warmup-generator/deg-bank.js', 'Tools/mentor-sentence/ms-bank.js',
  'Tools/figurative-language-lab/fll-bank.js', 'Tools/context-clues-practice/cc-data.js', 'Tools/ela-warmup/ew-core.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const C = ctx.EwCore, NR = ctx.NoRepeat;
const banks = { deg: ctx.DegBank, ms: ctx.MsBank, fll: ctx.FllBank, ccp: ctx.CcData };
const ALL = C.items(banks);

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function makeStore(init = {}, opts = {}) {
  const data = {}; for (const k of Object.keys(init)) data[k] = JSON.stringify(init[k]);
  return {
    data, writes: [],
    get: k => { try { const v = JSON.parse(data[k]); return v == null ? null : v; } catch { return null; } },
    set(k, v) { if (opts.failAll || (opts.failKey && opts.failKey === k)) return false; data[k] = JSON.stringify(v); this.writes.push(k); return true; }
  };
}
const day = i => new Date(Date.UTC(2026, 11, 7 + i)).toISOString().slice(0, 10);   // 2026-12-07 is a Monday
const picksOf = r => KEYS.map(k => r.picks[k]);
const KEYS = C.KEYS;
const poolSize = (k, grade = '') => C.pool(ALL, k, grade, []).length;

eq(KEYS, ['deg', 'ms', 'fll', 'ccp'], 'four tools in a fixed order');
for (const k of KEYS) ok(ALL[k] && ALL[k].length > 50, `${k} loaded ${ALL[k] && ALL[k].length} items`);
eq([ALL.deg.length, ALL.ms.length, ALL.fll.length, ALL.ccp.length], [231, 100, 340, 60], 'the four banks are the ones shipped today');
ok(poolSize('deg') > 0 && poolSize('ms') > 0 && poolSize('fll') > 0 && poolSize('ccp') > 0, 'every bank has a Grades 6–8 pool');
for (const g of ['6', '7', '8', '9', '11', 'all']) for (const k of KEYS) ok(poolSize(k, g) > 0, `${k} has items for grade '${g}'`);

// ---- the same day, the same four
{
  const store = makeStore();
  const a = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  ok(a.saved && a.drawn, 'the first visit draws and saves');
  eq(Object.keys(a.picks), KEYS, 'one pick per tool');
  eq(Object.keys(store.data).sort(), ['ccp_seen_v1', 'deg_seen_v1', 'ewd_day_v1', 'fll_seen_v1', 'ms_seen_v1'], 'it writes the day and the four seen records, nothing else');
  eq(store.writes[0], 'ewd_day_v1', 'the day record is written first');
  for (const k of KEYS) eq(store.get(C.SPECS[k].seenKey).ids, [a.picks[k]], `${k}: the pick is in its tool's seen record`);
  const before = JSON.stringify(store.data);
  const b = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  eq(picksOf(b), picksOf(a), 'a reload gives the same four');
  ok(!b.drawn && JSON.stringify(store.data) === before, 'and writes nothing');
  // the four tools used in between: each marks more sentences seen (even other ones) and the pool shrinks
  const rules = { deg: NR.bind('deg'), ms: NR.bind('ms'), fll: NR.bind('deg'), ccp: NR.bind('deg') };
  for (const k of KEYS) {
    let s = store.get(C.SPECS[k].seenKey);
    for (const it of ALL[k].slice(0, 15)) s = rules[k].mark(s, it.id);
    store.set(C.SPECS[k].seenKey, s);
  }
  const c = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  eq(picksOf(c), picksOf(a), 'after the four tools were used in between, the same four');
  // the tool's own record loses today's id (a cycle restart in the tool): still the same
  store.set('deg_seen_v1', { ids: [], cycles: 3 });
  eq(picksOf(C.resolve({ items: ALL, store, date: day(0), grade: '' })), picksOf(a), 'even when a tool started its cycle over');
  // next school day: new ones, none equal to yesterday's
  const d = C.resolve({ items: ALL, store, date: day(1), grade: '' });
  ok(KEYS.every(k => d.picks[k] !== a.picks[k]), 'the next school day gives four new sentences');
  // clock moved back: the earlier day's four come back (they are kept 14 days), then forward again
  eq(picksOf(C.resolve({ items: ALL, store, date: day(0), grade: '' })), picksOf(a), 'with the clock moved back, that day’s four again');
  eq(picksOf(C.resolve({ items: ALL, store, date: day(1), grade: '' })), picksOf(d), 'and forward again, the same as before');
}

// ---- none comes back until its pool is used up, in every bank and a few grades
for (const grade of ['', '7', '11']) {
  const store = makeStore();
  const sizes = Object.fromEntries(KEYS.map(k => [k, poolSize(k, grade)]));
  const maxDays = Math.max(...Object.values(sizes)) * 2 + 3;
  const log = Object.fromEntries(KEYS.map(k => [k, []]));
  for (let i = 0; i < maxDays; i++) {
    const date = new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);
    const r = C.resolve({ items: ALL, store, date, grade });
    for (const k of KEYS) log[k].push(r.picks[k]);
  }
  for (const k of KEYS) {
    const n = sizes[k], seq = log[k];
    eq(new Set(seq.slice(0, n)).size, n, `grade '${grade}', ${k}: the first ${n} days are all different (the whole pool)`);
    if (seq.length > n) ok(seq[n] !== seq[n - 1], `grade '${grade}', ${k}: the new cycle does not open with the sentence shown last`);
    const second = seq.slice(n, 2 * n);
    if (second.length === n) eq(new Set(second).size, n, `grade '${grade}', ${k}: the second cycle also has no repeat`);
    ok(seq.every(id => C.pool(ALL, k, grade, []).includes(id)), `grade '${grade}', ${k}: every pick is in the grade's pool`);
  }
}

// ---- seen elsewhere is not drawn; drawn here is seen there; hidden and own ids are left alone
{
  const hide = {}, seen = {};
  for (const k of KEYS) {
    hide[C.SPECS[k].hiddenKey] = ALL[k].slice(0, 20).map(it => it.id);
    seen[C.SPECS[k].seenKey] = { ids: ALL[k].slice(20, 50).map(it => it.id).concat(['mOWN123']), cycles: 2 };
  }
  const store = makeStore({ ...hide, ...seen });
  const forbid = Object.fromEntries(KEYS.map(k => [k, new Set([...ALL[k].slice(0, 50).map(it => it.id)])]));
  const poolOf = k => new Set(C.pool(ALL, k, '', ALL[k].slice(0, 20).map(it => it.id)));
  const got = Object.fromEntries(KEYS.map(k => [k, []]));
  for (let i = 0; i < 25; i++) {
    const r = C.resolve({ items: ALL, store, date: new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10), grade: '' });
    for (const k of KEYS) got[k].push(r.picks[k]);
  }
  for (const k of KEYS) {
    const small = poolSize(k) - 30 < 25;
    if (!small) ok(got[k].every(id => !forbid[k].has(id)), `${k}: nothing hidden or already seen in the tool was drawn`);
    ok(got[k].every(id => poolOf(k).has(id)), `${k}: nothing hidden was drawn`);
    ok(store.get(C.SPECS[k].seenKey).ids.includes('mOWN123'), `${k}: the teacher's own id stays in the seen record`);
    ok(store.get(C.SPECS[k].seenKey).ids.includes(got[k][got[k].length - 1]), `${k}: a sentence drawn here is seen in the tool`);
  }
  eq(store.get('deg_hidden_v1').length, 20, 'the hidden list is only read');
}

// ---- a grade change redraws only what it must, and the shape of each seen record is the tool's own
{
  const store = makeStore();
  const a = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  const g8 = C.resolve({ items: ALL, store, date: day(0), grade: '11' });
  ok(KEYS.every(k => ALL[k].find(it => it.id === g8.picks[k]).grade === 11), 'grades 11–12: every pick is a band-11 row');
  const back = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  ok(back.saved, 'and back again is a normal draw');
  ok(a.picks.deg, 'the first draw happened');
  const ms = store.get('ms_seen_v1');
  eq(Object.keys(ms).sort(), ['cycles', 'ids'], 'ms_seen_v1 keeps 132’s shape: ids and cycles only');
  const deg = store.get('deg_seen_v1');
  ok(Array.isArray(deg.ids) && typeof deg.cycles === 'number', 'deg_seen_v1 keeps 055’s shape');
}

// ---- a write that fails changes nothing stored, says so, and the same four come back
for (const fail of [{ failAll: true }, { failKey: 'ewd_day_v1' }, { failKey: 'ms_seen_v1' }]) {
  const init = { deg_seen_v1: { ids: ['b1'], cycles: 1 }, ms_seen_v1: { ids: ['m3'], cycles: 0 } };
  const store = makeStore(init, fail);
  const before = JSON.stringify(store.data);
  const a = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  ok(a.saved === false, `${JSON.stringify(fail)}: says the save failed`);
  if (fail.failAll || fail.failKey === 'ewd_day_v1') eq(JSON.stringify(store.data), before, `${JSON.stringify(fail)}: nothing stored was touched`);
  const b = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  if (fail.failAll || fail.failKey === 'ewd_day_v1') eq(picksOf(b), picksOf(a), `${JSON.stringify(fail)}: a reload draws the same four`);
  eq(Object.keys(a.picks), KEYS, `${JSON.stringify(fail)}: still shows four`);
}
{ // storage that cannot even be read
  const store = { get: () => null, set: () => false };
  const a = C.resolve({ items: ALL, store, date: day(0), grade: '' }), b = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  eq([a.saved, picksOf(a).every(Boolean)], [false, true], 'blocked storage: four shown, save reported failed');
  eq(picksOf(a), picksOf(b), 'blocked storage: the same four again (the draw is seeded by the date)');
}

// ---- a damaged stored value never throws
for (const bad of ['junk', 7, [], { days: 'x' }, { days: { '2026-12-07': 'x', 'not a date': { deg: 'b1' } } }, null]) {
  const store = makeStore({ ewd_day_v1: bad, deg_seen_v1: bad, ms_seen_v1: bad, fll_hidden_v1: bad });
  let r = null; try { r = C.resolve({ items: ALL, store, date: day(0), grade: '' }); } catch (e) { r = e; }
  ok(r && r.picks && Object.keys(r.picks).length === 4, `damaged value ${JSON.stringify(bad)}: still four`);
}

// ---- school days, the board's day and the forecast
eq(C.boardDate(day(0)), day(0), 'a Monday is its own board day');
eq(C.boardDate(day(5)), day(7), 'a Saturday shows the Monday');
eq(C.boardDate(day(6)), day(7), 'a Sunday shows the Monday');
eq(C.boardDate(day(4), iso => iso !== day(4) && C.isWeekday(iso)), day(7), 'a day off on the calendar goes to the next school day');
eq(C.boardDate('2026-07-01', () => false), '2026-07-01', 'a summer with no school day ahead keeps the date');
eq(C.schoolDays(day(4), 5), [day(4), day(7), day(8), day(9), day(10)], 'five school days skip the weekend');
{
  const store = makeStore();
  const dates = C.schoolDays(day(0), 5);
  const first = C.resolve({ items: ALL, store, date: dates[0], grade: '' });
  const snapshot = JSON.stringify(store.data);
  const fc = C.forecast({ items: ALL, store, grade: '' }, dates);
  eq(JSON.stringify(store.data), snapshot, 'the forecast stores nothing');
  eq(KEYS.map(k => fc[0].picks[k]), picksOf(first), 'the forecast’s first day is today’s stored four');
  const real = [picksOf(first)];
  for (let i = 1; i < 5; i++) real.push(picksOf(C.resolve({ items: ALL, store, date: dates[i], grade: '' })));
  eq(fc.map(d => KEYS.map(k => d.picks[k])), real, 'the forecast is exactly the four that the next four days then drew');
  ok(KEYS.every(k => new Set(fc.map(d => d.picks[k])).size === 5), 'five days, five different sentences in each tool');
  // used in between: today does not change, a later day may
  const store2 = makeStore();
  const f0 = C.resolve({ items: ALL, store: store2, date: dates[0], grade: '' });
  const fcBefore = C.forecast({ items: ALL, store: store2, grade: '' }, dates);
  let s = store2.get('deg_seen_v1'); for (const id of fcBefore[3].picks.deg ? [fcBefore[3].picks.deg] : []) s = NR.mark(s, id);
  store2.set('deg_seen_v1', s);
  const fcAfter = C.forecast({ items: ALL, store: store2, grade: '' }, dates);
  eq(KEYS.map(k => fcAfter[0].picks[k]), picksOf(f0), 'a tool used in between: today is the same');
  ok(fcAfter[3].picks.deg !== fcBefore[3].picks.deg, 'and a sentence seen in 055 moves out of the later day it was forecast for');
}

// ---- 107's line
{
  const store = makeStore();
  const r0 = C.lineFor({ banks: { deg: ctx.DegBank }, store }, day(0), day(0));
  ok(r0.ok && r0.text.startsWith('Edit: '), 'the line starts "Edit: "');
  const it = ALL.deg.find(x => x.id === r0.id);
  eq(r0.text, 'Edit: ' + it.sentence, 'and carries the broken sentence');
  ok(!r0.text.includes(it.fixed) && !r0.text.includes(it.why), 'never its fix or its rule');
  eq(JSON.stringify(store.data), '{}', 'nothing is stored by asking');
  // the same sentence the board then shows
  const board = C.resolve({ items: ALL, store, date: day(0), grade: '' });
  eq(board.picks.deg, r0.id, '107 forecast the sentence the board then drew');
  eq(C.lineFor({ banks: { deg: ctx.DegBank }, store }, day(0), day(0)).id, board.picks.deg, 'and once drawn, the stored one');
  // a later day: the forecast, equal to what the board draws that day
  const r3 = C.lineFor({ banks: { deg: ctx.DegBank }, store }, day(3), day(0));
  const fc = C.forecast({ items: ALL, store, grade: '' }, C.schoolDays(day(0), 4));
  eq(r3.id, fc[3].picks.deg, 'a later day takes the forecast for that day');
  // a weekend date takes the Monday
  const rs = C.lineFor({ banks: { deg: ctx.DegBank }, store }, day(5), day(0));
  eq([rs.ok, rs.date], [true, day(7)], 'a Saturday takes the next school day');
  ok(/not a school day/.test(rs.note), 'and says so');
  const past = C.lineFor({ banks: { deg: ctx.DegBank }, store }, day(-3), day(0));
  ok(!past.ok && /passed/.test(past.note), 'a day that has passed with nothing drawn has no line');
  ok(!C.lineFor({ banks: {}, store }, day(0), day(0)).ok, 'without the bank there is no line');
  ok(!C.lineFor({ banks: { deg: ctx.DegBank }, store }, 'x', day(0)).ok, 'a bad date has no line');
  // the grade the warm-up page is set to is the pool
  const s2 = makeStore({ ewd_settings_v1: { grade: '11', layout: 'four' } });
  const r11 = C.lineFor({ banks: { deg: ctx.DegBank }, store: s2 }, day(0), day(0));
  eq(ALL.deg.find(x => x.id === r11.id).grade, 11, 'the grade set on 162 decides the pool');
}

// ---- nothing in the day record or the settings holds a sentence or an answer
{
  const store = makeStore();
  C.resolve({ items: ALL, store, date: day(0), grade: '' });
  const blob = store.data.ewd_day_v1;
  ok(/^\{"days":\{"2026-12-07\|":\{"deg":"b\d+","ms":"m\d+","fll":"b\d+","ccp":"k\d+"\}\}\}$/.test(blob), 'ewd_day_v1 holds ids only, one record per date and grade: ' + blob);
  // a record made before the grade was in the key is read as the grade it says
  const old = makeStore({ ewd_day_v1: { days: { '2026-12-07': { deg: 'b1', ms: 'm3', fll: 'b2', ccp: 'k1', grade: '' }, '2026-12-08': { deg: 'b176', ms: 'm93', fll: 'b188', ccp: 'k9', grade: 'all' } } } });
  const cd = C.cleanDays(old.get('ewd_day_v1')).days;
  eq(Object.keys(cd).sort(), ['2026-12-07|', '2026-12-08|all'], 'old records (one per date) are read as the grade they were made for');
  eq(C.resolve({ items: ALL, store: old, date: day(0), grade: '' }).picks.deg, 'b1', 'and an old record still gives that day its four');
}

// ---- THE PRINTED WEEK IS WHAT THE BOARD SHOWS, whichever days are opened (fix pass 1, item 1)
{
  let bad = 0, runs = 0, bad107 = 0;
  let seedState = 1; const rnd = () => { seedState = (seedState * 1664525 + 1013904223) >>> 0; return seedState / 4294967296; };
  for (let t = 0; t < 200; t++) {
    const store = makeStore();
    const mon = day(0);
    const week = C.schoolDays(mon, 5);
    C.resolve({ items: ALL, store, date: mon, grade: '' });
    const fc = C.forecast({ items: ALL, store, grade: '' }, week);
    for (let i = 1; i < 5; i++) {
      if (rnd() < 0.55) continue;                     // this day is not opened
      const l = C.lineFor({ banks: { deg: ctx.DegBank }, store }, week[i], mon);
      const r = C.resolve({ items: ALL, store, date: week[i], grade: '' });
      runs++;
      if (KEYS.some(k => r.picks[k] !== fc[i].picks[k])) bad++;
      if (l.id !== r.picks.deg) bad107++;
    }
  }
  eq([runs > 300, bad, bad107], [true, 0, 0], `200 weeks with random days not opened: the board equals Monday's print and 107's line on every opened day (${runs} days)`);
  // more than 10 school days away: start afresh from that day, still a valid four
  const far = makeStore();
  C.resolve({ items: ALL, store: far, date: day(0), grade: '' });
  const later = C.schoolDays(day(0), 40)[30];
  const rf = C.resolve({ items: ALL, store: far, date: later, grade: '' });
  eq(Object.keys(rf.picks), KEYS, 'after a long break the board starts afresh and shows four');
  eq(Object.keys(JSON.parse(far.data.ewd_day_v1).days).filter(k => k.startsWith('2026-12-')).length <= 2, true, 'and deals none of the days in the gap');
  // a tool used in between is the one thing that changes a later day
  const st = makeStore(); const w = C.schoolDays(day(0), 5);
  C.resolve({ items: ALL, store: st, date: w[0], grade: '' });
  const f1 = C.forecast({ items: ALL, store: st, grade: '' }, w);
  st.set('ms_seen_v1', { ids: [f1[3].picks.ms], cycles: 0 });
  const f2 = C.forecast({ items: ALL, store: st, grade: '' }, w);
  ok(f2[3].picks.ms !== f1[3].picks.ms, 'a sentence used in the tool leaves the later day it was forecast for');
  // a sentence hidden after the draw: 107 and the board agree
  const hs = makeStore();
  const r0 = C.resolve({ items: ALL, store: hs, date: day(0), grade: '' });
  hs.set('deg_hidden_v1', [r0.picks.deg]);
  const l0 = C.lineFor({ banks: { deg: ctx.DegBank }, store: hs }, day(0), day(0));
  const r1 = C.resolve({ items: ALL, store: hs, date: day(0), grade: '' });
  eq([l0.id === r1.picks.deg, r1.picks.deg !== r0.picks.deg], [true, true], 'a sentence hidden after the draw: 107 says what the board then shows, and it is another one');
}

// ---- one record per date AND grade (item 2)
{
  const store = makeStore();
  const a = picksOf(C.resolve({ items: ALL, store, date: day(0), grade: '6' }));
  const b = picksOf(C.resolve({ items: ALL, store, date: day(0), grade: '8' }));
  const seenAfter = JSON.stringify(KEYS.map(k => store.get(C.SPECS[k].seenKey)));
  const a2 = picksOf(C.resolve({ items: ALL, store, date: day(0), grade: '6' }));
  const b2 = picksOf(C.resolve({ items: ALL, store, date: day(0), grade: '8' }));
  const a3 = picksOf(C.resolve({ items: ALL, store, date: day(0), grade: '6' }));
  eq([a2, b2, a3], [a, b, a], 'grade 6, 8, 6, 8 on one day shows the same two boards');
  eq(JSON.stringify(KEYS.map(k => store.get(C.SPECS[k].seenKey))), seenAfter, 'and uses up nothing more');
}

// ---- the date being written is never dropped (item 3)
{
  const store = makeStore();
  C.schoolDays('2026-10-01', 45).forEach(d => C.resolve({ items: ALL, store, date: d, grade: '' }));
  const back = '2026-08-03';
  const a = picksOf(C.resolve({ items: ALL, store, date: back, grade: '' }));
  const b = picksOf(C.resolve({ items: ALL, store, date: back, grade: '' }));
  const c = picksOf(C.resolve({ items: ALL, store, date: back, grade: '' }));
  eq([b, c], [a, a], 'the clock moved back behind 40 stored days: the same four at every reload');
  ok(Object.keys(JSON.parse(store.data.ewd_day_v1).days).length <= C.KEEP_DAYS + 1, 'and the record stays bounded');
}

// ---- a refused seen write is tried again at the next visit (also item)
{
  let failing = true;
  const store = { ...makeStore(), };
  const real = makeStore();
  const wrapped = { get: k => real.get(k), set: (k, v) => (failing && k === 'ms_seen_v1') ? false : real.set(k, v) };
  const r = C.resolve({ items: ALL, store: wrapped, date: day(0), grade: '' });
  eq(r.saved, false, 'a refused seen write says so');
  const r2 = C.resolve({ items: ALL, store: wrapped, date: day(0), grade: '' });
  eq(r2.saved, false, 'and says so again at the next visit while it is still refused');
  failing = false;
  const r3 = C.resolve({ items: ALL, store: wrapped, date: day(0), grade: '' });
  eq([r3.saved, real.get('ms_seen_v1').ids.includes(r.picks.ms)], [true, true], 'and marks it once writing works');
  void store;
}

console.log(`\new-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
