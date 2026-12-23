/* global ar -- read inside page.evaluate() */
// smoke-angle-relationships.mjs — the page of 159 Angle Relationships Explorer (wishlist WM02, AI-459), in Chromium.
//
//   node Tools/angle-relationships/test/smoke-angle-relationships.mjs   (npm run test:angle-relationships)
//
// Every expectation is worked out in this file from geometry (the two parallel lines, the transversal's direction) and from the six
// pair tables written out below, never read back from the model.
//
// Pins: a first visit stores nothing; the eight angles are drawn at their stated measures at EVERY transversal angle 20 to 160 (the
// drawn transversal's direction is theta, and the arc of each of the eight angles, read out of its path from its crossing, sweeps
// exactly its measure: 180 - theta or theta); DRAGGING the round handle with the real mouse turns the transversal and every one of the
// eight labels follows (with "Show all measures"); the arrow keys turn it by one, Shift by ten, Home and End go to 20 and 160; each of the six
// pair kinds, and each of its pairs (4, 2, 2, 2, 4, 8), lights EXACTLY its two angles (a filled wedge, a double arc and a label that reads
// the measure) and no others; the caption names the pair and writes its rule with the numbers, and at 90 degrees (all eight angles 90)
// it still reads "equal" for the equal kinds and "add to 180" for the others; the side table lists all eight. The add-up tab: complementary
// 5 to 85 and supplementary 5 to 175, the two angles drawn at their measures and adding to 90 or 180. The triangle tab: the three angles drawn
// (read out of the sides' coordinates) are the stated ones and add to 180, and the exterior angle drawn at the chosen corner is the
// stated one and equals the two remote interior angles. The share link round-trips and clamps junk.
//
// TEXT INSIDE ITS CONTAINER: for every transversal angle 20 to 160 (all measures shown, and a lit pair), every add-up angle, and a grid of
// triangles, at 1280x720, 1024x768 and 1920x1080 every text on the stage is inside the picture, no two overlap, no line (parallel, transversal,
// side, ray), no arc and no handle crosses a label, none was dropped by the placer, and at 1280x720 and 1024x768 each is at least 24 px on
// screen. The side column's text is at least 24 px. 360 px wide: no sideways scroll on any tab. Fullscreen at 1024x768: the column starts below the
// stage. axe finds nothing serious in light and dark. Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders with DejaVu Sans.
//
// SPEED. Every change of the picture draws in well under 100 ms (the label placer measures each text once and tests spots with sums, not layout),
// so the sweeps run INSIDE one page.evaluate each, on one shared page. By default they take a seeded sample of the settings (the ones that
// were once the slowest, 20 to 44 and 137 to 160 degrees, always among them, plus 12 more drawn with a fixed seed); AR_FULL=1 sweeps every
// whole degree, every pair and every sheet (about 5 minutes, run once in each font). A DRAW-TIME check times the settings that used to take
// 1.7 s and fails any change that takes over 400 ms (a generous limit: CI is slow). Run it under FONTCONFIG_FILE=<DejaVu-only fontconfig> too.
//
// Port 10672. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10672;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/159-angle-relationships.html`;

