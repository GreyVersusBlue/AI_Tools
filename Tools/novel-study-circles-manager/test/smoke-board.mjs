// smoke-board.mjs — 027's projected meeting-day board on the running page (improvement E08, part 1).
//
//   node Tools/novel-study-circles-manager/test/smoke-board.mjs   (npm run test:nsc-board, port 9112)
//
// "Project today's board" opens the newest logged meeting full screen: the date, the book, what to have read through,
// each group's roles and members, the vocabulary, and a discussion timer. Held here:
//   - with no meeting logged the board says so and offers no timer; with one it shows the date written out, the book,
//     "Read through: ..." (once for the class, or on each group's card when the groups read at their own pace), a card per
//     group with role then name, and the words with their definitions;
//   - "Show student names" is on at first; off, no student's name is anywhere in the board's text and each role stays;
//   - a student's name written like markup shows as text;
//   - the timer: 5 minutes at first, the four lengths are buttons, Start / Pause / Reset and the Space and R keys work,
//     it counts down on a wall clock (the page's clock is driven here, not slept on) and ends on "Time!";
//   - it enters real fullscreen and, when the browser refuses, the page-sized fallback; Close board and Escape (fallback)
//     leave it, the board is hidden again and the clock has stopped; F does not open it from outside;
//   - nothing is stored: every localStorage key is byte for byte the same after opening it, running the timer and closing;
//   - the page's own Fullscreen button and F still work and are not taken by the board;
//   - SIZE, measured on the drawn page and never guessed: for a heavy meeting (8 circles of 5 with long names and roles and
//     14 words) and for the most the tool allows (40 circles) at 1280x720, 1920x1080, 1024x768 and 360x640, every text is
//     24 px or more, every text's measured box is inside the card holding it, no two text boxes overlap, the stage never
//     scrolls sideways and the timer is at least 72 px; run it again under DejaVu Sans (FONTCONFIG_FILE) for CI's font;
//   - axe finds nothing serious with the board open, light and dark; no console error.
// Every name is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9112;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/027-novel-study-circles-manager.html';
const STORE = 'novel-study-circles', CUR = 'novel-study-circles-current';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const ROLES = ['Discussion Director', 'Word Wizard', 'Passage Picker', 'Connector'];
const group = (i, names, roles, cp) => ({
  id: 'g' + i, label: 'Group ' + i, checkpoint: cp || '',
  assignment: names.map((name, k) => ({ name, role: roles[k] === undefined ? null : roles[k] }))
});
const proj = (meeting, extra = {}) => ({
  name: 'Circle A', students: '', bookTitle: 'The Lantern Field', mode: 'count', splitValue: 4,
  groups: meeting ? meeting.groups.map(g => ({ id: g.id, label: g.label, members: g.assignment.map(a => a.name) })) : [],
  roles: ROLES.map(name => ({ name, prompts: '' })), together: meeting ? meeting.together : true, history: {},
  meetings: meeting ? [meeting] : [], schedule: null, ...extra
});

const basic = () => ({
  id: 'm1', date: '2026-12-07', together: true, wholeClassCheckpoint: 'Ch. 1–3',
  vocab: [{ word: 'austerity', definition: 'extreme plainness' }, { word: 'utilitarian', definition: '' }, { word: 'dusk', definition: 'the dim part of the evening' }],
  groups: [
    group(1, ['Mira Pell', 'Oto Vance', 'Juno Hart', 'Tess Alder'], ROLES),
    group(2, ['Dev Marsh', 'Ines Cole', 'Pia Lund', 'Kofi Reed'], ROLES.slice().reverse()),
    group(3, ['Ana Voss', 'Bo Tran', 'Cy Lowe', 'Dax Ford'], ROLES),
    group(4, ['<b>Ed</b> Quill', 'Fay Rowe', 'Gus Nye', 'Hal Pike', 'Ivy Moss'], ROLES)   // the fifth has no role today
  ]
});

