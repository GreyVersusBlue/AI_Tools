// smoke-attendance.mjs — the page of 123 Attendance & Lunch Count (G25), driven in Chromium.
//
//   node Tools/attendance-lunch-count/test/smoke-attendance.mjs   (npm run test:attendance)
//
// Pins: a first visit stores nothing; a class is added from a saved roster; the tap cycle (Enter and
// Space on the focused tile too) shows the letter AND the word at each step; today's totals add up and
// read "N here, N absent"; lunch buttons toggle and are disabled for an absent student; marking Absent
// for TODAY writes crh_flags_v1 by roster id and Excused does the same; Present, Tardy or a blank clears
// it; a back-dated change writes no flag; a name two students share, and a name on no saved roster, are
// skipped with a note; 007 Name Picker leaves the absent student off its board on the next load; All
// present skips a student flagged absent elsewhere; the Week table equals the stored marks; Update from
// roster drops a removed student's marks; the week prints as one .alc-page and the lunch count as one
// .pk-half, Preview pages opens the kit's dialog; CSV downloads the week; a reload keeps everything;
// 360 px has no sideways scroll; axe finds nothing serious in light and dark; no console errors.
// Nothing was printed on paper.
//
// Port 8997. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 8997;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/123-attendance-lunch-count.html`;
const KEY = 'alc_v1';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];

/* A saved roster the way Class Roster Hub keeps it: np_rosters (names) and crh_students_v1 (ids). */
const NAMES = ['Ana Reyes', 'Ben Cho', 'Cal Dunn', 'Dee Ellis', 'Eli Fox', 'Eli Fox'];
const ROSTERS = { 'Period 1': NAMES.slice(0, 5), 'Twins': ['Eli Fox', 'Eli Fox', 'Gus Hall'] };
const RECORDS = {
  version: 1,
  rosters: {
    'Period 1': { students: NAMES.slice(0, 5).map((n, i) => ({ id: 'p1-' + i, name: n })) },
    'Twins': { students: [{ id: 'tw-0', name: 'Eli Fox' }, { id: 'tw-1', name: 'Eli Fox' }, { id: 'tw-2', name: 'Gus Hall' }] },
  },
};

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  await answers(page);
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  await page.addInitScript(([dark, seed, today]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed.reset && !sessionStorage.getItem('alc-seeded')) {
      sessionStorage.setItem('alc-seeded', '1');
      for (const k of Object.keys(seed.items)) localStorage.setItem(k, seed.items[k]);
    }
  }, [!!opts.dark, { reset: opts.seed !== false, items: opts.items || { np_rosters: JSON.stringify(ROSTERS), crh_students_v1: JSON.stringify(RECORDS) } }, '']);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const ls = (page, k) => page.evaluate(k => localStorage.getItem(k), k);
const lsJson = async (page, k) => { const v = await ls(page, k); return v ? JSON.parse(v) : null; };
const doc = async page => { const e = await lsJson(page, KEY); return e && e.data ? e.data : e; };
const tile = (page, name) => page.locator('.tile', { has: page.locator('.nm', { hasText: name }) });
const who = (page, name) => tile(page, name).locator('button.who');
const today = page => page.evaluate(() => StudentFlags.dayKey());
const flags = async page => (await lsJson(page, 'crh_flags_v1'))?.flags || {};
const addClass = async (page, name) => { await page.selectOption('#rosterSelect', name); await page.click('#addSectionBtn'); await settle(page, 60); };
const status = page => page.$eval('#status', n => n.textContent);
const totalsText = page => page.$eval('#totals .big', n => n.textContent);

/* ---------- a first visit, adding a class ---------- */
{
  const page = await open();
  eq(await ls(page, KEY), null, 'a first visit stores nothing');
  ok(await page.isVisible('#noClass'), 'the empty state says how to start');
  ok((await page.$$eval('#rosterSelect option', o => o.map(x => x.value))).includes('Period 1'), 'the saved rosters are offered');
  await addClass(page, 'Period 1');
  eq(await page.$$eval('.tile', n => n.length), 5, 'five tiles for the five students');
  eq((await doc(page)).sections['Period 1'].students.map(s => s.id), ['p1-0', 'p1-1', 'p1-2', 'p1-3', 'p1-4'], 'the roster ids are the student ids');
  eq(await totalsText(page), '0 here, 0 absent, 5 not marked yet; hot 0, cold 0, bag 0', 'nothing marked yet');
  await page.close();
}

