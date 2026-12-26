// _snapshot-rule.mjs — whose record is it: the rule table in the header of _shared/student-snapshot.js, row by row, and the
// rule as a property over random worlds that know the truth. Part of snapshot-readers.test.mjs; not run by itself.
// The worlds are built with the tools' own code (roster.js, alc-core.js, mw-core.js, contact-log.js) and the operations 006
// has: Merge, Duplicate, remove and add, a row typed over, a row or the text list renamed, a CSV import with Replace or Add, the
// Name Picker, a preferred name, archive and restore (student, class), delete, move, a device import, 068's Load and Save.
//   (a) no counted record is another child's, but for the header's LIMITS (each one is recognised by what is stored);
//   (b) a record of this child's is counted, or held, or nothing stored links it to them (found by a walk written here);
//   (c) nothing on the paper says or implies that nothing exists.
// Every name here is invented.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export const rngOf = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const TODAY = '2026-12-25';
const isoAdd = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const norm = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
const words = s => norm(s).split(/[\s.,;]+/).filter(Boolean).sort().join('|');

/* ---------- the rule table, row by row ---------- */
export function tableCases({ SS, ok, eq }) {
  const R = SS.readers, NOTHING = SS.NOTHING;
  const rec = (id, name, preferred = '') => ({ id, name, preferred, say: '' });
  const mach = (map, extra = {}) => ({
    np_rosters: Object.fromEntries(Object.entries(map).map(([r, l]) => [r, l.map(x => x.name)])),
    crh_students_v1: { version: 1, rosters: Object.fromEntries(Object.entries(map).map(([r, l]) => [r, { meta: {}, students: l, orphans: [] }])) }, ...extra });
  const alc = secs => ({ alc_v1: { v: 1, data: { v: 1, current: '', sections: Object.fromEntries(Object.entries(secs).map(([k, [rosterName, students, marks]]) => [k, { rosterName, students: students.map(([id, name]) => ({ id, name })),
    days: marks.reduce((d, [date, id, m]) => { (d[date] = d[date] || { a: {}, l: {} }).a[id] = m || 'A'; return d; }, {}) }])) } } });
  const mwt = secs => ({ mwt_v1: { v: 1, data: { v: 1, current: '', sections: Object.fromEntries(Object.entries(secs).map(([k, [rosterName, students, marks]]) => [k, { rosterName, students: students.map(([id, name]) => ({ id, name })),
    assignments: marks.map(([due, , , title], i) => ({ id: 'a' + i, title: title || 'T' + i, due })), cells: Object.fromEntries(marks.map(([, id, m], i) => ['a' + i, { [id]: m || 'M' }])) }])) } } });
  const pcl = (rows, ids) => ({ pcl_entries_v1: rows.map(([student, date, id], i) => ({ id: id || 'e' + i, student, date, method: 'Email', reason: 'Other', initials: '', outcome: 'o' + i })), ...(ids ? { pcl_idnames_v1: { roster: 'P1', ids } } : {}) });
  const ctx = (o, range = null, more = {}) => ({ read: k => (Object.prototype.hasOwnProperty.call(o, k) ? JSON.parse(JSON.stringify(o[k])) : null), today: TODAY, range, ...more });
  const D30 = SS.rangeFor('30d', TODAY);
  const TOM = { id: 'idtom', name: 'Tom Ek', preferred: '', rosterName: 'P1' }, D = '2026-12-02', FAR = '2026-03-02';
  const P1 = [rec('idtom', 'Tom Ek'), rec('idbea', 'Bea Lund')];
  const A = (o, w = TOM, r) => R.attendance(ctx(o, r), w), M = (o, w = TOM, r) => R.missing(ctx(o, r), w), C = (o, w = TOM, r, more) => R.contacts(ctx(o, r, more), w);
  const st = x => [x.matchedBy, x.rows.length, x.heldCount];          // how, how many, how many held
  const COUNT = ['id', 1, 0], NAME = ['name', 1, 0], HELD = [null, 0, 1], NONE = [null, 0, 0];
  const both = (secs, w, want, msg, map = { P1 }, extra = {}, r = null) => {   // 123 and 124 follow one rule
    const o = { ...mach(map), ...extra };
    eq(st(A({ ...o, ...alc(secs) }, w, r)), want, '123: ' + msg); eq(st(M({ ...o, ...mwt(secs) }, w, r)), want, '124: ' + msg);
  };
  const tom = id => [id, 'Tom Ek'];

  // his id, his name beside it: counted, in any section
  both({ P1: ['P1', [tom('idtom')], [[D, 'idtom']]] }, TOM, COUNT, 'his id with his name is counted');
  both({ X: ['P9', [['idtom', ' tom  EK ']], [[D, 'idtom']]] }, TOM, COUNT, 'in a list of any class; case and spaces do not matter');
  both({ X: ['P1', [['idtom', 'Tommy Ek']], [[D, 'idtom']]] }, { ...TOM, preferred: 'Tommy Ek' }, COUNT, 'the preferred name is his name too');
  both({ X: ['P1', [['idtom', 'Tommy Ek']], [[D, 'idtom']]] }, TOM, HELD, 'a name that is neither his full nor his preferred name');
  both({ X: ['P1', [['idtom', 'Tóm Ek']], [[D, 'idtom']]] }, TOM, HELD, 'accents matter');
  both({ X: ['P1', [['idtom', 'Ek, Tom']], [[D, 'idtom']]] }, TOM, HELD, 'his id with the name in the other order: held until the list has the new spelling');
  // a typed name
  both({ P1: ['P1', [tom('n:tom ek')], [[D, 'n:tom ek']]] }, TOM, NAME, 'a typed name in a list of his own class, his alone, is counted by name');
  both({ P1: ['P1', [tom('s3')], [[D, 's3']]] }, TOM, NAME, 'the same under 124\'s own s3');
  both({ P1: ['P1', [['s3', 'Tommy Ek']], [[D, 's3']]] }, { ...TOM, preferred: 'Tommy Ek' }, NAME, 'the same under his preferred name');
  both({ P1: ['P1', [tom('n:tom ek')], [[D, 'n:tom ek']]] }, { ...TOM, id: '' }, NAME, 'a roster with no ids finds him by name', { P1: [{ name: 'Tom Ek' }] });
  both({ P1: ['', [tom('s3')], [[D, 's3']]] }, TOM, HELD, 'a typed name in a list of no class is held');
  both({ P2: ['P2', [tom('s3')], [[D, 's3']]] }, TOM, HELD, 'a typed name in a list of another class is held');
  // ... and who else has the name: every place a second child can stand
  const typed = { P1: ['P1', [tom('n:tom ek')], [[D, 'n:tom ek']]] }, other = rec('idoth', 'Tom Ek');
  [['on another class', { P1, P2: [other] }], ['on another class in the other word order', { P1, P2: [rec('idoth', 'Ek, Tom')] }], ['on another class as a preferred name', { P1, P2: [rec('idoth', 'Thomas Moe', 'Tom Ek')] }],
    ['twice on his own class', { P1: [...P1, other] }]]
    .forEach(([msg, map]) => both(typed, TOM, HELD, 'a typed name is held when the name is ' + msg, map));
  [['twice on his class, one of them with no record yet', { np_rosters: { P1: ['Tom Ek', 'Bea Lund', 'Ek, Tom'] } }], ['on a class with no ids yet', { np_rosters: { P1: ['Tom Ek', 'Bea Lund'], P2: ['Tom Ek'] } }],
    ['on the record of a class that is gone', { crh_students_v1: { version: 1, rosters: { P1: { students: P1, orphans: [] }, Gone: { students: [other], orphans: [] } } } }],
    ['on an orphan record of his class', { crh_students_v1: { version: 1, rosters: { P1: { students: P1, orphans: [other] } } } }],
    ['on a student archived from the class', { crh_archived_students: { P1: ['Tom Ek'] } }],
    ['on an archived class', { crh_archive_v1: { version: 1, rosters: [{ name: 'Old', names: ['Tom Ek'], students: [other] }], years: [] } }],
    ['on a class of an archived year', { crh_archive_v1: { version: 1, rosters: [], years: [{ label: '2025', rosters: [{ name: 'Old', names: ['Tom Ek'], students: [] }] }] } }],
    ['under another id in the contact list', { pcl_idnames_v1: { roster: 'P1', ids: { idoth: 'Tom Ek' } } }]]
    .forEach(([msg, extra]) => { both(typed, TOM, HELD, 'a typed name is held when the name is ' + msg, { P1 }, extra); eq(st(C({ ...mach({ P1 }), ...pcl([['Tom Ek', D]]), ...extra })), HELD, '068: an entry is held when the name is ' + msg); });
  both({ ...typed, X: ['P7', [tom('s9')], []] }, TOM, HELD, 'a typed name is held when a list of another class has it too');
  both({ P1: ['P1', [tom('n:tom ek'), tom('n:tom ek2')], [[D, 'n:tom ek']]] }, TOM, HELD, 'a typed name that stands twice in the list is held');
  // the same id in two classes is one child
  both(typed, TOM, NAME, 'his own id on another class is no second child', { P1, P2: [rec('idtom', 'Tom Ek')] });
  both(typed, TOM, NAME, 'another child whose name differs is no second child', { P1, P2: [rec('idoth', 'Tom Ekman')] });
  // his name under another id, his id with another name, an old name: held
  both({ P1: ['P1', [tom('idold')], [[D, 'idold']]] }, TOM, HELD, 'his name under another id (a class made again)');
  both({ P1: ['P1', [tom('idtom')], [[D, 'idtom']]], P2: ['P2', [tom('idoth')], [[D, 'idoth']]] }, TOM, ['id', 1, 1], 'a namesake beside his own: his is counted, the other held', { P1, P2: [other] });
  const five = 'Ann Bo,Cy Dee,Ed Fay,Gil Hu,Ivy Joe,Kim Li'.split(','), copy = p => [rec(p + 't', 'Tom Ek'), ...five.map((n, i) => rec(p + i, n))];
  both({ P1: ['P1', [tom('At')], [[D, 'At']]], 'P1 (copy)': ['P1 (copy)', [tom('Bt')], [[D, 'Bt']]] }, { ...TOM, id: 'At' }, ['id', 1, 1], 'two classes with the same names prove nothing: the copy\'s marks are held', { P1: copy('A'), 'P1 (copy)': copy('B') });
  const NIA = { id: 'idtom', name: 'Nia Cole', preferred: '', rosterName: 'P1' }, over = [rec('idtom', 'Nia Cole'), rec('idbea', 'Bea Lund')];
  both({ P1: ['P1', [tom('idtom')], [[D, 'idtom']]] }, NIA, HELD, 'a row typed over: the marks under the old name are held', { P1: over });
  both({ P1: ['P1', [tom('n:tom ek')], [[D, 'n:tom ek']]] }, NIA, HELD, 'an old name that the contact list ties to his id is held', { P1: over }, { pcl_idnames_v1: { roster: 'P1', ids: { idtom: 'Tom Ek' } } });
  both({ P1: ['P1', [tom('idtom')], [[D, 'idtom']]] }, { id: 'idcopy', name: 'Nia Cole', preferred: '', rosterName: 'P1 (copy)' }, HELD, 'an old name in a list, whose id 006 knows under his name today', { P1: over, 'P1 (copy)': [rec('idcopy', 'Nia Cole')] });
  both({ P1: ['P1', [['n:ek, tom', 'Ek, Tom']], [[D, 'n:ek, tom']]] }, TOM, HELD, 'a typed name in the other order is held');
  both({ P1: ['P1', [tom('idtom'), ['idtom', 'Bo Tran']], [[D, 'idtom']]] }, TOM, HELD, 'one id on two names is held');
  both({ P1: ['P1', [['idbea', 'Bea Lund']], [[D, 'idtom']]] }, TOM, HELD, 'marks under his id when the list no longer has him are held');
  both({ P2: ['P2', [['idoth', 'Zed Ox']], [[D, 'idoth']]] }, NIA, HELD, 'followed to the end: the list ties his id to a name, 006 the name to an id, the list has marks under that id', { P1: over, P2: [rec('idoth', 'Tom Ek')] }, { pcl_idnames_v1: { roster: 'P1', ids: { idtom: 'Tom Ek' } } });
  {
    const m = A({ ...mach({ P1 }), ...alc({ P1: ['P1', [tom('idtom')], [[D, 'idtom']]], Lunch: ['P1', [tom('idtom')], [['2026-12-03', 'idtom', 'T']]] }) });
    eq([m.summary.map(x => x[0]), m.rows, m.sectionCount], [['P1: Absent', 'P1: Tardy', 'P1: Excused', 'P1: Days marked', 'Lunch: Absent', 'Lunch: Tardy', 'Lunch: Excused', 'Lunch: Days marked'], [['2026-12-03', 'Tardy', 'Lunch'], [D, 'Absent', 'P1']], 2], '123: two lists by id are labelled by section, never added together');
  }
  // dates
  both({ P1: ['P1', [tom('idold')], [[FAR, 'idold']]] }, TOM, NONE, 'what is outside the dates is not held', { P1 }, {}, D30);
  eq(st(M({ ...mach({ P1 }), ...mwt({ P1: ['P1', [tom('idold')], [['', 'idold']]] }) }, TOM, D30)), HELD, '124: an undated item is held under any range');
  // nothing in common
  both({ P1: ['P1', [['idbea', 'Bea Lund']], [[D, 'idbea']]] }, TOM, NONE, 'another child of the class is nobody\'s business');
  eq(A({ ...mach({ P1 }), ...alc({ P1: ['P1', [['idbea', 'Bea Lund']], [[D, 'idbea']]] }) }).leftNote, '', 'a child who is on the roster is not a name left behind');

  // 068
  const o = (rows, ids, map = { P1 }, extra = {}) => ({ ...mach(map), ...pcl(rows, ids), ...extra }), mw = (id, cls = 'P1') => `mwt-2026-12-10-${cls}-${id}`;
  eq(st(C(o([['Tom Ek', D]], { idtom: 'Tom Ek' }))), COUNT, '068: an entry with his name, the map ties the name to his id');
  eq(st(C(o([['tom  ek', D]]))), NAME, '068: no map: by name');
  eq(st(C(o([['Tommy Ek', D]]), { ...TOM, preferred: 'Tommy Ek' })), NAME, '068: under his preferred name');
  eq(st(C(o([['Sam', D]]), { ...TOM, preferred: 'Sam' })), NAME, '068: a preferred first name, his alone');
  eq(st(C(o([['Sam', D]], null, { P1: [rec('idtom', 'Tom Ek', 'Sam'), rec('idbea', 'Bea Lund', 'Sam')] }), { ...TOM, preferred: 'Sam' })), HELD, '068: a preferred first name two children have');
  eq(st(C(o([['Tom Ek', D]], { idtom: 'Tom Ek' }, { P1, P2: [other] }))), HELD, '068: a namesake: the entry names no class, so it is held');
  eq(st(C(o([['Tom Ek', D, mw('idtom')]], null, { P1, P2: [other] }))), COUNT, '068: an entry that carries his id is his, namesake or not');
  eq(st(C(o([['Tom Ek', D, mw('idtom', 'Block A-B')]], null, { P1, P2: [other] }))), COUNT, '068: the id is what follows the last dash');
  eq(st(C(o([['Tom Ek', D, mw('idoth')]]))), HELD, '068: his name on an entry that carries another id');
  eq(st(C(o([['Tom Ek', D, mw('s4')]]))), NAME, '068: an id that is only a typed name\'s is no id');
  eq(st(C(o([['Bea Lund', D, mw('idtom')]]))), HELD, '068: an entry of his given to another student is held');
  eq(st(C(o([['Bea Lund', FAR, mw('idtom')]]), TOM, D30)), NONE, '068: ... and is neither when it is outside the dates');
  eq(st(C(o([['Tom Ek', D]], { idtom: 'Tom Ek' }, { P1: over }), NIA)), HELD, '068: a row typed over: the entries under the old name are held');
  eq(st(C(o([['Ek, Tom', D]]))), HELD, '068: the name in the other order is held');
  eq(st(C(o([['Tom Ek', '']]), TOM, D30)), NAME, '068: an undated entry is in any range');
  eq(st(C(o([['Tom Ek', FAR]]), TOM, D30)), NONE, '068: an entry outside the dates is not counted');

  // 006's 'Show them anyway'
  let c = C(o([['Tom Ek', D], ['Tom Ek', D, mw('idoth')]], null, { P1, P2: [other] }));
  eq([c.heldCount, c.canShow, !!c.heldShown, c.rows.length], [2, 1, false, 0], 'show anyway: two held, one of them can be shown');
  c = C(o([['Tom Ek', D], ['Tom Ek', D, mw('idoth')]], null, { P1, P2: [other] }), TOM, null, { showHeld: true });
  eq([c.heldShown, c.rows.length, c.matchedBy, c.heldCount, c.keptNote], [true, 1, 'name', 2, '2 entries for Tom Ek in the contact log, which names no class, may be about another student. 1 entry logged for another student of the name is not shown.'], 'show anyway: an entry tied to another student is never shown; what was held is still held');
  eq(C(o([['Tom Ek', D]], null, { P1, P2: [other] }), TOM, null, { showHeld: 'yes' }).rows.length, 0, 'show anyway: only the boolean true');
  eq(!!C(o([['Tom Ek', D]]), TOM, null, { showHeld: true }).heldShown, false, 'show anyway: nothing held, nothing changed');

  // the teacher's sentences
  const Aa = (secs, w, map = { P1 }, extra = {}) => A({ ...mach(map), ...extra, ...alc(secs) }, w), Mm = (secs, w, map = { P1 }) => M({ ...mach(map), ...mwt(secs) }, w);
  let r = Aa({ P1: ['P1', [tom('idtom')], [[D, 'idtom'], ['2026-12-03', 'idtom', 'T']]] }, NIA, { P1: over });
  eq(r.keptNote, '2 marks for Tom Ek under P1 are not counted here: they may be another student\u2019s. If Tom Ek is an earlier name of this student, open Attendance, choose P1 and press "Update from roster".', 'words: his id with another name, in his own class: what to press');
  r = Mm({ G1: ['P1', [tom('idtom')], [[D, 'idtom']]] }, NIA, { P1: over });
  eq(r.keptNote, '1 entry for Tom Ek under G1 is not counted here: it may be another student\u2019s. If Tom Ek is an earlier name of this student, open Missing work, choose G1, then its roster, and press "Use this roster".', 'words: the same in 124');
  eq([r.note, C(o([['Tom Ek', D]], null, { P1, P2: [other] })).note, Aa({}, TOM).note], ['', '', NOTHING], 'words: "nothing was found" never stands beside something held');
  ok(!/press/.test(Mm({ G1: ['P1', [tom('idtom'), ['s2', 'Bea Lund']], [[D, 'idtom']]] }, NIA, { P1: over }).keptNote), 'words: not in a 124 list with typed names: its update would delete their marks');
  r = Aa({ P1: ['P1', [tom('idold')], [[D, 'idold']]] }, TOM);
  ok(/If they are this student\u2019s, open Attendance, choose P1 and press "Update from roster"\.$/.test(r.keptNote), 'words: his name under an id the class no longer has: 123\'s update moves the marks');
  ok(!/press/.test(Mm({ P1: ['P1', [tom('idold')], [[D, 'idold']]] }, TOM).keptNote), 'words: 124\'s update would delete them: no such advice');
  ok(!/press/.test(Aa({ P2: ['P2', [tom('idoth')], [[D, 'idoth']]] }, TOM, { P1, P2: [other] }).keptNote), 'words: a list of another class: nothing to press');
  ok(!/press/.test(Aa({ P1: ['P1', [tom('idtom'), tom('idold')], [[D, 'idold']]] }, TOM).keptNote), 'words: he is in the list already: the update would delete the other marks');
  ok(!/press/.test(Aa({ P1: ['P1', [['idtom', 'Tommy Ek'], tom('idold')], [[D, 'idold']]] }, { ...TOM, preferred: 'Tommy Ek' }).keptNote), 'words: ... also when his own line has the preferred name');
  ok(!/press/.test(Aa({ P1: ['P1', [tom('idold'), tom('idold2')], [[D, 'idold']]] }, TOM).keptNote), 'words: two of the name: the update moves neither');
  r = Aa({ P1: ['P1', [tom('n:tom ek')], [[D, 'n:tom ek']]] }, NIA, { P1: over }, { pcl_idnames_v1: { roster: 'P1', ids: { idtom: 'Tom Ek' } } });
  ok(/do not update the list yet: it would delete the marks\. Type Tom Ek over the name on this roster and save, open Attendance/.test(r.keptNote), 'words: an old typed name: the way that keeps the marks');
  c = C(o([['Tom Ek', D]], { idtom: 'Tom Ek' }, { P1: over }), NIA);
  eq(c.keptNote, '1 entry for Tom Ek in the contact log, which names no class, is not counted here: it may be about another student. If Tom Ek is an earlier name of this student, open Family contacts, press "Load from Name Picker", choose P1 and press "Save roster".', 'words: 068: what moves the entries');
  ok(!/press/.test(C(o([['Tom Ek', D]], { idtom: 'Tom Ek' }, { P1: over, P2: [other] }), NIA).keptNote), 'words: 068: not when another child has that name: it would move theirs too');
  eq([r.noteTeacherOnly, r.ambiguous, c.noteTeacherOnly, A(mach({ P1 })).noteTeacherOnly], [true, true, true, false], 'words: a sentence that names somebody is the teacher\'s only');
  const LONG = 'Seventh Grade Integrated Science and Engineering, B day';
  r = Aa({ [LONG]: [LONG, [tom('idtom')], [[D, 'idtom']]] }, { ...TOM, rosterName: LONG }, { [LONG]: P1 });
  eq([r.heldCount, r.keptNote, r.rows.length, r.rows[0][2].length], [0, '', 1, 41], 'a class name over 40 letters is cut for the page and never compared cut');

  ok(/press "Update from roster"/.test(Aa({ [LONG]: [LONG, [tom('idold')], [[D, 'idold']]] }, { ...TOM, rosterName: LONG }, { [LONG]: P1 }).keptNote), 'a class name over 40 letters is his own class still');

  // a name left in the list of his class (rule 4): a note, not held
  const THOM = { id: 'idnew', name: 'Thomas Ekman', preferred: '', rosterName: 'P1' }, now = [rec('idnew', 'Thomas Ekman'), rec('idbea', 'Bea Lund')], list = [tom('idtom'), ['idbea', 'Bea Lund']];
  r = Aa({ P1: ['P1', list, [[D, 'idtom'], [D, 'idbea']]] }, THOM, { P1: now });
  eq(st(r).concat(r.note, r.noteTeacherOnly), [null, 0, 0, NOTHING, true], 'left: not held');
  eq(r.leftNote, 'The attendance list of P1 still has Tom Ek, who is not on the roster. If that is this student, do not update the list yet: it would delete the marks. Type Tom Ek over the name on this roster and save, open Attendance, choose P1 and press "Update from roster", then put the name back, save, and update the list once more.', 'left: the words');
  r = Mm({ P1: ['P1', list, [[D, 'idtom']]] }, THOM, { P1: now });
  eq([r.heldCount, r.leftNote], [0, 'The missing work list of P1 still has Tom Ek, who is not on the roster. If that is this student, look there: the marks are not counted here.'], 'left: 124');
  eq(Aa({ P1: ['P1', list, [[D, 'idbea']]] }, THOM, { P1: now }).leftNote, '', 'left: a name with no mark is not worth a note');
  eq(Aa({ P1: ['P1', [['n:bea lund', 'Bea Lund']], [[D, 'n:bea lund']]] }, THOM, { P1: now }).leftNote, '', 'left: a typed name that is on the roster is not left behind');
  eq(Aa({ P1: ['P1', list.concat([['idnew', 'Thomas Ekman']]), [[D, 'idtom']]] }, THOM, { P1: now }).leftNote, '', 'left: he is in the list himself');
  eq(Aa({ P1: ['P1', list, [[D, 'idtom']]] }, THOM, { P1: now, P2: [rec('idtom', 'Tom Ek')] }).leftNote, '', 'left: a child who moved to another class is known');
  eq(Aa({ P2: ['P2', list, [[D, 'idtom']]] }, THOM, { P1: now }).leftNote, '', 'left: only his own class\'s list');
}