const LONGN = i => `Alexandrina-Montgomery Featherstonehaugh-${i}`;
const LONGR = ['Discussion Director and Question Keeper', 'Word Wizard of Hard Vocabulary', 'Passage Picker and Quote Finder', 'Connector to Other Books and Movies', 'Character Change Tracker', 'Figurative Language Finder'];
const heavy = (together = true) => ({
  id: 'mh', date: '2026-12-07', together, wholeClassCheckpoint: together ? 'Chapters 12 through 15, and the author’s note at the very end of the book' : '',
  vocab: Array.from({ length: 14 }, (_, i) => ({ word: 'perspicacious' + i, definition: 'having a ready insight into and understanding of things, number ' + i })),
  groups: Array.from({ length: 8 }, (_, g) => group(g + 1, Array.from({ length: 5 }, (_, k) => LONGN(g * 5 + k)), LONGR,
    together ? '' : 'Chapter ' + (10 + g) + ' through the end of the long middle part'))
});
const most = () => ({
  id: 'mx', date: '2026-12-07', together: true, wholeClassCheckpoint: 'Part Two',
  vocab: Array.from({ length: 14 }, (_, i) => ({ word: 'word' + i, definition: 'a definition that is a full sentence long, number ' + i })),
  groups: Array.from({ length: 40 }, (_, g) => group(g + 1, [LONGN(g), 'Short Name ' + g, 'Mx ' + g], LONGR))
});

async function open(project, { size = { width: 1280, height: 720 }, dark = false, noFullscreen = false, clock = false } = {}) {
  const page = await prepPage(browser, BASE, size);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.errors = errors;
  if (clock) await page.clock.install({ time: new Date('2026-12-07T09:00:00') });
  await page.addInitScript(([store, cur, p, d, nf]) => {
    if (p && !localStorage.getItem(store)) { localStorage.setItem(store, JSON.stringify({ [p.name]: p })); localStorage.setItem(cur, p.name); }
    if (d) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (nf) { Element.prototype.requestFullscreen = () => Promise.reject(new Error('refused')); Element.prototype.webkitRequestFullscreen = undefined; }
  }, [STORE, CUR, project, dark, noFullscreen]);
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 400);
  return page;
}
const openBoard = async page => { await page.click('#boardBtn'); await page.waitForSelector('#boardStage.is-fullscreen'); await settle(page, 150); };
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const clock = page => text(page, '#boardClock');
const boardText = page => page.$eval('#boardStage', e => e.innerText);

console.log('027 — the meeting-day board');

// ── empty ───────────────────────────────────────────────────────────────────
let page = await open(proj(null));
await openBoard(page);
ok((await text(page, '#boardEmpty')).startsWith('No meeting is logged yet'), 'no meeting: the board says so');
ok(await page.$eval('#boardCols', e => e.hidden), 'no meeting: no groups, no timer, no words');
await page.click('#boardClose');
await settle(page, 150);
ok(await page.$eval('#boardStage', e => e.hidden), 'Close board hides it again');
eq(page.errors, [], 'no console error (empty)');
await page.context().close();

// ── a logged meeting ─────────────────────────────────────────────────────────
page = await open(proj(basic()));
const before = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
ok(await page.$eval('#boardStage', e => e.hidden), 'the board is hidden until asked for');
await openBoard(page);
eq(await page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id), 'boardStage', 'real fullscreen is on the board');
let t = await boardText(page);
ok(t.includes('The Lantern Field') && t.includes('Monday, December 7, 2026'), 'the book and the date, written out');
eq(await text(page, '#boardRead'), 'Read through: Ch. 1–3', 'what to have read through, once for the class');
eq(await page.$$eval('#boardGroups .b-card', e => e.length), 4, 'a card per group');
eq(await page.$$eval('#boardGroups .b-card:first-child li', e => e.map(x => x.textContent)),
  ['Discussion Director:Mira Pell', 'Word Wizard:Oto Vance', 'Passage Picker:Juno Hart', 'Connector:Tess Alder'], 'a group lists role then name');
eq(await page.$$eval('#boardGroups .b-card:nth-child(4) li .b-name', e => e.map(x => x.textContent)),
  ['<b>Ed</b> Quill', 'Fay Rowe', 'Gus Nye', 'Hal Pike', 'Ivy Moss'], 'a name written like markup shows as text, and a member with no role is still listed');
eq(await page.$$eval('#boardGroups b', e => e.length), 0, 'no element was made from a name');
eq(await page.$$eval('#boardVocabList li', e => e.map(x => x.textContent)),
  ['austerity — extreme plainness', 'utilitarian', 'dusk — the dim part of the evening'], 'the words, with a definition where there is one');
