// smoke-twoway-stem.mjs — Data Table → Chart Builder's two-way table, stem-and-leaf plot and the correlation r
// under a linear trendline (wishlist WM09), on the running page:
//   - paste a two-column table, choose Two-way table: the counts table (totals included), the 100% segmented
//     bars, the prompt "Do the rows' percents differ? Is there an association?" and the largest row-percent
//     difference; row %, column % and whole % each add to 100.0;
//   - Stem-and-leaf: the stems, the leaves, the key "4 | 7 means 47", back to back with two columns;
//   - a scatter's LINEAR trendline shows r beside R² with a word; a power fit shows no r; two points say why not;
//   - the saved settings gain twoWayBy / stemBack only once chosen; the share link round-trips both types;
//   - on the projector stage the table and prompt are 24 px or more and the chart text 24 px or more at
//     1280 x 720; no text leaves its container or overlaps another at 1280 x 720, 1920 x 1080 and 1024 x 768;
//   - axe finds nothing serious in light or dark; no sideways scroll at 360 px; Ctrl+P is one page;
//   - screenshots at 1920 x 1080 and 1280 x 720 go to ~/projects/AI_Tools-IMPROVEMENT-SHOTS/AI-421/ when SHOTS=1.
//
//   node Tools/data-chart-builder/test/smoke-twoway-stem.mjs     (npm run test:chart-twoway)
//   Run it once more with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (CI's only font).
// Exits 1 on any failure.

import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10410;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/038-data-chart-builder.html';
const KEY = 'data-chart-builder-settings';
const SHOTS = process.env.SHOTS === '1' ? path.join(os.homedir(), 'projects', 'AI_Tools-IMPROVEMENT-SHOTS', 'AI-421') : null;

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

const GRADES = 'Grade\tTransport\n6\tBus\n6\tBus\n6\tWalk\n7\tWalk\n7\tWalk\n7\tWalk\n7\tBus\n8\tWalk\n8\tWalk\n8\tWalk\n8\tWalk\n8\tBus\n';
const LONG = 'Favorite subject at the school\tHow I get here every morning\n' +
  [['Mathematics and numeracy', 'Walk with a friend'], ['Mathematics and numeracy', 'Bus number nine'], ['Reading and writing', 'Walk with a friend'], ['Science', 'Bus number nine'], ['Science', 'Car'], ['Art', 'Car'], ['Art', 'Bike'], ['Music', 'Bike'], ['Music', 'Walk with a friend']].map(r => r.join('\t')).join('\n') + '\n';
const SIX = 'Score\n47\n52\n58\n61\n61\n73\n';
const BACK = 'A\tB\n47\t41\n52\t49\n58\t55\n61\t66\n61\t38\n73\t80\n';
const XY = 'x\ty\n1\t2\n2\t4\n3\t5\n4\t4\n5\t5\n';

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
  await page.waitForSelector('#options-card', { state: 'visible' });
  await settle(page, 500);
};
const type = async (page, t) => { await page.click(`label[for="type-${t}"]`); await settle(page, 500); };
const by = async (page, v) => { await page.click(`label.radio-line:has(#tw-by-${v})`); await settle(page, 400); };
const tableOf = page => page.evaluate(() => {
  const t = document.querySelector('#freq-wrap table.twoway-table');
  if (!t || document.getElementById('freq-wrap').hidden) return null;
  const row = tr => [...tr.children].map(c => c.textContent);
  return { caption: t.caption.textContent, head: row(t.tHead.rows[0]), body: [...t.tBodies[0].rows].map(row), foot: row(t.tFoot.rows[0]) };
});
const segs = page => page.$$eval('#chart-stage svg rect.seg', rs => rs.map(r => Number(r.getAttribute('data-pct'))));
const svgTexts = (page, sel) => page.$$eval('#chart-stage svg ' + sel, ts => ts.map(t => t.textContent));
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
/* Text containment and overlap: every svg text sits inside the viewBox and no two svg texts overlap; every
   html cell holds its text (scrollWidth <= clientWidth) and the freq-wrap and prompt stay inside the card. */
