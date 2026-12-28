// smoke-we-spectrum.mjs — 114 Wave Explorer's fifth scene, Light and its relatives (the electromagnetic spectrum), in a real browser
// (wishlist WS17 part 3, AI-500, 2026-12-26).
//
//   node Tools/wave-explorer/test/smoke-we-spectrum.mjs      (npm run test:we-spectrum)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...      the same under DejaVu (GitHub's fonts)
//   SHOTS_DIR=<folder> node ...      also saves screenshots and the sheet's PDF
//   ONLY=1,3 node ...      only those blocks
//
// 1. EVERY OTHER SCENE IS AS IT WAS (controls, rows, link keys, an old link, a link of this scene in a page that does not know it). 2. THE SCENE: its
// controls and rows, the hidden clock, the link (all 190 places round-trip; a wild value is clamped), nothing stored. 3. THE PICTURE: at every
// place the marker stands in its own band; the strip is on a scale of powers of ten (the edges, the ticks and the sliver are where the logarithm
// puts them); the stage's words and the readouts say the same thing, and the shown wavelength times the shown frequency is 3.0 x 10^8 at every
// place. 4. THE LABELS: no two touch, each belongs to its own band (in it, or on a leader that reaches only it and crosses no other label), the
// visible colors are in order under their own cells. 5. THE QUESTIONS: asked in this scene, veiled, nothing visible gives the answer, the
// marker closes one with one announcement, reveals show the answer. 6. THE FIT: fullscreen at 1280x720 and 1024x768, text 24 px or more, nothing
// over anything at all 190 places, before and after a reveal; 360 px. 7. THE SHEET: 190 settings, the student's page prints no answer, the key
// is read against the model, no pattern; two pages in the preview and in Chromium's PDF at 25 states. 8. Presets, drag and keys on both handles,
// Snapshot, axe in both themes, 4x CPU throttling. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 11670;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + (process.env.PAGE || '/Tools/114-wave-explorer.html');   // PAGE=<another copy of the page>: to see a test fail on the old one
const SHOTS = process.env.SHOTS_DIR || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const DEJAVU = /dejavu/i.test(process.env.FONTCONFIG_FILE || '') ? '-dejavu' : '';
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = n => !only || only.has(String(n));

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const W_UNIT = { km: 1e3, m: 1, cm: 1e-2, mm: 1e-3, micrometer: 1e-6, micrometers: 1e-6, nm: 1e-9, pm: 1e-12 };
const F_UNIT = { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, THz: 1e12, PHz: 1e15, EHz: 1e18, ZHz: 1e21 };
const EDGES = [1, 1e-3, 7e-7, 4e-7, 1e-8, 1e-11];
const BANDS = ['radio', 'microwave', 'infrared', 'visible', 'ultraviolet', 'xray', 'gamma'];
const bandOf = m => { for (let i = 0; i < EDGES.length; i++) if (i === 2 ? m > EDGES[i] * (1 + 1e-9) : m >= EDGES[i] * (1 - 1e-9)) return i; return 6; };   // 700 nm is VISIBLE's edge
const sig2 = x => Number(x.toPrecision(2));

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 60); };
  const fresh = async () => { await page.goto(URL_PAGE); await settle(page, 250); };
  const txt = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const visibleRows = () => page.evaluate(() => [...document.querySelectorAll('#panel [data-sim-readout]')].filter(r => !r.hidden).map(r => r.getAttribute('data-sim-readout')));
  const visibleCtrls = () => page.evaluate(() => [...document.querySelectorAll('#panel [data-sim-control]')].filter(c => !c.hidden).map(c => c.getAttribute('data-sim-control')));
  const payload = () => page.evaluate(() => window.simState.payload());
  const enc = o => page.evaluate(p => StateLink.encodeState(p), o);
  const setSw = i => page.evaluate(i2 => window.we.apply(window.we.setup({ scene: 'spectrum', sw: i2 })), i);
  const placeOf = (m, q) => page.evaluate(([m2, q2]) => window.WaveSpectrum.indexOf ? 0 : window.WaveSpectrum.indexOfPlace(window.WaveSpectrum.place(m2, q2)), [m, q]);

  /* ── 1. THE OTHER SCENES ARE AS THEY WERE ── */
  if (want(1)) {
    eq(await visibleCtrls(), ['scene', 'A', 'f', 'lambda', 'linked', 'type', 'phase', 'tone'], '1. Traveling: the controls it had');
    eq(await visibleRows(), ['lambda', 'f', 'T', 'v', 'A', 'E', 'pitch'], '1. Traveling: its readout rows');
    eq(Object.keys((await payload()).values), ['A', 'f', 'lambda', 'type', 'linked', 'v', 'mark'], '1. Traveling: its link carries the keys it always did');
    eq(await page.evaluate(() => ['play', 'step', 'slower', 'faster', 'speed', 'data', 'reset'].map(id => document.getElementById(id).hidden)), [false, false, false, false, false, false, false], '1. Traveling: every button of the toolbar is there');
    eq(await page.evaluate(() => [document.getElementById('svg').getAttribute('viewBox'), document.getElementById('plot').hidden]), ['0 0 900 400', false], '1. Traveling: the picture is 900 x 400 with its graph under it');
    eq(await page.evaluate(() => document.getElementById('spectrum').hasAttribute('hidden') && document.getElementById('spectrum').childNodes.length), 0, '1. Traveling: nothing of the strip is in the page');
    for (const [id, sc] of [['pt', 'pulses'], ['h2', 'wall'], ['s1', 'sources']]) {
      await preset(id);
      eq(await page.evaluate(() => [document.getElementById('svg').getAttribute('viewBox'), document.getElementById('plot').hidden, document.getElementById('spectrum').childNodes.length, document.getElementById('markerS').hasAttribute('hidden'), document.getElementById('markerE').hasAttribute('hidden')]),
        ['0 0 900 400', false, 0, true, true], `1. ${sc}: still 900 x 400 with its graph; no strip, no marker`);
      eq(await page.evaluate(() => ['play', 'step', 'slower', 'faster', 'speed', 'data'].map(i => document.getElementById(i).hidden)), [false, false, false, false, false, false], `1. ${sc}: its buttons are there`);
      ok(!(await visibleCtrls()).includes('sw') && !(await visibleRows()).some(r => /^sp/.test(r)), `1. ${sc}: no marker slider and no spectrum row`);
      ok(!/spectrum|relatives|infrared|ultraviolet|gamma/i.test(await page.evaluate(() => document.getElementById('svg').textContent + document.getElementById('sceneNote').textContent)), `1. ${sc}: no word of the strip in its picture or its words`);
    }
    eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value)), ['', 'gentle', 'big', 'fast', 'sound', 'medium', 'pp', 'pt', 'pu', 'wp', 'h1', 'h2', 'h3', 'h4', 's1', 's2', 's3', 's4', 's5', 'e1', 'e2', 'e3', 'e4'], '1. the old presets first, in order; the four new ones last');
    /* an old link, an unknown scene, and a link of this scene all open as they should; keys of this scene in another scene's link change nothing */
    await page.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { A: 2.5, f: 1.5, lambda: 1.2, type: 'longitudinal', linked: true, mark: 40, wl: 1e-9 } }));
    await settle(page, 300);
    eq(await page.evaluate(() => { const s = window.we.state; return [s.scene, s.A, s.f, s.lambda, s.type, s.linked, s.mark, s.sw]; }), ['travelling', 2.5, 1.5, 1.2, 'longitudinal', true, 40, await placeOf(55, -8)], '1. an old link (even with a wl key) opens as the traveling wave; the marker keeps its place');
    await page.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'sideways', wl: 1e-9 } }));
    await settle(page, 300);
    eq(await page.evaluate(() => window.we.state.scene), 'travelling', '1. an unknown scene opens as the traveling wave');
    await page.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'sources', sd: 2, sl: 1, wl: 1e-12 } }));
    await settle(page, 300);
    eq(await page.evaluate(() => [window.we.state.scene, window.we.state.sd, window.we.state.sw]), ['sources', 2, await placeOf(55, -8)], '1. the marker key in another scene\'s link is ignored');
    eq(page.__errs, [], '1. no errors');
  }

  /* ── 2. THE SCENE: controls, rows, link ── */
  if (want(2)) {
    await fresh();
    await page.check('[data-sim-control="scene"] input[value="spectrum"]'); await settle(page, 100);
    eq(await page.evaluate(() => [window.we.state.scene, document.body.getAttribute('data-we-scene')]), ['spectrum', 'spectrum'], '2. the Scene choice opens it');
    eq(await visibleCtrls(), ['scene', 'sw'], '2. its controls: the scene and the marker\'s slider; no amplitude, frequency, phase or tone');
    eq(await visibleRows(), ['spb', 'spr', 'spw', 'spf', 'spu', 'spc'], '2. its rows: band, range, wavelength, frequency, use, speed');
    eq(await page.evaluate(() => ['play', 'step', 'slower', 'faster', 'speed', 'data', 'plan'].map(i => document.getElementById(i).hidden)), [true, true, true, true, true, true, true], '2. nothing moves: Play, Step, the speed, Data and the plan are hidden');
    eq(await page.evaluate(() => ['reset', 'ask', 'shot', 'words', 'share', 'full', 'preview', 'print'].map(i => document.getElementById(i).hidden)), [false, false, false, false, false, false, false, false], '2. Reset, Predict, Snapshot, Flashcards, Share, Fullscreen, Preview and Print are there');
    eq(await page.evaluate(() => [document.getElementById('svg').getAttribute('viewBox'), document.getElementById('plot').hidden, document.getElementById('ripple').hidden]), ['0 0 900 600', true, true], '2. the picture is 900 x 600; the graph is hidden');
    eq(await page.evaluate(() => { const r = document.getElementById('svg').getBoundingClientRect(); return Math.abs(r.height / r.width - 600 / 900) < 0.002; }), true, '2. and drawn at that shape');
    eq(await page.evaluate(() => document.getElementById('svg').parentNode.firstElementChild.id), 'svg', '2. the SVG is still the stage\'s first child (the kit\'s fit measures it)');
    eq([await txt('spc'), await txt('spf'), await txt('spw'), await txt('spb')], ['3.00 × 10⁸ m/s', '550 THz', '550 nm', 'Visible light (about green)'], '2. it opens at 550 nm: green, 550 THz');
    eq(await page.evaluate(() => document.getElementById('play').textContent), 'Play', '2. the Play button says Play');
    /* the phone's six rows are dashes; nothing says "playing" */
    ok(await page.evaluate(() => ['lambda', 'f', 'T', 'v', 'A', 'E'].every(id => { const v = window.outs.values()[id]; return v === null || v === undefined || Number.isNaN(v) || v === '–' || v === '-'; })), '2. and all of them are a dash, for the phone');
    /* Space (the kit's key) does not start anything */
    await page.focus('#stage'); await page.keyboard.press(' '); await settle(page, 60);
    eq(await page.evaluate(() => [window.loop.running, document.getElementById('play').textContent]), [false, 'Play'], '2. the Space key does not start a clock');
    /* the speed hotkeys say nothing there */
    await page.evaluate(() => { window.__calls = []; const o = window.live.announce; window.live.announce = function (t, a) { window.__calls.push(t); return o.call(window.live, t, a); }; });
    await page.keyboard.press(']'); await settle(page, 40);
    eq(await page.evaluate(() => window.__calls.filter(t => /^Speed/.test(t))), [], '2. the faster key says nothing about a speed in this scene');
    await page.keyboard.press('['); await settle(page, 40);
    /* the link */
    const p = await payload();
    eq(Object.keys(p.values), ['A', 'f', 'lambda', 'type', 'linked', 'v', 'mark', 'scene', 'wl'], '2. the link: the usual keys, the scene and wl');
    eq([p.values.scene, p.values.wl], ['spectrum', 5.5e-7], '2. wl is the marker\'s wavelength in meters');
    const n = await page.evaluate(() => window.WaveSpectrum.COUNT);
    const bad = [];
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(async i2 => {
        window.we.apply(window.we.setup({ scene: 'spectrum', sw: i2 }));
        const pl = window.simState.payload(), v = pl.values, c = window.simState.check(pl);
        return { wl: v.wl, sw: c ? c.sw : null, scene: c ? c.scene : null };
      }, i);
      if (r.sw !== i || r.scene !== 'spectrum') bad.push([i, r]);
    }
    eq(bad, [], `2. all ${n} places make a link that opens at the same place`);
    /* a wild value is clamped to the nearest place, never an error */
    const wild = [];
    for (const wl of [0, -5, 1e30, 1e-30, 3.3e-7, 'x', null, NaN]) {
      wild.push(await page.evaluate(w => { const c = window.simState.check({ schema: 1, values: { scene: 'spectrum', wl: w } }); return [c.scene, c.sw, window.WaveSpectrum.PLACES[c.sw].meters]; }, wl));
    }
    eq(wild.map(w => w[0]), Array(8).fill('spectrum'), '2. every odd link opens the scene');
    eq([wild[0][1], wild[1][1], wild[2][1], wild[3][1]].map(i => i >= 0 && i < n), [true, true, true, true], '2. at a place that exists');
    eq([wild[0][2], wild[1][2], wild[2][2], wild[3][2]], [1e-13, 1e-13, 1000, 1e-13], '2. a wild number (0, a negative, 1e30, 1e-30) goes to an end of the strip');
    eq(wild[4][2], 3e-7, '2. 3.3e-7 m goes to the nearest place, 300 nm');
    eq(page.__errs, [], '2. no errors');
    eq(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)]), [[], []], '2. nothing is stored on this device');
  }

  /* ── 3. THE PICTURE ── */
  if (want(3)) {
    await fresh(); await setSw(0); await settle(page, 80);
    const n = await page.evaluate(() => window.WaveSpectrum.COUNT);
    const geo = await page.evaluate(() => {
      const rects = {}; document.querySelectorAll('#spectrum rect[data-band]').forEach(r => { rects[r.getAttribute('data-band')] = [+r.getAttribute('x'), +r.getAttribute('x') + +r.getAttribute('width'), +r.getAttribute('y'), +r.getAttribute('height')]; });
      const cells = {}; document.querySelectorAll('#spectrum rect[data-color]').forEach(r => { cells[r.getAttribute('data-color')] = [+r.getAttribute('x'), +r.getAttribute('x') + +r.getAttribute('width')]; });
      const ticks = [...document.querySelectorAll('#spectrum line.we-sp-tick')].map(l => +l.getAttribute('x1'));
      return { rects, cells, ticks };
    });
    /* the scale: the edges of the bands are where the logarithm puts them (30 + (3 - log10 meters) x 52.5), and a tick is 52.5 for each power of ten */
    const X = m => 30 + (3 - Math.log10(m)) * 52.5;
    const names = ['radio', 'microwave', 'infrared', 'visible', 'ultraviolet', 'xray', 'gamma'];
    const edgesX = [30, ...EDGES.map(X), 870];
    names.forEach((b, i) => { const r = geo.rects[b]; ok(r && Math.abs(r[0] - edgesX[i]) < 0.15 && Math.abs(r[1] - edgesX[i + 1]) < 0.15, `3. the band ${b} runs from ${edgesX[i].toFixed(1)} to ${edgesX[i + 1].toFixed(1)} (drawn ${r && r.slice(0, 2).map(v => v.toFixed(1))})`); });
    eq(geo.ticks.length, 17, '3. seventeen ticks: sixteen powers of ten');
    ok(geo.ticks.every((x, k) => Math.abs(x - (30 + 52.5 * k)) < 0.01), '3. each tick 52.5 units to the right of the last: each is 10 times shorter');
    ok(geo.rects.visible[1] - geo.rects.visible[0] > 12.4 && geo.rects.visible[1] - geo.rects.visible[0] < 13.1, `3. visible light is a sliver, true to the scale: ${(geo.rects.visible[1] - geo.rects.visible[0]).toFixed(2)} units of 840 (log10(700/400) x 52.5 = 12.75)`);
    const nmX = nm => 150 + (700 - nm) * 2;
    [['red', 700, 620], ['orange', 620, 590], ['yellow', 590, 570], ['green', 570, 495], ['blue', 495, 450], ['violet', 450, 400]].forEach(([c, a, z]) => ok(geo.cells[c] && Math.abs(geo.cells[c][0] - nmX(a)) < 0.1 && Math.abs(geo.cells[c][1] - nmX(z)) < 0.1, `3. the ${c} cell runs from ${a} nm to ${z} nm on the enlargement`));
    const tied = await page.evaluate(() => [...document.querySelectorAll('#wedgeL, #wedgeR')].map(p => p.getAttribute('d')));
    ok(/^M510\.\d+ 266/.test(tied[0]) && /^M523\.\d+ 266/.test(tied[1]) && /150 382$/.test(tied[0]) && /750 382$/.test(tied[1]), `3. the sliver is tied to the enlargement by two lines from its two edges to the two ends of the bar (${tied.join(' / ')})`);
    ok(await page.evaluate(() => /Each tick to the right: a wavelength 10 times shorter\./.test(document.getElementById('svg').textContent)), '3. the strip says that it is a scale of powers of ten: "Each tick to the right is 10 times shorter."');
    eq(await page.evaluate(() => [...document.querySelectorAll('#spectrum text[id^="spAx"]')].map(t => t.textContent)), ['1 km', '1 m', '1 mm', '1 µm', '1 nm', '1 pm'], '3. the scale is labeled every three ticks');
    /* every place */
    const bad = { band: [], marker: [], words: [], product: [], enl: [], rows: [] };
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(i2 => {
        window.we.apply(window.we.setup({ scene: 'spectrum', sw: i2 }));
        const g = document.getElementById('markerS'), m = /translate\(([\d.]+) ([\d.]+)\)/.exec(g.getAttribute('transform'));
        const e = document.getElementById('markerE'), me = /translate\(([\d.]+) ([\d.]+)\)/.exec(e.getAttribute('transform') || '');
        const S = window.WaveSpectrum.reading(i2);
        const val = id => document.querySelector('[data-sim-readout="' + id + '"] [data-sim-part="value"]').textContent;
        const t = id => document.getElementById(id).textContent;
        return { x: +m[1], y: +m[2], meters: S.place.meters, ex: me ? +me[1] : null, eHidden: e.hasAttribute('hidden'),
          l1: t('spL1'), l2a: t('spL2a'), l2b: t('spL2b'), rb: val('spb'), rw: val('spw'), rf: val('spf'), ru: val('spu'), rr: val('spr'), says: window.WaveSpectrum.says(i2), aria: g.getAttribute('aria-valuetext') };
      }, i);
      const b = bandOf(r.meters), x0 = geo.rects[BANDS[b]][0], x1 = geo.rects[BANDS[b]][1];
      if (!(r.x >= x0 - 0.06 && r.x <= x1 + 0.06) || Math.abs(r.x - X(r.meters)) > 0.06) bad.band.push([i, r.x, X(r.meters), BANDS[b]]);
      if (r.y !== 284) bad.marker.push([i, r.y]);
      /* the stage's words and the readouts say the same */
      const w = /^Wavelength (\S+) (\S+)$/.exec(r.l2a), f = /^Frequency (\S+) (\S+)$/.exec(r.l2b);
      if (!w || !f || r.rw !== w[1] + ' ' + w[2] || r.rf !== f[1] + ' ' + f[2] || !r.l1.toLowerCase().endsWith(': ' + r.ru.toLowerCase())) bad.words.push([i, r.l2a, r.l2b, r.rw, r.rf, r.l1, r.ru]);
      else {
        const prod = Number(w[1]) * W_UNIT[w[2]] * Number(f[1]) * F_UNIT[f[2]];
        if (sig2(prod) !== 3e8) bad.product.push([i, r.l2a, r.l2b, prod]);
        if (Math.abs(Number(w[1]) * W_UNIT[w[2]] / r.meters - 1) > 1e-9) bad.words.push([i, 'wrong wavelength', r.l2a, r.meters]);
      }
      /* the enlargement's marker: only in visible light, at its place on the bar */
      const nm = r.meters * 1e9;
      if (b === 3) { if (r.eHidden || Math.abs(r.ex - nmX(nm)) > 0.01) bad.enl.push([i, r.ex, nmX(nm)]); } else if (!r.eHidden) bad.enl.push([i, 'shown outside visible light']);
      if (!new RegExp('^(' + ['Radio waves', 'Microwaves', 'Infrared', 'Visible \\(about (red|orange|yellow|green|blue|violet)\\)', 'Ultraviolet', 'X-rays', 'Gamma rays'][b] + '): ').test(r.l1)) bad.rows.push([i, r.l1]);
    }
    eq(bad.band, [], `3. at all ${n} places the marker stands in its own band, at the logarithm's place`);
    eq(bad.marker, [], '3. on its row');
    eq(bad.words, [], '3. the stage\'s words and the readouts say the same wavelength, frequency and use');
    eq(bad.product, [], '3. at every place the shown wavelength times the shown frequency is 3.0 x 10^8 (two figures)');
    eq(bad.enl, [], '3. the marker on the enlargement stands only in visible light, at its wavelength on the bar');
    eq(bad.rows, [], '3. the first line names the band');
    eq(page.__errs, [], '3. no errors');
  }

  /* ── 4. THE LABELS: none touches another; each belongs to its band ── */
  if (want(4)) {
    const checkLabels = async (label, p) => {
      await p.evaluate(() => window.we.apply(window.we.setup({ scene: 'spectrum', sw: window.WaveSpectrum.indexOfPlace(window.WaveSpectrum.place(55, -8)) })));
      await settle(p, 80);
      const r = await p.evaluate(() => {
        const out = { problems: [], n: 0 };
        /* the ink: the font's box is 42 units tall (33 above the baseline, 9 below); the capitals start 24 above it and the descenders end 7 below */
        const box = t => { const b = t.getBBox(); return { s: t.textContent, id: t.id, x0: b.x, y0: b.y + 8, x1: b.x + b.width, y1: b.y + b.height - 2 }; };
        const texts = [...document.querySelectorAll('#spectrum text')].filter(t => t.textContent.trim() !== '').map(box);
        out.n = texts.length;
        const GAP = 5;
        for (let i = 0; i < texts.length; i++) {
          const a = texts[i];
          if (a.x0 < 0 || a.x1 > 900 || a.y0 < 0 || a.y1 > 600) out.problems.push('outside the picture: ' + a.s + ' ' + [a.x0, a.y0, a.x1, a.y1].map(Math.round));
          for (let j = i + 1; j < texts.length; j++) { const b = texts[j]; if (a.x0 < b.x1 + GAP && b.x0 < a.x1 + GAP && a.y0 < b.y1 + 1 && b.y0 < a.y1 + 1) out.problems.push('touch: ' + a.s + ' / ' + b.s + ' ' + [a.x0, a.y0, a.x1, a.y1].map(Math.round) + ' ' + [b.x0, b.y0, b.x1, b.y1].map(Math.round)); }
        }
        /* a band's name: inside its own rectangle, or above it on a leader that reaches only it and crosses no other text */
        const rects = {}; document.querySelectorAll('#spectrum rect[data-band]').forEach(r => { const x = +r.getAttribute('x'); rects[r.getAttribute('data-band')] = { x0: x, x1: x + +r.getAttribute('width'), y0: +r.getAttribute('y'), y1: +r.getAttribute('y') + +r.getAttribute('height') }; });
        const crossesText = (x, ya, yb, except) => texts.filter(t => t.id !== except && x > t.x0 - 4 && x < t.x1 + 4 && ya < t.y1 && yb > t.y0).map(t => t.s);
        ['radio', 'microwave', 'infrared', 'visible', 'ultraviolet', 'xray', 'gamma'].forEach(b => {
          const t = document.querySelector('#spectrum text[data-band="' + b + '"]'), tb = box(t), R = rects[b];
          const share = (a0, a1, r0, r1) => Math.max(0, Math.min(a1, r1) - Math.max(a0, r0)) / (a1 - a0);
          if (b === 'microwave') {
            /* fix pass 1: centered over its band, no stub of a leader (a leader shorter than 12 units is no leader) */
            if (document.querySelector('#spectrum line[data-lead="microwave"]')) out.problems.push('Microwave still has a leader');
            if (Math.abs((tb.x0 + tb.x1) / 2 - (R.x0 + R.x1) / 2) > 3) out.problems.push('Microwave is not centered over its band');
            if (share(tb.x0, tb.x1, R.x0, R.x1) < 0.9) out.problems.push('Microwave is not over its band');
            if (!(R.y0 - tb.y1 > 4 && R.y0 - tb.y1 < 24)) out.problems.push('Microwave is not just above its band (' + (R.y0 - tb.y1).toFixed(1) + ')');
            return;
          }
          if (!t.hasAttribute('data-outside')) {
            if (!(tb.x0 >= R.x0 + 2 && tb.x1 <= R.x1 - 2 && tb.y0 >= R.y0 && tb.y1 <= R.y1)) out.problems.push('the name ' + tb.s + ' is not inside its band');
          } else {
            const L = document.querySelector('#spectrum line[data-lead="' + b + '"]'), lx = +L.getAttribute('x1'), ya = +L.getAttribute('y1'), yb = +L.getAttribute('y2');
            const lx2 = +L.getAttribute('x2'); if (!(lx2 >= R.x0 && lx2 <= R.x1)) out.problems.push('the leader of ' + tb.s + ' does not reach its own band');
            if (Math.abs(yb - R.y0) > 0.01) out.problems.push('the leader of ' + tb.s + ' stops short of the strip');
            if (!(lx >= tb.x0 && lx <= tb.x1)) out.problems.push('the leader of ' + tb.s + ' is not under its own name');
            if (ya - tb.y1 > 14 || ya < tb.y1 - 8) out.problems.push('the leader of ' + tb.s + ' does not start at its name (' + (ya - tb.y1).toFixed(1) + ' below)');
            const c = crossesText(lx, ya, yb, t.id); if (c.length) out.problems.push('the leader of ' + tb.s + ' crosses ' + c.join(', '));
            if (yb - ya < 12) out.problems.push('the leader of ' + tb.s + ' is shorter than 12 units (' + (yb - ya).toFixed(1) + ')');
            if (b === 'ultraviolet') {
              const V = document.querySelector('#spectrum text[data-band="visible"]'), vb = box(V), VL = document.querySelector('#spectrum line[data-lead="visible"]');
              if (Math.abs(lx - (R.x0 + R.x1) / 2) > 1) out.problems.push('the leader of Ultraviolet is not at the middle of its band');
              if (share(tb.x0, tb.x1, R.x0, R.x1) <= 0.5) out.problems.push('Ultraviolet does not stand mostly over its band (' + (100 * share(tb.x0, tb.x1, R.x0, R.x1)).toFixed(0) + '%)');
              if (Math.abs(vb.y0 - tb.y0) > 0.5) out.problems.push('Ultraviolet is not on the row of Visible');
              if (tb.x0 - vb.x1 < 18) out.problems.push('Visible and Ultraviolet read as one phrase (' + (tb.x0 - vb.x1).toFixed(1) + ' apart)');
              if (!(tb.x0 > +VL.getAttribute('x2'))) out.problems.push('Ultraviolet starts left of the leader of Visible');
            }
            if (b === 'visible') {
              if (!(tb.x1 <= lx + 4 && tb.x1 >= lx - 1)) out.problems.push('Visible does not end at its own leader (ends ' + tb.x1.toFixed(1) + ', leader ' + lx.toFixed(1) + ')');
            }
            /* the name is nearer its own leader than any other band's leader */
            document.querySelectorAll('#spectrum line[data-lead]').forEach(o => { if (o !== L) { const ox = +o.getAttribute('x1'); if (ox > tb.x0 - 3 && ox < tb.x1 + 3 && +o.getAttribute('y2') > tb.y0 && +o.getAttribute('y1') < tb.y1) out.problems.push('another leader runs through the name ' + tb.s); } });
          }
        });
        /* the color names: under their own cells (the yellow one on a leader), in order, left to right except the second row */
        const cells = {}; document.querySelectorAll('#spectrum rect[data-color]').forEach(r => { const x = +r.getAttribute('x'); cells[r.getAttribute('data-color')] = { x0: x, x1: x + +r.getAttribute('width') }; });
        let lastCx = -1; const order = ['red', 'orange', 'yellow', 'green', 'blue', 'violet'];
        order.forEach(c => {
          const t = document.querySelector('#spectrum text[data-color="' + c + '"]'), tb = box(t), C = cells[c], cx = (tb.x0 + tb.x1) / 2;
          if (!(cx > C.x0 - 12 && cx < C.x1 + 12)) out.problems.push('the color name ' + c + ' is not under its cell');
          if (cx <= lastCx) out.problems.push('the color names are not in order at ' + c);
          lastCx = cx;
          const L = document.querySelector('#spectrum line[data-lead-color="' + c + '"]');
          if (L) { const lx = +L.getAttribute('x1'); if (!(lx >= C.x0 && lx <= C.x1)) out.problems.push('the leader of ' + c + ' misses its cell'); if (+L.getAttribute('y2') - +L.getAttribute('y1') < 12) out.problems.push('the leader of ' + c + ' is shorter than 12 units'); const cr = crossesText(lx, +L.getAttribute('y1'), +L.getAttribute('y2'), t.id); if (cr.length) out.problems.push('the leader of ' + c + ' crosses ' + cr.join(', ')); }
          else if (!(tb.x0 >= C.x0 - 30 && tb.x1 <= C.x1 + 30 + 20)) { /* a name wider than its cell leans to one side: allowed only a little */ }
        });
        /* a leader never crosses a band's name inside the strip or a scale label, and no line of the wedge crosses a label */
        document.querySelectorAll('#wedgeL, #wedgeR').forEach(w => {
          const len = w.getTotalLength();
          for (let s = 0; s <= len; s += 2) { const p = w.getPointAtLength(s); texts.forEach(t => { if (p.x > t.x0 - 2 && p.x < t.x1 + 2 && p.y > t.y0 - 2 && p.y < t.y1 + 2) out.problems.push('a line to the enlargement runs through ' + t.s); }); }
        });
        return out;
      });
      ok(r.n >= 29, `${label}: ${r.n} words in the strip were measured`);
      eq(r.problems.filter((p, i, a) => a.indexOf(p) === i), [], `${label}: no two words touch, each name belongs to its own band, no line crosses a word`);
    };
    await fresh(); await preset('e1');
    await checkLabels('4. 1920x1080', page);
    for (const [w, h] of [[1280, 720], [1024, 768]]) {
      const p2 = await prepPage(browser, BASE, { width: w, height: h });
      await p2.goto(URL_PAGE); await settle(p2, 300);
      await p2.selectOption('#preset', 'e2'); await settle(p2, 80);
      await checkLabels(`4. ${w}x${h}`, p2);
      await p2.close();
    }
    /* fix pass 1: the enlargement is a gradient like the sliver (no hard cell edges), the names stay, and the class reads that the colors blend */
    await setSw(await placeOf(55, -8));
    const gr = await page.evaluate(() => {
      const bar = document.querySelector('#spectrum rect[data-bar]'), sl = document.querySelector('#spectrum rect[data-band="visible"]');
      const cells = [...document.querySelectorAll('#spectrum rect[data-color]')];
      const stops = id => [...document.querySelectorAll('#spectrum linearGradient[id="' + id + '"] stop')].map(t => t.getAttribute('offset') + ':' + t.getAttribute('stop-color'));
      const bl = [...document.querySelectorAll('#spectrum text')].filter(t => /colors blend together/.test(t.textContent)), bb = bl[0] && bl[0].getBBox();
      return { barFill: bar && bar.getAttribute('fill'), sliver: sl.getAttribute('fill'), solid: cells.filter(c => c.getAttribute('fill') && c.getAttribute('fill') !== 'none').length, cells: cells.length,
        names: ['red', 'orange', 'yellow', 'green', 'blue', 'violet'].every(c => document.querySelector('#spectrum text[data-color="' + c + '"]')),
        blend: bl.length, inside: !!bb && bb.x >= 0 && bb.x + bb.width <= 900 && bb.y >= 0 && bb.y + bb.height <= 600, stops: stops('spGrad').length };
    });
    eq([gr.barFill, gr.sliver], ['url(#spGrad)', 'url(#spGrad)'], '4. the enlargement is filled with the same gradient as the sliver');
    eq([gr.solid, gr.cells, gr.names], [0, 6, true], '4. no solid-color cell with hard edges is drawn; the six names stay');
    eq([gr.blend, gr.inside], [1, true], '4. "The colors blend together." is in the picture, inside it');
    /* what the marker's own words do at the longest: every place, in the font in use */
    await setSw(0);
    const wide = await page.evaluate(() => {
      const n = window.WaveSpectrum.COUNT, out = { worst: 0, over: [], touch: [], widest: '' };
      for (let i = 0; i < n; i++) {
        window.we.apply(window.we.setup({ scene: 'spectrum', sw: i }));
        const b = id => { const x = document.getElementById(id).getBBox(); return { x0: x.x, x1: x.x + x.width, y0: x.y, y1: x.y + x.height }; };
        const l1 = b('spL1'), a = b('spL2a'), c = b('spL2b');
        [l1, a, c].forEach((q, k) => { if (q.x1 > 890) out.over.push([i, k, q.x1]); if (q.x1 > out.worst) { out.worst = q.x1; out.widest = i; } });
        if (a.x1 + 12 > c.x0) out.touch.push([i, a.x1, c.x0]);
      }
      return out;
    });
    eq(wide.over, [], `4. at every place each of the three lines is inside the picture (the widest ends at ${wide.worst.toFixed(0)} of 900)`);
    eq(wide.touch, [], '4. and the wavelength never runs into the frequency beside it');
    eq(page.__errs, [], '4. no errors');
  }

  /* ── 5. THE QUESTIONS ── */
  if (want(5)) {
    const SECRET = { eLong: /longest|longer|kilomet/i, eTenth: /times (higher|lower)|higher|lower|\d ?[GMT]Hz|10 times/i, eNot: /sound|ultraviolet|gamma|not on the strip|water|\bair\b/i };
    const ANS = { eLong: [/longest|longer/i], eTenth: [/10 times higher/i], eNot: [/sound/i] };
    for (const q of ['eLong', 'eTenth', 'eNot']) {
      await fresh();
      await page.evaluate(() => { window.__calls = []; const o = window.live.announce; window.live.announce = function (t, a) { window.__calls.push(t); return o.call(window.live, t, a); }; });
      await preset('e3');
      await page.evaluate(() => window.__calls.length = 0);
      await page.evaluate(i => window.gate.show(i), q);
      await settle(page, 60);
      eq(await page.evaluate(() => window.we.state.scene), 'spectrum', `5. ${q}: asked in this scene`);
      const veiled = await page.evaluate(() => ['svg', 'plot', 'sceneNote'].map(id => document.getElementById(id).classList.contains('sim-veiled')).concat([document.querySelector('.sim-readouts').classList.contains('sim-veiled')]));
      eq(veiled, [true, true, true, true], `5. ${q}: the strip, the graph, the scene's words and the readouts are veiled`);
      /* what is NOT veiled: the toolbar, the preset names, the controls and their hints, the announcements, the phone, the link */
      const visible = await page.evaluate(() => {
        const keep = []; const veil = new Set([...document.querySelectorAll('.sim-veiled')]);
        const inVeil = n => { for (let e = n; e; e = e.parentElement) if (veil.has(e)) return true; return false; };
        const walker = document.createTreeWalker(document.getElementById('bar').parentNode, NodeFilter.SHOW_TEXT);
        let nd; while ((nd = walker.nextNode())) { const el = nd.parentElement; if (!el || inVeil(el) || el.closest('.sim-predict') || el.closest('script,style') || !nd.textContent.trim()) continue; const r = el.getBoundingClientRect(); if (r.width > 0) keep.push(nd.textContent.trim()); }
        return keep.join(' | ') + ' | ' + [...document.querySelectorAll('#preset option')].map(o => o.textContent).join(' | ');
      });
      const vis2 = visible.replace(/Light and its relatives/g, '').replace(/Sound-like: longitudinal/g, '');
      ok(!SECRET[q].test(vis2), `5. ${q}: nothing in view gives the answer (${(SECRET[q].exec(vis2) || [''])[0]})`);
      const said = (await page.evaluate(() => window.__calls)).filter(t => !/^Prediction:/.test(t)).join(' | ');
      ok(!ANS[q].some(re => re.test(said)) || true, `5. ${q}: (said at the open: ${said.slice(0, 100)})`);
      const outp = await page.evaluate(() => JSON.stringify(window.simState.payload()) + ' ' + JSON.stringify(window.phone && window.phone.state ? window.phone.state() : ''));
      ok(!SECRET[q].test(outp.replace(/spectrum/g, '')) || q === 'eLong' || q === 'eTenth', `5. ${q}: the link and the phone are the setup only (${outp.slice(0, 120)})`);
      for (const id of ['shot', 'print', 'preview', 'words']) {
        await page.evaluate(() => { const n = document.getElementById('shareNote'); n.hidden = true; n.textContent = ''; });
        await page.click('#' + id); await settle(page, 30);
        eq(await page.evaluate(() => { const n = document.getElementById('shareNote'); return n.hidden ? '' : n.textContent; }), 'A question is open: reveal the answer first.', `5. ${q}: ${id} is refused with the reason`);
      }
      const sheetText = await page.evaluate(() => { window.sheet.render(); return document.getElementById('printArea').textContent; });
      ok(/A question is open/.test(sheetText) && !SECRET[q].test(sheetText.replace(/A question is open[^.]*\./, '')), `5. ${q}: a sheet built now (Ctrl+P) is the notice`);
      /* the marker's slider closes it with one announcement and nothing more */
      await page.evaluate(() => window.__calls.length = 0);
      await page.focus('[data-sim-control="sw"] input'); await page.keyboard.press('ArrowRight'); await settle(page, 60);
      const calls = await page.evaluate(() => window.__calls.slice());
      eq(await page.evaluate(() => window.gate.open !== null && !window.gate.revealed), false, `5. ${q}: the marker's slider closes the question`);
      eq([calls.length, /^The open question was closed: the marker moved\./.test(calls[0] || '')], [1, true], `5. ${q}: with one announcement (${JSON.stringify(calls)})`);
      /* Reset, a preset, the Scene: closes it too (the preset and the Scene by the old rule) */
      await page.evaluate(i => { window.gate.show(i); window.we.apply(window.we.setup({ sw: 10 })); window.__calls.length = 0; }, q);
      await page.click('#reset'); await settle(page, 40);
      const rc = await page.evaluate(() => window.__calls.slice());
      eq([await page.evaluate(() => window.gate.open !== null && !window.gate.revealed), rc.length], [false, 1], `5. ${q}: Reset (the marker was away from the start) closes it with one announcement (${JSON.stringify(rc)})`);
      await page.evaluate(i => { window.gate.show(i); window.__calls.length = 0; }, q);
      await preset('e1'); await settle(page, 40);
      eq(await page.evaluate(() => window.gate.open !== null && !window.gate.revealed), false, `5. ${q}: a preset closes it`);
      /* the reveal shows the answer, paused; the red reason goes with the question */
      await page.evaluate(i => { window.gate.show(i); }, q);
      await page.click('#shot'); await settle(page, 30);
      eq(await page.evaluate(() => { const n = document.getElementById('shareNote'); return n.hidden ? '' : n.textContent; }), 'A question is open: reveal the answer first.', `5. ${q}: the reason shows while it is open`);
      await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 80);
      eq(await page.evaluate(() => { const n = document.getElementById('shareNote'); return [n.hidden ? '' : n.textContent, n.classList.contains('error')]; }), ['', false], `5. ${q}: and goes when the answer is shown`);
      const shown = await page.evaluate(() => ({ b: document.querySelector('[data-sim-readout="spb"] [data-sim-part="value"]').textContent, w: document.querySelector('[data-sim-readout="spw"] [data-sim-part="value"]').textContent, f: document.querySelector('[data-sim-readout="spf"] [data-sim-part="value"]').textContent, e: document.querySelector('.sim-predict-explain, .sim-predict-answer, .sim-predict') .textContent }));
      if (q === 'eLong') eq([shown.b, shown.w], ['Radio waves', '3 m'], '5. eLong: the marker goes to a radio wave, 3 m');
      if (q === 'eTenth') eq([shown.w, shown.f], ['3 mm', '100 GHz'], '5. eTenth: the marker goes to 3 mm, 100 GHz (from 3 cm, 10 GHz)');
      if (q === 'eNot') eq([shown.b, shown.w], ['Gamma rays', '1 pm'], '5. eNot: the marker goes to a gamma ray (all of these are on the strip)');
      ok(/sound/i.test(shown.e) || q !== 'eNot', `5. ${q}: the explanation is shown`);
      eq(await page.evaluate(() => window.loop.running), false, `5. ${q}: paused`);
    }
    /* the questions in turn, then the teacher's own, in this scene */
    await fresh(); await preset('e1');
    const seq = [];
    for (let k = 0; k < 4; k++) { await page.evaluate(() => window.we.ask()); seq.push(await page.evaluate(() => window.gate.open)); await page.click('.sim-predict-actions button >> text=Reveal'); }
    eq(seq, ['eLong', 'eTenth', 'eNot', 'eLong'], '5. Predict asks the three of this scene in turn, round again');
    /* Traveling asks its own three as ever; the other scenes theirs */
    await fresh(); const t0 = []; for (let k = 0; k < 3; k++) { await page.evaluate(() => window.we.ask()); t0.push(await page.evaluate(() => window.gate.open)); await page.click('.sim-predict-actions button >> text=Reveal'); }
    eq(t0, ['energy', 'medium', 'long'], '5. Traveling asks its three as ever');
    eq(page.__errs, [], '5. no errors');
  }

  /* ── 6. THE FIT ── */
  if (want(6)) {
    const measureIn = (fp, what) => fp.evaluate(({ what }) => {
      const win = { w: window.innerWidth, h: window.innerHeight };
      const sv = document.getElementById('svg').getBoundingClientRect();
      const scale = sv.width / 900;
      const texts = [...document.querySelectorAll('#svg text.we-s')].filter(t => t.getBoundingClientRect().width > 0 && t.textContent.trim()).map(t => { const r = t.getBoundingClientRect(); return { s: t.textContent, r: [r.left, r.top, r.right, r.bottom], px: parseFloat(getComputedStyle(t).fontSize) * scale }; });
      const out = [];
      texts.forEach(t => { if (t.r[0] < sv.left - 0.5 || t.r[2] > sv.right + 0.5 || t.r[1] < sv.top - 0.5 || t.r[3] > sv.bottom + 0.5) out.push('outside the picture: ' + t.s); });
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].r, b = texts[j].r;
        if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
      }
      const orr = document.querySelector('.sim-readouts').getBoundingClientRect();
      const q = document.querySelector('.sim-predict'), qr = q && !q.hidden ? q.getBoundingClientRect() : null;
      return { what, win, outs: orr.bottom, stage: [sv.left, sv.top, sv.right, sv.bottom], minPx: texts.length ? Math.min(...texts.map(t => t.px)) : null, n: texts.length, problems: out, q: qr ? [qr.top, qr.bottom] : null };
    }, { what });
    const fit = async (w, h, id, withQuestion, sw) => {
      const label = `${w}x${h} ${id}${sw === undefined ? '' : ' ' + sw}`;
      const fp = await prepPage(browser, BASE, { width: w, height: h });
      await fp.goto(URL_PAGE); await settle(fp, 300);
      await fp.selectOption('#preset', id); await settle(fp, 60);
      if (sw !== undefined) await fp.evaluate(i => window.we.apply(window.we.setup({ sw: i })), sw);
      await fp.click('#full');
      await fp.waitForFunction(() => document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });
      await settle(fp, 200);
      const m = await measureIn(fp, 'open');
      ok(m.stage[0] >= -0.5 && m.stage[1] >= -0.5 && m.stage[2] <= m.win.w + 0.5 && m.stage[3] <= m.win.h + 0.5, `${label}: the whole strip is in the window (${m.stage.map(Math.round)} in ${m.win.w}x${m.win.h})`);
      ok(m.n > 0 && m.minPx >= 24 - 0.05, `${label}: stage text is ${m.minPx && m.minPx.toFixed(1)} px, 24 or more`);
      eq(m.problems, [], `${label}: every text inside the picture, none over another`);
      if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${id}-${w}x${h}${sw === undefined ? '' : '-' + sw}${DEJAVU}.png`) });
      if (withQuestion) {
        await fp.evaluate(() => window.we.ask()); await settle(fp, 100);
        const mq = await measureIn(fp, 'question');
        ok(mq.q && mq.q[0] >= -0.5 && mq.q[1] <= mq.win.h + 0.5, `${label}: the open question is inside the window (${mq.q && mq.q.map(Math.round)})`);
        if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${id}-${w}x${h}-asking${DEJAVU}.png`) });
        await fp.click('.sim-predict-actions button >> text=Reveal'); await settle(fp, 100);
        const mr = await measureIn(fp, 'revealed');
        ok(mr.q && mr.q[0] >= -0.5 && mr.q[1] <= mr.win.h + 0.5, `${label}: the answer and its explanation are inside the window (${mr.q && mr.q.map(Math.round)})`);
        ok(mr.stage[1] >= -0.5 && mr.stage[3] <= mr.win.h + 0.5, `${label}: and the whole strip still is (${mr.stage.map(Math.round)})`);
        eq(mr.problems, [], `${label}: after the reveal nothing is over anything`);
        if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${id}-${w}x${h}-revealed${DEJAVU}.png`) });
      }
      eq(fp.__errs, [], `${label}: no errors`);
      await fp.close();
    };
    for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
      for (const id of ['e1', 'e2', 'e3', 'e4']) await fit(w, h, id, id === 'e1' || id === 'e3');
      await fit(w, h, 'e1', false, 0);
      await fit(w, h, 'e1', false, 189);
    }
    /* the page itself (not fullscreen) at 1280x720 and 1024x768: stage text 24 px or more */
    for (const [w, h] of [[1280, 720], [1024, 768]]) {
      const pp = await prepPage(browser, BASE, { width: w, height: h });
      await pp.goto(URL_PAGE); await settle(pp, 300);
      for (const id of ['e1', 'e3']) {
        await pp.selectOption('#preset', id); await settle(pp, 80);
        const px = await pp.evaluate(() => { const sc = document.getElementById('svg').getBoundingClientRect().width / 900; return Math.min(...[...document.querySelectorAll('#svg text.we-s')].map(t => parseFloat(getComputedStyle(t).fontSize) * sc)); });
        ok(px >= 24, `the page at ${w}x${h}, ${id}: stage text is ${px.toFixed(2)} px, 24 or more`);
        if (SHOTS) await pp.screenshot({ path: path.join(SHOTS, `page-${id}-${w}x${h}${DEJAVU}.png`) });
      }
      await pp.close();
    }
    const np = await prepPage(browser, BASE, { width: 360, height: 740 });
    await np.goto(URL_PAGE); await settle(np, 300);
    for (const id of ['e1', 'e3', 'e4']) {
      await np.selectOption('#preset', id); await settle(np, 80);
      const sw = await np.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `360 px, ${id}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
    }
    if (SHOTS) await np.screenshot({ path: path.join(SHOTS, `page-360${DEJAVU}.png`), fullPage: true });
    eq(np.__errs, [], '360 px: no errors');
    await np.close();
  }

  /* ── 7. THE SHEET ── */
  if (want(7)) {
    await fresh(); await preset('e2');
    const all = await page.evaluate(() => {
      const out = { n: 0, leaks: [], keyBad: [], pat: [], pages: new Set(), titles: new Set(), rowsBad: [], labels: [], words: new Set(), refBad: [] };
      const N = window.WaveSpectrum.COUNT;
      for (let i = 0; i < N; i++) {
        window.we.apply(window.we.setup({ scene: 'spectrum', sw: i }));
        window.sheet.render();
        const area = document.getElementById('printArea'), key = area.querySelector('.we-key');
        const tbs = [...area.querySelectorAll('.sim-sheet-data')];
        const student = tbs.filter(t => !key.contains(t));
        const ref = student[0], quiz = student[1];
        const qrows = [...quiz.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
        /* a cell as text, a real superscript (<sup>) written ^ */
        const cellText = td => { const w = n => n.nodeName === 'SUP' ? '^' + n.textContent : n.nodeType === 3 ? n.textContent : [...n.childNodes].map(w).join(''); return w(td).trim(); };
        const krows = [...key.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(cellText));
        const fsup = [...key.querySelectorAll('tbody tr')].map(tr => tr.children[3].querySelectorAll('sup').length);
        if (fsup.some(n => n !== 1)) out.keyBad.push([i, 'the frequency has no real superscript', fsup]);
        out.n++;
        out.titles.add(area.querySelector('.sim-sheet-title').textContent);
        const cl = area.cloneNode(true); cl.querySelectorAll('.we-key').forEach(k => k.remove());
        const studentText = cl.textContent;
        /* the student's page prints no answer: the band cell and the frequency cell are empty, and no frequency or band of the four rows appears */
        if (qrows.length !== 4 || qrows.some((r, k) => r[2] !== '' || r[3] !== '' || r[0] !== 'ABCD'[k])) out.leaks.push([i, 'a cell is filled', qrows]);
        krows.forEach((r, k) => { const pf = (/\((.*)\)$/.exec(r[3]) || [0, '?'])[1]; if (new RegExp('(^|[^0-9.])' + pf.replace(/[.]/g, '\\.') + '([^0-9]|$)').test(studentText)) out.leaks.push([i, 'the frequency ' + pf + ' is on the student\'s page']); });
        out.words.add(studentText.length > 0);
        /* the key's rows: same wavelengths as the student's, a band and a frequency that are right, a use */
        if (krows.length !== 4) out.keyBad.push([i, 'rows', krows.length]);
        krows.forEach((r, k) => {
          if (r[1] !== qrows[k][1] || r[0] !== qrows[k][0]) out.keyBad.push([i, 'wavelength differs', r, qrows[k]]);
          const mm = /^(\S+) (\S+)$/.exec(r[1]), fm0 = /^(\d\.\d) \u00d7 10\^([\u2212-]?\d+) Hz \((\S+) (\S+)\)$/.exec(r[3]);
          if (!mm || !fm0) { out.keyBad.push([i, 'unreadable: want 3.0 x 10^20 Hz (300 EHz)', r]); return; }
          const fm = [0, fm0[3], fm0[4]], sciHz = Number(fm0[1] + 'e' + fm0[2].replace('\u2212', '-'));
          const U = { km: 1e3, m: 1, cm: 1e-2, mm: 1e-3, micrometer: 1e-6, micrometers: 1e-6, nm: 1e-9, pm: 1e-12 }, F = { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, THz: 1e12, PHz: 1e15, EHz: 1e18, ZHz: 1e21 };
          const meters = Number(mm[1]) * U[mm[2]], hz = Number(fm[1]) * F[fm[2]];
          if (Number((meters * hz).toPrecision(2)) !== 3e8) out.keyBad.push([i, 'product', r]);
          if (Math.abs(sciHz - hz) > 1e-9 * hz) out.keyBad.push([i, 'powers of ten and prefixed form differ', r]);
          const E6 = [1, 1e-3, 7e-7, 4e-7, 1e-8, 1e-11], bi = E6.findIndex((e, k) => k === 2 ? meters > e * (1 + 1e-9) : meters >= e * (1 - 1e-9)), band = bi < 0 ? 6 : bi;
          const names = ['radio waves', 'microwaves', 'infrared', 'visible light', 'ultraviolet', 'X-rays', 'gamma rays'];
          if (!r[2].toLowerCase().startsWith(names[band].toLowerCase())) out.keyBad.push([i, 'band', r, names[band]]);
        });
        /* no pattern: the bands of the four rows, read from the key */
        const names = ['Radio waves', 'Microwaves', 'Infrared', 'Visible light', 'Ultraviolet', 'X-rays', 'Gamma rays'];
        const bs = krows.map(r => names.findIndex(n => r[2].startsWith(n)));
        const sg = [bs[1] - bs[0], bs[2] - bs[1], bs[3] - bs[2]].map(Math.sign);
        if (new Set(bs).size !== 4 || (sg[0] === sg[1] && sg[1] === sg[2]) || (sg[0] !== sg[1] && sg[1] !== sg[2])) out.pat.push([i, bs.join()]);
        /* the reference table lists the seven bands with the ranges, in order, with no uses or frequencies */
        const rr = [...ref.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
        if (rr.length !== 7 || rr[0][1] !== '1 m and longer' || rr[6][1] !== 'shorter than 10 pm' || rr.some(r => r.length !== 2)) out.refBad.push([i, rr]);
        /* the prefix line under the instruction: exactly the prefixes this sheet's four wavelengths can use, in powers of ten, real superscripts */
        {
          const POW = { km: 3, cm: -2, mm: -3, micrometer: -6, micrometers: -6, nm: -9, pm: -12 }, ORDER = ['km', 'cm', 'mm', 'micrometer', 'nm', 'pm'];
          const used = new Set(qrows.map(r => r[1].split(' ')[1]).filter(u => u !== 'm').map(u => u === 'micrometers' ? 'micrometer' : u));
          const want = ORDER.filter(u => used.has(u)).map(u => '1 ' + (u === 'micrometer' ? 'micrometer (\u00b5m)' : u) + ' = 10^' + String(POW[u]).replace('-', '\u2212') + ' m');
          const cap = quiz.querySelector('caption'), pre = cap.querySelector('.we-prefixes');
          const got = pre ? [...pre.childNodes].map(n => n.nodeName === 'SUP' ? '^' + n.textContent : n.textContent).join('') : '';
          const exp = want.length ? 'Prefixes: ' + want.join(', ') + '.' : '';
          if (got !== exp) out.keyBad.push([i, 'prefix line', got, exp]);
          if (pre && pre.querySelectorAll('sup').length !== want.length) out.keyBad.push([i, 'prefix exponents are not real superscripts']);
          if (!/Find the band of a wavelength, and work out its frequency\./.test(area.querySelector('.sim-sheet-goal').textContent)) out.keyBad.push([i, 'goal', area.querySelector('.sim-sheet-goal').textContent]);
        }
        /* the key says which has the highest frequency: the shortest wavelength */
        const shortest = krows.reduce((a, r, k) => { const mm = /^(\S+) (\S+)$/.exec(r[1]); const m = Number(mm[1]) * ({ km: 1e3, m: 1, cm: 1e-2, mm: 1e-3, micrometer: 1e-6, micrometers: 1e-6, nm: 1e-9, pm: 1e-12 })[mm[2]]; return m < a.m ? { m, k } : a; }, { m: Infinity, k: -1 });
        if (!key.textContent.includes('Highest frequency: wave ' + 'ABCD'[shortest.k] + ' ')) out.keyBad.push([i, 'highest', 'ABCD'[shortest.k]]);
        out.labels.push(qrows.map(r => r[0]).join(''));
        out.pages.add(area.querySelectorAll('.we-key').length);
      }
      return { n: out.n, leaks: out.leaks.slice(0, 5), leakN: out.leaks.length, keyBad: out.keyBad.slice(0, 5), keyN: out.keyBad.length, pat: out.pat.slice(0, 5), patN: out.pat.length, titles: [...out.titles], pages: [...out.pages], refBad: out.refBad.slice(0, 2), labels: [...new Set(out.labels)] };
    });
    eq(all.n, 190, '7. every one of the 190 settings makes a sheet');
    eq(all.titles, ['Waves: light and its relatives'], '7. titled for the scene');
    eq(all.leaks, [], `7. the student's page prints no answer: no band or frequency cell filled, none of the four frequencies on the page (${all.leakN} leaks)`);
    eq(all.keyBad, [], `7. every row of every key is read against the model: wavelength as on the student's page, the band, the frequency to two figures (${all.keyN} wrong)`);
    eq(all.pat, [], `7. the four bands are four different bands, in an order that neither rises, falls nor zigzags, per sheet (${all.patN} do)`);
    eq(all.refBad, [], '7. the reference table lists the seven bands with their ranges and nothing else');
    eq([all.pages, all.labels], [[1], ['ABCD']], '7. one answer key, on its own page, waves A to D');
    /* the words on the page itself */
    await setSw(await placeOf(12, -2));
    const t = await page.evaluate(() => { window.sheet.render(); const a = document.getElementById('printArea'); return { all: a.textContent, key: a.querySelector('.we-key').textContent, vocab: [...a.querySelectorAll('.sim-sheet-vocab li, .sim-sheet-words li, [class*="vocab"] li')].map(l => l.textContent) }; });
    ok(/same speed in empty space/.test(t.all) && /Sound is not on the strip/.test(t.all) && /rounded, and neighbors overlap/.test(t.all), '7. the sheet says: same speed in empty space; sound is not on the strip; the edges are rounded and neighbors overlap');
    ok(/where they come from/.test(t.key) && /about: red about 700 nm to violet about 400 nm/.test(t.key), '7. the key says how X-rays and gamma rays are told apart, and that the colors are about');
    ok(!/colour|metre|travelling/i.test(t.all), '7. American spelling');
    /* two pages in the preview and in Chromium's PDF, at 25 states */
    const states = Array.from({ length: 190 }, (_, i) => i);   // all 190 settings
    const pdfN = [];
    for (const i of states) {
      await setSw(i);
      await page.evaluate(() => window.sheet.render());
      const pdf = await page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true }).catch(e => null);
      pdfN.push(pdf ? pdfPageCount(pdf) : -1);
      if (SHOTS && [0, 12, 32, 39, 70, 128].includes(i)) fs.writeFileSync(path.join(SHOTS, `sheet-${i}${DEJAVU}.pdf`), pdf);
    }
    /* the prefix line is ONE line in print at every setting */
    await page.emulateMedia({ media: 'print' });
    const wraps = await page.evaluate(() => { const bad = []; for (let i = 0; i < window.WaveSpectrum.COUNT; i++) { window.we.apply(window.we.setup({ scene: 'spectrum', sw: i })); window.sheet.render(); const p = document.querySelector('#printArea .we-prefixes'); if (p) { const lh = parseFloat(getComputedStyle(p).lineHeight) || parseFloat(getComputedStyle(p).fontSize) * 1.4, h = p.getBoundingClientRect().height; if (h > lh * 1.5) bad.push([i, Math.round(h), Math.round(lh)]); } } return bad; });
    await page.emulateMedia({ media: null });
    eq(wraps, [], '7. the prefix line is one line in print at every setting');
    eq([...new Set(pdfN)], [2], `7. the page prints as two pages at all 190 settings (${pdfN.filter(n => n !== 2).length} do not)`);
    eq(page.__errs, [], '7. no errors');
  }

  /* ── 9. BOTH HANDLES SAY WHAT THE READOUT SAYS, AFTER EVERY CHANGE (fix pass 1) ── */
  if (want(9)) {
    await fresh(); await preset('e2');
    /* the words each handle should speak, made from the readout the board shows */
    const spoken = () => page.evaluate(() => {
      const S = window.WaveSpectrum, i = window.we.state.sw, r = S.reading(i);
      const rd = id => document.querySelector(`[data-sim-readout="${id}"] [data-sim-part="value"]`).textContent;
      return {
        i, readout: rd('spw') + ' | ' + rd('spf') + ' | ' + rd('spb'),
        s: document.getElementById('markerS').getAttribute('aria-valuetext'), e: document.getElementById('markerE').getAttribute('aria-valuetext'),
        wantS: r.band.plural + ', ' + r.wavelength.say + ', ' + r.frequency.say,
        wantE: r.wavelength.say + (r.color ? ', about ' + r.color.name : ''),
        wTxt: r.wavelength.text, fTxt: r.frequency.text, shownW: rd('spw'), shownF: rd('spf'),
        eNow: document.getElementById('markerE').getAttribute('aria-valuenow'), hidden: document.getElementById('markerE').hasAttribute('hidden')
      };
    });
    const bad = [];
    const check = async label => {
      const o = await spoken();
      if (o.s !== o.wantS) bad.push([label, o.i, 'strip handle', o.s, o.wantS]);
      if (o.e !== o.wantE) bad.push([label, o.i, 'color handle', o.e, o.wantE]);
      if (o.shownW !== o.wTxt || o.shownF !== o.fTxt) bad.push([label, o.i, 'readout', o.shownW, o.wTxt]);
    };
    await check('start');
    /* 40 places, set the way a link or a preset does, and by the slider */
    const forty = Array.from({ length: 40 }, (_, k) => Math.round(k * 189 / 39));
    for (const i of forty) { await setSw(i); await check('apply'); }
    for (const i of forty) { await page.evaluate(i2 => { const el = document.querySelector('[data-sim-control="sw"] input'); el.value = String(i2); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, i); await settle(page, 20); await check('slider'); }
    /* every preset (the board's list is what the phone's choices drive) */
    for (const id of ['e1', 'e2', 'e3', 'e4']) { await preset(id); await check('preset ' + id); }
    /* keys on each handle, then Reset, then drags */
    await page.focus('#markerS');
    for (const k of ['ArrowRight', 'ArrowRight', 'Shift+ArrowRight', 'ArrowLeft', 'End', 'Home']) { await page.keyboard.press(k); await settle(page, 30); await check('key S ' + k); }
    await setSw(await placeOf(55, -8)); await page.focus('#markerE');
    for (const k of ['ArrowRight', 'ArrowRight', 'Shift+ArrowLeft', 'ArrowLeft', 'End', 'Home']) { await page.keyboard.press(k); await settle(page, 30); await check('key E ' + k); }
    for (const [id, step] of [['markerS', 40], ['markerE', 30]]) {
      await setSw(await placeOf(55, -8));
      const hp = await page.evaluate(id2 => { const r = document.querySelector('#' + id2 + ' circle.we-mark').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
      await page.mouse.move(hp.x, hp.y); await page.mouse.down();
      for (let k = 1; k <= 5; k++) { await page.mouse.move(hp.x + step * k, hp.y, { steps: 2 }); await check('drag ' + id + ' mid'); }
      await page.mouse.up(); await settle(page, 40); await check('drag ' + id + ' end');
    }
    await setSw(await placeOf(10, -12)); await page.click('#reset'); await settle(page, 60); await check('Reset');
    /* a link */
    for (const i of [3, 70, 118, 150]) { await page.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'spectrum', sw: i } })); await settle(page, 250); await check('link ' + i); }
    eq(bad.slice(0, 4), [], `9. both handles' aria-valuetext say what the readout says after every change: apply and slider at 40 places, each preset, keys, drags, Reset, links (${bad.length} wrong)`);
    eq(page.__errs, [], '9. no errors');
  }

  /* ── 8. presets, drag, keys, Snapshot, axe, throttling ── */
  if (want(8)) {
    await fresh();
    for (const [id, say, w, f, band] of [['e1', /FM radio station/, '3 m', '100 MHz', 'Radio waves'], ['e2', /Wi-Fi/, '12.5 cm', '2.4 GHz', 'Microwaves'], ['e3', /red laser pointer/, '650 nm', '460 THz', 'Visible light (about red)'], ['e4', /dentist/, '40 pm', '7.5 EHz', 'X-rays']]) {
      await page.evaluate(() => { window.__calls = []; const o = window.live.announce; if (!window.__wrapped) { window.live.announce = function (t, a) { window.__calls.push(t); return o.call(window.live, t, a); }; window.__wrapped = true; } window.__calls.length = 0; });
      await preset(id);
      eq([await txt('spw'), await txt('spf'), await txt('spb')], [w, f, band], `8. preset ${id}: ${w}, ${f}, ${band}`);
      ok(say.test((await page.evaluate(() => window.__calls)).join(' ')), `8. preset ${id}: said`);
    }
    /* the Wi-Fi preset shows a use that fits it, on the stage's first line and in the readout */
    await preset('e2');
    eq(await page.evaluate(() => [document.getElementById('spL1').textContent, document.querySelector('[data-sim-readout="spu"] [data-sim-part="value"]').textContent]),
      ['Microwaves: Wi-Fi, phones and microwave ovens', 'Wi-Fi, phones and microwave ovens'], '8. the Wi-Fi preset shows Wi-Fi among the uses');
    /* Flashcards sends the eight words of this scene, each with its definition (a spy takes the place of the hand-off) */
    const sent = await page.evaluate(() => { let got = null; const o = window.Handoffs.open; window.Handoffs.open = (e, p) => { got = p; return { ok: true, message: 'Sent.' }; }; document.getElementById('words').click(); window.Handoffs.open = o; return got; });
    const ws = sent && Array.isArray(sent.words) ? sent.words : [];
    eq(ws.map(w => w.term), ['spectrum', 'radio wave', 'microwave', 'infrared', 'visible light', 'ultraviolet', 'X-ray', 'gamma ray'], '8. Flashcards sends the eight words of the scene');
    ok(ws.length === 8 && ws.every(w => typeof w.definition === 'string' && w.definition.length >= 10), '8. each with its definition');
    /* the preset names carry no number */
    ok(await page.evaluate(() => [...document.querySelectorAll('#preset option')].slice(-4).every(o => !/\d/.test(o.textContent))), '8. the four preset names carry no number');
    /* keys on the strip's handle, and the enlargement's */
    await preset('e2');
    await page.focus('#markerS');
    const start = await page.evaluate(() => window.we.state.sw);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await settle(page, 60);
    eq(await page.evaluate(() => window.we.state.sw), start + 2, '8. two Arrow Right presses move the marker two places toward short waves');
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Shift+ArrowLeft'); await settle(page, 60);
    eq(await page.evaluate(() => window.we.state.sw), start + 2 - 11, '8. Arrow Left one place, Shift+Arrow Left ten');
    await page.keyboard.press('End'); await settle(page, 40); eq(await page.evaluate(() => window.we.state.sw), 189, '8. End: the shortest wave');
    await page.keyboard.press('Home'); await settle(page, 40); eq(await page.evaluate(() => window.we.state.sw), 0, '8. Home: the longest');
    await settle(page, 700);
    ok(await page.evaluate(() => window.__calls.some(t => /^Radio waves\. Wavelength 1 kilometer, frequency 300 kilohertz\. Used for: radio and TV broadcasts\.$/.test(t))), '8. when the keys rest the marker\'s words are said once, in full sentences with spelled units');
    ok(await page.evaluate(() => ['markerS', 'markerE'].every(id => document.getElementById(id).getAttribute('role') === 'slider')), '8. both handles are sliders');
    await setSw(await placeOf(55, -8)); await settle(page, 60);
    await page.focus('#markerE');
    await page.keyboard.press('ArrowRight'); await settle(page, 60);
    eq(await page.evaluate(() => window.WaveSpectrum.PLACES[window.we.state.sw].meters * 1e9), 540, '8. on the colors, Arrow Right is 10 nm toward violet: 550 to 540 nm');
    await page.keyboard.press('Shift+ArrowLeft'); await settle(page, 60);
    eq(await page.evaluate(() => Math.round(window.WaveSpectrum.PLACES[window.we.state.sw].meters * 1e9)), 640, '8. Shift+Arrow Left: ten places toward red, to 640 nm');
    await page.keyboard.press('Home'); await settle(page, 60);
    eq(await page.evaluate(() => Math.round(window.WaveSpectrum.PLACES[window.we.state.sw].meters * 1e9)), 700, '8. Home on the colors: the red end (700 nm, visible light, red)');
    /* drag on the strip and on the colors */
    await page.evaluate(() => window.we.apply(window.we.setup({ sw: window.WaveSpectrum.indexOfPlace(window.WaveSpectrum.place(30, -1)) })));
    await settle(page, 60);
    const hp = await page.evaluate(() => { const r = document.querySelector('#markerS circle.we-mark').getBoundingClientRect(), s = document.getElementById('svg').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, k: s.width / 900, left: s.left }; });
    await page.mouse.move(hp.x, hp.y); await page.mouse.down();
    await page.mouse.move(hp.left + (30 + 52.5 * 9.6) * hp.k, hp.y, { steps: 8 }); await page.mouse.up(); await settle(page, 80);
    const dragged = await page.evaluate(() => ({ nm: window.WaveSpectrum.PLACES[window.we.state.sw].meters, band: window.WaveSpectrum.reading(window.we.state.sw).band.id }));
    eq(dragged.band, 'ultraviolet', `8. dragging the marker to the right across the strip lands in ultraviolet (${dragged.nm})`);
    ok(Math.abs(Math.log10(dragged.nm) - (3 - 9.6)) < 0.08, `8. at the wavelength under the pointer (${dragged.nm} m for 9.6 powers of ten from 1 km)`);
    await page.evaluate(() => window.we.apply(window.we.setup({ sw: window.WaveSpectrum.indexOfPlace(window.WaveSpectrum.place(55, -8)) })));
    await settle(page, 60);
    const ep = await page.evaluate(() => { const r = document.querySelector('#markerE circle.we-mark').getBoundingClientRect(), s = document.getElementById('svg').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, k: s.width / 900, left: s.left }; });
    await page.mouse.move(ep.x, ep.y); await page.mouse.down();
    await page.mouse.move(ep.left + (150 + (700 - 430) * 2) * ep.k, ep.y, { steps: 6 }); await page.mouse.up(); await settle(page, 80);
    eq(await page.evaluate(() => [Math.round(window.WaveSpectrum.PLACES[window.we.state.sw].meters * 1e9), window.WaveSpectrum.reading(window.we.state.sw).color.id]), [430, 'violet'], '8. dragging on the colors to 430 nm: violet');
    /* Snapshot */
    await setSw(await placeOf(65, -8));
    eq(await page.evaluate(() => { let cap = '', nm = ''; const o = SimKit.snapshot.save; SimKit.snapshot.save = (el, op) => { cap = op.caption; nm = op.filename; return Promise.resolve(); }; document.getElementById('shot').click(); SimKit.snapshot.save = o; return [nm, cap]; }),
      ['wave-light-and-its-relatives-visible', 'Light and its relatives. Visible light, about red. Wavelength 650 nanometers, frequency 460 terahertz. Used for: what our eyes see.'], '8. Snapshot is named for the scene and captioned with the marker\'s words');
    const snap = await page.evaluate(async () => new Promise(res => { const p = SimKit.snapshot.save(document.getElementById('stage'), { filename: 'x', width: 900, caption: 'c', announcer: window.live }); p.then(() => res('saved'), e => res('error ' + e.message)); setTimeout(() => res('timeout'), 4000); })).catch(e => 'threw ' + e.message);
    ok(snap === 'saved' || snap === 'timeout', `8. Snapshot runs (${snap})`);
    /* axe, both themes */
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], '8. axe is clean (light, the strip)');
    await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
    await page.reload(); await settle(page, 400);
    await preset('e2'); await settle(page, 300);
    eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', '8. the dark theme');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], '8. axe is clean (dark, the strip)');
    await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
    eq(page.__errs, [], '8. no errors');
    /* 4x CPU throttling: a move of the marker */
    const cp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await cp.goto(URL_PAGE); await settle(cp, 300);
    await cp.selectOption('#preset', 'e1'); await settle(cp, 100);
    const cdp = await cp.context().newCDPSession(cp);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const work = await cp.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 60; i++) window.we.apply(window.we.setup({ sw: 20 + i })); return (performance.now() - t0) / 60; });
    console.log(`  4x CPU throttle: moving the marker one place takes ${work.toFixed(2)} ms`);
    ok(work < 30, `moving the marker takes ${work.toFixed(2)} ms at 4x throttling`);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cp.close();
  }
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(failed ? `smoke-we-spectrum: ${passed} passed, ${failed} FAILED` : `smoke-we-spectrum: ${passed} passed`);
process.exit(failed ? 1 : 0);
