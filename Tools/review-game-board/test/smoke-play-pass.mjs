// smoke-play-pass.mjs — the Review Game Board's points by difficulty and its
// "missed clues pass to the next team" option (improvement list G20).
//
//   node Tools/review-game-board/test/smoke-play-pass.mjs         (port 8850)
//
// What's worth holding still:
//   1. a board that never ticked the option has no field for it and shows no
//      pass button: its award row is the one-team row it always was;
//   2. ticked, the option is saved with the board (one field, `passOn`) and
//      survives a reload and Edit questions;
//   3. a wrong first team, then a right second team, scores the second team
//      only, by the clue's own points, with no point taken from anyone; one
//      Undo puts both scores, the clue and the stored board back as they
//      were before the clue, and the same team goes first again;
//   4. every team missing ends the passing, scores nobody, and the next clue
//      is tried first by the next team in turn; the number keys still mean
//      team 1, 2, 3;
//   5. pulling from the bank: a question with a difficulty and no points of
//      its own is given 100 / 200 / 300 (the three numbers can be changed,
//      and the box unticked), and a teacher's own points win;
//   6. clean under axe; no errors; nothing asked of another site.
// The pure half (nextTeam, difficultyPoints) is in smoke-play-core.mjs. The
// boards without the field are held by smoke-play-modes.mjs, smoke-play-rounds
// and smoke-play-wheel, unchanged. Every name and question is made up. Exits 1
// on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { OLD_BOARD, storageOf, boardStorage, openWith } from './_old-game.mjs';

const PORT = 8850;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/030-review-game-board.html';
const BOARD_KEY = 'gvb-review-board:data:Rivers';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 1100 });

const click = async sel => { await page.click(sel); await settle(page, 150); };
const press = async k => { await page.keyboard.press(k); await settle(page, 150); };
const scores = () => page.$$eval('#scoreboard .team-chip .score', s => s.map(x => x.textContent.trim()));
const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), BOARD_KEY);
const awardRow = () => page.evaluate(() => {
  const row = document.getElementById('awardRow');
  return {
    line: (row.querySelector('.pass-line') || {}).textContent || null,
    buttons: Array.from(row.querySelectorAll('button')).map(b => (b.disabled ? '[off] ' : '') + b.textContent),
  };
});
/* the first unused cell in the grid's order: Deltas 100, then Rivers 200 */
const openFirst = async () => { await click('#boardCols .cell:not(.used):not(.blank) >> nth=0'); await press('Space'); };

console.log('Review Game Board — points by difficulty, and a missed clue passed on');

/* ── 1. a board without the option ──────────────────────────────────────── */
console.log('1. a board that never ticked it');
await openWith(page, URL_PAGE, storageOf(OLD_BOARD));
eq(await page.isChecked('#passOnToggle'), false, 'the option starts unticked');
await openFirst();
eq(await awardRow(), { line: null, buttons: ['+100 Otters', '+100 Herons', '+100 Finches'] }, 'its award row is one button per team, no pass line and no pass button');
await press('Escape');
eq(Object.prototype.hasOwnProperty.call(await stored(), 'passOn'), false, 'and the stored board has no passOn field');

/* ── 2. ticked, it is saved with the board ──────────────────────────────── */
console.log('2. ticking it');
await openWith(page, URL_PAGE, storageOf(OLD_BOARD));
await click('#passOnToggle');
eq((await stored()).passOn, true, 'ticked, the board stores passOn: true');
const keysOn = JSON.parse(await boardStorage(page)).map(p => p[0]);
eq(keysOn, ['gvb-review-board:current', 'gvb-review-board:data:Rivers', 'gvb-review-board:list'], 'and no other key is written');
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
eq(await page.isChecked('#passOnToggle'), true, 'a reload keeps it ticked');
await click('#editBoardBtn');
await click('#buildFromManualBtn');
await settle(page, 300);
eq([(await stored()).passOn, await page.isChecked('#passOnToggle')], [true, true], 'and Edit questions, then Save board, keeps it');

/* ── 3. wrong, then right, then Undo ────────────────────────────────────── */
console.log('3. a wrong first team and a right second team');
const before = await boardStorage(page);
const scoresBefore = await scores();
await openFirst();
eq(await awardRow(), { line: 'Otters answers for 100.', buttons: ['+100 Otters', '+100 Herons', '+100 Finches', 'Wrong: pass to Herons'] }, 'the answer shown: the first team answers, and the pass button names the next');
await click('#passBtn');
eq(await awardRow(), { line: 'Otters missed. Herons answers for 100.', buttons: ['[off] Otters missed', '+100 Herons', '+100 Finches', 'Wrong: pass to Finches'] }, 'Wrong: the miss is said, the row is the next team\'s, the overlay stays open');
eq(await page.evaluate(() => document.activeElement.textContent), '+100 Herons', 'and the focus is on the next team\'s button');
eq(await scores(), scoresBefore, 'a miss costs nothing');
await click('#awardRow button >> nth=1');
eq([await scores(), await page.evaluate(() => document.getElementById('overlay').classList.contains('show'))], [['100', '100', '-10'], false], 'right: the second team scores the clue\'s own 100, the first loses nothing, and the clue closes');
eq((await stored()).categories[1].clues[0].used, true, 'the clue is used');
eq(await page.textContent('#undoScoreBtn'), 'Undo: +100 Herons', 'the Undo button names that award');
await click('#undoScoreBtn');
eq([await scores(), await boardStorage(page)], [scoresBefore, before], 'one Undo puts both teams\' scores, the clue and the stored board back as they were before the clue');
await openFirst();
eq((await awardRow()).line, 'Otters answers for 100.', 'and the same team goes first on it again');

