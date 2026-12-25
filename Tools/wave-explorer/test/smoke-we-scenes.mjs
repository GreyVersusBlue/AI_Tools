// smoke-we-scenes.mjs — 114 Wave Explorer's new scenes in a real browser (wishlist WS17 part 1, AI-496):
// the Scene choice with Travelling (as it was), Two pulses and Wall (a pulse on a string fixed at both ends, and the
// harmonics 1 to 4 as standing waves).
//
//   node Tools/wave-explorer/test/smoke-we-scenes.mjs      (npm run test:we-scenes)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...      the same under DejaVu (GitHub's fonts)
//   SHOTS_DIR=<folder> node ...      also saves the screenshots (1920x1080 and 1280x720, deviceScaleFactor 1)
//
// What it holds. THE TRAVELLING WAVE IS AS IT WAS: its controls, rows, link keys, toolbar and step label; a link made
// before has no scene and opens as it did; an unknown scene opens as the travelling wave. TWO PULSES: the strong line
// is the sum of the two faint parts at every sample to the pixel (read from the drawn paths), the parts differ in line
// style (dash patterns), crest + crest is twice one crest, an equal crest and trough are flat for an instant and the
// words say nothing is lost, and after crossing each pulse is as before. WALL: the dots at both walls never move, a
// crest comes back a trough, harmonics 1 to 4 have n loops, n + 1 nodes (squares) and n antinodes (circles) in the
// right places, the nodes stay still at every moment, wavelength 2L/n, f = n times the first, f x wavelength = the speed
// of the page's own readouts. The questions: asked in their own scene, veiled (picture, graph, readouts, the scene's
// words), nothing said before the reveal, the reveal at the moment that shows the answer. Reduced motion: a still
// picture with faint moments, and step buttons. Fullscreen at 1280x720 and 1024x768: everything inside the window,
// stage text 24 px or more, no two texts overlapping, before and after a reveal; 360 px does not scroll sideways; axe,
// both themes; nothing stored; the link round trip; a per-frame time under 4x CPU throttling; the sheet's three variants,
// one page in the preview and in Chromium's PDF. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 11594;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/114-wave-explorer.html';
const SHOTS = process.env.SHOTS_DIR || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const DEJAVU = /dejavu/i.test(process.env.FONTCONFIG_FILE || '') ? '-dejavu' : '';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const MID = 225, PU = 31, WU = 50, SU = 20, SX0 = 70, SPXM = 125;   // the rest line, and the pixels a unit is in each scene

