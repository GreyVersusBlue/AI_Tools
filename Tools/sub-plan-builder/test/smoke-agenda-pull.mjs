// smoke-agenda-pull.mjs — 044 Sub Plan Builder pulls the day's agenda from 107 Daily Agenda (G28).
//
//   node Tools/sub-plan-builder/test/smoke-agenda-pull.mjs   (or: npm run test:sub-plan-agenda; port 8871)
//
// What this pins:
//   - no agenda saved for the day on screen: the button stays hidden
//   - an agenda for that day: the button shows, and a press puts the Do Now first in the schedule, the agenda
//     items (with their minutes) after the lines already typed, the objective at the top of the overview, the
//     homework at its end, and the materials into the empty materials box
//   - a second press adds nothing; materials already typed are kept
//   - ticks are not carried, and 107's key is never written
//   - the page names no key of 107; axe finds nothing serious with the button showing
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8871;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '044-Sub%20Plan%20Builder.html';
const KEY = 'daily-agenda';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const src = fs.readFileSync(path.join(SITE, 'Tools', decodeURIComponent(FILE)), 'utf8');
// The provider's id is also 'daily-agenda'; what must not appear is a storage call on the key.
ok(!/(getItem|setItem|removeItem|Store\.(get|set|remove))\(\s*['"]daily-agenda/.test(src), '044 reads and writes no key of 107 itself (only through the provider)');

const DAY = {
  doNow: 'List two things you remember about the map.',
  objective: 'I can explain two causes of the fall of Rome.',
  materials: 'Chapter 4 handout',
  homework: 'Read pages 40 to 44.',
  agenda: [{ t: 'Do Now', min: 5, done: true }, { t: 'Notes on causes', min: 20 }, { t: 'Exit ticket' }]
};

console.log('044 — the day\'s agenda pulled from 107 Daily Agenda');
const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1100, height: 1000 });
  // A Wednesday morning. 044 fills its date with valueAsDate = new Date(), which is the UTC date, so on the real
  // clock after 7 pm Eastern on a Friday the plan's first day is Monday; pinning the clock keeps the fixture still.
  await page.clock.setFixedTime(new Date(2026, 11, 2, 10, 0, 0));
  await page.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
  await settle(page, 400);
  eq(await page.$eval('#agendaPullRow', e => e.hidden), true, 'no agenda saved: the button is hidden');
  // The day on screen is the first school day on or after the plan's date (044 skips the weekend).
  let date = await page.inputValue('#planDate');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(date), 'the plan has a date (' + date + ')');
  while ([0, 6].includes(new Date(date + 'T00:00:00Z').getUTCDay())) { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); date = d.toISOString().slice(0, 10); }

  const other = date === '2026-01-05' ? '2026-01-06' : '2026-01-05';
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, { v: 1, data: { current: date, defaults: { className: 'Period 3' }, days: { [other]: { doNow: 'Another day' } } } }]);
  await page.reload({ waitUntil: 'load' }); await settle(page, 400);
  eq(await page.$eval('#agendaPullRow', e => e.hidden), true, 'an agenda on another day only: still hidden');

  const stored = { v: 1, data: { current: date, defaults: { className: 'Period 3' }, days: { [date]: DAY, [other]: { doNow: 'Another day' } } } };
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, stored]);
  await page.reload({ waitUntil: 'load' }); await settle(page, 400);
  eq(await page.$eval('#agendaPullRow', e => e.hidden), false, 'an agenda for the day on screen: the button shows');
  ok(/agenda/.test(await page.textContent('#agendaPullBtn')), 'the button says what it pulls (' + await page.textContent('#agendaPullBtn') + ')');

  await page.fill('#scheduleText', '**Setup (5 min):** groups');
  await page.fill('#overviewText', 'A quiet day.');
  await page.fill('#materialsNote', '');
  await page.click('#agendaPullBtn');
  await settle(page, 150);
  eq(await page.inputValue('#scheduleText'),
    '**Do now (5 min):** List two things you remember about the map.\n**Setup (5 min):** groups\nDo Now (5 min)\nNotes on causes (20 min)\nExit ticket',
    'the schedule: the Do Now first, the typed line kept, then the agenda items with their minutes');
  eq(await page.inputValue('#overviewText'), '**Objective:** I can explain two causes of the fall of Rome.\nA quiet day.\n**Homework:** Read pages 40 to 44.', 'the overview: the objective first, the homework last');
  eq(await page.inputValue('#materialsNote'), 'Chapter 4 handout', 'the empty materials box gets the materials');
  ok(/Pulled the Do Now, the objective, 3 agenda items, the homework and the materials from Daily Agenda\./.test(await page.textContent('#agendaPullNote')), 'it says what it pulled (' + await page.textContent('#agendaPullNote') + ')');

  await page.fill('#materialsNote', 'My own note');
  await page.click('#agendaPullBtn');
  await settle(page, 150);
  eq(await page.inputValue('#scheduleText'),
    '**Do now (5 min):** List two things you remember about the map.\n**Setup (5 min):** groups\nDo Now (5 min)\nNotes on causes (20 min)\nExit ticket',
    'a second press adds nothing to the schedule');
  eq(await page.inputValue('#overviewText'), '**Objective:** I can explain two causes of the fall of Rome.\nA quiet day.\n**Homework:** Read pages 40 to 44.', 'nor to the overview');
  eq(await page.inputValue('#materialsNote'), 'My own note', 'materials already typed are kept');
  eq(await page.textContent('#agendaPullNote'), 'Everything from Daily Agenda is already on the plan.', 'and it says nothing new went in');
  eq(await page.evaluate(k => localStorage.getItem(k), KEY), JSON.stringify(stored), "107's key is exactly as it was");

  const bad = await a11yScan(page);
  ok(!bad || bad.length === 0, 'axe finds nothing serious ' + JSON.stringify(bad));
  await page.close();
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