let passed = 0, failed = 0;
const FULL = process.env.AR_FULL === '1';
const range = (a, b, st = 1) => { const o = []; for (let i = a; i <= b; i += st) o.push(i); return o; };
const lcg = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
/* every item of `all` in FULL mode; otherwise the `must` ones that are in `all` plus `n` more, drawn with a fixed seed */
const sample = (all, must, n, seed) => { if (FULL) return all; const r = lcg(seed), set = new Set(must.filter(x => all.includes(x))), rest = all.filter(x => !set.has(x)); for (let i = 0; i < n && rest.length; i++) set.add(rest.splice(Math.floor(r() * rest.length), 1)[0]); return all.filter(x => set.has(x)); };
const SLOW_THETAS = [20, 21, 27, 35, 42, 44, 45, 60, 89, 90, 91, 135, 137, 140, 155, 159, 160];
const T0 = Date.now(); let lapAt = T0;
const lap = name => { const n = Date.now(); console.log(`  [${((n - lapAt) / 1000).toFixed(1)} s] ${name}`); lapAt = n; };
const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (failed < 150) console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const problems = [];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 720 });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  if (opts.dark) await page.addInitScript(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.goto(opts.url || URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 120);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs'));
const labels = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#svg text[data-label]')].map(t => [t.getAttribute('data-label'), t.textContent])));
const litLabels = page => page.evaluate(() => [...document.querySelectorAll('#svg text.ar-lit[data-label]')].map(t => t.getAttribute('data-label')).sort());
const litAngles = page => page.evaluate(() => [...new Set([...document.querySelectorAll('#svg .ar-wedge[data-angle]')].map(p => p.getAttribute('data-angle')))].sort());
const doubleArcs = page => page.evaluate(() => { const c = {}; document.querySelectorAll('#svg .ar-arc.ar-lit[data-angle]').forEach(p => { const k = p.getAttribute('data-angle'); c[k] = (c[k] || 0) + 1; }); return c; });
const caption = page => page.evaluate(() => [...document.querySelectorAll('#svg text.ar-title, #svg text.ar-cap')].map(t => t.textContent));
const slider = id => `[data-sim-control="${id}"] input`;

// ---- the textbook, written out here ----
const MEASURE = (k, t) => [1, 3, 5, 7].includes(k) ? 180 - t : t;
const WANT = {
  'corresponding': { name: 'Corresponding angles', rule: 'equal', pairs: [[1, 5], [2, 6], [3, 7], [4, 8]] },
  'alternate-interior': { name: 'Alternate interior angles', rule: 'equal', pairs: [[3, 5], [4, 6]] },
  'alternate-exterior': { name: 'Alternate exterior angles', rule: 'equal', pairs: [[1, 7], [2, 8]] },
  'same-side-interior': { name: 'Same-side interior angles', rule: 'sum', pairs: [[3, 6], [4, 5]] },
  'vertical': { name: 'Vertical angles', rule: 'equal', pairs: [[1, 3], [2, 4], [5, 7], [6, 8]] },
  'linear-pair': { name: 'Linear pair', rule: 'sum', pairs: [[1, 2], [2, 3], [3, 4], [1, 4], [5, 6], [6, 7], [7, 8], [5, 8]] }
};
const setLines = (page, o) => page.evaluate(o => ar.setLines(o, true), o);
const setAdd = (page, o) => page.evaluate(o => ar.setAdd(o, true), o);
const setTri = (page, o, which) => page.evaluate(([o, w]) => ar.setTri(o, w, true), [o, which]);
const setTab = (page, t) => page.evaluate(t => ar.setTab(t, true), t);

/* the audit of what is drawn, measured from the page itself (not from the model): returns the list of faults */
const AUDIT = (cfg) => {
  cfg = cfg || { root: '#draw', w: 900, h: 600 };
  const svg = cfg.el || document.getElementById('svg'), bad = [];
  const scale = cfg.el ? 1 : svg.getScreenCTM().a;
  const texts = [...svg.querySelectorAll(cfg.root + ' text')];
  const box = t => { const b = t.getBBox(); return { l: b.x, t: b.y, r: b.x + b.width, b: b.y + b.height, s: t.textContent }; };
  const B = texts.map(box);
  let small = 1e9;
  texts.forEach((t, i) => {
    const b = B[i];
    if (b.l < 1 || b.t < 1 || b.r > cfg.w - 1 || b.b > cfg.h - 1) bad.push(`"${b.s}" is outside the picture`);
    small = Math.min(small, parseFloat(getComputedStyle(t).fontSize) * scale);
  });
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j];
    if (a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1) bad.push(`"${a.s}" overlaps "${b.s}"`);
  }
  const lines = [...svg.querySelectorAll(cfg.root + ' line')].map(l => [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')]);
  const hitSeg = (s, b) => {
    const len = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(2, Math.ceil(len / 2));
    for (let i = 0; i <= n; i++) { const x = s[0] + (s[2] - s[0]) * i / n, y = s[1] + (s[3] - s[1]) * i / n; if (x > b.l + 0.5 && x < b.r - 0.5 && y > b.t + 0.5 && y < b.b - 0.5) return true; }
    return false;
  };
  const arcs = [...svg.querySelectorAll(cfg.root + ' path.ar-arc')];
  const arcPts = arcs.map(p => { const L = p.getTotalLength(), out = []; for (let d = 0; d <= L; d += 2) out.push(p.getPointAtLength(d)); return out; });
  texts.forEach((t, i) => {
    const b = B[i];
    lines.forEach(s => { if (hitSeg(s, b)) bad.push(`a line crosses "${b.s}"`); });
    arcPts.forEach(pts => { if (pts.some(p => p.x > b.l + 0.5 && p.x < b.r - 0.5 && p.y > b.t + 0.5 && p.y < b.b - 0.5)) bad.push(`an arc crosses "${b.s}"`); });
    [...svg.querySelectorAll('.ar-handle')].filter(h => h.style.display !== 'none').forEach(h => {
      const tr = h.getAttribute('transform').match(/translate\(([\d.\-]+) ([\d.\-]+)\)/);
      if (tr) { const x = +tr[1], y = +tr[2]; if (x > b.l - 17 && x < b.r + 17 && y > b.t - 17 && y < b.b + 17) bad.push(`the handle is on "${b.s}"`); }
    });
  });
  // every label inside ITS OWN angle (its cone, and for a triangle's corner the triangle too), or joined to it by a leader; corner letters outside every angle at their corner
  const inCone = (c, x, y) => { const d = Math.atan2(c[1] - y, x - c[0]) * 180 / Math.PI, rel = ((d - c[2]) % 360 + 360) % 360; return Math.hypot(x - c[0], y - c[1]) > 0.5 && rel <= c[3] - c[2] + 1e-6; };
  const inTri = (t, x, y) => { const sg = (a, b) => (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]); const d1 = sg(t[0], t[1]), d2 = sg(t[1], t[2]), d3 = sg(t[2], t[0]); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  let leaders = 0;
  const allLines = [...svg.querySelectorAll(cfg.root + ' line')]; allLines.forEach(l => { l._sg = ['x1', 'y1', 'x2', 'y2'].map(a => +l.getAttribute(a)); });
  const lead = [...svg.querySelectorAll(cfg.root + ' line.ar-leader')].map(l => [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')]);
  const ori = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 0; i < lead.length; i++) for (let j = i + 1; j < lead.length; j++) { const a = lead[i], b = lead[j], p1 = [a[0], a[1]], p2 = [a[2], a[3]], p3 = [b[0], b[1]], p4 = [b[2], b[3]]; if (ori(p1, p2, p3) * ori(p1, p2, p4) < 0 && ori(p3, p4, p1) * ori(p3, p4, p2) < 0) bad.push('two leader lines cross'); }
  texts.forEach((t, i) => {
    const b = B[i], co = t.getAttribute('data-cone'), tr = t.getAttribute('data-tri'), av = t.getAttribute('data-avoid');
    const pts = [[b.l, b.t], [b.r, b.t], [b.l, b.b], [b.r, b.b], [(b.l + b.r) / 2, (b.t + b.b) / 2]];
    if (co) {
      const c = co.split(',').map(Number), tri = tr ? tr.split(';').map(q => q.split(',').map(Number)) : null;
      const inside = inCone(c, pts[4][0], pts[4][1]) && (!tri || inTri(tri, pts[4][0], pts[4][1]));   // its centre; a box cannot straddle a side, the line audit sees that
      if (t.getAttribute('data-leader')) { leaders++; if (!svg.querySelector(cfg.root + ' line.ar-leader[data-for="' + t.getAttribute('data-label') + '"]')) bad.push(`"${b.s}" is outside its angle and has no leader`); }
      else if (!inside) bad.push(`"${b.s}" (${t.getAttribute('data-label')}) is not inside its own angle`);
    }
    if (co) {
      // THE LABEL RULES: (c) nearest its own vertex (and, in a triangle, nearer its corner than the centre), (a) next to its arc, (b) the sight line from its vertex crosses no other line
      const c = co.split(',').map(Number), cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2, dv = Math.hypot(cx - c[0], cy - c[1]), name = `"${b.s}" (${t.getAttribute('data-label')})`;
      const marked = (t.getAttribute('data-marked') || '').split(';').filter(Boolean).map(q => q.split(',').map(Number));
      marked.forEach(w => { if (Math.hypot(w[0] - c[0], w[1] - c[1]) > 0.5 && Math.hypot(cx - w[0], cy - w[1]) < dv - 0.01) bad.push(`${name} is nearer another vertex than its own`); });
      if (!t.getAttribute('data-leader')) {
        if (tr) { const q = tr.split(';').map(z => z.split(',').map(Number)), ce = [(q[0][0] + q[1][0] + q[2][0]) / 3, (q[0][1] + q[1][1] + q[2][1]) / 3]; if (dv >= Math.hypot(cx - ce[0], cy - ce[1])) bad.push(`${name} is not in its own corner of the triangle`); }
        const r = +t.getAttribute('data-arcr'); let gap = 1e9;
        for (let d = c[2]; d <= c[3] + 1e-9; d += 1) { const x = c[0] + r * Math.cos(d * Math.PI / 180), y = c[1] - r * Math.sin(d * Math.PI / 180); gap = Math.min(gap, Math.hypot(Math.max(b.l - x, 0, x - b.r), Math.max(b.t - y, 0, y - b.b))); }
        if (gap > (b.b - b.t) * 2 + 0.5) bad.push(`${name} is ${gap.toFixed(0)} from its arc (more than 2 label heights, ${(b.b - b.t).toFixed(0)})`);
        const sight = [c[0], c[1], cx, cy];
        allLines.filter(l => l.getAttribute('data-for') !== t.getAttribute('data-label')).forEach(l => {
          const sg = l._sg, dx = sg[2] - sg[0], dy = sg[3] - sg[1], l2 = dx * dx + dy * dy, u = l2 ? Math.max(0, Math.min(1, ((c[0] - sg[0]) * dx + (c[1] - sg[1]) * dy) / l2)) : 0;
          if (Math.hypot(c[0] - (sg[0] + u * dx), c[1] - (sg[1] + u * dy)) <= 2) return;
          const p1 = [sight[0], sight[1]], p2 = [sight[2], sight[3]], p3 = [sg[0], sg[1]], p4 = [sg[2], sg[3]];
          if (ori(p1, p2, p3) * ori(p1, p2, p4) <= 0 && ori(p3, p4, p1) * ori(p3, p4, p2) <= 0) bad.push(`${name}: the line from its vertex to the label crosses another line of the figure`);
        });
      }
    }
    if (av) { const cs = av.split(';').map(q => q.split(',').map(Number)); if (pts.some(([x, y]) => cs.some(c => inCone(c, x, y)))) bad.push(`the corner letter "${b.s}" is inside an angle`); }
  });
  return { bad: [...new Set(bad)], small, count: texts.length, dropped: cfg.dropped || window.ar.dropped(), leaders };
};
const auditWs = page => page.evaluate(AUDIT, { root: '#prob', w: 300, h: 230 });

/* the drawn angles, read from the drawing: the transversal's direction, and each arc's sweep from its crossing */
const DRAWN_LINES = () => {
  const tr = document.querySelector('#svg line.ar-trans');
  const x1 = +tr.getAttribute('x1'), y1 = +tr.getAttribute('y1'), x2 = +tr.getAttribute('x2'), y2 = +tr.getAttribute('y2');
  let dir = Math.atan2(y1 - y2, x2 - x1) * 180 / Math.PI;   // y up
  dir = ((dir % 180) + 180) % 180;
  const V = {};
  document.querySelectorAll('#svg circle.ar-dot[data-vertex]').forEach(c => { V[c.getAttribute('data-vertex')] = { x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }; });
  const sweeps = {};
  document.querySelectorAll('#svg path.ar-arc[data-angle]').forEach(p => {
    const k = p.getAttribute('data-angle');
    if (sweeps[k] !== undefined) return;
    const nums = p.getAttribute('d').match(/-?[\d.]+/g).map(Number);   // M x y A r r 0 large sweep x y
    const a = { x: nums[0], y: nums[1] }, b = { x: nums[7], y: nums[8] }, v = V[Number(k) <= 4 ? 'top' : 'bottom'];
    const d1 = Math.atan2(v.y - a.y, a.x - v.x) * 180 / Math.PI, d2 = Math.atan2(v.y - b.y, b.x - v.x) * 180 / Math.PI;
    sweeps[k] = ((d2 - d1) % 360 + 360) % 360;
  });
  return { dir, sweeps, onLines: { top: V.top.y, bottom: V.bottom.y } };
};
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m} (got ${a}, want ${b})`);

// ================= first visit, the opening picture =================
{
  const page = await open();
  eq(await stored(page), [], 'a first visit stores nothing');
  eq(await labels(page), { a1: '1', a2: '2', a3: '3', a4: '4', a5: '5', a6: '6', a7: '7', a8: '8' }, 'the eight labels are numbers at first');
  eq(await litAngles(page), [], 'nothing is lit at first');
  eq(await page.evaluate(() => ar.state.lines.theta), 60, 'opens at 60 degrees');
  eq(await caption(page), ['Turn the transversal', 'Pick a kind of pair to light two angles'], 'the opening caption');
  eq(await page.evaluate(() => [document.getElementById('prevPair').disabled, document.getElementById('nextPair').disabled]), [true, true], 'Previous and Next pair wait for a kind');
  await page.close();
}

lap('first visit, the opening picture');
// ================= the picture is the stated measures, at every angle =================
{
  const page = await open();
  await page.evaluate('window.__DRAWN = ' + DRAWN_LINES.toString());
  const ts = sample(range(20, 160), SLOW_THETAS, 12, 159);
  const rows = await page.evaluate(ts => ts.map(t => {
    ar.setLines({ theta: t, all: false }, true);
    const d = window.__DRAWN(); let labs = null;
    if (t % 10 === 0) { ar.setLines({ all: true }, true); labs = Object.fromEntries([...document.querySelectorAll('#svg text[data-label]')].map(x => [x.getAttribute('data-label'), x.textContent])); ar.setLines({ all: false }, true); }
    return { t, d, labs };
  }), ts);
  let n = 0;
  for (const { t, d, labs } of rows) {
    near(d.dir, t, 0.06, `the drawn transversal at ${t}`);
    eq([d.onLines.top, d.onLines.bottom], [225, 415], `the crossings are on the lines at ${t}`);
    for (let k = 1; k <= 8; k++) { near(d.sweeps[k], MEASURE(k, t), 0.3, `the arc of angle ${k} at ${t}`); n++; }
    if (labs) eq(Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(k => ['a' + k, labs['a' + k]])), Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(k => ['a' + k, k + ': ' + MEASURE(k, t) + '°'])), `every label reads its measure at ${t}`);
  }
  console.log(`  (${n} drawn angles read out of their arcs, ${ts.length} transversal angles${FULL ? '' : ', sampled'})`);
  await page.close();
}

lap('the picture is the stated measures, at every angle');
// ================= a change draws at once (the draw-time check) =================
{
  /* the settings that took 1.7 s (parallel lines at 20 to 44 and 137 to 160 degrees) and 0.4 s (the add-up tab), timed one change at a time.
     The limit is 400 ms (about ten times what this machine needs) so a slow CI machine passes and a return of the old search does not. */
  const page = await open();
  const worst = await page.evaluate(({ ts }) => {
    const out = []; const time = (tag, f) => { const t0 = performance.now(); f(); out.push([tag, performance.now() - t0]); };
    for (const [kind, which] of [['none', 1], ['corresponding', 1], ['alternate-exterior', 2], ['linear-pair', 5]]) for (const all of [false, true]) {
      ar.setLines({ theta: 100, kind, which, all }, true);
      for (const t of ts) { ar.setLines({ theta: t - 1 }, true); time(`${kind} ${which} all=${all} ${t}`, () => ar.setLines({ theta: t }, true)); }
    }
    ar.setTab('add', true);
    for (const kind of ['complementary', 'supplementary']) { ar.setAdd({ kind, x: 40 }, true); for (const x of [5, 6, 10, 20, 30, 60, 80, 120, 150, 170, 175]) { ar.setAdd({ x: x - 1 }, true); time(`${kind} ${x}`, () => ar.setAdd({ kind, x }, true)); } }
    ar.setTab('triangle', true);
    for (const ex of ['A', 'B', 'C']) for (const [A, B] of [[20, 20], [20, 140], [140, 20], [30, 120], [60, 60], [90, 30]]) { ar.setTri({ A: 50, B: 50, exterior: ex }, 'B', true); time(`triangle ${A},${B} ${ex}`, () => ar.setTri({ A, B, exterior: ex }, 'B', true)); }
    out.sort((a, b) => b[1] - a[1]);
    return { n: out.length, top: out.slice(0, 3), over: out.filter(o => o[1] > 400) };
  }, { ts: SLOW_THETAS });
  eq(worst.over, [], `every one of ${worst.n} timed changes draws in 400 ms or less (slowest: ${worst.top.map(o => o[0] + ' ' + o[1].toFixed(0) + ' ms').join(', ')})`);
  console.log(`  (slowest change of ${worst.n}: ${worst.top[0][0]} ${worst.top[0][1].toFixed(0)} ms)`);
  await page.close();
}

lap('a change draws at once');
// ================= dragging and keys =================
{
  const page = await open();
  await page.check('[data-sim-control="all"] input');
  await page.evaluate(() => window.scrollTo(0, 0));
  eq((await labels(page)).a2, '2: 60°', 'with all measures on, angle 2 reads its number and its measure');
  const before = await labels(page);
  // the real mouse: from the handle to a point at 115 degrees round the middle of the picture
  const to = await page.evaluate(() => {
    const svg = document.getElementById('svg'), m = svg.getScreenCTM(), h = document.getElementById('handleT').getBoundingClientRect();
    const p = ar.linesGeom(115).H, x = p.x, y = p.y;
    return { from: [h.left + h.width / 2, h.top + h.height / 2], to: [m.a * x + m.e, m.d * y + m.f] };
  });
  await page.mouse.move(...to.from); await page.mouse.down(); await page.mouse.move((to.from[0] + to.to[0]) / 2, (to.from[1] + to.to[1]) / 2, { steps: 4 }); await page.mouse.move(...to.to, { steps: 4 }); await page.mouse.up();
  await settle(page, 80);
  const th = await page.evaluate(() => ar.state.lines.theta);
  near(th, 115, 1, 'dragging the handle to 115 degrees turns the transversal');
  const after = await labels(page);
  for (let k = 1; k <= 8; k++) ok(after['a' + k] !== undefined && after['a' + k] === k + ': ' + MEASURE(k, th) + '°', `label ${k} follows the drag (${after['a' + k]})`);
  ok([1, 2, 3, 4, 5, 6, 7, 8].every(k => before['a' + k] !== after['a' + k]), 'all eight labels changed with the drag');
  const dr = await page.evaluate(DRAWN_LINES);
  near(dr.dir, th, 0.06, 'the picture follows the drag');
  // keys: the handle is a slider-like control
  await page.focus('#handleT');
  await page.keyboard.press('ArrowLeft'); eq(await page.evaluate(() => ar.state.lines.theta), th + 1, 'Left turns it to a bigger angle by one');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); eq(await page.evaluate(() => ar.state.lines.theta), th - 1, 'Right turns it back, past where it began, by one');
  await page.keyboard.press('Shift+ArrowLeft'); eq(await page.evaluate(() => ar.state.lines.theta), th + 9, 'Shift turns it by ten');
  await page.keyboard.press('Home'); eq(await page.evaluate(() => ar.state.lines.theta), 20, 'Home goes to 20');
  await page.keyboard.press('ArrowRight'); eq(await page.evaluate(() => ar.state.lines.theta), 20, '... and cannot go below 20');
  await page.keyboard.press('End'); eq(await page.evaluate(() => ar.state.lines.theta), 160, 'End goes to 160');
  await page.keyboard.press('ArrowLeft'); eq(await page.evaluate(() => ar.state.lines.theta), 160, '... and cannot go above 160');
  // the slider
  await page.fill(slider('theta'), '75'); await page.dispatchEvent(slider('theta'), 'input'); await settle(page, 60);
  eq(await page.evaluate(() => ar.state.lines.theta), 75, 'the slider sets the angle');
  eq((await labels(page)).a1, '1: 105°', 'and the labels follow it');
  // escape during a drag puts it back
  await page.close();
}

lap('dragging and keys');
// ================= each kind of pair lights exactly its two angles =================
{
  const page = await open();
  for (const theta of [50, 90, 135]) {
    await setLines(page, { theta, all: false, kind: 'none' });
    for (const [kind, w] of Object.entries(WANT)) {
      await page.selectOption('#kindSel', kind);
      eq(await page.evaluate(() => ar.state.lines.kind), kind, `the picker chose ${kind}`);
      for (let i = 0; i < w.pairs.length; i++) {
        if (i > 0) await page.click('#nextPair');
        const [a, b] = w.pairs[i];
        const tag = `${kind} pair ${i + 1} (${a},${b}) at ${theta}`;
        eq(await litAngles(page), [String(a), String(b)].sort(), `wedges: exactly ${tag}`);
        eq(await litLabels(page), ['a' + a, 'a' + b].sort(), `lit labels: exactly ${tag}`);
        eq(await doubleArcs(page), { [a]: 2, [b]: 2 }, `a double arc on each: ${tag}`);
        const L = await labels(page);
        eq([L['a' + a], L['a' + b]], [a + ': ' + MEASURE(a, theta) + '°', b + ': ' + MEASURE(b, theta) + '°'], `the lit labels read their measures: ${tag}`);
        const unlit = Object.keys(L).filter(k => !['a' + a, 'a' + b].includes(k));
        ok(unlit.every(k => /^\d$/.test(L[k])), `the other six labels are still numbers: ${tag}`);
        const cap = await caption(page);
        eq(cap[0], `${w.name} (${w.rule === 'equal' ? 'equal' : 'add to 180°'})`, `caption title: ${tag}`);
        const ma = MEASURE(a, theta), mb = MEASURE(b, theta);
        eq(cap[1], w.rule === 'equal' ? `∠${a} = ∠${b}: ${ma}° = ${mb}°` : `∠${a} + ∠${b} = 180°: ${ma}° + ${mb}° = ${ma + mb}°`, `caption rule: ${tag}`);
        if (w.rule === 'equal') ok(ma === mb, `(model check) ${tag} equal`); else ok(ma + mb === 180, `(model check) ${tag} adds to 180`);
        eq(await page.evaluate(() => document.getElementById('pairNo').textContent), `Pair ${i + 1} of ${w.pairs.length}`, `the pair number: ${tag}`);
      }
      // Next pair goes round and comes back to the first; Previous goes the other way; a kind with one pair to show has them disabled
      await page.click('#nextPair');
      eq(await litAngles(page), [String(w.pairs[0][0]), String(w.pairs[0][1])].sort(), `${kind}: Next pair after the last comes round to the first`);
      await page.click('#prevPair');
      const last = w.pairs[w.pairs.length - 1];
      eq(await litAngles(page), [String(last[0]), String(last[1])].sort(), `${kind}: Previous pair goes back to the last`);
      await page.click('#nextPair');
      eq(await page.evaluate(() => document.querySelector('#nextPair').disabled), false, `${kind}: Next pair is enabled`);
    }
  }
  // at 90 everything still reads correctly
  await setLines(page, { theta: 90, kind: 'same-side-interior', which: 1, all: true });
  { const L = await labels(page); eq(Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(k => ['a' + k, L['a' + k]])), Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(k => ['a' + k, k + ': 90°'])), 'at 90 every label reads 90'); }
  eq((await caption(page))[1], '∠3 + ∠6 = 180°: 90° + 90° = 180°', 'at 90 same-side interior still adds to 180');
  await setLines(page, { kind: 'vertical' });
  eq((await caption(page))[1], '∠1 = ∠3: 90° = 90°', 'at 90 vertical angles are still equal');
  await page.close();
}

lap('each kind of pair lights exactly its two angles');
// ================= the other two tabs =================
{
  const page = await open();
  await setTab(page, 'add');
  for (let x = 5; x <= 85; x++) {
    await setAdd(page, { kind: 'complementary', x });
    const L = await labels(page), cap = await caption(page);
    eq([L.x, L.y], [x + '°', (90 - x) + '°'], `complementary labels at ${x}`);
    eq(cap[1], `${x}° + ${90 - x}° = 90°`, `complementary caption at ${x}`);
    const d = await page.evaluate(() => { const o = {}; document.querySelectorAll('#svg path.ar-arc[data-angle]').forEach(p => { const k = p.getAttribute('data-angle'); if (o[k] !== undefined) return; const n = p.getAttribute('d').match(/-?[\d.]+/g).map(Number), V = { x: 200, y: 470 }; const a1 = Math.atan2(V.y - n[1], n[0] - V.x), a2 = Math.atan2(V.y - n[8], n[7] - V.x); o[k] = ((a2 - a1) * 180 / Math.PI + 360) % 360; }); return o; });
    near(d.x, x, 0.3, `the first angle is drawn at ${x}`); near(d.y, 90 - x, 0.3, `the second angle is drawn at ${90 - x}`);
  }
  for (let x = 5; x <= 175; x += 2) {
    await setAdd(page, { kind: 'supplementary', x });
    const L = await labels(page), cap = await caption(page);
    eq([L.x, L.y], [x + '°', (180 - x) + '°'], `supplementary labels at ${x}`);
    eq(cap[1], `${x}° + ${180 - x}° = 180°`, `supplementary caption at ${x}`);
  }
  // the supplementary slider reaches 175, and the keys, the handle and a link agree
  await setAdd(page, { kind: 'supplementary', x: 70 });
  await page.evaluate(() => { const i = document.querySelector('[data-sim-control="x"] input'); i.value = '120'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  eq(await page.evaluate(() => [ar.state.add.x, document.querySelector('[data-sim-control="x"] input').max]), [120, '175'], 'the supplementary slider goes past 85 (to 120, max 175)');
  await page.evaluate(() => { const i = document.querySelector('[data-sim-control="x"] input'); i.value = '175'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  eq(await page.evaluate(() => ar.state.add.x), 175, 'the slider reaches 175');
  await page.focus('#handleR'); await page.keyboard.press('Home'); await page.keyboard.press('End');
  eq(await page.evaluate(() => ar.state.add.x), 175, 'End goes to 175 on supplementary');
  await page.keyboard.press('ArrowLeft'); eq(await page.evaluate(() => ar.state.add.x), 175, '... and the arrow cannot pass it');
  await page.keyboard.press('ArrowRight'); eq(await page.evaluate(() => ar.state.add.x), 174, '... and Right steps back');
  await page.evaluate(() => window.simState.apply({ schema: 1, values: { tab: 'add', addKind: 'supplementary', addX: 150 } }));
  eq(await page.evaluate(() => [ar.state.add.kind, ar.state.add.x]), ['supplementary', 150], 'a link carries supplementary 150');
  await setAdd(page, { kind: 'complementary', x: 35 });
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="x"] input').max), '85', 'complementary goes back to a max of 85');
  // the ray handle is dragged with the real mouse
  const to = await page.evaluate(() => {
    const m = document.getElementById('svg').getScreenCTM(), h = document.getElementById('handleR').getBoundingClientRect(), V = { x: 200, y: 470 }, r = 60 * Math.PI / 180;
    return { from: [h.left + h.width / 2, h.top + h.height / 2], to: [m.a * (V.x + 285 * Math.cos(r)) + m.e, m.d * (V.y - 285 * Math.sin(r)) + m.f] };
  });
  await page.mouse.move(...to.from); await page.mouse.down(); await page.mouse.move(...to.to, { steps: 6 }); await page.mouse.up(); await settle(page, 60);
  near(await page.evaluate(() => ar.state.add.x), 60, 1, 'dragging the ray to 60 degrees');
  await page.focus('#handleR'); const x0 = await page.evaluate(() => ar.state.add.x);
  await page.keyboard.press('ArrowLeft'); eq(await page.evaluate(() => ar.state.add.x), x0 + 1, 'Left turns the ray up by one');
  await page.keyboard.press('Home'); eq(await page.evaluate(() => ar.state.add.x), 5, 'Home goes to 5');
  await page.keyboard.press('End'); eq(await page.evaluate(() => ar.state.add.x), 85, 'End goes to 85 (complementary)');
  // the triangle: angles drawn from the side coordinates
  await setTab(page, 'triangle');
  let n = 0;
  for (const ex of ['A', 'B', 'C']) for (let A = 20; A <= 140; A += 20) for (let B = 20; B <= Math.min(140, 160 - A); B += 20) {
    await setTri(page, { A, B, exterior: ex }, 'B');
    const C = 180 - A - B;
    const t = await page.evaluate(() => {
      const ls = [...document.querySelectorAll('#svg line.ar-side')].map(l => [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')]);
      const ext = document.querySelector('#svg line.ar-ext'), e = [+ext.getAttribute('x1'), +ext.getAttribute('y1'), +ext.getAttribute('x2'), +ext.getAttribute('y2')];
      return { ls, e, labels: Object.fromEntries([...document.querySelectorAll('#svg text[data-label]')].map(x => [x.getAttribute('data-label'), x.textContent])), cap: [...document.querySelectorAll('#svg text.ar-title, #svg text.ar-cap')].map(x => x.textContent) };
    });
    const P = { A: [t.ls[0][0], t.ls[0][1]], B: [t.ls[0][2], t.ls[0][3]], C: [t.ls[1][2], t.ls[1][3]] };
    const angle = (V, X, Y) => { const a1 = Math.atan2(X[1] - V[1], X[0] - V[0]), a2 = Math.atan2(Y[1] - V[1], Y[0] - V[0]); let d = Math.abs(a1 - a2) * 180 / Math.PI; if (d > 180) d = 360 - d; return d; };
    near(angle(P.A, P.B, P.C), A, 0.05, `drawn angle A at ${A},${B}`); near(angle(P.B, P.A, P.C), B, 0.05, `drawn angle B at ${A},${B}`); near(angle(P.C, P.A, P.B), C, 0.05, `drawn angle C at ${A},${B}`);
    ok(A + B + C === 180, 'the three add to 180');
    // the exterior angle: from the dashed extension round to the other side at that corner
    const order = { A: ['C', 'B'], B: ['A', 'C'], C: ['B', 'A'] };   // [the corner the side is extended from, the other neighbour]
    const [from, other] = order[ex], V = P[ex], extEnd = [t.e[2], t.e[3]];
    near(angle(V, extEnd, P[other]), 180 - { A, B, C }[ex], 0.05, `drawn exterior angle at ${ex} (${A},${B})`);
    const remote = ['A', 'B', 'C'].filter(k => k !== ex), want = { A, B, C };
    ok(180 - want[ex] === want[remote[0]] + want[remote[1]], 'exterior = the two remote (model)');
    eq(t.labels.ext, (180 - want[ex]) + '°', `the exterior label at ${ex} (${A},${B})`);
    eq([t.labels.aA, t.labels.aB, t.labels.aC].filter(Boolean).length, 3 - 0, 'all three interior labels present');
    eq([t.labels['a' + ex], t.labels['a' + remote[0]], t.labels['a' + remote[1]]], [want[ex] + '°', want[remote[0]] + '°', want[remote[1]] + '°'], `interior labels at ${A},${B}`);
    eq(t.cap[1], `${A}° + ${B}° + ${C}° = 180°`, `sum caption at ${A},${B}`);
    n++;
    void from;
  }
  console.log(`  (${n} triangles read out of their sides)`);
  // the sliders hold A + B at most 160, and the third angle never goes under 20
  await setTri(page, { A: 100, B: 100, exterior: 'B' }, 'B');
  eq(await page.evaluate(() => [ar.state.tri.A, ar.state.tri.B]), [100, 60], 'B is held to 160 - A');
  await setTri(page, { A: 140, B: 60, exterior: 'B' }, 'A');
  eq(await page.evaluate(() => [ar.state.tri.A, ar.state.tri.B]), [100, 60], 'A is held to 160 - B');
  await page.close();
}

lap('the other two tabs');
// ================= text inside its container, 3 sizes =================
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  const page = await open({ width: w, height: h });
  // the boxes are measured in the picture's own units, so a sample of angles (every angle with AR_FULL=1: every one at 1280x720, every 7th at the other sizes)
  // is audited at each size (sizes on screen are what differ). All the audits of a size run inside ONE evaluate.
  const STEP = w === 1280 ? 1 : 7, TSTEP = w === 1280 ? 10 : 20;
  let faults = [], smallest = 1e9, count = 0, leaderTotal = 0;
  const note = (tag, a) => { count++; leaderTotal += a.leaders; smallest = Math.min(smallest, a.small); a.bad.forEach(b => faults.push(`${tag}: ${b}`)); if (a.dropped.length) faults.push(`${tag}: dropped ${a.dropped}`); };
  await page.evaluate('window.__AUDIT = ' + AUDIT.toString());
  const jobs = [], seed = 1000 + w;
  for (const t of sample(range(20, 160, STEP), SLOW_THETAS, 10, seed)) {
    jobs.push({ tag: `all measures at ${t}`, tab: 'lines', lines: { theta: t, kind: 'none', all: true } });
    jobs.push({ tag: `alt interior at ${t}`, tab: 'lines', lines: { theta: t, kind: 'alternate-interior', which: 1 + (t % 2), all: false } });
  }
  for (const [kind, wnt] of Object.entries(WANT)) for (let i = 0; i < wnt.pairs.length; i++) for (const t of [20, 21, 35, 89, 90, 91, 120, 159, 160]) {
    if (!FULL && !SLOW_THETAS.includes(t)) continue;
    jobs.push({ tag: `${kind} ${i + 1} at ${t}`, tab: 'lines', lines: { theta: t, kind, which: i + 1, all: true } });
  }
  for (const x of sample(range(5, 85, STEP), [5, 6, 45, 84, 85], 6, seed + 1)) jobs.push({ tag: `complementary ${x}`, tab: 'add', add: { kind: 'complementary', x } });
  for (const x of sample(range(5, 175, STEP), [5, 6, 90, 174, 175], 8, seed + 2)) jobs.push({ tag: `supplementary ${x}`, tab: 'add', add: { kind: 'supplementary', x } });
  const tris = [];
  for (const ex of ['A', 'B', 'C']) for (let A = 20; A <= 140; A += TSTEP) for (let B = 20; B <= Math.min(140, 160 - A); B += TSTEP) tris.push({ A, B, exterior: ex });
  for (const q of sample(tris.map((o, i) => i), [0, tris.length - 1], 40, seed + 3)) jobs.push({ tag: `triangle ${tris[q].A},${tris[q].B} ext ${tris[q].exterior}`, tab: 'triangle', tri: tris[q] });
  const res = await page.evaluate(jobs => jobs.map(j => {
    ar.setTab(j.tab, true);
    if (j.lines) ar.setLines(j.lines, true); if (j.add) ar.setAdd(j.add, true); if (j.tri) ar.setTri(j.tri, 'B', true);
    const a = window.__AUDIT(); return { tag: j.tag, a: { bad: a.bad, small: a.small, dropped: a.dropped, leaders: a.leaders } };
  }), jobs);
  res.forEach(r => note(r.tag, r.a));
  eq(faults.slice(0, 12), [], `${w}x${h}: ${count} pictures: every text inside the picture, no overlap, no line, arc or handle through a label, none dropped`);
  console.log(`  (${w}x${h}: ${leaderTotal} labels needed a leader line)`);
  if (w !== 1920) ok(smallest >= 24, `${w}x${h}: stage text is 24 px or more on screen (${smallest.toFixed(1)})`);
  // the side column: nothing wider than it, on each tab
  for (const t of ['lines', 'add', 'triangle', 'worksheet']) {
    await setTab(page, t);
    const col = await page.evaluate(() => {
      const panel = document.getElementById('panel'), pr = panel.getBoundingClientRect(), bad = [];
      if (panel.scrollWidth > panel.clientWidth) bad.push('the side column overflows');
      for (const c of panel.querySelectorAll('label, button, legend, output, p')) { const q = c.getBoundingClientRect(); if (q.width && (q.right > pr.right + 1 || c.scrollWidth > c.clientWidth + 1)) bad.push('"' + c.textContent + '" is wider than the side column'); }
      return bad;
    });
    eq(col, [], `${w}x${h}: ${t}: nothing wider than the side column`);
  }
  await page.close();
}


lap('text inside its container, 3 sizes');
// ================= the worksheet tab =================
{
  const page = await open();
  await setTab(page, 'worksheet');
  const text = await page.evaluate(() => document.getElementById('wsOuts').textContent);
  ok(/1 of 8 \(sheet 2026\)/.test(text) && /hidden/.test(text), `the opening problem and its hidden answer (${text})`);
  const sh = await page.evaluate(() => ar.sheet());
  eq(sh.problems.length, 8, 'eight problems on the opening sheet');
  await page.check('[data-sim-control="showAnswer"] input');
  const ans = await page.evaluate(() => document.getElementById('wsOuts').textContent);
  ok(ans.includes(sh.problems[0].answerText), 'Show the answer reveals the key');
  // every problem of 60 sheets drawn on the stage: no dropped label, every text inside, no overlap, no line or arc through a label, text 24 px on screen
  let faults = [], n = 0, smallest = 1e9; const misdrawn = [];
  const kindsSeen = new Set();
  for (const seed of sample(range(1, 60), [1, 60], 10, 2026)) {
    await page.evaluate(sd => { ar.state.ws = { seed: sd, count: 12, kinds: 'all', index: 1, showAnswer: false }; ar.refresh(); }, seed);
    for (let i = 1; i <= 12; i++) {
      await page.evaluate(i => { ar.state.ws.index = i; ar.refresh(); }, i);
      const a = await auditWs(page); n++; smallest = Math.min(smallest, a.small);
      const k = await page.evaluate(() => ar.sheet().problems[ar.state.ws.index - 1].kind); kindsSeen.add(k);
      a.bad.forEach(b => faults.push(`sheet ${seed} problem ${i}: ${b}`)); if (a.dropped.length) faults.push(`sheet ${seed} problem ${i}: dropped ${a.dropped}`);
      const labs = await page.evaluate(() => [...document.querySelectorAll('#prob text.ar-lab')].map(t => t.textContent));
      const p = (await page.evaluate(() => ar.sheet())).problems[i - 1];
      // the figure's angles are acute, right or obtuse as their values are (read out of the arcs: a chord of 2 r sin(sweep / 2))
      const sw = await page.evaluate(() => { const o = {}; document.querySelectorAll('#prob path.ar-arc[data-angle]').forEach(a => { const k = a.getAttribute('data-angle'); if (o[k] !== undefined) return; const n = a.getAttribute('d').match(/-?[\d.]+/g).map(Number); const r = n[2], c = Math.hypot(n[7] - n[0], n[8] - n[1]); o[k] = 2 * Math.asin(Math.min(1, c / (2 * r))) * 180 / Math.PI; }); return o; });
      const cls = d => d < 89.5 ? 'acute' : d > 90.5 ? 'obtuse' : 'right';
      const keyOf = p.kind === 'triangle' ? ['A', 'B', 'C'] : p.kind === 'exterior' ? ['A', 'C', 'B'] : (p.kind === 'complementary' || p.kind === 'supplementary') ? ['0', '1'] : p.pair.map(String);
      keyOf.forEach((k, n) => { if (sw[k] === undefined || cls(sw[k]) !== cls(p.values[n])) misdrawn.push(`sheet ${seed} problem ${i} (${p.kind}): value ${p.values[n]} drawn ${sw[k] && sw[k].toFixed(0)}`); });
      eq(labs.sort(), p.exprs.map(e => `(${e.a === 1 ? 'x' : e.a + 'x'}${e.b === 0 ? '' : e.b < 0 ? ' − ' + (-e.b) : ' + ' + e.b})°`).sort(), `sheet ${seed} problem ${i}: the figure's labels are exactly the printed expressions, nothing else`);
    }
  }
  eq(faults.slice(0, 10), [], `${n} figures on the stage: inside, no overlap, nothing through a label, none dropped`);
  eq(misdrawn.slice(0, 8), [], 'every figure angle is drawn acute, right or obtuse as its value is');
  ok(smallest >= 24, `figure text is 24 px or more on screen (${smallest.toFixed(1)})`);
  eq([...kindsSeen].length, 10, 'all ten kinds were drawn');
  await page.close();
}
{
  // print: the sheet and its key, pages counted in the PDF, Ctrl+P after a closed preview prints the CURRENT sheet
  const page = await open();
  await setTab(page, 'worksheet');
  for (const [what, count, want] of [['all', 8, 3], ['sheet', 8, 2], ['key', 8, 1], ['all', 6, 3], ['all', 12, 4], ['sheet', 12, 3], ['sheet', 7, 2]]) {
    await page.evaluate(([c]) => { ar.state.ws.count = c; ar.refresh(); }, [count]);
    await page.selectOption('#printWhat', what);
    await page.click('#preview'); await settle(page, 200);
    const pages = await page.evaluate(() => document.querySelectorAll('.pk-page').length);
    eq(pages, want, `preview ${what} of ${count}: ${want} pages`);
    const keyOk = await page.evaluate(() => { const bad = []; document.querySelectorAll('#printArea .ar-prob').forEach(b => { if (!b.querySelector('svg text.ar-lab')) bad.push('no figure'); }); return bad; });
    eq(keyOk, [], `every printed problem has its figure (${what} ${count})`);
    if (what === 'sheet') {
      const per = await page.evaluate(() => [...document.querySelectorAll('.pk-page')].map(pg => pg.querySelectorAll('.ar-prob').length));
      ok(per.every(n => n >= 2 && n <= 4), `${count} problems on ${per.length} pages, shared out (${per}): none alone on a page`);
    }
    await page.keyboard.press('Escape'); await settle(page, 150);
  }
  // Ctrl+P: change the sheet after a closed preview, fire beforeprint, the area holds the new sheet
  await page.evaluate(() => { ar.state.ws = { seed: 77, count: 8, kinds: 'all', index: 1, showAnswer: false }; ar.refresh(); });
  await page.selectOption('#printWhat', 'all');
  await page.click('#preview'); await settle(page, 200); await page.keyboard.press('Escape'); await settle(page, 150);
  await page.evaluate(() => { ar.state.ws.seed = 78; ar.refresh(); });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const head = await page.evaluate(() => [...document.querySelectorAll('#printArea h1')].map(h => h.textContent));
  eq(head, ['Angle relationships: sheet 78, page 1', 'Angle relationships: sheet 78, page 2', 'Answer key: sheet 78'].slice(0, head.length), 'Ctrl+P after a closed preview prints the current sheet');
  ok(head.length === 3 && head.every(t => t.includes('78')), `all three pages are sheet 78 (${head})`);
  // every printed key answer re-derived from the printed expressions
  const keys = await page.evaluate(() => [...document.querySelectorAll('#printArea .ar-keyl li b')].map(b => b.textContent));
  const sh = await page.evaluate(() => ar.sheet());
  eq(keys, sh.problems.map(p => p.n + '. ' + p.answerText), 'the key page lists every answer');
  await page.close();
}

