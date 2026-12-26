// records-fuzz.test.mjs: over random rosters, no record changes its child and none disappears unless the teacher
// said so (AI-499). Pure Node: the real store.js and roster.js, and the real cores of 068, 123 and 124.
//
//   node Tools/missing-work-tracker/test/records-fuzz.test.mjs [seeds] [first]   (npm run test:records-fuzz)
//
// P3 is a class of the Name Picker, never opened in 006: it has names and no ids, so there a name used again for
// another child cannot be told apart by anything stored, and the test does not do that. The same holds for a name
// without an id that 124 kept from ANOTHER list when that class then gets a child of the same name: skipped too.
//
// Children are objects of this file; the tools see only names and ids. Few first names, so namesakes are common.
// Each record is tied to its child here when it is made. The teacher answers the question of 123 and 124 at random,
// but truthfully: 'move' and 'same' only where it really is that child. After each step every record must be where
// a child of that record is, and be there at all unless it was removed by an answer. Then the same with the cores
// broken in the ways that were shipped before: each must go red.
import fs from 'node:fs';
import vm from 'node:vm';

const N = +process.argv[2] || 400, FIRST = +process.argv[3] || 1;
const src = f => fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
const SRC = {
  store: src('_shared/store.js'), roster: src('_shared/roster.js'), log: src('_shared/contact-log.js'),
  alc: src('Tools/attendance-lunch-count/alc-core.js'), mw: src('Tools/missing-work-tracker/mw-core.js'), pcl: src('Tools/parent-contact-log/pcl-core.js'),
};
function world(S) {
  const data = {};
  const localStorage = { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: k => { delete data[k]; }, key: i => Object.keys(data)[i] || null, get length() { return Object.keys(data).length; } };
  const w = { localStorage, console, addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, setTimeout, clearTimeout };
  w.window = w; vm.createContext(w);
  ['store', 'roster', 'log', 'alc', 'mw', 'pcl'].forEach(k => vm.runInContext(S[k], w));
  return { w, data, get: k => JSON.parse(data[k] || 'null') };
}
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const POOL = ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Tom Ekman', 'Ada King', 'Bea Cole', 'tom ek', 'Cy Dunn'];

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
  const freeName = c => { const k = (cls[c].idless ? cls[c].used : names(c)).map(x => x.toLowerCase()); const o = POOL.filter(n => !k.includes(n.toLowerCase())); return o.length ? pick(o) : null; };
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
  const answer = (leaving, renamed, truth) => {              // truthful, random
    const o = ['none', 'none', 'remove'];
    if (renamed && truth(renamed.from.id) && truth(renamed.from.id) === truth(renamed.to.id)) o.push('move', 'move');
    if (leaving.some(x => x.same) && leaving.every(x => !x.same || truth(x.id) === truth(x.same))) o.push('same', 'same');
    const a = pick(o), move = {};
    if (a === 'move') move[renamed.from.id] = renamed.to.id;
    if (a === 'same') leaving.forEach(x => { if (x.same) move[x.id] = x.same; });
    stats.asked++; if (a === 'move' || a === 'same') stats.moved++;
    return { a, opts: { move, remove: a === 'remove' } };
  };
  ['P1', 'P2', 'P3'].forEach((c, i) => { cls[c] = []; cls[c].idless = i === 2; cls[c].used = []; const n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const f = freeName(c); if (f) { cls[c].push(child(f)); cls[c].used.push(f); } } save(c); });

  const act = {
    row() { const c = pick(['P1', 'P2']); if (!cls[c].length) return; const f = freeName(c); if (f) { const x = pick(cls[c]); steps.push(`${c} row ${x.name}>${f}`); rowRename(c, x, f); } },
    text() { const c = pick(Object.keys(cls)); if (!cls[c].length) return; const f = freeName(c); if (f) { const x = pick(cls[c]); steps.push(`${c} text ${x.name}>${f}`); x.name = f; x.was.push(f); save(c); } },
    join() { const c = pick(Object.keys(cls)); const f = freeName(c); if (f && cls[c].length < 6) { steps.push(`${c} join ${f}`); cls[c].push(child(f)); save(c); } },
    leave() { const c = pick(Object.keys(cls)); if (cls[c].length > 1) { const x = pick(cls[c]); steps.push(`${c} leave ${x.name}`); cls[c].splice(cls[c].indexOf(x), 1); save(c); } },
    replace() { const c = pick(['P1', 'P2']); if (cls[c].length < 2) return; const i = Math.floor(r() * cls[c].length), old = cls[c][i]; steps.push(`${c} another child called ${old.name}`); cls[c].splice(i, 1); save(c); cls[c].push(child(old.name)); save(c); },
    att() {                                                  // 123: update (or add), then a mark on a day of its own
      const c = pick(Object.keys(cls)); if (!cls[c].length) return; steps.push('123 ' + c);
      const l = listOf(c).map(s => ({ id: s.id || 'n:' + R.normKey(s.name), name: s.name, child: s.child }));
      const s = alc.sections[c] || (alc.sections[c] = A.blankSection(c)), p = A.syncPlan(s, l);
      const who = {}; l.forEach(x => { who[x.id] = x.child; });
      const tr = id => who[id] || (s.of && s.of[id]);
      const an = p.leaving.length ? answer(p.leaving, p.renamed, tr) : { opts: {} };
      const of = s.of || {}, before = s.students.map(x => x.id);
      A.syncStudents(s, l, an.opts);
      if (an.a === 'remove') Object.keys(at).forEach(k => { const [cc, , id] = at[k].key; if (cc === c && p.leaving.some(x => x.id === id)) delete at[k]; });
      s.of = {}; s.students.forEach(x => { s.of[x.id] = who[x.id] || of[x.id]; });
      Object.keys(at).forEach(k => {                         // where is each mark now?
        if (at[k].key[0] !== c) return; const h = s.students.filter(x => A.markOf(s, at[k].key[1], x.id));
        if (h.length !== 1) bad.push(`123 mark of ${at[k].child.was[0]} gone`); else { if (s.of[h[0].id] !== at[k].child) bad.push(`123 ${c}: a mark of child ${at[k].child.n} (${at[k].child.was}) is under child ${s.of[h[0].id].n} (${s.of[h[0].id].was})`); at[k].key[2] = h[0].id; }
      });
      void before;
      if (s.students.length) { const x = pick(s.students), d = A.addDays('2026-01-01', ++nRec); A.setMark(s, d, x.id, 'T'); at[nRec] = { key: [c, d, x.id], child: s.of[x.id] }; }
    },
    miss() {                                                 // 124: a class of its own that is given any roster or typed names
      const g = pick(['G1', 'G2']), typed = r() < 0.25, s = M.addSection(mwd, g, '') && mwd.sections[g], c = pick(Object.keys(cls));
      if (!cls[c].length) return; const of = s.of || {};
      let l, ros = c;
      if (typed) { ros = ''; const keep = s.students.filter(() => r() < 0.8); if (!keep.length) return; l = keep.map(x => ({ id: null, name: x.name, child: of[x.id] })); if (new Set(l.map(x => x.name.toLowerCase())).size < l.length || keep.length < s.students.length && s.students.some(x => !keep.includes(x) && l.some(y => y.name.toLowerCase() === x.name.toLowerCase()))) return; } else l = listOf(c);
      if (cls[c].idless && !typed && s.rosterName === c && l.some(x => s.students.some(y => M.isNameId(y.id) && y.name.toLowerCase() === x.name.toLowerCase() && of[y.id] !== x.child))) return;
      steps.push('124 ' + g + ' ' + (ros || 'typed'));
      const p = M.studentsPlan(s, ros, l), who = {};
      p.next.forEach((x, i) => { who[x.id] = l[i].child; });
      const an = p.leaving.length ? answer(p.leaving, p.renamed, id => who[id] || of[id]) : { opts: {} };
      M.setStudents(s, ros, l, an.opts);
      if (an.a === 'remove') Object.keys(mt).forEach(k => { if (mt[k].key[0] === g && p.leaving.some(x => x.id === mt[k].key[2])) delete mt[k]; });
      s.of = {}; s.students.forEach(x => { s.of[x.id] = who[x.id] || of[x.id]; });
      Object.keys(mt).forEach(k => {
        if (mt[k].key[0] !== g) return; const h = s.students.filter(x => M.markAt(s, mt[k].key[1], x.id));
        if (h.length !== 1) bad.push(`124 mark of ${mt[k].child.was[0]} gone`); else { if (s.of[h[0].id] !== mt[k].child) bad.push(`124 ${g}: a mark of child ${mt[k].child.n} (${mt[k].child.was}) is under child ${s.of[h[0].id].n} (${s.of[h[0].id].was})`); mt[k].key[2] = h[0].id; }
      });
      if (s.students.length) { const x = pick(s.students), a = M.addAssignment(s, 'A' + (++nRec), ''); if (a) { M.setCell(s, a, x.id, 'M'); mt[nRec] = { key: [g, a, x.id], child: s.of[x.id] }; } }
    },
    log() {                                                  // 068: load a class, save it, log a contact for one of its children
      const c = pick(Object.keys(cls)); if (!cls[c].length) return; steps.push('068 ' + c);
      const l = listOf(c), before = Object.assign({}, pc.ids); pc.roster = c;
      const t = R.trackRenames(c, l.map(x => x.name), pc.ids);
      const stores = { np_rosters: W.get('np_rosters'), crh_students_v1: W.get('crh_students_v1'), crh_archived_students: null, crh_archive_v1: null };
      const p = CC.followRenames(before, t.idNames, CC.everyone(stores), pc);
      pc.ids = p.ids; pc.bare = CC.bareNames(pc.bare, c, R.getStudents(c)); stats.stayed += p.left.length;
      p.moves.forEach(m => {                                 // contacts may only follow onto a name that is nobody else's
        const mine = pc.entries.filter(e => e.student === m.from).map(e => ct[e.id]);
        mine.forEach(x => {
          if (pc.entries.some(e => e.student === m.to && ct[e.id] !== x)) bad.push(`068: contacts of child ${x.n} (${x.was}) were put in with another child's under ${m.to}`);
          if (Object.keys(cls).some(q => cls[q].some(y => y !== x && y.name === m.to))) bad.push(`068: contacts of child ${x.n} (${x.was}) moved to ${m.to}, which is another child's name too`);
        });
      });
      p.moves.forEach(m => { stats.followed++; pc.entries.forEach(e => {
        if (e.student !== m.from) return; e.student = m.to;
        if (!ct[e.id].was.includes(m.to)) bad.push(`068: a contact of child ${ct[e.id].n} (${ct[e.id].was}) moved to ${m.to}`);
      }); });
      if (pc.entries.length !== Object.keys(ct).length) bad.push('068: a contact is gone');
      pc.list = l.map(x => x.name);
      const x = pick(l), id = 'e' + (++nRec); pc.entries.push({ id, student: x.name }); ct[id] = x.child;
    },
  };
  const plan = seed % 2 ? ['row', 'row', 'row', 'text', 'join', 'leave', 'replace', 'log', 'log', 'log', 'log', 'log'] : ['row', 'row', 'text', 'join', 'leave', 'replace', 'att', 'att', 'att', 'miss', 'miss', 'miss', 'log', 'log', 'log'];
  for (let i = 0; i < (seed % 2 ? 60 : 40) && !bad.length; i++) act[pick(plan)]();
  return bad.length ? [`seed ${seed}: ${bad[0]}\n      ${steps.slice(-14).join(' | ')}`] : [];
}
const all = (S, n, first) => { const st = { asked: 0, moved: 0, stayed: 0, followed: 0 }; let bad = []; for (let s = FIRST; s < FIRST + n && !(first && bad.length); s++) { bad = bad.concat(run(S, s, st)); } return { bad, st }; };

