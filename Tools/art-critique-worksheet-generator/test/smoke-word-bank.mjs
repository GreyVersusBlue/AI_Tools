// smoke-word-bank.mjs — 047's word bank, sentence stems and the "Project critique" stage (WG21, 2026-12).
//
//   node Tools/art-critique-worksheet-generator/test/smoke-word-bank.mjs
//
// What this holds down:
//
//   acw-words.js: seven elements and nine principles, each with a definition and four to six
//   describing words; forty stems (five per step, four steps, two modes), none repeated.
//   The two boxes: with both off the half-sheet is the one it always was (no bank, no stems, no new
//   field saved); "Print word bank" puts a box of all sixteen terms on every copy; "Print stems" puts the
//   five stems of the worksheet's mode under every prompt; both survive a reload and a share link, and a
//   link cannot smuggle in a bad value.
//   The stage: a picture from a file is shown and never stored; a photo from a 048 portfolio is shown
//   (read only, title only in the picker); the artist's name appears nowhere on the page's stage and 048's
//   storage is left exactly as it was; steps 1 to 4 by button and by key; stage text is 24 px or more at
//   1280x720 and stays inside its box; F and the button enter and leave; Escape leaves the fallback;
//   axe finds nothing serious on the stage. 360 px has no sideways scroll, under both fonts when the
//   suite is run with FONTCONFIG_FILE (see the HISTORY entry). Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import '../acw-words.js';

const W = globalThis.AcwWords;
const PORT = 10375;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '047-art-critique-worksheet-generator.html';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const PNG_URL = 'data:image/png;base64,' + PNG.toString('base64');

let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Art Critique Worksheet Generator — word bank, stems, Project critique');

/* ── pure ──────────────────────────────────────────────────────────────── */
eq(W.ELEMENTS.length, 7, 'seven elements');
eq(W.PRINCIPLES.length, 9, 'nine principles');
eq(W.ELEMENTS.map(e => e.term).join(','), 'line,shape,form,space,color,value,texture', 'the elements are the usual seven');
eq(W.PRINCIPLES.map(e => e.term).join(','), 'balance,contrast,emphasis,movement,pattern,rhythm,unity,variety,proportion', 'the principles are the usual nine');
ok(W.terms().every(t => t.kid.endsWith('.') && t.kid.length > 25 && t.kid.length < 140), 'every definition is one short sentence');
ok(W.terms().every(t => t.words.length >= 4 && t.words.length <= 6), 'every term has four to six describing words');
ok(W.terms().every(t => new Set(t.words).size === t.words.length), 'no describing word repeats inside a term');
let stemCount = 0; const allStems = [];
for (const mode of ['other', 'self']) for (const key of ['describe', 'analyze', 'interpret', 'judge']) {
  const list = W.stemsFor(mode, key);
  eq(list.length, 5, `${mode}/${key}: five stems`);
  stemCount += list.length; allStems.push(...list);
}
eq(stemCount, 40, 'forty stems in all');
eq(new Set(allStems).size, 40, 'no stem is repeated');
ok(allStems.every(s => s.includes('____') && s.length < 90), 'every stem has a blank and fits on one line');
ok(W.stemsFor('other', 'describe').every(s => !/\b(I|my|me)\b/i.test(s.replace(/\bI (see|notice|think)\b/g, '').replace(/\bMy (eye|opinion)\b/g, ''))), 'critiquing-someone-else stems are not about "my work"');
eq(W.stemsFor('other', 'nope').length, 0, 'an unknown step has no stems');
eq(W.stemsFor('other', 'describe').push('x') && W.stemsFor('other', 'describe').length, 5, 'stemsFor gives a copy');
eq(W.cleanBank({ words: true, stems: false }).words, true, 'cleanBank keeps a ticked box');
eq(W.cleanBank({ words: 'yes', stems: 1 }), null, 'only a real true counts');
eq(W.cleanBank({ words: false, stems: false }), null, 'neither ticked is no field');
eq(W.cleanBank('x'), null, 'junk is no field');

