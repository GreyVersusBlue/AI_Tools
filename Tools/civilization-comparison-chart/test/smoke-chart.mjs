// smoke-chart.mjs — the page of 096 Civilization Comparison Chart (H21), driven in Chromium.
//
//   node Tools/civilization-comparison-chart/test/smoke-chart.mjs   (npm run test:civ-chart)
//
// Pins: a first visit shows the filled key, all seven civilizations across and the six GRAPES categories
// down, with <th scope> headers and a keyboard-focusable scroll region; the blank view keeps the headers
// and empties the cells; the pick refuses to go under three and comes back after a reload, in the one
// ccc:settings key only; one category at a time reveals one civilization per "Reveal next" and per card
// button, "Hide all" hides them, and changing category starts hidden; the printed chart is blank or filled
// as chosen; Chromium's PDF is ONE landscape Letter page for 3 and 4 civilizations and TWO for 5 to 7,
// blank and filled; Ctrl+P with no button pressed prints the chart; axe finds nothing serious in any
// view, light and dark. print() is stubbed.
//
// Port 8809. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8809;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/096-civilization-comparison-chart.html`;
const ALL = ['sumer', 'egypt', 'indus', 'china', 'greece', 'rome', 'maya'];

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('ccc:settings') === null) localStorage.setItem('ccc:settings', settings);
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const table = page => page.evaluate(() => {
  const t = document.querySelector('#chartScroll table');
  return {
    cols: [...t.querySelectorAll('thead th[scope="col"]')].map(th => th.firstChild.textContent),
    rows: [...t.querySelectorAll('tbody th[scope="row"]')].map(th => th.firstChild.textContent),
    filled: [...t.querySelectorAll('tbody td')].filter(td => td.textContent.trim()).length,
    cells: t.querySelectorAll('tbody td').length,
  };
});
const sheet = page => page.evaluate(() => [...document.querySelectorAll('#printArea .ccc-sheet')].map(s => ({
  title: s.querySelector('h3').textContent,
  cols: [...s.querySelectorAll('thead th[scope="col"]')].slice(1).map(th => th.firstChild.textContent),
  filled: [...s.querySelectorAll('tbody td')].filter(td => td.textContent.trim()).length,
  cells: s.querySelectorAll('tbody td').length,
})));
async function press(page, id) { await page.click('#' + id); await settle(page, 100); }
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

