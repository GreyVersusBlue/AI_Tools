// core.test.mjs — 119 Lesson Plan Week Grid's pure model (Tools/lesson-plan-week-grid/lpw-core.js, G30).
//
//   node Tools/lesson-plan-week-grid/test/core.test.mjs   (npm run test:week-grid-core)
//
// The caps, the cleaning of anything that comes from storage, the Monday arithmetic, a cell
// set and taken out, Copy last week (Monday's cells go to the new Monday; the source is
// unchanged), Fill topics from 032's plan read through the real _shared/school-day.js (titles
// come in, a typed topic is never replaced, a row finds its course by its pick or its name),
// dayCells() for readers, the CSV table and the 40-week prune. Then deliberate breaks of
// lpw-core.js (MUTANTS): each must turn a check red.
// Pure: both files run in a vm context; nothing reads storage or the clock.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, '..', 'lpw-core.js'), 'utf8');
const SD_SRC = fs.readFileSync(path.join(here, '..', '..', '..', '_shared', 'school-day.js'), 'utf8');

function load(src) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(SD_SRC, ctx);
  vm.runInContext(src, ctx);
  return { L: ctx.window.LessonWeek, SD: ctx.window.SchoolDay };
}
const plain = (v) => JSON.parse(JSON.stringify(v));

/* A made-up calendar: the week of Monday 2026-12-07, Wednesday a no-school day. Civics has
   lessons stamped Monday, Tuesday and Thursday; Science has a typed unit and no lessons. */
const CAL = {
  __v: 2,
  meta: { start: '2026-08-17', end: '2027-06-04', yearLabel: '2026-27' },
  dayTypes: [{ id: 'closed', label: 'No school', noSchool: true }],
  days: { '2026-12-09': { types: ['closed'], label: 'Teacher work day' } },
  plan: { v: 1, courses: [
    { id: 'c_civ', name: 'Civics', lessons: [
      { id: 'l1', unit: 3, num: '06', letter: 'A', title: 'The three branches', on: '2026-12-07' },
      { id: 'l2', unit: 3, num: '07', letter: 'A', title: 'Checks and balances', on: '2026-12-08' },
      { id: 'l3', unit: 3, num: '08', letter: 'A', title: 'How a bill becomes a law', on: '2026-12-10' }
    ], adjustments: [], lost: [{ date: '2026-12-11', reason: 'Assembly' }] },
    { id: 'c_sci', name: 'Science 7', lessons: [], units: [{ name: 'Cells', start: '2026-12-07', end: '2026-12-18', days: 9 }] }
  ] }
};
const MON = '2026-12-07', PREV = '2026-11-30';

