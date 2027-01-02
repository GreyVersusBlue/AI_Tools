// hub-said.test.mjs: what a tick in 006's question is worth in the other tools (AI-513): LeaveAsk.hub, and its one use in LeaveAsk.plan() (123, 124),
// NameRecords.plan() (001, 008, 013, 033), GroupNames.change() (002, 022, 027), ContactCore.renames() (068) and the Student snapshot.
//
//   node Tools/missing-work-tracker/test/hub-said.test.mjs   (npm run test:hub-said)
//
// Every condition has a case, and a mutant without the condition that the cases have to catch. Invented children only.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const FILES = { ask: 'Tools/missing-work-tracker/leave-ask.js', names: '_shared/name-records.js', grouping: '_shared/grouping.js', groups: 'Tools/grouping/group-names.js', roles: 'Tools/group-team-generator/gtg-memory.js', contacts: 'Tools/parent-contact-log/pcl-core.js', hub: 'Tools/class-roster-hub/hub-names.js', snap: '_shared/student-snapshot.js', work: 'Tools/missing-work-tracker/mw-core.js' };
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, readFileSync(resolve(ROOT, f), 'utf8')]));
function load(change = {}) {
  const c = vm.createContext({ console, Intl });
  for (const k of Object.keys(FILES)) vm.runInContext(change[k] || SRC[k], c, { filename: FILES[k] });
  c.SRC_ASK = change.ask || SRC.ask;
  return c;
}
const J = JSON.stringify;
/* another page with the same code */
const load2 = c => { const w = vm.createContext({ console, Intl }); vm.runInContext(c.SRC_ASK, w); return w; };

/* 006's record: [id, name, lines] in a class; off = the archived ones */
const rec = ([id, name, m]) => Object.assign({ id, name, preferred: '', say: '' }, m ? { mended: m } : {});
const db = (classes, off = {}) => ({ version: 1, rosters: Object.fromEntries(Object.entries(classes).map(([c, l]) => [c, Object.assign({ meta: {}, students: l.map(rec), orphans: [] }, off[c] ? { archived: off[c].map(rec) } : {})])) });
const lists = classes => Object.fromEntries(Object.entries(classes).map(([c, l]) => [c, l.map(x => x[1])]));
const TOM = ['Tom Ek', 'Tom B. Ek'];

