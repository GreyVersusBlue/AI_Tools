// today-plan.test.mjs — _shared/today-plan.js (TodayPlan), the shared "what is the plan for this day?" reader
// (WG02; WG03 reuses it). Pure Node: the module and 119's lpw-core.js are loaded into a vm context.
//
//   node Tools/attendance-lunch-count/test/today-plan.test.mjs   (npm run test:today-plan)
//
// Pins: a 107 day (every field, the agenda with minutes, the class name, ticks never returned, the caps);
// the 119 fallback (activities split into agenda items, the class picked by name, the only row taken
// when there is one); 107 wins when both have the day; a weekend gives null; a junk key, a missing
// reader, an empty day, a bad date, a reader that throws, all give null; nothing is written.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const load = rel => fs.readFileSync(path.join(HERE, rel), 'utf8');
const vmc = {}; vmc.globalThis = vmc; vm.createContext(vmc);
vm.runInContext(load('../../../_shared/today-plan.js'), vmc);
vm.runInContext(load('../../lesson-plan-week-grid/lpw-core.js'), vmc);
const TP = vmc.TodayPlan, LW = vmc.LessonWeek;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const TUE = '2026-12-15', SAT = '2026-12-19';
const agendaDoc = { current: TUE, defaults: { className: 'Period 3' }, days: { [TUE]: {
  doNow: 'Solve two warm-up problems.', objective: 'I can add fractions.', standard: '5.NF.1',
  materials: 'Whiteboards', homework: 'Page 12',
  agenda: [{ t: 'Warm-up', min: 5, done: true }, { t: 'Mini lesson' }, { t: '', min: 3 }, 'Exit ticket'] } } };
const weekDoc = { rows: [{ id: 'r1', name: 'Period 1', course: '' }, { id: 'r2', name: 'Period 3', course: '' }], weeks: { '2026-12-14': { cells: {
  r1: { 2: { topic: 'Ratios', objective: 'I can write a ratio.', doNow: 'Ratio warm-up', activities: '- Notes (10 min)\n2. Practice', homework: 'WS 4', materials: 'Ruler', standard: '6.RP.1' } },
  r2: { 2: { topic: 'Fractions', objective: 'I can compare fractions.', doNow: 'Compare 1/2 and 1/3', activities: 'Game\nExit ticket', homework: '', materials: '', standard: '' } } } } } };
const mk = (store, withLW = true) => ({ read: k => (k in store ? store[k] : null), ...(withLW ? { LessonWeek: LW } : {}) });
const plain = x => JSON.parse(JSON.stringify(x));

/* 107 */
{
  const p = TP.read(mk({ 'daily-agenda': { v: 1, data: agendaDoc } }), TUE, {});
  eq(plain(p), { source: 'agenda', date: TUE, className: 'Period 3', doNow: 'Solve two warm-up problems.', objective: 'I can add fractions.', standard: '5.NF.1',
    materials: 'Whiteboards', homework: 'Page 12', agenda: [{ t: 'Warm-up', min: 5 }, { t: 'Mini lesson' }, { t: 'Exit ticket' }] },
    '107 day: every field, blank agenda lines dropped, the tick never returned');
  ok(!JSON.stringify(p).includes('done'), '107 day: no tick anywhere in the result');
  eq(TP.read(mk({ 'daily-agenda': agendaDoc }), TUE, {}).source, 'agenda', '107 day: the bare document (no envelope) reads too');
  eq(TP.read(mk({ 'daily-agenda': { v: 1, data: agendaDoc } }), '2026-12-16', {}), null, '107: a day with no entry gives null');
  const long = { days: { [TUE]: { doNow: 'x'.repeat(500), objective: 'o'.repeat(400), agenda: Array.from({ length: 12 }, (_, i) => ({ t: 'item ' + i, min: 999 })) } } };
  const q = TP.read(mk({ 'daily-agenda': long }), TUE, {});
  eq([q.doNow.length, q.objective.length, q.agenda.length, q.agenda[0].min], [300, 200, 8, 240], '107: the same caps as the Packet Builder');
  eq(TP.read(mk({ 'daily-agenda': { days: { [TUE]: { doNow: '   ', agenda: [] } } } }), TUE, {}), null, '107: an empty day gives null');
}

