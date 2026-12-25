// snapshot-view.test.mjs — Tools/class-roster-hub/snapshot-view.js: what the Student snapshot card shows the
// teacher and what its printed sheet may carry to a family (WG01 part b). Pure Node (vm).
//
//   node Tools/class-roster-hub/test/snapshot-view.test.mjs   (npm run test:snapshot-view)
//
// Pins: the print model never holds a flag, a teacherOnly result, a note that names a class, the text of any
// note but the 200-day sentence, or a number of a source with something held back ('Some records are not shown here' (the
// line to a family) instead); a source with no record says so and a child with nothing gets one kind sentence; zero
// marked days is a gap, not zero absences; caps and '+N more'; the class column only for several sections;
// 'Matched by name'; the screen holds every note, the flags and the 'Show them anyway' offer. Then 3,000 random
// results with random notes: a held-back source never prints a row. Every rule again against a broken copy.
// Every name here is invented. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(here, '..', '..', '..');
const SRC = fs.readFileSync(path.join(here, '..', 'snapshot-view.js'), 'utf8');
const MOD = fs.readFileSync(path.join(SITE, '_shared', 'student-snapshot.js'), 'utf8');

function suite(src) {
  const c = {}; c.globalThis = c; vm.createContext(c); vm.runInContext(src, c);
  const V = c.SnapshotView;
  let passed = 0, bad = 0;
  const ok = (cond, m) => { if (cond) passed++; else { bad++; console.log('  FAIL ' + m); } };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const TODAY = '2026-12-25';
  const base = (source, extra = {}) => ({ source, tool: 'T', label: { flags: 'Flags', attendance: 'Attendance', missing: 'Missing work', contacts: 'Family contacts' }[source],
    href: source + '.html', matchedBy: 'id', ambiguous: false, range: '', note: '', summary: [], columns: [], rows: [], total: 0, teacherOnly: source === 'flags', noteTeacherOnly: false, ...extra });
  const att = (extra = {}) => base('attendance', { summary: [['Absent', '2 absences'], ['Tardy', '1 tardy'], ['Excused', '0 days excused'], ['Days marked', '20']],
    columns: ['Date', 'Mark', 'Section'], rows: [['2026-12-24', 'Absent', 'P2'], ['2026-12-01', 'Tardy', 'P2']], total: 2, ...extra });
  const mis = (extra = {}) => base('missing', { summary: [['Missing', '1 assignment'], ['Turned in late', '0 assignments']], columns: ['Assignment', 'Due', 'Section'], rows: [['Quiz', '2026-12-01', 'P2']], total: 1, ...extra });
  const con = (extra = {}) => base('contacts', { summary: [['Contacts', '1 contact']], columns: ['Date', 'Method', 'Reason', 'Outcome'], rows: [['2026-12-02', 'Email', 'Check-in', 'Sent']], total: 1, ...extra });
  const flg = () => base('flags', { summary: [['Absent today', 'Yes'], ['Do not cold call', 'Yes']] });
  const P = (rs, o = {}) => V.model(rs, { audience: 'print', today: TODAY, rangeKind: '30d', rangeFrom: '2026-11-26', name: 'Sam Lee', ...o });
  const S = (rs, o = {}) => V.model(rs, { audience: 'screen', today: TODAY, rangeKind: '30d', ...o });
  const by = (m, k) => m.sections.find(s => s.source === k);
  const all = JSON.stringify;

  // dates and words
  eq(V.formatDate('2026-12-01', TODAY), 'Dec 1', 'date: this year has no year');
  eq(V.formatDate('2025-12-01', TODAY), 'Dec 1, 2025', 'date: another year says it');
  eq(V.formatDate('No due date', TODAY), 'No due date', 'date: a word stays');
  const kd = /ALC_KEEP_DAYS\s*=\s*(\d+)/.exec(MOD);
  ok(kd && Number(kd[1]) === V.KEEP_DAYS, "KEEP_DAYS is 123's own number (the reader's)");

  // print: what is left out
  let m = P([flg(), att(), mis(), con()]);
  eq(m.sections.map(s => s.source), ['attendance', 'missing', 'contacts'], 'print: no flags section');
  ok(!/Do not cold call|Absent today/.test(all(m)), 'print: no flag text anywhere');
  ok(!all(P([att({ teacherOnly: true })])).includes('Absent'), 'print: a teacherOnly result is never printed');
  m = P([att({ ambiguous: true, noteTeacherOnly: true, note: 'More than one student could be this one in Period 3, so that section is held back from Attendance.' }), mis(), con()]);
  eq([by(m, 'attendance').notComplete, by(m, 'attendance').rows, by(m, 'attendance').summary], [true, [], []], 'print: held back attendance prints no number and no row');
  ok(!/Period 3|held back/.test(all(m)), 'print: the note that names a class never prints');
  eq(by(m, 'missing').rows.length, 1, 'print: the other sources still print');
  m = P([att(), mis(), con({ ambiguous: true, noteTeacherOnly: true, note: 'Also on Period 4: the contact log keeps names only.', rows: [['2026-12-02', 'Email', 'Check-in', 'Sent']] })]);
  eq([by(m, 'contacts').notComplete, by(m, 'contacts').rows], [true, []], 'print: held back contacts print nothing but the line');
  m = P([att(), mis(), con({ note: '1 contact entry made for this student now carries a different name, so it is held back.' })]);
  eq(by(m, 'contacts').notComplete, true, 'print: an edited-away entry (a note naming no one) is still not complete');
  m = P([att(), mis(), con({ note: 'Something the page has never said' })]);
  eq(by(m, 'contacts').notComplete, true, 'print: a note this page does not know is not complete, never printed');
  eq(by(P([att({ ambiguous: true }), mis(), con()]), 'attendance').notComplete, true, 'print: ambiguous alone (no note) is not complete');
  eq(by(P([att({ noteTeacherOnly: true }), mis(), con()]), 'attendance').notComplete, true, 'print: noteTeacherOnly alone (no note) is not complete');
  eq(by(S([con({ ambiguous: true })], { showHeld: true }), 'contacts').canShowHeld, false, 'screen: no second offer once shown');
  const r = V.NOT_COMPLETE; eq(r, 'Some records are not shown here. We can go over them together.', 'the neutral line, in the teacher\'s hand to a family');

  // render: the words reach the DOM through textContent
  const nodes = [];
  const doc = { createElement: t => { const e = { tag: t, children: [], className: '', _t: '', set textContent(v) { this._t = String(v); this.children = []; }, get textContent() { return this._t; }, appendChild(x) { this.children.push(x); return x; }, setAttribute() {} }; nodes.push(e); return e; }, createTextNode: t => ({ tag: '#text', _t: t }) };
  const box = doc.createElement('div');
  V.render(doc, box, P([att({ ambiguous: true, noteTeacherOnly: true, note: 'x' }), mis(), con()]), 'print');
  const texts = []; const walk = n => { if (n._t) texts.push(n._t); (n.children || []).forEach(walk); }; walk(box);
  ok(texts.includes('Some records are not shown here. We can go over them together.'), 'render: the neutral line is on the sheet');

  // 200 days
  m = P([att({ note: 'Attendance is kept for the last 200 days: counts start on 2026-06-08.' }), mis(), con()]);
  eq(by(m, 'attendance').keepNote, 'Attendance is kept for the last 200 days, so these counts start on Jun 8.', 'print: the 200-day sentence, in words');
  eq(by(m, 'attendance').notComplete, false, 'print: the 200-day note alone is not "held back"');
  eq(by(m, 'attendance').rows.length, 2, 'print: and the counts still print');
  m = P([att(), mis(), con()], { rangeKind: 'all' });
  ok(/last 200 days/.test(by(m, 'attendance').keepNote), 'print: all dates always says attendance is kept 200 days');
  m = P([att(), mis(), con()], { rangeKind: 'year', rangeFrom: '2026-08-01' });
  eq(by(m, 'attendance').keepNote, '', 'print: a range inside the 200 days says nothing');
  m = P([att(), mis(), con()], { rangeKind: 'year', rangeFrom: '2026-03-01' });
  ok(by(m, 'attendance').keepNote !== '', 'print: a range that starts before the 200 days says it');
  m = P([att({ summary: [], rows: [], total: 0, matchedBy: 'id', note: 'No attendance is kept for these dates: 123 keeps the last 200 days, from 2026-06-08.' }), mis(), con()], { rangeKind: 'year', rangeFrom: '2025-08-01' });
  ok(/Nothing is shown for these dates/.test(by(m, 'attendance').keepNote) && !by(m, 'attendance').notComplete, 'print: dates older than 123 keeps are said, not blank');

  // nothing / empty
  const none = (s) => base(s, { matchedBy: null, note: 'No data in X for this student.' });
  m = P([flg(), none('attendance'), none('missing'), none('contacts')]);
  eq([m.nothing, by(m, 'attendance').none], [true, 'No record found.'], 'print: no record says so');
  ok(/Nothing is recorded for Sam Lee/.test(m.nothingText) && !/zero|clean|no problems/i.test(m.nothingText), 'print: a child with nothing gets one kind sentence');
  m = P([none('attendance'), none('missing'), con({ ambiguous: true, noteTeacherOnly: true, note: 'x', rows: [], summary: [] })]);
  eq(m.nothing, false, 'print: a held-back source is never "nothing"');
  m = P([att({ summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '0']], rows: [], total: 0 }), mis(), con()]);
  eq([by(m, 'attendance').summary, by(m, 'attendance').none], [[], 'No attendance was marked for these dates.'], 'print: no marked day is a gap, not zero absences');
  m = P([att({ summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '12']], rows: [], total: 0 }), mis(), con()]);
  eq(by(m, 'attendance').summary.length, 4, 'print: zero absences on marked days is a real zero');

  // caps
  const many = n => Array.from({ length: n }, (_, i) => ['Work ' + i, '2026-12-0' + (1 + i % 9), 'P2']);
  m = P([att(), mis({ rows: many(20), total: 20 }), con({ rows: many(5).map(r => ['2026-12-01', 'Email', 'a', 'b']), total: 9 })]);
  eq([by(m, 'missing').rows.length, by(m, 'missing').more, by(m, 'contacts').rows.length, by(m, 'contacts').more], [8, '+12 more', 5, '+4 more'], 'print: capped, +N more from the total');
  m = P([att(), mis({ rows: many(20), total: 20 }), con()], { caps: { attendance: 3, missing: 14, contacts: 1 } });
  eq([by(m, 'missing').rows.length, by(m, 'missing').more, by(m, 'contacts').rows.length], [14, '+6 more', 1], 'print: the sheet\'s own caps (opts.caps) raise or lower the rows, +N more from the total');
  // the screen's own words for where held records are kept (res.keptNote), never on the sheet
  eq(by(S([att({ heldCount: 1, noteTeacherOnly: true, keptNote: '3 marks for a Tom Ek are kept under A day (copy) and are not counted here.' }), mis(), con()]), 'attendance').notes, ['3 marks for a Tom Ek are kept under A day (copy) and are not counted here.'], 'screen: the held records say where they are kept');
  ok(!/A day|Tom Ek|kept under/.test(JSON.stringify(P([att({ heldCount: 1, noteTeacherOnly: true, keptNote: '3 marks for a Tom Ek are kept under A day (copy) and are not counted here.' }), mis(), con()]))), 'print: where they are kept is never on the sheet');
  eq(by(S([att(), mis({ rows: many(20), total: 20 }), con()]), 'missing').more, '+0 more'.replace('+0 more', ''), 'screen: nothing cut by the page (the reader has cut none)');

  // class column
  eq(by(P([att(), mis(), con()]), 'attendance').columns, ['Date', 'Mark'], 'print: one section: no class column');
  const two = att({ summary: [['P2: Absent', '1 absence'], ['P2: Tardy', '0 tardies'], ['P2: Excused', '0 days excused'], ['P2: Days marked', '3'], ['P5: Absent', '1 absence'], ['P5: Tardy', '0 tardies'], ['P5: Excused', '0 days excused'], ['P5: Days marked', '3']] });
  eq(by(P([two, mis(), con()]), 'attendance').columns, ['Date', 'Mark', 'Section'], 'print: several sections keep the column');

  // matched by name
  eq(by(P([att({ matchedBy: 'name' }), mis(), con()]), 'attendance').byName, false, 'print: matched by name is the teacher\'s, never on paper');
  eq(by(P([att(), mis(), con()]), 'attendance').byName, false, 'print: matched by id says nothing');
  eq(by(S([flg(), att({ matchedBy: 'name' })]), 'attendance').byName, true, 'screen: matched by name is said');

  // contacts: what was said, the follow-ups, held counts
  const said = con({ summary: [['Contacts', '1 contact'], ['Follow-ups due now', '2']], rows: [['2026-12-02', 'Email', 'Check-in', 'mom asked that dad not be told']] });
  m = P([att(), mis(), said]);
  eq([by(m, 'contacts').columns, by(m, 'contacts').rows], [['Date', 'Method', 'Reason'], [['Dec 2', 'Email', 'Check-in']]], 'print: by default only date, method and reason of a contact');
  ok(!/dad|Follow-ups/.test(all(m)), 'print: no outcome text and no follow-ups count by default');
  m = P([att(), mis(), said], { printOutcomes: true });
  eq(by(m, 'contacts').columns.length, 4, 'print: with the tick on the outcome column is there');
  ok(/dad not be told/.test(all(m)) && !/Follow-ups/.test(all(m)), 'print: with the tick on the words print, the follow-ups count still never');
  ok(/dad not be told/.test(all(S([said]))), 'screen: outcomes always show');
  // heldCount: only what may truly be this child's is "not complete"
  eq(by(P([att({ heldCount: 0, noteTeacherOnly: true, note: 'Another student entry with this name is in P5; it is not counted here.' }), mis(), con()]), 'attendance').notComplete, false, 'print: a namesake known to be another student holds nothing back');
  eq(by(P([att({ heldCount: 1, noteTeacherOnly: true, ambiguous: true, note: 'x' }), mis(), con()]), 'attendance').notComplete, true, 'print: heldCount 1 is not complete');
  m = P([att(), mis(), con({ heldCount: 0, ambiguous: true, noteTeacherOnly: true, note: 'Also on P4: the contact log keeps names only.', summary: [], rows: [], total: 0 })]);
  eq([by(m, 'contacts').notComplete, by(m, 'contacts').none], [false, 'No record found.'], 'print: contacts with no entry under the name are no record, whatever the rosters hold');
  m = P([att(), mis(), con({ heldCount: 2, ambiguous: true, note: 'x', summary: [], rows: [], total: 0 })]);
  eq(by(m, 'contacts').notComplete, true, 'print: entries held back are not complete');
  eq(by(P([att({ heldCount: 0, note: 'The date range was not understood, so nothing is shown from Attendance.', summary: [], rows: [] }), mis(), con()]), 'attendance').notComplete, false, 'print: (a reader that says heldCount 0 is believed)');
  eq(by(S([con({ ambiguous: true, heldCount: 0, note: 'x', summary: [], rows: [] })]), 'contacts').canShowHeld, false, 'screen: no "Show them anyway" when there is no entry to show');
  eq(by(S([con({ ambiguous: true, heldCount: 3, note: 'x', summary: [], rows: [] })]), 'contacts').canShowHeld, true, 'screen: "Show them anyway" when there is');
  // several classes: one line each, the section column, no '0 assignments' for a class with none
  const sumTwo = [['P2: Absent', '1 absence'], ['P2: Tardy', '2 tardies'], ['P2: Excused', '0 days excused'], ['P2: Days marked', '3'], ['P5: Absent', '0 absences'], ['P5: Tardy', '0 tardies'], ['P5: Excused', '1 day excused'], ['P5: Days marked', '1']];
  m = P([att({ summary: sumTwo, sectionCount: 2 }), mis(), con()]);
  eq(by(m, 'attendance').summary, [['P2', '1 absence, 2 tardies, 0 days excused, 3 days marked'], ['P5', '0 absences, 0 tardies, 1 day excused, 1 day marked']], 'print: a child in two classes: one line per class');
  eq(by(m, 'attendance').columns, ['Date', 'Mark', 'Section'], 'print: sectionCount 2 keeps the section column');
  eq(by(P([att({ sectionCount: 1 }), mis(), con()]), 'attendance').columns, ['Date', 'Mark'], 'print: sectionCount 1 drops the section column');
  m = P([att(), mis({ summary: [], rows: [], total: 0, note: 'No assignments are entered for this class.', heldCount: 0, sectionCount: 1 }), con()]);
  eq([by(m, 'missing').none, by(m, 'missing').summary, by(m, 'missing').notComplete, m.nothing], ['No assignments are entered for this class.', [], false, false], 'print: a class with no assignment says so (a gap, never 0 assignments)');
  eq(by(S([mis({ summary: [], rows: [], total: 0, note: 'No assignments are entered for this class.' })]), 'missing').notes, ['No assignments are entered for this class.'], 'screen: the same sentence');
  m = S([att({ summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '0']], rows: [], total: 0 })]);
  eq([by(m, 'attendance').none, by(m, 'attendance').summary], ['No attendance was marked for these dates.', []], 'screen: no day marked says what the sheet says');

  eq(by(S([att({ sectionCount: 1 })]), 'attendance').columns, ['Date', 'Mark'], 'screen: one class: no Section column');
  eq(by(S([att({ sectionCount: 2 })]), 'attendance').columns, ['Date', 'Mark', 'Section'], 'screen: several classes keep it');
  eq(by(S([att({ sectionCount: 1 })]), 'attendance').rows[0], ['Dec 24', 'Absent'], 'screen: and the rows follow');

  // screen
  m = S([flg(), att({ ambiguous: true, noteTeacherOnly: true, note: 'Held in Period 3.' }), mis(), con({ ambiguous: true, noteTeacherOnly: true, note: 'Also on P4.', rows: [], summary: [] })]);
  eq(m.sections.map(s => s.source), ['flags', 'attendance', 'missing', 'contacts'], 'screen: every source');
  eq(by(m, 'attendance').notes, ['Held in Period 3.'], 'screen: every note, class names and all');
  eq(by(m, 'contacts').canShowHeld, true, 'screen: held back contacts offer "Show them anyway"');
  eq(by(m, 'attendance').canShowHeld, false, 'screen: only contacts offer it');
  m = S([con({ ambiguous: true, heldShown: true, matchedBy: 'name', note: 'Also on P4.' })], { showHeld: true });
  eq([by(m, 'contacts').canShowHeld, by(m, 'contacts').heldWarning, by(m, 'contacts').byName], [false, 'These may be about another student of the same name', true], 'screen: shown anyway: the warning above, matched by name, no second button');
  m = P([con({ ambiguous: true, heldShown: true, matchedBy: 'name', note: 'Also on P4.' })]);
  eq([by(m, 'contacts').rows, by(m, 'contacts').heldWarning, by(m, 'contacts').notComplete], [[], '', true], 'print: even a result shown anyway prints as held back');
  eq(by(S([flg()]), 'flags').notes.length, 1, 'screen: flags say they are for the screen only');
  eq(by(S([base('contacts', { matchedBy: null, note: 'No data in Family contacts for this student.' })]), 'contacts').notes.length, 1, 'screen: the reader\'s empty note is shown');

  // junk in, no throw
  ok(V.model(null, null).sections.length === 0 && V.model([null, 5, {}, { source: 'attendance' }], { audience: 'print' }).sections.length === 1, 'junk results do not throw');

  // random: a held-back source never prints a row, a number or a note; the printed model holds no foreign string
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const pick = a => a[Math.floor(rnd() * a.length)];
  let leaks = 0;
  for (let i = 0; i < 3000; i++) {
    const held = rnd() < 0.5;
    const ex = { ambiguous: held && rnd() < 0.7, noteTeacherOnly: held && rnd() < 0.7, note: held ? pick(['Another student with this name is in ZZCLASS.', 'ZZCLASS held', 'weird ZZCLASS']) : pick(['', 'No data in X for this student.']),
      matchedBy: pick(['id', 'name', null]) };
    if (held && !ex.ambiguous && !ex.noteTeacherOnly && ex.note === '') ex.note = 'ZZCLASS';
    const res = [att(ex), mis(ex), con(ex)];
    const pm = P(res);
    pm.sections.forEach(s => { if (held && (s.rows.length || s.summary.length || !s.notComplete)) leaks++; });
    if (/ZZCLASS/.test(all(pm))) leaks++;
  }
  eq(leaks, 0, 'random: 3,000 results with held-back notes never leak a row, a number or a class');
  return { passed, bad };
}

