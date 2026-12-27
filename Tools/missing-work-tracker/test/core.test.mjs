// core.test.mjs — 124 Missing-Work Tracker's pure model (Tools/missing-work-tracker/mw-core.js, G26).
//
//   node Tools/missing-work-tracker/test/core.test.mjs   (npm run test:missing-work-core)
//
// Cell cycling, the caps, cleaning of anything that comes from storage, a student with no M
// left out of the Missing list, counts, the CSV grid and its round trip, the letter text, the
// feed into 068 (only names on its roster, one entry a day, nothing double), and a student
// taken off the roster taking their marks with them. Then deliberate breaks of mw-core.js
// (MUTANTS): each must turn a check red. Pure: runs in a vm context; no storage, no clock.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ASK = fs.readFileSync(path.join(here, '..', 'leave-ask.js'), 'utf8');
const SRC = fs.readFileSync(path.join(here, '..', 'mw-core.js'), 'utf8');

function load(src, ask = ASK) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(ask, ctx);
  vm.runInContext(src, ctx);
  return ctx.window.MissingWork;
}
const plain = (v) => JSON.parse(JSON.stringify(v));

let failures = 0;
function suite(M, label) {
  let fails = 0;
  const ok = (c, m) => { if (!c) { fails++; if (label === 'real') console.log('FAIL ' + m); } else if (label === 'real') console.log('ok   ' + m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)));

  const mk = () => {
    const s = M.blankSection('Period 3');
    M.setStudents(s, 'Period 3', [{ id: 'k1', name: 'Ana Ruiz' }, { id: 'k2', name: 'Ben Okafor' }, { id: 'k3', name: 'Cy Lin' }]);
    const a1 = M.addAssignment(s, 'Ch. 4 worksheet', '2026-12-01');
    const a2 = M.addAssignment(s, 'Lab report', '');
    return { s, a1, a2 };
  };

  // cell cycling: '' -> M -> L -> E -> ''
  { const { s, a1 } = mk();
    eq([M.cycleCell(s, a1, 'k1'), M.cycleCell(s, a1, 'k1'), M.cycleCell(s, a1, 'k1'), M.cycleCell(s, a1, 'k1')], ['M', 'L', 'E', ''], 'a cell cycles blank, Missing, Late, Excused, blank');
    eq(Object.keys(s.cells), [], 'a cell back to blank leaves nothing stored');
    ok(!M.setCell(s, 'nope', 'k1', 'M') && !M.setCell(s, a1, 'nope', 'M') && !M.setCell(s, a1, 'k1', 'X'), 'an unknown assignment, student or mark is refused');
    ok(M.setCell(s, a1, 'k1', 'M') && M.markAt(s, a1, 'k1') === 'M' && M.markAt(s, a1, 'k2') === '', 'setCell marks one cell and only that one'); }

  // Missing list and counts
  { const { s, a1, a2 } = mk();
    M.setCell(s, a1, 'k1', 'M'); M.setCell(s, a2, 'k1', 'M'); M.setCell(s, a1, 'k2', 'M'); M.setCell(s, a2, 'k2', 'L'); M.setCell(s, a1, 'k3', 'E');
    const list = M.classList(s);
    eq(list.map(r => [r.name, r.count]), [['Ana Ruiz', 2], ['Ben Okafor', 1]], 'the Missing list holds students with a Missing, most first; Late and Excused do not count');
    ok(!list.some(r => r.name === 'Cy Lin'), 'a student with only an Excused is not on the list');
    eq(M.classList(s, { min: 2 }).map(r => r.name), ['Ana Ruiz'], 'min 2 keeps only two or more');
    eq(M.classList(s, { sort: 'name' }).map(r => r.name), ['Ana Ruiz', 'Ben Okafor'], 'sorted by name');
    eq(M.missingFor(s, 'k1').map(a => a.title), ['Ch. 4 worksheet', 'Lab report'], 'missingFor returns the assignments in order');
    const c = M.counts(s);
    eq([c.missing, c.late, c.excused, c.studentsWithMissing, c.students, c.assignments], [3, 1, 1, 2, 3, 2], 'class totals');
    eq(c.byAssignment[a1], { M: 2, L: 0, E: 1 }, 'per-assignment totals');
    // students with equal counts tie-break by name
    M.setCell(s, a2, 'k3', 'M');
    eq(M.classList(s).map(r => r.name), ['Ana Ruiz', 'Ben Okafor', 'Cy Lin'], 'ties by name'); }

  // caps
  { const s = M.blankSection('x');
    for (let i = 0; i < 70; i++) M.addAssignment(s, 'A' + i, '');
    eq(s.assignments.length, 60, 'at most 60 assignments');
    ok(M.addAssignment(s, 'one more', '') === null, 'the 61st is refused');
    ok(M.addAssignment(M.blankSection('y'), '   ', '') === null, 'a blank title is refused');
    const big = Array.from({ length: 450 }, (_, i) => 'Student ' + i);
    eq(M.setStudents(s, 'x', big).n, 400, 'at most 400 students');
    eq(s.students.length, 400, '...and 400 are kept');
    ok(s.students.every((t, i) => t.id === 's' + (i + 1)), 'a name with no id gets s1, s2, ... by position'); }

  // setStudents keeps marks for ids still there, and the rest too unless the answer says remove (AI-499)
  { const { s, a1 } = mk();
    M.setCell(s, a1, 'k1', 'M'); M.setCell(s, a1, 'k2', 'M');
    const L2 = [{ id: 'k2', name: 'Ben O.' }, { id: 'k9', name: 'New Kid' }];
    { const k = plain(s), was = JSON.stringify(k), p = M.studentsPlan(k, 'Period 3', L2);
      eq([JSON.stringify(k) === was, p.leaving, p.gone, p.pairs.map(x => [x.id, x.from, x.to.name, x.kind]), p.held.k1], [true, [{ id: 'k1', name: 'Ana Ruiz' }], ['k3'], [['k2', 'Ben Okafor', 'Ben O.', 'renamed']], { marks: 1 }], 'studentsPlan changes nothing, names who would leave, and the id with another name');
      eq([M.setStudents(k, 'Period 3', L2, null, '2026-12-05').n, k.students.map(t => t.id), k.cells[a1]], [2, ['k2', 'k9', 'k1-k2', 'k1'], { k1: 'M', 'k1-k2': 'M' }], 'no answer: whoever holds a mark stays, after the roster, the old name apart from the new one; the one without leaves');
      eq([M.outOf(k, L2), M.outOf(k, [])], [{ 'k1-k2': 'off', k1: 'off' }, { 'k1-k2': 'off', k1: 'off' }], 'outOf names the kept'); { const q = M.studentsPlan(k, 'Period 3', L2); eq([q.pairs, q.leaving], [[], []], 'asked once: the next update has no question'); }
      eq([M.classList(k).map(x => x.id), M.classList(k, { slips: true }).length, M.contactEntries(k, ['Ana Ruiz', 'Ben Okafor'], [], { date: '2026-12-05' })], [['k1', 'k1-k2'], 0, { add: [], notOnRoster: [], already: 0, apart: ['Ana Ruiz', 'Ben Okafor'] }], 'the kept are in the list, get no slip, and are not logged in bulk');
      eq([M.clean(plain({ sections: { P: k } })).sections.P.students, M.clean(plain({ sections: { P: k } })).sections.P.cells[a1].k1], [plain(k).students, 'M'], 'a kept student is stored like any other');
      M.removeStudent(k, 'k1'); eq([k.students.length, k.cells[a1]], [3, { 'k1-k2': 'M' }], 'removeStudent takes the student and the marks');
      const t = plain(s); M.setStudents(t, 'Period 3', [{ id: 'k9', name: 'Ana Ruiz' }, { id: 'k2', name: 'Ben Okafor' }], { same: { k1: true } });
      eq([t.students.map(x => x.id), t.cells[a1]], [['k9', 'k2'], { k2: 'M', k9: 'M' }], 'the answer "the same student": the mark is under the new id');
      const u = plain(s); eq(M.studentsPlan(u, 'Period 4', [{ id: null, name: 'Ana Ruiz' }]).pairs.map(x => [x.from, x.kind]), [['Ana Ruiz', 'again']], 'from ANOTHER roster the same name with no id is asked about');
      const y = M.blankSection('P1'); M.setStudents(y, 'P1', ['Tom Ek']); M.setCell(y, M.addAssignment(y, 'W', ''), 's1', 'M');
      eq([M.studentsPlan(y, 'P2', ['Tom Ek']).pairs.length, M.studentsPlan(y, 'P1', ['Tom Ek']).pairs.length], [1, 0], '... two rosters without ids: asked; the same one again: not');
      const v = plain(s); M.setStudents(v, '', ['Ana Ruiz', 'Ben Okafor', 'Cy Lin']); eq(v.students.map(x => x.id), ['k1', 'k2', 'k3'], 'the same names typed in the box are the same students');
      const w = plain(s); eq([M.setStudents(w, 'x', Array.from({ length: 400 }, (_, i) => ({ id: 'q' + i, name: 'N' + i }))).full, JSON.stringify(w) === was], [true, true], 'no room to keep: nothing changes'); }
    M.setStudents(s, 'Period 3', L2, { remove: true, same: { k2: true } });
    eq(s.cells[a1], { k2: 'M' }, 'marks follow the student id; a student removed on the answer takes theirs');
    eq(s.students.map(t => t.name), ['Ben O.', 'New Kid'], 'a renamed student who was ticked keeps the id and the marks');
    // a roster with no ids, loaded again in another order, keeps each student's marks
    const t2 = M.blankSection('x');
    M.setStudents(t2, 'x', ['Ana Ruiz', 'Ben Okafor', 'Cy Lin']);
    const b = M.addAssignment(t2, 'W', '');
    M.setCell(t2, b, t2.students[2].id, 'M');
    M.setStudents(t2, 'x', [{ id: null, name: 'cy  lin' }, { id: null, name: 'Ana Ruiz' }, { id: null, name: 'Dee New' }]);
    eq(t2.students.map(t => t.name), ['cy  lin'.replace(/\s+/g, ' '), 'Ana Ruiz', 'Dee New'], 'names with no id: collapsed spaces');
    eq(M.classList(t2).map(r => r.name), ['cy lin'], 'a name with no id matches the same name already here, whatever its order or spacing');
    ok(new Set(t2.students.map(t => t.id)).size === 3, 'and a new name gets an id of its own'); }

  // rename, remove assignment
  { const { s, a1, a2 } = mk();
    M.setCell(s, a1, 'k1', 'M');
    ok(M.renameAssignment(s, a1, 'Worksheet 4', '2026-12-02') && M.findAssignment(s, a1).title === 'Worksheet 4' && M.findAssignment(s, a1).due === '2026-12-02', 'renameAssignment changes title and due');
    ok(!M.renameAssignment(s, a1, '  ', ''), 'a blank rename is refused');
    ok(M.removeAssignment(s, a1) && !s.cells[a1] && s.assignments.length === 1 && s.assignments[0].id === a2, 'removing an assignment removes its marks');
    const id3 = M.addAssignment(s, 'New', '');
    ok(id3 && id3 !== a2, 'a new assignment id does not collide with a live one'); }

  // clean
  { const dirty = { v: 1, current: 'nope', sections: {
      '  P1 ': { rosterName: 'P1', students: [{ id: 'a', name: ' Ana ' }, { id: 'a', name: 'Dup' }, { id: '', name: 'No id' }],
        assignments: [{ id: 'x', title: 'T', due: 'garbage' }, { id: 'x', title: 'Dup' }],
        cells: { x: { a: 'M', zz: 'M', a2: 'Q' }, gone: { a: 'M' } } } } };
    const c = M.clean(plain(dirty));
    eq(Object.keys(c.sections), ['P1'], 'section names are trimmed');
    eq(c.current, 'P1', 'current falls back to the first section');
    eq(c.sections.P1.students, [{ id: 'a', name: 'Ana' }], 'duplicate, blank-id students dropped');
    eq(c.sections.P1.assignments, [{ id: 'x', title: 'T', due: '' }], 'a bad due date is cleared; a duplicate id is dropped');
    eq(c.sections.P1.cells, { x: { a: 'M' } }, 'marks for unknown students, assignments or letters are dropped');
    eq(M.clean(null), { v: 1, current: '', teacher: '', sections: {} }, 'junk cleans to empty');
    eq(M.clean({ teacher: '  Ms.   Reed ' }).teacher, 'Ms. Reed', 'the teacher name is trimmed'); }

  // CSV grid round trip
  { const { s, a1, a2 } = mk();
    M.setCell(s, a1, 'k1', 'M'); M.setCell(s, a2, 'k1', 'L'); M.setCell(s, a2, 'k3', 'E');
    const rows = M.gridRows(s);
    eq(rows[0], ['Student', 'Missing', 'Late', 'Excused', 'Ch. 4 worksheet', 'Lab report'], 'CSV header row');
    eq(rows[1], ['Due', '', '', '', '2026-12-01', ''], 'CSV due-date row');
    eq(rows[2], ['Ana Ruiz', 1, 1, 0, 'M', 'L'], 'CSV student row with counts');
    const back = M.readGrid(plain(rows));
    eq(back.assignments, [{ title: 'Ch. 4 worksheet', due: '2026-12-01' }, { title: 'Lab report', due: '' }], 'the grid reads back its assignments');
    eq(back.students, ['Ana Ruiz', 'Ben Okafor', 'Cy Lin'], 'and its students');
    eq(back.marks, [['M', 'L'], ['', ''], ['', 'E']], 'and every mark');
    ok(M.readGrid([['x']]) === null, 'something that is not this grid reads as null'); }

  // letter text
  { const t = M.slipText('Ana Ruiz', [{ title: 'Ch. 4 worksheet', due: '2026-12-01' }, { title: 'Lab report', due: '' }], 'Period 3', 'Dec 6', 'Ms. Reed');
    ok(t.startsWith('Subject: Missing work for Ana Ruiz in Period 3\n'), 'the note opens with its subject line');
    ok(t.includes('- Ch. 4 worksheet (due Dec 1)\n- Lab report\n'), 'one line per assignment, a due date only when there is one');
    ok(t.includes('as of Dec 6') && t.trimEnd().endsWith('Ms. Reed'), 'the date and the teacher name are used when given');
    ok(M.slipText('Ana', ['x'], '', '', '').includes('[Teacher Name]'), 'no teacher name leaves 085\'s placeholder'); }

  // the feed into 068
  { const { s, a1, a2 } = mk();
    M.setCell(s, a1, 'k1', 'M'); M.setCell(s, a2, 'k1', 'M'); M.setCell(s, a1, 'k2', 'M'); M.setCell(s, a1, 'k3', 'L');
    const r = M.contactEntries(s, ['ana ruiz', 'Cy Lin', 'Someone Else'], [], { date: '2026-12-06', method: 'Email', initials: 'MR', className: 'Period 3' });
    eq(r.add.map(e => e.student), ['ana ruiz'], 'only names on 068\'s roster are logged, under 068\'s spelling');
    eq(r.notOnRoster, ['Ben Okafor'], 'a missing-work student not on 068\'s roster is reported, not logged');
    const e = r.add[0];
    ok(e.reason === 'Grades / missing work' && e.method === 'Email' && e.date === '2026-12-06' && e.initials === 'MR', 'entry carries 068\'s reason, the chosen method, date and initials');
    ok(e.outcome === 'Missing work in Period 3: Ch. 4 worksheet, Lab report', 'the outcome names the assignments');
    ok(['id', 'student', 'date', 'method', 'reason', 'initials', 'outcome'].every(k => k in e) && Object.keys(e).length === 7, 'entry has exactly 068\'s seven fields');
    const again = M.contactEntries(s, ['ana ruiz'], r.add, { date: '2026-12-06', method: 'Email' });
    eq([again.add.length, again.already], [0, 1], 'logging twice on one day adds nothing');
    ok(M.contactEntries(s, ['ana ruiz'], [], { date: '2026-12-07' }).add.length === 1, 'a new day logs again');
    ok(M.contactEntries(s, ['ana ruiz'], [], { date: '2026-12-06', method: 'Carrier pigeon' }).add[0].method === 'Email', 'an unknown method falls back to Email'); }
  return fails;
}

