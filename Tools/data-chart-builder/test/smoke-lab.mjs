// smoke-lab.mjs — Data Table → Chart Builder's lab-data mode (improvement list S22), on the running page:
//   - the Ramp template loads through its sample bar, turns lab data on and draws 5 bars with 5 error
//     bars, each inside the plot area; the table under the chart reads n, mean, min, max, range, SD;
//   - a word in a trial column is listed with its line and left out of that mean (n 2);
//   - half the range and population SD change the bars and the caption says so;
//   - Present: step 2 shows two conditions on the same axis maximum as step 5; Right, Left and End step
//     it; the table is hidden while revealing; leaving the stage shows everything again;
//   - every text of the chart is inside the SVG's drawing, no two overlap, and every one is 16 px or more
//     at 1280 x 720, for both templates, a long-label table and a large-value table, as bar and line, on
//     the page and on the stage, at 1280 x 720, 1920 x 1080 and 1024 x 768 (run it once more with
//     FONTCONFIG_FILE pointing at DejaVu only, as CI renders);
//   - the ordinary chart is untouched while lab data is off, and nothing is stored;
//   - the share link round-trips the lab choices; a link without them opens the ordinary chart;
//   - Ctrl+P with the lab table is one landscape page; the chart sheet takes the lab chart;
//   - axe finds nothing serious in light or dark; no sideways scroll at 360 px.
//
//   node Tools/data-chart-builder/test/smoke-lab.mjs     (npm run test:chart-lab-smoke)
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9110;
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

const RAMP = 'Height (cm)\tTrial 1\tTrial 2\tTrial 3\n5\t31\t34\t33\n10\t62\t66\t64\n15\t95\t99\t97\n20\t128\t125\t131\n25\t160\t158\t163';
const MESSY = 'Height (cm)\tTrial 1\tTrial 2\tTrial 3\n5\t31\t34\t33\n10\t62\tspilled\t64\n15\t95\t99\t97\n20\t128\t125\t131\n25\t160\t158\t163';
const LONG = 'Surface the car rolled across\tRun A\tRun B\tRun C\tRun D\n' +
  'Polished wooden floorboards\t412\t398\t405\t420\nShort-pile classroom carpet\t233\t240\t228\t236\n' +
  'Coarse sandpaper sheet, 60 grit\t96\t101\t88\t93\nAluminium foil, smoothed flat\t388\t402\t379\t395\n' +
  'Bubble wrap\t51\t47\t55\t49\nGravel tray\t20\t23\t18\t26\nWet paper towel\t140\t151\t137\t146';
const LARGE = 'Bacteria plate\tColony count 1\tColony count 2\tColony count 3\nControl\t1250000\t1310000\t1198000\nSoap\t480000\t512500\t455000\n' +
  'Hand sanitizer\t9800\t11250\t10400\nBleach wipe\t120\t95\t143';
const FONT = process.env.FONTCONFIG_FILE ? 'DejaVu only' : 'the default fonts';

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
  await settle(page, 500);
};
const tick = async (page, id, on = true) => {
  if ((await page.isChecked('#' + id)) !== on) await page.click(`label[for="${id}"]`);
  await settle(page, 400);
};
const labOn = async (page) => { await tick(page, 'lab-on'); await page.waitForSelector('#chart-stage .lab-plot'); };
const type = async (page, t) => { await page.click(`label[for="type-${t}"]`); await settle(page, 400); };
const chart = page => page.evaluate(() => {
  const g = document.querySelector('#chart-stage .lab-plot');
  if (!g) return null;
  return {
    yMax: Number(g.dataset.yMax), shown: Number(g.dataset.shown), total: Number(g.dataset.total),
    bars: [...document.querySelectorAll('#chart-stage .lab-bar')].map(r => Number(r.dataset.mean)),
    points: [...document.querySelectorAll('#chart-stage .lab-point')].map(r => Number(r.dataset.mean)),
    errs: document.querySelectorAll('#chart-stage .lab-err').length,
    caption: [...document.querySelectorAll('#chart-stage .lab-caption')].map(t => t.textContent).join(' '),
  };
});
const labTable = page => page.evaluate(() => {
  const t = document.querySelector('#lab-wrap table');
  if (!t || document.getElementById('lab-wrap').hidden) return null;
  const row = tr => [...tr.children].map(c => c.textContent);
  return { head: row(t.tHead.rows[0]), body: [...t.tBodies[0].rows].map(row) };
});

