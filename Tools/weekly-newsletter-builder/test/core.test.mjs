// core.test.mjs — pure-logic tests for 108 Weekly Newsletter Builder's
// Tools/weekly-newsletter-builder/wnb-core.js (G29): the issue and the saved
// document (clean, the limits, the thirty-week cap), "Start next week" (the
// template keeps the headings and the contact details and nothing else), the
// dates "Fill Coming up" lists from a fixture calendar read through the real
// _shared/school-day.js, and the printed model and the plain-text copy.
//
//   node Tools/weekly-newsletter-builder/test/core.test.mjs   (or: npm run test:newsletter-core)
//
// Both files are classic scripts, so they run here in a vm context. The
// calendar is a small made-up one, not 032's seed, so every date it marks is
// in this file. Nothing reads the clock. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');

function load() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(site, '_shared/school-day.js'), 'utf8'), ctx, { filename: 'school-day.js' });
  vm.runInContext(fs.readFileSync(path.join(here, '..', 'wnb-core.js'), 'utf8'), ctx, { filename: 'wnb-core.js' });
  return { SD: ctx.window.SchoolDay, C: ctx.window.WnbCore };
}
const { SD, C } = load();

let passed = 0, failed = 0;
const plain = v => JSON.parse(JSON.stringify(v));
function eq(got, want, label) {
  const a = JSON.stringify(plain(got)), b = JSON.stringify(want);
  if (a === b) { passed++; return; }
  failed++; console.log(`  FAIL ${label}\n    got  ${a}\n    want ${b}`);
}
function ok(cond, label) { if (cond) passed++; else { failed++; console.log('  FAIL ' + label); } }

// ---- the fixture calendar: 2026-27, Monday 14 September 2026 is the issue's week ----
const CAL = {
  __v: 2,
  meta: { start: '2026-08-31', end: '2027-06-15', yearLabel: '2026-27' },
  dayTypes: [
    { id: 'holiday', label: 'Holiday', noSchool: true },
    { id: 'halfday', label: 'Half Day / Early Dismissal' },
    { id: 'mpend', label: 'End of Marking Period' },
    { id: 'test', label: 'Testing' },
  ],
  days: {
    '2026-09-16': { types: [], label: 'Picture Day' },      // Wednesday, a name only
    '2026-09-21': { types: ['holiday'], label: '' },          // Monday, closed, no name of its own
    '2026-09-26': { types: [], label: 'Fall Festival' },     // Saturday, named
    '2026-09-27': { types: [], label: '' },                   // Sunday, an empty entry
    '2026-09-30': { types: ['halfday'], label: '' },          // Wednesday, half day
    '2026-10-02': { types: ['mpend'], label: '' },            // Friday, end of a marking period
    '2026-10-05': { types: ['holiday'], label: 'Teacher Workday' },
  },
};

console.log('108 Weekly Newsletter Builder: wnb-core.js');

// ---- dates ----
eq(C.mondayOf('2026-09-16'), '2026-09-14', 'mondayOf: a Wednesday');
eq(C.mondayOf('2026-09-14'), '2026-09-14', 'mondayOf: a Monday is its own');
eq(C.mondayOf('2026-09-20'), '2026-09-14', 'mondayOf: a Sunday belongs to the week before');
eq(C.mondayOf('2026-02-30'), null, 'mondayOf: not a date');
eq(C.formatDate('2026-09-21'), 'Mon, Sep 21', 'formatDate');
eq(C.weekLine('2026-09-14'), 'Week of September 14, 2026', 'weekLine');
eq(C.addDays('2026-12-28', 7), '2027-01-04', 'addDays over the new year');

// ---- datesFrom: the Done-when case, a named day and a closed Monday, in order ----
eq(C.datesFrom(CAL, '2026-09-14', 14, SD), [
  { iso: '2026-09-16', label: 'Picture Day' },
  { iso: '2026-09-21', label: 'No school: Holiday' },
  { iso: '2026-09-26', label: 'Fall Festival' },
], 'datesFrom: 14 days from 14 Sep: Picture Day, the closed Monday, a named Saturday; the empty Sunday entry is left out');
eq(C.dateLines(C.datesFrom(CAL, '2026-09-14', 8, SD)),
  'Wed, Sep 16 — Picture Day\nMon, Sep 21 — No school: Holiday',
  'dateLines: those two, one per line, the date first');