ok(await page.$eval('#boardNames', e => e.checked), 'student names are on at first');
await page.uncheck('#boardNames');
t = await boardText(page);
ok(!/Mira|Oto|Juno|Tess|Quill|Fay Rowe|Ivy/.test(t), 'names off: no student name anywhere on the board');
eq(await page.$$eval('#boardGroups .b-card:first-child li', e => e.map(x => x.textContent)), ROLES, 'names off: each role stays');
eq(await page.$$eval('#boardGroups .b-card:nth-child(4) li', e => e.length), 4, 'names off: a member with no role is not listed');
await page.check('#boardNames');
ok((await boardText(page)).includes('Mira Pell'), 'names on again');

// ── the timer (page clock driven, not slept on) ──────────────────────────────
await page.context().close();
page = await open(proj(basic()), { clock: true });
await openBoard(page);
eq(await clock(page), '5:00', 'the timer is 5:00 at first');
// AI-302: the buttons say what they control; a click on the names box hands the keys back to the board
eq(await page.getAttribute('#boardBtn', 'aria-controls'), 'boardStage', 'the Project button names the board it opens');
eq(await page.getAttribute('#boardClose', 'aria-controls'), 'boardStage', 'the Close button names the board');
eq(await page.getAttribute('#boardBtn', 'aria-expanded'), 'true', 'the Project button says the board is open');
await page.click('#boardNames');
ok(!(await page.$eval('#boardNames', e => e.checked)), 'a click on Show student names turns the names off');
await page.keyboard.press(' ');
ok(!(await page.$eval('#boardNames', e => e.checked)), 'Space after that click does not flip the checkbox again');
eq(await text(page, '#boardStart'), 'Pause', 'Space after that click starts the timer');
await page.keyboard.press(' ');
await page.keyboard.press('r');
await page.click('#boardNames');
ok(await page.$eval('#boardNames', e => e.checked), 'a second click turns the names back on');
await page.focus('#boardNames');
await page.keyboard.press(' ');
ok(!(await page.$eval('#boardNames', e => e.checked)), 'by keyboard, Space on the focused checkbox still toggles it (focus stays)');
await page.keyboard.press(' ');
ok(await page.$eval('#boardNames', e => e.checked), 'and again');
await page.focus('#boardStage');
await page.keyboard.press('r');
eq(await clock(page), '5:00', 'the timer is back at 5:00');
eq(await page.$$eval('[data-b-min]', e => e.map(x => x.getAttribute('aria-pressed'))), ['true', 'false', 'false', 'false'], 'the 5 minute button is the one pressed');
await page.click('#boardStart');
await page.clock.runFor(61000);
eq(await clock(page), '3:59', 'a minute on: 3:59');
eq(await text(page, '#boardStart'), 'Pause', 'Start became Pause');
await page.keyboard.press(' ');
await page.clock.runFor(30000);
eq(await clock(page), '3:59', 'Space pauses: the clock holds');
await page.keyboard.press(' ');
await page.clock.runFor(60000);
eq(await clock(page), '2:59', 'Space resumes from where it stopped');
await page.keyboard.press('r');
eq(await clock(page), '5:00', 'R resets to the chosen length');
await page.click('[data-b-min="10"]');
eq(await clock(page), '10:00', 'the 10 minute button sets 10:00');
eq(await page.$$eval('[data-b-min]', e => e.map(x => x.getAttribute('aria-pressed'))), ['false', 'true', 'false', 'false'], 'and is the one pressed');
await page.click('[data-b-min="5"]');
await page.click('#boardStart');
await page.clock.runFor(5 * 60000 + 1500);
eq(await clock(page), 'Time!', 'five minutes on: Time!');
ok(await page.$eval('#boardClock', e => e.classList.contains('done')), 'the finished clock is marked');
eq(await text(page, '#boardLive'), 'Time is up.', 'and announced once, politely');
await page.click('#boardReset');
eq(await clock(page), '5:00', 'Reset after Time! goes back to 5:00');
await page.click('#boardStart');
await page.click('#boardClose');
await settle(page, 150);
ok(await page.$eval('#boardStage', e => e.hidden), 'closing hides the board');
eq(await page.getAttribute('#boardBtn', 'aria-expanded'), 'false', 'and the Project button says it is closed');
const frozen = await clock(page);
await page.clock.runFor(60000);
eq(await clock(page), frozen, 'closing stops the clock from ticking the hidden board');
await page.keyboard.press('f');
await settle(page, 150);
ok(await page.$eval('#boardStage', e => e.hidden), 'F outside the board does not open it');
await page.context().close();

