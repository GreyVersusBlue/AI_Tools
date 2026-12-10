// smoke-forces-and-motion.mjs — 140 Forces & Motion in a real browser (S06 part 1, AI-234).
//
//   node Tools/forces-and-motion/test/smoke-forces-and-motion.mjs   (npm run test:forces-motion-smoke)
//
// What it holds, for part 1 (the model, the cart, the arrows and the readouts): the page opens paused with the cart at
// rest at 0 m and the spec's defaults (2.0 kg, 4.0 N, smooth floor 0.10, pushing on), its readouts and arrows the
// model's (push 48 px, friction 1.96 N = 23.5 px, net 2.04 N = 24.5 px at 12 px per N; weight and normal equal); Step
// is 1/20 s and 20 of them give v 1.02 m/s; a 2 N push stays put with static friction 2.00 N and "Net force 0 N";
// the surface choice sets the friction coefficient and moving the slider makes it Custom; releasing the push gives
// "Slowing down: friction only", and with no friction "Constant speed"; a real run at 4x with no friction stops dead at
// 12 m ("Stopped: the end of the track pushes back"), and a push the other way starts it again; the cart's width follows its
// mass; the arrow scale shrinks for big forces and says so. THE LAYOUT, FOR EVERY STATE IN A SWEEP OF 1,404 (three
// masses, six pushes, three surfaces, pushing on and off, five positions, three velocities, less a cart moving into the end it is at): at 1280x720, 1920x1080
// and 1024x768, every SVG text is inside the picture, no two overlap, no arrow label sits on the cart, a wheel, a
// bumper or the position pointer, every arrow is inside the picture, and the side column's text is inside the column;
// at 1280x720 every scene text (since AI-269: ticks, key, scale, mass and arrow labels) and the side readouts are 24 px or
// more as drawn.
// At 360 px wide the page does not scroll sideways. Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only
// fonts.conf (as CI renders). Fullscreen; the snapshot is the whole stage; reduced motion opens paused at 1x; axe
// clean in both themes; nothing stored, nothing offsite. Exits 1 on any failure.
//
// Port 9187.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9187;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/140-forces-and-motion.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
/* the sweep: every combination below */
const SWEEP = { m: [0.5, 2, 5], F: [-10, -4, 0, 2, 4, 10], mu: [0, 0.1, 0.8], pushing: [true, false], x: [0, 0.3, 6, 11.7, 12], v: [0, 2, -2] };

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const readAll = () => Promise.all(['net', 'accel', 'vel', 'pos', 'friction', 'time'].map(readout));
  const status = () => page.textContent('#status');
  const arrows = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#svg [data-arrow]')].map(a => [a.dataset.arrow, [+a.dataset.dir, +a.dataset.len]])));
  const labels = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#svg .fm-label')].map(t => [t.dataset.label, t.textContent])));
  const setP = p => page.evaluate(p => window.fm.setParams(p), p);
  const setS = (x, v) => page.evaluate(([x, v]) => window.fm.set(x, v), [x, v]);

  /* ── opens paused at rest at 0 m, with the spec's defaults ── */
  eq(await page.evaluate(() => [window.loop.running, window.fm.state.x, window.fm.state.v, window.loop.time]), [false, 0, 0, 0], 'opens paused, the cart at rest at 0 m, time 0');
  eq(await page.evaluate(() => window.panel.values()), { mass: 2, push: 4, pushing: true, surface: 'smooth', mu: 0.1 }, 'the controls open at 2.0 kg, 4.0 N, pushing, smooth floor 0.10');
  eq(await readAll(), ['2.04 N right', '1.02 m/s² right', '0.00 m/s', '0.00 m', '1.96 N left', '0.00 s'], 'the readouts at the start: net 2.04 N, a 1.02 m/s², friction 1.96 N');
  eq(await status(), 'Speeding up', 'the status line: a 4 N push beats the 2.45 N limit, so it is speeding up');
  const a0 = await arrows();
  eq(a0.push, [1, 48], 'the push arrow points right, 4 N at 12 px per N = 48 px');
  eq(a0.friction, [-1, 23.5], 'friction points left, 1.96 N = 23.5 px');
  eq(a0.net, [1, 24.5], 'the net force points right, 2.04 N = 24.5 px');
  eq([a0.normal, a0.weight], [[-1, 30], [1, 30]], 'weight and normal force: equal, fixed, down and up');
  eq(await labels(), { push: 'Push 4.0 N', friction: 'Friction 1.96 N', net: 'Net force 2.04 N' }, 'each arrow is labelled with its size');
  eq([await page.textContent('#keyW'), await page.textContent('#keyN')], ['Weight 19.6 N down', 'Normal force 19.6 N up'], 'weight (N, not kg) and the normal force along the top, on two lines since AI-269');
  eq(await page.textContent('#massLabel'), '2.0 kg', 'the cart says its mass in kg');
  eq(await page.evaluate(() => [document.getElementById('scaleText').textContent, +document.getElementById('scaleBar').getAttribute('x2') - +document.getElementById('scaleBar').getAttribute('x1')]), ['Arrow for 5 N', 60], 'the scale: 5 N is 60 px');
  eq(await page.evaluate(() => +document.getElementById('cart').getAttribute('width')), 112, 'a 2 kg cart is 80 + 16 x 2 = 112 px wide');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-tick]')].map(t => t.textContent)), ['0', '2', '4', '6', '8', '10', '12 m'], 'the track is labelled in metres, 0 to 12');
  ok(/A 2.0 kg cart at 0.00 m, not moving. Push 4.0 N right, friction 1.96 N left, net force 2.04 N right. Speeding up./.test(await page.getAttribute('#svg', 'aria-label')), 'the picture describes itself');

  /* ── Step is 1/20 s; 20 of them are 1 s ── */
  await page.click('#step');
  eq(await page.evaluate(() => [window.loop.stepCount, window.loop.time.toFixed(4)]), [12, '0.0500'], 'Step is 12 steps of 1/240 s = 1/20 s');
  for (let i = 0; i < 19; i++) await page.click('#step');
  eq([await readout('time'), await readout('vel')], ['1.00 s', '1.02 m/s right'], 'after 1 s: v = 1.02 m/s');
  ok(near(await page.evaluate(() => window.fm.state.x), 0.51, 0.01), 'and x = about 0.51 m (a t^2 / 2)');
  ok(/1.02 m\/s right/.test(await page.evaluate(() => window.live.last())), 'Step announces where the cart is');

  /* ── a push under the friction limit: nothing moves ── */
  await page.click('#reset');
  await setP({ F: 2 });
  eq(await status(), 'Not moving: push is below the friction limit', 'a 2 N push under 2.45 N: not moving');
  eq(await labels(), { push: 'Push 2.0 N', friction: 'Friction 2.00 N', net: 'Net force 0 N' }, 'static friction matches the push, and the net force is 0');
  eq((await arrows()).net, undefined, 'no net force, no net arrow');
  eq(await readAll(), ['0.00 N', '0.00 m/s²', '0.00 m/s', '0.00 m', '2.00 N left', '0.00 s'], 'readouts: net 0, friction 2.00 N left');
  for (let i = 0; i < 20; i++) await page.click('#step');
  eq([await readout('pos'), await readout('time')], ['0.00 m', '1.00 s'], 'a second later it is still at 0 m');

  /* ── the surface and the friction coefficient ── */
  const surf = async v => { await page.check(`[data-sim-control="surface"] input[value="${v}"]`); };
  await surf('carpet');
  eq(await page.evaluate(() => [window.panel.get('mu'), window.fm.params().mu]), [0.5, 0.5], 'Carpet sets the coefficient to 0.50');
  await surf('ice');
  eq(await page.evaluate(() => window.fm.params().mu), 0.03, 'Ice: 0.03');
  await surf('none');
  eq(await page.evaluate(() => window.fm.params().mu), 0, 'No friction: 0');
  await page.evaluate(() => window.panel.set('mu', 0.37));
  eq(await page.evaluate(() => [window.panel.get('surface'), window.fm.params().mu]), ['custom', 0.37], 'moving the coefficient slider makes the surface Custom');
  await page.evaluate(() => window.panel.set('mu', 0.3));
  eq(await page.evaluate(() => window.panel.get('surface')), 'wood', 'and a coefficient that is a surface\'s names it again');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="mu"] input').max), '0.8', 'the coefficient never goes above 0.8');
  await page.evaluate(() => window.panel.set('mu', 5));
  eq(await page.evaluate(() => window.fm.params().mu), 0.8, 'a value past the end is held to 0.8');

  /* ── releasing the push ── */
  await setP({ m: 2, F: 4, mu: 0.1, pushing: true });
  await setS(4, 3);
  await page.evaluate(() => window.panel.set('pushing', false));
  eq(await status(), 'Slowing down: friction only', 'push released while moving: slowing down, friction only');
  eq((await arrows()).push, undefined, 'and no push arrow');
  eq(await readout('accel'), '0.98 m/s² left', 'a = -0.98 m/s² (friction 1.96 N on 2 kg)');
  await setP({ mu: 0 });
  eq([await status(), (await labels()).net], ['Constant speed', 'Net force 0 N'], 'with no friction: constant speed, no net force');
  for (let i = 0; i < 10; i++) await page.click('#step');
  eq(await readout('vel'), '3.00 m/s right', 'and the speed stays 3.00 m/s');
  await setS(4, 3);
  await setP({ mu: 0.1, pushing: true, F: -4 });
  eq(await status(), 'Slowing down: the push and friction both point against the motion', 'a push against the motion');
  eq([(await arrows()).push[0], (await arrows()).friction[0], (await arrows()).net[0]], [-1, -1, -1], 'push, friction and net all point left while it moves right');

  /* ── a real run at 4x with no friction stops dead at 12 m ── */
  await page.click('#reset');
  await setP({ m: 2, F: 4, mu: 0, pushing: true });
  await page.evaluate(() => window.loop.setSpeed(4));
  await page.click('#play');
  ok(await page.evaluate(() => window.loop.running), 'Play runs');
  eq(await page.textContent('#play'), 'Pause', 'and the button says Pause');
  await page.waitForFunction(() => !window.loop.running, null, { timeout: 30000 });
  eq(await page.evaluate(() => [window.fm.state.x, window.fm.state.v]), [12, 0], 'it stops dead at 12 m, v = 0');
  ok(near(await page.evaluate(() => window.loop.time), Math.sqrt(12), 0.05), 'after about sqrt(2 x 12 / 2) = 3.46 s: ' + await page.evaluate(() => window.loop.time));
  eq(await status(), 'Stopped: the end of the track pushes back', 'the status says the end of the track pushes back');
  ok(/end of the track/.test(await page.evaluate(() => window.live.last())), 'and it is announced');
  await page.click('#play');
  eq(await page.evaluate(() => window.loop.running), false, 'Play while held at the end starts nothing');
  await setP({ F: -4 });
  await page.click('#play');
  await settle(page, 300);
  ok(await page.evaluate(() => window.loop.running && window.fm.state.x < 12), 'a push the other way, and Play starts it moving left');
  await page.click('#play');
  await page.evaluate(() => window.loop.setSpeed(1));

  /* ── the cart's width and the arrow scale ── */
  await page.click('#reset');
  await setP({ m: 5, F: 10, mu: 0.8, pushing: true });
  eq(await page.evaluate(() => +document.getElementById('cart').getAttribute('width')), 160, 'a 5 kg cart is 160 px wide');
  eq(await page.textContent('#massLabel'), '5.0 kg', 'and says 5.0 kg');
  eq([await page.textContent('#keyW'), await page.textContent('#keyN')], ['Weight 49.0 N down', 'Normal force 49.0 N up'], 'weight 49.0 N');
  eq(await page.textContent('#scaleText'), 'Arrow for 20 N', 'big forces: the scale shrinks and says so');
  const big = await arrows();
  ok(near(big.push[1], 10 * 130 / 49.2, 0.06), 'the push arrow is 10 N at the shrunk scale: ' + big.push[1]);
  eq(await status(), 'Not moving: push is below the friction limit', 'a 10 N push on 5 kg of 0.8 floor (limit 49 N): not moving');
  await setP({ m: 0.5, F: 4, mu: 0.1 });
  eq(await page.evaluate(() => +document.getElementById('cart').getAttribute('width')), 88, 'a 0.5 kg cart is 88 px wide');

  /* ── the snapshot is the whole stage; fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  /* 1800 by 1200 since part 2 put the graphs under the scene (was 1800 by 600; smoke-fm-graphs.mjs holds the graphs) */
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, the scene and its graphs, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout, for every state in the sweep, at three sizes ── */
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate((SW) => {
      const out = [], small = [];
      let n = 0;
      const svg = document.getElementById('svg');
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      for (const m of SW.m) for (const F of SW.F) for (const mu of SW.mu) for (const pushing of SW.pushing) for (const x of SW.x) for (const v of SW.v) {
        if ((x === 0 && v < 0) || (x === 12 && v > 0)) continue;   /* a cart cannot be moving into the end it is at */
        window.fm.setParams({ m, F, mu, pushing });
        window.fm.set(x, v);
        n++;
        const tag = `m ${m} F ${F} mu ${mu} ${pushing ? 'on' : 'off'} x ${x} v ${v}`;
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const texts = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, label: t.classList.contains('fm-label') }));
        texts.forEach(t => { if (!inside(t.r, sr, 0.5)) out.push(tag + ': outside the picture: ' + t.s); });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        const shapes = [...svg.querySelectorAll('#cart, .fm-wheel, .fm-bumper, #pointer')].map(e => e.getBoundingClientRect());
        texts.filter(t => t.label).forEach(t => { if (shapes.some(r => hit(r, t.r))) out.push(tag + ': a label sits on the cart, a wheel, a bumper or the pointer: ' + t.s); });
        svg.querySelectorAll('[data-arrow]').forEach(a => { const r = a.getBoundingClientRect(); if (r.width && !inside(r, sr, 0.5)) out.push(tag + ': arrow outside the picture: ' + a.dataset.arrow); });
        if (sr.width >= 1100 || Math.abs(window.innerWidth - 1280) < 1) texts.forEach(t => { if (t.px < 24) small.push(tag + ': "' + t.s + '" ' + t.px.toFixed(1) + ' px'); });
        if (out.length > 20) break;
      }
      /* the side column: every text node's box inside the column, nothing scrolled sideways */
      const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
      if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
      const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
      for (let t; (t = walker.nextNode());) {
        const e = t.parentElement;
        if (!t.textContent.trim() || e.closest('[hidden]') || e.closest('.sim-sr')) continue;
        const range = document.createRange(); range.selectNodeContents(t);
        for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { out.push('side text outside the column: ' + t.textContent.trim().slice(0, 30)); break; }
      }
      const outsPx = [...document.querySelectorAll('#outs dt, #outs dd, #status')].map(e => parseFloat(getComputedStyle(e).fontSize));
      return { out, small, n, outsPx, scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth] };
    }, SWEEP);
    eq(res.out.slice(0, 10), [], `${w}x${h}: every text inside the picture, none overlapping, no label on the cart, over ${res.n} states`);
    eq(res.n, 1404, `${w}x${h}: the sweep covered every state (108 settings x 13 places and speeds)`);
    if (w === 1280) {
      /* every scene text, since AI-269 (the part 2 verifier measured the ticks, the scale and the weight line at 19.1 px and the mass at 22.5 px) */
      eq(res.small.slice(0, 8), [], '1280x720: every scene text (ticks, key, scale, mass, arrow labels) is 24 px or more as drawn');
      ok(res.outsPx.every(px => px >= 24), '1280x720: the status and side readouts are 24 px or more: ' + res.outsPx);
    }
    ok(res.scroll[0] <= res.scroll[1], `${w}x${h}: no sideways scroll (${res.scroll})`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }

  /* ── 360 px wide: nothing scrolls sideways ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 300);
  for (const p of [{ m: 5, F: -10, mu: 0.8 }, { m: 2, F: 4, mu: 0.1 }]) {
    await setP(p);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px: the page does not scroll sideways (${sw}) with ${JSON.stringify(p)}`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await setP({ m: 2, F: 4, mu: 0.1, pushing: true });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await setS(5, 1.5);
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await setS(5, 1.5);
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── reduced motion: opens paused, speed held to 1x, Step still moves it ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => [window.loop.running, window.fm.state.x]), [false, 0], 'under reduced motion the page opens paused at 0 m');
  await rp.evaluate(() => window.loop.setSpeed(4));
  eq(await rp.evaluate(() => window.loop.speed), 1, 'and the speed is held to 1x');
  await rp.click('#step');
  eq(await rp.evaluate(() => window.loop.time.toFixed(2)), '0.05', 'Step moves it on 1/20 s');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-forces-and-motion: ${passed} passed, ${failed} FAILED` : `smoke-forces-and-motion: ${passed} passed`);
process.exit(failed ? 1 : 0);