const contained = page => page.evaluate(() => {
  const out = [];
  const svg = document.querySelector('#chart-stage svg');
  if (svg) {
    const box = svg.getBoundingClientRect();
    const texts = [...svg.querySelectorAll('text')].map(t => ({ t, r: t.getBoundingClientRect() }));
    texts.forEach(({ t, r }) => {
      if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.push('outside the chart: "' + t.textContent + '"');
    });
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i].r, b = texts[j].r;
      if (a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 3 && b.top < a.bottom - 3) out.push('overlap: "' + texts[i].t.textContent + '" and "' + texts[j].t.textContent + '"');
    }
    /* a bar value stays inside its segment */
    svg.querySelectorAll('text.seg-value').forEach(t => {
      const r = t.getBoundingClientRect();
      const inside = [...svg.querySelectorAll('rect.seg')].some(s => { const q = s.getBoundingClientRect(); return r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1; });
      if (!inside) out.push('segment value leaves its segment: ' + t.textContent);
    });
  }
  const wrap = document.getElementById('freq-wrap');
  if (wrap && !wrap.hidden) {
    wrap.querySelectorAll('th, td').forEach(c => { if (c.scrollWidth > c.clientWidth + 1) out.push('cell clips: ' + c.textContent); });
    const wr = wrap.getBoundingClientRect(), card = document.getElementById('previewCard').getBoundingClientRect();
    if (wr.right > card.right + 1 || wr.left < card.left - 1) out.push('table area leaves the preview card');
    wrap.querySelectorAll('.twoway-prompt div, .twoway-prompt strong').forEach(e => { if (e.getBoundingClientRect().right > wr.right + 1) out.push('prompt line leaves its box: ' + e.textContent.slice(0, 30)); });
  }
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push('page scrolls sideways');
  return out;
});
async function smallestText(p) {
  return p.evaluate(() => {
    const svg = document.querySelector('#chart-stage svg');
    const scale = Math.min(svg.getBoundingClientRect().width / svg.viewBox.baseVal.width, svg.getBoundingClientRect().height / svg.viewBox.baseVal.height);
    let min = Infinity;
    svg.querySelectorAll('text').forEach(t => { min = Math.min(min, parseFloat(t.getAttribute('font-size')) * scale); });
    return Math.round(min * 10) / 10;
  });
}
/* Open the stage at a size, run fn, leave it (the window cannot be resized while it is on stage). */
async function onStage(page, w, h, fn) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 400);
  await page.click('#fullscreenBtn');
  await settle(page, 900);
  const out = await fn();
  await page.click('#fullscreenBtn');
  await settle(page, 400);
  return out;
}
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

console.log('Data Table → Chart Builder — two-way table, stem-and-leaf plot, correlation r');

/* ── 1. the two-way table ──────────────────────────────────────────────── */
let page = await open();
await page.evaluate(k => localStorage.removeItem(k), KEY);
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 200);
await paste(page, GRADES);
ok(await page.isHidden('#twoway-group') && await page.isHidden('#stem-group'), 'on a bar chart the new controls are hidden');
await type(page, 'twoway');
ok(await page.isVisible('#twoway-group'), 'Two-way table shows its pickers');
ok(await page.isHidden('#category-col-group') && await page.isHidden('#value-cols-group') && await page.isHidden('#y-axis-label-group') && await page.isHidden('#sort-row'), 'the category, value, y-label and sort controls step aside');
eq([await page.inputValue('#tw-row-col'), await page.inputValue('#tw-col-col')], ['0', '1'], 'the rows default to the first column, the columns to the second');
eq(await tableOf(page), {
  caption: 'Two-way table, counts: Grade (rows) by Transport (columns)',
  head: ['Grade', 'Bus', 'Walk', 'Total'],
  body: [['6', '2', '1', '3'], ['7', '1', '3', '4'], ['8', '1', '4', '5']],
  foot: ['Total', '4', '8', '12']
}, 'counts with totals');
eq(await page.textContent('#freq-wrap .twoway-prompt strong'), 'Do the rows’ percents differ? Is there an association?', 'the prompt');
eq(await page.textContent('#freq-wrap .twoway-diff'), 'Largest difference in row percents: 46.7 percentage points, in the Bus column (6: 66.7%, 8: 20.0%).', 'the largest row-percent difference');
eq(await segs(page), [66.7, 33.3, 25, 75, 20, 80], 'the segmented bars are the row percents');
eq(await svgTexts(page, 'text.legend'), ['Bus', 'Walk'], 'the legend names the columns');
eq(await svgTexts(page, 'text.bar-label'), ['6', '7', '8'], 'a bar for each row');
ok((await page.textContent('#chart-stage svg desc')).includes('Percent of each row, one bar each for 6, 7, 8'), 'the chart desc: ' + await page.textContent('#chart-stage svg desc'));
ok((await page.textContent('#chart-announce')).includes('updated.'), 'the live region reads it out');
ok(await page.isHidden('#stats-grid'), 'the numeric strip is hidden for categories');
eq(await saved(page), { hasHeaders: true, chartType: 'twoway', showValues: true }, 'saved settings: the type only while the mode is counts');

