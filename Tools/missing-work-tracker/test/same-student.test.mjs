// same-student.test.mjs: the pure half of AI-501, without a browser.
//
//   node Tools/missing-work-tracker/test/same-student.test.mjs   (npm run test:same-student-core)
//
// 'Same student as...' (LeaveAsk.pick / join / joinWords, AttendanceCore.joinPlan / joinStudents and the same of MissingWork):
// over random classes no mark is lost that the plan does not name, and nobody else's is touched. LeaveAsk.keeper: two tabs
// that write in any order, with writes that are refused. ContactCore.renames().apart: when 068 offers a way back.
// StudentSnapshot.attention: only students in class, by the rule of 124's own label. Then each rule broken: it must go red.
import fs from 'node:fs';
import vm from 'node:vm';

const src = f => fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
const SRC = { ask: src('Tools/missing-work-tracker/leave-ask.js'), alc: src('Tools/attendance-lunch-count/alc-core.js'), mw: src('Tools/missing-work-tracker/mw-core.js'), pcl: src('Tools/parent-contact-log/pcl-core.js'), snap: src('_shared/student-snapshot.js') };
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clone = x => JSON.parse(JSON.stringify(x));

function suite(S, stats) {
  const w = { console }; w.window = w; vm.createContext(w); for (const k of ['ask', 'alc', 'mw', 'pcl', 'snap']) vm.runInContext(S[k], w);
  const { LeaveAsk: L, AttendanceCore: A, MissingWork: M, ContactCore: C, StudentSnapshot: SS } = w, bad = [];
  const ok = (c, m) => { stats.n++; if (!c) bad.push(m); }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // the order of the list: a guess, never an answer
  const cls = [{ id: 'x1', name: 'Ada Byron' }, { id: 'x2', name: 'Zoe Ek' }, { id: 'x3', name: 'Nia Cole' }, { id: 'x4', name: 'Jon Vale' }];
  let p = L.pick({ id: 'k1-x3', name: 'Jon Ek' }, cls); eq([p.likely.map(s => s.id), p.rest.map(s => s.id)], [['x3', 'x4', 'x2'], ['x1']], 'the id he was kept from, then the same first or last name by the alphabet, then the rest');
  p = L.pick({ id: 'k2-' + 'y'.repeat(30).slice(0, 21), name: 'Q' }, [{ id: 'y'.repeat(22), name: 'B' }, { id: 'z', name: 'A' }]); eq(p.likely.map(s => s.name), ['B'], 'a kept id that was cut at 24 letters');
  eq(L.pick({ id: 's9', name: 'Ek, Jon' }, cls).likely.map(s => s.id), ['x4', 'x2'], "'Ek, Jon' is Jon Ek"); eq(L.labels([{ id: 'a', name: 'Tom Ek' }, { id: 'b', name: 'Bo' }, { id: 'c', name: 'ek, tom' }]).map(s => s.label), ['Tom Ek (number 1 in the class)', 'Bo', 'ek, tom (number 3 in the class)'], 'two of one name are told apart');

  // random classes: what the plan says is what happens, to these two and to nobody else
  const r = rng(11), pick = a => a[Math.floor(r() * a.length)];
  for (let n = 0; n < 400; n++) {
    const att = n % 2 === 0, ids = ['a', 'b', 'c', 'k1-a'], other = r() < 0.5; let s, slots;
    if (att) { s = A.blankSection('P'); s.students = ids.map(i => ({ id: i, name: i })); for (let d = 1; d < 7; d++) ids.forEach(i => { if (r() < 0.6) A.setMark(s, '2026-10-0' + d, i, pick(['P', 'A', 'T', 'E'])); if (r() < 0.5 && !/[AE]/.test(A.markOf(s, '2026-10-0' + d, i))) A.setLunch(s, '2026-10-0' + d, i, pick(['hot', 'cold', 'bag'])); }); slots = i => clone(A.slots(s, i)); }
    else { s = M.blankSection('P'); s.students = ids.map(i => ({ id: i, name: i })); for (let d = 1; d < 7; d++) { const a = M.addAssignment(s, 'W' + d, ''); ids.forEach(i => { if (r() < 0.6) M.setCell(s, a, i, pick(['M', 'L', 'E'])); }); } slots = i => ({ marks: Object.fromEntries(s.assignments.map(a => [a.id, M.markAt(s, a.id, i)]).filter(x => x[1])), lunches: {} }); }
    const from = slots('k1-a'), to = slots('b'), rest = [slots('a'), slots('c')], core = att ? A : M, plan = clone(core.joinPlan(s, 'k1-a', 'b', other)); eq([slots('k1-a'), slots('b')], [from, to], 'joinPlan changes nothing');
    core.joinStudents(s, 'k1-a', 'b', other); const now = slots('b'); eq([slots('a'), slots('c')], rest, 'nobody else is touched'); ok(!s.students.some(x => x.id === 'k1-a') && !JSON.stringify(s).includes('"k1-a"'), 'the row is gone, with nothing left under it');
    /* every record of the two is there, or is one of those the plan names */
    let moved = { marks: 0, lunches: 0 }; for (const k of ['marks', 'lunches']) for (const [of, had] of [['from', from], ['to', to]]) for (const d in had[k]) {
      const gone = plan.lost.some(x => x.key === d && x.kind === k && x.of === of && x.value === had[k][d]), twin = of === 'from' ? to[k][d] : from[k][d];
      if (!gone) { ok(now[k][d] === had[k][d], `a ${k} of ${of} is gone and not named`); if (of === 'from') moved[k]++; } else ok(twin !== undefined || (k === 'lunches' && /[AE]/.test(now.marks[d])), 'only where both have one, or a lunch on a day marked absent');
      if (gone && twin !== undefined && k === 'marks') eq([of, now.marks[d]], [other ? 'to' : 'from', twin], 'whose stays');
    }
    eq(plan.moved, moved, 'the number that is said'); eq(Object.keys(now.marks).length + Object.keys(now.lunches).length + plan.lost.length, [from, to].reduce((t, x) => t + Object.keys(x.marks).length + Object.keys(x.lunches).length, 0), 'nothing else came or went');
    if (att) ok(!Object.keys(now.lunches).some(d => /[AE]/.test(now.marks[d])), 'no lunch on a day marked absent');
  }
  const W = (f, t, o, lunch) => { const plan = L.join(f, t, { other: o, away: m => m === 'A' }); void lunch; return L.joinWords({ from: 'Jon Ek', to: 'John Ek', plan, other: o, per: n => `On ${n} days`, day: k => k, say: v => v }); };
  const m = marks => ({ marks, lunches: {} });
  eq(W(m({ 1: 'P' }), m({})).text, 'Jon Ek’s 1 mark goes to John Ek. Jon Ek is then off this list.', 'one mark');
  eq([W(m({ 1: 'P', 2: 'P' }), m({ 1: 'A', 2: 'A' })).button, W(m({ 1: 'P', 2: 'P' }), m({ 1: 'A' }), true).button], ['Remove 2 marks of Jon Ek', 'Move 2 marks to John Ek, remove 1 mark'], 'the button says what goes');

  // two tabs, one store
  for (let n = 0; n < 300; n++) {
    let disk = {}, full = false; const want = {}, tab = () => { const k = L.keeper({ read: () => clone(disk), write: d => { if (full) return false; disk = clone(d); return true; } }); let doc = k.read(); return { press(key, v) { doc = k.read(); const f = d => { d[key] = v; }; f(doc); k.hold(f); return k.write(doc); }, late: () => k.waiting(), doc: () => doc, flush() { doc = k.read(); return k.write(doc); } }; }, tabs = [tab(), tab()], own = [{}, {}];
    for (let i = 0; i < 14; i++) { full = r() < 0.3; const t = r() < 0.5 ? 0 : 1, key = 'abcdefgh'[Math.floor(r() * 4) + t * 4], v = i + 1; const kept = tabs[t].press(key, v); own[t][key] = v; if (kept) { Object.assign(want, own[t]); own[t] = {}; } ok(tabs[t].late() === !kept, 'it knows what is not stored'); eq(clone(disk), clone(want), 'the store'); ok(Object.keys(own[t]).every(x => tabs[t].doc()[x] === own[t][x]), 'what is not stored is still on the screen'); }
    full = false; tabs.forEach((t, i) => { t.flush(); Object.assign(want, own[i]); }); eq(Object.entries(disk).sort(), Object.entries(want).sort(), 'and is stored in the end');
  }

  // a held change that cannot be done any more is let go, and said once; one without words is let go in silence
  { let disk = { t: 'Essay' }, full = true; const said = [], k = L.keeper({ read: () => clone(disk), write: d => { if (full) return false; disk = clone(d); return true; }, lost: l => said.push(...l) }), name = (from, to) => d => { if (d.t !== from) return false; d.t = to; };
    k.hold(name('Essay', 'Two'), 'Two'); k.hold(name('Two', 'Three'), 'Three'); eq(k.read().t, 'Three', 'held changes are done in order'); disk.t = 'Theirs'; eq([k.read().t, said, k.waiting()], ['Theirs', ['Two', 'Three'], false], 'the title was changed elsewhere: both are let go and named'); k.read(); eq(said.length, 2, '... once'); k.hold(name('Essay', 'x')); k.read(); eq([said.length, k.waiting()], [2, false], 'without words: in silence'); }

  // 068: the way back
  const E = [{ id: 'e1', student: 'Jon Ek' }], doc = (list, entries = E) => ({ list, entries, guardians: { v: 1, byName: {} }, bare: {} }), hub = (...l) => l.map(([id, name]) => ({ id, name, preferred: '' })), run = (ids, now, people, d) => clone(C.renames(ids, {}, now, people, d));
  const start_ = run({ X: 'Jon Ek' }, { X: 'John Ek' }, hub(['X', 'John Ek']), doc(['Jon Ek'])).pairs[0], left = clone(C.leaveName({ X: 'Jon Ek' }, start_));
  let q = run(left, { X: 'John Ek' }, hub(['X', 'John Ek']), doc(['John Ek'])); eq([q.pairs, q.apart.map(x => [x.id, x.from, x.to, x.contacts])], [[], [['X', 'Jon Ek', 'John Ek', 1]]], 'left apart: not asked again by itself, and there is a way back'); eq(C.pairWords(q.apart[0]), 'You left 1 contact under Jon Ek. Is Jon Ek the same student as John Ek?', 'the question');
  eq(run(left, { X: 'John Ek' }, hub(['X', 'John Ek'], ['Y', 'Jon Ek']), doc(['John Ek'])).apart, [], 'a Jon Ek in another class: no way back'); eq(run(left, { X: 'John Ek' }, hub(['X', 'John Ek'], ['Y', 'John Ek']), doc(['John Ek'])).apart, [], 'another John Ek: none'); eq(run(left, { X: 'John Ek' }, hub(['X', 'John Ek']), doc(['John Ek', 'Jon Ek'])).apart, [], 'both on the saved list: none');
  eq(run(left, { X: 'John Ek' }, hub(['X', 'John Ek']), doc(['John Ek'], [])), { pairs: [], apart: [], ids: { X: 'John Ek' } }, 'nothing under the name any more: the line goes'); eq(clone(C.movedName(left, q.apart[0])), { X: 'John Ek' }, 'the same student after all: the line goes');
  const noted = clone(C.leaveName({ X: 'Jon Ek' }, { ...start_, clash: true })); q = run(noted, { X: 'John Ek' }, hub(['X', 'John Ek']), doc(['John Ek'])); eq(q.apart, [], 'OK on a note about a namesake: no way back, also when the namesake is gone'); eq(q.ids, noted, '... and the name stays contested');

  // 010 counts who is in class
  const mm = (students, rosterName = 'P1') => ({ v: 1, data: { v: 1, sections: { P1: { rosterName, students, assignments: [{ id: 'x', title: 'x', due: '' }, { id: 'y', title: 'y', due: '' }], cells: { x: Object.fromEntries(students.map(s => [s.id, 'M'])), y: Object.fromEntries(students.map(s => [s.id, 'M'])) } } } } });
  const count = (mwt, names, recs, asked = []) => SS.attention({ today: '2026-12-15', now: 0, read: k => { asked.push(k); return clone({ mwt_v1: mwt, np_rosters: names && { P1: names }, crh_students_v1: recs && { rosters: { P1: { students: recs } } } }[k] ?? null); } }).missing2plus;
  const jj = [{ id: 'a', name: 'John Ek' }, { id: 'k1-a', name: 'Jon Ek', kept: '2026-12-01' }]; eq([count(mm(jj, '')), count(mm(jj), ['John Ek'], [{ id: 'a', name: 'John Ek' }])], [1, 1], 'a kept student is not in class');
  const asked = []; count(mm(jj, ''), null, null, asked); ok(!asked.includes('np_rosters') && !asked.includes('crh_students_v1'), 'no roster is read when no class names one');
  for (let n = 0; n < 400; n++) {
    const NM = ['Jon Ek', 'John Ek', 'Ada B', 'ada  b', 'Kai O'], rec = [], names = []; for (let i = 0; i < 4; i++) if (r() < 0.8) { const nm = pick(NM); if (!names.some(x => x.toLowerCase() === nm.toLowerCase())) { names.push(nm); if (r() < 0.8) rec.push({ id: 'i' + i, name: nm }); } }
    const students = ['i0', 'i1', 'i2', 'i3', 's1', 'k1-i0'].filter(() => r() < 0.7).map(id => (r() < 0.25 ? { id, name: pick(NM), kept: '2026-12-01' } : { id, name: pick(NM) })), mwt = mm(students, r() < 0.8 ? 'P1' : ''), s = mwt.data.sections.P1;
    const off = M.outOf(s, names.map(x => ({ id: (rec.find(y => y.name === x) || {}).id, name: x }))); eq(count(mwt, names, rec), students.filter(x => !off[x.id]).length, `010 and 124's label: ${JSON.stringify([students, names, rec])}`);
  }
  return bad;
}

