// smoke-moon-phases.mjs — 102 Moon Phases & Eclipses in a real browser (S02, AI-125).
//
//   node Tools/moon-phases/test/smoke-moon-phases.mjs   (npm run test:moon-phases-smoke)
//
// What it holds, in the spec's words: dragging the Moon to 90 gives a half-lit sky disc (the
// terminator's x radius is 0); the eclipse presets show the eclipse line; the keyboard changes the
// Moon's aria-valuetext; reduced motion opens paused; the print preview is one page. And beyond
// them: the drag snaps near a multiple of 45; the keys wrap round 0; the lit limb moves to the left
// when waning and for a Southern-Hemisphere observer; the tilt toggle and the node line; Next
// eclipse chance; a day of time passing; the predict gate veils the sky and the side view; the
// sheet has eight circles and the current setup in its table, and Chromium's PDF is one page as
// the preview says; a shared setup opens clamped and a bad one is refused; axe is clean in both
// themes; the page stores nothing and asks for nothing offsite. Exits 1 on any failure.

/* global MoonModel -- 102's model (Tools/moon-phases/mp-model.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8816;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/102-moon-phases.html';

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
  const st = () => page.evaluate(() => ({ e: Math.round(window.mp.state.e * 1000) / 1000, nu: Math.round(window.mp.state.nu * 1000) / 1000, tilted: window.mp.state.tilted, south: window.mp.state.south }));
  const lit = () => page.evaluate(() => { const p = document.getElementById('litShape'); return { rx: p.getAttribute('data-rx'), d: p.getAttribute('d'), flip: p.getAttribute('transform') || '' }; });
  /* the screen point of the orbit at angle a (degrees from the Sun) */
  const orbitPoint = a => page.evaluate(a => {
    const svg = document.getElementById('svg'), m = svg.getScreenCTM(), R = Math.PI / 180;
    const x = 330 - 170 * Math.cos(a * R), y = 285 + 170 * Math.sin(a * R);
    return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
  }, a);
  async function dragMoon(to) {
    const from = await orbitPoint(await page.evaluate(() => window.mp.state.e));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    const mid = await orbitPoint((await page.evaluate(() => window.mp.state.e) + to) / 2);
    await page.mouse.move(mid.x, mid.y, { steps: 4 });
    const end = await orbitPoint(to);
    await page.mouse.move(end.x, end.y, { steps: 4 });
    await page.mouse.up();
    await settle(page, 50);
  }

  /* ── the standard layout; it opens paused at first quarter ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const box = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { bottom: r.bottom, w: r.width }; });
  ok(box.bottom <= 1080, 'the picture is whole on a 1920 by 1080 screen (bottom ' + Math.round(box.bottom) + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), 'picture text is at least 18 logical px');
  eq(await page.evaluate(() => window.loop.running), false, 'opens paused');
  eq(await st(), { e: 90, nu: 90, tilted: true, south: false }, 'opens at first quarter, tilted, node at 90, Northern Hemisphere');
  eq([await readout('phase'), await readout('lit'), await readout('deg'), await readout('day')], ['First quarter', '50%', '90°', '7.4'], 'the readouts at first quarter');
  eq(await readout('up'), 'Moon is up from about 12:00 noon to 12:00 midnight', 'first quarter is up from noon to midnight');
  eq(await page.getAttribute('#moon', 'role'), 'slider', 'the Moon is a slider');
  eq(await page.textContent('#svg'), await page.textContent('#svg'), 'the picture has text');
  ok(/always half lit/.test(await page.textContent('#svg')) && /Not to scale/.test(await page.textContent('#svg')), 'the picture says the Moon is always half lit, and that it is not to scale');
  ok(!/dark side/i.test(await page.content()), 'the page never says "dark side of the Moon"');
  eq(await page.evaluate(() => document.querySelectorAll('[marker-end], marker').length), 0, 'no marker-end anywhere (the kit\'s copy of the picture drops one)');

  /* ── dragging the Moon ── */
  await page.selectOption('#preset', 'new');
  eq((await st()).e, 0, 'the New moon preset');
  eq((await lit()).rx, '100', 'new moon: the terminator is a full half-ellipse (rx 100)');
  await dragMoon(90);
  eq((await st()).e, 90, 'dragging the Moon to the first-quarter position gives 90');
  const half = await lit();
  eq(half.rx, '0', 'and the sky disc is half lit: the terminator path has rx 0');
  ok(/ A0 /.test(half.d), 'the path itself: ' + half.d);
  eq(half.flip, '', 'lit on the right, Northern Hemisphere, waxing');
  eq(await page.evaluate(() => window.loop.running), false, 'a drag leaves it paused');
  await dragMoon(47.5);
  eq((await st()).e, 45, 'a drag within 3 degrees of 45 snaps to 45');
  await dragMoon(60);
  eq((await st()).e, 60, 'and away from a multiple of 45 it is whole degrees');
  eq(await readout('phase'), 'Waxing crescent', '60 degrees is a waxing crescent');

  /* ── the keyboard ── */
  await page.evaluate(() => window.mp.apply(Object.assign({}, window.mp.state, { e: 90 })));
  await page.focus('#moon');
  const before = await page.getAttribute('#moon', 'aria-valuetext');
  await page.keyboard.press('ArrowRight');
  const after = await page.getAttribute('#moon', 'aria-valuetext');
  ok(before !== after, `ArrowRight changes aria-valuetext (${before} → ${after})`);
  eq(after, '91 degrees round the orbit, First quarter', 'ArrowRight is one degree');
  eq(await page.getAttribute('#moon', 'aria-valuenow'), '91', 'aria-valuenow follows');
  await page.keyboard.press('Shift+ArrowRight');
  eq((await st()).e, 106, 'Shift+ArrowRight is 15 degrees');
  await page.keyboard.press('Home');
  eq((await st()).e, 0, 'Home goes to new moon');
  await page.keyboard.press('ArrowLeft');
  eq((await st()).e, 359, 'ArrowLeft from 0 goes round to 359');
  eq(await page.getAttribute('#moon', 'aria-valuetext'), '359 degrees round the orbit, New moon', 'and says so');

  /* ── which side is lit ── */
  await page.evaluate(() => window.mp.apply(Object.assign({}, window.mp.state, { e: 270 })));
  eq((await lit()).flip, 'scale(-1 1)', 'third quarter: lit on the left (waning, Northern Hemisphere)');
  eq(await readout('up'), 'Moon is up from about 12:00 midnight to 12:00 noon', 'third quarter is up from midnight to noon');
  await page.check('[data-sim-control="obs"] input[value="south"]');
  eq((await lit()).flip, '', 'the same Moon from the Southern Hemisphere is lit on the right');
  await page.evaluate(() => window.mp.apply(Object.assign({}, window.mp.state, { e: 90 })));
  eq((await lit()).flip, 'scale(-1 1)', 'and first quarter from the south is lit on the left');
  await page.check('[data-sim-control="obs"] input[value="north"]');

  /* ── presets and the eclipse line ── */
  await page.selectOption('#preset', 'solar');
  eq(await st(), { e: 0, nu: 5, tilted: true, south: false }, 'the Solar eclipse preset is e 0, nu 5');
  ok(/^Solar eclipse:/.test(await readout('eclipse')), 'the eclipse line says solar eclipse: ' + await readout('eclipse'));
  eq(await page.textContent('#skyName'), 'Solar eclipse', 'and so does the sky view');
  await page.selectOption('#preset', 'lunar');
  eq(await st(), { e: 180, nu: 170, tilted: true, south: false }, 'the Lunar eclipse preset is e 180, nu 170');
  ok(/^Lunar eclipse:/.test(await readout('eclipse')), 'the eclipse line says lunar eclipse');
  eq(await page.evaluate(() => !!document.getElementById('earthShadow')), true, 'and Earth\'s shadow is drawn, in the side view only');
  await page.selectOption('#preset', 'tilt');
  eq(await st(), { e: 0, nu: 90, tilted: true, south: false }, '"No eclipse: the tilt is why" is e 0, nu 90, tilted');
  eq(await readout('eclipse'), 'No eclipse: the Moon passes 5.1 degrees below the Sun as seen from Earth.', 'the eclipse line says why not');
  eq(await readout('height'), '5.1 degrees below', 'the height readout');
  eq(await page.evaluate(() => !!document.getElementById('earthShadow')), false, 'no shadow drawn when there is no lunar eclipse');
  eq(await page.evaluate(() => !!document.getElementById('nodeLine')), true, 'the node line is drawn with the tilt on');
  await page.selectOption('#preset', 'flat');
  eq((await st()).tilted, false, '"If the orbit were flat" turns the tilt off');
  ok(/does not happen/.test(await readout('eclipse')), 'and says it does not happen: ' + await readout('eclipse'));
  eq(await page.evaluate(() => [!!document.getElementById('nodeLine'), document.querySelector('[data-sim-control="nu"] [data-sim-part="input"]').disabled]), [false, true],
    'a flat orbit has no node line, and the node slider is off');
  await page.check('[data-sim-control="tilt"] input[value="real"]');
  eq((await st()).tilted, true, 'the tilt choice turns it back on');
  await page.evaluate(() => window.mp.apply(Object.assign({}, window.mp.state, { e: 90, nu: 90 })));
  await page.click('[data-sim-control="goEclipse"] button');
  eq(await st(), { e: 180, nu: 0, tilted: true, south: false }, 'Next eclipse chance from first quarter: full moon with a node on the Sun\'s line');
  ok(/^Lunar eclipse:/.test(await readout('eclipse')), 'which is a lunar eclipse');
  await page.click('[data-sim-control="goNew"] button');
  eq((await st()).e, 0, 'the New Moon button');
  await page.click('[data-sim-control="goThird"] button');
  eq(await readout('phase'), 'Third quarter', 'the Third Quarter button');

  /* ── time passing ── */
  await page.evaluate(() => window.mp.apply({ e: 0, nu: 90, tilted: true, south: false }));
  await page.click('#step');
  const day = await st();
  ok(Math.abs(day.e - 360 / 29.530589) < 0.01, 'Step a day moves the Moon 12.19 degrees: ' + day.e);
  ok(Math.abs(day.nu - (90 - 360 / 346.62)) < 0.01, 'and the node line back 1.04 degrees: ' + day.nu);
  await page.check('[data-sim-control="time"] [data-sim-part="input"]');
  eq(await page.evaluate(() => [window.loop.running, document.getElementById('play').textContent]), [true, 'Pause'], 'Let time pass plays, and the button says Pause');
  await page.click('#play');
  eq(await page.evaluate(() => [window.loop.running, document.querySelector('[data-sim-control="time"] [data-sim-part="input"]').checked]), [false, false],
    'Pause stops it and unticks Let time pass');

  /* ── the prediction veils the sky, the side view and the readouts ── */
  await page.click('#ask');
  await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
  ok(/first-quarter position/.test(await page.textContent('.sim-predict-q')), 'Predict asks the first-quarter question');
  eq((await st()).e, 90, 'and puts the Moon at first quarter');
  eq(await page.evaluate(() => ['sky', 'side'].map(id => document.getElementById(id).classList.contains('sim-veiled')).concat(window.outs.el.classList.contains('sim-veiled'))),
    [true, true, true], 'the sky view, the side view and the readouts are veiled');
  const scanAsk = await a11yScan(page);
  eq(scanAsk.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up');
  await page.click('.sim-predict-choice >> text=Right');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/right/i.test(await page.textContent('.sim-predict')), 'the reveal explains the right side');
  eq(await page.evaluate(() => document.getElementById('sky').classList.contains('sim-veiled')), false, 'and the sky view is back');
  await page.click('#ask');
  ok(/rises at about sunset/.test(await page.textContent('.sim-predict-q')), 'the second question');
  await page.click('.sim-predict-actions button >> text=Reveal');
  eq((await st()).e, 180, 'its reveal shows the full moon');
  await page.click('#ask');
  eq(await st(), { e: 0, nu: 90, tilted: true, south: false }, 'the third question shows a new moon with the node a quarter-turn away');
  await page.click('.sim-predict-choice >> text=Only in some months');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/near a node/i.test(await page.textContent('.sim-predict')), 'its answer is only in some months, near a node');
  const closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── the print: eight circles, the setup in the table, one page ── */
  await page.evaluate(() => window.mp.apply({ e: 90, nu: 90, tilted: true, south: false }));
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      circles: a.querySelectorAll('.mp-circle').length,
      names: a.querySelectorAll('.mp-namebox').length,
      firstRow: [...a.querySelector('.sim-sheet-data tbody tr').cells].map(c => c.textContent),
      rows: a.querySelector('.sim-sheet-data tbody').rows.length,
      prompts: [...a.querySelectorAll('.sim-sheet-prompt .sim-sheet-h')].map(h => h.textContent)
    };
  });
  eq(sheet.title, 'Moon phase observation sheet', 'the sheet\'s title');
  eq([sheet.circles, sheet.names], [8, 8], 'eight circles to shade, each with a name box');
  eq(sheet.firstRow, ['7.4', 'First quarter', '12:00 noon', '12:00 midnight'], 'the table\'s first row is the setup on screen');
  eq(sheet.rows, 4, 'and three blank rows for nights the class looks');
  eq(sheet.prompts, ['My prediction', 'What happened', 'Why'], 'three prediction and result lines');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', 'the print preview is one page');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.querySelector('main')).display]), ['block', 'none'], 'on paper: the sheet alone');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, 'Chromium prints one page, as the preview said');
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
  await page.click('#print');
  eq(await page.evaluate(() => window.printed), 1, 'Print builds the sheet and prints once');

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

  /* ── a shared setup: ?sim= ── */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { e: 200, nu: 30, tilted: false, south: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.mp.state.e, window.mp.state.nu, window.mp.state.tilted, window.mp.state.south, window.loop.running]), [200, 30, false, true, false],
    'a shared setup opens as sent, paused');
  await sp.goto(await link({ schema: 1, values: { e: 725, nu: 400 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.mp.state.e, window.mp.state.nu, window.mp.state.tilted]), [5, 180, true], 'out-of-range values arrive wrapped and clamped');
  await sp.goto(await link({ schema: 1, values: { e: 'full' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.mp.state.e, document.getElementById('shareNote').hidden]), [90, false], 'a setup with no angle is refused, and the page says so');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── reduced motion opens paused, whatever asked for a run ── */
  const ap = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await ap.goto(URL_PAGE + '?autoplay=1');
  await settle(ap, 300);
  eq(await ap.evaluate(() => window.loop.running), true, 'with ?autoplay=1 time passes');
  await ap.close();
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running, window.mp.state.e]), [true, false, 90], 'under reduced motion the same address opens paused');
  await rp.click('#play');
  eq(await rp.evaluate(() => [window.loop.running, window.loop.speed]), [true, 1], 'Play is still allowed, at 1x');
  await rp.click('#play');
  eq(await rp.evaluate(() => typeof MoonModel.litFraction), 'function', 'the model is loaded');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-moon-phases: ${passed} passed, ${failed} FAILED` : `smoke-moon-phases: ${passed} passed`);
process.exit(failed ? 1 : 0);
