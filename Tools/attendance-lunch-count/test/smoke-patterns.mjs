// smoke-patterns.mjs — 123's attendance patterns, "Log a contact" and one student's summary (WG05), driven in Chromium.
//
//   node Tools/attendance-lunch-count/test/smoke-patterns.mjs   (npm run test:attendance-patterns)
//
// Pins: the Week view has a Patterns box that lists a student with 3 absences, one with 2 absent + 1 excused (with the
// split shown) and one with 3 tardies, and not 2 absences + 2 tardies, an old absence outside the last 10 days taken,
// or a student who was always present; busiest first; nothing is written to the Parent Contact Log until a button is
// pressed; "Log a contact" adds ONE Attendance entry (the method chosen, the counts and dates, no reason, the roster's
// spelling) to pcl_entries_v1 and a second press adds none; a name not on 068's roster is explained and logs nothing,
// as does a device with no 068 roster; the attendance record and the skip list are untouched; the Print tab's "One
// student's summary" prints one page (also for a student absent every day the tool keeps) with counts and dated lists,
// typed names as text, no reason; everything stays inside its box at 1280x720, 1920x1080 and 1024x768 and 360 px
// does not scroll sideways; axe finds nothing serious in light and dark; no console errors. Nothing is printed on paper.
//
// Port 10335. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 10335;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/123-attendance-lunch-count.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];

const pad = n => String(n).padStart(2, '0');
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
const TODAY = isoOf(new Date());
let D = TODAY;
while ([0, 6].includes(new Date(D + 'T12:00:00').getDay())) D = addDays(D, -1);
/* the 12 most recent weekdays on or before today, oldest first */
const DAYS = [];
for (let d = D; DAYS.length < 12; d = addDays(d, -1)) if (![0, 6].includes(new Date(d + 'T12:00:00').getDay())) DAYS.unshift(d);
const WIN = DAYS.slice(2);   // the last 10 taken
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = iso => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;

const NAMES = ['Ana Reyes', 'Ben Cho', 'Cal Dunn', 'Dee Ellis', 'Eli Fox', 'Gus Hall', 'Zed <b>Z</b>'];
const students = NAMES.map((n, i) => ({ id: 'p1-' + i, name: n }));
const days = {};
for (const d of DAYS) days[d] = { a: Object.fromEntries(students.map(s => [s.id, 'P'])), l: {} };
const setM = (i, offs, m) => offs.forEach(o => { days[DAYS[o]].a['p1-' + i] = m; });
setM(0, [3, 6, 9], 'A');            // Ana: 3 absences (in the window)
setM(1, [4, 7], 'A'); setM(1, [10], 'E');   // Ben: 2 absent + 1 excused
setM(2, [5, 8, 11], 'T');           // Cal: 3 tardies
setM(3, [4, 6], 'A'); setM(3, [8, 10], 'T');   // Dee: 2 + 2, not listed
setM(4, [0, 1, 11], 'A');           // Eli: 2 before the window, 1 inside: not listed
const SECTION = { rosterName: 'Period 1', students, days };
const ALC = JSON.stringify({ v: 1, data: { v: 1, current: 'Period 1', sections: { 'Period 1': SECTION } } });
const ROSTERS = { 'Period 1': NAMES };
const RECORDS = { version: 1, rosters: { 'Period 1': { students } } };
const PCL_ROSTER = JSON.stringify(['Ana Reyes', 'Ben Cho', 'Dee Ellis']);

const baseItems = () => ({ np_rosters: JSON.stringify(ROSTERS), crh_students_v1: JSON.stringify(RECORDS), alc_v1: ALC, pcl_roster_v1: PCL_ROSTER });

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  await answers(page);
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  const seed = { ...baseItems(), ...(opts.items || {}) };
  for (const k of opts.drop || []) delete seed[k];
  await page.addInitScript(([dark, seed]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (!sessionStorage.getItem('pat-seeded')) {
      sessionStorage.setItem('pat-seeded', '1');
      for (const k of Object.keys(seed)) localStorage.setItem(k, seed[k]);
    }
  }, [!!opts.dark, seed]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await page.click(opts.tab === 'print' ? '#tabPrint' : '#tabWeek');
  await settle(page, 80);
  return page;
}
const ls = (page, k) => page.evaluate(k => localStorage.getItem(k), k);
const entries = async page => JSON.parse((await ls(page, 'pcl_entries_v1')) || '[]');
const rows = page => page.$$eval('#patternList .pat', n => n.map(x => ({ name: x.querySelector('b').textContent, text: x.querySelector('.pw span').textContent })));

