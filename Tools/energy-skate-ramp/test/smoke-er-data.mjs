// smoke-er-data.mjs — 144 Energy Skate Ramp's Data button (WS01 part b, AI-377): the run's three energies against time to
// 038 Data Chart Builder or the clipboard, in a real browser. The checks every sim's Data button shares are in
// Tools/sim-kit/test/_data-sim-suite.mjs (which says what they are); this file adds 144's own columns and numbers: a
// scatter of time against kinetic, potential and thermal energy in joules (the plot's own three series), the title naming
// the mass, the track, the place and the friction, a friction run whose thermal column grows, and a link that stays inside
// 7,500 characters however long the run.
//
//   node Tools/energy-skate-ramp/test/smoke-er-data.mjs   (npm run test:er-data-smoke)
//
// Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Port 9991. Exits 1 on any failure.
import { runDataSuite } from '../../sim-kit/test/_data-sim-suite.mjs';

await runDataSuite({
  tag: '144', port: 9991, file: '144-energy-skate-ramp.html', slug: 'energy-skate-ramp',
  head: ['Time (s)', 'Kinetic energy (J)', 'Potential energy (J)', 'Thermal energy (J)'],
  chartType: 'scatter',
  titleRe: /^Energy skate ramp: 50 kg, half-pipe on Earth, friction 0\.00$/,
  yLabelRe: /^Energy \(J\)$/,
  rowRe: [/^\d+\.\d\d$/, /^-?\d+\.\d$/, /^-?\d+\.\d$/, /^-?\d+\.\d$/],
  tol: [0.011, 0.06, 0.06, 0.06],
  minRows: 20,
  reset: page => page.evaluate(() => { window.loop.reset(); }),
  run: (page, long) => page.evaluate(long => { window.loop.step(long ? 6000 : 720); }, !!long),
  lastRow: page => page.evaluate(() => { const d = window.rec.data(); const r = d[d.length - 1]; return [r.t, r.vals.ke, r.vals.pe, r.vals.eth]; }),
  extra: async (page, { ok, eq }) => {
    /* friction: the thermal energy column grows, and the title says so */
    await page.evaluate(() => { window.loop.reset(); window.er.setScene({ mass: 50, startH: 5, mu: 0.1 }); window.loop.step(600); });
    const t = await page.evaluate(() => window.simData.table());
    await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push({ u }); return {}; }; });
    await page.evaluate(() => window.simData.send());
    const sent = await page.evaluate(() => StateLink.decodeState(new URL(window.__opened[0].u).searchParams.get('chart')));
    eq(sent.title, 'Energy skate ramp: 50 kg, half-pipe on Earth, friction 0.10', 'the title carries the friction');
    ok(t.rows.length >= 20 && t.rows[t.rows.length - 1][3] > t.rows[0][3] + 100, 'a friction run: the thermal column grows from ' + t.rows[0][3] + ' to ' + t.rows[t.rows.length - 1][3] + ' J');
    ok(t.rows.every(r => Math.abs(r[1] + r[2] + r[3] - (t.rows[0][1] + t.rows[0][2] + t.rows[0][3])) < 1), 'and kinetic + potential + thermal is the same total in every row (to 1 J)');
    eq(await page.evaluate(() => { window.er.setScene({ mass: 50, startH: 5, mu: 0 }); window.loop.step(240); return window.simData.table().header; }), ['Time (s)', 'Kinetic energy (J)', 'Potential energy (J)', 'Thermal energy (J)'], 'friction off again, the same header');
  }
});
