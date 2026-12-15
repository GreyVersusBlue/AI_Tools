// smoke-ns-data.mjs — 146 Natural Selection's Data button (WS01 part b, AI-377): the run's generations to 038 Data Chart
// Builder or the clipboard, in a real browser. The checks every sim's Data button shares are in
// Tools/sim-kit/test/_data-sim-suite.mjs; this file adds 146's own: a line chart of the generation against the percent of
// dark moths (the chart on the page), and, with the Finches example, against the mean beak depth in mm.
//
//   node Tools/natural-selection/test/smoke-ns-data.mjs   (npm run test:ns-data-smoke)
//
// Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Port 9992. Exits 1 on any failure.
import { runDataSuite } from '../../sim-kit/test/_data-sim-suite.mjs';

await runDataSuite({
  tag: '146', port: 9992, file: '146-natural-selection.html', slug: 'natural-selection',
  head: ['Generation', 'Dark moths (%)'],
  chartType: 'line',
  titleRe: /^Natural selection: peppered moths, \d+ moths$/,
  yLabelRe: /^Dark moths \(%\)$/,
  rowRe: [/^\d+$/, /^\d+\.\d$/],
  tol: [0.5, 0.06],
  minRows: 3,
  reset: page => page.evaluate(() => { window.ns.useExample('moths', true); window.loop.reset(); }),
  run: (page, long) => page.evaluate(long => { window.loop.step(long ? 3 * 150 : 3 * 12); }, !!long),
  lastRow: page => page.evaluate(() => { const d = window.ns.rec.data(); const r = d[d.length - 1]; return [r.t, r.vals.dark]; }),
  extra: async (page, { ok, eq }) => {
    /* one generation is a start and nothing else: still "Run the sim first" */
    await page.evaluate(() => { window.ns.useExample('moths', true); window.loop.reset(); });
    eq(await page.evaluate(() => [document.getElementById('data').textContent, document.getElementById('data').disabled]), ['Run the sim first', true], 'generation 0 alone is not a run');
    await page.evaluate(() => { window.loop.step(2); });
    eq(await page.evaluate(() => document.getElementById('data').textContent), 'Run the sim first', 'two phases of the first generation are not a second row yet');
    await page.evaluate(() => { window.loop.step(1); });
    eq(await page.evaluate(() => document.getElementById('data').textContent), 'Data', 'a whole generation is');
    /* the Finches example: mean beak depth in mm to two places */
    await page.evaluate(() => { window.ns.useExample('finches', true); window.loop.reset(); window.loop.step(3 * 8); });
    const t = await page.evaluate(() => window.simData.table());
    eq(t.header, ['Generation', 'Mean beak depth (mm)'], 'finches: the column is the mean beak depth, in mm');
    ok(t.rows.length >= 3 && t.rows.every(r => r[1] > 5 && r[1] < 15), 'with beak depths in the model\'s range: ' + JSON.stringify(t.rows.slice(0, 3)));
    ok(/^\d+\.\d\d$/.test((await page.evaluate(() => window.simData.table().tsv())).split('\n')[1].split('\t')[1]), 'to two decimal places');
    await page.evaluate(() => { window.ns.useExample('moths', true); window.loop.reset(); });
  }
});
