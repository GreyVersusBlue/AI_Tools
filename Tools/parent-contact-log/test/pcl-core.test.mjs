// pcl-core.test.mjs — the pure half of 068's follow-ups, guardian notes and class filter (WG09).
//   node Tools/parent-contact-log/test/pcl-core.test.mjs
// Every name here is invented. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {}; vm.createContext(ctx);
for (const f of ['_shared/contact-log.js', 'Tools/missing-work-tracker/leave-ask.js', 'Tools/parent-contact-log/pcl-core.js']) {
  vm.runInContext(fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8'), ctx);
}
const CC = ctx.ContactCore;

let passed = 0; const fails = [];
const ok = (c, l) => { if (c) passed++; else { fails.push(l); console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* old entries come through byte for byte, with or without the new fields */
const old = [
  { id: 'e1', student: 'Ada Okonkwo', date: '2026-01-12', method: 'Phone call', initials: 'DM', outcome: 'Called.' },
  { id: 'e2', student: 'Ben Marsh', date: '2026-01-13', method: 'Email', reason: 'Behavior', initials: '', outcome: 'x', extra: { a: 1 } },
  { id: 'pct-2026-12-14-pos-ada', student: 'Ada Okonkwo', date: '2026-12-14', method: 'Email', reason: 'Positive news', outcome: 'Sent: X', initials: 'DM' },
];
old.forEach((e, i) => eq(JSON.stringify(CC.cleanEntry(e)), JSON.stringify(e), `old entry ${i} unchanged byte for byte`));
eq(JSON.stringify(CC.cleanEntry({ ...old[0], followUp: '2026-03-01', followDone: true })), JSON.stringify({ ...old[0], followUp: '2026-03-01', followDone: true }), 'a valid follow-up and Done survive');
eq(CC.cleanEntry({ ...old[0], followUp: '2026-02-30' }).followUp, undefined, 'an impossible date is dropped');
eq('followDone' in CC.cleanEntry({ ...old[0], followUp: 'soon', followDone: true }), false, 'followDone goes with an invalid date');
eq('followDone' in CC.cleanEntry({ ...old[0], followUp: '2026-03-01', followDone: 'yes' }), false, 'followDone must be exactly true');
eq(CC.cleanEntry({ ...old[0], followUp: 20260301 }).followUp, undefined, 'a number is not a date');
eq(CC.cleanEntry(null), {}, 'null cleans to an empty object');
eq(Object.keys(CC.cleanEntry({ ...old[0], followUp: '2026-03-01' })).slice(-1), ['followUp'], 'followUp is written last');

/* due logic at the today boundary */
const T = '2026-03-10';
const fu = (id, d, extra = {}) => ({ id, student: 'Ada Okonkwo', date: '2026-03-01', method: 'Email', outcome: 'x', followUp: d, ...extra });
const list = [fu('a', '2026-03-11'), fu('b', '2026-03-10'), fu('c', '2026-03-09'), fu('d', '2026-03-05', { followDone: true }), old[0], fu('e', 'junk'), fu('f', '2026-03-09')];
eq(CC.dueFollowUps(list, T).map(e => e.id), ['c', 'f', 'b'], 'due = today or earlier, not done, oldest first, ties in log order');
eq(CC.dueFollowUps(list, '2026-03-09').map(e => e.id), ['c', 'f'], 'a follow-up for tomorrow is not due today');
eq(CC.dueFollowUps(list, '2026-03-11').map(e => e.id), ['c', 'f', 'b', 'a'], 'it is due the day it arrives');
eq(CC.dueFollowUps(undefined, T), [], 'no list, nothing due');
eq(CC.dueFollowUps([old[0]], T), [], 'an entry with no follow-up is never due');
eq(['done', 'overdue', 'today', 'later', ''].join(), [list[3], list[2], list[1], list[0], old[0]].map(e => CC.followState(e, T)).join(), 'followState names the five cases');

/* class filter */
const names = ['ada  okonkwo', 'Zed Nobody'];
eq(CC.onRoster(old, names).map(e => e.id), ['e1', 'pct-2026-12-14-pos-ada'], 'onRoster matches by normKey, case and spacing aside');
eq(CC.onRoster(old, []), [], 'an empty roster keeps nothing');
eq(CC.onRoster([{ id: 'x', student: 'Ann Lee' }, { id: 'y', student: 'Ann Leeds' }], ['Ann Lee']).map(e => e.id), ['x'], 'a name that is a prefix of another does not match it');

/* guardians */
const g = CC.cleanGuardians({ v: 7, byName: {
  'Ada Okonkwo': { guardian: '  Ngozi   Okonkwo ', prefer: 'Email', phone: '555-0100' },
  'Ben Marsh': { guardian: 'x'.repeat(200), prefer: 'Carrier pigeon' },
  'Cy Dunn': { guardian: '', prefer: '' },
  'Di Evans': 'nope',
  '__proto__': { guardian: 'evil', prefer: 'Email' },
} });
eq(g.v, 1, 'version is 1');
eq(Object.keys(g.byName), ['Ada Okonkwo', 'Ben Marsh'], 'empty and non-object records are dropped, __proto__ never kept');
eq(g.byName['Ada Okonkwo'], { guardian: 'Ngozi Okonkwo', prefer: 'Email' }, 'spacing is tidied and unknown fields (a phone) are not kept');
eq([g.byName['Ben Marsh'].guardian.length, g.byName['Ben Marsh'].prefer], [80, ''], 'guardian clipped to 80, an unknown method becomes empty');
eq(CC.cleanGuardians(null), { v: 1, byName: {} }, 'null cleans to an empty document');
eq(CC.cleanGuardians({ byName: [1, 2] }), { v: 1, byName: {} }, 'an array is not a name map');
eq(CC.setGuardian(g, 'Ben Marsh', { guardian: '', prefer: '' }).byName['Ben Marsh'], undefined, 'an emptied record is removed');
eq(CC.setGuardian({}, 'Ada Okonkwo', { guardian: 'N', prefer: 'Text message' }).byName, { 'Ada Okonkwo': { guardian: 'N', prefer: 'Text message' } }, 'setGuardian creates');
const mv = CC.moveGuardian(g, 'Ada Okonkwo', 'Ada Okonkwo-Reyes');
eq(Object.keys(mv.byName), ['Ben Marsh', 'Ada Okonkwo-Reyes'], 'a rename moves the record');
eq(CC.moveGuardian(g, 'Ada Okonkwo', 'Ben Marsh').byName, g.byName, 'a rename onto a name that has a record throws neither away');

// ---- AI-499: nothing moves by itself; a move is offered only when both names can mean nobody else
{
  const P = (np, rec, more) => CC.everyone({ np_rosters: np, crh_students_v1: { version: 1, rosters: rec }, ...more });
  const doc = (list, students, bare) => ({ list, entries: students.map((s, i) => ({ id: 'e' + i, student: s })), guardians: { v: 1, byName: {} }, bare });
  const two = P({ P1: ['Tom Ekman', 'Ada'], P2: ['Tom Ek'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }, { id: 'A', name: 'Ada' }] }, P2: { students: [{ id: 'Y', name: 'Tom Ek' }] } });
  const one = P({ P1: ['Tom Ekman', 'Ada'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }, { id: 'A', name: 'Ada' }] } });
  const was = { X: 'Tom Ek', A: 'Ada' }, now = { X: 'Tom Ekman', A: 'Ada' };
  const go = (people, d, b = was, a = now) => CC.renames(b, a, a, people, d);
  const offered = x => x.pairs.filter(p => !p.clash).length;
  const d1 = doc(['Tom Ek', 'Ada'], ['Tom Ek']), copy = JSON.stringify(d1), g1 = go(one, d1);
  eq([g1.pairs, g1.ids, JSON.stringify(d1) === copy], [[{ id: 'X', key: 'X', from: 'Tom Ek', to: 'Tom Ekman', contacts: 1, guardian: false, clash: false, words: false }], { ...was, 'now:X': 'Tom Ekman' }, true], 'nobody else has the name: the move is offered; the map keeps the name the contacts are under, and nothing is moved');
  eq(go(one, d1, was, now).pairs.length, 1, '... again on the next opening, until it is answered');
  const left = CC.leaveName(g1.ids, g1.pairs[0]); eq(left, { X: 'Tom Ekman', A: 'Ada', 'was:X': 'Tom Ek' }, "'different students' is remembered as was:<id>"); eq(go(one, d1, left).pairs, [], '... and not asked again');
  { const again = go(P({ P1: ['Tim Ek'] }, { P1: { students: [{ id: 'X', name: 'Tim Ek' }] } }), doc(['Tom Ekman'], ['Tom Ek', 'Tom Ekman']), g1.ids, { X: 'Tim Ek' });
    eq(again.pairs.map(p => [p.key, p.from, p.to, p.clash]), [['X', 'Tom Ek', 'Tim Ek', false], ['now:X', 'Tom Ekman', 'Tim Ek', false]], 'renamed again before an answer: the contacts logged in between are asked about too');
    eq(CC.movedName(CC.leaveName(again.ids, again.pairs[0]), again.pairs[1]), { X: 'Tim Ek', A: 'Ada', 'was:X': 'Tom Ek' }, '... each with an answer of its own'); }
  eq(CC.leaveName({ X: 'B', 'was:X': 'A' }, { id: 'X', key: 'X', from: 'B', to: 'C' }), { X: 'C', 'was:X': 'A', 'was:X:2': 'B' }, 'a second name left behind has a line of its own');
  const h = go(two, doc(['Tom Ek'], ['Tom Ek', 'Ada'])); eq([h.pairs.length, offered(h)], [1, 0], 'another class has a Tom Ek: told, no move offered');
  const later = P({ P1: ['Tom Ekman'], P2: ['Thomas Ek'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }] }, P2: { students: [{ id: 'Y', name: 'Thomas Ek' }] } });
  for (const [m, w] of [[{ ...left, Y: 'Tom Ek' }, 'answered'], [{ ...was, Y: 'Tom Ek' }, 'not answered']]) eq(offered(go(later, doc(['Tom Ek'], ['Tom Ek']), m, { X: 'Tom Ekman', Y: 'Thomas Ek' })), 0, "then P2's is renamed too, P1's note " + w + ": the contact might be P1's, so still no move");
  eq(go(later, doc([], []), { ...left, Y: 'Tom Ek' }, { X: 'Tom Ekman', Y: 'Thomas Ek' }), { pairs: [], apart: [], ids: { X: 'Tom Ekman', A: 'Ada', Y: 'Thomas Ek' } }, 'with nothing under the old name the new one simply comes in, and the mark in the map goes');
  eq(go(later, doc(['Tom Ek'], [])).ids.X, 'Tom Ek', '... but not while the old name is still on the saved list: a contact could yet be logged for it');
  eq(offered(go(one, doc(['Tom Ek'], ['Tom Ek']), { ...was, Y: 'tom  ek' }, { ...now, Y: 'tom  ek' })), 0, 'a second id in the map with the name (a class that is gone)');
  const X = { P1: { students: [{ id: 'X', name: 'Tom Ekman' }] } }, np = { P1: ['Tom Ekman'] };
  eq(offered(go(P(np, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }, { id: 'B', name: 'Thomas Berg', preferred: 'Tom Ek' }] } }), doc(['Tom Ek'], ['Tom Ek']))), 0, "another child's preferred name");
  eq(offered(go(P(np, X, { crh_archived_students: { P1: ['Tom Ek'] } }), doc(['Tom Ek'], ['Tom Ek']))), 0, 'a withdrawn child');
  eq(offered(go(P(np, X, { crh_archive_v1: { version: 1, rosters: [], years: [{ rosters: [{ name: 'Old', names: ['Tom Ek'], students: [] }] }] } }), doc(['Tom Ek'], ['Tom Ek']))), 0, 'a class of an archived year');
  eq(offered(go(P(np, X, { crh_archive_v1: { version: 1, rosters: [{ name: 'P1', names: ['Tom Ek'], students: [{ id: 'X', name: 'Tom Ek' }] }], years: [] } }), doc(['Tom Ek'], ['Tom Ek']))), 1, 'the same child in the archive is no other child');
  eq(offered(go(one, doc(['Tom Ek', 'Tom Ekman'], ['Tom Ek']))), 0, "both names on 068's own list");
  eq(offered(go(one, doc(['Tom Ek'], ['Tom Ek', 'Tom Ekman']))), 0, 'contacts already under the new name that is not on the list');
  eq(offered(go(one, doc(['Tom Ekman'], ['Tom Ek', 'Tom Ekman']))), 1, 'the new name saved to the list before the contacts followed');
  eq(offered(go(one, doc(['Tom Ek'], ['Tom Ek'], { P3: ['Tom Ek'] }))), 0, 'a class without ids once loaded here had the name');
  const chain = go(P({ P1: ['B', 'C'] }, { P1: { students: [{ id: 'X', name: 'B' }, { id: 'K', name: 'C' }] } }), doc(['A', 'B'], ['A', 'B']), { X: 'A', K: 'B' }, { X: 'B', K: 'C' });
  eq([offered(chain), chain.pairs.length], [0, 2], "A becomes B while B becomes C: no move is offered, both are told");
  for (const [a, b, same] of [['Smith, Ada', 'Ada Smith', true], ['TOM  EK', 'Tom Ek', true], ['Ek,tom', 'tom  EK', true], ["Mary O'Neil", 'mary o’neil', true], ['Jose\u0301 Ek', 'José Ek', true], ['Li, Ana', 'Ana Li', true], ['Li Ana', 'Ana Li', false], ['Li, Ana', 'Ana, Li', false], ['T. E.', 'E. T.', false], ['Jose Perez', 'José Pérez', false], ['Tú', 'Tư', false], ['Юлий', 'Юлии', false], ['Ana 😀', 'Ana 😎', false], ['Ana *', 'Ana', false], ['Mary-Ann Ek', 'Mary Ann Ek', false], ['Jon Ek', 'John Ek', false], ['Ana Smith', 'Ada Smith', false], ['Ann Alee', 'Anna Lee', false], ['Tom Ek', 'Tom Ek Jr.', false], ['李 明', '李 华', false], ['!!', '??', false]]) eq(ctx.LeaveAsk.sameWords(a, b), same, `${a} / ${b}: ${same ? 'the same words' : 'asked about'}`);
  const cls = [[{ id: 'X', name: 'B' }], [{ id: 'X', name: 'A' }, { id: 'Y', name: 'Z' }]];
  eq([CC.namesNow({ X: 'A', Y: 'Q', 'was:X': 'K' }, cls), CC.namesNow({ X: 'A' }, [[]].concat(cls))], [{ X: 'B', Y: 'Z' }, { X: 'A' }], 'a copy of a class: the loaded class counts, else the name that has not changed');
  eq(CC.bareNames({ P3: ['Kai'] }, 'P1', [{ id: null, name: 'Tom Ek' }, { id: 'A', name: 'Ada' }]), { P3: ['Kai'], P1: ['Tom Ek'] }, 'bareNames keeps the names a class gave without an id');
  eq(CC.bareNames({ P1: ['Tom Ek', 'Old Name'] }, 'P1', [{ id: 'X', name: 'Tom Ek' }]), { P1: ['Old Name'] }, '... and drops one that has an id now');
  const w = (contacts, guardian, clash) => CC.pairWords({ from: 'Tom Ek', to: 'Nia Cole', contacts, guardian, clash });
  eq([w(3, false), w(1, false), w(0, true), w(2, true)], ['Tom Ek is now Nia Cole on the roster. 3 contacts are still under Tom Ek.', 'Tom Ek is now Nia Cole on the roster. 1 contact is still under Tom Ek.', 'Tom Ek is now Nia Cole on the roster. The guardian note is still under Tom Ek.', 'Tom Ek is now Nia Cole on the roster. 2 contacts and the guardian note are still under Tom Ek.'], 'the words');
  ok(/Another student may have one of these names, so nothing is moved\. To change a contact, press Edit/.test(w(1, false, true)), '... and for a namesake');
}
{ // AI-501: what the form of 068 says about its student when another tab has moved the contacts
  const D = (l, by = {}) => ({ entries: l.map(([id, student]) => ({ id, student })), guardians: { v: 1, byName: by } }), m = (was, now, name = 'Kai') => { const r = CC.movedAway(name, was, now); return r && CC.movedWords(r); };
  eq([m(D([['1', 'Kai'], ['2', 'Kai'], ['3', 'Zoe']]), D([['1', 'Kay'], ['2', 'Kay'], ['3', 'Zoe']])), m(D([['1', 'Kai']]), D([['1', 'Kay'], ['4', 'Zoe']]))], ['Kai\u2019s contacts were moved to Kay in another tab.', 'Kai\u2019s contact was moved to Kay in another tab.'], 'moved');
  eq([m(D([['1', 'Kai'], ['2', 'Kai']]), D([['1', 'Kay'], ['2', 'Kai']])), m(D([['1', 'Kai']]), D([])), m(D([['1', 'Kai'], ['2', 'Kai']]), D([['1', 'Kay'], ['2', 'Zoe']])), m(D([]), D([])), m(D([['1', 'Kai']]), D([['1', 'Kai']]))], [null, null, null, null, null], 'one contact given to somebody else, a contact deleted, two names, nothing: not a move');
  const note = { guardian: 'Mr. O', prefer: '' }; eq([m(D([], { Kai: note }), D([], { Kay: note })), m(D([], { Kai: note }), D([], {})), m(D([], { Kai: note }), D([], { Kai: note, Kay: note }))], ['Kai\u2019s guardian note was moved to Kay in another tab.', null, null], 'the guardian note alone');
}
eq(CC.guardianOf(g, 'toString'), { guardian: '', prefer: '' }, 'guardianOf does not read the prototype');
eq(CC.guardianOf(g, 'Ada Okonkwo').prefer, 'Email', 'guardianOf finds one');
eq(CC.METHODS, ctx.ContactLog.METHODS, 'the six methods are the ones 068 and the shared log use');

console.log(`pcl-core: ${passed} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
