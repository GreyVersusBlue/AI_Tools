// smoke-stats.mjs — Data Table → Chart Builder's statistics grid: population or sample standard deviation.
//
//   node Tools/data-chart-builder/test/smoke-stats.mjs     (npm run test:chart-stats)
//
// The stats under the chart used to divide by n under a bare "Std Dev" label. Now a "Standard
// deviation" choice beside them picks Population (divide by n, the default, so the old numbers do
// not move) or Sample (divide by n - 1), and the cell names which. This checks on the running page:
//   - 2,4,4,4,5,5,7,9 shows 2 as population and 2.14 as sample; n, min, max, mean, median unchanged;
//     since M16 the strip also holds Q1 4, Q3 6, IQR 2 and MAD 1.5 after the median (10 cells, was 6);
//   - one value in sample mode shows a dash, not NaN or 0;
//   - the saved settings gain stdevMode only when sample is picked, and a reload keeps it;
//   - a share link carries stdevMode only in sample mode, opens in sample, and a link without the
//     field (every link made before this) or with a junk value opens as population;
//   - the choice is out of the printed page; axe finds nothing serious with it on screen.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8793;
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

const DATA = 'Item\tValue\nA\t2\nB\t4\nC\t4\nD\t4\nE\t5\nF\t5\nG\t7\nH\t9\n';
const ONE = 'Item\tValue\nA\t3\n';

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });

/* The grid as { label: number text }, once it holds numbers. */
const stats = (p = page) => p.evaluate(() => {
  const g = document.getElementById('stats-grid');
  const out = {};
  g.querySelectorAll('.stat-cell').forEach(c => {
    out[c.querySelector('.stat-label').textContent] = c.querySelector('.stat-num').textContent;
  });
  return out;
});
const paste = async (text, p = page) => {
  await p.fill('#data-input', text);
  await p.dispatchEvent('#data-input', 'input');
  await p.waitForFunction(() => document.querySelectorAll('#stats-grid .stat-cell').length === 10);
  await settle(p, 300);
};
const pick = async (id, p = page) => { await p.check('#' + id); await settle(p, 400); };
const saved = (p = page) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const shareLink = async (p = page) => {
  await p.click('#shareBtn');
  await settle(p, 250);
  return p.evaluate(() => {
    let captured = null;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (t) => { captured = t; return Promise.resolve(); } },
    });
    document.querySelector('.share-sheet button[data-share="copy"]').click();
    return new Promise(r => setTimeout(() => { window.Share.close(); r(captured); }, 60));
  });
};
const decode = (url) => page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('chart')), url);

console.log('Data Table → Chart Builder — population or sample standard deviation');

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await page.evaluate(k => localStorage.removeItem(k), KEY);
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);

/* ── 1. the default is population, and the numbers are the old ones ─────── */
ok(await page.evaluate(() => getComputedStyle(document.getElementById('stdev-mode')).display === 'none'),
  'with no data the choice is not shown');
await paste(DATA);
ok(await page.isVisible('#stdev-mode'), 'with data the choice is shown beside the stats');
eq(await page.textContent('#stdev-mode legend'), 'Standard deviation', 'its legend');
ok(await page.isChecked('#stdev-pop'), 'Population is picked by default');
eq(await stats(), { n: '8', Min: '2', Max: '9', Mean: '5', Median: '4.5', Q1: '4', Q3: '6', IQR: '2', MAD: '1.5', 'Std Dev (population)': '2' },
  'population: 2, and the cell says population');

/* ── 2. sample divides by n - 1 ────────────────────────────────────────── */
await pick('stdev-sample');
eq(await stats(), { n: '8', Min: '2', Max: '9', Mean: '5', Median: '4.5', Q1: '4', Q3: '6', IQR: '2', MAD: '1.5', 'Std Dev (sample)': '2.14' },
  'sample: 2.14, and the other cells do not move');
eq(await saved(), { hasHeaders: true, chartType: 'bar', showValues: true, stdevMode: 'sample' },
  'the saved settings gain stdevMode: sample');

/* ── 3. one value: sample is undefined, so a dash ──────────────────────── */
await paste(ONE);
eq((await stats())['Std Dev (sample)'], '—', 'n = 1 in sample mode shows a dash');
await pick('stdev-pop');
eq((await stats())['Std Dev (population)'], '0', 'n = 1 in population mode shows 0');
eq(await saved(), { hasHeaders: true, chartType: 'bar', showValues: true },
  'back on population, the saved settings are exactly the old three fields');

/* ── 4. a reload keeps sample ──────────────────────────────────────────── */
await pick('stdev-sample');
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
ok(await page.isChecked('#stdev-sample'), 'after a reload Sample is still picked');
await paste(DATA);
eq((await stats())['Std Dev (sample)'], '2.14', 'and the grid draws in sample mode');

/* ── 5. the share link carries it only in sample mode ──────────────────── */
const sampleUrl = await shareLink();
ok(sampleUrl && sampleUrl.indexOf('chart=') !== -1, 'the Copy link row produces a ?chart= link');
const samplePayload = await decode(sampleUrl);
eq(samplePayload && samplePayload.stdevMode, 'sample', 'a sample-mode link carries stdevMode: sample');
await pick('stdev-pop');
const popPayload = await decode(await shareLink());
ok(popPayload && !('stdevMode' in popPayload), 'a population link carries no stdevMode field');

/* A fresh browser with nothing saved, so the link alone decides. */
async function openLink(payload, label) {
  const ctx = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  const url = await page.evaluate(([p, base]) => window.StateLink.buildShareUrl('chart', p, { base }), [payload, URL_PAGE]);
  await ctx.goto(url, { waitUntil: 'networkidle' });
  await ctx.waitForFunction(() => document.querySelectorAll('#stats-grid .stat-cell').length === 10);
  await settle(ctx, 300);
  const s = await stats(ctx);
  const sampleChecked = await ctx.isChecked('#stdev-sample');
  const store = await saved(ctx);
  await ctx.context().close();
  return { s, sampleChecked, store, label };
}
let r = await openLink(samplePayload, 'sample');
ok(r.sampleChecked, 'a sample link opens with Sample picked');
eq(r.s['Std Dev (sample)'], '2.14', 'and shows the sample figure');
eq(r.store, null, 'opening a link saves no settings');

const old = Object.assign({}, samplePayload); delete old.stdevMode;
r = await openLink(old, 'old');
ok(!r.sampleChecked, 'a link with no stdevMode (any older link) opens as population');
eq(r.s['Std Dev (population)'], '2', 'and shows the population figure');

r = await openLink(Object.assign({}, samplePayload, { stdevMode: 'Sample!' }), 'junk');
ok(!r.sampleChecked, 'a junk stdevMode opens as population');

/* ── 6. print and axe ──────────────────────────────────────────────────── */
await pick('stdev-sample');
await page.emulateMedia({ media: 'print' });
ok(await page.evaluate(() => getComputedStyle(document.getElementById('stdev-mode')).display === 'none'),
  'the choice is not on the printed page');
ok(await page.evaluate(() => getComputedStyle(document.getElementById('stats-grid')).display !== 'none'),
  'the stats, with their named label, still are');
await page.emulateMedia({ media: 'screen' });
const bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe: no serious violation with the stats and the choice up ' + JSON.stringify(bad));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
