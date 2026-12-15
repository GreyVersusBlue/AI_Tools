// smoke-fm-data.mjs — 140 Forces & Motion's Data button (WS01 part a, AI-373): SimKit.mountData and the
// 140 -> 038 handoff in a real browser.
//
//   node Tools/forces-and-motion/test/smoke-fm-data.mjs   (npm run test:fm-data-smoke)
//
// What it holds: the button reads "Run the sim first" and is disabled while the recorder has under two samples,
// and "Data" once the cart has run; it is disabled while a prediction is up and not revealed (nothing veiled
// leaves the page) and comes back at the reveal. The menu is reachable by keyboard (Enter opens it with focus on
// its first item, Escape puts it away and focus back on the button). "Open in Data Chart Builder" opens 038's
// page with ?chart= (window.open stubbed, as the other handoff suites do, then the link opened in a page of its
// own) and 038 draws a scatter of time against position, velocity and acceleration with the sim's column names,
// title and y-axis name; a long run goes with at most 200 rows and a link of at most 7,500 characters, and the
// message says how many rows. A real (unstubbed) tab opens too and 038 draws from it. "Copy as table" puts a TSV
// with the header row on the clipboard and says "Copied N rows"; a clipboard that refuses shows the table
// selected in a textarea for Ctrl+C. Layout: at 1280x720, 1920x1080, 1024x768 and 360x740 the toolbar's
// buttons do not overlap with either label, the open menu is inside the window with its text inside it, and at
// 360 px nothing scrolls sideways. Axe clean with the menu open, light and dark; nothing stored; no errors;
// nothing offsite. Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
//
// The real-tab case below uses no window.open stub: it asserts the tab, the chart, that no "blocked" sentence
// shows and that the tab's window.opener is null (Handoffs.open() used to pass 'noopener', for which
// window.open() returns null, so every handoff said the tab was blocked; fixed in AI-374).
//
// Port 9950. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9950;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/140-forces-and-motion.html';
const HEAD = ['Time (s)', 'Position (m)', 'Velocity (m/s)', 'Acceleration (m/s²)'];

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720, permissions: ['clipboard-read', 'clipboard-write'] });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const btn = () => page.evaluate(() => { const b = document.getElementById('data'); return [b.textContent, b.disabled]; });
  const steps = n => page.evaluate(n => { window.loop.step(n); window.fm.refresh(); }, n);

  /* ── the button follows the run ── */
  eq(await btn(), ['Run the sim first', true], 'on load (one sample, the cart at rest) the button says "Run the sim first" and is disabled');
  await page.evaluate(() => window.fm.setParams({ F: 6 }));
  await steps(60);
  eq(await btn(), ['Data', false], 'after half a second of steps it says Data');
  await page.click('#reset');
  eq(await btn(), ['Run the sim first', true], 'Reset clears the run, and the button says so again');
  await page.click('#play');
  await page.waitForFunction(() => window.loop.time > 0.3, null, { timeout: 20000 });
  await page.click('#play');
  eq(await btn(), ['Data', false], 'Play for a moment and it is Data again');

  /* ── a prediction veils, so the button waits for the reveal ── */
  await page.click('#ask');
  eq(await btn(), ['Data', true], 'a question up: disabled');
  ok(/prediction is open/.test(await page.getAttribute('#data', 'title') || ''), 'and its title says why');
  ok(await page.evaluate(() => window.simData.send()) === null, 'send() while a question is up sends nothing');
  await page.click('[data-sim-part="reveal"]');
  await page.evaluate(() => window.loop.pause('user'));
  await settle(page, 50);
  eq(await btn(), ['Run the sim first', true], 'revealed: the question set up a fresh cart, so there is no run yet');
  await page.evaluate(() => window.gate.show('small'));
  eq(await btn(), ['Data', true], 'another question up: disabled (a question up wins over an empty run)');
  await page.evaluate(() => window.gate.reveal());
  await settle(page, 50);
  eq(await btn(), ['Data', false], 'its reveal runs the cart for a second: Data, enabled');
  await page.evaluate(() => window.gate.close());
  await page.evaluate(() => window.fm.preset('smooth'));
  await steps(600);

  /* ── the menu by keyboard ── */
  await page.focus('#data');
  await page.keyboard.press('Enter');
  eq(await page.evaluate(() => [document.querySelector('.sim-data-menu').hidden, document.getElementById('data').getAttribute('aria-expanded'), document.activeElement.textContent]),
    [false, 'true', 'Open in Data Chart Builder'], 'Enter opens the menu, focus on its first item');
  eq(await page.evaluate(() => [...document.querySelectorAll('.sim-data-menu button')].map(b => b.textContent)), ['Open in Data Chart Builder', 'Copy as table'], 'two choices');
  await page.keyboard.press('Tab');
  eq(await page.evaluate(() => document.activeElement.textContent), 'Copy as table', 'Tab reaches the second');
  await page.keyboard.press('Escape');
  eq(await page.evaluate(() => [document.querySelector('.sim-data-menu').hidden, document.activeElement.id]), [true, 'data'], 'Escape puts it away, focus back on the button');
  await page.click('#data');
  await page.mouse.click(5, 700);
  ok(await page.evaluate(() => document.querySelector('.sim-data-menu').hidden), 'a click elsewhere puts it away');
  eq(await page.evaluate(() => Object.keys(window.SimKit).filter(k => k === 'table' || k === 'mountData')), ['table', 'mountData'], 'the kit exports table and mountData');

  /* ── Open in Data Chart Builder: the link ── */
  await page.evaluate(() => { window.__opened = []; window.open = (u, n, f) => { window.__opened.push({ u, n, f }); return {}; }; });
  await page.click('#data');
  await page.click('[data-sim-part="open-chart"]');
  const opened = await page.evaluate(() => window.__opened);
  eq(opened.length, 1, 'one tab');
  ok(opened[0] && opened[0].u.startsWith(BASE + '/Tools/038-data-chart-builder.html?chart='), "at 038's page with ?chart=: " + (opened[0] && opened[0].u.slice(0, 90)));
  ok(/Opened this run’s numbers in Data Table → Chart Builder in a new tab\. .* \d+ (of its \d+ )?rows(, taken evenly,)? went with it\./.test(await page.textContent('#shareNote')), 'the note says so and how many rows: ' + await page.textContent('#shareNote'));
  const payload = await page.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('chart')), opened[0].u);
  const lines = payload.data.split('\n');
  eq(lines[0].split('\t'), HEAD, 'the table\'s header row: time, position, velocity and acceleration, each with its units');
  eq([payload.chartType, payload.hasHeaders, payload.scatterX, payload.scatterY, payload.scatterYs], ['scatter', true, 0, 1, [2, 3]], 'a scatter: x is time, y position, velocity and acceleration as extra series');
  ok(lines.length - 1 >= 100 && lines.length - 1 <= 200, 'a 2.5 s run sends between 100 and 200 rows: ' + (lines.length - 1));
  ok(/^0\.00\t0\.00\t0\.00\t\d+\.\d\d$/.test(lines[1]), 'the first row is the start: 0 s, 0 m, 0 m/s, the push\'s acceleration: ' + JSON.stringify(lines[1]));
  const last = lines[lines.length - 1].split('\t').map(Number);
  const now = await page.evaluate(() => [window.loop.time, window.fm.state.x, window.fm.state.v]);
  ok(Math.abs(last[0] - now[0]) < 0.02 && Math.abs(last[1] - now[1]) < 0.02 && Math.abs(last[2] - now[2]) < 0.02, 'the last row is where the cart is: ' + last + ' / ' + now.map(n => n.toFixed(2)));
  ok(/^Forces and motion: 2(\.0)? kg/.test(payload.title) && /Position \(m\)/.test(payload.yLabel), 'the sim\'s title and y-axis name: ' + payload.title + ' / ' + payload.yLabel);

  /* 038 draws it */
  const chartOf = async p => p.evaluate(() => ({
    type: document.querySelector('input[name="chart-type"]:checked, input[id^="type-"]:checked')?.id,
    head: [...document.querySelectorAll('#preview-table th')].map(t => t.textContent.trim()),
    x: document.getElementById('scatter-x-col').selectedOptions[0]?.textContent,
    y: document.getElementById('scatter-y-col').selectedOptions[0]?.textContent,
    title: document.getElementById('chart-title').value,
    yLabel: document.getElementById('y-axis-label').value,
    svgText: [...document.querySelectorAll('#chart-stage svg text')].map(t => t.textContent).join('|'),
    marks: document.querySelectorAll('#chart-stage svg circle, #chart-stage svg rect, #chart-stage svg path, #chart-stage svg polygon').length
  }));
  const cp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await cp.goto(opened[0].u);
  await settle(cp, 600);
  const c = await chartOf(cp);
  eq([c.type, c.head, c.x, c.y], ['type-scatter', HEAD, 'Time (s)', 'Position (m)'], '038 opens a scatter of the table, x Time (s), y Position (m)');
  eq([c.title, c.yLabel], [payload.title, payload.yLabel], 'with the sim\'s title and y-axis name');
  ok(['Time (s)', 'Velocity (m/s)', 'Acceleration (m/s²)', payload.title].every(s => c.svgText.includes(s)) && c.marks > 100, 'and draws it: the axis, the legend, the title, ' + c.marks + ' marks');
  eq(await cp.evaluate(() => Object.keys(localStorage).filter(k => !/a11y/.test(k))), [], '038 saves nothing by itself');
  eq(cp.__errs, [], 'no errors on 038');
  await cp.close();

  /* a long run: at most 200 rows, the link inside its bound */
  await page.evaluate(() => { window.fm.preset('ice'); window.loop.step(240 * 12); window.fm.refresh(); });
  ok(await page.evaluate(() => window.rec.size()) > 600, 'a 12 s run keeps hundreds of samples: ' + await page.evaluate(() => window.rec.size()));
  eq((await page.evaluate(() => window.simData.table())).rows.length, 200, 'its table is 200 rows');
  const r = await page.evaluate(() => window.simData.send());
  ok(r && r.ok && r.rows <= 200 && r.rows >= 50, 'sent: ' + (r && r.rows) + ' rows');
  const longUrl = await page.evaluate(() => window.__opened[window.__opened.length - 1].u);
  ok(longUrl.length <= 7500, 'the link is inside the entry\'s 7,500: ' + longUrl.length);
  ok(new RegExp(' ' + r.rows + ' (of its \\d+ )?rows(, taken evenly,)? went with it\\.').test(await page.textContent('#shareNote')), 'and the note says how many rows: ' + await page.textContent('#shareNote'));

  /* the real tab */
  const real = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await real.goto(URL_PAGE); await settle(real, 300);
  await real.evaluate(() => { window.fm.setParams({ F: 6 }); window.loop.step(300); window.fm.refresh(); });
  await real.click('#data');
  const [tab] = await Promise.all([real.context().waitForEvent('page'), real.click('[data-sim-part="open-chart"]')]);
  await tab.waitForLoadState('load'); await settle(tab, 600);
  const rc = await chartOf(tab);
  eq([rc.type, rc.head], ['type-scatter', HEAD], 'a real new tab opens 038 with the run drawn');
  ok(!/blocked/i.test(await real.textContent('#shareNote')), 'and no "blocked" sentence beside it: ' + JSON.stringify(await real.textContent('#shareNote')));
  eq(await tab.evaluate(() => window.opener), null, 'the tab\'s window.opener is null');
  await tab.close(); await real.close();

  /* ── Copy as table ── */
  await page.evaluate(() => { window.fm.preset('coast'); window.loop.step(240 * 3); window.fm.refresh(); });
  await page.click('#data');
  await page.click('[data-sim-part="copy-table"]');
  await settle(page, 150);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  const cl = clip.split('\n');
  eq(cl[0].split('\t'), HEAD, 'Copy puts the header row on the clipboard');
  ok(cl.length - 1 >= 2 && cl.length - 1 <= 200 && cl.slice(1).every(l => l.split('\t').length === 4 && l.split('\t').every(v => /^-?\d+\.\d\d$/.test(v))), 'and up to 200 rows of four numbers to 2 places: ' + (cl.length - 1));
  eq(await page.evaluate(() => window.live.last()), 'Copied ' + (cl.length - 1) + ' rows and a header row. Paste them into a spreadsheet: each column lands in a column of its own.', 'and says "Copied N rows"');
  ok(await page.evaluate(() => document.querySelector('.sim-data-menu').hidden && document.activeElement.id === 'data'), 'the menu closes, focus back on the button');
  /* a clipboard that refuses: the table, selected, for Ctrl+C */
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); });
  await page.click('#data');
  await page.click('[data-sim-part="copy-table"]');
  await settle(page, 150);
  const fb = await page.evaluate(() => {
    const a = document.querySelector('[data-sim-part="table-text"]');
    return [a.closest('.sim-data-fallback').hidden, document.activeElement === a, a.selectionStart, a.selectionEnd === a.value.length, a.value === window.simData.table().tsv()];
  });
  eq(fb, [false, true, 0, true, true], 'a refused clipboard shows the whole table selected in a textarea');
  ok(/press Ctrl\+C/.test(await page.textContent('#shareNote')), 'and says to press Ctrl+C');
  await page.keyboard.press('Escape');

  /* ── layout ── */
  const layout = () => page.evaluate(() => {
    const out = [];
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    const btns = [...document.querySelectorAll('#bar > *')].map(b => [b.getBoundingClientRect(), b.textContent]);
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) if (hit(btns[i][0], btns[j][0])) out.push('toolbar overlap: ' + btns[i][1] + ' / ' + btns[j][1]);
    const menu = document.querySelector('.sim-data-menu');
    if (!menu.hidden) {
      const m = menu.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      if (m.left < 0 || m.right > vw + 0.5) out.push('menu outside the window: ' + Math.round(m.left) + '..' + Math.round(m.right) + ' of ' + vw);
      const items = [...menu.querySelectorAll('button')];
      for (const b of items) {
        const r = b.getBoundingClientRect();
        if (r.left < m.left - 0.5 || r.right > m.right + 0.5) out.push('item outside the menu: ' + b.textContent);
        const range = document.createRange(); range.selectNodeContents(b);
        for (const t of range.getClientRects()) if (t.left < r.left - 0.5 || t.right > r.right + 0.5) out.push('text outside its button: ' + b.textContent);
        if (b.scrollWidth > b.clientWidth + 1) out.push('button text clipped: ' + b.textContent);
      }
      if (hit(items[0].getBoundingClientRect(), items[1].getBoundingClientRect())) out.push('menu items overlap');
    }
    const sw = [document.documentElement.scrollWidth, document.documentElement.clientWidth];
    if (sw[0] > sw[1]) out.push('sideways scroll ' + sw);
    return out;
  });
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 150);
    const bad = [];
    await page.click('#reset');
    (await layout()).forEach(m => bad.push('"Run the sim first": ' + m));
    await steps(120);
    (await layout()).forEach(m => bad.push('Data: ' + m));
    await page.click('#data');
    (await layout()).forEach(m => bad.push('menu open: ' + m));
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); });
    await page.click('[data-sim-part="copy-table"]');
    await settle(page, 100);
    (await layout()).forEach(m => bad.push('fallback open: ' + m));
    await page.keyboard.press('Escape');
    eq(bad.slice(0, 8), [], `${w}x${h}: the toolbar does not overlap with either label, the menu and its text inside the window, no sideways scroll`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  /* ── axe with the menu open, both themes ── */
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') { await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }))); await page.reload(); await settle(page, 300); }
    await steps(120);
    await page.click('#data');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with the Data menu open (${theme})`);
    await page.keyboard.press('Escape');
    await page.click('#reset');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with the button disabled (${theme})`);
  }
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-fm-data: ${passed} passed, ${failed} FAILED` : `smoke-fm-data: ${passed} passed`);
process.exit(failed ? 1 : 0);
