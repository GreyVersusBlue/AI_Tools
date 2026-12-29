// records-fuzz.test.mjs: over random rosters, no record changes its child and none disappears unless the teacher
// said so (AI-499). Pure Node: the real store.js and roster.js, and the real cores of 068, 123 and 124.
//
//   node Tools/missing-work-tracker/test/records-fuzz.test.mjs [seeds] [first]   (npm run test:records-fuzz)
//
// P3 is a class of the Name Picker: it has names and no ids, so there a name used again for another child cannot be told
// apart by anything stored, and the test does not do that, until 006 gives the class its ids at some step (AI-506; P4 never gets them): then,
// in most of the years, another child of a name has come just before, and nothing may go to him but by an answer. The same holds for a name
// without an id that 124 kept from ANOTHER list when that class then gets a child of the same name: skipped too.
//
// Nor can a child typed over a row be told from the row's first one after a rename to that one's very name: skipped as well.
//
// Children are objects of this file; the tools see only names and ids. Few first names, so namesakes are common.
// Each record is tied to its child here when it is made. The teacher answers the question of 123 and 124 at random,
// but truthfully: a tick only where it really is that child. A row is typed over with another child's name as well, and
// names come back in another order of words. Who an entry of a list is, is worked out here from the names and ids, not by the cores. After each step every record must be where
// a child of that record is, and be there at all unless it was removed by an answer. Then the same with the cores
// broken in the ways that were shipped before: each must go red.
import fs from 'node:fs';
import vm from 'node:vm';

const N = +process.argv[2] || 400, FIRST = +process.argv[3] || 1;
const src = f => fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
const SRC = {
  ask: src('Tools/missing-work-tracker/leave-ask.js'), store: src('_shared/store.js'), roster: src('_shared/roster.js'), log: src('_shared/contact-log.js'),
  alc: src('Tools/attendance-lunch-count/alc-core.js'), mw: src('Tools/missing-work-tracker/mw-core.js'), pcl: src('Tools/parent-contact-log/pcl-core.js'),
};
function world(S) {
  const data = {};
  const localStorage = { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: k => { delete data[k]; }, key: i => Object.keys(data)[i] || null, get length() { return Object.keys(data).length; } };
  const w = { localStorage, console, addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, setTimeout, clearTimeout };
  w.window = w; vm.createContext(w);
  ['store', 'roster', 'log', 'ask', 'alc', 'mw', 'pcl'].forEach(k => vm.runInContext(S[k], w));
  return { w, data, get: k => JSON.parse(data[k] || 'null') };
}
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const POOL = ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Tom Ekman', 'Ada King', 'Bea Cole', 'tom ek', 'Cy Dunn', 'Ek, Tom', 'Ana King', 'King Ada'];
const wk = n => n.toLowerCase().trim().split(/\s*,\s*/).reverse().join(' ').replace(/\s+/g, ' ');   // 'Ek, Tom' = 'Tom Ek'; 'King Ada' is another child than 'Ada King'

