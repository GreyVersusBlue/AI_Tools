// core.test.mjs — 123 Attendance & Lunch Count's pure model (AttendanceCore). Pure Node.
//
//   node Tools/attendance-lunch-count/test/core.test.mjs   (npm run test:attendance-core)
//
// Pins: the tap cycle (unmarked, P, A, T, E, unmarked); totals add up (here = P+T, absent = A+E,
// lunch counted only for students who are not absent, hot+cold+bag+noLunch = here+unmarked);
// marking absent drops the day's lunch choice; a bad date, student or mark changes nothing;
// the week table equals the stored marks; Monday maths is UTC and puts a weekend in the week
// just ended; syncStudents keeps ids and never drops a mark without an answer; prune; clean() rejects
// what a hand-edited record could carry; 2,000 seeded random days keep every identity. Exits 1 on failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, '../../missing-work-tracker/leave-ask.js'), 'utf8'), ctx);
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
  const R2 = [{ id: 's0', name: 'Student 0' }, { id: 's2', name: 'Renamed Two' }, { id: 's9', name: 'New Nine' }, { id: 's9', name: 'dup' }, { id: '', name: 'no id' }];
  { // AI-499: without an answer the one who holds a mark stays, after the roster's own
    const k = JSON.parse(JSON.stringify(s)), was = JSON.stringify(s), p = A.syncPlan(k, R2);
    eq(JSON.stringify(k), was, 'syncPlan changes nothing');
    const brief = q => q.pairs.map(x => [x.id, x.from, x.to.id, x.to.name, x.kind]);
    eq([brief(p), p.leaving, p.gone, p.held.s2], [[['s2', 'Student 2', 's2', 'Renamed Two', 'renamed'], ['s1', 'Student 1', 's9', 'New Nine', 'new']], [], [], { marks: 0, lunches: 1 }], 'the plan names who would leave, and the id that has another name now');
    const kr = A.syncStudents(k, R2, null, '2026-12-05');
    eq([kr.kept, kr.removed, kr.moved.length, kr.added], [['Student 2', 'Student 1'], 0, 0, 1], 'no answer: both kept');
    eq([k.students.map(x => x.id), A.markOf(k, D, 's1'), A.lunchOf(k, D, 's2'), A.lunchOf(k, D, 'k1-s2')], [['s0', 's2', 's9', 'k1-s2', 's1'], 'A', '', 'bag'], '... in the list, with what they hold; the new name on the old id holds nothing');
    eq([A.outOf(k, R2), A.outOf(k, []), A.outOf(s, R2.slice(0, 1))], [{ 'k1-s2': 'off', s1: 'off' }, { 'k1-s2': 'off', s1: 'off' }, { s1: 'off', s2: 'off' }], 'outOf names the kept, and who the roster does not have');
    eq(A.outOf(s, []), {}, 'an empty roster names nobody who was not kept'); eq(A.outOf(k, R2.concat({ id: 's1', name: 'Student 1' })).s1, 'back', '... and tells when the id is back');
    eq(brief(A.syncPlan(k, R2)).length + A.syncPlan(k, R2).leaving.length, 0, 'asked once: the next update has no question');
    eq(A.clean(plain({ v: 1, current: 'P', sections: { P: k } })).sections.P.students, k.students, 'a kept student is stored with the day'); ok(k.students[4].kept === '2026-12-05', '... of the answer');
    // not in class: no bulk mark, no count from that day on; the marks from before stay on their day
    eq([A.markAllPresent(k, '2026-12-05'), A.markAllPresent(plain(s), '2026-12-05', ['s1'])], [['s0', 's2', 's9'], ['s0', 's2']], 'All present marks nobody who was kept');
    { const o = { off: A.outOf(k, R2), today: '2026-12-05' }; let t = A.totals(k, '2026-12-05', o); eq([t.total, t.here, t.unmarked, t.apart], [3, 3, 0, 0], 'a class of 3 is 3 here');
      A.setMark(k, '2026-12-05', 's1', 'P'); t = A.totals(k, '2026-12-05', o); eq([t.here, t.apart, /not counted: 1 not on the roster/.test(A.summaryLine(t))], [3, 1, true], 'marked by hand: beside the count, not in it');
      t = A.totals(k, D, o); eq([t.absent, t.lunch.bag, t.apart], [1, 1, 0], 'on the day before, the marks count as they did');
      A.setMark(k, '2026-12-05', 's0', 'A'); A.setMark(k, '2026-12-05', 's1', 'A'); eq([A.makeupList(k, '2026-12-05').map(x => x.id), A.makeupList(s, D, { s1: 'off' })], [['s0'], []], 'no slip for one who is not on the roster'); }
    A.removeStudent(k, 's1'); eq([k.students.map(x => x.id), A.markOf(k, D, 's1')], [['s0', 's2', 's9', 'k1-s2'], ''], 'removeStudent takes the student and the marks');
    const m2 = JSON.parse(JSON.stringify(s));
    eq(A.syncStudents(m2, R2.slice(0, 1).concat(R2[2], { id: 's2', name: '2, STUDENT' }), { same: { s1: true } }).moved.map(x => x.to.name), ['New Nine'], 'the answer "same student": moved');
    eq([A.markOf(m2, D, 's9'), A.markOf(m2, D, 's1'), A.lunchOf(m2, D, 's2')], ['A', '', 'bag'], '... the mark is under the new id; a name of the same words needed no question');
    const m3 = plain(s); A.syncStudents(m3, R2, { same: { s2: true, nobody: true } }); eq([A.lunchOf(m3, D, 's2'), m3.students.map(x => x.name)], ['bag', ['Student 0', 'Renamed Two', 'New Nine', 'Student 1']], 'the ticked one keeps the id, under the new name; the other is kept');
    const id2 = A.blankSection('T'); A.syncStudents(id2, [{ id: 'x1', name: 'Tom Ek' }]); A.setMark(id2, D, 'x1', 'T');
    eq(A.syncPlan(id2, [{ id: 'y1', name: 'Tom Ek' }]).pairs.map(x => [x.kind, x.to.id])[0], ['again', 'y1'], 'the same name under another real id is asked about, not assumed');
    A.syncStudents(id2, [{ id: 'y1', name: 'Tom Ek' }]); eq([A.markOf(id2, D, 'x1'), A.markOf(id2, D, 'y1'), A.outOf(id2, [{ id: 'y1', name: 'Tom Ek' }])], ['T', '', { x1: 'off' }], '... and stays with the old one until the teacher says so');
    const big = A.blankSection('B'); A.syncStudents(big, [{ id: 'z', name: 'Zed' }]); A.setMark(big, D, 'z', 'P'); const four = Array.from({ length: 400 }, (_, i) => ({ id: 'q' + i, name: 'N' + i }));
    const b4 = JSON.stringify(big); eq([A.syncStudents(big, four).full, JSON.stringify(big) === b4], [true, true], 'no room to keep: nothing changes'); }
  const r = A.syncStudents(s, R2, { remove: true, same: { s2: true } });
  eq([r.added, r.removed, r.kept, r.moved.length, r.left], [1, 1, [], 1, ['Student 1']], 'sync reports one added and one removed');
  eq(s.students.map(x => x.name), ['Student 0', 'Renamed Two', 'New Nine'], 'a rename that was ticked keeps the id; a duplicate id and an id-less record are dropped');
  eq(A.markOf(s, D, 's1'), '', 'removed on the answer: the marks go too');
  eq(A.lunchOf(s, D, 's2'), 'bag', 'a kept student\'s lunch stays');

  // a class that had no roster ids until Class Roster Hub minted them: the marks wait for an answer (AI-506), and none is lost
  const m = A.blankSection('M');
  A.syncStudents(m, [{ id: 'n:ann lee', name: 'Ann Lee' }, { id: 'n:bo', name: 'Bo' }, { id: 'n:twin', name: 'Twin' }, { id: 'n:twin2', name: 'Twin' }]);
  A.setMark(m, D, 'n:ann lee', 'A'); A.setLunch(m, D, 'n:bo', 'hot'); A.setMark(m, D, 'n:twin', 'T');
  const mv = A.syncStudents(m, [{ id: 'id-1', name: 'Ann  Lee' }, { id: 'id-2', name: 'bo' }, { id: 'id-3', name: 'Twin' }, { id: 'id-4', name: 'Twin' }]);
  eq([A.markOf(m, D, 'id-1'), A.lunchOf(m, D, 'id-2'), A.markOf(m, D, 'n:ann lee'), A.lunchOf(m, D, 'n:bo')], ['', '', 'A', 'hot'], 'the first ids: the marks are not given to a name unasked');
  eq(A.waiting(m).map(x => [x.id, x.to.id, x.gap]), [['n:ann lee', 'id-1', false], ['n:bo', 'id-2', false]], '... they wait for one answer');
  A.answerWaiting(m, { 'n:ann lee': true, 'n:bo': true });
  eq([A.markOf(m, D, 'id-1'), A.lunchOf(m, D, 'id-2')], ['A', 'hot'], 'the same students: they keep their marks');
  eq([A.markOf(m, D, 'id-3'), A.markOf(m, D, 'id-4')], ['', ''], 'two students with one name are never matched by guess');
  eq([mv.added, mv.removed, mv.kept, mv.moved.length], [2, 1, ['Twin'], 0], 'the carried students are not counted; the twin with a mark is kept, the one without leaves');
  eq(Object.keys(m.days[D].a).sort(), ['id-1', 'n:twin'], 'no mark is left under the old id');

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