/* ---------- random worlds ---------- */
let SCRIPTS = null;
function machine(SITE) {
  SCRIPTS = SCRIPTS || ['_shared/roster.js', '_shared/store.js', '_shared/contact-log.js', 'Tools/attendance-lunch-count/alc-core.js', 'Tools/missing-work-tracker/mw-core.js']
    .map(f => new vm.Script(fs.readFileSync(path.join(SITE, f), 'utf8'), { filename: f }));
  const mem = new Map(), ls = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const c = { localStorage: ls, console, setTimeout, clearTimeout, addEventListener() {} };
  c.window = c; c.globalThis = c; vm.createContext(c); SCRIPTS.forEach(s => s.runInContext(c));
  return { R: c.Roster, A: c.AttendanceCore, M: c.MissingWork, get: (k, d) => (mem.has(k) ? JSON.parse(mem.get(k)) : d), put: (k, v) => mem.set(k, JSON.stringify(v)) };
}
const POOL = ['Tom Ek', 'Ana Ruiz', 'José Díaz', 'Mia Chen', 'Bo Tran', 'Ada Byron', 'Omar Haddad', 'Priya Nair'];

/* One world: 006's operations and the tools' in a random order. Every mark, item and entry carries a tag; `truth` says whose it is. */
export function makeWorld(seed, SITE) {
  const r = rngOf(seed), pick = a => a[Math.floor(r() * a.length)], w = machine(SITE), { R, A, M } = w;
  const cls = {}, truth = {}, log = [], rows = {};        // rows['123|sec'] = { id: kid }: whom a line of a list stands for
  let kid = 0, tag = 0, nn = 0;
  const has = (n, name) => cls[n].some(x => words(x.name) === words(name)), fresh = () => 'Rena ' + ['Quill', 'Voss', 'Ito'][nn % 3] + (++nn);
  const recs = f => { const db = w.get('crh_students_v1', { version: 1, rosters: {} }), v = f(db.rosters); w.put('crh_students_v1', db); return v; };
  const save = n => { R.setRoster(n, cls[n].map(x => x.name)); R.syncRecords(n, cls[n].map(x => x.name)); };
  const recOf = (n, name) => rs => (rs[n] ? rs[n].students : []).find(x => norm(x.name) === norm(name));
  const alc = f => { const d = w.get('alc_v1', null), doc = d ? d.data : A.blank(), v = f(doc); w.put('alc_v1', { v: 1, data: doc }); return v; };
  const mwt = f => { const d = w.get('mwt_v1', null), doc = M.clean(d ? d.data : null), v = f(doc); w.put('mwt_v1', { v: 1, data: M.clean(doc) }); return v; };
  const reg = (key, students, n) => { const was = rows[key] || {}, now = {}; students.forEach(s => { const x = (cls[n] || []).find(y => norm(y.name) === norm(s.name)); now[s.id] = x ? x.k : was[s.id]; }); rows[key] = now; };
  const day = () => isoAdd('2026-07-01', ++tag);
  const alcList = n => R.getStudents(n).map(s => ({ id: s.id || 'n:' + norm(s.name), name: s.name }));
  const load068 = n => { const m = w.get('pcl_idnames_v1', { roster: '', ids: {} }); let ro = w.get('pcl_roster_v1', []); const en = w.get('pcl_entries_v1', []);
    m.roster = n; const t = R.trackRenames(n, R.getRoster(n), m.ids); m.ids = t.idNames;
    t.renames.forEach(q => { en.forEach(e => { if (e.student === q.from) e.student = q.to; }); });
    ro = R.getRoster(n).slice(); w.put('pcl_idnames_v1', m); w.put('pcl_roster_v1', ro); w.put('pcl_entries_v1', en); };
  for (const n of ['P1', 'P2', 'P3'].slice(0, 2 + Math.floor(r() * 2))) {
    cls[n] = []; const k = 3 + Math.floor(r() * 5);
    for (let i = 0; i < k; i++) { const x = pick(POOL); if (!has(n, x)) cls[n].push({ name: x, k: ++kid }); }
    if (r() < 0.8) save(n); else R.setRoster(n, cls[n].map(x => x.name));
  }
  const OPS = {
    add123(n) { alc(d => { if (d.sections[n]) return; const s = A.blankSection(n); A.syncStudents(s, alcList(n)); if (s.students.length) { d.sections[n] = s; reg('123|' + n, s.students, n); } }); },
    sync123(n) { alc(d => { const s = d.sections[n]; if (s) { A.syncStudents(s, alcList(n)); reg('123|' + n, s.students, n); } }); },
    load124(n) { mwt(d => { M.addSection(d, 'G' + n, ''); const s = d.sections['G' + n]; M.setStudents(s, n, R.getStudents(n).map(x => ({ id: x.id, name: x.name }))); reg('124|G' + n, s.students, n); }); },
    type124(n) { mwt(d => { M.addSection(d, 'T' + n, ''); const s = d.sections['T' + n]; M.setStudents(s, r() < 0.5 ? n : '', cls[n].map(x => ({ id: null, name: x.name }))); reg('124|T' + n, s.students, n); }); },
    mark() { alc(d => { const k = pick(Object.keys(d.sections)); if (!k) return; const x = pick(d.sections[k].students); if (!x || !rows['123|' + k][x.id]) return; const t = day(); A.setMark(d.sections[k], t, x.id, pick(['A', 'T', 'E'])); truth[t] = rows['123|' + k][x.id]; log.push(t); }); },
    miss() { mwt(d => { const k = pick(Object.keys(d.sections)); if (!k) return; const x = pick(d.sections[k].students); if (!x || !rows['124|' + k][x.id]) return; const t = day(), a = M.addAssignment(d.sections[k], 'w' + t, t); if (a) { M.setCell(d.sections[k], a, x.id, 'M'); truth['w' + t] = rows['124|' + k][x.id]; } }); },
    load068(n) { load068(n); },
    log068(n) { const x = pick(cls[n]); if (!x || !w.get('pcl_roster_v1', []).includes(x.name)) return; const t = day(); w.put('pcl_entries_v1', w.get('pcl_entries_v1', []).concat([{ id: 'e' + t, student: x.name, date: t, method: 'Email', reason: 'c' + t, initials: '', outcome: 'o' }])); truth['c' + t] = x.k; },
    feed() { mwt(d => { const k = pick(Object.keys(d.sections)); if (!k) return; const t = day(), en = w.get('pcl_entries_v1', []), res = M.contactEntries(d.sections[k], w.get('pcl_roster_v1', []), en, { date: t, method: 'Email', className: k });
      res.add.forEach((e, i) => { const sid = e.id.slice(e.id.lastIndexOf('-') + 1); e.reason = 'c' + t + '#' + i; truth[e.reason] = rows['124|' + k][sid]; }); w.put('pcl_entries_v1', en.concat(res.add)); }); },
    edit068(n) { const en = w.get('pcl_entries_v1', []), e = pick(en), x = pick(cls[n]); if (!e || !x || !w.get('pcl_roster_v1', []).includes(x.name)) return; e.student = x.name; truth[e.reason] = x.k; w.put('pcl_entries_v1', en); },
    merge(n) { const q = pick(Object.keys(cls).filter(y => y !== n)); if (!q) return; cls[q].forEach(x => { if (!has(n, x.name)) cls[n].push({ ...x }); }); save(n); },
    duplicate(n) { const q = n + ' (copy)'; if (cls[q]) return; save(n); cls[q] = cls[n].map(x => ({ ...x })); R.setRoster(q, cls[q].map(x => x.name)); recs(rs => { rs[q] = { meta: {}, orphans: [], students: rs[n].students.map(x => ({ ...x, id: R.newId() })) }; }); },
    leave(n) { const x = pick(cls[n]); if (!x) return; save(n); cls[n] = cls[n].filter(y => y !== x); save(n); if (r() < 0.5) { cls[n].push({ name: x.name, k: ++kid }); save(n); } },
    typeOver(n) { const x = pick(cls[n]); if (!x) return; save(n); const nw = r() < 0.5 ? fresh() : pick(POOL); if (has(n, nw)) return; recs(rs => { recOf(n, x.name)(rs).name = nw; }); x.name = nw; x.k = ++kid; save(n); },
    rowRename(n) { const x = pick(cls[n]); if (!x) return; save(n); const nw = fresh(); recs(rs => { recOf(n, x.name)(rs).name = nw; }); x.name = nw; save(n); },
    textRename(n) { const x = pick(cls[n]); if (!x) return; save(n); x.name = r() < 0.4 ? x.name.split(' ').reverse().join(', ') : fresh(); save(n); },
    csvReplace(n) { save(n); cls[n] = cls[n].filter(() => r() < 0.8).map(x => ({ ...x, name: r() < 0.3 && !/,/.test(x.name) ? x.name.split(' ').reverse().join(', ') : x.name })); const x = pick(POOL); if (!has(n, x)) cls[n].push({ name: x, k: ++kid }); save(n); },
    csvAdd(n) { const x = pick(POOL); if (!has(n, x)) { cls[n].push({ name: x, k: ++kid }); save(n); } },
    picker(n) { if (r() < 0.5) cls[n] = cls[n].filter(() => r() < 0.8); else { const x = pick(POOL); if (!has(n, x)) cls[n].push({ name: x, k: ++kid }); } R.setRoster(n, cls[n].map(x => x.name)); },
    preferred(n) { const x = pick(cls[n]); if (!x || !x.name.includes(' ')) return; save(n); const p = pick(['Nick ' + x.name.split(' ').pop(), 'Sam']); recs(rs => { recOf(n, x.name)(rs).preferred = p; }); const q = pick(Object.keys(cls)); if (q !== n && !has(q, p) && r() < 0.5) { cls[q].push({ name: p, k: x.k }); save(q); } },
    also(n) { const q = pick(Object.keys(cls).filter(y => y !== n)), x = pick(cls[n]); if (q && x && !has(q, x.name)) { cls[q].push({ ...x }); save(q); } },
    archiveStudent(n) { const x = pick(cls[n]); if (!x) return; save(n); const a = w.get('crh_archived_students', {}); cls[n] = cls[n].filter(y => y !== x); recs(rs => { rs[n].students = rs[n].students.filter(y => norm(y.name) !== norm(x.name)); }); R.setRoster(n, cls[n].map(y => y.name));
      if (r() < 0.5) { cls[n].push(x); recs(rs => { rs[n].students.push({ id: R.newId(), name: x.name, preferred: '', say: '' }); }); R.setRoster(n, cls[n].map(y => y.name)); } else { a[n] = (a[n] || []).concat([x.name]); w.put('crh_archived_students', a); } },
    deleteClass(n) { if (Object.keys(cls).length < 2) return; R.removeRoster(n); recs(rs => { delete rs[n]; }); delete cls[n]; },
    deleteInPicker(n) { if (Object.keys(cls).length < 2) return; R.removeRoster(n); delete cls[n]; },
    archiveClass(n) { if (Object.keys(cls).length < 2) return; save(n); const snap = { name: n, names: cls[n].map(x => x.name), students: recs(rs => rs[n].students), archivedStudents: [] };
      if (r() < 0.5) { R.setRoster(n + ' (2)', snap.names); recs(rs => { rs[n + ' (2)'] = { meta: {}, students: snap.students, orphans: [] }; }); cls[n + ' (2)'] = cls[n].map(x => ({ ...x })); return; }    // a device import, or a restore beside it
      const db = w.get('crh_archive_v1', { version: 1, rosters: [], years: [] }); db.rosters.unshift(snap); w.put('crh_archive_v1', db); R.removeRoster(n); recs(rs => { delete rs[n]; }); delete cls[n]; },
    move(n) { const q = pick(Object.keys(cls).filter(y => y !== n)), x = pick(cls[n]); if (!q || !x || has(q, x.name)) return; save(n); save(q); recs(rs => { const m = recOf(n, x.name)(rs); rs[q].students.push(m); rs[n].students = rs[n].students.filter(y => y !== m); }); cls[n] = cls[n].filter(y => y !== x); cls[q].push(x); [n, q].forEach(y => R.setRoster(y, cls[y].map(z => z.name))); },
    renameClass(n) { const q = n + 'r'; if (cls[q]) return; R.renameRoster(n, q); recs(rs => { if (rs[n]) { rs[q] = rs[n]; delete rs[n]; } }); cls[q] = cls[n]; delete cls[n]; }
  };
  const TOOL = ['add123', 'add123', 'sync123', 'load124', 'load124', 'type124', 'mark', 'mark', 'mark', 'mark', 'miss', 'miss', 'miss', 'load068', 'load068', 'log068', 'log068', 'log068', 'feed', 'edit068'], HUB = Object.keys(OPS).filter(k => TOOL.indexOf(k) < 0);
  const steps = 14 + Math.floor(r() * 22), used = {};
  for (let i = 0; i < steps; i++) { const op = r() < 0.72 ? pick(TOOL) : pick(HUB), n = pick(Object.keys(cls)); log.push(op + ' ' + n); used[op] = 1; OPS[op](n); }
  return { ...w, cls, truth, log, used, save };
}

