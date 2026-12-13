// smoke-rotation.mjs — 049's tasting rotation, projected timer and table cards
// (E13 session 2). The arithmetic is plan.test.mjs's; this drives the page.
//
//   node Tools/book-tasting-menu-generator/test/smoke-rotation.mjs
//   SHOTS=<folder> node …    also writes the screenshots
//
// Holds down:
//   Settings: a table per course by default; nothing is saved on a menu until the
//   Rotation tab is used; saved per menu, kept by reload, duplicate and rename.
//   Clock (Playwright's fake one): ticks, pauses, resumes, Rotate now starts a fresh
//   round, zero chimes and moves on, a tab asleep through two rounds catches up,
//   the last round ends the run; another menu or new settings start over.
//   Print: the chart (landscape) and a card per course (two to a page), counted
//   against Chromium's PDF; the other tabs keep the page they had.
//   Layout: every table count at 1280x720, 1920x1080 and 1024x768 with long names
//   keeps text inside its card, nothing under 24px, no scrolling; 360px has no
//   sideways scroll. Run again with FONTCONFIG_FILE=…/dejavu-fonts.conf.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9285;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/049-book-tasting-menu-generator.html';
const SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const j = JSON.stringify;
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
console.log('Book Tasting Menu Generator — rotation, timer and table cards');

const server = await serve(PORT);
const browser = await launch();

/* Five courses, six made-up books. */
const BOOKS = [
  ['The Clockmaker’s Apprentice', 'A. Sample', 'Mystery'],
  ['The Locked Greenhouse', 'B. Sample', 'Mystery'],
  ['Two Rivers Home', 'C. Sample', 'Historical fiction'],
  ['The Last Lantern', 'D. Sample', 'Fantasy'],
  ['Seven Ways to Build a Bridge', 'E. Sample', 'Nonfiction'],
  ['Orbit Club', 'F. Sample', 'Science fiction']
].map(([title, author, genre], i) => ({ id: 'b' + i, title, author, genre, blurb: 'A made-up blurb.', cover: null }));

const seedOf = (menus, current = Object.keys(menus)[0]) => {
  const s = { btmg_menus_list_v1: j(Object.keys(menus)), btmg_menu_current_v1: current };
  for (const [n, rec] of Object.entries(menus)) s['btmg_menu_v1:' + n] = j(rec);
  return s;
};

async function open(seed, { size = { width: 1280, height: 720 }, clock = false } = {}) {
  const page = await prepPage(browser, BASE, size);
  await page.addInitScript(s => {
    window.__prints = 0;
    window.print = () => { window.__prints++; };
    // count the chime's notes without making a sound
    window.__tones = 0;
    const node = () => ({ connect() {}, frequency: {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, start() { window.__tones++; }, stop() {} });
    window.AudioContext = class { constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; } createOscillator() { return node(); } createGain() { return { connect() {}, gain: node().gain }; } resume() {} };
    window.prompt = (q, d) => window.__nextName || d;
    window.confirm = () => true;
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (s) Object.keys(s).forEach(k => localStorage.setItem(k, s[k]));
  }, seed || null);
  if (clock) await page.clock.install({ time: new Date('2026-09-14T09:00:00') });
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  // paused, so only runFor() and fastForward() move it and every figure is exact
  if (clock) await page.clock.pauseAt(new Date('2026-09-14T09:05:00'));
  else await settle(page, 200);
  return page;
}
const recordOf = (page, n) => page.evaluate(n => JSON.parse(localStorage.getItem('btmg_menu_v1:' + n)), n);
const settings = page => page.evaluate(() => ['rotTables', 'rotGroups', 'rotMinutes'].map(id => document.getElementById(id).value));
const setNum = async (page, id, v) => { await page.fill('#' + id, String(v)); await page.dispatchEvent('#' + id, 'change'); };
const stage = page => page.evaluate(() => ({
  hidden: document.getElementById('rotStage').hidden,
  round: document.getElementById('rsRound').textContent,
  clock: document.getElementById('rsClock').textContent,
  status: document.getElementById('rsStatus').textContent,
  start: document.getElementById('rsStart').textContent,
  startOff: document.getElementById('rsStart').disabled,
  rotateOff: document.getElementById('rsRotate').disabled,
  groups: [...document.querySelectorAll('.rs-group')].map(e => e.textContent),
  heads: [...document.querySelectorAll('.rs-card h3')].map(e => e.textContent)
}));
const tones = page => page.evaluate(() => window.__tones);

