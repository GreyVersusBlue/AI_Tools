// smoke-hist-dot.mjs — Data Table → Chart Builder's histogram, frequency table, dot plot and the Q1 / Q3 /
// IQR / MAD cells of its stats strip (improvement list M16), on the running page:
//   - paste a column, choose Histogram, set width 3: the bars and the frequency table read 1, 3, 2, 1
//     (the value 9 on an edge in the last bin), the total row 7 and 100, and the note names the width;
//   - the worksheet option empties the counts and adds a Tally column;
//   - Dot plot: one dot per value, stacked; the table goes; the strip shows Q1 10.5, Q3 15, IQR 4.5,
//     MAD 2 for 12, 15, 9, 14, 15 and states its quartile method;
//   - a bad width (0) says so and draws the automatic width;
//   - the saved settings gain freqTable only once ticked; the share link round-trips the type, the
//     width, the start and the table; a junk width is dropped; an old link opens as before;
//   - chart text is 16 px or more at 1280 x 720, on the page and on the projector stage;
//   - axe finds nothing serious in light or dark; no sideways scroll at 360 px;
//   - Ctrl+P with the table is one landscape page (Chromium's PDF), and the chart sheet carries the table.
//
//   node Tools/data-chart-builder/test/smoke-hist-dot.mjs     (npm run test:chart-histogram)
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9060;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/038-data-chart-builder.html';
const KEY = 'data-chart-builder-settings';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function pdfPages(buf) {
  const s = buf.toString('latin1'), re = /(\d+) 0 obj\s*([\s\S]*?)endobj/g;
  let m, pages = 0;
  while ((m = re.exec(s))) if (/\/Type\s*\/Page[^s]/.test(m[2])) pages++;
  return pages;
}

const SPEC = 'Score\n2\n3\n3\n5\n7\n8\n9\n';
const FIVE = 'Score\n12\n15\n9\n14\n15\n';

const server = await serve(PORT);
const browser = await launch();
const problems = [];

async function open({ width = 1400, height = 1000, dark = false, url = URL_PAGE } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  await page.addInitScript((d) => { if (d) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); }, dark);
  await page.goto(url, { waitUntil: 'networkidle' });
  await settle(page, 200);
  return page;
}
const paste = async (page, text) => {
  await page.fill('#data-input', text);
  await page.dispatchEvent('#data-input', 'input');
  await page.waitForFunction(() => document.querySelectorAll('#stats-grid .stat-cell').length === 10);
  await settle(page, 300);
};
const type = async (page, t) => { await page.click(`label[for="type-${t}"]`); await settle(page, 400); };
const tick = async (page, id, on = true) => {
  if ((await page.isChecked('#' + id)) !== on) await page.click(`label[for="${id}"]`);
  await settle(page, 400);
};
const stats = page => page.evaluate(() => {
  const out = {};
  document.querySelectorAll('#stats-grid .stat-cell').forEach(c => { out[c.querySelector('.stat-label').textContent] = c.querySelector('.stat-num').textContent; });
  return out;
});
const bars = page => page.$$eval('#chart-stage svg rect.hist-bar', rs => rs.map(r => Number(r.getAttribute('data-count'))));
const freqRows = page => page.evaluate(() => {
  const t = document.querySelector('#freq-wrap table');
  if (!t || document.getElementById('freq-wrap').hidden) return null;
  const row = tr => [...tr.children].map(c => c.textContent);
  return { caption: t.caption.textContent, head: row(t.tHead.rows[0]), body: [...t.tBodies[0].rows].map(row), foot: row(t.tFoot.rows[0]) };
});
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const shareLink = async page => {
  await page.click('#shareBtn');
  await settle(page, 250);
  return page.evaluate(() => {
    let captured = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { captured = t; return Promise.resolve(); } } });
    document.querySelector('.share-sheet button[data-share="copy"]').click();
    return new Promise(r => setTimeout(() => { window.Share.close(); r(captured); }, 60));
  });
};

console.log('Data Table → Chart Builder — histogram, frequency table, dot plot, Q1/Q3/IQR/MAD');

