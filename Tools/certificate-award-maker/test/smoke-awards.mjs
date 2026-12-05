// smoke-awards.mjs — 042's year award log and "Fill from a threshold" in the
// page (improvement list G22).
//
//   node Tools/certificate-award-maker/test/smoke-awards.mjs
//
// What it pins:
//   - "Record these awards" is off with no name, on with one, in both modes
//   - recording a batch writes gvb-certificate-maker:awards with each line's own
//     title and reason over the shared ones, dated with the certificate's date;
//     recording it again adds nothing; Undo takes the recording back
//   - the "Awards this year" table counts per student across two dates, shows the
//     latest, and Remove takes one award (with an Undo)
//   - "Who has no award yet" against a saved roster, and "Put these names in the
//     batch box"
//   - Export CSV through ExportKit: header and one row per award
//   - the threshold card: 008's points (20, 25 and 31 at a minimum of 25 is two
//     lines), 033's minutes in the date range only, the reason is editable, a
//     non-empty batch box is replaced only after a confirm, and neither 008's
//     nor 033's key is written
//   - the awards card and the threshold card are not on paper (print media)
//   - no serious axe finding with the log and the threshold result showing
//
// Every name is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';

const PORT = 8856;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_ = `${BASE}/Tools/042-certificate-award-maker.html`;
const KEY = 'gvb-certificate-maker:awards';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const preset = extra => ({
  name: 'Honor Roll', theme: 'elegant', border: 'double-line', logo: '', mode: 'single', studentName: '',
  batchNames: '', awardTitle: 'Most Improved', awardTitleCustom: '', reason: 'For steady work',
  certDate: '2026-12-01', signature: 'Ms. Invented', signatureImage: '', qrUrl: '', orientation: 'landscape', perPage: 1,
  showGuides: false, stockInset: 0, ...extra,
});
const day = (iso, rows) => ({ date: iso, iso, rows: rows.map(([name, points]) => ({ name, points, pos: 0, neg: 0, goal: null, notes: [] })) });
const BPT = {
  current: 'Period 3',
  sets: {
    'Period 3': { name: 'Period 3', namesText: '', points: {}, posCount: {}, negCount: {}, goals: {}, log: [], history: [
      day('2026-11-02', [['Avery Quill', 10], ['Blake Fern', 15], ['Casey Wren', 20]]),
      day('2026-11-09', [['Avery Quill', 10], ['Blake Fern', 10], ['Casey Wren', 11]]),
      day('2026-12-20', [['Avery Quill', 90]]),
    ] },
    'Period 5': { name: 'Period 5', namesText: '', points: {}, posCount: {}, negCount: {}, goals: {}, log: [], history: [day('2026-11-03', [['Dana Moss', 400]])] },
  },
};
const SSLT = {
  'Period 3': {
    roster: ['Avery Quill', 'Blake Fern', 'Casey Wren'],
    logs: {
      'Avery Quill': [{ id: 'e1', date: '2026-10-31', book: 'Hatchet', pagesTo: 40, minutes: 500 }, { id: 'e2', date: '2026-11-04', book: 'Hatchet', pagesTo: 80, minutes: 300 }],
      'Blake Fern': [{ id: 'e3', date: '2026-11-05', book: 'Holes', pagesTo: 30, minutes: 299 }],
      'Casey Wren': [{ id: 'e4', date: '2026-12-02', book: 'Wonder', pagesTo: 30, minutes: 600 }],
    },
    finished: {}, genres: {}, weeklyGoalPages: 0, weeklyGoalMinutes: 0, rosterName: '', idNames: {},
  },
};

async function open(browser, seed, { confirm = true } = {}) {
  const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  await page.addInitScript(([s, c]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
    window.__confirms = 0;
    window.confirm = () => { window.__confirms++; return c; };
  }, [seed, confirm]);
  await page.goto(URL_, { waitUntil: 'load' });
  await settle(page);
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '[]'), KEY);
const tableRows = page => page.$$eval('#awardsBody tr', trs => trs.map(tr => [...tr.cells].slice(0, 3).map(td => td.innerText.replace(/\s+/g, ' ').trim()).join(' | ')));