function checks({ L, SD }) {
  const out = [];
  const t = (name, fn) => { let ok = false, msg = ''; try { ok = fn() === true; } catch (e) { msg = e.message; } out.push({ name, ok, msg }); };
  const same = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(b);
  const ROWS = [{ id: 'r1', name: 'Period 1 Civics', course: 'c_civ' }, { id: 'r2', name: 'science 7', course: '' }, { id: 'r3', name: 'Advisory', course: '' }];
  const base = () => L.clean({ rows: ROWS, weeks: {} });

  /* dates */
  t('mondayOf: a weekday, a Sunday and a Saturday go to their Monday', () => L.mondayOf('2026-12-10') === MON && L.mondayOf(MON) === MON && L.mondayOf('2026-12-13') === MON && L.mondayOf('2026-12-12') === MON && L.mondayOf('2026-12-06') === PREV);
  t('mondayOf of a bad date is empty', () => L.mondayOf('2026-02-30') === '' && L.mondayOf(null) === '');
  t('weekDates is Monday to Friday', () => same(L.weekDates(MON), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']));
  t('a week runs across a month and a year end', () => same(L.weekDates('2026-12-28'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']));

  /* cleaning */
  t('a cell is capped field by field', () => {
    const c = L.cleanCell({ topic: 'x'.repeat(500), objective: 'o'.repeat(500), doNow: 'd'.repeat(500), activities: 'a'.repeat(900), homework: 'h'.repeat(500), materials: 'm'.repeat(500), standard: 's'.repeat(500) });
    return c.topic.length === 200 && c.objective.length === 200 && c.doNow.length === 300 && c.activities.length === 600 && c.homework.length === 300 && c.materials.length === 300 && c.standard.length === 80;
  });
  t('one-line fields lose their line breaks; activities keep theirs', () => {
    const c = L.cleanCell({ topic: ' a\n b ', activities: 'Notes\r\nPartner talk\n' });
    return c.topic === 'a b' && c.activities === 'Notes\nPartner talk';
  });
  t('a value that is not a string is empty', () => same(L.cleanCell({ topic: 5, doNow: {} }), L.blankCell()));
  t('rows: at most 8, ids unique and plain, a course id kept', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: 'r' + i, name: 'P' + i }));
    const r = L.cleanRows(many.concat([{ id: 'r1', name: 'dup' }]));
    const bad = L.cleanRows([{ id: '<b>', name: 'x' }, { id: 'ok', name: ' a  b ', course: 'c_1' }, { id: 'ok2', course: 'no spaces allowed' }]);
    return r.length === 8 && same(bad, [{ id: 'ok', name: 'a b', course: 'c_1' }, { id: 'ok2', name: '', course: '' }]);
  });
  t('clean drops a week not keyed by a Monday, an empty week, a day outside 1-5 and a gone row', () => {
    const d = L.clean({ rows: ROWS, weeks: {
      '2026-12-08': { cells: { r1: { 1: { topic: 'Tuesday key' } } } },
      [PREV]: { cells: { r1: { 1: { topic: '' } } } },
      [MON]: { cells: { r1: { 0: { topic: 'Sunday' }, 6: { topic: 'Sat' }, 2: { topic: 'kept' } }, gone: { 1: { topic: 'no row' } } } }
    } });
    return same(Object.keys(d.weeks), [MON]) && same(Object.keys(d.weeks[MON].cells), ['r1']) && same(Object.keys(d.weeks[MON].cells.r1), ['2']);
  });
  t('clean of nothing is an empty document', () => same(L.clean(null), { rows: [], weeks: {} }) && same(L.clean('x'), { rows: [], weeks: {} }));
  t('newRowId takes the first free r<n>', () => L.newRowId([{ id: 'r1' }, { id: 'r3' }]) === 'r2' && L.newRowId([]) === 'r1');

  /* set and read */
  t('setCell saves a cell and cellAt reads it back', () => {
    const d = L.setCell(base(), MON, 'r1', 3, { topic: 'Bills', objective: 'I can trace a bill.' });
    return L.cellAt(d, MON, 'r1', 3).objective === 'I can trace a bill.' && L.cellAt(d, MON, 'r1', 2).topic === '';
  });
  t('setCell of an empty cell takes it out, and its week with it', () => {
    let d = L.setCell(base(), MON, 'r1', 3, { topic: 'Bills' });
    d = L.setCell(d, MON, 'r1', 3, { topic: '  ' });
    return same(d.weeks, {});
  });
  t('setCell does nothing for a non-Monday, a weekend day or a missing row', () => {
    const b = base();
    return same(L.setCell(b, '2026-12-08', 'r1', 1, { topic: 'x' }).weeks, {}) && same(L.setCell(b, MON, 'r1', 6, { topic: 'x' }).weeks, {}) && same(L.setCell(b, MON, 'nope', 1, { topic: 'x' }).weeks, {});
  });
  t('setCell does not change the document it is given', () => { const b = base(); L.setCell(b, MON, 'r1', 1, { topic: 'x' }); return same(b.weeks, {}); });

  /* Copy last week */
  t('copyWeek puts Monday on the new Monday and Friday on the new Friday', () => {
    let d = L.setCell(base(), PREV, 'r1', 1, { topic: 'Mon topic', homework: 'Read 1' });
    d = L.setCell(d, PREV, 'r2', 5, { topic: 'Fri topic' });
    const w = L.copyWeek(d.weeks, PREV, MON);
    return w[MON].cells.r1[1].topic === 'Mon topic' && w[MON].cells.r1[1].homework === 'Read 1' && w[MON].cells.r2[5].topic === 'Fri topic' && !w[MON].cells.r2[1];
  });
  t('copyWeek replaces the target week and leaves the source as it was', () => {
    let d = L.setCell(base(), PREV, 'r1', 1, { topic: 'old' });
    d = L.setCell(d, MON, 'r1', 2, { topic: 'will go' });
    const w = L.copyWeek(d.weeks, PREV, MON);
    w[MON].cells.r1[1].topic = 'changed';
    return !w[MON].cells.r1[2] && d.weeks[PREV].cells.r1[1].topic === 'old' && w[PREV].cells.r1[1].topic === 'old';
  });
  t('copyWeek from an empty week changes nothing', () => {
    const d = L.setCell(base(), MON, 'r1', 2, { topic: 'stays' });
    return same(L.copyWeek(d.weeks, PREV, MON), plain(d.weeks));
  });

  /* Fill topics from 032's plan */
  t('planCourses lists the plan in order', () => same(L.planCourses(CAL), [{ id: 'c_civ', name: 'Civics' }, { id: 'c_sci', name: 'Science 7' }]) && same(L.planCourses({}), []) && same(L.planCourses({ plan: { v: 2, courses: [{ id: 'a' }] } }), []));
  t('rowCourse: the pick first, then the same name', () => {
    const cs = L.planCourses(CAL);
    return L.rowCourse(ROWS[0], cs) === 'c_civ' && L.rowCourse(ROWS[1], cs) === 'c_sci' && L.rowCourse(ROWS[2], cs) === '' && L.rowCourse({ name: 'Civics', course: 'missing' }, cs) === 'c_civ';
  });
  t('fill writes the plan into empty topics', () => {
    const r = L.fillFromPlan(base(), MON, CAL, SD);
    const c = (rid, d) => L.cellAt(r.doc, MON, rid, d).topic;
    return c('r1', 1) === 'U3-06-A The three branches' && c('r1', 2) === 'U3-07-A Checks and balances' && c('r1', 3) === '' && c('r1', 4) === 'U3-08-A How a bill becomes a law'
      && c('r1', 5) === 'Does not meet: Assembly' && c('r2', 1) === 'Cells, day 1 of 9' && c('r2', 4) === 'Cells, day 3 of 9' && c('r2', 3) === '' && c('r3', 1) === ''
      && r.filled === 8 && r.kept === 0 && r.rows === 2;
  });
  t('fill never replaces a typed topic and counts it', () => {
    let d = L.setCell(base(), MON, 'r1', 1, { topic: 'My own words', objective: 'kept too' });
    d = L.setCell(d, MON, 'r1', 2, { objective: 'Only an objective' });
    const r = L.fillFromPlan(d, MON, CAL, SD);
    const one = L.cellAt(r.doc, MON, 'r1', 1), two = L.cellAt(r.doc, MON, 'r1', 2);
    return one.topic === 'My own words' && one.objective === 'kept too' && two.topic === 'U3-07-A Checks and balances' && two.objective === 'Only an objective' && r.kept === 1 && r.filled === 7;
  });
  t('fill writes nothing but topics', () => {
    const r = L.fillFromPlan(base(), MON, CAL, SD);
    return Object.values(r.doc.weeks[MON].cells).every(row => Object.values(row).every(c => L.FIELDS.every(f => f === 'topic' || c[f] === '')));
  });
  t('fill a second time adds nothing', () => { const a = L.fillFromPlan(base(), MON, CAL, SD); const b = L.fillFromPlan(a.doc, MON, CAL, SD); return b.filled === 0 && b.kept === 0 && same(b.doc, plain(a.doc)); });
  t('fill with no calendar, or no matched row, writes nothing', () => {
    const a = L.fillFromPlan(base(), MON, null, SD), b = L.fillFromPlan(L.clean({ rows: [ROWS[2]] }), MON, CAL, SD);
    return a.filled === 0 && same(a.doc.weeks, {}) && b.filled === 0 && b.rows === 0;
  });
  t('fill does not touch the calendar', () => { const before = JSON.stringify(CAL); L.fillFromPlan(base(), MON, CAL, SD); return JSON.stringify(CAL) === before; });

  /* readers */
  t('dayCells gives each row with something that day, in row order', () => {
    let d = L.setCell(base(), MON, 'r2', 4, { topic: 'Cells', doNow: 'Draw a cell' });
    d = L.setCell(d, MON, 'r1', 4, { topic: 'Bills' });
    const got = L.dayCells(d, '2026-12-10');
    return same(got.map(x => [x.rowId, x.name, x.cell.topic]), [['r1', 'Period 1 Civics', 'Bills'], ['r2', 'science 7', 'Cells']]) && got[1].cell.doNow === 'Draw a cell';
  });
  // what the readers (107, 044, 090; G30 session 2) share: which class, and the activities as items
  const E = [{ rowId: 'r1', name: 'Period 1 Civics', cell: {} }, { rowId: 'r2', name: 'Period 2', cell: {} }, { rowId: 'r3', name: 'Science', cell: {} }];
  t('pickRow: the same name wins, letter case and spaces aside', () => L.pickRow(E, '  period 1   CIVICS ').rowId === 'r1');
  t('pickRow: a name that is part of the class name, or has it as a part', () => L.pickRow(E, 'Period 2 · World History').rowId === 'r2' && L.pickRow(E, 'Period 1').rowId === 'r1');
  t('pickRow: the longest name inside the class name wins', () => L.pickRow([{ rowId: 'a', name: 'Period' }, { rowId: 'b', name: 'Period 3' }], 'Period 3 History').rowId === 'b');
  t('pickRow: no class name takes the first; no match among several takes none; the only row is taken', () =>
    L.pickRow(E, '').rowId === 'r1' && L.pickRow(E, 'Band') === null && L.pickRow([E[2]], 'Band').rowId === 'r3' && L.pickRow([], 'x') === null && L.pickRow('x', 'x') === null);
  t('activityItems: a line each, bullets and numbers dropped, blank lines left out', () => same(L.activityItems('- Notes\n2. Card sort\n\n  \u2022 Exit ticket\n**Bold** lead'), [{ t: 'Notes' }, { t: 'Card sort' }, { t: 'Exit ticket' }, { t: 'Bold lead' }]));
  t('activityItems: a trailing number of minutes becomes min, three ways, 1 to 240 only', () =>
    same(L.activityItems('Notes (10 min)\nCard sort - 15 minutes\nExit ticket: 5 min\nLong (300 min)\n(5 min)'), [{ t: 'Notes', min: 10 }, { t: 'Card sort', min: 15 }, { t: 'Exit ticket', min: 5 }, { t: 'Long (300 min)' }, { t: '(5 min)' }]));
  t('activityItems: at most eight items by default, each clipped to 140; both can be passed', () =>
    L.activityItems(Array.from({ length: 12 }, () => 'x'.repeat(300)).join('\n')).length === 8 && L.activityItems('x'.repeat(300))[0].t.length === 140 && L.activityItems('a\nb\nc', 2).length === 2 && L.activityItems('abcdef', 5, 3)[0].t === 'abc');
  t('activityItems: anything but text is no items', () => [undefined, null, 7, {}, ''].every((v) => L.activityItems(v).length === 0));
  t('dayCells of a weekend or a bad date is empty', () => { const d = L.setCell(base(), MON, 'r1', 5, { topic: 'x' }); return same(L.dayCells(d, '2026-12-12'), []) && same(L.dayCells(d, 'nope'), []) && L.dayCells(d, '2026-12-11').length === 1; });

  /* export */
  t('weekTable has a header and one line per filled cell, with its date', () => {
    let d = L.setCell(base(), MON, 'r1', 2, { topic: 'T', homework: 'H' });
    d = L.setCell(d, MON, 'r2', 1, { topic: 'S' });
    const tb = L.weekTable(d, MON);
    return tb.length === 3 && tb[0].join('|') === 'Class|Day|Date|Topic|Objective|Do Now|Activities|Homework|Materials|Standard'
      && same(tb[1].slice(0, 4), ['Period 1 Civics', 'Tuesday', '2026-12-08', 'T']) && tb[1][7] === 'H' && same(tb[2].slice(0, 4), ['science 7', 'Monday', '2026-12-07', 'S']);
  });

  /* the prune */
  t('clean keeps the 40 latest weeks', () => {
    const weeks = {};
    for (let i = 0; i < 45; i++) weeks[L.addDays(MON, -7 * i)] = { cells: { r1: { 1: { topic: 'w' + i } } } };
    const d = L.clean({ rows: ROWS, weeks });
    const ks = Object.keys(d.weeks).sort();
    return ks.length === 40 && ks[39] === MON && ks[0] === L.addDays(MON, -7 * 39);
  });
  return out;
}

const MUTANTS = [
  ['no row cap', (s) => s.replace(' || out.length >= LIMITS.rows', '')],
  ['activities not capped', (s) => s.replace('activities: 600', 'activities: 6000')],
  ['topic keeps its line breaks', (s) => s.replace('topic: true, objective', 'objective')],
  ['mondayOf takes Sunday forward', (s) => s.replace('dow === 0 ? -6 : 1 - dow', '1 - dow')],
  ['fill replaces a typed topic', (s) => s.replace('if (c.topic) { if (c.topic !== t) res.kept++; return; }', '')],
  ['fill ignores the row name', (s) => s.replace("if (courses[i].name.toLowerCase() === n) return courses[i].id;", '')],
  ['fill takes every course', (s) => s.replace('.filter(function (it) { return it.courseId === courseId; })', '')],
  ['copyWeek shares the source', (s) => s.replace('out[toMonday] = cleanWeek(out[fromMonday]);', 'out[toMonday] = out[fromMonday];')],
  ['copyWeek keeps the target cells', (s) => s.replace('out[toMonday] = cleanWeek(out[fromMonday]);', 'var tg = out[toMonday] || { cells: {} }; Object.keys(out[fromMonday].cells).forEach(function (k) { tg.cells[k] = out[fromMonday].cells[k]; }); out[toMonday] = tg;')],
  ['a gone row keeps its cells', (s) => s.replace('(keep && keep.indexOf(rid) < 0) || ', '')],
  ['prune keeps the oldest', (s) => s.replace('.sort().reverse().slice(0, n)', '.sort().slice(0, n)')],
  ['an empty cell is stored', (s) => s.replace('if (isEmptyCell(c)) delete w.cells[rowId][dow]; else w.cells[rowId][dow] = c;', 'w.cells[rowId][dow] = c;')],
  ['pickRow takes the first even when a name matches', (s) => s.replace("if (!want) return entries[0];", "return entries[0];")],
  ['pickRow is case sensitive', (s) => s.replace("var want = line(className, 200).toLowerCase();", "var want = line(className, 200);")],
  ['pickRow takes the first of several with no match', (s) => s.replace("return entries.length === 1 ? entries[0] : null;", "return entries[0];")],
  ['pickRow takes the shortest name inside', (s) => s.replace("(!best || n.length > best.n.length)", "(!best || n.length < best.n.length)")],
  ['activityItems keeps bullets', (s) => s.replace("[-*\\u2022]\\s+|", "")],
  ['activityItems takes no minutes', (s) => s.replace("if (n >= 1 && n <= 240) { t = m[1]; min = n; }", "")],
  ['activityItems has no cap of eight', (s) => s.replace("typeof max === 'number' && max >= 0 ? max : 8", "1000")],
  ['activityItems does not clip', (s) => s.replace("{ t: t.slice(0, len) }", "{ t: t }")],
  ['dayCells reads the week after', (s) => s.replace('var monday = mondayOf(iso);', 'var monday = mondayOf(addDays(iso, 7));')],
  ['the table leaves out the date', (s) => s.replace('[r.name, DAY_NAMES[dow], dates[dow - 1]]', '[r.name, DAY_NAMES[dow], \'\']')]
];

let failed = 0;
const baseRun = checks(load(SRC));
for (const c of baseRun) if (!c.ok) { failed++; console.log('FAIL ' + c.name + (c.msg ? ' -- ' + c.msg : '')); }
console.log(`${baseRun.length - failed}/${baseRun.length} checks pass on lpw-core.js`);

let survived = 0;
for (const [name, mutate] of MUTANTS) {
  const src = mutate(SRC);
  if (src === SRC) { survived++; console.log('FAIL mutant "' + name + '" did not change the source (its pattern is stale)'); continue; }
  let red = false;
  try { red = checks(load(src)).some((c) => !c.ok); } catch (e) { red = true; }
  if (!red) { survived++; console.log('FAIL mutant survived: ' + name); }
}
console.log(`${MUTANTS.length - survived}/${MUTANTS.length} deliberate breaks caught`);
if (failed || survived) process.exit(1);
console.log('PASS lpw-core.js');