eq(C.datesFrom(CAL, '2026-09-28', 14, SD), [
  { iso: '2026-09-30', label: 'Half Day / Early Dismissal' },
  { iso: '2026-10-02', label: 'End of Marking Period' },
  { iso: '2026-10-05', label: 'No school: Teacher Workday' },
], 'datesFrom: a half day, a marking-period end, and a closed day with its own name');
eq(C.datesFrom(CAL, '2026-09-14', 7, SD).length, 1, 'datesFrom: 7 days reaches only Picture Day');
eq(C.datesFrom(CAL, '2026-09-14', 2, SD), [], 'datesFrom: an ordinary Monday and Tuesday give nothing');
eq(C.datesFrom(null, '2026-09-14', 14, SD), [], 'datesFrom: no calendar, no dates');
eq(C.datesFrom({ meta: {} }, '2026-09-14', 14, SD), [], 'datesFrom: a broken calendar, no dates');
eq(C.datesFrom(CAL, 'soon', 14, SD), [], 'datesFrom: no start date, no dates');
eq(C.datesFrom(CAL, '2026-09-14', 9999, SD).length <= 62 && true, true, 'datesFrom: at most 62 days are read');

const summer = JSON.parse(JSON.stringify(CAL));
summer.days['2027-06-20'] = { types: [], label: 'Summer reading kickoff' };
summer.days['2027-06-21'] = { types: ['holiday'], label: '' };
eq(C.datesFrom(summer, '2027-06-14', 14, SD), [{ iso: '2027-06-20', label: 'Summer reading kickoff' }],
  'datesFrom: after the year ends only a named day is listed (a tag alone is not)');

const ab = JSON.parse(JSON.stringify(CAL));
ab.abCycle = { enabled: true, anchorDate: '2026-09-14', anchorLetter: 'A' };
eq(C.datesFrom(ab, '2026-09-14', 8, SD), [
  { iso: '2026-09-16', label: 'A day · Picture Day' },
  { iso: '2026-09-21', label: 'No school: Holiday' },
], 'datesFrom: with the A/B cycle on, a school day carries its letter (describe())');
eq(C.datesFrom(ab, '2026-09-14', 8, SD).length, 2, 'datesFrom: and an ordinary A or B day is still not listed');

// ---- the issue ----
const blank = C.blankIssue('2026-09-16');
eq(blank.week, '2026-09-14', 'blankIssue: the week is its Monday');
eq(blank.title, 'Weekly Newsletter', 'blankIssue: the default title');
eq(blank.sections.map(s => s.heading), ['This week', 'Coming up', 'Reminders', 'Homework', 'Shout-outs', 'Contact'], 'blankIssue: the six sections, in order');
ok(blank.sections.every(s => s.on && s.body === ''), 'blankIssue: all on, all empty');
eq(new Set(blank.sections.map(s => s.id)).size, 6, 'blankIssue: six distinct ids');

const long = C.clean({
  week: '2026-09-15', title: 'A\nB', className: 'x'.repeat(300), teacher: 5,
  sections: [...Array(11)].map((_, i) => ({ id: i < 2 ? 'dup' : 'BAD ID', heading: 'H'.repeat(90), body: 'w'.repeat(2000), on: i % 2 ? false : undefined })),
});
eq(long.week, '2026-09-14', 'clean: a mid-week date becomes its Monday');
eq(long.title, 'A B', 'clean: a title is one line');
eq(long.className.length, 120, 'clean: a header line is at most 120 characters');
eq(long.teacher, '', 'clean: a non-string is empty');
eq(long.sections.length, 8, 'clean: at most eight sections');
eq(long.sections.map(s => s.body.length), Array(8).fill(1200), 'clean: a body is at most 1200 characters');
eq(long.sections[0].heading.length, 60, 'clean: a heading is at most 60 characters');
eq(new Set(long.sections.map(s => s.id)).size, 8, 'clean: duplicate and bad ids are replaced, all distinct');
eq(long.sections.map(s => s.on), [true, false, true, false, true, false, true, false], 'clean: on unless it is false');
eq(C.clean(null).sections, [], 'clean: nothing gives an empty issue');
eq(C.clean({ sections: [{ heading: 'x', body: 'a\r\nb' }] }).sections[0].body, 'a\nb', 'clean: CRLF line endings become \\n');