/* 119 */
{
  const store = { 'lesson-week-grid': { v: 1, data: weekDoc } };
  const p3 = TP.read(mk(store), TUE, { className: 'Period 3' });
  eq(plain(p3), { source: 'week', date: TUE, className: 'Period 3', doNow: 'Compare 1/2 and 1/3', objective: 'I can compare fractions.', standard: '', materials: '', homework: '', agenda: [{ t: 'Game' }, { t: 'Exit ticket' }] },
    '119 fallback: the class picked by name');
  const p1 = TP.read(mk(store), TUE, { className: 'period 1' });
  eq(plain(p1.agenda), [{ t: 'Notes', min: 10 }, { t: 'Practice' }], '119 fallback: bullets and numbers stripped, minutes read');
  eq([p1.className, p1.homework, p1.materials, p1.standard], ['Period 1', 'WS 4', 'Ruler', '6.RP.1'], '119 fallback: a class matched without regard to case');
  eq(TP.read(mk(store), TUE, {}).className, 'Period 1', '119 fallback: no class name takes the first row');
  eq(TP.read(mk(store), TUE, { className: 'Band' }), null, '119 fallback: two rows and no name that matches gives null');
  const one = { rows: [weekDoc.rows[0]], weeks: weekDoc.weeks };
  eq(TP.read(mk({ 'lesson-week-grid': one }), TUE, { className: 'Band' }).className, 'Period 1', '119 fallback: a lone row is taken whatever the name');
  vmc.LessonWeek = undefined;
  eq(TP.read({ read: mk(store).read }, TUE, { className: 'Period 3' }), null, '119 fallback: no reader anywhere gives null');
  vmc.LessonWeek = LW;
  eq(TP.read(mk(store), TUE, { className: 'Period 3' }).source, 'week', '119 fallback: the global reader is used when ctx has none');
  eq(TP.read({ read: mk(store).read }, TUE, { className: 'Period 3' }).source, 'week', '119 fallback: the page-global LessonWeek stands in');
  const both = { ...store, 'daily-agenda': { v: 1, data: agendaDoc } };
  eq(TP.read(mk(both), TUE, { className: 'Period 1' }).source, 'agenda', '107 wins when both have the day');
}

/* WG03: the opt-in ticks option */
{
  const s107 = mk({ 'daily-agenda': { v: 1, data: agendaDoc } });
  eq(plain(TP.read(s107, TUE, { ticks: true }).agenda), [{ t: 'Warm-up', min: 5, done: true }, { t: 'Mini lesson' }, { t: 'Exit ticket' }], 'ticks:true returns done:true on a ticked item only');
  eq(plain(TP.read(s107, TUE, { ticks: false })), plain(TP.read(s107, TUE, {})), 'ticks:false is the default call');
  eq(plain(TP.read(s107, TUE, { ticks: 'yes' })), plain(TP.read(s107, TUE, {})), 'only ticks:true opts in');
  const weekOnly = mk({ 'lesson-week-grid': { v: 1, data: weekDoc } });
  ok(!JSON.stringify(TP.read(weekOnly, TUE, { className: 'Period 3', ticks: true })).includes('done'), 'a week-plan item never carries a tick');
  const odd = { days: { [TUE]: { doNow: 'x', agenda: [{ t: 'a', done: 'true' }, { t: 'b', done: 1 }, { t: 'c', done: false }] } } };
  ok(!JSON.stringify(TP.read(mk({ 'daily-agenda': odd }), TUE, { ticks: true })).includes('done'), 'only a real true counts as a tick');
}

/* nothing, junk, weekend */
{
  const store = { 'daily-agenda': { v: 1, data: agendaDoc }, 'lesson-week-grid': { v: 1, data: weekDoc } };
  eq(TP.read(mk(store), SAT, {}), null, 'a weekend gives null');
  eq(TP.read(mk(store), '2026-12-20', {}), null, 'a Sunday gives null');
  eq(TP.read(mk({}), TUE, {}), null, 'no keys gives null');
  eq(TP.read(mk({ 'daily-agenda': 'junk', 'lesson-week-grid': 42 }), TUE, {}), null, 'junk keys give null');
  eq(TP.read(mk({ 'daily-agenda': { days: 'x' }, 'lesson-week-grid': { rows: 'x', weeks: [] } }), TUE, {}), null, 'junk inside the documents gives null');
  eq(TP.read(mk(store), 'nope', {}), null, 'a bad date gives null');
  eq(TP.read(mk(store), '2026-02-30', {}), null, 'an impossible date gives null');
  eq(TP.read(mk(store), null, {}), null, 'no date gives null');
  eq(TP.read(null, TUE, {}), null, 'no ctx gives null');
  eq(TP.read({}, TUE, {}), null, 'a ctx with no reader gives null');
  eq(TP.read({ read() { throw new Error('boom'); } }, TUE, {}), null, 'a reader that throws gives null');
  eq(TP.read(mk(store), TUE), TP.read(mk(store), TUE, {}), 'the options are optional');
  const before = JSON.stringify(store);
  TP.read(mk(store), TUE, { className: 'Period 3' });
  eq(JSON.stringify(store), before, 'reading never changes the documents');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