// ── nothing stored; the page's own Fullscreen ────────────────────────────────
page = await open(proj(basic()));
await openBoard(page);
await page.click('#boardStart');
await page.click('[data-b-min="15"]');
await page.uncheck('#boardNames');
await page.click('#boardClose');
await settle(page, 200);
eq(await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]))), before, 'every stored key is byte for byte the same after the board');
await page.click('#fullscreenBtn');
await settle(page, 250);
eq(await page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id), 'resultsWrap', 'the page\'s own Fullscreen still puts the roles on the projector');
ok(await page.$eval('#boardStage', e => e.hidden), 'and does not show the board');
await page.click('#fullscreenBtn');
await settle(page, 250);
await openBoard(page);
await page.keyboard.press('f');
await settle(page, 250);
ok(await page.$eval('#boardStage', e => e.hidden), 'F leaves the board, and the page\'s own stage did not take the key');
eq(await page.evaluate(() => document.fullscreenElement), null, 'nothing is left in fullscreen');
eq(page.errors, [], 'no console error (meeting)');
await page.context().close();

// ── fallback ─────────────────────────────────────────────────────────────────
page = await open(proj(basic()), { noFullscreen: true });
await openBoard(page);
ok(await page.$eval('#boardStage', e => e.classList.contains('stage-fallback')), 'a refused fullscreen falls back to the page-sized board');
const fb = await page.$eval('#boardStage', e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
eq(fb, [1280, 720], 'the fallback fills the window');
await page.keyboard.press('Escape');
await settle(page, 150);
ok(await page.$eval('#boardStage', e => e.hidden), 'Escape leaves the fallback');
await page.context().close();

// ── per-group pacing ─────────────────────────────────────────────────────────
const pg = basic(); pg.together = false; pg.wholeClassCheckpoint = '';
pg.groups[0].checkpoint = 'Ch. 4'; pg.groups[1].checkpoint = 'Ch. 6';
page = await open(proj(pg));
await openBoard(page);
ok(await page.$eval('#boardRead', e => e.hidden), 'per-group pacing: no class-wide line');
eq(await page.$$eval('#boardGroups .b-cp', e => e.map(x => x.textContent)), ['Read through: Ch. 4', 'Read through: Ch. 6'], 'each group\'s card says what it is to have read');
await page.context().close();

// ── measured size: legible, inside, no overlap ───────────────────────────────
// Every text node of the board is measured as drawn (a Range over its characters): its font size, its box against
// the card it sits in, and each pair of boxes against each other.
function measure() {
  const stage = document.getElementById('boardStage');
  const out = { small: [], outside: [], overlaps: [], n: 0, sideways: stage.scrollWidth > stage.clientWidth + 1, clock: 0, stageW: stage.clientWidth };
  const live = document.getElementById('boardLive');
  const boxes = [];
  const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (live.contains(el) || el.closest('[hidden]')) continue;
    const cs = getComputedStyle(el);
    const px = parseFloat(cs.fontSize);
    const range = document.createRange(); range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5);
    const holder = el.closest('.b-card, .b-timer, .b-vocab') || stage;
    const hr = holder.getBoundingClientRect();
    const tag = (el.className || el.tagName) + ': ' + n.nodeValue.trim().slice(0, 24);
    out.n++;
    if (px < 24) out.small.push(tag + ' ' + px);
    if (el.id === 'boardClock') out.clock = px;
    for (const r of rects) {
      const edge = holder === stage ? { l: 0, r: stage.clientWidth } : { l: hr.left, r: hr.right };
      if (r.left < edge.l - 0.5 || r.right > edge.r + 0.5) out.outside.push(tag);
      if (holder !== stage && (r.top < hr.top - 0.5 || r.bottom > hr.bottom + 0.5)) out.outside.push(tag + ' (v)');
      boxes.push({ tag, l: r.left, t: r.top, r: r.right, b: r.bottom, node: n });
    }
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], c = boxes[j];
    if (a.node === c.node) continue;
    const w = Math.min(a.r, c.r) - Math.max(a.l, c.l), h = Math.min(a.b, c.b) - Math.max(a.t, c.t);
    if (w > 1 && h > 1) out.overlaps.push(a.tag + ' / ' + c.tag);
  }
  return out;
}

