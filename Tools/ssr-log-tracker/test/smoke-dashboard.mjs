// smoke-dashboard.mjs — 033's projected class dashboard (E09 session 1) on the real page.
//   node Tools/ssr-log-tracker/test/smoke-dashboard.mjs     (port 9151)
//   FONTCONFIG_FILE=<DejaVu-only fontconfig> node ...        (CI renders with DejaVu Sans only)
//   SHOTS=<folder> node ...                                  also saves the 20-student screenshots
//
// Held here: the totals on the dashboard equal the sums of the Class summary's rows (and follow its
// From/To filter); the class goal thermometer is a CSS bar with its sentence in text, correct at no
// goal, 0, below, at and above goal; readers who met this week's goal; genre counts; no student name
// anywhere in the dashboard's DOM (text or attributes); opening it writes nothing; classGoalPages is
// saved only once set, so a class that never uses it keeps its shape; the goal percent is floored (99.6%
// never reads 100%); a small fill is not hidden by the bulb; the 40-book challenge shows band counts only
// (E09 session 2); every text element stays
// inside its box with no overlaps at 1280x720, 1920x1080 and 1024x768, none under 24 px at 1280x720,
// no scrolling needed. All names are invented.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const PORT = 9151;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/033-ssr-log-tracker.html';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const NAMES = ['Ada Okonkwo', 'Benedikt Valmont', 'Carla Reyes-Quill', 'Dmitri Halloran', 'Esperanza Tuvalu', 'Fiona Brackenridge', 'Gideon Pellworth', 'Hana Ostrovsky',
  'Idris Calloway', 'Junia Featherstone', 'Kofi Ashdown', 'Linnea Vasquez-Moore', 'Mateo Zielinski', 'Nadia Pemberton', 'Osei Trevanion', 'Priya Lindqvist',
  'Quentin Abernathy', 'Rosalind Okafor', 'Soren Whitlock', 'Tamsin Delacroix-Nguyen'];
const GENRES = ['Fantasy', 'Mystery', 'Adventure', 'Realistic fiction', 'Science fiction', 'Graphic novel', 'Nonfiction', 'Poetry', 'Humor', 'Sports', 'Horror', 'Biography/Memoir', 'Historical fiction'];
const E = (id, date, book, pagesTo, minutes) => ({ id, date, book, pagesTo, minutes });

function classRecord(n, { goal = 8000, weekly = true, genresOn = 13 } = {}) {
  const roster = NAMES.slice(0, n), logs = {}, finished = {}, genres = {};
  roster.forEach((name, i) => {
    logs[name] = [
      E('p' + i, '2026-10-06', 'Book ' + i, 30 + i, 20),
      E('q' + i, '2026-10-13', 'Book ' + i, 90 + i * 2, 25),
      E('r' + i, '2026-10-27', 'Book ' + i, 150 + i * 3, 30 + i),
      E('s' + i, '2026-10-28', 'Next ' + i, i % 3 ? 20 : 60, 15)
    ];
    // students 0..13 finish one or two books, each tagged with one of the genres in use
    const fin = [];
    if (i % 4 !== 3) fin.push('book ' + i);
    if (i % 5 === 0) fin.push('next ' + i);
    if (fin.length) finished[name] = fin;
    genres['book ' + i] = GENRES[i % genresOn];
    if (i % 7 !== 6) genres['next ' + i] = GENRES[(i + 4) % genresOn];
  });
  const rec = { roster, logs, finished, genres, weeklyGoalPages: weekly ? 100 : 0, weeklyGoalMinutes: 0, rosterName: '', idNames: {} };
  if (goal) rec.classGoalPages = goal;
  return rec;
}

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
await page.clock.setFixedTime(new Date('2026-10-30T15:00:00Z'));
const errors = [];
page.on('pageerror', e => errors.push(String(e)));