/* ---------- WG05: patterns and studentSummary ---------- */
{
  const s = sec(5);
  /* 12 weekdays marked, Mon 2026-11-30 to Tue 2026-12-15 (weekends never marked) */
  const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15'];
  days.forEach(d => { for (let i = 0; i < 5; i++) A.setMark(s, d, 's' + i, 'P'); });
  eq(A.patternWindow(s, '2026-12-15', 10), days.slice(2), 'patternWindow: the last 10 marked days, oldest first');
  eq(A.patternWindow(s, '2026-12-15', 10).some(d => A.weekday(d) === 0 || A.weekday(d) === 6), false, 'patternWindow: no weekend in it when none was marked');
  eq(A.patternWindow(s, '2026-12-12', 3), ['2026-12-09', '2026-12-10', '2026-12-11'], 'patternWindow: a Saturday today looks back to the Friday');
  eq(A.patternWindow(s, '2026-12-01', 10), ['2026-11-30', '2026-12-01'], 'patternWindow: fewer than 10 marked days gives what there is');
  eq(A.patternWindow(s, 'junk', 10), [], 'patternWindow: a bad date gives []');
  eq(A.patterns(s, '2026-12-15'), [], 'patterns: everyone present gives []');
  /* s0: 3 Absent, one outside the window (12-01 is the 11th day back: not in the last 10) */
  A.setMark(s, '2026-12-01', 's0', 'A'); A.setMark(s, '2026-12-02', 's0', 'A'); A.setMark(s, '2026-12-03', 's0', 'A');
  eq(A.patterns(s, '2026-12-15').map(r => r.id), [], 'patterns: 3 absences with one before the window is only 2 in it');
  A.setMark(s, '2026-12-04', 's0', 'A');
  let r = A.patterns(s, '2026-12-15');
  eq(plain(r), [{ id: 's0', name: 'Student 0', a: 3, e: 0, t: 0, dates: ['2026-12-02', '2026-12-03', '2026-12-04'] }], 'patterns: 3 absences inside the window is listed with its dates');
  /* window edge: a window of 10 on 12-11 ends at 12-11 (the later days are not counted) */
  eq(A.patterns(s, '2026-12-02').length, 0, 'patterns: only the days up to today count (2 absences by 12-02)');
  /* E counts as an absence, and the split is kept */
  A.setMark(s, '2026-12-08', 's1', 'A'); A.setMark(s, '2026-12-09', 's1', 'E'); A.setMark(s, '2026-12-10', 's1', 'E');
  r = A.patterns(s, '2026-12-15');
  eq(r.map(x => [x.id, x.a, x.e, x.t]), [['s0', 3, 0, 0], ['s1', 1, 2, 0]], 'patterns: E counts as an absence and a and e are kept apart; ties sort by name');
  A.setMark(s, '2026-12-11', 's1', 'T');
  eq(A.patterns(s, '2026-12-15')[0].id, 's1', 'patterns: busiest first (3 absences + a tardy beats 3 absences)');
  /* 3 tardies flag alone; 2 absences + 2 tardies do not */
  ['2026-12-07', '2026-12-08', '2026-12-14'].forEach(d => A.setMark(s, d, 's2', 'T'));
  A.setMark(s, '2026-12-07', 's3', 'A'); A.setMark(s, '2026-12-08', 's3', 'E'); A.setMark(s, '2026-12-09', 's3', 'T'); A.setMark(s, '2026-12-10', 's3', 'T');
  r = A.patterns(s, '2026-12-15');
  ok(r.some(x => x.id === 's2' && x.t === 3 && x.a + x.e === 0), 'patterns: 3 tardies alone are listed');
  ok(!r.some(x => x.id === 's3'), 'patterns: 2 absences and 2 tardies are not');
  eq(A.patterns(s, '2026-12-15', { days: 10, absences: 2, tardies: 9 }).some(x => x.id === 's3'), true, 'patterns: the thresholds are options');
  eq(A.patterns(s, '2026-12-15', { days: 3 }).length, 0, 'patterns: a 3-day window needs 3 absences in those 3 days');
  /* a day with only lunch marks is not a day attendance was taken */
  const L = sec(1); A.setMark(L, '2026-12-01', 's0', 'P'); A.setLunch(L, '2026-12-02', 's0', 'hot');
  eq(A.patternWindow(L, '2026-12-05', 10), ['2026-12-01'], 'patternWindow: a lunch-only day is not a day attendance was taken');
  eq(A.patterns(null, '2026-12-15'), [], 'patterns: no section gives []');
  /* studentSummary */
  const u = A.studentSummary(s, 's1', '2026-11-30', '2026-12-15');
  eq(plain(u), { a: 1, e: 2, t: 1, p: 8, taken: 12, dates: { A: ['2026-12-08'], E: ['2026-12-09', '2026-12-10'], T: ['2026-12-11'] } }, 'studentSummary: counts and dated lists');
  eq(A.studentSummary(s, 's1', '2026-12-09', '2026-12-09').e, 1, 'studentSummary: both ends are inclusive');
  eq(A.studentSummary(s, 's1', '2026-12-09', '2026-12-09').taken, 1, 'studentSummary: taken counts the days in range');
  eq(A.studentSummary(s, 'nobody', '2026-11-30', '2026-12-15').taken, 0, 'studentSummary: an unknown student gives zeros');
  eq(A.studentSummary(s, 's1', 'junk', '2026-12-15').taken, 0, 'studentSummary: a bad date gives zeros');
  eq(A.studentSummary(s, 's1', '2026-12-15', '2026-11-30').taken, 0, 'studentSummary: from after to gives zeros');
  /* an unmarked student on a day others were marked is neither present nor absent */
  const V = sec(2); A.setMark(V, '2026-12-01', 's0', 'P');
  eq(plain(A.studentSummary(V, 's1', '2026-12-01', '2026-12-01')), { a: 0, e: 0, t: 0, p: 0, taken: 1, dates: { A: [], E: [], T: [] } }, 'studentSummary: unmarked on a taken day counts only as taken');
  ok(!JSON.stringify(A.patterns(s, '2026-12-15')).match(/reason|note/i), 'patterns: no reason or note anywhere');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
