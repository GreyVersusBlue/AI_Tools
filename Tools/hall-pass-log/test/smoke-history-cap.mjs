// smoke-history-cap.mjs — the Digital Hall Pass log's history cap (F5).
//
//   node Tools/hall-pass-log/test/smoke-history-cap.mjs
//
// The archived history holds HISTORY_LIMIT days (200: a school year). It used
// to hold 90 and drop the oldest day without a word. Now, when archiving would
// drop a day, a dialog names that day and its passes and offers it as a CSV
// first: Cancel changes nothing, "Archive without downloading" drops exactly
// one day, "Download it, then archive" saves that day's trips and then drops
// it. With one day of room left there is no dialog and nothing is dropped. A save
// the browser refuses (storage full) is said on the page, not swallowed.
//
// The history is seeded straight into localStorage, in the shape
// smoke-export.mjs seeds. Exits 1 on any failure.

import { serve, launch, prepPage, settle, downloadText } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 8794;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/001-hall-pass-log.html';
const LIMIT = 200;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
await answers(page); // the plain question on a history with room

console.log('Digital Hall Pass — history cap and trim dialog');

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 300);

/** Seeds `days` archived days (oldest last, each with day-numbered trips) and one trip today. */
async function seed(days) {
  await page.evaluate((days) => {
    const KEY = 'hall-pass-log-sections';
    const store = JSON.parse(localStorage.getItem(KEY));
    const current = store.sets[store.current];
    const DAY = 86400000;
    const history = [];
    for (let back = 1; back <= days; back++) {
      const d = new Date(Date.now() - back * DAY);
      const rows = [];
      // The oldest day carries three trips, one with a comma in its note; the rest one each.
      const n = back === days ? 3 : 1;
      for (let i = 0; i < n; i++) {
        rows.push({ name: 'Student ' + back + '-' + i, destLabel: 'Restroom', outStr: '9:1' + i + ' AM',
          outMs: d.getTime(), outHour: 9, inStr: '9:2' + i + ' AM', durationMin: 10 + i,
          note: i === 2 ? 'nurse, then office' : '' });
      }
      history.push({ date: 'Day ' + back, dateMs: d.getTime(), rows });
    }
    current.history = history;
    current.outNow = [];
    current.log = [{ id: 'a', name: 'Today Kid', destLabel: 'Restroom', outStr: '10:02 AM', outMs: Date.now() - 3600000,
      outHour: 10, inStr: '10:07 AM', durationMin: 5, note: '' }];
    localStorage.setItem(KEY, JSON.stringify(store));
  }, days);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
}

const stored = () => page.evaluate(() => {
  const store = JSON.parse(localStorage.getItem('hall-pass-log-sections'));
  const s = store.sets[store.current];
  return { days: s.history.length, newest: s.history[0].date, oldest: s.history[s.history.length - 1].date,
    today: s.log.length, newestRows: s.history[0].rows.length };
});
const dialogOpen = () => page.evaluate(() => document.getElementById('trimDialog').open);

/* ── 199 days: room for one more, no dialog, nothing dropped ─────────────── */
await seed(LIMIT - 1);
await page.click('#archiveBtn');
await settle(page, 200);
ok(!(await dialogOpen()), 'with one day of room the trim dialog does not open');
let s = await stored();
eq(s.days, LIMIT, 'archiving into the last free day keeps every day');
eq(s.oldest, 'Day ' + (LIMIT - 1), 'and the oldest day is still there');
eq(s.today, 0, 'today\'s log was archived');

/* ── 200 days: the dialog names the oldest day ───────────────────────────── */
await seed(LIMIT);
await page.click('#archiveBtn');
await settle(page, 200);
ok(await dialogOpen(), 'with a full history the trim dialog opens');
const text = await page.textContent('#trimText');
ok(text.includes('Day ' + LIMIT), 'the dialog names the oldest day: ' + text);
ok(text.includes('3 passes'), 'and how many passes it holds');
ok(text.includes('(' + LIMIT + ' days)'), 'and the size of the history');
eq(await page.evaluate(() => document.activeElement && document.activeElement.id), 'trimCancelBtn',
  'Cancel has the focus, so Enter archives nothing');

