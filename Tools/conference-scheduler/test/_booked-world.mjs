// _booked-world.mjs — an invented school with a conference evening, and a ledger of whose is what, for smoke-booked-snapshots.mjs. Not run by
// itself. The ledger knows children (u), not names or ids, and none of the page's or the reader's rules: every record that is written has
// one owner, and a slot is booked for one child. The stores have the shapes 006, 123, 124, 068, 008 and 001 write.
//
//   classes  three, of 7 to 9 children, names from a small pool (so that classes share them); one may be typed in the Name Picker (no ids)
//   records  each child has marks on dates nobody else has (123) and items with a title of their own (124); contacts and points that
//            must never print. Some lists are of an earlier time: an old name, a namesake kept apart, a list of no class
//   evening  20 slots: from the roster (id), typed (name only), an open or blocked one between them
//   since    after the booking: a child renamed (same id), another child typed over the row (same id), a name changed in the text list
//            (new id), replaced by a namesake, archived, removed, moved to another class, a class put away, a class doubled (as 006's
//            Duplicate does it, with new ids, or with the same ones)
//   old      half the evenings are from before v1119: no slot has the mark, and some hold the id of a namesake in another class, as an import then
//            wrote it. Whose guardian it is stands in the name ('GU<u>n')
// Every name is invented.
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const FIRST = ['Tom', 'Bea', 'Ana', 'Leo', 'Mia', 'Ivo', 'Una', 'Sam', 'Kit', 'Ola'], LAST = ['Ek', 'Lund', 'Marsh', 'Oduya'];
const POOL = FIRST.flatMap(f => LAST.map(l => f + ' ' + l));
export const env = d => ({ v: 1, data: d });
export const time = i => { const m = 16 * 60 + i * 10; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

/* today: 'YYYY-MM-DD'. -> { store: { key: value }, owners: { token: u }, slots: [{ i, u, name, id, old, twin: somebody else has or had the name, on a roster or archived }], now: { u: { id, name, roster } } } */
export function world(seed, today) {
  const r = rng(seed), n = k => Math.floor(r() * k), pick = a => a[n(a.length)], chance = p => r() < p;
  const iso = back => new Date(Date.parse(today + 'T00:00:00Z') - back * 864e5).toISOString().slice(0, 10);
  let u = 0, ids = 0; const newId = () => 'sx' + seed.toString(36) + 'q' + (++ids).toString(36);
  const kids = [], classes = {}, archive = { version: 1, rosters: [], years: [] }, archived = {}, dates = [];
  for (let d = 1; d <= 190; d++) dates.push(iso(d));
  for (let i = dates.length - 1; i > 0; i--) { const j = n(i + 1); [dates[i], dates[j]] = [dates[j], dates[i]]; }
  const kid = (name, roster, id) => { const k = { u: ++u, id: id === undefined ? newId() : id, name, roster }; kids.push(k); return k; };
  const NAMES = ['P1', 'P2', 'P3'], bare = chance(0.3) ? pick(NAMES) : '';      // bare: a class of the Name Picker that 006 has not opened
  NAMES.forEach(c => {
    const names = [], want = 7 + n(3);
    while (names.length < want) { const x = pick(POOL); if (!names.includes(x)) names.push(x); }
    classes[c] = names.map(x => kid(x, c, c === bare ? null : undefined));
  });
  // ---- the records, each with its owner
  const owners = {}, alc = {}, mwt = {}, pcl = [], points = {}; let no = 0;
  const token = k => { const t = 'W' + (++no) + 'x'; owners[t] = k.u; return t; };
  const dayOf = {};
  const list = (o, name, roster) => o[name] || (o[name] = { rosterName: roster, students: [], days: {}, assignments: [], cells: {} });
  const mark = (sec, sid, k) => { const d = dates.pop(); if (!d) return; dayOf[d] = k.u; sec.days[d] = { a: { [sid]: pick(['A', 'A', 'T', 'E']) }, l: {} }; };
  const item = (sec, sid, k) => { const a = 'a' + (++no); sec.assignments.push({ id: a, title: token(k), due: iso(n(120)) }); sec.cells[a] = { [sid]: 'M' }; };
  NAMES.forEach(c => {
    classes[c].forEach((k, i) => {
      const sid = k.id || 'n:' + k.name.toLowerCase(), sid2 = k.id || 's' + (i + 1);
      if (chance(0.75)) { const s = list(alc, c, c); s.students.push({ id: sid, name: k.name }); for (let j = n(4); j > 0; j--) mark(s, sid, k); }
      if (chance(0.75)) { const s = list(mwt, c, c); s.students.push({ id: sid2, name: k.name }); for (let j = n(4); j > 0; j--) item(s, sid2, k); }
      if (chance(0.4)) pcl.push({ id: 'e' + (++no), student: k.name, date: iso(n(60)), method: 'Email', reason: token(k), initials: '', outcome: token(k) });
      if (chance(0.3)) (points[c] = points[c] || { name: c, namesText: classes[c].map(x => x.name).join('\n'), rosterName: c, idNames: {}, history: [], points: {}, posCount: {}, negCount: {}, log: [] }).points[k.name] = 3;
    });
  });
  // somebody of an earlier time with a name that a child of today has: in a list of no class, or kept apart in a list of the class
  for (let j = n(3); j > 0; j--) {
    const c = pick(NAMES), k = pick(classes[c]), old = kid(k.name, '', newId()), apart = chance(0.5) && !!alc[c];
    const s = apart ? alc[c] : list(alc, 'Old list ' + j, ''), sid = apart ? old.id : 'n:' + k.name.toLowerCase();
    if (!s.students.some(x => x.id === sid)) { s.students.push(apart ? { id: sid, name: k.name + ' (earlier)', kept: true } : { id: sid, name: k.name }); mark(s, sid, old); }
  }
  // ---- the evening
  const old = chance(0.5);
  const all = NAMES.flatMap(c => classes[c]).filter(k => k.roster), order = all.slice(), slots = [], booked = [];
  for (let i = order.length - 1; i > 0; i--) { const j = n(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < 20; i++) {
    const s = { time: time(i), mins: 10, studentId: null, name: '', guardian: '', lang: chance(0.2) ? 'es' : 'en', status: 'open', note: '' };
    slots.push(s);
    if (chance(0.06)) { s.status = 'blocked'; continue; }
    if (chance(0.06) || !order.length) continue;
    const typed = chance(0.12), k = chance(0.04) ? kid('Zed Unlisted', '', null) : order.pop();
    const wrong = old && !typed && k.id && order.find(x => x.name === k.name && x.id && x.roster !== k.roster && !x.trace);      // an old import: the namesake's id
    if (wrong && chance(0.6)) { order.splice(order.indexOf(wrong), 1); k.trace = true; } else k.own = true;
    Object.assign(s, { name: typed && chance(0.4) ? k.name.toUpperCase() : k.name, studentId: typed ? null : k.trace ? wrong.id : k.id, guardian: chance(0.8) ? 'GU' + k.u + 'n' : '', note: 'NOTE' + i, status: chance(0.2) ? 'done' : 'booked' });
    if (s.studentId && !old) s.sure = true;
    booked.push({ i, u: k.u, name: s.name, id: s.studentId, old, guardian: s.guardian, lang: s.lang });
  }
  // ---- since then
  const has = (c, name) => classes[c].some(x => x.name === name), fresh = c => { let x; do x = pick(POOL); while (has(c, x)); return x; };
  const out = (c, k) => classes[c].splice(classes[c].indexOf(k), 1);
  for (let j = 2 + n(5); j > 0; j--) {
    const c = pick(NAMES), cls = classes[c]; if (cls.length < 3) continue;
    const at = n(cls.length), k = cls[at], what = c === bare ? pick(['gone', 'namesake']) : pick(['rename', 'over', 'text', 'namesake', 'namesake', 'archive', 'gone', 'move', 'shelf']);
    if (k.trace && /rename|over|text|gone/.test(what)) continue;      // the child the slot was meant for leaves no trace then, and nobody can know
    if (what === 'rename') k.name = fresh(c);
    if (what === 'over') { cls[at] = kid(fresh(c), c, k.id); k.roster = ''; }
    if (what === 'text') { k.name = fresh(c); k.id = newId(); k.cut = true; }      // nothing stored ties the two ids: the reader's header says so
    if (what === 'namesake') { cls[at] = kid(k.name, c, c === bare ? null : newId()); k.roster = ''; }
    if (what === 'archive') { out(c, k); (archived[c] = archived[c] || []).push({ id: k.id, name: k.name, preferred: '', say: '' }); k.roster = ''; }
    if (what === 'gone') { out(c, k); k.roster = ''; }
    if (what === 'move') { const to = pick(NAMES.filter(x => x !== c && x !== bare)); if (to && !has(to, k.name)) { out(c, k); classes[to].push(k); k.roster = to; } }
    if (what === 'shelf' && Object.values(classes).filter(x => x.length).length > 2 && chance(0.4)) { archive.rosters.push({ name: c, names: cls.map(x => x.name), students: cls.map(x => ({ id: x.id, name: x.name })), archivedAt: 5 }); cls.forEach(x => { x.roster = ''; }); classes[c] = []; }
  }
  if (bare && chance(0.5)) classes[bare].forEach(k => { k.id = newId(); });      // 006 has opened it since: ids now, the slot still a name
  const live = NAMES.filter(c => classes[c].length), from = pick(live), as = chance(0.25) && classes[from].every(k => k.id) ? from + ' (copy)' : '', same = chance(0.5);
  if (as) { live.push(as); classes[as] = classes[from].map(k => (same ? k : { ...k, id: newId() })); }
  const evening = pick(live.concat(''));
  if (as && same && evening === as) classes[from].forEach(k => { k.roster = as; });
  const names = [...live.flatMap(c => classes[c]), ...Object.values(archived).flat(), ...archive.rosters.flatMap(c => c.students)];
  booked.forEach(s => { s.twin = names.some(x => x.name.toLowerCase() === s.name.toLowerCase() && x.id !== s.id); });
  const store = {
    np_rosters: Object.fromEntries(live.map(c => [c, classes[c].map(k => k.name)])),
    crh_students_v1: { version: 1, rosters: Object.fromEntries(live.filter(c => classes[c].every(k => k.id)).map(c => [c, { meta: {}, students: classes[c].map(k => ({ id: k.id, name: k.name, preferred: '', say: '' })), orphans: [], ...(archived[c] ? { archived: archived[c] } : {}) }])) },
    crh_archived_students: Object.fromEntries(Object.entries(archived).map(([c, l]) => [c, l.map(x => x.name)])),
    crh_archive_v1: archive,
    alc_v1: env({ v: 1, current: 'P1', sections: Object.fromEntries(Object.entries(alc).map(([k, s]) => [k, { rosterName: s.rosterName, students: s.students, days: s.days }])) }),
    mwt_v1: env({ v: 1, current: 'P1', sections: Object.fromEntries(Object.entries(mwt).map(([k, s]) => [k, { rosterName: s.rosterName, students: s.students, assignments: s.assignments, cells: s.cells }])) }),
    pcl_entries_v1: pcl,
    'behavior-points-tracker-sections': { current: 'P1', sets: points },
    'conference-scheduler': env({ v: 1, current: 'e1', events: { e1: { title: 'Fall conferences', date: '2027-03-02', start: '16:00', end: '19:20', minutes: 10, breakEvery: 0, breakMinutes: 0, room: '12', roster: evening, slots } } }),
  };
  return { store, owners, dayOf, slots: booked, now: Object.fromEntries(kids.map(k => [k.u, { id: k.id, name: k.name, roster: k.roster, cut: !!k.cut }])) };
}
