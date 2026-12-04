// smoke-percent-bar-grid.mjs — the page of 100 Percent Bar & Grid (M24), driven in Chromium.
//
//   node Tools/percent-bar-grid/test/smoke-percent-bar-grid.mjs   (npm run test:percent-bar-grid)
//
// Pins: typing 35 and 80 on "Percent of" writes "35% of 80 = 28" and shades 35 cells, the first 35 in
// reading order, with the part bracket "part = 28"; 12.5 shades 12 cells and half of the 13th; 120 draws
// a second grid with 20; an arrow key on the slider moves the percent by 1 (by 0.5 with the box
// ticked); Dollars and cents writes $; "Percent change" 60 → 75 is +25%, 80 → 60 is −25%, 30 → 40
// says "about" once, an old amount of 0 is refused, and two bars are drawn; "Discount" shows the amount
// off and the sale price and hatches the off segment, and refuses more than 100%; "Tax and tip" shows
// the extra and the total; a bad number is refused with a reason and the last good result stays; the
// tabs move with the arrow keys; the numbers come back after a reload from pbg:settings, which holds
// only the tab, the numbers and the ticks; Print this view and Print 6 blank grids each fill
// #printArea and Chromium's PDF is 1 page for each; Ctrl+P builds this view; at 360 px nothing is
// wider than the screen; no console errors; axe finds nothing serious on any tab, light and dark.
// print() is stubbed.
//
// Port 8814. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8814;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/100-percent-bar-grid.html`;
const M = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
const errors = [];

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('pbg:settings') === null) localStorage.setItem('pbg:settings', settings);
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
const typeIn = async (page, sel, v) => { await page.fill(sel, String(v)); await settle(page, 30); };
const eqLine = page => page.$eval('#eqLine', n => n.textContent);
const eqWork = page => page.$eval('#eqWork', n => n.textContent);
const inputNote = page => page.$eval('#inputNote', n => [n.textContent, n.classList.contains('error')]);
const shaded = page => page.$$eval('#grids svg', svgs => svgs.map(s => ({
  full: s.querySelectorAll('.g-on').length,
  part: [...s.querySelectorAll('.g-part')].map(r => Number(r.getAttribute('width')) / 30),
  cells: [...s.querySelectorAll('.g-on')].map(r => Number(r.dataset.cell)),
})));
const barTexts = page => page.$$eval('#bar text', ts => ts.map(t => t.textContent));
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

