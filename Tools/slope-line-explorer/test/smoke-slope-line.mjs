// smoke-slope-line.mjs — the page of 110 Slope & Line Explorer (M26), driven in Chromium.
//
//   node Tools/slope-line-explorer/test/smoke-slope-line.mjs   (npm run test:slope-line-explorer)
//
// Pins: the points set by keyboard to (1, 2) and (3, 5) read slope "3/2 = 1.5", "y = (3/2)x + 1/2", the
// point-slope "y − 2 = (3/2)(x − 1)" and standard "3x − 2y = −1" from the select, the table −2.5, −1, 0.5,
// 2, 3.5 for x = −2..2, and the slope triangle labelled "run 2" and "rise 3"; Hide blanks the equation
// and the y column and leaves x, Show restores; Challenge hides the equation, shows "What's the rule?" and
// its number, the same number opens the same two points; a falling line is labelled "rise −4" with its
// leg drawn downward; a vertical line reads "undefined" and "x = 3, slope undefined"; one point twice
// reads "No line"; a mouse drag lands on a whole unit; half snapping moves a focused point half a unit;
// the table's start is editable; the equation is a polite live region; the page stores only
// slope_settings (never the points) and a reload keeps the form; Snapshot downloads a PNG; Print this view
// is one landscape Letter page with blanks when hidden, and Ctrl+P builds it; at 360 px nothing scrolls
// sideways; axe finds nothing serious in light and dark, shown and hidden. print() is stubbed.
// WM12 (AI-466) adds a short check of the three switches (the second line meets the first at (4/3, 11/3), a
// drag of C moves the intersection, y ≥ 2x + 1 shades above, the save keeps its old shape with them off, and
// 360 px with all three on); smoke-slope-line-two.mjs has the rest.
//
// Port 8898. Exits 1 on any failure.
/* global LineKit -- the page's global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8898;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/110-slope-line-explorer.html`;
const M = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1600, height: opts.height || 1000 });
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('slope_settings') === null) localStorage.setItem('slope_settings', settings);
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const where = (page, k) => page.$eval(`#handles [data-point="${k}"]`, h => h.getAttribute('aria-valuetext'));
const table = page => page.$$eval('#valBody tr', rows => rows.map(r => [...r.cells].map(c => c.textContent)));
const labels = page => page.evaluate(() => ({
  run: [...document.querySelectorAll('#scene text.lab-run')].map(t => t.textContent),
  rise: [...document.querySelectorAll('#scene text.lab-rise')].map(t => t.textContent),
}));
async function keys(page, k, list) {
  await page.focus(`#handles [data-point="${k}"]`);
  for (const [key, n] of list) for (let i = 0; i < n; i++) await page.keyboard.press(key);
  await settle(page, 50);
}
/* Move a point by keyboard from wherever it is to (x, y), whole units. */
async function moveTo(page, k, x, y) {
  const m = (await where(page, k)).match(/\((−?[\d.]+), (−?[\d.]+)\)/);
  const cur = [m[1], m[2]].map(s => Number(s.replace('−', '-')));
  const dx = x - cur[0], dy = y - cur[1];
  await keys(page, k, [[dx > 0 ? 'ArrowRight' : 'ArrowLeft', Math.abs(dx)], [dy > 0 ? 'ArrowUp' : 'ArrowDown', Math.abs(dy)]]);
}
async function press(page, id) { await page.click('#' + id); await settle(page, 100); }
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