/* ── page ──────────────────────────────────────────────────────────────── */
const WS = { name: 'Bank', activityName: 'Portrait Walk', copyCount: 2, mode: 'other', steps: [
  { key: 'describe', label: 'Describe', prompt: 'What do you see?', subs: [{ id: 'a', text: 'Colors?' }] },
  { key: 'analyze', label: 'Analyze', prompt: 'How is it organized?', subs: [] },
  { key: 'interpret', label: 'Interpret', prompt: 'What is it saying?', subs: [] },
  { key: 'judge', label: 'Judge', prompt: 'Is it <successful>?', subs: [] }] };
const PORTFOLIOS = { currentId: 'p1', list: [
  { id: 'p1', name: 'Semester 1', title: 'Rm 214', labelsPerPage: '6', ecLevel: 'Q', entries: [
    { id: 'e1', title: 'Sunflowers', artist: 'Zelda Quillfeather', description: 'Oil pastel.', image: PNG_URL },
    { id: 'e2', title: 'No photo here', artist: 'Zelda Quillfeather', description: '', image: '' },
    { id: 'e3', title: 'Clay Bowl', artist: 'Zelda Quillfeather', description: '', image: PNG_URL }] },
  { id: 'p2', name: 'Empty one', title: '', labelsPerPage: '6', ecLevel: 'Q', entries: [{ id: 'e4', title: 'x', artist: 'Zelda Quillfeather', description: '', image: '' }] }] };

const server = await serve(PORT);
const browser = await launch();
async function open({ ws = WS, url = '', width = 1280, height = 720, portfolios = PORTFOLIOS, refuse = false } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(([w, pf, refuseFs]) => {
    window.print = () => {};
    if (refuseFs) Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('denied'));
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (w) {
      localStorage.setItem('acw_worksheets_list_v1', JSON.stringify([w.name]));
      localStorage.setItem('acw_worksheet_current_v1', w.name);
      localStorage.setItem('acw_worksheet_data_v1:' + w.name, JSON.stringify(w));
    }
    if (pf) localStorage.setItem('apl_portfolios_v1', JSON.stringify(pf));
  }, [ws, portfolios, refuse]);
  await page.goto(`${BASE}/Tools/${FILE}${url}`, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const printed = async page => { await page.click('#printBtn'); await settle(page, 100); return page.$eval('#printArea', e => e.innerHTML); };
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('acw_worksheet_data_v1:' + localStorage.getItem('acw_worksheet_current_v1'))));

let page = await open();
let html = await printed(page);
ok(!html.includes('hs-bank') && !html.includes('hs-stems'), 'both boxes off: the sheet has no bank and no stems');
ok(!('bank' in await stored(page)), 'and the saved worksheet gains no bank field');
ok(!(await page.isChecked('#bankWords')) && !(await page.isChecked('#bankStems')), 'both boxes start unticked');

await page.check('#bankWords');
html = await printed(page);
eq((html.match(/class="hs-bank"/g) || []).length, 2, 'Print word bank: a box on each of the 2 copies');
eq((html.match(/class="hs-term"/g) || []).length, 2 * 16, 'sixteen terms per copy');
ok(html.includes('<strong>texture</strong>: rough, smooth') && html.includes('<strong>proportion</strong>: realistic'), 'the box lists a term and its describing words');
ok(!html.includes('hs-stems'), 'words only: no stems');
eq(JSON.stringify((await stored(page)).bank), '{"words":true,"stems":false}', 'saved as bank { words, stems }');

await page.check('#bankStems');
html = await printed(page);
eq((html.match(/class="hs-stems"/g) || []).length, 2 * 4, 'Print stems: one block per step per copy');
ok(html.includes('The artwork shows ____.') && html.includes('The strongest part is ____ because ____.'), 'the stems are the critiquing-someone-else ones');
ok(html.indexOf('hs-stems') > html.indexOf('What do you see?') && html.indexOf('hs-stems') < html.indexOf('Colors?'), 'stems sit under the prompt and above the follow-ups');
ok(html.includes('Is it &lt;successful&gt;?'), 'prompts are still escaped');

await page.reload({ waitUntil: 'load' });
await settle(page, 300);
ok((await page.isChecked('#bankWords')) && (await page.isChecked('#bankStems')), 'both choices survive a reload');

