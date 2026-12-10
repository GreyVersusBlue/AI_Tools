// smoke-fm-graphs.mjs — 140 Forces & Motion's live graphs in a real browser (S06 part 2, AI-262).
//
//   node Tools/forces-and-motion/test/smoke-fm-graphs.mjs   (npm run test:fm-graphs-smoke)
//
// What it holds: the page opens with two graphs under the scene, position and velocity against time (SimKit.plot
// canvases, 450 by 300 logical px each, so the stage is 900 by 600), the time axis 0 to 10 s. The graphs draw during
// play (points are kept and the canvases gain ink). THE PAGE'S OWN RECORDER AGAINST THE MODEL: for 60 seeded runs
// (every kind: speeding up, stuck under the static limit, coasting to a stop on friction, stopped dead at 12 m and at
// 0 m, no friction, the push released or reversed part way), driven through the page's loop, every point the page
// kept is replayed with ForcesModel from the start: x and v exactly what the model stepped to and a its acceleration
// in that state, every 1/60 s and every step the cart stopped on present, and the last point given to the graphs the
// cart's present state. A real run under Play is checked the same way. A setting changed while paused leaves two
// points at that time (the acceleration jumps). "Show acceleration graph" adds a third graph (300 px each) and takes
// it away. THE LAYOUT OF THE GRAPHS' TEXT, measured (every fillText is recorded with its measureText box): for two
// and three graphs, at 1280x720, 1920x1080 and 1024x768, over states with the axis at 0-10 s and at 16-26 s,
// positive and negative velocities and accelerations, every text is inside its canvas, no two overlap, the legend's
// line sample touches no text, and at 1280x720 every graph text is 24 px or more as drawn. The stage is whole on
// screen; the snapshot is 1800 by 1200; fullscreen; at 360 px wide nothing scrolls sideways with three graphs.
// Reduced motion: opens paused with the whole run on the time axis, and the graphs are not redrawn while it plays,
// only on pause and Step. Axe clean with three graphs, both themes. Nothing stored, nothing offsite.
// Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Exits 1 on any failure.
//
// Port 9345.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9345;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/140-forces-and-motion.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* every fillText on a canvas since its last clearRect, with its box from measureText (logical px) */
const INSTRUMENT = () => {
  const P = CanvasRenderingContext2D.prototype;
  const clear = P.clearRect, fill = P.fillText;
  window.__texts = new Map();
  P.clearRect = function (x, y, w, h) { window.__texts.set(this.canvas, []); return clear.call(this, x, y, w, h); };
  P.fillText = function (text, x, y) {
    const m = this.measureText(text);
    const list = window.__texts.get(this.canvas) || [];
    list.push({ text: String(text), x, y, align: this.textAlign, baseline: this.textBaseline, font: parseFloat(this.font),
      l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent });
    window.__texts.set(this.canvas, list);
    return fill.apply(this, arguments);
  };
};

