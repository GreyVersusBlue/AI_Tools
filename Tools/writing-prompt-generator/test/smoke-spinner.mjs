// smoke-spinner.mjs — the story spinner on the real page (WE18).
//
//   node Tools/writing-prompt-generator/test/smoke-spinner.mjs
//   FONTCONFIG_FILE=<dejavu-only conf> node Tools/writing-prompt-generator/test/smoke-spinner.mjs
//
// Spinning and locking, the grade-band filter, the stage view (the keys and the
// 24px floor), every one of the 160 phrases inside its tile at three
// projector sizes and at 360px with no sideways scroll, the half-sheet in print
// media (two per page, lines inside, every phrase) and that the spinner
// leaves the prompt page's saved state alone. SHOTS=<dir> saves screenshots.
//
// The page draws through Math.random (Rng.make(null)). A script added before the
// page loads lets this suite choose the draw: window.__draw is null for the real
// thing, or a function returning the number to hand back.
//
// Exits 1 on any failure.

/* global WpgSpinner -- a page global, read inside page.evaluate() */
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 9670;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/025-writing-prompt-generator.html';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

await page.addInitScript(() => {
  const real = Math.random;
  window.__draw = null;
  Math.random = () => (typeof window.__draw === 'function' ? window.__draw() : real());
});

console.log('Writing Prompt - story spinner');

async function resize(width, height) {
  // a real fullscreen window cannot be resized: leave it first
  await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
  await settle(page, 150);
  await page.setViewportSize({ width, height });
}
async function load() {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
}
await load();

const KEYS = ['character', 'setting', 'problem', 'object'];
const tiles = () => page.evaluate(() => ['character', 'setting', 'problem', 'object'].map((k) => document.getElementById('spinText-' + k).textContent));
const lockedNow = () => page.evaluate(() => Array.from(document.querySelectorAll('.spin-lock')).map((b) => b.getAttribute('aria-pressed') === 'true'));
const DATA = await page.evaluate(() => JSON.parse(JSON.stringify(WpgSpinner.DATA)));
const ALL = await page.evaluate(() => WpgSpinner.lists(['ms', 'hs']));

/* ── at rest ───────────────────────────────────────────────────────────── */
eq(await page.isVisible('#spinnerPanel'), true, 'the Story spinner panel is on the page');
eq(await page.locator('#spinnerHeading').textContent(), 'Story spinner', 'it has its own heading');
eq(await page.isDisabled('#spinPrintBtn'), true, 'the half-sheet button starts disabled');
eq(await page.isDisabled('#spinUnlockBtn'), true, 'Unlock all starts disabled');
eq((await page.$$eval('.spin-lock', (bs) => bs.filter((b) => !b.disabled).length)), 0, 'no slot can be locked before the first spin');
eq(JSON.stringify(await tiles()), JSON.stringify(['Press Spin', 'Press Spin', 'Press Spin', 'Press Spin']), 'the tiles ask for a spin');

/* ── spin ──────────────────────────────────────────────────────────────── */
await page.click('#spinBtn');
let t = await tiles();
KEYS.forEach((k, i) => ok(ALL[k].includes(t[i]), `after Spin the ${k} tile holds a phrase from its list`));
eq(await page.isDisabled('#spinPrintBtn'), false, 'a spin enables the half-sheet button');
ok((await page.locator('#spinLive').textContent()).startsWith('Character: '), 'the live region announces the four slots once');
eq((await page.$$eval('.spin-lock', (bs) => bs.filter((b) => !b.disabled).length)), 4, 'all four slots can now be locked');

