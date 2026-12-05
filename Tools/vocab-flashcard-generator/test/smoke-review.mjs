// smoke-review.mjs — 040's Class review and Word parts tabs (improvement list E04).
//
//   node Tools/vocab-flashcard-generator/test/smoke-review.mjs        (port 8902)
//
// Class review: a round in list order and a shuffled one each end with exactly the words marked
// missed; Back takes a mark off; the keys work on stage, in real fullscreen and in stage.js's
// fallback, and not off it; "Review the missed words" is a round over the pile; the reteach list
// prints one page; "Make a list" holds exactly the missed words, with their tags; and nothing is
// stored by a round. Word parts: the editor writes one `parts:` tag on the word in Word Lists and
// keeps its other tags, the cards print three to a page with and without the parts, and a list
// that never used the Boxes setting stores no new field. The round logic itself is
// study-logic.test.mjs's (pure Node). Nothing here has been printed on paper. Every word is
// ordinary English vocabulary; no student is named anywhere.
//
// Exits 1 on any failure.

/* global VocabStore -- 040's own page global, read inside page.evaluate() */

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8902;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/040-vocab-flashcard-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Vocabulary Flashcards — Class review and Word parts');

const WORDS = [
  ['unhappy', 'not happy'],
  ['predict', 'to say what will happen before it does'],
  ['portable', 'easy to carry'],
  ['rewrite', 'to write again'],
  ['careless', 'not taking enough care'],
  ['transport', 'to carry from one place to another'],
  ['invisible', 'not able to be seen'],
  ['teacher', 'a person who teaches'],
];
const TEXT = WORDS.map(([t, d]) => `${t}: ${d}`).join('\n');
const TERMS = WORDS.map((w) => w[0]);

async function openPage(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1360, height: 980 });
  if (opts.noFullscreenApi) {
    await page.addInitScript(() => {
      delete Element.prototype.requestFullscreen;
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get: () => false });
    });
  }
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  page.on('dialog', (d) => d.accept());
  await page.fill('#listName', 'Word study');
  await page.dispatchEvent('#listName', 'change');
  await page.fill('#wordInput', TEXT);
  await page.dispatchEvent('#wordInput', 'input');
  await settle(page, 300);
  return page;
}
const mode = async (page, m) => { await page.click(`.mode-tab[data-mode="${m}"]`); await settle(page, 200); };
const head = (page) => page.textContent('#reviewHead');
const cardTerm = (page) => page.evaluate(() => (document.querySelector('#reviewCard .rv-term') || {}).textContent || '');
const missedList = (page) => page.evaluate(() => [...document.querySelectorAll('#reviewMissedList li strong')].map((s) => s.textContent));
const storage = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));

let page = await openPage();

/* ── Class review, list order ── */
await mode(page, 'review');
ok(await page.isVisible('#reviewOptions'), 'the review options show');
ok(await page.isVisible('#reviewStage') && !(await page.isVisible('#previewArea')), 'the review stage replaces the preview');
ok(!(await page.isVisible('#printBtn')) && !(await page.isVisible('#previewBtn')), 'Print and Preview are hidden, as for Self-quiz');
ok(!(await page.isVisible('#shuffleWrap')), "the list's own Shuffle order is hidden (the review has its own)");
eq(await head(page), 'Card 1 of 8 · missed 0', 'the header counts the cards');
eq(await cardTerm(page), 'unhappy', 'the first word is showing');
ok(!(await page.$('#reviewCard .rv-answer')), 'the definition is not showing yet');
await page.click('#reviewCard'); await settle(page, 100);
eq(await page.textContent('#reviewCard .rv-answer'), 'not happy', 'a click on the card shows the definition');
const before = await storage(page);

// got, missed, got, missed, missed, got, got, missed  →  missed: predict, rewrite, careless, teacher
const plan = ['got', 'missed', 'got', 'missed', 'missed', 'got', 'got', 'missed'];
for (const [i, how] of plan.entries()) {
  if (i === 2) {
    // a wrong press, taken back
    await page.click('#reviewMissBtn'); await settle(page, 60);
    eq(await head(page), 'Card 4 of 8 · missed 2', 'a mark moves on and counts');
    await page.click('#reviewBackBtn'); await settle(page, 60);
    eq([await head(page), await cardTerm(page)], ['Card 3 of 8 · missed 1', 'portable'], 'Back takes the last mark off');
  }
  await page.click(how === 'got' ? '#reviewGotBtn' : '#reviewMissBtn'); await settle(page, 60);
}
ok(await page.isVisible('#reviewEnd') && !(await page.isVisible('#reviewPlay')), 'the end screen shows after the last card');
eq(await page.textContent('#reviewSummary'), 'Got 4 of 8 · missed 4', 'the end screen counts');
eq(await missedList(page), ['predict', 'rewrite', 'careless', 'teacher'], 'the reteach list is exactly the missed words, in the order they came');
ok(/to say what will happen/.test(await page.textContent('#reviewMissedList')), 'with their definitions');
eq(await storage(page), before, 'a whole round stores nothing');