function checks(c, full) {
  const bad = []; let n = 0;
  const eq = (a, b, t) => { n++; if (J(a) !== J(b)) bad.push(`${t}: got ${J(a)}, want ${J(b)}`); };
  const H = c.LeaveAsk.hub;

  /* ---- the reader ---- */
  const says = (classes, from = 'Tom Ek', to = 'Tom B. Ek', o = {}) => H.reader(db(classes, o.off), o.lists || lists(classes), 'marks' in o ? o.marks : null)(o.id === undefined ? 'i1' : o.id, from, to);
  const P1 = (...more) => ({ P1: [['i1', 'Tom B. Ek', [TOM]], ['i2', 'Ada Ruiz'], ...more] });
  eq(says(P1()), true, 'read: one tick');
  eq(says(P1(), 'tom  ek', 'Ek, Tom B.'), true, 'read: the same words of both names');
  eq(says({ P1: [['i1', 'Tom B. Ek']] }), false, 'read: no tick (a rename from before, an older page)');
  eq(says(P1(), 'Tom Ek', 'Tom B. Ek', { id: 'i2' }), false, 'read: another id');
  eq(says(P1(), 'Tom Ek', 'Tom B. Ek', { id: '' }), false, 'read: no id');
  eq(says(P1(), 'Tim Ek'), false, 'read: a name that no line begins with');
  eq(says({ P1: [['i1', 'Tom C. Ek', [TOM]]] }, 'Tom Ek', 'Tom C. Ek'), false, 'read: the lines do not lead to the name of now');
  eq(says({ P1: [['i1', 'Tom C. Ek', [TOM]]] }), false, 'read: they lead to a name that is not the one of now');
  eq(says({ P1: [['i1', 'Tom C. Ek', [TOM, ['tom b. ek', 'Tom C. Ek']]]] }, 'Tom Ek', 'Tom C. Ek'), true, 'read: two ticks in a row');
  eq(says({ P1: [['i1', 'Tom Ek', [TOM, TOM.slice().reverse()]]] }, 'Tom B. Ek', 'Tom Ek'), true, 'read: and back again');
  eq(says({ P1: [['i1', 'Tom B. Ek', [['Tom B. Ek', 'Tom Ek']]]] }), false, 'read: a line is not read backwards');
  eq(says({ P1: [['i1', 'Tom B. Ek', [TOM, 'Tom Ek']]] }), false, 'read: a name that somebody else has had');
  eq(says({ P1: [['i1', 'Tom B. Ek', [TOM, 'Tom B. Ek']]] }), false, 'read: ... the new one');
  eq(says({ P1: [['i1', 'Tom C. Ek', [TOM, ['Tom B. Ek', 'Tom C. Ek'], 'Tom B. Ek']]] }, 'Tom Ek', 'Tom C. Ek'), false, 'read: ... one on the way');
  eq(says(P1(['i3', 'Ek, Tom'])), false, 'read: a namesake of the old name in the class');
  eq(says({ ...P1(), P2: [['i3', 'Tom Ek']] }), false, 'read: ... in another class');
  eq(says({ ...P1(), P2: [['i3', 'Tom B. Ek']] }), false, 'read: a namesake of the new name in another class');
  eq(says(P1(), ...TOM, { off: { P1: [['i3', 'Tom Ek']] } }), false, 'read: ... among the archived students');
  eq(says(P1(), ...TOM, { lists: { P1: ['Tom B. Ek', 'Ada Ruiz'], P2: ['Tom Ek'] } }), false, 'read: a name of the Name Picker, without a record');
  eq(says(P1(), ...TOM, { lists: { P1: ['Ada Ruiz'] } }), false, 'read: he is not on the list (taken off elsewhere)');
  eq(says({ P1: [['i2', 'Ada Ruiz']] }, ...TOM, { off: { P1: [['i1', 'Tom B. Ek', [TOM]]] } }), false, 'read: he is archived');
  eq(says(P1(), ...TOM, { off: { P1: [['i3', 'Tom B. Ek']] } }), false, 'read: somebody of the new name is archived');
  eq(says({ P1: [['i2', 'Ada Ruiz']] }, ...TOM, { off: { P1: [['i1', 'Tom B. Ek', [TOM]]] }, lists: { P1: ['Ada Ruiz', 'Tom B. Ek'] } }), false, 'read: he is archived, and the Name Picker has one of his name');
  eq(says({ ...P1(), P2: [['i1', 'Tom B. Ek', [TOM]]] }), true, 'read: the same student in two classes');
  eq([says({ P1: [['i1', 'Tom B. Ek', 'junk']] }), says({ P1: [['i1', 'Tom B. Ek', [null, 7, '', ' ', [1, 2], ['a'], ['a', 'b', 'c'], { 0: 'x' }]]] }), H.reader(null, null, null)('i1', ...TOM), H.now()('i1', ...TOM)], [false, false, false, false], 'read: junk, and no store');

  /* the Name Picker changes the list and not the records: the one who has the name now can be another child with the id of the first */
  const L = (...l) => ({ lists: { P1: l } }), N2 = 'Tom B. Ek';
  eq(says(P1(), ...TOM, L('Ada Ruiz', N2)), false, 'read: the list is in another order than 006 stored it');
  eq(says(P1(), ...TOM, L(N2, 'Ada Ruiz', 'Bo Li')), false, 'read: ... has one more');
  eq(says(P1(), ...TOM, L(N2)), false, 'read: ... has one less');
  eq(says(P1(), ...TOM, L('Zed Oak', N2)), false, 'read: ... is another class with the same name in it');
  eq(says(P1(), ...TOM, L('tom b. ek', 'Ada Ruiz')), false, 'read: ... is written another way');
  eq(says(P1(), ...TOM, L('Tom  B. Ek ', 'Ada Ruiz')), true, 'read: spaces say nothing');
  eq(says({ ...P1(), P2: [['i1', N2, [TOM]], ['i4', 'Bo Li']] }, ...TOM, { lists: { P1: [N2, 'Ada Ruiz'], P2: ['Bo Li', N2] } }), false, 'read: the same student in two classes, and one of them was changed there');
  eq(says({ ...P1(), P2: [['i4', 'Bo Li']] }, ...TOM, { lists: { P1: [N2, 'Ada Ruiz'], P2: ['Zed Oak'] } }), true, 'read: a class changed there that has neither of the two names says nothing');
  const sp = (classes, l, o = {}) => Object.assign({}, H.loose(db(classes, o.off), l, o.marks));
  eq(sp(P1(), { P1: [N2, 'Ada Ruiz'] }), {}, 'loose: a class as it was stored is left alone');
  eq(sp(P1(), { P1: ['Ada Ruiz', 'Kai Day'] }), { i1: [N2, 'Tom Ek'], i2: ['Ada Ruiz'] }, 'loose: the list is another one: the name of now and every name of the lines');
  const five = { P1: ['A', 'B', 'C', 'D', 'E'].map((n, i) => ['i' + i, n]) }, who = (...l) => Object.keys(sp(five, { P1: l })).join();
  eq([who('A', 'B', 'C', 'D', 'E', 'F'), who('A', 'B', 'F', 'C', 'D', 'E'), who('A', 'B', 'D', 'E'), who('A', 'B', 'D', 'E', 'C'), who('B', 'A', 'C', 'D', 'E'), who('B', 'C', 'D', 'E', 'A'), who('E', 'D', 'C', 'B', 'A')], ['', '', 'i2', 'i2', 'i0,i1', 'i0', 'i0,i1,i2,i3,i4'], 'loose: no line: who is in his place among the others is left alone, who is off or moved is not');
  eq([who('A', 'X', 'Y', 'Z'), who('A', 'B', 'X', 'Y'), who('A', 'B', 'C', 'X', 'Y', 'Z'), who('A', 'B', 'X'), who('A', 'B', 'C', 'X', 'Y')], ['i0,i1,i2,i3,i4', 'i0,i1,i2,i3,i4', 'i0,i1,i2,i3,i4', 'i0,i1,i2,i3,i4', 'i3,i4'], 'loose: ... and nobody is, when half of the class or of the list is new');
  eq(sp({ P1: [['i1', N2, [N2]], ['i2', 'Ada Ruiz']] }, { P1: ['Ada Ruiz', 'Bo Li', 'Cy Poe'] }), { i2: ['Ada Ruiz'] }, 'loose: what is spent is not said again');
  eq(sp({ P1: [['i1', N2, [N2]], ['i2', 'Ada Ruiz', ['Ada Ruiz']]] }, {}), {}, 'loose: ... of nobody');
  eq(sp(P1(), {}), { i1: [N2, 'Tom Ek'], i2: ['Ada Ruiz'] }, 'loose: the class is gone');
  eq(sp({ P1: [['i1', N2, ['Tim Ek', TOM]], ['i2', 'Ada Ruiz', [['Ada R.', 'Ada Ruiz']]]], P2: [['i3', 'Bo Li', [['Bob Li', 'Bo Li']]]] }, { P1: ['Ada Ruiz'], P2: ['Bo Li'] }), { i1: [N2, 'Tom Ek'], i2: ['Ada Ruiz', 'Ada R.'] }, 'loose: all with a line of that class, and no other class');
  eq(sp({ P1: [['i2', 'Ada Ruiz']] }, { P1: ['Bo Li'] }, { off: { P1: [['i1', N2, [TOM]]] } }), { i2: ['Ada Ruiz'] }, 'loose: an archived student is not on the list, and is not meant');
  eq(sp({ ...P1(), P2: [['i1', N2, [TOM]]] }, { P1: [N2, 'Ada Ruiz'], P2: [] }), { i1: [N2, 'Tom Ek'] }, 'loose: a student of two classes');
  eq(sp({ 'P  3': [['i1', N2]] }, {}), {}, 'loose: a class that an older version left under a name with two spaces stays as it is');
  eq([sp({ P1: [['i2', 'Ada Ruiz', ['Ada R.']]] }, { P1: [] }), J(H.loose(null, null)), J(H.loose({ rosters: 7 }, {}))], [{ i2: ['Ada Ruiz'] }, '{}', '{}'], 'loose: a name that is spent before, and junk');

  /* the marks of the Name Picker: what it stores when a list becomes another one; a store of its own for each case. size = what fits into it */
  const marks = (classes, steps, o = {}) => {
    const w = load2(c), box = { text: o.text === undefined ? null : o.text, n: 0 }, put = t => { if (t !== null && t.length > (o.size === undefined ? 1e6 : o.size)) throw new Error('full'); box.text = t; box.n++; };
    w.localStorage = { getItem: k => (k === 'np_ticks_off' ? box.text : (o.store || {})[k] || null) };
    for (const [was, now] of steps) w.LeaveAsk.hub.mark(put, db(classes), { P1: was }, { P1: now });
    return { box, put, hub: w.LeaveAsk.hub, m: w.LeaveAsk.hub.marks(), says: (...a) => c.LeaveAsk.hub.reader(db(classes), lists(classes), w.LeaveAsk.hub.marks())(...a) };
  }, AS = [N2, 'Ada Ruiz'];
  const off = marks(P1(), [[AS, ['Ada Ruiz']], [['Ada Ruiz'], AS]]);
  eq([off.says('i1', ...TOM), Object.keys(off.m || {}).join(), /Ek|Ada/.test(off.box.text), off.box.n], [false, 'i1,i2', false, 2], 'mark: off, saved, and the same list again: no tick counts, no name is written, and it is said once');
  eq(marks(P1(), [[AS, AS]]).box.n, 0, 'mark: the same list stored again costs nothing');
  eq(marks({ P1: [['i1', 'A'], ['i2', 'B'], ['i3', 'C']] }, [[['A', 'B', 'C'], ['A', 'B', 'C', 'D']]]).box.n, 0, 'mark: ... nor does one more on a list without a tick');
  eq(marks(P1(), [[['Ada Ruiz'], AS]]).says('i1', ...TOM), false, 'mark: the list had been changed by something else before this save, and is as it was after it');
  eq(marks({ P1: [['i1', 'Tom Ek'], ['i2', 'Ada Ruiz'], ['i3', 'Bo Li']] }, [[['Tom Ek', 'Ada Ruiz', 'Bo Li'], ['Ada Ruiz', 'Bo Li']]]).m, { i1: off.hub.hash('Tom Ek') }, 'mark: nobody mended: only the one who is off');
  eq(says({ P1: [['i1', N2, [TOM]], ['i2', 'Ada Ruiz']] }, ...TOM, { marks: { i2: off.hub.hash(N2) + ' ' + off.hub.hash('Tom Ek') } }), true, 'mark: of another student');
  eq([['Tom Ek'], [N2], ['Zoe', 'ek,  TOM']].map(l => says(P1(), ...TOM, { marks: { i1: l.map(off.hub.hash).join(' ') } })), [false, false, false], 'mark: either name, in any spelling');
  eq(says({ P1: [['i1', 'Tom C. Ek', [TOM, [N2, 'Tom C. Ek']]]] }, 'Tom Ek', 'Tom C. Ek', { marks: { i1: off.hub.hash(N2) } }), false, 'mark: a name on the way');
  eq(says({ P1: [['i1', 'Tom D. Ek', [['Tom C. Ek', 'Tom D. Ek']]]] }, 'Tom C. Ek', 'Tom D. Ek', { marks: { i1: off.hub.hash(N2) } }), true, 'mark: a later name of the same student is followed again');
  eq([0, undefined, [], 'x', { i1: 7 }].map(m => says(P1(), ...TOM, { marks: m })), [false, false, false, false, false], 'mark: 0, and anything that cannot be read: no tick counts');
  eq(['', 'x', '0', '[]', '7'].map(t => marks(P1(), [], { text: t }).m), [0, 0, 0, 0, 0], 'marks: junk in the store');
  eq([61, 60, 1, 0].map(size => marks(P1(), [[AS, []]], { size }).box.text), ['0', null, null, null], 'mark: no room for it: 0, but only where sixty more would fit behind it; else nothing, and no word'); eq(marks(P1(), [[AS, []]], { text: '0' }).box.n, 0, 'mark: 0 stays 0');
  eq(marks(P1(), [[AS, []]], { size: 20, text: '{"i9":"abcdefgh"}' }).box.text, '0', 'mark: no room for more beside what is there: 0 in its place, which is shorter');
  eq(marks(P1(), [[AS, []]], { size: 90 }).box.text, '0', 'mark: it fits, and hardly anything after it would: 0');
  const two = marks(P1(), [[AS, []]]), mark1 = two.box.text || '{}'; two.box.text = J({ i9: 'x' }); two.hub.mark(two.put); eq([(two.m || {}).i1, JSON.parse(two.box.text).i9, JSON.parse(two.box.text).i1], [JSON.parse(mark1).i1, 'x', JSON.parse(mark1).i1], 'mark: another window wrote an old copy over it: put back beside what is there'); const at = two.box.n; two.hub.mark(two.put); eq(two.box.n, at, 'mark: ... once');
  const fit = (size, need, text = '{"i1":"abcdef"}', most) => { const x = marks(P1(), [], { text, size: most }); let did = 0; const r = x.hub.room(x.put, () => { if ((x.box.text === null ? 0 : x.box.text.length + 1) + need > size) throw new Error('full'); did++; }); return [r, x.box.text, did]; };
  eq([fit(20, 18), fit(20, 20, undefined, 20), fit(20, 21), fit(20, 1, null)], [[true, '0', 1], [true, null, 1], [false, '{"i1":"abcdef"}', 0], [false, null, 0]], 'room: cut down, taken off where 0 would fill the store, and all as it was when that does not help');
  eq([[null], ['{"i1":"a"}'], ['{"i1":"a"}', J(db(P1()))], ['{"i1":"a"}', J(db({ P1: [['i2', 'Ada Ruiz']] }))], ['0', J(db(P1()))], ['0', '{"rosters":{}}'], ['{"i1":"a"}', null, J(db(P1()))]].map(([text, a, b]) => marks({}, [], { text, store: { crh_students_v1: a, crh_archive_v1: b } }).hub.idle()), [true, true, false, true, false, true, false], 'idle: the marks may go only when nobody of whom they speak is in 006');
  eq([H.joined('{"i1":"a","i2":"b"}', '{"i2":"c","i3":"d"}'), H.joined('{"i1":"a"}', null), H.joined('{"i1":"a"}', '0'), H.joined('junk', '{}'), H.joined('{"i1":"a"}', '{"i1":"a"}')], ['{"i1":"a","i2":"b c","i3":"d"}', '{"i1":"a"}', '0', '0', '{"i1":"a"}'], 'joined: those of the file and those of here');
  eq([H.hasSpent(db(P1())), H.hasSpent(db({ P1: [['i1', N2, [TOM, 'x']]] })), H.hasSpent(null)], [false, true, false], 'hasSpent');

  /* out of a backup */
  const rs = (f, h) => { const t = H.restored(typeof f === 'string' ? f : J(f), typeof h === 'string' || h === null ? h : J(h)); return /^\{/.test(t) ? Object.fromEntries([...t.matchAll(/"id":"(i\d)"[^}]*?"mended":(\[.*?\])[,}]/g)].map(m => [m[1], JSON.parse(m[2])])) : t; };
  eq([rs(db(P1()), null), rs(db({ P1: [['i1', N2, ['Tim Ek', TOM]]] }), db(P1()))], [{}, { i1: ['Tim Ek'] }], 'restored: a line out of a file says nothing, a spent name stays spent');
  eq(rs(db({ P1: [['i1', 'Tom Ek']] }), db({ P1: [['i1', 'Tom Ek', ['Tom Ek']]] })), { i1: ['Tom Ek'] }, 'restored: ... and what is spent here, too');
  eq(rs({ version: 1, rosters: [{ name: 'Old', names: [N2], students: [rec(['i1', N2, [TOM]])], archivedRecords: [rec(['i2', 'Ada Ruiz', [['A', 'Ada Ruiz']]])] }], years: [] }, 'junk'), {}, 'restored: archived classes');
  const plainText = '{ "version": 1,  "rosters": {} }'; eq([H.restored(plainText, plainText) === plainText, H.restored('junk "mended"', null), H.restored(undefined, null) === undefined], [true, 'junk "mended"', true], 'restored: without a tick it is the text of the file, byte for byte');

  /* ---- what the Save writes ---- */
  const write = (classes, same, o = {}) => { const d = db(classes, o.off), had = H.had(o.was || d, o.before, null, o.marks); H.store(d, { had, same, lists: o.lists || lists(classes), away: o.away, shelf: o.shelf, marks: o.marks }); return Object.fromEntries(['P1', 'P2'].flatMap(k => (d.rosters[k] ? d.rosters[k].students.concat(d.rosters[k].archived || []) : [])).filter(r => r.mended).map(r => [r.id, r.mended])); };
  const now = { P1: [['i1', 'Tom B. Ek'], ['i2', 'Ada Ruiz']] }, tick = [{ id: 'i1', from: 'Tom Ek', to: 'Tom B. Ek' }];
  eq(write(now, tick), { i1: [TOM] }, 'write: a tick');
  eq(write(now, []), {}, 'write: none');
  eq(write(now, [{ id: 'i1', from: 'Ek, Tom B.', to: 'Tom B. Ek' }]), {}, 'write: the same words are no line');
  eq(write({ P1: [['i1', 'Tom B. Ek', [TOM]]] }, []), { i1: [TOM] }, 'write: the lines stay at the next save');
  eq(write(P1(), [], { before: { P1: [N2, 'Ada Ruiz'] } }), { i1: [TOM] }, 'write: ... when the list was the one of the records before it');
  eq(write(P1(), [], { before: { P1: ['Ada Ruiz', N2] } }), { i1: [N2, 'Tom Ek'], i2: ['Ada Ruiz'] }, 'write: a list that the Name Picker changed: the save does not bring the line back');
  const plain = b => write({ P1: [['i1', 'Tom B. Ek'], ['i2', 'Ada Ruiz'], ['i3', 'Bo Li']] }, tick, { was: db({ P1: [['i1', 'Tom Ek'], ['i2', 'Ada Ruiz'], ['i3', 'Bo Li']] }), before: { P1: b } });
  eq([plain(['Tom Ek', 'Ada Ruiz', 'Bo Li', 'Cy Poe']), plain(['Ada Ruiz', 'Bo Li', 'Tom Ek']).i1], [{ i1: [TOM] }, ['Tom Ek']], 'write: a tick after the Name Picker changed the list: for one in his place, and not for one who may have been exchanged');
  eq(write({ P1: [['i1', 'Tom C. Ek'], ['i2', 'Ada Ruiz']] }, [{ id: 'i1', from: N2, to: 'Tom C. Ek' }], { was: db(P1()), before: { P1: ['Ada Ruiz', N2] } }), { i1: [N2, 'Tom Ek'], i2: ['Ada Ruiz'] }, 'write: ... nor does a new tick lead on from there');
  const h1 = off.hub.hash;
  eq([write(P1(), [], { marks: { i1: h1('Tom Ek') } }), write(P1(), [], { marks: { i1: h1(N2) } }), write(now, tick, { marks: { i1: h1('Tom Ek') } }), write(now, tick, { marks: 0 }), write(now, tick, { marks: { i2: h1('Tom Ek') } })], [{}, {}, {}, {}, { i1: [TOM] }], 'write: what the Name Picker has marked: the line goes, and nothing stands in its place');
  eq(write(P1(), [], { before: { P1: ['Ada Ruiz', N2] }, marks: { i1: h1(N2) + ' ' + h1('Tom Ek'), i2: h1('Ada Ruiz') } }), {}, 'write: ... nor is it said on the records what the marks say already');
  eq(J(write(P1(), [], { before: { P1: ['Ada Ruiz', N2] } }).i1 || 'x'.repeat(99)).length < J([TOM]).length, true, 'write: a spent tick is shorter than the tick');
  eq(write({ P1: [['i1', N2, ['Tim Ek', TOM]]] }, [], { before: { P1: [] } }), { i1: ['Tim Ek', N2, 'Tom Ek'] }, 'write: ... and what was spent before stays');
  eq(write({ P1: [['i1', 'Tom C. Ek']] }, [{ id: 'i1', from: 'Tom B. Ek', to: 'Tom C. Ek' }], { was: db({ P1: [['i1', 'Tom B. Ek', [TOM]]] }) }), { i1: [TOM, ['Tom B. Ek', 'Tom C. Ek']] }, 'write: a second tick, on records that were built anew');
  eq(write({ P1: [['i9', 'Tom B. Ek']] }, [], { was: db({ P1: [['i1', 'Tom B. Ek', [TOM]]] }) }), {}, 'write: a new id has nothing of it (a copy of the class, another student)');
  eq(write({ P1: [['i2', 'Ada Ruiz']] }, [], { was: db({ P1: [['i1', 'Tom B. Ek', [TOM]]] }), off: { P1: [['i1', 'Tom B. Ek']] } }), { i1: [TOM] }, 'write: archived, with his lines');
  const dead = { i1: ['Tom Ek'] };
  eq(write({ P1: [['i1', 'Tom B. Ek', [TOM]], ['i3', 'Tom Ek']] }, []), dead, 'write: the old name is given to another student');
  eq(write({ P1: [['i1', 'Tom B. Ek', [TOM]]], P2: [['i3', 'Ek, Tom']] }, []), dead, 'write: ... in another class');
  eq(write(now, tick, { off: { P1: [['i3', 'Tom Ek']] } }), dead, 'write: somebody archived had it');
  eq(write(now, tick, { lists: { P1: ['Tom B. Ek', 'Ada Ruiz'], P2: ['Tom Ek'] } }), dead, 'write: a name without a record');
  eq(write(now, tick, { away: { P1: ['Tom Ek'] } }), dead, 'write: an archived name from before the records were kept');
  eq(write(now, [], { was: db({ P1: [['i1', 'x', [TOM]]] }), off: { P1: [['i3', 'Zoe Li']] }, away: { P1: ['Zoe Li'] } }), { i1: [TOM] }, 'write: an archived name that has its record says nothing more');
  const shelf = (...l) => ({ rosters: l, years: [] });
  eq(write(now, tick, { shelf: shelf({ name: 'Old', names: ['Tom Ek'], students: [{ id: 'i3', name: 'Tom Ek' }] }) }), dead, 'write: one in an archived class');
  eq(write(now, tick, { shelf: { rosters: [], years: [{ label: '2025', rosters: [{ name: 'Old', names: ['Tom Ek'] }] }] } }), dead, 'write: ... in a year of an older version, a name only');
  eq(write(now, tick, { shelf: shelf({ name: 'Old', names: [], students: [], archivedStudents: ['Tom Ek'], archivedRecords: [] }) }), dead, 'write: ... archived in it');
  eq(write(now, tick, { shelf: shelf({ name: 'Old', names: ['Tom Ek'], students: [{ id: 'i1', name: 'Tom Ek' }] }) }), { i1: [TOM] }, 'write: he himself in an archived copy is nobody else');
  eq(write(now, tick, { shelf: shelf({ name: 'Old', names: ['Tom B. Ek'], students: [{ id: 'i3', name: 'Tom B. Ek' }] }) }), { i1: ['Tom B. Ek'] }, 'write: somebody else had the new name');
  eq(write({ P1: [['i1', 'Tom B. Ek', ['Tom Ek']]] }, tick), dead, 'write: a name that is spent stays spent, also when nobody has it any more');
  const many = Array.from({ length: 20 }, (_, i) => ['N ' + i, 'N ' + (i + 1)]);
  eq(write({ P1: [['i1', 'N 20', ['Z Z', ...many]]] }, []).i1, [...many.slice(8), 'Z Z'], 'write: twelve lines at most, and every spent name');
  eq(J(H.clean({ a: [db({ P1: [['i1', 'Tom B. Ek', [TOM]]] })] })).includes('mended'), false, 'clean: none of it in a copy that leaves');
  eq(H.put([{ id: 'i1', name: 'x', mended: [['a', 'b']] }, { id: 'i2', name: 'y' }], { i2: [TOM] }), [{ id: 'i1', name: 'x' }, { id: 'i2', name: 'y', mended: [TOM] }], 'put: the lines of the store, and none of their own');

  /* ---- 123 and 124 ---- */
  const yes = (id, a, b) => id === 'i1' && a === 'Tom Ek' && b === 'Tom B. Ek', st = l => l.map(x => ({ id: x[0], name: x[1], ...(x[2] ? { kept: x[2] } : {}) }));
  const lp = (old, next, o = {}) => { const p = c.LeaveAsk.plan({ old: st(old), next: st(next), held: id => ({ marks: o.none === id ? 0 : 2 }), proved: o.proved || yes }); return { said: p.said, pairs: p.pairs.map(x => [x.from, x.to.name, x.kind]), left: p.leaving.map(x => x.name) }; };
  const A = [['i1', 'Tom Ek'], ['i2', 'Ada Ruiz']], B = [['i1', 'Tom B. Ek'], ['i2', 'Ada Ruiz']], asks = { said: [], pairs: [['Tom Ek', 'Tom B. Ek', 'renamed']], left: [] };
  eq(lp(A, B), { said: [TOM], pairs: [], left: [] }, '124: followed');
  eq(lp(A, B, { proved: () => false }), asks, '124: no proof, asked');
  eq(lp(A, B, { none: 'i1' }), { said: [], pairs: [], left: [] }, '124: with no marks there is nothing to say');
  eq(lp([...A, ['i3', 'Ek, Tom']], [...B, ['i3', 'Zoe Li']]).said, [], '124: a namesake of the old name here');
  eq(lp([...A, ['k1-x', 'Tom Ek', '2026-01-01']], B).said, [], '124: ... one who was kept');
  eq(lp([...A, ['k1-x', 'Tom B. Ek', '2026-01-01']], B).said, [], '124: one of the new name was kept: he would be joined');
  eq(lp(A, [...B, ['i3', 'Tom Ek']]).said, [], '124: the old name is another student\'s on the list');
  eq(lp([['i1', 'Tom Ek'], ['i3', 'Zoe Li']], [['i1', 'Tom B. Ek'], ['i3', 'Tom Ek']]).said, [], '124: ... of one who was here under another name');
  eq(lp(A, [...B, ['i3', 'Ek, Tom B.']]).said, [], '124: two of the new name on the list');
  eq(lp([['i1', 'Tom Ek', '2026-01-01'], ['i2', 'Ada Ruiz']], B).said, [], '124: he was off the list here, and is back: asked');
  eq(lp(A, B, { proved: () => true }).said, [TOM], '124: (the same plan with a proof of everything)');

  c.Roster = { listRosters: () => ['P1'], getRoster: () => ['Tom B. Ek', 'Ada Ruiz'], getStudentMeta: () => db({ P1: [['i1', 'Tom B. Ek', [TOM]], ['i2', 'Ada Ruiz']] }) };
  const mw = (was, now) => { const p = c.MissingWork.studentsPlan({ rosterName: was, students: st(A), assignments: [], cells: { a1: { i1: 'M' } } }, now, now ? st(B) : B.map(x => x[1])); return [p.said.length, p.pairs.length + p.leaving.length]; };
  eq(mw('P1', 'P1'), [1, 0], '124: a class loaded again, from the stores of the page');
  eq(mw('', 'P1'), [0, 1], '124: names were typed over it: they keep ids that may be another child\'s');
  delete c.Roster;

  /* ---- 001, 008, 013, 033 ---- */
  const np = o => { const q = { was: ['Tom Ek', 'Ada Ruiz'], next: ['Tom B. Ek', 'Ada Ruiz'], from: 'P1', to: 'P1', typed: false, ids: { i1: 'Tom Ek', i2: 'Ada Ruiz' }, held: { 'Tom Ek': '2 passes' }, rosters: [{ name: 'P1', students: [{ id: 'i1', name: 'Tom B. Ek' }, { id: 'i2', name: 'Ada Ruiz' }] }], proved: yes, ...o }, p = c.NameRecords.plan(q), r = c.NameRecords.settle(p, {}); return { carry: p.carry, pairs: p.pairs.map(x => [x.from, x.to, x.kind]), moves: r.moves.map(m => m.slice(0, 2)), id: r.ids.i1 }; };
  const hub = { carry: [[...TOM, 'hub']], pairs: [], moves: [TOM], id: 'Tom B. Ek' }, no = o => { const r = np(o); return [r.carry, r.pairs.length]; };
  eq(np(), hub, '001: followed');
  eq(np({ proved: null }).pairs, [['Tom Ek', 'Tom B. Ek', 'renamed']], '001: no proof, asked');
  eq(no({ was: ['Ada Ruiz'] }), [[], 1], '001: he was off the list, and is back: asked');
  eq(no({ typed: true })[0], [], '001: a typed list says nothing of ids');
  eq(no({ from: '' })[0], [], '001: a typed list before this one: the id is a guess by the name');
  eq(no({ from: 'P2', rosters: [{ name: 'P2', students: [{ id: 'i5', name: 'Bo Li' }] }, { name: 'P1', students: [{ id: 'i1', name: 'Tom B. Ek' }] }] }), [[], 1], '001: ... of another class');
  eq(no({ from: 'P0' }), [[], 1], '001: ... of a class that is gone or has another name now');
  eq(no({ ids: { i1: 'Tom Ek', i7: 'Tom Ek' } }), [[], 1], '001: two ids beside the old name');
  eq(no({ ids: { i1: 'Tom Ek', i7: 'Tom B. Ek' } }), [[], 1], '001: another id beside the new name');
  eq(no({ ids: { i1: 'Tom Ek', i7: 'Tom Ek (earlier)' } }), [[], 1], '001: another id beside one who was kept apart');
  eq(no({ held: { 'Tom Ek': '2 passes', 'Tom B. Ek': '1 pass' } })[0], [], '001: an entry of the new name would be joined');
  eq(no({ held: { 'Tom Ek': '2 passes', 'Ek, Tom B.': '1 pass' } })[0].filter(x => x[2]), [], '001: ... in another spelling');
  eq(no({ held: { 'Tom Ek': '2 passes', 'Tom Ek (earlier)': '1 pass' } })[0], [], '001: somebody was kept apart under the old name');
  eq(no({ held: { 'Tom Ek': '2 passes', 'Tom B. Ek (earlier 2)': '1 pass' } })[0], [], '001: ... under the new one');
  eq(no({ was: ['Tom Ek', 'tom ek', 'Ada Ruiz'] })[0], [], '001: the old name twice on the list');
  eq(no({ was: ['Tom Ek', 'Tom B. Ek', 'Ada Ruiz'] })[0], [], '001: the new name is on the list already');
  eq(no({ held: { 'Tom Ek (earlier)': '2 passes' }, was: ['Tom Ek (earlier)'], ids: { i1: 'Tom Ek (earlier)' }, proved: () => true })[0], [], '001: one who was kept apart is never followed');
  const tw = [{ name: 'P1', students: [{ id: 'i1', name: 'Tom B. Ek' }, { id: 'i3', name: 'Tom Ek' }] }];
  eq(no({ next: ['Tom B. Ek', 'Tom Ek'], rosters: tw })[0], [], '001: the old name is another student\'s on the roster');
  eq(no({ next: ['Tom B. Ek', 'Ek, Tom B.'], rosters: [{ name: 'P1', students: [{ id: 'i1', name: 'Tom B. Ek' }, { id: 'i3', name: 'Ek, Tom B.' }] }] })[0], [], '001: two of the new name on the roster');

  /* ---- 002, 022, 027 ---- */
  const parse = t => String(t).split('\n').map(x => x.trim()).filter(Boolean), sec = (o = {}) => ({ students: 'Tom Ek\nAda Ruiz', rosterName: 'P1', keepApart: [['Tom Ek', 'Ada Ruiz']], idNames: { i1: 'Tom Ek', i2: 'Ada Ruiz' }, rosterRolls: { P1: ['Tom Ek', 'Ada Ruiz'] }, lastGroups: [], history: {}, absent: [], ...o });
  const gc = (s, o = {}) => { const r = c.GroupNames.change('022', s, { to: 'P1', next: ['Tom B. Ek', 'Ada Ruiz'], rosters: [{ name: 'P1', students: [{ id: 'i1', name: 'Tom B. Ek' }, { id: 'i2', name: 'Ada Ruiz' }] }], parse, proved: yes, ...o }); return [r.section.keepApart, r.asks.map(x => x.kind)]; };
  eq(gc(sec()), [[['Tom B. Ek', 'Ada Ruiz']], []], '022: followed');
  eq(gc(sec(), { proved: () => false }), [[['Tom Ek', 'Ada Ruiz']], ['renamed']], '022: no proof, asked');
  eq(gc(sec({ keepApart: [['Tom Ek', 'Ada Ruiz'], ['Tom Ek (earlier)', 'Ada Ruiz']] }))[0].some(p => p[0] === 'Tom B. Ek'), false, '022: somebody was kept apart');
  eq(gc(sec({ rosterRolls: undefined, idNames: { i1: 'Tom Ek' }, students: 'Tom Ek\nAda Ruiz\nBo Li' }))[0][0][0], 'Tom Ek', '022: the first ids of a class are asked about, all of them');

  /* ---- 068 ---- */
  const cr = (o = {}) => { const d = { list: ['Tom Ek'], entries: [{ student: 'Tom Ek' }], guardians: { byName: {} }, bare: {}, proved: yes, knew: () => true, ...o.doc }; const r = c.ContactCore.renames(o.ids || { i1: 'Tom Ek' }, {}, { i1: 'Tom B. Ek' }, o.people || [{ id: 'i1', name: 'Tom B. Ek' }], d); return r.pairs.map(p => [p.proved === true, p.clash]); };
  eq(cr(), [[true, false]], '068: followed by the load button');
  eq(cr({ doc: { proved: () => false } }), [[false, false]], '068: no proof, asked');
  eq(cr({ doc: { proved: undefined } }), [[false, false]], '068: a caller that does not know of it');
  eq(cr({ doc: { knew: () => false } }), [[false, false]], '068: the id is a guess by the name');
  const kn = (list, students = st(B), ids = { i1: 'Tom Ek' }) => ['i1', 'i9'].map(c.ContactCore.knower(ids, list, students));
  eq([kn(['Tom Ek', 'Ada Ruiz']), kn([]), kn(['tom b.  ek', 'ADA RUIZ'])], [[true, false], [true, false], [true, false]], '068: a student of the class that was loaded');
  eq([kn(['Tom Ek', 'Cy Poe']), kn(['Tom Ek'], []), kn(['Tom Ek', 'Bo Li'], st(B), { i1: 'Tom Ek', i8: 'Bo Li' })], [[false, false], [false, false], [false, false]], '068: another class was typed over the list, or none was loaded');
  eq(cr({ people: [{ id: 'i1', name: 'Tom B. Ek' }, { id: 'i3', name: 'Tom Ek' }] }), [[false, true]], '068: somebody else has the name');
  eq(cr({ ids: { i1: 'Tom Ek', 'was:i4': 'Tom Ek' } }), [[false, true]], '068: somebody was left apart under it');
  eq(cr({ doc: { guardians: { byName: { 'Tom B. Ek': { guardian: 'x', prefer: '' } } } } }), [[false, false]], '068: a guardian note of the new name would be joined');

  /* ---- the question of 006 ---- */
  const hp = (base, rows, archived = []) => c.HubNames.plan({ roster: 'P1', rows: rows.map(x => ({ id: x[0], name: x[1] })), base: base.map(rec), archived: archived.map(rec), has: () => 'a flag' });
  const w = (p, f = () => true) => c.HubNames.words([p], {}, f).text, SAYS = 'A tick also answers for the other tools that ask this';
  eq(w(hp([['i1', 'Tom Ek']], [['i1', 'Tom B. Ek']])).includes(SAYS), true, '006: it says so');
  eq(w(hp([], [['x', 'Tom Ek']], [['i1', 'Tom Ek']])).includes(SAYS), false, '006: an archived name that is back is asked about there as well');
  const three = f => w(hp([['i1', 'Tom Ek'], ['i2', 'Ada Ruiz'], ['i3', 'Bo Li']], [['i1', 'Tom B. Ek'], ['i2', 'Ada M. Ruiz'], ['i3', 'Bo X. Li']]), f);
  eq([three(() => true).includes(SAYS), /tick also/.test(three(() => false)), /tick also/.test(three(null)), three((id, x) => x.from !== 'Tom Ek').endsWith(' For Ada Ruiz and Bo Li a tick also answers for the other tools that ask this: they move the records to the new name. For the others they will ask too.')], [true, false, false, true], '006: it says so of those for whom it is true');
  eq(/For Tom Ek a tick also/.test(w(hp([['i1', 'Tom Ek']], [['i1', 'Tom B. Ek'], ['x', 'Zoe Li']], [['i9', 'Zoe Li']]))), true, '006: ... and not of an archived one in the same question');
  eq([H.told([]), H.told([TOM]), H.told([TOM, ['A', 'B']]), H.told([TOM, TOM, TOM, TOM, TOM, TOM]).endsWith('and 2 more have new names, as you said in Class Roster Hub.'), /Ek/.test(H.told([TOM], true))], ['', 'Tom Ek is now Tom B. Ek, as you said in Class Roster Hub.', 'Tom Ek is now Tom B. Ek and A is now B, as you said in Class Roster Hub.', true, false], 'the sentence');

  /* ---- the Student snapshot ---- */
  if (full) {
    const world = (o = {}) => { const classes = o.classes || { P1: [['i1', 'Tom B. Ek', o.m === undefined ? [TOM] : o.m], ['i2', 'Ada Ruiz']] }; return { np_rosters: lists(classes), crh_students_v1: db(classes), alc_v1: { v: 1, sections: { P1: { rosterName: 'P1', students: o.st || [{ id: 'i1', name: 'Tom Ek' }, { id: 'i2', name: 'Ada Ruiz' }], days: { '2026-12-01': { a: { i1: 'A' }, l: {} } } } } },
      'hall-pass-log-sections': { sets: { S: { rosterName: 'P1', namesText: o.text || 'Tom Ek\nAda Ruiz', idNames: o.ids || { i1: 'Tom Ek' }, offRoster: o.off, log: [{ name: 'Tom Ek', outMs: 1764600000000, durationMin: 4 }].concat(o.log || []), history: [], outNow: [] } } },
      pcl_entries_v1: [{ id: 'e1', student: 'Tom Ek', date: '2026-12-02' }], pcl_idnames_v1: { roster: 'P1', ids: o.map || { i1: 'Tom Ek' } }, ...o.more }; };
    const snap = o => { const s = world(o), r = c.StudentSnapshot.collect({ read: k => s[k], today: '2026-12-10', range: null }, { id: 'i1', name: 'Tom B. Ek', preferred: '', rosterName: 'P1' }); return ['attendance', 'contacts', 'passes'].map(k => { const x = r.find(y => y.source === k); return [x.matchedBy, x.heldCount]; }); };
    const held = [[null, 1], [null, 1], [null, 1]];
    eq(snap(), [['id', 0], ['id', 0], ['id', 0]], 'snapshot: what the tick covers is his');
    eq(snap({ m: null }), held, 'snapshot: no tick, held as ever');
    eq([snap({ more: { np_ticks_off: { i1: h1('Tom Ek') } } }), snap({ more: { np_ticks_off: 0 } })], [held, held], 'snapshot: marked by the Name Picker');
    eq(snap({ m: ['Tom Ek'] }), held, 'snapshot: a spent name');
    eq(snap({ classes: { P1: [['i1', 'Tom B. Ek', [TOM]], ['i2', 'Ada Ruiz']], P2: [['i3', 'Tom Ek']] } }), held, 'snapshot: a namesake');
    eq(snap({ st: [{ id: 'i1', name: 'Tom Ek', kept: '2026-12-02' }, { id: 'i2', name: 'Ada Ruiz' }] })[0], [null, 1], 'snapshot: 123 keeps him off its list');
    eq(snap({ ids: { i2: 'Ada Ruiz' } })[2], [null, 1], 'snapshot: 001 does not know the id');
    eq(snap({ log: [{ name: 'Tom B. Ek', outMs: 1764600000000, durationMin: 4 }], text: 'Tom Ek\nTom B. Ek' })[2][1] > 0, true, 'snapshot: 001 has an entry of its own under the new name');
    eq(snap({ off: ['Tom Ek'], text: 'Ada Ruiz' })[2], [null, 1], 'snapshot: 001 keeps the old name off its list');
    eq(snap({ map: { i2: 'Ada Ruiz' } })[1][0], null, 'snapshot: 068 does not know the id');
  }
  return { bad, n };
}