/* in the page: replay the model from the start of the run and hold every point the page kept to it */
const REPLAY = ({ start, plan, total }) => {
  const M = window.ForcesModel;
  let S = { x: start.x, v: start.v }, P = M.clampParams(plan[0].p), next = 1;
  const at = [{ x: S.x, v: S.v, a: M.forces(S, P).a }], extra = {};
  for (let k = 1; k <= total; k++) {
    if (next < plan.length && plan[next].at === k - 1) {
      P = M.clampParams(Object.assign({}, P, plan[next].p));
      extra[k - 1] = { x: S.x, v: S.v, a: M.forces(S, P).a };
      next++;
    }
    /* held at an end the page's loop takes no step (its until()), and nor does the replay */
    if (M.forces(S, P).regime === 'end') { for (let j = k; j <= total; j++) at[j] = null; break; }
    const n = M.step({ x: S.x, v: S.v, t: 0 }, P, M.DT);
    S = { x: n.x, v: n.v };
    at[k] = { x: S.x, v: S.v, a: M.forces(S, P).a };
  }
  const bad = [], seen = {};
  const data = window.rec.data();
  const same = (d, w) => w && d.vals.x === w.x && d.vals.v === w.v && d.vals.a === w.a;
  for (const d of data) {
    const n = d.vals.n;
    if (d.t !== n * M.DT) bad.push(`point ${n} at ${d.t}`);
    if (!same(d, at[n]) && !same(d, extra[n])) bad.push(`point ${n}: page ${JSON.stringify(d.vals)}, model ${JSON.stringify(at[n])}`);
    seen[n] = true;
  }
  const steps = window.loop.stepCount;
  for (let k = 0; k <= steps; k++) {
    const stop = k > 0 && at[k - 1] && at[k] && Math.abs(at[k - 1].v) > 1e-9 && Math.abs(at[k].v) <= 1e-9;
    if ((k % 4 === 0 || stop) && !seen[k]) bad.push(`step ${k}${stop ? ' (stopped)' : ''} not kept`);
  }
  const lastReal = window.lastView[window.lastView.length - 2];
  const cur = at[steps];
  if (!(cur && lastReal && lastReal.t === window.loop.time && lastReal.vals.x === window.fm.state.x && lastReal.vals.v === window.fm.state.v && lastReal.vals.x === cur.x && lastReal.vals.v === cur.v))
    bad.push('the graphs do not end at the present state: ' + JSON.stringify(lastReal) + ' / ' + JSON.stringify(cur));
  const tail = window.lastView[window.lastView.length - 1];
  if (!(Number.isInteger(tail.t) && Object.keys(tail.vals).length === 0)) bad.push('the time axis does not end on a whole second: ' + JSON.stringify(tail));
  const stops = [];
  for (let k = 1; k <= steps; k++) if (at[k - 1] && at[k] && Math.abs(at[k - 1].v) > 1e-9 && at[k].v === 0) stops.push(k);
  return { bad, points: data.length, steps, stops, endX: window.fm.state.x };
};