const server = await serve(PORT);
const browser = await launch();
try {
  console.log('042 — awards this year');
  const base = {
    'gvb-certificate-maker:list': ['Honor Roll'],
    'gvb-certificate-maker:current': 'Honor Roll',
    'gvb-certificate-maker:data:Honor Roll': preset({}),
    np_rosters: { 'Period 3': ['Avery Quill', 'Blake Fern', 'Casey Wren', 'Dana Moss'] },
    'behavior-points-tracker-sections': BPT,
    sslt_sections_v1: SSLT,
  };
  let page = await open(browser, base);

  ok(await page.$eval('#recordBtn', b => b.disabled), 'record: off in single mode with no name');
  ok(await page.$eval('#awardsTable', t => t.hidden), 'table: hidden while the log is empty');
  ok(!(await page.$eval('#awardsEmpty', t => t.hidden)), 'table: the empty note shows');
  await page.fill('#studentName', 'Avery Quill');
  ok(!(await page.$eval('#recordBtn', b => b.disabled)), 'record: on with a name');
  await page.click('#recordBtn');
  let log = await stored(page);
  eq(log.length, 1, 'record: one certificate files one award');
  eq([log[0].name, log[0].title, log[0].reason, log[0].iso].join(' / '), 'Avery Quill / Most Improved / For steady work / 2026-12-01', 'record: name, title, reason and the certificate’s date');

  await page.click('.mode-tab[data-mode="batch"]');
  ok(await page.$eval('#recordBtn', b => b.disabled), 'record: off in batch mode with an empty box');
  await page.fill('#batchNames', 'Avery Quill\nBlake Fern, for helping a classmate | Kindness Award\n\nCasey Wren');
  ok(!(await page.$eval('#recordBtn', b => b.disabled)), 'record: on with names in the box');
  await page.click('#recordBtn');
  log = await stored(page);
  eq(log.length, 3, 'record: Avery’s repeat is skipped, Blake and Casey are added');
  const blake = log.find(e => e.name === 'Blake Fern');
  eq(blake && [blake.title, blake.reason].join(' / '), 'Kindness Award / for helping a classmate', 'record: a line’s own title and reason win');
  ok(/Recorded 2 awards \(1 already recorded, skipped\)/.test(await page.textContent('#recordMsg')), 'record: the note says what was added and skipped');
  await page.click('#recordBtn');
  eq((await stored(page)).length, 3, 'record: the same batch twice adds once');
  ok(/already recorded/.test(await page.textContent('#recordMsg')), 'record: and says so');

  /* Undo a recording */
  await page.fill('#certDate', '2026-12-08');
  await page.click('#recordBtn');
  eq((await stored(page)).length, 6, 'record: the batch on a second date adds three');
  ok(await page.isVisible('#recordUndo'), 'undo: offered after a recording');
  await page.click('#recordUndo');
  eq((await stored(page)).length, 3, 'undo: takes back exactly that recording');
  await page.click('#recordBtn');
  eq((await stored(page)).length, 6, 'record: again, for the table');

  eq((await tableRows(page)).join('\n'), [
    'Avery Quill | 2 | Most Improved Dec 8, 2026',
    'Blake Fern | 2 | Kindness Award Dec 8, 2026',
    'Casey Wren | 2 | Most Improved Dec 8, 2026',
  ].join('\n'), 'table: a row per student, the count across two dates and the latest');

  /* Remove one */
  await page.click('#awardsBody tr:first-child button');
  eq((await tableRows(page))[0], 'Avery Quill | 1 | Most Improved Dec 1, 2026', 'remove: takes the latest award only');
  await page.click('#awardsUndo');
  eq((await tableRows(page))[0], 'Avery Quill | 2 | Most Improved Dec 8, 2026', 'remove: Undo puts it back');

  /* CSV */
  const csv = await downloadText(page, '#awardsCsvBtn', { what: 'the awards CSV' });
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r\n/);
  eq(lines[0], 'Student,Award,Reason,Date', 'csv: header');
  eq(lines.length, 7, 'csv: one row per award');
  eq(lines[2], 'Avery Quill,Most Improved,For steady work,2026-12-08', 'csv: rows by student, then date');

  /* Who has no award yet */
  await page.check('#awardsNoneOnly');
  ok(/Choose a saved roster/.test(await page.textContent('#awardsMissingNote')), 'none yet: asks for a roster first');
  await page.selectOption('#awardsRoster', 'Period 3');
  await settle(page, 100);
  eq((await page.$$eval('#awardsMissing li', l => l.map(x => x.textContent))).join('|'), 'Dana Moss', 'none yet: only Dana on Period 3 has nothing');
  ok(await page.$eval('#awardsTable', t => t.hidden), 'none yet: the table is out of the way');
  await page.click('#awardsMissingFill');
  eq(await page.evaluate(() => window.__confirms), 1, 'none yet: a full batch box is replaced only after a confirm');
  eq(await page.inputValue('#batchNames'), 'Dana Moss', 'none yet: the name goes in the batch box');
  await page.uncheck('#awardsNoneOnly');

  /* Threshold: behavior points */
  console.log('042 — fill from a threshold');
  const bptBefore = await page.evaluate(() => localStorage.getItem('behavior-points-tracker-sections'));
  const ssltBefore = await page.evaluate(() => localStorage.getItem('sslt_sections_v1'));
  await page.fill('#batchNames', '');
  await page.dispatchEvent('#batchNames', 'input');
  await page.selectOption('#thSource', 'points');
  await settle(page, 50);
  eq((await page.$$eval('#thSection option', o => o.map(x => x.value))).join('|'), 'Period 3|Period 5', 'points: the sections are 008’s');
  await page.selectOption('#thSection', 'Period 3');
  await page.fill('#thFrom', '2026-11-01');
  await page.fill('#thTo', '2026-11-30');
  await page.fill('#thMin', '25');
  await page.dispatchEvent('#thMin', 'input');
  eq(await page.inputValue('#thReason'), 'for earning at least 25 behavior points', 'points: the reason follows the minimum');
  const confirmsBefore = await page.evaluate(() => window.__confirms);
  await page.click('#thFill');
  eq(await page.evaluate(() => window.__confirms), confirmsBefore, 'points: an empty box is filled without asking');
  eq(await page.inputValue('#batchNames'), 'Casey Wren, for earning at least 25 behavior points\nBlake Fern, for earning at least 25 behavior points', 'points: 20, 25 and 31 at a minimum of 25 is exactly two lines');
  ok(/2 students/.test(await page.textContent('#thMsg')), 'points: the count is shown');

  /* Threshold: reading minutes, with a typed reason */
  await page.selectOption('#thSource', 'reading');
  await settle(page, 50);
  eq((await page.$$eval('#thSection option', o => o.map(x => x.value))).join('|'), 'Period 3', 'reading: the sections are 033’s');
  await page.fill('#thMin', '300');
  await page.dispatchEvent('#thMin', 'input');
  eq(await page.inputValue('#thReason'), 'for reading at least 300 minutes', 'reading: the reason follows the source');
  await page.fill('#thReason', 'for reading 300 minutes in November');
  await page.click('#thFill');
  eq(await page.evaluate(() => window.__confirms), confirmsBefore + 1, 'reading: a full box asks first');
  eq(await page.inputValue('#batchNames'), 'Avery Quill, for reading 300 minutes in November', 'reading: minutes in range only (500 in October and 600 in December do not count), with the typed reason');

  /* A refused confirm leaves the box */
  await page.evaluate(() => { window.confirm = () => { window.__confirms++; return false; }; });
  await page.fill('#thMin', '1');
  await page.dispatchEvent('#thMin', 'input');
  await page.click('#thFill');
  eq(await page.inputValue('#batchNames'), 'Avery Quill, for reading 300 minutes in November', 'refused: the box is unchanged');
  await page.evaluate(() => { window.confirm = () => { window.__confirms++; return true; }; });

  eq(await page.evaluate(() => localStorage.getItem('behavior-points-tracker-sections')), bptBefore, 'read-only: 008’s key is untouched');
  eq(await page.evaluate(() => localStorage.getItem('sslt_sections_v1')), ssltBefore, 'read-only: 033’s key is untouched');

  /* Nobody over: a message, no fill */
  await page.fill('#thMin', '5000');
  await page.dispatchEvent('#thMin', 'input');
  await page.click('#thFill');
  ok(/No student/.test(await page.textContent('#thMsg')), 'none over: says so');
  eq(await page.inputValue('#batchNames'), 'Avery Quill, for reading 300 minutes in November', 'none over: the box is left alone');

  /* a11y with everything showing */
  const ax = await a11yScan(page);
  eq(ax.length, 0, `a11y: no serious or critical finding (${ax.map(v => v.id).join(', ')})`);

  /* Not on paper */
  await page.emulateMedia({ media: 'print' });
  const onPaper = await page.evaluate(() => ['awardsCard', 'thresholdCard'].map(id => {
    const el = document.getElementById(id); const r = el.getBoundingClientRect();
    return getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none' && r.height > 0 ? id : '';
  }).filter(Boolean));
  eq(onPaper.join(','), '', 'print: neither card is on paper');
  await page.emulateMedia({ media: 'screen' });

  ok(!page.__errs || page.__errs.length === 0, `no page errors (${(page.__errs || []).join(' | ')})`);
  await page.close();

  /* With no 008 or 033 data */
  page = await open(browser, { 'gvb-certificate-maker:data:Honor Roll': preset({}), 'gvb-certificate-maker:list': ['Honor Roll'], 'gvb-certificate-maker:current': 'Honor Roll' });
  ok(await page.$eval('#thFill', b => b.disabled), 'no data: Fill is off');
  ok(/Behavior & Points Tracker/.test(await page.textContent('#thMsg')), 'no data: says where the numbers come from');
  ok(!page.__errs || page.__errs.length === 0, `no data: no page errors (${(page.__errs || []).join(' | ')})`);
  await page.close();
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
