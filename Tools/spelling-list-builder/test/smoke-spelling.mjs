// smoke-spelling.mjs — 113 Spelling List Builder in a browser (E24, AI-160).
//
//   node Tools/spelling-list-builder/test/smoke-spelling.mjs      (npm run test:spelling-builder, port 8910)
//
// With speechSynthesis stubbed (a fake that logs what it is asked to say and lists one en-US voice):
//   1. a first visit makes a list (15 words of the first pattern, grade 7 first) and draws four sheets;
//   2. Make the list takes the pattern, grade and count; the count is held to 10..20;
//   3. a word is edited, added with brackets, moved and removed, and a bad word is refused and kept;
//   4. the sheets match the key: the word list is the list A to Z; the scramble sheet's letters and the
//      fill-in sheet's blanks are the key's, row for row, in the list's order; each scramble is the
//      word's letters and never the word; each fill-in is the word with only its focus blanked;
//   5. a named list is saved, survives a reload, opens, and is stored as { name, words } under keys
//      with no version in their names, holding words only;
//   6. the bee caller keeps the word hidden, says it in en-US, says it again, shows the spelling, goes
//      Next to the last word (Next then off) and Back, by button and by key; no score, no timer;
//   7. with no speechSynthesis at all the caller shows every word with a note, Say is off, and Next
//      still reaches the last word;
//   8. each sheet prints on one Letter page in Chromium's PDF with 20 words, Ctrl+P prints the open
//      tab's sheet;
//   9. axe light and dark on every tab, nothing sideways at 360 px, no page errors.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8910;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_ = BASE + '/Tools/113-spelling-list-builder.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const FAKE = () => {
  window.__said = []; window.__calls = [];
  const synth = {
    speaking: false, paused: false,
    getVoices: () => [{ lang: 'en-US', name: 'Fake English' }],
    cancel() { window.__calls.push('cancel'); },
    pause() {}, resume() {},
    speak(u) { window.__said.push([u.text, u.lang === undefined ? null : u.lang]); },
    addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
};
const NONE = () => { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; };

async function open(browser, { speech = 'fake', store = null, dark = false, width = 1300, height = 950 } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(speech === 'fake' ? FAKE : NONE);
  await page.addInitScript(([pairs, dark]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    (pairs || []).forEach(([k, v]) => localStorage.setItem(k, v));
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
  }, [store, dark]);
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.goto(URL_, { waitUntil: 'load' });
  await settle(page, 250);
  return page;
}

const listWords = page => page.$$eval('#wordRows input', xs => xs.map(x => x.value));
const plain = t => t.replace(/[[\]]/g, '');
const sheet = (page, k) => page.evaluate(k => {
  const box = document.getElementById('screen-' + k);
  return [...box.querySelectorAll('.sl-row')].map(r => r.matches('li') ? r.textContent : [...r.children].map(c => c.textContent));
}, k);
const store = page => page.evaluate(() => ({ s: localStorage.getItem('spl_settings'), l: localStorage.getItem('spl_lists') }));
const unwrap = raw => { const o = JSON.parse(raw); return o && o.v !== undefined && 'data' in o ? o.data : o; };

// The page's own rules, for checking the sheets against
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../../../_shared/rng.js'); require('../sl-words.js'); require('../sl-core.js');
const { SlCore: C, SlWords: W } = globalThis;

console.log('113 Spelling List Builder (port ' + PORT + ')');
const server = await serve(PORT);
const browser = await launch();