/* the reteach list prints one page */
await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
await page.click('#reviewPrintBtn'); await settle(page, 150);
eq(await page.evaluate(() => window.__printed), 1, 'Print the reteach list prints');
eq(await page.evaluate(() => document.querySelectorAll('#printArea > .page').length), 1, 'the reteach list is one page');
eq(await page.evaluate(() => [...document.querySelectorAll('#printArea li strong')].map((s) => s.textContent)), ['predict', 'rewrite', 'careless', 'teacher'], 'the printed list is the missed words');
ok(/Reteach list — Word study/.test(await page.textContent('#printArea .printable-title')), 'the page has its title');
await page.click('#reviewPreviewBtn'); await settle(page, 400);
ok(await page.evaluate(() => !!document.querySelector('dialog[open], .pk-preview, [role="dialog"]')), 'Preview the reteach list opens the print preview');
await page.keyboard.press('Escape'); await settle(page, 200);

/* a round over the missed pile */
await page.click('#reviewAgainBtn'); await settle(page, 100);
eq(await head(page), 'Missed words · Card 1 of 4 · missed 0', 'Review the missed words is a round over the pile');
eq(await cardTerm(page), 'predict', 'it starts at the first missed word');
for (const how of ['got', 'missed', 'got', 'got']) { await page.click(how === 'got' ? '#reviewGotBtn' : '#reviewMissBtn'); await settle(page, 60); }
eq(await missedList(page), ['rewrite'], 'the second round leaves one word');

/* make a list from it; a tag on that word goes with it */
await page.evaluate(() => {
  const l = WordList.get('Word study');
  l.words.forEach((w) => { if (w.term === 'rewrite') w.tags = ['verb', 'parts:re|write|']; });
  WordList.put('Word study', l.words);
});
const origWords = await page.evaluate(() => JSON.stringify(WordList.get('Word study').words));
await page.click('#reviewListBtn'); await settle(page, 300);
eq(await page.inputValue('#listName'), 'Word study (reteach)', 'the new list is named for the old one');
eq(await page.evaluate(() => WordList.get('Word study (reteach)').words.map((w) => w.term)), ['rewrite'], 'the new list holds exactly the missed words');
eq(await page.evaluate(() => WordList.get('Word study (reteach)').words[0].tags), ['verb', 'parts:re|write|'], "with the word's tags");
ok(/^rewrite: to write again/.test(await page.inputValue('#wordInput')), "and the word's definition, in the textarea");
ok(await page.evaluate(() => VocabStore.listSets().includes('Word study (reteach)')), "it is a saved list of this page's too");
eq(await page.evaluate(() => JSON.stringify(WordList.get('Word study').words)), origWords, 'the old list is unchanged');
ok(await page.isVisible('#reviewStage'), 'the new list opens in Class review');
eq(await head(page), 'Card 1 of 1 · missed 0', 'with a new round over it');

/* ── shuffled ── */
await page.selectOption('#listSwitch', 'Word study'); await settle(page, 300);
await mode(page, 'review');
await page.check('#reviewShuffle'); await settle(page, 100);
const seen = [];
const toMiss = new Set(['portable', 'invisible', 'unhappy']);
for (let i = 0; i < 8; i++) {
  const t = await cardTerm(page);
  seen.push(t);
  await page.click(toMiss.has(t) ? '#reviewMissBtn' : '#reviewGotBtn'); await settle(page, 50);
}
eq(seen.slice().sort(), TERMS.slice().sort(), 'a shuffled round shows every word once');
eq((await missedList(page)).slice().sort(), [...toMiss].sort(), 'a shuffled round ends with exactly the missed words');
let shuffledOnce = seen.join() !== TERMS.join();
for (let k = 0; k < 4 && !shuffledOnce; k++) {
  await page.click('#reviewAllBtn'); await settle(page, 60);
  const order = [];
  for (let i = 0; i < 8; i++) { order.push(await cardTerm(page)); await page.click('#reviewGotBtn'); await settle(page, 30); }
  shuffledOnce = order.join() !== TERMS.join();
}
ok(shuffledOnce, 'shuffle changes the order (five tries)');
await page.uncheck('#reviewShuffle'); await settle(page, 100);

