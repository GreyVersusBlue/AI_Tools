// snapshot-tools.test.mjs — WG01 part c: points (008), hall passes (001), reading (033), awards (042) and fitness (060) in the Student
// snapshot: the readers in _shared/student-snapshot.js, the fold and the sheet in _shared/snapshot-tools.js. Pure Node.
//
//   node Tools/class-roster-hub/test/snapshot-tools.test.mjs   (npm run test:snapshot-tools)
//
//   1. whose record is it: each row of the table in the module's header, for the four tools that keep lists and for 042
//   2. the numbers of each tool, the dates, what a tool no longer keeps, what has no date
//   3. the fold and the sheet: nothing unasked, and only the short form of what is ticked
//   4. random worlds that know the truth (006's operations of _snapshot-rule.mjs, with these tools' own beside them): nothing of another
//      child is counted but at the header's limits; what is the child's is counted, held or tied to nothing; a tick prints exactly its group;
//      and the four older sources are the same as before when these tools hold nothing, and only ever stricter when they do
//      (fixtures/student-snapshot-v1097.js is the module as it was before)
//   5. a full store in time, and MUTANTS: the suite goes red on each
// Every name here is invented. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { makeWorld, pairsOf, walk, rngOf } from './_snapshot-rule.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(here, '..', '..', '..');
const read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const NAMES = read('_shared/name-records.js');      // the names that were kept apart: its own function
const SRC = { snap: read('_shared/student-snapshot.js'), tools: read('_shared/snapshot-tools.js'), view: read('Tools/class-roster-hub/snapshot-view.js') };
const OLD = fs.readFileSync(path.join(here, 'fixtures', 'student-snapshot-v1097.js'), 'utf8');
const load = (...src) => { const c = {}; c.globalThis = c; vm.createContext(c); src.forEach(s => vm.runInContext(s, c)); return c; };
const FIVE = ['points', 'passes', 'reading', 'awards', 'fitness'], FOUR = ['flags', 'attendance', 'missing', 'contacts'];
const TODAY = '2026-12-25', clone = o => JSON.parse(JSON.stringify(o)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isoAdd = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const norm = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase(), words = s => norm(s).split(/[\s.,;]+/).filter(Boolean).sort().join('|');
const ms = (iso, h = 10) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const longDate = iso => new Date(ms(iso)).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const KEY = { points: 'behavior-points-tracker-sections', passes: 'hall-pass-log-sections', reading: 'sslt_sections_v1', awards: 'gvb-certificate-maker:awards', fitness: 'fsat_tracker_v1' };

/* What each tool stores for one list: { name: [iso, ...] }. */
const write = {
  points: (cls, names, recs, ids = {}) => ({ namesText: names.join('\n'), rosterName: cls, idNames: ids, points: {}, posCount: {}, negCount: {}, log: [], history: recs.map(([n, iso, p = 2]) => ({ date: longDate(iso), iso, rows: names.concat(names.includes(n) ? [] : [n]).map(x => ({ name: x, points: x === n ? p : 0, pos: x === n ? 1 : 0, neg: 0, goal: null, notes: [] })) })) }),
  passes: (cls, names, recs, ids = {}) => ({ namesText: names.join('\n'), rosterName: cls, idNames: ids, destinations: [{ id: 'd', label: 'Nurse', overtimeMin: 5 }], outNow: [], log: [], history: recs.map(([n, iso, m = 4]) => ({ date: longDate(iso), dateMs: ms(iso), rows: [{ name: n, destLabel: 'Nurse', outMs: ms(iso), durationMin: m, note: 'felt sick' }] })) }),
  reading: (cls, names, recs, ids = {}) => ({ roster: names, rosterName: cls, idNames: ids, finished: {}, logs: recs.reduce((o, [n, iso, m = 20]) => { (o[n] = o[n] || []).push({ id: 'r' + iso, date: iso, book: 'Secret Book', pagesTo: 9, minutes: m }); return o; }, Object.fromEntries(names.map(n => [n, []]))) }),
  fitness: (cls, names, recs) => ({ roster: names, events: recs.map(([, iso], i) => ({ id: 'e' + i, name: 'Test ' + iso, type: 'count' })), post: {}, results: Object.fromEntries(recs.map(([n, , v = 7], i) => [n + '|e' + i, String(v)])) })
};
const put = (source, lists) => { const m = {}; Object.entries(lists).forEach(([name, a]) => { m[name] = write[source](...a); });
  return { [KEY[source]]: source === 'reading' ? m : source === 'fitness' ? { v: 2, current: '', classes: m } : { current: null, sets: m } }; };
const awards = recs => ({ [KEY.awards]: recs.map(([name, iso, title = 'Kindness'], i) => ({ id: 'a' + i, name, title, reason: 'helped a friend', iso })) });

function suite(src, opt = {}) {
  let passed = 0, failed = 0;
  const ok = (v, msg) => { if (v) passed++; else { failed++; if (!opt.quiet) console.log('  FAIL ' + msg); } };
  const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + '\n    got  ' + JSON.stringify(a) + '\n    want ' + JSON.stringify(b));
  const G = load(NAMES, src.snap, src.tools, src.view), SS = G.StudentSnapshot, SV = G.SnapshotView, R = SS.readers;
  const ctx = (o, range = null, more = {}) => ({ read: k => (own(o, k) ? clone(o[k]) : null), today: TODAY, range, ...more });
  const D30 = SS.rangeFor('30d', TODAY), YEAR = SS.rangeFor('year', TODAY);
  const rec = (id, name, preferred = '') => ({ id, name, preferred, say: '' });
  const mach = map => ({ np_rosters: Object.fromEntries(Object.entries(map).map(([r, l]) => [r, l.map(x => x.name)])), crh_students_v1: { version: 1, rosters: Object.fromEntries(Object.entries(map).map(([r, l]) => [r, { meta: {}, students: l, orphans: [] }])) } });
  const TOM = { id: 'idtom', name: 'Tom Ek', preferred: '', rosterName: 'P1' }, D = '2026-12-02', E = '2026-12-09', FAR = '2026-09-02';
  const P1 = [rec('idtom', 'Tom Ek'), rec('idbea', 'Bea Lund')], N1 = ['Tom Ek', 'Bea Lund'], IDS = { idtom: 'Tom Ek', idbea: 'Bea Lund' };
  const st = x => [x.matchedBy, x.total, x.heldCount], COUNT = ['id', 1, 0], NAME = ['name', 1, 0], HELD = [null, 0, 1], NONE = [null, 0, 0];
  const all = (lists, w, want, msg, map = { P1 }, extra = {}, only = ['points', 'passes', 'reading', 'fitness']) => only.forEach(s => {
    const sw = s === 'fitness' && String(want) === String(COUNT) ? NAME : want;       // 060 keeps no id
    eq(st(R[s](ctx({ ...mach(map), ...extra, ...put(s, lists) }), w)), sw, s + ': ' + msg); });

  /* ---------- 1. whose record is it ---------- */
  all({ P1: ['P1', N1, [['Tom Ek', D]], IDS] }, TOM, COUNT, 'his name, his alone, in a list of his class');
  all({ S: ['P1', N1, [['Tom Ek', D]]] }, TOM, NAME, 'the same with no id kept beside it: by name', undefined, {}, ['points', 'passes', 'reading']);
  all({ P1: ['P1', [' tom  EK'], [[' tom  EK', D]]] }, TOM, NAME, 'case and spaces do not matter');
  all({ P1: ['P1', ['Tommy Ek'], [['Tommy Ek', D]]] }, { ...TOM, preferred: 'Tommy Ek' }, NAME, 'the preferred name is his name too');
  all({ P1: ['P1', ['Tóm Ek'], [['Tóm Ek', D]]] }, TOM, NONE, 'accents matter');
  all({ P1: ['P1', ['Ek, Tom'], [['Ek, Tom', D]]] }, TOM, HELD, 'the name in the other order is held');
  all({ S: ['', N1, [['Tom Ek', D]], IDS] }, TOM, HELD, 'a list of no class is held, his id beside it or not: the tool gives a typed name the id of the first class that has it');
  all({ S: ['P2', N1, [['Tom Ek', D]], IDS] }, TOM, HELD, 'a list of another class is held');
  const other = rec('idoth', 'Tom Ek');
  all({ P1: ['P1', N1, [['Tom Ek', D]], IDS] }, TOM, HELD, 'a namesake on another class: held, though his own id stands beside the name', { P1, P2: [other] });
  all({ P1: ['P1', N1, [['Tom Ek', D]], { ...IDS, idoth: 'Tom Ek' }] }, TOM, HELD, 'two ids beside one name: the list was loaded from two classes', undefined, {}, ['points', 'passes', 'reading']);
  all({ P1: ['P1', ['Tom Ek', 'Tom Ek', 'Bea Lund'], [['Tom Ek', D]], IDS] }, TOM, HELD, 'the name twice in the list', undefined, {}, ['points', 'passes', 'reading']);
  all({ P1: ['P1', N1, [['Tom Ek', D]], IDS], Club: ['', ['Tom Ek'], []] }, TOM, COUNT, 'the name typed in another list of the tool, with nothing under it: no doubt');
  ['points', 'passes', 'reading', 'fitness'].forEach(s => eq(st(R[s](ctx({ ...mach({ P1 }), ...put(s, { P1: ['P1', N1, [['Tom Ek', D]], IDS], Club: ['', ['Tom Ek'], [['Tom Ek', E]]] }) }), TOM)), [null, 0, 2], s + ': ... with a record there: both held'));
  [['a class of the text list only', { np_rosters: { P1: N1, P2: ['Tom Ek'] } }], ['a withdrawn student', { crh_archived_students: { P1: ['Tom Ek'] } }],
    ['the archive', { crh_archive_v1: { rosters: [{ name: 'Old', names: ['Tom Ek'], students: [other] }], years: [] } }], ['068\'s map', { pcl_idnames_v1: { ids: { idoth: 'Tom Ek' } } }],
    ['123\'s list', { alc_v1: { sections: { X: { rosterName: 'P7', students: [{ id: 'n:tom ek', name: 'Tom Ek' }], days: {} } } } }]].forEach(([m, x]) => {
    all({ P1: ['P1', N1, [['Tom Ek', D]], IDS] }, TOM, HELD, 'a namesake in ' + m, { P1 }, x);
    eq(st(R.awards(ctx({ ...mach({ P1 }), ...awards([['Tom Ek', D]]), ...x }), TOM)), HELD, 'awards: a namesake in ' + m); });
  FIVE.filter(s => s !== 'awards').forEach(a => {      // each tool's list is a place where a namesake may be when it HOLDS something for the name, for the others and for the four of part (b)
    const x = put(a, { Club: ['', ['Tom Ek'], [['Tom Ek', E]]] }), empty = put(a, { Club: ['', N1.concat('Cy Dee'), [['Cy Dee', E]]], 'My class': ['P0', N1, [], { idtom: 'Tom Ek' }] }), pcl = { pcl_entries_v1: [{ id: 'e1', student: 'Tom Ek', date: D, method: 'Email', reason: 'Other', outcome: '' }] };
    const alc = { alc_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'n:tom ek', name: 'Tom Ek' }], days: { [D]: { a: { 'n:tom ek': 'A' } } } } } } };
    eq([st(R.contacts(ctx({ ...mach({ P1 }), ...pcl }), TOM)), st(R.contacts(ctx({ ...mach({ P1 }), ...pcl, ...x }), TOM))], [NAME, HELD], `068: a name typed in ${a} makes his no longer his alone`);
    eq([st(R.attendance(ctx({ ...mach({ P1 }), ...alc }), TOM)), st(R.attendance(ctx({ ...mach({ P1 }), ...alc, ...x }), TOM))], [NAME, HELD], `123: the same for a typed name and ${a}`);
    eq(st(R.awards(ctx({ ...mach({ P1 }), ...awards([['Tom Ek', D]]), ...x }), TOM)), HELD, `awards: the same for ${a}`);
    eq([st(R.contacts(ctx({ ...mach({ P1 }), ...pcl, ...empty }), TOM)), st(R.attendance(ctx({ ...mach({ P1 }), ...alc, ...empty }), TOM)), st(R.awards(ctx({ ...mach({ P1 }), ...awards([['Tom Ek', D]]), ...empty }), TOM))], [NAME, NAME, NAME], `${a}: a list of no class, or of a class renamed since, with nothing under his name casts no doubt`);
    eq(st(R.awards(ctx({ ...mach({ P1 }), ...awards([['Tom Ek', D]]), ...put(a, { P1: ['P1', N1, []] }) }), TOM)), NAME, `awards: a list of his own class in ${a} is no namesake`); });
  FIVE.filter(s => s !== 'awards').forEach(a => eq(st(R.awards(ctx({ ...mach({ P1 }), ...awards([['Tom Ek', D]]), ...put(a, { X: ['P9', ['Cy Dee'], [['Tom Ek', E]]] }) }), TOM)), HELD, `a record in ${a} of a name that is off the list by now is a namesake too`));
  const NIA = { ...TOM, name: 'Nia Cole' }, over = [rec('idtom', 'Nia Cole'), rec('idbea', 'Bea Lund')], N2 = ['Nia Cole', 'Bea Lund'];
  all({ P1: ['P1', N1, [['Tom Ek', D]], IDS] }, NIA, HELD, 'a row typed over: what stands under the old name is held', { P1: over }, {}, ['points', 'passes', 'reading']);
  all({ P1: ['P1', N1, [['Tom Ek', D]]] }, NIA, HELD, '... and when another store ties the old name to the id', { P1: over }, { pcl_idnames_v1: { ids: { idtom: 'Tom Ek' } } });
  [['068 still has the old name', { pcl_idnames_v1: { ids: { idtom: 'Tom Ek', 'now:idtom': 'Nia Cole' } } }], ['068 remembers it', { pcl_idnames_v1: { ids: { idtom: 'Nia Cole', 'was:idtom': 'Tom Ek' } } }],
    ['123 keeps the two apart', { alc_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'k1-idtom', name: 'Tom Ek', kept: D }, { id: 'idtom', name: 'Nia Cole' }], days: {} } } } }],
    ['124 has the old list', { mwt_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'idtom', name: 'Tom Ek' }], assignments: [], cells: {} } } } }]].forEach(([m, x]) => {
    all({ P1: ['P1', N2, [['Nia Cole', D]], { idtom: 'Nia Cole' }] }, NIA, HELD, 'moved to the new name by the tool, unasked, and ' + m, { P1: over }, x, ['points', 'passes', 'reading']);
    if (!/still/.test(m)) eq(st(R.awards(ctx({ ...mach({ P1: over }), ...awards([['Nia Cole', D]]), ...x }), NIA)), NAME, 'awards: 042 moves nothing: her name is hers, and ' + m); });      // 068's 'now:' line is one more who has the name
  all({ P1: ['P1', N2, [['Nia Cole', D]], { idtom: 'Nia Cole' }] }, NIA, COUNT, 'the header\'s LIMIT: moved, and no store has the old name any more', { P1: over }, {}, ['points', 'passes', 'reading']);
  all({ P1: ['P1', N1, [['Bea Lund', D]], IDS] }, TOM, NONE, 'another child of the class');
  all({ P1: ['P1', N1, [['Tom Ek', D]], IDS] }, { ...TOM, id: '' }, HELD, 'a class with no ids, an id beside his name', { P1: [{ name: 'Tom Ek' }] }, {}, ['points', 'passes', 'reading']);
  eq(st(R.awards(ctx({ ...mach({ P1 }), ...awards([['tom ek', D]]) }), TOM)), NAME, 'awards: by name');
  eq(R.fitness(ctx({ ...mach({ P1 }), fsat_tracker_v1: { roster: ['Tom Ek'], events: [{ id: 'e1', name: 'Mile', type: 'time' }], results: { 'Tom Ek|e1': '8:30' } } }), TOM).groups[0].head, 'Results of 1 test for Tom Ek under My class', 'fitness: a sheet of the first version is the class "My class", held');
  {
    const lists = {}; for (let i = 0; i < 6; i++) lists['L' + i] = ['', ['Tom Ek'], [['Tom Ek', D]]];
    lists.Own = ['P1', ['Tom Ek'], [['Tom Ek', D]]];
    all(lists, TOM, [null, 0, 7], 'six lists of no class and his own: all held', undefined, {}, ['points', 'passes', 'reading']);
    const q = R.points(ctx({ ...mach({ P1 }), ...put('points', lists) }), TOM);
    eq([q.groups.length, q.moreGroups, q.groups[0].head], [4, 3, 'Points on 1 day for Tom Ek under Own, a list of P1'], 'four at most are offered, his own class first, the rest said');
  }

  {     // a name left in the list of his class
    const NEW = { id: 'idnew', name: 'Thomas Ekman', preferred: '', rosterName: 'P1' }, now = [rec('idnew', 'Thomas Ekman'), rec('idbea', 'Bea Lund')];
    ['points', 'passes', 'reading', 'fitness'].forEach(s => { const own = s === 'fitness' ? 'P1' : 'G', q = (o, map = { P1: now }) => R[s](ctx({ ...mach(map), ...put(s, s === 'fitness' ? { [o.G[0]]: o.G } : o) }), NEW);      // 060's class is its name
      eq([q({ G: ['P1', N1, [['Tom Ek', D], ['Bea Lund', E]]] }).leftNote, q({ G: ['P1', N1, [['Tom Ek', D]]] }).heldCount], [`The list ${own} there still has Tom Ek, who is not on the roster of P1.`, 0], s + ': a retyped name is a note for the teacher, not held');
      eq([q({ G: ['P1', N1, [['Bea Lund', D]]] }).leftNote, q({ G: ['P2', N1, [['Tom Ek', D]]] }).leftNote, q({ G: ['P1', N1.concat('Thomas Ekman'), [['Tom Ek', D]]] }).leftNote, !!q({ G: ['P1', N1, [['Tom Ek', D]]] }, { P1: now, P2: [other] }).leftNote], ['', '', '', true], s + ': not for a name with no record, another class or a list he is in; also when another class has the old name'); });
    const o = { ...mach({ P1: now }), ...put('points', { G: ['P1', N1, [['Tom Ek', D]]] }) }, f = SV.model(SS.collect(ctx(o), NEW), { audience: 'screen', today: TODAY, name: 'Thomas Ekman' }).fold;
    eq([f.found, f.blocks[0].notes[1], f.blocks[0].groups], [['Points: see the note'], 'The list G there still has Tom Ek, who is not on the roster of P1.', []], 'the fold carries the note'); ok(!/Tom Ek/.test(JSON.stringify(SV.model(SS.collect(ctx(o, null, { include: { points: { '["his"]': true } } }), NEW), { audience: 'print', today: TODAY }))), 'the sheet never');
  }

  /* ---------- 1b. fix pass 1: kept apart, lists with nothing in them, the same student by an answer ---------- */
  const lab = (roster, contracts, off) => ({ lsct_sections_v1: { L: { roster, rosterName: 'P1', idNames: {}, contracts, ...(off ? { offRoster: off } : {}) } } }), SIGNED = { docs: { d: { signed: true } } };
  const pclOf = (name, ids) => ({ pcl_entries_v1: [{ id: 'e1', student: name, date: D, method: 'Email', reason: 'Other', outcome: '' }], ...(ids ? { pcl_idnames_v1: { ids } } : {}) });
  const alcOf = (students, marks) => ({ alc_v1: { sections: { P1: { rosterName: 'P1', students, days: { [D]: { a: Object.fromEntries(marks.map(i => [i, 'A'])) } } } } } });
  const TYPED = alcOf([{ id: 'n:tom ek', name: 'Tom Ek' }], ['n:tom ek']), fold = (o, w) => SV.model(SS.collect(ctx(o), w), { audience: 'screen', today: TODAY, name: w.name }).fold, warns = (o, w, s) => SV.model(SS.collect(ctx(o), w).filter(q => q.source === s), { audience: 'screen', today: TODAY, name: w.name }).fold.blocks[0].groups.map(g => g.warn.replace(/\n/g, ' '));
  {     // 1. kept apart in one tool: a namesake in all the others
    const apart = Object.fromEntries(['points', 'passes', 'reading'].map(s => [s, put(s, { P1: ['P1', N1, [['Tom Ek (earlier)', E], ['Tom Ek', D]], { idtom: 'Tom Ek', idold: 'Tom Ek (earlier)' }] })]));
    apart.contracts = lab(N1, { 'Tom Ek (earlier 2)': SIGNED, 'Tom Ek': SIGNED });
    Object.entries(apart).forEach(([s, x]) => {
      const o = { ...mach({ P1 }), ...x };
      eq([st(R.awards(ctx({ ...o, ...awards([['Tom Ek', D]]) }), TOM)), st(R.fitness(ctx({ ...o, ...put('fitness', { P1: ['P1', N1, [['Tom Ek', D]]] }) }), TOM)), st(R.contacts(ctx({ ...o, ...pclOf('Tom Ek', { idtom: 'Tom Ek' }) }), TOM)), st(R.attendance(ctx({ ...o, ...TYPED }), TOM))], [HELD, HELD, HELD, HELD], `kept apart in ${s}: awards, fitness, contacts and a typed name are held`);
      if (s !== 'contracts') { eq(st(R[s](ctx(o), TOM)), COUNT, `kept apart in ${s}: what the new one has there is his`);
        Object.keys(apart).filter(z => z !== s && z !== 'contracts').forEach(z => eq(st(R[z](ctx({ ...o, ...put(z, { P1: ['P1', N1, [['Tom Ek', D]]] }) }), TOM)), HELD, `kept apart in ${s}, not asked yet in ${z}: held there`)); }
      eq(st(R.awards(ctx({ ...o, ...mach({ P1: P1.concat(rec('idx', 'Tim Ek')) }), ...awards([['Tim Ek', D]]) }), { ...TOM, id: 'idx', name: 'Tim Ek' })), NAME, `kept apart in ${s}: nobody else is held`);
    });
    const off = put('points', { P1: ['P1', ['Bea Lund'], [['Tom Ek', D]]] }); off[KEY.points].sets.P1.offRoster = ['Tom Ek'];
    eq([st(R.points(ctx({ ...mach({ P1 }), ...off }), TOM)), st(R.awards(ctx({ ...mach({ P1 }), ...off, ...awards([['Tom Ek', D]]) }), TOM))], [HELD, HELD], 'a name that 008 keeps off the roster is another child until 008 has asked');
    off[KEY.points].sets.P1.idNames = { idtom: 'Tom Ek' }; eq(st(R.points(ctx({ ...mach({ P1 }), ...off }), TOM)), COUNT, '... but with his own id beside it');
    eq(st(R.awards(ctx({ ...mach({ P1 }), ...lab(['Bea Lund'], {}, ['Tom Ek']), ...awards([['Tom Ek', D]]) }), TOM)), HELD, 'the same for 013');
    const kept = alcOf([{ id: 'n:bea lund', name: 'Bea Lund' }, { id: 'n:tom ek', name: 'Tom Ek', kept: E }], ['n:tom ek']);
    eq([st(R.attendance(ctx({ ...mach({ P1 }), ...kept }), TOM)), st(R.awards(ctx({ ...mach({ P1 }), ...kept, ...awards([['Tom Ek', D]]) }), TOM))], [HELD, HELD], 'a typed name that 123 keeps, not in class');
    [['123', alcOf([{ id: 'k1-idold', name: 'Tom Ek', kept: E }, { id: 'idtom', name: 'Tom Ek' }], [])], ['068', { pcl_idnames_v1: { ids: { 'was:idold': 'Tom Ek', idtom: 'Tom Ek' } } }]].forEach(([m, x]) => eq(st(R.awards(ctx({ ...mach({ P1 }), ...x, ...awards([['Tom Ek', D]]) }), TOM)), HELD, 'kept apart in ' + m));
  }
  {     // 2 (b), NOT built: a list of no class is not taken for the class whose names it has. The earlier Tom Ek left no other trace; all four names are on P1's roster and on no other
    const four = ['Tom Ek', 'Bea Lund', 'Cy Dee', 'Ed Fay'], map = { P1: four.map((n, i) => rec('id' + 'tbce'[i], n)) }, w = { ...TOM, id: 'idt' };
    eq(['points', 'passes', 'reading', 'fitness'].map(s => st(R[s](ctx({ ...mach(map), ...put(s, { 'My class': ['', four, [['Tom Ek', D]]] }) }), w))), Array(4).fill(HELD), 'a typed list with the names of one class, never loaded, the child perhaps a new one: held');
  }
  {     // 3. what an answer in one tool proves (fix pass 2): nothing about another tool's records, and nothing by an id beside a name
    const back = { idold: 'Tom Ek', idtom: 'Tom Ek', idbea: 'Bea Lund' }, three = ['points', 'passes', 'reading'];
    three.forEach(s => {      // the teacher said 'the same' in this tool: both ids stand beside the name; the award and the test result are the earlier child's
      const o = { ...mach({ P1 }), ...put(s, { P1: ['P1', N1, [['Tom Ek', D]], back] }), ...awards([['Tom Ek', D]]), ...put('fitness', { P1: ['P1', N1, [['Tom Ek', D]]] }) };
      eq([s, 'awards', 'fitness'].map(x => st(R[x](ctx(o), TOM))), [HELD, HELD, HELD], `"the same student" in ${s}: no award and no test result is counted by it, nor what stands there`);
      eq([warns(o, TOM, s), warns(o, TOM, 'awards')], [[SV.HELD_WARNING], [SV.HELD_WARNING]], '... and no word of a way to clear it');
      eq([st(R.contacts(ctx({ ...o, ...pclOf('Tom Ek') }), TOM)), st(R.attendance(ctx({ ...o, ...TYPED }), TOM))], [HELD, HELD], '... contacts and a typed name are held too'); });
    // a new name: every tool that still has the old one is named, whether something is stored there or not
    const N3 = ['Nia Cole', 'Bea Lund'], ren = { ...mach({ P1: over }), ...three.reduce((x, s) => ({ ...x, ...put(s, { P1: ['P1', N3, [['Nia Cole', D]], { idtom: 'Nia Cole' }] }) }), {}) };
    const each = (x, want, msg) => three.forEach(s => eq(st(R[s](ctx(x), NIA)), want, `${s}: ${msg}`)), G1 = SV.HELD_WARNING, SAY = 'The Contact Log still has Tom Ek. Load the roster there.';
    each(ren, COUNT, 'renamed, and no tool has the old name');
    const pending = { ...ren, ...pclOf('Tom Ek', { idtom: 'Tom Ek', 'now:idtom': 'Nia Cole' }), ...awards([['Nia Cole', D]]) };
    each(pending, HELD, 'renamed, a contact under the old name'); eq(three.map(s => warns(pending, NIA, s)), Array(3).fill([G1 + ' ' + SAY]), '... and the card names the tool');
    eq(st(R.awards(ctx(pending), NIA)), NAME, '... an award under the new name is hers: 068\'s "now:" line is her own id');
    { const g = R.contacts(ctx(pending), NIA).groups[0]; eq([g.why, g.sure], [SAY, false], 'what stands under the old name keeps the general warning: it may be a row typed over'); }
    const nowOnly = { ...pending, ...pclOf('Nia Cole', { idtom: 'Tom Ek', 'now:idtom': 'Nia Cole' }) }; eq([st(R.contacts(ctx(nowOnly), NIA)), R.contacts(ctx(nowOnly), NIA).groups[0].sure], [HELD, true], 'a contact under the new name while 068 waits: held as before, with the sentence alone');
    eq(warns({ ...ren, ...alcOf([{ id: 'idtom', name: 'Tom Ek' }], ['idtom']) }, NIA, 'points'), [G1 + ' Attendance and Lunch Count still has Tom Ek. Load the roster there.'], '123 has the old name');
    eq(warns({ ...ren, lsct_sections_v1: { L: { roster: N1, rosterName: 'P1', idNames: IDS, contracts: {} } } }, NIA, 'points'), [G1 + ' The Lab Safety Contract Tracker still has Tom Ek. Load the roster there.'], '013 has it');
    const kept = { ...ren, ...alcOf([{ id: 'k1-idtom', name: 'Tom Ek', kept: E }, { id: 'idtom', name: 'Nia Cole' }], []) }; each(kept, HELD, '123 keeps the two apart'); eq([warns(kept, NIA, 'points'), warns({ ...kept, pcl_idnames_v1: { ids: { idtom: 'Tom Ek' } } }, NIA, 'points')], [[G1], [G1]], '... with the general warning alone, also when 068 has the old name: loading it there would not clear it');
    const lag = clone(ren); lag[KEY.passes] = put('passes', { P1: ['P1', N1, [['Tom Ek', D]], IDS] })[KEY.passes];
    eq([warns(lag, NIA, 'points'), warns(lag, NIA, 'passes')], Array(2).fill([G1 + ' The Hall Pass Log still has Tom Ek. Load the roster there.']), 'one of the three still has the old name');
    ok(!/still has/.test(JSON.stringify(SV.model(SS.collect(ctx(pending, null, { include: { points: { [R.points(ctx(pending), NIA).groups[0].key]: true } } }), NIA), { audience: 'print', today: TODAY, name: 'Nia Cole' }))), 'the sheet never says it');
    let threw = false; try { load(src.snap).StudentSnapshot.collect(ctx(ren), TOM); } catch (e) { threw = true; } ok(threw, 'without name-records.js nothing is shown at all');
  }
  {     // fix pass 2: what clears it. A sentence stands only when every reason has one (followed with the real buttons in smoke-snapshot-cures.mjs)
    const G1 = SV.HELD_WARNING, four = ['Tom Ek', 'Bea Lund', 'Cy Dee', 'Ed Fay'], map = { P1: four.map((n, i) => rec(['idtom', 'idbea', 'idc', 'ide'][i], n)) }, A1 = awards([['Tom Ek', D]]), all1 = (x, m = map) => warns({ ...mach(m), ...A1, ...x }, TOM, 'awards');
    const line = ' S in the Hall Pass Log is a list of no class. If it is this class and no student in it was replaced by another with the same name, open it there, choose P1 and press Load.', S = (cls, names = four, ids = {}) => put('passes', { S: [cls, names, [['Tom Ek', D]], ids] });
    eq([all1(S('')), all1(S('P0')), all1(S('', four.slice(0, 3).concat('Zoe Lind')))], Array(3).fill([G1 + line]), 'a typed list, a list of a class that is gone, three of four names on the class');
    eq([all1(S('', ['Tom Ek', 'Bea Lund'])), all1(S('', four.slice(0, 2).concat('Zoe Lind', 'Ivo Marek'))), all1(S('P2'), { ...map, P2: [rec('idz', 'Zoe Lind')] }), all1(S(''), { ...map, P2: four.slice(1).map((n, i) => rec('z' + i, n)) })], Array(4).fill([G1]), 'no sentence: two names, half of the names, a list of another class, a list that may as well be another class');
    eq([all1(S('', four, { idold: 'Tom Ek' })), all1(S(''), { ...map, P2: [rec('idoth', 'Tom Ek')] }), all1({ ...S(''), ...lab(four, { 'Tom Ek (earlier)': SIGNED }) })], Array(3).fill([G1]), 'no sentence when something else cannot be cleared: an id that is not his, a namesake on another class, one kept apart');
    eq(fold({ ...mach(map), ...A1, ...S('') }, TOM).blocks.map(b => b.groups.map(g => g.warn.replace(/\n/g, ' '))), [[G1 + line], [G1 + ' ' + SV.WHAT_ABOVE]], 'the fold writes a sentence out once');
    const F = 'The Fitness and Skill Assessment Tracker calls a class PE, and none here has that name. If it is this class and no student in it was replaced by another with the same name, type P1 as its name there and press Rename this class.', fit = put('fitness', { PE: ['', four, [['Tom Ek', D]]] });
    eq([all1(fit), all1({ ...S(''), ...fit }), all1(put('fitness', { PE: ['', four, [['Tom Ek', D]]], P1: ['', four, []] }))], [[G1 + ' ' + F], [G1 + line + ' ' + F], [G1]], '060: rename; with a list, both; not when a class P1 is there already');
    const typed = r => ({ alc_v1: { sections: { P3: { rosterName: r, students: four.map(n => ({ id: 'n:' + n.toLowerCase(), name: n })), days: { [D]: { a: { 'n:tom ek': 'A' } } } } } } }), back = 'Attendance and Lunch Count still looks for the class P3. If it is this class, rename it back to P3 here, press Update from roster there, then rename it here again.';
    eq([all1(typed('P3')), R.attendance(ctx({ ...mach(map), ...typed('P3') }), TOM).groups[0].why], [[G1 + ' ' + back], back], '123: a class that is called otherwise here');
    const w = { alc_v1: { sections: { P1: { rosterName: 'P1', students: map.P1.map(x => ({ id: x.id, name: x.name })).concat({ id: 'n:tom ek', name: 'Tom Ek', kept: E, ask: 'idtom' }, { id: 'n:cyrus dee', name: 'Cyrus Dee', kept: E, ask: 'idc', gap: true }), days: { [D]: { a: { 'n:tom ek': 'A', 'n:cyrus dee': 'A' } } } } } } }, wait = 'Attendance and Lunch Count has not been told yet whether earlier marks are this student’s. Answer there.';
    const q = (id, name, i = 0) => R[['attendance', 'awards'][i]](ctx({ ...mach(map), ...w, ...awards([['Tom Ek', D], ['Bea Lund', D], ['Cyrus Dee', D]]) }), { id, name, preferred: '', rosterName: 'P1' });
    eq([st(q('idtom', 'Tom Ek')), q('idtom', 'Tom Ek').groups[0].why, all1(w)], [['id', 0, 1], wait, [G1 + ' ' + wait]], 'AI-506: marks that wait for him are held, and the card says where to answer');
    eq([st(q('idc', 'Cy Dee')), q('idc', 'Cy Dee').groups[0].why, st(q('idc', 'Cy Dee', 1))], [['id', 0, 1], wait, HELD], '... also under the name from before: tied to him by the question');
    eq([st(q('idbea', 'Bea Lund')), st(q('idbea', 'Bea Lund', 1))], [['id', 0, 0], NAME], '... and nobody else is in doubt');
  }
  {     // fix pass 2: awards under a name that is left in a list of the class
    const NEW = { id: 'idnew', name: 'Thomas Ekman', preferred: '', rosterName: 'P1' }, now = { P1: [rec('idnew', 'Thomas Ekman'), rec('idbea', 'Bea Lund')] }, note = (x, a = [['Tom Ek', D], ['Thomas Ekman', E]], r = null) => R.awards(ctx({ ...mach(now), ...awards(a), ...x }, r), NEW).leftNote, says = l => 'There are awards for Tom Ek too, who is not on the roster of P1 but still in the list ' + l + '.';
    eq([note(put('points', { G: ['P1', N1, []] })), note(alcOf([{ id: 'idtom', name: 'Tom Ek' }], [])), note(put('fitness', { P1: ['', N1, []] }))], [says('G in the Behavior and Points Tracker'), says('P1 in Attendance and Lunch Count'), says('P1 in the Fitness and Skill Assessment Tracker')], 'awards: a list of the class still has the name');
    eq([note({}), note(put('points', { G: ['P2', N1, []] })), note(put('points', { G: ['P1', N1.concat('Thomas Ekman'), []] })), note(put('points', { G: ['P1', N1, []] }), [['Thomas Ekman', D]]), note(put('points', { G: ['P1', N1, []] }), [['Tom Ek', FAR]], D30), note(alcOf([{ id: 'idtom', name: 'Tom Ek', kept: E }], []))], Array(6).fill(''), '... not when nothing has it, for another class, a list he is in, a name with no award, other dates, or a name that was kept apart');
    ok(!/Tom Ek/.test(JSON.stringify(SV.model(SS.collect(ctx({ ...mach(now), ...awards([['Tom Ek', D], ['Thomas Ekman', E]]), ...put('points', { G: ['P1', N1, []] }) }, null, { include: { awards: { '["his"]': true } } }), NEW), { audience: 'print', today: TODAY }))), '... and never on the sheet');
  }

  /* ---------- 2. numbers and dates ---------- */
  const one = (s, sec, r, w = TOM, map = { P1 }) => R[s](ctx({ ...mach(map), [KEY[s]]: s === 'reading' ? { P1: sec } : s === 'fitness' ? { v: 2, classes: { P1: sec } } : { sets: { P1: sec } } }, r), w);
  const sum = q => Object.fromEntries(q.summary.map(p => [p[0], p[1]])), paper = q => q.summary.filter(p => p[2] === 'paper').map(p => p[0]);
  {
    const sec = write.points('P1', N1, [['Tom Ek', D, 5], ['Tom Ek', E, -2], ['Tom Ek', FAR, 9], ['Bea Lund', D, 50]], IDS);
    sec.points = { 'Tom Ek': 4, 'Bea Lund': 9 }; sec.posCount = { 'Tom Ek': 3 }; sec.negCount = { 'Tom Ek': 1 }; sec.log = [{ name: 'Tom Ek', delta: 4, note: 'PRIVATE', tagLabel: 'Disrespect' }];
    let q = one('points', sec, D30);
    eq(sum(q), { Points: '3', Positive: '2', Negative: '0', 'Points without a date': '4' }, 'points: the days in the dates; what is on the board has no date and is never added');
    eq([paper(q), q.boardLeft], [['Points'], true], 'points: positive, negative and what has no date are for the screen');
    eq(q.rows, [[E, '-2', '1', '0'], [D, '5', '1', '0']], 'points: the days, newest first; a day of zeros is no day');
    eq(sum(one('points', sec, null)).Points, '12', 'points: all dates');
    sec.points['Tom Ek'] = 0; q = one('points', sec, D30); eq([sum(q)['Points without a date'], paper(q), q.boardLeft], ['0', ['Points'], false], 'points: 0 without a date is not for paper, and nothing is left to say'); sec.points['Tom Ek'] = 4; q = one('points', sec, D30);
    ok(!/PRIVATE|Disrespect/.test(JSON.stringify(q)), 'points: no note and no reason leaves the reader');
    sec.history.push({ date: 'someday', rows: [{ name: 'Tom Ek', points: 7, pos: 1, neg: 0 }] });
    eq([sum(one('points', sec, D30))['Days with no date, not counted'], sum(one('points', sec, null)).Points], ['1', '19'], 'points: a day with no date is said, and counts for all dates only');
    const eve = write.points('P1', N1, [], IDS); eve.history = [{ date: longDate(TODAY), iso: isoAdd(TODAY, 1), rows: [{ name: 'Tom Ek', points: 6, pos: 2, neg: 0 }] }];
    eq([sum(one('points', eve, D30)).Points, one('points', eve, D30).rows[0][0]], ['6', TODAY], 'points: an evening that 008 filed under the next (UTC) day is the day it was');
    const flat = write.points('P1', N1, [['Tom Ek', D, 0]], IDS); eq(sum(one('points', flat, D30)).Points, '0', 'points: two up and two down is 0 points, a record');
    flat.history[0].rows[0].pos = 0; eq(one('points', flat, D30).note, SS.NOTHING, 'points: only days of zeros is nothing found');
    const full = write.points('P1', N1, Array.from({ length: 90 }, (_, i) => ['Tom Ek', isoAdd('2026-12-20', -i), 1]), IDS);
    eq([one('points', full, YEAR).keptFrom, one('points', full, D30).keptFrom, one('points', full, null).total], [isoAdd('2026-12-20', -89), '', 90], 'points: 90 days filed and an earlier start: where it starts is said');
    full.history.pop(); eq(one('points', full, YEAR).keptFrom, '', 'points: 89 days: nothing is gone');
    const T = load(read('Tools/behavior-points-tracker/term.js')).BPTerm, rnd = rngOf(5); let differ = 0;
    for (let i = 0; i < 200; i++) { const s = write.points('P1', N1, Array.from({ length: 12 }, () => [N1[rnd() < 0.7 ? 0 : 1], isoAdd(TODAY, -Math.floor(rnd() * 200)), Math.floor(rnd() * 9) - 3]), IDS), r = [D30, YEAR, null][i % 3];
      const a = T.summarize({ P1: s }, { from: r ? r.from : '', to: r ? r.to : '' }).students.find(x => x.name === 'Tom Ek') || { points: 0, pos: 0 }, b = sum(one('points', s, r)); if (String(a.points) !== (b.Points || '0') || String(a.pos) !== (b.Positive || '0')) differ++; }
    eq(differ, 0, 'points: the same totals as 008\'s own term view (BPTerm) in 200 stores');
  }
  {
    const sec = write.passes('P1', N1, [['Tom Ek', D, 6], ['Tom Ek', FAR, 30], ['Bea Lund', D, 99]], IDS);
    sec.log = [{ id: 'x', name: 'Tom Ek', destId: 'd', destLabel: 'Nurse', outMs: ms(TODAY), durationMin: 12, note: 'PRIVATE' }]; sec.outNow = [{ id: 'y', name: 'Tom Ek', outMs: ms(TODAY) }];
    let q = one('passes', sec, D30);
    eq(sum(q), { 'Hall passes': '2', 'Minutes in all': '18', Longest: '12 minutes', 'Out now, not counted': '1' }, 'passes: the filed days and today');
    eq([paper(q), q.rows], [['Hall passes', 'Minutes in all'], [[TODAY, '12'], [D, '6']]], 'passes: number and minutes for paper');
    ok(!/Nurse|PRIVATE|sick/.test(JSON.stringify(q)), 'passes: no destination and no note leaves the reader');
    sec.history.push({ date: 'x', rows: [{ name: 'Tom Ek', durationMin: 3 }] }, { date: longDate(E), rows: [{ name: 'Tom Ek' }] });
    q = one('passes', sec, D30); eq([sum(q)['Passes with no date, not counted'], sum(q)['Passes with no minutes'], sum(q)['Hall passes'], sum(one('passes', sec, null))['Hall passes']], ['1', '1', '3', '5'], 'passes: no date and no minutes are said; an old save has only the date of its day');
    const full = write.passes('P1', N1, Array.from({ length: 200 }, (_, i) => ['Tom Ek', isoAdd('2026-12-20', -i), 1]), IDS); eq(one('passes', full, YEAR).keptFrom, '', 'passes: 200 days that reach back past the start'); eq(one('passes', full, null).keptFrom, isoAdd('2026-12-20', -199), 'passes: ... and all dates');
    const busy = write.passes('P1', N1, [], IDS); busy.log = Array.from({ length: 300 }, (_, i) => ({ name: 'Tom Ek', outMs: ms(isoAdd(TODAY, -(i % 20))), durationMin: 1 })); eq(one('passes', busy, YEAR).keptFrom, isoAdd(TODAY, -19), 'passes: a day never filed holds 300: the rest is gone');
  }
  {
    const sec = write.reading('P1', N1, [['Tom Ek', D, 25], ['Tom Ek', E, null], ['Tom Ek', FAR, 40], ['Bea Lund', D, 99]], IDS); sec.finished = { 'Tom Ek': ['secret book', 'b2'] }; sec.notes = { 'Tom Ek': [{ id: 'n', date: D, text: 'PRIVATE' }] };
    let q = one('reading', sec, D30);
    eq(sum(q), { 'Reading entries': '2', 'Minutes in all': '25', 'Entries with no minutes': '1', 'Books finished, all dates': '2' }, 'reading: entries and minutes in the dates; finished books have no date, and the words say so');
    ok(!/ecret|PRIVATE/.test(JSON.stringify(q)), 'reading: no book title and no conference note leaves the reader');
    sec.logs = {}; q = one('reading', sec, D30); eq([sum(q), q.groups[0].short], [{ 'Books finished, all dates': '2' }, '2 books finished'], 'reading: only finished books');
    sec.finished = {}; sec.logs = { 'Tom Ek': [{ date: 'x', minutes: 5 }] }; q = one('reading', sec, D30); eq([sum(q), sum(one('reading', sec, null))], [{ 'Entries with no date, not counted': '1' }, { 'Reading entries': '1', 'Minutes in all': '5' }], 'reading: an entry with no date');
  }
  {
    let q = R.awards(ctx({ ...mach({ P1 }), ...awards([['Tom Ek', D, 'Kindness'], ['Tom Ek', E, ''], ['Tom Ek', FAR, 'Effort'], ['Bea Lund', D, 'x']]) }, D30), TOM);
    eq([sum(q), q.rows], [{ Awards: '2' }, [[E, 'Award'], [D, 'Kindness']]], 'awards: title and date, newest first'); ok(!/helped/.test(JSON.stringify(q)), 'awards: no reason leaves the reader');
    q = R.awards(ctx({ ...mach({ P1 }), ...awards(Array.from({ length: 600 }, (_, i) => [i % 9 ? 'Kid ' + i : 'Tom Ek', isoAdd('2026-12-20', -Math.floor(i / 6))])) }, YEAR), TOM); eq(q.keptFrom, isoAdd('2026-12-20', -99), 'awards: 042 keeps 600 for all students together');
    ok(+/var CAP = (\d+)/.exec(read('Tools/certificate-award-maker/cam-awards.js'))[1] === 600 && +/HISTORY_LIMIT = (\d+)/.exec(read('Tools/008-behavior-points-tracker.html'))[1] === 90 && +/HISTORY_LIMIT = (\d+)/.exec(read('Tools/001-hall-pass-log.html'))[1] === 200 && +/LOG_LIMIT = (\d+)/.exec(read('Tools/001-hall-pass-log.html'))[1] === 300, 'the limits are the tools\' own numbers');
  }
  {
    const sec = { roster: N1, events: [{ id: 'e1', name: 'Mile', type: 'time' }, { id: 'e2', name: 'Push|ups', type: 'count' }, { id: 'e3', name: 'None', type: 'count' }], results: { 'Tom Ek|e1': '8:30', 'Tom Ek|e2': '12', 'Tom Ek|e3': ' ', 'Tom Ek|gone': '5', 'Bea Lund|e1': '9:99' }, post: { 'Tom Ek|e2': '15' } };
    const q = one('fitness', sec, D30);
    eq([q.rows, q.range, sum(q)], [[['Mile', '8:30', ''], ['Push|ups', '12', '15']], 'No dates', { 'Tests with a result': '2', 'Results of a deleted test, not listed': '1' }], 'fitness: pre and post, no dates; a deleted test is said');
    eq(JSON.stringify(q), JSON.stringify(one('fitness', sec, null)).replace(), 'fitness: the same for every range');
  }
  FIVE.forEach(s => { eq(R[s](ctx({}, { error: 'range' }), TOM).summary, [], s + ': a range that is not understood gives nothing'); });
  {     // a store that cannot be read is said, never 'nothing was found'
    const bad = { sets: { P1: write.points('P1', N1, [['Tom Ek', D]], IDS) } }; Object.defineProperty(bad.sets.P1, 'history', { get() { throw new Error('x'); }, enumerable: true });
    const q = R.points({ read: k => (k === KEY.points ? bad : null), today: TODAY }, TOM); eq([q.failed, q.note], [true, ''], 'points: a store that throws');
    const f = SV.model([q], { audience: 'screen', today: TODAY, name: 'Tom Ek' }).fold; eq([f.found, f.nothing], [['Points: not readable'], ''], 'the fold says so');
  }
  {     // junk of every type
    let threw = 0; const J = [null, 0, '', 'x', [], [1], {}, { a: 1 }, true, NaN];
    J.forEach(j => J.forEach(k => { const o = { np_rosters: { P1: ['Tom Ek'] }, [KEY.points]: { sets: { P1: { namesText: j, rosterName: k, idNames: j, points: k, log: j, history: [k, { rows: j }, { rows: [k], iso: j, date: k }] } } }, [KEY.passes]: { sets: { P1: { log: [j, { name: 'Tom Ek', outMs: k, durationMin: j }], outNow: k, history: [{ rows: [k] }, j] } } },
      [KEY.reading]: { P1: { roster: [j, 'Tom Ek'], logs: { 'Tom Ek': [k, { date: j, minutes: k }] }, finished: { 'Tom Ek': j } }, Q: k }, [KEY.awards]: [j, { name: 'Tom Ek', iso: k, title: j }], [KEY.fitness]: { classes: { P1: { roster: j, events: [k, { id: 'e', name: j }], results: { 'Tom Ek|e': k }, post: j } } } };
      FIVE.concat(FOUR).forEach(s => { [o, { [KEY[s] || 'alc_v1']: j }].forEach(x => { try { const q = R[s](ctx(JSON.parse(JSON.stringify(x))), TOM); if (q.failed) { threw++; if (!opt.quiet) console.log('  junk failed ' + s + JSON.stringify([j, k])); } } catch (e) { threw++; } }); }); }));
    eq(threw, 0, 'junk never throws');
    const deep = ctx({}); const o = { ...mach({ P1 }), ...put('points', { P1: ['P1', N1, [['Tom Ek', D]], IDS] }) }, before = JSON.stringify(o); deep.read = k => o[k] || null;
    const a = SS.collect(deep, TOM); a.forEach(q => { q.summary.length = 0; q.rows.forEach(r => { r[0] = 'z'; }); }); eq([JSON.stringify(o), JSON.stringify(SS.collect(deep, TOM)[4].rows)], [before, JSON.stringify([[D, '2', '1', '0']])], 'nothing is written, no reference is kept');
  }

  /* ---------- 3. the fold and the sheet ---------- */
  const store = { ...mach({ P1 }), ...put('points', { P1: ['P1', N1, [['Tom Ek', D, 34]], IDS] }), ...put('passes', { P1: ['P1', N1, [['Tom Ek', D, 40], ['Tom Ek', E, 2]], IDS] }), ...put('reading', { P1: ['P1', N1, [['Tom Ek', D]], IDS] }),
    ...awards([1, 2, 3, 4, 5].map(i => ['Tom Ek', '2026-12-0' + i, 'Title ' + i])), ...put('fitness', { P1: ['P1', N1, [1, 2, 3, 4, 5, 6, 7].map(i => ['Tom Ek', '2026-12-0' + i, i])] }) };
  const HIS = '["his"]', sheet = (o, include, r = D30, extra = {}) => SV.model(SS.collect(ctx(o, r, { include }), TOM), { audience: 'print', today: TODAY, name: 'Tom Ek', ...extra }), screen = (o, ticks = {}, r = D30) => SV.model(SS.collect(ctx(o, r), TOM), { audience: 'screen', today: TODAY, name: 'Tom Ek', ticks });
  {
    const f = screen(store).fold;
    eq(f.found, ['Points: 34', 'Hall passes: 2', 'Reading log: 1 entry', 'Awards: 5', 'Fitness results: 7 tests'], 'the closed fold names what was found');
    eq([f.blocks.length, f.blocks.every(b => b.groups.length === 1 && b.groups[0].label === 'Print this too' && !b.groups[0].on && !b.groups[0].warn), f.nothing, f.printing], [5, true, '', ''], 'one block and one tick each, none of them on');
    eq(screen({ ...mach({ P1 }), ...awards([['Tom Ek', D]]) }).fold.nothing, 'Nothing was found under this name for these dates in: Points, Hall passes, Reading log and Fitness results.', 'one line names the tools where nothing was found');
    eq(screen(mach({ P1 })).fold.found, ['nothing found'], 'nothing at all');
    const base = sheet({ ...mach({ P1 }) }, {}), bare = sheet(store, {});
    eq(bare, base, 'with no tick the sheet is the very sheet of a child with nothing in these tools');
    ok(!screen(store).sections.some(s => FIVE.includes(s.source)), 'the five stand in the fold only');
    eq(SV.model(SS.collect(ctx(store, D30), TOM), { audience: 'print', today: TODAY }).sections.length, 0, 'a result nobody was asked about (no include) never prints');
    const m = sheet(store, { points: { [HIS]: true }, awards: { [HIS]: true }, fitness: { [HIS]: true }, passes: { [HIS]: true }, reading: { [HIS]: true } }), by = Object.fromEntries(m.sections.map(s => [s.source, s]));
    eq(m.sections.map(s => s.source), FIVE, 'ticked: each has its section'); eq(m.nothingText, SV.NOTHING_AT_ALL, '... beside the sentence on attendance, missing work and contacts');
    eq([by.points.summary, by.points.rows], [[['Points', '34']], []], 'paper: points are a number'); eq([by.passes.summary, by.passes.rows], [[['Hall passes', '2'], ['Minutes in all', '42']], []], 'paper: hall passes are two numbers');
    eq([by.awards.rows, by.awards.more], [[['Dec 5', 'Title 5'], ['Dec 4', 'Title 4'], ['Dec 3', 'Title 3']], '+2 more'], 'paper: three awards and how many more'); eq([by.fitness.columns, by.fitness.rows.length, by.fitness.more, by.fitness.keepNote], [['Test', 'Latest result'], 5, '+2 more', 'Results are kept without dates.'], 'paper: five results, no dates said');
    ok(m.sections.every(s => !s.notComplete && !s.byName && !s.href), 'paper: nothing is left out, and no word for the teacher');
    const fx = clone(store); fx[KEY.fitness].classes.P1.post = { 'Tom Ek|e0': '99' }; eq(sheet(fx, { fitness: { [HIS]: true } }).sections[0].rows[0], ['Test 2026-12-01', '99'], 'paper: the post-test is the latest result');
    const two = { ...mach({ P1, P2: [other] }), ...put('passes', { A: ['P1', N1, [['Tom Ek', D, 6]], IDS], B: ['P2', ['Tom Ek'], [['Tom Ek', E, 9]], { idoth: 'Tom Ek' }] }) }, g = screen(two).fold.blocks[0];
    eq([screen(two).fold.found[0], g.groups.map(x => x.head), g.groups.map(x => x.label), g.groups.map(x => x.warn), g.after], ['Hall passes: 2 lists to check', ['1 hall pass for Tom Ek under A, a list of P1', '1 hall pass for Tom Ek under B, a list of P2'], Array(2).fill('These are about Tom Ek. Print them too.'), [SV.HELD_WARNING, ''], ['If you tick only part of this, the sheet says that some records are not shown.']], 'held: every list with its own question, the warning once');
    const k = g.groups[0].key, t = sheet(two, { passes: { [k]: true } }).sections[0]; eq([t.summary, t.notComplete], [[['Hall passes', '1'], ['Minutes in all', '6']], true], 'held: one ticked prints that one and says that more is not shown');
    eq(sheet(two, { passes: Object.fromEntries(g.groups.map(x => [x.key, true])) }).sections[0].summary[0], ['Hall passes', '2'], 'held: both ticked are added up'); eq(screen(two, { passes: { [k]: true } }).fold.printing, 'Ticked to print: Hall passes', 'the closed fold says what is ticked');
    { const y = put('points', { P1: ['P1', N1, [['Tom Ek', D, 14]], IDS] }); y[KEY.points].sets.P1.points = { 'Tom Ek': -2 }; eq(sheet({ ...mach({ P1 }), ...y }, { points: { [HIS]: true } }, null).sections[0].summary, [['Points with a date', '14']], 'paper: all dates have no range'); }
    const outNow = clone(two); Object.values(outNow[KEY.passes].sets).forEach(s => { s.history = []; }); outNow[KEY.passes].sets.A.outNow = [{ name: 'Tom Ek', outMs: ms(TODAY) }]; eq(screen(outNow).fold.blocks[0].groups[0].label, '', 'what has nothing for paper has no tick');
    const o = put('points', { P1: ['P1', N1, [['Tom Ek', FAR, 5]], IDS] }); o[KEY.points].sets.P1.points = { 'Tom Ek': 3 };
    eq(sheet({ ...mach({ P1 }), ...o }, { points: { [HIS]: true } }).sections[0].summary, [['Points on the board now', '3']], 'paper: a number with no date is never the number of the last 30 days');
    o[KEY.points].sets.P1.history = write.points('P1', N1, [['Tom Ek', D, 14]], IDS).history; [3, -2, 0].forEach(n => { o[KEY.points].sets.P1.points = { 'Tom Ek': n }; const x = sheet({ ...mach({ P1 }), ...o }, { points: { [HIS]: true } }).sections[0], f = screen({ ...mach({ P1 }), ...o }).fold.blocks[0].groups[0].summary.map(p => p[0]);
      eq([x.summary, x.keepNote, f.includes('Points without a date')], [[[n ? 'Points with a date in this range' : 'Points', '14']], n ? 'Points that are not filed under a date yet are not in this number.' : '', n !== 0], 'paper: ' + n + ' without a date: the total says what it covers, and that there is more; the card has both numbers'); });
  }

  /* ---------- 4. random worlds ---------- */
  const SO = load(OLD).StudentSnapshot;
  const N = opt.worlds || 2000, seen = { sheets: 0, counted: 0, held: 0, limit: 0, empty: 0, unlinked: 0, ticks: 0, stricter: 0, same: 0, waits: 0 }; let wrong = 0, silent = 0, unasked = 0, inexact = 0, looser = 0, differ = 0;
  const noWhy = q => (q.groups ? { ...q, groups: q.groups.map(({ why, sure, ...g }) => g) } : q);      // the sentence that names the tool with the old name is new
  const say = (m, seed, x) => { if (!opt.quiet && wrong + silent + unasked + inexact + looser + differ < 6) console.log(`  FAIL ${m} (world ${seed}) ${JSON.stringify(x).slice(0, 700)}`); };
  for (let seed = 1; seed <= N; seed++) {
    const tagOf = {}, stand = {}, w = makeWorld(seed, SITE, X => five(X, tagOf, stand));
    Object.keys(w.cls).forEach(n => w.R.syncRecords(n, w.R.getRoster(n)));
    const pairs = pairsOf(w), places = [];      // read straight from the stored text, apart from the module
    ['points', 'passes'].forEach(s => Object.entries(w.get(KEY[s], { sets: {} }).sets).forEach(([sec, l]) => { Object.entries(l.idNames).forEach(([i, n]) => pairs.push(['#' + i, words(n)])); const full = new Set([].concat(...l.history.map(h => h.rows.filter(q => q.points || q.outMs).map(q => words(q.name))))); [...new Set(l.namesText.split('\n').concat(...l.history.map(h => h.rows.map(q => q.name))))].forEach(n => places.push([l.rosterName, words(n), full.has(words(n))])); }));
    Object.entries(w.get(KEY.reading, {})).forEach(([sec, l]) => { Object.entries(l.idNames).forEach(([i, n]) => pairs.push(['#' + i, words(n)])); [...new Set(l.roster.concat(Object.keys(l.logs)))].forEach(n => places.push([l.rosterName, words(n), Object.keys(l.logs).some(y => words(y) === words(n) && l.logs[y].length)])); });
    Object.entries(w.get(KEY.fitness, { classes: {} }).classes).forEach(([sec, l]) => { const full = Object.keys(l.results).map(k => k.split('|')[0]); l.roster.concat(full).forEach(n => places.push([sec, words(n), full.some(y => words(y) === words(n))])); });
    const read = k => w.get(k, null), without = k => (Object.values(KEY).includes(k) ? null : read(k));
    for (const n of Object.keys(w.cls)) for (const x of w.cls[n]) {
      const s = w.R.getStudents(n).find(y => norm(y.name) === norm(x.name)); if (!s) continue; seen.sheets++;
      const who = { id: s.id, name: s.name, preferred: s.preferred, rosterName: n }, names = [s.name, s.preferred].filter(Boolean), tied = walk(pairs, s.id, names);
      const c = { read, today: TODAY, range: null, maxRows: { attendance: 200, contacts: 200 } }, res = SS.collect(c, who), was = SO.collect(c, who);
      const waits = ['alc_v1', 'mwt_v1'].some(k => JSON.stringify(read(k) || {}).includes(`"ask":"${s.id}"`)); if (waits) seen.waits++;
      const same = JSON.stringify(SS.collect({ ...c, read: without }, who).slice(0, 4).map(noWhy)) === JSON.stringify(SO.collect({ ...c, read: without }, who)); if (!same && !waits) { differ++; say('the older four are not the same without these tools', seed, who); }
      was.forEach((a, i) => { const b = noWhy(res[i]), old = new Set(a.rows.map(String)), extra = b.rows.filter(q => !old.has(String(q)));
        if (JSON.stringify(a) === JSON.stringify(b)) seen.same++; else seen.stricter++;
        if (extra.length || (a.heldCount || 0) > (b.heldCount || 0) || (a.matchedBy === null && b.matchedBy !== null)) { looser++; say('an older source got looser', seed, [who, a.source, extra]); } });
      const rowsOf = q => q.rows.map(y => (q.source === 'fitness' ? y[0] : y[0]));
      const bare = SV.model(SS.collect({ ...c, include: {} }, who), { audience: 'print', today: TODAY, name: s.name }); if (bare.sections.some(y => FIVE.includes(y.source))) { unasked++; say('printed unasked', seed, who); }
      res.slice(4).forEach(q => {
        const shown = rowsOf(q), held = [].concat(...q.groups.filter(g => !g.counted).map(g => g.rows.map(y => y[0])));
        Object.entries(tagOf[q.source] || {}).forEach(([t, name0]) => {
          const his = w.truth[q.source + t] === x.k, sh = shown.includes(t);
          if (sh && !his) {
            const now = nameNow(w, q.source, t), hers = names.some(y => norm(y) === norm(now));
            const elsewhere = pairs.some(([i, nm]) => i !== '#' + s.id && nm === words(now)) || places.some(p => p[0] !== n && p[1] === words(now) && p[2]) || Object.keys(w.get('np_rosters', {})).some(y => y !== n && w.get('np_rosters', {})[y].some(z => words(z) === words(now))) || Object.values(w.get('crh_archived_students', {})).some(l => l.some(z => words(z) === words(now)));
            const moved = q.source !== 'awards' && q.source !== 'fitness' && pairs.some(([i, nm]) => i.replace(/^#(was:|now:|k\d+-)/, '#') === '#' + s.id && !names.some(y => words(y) === nm));
            const empty = places.some(p => p[0] !== n && p[1] === words(now) && !p[2]);      // the header's LIMIT: the only trace of the other child is a name with nothing under it, in a list without ids
            if (hers && !elsewhere && !moved) seen[empty ? 'empty' : 'limit']++; else { wrong++; say('another child\'s record is counted', seed, [q.source, t, name0, now, who, elsewhere, moved]); }
          } else if (sh) seen.counted++;
          else if (his) { if (q.groups.length + q.moreGroups > 0 && (held.includes(t) || q.moreGroups || q.groups.some(g => g.total > g.rows.length))) seen.held++; else if (tied.has(words(nameNow(w, q.source, t)))) { silent++; say('a record tied to the child is not said', seed, [q.source, t, nameNow(w, q.source, t), who]); } else seen.unlinked++; }
        });
        if (seed % 4 === 0) q.groups.forEach(g => { seen.ticks++;
          const r2 = SS.collect({ ...c, include: { [q.source]: { [g.key]: true } } }, who), pm = SV.model(r2, { audience: 'print', today: TODAY, name: s.name }).sections.filter(y => FIVE.includes(y.source)), want = g.summary.filter(p => p[2] === 'paper').map(p => [p[3] || p[0], p[1]]), rest = q.groups.length + q.moreGroups > 1;
          if (pm.length !== 1 || pm[0].source !== q.source || JSON.stringify(pm[0].summary) !== JSON.stringify(want) || pm[0].notComplete !== rest || pm[0].rows.length > 5) { inexact++; say('a tick does not print exactly its group', seed, [g, pm]); } });
      });
    }
  }
  ok(wrong === 0, `no counted record is another child's, but at the header's limits (${JSON.stringify(seen)})`); ok(silent === 0, 'every record of the child is counted, held or tied to nothing'); ok(unasked === 0, 'nothing prints unasked'); ok(inexact === 0, 'a tick prints exactly its group');
  ok(differ === 0, 'without these tools the four older sources are the very same'); ok(looser === 0, 'with them they are only ever stricter');
  if (!opt.quiet) { console.log('  worlds: ' + N + ' ' + JSON.stringify(seen)); ok(seen.counted > 100 && seen.held > 100 && seen.limit > 0 && seen.stricter > 30, 'the worlds hold every kind'); ok(seen.empty <= 5, 'an empty list is the only trace of another child in a handful of worlds at most'); }

  /* ---------- 5. a full store ---------- */
  if (!opt.quiet) {
    const o = fullStore(), who = { id: 'p5i34', name: 'Student 5-34', preferred: '', rosterName: 'P5' }, text = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])), c = { read: k => (own(text, k) ? JSON.parse(text[k]) : null), today: TODAY, range: YEAR };
    const time = (M, x) => { const t = []; for (let i = 0; i < 15; i++) { const a = process.hrtime.bigint(); M.collect(x, who); t.push(Number(process.hrtime.bigint() - a) / 1e6); } return t.sort((a, b) => a - b)[7]; };
    const mem = { ...c, read: k => (own(o, k) ? o[k] : null) }; time(SO, mem); time(SS, mem); const a = time(SO, mem), b = time(SS, mem), a2 = time(SO, c), b2 = time(SS, c);
    console.log(`  a full store: ${b.toFixed(1)} ms, the module before ${a.toFixed(1)} ms; with the reading of its text ${b2.toFixed(1)} and ${a2.toFixed(1)} ms (${(b2 / a2).toFixed(2)} times)`); ok(b < a * 1.5, 'a full store takes at most 1.5 times as long as before');
    eq(SS.collect(c, who).slice(4).map(q => q.matchedBy), ['id', 'id', 'id', null, null], 'and is read');
  }
  return { passed, failed };
}