/* ---------- the tap cycle, with the keyboard, letter and word ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  const ana = who(page, 'Ana Reyes');
  const seen = [];
  for (let i = 0; i < 5; i++) {
    await ana.press(i % 2 ? 'Space' : 'Enter');
    await settle(page, 40);
    seen.push([await tile(page, 'Ana Reyes').locator('.chip').textContent(), (await tile(page, 'Ana Reyes').locator('.word').textContent())]);
  }
  eq(seen, [['P', 'Present'], ['A', 'Absent'], ['T', 'Tardy'], ['E', 'Excused'], ['·', 'Not marked']], 'Enter and Space cycle P, A, T, E, blank, with the word beside the letter');
  eq(await page.evaluate(() => document.activeElement.className + ':' + document.activeElement.dataset.sid), 'who:p1-0', 'focus stays on the tile after a tap');
  ok((await ana.getAttribute('aria-label')).includes('not marked'), 'the label names the state');
  await page.close();
}

/* ---------- totals, lunch, the absent flag ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  const t = await today(page);
  await who(page, 'Ana Reyes').click();                       // P
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();   // A
  await who(page, 'Cal Dunn').click(); await who(page, 'Cal Dunn').click(); await who(page, 'Cal Dunn').click();   // T
  await who(page, 'Dee Ellis').click(); await who(page, 'Dee Ellis').click(); await who(page, 'Dee Ellis').click(); await who(page, 'Dee Ellis').click();   // E
  await tile(page, 'Ana Reyes').locator('.lunch button', { hasText: 'Hot' }).click();
  await tile(page, 'Cal Dunn').locator('.lunch button', { hasText: 'Bag' }).click();
  eq(await totalsText(page), '2 here, 2 absent (1 tardy), 1 not marked yet; hot 1, cold 0, bag 1', 'the totals line adds up');
  eq(await tile(page, 'Ana Reyes').locator('.lunch button[aria-pressed="true"]').allTextContents(), ['Hot'], 'the chosen lunch is pressed');
  await tile(page, 'Ana Reyes').locator('.lunch button', { hasText: 'Hot' }).click();
  eq(await tile(page, 'Ana Reyes').locator('.lunch button[aria-pressed="true"]').count(), 0, 'pressing the lunch again clears it');
  ok(await tile(page, 'Ben Cho').locator('.lunch button').first().isDisabled(), 'an absent student has no lunch buttons');
  const f = await flags(page);
  eq(f['p1-1'], { absent: t }, 'Absent today writes the flag by roster id');
  eq(f['p1-3'], { absent: t }, 'Excused today writes it too');
  eq(Object.keys(f).sort(), ['p1-1', 'p1-3'], 'only the absent and excused students are flagged');
  ok(/skip/.test(await page.$eval('#flagHint', n => n.textContent)), 'the hint says who will skip them');
  // Ben A -> T clears; Dee E -> blank clears
  await who(page, 'Ben Cho').click();
  await who(page, 'Dee Ellis').click();
  eq(Object.keys(await flags(page)), [], 'Tardy and a blank clear the flag');
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();   // T -> E -> blank? cycle: T,E then blank
  await page.close();
}

/* ---------- a back-dated day writes no flag; present clears; All present skips the flagged ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  const t = await today(page);
  const yesterday = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 1); return StudentFlags.dayKey(d); });
  await page.click('#prevDayBtn'); await settle(page, 40);
  eq(await page.inputValue('#dateInput'), yesterday, 'Day before moves the date');
  ok(/not today/.test(await page.$eval('#flagHint', n => n.textContent)), 'the hint says a back-dated day leaves the skip list alone');
  await who(page, 'Ana Reyes').click(); await who(page, 'Ana Reyes').click();   // A yesterday
  eq(await ls(page, 'crh_flags_v1'), null, 'a back-dated Absent writes no flag');
  eq((await doc(page)).sections['Period 1'].days[yesterday].a['p1-0'], 'A', 'but the mark is stored on that day');
  await page.click('#todayBtn'); await settle(page, 40);
  eq(await page.inputValue('#dateInput'), t, 'Today returns');
  eq(await totalsText(page), '0 here, 0 absent, 5 not marked yet; hot 0, cold 0, bag 0', 'today is untouched by yesterday');
  // flagged elsewhere (006) then All present
  await page.evaluate(t => localStorage.setItem('crh_flags_v1', JSON.stringify({ version: 1, flags: { 'p1-2': { absent: t }, 'p1-4': { noCall: true } } })), t);
  await page.click('#allPresentBtn'); await settle(page, 60);
  eq(await totalsText(page), '4 here, 0 absent, 1 not marked yet; hot 0, cold 0, bag 0', 'All present marks everyone except the student flagged absent in Class Roster Hub');
  ok(/^4 marked present\. \S+ \S+ was left: absent today in the Class Roster Hub\.$/.test(await status(page)), 'and says who was left: ' + await status(page));
  eq((await flags(page))['p1-2'], { absent: t }, 'their flag is still there');
  eq((await flags(page))['p1-4'], { noCall: true }, 'a do-not-cold-call flag is never touched');
  // marking that student present clears the flag
  await who(page, 'Cal Dunn').click();
  eq((await flags(page))['p1-2'], undefined, 'marking Present clears the absent flag');
  eq((await flags(page))['p1-4'], { noCall: true }, 'noCall survives a clear');
  await page.close();
}

/* ---------- a shared name and a name on no roster are skipped with a note ----------
   The roster itself collapses a repeated name, so a stored class (an older record, or one edited by hand) is
   what can hold two of one name: it is fed in directly. */
{
  const sec = { rosterName: 'Odd', students: [{ id: 'x1', name: 'Eli Fox' }, { id: 'x2', name: 'Eli Fox' }, { id: 'x3', name: 'Gus Hall' }, { id: 'x4', name: 'Zed Quinn' }], days: {} };
  const page = await open({ items: { np_rosters: JSON.stringify({ Odd: ['Gus Hall'] }),
    crh_students_v1: JSON.stringify({ version: 1, rosters: { Odd: { students: [{ id: 'tw-2', name: 'Gus Hall' }] } } }),
    alc_v1: JSON.stringify({ v: 1, data: { v: 1, current: 'Odd', sections: { Odd: sec } } }) } });
  eq(await page.$$eval('.tile', n => n.length), 4, 'a stored class loads without a roster pick');
  await who(page, 'Gus Hall').click(); await who(page, 'Gus Hall').click();   // A
  eq(Object.keys(await flags(page)), ['tw-2'], 'a unique name on a saved roster is flagged by its roster id');
  const eli = page.locator('.tile', { hasText: 'Eli Fox' }).first().locator('button.who');
  await eli.click(); await eli.click();
  ok(/same name/.test(await status(page)), 'a name two students share is skipped with a note');
  eq(Object.keys(await flags(page)), ['tw-2'], 'and no flag is written for either Eli');
  await who(page, 'Zed Quinn').click(); await who(page, 'Zed Quinn').click();
  ok(/not on a saved roster/.test(await status(page)), 'a name on no saved roster is skipped with a note');
  eq(Object.keys(await flags(page)), ['tw-2'], 'and no flag is written for it');
  eq((await doc(page)).sections.Odd.days[await today(page)].a, { x3: 'A', x1: 'A', x4: 'A' }, 'but the marks themselves are kept');
  await page.close();
}

