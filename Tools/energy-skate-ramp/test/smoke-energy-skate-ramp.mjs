// smoke-energy-skate-ramp.mjs — 144 Energy Skate Ramp in a real browser (S17 parts 1 and 2, AI-238, AI-266).
//
//   node Tools/energy-skate-ramp/test/smoke-energy-skate-ramp.mjs   (npm run test:energy-skate-ramp-smoke)
//
// What it holds, for part 1 (the model, the half-pipe and the energy bars): the page opens paused with the skater at
// rest 5 m up the left wall, PE 2452.5 J and every other readout right, and its bars full potential and empty
// kinetic; Step moves on exactly 0.1 s; DRAGGING THE SKATER TO 5 M AND RELEASING starts the run, and it rises on the
// far side to 5 m (no friction) and never above it; the bars sum to the outline, and potential plus kinetic fill it,
// the whole way; the skater is keyboard-draggable (Up/Down 0.1 m of height, Shift 1 m, Left/Right along, Home and
// End the rims, Enter lets go) and is a named slider; the mass slider doubles every energy and moves nothing; the
// speed and height label and lines come and go with their toggle; the two predictions veil, and their reveals put
// the skater at 5 m on the far side and at the bottom at 9.90 m/s with 4905.0 J; fullscreen; the snapshot is the
// whole stage. THE LAYOUT, FOR EVERY STATE IT DRAWS (the skater at rest at 25 places along the track and at 13
// moments of a run from the rim, label on and off, 20 kg and 100 kg): at 1280x720, 1920x1080 and 1024x768 every SVG
// text is inside the picture and inside its own part (the track's, the bars', the label's box), no two overlap, and
// the side column's text is inside the column; at 1280x720 the bars' words and numbers, the title and the label are
// 24 px or more as drawn, and so is every other stage word (since AI-287: ticks, the note and "h = 0" were 17 to 19 px), and the readouts 24 px or more. At 360 px wide the
// page does not scroll sideways. Reduced motion: it opens paused, letting go does not play, and Step jumps the
// skater and the bars on 0.1 s. Axe clean in both themes; nothing stored; nothing offsite. Run it again with
// FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
// PART 2 (AI-266): each track from the "Track shape" choice (laid out to fit, a bumper only on Ramp then flat's far
// end, released with no friction it rises to its start height on the far side); "Place" (the Moon: PE = 405.0 J;
// Jupiter: 6197.5 J; the side note says the place and g); friction (the thermal bar fills as the other two empty,
// the three still fill the outline, and with friction the far-side rise is lower); the h = 0 line (a named slider:
// Down 0.1 m, End 2 m, Home and never above the lowest point; dragged with the mouse; every PE and the outline go up
// by m g d and the motion does not change); Play on a skater that would not move says why (at the bottom; held by
// friction); . and r work while the skater or the h = 0 line has focus; the playback speed output is "Playback
// speed", not "Speed"; the third question (friction) veils and its reveal shows thermal energy, the total kept. The
// layout sweep covers every track x h = 0 at the bottom and 2 m down x 20 kg on the Moon and 100 kg on Jupiter x
// label on and off, with friction in the runs, and 360 px is checked on every track.
// Exits 1 on any failure.
//
// Port 9211.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9211;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/144-energy-skate-ramp.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const READ = ['height', 'speed', 'pe', 'ke', 'eth', 'total', 'drift'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const readAll = () => Promise.all(READ.map(readout));
  const S = () => page.evaluate(() => { const s = window.er.now(); return { x: s.x, h: s.h, v: s.v, speed: s.speed, pe: s.pe, ke: s.ke, eth: s.eth, total: s.total, e0: s.e0, t: window.loop.time, running: window.loop.running }; });
  /* the bars as drawn: each segment's width, each outline's width */
  const barWidths = () => page.evaluate(() => {
    const w = sel => +document.querySelector(sel).getAttribute('width');
    const segs = id => [...document.querySelectorAll(`[data-row="${id}"] [data-seg]`)].map(r => +r.getAttribute('width'));
    return { pe: segs('pe')[0], ke: segs('ke')[0], eth: segs('eth')[0], total: segs('total'), outline: w('[data-outline="total"]'),
      outlines: ['pe', 'ke', 'eth', 'total'].map(id => w(`[data-outline="${id}"]`)) };
  });
  /* the skater's place on screen, from the model */
  const screenOf = (x, h) => page.evaluate(([x, h]) => {
    const svg = document.getElementById('svg'), r = svg.getBoundingClientRect(), k = r.width / 900;
    return [r.left + window.er.px(x) * k, r.top + window.er.py(h) * k];
  }, [x, h]);

  /* ── opens paused at 5 m ── */
  const s0 = await S();
  ok(!s0.running && s0.t === 0, 'opens paused, at time 0');
  ok(near(s0.h, 5, 1e-6) && s0.speed === 0 && s0.x < 6, 'the skater is at rest 5 m up the left wall');
  eq(await readAll(), ['5.00 m', '0.00 m/s', '2452.5 J', '0.0 J', '0.0 J', '2452.5 J', '0.00 percent'], 'the readouts at the start: PE = 50 x 9.81 x 5 = 2452.5 J');
  {
    const b = await barWidths(), G = await page.evaluate(() => window.er.geometry);
    eq(b.outlines, [G.BW, G.BW, G.BW, G.BW], 'every bar\'s outline is the starting total');
    eq([b.pe, b.ke, b.eth], [G.BW, 0, 0], 'the potential bar is full, kinetic and thermal empty');
    ok(near(b.total.reduce((a, c) => a + c, 0), b.outline, 0.15), 'the total bar fills its outline');
  }
  eq(await page.evaluate(() => [...document.querySelectorAll('#bars [data-value]')].map(t => t.textContent)), ['2452.5 J', '0.0 J', '0.0 J', '2452.5 J'], 'the bars say their joules');
  eq(await page.evaluate(() => [...document.querySelectorAll('#bars .er-bar-label')].map(t => t.textContent)), ['Potential', 'Kinetic', 'Thermal', 'Total'], 'the bars are named');
  eq(await page.evaluate(() => [document.getElementById('tagH').textContent, document.getElementById('tagV').textContent]), ['h = 5.00 m', 'v = 0.00 m/s'], 'the label says the height and the speed');
  ok(/A sliding skater, not a rolling ball\./.test(await page.evaluate(() => [...document.querySelectorAll('#notes text')].map(t => t.textContent).join(' '))), 'the stage says it is a sliding skater, not a rolling ball');
  eq(await page.evaluate(() => [document.getElementById('refLabel').textContent, +document.getElementById('refLine').getAttribute('y1')]), ['h = 0', await page.evaluate(() => Math.round(window.er.geometry.GY * 10) / 10)], 'the reference line h = 0 is at the track\'s lowest point');
  ok(/^A skater on a half-pipe, with energy bars\. The skater is 5\.00 m up the left side, not moving\. Potential energy 2452\.5 J, kinetic 0\.0 J, thermal 0\.0 J, total 2452\.5 J\.$/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'the picture describes itself');
  await settle(page, 400);
  ok(!(await S()).running, 'and it stays paused');

  /* ── Step is 0.1 s ── */
  await page.click('#step');
  const s1 = await S();
  ok(near(s1.t, 0.1, 1e-9) && !s1.running, 'Step moves on exactly 0.1 s and stays paused (t ' + s1.t + ')');
  ok(s1.h < 5 && s1.speed > 0 && s1.ke > 0, 'and the skater has started down');
  ok(/^The skater is .* m up the left side, moving at/.test(await page.evaluate(() => window.live.last())), 'Step is announced');
  {
    const b = await barWidths();
    ok(b.pe < b.outline && b.ke > 0 && near(b.pe + b.ke, b.outline, 0.3), 'the bars moved: potential down, kinetic up, together the outline');
  }
  await page.click('#reset');
  ok(near((await S()).h, 5, 1e-6) && (await S()).t === 0, 'Reset goes back to the start');

  /* ── drag the skater to 5 m and let go ── */
  await page.evaluate(() => window.er.setStart(window.RampModel.xAtHeight(window.er.track, 2, 'left'), true));
  eq(await readout('height'), '2.00 m', 'set at 2 m first');
  const x5 = await page.evaluate(() => window.RampModel.xAtHeight(window.er.track, 5, 'left'));
  const at2 = await page.evaluate(() => { const s = window.er.now(); return [s.x, s.h]; });
  const from = await screenOf(at2[0], at2[1]);
  const to = await screenOf(x5, 5);
  await page.mouse.move(from[0], from[1] - 20);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, from[1] - 20, { steps: 4 });
  await page.mouse.move(to[0], from[1] - 20, { steps: 6 });
  const dragged = await page.evaluate(() => { const s = window.er.now(); return [s.h, window.loop.running]; });
  ok(near(dragged[0], 5, 0.1) && !dragged[1], 'dragging moves the skater along the track to about 5 m, paused while held (h ' + dragged[0].toFixed(3) + ')');
  await page.mouse.up();
  ok(await page.evaluate(() => window.loop.running), 'letting go starts the run');
  await page.evaluate(() => window.loop.pause('user'));
  const run1 = await page.evaluate(() => {
    const low = window.er.track.lowest, s0 = window.er.now(), h0 = s0.h;
    let far = 0, top = 0, worst = 0, sums = 0, passed = false;
    for (let i = 0; i < 600; i++) {
      window.loop.step(8);
      const s = window.er.now();
      if (s.x > low.xTo) { far = Math.max(far, s.h); passed = true; }
      top = Math.max(top, s.h);
      worst = Math.max(worst, Math.abs(s.drift));
      /* the bars, as drawn */
      const segs = [...document.querySelectorAll('[data-row="total"] [data-seg]')].map(r => +r.getAttribute('width'));
      const outline = +document.querySelector('[data-outline="total"]').getAttribute('width');
      const pe = +document.querySelector('[data-row="pe"] [data-seg]').getAttribute('width'), ke = +document.querySelector('[data-row="ke"] [data-seg]').getAttribute('width');
      sums = Math.max(sums, Math.abs(segs.reduce((a, c) => a + c, 0) - outline), Math.abs(pe + ke - outline));
      if (passed && s.x < low.xFrom && s.v < 0) break;
    }
    return { h0, far, top, worst, sums };
  });
  ok(near(run1.far, run1.h0, 0.02 * run1.h0), `released at ${run1.h0.toFixed(3)} m with no friction, it rises on the far side to ${run1.far.toFixed(3)} m, the same height`);
  ok(run1.top <= run1.h0 + 1e-3, 'it never rises above its start');
  ok(run1.worst < 0.5, 'the total moved under 0.5 percent the whole way (' + run1.worst.toFixed(3) + ')');
  ok(run1.sums <= 0.005 * 280 + 0.15, 'every frame, the total bar\'s segments fill its outline and potential plus kinetic fill the outline, to within the 0.5 percent drift the spec allows (worst ' + run1.sums.toFixed(2) + ' px of 280)');

  /* ── the skater by keyboard ── */
  await page.evaluate(() => window.er.setStart(window.RampModel.xAtHeight(window.er.track, 5, 'left'), true));
  eq(await page.evaluate(() => { const k = document.getElementById('skater'); return [k.getAttribute('role'), k.getAttribute('tabindex'), !!k.getAttribute('aria-label')]; }), ['slider', '0', true], 'the skater is a focusable, named slider');
  await page.focus('#skater');
  await page.keyboard.press('ArrowUp');
  eq(await readout('height'), '5.10 m', 'Up raises the start 0.1 m');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  eq(await readout('height'), '4.90 m', 'Down lowers it 0.1 m');
  await page.keyboard.press('Shift+ArrowUp');
  eq(await readout('height'), '5.90 m', 'Shift with Up raises it 1 m');
  await page.keyboard.press('Shift+ArrowUp');
  eq(await readout('height'), '6.00 m', 'and no higher than the rim');
  ok(/^Start 6\.00 m up the left side\./.test(await page.evaluate(() => document.getElementById('skater').getAttribute('aria-valuetext'))), 'the slider says where the skater starts');
  const xBefore = (await S()).x;
  await page.keyboard.press('ArrowRight');
  ok(near((await S()).x, xBefore + 0.1, 1e-6), 'Right moves it 0.1 m along');
  await page.keyboard.press('End');
  ok(near((await S()).x, 12, 1e-6) && (await readout('height')) === '6.00 m', 'End puts it on the right rim');
  await page.keyboard.press('ArrowRight');
  ok(near((await S()).x, 12, 1e-6), 'Right at the right rim stays there (it used to step back)');
  await page.keyboard.press('Home');
  ok(near((await S()).x, 0, 1e-6), 'Home on the left rim');
  ok(!(await S()).running, 'moving it by keyboard does not start the run');
  await page.keyboard.press('Enter');
  ok((await S()).running, 'Enter lets go');
  await page.keyboard.press('Enter');
  ok(!(await S()).running, 'and Enter again pauses');

  /* ── mass ── */
  await page.evaluate(() => window.er.setStart(window.RampModel.xAtHeight(window.er.track, 5, 'left'), true));
  await page.evaluate(() => window.loop.step(240));
  const m50 = await S();
  await page.fill('[data-sim-control="mass"] input', '100');
  await page.dispatchEvent('[data-sim-control="mass"] input', 'input');
  const m100 = await S();
  ok(near(m100.pe, 2 * m50.pe, 1e-6) && near(m100.ke, 2 * m50.ke, 1e-6) && m100.x === m50.x, 'the mass slider at 100 kg doubles every energy and moves nothing');
  eq(await page.textContent('[data-sim-control="mass"] [data-sim-part="output"]'), '100 kg', 'and shows 100 kg');
  await page.evaluate(() => window.panel.set('mass', 50));
  await page.evaluate(() => { window.er.run.m = 50; });

  /* ── the label toggle ── */
  await page.click('[data-sim-control="show"] input');
  eq(await page.evaluate(() => ['tag', 'marks'].map(id => getComputedStyle(document.getElementById(id)).display)), ['none', 'none'], 'Show speed and height off: no label, no lines');
  await page.click('[data-sim-control="show"] input');
  eq(await page.evaluate(() => ['tag', 'marks'].map(id => getComputedStyle(document.getElementById(id)).display)), ['inline', 'inline'], 'on again: both back');

  /* ── the predictions ── */
  await page.click('#ask');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled') && window.outs.el.classList.contains('sim-veiled')), 'a question veils the picture and the readouts');
  ok(near((await S()).h, 5, 1e-6) && !(await S()).running, 'question 1 sets the skater at 5 m, paused');
  await page.evaluate(() => { window.gate.choose('same'); window.gate.reveal(); });
  {
    const s = await S();
    ok(s.x > 7.5 && near(s.h, 5, 0.02) && s.speed < 0.05, 'its reveal shows the skater stopped at 5 m on the far side (h ' + s.h.toFixed(3) + ')');
  }
  await page.click('#ask');
  await page.evaluate(() => window.gate.reveal());
  {
    const s = await S();
    eq([await readout('speed'), await readout('ke'), await page.textContent('[data-sim-control="mass"] [data-sim-part="output"]')], ['9.90 m/s', '4905.0 J', '100 kg'], 'question 2\'s reveal: 100 kg at the bottom, 9.90 m/s, KE 4905.0 J');
    ok(near(s.speed, 9.905, 0.01), 'the speed at the bottom is sqrt(2 g h) = 9.905 for 100 kg too');
  }
  ok(/9\.90 m\/s from 5 m/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the explanation');
  await page.evaluate(() => window.gate.close());
  await page.evaluate(() => { window.er.setRun(50, 5); });

  /* ── part 2: the playback speed output has its own name ── */
  eq(await page.evaluate(() => [document.getElementById('speed').getAttribute('aria-label'), document.querySelector('[data-sim-readout="speed"] dt').textContent]), ['Playback speed', 'Speed'], 'the playback speed output is "Playback speed", the readout "Speed"');

  /* ── part 2: the third question, friction ── */
  await page.click('#ask');
  ok(/Where does the "missing" energy go\?/.test(await page.evaluate(() => window.gate.el.textContent)), 'question 3 asks where the missing energy goes');
  eq(await page.evaluate(() => [window.er.run.mu, window.er.trackId, document.getElementById('svg').classList.contains('sim-veiled')]), [0.1, 'halfpipe', true], 'it sets friction 0.1 on the half-pipe and veils the picture');
  await page.evaluate(() => { window.gate.choose('thermal'); window.gate.reveal(); });
  {
    const s = await S();
    ok(s.eth > 100 && s.h < 5 - 0.5 && near(s.total, s.e0, 0.005 * s.e0) && s.x > 7.5 && s.speed < 0.05, `its reveal: the skater stops on the far side below 5 m (${s.h.toFixed(2)} m), ${s.eth.toFixed(0)} J of thermal energy, the total kept`);
    ok(/It becomes thermal energy/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the explanation');
    ok(!/used up/i.test(await page.evaluate(() => window.gate.el.textContent)), 'which never says energy is used up');
  }
  await page.evaluate(() => window.gate.close());
  await page.evaluate(() => { window.er.setRun(50, 5); });
  eq(await page.evaluate(() => [window.er.run.mu, window.panel.get('mu')]), [0, 0], 'setRun puts friction back to 0');

  /* ── part 2: the tracks ── */
  for (const [id, h0] of [['hill', 2.8], ['rampflat', 5], ['halfpipe', 5]]) {
    await page.click(`[data-sim-control="track"] input[value="${id}"]`);
    const t = await page.evaluate(() => ({ id: window.er.trackId, h: window.er.now().h, running: window.loop.running, t: window.loop.time,
      bumpers: [...document.querySelectorAll('[data-bumper]')].map(b => b.getAttribute('data-bumper')),
      right: window.er.px(window.er.track.xMax), label: document.getElementById('svg').getAttribute('aria-label') }));
    ok(t.id === id && near(t.h, h0, 1e-6) && !t.running && t.t === 0, `${id}: chosen, the skater at rest ${h0} m up the left side (h ${t.h.toFixed(3)})`);
    eq(t.bumpers, id === 'rampflat' ? ['right'] : [], `${id}: a bumper only where a moving skater can reach an end`);
    ok(t.right <= 568 + 0.01, `${id}: the whole track fits the track area (right end ${t.right.toFixed(1)})`);
    const r = await page.evaluate(() => {
      const T = window.er.track, low = T.lowest, h0 = window.er.now().h; let far = 0, top = 0, sums = 0, worst = 0, crossed = false;
      for (let i = 0; i < 700; i++) {
        window.loop.step(8);
        const s = window.er.now();
        if (s.x > low.xTo + 0.5) { far = Math.max(far, s.h); crossed = true; }
        top = Math.max(top, s.h); worst = Math.max(worst, Math.abs(s.drift));
        const segs = [...document.querySelectorAll('[data-row="total"] [data-seg]')].map(q => +q.getAttribute('width'));
        sums = Math.max(sums, Math.abs(segs.reduce((a, c) => a + c, 0) - 280));
        if (crossed && s.v < 0 && s.x < low.xFrom) break;
      }
      return { h0, far, top, sums, worst };
    });
    if (id !== 'rampflat') ok(near(r.far, r.h0, 0.02 * r.h0), `${id}, no friction: it rises on the far side to ${r.far.toFixed(3)} m, its start height ${r.h0.toFixed(3)}`);
    else ok(r.far === 0 || r.far < 0.01, 'rampflat: the far side is flat, at h = 0');
    ok(r.top <= r.h0 + 1e-3 && r.worst < 0.5 && r.sums <= 0.005 * 280 + 0.2, `${id}: never above its start, total within 0.5 percent (${r.worst.toFixed(3)}), the total bar fills its outline`);
    await page.click('#reset');
  }
  eq(await page.evaluate(() => /^A skater on a half-pipe, with energy bars\./.test(document.getElementById('svg').getAttribute('aria-label'))), true, 'the picture names the track it shows');
  /* the hill by keyboard: Up from the valley floor stays in the valley */
  await page.click('[data-sim-control="track"] input[value="hill"]');
  await page.evaluate(() => window.er.setStart(1.7, true));
  await page.focus('#skater');
  await page.keyboard.press('ArrowUp');
  {
    const s = await S();
    ok(near(s.h, 0.85, 0.005) && Math.abs(s.x - 1.7) < 1, `hill: Up from the valley floor goes 0.1 m up the valley's side (x ${s.x.toFixed(2)}, h ${s.h.toFixed(3)})`);
  }
  await page.click('[data-sim-control="track"] input[value="halfpipe"]');

  /* ── part 2: places ── */
  for (const [id, pe, word] of [['moon', '405.0 J', 'the Moon (g = 1.62 m/s²)'], ['jupiter', '6197.5 J', 'Jupiter (g = 24.79 m/s², at its cloud tops: it has no solid ground)'], ['mars', '927.5 J', 'Mars (g = 3.71 m/s²)'], ['earth', '2452.5 J', 'Earth (g = 9.81 m/s²)']]) {
    await page.click(`[data-sim-control="place"] input[value="${id}"]`);
    eq([await readout('pe'), await readout('height'), (await S()).t], [pe, '5.00 m', 0], `${id}: back to the start, PE = 50 g 5 = ${pe}`);
    ok((await page.textContent('#note')).includes(word), `${id}: the side note says ${word}`);
  }
  {
    await page.click('[data-sim-control="place"] input[value="moon"]');
    const v = await page.evaluate(() => { const low = window.er.track.lowest; for (let i = 0; i < 4000; i++) { window.loop.step(1); if (window.er.now().x >= low.x) break; } return window.er.now().speed; });
    ok(near(v, 4.02, 0.01), 'on the Moon the speed at the bottom is sqrt(2 x 1.62 x 5) = 4.02 (' + v.toFixed(3) + ')');
    await page.click('[data-sim-control="place"] input[value="earth"]');
  }

  /* ── part 2: friction ── */
  await page.fill('[data-sim-control="mu"] input', '0.1');
  await page.dispatchEvent('[data-sim-control="mu"] input', 'input');
  eq([await page.evaluate(() => window.er.run.mu), await page.textContent('[data-sim-control="mu"] [data-sim-part="output"]')], [0.1, '0.10'], 'the friction slider sets 0.10');
  ok((await page.textContent('#note')).includes('with friction (coefficient 0.10)'), 'and the side note says so');
  await page.click('#reset');
  {
    const f = await page.evaluate(() => {
      const w = id => +document.querySelector(`[data-row="${id}"] [data-seg]`).getAttribute('width');
      const out = [];
      for (let i = 0; i < 6; i++) {
        window.loop.step(480);
        const segs = [...document.querySelectorAll('[data-row="total"] [data-seg]')].map(q => +q.getAttribute('width'));
        out.push({ pe: w('pe'), ke: w('ke'), th: w('eth'), sum: segs.reduce((a, c) => a + c, 0), eth: window.er.now().eth, drift: window.er.now().drift });
      }
      return out;
    });
    ok(f.every((x, i) => i === 0 || x.th >= f[i - 1].th) && f[5].th > 100, 'with friction the thermal bar fills, second by second (' + f.map(x => x.th.toFixed(0)).join(', ') + ' px)');
    ok(f.every(x => near(x.pe + x.ke + x.th, 280, 0.005 * 280 + 0.3) && near(x.sum, 280, 0.005 * 280 + 0.3)), 'and potential, kinetic and thermal together still fill the outline, as does the total bar');
    ok(f.every(x => Math.abs(x.drift) < 0.5), 'PE + KE + thermal within 0.5 percent of the start the whole way');
    ok(/^\d+\.\d J$/.test(await readout('eth')) && parseFloat(await readout('eth')) > 1000, 'the thermal readout counts it: ' + await readout('eth'));
  }
  /* Play where friction holds the skater: it says why */
  await page.fill('[data-sim-control="mu"] input', '0.3');
  await page.dispatchEvent('[data-sim-control="mu"] input', 'input');
  await page.evaluate(() => window.er.setStart(4.3, true));
  {
    const sl = await page.evaluate(() => [Math.abs(window.er.now().slope), window.er.now().h]);
    ok(sl[0] < 0.3 && sl[1] > 0.005, 'a place on the half-pipe gentler than friction 0.3 (slope ' + sl[0].toFixed(3) + ')');
  }
  await page.click('#play');
  eq(await page.evaluate(() => [window.loop.running, window.loop.time]), [false, 0], 'Play there does not start the run');
  ok(/^Friction holds the skater still here/.test(await page.evaluate(() => window.live.last())), 'and says friction holds it');
  await page.fill('[data-sim-control="mu"] input', '0');
  await page.dispatchEvent('[data-sim-control="mu"] input', 'input');
  /* Play at the bottom: the friendly message (the part 1 verifier found it never showed) */
  await page.evaluate(() => window.er.setStart(6, true));
  await page.click('#play');
  eq(await page.evaluate(() => [window.loop.running, window.loop.time]), [false, 0], 'Play with the skater at the bottom does not start the run');
  eq(await page.evaluate(() => window.live.last()), 'The skater is resting at the bottom. Drag it up the track to give it energy.', 'and says to drag it up');
  await page.click('#step');
  eq(await page.evaluate(() => window.live.last()), 'The skater is resting at the bottom. Drag it up the track to give it energy.', 'Step says the same');

  /* ── part 2: the h = 0 line ── */
  await page.evaluate(() => { window.er.setRun(50, 5); });
  eq(await page.evaluate(() => { const k = document.getElementById('refLayer'); return [k.getAttribute('role'), k.getAttribute('tabindex'), !!k.getAttribute('aria-label'), k.getAttribute('aria-valuetext')]; }), ['slider', '0', true, 'h = 0 is at the track\'s lowest point.'], 'the h = 0 line is a focusable, named slider that says where it is');
  await page.focus('#refLayer');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown');
  eq([await readout('height'), await readout('pe'), await readout('ke'), await readout('total')], ['6.00 m', '2943.0 J', '0.0 J', '2943.0 J'], 'Down ten times: h = 0 is 1 m lower, h 6.00 m, PE and the total up by 50 x 9.81 x 1 = 490.5 J');
  eq(await page.evaluate(() => document.getElementById('refLayer').getAttribute('aria-valuetext')), 'h = 0 is 1.0 m below the track\'s lowest point.', 'and the slider says so');
  {
    const g = await page.evaluate(() => [+document.getElementById('refLine').getAttribute('y1'), window.er.geometry.GY + window.er.geometry.K]);
    ok(near(g[0], g[1], 0.11), 'the line is drawn 1 m under the lowest point');
    const ticks = await page.evaluate(() => [...document.querySelectorAll('#grid [data-tick]')].map(t => t.textContent));
    eq(ticks[0], '0 m', 'and the grid counts heights up from it, 0 m first');
  }
  await page.keyboard.press('End');
  eq(await readout('height'), '7.00 m', 'End: 2 m down, h 7.00 m');
  await page.keyboard.press('ArrowDown');
  eq(await readout('height'), '7.00 m', 'Down at 2 m stays there (it used to step back up)');
  await page.keyboard.press('Shift+ArrowUp');
  eq(await readout('height'), '6.50 m', 'Shift with Up: 0.5 m up');
  await page.keyboard.press('Home');
  eq(await readout('height'), '5.00 m', 'Home: back to the lowest point');
  await page.keyboard.press('ArrowUp');
  eq([await readout('height'), await readout('pe')], ['5.00 m', '2452.5 J'], 'and never above it, so PE is never negative');
  /* the line moved mid-run changes the energies, not the motion */
  {
    await page.evaluate(() => window.loop.step(300));
    const a = await S();
    await page.keyboard.press('End');
    const b = await S();
    ok(b.x === a.x && near(b.ke, a.ke, 1e-9) && near(b.pe - a.pe, 50 * 9.81 * 2, 1e-6) && near(b.e0 - a.e0, 50 * 9.81 * 2, 1e-6), 'moved mid-run: the place and KE stay, PE and the starting total both go up 981 J');
    await page.evaluate(() => window.loop.step(300));
    ok(Math.abs((await page.evaluate(() => window.er.now().drift))) < 0.5, 'and the total still holds as it runs on');
  }
  /* by mouse, from the start again (5 m up, at rest) */
  await page.keyboard.press('Home');
  await page.evaluate(() => { window.er.setRun(50, 5); });
  {
    const at = await page.evaluate(() => { const svg = document.getElementById('svg'), r = svg.getBoundingClientRect(), k = r.width / 900, g = window.er.geometry; return { x: r.left + 300 * k, y: r.top + g.GY * k, k, K: g.K }; });
    await page.mouse.move(at.x, at.y + 2);
    await page.mouse.down();
    await page.mouse.move(at.x, at.y + 2 + 1.5 * at.K * at.k, { steps: 6 });
    await page.mouse.up();
    eq(await page.evaluate(() => window.er.state.refBelow), 1.5, 'dragging the line 1.5 m down with the mouse puts h = 0 1.5 m down');
    eq(await readout('height'), '6.50 m', 'and the height reads 6.50 m');
  }
  await page.focus('#refLayer');
  await page.keyboard.press('Home');

  /* ── part 2: . r p while a handle has focus ── */
  for (const sel of ['#skater', '#refLayer']) {
    await page.evaluate(() => { window.er.setRun(50, 5); });
    await page.focus(sel);
    await page.keyboard.press('.');
    eq(await page.evaluate(() => Math.round(window.loop.time * 1000) / 1000), 0.1, `with ${sel} focused, . steps 0.1 s`);
    await page.keyboard.press('r');
    eq(await page.evaluate(() => window.loop.time), 0, `with ${sel} focused, r resets`);
  }
  await page.focus('#refLayer');
  await page.keyboard.press(' ');
  ok(await page.evaluate(() => window.loop.running), 'with the h = 0 line focused, Space plays');
  await page.keyboard.press(' ');
  ok(!(await page.evaluate(() => window.loop.running)), 'and Space again pauses');

  /* ── snapshot, fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout holds, for every state it draws ── */
  /* every track; the skater at rest at 13 places along it and at 8 moments of a run from the left rim (with friction
     0.1 in the runs); h = 0 at the lowest point and 2 m down; 20 kg on the Moon and 100 kg on Jupiter (the smallest and the
     largest numbers the bars and readouts show) */
  const STATES = [];
  for (let i = 0; i <= 12; i++) STATES.push({ f: i / 12, t: 0 });
  for (let i = 1; i <= 8; i++) STATES.push({ f: 0, t: i * 0.45, mu: 0.1 });
  const SCENES = [];
  for (const track of ['halfpipe', 'hill', 'rampflat']) for (const ref of [0, 2]) for (const [mass, place] of [[20, 'moon'], [100, 'jupiter']]) SCENES.push({ track, ref, mass, place });
  const setScene = sc => page.evaluate(sc => {
    if (window.er.trackId !== sc.track) window.er.setTrack(sc.track, true);
    if (window.er.state.place !== sc.place) { window.panel.set('place', sc.place, { silent: true }); window.er.setPlace(sc.place, true); }
    window.panel.set('mass', sc.mass);
    window.er.setRefBelow(sc.ref, true);
  }, sc);
  const setState = st => page.evaluate(st => {
    const T = window.er.track;
    window.er.setFriction(st.mu || 0, true);
    window.er.setStart(T.xMin + (T.xMax - T.xMin) * st.f, true);
    if (st.t) window.loop.step(Math.round(st.t * 480));
  }, st);
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const show of [true, false]) {
      if (await page.evaluate(() => window.er.state.show) !== show) await page.click('[data-sim-control="show"] input');
      for (const sc of SCENES) {
        await setScene(sc);
        for (const st of STATES) {
          await setState(st);
          const m = await page.evaluate(() => {
            const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900, g = window.er.geometry;
            const box = (x, y, wd, ht) => ({ left: sr.left + x * k, top: sr.top + y * k, right: sr.left + (x + wd) * k, bottom: sr.top + (y + ht) * k });
            const BIG = ['er-title', 'er-bar-label', 'er-bar-value', 'er-tag'];
            const shown = t => t.textContent.trim() && !t.closest('[style*="display: none"]');
            const texts = [...svg.querySelectorAll('text')].filter(shown).map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, big: BIG.some(c => t.classList.contains(c)) }));
            const out = [];
            const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
            const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
            const trackArea = box(0, 0, g.TRACK_R + 4, 600), barArea = box(g.BX, 0, 900 - g.BX, 600);
            /* the track itself (and its bumper) inside the track area */
            const tl = document.getElementById('trackLine').getBoundingClientRect();
            if (!inside(tl, trackArea, 4)) out.push('the track leaves the track area');
            const tagRect = document.getElementById('tagBox').getBoundingClientRect();
            texts.forEach(x => {
              if (!inside(x.r, sr, 0.5)) out.push('outside the picture: ' + x.s);
              const where = x.t.closest('#bars') ? ['the bars', barArea] : x.t.closest('#tag') ? ['the label box', tagRect] : ['the track area', trackArea];
              if (!inside(x.r, where[1], 0.5)) out.push(`outside ${where[0]}: ${x.s}`);
            });
            for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
            /* the label's box is inside the track area and covers no other text */
            if (texts.some(x => x.t.closest('#tag'))) {
              if (!inside(tagRect, trackArea, 0.5)) out.push('the label box leaves the track area');
              texts.filter(x => !x.t.closest('#tag')).forEach(x => { if (hit(x.r, tagRect)) out.push('the label box covers: ' + x.s); });
            }
            /* every bar is inside its outline (a hair over is allowed for the drift) */
            [...svg.querySelectorAll('[data-row]')].forEach(row => {
              const o = row.querySelector('[data-outline]').getBoundingClientRect();
              row.querySelectorAll('[data-seg]').forEach(sg => { const r = sg.getBoundingClientRect(); if (r.width && r.right > o.right + 0.02 * o.width) out.push('a bar past its outline: ' + row.getAttribute('data-row')); });
            });
            /* the side column */
            const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
            if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
            const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
            for (let nd; (nd = walker.nextNode());) {
              const pe = nd.parentElement;
              if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
              const range = document.createRange(); range.selectNodeContents(nd);
              for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { out.push('side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
            }
            const sizes = texts.map(x => ({ s: x.s, px: x.px, big: x.big }));
            const sidePx = [...document.querySelectorAll('#outs dt, #outs dd')].map(e2 => parseFloat(getComputedStyle(e2).fontSize));
            return { out, sizes, sidePx, k };
          });
          const tag = `${w}x${h} ${show ? 'label' : 'no label'} ${sc.track} ref ${sc.ref} ${sc.mass} kg ${sc.place} at ${st.f.toFixed(2)} t ${st.t}`;
          m.out.forEach(o => bad.push(`${tag}: ${o}`));
          if (w === 1280) {
            m.sizes.filter(s => s.px < 24).forEach(s => bad.push(`${tag}: "${s.s}" is ${s.px.toFixed(1)} px as drawn (scale ${m.k.toFixed(3)})`));
            m.sidePx.filter(px => px < 24).forEach(px => bad.push(`${tag}: a readout is ${px} px`));
          }
        }
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: every text inside its place, none overlapping, for all ${STATES.length} states x ${SCENES.length} scenes x label on/off (${bad.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  if (!(await page.evaluate(() => window.er.state.show))) await page.click('[data-sim-control="show"] input');
  await setScene({ track: 'halfpipe', ref: 0, mass: 50, place: 'earth' });
  await page.evaluate(() => { window.er.setRun(50, 5); });

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const track of ['halfpipe', 'hill', 'rampflat']) {
    await setScene({ track, ref: 2, mass: 100, place: 'jupiter' });
    for (const st of [{ f: 0, t: 0 }, { f: 0, t: 0.9 }, { f: 1, t: 0 }]) {
      await setState(st);
      const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `360 px wide, ${track} at ${st.f} t ${st.t}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
    }
  }
  await setScene({ track: 'halfpipe', ref: 0, mass: 50, place: 'earth' });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => { window.er.setRun(50, 5); });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => window.loop.step(300));
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => window.loop.step(300));
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── reduced motion: opens paused, letting go does not play, Step jumps the skater and the bars ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => [window.loop.running, window.loop.time, document.getAnimations().length]), [false, 0, 0], 'under reduced motion it opens paused with nothing animating');
  await rp.focus('#skater');
  await rp.keyboard.press('ArrowDown');
  await rp.keyboard.press('Enter');
  eq(await rp.evaluate(() => window.loop.running), false, 'letting go does not start the run');
  ok(/Press Step or Play to let go/.test(await rp.evaluate(() => window.live.last())), 'and says how to start it');
  const before = await rp.evaluate(() => [window.er.now().x, +document.querySelector('[data-row="pe"] [data-seg]').getAttribute('width')]);
  await rp.click('#step');
  const after = await rp.evaluate(() => [window.er.now().x, +document.querySelector('[data-row="pe"] [data-seg]').getAttribute('width'), window.loop.time, window.loop.running]);
  ok(after[0] > before[0] && after[1] < before[1] && near(after[2], 0.1, 1e-9) && !after[3], 'Step jumps the skater and the bars on 0.1 s and stays paused');
  await settle(rp, 300);
  eq(await rp.evaluate(() => [window.loop.time, document.getAnimations().length]), [after[2], 0], 'and nothing moves after it');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-energy-skate-ramp: ${passed} passed, ${failed} FAILED` : `smoke-energy-skate-ramp: ${passed} passed`);
process.exit(failed ? 1 : 0);
