// smoke-sim-kit.mjs — the whole simulation kit on one page, in a real browser (S01, part (c)).
//
//   node Tools/sim-kit/test/smoke-sim-kit.mjs   (npm run test:sim-kit-smoke)
//
// Drives Tools/sim-kit/test/fixture-pendulum.html, the page a science interactive is copied
// from: the standard layout, a small-angle pendulum on SimKit.loop, a bob on SimKit.drag,
// sliders, readouts, a plot fed by SimKit.recorder, the predict gate, the snapshot, the share
// link, and the observation sheet on paper. What it holds, in the spec's words: Play runs; a
// hidden tab pauses it and it stays paused; Step moves exactly one dt; slider keys change the
// value and aria-valuetext; under reduced motion the page opens paused; a prediction hides and
// then reveals; the snapshot is a PNG 1800 wide; fullscreen keeps the controls on screen; axe
// is clean. And beyond the spec's list: the period measured from a ten-swing run is 2.006 s
// (2 * pi * sqrt(1.00 / 9.81)), a shared setup arrives clamped and a wrong one is refused, the
// page stores nothing, and the sheet is one page in Chromium's own PDF, built again for Ctrl+P.
//
// The tab is "hidden" by overriding document.hidden and dispatching visibilitychange: headless
// Chromium has no second tab to switch to. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8803;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/sim-kit/test/fixture-pendulum.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, e, label) => ok(typeof a === 'number' && Math.abs(a - b) <= e, `${label} (got ${a}, want ${b} within ${e})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.goto(URL_PAGE);
  await settle(page);

  const L = () => page.evaluate(() => ({ running: window.loop.running, time: window.loop.time, steps: window.loop.stepCount, speed: window.loop.speed }));
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const liveText = () => page.evaluate(() => window.live.el.textContent.trim());
  const input = id => `[data-sim-control="${id}"] [data-sim-part="input"]`;
  const bobCentre = () => page.evaluate(() => { const b = document.getElementById('bob').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  const box = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; }, sel);

  /* ── the standard layout ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  near((await box('#side')).w, 320, 1, 'the side column is 320 px');
  const st0 = await box('#stage');
  near(st0.w / st0.h, 1.5, 0.02, 'the stage keeps 900 by 600');
  ok(st0.bottom <= 720, 'the whole stage is on screen at 1280 by 720 (bottom ' + Math.round(st0.bottom) + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), 'stage text is at least 18 logical px');
  eq(await page.getAttribute('#svg', 'role'), 'group', 'the svg that holds a handle is a group, not an img');
  /* ML-85 (AI-316): below 1100 px wide the column goes under the stage, which keeps 780 px (28 px text draws at 24.3
     px); at 1024 by 768 beside the column it was 650 px and drew 28 px text at 20.2 px */
  for (const [vw, vh] of [[1024, 768], [1099, 768]]) {
    await page.setViewportSize({ width: vw, height: vh });
    await settle(page, 150);
    const st = await box('#stage'), sd = await box('#side');
    ok(st.w >= 779.5 && sd.y >= st.bottom - 0.5, `${vw}x${vh}: the stage is ${Math.round(st.w)} px wide and the column is under it (column top ${Math.round(sd.y)}, stage bottom ${Math.round(st.bottom)})`);
  }
  await page.setViewportSize({ width: 1100, height: 768 });
  await settle(page, 150);
  ok((await box('#side')).x >= (await box('#stage')).right - 0.5, '1100 px wide: the column is beside the stage again');
  await page.setViewportSize({ width: 1280, height: 720 });
  await settle(page, 150);

  /* ── it opens paused; Play runs on the browser's frames ── */
  eq(await L(), { running: false, time: 0, steps: 0, speed: 1 }, 'the page opens paused at time 0');
  eq(await readout('period'), '2.006 s', 'one swing of a 1.00 m pendulum is 2.006 s');
  await page.click('#play');
  await page.waitForFunction(() => window.loop.time > 0.3, null, { timeout: 5000 });
  eq((await L()).running, true, 'Play runs');
  eq(await page.textContent('#play'), 'Pause', 'the Play button now says Pause');
  ok(parseFloat(await readout('angle')) < 10, 'the bob has swung in from 10 degrees: ' + await readout('angle'));
  await page.click('#play');
  const p1 = await L();
  eq(p1.running, false, 'the same button pauses');
  eq(await page.textContent('#play'), 'Play', 'and says Play again');
  ok(/^Paused at \d+\.\d\d seconds\.$/.test(await liveText()), 'the pause is announced: ' + await liveText());
  await page.waitForTimeout(250);
  eq((await L()).time, p1.time, 'paused, the time stands still');

  /* ── Step moves exactly one dt ── */
  await page.click('#step');
  const p2 = await L();
  eq(p2.steps, p1.steps + 1, 'Step takes one step');
  near(p2.time - p1.time, 1 / 120, 1e-12, 'which is exactly one dt (1/120 s)');
  eq(p2.running, false, 'and leaves the sim paused');

  /* ── a hidden tab pauses the sim, and coming back does not resume it ── */
  await page.click('#play');
  eq((await L()).running, true, 'running again');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  eq((await L()).running, false, 'a hidden tab pauses it');
  eq(await liveText(), 'Paused: this tab was hidden.', 'the page announces loop.hiddenNote');
  const hiddenAt = (await L()).time;
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(300);
  eq(await L().then(s => [s.running, s.time]), [false, hiddenAt], 'coming back does not resume it');

  /* ── speed ── */
  await page.click('#faster');
  eq([await page.textContent('#speed'), (await L()).speed], ['2x', 2], 'the + button doubles the speed and the readout says so');
  await page.click('#slower'); await page.click('#slower');
  eq(await page.textContent('#speed'), '0.5x', 'the − button halves it');
  await page.click('#faster');
  await page.click('#reset');
  eq(await L().then(s => [s.time, s.steps]), [0, 0], 'Reset goes back to time 0');

  /* ── slider keys change the value and aria-valuetext ── */
  await page.focus(input('length'));
  eq(await page.getAttribute(input('length'), 'aria-valuetext'), '1.00 m', 'the length slider says 1.00 m');
  await page.keyboard.press('ArrowRight');
  eq(await page.evaluate(() => window.panel.get('length')), 1.05, 'ArrowRight moves the slider one step');
  eq(await page.getAttribute(input('length'), 'aria-valuetext'), '1.05 m', 'and aria-valuetext follows');
  eq(await readout('period'), '2.056 s', 'the period readout follows the length');
  await page.keyboard.press('Home');
  eq(await page.getAttribute(input('length'), 'aria-valuetext'), '0.25 m', 'Home goes to the shortest');
  eq(await readout('period'), '1.003 s', 'a quarter of the length is half the period');
  await page.selectOption('#preset', 'metre');
  eq(await page.evaluate(() => window.panel.get('length')), 1, 'a preset sets the length');
  eq(await liveText(), 'Length set to 1.00 meters.', 'and is announced');
  eq(await page.inputValue('#preset'), '', 'the preset menu goes back to its prompt');

  /* ── the bob is dragged along its arc, by pointer and by key ── */
  const c0 = await bobCentre();
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.down();
  await page.mouse.move(c0.x - 60, c0.y - 4, { steps: 4 });
  await page.mouse.move(c0.x - 110, c0.y - 14, { steps: 4 });
  await page.mouse.up();
  const dragged = await page.evaluate(() => window.panel.get('angle'));
  ok(dragged < 0 && dragged >= -30, 'dragging the bob left makes the start angle negative: ' + dragged);
  eq(await page.getAttribute(input('angle'), 'aria-valuetext'), dragged + ' °', 'the start-angle slider follows the bob');
  eq(await page.getAttribute('#bob', 'aria-label'), 'Pendulum bob: ' + Math.abs(dragged) + ' degrees to the left', 'the bob says where it is');
  const c1 = await bobCentre();
  ok(c1.x < c0.x - 40, 'and the bob is drawn there');
  const scale = await page.evaluate(() => document.getElementById('svg').getScreenCTM().a);
  const rodLen = await page.evaluate(() => { const r = document.getElementById('rod'); return Math.hypot(r.x2.baseVal.value - r.x1.baseVal.value, r.y2.baseVal.value - r.y1.baseVal.value); });
  near(rodLen, 220, 0.05, 'the bob stays on its arc: the rod is still 220 units for 1 m (screen scale ' + scale.toFixed(3) + ')');
  await page.focus('#bob');
  await page.keyboard.press('ArrowRight');
  ok(await page.evaluate(() => window.panel.get('angle')) > dragged, 'ArrowRight on the bob moves it right');
  await page.evaluate(() => window.panel.set('angle', 1));
  eq(await page.getAttribute('#bob', 'aria-label'), 'Pendulum bob: 1 degree to the right', 'one degree is singular');
  await page.evaluate(() => window.panel.set('angle', 0));
  eq(await page.getAttribute('#bob', 'aria-label'), 'Pendulum bob: hanging straight down', 'and none is "hanging straight down"');
  await page.evaluate(() => window.panel.set('angle', 10));
  eq(await readout('angle'), '10.0 °', 'the start-angle slider moves the bob back');

  /* ── the period, measured from a ten-swing run, and the recorder ── */
  await page.click('#reset');
  const run = await page.evaluate(() => { window.loop.step(2520); return { m: window.measuredPeriod(), size: window.rec.size(), time: window.loop.time }; });
  near(run.time, 21, 1e-9, '2520 steps of 1/120 s are 21 s of the sim\'s time');
  ok(run.m && run.m.swings >= 9, 'the run holds ten passes through the middle, nine or more whole swings: ' + (run.m && run.m.swings));
  near(run.m && run.m.period, 2.006, 0.001, 'the measured period of a 1.00 m pendulum is 2.006 s');
  eq(run.size, 2521, 'the recorder kept every step and the start');
  const dec = await page.evaluate(() => { const all = window.rec.data(), d = window.rec.decimate(240); return { n: d.length, first: d[0].t === all[0].t, last: d[d.length - 1].t === all[all.length - 1].t }; });
  eq(dec, { n: 240, first: true, last: true }, 'decimate(240) keeps 240 samples, the first and the last among them');
  const range = await page.evaluate(() => window.graph.range());
  // the swing peaks a hair past its 10 degree start (the integrator's amplitude, 10.0007), so the
  // axis top is the next round number up
  eq([range.x0, range.x1, range.y0, range.y1], [11, 21, -20, 20], 'the plot shows the last 10 s, the same distance either side of 0');
  ok(await page.evaluate(() => { const c = document.querySelector('.sim-plot'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n > 500; }), 'the plot has a line drawn on it');
  eq(await page.getAttribute('.sim-plot', 'role'), 'img', 'the plot canvas is an img with a name');
  // the same run on a 2 m pendulum: sqrt(2) times as long
  await page.evaluate(() => window.panel.set('length', 2));
  const run2 = await page.evaluate(() => { window.loop.step(3600); return window.measuredPeriod(); });
  near(run2.period, 2 * Math.PI * Math.sqrt(2 / 9.81), 0.001, 'a 2 m pendulum measures 2.837 s');
  await page.evaluate(() => window.panel.set('length', 1));

  /* ── the prediction hides, then reveals ── */
  const veil = sel => page.evaluate(s => { const n = document.querySelector(s); return [getComputedStyle(n).visibility, n.getAttribute('aria-hidden')]; }, sel);
  await page.click('#play');
  await page.click('#ask');
  eq((await L()).running, false, 'asking for a prediction pauses the sim');
  eq(await page.textContent('.sim-predict [data-sim-part="question"]'), 'Will a heavier bob swing faster?', 'the question is up');
  eq(await veil('[data-sim-readout="period"]'), ['hidden', 'true'], 'the period readout is veiled');
  eq(await veil('.sim-plot'), ['hidden', 'true'], 'and so is the graph');
  ok((await box('.sim-predict')).y < (await box('.sim-controls')).y, 'the question sits at the top of the side column');
  const scanAsk = await a11yScan(page);
  eq(scanAsk.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up (light)');
  await page.click('[data-sim-choice="faster"]');
  eq(await page.textContent('.sim-predict [data-sim-part="chosen"]'), 'Class chose: Faster', 'the class\'s choice is recorded');
  await page.click('.sim-predict [data-sim-part="reveal"]');
  eq(await veil('[data-sim-readout="period"]'), ['visible', null], 'the reveal lifts the veil');
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: The same', 'and shows the answer');
  ok(/depends on the length/.test(await liveText()), 'the answer is announced: ' + await liveText());
  eq(await page.evaluate(() => window.gate.history()), [{ prompt: 'mass', chosen: 'faster', answer: 'same', correct: false }], 'the history holds the one question, in memory');
  await page.click('.sim-predict [data-sim-part="close"]');
  /* at 1024 by 768 the column is under the stage: a question asked comes on screen by itself, Reveal included */
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.evaluate(() => scrollTo(0, 0));
  await settle(page, 150);
  await page.click('#ask');
  await settle(page, 150);
  ok(await page.evaluate(() => { const b = document.querySelector('.sim-predict [data-sim-part="reveal"]').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), '1024x768: the question asked under the stage scrolls on screen, its Reveal button in view');
  await page.click('.sim-predict [data-sim-part="close"]');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => scrollTo(0, 0));
  await settle(page, 150);

  /* ── the snapshot ── */
  const shot = await page.evaluate(async () => {
    const svg = document.getElementById('svg');
    const size = async b => { const bmp = await createImageBitmap(b); return [bmp.width, bmp.height]; };
    const plain = await SimKit.snapshot.svg(svg);
    const bmp = await createImageBitmap(plain);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0);
    const bob = document.getElementById('bob');
    const at = (x, y) => [...ctx.getImageData(Math.round(x * 2), Math.round(y * 2), 1, 1).data];
    const withCaption = await SimKit.snapshot.svg(svg, { caption: 'Length 1.00 m' });
    const stage = await SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 });
    const plot = await SimKit.snapshot.canvas(document.querySelector('.sim-plot'));
    return {
      type: plain.type, plain: await size(plain), caption: await size(withCaption), stage: await size(stage), plot: await size(plot),
      bob: at(bob.cx.baseVal.value, bob.cy.baseVal.value), corner: at(880, 580)
    };
  });
  eq(shot.type, 'image/png', 'snapshot.svg gives a PNG blob');
  eq(shot.plain, [1800, 1200], 'at twice the viewBox: 1800 by 1200');
  eq(shot.caption, [1800, 1288], 'a caption adds a strip under the picture');
  eq(shot.stage[0], 1800, 'snapshot.stage at a logical width of 900 is 1800 wide');
  eq(shot.plot, [640, 380], 'snapshot.canvas is twice the plot\'s logical 320 by 190');
  eq(shot.corner, [255, 255, 255, 255], 'the background is white');
  ok(shot.bob[3] === 255 && shot.bob[0] + shot.bob[1] + shot.bob[2] < 400, 'the bob is drawn in its colour (a CSS variable on the page): rgba ' + shot.bob.join(','));
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#shot')]);
  eq(download.suggestedFilename(), 'pendulum.png', 'the Snapshot button downloads pendulum.png');
  await page.waitForFunction(() => window.live.el.textContent.trim() === 'Saved pendulum.png', null, { timeout: 5000 }).catch(() => {});
  eq(await liveText(), 'Saved pendulum.png', 'and says so');

  /* ── fullscreen keeps the controls on screen ── */
  await page.click('#full');
  await page.waitForFunction(() => document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });
  await settle(page, 300);
  const fs = { stage: await box('#stage'), side: await box('#side'), ctl: await box('.sim-controls'), outs: await box('.sim-readouts') };
  ok(fs.stage.w >= 880 && fs.stage.w <= 960 && fs.stage.bottom <= 720, 'in fullscreen at 1280 by 720 the stage is about 900 by 600: ' + Math.round(fs.stage.w) + ' by ' + Math.round(fs.stage.h));
  ok(fs.side.right <= 1280 && fs.ctl.y >= 0 && fs.outs.bottom <= 720, 'and the controls and readouts are still on screen');
  await page.keyboard.press('Tab');   // focus is on the Fullscreen button, where every hotkey is off
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('Space');
  eq((await L()).running, true, 'Space plays in fullscreen');
  await page.keyboard.press('Space');
  await page.evaluate(() => window.mounted.stage.exit());
  await page.waitForFunction(() => !document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });

  /* ── the observation sheet ── */
  await page.click('#reset');
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      who: [...a.querySelectorAll('.sim-sheet-field > span:first-child')].map(n => n.textContent),
      setup: [...a.querySelectorAll('.sim-sheet-setup tr')].map(tr => [...tr.children].map(c => c.textContent).join(': ')),
      prompts: [...a.querySelectorAll('.sim-sheet-prompt .sim-sheet-h')].map(n => n.textContent),
      lines: a.querySelectorAll('.sim-sheet-line').length,
      table: [a.querySelectorAll('.sim-sheet-data th').length, a.querySelectorAll('.sim-sheet-data tbody tr').length],
      words: [...a.querySelectorAll('.sim-sheet-words li')].map(n => n.textContent),
      picture: a.querySelector('.sim-sheet-picture > svg') ? a.querySelector('.sim-sheet-picture > svg').getAttribute('role') : null,
      pictureFill: a.querySelector('.sim-sheet-picture circle:last-of-type') ? a.querySelector('.sim-sheet-picture svg').querySelectorAll('circle')[1].style.fill : null,
      bobs: document.querySelectorAll('#bob').length,
      focusable: a.querySelectorAll('[tabindex]').length,
      shown: getComputedStyle(a).display
    };
  });
  eq(sheet.title, 'Pendulum: observation sheet', 'the sheet has its title');
  eq(sheet.who, ['Name', 'Date'], 'a name and a date line');
  eq(sheet.setup, ['Length: 1.00 m', 'Bob mass: 0.5 kg', 'Start angle: 10 degrees to the right'], 'the setup table says how the sim was set');
  eq(sheet.prompts, ['My prediction', 'What happened', 'Why'], 'the three prompts');
  eq(sheet.lines, 6, 'two ruled lines under each');
  eq(sheet.table, [4, 4], 'the measurements table: four columns, four blank rows');
  eq(sheet.words, ['pendulum', 'swing', 'length', 'mass', 'gravity'], 'the word box');
  eq(sheet.picture, 'img', 'the picture is a copy of the stage, named as an image');
  ok(/^rgb\(/.test(sheet.pictureFill || ''), 'the copy carries its paint on each node, not a CSS variable: ' + sheet.pictureFill);
  eq([sheet.bobs, sheet.focusable], [1, 0], 'the copy repeats no id and takes no focus');
  eq(sheet.shown, 'none', 'on screen the sheet is not shown');

  // Ctrl+P presses no button: beforeprint builds the sheet again, from the setup as it is now
  await page.evaluate(() => { window.panel.set('length', 1.5); window.dispatchEvent(new Event('beforeprint')); });
  eq(await page.textContent('#printArea .sim-sheet-setup td'), '1.50 m', 'beforeprint rebuilds the sheet (Ctrl+P)');
  await page.evaluate(() => window.panel.set('length', 1));

  // the Preview button: PrintKit's dialog, and its count against Chromium's own PDF
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  const previewSays = await page.textContent('.pk-preview-status');
  eq(previewSays, 'Page 1 of 1', 'the preview shows the sheet as one page');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  const onPaper = await page.evaluate(() => ({
    area: getComputedStyle(document.getElementById('printArea')).display,
    app: getComputedStyle(document.querySelector('main')).display,
    ink: getComputedStyle(document.querySelector('#printArea .sim-sheet-title')).color,
    clipped: [...document.querySelectorAll('#printArea *')].filter(n => n.tagName.toLowerCase() !== 'svg' && getComputedStyle(n).overflow === 'hidden').length
  }));
  eq(onPaper, { area: 'block', app: 'none', ink: 'rgb(0, 0, 0)', clipped: 0 }, 'on paper: the sheet alone, black ink, nothing clipped');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, 'Chromium prints it on one page, as the preview said');
  /* A plain Ctrl+P builds the sheet on beforeprint, when print-area.css's `body * { visibility:
     hidden }` already applies to the stage it copies. The copy once carried that hidden inline on
     every node and printed a blank picture (AI-132; 095 and 103 did, 104 worked round it). */
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const ctrlP = await page.evaluate(() => {
    const shapes = [...document.querySelectorAll('#printArea .sim-sheet-picture svg *')].filter(n => /^(path|circle|line|rect|text|ellipse|polygon)$/.test(n.tagName.toLowerCase()));
    return [shapes.length > 0, shapes.filter(n => getComputedStyle(n).visibility !== 'visible').length];
  });
  eq(ctrlP, [true, 0], 'Ctrl+P: the sheet built on beforeprint draws the picture, none of it hidden');
  await page.emulateMedia({ media: 'screen' });

  /* A copy keeps what points at an id in it (AI-132, ML-83): an arrowhead's marker-end, given as
     an attribute or by a class, and a gradient fill, renamed with the copy's ids; and what a sim
     hides on purpose stays hidden. */
  const refs = await page.evaluate(() => {
    const NS = 'http://www.w3.org/2000/svg';
    const style = document.createElement('style');
    style.textContent = '.t-arrow { marker-end: url(#t-head); } .t-off { visibility: hidden; } .t-halo { paint-order: stroke; stroke: #fff; stroke-width: 6px; }';
    document.head.appendChild(style);
    const host = document.createElement('div');
    host.innerHTML = '<svg xmlns="' + NS + '" viewBox="0 0 100 100"><defs>' +
      '<marker id="t-head" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z"/></marker>' +
      '<linearGradient id="t-grad"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>' +
      '<path id="t-a" d="M10 10L90 10" stroke="#000" marker-end="url(#t-head)"/>' +
      '<path id="t-b" class="t-arrow" d="M10 50L90 50" stroke="#000"/>' +
      '<rect x="10" y="70" width="80" height="20" fill="url(#t-grad)"/>' +
      '<text class="t-off" x="10" y="95">hidden</text><text class="t-halo" x="10" y="40">halo</text>' +
      '<text paint-order="stroke" stroke="#fff" stroke-width="6" x="50" y="40">attr</text><text x="10" y="60">plain</text></svg>';
    document.body.appendChild(host);
    const sheet = SimKit.observationSheet({ title: 't', picture: host.firstChild });
    const copy = sheet.querySelector('.sim-sheet-picture svg');
    document.getElementById('printArea').appendChild(sheet);
    const resolves = (n, prop) => {
      const m = /url\("?#([^")]+)"?\)/.exec(getComputedStyle(n).getPropertyValue(prop));
      const target = m && document.getElementById(m[1]);
      return !!target && copy.contains(target);
    };
    const paths = copy.querySelectorAll(':scope > path');
    const out = {
      attr: resolves(paths[0], 'marker-end'),
      byClass: resolves(paths[1], 'marker-end'),
      grad: resolves(copy.querySelector(':scope > rect'), 'fill'),
      hidden: getComputedStyle(copy.querySelector('text')).visibility,
      /* a halo is painted stroke first: by a class or an attribute, the copy keeps the order (ML-85) */
      halo: [...copy.querySelectorAll('text')].slice(1).map(t => getComputedStyle(t).paintOrder)
    };
    sheet.remove(); host.remove(); style.remove();
    return out;
  });
  eq(refs, { attr: true, byClass: true, grad: true, hidden: 'hidden', halo: ['stroke', 'stroke', 'normal'] }, 'a copy\'s marker-end (attribute or class) and gradient fill name its own renamed ids; a hidden-on-purpose node stays hidden; a halo keeps its paint order');
  // the Print button builds the sheet and calls print()
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; window.panel.set('mass', 1.2); });
  await page.click('#print');
  eq([await page.evaluate(() => window.printed), await page.evaluate(() => document.querySelectorAll('#printArea .sim-sheet-setup td')[1].textContent)], [1, '1.2 kg'], 'Print builds the sheet as it is now and prints once');
  await page.evaluate(() => window.panel.set('mass', 0.5));

  /* ── axe, both themes; nothing stored; nothing offsite ── */
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');

  const lum = c => { const m = c.match(/\d+/g).map(Number); return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000; };
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  ok(lum(await page.evaluate(() => getComputedStyle(document.querySelector('.sim-label')).color)) > 160, 'the side column is light on dark');
  ok(lum(await page.evaluate(() => getComputedStyle(document.getElementById('clock')).fill)) < 90, 'the stage is a paper sheet: its ink stays dark');
  await page.click('#ask');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');

  /* ══ a shared setup: ?sim= ══ */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  eq(await page.evaluate(() => window.simState.payload()), { schema: 1, values: { length: 1, mass: 0.5, angle: 10 } }, 'the payload is the setup and its schema');
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { length: 1.5, mass: 1.2, angle: -20 } }));
  await settle(sp);
  eq(await sp.evaluate(() => window.panel.values()), { length: 1.5, mass: 1.2, angle: -20 }, 'a shared setup opens as it was sent');
  eq(await sp.textContent('[data-sim-readout="period"] [data-sim-part="value"]'), '2.457 s', 'and the sim is drawn from it');
  ok(!/sim=/.test(sp.url()), 'the link is taken off the address: ' + sp.url().replace(BASE, ''));
  eq(await sp.evaluate(() => window.loop.running), false, 'a shared setup opens paused');
  // out of range: every field is clamped by the page's validate()
  await sp.goto(await link({ schema: 1, values: { length: 99, mass: -4, angle: 400, extra: 'x' } }));
  await settle(sp);
  eq(await sp.evaluate(() => window.panel.values()), { length: 2, mass: 0.1, angle: 30 }, 'out-of-range values arrive clamped');
  // refused: another schema, a missing field, something that is not a setup
  for (const [what, bad] of [
    ['another schema', { schema: 2, values: { length: 1.5, mass: 1, angle: 5 } }],
    ['a missing field', { schema: 1, values: { length: 1.5, mass: 1 } }],
    ['a field that is not a number', { schema: 1, values: { length: '1.5', mass: 1, angle: 5 } }],
    ['no values', { schema: 1 }]
  ]) {
    await sp.goto(await link(bad));
    await settle(sp);
    eq(await sp.evaluate(() => window.panel.values()), { length: 1, mass: 0.5, angle: 10 }, 'a link with ' + what + ' changes nothing');
    ok(await sp.evaluate(() => { const n = document.getElementById('shareNote'); return !n.hidden && n.textContent.length > 10; }), 'and the page says the link could not be opened (' + what + ')');
  }
  // the Share button opens the one share sheet, with this page's link in it
  await sp.goto(URL_PAGE);
  await settle(sp);
  await sp.click('#share');
  await sp.waitForSelector('.share-sheet', { timeout: 5000 });
  eq(await sp.evaluate(() => document.querySelector('.share-sheet h2').textContent), 'Share this pendulum', 'Share opens the shared sheet');
  const made = await sp.evaluate(() => Share.buildLink({ getState: window.simState.payload, param: window.simState.param }).url);
  ok(/[?&]sim=/.test(made), 'whose link carries ?sim=');
  await sp.goto(made);
  await settle(sp);
  eq(await sp.evaluate(() => [window.panel.values(), document.getElementById('shareNote').hidden]), [{ length: 1, mass: 0.5, angle: 10 }, true], 'and the link the sheet makes opens with no complaint');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared-setup page');
  eq(sp.__blocked, [], 'no offsite request there');

  /* ══ WS18: the teacher's own question: add it, share it, open it, ask it, print it ══ */
  const tp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await tp.goto(URL_PAGE);
  await settle(tp);
  const part = n => `.sim-predict [data-sim-part="${n}"]`;
  const AT = { q: 'Which pulls harder on the bob?', a: 'The Earth', b: 'The bob', c: 'The same', why: 'Newton\'s third law: the pulls are equal and opposite.' };
  await tp.click('#ask');
  ok(await tp.isVisible(part('custom-add')) && !(await tp.isVisible(part('custom-form'))), 'the panel has Add a question, and its form is shut');
  /* a bad form says so, and saves nothing */
  await tp.click(part('custom-add'));
  ok(await tp.isVisible(part('custom-form')), 'Add a question opens the form');
  await tp.click(part('custom-save'));
  ok(/Type your question/.test(await tp.textContent(part('custom-error'))) && await tp.evaluate(() => window.gate.custom() === null), 'saving it empty says what is missing and saves nothing');
  await tp.fill(part('custom-question'), AT.q);
  const choices = tp.locator(part('custom-choice'));
  await choices.nth(0).fill(AT.a); await choices.nth(1).fill(AT.b); await choices.nth(2).fill(AT.c);
  await tp.locator(part('custom-right')).nth(2).check();
  await tp.fill(part('custom-why'), AT.why);
  /* the text stays inside its container: every field and line of the form, at three sizes and at 360 px */
  const fits = () => tp.evaluate(() => {
    const root = document.querySelector('.sim-predict').getBoundingClientRect();
    const bad = [];
    const kids = [...document.querySelectorAll('.sim-predict *')].filter(n => n.offsetParent !== null);
    kids.forEach(n => {
      const r = n.getBoundingClientRect();
      if (r.width && (r.left < root.left - 0.5 || r.right > root.right + 0.5)) bad.push('outside:' + n.tagName + '.' + n.className);
      if (n.matches('label, p, button, span') && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible') bad.push('clipped:' + n.textContent.slice(0, 20));
      if (n.matches('p, label, legend') && n.scrollWidth > n.clientWidth + 1) bad.push('wide:' + n.textContent.slice(0, 20));
    });
    const form = [...document.querySelector('.sim-predict-form').children];
    for (let i = 1; i < form.length; i++) {
      const a = form[i - 1].getBoundingClientRect(), b = form[i].getBoundingClientRect();
      if (!form[i].hidden && !form[i - 1].hidden && a.bottom > b.top + 1) bad.push('overlap:' + i);
    }
    return { bad, side: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
  });
  for (const [vw, vh] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    await tp.setViewportSize({ width: vw, height: vh });
    await settle(tp, 150);
    const f = await fits();
    eq(f.bad, [], `the form's text stays in its panel at ${vw} by ${vh}`);
    ok(f.side, `the page does not scroll sideways with the form open at ${vw} px`);
  }
  await tp.setViewportSize({ width: 1280, height: 720 });
  await settle(tp, 150);
  await tp.click(part('custom-save'));
  eq(await tp.evaluate(() => window.gate.custom()), { question: AT.q, choices: [AT.a, AT.b, AT.c], answer: 2, explain: AT.why }, 'Save question keeps what was typed');
  eq(await tp.textContent(part('question')), AT.q, 'and the question is asked at once');
  eq(await tp.locator(part('choice')).allTextContents(), [AT.a, AT.b, AT.c], 'with its choices');
  eq(await tp.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage))), [], 'adding a question stores nothing on the device');
  await tp.locator(part('choice')).nth(2).click();
  await tp.click(part('reveal'));
  ok(/Answer: The same/.test(await tp.textContent(part('answer'))) && await tp.textContent(part('explain')) === AT.why, 'Reveal shows the ticked answer and the why');
  /* the link */
  const url = await tp.evaluate(() => Share.buildLink({ getState: window.simState.payload, param: window.simState.param }).url);
  ok(/[?&]sim=/.test(url), 'Share makes a ?sim= link: ' + url.length + ' characters');
  const wire = await tp.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('sim')), url);
  eq(Object.keys(wire.values).sort(), ['_q', '_q1', '_q2', '_q3', '_qa', '_qe', 'angle', 'length', 'mass'], 'the link carries the question under the reserved keys');
  /* a fresh page opens it */
  const fp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await fp.goto(url);
  await settle(fp);
  eq(await fp.evaluate(() => window.gate.custom()), { question: AT.q, choices: [AT.a, AT.b, AT.c], answer: 2, explain: AT.why }, 'a fresh page opens the link with the same question');
  eq(await fp.evaluate(() => window.panel.values()), { length: 1, mass: 0.5, angle: 10 }, 'and the setup as it was');
  for (let i = 0; i < 4; i++) {
    if (await fp.evaluate(() => window.gate.open === 'custom')) break;
    if (await fp.evaluate(() => window.gate.open !== null && !window.gate.revealed)) await fp.click(part('reveal'));
    await fp.click('#ask');
  }
  eq(await fp.evaluate(() => window.gate.open), 'custom', 'Ask the next question reaches it after the built-in ones');
  eq(await fp.textContent(part('question')), AT.q, 'it is asked: the question on screen');
  ok(await fp.evaluate(() => document.querySelector('.sim-veiled') !== null), 'and the sim is veiled for it, as for the built-in questions');
  await fp.locator(part('choice')).nth(0).click();
  await fp.click(part('reveal'));
  ok(/Answer: The same/.test(await fp.textContent(part('answer'))), 'Reveal answers it');
  /* the sheet: on screen it is built; on paper it is one page with the circled-choice item */
  await fp.evaluate(() => window.sheet.render());
  const paper = await fp.evaluate(() => {
    const b = document.querySelector('#printArea .sim-sheet-custom');
    return b && { h: 'x', q: b.querySelector('.sim-sheet-q').textContent, c: [...b.querySelectorAll('.sim-sheet-choices li')].map(l => l.textContent), circle: b.querySelector('.sim-sheet-circle').textContent, lines: b.querySelectorAll('.sim-sheet-line').length, all: document.getElementById('printArea').textContent };
  });
  eq([paper && paper.q, paper && paper.c, paper && paper.lines], ['Teacher\'s question: ' + AT.q, ['A' + AT.a, 'B' + AT.b, 'C' + AT.c, '(circle one)'], 2], 'the sheet has "Teacher\'s question: ...", the choices lettered, (circle one) and two ruled lines');
  ok(paper && !paper.all.includes('Newton'), 'the why is not on the student\'s sheet');
  await fp.emulateMedia({ media: 'print' });
  /* the fixture's sheet has 52 px to spare and the question takes about 120: a sheet as full as this one goes to a second page, with the
     question kept whole (break-inside: avoid) rather than cut; a sheet with room stays one page (140's lesson smoke checks a real one) */
  const withIt = pdfPageCount(await fp.pdf({ format: 'Letter' }));
  ok(withIt >= 1 && withIt <= 2, 'Chromium prints the sheet with it on one page, or two when the sheet was already full (got ' + withIt + ')');
  eq(await fp.evaluate(() => getComputedStyle(document.querySelector('#printArea .sim-sheet-custom')).breakInside), 'avoid', 'and never cuts the question across a page');
  await fp.emulateMedia({ media: 'screen' });
  eq(fp.__errs, [], 'no page or console errors opening it'); eq(fp.__blocked, [], 'no offsite request there');
  /* a damaged question in a link: the rest opens, the question is left out and the page says so */
  const badUrl = URL_PAGE + '?sim=' + await tp.evaluate(() => StateLink.encodeState({ schema: 1, values: { length: 1.5, mass: 1.2, angle: -20, _q: 'Q?', _q1: 'a', _q2: 'b', _qa: 9 } }));
  await fp.goto(badUrl);
  await settle(fp);
  eq(await fp.evaluate(() => [window.panel.values(), window.gate.custom()]), [{ length: 1.5, mass: 1.2, angle: -20 }, null], 'a link with a question out of range opens its setup without it');
  ok(/teacher's question/.test(await fp.textContent('#shareNote')), 'and says that the question was left out');
  /* Remove my question */
  await tp.click(part('custom-remove'));
  eq(await tp.evaluate(() => [window.gate.custom(), 'custom' in window.simState.payload().values || '_q' in window.simState.payload().values]), [null, false], 'Remove my question takes it from the gate and from the link');
  eq(tp.__errs, [], 'no page or console errors adding one'); eq(tp.__blocked, [], 'no offsite request');
  await fp.close(); await tp.close();

  /* ══ reduced motion: the page opens paused, whatever asked for a run ══ */
  const ap = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await ap.goto(URL_PAGE + '?autoplay=1');
  await ap.waitForFunction(() => window.loop && window.loop.time > 0.2, null, { timeout: 5000 }).catch(() => {});
  eq(await ap.evaluate(() => window.loop.running), true, 'with ?autoplay=1 the fixture starts running');
  // the OS setting turns on mid-run: the run is paused and the speed is held to 1x
  await ap.evaluate(() => { window.loop.setSpeed(4); window.pauses = []; window.loop.on('pause', r => window.pauses.push(r)); });
  await ap.emulateMedia({ reducedMotion: 'reduce' });
  await ap.waitForFunction(() => window.pauses.length > 0, null, { timeout: 5000 }).catch(() => {});
  eq(await ap.evaluate(() => [window.pauses, window.loop.running, window.loop.speed]), [['reduced'], false, 1], 'reduced motion turning on pauses a running sim and holds it to 1x');
  eq(await ap.textContent('#speed'), '1x', 'and the speed readout says 1x');
  await ap.close();
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 500);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running, window.loop.time]), [true, false, 0], 'under reduced motion the same address opens paused at time 0');
  await rp.click('#play');
  await rp.waitForFunction(() => window.loop.time > 0.1, null, { timeout: 5000 }).catch(() => {});
  eq(await rp.evaluate(() => window.loop.running), true, 'Play is still allowed: the teacher asked for it');
  await rp.click('#faster');
  eq(await rp.textContent('#speed'), '1x', 'and the speed stays at 1x');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-sim-kit: ${passed} passed, ${failed} FAILED` : `smoke-sim-kit: ${passed} passed`);
process.exit(failed ? 1 : 0);
