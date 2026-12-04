// smoke-factor-charts.mjs — the page of 101 Factor Trees & Number Charts (M25), driven in Chromium.
//
//   node Tools/factor-trees-charts/test/smoke-factor-charts.mjs   (npm run test:factor-trees-charts)
//
// Pins: the full tree of 84 shows "84 = 2² × 3 × 7" with four circled primes; "Build it" offers only 84's
// divisor pairs, splits 84 to 7 × 12, then 12 to 3 × 4, then 4 to 2 × 2, ending at the same line, with Undo;
// a bad number is refused with a reason; a prime is one circled leaf; GCF & LCM for 36 and 48 reads 12 and
// 144 with the shared primes marked "shared" and the check line; Step through the sieve takes ten steps and
// leaves 25 numbers uncrossed, all circled; Run all and Reset; the multiples of 7 highlight 14 cells; the
// multiplication chart highlights a row and a column by their header buttons and Hide the products blanks
// every cell; 15 × 15; the tabs follow the arrow keys; the one stored key, numkit:settings, comes back after
// a reload; each tab's print is its own sheet and one page in Chromium's PDF (the tree of 1,024 and the
// 15 × 15 chart too); Ctrl+P builds the sheet; at 360 px nothing is wider than the screen; axe finds
// nothing serious on any tab, light and dark. print() is stubbed.
//
// Port 8815. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8815;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/101-factor-trees-charts.html`;
const KEY = 'numkit:settings';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('numkit:settings') === null) localStorage.setItem('numkit:settings', settings);
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const text = (page, sel) => page.$eval(sel, n => n.textContent);
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
async function tree(page, n, mode) {
  await page.fill('#treeN', String(n));
  await page.check(mode === 'build' ? '#modeBuild' : '#modeShow');
  await page.click('#treeGo'); await settle(page, 50);
}
const pairsOffered = page => page.$$eval('#pairs button', bs => bs.map(b => b.textContent));
const primeLeaves = page => page.$$eval('#treeSvg g.t-prime text', ts => ts.map(t => t.textContent));
const uncrossed = page => page.$$eval('#hundredBody td', tds => tds.filter(td => !td.classList.contains('crossed')).map(td => Number(td.querySelector('.v').textContent)));

