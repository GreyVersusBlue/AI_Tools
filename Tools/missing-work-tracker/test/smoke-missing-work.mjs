// smoke-missing-work.mjs — 124 Missing-Work Tracker in a real browser (G26, AI-195).
//
//   node Tools/missing-work-tracker/test/smoke-missing-work.mjs   (npm run test:missing-work; port 9001)
//
// The spec's "Done when", in its words: cell cycling and counts are right; a student with no
// M is absent from the slips; the print has one slip per student with misses and no clipped
// boxes; CSV round-trips the grid; mwt_v1 is student data (the registry and the rollover suites
// hold that); the tool is a11y-clean. And beyond them: an untouched page saves nothing; a class
// is built from typed names through the page and its marks reload; a roster loaded again keeps
// its marks; the keyboard moves between cells; the note home copies (and falls back to a visible
// box); the feed into 068 logs only names on 068's roster, once a day, and 068 shows them and
// picks up an entry added in another tab; markup typed in is text; light and dark are axe clean;
// nothing offsite is asked for.
// The clock is pinned to Thursday 2026-12-10, 10:00 local.
// SHOTS=<folder> also saves the grid (light and dark), the Missing list, the print preview and
// 068 at 1920x1080.

import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import fs from 'node:fs';

const PORT = 9001;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/124-missing-work-tracker.html';
const URL_068 = BASE + '/Tools/068-parent-contact-log.html';
const KEY = 'mwt_v1';
const SHOTS = process.env.SHOTS || '';
const TODAY = '2026-12-10';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

// the model, for reading the CSV back
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../mw-core.js', import.meta.url), 'utf8'), ctx);
const MW = ctx.window.MissingWork;
void createRequire;

const STUDENTS = ['Ana Ruiz', 'Ben Okafor', 'Cy Lin', 'Dee Walker', 'Eli Park', 'Fay Gomez', 'Gus Romero', 'Hana Cho'];
const ASSIGN = [['a1', 'Ch. 4 worksheet', '2026-12-01'], ['a2', 'Lab report', '2026-12-03'], ['a3', 'Vocabulary quiz corrections', ''], ['a4', 'Map project', '2026-12-08']];
const SECTION = () => ({
  rosterName: 'Period 3',
  students: STUDENTS.map((n, i) => ({ id: 'k' + (i + 1), name: n })),
  assignments: ASSIGN.map(([id, title, due]) => ({ id, title, due })),
  cells: {
    a1: { k1: 'M', k2: 'M', k3: 'L', k5: 'E', k6: 'M' },
    a2: { k1: 'M', k4: 'M', k6: 'M', k7: 'L' },
    a3: { k1: 'M', k6: 'M' },
    a4: { k2: 'M', k8: 'E' },
  },
});
// Ana 3, Fay 3, Ben 2, Dee 1; Cy, Eli, Gus, Hana none
const seedDoc = () => ({ v: 1, data: { v: 1, current: 'Period 3 Science', teacher: 'Ms. Reed', sections: { 'Period 3 Science': SECTION() } } });