/* ── 4. every team misses ───────────────────────────────────────────────── */
console.log('4. every team misses');
await click('#passBtn');
await click('#passBtn');
eq((await awardRow()).buttons, ['[off] Otters missed', '[off] Herons missed', '+100 Finches', 'Wrong: every team has tried'], 'the last team to try: the pass button says every team has tried');
await click('#passBtn');
eq(await awardRow(), { line: 'Finches missed too. Every team has tried: nobody scores.', buttons: ['[off] Otters missed', '[off] Herons missed', '[off] Finches missed', '[off] Wrong: every team has tried'] }, 'every team missed: nobody can score and it says so');
eq(await page.evaluate(() => document.activeElement.id), 'closeUsedBtn', 'and the focus is on Mark used & close');
await press('Escape');
eq([await scores(), (await stored()).categories[1].clues[0].used], [scoresBefore, true], 'closed: used, and nobody scored');
await openFirst();
eq((await awardRow()).line, 'Herons answers for 200.', 'the next clue is tried first by the next team in turn');
await press('3');
eq(await scores(), ['100', '0', '190'], 'and the number keys still mean team 1, 2, 3: 3 gives Finches the 200');

/* ── 5. points by difficulty ────────────────────────────────────────────── */
console.log('5. pulling from the bank');
const q = (id, prompt, difficulty, points) => ({ id, prompt, answer: 'A ' + id, choices: [], media: null, unit: '', standard: '', difficulty, tags: [], points, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' });
const BANK = { v: 1, data: { schema: 1, questions: [q('q-hard', 'A hard one?', 'Hard', 0), q('q-easy', 'An easy one?', 'Easy', 0), q('q-med', 'A middling one?', 'Medium', 250), q('q-none', 'No difficulty?', '', 0)], legacy: {} } };
const pull = async (category) => {
  await openWith(page, URL_PAGE, Object.assign(storageOf(OLD_BOARD), { 'gvb-question-bank': JSON.stringify(BANK) }));
  await click('.top-tab-btn[data-top="bank"]');
  return category;
};
const pulled = cat => page.$$eval('#categoriesEditor .category-block', (blocks, c) => {
  const b = blocks.find(x => x.querySelector('.cat-name-input').value === c);
  return b ? Array.from(b.querySelectorAll('.clue-row')).map(r => r.querySelector('.clue-question').value + ' = ' + r.querySelector('.clue-points').value) : null;
}, cat);
const pullAll = async cat => {
  for (const cb of await page.$$('#bankList .bank-entry input[type="checkbox"]')) await cb.check();
  await page.fill('#bankPullCategory', cat);
  await click('#bankPullBtn');
  await settle(page, 200);
  return pulled(cat);
};
await pull();
eq([await page.isChecked('#bankDiffPoints'), await page.inputValue('#bankDiffEasy'), await page.inputValue('#bankDiffMedium'), await page.inputValue('#bankDiffHard')], [true, '100', '200', '300'], 'Points by difficulty starts ticked, at 100, 200 and 300');
const first = (await pullAll('Review')).sort();
eq(first, ['A hard one? = 300', 'A middling one? = 250', 'An easy one? = 100', 'No difficulty? = 0'].sort(), 'a Hard question with no points is pulled at 300, an Easy one at 100; a teacher\'s own 250 wins; no difficulty keeps the old rule');
await pull();
await page.fill('#bankDiffHard', '500');
const second = (await pullAll('Changed')).sort();
eq(second.filter(s => /hard/.test(s)), ['A hard one? = 500'], 'the three numbers can be changed: Hard at 500');
await pull();
await page.uncheck('#bankDiffPoints');
const third = (await pullAll('Unticked')).sort();
eq(third.filter(s => /hard|easy/.test(s)), ['A hard one? = 0', 'An easy one? = 0'], 'unticked, a question keeps the points it has, as before');

/* ── 6. axe, and nothing else ───────────────────────────────────────────── */
console.log('6. axe');
await openWith(page, URL_PAGE, Object.assign(storageOf(Object.assign({}, OLD_BOARD, { passOn: true }))));
await openFirst();
await click('#passBtn');
const scan = await a11yScan(page, { include: ['#overlay'] });
eq(scan.map(v => v.id + ' ' + v.nodes.join(',')), [], 'the award row with a team passed over is clean under axe');
await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
const dark = await a11yScan(page, { include: ['#overlay'] });
eq(dark.map(v => v.id + ' ' + v.nodes.join(',')), [], 'and in the dark theme');
await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
await press('Escape');
await click('.top-tab-btn[data-top="bank"]');
const bankScan = await a11yScan(page, { include: ['.bank-pull-row'] });
eq(bankScan.map(v => v.id + ' ' + v.nodes.join(',')), [], 'the bank pull row with the difficulty numbers is clean under axe');

eq(page.__errs || [], [], 'no page or console errors: ' + JSON.stringify((page.__errs || []).slice(0, 3)));
eq(page.__blocked || [], [], 'nothing asked of another site');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('FAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
