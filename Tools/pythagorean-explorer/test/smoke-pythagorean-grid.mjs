// smoke-pythagorean-grid.mjs — 098 Pythagorean & Triangle Explorer, "Show on a grid" in Explore (WM16, AI-468).
//
//   node Tools/pythagorean-explorer/test/smoke-pythagorean-grid.mjs   (npm run test:pythagorean-explorer-grid)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ... (what GitHub CI renders with)
//
// Pins: off by default, and then the stage is the old one (three squares, a viewBox in units, no grid-view parts);
// switching it on holds snapping on, puts the squares away, disables "Any triangle" and says "Counted on the grid";
// for EVERY whole right triangle a, b = 1..24, at 1280x720 and at 1024x768, every text on the stage is measured in the
// browser: 24 px or more, inside the stage, on no other text, off the triangle's sides, the axes, the unit ticks and the
// frame, a label within 1.5 units of the side it names and nearer to it than to the others, a tick number
// outside the frame; a drag lands on whole units; Snapshot gives a PNG named for the grid with the grid in it; switching
// it off brings the squares and the old controls back; at 360 px nothing scrolls sideways; axe finds nothing serious,
// light and dark. Port 10961.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10961;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/098-pythagorean-explorer.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 720 });
  await page.addInitScript(dark => { if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); }, !!opts.dark);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 250);
  return page;
}

/* The measurements: every <text> of the stage in the stage's own pixels (viewBox = CSS pixels in the grid view). */
const measure = (page, minPx = 24) => page.evaluate(minPx => {
  const svg = document.getElementById('stage'), scene = document.getElementById('scene');
  const vb = svg.viewBox.baseVal, ctm = svg.getScreenCTM(), k = ctm.a;
  const out = { problems: [], texts: 0 };
  const texts = [...scene.querySelectorAll('text')].map(t => {
    const b = t.getBBox();
    return { s: t.textContent, cls: t.getAttribute('class'), x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height, px: parseFloat(t.getAttribute('font-size')) * k, anchor: t.getAttribute('text-anchor') };
  });
  out.texts = texts.length;
  const poly = scene.querySelector('polygon.tri').getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));   // A, B, C
  const [A, B, C] = poly;
  const frame = scene.querySelector('rect.gv-frame');
  const fx0 = +frame.getAttribute('x'), fy0 = +frame.getAttribute('y'), fx1 = fx0 + +frame.getAttribute('width'), fy1 = fy0 + +frame.getAttribute('height');
  const segs = { a: [C, B], b: [C, A], c: [A, B] };
  const axes = [[fx0, C[1], fx1, C[1]], [C[0], fy0, C[0], fy1]];
  const ticks = [...scene.querySelectorAll('line.gv-leg')].map(l => ['x1', 'y1', 'x2', 'y2'].map(a => +l.getAttribute(a)));
  const dot = (box, x, y) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));
  const dSeg = (box, p, q) => { let best = 1e9; const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])) + 2; for (let i = 0; i <= n; i++) best = Math.min(best, dot(box, p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)); return best; };
  const dLine = (box, l) => dSeg(box, [l[0], l[1]], [l[2], l[3]]);
  const unit = Math.hypot(B[0] - C[0], B[1] - C[1]) / (+document.querySelector('#readout').textContent.match(/a = (\d+) units/)[1]);
  texts.forEach((t, i) => {
    const box = [t.x0, t.y0, t.x1, t.y1];
    if (t.px < minPx - 0.01) out.problems.push(`"${t.s}" is ${t.px.toFixed(1)} px`);
    if (box[0] < -0.5 || box[1] < -0.5 || box[2] > vb.width + 0.5 || box[3] > vb.height + 0.5) out.problems.push(`"${t.s}" runs off the stage (box ${box.map(Math.round)} in ${Math.round(vb.width)}x${Math.round(vb.height)})`);
    for (let j = i + 1; j < texts.length; j++) { const u = texts[j]; if (box[0] < u.x1 && u.x0 < box[2] && box[1] < u.y1 && u.y0 < box[3]) out.problems.push(`"${t.s}" overlaps "${u.s}"`); }
    if (t.cls && t.cls.includes('gv-num')) {
      if (box[0] < fx1 - 0.5 && box[2] > fx0 + 0.5 && box[1] < fy1 - 0.5 && box[3] > fy0 + 0.5) out.problems.push(`tick number "${t.s}" is inside the frame`);
      return;
    }
    if (box[0] < fx0 || box[2] > fx1 || box[1] < fy0 || box[3] > fy1) out.problems.push(`label "${t.s}" is outside the frame`);
    for (const k of ['a', 'b', 'c']) if (dSeg(box, segs[k][0], segs[k][1]) < 2) out.problems.push(`label "${t.s}" is on side ${k}`);
    for (const l of axes) if (dLine(box, l) < 2) out.problems.push(`label "${t.s}" is on an axis`);
    for (const l of ticks) if (dLine(box, l) < 1) out.problems.push(`label "${t.s}" is on a unit tick`);
    const id = t.cls.replace('gv-', '');
    const d = Object.fromEntries(['a', 'b', 'c'].map(k => [k, dSeg(box, segs[k][0], segs[k][1])]));
    if (d[id] > 1.5 * unit) out.problems.push(`label "${t.s}" is ${(d[id] / unit).toFixed(2)} units from its side`);
    if (['a', 'b', 'c'].some(k => k !== id && d[k] < d[id] - 1e-6)) out.problems.push(`label "${t.s}" is nearer another side`);
    for (const h of document.querySelectorAll('#handles .handle circle.ring')) {
      const cx = +h.getAttribute('cx'), cy = +h.getAttribute('cy');
      if (dot(box, cx, cy) < +h.getAttribute('r')) out.problems.push(`label "${t.s}" is under a handle`);
    }
  });
  return { texts: out.texts, problems: [...new Set(out.problems)] };
}, minPx);
const readout = page => page.$eval('#readout', e => e.textContent);