async function open(browser, { width = 1280, height = 900, dark = false, seed = null, extra = {}, url = URL_PAGE } = {}) {
  const page = await prepPage(browser, BASE, { width, height, permissions: ['clipboard-read', 'clipboard-write'] });
  await page.clock.setFixedTime(new Date(2026, 11, 10, 10, 0, 0));
  await page.addInitScript(([dark, seed, extra, key]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed) localStorage.setItem(key, JSON.stringify(seed));
    Object.keys(extra).forEach(k => localStorage.setItem(k, JSON.stringify(extra[k])));
  }, [dark, seed, extra, KEY]);
  await answers(page);
  await page.goto(url, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const cell = (sid, aid) => `#gridBody button.cell[data-sid="${sid}"][data-aid="${aid}"]`;
const names = page => page.$$eval('#stuList h3 span:first-child', s => s.map(x => x.textContent));

const server = await serve(PORT);
const browser = await launch();
try {
  /* ── a first visit: nothing saved; a class built through the page; cycling and counts ── */
  {
    const page = await open(browser);
    eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
    eq(await stored(page), null, 'an untouched page saves nothing');
    ok(/Add a class to begin/.test(await page.textContent('#gridEmpty')), 'the empty grid says what to do first');
    await page.fill('#newSection', 'Period 3 Science');
    await page.click('#addSectionBtn');
    eq(await page.inputValue('#sectionSelect'), 'Period 3 Science', 'Add class selects the new class');
    await page.fill('#namesBox', 'Ana Ruiz\nBen Okafor\nana ruiz\nCy <b>Lin</b>');
    await page.click('#useNamesBtn');
    eq((await stored(page)).data.sections['Period 3 Science'].students.map(s => s.name), ['Ana Ruiz', 'Ben Okafor', 'Cy <b>Lin</b>'], 'typed names are used once each, markup kept as text');
    await page.fill('#newDue', '2026-12-01');
    await page.fill('#newTitle', 'Chapter 4 worksheet');
    await page.press('#newTitle', 'Enter');
    eq(await page.inputValue('#newTitle'), '', 'Enter in the title adds the assignment');
    await page.fill('#newTitle', 'Lab report');
    await page.click('#addABtn');
    eq(await page.$$eval('#gridBody tr', r => r.length), 3, 'the grid has a row per student');
    eq((await page.$$eval('#gridHead th', t => t.map(x => x.textContent))).slice(0, 2), ['Student', 'Missing'], 'the grid has its fixed columns');
    eq(await page.$$eval('#gridBody b', b => b.length), 0, 'markup typed in is text on the grid');

    const c = cell('s1', 'a1');
    const seen = [];
    for (let i = 0; i < 4; i++) { await page.click(c); seen.push(await page.textContent(c)); }
    eq(seen, ['M', 'L', 'E', ''], 'a cell cycles M, L, E, blank');
    await page.click(c);
    ok(/Ana Ruiz, Chapter 4 worksheet: Missing/.test(await page.getAttribute(c, 'aria-label')), 'a cell is named for its student, assignment and mark');
    await page.click(cell('s1', 'a2'));
    await page.click(cell('s2', 'a1'));
    eq(await page.$$eval('#gridBody td.tot', t => t.map(x => x.textContent)), ['2', '1', ''], 'the row totals count Missing');
    eq(await page.$$eval('#gridFoot td', t => t.map(x => x.textContent)), ['3', '2', '1'], 'the foot counts Missing in all and for each assignment');
    await page.click(cell('s3', 'a1')); await page.click(cell('s3', 'a1'));
    eq((await page.$$eval('#gridFoot td', t => t.map(x => x.textContent))), ['3', '2', '1'], 'a Late mark is not counted as Missing');
    const s = await stored(page);
    eq(s.data.sections['Period 3 Science'].cells, { a1: { s1: 'M', s2: 'M', s3: 'L' }, a2: { s1: 'M' } }, 'the marks are saved by student id and assignment id');
    await page.reload({ waitUntil: 'load' });
    await settle(page, 300);
    eq(await page.textContent(cell('s1', 'a1')), 'M', 'the marks are there after a reload');

    // arrow keys move between cells
    await page.focus(cell('s1', 'a1'));
    await page.keyboard.press('ArrowDown');
    eq(await page.evaluate(() => document.activeElement.getAttribute('data-sid') + document.activeElement.getAttribute('data-aid')), 's2a1', 'ArrowDown moves to the next student');
    await page.keyboard.press('ArrowRight');
    eq(await page.evaluate(() => document.activeElement.getAttribute('data-sid') + document.activeElement.getAttribute('data-aid')), 's2a2', 'ArrowRight moves to the next assignment');
    await page.keyboard.press('Enter');
    eq(await page.textContent(cell('s2', 'a2')), 'M', 'Enter taps the cell under the cursor');

    // an assignment renamed and one removed
    await page.click('#setupSummary');
    await page.fill('#at-a2', 'Lab write-up');
    await page.dispatchEvent('#at-a2', 'change');
    ok(/Lab write-up/.test(await page.textContent('#gridHead')), 'a renamed assignment is renamed on the grid');
    await page.click('button[aria-label="Remove Lab write-up"]');
    eq(await page.$$eval('#gridHead th[data-a]', t => t.length), 1, 'Remove takes the assignment off the grid');
    eq(Object.keys((await stored(page)).data.sections['Period 3 Science'].cells), ['a1'], '...and its marks out of storage');
    await page.close();
  }

  /* ── a roster with no ids, loaded again in another order, keeps its marks ── */
  {
    const own = JSON.parse(JSON.stringify(seedDoc()).replace(/"k(\d)"/g, '"s$1"'));      // the ids 124 gives where the roster has none
    const page = await open(browser, { seed: own, extra: { np_rosters: { 'Period 3': ['Hana Cho', 'Ana Ruiz', 'Zed New'] } } });
    await page.click('#setupSummary');
    await page.selectOption('#rosterSelect', 'Period 3');
    await page.click('#useRosterBtn');
    if (await page.$('#leaveAsk[open]')) await page.click('#leaveAsk [data-answer="remove"]');   // AI-499: some who hold marks leave, so the page asks
    const sec = (await stored(page)).data.sections['Period 3 Science'];
    eq(sec.students.map(s => s.name), ['Hana Cho', 'Ana Ruiz', 'Zed New'], 'the roster is the class now');
    eq([sec.cells.a1.s1, sec.cells.a2.s1, sec.cells.a4.s8], ['M', 'M', 'E'], 'a student who is still there keeps their marks, whatever their place');
    ok(!JSON.stringify(sec.cells).includes('s2'), "and a student who is gone takes theirs, on the answer");
    await page.close();
  }

  /* ── the Missing list, the slips and the class list ── */
  {
    const page = await open(browser, { seed: seedDoc(), width: 1920, height: 1080 });
    if (SHOTS) await page.screenshot({ path: SHOTS + '/grid-light-1920x1080.png' });
    await page.click('#listTab');
    eq(await names(page), ['Ana Ruiz', 'Fay Gomez', 'Ben Okafor', 'Dee Walker'], 'the Missing list: most missing first, ties by name; Late and Excused never count');
    ok(!(await page.textContent('#stuList')).includes('Cy Lin'), 'a student with no M is not on the list');
    ok(/4 students have missing work: 9 missing in all/.test(await page.textContent('#summary')), 'the summary counts students and Missing marks (' + (await page.textContent('#summary')) + ')');
    await page.selectOption('#sortSel', 'name');
    eq(await names(page), ['Ana Ruiz', 'Ben Okafor', 'Dee Walker', 'Fay Gomez'], 'sorted by name');
    await page.check('#twoPlus');
    eq(await names(page), ['Ana Ruiz', 'Ben Okafor', 'Fay Gomez'], '2 or more keeps three');
    await page.uncheck('#twoPlus');
    await page.selectOption('#sortSel', 'count');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/missing-list-1920x1080.png' });

    // copy a note home
    await page.click('button[aria-label="Copy the note home for Ana Ruiz"]');
    await settle(page, 200);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    ok(clip.startsWith('Subject: Missing work for Ana Ruiz in Period 3 Science\n') && clip.includes('- Ch. 4 worksheet (due Dec 1)') && clip.includes('- Vocabulary quiz corrections\n') && clip.includes('as of December 10, 2026') && clip.trimEnd().endsWith('Ms. Reed'), 'the note home is the wording of 085, with her three assignments and the teacher\'s name');
    ok(!clip.includes('Map project'), 'and only what is missing');
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); });
    await page.click('button[aria-label="Copy the note home for Ben Okafor"]');
    ok(await page.$('#stuList textarea') !== null && /Missing work for Ben Okafor/.test(await page.inputValue('#stuList textarea')), 'with no clipboard the note is shown in a box to copy');

    // preview and print
    await page.click('#previewSlipsBtn');
    await settle(page, 800);
    const pv = await page.$eval('dialog[open]', d => d.textContent);
    ok(/Page 1 of 2/i.test(pv), 'four slips preview as two pages (' + pv.replace(/\s+/g, ' ').slice(0, 90) + ')');
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.emulateMedia({ media: 'print' });
    const slips = await page.$$eval('#printArea .mw-slip', s => s.map(x => x.querySelector('h2').textContent));
    eq(slips, ['Missing work: Ana Ruiz', 'Missing work: Ben Okafor', 'Missing work: Dee Walker', 'Missing work: Fay Gomez'], 'one slip per student with a Missing, none for the others');
    const inkText = await page.$eval('#printArea', a => a.innerText);
    ok(/Ch\. 4 worksheet \(due Dec 1\)/.test(inkText) && /Ms\. Reed/.test(inkText), 'a slip lists the assignments with their due dates and signs it');
    const clipped = await page.$$eval('#printArea *', els => els.filter(e => { const s = getComputedStyle(e); return /hidden|clip/.test(s.overflow) && e.scrollHeight > e.clientHeight + 1; }).length);
    eq(clipped, 0, 'no clipped box on the slips');
    await page.emulateMedia({ media: null });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 2, "Chromium's PDF of the slips is two pages");

    await page.click('#previewClassBtn');
    await settle(page, 800);
    const pv2 = await page.$eval('dialog[open]', d => d.textContent);
    ok(/Page 1 of 1/i.test(pv2), 'the class list is one page (' + pv2.replace(/\s+/g, ' ').slice(0, 90) + ')');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/print-preview-1920x1080.png' });
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.emulateMedia({ media: 'print' });
    const rows = await page.$$eval('#printArea .mw-row:not(.mw-head)', r => r.map(x => [...x.children].map(c => c.textContent)));
    eq(rows.map(r => r.slice(0, 2)), [['Ana Ruiz', '3'], ['Fay Gomez', '3'], ['Ben Okafor', '2'], ['Dee Walker', '1']], 'the class list has the students and their counts');
    ok(rows[0][2] === 'Ch. 4 worksheet (due Dec 1); Lab report (due Dec 3); Vocabulary quiz corrections', 'and what each is missing');
    await page.emulateMedia({ media: null });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 1, "Chromium's PDF of the class list is one page");

    // the CSV round-trips the grid
    await page.click('#gridTab');
    const csv = await downloadText(page, '#csvBtn');
    const lines = csv.replace(/^﻿/, '').trim().split(/\r\n/).map(l => l.split(','));
    const back = MW.readGrid(lines);
    const sec = SECTION();
    eq(back.assignments, sec.assignments.map(a => ({ title: a.title, due: a.due })), 'the CSV reads back its assignments and due dates');
    eq(back.students, STUDENTS, 'and its students');
    eq(back.marks, sec.students.map(s => sec.assignments.map(a => (sec.cells[a.id] || {})[s.id] || '')), 'and every mark');
    eq(lines[2].slice(0, 4), ['Ana Ruiz', '3', '0', '0'], 'with the counts beside each name');
    await page.close();
  }

  /* ── the feed into 068 ── */
  {
    const extra = { pcl_roster_v1: ['Ana Ruiz', 'dee  walker', 'Cy Lin', 'Ben Okafor'], pcl_entries_v1: [{ id: 'old', student: 'Cy Lin', date: '2026-11-01', method: 'Phone call', reason: 'Attendance', initials: '', outcome: 'Spoke to a parent' }] };
    const page = await open(browser, { seed: seedDoc(), extra, width: 1920, height: 1080 });
    await page.click('#listTab');
    ok(/3 students with missing work are ready to log/.test(await page.textContent('#feedNote')) && /Not on its roster, so not logged: Fay Gomez/.test(await page.textContent('#feedNote')), 'the note counts who can be logged and names who is not on 068\'s roster (' + (await page.textContent('#feedNote')).slice(0, 200) + ')');
    eq(await page.textContent('#feedBtn'), 'Log 3 students', 'the button says how many');
    eq((await page.evaluate(() => JSON.parse(localStorage.getItem('pcl_entries_v1')))).length, 1, 'nothing is written until the button is pressed');
    await page.selectOption('#feedMethod', 'Note home');
    await page.fill('#feedInitials', 'MR');
    await page.click('#feedBtn');
    const entries = await page.evaluate(() => JSON.parse(localStorage.getItem('pcl_entries_v1')));
    eq(entries.length, 4, 'three entries were added to the one already there');
    const mine = entries.filter(e => e.id.startsWith('mwt-'));
    eq(mine.map(e => e.student).sort(), ['Ana Ruiz', 'Ben Okafor', 'dee  walker'], "under 068's own spelling of each name");
    ok(mine.every(e => e.reason === 'Grades / missing work' && e.method === 'Note home' && e.date === TODAY && e.initials === 'MR' && Object.keys(e).length === 7), 'each has 068\'s seven fields, its reason, the chosen method, today and the initials');
    ok(mine.find(e => e.student === 'Ana Ruiz').outcome === 'Missing work in Period 3 Science: Ch. 4 worksheet, Lab report, Vocabulary quiz corrections', 'the outcome names what is missing');
    ok(entries[0].id === 'old', 'what was there is untouched');
    ok(await page.isDisabled('#feedBtn') && /already logged for this date/.test(await page.textContent('#feedNote')), 'pressing it again the same day logs nothing more');
    ok(!(await page.evaluate(() => JSON.stringify(Object.keys(localStorage)))).includes('pct:'), 'nothing is written to 085');

    // 068 shows them (same browser storage)
    await page.goto(URL_068, { waitUntil: 'load' });
    await settle(page, 300);
    ok(/Ana Ruiz/.test(await page.textContent('#entryRows')) && /Missing work in Period 3 Science/.test(await page.textContent('#entryRows')), '068 lists the logged contacts');
    ok(/Grades \/ missing work/.test(await page.textContent('#entryRows')), 'under its Grades / missing work reason');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/parent-contact-log-1920x1080.png' });
    // an entry added from another tab while 068 is open appears without a reload, and the next save here keeps it
    const other = await page.context().newPage();
    await other.goto(URL_PAGE, { waitUntil: 'load' });
    await other.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('pcl_entries_v1'));
      e.push({ id: 'from-other-tab', student: 'Cy Lin', date: '2026-12-10', method: 'Email', reason: 'Other', initials: '', outcome: 'Added in another tab' });
      localStorage.setItem('pcl_entries_v1', JSON.stringify(e));
    });
    await settle(page, 400);
    ok(/Added in another tab/.test(await page.textContent('#entryRows')), '068 picks up an entry another tab adds');
    await other.close();
    await page.close();
  }
  /* no roster on 068: nothing to log */
  {
    const page = await open(browser, { seed: seedDoc() });
    await page.click('#listTab');
    ok(await page.isDisabled('#feedBtn') && /no roster on this device yet/.test(await page.textContent('#feedNote')), 'with no roster on 068 the button is off and says why');
    await page.close();
  }

  /* ── a11y, both themes; nothing offsite ── */
  for (const dark of [false, true]) {
    const page = await open(browser, { seed: seedDoc(), dark, width: 1920, height: 1080 });
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    const off = [];
    page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) off.push(r.url()); });
    const what = dark ? 'dark' : 'light';
    eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'light'), what, what + ': the theme is on');
    if (SHOTS && dark) await page.screenshot({ path: SHOTS + '/grid-dark-1920x1080.png' });
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': the grid, axe, nothing serious');
    await page.click('#listTab');
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': the Missing list, axe, nothing serious');
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page, 200);
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': axe on a phone, nothing serious');
    await page.click('#gridTab');
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': the grid on a phone, axe, nothing serious');
    eq([errs, off], [[], []], what + ': no page error and nothing asked of another site');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