async function load(sections, current, theme) {
  await page.addInitScript(([sec, cur, th]) => {
    if (localStorage.getItem('__seeded') === JSON.stringify([sec, cur])) return;
    localStorage.setItem('__seeded', JSON.stringify([sec, cur]));
    localStorage.setItem('sslt_sections_v1', JSON.stringify(sec));
    localStorage.setItem('sslt_current_v1', cur);
    localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: th || 'light', textScale: 100, dyslexic: false }));
  }, [sections, current, theme]);
  await page.goto(URL_PAGE);
  await page.waitForSelector('#summaryTableBody tr');
  await settle(page, 150);
}
const stored = () => page.evaluate(() => localStorage.getItem('sslt_sections_v1'));
const dash = () => page.evaluate(() => {
  const g = id => document.getElementById(id);
  return {
    open: !g('dashStage').hidden && g('dashStage').classList.contains('is-fullscreen'),
    title: g('dashTitle').textContent, sub: g('dashSub').textContent,
    stats: [...g('dashStats').children].map(c => [c.querySelector('b').textContent, c.querySelector('span').textContent]),
    thermo: !!g('dashGoal').querySelector('.dash-thermo'),
    fill: g('dashGoal').querySelector('.dash-fill') ? g('dashGoal').querySelector('.dash-fill').style.width : null,
    label: g('dashGoal').querySelector('.dash-thermo') ? g('dashGoal').querySelector('.dash-thermo').getAttribute('aria-label') : null,
    caption: g('dashGoal').querySelector('.dash-goal') ? g('dashGoal').querySelector('.dash-goal').textContent : null,
    weekly: g('dashWeekly').textContent,
    genres: [...g('dashGenres').children].map(li => li.textContent),
    html: g('dashStage').outerHTML, text: g('dashStage').innerText
  };
});
const summaryTotals = () => page.evaluate(() => {
  let pages = 0, minutes = 0, fin = 0;
  document.querySelectorAll('#summaryTableBody tr').forEach(tr => {
    const td = tr.children;
    fin += +td[2].textContent; pages += +td[4].textContent; minutes += +td[5].textContent;
  });
  return { pages, minutes, fin, readers: document.querySelectorAll('#summaryTableBody tr').length };
});
async function open() { await page.click('#dashBtn'); await page.waitForSelector('#dashStage.is-fullscreen'); await settle(page, 100); }
async function close() { await page.click('#dashExitBtn'); await settle(page, 100); }

/* every text element in the dashboard: inside its own box, inside the stage, not overlapping another, no scroll */
async function layout(label) {
  const r = await page.evaluate(() => {
    const stage = document.getElementById('dashStage'), sr = stage.getBoundingClientRect(), bad = [], boxes = [];
    const w = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!n.nodeValue.trim()) continue;
      const el = n.parentElement, rg = document.createRange(); rg.selectNodeContents(n);
      const t = rg.getBoundingClientRect(), b = el.getBoundingClientRect();
      const name = el.tagName.toLowerCase() + '#' + (el.id || el.className || '') + ' "' + n.nodeValue.trim().slice(0, 24) + '"';
      if (t.width === 0 && t.height === 0) { bad.push('zero box ' + name); continue; }
      if (t.left < b.left - 1 || t.right > b.right + 1 || t.top < b.top - 1 || t.bottom > b.bottom + 1) bad.push('outside its element ' + name);
      if (t.left < sr.left - 1 || t.right > sr.right + 1 || t.top < sr.top - 1 || t.bottom > sr.bottom + 1) bad.push('outside the stage ' + name);
      boxes.push({ name, t: { l: t.left, r: t.right, tp: t.top, b: t.bottom } });
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].t, c = boxes[j].t;
      if (a.l < c.r - 1 && c.l < a.r - 1 && a.tp < c.b - 1 && c.tp < a.b - 1) bad.push('overlap ' + boxes[i].name + ' / ' + boxes[j].name);
    }
    const small = [];
    stage.querySelectorAll('*').forEach(e => { const own = [...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim()); if (own) { const px = parseFloat(getComputedStyle(e).fontSize); if (px < 23.99) small.push(e.tagName + ' ' + px); } });
    return { bad, count: boxes.length, small, scrollX: stage.scrollWidth - stage.clientWidth, scrollY: stage.scrollHeight - stage.clientHeight };
  });
  ok(r.count > 0, `${label}: text was measured (${r.count} runs)`);
  eq(r.bad, [], `${label}: every text run inside its box, inside the stage, no overlaps`);
  ok(r.scrollX <= 0 && r.scrollY <= 0, `${label}: no scrolling needed (x ${r.scrollX}, y ${r.scrollY})`);
  return r;
}
// The browser refuses to resize a window that is in real fullscreen, so each size: close, resize, open.
async function atSize(w, h, fn) {
  if (await page.evaluate(() => !document.getElementById('dashStage').hidden)) await close();
  await page.setViewportSize({ width: w, height: h }); await settle(page, 120);
  await open(); await fn();
}
async function layoutAll(label) {
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await atSize(w, h, async () => {
      const r = await layout(`${label} @${w}x${h}`);
      if (w === 1280) eq(r.small, [], `${label}: nothing under 24 px at 1280x720`);
    });
  }
  await atSize(1280, 720, async () => {});
}