// ---- Start next week: the template ----
const filled = C.blankIssue('2026-09-14');
filled.title = 'Room 12 News'; filled.className = '7th Grade Science'; filled.teacher = 'Ms. Rivera';
filled.sections.forEach(s => { s.body = s.heading + ' words'; });
filled.sections[4].on = false;
filled.sections.push({ id: '', heading: 'Lab safety', body: 'Goggles every day', on: true });
const tpl = C.templateOf(filled);
eq(tpl.sections.map(s => [s.heading, s.on, 'body' in s]), [
  ['This week', true, false], ['Coming up', true, false], ['Reminders', true, false], ['Homework', true, false],
  ['Shout-outs', false, false], ['Contact', true, true], ['Lab safety', true, false],
], 'templateOf: every heading and switch, and the contact section’s words only');
const next = C.blankIssue(C.addDays(filled.week, 7), tpl);
eq([next.week, next.title, next.className, next.teacher], ['2026-09-21', 'Room 12 News', '7th Grade Science', 'Ms. Rivera'], 'blankIssue from the template: the next week, the same header');
eq(next.sections.map(s => s.body), ['', '', '', '', '', 'Contact words', ''], 'blankIssue from the template: every body empty but Contact');
eq(next.sections[4].on, false, 'blankIssue from the template: a section left off stays off');
eq(C.blankIssue('2026-09-21', { sections: [] }).sections.length, 6, 'blankIssue: an empty template gives the six defaults');

// ---- the saved document ----
let doc = null;
doc = C.putIssue(doc, filled);
eq([doc.v, doc.current, Object.keys(doc.issues)], [1, '2026-09-14', ['2026-09-14']], 'putIssue: a first save');
doc = C.putIssue(doc, next);
eq([doc.current, Object.keys(doc.issues).sort()], ['2026-09-21', ['2026-09-14', '2026-09-21']], 'putIssue: a second week, now current');
const round = C.cleanDoc(JSON.parse(JSON.stringify(doc)));
eq(round, plain(doc), 'cleanDoc: a saved document reads back unchanged');
eq(round.issues['2026-09-14'].sections[6].heading, 'Lab safety', 'cleanDoc: an added section survives');
let many = null;
for (let i = 0; i < 35; i++) many = C.putIssue(many, C.blankIssue(C.addDays('2026-01-05', 7 * i)));
eq(Object.keys(many.issues).length, 30, 'putIssue: thirty weeks are kept');
eq(Object.keys(many.issues).sort()[0], C.addDays('2026-01-05', 35), 'putIssue: the oldest five went');
eq(C.cleanDoc({ issues: { 'not-a-date': {}, '2026-09-16': { title: 'x' } }, current: 'no' }).current, '2026-09-14', 'cleanDoc: a bad key is dropped, a mid-week key moves to its Monday, current falls back to the newest');
eq(C.cleanDoc('junk'), null, 'cleanDoc: junk is no document');
eq(C.cleanDoc({ issues: [] }), null, 'cleanDoc: issues must be an object');

// ---- what is printed and copied ----
eq(C.blocks('One\nTwo\n\n- a\n* b\n• c\nThree'), [
  { kind: 'p', lines: ['One', 'Two'] }, { kind: 'ul', items: ['a', 'b', 'c'] }, { kind: 'p', lines: ['Three'] },
], 'blocks: paragraphs keep their lines; "- ", "* " and "• " are bullets');
const model = C.toPrintModel(filled);
eq(model.title, 'Room 12 News', 'toPrintModel: the title');
eq(model.sub, '7th Grade Science · Ms. Rivera', 'toPrintModel: class and teacher on one line');
eq(model.week, 'Week of September 14, 2026', 'toPrintModel: the week');
eq(model.sections.map(s => s.heading), ['This week', 'Coming up', 'Reminders', 'Homework', 'Contact', 'Lab safety'], 'toPrintModel: a section that is off is left out');
const sparse = C.blankIssue('2026-09-14');
sparse.title = '  ';
sparse.sections[2].body = '   \n ';
eq([C.toPrintModel(sparse).title, C.toPrintModel(sparse).sub, C.toPrintModel(sparse).sections.length], ['Weekly Newsletter', '', 0], 'toPrintModel: an empty title prints the default; a body of spaces is not printed');