const first = checks(load(), true);
first.bad.forEach(t => console.log('  FAIL ' + t));
console.log(`hub-said: ${first.n - first.bad.length} of ${first.n} checks passed`);

/* ---- each condition taken out ---- */
const M = [
  ['ask', 'read: live', 'if (!live || other', 'if (other'], ['ask', 'read: others', 'if (!live || other ||', 'if (!live ||'], ['ask', 'read: a record of another id', 'if (n === a || n === b) other = true; return;', 'return;'], ['ask', 'read: only the old name of another id', 'if (n === a || n === b) other = true;', 'if (n === a) other = true;'],
  ['ask', 'read: spent old name', 'not[a] || not[b]) return', 'not[b]) return', true], ['ask', 'read: spent new name', 'not[a] || not[b]) return', 'not[a]) return'],
  ['ask', 'read: spent on the way', 'if (seen[k] || not[k]) continue;', 'if (seen[k]) continue;'], ['ask', 'read: both ways', 'if (p[0] === k) go.push(p[1]);', 'if (p[0] === k) go.push(p[1]); if (p[1] === k) go.push(p[0]);'], ['ask', 'read: the list', 'if (n === b && listed(c, b)) live = true;', 'if (n === b) live = true;'], ['ask', 'read: archived is live', "if (where !== 'students') return;\n        if (n", 'if (n', true],
  ['ask', 'read: as 006 stored it', " && !asStored(db, lists, c)) other = true;", ' && false) other = true;'], ['ask', 'as stored: the order', 'JSON.stringify(arr(lists[c]).map(text)) === JSON.stringify(was)', 'JSON.stringify(arr(lists[c]).map(text).sort()) === JSON.stringify(was.slice().sort())'], ['ask', 'loose: the archived ones too', "if (where !== 'students' || text(c)", 'if (text(c)'], ['ask', 'loose: what nobody can see', " || text(c) !== c) return;", ') return;'],
  ['ask', 'loose: every class', 'if (same[c] === true) return;', ''], ['ask', 'loose: only who has a line', 'if (all.length === 1 && same[c][text(r.name)]) return;', 'if (all.length === 1) return;'], ['ask', 'loose: everybody', 'if (all.length === 1 && same[c][text(r.name)]) return;', ''], ['ask', 'loose: only the name of now', 'if (!isSpent(p)) all = all.concat(p);', "if (!isSpent(p)) all.length = 1, all.push(all[0]);"], ['ask', 'loose: spent again and again', '&& dead.indexOf(text(n)) === -1 && !marked', '&& !marked'], ['ask', 'loose: marked again and again', '&& !marked(m, r.id, n); });\n      if (all', '; });\n      if (all'], ['ask', 'in place: half of the class', 'there.length * 2 <= was.length || ', ''], ['ask', 'in place: half of the list', ' || there.length * 2 <= list.length) return', ') return'], ['ask', 'in place: the order', 'if (longest(j) && level[up[j]] === 1) out[n] = true;', 'out[n] = true;'], ['ask', 'in place: two that changed places', 'longest(j) && level[up[j]] === 1', 'longest(j)'], ['ask', 'write: loose lines come back', 'return lists ? spendIn(out, loose(db || x, lists, m)) : out;', 'return out;'], ['ask', 'spent: what was spent is forgotten', 'h[id] = dead.concat(l[id]', 'h[id] = [].concat(l[id]'],
  ['ask', 'marks: the reader', 'if (isSpent(p) || marked(m, id, x)) not', 'if (isSpent(p)) not'], ['ask', 'marks: 0', '|| m !== null && !isObj(m)) return false;', ') return false;', true], ['ask', 'marks: the save, old name', '&& !marked(m, id, p[0]) && !marked(m, id, p[1]); });', '&& !marked(m, id, p[1]); });'], ['ask', 'marks: the save, new name', '&& !marked(m, id, p[0]) && !marked(m, id, p[1]); });', '&& !marked(m, id, p[0]); });'], ['ask', 'mark: the list before', '[was, now].forEach', '[now].forEach'], ['ask', 'mark: the list after', '[was, now].forEach', '[was].forEach'], ['ask', 'mark: nothing new', 'if (!(next = addMarks(m, l))) return;', 'next = addMarks(m, l) || m || {};'], ['ask', 'mark: what was there', 'var out = Object.assign({}, m), n = 0;', 'var out = {}, n = 0;'], ['ask', 'mark: another window', "l[id] = mine[id]; });", "}); "], ['ask', 'mark: no room', "!spare(put, '0', 60) && ", ''], ['ask', 'mark: to the brim', 'spare(put, t, 60)', 'spare(put, t, 0)'], ['ask', 'mark: 0 to the brim', "spare(put, '0', 60)", "spare(put, '0', 0)"], ['ask', 'mark: 0 in its place', '&& marks()) try', '&& false) try'],
  ['ask', 'idle: he is there', 'return t.indexOf(id) === -1;', 'return true;'], ['ask', 'idle: never', 'return t.indexOf(id) === -1;', 'return false;'], ['ask', 'idle: 0', "['\"id\"']", '[]'], ['ask', 'mark: any id', '!isObj(m) || own(m, id) &&', '!isObj(m) || own(m, id) ||'],
  ['ask', 'room: cut down', "spare(put, '0', 20); return true;", 'return true;'], ['ask', 'room: to the brim', "spare(put, '0', 20)", "spare(put, '0', 0)"], ['ask', 'room: taken off', "put(null);\n    if (goes())", 'if (goes())'], ['ask', 'room: back again', "try { put(was); } catch (e) { spare(put, '0', 0); }", ''], ['ask', 'joined: of here', "a[id] + ' ' + b[id] : b[id]", 'a[id] : b[id]'], ['snap', 'marks', "readDoc(ctx, 'np_ticks_off')", "readDoc(ctx, 'x')"],
  ['ask', 'restored: the lines too', 'h[id] = h[id].filter(isSpent);', 'h[id] = h[id].slice();'], ['ask', 'restored: what is spent here', 'single(had([x, read(here)]))', 'single(had(x))'],
  ['ask', 'write: nobody else', '.some(function (i) { return i !== id; }))) { not[k]', '.some(function () { return false; }))) { not[k]'], ['ask', 'write: himself is somebody else', '.some(function (i) { return i !== id; }))) { not[k]', '.length > 0)) { not[k]'], ['ask', 'write: spent names are forgotten', '.concat(dead)', ''], ['ask', 'write: spent once, not for good', '(isSpent(p) || Object', '(Object'],
  ['ask', 'write: the new name', '&& !not[wordsKey(p[1])] && !marked', '&& !marked'], ['ask', 'write: the archive', "bare(q.away[c], recsOf(c, ['archived', 'orphans']));", ''], ['ask', 'write: the shelf', 'on.concat(off).forEach(function (r) { add(r.id, r.name); });', ''], ['ask', 'write: names on the shelf', 'bare(x.names, on);', ''], ['ask', 'write: archived on the shelf', 'bare(x.archivedStudents, off);', ''], ['ask', 'write: years', 'shelf(x.rosters);', ''],
  ['ask', 'write: the lists', "bare(q.lists[c], recsOf(c, ['students']));", ''], ['ask', 'write: no end', 'live.slice(-LINES)', 'live'], ['ask', 'write: the same words', 'if (wordsKey(x.from) !== wordsKey(x.to)) (h', '(h'], ['ask', 'clean', 'return k === MENDED ? undefined : v;', 'return v;'],
  ['ask', '124: kept', 'a !== b && !s.kept &&', 'a !== b &&'], ['ask', '124: old name on the list', '!count[a] && count[b]', 'count[b]'], ['ask', '124: two new', 'count[b].length === 1 && oldCount[a]', 'oldCount[a]'], ['ask', '124: two old', 'oldCount[a].length === 1 && !oldCount[b]', '!oldCount[b]'], ['ask', '124: joined', '&& !oldCount[b] && proved', '&& proved'], ['ask', '124: proof', '&& proved(s.id, s.name, t.name)', ''],
  ['work', 'typed over', '!roster || !section.rosterName;', '!roster;'],
  ['names', 'typed', '!!q.proved && !q.typed &&', '!!q.proved &&', true], ['names', 'back', 'was.indexOf(n) !== -1 && !!q.from &&', '!!q.from &&'], ['names', 'the class it follows', '&& !!home[id] && !!home[id][q.from] && !isEarlier', '&& !isEarlier'], ['names', 'the class is gone', '&& !!home[id] && !!home[id][q.from] && !isEarlier', '&& sure(id) && !isEarlier'], ['names', 'earlier itself', '&& !isEarlier(n) && !onNext[a]', '&& !onNext[a]'], ['names', 'old name on the roster', '&& !onNext[a] && onNext', '&& onNext', true], ['names', 'two rows', 'onNext[b].length === 1 && out.q.rowOf[b].length === 1 &&', ''],
  ['names', 'ids', "|| !either(ids[i]) && !either(earlierOf(ids[i])); }) &&", '|| true; }) &&'], ['names', 'ids: kept apart', '|| !either(ids[i]) && !either(earlierOf(ids[i]))', '|| !either(ids[i])'], ['names', 'held', 'return x === n || !either(x) && !either(earlierOf(x));', 'return true;'], ['names', 'held: kept apart', 'return x === n || !either(x) && !either(earlierOf(x));', 'return x === n || !either(x);'], ['names', 'was', 'Object.keys(held).concat(was).every', 'Object.keys(held).every'], ['names', 'proof', 'q.proved(id, n, nameOf[id]);', 'true;'],
  ['groups', 'first ids', 'proved: first ? null : q.proved', 'proved: q.proved'],
  ['contacts', 'clash', 'var proved = !clash &&', 'var proved ='], ['contacts', 'knew', '&& doc.knew(id) &&', '&&'], ['contacts', 'typed over', 'return all && has[id] === true;', 'return has[id] === true;'], ['contacts', 'the class', 'return all && has[id] === true;', 'return all;'], ['contacts', 'an id of the class', 'if (has[baseId(k)]) known', 'known'], ['contacts', 'note', '&& !note(to) &&', '&&'], ['contacts', 'proof', '&& doc.proved(id, from, to);', ';'],
  ['hub', 'the sentence', "' tick also answers for the other tools", "' "], ['hub', 'the sentence: of whom', ' && counts(y.t, y.x);', ';'], ['hub', 'the sentence: all', "far.length === P.length ? ' A' + also : ", ''],
  ['snap', 'proof', 'return had[k] && alone', 'return alone'], ['snap', 'alone', 'return had[k] && alone(all, w, name, o) && alone(all, w, w.display, o);', 'return had[k];', true], ['snap', 'kept', '|| y.id !== sid || !y.kept; })', '|| true; })'], ['snap', 'off', '&& l.off.indexOf(name) < 0 &&', '&&'], ['snap', 'own entry', '&& !Object.keys(l.names).some(function (n) { return w.names[normName(n)]; }))', ')'], ['snap', '068 id', '(!!mapped && normName(mapped) === key))', 'true)'], ['snap', '001 id', '&& own(l.ids, w.id) && normName(l.ids[w.id]) === key && l.off', '&& l.off'],
];
let dead = 0, same = 0, alive = 0;
for (const [file, name, a, b, twin] of M) {
  if (SRC[file].split(a).length !== 2) { console.log(`  FAIL mutant "${name}": its text stands ${SRC[file].split(a).length - 1} times`); alive++; continue; }
  const r = checks(load({ [file]: SRC[file].replace(a, () => b) }), true);
  if (r.bad.length) dead++; else if (twin) { same++; } else { alive++; console.log(`  FAIL mutant "${file}, ${name}" survived: no case for it`); }
}
console.log(`hub-said: ${dead} mutants caught` + (same ? `, ${same} change nothing by themselves (another condition holds the same)` : ''));
process.exit(first.bad.length || alive ? 1 : 0);
