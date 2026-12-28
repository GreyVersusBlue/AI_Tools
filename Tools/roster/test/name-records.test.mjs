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
add('one leaves, two are new', { typed: true, next: ['Jon Li', 'Ada Byron', 'Kai Li'], rosters: [] }, [], { pairs: [], moves: [], kept: ['Tom Ek'] });
add('two leave, one with nothing', { typed: true, was: ['Tom Ek', 'Ada Byron', 'Max Li'], next: ['Jon Li', 'Ada Byron'], rosters: [] }, [], { pairs: [], moves: [], kept: ['Tom Ek'] });
add('typed: the ids are left alone', { typed: true, next: ['Tom Ek'], rosters: [NEW, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: ['Ada Byron'] });
add('typed: a new name takes no id from somebody who left nothing', { typed: true, was: ['Ada Byron'], held: {}, next: ['Tom Ek'], rosters: [] }, [], { pairs: [], moves: [], ids: { a2: 'Ada Byron' }, kept: [] });
add('typed: an id does not say who a new name is', { typed: true, next: ['Nia Cole', 'Ada Byron', 'Kai Li'], rosters: [NIA, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: ['Tom Ek'] });
add('typed: who was on the list is who he was', { typed: true, from: '', to: '', next: ['Tom Ek', 'Ada Byron', 'Kai Li'], rosters: [P1, P2] }, [], { pairs: [], moves: [], ids: IDS, kept: [] });
add('two change places', { ...load1({ name: 'P1', students: [{ id: 'a2', name: 'Tom Ek' }, { id: 'a1', name: 'Ada Byron' }] }) }, [], { pairs: ['again Tom Ek>Tom Ek', 'again Ada Byron>Ada Byron'], moves: [['Tom Ek', 'Tom Ek (earlier)'], ['Ada Byron', 'Ada Byron (earlier)']], kept: ['Tom Ek (earlier)', 'Ada Byron (earlier)'] });
add('his own again, the other one apart', { was: ['Tom Ek'], from: 'P2', to: 'P1', ids: { a1: 'Tom Ek (earlier)', b1: 'Tom Ek' }, held: { 'Tom Ek (earlier)': '2', 'Tom Ek': '1' }, next: ['Tom Ek'], rosters: [{ name: 'P1', students: [{ id: 'a1', name: 'Tom Ek' }] }, P2] }, [0], { pairs: ['renamed Tom Ek (earlier)>Tom Ek', 'again Tom Ek>Tom Ek'], moves: [['Tom Ek (earlier)', 'Tom Ek'], ['Tom Ek', 'Tom Ek (earlier)']], ids: { a1: 'Tom Ek', b1: 'Tom Ek (earlier)' }, kept: ['Tom Ek (earlier)'] });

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
  'the other student with the same words': ["return x === n || was.indexOf(x) === -1;", "return true;"],
  'two old names of the same words': ["&& (to === n || heldKey[k].length === 1)", ""],
  'apart, but under the same name': ["var t = apart(x.to); moves.push([x.from, t]); kept.push(t);", "kept.push(x.from);"],
  'asked again and again': ["(q.rowOf[key(n)] || []).forEach(function (i) { ids[i] = n; });", ""],
  'an id stays with a name that has somebody else': ["if (ids[i] === n) delete ids[i];", ""],
  'typed names are read by their ids': ["var rosters = q.typed ? [] : q.rosters;", "var rosters = q.rosters;"],
  'typed: every name is new': ["if (q.typed) return true;", ""],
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
console.log(`\n${CASES.length} cases, ${Object.keys(MUTANTS).length} mutants, ${failed} failed`);
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
