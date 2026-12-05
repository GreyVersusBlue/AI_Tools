// fair-ics.test.mjs — 073's calendar file of milestone due dates (sfpt-ics.js, S28 part 1). Pure Node.
//   node Tools/science-fair-project-tracker/test/fair-ics.test.mjs   (npm run test:fair-ics)
// Names are made up. Exits 1 on any failure.
import '../sfpt-ics.js';
import * as Scv from '../../school-calendar/scv-ics.js';

const I = globalThis.SfptIcs;
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const STAMP = new Date(Date.UTC(2026, 11, 5, 13, 4, 5));

const ROSTER = ['Ada Quill', 'Bram Finch', 'Cora Lark', 'Dev Moss'];
const tracker = (over = {}) => ({
  id: 'tabc123', name: 'Fair 2027',
  roster: ROSTER,
  milestones: [
    { id: 'm1', name: 'Question & Hypothesis', due: '2027-02-12' },
    { id: 'm2', name: 'Board', due: '' },
    { id: 'm3', name: 'Data, tables; graphs\nand notes', due: '2027-03-31' },
  ],
  done: { 'Ada Quill|m1': true, 'Bram Finch|m1': true, 'Ada Quill|m3': true },
  notes: { 'Cora Lark|m1': 'needs a variable' },
  ...over,
});
const lines = text => I.unfold(text).filter(Boolean);
const events = text => {
  const out = []; let cur = null;
  for (const l of lines(text)) {
    if (l === 'BEGIN:VEVENT') cur = {};
    else if (l === 'END:VEVENT') { out.push(cur); cur = null; }
    else if (cur) { const i = l.indexOf(':'); cur[l.slice(0, i)] = l.slice(i + 1); }
  }
  return out;
};

console.log('Science Fair Project Tracker — calendar file');

/* 1. dates: all-day, DTEND the next day */
{
  const ics = I.write(tracker(), { stamp: STAMP });
  const ev = events(ics);
  eq(ev.length, 2, 'two dated milestones give two events; the one with no date is skipped');
  eq(ev[0]['DTSTART;VALUE=DATE'], '20270212', 'due 2027-02-12 -> DTSTART;VALUE=DATE:20270212');
  eq(ev[0]['DTEND;VALUE=DATE'], '20270213', 'DTEND is the next day, 20270213');
  eq(ev[1]['DTSTART;VALUE=DATE'], '20270331', 'second event starts 20270331');
  eq(ev[1]['DTEND;VALUE=DATE'], '20270401', 'a month end rolls to 20270401');
  ok(!/DTSTART:|DTSTART;TZID|T\d{6}(?!Z)/.test(ics.replace(/DTSTAMP:\S+/g, '')), 'no event has a time of day or a time zone');
  eq(events(I.write(tracker({ milestones: [{ id: 'y', name: 'Leap', due: '2028-02-28' }, { id: 'z', name: 'Year end', due: '2027-12-31' }] }), { stamp: STAMP }))
    .map(e => e['DTEND;VALUE=DATE']), ['20280229', '20280101'], 'leap day and year end roll correctly');
  eq(I.dated(tracker({ milestones: [{ id: 'a', due: '2027-02-30' }, { id: 'b', due: 'soon' }, { id: 'c', due: '2027-2-3' }] })).length, 0,
    'an impossible or malformed date is skipped, not guessed');
  eq(ev[0].SUMMARY, 'Fair 2027: Question & Hypothesis', 'SUMMARY is "<tracker>: <milestone>"');
  eq(ev[0].DTSTAMP, '20261205T130405Z', 'DTSTAMP is the handed-in stamp, in UTC');
}

/* 2. escaping: commas, semicolons and newlines */
{
  const ics = I.write(tracker(), { stamp: STAMP });
  const ev = events(ics);
  eq(ev[1].SUMMARY, 'Fair 2027: Data\\, tables\\; graphs\\nand notes', 'comma, semicolon and newline in a name are escaped');
  eq(Scv.unescapeText(ev[1].SUMMARY), 'Fair 2027: Data, tables; graphs\nand notes', 'unescaping restores the name');
  const odd = 'Back\\slash, semi; colon\r\nCRLF\rCR';
  for (const s of [odd, '', 'plain', 'a,b;c\nd']) eq(I.escapeText(s), Scv.escapeText(s), `escapeText matches scv-ics.js for ${JSON.stringify(s)}`);
}