/* The name a record stands under now, and the operations of the five tools as their pages do them (roster.js does the ids). */
function nameNow(w, source, t) {
  if (source === 'awards') return (w.get(KEY.awards, []).find(e => e.iso === t) || {}).name;
  if (source === 'fitness') { let n; Object.values(w.get(KEY.fitness, { classes: {} }).classes).forEach(c => { const e = c.events.find(y => y.name === t); if (e) n = Object.keys(c.results).find(k => k.endsWith('|' + e.id)).split('|')[0]; }); return n; }
  let n; Object.values(source === 'reading' ? w.get(KEY.reading, {}) : w.get(KEY[source], { sets: {} }).sets).forEach(l => { if (source === 'reading') Object.entries(l.logs).forEach(([k, es]) => { if (es.some(e => e.date === t)) n = k; }); else l.history.forEach(h => { if (h.tag === t) n = (h.rows.find(r => r.points || r.outMs) || {}).name; }); });
  return n;
}
function five({ OPS, TOOL, r, pick, w, R, cls, truth, day }, tagOf, stand) {
  const doc = s => w.get(KEY[s], s === 'reading' ? {} : s === 'fitness' ? { v: 2, current: '', classes: {} } : { current: null, sets: {} }), lists = (s, d) => (s === 'reading' ? d : s === 'fitness' ? d.classes : d.sets);
  const names = (s, l) => (s === 'reading' || s === 'fitness' ? l.roster : l.namesText.split('\n').filter(Boolean));
  const setNames = (s, l, a) => { if (s === 'reading') { l.roster = a.filter((n, i) => a.findIndex(y => y.toLowerCase() === n.toLowerCase()) === i); l.roster.forEach(n => { if (!l.logs[n]) l.logs[n] = []; }); } else if (s === 'fitness') l.roster = [...new Set(a)]; else l.namesText = a.join('\n'); };
  const follow = (s, l, a) => { const t = R.trackRenames(l.rosterName, a, l.idNames); l.idNames = t.idNames; t.renames.forEach(({ from, to }) => {
    if (s === 'reading') { if ((l.logs[to] || []).length) return; const i = l.roster.indexOf(from); if (i >= 0 && !l.roster.includes(to)) l.roster[i] = to; if (l.logs[from] !== undefined) { l.logs[to] = l.logs[from]; delete l.logs[from]; } } else l.history.forEach(h => h.rows.forEach(q => { if (q.name === from) q.name = to; })); }); };
  const sec = (s, n) => (s === 'fitness' ? pick([n, 'PE', n]) : pick(['A', 'B']));
  const at = (s, d, k) => lists(s, d)[k] || (lists(s, d)[k] = write[s]('', [], [], {}));
  const save = (s, d) => w.put(KEY[s], d), S4 = ['points', 'passes', 'reading', 'fitness'];
  OPS.loadList = n => { const s = pick(S4), d = doc(s), k = sec(s, n), l = at(s, d, k), a = R.getRoster(n); if (!a.length) return; if (s !== 'fitness') { l.rosterName = n; if (s === 'reading') follow(s, l, a); } setNames(s, l, a); if (s === 'points' || s === 'passes') follow(s, l, a); stand[s + k] = Object.fromEntries(cls[n].map(x => [norm(x.name), x.k])); save(s, d); };
  OPS.typeList = n => { const s = pick(S4), d = doc(s), k = sec(s, n), l = at(s, d, k); setNames(s, l, cls[n].map(x => x.name)); stand[s + k] = Object.fromEntries(cls[n].map(x => [norm(x.name), x.k])); save(s, d); };
  OPS.openTool = () => { const s = pick(S4.slice(0, 3)), d = doc(s); Object.values(lists(s, d)).forEach(l => follow(s, l, names(s, l))); save(s, d); };
  OPS.record = () => { const s = pick(S4), d = doc(s), k = pick(Object.keys(lists(s, d))); if (!k) return; const l = lists(s, d)[k], x = pick(names(s, l)), kid = x && (stand[s + k] || {})[norm(x)]; if (!kid) return; const t = day(), key = s === 'fitness' ? 'Test ' + t : t; truth[s + key] = kid; (tagOf[s] = tagOf[s] || {})[key] = x;
    if (s === 'points') l.history.unshift({ tag: t, date: longDate(t), iso: t, rows: [{ name: x, points: 1, pos: 1, neg: 0 }] }); else if (s === 'passes') l.history.unshift({ tag: t, date: longDate(t), dateMs: ms(t), rows: [{ name: x, outMs: ms(t), durationMin: 3 }] }); else if (s === 'reading') (l.logs[x] = l.logs[x] || []).push({ id: t, date: t, minutes: 5 }); else { l.events.push({ id: 'e' + t, name: key, type: 'count' }); l.results[x + '|e' + t] = '5'; } save(s, d); };
  OPS.award = n => { const x = pick(cls[n]); if (!x) return; const t = day(); truth['awards' + t] = x.k; (tagOf.awards = tagOf.awards || {})[t] = x.name; w.put(KEY.awards, w.get(KEY.awards, []).concat([{ id: 'a' + t, name: x.name, title: 'T', reason: '', iso: t }])); };
  TOOL.push('loadList', 'loadList', 'loadList', 'loadList', 'typeList', 'openTool', 'record', 'record', 'record', 'record', 'record', 'record', 'award', 'award');
}
function fullStore() {
  const rnd = rngOf(7), o = { np_rosters: {}, crh_students_v1: { version: 1, rosters: {} }, alc_v1: { v: 1, data: { sections: {} } }, mwt_v1: { v: 1, data: { sections: {} } }, pcl_entries_v1: [], pcl_idnames_v1: { roster: '', ids: {} }, [KEY.points]: { sets: {} }, [KEY.passes]: { sets: {} }, [KEY.reading]: {} };
  for (let s = 0; s < 6; s++) {
    const kids = Array.from({ length: 35 }, (_, i) => ({ id: `p${s}i${i}`, name: `Student ${s}-${i}` })), names = kids.map(x => x.name), P = 'P' + s, ids = Object.fromEntries(kids.map(x => [x.id, x.name])), days = {};
    o.np_rosters[P] = names; o.crh_students_v1.rosters[P] = { meta: {}, orphans: [], students: kids.map(x => ({ ...x, preferred: '', say: '' })) }; Object.assign(o.pcl_idnames_v1.ids, ids);
    for (let n = 0; n < 180; n++) days[isoAdd('2026-06-20', n)] = { a: Object.fromEntries(kids.map(x => [x.id, 'PATE'[Math.floor(rnd() * 4)]])), l: {} };
    o.alc_v1.data.sections[P] = { rosterName: P, students: kids, days };
    o.mwt_v1.data.sections[P] = { rosterName: P, students: kids, assignments: Array.from({ length: 60 }, (_, i) => ({ id: 'a' + i, title: 'Item ' + i, due: isoAdd('2026-08-15', i) })), cells: Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['a' + i, Object.fromEntries(kids.map(x => [x.id, 'MLE'[Math.floor(rnd() * 3)]]))])) };
    names.forEach(n => { for (let k = 0; k < 4; k++) o.pcl_entries_v1.push({ id: 'e' + s + k + n, student: n, date: isoAdd('2026-09-01', k * 9), method: 'Email', reason: 'Other', outcome: 'o'.repeat(200) }); });
    o[KEY.points].sets[P] = { ...write.points(P, names, [], ids), history: Array.from({ length: 90 }, (_, i) => { const iso = isoAdd('2026-12-20', -i); return { date: longDate(iso), iso, rows: names.map(n => ({ name: n, points: Math.floor(rnd() * 6), pos: 2, neg: 1, goal: null, notes: [] })) }; }) };
    o[KEY.passes].sets[P] = { ...write.passes(P, names, [], ids), history: Array.from({ length: 180 }, (_, i) => { const iso = isoAdd('2026-12-20', -i); return { date: longDate(iso), dateMs: ms(iso), rows: Array.from({ length: 6 }, () => ({ name: names[Math.floor(rnd() * 35)], destLabel: 'Restroom', outStr: '10:00 AM', outMs: ms(iso), outHour: 10, inStr: '10:05 AM', durationMin: 5, note: '' })) }; }) };
    o[KEY.reading][P] = write.reading(P, names, [].concat(...names.map(n => Array.from({ length: 60 }, (_, i) => [n, isoAdd('2026-12-20', -2 * i)]))), ids);
  }
  return o;
}

