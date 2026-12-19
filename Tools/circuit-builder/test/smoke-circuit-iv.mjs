// smoke-circuit-iv.mjs — the I-V graph on 149 Circuit Builder in a real browser (wishlist WS21, AI-427).
//
//   node Tools/circuit-builder/test/smoke-circuit-iv.mjs   (npm run test:circuit-iv)
//
// What it holds. A 20 ohm resistor built on the board and swept: every plotted point is I = V / 20 to 1e-9 (the
// expected numbers are worked here from Ohm's law, not read from the solver), the x axis is the voltage across the
// part, there are 25 points from 0 to 6 V in 0.25 V steps, the dashed reference curve passes 0.45 A at 4.5 V and every
// one of its points is V / (10 (0.3 + 0.7 sqrt(V / 4.5))), the slope is said to be 1 / R, and the board and its battery
// are NOT changed by the sweep (same parts, same 3 V). A bulb: its line is 1 / 10 A per V. Two parts (a 20 ohm resistor
// and a 50 ohm one in series with a 3 V battery) are drawn together, the second where it was measured, and the line of
// the 50 ohm is flatter. The graph follows the board (a resistor changed to 50 ohm redraws it; a deleted part clears
// it), a battery-less board says so, the prediction veil hides the box, the canvas is not blank. THE LAYOUT, at 1280x720,
// 1920x1080 and 1024x768: the plot is drawn at its own size (24 px type as drawn), inside the column, each legend line
// inside the canvas and clear of the "Current (A)" title, nothing in the side column leaves it (the board suite's
// layout check), no sideways scroll; and at 360 px wide the page does not scroll sideways with the graph shown.
// Axe clean in both themes, nothing stored, nothing offsite. Run it again with FONTCONFIG_FILE pointing at a
// DejaVu-only fonts.conf (as CI). Exits 1 on any failure.
//
// Port 10461.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { layoutProblems } from './_layout.mjs';

