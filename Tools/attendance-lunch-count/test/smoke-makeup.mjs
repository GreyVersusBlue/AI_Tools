// smoke-makeup.mjs — 123's "While you were out" make-up slips (WG02), driven in Chromium.
//
//   node Tools/attendance-lunch-count/test/smoke-makeup.mjs   (npm run test:attendance-makeup)
//
// Pins: Print & save has a third choice, "Make-up slips for the day chosen above"; its Due back on box shows
// only with it and starts on the next weekday; 3 Absent and 1 Excused make 4 slips (a Present, a Tardy and an
// unmarked student make none), two to a page, 2 pages in the kit's Preview; each slip carries the student, the
// date and class and, from 107, the Do Now, "I can", agenda, homework and materials, with a "Due back on" line;
// typed text is text, never markup; no reason for the absence appears; with no plan the slip says "Ask your
// teacher for today's work." over blank lines and the status line says so; with only 119 the slips use the
// week plan and say so; a day nobody was out prints nothing; the optional Missing-Work Tracker tick adds
// ONE "Make-up: <date>" assignment with 4 Missing marks to the matching class and a second press adds
// nothing, a class 124 does not hold writes nothing; 124 shows the assignment; nothing is written to 107 or 119;
// every control and slip stays inside its box at 1280x720, 1920x1080 and 1024x768 and 360 px does not scroll sideways;
// axe finds nothing serious in light and dark; no console errors. Nothing was printed on paper.
//
// Port 9740. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 9740;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/123-attendance-lunch-count.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];

/* The most recent weekday on or before the machine's today, and the Monday of its week, as local dates. */
const pad = n => String(n).padStart(2, '0');
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
let D = isoOf(new Date());
while ([0, 6].includes(new Date(D + 'T12:00:00').getDay())) D = addDays(D, -1);
const MON = addDays(D, -((new Date(D + 'T12:00:00').getDay() + 6) % 7));
const DOW = new Date(D + 'T12:00:00').getDay();                      // 1..5
const NEXT = (() => { let n = addDays(D, 1); while ([0, 6].includes(new Date(n + 'T12:00:00').getDay())) n = addDays(n, 1); return n; })();
const QUIET = (() => { let n = addDays(D, -7); return n; })();       // a weekday, same weekday last week: nobody marked

const NAMES = ['Ana Reyes', 'Ben Cho', 'Cal Dunn', 'Dee Ellis', 'Eli Fox', 'Gus Hall'];
const ROSTERS = { 'Period 1': NAMES };
const RECORDS = { version: 1, rosters: { 'Period 1': { students: NAMES.map((n, i) => ({ id: 'p1-' + i, name: n })) } } };
const SECTION = { rosterName: 'Period 1', students: NAMES.map((n, i) => ({ id: 'p1-' + i, name: n })),
  days: { [D]: { a: { 'p1-0': 'A', 'p1-1': 'A', 'p1-2': 'E', 'p1-3': 'A', 'p1-4': 'P', 'p1-5': 'T' }, l: { 'p1-4': 'hot' } } } };
const ALC = JSON.stringify({ v: 1, data: { v: 1, current: 'Period 1', sections: { 'Period 1': SECTION } } });
const PLAN107 = { v: 1, data: { current: D, defaults: { className: 'Period 1' }, days: { [D]: {
  doNow: 'Solve two warm-up problems <b>fast</b>.', objective: 'I can add fractions.', standard: '5.NF.1',
  materials: 'Whiteboards and markers', homework: 'Page 12, problems 1-9',
  agenda: [{ t: 'Warm-up', min: 5, done: true }, { t: 'Mini lesson on common denominators', min: 15 }, { t: 'Partner practice' }] } } } };
const WEEK119 = { v: 1, data: { rows: [{ id: 'r1', name: 'Period 1', course: '' }], weeks: { [MON]: { cells: { r1: { [DOW]: {
  topic: 'Fractions', objective: 'I can compare fractions.', doNow: 'Compare 1/2 and 1/3', activities: 'Number line game\nExit ticket', homework: 'WS 7', materials: 'Number lines', standard: '' } } } } } } };
