// smoke-month.mjs — the writing prompt's "Print a month" sheet.
//
//   node Tools/writing-prompt-generator/test/smoke-month.mjs
//
// A prompt set has a start date and an order. This prints it as a Monday-to-
// Friday calendar for one month: the set's items on consecutive weekdays from
// the start date, counted exactly the way the stage's "Jump to today" counts
// them (schoolDaysSince), holidays not skipped, blank cells when the set runs
// out. The dates are worked out here independently and compared cell by cell,
// for a month that begins on a Wednesday (July 2026) and one that begins on a
// Sunday (November 2026); the sheet's page count and orientation are read from
// Chromium's own PDF.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/025-writing-prompt-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// 22 prompts of ordinary length (the bank's), the last one carrying markup a
// teacher might paste, which must print as text.
const TEXTS = [
  'Write about a time you tried something new and it did not go as planned.',
  'Tell the story of the best day you have had this year.',
  'Should students get to choose their own seats in class? Convince your teacher.',
  'Argue for or against year-round school schedules.',
  'Describe your favorite place in as much detail as possible.',
  'Describe a storm from the point of view of someone watching from a window.',
  'Explain how to do something you are really good at.',
  'Explain the rules of your favorite game or sport to someone who has never played.',
  'Write a story that begins: The last thing I expected to find in my locker was...',
  'You wake up and gravity works sideways for one day. Write about it.',
  'Write about a time you had to stand up for yourself or someone else.',
  'Should homework be optional? Take a side and defend it.',
  'Describe the school cafeteria at the busiest moment of lunch.',
  'Explain why a historical event you have studied still matters today.',
  'Write a story from the point of view of the family pet.',
  'Tell the story of a friendship that changed over time.',
  'Should cell phones be allowed in middle school? Argue your position.',
  'Describe the last five minutes before the school day ends.',
  'Explain how something you use every day actually works.',
  'Invent a new holiday and write the story of how it started.',
  'Write about a pet or animal that means a lot to you.',
  'Explain the <b>difference</b> between two things people often confuse & why.'
];
const GENRES = ['narrative', 'narrative', 'persuasive', 'persuasive', 'descriptive', 'descriptive', 'expository', 'expository', 'creative', 'creative'];
const items = TEXTS.map((text, i) => ({ id: 'm' + i, band: 'ms', genre: GENRES[i % GENRES.length], text, rubricName: null }));
const SET_NAME = 'October Daily Writing';

function seed(startDate) {
  return {
    'gvb-writing-prompts:sets': JSON.stringify([{ id: 'setM', name: SET_NAME, startDate, cursor: 0, items }]),
    'gvb-writing-prompts:activeSet': 'setM'
  };
}

/* The expected sheet, worked out without the page: every weekday of the month,
   and for a date on or after the start the item whose index is the number of
   weekdays in (start, date]. */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function expected(startDate, ym) {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const start = new Date(sy, sm - 1, sd);
  const [y, m] = ym.split('-').map(Number);
  const out = [];
  for (let d = new Date(y, m - 1, 1); d.getMonth() === m - 1; d.setDate(d.getDate() + 1)) {
    const wd = d.getDay();
    if (wd === 0 || wd === 6) continue;
    let idx = -1;
    if (d >= start) {
      idx = 0;
      for (const c = new Date(start); c < d;) { c.setDate(c.getDate() + 1); if (c.getDay() !== 0 && c.getDay() !== 6) idx++; }
    }
    out.push({ date: iso(d), day: idx >= 0 && idx < TEXTS.length ? 'Day ' + (idx + 1) : '', text: idx >= 0 && idx < TEXTS.length ? TEXTS[idx] : '' });
  }
  return out;
}

const server = await serve(PORT);
const browser = await launch();

async function openWith(store, now) {
  const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  if (now) await page.clock.setFixedTime(now);
  await page.addInitScript(s => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, store);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}

/** Builds the sheet the way the button does, without the print dialog. */
async function buildSheet(page) {
  await page.evaluate(() => {
    const orig = window.print;
    window.print = () => { window.__printed = (window.__printed || 0) + 1; };
    document.getElementById('printMonthBtn').click();
    window.print = orig;
  });
}