/* the text on every visible graph canvas, checked: inside, no overlaps, the legend's line clear, drawn size */
const LAYOUT = () => {
  const out = [];
  let minPx = Infinity;
  for (const c of document.querySelectorAll('#graphs canvas:not([hidden])')) {
    const W = +c.getAttribute('data-sim-w'), H = +c.getAttribute('data-sim-h');
    const k = c.getBoundingClientRect().width / W;
    const texts = (window.__texts.get(c) || []).map(t => ({ ...t }));
    if (texts.length < 6) out.push(c.id + ': only ' + texts.length + ' texts drawn');
    const boxes = texts.map(t => ({ s: t.text, l: t.l, r: t.r, t: t.t, b: t.b }));
    /* the legend is the text drawn right-aligned at the very top; its line sample is 34 px, 6 px to its left */
    texts.forEach(t => {
      if (t.align === 'right' && t.y === 0 && t.baseline === 'top') boxes.push({ s: 'legend line of ' + t.text, l: t.l - 6 - 34 - 2, r: t.l - 6, t: t.font * 0.55 - 2, b: t.font * 0.55 + 2, line: true });
      minPx = Math.min(minPx, t.font * k);
    });
    boxes.forEach(b => { if (b.l < -0.5 || b.r > W + 0.5 || b.t < -0.5 || b.b > H + 0.5) out.push(`${c.id}: "${b.s}" outside the canvas (${b.l.toFixed(1)}..${b.r.toFixed(1)}, ${b.t.toFixed(1)}..${b.b.toFixed(1)})`); });
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.line && b.line) continue;
      if (a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5) out.push(`${c.id}: "${a.s}" overlaps "${b.s}"`);
    }
  }
  return { out, minPx };
};

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.addInitScript(INSTRUMENT);
  await page.goto(URL_PAGE);
  await settle(page, 300);

  /* ── opens with two graphs ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('#graphs canvas')].map(c => [c.id, c.hidden, c.getAttribute('data-sim-w'), c.getAttribute('data-sim-h')])),
    [['graphPos', false, '450', '300'], ['graphVel', false, '450', '300'], ['graphAcc', true, null, null]], 'two graphs, 450 by 300 each; the acceleration graph hidden and not drawn');
  eq(await page.evaluate(() => [...document.querySelectorAll('#graphs canvas:not([hidden])')].map(c => [c.getAttribute('role'), c.getAttribute('aria-label')])),
    [['img', 'Graph of the cart\'s position against time, in seconds'], ['img', 'Graph of the cart\'s velocity against time, in seconds']], 'each graph is an image with a name');
  eq(await page.evaluate(() => window.graphs.map(g => [g.id, g.plot.range().x0, g.plot.range().x1])), [['pos', 0, 10], ['vel', 0, 10]], 'the time axis runs 0 to 10 s');
  const posLabels = await page.evaluate(() => (window.__texts.get(document.getElementById('graphPos')) || []).map(t => t.text));
  ok(['Time (s)', 'Position (m)', 'x'].every(s => posLabels.includes(s)), 'the position graph says Position (m), Time (s) and its line: ' + posLabels);
  const stageBox = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return r.width / r.height; });
  ok(Math.abs(stageBox - 1.5) < 0.02, 'the stage is 3:2 (900 by 600): ' + stageBox.toFixed(3));

  /* ── the graphs draw during play ── */
  const ink = id => page.evaluate(id => {
    const c = document.getElementById(id), x = c.getContext('2d');
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  }, id);
  const ink0 = [await ink('graphPos'), await ink('graphVel')];
  await page.evaluate(() => window.loop.setSpeed(2));
  await page.click('#play');
  await page.waitForFunction(() => window.loop.time > 1.5, null, { timeout: 15000 });
  const mid = await page.evaluate(() => [window.rec.size(), window.lastView.length]);
  ok(mid[0] > 60 && mid[1] > 60, 'during play the page keeps points and gives them to the graphs: ' + mid);
  const ink1 = [await ink('graphPos'), await ink('graphVel')];
  ok(ink1[0] > ink0[0] + 200 && ink1[1] > ink0[1] + 200, `the graphs gain ink as the cart runs (${ink0} -> ${ink1})`);
  await page.waitForFunction(() => !window.loop.running, null, { timeout: 30000 }).catch(() => {});
  if (await page.evaluate(() => window.loop.running)) await page.click('#play');
  const live = await page.evaluate(REPLAY, { start: { x: 0, v: 0 }, plan: [{ p: { m: 2, F: 4, mu: 0.1, pushing: true } }], total: await page.evaluate(() => window.loop.stepCount) });
  eq(live.bad.slice(0, 5), [], `a real run under Play: all ${live.points} points are the model's (${live.steps} steps, ended at ${live.endX.toFixed(2)} m)`);
  await page.evaluate(() => window.loop.setSpeed(1));

  /* ── the page's recorder against the model, 60 seeded runs ── */
  const runs = await page.evaluate((REPLAY_SRC) => {
    const replay = eval('(' + REPLAY_SRC + ')');
    let a = 26201;
    const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = l => l[Math.floor(r() * l.length)];
    const named = [
      { start: { x: 0, v: 0 }, plan: [{ p: { m: 2, F: 4, mu: 0.1, pushing: true } }], secs: 3, kind: 'speeding up' },
      { start: { x: 0, v: 0 }, plan: [{ p: { m: 2, F: 2, mu: 0.1, pushing: true } }], secs: 5, kind: 'stuck under the static limit' },
      { start: { x: 0, v: 3 }, plan: [{ p: { m: 2, F: 0, mu: 0.1, pushing: false } }], secs: 5, kind: 'coasting to a stop on friction' },
      { start: { x: 0, v: 3 }, plan: [{ p: { m: 5, F: 0, mu: 0.1, pushing: false } }], secs: 5, kind: 'coasting to a stop, 5 kg' },
      { start: { x: 0, v: 0 }, plan: [{ p: { m: 2, F: 4, mu: 0, pushing: true } }], secs: 5, kind: 'stopped dead at 12 m' },
      { start: { x: 6, v: -2 }, plan: [{ p: { m: 1, F: -3, mu: 0.05, pushing: true } }], secs: 4, kind: 'stopped dead at 0 m' },
      { start: { x: 0, v: 0 }, plan: [{ p: { m: 2, F: 4, mu: 0, pushing: true } }, { at: 480, p: { pushing: false } }], secs: 3.5, kind: 'no friction: push, then coast' },
      { start: { x: 0, v: 0 }, plan: [{ p: { m: 2, F: 4, mu: 0.03, pushing: true } }, { at: 720, p: { pushing: false } }], secs: 9, kind: 'ice, release the push' },
      { start: { x: 4, v: 3 }, plan: [{ p: { m: 2, F: -4, mu: 0.1, pushing: true } }], secs: 6, kind: 'a push against the motion' },
      { start: { x: 0, v: 0 }, plan: [{ p: { m: 2, F: 6, mu: 0.5, pushing: true } }], secs: 4, kind: 'carpet' }
    ];
    const cases = named.slice();
    for (let i = 0; i < 50; i++) {
      const p = { m: pick([0.5, 1, 1.5, 2, 3, 4, 5]), F: pick([-10, -6, -4, -2.5, -1, 0, 1, 2, 2.5, 4, 6, 10]), mu: pick([0, 0.03, 0.1, 0.3, 0.37, 0.5, 0.8]), pushing: r() < 0.8 };
      const start = { x: pick([0, 0, 3, 6, 11.5]), v: pick([0, 0, 1, -1, 3, -3]) };
      if (start.x === 0 && start.v < 0) start.v = 0;
      const plan = [{ p }], secs = 1 + Math.floor(r() * 8);
      if (r() < 0.4) plan.push({ at: Math.floor(r() * secs * 240), p: r() < 0.5 ? { pushing: !p.pushing } : { F: -p.F } });
      cases.push({ start, plan, secs, kind: 'seeded ' + i });
    }
    return cases.map(c => {
      window.loop.reset();
      window.fm.setParams(c.plan[0].p);
      if (c.start.x || c.start.v) window.fm.set(c.start.x, c.start.v);
      const total = Math.round(c.secs / window.ForcesModel.DT);
      let done = 0;
      /* a change goes in where the loop got to (held at an end it stops early), and the replay is told that step */
      for (let i = 1; i < c.plan.length; i++) {
        if (c.plan[i].at > done) done += window.loop.step(c.plan[i].at - done);
        c.plan[i] = Object.assign({}, c.plan[i], { at: done });
        window.fm.setParams(c.plan[i].p);
      }
      done += window.loop.step(Math.max(1, total - done));
      const res = replay({ start: c.start, plan: c.plan, total });
      return { kind: c.kind, bad: res.bad.slice(0, 3), points: res.points, stops: res.stops.length, endX: res.endX, steps: res.steps };
    });
  }, REPLAY.toString());
  const badRuns = runs.filter(r => r.bad.length);
  eq(badRuns.slice(0, 3).map(r => r.kind + ': ' + r.bad.join('; ')), [], `every point of ${runs.length} runs is the model's (${runs.reduce((n, r) => n + r.points, 0)} points)`);
  const byKind = Object.fromEntries(runs.map(r => [r.kind, r]));
  eq([byKind['stuck under the static limit'].endX, byKind['stuck under the static limit'].stops], [0, 0], 'the 2 N push on 2 kg leaves the cart at 0 m, never moving');
  ok(byKind['coasting to a stop on friction'].stops === 1, 'coasting: one stop, and its step is a point (checked above)');
  eq(byKind['stopped dead at 12 m'].endX, 12, 'no friction: the cart stops dead at 12 m (its step a point)');
  eq(byKind['stopped dead at 0 m'].endX, 0, 'going left: it stops dead at 0 m');
  ok(runs.filter(r => r.stops > 0).length >= 15, 'the sweep has many runs that stop: ' + runs.filter(r => r.stops > 0).length);

  /* ── a setting changed while paused: two points at that time ── */
  await page.evaluate(() => { window.loop.reset(); window.fm.setParams({ m: 2, F: 4, mu: 0, pushing: true }); window.loop.step(240); window.panel.set('pushing', false); });
  eq(await page.evaluate(() => window.lastView.filter(d => d.t === 1).map(d => d.vals.a)), [2, 0], 'the push released at 1 s, paused: the graphs show a 2 then a 0 at that time');
  await page.evaluate(() => window.loop.step(4));
  eq(await page.evaluate(() => window.rec.data().filter(d => d.vals.n === 240).map(d => d.vals.a)), [2, 0], 'and once it runs on, the recorder keeps both: a 2 then a 0');
  await page.evaluate(() => { window.loop.reset(); window.fm.setParams({ m: 2, F: 4, mu: 0, pushing: true }); window.loop.step(240); [5, 6, 7, 8].forEach(f => window.panel.set('push', f)); window.loop.step(4); });
  eq(await page.evaluate(() => window.rec.data().filter(d => d.vals.n === 240).map(d => d.vals.a)), [2, 4], 'a slider dragged through four values while paused leaves one jump (2 to 4), not four');
  await page.evaluate(() => { window.fm.setParams({ pushing: true, mu: 0.1 }); window.loop.reset(); window.panel.set('push', 6); });
  eq(await page.evaluate(() => window.rec.data().map(d => [d.vals.n, +d.vals.a.toFixed(6)])), [[0, 2.02]], 'a change before the run starts replaces the first point (no jump at 0 s)');

  /* ── the acceleration graph ── */
  await page.evaluate(() => window.fm.setParams({ m: 2, F: 4, mu: 0.1, pushing: true }));
  await page.check('[data-sim-control="accel"] input');
  eq(await page.evaluate(() => [window.graphs.map(g => g.id), [...document.querySelectorAll('#graphs canvas')].map(c => [c.hidden, c.getAttribute('data-sim-w')])]),
    [['pos', 'vel', 'acc'], [[false, '300'], [false, '300'], [false, '300']]], 'Show acceleration graph: three graphs, 300 px each');
  const w3 = await page.evaluate(() => [...document.querySelectorAll('#graphs canvas')].map(c => Math.round(c.getBoundingClientRect().width)));
  ok(Math.max(...w3) - Math.min(...w3) <= 1, 'the three share the width: ' + w3);
  ok((await page.evaluate(() => (window.__texts.get(document.getElementById('graphAcc')) || []).map(t => t.text))).includes('Accel. (m/s²)'), 'the third says Accel. (m/s²)');
  await page.uncheck('[data-sim-control="accel"] input');
  eq(await page.evaluate(() => [window.graphs.length, document.getElementById('graphAcc').hidden]), [2, true], 'off again: two graphs');

  /* ── the layout of the graphs' text ── */
  const STATES = [
    { label: 'at rest, 0-10 s', p: { m: 2, F: 4, mu: 0.1, pushing: true }, start: [0, 0], run: 0 },
    { label: 'running right, 0-10 s', p: { m: 0.5, F: 10, mu: 0, pushing: true }, start: [0, 0], run: 1.0 },
    { label: 'running left, negative v and a', p: { m: 0.5, F: -10, mu: 0, pushing: true }, start: [11.9, 0], run: 1.0 },
    { label: 'a slow drag past 16-26 s', p: { m: 5, F: 10, mu: 0.15, pushing: true }, start: [0, 0], run: 25.3 },
    { label: 'reversing, both signs', p: { m: 1, F: -6, mu: 0.1, pushing: true }, start: [3, 6], run: 4 },
    { label: 'stuck, all zero, 16-26 s', p: { m: 2, F: 2, mu: 0.1, pushing: true }, start: [0, 0], run: 25.3 }
  ];
  const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
  for (const three of [false, true]) {
    if (three) await page.check('[data-sim-control="accel"] input');
    for (const [w, h] of VIEWS) {
      await page.setViewportSize({ width: w, height: h });
      await settle(page, 150);
      const res = [];
      let minPx = Infinity;
      for (const s of STATES) {
        await page.evaluate(s => {
          window.loop.reset();
          window.fm.setParams(s.p);
          if (s.start[0] || s.start[1]) window.fm.set(s.start[0], s.start[1]);
          if (s.run) window.loop.step(Math.round(s.run / window.ForcesModel.DT));
          window.fm.drawGraphs();
        }, s);
        const r = await page.evaluate(LAYOUT);
        r.out.forEach(o => res.push(s.label + ': ' + o));
        minPx = Math.min(minPx, r.minPx);
      }
      eq(res.slice(0, 6), [], `${three ? 'three' : 'two'} graphs at ${w}x${h}: every text inside its canvas, none overlapping, the legend's line clear (${STATES.length} states)`);
      if (w === 1280) ok(minPx >= 24, `${three ? 'three' : 'two'} graphs at 1280x720: every graph text is 24 px or more as drawn (smallest ${minPx.toFixed(1)})`);
      const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
      ok(bottom <= h + 1, `${w}x${h}: the stage with its graphs is whole on screen (bottom ${Math.round(bottom)})`);
    }
  }
  const ranges = await page.evaluate(() => window.graphs.map(g => [g.plot.range().x0, g.plot.range().x1]));
  eq(ranges, [[16, 26], [16, 26], [16, 26]], 'after 25.3 s the time axis reads 16 to 26 s');

  /* ── snapshot, fullscreen, 360 px ── */
  await page.setViewportSize({ width: 1920, height: 1080 });
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the scene and the graphs, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  const fs = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return [document.getElementById('simApp').classList.contains('is-fullscreen'), Math.round(r.bottom), innerHeight]; });
  ok(fs[0] && fs[1] <= fs[2] + 1, 'fullscreen: the stage and its graphs fit the screen: ' + fs);
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 300);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `360 px with three graphs: the page does not scroll sideways (${sw})`);
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── axe with three graphs, both themes; nothing stored; nothing offsite ── */
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with three graphs (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  await page.check('[data-sim-control="accel"] input');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with three graphs (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── reduced motion ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => [window.loop.running, window.graphs.map(g => [g.plot.range().x0, g.plot.range().x1])]), [false, [[0, 10], [0, 10]]], 'reduced motion: opens paused, 0 to 10 s');
  await rp.click('#step');
  eq(await rp.evaluate(() => window.lastView.at(-2).t.toFixed(2)), '0.05', 'Step draws the graphs to the present (0.05 s)');
  const before = await rp.evaluate(() => window.lastView.length);
  await rp.click('#play');
  await rp.waitForFunction(() => window.loop.time > 1, null, { timeout: 15000 });
  eq(await rp.evaluate(() => [window.loop.running, window.lastView.length]), [true, before], 'while it plays the graphs are not redrawn (nothing scrolls)');
  await rp.click('#play');
  const after = await rp.evaluate(() => [window.loop.running, window.lastView.at(-2).t === window.loop.time, window.graphs[0].plot.range().x0]);
  eq(after, [false, true, 0], 'on pause they are drawn for the whole run, from 0 s');
  await rp.evaluate(() => window.loop.step(240 * 14));
  await rp.click('#step');
  eq(await rp.evaluate(() => [window.graphs[0].plot.range().x0, window.graphs[0].plot.range().x1 >= Math.ceil(window.loop.time)]), [0, true], 'past 10 s the whole run is still shown, from 0 s');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-fm-graphs: ${passed} passed, ${failed} FAILED` : `smoke-fm-graphs: ${passed} passed`);
process.exit(failed ? 1 : 0);
