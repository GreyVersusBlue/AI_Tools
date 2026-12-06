// smoke-week-grid.mjs — 119 Lesson Plan Week Grid in a real browser (G30 session 1, AI-188).
//
//   node Tools/lesson-plan-week-grid/test/smoke-week-grid.mjs   (npm run test:week-grid; port 8981)
//
// The spec's "Done when", in its words: a week saves and reloads; Fill from calendar adds titles
// from a fixture plan and leaves typed topics alone; Copy last week works and shifts dates; the
// print is one landscape page with no clipped cells at 5 rows; a11y clean. And beyond them: an
// untouched page saves nothing; Tab moves from cell to cell and Enter opens one in the panel;
// eight classes is the most; markup typed in is text on the grid and on paper; the calendar is
// never written; the CSV holds the week; a no-school day is named over its column; light and
// dark are both axe clean; nothing offsite is asked for.
// The clock is pinned to Thursday 2026-12-10, 10:00 local, so "this week" is Monday 2026-12-07.
// SHOTS=<folder> also saves the grid in light and dark and the print preview at 1920x1080.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';

const PORT = 8981;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/119-lesson-plan-week-grid.html';
const KEY = 'lesson-week-grid';
const CAL_KEY = 'scv_calendar_v1';
const MON = '2026-12-07', PREV = '2026-11-30', NEXT = '2026-12-14';
const SHOTS = process.env.SHOTS || '';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

/* A made-up calendar: Wednesday 2026-12-09 is a teacher work day; Civics has lessons on
   Monday, Tuesday and Thursday and does not meet Friday; Science 7 has a typed unit. */
const CAL = {
  __v: 2,
  meta: { start: '2026-08-17', end: '2027-06-04', yearLabel: '2026-27' },
  dayTypes: [{ id: 'closed', label: 'No school', noSchool: true }],
  days: { '2026-12-09': { types: ['closed'], label: 'Teacher work day' } },
  plan: { v: 1, courses: [
    { id: 'c_civ', name: 'Civics', lessons: [
      { id: 'l1', unit: 3, num: '06', letter: 'A', title: 'The three branches', on: '2026-12-07' },
      { id: 'l2', unit: 3, num: '07', letter: 'A', title: 'Checks and balances', on: '2026-12-08' },
      { id: 'l3', unit: 3, num: '08', letter: 'A', title: 'How a bill becomes a law', on: '2026-12-10' }
    ], adjustments: [], lost: [{ date: '2026-12-11', reason: 'Assembly' }] },
    { id: 'c_sci', name: 'Science 7', lessons: [], units: [{ name: 'Cells', start: '2026-12-07', end: '2026-12-18', days: 9 }] }
  ] }
};

/* An ordinary full week: five classes, every day with a topic, an objective, a Do Now,
   three activities and homework. */
const NAMES = ['Period 1 Civics', 'Period 2 Civics', 'Period 3 Science 7', 'Period 5 Civics', 'Period 6 Science 7'];
const ROWS5 = NAMES.map((name, i) => ({ id: 'r' + (i + 1), name, course: '' }));
function fullWeek() {
  const cells = {};
  ROWS5.forEach((r, i) => {
    cells[r.id] = {};
    for (let d = 1; d <= 5; d++) {
      cells[r.id][d] = {
        topic: `Lesson ${d}: the ${['branches', 'courts', 'Congress', 'president', 'review'][d - 1]} (${r.name})`,
        objective: 'I can explain how one branch checks another, with an example.',
        doNow: 'Write one rule at school and who makes it.',
        activities: 'Notes on the branches\nCard sort in pairs\nExit ticket',
        homework: 'Read pages 112 to 115 and answer question 3.',
        materials: i % 2 ? 'Branch cards' : '',
      };
    }
  });
  return { cells };
}
/* The week as a teacher really writes it (AI-193): five classes, every day with a topic, an 80-character
   objective, a 90-character Do Now, four activities, homework, materials and a standard. At 6pt with every
   field it ran to two pages; it must print on one. */