/* ---------- 20 invented students, class goal 8000, weekly goal 100 ---------- */
const BIG = classRecord(20);
await load({ 'Period 3': BIG }, 'Period 3');
const before = await stored();
const tot = await summaryTotals();
ok(tot.pages > 0 && tot.minutes > 0 && tot.fin > 0, 'the seeded class has pages, minutes and finished books: ' + JSON.stringify(tot));
await open();
let d = await dash();
ok(d.open, 'Project class dashboard opens the stage');
eq(d.stats, [[tot.pages.toLocaleString('en-US'), 'pages read'], [tot.minutes.toLocaleString('en-US'), 'minutes read'], [tot.fin.toLocaleString('en-US'), 'books finished']], 'totals equal the sum of the summary rows');
eq(d.title, 'Period 3 reading', 'the title is the class');
ok(/All dates · 20 readers/.test(d.sub), 'sub line: ' + d.sub);
ok(d.thermo && d.fill === Math.min(100, Math.floor(tot.pages / 8000 * 100)) + '%', 'thermometer fill is the percent of the goal: ' + d.fill);
eq(d.caption, `Class goal: ${tot.pages.toLocaleString('en-US')} of 8,000 pages, ${Math.floor(tot.pages / 8000 * 100)}%, ${(8000 - tot.pages).toLocaleString('en-US')} to go`, 'the caption is the text alternative');
ok(d.label === d.caption, 'the thermometer is role=img with the same sentence');
// readers who met this week's goal, counted from the table's "This week" values
const expectMet = await page.evaluate(() => [...document.querySelectorAll('#summaryTableBody tr .gval')].filter(e => { const [a, b] = e.textContent.split('/').map(Number); return a >= b; }).length);
eq(d.weekly, `${expectMet} of 20 readers met this week’s goal`, 'readers who met this week’s goal');
ok(d.genres.length === 7 && /^\+\d+ more genres$/.test(d.genres[6]), 'at most 6 genres, then "+N more": ' + JSON.stringify(d.genres));
// no names anywhere: text, attributes, and the aria labels
const leaks = NAMES.flatMap(n => [n, ...n.split(/[ -]/)]).filter(t => t.length > 2 && (d.html.includes(t) || d.text.includes(t)));
eq(leaks, [], 'no student name (or part of one) in the dashboard DOM');
eq(await stored(), before, 'opening the dashboard writes nothing');
await layoutAll('20 students, goal 8000');
if (SHOTS) {
  await atSize(1280, 720, () => page.screenshot({ path: path.join(SHOTS, 'dashboard-20-light-1280x720.png') }));
  await atSize(1920, 1080, () => page.screenshot({ path: path.join(SHOTS, 'dashboard-20-light-1920x1080.png') }));
  await atSize(1280, 720, async () => {});
}
await close();
ok(!(await dash()).open, 'Exit closes it');
ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'dashBtn'), 'focus returns to the button');
eq(await stored(), before, 'closing writes nothing');