/* one random year; -> the list of what went wrong */
function run(S, seed, stats) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)], W = world(S), { w } = W, bad = [];
  const A = w.AttendanceCore, M = w.MissingWork, CC = w.ContactCore, R = w.Roster;
  let nChild = 0, nRec = 0;
  const cls = {};                                            // class -> [child]
  const child = name => ({ n: ++nChild, name, was: [name] });
  const alc = A.blank(), mwd = M.clean(null), at = {}, mt = {}, ct = {};   // ledgers: record -> child
  const pc = { list: [], entries: [], guardians: { v: 1, byName: {} }, ids: {}, bare: {}, roster: '' };
  const owner = {};                                          // id -> child
  const steps = [];
  const names = c => cls[c].map(x => x.name);
  /* `x`: who gets the name; only the same child may get his own words in another order */
  const freeName = (c, x) => { const k = (cls[c].idless ? cls[c].used : names(c).filter(n => !x || n !== x.name)).map(wk); const o = POOL.filter(n => !k.includes(wk(n)) && !(x && x.not && x.not.includes(wk(n))) && !(x && n.toLowerCase() === x.name.toLowerCase())); return o.length ? pick(o) : null; };
  const save = c => {
    const idless = cls[c].idless; names(c).forEach(n => cls[c].used.push(n));
    if (idless) { W.data.np_rosters = JSON.stringify(Object.assign(W.get('np_rosters') || {}, { [c]: names(c) })); return; }
    R.setRoster(c, names(c)); R.syncRecords(c, names(c));
    R.getStudents(c).forEach((s, i) => { const o = owner[s.id]; if (o && o !== cls[c][i]) owner[s.id] = 'reused'; else owner[s.id] = cls[c][i]; });
  };
  /* 006's row rename keeps the id: write the record's new name first, as the hub does */
  const rowRename = (c, x, to) => {
    if (!cls[c].idless) { const db = W.get('crh_students_v1'); db.rosters[c].students.forEach(s => { if (s.name === x.name) s.name = to; }); W.data.crh_students_v1 = JSON.stringify(db); }
    x.name = to; x.was.push(to); save(c);
  };
  const listOf = c => { const l = R.getStudents(c); return l.map((s, i) => ({ id: s.id, name: s.name, child: cls[c][i] })); };
  /* a random, truthful answer to a plan: who = id -> child on the new list, of = id -> child here */
  const answer = (p, who, of) => {
    if (!p.pairs.length && !p.leaving.length) return null;
    stats.asked++;
    const same = {}; p.pairs.forEach(x => { if (who[x.to.id] === of[x.id] && r() < 0.6) { same[x.id] = true; stats.moved++; } else stats.apart++; });
    return { same, remove: r() < 0.25 };
  };
  /* the records of one tool and class after a step: each still there, in one entry of the list, which carries a name this
     child had, is this child when it is on the new list, and holds no other child's records */
  const audit = (tool, led, c, section, find, who, an, p) => {
    if (an && an.remove) Object.keys(led).forEach(k => { const [cc, , id] = led[k].key; if (cc === c && (p.leaving.some(x => x.id === id) || p.pairs.some(x => x.id === id && x.kind === 'new' && !an.same[id]))) delete led[k]; });
    const of = {};
    Object.keys(led).forEach(k => {
      const x = led[k]; if (x.key[0] !== c) return;
      const h = section.students.filter(st => find(section, x.key[1], st.id)), st = h[0];
      if (h.length !== 1) { bad.push(`${tool} mark of ${x.child.was[0]} gone`); return; }
      if (!x.child.was.includes(st.name)) bad.push(`${tool} ${c}: a mark of child ${x.child.n} (${x.child.was}) is shown under ${st.name}`);
      else if (who[st.id] && who[st.id] !== x.child) bad.push(`${tool} ${c}: a mark of child ${x.child.n} (${x.child.was}) is under child ${who[st.id].n} (${who[st.id].was})`);
      else if (of[st.id] && of[st.id] !== x.child) bad.push(`${tool} ${c}: two children's marks are under one ${st.name}`);
      of[st.id] = x.child; x.key[2] = st.id;
    });
    section.of = Object.assign(of, who);
    if (section.students.some(st => st.kept && who[st.id])) bad.push(`${tool} ${c}: a kept student has the id of one on the list`);
  };
  ['P1', 'P2', 'P3', 'P4'].forEach((c, i) => { cls[c] = []; cls[c].idless = i > 1; cls[c].used = []; const n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const f = freeName(c); if (f) { cls[c].push(child(f)); cls[c].used.push(f); } } save(c); });

  /* the question that stands since a class got its ids: answered now, truthfully, or left for later */
  const later = (tool, led, c, s, find, who, core, p) => {
    p.first.forEach(x => { stats.first++; if (!s.students.some(y => y.kept && y.ask === x.to.id && y.name === x.from)) bad.push(`${tool} ${c}: ${x.from} is not kept for the question`); });
    const W = core.waiting(s), list = s.students.filter(x => !x.kept).map(x => x.id);
    (s.waits || []).forEach(x => { if (list.includes(x.to) && !p.pairs.some(y => y.id === x.id) && !W.some(y => y.id === x.id && y.to.id === x.to)) bad.push(`${tool} ${c}: the question about ${x.name} is gone without an answer`); });
    s.waits = []; if (p.first.length) stats['mid' + tool]++;
    if (!W.length) return;
    if (p.first.length && W.length < p.first.length) bad.push(`${tool} ${c}: somebody is not asked about`);
    if (r() < 0.5) { stats.notNow++; s.waits = W.map(x => ({ id: x.id, to: x.to.id, name: x.from })); return; }
    const same = {}; W.forEach(x => { if (who[x.to.id] === s.of[x.id] && r() < 0.8) { same[x.id] = true; stats.firstSame++; } else stats.firstApart++; });
    core.answerWaiting(s, same); audit(tool, led, c, s, find, who, null, null);
    if (core.waiting(s).length) bad.push(`${tool} ${c}: asked again after the answer`);
  };
  /* as after a reload: the stored text, cleaned */
  const reload = (core, doc, c) => { if (r() < 0.3) { const { of, waits } = doc.sections[c]; doc.sections[c] = core.clean(JSON.parse(JSON.stringify(doc))).sections[c]; Object.assign(doc.sections[c], { of, waits }); } return doc.sections[c]; };
  const mid = seed % 4 === 0, some = () => (mid && cls.P3.length && r() < 0.6 ? 'P3' : pick(Object.keys(cls)));      // these years are about the class that gets its ids
  const withIds = () => Object.keys(cls).filter(c => !cls[c].idless);

  const act = {
    ids() {                                                  // 006 saves P3 for the first time, maybe after another child of a name came
      const c = 'P3'; if (!cls[c].idless || !cls[c].length) return; let t = '';
      cls[c].slice().forEach(x => { if (r() < 0.4) { t += ' another ' + x.name; const i = cls[c].indexOf(x), y = child(x.name); if (r() < 0.5) cls[c][i] = y; else { cls[c].splice(i, 1); cls[c].push(y); } } });
      steps.push('P3 gets ids' + t); stats.ids++; cls[c].idless = false; save(c);
    },
    row() { const c = pick(withIds()); if (!cls[c].length) return; const x = pick(cls[c]), f = freeName(c, x); if (f) { steps.push(`${c} row ${x.name}>${f}`); rowRename(c, x, f); } },
    text() { const c = pick(Object.keys(cls)); if (!cls[c].length) return; const x = pick(cls[c]), f = cls[c].idless ? freeName(c) : freeName(c, x); if (f) { steps.push(`${c} text ${x.name}>${f}`); x.name = f; x.was.push(f); save(c); } },
    join() { const c = pick(Object.keys(cls)); const f = freeName(c); if (f && cls[c].length < 6) { steps.push(`${c} join ${f}`); cls[c].push(child(f)); save(c); } },
    leave() { const c = pick(Object.keys(cls)); if (cls[c].length > 1) { const x = pick(cls[c]); steps.push(`${c} leave ${x.name}`); cls[c].splice(cls[c].indexOf(x), 1); save(c); } },
    replace() { const c = pick(withIds()); if (cls[c].length < 2) return; const i = Math.floor(r() * cls[c].length), old = cls[c][i]; steps.push(`${c} another child called ${old.name}`); cls[c].splice(i, 1); save(c); cls[c].push(child(old.name)); save(c); },
    over() {                                                 // another child's name typed over a row of 006: the id stays
      const c = pick(withIds()); if (!cls[c].length) return; const x = pick(cls[c]), f = freeName(c, { name: x.name, not: (x.not || []).concat(x.was.map(wk)) }); if (!f || wk(f) === wk(x.name)) return;
      steps.push(`${c} ${f} TYPED OVER ${x.name}`); stats.over++; const i = cls[c].indexOf(x), y = child(x.name); cls[c][i] = y; y.was = []; y.not = (x.not || []).concat(x.was.map(wk)); rowRename(c, y, f);
    },
    att() {                                                  // 123: update (or add), then a mark on a day of its own
      const c = some(); if (!cls[c].length) return; steps.push('123 ' + c);
      const l = listOf(c).map(s => ({ id: s.id || 'n:' + R.normKey(s.name), name: s.name, child: s.child }));
      if (!alc.sections[c]) alc.sections[c] = A.blankSection(c); const s = reload(A, alc, c), p = A.syncPlan(s, l);
      const who = {}; l.forEach(x => { who[x.id] = x.child; });
      const an = answer(p, who, s.of || {});
      A.syncStudents(s, l, an, '2026-09-01');
      audit('123', at, c, s, A.markOf, who, an, p); later('123', at, c, s, A.markOf, who, A, p);
      const q = A.syncPlan(s, l); if (q.pairs.length || q.leaving.length || q.first.length) bad.push(`123 ${c}: asked twice`);
      const all = '2027-06-01', in_ = A.markAllPresent(s, all), wrong = in_.filter(id => !who[id]); if (wrong.length || in_.length !== l.length) bad.push(`123 ${c}: All present marked ${in_.length} of a class of ${l.length}`);
      if (A.totals(s, all, { off: A.outOf(s, l), today: all }).here !== l.length) bad.push(`123 ${c}: the count is not the class`);
      if (s.days[all]) delete s.days[all];
      if (s.students.length) { const x = pick(s.students), d = A.addDays('2026-01-01', ++nRec); A.setMark(s, d, x.id, 'T'); at[nRec] = { key: [c, d, x.id], child: s.of[x.id] }; }
    },
    miss() {                                                 // 124: a class of its own that is given any roster or typed names
      const c0 = some(), g = mid && c0 === 'P3' && r() < 0.8 ? 'G1' : pick(['G1', 'G2']), typed = r() < (g === 'G1' && mid ? 0.05 : 0.25), s = M.addSection(mwd, g, '') && reload(M, mwd, g), c = c0;
      if (!cls[c].length) return; const of = s.of || {}, here = s.students.filter(x => !x.kept);
      let l, ros = c;
      if (typed) { ros = ''; const keep = here.filter(() => r() < 0.8); if (!keep.length) return; l = keep.map(x => ({ id: null, name: x.name, child: of[x.id] })); if (new Set(l.map(x => x.name.toLowerCase())).size < l.length || keep.length < here.length && here.some(x => !keep.includes(x) && l.some(y => y.name.toLowerCase() === x.name.toLowerCase()))) return; } else l = listOf(c);
      if (cls[c].idless && !typed && s.rosterName === c && l.some(x => here.some(y => M.isNameId(y.id) && y.name.toLowerCase() === x.name.toLowerCase() && of[y.id] !== x.child))) return;
      steps.push('124 ' + g + ' ' + (ros || 'typed'));
      const p = M.studentsPlan(s, ros, l), who = {};
      p.next.forEach((x, i) => { who[x.id] = l[i].child; });
      const an = answer(p, who, of);
      M.setStudents(s, ros, l, an, '2026-09-01');
      audit('124', mt, g, s, M.markAt, who, an, p); later('124', mt, g, s, M.markAt, who, M, p);
      const q = M.studentsPlan(s, ros, l); if (q.pairs.length || q.leaving.length || q.first.length) bad.push(`124 ${g}: asked twice`);
      if (M.classList(s, { slips: true }).some(x => !who[x.id])) bad.push(`124 ${g}: a slip for a student who is not on the list`);
      if (s.students.length) { const x = pick(s.students), a = M.addAssignment(s, 'A' + (++nRec), ''); if (a) { M.setCell(s, a, x.id, 'M'); mt[nRec] = { key: [g, a, x.id], child: s.of[x.id] }; } }
    },
    log() {                                                  // 068: load a class, answer, save it, log a contact for one of its children
      const c = pick(Object.keys(cls)); if (!cls[c].length) return; steps.push('068 ' + c);
      const l = listOf(c); pc.roster = c; pc.kid = pc.kid || {};
      const look = () => {
        const seen = R.trackRenames(c, l.map(x => x.name), {}).idNames, order = [c].concat(R.listRosters().filter(x => x !== c)).map(x => R.getStudents(x));
        const stores = { np_rosters: W.get('np_rosters'), crh_students_v1: W.get('crh_students_v1'), crh_archived_students: null, crh_archive_v1: null };
        const p = CC.renames(pc.ids, seen, CC.namesNow({ ...seen, ...pc.ids }, order), CC.everyone(stores), pc);
        pc.ids = p.ids; return p.pairs;
      };
      const kidNow = id => { for (const q of withIds()) { const x = listOf(q).find(y => y.id === id); if (x) return x.child; } return null; };
      const before = pc.entries.map(e => e.student).join('|'), met = Object.keys(pc.ids), found = look();
      if (pc.entries.map(e => e.student).join('|') !== before) bad.push('068: looking moved a contact');
      Object.keys(pc.ids).forEach(id => { if (!met.includes(id)) pc.kid[id] = kidNow(id.replace(/^now:/, '').split(':')[0]); });
      if (found.some(x => x.words && !x.clash && wk(x.from) !== wk(x.to))) bad.push('068: another name moves without a question');
      found.forEach(x => {
        const same = !x.clash && (x.words || (kidNow(x.id) === pc.kid[x.key] && r() < 0.6)), leave = !same && !x.words && r() < 0.5;
        if (!same && !leave) return;                         // not answered: it is there again next time
        if (leave) { pc.ids = CC.leaveName(pc.ids, x); pc.kid[x.key] = kidNow(x.id); stats.stayed++; return; }
        stats.followed++;
        const mine = pc.entries.filter(e => e.student === x.from).map(e => ct[e.id]);
        mine.forEach(k => {                                  // contacts may only follow onto a name that is nobody else's
          if (pc.entries.some(e => e.student === x.to && ct[e.id] !== k)) bad.push(`068: contacts of child ${k.n} (${k.was}) were put in with another child's under ${x.to}`);
          if (Object.keys(cls).some(q => cls[q].some(y => y !== k && y.name === x.to))) bad.push(`068: contacts of child ${k.n} (${k.was}) moved to ${x.to}, which is another child's name too`);
          if (!k.was.includes(x.to)) bad.push(`068: a contact of child ${k.n} (${k.was}) moved to ${x.to}`);
        });
        pc.entries.forEach(e => { if (e.student === x.from) e.student = x.to; }); pc.list = pc.list.map(n => (n === x.from ? x.to : n)); pc.ids = CC.movedName(pc.ids, x);
      });
      pc.bare = CC.bareNames(pc.bare, c, R.getStudents(c));
      if (pc.entries.length !== Object.keys(ct).length) bad.push('068: a contact is gone');
      pc.list = l.map(x => x.name);
      const x = pick(l), id = 'e' + (++nRec); pc.entries.push({ id, student: x.name }); ct[id] = x.child;
    },
  };
  const plan = seed % 2 ? ['row', 'row', 'row', 'over', 'text', 'join', 'leave', 'replace', 'log', 'log', 'log', 'log', 'log'] : ['row', 'row', 'over', 'over', 'text', 'join', 'leave', 'replace', 'ids', 'att', 'att', 'att', 'miss', 'miss', 'miss', 'log', 'log', 'log'];
  if (mid) ['att', 'miss', 'att', 'miss', 'miss', 'ids'].forEach(k => act[k]());
  for (let i = 0; i < (seed % 2 ? 60 : 40) && !bad.length; i++) act[pick(plan)]();
  return bad.length ? [`seed ${seed}: ${bad[0]}\n      ${steps.slice(-14).join(' | ')}`] : [];
}
const all = (S, n, first) => { const st = { asked: 0, moved: 0, apart: 0, over: 0, stayed: 0, followed: 0, ids: 0, first: 0, notNow: 0, firstSame: 0, firstApart: 0, mid123: 0, mid124: 0 }; let bad = []; for (let s = FIRST; s < FIRST + n && !(first && bad.length); s++) { bad = bad.concat(run(S, s, st)); } return { bad, st }; };