function realisticWeek() {
  const cells = {};
  ROWS5.forEach((r) => {
    cells[r.id] = {};
    for (let d = 1; d <= 5; d++) {
      cells[r.id][d] = {
        topic: `Lesson ${d}: checks and balances in the three branches`,
        objective: 'I can explain how one branch of government checks another, with an example.'.padEnd(80, '.'),
        doNow: 'Write one rule at school, who makes it, and who could change it if it were unfair to you.'.slice(0, 90),
        activities: 'Notes on the three branches\nCard sort in pairs: who checks whom\nGallery walk with sticky notes\nExit ticket: one check',
        homework: 'Read pages 112 to 115 and answer questions 3 and 4.',
        materials: 'Branch cards, chapter 6 handout, sticky notes',
        standard: 'SS.7.CG.3.3',
      };
    }
  });
  return { cells };
}
/* Six classes of the realistic week: too full for any size, so it runs to a second page. */
function overfullWeek() {
  const rows = Array.from({ length: 6 }, (_, i) => ({ id: 'r' + (i + 1), name: 'Class ' + (i + 1), course: '' }));
  const one = realisticWeek().cells.r1;
  const cells = {};
  rows.forEach((r) => { cells[r.id] = one; });
  return { rows, cells };
}
const seedDoc = (weeks, rows = ROWS5) => ({ v: 1, data: { rows, weeks } });

async function open(browser, { width = 1280, height = 900, dark = false, seed = null, cal = null } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.clock.setFixedTime(new Date(2026, 11, 10, 10, 0, 0));
  await page.addInitScript(([dark, seed, cal, key, calKey]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed) localStorage.setItem(key, JSON.stringify(seed));
    if (cal) localStorage.setItem(calKey, JSON.stringify(cal));
  }, [dark, seed, cal, KEY, CAL_KEY]);
  page.on('dialog', d => d.accept());
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const cellSel = (row, dow) => `#gridBody button[data-row="${row}"][data-dow="${dow}"]`;
const headers = page => page.$$eval('#gridHeadRow th', ths => ths.map(t => t.textContent));