const st = { n: 0 }, real = suite(SRC, st); let failed = real.length;
real.slice(0, 8).forEach(b => console.log('  FAIL ' + b)); if (!failed) console.log(`  ok   ${st.n} checks`);
const MUT = [
  ['the likely one is not first', 'ask', 'likely: first.concat(then)', 'likely: then.concat(first)'],
  ['a mark goes over another without a word', 'ask', "out.lost.push(o.other ?", 'void (o.other ?'],
  ["the kept one's stay by default", 'ask', 'if (!o.other) return;', ''],
  ['a lunch on a day marked absent', 'ask', 'if (o.away) Object.keys', 'if (false) Object.keys'],
  ['that lunch goes without a word', 'ask', "out.lost.push({ key: k, kind: 'lunches', of: mine", "void ({ key: k, kind: 'lunches', of: mine"],
  ['the number counts what is removed', 'ask', 'if (mine) out.moved.lunches--;', ''],
  ['the row stays', 'alc', 'removeStudent(section, from);', ''], ['the row stays (124)', 'mw', 'removeStudent(section, from);', ''],
  ['a stale mark of the other stays beside it', 'alc', 'delete d.a[to]; delete d.l[to];', ''],
  ['a tab writes what it read before', 'ask', 'var d = q.read(), gone = [];', 'var d = this.d = this.d || q.read(), gone = [];'],
  ['what could not be stored is forgotten', 'ask', 'if (ok) wait = []; return ok;', 'wait = []; return ok;'],
  ['a held change that is refused later goes without a word', 'ask', 'if (gone.length && q.lost) q.lost(gone);', ''],
  ['what is stored is done again for ever', 'ask', 'if (ok) wait = []; return ok;', 'return ok;'],
  ['068 offers a way back whoever has the name', 'pcl', 'if (contested(id, from, to, key)) return;', ''],
  ['068: its own answer stands in the way', 'pcl', 'contested(id, from, to, key)', 'contested(id, from, to)'],
  ['068: a way back after a note about a namesake', 'pcl', "(pair.clash ? ':x' : '')", "''"],
  ['010 counts the kept', 'snap', 'if (st.kept || (any', 'if ((any'],
  ['010 counts who left and is not updated yet', 'snap', '|| (any && !own(ids', '|| (false && !own(ids'],
];
for (const [name, f, from, to] of MUT) {
  const s = SRC[f].replace(from, to); if (s === SRC[f]) { failed++; console.log(`  FAIL mutant "${name}": its text is not there`); continue; }
  let red; try { red = suite({ ...SRC, [f]: s }, { n: 0 }).length > 0; } catch { red = true; }
  if (red) console.log(`  ok   mutant "${name}" goes red`); else { failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`\nsame-student: ${failed ? failed + ' failed' : 'all passed'}`);
process.exit(failed ? 1 : 0);