/* definition first */
await page.check('#reviewDefFirst'); await settle(page, 100);
eq(await page.textContent('#reviewCard .rv-def'), 'not happy', 'definition first: the definition is the front');
await page.click('#reviewShowBtn'); await settle(page, 60);
eq(await page.textContent('#reviewCard .rv-answer'), 'unhappy', 'and Show gives the word');
await page.uncheck('#reviewDefFirst'); await settle(page, 100);

/* ── keys: only on stage, in real fullscreen ── */
async function keyRound(pg, label) {
  await pg.click('#reviewRestartBtn'); await settle(pg, 60);
  await pg.focus('#reviewGotBtn');
  await pg.keyboard.press('ArrowRight'); await settle(pg, 60);
  eq(await head(pg), 'Card 1 of 8 · missed 0', `${label}: off stage, → does nothing`);
  await pg.click('#reviewFsBtn'); await settle(pg, 400);
  ok(await pg.evaluate(() => document.getElementById('reviewStage').classList.contains('is-fullscreen')), `${label}: Fullscreen puts the review on stage`);
  await pg.evaluate(() => document.activeElement && document.activeElement.blur());
  await pg.keyboard.press(' '); await settle(pg, 60);
  ok(!!(await pg.$('#reviewCard .rv-answer')), `${label}: Space shows the definition`);
  await pg.keyboard.press('ArrowRight'); await settle(pg, 60);
  await pg.keyboard.press('m'); await settle(pg, 60);
  await pg.keyboard.press('g'); await settle(pg, 60);
  eq(await head(pg), 'Card 4 of 8 · missed 1', `${label}: → and G are got it, M is missed it`);
  await pg.keyboard.press('ArrowLeft'); await settle(pg, 60);
  eq(await head(pg), 'Card 3 of 8 · missed 1', `${label}: ← goes back`);
  for (let i = 0; i < 6; i++) { await pg.keyboard.press(i % 2 ? 'm' : 'g'); await settle(pg, 40); }
  ok(await pg.isVisible('#reviewEnd'), `${label}: the round ends on stage`);
  eq(await missedList(pg), ['predict', 'rewrite', 'transport', 'teacher'], `${label}: the keyed round's missed words`);
  await pg.keyboard.press('Escape'); await settle(pg, 300);
  if (await pg.evaluate(() => document.getElementById('reviewStage').classList.contains('is-fullscreen'))) {
    await pg.click('#reviewFsBtn'); await settle(pg, 300);
  }
  ok(!(await pg.evaluate(() => document.getElementById('reviewStage').classList.contains('is-fullscreen'))), `${label}: leaves the stage`);
}
await keyRound(page, 'fullscreen');

/* ── word parts ── */
await mode(page, 'wordparts');
ok(await page.isVisible('#partsOptions'), 'the word parts options show');
ok(/a share link carries only the\s+words/.test(await page.textContent('#partsOptions')), 'the panel says a share link does not carry the parts');
eq(await page.evaluate(() => document.querySelectorAll('#partsRows .parts-row:not(.parts-headrow)').length), 8, 'one editor row per word');
const setParts = async (term, p) => {
  for (const [k, v] of Object.entries(p)) {
    const sel = `#partsRows input[aria-label="${k[0].toUpperCase() + k.slice(1)} of ${term}"]`;
    await page.fill(sel, v);
    await page.dispatchEvent(sel, 'change');
    await settle(page, 120);
  }
};
await page.evaluate(() => {
  const l = WordList.get('Word study');
  l.words.forEach((w) => { if (w.term === 'unhappy') { w.tags = ['unit:Prefixes']; w.audio = 'idb:keep-me'; } });
  WordList.put('Word study', l.words);
});
await setParts('unhappy', { prefix: 'un', root: 'happy', suffix: '' });
await setParts('portable', { root: 'port', suffix: 'able' });
eq(await page.evaluate(() => WordList.get('Word study').words.find((w) => w.term === 'unhappy').tags), ['unit:Prefixes', 'parts:un|happy|'], 'the editor writes one parts tag and keeps the unit');
eq(await page.evaluate(() => WordList.get('Word study').words.find((w) => w.term === 'unhappy').audio), 'idb:keep-me', 'a field the module does not know survives');
eq(await page.evaluate(() => WordList.get('Word study').words.find((w) => w.term === 'portable').tags), ['parts:|port|able'], 'an empty prefix is kept as empty');
ok(!/parts:/.test(await page.inputValue('#wordInput')), "the parts are not in the list's text");
ok(await page.evaluate(() => !('study' in JSON.parse(localStorage.getItem('gvb-vocab-flashcards:data:Word study')))), 'a list that only used Class review and the default Boxes stores no study field');