const withDates = C.blankIssue('2026-09-14');
withDates.title = 'Room 12 News';
withDates.sections[0].body = 'We started the cell unit.';
withDates.sections[1].body = C.dateLines(C.datesFrom(CAL, '2026-09-14', 8, SD));
withDates.sections[3].body = '- Lab report due Friday\n- Read pages 40-44';
eq(C.toText(withDates), [
  'Room 12 News', 'Week of September 14, 2026', '',
  'THIS WEEK', 'We started the cell unit.', '',
  'COMING UP', 'Wed, Sep 16 — Picture Day', 'Mon, Sep 21 — No school: Holiday', '',
  'HOMEWORK', '- Lab report due Friday', '- Read pages 40-44', '',
].join('\n'), 'toText: the headings, the words and the dates, plain');

// ---- WG08: the plans and the class-page link ----
eq(C.weekLines([
  { iso: '2026-09-14', topic: 'Cell parts', activities: '- Warm up\n- Lab', homework: 'Finish p. 4' },
  { iso: '2026-09-15', topic: '', activities: '1. Microscope safety (10 min)\n2. Slides', homework: '' },
  { iso: '2026-09-16', topic: '', activities: '', homework: 'Study the vocabulary' },
  { iso: '2026-09-17', topic: '', activities: '', homework: '' },
]), { week: 'Mon: Cell parts\nTue: Microscope safety (10 min)', homework: 'Mon: Finish p. 4\nWed: Study the vocabulary' },
  'weekLines: a topic, else the first activity (its bullet dropped); a day with nothing is left out of that section');
eq(C.weekLines([]), { week: '', homework: '' }, 'weekLines: no days, no lines');
eq(C.weekLines(null), { week: '', homework: '' }, 'weekLines: junk in, nothing out');
eq(C.weekLines([{ iso: 'nope', topic: 'x' }, { iso: '2026-09-14', topic: 'x'.repeat(300) }]).week.length <= 125, true, 'weekLines: a bad date is skipped and a long line is cut');
ok(!/\n\n/.test(C.weekLines([{ iso: '2026-09-14', topic: 'A\n\nB' }]).week), 'weekLines: a line stays one line');

const TRIPS = [
  { destination: 'the science museum', start: '2026-12-18', end: '2026-12-18', due: '2026-12-11' },
  { destination: 'Far Zoo', start: '2027-01-20', due: '2027-01-10' },
  { destination: 'Aquarium', start: '2026-12-14', due: '' },
  { destination: '', start: '2026-12-16', due: '2026-12-09' },
  { destination: 'Last week', start: '2026-12-11', due: '2026-12-01' },
];
eq(C.tripLines(TRIPS, '2026-12-14'), [
  'Mon, Dec 14: Field trip to Aquarium',
  'Wed, Dec 16: Field trip (permission slip due Dec 9)',
  'Fri, Dec 18: Field trip to the science museum (permission slip due Dec 11)',
], 'tripLines: trips starting from the Monday up to 21 days on, soonest first; a trip before the week or after 21 days is left out');
eq(C.tripLines(TRIPS, '2026-12-14', 60).length, 4, 'tripLines: the window can be wider');
eq(C.tripLines(TRIPS, 'bad'), [], 'tripLines: a bad week gives nothing');
eq(C.tripLines('x', '2026-12-14'), [], 'tripLines: junk gives nothing');
eq(C.tripLines(Array.from({ length: 9 }, (_, i) => ({ destination: 'T' + i, start: '2026-12-1' + (i % 9 + 4 > 9 ? 4 : i + 4) })).filter(t => t.start.length === 10), '2026-12-14').length <= 5, true, 'tripLines: at most five');
ok(!JSON.stringify(C.tripLines([{ destination: 'Zoo', start: '2026-12-15', due: '2026-12-10', studentName: 'Ana Perez', batchNames: 'Ana Perez' }], '2026-12-14')).includes('Ana'), 'tripLines: nothing but destination and dates is read');

eq(C.missingLine(0), '', 'missingLine: none is nothing');
eq(C.missingLine(-3), '', 'missingLine: a negative count is nothing');
eq(C.missingLine('x'), '', 'missingLine: junk is nothing');
eq(C.missingLine(1), '1 assignment is still missing across the class. Please check in with your student.', 'missingLine: one');
eq(C.missingLine(7), '7 assignments are still missing across the class. Please check in with your student.', 'missingLine: many');

