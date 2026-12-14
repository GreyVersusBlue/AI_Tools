// core.test.mjs — 123 Attendance & Lunch Count's pure model (AttendanceCore). Pure Node.
//
//   node Tools/attendance-lunch-count/test/core.test.mjs   (npm run test:attendance-core)
//
// Pins: the tap cycle (unmarked, P, A, T, E, unmarked); totals add up (here = P+T, absent = A+E,
// lunch counted only for students who are not absent, hot+cold+bag+noLunch = here+unmarked);
// marking absent drops the day's lunch choice; a bad date, student or mark changes nothing;
// the week table equals the stored marks; Monday maths is UTC and puts a weekend in the week
// just ended; syncStudents keeps ids, drops a removed student's marks; prune; clean() rejects
// what a hand-edited record could carry; 2,000 seeded random days keep every identity. Exits 1 on failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, '../alc-core.js'), 'utf8'), ctx);
const A = ctx.AttendanceCore;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const plain = x => JSON.parse(JSON.stringify(x));

const sec = n => { const s = A.blankSection('Period 1'); A.syncStudents(s, Array.from({ length: n }, (_, i) => ({ id: 's' + i, name: 'Student ' + i }))); return s; };
const D = '2026-12-02';

/* ---------- the tap cycle ---------- */
{
  let m = '', seq = [];
  for (let i = 0; i < 6; i++) { m = A.nextMark(m); seq.push(m); }
  eq(seq, ['P', 'A', 'T', 'E', '', 'P'], 'the cycle is P, A, T, E, unmarked, P');
  eq(A.nextMark('junk'), 'P', 'an unknown mark starts the cycle');
}

/* ---------- marks, lunch, totals ---------- */
{
  const s = sec(6);
  A.setMark(s, D, 's0', 'P'); A.setMark(s, D, 's1', 'P'); A.setMark(s, D, 's2', 'T');
  A.setMark(s, D, 's3', 'A'); A.setMark(s, D, 's4', 'E');
  A.setLunch(s, D, 's0', 'hot'); A.setLunch(s, D, 's1', 'cold'); A.setLunch(s, D, 's2', 'hot');
  let t = A.totals(s, D);
  eq([t.P, t.A, t.T, t.E, t.unmarked, t.total], [2, 1, 1, 1, 1, 6], 'letter counts');
  eq([t.here, t.absent], [3, 2], 'here is P+T, absent is A+E');
  eq(t.lunch, { hot: 2, cold: 1, bag: 0 }, 'lunch counts');
  ok(t.lunch.hot + t.lunch.cold + t.lunch.bag + t.noLunch === t.here + t.unmarked, 'lunch identity: choices + none = here + unmarked');
  eq(A.summaryLine(t), '3 here, 2 absent (1 tardy), 1 not marked yet; hot 2, cold 1, bag 0', 'the summary line');
  A.setLunch(s, D, 's3', 'bag');   // an absent student can have a lunch set, but it must not be counted
  t = A.totals(s, D);
  eq(t.lunch.bag, 0, 'an absent student\'s lunch is not counted');
  A.setMark(s, D, 's0', 'A');
  eq(A.lunchOf(s, D, 's0'), '', 'marking absent drops that day\'s lunch choice');
  A.setMark(s, D, 's0', '');
  eq(A.markOf(s, D, 's0'), '', 'clearing a mark');
  // bad input changes nothing
  const before = JSON.stringify(s);
  A.setMark(s, '2026-02-30', 's1', 'A'); A.setMark(s, D, 'nobody', 'A'); A.setMark(s, D, 's1', 'Z');
  A.setLunch(s, D, 's1', 'pizza'); A.setLunch(s, 'nope', 's1', 'hot');
  eq(JSON.stringify(s), before, 'a bad date, student, mark or lunch changes nothing');
  // an emptied day is not left behind
  const s2 = sec(2); A.setMark(s2, D, 's0', 'P'); A.setMark(s2, D, 's0', '');
  eq(Object.keys(s2.days), [], 'a day with nothing in it is removed');
}

/* ---------- all present ---------- */
{
  const s = sec(4);
  A.setMark(s, D, 's0', 'A');
  const changed = A.markAllPresent(s, D, ['s1']);
  eq(changed, ['s2', 's3'], 'all present marks only the unmarked, and skips the named');
  eq(A.markOf(s, D, 's0'), 'A', 'an absent mark is not overwritten');
  eq(A.markOf(s, D, 's1'), '', 'a skipped student stays unmarked');
}