const printWp = () => page.evaluate(() => {
  window.print = () => {}; document.getElementById('printBtn').click();
  return { pages: document.querySelectorAll('#printArea > .page').length, cards: document.querySelectorAll('#printArea .wp-card').length,
    boxes: document.querySelectorAll('#printArea .wp-box').length,
    fills: [...document.querySelectorAll('#printArea .wp-card')].slice(0, 3).map((c) => [...c.querySelectorAll('.wp-fill')].map((f) => f.textContent)),
    words: [...document.querySelectorAll('#printArea .wp-word')].map((w) => w.firstChild.textContent),
    means: document.querySelectorAll('#printArea .wp-means').length };
});
let wp = await printWp();
eq([wp.pages, wp.cards, wp.boxes, wp.means], [3, 8, 24, 24], 'filled: eight cards, three to a page, three boxes each with a means line');
eq(wp.words, TERMS, 'every word, in list order');
eq(wp.fills, [['un', 'happy', ''], ['', '', ''], ['', 'port', 'able']], 'filled: the parts are in their boxes, a word without parts is blank');
ok(/Definition: not happy/.test(await page.textContent('#printArea')), 'the definition is under the boxes');
await page.selectOption('#partsFill', 'blank'); await settle(page, 200);
wp = await printWp();
eq([wp.pages, wp.cards], [3, 8], 'blank: the same pages');
eq(wp.fills, [['', '', ''], ['', '', ''], ['', '', '']], 'blank: every box empty');
eq(await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-vocab-flashcards:data:Word study')).study.partsFill), 'blank', 'Boxes: blank is kept with the list');
const pageHeights = await page.evaluate(() => {
  const area = document.getElementById('printArea');
  area.style.cssText = 'display:block;position:static;width:8.1in';
  const h = [...area.querySelectorAll('.page')].map((p) => p.getBoundingClientRect().height / 96);
  area.style.cssText = '';
  return h;
});
ok(pageHeights.every((h) => h <= 10.6), `three cards fit on a Letter page inside the 0.2 in margin (${pageHeights.map((h) => h.toFixed(2)).join(', ')} in)`);
await page.selectOption('#partsFill', 'known'); await settle(page, 200);
ok(await page.evaluate(() => !('partsFill' in JSON.parse(localStorage.getItem('gvb-vocab-flashcards:data:Word study')).study)), 'Boxes back to the default stores no partsFill');

/* clearing the three boxes takes the tag off */
await setParts('portable', { root: '', suffix: '' });
eq(await page.evaluate(() => WordList.get('Word study').words.find((w) => w.term === 'portable').tags), [], 'three empty boxes remove the parts tag');

/* accessibility of the two new states */
const wpScan = (await a11yScan(page, { include: '#partsOptions' })).concat(await a11yScan(page, { include: '#previewArea' }));
eq(wpScan.map((v) => v.id), [], 'word parts: no serious axe violation in the editor or the preview');
await mode(page, 'review');
const rvScan = (await a11yScan(page, { include: '#reviewStage' })).concat(await a11yScan(page, { include: '#reviewOptions' }));
eq(rvScan.map((v) => v.id), [], 'class review: no serious axe violation');

eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 5)));
eq(page.__blocked.length, 0, 'nothing left the site: ' + JSON.stringify(page.__blocked.slice(0, 5)));
await page.close();

/* ── keys in stage.js's fallback (no Fullscreen API) ── */
page = await openPage({ noFullscreenApi: true });
await mode(page, 'review');
await keyRound(page, 'fallback');
ok(await page.evaluate(() => !document.fullscreenElement), 'fallback: no real fullscreen was used');
eq(page.__errs.length, 0, 'fallback: no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 5)));
await page.close();

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((f) => console.log('  - ' + f)); process.exit(1); }