try {
  console.log('101 Factor Trees & Number Charts: tree, build, GCF/LCM, sieve, multiples, multiplication chart, print, a11y');

  {
    const page = await open();
    // ---- the full tree ----
    await tree(page, 84, 'show');
    eq(await text(page, '#treeLine'), '84 = 2² × 3 × 7', 'the full tree of 84 shows 84 = 2² × 3 × 7');
    eq((await primeLeaves(page)).sort(), ['2', '2', '3', '7'], 'four circled primes: 2, 2, 3, 7');
    eq(await page.$$eval('#treeSvg g.t-prime circle', c => c.length), 8, 'each prime has two rings (not colour alone)');
    eq(await text(page, '#treeSplits'), 'Splits: 84 = 2 × 42; 42 = 2 × 21; 21 = 3 × 7.', 'the splits as text');
    ok(await page.$eval('#pairBox', b => b.hidden) && await page.$eval('#buildBtns', b => b.hidden), 'Show mode offers no pairs');

    // ---- build it ----
    await tree(page, 84, 'build');
    eq(await text(page, '#treeLine'), '84 = ?', 'Build starts with 84 alone');
    eq(await pairsOffered(page), ['2 × 42', '3 × 28', '4 × 21', '6 × 14', '7 × 12'], 'only 84\'s true divisor pairs are offered (no 1 × 84)');
    await page.click('[data-pair="7x12"]'); await settle(page, 30);
    eq(await text(page, '#treeLine'), 'So far: 84 = 7 × 12', '84 → 7 × 12');
    eq(await pairsOffered(page), ['2 × 6', '3 × 4'], 'the next composite, 12, is picked with its pairs');
    eq(await page.evaluate(() => document.activeElement.getAttribute('data-pair')), '2x6', 'and the focus is on its first pair');
    await page.click('[data-pair="3x4"]'); await settle(page, 30);
    eq(await text(page, '#treeLine'), 'So far: 84 = 7 × 3 × 4', '12 → 3 × 4');
    await page.click('#undoBtn'); await settle(page, 30);
    eq(await text(page, '#treeLine'), 'So far: 84 = 7 × 12', 'Undo takes the split of 12 back');
    // reach 12 by its node, with the keyboard
    await page.focus('#treeSvg g.t-open[data-n="12"]'); await page.keyboard.press('Enter'); await settle(page, 30);
    eq(await pairsOffered(page), ['2 × 6', '3 × 4'], 'Enter on the 12 node opens its pairs');
    await page.click('[data-pair="3x4"]'); await settle(page, 30);
    await page.click('[data-pair="2x2"]'); await settle(page, 30);
    eq(await text(page, '#treeLine'), '84 = 2² × 3 × 7', '4 → 2 × 2 ends at the same line, 84 = 2² × 3 × 7');
    eq(await text(page, '#treeSplits'), 'Splits: 84 = 7 × 12; 12 = 3 × 4; 4 = 2 × 2.', 'the built splits as text');
    ok(await page.$eval('#pairBox', b => b.hidden), 'no pairs once every branch is prime');
    eq(await page.$$eval('#treeSvg [role="button"]', b => b.length), 0, 'and no node is a button any more');

    // ---- refusals and primes ----
    await tree(page, 10001, 'show');
    eq(await page.$eval('#treeNote', n => [n.textContent, n.classList.contains('error')]), ['Use a number from 2 to 10,000.', true], '10,001 is refused');
    await tree(page, '2.5', 'show');
    ok(await page.$eval('#treeNote', n => n.classList.contains('error')), '2.5 is refused');
    await tree(page, 97, 'build');
    eq([await text(page, '#treeLine'), await primeLeaves(page), await page.$eval('#pairBox', b => b.hidden)], ['97 is prime.', ['97'], true], '97 is one circled leaf, with nothing to split');
    await tree(page, '1,024', 'show');
    eq(await text(page, '#treeLine'), '1,024 = 2¹⁰', '1,024 = 2¹⁰');

    // ---- GCF and LCM ----
    await page.click('#tab-gcf'); await settle(page, 30);
    await page.fill('#gcfA', '36'); await page.fill('#gcfB', '48'); await page.click('#gcfGo'); await settle(page, 30);
    eq(await text(page, '#gcfAnswer'), 'GCF = 12 and LCM = 144', '36 and 48: GCF 12, LCM 144');
    eq(await page.$$eval('table.cmp thead th.shared', t => t.map(x => x.textContent)), ['2shared', '3shared'], 'both primes are marked shared in words');
    eq(await page.$$eval('table.cmp tbody tr', trs => trs.map(tr => [...tr.cells].map(c => c.textContent))), [
      ['36', '2²', '3²'], ['48', '2⁴', '3'],
      ['GCF: smallest powers of the shared primes', '2²', '3'], ['LCM: largest power of each prime in either number', '2⁴', '3²'],
    ], 'the lined-up columns');
    const lines = await page.$$eval('#gcfLines p', ps => ps.map(p => p.textContent));
    ok(lines[2].startsWith('GCF = 2² × 3 = 12') && lines[3].startsWith('LCM = 2⁴ × 3² = 144'), 'the GCF and LCM lines');
    eq(lines[4], 'Check: GCF × LCM = 12 × 144 = 1,728, and 36 × 48 = 1,728.', 'the check line');
    await page.fill('#gcfA', '12'); await page.fill('#gcfB', '18'); await page.press('#gcfB', 'Enter'); await settle(page, 30);
    eq(await text(page, '#gcfAnswer'), 'GCF = 6 and LCM = 36', '12 and 18: GCF 6, LCM 36');
    await page.fill('#gcfA', '10'); await page.fill('#gcfB', '21'); await page.press('#gcfB', 'Enter'); await settle(page, 30);
    ok((await page.$$eval('#gcfLines p', ps => ps.map(p => p.textContent)))[2].startsWith('GCF = 1'), '10 and 21: no shared prime, GCF 1');
    eq(await page.$$eval('table.cmp thead th.shared', t => t.length), 0, 'and no column is marked shared');
    await page.fill('#gcfA', '0'); await page.press('#gcfB', 'Enter'); await settle(page, 30);
    ok(await page.$eval('#gcfNote', n => n.classList.contains('error') && n.textContent.startsWith('First number:')), '0 is refused, naming the box');

    // ---- the sieve ----
    await page.click('#tab-hundred'); await settle(page, 30);
    eq((await uncrossed(page)).length, 100, 'the chart starts clean');
    let steps = 0;
    while (!(await page.$eval('#stepBtn', b => b.disabled)) && steps < 20) { await page.click('#stepBtn'); steps++; await settle(page, 10); if (steps === 5) eq((await uncrossed(page)).length, 34, 'after five steps (through the 3s) 34 are left'); }
    eq(steps, 10, 'the sieve to 100 takes ten steps');
    const left = await uncrossed(page);
    eq([left.length, left[0], left[1], left[2], left[24]], [25, 2, 3, 5, 97], 'Step through the sieve ends with 25 uncrossed: 2, 3, 5 … 97');
    eq(await page.$$eval('#hundredBody td.circled', t => t.length), 25, 'and all 25 are circled');
    ok((await text(page, '#sieveCount')).startsWith('25 primes up to 100: 2, 3, 5, 7, 11'), 'the count line names them');
    ok(await page.$eval('#hundredBody td:first-child', td => td.classList.contains('crossed') && td.textContent.includes('crossed out')), '1 is crossed out, said in words too');
    await page.click('#resetBtn'); await settle(page, 30);
    eq((await uncrossed(page)).length, 100, 'Reset clears it');
    await page.click('#runAllBtn'); await settle(page, 30);
    eq((await uncrossed(page)).length, 25, 'Run all goes to the end');
    await page.selectOption('#multSelect', '7'); await settle(page, 30);
    eq(await page.$$eval('#hundredBody td.mult', t => t.map(x => Number(x.querySelector('.v').textContent))), [7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 84, 91, 98], 'the multiples of 7: 14 cells, 7 … 98');
    ok((await text(page, '#multLine')).startsWith('Multiples of 7 up to 100 (14 numbers): 7, 14'), 'and the line says so');

    // ---- multiplication chart ----
    await page.click('#tab-mul'); await settle(page, 30);
    eq(await page.$$eval('#mulBody tr', r => r.length), 12, '12 rows');
    await page.click('[data-row="7"]'); await page.click('[data-col="8"]'); await settle(page, 30);
    eq(await page.$$eval('#mulBody td.hl', t => t.length), 23, 'row 7 and column 8 highlighted (23 cells)');
    eq(await page.$eval('#mulBody td.both', t => t.textContent), '56', 'where they meet: 56');
    eq(await text(page, '#mulLine'), 'Highlighted: row 7 and column 8. 7 × 8 = 56.', 'the text line');
    eq(await page.$eval('[data-row="7"]', b => b.getAttribute('aria-pressed')), 'true', 'the header button is pressed');
    await page.click('#hideBtn'); await settle(page, 30);
    eq(await page.$$eval('#mulBody td', t => t.filter(x => x.textContent !== '').length), 0, 'Hide the products blanks every cell');
    eq(await page.$eval('#hideBtn', b => [b.textContent, b.getAttribute('aria-pressed')]), ['Show the products', 'true'], 'the button becomes Show');
    await page.click('#hideBtn'); await settle(page, 30);
    eq(await page.$eval('#mulBody tr:nth-child(12) td:last-child', t => t.textContent), '144', 'Show puts them back');
    await page.selectOption('#mulSize', '15'); await settle(page, 30);
    eq([await page.$$eval('#mulBody tr', r => r.length), await page.$eval('#mulBody tr:nth-child(15) td:last-child', t => t.textContent)], [15, '225'], '15 × 15 ends at 225');

    // ---- tabs by keyboard ----
    await page.focus('#tab-mul'); await page.keyboard.press('ArrowRight'); await settle(page, 30);
    eq([await page.evaluate(() => document.activeElement.id), await page.$eval('#panel-tree', p => p.hidden)], ['tab-tree', false], 'ArrowRight from the last tab wraps to the first');
    await page.keyboard.press('End'); await settle(page, 30);
    eq(await page.evaluate(() => document.activeElement.id), 'tab-mul', 'End goes to the last tab');

    // ---- storage ----
    await page.click('#tab-hundred'); await settle(page, 30);
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), [KEY], 'the page stores one key');
    eq(JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY)), { tab: 'hundred', n: 1024, mode: 'show', a: 10, b: 21, size: 15, mult: 7 }, 'it holds the tab, the numbers and the chart choices');
    eq([await page.$eval('#tab-hundred', t => t.getAttribute('aria-selected')), await page.$eval('#multSelect', s => s.value), (await uncrossed(page)).length], ['true', '7', 100], 'after a reload: the tab and the highlight come back, the sieve starts over');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- print each tab ----
  const PRINTS = [
    { name: 'tree of 84', settings: { tab: 'tree', n: 84 }, want: '84 = 2² × 3 × 7' },
    { name: 'tree of 1,024', settings: { tab: 'tree', n: 1024 }, want: '1,024 = 2¹⁰' },
    { name: 'tree of 9,240', settings: { tab: 'tree', n: 9240 }, want: '9,240 = 2³ × 3 × 5 × 7 × 11' },
    { name: 'GCF and LCM', settings: { tab: 'gcf', a: 36, b: 48 }, want: 'GCF = 2² × 3 = 12' },
    { name: 'hundreds chart mid-sieve', settings: { tab: 'hundred', mult: 0 }, steps: 5, want: 'step 5 of 10' },
    { name: 'multiplication chart 12, full', settings: { tab: 'mul', size: 12 }, want: '144' },
    { name: 'multiplication chart 15, hidden', settings: { tab: 'mul', size: 15 }, hide: true, want: 'fill in the products' },
  ];
  for (const p of PRINTS) {
    const page = await open({ settings: p.settings });
    for (let i = 0; i < (p.steps || 0); i++) await page.click('#stepBtn');
    if (p.hide) await page.click('#hideBtn');
    await page.click('#printBtn'); await settle(page, 80);
    eq(await page.evaluate(() => window.__printCalls), 1, `${p.name}: Print prints`);
    const sheet = await page.$$eval('#printArea .fc-sheet', ss => ss.map(s => s.textContent));
    ok(sheet.length === 1 && sheet[0].includes(p.want), `${p.name}: one sheet, with "${p.want}"`);
    if (p.steps) eq(await page.$$eval('#printArea td.crossed', t => t.length), 66, `${p.name}: the sheet carries the sieve's state (66 crossed)`);
    if (p.hide) eq(await page.$$eval('#printArea table.mul td', t => t.filter(x => x.textContent).length), 0, `${p.name}: the products are blank on paper`);
    eq(pdfPages(await pdfOf(page)), 1, `${p.name}: Chromium's PDF is one page`);
    await page.context().close();
  }
  {
    const page = await open({ settings: { tab: 'gcf', a: 12, b: 18 } });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    ok((await page.$$eval('#printArea .fc-sheet', s => s.map(x => x.textContent)))[0].includes('GCF and LCM of 12 and 18'), 'Ctrl+P with no button pressed builds the tab\'s sheet');
    await page.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 760 });
    for (const tab of ['tree', 'gcf', 'hundred', 'mul']) {
      await page.click('#tab-' + tab); await settle(page, 30);
      eq(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `at 360 px nothing is wider than the screen (${tab})`);
    }
    await page.context().close();
  }

  // ---- axe: every tab, light and dark ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await page.check('#modeBuild'); await settle(page, 30);
    for (const tab of ['tree', 'gcf', 'hundred', 'mul']) {
      await page.click('#tab-' + tab); await settle(page, 30);
      if (tab === 'hundred') { for (let i = 0; i < 5; i++) await page.click('#stepBtn'); await page.selectOption('#multSelect', '4'); }
      if (tab === 'mul') { await page.click('[data-row="3"]'); }
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${tab}, ${dark ? 'dark' : 'light'})`);
    }
    eq(page.__errs, [], `no page errors (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