/* ---------- the box ---------- */
{
  const page = await open();
  ok(await page.isVisible('#patternsBox'), 'the Week view has a Patterns box');
  const r = await rows(page);
  eq(r.map(x => x.name), ['Ana Reyes', 'Ben Cho', 'Cal Dunn'], 'it lists the 3-absence, the 2+1 excused and the 3-tardy students, in that order, and no one else');
  eq(r[0].text, `3 absences: ${[3, 6, 9].map(o => short(DAYS[o])).join(', ')}`, 'Ana: the count and the dates');
  ok(/^3 absences \(2 absent, 1 excused\): /.test(r[1].text), 'Ben: excused is counted as an absence and the split is shown: ' + r[1].text);
  ok(/^3 tardies: /.test(r[2].text), 'Cal: 3 tardies');
  const hint = await page.$eval('#patternsHint', n => n.textContent);
  ok(/last 10 days attendance was taken/.test(hint) && hint.includes(short(WIN[0])) && hint.includes(short(WIN[9])), 'the hint names the last 10 days taken and the span: ' + hint);
  eq(await ls(page, 'pcl_entries_v1'), null, 'nothing is written to the Parent Contact Log by looking');
  eq(await page.$$eval('#patternList select', n => n.map(s => s.value)), ['Phone call', 'Phone call', 'Phone call'], 'each has a method choice that starts on Phone call');
  eq(await page.$eval('#patternList select', s => [...s.options].map(o => o.value)), ['Phone call', 'Email', 'Note home', 'In person', 'Text message', 'Other'], 'with the log\'s methods');
  eq(await page.$$eval('#patternList button', n => n.map(b => b.textContent)), ['Log a contact', 'Log a contact', 'Log a contact'], 'and a Log a contact button');
  await page.click('#tabToday'); await settle(page, 40);
  ok(!(await page.isVisible('#patternsBox')), 'the box is only on the Week view');
  await page.close();
}

