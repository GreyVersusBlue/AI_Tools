// _snapshot-readers-wg01.mjs — the second half of snapshot-readers.test.mjs (WG01 part a). Not run by itself.
//
// The readers of _shared/student-snapshot.js for ONE named student: flags, attendance (123), missing work (124),
// family contacts (068). What it pins:
//   * fixtures written by the tools' own code (roster.js, store.js, alc-core.js, mw-core.js, contact-log.js,
//     student-flags.js) into a fake localStorage, read back as the Store envelope is on disk;
//   * matching: an id beats a name, the same-name rules, a rename, a student who left and a new one with the same
//     name, the same id in another roster, accents/case/spaces/punctuation, the preferred name never matches;
//   * 2,000 random class sets against an independent oracle written here, and 2,000 random worlds with a ground
//     truth in which every mark is tagged with its child (a wrong student shows up as a foreign tag);
//   * dates (text compare, both ends in, the school year both sides of Aug 1) in three time zones (the suite
//     re-runs itself under each), junk of every type, __proto__, never writes, no shared reference, under 50 ms;
//   * words (plural, excused is not absent, the range is said, 120 characters cut on a whole character);
//   * attention() is unchanged: old and new over 500 random stores;
//   * every rule again against a broken copy of the module (MUTANTS): the suite must fail on each.
// Every name here is invented.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';