async function readSheet(page) {
  return page.evaluate(() => {
    const a = document.getElementById('monthPrintArea');
    return {
      active: a.classList.contains('active'),
      title: (a.querySelector('.mp-title') || {}).textContent,
      meta: (a.querySelector('.mp-meta') || {}).textContent,
      note: (a.querySelector('.mp-note') || {}).textContent,
      heads: Array.from(a.querySelectorAll('th')).map(t => t.textContent),
      rows: a.querySelectorAll('tbody tr').length,
      perRow: Array.from(a.querySelectorAll('tbody tr')).map(r => r.children.length),
      out: a.querySelectorAll('td.mp-out').length,
      outText: Array.from(a.querySelectorAll('td.mp-out')).map(t => t.textContent).join(''),
      cells: Array.from(a.querySelectorAll('.mp-cell[data-date]')).map(c => ({
        date: c.dataset.date,
        num: (c.querySelector('.mp-date') || {}).textContent,
        day: (c.querySelector('.mp-day') || {}).textContent || '',
        text: (c.querySelector('.mp-prompt') || {}).textContent || ''
      })),
      bold: a.querySelectorAll('b').length
    };
  });
}

async function pdfInfo(page) {
  const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const s = buf.toString('latin1');
  const pages = (s.match(/\/Type\s*\/Page[^s]/g) || []).length;
  const box = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(s);
  return { pages, w: box ? Math.round(+box[1]) : 0, h: box ? Math.round(+box[2]) : 0 };
}

console.log('Writing Prompt — print a month');

/* ── 1. the control: month follows the start date, refuses what it cannot print ── */
{
  const page = await openWith(seed(null));
  eq(await page.isVisible('#printMonthBtn'), true, 'the set editor shows "Print a month"');
  eq(await page.getAttribute('#setMonthInput', 'type'), 'month', 'the month picker is a month input');
  eq(await page.isDisabled('#printMonthBtn'), true, 'with no start date the button is disabled');
  eq(await page.textContent('#setMonthHint'), 'Pick a start date to print a month.', 'and says why');
  await page.fill('#setStartDate', '2026-07-01');
  await page.dispatchEvent('#setStartDate', 'change');
  eq(await page.inputValue('#setMonthInput'), '2026-07', 'picking a start date puts its month in the picker');
  eq(await page.isDisabled('#printMonthBtn'), false, 'and enables the button');
  eq(await page.textContent('#setMonthHint'), '', 'with no hint');
  await page.fill('#setMonthInput', '2026-01');
  await page.dispatchEvent('#setMonthInput', 'change');
  eq(await page.isDisabled('#printMonthBtn'), true, 'a month before the start date has nothing to print');
  eq(await page.textContent('#setMonthHint'), 'None of this set’s prompts fall in that month.', 'and says so');
  await page.fill('#setMonthInput', '2026-08');
  await page.dispatchEvent('#setMonthInput', 'change');
  eq(await page.isDisabled('#printMonthBtn'), true, 'August, after the set ran out on Jul 30, has nothing either');
  await page.fill('#setMonthInput', '2026-07');
  await page.dispatchEvent('#setMonthInput', 'change');
  eq(await page.isDisabled('#printMonthBtn'), false, 'July can print again');
  const scan = await a11yScan(page, { include: '.prompt-sets' });
  eq(scan.map(v => v.id), [], 'the prompt-set card with the month row has no serious axe violation');
  await page.close();
}