const mwSection = rosterName => ({ rosterName, students: NAMES.map((n, i) => ({ id: 'p1-' + i, name: n })), assignments: [{ id: 'a1', title: 'Essay', due: '' }], cells: { a1: { 'p1-5': 'M' } } });
const MWT = JSON.stringify({ v: 1, data: { v: 1, current: 'Period 1', teacher: 'Ms. Rivera', sections: { 'Period 1': mwSection('Period 1'), 'Other': mwSection('Other') } } });

const items = (extra = {}) => ({ np_rosters: JSON.stringify(ROSTERS), crh_students_v1: JSON.stringify(RECORDS), alc_v1: ALC,
  'daily-agenda': JSON.stringify(PLAN107), mwt_v1: MWT, ...extra });

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  await answers(page);
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  const seed = items(opts.items || {});
  for (const k of opts.drop || []) delete seed[k];
  await page.addInitScript(([dark, seed]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (!sessionStorage.getItem('mu-seeded')) {
      sessionStorage.setItem('mu-seeded', '1');
      for (const k of Object.keys(seed)) localStorage.setItem(k, seed[k]);
    }
  }, [!!opts.dark, seed]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await goDay(page, opts.day || D);
  await page.click('#tabPrint');
  await settle(page, 80);
  return page;
}
async function goDay(page, d) { await page.fill('#dateInput', d); await page.dispatchEvent('#dateInput', 'change'); await settle(page, 60); }
const ls = (page, k) => page.evaluate(k => localStorage.getItem(k), k);
const data = async (page, k) => { const v = await ls(page, k); return v ? (JSON.parse(v).data ?? JSON.parse(v)) : null; };
const slips = page => page.$$eval('#printArea .pk-half', n => n.map(x => x.textContent));
const makeup = async page => { await page.check('#modeMakeup'); await settle(page, 60); };

/* ---------- the choice, the due box, the status line ---------- */
{
  const page = await open();
  ok(await page.isVisible('#modeMakeup'), 'Print & save offers "Make-up slips"');
  ok(/Make-up slips for the day chosen above/.test(await page.$eval('label[for="modeMakeup"]', n => n.textContent)), 'with the words the spec gives');
  ok(!(await page.isVisible('#makeupDue')), 'Due back on is hidden until the choice is picked');
  await makeup(page);
  ok(await page.isVisible('#makeupDue'), 'Due back on shows with it');
  eq(await page.inputValue('#makeupDue'), NEXT, 'and starts on the next weekday');
  const st = await page.$eval('#makeupStatus', n => n.textContent);
  ok(/^4 students are marked Absent or Excused/.test(st) && /from Daily Agenda/.test(st), 'the status line counts four and names Daily Agenda as the source: ' + st);
  await page.check('#modeWeek'); await settle(page, 40);
  ok(!(await page.isVisible('#makeupDue')), 'the box hides again with another choice');
  await page.close();
}

/* ---------- the slips themselves, Preview, Print ---------- */
{
  const page = await open();
  await makeup(page);
  const before = { agenda: await ls(page, 'daily-agenda'), alc: await ls(page, 'alc_v1') };
  await page.click('#printBtn');
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print calls print() once');
  const s = await slips(page);
  eq(s.length, 4, '3 absent and 1 excused make 4 slips');
  const who = await page.$$eval('#printArea .mu-who', n => n.map(x => x.textContent));
  eq(who, ['Ana Reyes', 'Ben Cho', 'Cal Dunn', 'Dee Ellis'], 'the four, sorted by name; the Present, Tardy and unmarked students get none');
  const one = s[0];
  for (const want of ['While you were out', 'Ana Reyes', 'Period 1', 'Do Now', 'Solve two warm-up problems <b>fast</b>.', 'I can', 'I can add fractions. (5.NF.1)',
    'What we did', 'Warm-up (5 min)', 'Mini lesson on common denominators (15 min)', 'Partner practice', 'Homework', 'Page 12, problems 1-9', 'Materials', 'Whiteboards and markers', 'Due back on']) {
    ok(one.includes(want), 'a slip carries: ' + want);
  }
  ok(one.includes(new Date(NEXT + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })), 'the Due back on line carries the date from the box');
  ok(one.includes(new Date(D + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })), 'and the day the student missed');
  eq(await page.$$eval('#printArea b', n => n.length), 0, 'typed text is text: a <b> in the Do Now is not markup');
  ok(!/excused|reason|absent|sick/i.test(one.replace(/Make-up/g, '')), 'no reason, and not the word absent or excused, is on a slip');
  eq(await page.$$eval('#printArea .pk-cut', n => n.length), 2, 'the cut line is on the upper slip of each page');
  eq(await page.evaluate(() => window.TodayPlan && Object.keys(window.TodayPlan)), ['read'], 'TodayPlan has the one function');
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 8000 });
  await settle(page, 300);
  eq(await page.$eval('dialog.pk-preview', n => n.getAttribute('data-pk-pages')), '2', 'Preview shows 2 pages for 4 slips');
  await page.keyboard.press('Escape'); await settle(page, 100);
  eq({ agenda: await ls(page, 'daily-agenda'), alc: await ls(page, 'alc_v1') }, before, 'nothing was written to Daily Agenda or the attendance record');
  eq(await ls(page, 'lesson-week-grid'), null, 'and nothing to the week plan');
  await page.close();
}