/* ── 1. histogram, width 3 ─────────────────────────────────────────────── */
let page = await open();
await page.evaluate(k => localStorage.removeItem(k), KEY);
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 200);
await paste(page, SPEC);
ok(await page.isHidden('#hist-group'), 'on a bar chart the bin controls are hidden');
await type(page, 'hist');
ok(await page.isVisible('#hist-group'), 'Histogram shows the bin controls');
ok(await page.isVisible('#first-col-note') && (await page.textContent('#first-col-note')) === 'Uses the first checked column.', 'and says it uses the first checked column');
ok(await page.isHidden('#category-col-group') && await page.isHidden('#y-axis-label-group') && await page.isHidden('#sort-row'), 'category, y-axis label and sort are hidden for a histogram');
eq(await bars(page), [3, 4], 'automatic width 5 from 0: [0,5) 3, [5,10) 4');
ok(/Width 5 \(automatic\), starting at 0 \(automatic\): 2 bins/.test(await page.textContent('#bin-note')), 'the note says the automatic width and start: ' + await page.textContent('#bin-note'));
await page.fill('#bin-width', '3');
await page.dispatchEvent('#bin-width', 'input');
await settle(page, 400);
eq(await bars(page), [1, 3, 2, 1], 'width 3: [0,3) 1, [3,6) 3, [6,9) 2, [9,12) 1');
ok(/^Width 3, starting at 0 \(automatic\): 4 bins\. Each bin holds its lower edge, not its upper one\.$/.test(await page.textContent('#bin-note')), 'the note: ' + await page.textContent('#bin-note'));
eq(await freqRows(page), null, 'no frequency table until it is ticked');
await tick(page, 'show-freq');
eq(await freqRows(page), {
  caption: 'Frequency table', head: ['Interval', 'Frequency', 'Relative frequency (%)'],
  body: [['0 ≤ x < 3', '1', '14.3'], ['3 ≤ x < 6', '3', '42.9'], ['6 ≤ x < 9', '2', '28.6'], ['9 ≤ x < 12', '1', '14.3']],
  foot: ['Total', '7', '100'],
}, 'the frequency table, the 9 in the last interval');
eq(await page.textContent('#freq-wrap .freq-note'), 'The percents are rounded, so the rows add to 100.1, not exactly 100.', 'a note when the rounded percents do not add to 100');
const desc = await page.textContent('#chart-stage svg desc');
ok(desc.startsWith('Histogram of 7 values in 4 bins: 0 to 3: 1, 3 to 6: 3, 6 to 9: 2, 9 to 12: 1.'), 'the chart\'s desc names every bin');
ok((await page.textContent('#chart-announce')).includes('Histogram of 7 values'), 'the live region reads it out');
const s1 = await stats(page);
eq([s1.n, s1.Median, s1.Q1, s1.Q3, s1.IQR, s1.MAD], ['7', '5', '3', '8', '5', '2.33'], 'stats: median 5, Q1 3, Q3 8, IQR 5, MAD 16.29/7 = 2.33');
eq(Object.keys(s1), ['n', 'Min', 'Max', 'Mean', 'Median', 'Q1', 'Q3', 'IQR', 'MAD', 'Std Dev (population)'], 'the strip\'s cells, Q1 to MAD after Median');
ok(/medians of the lower and upper halves, leaving out the middle value/.test(await page.textContent('#stats-method')) && await page.isVisible('#stats-method'), 'the quartile method is stated under the strip');
eq(await saved(page), { hasHeaders: true, chartType: 'hist', showValues: true, freqTable: true }, 'saved settings: the type and freqTable');

/* the worksheet option */
await tick(page, 'freq-blank');
const blank = await freqRows(page);
eq(blank && blank.head, ['Interval', 'Tally', 'Frequency', 'Relative frequency (%)'], 'worksheet: a Tally column');
ok(blank && blank.body.every(r => r[1] === '' && r[2] === '' && r[3] === ''), 'worksheet: the counts are blank');
ok(blank && blank.body[0][0] === '0 ≤ x < 3', 'worksheet: the intervals stay');
await tick(page, 'freq-blank', false);

/* a start above the minimum, and a width the bins cannot take */
await page.fill('#bin-start', '4');
await page.dispatchEvent('#bin-start', 'input');
await settle(page, 400);
eq(await bars(page), [3, 1, 3], 'start 4 is moved down to 1: [1,4) 3, [4,7) 1, [7,10) 3');
ok(/moved down from 4 so every value is counted/.test(await page.textContent('#bin-note')), 'and the note says it moved');
await page.fill('#bin-start', '');
await page.fill('#bin-width', '0');
await page.dispatchEvent('#bin-width', 'input');
await settle(page, 400);
ok(/above 0\. Drawn with the automatic width\./.test(await page.textContent('#bin-note')), 'width 0 is refused in the note');
eq(await bars(page), [3, 4], 'and the automatic width is drawn');
await page.fill('#bin-width', '3');
await page.dispatchEvent('#bin-width', 'input');
await settle(page, 400);