/* ── settings and the chart ────────────────────────────────────────────── */
{
  const page = await open(seedOf({ Fall: { books: BOOKS }, Spring: { books: BOOKS.slice(0, 2) } }));
  const rawBefore = await page.evaluate(() => localStorage.getItem('btmg_menu_v1:Fall'));
  eq(await page.isVisible('#rotationOptions'), false, 'the rotation card waits for its tab');
  eq(await page.isVisible('#previewBtn'), false, 'no Preview on the menu tab');
  await page.click('#tabRotation');
  eq(await settings(page), ['5', '5', '5'], 'a table per course, a group per table, five minutes');
  eq(await page.textContent('#printBtn'), 'Print rotation chart', 'Print is named for the chart');
  eq(await page.evaluate(() => localStorage.getItem('btmg_menu_v1:Fall')), rawBefore, 'opening the tab saves nothing on the menu');
  await setNum(page, 'rotGroups', 6);
  eq((await recordOf(page, 'Fall')).rotation, { tables: 5, groups: 6, minutes: 5 }, 'a changed setting is saved on the menu');
  eq((await recordOf(page, 'Fall')).books.length, 6, 'with its books');
  const chart = await page.$$eval('#rotChartWrap tr', rows => rows.map(r => [...r.cells].map(c => c.textContent)));
  eq(chart[0], ['Table', 'Round 1', 'Round 2', 'Round 3', 'Round 4', 'Round 5'], 'the chart has a column a round');
  eq(chart.length, 6, 'and a row a table');
  eq(chart[1], ['Table 1Mystery', 'Groups 1 and 6', 'Group 5', 'Group 4', 'Group 3', 'Group 2'], 'table 1 round by round');
  for (let g = 1; g <= 6; g++) {
    const at = [1, 2, 3, 4, 5].map(r => chart.slice(1).findIndex(row => new RegExp(`\\b${g}\\b`).test(row[r])));
    eq([...at].sort(), [0, 1, 2, 3, 4], `group ${g} is at every table once`);
  }
  eq(await page.isVisible('#rotWarn'), false, 'every course has a table');
  await setNum(page, 'rotTables', 3);
  eq(await page.textContent('#rotWarn'), 'Not on any table: Nonfiction and Science fiction. Add tables to include them.', 'fewer tables than courses is said');
  await setNum(page, 'rotTables', 40);
  await page.focus('#rotMinutes');
  await setNum(page, 'rotMinutes', 0);
  await page.focus('#printBtn');
  eq(await settings(page), ['12', '6', '1'], 'out-of-range values are clamped on screen');
  await setNum(page, 'rotTables', 5); await setNum(page, 'rotMinutes', 7);
  await page.reload({ waitUntil: 'load' }); await settle(page, 200);
  await page.click('#tabRotation');
  eq(await settings(page), ['5', '6', '7'], 'the settings survive a reload');
  await page.selectOption('#menuSelect', 'Spring');
  eq(await settings(page), ['1', '2', '5'], 'another menu has its own defaults');
  eq((await recordOf(page, 'Spring')).rotation, undefined, 'and nothing saved on it');
  await page.selectOption('#menuSelect', 'Fall');
  await page.click('#duplicateMenuBtn');
  eq((await recordOf(page, 'Fall copy')).rotation, { tables: 5, groups: 6, minutes: 7 }, 'Duplicate carries the settings');
  await page.evaluate(() => { window.__nextName = 'Winter'; });
  await page.click('#renameMenuBtn');
  eq((await recordOf(page, 'Winter')).rotation, { tables: 5, groups: 6, minutes: 7 }, 'Rename keeps them');
  await page.fill('#newTitle', 'One More'); await page.click('#addBookBtn');
  eq((await recordOf(page, 'Winter')).rotation, { tables: 5, groups: 6, minutes: 7 }, 'and so does adding a book');
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], 'axe: the rotation tab');
  await page.context().close();
}

