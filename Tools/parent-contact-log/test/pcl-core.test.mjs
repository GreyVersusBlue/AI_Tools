// pcl-core.test.mjs — the pure half of 068's follow-ups, guardian notes and class filter (WG09).
//   node Tools/parent-contact-log/test/pcl-core.test.mjs
// Every name here is invented. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {}; vm.createContext(ctx);
for (const f of ['_shared/contact-log.js', 'Tools/parent-contact-log/pcl-core.js']) {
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

// ---- AI-499: contacts follow a rename only when both names can mean nobody else
{
  const P = (np, rec, more) => CC.everyone({ np_rosters: np, crh_students_v1: { version: 1, rosters: rec }, ...more });
  const doc = (list, students, bare) => ({ list, entries: students.map((s, i) => ({ id: 'e' + i, student: s })), guardians: { v: 1, byName: {} }, bare });
  const two = P({ P1: ['Tom Ekman', 'Ada'], P2: ['Tom Ek'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }, { id: 'A', name: 'Ada' }] }, P2: { students: [{ id: 'Y', name: 'Tom Ek' }] } });
  const one = P({ P1: ['Tom Ekman', 'Ada'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }, { id: 'A', name: 'Ada' }] } });
  const was = { X: 'Tom Ek', A: 'Ada' }, now = { X: 'Tom Ekman', A: 'Ada' };
  const go = (people, d, b = was, a = now) => CC.followRenames(b, a, people, d);
  eq(go(one, doc(['Tom Ek', 'Ada'], ['Tom Ek'])), { moves: [{ from: 'Tom Ek', to: 'Tom Ekman' }], left: [], ids: now }, 'nobody else has the name: the contact follows');
  const h = go(two, doc(['Tom Ek'], ['Tom Ek', 'Ada']));
  eq([h.moves, h.left], [[], [{ from: 'Tom Ek', to: 'Tom Ekman', contacts: 1, guardian: false }]], 'another class has a Tom Ek: nothing moves, and it is told');
  eq(h.ids, { X: 'Tom Ekman', A: 'Ada', 'was:X': 'Tom Ek' }, '... and the name left behind stays contested in the map');
  const later = P({ P1: ['Tom Ekman'], P2: ['Thomas Ek'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }] }, P2: { students: [{ id: 'Y', name: 'Thomas Ek' }] } });
  eq(go(later, doc(['Tom Ek'], ['Tom Ek']), { ...h.ids, Y: 'Tom Ek' }, { ...h.ids, Y: 'Thomas Ek' }).moves, [], "then P2's is renamed too: the contact might be P1's, so it still stays");
  eq(go(later, doc(['Tom Ek'], []), { ...h.ids, Y: 'Tom Ek' }, { ...h.ids, Y: 'Thomas Ek' }).ids, { X: 'Tom Ekman', A: 'Ada', Y: 'Thomas Ek' }, 'with nothing kept under the name the mark in the map goes');
  eq(go(one, doc(['Tom Ek'], ['Tom Ek']), { ...was, Y: 'tom  ek' }, { ...now, Y: 'tom  ek' }).moves, [], 'a second id in the map with the name (a class that is gone)');
  eq(go(P({ P1: ['Tom Ekman'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }, { id: 'B', name: 'Thomas Berg', preferred: 'Tom Ek' }] } }), doc(['Tom Ek'], ['Tom Ek'])).moves, [], "another child's preferred name");
  eq(go(P({ P1: ['Tom Ekman'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }] } }, { crh_archived_students: { P1: ['Tom Ek'] } }), doc(['Tom Ek'], ['Tom Ek'])).moves, [], 'a withdrawn child');
  eq(go(P({ P1: ['Tom Ekman'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }] } }, { crh_archive_v1: { version: 1, rosters: [], years: [{ rosters: [{ name: 'Old', names: ['Tom Ek'], students: [] }] }] } }), doc(['Tom Ek'], ['Tom Ek'])).moves, [], 'a class of an archived year');
  eq(go(P({ P1: ['Tom Ekman'] }, { P1: { students: [{ id: 'X', name: 'Tom Ekman' }] } }, { crh_archive_v1: { version: 1, rosters: [{ name: 'P1', names: ['Tom Ek'], students: [{ id: 'X', name: 'Tom Ek' }] }], years: [] } }), doc(['Tom Ek'], ['Tom Ek'])).moves.length, 1, 'the same child in the archive is no other child');
  eq(go(one, doc(['Tom Ek', 'Tom Ekman'], ['Tom Ek'])).moves, [], "both names on 068's own list");
  eq(go(one, doc(['Tom Ek'], ['Tom Ek', 'Tom Ekman'])).moves, [], 'contacts already under the new name that is not on the list');
  eq(go(one, doc(['Tom Ekman'], ['Tom Ek', 'Tom Ekman'])).moves.length, 1, 'the new name typed into the list before the contacts followed');
  eq(go(one, doc(['Tom Ek'], ['Tom Ek'], { P3: ['Tom Ek'] })).moves, [], 'a class without ids once loaded here had the name');
  const chain = go(P({ P1: ['B', 'C'] }, { P1: { students: [{ id: 'X', name: 'B' }, { id: 'K', name: 'C' }] } }), doc(['A', 'B'], ['A', 'B']), { X: 'A', K: 'B' }, { X: 'B', K: 'C' });
  eq([chain.moves, chain.left.length], [[], 2], 'A becomes B while B becomes C: neither takes the other one\'s');
  eq(CC.bareNames({ P3: ['Kai'] }, 'P1', [{ id: null, name: 'Tom Ek' }, { id: 'A', name: 'Ada' }]), { P3: ['Kai'], P1: ['Tom Ek'] }, 'bareNames keeps the names a class gave without an id');
  eq(CC.bareNames({ P1: ['Tom Ek', 'Old Name'] }, 'P1', [{ id: 'X', name: 'Tom Ek' }]), { P1: ['Old Name'] }, '... and drops one that has an id now');
  const w1 = CC.leftWords([{ from: 'Tom Ek', to: 'Tom Ekman', contacts: 2, guardian: true }]);
  ok(/^2 contacts and 1 guardian note were left under the old name/.test(w1.head) && w1.lines[0] === 'Tom Ek (now Tom Ekman): 2 contacts and the guardian note' && /press Edit/.test(w1.how), 'the words: ' + JSON.stringify(w1));
  eq(CC.leftWords([]), null, 'nothing left, nothing said');
}
eq(CC.guardianOf(g, 'toString'), { guardian: '', prefer: '' }, 'guardianOf does not read the prototype');
eq(CC.guardianOf(g, 'Ada Okonkwo').prefer, 'Email', 'guardianOf finds one');
eq(CC.METHODS, ctx.ContactLog.METHODS, 'the six methods are the ones 068 and the shared log use');

console.log(`pcl-core: ${passed} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