try {
  console.log('096 Civilization Comparison Chart: views, pick, category reveal, prints, page counts, a11y');

  // ---- a first visit: the filled key ----
  {
    const page = await open();
    const t = await table(page);
    eq(t.cols, ['Category', 'Mesopotamia (Sumer)', 'Ancient Egypt', 'Indus Valley', 'Shang and Zhou China', 'Ancient Greece', 'Rome', 'Maya'], 'seven civilizations across, under a Category corner');
    eq(t.rows, ['Geography', 'Religion', 'Achievements', 'Politics', 'Economics', 'Social structure'], 'six GRAPES categories down, as row headers');
    eq([t.cells, t.filled], [42, 42], 'the filled key: 42 cells, all filled');
    eq(await page.$eval('#chartScroll', e => [e.tabIndex, e.getAttribute('role'), document.getElementById(e.getAttribute('aria-labelledby')).textContent]),
      [0, 'region', 'GRAPES chart: filled key'], 'the chart sits in a named region the keyboard can focus and scroll');
    ok(await page.$eval('#categoryCard', c => c.hidden), 'the category card is hidden');

    // ---- blank view ----
    await page.check('#viewBlank'); await settle(page, 50);
    const b = await table(page);
    eq([b.cols.length, b.rows.length, b.cells, b.filled], [8, 6, 42, 0], 'the blank view keeps both headers and empties every cell');

    // ---- the pick: never under three, kept after a reload ----
    for (const k of ['indus', 'china', 'greece', 'rome']) { await page.uncheck('#civ-' + k); await settle(page, 30); }
    eq((await table(page)).cols.slice(1), ['Mesopotamia (Sumer)', 'Ancient Egypt', 'Maya'], 'four unticked: three left, in chart order');
    await page.click('#civ-egypt'); await settle(page, 50);
    ok(await page.$eval('#civ-egypt', c => c.checked), 'unticking a third is refused: the box stays ticked');
    ok(/at least 3/.test(await page.$eval('#note', n => n.textContent)) && await page.$eval('#note', n => n.classList.contains('error')), 'with a message saying why');
    eq((await table(page)).cols.length, 4, 'and the chart still has three civilizations');
    await page.check('#printFilledRadio'); await settle(page, 30);
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([(await table(page)).cols.slice(1), await page.$eval('#viewBlank', r => r.checked), await page.$eval('#printFilledRadio', r => r.checked)],
      [['Mesopotamia (Sumer)', 'Ancient Egypt', 'Maya'], true, true], 'the pick, the view and the print choice come back after a reload');
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), ['ccc:settings'], 'the page stores one key, ccc:settings');
    await press(page, 'allBtn');
    eq((await table(page)).cols.length, 8, '"All seven" puts every civilization back');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- one category at a time ----
  {
    const page = await open({ settings: { view: 'category', category: 'religion', civs: ['sumer', 'egypt', 'greece', 'maya'] } });
    ok(await page.$eval('#tableCard', c => c.hidden) && !(await page.$eval('#categoryCard', c => c.hidden)), 'the category view replaces the table');
    const state = () => page.evaluate(() => ({
      title: document.querySelector('#catTitle').firstChild.textContent,
      shown: [...document.querySelectorAll('#catCards .cell')].map(p => p.closest('li').querySelector('h3').firstChild.textContent),
      cards: document.querySelectorAll('#catCards li').length,
      next: document.getElementById('revealBtn').disabled,
    }));
    eq(await state(), { title: 'Religion', shown: [], cards: 4, next: false }, 'Religion, four cards, all hidden');
    await press(page, 'revealBtn');
    eq((await state()).shown, ['Mesopotamia (Sumer)'], '"Reveal next" shows one civilization');
    ok(/ziggurat/.test(await page.$eval('#catCards', e => e.textContent)), 'the revealed cell is Sumer\'s religion');
    await page.click('#catCards li:nth-child(4) button'); await settle(page, 100);
    eq((await state()).shown, ['Mesopotamia (Sumer)', 'Maya'], 'a card\'s own button reveals that card');
    await press(page, 'revealBtn'); await press(page, 'revealBtn');
    const all = await state();
    eq([all.shown.length, all.next], [4, true], 'two more clicks reveal the rest, then "Reveal next" is off');
    await press(page, 'hideBtn');
    eq((await state()).shown, [], '"Hide all" hides every card');
    await press(page, 'revealBtn');
    await page.selectOption('#catSelect', 'economics'); await settle(page, 100);
    eq([(await state()).title, (await state()).shown], ['Economics', []], 'changing category starts hidden');
    await page.context().close();
  }

  // ---- prints: blank and filled, page counts in Chromium's PDF ----
  for (const n of [3, 4, 5, 6, 7]) {
    for (const print of ['blank', 'filled']) {
      const page = await open({ settings: { civs: ALL.slice(0, n), print } });
      await press(page, 'printBtn');
      const s = await sheet(page);
      const want = n <= 4 ? 1 : 2;
      eq([s.length, s.map(x => x.cols.length).reduce((a, b) => a + b, 0)], [want, n], `${n} ${print}: ${want} sheet(s) holding all ${n} civilizations`);
      ok(s.every(x => x.filled === (print === 'filled' ? x.cells : 0)), `${n} ${print}: cells ${print === 'filled' ? 'all filled' : 'all empty'}`);
      ok(s.every(x => /key/.test(x.title) === (print === 'filled')), `${n} ${print}: only the filled print says key`);
      eq(await page.evaluate(() => window.__printCalls), 1, `${n} ${print}: Print prints`);
      const pdf = await pdfOf(page);
      eq(pdfPages(pdf), want, `${n} ${print}: Chromium's PDF is ${want} page(s)`);
      eq(mediaBoxes(pdf), ['/MediaBox [0 0 792 612]'], `${n} ${print}: landscape Letter`);
      await page.context().close();
    }
  }
  {
    const page = await open({ settings: { civs: ALL.slice(0, 4) } });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq((await sheet(page)).length, 1, 'Ctrl+P with no button pressed builds the chart');
    await page.context().close();
  }

  // ---- axe in every view, light and dark ----
  for (const dark of [false, true]) {
    for (const view of ['filled', 'blank', 'category']) {
      const page = await open({ dark, settings: { view } });
      if (view === 'category') await press(page, 'revealBtn');
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${view}, ${dark ? 'dark' : 'light'})`);
      await page.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
