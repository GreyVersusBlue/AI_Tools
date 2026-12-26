// snapshot-view.test.mjs — Tools/class-roster-hub/snapshot-view.js: what the Student snapshot card shows the
// teacher and what its printed sheet may carry to a family (WG01 part b). Pure Node (vm).
//
//   node Tools/class-roster-hub/test/snapshot-view.test.mjs   (npm run test:snapshot-view)
//
// Pins: the print model never holds a flag, a teacherOnly result, a note that names a class, the text of any
// note but the 200-day sentence, or a number of a source with something held back ('Some records are not shown here' (the
// line to a family) instead); nothing found is said as that, never as a clean record (no 'No record', no
// '0 absences'), a child with nothing gets one sentence, every sheet ends with the line 'only what was found'; caps and '+N more'; the class column only for several sections;
// 'Matched by name'; the screen holds every note, the flags and the questions (the groups, a tick under each; the tick for what was said
// only once a contact is ticked); a contacts result nobody was asked about never prints. Then 3,000 random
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
  const con = (extra = {}) => base('contacts', { summary: [['Contacts', '1 contact']], columns: ['Date', 'Method', 'Reason', 'Outcome'], rows: [['2026-12-02', 'Email', 'Check-in', 'Sent']], total: 1, asked: true, ...extra });
  const G = (key, extra = {}) => ({ key, counted: false, head: '3 marks for Tom Ek under A day (copy)', n: 1, columns: ['Date', 'Mark'], rows: [['2026-12-02', 'Absent']], total: 1, ...extra });
  const GC = (key, extra = {}) => G(key, { head: '1 entry for Tom Ek', columns: ['Date', 'Method', 'Reason', 'Outcome'], rows: [['2026-12-02', 'Email', 'Check-in', 'mom asked that dad not be told']], ...extra });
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
  const r = V.NOT_COMPLETE; eq(r, 'Some records are not shown here. We can go over them together.', 'the neutral line, in the teacher\'s hand to a family');

  // render: the words reach the DOM through textContent
  const nodes = [];
  const doc = { createElement: t => { const e = { tag: t, children: [], className: '', _t: '', set textContent(v) { this._t = String(v); this.children = []; }, get textContent() { return this._t; }, appendChild(x) { this.children.push(x); return x; }, setAttribute() {} }; nodes.push(e); return e; }, createTextNode: t => ({ tag: '#text', _t: t }) };
  const box = doc.createElement('div');
  V.render(doc, box, P([att({ ambiguous: true, noteTeacherOnly: true, note: 'x' }), mis(), con()]), 'print');
  const texts = []; const walk = n => { if (n._t) texts.push(n._t); (n.children || []).forEach(walk); }; walk(box);
  ok(texts.includes('Some records are not shown here. We can go over them together.'), 'render: the neutral line is on the sheet');
  // which section says what: only contacts with none printed have their own line; some ticked and some not: the neutral line, for them too
  {
    const said = (m, src) => { const b = doc.createElement('div'); V.render(doc, b, m, 'print'); const at = (m.nothingText ? 1 : 0) + m.sections.findIndex(x => x.source === src), out = []; const go = n => { if (n._t) out.push(n._t); (n.children || []).forEach(go); }; go(b.children[at]); return [out.includes(V.NOT_COMPLETE), out.includes(V.CONTACTS_OFF)]; };
    const two = P([att({ heldCount: 1 }), mis({ heldCount: 1 }), con({ asked: true, included: 0, heldCount: 2, rows: [], total: 0 })]);
    eq([said(two, 'attendance'), said(two, 'missing'), said(two, 'contacts')], [[true, false], [true, false], [false, true]], 'render: attendance and missing work say that some records are not shown, contacts that they are not listed');
    eq(said(P([con({ asked: true, included: 1, heldCount: 1 })]), 'contacts'), [true, false], 'render: one contact group ticked and one not: the neutral line');
    eq(said(P([con({ asked: true, included: 1, heldCount: 0 })]), 'contacts'), [false, false], 'render: all contacts ticked: no line');
  }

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
  const none = (s) => base(s, { matchedBy: null, note: V.NO_RECORD });
  m = P([flg(), none('attendance'), none('missing'), none('contacts')]);
  eq([m.nothing, m.sections, m.nothingText], [true, [], 'Nothing was found under this name in attendance, missing work or family contacts for these dates.'], 'print: a child with nothing gets one sentence that is true in every world, and no empty sections');
  eq(by(P([none('attendance'), mis(), con()]), 'attendance').none, 'Nothing was found under this name for these dates.', 'print: a source with nothing says what was found, not that there is no record');
  eq([V.FOOT, P([att(), mis(), con()]).foot, m.foot, S([att()]).foot], ['This page shows only what was found under this name. If something seems to be missing, please ask.', V.FOOT, V.FOOT, ''], 'print: every sheet ends with the line, the screen does not');
  eq(V.NO_RECORD, (() => { const x = {}; x.globalThis = x; vm.createContext(x); vm.runInContext(MOD, x); eq(V.NO_ASSIGNMENTS, x.StudentSnapshot.NO_ASSIGNMENTS, 'the words for no assignment are the reader\'s'); return x.StudentSnapshot.NOTHING; })(), 'the words for nothing are the reader\'s');
  {
    const zero = [att({ summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '12']], rows: [], total: 0 }), mis({ summary: [['Missing', '0 assignments'], ['Turned in late', '0 assignments']], rows: [], total: 0 }), con({ summary: [['Contacts', '0 contacts'], ['Follow-ups due now', '0']], rows: [], total: 0 })];
    const pz = P(zero), sz = S(zero);
    eq(pz.sections.map(x => x.summary.map(y => y[1])), [['none found', 'none found', 'none found', '12'], ['none found', 'none found'], []], 'print: a total of 0 says what was found');
    eq(by(pz, 'contacts').none, V.NO_RECORD, 'print: no contact in the dates');
    eq(sz.sections.map(x => x.summary.map(y => y[1])), [['none found', 'none found', 'none found', '12'], ['none found', 'none found'], ['none found', '0']], 'screen: the same words');
    ok(!/nothing is recorded|no record|\b0 (absences|tardies|days|assignments|contacts)/i.test(all(pz) + all(sz)), 'print and screen: no word of a clean record');
  }
  m = P([none('attendance'), none('missing'), con({ ambiguous: true, noteTeacherOnly: true, note: 'x', rows: [], summary: [] })]);
  eq(m.nothing, false, 'print: a held-back source is never "nothing"');
  m = P([att({ summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '0']], rows: [], total: 0 }), mis(), con()]);
  eq([by(m, 'attendance').summary, by(m, 'attendance').none], [[], 'No attendance marks were found under this name for these dates.'], 'print: no marked day is a gap, not zero absences');
  m = P([att({ summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '12']], rows: [], total: 0 }), mis(), con()]);
  eq(by(m, 'attendance').summary.length, 4, 'print: marked days and no absence: the numbers stay');

  // caps
  const many = n => Array.from({ length: n }, (_, i) => ['Work ' + i, '2026-12-0' + (1 + i % 9), 'P2']);
  m = P([att(), mis({ rows: many(20), total: 20 }), con({ rows: many(5).map(r => ['2026-12-01', 'Email', 'a', 'b']), total: 9 })]);
  eq([by(m, 'missing').rows.length, by(m, 'missing').more, by(m, 'contacts').rows.length, by(m, 'contacts').more], [8, '+12 more', 5, '+4 more'], 'print: capped, +N more from the total');
  m = P([att(), mis({ rows: many(20), total: 20 }), con()], { caps: { attendance: 3, missing: 14, contacts: 1 } });
  eq([by(m, 'missing').rows.length, by(m, 'missing').more, by(m, 'contacts').rows.length], [14, '+6 more', 1], 'print: the sheet\'s own caps (opts.caps) raise or lower the rows, +N more from the total');
  // the questions: only on the screen
  eq(by(S([att({ heldCount: 0, noteTeacherOnly: true, leftNote: 'P1 still has Tom Ek.' })]), 'attendance').notes, ['P1 still has Tom Ek.'], 'screen: a name left in the list of the class');
  m = P([att({ heldCount: 0, noteTeacherOnly: true, leftNote: 'P1 still has Tom Ek.' }), mis(), con()]);
  eq([/Tom Ek/.test(all(m)), by(m, 'attendance').notComplete], [false, false], 'print: ... is not on the sheet and holds nothing back');
  ok(!/A day|Tom Ek|These are/.test(all(P([att({ heldCount: 1, noteTeacherOnly: true, groups: [G('k1')] }), mis(), con({ groups: [GC('c1')] })]))), 'print: a question is never on the sheet');
  {
    const ask = (rs, o = {}) => by(S(rs, { name: 'Marco Polo', ...o }), rs[0].source).ask;
    let q = ask([att({ heldCount: 2, groups: [G('k1'), G('k2')] })], { ticks: { attendance: { k2: true }, missing: { k1: true } } });
    eq(q.groups.map(g => [g.head, g.rows, g.label, g.on, g.warn]), [['3 marks for Tom Ek under A day (copy)', [['Dec 2', 'Absent']], 'These are about Marco Polo. Print them too.', false, V.HELD_WARNING], ['3 marks for Tom Ek under A day (copy)', [['Dec 2', 'Absent']], 'These are about Marco Polo. Print them too.', true, '']], 'screen: each group as it is stored, its tick, the warning once');
    eq([q.lead, q.after, q.moreText, q.said], ['', 'Without a tick, the sheet says that some records are not shown.', '', null], 'screen: what the sheet says without a tick');
    eq(ask([att({ groups: [] })]), null, 'screen: nothing to ask, no question');
    eq(ask([att({ groups: [G('k1')], moreGroups: 3 })]).moreText, '3 more lists are in Attendance. Open it to see them.', 'screen: more than fits: open the tool');
    eq(ask([att({ groups: [G('k1')], moreGroups: 1 })]).moreText, '1 more list is in Attendance. Open it to see it.', 'screen: one more');
    q = ask([att({ groups: [G('k1', { rows: Array.from({ length: 14 }, () => ['2026-12-02', 'Absent']), total: 14 })] })]);
    eq([q.groups[0].rows.length, q.groups[0].more], [10, '+4 more'], 'screen: a long list of marks is cut and says so');
    q = ask([con({ asked: false, groups: [GC('c1', { counted: true }), GC('c2')] })]);
    eq([q.lead, q.after, q.groups.map(g => [g.label, g.warn]), q.said], ['The contact log goes by name, so none of these print until you tick them.', '', [['These are about Marco Polo. Print them.', ''], ['These are about Marco Polo. Print them too.', V.HELD_WARNING]], null], 'screen: contacts: the counted ones without a warning; what was said is not offered yet');
    eq(ask([con({ asked: false, groups: [GC('c1', { counted: true })] })], { ticks: { contacts: { c1: true } } }).said, { label: 'Print what was said, too', on: false, note: 'These notes print word for word. Read them first.' }, 'screen: what was said is offered once a contact is ticked, and is off');
    eq(ask([con({ asked: false, groups: [GC('c1')] })], { said: true }).said, null, 'screen: no tick for what was said without a contact');
    eq(ask([con({ asked: false, groups: [GC('c1')] })], { ticks: { contacts: { c1: 'yes' } } }).groups[0].on, false, 'screen: only the boolean true is a tick');
    const sc = by(S([con({ asked: false, groups: [GC('c1', { counted: true })] })]), 'contacts');
    eq([sc.rows, sc.more], [[], ''], 'screen: every contact stands in its group, not twice');
    eq(by(S([con({ asked: false, total: 0, rows: [], summary: [['Contacts', '0 contacts'], ['Follow-ups due now', '1']], groups: [GC('c2')] })]), 'contacts').summary, [['Follow-ups due now', '1']], 'screen: never "none found" over a list of contacts');
    const zero = [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '0']];
    const z = by(S([att({ summary: zero, rows: [], total: 0, heldCount: 1, groups: [G('k1')] })]), 'attendance');
    eq([z.none, z.summary, z.ask.groups.length], ['', [], 1], 'screen: "no attendance marks were found" never stands over a list of marks');
    eq(by(S([att({ rows: Array.from({ length: 14 }, () => ['2026-12-02', 'Absent', 'P2']), total: 14 })]), 'attendance').more, '+4 more', 'screen: the marks are cut at ten');
    // the sheet, from the ticks
    m = P([att({ heldCount: 1, included: 1, groups: [G('k1'), G('k2')] }), mis(), con()]);
    eq([by(m, 'attendance').notComplete, by(m, 'attendance').rows.length, by(m, 'attendance').summary.length], [true, 2, 4], 'print: one of two ticked: it prints, under the line for the other');
    m = P([att({ heldCount: 0, included: 1, groups: [G('k1')] }), mis(), con()]);
    eq([by(m, 'attendance').notComplete, by(m, 'attendance').rows.length], [false, 2], 'print: all ticked: the line is gone');
    m = P([att(), mis(), con({ asked: false, heldCount: 0, groups: [GC('c1', { counted: true })] })]);
    eq([by(m, 'contacts').notComplete, by(m, 'contacts').rows, by(m, 'contacts').summary], [true, [], []], 'print: contacts nobody was asked about do not print, proved or not');
    m = P([att(), mis(), con({ asked: true, heldCount: 1, rows: [], summary: [], total: 0, groups: [GC('c1', { counted: true })] })]);
    eq([by(m, 'contacts').notComplete, by(m, 'contacts').rows, by(m, 'contacts').none], [true, [], ''], 'print: contacts asked about and not ticked: the line');
  }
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
  ok(/dad not be told/.test(all(S([con({ asked: false, groups: [GC('c1')] })]))), 'screen: outcomes always show');
  // heldCount: only what may truly be this child's is "not complete"
  eq(by(P([att({ heldCount: 0, noteTeacherOnly: true, note: 'Another student entry with this name is in P5; it is not counted here.' }), mis(), con()]), 'attendance').notComplete, false, 'print: a namesake known to be another student holds nothing back');
  eq(by(P([att({ heldCount: 1, noteTeacherOnly: true, ambiguous: true, note: 'x' }), mis(), con()]), 'attendance').notComplete, true, 'print: heldCount 1 is not complete');
  {   // fix pass 5: what is proved prints, the line directly under its numbers
    const order = rs => { const b = doc.createElement('div'); V.render(doc, b, P(rs), 'print'); return b.children[0].children.map(e => e.className || e.tag); };
    const ph = by(P([att({ heldCount: 1 }), mis(), con()]), 'attendance');
    eq([ph.notComplete, ph.summary.length, ph.rows.length], [true, 4, 2], 'print: proved and held: the proved numbers and rows, and the line');
    eq(order([att({ heldCount: 1 })]), ['snap-h', 'snap-sum', 'snap-notcomplete', 'snap-table'], 'render: the line stands directly under the numbers, before the rows');
    eq(order([mis({ heldCount: 1 })]), ['snap-h', 'snap-sum', 'snap-notcomplete', 'snap-table'], 'render: the same for missing work');
    const mh = by(P([mis({ heldCount: 2 })]), 'missing');
    eq([mh.notComplete, mh.rows.length], [true, 1], 'print: missing work, proved and held');
    const zeroA = [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '0']], zeroM = [['Missing', '0 assignments'], ['Turned in late', '0 assignments']];
    [att({ heldCount: 1, summary: zeroA, rows: [], total: 0 }), mis({ heldCount: 1, summary: zeroM, rows: [], total: 0 }), mis({ heldCount: 1, summary: [], rows: [], total: 0, note: V.NO_ASSIGNMENTS }), att({ heldCount: 1, summary: [], rows: [], total: 0 })].forEach((q, n) => {
      const z = P([q]).sections[0]; eq([z.notComplete, z.summary, z.rows, z.none], [true, [], [], ''], 'print: nothing proved and something held: the line alone (' + n + ')'); });
    const late = by(P([mis({ heldCount: 1, summary: [['Missing', '0 assignments'], ['Turned in late', '1 assignment']], rows: [], total: 0 })]), 'missing');
    eq([late.notComplete, late.summary], [true, [['Missing', 'none found'], ['Turned in late', '1 assignment']]], 'print: one thing late is proved');
    const pres = by(P([att({ heldCount: 1, summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '12']], rows: [], total: 0 })]), 'attendance');
    eq([pres.notComplete, pres.summary.length], [true, 4], 'print: twelve days marked present are proved');
    eq(by(P([con({ heldCount: 2, included: 0, rows: [], total: 0, summary: [['Contacts', '0 contacts']] })]), 'contacts').summary, [], 'print: contacts, none ticked: the line alone');
  }
  m = P([att(), mis(), con({ heldCount: 0, ambiguous: true, noteTeacherOnly: true, note: 'Also on P4: the contact log keeps names only.', summary: [], rows: [], total: 0 })]);
  eq([by(m, 'contacts').notComplete, by(m, 'contacts').none], [false, 'Nothing was found under this name for these dates.'], 'print: contacts with no entry under the name: nothing was found, whatever the rosters hold');
  m = P([att(), mis(), con({ heldCount: 2, ambiguous: true, note: 'x', summary: [], rows: [], total: 0 })]);
  eq(by(m, 'contacts').notComplete, true, 'print: entries held back are not complete');
  eq(by(P([att({ heldCount: 0, note: 'The date range was not understood, so nothing is shown from Attendance.', summary: [], rows: [] }), mis(), con()]), 'attendance').notComplete, false, 'print: (a reader that says heldCount 0 is believed)');
  // several classes: one line each, the section column, no '0 assignments' for a class with none
  const sumTwo = [['P2: Absent', '1 absence'], ['P2: Tardy', '2 tardies'], ['P2: Excused', '0 days excused'], ['P2: Days marked', '3'], ['P5: Absent', '0 absences'], ['P5: Tardy', '0 tardies'], ['P5: Excused', '1 day excused'], ['P5: Days marked', '1']];
  m = P([att({ summary: sumTwo, sectionCount: 2 }), mis(), con()]);
  eq(by(m, 'attendance').summary, [['P2', '1 absence, 2 tardies, no excused days found, 3 days marked'], ['P5', 'no absences found, no tardies found, 1 day excused, 1 day marked']], 'print: a child in two classes: one line per class');
  eq(by(m, 'attendance').columns, ['Date', 'Mark', 'Section'], 'print: sectionCount 2 keeps the section column');
  eq(by(P([att({ sectionCount: 1 }), mis(), con()]), 'attendance').columns, ['Date', 'Mark'], 'print: sectionCount 1 drops the section column');
  m = P([att(), mis({ summary: [], rows: [], total: 0, note: 'No assignments were found under this name for these dates.', heldCount: 0, sectionCount: 1 }), con()]);
  eq([by(m, 'missing').none, by(m, 'missing').summary, by(m, 'missing').notComplete, m.nothing], ['No assignments were found under this name for these dates.', [], false, false], 'print: a class with no assignment says so (a gap, never 0 assignments)');
  eq(by(S([mis({ summary: [], rows: [], total: 0, note: 'No assignments were found under this name for these dates.' })]), 'missing').notes, ['No assignments were found under this name for these dates.'], 'screen: the same sentence');
  m = S([att({ summary: [['Absent', '0 absences'], ['Tardy', '0 tardies'], ['Excused', '0 days excused'], ['Days marked', '0']], rows: [], total: 0 })]);
  eq([by(m, 'attendance').none, by(m, 'attendance').summary], ['No attendance marks were found under this name for these dates.', []], 'screen: no day marked says what the sheet says');

  eq(by(S([att({ sectionCount: 1 })]), 'attendance').columns, ['Date', 'Mark'], 'screen: one class: no Section column');
  eq(by(S([att({ sectionCount: 2 })]), 'attendance').columns, ['Date', 'Mark', 'Section'], 'screen: several classes keep it');
  eq(by(S([att({ sectionCount: 1 })]), 'attendance').rows[0], ['Dec 24', 'Absent'], 'screen: and the rows follow');

  // screen
  m = S([flg(), att({ ambiguous: true, noteTeacherOnly: true, note: 'Held in Period 3.' }), mis(), con({ ambiguous: true, noteTeacherOnly: true, note: 'Also on P4.', rows: [], summary: [] })]);
  eq(m.sections.map(s => s.source), ['flags', 'attendance', 'missing', 'contacts'], 'screen: every source');
  eq(by(m, 'attendance').notes, ['Held in Period 3.'], 'screen: every note, class names and all');
  eq(by(S([flg()]), 'flags').notes.length, 1, 'screen: flags say they are for the screen only');
  eq(by(S([base('contacts', { matchedBy: null, note: V.NO_RECORD })]), 'contacts').notes.length, 1, 'screen: the reader\'s empty note is shown');

  // junk in, no throw
  ok(V.model(null, null).sections.length === 0 && V.model([null, 5, {}, { source: 'attendance' }], { audience: 'print' }).nothing, 'junk results do not throw');

  // random: a held-back source never prints a row, a number or a note; the printed model holds no foreign string
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const pick = a => a[Math.floor(rnd() * a.length)];
  let leaks = 0;
  for (let i = 0; i < 3000; i++) {
    const held = rnd() < 0.5;
    const ex = { ambiguous: held && rnd() < 0.7, noteTeacherOnly: held && rnd() < 0.7, note: held ? pick(['Another student with this name is in ZZCLASS.', 'ZZCLASS held', 'weird ZZCLASS']) : pick(['', V.NO_RECORD]),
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
  ['numbers kept when nothing is proved', "if (!proved(res)) return s;", "s.summary = res.summary; if (!proved(res)) return s;"],
  ['sheet caps ignored', "typeof o.caps[src] === 'number' ? o.caps[src] : PRINT_CAPS[src]", "PRINT_CAPS[src]"],
  ['heldCount ignored', "if (typeof res.heldCount === 'number') return res.heldCount > 0;", ""],
  ['zero marked days read as clean', "if (noDayMarked(res)) { s.none = NO_MARKS; return s; }", ""],
  ['screen zero marked days', "s.summary = []; s.none = s.ask ? '' : NO_MARKS;", ""],
  ['no marks said over a list of marks', "s.none = s.ask ? '' : NO_MARKS;", "s.none = NO_MARKS;"],
  ['none found said over a list of contacts', "if (s.ask && res.total === 0)", "if (false)"],
  ['the contacts line stands when some print', "print && !s.rows.length ? CONTACTS_OFF", "print ? CONTACTS_OFF"],
  ['the contacts line stands everywhere', "s.source === 'contacts' && print && !s.rows.length ? CONTACTS_OFF", "print && !s.rows.length ? CONTACTS_OFF"],
  ['contacts print unasked', "if (src === 'contacts' && res.asked !== true &&", "if (false &&"],
  ['the proved rows dropped when something is held', "if (!proved(res)) return s;", "return s;"],
  ['the proved rows dropped until a tick', "if (!proved(res)) return s;", "if (!(res.included > 0)) return s;"],
  ['zeros beside the line', "if (!proved(res)) return s;", "if (!hasRecord(res)) return s;"],
  ['a result that does not say what it left out prints', "if (typeof res.heldCount !== 'number' || ", "if ("],
  ['contacts beside the line, none ticked', "return res.included > 0;", "return true;"],
  ['no line when proved rows print', "s.notComplete = true;     // something that", "s.notComplete = !proved(res);     // something that"],
  ['the line after the rows', "      if (s.rows.length) box.appendChild(table(doc, s.columns", "      if (s.rows.length) box.children.splice(-1, 0, table(doc, s.columns"],
  ['every tick shows as on', "var is = Object", "var is = true || Object"],
  ['the ticks of another source', "isObj(o.ticks) && isObj(o.ticks[src]) ? o.ticks[src] : {}", "isObj(o.ticks) ? Object.assign({}, o.ticks.attendance, o.ticks.missing, o.ticks.contacts) : {}"],
  ['what was said is offered from the start', "if (contacts && any)", "if (contacts)"],
  ['what was said starts on', "on: o.said === true", "on: true"],
  ['more than fits is not said', "if (res.moreGroups > 0)", "if (false)"],
  ['the counted contacts carry the warning', "g.counted !== true && !warned", "!warned"],
  ['contacts twice on the screen', "      rows = [];\n", ""],
  ['outcome always printed', "o.printOutcomes !== true && cols.length === 4", "false"],
  ['follow-ups printed', "p[0] !== 'Follow-ups due now'", "true"],
  ['matched by name printed', "s.byName = false;       // 'Matched", "// 'Matched"],
  ['no assignments read as zero', "str(res.note).indexOf(NO_ASSIGNMENTS) >= 0 &&", "false &&"],
  ['screen section column always', "res.sectionCount === 1 && s.columns.length === 3", "false"],
  ['one line per class dropped', "s.lines ? condense(src, sum) : sum.map(", "sum.map("],
  ['a zero total printed as a zero', "sum.map(function (p) { return [p[0], found(p[1])]; });", "sum;"],
  ['a zero total shown as a zero', ": found(str(p[1]))]; });\n    s.columns", ": str(p[1])]; });\n    s.columns"],
  ['a zero in the one line per class', "function part(v, words) { return /^0( |$)/.test(v)", "function part(v, words) { return false"],
  ['no last line', "out.foot = FOOT;", ""],
  ['the name left in the list not on screen', "if (str(res.leftNote)) s.notes.push(str(res.leftNote));", ""],
  ['zero contacts', "|| (src === 'contacts' && res.total === 0)", ""],
  ['nothing: three empty sections too', "out.nothingText = NOTHING_AT_ALL; out.sections = [];", "out.nothingText = NOTHING_AT_ALL;"],
  ['no cap on missing', "attendance: 10, missing: 8, contacts: 5", "attendance: 10, missing: 800, contacts: 5"],
  ['class column always', "sections < 2 && cols.length === 3", "false"],
  ['matched by name hidden', "byName: res.matchedBy === 'name'", "byName: false"],
  ['200 days never said', "return open ? 'Attendance is kept for the last '", "return false ? 'Attendance is kept for the last '"],
  ['held warning dropped', "warn: warn ? HELD_WARNING : ''", "warn: ''"],
  ['a clean record is claimed', "'Nothing was found under this name for these dates.'", "'No record found.'"],
  ['a clean record is claimed for a child with nothing', "'Nothing was found under this name in attendance, missing", "'Nothing is recorded in attendance, missing"],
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