/* ---------- follows From / To ---------- */
await page.fill('#filterFrom', '2026-10-26'); await page.fill('#filterTo', '2026-11-01');
await page.dispatchEvent('#filterFrom', 'change');
const wk = await summaryTotals();
ok(wk.minutes < tot.minutes, 'the filter lowers the table totals');
await open(); d = await dash();
eq(d.stats[0][0], wk.pages.toLocaleString('en-US'), 'dashboard pages follow the filter');
eq(d.stats[1][0], wk.minutes.toLocaleString('en-US'), 'dashboard minutes follow the filter');
ok(/Oct 26 to Nov 1/.test(d.sub), 'sub line names the dates: ' + d.sub);
ok(d.caption.startsWith('Class goal: ' + wk.pages.toLocaleString('en-US') + ' of 8,000'), 'goal sentence follows the filter');
await close();
// AI-303: with a genre filter the books finished and the genre pills follow it; the sub-line says what "readers" counts
{
  const opts = await page.$$eval('#filterGenre option', ns => ns.map(n => n.value).filter(Boolean));
  ok(opts.length > 0, 'the seeded class has genres to filter by: ' + opts.join(', '));
  await page.selectOption('#filterGenre', opts[0]);
  await open();
  const f = await dash();
  eq(f.genres.length <= 1, true, 'with a genre filter the pills hold only that genre: ' + JSON.stringify(f.genres));
  ok(f.genres.every(t => t.startsWith(opts[0] + ' ')), 'and it is the chosen genre');
  const books = Number(f.stats[2][0].replace(/,/g, ''));
  ok(books <= tot.fin, `books finished follow the filter (${books} of ${tot.fin})`);
  eq(books, f.genres.length ? Number(f.genres[0].split(' ').pop()) : 0, 'books finished equals the genre pill count');
  ok(/on the roster$/.test(f.sub), 'the sub-line says readers are the roster: ' + f.sub);
  await close();
  await page.selectOption('#filterGenre', '');
  await page.evaluate(() => { document.getElementById('printArea').textContent = 'LAST PRINT'; window.dispatchEvent(new Event('afterprint')); });
  eq(await page.textContent('#printArea'), '', 'afterprint empties #printArea, so a plain Ctrl+P cannot reprint the last sheet');
  // AI-309: and that plain Ctrl+P prints the page itself, not a blank sheet; with a sheet in #printArea only the sheet shows
  await page.emulateMedia({ media: 'print' });
  const seen = () => page.evaluate(() => {
    const h = document.querySelector('h1'), pa = document.getElementById('printArea');
    const vis = n => { const c = getComputedStyle(n); return c.display !== 'none' && c.visibility === 'visible'; };
    const box = h.getBoundingClientRect();
    return { h1: vis(h) && box.width > 0 && box.height > 0, pa: getComputedStyle(pa).display };
  });
  eq(await seen(), { h1: true, pa: 'none' }, 'plain Ctrl+P after a sheet print: the page itself prints and the empty sheet area stays out');
  await page.evaluate(() => { document.getElementById('printArea').textContent = 'A SHEET'; });
  eq(await seen(), { h1: false, pa: 'block' }, 'while a print button has filled #printArea, only the sheet prints');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  eq(await seen(), { h1: true, pa: 'none' }, 'and after afterprint the page prints normally again');
  await page.emulateMedia({ media: 'screen' });
}
await page.click('#clearFilterBtn');

/* ---------- class goal: 0 (off), below, at, above ---------- */
async function goalState(pagesGoal) {
  await page.fill('#classGoalPages', String(pagesGoal)); await page.dispatchEvent('#classGoalPages', 'change');
  await open(); const x = await dash(); await close(); return x;
}
const t0 = await summaryTotals();
d = await goalState('');
ok(!d.thermo && d.caption === null, 'no class goal: no thermometer');
d = await goalState(t0.pages * 2);
ok(d.fill === '50%' && /, 50%, \d[\d,]* to go$/.test(d.caption), 'below goal: 50% and "to go": ' + d.caption);
d = await goalState(t0.pages);
ok(d.fill === '100%' && d.caption.endsWith('100%, goal reached'), 'at goal: full and "goal reached": ' + d.caption);
d = await goalState(Math.ceil(t0.pages / 2));
ok(d.fill === '100%' && /, 200%, goal reached$/.test(d.caption), 'above goal: bar full, the real percent (200%): ' + d.caption);
// the stored record: field saved once set, removed when cleared, never on a class that does not use it
let rec = JSON.parse(await stored())['Period 3'];
eq(rec.classGoalPages, Math.ceil(t0.pages / 2), 'classGoalPages is saved with the class');
await page.fill('#classGoalPages', ''); await page.dispatchEvent('#classGoalPages', 'change');
rec = JSON.parse(await stored())['Period 3'];
ok(!('classGoalPages' in rec), 'cleared goal leaves no field on the record');
await page.fill('#classGoalPages', '8000'); await page.dispatchEvent('#classGoalPages', 'change');