/* ---------- Name Picker leaves the absent student off the board ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();   // A today
  const np = await page.context().newPage();   // same context: same storage
  np.on('pageerror', e => problems.push('007 pageerror: ' + e.message));
  await np.route('**/*', r => (r.request().url().startsWith(BASE) || /^(data|blob|about):/.test(r.request().url()) ? r.continue() : r.abort()));
  await np.goto(`${BASE}/Tools/007-Name%20Picker.html`, { waitUntil: 'networkidle' });
  await np.evaluate(n => localStorage.setItem('np_current', JSON.stringify(n)), ROSTERS['Period 1']);
  await np.reload({ waitUntil: 'networkidle' });
  await settle(np, 600);
  const cards = await np.$$eval('.name-card', cs => cs.map(c => c.textContent.trim()).sort());
  eq(cards, ['Ana Reyes', 'Cal Dunn', 'Dee Ellis', 'Eli Fox'], '007 leaves the student marked Absent in 123 off its board on the next load');
  eq((await np.textContent('#countDisplay')).trim(), '4 active (1 absent) / 5 total', '007 counts them as absent');
  await np.close();
  const cc = await page.context().newPage();
  cc.on('pageerror', e => problems.push('010 pageerror: ' + e.message));
  await cc.route('**/*', r => (r.request().url().startsWith(BASE) || /^(data|blob|about):/.test(r.request().url()) ? r.continue() : r.abort()));
  await cc.goto(`${BASE}/Tools/010-command-center-dashboard.html`, { waitUntil: 'networkidle' });
  await cc.evaluate(() => localStorage.setItem('gvb-command-center:settings', JSON.stringify({ rosterName: 'Period 1' })));
  await cc.reload({ waitUntil: 'networkidle' });
  await settle(cc, 500);
  const rows = await cc.$$eval('#rosterList li', ls => ls.map(li => ({ name: li.querySelector('input').dataset.name, checked: li.querySelector('input').checked, disabled: li.querySelector('input').disabled, text: li.textContent })));
  const ben = rows.find(r => r.name === 'Ben Cho');
  ok(ben && ben.checked && ben.disabled && /absent \(Roster Hub\)/.test(ben.text), '010 lists the student marked Absent in 123 as absent, and Quick Call picks none of them');
  ok(rows.filter(r => r.name !== 'Ben Cho').every(r => !r.checked), '010 leaves everyone else alone');
  await cc.close();
  // marking Present again puts them back
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();   // T, E, blank
  eq(Object.keys(await flags(page)), [], 'cycling off Absent cleared the flag');
  await page.close();
}

