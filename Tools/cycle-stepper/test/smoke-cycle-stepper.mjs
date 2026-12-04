// smoke-cycle-stepper.mjs — 095 Cycle Stepper in a real browser (S16, AI-118).
//
//   node Tools/cycle-stepper/test/smoke-cycle-stepper.mjs   (npm run test:cycle-stepper-smoke)
//
// What it holds, in the spec's words: Next walks every step of every cycle and the caption
// changes each time; Show all highlights none; the blank print shows as many numbered labels
// as the cycle has nodes; reduced motion opens paused. And beyond them: Play advances one step
// per 4 s of loop time and the kit's speed buttons change that; Previous and the arrow keys
// walk back and forth; "Fast and slow carbon" draws the slow processes dotted; the prediction
// veils the process names and the caption and reveals on the step it asked about; a shared
// diagram opens as sent (clamped when it is not); the sheet has its word bank and an answer key
// on a second page and Chromium's PDF agrees with the preview; axe is clean in both themes; the
// page stores nothing and asks for nothing offsite. Exits 1 on any failure.

/* global CycleData -- 095's data file (Tools/cycle-stepper/cy-data.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8808;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/095-cycle-stepper.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const caption = () => page.textContent('#caption');
  const current = () => page.evaluate(() => [...document.querySelectorAll('#svg .cy-edge.is-current')].map(g => g.getAttribute('data-edge')));
  const liveText = () => page.evaluate(() => window.live.el.textContent.trim());

  /* ── the standard layout, and it opens paused on step 1 of the water cycle ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const st = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { bottom: r.bottom, w: r.width }; });
  ok(st.bottom <= 1080, 'the diagram and its caption are whole on a 1920 by 1080 screen (bottom ' + Math.round(st.bottom) + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), 'diagram text is at least 18 logical px');
  eq(await page.evaluate(() => [window.loop.running, window.cy.state.cycle, window.cy.state.index]), [false, 'water', 0], 'opens paused on step 1 of the water cycle');
  eq(await current(), ['evaporation'], 'step 1 is evaporation, highlighted');
  ok(/^Evaporation: the Sun/.test(await caption()), 'its caption names the Sun: ' + (await caption()).slice(0, 60));
  eq(await readout('step'), '1 of 8', 'the step readout');
  eq(await readout('driver'), 'The Sun’s energy', 'the driver readout');
  await page.evaluate(() => { window.cy.setCycle('carbon', 'quiet'); window.cy.go(3, 'quiet'); });
  ok(await page.evaluate(() => { const s = document.getElementById('side').getBoundingClientRect(); return [...document.querySelectorAll('#side .sim-readout dd')].every(d => d.getBoundingClientRect().right <= s.right + 1); }),
    'the long readouts wrap inside the side column');
  await page.evaluate(() => { window.cy.setCycle('water', 'quiet'); window.cy.go(0, 'quiet'); });
  eq(await readout('route'), 'Ocean to Water vapor in the air', 'the from-and-to readout');
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('#svg .cy-edge.is-current path')).strokeDasharray !== 'none'), true,
    'the current arrow is dashed, not only coloured');

  /* ── Next walks every step of every cycle, and the caption changes each time ── */
  for (const [cycle, n] of [['water', 8], ['carbon', 14], ['rock', 10]]) {
    await page.check(`[data-sim-control="cycle"] input[value="${cycle}"]`);
    await settle(page, 50);
    const order = await page.evaluate(() => CycleData.get(window.cy.state.cycle).order);
    eq(order.length, n, `${cycle}: ${n} steps`);
    const seen = [], caps = new Set();
    for (let i = 0; i < n; i++) {
      seen.push((await current())[0]);
      caps.add(await caption());
      if (i === 2) eq(await readout('step'), `3 of ${n}`, `${cycle}: the readout says 3 of ${n} on the third step`);
      await page.click('#next');
    }
    eq(seen, order, `${cycle}: Next walks every step in order`);
    eq(caps.size, n, `${cycle}: the caption is different on every step`);
    eq(await current(), [order[0]], `${cycle}: Next after the last step goes round to the first`);
    await page.click('#prev');
    eq(await current(), [order[n - 1]], `${cycle}: Previous from the first goes to the last`);
    await page.evaluate(() => window.cy.go(0, 'quiet'));
    eq(await page.evaluate(() => document.querySelectorAll('#svg .cy-edge.is-dim').length), await page.evaluate(() => CycleData.get(window.cy.state.cycle).edges.length - 1),
      `${cycle}: every other arrow is dimmed`);
  }
  // the keys
  await page.check('[data-sim-control="cycle"] input[value="water"]');
  await page.locator('h1').click();
  await page.keyboard.press('ArrowRight');
  eq(await current(), ['condensation'], 'Right arrow steps forward');
  ok(/^Step 2 of 8: Condensation/.test(await liveText()), 'and the step is announced: ' + (await liveText()).slice(0, 40));
  await page.keyboard.press('ArrowLeft');
  eq(await current(), ['evaporation'], 'Left arrow steps back');

  /* ── Show all highlights none ── */
  await page.click('#showAll');
  eq(await current(), [], 'Show all highlights no arrow');
  eq(await page.evaluate(() => document.querySelectorAll('#svg .cy-edge.is-dim').length), 0, 'and dims none');
  eq(await readout('step'), 'All 8 shown', 'the step readout says all are shown');
  eq(await page.getAttribute('#showAll', 'aria-pressed'), 'true', 'Show all is pressed');
  await page.click('#next');
  eq(await current(), ['evaporation'], 'Next from Show all starts at step 1');

  /* ── Play: one step per 4 s of loop time; the kit's speed changes that ── */
  await page.evaluate(() => window.loop.step(79));
  eq(await current(), ['evaporation'], '3.95 s of loop time: still step 1');
  await page.evaluate(() => window.loop.step(1));
  eq(await current(), ['condensation'], 'at 4 s the next step');
  await page.click('#play');
  eq(await page.evaluate(() => [window.loop.running, document.getElementById('play').textContent]), [true, 'Pause'], 'Play runs and the button says Pause');
  await page.click('#faster'); await page.click('#faster');
  eq(await page.textContent('#speed'), '4x', 'faster twice is 4x');
  await page.waitForFunction(() => window.cy.state.index >= 2, null, { timeout: 4000 }).catch(() => {});
  ok(await page.evaluate(() => window.cy.state.index >= 2), 'at 4x a step comes about every second');
  await page.click('#play');
  eq(await page.evaluate(() => window.loop.running), false, 'Pause stops it');
  await page.click('#slower'); await page.click('#slower');

  /* ── Fast and slow carbon ── */
  await page.selectOption('#preset', 'pace');
  await settle(page, 50);
  eq(await page.evaluate(() => window.cy.state), { cycle: 'carbon', view: 'pace', index: await page.evaluate(() => window.cy.state.index), labels: true, blank: false }, 'the preset shows the carbon cycle');
  const pace = await page.evaluate(() => ({
    slow: [...document.querySelectorAll('#svg .cy-edge.is-slow')].map(g => g.getAttribute('data-edge')).sort(),
    want: CycleData.get('carbon').edges.filter(e => e.pace === 'slow').map(e => e.id).sort(),
    fast: document.querySelectorAll('#svg .cy-edge.is-fast').length,
    dots: getComputedStyle(document.querySelector('#svg .cy-edge.is-slow path')).strokeDasharray,
    solid: getComputedStyle(document.querySelector('#svg .cy-edge.is-fast path')).strokeDasharray
  }));
  eq(pace.slow, pace.want, 'the slow processes are drawn slow');
  eq(pace.fast + pace.slow.length, 14, 'every carbon arrow is fast or slow');
  ok(pace.dots !== 'none' && pace.solid === 'none', 'slow is dotted and fast is solid, so colour is not the only signal');
  eq(await current(), [], 'and no single step is highlighted');
  ok(/Dotted arrows are slow/.test(await caption()), 'the caption says which is which');

  /* ── the prediction veils the names and the caption, and reveals on its step ── */
  await page.selectOption('#preset', 'rock');
  await page.click('#ask');
  await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
  eq(await page.textContent('.sim-predict-q'), 'Can a metamorphic rock become a sedimentary rock?', 'Predict asks the rock question on the rock cycle');
  eq(await page.evaluate(() => ['caption', 'edgeLabels'].map(id => document.getElementById(id).classList.contains('sim-veiled'))), [true, true],
    'the caption and the process names are veiled');
  const scanAsk = await a11yScan(page);
  eq(scanAsk.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up');
  await page.click('.sim-predict-choice >> text=Yes');
  await page.click('.sim-predict-actions button >> text=Reveal');
  await settle(page, 50);
  eq(await current(), ['weathering-metamorphic'], 'the reveal shows metamorphic rock weathering into sediment');
  ok(!(await page.evaluate(() => document.getElementById('caption').classList.contains('sim-veiled'))), 'and the caption is back');
  const closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── blank labels: numbers for the stores, letters for the processes, a word bank ── */
  for (const cycle of ['water', 'carbon', 'rock']) {
    await page.selectOption('#preset', cycle);
    await page.check('[data-sim-control="blank"] [data-sim-part="input"]');
    await settle(page, 50);
    const b = await page.evaluate(() => {
      const c = CycleData.get(window.cy.state.cycle);
      const svgText = document.getElementById('svg').textContent;
      return {
        nodes: c.nodes.length, edges: c.edges.length,
        nodeTags: [...document.querySelectorAll('#svg [data-node-tag]')].map(t => t.textContent).sort((a, b) => a - b).join(),
        edgeTags: document.querySelectorAll('#svg [data-edge-tag]').length,
        named: c.nodes.filter(n => svgText.includes(n.label)).length + c.edges.filter(e => svgText.includes(e.label)).length,
        bank: !document.getElementById('bank').hidden,
        words: document.querySelectorAll('#bankList li').length,
        wordsWant: c.nodes.length + CycleData.processNames(c).length
      };
    });
    eq(b.nodeTags, Array.from({ length: b.nodes }, (_, i) => i + 1).join(), `${cycle}: one numbered label per store`);
    eq(b.edgeTags, b.edges, `${cycle}: one lettered label per arrow`);
    eq(b.named, 0, `${cycle}: no name is left on the diagram`);
    eq([b.bank, b.words], [true, b.wordsWant], `${cycle}: the word bank lists every store and every process once`);
    eq(await readout('process'), '–', `${cycle}: the readouts give no name away`);
    await page.uncheck('[data-sim-control="blank"] [data-sim-part="input"]');
  }

  /* ── the print: the blank-label sheet for the chosen cycle ── */
  await page.selectOption('#preset', 'water');
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const pic = a.querySelector('.sim-sheet-picture svg');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      nodeTags: pic ? pic.querySelectorAll('[data-node-tag]').length : -1,
      edgeTags: pic ? pic.querySelectorAll('[data-edge-tag]').length : -1,
      words: a.querySelectorAll('.sim-sheet-words li').length,
      frames: [...a.querySelectorAll('.sim-sheet-prompt .sim-sheet-h')].map(h => h.textContent.slice(0, 20)),
      keyRows: [...a.querySelectorAll('.cy-key tbody')].map(tb => tb.rows.length),
      /* every printed arrow's marker-end names a marker inside the printed copy (SimKit renames
         the ids of the copy and, since AI-132, the url(#id)s that point at them) */
      heads: pic ? [...pic.querySelectorAll('[data-edge] path')].filter(p => {
        const m = /url\("?#([^")]+)"?\)/.exec(getComputedStyle(p).markerEnd);
        const mk = m && document.getElementById(m[1]);
        return !!mk && pic.contains(mk) && mk.tagName.toLowerCase() === 'marker';
      }).length : -1,
      ink: pic ? getComputedStyle(pic.querySelector('rect')).stroke : ''
    };
  });
  eq(sheet.title, 'Water cycle: label the diagram', 'the sheet is the water cycle');
  eq([sheet.nodeTags, sheet.edgeTags], [6, 8], 'its diagram has 6 numbered stores and 8 lettered processes');
  eq(sheet.words, 14, 'its word bank has the 14 names');
  eq(sheet.heads, 10, 'every printed arrow has its head (8 processes, precipitation with three)');
  eq(sheet.frames, ['The Sun’s energy cau', 'Gravity causes _____', 'Together, the Sun’s '], 'the three sentence frames about the Sun and gravity');
  eq(sheet.keyRows, [6, 8], 'the answer key lists every store and every process');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  const previewSays = await page.textContent('.pk-preview-status');
  eq(previewSays, 'Page 1 of 2', 'the preview shows the sheet and the answer key: two pages');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  const onPaper = await page.evaluate(() => ({
    area: getComputedStyle(document.getElementById('printArea')).display,
    app: getComputedStyle(document.querySelector('main')).display,
    ink: getComputedStyle(document.querySelector('#printArea .sim-sheet-title')).color
  }));
  eq(onPaper, { area: 'block', app: 'none', ink: 'rgb(0, 0, 0)' }, 'on paper: the sheet alone, in black');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, 'Chromium prints two pages, as the preview said');
  /* a plain Ctrl+P builds the sheet on beforeprint, with print-area.css already hiding the page:
     the diagram must still be drawn (it printed blank until AI-132's kit fix) */
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  eq(await page.evaluate(() => {
    const s = document.querySelector('#printArea .sim-sheet-picture svg');
    const shapes = [...s.querySelectorAll('path, rect, text')].filter(n => !n.closest('marker'));
    return [shapes.length > 0, shapes.filter(n => getComputedStyle(n).visibility !== 'visible').length];
  }), [true, 0], 'Ctrl+P: the diagram on the sheet is drawn, none of it hidden');
  await page.emulateMedia({ media: 'screen' });
  for (const [cycle, nodes] of [['carbon', 7], ['rock', 5]]) {
    await page.selectOption('#preset', cycle);
    await page.evaluate(() => window.sheet.render());
    eq(await page.evaluate(() => document.querySelectorAll('#printArea .sim-sheet-picture svg [data-node-tag]').length), nodes,
      `${cycle}: the printed diagram has ${nodes} numbered labels`);
    await page.emulateMedia({ media: 'print' });
    eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, `${cycle}: two pages, the sheet and its key`);
    await page.emulateMedia({ media: 'screen' });
  }
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
  await page.click('#print');
  eq(await page.evaluate(() => [window.printed, document.querySelector('#printArea .sim-sheet-title').textContent]), [1, 'Rock cycle: label the diagram'],
    'Print builds the sheet for the cycle on screen and prints once');

  /* ── axe both themes; nothing stored; nothing offsite ── */
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');

  /* ── a shared diagram: ?sim= ── */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { cycle: 'carbon', view: 'step', index: 3, labels: false, blank: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.cy.state.cycle, window.cy.state.index, window.cy.state.labels, window.loop.running]), ['carbon', 3, false, false],
    'a shared diagram opens on its cycle and step, paused');
  eq(await sp.evaluate(() => document.querySelectorAll('#svg [data-edge-label]').length), 0, 'with the process names hidden as sent');
  await sp.goto(await link({ schema: 1, values: { cycle: 'rock', view: 'pace', index: 99, labels: true, blank: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.cy.state.view, window.cy.state.index, window.cy.state.blank]), ['all', 9, true], 'out-of-range values arrive clamped');
  await sp.goto(await link({ schema: 1, values: { cycle: 'nitrogen', view: 'step', index: 0, labels: true, blank: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.cy.state.cycle, document.getElementById('shareNote').hidden]), ['water', false], 'a cycle that does not exist is refused, and the page says so');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── reduced motion opens paused, whatever asked for a run ── */
  const ap = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await ap.goto(URL_PAGE + '?autoplay=1');
  await settle(ap, 300);
  eq(await ap.evaluate(() => window.loop.running), true, 'with ?autoplay=1 it starts playing');
  await ap.close();
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running, window.cy.state.index]), [true, false, 0], 'under reduced motion the same address opens paused on step 1');
  await rp.click('#play');
  await rp.evaluate(() => window.loop.step(80));
  eq(await rp.evaluate(() => window.cy.state.index), 1, 'Play is still allowed, and a step still advances');
  await rp.click('#play');
  await rp.evaluate(() => window.loop.play());
  await rp.waitForTimeout(300);
  eq(await rp.evaluate(() => document.querySelector('#svg .cy-edge.is-current path').style.strokeDashoffset), '', 'with no flow along the arrow');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-cycle-stepper: ${passed} passed, ${failed} FAILED` : `smoke-cycle-stepper: ${passed} passed`);
process.exit(failed ? 1 : 0);