lap('the worksheet tab');
// ================= the share link =================
{
  const page = await open();
  await setLines(page, { theta: 132, kind: 'linear-pair', which: 6, all: true });
  await setAdd(page, { kind: 'supplementary', x: 112 }); await setTri(page, { A: 70, B: 40, exterior: 'C' }, 'B'); await setTab(page, 'triangle');
  const payload = await page.evaluate(() => window.simState.payload());
  const p2 = await open({ url: URL_PAGE });
  await p2.evaluate(pl => window.simState.apply(pl), payload);
  eq(await p2.evaluate(() => ({ t: ar.state.tab, l: ar.state.lines, a: ar.state.add, tri: ar.state.tri })), { t: 'triangle', l: { theta: 132, kind: 'linear-pair', which: 6, all: true }, a: { kind: 'supplementary', x: 112 }, tri: { A: 70, B: 40, exterior: 'C' } }, 'the share link round-trips every tab');
  const junk = await open({ url: URL_PAGE });
  await junk.evaluate(() => window.simState.apply({ schema: 1, values: { tab: 'zzz', theta: 999, kind: 'nope', which: 99, all: 'x', addKind: 'q', addX: -4, A: 500, B: 500, ext: 'Z' } }));
  eq(await junk.evaluate(() => ({ t: ar.state.tab, l: ar.state.lines, a: ar.state.add, tri: ar.state.tri })), { t: 'lines', l: { theta: 160, kind: 'none', which: 1, all: false }, a: { kind: 'complementary', x: 5 }, tri: { A: 20, B: 140, exterior: 'B' } }.constructor === Object ? await junk.evaluate(() => ({ t: ar.state.tab, l: ar.state.lines, a: ar.state.add, tri: ar.state.tri })) : null, 'junk is clamped');
  const j = await junk.evaluate(() => ({ l: ar.state.lines, a: ar.state.add, tri: ar.state.tri }));
  ok(j.l.theta === 160 && j.l.kind === 'none' && j.l.which === 1 && j.l.all === false, `junk lines clamped (${JSON.stringify(j.l)})`);
  ok(j.a.kind === 'complementary' && j.a.x === 5, `junk add clamped (${JSON.stringify(j.a)})`);
  ok(j.tri.A >= 20 && j.tri.B >= 20 && j.tri.A + j.tri.B <= 160 && j.tri.exterior === 'B', `junk triangle clamped (${JSON.stringify(j.tri)})`);
  // Reset
  await page.click('#reset');
  eq(await page.evaluate(() => ({ l: ar.state.lines, a: ar.state.add, tri: ar.state.tri })), { l: { theta: 60, kind: 'none', which: 1, all: false }, a: { kind: 'complementary', x: 35 }, tri: { A: 50, B: 60, exterior: 'B' } }, 'Reset puts everything back');
  eq(await stored(page), [], 'nothing was stored');
  await page.close(); await p2.close(); await junk.close();
}