/* Every <text> of the chart, measured as drawn: inside the drawn viewBox, no two overlapping, and the
   smallest font size on screen. The SVG keeps its aspect ratio, so the drawing is the viewBox scaled by
   the smaller of the two ratios and centred in the element's box. */
const measure = page => page.evaluate(() => {
  const svg = document.querySelector('#chart-stage svg');
  const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
  const k = Math.min(r.width / vb.width, r.height / vb.height);
  const box = { l: r.left + (r.width - vb.width * k) / 2, t: r.top + (r.height - vb.height * k) / 2 };
  box.r = box.l + vb.width * k; box.b = box.t + vb.height * k;
  const texts = [...svg.querySelectorAll('text')].map(t => { const b = t.getBoundingClientRect(); return { s: t.textContent, l: b.left, t: b.top, r: b.right, b: b.bottom, px: parseFloat(t.getAttribute('font-size')) * k }; });
  const outside = texts.filter(t => t.l < box.l - 0.5 || t.r > box.r + 0.5 || t.t < box.t - 0.5 || t.b > box.b + 0.5).map(t => t.s);
  const overlaps = [];
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 1 && h > 1) overlaps.push(a.s + ' / ' + b.s);
  }
  return { n: texts.length, outside, overlaps, minPx: Math.round(Math.min(...texts.map(t => t.px)) * 10) / 10, truncated: texts.filter(t => t.s.endsWith('…')).map(t => t.s) };
});

console.log('Data Table → Chart Builder — lab data (' + FONT + ')');

/* ── 1. the Ramp template ──────────────────────────────────────────────── */
let page = await open();
await page.evaluate(k => localStorage.removeItem(k), KEY);
ok(await page.isHidden('#lab-card'), 'no lab card before any data');
await page.getByRole('button', { name: 'Lab template: ramp (3 trials)' }).click();
await page.waitForSelector('#chart-stage .lab-plot');
await settle(page, 500);
ok(await page.isVisible('#lab-card') && await page.isChecked('#lab-on'), 'the template shows the lab card with lab data on');
ok(await page.isHidden('#columns-card'), 'the ordinary column choices step aside');
eq(await page.inputValue('#chart-title'), 'Ramp height and distance rolled (invented data)', 'the template\'s title says the data is invented');
let c = await chart(page);
eq(c.bars.map(v => Math.round(v * 1000) / 1000), [32.667, 64, 97, 128, 160.333], 'five bars at the means');
eq([c.errs, c.yMax, c.shown, c.total], [5, 200, 5, 5], 'five error bars, axis to 200, all five shown');
eq(c.caption, 'Mean of 3 trials. Error bars: ± 1 SD (sample).', 'the caption says what the error bars show');
const inside = await page.evaluate(() => {
  const g = document.querySelector('#chart-stage .lab-plot');
  const [x, y, w, h] = g.dataset.plot.split(' ').map(Number);
  return [...document.querySelectorAll('#chart-stage .lab-err line')].every(l => {
    const y1 = Number(l.getAttribute('y1')), y2 = Number(l.getAttribute('y2')), x1 = Number(l.getAttribute('x1'));
    return y1 >= y - 0.05 && y2 <= y + h + 0.05 && x1 >= x && x1 <= x + w;
  });
});
ok(inside, 'every error bar is inside the plot area');
eq(await labTable(page), {
  head: ['Height (cm)', 'n', 'Mean', 'Min', 'Max', 'Range', 'SD (sample)'],
  body: [['5', '3', '32.67', '31', '34', '3', '1.53'], ['10', '3', '64', '62', '66', '4', '2'], ['15', '3', '97', '95', '99', '4', '2'],
    ['20', '3', '128', '125', '131', '6', '3'], ['25', '3', '160.33', '158', '163', '5', '2.52']],
}, 'the table under the chart');
ok(await page.isHidden('#stats-grid') && await page.isHidden('#stdev-mode'), 'the one-column stats strip steps aside for the lab table');
ok(/± 1 SD \(sample\)/.test(await page.textContent('#chart-stage desc')) && /5 32\.67 ± 1\.53/.test(await page.textContent('#chart-stage desc')), 'the desc names each mean and its error bar');
eq(await page.evaluate(k => localStorage.getItem(k), KEY), null, 'nothing is stored by loading a template and turning lab data on');

/* the choices */
await page.check('#lab-spread-range');
await settle(page, 400);
c = await chart(page);
eq(c.caption, 'Mean of 3 trials. Error bars: ± half the range.', 'half the range: the caption says so');
await page.check('#lab-spread-sd');
await page.check('#lab-sd-pop');
await settle(page, 400);
eq((await chart(page)).caption, 'Mean of 3 trials. Error bars: ± 1 SD (population).', 'population SD: the caption says so');
eq((await labTable(page)).body[0][6], '1.25', 'and the table\'s SD for row 1 is the population 1.25');
await page.check('#lab-sd-sample');
await settle(page, 300);