await by(page, 'row');
let t = await tableOf(page);
eq(t.body, [['6', '66.7%', '33.3%', '100.0%'], ['7', '25.0%', '75.0%', '100.0%'], ['8', '20.0%', '80.0%', '100.0%']], 'row percents, each row 100.0%');
eq(t.foot, ['Total', '33.3%', '66.7%', '100.0%'], 'row-percent view: the bottom row is the column totals over the whole');
ok(/^Two-way table, row percents/.test(t.caption), 'the caption names the view');
eq(await saved(page), { hasHeaders: true, chartType: 'twoway', showValues: true, twoWayBy: 'row' }, 'saved settings gain twoWayBy once chosen');
await by(page, 'col');
t = await tableOf(page);
eq(t.body, [['6', '50.0%', '12.5%', '25.0%'], ['7', '25.0%', '37.5%', '33.3%'], ['8', '25.0%', '50.0%', '41.7%']], 'column percents');
eq(t.foot, ['Total', '100.0%', '100.0%', '100.0%'], 'column-percent view: each column 100.0%');
eq(await segs(page), [50, 25, 25, 12.5, 37.5, 50], 'the bars follow the columns in column percents');
eq(await svgTexts(page, 'text.bar-label'), ['Bus', 'Walk'], 'a bar for each column');
eq(await svgTexts(page, 'text.legend'), ['6', '7', '8'], 'segments are the rows');
await by(page, 'total');
t = await tableOf(page);
eq(t.body, [['6', '16.7%', '8.4%', '25.0%'], ['7', '8.3%', '25.0%', '33.3%'], ['8', '8.3%', '33.3%', '41.7%']], 'percents of the whole');
const wholeSum = t.body.reduce((a, r) => a + Number(r[1].slice(0, -1)) + Number(r[2].slice(0, -1)), 0);
ok(Math.abs(wholeSum - 100) < 1e-9, 'the cells add to 100.0: ' + wholeSum);
ok(/each set adds to 100\.0/.test(await page.textContent('#freq-wrap .twoway-prompt')), 'a note says the percents are rounded to add to 100.0');
await by(page, 'row');

/* a blank cell, the same column twice, too many categories, a column of words and numbers */
await paste(page, GRADES + '9\t\n\tBus\n');
ok(/2 rows were left out because a cell was blank\./.test(await page.textContent('#freq-wrap .twoway-prompt')), 'rows with a blank cell are left out and counted');
await page.selectOption('#tw-col-col', '0');
await settle(page, 400);
ok(/Pick two different columns/.test(await page.textContent('#chart-stage')), 'the same column twice is refused in words');
await page.selectOption('#tw-col-col', '1');
await paste(page, 'A\tB\n' + Array.from({ length: 7 }, (_, i) => 'r' + i + '\tx').join('\n') + '\n');
ok(/up to 6 rows and 6 columns/.test(await page.textContent('#chart-stage')), 'seven rows of categories are refused in words: ' + await page.textContent('#chart-stage'));
await paste(page, GRADES);