/* ── 2. text size at 1280 x 720 (page and stage) ───────────────────────── */
async function smallestText(p) {
  return p.evaluate(() => {
    const svg = document.querySelector('#chart-stage svg');
    const k = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    const kh = svg.getBoundingClientRect().height / svg.viewBox.baseVal.height;
    const scale = Math.min(k, kh);
    let min = Infinity;
    svg.querySelectorAll('text').forEach(t => { min = Math.min(min, parseFloat(t.getAttribute('font-size')) * scale); });
    return Math.round(min * 10) / 10;
  });
}
await page.setViewportSize({ width: 1280, height: 720 });
await settle(page, 300);
const histPx = await smallestText(page);
ok(histPx >= 16, 'histogram text at 1280 x 720 is 16 px or more: ' + histPx);
await page.click('#fullscreenBtn');
await settle(page, 700);
const stageHist = await smallestText(page);
const stageBox = await page.evaluate(() => { const r = document.querySelector('#chart-stage svg').getBoundingClientRect(); const t = document.querySelector('#freq-wrap').getBoundingClientRect(); return { h: Math.round(r.height), tableLeft: Math.round(t.left), chartRight: Math.round(r.right), bottom: Math.round(document.querySelector('#stats-grid').getBoundingClientRect().bottom) }; });
ok(stageHist >= 16 && stageBox.h >= 300, 'on the projector stage with the table, the histogram is 300 px tall or more and its text 16 px or more: ' + JSON.stringify(stageBox) + ' ' + stageHist);
ok(stageBox.tableLeft >= stageBox.chartRight - 2, 'and the table stands beside the chart, not under it');
ok(stageBox.bottom <= 720, 'and the strip is on the screen: ' + stageBox.bottom);
await page.click('#fullscreenBtn');
await settle(page, 400);
const tablePx = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#freq-wrap td')).fontSize));
ok(tablePx >= 16, 'the frequency table\'s text is 16 px or more: ' + tablePx);

/* ── 3. print: one landscape page with the table; the sheet carries it ─── */
await page.emulateMedia({ media: 'print' });
const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
await page.emulateMedia({ media: 'screen' });
eq(pdfPages(pdf), 1, 'Ctrl+P with the frequency table is one page');
const WIDE = 'Score\n' + Array.from({ length: 60 }, (_, i) => (i * 7) % 120).join('\n');
await paste(page, WIDE);
await page.fill('#bin-width', '10');
await page.dispatchEvent('#bin-width', 'input');
await settle(page, 400);
eq((await freqRows(page)).body.length, 12, '60 values, width 10: 12 rows');
await page.emulateMedia({ media: 'print' });
eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true })), 1, 'with 12 bins, the table beside the chart, still one page');
await page.emulateMedia({ media: 'screen' });
await paste(page, SPEC);
await page.fill('#bin-width', '3');
await page.dispatchEvent('#bin-width', 'input');
await settle(page, 400);
await page.setViewportSize({ width: 1400, height: 1000 });
await page.click('#sheet-add');
await settle(page, 200);
await page.click('#sheet-preview');
await settle(page, 600);
ok(await page.evaluate(() => !!document.querySelector('#chartSheet .sheet-chart .freq-table')), 'the chart sheet carries the frequency table under the histogram');
await page.keyboard.press('Escape');
await settle(page, 300);