const real = suite(SRC);
console.log(`snapshot-view: ${real.passed} passed, ${real.bad} failed`);
let failed = real.bad;

const MUTANTS = [
  ['flags printed', "if (res.teacherOnly === true || !PRINTED[res.source]) return;", ""],
  ['teacherOnly not checked', "res.teacherOnly === true || ", ""],
  ['ambiguous prints', "return res.ambiguous === true || res.noteTeacherOnly === true || rest !== '';", "return res.noteTeacherOnly === true || rest !== '';"],
  ['class note prints', "return res.ambiguous === true || res.noteTeacherOnly === true || rest !== '';", "return res.ambiguous === true || rest !== '';"],
  ['unknown note prints', "|| rest !== '';", ";"],
  ['numbers kept when held', "s.notComplete = true;", "s.notComplete = true; s.summary = res.summary;"],
  ['sheet caps ignored', "typeof o.caps[src] === 'number' ? o.caps[src] : PRINT_CAPS[src]", "PRINT_CAPS[src]"],
  ['kept note not on screen', "if (str(res.keptNote)) s.notes.push(str(res.keptNote));", ""],
  ['heldCount ignored', "if (typeof res.heldCount === 'number') return res.heldCount > 0;", ""],
  ['zero marked days read as clean', "if (noDayMarked(res)) { s.none = NO_MARKS; return s; }", ""],
  ['screen zero marked days', "if (noDayMarked(res)) { s.summary = []; s.none = NO_MARKS; }", ""],
  ['outcome always printed', "o.printOutcomes !== true && cols.length === 4", "false"],
  ['follow-ups printed', "p[0] !== 'Follow-ups due now'", "true"],
  ['matched by name printed', "s.byName = false;       // 'Matched", "// 'Matched"],
  ['no assignments read as zero', "str(res.note).indexOf(NO_ASSIGNMENTS) >= 0 &&", "false &&"],
  ['screen section column always', "res.sectionCount === 1 && s.columns.length === 3", "false"],
  ['one line per class dropped', "s.summary = s.lines ? condense(src, sum) : sum;", "s.summary = sum;"],
  ['no cap on missing', "attendance: 10, missing: 8, contacts: 5", "attendance: 10, missing: 800, contacts: 5"],
  ['class column always', "sections < 2 && cols.length === 3", "false"],
  ['matched by name hidden', "byName: res.matchedBy === 'name'", "byName: false"],
  ['200 days never said', "return open ? 'Attendance is kept for the last '", "return false ? 'Attendance is kept for the last '"],
  ['held warning dropped', "if (o.showHeld && res.heldShown) s.heldWarning = HELD_WARNING;", ""],
  ['show anyway always offered', "else if (!o.showHeld && ", "else if ("],
  ['nothing sentence blames', "' in attendance, missing work or family contacts for these dates.'", "' has no problems in attendance.'"],
];
let killed = 0;
for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { failed++; console.log(`  FAIL mutant "${name}": its text is no longer in snapshot-view.js`); continue; }
  const saved = console.log; console.log = () => {};
  let r; try { r = suite(SRC.replace(from, to)); } catch (e) { r = { bad: 1 }; }
  console.log = saved;
  if (r.bad > 0) killed++; else { failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`snapshot-view: ${killed}/${MUTANTS.length} mutants killed`);
process.exit(failed ? 1 : 0);
