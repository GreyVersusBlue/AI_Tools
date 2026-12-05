// smoke-wave-explorer.mjs — 114 Wave Explorer in a real browser (S05, AI-162).
//
//   node Tools/wave-explorer/test/smoke-wave-explorer.mjs   (npm run test:wave-explorer-smoke)
//
// What it holds, in the spec's words: toggling transverse and longitudinal changes the drawing; the
// tone toggle makes one AudioContext (a spy stands in for it) and none while it is off; the keyboard
// works on every slider; the reduced-motion phase slider scrubs. And beyond them: the readouts at the
// defaults and after each preset; same medium holds the speed when the frequency doubles; the dots
// never cross in the longitudinal view, and a compression and a rarefaction are named; the marked dot
// drags and takes the keys, and the graph follows it; Play, Step and the tone stopping on a pause or
// a hidden tab; the three predictions veil the picture, the graph and the readouts; the sheet's grid,
// formula and tables, one page in the preview and in Chromium's PDF; the snapshot is the whole stage;
// a shared setup opens clamped and the tone never travels; axe clean in both themes; the page stores
// nothing and asks for nothing offsite. Exits 1 on any failure.

/* global WaveModel -- 114's model (Tools/wave-explorer/we-model.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8951;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/114-wave-explorer.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

/* A stand-in AudioContext that counts itself and records what it was asked: headless Chromium
   would make a real one, and the suite must see how many were made and when. */