/* ── 4. share round trip ───────────────────────────────────────────────── */
const link = await shareLink(page);
const payload = await page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('chart')), link);
eq([payload.chartType, payload.binWidth, payload.binStart, payload.freqTable, payload.freqBlank], ['hist', 3, undefined, true, undefined], 'the link carries hist, width 3, no start, the table');
async function openPayload(p) {
  const url = await page.evaluate(([x, base]) => window.StateLink.buildShareUrl('chart', x, { base }), [p, URL_PAGE]);
  const other = await open({ url });
  await other.waitForFunction(() => document.querySelectorAll('#stats-grid .stat-cell').length === 10);
  await settle(other, 300);
  return other;
}
let other = await openPayload(Object.assign({}, payload, { binStart: 0 }));
ok(await other.isChecked('#type-hist'), 'the link opens on Histogram');
eq([await other.inputValue('#bin-width'), await other.inputValue('#bin-start')], ['3', '0'], 'with width 3 and start 0');
eq(await bars(other), [1, 3, 2, 1], 'drawn the same');
ok((await freqRows(other)) && (await freqRows(other)).foot[1] === '7', 'with the frequency table');
eq(await saved(other), null, 'opening a link saves no settings');
await other.context().close();
other = await openPayload(Object.assign({}, payload, { binWidth: -2, binStart: 'x', chartType: 'dot' }));
eq([await other.inputValue('#bin-width'), await other.inputValue('#bin-start')], ['', ''], 'a junk width and start are dropped');
ok(await other.isChecked('#type-dot'), 'a dot link opens on Dot plot');
await other.context().close();
const old = Object.assign({}, payload); ['binWidth', 'binStart', 'freqTable', 'freqBlank'].forEach(k => delete old[k]); old.chartType = 'bar';
other = await openPayload(old);
ok(await other.isChecked('#type-bar') && !(await other.isChecked('#show-freq')) && (await other.inputValue('#bin-width')) === '', 'a link without the new fields opens as before');
await other.context().close();

/* ── 5. dot plot, and the spec's MAD set ───────────────────────────────── */
await paste(page, FIVE);
await type(page, 'dot');
ok(await page.isHidden('#hist-group'), 'Dot plot hides the bin controls');
eq(await freqRows(page), null, 'and the frequency table');
const dots = await page.$$eval('#chart-stage svg circle.dot', cs => cs.map(c => c.getAttribute('data-value')));
eq(dots, ['9', '12', '14', '15', '15'], 'one dot per value, the two 15s stacked');
const cy15 = await page.$$eval('#chart-stage svg circle.dot[data-value="15"]', cs => cs.map(c => Number(c.getAttribute('cy'))));
ok(cy15.length === 2 && cy15[1] < cy15[0], 'the second 15 sits above the first');
const s2 = await stats(page);
eq([s2.Mean, s2.Q1, s2.Median, s2.Q3, s2.IQR, s2.MAD], ['13', '10.5', '14', '15', '4.5', '2'], 'stats: mean 13, Q1 10.5, Q3 15, IQR 4.5, MAD 2');
await page.setViewportSize({ width: 1280, height: 720 });
await settle(page, 300);
const dotText = await smallestText(page);
ok(dotText >= 16, 'dot plot text at 1280 x 720 is 16 px or more: ' + dotText);
await page.click('#fullscreenBtn');
await settle(page, 600);
const stagePx = await smallestText(page);
ok(stagePx >= 16, 'on the projector stage too: ' + stagePx);
await page.click('#fullscreenBtn');
await settle(page, 400);
await page.setViewportSize({ width: 1400, height: 1000 });

/* the box plot reads the moved quartiles: its desc is what it was */
await type(page, 'box');
ok((await page.textContent('#chart-stage svg desc')).includes('median 14, middle half 10.5 to 15, range 9 to 15'), 'the box plot still uses the same quartiles');

/* ── 6. axe in both themes; 360 px ─────────────────────────────────────── */
await type(page, 'hist');
await tick(page, 'show-freq');
let bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe light: nothing serious with the histogram and its table ' + JSON.stringify(bad));
await page.context().close();
page = await open({ dark: true });
await paste(page, SPEC);
await type(page, 'hist');
await tick(page, 'show-freq');
ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark'), 'dark theme is on');
bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe dark: nothing serious ' + JSON.stringify(bad));
await type(page, 'dot');
bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe dark, dot plot: nothing serious ' + JSON.stringify(bad));
await page.context().close();
page = await open({ width: 360, height: 780 });
await paste(page, SPEC);
await type(page, 'hist');
await tick(page, 'show-freq');
const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok(sideways <= 0, 'no sideways scroll at 360 px with the histogram and its table: ' + sideways + ' px over');
const rows = await page.evaluate(() => { const ys = new Set(); document.querySelectorAll('#stats-grid .stat-cell').forEach(c => ys.add(Math.round(c.getBoundingClientRect().top))); return ys.size; });
ok(rows >= 2, 'the stats strip wraps at 360 px: ' + rows + ' rows');
await page.context().close();

ok(problems.length === 0, 'no page errors: ' + problems.join(' | '));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
