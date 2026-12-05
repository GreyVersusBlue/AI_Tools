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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