/* ── the clock ─────────────────────────────────────────────────────────── */
{
  const page = await open(seedOf({ Fall: { books: BOOKS, rotation: { tables: 5, groups: 6, minutes: 5 } }, Spring: { books: BOOKS } }), { clock: true });
  await page.keyboard.press('f');
  eq((await stage(page)).hidden, true, 'F does nothing while the screen is closed');
  await page.click('#tabRotation');
  await page.click('#projectBtn');
  await page.waitForSelector('#rotStage.is-fullscreen');
  await page.clock.runFor(300);
  let s = await stage(page);
  eq([s.hidden, s.round, s.clock, s.status, s.start], [false, 'Round 1 of 5', '5:00', 'Ready', 'Start'], 'Project shows round one, not yet running');
  eq(s.groups, ['Groups 1 and 6', 'Group 2', 'Group 3', 'Group 4', 'Group 5'], 'each table names its groups');
  eq(s.heads, ['Table 1: Mystery', 'Table 2: Historical fiction', 'Table 3: Fantasy', 'Table 4: Nonfiction', 'Table 5: Science fiction'], 'and its course');
  eq(await page.$$eval('.rs-card:first-child li', l => l.map(x => x.textContent)), ['The Clockmaker’s Apprentice', 'The Locked Greenhouse'], 'with that course’s titles');
  eq(await page.evaluate(() => !!document.querySelector('#rotStage.is-fullscreen')), true, 'on stage');

  await page.click('#rsStart');
  await page.clock.runFor(61000);
  s = await stage(page);
  eq([s.clock, s.status, s.start], ['3:59', 'Tasting', 'Pause'], 'the clock counts down');
  await page.click('#rsStart');
  await page.clock.runFor(30000);
  s = await stage(page);
  eq([s.clock, s.status, s.start], ['3:59', 'Paused', 'Resume'], 'Pause holds it');
  await page.click('#rsStart');
  await page.clock.runFor(9000);
  eq((await stage(page)).clock, '3:50', 'Resume goes on from there');

  await page.click('#rsRotate');
  s = await stage(page);
  eq([s.round, s.clock, s.status], ['Round 2 of 5', '5:00', 'Tasting'], 'Rotate now starts a fresh round');
  eq(s.groups, ['Group 5', 'Groups 1 and 6', 'Group 2', 'Group 3', 'Group 4'], 'and moves every group on a table');
  eq(await tones(page), 0, 'no chime before a round runs out');

  await page.clock.runFor(300500);
  s = await stage(page);
  eq([s.round, s.status], ['Round 3 of 5', 'Rotate now! Move to your next table.'], 'at zero it moves on and says so');
  eq(await tones(page), 6, 'and chimes');
  await page.clock.runFor(25000);
  eq((await stage(page)).status, 'Tasting', 'the Rotate line goes after a while');

  // asleep through two rounds: time jumps, the timer fires late and once
  await page.clock.fastForward('10:00');
  await page.clock.runFor(300);
  s = await stage(page);
  eq(s.round, 'Round 5 of 5', 'a tab asleep through two rounds comes back to the right one');
  eq(s.clock, '4:35', 'with the right time left');
  eq(await tones(page), 12, 'and one chime for the catch-up');

  await page.clock.fastForward('06:00');
  await page.clock.runFor(300);
  s = await stage(page);
  eq([s.round, s.clock, s.status, s.startOff, s.rotateOff], ['Round 5 of 5', '0:00', 'All 5 rounds done.', true, true], 'the fifth round ends the run');
  eq(await tones(page), 18, 'with a last chime');
  await page.clock.runFor(600000);
  eq(await tones(page), 18, 'and no more after that');

  await page.click('#rsReset');
  s = await stage(page);
  eq([s.round, s.clock, s.status, s.start, s.startOff], ['Round 1 of 5', '5:00', 'Ready', 'Start', false], 'Reset goes back to round one');

  await page.keyboard.press('n');
  eq([(await stage(page)).round, (await stage(page)).status], ['Round 2 of 5', 'Ready'], 'N rotates a clock that is not running, without starting it');
  await page.keyboard.press('s');
  await page.clock.runFor(2000);
  eq((await stage(page)).clock, '4:58', 'S starts it');

  await page.click('#rsClose');
  await page.clock.runFor(60000);
  eq((await stage(page)).hidden, true, 'Close takes the screen away');
  await page.click('#projectBtn');
  await page.clock.runFor(300);
  s = await stage(page);
  eq([s.round, s.clock, s.start], ['Round 2 of 5', '3:58', 'Pause'], 'and the clock kept running behind it');
  await page.click('#rsClose');
  await page.clock.runFor(300);

  await page.selectOption('#menuSelect', 'Spring');
  await page.click('#projectBtn');
  await page.clock.runFor(300);
  s = await stage(page);
  eq([s.round, s.clock, s.start], ['Round 1 of 5', '5:00', 'Start'], 'another menu starts from round one');
  await page.click('#rsStart');
  await page.click('#rsClose');
  await page.clock.runFor(300);
  await setNum(page, 'rotMinutes', 3);
  await page.click('#projectBtn');
  await page.clock.runFor(300);
  s = await stage(page);
  eq([s.clock, s.start], ['3:00', 'Start'], 'so do new settings');
  eq(await page.evaluate(() => Object.keys(localStorage).filter(k => /^btmg/.test(k)).sort()),
    ['btmg_legacy_moved_v1', 'btmg_menu_current_v1', 'btmg_menu_v1:Fall', 'btmg_menu_v1:Spring', 'btmg_menus_list_v1'], 'the clock adds no storage key (btmg_legacy_moved_v1 is the one-time legacy-move flag, set at load since v849)');
  await page.context().close();
}

