// _data-sim-suite.mjs — the browser checks every sim's Data button shares (WS01 part b, AI-377), so 144, 146, 139 and 114
// are held to the same things 140's smoke-fm-data.mjs holds (copy that file for 140; this is the same list, one place).
//
// A sim's own suite calls runDataSuite(cfg) and gets, in a real browser:
//   the button follows the run (cfg.reset() puts the sim at the start: "Run the sim first", disabled; cfg.run() makes a run:
//   "Data", enabled); a prediction up disables it, with its reason, and sends and copies nothing; the menu by keyboard;
//   "Open in Data Chart Builder" opens 038's page with ?chart= (window.open stubbed, then the link in a page of its own) and
//   038 draws the sim's own column names, title and y-axis name; a REAL (unstubbed) tab opens too, with no "blocked"
//   sentence beside it and window.opener null (AI-374); "Copy as table" puts the TSV with its header on the clipboard and
//   says "Copied N rows", and a clipboard that refuses shows the table selected for Ctrl+C; the toolbar and the open menu
//   inside the window at 1280x720, 1920x1080, 1024x768 and 360x740 (no sideways scroll at 360); axe clean with the menu
//   open, light and dark; nothing stored; no errors; nothing offsite.
//
// cfg: { tag, file, slug, port, head: [header cells], chartType: 'scatter' | 'line', nCols, titleRe, yLabelRe,
//        rowRe: [a regex for each column's cell], reset(page), run(page, long), lastRow(page) -> [numbers] (the column
//        values the run ended on, for the last row of the table), tol: [a tolerance for each], minRows, longMax,
//        extra(page, ctx) }
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