let failed = 0;
const real = all(SRC, N);
real.bad.slice(0, 5).forEach(b => console.log('  FAIL ' + b));
if (real.bad.length) failed++; else console.log(`  ok   ${N} random years: every record is still its child's (${JSON.stringify(real.st)})`);
if (Object.values(real.st).some(x => !x)) { failed++; console.log('  FAIL the random years do not reach every case: ' + JSON.stringify(real.st)); }
const MUT = [
  ['068 as it was: a rename always moves', 'pcl', /var clash = shared[\s\S]*?=== k; \}\)\);/, 'var clash = false;'],
  ['068 looks at the old name only', 'pcl', 'shared(id, from) || shared(id, to)', 'shared(id, from)'],
  ['068 does not look at the other classes', 'pcl', 'return people.some(', 'return [].some('],
  ['068 forgets the names of a class without ids', 'pcl', "return other('', n); }); }) ||", 'return false; }); }) ||'],
  ['123 as it was: marks go with the name', 'alc', 'else if (asked.remove) drop[s.id] = true;', 'else drop[s.id] = true;'],
  ['123 takes a namesake for the same child', 'alc', 'if (to && firstIds && isNameId(s.id))', 'if (to)'],
  ['124 as it was: marks go with the name', 'mw', "else if (!asked.remove) kept.push(", 'else if (false) kept.push('],
  ['124 takes another roster\'s namesake for the same child', 'mw', 'sameList = !roster || roster === section.rosterName', 'sameList = true'],
];
for (const [name, f, from, to] of MUT) {
  const s = SRC[f].replace(from, to);
  if (s === SRC[f]) { failed++; console.log(`  FAIL mutant "${name}": its text is not there`); continue; }
  let red = false; try { red = all({ ...SRC, [f]: s }, Math.max(N, 400), true).bad.length > 0; } catch (e) { red = true; }
  if (red) console.log(`  ok   mutant "${name}" goes red`); else { failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`\nrecords-fuzz: ${failed ? failed + ' failed' : 'all passed'}`);
process.exit(failed ? 1 : 0);