await page.selectOption('#modeSwitch', 'self');
html = await printed(page);
ok(html.includes('My artwork shows ____.') && !html.includes('The artwork shows ____.'), 'switching to reflecting on my own work switches the stems');

await page.uncheck('#bankWords');
await page.uncheck('#bankStems');
ok(!('bank' in await stored(page)), 'unticking both takes the field away again');

// A share link brings the choice; junk is dropped.
async function link(payload) {
  const p = await open({ ws: null });
  const l = await p.evaluate(pl => StateLink.encodeState(pl), payload);
  await p.close();
  return l;
}
const steps1 = [{ key: 'describe', label: 'Describe', prompt: 'p', subs: [] }];
let l = await link({ name: 'Linked', steps: steps1, bank: { words: true, stems: true } });
let p2 = await open({ ws: null, url: `?worksheet=${encodeURIComponent(l)}` });
eq(JSON.stringify((await stored(p2)).bank), '{"words":true,"stems":true}', 'a shared worksheet brings its word bank choice');
await p2.close();
l = await link({ name: 'Junk', steps: steps1, bank: { words: 'yes', stems: 5 } });
p2 = await open({ ws: null, url: `?worksheet=${encodeURIComponent(l)}` });
ok(!('bank' in await stored(p2)), 'and a bad value in a link is dropped');
await p2.close();
await page.close();

/* ── the stage ─────────────────────────────────────────────────────────── */
page = await open();
const stageText = () => page.$eval('#critiqueStage', e => e.innerText);
ok((await stageText()).includes('Choose a picture'), 'with no picture the stage says to choose one');
eq(await page.$$eval('#pcPortfolio option', o => o.map(x => x.textContent).join('|')), '(none)|Semester 1', 'the portfolio picker lists only portfolios that have a photo');
await page.selectOption('#pcPortfolio', 'p1');
eq(await page.$$eval('#pcEntry option', o => o.map(x => x.textContent).join('|')), 'Choose a photo|Sunflowers|Clay Bowl', 'the photo picker shows titles, and only entries that have a photo');
await page.selectOption('#pcEntry', '0');
await settle(page, 150);
ok((await page.$eval('#csArt img', i => i.src)).startsWith('data:image/png'), 'a photo from a portfolio shows on the stage');
ok(!(await page.evaluate(() => document.body.innerText)).includes('Zelda'), 'the artist name is nowhere on the page');
ok(!(await page.$eval('#critiqueStage', e => e.innerHTML)).includes('Zelda'), 'nor in the stage markup');
ok(!(await stageText()).includes('Sunflowers'), 'the stage shows the picture, not the entry');
eq(await page.evaluate(() => localStorage.getItem('apl_portfolios_v1')), JSON.stringify(PORTFOLIOS), '048’s storage is exactly as it was: read only');

await page.setInputFiles('#pcFile', { name: 'work.png', mimeType: 'image/png', buffer: PNG });
await settle(page, 150);
ok((await page.$eval('#csArt img', i => i.src)).startsWith('blob:'), 'a picked file shows through an object URL');
eq(await page.$eval('#pcPortfolio', s => s.value), '', 'and clears the portfolio choice');
const keys = await page.evaluate(() => Object.keys(localStorage).sort().join(','));
ok(!/blob:|work\.png/.test(await page.evaluate(() => JSON.stringify(Object.entries(localStorage)) + JSON.stringify(Object.entries(sessionStorage)))), 'the picked file is not stored anywhere: ' + keys);

// steps
eq((await page.$eval('#csText .cs-label', e => e.textContent)), '1. Describe', 'starts on step 1');
await page.click('#csSteps button:nth-child(3)');
eq((await page.$eval('#csText .cs-label', e => e.textContent)), '3. Interpret', 'a step button changes the step');
eq(await page.$$eval('#csText .cs-stems li', l => l.length), 5, 'five stems on screen');
ok((await page.$eval('#csText', e => e.innerText)).includes('This artwork makes me feel'), 'they are this step’s stems');
eq(await page.$$eval('#csChips .cs-chip', c => c.length), 16, 'sixteen word-bank chips');
await page.click('#csChips .cs-chip:nth-child(9)');
ok((await page.$eval('#csDef', e => e.textContent)).startsWith('contrast: A strong difference'), 'a chip shows its meaning and words');
ok((await page.$eval('#csDef', e => e.textContent)).includes('Words: sharp, bold'), 'with its describing words');