export async function runDataSuite(cfg) {
  const BASE = `http://127.0.0.1:${cfg.port}`;
  const URL_PAGE = BASE + '/Tools/' + cfg.file;
  let passed = 0, failed = 0;
  const ok = (cond, label) => {
    if (cond) { passed++; return true; }
    failed++; console.log('  FAIL ' + cfg.tag + ': ' + label); return false;
  };
  const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  const server = await serve(cfg.port);
  const browser = await launch();
  try {
    const page = await prepPage(browser, BASE, { width: 1280, height: 720, permissions: ['clipboard-read', 'clipboard-write'] });
    await page.goto(URL_PAGE);
    await settle(page, 400);
    const btn = () => page.evaluate(() => { const b = document.getElementById('data'); return [b.textContent, b.disabled]; });
    const note = () => page.evaluate(() => document.getElementById('shareNote').textContent);

    /* ── the button follows the run ── */
    await cfg.reset(page);
    eq(await btn(), ['Run the sim first', true], 'at the start the button says "Run the sim first" and is disabled');
    await cfg.run(page);
    eq(await btn(), ['Data', false], 'after a run it says Data');
    await cfg.reset(page);
    eq(await btn(), ['Run the sim first', true], 'Reset clears the run, and it says so again');
    await cfg.run(page);
    eq(await btn(), ['Data', false], 'a run again: Data');

    /* ── a prediction veils, so the button waits for the reveal ── */
    await page.evaluate(() => { navigator.clipboard.writeText('SENTINEL'); });
    await page.click('#ask');
    eq((await btn())[1], true, 'a question up: the button is disabled');
    ok(/prediction is open/.test(await page.getAttribute('#data', 'title') || ''), 'and its title says why: ' + await page.getAttribute('#data', 'title'));
    ok(await page.evaluate(() => window.simData.send()) === null, 'send() while a question is up sends nothing');
    ok(await page.evaluate(() => window.simData.copy()) === false, 'copy() while a question is up copies nothing');
    eq(await page.evaluate(() => navigator.clipboard.readText()), 'SENTINEL', 'the clipboard is as it was');
    ok(!(await page.evaluate(() => window.simData.open())), 'open() while a question is up does not open the menu');
    await page.click('[data-sim-part="reveal"]');
    await page.evaluate(() => window.loop.pause('user'));
    await settle(page, 80);
    ok(!/prediction is open/.test(await page.getAttribute('#data', 'title') || ''), 'the reveal lifts the reason');
    await page.evaluate(() => window.gate.close());
    await cfg.reset(page);
    await cfg.run(page);
    eq(await btn(), ['Data', false], 'closing the question and running again: Data');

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

    /* ── Open in Data Chart Builder: the link ── */
    await page.evaluate(() => { window.__opened = []; window.open = (u, n, f) => { window.__opened.push({ u, n, f }); return {}; }; });
    await page.click('#data');
    await page.click('[data-sim-part="open-chart"]');
    const opened = await page.evaluate(() => window.__opened);
    eq(opened.length, 1, 'one tab');
    ok(opened[0] && opened[0].u.startsWith(BASE + '/Tools/038-data-chart-builder.html?chart='), "at 038's page with ?chart=: " + (opened[0] && opened[0].u.slice(0, 90)));
    ok(/Opened this run’s numbers in Data Table → Chart Builder in a new tab\. .* \d+ (of its \d+ )?rows(, taken evenly,)? went with it\./.test(await note()), 'the note says so and how many rows: ' + await note());
    const payload = await page.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('chart')), opened[0].u);
    const lines = payload.data.split('\n');
    eq(lines[0].split('\t'), cfg.head, 'the header row: each column with its units');
    if (cfg.chartType === 'scatter') {
      eq([payload.chartType, payload.hasHeaders, payload.scatterX, payload.scatterY, payload.scatterYs], ['scatter', true, 0, 1, Array.from({ length: cfg.head.length - 2 }, (_, i) => i + 2)],
        'a scatter: x the first column, y the second, the rest extra series');
    } else {
      eq([payload.chartType, payload.hasHeaders, payload.categoryCol, payload.valueCols], ['line', true, 0, Array.from({ length: cfg.head.length - 1 }, (_, i) => i + 1)],
        'a line: the first column the categories, the rest the values');
    }
    ok(lines.length - 1 >= (cfg.minRows || 2) && lines.length - 1 <= 200, 'the rows sent are between ' + (cfg.minRows || 2) + ' and 200: ' + (lines.length - 1));
    ok(lines.slice(1).every(l => l.split('\t').length === cfg.head.length && l.split('\t').every((v, i) => cfg.rowRe[i].test(v))), 'every row has ' + cfg.head.length + ' numbers to their places: ' + JSON.stringify(lines[1]));
    const last = lines[lines.length - 1].split('\t').map(Number);
    const want = await cfg.lastRow(page);
    ok(last.every((v, i) => Math.abs(v - want[i]) <= cfg.tol[i]), 'the last row is where the run is: ' + last + ' / ' + want.map(n => Number(n).toFixed(2)));
    ok(cfg.titleRe.test(payload.title) && cfg.yLabelRe.test(payload.yLabel), "the sim's title and y-axis name: " + payload.title + ' / ' + payload.yLabel);

    /* 038 draws it */
    const chartOf = p => p.evaluate(() => ({
      type: document.querySelector('input[name="chart-type"]:checked, input[id^="type-"]:checked')?.id,
      head: [...document.querySelectorAll('#preview-table th')].map(t => t.textContent.trim()),
      x: document.getElementById('scatter-x-col')?.selectedOptions[0]?.textContent,
      y: document.getElementById('scatter-y-col')?.selectedOptions[0]?.textContent,
      title: document.getElementById('chart-title').value,
      yLabel: document.getElementById('y-axis-label').value,
      svgText: [...document.querySelectorAll('#chart-stage svg text')].map(t => t.textContent).join('|'),
      marks: document.querySelectorAll('#chart-stage svg circle, #chart-stage svg rect, #chart-stage svg path, #chart-stage svg polygon').length
    }));
    const cp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await cp.goto(opened[0].u);
    await settle(cp, 600);
    const c = await chartOf(cp);
    if (cfg.chartType === 'scatter') eq([c.type, c.head, c.x, c.y], ['type-scatter', cfg.head, cfg.head[0], cfg.head[1]], '038 opens a scatter of the table, x ' + cfg.head[0] + ', y ' + cfg.head[1]);
    else eq([c.type, c.head], ['type-line', cfg.head], '038 opens a line chart of the table');
    eq([c.title, c.yLabel], [payload.title, payload.yLabel], "with the sim's title and y-axis name");
    /* with one series the chart has no legend: the axes carry the names; with more, the legend names each one */
    const named = cfg.head.length > 2 ? cfg.head.slice(1) : cfg.chartType === 'scatter' ? [cfg.head[0], payload.yLabel] : [payload.yLabel];
    ok(named.every(h => c.svgText.includes(h)) && c.svgText.includes(payload.title) && c.marks > 2, 'and draws it: ' + named.join(' and ') + ' and the title are on the chart, ' + c.marks + ' marks: ' + c.svgText.slice(0, 160));
    eq(await cp.evaluate(() => Object.keys(localStorage).filter(k => !/a11y/.test(k))), [], '038 saves nothing by itself');
    eq(cp.__errs, [], 'no errors on 038');
    await cp.close();

    /* a long run: at most 200 rows, the link inside its bound */
    if (cfg.run.length > 1) {
      await cfg.run(page, true);
      eq((await page.evaluate(() => window.simData.table())).rows.length <= 200, true, 'a long run still makes at most 200 rows');
      const r = await page.evaluate(() => window.simData.send());
      ok(r && r.ok && r.rows <= 200 && r.rows >= 2, 'sent: ' + (r && r.rows) + ' rows');
      const longUrl = await page.evaluate(() => window.__opened[window.__opened.length - 1].u);
      ok(longUrl.length <= 7500, "the link is inside the entry's 7,500: " + longUrl.length);
      await cfg.reset(page);
      await cfg.run(page);
    }

    /* the real tab */
    const real = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await real.goto(URL_PAGE); await settle(real, 300);
    await cfg.run(real);
    await real.click('#data');
    const [tab] = await Promise.all([real.context().waitForEvent('page'), real.click('[data-sim-part="open-chart"]')]);
    await tab.waitForLoadState('load'); await settle(tab, 600);
    const rc = await chartOf(tab);
    eq([rc.type, rc.head], [cfg.chartType === 'scatter' ? 'type-scatter' : 'type-line', cfg.head], 'a real new tab opens 038 with the run drawn');
    ok(!/blocked/i.test(await real.textContent('#shareNote')), 'and no "blocked" sentence beside it: ' + JSON.stringify(await real.textContent('#shareNote')));
    eq(await tab.evaluate(() => window.opener), null, "the tab's window.opener is null");
    await tab.close(); await real.close();

    /* ── Copy as table ── */
    await page.click('#data');
    await page.click('[data-sim-part="copy-table"]');
    await settle(page, 150);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    const cl = clip.split('\n');
    eq(cl[0].split('\t'), cfg.head, 'Copy puts the header row on the clipboard');
    ok(cl.length - 1 >= (cfg.minRows || 2) && cl.length - 1 <= 200 && cl.slice(1).every(l => l.split('\t').length === cfg.head.length && l.split('\t').every((v, i) => cfg.rowRe[i].test(v))), 'and up to 200 rows of ' + cfg.head.length + ' numbers: ' + (cl.length - 1));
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
    ok(/press Ctrl\+C/.test(await note()), 'and says to press Ctrl+C');
    await page.keyboard.press('Escape');

    if (cfg.extra) await cfg.extra(page, { ok, eq, btn, note, browser, BASE, URL_PAGE });

    /* ── layout ── */
    const layout = () => page.evaluate(() => {
      const out = [];
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const btns = [...document.querySelectorAll('#bar > *')].map(b => [b.getBoundingClientRect(), b.textContent.trim().slice(0, 24)]);
      for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) if (hit(btns[i][0], btns[j][0])) out.push('toolbar overlap: ' + btns[i][1] + ' / ' + btns[j][1]);
      const bar = document.getElementById('bar');
      const dataBtn = document.getElementById('data');
      const rb = dataBtn.getBoundingClientRect();
      const range0 = document.createRange(); range0.selectNodeContents(dataBtn);
      for (const t of range0.getClientRects()) if (t.left < rb.left - 0.5 || t.right > rb.right + 0.5) out.push('Data label outside its button');
      if (dataBtn.scrollWidth > dataBtn.clientWidth + 1) out.push('Data label clipped');
      void bar;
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
      await cfg.reset(page);
      (await layout()).forEach(m => bad.push('"Run the sim first": ' + m));
      await cfg.run(page);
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
      if (theme === 'dark') { await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }))); await page.reload(); await settle(page, 400); }
      await cfg.run(page);
      await page.click('#data');
      eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with the Data menu open (${theme})`);
      await page.keyboard.press('Escape');
      await cfg.reset(page);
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
  console.log(`\n${cfg.tag}: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}