const server = await serve(PORT);
const browser = await launch();
try {
  /* ── a week saves and reloads; Tab moves through the cells ── */
  {
    const page = await open(browser);
    eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
    eq(await page.inputValue('#dateInput'), MON, 'it opens on this week (its Monday)');
    ok(/Week of December 7, 2026 \(this week\)/.test(await page.textContent('#weekLine')), 'the week is named');
    eq((await headers(page)).slice(1, 3), ['MondayDec 7', 'TuesdayDec 8'], 'the columns are the days with their dates');
    eq(await stored(page), null, 'an untouched page saves nothing');
    ok(/Period 1, Thursday/.test(await page.textContent('#edHead')), 'the panel starts on today for the first class');

    await page.click(cellSel('r1', 1));
    eq(await page.evaluate(() => document.activeElement.id), 'f-topic', 'a click on a cell puts the cursor in its topic');
    await page.fill('#f-topic', 'The three branches <b>bold</b>');
    await page.fill('#f-objective', 'I can name each branch.');
    await page.fill('#f-doNow', 'Who makes the rules at school?');
    await page.fill('#f-activities', 'Notes\nCard sort\nExit ticket');
    await page.fill('#f-homework', 'Read pages 112 to 115.');
    await page.fill('#f-standard', 'SS.7.C.3.3');
    const s = await stored(page);
    eq([s.v, s.data.rows, Object.keys(s.data.weeks)], [1, [{ id: 'r1', name: 'Period 1', course: '' }], [MON]], "stored through Store's envelope: the row and one week");
    eq(s.data.weeks[MON].cells.r1[1].activities, 'Notes\nCard sort\nExit ticket', 'the activities keep their lines');
    ok(/The three branches <b>bold<\/b>/.test(await page.textContent(cellSel('r1', 1))) && (await page.$$eval('#gridBody b', x => x.length)) === 0, 'the topic shows on the grid, markup as text');
    ok(/3 activities/.test(await page.textContent(cellSel('r1', 1))), 'the cell counts its activities');

    /* a second class */
    await page.click('#addRowBtn');
    eq(await page.evaluate(() => document.activeElement.id), 'rowName-r2', 'Add a class puts the cursor in its name');
    await page.fill('#rowName-r2', 'Period 2 Science');
    eq(await page.$$eval('#gridBody tr th', t => t.map(x => x.textContent)), ['Period 1', 'Period 2 Science'], 'the grid has the two classes');
    await page.click(cellSel('r2', 3));
    await page.fill('#f-topic', 'Cells');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    eq([await page.textContent(cellSel('r1', 1) + ' .c-topic'), await page.textContent(cellSel('r2', 3) + ' .c-topic')], ['The three branches <b>bold</b>', 'Cells'], 'after a reload both cells are back');
    await page.click(cellSel('r1', 1));
    eq([await page.inputValue('#f-objective'), await page.inputValue('#f-homework'), await page.inputValue('#f-standard')], ['I can name each branch.', 'Read pages 112 to 115.', 'SS.7.C.3.3'], 'and the panel shows every field');

    /* Tab moves through the cells, Enter opens one */
    await page.focus(cellSel('r1', 1));
    await page.keyboard.press('Tab');
    eq(await page.evaluate(() => [document.activeElement.dataset.row, document.activeElement.dataset.dow]), ['r1', '2'], 'Tab goes to the next day');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    eq(await page.evaluate(() => [document.activeElement.dataset.row, document.activeElement.dataset.dow]), ['r2', '1'], 'and from Friday to the next class’s Monday');
    await page.keyboard.press('Enter');
    eq([await page.evaluate(() => document.activeElement.id), await page.textContent('#edHead')], ['f-topic', 'Period 2 Science, Monday'], 'Enter opens that cell in the panel');

    /* eight classes is the most */
    for (let i = 0; i < 6; i++) await page.click('#addRowBtn');
    eq([await page.$$eval('#gridBody tr', r => r.length), await page.isDisabled('#addRowBtn')], [8, true], 'eight classes, then Add is off');
    await page.click('#rowList button[data-del="r8"]');
    eq(await page.$$eval('#gridBody tr', r => r.length), 7, 'Remove takes a class out');

    /* clear a cell */
    await page.click(cellSel('r2', 3));
    await page.click('#clearCellBtn');
    eq((await stored(page)).data.weeks[MON].cells.r2, undefined, 'Clear this cell takes it out of storage');
    await page.close();
  }

  /* ── Fill topics from the calendar plan: titles in, typed topics alone, the calendar unwritten ── */
  {
    const rows = [{ id: 'r1', name: 'Period 1', course: 'c_civ' }, { id: 'r2', name: 'science 7', course: '' }, { id: 'r3', name: 'Advisory', course: '' }];
    const seed = seedDoc({ [MON]: { cells: { r1: { 1: { topic: 'My own Monday', objective: 'kept' } } } } }, rows);
    const page = await open(browser, { seed, cal: CAL });
    const calBefore = await page.evaluate(k => localStorage.getItem(k), CAL_KEY);
    ok(/No school: Teacher work day/.test((await headers(page))[3]), 'Wednesday’s column says there is no school');
    eq(await page.$$eval('#rowList select', s => s.map(x => x.value)), ['c_civ', '', ''], 'each class has a calendar course pick');
    await page.click('#fillBtn');
    await settle(page, 200);
    eq(await page.textContent('#msg'), 'Filled 7 topics from the calendar plan. 1 topic you typed was left as it was.', 'it says what it filled and what it kept');
    const w = (await stored(page)).data.weeks[MON].cells;
    eq([w.r1[1].topic, w.r1[1].objective, w.r1[2].topic, w.r1[4].topic, w.r1[5].topic], ['My own Monday', 'kept', 'U3-07-A Checks and balances', 'U3-08-A How a bill becomes a law', 'Does not meet: Assembly'], 'Civics: the typed topic stays, the rest come from the plan');
    eq([w.r2[1].topic, w.r2[2].topic, w.r2[4].topic, w.r2[3]], ['Cells, day 1 of 9', 'Cells, day 2 of 9', 'Cells, day 3 of 9', undefined], 'Science 7 matched by its name; nothing on the no-school day');
    eq(w.r3, undefined, 'a class with no course gets nothing');
    eq(await page.evaluate(k => localStorage.getItem(k), CAL_KEY), calBefore, 'the calendar is not written');
    await page.click('#fillBtn');
    eq(await page.textContent('#msg'), 'The calendar plan has no new topics for this week. 1 topic you typed was left as it was.', 'a second fill adds nothing');
    await page.selectOption('#rowCourse-r3', 'c_sci');
    eq((await stored(page)).data.rows[2].course, 'c_sci', 'a course picked for a class is saved');
    await page.close();
  }
  {
    const page = await open(browser);
    await page.click('#fillBtn');
    ok(/School Calendar has nothing saved on this device yet/.test(await page.textContent('#msg')), 'with no calendar it says where the plan comes from');
    eq(await stored(page), null, 'and saves nothing');
    eq(await page.$$eval('#rowList select', s => s.length), 0, 'no course pick without a plan');
    await page.close();
  }

  /* ── Copy last week: Monday to Monday, the dates move, the source stays ── */
  {
    const seed = seedDoc({ [MON]: fullWeek() });
    const page = await open(browser, { seed });
    ok(await page.isDisabled('#copyBtn'), 'Copy last week is off when last week is empty');
    await page.click('#nextWeekBtn');
    eq(await page.inputValue('#dateInput'), NEXT, 'Next goes to the next Monday');
    eq((await headers(page))[1], 'MondayDec 14', 'and the columns carry its dates');
    eq(await page.$$eval('#gridBody .c-topic', x => x.length), 0, 'that week is empty');
    await page.click('#copyBtn');
    ok(/Copied the week of December 7, 2026 into this week, each day onto the same day\./.test(await page.textContent('#msg')), 'Copy last week says what it copied');
    eq(await page.textContent(cellSel('r3', 5) + ' .c-topic'), 'Lesson 5: the review (Period 3 Science 7)', 'Friday’s plan is on the new Friday');
    const s = (await stored(page)).data.weeks;
    eq([Object.keys(s).sort(), s[NEXT].cells.r1[1].topic, s[MON].cells.r1[1].topic], [[MON, NEXT], 'Lesson 1: the branches (Period 1 Civics)', 'Lesson 1: the branches (Period 1 Civics)'], 'both weeks are stored, the source unchanged');
    await page.click(cellSel('r1', 2));
    ok(/Tuesday, December 15, 2026/.test(await page.textContent('#edWhere')), 'the copied Tuesday is dated the 15th');
    await page.click('#prevWeekBtn'); await page.click('#prevWeekBtn');
    eq(await page.inputValue('#dateInput'), PREV, 'Previous steps back a week at a time');
    await page.fill('#dateInput', '2026-12-17');
    await page.dispatchEvent('#dateInput', 'change');
    eq(await page.inputValue('#dateInput'), NEXT, 'a date picked mid-week opens its Monday');
    await page.click('#thisWeekBtn');
    eq(await page.inputValue('#dateInput'), MON, 'This week goes back');
    await page.click('#clearWeekBtn');
    eq(Object.keys((await stored(page)).data.weeks), [NEXT], 'Clear this week removes only this week');
    await page.close();
  }

  /* ── print: five classes, a full week, one landscape page, nothing clipped; the CSV ── */
  {
    const seed = seedDoc({ [MON]: fullWeek() });
    const page = await open(browser, { seed, cal: CAL, width: 1920, height: 1080 });
    if (SHOTS) await page.screenshot({ path: SHOTS + '/grid-light-1920x1080.png' });
    await page.click('#previewBtn');
    await settle(page, 800);
    const pv = await page.$eval('dialog[open]', d => d.textContent);
    ok(/Page 1 of 1|1 page/i.test(pv), 'the preview shows one page (' + pv.replace(/\s+/g, ' ').slice(0, 100) + ')');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/print-preview-1920x1080.png' });
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.emulateMedia({ media: 'print' });
    const sheet = await page.$eval('#printArea', a => ({ text: a.innerText, rows: a.querySelectorAll('tbody tr:not(.lw-head)').length, cols: a.querySelectorAll('.lw-head th').length, b: a.querySelectorAll('td b').length }));
    eq([sheet.rows, sheet.cols], [5, 6], 'the sheet is five classes by the five days');
    const pt = await page.$eval('#printArea .lw-sheet', e => parseFloat(e.style.fontSize));
    ok(pt > 6, 'an ordinary full week fits above the smallest size (' + pt + 'pt)');
    ok(/Lesson plans: week of December 7, 2026/.test(sheet.text) && /Teacher work day/.test(sheet.text) && /Card sort in pairs/.test(sheet.text), 'it has the week, the no-school note and the activities');
    const clipped = await page.$$eval('#printArea *', els => els.filter(e => { const s = getComputedStyle(e); return /hidden|clip/.test(s.overflow) && e.scrollHeight > e.clientHeight + 1; }).length);
    eq(clipped, 0, 'no clipped cell on the sheet');
    const land = await page.evaluate(() => [...document.styleSheets].some(ss => { try { return [...ss.cssRules].some(r => /@page/.test(r.cssText) && /landscape|11in 8\.5in/.test(r.cssText)); } catch (e) { return false; } }));
    ok(land, 'the page rule is landscape');
    await page.emulateMedia({ media: null });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 1, "Chromium's PDF is one page");

    const csv = await downloadText(page, '#csvBtn');
    const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r\n/);
    eq([lines.length, lines[0]], [26, 'Class,Day,Date,Topic,Objective,Do Now,Activities,Homework,Materials,Standard'], 'the CSV has a header and the 25 cells');
    ok(lines.some(l => l.startsWith('Period 1 Civics,Monday,2026-12-07,Lesson 1: the branches (Period 1 Civics)')), 'a line is the class, the day and its date');
    await page.close();
  }

  /* ── a realistic week (AI-193): one landscape page, with materials and standards left off and a note saying so ── */
  {
    const seed = seedDoc({ [MON]: realisticWeek() });
    const page = await open(browser, { seed, cal: CAL, width: 1920, height: 1080 });
    await page.click('#previewBtn');
    await settle(page, 800);
    const pv = await page.$eval('dialog[open]', d => d.textContent);
    ok(/Page 1 of 1|1 page/i.test(pv), 'a realistic five-class week: the preview shows one page (' + pv.replace(/\s+/g, ' ').slice(0, 100) + ')');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/print-preview-realistic-1920x1080.png' });
    await page.keyboard.press('Escape');
    await settle(page, 200);
    const sheet = await page.$eval('#printArea .lw-sheet', e => ({ lean: e.classList.contains('lw-lean'), tight: e.classList.contains('lw-tight'), pt: parseFloat(e.style.fontSize) }));
    ok(sheet.lean && sheet.pt >= 6, 'it drops materials and standards to fit, at ' + sheet.pt + 'pt' + (sheet.tight ? ' (tight)' : ''));
    await page.emulateMedia({ media: 'print' });
    const shown = await page.$eval('#printArea', a => ({
      extra: [...a.querySelectorAll('.lw-extra')].filter(e => getComputedStyle(e).display !== 'none').length,
      note: getComputedStyle(a.querySelector('.lw-lean-note')).display,
      acts: a.querySelectorAll('.lw-act').length, text: a.innerText }));
    eq(shown.extra, 0, 'no materials or standard line is on the sheet');
    eq(shown.note, 'block', 'a note under the table says they were left off');
    ok(shown.acts === 100 && /Gallery walk with sticky notes/.test(shown.text) && /Read pages 112 to 115/.test(shown.text), 'every activity (100) and the homework are still there');
    await page.emulateMedia({ media: null });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 1, "a realistic week: Chromium's PDF is one page");
    await page.close();
  }

  /* ── a week too full for any size runs to two pages with every field, and the header row is printed once ── */
  {
    const w = overfullWeek();
    const seed = seedDoc({ [MON]: { cells: w.cells } }, w.rows);
    const page = await open(browser, { seed, cal: CAL, width: 1920, height: 1080 });
    await page.click('#previewBtn');
    await settle(page, 800);
    const pv = await page.$eval('dialog[open]', d => d.textContent);
    ok(/Page 1 of 2/i.test(pv), 'an over-full week: the preview shows two pages (' + pv.replace(/\s+/g, ' ').slice(0, 100) + ')');
    const headers = await page.evaluate(() => {
      const dlg = document.querySelector('dialog[open]');
      let n = (dlg.innerText.match(/Monday Dec 7/g) || []).length;
      dlg.querySelectorAll('iframe').forEach((f) => { try { n += (f.contentDocument.body.innerText.match(/Monday Dec 7/g) || []).length; } catch (e) { /* none */ } });
      return n;
    });
    eq(headers, 1, 'the header row is on the preview once, not again at the foot of page 1');
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.emulateMedia({ media: 'print' });
    const full = await page.$eval('#printArea', a => ({ lean: a.querySelector('.lw-sheet').classList.contains('lw-lean'), head: a.querySelectorAll('thead').length, extra: [...a.querySelectorAll('.lw-extra')].filter(e => getComputedStyle(e).display === 'none').length }));
    eq(full.lean, false, 'when nothing fits, every field is kept (nothing is dropped)');
    eq(full.extra, 0, 'materials and standards stay on the sheet');
    eq(full.head, 0, 'the day names are not a <thead>, which the preview and a print both repeat');
    await page.emulateMedia({ media: null });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 2, 'Chromium prints it as two pages');
    await page.close();
  }

  /* ── a11y, both themes; nothing offsite ── */
  for (const dark of [false, true]) {
    const seed = seedDoc({ [MON]: fullWeek() });
    const page = await open(browser, { seed, cal: CAL, dark, width: 1920, height: 1080 });
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    const off = [];
    page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) off.push(r.url()); });
    const what = dark ? 'dark' : 'light';
    eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'light'), what, what + ': the theme is on');
    await page.click(cellSel('r2', 4));
    if (SHOTS && dark) await page.screenshot({ path: SHOTS + '/grid-dark-1920x1080.png' });
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': axe, nothing serious');
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page, 200);
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': axe on a phone, nothing serious');
    eq([errs, off], [[], []], what + ': no page error and nothing asked of another site');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