// size and fit at 1280x720, in the page and on the stage
async function measure() {
  return page.evaluate(() => {
    const out = { small: [], over: [], overlap: [] };
    const st = document.getElementById('critiqueStage');
    const sr = st.getBoundingClientRect();
    st.querySelectorAll('.cs-text, .cs-text *, .cs-chip, .cs-def, .cs-bar button').forEach(n => {
      if (!n.childNodes.length || ![...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return;
      const fs = parseFloat(getComputedStyle(n).fontSize);
      if (fs < 23.99) out.small.push(n.className + ':' + fs);
    });
    const text = document.getElementById('csText');
    if (text.scrollHeight > text.clientHeight + 1) out.over.push('csText ' + text.scrollHeight + '>' + text.clientHeight);
    document.querySelectorAll('#critiqueStage .cs-chip').forEach(c => { const r = c.getBoundingClientRect(); if (r.right > sr.right + 1 || r.left < sr.left - 1) out.over.push('chip ' + c.textContent); });
    const r = ['.cs-bar', '.cs-main', '.cs-bank'].map(s => st.querySelector(s).getBoundingClientRect());
    if (r[0].bottom > r[1].top + 1 || r[1].bottom > r[2].top + 1) out.overlap.push(JSON.stringify(r.map(b => [Math.round(b.top), Math.round(b.bottom)])));
    return out;
  });
}
let m = await measure();
eq(m.small.length, 0, 'stage text is 24 px or more at 1280x720: ' + JSON.stringify(m.small));

// fullscreen: the button, then keys on the stage
await page.click('#pcFullBtn');
await settle(page, 400);
ok(await page.$eval('#critiqueStage', e => e.classList.contains('is-fullscreen')), 'the button puts the stage on screen');
for (const [key, want] of [['1', '1. Describe'], ['2', '2. Analyze'], ['4', '4. Judge'], ['ArrowRight', '1. Describe'], ['ArrowLeft', '4. Judge']]) {
  await page.keyboard.press(key);
  eq(await page.$eval('#csText .cs-label', e => e.textContent), want, `key ${key} on the stage: ${want}`);
}
for (let i = 0; i < 4; i++) {
  await page.keyboard.press(String(i + 1));
  m = await measure();
  eq(m.small.length, 0, `step ${i + 1} fullscreen: text is 24 px or more`);
  eq(m.over.length + m.overlap.length, 0, `step ${i + 1} fullscreen: text stays inside its boxes ${JSON.stringify(m)}`);
}
const hits = await a11yScan(page, { include: '#critiqueStage' });
eq(hits.length, 0, 'axe: nothing serious with the stage up ' + JSON.stringify(hits.slice(0, 2)));
await page.keyboard.press('f');
await settle(page, 400);
ok(!(await page.$eval('#critiqueStage', e => e.classList.contains('is-fullscreen'))), 'F leaves the stage');
await page.close();

// the browser refuses fullscreen: the fallback, and Escape leaves it
page = await open({ refuse: true });
await page.selectOption('#pcPortfolio', 'p1');
await page.selectOption('#pcEntry', '1');
await page.click('#pcFullBtn');
await settle(page, 400);
ok(await page.$eval('#critiqueStage', e => e.classList.contains('is-fullscreen') && e.classList.contains('stage-fallback')), 'refused fullscreen: the fallback stage');
await page.keyboard.press('Escape');
await settle(page, 300);
ok(!(await page.$eval('#critiqueStage', e => e.classList.contains('is-fullscreen'))), 'Escape leaves it');
await page.close();

// axe on the whole page, then 360 px
page = await open();
const axe = await a11yScan(page);
eq(axe.length, 0, 'axe: nothing serious on the page ' + JSON.stringify(axe.slice(0, 2)));
await page.close();
page = await open({ width: 360, height: 800 });
await page.check('#bankWords');
await page.selectOption('#pcPortfolio', 'p1');
await page.selectOption('#pcEntry', '0');
const wide = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
ok(wide[0] <= wide[1], `360 px: no sideways scroll (${wide.join(' > ')})`);
await page.close();

eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
