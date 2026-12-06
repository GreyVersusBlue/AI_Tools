// smoke-week-pull.mjs — 044 Sub Plan Builder pulls the day's lesson from 119 Lesson Plan Week Grid (G30 session 2, AI-193).
//
//   node Tools/sub-plan-builder/test/smoke-week-pull.mjs   (or: npm run test:sub-plan-week; port 8999)
//
// What this pins:
//   - no week plan, or one with nothing on the day on screen: the button stays hidden
//   - one class with a cell that day: the button shows, with no class list, and a press makes the topic the lesson
//     title (saying what it replaced), puts the Do Now first in the schedule, the activities after the typed lines,
//     the objective first in the overview, the homework last, and the materials into the empty materials box
//   - a second press adds nothing; materials already typed are kept
//   - two classes that day: a list names them (the grid's own class names) and the press takes the one chosen
//   - 119's key is exactly as it was after every press (044 only reads), and the page names no key of 119
//   - axe finds nothing serious with the button showing
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8999;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '044-Sub%20Plan%20Builder.html';
const KEY = 'lesson-week-grid';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const src = fs.readFileSync(path.join(SITE, 'Tools', decodeURIComponent(FILE)), 'utf8');
ok(!/(getItem|setItem|removeItem|Store\.(get|set|remove))\(\s*['"]lesson-week-grid/.test(src), '044 reads and writes no key of 119 itself (only through the provider)');

// The plan's date is a Wednesday, 2026-12-09; its week's Monday is 2026-12-07.
const WED = '2026-12-09';
const CIV = { topic: 'Checks and balances', objective: 'I can name two checks on the president.', doNow: 'Who can veto a law?', activities: 'Notes (10 min)\n- Card sort in pairs\n\n2. Exit ticket', homework: 'Read pages 112 to 115.', materials: 'Branch cards' };
const SCI = { topic: 'Cells', objective: 'I can name three organelles.', activities: 'Lab', homework: '' };
const doc = cells => ({ v: 1, data: { rows: [{ id: 'r1', name: 'Period 1 Civics', course: '' }, { id: 'r2', name: 'Period 3 Science', course: '' }], weeks: { '2026-12-07': { cells } } } });

console.log("044 — the day's lesson pulled from 119 Lesson Plan Week Grid");
const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1100, height: 1000 });
  await page.clock.setFixedTime(new Date(2026, 11, 9, 10, 0, 0));
  await page.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
  await settle(page, 400);
  eq(await page.$eval('#weekPullRow', e => e.hidden), true, 'no week plan: the button is hidden');
  let date = await page.inputValue('#planDate');
  eq(date, WED, 'the plan opens on the pinned Wednesday');

  const seed = async v => { await page.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify(d)), [KEY, v]); await page.reload({ waitUntil: 'load' }); await settle(page, 400); };
  await seed(doc({ r1: { 4: CIV } }));   // Thursday only
  eq(await page.$eval('#weekPullRow', e => e.hidden), true, 'a plan for another day only: still hidden');

  const one = doc({ r1: { 3: CIV } });
  await seed(one);
  eq(await page.$eval('#weekPullRow', e => e.hidden), false, 'a plan for the day on screen: the button shows');
  eq(await page.textContent('#weekPullBtn'), 'Pull the lesson from the week plan', 'the button says what it pulls');
  eq(await page.$eval('#weekPullPick', e => e.hidden), true, 'one class: no list');

  await page.fill('#lessonTitle', 'Old title');
  await page.fill('#scheduleText', '**Setup (5 min):** groups');
  await page.fill('#overviewText', 'A quiet day.');
  await page.fill('#materialsNote', '');
  await page.click('#weekPullBtn');
  await settle(page, 150);
  eq(await page.inputValue('#lessonTitle'), 'Checks and balances', 'the topic is the lesson title');
  eq(await page.inputValue('#scheduleText'),
    '**Do now (5 min):** Who can veto a law?\n**Setup (5 min):** groups\nNotes (10 min)\nCard sort in pairs\nExit ticket',
    'the schedule: the Do Now first, the typed line kept, then the activities, a line each, with the minutes');
  eq(await page.inputValue('#overviewText'), '**Objective:** I can name two checks on the president.\nA quiet day.\n**Homework:** Read pages 112 to 115.', 'the overview: the objective first, the homework last');
  eq(await page.inputValue('#materialsNote'), 'Branch cards', 'the empty materials box gets the materials');
  const note = await page.textContent('#weekPullNote');
  ok(/Pulled the title \(replacing "Old title"\), the Do Now, the objective, 3 agenda items, the homework and the materials from the Period 1 Civics lesson\./.test(note), 'it says what it pulled and what the title replaced (' + note + ')');

  await page.fill('#materialsNote', 'My own note');
  await page.click('#weekPullBtn');
  await settle(page, 150);
  eq(await page.inputValue('#scheduleText'),
    '**Do now (5 min):** Who can veto a law?\n**Setup (5 min):** groups\nNotes (10 min)\nCard sort in pairs\nExit ticket', 'a second press adds nothing to the schedule');
  eq(await page.inputValue('#materialsNote'), 'My own note', 'materials already typed are kept');
  eq(await page.textContent('#weekPullNote'), 'This sub plan already has everything from the week plan\u2019s lesson.', 'and it says nothing new went in');
  eq(await page.evaluate(k => localStorage.getItem(k), KEY), JSON.stringify(one), "119's key is exactly as it was");

  const both = doc({ r1: { 3: CIV }, r2: { 3: SCI } });
  await seed(both);
  eq(await page.$eval('#weekPullPick', e => e.hidden), false, 'two classes that day: a list shows');
  eq(await page.$$eval('#weekPullPick option', os => os.map(o => o.textContent)), ['Period 1 Civics', 'Period 3 Science'], 'it names the grid\'s classes');
  await page.fill('#lessonTitle', '');
  await page.fill('#scheduleText', '');
  await page.fill('#overviewText', '');
  await page.fill('#materialsNote', '');
  await page.selectOption('#weekPullPick', 'r2');
  await page.click('#weekPullBtn');
  await settle(page, 150);
  eq(await page.inputValue('#lessonTitle'), 'Cells', 'the chosen class: its topic is the title');
  eq(await page.inputValue('#scheduleText'), 'Lab', 'its activities are the schedule');
  eq(await page.inputValue('#overviewText'), '**Objective:** I can name three organelles.', 'its objective is the overview (no homework line when it has none)');
  ok(/from the Period 3 Science lesson\./.test(await page.textContent('#weekPullNote')), 'the note names the class');
  eq(await page.evaluate(k => localStorage.getItem(k), KEY), JSON.stringify(both), "119's key is still as it was");

  const bad = await a11yScan(page);
  ok(!bad || bad.length === 0, 'axe finds nothing serious ' + JSON.stringify(bad));
  await page.close();
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