try {
  console.log('110 Slope & Line Explorer: keyboard, equation forms, table, hide, challenge, cases, print, a11y');

  {
    const page = await open();
    eq(await page.$eval('#plane', s => s.getAttribute('role')), 'group', 'the plane is a group, since it holds handles');
    eq(await page.$$eval('#handles [role="slider"]', h => h.map(x => x.dataset.point)), ['A', 'B'], 'A and B are focusable sliders');
    eq(await page.$eval('#eqOut', e => e.getAttribute('aria-live')), 'polite', 'the equation readout is a polite live region');

    // ---- the spec's line, set by keyboard ----
    await moveTo(page, 'A', 1, 2);
    await moveTo(page, 'B', 3, 5);
    eq([await where(page, 'A'), await where(page, 'B')], ['A at (1, 2)', 'B at (3, 5)'], 'the arrow keys put A at (1, 2) and B at (3, 5)');
    eq(await text(page, '#slopeOut'), '3/2 = 1.5', 'slope 3/2 = 1.5');
    eq(await text(page, '#riseRun'), 'rise 3 ÷ run 2', 'rise 3 ÷ run 2');
    eq(await text(page, '#eqOut'), 'y = (3/2)x + 1/2', 'slope-intercept form');
    eq(await table(page), [[M + '2', M + '2.5'], [M + '1', M + '1'], ['0', '0.5'], ['1', '2'], ['2', '3.5']], 'the table for x = −2..2');
    eq(await labels(page), { run: ['run 2'], rise: ['rise 3'] }, 'the slope triangle reads run 2 and rise 3');
    eq(await page.$$eval('#scene .leg', l => l.length), 2, 'two dashed legs');
    eq(await page.$$eval('#scene circle.yint', c => c.map(x => x.getAttribute('cy'))), ['-0.5'], 'the y-intercept is marked at (0, 1/2)');
    await page.selectOption('#formSel', 'point-slope'); await settle(page, 50);
    eq(await text(page, '#eqOut'), `y ${M} 2 = (3/2)(x ${M} 1)`, 'point-slope form, through A');
    await page.selectOption('#formSel', 'standard'); await settle(page, 50);
    eq(await text(page, '#eqOut'), `3x ${M} 2y = ${M}1`, 'standard form');
    await page.selectOption('#formSel', 'slope-intercept'); await settle(page, 50);

    // ---- Hide and Show ----
    await press(page, 'hideBtn');
    eq(await text(page, '#eqOut'), '?', 'Hide blanks the equation');
    eq(await table(page), [[M + '2', '?'], [M + '1', '?'], ['0', '?'], ['1', '?'], ['2', '?']], 'and the y column, leaving x');
    ok(!(await page.$eval('#rulePrompt', p => p.hidden)), 'and asks "What\'s the rule?"');
    eq(await text(page, '#hideBtn'), 'Show the equation', 'the button now says Show');
    await press(page, 'hideBtn');
    eq(await text(page, '#eqOut'), 'y = (3/2)x + 1/2', 'Show restores the equation');
    eq((await table(page)).map(r => r[1]), [M + '2.5', M + '1', '0.5', '2', '3.5'], 'and the y column');
    ok(await page.$eval('#rulePrompt', p => p.hidden), 'and the prompt goes');

    // ---- the table's start ----
    await page.fill('#startInput', '3'); await page.press('#startInput', 'Tab'); await settle(page, 50);
    eq((await table(page)).map(r => r[0]), ['3', '4', '5', '6', '7'], 'the table can start at x = 3');
    eq((await table(page))[1][1], '6.5', 'and reads y = 6.5 at x = 4');
    await page.fill('#startInput', '-2'); await page.press('#startInput', 'Tab'); await settle(page, 50);

    // ---- a falling line ----
    await moveTo(page, 'A', 1, 5);
    await moveTo(page, 'B', 3, 1);
    eq([await text(page, '#slopeOut'), await text(page, '#eqOut')], [M + '2', `y = ${M}2x + 7`], '(1, 5), (3, 1): slope −2, y = −2x + 7');
    eq(await labels(page), { run: ['run 2'], rise: ['rise ' + M + '4'] }, 'a negative rise is labelled rise −4');
    const leg = await page.$eval('#scene .leg-rise', l => [Number(l.getAttribute('y1')), Number(l.getAttribute('y2'))]);
    ok(leg[1] > leg[0], `and its leg is drawn downward (svg y ${leg[0]} to ${leg[1]})`);
    await page.selectOption('#formSel', 'standard'); await settle(page, 50);
    eq(await text(page, '#eqOut'), '2x + y = 7', 'its standard form is 2x + y = 7');
    await page.selectOption('#formSel', 'slope-intercept'); await settle(page, 50);

    // ---- horizontal, vertical and one point ----
    await moveTo(page, 'A', -2, 4); await moveTo(page, 'B', 2, 4);
    eq([await text(page, '#slopeOut'), await text(page, '#eqOut')], ['0', 'y = 4'], 'a horizontal line: slope 0, y = 4');
    await moveTo(page, 'A', 3, 1); await moveTo(page, 'B', 3, 7);
    eq([await text(page, '#slopeOut'), await text(page, '#eqOut')], ['undefined', 'x = 3, slope undefined'], 'a vertical line: slope undefined, x = 3');
    eq((await table(page)).map(r => r[1]), ['none', 'none', 'none', 'none', 'none'], 'and no table values');
    ok(/cannot divide by 0/.test(await text(page, '#riseRun')), 'and says why');
    await moveTo(page, 'B', 3, 1);
    eq(await text(page, '#slopeOut'), 'No line', 'one point twice: No line');
    ok(/same point/.test(await text(page, '#eqOut')), 'and no equation');

    // ---- a mouse drag lands on a whole unit ----
    await moveTo(page, 'A', 1, 2); await moveTo(page, 'B', 3, 5);
    const c = await page.$eval('#handles [data-point="B"] .dot', d => { const r = d.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const u = await page.evaluate(() => document.getElementById('plane').getScreenCTM().a);
    await page.mouse.move(c[0], c[1]); await page.mouse.down();
    await page.mouse.move(c[0] + u * 1.2, c[1] + u * 0.4, { steps: 5 });
    await page.mouse.move(c[0] + u * 2.1, c[1] + u * 0.2, { steps: 5 });
    await page.mouse.up(); await settle(page, 100);
    eq(await where(page, 'B'), 'B at (5, 5)', 'dragging B two units right lands on (5, 5)');
    eq(await text(page, '#eqOut'), 'y = (3/4)x + 5/4', 'and the equation follows');

    // ---- half units ----
    await page.check('#halfBox'); await settle(page, 50);
    await keys(page, 'B', [['ArrowLeft', 1]]);
    eq(await where(page, 'B'), 'B at (4.5, 5)', 'with half snapping on, an arrow moves half a unit');
    eq(await text(page, '#slopeOut'), '6/7', 'and a repeating slope shows no decimal');
    await page.uncheck('#halfBox'); await settle(page, 50);
    ok(/^B at \((4|5), 5\)$/.test(await where(page, 'B')), `turning half snapping off rounds the point (${await where(page, 'B')})`);

    // ---- Challenge ----
    await press(page, 'challengeBtn');
    eq(await text(page, '#eqOut'), '?', 'Challenge hides the equation');
    ok(!(await page.$eval('#rulePrompt', p => p.hidden)), 'and asks "What\'s the rule?"');
    const seed = await page.$eval('#seedInput', i => i.value);
    ok(new RegExp('^Challenge ' + seed + ':').test(await text(page, '#challengeNote')), `and shows its number (${seed})`);
    const want = await page.evaluate(s => LineKit.challenge(Number(s)), seed);
    eq([await where(page, 'A'), await where(page, 'B')], [`A at (${String(want.A[0]).replace('-', M)}, ${String(want.A[1]).replace('-', M)})`, `B at (${String(want.B[0]).replace('-', M)}, ${String(want.B[1]).replace('-', M)})`], 'the points are the challenge\'s');
    await press(page, 'hideBtn');
    ok(/^y = /.test(await text(page, '#eqOut')), 'Show reveals the rule');
    await page.fill('#seedInput', '4242'); await press(page, 'seedGoBtn');
    const first = [await where(page, 'A'), await where(page, 'B')];
    await moveTo(page, 'A', 0, 0);
    await page.fill('#seedInput', '4242'); await press(page, 'seedGoBtn');
    eq([await where(page, 'A'), await where(page, 'B')], first, 'the same challenge number opens the same two points');

    // ---- storage ----
    await page.selectOption('#formSel', 'standard'); await settle(page, 50);
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), ['slope_settings'], 'the page stores one key, slope_settings');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('slope_settings')));
    eq(Object.keys(stored).sort(), ['form', 'half', 'start'], 'holding the settings, never the points');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await page.$eval('#formSel', s => s.value), 'standard', 'a reload keeps the form');

    // ---- snapshot ----
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#snapshotBtn')]);
    ok(/^line-.+\.png$/.test(dl.suggestedFilename()), `Snapshot downloads a PNG (${dl.suggestedFilename()})`);
    // the picture's own text sizes: `.5px` was once read as `5px` and written `.0.102`, and the tick numbers covered the plane
    const sizes = await page.evaluate(() => new Promise((done) => {
      const real = window.ChartSvg.toPngBlob;
      window.ChartSvg.toPngBlob = (svg) => {
        window.ChartSvg.toPngBlob = real;
        const box = document.createElement('div'); box.innerHTML = svg; document.body.appendChild(box);
        const big = (sel) => Math.max(...[...box.querySelectorAll(sel)].map((t) => parseFloat(getComputedStyle(t).fontSize)));
        const out = { tick: big('.tick'), lab: big('.lab'), halo: parseFloat(getComputedStyle(box.querySelector('.lab')).strokeWidth) };
        box.remove(); done(out);
      };
      document.getElementById('snapshotBtn').click();
    }));
    ok(sizes.tick < 0.8 && sizes.lab < 1 && sizes.halo < 0.3, `Snapshot text is a fraction of a grid square (${JSON.stringify(sizes)})`);
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- WM12: the switches (the long suite is smoke-slope-line-two.mjs) ----
  {
    const page = await open();
    await press(page, 'hideBtn'); await press(page, 'hideBtn');
    await page.check('#twoSw'); await settle(page, 100);
    eq(await page.$$eval('#handles [role="slider"]', h => h.map(x => x.dataset.point)), ['A', 'B', 'C', 'D'], 'Second line on: C and D appear');
    await moveTo(page, 'A', 0, 1); await moveTo(page, 'B', 1, 3);
    await moveTo(page, 'C', 0, 5); await moveTo(page, 'D', 1, 4);
    eq(await text(page, '#ixOut'), 'Intersection P: (4/3, 11/3)', 'y = 2x + 1 and y = −x + 5 meet at (4/3, 11/3)');
    await keys(page, 'C', [['ArrowDown', 2]]);
    eq(await text(page, '#ixOut'), 'Intersection P: (2, 5)', 'dragging C down two updates the intersection');
    await page.check('#shadeSw'); await settle(page, 100);
    eq(await text(page, '#ineq1Out'), 'y ≥ 2x + 1', 'Shade: line 1 reads y ≥ 2x + 1');
    const poly = await page.$eval('#scene polygon.tint-1', p => p.getAttribute('points').split(' ').map(s => s.split(',').map(Number)));
    const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    ok(inside(0, -5) && !inside(0, 5), 'and shades above the line');
    await page.uncheck('#twoSw'); await page.uncheck('#shadeSw'); await settle(page, 100);
    eq(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('slope_settings'))).sort()), ['form', 'half', 'start'], 'switches off again: the save is what it always was');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
  {
    const page = await open({ width: 360, height: 740, settings: { two: true, prop: true, shade: true } });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px nothing scrolls sideways with every switch on (${over} px over)`);
    await page.context().close();
  }

  // ---- print this view ----
  {
    const page = await open();
    await moveTo(page, 'A', 1, 2); await moveTo(page, 'B', 3, 5);
    await press(page, 'printBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print this view prints');
    eq(await page.$$eval('#printArea .sl-val', v => v.map(x => x.textContent)).then(v => v.slice(1, 3)), ['3/2 = 1.5  (rise 3, run 2)', 'y = (3/2)x + 1/2'], 'the sheet has the slope and the equation');
    eq(await page.$$eval('#printArea .sl-sheet tbody td:nth-child(2)', t => t.map(x => x.textContent)), [M + '2.5', M + '1', '0.5', '2', '3.5'], 'and the table');
    eq(await page.$$eval('#printArea svg [id]', n => n.map(x => x.id)), ['planeClipPrint'], 'the printed plane has its own clip id');
    let pdf = await pdfOf(page);
    eq(pdfPages(pdf), 1, 'Chromium\'s PDF is one page');
    eq(mediaBoxes(pdf), ['/MediaBox [0 0 792 612]'], 'landscape Letter');
    await page.emulateMedia({ media: 'screen' });
    await press(page, 'hideBtn');
    await press(page, 'printBtn');
    ok(/_{10,}/.test(await page.$eval('#printArea .sl-fill', p => p.textContent)), 'hidden, the equation prints as a blank to fill in');
    eq(await page.$$eval('#printArea .sl-sheet tbody td.blank', t => t.map(x => x.textContent)), ['', '', '', '', ''], 'and the y column as empty cells');
    eq(pdfPages(await pdfOf(page)), 1, 'still one page');
    await page.context().close();
  }
  {
    const page = await open();
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea .sl-sheet', s => s.length), 1, 'Ctrl+P with no button pressed builds the view');
    await page.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 740 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px nothing scrolls sideways (${over} px over)`);
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    for (const state of ['shown', 'hidden']) {
      const page = await open({ dark });
      if (state === 'hidden') await press(page, 'challengeBtn');
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${state}, ${dark ? 'dark' : 'light'})`);
      eq(page.__errs, [], `no page errors (${state}, ${dark ? 'dark' : 'light'})`);
      await page.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
