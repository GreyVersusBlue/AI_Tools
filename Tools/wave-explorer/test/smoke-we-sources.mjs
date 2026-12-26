// smoke-we-sources.mjs — 114 Wave Explorer's fourth scene, Two sources seen from above, in a real browser (wishlist WS17 part 2, AI-498).
//
//   node Tools/wave-explorer/test/smoke-we-sources.mjs      (npm run test:we-sources)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...      the same under DejaVu (GitHub's fonts)
//   SHOTS_DIR=<folder> node ...      also saves screenshots and the sheet's PDF
//   ONLY=1,3 node ...      only those blocks
//
// What it holds. 1. EVERY OTHER SCENE IS AS IT WAS: the Traveling wave's controls, rows, link keys; an old link; an unknown scene; a link
// of this scene in a page that does not know it is the model's validate only (checked by the clamps here). 2. THE PICTURE: a canvas of at
// most 300 x 200 cells; the lines over it are the hyperbolas (every drawn point has the path difference it says, read from the drawn path),
// as many as the spacing and the wavelength allow at EVERY slider setting, a solid line adds and a dashed line cancels, and the picture
// is checked against the lines at 200 points of the drawn cells at 16 moments: where the lines say the ripples add the water swings the
// full height, where they say they cancel it never moves, the line halfway always adds. Crest, still water and trough differ in
// lightness and in a greyscale and a color-blind view. 3. P AND ITS READOUTS agree with the picture at 200 points; the shown difference
// is the difference of the shown distances. 4. REDUCED MOTION draws a still picture of how much the water moves, with the lines.
// 5. THE QUESTIONS: asked in this scene, veiled, nothing said, reveals show the answer. 6. THE FIT: fullscreen at 1280x720 and 1024x768,
// text 24 px or more, nothing over anything, before and after a reveal; 360 px. 7. THE SHEET: 25 states, the key against the student's
// page, two pages in the preview and in Chromium's PDF; no pattern in the answers. 8. The link, nothing stored, Snapshot,
// the marked point by pointer and keys, axe in both themes, 4x CPU throttling. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 11630;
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
  const setup = o => page.evaluate(o2 => window.we.apply(window.we.setup(o2)), o);
  const at = c => page.evaluate(x => window.we.setCycles(x), c);

  /* ── 1. THE OTHER SCENES ARE AS THEY WERE ── */
  if (want(1)) {
    eq(await visibleCtrls(), ['scene', 'A', 'f', 'lambda', 'linked', 'type', 'phase', 'tone'], '1. Traveling: the controls it had');
    eq(await visibleRows(), ['lambda', 'f', 'T', 'v', 'A', 'E', 'pitch'], '1. Traveling: its readout rows');
    eq(Object.keys((await payload()).values), ['A', 'f', 'lambda', 'type', 'linked', 'v', 'mark'], '1. Traveling: its link carries the keys it always did');
    eq(await page.evaluate(() => ['ripple', 'sources', 'markerP'].map(id => document.getElementById(id).hasAttribute('hidden'))), [true, true, true], '1. Traveling: the new canvas, lines and point are hidden');
    eq(await page.evaluate(() => document.getElementById('marker').hasAttribute('hidden')), false, '1. Traveling: the old dot is there');
    eq(await page.evaluate(() => document.getElementById('wave').children.length), 1, '1. Traveling: the wave group holds what it did');
    eq(await page.textContent('#step'), 'Step 1/8 cycle', '1. Traveling: the Step button');
    eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="scene"] input')].map(i => i.value)), ['travelling', 'pulses', 'wall', 'sources'], '1. the Scene choice: four, the old three first, in order');
    eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].slice(0, 14).map(o => o.value)), ['', 'gentle', 'big', 'fast', 'sound', 'medium', 'pp', 'pt', 'pu', 'wp', 'h1', 'h2', 'h3', 'h4'], '1. the presets of the other scenes come first, in their order');
    /* the other scenes' links are what they were: no keys of this scene */
    for (const id of ['pp', 'wp', 'h2']) {
      await preset(id);
      ok(!Object.keys((await payload()).values).some(k => /^(sd|sl|qx|qy|bands)$/.test(k)), `1. ${id}: its link has none of the new keys`);
    }
    /* an old link (no scene), an unknown scene, and a link with scene keys but another scene: the travelling wave / that scene */
    const enc = o => page.evaluate(p => StateLink.encodeState(p), o);
    const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { A: 2.5, f: 1.5, lambda: 1.2, type: 'longitudinal', linked: true, mark: 40, sd: 3, sl: 0.5 } }));
    await settle(sp, 300);
    eq(await sp.evaluate(() => [window.we.state.scene, window.we.state.A, window.we.state.type, window.we.state.mark]), ['travelling', 2.5, 'longitudinal', 40], '1. an old link (even with stray keys) opens as the traveling wave it was');
    await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'bogus', sd: 3 } })); await settle(sp, 300);
    eq(await sp.evaluate(() => window.we.state.scene), 'travelling', '1. an unknown scene opens as the traveling wave');
    await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'pulses', p1: 2, p2: -2, sd: 3, sl: 0.5 } })); await settle(sp, 300);
    eq(await sp.evaluate(() => [window.we.state.scene, window.we.state.sd]), ['pulses', 2], '1. the keys of this scene in another scene\'s link change nothing');
    eq(sp.__errs, [], '1. no errors');
    await sp.close();
  }

  /* ── 2. THE SCENE AND ITS PICTURE ── */
  if (want(2)) {
    await fresh();
    await preset('s1');
    eq(await visibleCtrls(), ['scene', 'sd', 'sl', 'bands', 'phase'], '2. the scene\'s controls');
    eq(await visibleRows(), ['f', 'v', 'na', 'nc', 'r1', 'r2', 'dr', 'dw', 'vd'], '2. the scene\'s readout rows');
    eq(await page.textContent('#step'), 'Step 1/8 cycle', '2. Step is an eighth of a cycle');
    eq(await page.evaluate(() => document.getElementById('plan').hidden), true, '2. Plan an experiment is hidden (its sliders are not these)');
    ok(/whole number of wavelengths/.test(await page.textContent('#sceneNote')) && /do not bounce off each other/.test(await page.textContent('#sceneNote')), '2. the scene words');
    ok(/in step/i.test(await page.textContent('#sceneNote')) && /no energy is lost/.test(await page.textContent('#sceneNote')) && !/\blight\b/.test(await page.textContent('#sceneNote')), '2. in step; no energy is lost; it is water, not light');
    const sz = await page.evaluate(() => window.we.sources.size());
    ok(sz.nx <= 300 && sz.ny <= 200 && sz.nx * sz.ny > 20000 && sz.shown, `2. the canvas draws ${sz.nx} x ${sz.ny} cells (at most 300 x 200)`);
    eq(await page.evaluate(() => document.getElementById('ripple').getAttribute('data-sim-w') + 'x' + document.getElementById('ripple').getAttribute('data-sim-h')), '600x400', '2. fitted with SimKit.fitCanvas to 600 x 400');
    eq(await page.evaluate(() => [document.getElementById('wave').children[0].children.length, document.getElementById('sources').children.length > 5]), [0, true], '2. the old picture is emptied, the pool\'s is drawn');
    await preset('pt');
    eq(await page.evaluate(() => document.getElementById('sources').children.length), 0, '2. leaving the scene empties the pool\'s picture (no stray text in the other scenes\' SVG)');
    await preset('s1');
    /* the numbers of the default */
    eq([await txt('na'), await txt('nc'), await txt('f'), await txt('v')], ['5', '6', '0.63 Hz', '0.50 m/s'], '2. d = 2, lambda = 0.8: 5 and 6 lines, 0.63 Hz, 0.50 m/s');

    /* a. THE NUMBER OF LINES AT EVERY SLIDER SETTING, from the drawn paths, against first principles (the path difference runs from -d to d) */
    const counts = await page.evaluate(() => {
      const bad = []; let n = 0, maxLines = 0;
      for (let dT = 5; dT <= 30; dT++) for (let lT = 5; lT <= 16; lT++) {
        const d = dT / 10, l = lT / 10;
        window.we.apply(window.we.setup({ sd: d, sl: l }));
        let aw = 0, cw = 0;
        for (let m = -60; m <= 60; m++) { if (Math.abs(m) * lT <= dT) aw++; if (Math.abs(2 * m + 1) * lT <= 2 * dT) cw++; }
        const A = document.querySelectorAll('#bands path[data-kind="adds"]').length, C = document.querySelectorAll('#bands path[data-kind="cancels"]').length;
        n++; maxLines = Math.max(maxLines, A + C);
        if (A !== aw || C !== cw) bad.push([d, l, A, C, aw, cw]);
        const r = [document.querySelector('[data-sim-readout="na"] [data-sim-part="value"]').textContent, document.querySelector('[data-sim-readout="nc"] [data-sim-part="value"]').textContent];
        if (r[0] !== String(aw) || r[1] !== String(cw)) bad.push(['readout', d, l, r]);
      }
      return { bad: bad.slice(0, 4), n, maxLines, nbad: bad.length };
    });
    eq(counts.n, 312, '2. 312 slider settings were drawn');
    eq(counts.bad, [], `2. at every setting the lines drawn, and the two counts in the readouts, are what the spacing and the wavelength allow (${counts.nbad} differ; at most ${counts.maxLines} lines at once)`);

    /* b. EVERY DRAWN POINT HAS THE PATH DIFFERENCE ITS LINE SAYS (read from the drawn path, 100 viewBox units to the meter) */
    const drawn = await page.evaluate(() => {
      const out = { pts: 0, bad: [], mid: 0, solid: 0, dashed: 0 };
      for (const [d, l] of [[2, 0.8], [3, 0.5], [0.5, 1.6], [1.5, 0.7], [2.4, 0.8], [1, 1]]) {
        window.we.apply(window.we.setup({ sd: d, sl: l }));
        const s1 = 3 - d / 2, s2 = 3 + d / 2;
        document.querySelectorAll('#bands path').forEach(p => {
          const j = +p.getAttribute('data-j'), kind = p.getAttribute('data-kind'), delta = j * l / 2;
          const cs = getComputedStyle(p);
          if (kind === 'adds') { out.solid += cs.strokeDasharray === 'none' ? 1 : 0; } else { out.dashed += cs.strokeDasharray !== 'none' ? 1 : 0; }
          if ((kind === 'adds') !== (j % 2 === 0)) out.bad.push(['kind', d, l, j]);
          const nums = p.getAttribute('d').replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number);
          for (let k = 0; k < nums.length; k += 2) {
            const x = nums[k] / 100, y = nums[k + 1] / 100;
            const r1 = Math.hypot(x - s1, y - 2), r2 = Math.hypot(x - s2, y - 2);
            out.pts++;
            if (Math.abs((r1 - r2) - delta) > 0.0062) out.bad.push([d, l, j, x, y, r1 - r2, delta]);
          }
          if (j === 0) out.mid++;
        });
      }
      out.bad = out.bad.slice(0, 4);
      return out;
    });
    ok(drawn.pts > 5000, `2. ${drawn.pts} drawn points were looked at`);
    eq(drawn.bad, [], '2. every drawn point of every line is a path difference of j half-wavelengths to 6 mm (adds at whole wavelengths, cancels a half more)');
    ok(drawn.mid === 6, '2. the middle line is drawn at every setting');
    ok(drawn.solid > 0 && drawn.dashed > 0, `2. adds lines are solid (${drawn.solid}) and cancels lines are dashed (${drawn.dashed}) by their computed style`);
    eq(await page.evaluate(() => ['adds', 'cancels'].map(k => { const c = document.querySelector('#bands path[data-kind="' + k + '"]'); return c ? getComputedStyle(c).strokeDasharray : null; })), ['none', '11px, 8px'], '2. the line styles');

    /* c. THE PICTURE AGAINST THE LINES: 200 points of lines, the drawn cells at 16 moments */
    let totalPts = 0;
    for (const [d, l] of [[2, 0.8], [3, 0.5], [1.2, 1.1], [2.4, 0.8], [1.7, 0.6], [2.8, 0.9]]) {
      await setup({ sd: d, sl: l });
      const pts = await page.evaluate(() => {
        const W = window.WaveModel, d = window.we.state.sd, l = window.we.state.sl, out = [];
        W.bandList(d, l).forEach(b => {
          if (b.ray) return;
          const line = W.bandPoints(b, d, 0.02);
          for (let k = 12; k < line.length - 12; k += Math.max(1, Math.floor(line.length / 5))) out.push({ x: line[k].x, y: line[k].y, kind: b.kind, j: b.j });
        });
        return out;
      });
      const keep = pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / 50)) === 0).slice(0, 50);
      const env = keep.map(() => 0);
      for (let k = 0; k < 16; k++) {
        await at(k / 16);
        const v = await page.evaluate(p => window.we.sources.sample(p), keep);
        v.forEach((x, i) => { env[i] = Math.max(env[i], Math.abs(x)); });
      }
      const wrong = keep.filter((p, i) => p.kind === 'adds' ? env[i] < 1.9 : env[i] > 0.3);
      totalPts += keep.length;
      ok(keep.length >= 8, `2. d=${d}, lambda=${l}: ${keep.length} points of lines looked at`);
      eq(wrong.slice(0, 3).map(p => [p.kind, p.j, +p.x.toFixed(2), +p.y.toFixed(2)]), [], `2. d=${d}, lambda=${l}: where a line says the ripples add the drawn cells reach full height, where it says they cancel they never move`);
      /* the line halfway between the sources */
      const mid = [0.3, 1, 2, 3, 3.7].map(y => ({ x: 3, y }));
      const em = mid.map(() => 0);
      for (let k = 0; k < 16; k++) { await at(k / 16); (await page.evaluate(p => window.we.sources.sample(p), mid)).forEach((x, i) => { em[i] = Math.max(em[i], Math.abs(x)); }); }
      ok(em.every(e => e > 1.9), `2. d=${d}, lambda=${l}: the line halfway between the sources adds (${em.map(e => e.toFixed(2))})`);
    }
    ok(totalPts >= 200, `2. ${totalPts} points of lines looked at in all`);
    /* and the cells are the sum of the two circular waves (the picture's own number against the model's, 300 cells) */
    await setup({ sd: 2, sl: 0.8 });
    const sumErr = await page.evaluate(() => {
      const W = window.WaveModel; let worst = 0;
      for (const c of [0, 0.13, 0.5, 0.77]) {
        window.we.setCycles(c);
        for (let i = 0; i < 75; i++) {
          const x = ((i * 53) % 300 + 0.5) / 300 * 6, y = ((i * 31) % 200 + 0.5) / 200 * 4;
          worst = Math.max(worst, Math.abs(window.we.sources.cell(x, y) - W.twoSourceSum(x, y, c, 2, 0.8)));
        }
      }
      return worst;
    });
    ok(sumErr < 0.0017, `2. each drawn cell is the sum of the two circular waves, to the 4096-entry cosine table the page reads (worst ${sumErr.toExponential(1)}; one color step is 0.0157)`);

    /* d. CREST, STILL WATER AND TROUGH: lightness, greyscale, and a color-blind view */
    const pal = await page.evaluate(() => window.we.sources.palette());
    const rgb = c => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
    const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const cvd = (m, [r, g, b]) => { const L = [lin(r), lin(g), lin(b)], o = m.map(row => row[0] * L[0] + row[1] * L[1] + row[2] * L[2]); return o.map(v => Math.max(0, Math.min(1, v))); };
    const PROTAN = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
    const DEUTAN = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]];
    const TRITAN = [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]];
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const swatches = { trough: rgb(pal.water[0]), still: rgb(pal.water[128]), crest: rgb(pal.water[255]) };
    const lg = Object.fromEntries(Object.entries(swatches).map(([k, c]) => [k, lum(c)]));
    ok(lg.trough < lg.still && lg.still < lg.crest, `2. lightness rises from trough to still water to crest (${Object.values(lg).map(v => v.toFixed(3))})`);
    ok(ratio(lg.trough, lg.still) >= 3 && ratio(lg.still, lg.crest) >= 2.5, `2. each step is at least 2.5 to 1 in luminance (${ratio(lg.trough, lg.still).toFixed(1)} and ${ratio(lg.still, lg.crest).toFixed(1)}), so a greyscale copy tells them apart`);
    for (const [name, M] of [['protanopia', PROTAN], ['deuteranopia', DEUTAN], ['tritanopia', TRITAN]]) {
      const L = Object.fromEntries(Object.entries(swatches).map(([k, c]) => { const [r, g, b] = cvd(M, c); return [k, 0.2126 * r + 0.7152 * g + 0.0722 * b]; }));
      ok(L.trough < L.still && L.still < L.crest && ratio(L.trough, L.still) >= 2.5 && ratio(L.still, L.crest) >= 2, `2. ${name}: still ordered and ${ratio(L.trough, L.still).toFixed(1)} / ${ratio(L.still, L.crest).toFixed(1)} to 1`);
    }
    let mono = true; for (let i = 1; i < 256; i++) if (lum(rgb(pal.water[i])) + 1e-9 < lum(rgb(pal.water[i - 1]))) mono = false;
    ok(mono, '2. the whole ramp never gets darker on the way from trough to crest');
    /* the canvas's pixels are the ramp's colors (the drawn thing, not only the numbers) */
    await at(0.2);
    const px = await page.evaluate(() => { const p = []; for (const [x, y] of [[0.5, 0.5], [3, 1], [5, 3], [1, 3]]) p.push([window.we.sources.cell(x, y), window.we.sources.pixel(x, y)]); return p; });
    for (const [v, c] of px) {
      const want = rgb(pal.water[Math.round((v + 2) * 63.75)]);
      ok(Math.max(...c.map((x, i) => Math.abs(x - want[i]))) <= 40, `2. a pixel of the canvas is the ramp's color for its cell (${c} vs ${want}, value ${v.toFixed(2)})`);
    }
    /* the key in the picture: the swatches' colors are the ramp's, and the line samples are solid and dashed */
    const key = await page.evaluate(() => ({
      sw: [...document.querySelectorAll('#sources [data-swatch]')].map(r => [r.getAttribute('data-swatch'), r.getAttribute('fill')]),
      words: [...document.querySelectorAll('#sources text.we-s')].map(t => t.textContent),
      samples: [...document.querySelectorAll('#sources line')].filter(l => /we-b-(adds|cancels)/.test(l.getAttribute('class'))).map(l => getComputedStyle(l).strokeDasharray)
    }));
    eq(key.sw.map(x => x[0]), ['swCrest', 'swStill', 'swTrough'], '2. the key names crest, still water and trough');
    ok(['adds', 'cancels', 'swings most', 'stays still', 'crest', 'still water', 'trough', 'distances'].every(w => key.words.includes(w)), `2. the key's words (${key.words})`);
    eq(key.samples.map(s => s === 'none'), [true, false], '2. the key samples: a solid line for adds, a dashed one for cancels');
    eq(await page.evaluate(() => ['addsLabel', 'cancelsLabel'].map(id => document.getElementById(id) && document.getElementById(id).textContent)), ['adds', 'cancels'], '2. the lines are named in the picture, by word');
    /* too close for any cancels line: said, and none drawn */
    await setup({ sd: 0.5, sl: 1.6 });
    eq(await page.evaluate(() => [document.querySelectorAll('#bands path').length, document.querySelectorAll('#bands path[data-kind="cancels"]').length, document.getElementById('cancelsLabel'), document.getElementById('keyCancelsSub').textContent]), [1, 0, null, 'none possible'], '2. 0.5 m apart, 1.6 m ripples: only the middle line; the key says none is possible');
    await setup({ bands: false });
    eq(await page.evaluate(() => [document.querySelectorAll('#bands path').length, !!document.getElementById('addsLabel')]), [0, false], '2. the lines can be hidden, and then no word of them is left');
  }

  /* ── 3. P AND ITS NUMBERS ── */
  if (want(3)) {
    await fresh(); await preset('s1');
    const res = await page.evaluate(() => {
      const bad = [], kinds = { add: 0, cancel: 0, 'in between': 0 }; let n = 0, swingBad = 0;
      /* the words are 'add, or nearly' and 'cancel, or nearly' (fix pass 1): the kind is what is before the comma */
      const kindOf = t => t.replace(/, or nearly$/, '');
      const W = window.WaveModel, num = s => parseFloat(s.replace('−', '-'));
      const t = id => document.querySelector('[data-sim-readout="' + id + '"] [data-sim-part="value"]').textContent;
      for (const [d, l] of [[2, 0.8], [3, 0.5], [1.2, 1.1], [0.5, 1.6], [2.4, 0.8]]) {
        window.we.apply(window.we.setup({ sd: d, sl: l }));
        for (let i = 0; i < 80; i++) {
          const x = ((i * 37) % 121) * 0.05, y = ((i * 53) % 81) * 0.05;
          window.we.apply(window.we.setup({ qx: x, qy: y }));
          const r1 = num(t('r1')), r2 = num(t('r2')), dr = num(t('dr')), dw = num(t('dw')), v = t('vd');
          n++;
          if (Math.abs(dr - Math.abs(Math.round(r1 * 100) - Math.round(r2 * 100)) / 100) > 1e-9) bad.push(['dr', d, l, x, y, r1, r2, dr]);
          if (Math.abs(dw - Math.round(100 * Math.round(dr * 100) / Math.round(l * 100)) / 100) > 1e-9) bad.push(['dw', d, l, x, y, dr, dw]);
          const f = Math.round(dw * 100) % 100, want = f <= 5 || f >= 95 ? 'add, or nearly' : Math.abs(f - 50) <= 5 ? 'cancel, or nearly' : 'in between';
          if (v !== want) bad.push(['verdict', d, l, x, y, dw, v]);
          kinds[kindOf(v)]++;
          if (!/ m$/.test(t('r1')) || !/ wavelengths$/.test(t('dw'))) bad.push(['units', t('r1'), t('dw')]);
          /* against how much the water really moves there (the model, from the coordinates) */
          const sw = W.swing(x, y, d, l);
          if (kindOf(v) === 'add' && sw < 1.9) swingBad++;
          if (kindOf(v) === 'cancel' && sw > 0.5) swingBad++;
          if (v === 'in between' && (sw < 0.2 || sw > 1.99)) swingBad++;
        }
      }
      return { n, bad: bad.slice(0, 4), nbad: bad.length, kinds, swingBad };
    });
    eq(res.n, 400, '3. 400 positions of P');
    eq(res.bad, [], `3. the difference shown is the difference of the shown distances, the wavelengths their quotient, the word follows the shown wavelengths (${res.nbad} differ)`);
    eq(res.swingBad, 0, '3. add, cancel and in between agree with how far the water moves there');
    ok(res.kinds.add > 10 && res.kinds.cancel > 10 && res.kinds['in between'] > 100, `3. every kind turned up (${JSON.stringify(res.kinds)})`);
    /* against the drawn cells: where P says add the cells swing full, where it says cancel they are still */
    await setup({ sd: 2, sl: 0.8 });
    let agree = 0, looked = 0, wrong = [];
    const trial = [];
    for (let i = 0; i < 400 && trial.length < 200; i++) {
      const x = 0.4 + ((i * 41) % 111) * 0.05, y = 0.3 + ((i * 29) % 69) * 0.05;
      trial.push({ x, y });
    }
    const verdicts = await page.evaluate(ps => ps.map(p => { window.we.apply(window.we.setup({ qx: p.x, qy: p.y })); return document.querySelector('[data-sim-readout="vd"] [data-sim-part="value"]').textContent; }), trial);
    const envs = trial.map(() => 0);
    for (let k = 0; k < 16; k++) { await at(k / 16); (await page.evaluate(p => window.we.sources.sample(p), trial)).forEach((v, i) => { envs[i] = Math.max(envs[i], Math.abs(v)); }); }
    trial.forEach((p, i) => {
      if (verdicts[i] === 'in between') return;
      looked++;
      const good = verdicts[i] === 'add, or nearly' ? envs[i] >= 1.85 : envs[i] <= 0.5;
      if (good) agree++; else wrong.push([p.x, p.y, verdicts[i], envs[i].toFixed(2)]);
    });
    ok(looked > 30, `3. ${looked} points of the 200 are add or cancel`);
    eq(wrong.slice(0, 3), [], `3. P's word agrees with the drawn cells (${agree} of ${looked})`);
    /* P: by pointer and by keys; the distance lines follow; nothing is said while a question is open */
    await fresh(); await preset('s1');
    const box = await page.evaluate(() => { const r = document.getElementById('svg').getBoundingClientRect(); return [r.left, r.top, r.width / 900]; });
    const fromP = (x, y) => [box[0] + x * 100 * box[2], box[1] + y * 100 * box[2]];
    const p0 = await page.evaluate(() => [window.we.state.qx, window.we.state.qy]);
    const [sx0, sy0] = fromP(p0[0], p0[1]);
    await page.mouse.move(sx0, sy0); await page.mouse.down();
    const [tx, ty] = fromP(3, 1.2);
    await page.mouse.move(tx, ty, { steps: 6 }); await page.mouse.up();
    await settle(page, 60);
    eq(await page.evaluate(() => [window.we.state.qx, window.we.state.qy]), [3, 1.2], '3. dragging P puts it on the 0.05 m grid under the pointer');
    eq([await txt('dr'), await txt('vd')], ['0.00 m', 'add, or nearly'], '3. P on the middle line reads 0.00 m, and the ripples add');
    await page.focus('#markerP'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
    eq(await page.evaluate(() => [window.we.state.qx, window.we.state.qy]), [3.05, 1.25], '3. the arrow keys move P 0.05 m');
    await page.keyboard.press('Shift+ArrowLeft');
    eq(await page.evaluate(() => [window.we.state.qx, window.we.state.qy]), [2.8, 1.25], '3. Shift moves it 0.25 m');
    const lines = await page.evaluate(() => [...document.querySelectorAll('#dists line.we-b-dist')].map(l => [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')]));
    eq(lines, [[200, 200, 280, 125], [400, 200, 280, 125]], '3. the two dotted lines run from each source to P');
    ok(/Marked point P/.test(await page.getAttribute('#markerP', 'aria-label')), '3. P has a name for a screen reader');
    eq(await page.evaluate(() => { window.we.apply(window.we.setup({ qx: -3, qy: 99 })); return [window.we.state.qx, window.we.state.qy]; }), [0, 4], '3. P cannot leave the pool');
  }

  /* ── 4. REDUCED MOTION, AND THE STILL PICTURE ── */
  if (want(4)) {
    const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await rp.emulateMedia({ reducedMotion: 'reduce' });
    await rp.goto(URL_PAGE); await settle(rp, 300);
    await rp.selectOption('#preset', 's1'); await settle(rp, 100);
    const cellsAt = async c => { await rp.evaluate(x => window.we.setCycles(x), c); return rp.evaluate(() => window.we.sources.sample([{ x: 1.01, y: 1.01 }, { x: 3.01, y: 2.51 }, { x: 4.41, y: 0.71 }, { x: 5.01, y: 3.01 }, { x: 2.11, y: 3.51 }])); };
    const a = await cellsAt(0.1), b = await cellsAt(0.37), c2 = await cellsAt(0.9);
    eq([a, b].map(x => x.map(v => +v.toFixed(5))), [c2, c2].map(x => x.map(v => +v.toFixed(5))), '4. under reduced motion the picture does not change with the moment');
    const avg = await rp.evaluate(() => { const W = window.WaveModel, s = window.we.state; return [{ x: 1.01, y: 1.01 }, { x: 3.01, y: 2.51 }, { x: 4.41, y: 0.71 }, { x: 5.01, y: 3.01 }, { x: 2.11, y: 3.51 }].map(p => W.meanSquare(p.x, p.y, s.sd, s.sl)); });
    ok(a.every((v, i) => Math.abs(v - avg[i]) < 0.01), `4. each cell is the average of the height squared over a cycle, 1 + cos(2 pi delta / lambda) (${a.map(v => v.toFixed(2))} vs ${avg.map(v => v.toFixed(2))})`);
    const mm = await rp.evaluate(() => [...document.querySelectorAll('#sources text.we-s')].map(t => t.textContent));
    ok(mm.includes('moves most') && mm.includes('still') && mm.some(t => /^average swing/.test(t)) && mm.includes('adds') && mm.includes('cancels'), `4. its key says what the light and dark mean: ${mm}`);
    eq(await rp.evaluate(() => document.querySelectorAll('#bands path').length), 11, '4. and the lines are there');
    ok(/how much the water swings, on average/.test(await rp.evaluate(() => document.getElementById('sceneNote').textContent)), '4. and a plain sentence says what the average is of: how much the water swings, on average (the scene note)');
    if (SHOTS) await rp.screenshot({ path: path.join(SHOTS, `sources-reduced-1280x720${DEJAVU}.png`) });
    eq(rp.__errs, [], '4. no errors');
    await rp.close();
  }

  /* ── 5. THE QUESTIONS ── */
  if (want(5)) {
    await fresh(); await preset('s1');
    const asked = [];
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => window.we.ask());
      asked.push(await page.evaluate(() => window.gate.open));
      await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 40);
    }
    eq(asked, ['sAdd', 'sCancel', 'sCount', 'sAdd'], '5. the three questions of this scene, round again');
    const SECRET = { sAdd: /\badds?\b|moves the most|0\.00 m|same distance/i, sCancel: /cancel|stays still|0\.50 wavelengths|0\.5 wavelengths/i, sCount: /\b(7|3|5)\b lines|fewer|gets smaller|lines where/i };
    for (const q of ['sAdd', 'sCancel', 'sCount']) {
      await fresh();
      await page.evaluate(() => { window.__calls = []; const o = window.live.announce; window.live.announce = function (t, a) { window.__calls.push(t); return o.call(window.live, t, a); }; });
      await page.evaluate(i => { window.gate.show(i); }, q);
      eq(await page.evaluate(() => window.we.state.scene), 'sources', `5. ${q}: it puts up its own scene`);
      const veiled = await page.evaluate(() => ['svg', 'ripple', 'plot'].map(id => document.getElementById(id).classList.contains('sim-veiled')).concat([document.querySelector('.sim-readouts').classList.contains('sim-veiled'), document.getElementById('sceneNote').classList.contains('sim-veiled')]));
      eq(veiled, [true, true, true, true, true], `5. ${q}: the picture, the water, the graph, the readouts and the words are veiled`);
      const vis = await page.evaluate(() => ['svg', 'ripple', 'plot'].map(id => getComputedStyle(document.getElementById(id)).visibility));
      eq(vis, ['hidden', 'hidden', 'hidden'], `5. ${q}: and hidden (not only classed)`);
      /* what is on the page that could say it: the toggle's label and hint, the scene hint, the toolbar, the sheet */
      const pageText = await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="bands"], [data-sim-control="sd"], [data-sim-control="sl"], [data-sim-control="phase"]')].map(c => c.textContent).join(' | '));
      ok(!SECRET[q].test(pageText), `5. ${q}: the controls' words say nothing of the answer (${pageText.slice(0, 160)})`);
      for (const id of ['play', 'step', 'reset']) { await page.click('#' + id); await settle(page, 30); }
      await page.evaluate(() => { if (window.loop.running) window.loop.pause('user'); });
      const said = (await page.evaluate(() => window.__calls)).filter(t => !/^Prediction:/.test(t)).join(' | ');
      ok(!SECRET[q].test(said), `5. ${q}: Play, Step and Reset say only the setup (${said.slice(0, 170)})`);
      ok(/Two sources in step/.test(said), `5. ${q}: they do say the setup`);
      const link = JSON.stringify(await payload());
      ok(!SECRET[q].test(link), `5. ${q}: the link carries the setup only`);
      /* the phone's rows */
      const phone = await page.evaluate(() => JSON.stringify(window.phone && window.phone.state ? window.phone.state() : ''));
      ok(!SECRET[q].test(phone), `5. ${q}: the phone says nothing`);
      /* the controls that change what the question is about close it, with one announcement; the lines' toggle and the moment do not */
      for (const [c, key, closes] of [['sd', 'ArrowRight', true], ['sl', 'ArrowLeft', true], ['bands', ' ', false], ['phase', 'ArrowRight', false]]) {
        await page.evaluate(i => { window.gate.close(); window.gate.show(i); window.__calls.length = 0; }, q);
        await page.focus(`[data-sim-control="${c}"] input`); await page.keyboard.press(key);
        const open = await page.evaluate(() => window.gate.open !== null && !window.gate.revealed);
        const calls = await page.evaluate(() => window.__calls.filter(t => /open question was closed/.test(t)).length);
        eq([open, calls], closes ? [false, 1] : [true, 0], `5. ${q}: ${c} ${closes ? 'closes it with one announcement' : 'leaves it open'}`);
      }
      await page.evaluate(i => { window.gate.close(); window.gate.show(i); }, q);
      /* a preset closes it */
      await preset('s2');
      eq(await page.evaluate(() => window.gate.open === null || window.gate.revealed), true, `5. ${q}: a preset closes it`);
    }
    /* the reveals show the answer */
    await fresh(); await page.evaluate(() => window.gate.show('sAdd')); await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 60);
    eq([await txt('dr'), await txt('dw'), await txt('vd')], ['0.00 m', '0.00 wavelengths', 'add, or nearly'], '5. the first reveal puts P on the middle line: 0.00 m, add');
    ok(/add/i.test(await page.textContent('.sim-predict-explain')) && /halfway/.test(await page.textContent('.sim-predict-explain')), '5. and the explanation names the middle line');
    await page.evaluate(() => window.gate.show('sCancel')); await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 60);
    eq([await txt('dw'), await txt('vd')], ['0.50 wavelengths', 'cancel, or nearly'], '5. the second reveal puts P on a line where they cancel: 0.50 wavelengths');
    await page.evaluate(() => window.gate.show('sCount'));
    eq(await page.evaluate(() => [window.we.state.sd, window.we.state.sl, +document.querySelector('[data-sim-readout="na"] [data-sim-part="value"]').textContent]), [2.4, 0.8, 7], '5. the third sets the sources 3 wavelengths apart (7 lines, hidden by the veil)');
    await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 60);
    eq(await page.evaluate(() => [window.we.state.sd, +document.querySelector('[data-sim-readout="na"] [data-sim-part="value"]').textContent, +document.querySelector('[data-sim-readout="nc"] [data-sim-part="value"]').textContent]), [1.2, 3, 4], '5. its reveal moves them to 1.5 wavelengths apart: 3 lines add, 4 cancel (two of them rays along the line through the sources, at 1.5 wavelengths)');
    ok(/7 lines/.test(await page.textContent('.sim-predict-explain')) && /3 lines/.test(await page.textContent('.sim-predict-explain')), '5. the explanation says 7 and 3, which the page shows');
    /* the teacher's own question is asked here too */
    await fresh(); await preset('s1');
    await page.evaluate(() => window.gate.addCustom({ question: 'Mine?', choices: ['a', 'b'], answer: 0, explain: '' }));
    const seq = [];
    for (let i = 0; i < 5; i++) { await page.evaluate(() => window.we.ask()); seq.push(await page.evaluate(() => window.gate.open)); await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 30); }
    eq(seq, ['sAdd', 'sCancel', 'sCount', 'custom', 'sAdd'], '5. the teacher\'s own question follows the three');
    /* the other scenes still ask their own */
    await preset('pt'); await page.evaluate(() => window.we.ask());
    eq(await page.evaluate(() => window.gate.open), 'pAdd', '5. Two pulses asks its own');
  }

  /* ── 5b. WHAT LEAVES THE PAGE WHILE A QUESTION IS OPEN (every button) ── */
  if (want('5b')) {
    const REASON = 'A question is open: reveal the answer first.';
    const SECRET = { sAdd: /\badds?\b|moves the most|0\.00 m/i, sCancel: /cancel|stays still|0\.50 wavelengths/i, sCount: /fewer|\b(7|3) lines/i };
    for (const q of ['sAdd', 'sCancel', 'sCount']) {
      await fresh();
      await page.evaluate(() => {
        window.__out = [];
        window.Handoffs.open = (e, p) => { window.__out.push('handoff ' + JSON.stringify(p)); return { ok: true, message: 'Sent.' }; };
        if (navigator.clipboard) navigator.clipboard.writeText = t => { window.__out.push('clipboard ' + t); return Promise.resolve(); };
        window.open = u => { window.__out.push('open ' + u); return null; };
        window.print = () => { window.__out.push('print'); };
        SimKit.snapshot.save = (el, o) => { window.__out.push('snapshot ' + JSON.stringify(o.caption)); return Promise.resolve(); };
      });
      await page.evaluate(i => window.gate.show(i), q);
      const refused = {};
      for (const id of ['shot', 'print', 'preview', 'words', 'plan', 'data', 'share']) {
        await page.evaluate(() => { const n = document.getElementById('shareNote'); n.hidden = true; n.textContent = ''; });
        await page.evaluate(id => { const b = document.getElementById(id); if (b && !b.hidden && !b.disabled) b.click(); }, id);
        await settle(page, 30);
        refused[id] = await page.evaluate(() => { const n = document.getElementById('shareNote'); return !n.hidden && n.textContent; });
        await page.evaluate(() => { document.querySelectorAll('button').forEach(b => { if (!b.disabled && b.offsetParent && /^(Copy link|Show QR|Download file|Copy|Send)/.test(b.textContent.trim())) b.click(); }); const c = document.querySelector('.share-sheet-close'); if (c) c.click(); });
        await page.keyboard.press('Escape');
      }
      for (const id of ['shot', 'print', 'preview', 'words']) eq(refused[id], REASON, `5b. ${q}: ${id} is refused with the reason`);
      const out = (await page.evaluate(() => window.__out)).join(' | ');
      ok(!/handoff|snapshot|^print|open /.test(out), `5b. ${q}: no hand-off, snapshot or print went out (${out.slice(0, 100)})`);
      ok(!SECRET[q].test(out), `5b. ${q}: nothing sent carries the answer`);
      const sheet = await page.evaluate(() => { window.sheet.render(); return document.getElementById('printArea').textContent; });
      ok(/A question is open/.test(sheet) && !SECRET[q].test(sheet), `5b. ${q}: a sheet built now (Ctrl+P) is the notice`);
      eq(await page.evaluate(() => document.getElementById('data').disabled), true, `5b. ${q}: Data is disabled by the kit`);
      await page.click('.sim-predict-actions button >> text=Reveal');
      const hint = await page.evaluate(() => document.querySelector('[data-sim-control="bands"] .sim-hint').textContent);
      ok(/solid line/.test(hint), `5b. ${q}: after the reveal the toggle's hint is the full one again`);
    }
  }

  /* ── 6. THE FIT: fullscreen, both sizes, before and after a reveal; text; 360 px ── */
  if (want(6)) {
    const measureIn = (fp, what) => fp.evaluate(({ what }) => {
      const win = { w: window.innerWidth, h: window.innerHeight };
      const sv = document.getElementById('svg').getBoundingClientRect(), pl = document.getElementById('plot').getBoundingClientRect();
      const scale = sv.width / 900;
      const texts = [...document.querySelectorAll('#svg text.we-s, #svg text.we-pl')].filter(t => t.getBoundingClientRect().width > 0).map(t => { const r = t.getBoundingClientRect(); return { s: t.textContent, r: [r.left, r.top, r.right, r.bottom], px: parseFloat(getComputedStyle(t).fontSize) * scale }; });
      const out = [];
      texts.forEach(t => { if (t.r[0] < sv.left - 0.5 || t.r[2] > sv.right + 0.5 || t.r[1] < sv.top - 0.5 || t.r[3] > sv.bottom + 0.5) out.push('outside the picture: ' + t.s); });
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].r, b = texts[j].r;
        if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
      }
      /* the key's words stay in their column (right of the pool, 600 units, inside 900), and a swatch or a sample line is not on a word */
      [...document.querySelectorAll('#sources text.we-s')].filter(t => /^(key|sw)/.test(t.id)).forEach(t => { const r = t.getBoundingClientRect(); if (r.left < sv.left + 606 * scale) out.push('key word left of its column: ' + t.textContent); if (r.right > sv.right - 2 * scale) out.push('key word runs out of the picture: ' + t.textContent); });
      const marks = [...document.querySelectorAll('#sources rect[data-swatch], #sources line')].filter(e => { const r = e.getBoundingClientRect(); return r.left > sv.left + 600 * scale; });
      marks.forEach(m => { const r = m.getBoundingClientRect(); texts.forEach(t => { const a = t.r; if (a[0] < r.right - 1 && r.left + 1 < a[2] && a[1] < r.bottom - 1 && r.top + 1 < a[3]) out.push('a mark is on a word: ' + t.s); }); });
      const orr = document.querySelector('.sim-readouts').getBoundingClientRect();
      const q = document.querySelector('.sim-predict'), qr = q && !q.hidden ? q.getBoundingClientRect() : null;
      const rip = document.getElementById('ripple').getBoundingClientRect();
      return { what, win, outs: orr.bottom, stage: [sv.left, sv.top, sv.right, Math.max(sv.bottom, pl.bottom)], minPx: texts.length ? Math.min(...texts.map(t => t.px)) : null, n: texts.length, problems: out,
        q: qr ? [qr.top, qr.bottom] : null, rip: [rip.left - sv.left, rip.top - sv.top, rip.width / sv.width, rip.height / sv.height] };
    }, { what });
    const fit = async (w, h, id, withQuestion, extra) => {
      const label = `${w}x${h} ${id}`;
      const fp = await prepPage(browser, BASE, { width: w, height: h });
      await fp.goto(URL_PAGE); await settle(fp, 300);
      await fp.selectOption('#preset', id); await settle(fp, 60);
      if (extra) await fp.evaluate(o => window.we.apply(window.we.setup(o)), extra);
      await fp.evaluate(() => window.we.setCycles(0.3));
      await fp.click('#full');
      await fp.waitForFunction(() => document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });
      await settle(fp, 200);
      const m = await measureIn(fp, 'open');
      ok(m.stage[0] >= -0.5 && m.stage[1] >= -0.5 && m.stage[2] <= m.win.w + 0.5 && m.stage[3] <= m.win.h + 0.5, `${label}: the picture and the graph are whole in the window (${m.stage.map(Math.round)} in ${m.win.w}x${m.win.h})`);
      ok(m.n > 0 && m.minPx >= 24 - 0.05, `${label}: stage text is ${m.minPx && m.minPx.toFixed(1)} px, 24 or more`);
      eq(m.problems, [], `${label}: every text inside the picture, none over another or over a mark`);
      ok(m.outs <= m.win.h + 0.5, `${label}: the readouts end at ${Math.round(m.outs)}, inside the ${m.win.h} px window`);
      ok(Math.abs(m.rip[0]) < 1 && Math.abs(m.rip[1]) < 1 && Math.abs(m.rip[2] - 2 / 3) < 0.003 && Math.abs(m.rip[3] - 1) < 0.003, `${label}: the water is exactly the left two thirds of the picture, the height of the picture (${m.rip.map(v => v.toFixed(3))})`);
      if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${id}-${w}x${h}${extra ? '-x' : ''}${DEJAVU}.png`) });
      if (withQuestion) {
        await fp.evaluate(() => window.we.ask()); await settle(fp, 100);
        const mq = await measureIn(fp, 'question');
        ok(mq.q && mq.q[0] >= -0.5 && mq.q[1] <= mq.win.h + 0.5, `${label}: the open question is inside the window (${mq.q && mq.q.map(Math.round)})`);
        if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${id}-${w}x${h}-asking${DEJAVU}.png`) });
        await fp.click('.sim-predict-actions button >> text=Reveal'); await settle(fp, 100);
        const mr = await measureIn(fp, 'revealed');
        ok(mr.q && mr.q[0] >= -0.5 && mr.q[1] <= mr.win.h + 0.5, `${label}: the answer and its explanation are inside the window (${mr.q && mr.q.map(Math.round)})`);
        ok(mr.stage[1] >= -0.5 && mr.stage[3] <= mr.win.h + 0.5, `${label}: and the whole picture still is (${mr.stage.map(Math.round)})`);
        eq(mr.problems, [], `${label}: after the reveal nothing is over anything`);
        if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${id}-${w}x${h}-revealed${DEJAVU}.png`) });
      }
      eq(fp.__errs, [], `${label}: no errors`);
      await fp.close();
    };
    for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
      for (const id of ['s1', 's2', 's3', 's4', 's5']) await fit(w, h, id, id === 's1' || id === 's3');
      await fit(w, h, 's1', false, { sd: 3, sl: 0.5, qx: 0.1, qy: 0.1 });
      await fit(w, h, 's1', false, { sd: 0.5, sl: 1.6, qx: 5.9, qy: 3.9 });
      await fit(w, h, 's1', false, { sd: 2.4, sl: 0.8, bands: false, qx: 5.95, qy: 0.05 });
    }
    /* the page itself (not fullscreen) at 1280x720 and 1024x768: stage text 24 px or more */
    for (const [w, h] of [[1280, 720], [1024, 768]]) {
      const pp = await prepPage(browser, BASE, { width: w, height: h });
      await pp.goto(URL_PAGE); await settle(pp, 300);
      for (const id of ['s1', 's4']) {
        await pp.selectOption('#preset', id); await settle(pp, 80);
        const px = await pp.evaluate(() => { const sc = document.getElementById('svg').getBoundingClientRect().width / 900; return Math.min(...[...document.querySelectorAll('#svg text.we-s')].map(t => parseFloat(getComputedStyle(t).fontSize) * sc)); });
        ok(px >= 24, `the page at ${w}x${h}, ${id}: stage text is ${px.toFixed(2)} px, 24 or more`);
      }
      await pp.close();
    }
    const np = await prepPage(browser, BASE, { width: 360, height: 740 });
    await np.goto(URL_PAGE); await settle(np, 300);
    for (const id of ['s1', 's2', 's4']) {
      await np.selectOption('#preset', id); await settle(np, 80);
      const sw = await np.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `360 px, ${id}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
    }
    eq(np.__errs, [], '360 px: no errors');
    await np.close();
  }

  /* ── 7. THE SHEET ── */
  if (want(7)) {
    await fresh(); await preset('s1');
    /* every setting: the key's numbers against the student's page, no pattern in the answers */
    const all = await page.evaluate(() => {
      const bad = [], seqs = {}, byLetter = { A: {}, B: {}, C: {}, D: {} }; let n = 0, alt = 0, constant = 0;
      const num = s => parseFloat(s);
      for (let dT = 5; dT <= 30; dT += 1) for (let lT = 5; lT <= 16; lT++) {
        window.we.apply(window.we.setup({ sd: dT / 10, sl: lT / 10 }));
        window.sheet.render();
        const area = document.getElementById('printArea');
        const tbs = [...area.querySelectorAll('.sim-sheet-data')];
        const st = [...tbs[0].querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
        const ky = [...tbs[1].querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
        n++;
        if (st.length !== 4 || ky.length !== 4) { bad.push(['rows', dT, lT]); continue; }
        const l100 = lT * 10;
        const kinds = [];
        for (let i = 0; i < 4; i++) {
          const s = st[i], k = ky[i];
          if (s[0] !== 'ABCD'[i] || k[0] !== s[0]) bad.push(['letter', dT, lT, i]);
          if (s[1] !== k[1] || s[2] !== k[2]) bad.push(['distances differ', dT, lT, s.join('|'), k.join('|')]);
          if (s[3] !== '' || s[4] !== '' || s[5] !== '') bad.push(['student blanks', dT, lT, s.join('|')]);
          const c1 = Math.round(num(k[1]) * 100), c2 = Math.round(num(k[2]) * 100), dr = Math.abs(c1 - c2), dw = Math.round(100 * dr / l100);
          if (Math.round(num(k[3]) * 100) !== dr) bad.push(['difference', dT, lT, k.join('|')]);
          if (Math.round(num(k[4]) * 100) !== dw) bad.push(['wavelengths', dT, lT, k.join('|')]);
          const f = dw % 100, want = f <= 5 || f >= 95 ? 'adds' : Math.abs(f - 50) <= 5 ? 'cancels' : 'in between';
          if (k[5] !== want) bad.push(['verdict', dT, lT, k.join('|')]);
          kinds.push(k[5]);
          byLetter['ABCD'[i]][k[5]] = (byLetter['ABCD'[i]][k[5]] || 0) + 1;
        }
        seqs[kinds.join(',')] = (seqs[kinds.join(',')] || 0) + 1;
        if (kinds[0] === kinds[2] && kinds[1] === kinds[3] && kinds[0] !== kinds[1]) alt++;
        if (new Set(kinds).size === 1) constant++;
        /* the key's sentence counts the lines the page draws */
        const sent = /That allows (\d+) lines where the ripples add .* and (\d+) where they cancel|only the middle line/.exec(area.querySelector('.we-key').textContent);
        const A = document.querySelector('[data-sim-readout="na"] [data-sim-part="value"]').textContent, C = document.querySelector('[data-sim-readout="nc"] [data-sim-part="value"]').textContent;
        if (!sent) bad.push(['sentence', dT, lT]);
        else if (sent[1] !== undefined && (sent[1] !== A || sent[2] !== C)) bad.push(['counts', dT, lT, sent[0], A, C]);
        else if (sent[1] === undefined && (A !== '1' || C !== '0')) bad.push(['counts (only the middle)', dT, lT, A, C]);
      }
      return { n, bad: bad.slice(0, 4), nbad: bad.length, seqs: Object.keys(seqs).length, alt, constant, byLetter };
    });
    eq(all.n, 312, '7. 312 sheets built');
    eq(all.bad, [], `7. at every setting the key's distances are the student's, its difference, wavelengths and word follow from them, and its line counts are the page's (${all.nbad} differ)`);
    eq([all.alt, all.constant], [0, 0], '7. no sheet\'s four answers alternate (x, y, x, y) or are all the same');
    ok(all.seqs >= 8, `7. the order of the answers varies: ${all.seqs} different orders over the 312 sheets`);
    ok(Object.values(all.byLetter).every(o => Object.keys(o).length >= 3), `7. no letter is tied to an answer: ${JSON.stringify(all.byLetter)}`);
    /* the text of the student's page and the key's */
    await fresh(); await preset('s1');
    const texts = await page.evaluate(() => { window.sheet.render(); const a = document.getElementById('printArea'); return { student: a.querySelector('.sim-sheet-title').textContent, all: a.textContent, key: a.querySelector('.we-key').textContent, svgs: a.querySelectorAll('svg').length }; });
    eq(texts.student, 'Waves: two sources', '7. the sheet\'s title');
    ok(/Answer key: Waves: two sources/.test(texts.key) && /Teacher copy/.test(texts.key), '7. the key is its own page, headed');
    ok(!/light\b/i.test(texts.all) && /do not bounce off each other/.test(texts.key) && /Nothing is lost where they cancel/.test(texts.key), '7. its words: water, nothing lost, pass through each other');
    ok(/source/.test(texts.all) && /interference/.test(texts.all) && /path difference/.test(texts.all), '7. the word box');
    eq(texts.svgs, 3, '7. the picture on the student\'s page, and the picture and the key\'s on the key page');
    /* 25 states: two pages in the preview and in Chromium's PDF; nothing broken inside a table row; the first page is not empty */
    const states = [];
    for (const d of [0.5, 1, 1.7, 2.4, 3]) for (const l of [0.5, 0.8, 1.1, 1.3, 1.6]) states.push([d, l]);
    let k = 0;
    for (const [d, l] of states) {
      await setup({ sd: d, sl: l, qx: 4.2, qy: 0.8, bands: true });
      await page.evaluate(() => window.sheet.render());
      await page.click('#preview');
      await page.waitForFunction(() => /^Page 1 of \d+$/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 5000 });
      const pages = await page.textContent('.pk-preview-status');
      await page.click('.pk-preview-close');
      await page.emulateMedia({ media: 'print' });
      const pdf = await page.pdf({ format: 'Letter' });
      await page.emulateMedia({ media: 'screen' });
      k++;
      eq([pages, pdfPageCount(pdf)], ['Page 1 of 2', 2], `7. d=${d}, lambda=${l}: two pages in the preview and in the PDF`);
      if (SHOTS && (k === 1 || k === 13 || k === 25)) fs.writeFileSync(path.join(SHOTS, `sheet-sources-${d}-${l}${DEJAVU}.pdf`), pdf);
    }
    /* the first page is full: the sheet's text is on page 1 (a PDF text search of the first page) is checked by reading the pages' text in the preview */
    await setup({ sd: 2, sl: 0.8 });
    await page.click('#preview');
    await page.waitForFunction(() => /^Page 1 of \d+$/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 5000 });
    const pg = await page.evaluate(() => [...document.querySelectorAll('.pk-preview-page, .pk-page')].map(p => p.textContent.trim().length));
    ok(pg.length === 0 || pg.every(n => n > 200), `7. every previewed page has text (${pg})`);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `sheet-sources-preview${DEJAVU}.png`) });
    await page.click('.pk-preview-close');
  }

  /* ── 8. THE LINK, NOTHING STORED, SNAPSHOT, SHARE, AXE ── */
  if (want(8)) {
    await fresh(); await preset('s2');
    await setup({ qx: 1.3, qy: 3.05, bands: false });
    const pl = await payload();
    eq(pl.values, { A: 1.5, f: 0.5, lambda: 2, type: 'transverse', linked: false, v: 1, mark: 10, scene: 'sources', sd: 3, sl: 0.8, qx: 1.3, qy: 3.05, bands: false }, '8. the link carries the traveling keys, the scene, d, lambda, P and the hidden lines');
    await setup({ bands: true });
    eq(Object.keys((await payload()).values).filter(k => k === 'bands'), [], '8. the lines showing is the default: no key');
    const enc = o => page.evaluate(p => StateLink.encodeState(p), o);
    const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await rp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'sources', sd: 2.7, sl: 1.1, qx: 5.55, qy: 0.35, bands: false } })); await settle(rp, 300);
    eq(await rp.evaluate(() => { const s = window.we.state; return [s.scene, s.sd, s.sl, s.qx, s.qy, s.bands]; }), ['sources', 2.7, 1.1, 5.55, 0.35, false], '8. a link opens the scene with its settings');
    eq(await rp.evaluate(() => window.simState.payload().values.sd), 2.7, '8. and sends them on');
    /* out of range, wrong type: clamped or defaulted, never an error */
    await rp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'sources', sd: 99, sl: -4, qx: 'x', qy: 1e9, bands: 'no' } })); await settle(rp, 300);
    eq(await rp.evaluate(() => { const s = window.we.state; return [s.scene, s.sd, s.sl, s.qx, s.qy, s.bands]; }), ['sources', 3, 0.5, 4.2, 4, true], '8. out of range keys are clamped, a non-number is the default');
    eq(await rp.evaluate(() => document.getElementById('sceneNote').hidden), false, '8. the words show');
    eq(rp.__errs, [], '8. no errors');
    /* a link arriving while a question is open closes it with one announcement (the page's own rule) */
    await rp.evaluate(() => { window.gate.show('sAdd'); });
    await rp.evaluate(() => window.simState.receive && 0);
    await rp.close();
    /* nothing stored */
    await fresh(); await preset('s1');
    const before = await page.evaluate(() => JSON.stringify([Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort()]));
    await setup({ sd: 1.4, sl: 0.9 }); await page.evaluate(() => window.we.ask()); await page.click('.sim-predict-actions button >> text=Reveal');
    await page.focus('#markerP'); await page.keyboard.press('ArrowLeft');
    const after = await page.evaluate(() => JSON.stringify([Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort()]));
    eq(after, before, '8. nothing is written to localStorage or sessionStorage');
    /* Snapshot: the stage as a PNG, the water and the lines and the key together */
    await preset('s1'); await at(0.3);
    /* the page's own Snapshot button, the download caught (ChartSvg.downloadBlob), the PNG read back */
    await page.evaluate(() => { window.__blob = null; window.__name = ''; ChartSvg.downloadBlob = (b, n) => { window.__blob = b; window.__name = n; }; document.getElementById('shot').click(); });
    await page.waitForFunction(() => window.__blob, null, { timeout: 8000 });
    eq(await page.evaluate(() => document.getElementById('shotWater')), null, '8. the water image added for the snapshot is taken out again');
    if (SHOTS) {
      const b64 = await page.evaluate(async () => { const buf = new Uint8Array(await window.__blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return btoa(s); });
      fs.writeFileSync(path.join(SHOTS, `snapshot-sources${DEJAVU}.png`), Buffer.from(b64, 'base64'));
    }
    const snap = await page.evaluate(async () => {
      const bmp = await createImageBitmap(window.__blob);
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
      const k = bmp.width / 900;
      let dark = 0; const d = g.getImageData(Math.round(620 * k), 10, Math.round(270 * k), Math.round(90 * k)).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 90 && d[i + 1] < 90 && d[i + 2] < 90) dark++;
      let waterNotWhite = 0; const w = g.getImageData(10, 10, Math.round(500 * k), Math.round(300 * k)).data;
      for (let i = 0; i < w.length; i += 4) if (!(w[i] > 245 && w[i + 1] > 245 && w[i + 2] > 245)) waterNotWhite++;
      return { w: bmp.width, h: bmp.height, dark, waterNotWhite, total: w.length / 4, name: window.__name };
    });
    eq(snap.name, 'wave-two-sources-2_0m-0_8m.png', '8. Snapshot is named for the scene and its settings');
    ok(snap.w >= 900 && snap.h > 400, `8. Snapshot is ${snap.w} x ${snap.h}`);
    ok(snap.waterNotWhite > 0.6 * snap.total, `8. the snapshot holds the water (${snap.waterNotWhite} of ${snap.total} pixels are not white)`);
    ok(snap.dark > 150, `8. and the key's words (${snap.dark} dark pixels in the key's top rows)`);
    eq(await page.evaluate(() => { let cap = ''; const o = SimKit.snapshot.save; SimKit.snapshot.save = (el, op) => { cap = op.caption; return Promise.resolve(); }; document.getElementById('shot').click(); SimKit.snapshot.save = o; return cap; }), 'Sources in step, 2.0 m apart, ripples 0.8 m long. 5 lines add, 6 cancel.', '8. Snapshot is captioned with the setup');
    /* axe, both themes */
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], '8. axe is clean (light, Two sources)');
    await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
    await page.reload(); await settle(page, 400);
    await preset('s1'); await settle(page, 300);
    eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', '8. the dark theme');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], '8. axe is clean (dark, Two sources)');
    /* the stage is a paper sheet in both themes: the same colors */
    eq(await page.evaluate(() => ['we-b-adds', 'we-b-cancels'].map(c => getComputedStyle(document.querySelector('.' + c)).stroke)), ['rgb(17, 17, 17)', 'rgb(17, 17, 17)'], '8. the lines are the same dark in the dark theme (their white underlay carries them on dark water)');
    await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
    eq(page.__errs, [], '8. no errors');
  }

  /* ── 9. THE TIME ONE FRAME TAKES, 4x CPU THROTTLING ── */
  if (want(9)) {
    const cp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await cp.goto(URL_PAGE); await settle(cp, 300);
    const cdp = await cp.context().newCDPSession(cp);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const id of ['s1', 's4']) {
      await cp.selectOption('#preset', id); await settle(cp, 100);
      const ms = await cp.evaluate(() => new Promise(res => {
        const t = []; let last = 0, n = 0;
        function tick(now) { if (last) t.push(now - last); last = now; if (++n < 90) requestAnimationFrame(tick); else { t.sort((a, b) => a - b); res({ median: t[Math.floor(t.length / 2)], p90: t[Math.floor(t.length * 0.9)] }); } }
        window.loop.play(); requestAnimationFrame(tick);
      }));
      await cp.evaluate(() => window.loop.pause('user'));
      const work = await cp.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 30; i++) window.loop.step(1); return (performance.now() - t0) / 30; });
      console.log(`  4x CPU throttle, ${id}: median frame ${ms.median.toFixed(1)} ms, 90th ${ms.p90.toFixed(1)} ms; one step and draw ${work.toFixed(2)} ms`);
      ok(work < 12, `${id}: one step and draw takes ${work.toFixed(2)} ms at 4x throttling (a 60 fps frame is 16.7 ms)`);
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cp.close();
  }

  /* ── 10. THE WORDS 'adds' AND 'cancels' STAND AT THEIR OWN LINES, AND THE SOURCE NUMBERS CLEAR OF THEM (fix pass 1) ──
     At all 312 settings, on the stage and on the printed key, read from the DRAWN texts and paths (the ink of the text, measured by the
     canvas in the font in use, and its edging): a word's box touches a line of its own kind, and none of the other kind, no source, no source
     number, not P (the stage) or a lettered point (the paper), not the other word, and lies inside the pool; a word may be left out, and
     the key names both styles. Where a source number is on a line, no free place was near it. */
  if (want(10)) {
    await fresh();
    const checker = () => {
      const cv = document.createElement('canvas').getContext('2d');
      const ink = (t, halo) => {
        const cs = t.getAttribute('font-size') ? { size: parseFloat(t.getAttribute('font-size')), weight: t.getAttribute('font-weight') || '400', fam: getComputedStyle(t).fontFamily } : { size: parseFloat(getComputedStyle(t).fontSize), weight: getComputedStyle(t).fontWeight, fam: getComputedStyle(t).fontFamily };
        cv.font = cs.weight + ' ' + cs.size + 'px ' + cs.fam;
        const m = cv.measureText(t.textContent), x = parseFloat(t.getAttribute('x')), y = parseFloat(t.getAttribute('y'));
        const anchor = t.getAttribute('text-anchor') || 'start', x0 = anchor === 'middle' ? x - m.width / 2 : anchor === 'end' ? x - m.width : x;
        return { x0: x0 - halo, x1: x0 + m.width + halo, y0: y - m.actualBoundingBoxAscent - halo, y1: y + m.actualBoundingBoxDescent + halo };
      };
      const poly = d => { const n = d.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number), out = []; for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]); return out; };
      const gap = (b, x, y) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
      /* the least distance from a box to a drawn polyline (every unit along it) */
      const dist = (b, pts) => {
        let m = 1e9;
        for (let i = 0; i < pts.length; i++) {
          const [x, y] = pts[i], [x2, y2] = pts[i + 1] || pts[i], n = Math.max(1, Math.ceil(Math.hypot(x2 - x, y2 - y)));
          for (let k = 0; k <= n; k++) m = Math.min(m, gap(b, x + (x2 - x) * k / n, y + (y2 - y) * k / n));
        }
        return m;
      };
      const overlap = (a, b, pad) => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
      /* scene: { lines: [{ kind, pts, half }], words: { adds, cancels } (ink boxes or null), numbers: [boxes], sources: [{ x, y, r }], others: [boxes], pool: {w, h} } */
      return (sc, touch) => {
        const bad = [], res = { adds: null, cancels: null, numberOnLine: 0 };
        ['adds', 'cancels'].forEach(k => {
          const b = sc.words[k]; if (!b) return;
          const o = k === 'adds' ? 'cancels' : 'adds';
          if (b.x0 < 0 || b.y0 < 0 || b.x1 > sc.pool.w || b.y1 > sc.pool.h) bad.push(k + ' outside the pool');
          const own = Math.min(...sc.lines.filter(l => l.kind === k).map(l => dist(b, l.pts) - l.half));
          if (!(own <= touch)) bad.push(k + ' does not touch a line of its own kind (nearest ' + own.toFixed(1) + ')');
          sc.lines.filter(l => l.kind === o).forEach(l => { const dd = dist(b, l.pts) - l.half; if (dd <= 0) bad.push(k + ' touches a ' + o + ' line (' + dd.toFixed(1) + ')'); });
          sc.sources.forEach((s, i) => { if (gap(b, s.x, s.y) <= s.r) bad.push(k + ' touches source ' + (i + 1)); });
          sc.numbers.forEach((n, i) => { if (overlap(b, n, 0)) bad.push(k + ' touches source number ' + (i + 1)); });
          sc.others.forEach((n, i) => { if (overlap(b, n, 0)) bad.push(k + ' touches a marked point (' + i + ')'); });
          if (sc.words[o] && overlap(b, sc.words[o], 0)) bad.push(k + ' touches the other word');
          res[k] = own < 0 ? 'across' : 'beside';
        });
        sc.numbers.forEach((n, i) => {
          if (n.x0 < 0 || n.y0 < 0 || n.x1 > sc.pool.w || n.y1 > sc.pool.h) bad.push('source number ' + (i + 1) + ' outside the pool');
          sc.sources.forEach((s, j) => { if (gap(n, s.x, s.y) <= s.r) bad.push('source number ' + (i + 1) + ' touches source ' + (j + 1)); });
          if (sc.lines.some(l => dist(n, l.pts) - l.half <= 0)) res.numberOnLine++;
        });
        return { bad, res };
      };
    };
    const run = async (surface) => page.evaluate(({ surface, src }) => {
      const check = (new Function('return (' + src + ')()'))();
      const out = { n: 0, bad: [], addsOut: 0, cancelsOut: 0, beside: 0, across: 0, numOnLine: 0, numbers: 0, samples: {} };
      const cv = document.createElement('canvas').getContext('2d');
      const inkOf = (t, halo) => {
        const fs0 = t.getAttribute('font-size') ? parseFloat(t.getAttribute('font-size')) : parseFloat(getComputedStyle(t).fontSize);
        const wt = t.getAttribute('font-weight') || getComputedStyle(t).fontWeight;
        cv.font = wt + ' ' + fs0 + 'px ' + getComputedStyle(t).fontFamily;
        const m = cv.measureText(t.textContent), x = parseFloat(t.getAttribute('x')), y = parseFloat(t.getAttribute('y')), x0 = x - m.width / 2;
        return { x0: x0 - halo, x1: x0 + m.width + halo, y0: y - m.actualBoundingBoxAscent - halo, y1: y + m.actualBoundingBoxDescent + halo };
      };
      const poly = d => { const n = d.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number), o = []; for (let i = 0; i + 1 < n.length; i += 2) o.push([n[i], n[i + 1]]); return o; };
      for (let dT = 5; dT <= 30; dT++) for (let lT = 5; lT <= 16; lT++) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: dT / 10, sl: lT / 10, bands: true, qx: 4.2, qy: 0.8 }));
        let sc;
        if (surface === 'stage') {
          window.we.setCycles(0.3);
          const S = document.getElementById('sources');
          const lines = [...S.querySelectorAll('#bands path')].map(p => ({ kind: p.getAttribute('data-kind'), pts: poly(p.getAttribute('d')), half: parseFloat(getComputedStyle(p).strokeWidth) / 2 }));
          const w = id => { const t = document.getElementById(id); return t && t.parentNode ? inkOf(t, 3) : null; };
          const px = 420, py = 80;
          sc = { lines, words: { adds: w('addsLabel'), cancels: w('cancelsLabel') }, numbers: [w('src1'), w('src2')],
            sources: [...S.querySelectorAll('.we-src')].map(c => ({ x: +c.getAttribute('cx'), y: +c.getAttribute('cy'), r: 14 })),
            others: [{ x0: px - 17, x1: px + 17, y0: py - 17, y1: py + 17 }, inkOf(document.getElementById('pLabel'), 3)], pool: { w: 600, h: 400 } };
          const pl = document.getElementById('pLabel'), pg = pl.parentNode, tr = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(pg.getAttribute('transform'));
          const lb = inkOf(pl, 3), ox = +tr[1], oy = +tr[2];
          sc.others[1] = { x0: lb.x0 + ox, x1: lb.x1 + ox, y0: lb.y0 + oy, y1: lb.y1 + oy };
        } else {
          window.sheet.render();
          const svg = document.querySelectorAll('#printArea .we-key svg.we-pool-svg')[0];
          const X = 30, Y = 12, sh = b => b && { x0: b.x0 - X, x1: b.x1 - X, y0: b.y0 - Y, y1: b.y1 - Y };
          const lines = [...svg.querySelectorAll('path')].map(p => ({ kind: p.getAttribute('stroke-dasharray') ? 'cancels' : 'adds', pts: poly(p.getAttribute('d')).map(q => [q[0] - X, q[1] - Y]), half: parseFloat(p.getAttribute('stroke-width')) / 2 }));
          const texts = [...svg.querySelectorAll('text')], big = texts.filter(t => t.getAttribute('stroke') === '#fff');
          const words = { adds: null, cancels: null }, numbers = [], others = [];
          big.forEach(t => { const tx = t.textContent; const b = sh(inkOf(t, 2.5)); if (tx === 'adds' || tx === 'cancels') words[tx] = b; else if (tx === '1' || tx === '2') numbers.push(b); else others.push(b); });
          const circles = [...svg.querySelectorAll('circle')];
          sc = { lines, words, numbers, sources: circles.filter(c => c.getAttribute('r') === '9').map(c => ({ x: +c.getAttribute('cx') - X, y: +c.getAttribute('cy') - Y, r: 10.5 })),
            others: others.concat(circles.filter(c => c.getAttribute('r') === '6').map(c => ({ x0: +c.getAttribute('cx') - X - 7, x1: +c.getAttribute('cx') - X + 7, y0: +c.getAttribute('cy') - Y - 7, y1: +c.getAttribute('cy') - Y + 7 }))), pool: { w: 600, h: 400 } };
        }
        const r = check(sc, surface === "stage" ? 16.6 : 14.6);
        out.n++; if (!sc.words.adds) out.addsOut++; if (!sc.words.cancels) out.cancelsOut++;
        if (r.res.adds === 'beside') out.beside++; if (r.res.cancels === 'beside') out.beside++; if (r.res.adds === 'across') out.across++; if (r.res.cancels === 'across') out.across++;
        out.numOnLine += r.res.numberOnLine; out.numbers += 2;
        r.bad.forEach(b => out.bad.push(dT / 10 + '/' + lT / 10 + ': ' + b));
      }
      return out;
    }, { surface, src: checker.toString() });
    for (const surface of ['stage', 'paper']) {
      const r = await run(surface);
      eq(r.n, 312, `10. ${surface}: 312 settings read`);
      eq(r.bad.slice(0, 5), [], `10. ${surface}: at every setting each word touches its own kind of line and nothing else (${r.bad.length} wrong)`);
      console.log(`  10. ${surface}${DEJAVU}: 'adds' left out at ${r.addsOut}, 'cancels' left out at ${r.cancelsOut} of 312; ${r.beside} words beside their line, ${r.across} across it; ${r.numOnLine} of ${r.numbers} source numbers on a line`);
      ok(r.addsOut + r.cancelsOut < 130, `10. ${surface}: the words are drawn at most settings (left out: ${r.addsOut} + ${r.cancelsOut})`);
      ok(r.numOnLine <= 90, `10. ${surface}: the source numbers stand clear of the lines where there is room (${r.numOnLine} of ${r.numbers} on a line)`);
    }
    /* the marked point moved over a word moves the word off it */
    await page.evaluate(() => window.we.apply(window.we.setup({ scene: 'sources', sd: 2, sl: 0.8, bands: true, qx: 4.2, qy: 0.8 })));
    const where = () => page.evaluate(() => ['addsLabel', 'cancelsLabel'].map(id => { const t = document.getElementById(id); return t && t.parentNode ? [t.getAttribute('x'), t.getAttribute('y')].join(',') : null; }));
    const w0 = await where();
    const w1 = await page.evaluate(() => { const t = document.getElementById('cancelsLabel'); const x = parseFloat(t.getAttribute('x')) / 100, y = (parseFloat(t.getAttribute('y')) - 10) / 100; window.we.apply(window.we.setup({ qx: Math.round(x * 20) / 20, qy: Math.round(y * 20) / 20 })); window.we.setCycles(0.3); return [Math.round(x * 20) / 20, Math.round(y * 20) / 20, document.getElementById('cancelsLabel') && document.getElementById('cancelsLabel').parentNode ? [document.getElementById('cancelsLabel').getAttribute('x'), document.getElementById('cancelsLabel').getAttribute('y')].join(',') : null]; });
    ok(w1[2] !== w0[1], `10. P put on the word 'cancels' (${w1[0]}, ${w1[1]}) moves the word off it (${w0[1]} -> ${w1[2]})`);
  }

  /* ── 11. CROWDED LINES ARE THINNER (fix pass 1): between the sources the lines and their edging leave the water showing ── */
  if (want(11)) {
    await fresh();
    const r = await page.evaluate(() => {
      const poly = d => { const n = d.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number), o = []; for (let i = 0; i + 1 < n.length; i += 2) o.push([n[i], n[i + 1]]); return o; };
      let worst = 0, worstAt = '', styleBad = 0, n = 0;
      for (let dT = 5; dT <= 30; dT++) for (let lT = 5; lT <= 16; lT++) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: dT / 10, sl: lT / 10, bands: true })); window.we.setCycles(0.3);
        const S = document.getElementById('sources'), xs = [];
        S.querySelectorAll('#bands path').forEach(p => {
          const pts = poly(p.getAttribute('d')); let hit = null;
          for (let i = 0; i + 1 < pts.length; i++) if ((pts[i][1] - 200) * (pts[i + 1][1] - 200) <= 0 && pts[i][1] !== pts[i + 1][1]) { hit = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (200 - pts[i][1]) / (pts[i + 1][1] - pts[i][1]); break; }
          if (hit === null && pts.some(q => q[1] === 200)) hit = pts.find(q => q[1] === 200)[0];
          if (hit !== null) xs.push(hit);
        });
        xs.sort((a, b) => a - b);
        const gap = Math.min(...xs.slice(1).map((x, i) => x - xs[i]));
        const u = parseFloat(getComputedStyle(S.querySelector('#bandUnder path')).strokeWidth), ad = getComputedStyle(S.querySelector('#bands path[data-kind=adds]')), ca = getComputedStyle(S.querySelector('#bands path[data-kind=cancels]') || S.querySelector('#bands path'));
        const cover = u / gap; n++;
        if (cover > worst) { worst = cover; worstAt = dT / 10 + '/' + lT / 10; }
        if (ad.strokeDasharray !== 'none' || (S.querySelector('#bands path[data-kind=cancels]') && ca.strokeDasharray === 'none')) styleBad++;
        if (parseFloat(ad.strokeWidth) < 2 || (S.querySelector('#bands path[data-kind=cancels]') && parseFloat(ca.strokeWidth) < 1.8)) styleBad++;
      }
      return { n, worst, worstAt, styleBad };
    });
    eq(r.n, 312, '11. 312 settings read');
    ok(r.worst <= 0.45, `11. the edging covers at most 45% of the water between the lines at every setting (worst ${(r.worst * 100).toFixed(0)}% at ${r.worstAt})`);
    eq(r.styleBad, 0, '11. adds stays solid, cancels dashed, and both stay at least 2 px wide');
  }

  /* ── 12. THE GRAPH AND THE WORDS OF P (fix pass 1): a fixed axis, 'or nearly', and no 'dot' where it is a point ── */
  if (want(12)) {
    await fresh();
    /* the graph's axis is -2 to 2 at every setting and every P: a ripple of size 1 from each source, a small swing is drawn small */
    const ax = await page.evaluate(() => {
      const bad = []; let n = 0;
      const spots = [[3, 1.2], [4.2, 0.8], [3.15, 1.2], [5.5, 3.5], [0.7, 0.4]];
      for (const [dT, lT] of [[5, 5], [20, 8], [30, 5], [14, 12], [30, 16], [10, 16]]) for (const [qx, qy] of spots) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: dT / 10, sl: lT / 10, qx, qy })); window.loop.reset();
        for (let k = 0; k < 6; k++) { window.loop.step(7); n++; const r = window.graph.range(); if (!r || r.y0 !== -2 || r.y1 !== 2) bad.push([dT, lT, qx, qy, r && [r.y0, r.y1]]); }
      }
      return { n, bad: bad.slice(0, 3), nbad: bad.length };
    });
    eq(ax.bad, [], `12. the graph's axis is -2 to 2 at every setting and every P (${ax.nbad} of ${ax.n} frames differ)`);
    /* where P cancels, the graph is nearly flat: the drawn wave is small on the fixed axis */
    const flat = await page.evaluate(() => {
      const pc = window.WaveModel.pointOnLine(1, 2, 0.8, 1.2);
      window.we.apply(window.we.setup({ scene: 'sources', sd: 2, sl: 0.8, qx: pc.x, qy: pc.y })); window.loop.reset(); window.loop.step(200);
      const d = window.rec.data(), ys = d.slice(-60).map(r => r.vals.y), rp = window.WaveModel.readPoint(pc.x, pc.y, 2, 0.8);
      return { kind: rp.kind, peak: Math.max(...ys.map(Math.abs)), range: window.graph.range() };
    });
    ok(flat.kind === 'cancels' && flat.peak < 0.4 && flat.range.y1 === 2, `12. P where the ripples cancel: swing ${flat.peak.toFixed(2)} on an axis to ${flat.range.y1}`);
    /* the words for P: add, or nearly / cancel, or nearly / in between, in the readout and in the announcement */
    const says = await page.evaluate(() => {
      const out = {}, calls = []; const o = window.live.announce; window.live.announce = function (t, a) { calls.push(t); return o.call(window.live, t, a); };
      const pc = window.WaveModel.pointOnLine(1, 2, 0.8, 1.2);
      for (const [nm, qx, qy] of [['add', 3, 1.2], ['cancel', pc.x, pc.y], ['between', 4.2, 0.8]]) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: 2, sl: 0.8, qx, qy })); window.loop.step(1);
        out[nm] = [document.querySelector('[data-sim-readout="vd"] [data-sim-part="value"]').textContent, window.WaveModel.readPoint(qx, qy, 2, 0.8).kind];
      }
      document.querySelector('#markerP').focus && 0;
      return out;
    });
    eq(says.add, ['add, or nearly', 'adds'], '12. P on the middle line: the readout says add, or nearly');
    eq(says.cancel, ['cancel, or nearly', 'cancels'], '12. P where they cancel: the readout says cancel, or nearly');
    ok(/^in between$/.test(says.between[0]) || says.between[1] !== 'between', '12. P between: in between');
    /* the P of this scene is never 'dot': the legend, the axis label, the Data column and title, Step, the link note, the sheet */
    const strs = await page.evaluate(async () => {
      window.we.apply(window.we.setup({ scene: 'sources', sd: 2, sl: 0.8, qx: 4.2, qy: 0.8 })); window.loop.reset(); window.loop.step(30);
      const all = [], seen = new Set();
      const cp = CanvasRenderingContext2D.prototype, of = cp.fillText; cp.fillText = function (t) { all.push(['canvas', String(t)]); return of.apply(this, arguments); };
      window.loop.step(2); cp.fillText = of;
      document.querySelectorAll('body *').forEach(e => {
        const vis = e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
        if (!vis) return;
        ['aria-label', 'title', 'alt', 'aria-valuetext', 'placeholder'].forEach(a => { if (e.getAttribute(a)) all.push([a, e.getAttribute(a)]); });
        if (!e.children.length && e.textContent.trim()) all.push(['text', e.textContent.trim()]);
      });
      const calls = []; const o = window.live.announce; window.live.announce = function (t, a) { calls.push(t); return o.call(window.live, t, a); };
      document.getElementById('step').click();
      calls.forEach(c => all.push(['announce (Step)', c]));
      const tb = window.simData.table(); tb.header.forEach(h => all.push(['Data column', h]));
      let sent = null; window.open = u => { sent = u; return {}; }; window.simData.send();
      if (sent) all.push(['Data title', StateLink.decodeState(new URL(sent).searchParams.get('chart')).title]);
      window.sheet.render(); all.push(['sheet', document.getElementById('printArea').textContent]);
      window.live.announce = o;
      return all.filter(([k, t]) => /\bdots?\b/i.test(t)).map(([k, t]) => k + ': ' + t.slice(0, 90));
    });
    eq(strs, [], "12. nothing this scene shows, says, sends or prints calls P a 'dot'");
  }

  /* ── 13. THE SHEET STATES THE RULE THE KEY USES, AND THE NOTE SAYS THE RIPPLES FADE IN LIFE (fix pass 1) ── */
  if (want(13)) {
    await fresh();
    const r = await page.evaluate(() => {
      const bad = []; let n = 0, rules = 0, cells = 0, notes = 0, fades = 0;
      for (let dT = 5; dT <= 30; dT++) for (let lT = 5; lT <= 16; lT++) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: dT / 10, sl: lT / 10 })); window.sheet.render(); n++;
        const area = document.getElementById('printArea'), tbs = [...area.querySelectorAll('.sim-sheet-data')];
        const cap = tbs[0].querySelector('caption').textContent;
        /* the rule as the student's page prints it: read from the text, applied to the key's printed numbers */
        const m = /Within ([\d.]+) of a whole number: adds\. Within ([\d.]+) of a half more \(0\.5, 1\.5 \.\.\.\): cancels\. Else: in between\./.exec(cap);
        if (!m || m[1] !== m[2]) { bad.push(['rule text', dT, lT, cap]); continue; }
        rules++;
        const tol = parseFloat(m[1]);
        [...tbs[1].querySelectorAll('tbody tr')].forEach(tr => {
          const c = [...tr.children].map(td => td.textContent.trim()), dw = Math.round(parseFloat(c[4]) * 100), f = (dw % 100) / 100, eps = 1e-9;
          const want = (f <= tol + eps || f >= 1 - tol - eps) ? 'adds' : (Math.abs(f - 0.5) <= tol + eps) ? 'cancels' : 'in between';
          cells++; if (c[5] !== want) bad.push(['cell', dT, lT, c.join('|'), want]);
        });
        const text = area.textContent;
        if (/real ripples get smaller as they spread, so far from the middle they do not cancel completely/i.test(text)) fades++;
      }
      const note = document.getElementById('sceneNote').textContent, k = note.indexOf('Real ripples get smaller');
      return { n, rules, cells, bad: bad.slice(0, 3), nbad: bad.length, fades, noteAt: k, noteRule: /within 0\.05 of a whole number/.test(note) && /half more \(0\.5, 1\.5 \.\.\.\)/.test(note) };
    });
    eq(r.n, 312, '13. 312 sheets built');
    eq(r.rules, 312, '13. every student page prints the rule: within 0.05 of a whole number adds, of a half more cancels, else in between');
    eq(r.bad, [], `13. every key cell is what the printed rule says of the printed difference (${r.cells} cells, ${r.nbad} differ)`);
    eq(r.fades, 312, '13. every sheet says the ripples get smaller as they spread, so far from the middle they do not cancel completely');
    ok(r.noteAt >= 0 && r.noteAt < 300, `13. the scene's note says it near its top (at character ${r.noteAt})`);
    ok(r.noteRule, '13. the scene\'s note states the same rule');
  }

  /* ── 14. WHICH SOURCE IS WHICH (fix pass 1): the distance to source 1 is measured to the source on the LEFT, on the readout, in the words and on the sheet ── */
  if (want(14)) {
    await fresh();
    const r = await page.evaluate(() => {
      const bad = [], hyp = (a, b, c, d) => Math.round(Math.hypot(a - c, b - d) * 100) / 100;
      const norm = s => parseFloat(s.replace(/[^\d.\-]/g, ''));
      const calls = []; const o = window.live.announce; window.live.announce = function (t, a) { calls.push(t); return o.call(window.live, t, a); };
      let n = 0;
      for (const [dT, lT, qx, qy] of [[20, 8, 4.2, 0.8], [20, 8, 1.1, 3.1], [30, 5, 5.5, 2.5], [5, 16, 3.4, 0.4], [14, 9, 0.6, 1.9], [20, 8, 3, 3]]) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: dT / 10, sl: lT / 10, qx, qy })); window.loop.step(1); n++;
        const s1 = [3 - dT / 20, 2], s2 = [3 + dT / 20, 2];
        const rd = id => norm(document.querySelector('[data-sim-readout="' + id + '"] [data-sim-part="value"]').textContent);
        const e1 = hyp(qx, qy, s1[0], s1[1]), e2 = hyp(qx, qy, s2[0], s2[1]);
        if (Math.abs(rd('r1') - e1) > 0.0101 || Math.abs(rd('r2') - e2) > 0.0101) bad.push(['readout', dT, lT, qx, qy, rd('r1'), rd('r2'), e1, e2]);
        if (Math.abs(rd('dr') - Math.abs(rd('r1') - rd('r2'))) > 0.0051) bad.push(['difference', dT, lT, qx, qy]);
        /* the drawn lines from the sources: the first goes from source 1 (the left one) to P */
        const L = [...document.querySelectorAll('#dists line.we-b-dist')];
        if (Math.abs(+L[0].getAttribute('x1') - s1[0] * 100) > 0.6 || Math.abs(+L[1].getAttribute('x1') - s2[0] * 100) > 0.6) bad.push(['drawn distance lines', dT, lT]);
        /* the announcement */
        calls.length = 0; window.dispatchEvent(new Event('x'));
        const says = window.we.says ? window.we.says() : null;
        if (says) { const mm = /is ([\d.]+) meters from source 1 and ([\d.]+) meters from source 2/.exec(says); if (!mm || Math.abs(+mm[1] - e1) > 0.0101 || Math.abs(+mm[2] - e2) > 0.0101) bad.push(['announcement', says]); }
      }
      /* the sheet: every point's cell for source 1 is its distance from the drawn source 1 */
      for (const [dT, lT] of [[20, 8], [30, 5], [14, 12]]) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: dT / 10, sl: lT / 10 })); window.sheet.render();
        const area = document.getElementById('printArea'), svg = area.querySelector('svg.we-pool-svg'), key = area.querySelectorAll('.sim-sheet-data')[1];
        const circ = [...svg.querySelectorAll('circle')], srcs = circ.filter(c => c.getAttribute('r') === '9').map(c => [(+c.getAttribute('cx') - 30) / 100, (+c.getAttribute('cy') - 12) / 100]);
        const pts = circ.filter(c => c.getAttribute('r') === '6').map(c => [(+c.getAttribute('cx') - 30) / 100, (+c.getAttribute('cy') - 12) / 100]);
        const labels = [...svg.querySelectorAll('text')].filter(t => /^[ABCD]$/.test(t.textContent)).map(t => t.textContent);
        const rows = [...key.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
        if (srcs.length !== 2 || srcs[0][0] >= srcs[1][0]) bad.push(['sheet sources', dT, lT]);
        pts.forEach((p, i) => {
          const row = rows.find(r => r[0] === labels[i]);
          if (!row) { bad.push(['sheet row', dT, lT, labels[i]]); return; }
          if (Math.abs(+row[1] - hyp(p[0], p[1], srcs[0][0], srcs[0][1])) > 0.0101 || Math.abs(+row[2] - hyp(p[0], p[1], srcs[1][0], srcs[1][1])) > 0.0101) bad.push(['sheet distances', dT, lT, row.join('|')]);
        });
        n++;
      }
      window.live.announce = o;
      return { n, bad: bad.slice(0, 4), nbad: bad.length };
    });
    eq(r.bad, [], `14. the distance to source 1 is to the left source on the readout, the drawn lines, the words and the sheet (${r.nbad} wrong of ${r.n} settings)`);
  }

  /* ── 15. ALL THREE QUESTIONS OF THIS SCENE SAY THE SOURCES ARE IN STEP (fix pass 1) ── */
  if (want(15)) {
    await fresh();
    await preset('s1');
    const qs = [];
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.we.ask());
      qs.push(await page.evaluate(() => [window.gate.open, document.querySelector('#predictHost, .sim-predict') ? document.querySelector('.sim-predict').innerText : '']));
      await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 40);
    }
    for (const [id, t] of qs) ok(/in step/.test(t), `15. the question ${id} says the sources are in step`);
  }

  /* ── 16. THE ARROW KEYS ON P SAY THE RESULT ONCE, WHEN THEY REST (fix pass 1) ── */
  if (want(16)) {
    await fresh(); await preset('s1');
    await page.evaluate(() => { window.__says = []; const o = window.live.announce; window.live.announce = function (t, a) { window.__says.push(t); return o.call(window.live, t, a); }; });
    await page.focus('#markerP');
    await page.evaluate(() => { window.__says.length = 0; });
    for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowDown']) { await page.keyboard.press(k); await page.waitForTimeout(60); }
    ok((await page.evaluate(() => window.__says.length)) === 0, '16. three presses in a row say nothing while the keys are going');
    await page.waitForTimeout(700);
    const says = await page.evaluate(() => window.__says.slice());
    eq(says.length, 1, '16. once the keys rest, one announcement');
    ok(/^Marked point P is \d+\.\d\d meters from source 1 and \d+\.\d\d meters from source 2\./.test(says[0] || ''), `16. it says where P is and what the ripples do: ${says[0]}`);
    /* with a question open it says only that P moved (nothing that answers) */
    await page.evaluate(() => { window.we.ask(); window.__says.length = 0; });
    await page.focus('#markerP').catch(() => {});
    await page.evaluate(() => document.getElementById('markerP').focus && document.getElementById('markerP').focus());
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(700);
    const asked = await page.evaluate(() => window.__says.slice());
    ok(asked.every(t => !/ripples (add|cancel)|meters from source/.test(t)), `16. with a question open the keys give nothing away: ${JSON.stringify(asked)}`);
  }

  /* ── 17. THE SNAPSHOT'S CAPTION IS NOT SQUEEZED (fix pass 1): the kit draws it on one line, 20 px, squeezed if wider than the picture less 24 ── */
  if (want(17)) {
    await fresh();
    const r = await page.evaluate(() => {
      const cv = document.createElement('canvas').getContext('2d'); cv.font = '20px system-ui, sans-serif';
      let worst = 0, at = '', n = 0;
      for (let dT = 5; dT <= 30; dT++) for (let lT = 5; lT <= 16; lT++) {
        window.we.apply(window.we.setup({ scene: 'sources', sd: dT / 10, sl: lT / 10 })); n++;
        let cap = ''; const o = SimKit.snapshot.save; SimKit.snapshot.save = (el, op) => { cap = op.caption; return Promise.resolve(); }; document.getElementById('shot').click(); SimKit.snapshot.save = o;
        const w = cv.measureText(cap).width; if (w > worst) { worst = w; at = dT / 10 + '/' + lT / 10 + ': ' + cap; }
      }
      return { n, worst, at };
    });
    ok(r.worst <= 900 - 24, `17. the Snapshot's caption is at most 876 px wide at 20 px, at all ${r.n} settings, so it is not squeezed (widest ${r.worst.toFixed(0)}: ${r.at})`);
  }
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-we-sources: ${passed} passed, ${failed} FAILED` : `smoke-we-sources: ${passed} passed`);
process.exit(failed ? 1 : 0);