/* ---------- the week ---------- */
{
  eq(A.mondayOf('2026-12-02'), '2026-11-30', 'Wednesday to its Monday');
  eq(A.mondayOf('2026-11-30'), '2026-11-30', 'Monday to itself');
  eq(A.mondayOf('2026-12-06'), '2026-11-30', 'Sunday belongs to the week just ended');
  eq(A.mondayOf('2027-01-01'), '2026-12-28', 'across the new year');
  eq(A.mondayOf('2026-03-09'), '2026-03-09', 'a clock-change Monday');
  eq(A.mondayOf('nope'), null, 'junk date');
  eq(A.weekDays('2026-12-03'), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'], 'five weekdays');
  ok(A.isWeekday('2026-12-04') && !A.isWeekday('2026-12-05') && !A.isWeekday('2026-12-06'), 'weekday test');

  const s = sec(3);
  A.setMark(s, '2026-11-30', 's0', 'P'); A.setMark(s, '2026-12-01', 's0', 'A'); A.setMark(s, '2026-12-02', 's0', 'T');
  A.setMark(s, '2026-12-03', 's0', 'E'); A.setMark(s, '2026-12-04', 's0', 'A');
  A.setMark(s, '2026-12-07', 's0', 'A');   // next week: not in this table
  const w = A.week(s, '2026-12-02');
  eq(w.rows[0].marks, ['P', 'A', 'T', 'E', 'A'], 'the row equals the stored marks');
  eq([w.rows[0].A, w.rows[0].T, w.rows[0].E], [2, 1, 1], 'per-student counts');
  eq(w.rows[1].marks, ['', '', '', '', ''], 'an unmarked student has empty cells');
  eq(w.dayTotals[1].A, 1, 'a day total is that day\'s totals()');
  const csv = A.weekCsvRows(w);
  eq(csv[0], ['Student', ...w.days, 'Absent', 'Tardy', 'Excused'], 'the csv header');
  eq(csv[1], ['Student 0', 'P', 'A', 'T', 'E', 'A', 2, 1, 1], 'the csv row');
}

/* ---------- students, prune, clean ---------- */
{
  const s = sec(3);
  A.setMark(s, D, 's1', 'A'); A.setLunch(s, D, 's2', 'bag');
  const r = A.syncStudents(s, [{ id: 's0', name: 'Student 0' }, { id: 's2', name: 'Renamed Two' }, { id: 's9', name: 'New Nine' }, { id: 's9', name: 'dup' }, { id: '', name: 'no id' }]);
  eq(r, { added: 1, removed: 1 }, 'sync reports one added and one removed');
  eq(s.students.map(x => x.name), ['Student 0', 'Renamed Two', 'New Nine'], 'a rename keeps the id; a duplicate id and an id-less record are dropped');
  eq(A.markOf(s, D, 's1'), '', 'a removed student\'s marks go with them');
  eq(A.lunchOf(s, D, 's2'), 'bag', 'a kept student\'s lunch stays');

  // a class that had no roster ids until Class Roster Hub minted them keeps its marks
  const m = A.blankSection('M');
  A.syncStudents(m, [{ id: 'n:ann lee', name: 'Ann Lee' }, { id: 'n:bo', name: 'Bo' }, { id: 'n:twin', name: 'Twin' }, { id: 'n:twin2', name: 'Twin' }]);
  A.setMark(m, D, 'n:ann lee', 'A'); A.setLunch(m, D, 'n:bo', 'hot'); A.setMark(m, D, 'n:twin', 'T');
  const mv = A.syncStudents(m, [{ id: 'id-1', name: 'Ann  Lee' }, { id: 'id-2', name: 'bo' }, { id: 'id-3', name: 'Twin' }, { id: 'id-4', name: 'Twin' }]);
  eq([A.markOf(m, D, 'id-1'), A.lunchOf(m, D, 'id-2')], ['A', 'hot'], 'a student whose id changed but whose name did not keeps their marks');
  eq([A.markOf(m, D, 'id-3'), A.markOf(m, D, 'id-4')], ['', ''], 'two students with one name are never matched by guess');
  eq(mv, { added: 2, removed: 2 }, 'the moved students are not counted as added or removed');
  eq(Object.keys(m.days[D].a), ['id-1'], 'no mark is left under an old id');

  const p = sec(1);
  A.setMark(p, '2026-01-05', 's0', 'P'); A.setMark(p, '2026-11-02', 's0', 'P'); A.setMark(p, '2026-12-02', 's0', 'P');
  eq(A.prune(p, 200, '2026-12-02'), 1, 'prune drops the one day older than 200 days');
  eq(Object.keys(p.days).sort(), ['2026-11-02', '2026-12-02'], 'and keeps the rest');

  const dirty = { v: 1, current: 'ghost', sections: {
    'Period 1': { rosterName: 'Period 1', students: [{ id: 'a', name: '  Ann   Lee ' }, { id: 'a', name: 'dup' }, { id: 'b' }, { id: 'c', name: 'Cy' }],
      days: { '2026-12-02': { a: { a: 'A', c: 'Q', zz: 'P' }, l: { a: 'hot', c: 'pizza' } }, 'bad': { a: { a: 'P' } }, '2026-12-03': { a: {}, l: {} } } },
    '': { students: [] }, 'Odd': 7 } };
  const c = A.clean(dirty);
  eq(Object.keys(c.sections), ['Period 1'], 'a nameless and a non-object section are dropped');
  eq(c.current, 'Period 1', 'a current that does not exist falls back to the first section');
  eq(c.sections['Period 1'].students, [{ id: 'a', name: 'Ann Lee' }, { id: 'c', name: 'Cy' }], 'names are tidied; duplicate and name-less students dropped');
  eq(c.sections['Period 1'].days, { '2026-12-02': { a: { a: 'A' }, l: {} } }, 'bad marks, unknown ids, bad dates and empty days are dropped; an absent student keeps no lunch');
  eq(plain(A.clean(null)), { v: 1, current: '', sections: {} }, 'null cleans to blank');
  const big = { sections: { X: { students: Array.from({ length: 450 }, (_, i) => ({ id: 'i' + i, name: 'n' + i })) } } };
  eq(A.clean(big).sections.X.students.length, 400, 'a section holds at most 400 students');
}

/* ---------- 2,000 seeded random days ---------- */
{
  let seed = 123;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let bad = 0;
  for (let i = 0; i < 2000; i++) {
    const n = 1 + Math.floor(rnd() * 30), s = sec(n), d = '2026-12-0' + (1 + Math.floor(rnd() * 5));
    for (let k = 0; k < n * 2; k++) {
      const id = 's' + Math.floor(rnd() * n);
      if (rnd() < 0.7) A.setMark(s, d, id, ['P', 'A', 'T', 'E', ''][Math.floor(rnd() * 5)]);
      else A.setLunch(s, d, id, ['hot', 'cold', 'bag', ''][Math.floor(rnd() * 4)]);
    }
    const t = A.totals(s, d);
    if (t.P + t.A + t.T + t.E + t.unmarked !== t.total || t.here + t.absent + t.unmarked !== t.total ||
        t.lunch.hot + t.lunch.cold + t.lunch.bag + t.noLunch !== t.here + t.unmarked) bad++;
  }
  eq(bad, 0, '2,000 random days: every identity holds');
}

/* ---------- WG02: makeupList and nextWeekday ---------- */
{
  const s = sec(6);
  A.setMark(s, D, 's3', 'A'); A.setMark(s, D, 's1', 'E'); A.setMark(s, D, 's0', 'P'); A.setMark(s, D, 's4', 'T'); A.setMark(s, D, 's2', 'A');
  eq(plain(A.makeupList(s, D)), [
    { id: 's1', name: 'Student 1', mark: 'E' }, { id: 's2', name: 'Student 2', mark: 'A' }, { id: 's3', name: 'Student 3', mark: 'A' }],
    'makeupList: Absent and Excused only, sorted by name, with the mark');
  eq(A.makeupList(s, '2026-12-03'), [], 'makeupList: a day nobody was marked gives []');
  eq(A.makeupList(s, 'junk'), [], 'makeupList: a bad date gives []');
  eq(A.makeupList(null, D), [], 'makeupList: no section gives []');
  const t = A.blankSection('P'); A.syncStudents(t, [{ id: 'z', name: 'Zed' }, { id: 'a', name: 'amy' }, { id: 'b', name: 'Bo' }]);
  ['z', 'a', 'b'].forEach(id => A.setMark(t, D, id, 'A'));
  eq(A.makeupList(t, D).map(r => r.name), ['amy', 'Bo', 'Zed'], 'makeupList: sorted without regard to case');
  A.setMark(t, D, 'z', 'P');
  eq(A.makeupList(t, D).map(r => r.name), ['amy', 'Bo'], 'makeupList: a student changed back to Present drops off');
  eq(A.nextWeekday('2026-12-14'), '2026-12-15', 'nextWeekday: Monday gives Tuesday');
  eq(A.nextWeekday('2026-12-18'), '2026-12-21', 'nextWeekday: Friday gives Monday');
  eq(A.nextWeekday('2026-12-19'), '2026-12-21', 'nextWeekday: Saturday gives Monday');
  eq(A.nextWeekday('nope'), null, 'nextWeekday: a bad date gives null');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
