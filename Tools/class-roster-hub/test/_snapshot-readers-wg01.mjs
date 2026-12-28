// _snapshot-readers-wg01.mjs — the second half of snapshot-readers.test.mjs (WG01 part a). Not run by itself.
//
// The readers of _shared/student-snapshot.js for ONE named student: flags, attendance (123), missing work (124),
// family contacts (068). What it pins:
//   * fixtures written by the tools' own code (roster.js, store.js, alc-core.js, mw-core.js, contact-log.js,
//     student-flags.js) into a fake localStorage, read back as the Store envelope is on disk;
//   * whose record it is: _snapshot-rule.mjs (the table in the module's header, and random worlds that know the truth);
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

import { tableCases, worldsProperty } from './_snapshot-rule.mjs';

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
      'Tools/missing-work-tracker/leave-ask.js', 'Tools/attendance-lunch-count/alc-core.js', 'Tools/missing-work-tracker/mw-core.js']) vm.runInContext(read(f), c, { filename: f });
    return { c, mem, ls, read: k => { const t = ls.getItem(k); try { return t === null ? null : JSON.parse(t); } catch (e) { return null; } } };
  }

  // ---------- the module under test, per source text (the mutants load a broken copy) ----------
  function suite(src, worlds) {
    const c = {}; c.globalThis = c; vm.createContext(c);
    vm.runInContext(read('_shared/name-records.js'), c); vm.runInContext(src, c);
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
    const ORDER = ['flags', 'attendance', 'missing', 'contacts', 'points', 'passes', 'reading', 'awards', 'fitness'];
    eq(Object.keys(R), ORDER, 'reader order');
    const empty = SS.collect(ctxOf({}), W('x1', 'Sam Lee'));
    eq(empty.map(r => r.source), ORDER, 'collect: all nine, in order');
    eq(empty.map(r => r.tool), ['006', '123', '124', '068', '008', '001', '033', '042', '060'], 'tools');
    ok(empty.every(r => ['source', 'tool', 'label', 'href', 'matchedBy', 'ambiguous', 'range', 'note', 'summary', 'rows'].every(k => k in r)), 'every field is there when nothing is stored');
    ok(empty.slice(1).every(r => r.matchedBy === null && r.ambiguous === false && r.rows.length === 0 && r.summary.length === 0 && r.note === SS.NOTHING), 'no keys: no data, said in words');
    eq(empty[3].followUpsDue, null, 'contacts: followUpsDue is null when nothing was stored');
    ok(empty.every(r => fs.existsSync(path.join(SITE, 'Tools', r.href))), 'every href is a page of the site');
    eq(empty.slice(0, 4).map(r => r.href), ['006-class-roster-hub.html', '123-attendance-lunch-count.html', '124-missing-work-tracker.html', '068-parent-contact-log.html'], 'hrefs');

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
    const onlyP1 = k => (k === 'np_rosters' ? { P1: rw.read('np_rosters').P1 } : k === 'crh_students_v1' ? { version: 1, rosters: { P1: rw.read('crh_students_v1').rosters.P1 } } : /^(alc|mwt)_v1$/.test(k) ? (d => { delete d.data.sections.P3; return d; })(rw.read(k)) : rw.read(k));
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
      eq([a.matchedBy, a.ambiguous, a.range, a.note], ['id', true, 'All dates', ''], 'attendance: id match, all dates; the other class\'s Sam Lee is held');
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

    // ===== 3. whose record is it: the rule table, row by row, and the rule over random worlds (_snapshot-rule.mjs) =====
    const alcDoc = secs => ({ alc_v1: { v: 1, data: { v: 1, current: '', sections: secs } } });
    const day = (id, mark, d = '2026-12-02') => ({ [d]: { a: { [id]: mark }, l: {} } });
    const sec = (rosterName, students, days = {}) => ({ rosterName, students, days });
    tableCases({ SS, ok, eq, src });
    {
      const vc = {}; vc.globalThis = vc; vm.createContext(vc); vm.runInContext(read('Tools/class-roster-hub/snapshot-view.js'), vc);
      const n = worldsProperty({ SS, SV: vc.SnapshotView, ok, SITE, from: 1, to: worlds });
      if (worlds > 100) {
        eq(n.ops, 27, 'the worlds use every operation');
        ok(n.sheets > 1500 && n.counted > 300 && n.held > 300 && n.unlinked > 10 && n.noted > 5 && n.ticks > 1000, `the worlds cover every outcome (${JSON.stringify(n)})`);
        if (!child) console.log('  worlds: ' + JSON.stringify(n));
      }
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
      eq(R.contacts(ctxOf(co, SS.rangeFor('year', '2026-10-01')), W('', 'S')).summary[0], ['Contacts', '4 contacts'], 'contacts: Aug 1 and Jul 31 are in; Jul 31 of the year before and Aug 1 after are out; the two with no date are in');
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
      let gt = 0; try { eq(SS.collect({ read: k => boom[k], today: TODAY }, W('x1', 'S')).map(r => r.matchedBy), Array(9).fill(null), 'a store with a throwing getter: nine empty results'); } catch (e) { gt++; }
      eq(gt, 0, 'a store with a throwing getter does not throw');
      eq(threw, 0, `junk: ${checked} reader calls on junk of every type never threw and always returned a result`);
      // a reader that throws
      const bad = { read: () => { throw new Error('boom'); }, today: TODAY };
      eq(SS.collect(bad, W('x1', 'Sam Lee')).map(r => r.matchedBy), Array(9).fill(null), 'a throwing read: nine empty results');
      eq(SS.collect(null, W('x1', 'S')).length, 9, 'no context: nine results'); eq(SS.collect(undefined, undefined).length, 9, 'nothing at all: nine results');
      // __proto__ as a name or id is an ordinary student when its data is there
      const po = JSON.parse('{"alc_v1":{"sections":{"P1":{"rosterName":"P1","students":[{"id":"__proto__","name":"constructor"}],"days":{"2026-12-01":{"a":{"__proto__":"A"}}}}}}}');
      eq(R.attendance(ctxOf(po), W('__proto__', 'constructor')).summary[0], ['Absent', '1 absence'], '__proto__ as an id is an ordinary id');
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
      {   // what one collect() reads for its readers is gone after it: the next one sees the store as it is then
        const st = { np_rosters: { P1: ['Tom Ek'] }, pcl_entries_v1: [{ student: 'Tom Ek', date: '2026-12-01' }] }, rd = { read: k => st[k] || null, today: TODAY };
        const n1 = SS.collect(rd, W('', 'Tom Ek'))[3].heldCount; st.np_rosters = { P1: ['Tom Ek'], P2: ['Tom Ek'] };
        eq([n1, SS.collect(rd, W('', 'Tom Ek'))[3].heldCount, R.contacts(rd, W('', 'Tom Ek')).heldCount], [0, 1, 1], 'collect: a new class with the same name counts at the next call');
      }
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


    // ===== 8. 123's 200 days, what part (b) reads, the gaps =====
    {
      const alcDoc2 = alcDoc, sec2 = sec, alc3 = alcDoc, sec3 = sec;
      const d1 = (id, mark = 'A', d = '2026-12-02') => day(id, mark, d);
      const ent = (student, outcome, id, date = '2026-12-01') => ({ ...(id ? { id } : {}), student, date, method: 'Email', reason: 'Other', initials: '', outcome });
      let a, c;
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
      const NOA = 'No assignments were found under this name for these dates.';
      const sx = (assign, cells) => ({ P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], assignments: assign, cells } });
      a = R.missing(ctxOf(mwo2(sx([], {})), null), W('x1', 'S', 'P1'));
      eq([a.summary, a.note, a.heldCount, a.sectionCount], [[], NOA, 0, 1], 'missing: a class with no assignment at all says so, no "0 assignments"');
      a = R.missing(ctxOf(mwo2(sx([{ id: 'c', title: 'C', due: '2026-10-01' }], { c: { x1: 'M' } })), SS.rangeFor('30d', TODAY)), W('x1', 'S', 'P1'));
      eq([a.summary, a.note], [[], NOA], 'missing: none of its assignments falls in the dates: the same gap');
      a = R.missing(ctxOf(mwo2(sx([{ id: 'c', title: 'C', due: '2026-12-10' }], {})), SS.rangeFor('30d', TODAY)), W('x1', 'S', 'P1'));
      eq([a.summary, a.note], [[['Missing', '0 assignments'], ['Turned in late', '0 assignments']], ''], 'missing: one assignment in the dates and nothing missing is a real zero');
      a = R.missing(ctxOf(mwo2({ P1: sx([{ id: 'c', title: 'C', due: '2026-12-10' }], { c: { x1: 'M' } }).P1, P2: { rosterName: 'P2', students: [{ id: 'x1', name: 'S' }], assignments: [], cells: {} } }), null), W('x1', 'S', 'P1'));
      eq([a.summary, a.sectionCount, a.note], [[['P1: Missing', '1 assignment'], ['P1: Turned in late', '0 assignments'], ['P2: Missing', 'no assignments found']], 2, ''], 'missing: of two classes the empty one says so, the other is counted');
      a = R.missing(ctxOf(mwo2({ P1: sx([{ id: 'c', title: 'C', due: '2026-12-10' }], { c: { x1: 'M' } }).P1 }), null), W('x1', 'S', 'P1'));
      eq(a.heldCount, 0, 'missing: nothing held back is heldCount 0');
      const two = { P1: { rosterName: 'P1', students: [{ id: 'x1', name: 'S' }], days: {} }, P2: { rosterName: 'P2', students: [{ id: 'x1', name: 'S' }], days: {} } };
      two.P1.days['2026-12-01'] = { a: { x1: 'A' } }; two.P2.days['2026-12-02'] = { a: { x1: 'T' } };
      a = R.attendance(ctxOf(alcDoc2(two), null), W('x1', 'S', 'P1'));
      eq([a.sectionCount, a.heldCount], [2, 0], 'attendance: two sections by id: sectionCount 2, nothing held back');
      // an id match with every mark shown, and another student of the same name in another class: nothing of this child's is held back
      // 6. a range that ends before what 123 keeps
      const oldDays = alc3({ P1: sec3('P1', [{ id: 'x1', name: 'S' }], { '2026-06-10': { a: { x1: 'A' } }, '2026-12-01': { a: { x1: 'A' } } }) });
      a = R.attendance(ctxOf(oldDays, { from: '2026-06-01', to: '2026-06-05' }), W('x1', 'S', 'P1'));
      eq([a.summary, a.rows, a.range, a.note, a.matchedBy], [[], [], 'From 2026-06-01 to 2026-06-05', 'No attendance is kept for these dates: 123 keeps the last 200 days, from 2026-06-08.', 'id'], 'a range wholly before the cutoff: no zeros, words that are not backwards');
      a = R.attendance(ctxOf(oldDays, { from: '2026-06-01', to: '2026-06-08' }), W('x1', 'S', 'P1'));
      eq(a.summary.length > 0, true, 'a range that ends ON the cutoff day still reads');
      function mwo2(secs) { return { mwt_v1: { v: 1, data: { v: 1, current: '', sections: secs } } }; }
    }

    // ===== 10. attention() is exactly what it was =====
    {
      const oc = {}; oc.globalThis = oc; vm.createContext(oc);
      vm.runInContext(read('_shared/student-flags.js'), oc); vm.runInContext(OLD, oc);
      const OLDSS = oc.StudentSnapshot;
      const nc = {}; nc.globalThis = nc; vm.createContext(nc); vm.runInContext(read('_shared/student-flags.js'), nc); vm.runInContext(read('_shared/name-records.js'), nc); vm.runInContext(src, nc);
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

  const base = suite(SOURCE, child ? 60 : 400);
  console.log(`snapshot-readers (WG01): ${base.passed} passed, ${base.bad} failed`);
  failed += base.bad;

  if (child) return { failed };

  // ---------- mutants: each rule again against a broken copy ----------
  const MUTANTS = [
    ['name: accents folded', "s.replace(/\\s+/g, ' ').trim().toLowerCase() : '';", "s.replace(/\\s+/g, ' ').trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '') : '';"],
    ['name: case matters', "s.replace(/\\s+/g, ' ').trim().toLowerCase() : '';", "s.replace(/\\s+/g, ' ').trim() : '';"],
    ['name: spaces matter', "s.replace(/\\s+/g, ' ').trim().toLowerCase() : '';", "s.toLowerCase() : '';"],
    ['range: from excluded', "(rg.from === null || d >= rg.from)", "(rg.from === null || d > rg.from)"],
    ['range: to excluded', "(rg.to === null || d <= rg.to)", "(rg.to === null || d < rg.to)"],
    ['range: junk means everything', "if ((f !== null && !isIso(f)) || (t !== null && !isIso(t))) return { ok: false };", "if ((f !== null && !isIso(f)) || (t !== null && !isIso(t))) return { ok: true, from: null, to: null };"],
    ['range: year starts in July', "s = m >= 8 ? y : y - 1;", "s = m >= 7 ? y : y - 1;"],
    ['range: year ends Aug 1', "(s + 1) + '-07-31'", "(s + 1) + '-08-01'"],
    ['range: 30 days is 31', "addDays(today, -29)", "addDays(today, -30)"],
    ['range: 30 days is 29', "addDays(today, -29)", "addDays(today, -28)"],
    ['attendance: 11 rows', "res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));", "res.rows = rows.slice(0, rowCap(ctx, 'attendance', 11));"],
    ['missing: undated first', "var dx = x[1] === 'No due date' ? '9999-99-99' : x[1], dy = y[1] === 'No due date' ? '9999-99-99' : y[1];", "var dx = x[1], dy = y[1]; if (dx === 'No due date') dx = ''; if (dy === 'No due date') dy = '';"],
    ['contacts: cut at 119', "cut(x.e.outcome, MAX_TEXT)", "cut(x.e.outcome, 119)"],
    ['contacts: cut at 121', "cut(x.e.outcome, MAX_TEXT)", "cut(x.e.outcome, 121)"],
    ['contacts: no ellipsis', "parts.slice(0, max).join('') + '\\u2026'", "parts.slice(0, max).join('')"],
    ['contacts: cut by code points only', "typeof Intl !== 'undefined' && Intl.Segmenter", "false"],
    ['contacts: done follow-ups due', "e.followDone !== true) due++;", "true) due++;"],
    ['flags: absent any day', "absent = e.absent === today;", "absent = typeof e.absent === 'string';"],
    ['unwrap: envelope not unwrapped', "return isObj(raw) && typeof raw.v === 'number' && own(raw, 'data') ? raw.data : raw;", "return raw;"],
    ['guard: throws escape', "var res = noData(source, '');\n        if (own(MORE", "throw e;\n        if (own(MORE"],
    ['contacts: the student id is the first part after the date', "var i = id.lastIndexOf('-');", "var i = id.indexOf('-', 15);"],
    ['range: 200 days not applied', "if (oldest !== '' && oldest <= addDays(cutoff, 14) && (rg.from === null || rg.from < cutoff)) {", "if (false) {"],
    ['range: 199 days', "var ALC_KEEP_DAYS = 200;", "var ALC_KEEP_DAYS = 199;"],
    ['range: note without the date', "counts start on ' + cutoff + '.';", "counts start earlier.';"],
    ['range: the words keep the old start', "rg = { ok: true, from: cutoff, to: rg.to };\n      keepNote", "keepNote"],
    ['range: bad kind is all dates', "if (kind !== '30d' && kind !== 'year' && kind !== 'all') return bad;", ""],
    ['range: error object read as all dates', "if (!isObj(r) || own(r, 'error')) return { ok: false };", "if (!isObj(r)) return { ok: false };"],
    ['result: teacherOnly lost', "teacherOnly: source === 'flags'", "teacherOnly: false"],
    ['result: total is the capped length', "res.total = rows.length;\n    res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));", "res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));\n    res.total = res.rows.length;"],
    ['range: before the cutoff reads zeros', "if (rg.to !== null && rg.to < cutoff) {", "if (false) {"],
    ['range: ends on the cutoff is gone', "if (rg.to !== null && rg.to < cutoff) {", "if (rg.to !== null && rg.to <= cutoff) {"],
    ['rule: his id counts whatever name stands beside it', "names.every(function (n) { return w.names[normName(n)]; })", "true"],
    ['rule: one id on two names, either will do', "names.every(function (n) { return w.names", "names.some(function (n) { return w.names"],
    ['rule: the preferred name is not his name', "[who.name, who.preferred].forEach", "[who.name].forEach"],
    ['rule: counted in the other word order', "w.names[normName(n)]; });", "w.names[normName(n)] || tok(n) === tok(w.display); });"],
    ['rule: a typed name another child has too', "if (isHis && alone(all, w, names[0]))", "if (isHis && nameKeyedId(sid))"],
    ['rule: his name under another real id is his', "if (isHis && alone(all, w, names[0]))", "if (isHis)"],
    ['rule: a typed name is never his', "if (isHis && alone(", "if (false && alone("],
    ['rule: marks under his id without his name in the list', "if (!by[id]) by[id] = [];", ""],
    ['linked: only his own name and id', "L.ids[x.id] = L.toks[x.t] = more = true;", ""],
    ['linked: one step only', "L.ids[x.id] = L.toks[x.t] = more = true;", "L.ids[x.id] = L.toks[x.t] = true;"],
    ['alone: twice on his class', "if (all.on[w.rosterName] && all.on[w.rosterName][t] > 1) return false;", ""],
    ['alone: a preferred name of another child', "if (x.t !== t && x.p !== t) return false;", "if (x.t !== t) return false;"],
    ['alone: his own id on another class is a second child', "if (x.id && w.id) return x.id !== w.id;", "if (x.id && w.id) return x.id !== w.id || x.cls !== w.rosterName;"],
    ['alone: a typed name in a list of another class', "return x.id !== '' || x.cls !== w.rosterName;", "return false;"],
    ['alone: records of a class that is gone', "Object.keys(recs).forEach(function (r) {", "Object.keys(recs).filter(function (r) { return !isObj(np) || own(lists, r); }).forEach(function (r) {"],
    ['alone: orphan records', "arr(recs[r].orphans).forEach", "[].forEach"],
    ['alone: a class with no ids', "add('', n, '', r, 'roster');", ""],
    ['alone: archived students', "arr(arch[r]).forEach(function (n) { add('', n, '', r, 'record'); });", ""],
    ['alone: archived classes', "arr(old.rosters).forEach(snap);", ""],
    ['alone: archived years', "arr(old.years).forEach(snap);", ""],
    ['alone: the contact list\'s map', "add(id, map.ids[id], '', '', 'map', { source: 'contacts' });", ""],
    ['alone: a name twice in one list', "twice[tok(st.name)] ? 'twice' : 'list'", "'list'"],
    ['068: an entry with another name on his id is counted', "(sid ? sid === w.id :", "(sid ? !!L.ids[sid] :"],
    ['068: another id with his name is counted', "(sid ? sid === w.id :", "(sid ? true :"],
    ['068: a shared name is counted', "(solo[key] = alone(all, w, key))", "(solo[key] = true)"],
    ['068: an entry on his id with another name is not held', "(sid && L.ids[sid]) || L.toks", "L.toks"],
    ['left: a child on the roster', "if (!n || on[tok(n)] ||", "if (!n ||"],
    ['left: any class', "if (!mine || touched) return;", "if (touched) return;"],
    ['left: he is in the list himself', "if (!mine || touched) return;", "if (!mine) return;"],
    ['long class name: compared cut', "var mine = plain(s.rosterName) === w.rosterName,", "var mine = cut(s.rosterName, 40) === w.rosterName,"],
    ['missing: the gap is not said', "if (!entered) res.note = NO_ASSIGNMENTS;", ""],
    ['attendance: excused is absent', "else if (mark === 'E') { out.e++;", "else if (mark === 'E') { out.a++;"],
    ['attendance: tardy counts as absent', "else if (mark === 'T') { out.t++;", "else if (mark === 'T') { out.a++;"],
    ['attendance: present is a row', "if (mark === 'A') { out.a++;", "if (mark === 'A' || mark === 'P') { out.a++;"],
    ['attendance: oldest first', "return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : (x[2]", "return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : (x[2]"],
    ['attendance: sections added together', "var pre = multi ? h.name + ': ' : '';\n      res.summary.push([pre + 'Absent'", "var pre = '';\n      res.summary.push([pre + 'Absent'"],
    ['attendance: plural of one', "pl(h.t.a, 'absence')", "h.t.a + ' absences'"],
    ['attendance: one day under two ids is two', "|| seen[mark]) return;", ") return;"],
    ['attendance: one list under two ids is two lists', "if (at) { at.sids.push(h.sid); return; }", ""],
    ['attendance: two labels cut alike are one', "while (used[name])", "while (false)"],
    ['attendance: a list with no mark beside a ticked one', "return h.t.marked > 0;", "return true;"],
    ['attendance: the held list keeps days before the 200', "      m = match();\n    }\n    var list", "    }\n    var list"],
    ['missing: late counts as missing', "if (r[2] === 'Missing') rows.push(", "if (true) rows.push("],
    ['missing: excused counts as late', "} else if (mark === 'L') {", "} else if (mark === 'L' || mark === 'E') {"],
    ['missing: range ignored', "if (due && !inRange(rg, due)) return;           // a missing", "// a missing"],
    ['missing: undated missing dropped under a range', "if (due && !inRange(rg, due)) return;           // a missing", "if (!inRange(rg, due)) return;           // a missing"],
    ['missing: undated late counted under a range', "if (due ? !inRange(rg, due) : !open) return;", "if (due && !inRange(rg, due)) return;"],
    ['missing: a class with no assignment reads 0', "if (!h.t.here) res.summary.push([pre + 'Missing', 'no assignments found']);\n      else res.summary.push(", "res.summary.push("],
    ['sectionCount dropped', "res.sectionCount = lists.length;\n    res.note = keepNote;", "res.note = keepNote;"],
    ['contacts: 6 rows', "mine.slice(0, rowCap(ctx, 'contacts', 5))", "mine.slice(0, rowCap(ctx, 'contacts', 6))"],
    ['contacts: 4 rows', "mine.slice(0, rowCap(ctx, 'contacts', 5))", "mine.slice(0, rowCap(ctx, 'contacts', 4))"],
    ['contacts: oldest first', "return dx < dy ? 1 : dx > dy ? -1 : y.i - x.i;", "return dx < dy ? -1 : dx > dy ? 1 : x.i - y.i;"],
    ['contacts: initials carried', "cut(x.e.outcome, MAX_TEXT)]; }", "cut(x.e.outcome, MAX_TEXT), x.e.initials]; }"],
    ['contacts: follow-ups cut by the range', "if (isIso(e.followUp)) { any = true;", "if (isIso(e.followUp) && dated) { any = true;"],
    ['068: a held entry outside the dates', "if (!counted && (!dated || ", "if (!counted && ("],
    ['068: an undated entry is out of a range', "dated = !isIso(e.date) || inRange(rg, e.date);", "dated = inRange(rg, e.date);"],
    ['rule: a list with no mark is held', "if (!got.n) return;", ""],
    ['left: no note', "res.leftNote = leftNote(kind, m.left);", "res.leftNote = '';"],
    ['left: a child who moved', "all.rows.some(function (x) { return x.at === 'roster' && x.id && x.id === sid; }) || !look(s, sid).n", "!look(s, sid).n"],
    ['left: a name with no mark', "|| !look(s, sid).n) return;\n        out.left", ") return;\n        out.left"],
    ['asked: contacts print unasked', "var on = sheet ? i < MAX_GROUPS && ticked(ctx, 'contacts', g.key) : g.counted;", "var on = g.counted || i < MAX_GROUPS && ticked(ctx, 'contacts', g.key);"],
    ['asked: a sheet looks like the screen', "res.asked = sheet;", "res.asked = true;"],
    ['asked: what is not ticked is not said (068)', "else res.heldCount += g.list.length;", ""],
    ['asked: what is not ticked is not said (123, 124)', "res.heldCount = off.length;", "res.heldCount = off.length < m.held.length ? 0 : off.length;"],
    ['asked: a tick puts every group on', "h.on = i < MAX_GROUPS && ticked(ctx, kind, h.key);", "h.on = m.held.some(function (x) { return ticked(ctx, kind, x.key); });"],
    ['asked: a tick is ignored', "return isObj(t) && own(t, key) && t[key] === true;", "return false;"],
    ['asked: anything is a tick', "own(t, key) && t[key] === true;", "own(t, key);"],
    ['asked: a tick of another source', "isObj(ctx.include) ? ctx.include[source] : null;", "isObj(ctx.include) ? ctx.include[source] || ctx.include.attendance : null;"],
    ['asked: a group not offered can be ticked (068)', "sheet ? i < MAX_GROUPS && ", "sheet ? "],
    ['asked: a group not offered can be ticked (123, 124)', "h.on = i < MAX_GROUPS && ", "h.on = "],
    ['asked: how many more is not said', "res.moreGroups = groups.length - res.groups.length;", "res.moreGroups = 0;"],
    ['asked: namesakes in one group (068)', "['held', key, cls, sid]", "['held', key]"],
    ['asked: namesakes under one key (123, 124)', "key: JSON.stringify([name, sid])", "key: JSON.stringify([sid === '' ? name : ''])"],
    ['asked: the class is not said (068)', "(g.cls ? ', logged for ' + g.cls : '')", "''"],
    ['asked: the class is not said (123, 124)', "(h.cls ? ', a list of ' + h.cls : '')", "''"],
    ['asked: the name of today, not the stored one', "' for ' + h.who + ' under '", "' for him under '"],
    ['words: nothing was found over something held', "if (m.held.length && (res.note === NOTHING", "if (false && (res.note === NOTHING"],
    ['words: advice', "' not on the roster.';", "' not on the roster. If that is this student, press \"Update from roster\".';"],
    ['collect: the roster of the last call is kept', "finally { during = null; }", "finally { /* kept */ }"],
    ['words: what is held is not the teacher\'s only', "res.noteTeacherOnly = !!(res.ambiguous || res.leftNote);", "res.noteTeacherOnly = !!res.leftNote;"]
  ];
  let killed = 0;
  for (const [name, from, to] of MUTANTS) {
    if (!SOURCE.includes(from)) { failed++; console.log(`  FAIL mutant "${name}": its text is no longer in student-snapshot.js`); continue; }
    const log = console.log; console.log = () => {};
    let r; try { r = suite(SOURCE.replace(from, to), 0); if (!r.bad) r = suite(SOURCE.replace(from, to), 40); } catch (e) { r = { bad: 1 }; }
    console.log = log;
    if (r.bad) killed++; else { failed++; console.log(`  FAIL mutant "${name}" survived: the suite does not test it`); }
  }
  console.log(`snapshot-readers (WG01): ${killed}/${MUTANTS.length} mutants killed`);
  return { failed };
}