/* ── 2. text containment, three screens, both fonts (run again with DejaVu) ─ */
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 300);
  for (const mode of ['count', 'row', 'col', 'total']) {
    await by(page, mode);
    eq(await contained(page), [], `two-way ${mode} at ${w} x ${h}: text stays in its container`);
  }
}
await page.setViewportSize({ width: 1400, height: 1000 });
await paste(page, LONG);
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 300);
  for (const mode of ['count', 'row', 'col', 'total']) {
    await by(page, mode);
    eq(await contained(page), [], `long labels, ${mode} at ${w} x ${h}: text stays in its container`);
  }
}
await paste(page, GRADES);
await by(page, 'row');

/* ── 3. the projector stage ────────────────────────────────────────────── */
const stage = await onStage(page, 1280, 720, async () => {
  const info = await page.evaluate(() => {
    const px = sel => parseFloat(getComputedStyle(document.querySelector(sel)).fontSize);
    const r = document.querySelector('#chart-stage svg').getBoundingClientRect(), t = document.querySelector('#freq-wrap').getBoundingClientRect();
    const w = document.getElementById('freq-wrap');
    return { table: px('#freq-wrap td'), th: px('#freq-wrap th'), prompt: px('#freq-wrap .twoway-prompt strong'), diff: px('#freq-wrap .twoway-diff'), chartH: Math.round(r.height), tableLeft: Math.round(t.left), chartRight: Math.round(r.right), tableBottom: Math.round(t.bottom), wrapScroll: w.scrollHeight - w.clientHeight };
  });
  info.text = await smallestText(page);
  info.leaks = await contained(page);
  await shot(page, 'twoway-stage-1280x720');
  return info;
});
ok(stage.table >= 24 && stage.th >= 24 && stage.prompt >= 24 && stage.diff >= 24, 'stage: table, headings, prompt and the difference line are 24 px or more: ' + JSON.stringify(stage));
ok(stage.text >= 24, 'stage: the chart text is 24 px or more at 1280 x 720: ' + stage.text);
ok(stage.tableLeft >= stage.chartRight - 2, 'stage: the table stands beside the chart');
eq(stage.leaks, [], 'stage: nothing leaves its container at 1280 x 720');
ok(stage.tableBottom <= 720 || stage.wrapScroll > 0, 'stage: the table area is on the screen or scrolls inside itself: ' + JSON.stringify(stage));
await onStage(page, 1920, 1080, async () => { await shot(page, 'twoway-stage-1920x1080'); eq(await contained(page), [], 'stage: nothing leaves its container at 1920 x 1080'); });
await page.setViewportSize({ width: 1920, height: 1080 });
await settle(page, 400);
await shot(page, 'twoway-page-1920x1080');
await page.setViewportSize({ width: 1400, height: 1000 });

/* print: one landscape page with the table beside the chart; the chart sheet carries the table */
await page.emulateMedia({ media: 'print' });
const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
await page.emulateMedia({ media: 'screen' });
eq(pdfPages(pdf), 1, 'Ctrl+P with the two-way table is one page');
await page.click('#sheet-add');
await settle(page, 200);
await page.click('#sheet-preview');
await settle(page, 600);
ok(await page.evaluate(() => !!document.querySelector('#chartSheet .sheet-chart .twoway-table') && /association/.test(document.querySelector('#chartSheet .sheet-chart .twoway-prompt').textContent)), 'the chart sheet carries the two-way table and its prompt');
await page.keyboard.press('Escape');
await settle(page, 300);
ok(!(await page.isDisabled('#btn-png')) && !(await page.isDisabled('#btn-svg')), 'PNG and SVG downloads are on for a two-way table');