/* 3. folding: 75 octets, CRLF, unfold restores */
{
  const long = 'Ünïcödé 🧪 microscope slide preparation, staining; and a very long milestone name that keeps going and going for the fold';
  const t = tracker({ name: 'Period 3 — 7th grade science fair, East Middle', milestones: [{ id: 'm9', name: long, due: '2027-04-01' }] });
  const ics = I.write(t, { stamp: STAMP, includeNames: true });
  const raw = ics.split('\r\n');
  ok(ics.endsWith('\r\n') && !/[^\r]\n/.test(ics), 'every line ends in CRLF');
  const over = raw.filter(l => Buffer.byteLength(l, 'utf8') > 75);
  eq(over.length, 0, 'no line exceeds 75 octets');
  ok(raw.some(l => l.startsWith(' ')), 'the long summary was folded');
  const summary = lines(ics).find(l => l.startsWith('SUMMARY:')).slice(8);
  eq(Scv.unescapeText(summary), t.name + ': ' + long, 'unfolding then unescaping restores the text');
  eq(I.unfold(ics), Scv.unfold(ics), 'unfold matches scv-ics.js');
  for (const s of [long, 'x'.repeat(200), '🧪'.repeat(40), 'SUMMARY:' + 'é'.repeat(80)]) eq(I.foldLine(s), Scv.foldLine(s), 'foldLine matches scv-ics.js');
  ok(!raw.some(l => /[\uD800-\uDBFF]$/.test(l)), 'a fold never splits a character');
}

/* 4. names: off by default, on only when asked */
{
  const off = I.write(tracker(), { stamp: STAMP });
  ok(ROSTER.every(n => !off.includes(n) && !I.unfold(off).join('').includes(n)), 'with names off the file holds no roster name');
  const offDefault = I.write(tracker(), { stamp: STAMP, includeNames: false });
  eq(offDefault, off, 'includeNames: false is the default');
  const ev = events(off);
  eq(Scv.unescapeText(ev[0].DESCRIPTION), '2 of 4 students not done yet.', 'the description is a count');
  eq(Scv.unescapeText(ev[1].DESCRIPTION), '3 of 4 students not done yet.', 'counted per milestone');
  const on = events(I.write(tracker(), { stamp: STAMP, includeNames: true }));
  eq(Scv.unescapeText(on[0].DESCRIPTION), '2 of 4 students not done yet.\nNot done yet: Cora Lark, Dev Moss.', 'with names on, the not-done names follow the count');
  ok(!I.write(tracker(), { stamp: STAMP, includeNames: true }).includes('needs a variable'), 'a status note never goes in the file');
  eq(Scv.unescapeText(events(I.write(tracker({ done: { 'Ada Quill|m1': true, 'Bram Finch|m1': true, 'Cora Lark|m1': true, 'Dev Moss|m1': true } }), { stamp: STAMP }))[0].DESCRIPTION),
    'All 4 students done.', 'everyone done says so');
  eq(events(I.write(tracker({ roster: [] }), { stamp: STAMP }))[0].DESCRIPTION, undefined, 'no roster, no description');
}

/* 5. UIDs: unique, stable */
{
  const a = events(I.write(tracker(), { stamp: STAMP })).map(e => e.UID);
  const b = events(I.write(tracker(), { stamp: new Date(Date.UTC(2027, 0, 9)) })).map(e => e.UID);
  eq(a, ['sfpt-tabc123-m1@aspermylessonplan.com', 'sfpt-tabc123-m3@aspermylessonplan.com'], 'UID is sfpt-<tracker>-<milestone>@aspermylessonplan.com');
  eq(new Set(a).size, a.length, 'UIDs are unique');
  eq(a, b, 'UIDs are the same across two exports');
  eq(I.write(tracker(), { stamp: STAMP }), I.write(tracker(), { stamp: STAMP }), 'the same tracker and stamp give the same bytes');
  const dup = events(I.write(tracker({ milestones: [{ id: 'm1', name: 'A', due: '2027-01-01' }, { id: 'm1', name: 'B', due: '2027-01-02' }] }), { stamp: STAMP })).map(e => e.UID);
  eq(new Set(dup).size, 2, 'two milestones with one id still get two UIDs');
  const evil = events(I.write(tracker({ id: 't1\r\nX:Y@z', milestones: [{ id: 'm 1;,', name: 'A', due: '2027-01-01' }] }), { stamp: STAMP }))[0].UID;
  eq(evil, 'sfpt-t1XYz-m1@aspermylessonplan.com', 'an odd id is reduced to letters, digits, - and _');
}

/* 6. the calendar wrapper */
{
  const ls = lines(I.write(tracker(), { stamp: STAMP }));
  eq(ls[0], 'BEGIN:VCALENDAR', 'starts BEGIN:VCALENDAR');
  eq(ls[ls.length - 1], 'END:VCALENDAR', 'ends END:VCALENDAR');
  ok(ls.includes('VERSION:2.0') && ls.includes('PRODID:' + I.PRODID), 'VERSION and PRODID present');
  eq(events(I.write(tracker({ milestones: [{ id: 'a', name: 'x', due: '' }] }), { stamp: STAMP })).length, 0, 'no dated milestone, no event');
  eq(I.dated({}).length, 0, 'an empty tracker has nothing dated');
}

console.log(`  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