/* line */
await type(page, 'line');
c = await chart(page);
eq([c.points.length, c.errs, c.yMax], [5, 5, 200], 'line: five points, five error bars, the same axis');
await type(page, 'bar');

/* ── 2. Present ────────────────────────────────────────────────────────── */
await page.setViewportSize({ width: 1280, height: 720 });
await settle(page, 300);
await page.click('#presentBtn');
await settle(page, 700);
ok(await page.evaluate(() => document.getElementById('previewCard').classList.contains('is-fullscreen')), 'Present goes on stage');
c = await chart(page);
eq([c.shown, c.bars.length, await page.textContent('#reveal-caption')], [1, 1, 'Condition 1 of 5'], 'it starts with the first condition');
await page.keyboard.press('ArrowRight');
await settle(page, 300);
const step2 = await chart(page);
eq([step2.shown, step2.bars.length, await page.textContent('#reveal-caption')], [2, 2, 'Condition 2 of 5'], 'Right: step 2 shows two conditions');
ok(await page.isHidden('#lab-wrap'), 'the table is hidden while revealing');
const m2 = await measure(page);
ok(m2.minPx >= 16 && !m2.outside.length && !m2.overlaps.length, 'Present step 2 at 1280 x 720: text 16 px or more, inside, no overlaps ' + JSON.stringify(m2));
await page.keyboard.press('End');
await settle(page, 300);
const step5 = await chart(page);
eq([step5.shown, step5.bars.length], [5, 5], 'End: all five');
eq(step2.yMax, step5.yMax, 'step 2 has the same axis maximum as step 5');
ok(await page.isDisabled('#reveal-next') && await page.isDisabled('#reveal-all'), 'at the end, Next and Reveal all are off');
await page.keyboard.press('ArrowLeft');
await page.keyboard.press('ArrowLeft');
await settle(page, 300);
eq((await chart(page)).shown, 3, 'Left twice: back to 3');
await page.click('#reveal-back'); await page.click('#reveal-back'); await page.click('#reveal-back');
await settle(page, 300);
c = await chart(page);
eq([c.shown, c.bars.length, c.yMax, await page.textContent('#reveal-caption')], [0, 0, 200, 'No condition shown yet (5 to come)'], 'Back to 0: the empty axes on the same scale');
ok(await page.isDisabled('#reveal-back'), 'and Back is off');
await page.click('#reveal-next');
await settle(page, 300);
eq((await chart(page)).shown, 1, 'the Next point button steps too');
await page.click('#fullscreenBtn');
await settle(page, 500);
c = await chart(page);
ok(c.shown === 5 && await page.isVisible('#lab-wrap') && await page.isHidden('#reveal-bar'), 'leaving the stage shows every condition, the table, and no reveal buttons');

/* ── 3. a word in a trial column ───────────────────────────────────────── */
await page.setViewportSize({ width: 1400, height: 1000 });
await paste(page, MESSY);
await page.waitForSelector('#chart-stage .lab-plot');
const note = await page.textContent('#lab-problems');
ok(await page.isVisible('#lab-problems') && /Line 3: “Trial 2” reads “spilled”, which is not a number, so it is left out of that mean\./.test(note), 'the word is named with its line and column: ' + note);
eq((await labTable(page)).body[1], ['10', '2', '63', '62', '64', '2', '1.41'], 'and that row is the mean of the other two, n 2');

await paste(page, 'Height (cm)\tTrial 1\tTrial 2\tTrial 3\n5\t31\t34\t33\n10\t62\t\t\n15\t95\t99\t97');
await page.waitForSelector('#chart-stage .lab-plot');
ok(/Line 3 has one trial, so it has no sample standard deviation and no error bar\./.test(await page.textContent('#lab-problems')), 'a one-trial row says why it has no error bar');
eq((await chart(page)).errs, 2, 'and draws none: two error bars for three conditions');

