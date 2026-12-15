// smoke-we-data.mjs — 114 Wave Explorer's Data button (WS01 part b, AI-377): the marked dot's displacement against time to
// 038 Data Chart Builder or the clipboard, in a real browser. The checks every sim's Data button shares are in
// Tools/sim-kit/test/_data-sim-suite.mjs; this file adds 114's own: a scatter of time against the displacement of the
// marked dot in the sim's own units, the column named for the dot, the title naming the wave and its numbers, and a new
// marked dot or a changed setting renaming and rewriting the table.
//
//   node Tools/wave-explorer/test/smoke-we-data.mjs   (npm run test:we-data-smoke)
//
// Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Port 9993. Exits 1 on any failure.
import { runDataSuite } from '../../sim-kit/test/_data-sim-suite.mjs';

await runDataSuite({
  tag: '114', port: 9993, file: '114-wave-explorer.html', slug: 'wave-explorer',
  head: ['Time (s)', 'Displacement of dot 10 (units)'],
  chartType: 'scatter',
  titleRe: /^Wave explorer: transverse wave, \d+\.\d\d Hz, wavelength \d+\.\d\d m, dot 10$/,
  yLabelRe: /^Displacement \(units\)$/,
  rowRe: [/^\d+\.\d\d$/, /^-?\d+\.\d\d$/],
  tol: [0.011, 0.011],
  minRows: 20,
  reset: page => page.evaluate(() => { window.loop.reset(); }),
  run: (page, long) => page.evaluate(long => { window.loop.step(long ? 60 * 40 : 180); }, !!long),
  lastRow: page => page.evaluate(() => { const d = window.rec.data(); const r = d[d.length - 1]; return [r.t, r.vals.y]; }),
  extra: async (page, { ok, eq }) => {
    await page.evaluate(() => { window.loop.reset(); window.loop.step(120); });
    /* a new marked dot renames the column and rewrites the numbers */
    const before = await page.evaluate(() => window.simData.table());
    await page.evaluate(() => window.we.apply(window.we.setup({ mark: 5 })));
    const after = await page.evaluate(() => window.simData.table());
    eq(after.header, ['Time (s)', 'Displacement of dot 5 (units)'], 'the marked dot changes: the column is named for the new one');
    ok(JSON.stringify(after.rows) !== JSON.stringify(before.rows), 'and its numbers are the new dot\'s');
    /* longitudinal: the title says so */
    await page.evaluate(() => { window.we.apply(window.we.setup({ type: 'longitudinal', mark: 10 })); window.loop.step(60); });
    await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push({ u }); return {}; }; });
    await page.evaluate(() => window.simData.send());
    const sent = await page.evaluate(() => StateLink.decodeState(new URL(window.__opened[0].u).searchParams.get('chart')));
    ok(/^Wave explorer: longitudinal wave, \d+\.\d\d Hz, wavelength \d+\.\d\d m, dot 10$/.test(sent.title), 'a longitudinal wave says so in the title: ' + sent.title);
  }
});