try {
  console.log('100 Percent Bar & Grid: four tabs, grid, bar, slider, storage, print, a11y');

  // ---- Percent of ----
  let page = await open();
  await typeIn(page, '#pctNum', 35); await typeIn(page, '#wholeInput', 80);
  eq(await eqLine(page), '35% of 80 = 28', 'percent of: the equation line');
  eq(await eqWork(page), '0.35 × 80 = 28', '... and the work');
  let g = await shaded(page);
  eq([g.length, g[0].full, g[0].part], [1, 35, []], '35 cells shaded on one grid, no partial');
  eq(g[0].cells, Array.from({ length: 35 }, (_, i) => i), '... the first 35 in reading order');
  ok((await barTexts(page)).includes('part = 28'), 'the bar\'s bracket reads part = 28');
  eq(await page.$eval('#grids svg title', t => t.textContent), '35 of 100 squares shaded.', 'the grid says what it shows');
  await page.waitForFunction(() => document.getElementById('live').textContent === '35% of 80 is 28.', null, { timeout: 2000 }).catch(() => {});
  eq(await page.$eval('#live', n => [n.textContent, n.getAttribute('aria-live')]), ['35% of 80 is 28.', 'polite'], 'the result is in a polite live region');

  await typeIn(page, '#pctNum', 12.5);
  g = await shaded(page);
  eq([g[0].full, g[0].part], [12, [0.5]], '12.5%: 12 cells and half of the 13th');
  eq(await eqLine(page), '12.5% of 80 = 10', '12.5% of 80 = 10');
  await typeIn(page, '#pctNum', 120);
  g = await shaded(page);
  eq(g.map(x => x.full), [100, 20], '120%: a full grid and 20 on a second');
  eq(await eqLine(page), '120% of 80 = 96', '120% of 80 = 96');
  ok((await barTexts(page)).includes('120%'), 'the bar is extended to 120%');

  // the slider
  await typeIn(page, '#pctNum', 35);
  await page.focus('#pctRange'); await page.keyboard.press('ArrowRight'); await settle(page, 40);
  eq([await page.$eval('#pctNum', n => n.value), await eqLine(page)], ['36', '36% of 80 = 28.8'], 'an arrow on the slider moves by 1');
  await page.check('#halfBox'); await settle(page, 30);
  await page.focus('#pctRange'); await page.keyboard.press('ArrowRight'); await settle(page, 40);
  eq(await page.$eval('#pctNum', n => n.value), '36.5', 'with Steps of 0.5 ticked it moves by 0.5');
  await page.uncheck('#halfBox'); await settle(page, 30);

  // rounding and money
  await typeIn(page, '#pctNum', 12.5); await typeIn(page, '#wholeInput', 7);
  eq(await eqLine(page), '12.5% of 7 ≈ 0.88', 'a rounded part is marked ≈');
  ok(/rounded to the nearest hundredth/.test(await eqWork(page)), '... and the work says how');
  await page.check('#moneyBox'); await settle(page, 30);
  await typeIn(page, '#pctNum', 15); await typeIn(page, '#wholeInput', '24.00');
  eq(await eqLine(page), '15% of $24.00 = $3.60', 'dollars and cents: 15% of $24.00 = $3.60');

  // refusals
  await typeIn(page, '#pctNum', 301);
  let n = await inputNote(page);
  ok(n[1] && /0 to 300/.test(n[0]), 'over 300% is refused with a reason: ' + n[0]);
  eq(await eqLine(page), '15% of $24.00 = $3.60', '... and the last good result stays');
  await typeIn(page, '#wholeInput', '12.345');
  n = await inputNote(page);
  ok(n[1] && /two decimal places/.test(n[0]), 'a third decimal place is refused: ' + n[0]);
  await typeIn(page, '#wholeInput', '24'); await typeIn(page, '#pctNum', 15);
  eq((await inputNote(page))[0], '', 'a good number clears the note');

  // ---- tabs by keyboard ----
  await page.focus('#tab-of'); await page.keyboard.press('ArrowRight'); await settle(page, 40);
  eq(await page.evaluate(() => [document.activeElement.id, document.querySelector('[aria-selected="true"]').id, document.getElementById('panel').getAttribute('aria-labelledby')]),
    ['tab-change', 'tab-change', 'tab-change'], 'ArrowRight moves to Percent change and selects it');
  ok(await page.$eval('#pctField', f => f.hidden) && !(await page.$eval('#oldField', f => f.hidden)), 'Percent change shows old and new, not the percent');

  // ---- Percent change ----
  await page.uncheck('#moneyBox'); await settle(page, 30);
  await typeIn(page, '#oldInput', 60); await typeIn(page, '#newInput', 75);
  eq(await eqLine(page), 'From 60 to 75: +25% (a 25% increase)', 'change 60 → 75');
  eq(await page.$$eval('#bar .b-frame', r => r.length), 2, 'two bars on one scale');
  ok((await barTexts(page)).includes('old = 60') && (await barTexts(page)).includes('new = 75'), 'the bars are labelled old and new');
  await typeIn(page, '#oldInput', 80); await typeIn(page, '#newInput', 60);
  eq(await eqLine(page), `From 80 to 60: ${M}25% (a 25% decrease)`, 'change 80 → 60');
  eq((await shaded(page))[0].full, 25, 'the grid shades the 25% change');
  await typeIn(page, '#oldInput', 30); await typeIn(page, '#newInput', 40);
  const line = await eqLine(page);
  eq(line, 'From 30 to 40: about +33.3% (a 33.3% increase)', 'change 30 → 40 says 33.3%');
  eq((line.match(/about/g) || []).length, 1, '... with "about" once');
  await typeIn(page, '#oldInput', 0);
  n = await inputNote(page);
  ok(n[1] && /more than 0/.test(n[0]), 'an old amount of 0 is refused: ' + n[0]);
  await typeIn(page, '#oldInput', 30);

  // ---- Discount ----
  await page.click('#tab-discount'); await settle(page, 40);
  eq(await page.$eval('#pctRange', r => r.max), '100', 'the discount slider stops at 100');
  await typeIn(page, '#priceInput', 40); await typeIn(page, '#pctNum', 25);
  eq(await eqLine(page), '25% off $40.00: $10.00 off, sale price $30.00', 'discount: both amounts');
  let bt = await barTexts(page);
  ok(bt.includes('off = $10.00') && bt.includes('sale price = $30.00'), 'the bar brackets the amount off and the sale price');
  ok(await page.$eval('#bar .b-on', r => /pbg-b-off/.test(r.getAttribute('fill'))), 'the off segment is hatched');
  await typeIn(page, '#pctNum', 120);
  n = await inputNote(page);
  ok(n[1] && /at most 100%/.test(n[0]), 'a discount over 100% is refused: ' + n[0]);
  await typeIn(page, '#priceInput', '19.99'); await typeIn(page, '#pctNum', 15);
  eq(await eqLine(page), '15% off $19.99: about $3.00 off, sale price $16.99', 'a rounded discount says about');
  ok((await barTexts(page)).includes('off \u2248 $3.00'), '... and its bracket says ≈');
  await typeIn(page, '#priceInput', 40); await typeIn(page, '#pctNum', 25);

  // ---- Tax and tip ----
  await page.click('#tab-extra'); await settle(page, 40);
  await typeIn(page, '#priceInput', '20.00'); await typeIn(page, '#pctNum', 8);
  eq(await eqLine(page), '$20.00 plus 8%: $1.60 extra, total $21.60', 'tax: the extra and the total');
  bt = await barTexts(page);
  ok(bt.includes('+ $1.60') && bt.includes('$21.60') && bt.includes('108%'), 'the bar is extended to 108% with the total marked');
  eq((await shaded(page))[0].full, 8, 'the grid shades 8%');

  // ---- storage ----
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pbg:settings')));
  eq(Object.keys(stored).sort(), ['half', 'money', 'now', 'old', 'pct', 'price', 'tab', 'whole'], 'pbg:settings holds only the tab, the numbers and the ticks');
  eq([stored.tab, stored.price, stored.pct.extra, stored.pct.discount], ['extra', 2000, 80, 250], '... in cents and tenths');
  eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), ['pbg:settings'], 'no other key is written');
  await page.reload({ waitUntil: 'load' }); await settle(page, 150);
  eq([await page.$eval('[aria-selected="true"]', b => b.id), await eqLine(page)], ['tab-extra', '$20.00 plus 8%: $1.60 extra, total $21.60'], 'a reload brings the tab and the numbers back');

  // ---- print ----
  await page.click('#printBtn'); await settle(page, 60);
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print this view prints');
  const sheet = await page.$eval('#printArea', a => ({ eq: a.querySelector('.pbg-eq')?.textContent, grids: a.querySelectorAll('.pbg-grids svg').length, bar: a.querySelectorAll('svg.pbg-bar').length }));
  eq(sheet, { eq: '$20.00 plus 8%: $1.60 extra, total $21.60', grids: 1, bar: 1 }, 'the sheet has the equation, the grid and the bar');
  eq(pdfPages(await pdfOf(page)), 1, 'this view is 1 page in Chromium\'s PDF');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.click('#printBlankBtn'); await settle(page, 60);
  eq(await page.$$eval('#printArea .pbg-blank svg .g-on', s => s.length), 0, 'the blank grids have nothing shaded');
  eq(await page.$$eval('#printArea .pbg-blank figure', f => f.length), 6, 'six blank grids');
  eq(pdfPages(await pdfOf(page)), 1, 'six blank grids are 1 page in Chromium\'s PDF');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.click('#tab-of'); await typeIn(page, '#pctNum', 250);
  await page.evaluate(() => { document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint')); });
  eq(await page.$$eval('#printArea .pbg-grids svg', s => s.length), 3, 'Ctrl+P builds this view (250%: three grids)');
  eq(pdfPages(await pdfOf(page)), 1, '250% is still 1 page');
  await page.close();

  // ---- 360 px ----
  page = await open({ width: 360, height: 760 });
  for (const t of ['of', 'change', 'discount', 'extra']) {
    await page.click('#tab-' + t); await settle(page, 40);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    ok(w <= 360, `360 px, ${t}: nothing wider than the screen (scrollWidth ${w})`);
  }
  await page.close();

  // ---- axe, every tab, light and dark ----
  for (const dark of [false, true]) {
    page = await open({ dark });
    for (const t of ['of', 'change', 'discount', 'extra']) {
      await page.click('#tab-' + t); await settle(page, 60);
      const v = await a11yScan(page);
      ok(v.length === 0, `axe, ${dark ? 'dark' : 'light'}, ${t}: ` + v.map(x => x.id + ' (' + x.count + ' ' + x.nodes.join(';') + ')').join(', '));
    }
    await page.close();
  }

  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close(); server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
