// smoke-puzzle-maker.mjs — the page of 109 Bingo, Word Search & Crossword Maker (G32), driven in Chromium.
//
//   node Tools/puzzle-maker/test/smoke-puzzle-maker.mjs   (npm run test:puzzle-maker)
//
// Pins: a first visit (no list) says what a word search needs and every Print and Preview button is off; a
// too-short list says the same as 040 does, with the generator's minimum, and pressing Print prints nothing;
// 12 words make a word search whose grid is the generator's and whose answer key rings every letter of every
// placed word and no other; a bare word on a line is a word; 10 "word: clue" lines make a crossword whose
// Across and Down lists are numbered as its grid is, with every clue; bingo prints the number of cards asked
// for, each a different card, on a page each, and a caller's list of every entry; the same list and seed give
// the same puzzle after a reload, and New puzzle gives a different one and keeps it; at 15 words every sheet
// is one portrait Letter page in Chromium's PDF; Ctrl+P with no button prints the puzzle; a typed word stays
// text; the page writes only pm:last; axe finds nothing serious, light and dark. print() is stubbed.
//
// Port 8880. Exits 1 on any failure.
/* global VfgPrintables, VocabLayout -- 040's generators, read on the page inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { WATER } from './_water-list.mjs';

const PORT = 8880;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/109-puzzle-maker-from-a-list.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];


const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [!!opts.dark, opts.store || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const record = d => [['pm:last', JSON.stringify({ v: 1, data: { title: '', text: '', mode: 'wordsearch', seed: null, bingoCount: 4, bingoField: 'term', ...d } })]];
async function type(page, lines) { await page.fill('#listInput', lines.join('\n')); await settle(page, 350); }
async function press(page, id) { await page.click('#' + id); await settle(page, 150); }
const offs = page => page.evaluate(() => ['previewPuzzleBtn', 'printPuzzleBtn', 'previewKeyBtn', 'printKeyBtn'].map(i => document.getElementById(i).disabled));
const status = page => page.textContent('#status');
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('pm:last')).data);
const wsGrid = (page, sel = '#printArea') => page.evaluate(sel => {
  const g = document.querySelector(sel + ' .pm-ws-grid');
  return g ? [...g.children].map(c => c.textContent).join('') : null;
}, sel);

try {
  console.log('109 Bingo, Word Search & Crossword Maker: first visit, too short, word search, crossword, bingo, seed, pages, text, a11y');

  // ---- a first visit, a too-short list ----
  {
    const page = await open();
    eq(await page.$$eval('[role="tab"]', t => t.map(x => [x.textContent, x.getAttribute('aria-selected')])),
      [['Word search', 'true'], ['Crossword', 'false'], ['Bingo', 'false']], 'a first visit opens on the word search');
    eq(await status(page), 'A word search needs at least 3 terms with 2+ letters (currently 0).', 'and says what it needs');
    eq(await offs(page), [true, true, true, true], 'with every Print and Preview button off');
    await type(page, ['apple', 'pear']);
    eq(await status(page), 'A word search needs at least 3 terms with 2+ letters (currently 2).', 'two words: the count');
    await page.evaluate(() => { document.getElementById('printPuzzleBtn').click(); document.getElementById('printKeyBtn').click(); window.dispatchEvent(new Event('beforeprint')); });
    await settle(page, 100);
    eq([await page.evaluate(() => window.__printCalls), await page.$$eval('#printArea .pm-sheet', s => s.length)], [0, 0], 'Print does nothing, and Ctrl+P finds no sheet');
    await press(page, 'tab-crossword');
    eq(await status(page), 'A crossword needs at least 3 terms that each have a definition (currently 0).', 'a crossword of bare words: 040\'s wording');
    await press(page, 'tab-bingo');
    eq(await status(page), 'Bingo cards need at least 9 words or definitions to fill even the smallest (3×3) card (currently 2).', 'bingo: the same');
    eq(await offs(page), [true, true, true, true], 'still off');
    // the minimums are the generators' own
    eq(await page.evaluate(() => [VfgPrintables.MIN_WORD_SEARCH_TERMS, VfgPrintables.MIN_CROSSWORD_TERMS, VfgPrintables.MIN_BINGO_ITEMS]), [3, 3, 9], 'read from VfgPrintables');
    await page.fill('#listInput', ''); await settle(page, 300);
    await page.click('#tab-crossword');
    await page.keyboard.press('ArrowLeft'); await settle(page, 100);
    eq(await page.evaluate(() => [document.activeElement.id, document.querySelector('[aria-selected="true"]').id]), ['tab-wordsearch', 'tab-wordsearch'], 'arrow keys move along the tabs');
    await page.context().close();
  }

  // ---- 12 words: the word search and its key ----
  const twelve = WATER.slice(0, 11).concat(['photosynthesis']);   // a bare word on its own line
  {
    const page = await open();
    await page.fill('#titleInput', 'Water cycle');
    await type(page, twelve);
    const want = await page.evaluate(lines => {
      const items = lines.map(l => VocabLayout.parseWordList(l)[0] || { term: l, definition: '' });
      return VfgPrintables.generateWordSearch(items);
    }, twelve);
    ok(want.ok && want.placements.length === 12 && want.skipped.length === 0, `the generator places all twelve (${want.placements && want.placements.length})`);
    ok(want.words.includes('photosynthesis'), 'a bare word is a word');
    eq(await wsGrid(page, '#screenSheets'), want.grid.flat().join(''), 'the grid on screen is the generator\'s');
    ok((await status(page)).startsWith('12 words hidden in a ' + want.size + ' by ' + want.size + ' grid.'), 'and the status says so');
    await press(page, 'printPuzzleBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print puzzle prints');
    eq(await wsGrid(page), want.grid.flat().join(''), 'the printed grid is the generator\'s');
    eq((await page.$$eval('#printArea .pm-wordlist li', l => l.map(x => x.textContent))).sort(), want.placements.map(p => p.term).sort(), 'the word list is every placed word');
    eq(await page.$$eval('#printArea .pm-found', f => f.length), 0, 'the puzzle rings nothing');
    eq(await page.textContent('#printArea .pm-title'), 'Water cycle', 'the title is on the sheet');
    ok((await page.textContent('#printArea .pm-sub')).includes('Name ____'), 'with a name line');
    await press(page, 'printKeyBtn');
    const cells = new Set();
    want.placements.forEach(p => { for (let i = 0; i < p.length; i++) cells.add((p.row + p.dr * i) + ',' + (p.col + p.dc * i)); });
    const found = await page.$$eval('#printArea .pm-ws-cell.pm-found', f => f.map(x => x.getAttribute('data-rc')));
    eq(found.slice().sort(), [...cells].sort(), 'the answer key rings every letter of every placed word, and no other');
    eq(await page.$$eval('#printArea .pm-wordlist li', l => l.length), 12, 'and says where each word starts');
    ok(!(await page.textContent('#printArea')).includes('Name ____'), 'the key has no name line');
    await page.context().close();
  }

  // ---- 10 words with clues: the crossword ----
  {
    const ten = WATER.slice(0, 10);
    const page = await open({ store: record({ mode: 'crossword', text: ten.join('\n') }) });
    const want = await page.evaluate(lines => VfgPrintables.generateCrossword(VocabLayout.parseWordList(lines.join('\n'))), ten);
    ok(want.ok, 'the generator makes a crossword of the ten');
    await press(page, 'printPuzzleBtn');
    const lists = await page.evaluate(() => [...document.querySelectorAll('#printArea .pm-clue-col')].map(c => ({
      head: c.querySelector('h3').textContent,
      items: [...c.querySelectorAll('li')].map(li => [li.value, li.textContent]),
    })));
    eq(lists.map(l => l.head), ['Across', 'Down'], 'Across and Down lists');
    for (const dir of ['across', 'down']) {
      const l = lists[dir === 'across' ? 0 : 1];
      eq(l.items, want.placements.filter(p => p.dir === dir).map(p => [p.number, p.definition]), `${dir}: numbered as the grid is, a clue each`);
    }
    const nums = await page.$$eval('#printArea .pm-cw-num', n => n.map(x => Number(x.textContent)));
    const starts = [...new Set(want.placements.map(p => p.number))].sort((a, b) => a - b);
    eq(nums.slice().sort((a, b) => a - b), starts, 'the grid carries every clue number once');
    eq(await page.$$eval('#printArea .pm-cw-letter', l => l.length), 0, 'the puzzle shows no letters');
    eq(await page.$$eval('#printArea .pm-cw-cell', c => c.length), want.grid.flat().filter(Boolean).length, 'a square for every letter');
    await press(page, 'printKeyBtn');
    eq((await page.$$eval('#printArea .pm-cw-cell', c => c.map(x => (x.querySelector('.pm-cw-letter') || {}).textContent || ''))).join(''),
      want.grid.flat().filter(Boolean).join(''), 'the key fills every square with its letter');
    eq(await page.$$eval('#printArea .pm-clue-answer', a => a.length), want.placements.length, 'and puts the answer after each clue');
    await page.context().close();
  }

  // ---- bingo ----
  {
    const page = await open({ store: record({ mode: 'bingo', text: WATER.slice(0, 12).join('\n'), bingoCount: 6 }) });
    eq(await page.inputValue('#bingoCount'), '6', 'the stored count');
    await press(page, 'printPuzzleBtn');
    const cards = await page.$$eval('#printArea .pm-bingo-grid', g => g.map(x => [...x.children].map(c => c.textContent).join('|')));
    eq(cards.length, 6, 'six cards asked for, six printed');
    eq(new Set(cards).size, 6, 'each a different card');
    eq(await page.$$eval('#printArea .pk-sheet', s => s.length), 6, 'a page each');
    ok(cards.every(c => c.split('|').length === 9), 'twelve entries make 3 by 3 cards');
    eq(await page.textContent('#printPuzzleBtn'), 'Print cards', 'the button says cards');
    await press(page, 'printKeyBtn');
    eq(await page.$$eval('#printArea .pm-call-list li', l => l.length), 12, 'the caller\'s list has every entry');
    ok((await page.textContent('#printArea .pm-call-list')).includes('liquid water turning into water vapor (evaporation)'), 'the clue to read, the word on the card after it');
    await page.selectOption('#bingoField', 'definition'); await settle(page, 150);
    await press(page, 'printPuzzleBtn');
    ok((await page.textContent('#printArea .pm-bingo-grid')).includes('water'), 'with "the clue" the cards show the clues');
    await page.fill('#bingoCount', '40'); await page.press('#bingoCount', 'Tab'); await settle(page, 150);
    eq([await page.inputValue('#bingoCount'), (await stored(page)).bingoCount], ['12', 12], 'no more than twelve cards');
    await page.context().close();
  }

  // ---- the seed: same list and seed, same puzzle; New puzzle, another ----
  {
    const page = await open();
    await type(page, WATER.slice(0, 12));
    const first = await wsGrid(page, '#screenSheets');
    eq((await stored(page)).seed, null, 'no seed until New puzzle is pressed');
    await press(page, 'newBtn');
    const second = await wsGrid(page, '#screenSheets');
    const seed = (await stored(page)).seed;
    ok(second !== first && Number.isInteger(seed), 'New puzzle deals a different word search and stores its seed');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await wsGrid(page, '#screenSheets'), second, 'after a reload the same list and seed give the same puzzle');
    const fresh = await open();
    await type(fresh, WATER.slice(0, 12));
    await press(fresh, 'newBtn');
    eq([(await stored(fresh)).seed, await wsGrid(fresh, '#screenSheets')], [seed, second], 'and New puzzle steps the same way on another machine');
    await fresh.context().close();
    await press(page, 'tab-crossword');
    const cw1 = await page.$$eval('#screenSheets .pm-cw-grid > *', c => c.map(x => x.className).join(' '));
    await press(page, 'newBtn');
    const cw2 = await page.$$eval('#screenSheets .pm-cw-grid > *', c => c.map(x => x.className).join(' '));
    const said = await status(page);
    ok(cw2 !== cw1 || said.includes('only makes one crossword'), 'New puzzle changes the crossword, or says it cannot');
    await press(page, 'tab-bingo');
    const b1 = await page.textContent('#screenSheets .pm-bingo-grid');
    await press(page, 'newBtn');
    ok(await page.textContent('#screenSheets .pm-bingo-grid') !== b1, 'and the bingo cards');
    // a typed word stays text
    await page.fill('#titleInput', '<img src=x onerror="window.__x=1">');
    await type(page, WATER.slice(0, 9).concat(['<b>bold</b>: a tag typed as a word']));
    await press(page, 'printKeyBtn');
    eq(await page.evaluate(() => [document.querySelectorAll('#printArea img, #printArea b, #screenSheets img').length, window.__x || 0]), [0, 0], 'no markup from what was typed');
    ok((await page.textContent('#printArea')).includes('<b>bold</b>'), 'it is shown as typed');
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort()), ['pm:last'], 'the page stores pm:last and nothing else');
    await page.context().close();
  }

  // ---- 15 words: one portrait Letter page a sheet ----
  for (const mode of ['wordsearch', 'crossword', 'bingo']) {
    const page = await open({ store: record({ mode, title: 'The water cycle: vocabulary review', text: WATER.join('\n'), bingoCount: 3 }) });
    for (const [btn, want] of [['printPuzzleBtn', mode === 'bingo' ? 3 : 1], ['printKeyBtn', 1]]) {
      await press(page, btn);
      const pdf = await pdfOf(page);
      eq(pdfPages(pdf), want, `15 words, ${mode} ${btn === 'printKeyBtn' ? 'key' : 'puzzle'}: ${want} page${want === 1 ? '' : 's'} in the PDF`);
      eq(mediaBoxes(pdf), ['/MediaBox [0 0 612 792]'], `${mode}: portrait Letter`);
    }
    await page.context().close();
  }

  // ---- Ctrl+P with no button pressed prints the puzzle ----
  {
    const page = await open({ store: record({ mode: 'crossword', text: WATER.join('\n') }) });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq([await page.$$eval('#printArea .pm-cw', s => s.length), await page.$$eval('#printArea .pm-key', s => s.length)], [1, 0], 'Ctrl+P builds the puzzle, not the key');
    await page.context().close();
  }

  // ---- a11y, light and dark, in each mode ----
  for (const dark of [false, true]) {
    for (const mode of ['wordsearch', 'crossword', 'bingo']) {
      const page = await open({ dark, store: record({ mode, text: WATER.join('\n') }) });
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id + ': ' + x.nodes.length), [], `axe, ${dark ? 'dark' : 'light'}, ${mode}`);
      if (dark) {
        const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.screen-sheet')).backgroundColor);
        eq(bg, 'rgb(255, 255, 255)', 'dark: the sheet on screen is still white paper');
      }
      await page.context().close();
    }
  }
  {
    const page = await open();
    const v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], 'axe, the empty page');
    await page.context().close();
  }
} catch (e) {
  failed++;
  console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