const real = load(SRC);
failures += suite(real, 'real');

// Mutants: each break must turn at least one check red.
const MUTANTS = [
  ['cycle skips Late', "var next = nextMark(markAt(section, aId, sid));", "var next = nextMark(nextMark(markAt(section, aId, sid)) === 'L' ? 'L' : markAt(section, aId, sid)); if (next === 'L') next = 'E';"],
  ['Late counted as Missing', "return itemsFor(section, sid, 'M'); }", "return itemsFor(section, sid, 'M').concat(itemsFor(section, sid, 'L')); }"],
  ['list keeps students with none', "var min = opts.min == null ? 1 : opts.min;", "var min = opts.min == null ? 0 : opts.min;"],
  ['names with no id are not matched', "if (!id && sameList && q && q.length) id = q.shift();", ""],
  ['no cap on assignments', "section.assignments.length >= LIMITS.assignments) return null;", "false) return null;"],
  ['no cap on students', "if (next.length >= LIMITS.students) return;", ""],
  ['marks survive a removed student', "s.drop.forEach(function (id) { delete row[id]; });", ""],
  ['marks go without an answer', "p.leaving.forEach(function (s) { if (a.remove)", "p.leaving.forEach(function (s) { if (true)"],
  ['another name on the same id is followed', "return norm(t.name) === norm(s.name) ||", "return true ||"],
  ['a kept student is asked about at every update', "else if (s.kept) out.stay.push(s);", ""],
  ['a slip for a kept student', "!(opts.slips && (r.kept", "!(opts.slips && (false"],
  ['a kept student is logged in bulk', "if (kept[r.id]) {", "if (false) {"],
  ['another roster\'s namesake is the same child', "sameList = !roster || roster === section.rosterName", "sameList = true"],
  ['feed ignores 068\'s roster', "if (!theirs) { res.notOnRoster.push(r.name); return; }", "theirs = theirs || r.name;"],
  ['feed ignores existing ids', "if (have[id]) { res.already++; return; }", ""],
  ['wrong reason', "var CONTACT_REASON = 'Grades / missing work';", "var CONTACT_REASON = 'Behavior';"],
  ['csv drops marks', "return isMark(k) ? k : ''; }));", "return ''; }));"],
];
for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from) && !ASK.includes(from)) { console.log('FAIL mutant "' + name + '": its target text is not in mw-core.js or leave-ask.js'); failures++; continue; }
  let threw = false, fails = 0;
  try { fails = suite(load(SRC.replace(from, to), ASK.replace(from, to)), 'mutant'); } catch (e) { threw = true; }
  if (!threw && fails === 0) { console.log('FAIL mutant "' + name + '" survived'); failures++; } else console.log('ok   mutant "' + name + '" is caught');
}

if (failures) { console.log('\n' + failures + ' failure(s)'); process.exit(1); }
console.log('\nall checks passed');