/* ── 4. text inside the SVG: templates, long labels, large values; three sizes; page and stage ── */
const SETS = [['ramp', RAMP], ['dissolving', null], ['long labels', LONG], ['large values', LARGE]];
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const [name, text] of SETS) {
    if (text) await paste(page, text);
    else { await page.fill('#chart-title', ''); await page.fill('#y-axis-label', ''); await paste(page, ''); await page.getByRole('button', { name: 'Lab template: dissolving (3 trials)' }).click(); await settle(page, 600); }
    if (!(await page.isChecked('#lab-on'))) await labOn(page);
    for (const t of ['bar', 'line']) {
      await type(page, t);
      const pm = await measure(page);
      ok(!pm.outside.length && !pm.overlaps.length, `${name}, ${t}, ${w}x${h}, page: every text inside the drawing, none overlapping ${JSON.stringify(pm)}`);
      if (w === 1280) ok(pm.minPx >= 16, `${name}, ${t}, 1280x720, page: text 16 px or more (${pm.minPx})`);
      await page.click('#fullscreenBtn');
      await settle(page, 500);
      const sm = await measure(page);
      const tw = await page.evaluate(() => { const w = document.getElementById('lab-wrap'); return { s: w.scrollWidth, c: w.clientWidth, chart: Math.round(document.querySelector('#chart-stage svg').getBoundingClientRect().width) }; });
      ok(tw.s <= tw.c + 1 && tw.chart >= w * 0.4, `${name}, ${t}, ${w}x${h}, stage: the table fits under the chart without sideways scrolling, the chart 40% of the width or more ${JSON.stringify(tw)}`);
      ok(!sm.outside.length && !sm.overlaps.length && sm.minPx >= 16, `${name}, ${t}, ${w}x${h}, stage: inside, no overlaps, 16 px or more ${JSON.stringify(sm)}`);
      await page.click('#fullscreenBtn');
      await settle(page, 400);
    }
    if (name === 'large values') eq(await page.evaluate(() => [...document.querySelectorAll('#chart-stage .lab-tick')].map(t => t.textContent).slice(-1)[0]), '1.5M', 'large values: the top tick reads 1.5M (1,252,667 + 56,048 = 1,308,714, x 1.05, a 500,000 step)');
  }
}
await page.setViewportSize({ width: 1400, height: 1000 });

/* ── 5. the ordinary chart while lab data is off ───────────────────────── */
await paste(page, RAMP);
await tick(page, 'lab-on', false);
await type(page, 'bar');
ok(!(await page.$('#chart-stage .lab-plot')) && await page.isVisible('#columns-card') && await page.isHidden('#presentBtn'), 'lab data off: the ordinary chart, its column choices, no Present button');
ok(await page.evaluate(() => document.querySelectorAll('#stats-grid .stat-cell').length === 10), 'and its stats strip');
await paste(page, 'Month\tRainfall (cm)\tTemperature (C)\nJan\t8\t4\nFeb\t7\t5');
ok(await page.isHidden('#lab-card'), 'two numeric columns: no lab card');

/* ── 6. share round trip ───────────────────────────────────────────────── */
await paste(page, RAMP);
await labOn(page);
await page.check('#lab-spread-range');
await page.click('#lab-trial-3');
await settle(page, 400);
await page.click('#shareBtn');
await settle(page, 250);
const link = await page.evaluate(() => {
  let captured = null;
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { captured = t; return Promise.resolve(); } } });
  document.querySelector('.share-sheet button[data-share="copy"]').click();
  return new Promise(r => setTimeout(() => { window.Share.close(); r(captured); }, 60));
});
const payload = await page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('chart')), link);
eq(payload.lab, { labelCol: 0, trials: [1, 2], spread: 'halfRange' }, 'the link carries the label column, trials 1 and 2, half the range');
let other = await open({ url: link.replace(/^https?:\/\/[^/]+/, BASE) });
await other.waitForSelector('#chart-stage .lab-plot');
await settle(other, 400);
ok(await other.isChecked('#lab-on') && await other.isChecked('#lab-spread-range') && !(await other.isChecked('#lab-trial-3')), 'the link opens with lab data on, half the range, Trial 3 unticked');
eq((await chart(other)).bars.map(v => Math.round(v * 100) / 100), [32.5, 64, 97, 126.5, 159], 'drawn from trials 1 and 2 only');
await other.context().close();
const old = Object.assign({}, payload); delete old.lab;
other = await open({ url: await page.evaluate(([x, base]) => window.StateLink.buildShareUrl('chart', x, { base }), [old, URL_PAGE]) });
await settle(other, 600);
ok(!(await other.isChecked('#lab-on')) && !(await other.$('#chart-stage .lab-plot')), 'a link without lab opens the ordinary chart');
await other.context().close();
const junk = Object.assign({}, payload, { lab: { labelCol: 99, trials: ['x', -1, 2], spread: 'nope', sd: 7 } });
other = await open({ url: await page.evaluate(([x, base]) => window.StateLink.buildShareUrl('chart', x, { base }), [junk, URL_PAGE]) });
await other.waitForSelector('#chart-stage .lab-plot');
await settle(other, 400);
ok(await other.isChecked('#lab-spread-sd') && await other.isChecked('#lab-sd-sample') && (await other.inputValue('#lab-label-col')) === '0', 'junk lab fields fall back to the defaults');
await other.context().close();