/* Cancel changes nothing */
await page.click('#trimCancelBtn');
await settle(page, 200);
ok(!(await dialogOpen()), 'Cancel closes the dialog');
s = await stored();
eq(s.days, LIMIT, 'Cancel keeps every archived day');
eq(s.oldest, 'Day ' + LIMIT, 'including the oldest');
eq(s.today, 1, 'and today\'s log');

/* Escape is Cancel too */
await page.click('#archiveBtn');
await settle(page, 200);
await page.keyboard.press('Escape');
await settle(page, 200);
s = await stored();
ok(!(await dialogOpen()) && s.days === LIMIT && s.today === 1, 'Escape closes the dialog and archives nothing');

/* Archive without downloading drops exactly one day */
await page.click('#archiveBtn');
await settle(page, 200);
await page.click('#trimArchiveBtn');
await settle(page, 200);
s = await stored();
eq(s.days, LIMIT, 'archiving a full history keeps it at the cap');
eq(s.oldest, 'Day ' + (LIMIT - 1), 'exactly one day, the oldest, was dropped');
eq(s.newestRows, 1, 'today is the newest day');
eq(s.today, 0, 'and today\'s log was archived');
const msg = await page.textContent('#msg');
ok(msg.includes('Day ' + LIMIT) && msg.includes('left the history'), 'the status line names the dropped day: ' + msg);

/* Download it, then archive */
await seed(LIMIT);
await page.click('#archiveBtn');
await settle(page, 200);
let fileName = null;
await page.exposeFunction('__noteName', n => { fileName = n; });
await page.evaluate(() => {
  const real = ExportKit.download;
  ExportKit.download = function (data, name, type) { window.__noteName(name); return real.apply(this, arguments); };
});
const csv = await downloadText(page, '#trimDownloadBtn', { what: 'the oldest day\'s CSV' });
await settle(page, 300);
// (Blob.text() strips a BOM as it decodes, so the BOM is smoke-export.mjs's to check, on a real download.)
const lines = csv.replace(/^﻿/, '').trim().split(/\r?\n/);
eq(lines[0], 'Date,Student,Destination,Out,Back,Minutes,Note', 'the CSV has the range report\'s detail header, no Period column');
eq(lines.length, 4, 'it carries the oldest day\'s three trips');
ok(lines.slice(1).every(l => l.startsWith('Day ' + LIMIT + ',')), 'every row is from the dropped day');
ok(lines.some(l => l.includes('"nurse, then office"')), 'a note with a comma survives');
const setSlug = await page.evaluate(() => JSON.parse(localStorage.getItem('hall-pass-log-sections')).current
  .replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase());
eq(fileName, setSlug + '-oldest-day-day-' + LIMIT + '.csv', 'the file is named for the set and the dropped day');
s = await stored();
eq(s.days, LIMIT, 'after the download the history is still at the cap');
eq(s.oldest, 'Day ' + (LIMIT - 1), 'and the downloaded day is the one that went');
eq(s.today, 0, 'and today was archived');
ok((await page.textContent('#msg')).includes('CSV was downloaded'), 'the status line says the CSV was downloaded');

/* ── a full browser store is said, not swallowed (what keeps 200 days safe) ── */
await seed(3);
await page.evaluate(() => {
  Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
});
await page.click('#archiveBtn');
await settle(page, 200);
const quotaMsg = await page.textContent('#msg');
ok(/Couldn.t save/.test(quotaMsg) && !/Day archived/.test(quotaMsg), 'a failed save tells the teacher: ' + quotaMsg);
eq(await page.getAttribute('#msg', 'class'), 'error', 'as an error');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