/* ---------- a class that never uses it keeps its shape ---------- */
const OLD = classRecord(4, { goal: 0, weekly: false });
const page2 = await prepPage(browser, BASE, { width: 1280, height: 720 });
await page2.clock.setFixedTime(new Date('2026-10-30T15:00:00Z'));
await page2.addInitScript(sec => { if (localStorage.getItem('__s')) return; localStorage.setItem('__s', '1'); localStorage.setItem('sslt_sections_v1', JSON.stringify({ Old: sec })); localStorage.setItem('sslt_current_v1', 'Old'); }, OLD);
await page2.goto(URL_PAGE); await page2.waitForSelector('#summaryTableBody tr');
const oldKeys = Object.keys(OLD).sort();
await page2.fill('#goalMinutes', '15'); await page2.dispatchEvent('#goalMinutes', 'change');
const after = JSON.parse(await page2.evaluate(() => localStorage.getItem('sslt_sections_v1')))['Old'];
eq(Object.keys(after).sort(), oldKeys, 'a class without a class goal is saved with exactly the keys it had');
await page2.click('#dashBtn'); await page2.waitForSelector('#dashStage.is-fullscreen');
eq(await page2.evaluate(() => !!document.querySelector('#dashGoal .dash-thermo')), false, 'no goal, no thermometer on the old class');
ok(/^\d+ of 4 readers met this week’s goal$/.test(await page2.evaluate(() => document.getElementById('dashWeekly').textContent)), 'a minutes-only weekly goal still gives the readers-met line');
await page2.close();

/* ---------- percent is floored; a small fill is not hidden by the bulb ---------- */
d = await goalState(t0.pages + Math.ceil(t0.pages * 0.004));
ok(/, 99%, \d[\d,]* to go$/.test(d.caption) && d.fill === '99%', 'about 99.6% of the goal reads 99% and "to go", never 100%: ' + d.caption);
const SMALL = [2, 3, 4, 5, 8];
for (const pct of SMALL) {
  d = await goalState(Math.ceil(t0.pages * 100 / (pct + 0.4)));   // pct.4 percent, floored to pct
  ok(d.fill === pct + '%', `a goal ${pct}.4% reached fills ${pct}%: ` + d.fill);
  await open();
  const geo = await page.evaluate(() => {
    const bulb = document.querySelector('#dashGoal .dash-bulb').getBoundingClientRect();
    const fillEl = document.querySelector('#dashGoal .dash-fill'), fill = fillEl.getBoundingClientRect();
    const hit = document.elementFromPoint(fill.left + fill.width / 2, fill.top + fill.height / 2);
    return { bulbRight: bulb.right, fillLeft: fill.left, fillW: fill.width, hitIsFill: hit === fillEl };
  });
  ok(geo.fillW >= 4 && geo.fillLeft >= geo.bulbRight - 0.5 && geo.hitIsFill, `${pct}%: the fill is visible, to the right of the bulb and not under it (${JSON.stringify(geo)})`);
  await close();
}
d = await goalState(8000);