/* ── locks hold ────────────────────────────────────────────────────────── */
const first = await tiles();
await page.click('.spin-lock[data-slot="character"]');
await page.click('.spin-lock[data-slot="problem"]');
eq(JSON.stringify(await lockedNow()), JSON.stringify([true, false, true, false]), 'two slots show as locked');
eq(await page.getAttribute('.spin-lock[data-slot="character"]', 'aria-pressed'), 'true', 'a lock is aria-pressed');
eq(await page.textContent('.spin-lock[data-slot="character"]'), 'Locked', 'and says Locked');
let held = true, moved = false;
for (let i = 0; i < 25; i++) {
  await page.click('#spinBtn');
  const n = await tiles();
  if (n[0] !== first[0] || n[2] !== first[2]) held = false;
  if (n[1] !== first[1] || n[3] !== first[3]) moved = true;
}
ok(held, '25 re-spins: the locked character and problem never change');
ok(moved, 'and the other two slots do');
await page.click('.spin-lock[data-slot="setting"]');
await page.click('.spin-lock[data-slot="object"]');
const frozen = await tiles();
await page.click('#spinBtn');
eq(JSON.stringify(await tiles()), JSON.stringify(frozen), 'all four locked: Spin changes nothing');
ok(/locked/i.test(await page.textContent('#spinNote')), 'and says why');
await page.click('#spinUnlockBtn');
eq(JSON.stringify(await lockedNow()), JSON.stringify([false, false, false, false]), 'Unlock all clears every lock');
eq(await page.isDisabled('#spinUnlockBtn'), true, 'and disables itself');

/* ── no repeats until a list runs out, on the page ─────────────────────── */
await load();
const seen = [];
for (let i = 0; i < 40; i++) { await page.click('#spinBtn'); seen.push(await tiles()); }
KEYS.forEach((k, i) => eq(new Set(seen.map((r) => r[i])).size, 40, `40 spins show all 40 ${k} phrases once each`));
await page.click('#spinBtn');
const next = await tiles();
KEYS.forEach((k, i) => ok(next[i] !== seen[39][i], `the 41st spin does not repeat the ${k} just shown`));

/* ── the grade-band filter ─────────────────────────────────────────────── */
async function bandRun(bandsOn) {
  await load();
  for (const b of ['ms', 'hs']) {
    const active = await page.$eval(`#bandTabs .pill[data-band="${b}"]`, (e) => e.classList.contains('active'));
    if (active !== bandsOn.includes(b)) await page.click(`#bandTabs .pill[data-band="${b}"]`);
  }
  const shown = KEYS.map(() => new Set());
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 40; i++) {
      await page.click('#spinBtn');
      (await tiles()).forEach((x, j) => shown[j].add(x));
    }
  }
  return shown;
}
{
  const hsOnly = await bandRun(['hs']);
  KEYS.forEach((k, i) => {
    ok(DATA[k].ms.every((x) => !hsOnly[i].has(x)), `High School only: no middle-school ${k} phrase appears`);
    ok(DATA[k].hs.every((x) => hsOnly[i].has(x)), `High School only: every high-school ${k} phrase can appear`);
  });
  const msOnly = await bandRun(['ms']);
  KEYS.forEach((k, i) => {
    ok(DATA[k].hs.every((x) => !msOnly[i].has(x)), `Middle School only: no high-school ${k} phrase appears`);
    ok(DATA[k].ms.every((x) => msOnly[i].has(x)), `Middle School only: every middle-school ${k} phrase can appear`);
  });
  const both = await bandRun(['ms', 'hs']);
  KEYS.forEach((k, i) => eq(both[i].size, 40, `both bands: all 40 ${k} phrases can appear`));
}

/* ── the stage view ────────────────────────────────────────────────────── */
await load();
await page.click('#spinBtn');
await page.click('#spinFsBtn');
await settle(page, 300);
eq(await page.$eval('#spinStage', (e) => e.classList.contains('is-fullscreen')), true, 'the Fullscreen button puts the spinner on stage');
ok(/Exit/.test(await page.textContent('#spinFsBtn')), 'and its label becomes Exit Fullscreen');
const before = await tiles();
let changed = false;
for (let i = 0; i < 6 && !changed; i++) {
  await page.keyboard.press('s');
  changed = JSON.stringify(await tiles()) !== JSON.stringify(before);
}
ok(changed, 'the S key spins while on stage');
await page.keyboard.press('1');
eq((await lockedNow())[0], true, 'key 1 locks the character');
await page.keyboard.press('1');
eq((await lockedNow())[0], false, 'and pressing it again unlocks it');
await page.keyboard.press('4');
eq((await lockedNow())[3], true, 'key 4 locks the object');
eq(await page.$eval('#stage', (e) => e.classList.contains('is-fullscreen')), false, 'the prompt stage did not go on stage too');
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'spinner-stage-1280x720.png') });
await page.keyboard.press('f');
await settle(page, 200);
eq(await page.$eval('#spinStage', (e) => e.classList.contains('is-fullscreen')), false, 'F leaves the stage');
// with the spinner off stage, F still belongs to the prompt stage
await page.keyboard.press('f');
await settle(page, 200);
eq(await page.$eval('#stage', (e) => e.classList.contains('is-fullscreen')), true, 'and F on the page still puts the prompt stage on stage');
await page.keyboard.press('f');
await settle(page, 200);