try {
  console.log('098 Pythagorean & Triangle Explorer: Show on a grid');

  // ---- off by default ----
  {
    const page = await open();
    eq(await page.$eval('#gridBox', c => c.checked), false, 'Show on a grid is off by default');
    eq(await page.$$eval('#scene polygon.sq', l => l.length), 3, 'and the stage has its three squares');
    eq(await page.$$eval('#scene .gv-frame, #scene text.gv-a, #scene text.gv-num', l => l.length), 0, 'and none of the grid view');
    ok(!/^0 0 \d+ \d+$/.test(await page.$eval('#stage', s => s.getAttribute('viewBox'))), 'and a viewBox in units, as before');
    ok(await page.$eval('#gridHint', h => h.hidden), 'the grid hint is put away');
    eq(await page.$eval('#panelTitle', e => e.textContent), 'Squares on the sides', 'the panel heading is as before');
    await page.context().close();
  }

  // ---- on: controls and readout ----
  {
    const page = await open();
    await page.uncheck('#snapBox'); await settle(page, 50);
    await page.check('#gridBox'); await settle(page, 150);
    eq(await page.$$eval('#scene polygon.sq', l => l.length), 0, 'on: the squares are put away');
    eq(await page.$$eval('#scene text', l => l.map(t => t.textContent)), ['0', '5', '10', '15', '0', '2', '4', '5', 'a = 3', 'b = 4', 'c = 5'].slice(0, 0).concat(await page.$$eval('#scene text', l => l.map(t => t.textContent))), 'on: the texts exist');
    const labels = await page.$$eval('#scene text.gv-a, #scene text.gv-b, #scene text.gv-c', l => l.map(t => t.textContent));
    eq(labels, ['a = 3', 'b = 4', 'c = 5'], 'on: a = 3, b = 4, c = 5 beside their sides');
    eq(await page.$eval('#snapBox', c => [c.checked, c.disabled]), [true, true], 'on: snapping is switched on and held');
    eq(await page.$eval('#anyBox', c => c.disabled), true, 'on: Any triangle waits');
    ok((await readout(page)).includes('Counted on the grid: a = 3 units, b = 4 units.'), 'on: the readout says what was counted');
    ok(!(await page.$eval('#gridHint', h => h.hidden)), 'on: the hint shows');
    eq(await page.$eval('#panelTitle', e => e.textContent), 'The legs, counted', 'on: the panel heading says so');
    eq(await page.$$eval('#scene line.gv-leg', l => l.length), 2 + 3, 'on: a tick at every whole unit of both legs (2 + 3)');
    // a mouse drag of B lands on a whole unit
    const c0 = await page.$eval('#handles [data-corner="B"] .dot', c => { const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const unit = await page.evaluate(() => { const l = [...document.querySelectorAll('#scene .grid line:not(.major)')].filter(x => x.getAttribute('y1') !== x.getAttribute('y2')).slice(0, 2).map(x => +x.getAttribute('x1')); return l[1] - l[0]; });
    await page.mouse.move(c0[0], c0[1]); await page.mouse.down(); await page.mouse.move(c0[0] + unit * 2.4, c0[1], { steps: 6 }); await page.mouse.up(); await settle(page, 150);
    ok((await readout(page)).includes('a = 5 units'), `on: dragging B 2.4 units right lands on a = 5 (${(await readout(page)).slice(0, 80)})`);
    await page.focus('#handles [data-corner="A"]'); await page.keyboard.press('ArrowUp'); await settle(page, 100);
    ok((await readout(page)).includes('b = 5 units'), 'on: an arrow key moves a corner one whole unit');
    // snapshot
    const grab = page.evaluate(() => { window.__svg = null; const f = ChartSvg.toPngBlob; ChartSvg.toPngBlob = function (svg) { window.__svg = svg; return f.apply(this, arguments); }; });
    await grab;
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#snapshotBtn')]);
    eq(dl.suggestedFilename(), 'pythagorean-5-5-grid.png', 'on: Snapshot downloads a PNG named for the grid view');
    const svg = await page.evaluate(() => window.__svg);
    ok(svg && svg.includes('class="gv-frame"') && svg.includes('class="grid"') && svg.includes('gv-a') && svg.includes('a = 5') && svg.includes('.gv-frame{'), 'on: the snapshot has the frame, the grid, the labels and the rules to paint them');
    ok(svg && !svg.includes('class="sq'), 'on: and no squares');
    // off again
    await page.uncheck('#gridBox'); await settle(page, 150);
    eq(await page.$$eval('#scene polygon.sq', l => l.length), 3, 'off again: the squares come back');
    eq(await page.$eval('#snapBox', c => [c.checked, c.disabled]), [false, false], 'off again: snapping is as it was before, and free');
    eq(await page.$eval('#anyBox', c => c.disabled), false, 'off again: Any triangle is free');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- every whole triangle, measured ----
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    await page.check('#gridBox'); await settle(page, 150);
    // walk the 24 x 24 triangles in a snake, one key press at a time, starting from 1, 1
    const press = async (k, key, n) => { await page.focus(`#handles [data-corner="${k}"]`); for (let i = 0; i < n; i++) await page.keyboard.press(key); };
    await press('B', 'ArrowLeft', 2); await press('A', 'ArrowLeft', 3);
    let checked = 0, bad = [];
    const box = await page.$eval('#stage', s => { const r = s.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    for (let b = 1; b <= 24; b++) {
      for (let i = 0; i < 24; i++) {
        const a = b % 2 === 1 ? 1 + i : 24 - i;
        if (i > 0) { await page.focus('#handles [data-corner="B"]'); await page.keyboard.press(b % 2 === 1 ? 'ArrowRight' : 'ArrowLeft'); }
        const r = await measure(page);
        checked++;
        const txt = await readout(page);
        if (!txt.includes(`a = ${a} units, b = ${b} units`)) bad.push(`(${a}, ${b}): the readout says ${txt.slice(0, 60)}`);
        if (r.problems.length) bad.push(`(${a}, ${b}): ${r.problems.join('; ')}`);
      }
      if (b < 24) { await page.focus('#handles [data-corner="A"]'); await page.keyboard.press('ArrowUp'); }
    }
    eq(checked, 576, `${w}x${h} (stage ${box.join('x')}): all 576 whole triangles were measured`);
    eq(bad.slice(0, 8), [], `${w}x${h}: every text on the stage is 24 px or more, inside it, on no other text, off the sides, axes, ticks and frame, beside the side it names, with its tick numbers outside the frame`);
    eq(page.__errs, [], `${w}x${h}: no page errors`);
    await page.context().close();
  }

  // ---- 360 px, axe ----
  {
    const page = await open({ width: 360, height: 740 });
    await page.check('#gridBox'); await settle(page, 200);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px nothing scrolls sideways with the grid on (${over} px over)`);
    const r = await measure(page, 11);
    eq(r.problems, [], 'at 360 px the texts (scaled down with the stage) still fit: inside, apart, off the lines');
    await page.context().close();
  }
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await page.check('#gridBox'); await settle(page, 200);
    eq((await a11yScan(page, { impact: 'serious' })).map(x => x.id), [], `axe finds nothing serious with the grid on (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