const PORT = 10461;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/149-circuit-builder.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= tol;

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const iv = () => page.evaluate(() => { const d = window.cb.iv(); return { ran: d.ran, data: d.data, texts: d.texts, names: d.names, w: d.w, series: d.series }; });
  const last = () => page.evaluate(() => window.live.last());
  /* a loop on the board: a battery (+ at the left) and the parts in a row on row 3, wired round the outside */
  const build = (parts, volts = 3) => page.evaluate(([parts, volts, N0]) => {
    const B = window.CircuitBoard, c = window.cb, N = (col, row) => row * 18 + col;
    c.load('empty');
    c.state.volts = volts;
    c.placeAt('battery', N(2, 6), 0);
    let col = 5;
    for (const [type, ohms] of parts) { c.state.ohms = ohms || 10; c.placeAt(type, N(col, 2), 0); col += 3; }
    const net = c.state.net;
    B.lay(net, N(2, 6), N(2, 2)); B.lay(net, N(2, 2), N(5, 2));
    for (let k = 0; k < parts.length - 1; k++) B.lay(net, N(6 + 3 * k, 2), N(8 + 3 * k, 2));
    B.lay(net, N(col - 2, 2), N(col, 2)); B.lay(net, N(col, 2), N(col, 8)); B.lay(net, N(col, 8), N(3, 8)); B.lay(net, N(3, 8), N(3, 6));
    c.refresh();
  }, [parts, volts, 0]);
  const partId = name => page.evaluate(name => window.cb.state.net.parts.find(p => p.name === name).id, name);
  const boardJson = () => page.evaluate(() => JSON.stringify(window.cb.state.net));

  /* ── a 20 ohm resistor on 3 V, swept ── */
  await build([['resistor', 20]]);
  ok(await page.evaluate(() => document.getElementById('ivWrap').hidden), 'before a sweep there is no graph');
  eq(await page.evaluate(() => [...document.querySelectorAll('#ivPart option')].map(o => o.textContent)), ['Resistor (20 Ω)'], 'Part to sweep lists the resistor and its value');
  eq(await page.evaluate(() => [...document.querySelectorAll('#ivPart2 option')].map(o => o.textContent)), ['Nothing', 'Resistor (20 Ω)'], 'Compare with starts at Nothing');
  const board0 = await boardJson();
  await page.click('#ivSweep');
  await settle(page, 150);
  let d = await iv();
  ok(d.ran && d.data && d.data.records.length === 25, 'a sweep gives 25 points (0 to 6 V in 0.25 V steps)');
  d.data.records.forEach((r, k) => {
    const V = k * 0.25;   /* one resistor on the battery: the voltage across it is the battery's (less 1 part in 1e10 for the battery's 1e-9 ohm inside) */
    ok(near(r.t, V, 1e-9), `point ${k}: x is ${V} V (got ${r.t})`);
    ok(near(r.vals.a, V / 20, 1e-9), `point ${k}: I = V / 20 = ${V / 20} (got ${r.vals.a})`);
    ok(near(r.vals.ref, r.t === 0 ? 0 : r.t / (10 * (0.3 + 0.7 * Math.sqrt(r.t / 4.5))), 1e-12), `point ${k}: the reference bulb at ${V} V (got ${r.vals.ref})`);
    ok(r.vals.b === null, `point ${k}: no second part`);
  });
  ok(near(d.data.records.find(r => Math.abs(r.t - 4.5) < 1e-6).vals.ref, 0.45, 1e-8), 'the reference curve passes 0.45 A at 4.5 V');
  ok(near(d.data.slope, 1 / 20, 1e-9), `the slope is 1/20 = 0.05 A per V (got ${d.data.slope})`);
  eq(d.texts[0], 'Resistor (20 Ω): a straight line. Its slope is 0.050 A per V, which is 1 ÷ R = 1 ÷ 20 Ω.', 'and it is said: slope 1 / R');
  ok(d.texts.some(t => /^Dashed curve: a real filament bulb, a model/.test(t)) && d.texts.some(t => /reached 6\.00 V/.test(t)), 'the reference is labelled a model, and the part’s top voltage is said');
  eq(await boardJson(), board0, 'the board is exactly as it was: the sweep changed nothing');
  eq(await page.evaluate(() => window.cb.state.net.parts[0].value.V), 3, 'the board’s battery is still 3 V');
  ok(/^I-V graph\. Resistor \(20/.test(await last()), 'the sweep is announced');
  eq(await page.evaluate(() => [document.getElementById('ivWrap').hidden, document.getElementById('ivPlot').getAttribute('role'), document.getElementById('ivPlot').getAttribute('aria-label')]),
    [false, 'img', 'Graph of current in amperes against voltage in volts for Resistor, with a dashed reference curve for a real filament bulb.'], 'the canvas is a named image');
  ok(await page.evaluate(() => { const c = document.getElementById('ivPlot'), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < x.length; i += 4) if (x[i] > 0) n++; return n > 800; }), 'the plot is drawn (not blank)');

  /* ── the graph follows the board ── */
  const rid = await partId('Resistor');
  await page.evaluate(id => { window.cb.act(id); }, rid);
  await page.evaluate(() => window.panel.set('ohms', '50'));
  await settle(page, 100);
  d = await iv();
  ok(near(d.data.slope, 1 / 50, 1e-9) && /50 Ω/.test(d.texts[0]), 'the resistor changed to 50 ohm: the graph is drawn again with slope 1/50');
  eq(await page.evaluate(() => document.querySelector('#ivPart option').textContent), 'Resistor (50 Ω)', 'and the menu shows 50 ohm');
  await page.evaluate(() => window.panel.set('ohms', '20'));
  await page.click('#delete');
  await settle(page, 100);
  ok(await page.evaluate(() => document.getElementById('ivWrap').hidden && document.getElementById('ivSweep').disabled && document.getElementById('ivRead').textContent === ''), 'the part deleted: the graph goes and Sweep is off');
  await page.click('#undo');
  eq(await page.evaluate(() => [document.getElementById('ivSweep').disabled]), [false], 'Undo: Sweep is on again');

  /* ── a bulb: a fixed 10 ohm on the board ── */
  await build([['bulb']]);
  await page.click('#ivSweep');
  d = await iv();
  d.data.records.forEach((r, k) => ok(near(r.vals.a, k * 0.25 / 10, 1e-9), `bulb point ${k}: I = V / 10`));
  ok(near(d.data.slope, 0.1, 1e-9) && /a fixed 10 Ω, so its line is straight too\. Its slope is 0\.100 A per V/.test(d.texts[0]), 'the board’s bulb is a straight 0.100 A per V line');
  ok(near(d.data.records.find(r => Math.abs(r.t - 4.5) < 1e-6).vals.a, 0.45, 1e-8) && near(d.data.records.find(r => Math.abs(r.t - 4.5) < 1e-6).vals.ref, 0.45, 1e-8), 'at 4.5 V the bulb and the reference agree: 0.45 A');

  /* ── two parts: 20 ohm and 50 ohm in series on 3 V ── */
  await build([['resistor', 20], ['resistor', 50]], 6);
  const r20 = await partId('Resistor'), r50 = await partId('Resistor 2');
  await page.selectOption('#ivPart', r20);
  await page.selectOption('#ivPart2', r50);
  await page.click('#ivSweep');
  await settle(page, 100);
  d = await iv();
  eq(d.series, ['Resistor', 'Real bulb (model)', 'Resistor 2'], 'three series: the first part, the reference, the second part');
  d.data.records.forEach((r, k) => {
    const I = k * 0.25 / 70;   /* 20 + 50 ohm in series on the swept battery (the tray's 6 V choice is the board's own value) */
    ok(near(r.t, 20 * I, 1e-9) && near(r.vals.a, I, 1e-9), `series point ${k}: ${20 * I} V across the 20 ohm, ${I} A`);
    if (r.t <= 50 * 6 / 70 + 1e-12) ok(near(r.vals.b, r.t / 50, 1e-9), `series point ${k}: the 50 ohm at the same voltage carries ${r.t / 50} A (got ${r.vals.b})`);
  });
  ok(near(d.data.slope, 1 / 20, 1e-9), 'the 20 ohm line has slope 0.05');
  ok(d.texts.length === 5 && /^Resistor 2 \(50 Ω\): a straight line\. Its slope is 0\.020 A per V/.test(d.texts[1]), 'the 50 ohm is said to have slope 0.020: flatter');
  eq(await page.evaluate(() => window.cb.state.net.parts[0].value.V), 6, 'the battery on the board stays at the 6 V it was given');

  /* ── a resistor behind an open switch: no current, and it is not said to be 1 / R ── */
  await build([['switch'], ['resistor', 20]], 3);
  await page.click('#ivSweep');
  await settle(page, 100);
  d = await iv();
  ok(d.data.records.every(r => r.vals.a === 0 && r.t === 0), 'behind an open switch the resistor has no voltage and no current');
  ok(/there is no voltage across it/.test(d.texts[0]), 'and the text says so, not "1 / R"');
  await page.selectOption('#ivPart', await partId('Resistor'));
  ok(d.texts.every(t => !/1 ÷ R/.test(t)), 'no slope of 1 / R is claimed');

  /* ── no battery; the prediction veil ── */
  await page.evaluate(() => { const c = window.cb; c.load('empty'); c.placeAt('resistor', 40, 0); c.refresh(); });
  eq(await page.evaluate(() => document.getElementById('ivSweep').disabled), true, 'a board with no battery: Sweep is off');
  await build([['resistor', 20]]);
  await page.click('#ivSweep');
  await page.evaluate(() => { const c = window.cb, net = c.state.net; const k = net.parts.findIndex(p => p.type === 'battery'); net.parts.splice(k, 1); c.refresh(); });
  await settle(page, 100);
  ok(await page.evaluate(() => document.getElementById('ivWrap').hidden && document.getElementById('ivSweep').disabled), 'the battery taken off a swept board: the graph is cleared');
  await build([['resistor', 20]]);
  await page.click('#predict');
  ok(await page.evaluate(() => document.getElementById('ivBox').classList.contains('sim-veiled')), 'a prediction in the air veils the I-V box (it would show the answer)');
  await page.click('#predict');
  await page.evaluate(() => window.gate && window.gate.close && window.gate.close());

  /* ── the layout, three screens ── */
  async function layout(tag, w, h) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 250);
    await build([['resistor', 20], ['resistor', 50]], 6);
    await page.selectOption('#ivPart', await partId('Resistor'));
    await page.selectOption('#ivPart2', await partId('Resistor 2'));
    await page.click('#ivSweep');
    await settle(page, 150);
    await page.locator('#ivBox').scrollIntoViewIfNeeded();
    const m = await page.evaluate(() => {
      const c = document.getElementById('ivPlot'), panel = document.getElementById('panel'), box = document.getElementById('ivBox');
      const r = c.getBoundingClientRect(), pr = panel.getBoundingClientRect(), br = box.getBoundingClientRect();
      const d = window.cb.iv();
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = '24px system-ui, sans-serif';
      const right = 24 * 0.8, titleW = ctx.measureText('Current (A)').width;
      /* the legend: one line a series down the top right, each its text, a 6 px gap and a 34 px line */
      const legend = d.series.map((s, i) => ({ s, left: d.w - right - ctx.measureText(s).width - 6 - 34, row: i }));
      return { canvas: [r.left, r.right, r.top, r.bottom], panel: [pr.left, pr.right], box: [br.left, br.right], cssW: c.clientWidth, logical: d.w, backing: c.width, scrollX: document.documentElement.scrollWidth - document.documentElement.clientWidth, title: titleW, legend };
    });
    ok(m.canvas[0] >= m.panel[0] - 0.5 && m.canvas[1] <= m.panel[1] + 0.5 && m.canvas[0] >= m.box[0] - 0.5 && m.canvas[1] <= m.box[1] + 0.5, `${tag}: the plot is inside the column and its box`);
    ok(Math.abs(m.cssW - m.logical) <= 1, `${tag}: the plot is shown at its own size, so its 24 px type is 24 px (drawn ${m.logical}, shown ${m.cssW})`);
    ok(m.logical >= 300, `${tag}: the plot is at least 300 px wide (${m.logical})`);
    m.legend.forEach(l => ok(l.left >= 0 && (l.row > 0 || l.left > m.title + 8), `${tag}: the legend line "${l.s}" is inside the canvas and clear of the title (starts at ${l.left.toFixed(0)}, title ends at ${(4 + m.title).toFixed(0)})`));
    ok(m.scrollX <= 0, `${tag}: no sideways scroll`);
    const bad = await page.evaluate(layoutProblems, { tag, w });
    eq(bad, [], `${tag}: the side column's text is inside it (the board suite's check, with the graph shown)`);
    return m;
  }
  const sizes = {};
  for (const [w, h] of VIEWS) sizes[w] = (await layout(`${w}x${h}`, w, h)).logical;
  ok(sizes[1280] >= 300 && sizes[1024] >= 300, `the plot is wide enough at 1280 and 1024 (${JSON.stringify(sizes)})`);

  /* ── 360 px wide ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 250);
  await page.click('#ivSweep');
  await settle(page, 150);
  const narrow = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.getElementById('ivPlot').clientWidth, document.getElementById('ivWrap').clientWidth]);
  ok(narrow[0] <= narrow[1], `360 px wide with the graph shown: the page does not scroll sideways (${narrow[0]} <= ${narrow[1]})`);
  ok(narrow[2] <= narrow[3] + 1, `360 px wide: the plot fits its box (${narrow[2]} <= ${narrow[3]})`);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settle(page, 200);

  /* ── axe, both themes; nothing stored; nothing offsite ── */
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the graph shown (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  await build([['resistor', 20], ['resistor', 50]], 6);
  await page.click('#ivSweep');
  await settle(page, 150);
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the graph shown (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-circuit-iv: ${passed} passed, ${failed} FAILED` : `smoke-circuit-iv: ${passed} passed`);
process.exit(failed ? 1 : 0);
