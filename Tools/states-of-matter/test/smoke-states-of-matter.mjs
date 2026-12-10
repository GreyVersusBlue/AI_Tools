// smoke-states-of-matter.mjs — 139 States of Matter in a real browser (S04 parts 1 and 2, AI-233 and AI-261).
//
//   node Tools/states-of-matter/test/smoke-states-of-matter.mjs   (npm run test:states-of-matter-smoke)
//
// What it holds, in the spec's words for part 1 (the energy model, the curve and the state readout): a full heating
// run at 4x ends in "gas"; dragging the cursor sets Q. And beyond them: the page opens paused, the heater off, at ice at
// -20 C, with every readout at its start value; Play with the heater off starts nothing; the curve drawn is the model's
// (its flat parts sit at exactly 0 C and 100 C on the axes, and it ends at the cursor); cooling moves the cursor back
// along the curve and names freezing and condensing; the arrow keys move the cursor 1 J and Shift 50 J; Step is 10 J
// the heater's way; "Skip to the next change of state" walks the breakpoints both ways; the spec's points read out
// right; the limit note at each end; the three predict questions veil the picture and readouts and set what they ask
// about. THE LAYOUT, FOR EVERY STATE THE PAGE CAN SHOW (each breakpoint and plateau midpoint, heating and cooling): at
// 1280x720, 1920x1080 and 1024x768, every SVG text is inside the picture, no two overlap, the cursor handle is on no
// text, each state name is inside its box, and the side column's text is inside the column; at 1280x720 the
// temperature, the state strip and the side readouts are 24 px or more as drawn and every other text 16 px or more.
// Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Fullscreen; the snapshot
// is the whole stage; reduced motion opens paused at 1x; axe clean in both themes; nothing stored, nothing offsite.
// PART 2, THE PARTICLES (AI-261): the box's solid, liquid and gas counts are the model's at every state, and after every
// frame of a full heating run; every particle stays inside the box after 600 steps in each state; the speed arrows
// toggle; with the heater off Play runs the particles at a steady temperature; under reduced motion the frame is still,
// every particle has an arrow as long as its speed, and Play moves only the cursor; the side readouts are all on screen
// at 1280x720 and 1920x1080 outside fullscreen; at 360 px wide nothing scrolls sideways and "°C" never sits on a line by
// itself. Exits 1 on any failure.
//
// Port 9186.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
/* global StatesParticles -- 139's particle picture (Tools/states-of-matter/sm-particles.js), read inside page.evaluate() */