/* the y values (px, from the rest line) of a drawn path: "M70 205 L70.5 204.9 ..." */
const ysOf = d => d.replace(/^M/, '').split(' L').map(p => +p.split(' ')[1] - MID);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const visibleRows = () => page.evaluate(() => [...document.querySelectorAll('#panel [data-sim-readout]')].filter(r => !r.hidden).map(r => r.getAttribute('data-sim-readout')));
  const visibleCtrls = () => page.evaluate(() => [...document.querySelectorAll('#panel [data-sim-control]')].filter(c => !c.hidden).map(c => c.getAttribute('data-sim-control')));
  const payload = () => page.evaluate(() => window.simState.payload());
  const live = () => page.evaluate(() => document.querySelector('[role=status]').textContent);
  const attr = (sel, a) => page.getAttribute(sel, a);
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 60); };
  const moment = async f => { await page.evaluate(x => window.we.moment(x), f); await settle(page, 30); };
  const paths = () => page.evaluate(() => ['sum', 'part1', 'part2'].map(id => { const e = document.getElementById(id); return e ? e.getAttribute('d') : null; }));
  const dotsY = () => page.evaluate(() => [...document.querySelectorAll('#dots circle')].map(c => +c.getAttribute('cy') - 225));
  const scene = () => page.evaluate(() => window.we.state.scene);

  /* ── 1. THE TRAVELLING WAVE IS AS IT WAS ── */
  eq(await scene(), 'travelling', 'it opens on the travelling wave');
  eq(await visibleCtrls(), ['scene', 'A', 'f', 'lambda', 'linked', 'type', 'phase', 'tone'], 'the travelling wave\'s controls are the ones it had, after the new Scene choice');
  eq(await visibleRows(), ['lambda', 'f', 'T', 'v', 'A', 'E', 'pitch'], 'and its readout rows');
  eq(Object.keys(await payload().then(p => p.values)), ['A', 'f', 'lambda', 'type', 'linked', 'v', 'mark'], 'its link carries exactly the keys it always did (no scene)');
  eq(await page.textContent('#step'), 'Step 1/8 cycle', 'its Step button');
  eq(await page.evaluate(() => document.getElementById('plan').hidden), false, 'Plan an experiment is there');
  eq(await page.evaluate(() => document.getElementById('sceneNote').hidden), true, 'no scene words');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="scene"] [data-sim-part="option"], [data-sim-control="scene"] input')].length), 3, 'the Scene choice has three options');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="scene"] .sim-label, [data-sim-control="scene"] label')].map(l => l.textContent.trim()).filter(Boolean)), ['Scene', 'Traveling', 'Two pulses', 'Wall'], 'named Traveling, Two pulses, Wall');
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].slice(0, 6).map(o => o.value)), ['', 'gentle', 'big', 'fast', 'sound', 'medium'], 'the old presets come first, in their order');

  /* a link made before the scenes (no scene) opens as it did; an unknown scene is the travelling wave */
  const enc = o => page.evaluate(p => StateLink.encodeState(p), o);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { A: 2.5, f: 1.5, lambda: 1.2, type: 'longitudinal', linked: true, mark: 40 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.we.state; return [s.scene, s.A, s.f, s.lambda, s.type, s.linked, s.mark]; }), ['travelling', 2.5, 1.5, 1.2, 'longitudinal', true, 40], 'an old link opens as the travelling wave, as it was sent');
  await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { A: 1.5, scene: 'sideways', p1: 99, harm: 77 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.we.state.scene), 'travelling', 'an unknown scene opens as the travelling wave');
  eq(sp.__errs, [], 'no errors from either');
  /* new links: clamped, round trip */
  await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'pulses', p1: 99, p2: -99, parts: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.we.state; return [s.scene, s.p1, s.p2, s.parts]; }), ['pulses', 2.5, -2.5, false], 'a pulses link is clamped to the slider ends');
  await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'wall', wmode: 'standing', harm: 9, A: 2 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.we.state; return [s.scene, s.wmode, s.harm, s.A]; }), ['wall', 'standing', 4, 2], 'a wall link is clamped to harmonic 4');
  const back = await sp.evaluate(() => window.simState.payload().values);
  eq([back.scene, back.wmode, back.harm, back.A], ['wall', 'standing', 4, 2], 'and the link it makes says the same');
  ok(!('p1' in back) && !('w1' in back), 'a harmonic link carries no pulse sizes');
  await sp.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'wall', wmode: 'pulse', w1: -1.5 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.we.state; return [s.scene, s.wmode, s.w1]; }), ['wall', 'pulse', -1.5], 'a wall pulse link keeps the trough');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no errors from the new links');
  await sp.close();

  /* ── 2. TWO PULSES ── */
  await preset('pt');
  eq([await scene(), await attr('body', 'data-we-scene')], ['pulses', 'pulses'], 'the preset opens the scene');
  eq(await visibleCtrls(), ['scene', 'p1', 'p2', 'parts', 'phase'], 'two pulses: its controls');
  eq(await visibleRows(), ['v', 'm1', 'm2', 'ms'], 'two pulses: its rows');
  eq(await page.textContent('#step'), 'Step 0.8 s', 'the step is an eighth of the 6.4 s run');
  eq(await page.evaluate(() => document.getElementById('plan').hidden), true, 'no Plan an experiment here (its sliders are not these)');
  eq(await visibleRows().then(() => readout('v')), '1.50 m/s', 'the pulse speed');
  ok(/Pulse speed/.test(await page.textContent('[data-sim-readout="v"] dt')), 'labelled Pulse speed');
  const kinds = [];
  for (const [id, p1, p2] of [['pp', 2, 2], ['pt', 2, -2], ['pu', 2, -1]]) {
    await preset(id);
    eq(await page.evaluate(() => [window.we.state.p1, window.we.state.p2]), [p1, p2], 'preset ' + id + ' sets the two pulses');
    for (const f of [0, 0.1, 0.2, 0.25, 0.3, 0.35, 0.45, 0.6, 0.75, 0.9]) {
      await moment(f);
      const [sum, a, b] = (await paths()).map(ysOf);
      let worst = 0;
      for (let i = 0; i < sum.length; i++) worst = Math.max(worst, Math.abs(sum[i] - (a[i] + b[i])));
      if (!ok(worst <= 0.2, `${id} at ${f}: the strong line is the sum of the two faint parts at every sample to the pixel (worst ${worst.toFixed(2)} px)`)) break;
    }
    // the dots sit on the sum
    await moment(0.5);
    const [sum] = (await paths()).map(ysOf), dys = await dotsY();
    // path sampled every 0.02 m from -0.5: dot i (x = 0.1 i) is sample (0.1 i + 0.5) / 0.02
    ok(dys.every((y, i) => near(y, sum[Math.round((0.1 * i + 0.5) / 0.02)], 0.25)), id + ': every dot is on the strong line');
    kinds.push(id);
  }
  /* the meeting moment (0.5 of the 6.4 s run): twice one crest; flat; the words */
  await preset('pp'); await moment(0.5);
  let [sum] = (await paths()).map(ysOf);
  ok(near(Math.min(...sum), -4 * PU, 0.5), 'crest + crest: the string is twice one crest where they meet (' + Math.min(...sum).toFixed(1) + ' px, want ' + -4 * PU + ')');
  ok(/heights add/.test(await page.textContent('#ovl')), 'the words say the heights add where they overlap');
  await preset('pt'); await moment(0.5);
  [sum] = (await paths()).map(ysOf);
  ok(Math.max(...sum.map(Math.abs)) < 1, 'crest + equal trough: flat at the meeting moment (largest ' + Math.max(...sum.map(Math.abs)).toFixed(2) + ' px)');
  ok(/Flat for an instant\. Nothing is lost\./.test(await page.textContent('#ovl')), 'and the picture says nothing is lost');
  const parts = (await paths()).slice(1).map(ysOf);
  ok(Math.max(...parts[0].map(Math.abs)) > 25 && Math.max(...parts[1].map(Math.abs)) > 25, 'while the two parts are still drawn at full size');
  await moment(0.55);
  ok(!(await page.evaluate(() => !!document.getElementById('ovl') && /Flat/.test(document.getElementById('ovl').textContent))), 'a moment later it is not flat, and the words move on');
  /* after passing: each is as before */
  await preset('pu'); await moment(0.6875);   // 4.4 s: the left pulse at 4.8 m, the right pulse at 1.2 m
  const aft = (await paths()).map(ysOf);
  const idxOf = x => Math.round((x + 0.5) / 0.02);
  ok(near(aft[0][idxOf(4.8)], -2 * PU, 1) && near(aft[0][idxOf(1.2)], 1 * PU, 1), 'after they cross: 2 units up where the left pulse went, 1 unit down where the right pulse went (' + aft[0][idxOf(4.8)].toFixed(1) + ', ' + aft[0][idxOf(1.2)].toFixed(1) + ' px)');
  /* line styles: the parts differ from each other and from the sum by dash pattern, not only colour */
  const dash = await page.evaluate(() => ['sum', 'part1', 'part2'].map(id => { const c = getComputedStyle(document.getElementById(id)); return [c.strokeDasharray, c.strokeWidth, c.opacity]; }));
  ok(dash[0][0] === 'none' && dash[1][0] !== 'none' && dash[2][0] !== 'none' && dash[1][0] !== dash[2][0], 'line styles: the sum solid, the left pulse dashed, the right pulse dotted: ' + JSON.stringify(dash.map(d => d[0])));
  ok(+dash[1][2] < 1 && +dash[2][2] < 1 && parseFloat(dash[0][1]) > parseFloat(dash[1][1]) && parseFloat(dash[0][1]) > parseFloat(dash[2][1]), 'the parts are faint and thinner, the sum strong: ' + JSON.stringify(dash));
  /* the toggle turns the parts off */
  await page.uncheck('[data-sim-control="parts"] input');
  eq(await page.evaluate(() => [!!document.getElementById('part1'), !!document.getElementById('part2')]), [false, false], 'Show each part off: only the sum');
  await page.check('[data-sim-control="parts"] input');
  /* marked dot readouts: the sum is the two parts added */
  await preset('pu'); await moment(0.5);
  await page.focus('#marker'); await page.keyboard.press('End'); await page.keyboard.press('Home');
  await page.evaluate(() => { const st = window.we.state; window.we.apply(window.we.setup({ mark: 30 })); void st; });
  const num = async id => parseFloat((await readout(id)).replace('−', '-'));
  ok(near(await num('m1') + await num('m2'), await num('ms'), 0.011), 'the marked dot: left + right = sum in the readouts (' + await readout('m1') + ' + ' + await readout('m2') + ' = ' + await readout('ms') + ')');
  eq((await page.evaluate(() => window.sheet && 1)), 1, 'the sheet is there');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('role')), 'group', 'the picture is a group (the marked dot takes focus)');
  /* the pulse sliders and sentences */
  await page.evaluate(() => window.we.apply(window.we.setup({ p1: -1.5, p2: 0 })));
  eq(await page.textContent('[data-sim-control="p1"] output'), 'trough 1.5 units', 'a negative pulse is named a trough');
  eq(await page.textContent('[data-sim-control="p2"] output'), 'no pulse', 'zero is no pulse');
  eq(await page.textContent('#cap'), 'Left trough 1.5 alone', 'and the caption says so');
  ok(/Waves pass through each other and do not bounce off each other/.test(await page.textContent('#sceneNote')), 'the scene words: pass through, do not bounce off');
  ok(/nothing is lost/.test(await page.textContent('#sceneNote')), 'the scene words: nothing is lost');

  /* ── 3. THE WALL: a pulse ── */
  await preset('wp');
  eq([await scene(), await page.evaluate(() => window.we.state.wmode)], ['wall', 'pulse'], 'the wall pulse preset');
  eq(await visibleCtrls(), ['scene', 'wmode', 'w1', 'phase'], 'wall, one pulse: its controls');
  eq(await visibleRows(), ['v', 'md'], 'wall, one pulse: its rows');
  eq(await readout('v'), '3.00 m/s', 'the pulse speed on the wall string');
  let wallMax = 0, left = 0;
  for (let f = 0; f < 1; f += 0.05) {
    await moment(f);
    const dy = await dotsY();
    wallMax = Math.max(wallMax, Math.abs(dy[60])); left = Math.max(left, Math.abs(dy[0]));
  }
  ok(wallMax < 0.01 && left < 0.01, 'the wall points never move (right ' + wallMax.toFixed(3) + ' px, left ' + left.toFixed(3) + ' px)');
  await moment(0.275);       // a third of a second before the crest reaches the wall at 1.6 s: 1 m short
  const incoming = await dotsY();
  ok(near(Math.min(...incoming), -1.5 * WU, 0.8), 'the crest goes in upright (' + Math.min(...incoming).toFixed(1) + ' px up)');
  await moment(0.525);        // 0.5 s after it reached the wall
  const outgoing = await dotsY();
  ok(near(Math.max(...outgoing), 1.5 * WU, 0.8) && Math.min(...outgoing) > -1, 'it comes back upside down, a trough of the same size (' + Math.max(...outgoing).toFixed(1) + ' px down)');
  ok(/stays|fixed/.test(await page.textContent('#sceneNote')) || /upside down/.test(await page.textContent('#sceneNote')), 'the wall words');
  ok(/A wall turns a pulse upside down\./.test(await page.textContent('#svg')), 'the picture says what a wall does');
  eq(await page.evaluate(() => document.querySelectorAll('.we-wall').length), 2, 'two walls');

  /* ── 4. THE WALL: standing waves ── */
  for (let n = 1; n <= 4; n++) {
    await preset('h' + n);
    eq(await visibleCtrls(), ['scene', 'wmode', 'harm', 'A', 'parts', 'phase'], 'standing wave: its controls');
    eq(await visibleRows(), ['harm', 'lambda', 'f', 'v', 'loops', 'nodes', 'anti'], 'standing wave: its rows, harmonic first');
    const lam = parseFloat(await readout('lambda')), f = parseFloat(await readout('f')), v = parseFloat(await readout('v'));
    ok(near(lam, 12 / n, 0.005), `harmonic ${n}: wavelength 2L/n = ${12 / n} m (page says ${lam})`);
    ok(near(f, n * 0.25, 0.005), `harmonic ${n}: frequency ${n} times the first (page says ${f})`);
    ok(near(f * lam, v, 0.02) && near(v, 3, 1e-9), `harmonic ${n}: f x wavelength = the speed the page shows (${f} x ${lam} = ${(f * lam).toFixed(3)}, page ${v})`);
    eq([await readout('loops'), await readout('nodes'), await readout('anti'), await readout('harm')], [String(n), String(n + 1), String(n), String(n)], `harmonic ${n}: ${n} loops, ${n + 1} nodes, ${n} antinodes`);
    const marks = await page.evaluate(() => ({
      nodes: [...document.querySelectorAll('[data-mark=node]')].map(e => [e.tagName, +e.getAttribute('x') + 9]),
      anti: [...document.querySelectorAll('[data-mark=antinode]')].map(e => [e.tagName, +e.getAttribute('cx')])
    }));
    eq(marks.nodes.map(m => m[0]), Array(n + 1).fill('rect'), `harmonic ${n}: nodes are squares`);
    eq(marks.anti.map(m => m[0]), Array(n).fill('circle'), `harmonic ${n}: antinodes are circles`);
    ok(marks.nodes.every((m, i) => near(m[1], SX0 + SPXM * (6 * i / n), 0.15)), `harmonic ${n}: the nodes are at 0, L/${n}, ...`);
    ok(marks.anti.every((m, i) => near(m[1], SX0 + SPXM * (6 * (i + 0.5) / n), 0.15)), `harmonic ${n}: the antinodes are halfway between`);
    let still = 0, swing = 0;
    for (let c = 0; c < 20; c++) {
      await moment(c / 20);
      const dy = await dotsY();
      for (let i = 0; i <= n; i++) still = Math.max(still, Math.abs(dy[Math.round(60 * i / n)]));
      for (let i = 0; i < n; i++) swing = Math.max(swing, Math.abs(dy[Math.round(60 * (i + 0.5) / n)]));
      if (c % 5 === 0) {
        const [sm, ra, la] = (await paths()).map(ysOf);
        let worst = 0;
        for (let i = 0; i < sm.length; i++) worst = Math.max(worst, Math.abs(sm[i] - (ra[i] + la[i])));
        ok(worst <= 0.2, `harmonic ${n}: the strong line is the sum of the two travelling waves to the pixel (worst ${worst.toFixed(2)} px)`);
      }
    }
    ok(still < 0.01, `harmonic ${n}: every node stays still at every moment (largest ${still.toFixed(3)} px)`);
    ok(swing > 0.95 * 2 * 2.5 * SU - 3, `harmonic ${n}: an antinode swings out to 2A = 5 units (${swing.toFixed(1)} px of ${2 * 2.5 * SU})`);
  }
  eq(await page.evaluate(() => [...document.querySelectorAll('.sim-readouts [data-sim-readout]')].filter(r => !r.hidden).length > 0), true, 'rows are showing');
  ok(/Only these four are offered/.test(await page.textContent('[data-sim-control="harm"] .sim-hint')) && /no big steady pattern builds up/.test(await page.textContent('[data-sim-control="harm"] .sim-hint')), 'the harmonic choice says why only 1 to 4, and does not fake a resonance');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="harm"] label')].map(l => l.textContent.trim()).filter(Boolean)), ['1', '2', '3', '4'], 'only harmonics 1 to 4 can be chosen');
  /* amplitude moves the swing, the words are the page's */
  await page.evaluate(() => window.we.apply(window.we.setup({ A: 3, harm: 2 })));
  await moment(0);
  const [big] = (await paths()).map(ysOf);
  ok(near(Math.max(...big.map(Math.abs)), 6 * SU, 1), 'amplitude 3 each: the antinodes swing 6 units');
  ok(/node is a point that stays still/i.test(await page.textContent('#sceneNote')) && /antinode is where the string moves the most/i.test(await page.textContent('#sceneNote')), 'the words: node is a point that stays still, antinode is where it moves most');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="A"] .sim-label').textContent), 'Amplitude of each traveling wave', 'the amplitude is the amplitude of each travelling wave (rest to crest, not trough to crest)');
  /* every word on the stage, in every scene, avoids the wrong phrases */
  const bad = /height of the wave|destroy|disappear|bounce off each other\b(?!\.)/i;
  for (const id of ['pp', 'pt', 'pu', 'wp', 'h1', 'h2', 'h3', 'h4']) {
    await preset(id);
    const words = await page.evaluate(() => document.getElementById('svg').textContent + ' ' + document.getElementById('sceneNote').textContent + ' ' + document.getElementById('panel').textContent);
    ok(!/height of the wave|destroy|disappear|cancel out/i.test(words), id + ': none of the words a teacher would have to correct');
    void bad;
  }

  /* ── 5. THE QUESTIONS ── */
  const veiled = () => page.evaluate(() => ['svg', 'plot', 'sceneNote'].map(id => document.getElementById(id).classList.contains('sim-veiled')).concat(window.outs.el.classList.contains('sim-veiled')));
  const asked = async (sceneId, expect) => {
    await preset(sceneId);
    for (let i = 0; i < expect.length; i++) {
      await page.click('#ask'); await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
      const q = await page.textContent('.sim-predict-q');
      ok(expect[i].test(q), `${sceneId} question ${i + 1} is ${expect[i]}: ${q}`);
      eq(await veiled(), [true, true, true, true], 'the picture, the graph, the scene words and the readouts are veiled');
      // pausing, stepping, scrubbing give nothing away
      await page.click('#play'); await page.click('#play'); await page.click('#step');
      const said = await live();
      ok(!/Marked dot at|units\./.test(said) || /Half a second|eighth/.test(said) && !/Marked dot at/.test(said), 'stepping while the question is open says only that it moved: ' + said);
      eq(await veiled(), [true, true, true, true], 'still veiled after pause and step');
      const phone = await page.evaluate(() => window.phone && window.phone.state ? JSON.stringify(window.phone.state()) : '');
      ok(!/Flat|upside|twice/i.test(phone), 'nothing in what the phone is told');
      await page.click('.sim-predict-actions button >> text=Reveal');
      eq(await veiled(), [false, false, false, false], 'revealed: unveiled');
      eq(await page.evaluate(() => window.loop.running), false, 'the reveal leaves it paused');
    }
  };
  await asked('pp', [/Two equal crests/, /crest and a trough of equal size/, /pass through each other/]);
  /* the reveal shows the moment */
  await preset('pt');
  await page.click('#ask'); await page.waitForSelector('.sim-predict-q');
  ok(/crest and a trough of equal size/.test(await page.textContent('.sim-predict-q')) || /Two equal crests/.test(await page.textContent('.sim-predict-q')), 'the next question in the scene');
  await page.click('.sim-predict-actions button >> text=Reveal');
  await page.click('.sim-predict-actions button >> text=Close').catch(() => {});
  await asked('wp', [/wall where the end is fixed/, /third harmonic/, /first harmonic of 0\.25 hertz/]);
  /* the questions stay in their scene: the travelling wave asks its own three, in its own order */
  await preset('gentle');
  const tq = [];
  for (let i = 0; i < 3; i++) {
    await page.click('#ask'); await page.waitForSelector('.sim-predict-q');
    tq.push((await page.textContent('.sim-predict-q')).slice(0, 30));
    await page.click('.sim-predict-actions button >> text=Reveal');
  }
  eq(tq, ['We double the amplitude. The e', 'In the same medium the speed i', 'In a longitudinal wave the dot'], 'the travelling wave asks its three questions in its own order');
  /* the reveals at their moments (a fresh page, so each scene's questions start from the first) */
  await page.goto(URL_PAGE); await settle(page, 300);
  await preset('pt'); await page.evaluate(() => window.we.ask()); await settle(page, 50);
  /* the first question of the scene is pAdd; reveal it, the picture is at the meeting */
  await page.click('.sim-predict-actions button >> text=Reveal');
  eq(await page.evaluate(() => Math.round((window.we.cycles() % 1) * 100) / 100), 0.5, 'the reveal of the crest + crest question stops at the meeting (half the run)');
  eq(await page.evaluate(() => [window.we.state.p1, window.we.state.p2]), [2, 2], 'the question set two equal crests');
  await page.evaluate(() => window.we.ask()); await settle(page, 50);
  await page.click('.sim-predict-actions button >> text=Reveal');
  [sum] = (await paths()).map(ysOf);
  ok(Math.max(...sum.map(Math.abs)) < 1, 'the reveal of the equal crest and trough shows the string flat');
  eq(await page.evaluate(() => [window.we.state.p1, window.we.state.p2]), [2, -2], 'the question set the crest and the trough');
  await page.evaluate(() => window.we.ask()); await settle(page, 50);
  await page.click('.sim-predict-actions button >> text=Reveal');
  const after2 = (await paths()).map(ysOf);
  ok(near(after2[0][idxOf(4.8)], -2 * PU, 1) && near(after2[0][idxOf(1.2)], 2 * PU, 1), 'the reveal of the after-crossing question shows the pulses each as before, on the far sides');
  /* a scene change closes an open question */
  await page.evaluate(() => window.we.ask()); await settle(page, 50);
  ok(await page.evaluate(() => window.gate.open !== null && !window.gate.revealed), 'a question is open');
  await page.check('[data-sim-control="scene"] input[value="wall"]');
  eq(await page.evaluate(() => [window.gate.open, window.we.state.scene]), [null, 'wall'], 'changing the scene puts the open question away');
  eq(await veiled(), [false, false, false, false], 'and unveils');
  await page.check('[data-sim-control="scene"] input[value="travelling"]');
  eq(await scene(), 'travelling', 'back to the travelling wave');
  eq(await visibleCtrls(), ['scene', 'A', 'f', 'lambda', 'linked', 'type', 'phase', 'tone'], 'with exactly its controls again');
  eq(await page.textContent('#step'), 'Step 1/8 cycle', 'and its Step button');

  /* ── 6. the Data and Snapshot, the announcements ── */
  await preset('h3');
  await page.click('#play'); await page.waitForTimeout(400); await page.click('#play');
  ok(/Harmonic 3|harmonic 3/.test(await live()), 'Pause says the setup: ' + await live());
  ok(!/Playing|Flat|upside/.test(await live()), 'and nothing else');
  ok(await page.evaluate(() => window.simData.table().rows.length) > 3, 'the Data table has the marked dot\'s numbers');
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the picture and the graph, 1800 wide: ' + shot);

  /* ── 7. the sheet: three variants, one page each ── */
  for (const [id, words] of [['pt', /Waves: two pulses/], ['wp', /Waves: a pulse at a wall/], ['h2', /Waves: standing waves/]]) {
    await preset(id);
    await page.evaluate(() => window.sheet.render());
    const sheet = await page.evaluate(() => {
      const a = document.getElementById('printArea');
      const tables = [...a.querySelectorAll('.sim-sheet-data')];
      return { title: a.querySelector('.sim-sheet-title').textContent, grid: !!a.querySelector('.we-grid svg'), key: /Key:/.test(a.querySelector('.we-grid').textContent),
        tables: tables.map(t => [t.querySelector('caption').textContent, t.querySelectorAll('tbody tr').length]), text: a.textContent };
    });
    ok(words.test(sheet.title), id + ' sheet title: ' + sheet.title);
    ok(sheet.grid && sheet.key, id + ' sheet has a grid and a key');
    ok(!/height of the wave|destroy/i.test(sheet.text), id + ' sheet words are right');
    await page.click('#preview');
    await page.waitForFunction(() => /^Page 1 of \d+$/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 5000 });
    eq(await page.textContent('.pk-preview-status'), 'Page 1 of 2', id + ': the print preview is two pages: the sheet and its answer key');
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `sheet-${id}-preview.png`) });
    await page.click('.pk-preview-close');
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'Letter' });
    eq(pdfPageCount(pdf), 2, id + ': Chromium prints two pages: the sheet, then the answer key');
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, `sheet-${id}.pdf`), pdf);
    await page.emulateMedia({ media: 'screen' });
  }
  const sheet0 = await page.evaluate(() => { window.we.preset('gentle'); window.sheet.render(); return document.getElementById('printArea').querySelector('.sim-sheet-title').textContent; });
  eq(sheet0, 'Waves: observation sheet', 'the travelling wave\'s sheet is the one it had');

  /* ── 8. reduced motion: a still picture that teaches, and step buttons ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 300);
  await rp.selectOption('#preset', 'pt');
  await settle(rp, 60);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running]), [true, false], 'reduced motion: paused');
  eq(await rp.evaluate(() => document.querySelectorAll('[data-ghost]').length), 4, 'two pulses, reduced motion: the string at four other moments, faint');
  ok(/Faint lines: other moments\./.test(await rp.textContent('#svg')), 'and the picture says what they are');
  const c0 = await rp.evaluate(() => window.we.cycles());
  await rp.click('#step');
  ok(near(await rp.evaluate(() => window.we.cycles()) - c0, 0.125, 1e-9), 'Step moves it an eighth of the run (half a second)');
  await rp.selectOption('#preset', 'h2'); await settle(rp, 60);
  eq(await rp.evaluate(() => document.querySelectorAll('[data-ghost]').length), 4, 'standing wave, reduced motion: faint moments too');
  const g0 = await rp.evaluate(() => [...document.querySelectorAll('[data-ghost]')].map(e => e.getAttribute('d')).join());
  await rp.click('#step');
  ok(g0 !== await rp.evaluate(() => [...document.querySelectorAll('[data-ghost]')].map(e => e.getAttribute('d')).join()), 'and Step moves them');
  await rp.close();
  eq(await page.evaluate(() => document.querySelectorAll('[data-ghost]').length), 0, 'with motion allowed there are no ghosts');

  /* ── 9. axe, both themes; nothing stored ── */
  for (const id of ['pt', 'h3']) {
    await preset(id);
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light, ' + id + ')');
  }
  await preset('pt');
  await page.click('#ask'); await page.waitForSelector('.sim-predict-q');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a new question up');
  await page.click('.sim-predict-actions button >> text=Reveal');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { scene: 'wall', wmode: 'standing', harm: 3, A: 1.5 } }));
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the dark theme');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark, a standing wave)');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  eq(page.__errs, [], 'no errors in the dark theme');

  /* ── 10. THE FIT: fullscreen, 1280x720 and 1024x768, before and after a reveal; 360 px; text 24 px or more ── */
  const fit = async (w, h, label, sceneId, withQuestion) => {
    const fp = await prepPage(browser, BASE, { width: w, height: h });
    await fp.goto(URL_PAGE); await settle(fp, 300);
    await fp.selectOption('#preset', sceneId); await settle(fp, 60);
    await fp.evaluate(() => window.we.moment(0.5));
    await fp.click('#full');
    await fp.waitForFunction(() => document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });
    await settle(fp, 200);
    const measure = async what => fp.evaluate(({ what }) => {
      const win = { w: window.innerWidth, h: window.innerHeight };
      const sv = document.getElementById('svg').getBoundingClientRect(), pl = document.getElementById('plot').getBoundingClientRect();
      const scale = sv.width / 900;
      const texts = [...document.querySelectorAll('#svg text.we-s')].map(t => { const r = t.getBoundingClientRect(); return { s: t.textContent, r: [r.left, r.top, r.right, r.bottom], px: parseFloat(getComputedStyle(t).fontSize) * scale }; });
      const out = [];
      texts.forEach(t => { if (t.r[0] < sv.left - 0.5 || t.r[2] > sv.right + 0.5 || t.r[1] < sv.top - 0.5 || t.r[3] > sv.bottom + 0.5) out.push('outside the picture: ' + t.s); });
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].r, b = texts[j].r;
        if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
      }
      /* a text against a drawn mark or a wall: the legend line items do not run into each other's swatches */
      const marks = [...document.querySelectorAll('#svg .we-key-sum, #svg .we-key-p1, #svg .we-key-p2, #svg circle.we-anti, #svg rect.we-node')].filter(e => parseFloat(e.getAttribute('cy') || e.getAttribute('y') || 0) > 340);
      marks.forEach(m => { const r = m.getBoundingClientRect(); texts.forEach(t => { const a = t.r; if (a[0] < r.right - 1 && r.left + 1 < a[2] && a[1] < r.bottom - 1 && r.top + 1 < a[3]) out.push('a swatch is on a word: ' + t.s); }); });
      const q = document.querySelector('.sim-predict'), qr = q && !q.hidden ? q.getBoundingClientRect() : null;
      return { what, win, stage: [sv.left, sv.top, sv.right, Math.max(sv.bottom, pl.bottom)], plot: [pl.top, pl.bottom], minPx: texts.length ? Math.min(...texts.map(t => t.px)) : null, n: texts.length, problems: out,
        q: qr ? [qr.top, qr.bottom, qr.left, qr.right] : null, app: [document.getElementById('simApp').scrollHeight, document.getElementById('simApp').clientHeight] };
    }, { what });
    const m = await measure('open');
    ok(m.stage[0] >= -0.5 && m.stage[1] >= -0.5 && m.stage[2] <= m.win.w + 0.5 && m.stage[3] <= m.win.h + 0.5, `${label} ${sceneId}: the picture and the graph are whole in the window (${m.stage.map(Math.round)} in ${m.win.w}x${m.win.h})`);
    ok(m.n > 0 && m.minPx >= 24 - 0.05, `${label} ${sceneId}: stage text is ${m.minPx && m.minPx.toFixed(1)} px, 24 or more`);
    eq(m.problems, [], `${label} ${sceneId}: every text inside the picture and no two overlapping`);
    if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${sceneId}-${w}x${h}${DEJAVU}.png`) });
    if (withQuestion) {
      await fp.evaluate(() => window.we.ask());
      await settle(fp, 100);
      const mq = await measure('question');
      ok(mq.q && mq.q[0] >= -0.5 && mq.q[1] <= mq.win.h + 0.5, `${label} ${sceneId}: the open question is inside the window (${mq.q && mq.q.map(Math.round)})`);
      if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${sceneId}-${w}x${h}-asking${DEJAVU}.png`) });
      await fp.click('.sim-predict-actions button >> text=Reveal');
      await settle(fp, 100);
      const mr = await measure('revealed');
      ok(mr.q && mr.q[0] >= -0.5 && mr.q[1] <= mr.win.h + 0.5, `${label} ${sceneId}: the answer and its explanation are inside the window (${mr.q && mr.q.map(Math.round)})`);
      ok(mr.stage[1] >= -0.5 && mr.stage[3] <= mr.win.h + 0.5, `${label} ${sceneId}: and the whole picture still is (${mr.stage.map(Math.round)})`);
      eq(mr.problems, [], `${label} ${sceneId}: after the reveal, every text inside the picture and none overlapping`);
      if (SHOTS) await fp.screenshot({ path: path.join(SHOTS, `fit-${sceneId}-${w}x${h}-revealed${DEJAVU}.png`) });
    }
    eq(fp.__errs, [], `${label} ${sceneId}: no errors`);
    await fp.close();
  };
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    for (const id of ['pt', 'pu', 'wp', 'h1', 'h3', 'h4']) await fit(w, h, `${w}x${h}`, id, id === 'pt' || id === 'h3' || id === 'wp');
  }
  /* 360 px: no sideways scroll, in every scene */
  const np = await prepPage(browser, BASE, { width: 360, height: 740 });
  await np.goto(URL_PAGE); await settle(np, 300);
  for (const id of ['gentle', 'pt', 'wp', 'h4']) {
    await np.selectOption('#preset', id); await settle(np, 80);
    const sw = await np.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px, ${id}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  eq(np.__errs, [], '360 px: no errors');
  await np.close();

  /* ── 11. 60 frames a second: the time one frame takes, under 4x CPU throttling ── */
  const cp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await cp.goto(URL_PAGE); await settle(cp, 300);
  const cdp = await cp.context().newCDPSession(cp);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const id of ['pt', 'wp', 'h3']) {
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
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-we-scenes: ${passed} passed, ${failed} FAILED` : `smoke-we-scenes: ${passed} passed`);
process.exit(failed ? 1 : 0);