/* ---------- the week, the roster sync, a reload ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  await who(page, 'Ana Reyes').click();
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();
  await page.click('#tabWeek'); await settle(page, 60);
  const t = await today(page);
  const d = await doc(page);
  const cells = await page.$$eval('#weekTable tbody tr', rows => rows.map(r => [...r.children].map(c => c.textContent)));
  const days = await page.$$eval('#weekTable thead th', ths => ths.slice(1, 6).map(th => th.textContent));
  const dow = await page.evaluate(t => new Date(t + 'T12:00:00').getDay(), t);
  const idx = dow >= 1 && dow <= 5 ? dow - 1 : -1;
  eq(days.length, 5, 'the table has five day columns');
  eq(cells[0][0], 'Ana Reyes', 'the week lists the students');
  if (idx >= 0) { eq(cells[0][1 + idx], 'P', "Ana's mark is in today's column"); eq(cells[1][1 + idx], 'A', "Ben's mark is in today's column"); eq(cells[1].slice(6), ['1', '0', '0'], "Ben's counts"); }
  else ok(true, 'today is a weekend, so the Monday to Friday table has no column for it');
  eq(d.sections['Period 1'].days[t].a, { 'p1-0': 'P', 'p1-1': 'A' }, 'the stored marks are what the table is built from');
  // the roster loses Eli and gains Hal; Update from roster
  await page.evaluate(() => {
    const names = ['Ana Reyes', 'Ben Cho', 'Cal Dunn', 'Dee Ellis', 'Hal Ives'];
    localStorage.setItem('np_rosters', JSON.stringify({ 'Period 1': names, Twins: ['Gus Hall'] }));
    localStorage.setItem('crh_students_v1', JSON.stringify({ version: 1, rosters: { 'Period 1': { students: names.map((n, i) => ({ id: i < 4 ? 'p1-' + i : 'p1-9', name: n })) } } }));
  });
  await page.click('#tabToday'); await page.click('#syncBtn'); await settle(page, 60);
  if (await page.$('#leaveAsk[open]')) { await page.click('#leaveAsk [data-answer="remove"]'); await settle(page, 60); }   // AI-499: Eli holds marks, so the page asks
  ok(/1 added, 1 removed/.test(await status(page)), 'Update from roster reports one added, one removed');
  eq(await page.$$eval('.tile .nm', n => n.map(x => x.firstChild.textContent)), ['Ana Reyes', 'Ben Cho', 'Cal Dunn', 'Dee Ellis', 'Hal Ives'], 'the tiles follow the roster');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  eq(await page.$eval('#sectionSelect', s => s.value), 'Period 1', 'a reload keeps the class');
  eq(await tile(page, 'Ben Cho').locator('.chip').textContent(), 'A', 'and the marks');
  await page.close();
}

/* ---------- leaving the tool clears the skip flag 123 wrote ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();       // A today
  await who(page, 'Eli Fox').click(); await who(page, 'Eli Fox').click();       // A today
  eq(Object.keys(await flags(page)).sort(), ['p1-1', 'p1-4'], 'two absent students are on the skip list');
  await page.click('#removeSectionBtn'); await settle(page, 60);
  eq(Object.keys(await flags(page)), [], 'removing the class takes its absent students off the skip list');
  await page.close();
}

/* ---------- the week table equals the stored marks (a fixed Wednesday, so it never depends on today) ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  await page.fill('#dateInput', '2026-12-02'); await page.dispatchEvent('#dateInput', 'change'); await settle(page, 40);
  await who(page, 'Ana Reyes').click();                                          // P
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();        // A
  await who(page, 'Cal Dunn').click(); await who(page, 'Cal Dunn').click(); await who(page, 'Cal Dunn').click();   // T
  await page.click('#nextDayBtn'); await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();       // Thu: A
  await page.fill('#dateInput', '2026-12-02'); await page.dispatchEvent('#dateInput', 'change');
  await page.click('#tabWeek'); await settle(page, 60);
  ok(/Week of Monday, November 30/.test(await page.textContent('#weekLabel')), 'the week starts on the Monday');
  eq(await page.$$eval('#weekTable thead th', t => t.length), 9, 'name, five days, three counts');
  const rows = await page.$$eval('#weekTable tbody tr', rs => rs.map(r => [...r.children].map(c => c.textContent)));
  eq(rows[0], ['Ana Reyes', '', '', 'P', '', '', '0', '0', '0'], "Ana's week");
  eq(rows[1], ['Ben Cho', '', '', 'A', 'A', '', '2', '0', '0'], "Ben's week, with two absences counted");
  eq(rows[2], ['Cal Dunn', '', '', 'T', '', '', '0', '1', '0'], "Cal's tardy");
  eq(await page.$$eval('#weekTable tfoot td', t => t.map(x => x.textContent)), ['Here / absent', '0 / 0', '0 / 0', '2 / 1', '0 / 1', '0 / 0', '', '', ''], 'the foot is each day\'s here / absent');
  eq(await ls(page, 'crh_flags_v1'), null, 'no flag was written for any of it (back-dated)');
  await page.click('#prevWeekBtn'); await settle(page, 40);
  ok(/Week of Monday, November 23/.test(await page.textContent('#weekLabel')), 'Week before steps back seven days');
  await page.click('#tabPrint'); await page.click('#printBtn');
  eq(await page.$$eval('#printArea tbody tr', n => n.length), 5, 'the weekly sheet prints the week shown');
  await page.close();
}

/* ---------- print, preview, csv ---------- */
{
  const page = await open();
  await addClass(page, 'Period 1');
  await who(page, 'Ana Reyes').click();
  await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();
  await tile(page, 'Ana Reyes').locator('.lunch button', { hasText: 'Cold' }).click();
  await page.click('#tabPrint');
  await page.click('#printBtn');
  eq(await page.$$eval('#printArea .alc-page', n => n.length), 1, 'the weekly sheet is one page for five students');
  eq(await page.$$eval('#printArea tbody tr', n => n.length), 5, 'one row per student');
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print calls print()');
  await page.check('#modeLunch');
  await page.click('#printBtn');
  eq(await page.$$eval('#printArea .pk-half', n => n.length), 1, "today's lunch count is one half sheet");
  ok(/cold 1/.test(await page.$eval('#printArea', n => n.textContent)), 'the half sheet carries the totals');
  eq(await page.$$eval('#printArea .lc-cols ul', u => u.map(x => x.textContent)), ['', 'Ana Reyes', ''], 'Ana is listed under Cold; the absent student is under none');
  await page.click('#previewBtn'); await settle(page, 400);
  ok(await page.evaluate(() => !!document.querySelector('dialog.pk-preview, iframe.pk-preview-frame')), 'Preview pages opens the kit\'s dialog');
  await page.keyboard.press('Escape'); await settle(page, 100);
  const csv = await downloadText(page, '#csvBtn', { what: 'the week CSV' });
  ok(/^Student,\d{4}-\d\d-\d\d/.test(csv), 'the CSV has a header with the five days');
  ok(/Ana Reyes/.test(csv) && /Ben Cho/.test(csv), 'and a row per student');
  await page.close();
}

