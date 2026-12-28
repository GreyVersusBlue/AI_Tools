// name-records.test.mjs: the rule of _shared/name-records.js, case by case, and a mutant for each part of it (AI-504). Pure Node.
//
//   node Tools/roster/test/name-records.test.mjs   (npm run test:name-records-core)
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ASK = fs.readFileSync(path.join(root, 'Tools/missing-work-tracker/leave-ask.js'), 'utf8'), SRC = fs.readFileSync(path.join(root, '_shared/name-records.js'), 'utf8');
const load = src => { const g = {}; g.window = g; vm.createContext(g); vm.runInContext(ASK, g); vm.runInContext(src, g); return g.NameRecords; };
const plain = v => JSON.parse(JSON.stringify(v));
const sort = v => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sort(v[k])])) : v);

const P1 = { name: 'P1', students: [{ id: 'a1', name: 'Tom Ek' }, { id: 'a2', name: 'Ada Byron' }] }, P2 = { name: 'P2', students: [{ id: 'b1', name: 'Tom Ek' }, { id: 'b2', name: 'Zoe Lind' }] };
const row = (r, id, name) => ({ name: r.name, students: r.students.map(s => (s.id === id ? { id, name } : s)) });
const names = r => r.students.map(s => s.name);
const IDS = { a1: 'Tom Ek', a2: 'Ada Byron' };
/* what = [label, question, ticks (by index), { pairs: 'kind from>to' [], moves, ids?, kept }] */
const CASES = [];
const add = (label, q, ticks, want) => CASES.push([label, { was: ['Tom Ek', 'Ada Byron'], from: 'P1', to: 'P1', ids: IDS, held: { 'Tom Ek': '2', 'Ada Byron': '1' }, ...q }, ticks, want]);
const load1 = r => ({ next: names(r), rosters: [r, P2] });
add('nothing changed', load1(P1), [], { pairs: [], moves: [], ids: IDS, kept: [] });
const NIA = row(P1, 'a1', 'Nia Cole');
add('typed over, unticked', load1(NIA), [], { pairs: ['renamed Tom Ek>Nia Cole'], moves: [], ids: { a1: 'Nia Cole', a2: 'Ada Byron' }, kept: ['Tom Ek'] });
add('typed over, ticked', load1(NIA), [0], { pairs: ['renamed Tom Ek>Nia Cole'], moves: [['Tom Ek', 'Nia Cole']], ids: { a1: 'Nia Cole', a2: 'Ada Byron' }, kept: [] });
add('... loaded again: asked once', { ...load1(NIA), was: names(NIA), ids: { a1: 'Nia Cole', a2: 'Ada Byron' } }, [], { pairs: [], moves: [], kept: [] });
add('typed over with nothing under the old name', { ...load1(NIA), held: {} }, [], { pairs: [], moves: [], ids: { a1: 'Nia Cole', a2: 'Ada Byron' }, kept: [] });
add('the same words', load1(row(P1, 'a1', 'Ek, TOM')), [], { pairs: [], moves: [['Tom Ek', 'Ek, TOM']], ids: { a1: 'Ek, TOM', a2: 'Ada Byron' }, kept: [] });
add('the same words, two old names', { ...load1(row(P1, 'a1', 'Ek, TOM')), held: { 'Tom Ek': '2', 'tom ek': '1' } }, [], { pairs: ['again Tom Ek>Ek, TOM', 'again tom ek>Ek, TOM'], moves: [['Tom Ek', 'Ek, TOM (earlier)'], ['tom ek', 'Ek, TOM (earlier 2)']], kept: ['Ek, TOM (earlier)', 'Ek, TOM (earlier 2)'] });
add('the same words, but another student who was there', { was: ['Tom Ek', 'Ek, Tom'], next: ['Ek, Tom'], rosters: [{ name: 'P1', students: [{ id: 'a9', name: 'Ek, Tom' }] }], ids: { a1: 'Tom Ek', a9: 'Ek, Tom' } }, [], { pairs: [], moves: [], kept: ['Tom Ek'] });
const NEW = { name: 'P1', students: [{ id: 'n1', name: 'Tom Ek' }, { id: 'a2', name: 'Ada Byron' }] };
add('the same name, another id', load1(NEW), [], { pairs: ['again Tom Ek>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier)']], ids: { n1: 'Tom Ek', a1: 'Tom Ek (earlier)', a2: 'Ada Byron' }, kept: ['Tom Ek (earlier)'] });
add('the same name, another id, ticked', load1(NEW), [0], { pairs: ['again Tom Ek>Tom Ek'], moves: [], ids: { n1: 'Tom Ek', a1: 'Tom Ek', a2: 'Ada Byron' }, kept: [] });
add('another class with the name', { next: names(P2), to: 'P2', rosters: [P1, P2] }, [], { pairs: ['again Tom Ek>Tom Ek', 'new Ada Byron>Zoe Lind'], moves: [['Tom Ek', 'Tom Ek (earlier)']], kept: ['Tom Ek (earlier)', 'Ada Byron'] });
add('another class, no ids', { next: ['Tom Ek'], to: 'P3', ids: {}, rosters: [P1, { name: 'P3', students: [{ id: null, name: 'Tom Ek' }] }] }, [], { pairs: ['again Tom Ek>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier)']], kept: ['Ada Byron', 'Tom Ek (earlier)'] });
add('from a class that is gone, to one whose ids are unknown', { from: 'P0', next: ['Kai Li'], to: 'P1', ids: {}, was: ['Kai Li'], held: { 'Kai Li': '1' }, rosters: [{ name: 'P1', students: [{ id: 'k', name: 'Kai Li' }] }] }, [], { pairs: ['again Kai Li>Kai Li'], moves: [['Kai Li', 'Kai Li (earlier)']], kept: ['Kai Li (earlier)'] });
add('the class has another name now', { from: 'P0', next: names(P1), rosters: [P1, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: [] });
add('a typed list, a class with the only such name', { from: '', ids: {}, was: ['Ada Byron'], held: { 'Ada Byron': '1' }, next: names(P1), rosters: [P1, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: [] });
add('a typed list, a name two classes have', { from: '', ids: { a1: 'Tom Ek' }, was: ['Tom Ek'], held: { 'Tom Ek': '1' }, next: names(P1), rosters: [P1, P2] }, [], { pairs: ['again Tom Ek>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier)']], kept: ['Tom Ek (earlier)'] });
add("P2's Tom typed, with P1's id by a guess, and P1's Tom renamed", { from: '', ids: { a1: 'Tom Ek' }, was: ['Tom Ek', 'Zoe Lind'], held: { 'Tom Ek': '1' }, next: ['Tomas Ek', 'Ada Byron'], rosters: [row(P1, 'a1', 'Tomas Ek'), P2] }, [], { pairs: ['renamed Tom Ek>Tomas Ek'], moves: [], kept: ['Tom Ek'] });
add('a name typed into the class, which another class has, on the roster now', { was: ['Ada Byron', 'Zoe Lind'], held: { 'Zoe Lind': '1' }, ids: { a2: 'Ada Byron', b2: 'Zoe Lind' }, next: ['Ada Byron', 'Zoe Lind'], rosters: [{ name: 'P1', students: [{ id: 'a2', name: 'Ada Byron' }, { id: 'z', name: 'Zoe Lind' }] }, P2] }, [], { pairs: ['again Zoe Lind>Zoe Lind'], moves: [['Zoe Lind', 'Zoe Lind (earlier)']], kept: ['Zoe Lind (earlier)'] });
add('the same without a guess', { was: ['Ada Byron', 'Zoe Lind'], held: { 'Zoe Lind': '1' }, ids: { a2: 'Ada Byron' }, next: ['Ada Byron', 'Zoe Lind'], rosters: [{ name: 'P1', students: [{ id: 'a2', name: 'Ada Byron' }, { id: 'z', name: 'Zoe Lind' }] }, P2] }, [], { pairs: ['again Zoe Lind>Zoe Lind'], moves: [['Zoe Lind', 'Zoe Lind (earlier)']], kept: ['Zoe Lind (earlier)'] });
add('the class has just been given its ids', { ...load1(P1), ids: {} }, [], { pairs: [], moves: [], ids: IDS, kept: [] });
add('back after a time away', { ...load1(P1), was: ['Ada Byron'] }, [], { pairs: ['again Tom Ek>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier)']], kept: ['Tom Ek (earlier)'] });
add('typed again after a time away', { was: ['Ada Byron'], next: ['Ada Byron', 'Tom Ek'], typed: true, rosters: [P1] }, [], { pairs: ['again Tom Ek>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier)']], kept: ['Tom Ek (earlier)'] });
add('one leaves, one is new', { typed: true, next: ['Jon Li', 'Ada Byron'], rosters: [] }, [], { pairs: ['new Tom Ek>Jon Li'], moves: [], kept: ['Tom Ek'] });
add('one leaves, two are new', { typed: true, was: ['Tom Ek', 'Ada Byron', 'Max Li', 'Ben Ros'], next: ['Jon Li', 'Ada Byron', 'Kai Li', 'Max Li', 'Ben Ros'], rosters: [] }, [], { pairs: [], moves: [], kept: ['Tom Ek'] });
add('two leave, one with nothing', { typed: true, was: ['Tom Ek', 'Ada Byron', 'Max Li'], next: ['Jon Li', 'Ada Byron'], rosters: [] }, [], { pairs: [], moves: [], kept: ['Tom Ek'] });
add('typed: the ids are left alone', { typed: true, next: ['Tom Ek'], rosters: [NEW, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: ['Ada Byron'] });
add('typed: a new name takes no id from somebody who left nothing', { typed: true, was: ['Ada Byron'], held: {}, next: ['Tom Ek'], rosters: [] }, [], { pairs: [], moves: [], ids: { a2: 'Ada Byron' }, kept: [] });
add('typed: an id does not say who a new name is', { typed: true, was: ['Tom Ek', 'Ada Byron', 'Max Li', 'Ben Ros'], next: ['Nia Cole', 'Ada Byron', 'Kai Li', 'Max Li', 'Ben Ros'], rosters: [NIA, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: ['Tom Ek'] });
add('typed: who was on the list is who he was', { typed: true, from: '', to: '', next: ['Tom Ek', 'Ada Byron', 'Kai Li'], rosters: [P1, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: [] });
add('two change places', { ...load1({ name: 'P1', students: [{ id: 'a2', name: 'Tom Ek' }, { id: 'a1', name: 'Ada Byron' }] }) }, [], { pairs: ['again Tom Ek>Tom Ek', 'again Ada Byron>Ada Byron'], moves: [['Tom Ek', 'Tom Ek (earlier)'], ['Ada Byron', 'Ada Byron (earlier)']], kept: ['Tom Ek (earlier)', 'Ada Byron (earlier)'] });
add('his own again, the other one apart', { was: ['Tom Ek'], from: 'P2', to: 'P1', ids: { a1: 'Tom Ek (earlier)', b1: 'Tom Ek' }, held: { 'Tom Ek (earlier)': '2', 'Tom Ek': '1' }, next: ['Tom Ek'], rosters: [{ name: 'P1', students: [{ id: 'a1', name: 'Tom Ek' }] }, P2] }, [0], { pairs: ['renamed Tom Ek (earlier)>Tom Ek', 'again Tom Ek>Tom Ek'], moves: [['Tom Ek (earlier)', 'Tom Ek'], ['Tom Ek', 'Tom Ek (earlier)']], ids: { a1: 'Tom Ek', b1: 'Tom Ek (earlier)' }, kept: ['Tom Ek (earlier)'] });

/* AI-505: another class typed or pasted over the old one, and a list begun on another class */
const OLD = ['Tom Ek', 'Ada Byron', 'Kai Li', 'Max Li'], H = { 'Tom Ek': '2', 'Ada Byron': '1' }, typed = (next, more = {}) => ({ typed: true, was: OLD, next, held: H, rosters: [], ...more });
const APART = { pairs: ['again Tom Ek>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier)']], kept: ['Ada Byron', 'Tom Ek (earlier)'] };
add('another class pasted: the namesake is asked about', typed(['Mia Roth', 'Tom Ek', 'Zoe Lind', 'Ben Ros']), [], APART);
add('... ticked', typed(['Mia Roth', 'Tom Ek', 'Zoe Lind', 'Ben Ros']), [0], { pairs: APART.pairs, moves: [], kept: ['Ada Byron'], ids: IDS });
add('... with nothing under his name: he gets no id of the old class', typed(['Mia Roth', 'Tom Ek', 'Zoe Lind', 'Ben Ros'], { held: { 'Ada Byron': '1' } }), [], { pairs: [], moves: [], kept: ['Ada Byron'], ids: { a2: 'Ada Byron' } });
add('half of the list is new', typed(['Tom Ek', 'Kai Li', 'Zoe Lind', 'Ben Ros']), [], APART);
add('less than half is new', typed(['Tom Ek', 'Kai Li', 'Max Li', 'Zoe Lind', 'Ben Ros']), [], { pairs: [], moves: [], kept: ['Ada Byron'] });
add('a list that only grew', typed(['Tom Ek', 'Ada Byron', 'New A', 'Kai Li', 'Max Li', 'New B', 'New C', 'New D']), [], { pairs: [], moves: [], kept: [], ids: IDS });
add('a list of one that became a class', typed(['Tom Ek', 'Mia Roth', 'Zoe Lind'], { was: ['Tom Ek'], held: { 'Tom Ek': '2' } }), [], { pairs: APART.pairs, moves: APART.moves, kept: ['Tom Ek (earlier)'] });
add('a list begun on another class', typed(['Tom Ek', 'Ada Byron', 'Kai Li', 'Max Li', 'Zoe Lind'], { other: n => n === 'Tom Ek' }), [], { pairs: APART.pairs, moves: APART.moves, kept: ['Tom Ek (earlier)'] });
add('his id is the one of (earlier): somebody else has the name', { was: ['Tom Ek'], held: { 'Tom Ek': '1', 'Tom Ek (earlier)': '2' }, ids: { a1: 'Tom Ek (earlier)', a2: 'Ada Byron' }, next: ['Tom Ek'], rosters: [{ name: 'P1', students: [{ id: 'a1', name: 'Tom Ek' }] }] }, [], { pairs: ['again Tom Ek>Tom Ek', 'renamed Tom Ek (earlier)>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier 2)']], kept: ['Tom Ek (earlier 2)', 'Tom Ek (earlier)'] });
add('a typed list, a class without ids, and one of the name is kept apart already', { from: '', ids: {}, was: ['Tom Ek'], held: { 'Tom Ek': '1', 'Tom Ek (earlier)': '2' }, next: ['Tom Ek'], to: 'P3', rosters: [{ name: 'P3', students: [{ id: null, name: 'Tom Ek' }] }] }, [], { pairs: ['again Tom Ek>Tom Ek'], moves: [['Tom Ek', 'Tom Ek (earlier 2)']], kept: ['Tom Ek (earlier 2)'] });
add('a typed list, and another class loaded over it', { from: '', ids: {}, was: OLD, held: H, next: ['Mia Roth', 'Tom Ek', 'Zoe Lind'], to: 'P2', rosters: [{ name: 'P2', students: [{ id: 'z', name: 'Tom Ek' }] }] }, [], APART);
add('the id of one who left nothing does not stay with records that come to the name', { from: 'P2', to: 'P1', was: ['Tom Ek'], held: { 'Tom Ek (earlier)': '2' }, ids: { b1: 'Tom Ek', a1: 'Tom Ek (earlier)' }, next: ['Tom Ek'], rosters: [P1, P2] }, [0], { pairs: ['renamed Tom Ek (earlier)>Tom Ek'], moves: [['Tom Ek (earlier)', 'Tom Ek']], kept: [], ids: { a1: 'Tom Ek' } });
/* twenty everyday edits of a class of 25 with records under every name: nothing new is asked */
const FULL = Array.from({ length: 25 }, (_, i) => `Kid${String.fromCharCode(65 + i)} Fam${String.fromCharCode(90 - i)}`), EVERY = Object.fromEntries(FULL.map(n => [n, '1']));
const EDITS = {
  'one added': l => [...l, 'New A'], 'one added at the top': l => ['New A', ...l], 'one added in the middle': l => [...l.slice(0, 9), 'New A', ...l.slice(9)], 'two added': l => [...l, 'New A', 'New B'],
  'five added': l => [...l, ...'ABCDE'.split('').map(x => 'New ' + x)], 'ten added, sorted in': l => [...l, ...'ABCDEFGHIJ'.split('').map(x => 'Lim ' + x)].sort(), 'a second half class added': l => [...l, ...FULL.map(n => 'X' + n)],
  'one left': l => l.slice(1), 'two left': l => l.slice(2), 'ten left': l => l.slice(10), 'half left': l => l.slice(13), 'sorted': l => [...l].sort(), 'reversed': l => [...l].reverse(), 'last names first': l => l.map(n => n.split(' ').reverse().join(', ')),
  'capitals': l => l.map(n => n.toUpperCase()), 'more spaces': l => l.map(n => n.replace(' ', '  ')), 'two left, two came': l => [...l.slice(2), 'New A', 'New B'], 'five left, five came': l => [...l.slice(5), ...'ABCDE'.split('').map(x => 'New ' + x)],
  'eleven left, eleven came': l => [...l.slice(11), ...'ABCDEFGHIJK'.split('').map(x => 'New ' + x)], 'the same list again': l => [...l],
};
Object.entries(EDITS).forEach(([label, f]) => { const next = f(FULL); add('everyday edit: ' + label, { typed: true, was: FULL, next, held: EVERY, ids: {}, rosters: [] }, [], { pairs: [], moves: FULL.filter(n => !next.includes(n)).filter(n => /last names|capitals|more spaces/.test(label)).map(n => [n, next[FULL.indexOf(n)]]), kept: /last names|capitals|more spaces/.test(label) ? [] : FULL.filter(n => !next.includes(n)) }); });
/* is it the same child behind the name? [before, now, want] */
const snap = (list, roster, ids, earlier = []) => ({ list, roster, ids, earlier }), T = ['Tom Ek', 'Ada Byron'], T2 = ['Tom Ek', 'Mia Roth', 'Zoe Lind'];
const SAME = {
  'nothing changed': [snap(T, 'P1', IDS), snap(T, 'P1', IDS), true], 'not on the list': [snap(T, 'P1', IDS), snap(['Ada Byron'], 'P1', IDS), false], 'was not on it': [snap(['Ada Byron'], '', {}), snap(T, '', {}), false],
  'another id': [snap(T, 'P1', IDS), snap(T, 'P2', { b1: 'Tom Ek' }), false], 'the same by an answer': [snap(T, 'P1', IDS), snap(T2, 'P2', { a1: 'Tom Ek', b1: 'Tom Ek' }), true], 'kept apart, no ids': [snap(T, '', {}), snap(T, '', {}, ['Tom Ek (earlier)']), false],
  'kept apart before the form was opened': [snap(T, '', {}, ['Tom Ek (earlier)']), snap(T, '', {}, ['Tom Ek (earlier)']), true], 'apart once more': [snap(T, 'P1', IDS, ['Tom Ek (earlier)']), snap(T, 'P1', IDS, ['Tom Ek (earlier 2)', 'Tom Ek (earlier)']), false],
  'somebody else kept apart': [snap(T, '', {}), snap(T, '', {}, ['Ada Byron (earlier)']), true], 'the id went away': [snap(T, 'P1', IDS), snap(T, 'P1', { a2: 'Ada Byron' }), false], 'the ids are learned': [snap(T, 'P1', {}), snap(T, 'P1', IDS), true],
  'a list that follows a class now': [snap(T, '', {}), snap(T, 'P1', IDS), true], 'another class without ids': [snap(T, 'P3', {}), snap(T, 'P4', {}), false], 'another class pasted': [snap(T, '', {}), snap(T2, '', {}), false],
};

/* the four shapes: records of A put under B, where B has some */
const BOTH = {
  points: [{ points: { A: 2, B: 1 }, posCount: { A: 2, B: 1 }, negCount: {}, goals: { A: 5 }, log: [{ name: 'A' }], history: [{ rows: [{ name: 'A', points: 3, pos: 3, neg: 0, goal: 5, notes: ['x'] }, { name: 'B', points: 1, pos: 1, neg: 0, goal: null, notes: ['y'] }] }, { rows: [{ name: 'A', points: 1, pos: 1, neg: 0, goal: null, notes: [] }] }] },
    { points: { B: 3 }, posCount: { B: 3 }, negCount: {}, goals: { B: 5 }, log: [{ name: 'B' }], history: [{ rows: [{ name: 'B', points: 4, pos: 4, neg: 0, goal: 5, notes: ['y', 'x'] }] }, { rows: [{ name: 'B', points: 1, pos: 1, neg: 0, goal: null, notes: [] }] }] }],
  passes: [{ outNow: [{ name: 'A' }], log: [{ name: 'B' }], history: [{ rows: [{ name: 'A' }] }], approvalNames: ['A', 'B'] }, { outNow: [{ name: 'B' }], log: [{ name: 'B' }], history: [{ rows: [{ name: 'B' }] }], approvalNames: ['B'] }],
  reading: [{ logs: { A: [{ id: 1 }], B: [{ id: 2 }] }, finished: { A: ['holes', 'emma'], B: ['holes'] }, notes: { A: [{ id: 3 }] } }, { logs: { B: [{ id: 2 }, { id: 1 }] }, finished: { B: ['holes', 'emma'] }, notes: { B: [{ id: 3 }] } }],
  contracts: [{ contracts: { A: { docs: { d: { signed: true, date: '1', paid: false }, e: { signed: false, date: '', paid: true } }, note: 'a' }, B: { docs: { d: { signed: false, date: '', paid: true } }, note: 'b' } } }, { contracts: { B: { docs: { d: { signed: true, date: '1', paid: true }, e: { signed: false, date: '', paid: true } }, note: 'b / a' } } }],
};

function run(src) {
  const bad = [], N = load(src), same = (a, b, l) => { if (JSON.stringify(sort(plain(a))) !== JSON.stringify(sort(b))) bad.push(`${l}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  for (const [label, q, ticks, want] of CASES) {
    const p = N.plan(q), t = {}; ticks.forEach(i => { if (p.pairs[i]) t[p.pairs[i].id] = true; });
    const r = N.settle(p, t), got = { pairs: p.pairs.map(x => `${x.kind} ${x.from}>${x.to}`), moves: r.moves, kept: r.kept };
    if (want.ids) got.ids = r.ids;
    same(got, want, label);
  }
  /* 'same:<id>' (AI-503): the teacher's answer is written down, follows its name, and decides nothing here */
  {
    const q = o => ({ was: ['Ada Byron'], next: ['Tom Ek', 'Ada Byron'], from: 'P1', to: 'P1', ids: IDS, held: { 'Tom Ek': '2', 'Ada Byron': '1' }, rosters: [NEW], ...o }), go = (o, t) => { const p = N.plan(q(o)); return [p, N.settle(p, t ? { p0: true } : {})]; };
    same(go({}, true)[1].said, { 'same:a1': 'Tom Ek' }, 'said the same: written for the id that had the records');
    same(go({}, false)[1].said, {}, 'kept apart: nothing is said');
    same(go({ was: names(P1), next: names(NIA), rosters: [NIA] }, true)[1].said, { 'same:a1': 'Nia Cole' }, 'a new name, the same student');
    const twice = { ...IDS, n1: 'Tom Ek', 'same:a1': 'Tom Ek' }, after = go({ was: ['Ada Byron'], ids: twice, rosters: [row(NEW, 'n1', 'Tom Ek')] }, false)[1];
    same([after.ids.a1, after.ids['same:a1']], ['Tom Ek (earlier)', 'Tom Ek (earlier)'], 'it goes with the name when the next one is kept apart');
    for (const o of [{}, { was: names(P1) }, { was: names(P1), from: '', ids: {} }, { was: names(P1), rosters: [P1, P2] }, { was: names(P1), next: names(NIA), rosters: [NIA] }]) { const f = ids => { const [p, r] = go({ ...o, ids }, false); return [p.pairs, p.carry, r.moves, r.kept]; }, ids = o.ids || IDS; same(f({ ...ids, 'same:zz': 'Tom Ek' }), plain(f(ids)), 'the line decides nothing: ' + JSON.stringify(o).slice(0, 60)); }
    same(N.same(snap(T, 'P1', { a1: 'Tom Ek', 'same:zz': 'Tom Ek' }), snap(T, 'P1', { b1: 'Tom Ek', 'same:zz': 'Tom Ek' }), 'Tom Ek'), false, 'the line is no id of a child');
    same(['Tom Ek (earlier)', 'Tom Ek (earlier 12)', 'Tom Ek', 'Tom (earlier) Ek', 'Tom Ek (earlier )', null].map(N.earlierOf), ['Tom Ek', 'Tom Ek', '', '', '', ''], 'earlierOf');
  }
  for (const [label, [a, b, want]] of Object.entries(SAME)) same(N.same(a, b, 'Tom Ek'), want, 'same child: ' + label);
  for (const [kind, [before, after]] of Object.entries(BOTH)) {
    const s = plain(before); N.shift(kind, s, [['A', 'B']]); same(s, after, kind + ': put together');
    const w = plain(before), h = N.held(kind, w); N.shift(kind, w, [['A', 'B'], ['B', 'A']]); same([N.held(kind, w).A, N.held(kind, w).B], [h.B, h.A], kind + ': two change places'); N.shift(kind, w, [['A', 'B'], ['B', 'A']]);
    same(N.held(kind, w), plain(h), kind + ': and back'); N.KINDS[kind].drop(w, 'A'); same([N.KINDS[kind].names(w), N.held(kind, w).B], [['B'], h.B], kind + ': one removed, nothing of the other');
  }
  return bad;
}
let failed = 0;
const first = run(SRC); first.forEach(l => { failed++; console.log('  FAIL ' + l); });

const MUTANTS = {
  'a tick is on by default': ["ticks[x.id] === true) { moved", "ticks[x.id] !== false) { moved"],
  'a name that was away is not asked about': ["if (was.indexOf(n) === -1) return false;", ""],
  'another id says nothing': ["return known.some(function (i) { return there.indexOf(i) !== -1; });", "return true;"],
  'another class says nothing': ["if (q.from && q.from !== q.to) return false;", ""],
  'a namesake in another class does not count': ["return mine.some(function (i) { return there.indexOf(i) === -1; }) ||", "return false &&"],
  'a guessed id is believed': ["return !!q.from && (!fromThere || !home[i] || !!home[i][q.from]);", "return true;"],
  'an answer is not written down': ["if (ids[i] === from) out[SAME + i] = to;", ""],
  'an answer is an id': ["return k.slice(0, SAME.length) !== SAME;", "return true;"],
  'the other student with the same words': ["return x === n || was.indexOf(x) === -1;", "return true;"],
  'two old names of the same words': ["&& (to === n || heldKey[k].length === 1)", ""],
  'apart, but under the same name': ["var t = apart(x.to); moves.push([x.from, t]); kept.push(t);", "kept.push(x.from);"],
  'asked again and again': ["(q.rowOf[key(n)] || []).forEach(function (i) { ids[i] = n; });", ""],
  'an id stays with a name that has somebody else': ["|| q.another(n))) return;", "|| q.another(n))) {}"],
  'typed names are read by their ids': ["var rosters = q.typed ? [] : q.rosters;", "var rosters = q.rosters;"],
  'typed: every name is new': ["if (q.typed) return !out.q.another(n);", ""],
  'another class typed over the old one is the old one': ["if (q.typed) return !out.q.another(n);", "if (q.typed) return true;"],
  'an edit of a few names is another class': ["fresh * 2 < n.length", "fresh * 9 < n.length"],
  'one of the name kept apart says nothing': ["return earlierOf(x) === mineOf;", "return false;"],
  'another class loaded over a typed list': ["if (!q.from && whole(was, next)) return false;", ""],
  'a list that only grew is another class': ["return w.length < 3 || i < w.length;", "return true;"],
  'a list of one or two that grew is the same class': ["return w.length < 3 || i < w.length;", "return i < w.length;"],
  'a name nobody had anything under keeps the id of the old class': ["|| q.another(n))) return;", ")) return;"],
  'a list begun on another class': ["|| !!q.other && ", "|| false && "],
  'the new (earlier) name does not count': ["return e.indexOf(name + ' (earlier') === 0", "return false"],
  'who had an id and has none now is the same': ["if (x.length) return y.some(function (i) { return x.indexOf(i) !== -1; });", "if (x.length && y.length) return y.some(function (i) { return x.indexOf(i) !== -1; });"],
  'the class the form was opened on does not count': ["(!a.roster || a.roster === b.roster)", "true"],
  'another class pasted over it does not count for a form': ["return !whole(a.list, b.list) &&", "return"],
  'one leaves and one is new, whoever else left': ["gone.length === 1 && fresh.length === 1", "fresh.length === 1"],
  'one of several new names': ["gone.length === 1 && fresh.length === 1", "gone.length === 1 && fresh.length"],
  'an id does not lead to the new name': ["if (id) { pair(n, nameOf[id], 'renamed'); target[nameOf[id]] = true; }", "if (0) {}"],
  'the same words are asked about': ["if (to !== n) out.carry.push([n, to]);", "pair(n, to, 'again');"],
  'the renamed one moves unasked': ["pair(n, nameOf[id], 'renamed');", "out.carry.push([n, nameOf[id]]);"],
  'moves one after another': ["K.move(s, m[0], '\\u0000' + i); });", "K.move(s, m[0], m[1]); });"],
  'points of the other name are lost': ["(own(o, to) ? +o[to] || 0 : 0)", "0"],
  'a day of the other name is lost': ["t[f] = (+t[f] || 0) + (+r[f] || 0);", ""],
  'notes of a joined day are lost': ["t.notes = arr(t.notes).concat(arr(r.notes));", ""],
  'a log is written over': ["var t = own(b, to) ? arr(b[to]) : [];", "var t = [];"],
  'a contract is written over': ["if (!isObj(b)) { all[to] = a; return; }", "all[to] = a; return;"],
  'Remove takes the day': ["if (h) h.rows = without(h.rows, name); });\n    }\n  };\n  function without", "if (h) h.rows = []; });\n    }\n  };\n  function without"],
};
for (const [label, [from, to]] of Object.entries(MUTANTS)) {
  if (!SRC.includes(from)) { failed++; console.log(`  FAIL mutant "${label}": its line is not in the file`); continue; }
  let n = 1; try { n = run(SRC.replace(from, () => to)).length; } catch { /* a throw is red too */ }
  if (!n) { failed++; console.log(`  FAIL mutant "${label}" is not noticed`); }
}
console.log(`\n${CASES.length + Object.keys(SAME).length} cases, ${Object.keys(MUTANTS).length} mutants, ${failed} failed`);
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