/* ---------- 40-book challenge: band counts only, no names, three sizes ---------- */
{
  const rec = classRecord(20); rec.bookChallenge = 40;
  NAMES.slice(0, 20).forEach((n, i) => { rec.finished[n] = Array.from({ length: i * 2 + (i % 3) }, (_, k) => 'bk' + k); });
  await load({ 'Period 4': rec }, 'Period 4');
  const counts = await page.evaluate(() => [...document.querySelectorAll('#summaryTableBody tr .chal-col .gval')].map(e => +e.textContent.split(' of ')[0]));
  eq(counts.length, 20, 'the Challenge column has a value for every student');
  const want = [10, 20, 30, 40].map(n => counts.filter(c => c >= n).length);
  ok(want[0] > 0 && want[1] > 0 && want[2] > 0, 'the seeded class reaches several bands: ' + want);
  await open(); d = await page.evaluate(() => ({ title: document.getElementById('dashBandsTitle').textContent, items: [...document.querySelectorAll('#dashBandsList li')].map(li => li.textContent), hidden: document.getElementById('dashBands').hidden,
    html: document.getElementById('dashStage').outerHTML, text: document.getElementById('dashStage').innerText }));
  ok(!d.hidden, 'the challenge block shows');
  eq(d.title, '40-book challenge: readers who have finished', 'its title');
  eq(d.items, [`10+ books: ${want[0]}`, `20+ books: ${want[1]}`, `30+ books: ${want[2]}`, `All 40: ${want[3]}`], 'band counts equal the table\'s own Challenge values');
  const leaks2 = NAMES.flatMap(n => [n, ...n.split(/[ -]/)]).filter(t => t.length > 2 && (d.html.includes(t) || d.text.includes(t)));
  eq(leaks2, [], 'no student name in the dashboard with the challenge on');
  ok(!/\b\d+ of 40\b/.test(d.text), 'no per-student "N of 40" on the dashboard');
  await layoutAll('challenge on');
  if (SHOTS) {
    await atSize(1920, 1080, () => page.screenshot({ path: path.join(SHOTS, 'dashboard-challenge-1920x1080.png') }));
    await atSize(1280, 720, () => page.screenshot({ path: path.join(SHOTS, 'dashboard-challenge-1280x720.png') }));
  }
  await close();
  // a class with no challenge: the block is hidden
  await load({ 'Period 3': classRecord(6) }, 'Period 3');
  await open();
  ok(await page.evaluate(() => document.getElementById('dashBands').hidden), 'no challenge, no band block');
  await close();
}

/* ---------- other shapes, each laid out at three sizes ---------- */
const SHAPES = {
  'zero goal reached, zero reading': { 'Period 1': { roster: NAMES.slice(0, 3), logs: {}, finished: {}, genres: {}, weeklyGoalPages: 50, weeklyGoalMinutes: 20, classGoalPages: 500, rosterName: '', idNames: {} } },
  'huge totals, long class name': { ['Seventh Grade Honors English Language Arts, Period 6 (Room 214)']: (() => { const r = classRecord(20, { goal: 999999 }); Object.keys(r.logs).forEach((n, i) => { r.logs[n][3].pagesTo = 40000 + i; r.logs[n].push(E('big' + i, '2026-10-29', 'Epic ' + i, 5000000, 9999)); }); return r; })() },
  'goal met, no weekly goal': { 'Period 2': classRecord(12, { goal: 100, weekly: false }) },
  'one reader': { 'Solo': classRecord(1, { goal: 10 }) },
  'challenge, every band zero, long names': { ['Seventh Grade Honors English Language Arts, Period 6 (Room 214)']: Object.assign(classRecord(20, { goal: 999999 }), { bookChallenge: 40 }) },
  'challenge, tiny target': { 'Period 8': Object.assign(classRecord(9), { bookChallenge: 2 }) },
  'challenge, huge band counts': { 'Period 9': (() => { const r = classRecord(20); r.bookChallenge = 40; NAMES.slice(0, 20).forEach(n => { r.finished[n] = Array.from({ length: 45 }, (_, k) => 'bk' + k); }); return r; })() },
  'hostile class name': { ['<img src=x onerror=window.__pwned=1>']: classRecord(5) }
};
for (const [label, sec] of Object.entries(SHAPES)) {
  const cur = Object.keys(sec)[0];
  const p = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await p.clock.setFixedTime(new Date('2026-10-30T15:00:00Z'));
  await p.addInitScript(([s, c]) => { if (localStorage.getItem('__s')) return; localStorage.setItem('__s', '1'); localStorage.setItem('sslt_sections_v1', JSON.stringify(s)); localStorage.setItem('sslt_current_v1', c); }, [sec, cur]);
  await p.goto(URL_PAGE); await p.waitForSelector('#summaryTableBody tr'); await settle(p, 100);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    if (await p.evaluate(() => !document.getElementById('dashStage').hidden)) { await p.click('#dashExitBtn'); await settle(p, 100); }
    await p.setViewportSize({ width: w, height: h }); await settle(p, 120);
    await p.click('#dashBtn'); await p.waitForSelector('#dashStage.is-fullscreen'); await settle(p, 120);
    const r = await p.evaluate(() => {
      const stage = document.getElementById('dashStage'), sr = stage.getBoundingClientRect(), bad = [], boxes = [];
      const wk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT); let n;
      while ((n = wk.nextNode())) {
        if (!n.nodeValue.trim()) continue;
        const el = n.parentElement, rg = document.createRange(); rg.selectNodeContents(n);
        const t = rg.getBoundingClientRect(), b = el.getBoundingClientRect(), nm = el.tagName.toLowerCase() + ' "' + n.nodeValue.trim().slice(0, 24) + '"';
        if (t.left < b.left - 1 || t.right > b.right + 1 || t.top < b.top - 1 || t.bottom > b.bottom + 1) bad.push('outside element ' + nm);
        if (t.left < sr.left - 1 || t.right > sr.right + 1 || t.top < sr.top - 1 || t.bottom > sr.bottom + 1) bad.push('outside stage ' + nm);
        boxes.push({ nm, t });
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].t, c = boxes[j].t;
        if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) bad.push('overlap ' + boxes[i].nm + ' / ' + boxes[j].nm);
      }
      const small = [];
      stage.querySelectorAll('*').forEach(e => { if ([...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim()) && parseFloat(getComputedStyle(e).fontSize) < 23.99) small.push(e.tagName); });
      return { bad, n: boxes.length, small, sx: stage.scrollWidth - stage.clientWidth, sy: stage.scrollHeight - stage.clientHeight, pwned: !!window.__pwned };
    });
    ok(r.n > 0, `${label} @${w}x${h}: measured ${r.n} runs`);
    eq(r.bad, [], `${label} @${w}x${h}: text inside its boxes, no overlaps`);
    ok(r.sx <= 0 && r.sy <= 0, `${label} @${w}x${h}: no scrolling (x ${r.sx}, y ${r.sy})`);
    if (w === 1280) eq(r.small, [], `${label}: nothing under 24 px`);
    ok(!r.pwned, `${label}: markup in a class name stays text`);
  }
  if (label === 'zero goal reached, zero reading') {
    const x = await p.evaluate(() => [document.getElementById('dashStats').innerText.replace(/\s+/g, ' '), document.getElementById('dashGoal').innerText.replace(/\s+/g, ' '), document.getElementById('dashWeekly').innerText]);
    ok(/^0 pages read 0 minutes read 0 books finished$/.test(x[0]), 'zero reading shows zeros: ' + x[0]);
    ok(/0 of 500 pages, 0%, 500 to go/.test(x[1]), 'zero against a goal: ' + x[1]);
    ok(x[2] === '0 of 3 readers met this week’s goal', 'zero of three met the weekly goal: ' + x[2]);
  }
  if (label === 'one reader') ok((await p.evaluate(() => document.getElementById('dashSub').textContent)).endsWith('1 reader on the roster'), 'one reader is singular');
  await p.close();
}