/* ---------- narrow, axe, dark ---------- */
for (const dark of [false, true]) {
  const page = await open({ dark });
  await addClass(page, 'Period 1');
  await who(page, 'Ana Reyes').click(); await who(page, 'Ben Cho').click(); await who(page, 'Ben Cho').click();
  await who(page, 'Cal Dunn').click(); await who(page, 'Cal Dunn').click(); await who(page, 'Cal Dunn').click();
  await who(page, 'Dee Ellis').click(); await who(page, 'Dee Ellis').click(); await who(page, 'Dee Ellis').click(); await who(page, 'Dee Ellis').click();
  const bad = await a11yScan(page, { impact: 'serious' });
  eq(bad, [], `axe finds nothing serious on Today (${dark ? 'dark' : 'light'})`);
  await page.click('#tabWeek'); await settle(page, 60);
  eq(await a11yScan(page, { impact: 'serious' }), [], `axe finds nothing serious on Week (${dark ? 'dark' : 'light'})`);
  await page.click('#tabPrint'); await settle(page, 60);
  eq(await a11yScan(page, { impact: 'serious' }), [], `axe finds nothing serious on Print (${dark ? 'dark' : 'light'})`);
  await page.close();
}
{
  const page = await open({ width: 360, height: 740 });
  await addClass(page, 'Period 1');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '360 px has no sideways scroll on Today');
  await page.click('#tabWeek'); await settle(page, 60);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '360 px has no sideways scroll on Week');
  await page.close();
}

eq(problems, [], 'no console errors or page errors');
await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