const SIZES = [[1280, 720], [1920, 1080], [1024, 768], [360, 640]];
const CASES = [['heavy, together', heavy(true)], ['heavy, per-group', heavy(false)], ['most (40 circles)', most()]];
for (const [name, mtg] of CASES) {
  for (const [w, h] of SIZES) {
    page = await open(proj(mtg), { size: { width: w, height: h } });
    await openBoard(page);
    const m = await page.evaluate(measure);
    const tag = `${name} at ${w}x${h}`;
    ok(m.n > 40, `${tag}: measured ${m.n} texts`);
    ok(!m.small.length, `${tag}: every text is 24 px or more ${JSON.stringify(m.small.slice(0, 3))}`);
    ok(!m.outside.length, `${tag}: every text is inside its card ${JSON.stringify([...new Set(m.outside)].slice(0, 3))}`);
    ok(!m.overlaps.length, `${tag}: no two texts overlap ${JSON.stringify(m.overlaps.slice(0, 3))}`);
    ok(!m.sideways, `${tag}: the stage does not scroll sideways`);
    ok(m.clock >= 72, `${tag}: the clock is ${m.clock} px (72 or more)`);
    await page.uncheck('#boardNames');
    const m2 = await page.evaluate(measure);
    ok(!m2.small.length && !m2.outside.length && !m2.overlaps.length && !m2.sideways, `${tag}, names off: 24 px, inside, no overlap, no sideways scroll ${JSON.stringify([m2.small, m2.outside, m2.overlaps].map(a => a.slice(0, 2)))}`);
    eq(page.errors, [], `${tag}: no console error`);
    await page.context().close();
  }
}