/* share round trip */
const link = await shareLink(page);
const payload = await page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('chart')), link);
eq([payload.chartType, payload.twoRow, payload.twoCol, payload.twoBy, payload.stemBack, payload.stemUnit], ['twoway', 0, 1, 'row', undefined, undefined], 'the link carries the type, the two columns and the view');
async function openPayload(p, wait = '#freq-wrap table') {
  const url = await page.evaluate(([x, base]) => window.StateLink.buildShareUrl('chart', x, { base }), [p, URL_PAGE]);
  const other = await open({ url });
  await other.waitForSelector(wait, { state: 'attached', timeout: 8000 });
  await settle(other, 300);
  return other;
}
let other = await openPayload(payload);
ok(await other.isChecked('#type-twoway') && await other.isChecked('#tw-by-row'), 'the link opens on Two-way table, row percents');
eq((await tableOf(other)).body[0], ['6', '66.7%', '33.3%', '100.0%'], 'drawn the same');
eq(await saved(other), null, 'opening a link saves no settings');
await other.context().close();
other = await openPayload(Object.assign({}, payload, { twoBy: 'zzz', twoRow: 99, twoCol: -1 }));
ok(await other.isChecked('#tw-by-count'), 'a junk view opens on counts');
eq([await other.inputValue('#tw-row-col'), await other.inputValue('#tw-col-col')], ['0', '1'], 'and a column that is not there is dropped');
await other.context().close();
const old = Object.assign({}, payload); ['twoRow', 'twoCol', 'twoBy'].forEach(k => delete old[k]); old.chartType = 'bar';
other = await openPayload(old, '#chart-stage svg');
ok(await other.isChecked('#type-bar') && await other.isHidden('#twoway-group'), 'a link without the new fields opens as before');
await other.context().close();
/* a saved setting brings the type back */
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
ok(await page.isChecked('#type-twoway') && await page.isChecked('#tw-by-row'), 'a reload brings back the type and the view from the saved settings');

/* ── 4. stem-and-leaf ──────────────────────────────────────────────────── */
await paste(page, SIX);
await type(page, 'stem');
ok(await page.isVisible('#stem-group') && await page.isHidden('#twoway-group') && await page.isHidden('#category-col-group'), 'Stem-and-leaf shows its controls');
eq(await svgTexts(page, 'text.stem'), ['4', '5', '6', '7'], 'the stems');
eq(await svgTexts(page, 'text.leaves'), ['7', '2 8', '1 1', '3'], 'the leaves, ties kept');
eq(await svgTexts(page, 'text.key'), ['Key: 4 | 7 means 47', 'n = 6'], 'the key and n');
ok(/Leaf unit 1 \(automatic\): 4 stems/.test(await page.textContent('#stem-note')), 'the note: ' + await page.textContent('#stem-note'));
ok((await page.textContent('#chart-stage svg desc')).includes('Stem 5: leaves 2 8.'), 'the desc lists each stem');
ok(await page.isVisible('#stats-grid'), 'the strip still shows for one column');
eq(await contained(page), [], 'stem plot: text stays in its container');
await shot(page, 'stem-page-1400x1000');
await paste(page, 'Score\n12\n14\n38\n40\n');
eq(await svgTexts(page, 'text.stem'), ['1', '2', '3', '4'], 'an empty stem (2) is kept');
await paste(page, 'Score\n1.2\n1.5\n2.7\n2.7\n4.0\n');
eq(await svgTexts(page, 'text.key'), ['Key: 4 | 7 means 4.7', 'n = 5'], 'decimals: leaf unit 0.1');
await paste(page, 'Score\n-47\n-52\n3\n18\n');
ok((await svgTexts(page, 'text.key'))[0] === 'Key: 4 | 7 means 47; -4 | 7 means -47', 'negatives: the key names them: ' + (await svgTexts(page, 'text.key'))[0]);
await paste(page, SIX);
await page.fill('#stem-unit', '10');
await page.dispatchEvent('#stem-unit', 'input');
await settle(page, 400);
eq(await svgTexts(page, 'text.key'), ['Key: 4 | 7 means 470', 'n = 6', 'Values are rounded to the leaf unit (10).'], 'leaf unit 10: the key, n, and the note that values were rounded');
await page.fill('#stem-unit', '0');
await page.dispatchEvent('#stem-unit', 'input');
await settle(page, 400);
ok(/above 0/.test(await page.textContent('#stem-note')) && (await svgTexts(page, 'text.key'))[0] === 'Key: 4 | 7 means 47', 'a leaf unit of 0 is refused in words and the automatic unit is drawn');
await page.fill('#stem-unit', '');
await page.dispatchEvent('#stem-unit', 'input');
await settle(page, 300);