/* ── nothing to project or print ───────────────────────────────────────── */
{
  const page = await open(null);
  const said = [];
  page.on('dialog', d => { said.push(d.message()); d.accept(); });
  await page.click('#tabRotation');
  await page.click('#projectBtn');
  await page.click('#printBtn');
  await page.click('#tabCards');
  await page.click('#printBtn');
  eq(said, Array(3).fill('Add at least one book first.'), 'an empty menu says so');
  eq([(await stage(page)).hidden, await page.evaluate(() => window.__prints)], [true, 0], 'and neither projects nor prints');
  await page.context().close();
}

/* ── print: the chart and the table cards ──────────────────────────────── */
const pdfOf = async page => {
  const buf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
  return pdfPages(buf);
};
{
  const page = await open(seedOf({ Fall: { books: BOOKS } }));
  await page.click('#tabRotation');
  await setNum(page, 'rotTables', 12); await setNum(page, 'rotGroups', 12);
  await page.click('#printBtn');
  eq(await page.evaluate(() => window.__prints), 1, 'Print prints the chart');
  eq(await page.$$eval('#printArea tbody tr', r => r.length), 12, 'twelve tables on it');
  ok(await page.evaluate(() => /landscape/.test(document.getElementById('pk-page-style').textContent)), 'on a landscape page');
  eq(await pdfOf(page), 1, 'twelve tables by twelve rounds is one page');

  await page.click('#tabCards');
  await page.click('#printBtn');
  const cards = await page.$$eval('#printArea .tcard', cs => cs.map(c => ({
    course: c.querySelector('h2').textContent,
    books: [...c.querySelectorAll('ul li')].map(l => l.textContent),
    prompts: [...c.querySelectorAll('ol li')].map(l => l.textContent),
    own: c.querySelector('.own').textContent
  })));
  eq(cards.map(c => c.course), ['Mystery', 'Historical fiction', 'Fantasy', 'Nonfiction', 'Science fiction'], 'a card per course');
  eq(cards[0].books, ['The Clockmaker’s Apprentice, A. Sample', 'The Locked Greenhouse, B. Sample'], 'with its books');
  eq(cards.map(c => c.prompts.length), [3, 3, 3, 3, 3], 'and three prompts');
  ok(cards.every((c, i) => i === 0 || !c.prompts.some(p => cards[i - 1].prompts.includes(p))), 'none shared with the card before');
  eq(cards[0].own, 'Our own prompt:', 'and a line for the teacher’s own');
  ok(await page.evaluate(() => /portrait/.test(document.getElementById('pk-page-style').textContent)), 'portrait again');
  eq(await pdfOf(page), 3, 'five cards are three pages, two to a page');

  // a long course grows its card rather than losing a title
  await page.evaluate(() => {
    const books = Array.from({ length: 40 }, (_, i) => ({ id: 'm' + i, title: 'A Made-up Mystery With A Fairly Long Title, Volume ' + (i + 1), author: 'An Invented Author', genre: 'Mystery', blurb: '', cover: null }));
    localStorage.setItem('btmg_menu_v1:Fall', JSON.stringify({ books }));
  });
  await page.reload({ waitUntil: 'load' }); await settle(page, 200);
  await page.click('#tabCards');
  await page.click('#printBtn');
  eq(await page.$$eval('#printArea .tcard ul li', l => l.length), 40, 'all forty titles are on the card');
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 720, height: 960 });
  eq(await page.evaluate(() => {
    const card = document.querySelector('#printArea .tcard').getBoundingClientRect();
    return [...document.querySelectorAll('#printArea .tcard *')].filter(e => { const r = e.getBoundingClientRect(); return r.right > card.right + 1 || r.bottom > card.bottom + 1 || r.left < card.left - 1; }).length;
  }), 0, 'and nothing leaves it');
  await page.emulateMedia({ media: null });

  await page.click('.tab-btn[data-mode="menu"]');
  await page.click('#printBtn');
  eq(await page.evaluate(() => [!!document.getElementById('pk-page-style'), document.getElementById('printArea').classList.contains('pk-paper')]),
    [false, false], 'the menu prints on the page it always did');
  await page.context().close();
}