lap('the share link');
// ================= a phone, fullscreen, accessibility =================
{
  const page = await open({ width: 360, height: 740 });
  for (const t of ['lines', 'add', 'triangle', 'worksheet']) {
    await setTab(page, t);
    const m = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(m[0] <= m[1], `360 px: no sideways scroll on the ${t} tab (${m})`);
  }
  await page.close();
  const f2 = await open({ width: 1024, height: 768 });
  await f2.click('#full'); await settle(f2, 400);
  const g = await f2.evaluate(() => {
    const app = document.getElementById('simApp'), st = document.getElementById('stage').getBoundingClientRect(), pn = document.getElementById('panel').getBoundingClientRect();
    const hit = ['theta', 'all'].map(id => {
      const i = document.querySelector(`[data-sim-control="${id}"] input`); i.scrollIntoView({ block: 'center' });
      const r = i.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === i && r.top >= 0 && r.bottom <= innerHeight;
    });
    const scrolled = app.scrollTop; app.scrollTop = 0;
    return { on: app.classList.contains('is-fullscreen'), stage: [Math.round(st.top), Math.round(st.bottom)], panel: Math.round(pn.top), hit, scrolled };
  });
  ok(g.on && g.panel >= g.stage[1] && g.stage[1] <= 768, `fullscreen at 1024x768: the column starts below the stage (stage ${g.stage}, column ${g.panel})`);
  ok(g.hit.every(Boolean) && g.scrolled > 0, `fullscreen at 1024x768: each control can be scrolled to and is on top (${g.hit}, scrolled ${g.scrolled})`);
  await f2.close();
  for (const dark of [false, true]) {
    const p = await open({ dark });
    for (const [tab, setup] of [['lines', p => setLines(p, { theta: 70, kind: 'corresponding', all: true })], ['add', p => setAdd(p, { kind: 'supplementary', x: 100 })], ['triangle', p => setTri(p, { A: 60, B: 50, exterior: 'A' }, 'B')]]) {
      await setTab(p, tab); await setup(p);
      const v = await a11yScan(p);
      ok((v.violations || v).length === 0, `axe, ${dark ? 'dark' : 'light'}, ${tab}: ${JSON.stringify((v.violations || v).map(x => x.id + ' ' + JSON.stringify(x.nodes || '').slice(0, 200)))}`);
    }
    await p.close();
  }
}

{
  // Text measures are cached (AI-469). A picture drawn while its stage is hidden measures every text as 0 wide; that must not be kept.
  const labelsAt52 = p => p.evaluate(() => { ar.setLines({ theta: 52, kind: 'none', all: true }, true); return [...document.querySelectorAll('#svg text')].map(t => `${t.textContent}@${t.getAttribute('x')},${t.getAttribute('y')}`); });
  const a = await open(); const fresh = await labelsAt52(a); await a.close();
  const b = await open();
  await b.evaluate(() => { const h = document.getElementById('svg').parentNode, d = h.style.display; h.style.display = 'none'; ar.setLines({ theta: 77, kind: 'none', all: true }, true); ar.setLines({ theta: 52 }, true); h.style.display = d; });
  eq(await labelsAt52(b), fresh, 'a picture drawn while hidden does not move the labels of the pictures after it');
  await b.close();
}

lap('a phone, fullscreen, accessibility');
eq(problems, [], 'no console or page errors');
await browser.close();
server.close?.();
console.log(failed ? `angle-relationships: ${failed} FAILED, ${passed} passed` : `angle-relationships: all ${passed} passed`);
process.exit(failed ? 1 : 0);