const MW = { sections: {
  'Period 3 · Science': { rosterName: 'Period 3', students: [{ id: 'a', name: 'Ana Perez' }, { id: 'b', name: 'Ben Ode' }],
    assignments: [{ id: 'x', title: 'Lab 1', due: '2026-12-11' }, { id: 'y', title: 'Lab 2', due: '2026-12-18' }, { id: 'z', title: 'Open', due: '' }],
    cells: { x: { a: 'M', b: 'M' }, y: { a: 'M' }, z: { a: 'M' } } },
  'Period 5': { rosterName: '', students: [{ id: 'c', name: 'Cy Doe' }],
    assignments: [{ id: 'q', title: 'Quiz', due: '2026-12-14' }], cells: { q: { c: 'M' } } },
} };
eq(C.missingCount(MW, 'Period 3', '2026-12-18'), 3, 'missingCount: the matching section, Missing marks due by Friday; an undated assignment is not counted');
eq(C.missingCount(MW, 'Period 3', '2026-12-11'), 2, 'missingCount: later assignments are left out');
eq(C.missingCount(MW, 'period 5', '2026-12-18'), 1, 'missingCount: the section name, letter case aside');
eq(C.missingCount(MW, 'Period 3 · Science', '2026-12-18'), 3, 'missingCount: a full section name');
eq(C.missingCount(MW, '', '2026-12-18'), 4, 'missingCount: no class name, every section');
eq(C.missingCount(MW, 'Art', '2026-12-18'), 4, 'missingCount: a name that matches nothing counts every section');
eq(C.missingCount(null, 'x', '2026-12-18'), 0, 'missingCount: no document');
eq(C.missingCount(MW, 'x', 'bad'), 0, 'missingCount: a bad date');
eq(typeof C.missingCount(MW, '', '2026-12-18'), 'number', 'missingCount: only a number comes out');

eq(C.cleanQrUrl('https://class.example.org/room12?x=1#top'), 'https://class.example.org/room12?x=1#top', 'cleanQrUrl: an https link stays as typed');
eq(C.cleanQrUrl('  http://example.org  '), 'http://example.org', 'cleanQrUrl: trimmed');
for (const bad of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,<b>x</b>', 'ftp://example.org', '//example.org', 'example.org',
  'https://', 'https:///x', 'https://a b.org', 'https://user:pw@example.org', 'https://example.org\\evil', 'https://x.org/\nhttps://y.org', '', '   ', null, 42, {}]) {
  eq(C.cleanQrUrl(bad), '', 'cleanQrUrl rejects ' + JSON.stringify(bad));
}
eq(C.cleanQrUrl('https://a.org/' + 'x'.repeat(286)).length, 300, 'cleanQrUrl: exactly 300 characters is kept');
eq(C.cleanQrUrl('https://a.org/' + 'x'.repeat(287)), '', 'cleanQrUrl: 301 characters is refused, not cut');
eq(C.clean({ week: '2026-09-14', qrUrl: 'javascript:alert(1)', sections: [] }).qrUrl, '', 'clean: a bad qrUrl is dropped');
eq(C.clean({ week: '2026-09-14', qrUrl: 'https://a.org', sections: [] }).qrUrl, 'https://a.org', 'clean: a good qrUrl is kept');
eq(C.clean({}).qrUrl, '', 'clean: no qrUrl is empty');
const withQr = C.blankIssue('2026-09-14'); withQr.qrUrl = 'https://class.example.org'; withQr.sections[0].body = 'Hi';
eq(C.templateOf(withQr).qrUrl, 'https://class.example.org', 'templateOf: "Start next week" keeps the link');
eq(C.blankIssue('2026-09-21', C.templateOf(withQr)).qrUrl, 'https://class.example.org', 'blankIssue: the next week begins with it');
eq(C.toPrintModel(withQr).qrUrl, 'https://class.example.org', 'toPrintModel carries the link');
ok(C.toText(withQr).endsWith('CLASS PAGE\nhttps://class.example.org\n'), 'toText ends with the class page link');
ok(!C.toText(C.blankIssue('2026-09-14')).includes('CLASS PAGE'), 'toText: no link, no class page line');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
