// smoke-timing.mjs — the "Time a reading" view of 092 Fluency Timing Sheet (WE11, AI-398), driven in Chromium.
//
//   node Tools/fluency-timing-sheet/test/smoke-timing.mjs   (npm run test:fluency-timing)
//
// The pinned-clock reading itself (three errors, stop at word 120, WCPM) is in smoke-fluency.mjs. Here:
// the keys (one tab stop, arrows, Home and End, Space and Enter, up and down by row), Set the stop, the tabs,
// the four-level prosody scale (16 radios from ft-prosody.js), PRIVACY (no marks, ticks or numbers in
// localStorage, sessionStorage, IndexedDB or the address; a reload and New reading leave nothing), the marked
// copy (errors struck, the stop bracketed, the numbers, the ticks, ONE page for all twenty passages, a preview
// that does not print), the layout of the view (words 24 px or more, nothing past its card, the clock and the
// result in view, no sideways scroll at 360 px) at 1024x768, 1280x720 and 1920x1080, and axe, light and dark.
// Run it under both fonts: the default and FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (CI
// renders with DejaVu Sans only). print() is stubbed; nothing was printed on paper.
//
// Port 10210. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10210;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/092-fluency-timing-sheet.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['ft-core.js', 'ft-passages.js', 'ft-prosody.js']) vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/fluency-timing-sheet', f), 'utf8'), ctx);
const { FtCore, FtPassages, FtProsody } = ctx;
const ALL = FtPassages.all();

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.w || 1280, height: opts.h || 720 });
  if (opts.clock) await page.clock.install({ time: new Date('2026-12-16T10:00:00') });
  await page.addInitScript(dark => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
  }, !!opts.dark);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  await page.click('#tabTime');
  return page;
}
const val = (page, sel) => page.$eval(sel, e => e.textContent.trim());
const word = i => `.tm-word[data-i="${i}"]`;
const clickWord = (page, i) => page.evaluate(n => document.querySelector(`.tm-word[data-i="${n}"]`).click(), i);
const active = page => page.evaluate(() => { const a = document.activeElement; return a && a.classList.contains('tm-word') ? Number(a.dataset.i) : null; });
const errs = page => page.$$eval('.tm-word[aria-pressed="true"]', b => b.map(x => Number(x.dataset.i)));
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
async function pickPassage(page, id) {
  await page.click('#tabSetup');
  await page.selectOption('#gradeSelect', 'all');
  await page.selectOption('#passageSelect', id);
  await page.click('#tabTime');
}
/* marks without the clock: errors every `every` words up to the stop, then the stop (Set the stop, then the word) */
async function markReading(page, total, every) {
  const stopAt = total - 1;
  await page.evaluate(([n, ev]) => { for (let i = 2; i < n; i += ev) document.querySelector(`.tm-word[data-i="${i}"]`).click(); }, [total, every]);
  await page.click('#tmSetStop');
  await clickWord(page, stopAt);
}