/* ---------- Log a contact ---------- */
{
  const page = await open();
  const before = { alc: await ls(page, 'alc_v1'), flags: await ls(page, 'crh_flags_v1'), roster: await ls(page, 'pcl_roster_v1') };
  await page.click('#patternList .pat:nth-child(1) button');
  let e = await entries(page);
  eq(e.length, 1, 'one press adds one entry');
  const want = `3 absences in the last 10 days taken (${[3, 6, 9].map(o => short(DAYS[o])).join(', ')})`;
  eq({ student: e[0].student, date: e[0].date, method: e[0].method, reason: e[0].reason, outcome: e[0].outcome }, { student: 'Ana Reyes', date: TODAY, method: 'Phone call', reason: 'Attendance', outcome: want }, 'it is Ana, today, Phone call, Attendance, with the counts and dates');
  ok(/^att-\d{4}-\d\d-\d\d-ana-reyes$/.test(e[0].id), 'with a dated id: ' + e[0].id);
  ok(/Logged an Attendance contact for Ana Reyes/.test(await page.$eval('#patternStatus', n => n.textContent)), 'and the status line says so');
  await page.click('#patternList .pat:nth-child(1) button');
  eq((await entries(page)).length, 1, 'a second press adds none');
  ok(/Already logged today/.test(await page.$eval('#patternStatus', n => n.textContent)), 'and says it was already logged');
  await page.selectOption('#patternList .pat:nth-child(2) select', 'Email');
  await page.click('#patternList .pat:nth-child(2) button');
  e = await entries(page);
  eq(e.length, 2, 'Ben adds a second entry');
  eq({ m: e[1].method, o: e[1].outcome.replace(/\([A-Z][a-z]{2} \d[^)]*\)$/, '()') }, { m: 'Email', o: '3 absences (1 excused) in the last 10 days taken ()' }, 'with the method picked and the excused split in the words');
  ok(!/sick|reason|illness/i.test(JSON.stringify(e.map(x => x.outcome))), 'no reason for an absence is in the log');
  await page.click('#patternList .pat:nth-child(3) button');
  eq((await entries(page)).length, 2, 'Cal is not on the log\'s roster: nothing is added');
  ok(/not on the Parent Contact Log.s roster/.test(await page.$eval('#patternStatus', n => n.textContent)), 'and the status line explains why');
  eq({ alc: await ls(page, 'alc_v1'), flags: await ls(page, 'crh_flags_v1'), roster: await ls(page, 'pcl_roster_v1') }, before, 'the attendance record, the skip list and 068\'s roster are untouched');
  await page.close();
}
{
  const page = await open({ drop: ['pcl_roster_v1'] });
  await page.click('#patternList .pat:nth-child(1) button');
  eq(await ls(page, 'pcl_entries_v1'), null, 'with no 068 roster on the device nothing is logged');
  ok(/no roster on this device/.test(await page.$eval('#patternStatus', n => n.textContent)), 'and the status line says so');
  await page.close();
}
{
  const existing = [{ id: 'x-1', student: 'Dee Ellis', date: '2026-01-02', method: 'Email', reason: 'Behavior', initials: 'AB', outcome: 'kept' }];
  const page = await open({ items: { pcl_entries_v1: JSON.stringify(existing) } });
  await page.click('#patternList .pat:nth-child(1) button');
  const e = await entries(page);
  eq(e.length, 2, 'an entry already in the log is kept');
  eq(e[0], existing[0], 'and unchanged');
  await page.close();
}
{
  const quiet = structuredClone(JSON.parse(ALC));
  for (const d of DAYS) quiet.data.sections['Period 1'].days[d].a['p1-0'] = 'P';
  const page = await open({ items: { alc_v1: JSON.stringify({ ...quiet }) } });
  eq((await rows(page)).map(x => x.name), ['Ben Cho', 'Cal Dunn'], 'with Ana\'s absences gone she leaves the box');
  await page.close();
  const none = await open({ items: { alc_v1: JSON.stringify({ v: 1, data: { v: 1, current: 'Period 1', sections: { 'Period 1': { rosterName: 'Period 1', students, days: {} } } } }) } });
  ok(/No attendance has been taken yet/.test(await none.$eval('#patternsHint', n => n.textContent)), 'a class with no marks says none has been taken');
  eq((await rows(none)).length, 0, 'and lists no one');
  await none.close();
}

/* ---------- one student's summary ---------- */
{
  const page = await open({ tab: 'print' });
  ok(await page.isVisible('#modeStudent'), 'Print & save offers the one-student summary');
  ok(!(await page.isVisible('#summaryStudent')), 'its student box is hidden until the choice is picked');
  await page.check('#modeStudent'); await settle(page, 60);
  eq(await page.$$eval('#summaryStudent option', n => n.map(o => o.textContent)), [...NAMES].sort((a, b) => a.localeCompare(b)), 'it lists the class by name');
  await page.selectOption('#summaryStudent', 'p1-1');
  await page.click('#printBtn');
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print calls print() once');
  const t = await page.$eval('#printArea .ss-page', n => n.textContent);
  for (const want of ['Absence and tardy summary: Ben Cho', 'Period 1', 'attendance was taken', 'Present', 'Absent', 'Excused', 'Tardy']) ok(t.includes(want), 'the page carries: ' + want);
  eq(await page.$$eval('#printArea .ss-counts div', n => n.map(d => d.textContent)), ['7Present', '2Absent', '1Excused', '2Tardy'].map((x, i) => i === 3 ? '0Tardy' : i === 0 ? '9Present' : x), 'counts: 9 present, 2 absent, 1 excused, 0 tardy');
  const dow = iso => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(iso + 'T12:00:00').getDay()] + ' ' + short(iso);
  eq(await page.$$eval('#printArea .ss-dates', n => n.map(p => p.textContent)), [[4, 7].map(o => dow(DAYS[o])).join(''), dow(DAYS[10]), 'None.'], 'the dated lists: absent, excused, tardy');
  ok(!/reason|sick|illness/i.test(t.replace(/No reason is kept/, '')), 'no reason is on the page');
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 8000 });
  await settle(page, 300);
  eq(await page.$eval('dialog.pk-preview', n => n.getAttribute('data-pk-pages')), '1', 'Preview shows 1 page');
  await page.keyboard.press('Escape'); await settle(page, 100);
  await page.selectOption('#summaryStudent', 'p1-6');
  await page.click('#printBtn');
  eq(await page.$$eval('#printArea .ss-page h2 b, #printArea .ss-page h2 *', n => n.length), 0, 'typed names are text, not markup');
  ok((await page.$eval('#printArea h2', n => n.textContent)).includes('Zed <b>Z</b>'), 'the name is printed as typed');
  eq(await ls(page, 'pcl_entries_v1'), null, 'printing logs nothing');
  await page.close();
}
/* the worst case: absent on every one of the 140 weekdays the tool keeps */
{
  const big = JSON.parse(ALC), sec = big.data.sections['Period 1'];
  sec.days = {};
  let d = TODAY, n = 0;
  while (n < 140) { if (![0, 6].includes(new Date(d + 'T12:00:00').getDay())) { sec.days[d] = { a: { 'p1-0': n % 3 ? 'A' : 'E', 'p1-1': 'T', 'p1-2': 'P' }, l: {} }; n++; } d = addDays(d, -1); }
  const page = await open({ tab: 'print', items: { alc_v1: JSON.stringify(big) } });
  await page.check('#modeStudent'); await settle(page, 60);
  await page.selectOption('#summaryStudent', 'p1-0');
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 8000 });
  await settle(page, 300);
  eq(await page.$eval('dialog.pk-preview', n => n.getAttribute('data-pk-pages')), '1', 'a student absent on 140 days still fits one page');
  await page.keyboard.press('Escape');
  await page.close();
}