/* ── layout: every table count, three sizes, long names ────────────────── */
const LONG_GENRES = ['Realistic fiction', 'Historical fiction', 'Science fiction', 'Narrative nonfiction', 'Graphic novel', 'Poetry and verse',
  'Biography and memoir', 'Fantasy', 'Mystery', 'Adventure', 'Sports', 'Extraordinarily long genre name that a teacher typed in full'];
const LONG_BOOKS = [];
LONG_GENRES.forEach((genre, g) => {
  for (let i = 0; i < 6; i++) LONG_BOOKS.push({
    id: `l${g}_${i}`, genre, author: 'An Invented Author', blurb: '', cover: null,
    title: i === 1 ? 'The Remarkably Long Title of a Made-up Book That Goes On and On' : i === 2 ? 'Supercalifragilisticexpialidociousness' : `Short Book ${g + 1}.${i + 1}`
  });
});

const measureStage = () => {
  const out = [];
  const st = document.getElementById('rotStage');
  const box = e => e.getBoundingClientRect();
  const within = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const overlap = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  if (st.scrollWidth > st.clientWidth + 1) out.push('stage scrolls sideways');
  if (st.scrollHeight > st.clientHeight + 1) out.push('stage scrolls ' + (st.scrollHeight - st.clientHeight));
  const texts = [...st.querySelectorAll('p, h3, li, button')].filter(e => e.textContent && box(e).width);
  texts.forEach(e => {
    if (parseFloat(getComputedStyle(e).fontSize) < 24) out.push(e.textContent + ' under 24px');
    if (!within(box(e), box(st))) out.push(e.textContent + ' off the screen');
    if (e.scrollWidth > e.clientWidth + 1) out.push(e.textContent + ' wider than its box');
  });
  st.querySelectorAll('.rs-card').forEach(c => {
    [...c.querySelectorAll('h3, .rs-group, li')].forEach(e => { if (!within(box(e), box(c))) out.push(c.querySelector('h3').textContent + ': ' + e.textContent + ' leaves its card'); });
    const ul = c.querySelector('ul');
    if (ul.scrollHeight > ul.clientHeight + 1) out.push(c.querySelector('h3').textContent + ': titles overflow');
  });
  const blocks = [...st.querySelectorAll('.rs-round, .rs-status, .rs-clock, .rs-card, .rs-buttons button')];
  blocks.forEach((a, i) => blocks.slice(i + 1).forEach(b => { if (overlap(box(a), box(b))) out.push((a.className || a.id) + ' overlaps ' + (b.className || b.id)); }));
  st.querySelectorAll('.rs-card').forEach(c => {
    const kids = [...c.children].map(box);
    kids.forEach((a, i) => { if (i && a.top < kids[i - 1].bottom - 1) out.push('card rows overlap'); });
  });
  return out.slice(0, 6);
};

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
  const page = await open(seedOf({ Long: { books: LONG_BOOKS } }), { size });
  await page.click('#tabRotation');
  const bad = [];
  let titled = 0;
  for (let tables = 1; tables <= 12; tables++) for (const groups of [2, 12]) {
    await setNum(page, 'rotTables', tables); await setNum(page, 'rotGroups', groups);
    await page.click('#projectBtn');
    await page.waitForSelector('#rotStage.is-fullscreen');
    await settle(page, 80);
    if (groups === 12) {
      // the longest group list on every card in turn
      for (let r = 0; r < tables; r++) {
        const found = await page.evaluate(measureStage);
        if (found.length) bad.push(`${tables} tables, round ${r + 1}: ${found.join('; ')}`);
        if (r < tables - 1) await page.click('#rsRotate');
      }
      titled += await page.evaluate(() => [...document.querySelectorAll('.rs-card')].filter(c => c.querySelector('li') && !/^\d+ books?$/.test(c.querySelector('li').textContent)).length);
      await page.click('#rsRotate'); // the "all done" line
    }
    const found = await page.evaluate(measureStage);
    if (found.length) bad.push(`${tables} tables ${groups} groups: ${found.join('; ')}`);
    await page.click('#rsClose');
    await page.waitForFunction(() => document.getElementById('rotStage').hidden);
  }
  eq(bad.slice(0, 4), [], `projected text stays inside its card at ${size.width}x${size.height}, 1 to 12 tables`);
  ok(titled >= 70, `and the cards show real titles, not only a count (${titled} of 78) at ${size.width}x${size.height}`);
  await page.context().close();
}