// ── AI-302: five circles on a 1280x720 projector fit without scrolling; the key hint reads ───────────
{
  // short role names: a role that does not fit beside its name on one line wraps and the stage scrolls, as it is allowed to (the
  // default roles do fit in Arial-width fonts but not in CI's DejaVu Sans, which is wider)
  const SHORT = ['Director', 'Wizard', 'Picker', 'Connector'];
  const FIVE = { id: 'm5', date: '2026-12-07', together: true, wholeClassCheckpoint: 'Ch. 1–3',
    vocab: [{ word: 'austerity', definition: 'extreme plainness' }, { word: 'utilitarian', definition: '' }, { word: 'dusk', definition: 'the dim part of the evening' }],
    groups: Array.from({ length: 5 }, (_, g) => group(g + 1, ['Mira Pell', 'Oto Vance', 'Juno Hart', 'Tess Alder'].map((n, k) => n + (g ? ' ' + 'ABCDE'[g] : '')), SHORT)) };
  for (const dark of [false, true]) {
    page = await open(proj(FIVE), { size: { width: 1280, height: 720 }, dark });
    await openBoard(page);
    const fit = await page.$eval('#boardStage', e => ({ sh: e.scrollHeight, ch: e.clientHeight }));
    ok(fit.sh <= fit.ch + 1, `five circles, 1280x720${dark ? ' dark' : ''}: the board does not scroll (${fit.sh} > ${fit.ch})`);
    const m = await page.evaluate(measure);
    ok(!m.small.length && !m.outside.length && !m.overlaps.length && !m.sideways, `five circles, 1280x720${dark ? ' dark' : ''}: 24 px, inside, no overlap ${JSON.stringify([m.small, m.outside, m.overlaps].map(a => a.slice(0, 2)))}`);
    const lastBottom = await page.$eval('#boardStage', e => Math.max(...[...e.querySelectorAll('.b-card, .b-timer, .b-vocab')].map(c => c.getBoundingClientRect().bottom)));
    ok(lastBottom <= 720, `five circles, 1280x720${dark ? ' dark' : ''}: the last card, the timer and the words end on screen (${Math.round(lastBottom)})`);
    const ratio = await page.$eval('#boardKeys', e => {
      const rgb = c => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      let bg = e; while (bg && /rgba\(.*, 0\)|transparent/.test(getComputedStyle(bg).backgroundColor)) bg = bg.parentElement;
      const a = lum(rgb(getComputedStyle(e).color)), b = lum(rgb(getComputedStyle(bg).backgroundColor));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    ok(ratio >= 4.5, `the "F or Esc leaves" hint has contrast ${ratio.toFixed(1)}:1 (4.5 or more)${dark ? ' dark' : ''}`);
    await page.context().close();
  }
}

// ── AI-307: five circles with the DEFAULT role names fit without scrolling at three projector sizes ───────────────────
// AI-302's verifier found that AI-302's own check used short role names. The tool's real default roles (Discussion Director,
// Summarizer, Word Wizard, Passage Picker) are what a teacher sees; they wrap beside a name in a narrow card and in DejaVu Sans
// (CI's font, wider than the default). Run this file again under FONTCONFIG_FILE=<DejaVu conf> for that font.
{
  const DEF4 = ['Discussion Director', 'Summarizer', 'Word Wizard', 'Passage Picker'];
  const names = ['Mira Pell', 'Oto Vance', 'Juno Hart', 'Tess Alder'];
  const FIVE_DEF = { id: 'm5d', date: '2026-12-07', together: true, wholeClassCheckpoint: 'Ch. 1–3',
    vocab: [{ word: 'austerity', definition: 'extreme plainness' }, { word: 'utilitarian', definition: '' }, { word: 'dusk', definition: 'the dim part of the evening' }],
    groups: Array.from({ length: 5 }, (_, g) => group(g + 1, names.map(n => n + (g ? ' ' + 'ABCDE'[g] : '')), DEF4)) };
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    for (const dark of [false, true]) {
      page = await open(proj(FIVE_DEF), { size: { width: w, height: h }, dark });
      await openBoard(page);
      const tag = `five circles, default roles, ${w}x${h}${dark ? ' dark' : ''}`;
      const fit = await page.$eval('#boardStage', e => ({ sh: e.scrollHeight, ch: e.clientHeight, sw: e.scrollWidth, cw: e.clientWidth }));
      ok(fit.sh <= fit.ch + 1, `${tag}: the board does not scroll (${fit.sh} in ${fit.ch})`);
      ok(fit.sw <= fit.cw + 1, `${tag}: the board does not scroll sideways`);
      const m = await page.evaluate(measure);
      ok(m.n > 30 && !m.small.length && !m.outside.length && !m.overlaps.length, `${tag}: ${m.n} texts, 24 px, inside, no overlap ${JSON.stringify([m.small, m.outside, m.overlaps].map(a => a.slice(0, 2)))}`);
      const parts = await page.$eval('#boardStage', e => Math.max(...[...e.querySelectorAll('.b-card, .b-timer, .b-vocab, #boardKeys')].map(c => c.getBoundingClientRect().bottom)));
      ok(parts <= h + 0.5, `${tag}: the last card, the timer, the words and the key hint end on screen (${Math.round(parts)} of ${h})`);
      ok(m.clock >= 72, `${tag}: the clock is ${m.clock} px`);
      eq(page.errors, [], `${tag}: no console error`);
      await page.context().close();
    }
  }
  // the page itself does not scroll sideways at 360 wide (board closed and open)
  page = await open(proj(FIVE_DEF), { size: { width: 360, height: 640 } });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 wide: the page does not scroll sideways');
  await openBoard(page);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 wide: and not with the board open');
  await page.context().close();
}

// ── axe, light and dark ──────────────────────────────────────────────────────
for (const dark of [false, true]) {
  page = await open(proj(basic()), { dark });
  await openBoard(page);
  const bad = await a11yScan(page, { impact: 'serious', include: '#boardStage' });
  eq(bad.map(v => v.id + ' ' + (v.nodes || []).length), [], `axe with the board open, ${dark ? 'dark' : 'light'}: nothing serious`);
  await page.context().close();
}

await browser.close();
server.close?.();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