/* back to back */
await paste(page, BACK);
await page.click('label[for="value-col-1"]');
await settle(page, 300);
await page.click('label[for="stem-back"]');
await settle(page, 500);
eq(await svgTexts(page, 'text.stem'), ['3', '4', '5', '6', '7', '8'], 'back to back: shared stems 3 to 8');
eq(await svgTexts(page, 'text.leaves-a'), ['7', '8 2', '1 1', '3'], 'the left leaves read outward from the stem (A: 47, 52 58, 61 61, 73)');
eq(await svgTexts(page, 'text.leaves:not(.leaves-a)'), ['8', '1 9', '5', '6', '0'], 'the right leaves (B: 38, 41 49, 55, 66, 80)');
eq(await svgTexts(page, 'text.side-label'), ['A', 'B'], 'each side is named');
ok((await svgTexts(page, 'text.key'))[1] === 'n = 6 and 6', 'both counts: ' + (await svgTexts(page, 'text.key'))[1]);
ok(await page.isHidden('#stats-grid'), 'no numeric strip for two columns');
eq(await contained(page), [], 'back to back: text stays in its container');
await shot(page, 'stem-back-to-back-1400x1000');
await page.click('label[for="value-col-1"]');
await settle(page, 500);
ok(/needs two ticked columns/.test(await page.textContent('#chart-stage')), 'back to back with one column says what to tick');
eq(await saved(page), { hasHeaders: true, chartType: 'stem', showValues: true, twoWayBy: 'row', stemBack: true }, 'saved settings gain stemBack once chosen');
await page.click('label[for="value-col-1"]');
await settle(page, 400);
const link2 = await shareLink(page);
const p2 = await page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('chart')), link2);
eq([p2.chartType, p2.stemBack, p2.twoRow], ['stem', true, undefined], 'the stem link carries stemBack and not the two-way fields');
other = await openPayload(p2, '#chart-stage svg text.stem');
ok(await other.isChecked('#type-stem') && await other.isChecked('#stem-back'), 'it opens on a back-to-back stem plot');
eq(await other.$$eval('#chart-stage svg text.stem', ts => ts.map(t => t.textContent)), ['3', '4', '5', '6', '7', '8'], 'drawn the same');
await other.context().close();

/* stage text on the stem plot, and a long one */
await paste(page, SIX);
await page.click('label[for="stem-back"]');
await settle(page, 400);
const stemStage = await onStage(page, 1280, 720, async () => { const r = { text: await smallestText(page), leaks: await contained(page) }; await shot(page, 'stem-stage-1280x720'); return r; });
ok(stemStage.text >= 24, 'stage: the stem plot text is 24 px or more at 1280 x 720: ' + stemStage.text);
eq(stemStage.leaks, [], 'stage: the stem plot stays in its container at 1280 x 720');
await onStage(page, 1920, 1080, async () => { await shot(page, 'stem-stage-1920x1080'); });
await page.setViewportSize({ width: 1400, height: 1000 });
const BIG = 'Score\n' + Array.from({ length: 60 }, (_, i) => 20 + ((i * 37) % 70)).join('\n') + '\n';
await paste(page, BIG);
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 300);
  eq(await contained(page), [], `60 values at ${w} x ${h}: the stem plot stays in its container`);
}
await page.setViewportSize({ width: 1400, height: 1000 });
await page.emulateMedia({ media: 'print' });
eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true })), 1, 'Ctrl+P with a 60-value stem plot is one page');
await page.emulateMedia({ media: 'screen' });

