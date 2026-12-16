// smoke-sm-data.mjs — 139 States of Matter's Data button (WS01 part b, AI-377): the heating curve drawn so far, energy added
// (J per gram) against temperature (C), to 038 Data Chart Builder or the clipboard, in a real browser. The checks every sim's
// Data button shares are in Tools/sim-kit/test/_data-sim-suite.mjs; this file adds 139's own. It has no recorder, so the rows
// come from the model: every 10 J/g up to the most reached (wider, 20, 30..., when that would pass 190 rows) with each corner
// of the curve in them, so a flat part starts and ends where it does; of the substance being heated; and the button waits
// while the mystery substance's melting and boiling points are hidden (the plateaus' temperatures would give them away),
// saying why, and comes back at Reveal. Ethanol's solid specific heat is 1.4 J/g/K (AI-377: it was 0.97, about 30 percent low).
//
//   node Tools/states-of-matter/test/smoke-sm-data.mjs   (npm run test:sm-data-smoke)
//
// Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Port 9994. Exits 1 on any failure.
/* global StatesModel -- the page's global, read inside page.evaluate() */
import { runDataSuite } from '../../sim-kit/test/_data-sim-suite.mjs';

await runDataSuite({
  tag: '139', port: 9994, file: '139-states-of-matter.html', slug: 'states-of-matter',
  head: ['Energy added (J/g)', 'Temperature (°C)'],
  chartType: 'scatter',
  titleRe: /^Heating curve of 1 gram of water$/,
  yLabelRe: /^Temperature \(°C\)$/,
  rowRe: [/^\d+\.\d$/, /^-?\d+\.\d$/],
  tol: [0.06, 0.06],
  minRows: 20,
  reset: page => page.evaluate(() => { window.loop.reset(); }),
  run: (page, long) => page.evaluate(long => { const q = long ? 3000 : 500; window.sm.setRun(q, q, 0, 1); }, !!long),
  lastRow: page => page.evaluate(() => [window.sm.state.reached, StatesModel.stateAt(window.sm.state.reached, window.sm.sub()).T]),
  extra: async (page, { ok, eq, btn }) => {
    const col = (t, i) => t.rows.map(r => r[i]);
    /* water to 1000 J/g: a row every 10, and every corner (41.8, 375.8, 794.2 is boiling's start: Q3) in it */
    await page.evaluate(() => window.sm.setRun(1000, 1000, 0, 1));
    let t = await page.evaluate(() => window.simData.table());
    const b = await page.evaluate(() => StatesModel.breakpoints(StatesModel.water()));
    ok([b.Q1, b.Q2, b.Q3].every(q => col(t, 0).includes(q)), 'every corner of the curve is a row: ' + [b.Q1, b.Q2, b.Q3].join(', '));
    eq(t.rows[0], [0, -20], 'it starts at 0 J/g and -20 C');
    eq([t.rows[t.rows.length - 1][0]], [1000], 'and ends at the most reached');
    ok(t.rows.filter(r => r[0] >= b.Q1 && r[0] <= b.Q2).every(r => r[1] === 0), 'every row on the melting plateau is 0 C');
    ok(col(t, 0).every((q, i, a) => i === 0 || q > a[i - 1]), 'the energies are in order, none twice');
    /* a long way: wider steps, never more than 200 rows */
    await page.evaluate(() => window.sm.setRun(3094, 3094, 0, 1));
    t = await page.evaluate(() => window.simData.table());
    ok(t.rows.length > 100 && t.rows.length <= 200, 'a whole water curve is between 100 and 200 rows: ' + t.rows.length);
    ok(t.rows[t.rows.length - 1][1] === 120, 'and ends at 120 C');
    /* cooling back does not shorten it: the curve drawn so far is what is sent */
    await page.evaluate(() => window.sm.setRun(200, 3094, 0, -1));
    eq((await page.evaluate(() => window.simData.table())).rows.length, t.rows.length, 'the cursor taken back leaves the curve drawn so far as it was');

    /* ethanol: its own substance, its own title and the corrected solid specific heat */
    await page.evaluate(() => window.sm.apply({ substance: 'ethanol', Tm: 0, Tb: 100, lo: 20, hi: 20, hidden: false, Q: 300, reached: 300, heater: 0, arrows: false }));
    eq(await page.evaluate(() => [window.sm.sub().id, StatesModel.substance('ethanol').cS]), ['ethanol', 1.4], 'ethanol is heated, its solid specific heat 1.4 J/g/K');
    t = await page.evaluate(() => window.simData.table());
    ok(col(t, 0).includes(28) && t.rows.find(r => r[0] === 28)[1] === -114, 'the solid ethanol corner is at 28 J/g (1.4 x 20 C) and -114 C: ' + JSON.stringify(t.rows.find(r => r[0] === 28)));
    eq(t.rows[0], [0, -134], 'ethanol starts at -134 C');
    ok(/1\.4 J\/g\/K is approximate/.test(await page.evaluate(() => StatesModel.substance('ethanol').source)), 'the source text calls the solid value approximate');
    await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push({ u }); return {}; }; });
    await page.evaluate(() => window.simData.send());
    const sent = await page.evaluate(() => StateLink.decodeState(new URL(window.__opened[0].u).searchParams.get('chart')));
    eq(sent.title, 'Heating curve of 1 gram of ethanol', 'the title names the substance');
    /* the dashed comparison is not sent */
    await page.evaluate(() => window.sm.apply({ substance: 'water', cmp: 'ethanol', Tm: 0, Tb: 100, lo: 20, hi: 20, hidden: false, Q: 500, reached: 500, heater: 0, arrows: false }));
    eq((await page.evaluate(() => window.simData.table())).rows[0], [0, -20], 'with a comparison drawn, the table is the substance heated (water from -20 C)');

    /* the mystery substance, its points hidden: nothing leaves until Reveal */
    await page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 60, Tb: 140, lo: 20, hi: 20, hidden: true, Q: 300, reached: 300, heater: 0, arrows: false }));
    /* the suite's last check left the clipboard refusing: a plain stand-in that remembers what it was given */
    await page.evaluate(() => { let held = 'SENTINEL'; navigator.clipboard.writeText = t => { held = t; return Promise.resolve(); }; navigator.clipboard.readText = () => Promise.resolve(held); });
    eq(await btn(), ['Data', true], 'mystery, points hidden: the button is disabled');
    ok(/Reveal them first/.test(await page.getAttribute('#data', 'title') || ''), 'its title says to reveal the points first: ' + await page.getAttribute('#data', 'title'));
    ok(await page.evaluate(() => window.simData.send()) === null && await page.evaluate(() => window.simData.copy()) === false, 'nothing is sent or copied');
    eq(await page.evaluate(() => navigator.clipboard.readText()), 'SENTINEL', 'the clipboard is as it was');
    await page.click('#ask');
    ok(/prediction is open/.test(await page.getAttribute('#data', 'title') || ''), 'a question up (it switches to water) gives the prediction reason: ' + await page.getAttribute('#data', 'title'));
    await page.evaluate(() => window.gate.close());
    await page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 60, Tb: 140, lo: 20, hi: 20, hidden: true, Q: 300, reached: 300, heater: 0, arrows: false }));
    eq((await btn())[1], true, 'hidden again: disabled');
    await page.click('[data-sim-control="reveal"] button');
    await page.waitForTimeout(80);
    eq(await btn(), ['Data', false], 'Reveal: the button is Data and enabled');
    ok(!(await page.getAttribute('#data', 'title')), 'with no title left over');
    t = await page.evaluate(() => window.simData.table());
    ok(t.rows.some(r => r[1] === 60) && t.rows.some(r => r[1] === 140) === false && t.rows[0][1] >= 40 && t.rows[0][1] <= 50, 'a revealed mystery sends its curve: starts a margin under 60 C, reached 300 J/g: ' + JSON.stringify(t.rows.slice(0, 2)));
    await page.click('[data-sim-control="hide"] button');
    await page.waitForTimeout(80);
    eq((await btn())[1], true, 'Hide: disabled again');
    await page.evaluate(() => window.sm.apply({ substance: 'water', cmp: '', Tm: 0, Tb: 100, lo: 20, hi: 20, hidden: false, Q: 500, reached: 500, heater: 0, arrows: false }));
  }
});
