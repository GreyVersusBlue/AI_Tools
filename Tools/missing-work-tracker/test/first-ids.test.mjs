// first-ids.test.mjs: a class that had only names gets its ids, and nobody's marks go to a namesake unasked (AI-506). Pure Node:
// the real store.js and roster.js, the real cores of 123 and 124, and the words of first-ids.js.
//
//   node Tools/missing-work-tracker/test/first-ids.test.mjs   (npm run test:first-ids-core)
//
// First: WHY IT ASKS. Two years are played, one where nobody left and one where Tom Ek left and another Tom Ek was typed in. All
// that is stored afterwards is the same but for the random part of the ids, so no code could tell them apart. Then the rule in both
// tools, the words, 20 everyday classes with the questions counted, and each rule broken: it must go red.
import fs from 'node:fs';
import vm from 'node:vm';

const src = f => fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
const SRC = { store: src('_shared/store.js'), roster: src('_shared/roster.js'), ask: src('Tools/missing-work-tracker/leave-ask.js'), first: src('Tools/missing-work-tracker/first-ids.js'), alc: src('Tools/attendance-lunch-count/alc-core.js'), mw: src('Tools/missing-work-tracker/mw-core.js'), snap: src('_shared/student-snapshot.js') };
const clone = x => JSON.parse(JSON.stringify(x)), T1 = '2026-12-28';
function world(S) {
  const data = {}, localStorage = { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: k => { delete data[k]; }, key: i => Object.keys(data)[i] || null, get length() { return Object.keys(data).length; } };
  const w = { localStorage, console, addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, setTimeout, clearTimeout }; w.window = w; vm.createContext(w);
  for (const k of ['store', 'roster', 'ask', 'first', 'alc', 'mw', 'snap']) vm.runInContext(S[k], w);
  return { w, data };
}
/* the two tools behind one face; a mark is ('A'/'M', slot 1, 2, ...) */
function tools(w) {
  const { AttendanceCore: A, MissingWork: M, Roster: R } = w;
  return {
    123: {
      core: A, make: () => A.blankSection('P1'), list: c => R.getStudents(c).map(s => ({ id: s.id || 'n:' + R.normKey(s.name), name: s.name })),
      plan: (s, l) => A.syncPlan(s, l), sync: (s, l, a) => A.syncStudents(s, l, a, T1), clean: s => A.clean({ v: 1, sections: { P1: s } }).sections.P1,
      mark: (s, id, n, v) => A.setMark(s, A.addDays('2026-09-01', n), id, v || 'A'), get: (s, id, n) => A.markOf(s, A.addDays('2026-09-01', n), id), v: ['A', 'T'],
    },
    124: {
      core: M, make: () => { const s = M.blankSection('P1'); for (let i = 0; i < 30; i++) M.addAssignment(s, 'Work ' + (i + 1), ''); return s; }, list: c => R.getStudents(c).map(s => ({ id: s.id, name: s.name })),
      plan: (s, l) => M.studentsPlan(s, 'P1', l), sync: (s, l, a) => M.setStudents(s, 'P1', l, a, T1), clean: s => M.clean({ v: 1, sections: { P1: s } }).sections.P1,
      mark: (s, id, n, v) => M.setCell(s, 'a' + n, id, v || 'M'), get: (s, id, n) => M.markAt(s, 'a' + n, id), v: ['M', 'L'],
    },
  };
}
const plainRows = clone;
function suite(S, stats) {
  const bad = [], ok = (c, m) => { stats.n++; if (!c) bad.push(m); }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const C = ['Tom Ek', 'Ada Byron', 'Kai Oduya'];
  const names = (W, l) => { W.data.np_rosters = JSON.stringify({ P1: l }); }, hub = (W, l) => { W.w.Roster.setRoster('P1', l); W.w.Roster.syncRecords('P1', l); };
  /* a class of the Name Picker, one mark for each of `marked`, in both tools */
  function start(l, marked) {
    const W = world(S), t = tools(W.w), s = {}; names(W, l);
    for (const k of [123, 124]) { s[k] = t[k].make(); t[k].sync(s[k], t[k].list('P1'), null); s[k].students.forEach(x => { if (marked.includes(x.name)) t[k].mark(s[k], x.id, 1); }); }
    return { W, t, s };
  }
  const by = (s, n, kept) => s.students.filter(x => x.name === n && !!x.kept === !!kept)[0];

  // no proof is stored: the two years leave the same bytes, but for the random part of the ids; one Save made all ids in both
  const left = another => {
    const { W, s } = start(C, ['Tom Ek']); if (another) { names(W, C.slice(1)); names(W, C); } hub(W, C);
    const ids = JSON.parse(W.data.crh_students_v1).rosters.P1.students.map(x => x.id); let t = JSON.stringify([W.data, s]); ids.forEach((id, i) => { t = t.split(id).join('ID' + i); });
    return { t, stamps: Math.max(...ids.map(x => parseInt(x.slice(1, 9), 36))) - Math.min(...ids.map(x => parseInt(x.slice(1, 9), 36))) };
  };
  const a = left(false), b = left(true); eq(a.t, b.t, 'a class where Tom left and another Tom came is stored as one where nobody left'); ok(a.stamps < 50 && b.stamps < 50, 'the ids of one Save, in both');

  for (const k of [123, 124]) {
    let { W, t, s } = start(C, ['Tom Ek', 'Ada Byron']), T = t[k], x = s[k]; hub(W, C); let l = T.list('P1'), p = T.plan(x, l);
    eq([p.first.map(q => q.from), p.pairs, p.leaving, Object.keys(p.carry).length], [['Tom Ek', 'Ada Byron'], [], [], 1], k + ': who has marks waits, who has none is just given the id');
    const r = T.sync(x, l, null); eq([r.full, r.kept], [undefined, []], k + ': nothing to report as kept');
    eq(x.students.map(q => [q.name, !!q.kept, q.id === l[C.indexOf(q.name)].id]), [['Tom Ek', false, true], ['Ada Byron', false, true], ['Kai Oduya', false, true], ['Tom Ek', true, false], ['Ada Byron', true, false]], k + ': the list is new at once, the marks from before beside it');
    eq([T.get(x, l[0].id, 1), T.get(x, by(x, 'Tom Ek', true).id, 1)], ['', T.v[0]], k + ': the new id has nothing');
    eq(T.core.waiting(T.clean(clone(x))), T.core.waiting(x), k + ': a reload keeps the question'); eq(T.core.waiting(x).map(q => [q.from, q.to.id === l[C.indexOf(q.from)].id, q.gap, q.clash]), [['Tom Ek', true, false, []], ['Ada Byron', true, false, []]], k + ': the question');
    p = T.plan(x, l); eq([p.first, p.pairs, p.leaving], [[], [], []], k + ': the next update asks nothing more'); T.sync(x, l, null); eq(T.core.waiting(x).length, 2, k + ': ... and the question still stands');
    // a mark made since belongs to the one on the list
    T.mark(x, l[1].id, 1, T.v[1]); T.mark(x, l[1].id, 2); const w = T.core.waiting(x), c = w[1].clash; eq([c.length, c[0].value, c[0].of], [1, T.v[0], 'from'], k + ': both have one for the same day: the one that goes is named');
    T.core.waiting(x, true).forEach(q => eq(q.clash, [], k + ': not worked out when quick'));
    const y = clone(x), tom = by(x, 'Tom Ek', true).id, ada = by(x, 'Ada Byron', true).id, was = by(x, 'Tom Ek', true);
    const res = T.core.answerWaiting(x, { [ada]: true }); eq([res.moved.map(q => q.from), res.apart.map(q => q.from)], [['Ada Byron'], ['Tom Ek']], k + ': Ada is the same, Tom is not');
    eq([T.get(x, l[1].id, 1), T.get(x, l[1].id, 2), T.get(x, l[0].id, 1), T.get(x, tom, 1)], [T.v[1], T.v[0], '', T.v[0]], k + ": Ada's newer mark stays, Tom's are the earlier Tom's");
    eq([by(x, 'Ada Byron', true), 'ask' in by(x, 'Tom Ek', true), was.kept, T.core.waiting(x)], [undefined, false, T1, []], k + ': nobody waits any more');
    p = T.plan(x, l); eq([p.first, p.pairs, p.leaving], [[], [], []], k + ': and nobody is asked about again');
    T.core.answerWaiting(y, {}); eq([T.get(y, tom, 1), T.get(y, ada, 1), T.core.waiting(y)], [T.v[0], T.v[0], []], k + ': none of them: all stay apart');

    // answered once, a later namesake is asked about as always
    hub(W, C.slice(0, 1).concat(C[2])); hub(W, ['Tom Ek', 'Kai Oduya', 'Ada Byron']); l = T.list('P1'); p = T.plan(x, l); eq([p.first.length, p.pairs.map(q => [q.from, q.kind])], [0, [['Ada Byron', 'again']]], k + ': a later namesake: the question as before');

    // way A: the ids first, then he leaves and another comes, and only then the first update
    ({ W, t, s } = start(C, ['Tom Ek'])); T = t[k]; x = s[k]; hub(W, C); hub(W, C.slice(1)); hub(W, C.slice(1).concat('Tom Ek')); l = T.list('P1'); T.sync(x, l, null); eq([T.get(x, by(x, 'Tom Ek').id, 1), T.core.waiting(x).length], ['', 1], k + ': ids, another Tom, then the first update: asked');

    // the same update with somebody gone, somebody renamed
    ({ W, t, s } = start(['Tom Ek', 'Ada Byron', 'Jon Ek', 'Bea Cole'], ['Tom Ek', 'Ada Byron', 'Jon Ek'])); T = t[k]; x = s[k]; hub(W, ['Tom Ek', 'Ada Byron', 'John Ek', 'Bea Cole']); l = T.list('P1'); T.sync(x, l, null);
    eq(T.core.waiting(x).map(q => [q.from, q.to.name, q.gap]), [['Tom Ek', 'Tom Ek', false], ['Ada Byron', 'Ada Byron', false], ['Jon Ek', 'John Ek', true]], k + ': a name that changed at the same time is in the one question, with a doubt');
    ({ W, t, s } = start(['Tom Ek', 'Ada Byron', 'Jon Ek'], ['Tom Ek', 'Ada Byron', 'Jon Ek'])); T = t[k]; x = s[k]; hub(W, ['Tom Ek', 'Ada Byron']); l = T.list('P1'); const left_ = T.sync(x, l, null);
    eq([left_.kept, T.core.waiting(x).map(q => q.from)], [['Jon Ek'], ['Tom Ek', 'Ada Byron']], k + ': who left is kept, and not in the question');
    // Tom left while the class had only names, and was kept; another Tom comes with the ids: a doubt, never in 'all the same'
    { const z = start(C, C), U = z.t[k], v = z.s[k]; names(z.W, C.slice(1)); U.sync(v, U.list('P1'), null); names(z.W, C); hub(z.W, C); U.sync(v, U.list('P1'), null);
      eq(U.core.waiting(v).map(q => [q.from, q.gap]), [['Ada Byron', false], ['Kai Oduya', false], ['Tom Ek', true]], k + ': who had left before is in the question with a doubt'); }
    // the one on the list leaves, or gets another name, while the question stands
    hub(W, ['Ada Byron']); hub(W, ['Ada Byron', 'Tom Ek']); l = T.list('P1'); T.sync(x, l, null); eq(T.core.waiting(x).map(q => [q.from, q.to.id === l[C.indexOf(q.from) ? 0 : 1].id, q.gap]), [['Ada Byron', true, false], ['Tom Ek', true, true]], k + ': another Tom since: the question is about him, with a doubt');
    { const v = clone(x), was = W.data.crh_students_v1, db = JSON.parse(was); db.rosters.P1.students[1].name = 'Tom Ekman'; W.data.crh_students_v1 = JSON.stringify(db); hub(W, ['Ada Byron', 'Tom Ekman']); T.sync(v, T.list('P1'), null);
      eq(T.core.waiting(v).map(q => [q.from, q.to.name, q.gap]), [['Ada Byron', 'Ada Byron', false], ['Tom Ek', 'Tom Ekman', true]], k + ': and it stays about him when his name changes'); W.data.crh_students_v1 = was; }
    hub(W, ['Ada Byron']); l = T.list('P1'); T.sync(x, l, null); eq([T.core.waiting(x).map(q => q.from), T.get(x, by(x, 'Tom Ek', true).id, 1)], [['Ada Byron'], T.v[0]], k + ': nobody of the name: no question about him, and the marks are kept');

    // no room for both: asked before anything changes
    const many = Array.from({ length: 250 }, (_, i) => 'Kid ' + (i + 1)); ({ W, t, s } = start(many, many)); T = t[k]; x = s[k]; hub(W, many); l = T.list('P1'); p = T.plan(x, l);
    eq([p.first.length, p.pairs.length, T.sync(clone(x), l, null).full], [0, 250, true], k + ': a list of 250, all with marks: no room to keep both, so the question comes first'); const all = {}; p.pairs.forEach(q => { all[q.id] = true; }); T.sync(x, l, { same: all }); eq([x.students.length, x.students.every(q => T.get(x, q.id, 1) === T.v[0])], [250, true], k + ': ... and the answer moves them');

    // a store of an older build, and an older build that drops what it does not know: still kept, nothing lost
    const z = start(C, C); hub(z.W, C); T = z.t[k]; x = z.s[k]; T.sync(x, T.list('P1'), null); const o = clone(x); o.students.forEach(q => { delete q.ask; }); eq([T.core.waiting(T.clean(o)), T.clean(o).students.filter(q => q.kept).length], [[], 3], k + ': without `ask` they are kept students as any other');
    eq(T.clean({ rosterName: 'P1', students: [{ id: 'q1', name: 'A', ask: 'q2' }, { id: 'q2', name: 'B', kept: 'x', ask: 'q1' }], days: {}, assignments: [], cells: {} }).students, [{ id: 'q1', name: 'A' }, { id: 'q2', name: 'B' }], k + ': `ask` only beside `kept`');
  }
  // 123: a day marked absent since has no lunch
  { const { W, t, s } = start(['Ada Byron'], []), A = W.w.AttendanceCore, x = s[123]; A.setLunch(x, T1, 'n:ada byron', 'hot'); hub(W, ['Ada Byron']); const l = t[123].list('P1'); t[123].sync(x, l, null); eq(A.totals(x, T1, { off: {}, today: T1 }).wait, 1, '123: a lunch alone waits too, and the count says it'); A.setMark(x, T1, l[0].id, 'A');
    eq(W.w.FirstIds.words({ roster: 'P1', list: A.waiting(x), day: () => 'Dec 28', say: () => 'Hot' }, {}).lines, ['Ada Byron (1 lunch choice; the lunch of Dec 28, Hot, goes: marked absent that day)'], '... the lunch that goes is named'); }

  // while marks wait nothing reads clean: 010's count, the split counts, the counts of a past day, the two files
  { const { W, t, s } = start(C, []), M = W.w.MissingWork, x = s[124], T = t[124], old = Object.fromEntries(x.students.map(q => [q.name, q.id])), put = (n, ...a) => a.forEach(i => T.mark(x, old[n], i));
    put('Tom Ek', 1, 2); put('Ada Byron', 1); put('Kai Oduya', 3); hub(W, C); const l = T.list('P1'); T.sync(x, l, null); const id = Object.fromEntries(l.map(q => [q.name, q.id]));
    const count = v => W.w.StudentSnapshot.attention({ today: T1, now: 0, read: key => (key === 'mwt_v1' ? { v: 1, data: { sections: { P1: v } } } : W.data[key] ? JSON.parse(W.data[key]) : null) }).missing2plus;
    eq(count(x), 1, '010: two that wait are counted, one is not two'); T.mark(x, id['Ada Byron'], 2); eq(count(x), 2, '010: one that waits and one since'); T.mark(x, id['Kai Oduya'], 3); eq(count(x), 2, '010: the same assignment twice is one'); T.mark(x, id['Tom Ek'], 1); T.mark(x, id['Tom Ek'], 4); eq(count(x), 2, '010: both rows with two are one student');
    const a = clone(x), b = clone(x); M.answerWaiting(a, {}); M.answerWaiting(b, Object.fromEntries(M.waiting(b).map(q => [q.id, true]))); eq([count(a), count(b)], [1, 2], '010: answered: only who is on the list');
    const j = clone(x), now = v => q => [M.missingFor(v, q).length]; M.answerWaiting(j, Object.fromEntries(M.waiting(j).map(q => [q.id, true]))); const sp = W.w.FirstIds.split({ list: M.waiting(x, true), now: now(x), all: now(j), min: 2 });
    eq(sp.map(q => [q.name, q.n, q.newer, q.listed]), [['Ada Byron', 2, 1, false]], 'the split: Ada has two only together; Tom is listed twice'); eq(W.w.FirstIds.splitText(sp[0], '2 missing'), 'Ada Byron may have 2 missing: 1 from before the update and 1 newer.', '... in words');
    T.mark(x, id['Kai Oduya'], 5); T.mark(x, id['Kai Oduya'], 6); const k = clone(x); M.answerWaiting(k, Object.fromEntries(M.waiting(k).map(q => [q.id, true]))); eq(W.w.FirstIds.split({ list: M.waiting(x, true), now: now(x), all: now(k), min: 2 }).map(q => q.name), ['Ada Byron'], '... nothing to add: his one from before is for the same assignment');
    const off = Object.fromEntries(M.waiting(x, true).map(q => [q.id, 'wait'])), g = M.gridRows(x, off); eq([g[2][0], g[5][0], M.readGrid(g).students], ['Tom Ek', 'Tom Ek (from before the update)', [...C, ...C]], '124: the file says which row waits, and is read back with the names'); eq(M.readGrid(g).marks, M.readGrid(M.gridRows(x)).marks, '... and the same marks'); }
  { const { W, t, s } = start(C, []), A = W.w.AttendanceCore, x = s[123], D = A.addDays(T1, -3); x.students.forEach((q, i) => A.setMark(x, D, q.id, i ? 'P' : 'A')); hub(W, C); t[123].sync(x, t[123].list('P1'), null); const o = { off: Object.fromEntries(A.waiting(x, true).map(q => [q.id, 'wait'])), today: T1 };
    eq(A.summaryLine(A.totals(x, D, o)), '2 here, 1 absent; hot 0, cold 0, bag 0; counted: 3 from before the update', '123: a day from before the update is marked'); A.setMark(x, D, x.students[1].id, 'P'); eq(A.totals(x, D, o).here, 3, '... a mark made for it since counts'); eq(A.totals(x, T1, o).unmarked, 3, '... today is not marked yet');
    eq(plainRows(A.weekCsvRows(A.week(x, D, o), o.off)).map(q => q[0]), ['Student', ...C, ...C.map(n => n + ' (from before the update)')], '123: the file says which rows wait'); }

  // the words
  const F = world(S).w.FirstIds, X = (from, o = {}) => ({ id: from, from, to: { id: 'i' + from, name: o.to || from }, gap: !!o.gap, held: { marks: o.n || 1 }, clash: [] }), W3 = (list, t = {}) => F.words({ roster: 'P1', list, day: x => x, say: x => x }, t);
  const btn = (...x) => W3(...x).buttons.map(q => q.join(': '));
  eq(btn([X('Ada'), X('Ben'), X('Cy')]), ['cancel: Not now: keep the marks aside', 'show: All 3 are the same students', 'keep: None of them is the same student: keep the marks apart'], 'three');
  eq([btn([X('Ada'), X('Ben'), X('Cy')], { Ada: true })[2], btn([X('Ada'), X('Ben'), X('Cy')], { Ada: true, Cy: true })[2], btn([X('Ada'), X('Ben')], { Ada: true, Ben: true }).length], ['keep: Only the 1 ticked is the same student', 'keep: Only the 2 ticked are the same students', 2], 'ticked');
  eq([btn([X('Ada', { n: 4 })]), W3([X('Ada', { n: 4 })]).title, W3([X('Ada', { n: 4 })]).pairs], [['cancel: Not now: keep the marks aside', 'show: Yes, the same student: move 4 marks', 'keep: No, another student: keep the marks apart'], 'Is this the same Ada?', []], 'one');
  const D = [X('Ada'), X('Ben'), X('Tom', { gap: true }), X('Jon', { gap: true, to: 'John' })];
  eq([btn(D)[1], btn(D, { Tom: true })[1], btn(D, { Tom: true, Jon: true })[1], W3(D).pairs.slice(2)], ['show: All but Tom and Jon are the same students', 'show: All but Jon are the same students', 'show: All 4 are the same students', ['Tom (1 mark): this name was off the list before', 'Jon → John (1 mark)']], "a doubt is never in 'all'");
  eq([btn(D.slice(2)).map(q => q.slice(0, 4)), btn([X('Ada'), D[2]])[1]], [['canc', 'keep'], 'show: Only Ada is the same student'], 'only doubts left: no quick way');
  // what the buttons mean
  { const W = world(S), w = W.w; let press; w.LeaveAsk.askList = (q, done) => { eq([q.safe, q.ids], ['cancel', D.map(x => x.id)], 'the safe button is not now'); press = done; }; let got;
    const go = (a, t) => { w.FirstIds.ask({ list: D }, x => { got = x; }); press(a, t); return got; };
    eq([go('cancel', { Ada: true }), go('show', {}), go('show', { Tom: true }), go('keep', { Ada: true }), go('keep', {})], [null, { Ada: true, Ben: true }, { Ada: true, Ben: true, Tom: true }, { Ada: true }, {}], 'what each button means'); }

  // 20 everyday classes: made in the Name Picker, marked, saved in 006, updated each week for ten weeks, a child joins now and then
  for (const k of [123, 124]) {
    const at = {};
    for (let i = 0; i < 20; i++) {
      const l = Array.from({ length: 20 + (i % 9) }, (_, j) => 'Kid ' + i + '-' + j), z = start(l.slice(0, -2), l.slice(0, i % 4 ? 12 : 0)), T = z.t[k], x = z.s[k]; let q = 0;
      for (let week = 1; week <= 10; week++) {
        const now = l.slice(0, week > 5 ? l.length : l.length - 2); if (week < 3) names(z.W, now); else hub(z.W, now);
        const p = T.plan(x, T.list('P1')); if (p.pairs.length || p.leaving.length) { q++; at.other = (at.other || 0) + 1; } T.sync(x, T.list('P1'), null);
        const w = T.core.waiting(x); if (w.length) { q++; at['week ' + week] = (at['week ' + week] || 0) + 1; T.core.answerWaiting(x, Object.fromEntries(w.map(y => [y.id, true]))); }
        T.mark(x, x.students[week].id, week + 1);
      }
      eq(x.students.some(y => y.kept), false, k + ': an everyday class has nobody kept'); if (q > 1) bad.push(k + ': class ' + i + ' is asked ' + q + ' times');
    }
    stats['asked' + k] = at; eq(at, { 'week 3': 20 }, k + ': 20 everyday classes: one question each, at the first update after 006 gave the ids');
  }
  return bad;
}
let failed = 0; const st = { n: 0 }, real = suite(SRC, st);
real.slice(0, 12).forEach(b => console.log('  FAIL ' + b)); failed += real.length; if (!real.length) console.log(`  ok   ${st.n} checks; 20 everyday classes, questions by week: 123 ${JSON.stringify(st.asked123)}, 124 ${JSON.stringify(st.asked124)}`);
const both = (name, from, to) => [[`123: ${name}`, 'alc', from, to], [`124: ${name}`, 'mw', from, to]];
const MUT = [
  ...both('everybody is asked about, marks or not', '&& root.LeaveAsk.what(p.held[s.id]); })', '; })'),
  ...both('no question when there is no room', 'if (first.length && root.LeaveAsk.settle(', 'if (false && root.LeaveAsk.settle('),
  ...both('who left before is in "all the same"', 'put(x.id, x.to.id, true)', 'put(x.id, x.to.id, false)'),
  ...both('another one of the name since then is not looked for', 'if (l.length === 1 &&', 'if (false &&'),
  ...both('... and is lost with the next change of his name', 'pinAsk(section);\n    return', 'return'),
  ...both('... and is taken without a doubt', 'gap = true;\n        if', '\n        if'),
  ...both('what goes is not named', 'clash: quick ? []', 'clash: true ? []'),
  ...both('the question is lost with the next update', 'if (s.ask && p.stay', 'if (false && p.stay'),
  ['the count does not say who waits', 'alc', 'if (s.ask) out.wait', 'if (false) out.wait'],
  ['010 leaves out who waits', 'snap', 'var at = waitFor(s, live);', 'var at = null;'], ['010 counts who waits as one more', 'snap', 'own(live, st.ask) ? st.ask : st.id', 'st.id'],
  ['the split is not looked for', 'first', 'out.push({ name: x.to.name', 'if (false) out.push({ name: x.to.name'], ['the split names who is listed whole', 'first', '!shown[k] && ', ''], ['a past day is not marked yet', 'alc', 'if (had[s.id] && !m', 'if (false && !m'], ['the file does not say who waits', 'mw', "=== 'wait' ? EARLIER : ''", "=== 'wait' ? '' : ''"], ['the file is read back with other names', 'mw', 'name.slice(-EARLIER.length) === EARLIER', 'false'],
  ['a doubt is in "all"', 'first', "a === 'show' ? !x.gap ||", "a === 'show' ? true ||"], ['a tick is not counted', 'first', 't[x.id] || q.list.length === 1 : t[x.id]', 'false : false'], ['the quick button hides the doubt', 'first', 'if (!doubt.length)', 'if (true)'],
];
for (const [name, f, from, to] of MUT) {
  const s = SRC[f].replace(from, () => to); if (s === SRC[f]) { failed++; console.log(`  FAIL mutant "${name}": its text is not there`); continue; }
  let red; try { red = suite({ ...SRC, [f]: s }, { n: 0 }).length > 0; } catch { red = true; }
  if (red) console.log(`  ok   mutant "${name}" goes red`); else { failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`\nfirst-ids: ${failed ? failed + ' failed' : 'all passed'}`);
process.exit(failed ? 1 : 0);