const AUDIO_SPY = () => {
  window.__audio = { made: 0, gains: [], freqs: [] };
  const param = (list, v) => ({ value: v, setTargetAtTime(x) { this.value = x; list.push(x); } });
  window.AudioContext = class {
    constructor() { window.__audio.made++; this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    createOscillator() { return { type: '', frequency: param(window.__audio.freqs, 440), connect() {}, start() {} }; }
    createGain() { const g = { gain: param(window.__audio.gains, 1), connect() {} }; window.__audio.gainNode = g; return g; }
    resume() {}
  };
  window.webkitAudioContext = undefined;
};

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.addInitScript(AUDIO_SPY);
  await page.goto(URL_PAGE);
  await settle(page, 300);

  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const st = () => page.evaluate(() => { const s = window.we.state; return { A: s.A, f: s.f, lambda: Math.round(s.lambda * 1000) / 1000, type: s.type, linked: s.linked, mark: s.mark }; });
  const reads = async () => Promise.all(['lambda', 'f', 'T', 'v', 'A', 'E', 'pitch'].map(readout));
  const dots = () => page.evaluate(() => [...document.querySelectorAll('#dots circle')].map(c => [+c.getAttribute('cx'), +c.getAttribute('cy')]));
  const audio = () => page.evaluate(() => ({ made: window.__audio.made, gain: window.__audio.gainNode ? window.__audio.gainNode.gain.value : null, playing: window.tone.playing }));
  const slider = id => `[data-sim-control="${id}"] [data-sim-part="input"]`;

  /* ── the standard layout; it opens paused, silent, at the defaults ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const box = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { bottom: r.bottom }; });
  ok(box.bottom <= 1080, 'the stage (dots and graph) is whole on a 1920 by 1080 screen (bottom ' + Math.round(box.bottom) + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), 'picture text is at least 18 logical px');
  eq(await page.evaluate(() => window.loop.running), false, 'opens paused');
  eq(await audio(), { made: 0, gain: null, playing: false }, 'opens silent: no AudioContext made');
  eq(await st(), { A: 1.5, f: 0.5, lambda: 2, type: 'transverse', linked: false, mark: 10 }, 'opens at the defaults');
  eq(await reads(), ['2.00 m', '0.50 Hz', '2.00 s', '1.00 m/s', '1.5 units', '1.0', '440 Hz'], 'the readouts at the defaults (v = 1.0 m/s)');
  eq((await dots()).length, 60, 'sixty dots');
  ok(/the dots do not travel/.test(await page.textContent('#svg')), 'the picture says the dots do not travel');
  eq(await page.textContent('#lambdaLabel'), '1 wavelength = 2.00 m', 'the wavelength ruler');
  eq(await page.getAttribute('#marker', 'role'), 'slider', 'the marked dot is a slider');
  eq(await page.evaluate(() => document.querySelectorAll('[marker-end], marker').length), 0, 'no marker-end anywhere');

  /* ── transverse and longitudinal draw differently ── */
  const tDots = await dots();
  const tYs = new Set(tDots.map(d => d[1]));
  const tXs = tDots.map(d => d[0]);
  ok(tYs.size > 5, 'transverse: the dots are at many heights');
  ok(tXs.every((x, i) => i === 0 || Math.abs(x - tXs[i - 1] - 12.4) < 0.11), 'transverse: the dots stay evenly spaced along the line');
  await page.check('[data-sim-control="type"] input[value="longitudinal"]');
  eq((await st()).type, 'longitudinal', 'the Wave type choice switches to longitudinal');
  const lDots = await dots();
  eq([...new Set(lDots.map(d => d[1]))], [196], 'longitudinal: every dot is on the line');
  const gaps = lDots.slice(1).map((d, i) => d[0] - lDots[i][0]);
  ok(Math.min(...gaps) < 11.5 && Math.max(...gaps) > 13.5, `longitudinal: the dots crowd and spread (gaps ${Math.min(...gaps).toFixed(1)} to ${Math.max(...gaps).toFixed(1)})`);
  ok(gaps.every(g => g > 0), 'longitudinal: no two dots cross');
  ok(JSON.stringify(lDots) !== JSON.stringify(tDots), 'the drawing changed');
  eq(await page.evaluate(() => [!!document.getElementById('compLabel'), !!document.getElementById('rareLabel')]), [true, true], 'a compression and a rarefaction are named');
  ok(/back and forth/.test(await page.textContent('#kind')), 'the picture says the dots move back and forth');
  await page.check('[data-sim-control="type"] input[value="transverse"]');
  eq(await dots(), tDots, 'back to transverse, the same picture');

  /* ── the sliders, by keyboard ── */
  await page.focus(slider('A'));
  await page.keyboard.press('ArrowRight');
  eq((await st()).A, 1.6, 'Amplitude: ArrowRight is 0.1');
  await page.keyboard.press('End');
  eq([(await st()).A, await readout('E')], [3, '4.0'], 'Amplitude: End is 3.0 and the relative energy is 4.0');
  await page.focus(slider('f'));
  await page.keyboard.press('ArrowRight');
  eq([(await st()).f, await readout('v')], [0.55, '1.10 m/s'], 'Frequency: ArrowRight is 0.05 and the speed follows');
  eq(await page.getAttribute(slider('f'), 'aria-valuetext'), '0.55 Hz', 'and its aria-valuetext');
  await page.focus(slider('lambda'));
  await page.keyboard.press('ArrowLeft');
  eq([(await st()).lambda, await readout('v')], [1.9, '1.05 m/s'], 'Wavelength: ArrowLeft is 0.1 and the speed follows');
  await page.focus(slider('phase'));
  const before = await dots();
  await page.keyboard.press('ArrowRight');
  ok(JSON.stringify(await dots()) !== JSON.stringify(before), 'Moment in the wave cycle: ArrowRight moves the wave');
  await page.evaluate(() => window.we.preset('gentle'));
  eq(await st(), { A: 1, f: 0.5, lambda: 2, type: 'transverse', linked: false, mark: 10 }, 'the Gentle preset');

  /* ── presets ── */
  await page.selectOption('#preset', 'big');
  eq([await st(), await readout('v'), await readout('T'), await readout('E')], [{ A: 3, f: 0.25, lambda: 4, type: 'transverse', linked: false, mark: 10 }, '1.00 m/s', '4.00 s', '4.0'], 'Big and slow');
  await page.selectOption('#preset', 'fast');
  eq([(await st()).f, (await st()).lambda, await readout('v'), await readout('T'), await readout('pitch')], [2, 0.5, '1.00 m/s', '0.50 s', '1760 Hz'], 'Fast and short (pitch 1760 Hz)');
  await page.selectOption('#preset', 'sound');
  eq([(await st()).type, (await st()).f, (await st()).lambda], ['longitudinal', 1, 1], 'Sound-like: longitudinal');

  /* ── same medium: the speed stays, doubling f halves lambda ── */
  await page.selectOption('#preset', 'medium');
  eq([await st(), await readout('v')], [{ A: 1.5, f: 0.5, lambda: 4, type: 'transverse', linked: true, mark: 10 }, '2.00 m/s'], 'Same medium: f 0.5, lambda 4, v 2');
  await page.fill(slider('f'), '1');
  await page.dispatchEvent(slider('f'), 'input');
  eq([(await st()).f, (await st()).lambda, await readout('v')], [1, 2, '2.00 m/s'], 'f to 1 gives lambda 2, and the speed stays 2');
  await page.focus(slider('f'));
  for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowRight');
  const top = await st();
  eq([top.f, top.lambda, await readout('v')], [2, 1, '2.00 m/s'], 'f at its top end gives lambda 1: the speed never changes');
  await page.focus(slider('lambda'));
  await page.keyboard.press('End');
  const lend = await st();
  eq([lend.lambda, lend.f, await readout('v')], [4, 0.5, '2.00 m/s'], 'lambda to its end: f follows and the speed stays');
  await page.uncheck(slider('linked'));
  await page.focus(slider('f'));
  await page.keyboard.press('ArrowRight');
  eq([(await st()).f, (await st()).lambda, await readout('v')], [0.55, 4, '2.20 m/s'], 'unlinked, the frequency changes the speed');

  /* ── the marked dot: keys, a drag, the graph ── */
  await page.evaluate(() => window.we.apply(window.we.setup({ A: 1.5, f: 0.5, lambda: 2, linked: false, type: 'transverse', mark: 10 })));
  await page.focus('#marker');
  await page.keyboard.press('ArrowRight');
  eq((await st()).mark, 11, 'ArrowRight moves the mark one dot');
  eq(await page.getAttribute('#marker', 'aria-valuetext'), 'Dot 11 of 60, 1 metres along', 'and says where it is');
  await page.keyboard.press('Shift+ArrowRight');
  eq((await st()).mark, 16, 'Shift+ArrowRight is five dots');
  await page.keyboard.press('Home');
  eq((await st()).mark, 1, 'Home is the first dot');
  const pt = await page.evaluate(n => {
    const m = document.getElementById('svg').getScreenCTM(); const x = 150 + (n - 1) * 0.1 * 124, y = 196;
    return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
  }, 1);
  const to = await page.evaluate(n => {
    const m = document.getElementById('svg').getScreenCTM(); const x = 150 + (n - 1) * 0.1 * 124, y = 196;
    return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
  }, 30);
  await page.mouse.move(pt.x, pt.y); await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 }); await page.mouse.up();
  eq((await st()).mark, 30, 'a drag along the line marks dot 30');
  const graphLen = await page.evaluate(() => window.rec.size());
  ok(graphLen >= 1, 'the graph has the marked dot\'s samples');

  /* ── Play and Step; the graph fills ── */
  await page.click('#play');
  await page.waitForTimeout(700);
  eq(await page.evaluate(() => [window.loop.running, document.getElementById('play').textContent]), [true, 'Pause'], 'Play runs, and the button says Pause');
  await page.click('#play');
  ok(await page.evaluate(() => window.rec.size()) > graphLen + 5, 'the graph filled while it ran');
  const c0 = await page.evaluate(() => window.we.cycles());
  await page.click('#step');
  const c1 = await page.evaluate(() => window.we.cycles());
  ok(Math.abs(c1 - c0 - 0.125) < 0.01, 'Step is an eighth of a cycle: ' + (c1 - c0).toFixed(4));

  /* ── the tone: one context, only on its own press; silent when paused or hidden ── */
  eq((await audio()).made, 0, 'Play and Step made no AudioContext while the tone was off');
  await page.check(slider('tone'));
  eq(await audio(), { made: 1, gain: 0, playing: false }, 'the tone toggle makes one context, silent while paused');
  await page.click('#play');
  await page.waitForTimeout(200);
  const on = await audio();
  eq([on.made, on.playing, Math.round(on.gain * 1000) / 1000], [1, true, 0.14], 'Play sounds the tone, gain 0.04 + 0.2 × 1.5 ÷ 3 = 0.14');
  eq(await page.evaluate(() => window.__audio.freqs.slice(-1)[0]), 440, 'at 440 Hz for 0.5 Hz');
  await page.focus(slider('f'));
  await page.keyboard.press('ArrowRight');
  eq(await page.evaluate(() => Math.round(window.__audio.freqs.slice(-1)[0] * 1e6) / 1e6), 484, 'the pitch follows the frequency (0.55 Hz is 484 Hz)');
  await page.click('#play');
  eq(await audio(), { made: 1, gain: 0, playing: false }, 'Pause stops the tone');
  await page.click('#play');
  eq((await audio()).playing, true, 'Play starts it again, in the same context');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  eq(await page.evaluate(() => [window.loop.running, window.tone.playing]), [false, false], 'a hidden tab pauses the wave and stops the tone');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.click('#play');
  await page.uncheck(slider('tone'));
  eq(await audio(), { made: 1, gain: 0, playing: false }, 'the toggle off stops the tone');
  await page.check(slider('tone'));
  eq(await audio().then(a => [a.made, a.playing]), [1, true], 'on again: still one context');
  await page.click('#play');
  await page.uncheck(slider('tone'));
  await page.click('#full');
  await page.waitForFunction(() => document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });
  eq((await audio()).playing, false, 'entering fullscreen plays nothing');
  await page.evaluate(() => window.mounted.stage.exit());
  await page.waitForFunction(() => !document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });

  /* ── the prediction veils the picture, the graph and the readouts ── */
  await page.evaluate(() => window.we.preset('gentle'));
  await page.click('#ask');
  await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
  ok(/double the amplitude/.test(await page.textContent('.sim-predict-q')), 'Predict asks the amplitude question');
  eq((await st()).A, 1.5, 'and sets the amplitude to 1.5');
  eq(await page.evaluate(() => [document.getElementById('svg'), document.getElementById('plot'), window.outs.el].map(e => e.classList.contains('sim-veiled'))), [true, true, true],
    'the picture, the graph and the readouts are veiled');
  const scanAsk = await a11yScan(page);
  eq(scanAsk.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up');
  await page.click('.sim-predict-choice >> text=4 times as much');
  await page.click('.sim-predict-actions button >> text=Reveal');
  eq([(await st()).A, await readout('E')], [3, '4.0'], 'the reveal doubles the amplitude: energy 4.0');
  await page.click('#ask');
  ok(/double the frequency/.test(await page.textContent('.sim-predict-q')), 'the second question');
  eq([(await st()).linked, (await st()).f, (await st()).lambda], [true, 0.5, 4], 'it locks the speed at f 0.5, lambda 4');
  await page.click('.sim-predict-actions button >> text=Reveal');
  eq([(await st()).f, (await st()).lambda, await readout('v')], [1, 2, '2.00 m/s'], 'the reveal doubles f: lambda halves, the speed stays');
  await page.click('#ask');
  ok(/longitudinal wave the dots move/.test(await page.textContent('.sim-predict-q')), 'the third question');
  eq((await st()).type, 'longitudinal', 'it shows a longitudinal wave');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/back and forth/i.test(await page.textContent('.sim-predict')), 'its answer is back and forth');
  const closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── the print: grid, formula, tables, one page ── */
  await page.evaluate(() => window.we.apply(window.we.setup({ A: 1.5, f: 0.5, lambda: 2, linked: false, type: 'transverse' })));
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const tables = [...a.querySelectorAll('.sim-sheet-data')];
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      grid: !!a.querySelector('.we-grid svg'),
      formula: tables[0].querySelector('caption').textContent,
      firstRow: [...tables[0].querySelector('tbody tr').cells].map(c => c.textContent),
      rows: tables[0].querySelector('tbody').rows.length,
      compare: [...tables[1].querySelectorAll('thead th')].map(c => c.textContent)
    };
  });
  eq(sheet.title, 'Waves: observation sheet', 'the sheet\'s title');
  eq(sheet.grid, true, 'a grid to sketch one wavelength on');
  ok(/v = f × λ/.test(sheet.formula), 'the formula is printed: ' + sheet.formula);
  eq([sheet.firstRow, sheet.rows], [['0.50', '2.00', '1.00', '2.00'], 3], 'the three-setting table: the setup on screen, then two blank rows');
  eq(sheet.compare, ['', 'Transverse', 'Longitudinal'], 'the compare box');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', 'the print preview is one page');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.querySelector('main')).display]), ['block', 'none'], 'on paper: the sheet alone');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, 'Chromium prints one page, as the preview said');
  await page.emulateMedia({ media: 'screen' });

  /* ── the snapshot is the whole stage ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 })
    .then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the dots and the graph, 1800 wide: ' + shot);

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
  await sp.addInitScript(AUDIO_SPY);
  await sp.goto(await link({ schema: 1, values: { A: 2.5, f: 1.5, lambda: 1.2, type: 'longitudinal', linked: true, mark: 40, tone: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.we.state; return [s.A, s.f, s.lambda, s.type, s.linked, Math.round(s.v * 100) / 100, s.mark, window.loop.running]; }),
    [2.5, 1.5, 1.2, 'longitudinal', true, 1.8, 40, false], 'a shared setup opens as sent, paused');
  eq(await sp.evaluate(() => [window.__audio.made, document.querySelector('[data-sim-control="tone"] [data-sim-part="input"]').checked]), [0, false], 'a link never turns the tone on');
  ok(!/tone/.test(JSON.stringify(await sp.evaluate(() => window.simState.payload()))), 'and the link it makes has no tone in it');
  await sp.goto(await link({ schema: 1, values: { A: 99, f: -3, lambda: 50, type: 'sideways', mark: 500 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.we.state; return [s.A, s.f, s.lambda, s.type, s.mark]; }), [3, 0.25, 4, 'transverse', 60], 'out-of-range values arrive clamped');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── reduced motion: opens paused; the phase slider scrubs ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running]), [true, false], 'under reduced motion ?autoplay=1 opens paused');
  const r0 = await rp.evaluate(() => [...document.querySelectorAll('#dots circle')].map(c => c.getAttribute('cy')).join());
  await rp.focus(slider('phase'));
  await rp.keyboard.press('ArrowRight');
  await rp.keyboard.press('ArrowRight');
  const r1 = await rp.evaluate(() => [...document.querySelectorAll('#dots circle')].map(c => c.getAttribute('cy')).join());
  ok(r0 !== r1, 'the phase slider moves the dots');
  eq(await rp.evaluate(() => [Math.round(window.we.cycles() * 100) / 100, window.loop.running]), [0.1, false], 'to a tenth of a cycle, still paused');
  ok(await rp.evaluate(() => window.rec.size()) > 1, 'and the graph shows the marked dot up to that moment');
  await rp.keyboard.press('End');
  eq(await rp.evaluate(() => Math.round(window.we.cycles() * 100) / 100), 1, 'End is a whole cycle on');
  await rp.click('#play');
  eq(await rp.evaluate(() => [window.loop.running, window.loop.speed]), [true, 1], 'Play is still allowed, at 1x');
  await rp.click('#play');
  eq(await rp.evaluate(() => typeof WaveModel.speed), 'function', 'the model is loaded');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-wave-explorer: ${passed} passed, ${failed} FAILED` : `smoke-wave-explorer: ${passed} passed`);
process.exit(failed ? 1 : 0);