const base = suite(SRC);
console.log(`snapshot-tools: ${base.passed} passed, ${base.failed} failed`);
let bad = base.failed;
if (!process.argv.includes('--no-mutants')) {
  const MUT = [
    ['snap', 'his id beside the name is proof enough', "&& alone(all, w, key, { five: true, list: l }), old", "&& (!!(l && l.ids[w.id] === name) || alone(all, w, key, { five: true, list: l })), old"],
    ['snap', 'nobody else is asked for', "&& alone(all, w, key, { five: true, list: l }), old", ", old"],
    ['snap', 'moved by the tool is his', "old = now && three ? oldNames(all, w) : []", "old = []"],
    ['snap', 'moved: a kept-apart id does not count', "var apart = saidApart(x, w.id);", "var apart = false;"],
    ['snap', 'moved: 042 too', "three = source !== 'awards' && source", "three = source"],
    ['snap', 'the five lists are no place for a namesake', "out.lists.forEach(function (l) {", "[].forEach(function (l) {"],
    ['snap', 'twice in a list is once', "l.toks[t] > 1 ? 'twice' : 'list'", "'list'"],
    ['snap', 'the ids beside the names are not read', "add(id, l.ids[id],", "if (0) add(id, l.ids[id],"],
    // fix pass 1
    ['snap', '1: (earlier) is no namesake', "add('', earlierOf(n), '', l.cls, 'earlier', on);", ""],
    ['snap', '1: held in the tool that was answered too', "if (x.at === 'earlier' && l && l.earlier[t]) return false;", ""],
    ['snap', '1: answered in one tool is answered in all', "if (x.at === 'earlier' && l && l.earlier[t]) return false;", "if (x.at === 'earlier' && l) return false;"],
    ['snap', '1: 013 is not read', "if (root.NameRecords.earlierOf(n)) got[n] = true;", ""],
    ['snap', '1: a name kept off the roster is his', "add('', n, '', l.cls, 'kept', on);", ""],
    ['snap', '1: a typed name that 123 keeps is his', "st.kept && !realId(st.id) ? 'kept' :", ""],
    ['snap', '2: an empty list casts doubt', "if (l.holds[t] || !any[t]) out.rows.push(", "if (1) out.rows.push("],
    ['snap', '2: a day of zeros is a record', "(num(r.points) || num(r.pos) || num(r.neg) || arr(r.notes).length)) holds", "true) holds"],
    ['snap', '2: a list with records casts no doubt', "l.holds[tok(n)] = true;", ""],
    ['snap', '2 (b): a list of no class is the class most of its names are on', "      out.push(l);\n    }\n    function lines", "      var np = readDoc(ctx, 'np_rosters') || {}, ts = Object.keys(l.toks), on = Object.keys(np).map(function (r) { return [r, ts.filter(function (t) { return arr(np[r]).some(function (n) { return tok(n) === t; }); }).length]; }).sort(function (a, b) { return b[1] - a[1]; }); if (!own(np, l.cls) && on[0] && on[0][1] >= 3 && on[0][1] >= ts.length * 0.75 && !(on[1] && on[1][1] >= ts.length / 2)) l.cls = on[0][0];\n      out.push(l);\n    }\n    function lines"],
    // fix pass 2
    ['snap', '1: two ids beside one name are one child', "      if (x.id && w.id) return x.id !== w.id;\n", "      if (x.id && w.id) return x.id !== w.id && !(x.list && w.names[normName(x.list.ids[w.id])]);\n"],
    ['snap', '2: the awards under the old name are silent', "      if (source === 'awards') res.leftNote = leftAwards(", "      if (0) res.leftNote = leftAwards("],
    ['snap', '2: ... said in a list that he is in', "!Object.keys(x[3]).some(function (y) { return L.toks[y]; })", "true"],
    ['snap', '3: a reason that cannot be cleared is passed over', "if (!t) stuck = true; else if", "if (!t) stuck = false; else if"],
    ['snap', '3: any typed list is his class', "if (!looksHis(l ? l.toks : names)) return '';", ""],
    ['snap', '3: 060 has the class already', "return all.lists.some(function (y) { return y.source === 'fitness' && y.cls === cls; }) ? '' :", "return false ? '' :"],
    ['snap', '3: kept apart can be cleared', "      else stuck = true;\n", ""],
    ['snap', '3: 013 is not named', "contracts: 'the Lab Safety Contract Tracker' }", "contracts: '' }"],
    ['snap', '3: the tool with the old name is not named', "return t.length ? t.join(' ') +", "return false ? t.join(' ') +"],
    ['snap', '3: marks that wait for him are not his to see', "if (asksFor(x, w)) { L.toks[x.t] = true;", "if (0) { L.toks[x.t] = true;"],
    ['snap', '3: ... with no word of where to answer', "return asksFor(x, w) ? TOOLS", "return 0 ? TOOLS"],
    ['view', '3: the sentence takes the warning away', "g.sure ? '' : HELD_WARNING", "g.why ? '' : HELD_WARNING"],
    ['snap', '4: the total does not say what it covers', "board ? 'Points with a date' + (o.open ? '' : ' in this range') : true", "true"],
    ['snap', '4: the number without a date beside the total', "board && !o.n && !o.undated ?", "board ?"],
    ['view', '3: the sentence stands at every tool', "if (above['=' + why])", "if (0)"],
    ['tools', '4: nothing is said of what is left out', "res.boardLeft ? BOARD_LEFT : ''", "''"],
    ['snap', '4: a 0 without a date is something left out', "out.n > 0 && out.sum[3] !== 0;", "out.n > 0 && out.live;"],
    ['snap', '060 is not a place', "list('fitness', name, {", "(function () {})('fitness', name, {"],
    ['snap', 'names of removed students are not looked at', "l.names[n] = true; if (!l.toks[tok(n)]) l.toks[tok(n)] = 1;", ""],
    ['snap', 'a name left behind is silent', "res.leftNote = old.length ?", "res.leftNote = false ?"],
    ['snap', 'held is silent', "else res.heldCount++;", "else if (g.counted) res.heldCount++;"],
    ['snap', 'the sheet prints what is counted', "if (sheet ? i < MAX_GROUPS && ticked(ctx, source, g.key) : g.counted)", "if (g.counted || (sheet && i < MAX_GROUPS && ticked(ctx, source, g.key)))"],
    ['snap', 'points: the board is added to the days', "pair('Points', o.sum[0], board", "pair('Points', o.sum[0] + o.sum[3], board"],
    ['snap', 'points: the board is not said', "out.live = true;", ""],
    ['snap', 'points: negative on paper', "pair('Negative', o.sum[2])", "pair('Negative', o.sum[2], true)"],
    ['snap', 'points: the UTC day', "return local && (local === iso || addDays(local, 1) === iso || addDays(iso, 1) === local) ? local : iso;", "return iso;"],
    ['snap', 'points: zeros are a day', "|| !(num(r.points) || num(r.pos) || num(r.neg))", ""],
    ['snap', 'undated counts under a range', "if (!iso && !rg.open) { out.undated++; return; }\n        out.n++;\n        [0", "out.n++;\n        [0"],
    ['snap', 'passes: undated counts under a range', "if (!iso && !rg.open) { out.undated++; return; }\n        out.n++;\n        if (min === null) out.sum[2]++", "out.n++;\n        if (min === null) out.sum[2]++"],
    ['snap', 'passes: today left out', "arr(p.section.log).forEach(function (r) { add(r, ''); });", ""],
    ['snap', 'reading: finished books without the words', "'Books finished, all dates'", "'Books finished'"],
    ['snap', 'the oldest day kept is not said', "res.keptFrom = oldest && (rg.from === null || rg.from < oldest) ? oldest : '';", "res.keptFrom = '';"],
    ['snap', 'said when the dates start later', "res.keptFrom = oldest && (rg.from === null || rg.from < oldest) ? oldest : '';", "res.keptFrom = oldest;"],
    ['snap', 'fitness: a deleted test is silent', "pair('Results of a deleted test, not listed', o.sum[0])", "pair('Results', '')"],
    ['snap', 'a failed read is nothing found', "res.failed = true; res.note = '';", ""],
    ['tools', 'prints unasked', "if (res.asked !== true || !(res.included > 0)) return;", ""],
    ['tools', 'screen numbers on paper', "!paper || p[2] === 'paper'", "true"],
    ['tools', 'four awards', "awards: 3", "awards: 4"], ['tools', 'six results', "fitness: 5", "fitness: 6"], ['tools', 'rows of points on paper', "awards: 3", "awards: 3, points: 9"],
    ['tools', 'more is not said', "more: cap && res.total > rows.length ?", "more: false ?"],
    ['tools', 'the gap is not said', "notComplete: res.heldCount !== 0", "notComplete: false"],
    ['tools', 'fitness: the pre-test is the latest', "r[2] || r[1]", "r[1]"],
    ['tools', 'no-date is not said', "[dated(res) ? '' : NO_DATES_PAPER", "[''"],
    ['tools', 'nothing found is not said', "none.push(res.label); return;", "return;"],
    ['tools', 'held asks like counted', "g.counted ? 'Print this too'", "true ? 'Print this too'"],
    ['view', 'no warning', "g.sure ? '' : HELD_WARNING", "''"],
    ['view', 'the five stand among the four', "return !more || !more.owns(r.source);", "return true;"],
    ['view', 'nothing at all hides what is ticked', "if (more) out.sections = out.sections.concat(", "if (more && !out.nothing) out.sections = out.sections.concat("]
  ];
  let killed = 0;
  for (const [f, name, a, b] of MUT) {
    if (SRC[f].split(a).length !== 2) { bad++; console.log(`  FAIL mutant "${name}": its text stands ${SRC[f].split(a).length - 1} times`); continue; }
    let r; try { r = suite({ ...SRC, [f]: SRC[f].replace(a, () => b) }, { quiet: true, worlds: 40 }); } catch (e) { r = { failed: 1 }; }
    if (r.failed) killed++; else { bad++; console.log(`  FAIL mutant "${name}" survived`); }
  }
  console.log(`snapshot-tools: ${killed}/${MUT.length} mutants killed`);
}
process.exit(bad ? 1 : 0);