const PORT = 9186;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/139-states-of-matter.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* every state the page can show: the breakpoints, each plateau's middle, and a point in each state, both ways */
const QS = [0, 20.9, 41.8, 208.8, 375.8, 584.8, 793.8, 1923.8, 3053.8, 3073.9, 3094];
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const readAll = () => Promise.all(['tempC', 'state', 'energy', 'fraction', 'speed'].map(readout));
  /* the picture's counts against the model's, read in the page */
  const countsAgree = () => page.evaluate(() => {
    const p = window.sm.parts(), s = window.sm.now(), want = StatesParticles.counts(s.fMelt, s.fBoil), have = { solid: 0, liquid: 0, gas: 0 };
    p.mode.forEach(m => { have[m]++; });
    return JSON.stringify(have) === JSON.stringify(want) ? 'ok' : JSON.stringify({ have, want, Q: s.Q });
  });
  const S = () => page.evaluate(() => Object.assign({}, window.sm.state));
  const setQ = (q, dir) => page.evaluate(([q, dir]) => { window.sm.setRun(q, Math.max(q, window.sm.state.reached), window.sm.state.heater, dir); }, [q, dir || 1]);
  const heater = v => page.evaluate(v => window.panel.set('heater', v), v);

  /* ── opens paused at ice at -20 C, heater off ── */
  eq(await page.evaluate(() => [window.loop.running, window.sm.state.Q, window.sm.state.heater]), [false, 0, 0], 'opens paused, Q 0, the heater off');
  eq(await readAll(), ['−20.0\u00a0°C (253.2\u00a0K)', 'Solid (ice)', '0.0\u00a0J per gram', '—', '0.96 × its speed at 0\u00a0°C'], 'the readouts at the start: ice at -20 C');
  eq([await page.textContent('#tempC'), await page.textContent('#tempK')], ['−20.0\u00a0°C', '253.2\u00a0K'], 'the picture shows the temperature');
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg .sm-phase-on')].map(g => g.dataset.phase)), ['solid'], 'the state strip lights Solid');
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg .sm-phase text')].map(t => t.textContent)), ['Gas', 'Boiling', 'Liquid', 'Melting', 'Solid'], 'the strip names the five states, the hot ones at the top');
  ok(await page.evaluate(() => !!document.querySelector('#svg .sm-phase-on #pointer') && getComputedStyle(document.querySelector('.sm-phase-on .sm-phase-box')).strokeWidth === '5px'), 'the lit state is pointed at and outlined, not shown by colour alone');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label')), 'Particles and heating curve. 1 gram of water: −20.0\u00a0°C (253.2\u00a0K), solid (ice). Energy added 0.0\u00a0J per gram. Of the 96 particles in the box: 96 vibrating in place.', 'the picture describes itself');
  eq([await page.textContent('#boxTitle'), await page.textContent('#modelNote1'), await page.textContent('#modelNote2')], ['Particles', 'A model: 2-D, not to scale,', 'nothing between the particles.'], 'the box says it is a 2-D model with nothing between the particles');
  eq(await page.evaluate(() => document.querySelectorAll('#particles circle').length), 96, 'the box holds 96 particles');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-thermo]')].map(t => t.textContent)), ['0', '100'], 'the thermometer is numbered at the melting and boiling points');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-mark]')].map(t => t.dataset.mark)), ['-20', '0', '20', '40', '60', '80', '100', '120'], 'and marked every 20 degrees');
  ok(await page.evaluate(() => { const l = document.querySelector('[data-mark="100"]'), t = window.sm.thY(100); return Math.abs(+l.getAttribute('y1') - t) < 0.06; }), 'the 100 mark is at 100 on its scale');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('arrows')).display), 'none', 'no speed arrows until asked for');
  eq(await page.evaluate(() => [document.getElementById('yTitle').textContent, document.getElementById('xTitle').textContent]), ['Temperature (°C)', 'Energy added (J per gram)'], 'the axes say temperature and energy, never heat for temperature');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-tick="y"]')].map(t => t.textContent)), ['−20', '0', '20', '40', '60', '80', '100', '120'], 'temperature axis -20 to 120 C');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-tick="x"]')].map(t => t.textContent)), ['0', '1000', '2000', '3000'], 'energy axis 0 to 3000 J per gram');

  /* Play with the heater off runs the particles at a steady temperature (part 2; in part 1 it started nothing) */
  const firstDot = () => page.evaluate(() => { const c = document.querySelector('#particles circle'); return c.getAttribute('cx') + ',' + c.getAttribute('cy'); });
  const pos0 = await firstDot();
  await page.click('#play');
  await settle(page, 300);
  eq(await page.evaluate(() => [window.loop.running, window.sm.state.Q]), [true, 0], 'Play with the heater off runs, and the energy stays at 0');
  ok(/heater is off: the temperature holds/.test(await page.evaluate(() => window.live.last())), 'and says the temperature holds');
  ok(pos0 !== await firstDot(), 'the particles move');
  eq(await readout('tempC'), '−20.0\u00a0°C (253.2\u00a0K)', 'and the temperature has not changed');
  await page.click('#play');
  eq(await page.evaluate(() => window.loop.running), false, 'Play again pauses');

  /* the speed arrows */
  await page.click('[data-sim-control="arrows"] input');
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('arrows')).display !== 'none' && (document.getElementById('arrows').getAttribute('d').match(/M/g) || []).length === 192), 'Show particle speed arrows draws an arrow on each of the 96');
  await page.click('[data-sim-control="arrows"] input');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('arrows')).display), 'none', 'and unticking it takes them away');

  /* ── the spec's points, read out ── */
  const points = [
    [0, '−20.0', 'Solid (ice)', '—', [96, 0, 0]], [20.9, '−10.0', 'Solid (ice)', '—', [96, 0, 0]], [41.8, '0.0', 'Solid (ice)', '—', [96, 0, 0]],
    [208.8, '0.0', 'Melting: ice and liquid water', '50 percent melted', [48, 48, 0]], [375.8, '0.0', 'Liquid (liquid water)', '—', [0, 96, 0]],
    [584.8, '50.0', 'Liquid (liquid water)', '—', [0, 96, 0]], [793.8, '100.0', 'Liquid (liquid water)', '—', [0, 96, 0]],
    [1923.8, '100.0', 'Boiling: liquid water and steam', '50 percent boiled', [0, 48, 48]], [3094, '120.0', 'Gas (steam)', '—', [0, 0, 96]]
  ];
  const tally = () => page.evaluate(() => { const h = { solid: 0, liquid: 0, gas: 0 }; window.sm.parts().mode.forEach(m => { h[m]++; }); return [h.solid, h.liquid, h.gas]; });
  for (const [q, t, st, fr, c] of points) {
    await setQ(q);
    eq([(await readout('tempC')).split(' (')[0], await readout('state'), await readout('fraction')], [t + '\u00a0°C', st, fr], `Q ${q}: ${t} C, ${st}`);
    eq(await tally(), c, `Q ${q}: the box has ${c[0]} solid, ${c[1]} liquid and ${c[2]} gas particles`);
  }
  await setQ(1923.8);
  eq([await readout('tempC'), await readout('energy'), await readout('speed')], ['100.0\u00a0°C (373.2\u00a0K)', '1923.8\u00a0J per gram', '1.17 × its speed at 0\u00a0°C'], 'on the boiling plateau: 373.2 K, 1923.8 J, 1.17 times the speed at 0 C');
  ok(/48 sliding past each other, 48 flying free/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'the picture\'s label says what the box shows');

  /* ── every particle stays inside the box after 600 steps in each state ── */
  for (const q of [0, 208.8, 584.8, 1923.8, 3094]) {
    await page.evaluate(q => { window.sm.setRun(q, 3094, 0, 1); window.loop.step(600); }, q);
    const r = await page.evaluate(() => {
      const g = window.sm.geometry, R = StatesParticles.R, p = window.sm.parts(), dots = [...document.querySelectorAll('#particles circle')];
      const out = dots.filter(c => { const x = +c.getAttribute('cx'), y = +c.getAttribute('cy'); return x < R - 0.06 || x > g.BW - R + 0.06 || y < R - 0.06 || y > g.BH - R + 0.06; }).length;
      const box = document.getElementById('box').getBoundingClientRect();
      const outScreen = dots.filter(c => { const b = c.getBoundingClientRect(); return b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1; }).length;
      return { out, outScreen, inModel: StatesParticles.inBounds(p), Q: window.sm.state.Q, steps: window.loop.stepCount };
    });
    ok(r.out === 0 && r.outScreen === 0 && r.inModel && r.Q === q && r.steps >= 600, `Q ${q}: after 600 steps every particle is inside the box: ` + JSON.stringify(r));
    eq(await countsAgree(), 'ok', `Q ${q}: and the box's counts are the model's`);
  }

  /* ── a full heating run at 4x ends in gas, and the curve is the model's ── */
  await page.evaluate(() => window.loop.reset());
  await heater(100);
  await page.evaluate(() => window.loop.setSpeed(4));
  await page.evaluate(() => {
    window.__mm = []; window.__ticks = 0;
    window.loop.on('tick', () => {
      window.__ticks++;
      const p = window.sm.parts(), s = window.sm.now(), want = StatesParticles.counts(s.fMelt, s.fBoil), have = { solid: 0, liquid: 0, gas: 0 };
      p.mode.forEach(m => { have[m]++; });
      if (JSON.stringify(have) !== JSON.stringify(want)) window.__mm.push(s.Q);
      if (!StatesParticles.inBounds(p)) window.__mm.push('out at ' + s.Q);
    });
  });
  await page.click('#play');
  ok(await page.evaluate(() => window.loop.running), 'Play with the heater on runs');
  await page.waitForFunction(() => !window.loop.running, null, { timeout: 30000 });
  const mm = await page.evaluate(() => [window.__mm.slice(0, 5), window.__ticks]);
  ok(mm[0].length === 0 && mm[1] > 100, `after every frame of the run (${mm[1]}) the box's counts are the model's and every particle is inside: ${JSON.stringify(mm[0])}`);
  eq([(await S()).Q, await readout('state'), await readout('tempC')], [3094, 'Gas (steam)', '120.0\u00a0°C (393.2\u00a0K)'], 'a full heating run at 4x ends in gas, steam at 120 C');
  eq(await page.evaluate(() => window.sm.now().phase), 'gas', 'the model says gas');
  ok(!(await page.evaluate(() => document.getElementById('limit').hidden)) && /Limit reached/.test(await page.textContent('#limit')), 'the limit note shows at the end');
  ok(/Limit reached/.test(await page.evaluate(() => window.live.last())), 'and the end is announced');
  const curve = await page.evaluate(() => {
    const pts = document.getElementById('curve').getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
    return { pts, y0: window.sm.ty(0), y100: window.sm.ty(100), y120: window.sm.ty(120), ym20: window.sm.ty(-20), x: [0, 41.8, 375.8, 793.8, 3053.8, 3094].map(window.sm.qx) };
  });
  eq(curve.pts.length, 6, 'the whole curve has six corners');
  const want = [[curve.x[0], curve.ym20], [curve.x[1], curve.y0], [curve.x[2], curve.y0], [curve.x[3], curve.y100], [curve.x[4], curve.y100], [curve.x[5], curve.y120]];
  ok(curve.pts.every((p, i) => near(p[0], want[i][0], 0.06) && near(p[1], want[i][1], 0.06)), 'its corners are at (0, -20), (41.8, 0), (375.8, 0), (793.8, 100), (3053.8, 100), (3094, 120): ' + JSON.stringify(curve.pts));
  ok(curve.pts[1][1] === curve.pts[2][1] && curve.pts[3][1] === curve.pts[4][1], 'both plateaus are flat on the screen');
  const tickY = await page.evaluate(() => [...document.querySelectorAll('[data-tick="y"]')].map(t => [t.textContent, +t.getAttribute('y') - 7]));
  ok(near(tickY.find(t => t[0] === '0')[1], curve.y0, 0.06) && near(tickY.find(t => t[0] === '100')[1], curve.y100, 0.06), 'the plateaus line up with the 0 and 100 marks on the temperature axis');

  /* ── cooling: the cursor moves back along the curve ── */
  await heater(-100);
  eq(await page.evaluate(() => document.getElementById('limit').hidden), true, 'turning the heater down clears the note');
  await page.evaluate(() => window.loop.setSpeed(1));
  await page.click('#play');
  await page.waitForFunction(() => window.sm.state.Q < 3060, null, { timeout: 10000 });
  await page.click('#play');
  const cool = await S();
  ok(cool.Q < 3060 && cool.reached === 3094 && cool.dir === -1, 'cooling moves the cursor left and keeps the curve drawn: ' + JSON.stringify(cool));
  eq(await page.evaluate(() => document.getElementById('curve').getAttribute('points').trim().split(/\s+/).length), 6, 'the whole curve stays drawn while cooling');
  ok(+(await page.getAttribute('#handle', 'cx')) < curve.x[5] - 1, 'the handle has moved left');
  await setQ(1923.8, -1);
  eq([await readout('state'), await page.evaluate(() => document.querySelector('.sm-phase-on text').textContent)], ['Condensing: liquid water and steam', 'Condensing'], 'cooling on the boiling plateau is condensing');
  await setQ(208.8, -1);
  eq([await readout('state'), await page.evaluate(() => document.querySelector('.sm-phase-on text').textContent)], ['Freezing: ice and liquid water', 'Freezing'], 'and on the melting plateau, freezing');
  eq(await readout('fraction'), '50 percent still liquid', 'freezing halfway: half still liquid');
  await setQ(0, -1);
  ok(!(await page.evaluate(() => document.getElementById('limit').hidden)) && /starts at ice at −20.0\u00a0°C/.test(await page.textContent('#limit')), 'cooled to the start: the limit note says so');
  await page.click('#play');
  eq(await page.evaluate(() => window.loop.running), false, 'Play cooling at the start runs nothing');

  /* ── dragging the cursor sets Q ── */
  await page.evaluate(() => window.loop.reset());
  await heater(0);
  await page.evaluate(() => { window.sm.state.reached = 3094; });
  const box = await page.evaluate(() => { const r = document.getElementById('svg').getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 900 }; });
  const hx = await page.evaluate(() => [+document.getElementById('handle').getAttribute('cx'), +document.getElementById('handle').getAttribute('cy')]);
  const targetX = await page.evaluate(() => window.sm.qx(208.8));
  await page.mouse.move(box.x + hx[0] * box.k, box.y + hx[1] * box.k);
  await page.mouse.down();
  await page.mouse.move(box.x + (hx[0] + 40) * box.k, box.y + hx[1] * box.k, { steps: 4 });
  await page.mouse.move(box.x + targetX * box.k, box.y + (hx[1] - 60) * box.k, { steps: 6 });
  await page.mouse.up();
  const dragged = await S();
  ok(near(dragged.Q, 208.8, 8), 'dragging the cursor to x(208.8) sets Q about 208.8 (one screen px is about 8 J): ' + dragged.Q);
  eq(await page.evaluate(() => window.sm.now().phase), 'melting', 'and the state follows: melting');
  eq(await readout('energy'), (Math.round(dragged.Q * 10) / 10).toFixed(1) + '\u00a0J per gram', 'the energy readout follows the drag');
  eq(await countsAgree(), 'ok', 'and the box follows it: its counts are the model\'s');
  eq(await page.getAttribute('#handle', 'role'), 'slider', 'the cursor is a slider to a screen reader');
  await page.evaluate(() => window.sm.setRun(208.8, 3094, 0, 1));
  await page.focus('#handle');
  await page.keyboard.press('ArrowRight');
  ok(near((await S()).Q, 209.8, 1e-6), 'Right arrow adds 1 J');
  await page.keyboard.press('Shift+ArrowRight');
  ok(near((await S()).Q, 259.8, 1e-6), 'Shift+Right adds 50 J');
  await page.keyboard.press('ArrowLeft');
  ok(near((await S()).Q, 258.8, 1e-6) && (await S()).dir === -1, 'Left takes 1 J away and counts as cooling');
  await page.keyboard.press('Home');
  eq((await S()).Q, 0, 'Home goes to the start');
  await page.keyboard.press('End');
  eq((await S()).Q, 3094, 'End goes to the end');
  ok(/Energy added 3094.0\u00a0J per gram/.test(await page.getAttribute('#handle', 'aria-valuetext')), 'the slider says where it is');

  /* ── Step is 10 J the heater's way; Skip walks the breakpoints ── */
  await page.evaluate(() => window.loop.reset());
  await heater(0);
  await page.click('#step');
  eq((await S()).Q, 10, 'Step with the heater off adds 10 J');
  await heater(-50);
  await page.click('#step');
  eq((await S()).Q, 0, 'Step with the heater below 0 takes 10 J away');
  await heater(50);
  const skips = [];
  for (let i = 0; i < 6; i++) { await page.click('[data-sim-control="skip"] button'); skips.push((await S()).Q); }
  eq(skips, [41.8, 375.8, 793.8, 3053.8, 3094, 3094], 'Skip, heating: 41.8, 375.8, 793.8, 3053.8, 3094, then nothing further');
  await heater(-50);
  const back = [];
  for (let i = 0; i < 6; i++) { await page.click('[data-sim-control="skip"] button'); back.push((await S()).Q); }
  eq(back, [3053.8, 793.8, 375.8, 41.8, 0, 0], 'Skip, cooling: back down the same breakpoints');

  /* ── the predictions ── */
  await page.evaluate(() => window.loop.reset());
  await page.click('#ask');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled') && window.outs.el.classList.contains('sim-veiled')), 'a question veils the picture and the readouts');
  eq(await page.evaluate(() => [window.sm.state.Q, window.sm.state.heater]), [41.8, 50], 'question 1 sets ice at 0 C just starting to melt, heating');
  await page.evaluate(() => { window.gate.choose('same'); window.gate.reveal(); });
  eq(await page.evaluate(() => [window.sm.now().phase, window.sm.now().T]), ['melting', 0], 'the reveal shows it half melted, still at 0 C');
  ok(/stays at 0\u00a0°C/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the explanation');
  await page.click('#ask');
  eq(await page.evaluate(() => [window.sm.state.Q, window.sm.state.reached]), [0, 0], 'question 2 starts from nothing drawn');
  await page.evaluate(() => window.gate.reveal());
  eq(await page.evaluate(() => document.getElementById('curve').getAttribute('points').trim().split(/\s+/).length), 6, 'its reveal draws the whole curve');
  ok(/6\.8/.test(await page.evaluate(() => window.gate.el.textContent)), 'and says 6.8 times as long');
  await page.click('#ask');
  eq(await page.evaluate(() => [window.sm.state.Q, window.sm.state.heater]), [3094, -50], 'question 3 starts from steam, cooling');
  await page.evaluate(() => window.gate.reveal());
  eq(await readout('state'), 'Condensing: liquid water and steam', 'its reveal shows the steam condensing at 100 C');
  await page.evaluate(() => window.gate.close());

  /* ── the snapshot is the whole stage; fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout, for every state, at three sizes ── */
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const dir of [1, -1]) {
      for (const q of QS) {
        await page.evaluate(([q, dir]) => window.sm.setRun(q, 3094, dir < 0 ? -50 : 50, dir), [q, dir]);
        const m = await page.evaluate(() => {
          const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900;
          const texts = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, big: t.classList.contains('sm-big') || t.classList.contains('sm-kelvin') || t.classList.contains('sm-phase-text') }));
          const out = [];
          const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
          const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
          texts.forEach(t => { if (!inside(t.r, sr, 0.5)) out.push('outside the picture: ' + t.s); });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
          const hr = document.getElementById('handle').getBoundingClientRect();
          texts.forEach(t => { if (hit(hr, t.r)) out.push('the handle is on: ' + t.s); });
          document.querySelectorAll('#svg .sm-phase').forEach(g => {
            const b = g.querySelector('rect').getBoundingClientRect(), t = g.querySelector('text').getBoundingClientRect();
            if (!inside(t, b, -2)) out.push('state name outside its box: ' + g.textContent);
          });
          /* the side column: every text node's box inside the column, nothing scrolled sideways */
          const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
          if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
          const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
          for (let n; (n = walker.nextNode());) {
            const el = n.parentElement;
            if (!n.textContent.trim() || el.closest('[hidden]') || el.closest('.sim-sr')) continue;
            const range = document.createRange(); range.selectNodeContents(n);
            for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { out.push('side text outside the column: ' + n.textContent.trim().slice(0, 30)); break; }
          }
          /* sizes as drawn */
          const sizes = texts.map(t => ({ s: t.s, px: t.px, big: t.big }));
          const outsPx = [...document.querySelectorAll('#outs dt, #outs dd')].map(e => parseFloat(getComputedStyle(e).fontSize));
          /* the readouts are all on screen without scrolling (the window's height, outside fullscreen) */
          const below = [...document.querySelectorAll('#outs dd')].filter(e => e.getBoundingClientRect().bottom > innerHeight + 0.5).map(e => e.parentElement.dataset.simReadout);
          return { out, sizes, outsPx, k, below };
        });
        m.out.forEach(o => bad.push(`${w}x${h} Q ${q} ${dir > 0 ? 'heating' : 'cooling'}: ${o}`));
        if (w >= 1280) m.below.forEach(id => bad.push(`${w}x${h} Q ${q} ${dir > 0 ? 'heating' : 'cooling'}: the ${id} readout is below the bottom of the window`));
        if (w === 1280) {
          m.sizes.filter(s => s.px < (s.big ? 24 : 16)).forEach(s => bad.push(`1280x720 Q ${q}: "${s.s}" is ${s.px.toFixed(1)} px as drawn (scale ${m.k.toFixed(3)})`));
          m.outsPx.filter(px => px < 24).forEach(px => bad.push(`1280x720: a side readout is ${px} px`));
        }
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: every text inside its container, none overlapping, for all ${QS.length * 2} states`);
    if (h <= 1080) {
      const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
      ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
    }
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => window.sm.setRun(208.8, 3094, 50, 1));
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => window.sm.setRun(1923.8, 3094, 50, 1));
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── reduced motion: opens paused, speed held to 1x, Step and Skip still reach every state ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => [window.loop.running, window.sm.state.Q]), [false, 0], 'under reduced motion the page opens paused at the start');
  await rp.evaluate(() => window.loop.setSpeed(4));
  eq(await rp.evaluate(() => window.loop.speed), 1, 'and the speed is held to 1x');
  await rp.evaluate(() => window.panel.set('heater', 50));
  const seen = [];
  for (let i = 0; i < 5; i++) { await rp.click('[data-sim-control="skip"] button'); seen.push(await rp.evaluate(() => window.sm.now().phase)); }
  eq(seen, ['solid', 'liquid', 'liquid', 'gas', 'gas'], 'Skip lands on each change of state');
  /* the still frame: an arrow on every particle, as long as its speed; the picture jumped to the gas at once */
  const rmArrows = await rp.evaluate(() => {
    const a = document.getElementById('arrows'), d = a.getAttribute('d') || '';
    const segs = d.split('M').filter(Boolean).filter((_, i) => i % 2 === 0).map(sg => { const n = sg.split(/[ L]/).map(Number); return Math.hypot(n[2] - n[0], n[3] - n[1]); });
    const p = window.sm.parts(), sp = [...p.vx].map((vx, i) => Math.hypot(vx, p.vy[i]) * 0.12);
    return { shown: getComputedStyle(a).display !== 'none', n: segs.length, worst: Math.max(...segs.map((l, i) => Math.abs(l - sp[i]))) };
  });
  ok(rmArrows.shown && rmArrows.n === 96 && rmArrows.worst < 0.2, 'under reduced motion every particle has an arrow whose length is its speed: ' + JSON.stringify(rmArrows));
  eq(await rp.evaluate(() => { const h = { solid: 0, liquid: 0, gas: 0 }; window.sm.parts().mode.forEach(m => { h[m]++; }); return h; }), { solid: 0, liquid: 0, gas: 96 }, 'and the frame shows the gas the model is in');
  /* Play moves only the cursor: the frame stays still while the state does not change */
  await rp.evaluate(() => { window.loop.reset(); window.panel.set('heater', 10); });
  const frame = () => rp.evaluate(() => [...document.querySelectorAll('#particles circle')].map(c => c.getAttribute('cx') + ',' + c.getAttribute('cy')).join(' '));
  const f0 = await frame();
  await rp.click('#play');
  await settle(rp, 600);
  const rmRun = await rp.evaluate(() => [window.loop.running, window.sm.state.Q, window.sm.now().phase]);
  ok(rmRun[0] && rmRun[1] > 2 && rmRun[2] === 'solid', 'under reduced motion Play still moves the cursor: ' + JSON.stringify(rmRun));
  ok(f0 === await frame(), 'and the particles do not move');
  await rp.click('#play');
  await rp.evaluate(() => window.panel.set('heater', 0));
  await rp.click('#play');
  eq(await rp.evaluate(() => window.loop.running), false, 'with the heater off there is nothing for Play to do under reduced motion');
  ok(/heater is off/.test(await rp.evaluate(() => window.live.last())), 'and it says so');
  /* across the melting plateau the counts change every few hundredths of a second; the still frame is redrawn at most
     once a second (and when the state's name changes), never every frame */
  await rp.evaluate(() => { window.sm.setRun(45, 45, 100, 1); });
  await rp.click('#play');
  const frames = new Set();
  for (let i = 0; i < 20; i++) { frames.add(await frame()); await rp.waitForTimeout(100); }
  const rmMelt = await rp.evaluate(() => [window.loop.running, window.sm.now().phase, window.sm.state.Q]);
  await rp.click('#play');
  ok(rmMelt[0] && rmMelt[1] === 'melting' && frames.size <= 3, `under reduced motion, 2 s of melting redraws the box at most once a second: ${frames.size} different frames, ${JSON.stringify(rmMelt)}`);
  eq(await rp.evaluate(() => { const p = window.sm.parts(), s = window.sm.now(), want = StatesParticles.counts(s.fMelt, s.fBoil), h = { solid: 0, liquid: 0, gas: 0 }; p.mode.forEach(m => { h[m]++; }); return JSON.stringify(h) === JSON.stringify(want); }), true, 'and on Pause the frame shows the state the model is in');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();

  /* ── 360 px wide: nothing scrolls sideways, and "°C" never sits on a line by itself ── */
  const np = await prepPage(browser, BASE, { width: 360, height: 740 });
  await np.goto(URL_PAGE);
  await settle(np, 300);
  for (const q of [0, 208.8, 1923.8, 3094]) {
    await np.evaluate(q => window.sm.setRun(q, 3094, 50, 1), q);
    const r = await np.evaluate(() => {
      const de = document.documentElement, alone = [];
      document.querySelectorAll('#outs dd, #limit').forEach(dd => {
        const n = dd.firstChild; if (!n || n.nodeType !== 3) return;
        const t = n.textContent;
        for (let i = t.indexOf('°C'); i > 1; i = t.indexOf('°C', i + 1)) {
          const a = document.createRange(); a.setStart(n, i - 2); a.setEnd(n, i - 1);
          const b = document.createRange(); b.setStart(n, i); b.setEnd(n, i + 2);
          if (Math.abs(a.getBoundingClientRect().top - b.getBoundingClientRect().top) > 2) alone.push(t);
        }
      });
      return { wide: de.scrollWidth - de.clientWidth, alone };
    });
    eq(r, { wide: 0, alone: [] }, `360 px, Q ${q}: no sideways scroll, "°C" on the line of its number`);
  }
  eq(np.__errs, [], 'no page or console errors at 360 px');
  await np.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-states-of-matter: ${passed} passed, ${failed} FAILED` : `smoke-states-of-matter: ${passed} passed`);
process.exit(failed ? 1 : 0);