/* What the stores tie to an id and its names, walked over pairs read straight from the stored text (apart from the module's own). */
export function pairsOf(w) {
  const pairs = [], real = i => typeof i === 'string' && i && !/^n:/.test(i) && !/^s\d{1,6}$/.test(i), push = (i, n) => { if (real(i) && n) pairs.push(['#' + i, words(n)]); };
  const rs = w.get('crh_students_v1', { rosters: {} }).rosters; Object.values(rs).forEach(e => e.students.concat(e.orphans).forEach(x => push(x.id, x.name)));
  w.get('crh_archive_v1', { rosters: [] }).rosters.forEach(s => s.students.forEach(x => push(x.id, x.name)));
  ['alc_v1', 'mwt_v1'].forEach(k => { const d = w.get(k, null); if (d) Object.values(d.data.sections).forEach(s => s.students.forEach(x => push(x.id, x.name))); });
  Object.entries(w.get('pcl_idnames_v1', { ids: {} }).ids).forEach(([i, n]) => push(i, n));
  return pairs;
}
export function walk(pairs, id, names) {
  const seen = new Set(['#' + id, ...names.map(words)]), todo = [...seen];
  while (todo.length) { const at = todo.pop(); pairs.forEach(([a, b]) => { const to = a === at ? b : b === at ? a : null; if (to && !seen.has(to)) { seen.add(to); todo.push(to); } }); }
  return seen;
}