/* ── 5. correlation r under a linear trendline ─────────────────────────── */
await paste(page, XY);
await type(page, 'scatter');
ok(await page.isHidden('#corr-line'), 'no r until the trendline is on');
await page.click('label[for="show-trendline"]');
await settle(page, 500);
eq(await page.textContent('#corr-line'), 'r = 0.77, a strong positive correlation (R² = 0.6)', 'linear: r with its word beside R²');
ok(await page.isVisible('#corr-line'), 'the line is shown');
ok(!/caus/i.test(await page.textContent('#corr-line')), 'no causation wording');
await page.selectOption('#trend-model', 'power');
await settle(page, 500);
ok(await page.isHidden('#corr-line'), 'a power fit shows no r');
await page.selectOption('#trend-model', 'quadratic');
await settle(page, 500);
ok(await page.isHidden('#corr-line'), 'neither does a quadratic');
await page.selectOption('#trend-model', 'linear');
await paste(page, 'x\ty\n1\t2\n2\t4\n');
await settle(page, 400);
ok((await page.textContent('#corr-line')).startsWith('r is not shown: it needs at least 3 points'), 'two points: ' + await page.textContent('#corr-line'));
await paste(page, 'x\ty\n2\t2\n2\t4\n2\t9\n');
await settle(page, 400);
ok(/every x is the same/.test(await page.textContent('#corr-line')), 'no spread in x: ' + await page.textContent('#corr-line'));
await paste(page, 'x\ty\n1\t9\n2\t7\n3\t4\n4\t3\n5\t1\n');
await settle(page, 400);
ok(/^r = -0\.99, a strong negative correlation/.test(await page.textContent('#corr-line')), 'a falling line: ' + await page.textContent('#corr-line'));
await paste(page, XY);
await settle(page, 400);
const corrPx = await onStage(page, 1280, 720, async () => {
  const r = await page.evaluate(() => { const e = document.getElementById('corr-line'); const q = e.getBoundingClientRect(); return { px: parseFloat(getComputedStyle(e).fontSize), shown: !e.hidden && q.height > 0, inside: q.bottom <= 720 && q.right <= 1280 }; });
  await shot(page, 'scatter-r-stage-1280x720');
  return r;
});
ok(corrPx.px >= 24 && corrPx.shown && corrPx.inside, 'stage: the r line is shown at 24 px or more: ' + JSON.stringify(corrPx));
await onStage(page, 1920, 1080, async () => { await shot(page, 'scatter-r-stage-1920x1080'); });
await page.setViewportSize({ width: 1400, height: 1000 });
await page.emulateMedia({ media: 'print' });
ok(await page.isVisible('#corr-line'), 'the r line prints');
await page.emulateMedia({ media: 'screen' });

/* the other chart types are as they were */
await type(page, 'bar');
ok(await page.isHidden('#corr-line') && await page.isHidden('#freq-wrap'), 'a bar chart has no r line and no table');

/* ── 6. axe in both themes; 360 px ─────────────────────────────────────── */
await paste(page, GRADES);
await type(page, 'twoway');
let bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe light: nothing serious with the two-way table ' + JSON.stringify(bad));
await type(page, 'stem');
bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe light: nothing serious with the stem plot ' + JSON.stringify(bad));
await page.context().close();
page = await open({ dark: true });
await paste(page, GRADES);
await type(page, 'twoway');
ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark'), 'dark theme is on');
bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe dark: nothing serious with the two-way table ' + JSON.stringify(bad));
await paste(page, XY);
await type(page, 'scatter');
await page.click('label[for="show-trendline"]');
await settle(page, 400);
bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe dark: nothing serious with the r line ' + JSON.stringify(bad));
await page.context().close();
page = await open({ width: 360, height: 780 });
await paste(page, GRADES);
await type(page, 'twoway');
await by(page, 'row');
const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok(sideways <= 0, 'no sideways scroll at 360 px with the two-way table: ' + sideways + ' px over');
await paste(page, LONG);
const sideways2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok(sideways2 <= 0, 'no sideways scroll at 360 px with long labels: ' + sideways2 + ' px over');
await paste(page, SIX);
await type(page, 'stem');
const sideways3 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok(sideways3 <= 0, 'no sideways scroll at 360 px with the stem plot: ' + sideways3 + ' px over');
await page.context().close();

ok(problems.length === 0, 'no page errors: ' + problems.join(' | '));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