export async function runReaders({ SITE, SOURCE }) {
  const here = path.join(SITE, 'Tools', 'class-roster-hub', 'test');
  const read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
  const OLD = fs.readFileSync(path.join(here, 'fixtures', 'student-snapshot-attention-v949.js'), 'utf8');
  let failed = 0;

  // The same suite in three time zones: nothing in the readers may move with the clock. The parent runs the
  // suite and the mutants once; each child (SNAP_TZ set) runs the suite alone under its zone.
  const child = !!process.env.SNAP_TZ;
  if (!child) {
    for (const tz of ['America/New_York', 'UTC', 'Pacific/Auckland']) {
      const r = spawnSync(process.execPath, [path.join(here, 'snapshot-readers.test.mjs')], { env: { ...process.env, SNAP_TZ: tz, TZ: tz }, encoding: 'utf8' });
      const tail = (r.stdout || '').trim().split('\n').filter(l => /WG01\): \d+ passed/.test(l)).pop() || '';
      console.log(`snapshot-readers (WG01) under TZ=${tz}: ${r.status === 0 ? 'ok' : 'FAILED'} ${tail.replace('snapshot-readers (WG01): ', '')}`);
      if (r.status !== 0) { failed++; console.log((r.stdout || '').split('\n').filter(l => /FAIL/.test(l)).slice(0, 8).join('\n') + (r.stderr || '').slice(0, 500)); }
    }
  }

  // ---------- helpers ----------
  const rngOf = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const clone = v => JSON.parse(JSON.stringify(v));
  const deepFreeze = v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); Object.values(v).forEach(deepFreeze); } return v; };
  const isoAdd = (iso, n) => { const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + n * 864e5); return d.toISOString().slice(0, 10); };

  function realWorld() {   // the tools' own code, on a fake localStorage
    const mem = new Map();
    const ls = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
    const c = { localStorage: ls, console, Date, JSON, Math, Intl, setTimeout, clearTimeout };
    c.window = c; c.globalThis = c; vm.createContext(c);
    for (const f of ['_shared/roster.js', '_shared/store.js', '_shared/student-flags.js', '_shared/contact-log.js',
      'Tools/attendance-lunch-count/alc-core.js', 'Tools/missing-work-tracker/mw-core.js']) vm.runInContext(read(f), c, { filename: f });
    return { c, mem, ls, read: k => { const t = ls.getItem(k); try { return t === null ? null : JSON.parse(t); } catch (e) { return null; } } };
  }

  // ---------- the module under test, per source text (the mutants load a broken copy) ----------
  function suite(src) {
    const c = {}; c.globalThis = c; vm.createContext(c);
    vm.runInContext(src, c);
    const SS = c.StudentSnapshot;
    let passed = 0, bad = 0;
    const ok = (cond, m) => { if (cond) passed++; else { bad++; console.log('  FAIL ' + m); } };
    const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
    const TODAY = '2026-12-25';
    const store = o => ({ read: k => (Object.prototype.hasOwnProperty.call(o, k) ? clone(o[k]) : null), today: TODAY });
    const ctxOf = (o, range = null, extra = {}) => ({ ...store(o), range, ...extra });
    const R = SS.readers;
    const W = (id, name, rosterName = 'P1') => ({ id, name, rosterName });

    // ===== 0. shape =====
    ok(SS && typeof SS.attention === 'function' && R && ['flags', 'attendance', 'missing', 'contacts'].every(k => typeof R[k] === 'function'), 'readers exist');
    eq(Object.keys(R), ['flags', 'attendance', 'missing', 'contacts'], 'reader order');
    const empty = SS.collect(ctxOf({}), W('x1', 'Sam Lee'));
    eq(empty.map(r => r.source), ['flags', 'attendance', 'missing', 'contacts'], 'collect: all four, in order');
    eq(empty.map(r => r.tool), ['006', '123', '124', '068'], 'tools');
    ok(empty.every(r => ['source', 'tool', 'label', 'href', 'matchedBy', 'ambiguous', 'range', 'note', 'summary', 'rows'].every(k => k in r)), 'every field is there when nothing is stored');
    ok(empty.slice(1).every(r => r.matchedBy === null && r.ambiguous === false && r.rows.length === 0 && r.summary.length === 0 && /^No data in /.test(r.note)), 'no keys: no data, said in words');
    eq(empty[3].followUpsDue, null, 'contacts: followUpsDue is null when nothing was stored');
    eq(empty.map(r => r.href), ['006-class-roster-hub.html', '123-attendance-lunch-count.html', '124-missing-work-tracker.html', '068-parent-contact-log.html'], 'hrefs');

    // ===== 1. normName is Roster.normKey =====
    {
      const w = realWorld();
      const samples = ['Sam Lee', '  sam   LEE ', 'JOSÉ Díaz', 'Jose Diaz', "O'Neil", 'O’Neil', 'Ann-Marie', 'Ann Marie', 'Ann Marie', '', ' ', 'İstanbul', 'ǅ', 'a\tb\nc', 'Sam.Lee', 'Lee, Sam'];
      samples.forEach(s => eq(SS.normName(s), w.c.Roster.normKey(s), `normName equals Roster.normKey for ${JSON.stringify(s)}`));
      eq(SS.normName(null), '', 'normName of junk is empty'); eq(SS.normName({}), '', 'normName of an object is empty');
      ok(SS.normName('José') !== SS.normName('Jose'), 'accents are NOT folded (José is not Jose)');
      ok(SS.normName("O'Neil") !== SS.normName('ONeil'), 'punctuation is NOT folded');
    }

    // ===== 2. fixtures written by the tools' own code =====
    const rw = realWorld(), { Roster, Store, AttendanceCore: AC, MissingWork: MW, ContactLog: CL, StudentFlags: SF } = rw.c;
    Roster.setRoster('P1', ['Sam Lee', 'Ana Ruiz', 'José Díaz', 'Pat Kim']);
    Roster.syncRecords('P1', ['Sam Lee', 'Ana Ruiz', 'José Díaz', 'Pat Kim']);
    Roster.setRoster('P3', ['Sam Lee', 'Mia Chen']);                       // a second class that also has a Sam Lee
    Roster.syncRecords('P3', ['Sam Lee', 'Mia Chen']);
    const p1 = Roster.getStudents('P1'), p3 = Roster.getStudents('P3');
    const idOf = (list, name) => list.find(s => s.name === name).id;
    const SAM1 = idOf(p1, 'Sam Lee'), ANA = idOf(p1, 'Ana Ruiz'), JOSE = idOf(p1, 'José Díaz'), PAT = idOf(p1, 'Pat Kim'), SAM3 = idOf(p3, 'Sam Lee');
    ok(SAM1 && SAM3 && SAM1 !== SAM3 && ANA && JOSE, 'roster.js minted ids (two Sams are two ids)');
    // 123, exactly as the page builds a section from a roster:
    const asAlc = list => list.map(s => ({ id: s.id || 'n:' + Roster.normKey(s.name), name: s.name }));
    const alc = AC.blank();
    alc.sections.P1 = AC.blankSection('P1'); AC.syncStudents(alc.sections.P1, asAlc(p1));
    alc.sections.P3 = AC.blankSection('P3'); AC.syncStudents(alc.sections.P3, asAlc(p3));
    const alcDays = [['2026-08-20', 'A'], ['2026-08-31', 'A'], ['2026-09-01', 'T'], ['2026-11-26', 'A'], ['2026-11-27', 'E'], ['2026-12-01', 'P'], ['2026-12-02', 'A'], ['2026-12-03', 'T'], ['2026-12-04', 'T'], ['2026-12-07', 'A'], ['2026-12-08', 'E'], ['2026-12-09', 'A']];
    alcDays.forEach(([d, m]) => { AC.setMark(alc.sections.P1, d, SAM1, m); AC.setMark(alc.sections.P1, d, ANA, m === 'A' ? 'P' : 'A'); });
    ['2026-12-02', '2026-12-03'].forEach(d => AC.setMark(alc.sections.P3, d, SAM3, 'A'));
    ok(Store.set('alc_v1', AC.clean(alc), { version: 1 }).ok !== false, 'wrote alc_v1 with Store');
    // 124:
    const mwd = { v: 1, current: 'P1', sections: {} };
    mwd.sections.P1 = MW.blankSection('P1'); MW.setStudents(mwd.sections.P1, 'P1', p1.map(s => ({ id: s.id, name: s.name })));
    mwd.sections.P3 = MW.blankSection('P3'); MW.setStudents(mwd.sections.P3, 'P3', p3.map(s => ({ id: s.id, name: s.name })));
    const a1 = MW.addAssignment(mwd.sections.P1, 'Lab report 1', '2026-09-15'), a2 = MW.addAssignment(mwd.sections.P1, 'Map quiz', '2026-12-10'),
      a3 = MW.addAssignment(mwd.sections.P1, 'Essay draft', '2026-12-20'), a4 = MW.addAssignment(mwd.sections.P1, 'Extra credit', ''), a5 = MW.addAssignment(mwd.sections.P1, 'Poster', '2026-12-18');
    MW.setCell(mwd.sections.P1, a1, SAM1, 'M'); MW.setCell(mwd.sections.P1, a2, SAM1, 'M'); MW.setCell(mwd.sections.P1, a3, SAM1, 'L');
    MW.setCell(mwd.sections.P1, a4, SAM1, 'M'); MW.setCell(mwd.sections.P1, a5, SAM1, 'E'); MW.setCell(mwd.sections.P1, a2, ANA, 'L');
    const b1 = MW.addAssignment(mwd.sections.P3, 'P3 only', '2026-12-12'); MW.setCell(mwd.sections.P3, b1, SAM3, 'M');
    Store.set('mwt_v1', MW.clean(mwd), { version: 1 });
    // 068: entries as 068 writes them, plus one a tool (ContactLog.append) wrote; the id map as 068 keeps it
    const longOutcome = 'Spoke with a parent about the missing lab report and agreed on a plan: finish it by Friday, check in on Monday, and email the teacher if anything changes. '.repeat(2);
    const pcl = [
      { id: 'e1', student: 'Sam Lee', date: '2026-09-02', method: 'Phone call', reason: 'Behavior', initials: 'AB', outcome: 'Spoke to a parent.' },
      { id: 'e2', student: 'sam  lee', date: '2026-12-03', method: 'Email', reason: 'Academics', initials: 'AB', outcome: longOutcome, followUp: '2026-12-10' },
      { id: 'e3', student: 'Ana Ruiz', date: '2026-12-04', method: 'Note home', reason: 'Other', initials: 'AB', outcome: 'x' },
      { id: 'e4', student: 'Sam Lee', date: '2026-12-20', method: 'Text message', reason: 'Attendance', initials: 'AB', outcome: 'Left a message.', followUp: '2026-12-30' }];
    rw.ls.setItem('pcl_entries_v1', JSON.stringify(pcl));
    rw.ls.setItem('pcl_roster_v1', JSON.stringify(['Sam Lee', 'Ana Ruiz', 'José Díaz', 'Pat Kim']));
    rw.ls.setItem('pcl_idnames_v1', JSON.stringify({ roster: 'P1', ids: { [SAM1]: 'Sam Lee', [ANA]: 'Ana Ruiz', [JOSE]: 'José Díaz', [PAT]: 'Pat Kim' } }));
    const plan = CL.plan(CL.readEntries(rw.ls), CL.readRoster(rw.ls), [{ name: 'Ana Ruiz', date: '2026-12-08', method: 'Phone call', reason: 'Attendance', outcome: 'Called about absences.' }], { prefix: 'att' });
    ok(CL.append(rw.ls, plan.add).added === 1, 'ContactLog.append wrote an entry');
    // flags, as 006 writes them
    rw.ls.setItem('crh_flags_v1', JSON.stringify(SF.set(SF.parse(null), SAM1, 'absent', true, TODAY)));
    const onDisk = rw.mem.get('alc_v1');
    ok(/^\{"v":1,"data":/.test(onDisk), 'the Store envelope is {v,data} on disk (what the reader unwraps)');
    const real = ctx0 => ({ read: rw.read, today: TODAY, range: null, ...ctx0 });
    // the machine as it is when only P1 exists (no other class holds the name Sam Lee): 068 may then match by name
    const onlyP1 = k => (k === 'np_rosters' ? { P1: rw.read('np_rosters').P1 } : k === 'crh_students_v1' ? { version: 1, rosters: { P1: rw.read('crh_students_v1').rosters.P1 } } : rw.read(k));
    const realP1 = ctx0 => real({ read: onlyP1, ...ctx0 });
    const me = W(SAM1, 'Sam Lee');

    {   // flags
      const f = R.flags(real(), me);
      eq(f.summary, [['Absent today', 'Yes'], ['Do not cold call', 'No']], 'flags: absent today, from the real 006 document');
      eq([f.matchedBy, f.ambiguous, f.label, f.tool], ['id', false, 'Flags', '006'], 'flags: matched by id');
      eq(R.flags(real({ today: '2026-12-26' }), me).summary, [['Absent today', 'No'], ['Do not cold call', 'No']], 'flags: absent clears itself the next day');
      eq(R.flags(real(), W(ANA, 'Ana Ruiz')).matchedBy, null, 'flags: a student with no flag has none (matchedBy null)');
      eq(R.flags(real(), W('', 'Sam Lee')).summary, [['Absent today', 'No'], ['Do not cold call', 'No']], 'flags: no id, no flags (a name never finds one)');
      const nc = { crh_flags_v1: { version: 1, flags: { z1: { noCall: true } } } };
      eq(R.flags(ctxOf(nc), W('z1', 'Zed')).summary, [['Absent today', 'No'], ['Do not cold call', 'Yes']], 'flags: do not cold call');
      eq(R.flags(ctxOf(nc, { from: '2030-01-01', to: '2030-01-02' }), W('z1', 'Zed')).summary[1], ['Do not cold call', 'Yes'], 'flags: not cut by the range');
    }
    {   // attendance, by id, real fixtures
      const a = R.attendance(real(), me);
      eq([a.matchedBy, a.ambiguous, a.range, a.note], ['id', false, 'All dates', 'Another student entry with this name is in P3; it is not counted here.'], 'attendance: id match, all dates; the other class\'s Sam Lee (his id is a live student of P3) is called another student entry, and nothing of his is shown');
      eq(a.summary, [['Absent', '6 absences'], ['Tardy', '3 tardies'], ['Excused', '2 days excused'], ['Days marked', '12']], 'attendance: counts in words, A / T / E apart, P only in the days marked');
      eq(a.rows.map(r => r[0]), ['2026-12-09', '2026-12-08', '2026-12-07', '2026-12-04', '2026-12-03', '2026-12-02', '2026-11-27', '2026-11-26', '2026-09-01', '2026-08-31'], 'attendance: the last 10 non-present days, newest first (P is not a row; the oldest, 08-20, is cut: 11 are non-present)');
      eq(a.rows[0], ['2026-12-09', 'Absent', 'P1'], 'attendance: a row is [date, word, section]');
      eq(a.rows.map(r => r[1]).filter(w => w === 'Excused').length, 2, 'attendance: excused is its own word');
      ok(!a.rows.some(r => r[0] === '2026-12-01'), 'attendance: a present day is not a row');
      const cut = R.attendance(real({ range: { from: '2026-12-01', to: '2026-12-04' } }), me);
      eq(cut.summary, [['Absent', '1 absence'], ['Tardy', '2 tardies'], ['Excused', '0 days excused'], ['Days marked', '4']], 'attendance: a range cuts both ends in; singular and plural');
      eq(cut.range, 'From 2026-12-01 to 2026-12-04', 'attendance: the range is said');
      eq(R.attendance(real({ range: { from: '2026-12-04', to: '2026-12-04' } }), me).summary[1], ['Tardy', '1 tardy'], 'attendance: one day, both ends the same: that day is in');
      eq(R.attendance(real({ range: { from: '2026-12-10', to: '2026-12-01' } }), me).summary.map(x => x[1]).slice(0, 3), ['0 absences', '0 tardies', '0 days excused'], 'attendance: from after to is nothing, not everything');
      eq(R.attendance(real({ range: { from: '2026-12-08', to: null } }), me).summary[0], ['Absent', '1 absence'], 'attendance: an open end');
      eq(R.attendance(real({ range: { from: null, to: '2026-08-31' } }), me).summary[0], ['Absent', '2 absences'], 'attendance: an open start');
      eq(R.attendance(real({ range: { from: null, to: '2026-08-31' } }), me).range, 'Up to 2026-08-31', 'attendance: an open start is said');
      eq(R.attendance(real(), W(SAM3, 'Sam Lee', 'P3')).summary[0], ['Absent', '2 absences'], 'attendance: the other class\'s Sam Lee is his own record');
      eq(R.attendance(real(), W(SAM3, 'Sam Lee', 'P3')).rows.length, 2, 'attendance: two rows in P3');
      eq(R.attendance(real(), W(JOSE, 'José Díaz')).summary[0], ['Absent', '0 absences'], 'attendance: matched but never marked is zero, not "no data"');
      eq(R.attendance(real(), W(JOSE, 'José Díaz')).matchedBy, 'id', 'attendance: matched but never marked is still matched');
    }
    {   // missing, real fixtures
      const m = R.missing(real(), me);
      eq(m.summary, [['Missing', '3 assignments'], ['Turned in late', '1 assignment']], 'missing: counts in words; excused is neither');
      eq(m.rows, [['Lab report 1', '2026-09-15', 'P1'], ['Map quiz', '2026-12-10', 'P1'], ['Extra credit', 'No due date', 'P1']], 'missing: titles with due dates, oldest first, undated last');
      eq(R.missing(real({ range: { from: '2026-12-01', to: '2026-12-31' } }), me).rows.map(r => r[0]), ['Map quiz', 'Extra credit'], 'missing: the range cuts by due date; an item with no due date stays');
      eq(R.missing(real({ range: { from: '2026-12-10', to: '2026-12-10' } }), me).rows.map(r => r[0]), ['Map quiz', 'Extra credit'], 'missing: both ends in');
      eq(R.missing(real({ range: { from: '2026-12-01', to: '2026-12-31' } }), me).summary, [['Missing', '2 assignments'], ['Turned in late', '1 assignment']], 'missing: counts follow the range');
      eq(R.missing(real(), W(ANA, 'Ana Ruiz')).summary, [['Missing', '0 assignments'], ['Turned in late', '1 assignment']], 'missing: zero is "0 assignments"');
      eq(R.missing(real(), W(SAM3, 'Sam Lee', 'P3')).rows, [['P3 only', '2026-12-12', 'P3']], 'missing: the other Sam Lee has only his own');
      ok(R.missing(real(), me).rows.every(r => r[0] !== 'P3 only'), 'missing: no row of the other class');
    }
    {   // contacts, real fixtures
      const c = R.contacts(realP1(), me);
      eq(c.summary, [['Contacts', '3 contacts'], ['Follow-ups due now', '1']], 'contacts: count, and follow-ups due (e2 is due 12-10, e4 is 12-30)');
      eq(c.followUpsDue, 1, 'contacts: followUpsDue');
      eq(c.rows.map(r => r[0]), ['2026-12-20', '2026-12-03', '2026-09-02'], 'contacts: newest first');
      eq(c.rows[0], ['2026-12-20', 'Text message', 'Attendance', 'Left a message.'], 'contacts: a row is [date, method, reason, outcome]');
      ok(Array.from(c.rows[1][3]).length === 121 && c.rows[1][3].endsWith('…'), 'contacts: a long outcome is cut at 120 characters plus an ellipsis');
      ok(c.rows[1][3].startsWith('Spoke with a parent about the missing lab report'), 'contacts: the cut keeps the start');
      eq(c.matchedBy, 'id', 'contacts: followed through pcl_idnames_v1');
      ok(!JSON.stringify(c).includes('AB'), 'contacts: the initials are not carried');
      eq(R.contacts(realP1({ range: { from: '2026-12-01', to: '2026-12-31' } }), me).summary[0], ['Contacts', '2 contacts'], 'contacts: the range cuts');
      eq(R.contacts(realP1({ range: { from: '2026-12-01', to: '2026-12-31' } }), me).followUpsDue, 1, 'contacts: follow-ups due are not cut by the range');
      eq(R.contacts(realP1({ range: { from: '2026-12-21', to: '2026-12-31' } }), me).summary, [['Contacts', '0 contacts'], ['Follow-ups due now', '1']], 'contacts: a range with none is zero, still matched');
      eq(R.contacts(realP1({ range: { from: '2026-12-20', to: '2026-12-20' } }), me).summary[0], ['Contacts', '1 contact'], 'contacts: singular');
      eq(R.contacts(realP1(), W(ANA, 'Ana Ruiz')).rows.map(r => r[0]), ['2026-12-08', '2026-12-04'], 'contacts: a tool-appended entry reads like a typed one');
      eq(R.contacts(realP1(), W(ANA, 'Ana Ruiz')).followUpsDue, null, 'contacts: null when the student has no follow-up date');
      eq(R.contacts(realP1(), W(PAT, 'Pat Kim')).matchedBy, null, 'contacts: nothing logged is no data');
      const seven = { pcl_entries_v1: Array.from({ length: 7 }, (_, i) => ({ student: 'Zed', date: '2026-12-0' + (i + 1), method: 'Email', reason: 'Other', outcome: 'n' + i })) };
      eq(R.contacts(ctxOf(seven), W('', 'Zed')).rows.map(r => r[3]), ['n6', 'n5', 'n4', 'n3', 'n2'], 'contacts: 7 entries give the last 5, newest first');
      eq(R.contacts(ctxOf(seven), W('', 'Zed')).summary[0], ['Contacts', '7 contacts'], 'contacts: the count is all 7, not the 5 shown');
      eq(R.contacts(ctxOf({ pcl_entries_v1: [{ student: 'Zed', date: '2026-12-01', outcome: 'a' }, { student: 'Zed', date: '2026-12-01', outcome: 'b' }] }), W('', 'Zed')).rows.map(r => r[3]), ['b', 'a'], 'contacts: the same day, the later entry first');
    }

    // ===== 3. matching: wrong student is the worst fault =====
    const alcDoc = secs => ({ alc_v1: { v: 1, data: { v: 1, current: '', sections: secs } } });
    const day = (id, mark, d = '2026-12-02') => ({ [d]: { a: { [id]: mark }, l: {} } });
    const sec = (rosterName, students, days = {}) => ({ rosterName, students, days });
    {
      // id beats name
      const o = alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'Pat Kim' }, { id: 'x2', name: 'Sam Lee' }], { ...day('x1', 'A'), '2026-12-03': { a: { x2: 'T' }, l: {} } }) });
      eq(R.attendance(ctxOf(o), W('x1', 'Sam Lee')).summary[0], ['Absent', '1 absence'], 'match: an id beats a name (x1 is Pat in the section but is who we asked for)');
      eq(R.attendance(ctxOf(o), W('x1', 'Sam Lee')).matchedBy, 'id', 'match: matchedBy id');
      // a renamed student: the section remembers the old name
      const o2 = alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'Samuel Lee' }], day('x1', 'A')) });
      eq(R.attendance(ctxOf(o2), W('x1', 'Sam Lee')).matchedBy, 'id', 'match: a renamed student is followed by id');
      // the name only
      const o3 = alcDoc({ P1: sec('P1', [{ id: 'n:sam lee', name: 'Sam Lee' }], day('n:sam lee', 'A')) });
      eq(R.attendance(ctxOf(o3), W('x1', 'sam   LEE')).matchedBy, 'name', 'match: an id-less (n:) record is found by the normalized name');
      eq(R.attendance(ctxOf(o3), W('', 'Sam Lee')).matchedBy, 'name', 'match: a roster with no ids finds it by name');
      // the other class's section never matches by name
      eq(R.attendance(ctxOf(alcDoc({ P2: sec('P2', [{ id: 'n:sam lee', name: 'Sam Lee' }], day('n:sam lee', 'A')) })), W('x1', 'Sam Lee')).matchedBy, null, 'match: a name in another class is not this student');
      // ids: the same id in another roster's section
      const o4 = alcDoc({ P3: sec('P3', [{ id: 'x1', name: 'Sam Lee' }], day('x1', 'A')) });
      eq(R.attendance(ctxOf(o4), W('x1', 'Sam Lee', 'P1')).matchedBy, 'id', 'match: an id match counts in a section of ANY class (ids are random per student; a renamed or moved class keeps the id), labelled by its section');
      eq(R.attendance(ctxOf(o4), W('x1', 'Sam Lee', 'P1')).rows, [['2026-12-02', 'Absent', 'P3']], 'match: ... and the row says which section');
      eq(R.attendance(ctxOf(alcDoc({ '': sec('', [{ id: 'x1', name: 'Sam Lee' }], day('x1', 'A')) })), W('x1', 'Sam Lee', 'P1')).matchedBy, 'id', 'match: a section tied to no class still matches by id');
      // two with one normalized name in a section: ambiguous, nothing shown, also when only one has an id
      const two = alcDoc({ P1: sec('P1', [{ id: 'n:sam lee', name: 'Sam Lee' }, { id: 'n:sam lee2', name: 'SAM LEE ' }], { ...day('n:sam lee', 'A'), ...day('n:sam lee2', 'A', '2026-12-03') }) });
      const amb = R.attendance(ctxOf(two), W('', 'Sam Lee'));
      eq([amb.ambiguous, amb.matchedBy, amb.summary, amb.rows], [true, null, [], []], 'match: two same-name students: ambiguous, no summary, no rows');
      ok(/More than one student/.test(amb.note), 'match: ambiguous says why');
      const one = alcDoc({ P1: sec('P1', [{ id: 'x9', name: 'Sam Lee' }, { id: 'n:sam lee', name: 'Sam Lee' }], day('x9', 'A')) });
      eq(R.attendance(ctxOf(one), W('', 'Sam Lee')).ambiguous, true, 'match: ambiguous also when only one of the two has a real id (asked with no id)');
      eq(R.attendance(ctxOf(one), W('x7', 'Sam Lee')).ambiguous, true, 'match: ambiguous when asked with an id that is in neither');
      eq(R.attendance(ctxOf(one), W('x9', 'Sam Lee')).matchedBy, 'id', 'match: but an id that is in the section settles it');
      // a student who left, a new one with the same name
      const left = alcDoc({ P1: sec('P1', [{ id: 'xOLD', name: 'Sam Lee' }], day('xOLD', 'A')) });
      eq(R.attendance(ctxOf(left), W('xNEW', 'Sam Lee')).matchedBy, null, 'match: a student who left (another real id) is not the new one with the same name');
      eq(R.attendance(ctxOf(left), W('xNEW', 'Sam Lee')).ambiguous, false, 'match: ... and that is not "ambiguous" either, just no data');
      eq(R.attendance(ctxOf(left), W('xOLD', 'Sam Lee')).matchedBy, 'id', 'match: the old id still finds the old record');
      const s1 = alcDoc({ P1: sec('P1', [{ id: 's1', name: 'Sam Lee' }], day('s1', 'A')) });
      eq(R.attendance(ctxOf(s1), W('xNEW', 'Sam Lee')).matchedBy, 'name', 'match: a sequential id (s1, 124\'s id-less roster) is a name-keyed record');
      // accents, case, spaces, punctuation
      const acc = alcDoc({ P1: sec('P1', [{ id: 'n:josé díaz', name: 'José Díaz' }], day('n:josé díaz', 'A')) });
      eq(R.attendance(ctxOf(acc), W('', 'JOSÉ   DÍAZ')).matchedBy, 'name', 'match: case and spaces do not matter');
      eq(R.attendance(ctxOf(acc), W('', 'Jose Diaz')).matchedBy, null, 'match: accents do (Jose is not José)');
      eq(R.attendance(ctxOf(alcDoc({ P1: sec('P1', [{ id: 'n:o\'neil', name: "O'Neil" }], day('n:o\'neil', 'A')) })), W('', 'ONeil')).matchedBy, null, 'match: punctuation does too');
      eq(R.attendance(ctxOf(alcDoc({ P1: sec('P1', [{ id: 'n:ann marie', name: 'Ann Marie' }], day('n:ann marie', 'A')) })), W('', 'Ann-Marie')).matchedBy, null, 'match: a hyphen is not a space');
      // the preferred name never matches
      eq(R.attendance(ctxOf(o3), { id: 'x1', name: 'Samuel Lee', preferred: 'Sam Lee', rosterName: 'P1' }).matchedBy, null, 'match: the preferred name is never used');
      // duplicate id in a section: ambiguous
      eq(R.attendance(ctxOf(alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'A' }, { id: 'x1', name: 'B' }], day('x1', 'A')) })), W('x1', 'A')).ambiguous, true, 'match: one id on two students is ambiguous');
      // the ambiguous section hides every section
      const mix = alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'Sam Lee' }], day('x1', 'A')), P1b: sec('P1', [{ id: 'n:sam lee', name: 'Sam Lee' }, { id: 'n:sam lee', name: 'Sam Lee' }]) });
      eq(R.attendance(ctxOf(mix), W('x1', 'Sam Lee')).ambiguous, true, 'match: one ambiguous section hides the whole source');
      // two sections of one class that both hold the student: each is its own
      const two2 = alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'Sam Lee' }], day('x1', 'A')), Lunch: sec('P1', [{ id: 'x1', name: 'Sam Lee' }], day('x1', 'T', '2026-12-03')) });
      const tw = R.attendance(ctxOf(two2), W('x1', 'Sam Lee'));
      eq(tw.summary.map(x => x[0]), ['P1: Absent', 'P1: Tardy', 'P1: Excused', 'P1: Days marked', 'Lunch: Absent', 'Lunch: Tardy', 'Lunch: Excused', 'Lunch: Days marked'], 'match: two sections are labelled by section, never added together');
      // 124: same rules
      const mwo = secs => ({ mwt_v1: { v: 1, data: { v: 1, current: '', sections: secs } } });
      const msec = (rosterName, students, cell) => ({ rosterName, students, assignments: [{ id: 'a1', title: 'Quiz', due: '2026-12-01' }], cells: { a1: cell } });
      eq(R.missing(ctxOf(mwo({ P1: msec('P1', [{ id: 's1', name: 'Sam Lee' }], { s1: 'M' }) })), W('x1', 'Sam Lee')).rows, [['Quiz', '2026-12-01', 'P1']], 'missing: an s1 record is found by name');
      eq(R.missing(ctxOf(mwo({ P1: msec('P1', [{ id: 's1', name: 'Sam Lee' }, { id: 's2', name: 'sam lee' }], { s1: 'M' }) })), W('x1', 'Sam Lee')).ambiguous, true, 'missing: two same-name students: ambiguous');
      eq(R.missing(ctxOf(mwo({ P1: msec('P1', [{ id: 'xOLD', name: 'Sam Lee' }], { xOLD: 'M' }) })), W('xNEW', 'Sam Lee')).matchedBy, null, 'missing: a student who left is not the new one with his name');
      eq(R.missing(ctxOf(mwo({ P3: msec('P3', [{ id: 'x1', name: 'Sam Lee' }], { x1: 'M' }) })), W('x1', 'Sam Lee', 'P1')).rows, [['Quiz', '2026-12-01', 'P3']], 'missing: an id match counts in any class\'s section');
      // 068 matching
      const ent = (student, date = '2026-12-01') => ({ id: 'e' + Math.random(), student, date, method: 'Email', reason: 'Other', initials: '', outcome: 'o' });
      const pc = (entries, ids) => ({ pcl_entries_v1: entries, ...(ids ? { pcl_idnames_v1: ids } : {}) });
      eq(R.contacts(ctxOf(pc([ent('Sam Lee')])), W('x1', 'Sam Lee')).matchedBy, 'name', 'contacts: by the normalized name when there is no id map');
      eq(R.contacts(ctxOf(pc([ent('Sam Lee')], { roster: 'P1', ids: { x1: 'Sam Lee' } })), W('x1', 'Sam Lee')).matchedBy, 'id', 'contacts: by the id map when it has the id');
      eq(R.contacts(ctxOf(pc([ent('Samuel Lee')], { roster: 'P1', ids: { x1: 'Samuel Lee' } })), W('x1', 'Sam Lee')).summary[0], ['Contacts', '1 contact'], 'contacts: a rename is followed through pcl_idnames_v1');
      eq(R.contacts(ctxOf(pc([ent('Samuel Lee')], { roster: 'P1', ids: { x1: 'Samuel Lee' } })), W('x1', 'Samuel Lee')).summary[0], ['Contacts', '1 contact'], 'contacts: ... and by the current name');
      eq(R.contacts(ctxOf(pc([ent('Sam Lee')], { roster: 'P1', ids: { x1: 'Samuel Lee' } })), W('x1', 'Sam Lee')).matchedBy, null, 'contacts: the map says the entries are under another name: Sam Lee is not matched (never the old and the new together)');
      eq(R.contacts(ctxOf(pc([ent('Sam Lee')], { roster: 'P1', ids: { x1: 'Sam Lee', x2: 'sam lee' } })), W('x1', 'Sam Lee')).ambiguous, true, 'contacts: two ids with one name in the map: ambiguous');
      // 006's 'Show them anyway' (ctx.showHeld, screen only): the entries under a shared name are shown, by name; nothing is shown without it
      {
        const amb = pc([ent('Sam Lee', '2026-12-02'), ent('Sam Lee', '2026-12-03')], { roster: 'P1', ids: { x1: 'Sam Lee', x2: 'sam lee' } });
        const held = R.contacts(ctxOf(amb), W('x1', 'Sam Lee')), shownAnyway = R.contacts(ctxOf(amb, null, { showHeld: true }), W('x1', 'Sam Lee'));
        eq([held.ambiguous, held.rows.length, held.matchedBy, !!held.heldShown], [true, 0, null, false], 'contacts: a shared name holds the entries back by default');
        eq([shownAnyway.ambiguous, shownAnyway.rows.length, shownAnyway.matchedBy, shownAnyway.heldShown, shownAnyway.total], [true, 2, 'name', true, 2], 'contacts: showHeld shows them, matched by name, still ambiguous');
        ok(!/Only entries tied/.test(shownAnyway.note) && shownAnyway.note !== '', 'contacts: showHeld says the name is shared and does not say the rest are held back');
        eq(R.contacts(ctxOf(amb, null, { showHeld: 'yes' }), W('x1', 'Sam Lee')).rows.length, 0, 'contacts: only the boolean true shows them');
        eq(R.contacts(ctxOf(pc([ent('Sam Lee')]), null, { showHeld: true }), W('x1', 'Sam Lee')).heldShown, undefined, 'contacts: showHeld on an unshared name changes nothing');
        // an entry that carries ANOTHER student's id (124's 'mwt-<date>-<class>-<id>') is never shown, even with showHeld
        const other = pc([{ ...ent('Sam Lee'), id: 'mwt-2026-12-01-P3-x9' }, ent('Sam Lee', '2026-12-04')], { roster: 'P1', ids: { x1: 'Sam Lee', x2: 'sam lee' } });
        eq(R.contacts(ctxOf(other, null, { showHeld: true }), W('x1', 'Sam Lee')).rows.length, 1, 'contacts: showHeld, an entry that carries another student id is still left out');
      }
      eq(R.contacts(ctxOf(pc([ent('Sam Lee')])), { id: 'x1', name: 'Samuel Lee', preferred: 'Sam Lee', rosterName: 'P1' }).matchedBy, null, 'contacts: the preferred name never matches');
      eq(R.contacts(ctxOf(pc([ent('José Díaz')])), W('', 'Jose Diaz')).matchedBy, null, 'contacts: accents matter');
      eq(R.contacts(ctxOf(pc([ent('JOSÉ   DÍAZ')])), W('', 'José Díaz')).matchedBy, 'name', 'contacts: case and spaces do not');
    }

    // ===== 4. dates: text compare, both ends in, the school year =====
    {
      eq(SS.rangeFor('all', TODAY), null, 'rangeFor all: null (everything)');
      eq(SS.rangeFor('30d', '2026-12-25'), { from: '2026-11-26', to: '2026-12-25' }, 'rangeFor 30d: 30 days, today included');
      eq(SS.rangeFor('30d', '2026-03-01'), { from: '2026-01-31', to: '2026-03-01' }, 'rangeFor 30d: across February');
      eq(SS.rangeFor('30d', '2024-03-10'), { from: '2024-02-10', to: '2024-03-10' }, 'rangeFor 30d: across a leap February');
      eq(SS.rangeFor('year', '2026-12-25'), { from: '2026-08-01', to: '2027-07-31' }, 'school year: December is in the year that began in August');
      eq(SS.rangeFor('year', '2027-07-31'), { from: '2026-08-01', to: '2027-07-31' }, 'school year: Jul 31 is the last day of the old year');
      eq(SS.rangeFor('year', '2027-08-01'), { from: '2027-08-01', to: '2028-07-31' }, 'school year: Aug 1 is the first day of the new year');
      eq(SS.rangeFor('year', '2026-01-01'), { from: '2025-08-01', to: '2026-07-31' }, 'school year: January belongs to the year that began the August before');
      eq(SS.rangeFor('year', 'junk'), { error: 'range', from: null, to: null }, 'rangeFor: a bad date is a marked error, not null (null is "all dates")');
      eq(SS.rangeFor('30days', TODAY), { error: 'range', from: null, to: null }, 'rangeFor: an unknown kind is a marked error');
      eq(SS.rangeFor(undefined, TODAY), { error: 'range', from: null, to: null }, 'rangeFor: no kind is a marked error');
      eq(SS.rangeFor('all', 'junk'), null, 'rangeFor: all needs no date');
      ['attendance', 'missing', 'contacts'].forEach(k => ok(/not understood/.test(R[k](ctxOf({}, SS.rangeFor('30d', 'junk')), W('x1', 'S')).note), `${k}: a marked-error range is refused, never read as all dates`));
      const days = {};
      ['2026-07-30', '2026-07-31', '2026-08-01', '2026-08-02', '2027-07-31', '2027-08-01'].forEach(d => { days[d] = { a: { x1: 'A' }, l: {} }; });
      const o = { alc_v1: { v: 1, data: { v: 1, current: 'P1', sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'Sam Lee' }], days } } } } };
      const yr = SS.rangeFor('year', '2026-09-01');
      eq(R.attendance(ctxOf(o, yr), W('x1', 'Sam Lee')).rows.map(r => r[0]), ['2027-07-31', '2026-08-02', '2026-08-01'], 'school year: Jul 31 and Aug 1 each fall on their own side, both ends in');
      eq(R.attendance(ctxOf(o, SS.rangeFor('year', '2026-07-31')), W('x1', 'Sam Lee')).rows.map(r => r[0]), ['2026-07-31', '2026-07-30'].filter(d => d <= '2026-07-31'), 'school year: asked on Jul 31 the year is the old one');
      eq(R.attendance(ctxOf(o, null), W('x1', 'Sam Lee')).rows.length, 6, 'a null range is everything');
      eq(R.attendance(ctxOf(o, {}), W('x1', 'Sam Lee')).rows.length, 6, 'an empty range object is everything (both ends open)');
      eq(R.attendance(ctxOf(o, { from: '2026-08-01' }), W('x1', 'Sam Lee')).rows.length, 4, 'one end missing is open');
      ['2026-8-1', '2026-02-30', 'x', 5, true, [], '2026-08-01T00:00:00Z'].forEach(bad => {
        const r = R.attendance(ctxOf(o, { from: bad, to: null }), W('x1', 'Sam Lee'));
        ok(r.rows.length === 0 && r.summary.length === 0 && /range was not understood/.test(r.note) && r.range === '', `a range end that is not a date (${JSON.stringify(bad)}) gives nothing, not everything`);
      });
      eq(R.attendance(ctxOf(o, 'last week'), W('x1', 'Sam Lee')).rows.length, 0, 'a range that is not an object gives nothing');
      // a day key that is not a real date is ignored; the clock never matters
      const o2 = { alc_v1: { v: 1, data: { sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], days: { '2026-11-31': { a: { x1: 'A' } }, '2026-2-3': { a: { x1: 'A' } }, '2026-12-01': { a: { x1: 'A' } } } } } } } };
      eq(R.attendance(ctxOf(o2), W('x1', 'S')).rows.map(r => r[0]), ['2026-12-01'], 'a day that is not a real date is not counted');
      // 124 range boundary on the due date text
      const mo = { mwt_v1: { v: 1, data: { sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], assignments: [{ id: 'a', title: 'A', due: '2026-08-01' }, { id: 'b', title: 'B', due: '2026-07-31' }], cells: { a: { x1: 'M' }, b: { x1: 'M' } } } } } } };
      eq(R.missing(ctxOf(mo, SS.rangeFor('year', '2026-10-01')), W('x1', 'S')).rows.map(r => r[0]), ['A'], 'missing: due Aug 1 is this school year, Jul 31 is the last');
      // 068 boundary
      const co = { pcl_entries_v1: [{ student: 'S', date: '2026-07-31' }, { student: 'S', date: '2026-08-01' }, { student: 'S', date: '2027-07-31' }, { student: 'S', date: '2027-08-01' }, { student: 'S' }, { student: 'S', date: 'soon' }] };
      eq(R.contacts(ctxOf(co, SS.rangeFor('year', '2026-10-01')), W('', 'S')).summary[0], ['Contacts', '2 contacts'], 'contacts: Aug 1 and Jul 31 are in; Jul 31 of the year before and Aug 1 after are out; undated is out of a range');
      eq(R.contacts(ctxOf(co, null), W('', 'S')).summary[0], ['Contacts', '6 contacts'], 'contacts: with no range every entry counts, dated or not');
    }

    // ===== 5. words =====
    {
      const o = alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'S' }], { ...day('x1', 'A', '2026-12-01'), ...day('x1', 'E', '2026-12-02'), ...day('x1', 'T', '2026-12-03') }) });
      eq(R.attendance(ctxOf(o), W('x1', 'S')).summary, [['Absent', '1 absence'], ['Tardy', '1 tardy'], ['Excused', '1 day excused'], ['Days marked', '3']], 'words: all singular');
      ok(!R.attendance(ctxOf(o), W('x1', 'S')).summary.some(x => /absent|absence/i.test(x[1]) && x[0] === 'Excused'), 'words: excused is not called absent');
      const o2 = alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'S' }], { '2026-12-01': { a: { x1: 'A' } }, '2026-12-02': { a: { x1: 'A' } } }) });
      eq(R.attendance(ctxOf(o2), W('x1', 'S')).summary[0], ['Absent', '2 absences'], 'words: 2 absences');
      eq(R.attendance(ctxOf(alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'S' }], {}) })), W('x1', 'S')).summary[0], ['Absent', '0 absences'], 'words: 0 absences');
      // 120-character outcome cut
      const out = n => ({ pcl_entries_v1: [{ student: 'S', date: '2026-12-01', method: 'Email', reason: 'Other', outcome: n }] });
      const outcome = s => R.contacts(ctxOf(out(s)), W('', 'S')).rows[0][3];
      eq(outcome('a'.repeat(120)), 'a'.repeat(120), 'cut: exactly 120 is kept whole');
      eq(outcome('a'.repeat(121)), 'a'.repeat(120) + '…', 'cut: 121 is cut at 120 plus an ellipsis');
      eq(outcome('a'.repeat(400)), 'a'.repeat(120) + '…', 'cut: 400 (068\'s own limit)');
      const emoji = '\u{1F600}'.repeat(130);
      eq(outcome(emoji), '\u{1F600}'.repeat(120) + '…', 'cut: a surrogate pair is never split');
      const e2 = 'a'.repeat(119) + '\u{1F600}' + 'b';
      eq(outcome(e2), 'a'.repeat(119) + '\u{1F600}' + '…', 'cut: the character at the boundary is whole');
      const fam = 'a'.repeat(119) + '\u{1F468}‍\u{1F469}‍\u{1F467}' + 'zz';
      ok(!/[\uD800-\uDBFF]$|‍…$/.test(outcome(fam).replace(/…$/, '')) && outcome(fam).startsWith('a'.repeat(119) + '\u{1F468}‍\u{1F469}‍\u{1F467}'), 'cut: a joined emoji is not split in the middle');
      eq(outcome('é'.repeat(121)), 'é'.repeat(120) + '…', 'cut: a letter with its accent is one character');
      eq(outcome('line one\n\nline   two'), 'line one line two', 'cut: line breaks and runs of spaces collapse');
      eq(outcome(12345), '', 'outcome: a number is not text');
    }

    // ===== 6. junk never throws, nothing written, no shared reference =====
    {
      const junk = [undefined, null, 0, 1, -1, NaN, Infinity, '', ' ', 'x', '__proto__', 'constructor', 'toString', true, false, [], [1, 2], {}, { a: 1 }, { v: 1, data: null }, { v: 1, data: 5 }, { v: 'x', data: {} }, () => 1, Symbol('s'), 10n, new Date(0), /x/];
      const names = ['__proto__', 'constructor', 'hasOwnProperty', 'toString', 'valueOf', '__defineGetter__', 'prototype'];
      let threw = 0, checked = 0;
      const tryAll = (o, who, range) => {
        ['flags', 'attendance', 'missing', 'contacts'].forEach(k => {
          try { const r = R[k]({ read: key => (Object.prototype.hasOwnProperty.call(o, key) ? o[key] : null), today: TODAY, range }, who); checked++;
            if (!r || typeof r !== 'object' || !Array.isArray(r.summary) || !Array.isArray(r.rows) || typeof r.note !== 'string' || typeof r.ambiguous !== 'boolean') threw++; }
          catch (e) { threw++; console.log('  threw: ' + k + ' ' + String(e).slice(0, 80)); }
        });
        try { SS.collect({ read: key => (Object.prototype.hasOwnProperty.call(o, key) ? o[key] : null), today: TODAY, range }, who); } catch (e) { threw++; }
      };
      const KEYS = ['crh_flags_v1', 'alc_v1', 'mwt_v1', 'pcl_entries_v1', 'pcl_idnames_v1'];
      junk.forEach(j => {
        const o = {}; KEYS.forEach(k => { o[k] = j; });
        tryAll(o, W('x1', 'Sam Lee'), null);
        tryAll({}, j, null); tryAll({}, W(j, j, j), j); tryAll({}, W('x1', 'Sam Lee'), j);
        tryAll({ alc_v1: { sections: j }, mwt_v1: { sections: j }, crh_flags_v1: { flags: j }, pcl_idnames_v1: { ids: j } }, W('x1', 'Sam Lee'), null);
        tryAll({ alc_v1: { sections: { P1: j } }, mwt_v1: { sections: { P1: j } }, pcl_entries_v1: [j, j] }, W('x1', 'Sam Lee'), null);
        tryAll({ alc_v1: { sections: { P1: { rosterName: j, students: j, days: j } } }, mwt_v1: { sections: { P1: { rosterName: 'P1', students: [j, { id: j, name: j }], assignments: [j, { id: j, title: j, due: j }], cells: j } } } }, W('x1', 'Sam Lee'), null);
        tryAll({ alc_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], days: { '2026-12-01': j, '2026-12-02': { a: j }, '2026-12-03': { a: { x1: j } } } } } },
          mwt_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], assignments: [{ id: 'a', title: j, due: j }], cells: { a: j } } } },
          pcl_entries_v1: [{ student: 'S', date: j, method: j, reason: j, outcome: j, followUp: j, followDone: j }] }, W('x1', 'S'), null);
        tryAll({ alc_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], days: {} } } } }, W('x1', 'S'), { from: j, to: j });
        tryAll({}, { id: 'x1', name: 'S', rosterName: 'P1', toString: j }, null);
      });
      names.forEach(n => {
        const o = JSON.parse(`{"alc_v1":{"sections":{"${n}":{"rosterName":"${n}","students":[{"id":"${n}","name":"${n}"}],"days":{"2026-12-01":{"a":{"${n}":"A"}}}}}},"mwt_v1":{"sections":{"${n}":{"rosterName":"${n}","students":[{"id":"${n}","name":"${n}"}],"assignments":[{"id":"${n}","title":"${n}","due":"2026-12-01"}],"cells":{"${n}":{"${n}":"M"}}}}},"crh_flags_v1":{"flags":{"${n}":{"noCall":true}}},"pcl_entries_v1":[{"student":"${n}","date":"2026-12-01","method":"${n}","reason":"${n}","outcome":"${n}"}],"pcl_idnames_v1":{"ids":{"${n}":"${n}"}}}`);
        tryAll(o, W(n, n, n), null);
        tryAll(o, W('x1', n, n), null);
        tryAll(o, W(n, 'Sam', 'P1'), null);
      });
      const boom = { alc_v1: { sections: {} }, mwt_v1: { sections: {} }, pcl_entries_v1: [{ student: 'S' }], crh_flags_v1: { flags: {} } };
      Object.defineProperty(boom.alc_v1, 'sections', { get() { throw new Error('getter'); }, enumerable: true });
      Object.defineProperty(boom.mwt_v1, 'sections', { get() { throw new Error('getter'); }, enumerable: true });
      Object.defineProperty(boom.pcl_entries_v1[0], 'student', { get() { throw new Error('getter'); }, enumerable: true });
      Object.defineProperty(boom.crh_flags_v1, 'flags', { get() { throw new Error('getter'); }, enumerable: true });
      let gt = 0; try { eq(SS.collect({ read: k => boom[k], today: TODAY }, W('x1', 'S')).map(r => r.matchedBy), [null, null, null, null], 'a store with a throwing getter: four empty results'); } catch (e) { gt++; }
      eq(gt, 0, 'a store with a throwing getter does not throw');
      eq(threw, 0, `junk: ${checked} reader calls on junk of every type never threw and always returned a result`);
      // a reader that throws
      const bad = { read: () => { throw new Error('boom'); }, today: TODAY };
      eq(SS.collect(bad, W('x1', 'Sam Lee')).map(r => r.matchedBy), [null, null, null, null], 'a throwing read: four empty results');
      eq(SS.collect(null, W('x1', 'S')).length, 4, 'no context: four results'); eq(SS.collect(undefined, undefined).length, 4, 'nothing at all: four results');
      // __proto__ as a name or id is an ordinary student when its data is there
      const po = JSON.parse('{"alc_v1":{"sections":{"P1":{"rosterName":"P1","students":[{"id":"__proto__","name":"constructor"}],"days":{"2026-12-01":{"a":{"__proto__":"A"}}}}}}}');
      eq(R.attendance(ctxOf(po), W('__proto__', 'x')).summary[0], ['Absent', '1 absence'], '__proto__ as an id is an ordinary id');
      eq(R.attendance(ctxOf(po), W('constructor', 'x')).matchedBy, null, 'constructor as an id finds nothing it should not');
      eq(R.attendance(ctxOf({ alc_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'n:a', name: 'A' }], days: { '2026-12-01': { a: {} } } } } } }), W('toString', 'valueOf')).matchedBy, null, 'toString/valueOf never match through the prototype');
      ok(!('polluted' in {}), 'no prototype pollution');
      // never writes: a deep-frozen store, in strict mode, must read fine and stay equal
      const frozen = deepFreeze(clone({ ...alcDoc({ P1: sec('P1', [{ id: 'x1', name: 'Sam' }], day('x1', 'A')) }), crh_flags_v1: { flags: { x1: { absent: TODAY } } }, pcl_entries_v1: [{ student: 'Sam', date: '2026-12-01', method: 'Email', reason: 'Other', outcome: 'o', followUp: '2026-12-02' }], pcl_idnames_v1: { ids: { x1: 'Sam' } },
        mwt_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'Sam' }], assignments: [{ id: 'a', title: 'T', due: '2026-12-01' }], cells: { a: { x1: 'M' } } } } } }));
      const before = JSON.stringify(frozen);
      const fctx = { read: k => (Object.prototype.hasOwnProperty.call(frozen, k) ? frozen[k] : null), today: TODAY };   // hands out the real object: no copy
      let wrote = 0; try { SS.collect(fctx, W('x1', 'Sam')); } catch (e) { wrote++; }
      eq(wrote, 0, 'never writes: a deep-frozen store is read without a throw'); eq(JSON.stringify(frozen), before, 'never writes: the store is unchanged');
      // no reference kept: change what came back, ask again, get the same
      const first = SS.collect(fctx, W('x1', 'Sam')), snap1 = JSON.stringify(first);
      first.forEach(r => { r.summary.push(['x', 'y']); r.rows.push(['z']); if (r.summary[0]) r.summary[0][1] = 'changed'; r.note = 'changed'; });
      eq(JSON.stringify(SS.collect(fctx, W('x1', 'Sam'))), snap1, 'no shared reference: changing a result changes nothing for the next');
      const live = { alc_v1: { sections: { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'Sam' }], days: { '2026-12-01': { a: { x1: 'A' } } } } } } };
      const lr = R.attendance({ read: k => live[k] || null, today: TODAY }, W('x1', 'Sam'));
      live.alc_v1.sections.P1.days['2026-12-01'].a.x1 = 'P'; live.alc_v1.sections.P1.students[0].name = 'CHANGED';
      eq(lr.summary[0], ['Absent', '1 absence'], 'no reference kept: a later change to the store does not change a result already returned');
      const sw = W('x1', 'Sam'); const w1 = JSON.stringify(sw); R.attendance(fctx, sw); eq(JSON.stringify(sw), w1, 'who is not changed');
    }

    // ===== 7. big stores under 50 ms =====
    {
      const rnd = rngOf(7), secs = {}, ms = {}, ents = [];
      for (let s = 0; s < 6; s++) {
        const students = Array.from({ length: 35 }, (_, i) => ({ id: `p${s}i${i}`, name: `Student ${s}-${i}` }));
        const days = {}; let d = '2026-06-01';
        for (let n = 0; n < 200; n++) { d = isoAdd(d, 1); days[d] = { a: Object.fromEntries(students.map(st => [st.id, 'PATE'[Math.floor(rnd() * 4)]])), l: {} }; }
        secs['P' + s] = { rosterName: 'P' + s, students, days };
        ms['P' + s] = { rosterName: 'P' + s, students, assignments: Array.from({ length: 60 }, (_, i) => ({ id: 'a' + i, title: 'Item ' + i, due: isoAdd('2026-08-15', i) })), cells: Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['a' + i, Object.fromEntries(students.map(st => [st.id, 'MLE'[Math.floor(rnd() * 3)]]))])) };
        students.forEach(st => { for (let k = 0; k < 4; k++) ents.push({ student: st.name, date: isoAdd('2026-09-01', Math.floor(rnd() * 100)), method: 'Email', reason: 'Other', outcome: 'o'.repeat(400) }); });
      }
      const big = { alc_v1: { v: 1, data: { sections: secs } }, mwt_v1: { v: 1, data: { sections: ms } }, pcl_entries_v1: ents, crh_flags_v1: { flags: {} } };
      const bctx = { read: k => (Object.prototype.hasOwnProperty.call(big, k) ? big[k] : null), today: TODAY, range: SS.rangeFor('year', TODAY) };
      SS.collect(bctx, W('p5i34', 'Student 5-34', 'P5'));   // warm up
      let worst = 0;
      for (let i = 0; i < 20; i++) { const t = process.hrtime.bigint(); SS.collect(bctx, W('p5i34', 'Student 5-34', 'P5')); worst = Math.max(worst, Number(process.hrtime.bigint() - t) / 1e6); }
      ok(worst < 50, `a big store (6 sections of 35 students, 200 days, 60 assignments, 840 contacts) reads in under 50 ms (worst of 20: ${worst.toFixed(1)} ms)`);
      const nameOnly = Object.fromEntries(Object.entries(secs).map(([k, v]) => [k, { ...v, students: v.students.map(s => ({ id: 'n:' + s.name.toLowerCase(), name: s.name })) }]));
      let worst2 = 0;
      for (let i = 0; i < 20; i++) { const t = process.hrtime.bigint(); R.attendance({ ...bctx, read: k => (k === 'alc_v1' ? { sections: nameOnly } : null) }, W('', 'Student 5-34', 'P5')); worst2 = Math.max(worst2, Number(process.hrtime.bigint() - t) / 1e6); }
      ok(worst2 < 50, `the name path on a big store is under 50 ms (${worst2.toFixed(1)} ms)`);
    }

    // ===== 8. 2,000 random class sets against an independent oracle =====
    {
      const NAMES = ['Sam Lee', 'sam lee', ' Sam   Lee ', 'SAM LEE', 'José Díaz', 'Jose Diaz', "O'Neil Pat", 'ONeil Pat', 'Ann-Marie', 'Ann Marie', 'Mia Chen', 'Pat Kim', 'Zed Quill', 'İ Kim', 'Sam Lee Jr'];
      const IDS = ['x1', 'x2', 'x3', 'x4', 'xOLD', 's1', 's2', 's12', 's1234567', 'n:sam lee', 'n:mia chen', 'n:pat kim', 'n:', '', 'n:zed quill', 'a1', 'S1'];
      const ROSTERS = ['P1', 'P1', 'P1', 'P2', 'P 3', ''];
      const stats = { id: 0, name: 0, none: 0, ambiguous: 0, cases: 0 };
      for (let n = 0; n < 2000; n++) {
        const rnd = rngOf(1000 + n), pick = a => a[Math.floor(rnd() * a.length)];
        const nsec = Math.floor(rnd() * 5), secsA = {}, secsM = {};
        const tag = (i, j) => `2026-1${1 + (i % 2)}-${String(1 + ((j * 3 + i) % 28)).padStart(2, '0')}`;
        for (let i = 0; i < nsec; i++) {
          const students = Array.from({ length: Math.floor(rnd() * 6) }, () => ({ id: pick(IDS), name: pick(NAMES) }));
          const days = {}, cells = {};
          for (let j = 0; j < 5; j++) { const d = tag(i, j); days[d] = { a: {}, l: {} }; students.forEach(s => { if (rnd() < 0.7) days[d].a[s.id] = pick(['P', 'A', 'T', 'E']); }); }
          const asg = Array.from({ length: 3 }, (_, k) => ({ id: 'a' + k, title: 'T' + k, due: rnd() < 0.2 ? '' : tag(i, k) }));
          asg.forEach(a => { cells[a.id] = {}; students.forEach(s => { if (rnd() < 0.6) cells[a.id][s.id] = pick(['M', 'L', 'E']); }); });
          const rosterName = pick(ROSTERS);
          secsA['S' + i] = { rosterName, students, days }; secsM['S' + i] = { rosterName, students, assignments: asg, cells };
        }
        const who = W(pick(IDS.concat(['x1', 'x2', 'x1', 'x2', ''])), pick(NAMES), rnd() < 0.8 ? 'P1' : pick(ROSTERS));
        const range = pick([null, null, { from: '2026-11-10', to: '2026-12-10' }, { from: '2026-12-01', to: null }, { from: null, to: '2026-11-15' }, { from: '2026-11-01', to: '2026-11-01' }]);
        const o = { alc_v1: { v: 1, data: { v: 1, current: '', sections: secsA } }, mwt_v1: { v: 1, data: { v: 1, current: '', sections: secsM } } };
        const got = { a: R.attendance(ctxOf(o, range), who), m: R.missing(ctxOf(o, range), who) };

        // ---- the oracle: the rules as a decision table, written apart from the module ----
        const nk = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
        const realIdOf = id => !(id === '' || id.startsWith('n:') || /^s[0-9]{1,6}$/.test(id));
        const decide = sc => {   // -> ['id'|'name'|'none'|'ambiguous', sid]
          const sameId = who.id === '' ? [] : sc.students.filter(s => s.id === who.id);
          if (sameId.length >= 2) return ['ambiguous'];
          if (sameId.length === 1) return ['id', who.id];
          const same = sc.students.filter(s => nk(s.name) === nk(who.name));
          if (same.length === 0) return ['none'];
          if (sc.rosterName !== who.rosterName) return ['found'];
          if (same.length >= 2) return ['ambiguous'];
          if (same[0].id === '') return ['found'];
          if (who.id !== '' && realIdOf(same[0].id)) return ['found'];
          return ['name', same[0].id];
        };
        const inR = d => d !== '' && (!range || ((range.from === null || d >= range.from) && (range.to === null || d <= range.to)));
        const hits = [], names = Object.keys(secsA);
        let amb = false;
        names.forEach(k => { const d = decide(secsA[k]); if (d[0] === 'ambiguous') amb = true; else if (d[0] === 'id' || d[0] === 'name') hits.push([k, d]); });
        if (amb) { const keep = hits.filter(h => h[1][0] === 'id'); hits.length = 0; keep.forEach(h => hits.push(h)); }
        stats.cases++;
        if (!hits.length) { amb ? stats.ambiguous++ : stats.none++; ok(got.a.ambiguous === amb && got.a.matchedBy === null && got.a.rows.length === 0 && got.a.summary.length === 0, `oracle #${n}: attendance none/ambiguous`); }
        else {
          hits.some(h => h[1][0] === 'id') ? stats.id++ : stats.name++;
          ok(got.a.ambiguous === amb, `oracle #${n}: attendance ambiguous flag with something shown`);
          let want = [];
          const counts = {};
          hits.forEach(([k, d]) => {
            const c = { A: 0, T: 0, E: 0, N: 0 }; counts[k] = c;
            Object.keys(secsA[k].days).sort().forEach(date => {
              const mk = secsA[k].days[date].a[d[1]];
              if (mk === undefined || !inR(date)) return;
              c.N++; if (mk !== 'P') { c[mk]++; want.push([date, { A: 'Absent', T: 'Tardy', E: 'Excused' }[mk], k]); }
            });
          });
          want.sort((x, y) => (x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0));
          want = want.slice(0, 10);
          ok(JSON.stringify(got.a.rows) === JSON.stringify(want), `oracle #${n}: attendance rows (got ${JSON.stringify(got.a.rows)}, want ${JSON.stringify(want)})`);
          const totalA = hits.reduce((t, [k]) => t + counts[k].A, 0);
          ok(hits.length > 1 || got.a.summary[0][1] === `${counts[hits[0][0]].A} ${counts[hits[0][0]].A === 1 ? 'absence' : 'absences'}`, `oracle #${n}: attendance absences`);
          ok(got.a.matchedBy === (hits.every(h => h[1][0] === 'id') ? 'id' : 'name'), `oracle #${n}: attendance matchedBy`);
          if (hits.length === 1) ok(got.a.summary[3][1] === String(counts[hits[0][0]].N), `oracle #${n}: days marked`);
          void totalA;
        }
        // missing
        const mh = [], mnames = Object.keys(secsM); let mamb = false;
        mnames.forEach(k => { const d = decide(secsM[k]); if (d[0] === 'ambiguous') mamb = true; else if (d[0] === 'id' || d[0] === 'name') mh.push([k, d]); });
        if (mamb) { const keep = mh.filter(h => h[1][0] === 'id'); mh.length = 0; keep.forEach(h => mh.push(h)); }
        if (!mh.length) ok(got.m.ambiguous === mamb && got.m.matchedBy === null && got.m.rows.length === 0 && got.m.summary.length === 0, `oracle #${n}: missing none/ambiguous`);
        else {
          ok(got.m.ambiguous === mamb, `oracle #${n}: missing ambiguous flag with something shown`);
          const want = [], sums = [];
          mh.forEach(([k, d]) => {
            let miss = 0, late = 0, here = 0;
            secsM[k].assignments.forEach(a => {
              if (a.due === '' || inR(a.due)) here++;
              const mk = secsM[k].cells[a.id][d[1]];
              if (mk === 'M' && (a.due === '' || inR(a.due))) { miss++; want.push([a.title, a.due || 'No due date', k]); }
              else if (mk === 'L' && (a.due === '' ? !range : inR(a.due))) late++;
            });
            sums.push([miss, late, here]);
          });
          want.sort((x, y) => { const dx = x[1] === 'No due date' ? '9999' : x[1], dy = y[1] === 'No due date' ? '9999' : y[1]; return dx < dy ? -1 : dx > dy ? 1 : x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
          ok(JSON.stringify(got.m.rows) === JSON.stringify(want), `oracle #${n}: missing rows`);
          const w0 = mh.length === 1 && sums[0][2] === 0 ? [] : mh.length === 1 ? [['Missing', `${sums[0][0]} ${sums[0][0] === 1 ? 'assignment' : 'assignments'}`], ['Turned in late', `${sums[0][1]} ${sums[0][1] === 1 ? 'assignment' : 'assignments'}`]] : null;
          ok(!w0 || JSON.stringify(got.m.summary) === JSON.stringify(w0), `oracle #${n}: missing summary`);
        }
      }
      ok(stats.id > 100 && stats.name > 100 && stats.none > 100 && stats.ambiguous > 50, `the random sets cover every outcome (${JSON.stringify(stats)})`);
    }

    // ===== 9. 2,000 random worlds with a ground truth: a mark tagged with another child must never be shown =====
    {
      let shown = 0, hidden = 0, wrong = 0, worlds = 0, ghosts = 0;
      const FIRST = ['Sam', 'Ana', 'José', 'Jose', 'Mia', 'Pat'], LAST = ['Lee', 'Ruiz', 'Díaz', 'Kim'];
      const dateOf = k => isoAdd('2025-01-01', k);
      for (let n = 0; n < 2000; n++) {
        const rnd = rngOf(50000 + n), pick = a => a[Math.floor(rnd() * a.length)];
        const rosters = ['P1', 'P2', 'P3'], hasIds = rnd() < 0.8;
        const kids = Array.from({ length: 4 + Math.floor(rnd() * 12) }, (_, i) => ({ k: i, id: 'sid' + i + 'z' + Math.floor(rnd() * 1e6), name: `${pick(FIRST)} ${pick(LAST)}`, roster: pick(rosters) }));
        const count = nm => kids.filter(c => SS.normName(c.name) === SS.normName(nm)).length;
        let T = pick(kids);
        if (!hasIds) T = kids.find(c => count(c.name) === 1) || null;
        if (!T) continue;
        if (hasIds && rnd() < 0.3) { kids.push({ k: 100 + n % 20, id: 'ghost' + n, name: T.name, roster: T.roster, ghost: true }); ghosts++; }   // a student who left, same name
        const who = { id: hasIds ? T.id : '', name: (rnd() < 0.3 ? ' ' : '') + T.name.toUpperCase().slice(0, 1) + T.name.slice(1) + (rnd() < 0.3 ? '  ' : ''), rosterName: T.roster };
        const alcS = {}, mwS = {}, ents = [];
        rosters.forEach((r, ri) => {
          const rosterName = rnd() < 0.1 ? '' : r;
          const students = [], present = [];
          kids.forEach(c => {
            if (c.roster !== r && rnd() > 0.1) return;
            if (rnd() < 0.1) return;
            const uniq = count(c.name) === 1;
            if (!hasIds && !uniq) return;               // an id-less roster cannot hold two of a name
            const how = !hasIds || (uniq && rnd() < 0.15) ? 'name' : (rnd() < 0.15 ? 'old' : 'real');
            const sid = how === 'name' ? 'n:' + SS.normName(c.name) : c.id;
            students.push({ id: sid, name: how === 'old' ? c.name.replace(/^\S+/, 'Old') : (rnd() < 0.2 ? c.name.toUpperCase() : c.name) });
            present.push(c);
          });
          const days = { '2024-12-31': { a: {}, l: {} } }, asg = [], cells = {};
          students.forEach((s, i) => {
            days['2024-12-31'].a[s.id] = 'P';
            const d = dateOf(present[i].k); days[d] = { a: { [s.id]: 'A' }, l: {} };
            asg.push({ id: 'a' + present[i].k, title: 'for ' + present[i].k, due: d });
            cells['a' + present[i].k] = { [s.id]: 'M' };
          });
          alcS['S' + ri] = { rosterName, students, days };
          mwS['S' + ri] = { rosterName, students, assignments: asg, cells };
        });
        kids.forEach(c => { if (!c.ghost && count(c.name) === 1 && rnd() < 0.8) ents.push({ student: c.name, date: dateOf(c.k), method: 'Email', reason: 'Other', outcome: 'for ' + c.k }); });
        const o = { alc_v1: { v: 1, data: { sections: alcS } }, mwt_v1: { v: 1, data: { sections: mwS } }, pcl_entries_v1: ents };
        if (rnd() < 0.5) o.pcl_idnames_v1 = { roster: T.roster, ids: Object.fromEntries(kids.filter(c => c.roster === T.roster && !c.ghost).map(c => [c.id, c.name])) };
        worlds++;
        const a = R.attendance(ctxOf(o), who), m = R.missing(ctxOf(o), who), c = R.contacts(ctxOf(o), who);
        const badA = a.rows.some(r => r[0] !== dateOf(T.k)), badM = m.rows.some(r => r[0] !== 'for ' + T.k), badC = c.rows.some(r => r[3] !== 'for ' + T.k);
        if (badA || badM || badC) { wrong++; console.log(`  FAIL world #${n}: another child's data was shown ${JSON.stringify({ who, badA, badM, badC })}`); }
        if (a.rows.length || m.rows.length || c.rows.length) shown++; else hidden++;
      }
      eq(wrong, 0, `${worlds} random worlds with a ground truth (${ghosts} with a student who left and a new one of the same name): no row ever carried another child's tag`);
      ok(worlds > 1500 && shown > 500 && hidden > 50, `the worlds cover both showing and hiding (${worlds} worlds, ${shown} shown, ${hidden} hidden)`);
    }

    // ===== 9b. fix pass 1: contacts are never another child's; a record that exists is never "no data"; 123's 200 days =====
    {
      const rosterDocs = (np, cr) => ({ np_rosters: np, crh_students_v1: { version: 1, rosters: cr } });
      const rec = (id, name) => ({ id, name, preferred: '', say: '' });
      const ent = (student, outcome, id, date = '2026-12-01') => ({ ...(id ? { id } : {}), student, date, method: 'Email', reason: 'Other', initials: '', outcome });
      const C = (o, who = W('x1', 'Sam Lee'), range = null) => R.contacts(ctxOf(o, range), who);
      const clashNote = 'Also on P3: the contact log keeps names only, so these entries cannot be told apart.';
      // 1. another roster holds the name under another id
      let o = { pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'], P3: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }) };
      let c = C(o);
      eq([c.ambiguous, c.matchedBy, c.rows, c.summary, c.note], [true, null, [], [], clashNote], 'contacts: the name is also on another class under another id: ambiguous, no rows, the note names the class only');
      ok(!/x3|x1|Sam/.test(c.note), 'contacts: the note holds no other child\'s data');
      eq(C(o, W('x3', 'Sam Lee', 'P3')).note, 'Also on P1: the contact log keeps names only, so these entries cannot be told apart.', 'contacts: and from the other Sam\'s side');
      // the same id in two rosters (moved, handoff copy) is no clash
      o = { pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'], 'P1 (2)': ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, 'P1 (2)': { students: [rec('x1', 'Sam Lee')] } }) };
      eq([C(o).ambiguous, C(o).rows.length], [false, 1], 'contacts: the same id in another roster is the same student, no clash');
      // no id in another roster (np_rosters only): a clash; in his own roster: not
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], np_rosters: { P1: ['Sam Lee'], P3: ['Sam Lee'] } }).ambiguous, true, 'contacts: a roster with the name and no id is a clash');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], np_rosters: { P1: ['Sam Lee'] } }).ambiguous, false, 'contacts: his own roster with no id record is not');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], np_rosters: { P1: ['Sam Lee'] } }, W('', 'Sam Lee')).rows.length, 1, 'contacts: no id asked, his own roster is not a clash');
      // an orphan record (a student who left) with the name and another id
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')], orphans: [rec('xOLD', 'Sam Lee')] } }) }).ambiguous, true, 'contacts: a student who left (an orphan record under another id) is a clash');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')], orphans: [rec('x1', 'Sam Lee')] } }) }).ambiguous, false, 'contacts: an orphan with his own id is not');
      // one child in two rosters under two ids cannot be told from two children
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'], Adv: ['sam  LEE'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, Adv: { students: [rec('x9', 'sam  LEE')] } }) }).note, 'Also on Adv: the contact log keeps names only, so these entries cannot be told apart.', 'contacts: one child on two rosters under two ids is ambiguous too');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'], P2: ['Sam Lee'], P3: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P2: { students: [rec('x2', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }) }).note, 'Also on P2 and P3: the contact log keeps names only, so these entries cannot be told apart.', 'contacts: two other classes are both named');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'], P3: ['Sam Lee', 'Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }) }).ambiguous, true, 'contacts: still ambiguous with a double entry');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'a')], ...rosterDocs({ P1: ['Sam Lee'], P3: ['Mia Chen'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Mia Chen')] } }) }).ambiguous, false, 'contacts: another class with other names is no clash');
      // the renamed student: the mapped name is the key, and the clash is checked on it
      eq(C({ pcl_entries_v1: [ent('Samuel Lee', 'a')], pcl_idnames_v1: { roster: 'P1', ids: { x1: 'Samuel Lee' } }, ...rosterDocs({ P1: ['Sam Lee'], P3: ['Samuel Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Samuel Lee')] } }) }).note, 'Also on P3: the contact log keeps names only, so these entries cannot be told apart.', 'contacts: the clash is checked on the mapped (old) name');
      // 124's own entry ids carry a student id: 'mwt-<date>-<class>-<sid>'
      const mw = (sid, cls = 'P1') => `mwt-2026-12-10-${cls}-${sid}`;
      o = { pcl_entries_v1: [ent('Sam Lee', 'mine', mw('x1')), ent('Sam Lee', 'other', mw('x3')), ent('Sam Lee', 'plain'), ent('Sam Lee', 'name-keyed id', mw('s1'))] };
      c = C(o);
      eq([c.summary[0], c.rows.map(r => r[3]).sort()], [['Contacts', '3 contacts'], ['mine', 'name-keyed id', 'plain']], 'contacts: an entry whose own id carries ANOTHER real student id is left out and not counted; a name-keyed id (s1) proves nothing');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'other', mw('x3'))] }).matchedBy, null, 'contacts: with only another child\'s entry there is nothing for this student');
      o = { pcl_entries_v1: [ent('Sam Lee', 'mine', mw('x1')), ent('Sam Lee', 'plain'), ent('Sam Lee', 'other', mw('x3'))], ...rosterDocs({ P1: ['Sam Lee'], P3: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }) };
      c = C(o);
      eq([c.ambiguous, c.matchedBy, c.rows.map(r => r[3]), c.summary[0]], [true, 'id', ['mine'], ['Contacts', '1 contact']], 'contacts: the same id proves this child: shown even when the name is ambiguous, the plain entry held back');
      ok(/Only entries tied to this student by id are shown; the rest are held back\./.test(c.note) && c.note.startsWith(clashNote), 'contacts: and the note says the rest is held back');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'm', mw('x1', 'Block A-B')), ent('Sam Lee', 'o', mw('x3', 'Block A-B'))] }).rows.map(r => r[3]), ['m'], 'contacts: a class name with a hyphen does not confuse the id (the student id follows the last hyphen)');
      c = C({ pcl_entries_v1: [ent('Somebody Else', 'm', mw('x1'))] });
      eq([c.rows, c.total, c.note], [[], 0, '1 contact entry made for this student now carries a different name, so it is held back.'], 'contacts: an entry whose id is this student\'s but whose name is not (068\'s Edit keeps the id) is not shown, not counted, and the note names no one');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'x', 'mwt-notadate-P1-x3'), ent('Sam Lee', 'y', 'att-2026-12-01-sam-lee'), ent('Sam Lee', 'z', 5)] }).rows.length, 3, 'contacts: an id that is not 124\'s form proves nothing');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'f')].map(e => ({ ...e, followUp: '2026-12-25' })) }).followUpsDue, 1, 'contacts: a follow-up due TODAY counts (on or before today)');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'f', mw('x3'))].map(e => ({ ...e, followUp: '2026-12-20' })) }).followUpsDue, null, 'contacts: another child\'s follow-up is not this one\'s');
      eq(C({ pcl_entries_v1: [ent('Sam Lee', 'f'), ent('Sam Lee', 'g')], pcl_idnames_v1: { ids: { x1: 'Sam Lee', x2: 'Sam Lee' } } }).note, 'Two students on the contact list share this name, so the entries under it cannot be told apart.', 'contacts: two ids with one name in the map say so, without a class');

      // 2. a record that exists is never "no data"
      const alcDoc2 = secs => ({ alc_v1: { v: 1, data: { v: 1, current: '', sections: secs } } });
      const sec2 = (rosterName, students, days = {}) => ({ rosterName, students, days });
      const d1 = (id, mark = 'A', d = '2026-12-02') => ({ [d]: { a: { [id]: mark }, l: {} } });
      let a = R.attendance(ctxOf(alcDoc2({ Old: sec2('Old name', [{ id: 'x1', name: 'Sam Lee' }], d1('x1')) })), W('x1', 'Sam Lee', 'New name'));
      eq([a.matchedBy, a.summary[0], a.rows], ['id', ['Absent', '1 absence'], [['2026-12-02', 'Absent', 'Old']]], 'a roster renamed in 006: the id still finds the section, labelled by its own name');
      a = R.attendance(ctxOf(alcDoc2({ P1: sec2('P1', [{ id: 'x1', name: 'Sam Lee' }], d1('x1')), P2: sec2('P2', [{ id: 'x1', name: 'Sam Lee' }], d1('x1', 'T', '2026-12-03')) })), W('x1', 'Sam Lee', 'P2'));
      eq([a.summary[0][0], a.summary[4][0], a.rows.map(r => r[2])], ['P1: Absent', 'P2: Absent', ['P2', 'P1']], 'a child moved with the id kept: both sections, each labelled');
      // found but not accepted: the roster made again with new ids
      a = R.attendance(ctxOf(alcDoc2({ P1: sec2('P1', [{ id: 'xOLD', name: 'Sam Lee' }], d1('xOLD')) })), W('xNEW', 'Sam Lee', 'P1'));
      eq([a.matchedBy, a.ambiguous, a.summary, a.rows, a.note], [null, false, [], [], 'A record under this name was found in P1 but could not be matched to this student.'], 'a roster made again (an old id for the name): no rows, no zero counts, a note; not "two with the same name"');
      a = R.attendance(ctxOf(alcDoc2({ Typed: sec2('', [{ id: 'n:sam lee', name: 'Sam Lee' }], d1('n:sam lee')) })), W('x1', 'Sam Lee', 'P1'));
      eq([a.summary, a.note], [[], 'A record under this name was found in Typed but could not be matched to this student.'], 'a typed name in a section with no class: found, not matched, said');
      a = R.attendance(ctxOf(alcDoc2({ P3: sec2('P3', [{ id: 'x3', name: 'Sam Lee' }], d1('x3')), P3b: sec2('P3', [{ id: 'x3', name: 'Sam Lee' }]) })), W('x1', 'Sam Lee', 'P1'));
      eq(a.note, 'A record under this name was found in P3 and P3b but could not be matched to this student.', 'a section of another class: found, named, listed');
      const m1 = R.missing(ctxOf({ mwt_v1: { v: 1, data: { sections: { P1: { rosterName: 'P1', students: [{ id: 'xOLD', name: 'Sam Lee' }], assignments: [{ id: 'a1', title: 'Q', due: '2026-12-01' }], cells: { a1: { xOLD: 'M' } } } } } } }), W('xNEW', 'Sam Lee', 'P1'));
      eq([m1.summary, m1.rows, m1.note], [[], [], 'A record under this name was found in P1 but could not be matched to this student.'], 'missing: the same');
      a = R.attendance(ctxOf(alcDoc2({ P1: sec2('P1', [{ id: 'x1', name: 'Sam Lee' }], d1('x1')), P3: sec2('P3', [{ id: 'x3', name: 'Sam Lee' }], d1('x3')) })), W('x1', 'Sam Lee', 'P1'));
      eq([a.summary[0], a.note], [['Absent', '1 absence'], 'A record under this name was found in P3 but could not be matched to this student.'], 'a match and a found-elsewhere: shown, and the other is said');
      // ambiguous: names the section; the id matches of other sections still shown
      const sections3 = alcDoc2({ P1: sec2('P1', [{ id: 'x1', name: 'Sam Lee' }], d1('x1')), Lunch: sec2('P1', [{ id: 'n:sam lee', name: 'Sam Lee' }, { id: 'n:sam lee ', name: 'sam lee' }], d1('n:sam lee')), Fri: sec2('P1', [{ id: 'n:sam lee', name: 'Sam Lee' }], d1('n:sam lee', 'T')) });
      a = R.attendance(ctxOf(sections3), W('x1', 'Sam Lee', 'P1'));
      eq([a.ambiguous, a.matchedBy, a.summary[0], a.rows.map(r => r[2])], [true, 'id', ['Absent', '1 absence'], ['P1']], 'one section ambiguous: the id-matched section is still shown, the name-only one is held back');
      eq(a.note, 'More than one student could be this one in Lunch, so that section is held back from Attendance.', 'the note names the section that is held back');
      a = R.attendance(ctxOf(alcDoc2({ A: sec2('P1', [{ id: 'n:a', name: 'Sam Lee' }, { id: 'n:b', name: 'Sam Lee' }]), B: sec2('P1', [{ id: 'n:a', name: 'Sam Lee' }, { id: 'n:b', name: 'Sam Lee' }]) })), W('', 'Sam Lee', 'P1'));
      eq([a.ambiguous, a.summary, a.note], [true, [], 'More than one student could be this one in A and B, so those sections are held back from Attendance.'], 'two sections held back: both named');
      // a name-only match is held back when another roster or an orphan holds the name under another id
      const nameOnly = { ...alcDoc2({ P1: sec2('P1', [{ id: 'n:sam lee', name: 'Sam Lee' }], d1('n:sam lee')) }) };
      a = R.attendance(ctxOf({ ...nameOnly, ...rosterDocs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')], orphans: [rec('xOLD', 'Sam Lee')] } }) }), W('x1', 'Sam Lee', 'P1'));
      eq([a.ambiguous, a.rows, a.note], [true, [], 'Another student with this name is on P1, so records kept under the name alone in P1 are held back from Attendance.'], 'a student who left and was replaced by one of the same name: name-only marks are not shown');
      eq(R.attendance(ctxOf({ ...nameOnly, ...rosterDocs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] } }) }), W('x1', 'Sam Lee', 'P1')).matchedBy, 'name', 'name-only marks are still shown when no one else holds the name');
      eq(R.attendance(ctxOf({ ...nameOnly, ...rosterDocs({ P1: ['Sam Lee'], P3: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }) }), W('x1', 'Sam Lee', 'P1')).ambiguous, true, 'name-only marks are held back when another class has a Sam Lee');
      const idHit = { ...alcDoc2({ P1: sec2('P1', [{ id: 'x1', name: 'Sam Lee' }], d1('x1')) }), ...rosterDocs({ P1: ['Sam Lee'], P3: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }) };
      eq(R.attendance(ctxOf(idHit), W('x1', 'Sam Lee', 'P1')).matchedBy, 'id', 'marks tied by id are shown whoever else holds the name');

      // 3. 123 keeps 200 days
      const key = fs.readFileSync(path.join(SITE, 'Tools', '123-attendance-lunch-count.html'), 'utf8').match(/var KEEP_DAYS = (\d+);/);
      const pr = read('Tools/attendance-lunch-count/alc-core.js').match(/keepDays === undefined \? (\d+) : keepDays/);
      const mine = src.match(/var ALC_KEEP_DAYS = (\d+);/);
      ok(key && pr && mine && key[1] === mine[1] && pr[1] === mine[1], `the 200 days are 123's own number (page ${key && key[1]}, alc-core ${pr && pr[1]}, module ${mine && mine[1]})`);
      const keep = +mine[1], cutoff = isoAdd(TODAY, -keep);
      const old = { ...alcDoc2({ P1: sec2('P1', [{ id: 'x1', name: 'Sam Lee' }], { ...d1('x1', 'A', cutoff), ...d1('x1', 'A', isoAdd(cutoff, -3)), ...d1('x1', 'T', isoAdd(cutoff, 5)) }) }) };
      a = R.attendance(ctxOf(old), W('x1', 'Sam Lee', 'P1'));
      eq([a.summary[0], a.summary[1], a.range, a.note], [['Absent', '1 absence'], ['Tardy', '1 tardy'], `From ${cutoff} on`, `Attendance is kept for the last ${keep} days: counts start on ${cutoff}.`], 'a full store and a range from before the oldest day kept: counts start on the cutoff, said in the note and in the range words');
      a = R.attendance(ctxOf(old, { from: '2026-01-01', to: '2027-07-31' }), W('x1', 'Sam Lee', 'P1'));
      eq([a.range, a.note.startsWith('Attendance is kept')], [`From ${cutoff} to 2027-07-31`, true], 'a range that starts before the cutoff: the range words agree with the note');
      eq(R.attendance(ctxOf(old, SS.rangeFor('year', TODAY)), W('x1', 'Sam Lee', 'P1')).note, '', 'this school year starts after the cutoff: no note');
      a = R.attendance(ctxOf(old, { from: isoAdd(cutoff, 1), to: null }), W('x1', 'Sam Lee', 'P1'));
      eq([a.note, a.range], ['', `From ${isoAdd(cutoff, 1)} on`], 'a range that starts after the cutoff has no note');
      a = R.attendance(ctxOf(alcDoc2({ P1: sec2('P1', [{ id: 'x1', name: 'Sam Lee' }], d1('x1', 'A', '2026-12-01')) })), W('x1', 'Sam Lee', 'P1'));
      eq([a.note, a.range], ['', 'All dates'], 'a store that does not reach back to the limit has no note and says all dates');

      // 4. for part (b)
      const f = R.flags(ctxOf({}), W('x1', 'S'));
      eq([f.teacherOnly, R.attendance(ctxOf({}), W('x1', 'S')).teacherOnly, R.contacts(ctxOf({}), W('x1', 'S')).teacherOnly], [true, false, false], 'flags are marked for the teacher only (not for a family\'s sheet)');
      eq([R.attendance(ctxOf({}), me).columns, R.missing(ctxOf({}), me).columns, R.contacts(ctxOf({}), me).columns, f.columns], [['Date', 'Mark', 'Section'], ['Assignment', 'Due', 'Section'], ['Date', 'Method', 'Reason', 'Outcome'], []], 'columns name the rows\' cells');
      const big = alcDoc2({ P1: sec2('P1', [{ id: 'x1', name: 'S' }], Object.fromEntries(Array.from({ length: 15 }, (_, i) => [isoAdd('2026-12-01', i), { a: { x1: 'A' } }]))) });
      a = R.attendance(ctxOf(big), W('x1', 'S', 'P1'));
      eq([a.rows.length, a.total], [10, 15], 'attendance: a total beside the capped rows');
      c = R.contacts(ctxOf({ pcl_entries_v1: Array.from({ length: 8 }, (_, i) => ent('S', 'o' + i, '', isoAdd('2026-12-01', i))) }), W('', 'S'));
      eq([c.rows.length, c.total], [5, 8], 'contacts: a total beside the capped rows');
      eq(R.missing(ctxOf(mwo2({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], assignments: [{ id: 'a', title: 'A', due: '' }, { id: 'b', title: 'B', due: '2026-12-02' }, { id: 'c', title: 'C', due: '2026-10-01' }], cells: { a: { x1: 'L' }, b: { x1: 'M' }, c: { x1: 'L' } } } }), SS.rangeFor('30d', TODAY)), W('x1', 'S', 'P1')).summary, [['Missing', '1 assignment'], ['Turned in late', '0 assignments']], 'missing: an undated late item is not counted under a range (the dated late one is out of it too)');
      eq(R.missing(ctxOf(mwo2({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], assignments: [{ id: 'a', title: 'A', due: '' }, { id: 'c', title: 'C', due: '2026-10-01' }], cells: { a: { x1: 'L' }, c: { x1: 'L' } } } }), null), W('x1', 'S', 'P1')).summary[1], ['Turned in late', '2 assignments'], 'missing: with all dates, the undated late item is counted');
      eq(R.missing(ctxOf(mwo2({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], assignments: [{ id: 'a', title: 'A', due: '' }], cells: { a: { x1: 'M' } } } }), SS.rangeFor('30d', TODAY)), W('x1', 'S', 'P1')).rows, [['A', 'No due date', 'P1']], 'missing: an undated missing item stays under any range and says no due date');
      // 5. fix pass 1: a class with no assignment in the dates is a gap, not '0 assignments'; heldCount; sectionCount
      const NOA = 'No assignments are entered for this class.';
      const sx = (assign, cells) => ({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], assignments: assign, cells } });
      a = R.missing(ctxOf(mwo2(sx([], {})), null), W('x1', 'S', 'P1'));
      eq([a.summary, a.note, a.heldCount, a.sectionCount], [[], NOA, 0, 1], 'missing: a class with no assignment at all says so, no "0 assignments"');
      a = R.missing(ctxOf(mwo2(sx([{ id: 'c', title: 'C', due: '2026-10-01' }], { c: { x1: 'M' } })), SS.rangeFor('30d', TODAY)), W('x1', 'S', 'P1'));
      eq([a.summary, a.note], [[], NOA], 'missing: none of its assignments falls in the dates: the same gap');
      a = R.missing(ctxOf(mwo2(sx([{ id: 'c', title: 'C', due: '2026-12-10' }], {})), SS.rangeFor('30d', TODAY)), W('x1', 'S', 'P1'));
      eq([a.summary, a.note], [[['Missing', '0 assignments'], ['Turned in late', '0 assignments']], ''], 'missing: one assignment in the dates and nothing missing is a real zero');
      a = R.missing(ctxOf(mwo2({ P1: sx([{ id: 'c', title: 'C', due: '2026-12-10' }], { c: { x1: 'M' } }).P1, P2: { rosterName: 'P2', students: [{ id: 'x1', name: 'S' }], assignments: [], cells: {} } }), null), W('x1', 'S', 'P1'));
      eq([a.summary, a.sectionCount, a.note], [[['P1: Missing', '1 assignment'], ['P1: Turned in late', '0 assignments'], ['P2: Missing', 'No assignments entered']], 2, ''], 'missing: of two classes the empty one says so, the other is counted');
      a = R.missing(ctxOf(mwo2({ P1: sx([{ id: 'c', title: 'C', due: '2026-12-10' }], { c: { x1: 'M' } }).P1 }), null), W('x1', 'S', 'P1'));
      eq(a.heldCount, 0, 'missing: nothing held back is heldCount 0');
      const two = { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], days: {} }, P2: { rosterName: 'P2', students: [{ id: 'x1', name: 'S' }], days: {} } };
      two.P1.days['2026-12-01'] = { a: { x1: 'A' } }; two.P2.days['2026-12-02'] = { a: { x1: 'T' } };
      a = R.attendance(ctxOf(alcDoc2(two), null), W('x1', 'S', 'P1'));
      eq([a.sectionCount, a.heldCount], [2, 0], 'attendance: two sections by id: sectionCount 2, nothing held back');
      // an id match with every mark shown, and another student of the same name in another class: nothing of this child's is held back
      const nm = { np_rosters: { P1: ['S Quin'], P2: ['S Quin'] }, crh_students_v1: { version: 1, rosters: { P1: { students: [{ id: 'x1', name: 'S Quin' }], orphans: [] }, P2: { students: [{ id: 'y9', name: 'S Quin' }], orphans: [] } } } };
      a = R.attendance(ctxOf({ ...alcDoc2({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S Quin' }], days: { '2026-12-01': { a: { x1: 'A' } } } }, P2: { rosterName: 'P2', students: [{ id: 'y9', name: 'S Quin' }], days: { '2026-12-01': { a: { y9: 'A' } } } } }), ...nm }), W('x1', 'S Quin', 'P1'));
      eq([a.heldCount, a.summary[0]], [1, ['Absent', '1 absence']], 'attendance: tied by id, a namesake in another class is held (no guessing whose): its mark is not counted and the line is raised');
      eq(a.keptNote, '1 mark for a S Quin is kept under P2 and is not counted here.', 'attendance: the teacher is told where the held mark is kept');
      // an id section shown and a section held back as AMBIGUOUS (two of the name there), nothing 'found': attendance still counts it
      a = R.attendance(ctxOf(alcDoc2({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'Q Lee' }], days: { '2026-12-01': { a: { x1: 'A' } } } }, P2: { rosterName: 'P2', students: [{ id: 'y1', name: 'Q Lee' }, { id: 'y2', name: 'Q Lee' }], days: { '2026-12-02': { a: { y1: 'A', y2: 'T' } } } } })), W('x1', 'Q Lee', 'P1'));
      eq([a.heldCount, a.sectionCount, a.summary[0]], [1, 1, ['Absent', '1 absence']], 'attendance: an id section is shown and a held-back ambiguous section is counted without any section being "found"');
      eq(a.keptNote, '2 marks for a Q Lee are kept under P2 and are not counted here.', 'attendance: both held marks are said');
      // two held sections are two; one outside the dates is none; an undated missing item is held under any range
      const two2 = (dA, dB) => alcDoc2({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'Q Lee' }], days: { '2026-12-01': { a: { x1: 'A' } } } }, P2: { rosterName: 'P2', students: [{ id: 'y1', name: 'Q Lee' }], days: { [dA]: { a: { y1: 'A' } } } }, P3: { rosterName: 'P3', students: [{ id: 'y2', name: 'Q Lee' }], days: { [dB]: { a: { y2: 'A' } } } } });
      eq(R.attendance(ctxOf(two2('2026-12-02', '2026-12-03'), SS.rangeFor('30d', TODAY)), W('x1', 'Q Lee', 'P1')).heldCount, 2, 'attendance: two sections that hold his name under other ids are two held');
      eq(R.attendance(ctxOf(two2('2026-12-02', '2026-03-03'), SS.rangeFor('30d', TODAY)), W('x1', 'Q Lee', 'P1')).heldCount, 1, 'attendance: a held mark outside the dates holds nothing');
      eq(R.attendance(ctxOf(two2('2026-03-02', '2026-03-03'), SS.rangeFor('30d', TODAY)), W('x1', 'Q Lee', 'P1')).heldCount, 0, 'attendance: both outside the dates: quiet');
      const mq = (due) => mwo2({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'Q Lee' }], assignments: [{ id: 'a', title: 'A', due: '2026-12-02' }], cells: { a: { x1: 'M' } } }, P2: { rosterName: 'P2', students: [{ id: 'y1', name: 'Q Lee' }], assignments: [{ id: 'b', title: 'B', due }], cells: { b: { y1: 'M' } } } });
      eq(['', '2026-03-01', '2026-12-05'].map(d => R.missing(ctxOf(mq(d), SS.rangeFor('30d', TODAY)), W('x1', 'Q Lee', 'P1')).heldCount), [1, 0, 1], 'missing: a held item with no due date counts under any range, one due outside the dates does not, one inside does');
      // contacts under a shared name: one in the dates is held, one outside is not
      const pcq = (d) => ({ pcl_entries_v1: [ent('Q Lee', 'said x', '', d)], np_rosters: { P1: ['Q Lee'], P2: ['Q Lee'] }, crh_students_v1: { version: 1, rosters: { P1: { students: [{ id: 'x1', name: 'Q Lee' }], orphans: [] }, P2: { students: [{ id: 'y9', name: 'Q Lee' }], orphans: [] } } } });
      eq(['2026-12-01', '2026-03-01'].map(d => R.contacts(ctxOf(pcq(d), SS.rangeFor('30d', TODAY)), W('x1', 'Q Lee', 'P1')).heldCount), [1, 0], 'contacts: a held entry in the dates counts, one outside does not');
      eq(R.contacts(ctxOf({ ...pcq('2026-12-01'), pcl_entries_v1: [] }, SS.rangeFor('30d', TODAY)), W('x1', 'Q Lee', 'P1')).noteTeacherOnly, true, 'contacts: the clash note names a class: teacher only');
      // contacts: entries under the name only, name shared: held back and counted; with none, nothing is held
      const pc = (rows) => ({ pcl_entries_v1: rows, np_rosters: { P1: ['S Quin'], P2: ['S Quin'] }, crh_students_v1: nm.crh_students_v1 });
      c = R.contacts(ctxOf(pc([ent('S Quin', 'said x', '', '2026-12-01')])), W('x1', 'S Quin', 'P1'));
      eq([c.ambiguous, c.heldCount], [true, 1], 'contacts: an entry under a shared name is held back and counted');
      c = R.contacts(ctxOf(pc([ent('Other Kid', 'x', '', '2026-12-01')])), W('x1', 'S Quin', 'P1'));
      eq([c.ambiguous, c.heldCount, c.rows.length], [true, 0, 0], 'contacts: a shared name with no entry holds nothing back');
      c = R.contacts(ctxOf(pc([ent('S Quin', 'said x', '', '2026-12-01')]), null, { showHeld: true }), W('x1', 'S Quin', 'P1'));
      eq([c.heldShown, c.heldCount, c.rows.length], [true, 0, 1], 'contacts: shown anyway, nothing is left held back');
      function mwo2(secs) { return { mwt_v1: { v: 1, data: { v: 1, current: '', sections: secs } } }; }
    }

    // ===== 9c. fix pass 2 =====
    {
      const rec = (id, name) => ({ id, name, preferred: '', say: '' });
      const docs = (np, cr) => ({ np_rosters: np, crh_students_v1: { version: 1, rosters: cr } });
      const ent = (student, outcome, id, date = '2026-12-01') => ({ ...(id ? { id } : {}), student, date, method: 'Email', reason: 'Other', initials: '', outcome });
      const C = (o, who = W('x1', 'Sam Lee')) => R.contacts(ctxOf(o), who);
      const mw = (sid, cls = 'P1') => `mwt-2026-12-10-${cls}-${sid}`;
      const world2 = docs({ P1: ['Sam Lee', 'Ana Ruiz'] }, { P1: { students: [rec('x1', 'Sam Lee'), rec('x2', 'Ana Ruiz')] } });
      // 1. 068's Edit changes the student and keeps the id
      let c = C({ ...world2, pcl_entries_v1: [ent('Ana Ruiz', 'talked about home', mw('x1'))] });
      eq([c.rows, c.total, c.summary, c.note, c.ambiguous], [[], 0, [], '1 contact entry made for this student now carries a different name, so it is held back.', false], 'edit: an entry made for Sam and edited to Ana is not on Sam\'s page, not counted, and the note names no one');
      ok(!/Ana|home/.test(c.note), 'edit: no other child\'s name or text in the note');
      c = C({ ...world2, pcl_entries_v1: [ent('Ana Ruiz', 'talked about home', mw('x1'))] }, W('x2', 'Ana Ruiz'));
      eq([c.rows.map(r => r[3]), c.matchedBy], [['talked about home'], 'name'], 'edit: on Ana\'s page it is judged by the name like any entry (the id\'s owner is named Sam, so the entry was edited)');
      c = C({ ...world2, pcl_entries_v1: [ent('Ana Ruiz', 'a', mw('x1')), ent('Ana Ruiz', 'b', mw('x1'))] });
      eq(c.note, '2 contact entries made for this student now carry a different name, so they are held back.', 'edit: plural');
      eq(C({ ...world2, pcl_entries_v1: [ent('Ana Ruiz', 'a', mw('x1')), ent('Sam Lee', 'fine', mw('x1'))] }).rows.map(r => r[3]), ['fine'], 'edit: the others of the same child still show');
      c = C({ pcl_entries_v1: [ent('Ana Ruiz', 'a', mw('x1'))] }, W('x2', 'Ana Ruiz'));
      eq([c.rows, c.note], [[], 'A record under this name was found in Family contacts but could not be matched to this student.'], 'edit: with no roster data to say whose id it is, the name alone cannot decide: held back and said');
      // 2. a class made again, no 068 map, 124's entry with the old id
      c = C({ ...docs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] } }), pcl_entries_v1: [ent('Sam Lee', 'old', mw('xOLD'))] });
      eq([c.matchedBy, c.ambiguous, c.rows, c.summary, c.note], [null, false, [], [], 'A record under this name was found in Family contacts but could not be matched to this student.'], 'remade: same name, another real id, nobody else of that name: the found note, not "no data"');
      eq(C({ ...docs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] } }), pcl_entries_v1: [ent('Sam Lee', 'old', mw('xOLD')), ent('Sam Lee', 'typed')] }).rows.map(r => r[3]), ['typed'], 'remade: a typed entry still shows, the old-id one does not');
      eq(C({ ...docs({ P1: ['Sam Lee'], P3: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }), pcl_entries_v1: [ent('Sam Lee', 'old', mw('xOLD'))] }).note, 'Also on P3: the contact log keeps names only, so these entries cannot be told apart.', 'remade: another class of that name: the clash note instead, said once');
      // 4. the map's stale id is not a second student
      const mapDoc = { pcl_idnames_v1: { roster: 'P1', ids: { xOLD: 'Sam Lee' } } };
      c = C({ ...world2, ...mapDoc, pcl_entries_v1: [ent('Sam Lee', 'c')] });
      eq([c.ambiguous, c.note], [false, 'A record under this name was found in Family contacts but could not be matched to this student.'], 'remade with a map: one child with an old id is not "two students"');
      c = C({ ...docs({ P1: ['Sam Lee'], P2: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P2: { students: [rec('x2', 'Sam Lee')] } }), pcl_idnames_v1: { roster: 'P1', ids: { x2: 'Sam Lee' } }, pcl_entries_v1: [ent('Sam Lee', 'c')] });
      ok(c.ambiguous, 'a second LIVE id with the name in the map is still ambiguous');
      eq(C({ pcl_idnames_v1: { ids: { x2: 'Sam Lee' } }, pcl_entries_v1: [ent('Sam Lee', 'c')] }).note, 'Two students on the contact list share this name, so the entries under it cannot be told apart.', 'with no roster data the map\'s second id counts as a second student');
      // 3. two live students of one name: the other Sam's record is not "could not be matched"
      const alc3 = secs => ({ alc_v1: { v: 1, data: { v: 1, sections: secs } } });
      const sec3 = (rosterName, students, days = {}) => ({ rosterName, students, days });
      const two = docs({ P1: ['Sam Lee'], P5: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P5: { students: [rec('x5', 'Sam Lee')] } });
      let a = R.attendance(ctxOf({ ...two, ...alc3({ P1: sec3('P1', [{ id: 'x1', name: 'Sam Lee' }]), P5: sec3('P5', [{ id: 'x5', name: 'Sam Lee' }], { '2026-12-01': { a: { x5: 'A' } } }) }) }), W('x1', 'Sam Lee', 'P1'));
      eq([a.note, a.rows, a.noteTeacherOnly], ['Another student entry with this name is in P5; it is not counted here.', [], true], 'two live Sams: P1\'s page calls P5\'s record another student\'s, for the teacher only');
      a = R.attendance(ctxOf({ ...docs({ P1: ['Sam Lee'], P5: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P5: { students: [rec('x9', 'Sam Lee')] } }), ...alc3({ P1: sec3('P1', [{ id: 'x1', name: 'Sam Lee' }]), P5: sec3('P5', [{ id: 'xGONE', name: 'Sam Lee' }]) }) }), W('x1', 'Sam Lee', 'P1'));
      eq(a.note, 'A record under this name was found in P5 but could not be matched to this student.', 'an id no roster knows (a class made again): still said');
      const lone = R.attendance(ctxOf({ ...docs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] } }), ...alc3({ P1: sec3('P1', [{ id: 'x1', name: 'Sam Lee' }], { '2026-12-01': { a: { x1: 'A' } } }) }) }), W('x1', 'Sam Lee', 'P1'));
      eq([lone.note, lone.rows.length, lone.noteTeacherOnly], ['', 1, false], 'one Sam: no note, and nothing flagged for the teacher only');
      // the third check: an entry logged from the B-day copy of the class; a same-name child who left another class
      {
        const many = ['Ann A', 'Ben B', 'Cal C', 'Dee D', 'Eve E', 'Fay F'], stu = p => [rec(p + 's', 'Sam Lee'), ...many.map((n, i) => rec(p + i, n))], all = ['Sam Lee', ...many];
        const ab = docs({ A: all, B: all }, { A: { students: stu('a') }, B: { students: stu('b') } });
        const e = [ent('Sam Lee', 'from B', mw('bs')), ent('Sam Lee', 'typed')];
        eq(['A', 'B'].map(r => { const c = R.contacts(ctxOf({ ...ab, pcl_entries_v1: e }), W(r === 'A' ? 'as' : 'bs', 'Sam Lee', r)); return [c.total, c.note, c.ambiguous]; }), [[2, '', false], [2, '', false]], 'A/B copies: an entry logged from either copy is on the child\'s page from both');
        const two5 = { ...ab, ...docs({ A: all, P5: ['Sam Lee', 'Zed Z'] }, { A: { students: stu('a') }, P5: { students: [rec('p5s', 'Sam Lee')] } }) };
        eq(R.contacts(ctxOf({ ...two5, pcl_entries_v1: [e[0], ent('Sam Lee', 'of P5', mw('p5s'))] }), W('as', 'Sam Lee', 'A')).total, 0, 'the same id shortcut never takes a class that is not a copy');
        const gone = docs({ P1: ['Sam Lee', 'Q R'], P5: ['T U'] }, { P1: { students: [rec('x1', 'Sam Lee'), rec('x2', 'Q R')] }, P5: { students: [rec('x6', 'T U')], orphans: [rec('x5', 'Sam Lee')] } });
        const c = R.contacts(ctxOf({ ...gone, pcl_entries_v1: [ent('Sam Lee', 'about P5 Sam')] }), W('x1', 'Sam Lee', 'P1'));
        eq([c.ambiguous, c.rows, /P5/.test(c.note)], [true, [], true], 'a same-name child who left P5 (his record is kept): the entries under the name are still held back');
      }
      // 5. notes that name a class are flagged for the teacher only
      eq([C({ ...docs({ P1: ['Sam Lee'], P3: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, P3: { students: [rec('x3', 'Sam Lee')] } }), pcl_entries_v1: [ent('Sam Lee', 'a')] }).noteTeacherOnly, C({ ...world2, pcl_entries_v1: [ent('Ana Ruiz', 'a', mw('x1'))] }).noteTeacherOnly, C({}).noteTeacherOnly], [true, false, false], 'a note naming another class is teacherOnly; the edited-entry note and an empty one are not');
      a = R.attendance(ctxOf({ ...alc3({ Typed: sec3('', [{ id: 'n:sam lee', name: 'Sam Lee' }], { '2026-12-01': { a: { 'n:sam lee': 'A' } } }) }) }), W('x1', 'Sam Lee', 'P1'));
      eq([a.noteTeacherOnly, R.attendance(ctxOf({}), W('x1', 'S')).noteTeacherOnly], [true, false], 'the found note names a section: teacherOnly');
      // 6. a range that ends before what 123 keeps
      const oldDays = alc3({ P1: sec3('P1', [{ id: 'x1', name: 'S' }], { '2026-06-10': { a: { x1: 'A' } }, '2026-12-01': { a: { x1: 'A' } } }) });
      a = R.attendance(ctxOf(oldDays, { from: '2026-06-01', to: '2026-06-05' }), W('x1', 'S', 'P1'));
      eq([a.summary, a.rows, a.range, a.note, a.matchedBy], [[], [], 'From 2026-06-01 to 2026-06-05', 'No attendance is kept for these dates: 123 keeps the last 200 days, from 2026-06-08.', 'id'], 'a range wholly before the cutoff: no zeros, words that are not backwards');
      a = R.attendance(ctxOf(oldDays, { from: '2026-06-01', to: '2026-06-08' }), W('x1', 'S', 'P1'));
      eq(a.summary.length > 0, true, 'a range that ends ON the cutoff day still reads');
      // 7. a class deleted in the Name Picker (np_rosters) is not a clash; one that is only in the records is
      eq(C({ ...docs({ P1: ['Sam Lee'] }, { P1: { students: [rec('x1', 'Sam Lee')] }, Old9: { students: [rec('x9', 'Sam Lee')] } }), pcl_entries_v1: [ent('Sam Lee', 'a')] }).ambiguous, false, 'a class gone from np_rosters but still in the records is not a clash');
      eq(C({ crh_students_v1: { version: 1, rosters: { P1: { students: [rec('x1', 'Sam Lee')] }, Old9: { students: [rec('x9', 'Sam Lee')] } } }, pcl_entries_v1: [ent('Sam Lee', 'a')] }).ambiguous, true, 'with no np_rosters to say which classes exist, the records are all there is');

      // copies of a class (the Operator\'s rule: 5 shared names and 80% of the larger one)
      const names = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i}`);
      const rost = (map) => { const np = {}, cr = {}; Object.entries(map).forEach(([r, l]) => { np[r] = l; cr[r] = { students: l.map(n => rec(`${r}:${n}`, n)) }; }); return docs(np, cr); };
      const held = (map, r, name) => R.contacts(ctxOf({ ...rost(map), pcl_entries_v1: [ent(name, 'c')] }), W(`${r}:${name}`, name, r)).ambiguous;
      const A100 = names('k', 100);
      eq(held({ A: A100, B: A100 }, 'A', 'k5'), false, 'copies: two identical classes hold the same children');
      eq(held({ A: A100, B: A100.slice(0, 80).concat(names('b', 20)) }, 'A', 'k5'), false, 'copies: 80% of the larger is a copy');
      eq(held({ A: A100, B: A100.slice(0, 79).concat(names('b', 21)) }, 'A', 'k5'), true, 'copies: 79% is not');
      eq(held({ A: A100, B: A100.slice(0, 80) }, 'A', 'k5'), false, 'copies: a smaller class that is all inside the larger: 80 of 100 is a copy');
      eq(held({ A: A100, B: A100.slice(0, 79) }, 'A', 'k5'), true, 'copies: 79 of 100 is not');
      eq(held({ A: names('k', 5), B: names('k', 5) }, 'A', 'k1'), false, 'copies: 5 shared names is enough');
      eq(held({ A: names('k', 4), B: names('k', 4) }, 'A', 'k1'), true, 'copies: 4 shared names is not');
      eq(held({ A: names('k', 6), B: names('k', 5) }, 'A', 'k1'), false, 'copies: 5 of 6 is 83%');
      eq(held({ A: names('k', 7), B: names('k', 5) }, 'A', 'k1'), true, 'copies: 5 of 7 is 71%');
      // not chained: A~B and B~C but A is not C
      const AA = names('a', 20), BB = AA.slice(0, 16).concat(['m1', 'm2', 'm3', 'm4']), CC = BB.slice(4).concat(names('c', 4));
      eq(held({ A: AA, B: BB }, 'A', 'a1'), false, 'chain: A~B');
      eq(held({ A: AA, B: BB, C: CC }, 'B', 'm1'), false, 'chain: B~C, a name in B and C');
      eq(held({ A: AA, B: BB, C: CC }, 'A', 'a10'), true, 'chain: C is a copy of B but not of A (12 of 20): the copy relation is not chained, so a name A shares with C is a clash for A');
      eq(held({ A: AA, B: BB, C: CC.concat(['a2']) }, 'A', 'a2'), true, 'chain: a name that only C (not a copy of A) holds as well is still a clash for A');
      // a name twice within one class stays a clash
      eq(held({ A: A100, B: A100.concat(['k5']) }, 'A', 'k5'), true, 'copies: a name that stands twice in one of them stays a clash');
      eq(held({ A: A100.concat(['k5']), B: A100 }, 'A', 'k5'), true, 'copies: ... also in the asking class');
      // a copy with one new child of a name another class has
      const D = names('d', 10).concat(['zed']);
      eq(held({ A: A100, B: A100.concat(['zed']), D }, 'B', 'zed'), true, 'copies: the new child of a name another class (not a copy) has is a clash');
      eq(held({ A: A100, B: A100.concat(['zed']), D }, 'B', 'k7'), false, 'copies: the others are not');
      // an advisory drawn from several classes is not a copy
      const adv = ['P1', 'P2', 'P3', 'P4', 'P5'].map(r => [r, names(r + 'n', 28)]);
      const map5 = Object.fromEntries(adv); map5.Advisory = adv.flatMap(([, l]) => l.slice(0, 5));
      eq(held(map5, 'P1', 'P1n2'), true, 'an advisory of 5 from each of 5 classes is not a copy: still held back');
      eq(held(map5, 'P1', 'P1n20'), false, 'and a child who is in one class only is free');
      // counting what is held back, as the teacher would see it
      const cnt = map => { const heldKids = new Set(), kids = new Set(); Object.entries(map).forEach(([r, l]) => l.forEach(x => { kids.add(x); if (held(map, r, x)) heldKids.add(x); })); return [heldKids.size, kids.size]; };
      const cl5 = Object.fromEntries([1, 2, 3, 4, 5].map(k => ['P' + k, names('K' + k + 'n', 28)]));
      eq(cnt(cl5), [0, 140], 'held back: 5 different classes of 28: 0 of 140');
      eq(cnt({ ...Object.fromEntries(Object.entries(cl5).map(([r, l]) => ['A ' + r, l])), ...Object.fromEntries(Object.entries(cl5).map(([r, l]) => ['B ' + r, l])) })[0], 0, 'held back: A/B copies of 5 classes: 0 (it was every child)');
      eq(cnt({ ...cl5, 'P1 copy': cl5.P1 })[0], 0, 'held back: one duplicated class: 0 (it was 28)');
      eq(cnt({ ...cl5, Advisory: Object.values(cl5).flatMap(l => l.slice(0, 5)) })[0], 25, 'held back: an advisory of 25 drawn from 5 classes: 25 (the ones in it)');
      // a copy: the other class\'s sections of the same child are this child's
      a = R.attendance(ctxOf({ ...rost({ A: A100, B: A100 }), ...alc3({ A: sec3('A', [{ id: 'A:k5', name: 'k5' }], { '2026-12-01': { a: { 'A:k5': 'A' } } }), B: sec3('B', [{ id: 'B:k5', name: 'k5' }], { '2026-12-02': { a: { 'B:k5': 'T' } } }) }) }), W('A:k5', 'k5', 'A'));
      eq([a.matchedBy, a.note, a.rows.map(r => r[2] + r[1])], ['id', '', ['BTardy', 'AAbsent']], 'a copy class\'s section of the same child is shown, labelled, and says nothing');
    }

    // ===== 9d. fix pass 2: NO GUESSING WHOSE THEY ARE. Random worlds with the truth known: whenever a record under this
    //       child's name (or id), in the dates, is not in the numbers the sheet shows, heldCount is above 0. No exception list. =====
    {
      let worlds = 0, gaps = 0, raised = 0, quiet = 0;
      const NAMES = ['Tom Ek', 'Ana Ruiz', 'Mia Kim', 'Pat Lee', 'Sam Diaz', 'Kai Oduya', 'Lena Voss', 'Omar Haddad', 'Priya Nair', 'Wes Ito'];
      const dayOf = k => isoAdd(TODAY, -k);
      for (let n = 0; n < 3000; n++) {
        const rnd = rngOf(90000 + n), pick = a => a[Math.floor(rnd() * a.length)];
        const classes = ['P1', 'P2', 'P3'].slice(0, 2 + Math.floor(rnd() * 2));
        let idc = 0;
        const roster = {};   // class -> [{id,name}]
        classes.forEach(c => { roster[c] = NAMES.filter(() => rnd() < 0.6).map(nm => ({ id: 'k' + (idc++) + 'q' + Math.floor(rnd() * 1e5), name: nm })); });
        const T0 = classes.map(c => roster[c].find(k => k.name === 'Tom Ek')).find(Boolean);
        if (!T0) continue;
        const Tc = classes.find(c => roster[c].includes(T0));
        const secs = []; // { name, rosterName, students }
        classes.forEach(c => secs.push({ name: 'S-' + c, rosterName: c, students: roster[c].map(k => ({ id: k.id, name: k.name })) }));
        const extra = Math.floor(rnd() * 3);
        for (let e = 0; e < extra; e++) {
          const kind = pick(['copy', 'orphan', 'namesake', 'typed', 'merged']), c = pick(classes);
          if (kind === 'copy') secs.push({ name: c + ' (copy)', rosterName: c + ' (copy)', students: roster[c].map(k => ({ id: 'c' + k.id, name: k.name })) });
          else if (kind === 'orphan') secs.push({ name: 'old-' + c, rosterName: c, students: [{ id: 'o' + idc++, name: 'Tom Ek' }] });
          else if (kind === 'namesake') secs.push({ name: 'ns-' + e, rosterName: 'X' + e, students: [{ id: 'z' + idc++, name: 'Tom Ek' }] });
          else if (kind === 'typed') secs.push({ name: 'typed-' + e, rosterName: '', students: [{ id: 'n:tom ek', name: 'Tom Ek' }] });
          else secs.push({ name: 'merged-' + e, rosterName: Tc, students: [{ id: 'm' + idc++, name: 'Tom Ek' }, { id: 'm' + idc++, name: 'Ana Ruiz' }] });
        }
        const days = {}, cells = {}, ents = [];
        const alcS = {}, mwS = {};
        secs.forEach(sc => {
          const d = {}, asg = [], cl = {};
          sc.students.forEach(st => {
            for (let j = 0; j < Math.floor(rnd() * 4); j++) { const dt = dayOf(Math.floor(rnd() * 70)); (d[dt] = d[dt] || { a: {}, l: {} }).a[st.id] = pick(['P', 'A', 'T', 'E']); }
            for (let j = 0; j < Math.floor(rnd() * 3); j++) { const id = 'as' + asg.length; asg.push({ id, title: 'w' + asg.length, due: dayOf(Math.floor(rnd() * 70)) }); (cl[id] = cl[id] || {})[st.id] = pick(['M', 'L', 'E']); }
          });
          alcS[sc.name] = { rosterName: sc.rosterName, students: sc.students, days: d };
          mwS[sc.name] = { rosterName: sc.rosterName, students: sc.students, assignments: asg, cells: cl };
        });
        for (let j = 0; j < Math.floor(rnd() * 4); j++) ents.push({ student: pick(['Tom Ek', 'tom  ek', 'Ana Ruiz']), date: dayOf(Math.floor(rnd() * 70)), method: 'Email', reason: 'Other', outcome: 'x' + j, ...(rnd() < 0.4 ? { id: 'mwt-2026-12-01-' + Tc + '-' + pick([T0.id, 'z1', 'c' + T0.id]) } : {}) });
        const o = { alc_v1: { v: 1, data: { sections: alcS } }, mwt_v1: { v: 1, data: { sections: mwS } }, pcl_entries_v1: ents };
        if (rnd() < 0.7) { o.np_rosters = Object.fromEntries(classes.map(c => [c, roster[c].map(k => k.name)])); o.crh_students_v1 = { version: 1, rosters: Object.fromEntries(classes.map(c => [c, { students: roster[c].map(k => ({ id: k.id, name: k.name })), orphans: [] }])) }; }
        const kind = pick(['all', '30d', 'all']), rg = kind === 'all' ? null : SS.rangeFor('30d', TODAY);
        const who = { id: T0.id, name: 'Tom Ek', rosterName: Tc };
        worlds++;
        const inR = d => !rg || (d >= rg.from && d <= rg.to);
        // attendance: every mark of anyone named Tom Ek or holding his id, in the dates
        let truthA = 0, truthM = 0, truthC = 0;
        secs.forEach(sc => sc.students.forEach(st => {
          if (!(st.name === 'Tom Ek' || st.id === T0.id)) return;
          Object.keys(alcS[sc.name].days).forEach(dt => { if (inR(dt) && alcS[sc.name].days[dt].a[st.id]) truthA++; });
          mwS[sc.name].assignments.forEach(a => { const v = (mwS[sc.name].cells[a.id] || {})[st.id]; if ((v === 'M' || v === 'L') && inR(a.due)) truthM++; });
        }));
        ents.forEach(e => { if (SS.normName(e.student) === 'tom ek' && inR(e.date)) truthC++; });
        const a = R.attendance(ctxOf(o, rg), who), m = R.missing(ctxOf(o, rg), who), c = R.contacts(ctxOf(o, rg), who);
        const shownA = a.summary.filter(p => /Days marked$/.test(p[0])).reduce((x, p) => x + Number(p[1]), 0);
        const shownM = m.summary.filter(p => /Missing$|Turned in late$/.test(p[0])).reduce((x, p) => x + (parseInt(p[1], 10) || 0), 0);
        const shownC = c.summary.filter(p => p[0] === 'Contacts').reduce((x, p) => x + parseInt(p[1], 10), 0);
        const chk = (kindName, truth, shown, res) => {
          if (res.heldCount === 0 && shown !== truth) { gaps++; console.log(`  FAIL world #${n} ${kindName}: ${truth} records of the child's name in the dates, ${shown} shown, heldCount 0`); }
          if (res.heldCount > 0) raised++; else quiet++;
        };
        chk('attendance', truthA, shownA, a); chk('missing', truthM, shownM, m); chk('contacts', truthC, shownC, c);
      }
      eq(gaps, 0, `${worlds} random worlds: no record of this child's name in the dates is left out of the sheet without heldCount above 0 (${raised} raised, ${quiet} quiet)`);
      ok(worlds > 2000 && raised > 1000 && quiet > 1000, `the worlds cover both the raised and the quiet line (${worlds} worlds, ${raised} raised, ${quiet} quiet)`);
    }

    // ===== 10. attention() is exactly what it was =====
    {
      const oc = {}; oc.globalThis = oc; vm.createContext(oc);
      vm.runInContext(read('_shared/student-flags.js'), oc); vm.runInContext(OLD, oc);
      const OLDSS = oc.StudentSnapshot;
      const nc = {}; nc.globalThis = nc; vm.createContext(nc); vm.runInContext(read('_shared/student-flags.js'), nc); vm.runInContext(src, nc);
      const NEW = nc.StudentSnapshot;
      let same = 0, differ = 0, nonzero = 0;
      for (let n = 0; n < 500; n++) {
        const rnd = rngOf(900000 + n), pick = a => a[Math.floor(rnd() * a.length)], T = '2026-12-15';
        const maybe = (v, p = 0.85) => (rnd() < p ? v : pick([null, 5, 'junk', [], {}]));
        const ids = ['a', 'b', 'c', 'd'];
        const store = {};
        if (rnd() < 0.9) store.crh_flags_v1 = maybe({ version: 1, flags: Object.fromEntries(ids.filter(() => rnd() < 0.6).map(i => [i, { ...(rnd() < 0.5 ? { absent: pick([T, '2026-12-14']) } : {}), ...(rnd() < 0.3 ? { noCall: true } : {}) }])) });
        if (rnd() < 0.9) store.mwt_v1 = maybe({ v: 1, data: { sections: Object.fromEntries(['P1', 'P2'].filter(() => rnd() < 0.8).map(k => [k, maybe({ rosterName: '', students: ids.filter(() => rnd() < 0.8).map(i => ({ id: i, name: i })), assignments: ['x', 'y', 'z'].map(a => ({ id: a, title: a, due: '' })), cells: Object.fromEntries(['x', 'y', 'z'].map(a => [a, Object.fromEntries(ids.filter(() => rnd() < 0.7).map(i => [i, pick(['M', 'M', 'L', 'E', 'q'])]))])) })])) } });
        if (rnd() < 0.9) store.pcl_entries_v1 = maybe(Array.from({ length: Math.floor(rnd() * 6) }, () => ({ student: 'S', ...(rnd() < 0.5 ? { followUp: pick([T, '2026-12-01', '2026-12-30', 'soon']) } : {}), ...(rnd() < 0.3 ? { followDone: true } : {}) })));
        if (rnd() < 0.9) store['hall-pass-log-sections'] = maybe({ sets: { P1: { destinations: [{ id: 'd1', overtimeMin: 5 }, { id: 'd2' }], log: Array.from({ length: 4 }, () => ({ destId: pick(['d1', 'd2', 'd3']), outMs: new Date(2026, 11, pick([14, 15]), 9, 0).getTime(), durationMin: Math.floor(rnd() * 12) })), outNow: Array.from({ length: 2 }, () => ({ destId: 'd1', outMs: new Date(2026, 11, 15, 9, 55).getTime() - Math.floor(rnd() * 9) * 60000 })) } } });
        const now = new Date(2026, 11, 15, 10, 0).getTime();
        const mk = () => ({ read: k => (Object.prototype.hasOwnProperty.call(store, k) ? clone(store[k]) : null), today: T, now });
        const a = JSON.stringify(OLDSS.attention(mk())), b = JSON.stringify(NEW.attention(mk()));
        if (a === b) same++; else { differ++; console.log(`  FAIL attention differs #${n}: old ${a} new ${b}`); }
        if (a !== '{"absentToday":0,"missing2plus":0,"followUpsDue":null,"passesOver":0}') nonzero++;
      }
      eq(differ, 0, `attention(): old and new agree on ${same} of 500 random stores`);
      ok(nonzero > 250, `the 500 stores are not mostly empty (${nonzero} non-zero)`);
      eq(NEW.attention(null), OLDSS.attention(null), 'attention(): no context, same');
      eq(Object.keys(NEW.attention({ read: () => null, today: T0() })).join(), 'absentToday,missing2plus,followUpsDue,passesOver', 'attention(): the four counts, in the same order');
      function T0() { return '2026-12-15'; }
      // attention still returns numbers only, and none of the new readers is called by it
      ok(Object.values(NEW.attention({ read: () => null })).every(v => v === null || typeof v === 'number'), 'attention(): numbers or null only');
    }
    return { passed, bad };
  }

  const base = suite(SOURCE);
  console.log(`snapshot-readers (WG01): ${base.passed} passed, ${base.bad} failed`);
  failed += base.bad;

  if (child) return { failed };

  // ---------- mutants: each rule again against a broken copy ----------
  const MUTANTS = [
    ['id: a name wins over the id', "if (byId.length === 1) return { how: 'id', sid: byId[0].id };", ""],
    ['name: any class counts', "if (secRoster !== w.rosterName) return { how: 'found', sid: same[0].id };", ''],
    ['name: two same-name students pick the first', "if (same.length > 1) return { how: 'ambiguous' };", ''],
    ['name: another real id is the same student', "if (w.id && !nameKeyedId(same[0].id)) return { how: 'found', sid: same[0].id };", ''],
    ['name: one id on two students is not ambiguous', "if (byId.length > 1) return { how: 'ambiguous' };", ''],
    ['name: accents folded', "s.replace(/\\s+/g, ' ').trim().toLowerCase() : '';", "s.replace(/\\s+/g, ' ').trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '') : '';"],
    ['name: case matters', "s.replace(/\\s+/g, ' ').trim().toLowerCase() : '';", "s.replace(/\\s+/g, ' ').trim() : '';"],
    ['name: spaces matter', "s.replace(/\\s+/g, ' ').trim().toLowerCase() : '';", "s.toLowerCase() : '';"],
    ['ambiguous: one section does not hide the rest', "if (m.how === 'ambiguous') out.held.push(label);", "if (m.how === 'ambiguous') { }"],
    ['ambiguous: nothing said when all is held back', "if (m.held.length) { var r = blankResult(source, rs, heldNote(SOURCES[source].label, m)); r.ambiguous = true; r.noteTeacherOnly = true; r.heldCount = hc.n; r.keptNote = kept; return r; }", ''],
    ['range: from excluded', "(rg.from === null || d >= rg.from)", "(rg.from === null || d > rg.from)"],
    ['range: to excluded', "(rg.to === null || d <= rg.to)", "(rg.to === null || d < rg.to)"],
    ['range: junk means everything', "if ((f !== null && !isIso(f)) || (t !== null && !isIso(t))) return { ok: false };", "if ((f !== null && !isIso(f)) || (t !== null && !isIso(t))) return { ok: true, from: null, to: null };"],
    ['range: year starts in July', "s = m >= 8 ? y : y - 1;", "s = m >= 7 ? y : y - 1;"],
    ['range: year ends Aug 1', "(s + 1) + '-07-31'", "(s + 1) + '-08-01'"],
    ['range: 30 days is 31', "addDays(today, -29)", "addDays(today, -30)"],
    ['range: 30 days is 29', "addDays(today, -29)", "addDays(today, -28)"],
    ['attendance: excused is absent', "else if (mark === 'E') { e++;", "else if (mark === 'E') { a++;"],
    ['attendance: tardy counts as absent', "else if (mark === 'T') { t++;", "else if (mark === 'T') { a++;"],
    ['attendance: present is a row', "if (mark === 'A') { a++;", "if (mark === 'A' || mark === 'P') { a++;"],
    ['attendance: 11 rows', "res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));", "res.rows = rows.slice(0, rowCap(ctx, 'attendance', 11));"],
    ['attendance: oldest first', "return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 :", "return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 :"],
    ['attendance: sections added together', "var pre = multi ? hit.name + ': ' : '';\n      res.summary.push([pre + 'Absent'", "var pre = '';\n      res.summary.push([pre + 'Absent'"],
    ['attendance: plural of one', "pl(a, 'absence')", "a + ' absences'"],
    ['missing: late counts as missing', "if (mark === 'M') {\n          if (due && !inRange", "if (mark === 'M' || mark === 'L') {\n          if (due && !inRange"],
    ['missing: excused counts as missing', "if (mark === 'M') {\n          if (due && !inRange", "if (mark === 'M' || mark === 'E') {\n          if (due && !inRange"],
    ['missing: range ignored', "if (due && !inRange(rg, due)) return;", ''],
    ['missing: undated cut by a range', "if (due && !inRange(rg, due)) return;", "if (!inRange(rg, due)) return;"],
    ['missing: undated first', "x[1] === 'No due date' ? '9999-99-99' : x[1]", "x[1] === 'No due date' ? '0000-00-00' : x[1]"],
    ['contacts: 6 rows', "mine.slice(0, rowCap(ctx, 'contacts', 5))", "mine.slice(0, rowCap(ctx, 'contacts', 6))"],
    ['contacts: 4 rows', "mine.slice(0, rowCap(ctx, 'contacts', 5))", "mine.slice(0, rowCap(ctx, 'contacts', 4))"],
    ['contacts: oldest first', "return dx < dy ? 1 : dx > dy ? -1 : y.i - x.i;", "return dx < dy ? -1 : dx > dy ? 1 : x.i - y.i;"],
    ['contacts: cut at 119', "cut(x.e.outcome, MAX_TEXT)", "cut(x.e.outcome, 119)"],
    ['contacts: cut at 121', "cut(x.e.outcome, MAX_TEXT)", "cut(x.e.outcome, 121)"],
    ['contacts: no ellipsis', "parts.slice(0, max).join('') + '\\u2026'", "parts.slice(0, max).join('')"],
    ['contacts: cut by code points only', "typeof Intl !== 'undefined' && Intl.Segmenter", "false"],
    ['contacts: the old name is not followed', "if (ids && w.id && own(ids, w.id) && normName(ids[w.id]))", "if (false)"],
    ['contacts: a second id with the name is fine', "if (!haveRosters || ow) liveDup = true; else staleDup = true;", "if (false) liveDup = true; else staleDup = true;"],
    ['contacts: follow-ups cut by the range', "if (isIso(e.followUp)) { any = true;", "if (isIso(e.followUp) && (rg.from === null || e.followUp >= rg.from)) { any = true;"],
    ['contacts: done follow-ups due', "e.followDone !== true) due++;", "true) due++;"],
    ['contacts: initials carried', "cut(x.e.reason, MAX_TEXT), cut(x.e.outcome, MAX_TEXT)];", "cut(x.e.reason, MAX_TEXT), cut(x.e.outcome, MAX_TEXT), x.e.initials];"],
    ['contacts: undated counted in a range', "if (rg.from === null && rg.to === null ? true : inRange(rg, e.date))", "if (true)"],
    ['flags: absent any day', "absent = e.absent === today;", "absent = typeof e.absent === 'string';"],
    ['unwrap: envelope not unwrapped', "return isObj(raw) && typeof raw.v === 'number' && own(raw, 'data') ? raw.data : raw;", "return raw;"],
    ['guard: throws escape', "try { return READERS[source](ctx, who); } catch (e) { return noData(source, ''); }", "return READERS[source](ctx, who);"],
    ['contacts: another roster\'s same name is no clash', "var ambiguous = liveDup || clash.length > 0;", "var ambiguous = liveDup;"],
    ['contacts: a moved child (same id) is a clash', "var me = id !== '' ? id === w.id : (!orphan && r === w.rosterName);", "var me = !orphan && r === w.rosterName;"],
    ['contacts: orphans ignored', "R.recs.forEach(function (x) { if (x.orphan && x.name === key) consider(x.id, true); });", ""],
    ['contacts: np_rosters ignored', "if (!studentsWith && R.set[key]) consider('', false);", ""],
    ['contacts: another child\'s entry id is counted', "else { if (nameOk && inDates(e)) { if (owner) heldBack++; else unknown++; } continue; }", "else { }"],
    ['contacts: this child\'s id does not prove', "proof = true;", "proof = false;"],
    ['contacts: plain entries shown when ambiguous', "if (ambiguous && !showHeld) { if (inDates(e)) heldBack++; continue; }", ""],
    ['contacts: held entries not counted', "{ if (inDates(e)) heldBack++; continue; }", "{ continue; }"],
    ['contacts: a held entry outside the dates counted', "{ if (inDates(e)) heldBack++; continue; }", "{ heldBack++; continue; }"],
    ['held: a known namesake NOT counted', "if (!((w.id && sid === w.id) || (w.nameKey && normName(st.name) === w.nameKey))) return;", "if (!(w.id && sid === w.id)) return;"],
    ['held: a record outside the dates counted (attendance)', "if (isIso(date) && !inRange(rg, date)) return;", ""],
    ['held: an undated record not counted (missing)', "if (isIso(due[aid]) && !inRange(rg, due[aid])) return;", "if (!isIso(due[aid]) || !inRange(rg, due[aid])) return;"],
    ['held: a held section dropped from the count', "if (count) { out.n++;", "if (count && !out.n) { out.n++;"],
    ['missing: a class with no assignment reads 0', "if (!here) res.summary.push([pre + 'Missing', 'No assignments entered']);\n      else res.summary.push(", "res.summary.push("],
    ['missing: the gap is not said', "if (!entered) notes.unshift(NO_ASSIGNMENTS);", ""],
    ['held: attendance heldCount lost beside a shown section', "res.heldCount = hc.n;\n    res.sectionCount = list.length;\n    if (keepNote)", "res.heldCount = 0;\n    res.sectionCount = list.length;\n    if (keepNote)"],
    ['held: heldCount ignores held sections (attendance)', "res.heldCount = hc.n;\n    res.sectionCount = list.length;\n    if (keepNote)", "res.heldCount = m.held.length;\n    res.sectionCount = list.length;\n    if (keepNote)"],
    ['sectionCount dropped', "res.sectionCount = list.length;\n    if (keepNote)", "if (keepNote)"],
    ['contacts: showHeld ignored', "ctx.showHeld === true;", "false;"],
    ['contacts: showHeld shown as matched by id', "&& !(ambiguous && showHeld) ? 'id'", "&& !(false) ? 'id'"],
    ['contacts: the student id is the first part after the date', "var i = id.lastIndexOf('-');", "var i = id.indexOf('-', 15);"],
    ['contacts: a name-keyed id proves another child', "if (sid && w.id && !nameKeyedId(sid)) {", "if (sid && w.id) {"],
    ['contacts: ambiguous says nothing about held entries', "if (total && !showHeld) notes.push('Only entries tied", "if (false) notes.push('Only entries tied"],
    ['match: id match needs the same class', "if (byId.length === 1) return { how: 'id', sid: byId[0].id };", "if (byId.length === 1) return secRoster === w.rosterName ? { how: 'id', sid: byId[0].id } : { how: 'none' };"],
    ['match: found is silent', "t.push('A record under this name was found in '", "[].push('A record under this name was found in '"],
    ['match: a foreign id is ambiguous in words', "if (w.id && !nameKeyedId(same[0].id)) return { how: 'found', sid: same[0].id };", "if (w.id && !nameKeyedId(same[0].id)) return { how: 'ambiguous' };"],
    ['match: found note only when nothing matched', "if (m.found.length || m.other.length) notes.push(foundNote(m));\n    res.keptNote = keptNote('attendance', hc, w);", "res.keptNote = keptNote('attendance', hc, w);"],
    ['match: held back sections keep name matches', "function shown(m) { return m.held.length ? m.list.filter(function (h) { return h.how === 'id' || h.how === 'copy'; }) : m.list; }", "function shown(m) { return m.list; }"],
    ['match: the held note does not name sections', "var t = 'More than one student could be this one in ' + listOf(m.held) + ', so '", "var t = 'More than one student could be this one in ' + 'a section' + ', so '"],
    ['match: name-only marks shown despite an orphan', "if (holders.length) { m = { how: 'ambiguous' }; out.clash = holders; }", ""],
    ['range: 200 days not applied', "if (oldest !== '' && oldest <= addDays(cutoff, 14) && (rg.from === null || rg.from < cutoff)) {", "if (false) {"],
    ['range: 199 days', "var ALC_KEEP_DAYS = 200;", "var ALC_KEEP_DAYS = 199;"],
    ['range: note without the date', "counts start on ' + cutoff + '.';", "counts start earlier.';"],
    ['range: the words keep the old start', "rg = { ok: true, from: cutoff, to: rg.to };\n      keepNote", "keepNote"],
    ['range: bad kind is all dates', "if (kind !== '30d' && kind !== 'year' && kind !== 'all') return bad;", ""],
    ['range: error object read as all dates', "if (!isObj(r) || own(r, 'error')) return { ok: false };", "if (!isObj(r)) return { ok: false };"],
    ['missing: undated late counted under a range', "if (due ? !inRange(rg, due) : !open) return;", "if (due && !inRange(rg, due)) return;"],
    ['missing: undated missing dropped under a range', "if (due && !inRange(rg, due)) return;           // a missing", "if (!inRange(rg, due)) return;           // a missing"],
    ['result: teacherOnly lost', "teacherOnly: source === 'flags'", "teacherOnly: false"],
    ['result: total is the capped length', "res.total = rows.length;\n    res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));", "res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));\n    res.total = res.rows.length;"],
    ['contacts: follow-up due today missed', "if (e.followUp <= today && e.followDone !== true) due++; }\n      if (rg", "if (e.followUp < today && e.followDone !== true) due++; }\n      if (rg"],
    ['edit: name need not agree with the id', "if (!nameOk) { edited++; continue; }", "if (!nameOk) { proof = true; }"],
    ['edit: no note for held edited entries', "if (edited) notes.push(", "if (false) notes.push("],
    ['edit: the edited entry is dropped on the new name\'s page', "if (owner && owner.name !== normName(e.student)) { /* the entry was edited to this name: judged by the name like any */ }\n          else if (nameOk", "if (false) { }\n          else if (nameOk"],
    ['remade: silent when the old id is unknown', "else { if (nameOk && inDates(e)) { if (owner) heldBack++; else unknown++; } continue; }", "else { continue; }"],
    ['remade: the found note shown with a clash too', "if (unknown && !ambiguous) notes.push(", "if (unknown) notes.push("],
    ['map: a stale id counts as a second student', "if (!haveRosters || ow) liveDup = true; else staleDup = true;", "liveDup = true;"],
    ['map: a stale id is ignored', "if (!haveRosters || ow) liveDup = true; else staleDup = true;", "if (!haveRosters || ow) liveDup = true;"],
    ['copies: 4 names is a copy', "return inter >= 5 && inter * 5 >= 4 * Math.max(na.length, nb.length);", "return inter >= 4 && inter * 5 >= 4 * Math.max(na.length, nb.length);"],
    ['copies: 6 names needed', "return inter >= 5 &&", "return inter >= 6 &&"],
    ['copies: 79% is a copy', "inter * 5 >= 4 * Math.max(na.length, nb.length);", "inter * 100 >= 79 * Math.max(na.length, nb.length);"],
    ['copies: 81% needed', "inter * 5 >= 4 * Math.max(na.length, nb.length);", "inter * 100 >= 81 * Math.max(na.length, nb.length);"],
    ['copies: measured against the smaller class', "Math.max(na.length, nb.length)", "Math.min(na.length, nb.length)"],
    ['copies: no copy rule', "if (r !== w.rosterName && own && isCopy(mach, r, w.rosterName) && countOf(own.names, key) < 2) return;", ""],
    ['copies: a name twice is fine', "if (twice) { out[plain(r)] = true; return; }", ""],
    ['copies: chained', "return inter >= 5 &&", "return inter >= 5 && true || "],

    ['copies: a copy section of the same child is not shown', "m = { how: 'copy', sid: m.sid };", ""],
    ['copies: a copy section counted as name', "return list.every(function (m) { return m.how === 'id' || m.how === 'copy'; })", "return list.every(function (m) { return m.how === 'id'; })"],
    ['copies: an entry logged from the copy is skipped', "else if (nameOk && copyTwin(mach, owner, w, key)) proof = true;", ""],
    ['holders: a child who left is forgotten', "if (!R.set[key] && !left) return;", "if (!R.set[key]) return;"],
    ['found: the other live Sam is not said', "{ out.other.push(label); return; }", "return;"],
    ['found: the other live Sam is called unmatched', "{ out.other.push(label); return; }", "{ out.found.push(label); return; }"],
    ['note: teacherOnly lost on a clash', "res.noteTeacherOnly = true; }\n      else notes.push('Two", "}\n      else notes.push('Two"],
    ['note: teacherOnly lost on found', "f.noteTeacherOnly = true; f.heldCount", "f.heldCount"],
    ['note: teacherOnly always', "res.noteTeacherOnly = m.held.length > 0 || m.found.length > 0 || m.other.length > 0 || hc.n > 0;\n    res.heldCount", "res.noteTeacherOnly = true;\n    res.heldCount"],
    ['range: before the cutoff reads zeros', "if (rg.to !== null && rg.to < cutoff) {", "if (false) {"],
    ['range: ends on the cutoff is gone', "if (rg.to !== null && rg.to < cutoff) {", "if (rg.to !== null && rg.to <= cutoff) {"],
    ['store: deleted classes still count', "var live = Object.keys(lists).length ? lists : recs,", "var live = Object.assign({}, recs, lists),"],
    ['store: records ignored without np_rosters', "var live = Object.keys(lists).length ? lists : recs,", "var live = lists,"],
    ['no-id roster: empty id matches', "if (w.id && st.id === w.id) byId.push(st);", "if (st.id === w.id) byId.push(st);"]
  ];
  let killed = 0;
  for (const [name, from, to] of MUTANTS) {
    if (!SOURCE.includes(from)) { failed++; console.log(`  FAIL mutant "${name}": its text is no longer in student-snapshot.js`); continue; }
    const log = console.log; console.log = () => {};
    let r; try { r = suite(SOURCE.replace(from, to)); } catch (e) { r = { bad: 1 }; }
    console.log = log;
    if (r.bad) killed++; else { failed++; console.log(`  FAIL mutant "${name}" survived: the suite does not test it`); }
  }
  console.log(`snapshot-readers (WG01): ${killed}/${MUTANTS.length} mutants killed`);
  return { failed };
}