/* ── layout: every phrase inside its tile, at three sizes and at 360px ──── */
// Hand the page a draw of 0 so each spin shows the first phrase not yet shown: spin i
// shows list[i] in every slot, so 40 spins put all 160 phrases through the tiles.
async function phraseSweep(label, { fsOn = false } = {}) {
  await load();
  if (fsOn) { await page.click('#spinFsBtn'); await settle(page, 250); }
  await page.evaluate(() => { window.__draw = () => 0; });
  let bad = [], minFont = 999, n = 0;
  for (let i = 0; i < 40; i++) {
    await page.click('#spinBtn');
    const r = await page.evaluate(() => {
      const out = [];
      const grid = document.getElementById('spinGrid').getBoundingClientRect();
      const stage = document.getElementById('spinStage').getBoundingClientRect();
      for (const k of ['character', 'setting', 'problem', 'object']) {
        const el = document.getElementById('spinText-' + k);
        const tile = el.parentNode;
        const tr = tile.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = Array.from(range.getClientRects());
        const left = Math.min(...rects.map((x) => x.left)), right = Math.max(...rects.map((x) => x.right));
        const top = Math.min(...rects.map((x) => x.top)), bottom = Math.max(...rects.map((x) => x.bottom));
        const lock = tile.querySelector('.spin-lock').getBoundingClientRect();
        out.push({
          k, text: el.textContent, font: parseFloat(getComputedStyle(el).fontSize),
          insideTile: left >= tr.left - 0.5 && right <= tr.right + 0.5 && top >= tr.top - 0.5 && bottom <= tr.bottom + 0.5,
          clearOfLock: bottom <= lock.top + 0.5,
          tileInGrid: tr.left >= grid.left - 0.5 && tr.right <= grid.right + 0.5,
          tileInStage: tr.top >= stage.top - 0.5 && tr.bottom <= stage.bottom + 0.5 && tr.right <= stage.right + 0.5
        });
      }
      const el = document.documentElement;
      return { out, sideways: el.scrollWidth - el.clientWidth };
    });
    for (const o of r.out) {
      n++;
      minFont = Math.min(minFont, o.font);
      if (!o.insideTile || !o.clearOfLock || !o.tileInGrid || !o.tileInStage) bad.push(`${o.k}: ${o.text} ${JSON.stringify(o)}`);
    }
    if (r.sideways > 0) bad.push(`sideways scroll ${r.sideways}px on spin ${i}`);
  }
  eq(n, 160, `${label}: all 160 phrases were put through the tiles`);
  eq(JSON.stringify(bad), '[]', `${label}: every phrase stays inside its tile, clear of its lock button`);
  return minFont;
}

for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  await resize(w, h);
  const f = await phraseSweep(`${w}x${h}`);
  ok(f >= 24, `${w}x${h}: slot text is at least 24px (smallest ${f}px)`);
}
for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  await resize(w, h);
  const f = await phraseSweep(`${w}x${h} on stage`, { fsOn: true });
  ok(f >= 24, `${w}x${h} on stage: slot text is at least 24px (smallest ${f}px)`);
}
{
  await resize(360, 740);
  await phraseSweep('360px');
  const sw = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  ok(sw.s <= sw.c, `360px: the page does not scroll sideways (scrollWidth ${sw.s}, clientWidth ${sw.c})`);
  const fresh = await page.evaluate(() => { window.__draw = null; });
  void fresh;
  await load();
  const sw2 = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  ok(sw2.s <= sw2.c, `360px, before any spin: no sideways scroll (scrollWidth ${sw2.s}, clientWidth ${sw2.c})`);
}