/* ---------- no plan, and only the week plan ---------- */
{
  const page = await open({ drop: ['daily-agenda'] });
  await makeup(page);
  ok(/No plan is saved for that day/.test(await page.$eval('#makeupStatus', n => n.textContent)), 'with no plan the status line says so');
  await page.click('#printBtn');
  const s = await slips(page);
  eq(s.length, 4, 'the four slips still print');
  ok(s.every(t => t.includes("Ask your teacher for the work you missed.") && t.includes('While you were out') && t.includes('Due back on')), 'each says to ask for the work and keeps the Due back on line');
  eq(await page.$$eval('#printArea section:first-child .mu-blank', n => n.length), 3, 'with blank lines to write on');
  ok(!s[0].includes('Do Now'), 'and no empty Do Now heading');
  await page.close();
}
{
  const page = await open({ drop: ['daily-agenda'], items: { 'lesson-week-grid': JSON.stringify(WEEK119) } });
  await makeup(page);
  ok(/week plan in Lesson Plan Week Grid \(Period 1\)/.test(await page.$eval('#makeupStatus', n => n.textContent)), 'with only 119 the status line names the week plan and the class');
  await page.click('#printBtn');
  const s = await slips(page);
  ok(s[0].includes('Compare 1/2 and 1/3') && s[0].includes('I can compare fractions.') && s[0].includes('Number line game') && s[0].includes('WS 7') && s[0].includes('Number lines'), 'the slip carries the week plan: Do Now, I can, activities, homework, materials');
  eq(await ls(page, 'lesson-week-grid'), JSON.stringify(WEEK119), 'the week plan is untouched');
  await page.close();
}

/* ---------- a day nobody was out ---------- */
{
  const page = await open({ day: QUIET });
  await makeup(page);
  ok(/^Nobody is marked/.test(await page.$eval('#makeupStatus', n => n.textContent)), 'the status line says nobody was out');
  await page.click('#printBtn');
  eq([await page.evaluate(() => window.__printCalls), (await slips(page)).length], [0, 0], 'Print does nothing and the paper stays empty');
  await page.close();
}