/* ---------- inside the boxes, at three sizes, and 360 px ---------- */
const OUT = `${process.env.HOME}/projects/AI_Tools-IMPROVEMENT-SHOTS/AI-414`;
const FONT = process.env.FONTCONFIG_FILE ? 'dejavu' : 'default';
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  const page = await open({ width: w, height: h });
  await page.click('#patternList .pat:nth-child(3) button');   // leaves a long status line
  const box = async what => page.evaluate(what => {
    const out = [];
    const root = document.querySelector(what);
    const rb = root.getBoundingClientRect();
    root.querySelectorAll('*').forEach(n => {
      const c = n.getBoundingClientRect();
      if (c.width && (c.left < rb.left - 1 || c.right > rb.right + 1)) out.push(what + ' ' + (n.id || n.tagName) + ' leaves the box sideways');
      if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline') out.push(what + ' ' + (n.id || n.tagName) + ' scrolls sideways');
    });
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push('the page scrolls sideways');
    return out;
  }, what);
  eq(await box('#patternsBox'), [], `the Patterns box stays inside itself at ${w}x${h}`);
  const sz = await page.$eval('#patternList .pat button', b => parseFloat(getComputedStyle(b).fontSize));
  ok(sz >= 14, 'the button text is readable');
  await page.screenshot({ path: `${OUT}/patterns-week-${w}x${h}-${FONT}.png` });
  await page.click('#tabPrint'); await page.check('#modeStudent'); await settle(page, 60);
  await page.selectOption('#summaryStudent', 'p1-6');
  await page.click('#printBtn');
  eq(await box('#studentOpts'), [], `the student choice stays inside its box at ${w}x${h}`);
  const bad = await page.evaluate(() => {
    const out = [], pg = document.querySelector('#printArea .ss-page'), pb = pg.getBoundingClientRect();
    pg.querySelectorAll('*').forEach(n => { const c = n.getBoundingClientRect(); if (c.width && c.right > pb.right + 1) out.push(n.tagName + ' passes the page'); });
    if (pg.scrollWidth > pg.clientWidth + 1) out.push('the page scrolls sideways');
    return out;
  });
  eq(bad, [], `the printed summary stays inside its page at ${w}x${h}`);
  if (w === 1280 || w === 360) await page.screenshot({ path: `${OUT}/summary-print-tab-${w}x${h}-${FONT}.png` });
  await page.close();
}

/* ---------- axe, light and dark ---------- */
for (const dark of [false, true]) {
  const page = await open({ dark });
  eq(await a11yScan(page, { impact: 'serious' }), [], `axe finds nothing serious on the Week view (${dark ? 'dark' : 'light'})`);
  await page.click('#tabPrint'); await page.check('#modeStudent'); await settle(page, 60);
  eq(await a11yScan(page, { impact: 'serious' }), [], `axe finds nothing serious on the summary choice (${dark ? 'dark' : 'light'})`);
  await page.close();
}

eq(problems, [], 'no console errors or page errors');
await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