/* ---------- dark, for the screenshots; and the page is otherwise unchanged ---------- */
if (SHOTS) {
  const p = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await p.clock.setFixedTime(new Date('2026-10-30T15:00:00Z'));
  await p.addInitScript(([s]) => { if (localStorage.getItem('__s')) return; localStorage.setItem('__s', '1'); localStorage.setItem('sslt_sections_v1', JSON.stringify(s)); localStorage.setItem('sslt_current_v1', 'Period 3'); localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark', textScale: 100, dyslexic: false })); }, [{ 'Period 3': BIG }]);
  await p.goto(URL_PAGE); await p.waitForSelector('#summaryTableBody tr');
  await p.click('#dashBtn'); await p.waitForSelector('#dashStage.is-fullscreen'); await settle(p, 200);
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark'), 'dark theme is on');
  await p.screenshot({ path: path.join(SHOTS, 'dashboard-20-dark-1920x1080.png') });
  await p.click('#dashExitBtn'); await settle(p, 100);
  await p.setViewportSize({ width: 1280, height: 720 }); await settle(p, 200);
  await p.click('#dashBtn'); await p.waitForSelector('#dashStage.is-fullscreen'); await settle(p, 200);
  await p.screenshot({ path: path.join(SHOTS, 'dashboard-20-dark-1280x720.png') });
  await p.close();
}

// AI-303: at 360px the page does not scroll sideways
{
  if (await page.evaluate(() => !document.getElementById('dashStage').hidden)) await close();
  await page.setViewportSize({ width: 360, height: 740 }); await settle(page, 200);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no sideways scroll at 360px');
}

eq(errors, [], 'no page errors');
console.log(`${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