/* ---------- the optional step: Missing-Work Tracker ---------- */
{
  const page = await open();
  await makeup(page);
  eq(await page.isChecked('#makeupMwt'), false, 'the tick is off by default');
  await page.click('#printBtn');
  eq((await data(page, 'mwt_v1')).sections['Period 1'].assignments.length, 1, 'with the tick off, Print adds nothing to 124');
  await page.check('#makeupMwt');
  await page.fill('#makeupDue', NEXT); await page.dispatchEvent('#makeupDue', 'change');
  await page.click('#printBtn');
  let mw = await data(page, 'mwt_v1'); let p1 = mw.sections['Period 1'];
  eq(p1.assignments.map(a => [a.title, a.due]), [['Essay', ''], ['Make-up: ' + D, NEXT]], 'one assignment, "Make-up: <date>", due on return');
  const aId = p1.assignments[1].id;
  eq(Object.keys(p1.cells[aId]).sort(), ['p1-0', 'p1-1', 'p1-2', 'p1-3'], 'with a Missing mark for each of the four');
  eq(Object.values(p1.cells[aId]), ['M', 'M', 'M', 'M'], 'and nothing but M');
  eq(p1.cells.a1, { 'p1-5': 'M' }, 'the existing assignment is untouched');
  eq(mw.sections.Other.assignments.length, 1, 'another class is untouched');
  eq(mw.teacher, 'Ms. Rivera', "and so is the teacher's name");
  ok(/Listed 4 students in Missing-Work Tracker/.test(await page.$eval('#makeupStatus', n => n.textContent)), 'the status line says what was listed');
  await page.click('#printBtn');
  mw = await data(page, 'mwt_v1');
  eq(mw.sections['Period 1'].assignments.length, 2, 'a second press adds nothing');
  ok(/Already listed/.test(await page.$eval('#makeupStatus', n => n.textContent)), 'and says it was already listed');
  const t = await page.context().newPage();
  t.on('pageerror', e => problems.push('124 pageerror: ' + e.message));
  await t.route('**/*', r => (r.request().url().startsWith(BASE) || /^(data|blob|about):/.test(r.request().url()) ? r.continue() : r.abort()));
  await t.goto(`${BASE}/Tools/124-missing-work-tracker.html`, { waitUntil: 'networkidle' });
  ok((await t.textContent('body')).includes('Make-up: ' + D), '124 shows the assignment');
  await t.close();
  await page.close();
}
{
  const page = await open({ drop: ['mwt_v1'] });
  await makeup(page); await page.check('#makeupMwt');
  await page.click('#printBtn');
  eq(await ls(page, 'mwt_v1'), null, 'with no Missing-Work Tracker at all nothing is written');
  ok(/no class for this roster/.test(await page.$eval('#makeupStatus', n => n.textContent)), 'and the status line says so');
  eq(await page.evaluate(() => window.__printCalls), 1, 'the slips still print');
  await page.close();
}
{
  const only = JSON.stringify({ v: 1, data: { v: 1, current: 'Other', sections: { Other: mwSection('Other') } } });
  const page = await open({ items: { mwt_v1: only } });
  await makeup(page); await page.check('#makeupMwt');
  await page.click('#printBtn');
  eq(await ls(page, 'mwt_v1'), only, 'with no class for this roster the document is left exactly as it was');
  await page.close();
}

/* ---------- inside the boxes, at three sizes, and 360 px ---------- */
const OUT = `${process.env.HOME}/projects/AI_Tools-IMPROVEMENT-SHOTS/AI-353`;
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  const page = await open({ width: w, height: h });
  await makeup(page);
  await page.check('#makeupMwt');
  await page.click('#printBtn');
  const bad = await page.evaluate(() => {
    const out = [];
    const inside = (child, box, what) => {
      const c = child.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (c.width && (c.left < b.left - 1 || c.right > b.right + 1)) out.push(what + ' leaves its box sideways');
    };
    const opts = document.getElementById('makeupOpts'), card = opts.closest('.card');
    opts.querySelectorAll('*').forEach(n => inside(n, card, '#makeupOpts ' + (n.id || n.tagName)));
    document.querySelectorAll('#printArea .mu-slip').forEach((slip, i) => {
      const half = slip.closest('.pk-half');
      if (slip.scrollWidth > slip.clientWidth + 1) out.push('slip ' + i + ' scrolls sideways');
      slip.querySelectorAll('*').forEach(n => { const c = n.getBoundingClientRect(), b = slip.getBoundingClientRect(); if (c.width && (c.right > b.right + 1)) out.push('slip ' + i + ' ' + n.tagName + ' passes its slip'); });
      if (half && slip.getBoundingClientRect().bottom > half.getBoundingClientRect().bottom + 1) out.push('slip ' + i + ' passes its half sheet');
    });
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push('the page scrolls sideways');
    return out;
  });
  eq(bad, [], `every control and slip stays inside its box at ${w}x${h}`);
  if (w === 1280 || w === 360) await page.screenshot({ path: `${OUT}/makeup-print-tab-${w}x${h}.png` });
  await page.close();
}

/* ---------- axe, light and dark ---------- */
for (const dark of [false, true]) {
  const page = await open({ dark });
  await makeup(page); await page.check('#makeupMwt');
  eq(await a11yScan(page, { impact: 'serious' }), [], `axe finds nothing serious on the make-up options (${dark ? 'dark' : 'light'})`);
  await page.close();
}

eq(problems, [], 'no console errors or page errors');
await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