let failed = 0;
const real = all(SRC, N);
real.bad.slice(0, 5).forEach(b => console.log('  FAIL ' + b));
if (real.bad.length) failed++; else console.log(`  ok   ${N} random years: every record is still its child's (${JSON.stringify(real.st)})`);
if (Object.values(real.st).some(x => !x)) { failed++; console.log('  FAIL the random years do not reach every case: ' + JSON.stringify(real.st)); }
const ON = "return norm(t.name) === norm(s.name) || (";
const TAKE = "if (same[x.id] === true) {";
const MUT = [
  ['123 as it was: the first ids are the same children by name', 'alc', 'delete p.carry[s.id];', 'return null;', '}).filter(Boolean);\n    p.first = first;'],
  ['124 as it was: the first ids are the same children by name', 'mw', 'delete p.carry[s.id];', 'return null;', '}).filter(Boolean);\n    p.first = first;'],
  ['123: the answer is taken for everybody', 'alc', TAKE, 'if (true) {'], ['124: the answer is taken for everybody', 'mw', TAKE, 'if (true) {'],
  ['123: who waits is forgotten at the next update', 'alc', 'if (s.ask && p.stay', 'if (false && p.stay'], ['124: who waits is forgotten at the next update', 'mw', 'if (s.ask && p.stay', 'if (false && p.stay'],
  ['123: a reload loses the question', 'alc', "if (typeof s.ask === 'string' && s.ask)", 'if (false)'], ['124: a reload loses the question', 'mw', 'if (ask) { one.ask', 'if (false) { one.ask'],
  ['123: asked again after the answer', 'alc', 'delete s.ask; delete s.gap;', ''], ['124: asked again after the answer', 'mw', 'delete s.ask; delete s.gap;', ''],
  ['068 offers a move whoever has the names', 'pcl', 'var clash = contested(id, from, to);', 'var clash = false;'],
  ['068 looks at the old name only', 'pcl', 'shared(id, from, line) || shared(id, to, line)', 'shared(id, from, line)'],
  ['068 does not look at the other classes', 'pcl', 'return people.some(', 'return [].some('],
  ['068 forgets the names of a class without ids', 'pcl', "return other('', n); }); }) ||", 'return false; }); }) ||'],
  ['068 as it was: moves without a question', 'pcl', 'words: words }', 'words: true }'],
  ['123 and 124 as they were: marks go with the name', 'ask', "p.leaving.forEach(function (s) { if (a.remove)", 'p.leaving.forEach(function (s) { if (true)'],
  ['an id is followed whatever its name', 'ask', ON, 'return true || ('],
  ['the words in any order are taken for the same name', 'ask', 'function sameWords(a, b) { return wordsKey(a) === wordsKey(b); }', "function sameWords(a, b) { function v(s) { return wordsKey(s).split(' ').sort().join(' '); } return v(a) === v(b); }"],
  ['a near spelling is taken for the same name', 'ask', 'function sameWords(a, b) { return wordsKey(a) === wordsKey(b); }', "function sameWords(a, b) { function v(s) { return wordsKey(s).replace(/[dn]/g, ''); } return v(a) === v(b); }"],
  ['a namesake is taken for the same child', 'ask', 'q.firstIds && q.firstIds(s.id)', 'true'],
  ['a kept old name stays on the id of the new one', 'ask', "if (ids[id]) { do", 'if (false) { do'],
  ['asked at every update', 'ask', 'else if (s.kept) out.stay.push(s);', ''],
  ['All present marks the kept', 'alc', 'if (s.kept || skipSet', 'if (skipSet'],
  ['a slip for the kept', 'mw', '!(opts.slips && (r.kept', '!(opts.slips && (false'],
  ['124 takes another roster\'s namesake for the same child', 'mw', 'sameList = !roster || roster === section.rosterName', 'sameList = true'],
];
for (const [name, f, from, to, also] of MUT) {
  let s = SRC[f].replace(from, to); if (also) s = s.replace('});\n    p.first = first;', also);
  if (s === SRC[f]) { failed++; console.log(`  FAIL mutant "${name}": its text is not there`); continue; }
  let red = false; try { red = all({ ...SRC, [f]: s }, Math.max(N, 400), true).bad.length > 0; } catch (e) { red = true; }
  if (red) console.log(`  ok   mutant "${name}" goes red`); else { failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`\nrecords-fuzz: ${failed ? failed + ' failed' : 'all passed'}`);
process.exit(failed ? 1 : 0);