try {
  console.log('092 Fluency Timing Sheet, Time a reading: keys, stop, prosody, privacy, marked copy, layout, a11y');

  // ---- tabs and keys ----
  {
    const page = await open();
    eq(await page.$$eval('[role="tab"]', t => t.map(x => [x.textContent, x.getAttribute('aria-selected')])), [['Set up and print', 'false'], ['Time a reading', 'true']], 'two tabs, the second selected');
    await page.focus('#tabTime');
    await page.keyboard.press('ArrowLeft');
    ok(!(await page.$eval('#viewSetup', v => v.hidden)) && (await page.$eval('#viewTime', v => v.hidden)), 'ArrowLeft goes to the set-up tab');
    await page.keyboard.press('ArrowRight');
    ok(!(await page.$eval('#viewTime', v => v.hidden)), 'ArrowRight goes back');
    eq(await page.$$eval('.tm-word[tabindex="0"]', b => b.length), 1, 'the words are ONE tab stop');
    await page.focus(word(0));
    await page.keyboard.press('ArrowRight'); eq(await active(page), 1, 'ArrowRight moves to the next word');
    await page.keyboard.press('Space');
    eq(await errs(page), [1], 'Space marks the word');
    await page.keyboard.press('Space');
    eq(await errs(page), [], 'Space again clears it');
    await page.keyboard.press('Enter');
    eq(await errs(page), [1], 'Enter marks it too');
    eq(await page.$$eval('.tm-word[tabindex="0"]', b => b.map(x => Number(x.dataset.i))), [1], 'the one tab stop follows the focus');
    await page.keyboard.press('ArrowLeft'); eq(await active(page), 0, 'ArrowLeft moves back');
    await page.keyboard.press('ArrowLeft'); eq(await active(page), 0, 'and stops at the first word');
    const top0 = await page.$eval(word(0), b => b.offsetTop);
    await page.keyboard.press('ArrowDown');
    const a1 = await active(page);
    ok(a1 > 1 && (await page.$eval(word(a1), b => b.offsetTop)) > top0, 'ArrowDown goes to the next row (word ' + a1 + ')');
    await page.keyboard.press('ArrowUp');
    eq(await page.$eval(word(await active(page)), b => b.offsetTop), top0, 'ArrowUp goes back to the first row');
    await page.keyboard.press('End'); eq(await active(page), FtCore.count(ALL[0].text) - 1, 'End goes to the last word');
    await page.keyboard.press('Home'); eq(await active(page), 0, 'Home goes to the first');
    await page.keyboard.press('Tab');
    eq(await active(page), null, 'Tab leaves the words');
    // Set the stop
    await page.click('#tmSetStop');
    eq(await page.$eval('#tmSetStop', b => b.getAttribute('aria-pressed')), 'true', 'Set the stop is pressed');
    ok(/Click the last word/.test(await val(page, '#tmStatus')), 'and says what to click');
    await page.focus(word(20)); await page.keyboard.press('Enter');
    eq(await page.$$eval('.tm-word.is-stop', b => b.map(x => Number(x.dataset.i))), [20], 'the next word chosen is the stop');
    eq(await val(page, '#tmAttempted'), '21', 'and attempted is 21');
    eq(await errs(page), [1], 'setting the stop did not mark an error');
    eq(await val(page, '#tmSetStop'), 'Move the stop', 'the button now says Move the stop');
    await clickWord(page, 30);
    eq(await page.$$eval('.tm-word.is-stop', b => b.map(x => Number(x.dataset.i))), [20], 'with Move the stop off, a click is an error and the stop stays');
    eq(await errs(page), [1, 30], 'word 30 is an error');
    await page.click(word(30));
    await page.click('#tmSetStop'); await clickWord(page, 40);
    eq(await page.$$eval('.tm-word.is-stop', b => b.map(x => Number(x.dataset.i))), [40], 'the stop moved to 40');
    ok((await page.$eval(word(40), b => b.textContent)).includes('(last word read)'), 'the stop button says so to a screen reader');
    // the length can be chosen before the reading only
    await page.click('#tmNew');
    eq(await page.$$eval('input[name="tmLen"]', r => r.map(x => [x.value, x.checked, x.disabled])), [['30', false, false], ['60', true, false], ['90', false, false], ['120', false, false]], 'four lengths, 60 chosen, all open');
    await page.check('input[name="tmLen"][value="30"]');
    eq(await val(page, '#tmClock'), '0:30', '30 seconds on the clock');
    await page.click('#tmStart');
    eq(await page.$$eval('input[name="tmLen"]', r => r.every(x => x.disabled)), true, 'the length is locked while it runs');
    await page.click('#tmStop');
    eq(await page.$eval('#tmStart', b => b.disabled), true, 'Start is off after a reading');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- prosody: the scale, and nothing kept ----
  {
    const page = await open();
    const dims = FtProsody.dimensions();
    eq(await page.$$eval('#prosGrid fieldset', f => f.length), 4, 'four dimensions');
    eq(await page.$$eval('#prosGrid input[type="radio"]', r => r.length), 16, 'four levels each: sixteen radios');
    eq(await page.$$eval('#prosGrid legend', l => l.map(x => x.textContent)), dims.map(d => d.label), 'the dimension names');
    eq(await page.$$eval('#prosGrid label', l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim())), dims.flatMap(d => d.levels.map(l => l.level + ' ' + l.text)), 'each level is its one line from ft-prosody.js');
    eq(await page.$$eval('#prosGrid input:checked', r => r.length), 0, 'nothing is ticked at first');
    const bodyText = await page.$eval('#viewTime', v => v.textContent);
    ok(!/benchmark|at risk|on level|below level|proficient|meets|total score/i.test(bodyText), 'no norm, benchmark or verdict anywhere in the view');
    await page.check('input[name="pros-phrasing"][value="3"]');
    await page.check('input[name="pros-pace"][value="2"]');
    eq(await page.$$eval('#prosGrid input:checked', r => r.map(x => x.name + '=' + x.value)), ['pros-phrasing=3', 'pros-pace=2'], 'two ticked');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200); await page.click('#tabTime');
    eq(await page.$$eval('#prosGrid input:checked', r => r.length), 0, 'a reload leaves no ticks');
    await page.check('input[name="pros-expression"][value="4"]');
    await page.click('#tmNew');
    eq(await page.$$eval('#prosGrid input:checked', r => r.length), 0, 'New reading clears the ticks');
    await page.check('input[name="pros-expression"][value="4"]');
    await page.click('#tabSetup'); await page.selectOption('#passageSelect', { index: 1 }); await page.click('#tabTime');
    eq(await page.$$eval('#prosGrid input:checked', r => r.length), 0, 'another passage starts a new reading: no ticks');
    await page.context().close();
  }

  // ---- privacy: nothing is stored, on any path ----
  {
    const page = await open();
    const before = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
    for (const i of [2, 5, 9]) await clickWord(page, i);
    await page.click('#tmSetStop'); await clickWord(page, 60);
    await page.check('input[name="pros-smoothness"][value="2"]');
    await page.click('#printMarkedBtn');
    const after = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
    eq(after, before, 'marking, stopping, ticking and printing write nothing to localStorage');
    eq(await page.evaluate(() => Object.keys(sessionStorage)), [], 'nothing in sessionStorage');
    eq(await page.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).length : 0)), 0, 'no IndexedDB database');
    eq(await page.evaluate(() => location.search + location.hash), '', 'no parameter or hash carries the marks');
    eq(await page.evaluate(async () => (window.caches ? (await caches.keys()).filter(k => /mark|fluen|ft_/.test(k)).length : 0)), 0, 'no cache of marks');
    ok(!/"(errors|stop|marks|attempted|wcpm|prosody)"/.test(after), 'no mark-shaped field in what is stored');
    // the sheet's Share/links: this page has none
    eq(await page.$$eval('#viewTime a[href], #viewTime [data-share]', a => a.length), 0, 'no link or share control in the timing view');
    await page.context().close();
  }

  // ---- a timed reading never writes to storage: ft_settings_v1 is byte for byte what it was ----
  {
    const page = await open({ clock: true });
    await page.click('#tabSetup');
    await page.selectOption('#perLine', '12');
    await page.fill('#seconds', '75');
    await page.click('#tabTime');
    const raw = () => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
    const before = await raw();
    ok(before.includes('\\"seconds\\":75'), 'the teacher\'s own 75 seconds is saved first');
    await page.click('#tmStart');
    await page.clock.runFor(3000);
    for (const i of [4, 11, 19]) await clickWord(page, i);
    await page.click('#tmStop');
    await clickWord(page, 41);
    eq(await val(page, '#tmAttempted'), '42', 'a reading stopped at 3 seconds is scored (42 attempted)');
    eq(await page.$eval('#seconds', i => i.value), '3', 'the Score a reading box shows the 3 seconds of this reading');
    eq(await raw(), before, 'ft_settings_v1 is byte for byte what it was after the early-stop reading');
    await page.click('#tabSetup');
    await page.fill('#attempted', '42'); await page.fill('#errors', '3');
    eq(await raw(), before, 'typing in the other Score a reading boxes saves nothing either');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await raw(), before, 'and after a reload');
    eq(await page.$eval('#seconds', i => i.value), '75', 'the teacher\'s saved seconds are still 75');
    await page.click('#tabTime');
    await page.click('#tmNew');
    eq(await raw(), before, 'New reading saves nothing');
    eq(await page.$eval('#seconds', i => i.value), '75', 'New reading puts the saved seconds back in the box');
    await page.context().close();
  }

  // ---- the marked copy: struck, bracketed, numbered, ticked, one page ----
  {
    const page = await open();
    await page.click('#tabSetup'); await page.click('#srcPaste');
    const PASTE = 'The well-known bridge opened in 1850. It is 1,200 feet long, and about four hundred people walk across it every single morning. Cars use the upper deck and walkers use the lower one.';
    await page.fill('#pasteTitle', 'Bridge'); await page.fill('#pasteText', PASTE);
    await page.click('#tabTime');
    for (const i of [1, 4, 12, 20, 25]) await clickWord(page, i);
    // no stop yet: everything marked is struck, the numbers are blank
    await page.click('#printMarkedBtn');
    eq(await page.$$eval('#printArea .ft-err', s => s.length), 5, 'with no stop every marked error is struck');
    eq(await page.$$eval('#printArea .ft-stop', s => s.length), 0, 'no stop bracket');
    eq(await page.$$eval('#printArea .ft-box b', b => b.length), 0, 'and no numbers filled in');
    // stop at word 15: the errors after it are not struck and not counted
    await page.click('#tmSetStop'); await clickWord(page, 14);
    await page.check('input[name="pros-phrasing"][value="4"]'); await page.check('input[name="pros-smoothness"][value="3"]');
    await page.check('input[name="pros-pace"][value="3"]'); await page.check('input[name="pros-expression"][value="2"]');
    await page.click('#printMarkedBtn');
    eq(await page.$$eval('#printArea .ft-err', s => s.map(x => x.textContent)), FtCore.words(PASTE).filter((w, i) => [1, 4, 12].includes(i)), 'the errors up to the stop are struck, the later ones are not');
    eq(await page.$eval('#printArea .ft-passage', p => p.textContent.replace(/\s+/g, ' ').trim()), FtCore.words(PASTE).flatMap((w, i) => i === 14 ? [w, ']'] : [w]).join(' '), 'the passage is whole, with ] after the stop word');
    const nums = await page.$$eval('#printArea .ft-box .num', d => d.map(x => x.textContent));
    const want = FtCore.fromMarks(FtCore.words(PASTE), [1, 4, 12, 20, 25], 14, 60);
    eq(nums, ['Words attempted: ' + want.attempted, 'Errors: ' + want.errors, 'Seconds: 60', 'WCPM: ' + want.wcpm, 'Accuracy (%): ' + want.accuracy], 'the numbers are fromMarks\'s');
    eq(await page.$$eval('#printArea .ft-pros td.on', t => t.map(x => x.textContent.slice(0, 3))), ['● 4', '● 3', '● 3', '● 2'], 'the four ticked levels are marked');
    eq(await page.$$eval('#printArea .ft-pros td', t => t.length), 16, 'all sixteen level lines are on the sheet');
    eq(await page.$$eval('#printArea .ft-pros td:not(.on)', t => t.every(x => x.textContent.startsWith('○'))), true, 'and the others are open circles');
    const boxText = await page.$eval('#printArea .ft-box', b => b.textContent);
    for (const f of ['Student', 'Date', 'Words attempted', 'Errors', 'Seconds', 'WCPM', 'Accuracy', 'Notes']) ok(boxText.includes(f), `the box has ${f}`);
    ok(!/benchmark|norm|at risk|on level/i.test(await page.$eval('#printArea', a => a.textContent)), 'the marked copy gives no verdict');
    eq(await pdfOf(page), 1, 'the marked copy of a short pasted passage is one page');
    // Preview does not print
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#previewMarkedBtn');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    eq(await page.$eval('dialog.pk-preview', d => d.getAttribute('data-pk-pages')), '1', 'the preview shows one page');
    eq(await page.evaluate(() => window.__printCalls), before, 'a preview does not print');
    await page.keyboard.press('Escape'); await settle(page, 100);
    await page.click('#printMarkedBtn');
    eq(await page.evaluate(() => window.__printCalls), before + 1, 'the Print button prints');
    // an empty passage cannot be printed
    await page.click('#tabSetup'); await page.fill('#pasteText', ''); await page.click('#tabTime');
    eq(await page.$eval('#printMarkedBtn', b => b.disabled), true, 'with no passage the marked copy cannot be printed');
    eq(await page.$eval('#tmStart', b => b.disabled), true, 'nor timed');
    ok(!(await page.$eval('#tmEmpty', e => e.hidden)), 'and the view says to choose a passage');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- every passage's marked copy is one page: errors every 5th word, stop at the end, all ticked ----
  {
    const page = await open();
    const bad = [];
    for (const p of ALL) {
      await pickPassage(page, p.id);
      const total = FtCore.count(p.text);
      await markReading(page, total, 5);
      for (const d of FtProsody.ids()) await page.check(`input[name="pros-${d}"][value="4"]`);
      await page.click('#printMarkedBtn');
      const got = await page.$$eval('#printArea .ft-err', s => s.length);
      const want = FtCore.fromMarks(FtCore.words(p.text), Array.from({ length: Math.ceil((total - 2) / 5) }, (_, i) => 2 + i * 5), total - 1, 60).errors;
      if (got !== want) bad.push(`${p.id}: ${got} struck, want ${want}`);
      const pages = await pdfOf(page);
      if (pages !== 1) bad.push(`${p.id}: ${pages} pages`);
      await page.click('#tmNew');
    }
    eq(bad, [], 'all twenty passages: errors every 5th word, stop on the last word, every level ticked: the marked copy is one page and struck as marked');
    await page.context().close();
  }

  // ---- layout of the view: three screens, words 24 px and up, nothing past its card ----
  for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080]]) {
    const page = await open({ w, h });
    const bad = [];
    const long = ALL.reduce((a, b) => FtCore.count(b.text) > FtCore.count(a.text) ? b : a);
    for (const p of [ALL[0], long, ALL.find(q => q.grade === 11)]) {
      await pickPassage(page, p.id);
      await markReading(page, FtCore.count(p.text), 6);
      for (const d of FtProsody.ids()) await page.check(`input[name="pros-${d}"][value="3"]`);
      bad.push(...await page.evaluate(([id, vw, vh]) => {
        const out = [];
        const sizes = new Set([...document.querySelectorAll('.tm-word')].map(b => parseFloat(getComputedStyle(b).fontSize)));
        if (Math.min(...sizes) < 24) out.push(id + ' words are ' + Math.min(...sizes) + ' px');
        if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push(id + ' page scrolls sideways');
        for (const card of document.querySelectorAll('#viewTime .card')) {
          const c = card.getBoundingClientRect();
          for (const e of card.querySelectorAll('*')) {
            if (!e.getClientRects().length) continue;
            const r = e.getBoundingClientRect();
            if (r.left < c.left - 1 || r.right > c.right + 1) out.push(id + ' ' + e.tagName + '#' + e.id + '.' + e.className + ' ' + Math.round(r.right) + '>' + Math.round(c.right));
          }
        }
        for (const e of document.querySelectorAll('#viewTime p, #viewTime h2, #viewTime legend, #viewTime button, #viewTime label, #viewTime b, #viewTime span')) {
          if (e.getClientRects().length && !e.classList.contains('sr') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(id + ' ' + e.tagName + '#' + e.id + ' clips its text');
        }
        window.scrollTo(0, 0);
        const clock = document.getElementById('tmClock').getBoundingClientRect();
        const start = document.getElementById('tmSetStop').getBoundingClientRect();
        if (clock.top < 0 || clock.bottom > vh) out.push(id + ' the clock is off screen');
        if (start.bottom > vh) out.push(id + ' the stop button is off screen');
        const tiles = [...document.querySelectorAll('#tmAttempted, #tmErrors, #tmWcpm, #tmAcc')].map(b => b.getBoundingClientRect());
        if (Math.max(...tiles.map(t => t.bottom)) > vh) out.push(id + ' the result is not in view without scrolling (' + Math.round(Math.max(...tiles.map(t => t.bottom))) + ' > ' + vh + ')');
        window.scrollTo(0, 600);
        const after = document.getElementById('tmClock').getBoundingClientRect();
        if (after.top < -1 || after.bottom > vh) out.push(id + ' the clock leaves the screen when the passage scrolls');
        window.scrollTo(0, 0);
        return out;
      }, [p.id + '@' + w + 'x' + h, w, h]));
      await page.click('#tmNew');
    }
    eq(bad, [], `${w}x${h}: the words are 24 px or more, nothing passes its card, the clock and result stay in view`);
    await page.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ w: 360, h: 740 });
    const long = ALL.reduce((a, b) => FtCore.count(b.text) > FtCore.count(a.text) ? b : a);
    await pickPassage(page, long.id);
    await markReading(page, FtCore.count(long.text), 4);
    for (const d of FtProsody.ids()) await page.check(`input[name="pros-${d}"][value="4"]`);
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, '360 px: the timing view does not scroll sideways');
    eq(await page.evaluate(() => [...document.querySelectorAll('#viewTime .card *')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).length), 0, '360 px: nothing is past the screen');
    await page.context().close();
  }

  // ---- axe, light and dark, with marks, a stop and ticks on screen ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    for (const i of [2, 5, 9]) await clickWord(page, i);
    await page.click('#tmSetStop'); await clickWord(page, 40);
    await page.check('input[name="pros-pace"][value="2"]');
    const v = await a11yScan(page);
    eq(v.map(x => x.id + ' ' + x.nodes.join(',')), [], `axe finds nothing serious in the timing view (${dark ? 'dark' : 'light'})`);
    await page.click('#tmSetStop');
    const v2 = await a11yScan(page);
    eq(v2.map(x => x.id + ' ' + x.nodes.join(',')), [], `nor in stop mode (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`smoke-timing: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