/* ── the half-sheet ────────────────────────────────────────────────────── */
await resize(720, 960); // the 7.5in of paper inside the margins
await load();
await page.evaluate(() => { window.print = () => { window.__prints = (window.__prints || 0) + 1; }; });
async function printSheet() {
  await page.emulateMedia({ media: 'screen' });
  await page.click('#spinPrintBtn');
  await page.emulateMedia({ media: 'print' });
  await settle(page, 120);
}
async function measureSheet() {
  return page.evaluate(() => {
    const px = 96;
    const halves = Array.from(document.querySelectorAll('#spinPrintArea .half-sheet'));
    const res = { count: halves.length, active: document.getElementById('spinPrintArea').classList.contains('active'), problems: [], texts: [], lines: 0 };
    halves.forEach((h, hi) => {
      const hr = h.getBoundingClientRect();
      res.heightIn = hr.height / px;
      res.texts.push(Array.from(h.querySelectorAll('.hs-spin-text')).map((e) => e.textContent));
      const meta = h.querySelector('.hs-meta').getBoundingClientRect();
      const grid = h.querySelector('.hs-spin-grid').getBoundingClientRect();
      const lines = Array.from(h.querySelectorAll('.hs-line'));
      res.lines = lines.length;
      if (lines.length) {
        const last = lines[lines.length - 1].getBoundingClientRect();
        if (last.bottom > hr.bottom - 0.2 * px) res.problems.push(`half ${hi}: the last ruled line (${last.bottom.toFixed(0)}) reaches the bottom edge (${hr.bottom.toFixed(0)}); grid ${((grid.bottom - hr.top) / px).toFixed(2)}in, ${lines.length} lines, ${res.texts[hi].join(' | ')}`);
      }
      if (grid.bottom > meta.top + 0.5) res.problems.push(`half ${hi}: the slot grid overlaps the meta line`);
      h.querySelectorAll('.hs-spin-slot').forEach((c) => {
        const cr = c.getBoundingClientRect();
        const t = c.querySelector('.hs-spin-text');
        const range = document.createRange();
        range.selectNodeContents(t);
        const rr = Array.from(range.getClientRects());
        const right = Math.max(...rr.map((x) => x.right)), bottom = Math.max(...rr.map((x) => x.bottom));
        if (right > cr.right + 0.5 || right > hr.right - 0.35 * px) res.problems.push(`half ${hi}: "${t.textContent}" runs past its column or the sheet edge`);
        if (bottom > grid.bottom + 0.5) res.problems.push(`half ${hi}: "${t.textContent}" runs below the grid`);
      });
      const nameRow = h.querySelector('.hs-namerow');
      res.hasName = !!nameRow;
    });
    return res;
  });
}

await page.click('#spinBtn');
await printSheet();
let m = await measureSheet();
eq(m.count, 2, 'Print half-sheets builds two identical halves');
eq(m.active, true, 'and shows the area');
eq(await page.evaluate(() => window.__prints), 1, 'and calls print once');
ok(Math.abs(m.heightIn - 4.9) <= 0.05, `each half is 4.9in tall (${m.heightIn})`);
eq(JSON.stringify(m.texts[0]), JSON.stringify(m.texts[1]), 'the two halves hold the same four phrases');
eq(JSON.stringify(m.texts[0]), JSON.stringify(await tiles()), 'and they are the four on the stage');
ok(m.lines >= 4, `there are ruled lines to write on (${m.lines})`);
eq(m.hasName, true, 'the name and date line is on by default');
eq(JSON.stringify(m.problems), '[]', 'nothing overlaps or runs past the sheet');
const pdfPages = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, "Chromium's PDF of the half-sheet is one page");
if (SHOTS) {
  await resize(816, 1056);
  await page.screenshot({ path: path.join(SHOTS, 'spinner-half-sheet-preview.png'), fullPage: true });
  await resize(720, 960);
}
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
eq(await page.$eval('#spinPrintArea', (e) => e.classList.contains('active')), false, 'afterprint hides the area again');