/* The property. -> counts; every breach is a FAIL line with the world that made it. */
export function worldsProperty({ SS, SV, ok, SITE, from, to }) {
  const count = { sheets: 0, counted: 0, held: 0, unlinked: 0, noted: 0, limit: 0 }, used = {}, CLAIM = /nothing is recorded|no record|no data|nothing recorded|(^|[^0-9])0 (absence|tard|day|assign|contact|excused)/i;
  let wrong = 0, silent = 0, claims = 0, vague = 0;
  const say = (kind, seed, n, x, src, more, w) => console.log(`  FAIL ${kind} world #${seed} ${x.name} (kid ${x.k}) on ${n}, ${src}: ${more}\n    ${w.log.join('; ')}`);
  for (let seed = from; seed <= to; seed++) {
    const w = makeWorld(seed, SITE); Object.assign(used, w.used);
    Object.keys(w.cls).forEach(n => { const names = w.R.getRoster(n); w.R.syncRecords(n, names); });      // 006 opens each class
    for (const n of Object.keys(w.cls)) for (const x of w.cls[n]) {
      const s = w.R.getStudents(n).find(y => norm(y.name) === norm(x.name)); if (!s) continue;
      const who = { id: s.id, name: s.name, preferred: s.preferred, rosterName: n }, pairs = pairsOf(w), seen = walk(pairs, s.id, [s.name, s.preferred].filter(Boolean));
      const res = SS.collect({ read: k => w.get(k, null), today: TODAY, range: null, maxRows: { attendance: 200, contacts: 200 } }, who);
      count.sheets++;
      const alc = w.get('alc_v1', { data: { sections: {} } }).data.sections, mwt = w.get('mwt_v1', { data: { sections: {} } }).data.sections, all = { attendance: [], missing: [], contacts: [] };
      Object.values(alc).forEach(q => Object.keys(q.days).forEach(t => Object.keys(q.days[t].a).forEach(i => all.attendance.push({ tag: t, id: i, name: (q.students.find(y => y.id === i) || {}).name, cls: q.rosterName, q }))));
      Object.values(mwt).forEach(q => q.assignments.forEach(a => Object.keys(q.cells[a.id] || {}).forEach(i => all.missing.push({ tag: a.title, id: i, name: (q.students.find(y => y.id === i) || {}).name, cls: q.rosterName, q }))));
      w.get('pcl_entries_v1', []).forEach(e => all.contacts.push({ tag: e.reason, id: /^mwt-/.test(e.id) ? e.id.slice(e.id.lastIndexOf('-') + 1) : '', name: e.student }));
      res.slice(1).forEach(q => {
        const got = q.rows.map(y => (q.source === 'missing' ? y[0] : q.source === 'contacts' ? y[2] : y[0])), typed = i => !i || /^n:/.test(i) || /^s\d{1,6}$/.test(i), mine = [norm(s.name), norm(s.preferred)];
        all[q.source].forEach(a => {
          const his = w.truth[a.tag] === x.k, shown = got.includes(a.tag);
          if (shown && !his) {
            // the header's LIMITS, by what is stored: his id (or a typed name) with his name on it, and no other id or class with that name anywhere
            const byRule = mine.includes(norm(a.name)) && (typed(a.id) ? !pairs.some(([i, nm]) => i !== '#' + s.id && nm === words(a.name)) : a.id === s.id);
            if (byRule) count.limit++; else { wrong++; say('(a) another child\'s record is counted:', seed, n, x, q.source, JSON.stringify([a.tag, a.id, a.name]), w); }
          }
          if (shown && his) count.counted++;
          if (his && !shown) {
            if (q.heldCount > 0) { count.held++; return; }
            if (seen.has('#' + a.id) || (a.name && seen.has(words(a.name)))) { silent++; say('(b) a record tied to this child is not said:', seed, n, x, q.source, JSON.stringify([a.tag, a.id, a.name]), w); return; }
            count.unlinked++; if (q.leftNote) count.noted++;
          }
        });
      });
      const m = SV.model(res, { audience: 'print', today: TODAY, rangeKind: 'all' }), text = JSON.stringify([m.nothingText, m.sections.map(y => [y.none, y.summary, y.keepNote])]);
      if (CLAIM.test(text)) { claims++; console.log(`  FAIL (c) world #${seed}: the paper claims a clean record: ${text.slice(0, 200)}`); }
      if (!/may|only what was found/.test(m.foot)) vague++;
    }
  }
  ok(wrong === 0, `(a) no counted record is another child's (${count.sheets} sheets of ${to - from + 1} worlds; ${count.limit} at the header's limits)`);
  ok(silent === 0, `(b) every record of the child's is counted (${count.counted}), held (${count.held}) or tied to nothing (${count.unlinked}, of them ${count.noted} with a note on the screen)`);
  ok(claims === 0 && vague === 0, '(c) nothing on the paper says that nothing exists, and every sheet ends with the line that says so');
  return { ...count, ops: Object.keys(used).length };
}