/* ── 2. a month that begins on a Wednesday: July 2026, Day 1 on Wed Jul 1 ─── */
{
  const page = await openWith(seed('2026-07-01'));
  eq(await page.inputValue('#setMonthInput'), '2026-07', 'a saved start date fills the month on load');
  await buildSheet(page);
  eq(await page.evaluate(() => window.__printed), 1, 'the button prints once');
  const sh = await readSheet(page);
  eq(sh.active, true, 'the month area is the one marked active');
  eq(sh.title, SET_NAME, 'the set name is the title');
  eq(sh.note, 'Holidays are not skipped; cross out and shift.', 'the holiday line is printed');
  eq(sh.meta, 'July 2026 · Day 1 is Wed, Jul 1, 2026 · Days 1–22 of 22 on this sheet', 'the meta line names the month, Day 1 and the range');
  eq(sh.heads, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], 'five weekday columns, Monday first');
  eq(sh.rows, 5, 'July 2026 is five weeks of weekdays');
  ok(sh.perRow.every(n => n === 5), 'every week has five cells');
  eq(sh.out, 2, 'Mon Jun 29 and Tue Jun 30 are empty cells');
  eq(sh.outText, '', 'and carry no date or prompt');
  const want = expected('2026-07-01', '2026-07');
  eq(sh.cells.map(c => c.date), want.map(c => c.date), 'every weekday of July has a cell, in order');
  eq(sh.cells.map(c => c.num), want.map(c => String(+c.date.slice(8))), 'each cell shows its date');
  eq(sh.cells.map(c => c.day), want.map(c => c.day), 'Day numbers fall on consecutive weekdays from Jul 1');
  eq(sh.cells.map(c => c.text), want.map(c => c.text), 'each prompt is on its date, Day 22 on Thu Jul 30');
  eq(sh.cells[sh.cells.length - 1], { date: '2026-07-31', num: '31', day: '', text: '' }, 'Fri Jul 31 is blank: the set ran out');
  eq(sh.bold, 0, 'a prompt with markup in it prints as text');
  ok(sh.cells.some(c => c.text.includes('<b>difference</b>')), 'the markup is shown literally');

  // the stage's "Jump to today" lands on the same Day for a pinned date
  await page.close();
  const p2 = await openWith(seed('2026-07-01'), new Date(2026, 6, 15, 9, 0));
  await p2.click('#modeTabs .pill[data-mode="sequence"]');
  await settle(p2, 200);
  await p2.click('#seqJumpBtn');
  await settle(p2, 200);
  const label = await p2.textContent('#seqDayLabel');
  const jul15 = want.find(c => c.date === '2026-07-15');
  ok(label.includes(jul15.day.replace('Day ', '')), `the stage on Wed Jul 15 shows the sheet's ${jul15.day} (stage says "${label}")`);
  eq(await p2.textContent('#stagePrompt'), jul15.text, 'and the same prompt');

  await p2.emulateMedia({ media: 'print' });
  await buildSheet(p2);
  await p2.emulateMedia({ media: 'print' });
  await settle(p2, 150);
  const vis = await p2.evaluate(() => ({
    area: getComputedStyle(document.getElementById('monthPrintArea')).display,
    poster: getComputedStyle(document.getElementById('posterPrintArea')).display,
    editor: getComputedStyle(document.querySelector('.prompt-sets')).display
  }));
  eq(vis, { area: 'block', poster: 'none', editor: 'none' }, 'in print only the month sheet shows');
  const pdf = await pdfInfo(p2);
  eq(pdf.pages, 1, '22 prompts fit one sheet');
  eq([pdf.w, pdf.h], [792, 612], 'the sheet is US Letter landscape');
  await p2.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  eq(await p2.evaluate(() => document.getElementById('monthPrintArea').classList.contains('active')), false, 'afterprint puts it away');
  await p2.close();
}

/* ── 3. a month that begins on a Sunday: November 2026, Day 1 on Mon Nov 2 ─── */
{
  const page = await openWith(seed('2026-11-02'));
  await buildSheet(page);
  const sh = await readSheet(page);
  const want = expected('2026-11-02', '2026-11');
  eq(sh.rows, 5, 'November 2026 is five weeks of weekdays');
  eq(sh.out, 4, 'Tue Dec 1 to Fri Dec 4 are empty cells in the last week');
  eq(sh.cells.map(c => c.date), want.map(c => c.date), 'every weekday of November has a cell, starting Mon Nov 2');
  eq(sh.cells[0], { date: '2026-11-02', num: '2', day: 'Day 1', text: TEXTS[0] }, 'Day 1 is Mon Nov 2');
  eq(sh.cells.map(c => c.day), want.map(c => c.day), 'Day numbers fall on consecutive weekdays');
  eq(sh.cells.map(c => c.text), want.map(c => c.text), 'each prompt is on its date');
  eq(sh.cells[sh.cells.length - 1].day, 'Day 21', 'Mon Nov 30 is Day 21');
  eq(sh.meta, 'November 2026 · Day 1 is Mon, Nov 2, 2026 · Days 1–21 of 22 on this sheet', 'Day 22 is not on this sheet, and the meta line says so');

  // December carries on where November stopped
  await page.fill('#setMonthInput', '2026-12');
  await page.dispatchEvent('#setMonthInput', 'change');
  await buildSheet(page);
  const dec = await readSheet(page);
  eq(dec.cells[0], { date: '2026-12-01', num: '1', day: 'Day 22', text: TEXTS[21] }, 'December starts with Day 22 on Tue Dec 1');
  ok(dec.cells.slice(1).every(c => !c.day && !c.text), 'and the rest of December is blank');
  eq(dec.out, 2, 'Mon Nov 30 and Fri Jan 1 are empty cells on the December sheet');
  await page.close();
}

/* ── 4. a weekend start date: counted as the stage counts it (reported, not fixed) ── */
{
  const page = await openWith(seed('2026-11-01'));
  await buildSheet(page);
  const sh = await readSheet(page);
  eq(sh.cells[0].day, 'Day 2', 'a Sunday start makes Monday Day 2, as schoolDaysSince does (HISTORY reports this)');
  eq(sh.cells.map(c => c.day), expected('2026-11-01', '2026-11').map(c => c.day), 'the rest follows the same count');
  await page.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