// spacing and the name line follow the prompt half-sheet's own two controls
await page.emulateMedia({ media: 'screen' });
await page.selectOption('#handoutSpacingSelect', 'wide');
await printSheet();
const wide = await measureSheet();
ok(wide.lines < m.lines, `wide ruling fits fewer lines (${wide.lines} vs ${m.lines})`);
await page.emulateMedia({ media: 'screen' });
await page.selectOption('#handoutSpacingSelect', 'blank');
await printSheet();
eq((await measureSheet()).lines, 0, 'the blank option draws no lines');
await page.emulateMedia({ media: 'screen' });
await page.selectOption('#handoutSpacingSelect', 'normal');
await page.uncheck('#handoutNameLineCheck');
await printSheet();
eq((await measureSheet()).hasName, false, 'unticking the name line drops it');
await page.emulateMedia({ media: 'screen' });
await page.check('#handoutNameLineCheck');

// every phrase on a sheet: spin i shows phrase i of every slot (a draw of 0)
await page.evaluate(() => { window.__draw = () => 0; });
let sheetBad = [], sheetsMeasured = 0;
for (let i = 0; i < 40; i++) {
  await page.emulateMedia({ media: 'screen' });
  await page.click('#spinBtn');
  await printSheet();
  const r = await measureSheet();
  sheetsMeasured++;
  if (r.problems.length || r.count !== 2 || r.lines < 1 || Math.abs(r.heightIn - 4.9) > 0.05) sheetBad.push(`${i}: ${JSON.stringify(r.texts[0])} ${JSON.stringify(r.problems)} lines ${r.lines}`);
}
eq(sheetsMeasured, 40, 'forty sheets built, one for each phrase of every slot');
eq(JSON.stringify(sheetBad), '[]', 'every phrase fits its half-sheet column with room for lines');
// and 80 sheets of real random combinations, so the pairs in a row are mixed every way
await page.evaluate(() => { window.__draw = null; });
let randBad = [];
for (let i = 0; i < 80; i++) {
  await page.emulateMedia({ media: 'screen' });
  await page.click('#spinBtn');
  await printSheet();
  const r = await measureSheet();
  if (r.problems.length || r.count !== 2 || r.lines < 1 || Math.abs(r.heightIn - 4.9) > 0.05) randBad.push(`${JSON.stringify(r.texts[0])} ${JSON.stringify(r.problems)} lines ${r.lines}`);
}
eq(JSON.stringify(randBad), '[]', '80 random sheets: every one fits with room for lines');
// the four longest phrases together, each slot locked once it shows its longest
await page.emulateMedia({ media: 'screen' });
await load();
await page.evaluate(() => { window.__draw = () => 0; window.print = () => {}; });
const longest = KEYS.map((k) => ALL[k].reduce((a, b) => (b.length > a.length ? b : a)));
const lockedAt = [false, false, false, false];
for (let i = 0; i < 40 && lockedAt.some((x) => !x); i++) {
  await page.click('#spinBtn');
  const n = await tiles();
  for (let j = 0; j < 4; j++) if (!lockedAt[j] && n[j] === longest[j]) { await page.click(`.spin-lock[data-slot="${KEYS[j]}"]`); lockedAt[j] = true; }
}
eq(JSON.stringify(await tiles()), JSON.stringify(longest), 'the four longest phrases are on the stage together');
await printSheet();
m = await measureSheet();
eq(JSON.stringify(m.problems), '[]', 'the four longest phrases fit one half-sheet');
ok(m.lines >= 1, `with at least one ruled line left (${m.lines})`);
eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'and still print as one page');
await page.emulateMedia({ media: 'screen' });

/* ── the prompt page's own state is untouched ──────────────────────────── */
await load();
const stored = () => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
const beforeKeys = await stored();
for (let i = 0; i < 5; i++) await page.click('#spinBtn');
await page.click('.spin-lock[data-slot="setting"]');
await page.click('#spinUnlockBtn');
eq(await stored(), beforeKeys, 'spinning, locking and unlocking write nothing to localStorage');
eq(await page.evaluate(() => Object.keys(localStorage).filter((k) => /spin/i.test(k)).length), 0, 'and no spinner key exists');
// the prompt generator still works beside it
await page.click('#generateBtn');
await settle(page, 200);
ok((await page.textContent('#stagePrompt')).length > 10, 'the prompt Generate button still draws a prompt');
eq(await page.isDisabled('#printHandoutBtn'), false, 'and the prompt half-sheet button still enables');

eq(JSON.stringify(errors), '[]', 'no page errors');

await browser.close();
await server.close?.();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
process.exit(0);