/* ── a 360px phone ─────────────────────────────────────────────────────── */
{
  const page = await open(seedOf({ Long: { books: LONG_BOOKS, rotation: { tables: 12, groups: 12, minutes: 5 } } }), { size: { width: 360, height: 740 } });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  for (const tab of ['#tabCards', '#tabRotation']) {
    await page.click(tab);
    ok(await wide() <= 0, `360px: ${tab} does not scroll sideways`);
  }
  await page.click('#projectBtn');
  await page.waitForSelector('#rotStage.is-fullscreen');
  await settle(page, 100);
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], 'axe: the projected screen');
  ok(await page.evaluate(() => { const s = document.getElementById('rotStage'); return s.scrollWidth <= s.clientWidth; }), '360px: the projected screen does not scroll sideways');
  await page.context().close();
}

/* ── screenshots ───────────────────────────────────────────────────────── */
if (SHOTS) {
  const shot = async (size, name, fn) => {
    const page = await open(seedOf({ 'Fall tasting': { books: BOOKS, rotation: { tables: 5, groups: 6, minutes: 5 } } }), { size });
    await fn(page);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
    await page.context().close();
  };
  const project = async page => {
    await page.click('#tabRotation'); await page.click('#projectBtn');
    await page.waitForSelector('#rotStage.is-fullscreen');
    await page.click('#rsRotate'); await page.click('#rsStart'); await settle(page, 1200);
  };
  await shot({ width: 1920, height: 1080 }, 'rotation-1920', project);
  await shot({ width: 1280, height: 720 }, 'rotation-1280', project);
  await shot({ width: 1280, height: 900 }, 'rotation-tab', async page => { await page.click('#tabRotation'); await page.locator('#rotationOptions').scrollIntoViewIfNeeded(); });
  for (const [mode, name, w, h] of [['#tabCards', 'table-cards-print', 816, 1056], ['#tabRotation', 'rotation-chart-print', 1056, 816]]) {
    await shot({ width: w, height: h }, name, async page => {
      await page.click(mode); await page.click('#printBtn');
      await page.emulateMedia({ media: 'print' });
      await page.addStyleTag({ content: 'body{padding:48px !important;background:#fff} #printArea{position:static !important}' });
      await page.evaluate(() => window.scrollTo(0, 0));
    });
  }
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