/* ── 7. print: one landscape page; the chart sheet ─────────────────────── */
await page.emulateMedia({ media: 'print' });
eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true })), 1, 'Ctrl+P with the lab table is one page');
await page.emulateMedia({ media: 'screen' });
await page.click('#sheet-add');
await settle(page, 200);
await page.click('#sheet-preview');
await settle(page, 600);
ok(await page.evaluate(() => !!document.querySelector('#chartSheet .lab-plot')), 'the chart sheet takes the lab chart');
await page.keyboard.press('Escape');
await settle(page, 300);
ok(!/lab/i.test(await page.evaluate(k => localStorage.getItem(k) || '', KEY)), 'lab data adds nothing to the saved settings (the chart type is saved by its own radio, as before)');

/* ── 8. axe in both themes; 360 px ─────────────────────────────────────── */
let bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe light: nothing serious with lab data on ' + JSON.stringify(bad));
await page.context().close();
page = await open({ dark: true });
await paste(page, MESSY);
await labOn(page);
bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe dark: nothing serious ' + JSON.stringify(bad));
await page.click('#presentBtn');
await settle(page, 600);
bad = await a11yScan(page, { impact: 'serious' });
eq(bad.length, 0, 'axe dark, presenting: nothing serious ' + JSON.stringify(bad));
await page.context().close();
page = await open({ width: 360, height: 780 });
await paste(page, LONG);
await labOn(page);
const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok(sideways <= 0, 'no sideways scroll at 360 px with the lab table: ' + sideways + ' px over');
await page.context().close();

// ---- AI-311: the main view and the lab view read a cell the same way
{
  const COMMA = 'Name\tA\tB\tC\tD\tE\nx\t1,5\t1,500\t1,5,7\t,5\t1.234,5\ny\t2,5\t2,500\t2\t1\t3\nz\t0,500\t12,345\t3\t2\t4';
  let page = await open();
  await paste(page, COMMA);
  const cols = (await page.textContent('#value-cols-list')).replace(/\s+/g, '');
  const desc = await page.evaluate(() => document.querySelector('#chart-stage svg desc') && document.querySelector('#chart-stage svg desc').textContent);
  ok(/A: x 1\.5, y 2\.5, z 0\.5\./.test(desc || ''), 'the main view reads 1,5 as 1.5 and 0,500 as 0.5: ' + desc);
  ok(cols === 'AB', 'the main view offers only the columns whose cells are all clear: ' + cols);
  const vnote = await page.textContent('#value-cols-note');
  ok(await page.isVisible('#value-cols-note') && /“1,5,7”/.test(vnote) && /“,5”/.test(vnote) && /“1\.234,5”/.test(vnote) && /can’t read as a decimal point or a thousands separator/.test(vnote), 'the main view says which cells it kept as text and why: ' + vnote);
  await page.context().close();

  page = await open();
  await paste(page, 'Name\tT1\tT2\tT3\nx\t1,5\t2,5\t1,5,7\ny\t0,500\t1,500\t4\nz\t2\t3\t1\nw\t1,5\t,5\t2');
  await labOn(page);
  const lab = await page.evaluate(() => ({ means: [...document.querySelectorAll('#chart-stage .lab-bar')].map(b => Number(b.dataset.mean)), note: document.getElementById('lab-problems').textContent }));
  ok(lab.means.length === 4 && Math.abs(lab.means[0] - 2) < 1e-9 && Math.abs(lab.means[1] - 501.5) < 1e-9 && Math.abs(lab.means[2] - 2) < 1e-9 && Math.abs(lab.means[3] - 1.75) < 1e-9, 'the lab view reads the same cells: x is the mean of 1.5 and 2.5, y of 0.5, 1500 and 4, z of 2, 3 and 1, w of 1.5 and 2: ' + lab.means.join(','));
  ok(/“T3” reads “1,5,7”, which has a comma this page can’t read as a decimal point or a thousands separator, so it is left out/.test(lab.note) && /“,5”/.test(lab.note), 'the lab view names the ambiguous cells: ' + lab.note);
  await page.context().close();
}

ok(problems.length === 0, 'no page errors: ' + problems.join(' | '));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