try {
  // ---- 1. a first visit -------------------------------------------------------------
  {
    const page = await open(browser);
    const first = await listWords(page);
    eq(first.length, 15, 'a first visit makes a 15-word list');
    ok(first.every(t => { const r = C.lookup(plain(t)); return r && r.pattern === 'tion'; }), 'all from the first pattern, -tion, -sion and -cian');
    eq(first.filter(t => C.lookup(plain(t)).grade === 7).length, 7, 'every grade 7 word of it is in');
    ok(first.every(t => /\[.+\]/.test(t)), 'each word shows its focus in brackets');
    for (const k of ['list', 'scramble', 'fill', 'key']) eq((await sheet(page, k)).length, k === 'key' ? 30 : 15, `the ${k} sheet has a row a word`);
    eq(await page.textContent('.sl-title'), 'Spelling: -tion, -sion and -cian', 'the sheet is titled by the pattern');
    ok((await page.textContent('#screen-list .sl-rule')).includes('-tion'), 'the word list carries the pattern rule');
    const s = unwrap((await store(page)).s);
    eq(Object.keys(s).sort(), ['count', 'from', 'grade', 'name', 'pattern', 'tab', 'words'], 'spl_settings holds the settings and the list, nothing else');
    eq((await store(page)).l, null, 'no saved lists until one is saved');
    eq(page.__errs, [], 'no page errors on a first visit');

    // ---- 2. Make the list -------------------------------------------------------------
    await page.selectOption('#patternSel', 'ie-ei');
    ok((await page.textContent('#ruleHint')).startsWith('I before e'), 'the rule follows the pattern picked');
    await page.selectOption('#gradeSel', '8');
    await page.fill('#countInput', '10'); await page.dispatchEvent('#countInput', 'change');
    await page.click('#makeBtn');
    const w8 = (await listWords(page)).map(plain);
    eq(w8.length, 10, 'Make the list: 10 words');
    eq(w8.filter(w => C.lookup(w).grade === 8).length, 6, 'all six grade 8 ie/ei words');
    eq(w8.filter(w => C.lookup(w).grade === 6).length, 0, 'then the nearest grade, 7, not 6');
    ok((await page.textContent('#status')).includes('6 are grade 8 words'), 'the status says where the rest came from');
    await page.fill('#countInput', '50'); await page.dispatchEvent('#countInput', 'change');
    eq(await page.inputValue('#countInput'), '20', 'the count is held to 20');
    await page.fill('#countInput', '3'); await page.dispatchEvent('#countInput', 'change');
    eq(await page.inputValue('#countInput'), '10', 'and to 10');

    // ---- 3. edit ------------------------------------------------------------------------
    await page.fill('#wordRows li:nth-child(1) input', 'glimm[e]r');
    await page.dispatchEvent('#wordRows li:nth-child(1) input', 'change');
    eq((await listWords(page))[0], 'glimm[e]r', 'a word is edited, its brackets kept');
    eq(await page.textContent('.sl-title'), 'Spelling list', 'a word from outside the pattern drops the pattern title');
    await page.fill('#wordRows li:nth-child(2) input', 'not a word!');
    await page.dispatchEvent('#wordRows li:nth-child(2) input', 'change');
    ok(plain((await listWords(page))[1]) === w8[1], 'a bad word is refused and the old one kept');
    ok(await page.$eval('#status', e => e.classList.contains('error')), 'and the status says why');
    await page.fill('#addInput', 'weather');
    await page.press('#addInput', 'Enter');
    eq((await listWords(page)).slice(-1), ['w[ea]ther'], 'Add puts a word at the end, its first vowels the focus');
    await page.fill('#addInput', 'rec[ei]pt');
    await page.click('#addBtn');
    eq((await listWords(page)).length, 12, 'a second word added');
    await page.click('#wordRows li:nth-child(12) button[aria-label="Move word 12 up"]');
    eq((await listWords(page)).slice(-2), ['rec[ei]pt', 'w[ea]ther'], 'a word moves up');
    eq(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Move word 11 up', 'and the focus follows it');
    await page.click('#wordRows li:nth-child(1) button[aria-label="Remove word 1"]');
    const words = await listWords(page);
    eq([words.length, words.includes('glimm[e]r')], [11, false], 'Remove takes a word off');

    // ---- 4. the sheets match the key ------------------------------------------------------
    const es = words.map(C.parse);
    eq(await sheet(page, 'list'), C.alphabetical(es).map(e => e.word), 'the word list is the list A to Z');
    const scr = await sheet(page, 'scramble'), fill = await sheet(page, 'fill'), key = await sheet(page, 'key');
    const keyScr = key.slice(0, es.length), keyFill = key.slice(es.length);
    eq(scr.map(r => r[1]), keyScr.map(r => r[1]), 'the scramble sheet\'s letters are the key\'s, row for row');
    eq(keyScr.map(r => r[2]), es.map(e => e.word), 'the key\'s scramble answers are the list in its order');
    ok(scr.every((r, i) => r[1] !== es[i].word.toLowerCase() && r[1].split('').sort().join('') === es[i].word.toLowerCase().split('').sort().join('')),
      'each scramble is its word\'s letters and never the word');
    eq(fill.map(r => r[1]), keyFill.map(r => r[1]), 'the fill-in sheet\'s blanks are the key\'s, row for row');
    eq(keyFill.map(r => r[2]), es.map(e => e.word), 'the key\'s fill-in answers are the list in its order');
    ok(fill.every((r, i) => r[1] === C.fillIn(es[i]) && r[1].replace(/[^_]/g, '').length === es[i].focus.length), 'each fill-in blanks only its focus, a line a letter');
    eq(await page.$$eval('#screen-key .sl-key-table tr:nth-child(1) b', bs => bs.map(b => b.textContent)), [es[0].focus], 'the key underlines the missing letters');
    eq(fill.map(r => r[0]), es.map((e, i) => (i + 1) + '.'), 'the sheets are numbered');

    // ---- 5. save, reload, open ------------------------------------------------------------
    await page.fill('#nameInput', 'Week 12: ie and ei');
    await page.click('#saveBtn');
    eq(await page.textContent('#savedSel option'), 'Week 12: ie and ei (11 words)', 'a saved list is offered by name');
    eq(await page.textContent('.sl-title'), 'Week 12: ie and ei', 'the name titles the sheets');
    const lists = unwrap((await store(page)).l);
    eq(lists, [{ name: 'Week 12: ie and ei', words }], 'spl_lists holds { name, words }, the words only');
    await page.click('#makeBtn');
    ok(JSON.stringify(await listWords(page)) !== JSON.stringify(words), 'a new list replaces the working one');
    await page.reload({ waitUntil: 'load' }); await settle(page, 250);
    eq(await page.inputValue('#patternSel'), 'ie-ei', 'the pattern is remembered');
    await page.click('#openBtn');
    eq(await listWords(page), words, 'Open brings the saved list back after a reload');
    eq(await page.inputValue('#nameInput'), 'Week 12: ie and ei', 'with its name');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => /^spl/.test(k)).sort());
    eq(keys, ['spl_lists', 'spl_settings'], 'two keys, no version in their names');
    page.once('dialog', d => d.dismiss());
    await page.click('#deleteBtn');
    eq(unwrap((await store(page)).l).length, 1, 'Delete asks first; Cancel keeps the list');
    page.once('dialog', d => d.accept());
    await page.click('#deleteBtn');
    eq(unwrap((await store(page)).l), [], 'and OK deletes it');
    eq(await listWords(page), words, 'the working list stays');

    // ---- 6. the bee caller ---------------------------------------------------------------
    await page.click('#tab-caller');
    const shown = () => page.textContent('#callerWord');
    eq(await page.textContent('#callerCount'), 'Word 1 of 11', 'the caller starts at word 1');
    eq(await shown(), 'The word is hidden', 'the word is hidden by default');
    eq(await page.isDisabled('#againBtn'), true, 'Say it again is off until it has been said');
    await page.click('#sayBtn');
    eq(await page.evaluate(() => window.__said), [[es[0].word, 'en-US']], 'Say it says the word in en-US');
    eq(await shown(), 'The word is hidden', 'and still hides it');
    await page.click('#againBtn');
    eq((await page.evaluate(() => window.__said)).length, 2, 'Say it again says it again');
    await page.click('#showBtn');
    eq([await shown(), await page.getAttribute('#showBtn', 'aria-pressed')], [es[0].word, 'true'], 'Show spelling shows it');
    await page.click('#showBtn');
    eq(await shown(), 'The word is hidden', 'Hide spelling hides it again');
    ok((await page.textContent('#callerNote')).includes('Show spelling'), 'a note says to check the word with Show spelling');
    eq(await page.isDisabled('#backBtn'), true, 'Back is off at the first word');
    for (let i = 1; i < es.length; i++) await page.click('#nextBtn');
    eq(await page.textContent('#callerCount'), `Word ${es.length} of ${es.length}`, 'Next reaches the last word');
    eq(await page.isDisabled('#nextBtn'), true, 'and Next is off there');
    await page.click('#sayBtn');
    eq((await page.evaluate(() => window.__said)).slice(-1), [[es[es.length - 1].word, 'en-US']], 'the last word is said');
    await page.click('#backBtn');
    eq(await page.textContent('#callerCount'), `Word ${es.length - 1} of ${es.length}`, 'Back goes back');
    await page.focus('#tab-caller'); await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('b');
    eq(await page.textContent('#callerCount'), `Word ${es.length - 2} of ${es.length}`, 'B goes back');
    await page.keyboard.press('n');
    eq(await page.textContent('#callerCount'), `Word ${es.length - 1} of ${es.length}`, 'N goes on');
    await page.keyboard.press('r');
    eq((await page.evaluate(() => window.__said)).slice(-1), [[es[es.length - 2].word, 'en-US']], 'R says it');
    await page.keyboard.press('s');
    eq(await shown(), es[es.length - 2].word, 'S shows it');
    const txt = await page.textContent('#panel-caller');
    ok(!/score|points|correct|timer|seconds/i.test(txt), 'no score and no timer on the caller');
    await page.click('#tab-list');
    ok((await page.evaluate(() => window.__calls)).includes('cancel'), 'leaving the caller stops the voice');
    eq(page.__errs, [], 'no page errors through the whole run');
    await page.context().close();
  }

  // ---- 7. no speech at all ----------------------------------------------------------------
  {
    const page = await open(browser, { speech: 'none' });
    await page.click('#tab-caller');
    const words = (await listWords(page)).map(plain);
    eq(await page.textContent('#callerWord'), words[0], 'with no voice the word is shown');
    ok((await page.textContent('#callerNote')).includes('no English voice'), 'with a note saying why');
    eq([await page.isDisabled('#sayBtn'), await page.isDisabled('#againBtn'), await page.isDisabled('#showBtn')], [true, true, true], 'Say it, Say it again and Show spelling are off');
    for (let i = 1; i < words.length; i++) await page.click('#nextBtn');
    eq([await page.textContent('#callerCount'), await page.textContent('#callerWord')], [`Word ${words.length} of ${words.length}`, words[words.length - 1]], 'Next reaches the last word, shown');
    eq(page.__errs, [], 'no page errors with no speech');
    await page.context().close();
  }

  // ---- 8. print -----------------------------------------------------------------------------
  {
    const long = W.ROWS['misspelled'].map(r => C.text({ word: r[0], focus: r[2], start: r[0].indexOf(r[2]) }));
    const seed = [['spl_settings', JSON.stringify({ v: 1, data: { pattern: 'misspelled', grade: '8', count: 20, tab: 'list', name: '', from: 'misspelled', words: long } })]];
    for (const k of ['list', 'scramble', 'fill', 'key']) {
      const page = await open(browser, { store: seed });
      const cap = k[0].toUpperCase() + k.slice(1);
      await page.click('#tab-' + k);
      await page.click(`#print${cap}Btn`);
      eq(await page.evaluate(() => window.__printCalls), 1, `${k}: Print prints once`);
      eq(await page.$$eval('#printArea .sl-sheet', s => s.map(x => x.dataset.sheet)), [k], `${k}: the print area holds that sheet`);
      eq(await page.$$eval('#printArea .sl-row', r => r.length), k === 'key' ? 40 : 20, `${k}: all 20 words`);
      eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, `${k}: one Letter page in Chromium's PDF with 20 words`);
      await page.context().close();
    }
    const page = await open(browser, { store: seed });
    await page.click('#tab-fill');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea .sl-sheet', s => s.map(x => x.dataset.sheet)), ['fill'], 'Ctrl+P prints the open tab\'s sheet');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.click('#tab-caller');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea .sl-sheet', s => s.map(x => x.dataset.sheet)), ['list'], 'and the word list from the caller');
    await page.context().close();
  }

  // ---- 9. axe, dark, a phone -------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open(browser, { dark });
    for (const k of ['list', 'scramble', 'fill', 'key', 'caller']) {
      await page.click('#tab-' + k); await settle(page, 80);
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious on ${k} (${dark ? 'dark' : 'light'})`);
    }
    eq(page.__errs, [], `no page errors (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
  {
    const page = await open(browser, { width: 360, height: 740 });
    for (const k of ['list', 'caller']) {
      await page.click('#tab-' + k);
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      ok(w <= 360, `360 px: nothing sideways on ${k} (${w})`);
    }
    await page.context().close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
